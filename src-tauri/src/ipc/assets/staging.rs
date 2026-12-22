use super::*;

/// Where files that arrive as bytes (dropped in the web view, or downloaded) are kept for a
/// moment, so they can be imported like any other file and still carry their own name.
pub(crate) fn staging_root() -> PathBuf {
    std::env::temp_dir().join("proflo-staging")
}

pub(crate) static STAGED: AtomicUsize = AtomicUsize::new(0);

/// The last part of a name, with anything a file system would refuse made safe.
pub(crate) fn safe_file_name(name: &str) -> String {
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
pub(crate) fn stage_file(name: &str, bytes: &[u8]) -> Result<PathBuf, String> {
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

pub(crate) fn is_staged(path: &Path) -> bool {
    path.starts_with(staging_root())
        && !path
            .components()
            .any(|part| matches!(part, std::path::Component::ParentDir))
}

/// Deletes a staged file and its folder. Anything outside the staging folder is left alone.
pub(crate) fn remove_staged(path: &Path) {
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
