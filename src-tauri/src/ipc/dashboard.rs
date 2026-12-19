use crate::ipc::library::SharedLibrary;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use tauri::{AppHandle, Manager, State};

/// Where the time of the last successful backup is kept: seconds since the Unix epoch.
pub const LAST_BACKUP_KEY: &str = "backup.last";

/// What the library takes up on disk.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Footprint {
    /// Size of each image's original file, by asset id.
    pub assets: HashMap<String, u64>,
    /// Size of the cached smaller copies.
    pub thumbnails: u64,
    /// Size of the database and its journal files.
    pub database: u64,
}

fn folder_bytes(dir: &Path) -> u64 {
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    entries
        .flatten()
        .map(|entry| match entry.metadata() {
            Ok(meta) if meta.is_dir() => folder_bytes(&entry.path()),
            Ok(meta) => meta.len(),
            Err(_) => 0,
        })
        .sum()
}

fn file_bytes(path: &Path) -> u64 {
    fs::metadata(path).map(|meta| meta.len()).unwrap_or(0)
}

#[tauri::command]
pub fn library_footprint(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Footprint, String> {
    let data = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    let assets = {
        let library = state
            .lock()
            .map_err(|_| "the library is unavailable".to_string())?;
        library.assets().map_err(|error| error.to_string())?
    };
    let dir = data.join("assets");
    let sizes = assets
        .iter()
        .map(|asset| (asset.id.clone(), file_bytes(&dir.join(&asset.file))))
        .collect();
    let database = ["library.db", "library.db-wal", "library.db-shm"]
        .iter()
        .map(|name| file_bytes(&data.join(name)))
        .sum();
    Ok(Footprint {
        assets: sizes,
        thumbnails: folder_bytes(&dir.join("thumbs")),
        database,
    })
}

/// When the library was last backed up, or None if it never was.
#[tauri::command]
pub fn last_backup_time(state: State<'_, SharedLibrary>) -> Result<Option<u64>, String> {
    let library = state
        .lock()
        .map_err(|_| "the library is unavailable".to_string())?;
    let value = library
        .setting(LAST_BACKUP_KEY)
        .map_err(|error| error.to_string())?;
    Ok(value.and_then(|text| text.parse().ok()))
}

/// Deletes every file under `dir` and any folder left empty, but keeps `dir` itself.
fn empty_folder(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        match entry.metadata() {
            Ok(meta) if meta.is_dir() => {
                empty_folder(&path);
                let _ = fs::remove_dir(&path);
            }
            Ok(_) => {
                let _ = fs::remove_file(&path);
            }
            Err(_) => {}
        }
    }
}

/// Deletes every generated preview. They are rebuilt the next time they are needed.
/// Returns the bytes freed.
#[tauri::command]
pub fn clear_previews(app: AppHandle) -> Result<u64, String> {
    let thumbs = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("assets")
        .join("thumbs");
    let before = folder_bytes(&thumbs);
    empty_folder(&thumbs);
    Ok(before.saturating_sub(folder_bytes(&thumbs)))
}

/// Deletes imported files that no project and nothing in the Trash uses.
#[tauri::command]
pub fn clear_unused_content(app: AppHandle, state: State<'_, SharedLibrary>) -> Result<(), String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("assets");
    let mut library = state
        .lock()
        .map_err(|_| "the library is unavailable".to_string())?;
    let _ = crate::ipc::library::reclaim(&mut library, &dir);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_folder_size_counts_nested_files() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("a"), b"abc").unwrap();
        fs::create_dir(dir.path().join("sub")).unwrap();
        fs::write(dir.path().join("sub").join("b"), b"de").unwrap();
        assert_eq!(folder_bytes(dir.path()), 5);
        assert_eq!(folder_bytes(&dir.path().join("missing")), 0);
    }
}
