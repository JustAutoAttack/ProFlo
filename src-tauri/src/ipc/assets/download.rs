use super::*;

pub(crate) const MAX_DOWNLOAD: u64 = 64 * 1024 * 1024;

pub(crate) const BROWSER: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

pub(crate) fn percent_decode(text: &str) -> Vec<u8> {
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

pub(crate) fn decode_base64(text: &str) -> Option<Vec<u8>> {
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
pub(crate) fn real_address(url: &str) -> String {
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
pub(crate) fn page_image(html: &str) -> Option<String> {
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

pub(crate) fn fetch(
    client: &reqwest::blocking::Client,
    url: &str,
    depth: u8,
) -> Result<Vec<u8>, String> {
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
pub(crate) fn readable(bytes: Vec<u8>) -> Result<(Vec<u8>, &'static str), String> {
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

pub(crate) fn download(url: &str, dir: &Path) -> Result<Asset, String> {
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
    let result = crate::files::assets::import(&temp, dir);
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
        Ok(asset) => place(
            &app,
            &state,
            &dir,
            parent,
            vec![asset],
            Vec::new(),
            &at,
            size,
            "Import images",
        ),
        Err(message) => Ok(ImportResult {
            applied: None,
            assets: Vec::new(),
            failed: vec![message],
        }),
    }
}
