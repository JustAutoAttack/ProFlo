use super::library::{SharedLibrary, run};
use crate::edits::Applied;
use crate::model::{Asset, Id, NewKind, NewNode, Rect};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};
use image::ImageFormat;
use std::io::Cursor;
use tauri_plugin_dialog::DialogExt;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetInfo {
    id: String,
    name: String,
    path: String,
    width: u32,
    height: u32,
    has_alpha: bool,
    source_path: String,
}

#[derive(Serialize)]
pub struct ImportResult {
    applied: Option<Applied>,
    assets: Vec<AssetInfo>,
    failed: Vec<String>,
}

/// Sent after each file, so the interface can show a progress bar.
#[derive(Serialize, Clone)]
pub struct Progress {
    done: usize,
    total: usize,
}

#[derive(Serialize)]
pub struct FolderScan {
    name: String,
    paths: Vec<String>,
}

#[derive(Deserialize)]
pub struct Point {
    x: f64,
    y: f64,
}

fn assets_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("assets"))
}

fn info(dir: &Path, asset: Asset) -> AssetInfo {
    AssetInfo {
        path: dir.join(&asset.file).to_string_lossy().into_owned(),
        has_alpha: !asset.file.ends_with(".jpg"),
        source_path: asset.source_path,
        id: asset.id,
        name: asset.name,
        width: asset.width,
        height: asset.height,
    }
}

#[tauri::command]
pub fn list_assets(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Vec<AssetInfo>, String> {
    let dir = assets_dir(&app)?;
    let assets = run(&state, |library| library.assets())?;
    Ok(assets.into_iter().map(|a| info(&dir, a)).collect())
}

/// Async so the blocking dialog stays off the main thread.
#[tauri::command]
pub async fn pick_images(app: AppHandle) -> Result<Vec<String>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "gif"])
        .blocking_pick_files();
    Ok(picked
        .unwrap_or_default()
        .into_iter()
        .filter_map(|file| file.into_path().ok())
        .map(|path| path.to_string_lossy().into_owned())
        .collect())
}

/// Copies the files in, then places them in a block centered on `at`, as one undo step.
/// `size` is the longest side of each image in the space's units.
#[tauri::command]
pub async fn import_images(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    parent: Id,
    paths: Vec<String>,
    at: Point,
    size: f64,
    progress: Channel<Progress>,
) -> Result<ImportResult, String> {
    let dir = assets_dir(&app)?;
    let total = paths.len();
    // Copying files is slow, so it runs off the async threads, a few files at once
    let (imported, failed) = {
        let dir = dir.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let workers = std::thread::available_parallelism()
                .map_or(1, |n| n.get())
                .min(4);
            let next = AtomicUsize::new(0);
            let done = Mutex::new(0usize);
            // One slot per path, so the images keep the order they were picked in
            let slots: Vec<Mutex<Option<Result<Asset, String>>>> =
                paths.iter().map(|_| Mutex::new(None)).collect();
            std::thread::scope(|scope| {
                for _ in 0..workers {
                    scope.spawn(|| {
                        loop {
                            let i = next.fetch_add(1, Ordering::Relaxed);
                            let Some(path) = paths.get(i) else { break };
                            let from = Path::new(path);
                            let mut result = crate::assets::import(from, &dir);
                            if is_staged(from) {
                                // A dropped file has no folder to point back to
                                if let Ok(asset) = result.as_mut() {
                                    asset.source_path = "dropped file".to_string();
                                }
                                remove_staged(from);
                            }
                            *slots[i].lock().unwrap() = Some(result);
                            let mut count = done.lock().unwrap();
                            *count += 1;
                            let _ = progress.send(Progress { done: *count, total });
                        }
                    });
                }
            });
            let mut imported = Vec::new();
            let mut failed = Vec::new();
            for slot in slots {
                match slot.into_inner().unwrap() {
                    Some(Ok(asset)) => imported.push(asset),
                    Some(Err(message)) => failed.push(message),
                    None => {}
                }
            }
            (imported, failed)
        })
        .await
        .map_err(|error| error.to_string())?
    };

    place(&state, &dir, parent, imported, failed, &at, size)
}

