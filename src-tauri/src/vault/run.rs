//! Making one backup: the orchestration around the pure pieces.
//!
//! 1. Gather the library under its lock, then let go of it. All file work happens unlocked.
//! 2. Build the snapshot in memory, so its size is exact, and list the images it needs.
//! 3. Pre-flight: free disk. Short of space: fail clearly, delete nothing.
//! 4. Make room (`plan_make_room`). No room: tell the person, delete nothing, write nothing.
//! 5. Copy new images into the pool, then write the snapshot (`.tmp`, fsync, rename).
//! 6. Verify it. An unverified backup is removed and never triggers pruning.
//! 7. Record this folder's marker, pin it if it is a manual one, then prune.
//!
//! Events: `backup-started`, `backup-progress`, `backup-blocked`. The callers emit
//! `backup-done` or `backup-error` as before.

use super::prune::{self, Incoming, Limits, Room};
use super::snapshot::{self, SnapshotData};
use super::store::{self, Marker, Vault};
use super::{Kind, file_name, pool};
use crate::app::autobackup::{self, Plan};
use crate::files::backup::PortableSettings;
use crate::ipc::backup::{
    Gathered, app_settings, assets_dir, backup_folder, default_folder, gather, now,
};
use crate::ipc::dashboard::LAST_BACKUP_KEY;
use crate::ipc::library::SharedLibrary;
use serde::Serialize;
use std::collections::HashSet;
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager};

enum Failure {
    NoRoom { needed: u64, limit: u64 },
    Other(String),
}

impl From<String> for Failure {
    fn from(message: String) -> Self {
        Failure::Other(message)
    }
}

#[derive(Clone, Serialize)]
struct Started {
    kind: &'static str,
}

#[derive(Clone, Serialize)]
struct Progress {
    done: usize,
    total: usize,
}

/// Sent when no backup can fit. The interface keeps it on screen until it is resolved, with an
/// "Open backup manager" action.
#[derive(Clone, Serialize)]
struct Blocked {
    needed: u64,
    limit: u64,
    message: String,
}

fn label(kind: Kind) -> &'static str {
    match kind {
        Kind::Auto => "auto",
        Kind::Manual => "manual",
        Kind::PreUpdate => "pre-update",
        Kind::BeforeRestore => "before-restore",
        Kind::BeforeReset => "before-reset",
    }
}

/// The portable settings as the snapshot stores them: one opaque JSON blob.
fn portable_blob(settings: &PortableSettings) -> String {
    crate::files::backup::portable_blob(&settings.app)
}

/// Writes a new snapshot of the library into the Vault, with its images in the pool, then
/// prunes. The caller holds `autobackup::running()`. Returns the snapshot's path.
pub fn backup(app: &AppHandle, kind: Kind) -> Result<PathBuf, String> {
    let state = app.state::<SharedLibrary>();
    let (gathered, plan, folder) = {
        let library = state
            .lock()
            .map_err(|_| "the library is unavailable".to_string())?;
        let plan = autobackup::plan_from(&app_settings(&library));
        let folder = backup_folder(app, &library)?;
        (gather(&library)?, plan, folder)
    };
    let _ = app.emit("backup-started", Started { kind: label(kind) });

    // The built-in folder is on this computer's own disk, so it is always safe to make.
    // Any other folder must already be there, or it is a drive that is not connected.
    if default_folder(app).is_ok_and(|default| default == folder) {
        fs::create_dir_all(&folder).map_err(|error| {
            format!(
                "the backup folder {} cannot be used: {error}",
                folder.display()
            )
        })?;
    }
    let vault = Vault::open(&folder)?;
    let assets = assets_dir(app)?;

    let path = match write_snapshot(app, &vault, &gathered, &plan, kind, &assets) {
        Ok(path) => path,
        Err(Failure::NoRoom { needed, limit }) => {
            let message = format!(
                "Restore points are full. ProFlo needs {} but the limit is {}. Open the restore points \
                 to make room.",
                store::human(needed),
                store::human(limit)
            );
            let _ = app.emit(
                "backup-blocked",
                Blocked {
                    needed,
                    limit,
                    message: message.clone(),
                },
            );
            return Err(message);
        }
        Err(Failure::Other(message)) => return Err(message),
    };

    // From here the backup exists and is verified. Nothing below may fail it.
    let marker = Marker {
        revision: gathered.revision,
        last: now(),
    };
    if let Err(error) = store::write_marker(vault.root(), &marker) {
        eprintln!("could not note the backup in the folder: {error}");
    }
    if let Ok(mut library) = state.lock() {
        let _ = library.put_setting(LAST_BACKUP_KEY, &now().to_string());
    }
    if kind.pinned_by_default()
        && let Some(name) = path.file_name().and_then(|name| name.to_str())
        && let Err(error) = vault.set_pinned(name, true)
    {
        eprintln!("could not pin the backup: {error}");
    }
    prune_after(&vault, &plan);
    Ok(path)
}

