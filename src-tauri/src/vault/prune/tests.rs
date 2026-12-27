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
    files
        .iter()
        .map(|(id, bytes)| (id.to_string(), *bytes))
        .collect()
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
    let plan = plan_prune(
        &entries,
        &PoolSizes::new(),
        limits(3 * GB, 2_500_000_000, 4),
    );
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
    let entries = vec![
        pinned,
        entry("a2", 2, 1),
        entry("a3", 3, 1),
        entry("a4", 4, 1),
    ];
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
    let entries = vec![
        entry("a1", 1, 100),
        entry("a2", 2, 100),
        entry("a3", 3, 100),
    ];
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
