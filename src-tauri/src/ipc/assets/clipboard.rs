use super::*;

pub(crate) const CLIPBOARD_IMAGE_EXTENSIONS: [&str; 5] = ["png", "jpg", "jpeg", "webp", "gif"];

/// Image files on the clipboard (copied in Explorer or Finder). Folders and other files are skipped.
pub(crate) fn clipboard_files(ctx: &ClipboardContext) -> Vec<String> {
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
