//! What the interface needs to draw the backup meter and the manager: what the Vault holds,
//! the limits, and whether the folder is there at all. Read-only: nothing here creates,
//! repairs or deletes anything.
//!
//! `Vault::scan` opens every snapshot, so call this off the interface's threads.

use super::prune;
use super::store::{self, Vault};
use super::FOLDER;
use crate::autobackup::Plan;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    pub folder: String,
    /// False when the folder's drive is not connected, or its Vault lost its marker.
    pub available: bool,
    /// The restore point files only. This is what the limit counts. Their images are
    /// `pool_bytes`, shown apart.
    pub used: u64,
    pub limit: u64,
    pub target: u64,
    pub keep: u64,
    pub snapshots: u64,
    /// Snapshots that do not open. Never deleted, and they stop pool cleanup.
    pub unreadable: u64,
    /// Seconds since the epoch, from this folder's own marker. 0 for never.
    pub last_backup: u64,
    pub pool_bytes: u64,
    /// The newest regular snapshot's own size, for "each backup is about".
    pub newest_bytes: u64,
    /// The backups are on the same drive as the library, so they do not survive losing it.
    pub same_drive: bool,
}

/// The Vault in `folder` against the limits in `plan`. A folder with no Vault yet is ready
/// and empty. A missing drive, or a Vault folder without its marker, is not available. The
/// built-in `default` folder is always ready, because opening it makes it.
pub fn read(folder: &Path, default: Option<&Path>, plan: &Plan) -> Status {
    let mut status = Status {
        folder: folder.display().to_string(),
        available: true,
        used: 0,
        limit: plan.limit,
        target: plan.target,
        keep: plan.keep as u64,
        snapshots: 0,
        unreadable: 0,
        last_backup: 0,
        pool_bytes: 0,
        newest_bytes: 0,
        same_drive: false,
    };
    match Vault::existing(folder) {
        Some(vault) => {
            let scan = vault.scan();
            status.used = prune::used(&scan.entries, &prune::PoolSizes::new());
            status.snapshots = scan.entries.len() as u64;
            status.unreadable = scan.entries.iter().filter(|e| !e.readable).count() as u64;
            status.pool_bytes = scan.pool.values().sum();
            status.newest_bytes = scan
                .entries
                .iter()
                .rev()
                .find(|entry| entry.readable && !entry.kind.is_safety())
                .map(|entry| entry.bytes)
                .unwrap_or(0);
            status.last_backup = store::read_marker(vault.root()).last;
        }
        None => {
            let first_use =
                !folder.join(FOLDER).exists() && (folder.is_dir() || default == Some(folder));
            status.available = first_use;
        }
    }
    status
}

/// True when both paths are on the same drive or volume. A path that does not exist yet is
/// judged by its nearest folder that does. When it cannot tell, the answer is no, so a
/// warning is never raised without a reason.
pub fn same_drive(a: &Path, b: &Path) -> bool {
    match (volume(a), volume(b)) {
        (Some(first), Some(second)) => first == second,
        _ => false,
    }
}

#[cfg(unix)]
fn volume(path: &Path) -> Option<String> {
    use std::os::unix::fs::MetadataExt;
    let mut here = Some(path);
    while let Some(candidate) = here {
        if let Ok(meta) = candidate.metadata() {
            return Some(meta.dev().to_string());
        }
        here = candidate.parent();
    }
    None
}

#[cfg(windows)]
fn volume(path: &Path) -> Option<String> {
    use std::path::Component;
    match path.components().next()? {
        Component::Prefix(prefix) => {
            Some(prefix.as_os_str().to_string_lossy().to_lowercase())
        }
        _ => None,
    }
}

#[cfg(not(any(unix, windows)))]
fn volume(_path: &Path) -> Option<String> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::backup::LibraryData;
    use crate::model::{Object, ObjectKind};
    use crate::vault::snapshot::{self, SnapshotData};
    use std::fs;
    use std::io::Cursor;

    const MB: u64 = 1024 * 1024;

    fn plan() -> Plan {
        Plan {
            enabled: true,
            interval: 3600,
            keep: 10,
            limit: 3 * 1024 * MB,
            target: 2 * 1024 * MB,
        }
    }

    fn write_snap(vault: &Vault, name: &str, created_at: u64) -> u64 {
        let data = SnapshotData {
            library: LibraryData {
                objects: vec![Object::new(1, ObjectKind::Space, "Home")],
                placements: Vec::new(),
                tags: Vec::new(),
                tag_links: Vec::new(),
                assets: Vec::new(),
            },
            settings: String::new(),
        };
        let bytes = snapshot::write_archive(Cursor::new(Vec::new()), &data, "1.0.0", created_at)
            .unwrap()
            .into_inner();
        store::write_atomic(&vault.snapshot_path(name), &bytes).unwrap();
        bytes.len() as u64
    }

    #[test]
    fn a_folder_with_no_vault_yet_is_ready_and_empty() {
        let dir = tempfile::tempdir().unwrap();
        let status = read(dir.path(), None, &plan());
        assert!(status.available);
        assert_eq!((status.used, status.snapshots, status.last_backup), (0, 0, 0));
        assert_eq!(status.limit, 3 * 1024 * MB);
        assert_eq!(status.target, 2 * 1024 * MB);
        assert_eq!(status.keep, 10);
        // Reading never creates anything
        assert!(!dir.path().join(FOLDER).exists());
    }

    #[test]
    fn a_drive_that_is_not_there_is_unavailable_but_the_default_folder_is_ready() {
        let dir = tempfile::tempdir().unwrap();
        let gone = dir.path().join("Volumes").join("USB");
        assert!(!read(&gone, None, &plan()).available);
        assert!(read(&gone, Some(&gone), &plan()).available);
        assert!(!gone.exists());
    }

    #[test]
    fn a_vault_folder_without_its_marker_is_unavailable() {
        let dir = tempfile::tempdir().unwrap();
        fs::create_dir(dir.path().join(FOLDER)).unwrap();
        assert!(!read(dir.path(), None, &plan()).available);
    }

    #[test]
    fn folders_on_one_drive_are_the_same_drive() {
        let dir = tempfile::tempdir().unwrap();
        assert!(same_drive(dir.path(), &dir.path().join("a").join("b")));
        assert!(same_drive(dir.path(), dir.path()));
    }

    #[test]
    fn a_vault_reports_what_it_holds() {
        let dir = tempfile::tempdir().unwrap();
        let vault = Vault::open(dir.path()).unwrap();
        let first = write_snap(&vault, "ProFlo-1.pflsnap", 100);
        let second = write_snap(&vault, "ProFlo-2.pflsnap", 200);
        fs::write(vault.snapshot_path("ProFlo-3.pflsnap"), b"garbage").unwrap();
        store::write_marker(
            vault.root(),
            &store::Marker {
                revision: 4,
                last: 1234,
            },
        )
        .unwrap();

        let status = read(dir.path(), None, &plan());
        assert!(status.available);
        assert_eq!(status.snapshots, 3);
        assert_eq!(status.unreadable, 1);
        assert_eq!(status.used, first + second + 7);
        assert_eq!(status.pool_bytes, 0);
        assert_eq!(status.newest_bytes, second);
        assert_eq!(status.last_backup, 1234);
    }
}
