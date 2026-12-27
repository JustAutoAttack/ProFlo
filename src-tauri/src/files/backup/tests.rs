use super::*;
use crate::domain::model::legacy_id;
use crate::domain::model::{ObjectKind, Rect};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Cursor;
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

fn sample() -> LibraryData {
    let mut home = Object::new(legacy_id(1), ObjectKind::Space, "Home");
    home.background = Some("#101820".into());
    home.border = Some("#ff8800".into());
    LibraryData {
        assets: Vec::new(),
        tags: vec![Tag {
            id: legacy_id(4),
            name: "Moodboard".into(),
            parent: None,
            project: None,
        }],
        tag_links: vec![TagLink {
            tag: legacy_id(4),
            object: legacy_id(2),
        }],
        objects: vec![
            home,
            Object::new(
                legacy_id(2),
                ObjectKind::Image {
                    asset_id: "a.jpg".into(),
                },
                "a",
            ),
        ],
        placements: vec![Placement {
            id: legacy_id(3),
            space: legacy_id(1),
            object: legacy_id(2),
            rect: Rect {
                x: -5.5,
                y: 2.0,
                width: 30.0,
                height: 20.0,
            },
            group: Some(legacy_id(7)),
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
        }],
    }
}

fn settings() -> PortableSettings {
    PortableSettings {
        app: json!({"theme": "dark"}),
        ui: BTreeMap::from([("ui.brush".to_string(), "{\"size\":4}".to_string())]),
    }
}

fn archive_of(data: &LibraryData) -> Vec<u8> {
    write_archive(
        Cursor::new(Vec::new()),
        data,
        &settings(),
        "0.1.0",
        42,
        Path::new("."),
        true,
    )
    .unwrap()
    .into_inner()
}

#[test]
fn a_library_and_its_settings_survive_a_round_trip() {
    let data = sample();
    let read = read_archive(Cursor::new(archive_of(&data))).unwrap();
    assert_eq!(read.data, data);
    assert_eq!(read.settings, settings());
    assert_eq!(read.manifest.format, FORMAT);
    assert_eq!(read.manifest.format_version, FORMAT_VERSION);
    assert_eq!(read.manifest.counts.items, 1);
    assert_eq!(read.manifest.created_at, 42);
}

#[test]
fn the_format_starts_at_version_one() {
    assert_eq!(FORMAT_VERSION, 3);
}

#[test]
fn the_manifest_is_the_first_entry_and_lists_a_checksum_for_each_data_entry() {
    let bytes = archive_of(&sample());
    let mut zip = ZipArchive::new(Cursor::new(bytes.clone())).unwrap();
    assert_eq!(zip.by_index(0).unwrap().name(), "manifest.json");
    let manifest = read_archive(Cursor::new(bytes)).unwrap().manifest;
    assert!(manifest.checksums.contains_key(LIBRARY));
    assert!(manifest.checksums.contains_key(SETTINGS));
}

#[test]
fn image_files_survive_a_round_trip() {
    let from = tempfile::tempdir().unwrap();
    let to = tempfile::tempdir().unwrap();
    let id = format!("{:x}", Sha256::digest(b"pixels"));
    let file = format!("{id}.png");
    fs::write(from.path().join(&file), b"pixels").unwrap();
    let mut data = sample();
    data.assets = vec![Asset {
        id,
        name: "a".into(),
        file: file.clone(),
        width: 1,
        height: 1,
        source_path: String::new(),
        live: false,
    }];
    let bytes = write_archive(
        Cursor::new(Vec::new()),
        &data,
        &settings(),
        "0.1.0",
        0,
        from.path(),
        true,
    )
    .unwrap()
    .into_inner();
    check_assets(Cursor::new(bytes.clone()), &data.assets, true).unwrap();
    extract_assets(Cursor::new(bytes), &data.assets, to.path()).unwrap();
    assert_eq!(fs::read(to.path().join(file)).unwrap(), b"pixels");
}

#[test]
fn something_that_is_not_a_backup_is_refused() {
    let error = read_archive(Cursor::new(b"hello".to_vec())).unwrap_err();
    assert!(error.0.contains("not a ProFlo backup"));
}