fn write_snapshot(
    app: &AppHandle,
    vault: &Vault,
    gathered: &Gathered,
    plan: &Plan,
    kind: Kind,
    assets: &Path,
) -> Result<PathBuf, Failure> {
    let created_at = now();
    let data = SnapshotData {
        library: gathered.data.clone(),
        settings: portable_blob(&gathered.settings),
    };
    let bytes = snapshot::write_archive(
        Cursor::new(Vec::new()),
        &data,
        env!("CARGO_PKG_VERSION"),
        created_at,
    )
    .map_err(|error| Failure::Other(error.to_string()))?
    .into_inner();

    // What it needs, with sizes: from the pool if it is there, else from the library
    let scan = vault.scan();
    let mut images = Vec::new();
    for asset in data.library.assets.iter().filter(|asset| !asset.live) {
        let size = match scan.pool.get(&asset.id) {
            Some(size) => *size,
            None => fs::metadata(assets.join(&asset.file))
                .map(|meta| meta.len())
                .map_err(|error| {
                    Failure::Other(format!("could not read image {}: {error}", asset.name))
                })?,
        };
        images.push((asset.id.clone(), size));
    }
    let incoming = Incoming {
        snapshot_bytes: bytes.len() as u64,
        images,
    };
    let needed: HashSet<String> = incoming.images.iter().map(|(id, _)| id.clone()).collect();

    // Pre-flight: free disk
    if let Some(free) = store::free_space(vault.root()) {
        store::check_free_space(free, incoming.cost(&scan.pool), store::MARGIN)?;
    }

    // Safety copies are always written: the limit never blocks them
    let room = if kind.is_safety() {
        Room::Fits { delete: Vec::new() }
    } else {
        // The limit covers the restore point files only. Their images are shown apart,
        // and the free-disk check above is what guards them.
        let counted = Incoming {
            snapshot_bytes: incoming.snapshot_bytes,
            images: Vec::new(),
        };
        prune::plan_make_room(
            &scan.entries,
            &prune::PoolSizes::new(),
            &counted,
            plan.limit,
        )
    };
    match room {
        Room::NoRoom { needed, limit } => return Err(Failure::NoRoom { needed, limit }),
        Room::Fits { delete } => {
            for name in &delete {
                vault.delete_snapshot(name)?;
            }
            if !delete.is_empty() {
                vault.cleanup_with(&vault.scan(), &needed);
            }
        }
    }

    pool::add_missing(
        &vault.pool_dir(),
        assets,
        &data.library.assets,
        &mut |done, total| {
            let _ = app.emit("backup-progress", Progress { done, total });
        },
    )?;

    let name = file_name(kind, created_at, &vault.file_names());
    let path = vault.snapshot_path(&name);
    store::write_atomic(&path, &bytes)?;
    if let Err(error) = snapshot::verify(&path, &vault.pool_dir(), false) {
        let _ = fs::remove_file(&path);
        return Err(Failure::Other(format!(
            "the new backup did not verify, so it was removed: {error}"
        )));
    }
    Ok(path)
}

/// After a verified backup: trim to the keep count and target, apply the safety copies'
/// retention, then free pool images nothing needs. Failures here are noted and ignored.
fn prune_after(vault: &Vault, plan: &Plan) {
    let mut scan = vault.scan();
    let pruned = prune::plan_prune(
        &scan.entries,
        &prune::PoolSizes::new(),
        Limits {
            limit: plan.limit,
            target: plan.target,
            keep: plan.keep,
        },
    );
    let mut deleted_any = false;
    for name in &pruned.delete {
        match vault.delete_snapshot(name) {
            Ok(()) => deleted_any = true,
            Err(error) => eprintln!("could not prune {name}: {error}"),
        }
    }
    if deleted_any {
        scan = vault.scan();
    }
    vault.cleanup_with(&scan, &HashSet::new());
}

/// A safety copy of the library as it is now (`BeforeRestore` or `BeforeReset`), as a snapshot
/// in the Vault. The caller already holds the library lock because it is about to replace the
/// library, so the library is passed in. Always written: the limit never blocks it. It is not
/// recorded as the "last backup". Pruning then applies the safety copies' own retention.
pub fn safety_copy(
    app: &AppHandle,
    library: &crate::domain::edits::Library<crate::storage::SqliteStorage>,
    kind: Kind,
) -> Result<PathBuf, String> {
    debug_assert!(kind.is_safety());
    let plan = autobackup::plan_from(&app_settings(library));
    let folder = backup_folder(app, library)?;
    let gathered = gather(library)?;
    if default_folder(app).is_ok_and(|default| default == folder) {
        fs::create_dir_all(&folder).map_err(|error| {
            format!(
                "the backup folder {} cannot be used: {error}",
                folder.display()
            )
        })?;
    }
    let vault = Vault::open(&folder)?;
    let assets = assets_dir(app)?;
    let path = match write_snapshot(app, &vault, &gathered, &plan, kind, &assets) {
        Ok(path) => path,
        Err(Failure::NoRoom { .. }) => return Err("there is no room for a safety copy".into()),
        Err(Failure::Other(message)) => return Err(message),
    };
    prune_after(&vault, &plan);
    Ok(path)
}
