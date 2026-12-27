use super::*;
use std::collections::{HashMap, HashSet, VecDeque};

/// The record behind one item, for the commands that need its file.
fn held(state: &State<'_, SharedLibrary>, id: &str) -> Result<Asset, String> {
    run(state, |library| library.assets())?
        .into_iter()
        .find(|asset| asset.id == id)
        .ok_or_else(|| "that content is no longer here".to_string())
}

#[tauri::command]
pub fn rename_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    id: String,
    name: String,
) -> Result<AssetInfo, String> {
    let asset = run(&state, |library| library.rename_content(&id, &name))?;
    Ok(info(&app, &assets_dir(&app)?, asset))
}

/// Asks for the file. Resolves to None if the dialog was cancelled. Async so the blocking
/// dialog stays off the main thread.
#[tauri::command]
pub async fn relink_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    id: String,
) -> Result<Option<AssetInfo>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter(
            "Images and documents",
            &[
                "png", "jpg", "jpeg", "webp", "gif", "txt", "md", "markdown", "csv", "log", "json",
            ],
        )
        .blocking_pick_file()
        .and_then(|file| file.into_path().ok());
    let Some(path) = picked else { return Ok(None) };
    let found = crate::files::assets::link(&path)?;
    let asset = run(&state, |library| library.relink_content(&id, found, true))?;
    Ok(Some(info(&app, &assets_dir(&app)?, asset)))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RelinkResult {
    assets: Vec<AssetInfo>,
    /// File names that were not found anywhere in the folder.
    not_found: Vec<String>,
    failed: Vec<String>,
}

const MAX_SEARCHED: usize = 200_000;

/// Every file under `root` whose lowercased name is wanted, nearest to the top first.
fn search(root: &Path, wanted: &HashSet<String>) -> HashMap<String, Vec<PathBuf>> {
    let mut found: HashMap<String, Vec<PathBuf>> = HashMap::new();
    let mut folders = VecDeque::from([root.to_path_buf()]);
    let mut seen = 0;
    while let Some(folder) = folders.pop_front() {
        // A folder that cannot be read is skipped, not fatal
        let Ok(entries) = std::fs::read_dir(&folder) else {
            continue;
        };
        let mut entries: Vec<_> = entries.filter_map(Result::ok).collect();
        entries.sort_by_key(|entry| entry.file_name());
        for entry in entries {
            seen += 1;
            if seen > MAX_SEARCHED {
                return found;
            }
            let name = entry.file_name().to_string_lossy().to_lowercase();
            // Links to folders are not followed, so a loop cannot trap the search
            match entry.file_type() {
                Ok(kind) if kind.is_dir() => {
                    if !name.starts_with('.') {
                        folders.push_back(entry.path());
                    }
                }
                _ if wanted.contains(&name) => {
                    found.entry(name).or_default().push(entry.path());
                }
                _ => {}
            }
        }
    }
    found
}

/// How many folder names, counting up from the file, two paths share. It tells apart files
/// with the same name when a whole tree of folders was moved.
fn shared_folders(old: &Path, new: &Path) -> usize {
    let names = |path: &Path| {
        path.components()
            .rev()
            .skip(1)
            .map(|part| part.as_os_str().to_string_lossy().to_lowercase())
            .collect::<Vec<_>>()
    };
    names(old)
        .iter()
        .zip(names(new).iter())
        .take_while(|(a, b)| a == b)
        .count()
}

/// Asks for a folder and looks through it, subfolders included, for the missing files of
/// these items, by file name. Names in the library are left as they are. Resolves to None
/// if the dialog was cancelled.
#[tauri::command]
pub async fn relink_from_folder(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    ids: Vec<String>,
) -> Result<Option<RelinkResult>, String> {
    let picked = app
        .dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|folder| folder.into_path().ok());
    let Some(root) = picked else { return Ok(None) };
    let dir = assets_dir(&app)?;
    let missing: Vec<(Asset, String)> = run(&state, |library| library.assets())?
        .into_iter()
        .filter(|asset| asset.live && ids.contains(&asset.id))
        .filter(|asset| crate::files::assets::stamp(Path::new(&asset.source_path)).is_none())
        .filter_map(|asset| {
            let name = Path::new(&asset.source_path).file_name()?;
            let name = name.to_string_lossy().to_lowercase();
            Some((asset, name))
        })
        .collect();
    let wanted: HashSet<String> = missing.iter().map(|(_, name)| name.clone()).collect();
    let mut found = tauri::async_runtime::spawn_blocking(move || search(&root, &wanted))
        .await
        .map_err(|error| error.to_string())?;

    let mut result = RelinkResult {
        assets: Vec::new(),
        not_found: Vec::new(),
        failed: Vec::new(),
    };
    for (asset, name) in missing {
        let old = Path::new(&asset.source_path);
        let candidates = found.entry(name).or_default();
        // The closest match first. The sort keeps the nearest-to-the-top order for ties
        candidates.sort_by_key(|path| std::cmp::Reverse(shared_folders(old, path)));
        let readable = candidates
            .iter()
            .enumerate()
            .find_map(|(i, path)| crate::files::assets::link(path).ok().map(|link| (i, link)));
        let Some((index, link)) = readable else {
            result.not_found.push(asset.name);
            continue;
        };
        // Each file is given to one item only
        candidates.remove(index);
        match run(&state, |library| {
            library.relink_content(&asset.id, link, false)
        }) {
            Ok(updated) => result.assets.push(info(&app, &dir, updated)),
            Err(message) => result.failed.push(format!("{}: {message}", asset.name)),
        }
    }
    Ok(Some(result))
}