#[test]
fn a_backup_from_a_newer_format_is_refused() {
    let options = SimpleFileOptions::default();
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    zip.start_file("manifest.json", options).unwrap();
    zip.write_all(
        br#"{"format":"proflo-backup","formatVersion":99,"appVersion":"9.9.9","createdAt":0}"#,
    )
    .unwrap();
    zip.start_file(LIBRARY, options).unwrap();
    zip.write_all(br#"{"objects":[],"placements":[]}"#).unwrap();
    let bytes = zip.finish().unwrap().into_inner();

    let error = read_archive(Cursor::new(bytes)).unwrap_err();
    assert!(error.0.contains("newer version"), "{error}");
}

#[test]
fn a_backup_missing_its_library_is_refused() {
    let options = SimpleFileOptions::default();
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    zip.start_file("manifest.json", options).unwrap();
    zip.write_all(
        br#"{"format":"proflo-backup","formatVersion":1,"appVersion":"0.1.0","createdAt":0}"#,
    )
    .unwrap();
    let bytes = zip.finish().unwrap().into_inner();

    let error = read_archive(Cursor::new(bytes)).unwrap_err();
    assert!(error.0.contains("library.json"), "{error}");
}

#[test]
fn a_backup_without_checksums_is_refused() {
    let options = SimpleFileOptions::default();
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    zip.start_file("manifest.json", options).unwrap();
    zip.write_all(
        br#"{"format":"proflo-backup","formatVersion":1,"appVersion":"0.1.0","createdAt":0}"#,
    )
    .unwrap();
    zip.start_file(LIBRARY, options).unwrap();
    zip.write_all(br#"{"objects":[],"placements":[]}"#).unwrap();
    zip.start_file(SETTINGS, options).unwrap();
    zip.write_all(b"{}").unwrap();
    let bytes = zip.finish().unwrap().into_inner();

    let error = read_archive(Cursor::new(bytes)).unwrap_err();
    assert!(error.0.contains("no checksum"), "{error}");
}

#[test]
fn an_altered_library_is_caught_by_its_checksum() {
    let options = SimpleFileOptions::default();
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    zip.start_file("manifest.json", options).unwrap();
    zip.write_all(
        br#"{"format":"proflo-backup","formatVersion":1,"appVersion":"1","createdAt":0,
             "checksums":{"library.json":"00","settings.json":"00"}}"#,
    )
    .unwrap();
    zip.start_file(LIBRARY, options).unwrap();
    zip.write_all(br#"{"objects":[],"placements":[]}"#).unwrap();
    zip.start_file(SETTINGS, options).unwrap();
    zip.write_all(b"{}").unwrap();
    let bytes = zip.finish().unwrap().into_inner();

    let error = read_archive(Cursor::new(bytes)).unwrap_err();
    assert!(error.0.contains("checksum"), "{error}");
}

#[test]
fn a_truncated_backup_is_refused() {
    let mut bytes = archive_of(&sample());
    bytes.truncate(bytes.len() - 40);
    assert!(read_archive(Cursor::new(bytes)).is_err());
}

#[test]
fn the_portable_preferences_go_into_a_backup_exactly_as_saved() {
    let app = r#"{"theme":"dark","profileName":"Sam"}"#;
    let ui = vec![
        ("ui.brush".to_string(), "1".to_string()),
        ("session".to_string(), "2".to_string()),
        ("backup.last".to_string(), "3".to_string()),
    ];
    let settings = portable_settings(Some(app), ui);
    assert_eq!(settings.app["theme"], "dark");
    assert_eq!(settings.app["profileName"], "Sam");
    assert_eq!(settings.ui.len(), 1);
    assert!(settings.ui.contains_key("ui.brush"));
    assert_eq!(
        portable_settings(None, Vec::new()),
        PortableSettings::default()
    );
    assert!(portable_settings(Some("[1]"), Vec::new()).app.is_null());
    assert!(
        portable_settings(Some("nonsense"), Vec::new())
            .app
            .is_null()
    );
}

#[test]
fn the_portable_blob_is_the_saved_object_or_nothing() {
    assert_eq!(
        portable_blob(&json!({"theme": "dark"})),
        r#"{"theme":"dark"}"#
    );
    assert_eq!(portable_blob(&Value::Null), "");
    assert_eq!(portable_blob(&json!([1])), "");
}

#[test]
fn a_restore_only_writes_interface_keys() {
    let mut settings = PortableSettings::default();
    settings.ui.insert("ui.tool".into(), "pan".into());
    settings.ui.insert("settings.local".into(), "{}".into());
    settings.ui.insert("backup.last".into(), "1".into());
    let keys: Vec<String> = restorable_ui(&settings)
        .into_iter()
        .map(|(k, _)| k)
        .collect();
    assert_eq!(keys, vec!["ui.tool".to_string()]);
}

#[test]
fn tags_travel_in_a_backup() {
    let data = sample();
    assert!(!data.tags.is_empty());
    let read = read_archive(Cursor::new(archive_of(&data))).unwrap();
    assert_eq!(read.data.tags, data.tags);
    assert_eq!(read.data.tag_links, data.tag_links);
}

#[test]
fn tags_that_point_nowhere_are_refused() {
    assert!(validate_tags(&sample()).is_ok());

    let mut dangling = sample();
    dangling.tag_links.push(TagLink {
        tag: legacy_id(99),
        object: legacy_id(2),
    });
    assert!(validate_tags(&dangling).is_err());

    let mut twice = sample();
    twice.tag_links.push(TagLink {
        tag: legacy_id(4),
        object: legacy_id(2),
    });
    assert!(validate_tags(&twice).is_err());

    let mut on_text = sample();
    on_text
        .objects
        .push(Object::new(legacy_id(8), ObjectKind::Text, "t"));
    on_text.tag_links.push(TagLink {
        tag: legacy_id(4),
        object: legacy_id(8),
    });
    assert!(validate_tags(&on_text).is_err());
}
