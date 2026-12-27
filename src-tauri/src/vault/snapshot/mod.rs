//! `.pflsnap`: the library and a list of the images it uses, but not the images. They live in
//! the pool, found by hash. Same archive layout as `.pflob` (see `archive`), format version 1.
//! Not portable and not associated with a file type: it cannot be opened without its pool.

use crate::domain::edits::validate_library;
use crate::domain::model::ObjectKind;
use crate::files::archive::{self, ArchiveError, Counts, Header, Manifest};
use crate::files::backup::{self, LibraryData};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs::File;
use std::io::{Read, Seek, Write};
use std::path::Path;

pub const FORMAT: &str = "proflo-snapshot";
/// Bump when the layout changes, and teach `read_archive` to read the old one too.
pub const FORMAT_VERSION: u32 = 3;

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
        projects: library
            .objects
            .iter()
            .filter(|object| object.project)
            .count() as u64,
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
    let data: SnapshotData = archive::parse_data(&bytes, DATA, file.manifest.format_version)?;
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
            return Err(format!(
                "the snapshot has a bad image entry: {}",
                asset.name
            ));
        }
        if !ids.insert(asset.id.as_str()) {
            return Err("two images have the same id".into());
        }
    }
    for object in &library.objects {
        if let ObjectKind::Image { asset_id } | ObjectKind::Document { asset_id } = &object.kind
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
mod tests;
