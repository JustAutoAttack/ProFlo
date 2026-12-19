//! `.pflob`: a whole-app backup. The library, the portable settings and every image, in the
//! shared archive layout (see `archive`).

use crate::archive::{self, ArchiveError, Counts, Header, Manifest};
use crate::model::{Asset, Object, Placement};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::BTreeMap;
use std::io::{Read, Seek, Write};

pub use crate::archive::{check_assets, extract_assets};
pub type BackupError = ArchiveError;

pub const FORMAT: &str = "proflo-backup";
/// Bump when the layout changes, and teach `read_archive` to read the old one too.
/// 1 and 2 were plain zips from early builds: no `format`, no checksums, no settings.
/// Adding optional fields to the library does not need a bump.
pub const FORMAT_VERSION: u32 = 3;
/// The first version whose files carry checksums and settings.
const CHECKSUMS_FROM: u32 = 3;

const LIBRARY: &str = "library.json";
const SETTINGS: &str = "settings.json";

/// App preferences that travel in a backup. Everything else, such as the backup folder, belongs
/// to this computer and is neither written to a backup nor replaced by a restore.
/// Keep in step with `PORTABLE_KEYS` in `src/model/settings.ts`.
pub const PORTABLE_APP_KEYS: &[&str] = &[
    "theme",
    "accent",
    "accentColor",
    "plainAccent",
    "profileName",
    "clockFormat",
    "showGrid",
    "gridLevel",
    "confirmDelete",
    "showNames",
    "defaultThumbnail",
    "autoBackup",
    "autoBackupMinutes",
    "autoBackupKeep",
    "zoomUnlockKey",
    "spaceBackground",
    "spaceBorder", "textColor", "textFill", "textOutline", "strokeColor",
    "showNotices",
    "hiddenNotices",
];

/// The whole library as stored in `library.json`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LibraryData {
    pub objects: Vec<Object>,
    pub placements: Vec<Placement>,
    /// Missing from version 1 backups, which held no image files.
    #[serde(default)]
    pub assets: Vec<Asset>,
}

/// `settings.json`: the portable settings only.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct PortableSettings {
    /// The app preferences, portable keys only.
    #[serde(default)]
    pub app: Map<String, Value>,
    /// Interface state such as the dock layout. Every key starts with `ui.`.
    #[serde(default)]
    pub ui: BTreeMap<String, String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Backup {
    pub manifest: Manifest,
    pub data: LibraryData,
    /// None for plain zips from early builds.
    pub settings: Option<PortableSettings>,
}

/// Writes a backup and hands the writer back, so the caller can flush it to disk.
pub fn write_archive<W: Write + Seek>(
    writer: W,
    data: &LibraryData,
    settings: &PortableSettings,
    app_version: &str,
    created_at: u64,
    assets_dir: &std::path::Path,
    require_all: bool,
) -> Result<W, BackupError> {
    let counts = Counts {
        projects: data.objects.iter().filter(|object| object.project).count() as u64,
        items: data.placements.len() as u64,
        images: data.assets.len() as u64,
        outside: 0,
    };
    let library = serde_json::to_vec(data).map_err(archive::fail)?;
    let settings = serde_json::to_vec(settings).map_err(archive::fail)?;
    archive::write(
        writer,
        Header {
            format: FORMAT,
            format_version: FORMAT_VERSION,
            app_version,
            created_at,
            counts,
        },
        &[(LIBRARY, library), (SETTINGS, settings)],
        &data.assets,
        assets_dir,
        require_all,
    )
}

fn parse<T: serde::de::DeserializeOwned>(bytes: &[u8], name: &str) -> Result<T, BackupError> {
    serde_json::from_slice(bytes)
        .map_err(|error| ArchiveError(format!("{name} is damaged: {error}")))
}

