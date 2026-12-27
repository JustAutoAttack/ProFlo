use super::*;

/// One backup in the Vault, as the manager lists it.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupRow {
    pub name: String,
    /// Full path, so the interface can hand it to `inspect_backup` and `restore_backup`.
    pub path: String,
    pub kind: &'static str,
    pub created_at: u64,
    pub bytes: u64,
    pub pinned: bool,
    /// False when the file does not open. Such a file is never deleted.
    pub readable: bool,
    pub projects: u64,
    pub items: u64,
    pub images: u64,
}

pub(crate) fn kind_label(kind: crate::vault::Kind) -> &'static str {
    use crate::vault::Kind;
    match kind {
        Kind::Auto => "auto",
        Kind::Manual => "manual",
        Kind::PreUpdate => "preUpdate",
        Kind::BeforeRestore => "beforeRestore",
        Kind::BeforeReset => "beforeReset",
    }
}

pub(crate) fn vault_folder(app: &AppHandle) -> Result<PathBuf, String> {
    let state = app.state::<SharedLibrary>();
    let library = state.lock().map_err(lock_error)?;
    let folder = backup_folder(app, &library)?;
    Ok(folder)
}

/// The Vault if it is there. Creates nothing.
pub(crate) fn existing_vault(
    app: &AppHandle,
) -> Result<Option<crate::vault::store::Vault>, String> {
    let folder = vault_folder(app)?;
    Ok(crate::vault::store::Vault::existing(&folder))
}

pub(crate) fn require_vault(app: &AppHandle) -> Result<crate::vault::store::Vault, String> {
    let folder = vault_folder(app)?;
    crate::vault::store::Vault::existing(&folder).ok_or_else(|| {
        format!(
            "The backup folder {} is not available. Reconnect the drive, or choose another folder.",
            folder.display()
        )
    })
}

/// Only plain names of our own snapshots, never a path.
pub(crate) fn snapshot_name(name: &str) -> Result<(), String> {
    if crate::vault::Kind::from_name(name).is_none() || name.contains(['/', '\\', ':']) {
        return Err(format!("{name} is not a ProFlo backup"));
    }
    Ok(())
}

pub(crate) fn is_snapshot_file(path: &Path) -> bool {
    path.extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case(crate::vault::SNAPSHOT_EXT))
}

/// The pool beside a snapshot: `<root>/snapshots/<file>` has its pool at `<root>/pool`.
/// Refuses a snapshot that is not inside a ProFlo Saves folder with its marker.
pub(crate) fn pool_beside(path: &Path) -> Result<PathBuf, String> {
    let root = path
        .parent()
        .filter(|dir| {
            dir.file_name()
                .is_some_and(|name| name == crate::vault::SNAPSHOTS)
        })
        .and_then(Path::parent)
        .filter(|root| root.join(crate::vault::MARKER).is_file())
        .ok_or_else(|| {
            "this snapshot is not inside a ProFlo saves folder, so its images cannot be found"
                .to_string()
        })?;
    Ok(root.join(crate::vault::POOL))
}

/// What a snapshot holds, shown before it is restored. Every image must be in the pool.
pub(crate) fn inspect_snapshot(path: &Path) -> Result<Preview, String> {
    let pool = pool_beside(path)?;
    let found = crate::vault::snapshot::verify(path, &pool, false)?;
    let library = &found.data.library;
    Ok(Preview {
        created_at: found.manifest.created_at,
        app_version: found.manifest.app_version.clone(),
        format_version: found.manifest.format_version,
        projects: library.objects.iter().filter(|o| o.project).count() as u64,
        items: library.placements.len() as u64,
        images: library.assets.len() as u64,
        bytes: fs::metadata(path).map(|meta| meta.len()).unwrap_or(0),
        has_settings: !found.data.settings.is_empty(),
    })
}

/// Copies one image from the pool into the library's image folder, unless it is there.
pub(crate) fn restore_image(
    pool: &Path,
    dir: &Path,
    asset: &crate::domain::model::Asset,
) -> Result<(), String> {
    let target = dir.join(&asset.file);
    if asset.live || target.is_file() {
        return Ok(());
    }
    let from = crate::vault::pool::path_for(pool, asset)?;
    fs::create_dir_all(dir).map_err(|error| format!("could not use the image folder: {error}"))?;
    let mut name: OsString = target.as_os_str().to_owned();
    name.push(".part");
    let partial = PathBuf::from(name);
    let copied = fs::copy(&from, &partial).and_then(|_| fs::rename(&partial, &target));
    if let Err(error) = copied {
        let _ = fs::remove_file(&partial);
        return Err(format!("could not restore image {}: {error}", asset.name));
    }
    Ok(())
}

