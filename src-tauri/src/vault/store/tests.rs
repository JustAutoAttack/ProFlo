use super::*;
use crate::domain::model::legacy_id;
use crate::domain::model::{Asset, Object, ObjectKind};
use crate::files::archive::sha256_hex;
use crate::files::backup::LibraryData;
use snapshot::SnapshotData;
use std::io::Cursor;

fn asset_of(bytes: &[u8]) -> Asset {
    let id = sha256_hex(bytes);
    let file = format!("{id}.png");
    Asset {
        id,
        name: "pic".into(),
        file,
        width: 1,
        height: 1,
        source_path: String::new(),
        live: false,
    }
}

fn write_snap(vault: &Vault, name: &str, created_at: u64, assets: &[Asset]) {
    let data = SnapshotData {
        library: LibraryData {
            objects: vec![Object::new(legacy_id(1), ObjectKind::Space, "Home")],
            placements: Vec::new(),
            tags: Vec::new(),
            tag_links: Vec::new(),
            assets: assets.to_vec(),
        },
        settings: String::new(),
    };
    let bytes = snapshot::write_archive(Cursor::new(Vec::new()), &data, "1.0.0", created_at)
        .unwrap()
        .into_inner();
    write_atomic(&vault.snapshot_path(name), &bytes).unwrap();
}

#[test]
fn a_new_folder_gets_a_vault_and_a_missing_drive_gets_nothing() {
    let dir = tempfile::tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    assert!(vault.root().join(MARKER).is_file());
    assert!(vault.snapshots_dir().is_dir());
    // Opening again finds the same one
    Vault::open(dir.path()).unwrap();
    assert!(Vault::existing(dir.path()).is_some());

    // A folder that is not there is a drive that is not connected: nothing is created
    let gone = dir.path().join("Volumes").join("USB");
    let error = Vault::open(&gone).err().unwrap();
    assert!(error.contains("not available"), "{error}");
    assert!(!gone.exists());
    assert!(Vault::existing(&gone).is_none());
}

#[test]
fn a_vault_folder_without_its_marker_is_not_trusted_or_repaired() {
    let dir = tempfile::tempdir().unwrap();
    fs::create_dir(dir.path().join(FOLDER)).unwrap();
    assert!(Vault::open(dir.path()).is_err());
    assert!(!dir.path().join(FOLDER).join(MARKER).exists());
}

#[test]
fn the_marker_holds_this_folders_own_state() {
    let dir = tempfile::tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    assert_eq!(marker_in(dir.path()), Marker::default());
    let marker = Marker {
        revision: 7,
        last: 1234,
    };
    write_marker(vault.root(), &marker).unwrap();
    assert_eq!(marker_in(dir.path()), marker);
    assert_eq!(
        read_marker(&dir.path().join("elsewhere")),
        Marker::default()
    );
}

#[test]
fn a_scan_reads_kinds_pins_and_readability_and_ignores_strangers() {
    let dir = tempfile::tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    let image = asset_of(b"x");
    write_snap(
        &vault,
        "ProFlo-1.pflsnap",
        100,
        std::slice::from_ref(&image),
    );
    write_snap(&vault, "manual-1.pflsnap", 200, &[]);
    vault.set_pinned("manual-1.pflsnap", true).unwrap();
    fs::write(vault.snapshot_path("ProFlo-2.pflsnap"), b"garbage").unwrap();
    fs::write(vault.snapshots_dir().join("notes.txt"), b"hi").unwrap();

    let scan = vault.scan();
    assert_eq!(scan.entries.len(), 3);
    let find = |name: &str| scan.entries.iter().find(|e| e.name == name).unwrap();

    let auto = find("ProFlo-1.pflsnap");
    assert_eq!(auto.kind, Kind::Auto);
    assert_eq!(auto.created_at, 100);
    assert!(auto.readable && !auto.pinned);
    assert_eq!(auto.refs, vec![image.id.clone()]);

    let manual = find("manual-1.pflsnap");
    assert_eq!(manual.kind, Kind::Manual);
    assert!(manual.pinned);

    let broken = find("ProFlo-2.pflsnap");
    assert!(!broken.readable);
    assert!(broken.refs.is_empty());

    vault.set_pinned("manual-1.pflsnap", false).unwrap();
    assert!(!vault.scan().entries.iter().any(|e| e.pinned));
}