/// Places imported assets in a block centered on `at`, as one undo step.
fn place(
    state: &State<'_, SharedLibrary>,
    dir: &Path,
    parent: Id,
    imported: Vec<Asset>,
    failed: Vec<String>,
    at: &Point,
    size: f64,
) -> Result<ImportResult, String> {
    let columns = (imported.len() as f64).sqrt().ceil().max(1.0);
    let rows = (imported.len() as f64 / columns).ceil();
    let cell = size * 1.05;
    let nodes: Vec<NewNode> = imported
        .iter()
        .enumerate()
        .map(|(i, asset)| {
            let scale = size / f64::from(asset.width.max(asset.height));
            let width = f64::from(asset.width) * scale;
            let height = f64::from(asset.height) * scale;
            let column = i as f64 % columns;
            let row = (i as f64 / columns).floor();
            NewNode {
                title: asset.name.clone(),
                kind: NewKind::Image {
                    asset_id: asset.id.clone(),
                },
                rect: Rect {
                    x: at.x + (column - (columns - 1.0) / 2.0) * cell - width / 2.0,
                    y: at.y + (row - (rows - 1.0) / 2.0) * cell - height / 2.0,
                    width,
                    height,
                },
            }
        })
        .collect();

    let applied = if nodes.is_empty() {
        None
    } else {
        Some(run(state, |library| {
            for asset in &imported {
                library.add_asset(asset)?;
            }
            library.create_tree(parent, "Import images", &nodes)
        })?)
    };
    let assets = imported.into_iter().map(|a| info(dir, a)).collect();
    Ok(ImportResult {
        applied,
        assets,
        failed,
    })
}

/// Where files that arrive as bytes (dropped in the web view, or downloaded) are kept for a
/// moment, so they can be imported like any other file and still carry their own name.
fn staging_root() -> PathBuf {
    std::env::temp_dir().join("proflo-staging")
}

static STAGED: AtomicUsize = AtomicUsize::new(0);

/// The last part of a name, with anything a file system would refuse made safe.
fn safe_file_name(name: &str) -> String {
    let last = name.rsplit(['/', '\\']).next().unwrap_or("");
    let clean: String = last
        .chars()
        .map(|c| {
            if c.is_control() || "<>:\"|?*".contains(c) {
                '_'
            } else {
                c
            }
        })
        .take(150)
        .collect();
    let clean = clean.trim().trim_end_matches('.').trim_end();
    if clean.is_empty() {
        "image".to_string()
    } else {
        clean.to_string()
    }
}

/// Writes bytes to a temp file that keeps `name`, in a folder of its own so that two files
/// with the same name never collide. The import takes the title from this name.
fn stage_file(name: &str, bytes: &[u8]) -> Result<PathBuf, String> {
    let folder = staging_root().join(format!(
        "{}-{}",
        std::process::id(),
        STAGED.fetch_add(1, Ordering::Relaxed)
    ));
    std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    let path = folder.join(safe_file_name(name));
    std::fs::write(&path, bytes).map_err(|e| {
        let _ = std::fs::remove_dir(&folder);
        e.to_string()
    })?;
    Ok(path)
}

fn is_staged(path: &Path) -> bool {
    path.starts_with(staging_root())
        && !path
            .components()
            .any(|part| matches!(part, std::path::Component::ParentDir))
}

/// Deletes a staged file and its folder. Anything outside the staging folder is left alone.
fn remove_staged(path: &Path) {
    if !is_staged(path) {
        return;
    }
    let _ = std::fs::remove_file(path);
    if let Some(folder) = path.parent()
        && folder != staging_root()
    {
        let _ = std::fs::remove_dir(folder);
    }
}