/// Adds a clone of a live item beside it. The live one stays as it is.
#[tauri::command]
pub async fn make_clone(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    id: String,
) -> Result<AssetInfo, String> {
    let dir = assets_dir(&app)?;
    let source = held(&state, &id)?;
    let mut copy = crate::files::assets::import(&source.location(&dir), &dir)?;
    copy.name = source.name;
    let asset = run(&state, |library| library.adopt(copy))?;
    Ok(info(&app, &dir, asset))
}

#[tauri::command]
pub async fn convert_to_clone(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    id: String,
) -> Result<AssetInfo, String> {
    let dir = assets_dir(&app)?;
    let source = held(&state, &id)?;
    let copy = crate::files::assets::import(&source.location(&dir), &dir)?;
    let asset = run(&state, |library| library.convert_to_clone(&id, copy))?;
    crate::files::assets::remove(&source, &dir);
    Ok(info(&app, &dir, asset))
}

/// Removes what nothing uses, and returns the ids that went.
#[tauri::command]
pub fn remove_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    ids: Vec<String>,
) -> Result<Vec<String>, String> {
    let dir = assets_dir(&app)?;
    let removed = run(&state, |library| library.remove_content(&ids))?;
    for asset in &removed {
        crate::files::assets::remove(asset, &dir);
    }
    Ok(removed.into_iter().map(|asset| asset.id).collect())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderImages {
    /// Folder names from the chosen folder down to this one, which includes the chosen one.
    path: Vec<String>,
    files: Vec<String>,
}

const MAX_DEPTH: usize = 16;
const MAX_IMAGES: usize = 2000;

fn walk(
    folder: &Path,
    path: &mut Vec<String>,
    found: &mut Vec<FolderImages>,
    total: &mut usize,
) -> Result<(), String> {
    let scan = crate::ipc::assets::folders::scan_folder(folder.to_string_lossy().into_owned())?;
    *total += scan.paths.len();
    if *total > MAX_IMAGES {
        return Err(format!("that folder has more than {MAX_IMAGES} images"));
    }
    path.push(scan.name);
    if !scan.paths.is_empty() {
        found.push(FolderImages {
            path: path.clone(),
            files: scan.paths,
        });
    }
    if path.len() < MAX_DEPTH {
        let mut inside: Vec<PathBuf> = std::fs::read_dir(folder)
            .map_err(|error| format!("could not read the folder: {error}"))?
            .filter_map(Result::ok)
            // Links are not followed, so a loop cannot trap the scan
            .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_dir()))
            .filter(|entry| !entry.file_name().to_string_lossy().starts_with('.'))
            .map(|entry| entry.path())
            .collect();
        inside.sort();
        for child in inside {
            walk(&child, path, found, total)?;
        }
    }
    path.pop();
    Ok(())
}

/// The images in a folder and its subfolders, grouped by folder.
#[tauri::command]
pub async fn scan_folder_tree(path: String) -> Result<Vec<FolderImages>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut found = Vec::new();
        walk(Path::new(&path), &mut Vec::new(), &mut found, &mut 0)?;
        Ok(found)
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Adds these files to the library without placing them.
#[tauri::command]
pub async fn add_library_paths(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    paths: Vec<String>,
) -> Result<ImportResult, String> {
    let dir = assets_dir(&app)?;
    let (read, failed) = {
        let dir = dir.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let mut read = Vec::new();
            let mut failed = Vec::new();
            for path in paths {
                match crate::ipc::assets::import::bring_in(Path::new(&path), &dir) {
                    Ok(asset) => read.push(asset),
                    Err(message) => failed.push(message),
                }
            }
            (read, failed)
        })
        .await
        .map_err(|error| error.to_string())?
    };
    let mut assets = Vec::new();
    for found in read {
        let asset = run(&state, |library| library.adopt(found))?;
        assets.push(info(&app, &dir, asset));
    }
    Ok(ImportResult {
        applied: None,
        assets,
        failed,
    })
}

/// Places items already in the library as one undo step.
#[tauri::command]
pub fn place_content(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    parent: Id,
    ids: Vec<String>,
    at: Point,
    size: f64,
) -> Result<ImportResult, String> {
    let held = run(&state, |library| library.assets())?;
    let chosen = ids
        .iter()
        .filter_map(|id| held.iter().find(|asset| &asset.id == id).cloned())
        .collect();
    let dir = assets_dir(&app)?;
    place(
        &app,
        &state,
        &dir,
        parent,
        chosen,
        Vec::new(),
        &at,
        size,
        "Add images",
    )
}
