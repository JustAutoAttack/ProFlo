use super::*;
use crate::domain::model::legacy_id;
use crate::domain::model::{Object, ObjectKind};
use crate::files::backup::LibraryData;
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
            objects: vec![Object::new(legacy_id(1), ObjectKind::Space, "Home")],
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
    assert_eq!(
        (status.used, status.snapshots, status.last_backup),
        (0, 0, 0)
    );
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