/// Removes anything a crash left in the staging folder. Called once at launch.
pub fn clear_staged() {
    let _ = std::fs::remove_dir_all(staging_root());
}

/// Receives one dropped file. The bytes are the raw request body and the percent-encoded name
/// is in the `x-file-name` header, so a large image is not turned into JSON. Returns the temp
/// file's path, which then goes through `import_images` like any other path.
#[tauri::command]
pub async fn stage_drop(request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("the file's bytes did not arrive".into());
    };
    let name = request
        .headers()
        .get("x-file-name")
        .and_then(|value| value.to_str().ok())
        .map(|value| String::from_utf8_lossy(&percent_decode(value)).into_owned())
        .unwrap_or_default();
    stage_file(&name, bytes).map(|path| path.to_string_lossy().into_owned())
}

const MAX_DOWNLOAD: u64 = 64 * 1024 * 1024;
const BROWSER: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

fn percent_decode(text: &str) -> Vec<u8> {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3])
                .ok()
                .and_then(|h| u8::from_str_radix(h, 16).ok());
            if let Some(byte) = hex {
                out.push(byte);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    out
}

fn decode_base64(text: &str) -> Option<Vec<u8>> {
    let mut out = Vec::new();
    let mut buffer = 0u32;
    let mut bits = 0u32;
    for c in text.bytes() {
        let value = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' | b'\n' | b'\r' | b' ' => continue,
            _ => return None,
        };
        buffer = (buffer << 6) | u32::from(value);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((buffer >> bits) as u8);
            buffer &= (1 << bits) - 1;
        }
    }
    Some(out)
}

/// Search-result links wrap the real picture address in a parameter. Unwraps it.
fn real_address(url: &str) -> String {
    let url = url.trim();
    if let Some(start) = url.find("imgurl=") {
        let rest = &url[start + 7..];
        let end = rest.find('&').unwrap_or(rest.len());
        let decoded = String::from_utf8_lossy(&percent_decode(&rest[..end])).into_owned();
        if decoded.starts_with("http") {
            return decoded;
        }
    }
    url.to_string()
}

/// The preview picture a web page names for itself, if it names one.
fn page_image(html: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let at = lower.find("og:image")?;
    let rest = &html[at..];
    let c = rest.find("content=")?;
    let after = &rest[c + 8..];
    let quote = after.chars().next()?;
    if quote != '"' && quote != '\'' {
        return None;
    }
    let end = after[1..].find(quote)?;
    Some(after[1..1 + end].replace("&amp;", "&"))
}

fn fetch(client: &reqwest::blocking::Client, url: &str, depth: u8) -> Result<Vec<u8>, String> {
    if let Some(data) = url.strip_prefix("data:") {
        let (header, payload) = data
            .split_once(',')
            .ok_or_else(|| "that data address is not valid".to_string())?;
        return if header.ends_with(";base64") {
            decode_base64(payload).ok_or_else(|| "that data address is not valid".to_string())
        } else {
            Ok(percent_decode(payload))
        };
    }
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("only http, https and data addresses can be imported".into());
    }
    let origin = url.splitn(4, '/').take(3).collect::<Vec<_>>().join("/");
    let response = client
        .get(url)
        .header(
            reqwest::header::ACCEPT,
            "image/png,image/jpeg,image/webp,image/gif,image/*;q=0.8,*/*;q=0.5",
        )
        .header(reqwest::header::REFERER, format!("{origin}/"))
        .send()
        .map_err(|e| format!("could not reach {url}: {e}"))?;
    if !response.status().is_success() {
        return Err(format!("{url}: the server answered {}", response.status()));
    }
    if response.content_length().is_some_and(|n| n > MAX_DOWNLOAD) {
        return Err(format!("{url}: the file is larger than 64 MB"));
    }
    let bytes = response
        .bytes()
        .map_err(|e| format!("could not download {url}: {e}"))?
        .to_vec();
    if bytes.len() as u64 > MAX_DOWNLOAD {
        return Err(format!("{url}: the file is larger than 64 MB"));
    }
    let head = String::from_utf8_lossy(&bytes[..bytes.len().min(512)]).to_ascii_lowercase();
    let head = head.trim_start();
    if head.starts_with("<!doctype") || head.starts_with("<html") || head.starts_with("<head") {
        if depth == 0 {
            let html = String::from_utf8_lossy(&bytes);
            if let Some(found) = page_image(&html)
                && found.starts_with("http")
            {
                return fetch(client, &found, 1);
            }
        }
        return Err(format!(
            "{url}: that address is a web page, not a picture. Right-click the picture and copy the image address"
        ));
    }
    Ok(bytes)
}

