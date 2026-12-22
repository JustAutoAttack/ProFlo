//! The pruning policy as pure functions: no files, no clock, no settings. The caller scans
//! the folder into `Entry` values, asks for a plan, and carries it out.
//!
//! Two halves of one policy, so each can be tested alone:
//! - `plan_make_room`: before writing. Makes room for the incoming snapshot under the hard
//!   limit, or says there is no room and deletes nothing.
//! - `plan_prune`: after a *verified* write. Trims to the keep count and the target, and
//!   applies the safety copies' own retention.
//!
//! Sizes are exact: a snapshot's file size, plus pool files counted once however many
//! snapshots reference them. Freeing a pool image needs every snapshot that references it to
//! go, and never happens while any snapshot is unreadable.
//!
//! Rules that hold everywhere:
//! - Only readable, unpinned, non-safety snapshots are ever candidates. An unreadable file is
//!   never touched, because we cannot confirm it is ours.
//! - The last readable regular snapshot (pinned ones count, safety copies do not) is never
//!   deleted.
//! - Pruning (not making room) never deletes the newest snapshot.
//! - Changing a setting never calls any of this to delete. Only a successful backup does.
//!   Calling `plan_prune` with hypothetical limits is how the slider previews deletions.

use super::Kind;
use std::collections::{HashMap, HashSet};

/// The most auto-backups anyone can ask to keep.
pub const MAX_KEEP: usize = 10;
/// Safety copies (`before-restore-*`, `before-reset-*`): the newest of each kind are kept.
pub const SAFETY_KEEP: usize = 2;

/// The bytes of each file in the pool, by image id. Sum of values is the pool's cost.
pub type PoolSizes = HashMap<String, u64>;

/// One snapshot file found in the folder.
#[derive(Debug, Clone, PartialEq)]
pub struct Entry {
    pub name: String,
    /// From the manifest, never from the file name.
    pub created_at: u64,
    /// The snapshot file's own size.
    pub bytes: u64,
    pub kind: Kind,
    pub pinned: bool,
    /// It opened as a ProFlo snapshot. False means damaged or unrecognized: never deleted,
    /// and it stops pool cleanup.
    pub readable: bool,
    /// The pool images it references.
    pub refs: Vec<String>,
}

/// A snapshot about to be written: its estimated size and the images it needs, with sizes.
#[derive(Debug, Clone, PartialEq)]
pub struct Incoming {
    pub snapshot_bytes: u64,
    pub images: Vec<(String, u64)>,
}

impl Incoming {
    fn refs(&self) -> HashSet<&str> {
        self.images.iter().map(|(id, _)| id.as_str()).collect()
    }

