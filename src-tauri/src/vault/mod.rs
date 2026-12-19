//! The Vault: version history for the library. Snapshots (`.pflsnap`) hold the library
//! without its images; the images live once in a shared, content-addressed pool.
//!
//! Layout under the person's chosen folder. The app touches only this subfolder:
//! ```text
//! <folder>/ProFlo Saves/
//!   marker
//!   snapshots/ProFlo-<UTC>.pflsnap
//!   pool/<first2hex>/<sha256>.<ext>
//!   <name>.pin            (beside its snapshot, in snapshots/)
//! ```
//! This is rollback, not disaster recovery: a pool on the same drive as the library does not
//! survive that drive failing. A `.pflob` on another drive is the disaster-recovery path.
//!
#![allow(dead_code)]

pub mod pool;
pub mod prune;
pub mod run;
pub mod snapshot;
pub mod status;
pub mod store;

use std::collections::HashSet;

/// The one subfolder of the chosen folder that ProFlo owns.
pub const FOLDER: &str = "ProFlo Saves";
/// Present while the drive is the right one. A missing marker means "drive not connected",
/// never "create it".
pub const MARKER: &str = "marker";
pub const SNAPSHOTS: &str = "snapshots";
pub const POOL: &str = "pool";
pub const SNAPSHOT_EXT: &str = "pflsnap";
pub const PIN_EXT: &str = "pin";

/// What a snapshot is for. Carried in its file name, so a folder listing can tell without
/// opening anything.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Kind {
    Auto,
    Manual,
    PreUpdate,
    BeforeRestore,
    BeforeReset,
}

impl Kind {
    pub const ALL: [Kind; 5] = [
        Kind::Auto,
        Kind::Manual,
        Kind::PreUpdate,
        Kind::BeforeRestore,
        Kind::BeforeReset,
    ];

    pub fn prefix(self) -> &'static str {
        match self {
            Kind::Auto => "ProFlo-",
            Kind::Manual => "manual-",
            Kind::PreUpdate => "pre-update-",
            Kind::BeforeRestore => "before-restore-",
            Kind::BeforeReset => "before-reset-",
        }
    }

    /// Safety copies have their own retention and are never pruned by the limits.
    pub fn is_safety(self) -> bool {
        matches!(self, Kind::BeforeRestore | Kind::BeforeReset)
    }

    /// Pre-update and manual backups start pinned. The person can unpin them.
    pub fn pinned_by_default(self) -> bool {
        matches!(self, Kind::Manual | Kind::PreUpdate)
    }

    /// The kind a snapshot file name says, or None if it is not one of ours.
    pub fn from_name(name: &str) -> Option<Kind> {
        let stem = name.strip_suffix(&format!(".{SNAPSHOT_EXT}"))?;
        Kind::ALL
            .into_iter()
            .find(|kind| stem.starts_with(kind.prefix()) && stem.len() > kind.prefix().len())
    }
}

/// `20261218T143005Z`: UTC, with seconds.
pub fn utc_stamp(created_at: u64) -> String {
    match chrono::DateTime::from_timestamp(created_at as i64, 0) {
        Some(time) => time.format("%Y%m%dT%H%M%SZ").to_string(),
        None => "00000000T000000Z".to_string(),
    }
}

/// A snapshot file name that is not in `taken`: `ProFlo-<UTC>.pflsnap`, then `-2`, `-3` if two
/// land in the same second. Nothing is ever overwritten. Order comes from the manifest's
/// `created_at`, never from this name.
pub fn file_name(kind: Kind, created_at: u64, taken: &HashSet<String>) -> String {
    let base = format!("{}{}", kind.prefix(), utc_stamp(created_at));
    let first = format!("{base}.{SNAPSHOT_EXT}");
    if !taken.contains(&first) {
        return first;
    }
    let mut number = 2;
    loop {
        let candidate = format!("{base}-{number}.{SNAPSHOT_EXT}");
        if !taken.contains(&candidate) {
            return candidate;
        }
        number += 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_says_its_kind_and_only_ours_are_recognized() {
        assert_eq!(
            Kind::from_name("ProFlo-20261218T143005Z.pflsnap"),
            Some(Kind::Auto)
        );
        assert_eq!(
            Kind::from_name("before-restore-20261218T143005Z.pflsnap"),
            Some(Kind::BeforeRestore)
        );
        assert_eq!(Kind::from_name("pre-update-1.pflsnap"), Some(Kind::PreUpdate));
        assert_eq!(Kind::from_name("notes.txt"), None);
        assert_eq!(Kind::from_name("ProFlo-2026.pflob"), None);
        assert_eq!(Kind::from_name("ProFlo-.pflsnap"), None);
        assert!(Kind::BeforeReset.is_safety() && !Kind::Auto.is_safety());
        assert!(Kind::Manual.pinned_by_default() && !Kind::Auto.pinned_by_default());
    }

    #[test]
    fn names_are_utc_with_seconds_and_never_collide() {
        let mut taken = HashSet::new();
        let first = file_name(Kind::Auto, 0, &taken);
        assert_eq!(first, "ProFlo-19700101T000000Z.pflsnap");
        taken.insert(first);
        let second = file_name(Kind::Auto, 0, &taken);
        assert_eq!(second, "ProFlo-19700101T000000Z-2.pflsnap");
        taken.insert(second);
        assert_eq!(
            file_name(Kind::Auto, 0, &taken),
            "ProFlo-19700101T000000Z-3.pflsnap"
        );
        // A collision name still reads as the same kind
        assert_eq!(
            Kind::from_name("ProFlo-19700101T000000Z-2.pflsnap"),
            Some(Kind::Auto)
        );
    }
}