/// Reads a backup: its manifest, its checksums and its data. Does not look at the images
/// (`check_assets` does) or at whether the library is sound (`validate_library` does).
pub fn read_archive<R: Read + Seek>(reader: R) -> Result<Backup, BackupError> {
    let mut file = archive::open(reader, FORMAT, FORMAT_VERSION, "backup")?;
    let checked = file.manifest.format_version >= CHECKSUMS_FROM;
    let data: LibraryData = parse(&file.entry(LIBRARY, checked)?, LIBRARY)?;
    let settings = if checked {
        Some(parse(&file.entry(SETTINGS, true)?, SETTINGS)?)
    } else {
        None
    };
    Ok(Backup {
        manifest: file.manifest.clone(),
        data,
        settings,
    })
}

/// The settings that go into a backup: portable app preferences and all interface state.
pub fn portable_settings(app_json: Option<&str>, ui: Vec<(String, String)>) -> PortableSettings {
    let mut app = Map::new();
    if let Some(Ok(Value::Object(all))) = app_json.map(serde_json::from_str::<Value>) {
        for key in PORTABLE_APP_KEYS {
            if let Some(value) = all.get(*key) {
                app.insert((*key).to_string(), value.clone());
            }
        }
    }
    PortableSettings {
        app,
        ui: ui
            .into_iter()
            .filter(|(key, _)| key.starts_with("ui."))
            .collect(),
    }
}

/// The app preferences to store after a restore: the backup's portable ones laid over what
/// this computer has now, so machine-local settings are kept.
pub fn merged_settings(current: Option<&str>, restored: &Map<String, Value>) -> String {
    let mut merged = match current.and_then(|text| serde_json::from_str::<Value>(text).ok()) {
        Some(Value::Object(map)) => map,
        _ => Map::new(),
    };
    for key in PORTABLE_APP_KEYS {
        if let Some(value) = restored.get(*key) {
            merged.insert((*key).to_string(), value.clone());
        }
    }
    Value::Object(merged).to_string()
}