    /// What writing it adds: the snapshot, plus each image not already in the pool.
    pub fn cost(&self, pool: &PoolSizes) -> u64 {
        let mut seen = HashSet::new();
        let images: u64 = self
            .images
            .iter()
            .filter(|(id, _)| !pool.contains_key(id) && seen.insert(id.as_str()))
            .map(|(_, bytes)| *bytes)
            .sum();
        self.snapshot_bytes + images
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum Room {
    /// Write it, after deleting these (oldest first). May be empty.
    Fits { delete: Vec<String> },
    /// Even with everything deletable gone it does not fit. Delete nothing, write nothing,
    /// and show the persistent notice.
    NoRoom { needed: u64, limit: u64 },
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Limits {
    /// Hard cap on everything the Vault holds.
    pub limit: u64,
    /// Pruning trims down to this. Never above the limit.
    pub target: u64,
    /// Most unpinned auto-backups to hold. Capped at `MAX_KEEP`.
    pub keep: usize,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Prune {
    /// What to delete, in the order chosen.
    pub delete: Vec<String>,
    /// What the Vault would hold afterwards.
    pub used_after: u64,
}

/// Everything the Vault holds now: each snapshot file, and every file in the pool.
pub fn used(entries: &[Entry], pool: &PoolSizes) -> u64 {
    entries.iter().map(|entry| entry.bytes).sum::<u64>() + pool.values().sum::<u64>()
}

/// What deleting the entries in `deleted` gives back. Pool images count only when no
/// remaining snapshot, and nothing in `retained`, references them, and only if every snapshot
/// is readable.
fn freed(
    entries: &[Entry],
    pool: &PoolSizes,
    deleted: &HashSet<usize>,
    retained: &HashSet<&str>,
) -> u64 {
    let snapshots: u64 = deleted.iter().map(|&index| entries[index].bytes).sum();
    if entries.iter().any(|entry| !entry.readable) {
        return snapshots;
    }
    let mut still: HashSet<&str> = retained.clone();
    for (index, entry) in entries.iter().enumerate() {
        if !deleted.contains(&index) {
            still.extend(entry.refs.iter().map(String::as_str));
        }
    }
    let gone: HashSet<&str> = deleted
        .iter()
        .flat_map(|&index| entries[index].refs.iter().map(String::as_str))
        .filter(|id| !still.contains(id))
        .collect();
    snapshots + gone.iter().filter_map(|id| pool.get(*id)).sum::<u64>()
}

/// Entries that may be deleted, oldest first.
fn candidates(entries: &[Entry]) -> Vec<usize> {
    let mut order: Vec<usize> = (0..entries.len())
        .filter(|&index| {
            let entry = &entries[index];
            entry.readable && !entry.pinned && !entry.kind.is_safety()
        })
        .collect();
    order.sort_by(|&a, &b| {
        (entries[a].created_at, &entries[a].name).cmp(&(entries[b].created_at, &entries[b].name))
    });
    order
}

/// Deleting `index` must leave at least one readable regular snapshot (pinned ones count).
/// A safety copy does not count: it is not a backup the person would roll back to.
fn leaves_a_good_one(entries: &[Entry], deleted: &HashSet<usize>, index: usize) -> bool {
    entries.iter().enumerate().any(|(other, entry)| {
        other != index && entry.readable && !entry.kind.is_safety() && !deleted.contains(&other)
    })
}

/// Before writing: delete the oldest unpinned snapshots until `incoming` fits under `limit`.
/// If it still does not fit, `NoRoom`, and nothing is deleted.
pub fn plan_make_room(
    entries: &[Entry],
    pool: &PoolSizes,
    incoming: &Incoming,
    limit: u64,
) -> Room {
    let cost = incoming.cost(pool);
    // Images the incoming snapshot needs stay, even if only an old snapshot holds them now
    let retained = incoming.refs();
    let start = used(entries, pool);
    let mut deleted: HashSet<usize> = HashSet::new();
    let mut names = Vec::new();
    let mut now = start;
    for index in candidates(entries) {
        if now.saturating_add(cost) <= limit {
            break;
        }
        if !leaves_a_good_one(entries, &deleted, index) {
            continue;
        }
        deleted.insert(index);
        names.push(entries[index].name.clone());
        now = start - freed(entries, pool, &deleted, &retained).min(start);
    }
    if now.saturating_add(cost) <= limit {
        Room::Fits { delete: names }
    } else {
        Room::NoRoom {
            needed: now.saturating_add(cost),
            limit,
        }
    }
}

/// After a verified write: trim to the keep count and the target. Safety copies are cut to
/// the newest `SAFETY_KEEP` of each kind first. Pinned snapshots do not count toward `keep`.
/// The newest snapshot is never deleted.
pub fn plan_prune(entries: &[Entry], pool: &PoolSizes, limits: Limits) -> Prune {
    let keep = limits.keep.clamp(1, MAX_KEEP);
    let target = limits.target.min(limits.limit);
    let retained = HashSet::new();
    let start = used(entries, pool);
    let mut deleted: HashSet<usize> = HashSet::new();
    let mut names = Vec::new();

    for kind in Kind::ALL.into_iter().filter(|kind| kind.is_safety()) {
        let mut of_kind: Vec<usize> = (0..entries.len())
            .filter(|&index| {
                let entry = &entries[index];
                entry.kind == kind && entry.readable && !entry.pinned
            })
            .collect();
        of_kind.sort_by(|&a, &b| {
            (entries[b].created_at, &entries[b].name)
                .cmp(&(entries[a].created_at, &entries[a].name))
        });
        for &index in of_kind.iter().skip(SAFETY_KEEP) {
            deleted.insert(index);
            names.push(entries[index].name.clone());
        }
    }

    let newest = entries
        .iter()
        .enumerate()
        .filter(|(_, entry)| !entry.kind.is_safety())
        .max_by(|(_, a), (_, b)| (a.created_at, &a.name).cmp(&(b.created_at, &b.name)))
        .map(|(index, _)| index);

    for index in candidates(entries) {
        let count = entries
            .iter()
            .enumerate()
            .filter(|(other, entry)| {
                !deleted.contains(other)
                    && entry.readable
                    && !entry.pinned
                    && !entry.kind.is_safety()
            })
            .count();
        let now = start - freed(entries, pool, &deleted, &retained).min(start);
        if count <= keep && now <= target {
            break;
        }
        if Some(index) == newest || !leaves_a_good_one(entries, &deleted, index) {
            continue;
        }
        deleted.insert(index);
        names.push(entries[index].name.clone());
    }

    let used_after = start - freed(entries, pool, &deleted, &retained).min(start);
    Prune {
        delete: names,
        used_after,
    }
}

/// The least the limit can be for the Vault to hold `keep` snapshots and still write one more
/// (`keep + 1` exist while writing). The pool is paid once.
pub fn min_limit(pool_bytes: u64, snapshot_bytes: u64, keep: usize) -> u64 {
    pool_bytes + (keep as u64 + 1) * snapshot_bytes
}

/// How many snapshots fit under `limit` once the pool is paid for. For the slider's live count.
pub fn backups_that_fit(limit: u64, pool_bytes: u64, snapshot_bytes: u64) -> u64 {
    if snapshot_bytes == 0 {
        return 0;
    }
    limit.saturating_sub(pool_bytes) / snapshot_bytes
}

/// The slider's minimum: the media alone, plus headroom for at least a snapshot or two.
pub fn slider_minimum(media_bytes: u64, headroom_bytes: u64) -> u64 {
    media_bytes + headroom_bytes
}

/// False when the library's media and one snapshot already exceed the limit: no backup can
/// ever fit, and the person must be told loudly and persistently.
pub fn can_back_up_at_all(limit: u64, media_bytes: u64, snapshot_bytes: u64) -> bool {
    media_bytes.saturating_add(snapshot_bytes) <= limit
}

#[cfg(test)]
mod tests;
