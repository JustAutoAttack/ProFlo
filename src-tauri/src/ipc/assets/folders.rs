use super::*;

#[derive(Serialize)]
pub struct FolderScan {
    pub(crate) name: String,
    pub(crate) paths: Vec<String>,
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

#[derive(Serialize)]
pub struct DropScan {
    pub(crate) files: Vec<String>,
    pub(crate) folders: Vec<FolderScan>,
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
