//! What the interface needs to draw the backup meter and the manager: what the Vault holds,
//! the limits, and whether the folder is there at all. Read-only: nothing here creates,
//! repairs or deletes anything.
//!
//! `Vault::scan` opens every snapshot, so call this off the interface's threads.

use super::prune;
use super::store::{self, Vault};
use super::FOLDER;
use crate::app::autobackup::Plan;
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
mod tests;
