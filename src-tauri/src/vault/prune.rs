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
mod tests {
    use super::*;

    const GB: u64 = 1_000_000_000;
    const BACKUP: u64 = 750_000_000;

    fn entry(name: &str, at: u64, bytes: u64) -> Entry {
        Entry {
            name: name.into(),
            created_at: at,
            bytes,
            kind: Kind::Auto,
            pinned: false,
            readable: true,
            refs: Vec::new(),
        }
    }

    fn with_refs(mut entry: Entry, refs: &[&str]) -> Entry {
        entry.refs = refs.iter().map(|id| id.to_string()).collect();
        entry
    }

    fn pool(files: &[(&str, u64)]) -> PoolSizes {
        files.iter().map(|(id, bytes)| (id.to_string(), *bytes)).collect()
    }

    fn limits(limit: u64, target: u64, keep: usize) -> Limits {
        Limits {
            limit,
            target,
            keep,
        }
    }

    fn incoming(bytes: u64) -> Incoming {
        Incoming {
            snapshot_bytes: bytes,
            images: Vec::new(),
        }
    }

    #[test]
    fn the_worked_example_drops_one_to_get_under_the_target() {
        // 3 GB limit, 0.75 GB backups, keep 4, target 2.5 GB: four backups sit at the cap
        let entries: Vec<Entry> = (1..=4)
            .map(|n| entry(&format!("a{n}"), n, BACKUP))
            .collect();
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(3 * GB, 2_500_000_000, 4));
        assert_eq!(plan.delete, vec!["a1".to_string()]);
        assert_eq!(plan.used_after, 2_250_000_000);
    }

    #[test]
    fn steady_state_needs_room_for_one_more_than_is_kept() {
        let three: Vec<Entry> = (1..=3)
            .map(|n| entry(&format!("a{n}"), n, BACKUP))
            .collect();
        // Holding 3 needs (3 + 1) x size to write the next one
        assert_eq!(min_limit(0, BACKUP, 3), 3 * GB);
        assert_eq!(
            plan_make_room(&three, &PoolSizes::new(), &incoming(BACKUP), 3 * GB),
            Room::Fits { delete: vec![] }
        );
        // A fourth makes the next write drop the oldest first
        let four: Vec<Entry> = (1..=4)
            .map(|n| entry(&format!("a{n}"), n, BACKUP))
            .collect();
        assert_eq!(
            plan_make_room(&four, &PoolSizes::new(), &incoming(BACKUP), 3 * GB),
            Room::Fits {
                delete: vec!["a1".to_string()]
            }
        );
    }

    #[test]
    fn pruning_trims_to_the_keep_count_oldest_first_and_keeps_the_newest() {
        let entries: Vec<Entry> = (1..=6).map(|n| entry(&format!("a{n}"), n, 1)).collect();
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(u64::MAX, u64::MAX, 3));
        assert_eq!(plan.delete, vec!["a1", "a2", "a3"]);
        assert_eq!(plan.used_after, 3);
    }

    #[test]
    fn keep_is_capped_at_ten() {
        let entries: Vec<Entry> = (1..=12).map(|n| entry(&format!("a{n}"), n, 1)).collect();
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(u64::MAX, u64::MAX, 50));
        assert_eq!(plan.delete, vec!["a1", "a2"]);
    }

    #[test]
    fn order_comes_from_the_manifest_not_the_name() {
        // Names say z is oldest, the manifests say z is newest
        let entries = vec![entry("z", 30, 1), entry("a", 10, 1), entry("m", 20, 1)];
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(u64::MAX, u64::MAX, 1));
        assert_eq!(plan.delete, vec!["a", "m"]);
    }

    #[test]
    fn the_newest_is_never_deleted_even_when_the_target_is_zero() {
        let entries = vec![entry("old", 1, 100), entry("new", 2, 100)];
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(10, 0, 5));
        assert_eq!(plan.delete, vec!["old"]);
        assert_eq!(plan.used_after, 100);
    }

    #[test]
    fn pinned_snapshots_are_skipped_and_do_not_use_up_the_keep_count() {
        let mut pinned = entry("a1", 1, 1);
        pinned.pinned = true;
        let entries = vec![pinned, entry("a2", 2, 1), entry("a3", 3, 1), entry("a4", 4, 1)];
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(u64::MAX, u64::MAX, 2));
        assert_eq!(plan.delete, vec!["a2"]);
    }

    #[test]
    fn safety_copies_keep_the_newest_two_of_each_kind_and_leave_autos_alone() {
        let mut entries = vec![entry("auto", 100, 1)];
        for (kind, prefix) in [(Kind::BeforeRestore, "r"), (Kind::BeforeReset, "x")] {
            for n in 1..=3 {
                let mut safety = entry(&format!("{prefix}{n}"), n, 1);
                safety.kind = kind;
                entries.push(safety);
            }
        }
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(u64::MAX, u64::MAX, 10));
        let mut deleted = plan.delete.clone();
        deleted.sort();
        assert_eq!(deleted, vec!["r1", "x1"]);
    }

    #[test]
    fn safety_copies_are_never_deleted_to_make_room() {
        let mut safety = entry("before-restore", 1, 100);
        safety.kind = Kind::BeforeRestore;
        let entries = vec![safety, entry("auto", 2, 100)];
        // Only the last good auto could go, and it must stay
        assert_eq!(
            plan_make_room(&entries, &PoolSizes::new(), &incoming(100), 250),
            Room::NoRoom {
                needed: 300,
                limit: 250
            }
        );
    }

    #[test]
    fn a_shared_image_is_freed_only_with_its_last_snapshot() {
        let pool = pool(&[("x", 100), ("y", 50)]);
        let entries = vec![
            with_refs(entry("a1", 1, 10), &["x", "y"]),
            with_refs(entry("a2", 2, 10), &["x"]),
        ];
        let plan = plan_prune(&entries, &pool, limits(u64::MAX, u64::MAX, 1));
        assert_eq!(plan.delete, vec!["a1"]);
        // a1's file and y go; x stays for a2
        assert_eq!(plan.used_after, 10 + 100);

        let both = plan_prune(&entries, &pool, limits(u64::MAX, 0, 1));
        // The newest is protected, so x stays
        assert_eq!(both.delete, vec!["a1"]);
    }

    #[test]
    fn an_unreadable_snapshot_is_never_touched_and_stops_pool_savings() {
        let pool = pool(&[("x", 100)]);
        let mut broken = entry("broken", 1, 7);
        broken.readable = false;
        let entries = vec![
            broken,
            with_refs(entry("a1", 2, 10), &["x"]),
            with_refs(entry("a2", 3, 10), &[]),
        ];
        let plan = plan_prune(&entries, &pool, limits(u64::MAX, 0, 1));
        assert_eq!(plan.delete, vec!["a1"]);
        // Only a1's file is freed: x might be needed by the broken one
        assert_eq!(plan.used_after, 7 + 10 + 100);
    }

    #[test]
    fn making_room_never_deletes_the_last_good_snapshot() {
        let entries = vec![entry("only", 1, 100)];
        assert_eq!(
            plan_make_room(&entries, &PoolSizes::new(), &incoming(100), 150),
            Room::NoRoom {
                needed: 200,
                limit: 150
            }
        );
    }

    #[test]
    fn when_nothing_fits_nothing_is_deleted() {
        let mut pinned = entry("pinned", 1, 100);
        pinned.pinned = true;
        let entries = vec![pinned, entry("a2", 2, 100), entry("a3", 3, 100)];
        // The pinned one stays, so a2 and a3 could both go, and it still is not enough:
        // report it, and delete nothing
        let room = plan_make_room(&entries, &PoolSizes::new(), &incoming(500), 400);
        assert!(matches!(room, Room::NoRoom { limit: 400, .. }), "{room:?}");
    }

    #[test]
    fn only_images_not_already_in_the_pool_cost_anything() {
        let pool = pool(&[("x", 100)]);
        let new = Incoming {
            snapshot_bytes: 10,
            images: vec![("x".into(), 100), ("y".into(), 50), ("y".into(), 50)],
        };
        assert_eq!(new.cost(&pool), 10 + 50);
    }

    #[test]
    fn an_image_the_incoming_snapshot_needs_is_not_counted_as_freed() {
        // a1 is the only holder of x, and the incoming snapshot needs x too
        let pool = pool(&[("x", 100)]);
        let entries = vec![with_refs(entry("a1", 1, 10), &["x"]), entry("a2", 2, 10)];
        let new = Incoming {
            snapshot_bytes: 10,
            images: vec![("x".into(), 100)],
        };
        // used = 120, cost = 10. Deleting a1 frees only its 10 bytes, because x stays
        assert_eq!(
            plan_make_room(&entries, &pool, &new, 125),
            Room::Fits {
                delete: vec!["a1".to_string()]
            }
        );
        assert_eq!(
            plan_make_room(&entries, &pool, &new, 115),
            Room::NoRoom {
                needed: 120,
                limit: 115
            }
        );
    }

    #[test]
    fn the_target_is_never_above_the_limit() {
        let entries = vec![entry("a1", 1, 100), entry("a2", 2, 100), entry("a3", 3, 100)];
        let plan = plan_prune(&entries, &PoolSizes::new(), limits(150, 10_000, 10));
        assert_eq!(plan.delete, vec!["a1", "a2"]);
    }

    #[test]
    fn a_preview_with_lower_limits_plans_deletions_without_deleting_anything() {
        let entries: Vec<Entry> = (1..=4).map(|n| entry(&format!("a{n}"), n, 100)).collect();
        let now = plan_prune(&entries, &PoolSizes::new(), limits(1000, 1000, 4));
        assert!(now.delete.is_empty());
        let dragged = plan_prune(&entries, &PoolSizes::new(), limits(250, 250, 4));
        assert_eq!(dragged.delete, vec!["a1", "a2"]);
        // The entries themselves are untouched: the plan is only a list of names
        assert_eq!(entries.len(), 4);
    }

    #[test]
    fn the_slider_helpers_add_up() {
        assert_eq!(backups_that_fit(3 * GB, GB, BACKUP), 2); // 2 GB / 0.75 GB
        assert_eq!(backups_that_fit(GB, 3 * GB, BACKUP), 0);
        assert_eq!(backups_that_fit(GB, 0, 0), 0);
        assert_eq!(slider_minimum(5 * GB, GB / 2), 5 * GB + GB / 2);
        assert!(can_back_up_at_all(3 * GB, 2 * GB, BACKUP));
        assert!(!can_back_up_at_all(2 * GB, 2 * GB, BACKUP));
    }
}
