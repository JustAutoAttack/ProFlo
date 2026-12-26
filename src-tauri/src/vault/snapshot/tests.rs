use super::*;
use crate::files::archive::sha256_hex;
use crate::domain::model::{Asset, Object, Placement, Rect};
use std::fs;
use std::io::Cursor;
use zip::ZipArchive;
use crate::domain::model::legacy_id;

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

fn sample(asset: &Asset) -> SnapshotData {
    SnapshotData {
        library: LibraryData {
            objects: vec![
                Object::new(legacy_id(1), ObjectKind::Space, "Home"),
                Object::new(
                    legacy_id(2),
                    ObjectKind::Image {
                        asset_id: asset.id.clone(),
                    },
                    "pic",
                ),
            ],
            placements: vec![Placement {
                id: legacy_id(3),
                space: legacy_id(1),
                object: legacy_id(2),
                rect: Rect {
                    x: 0.0,
                    y: 0.0,
                    width: 10.0,
                    height: 10.0,
                },
                group: None,
                order: 0,
                rotation: 0.0,
                crop: None,
                link_mode: None,
                pile: None,
            }],
            tags: Vec::new(),
            tag_links: Vec::new(),
            assets: vec![asset.clone()],
        },
        settings: r#"{"theme":"dark"}"#.into(),
    }
}

fn bytes_of(data: &SnapshotData) -> Vec<u8> {
    write_archive(Cursor::new(Vec::new()), data, "1.0.0", 42)
        .unwrap()
        .into_inner()
}

#[test]
fn a_snapshot_survives_a_round_trip_and_holds_no_image_bytes() {
    let data = sample(&asset_of(b"pixels"));
    let bytes = bytes_of(&data);

    let read = read_archive(Cursor::new(bytes.clone())).unwrap();
    assert_eq!(read.data, data);
    assert_eq!(read.manifest.format, FORMAT);
    assert_eq!(read.manifest.format_version, FORMAT_VERSION);
    assert_eq!(read.manifest.created_at, 42);
    assert_eq!(read.manifest.counts.images, 1);
    assert!(read.manifest.checksums.contains_key(DATA));
    validate(&read.data).unwrap();

    let mut zip = ZipArchive::new(Cursor::new(bytes)).unwrap();
    assert_eq!(zip.by_index(0).unwrap().name(), "manifest.json");
    for index in 0..zip.len() {
        let entry = zip.by_index(index).unwrap();
        assert!(
            entry.name() == "assets/" || !entry.name().starts_with("assets/"),
            "{}",
            entry.name()
        );
    }
}

#[test]
fn a_backup_or_project_is_refused_as_a_snapshot() {
    let bytes = archive::write(
        Cursor::new(Vec::new()),
        Header {
            format: "proflo-backup",
            format_version: 1,
            app_version: "1.0.0",
            created_at: 0,
            counts: Counts::default(),
        },
        &[(DATA, b"{}".to_vec())],
        &[],
        Path::new("."),
        true,
    )
    .unwrap()
    .into_inner();
    let error = read_archive(Cursor::new(bytes)).unwrap_err();
    assert!(error.0.contains("not a ProFlo snapshot"), "{error}");
}

#[test]
fn a_truncated_snapshot_is_refused() {
    let mut bytes = bytes_of(&sample(&asset_of(b"pixels")));
    bytes.truncate(bytes.len() - 40);
    assert!(read_archive(Cursor::new(bytes)).is_err());
}

#[test]
fn a_snapshot_that_breaks_the_rules_is_refused() {
    let asset = asset_of(b"pixels");

    let mut no_record = sample(&asset);
    no_record.library.assets.clear();
    assert!(validate(&no_record).unwrap_err().contains("missing"));

    let mut bad_name = sample(&asset);
    bad_name.library.assets[0].file = "../escape.png".into();
    assert!(validate(&bad_name).unwrap_err().contains("bad image entry"));

    let mut twice = sample(&asset);
    twice.library.assets.push(asset.clone());
    assert!(validate(&twice).is_err());

    let mut dangling = sample(&asset);
    dangling.library.placements[0].space = legacy_id(99);
    assert!(validate(&dangling).is_err());

    let mut huge = sample(&asset);
    huge.settings = "x".repeat(MAX_SETTINGS_BYTES + 1);
    assert!(validate(&huge).is_err());
}

#[test]
fn verify_needs_every_image_in_the_pool() {
    let asset = asset_of(b"pixels");
    let data = sample(&asset);
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("ProFlo-x.pflsnap");
    fs::write(&file, bytes_of(&data)).unwrap();
    let pool = dir.path().join("pool");

    let error = verify(&file, &pool, false).unwrap_err();
    assert!(error.contains("missing image"), "{error}");

    let library = dir.path().join("assets");
    fs::create_dir_all(&library).unwrap();
    fs::write(library.join(&asset.file), b"pixels").unwrap();
    super::super::pool::add(&pool, &library, &asset).unwrap();
    assert_eq!(super::refs(&data), vec![asset.id.clone()]);
    verify(&file, &pool, true).unwrap();
}
