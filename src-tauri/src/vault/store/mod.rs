//! The Vault's folder: opening it, scanning it into `prune::Entry` values, pins, deleting,
//! pool cleanup, and the marker that holds this folder's own backup state.
//!
//! Only files that are recognized as ours are ever listed or touched. A file is deleted only
//! after it is confirmed to open as a ProFlo snapshot.

use super::pool::{self, PoolFile};
use super::prune::{Entry, PoolSizes};
use super::snapshot;
use super::{FOLDER, Kind, MARKER, PIN_EXT, POOL, SNAPSHOTS};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

/// Free space kept in reserve on top of what a backup needs.
pub const MARGIN: u64 = 128 * 1024 * 1024;

/// State that belongs to this folder, not to the library: what the last backup into it saw.
/// Switching folders therefore never makes ProFlo think a new drive is already backed up.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub struct Marker {
    /// The library revision the newest backup in this folder was made from.
    #[serde(default)]
    pub revision: u64,
    /// When it was made, seconds since the Unix epoch. 0 for never.
    #[serde(default)]
    pub last: u64,
}

pub struct Vault {
    root: PathBuf,
}

pub struct Scan {
    pub entries: Vec<Entry>,
    /// Size of each pool file, by image id.
    pub pool: PoolSizes,
    pub files: Vec<PoolFile>,
}

fn not_connected(folder: &Path) -> String {
    format!(
        "The backup folder {} is not available. Reconnect the drive, or choose another folder.",
        folder.display()
    )
}

impl Vault {
    /// Opens the Vault in `folder`. The marker proves it is the right drive: with no marker
    /// the folder is "not connected", and nothing is created. The one exception is first use:
    /// `folder` exists and has no `ProFlo Saves` in it yet, so one is made. (Choosing a
    /// folder in Settings will do that explicitly, and this shortcut can go.)
    pub fn open(folder: &Path) -> Result<Vault, String> {
        let root = folder.join(FOLDER);
        if !root.join(MARKER).is_file() {
            if root.exists() || !folder.is_dir() {
                return Err(not_connected(folder));
            }
            fs::create_dir(&root)
                .map_err(|error| format!("could not create {}: {error}", root.display()))?;
            write_marker(&root, &Marker::default())?;
        }
        let _ = fs::create_dir(root.join(SNAPSHOTS));
        Ok(Vault { root })
    }