/// The interface state to write after a restore. Anything that is not an interface key is
/// ignored, so a backup can never write somewhere else.
pub fn restorable_ui(settings: &PortableSettings) -> Vec<(String, String)> {
    settings
        .ui
        .iter()
        .filter(|(key, value)| {
            key.starts_with("ui.") && key.len() <= 64 && value.len() <= 1024 * 1024
        })
        .map(|(key, value)| (key.clone(), value.clone()))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{ObjectKind, Rect};
    use sha2::{Digest, Sha256};
    use std::fs;
    use std::io::Cursor;
    use std::path::Path;
    use zip::write::SimpleFileOptions;
    use zip::{ZipArchive, ZipWriter};

    fn sample() -> LibraryData {
        let mut home = Object::new(1, ObjectKind::Space, "Home");
        home.background = Some("#101820".into());
        home.border = Some("#ff8800".into());
        LibraryData {
            assets: Vec::new(),
            objects: vec![
                home,
                Object::new(
                    2,
                    ObjectKind::Image {
                        asset_id: "a.jpg".into(),
                    },
                    "a",
                ),
            ],
            placements: vec![Placement {
                id: 3,
                space: 1,
                object: 2,
                rect: Rect {
                    x: -5.5,
                    y: 2.0,
                    width: 30.0,
                    height: 20.0,
                },
                group: Some(7),
                order: 0,
                rotation: 0.0,
                crop: None,
                link_mode: None,
                pile: None,
            }],
        }
    }

    fn settings() -> PortableSettings {
        let mut settings = PortableSettings::default();
        settings.app.insert("theme".into(), "dark".into());
        settings.ui.insert("ui.brush".into(), "{\"size\":4}".into());
        settings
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
        assert_eq!(read.settings, Some(settings()));
        assert_eq!(read.manifest.format, FORMAT);
        assert_eq!(read.manifest.format_version, FORMAT_VERSION);
        assert_eq!(read.manifest.counts.items, 1);
        assert_eq!(read.manifest.created_at, 42);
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
    fn a_backup_from_before_colors_existed_still_reads() {
        let options = SimpleFileOptions::default();
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file("manifest.json", options).unwrap();
        zip.write_all(br#"{"formatVersion":1,"appVersion":"0.1.0","createdAt":0}"#)
            .unwrap();
        zip.start_file(LIBRARY, options).unwrap();
        zip.write_all(br#"{"objects":[{"id":1,"kind":"space","title":"Home"}],"placements":[]}"#)
            .unwrap();
        let bytes = zip.finish().unwrap().into_inner();

        let read = read_archive(Cursor::new(bytes)).unwrap();
        assert_eq!(
            read.data.objects,
            vec![Object::new(1, ObjectKind::Space, "Home")]
        );
        assert_eq!(read.settings, None);
    }

    #[test]
    fn a_plain_zip_backup_with_images_from_an_early_build_still_reads() {
        let options = SimpleFileOptions::default();
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file("manifest.json", options).unwrap();
        zip.write_all(br#"{"formatVersion":2,"appVersion":"0.1.0","createdAt":5}"#)
            .unwrap();
        zip.start_file(LIBRARY, options).unwrap();
        zip.write_all(br#"{"objects":[{"id":1,"kind":"space","title":"Home"}],"placements":[]}"#)
            .unwrap();
        let bytes = zip.finish().unwrap().into_inner();
        let read = read_archive(Cursor::new(bytes)).unwrap();
        assert_eq!(read.manifest.format_version, 2);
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
        zip.write_all(br#"{"formatVersion":99,"appVersion":"9.9.9","createdAt":0}"#)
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
        zip.write_all(br#"{"formatVersion":1,"appVersion":"0.1.0","createdAt":0}"#)
            .unwrap();
        let bytes = zip.finish().unwrap().into_inner();

        let error = read_archive(Cursor::new(bytes)).unwrap_err();
        assert!(error.0.contains("library.json"), "{error}");
    }

    #[test]
    fn an_altered_library_is_caught_by_its_checksum() {
        let options = SimpleFileOptions::default();
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file("manifest.json", options).unwrap();
        zip.write_all(
            br#"{"format":"proflo-backup","formatVersion":3,"appVersion":"1","createdAt":0,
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
    fn only_portable_settings_go_into_a_backup() {
        let app = r#"{"theme":"dark","profileName":"Sam","backupFolder":"D:\\Backups","runOnStartup":true}"#;
        let ui = vec![
            ("ui.brush".to_string(), "1".to_string()),
            ("session".to_string(), "2".to_string()),
            ("backup.last".to_string(), "3".to_string()),
        ];
        let settings = portable_settings(Some(app), ui);
        assert_eq!(settings.app.get("theme"), Some(&Value::from("dark")));
        assert_eq!(settings.app.get("profileName"), Some(&Value::from("Sam")));
        assert!(!settings.app.contains_key("backupFolder"));
        assert!(!settings.app.contains_key("runOnStartup"));
        assert_eq!(settings.ui.len(), 1);
        assert!(settings.ui.contains_key("ui.brush"));
        assert_eq!(portable_settings(None, Vec::new()), PortableSettings::default());
    }

    #[test]
    fn a_restore_replaces_portable_settings_and_keeps_this_computers_own() {
        let current = r#"{"theme":"light","backupFolder":"E:\\Mine","autoBackupKeep":3}"#;
        let mut restored = Map::new();
        restored.insert("theme".into(), "dark".into());
        restored.insert("backupFolder".into(), "D:\\Elsewhere".into());
        let merged: Value =
            serde_json::from_str(&merged_settings(Some(current), &restored)).unwrap();
        assert_eq!(merged["theme"], "dark");
        assert_eq!(merged["backupFolder"], "E:\\Mine");
        // Not in the backup, so this computer's value stays
        assert_eq!(merged["autoBackupKeep"], 3);
    }

    #[test]
    fn a_restore_only_writes_interface_keys() {
        let mut settings = PortableSettings::default();
        settings.ui.insert("ui.tool".into(), "pan".into());
        settings.ui.insert("settings".into(), "{}".into());
        settings.ui.insert("backup.last".into(), "1".into());
        let keys: Vec<String> = restorable_ui(&settings).into_iter().map(|(k, _)| k).collect();
        assert_eq!(keys, vec!["ui.tool".to_string()]);
    }
}
