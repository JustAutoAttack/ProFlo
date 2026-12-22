use super::*;

/// What a project export would hold, shown before any file is written.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportSummary {
    pub items: u64,
    pub images: u64,
    /// Items that also live outside the project and come along as copies.
    pub outside: u64,
}

#[tauri::command]
pub fn project_export_summary(
    state: State<'_, SharedLibrary>,
    project: Id,
) -> Result<ExportSummary, String> {
    let library = state.lock().map_err(lock_error)?;
    let data = library.export_project(project).map_err(err)?;
    Ok(ExportSummary {
        items: data.placements.len() as u64,
        images: data.assets.len() as u64,
        outside: data.outside,
    })
}

/// Written beside its final name, flushed, then renamed, like a backup.
pub(crate) fn write_project(path: &Path, data: &ProjectData, assets: &Path) -> Result<(), String> {
    let mut temp_name: OsString = path.as_os_str().to_owned();
    temp_name.push(".tmp");
    let temp = PathBuf::from(temp_name);

    let result = (|| -> Result<(), String> {
        let file = File::create(&temp)
            .map_err(|error| format!("could not create the project file: {error}"))?;
        let file = project::write_archive(
            file,
            data,
            env!("CARGO_PKG_VERSION"),
            now(),
            assets,
            true,
        )
        .map_err(err)?;
        file.sync_all()
            .map_err(|error| format!("could not write the project file: {error}"))?;
        fs::rename(&temp, path)
            .map_err(|error| format!("could not save the project file: {error}"))
    })();

    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}

/// Asks where to save, then writes the project and everything reachable from it there.
/// Returns the path, or None if the person cancelled.
#[tauri::command]
pub async fn export_project(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    project: Id,
) -> Result<Option<String>, String> {
    let (data, title) = {
        let library = state.lock().map_err(lock_error)?;
        let data = library.export_project(project).map_err(err)?;
        let title = data
            .objects
            .iter()
            .find(|object| object.id == project)
            .map(|object| object.title.clone())
            .unwrap_or_default();
        (data, title)
    };
    let stem: String = title
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || matches!(c, ' ' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let stem = if stem.trim().is_empty() {
        "Project".to_string()
    } else {
        stem.trim().to_string()
    };
    let Some(chosen) = app
        .dialog()
        .file()
        .set_file_name(format!("{stem}.pflop"))
        .add_filter("ProFlo project", &["pflop"])
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(err)?;
    write_project(&path, &data, &assets_dir(&app)?)?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
pub async fn pick_project_file(app: AppHandle) -> Result<Option<String>, String> {
    let Some(chosen) = app
        .dialog()
        .file()
        .add_filter("ProFlo project", &["pflop"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(err)?;
    Ok(Some(path.display().to_string()))
}

/// What a project file holds, shown before anything is imported.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPreview {
    pub title: String,
    pub created_at: u64,
    pub app_version: String,
    pub format_version: u32,
    pub items: u64,
    pub images: u64,
    pub outside: u64,
    pub bytes: u64,
}

/// Reads a project file and checks everything but the images: manifest, checksums, and that
/// what is inside is sound.
pub(crate) fn read_project_checked(path: &Path) -> Result<project::Project, String> {
    let found = project::read_archive(open_file(path)?).map_err(err)?;
    project::validate(&found.data).map_err(err)?;
    Ok(found)
}

/// Checks a project file and says what is in it. Changes nothing.
#[tauri::command]
pub async fn inspect_project(path: String) -> Result<ProjectPreview, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = PathBuf::from(path);
        let found = read_project_checked(&path)?;
        // Every image must be in the file. They are read in full when importing.
        project::check_assets(open_file(&path)?, &found.data.assets, false).map_err(err)?;
        let title = found
            .data
            .objects
            .iter()
            .find(|object| object.id == found.data.project)
            .map(|object| object.title.clone())
            .unwrap_or_default();
        Ok(ProjectPreview {
            title,
            created_at: found.manifest.created_at,
            app_version: found.manifest.app_version.clone(),
            format_version: found.manifest.format_version,
            items: found.data.placements.len() as u64,
            images: found.data.assets.len() as u64,
            outside: found.manifest.counts.outside,
            bytes: fs::metadata(&path).map(|meta| meta.len()).unwrap_or(0),
        })
    })
    .await
    .map_err(err)?
}

/// Imports a project file as a new project. The whole file is checked first, images included.
/// Nothing in the library changes unless every check passed, and the import is one undo step.
#[tauri::command]
pub async fn import_project(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    path: String,
) -> Result<Applied, String> {
    let path = PathBuf::from(path);
    let found = {
        let path = path.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let found = read_project_checked(&path)?;
            project::check_assets(open_file(&path)?, &found.data.assets, true).map_err(err)?;
            Ok::<_, String>(found)
        })
        .await
        .map_err(err)??
    };

    let dir = assets_dir(&app)?;
    // Files first: if this fails, the library is still untouched
    project::extract_assets(open_file(&path)?, &found.data.assets, &dir).map_err(err)?;

    let mut library = state.lock().map_err(lock_error)?;
    for asset in &found.data.assets {
        library.add_asset(asset).map_err(err)?;
    }
    library.import_project(found.data).map_err(err)
}