/// PNG, JPEG, WebP and GIF are kept as they are. Other formats ProFlo can decode are
/// converted to PNG, which loses nothing.
fn readable(bytes: Vec<u8>) -> Result<(Vec<u8>, &'static str), String> {
    match image::guess_format(&bytes) {
        Ok(ImageFormat::Png) => Ok((bytes, "png")),
        Ok(ImageFormat::Jpeg) => Ok((bytes, "jpg")),
        Ok(ImageFormat::WebP) => Ok((bytes, "webp")),
        Ok(ImageFormat::Gif) => Ok((bytes, "gif")),
        Ok(_) => {
            let picture = image::load_from_memory(&bytes)
                .map_err(|e| format!("could not convert it: {e}"))?;
            let mut out = Vec::new();
            picture
                .write_to(&mut Cursor::new(&mut out), ImageFormat::Png)
                .map_err(|e| format!("could not convert it: {e}"))?;
            Ok((out, "png"))
        }
        Err(_) => Err(
            "it is not a picture ProFlo can read (PNG, JPEG, WebP, GIF, BMP, TIFF and ICO work; AVIF and SVG do not yet)"
                .into(),
        ),
    }
}

fn download(url: &str, dir: &Path) -> Result<Asset, String> {
    let address = real_address(url);
    let client = reqwest::blocking::Client::builder()
        .user_agent(BROWSER)
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let bytes = fetch(&client, &address, 0)?;
    let (bytes, extension) = readable(bytes).map_err(|why| format!("{address}: {why}"))?;

    let last = if address.starts_with("data:") {
        ""
    } else {
        address
            .split(['?', '#'])
            .next()
            .unwrap_or("")
            .rsplit('/')
            .next()
            .unwrap_or("")
    };
    let clean: String = last
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let stem = match clean.rsplit_once('.') {
        Some((stem, _)) if !stem.is_empty() => stem.to_string(),
        _ if !clean.is_empty() && !clean.starts_with('.') => clean.clone(),
        _ => "image".to_string(),
    };
    let temp = stage_file(&format!("{stem}.{extension}"), &bytes)?;
    // The file keeps its name, so the image's title is the name it came from
    let result = crate::assets::import(&temp, dir);
    remove_staged(&temp);
    result.map(|mut asset| {
        asset.source_path = if address.starts_with("data:") {
            "pasted image".to_string()
        } else {
            address.clone()
        };
        asset
    })
}

/// Downloads an image from a web address, copies it into the library and places it at `at`.
#[tauri::command]
pub async fn import_url(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    parent: Id,
    url: String,
    at: Point,
    size: f64,
) -> Result<ImportResult, String> {
    let dir = assets_dir(&app)?;
    let fetched = {
        let dir = dir.clone();
        tauri::async_runtime::spawn_blocking(move || download(url.trim(), &dir))
            .await
            .map_err(|error| error.to_string())?
    };
    match fetched {
        Ok(asset) => place(&state, &dir, parent, vec![asset], Vec::new(), &at, size),
        Err(message) => Ok(ImportResult {
            applied: None,
            assets: Vec::new(),
            failed: vec![message],
        }),
    }
}