    /// The Vault if it is already there and connected. Creates nothing.
    pub fn existing(folder: &Path) -> Option<Vault> {
        let root = folder.join(FOLDER);
        root.join(MARKER).is_file().then_some(Vault { root })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn snapshots_dir(&self) -> PathBuf {
        self.root.join(SNAPSHOTS)
    }

    pub fn pool_dir(&self) -> PathBuf {
        self.root.join(POOL)
    }

    pub fn snapshot_path(&self, name: &str) -> PathBuf {
        self.snapshots_dir().join(name)
    }

    pub fn pin_path(&self, name: &str) -> PathBuf {
        self.snapshots_dir().join(format!("{name}.{PIN_EXT}"))
    }

    /// Every file name in the snapshots folder, so a new name never overwrites anything.
    pub fn file_names(&self) -> HashSet<String> {
        fs::read_dir(self.snapshots_dir())
            .map(|entries| {
                entries
                    .flatten()
                    .map(|entry| entry.file_name().to_string_lossy().into_owned())
                    .collect()
            })
            .unwrap_or_default()
    }

    /// Lists the snapshots (readable or not) and the pool. Opening each snapshot reads its
    /// whole file, which is what makes "readable" and "refs" exact.
    pub fn scan(&self) -> Scan {
        let mut entries = Vec::new();
        if let Ok(found) = fs::read_dir(self.snapshots_dir()) {
            for item in found.flatten() {
                let name = item.file_name().to_string_lossy().into_owned();
                let Some(kind) = Kind::from_name(&name) else {
                    continue;
                };
                let Ok(meta) = item.metadata() else {
                    continue;
                };
                if !meta.is_file() {
                    continue;
                }
                let (created_at, readable, refs) = match snapshot::open(&item.path()) {
                    Ok(file) => (
                        file.manifest.created_at,
                        true,
                        snapshot::refs(&file.data),
                    ),
                    Err(_) => (modified(&meta), false, Vec::new()),
                };
                entries.push(Entry {
                    pinned: self.pin_path(&name).is_file(),
                    name,
                    created_at,
                    bytes: meta.len(),
                    kind,
                    readable,
                    refs,
                });
            }
        }
        entries.sort_by(|a, b| (a.created_at, &a.name).cmp(&(b.created_at, &b.name)));
        let files = pool::scan(&self.pool_dir());
        Scan {
            entries,
            pool: pool::sizes(&files),
            files,
        }
    }

    fn checked_name(name: &str) -> Result<(), String> {
        if Kind::from_name(name).is_none() || name.contains(['/', '\\', ':']) {
            return Err(format!("{name} is not a ProFlo backup"));
        }
        Ok(())
    }

    /// Deletes a snapshot and its pin, after confirming it opens as a ProFlo snapshot.
    pub fn delete_snapshot(&self, name: &str) -> Result<(), String> {
        Self::checked_name(name)?;
        let path = self.snapshot_path(name);
        snapshot::open(&path).map_err(|error| {
            format!("{name} was not deleted: it does not open as a ProFlo backup ({error})")
        })?;
        fs::remove_file(&path).map_err(|error| format!("could not delete {name}: {error}"))?;
        let _ = fs::remove_file(self.pin_path(name));
        Ok(())
    }

    /// Pins or unpins a snapshot. Pruning skips pinned ones.
    pub fn set_pinned(&self, name: &str, pinned: bool) -> Result<(), String> {
        Self::checked_name(name)?;
        if !self.snapshot_path(name).is_file() {
            return Err(format!("{name} is not in the backup folder"));
        }
        let pin = self.pin_path(name);
        if pinned {
            fs::write(&pin, b"pinned").map_err(|error| format!("could not pin {name}: {error}"))
        } else {
            match fs::remove_file(&pin) {
                Ok(()) => Ok(()),
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
                Err(error) => Err(format!("could not unpin {name}: {error}")),
            }
        }
    }

    /// Deletes pool files that no readable snapshot (or `extra`) references. Does nothing if
    /// any snapshot is unreadable. Returns the bytes freed. `scan` must be current.
    pub fn cleanup_with(&self, scan: &Scan, extra: &HashSet<String>) -> u64 {
        let mut referenced = extra.clone();
        for entry in &scan.entries {
            referenced.extend(entry.refs.iter().cloned());
        }
        let any_unreadable = scan.entries.iter().any(|entry| !entry.readable);
        let doomed = pool::plan_cleanup(&scan.files, &referenced, any_unreadable);
        pool::remove(&doomed)
    }

    /// Clears what a killed write leaves behind: `.tmp` snapshots and `.part` pool files.
    pub fn clear_partials(&self) {
        if let Ok(found) = fs::read_dir(self.snapshots_dir()) {
            for item in found.flatten() {
                let name = item.file_name().to_string_lossy().into_owned();
                if let Some(stem) = name.strip_suffix(".tmp")
                    && Kind::from_name(stem).is_some()
                {
                    let _ = fs::remove_file(item.path());
                }
            }
        }
        pool::clear_partials(&self.pool_dir());
        let _ = fs::remove_file(self.root.join(format!("{MARKER}.tmp")));
    }
}

fn modified(meta: &fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or(0)
}

/// Written beside its final name, flushed, then renamed, so a crash never leaves a half-written
/// file under the real name.
pub fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let mut name = path.as_os_str().to_owned();
    name.push(".tmp");
    let temp = PathBuf::from(name);
    let result = (|| -> std::io::Result<()> {
        let mut file = File::create(&temp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&temp, path)
    })();
    if let Err(error) = result {
        let _ = fs::remove_file(&temp);
        return Err(format!("could not write {}: {error}", path.display()));
    }
    Ok(())
}

/// What this folder's marker holds. Missing or unreadable means nothing yet.
pub fn read_marker(root: &Path) -> Marker {
    fs::read(root.join(MARKER))
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

/// The marker of the Vault in `folder`, without creating anything.
pub fn marker_in(folder: &Path) -> Marker {
    read_marker(&folder.join(FOLDER))
}

pub fn write_marker(root: &Path, marker: &Marker) -> Result<(), String> {
    let bytes = serde_json::to_vec(marker).map_err(|error| error.to_string())?;
    write_atomic(&root.join(MARKER), &bytes)
}

/// Free space on the drive that holds `path`, or None if it cannot be told.
pub fn free_space(path: &Path) -> Option<u64> {
    fs2::available_space(path).ok()
}

/// "1.9 GB", "12 MB", "750 KB".
pub fn human(bytes: u64) -> String {
    let b = bytes as f64;
    if b >= 1e9 {
        format!("{:.1} GB", b / 1e9)
    } else if b >= 1e6 {
        format!("{:.0} MB", b / 1e6)
    } else {
        format!("{:.0} KB", b / 1e3)
    }
}

/// Step 2 of the policy: with less free than the backup needs plus a margin, fail with a
/// clear message. Nothing has been deleted at this point, and nothing will be.
pub fn check_free_space(free: u64, needed: u64, margin: u64) -> Result<(), String> {
    let wanted = needed.saturating_add(margin);
    if free >= wanted {
        return Ok(());
    }
    Err(format!(
        "There is not enough free space on the backup drive: ProFlo needs about {} and {} is \
         free. Nothing was deleted.",
        human(wanted),
        human(free)
    ))
}

#[cfg(test)]
mod tests;
