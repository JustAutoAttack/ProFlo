use super::*;

/// Everything a backup holds, read in one go while the library is locked, so it is consistent
/// even if an edit arrives while the file is being written.
pub(crate) struct Gathered {
    pub data: LibraryData,
    pub settings: PortableSettings,
    pub revision: u64,
}

pub(crate) fn gather(library: &Lib) -> Result<Gathered, String> {
    let snapshot = library.snapshot().map_err(err)?;
    let data = LibraryData {
        objects: snapshot.objects,
        placements: snapshot.placements,
        tags: snapshot.tags,
        tag_links: snapshot.tag_links,
        assets: library.assets().map_err(err)?,
    };
    let app = library.setting(PORTABLE_KEY).map_err(err)?;
    let ui = library.settings_with_prefix("ui.").map_err(err)?;
    Ok(Gathered {
        data,
        settings: backup::portable_settings(app.as_deref(), ui),
        revision: library.revision().map_err(err)?,
    })
}

/// Writes the archive beside its final name, flushes it to disk, then renames it into place,
/// so a crash never leaves a half-written backup under the real name.
pub(crate) fn write_backup(
    path: &Path,
    gathered: &Gathered,
    assets: &Path,
    require_all: bool,
) -> Result<(), String> {
    let mut temp_name: OsString = path.as_os_str().to_owned();
    temp_name.push(".tmp");
    let temp = PathBuf::from(temp_name);

    let result = (|| -> Result<(), String> {
        let file = File::create(&temp)
            .map_err(|error| format!("could not create the backup file: {error}"))?;
        let file = backup::write_archive(
            file,
            &gathered.data,
            &gathered.settings,
            env!("CARGO_PKG_VERSION"),
            now(),
            assets,
            require_all,
        )
        .map_err(err)?;
        file.sync_all()
            .map_err(|error| format!("could not write the backup file: {error}"))?;
        fs::rename(&temp, path).map_err(|error| format!("could not save the backup file: {error}"))
    })();

    if result.is_err() {
        let _ = fs::remove_file(&temp);
    }
    result
}

/// Remembered for the Dashboard and for the "only if something changed" rule. Failing to note
/// it must not fail the backup itself.
pub(crate) fn record(state: &SharedLibrary, _revision: u64) {
    if let Ok(mut library) = state.lock() {
        let _ = library.put_setting(LAST_BACKUP_KEY, &now().to_string());
    }
}

/// Backs the whole library up to `path`, making its folder if needed.
pub(crate) fn backup_to(app: &AppHandle, state: &SharedLibrary, path: &Path) -> Result<(), String> {
    let gathered = {
        let library = state.lock().map_err(lock_error)?;
        gather(&library)?
    };
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("the folder {} cannot be used: {error}", parent.display()))?;
    }
    write_backup(path, &gathered, &assets_dir(app)?, true)?;
    record(state, gathered.revision);
    Ok(())
}

/// A new snapshot in the Vault, then pruning (see `vault::run`). The caller holds
/// `autobackup::running()`.
pub(crate) fn backup_into_folder(app: &AppHandle) -> Result<PathBuf, String> {
    crate::vault::run::backup(app, crate::vault::Kind::Auto)
}

/// The kind of save the interface asked for. Anything unknown is a manual save.
pub(crate) fn manual_kind(name: Option<&str>) -> crate::vault::Kind {
    match name {
        Some("preUpdate") => crate::vault::Kind::PreUpdate,
        _ => crate::vault::Kind::Manual,
    }
}

/// Saves into the backup folder now, with no questions. `kind` is `"preUpdate"` for the save
/// made before an update, and nothing for a manual one. Returns the file's path.
#[tauri::command]
pub async fn backup_now(app: AppHandle, kind: Option<String>) -> Result<String, String> {
    let kind = manual_kind(kind.as_deref());
    tauri::async_runtime::spawn_blocking(move || {
        let _running = autobackup::running();
        let path = crate::vault::run::backup(&app, kind)?;
        let _ = app.emit("backup-done", ());
        Ok::<String, String>(path.display().to_string())
    })
    .await
    .map_err(err)?
}

/// What the header meter and the backup manager show: what the Vault holds against its
/// limits, and whether its folder is there. Reads only.
#[tauri::command]
pub async fn backup_status(app: AppHandle) -> Result<crate::vault::status::Status, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (plan, folder) = {
            let state = app.state::<SharedLibrary>();
            let library = state.lock().map_err(lock_error)?;
            let read = (
                autobackup::plan_from(&app_settings(&library)),
                backup_folder(&app, &library)?,
            );
            read
        };
        let default = default_folder(&app).ok();
        let mut status = crate::vault::status::read(&folder, default.as_deref(), &plan);
        if let Ok(library) = app_dir(&app) {
            status.same_drive = crate::vault::status::same_drive(&folder, &library);
        }
        Ok::<_, String>(status)
    })
    .await
    .map_err(err)?
}