/// Copies picked images into the library without placing them.
#[tauri::command]
pub async fn add_library_images(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<ImportResult, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "gif"])
        .blocking_pick_files()
        .unwrap_or_default();
    let dir = assets_dir(&app)?;
    let mut assets = Vec::new();
    let mut failed = Vec::new();
    for path in picked.into_iter().filter_map(|file| file.into_path().ok()) {
        match crate::assets::import(&path, &dir) {
            Ok(asset) => {
                run(&state, |library| {
                    library.add_asset(&asset)?;
                    Ok(())
                })?;
                assets.push(info(&dir, asset));
            }
            Err(message) => failed.push(message),
        }
    }
    Ok(ImportResult {
        applied: None,
        assets,
        failed,
    })
}

#[tauri::command]
pub fn set_cover(
    state: State<'_, SharedLibrary>,
    object: Id,
    asset_id: String,
) -> Result<Applied, String> {
    run(&state, |library| library.set_cover(object, Some(asset_id)))
}

#[tauri::command]
pub fn clear_cover(state: State<'_, SharedLibrary>, object: Id) -> Result<Applied, String> {
    run(&state, |library| library.set_cover(object, None))
}

/// Async so the blocking dialog stays off the main thread. `None` if cancelled.
#[tauri::command]
pub async fn pick_folder(app: AppHandle) -> Result<Option<String>, String> {
    Ok(app
        .dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|folder| folder.into_path().ok())
        .map(|path| path.to_string_lossy().into_owned()))
}

/// Lists the images directly inside a folder, not in its subfolders, sorted by name.
#[tauri::command]
pub fn scan_folder(path: String) -> Result<FolderScan, String> {
    let folder = Path::new(&path);
    let entries = std::fs::read_dir(folder)
        .map_err(|error| format!("could not read the folder: {error}"))?;
    let mut paths: Vec<PathBuf> = entries
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| {
            let hidden = path
                .file_name()
                .is_some_and(|name| name.to_string_lossy().starts_with('.'));
            let image = path
                .extension()
                .map(|ext| ext.to_string_lossy().to_lowercase())
                .is_some_and(|ext| ["png", "jpg", "jpeg", "webp", "gif"].contains(&ext.as_str()));
            path.is_file() && !hidden && image
        })
        .collect();
    paths.sort_by_key(|path| {
        path.file_name()
            .map(|name| name.to_string_lossy().to_lowercase())
    });
    Ok(FolderScan {
        name: folder
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or(path),
        paths: paths
            .into_iter()
            .map(|path| path.to_string_lossy().into_owned())
            .collect(),
    })
}

