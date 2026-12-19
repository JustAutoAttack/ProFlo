//! `.pflsnap`: the library and a list of the images it uses, but not the images. They live in
//! the pool, found by hash. Same archive layout as `.pflob` (see `archive`), format version 1.
//! Not portable and not associated with a file type: it cannot be opened without its pool.

use crate::archive::{self, ArchiveError, Counts, Header, Manifest};
use crate::backup::{self, LibraryData};
use crate::edits::validate_library;
use crate::model::ObjectKind;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::File;
use std::io::{Read, Seek, Write};
use std::path::Path;

pub const FORMAT: &str = "proflo-snapshot";
/// Bump when the layout changes, and teach `read_archive` to read the old one too.
pub const FORMAT_VERSION: u32 = 1;

const DATA: &str = "snapshot.json";
const MAX_SETTINGS_BYTES: usize = 1024 * 1024;

/// `snapshot.json`: objects, placements, assets (the image list, which is the pool reference),
/// tags and tag assignments, plus the portable settings blob exactly as the interface wrote it.
/// Interface keys stay in the settings table and are not part of a snapshot.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SnapshotData {
    pub library: LibraryData,
    /// The `settings.portable` value: opaque to Rust.
    #[serde(default)]
    pub settings: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct SnapshotFile {
    pub manifest: Manifest,
    pub data: SnapshotData,
}

/// Writes a snapshot and hands the writer back, so the caller can flush it to disk.
/// No image bytes are written.
pub fn write_archive<W: Write + Seek>(
    writer: W,
    data: &SnapshotData,
    app_version: &str,
    created_at: u64,
) -> Result<W, ArchiveError> {
    let library = &data.library;
    let counts = Counts {
        projects: library.objects.iter().filter(|object| object.project).count() as u64,
        items: library.placements.len() as u64,
        images: library.assets.len() as u64,
        outside: 0,
    };
    let bytes = serde_json::to_vec(data).map_err(archive::fail)?;
    archive::write(
        writer,
        Header {
            format: FORMAT,
            format_version: FORMAT_VERSION,
            app_version,
            created_at,
            counts,
        },
        &[(DATA, bytes)],
        &[],
        Path::new("."),
        false,
    )
}

/// Reads a snapshot: its manifest, its checksum and its data. Does not look at the pool
/// (`pool::check` does) or at whether the library is sound (`validate` does).
pub fn read_archive<R: Read + Seek>(reader: R) -> Result<SnapshotFile, ArchiveError> {
    let mut file = archive::open(reader, FORMAT, FORMAT_VERSION, "snapshot")?;
    let bytes = file.entry(DATA)?;
    let data: SnapshotData = serde_json::from_slice(&bytes)
        .map_err(|error| ArchiveError(format!("{DATA} is damaged: {error}")))?;
    Ok(SnapshotFile {
        manifest: file.manifest.clone(),
        data,
    })
}

/// Checks a snapshot the way a restore needs it: the library obeys the edit rules, tags point
/// somewhere, every image entry is a plain hash name, and every image object has a record.
pub fn validate(data: &SnapshotData) -> Result<(), String> {
    let library = &data.library;
    validate_library(&library.objects, &library.placements).map_err(|error| error.to_string())?;
    backup::validate_tags(library)?;

    let mut ids: HashSet<&str> = HashSet::new();
    for asset in &library.assets {
        if !archive::is_safe(asset) {
            return Err(format!("the snapshot has a bad image entry: {}", asset.name));
        }
        if !ids.insert(asset.id.as_str()) {
            return Err("two images have the same id".into());
        }
    }
    for object in &library.objects {
        if let ObjectKind::Image { asset_id } = &object.kind
            && !ids.contains(asset_id.as_str())
        {
            return Err("an image is missing from the snapshot's list".into());
        }
    }
    if data.settings.len() > MAX_SETTINGS_BYTES {
        return Err("the snapshot's settings are too large".into());
    }
    Ok(())
}

/// The ids of the pool images a snapshot references.
pub fn refs(data: &SnapshotData) -> Vec<String> {
    data.library
        .assets
        .iter()
        .map(|asset| asset.id.clone())
        .collect()
}

/// Opens a snapshot file and checks it. Changes nothing.
pub fn open(path: &Path) -> Result<SnapshotFile, String> {
    let file = File::open(path).map_err(|error| format!("could not open the file: {error}"))?;
    let found = read_archive(file).map_err(|error| error.to_string())?;
    validate(&found.data)?;
    Ok(found)
}

/// Opens a snapshot and checks that every image it needs is in the pool. With `hash`, each
/// pool file is read and compared with its name. Changes nothing.
pub fn verify(path: &Path, pool: &Path, hash: bool) -> Result<SnapshotFile, String> {
    let found = open(path)?;
    super::pool::check(pool, &found.data.library.assets, hash)?;
    Ok(found)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archive::sha256_hex;
    use crate::model::{Asset, Object, Placement, Rect};
    use std::fs;
    use std::io::Cursor;
    use zip::ZipArchive;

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
        }
    }

    fn sample(asset: &Asset) -> SnapshotData {
        SnapshotData {
            library: LibraryData {
                objects: vec![
                    Object::new(1, ObjectKind::Space, "Home"),
                    Object::new(
                        2,
                        ObjectKind::Image {
                            asset_id: asset.id.clone(),
                        },
                        "pic",
                    ),
                ],
                placements: vec![Placement {
                    id: 3,
                    space: 1,
                    object: 2,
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
        dangling.library.placements[0].space = 99;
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
}