#[test]
fn only_a_snapshot_that_opens_is_deleted() {
    let dir = tempfile::tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    write_snap(&vault, "ProFlo-1.pflsnap", 100, &[]);
    vault.set_pinned("ProFlo-1.pflsnap", true).unwrap();
    fs::write(vault.snapshot_path("ProFlo-2.pflsnap"), b"garbage").unwrap();
    fs::write(vault.snapshots_dir().join("notes.txt"), b"hi").unwrap();

    assert!(vault.delete_snapshot("ProFlo-2.pflsnap").is_err());
    assert!(vault.snapshot_path("ProFlo-2.pflsnap").exists());
    assert!(vault.delete_snapshot("notes.txt").is_err());
    assert!(vault.delete_snapshot("../ProFlo-1.pflsnap").is_err());
    assert!(vault.snapshots_dir().join("notes.txt").exists());

    vault.delete_snapshot("ProFlo-1.pflsnap").unwrap();
    assert!(!vault.snapshot_path("ProFlo-1.pflsnap").exists());
    assert!(!vault.pin_path("ProFlo-1.pflsnap").exists());
}

#[test]
fn unreferenced_pool_files_go_but_never_while_a_snapshot_is_unreadable() {
    let dir = tempfile::tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    let library = dir.path().join("assets");
    fs::create_dir_all(&library).unwrap();
    let kept = asset_of(b"kept");
    let spare = asset_of(b"spare");
    for asset in [&kept, &spare] {
        fs::write(
            library.join(&asset.file),
            if asset.id == kept.id {
                &b"kept"[..]
            } else {
                &b"spare"[..]
            },
        )
        .unwrap();
        pool::add(&vault.pool_dir(), &library, asset).unwrap();
    }
    write_snap(&vault, "ProFlo-1.pflsnap", 100, std::slice::from_ref(&kept));
    fs::write(vault.snapshot_path("ProFlo-2.pflsnap"), b"garbage").unwrap();

    let scan = vault.scan();
    assert_eq!(vault.cleanup_with(&scan, &HashSet::new()), 0);
    assert_eq!(scan.pool.len(), 2);

    fs::remove_file(vault.snapshot_path("ProFlo-2.pflsnap")).unwrap();
    let scan = vault.scan();
    // What the incoming snapshot needs is kept even if nothing references it yet
    let extra: HashSet<String> = [spare.id.clone()].into_iter().collect();
    assert_eq!(vault.cleanup_with(&scan, &extra), 0);
    assert_eq!(vault.cleanup_with(&scan, &HashSet::new()), 5);
    let left = vault.scan();
    assert_eq!(left.files.len(), 1);
    assert_eq!(left.files[0].id, kept.id);
}

#[test]
fn half_written_snapshots_are_cleared_and_real_ones_are_not() {
    let dir = tempfile::tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    write_snap(&vault, "ProFlo-1.pflsnap", 100, &[]);
    fs::write(vault.snapshots_dir().join("ProFlo-2.pflsnap.tmp"), b"x").unwrap();
    fs::write(vault.snapshots_dir().join("other.tmp"), b"x").unwrap();
    vault.clear_partials();
    assert!(vault.snapshot_path("ProFlo-1.pflsnap").exists());
    assert!(!vault.snapshots_dir().join("ProFlo-2.pflsnap.tmp").exists());
    assert!(vault.snapshots_dir().join("other.tmp").exists());
}

#[test]
fn low_disk_space_fails_clearly_and_sizes_read_well() {
    assert!(check_free_space(10_000, 5_000, 1_000).is_ok());
    assert!(check_free_space(6_000, 5_000, 1_000).is_ok());
    let error = check_free_space(5_999, 5_000, 1_000).unwrap_err();
    assert!(error.contains("Nothing was deleted"), "{error}");
    assert_eq!(human(1_900_000_000), "1.9 GB");
    assert_eq!(human(12_000_000), "12 MB");
    assert_eq!(human(750_000), "750 KB");
}