/// Restores a snapshot from the Vault. The snapshot and every image it needs are checked
/// first (images are hashed), then a safety copy of the current library is saved, then the
/// images are copied out of the pool, then everything is replaced in one transaction.
pub(crate) async fn restore_snapshot(
    app: AppHandle,
    state: State<'_, SharedLibrary>,
    path: PathBuf,
) -> Result<Snapshot, String> {
    let (found, pool) = {
        let path = path.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let pool = pool_beside(&path)?;
            let found = crate::vault::snapshot::verify(&path, &pool, true)?;
            Ok::<_, String>((found, pool))
        })
        .await
        .map_err(err)??
    };

    let _running = autobackup::running();
    let dir = assets_dir(&app)?;
    let mut library = state.lock().map_err(lock_error)?;

    save_safety_copy(&app, &library, crate::vault::Kind::BeforeRestore)?;

    let crate::vault::snapshot::SnapshotData {
        library: data,
        settings,
    } = found.data;
    // Files first: if this fails, the library is still untouched
    for asset in &data.assets {
        restore_image(&pool, &dir, asset)?;
    }
    // The portable preferences replace the current ones, exactly as for a restore from a
    // .pflob. This computer's own are never touched.
    let mut stored = Vec::new();
    if serde_json::from_str::<Value>(&settings).is_ok_and(|value| value.is_object()) {
        stored.push((PORTABLE_KEY.to_string(), settings));
    }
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
    let _ = crate::ipc::library::keep_only(&mut library, &dir, &listed);
    Ok(snapshot)
}

/// Every backup in the Vault, newest first. A drive that is not connected lists nothing:
/// `backup_status` is what says why.
#[tauri::command]
pub async fn list_backups(app: AppHandle) -> Result<Vec<BackupRow>, String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<Vec<BackupRow>, String> {
        let Some(vault) = existing_vault(&app)? else {
            return Ok(Vec::new());
        };
        let scan = vault.scan();
        let mut rows: Vec<BackupRow> = scan
            .entries
            .iter()
            .map(|entry| {
                let path = vault.snapshot_path(&entry.name);
                let counts = if entry.readable {
                    crate::vault::snapshot::open(&path).ok().map(|file| {
                        (
                            file.manifest.counts.projects,
                            file.manifest.counts.items,
                            file.manifest.counts.images,
                        )
                    })
                } else {
                    None
                };
                let (projects, items, images) = counts.unwrap_or((0, 0, 0));
                BackupRow {
                    name: entry.name.clone(),
                    path: path.display().to_string(),
                    kind: kind_label(entry.kind),
                    created_at: entry.created_at,
                    bytes: entry.bytes,
                    pinned: entry.pinned,
                    readable: entry.readable,
                    projects,
                    items,
                    images,
                }
            })
            .collect();
        rows.reverse();
        Ok(rows)
    })
    .await
    .map_err(err)?
}

/// Pins or unpins a backup. Pruning skips pinned ones.
#[tauri::command]
pub async fn pin_backup(app: AppHandle, name: String, pinned: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let vault = require_vault(&app)?;
        vault.set_pinned(&name, pinned)
    })
    .await
    .map_err(err)?
}

/// Deletes one backup (after confirming it opens), then the pool images that no readable
/// backup uses any more. Pool cleanup is skipped while any backup is unreadable.
#[tauri::command]
pub async fn delete_backup(app: AppHandle, name: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let _running = autobackup::running();
        let vault = require_vault(&app)?;
        vault.delete_snapshot(&name)?;
        let scan = vault.scan();
        vault.cleanup_with(&scan, &std::collections::HashSet::new());
        Ok(())
    })
    .await
    .map_err(err)?
}

/// Opens a backup and checks that every image it needs is in the pool and undamaged.
/// Changes nothing. Rejects with what is wrong.
#[tauri::command]
pub async fn verify_backup(app: AppHandle, name: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        snapshot_name(&name)?;
        let vault = require_vault(&app)?;
        crate::vault::snapshot::verify(&vault.snapshot_path(&name), &vault.pool_dir(), true)
            .map(|_| ())
    })
    .await
    .map_err(err)?
}

/// Shows one backup in the system file manager, or with no name, opens the Vault's folder.
#[tauri::command]
pub async fn reveal_backup(app: AppHandle, name: Option<String>) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let vault = require_vault(&app)?;
    match name {
        Some(name) => {
            snapshot_name(&name)?;
            app.opener()
                .reveal_item_in_dir(vault.snapshot_path(&name))
                .map_err(err)
        }
        None => app
            .opener()
            .open_path(vault.root().display().to_string(), None::<&str>)
            .map_err(err),
    }
}