/// Makes (or finds) a smaller copy of an image and returns its path.
#[tauri::command]
pub async fn image_variant(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    asset_id: String,
    width: u32,
) -> Result<String, String> {
    let dir = assets_dir(&app)?;
    let asset = run(&state, |library| library.assets())?
        .into_iter()
        .find(|asset| asset.id == asset_id)
        .ok_or_else(|| "that image is not in the library".to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        crate::assets::variant(&asset, &dir, width).map(|path| path.to_string_lossy().into_owned())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[derive(Serialize)]
pub struct DropScan {
    files: Vec<String>,
    folders: Vec<FolderScan>,
}

/// Splits dropped paths into files and folders, listing the images directly inside each folder.
#[tauri::command]
pub fn expand_drop(paths: Vec<String>) -> DropScan {
    let mut files = Vec::new();
    let mut folders = Vec::new();
    for path in paths {
        if Path::new(&path).is_dir() {
            if let Ok(scan) = scan_folder(path) {
                folders.push(scan);
            }
        } else {
            files.push(path);
        }
    }
    DropScan { files, folders }
}

use clipboard_rs::common::RustImage;
use clipboard_rs::{Clipboard, ClipboardContext, ContentFormat};

const CLIPBOARD_IMAGE_EXTENSIONS: [&str; 5] = ["png", "jpg", "jpeg", "webp", "gif"];

/// Image files on the clipboard (copied in Explorer or Finder). Folders and other files are skipped.
fn clipboard_files(ctx: &ClipboardContext) -> Vec<String> {
    ctx.get_files()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|raw| {
            let path = if raw.starts_with("file://") {
                url::Url::parse(&raw).ok()?.to_file_path().ok()?
            } else {
                std::path::PathBuf::from(raw)
            };
            let ext = path.extension()?.to_string_lossy().to_lowercase();
            (CLIPBOARD_IMAGE_EXTENSIONS.contains(&ext.as_str()) && path.is_file())
                .then(|| path.to_string_lossy().into_owned())
        })
        .collect()
}

/// Paths of the images on the clipboard, ready for `import_images`. Copied image files are
/// returned as they are. A copied picture (a screenshot, "Copy image" in a browser) is written
/// to a temp PNG first. Empty when the clipboard holds no images.
#[tauri::command]
pub async fn read_clipboard_images() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(|| -> Result<Vec<String>, String> {
        let ctx = ClipboardContext::new().map_err(|e| e.to_string())?;
        let files = clipboard_files(&ctx);
        if !files.is_empty() {
            return Ok(files);
        }
        if !ctx.has(ContentFormat::Image) {
            return Ok(Vec::new());
        }
        let png = ctx
            .get_image()
            .and_then(|image| image.to_png())
            .map_err(|e| e.to_string())?;
        let dir = std::env::temp_dir().join("proflo-clipboard");
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        // Same name each time, so this never grows. The title becomes "Pasted image".
        let path = dir.join("Pasted image.png");
        std::fs::write(&path, png.get_bytes()).map_err(|e| e.to_string())?;
        Ok(vec![path.to_string_lossy().into_owned()])
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Empties the system clipboard. Copying objects calls this, so an older external image
/// can't win over them.
#[tauri::command]
pub async fn clear_clipboard() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(|| -> Result<(), String> {
        ClipboardContext::new()
            .and_then(|ctx| ctx.clear())
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_staged_file_keeps_its_name_and_is_cleaned_up() {
        let path = stage_file("Moodboard 01.png", b"x").unwrap();
        assert_eq!(path.file_stem().unwrap(), "Moodboard 01");
        assert!(is_staged(&path));
        remove_staged(&path);
        assert!(!path.exists());
        assert!(!path.parent().unwrap().exists());
    }

    #[test]
    fn two_files_with_the_same_name_do_not_collide() {
        let first = stage_file("a.png", b"1").unwrap();
        let second = stage_file("a.png", b"2").unwrap();
        assert_ne!(first, second);
        assert_eq!(std::fs::read(&first).unwrap(), b"1");
        assert_eq!(std::fs::read(&second).unwrap(), b"2");
        remove_staged(&first);
        remove_staged(&second);
    }

    #[test]
    fn names_are_made_safe() {
        assert_eq!(safe_file_name("../../etc/pass:wd.png"), "pass_wd.png");
        assert_eq!(safe_file_name("C:\\pics\\a.png"), "a.png");
        assert_eq!(safe_file_name("Holiday photo.jpeg "), "Holiday photo.jpeg");
        assert_eq!(safe_file_name(""), "image");
        assert_eq!(safe_file_name("..."), "image");
    }

    #[test]
    fn only_files_inside_the_staging_folder_are_removed() {
        let outside = tempfile::tempdir().unwrap();
        let file = outside.path().join("keep.png");
        std::fs::write(&file, b"x").unwrap();
        remove_staged(&file);
        assert!(file.exists());
    }

    #[test]
    fn a_staged_picture_imports_under_its_own_name() {
        let library = tempfile::tempdir().unwrap();
        let mut png = Vec::new();
        image::RgbaImage::new(4, 4)
            .write_to(&mut Cursor::new(&mut png), ImageFormat::Png)
            .unwrap();
        let staged = stage_file("Sunset.png", &png).unwrap();
        let asset = crate::assets::import(&staged, library.path()).unwrap();
        remove_staged(&staged);
        assert_eq!(asset.name, "Sunset");
    }
}
