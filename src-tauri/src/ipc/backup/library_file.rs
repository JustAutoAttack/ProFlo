use super::*;

/// Asks where to save, then writes a copy of the whole library there. Returns the path,
/// or None if the person cancelled.
#[tauri::command]
pub async fn export_library(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
) -> Result<Option<String>, String> {
    let Some(chosen) = app
        .dialog()
        .file()
        .set_file_name(autobackup::file_name())
        .add_filter("ProFlo backup", &["pflob"])
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let mut path = chosen.into_path().map_err(err)?;
    // Always a .pflob, whatever the person typed
    if path
        .extension()
        .is_none_or(|extension| !extension.eq_ignore_ascii_case("pflob"))
    {
        path.set_extension("pflob");
    }
    let _running = autobackup::running();
    backup_to(&app, &state, &path)?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
pub async fn pick_backup_file(app: AppHandle) -> Result<Option<String>, String> {
    let Some(chosen) = app
        .dialog()
        .file()
        .add_filter("ProFlo backup", &["pflob"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(err)?;
    Ok(Some(path.display().to_string()))
}

#[tauri::command]
pub async fn choose_backup_folder(app: AppHandle) -> Result<Option<String>, String> {
    Ok(app
        .dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|folder| folder.into_path().ok())
        .map(|path| path.display().to_string()))
}

#[tauri::command]
pub fn default_backup_folder(app: AppHandle) -> Result<String, String> {
    Ok(default_folder(&app)?.display().to_string())
}

/// What a backup file holds, shown before anything is restored.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preview {
    pub created_at: u64,
    pub app_version: String,
    pub format_version: u32,
    pub projects: u64,
    pub items: u64,
    pub images: u64,
    pub bytes: u64,
    pub has_settings: bool,
}

/// Reads a backup and checks everything but the images: manifest, checksums, and that the
/// library inside is sound.
pub(crate) fn read_checked(path: &Path) -> Result<backup::Backup, String> {
    let file = File::open(path).map_err(|error| format!("could not open the file: {error}"))?;
    let found = backup::read_archive(file).map_err(err)?;
    validate_library(&found.data.objects, &found.data.placements).map_err(err)?;
    backup::validate_tags(&found.data)?;
    Ok(found)
}

pub(crate) fn open_file(path: &Path) -> Result<File, String> {
    File::open(path).map_err(|error| format!("could not open the file: {error}"))
}

/// Checks a backup and says what is in it. Changes nothing.
#[tauri::command]
pub async fn inspect_backup(path: String) -> Result<Preview, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = PathBuf::from(path);
        if is_snapshot_file(&path) {
            return inspect_snapshot(&path);
        }
        let found = read_checked(&path)?;
        // Every image must be in the file. They are read in full when restoring.
        backup::check_assets(open_file(&path)?, &found.data.assets, false).map_err(err)?;
        Ok(Preview {
            created_at: found.manifest.created_at,
            app_version: found.manifest.app_version.clone(),
            format_version: found.manifest.format_version,
            projects: found.data.objects.iter().filter(|o| o.project).count() as u64,
            items: found.data.placements.len() as u64,
            images: found.data.assets.len() as u64,
            bytes: fs::metadata(&path).map(|meta| meta.len()).unwrap_or(0),
            has_settings: !found.settings.app.is_null(),
        })
    })
    .await
    .map_err(err)?
}

/// Restores a backup. The whole file is checked first, images included, then a safety copy of
/// the current library is saved, then everything is replaced in one transaction. Nothing
/// changes unless every step before the replacement succeeded. Machine-local settings are kept.
#[tauri::command]
pub async fn restore_backup(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    path: String,
) -> Result<Snapshot, String> {
    if is_snapshot_file(Path::new(&path)) {
        return restore_snapshot(app, state, PathBuf::from(path)).await;
    }
    let path = PathBuf::from(path);
    let found = {
        let path = path.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let found = read_checked(&path)?;
            backup::check_assets(open_file(&path)?, &found.data.assets, true).map_err(err)?;
            Ok::<_, String>(found)
        })
        .await
        .map_err(err)??
    };

    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    save_safety_copy(&app, &library, crate::vault::Kind::BeforeRestore)?;

    let backup::Backup { data, settings, .. } = found;
    // Files first: if this fails, the library is still untouched
    backup::extract_assets(open_file(&path)?, &data.assets, &dir).map_err(err)?;

    // The portable preferences are replaced. This computer's own are never touched.
    let mut stored = backup::restorable_ui(&settings);
    stored.push((
        PORTABLE_KEY.to_string(),
        backup::portable_blob(&settings.app),
    ));

    let LibraryData {
        objects,
        placements,
        tags,
        tag_links,
        assets,
    } = data;
    let listed = assets.iter().map(|asset| asset.id.clone()).collect();
    let snapshot = library
        .restore_all(objects, placements, tags, tag_links, assets, stored)
        .map_err(err)?;
    // The replacement only adds image records, so forget and delete the ones that the
    // backup does not list. The safety copy above still holds them.
    let _ = crate::ipc::library::keep_only(&mut library, &dir, &listed);
    Ok(snapshot)
}
