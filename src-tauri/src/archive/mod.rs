//! The one reader and writer for ProFlo's zip files: `.pflob` backups now, `.pflop` projects
//! in Phase 13. Layout: `manifest.json` first, then data entries (compressed), then `assets/`
//! with each image once under the hash of its contents (stored, not compressed).

use crate::model::Asset;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fmt::Display;
use std::fs;
use std::io::{Read, Seek, Write};
use std::path::Path;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

pub const MANIFEST: &str = "manifest.json";
pub const ASSETS_DIR: &str = "assets/";
/// A guard against a damaged or hostile archive claiming an enormous entry.
const MAX_ENTRY_BYTES: u64 = 512 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq)]
pub struct ArchiveError(pub String);

impl std::fmt::Display for ArchiveError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.0)
    }
}

impl std::error::Error for ArchiveError {}

pub fn fail(error: impl Display) -> ArchiveError {
    ArchiveError(error.to_string())
}

/// What a file holds, for the dialog that asks before opening it.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Counts {
    #[serde(default)]
    pub projects: u64,
    #[serde(default)]
    pub items: u64,
    #[serde(default)]
    pub images: u64,
    /// Items in a project file that also live outside the project, where it came from.
    #[serde(default)]
    pub outside: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    /// `proflo-backup` or `proflo-project`. It decides how a file is treated, whatever its
    /// extension says.
    pub format: String,
    pub format_version: u32,
    pub app_version: String,
    /// Seconds since the Unix epoch.
    pub created_at: u64,
    #[serde(default)]
    pub counts: Counts,
    /// SHA-256 of each data entry, by entry name. Images are checked by their own name.
    #[serde(default)]
    pub checksums: BTreeMap<String, String>,
}

pub struct Header<'a> {
    pub format: &'a str,
    pub format_version: u32,
    pub app_version: &'a str,
    pub created_at: u64,
    pub counts: Counts,
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

/// Writes an archive and hands the writer back, so the caller can flush it to disk.
/// `entries` are the data files, written in the order given, right after the manifest.
pub fn write<W: Write + Seek>(
    writer: W,
    header: Header<'_>,
    entries: &[(&str, Vec<u8>)],
    assets: &[Asset],
    assets_dir: &Path,
    require_all: bool,
) -> Result<W, ArchiveError> {
    let manifest = Manifest {
        format: header.format.to_string(),
        format_version: header.format_version,
        app_version: header.app_version.to_string(),
        created_at: header.created_at,
        counts: header.counts,
        checksums: entries
            .iter()
            .map(|(name, bytes)| (name.to_string(), sha256_hex(bytes)))
            .collect(),
    };
    let deflated = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    // Images are already compressed
    let stored = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
    let mut zip = ZipWriter::new(writer);

    zip.start_file(MANIFEST, deflated).map_err(fail)?;
    zip.write_all(&serde_json::to_vec_pretty(&manifest).map_err(fail)?)
        .map_err(fail)?;
    for (name, bytes) in entries {
        zip.start_file(*name, deflated).map_err(fail)?;
        zip.write_all(bytes).map_err(fail)?;
    }

    zip.add_directory(ASSETS_DIR, deflated).map_err(fail)?;
    for asset in assets {
        match fs::read(assets_dir.join(&asset.file)) {
            Ok(bytes) => {
                zip.start_file(format!("{ASSETS_DIR}{}", asset.file), stored)
                    .map_err(fail)?;
                zip.write_all(&bytes).map_err(fail)?;
            }
            Err(error) if require_all => {
                return Err(ArchiveError(format!(
                    "could not read image {}: {error}",
                    asset.name
                )));
            }
            Err(_) => {}
        }
    }
    zip.finish().map_err(fail)
}

fn read_raw<R: Read + Seek>(
    zip: &mut ZipArchive<R>,
    name: &str,
) -> Result<Vec<u8>, ArchiveError> {
    let file = zip
        .by_name(name)
        .map_err(|_| ArchiveError(format!("the file is missing {name}")))?;
    let mut bytes = Vec::new();
    file.take(MAX_ENTRY_BYTES)
        .read_to_end(&mut bytes)
        .map_err(|error| ArchiveError(format!("{name} is damaged: {error}")))?;
    Ok(bytes)
}

/// An archive whose manifest has been read and accepted.
pub struct Opened<R: Read + Seek> {
    zip: ZipArchive<R>,
    pub manifest: Manifest,
}

/// Opens an archive. `format` is what the caller expects, `newest` the highest format version
/// it understands, and `what` how to name it in messages ("backup", "project").
pub fn open<R: Read + Seek>(
    reader: R,
    format: &str,
    newest: u32,
    what: &str,
) -> Result<Opened<R>, ArchiveError> {
    let mut zip = ZipArchive::new(reader)
        .map_err(|_| ArchiveError(format!("this file is not a ProFlo {what}")))?;
    let bytes = read_raw(&mut zip, MANIFEST)?;
    let manifest: Manifest = serde_json::from_slice(&bytes)
        .map_err(|error| ArchiveError(format!("{MANIFEST} is damaged: {error}")))?;
    if manifest.format != format {
        return Err(ArchiveError(format!(
            "this file is a {} file, not a ProFlo {what}",
            manifest.format
        )));
    }
    if manifest.format_version > newest {
        return Err(ArchiveError(format!(
            "this {what} was made by a newer version of ProFlo (file version {}, app {}). \
             Update ProFlo to open it",
            manifest.format_version, manifest.app_version
        )));
    }
    if manifest.format_version == 0 {
        return Err(ArchiveError(format!(
            "unsupported {what} format version {}",
            manifest.format_version
        )));
    }
    Ok(Opened { zip, manifest })
}

impl<R: Read + Seek> Opened<R> {
    /// A data entry's bytes. The manifest must hold a checksum for it, and the bytes must
    /// match.
    pub fn entry(&mut self, name: &str) -> Result<Vec<u8>, ArchiveError> {
        let bytes = read_raw(&mut self.zip, name)?;
        match self.manifest.checksums.get(name) {
            Some(expected) if sha256_hex(&bytes) == *expected => Ok(bytes),
            Some(_) => Err(ArchiveError(format!(
                "{name} does not match its checksum: the file was changed or damaged"
            ))),
            None => Err(ArchiveError(format!(
                "the manifest has no checksum for {name}"
            ))),
        }
    }
}

/// A file name from an archive is only trusted if it is exactly a content hash and a known type.
pub fn is_safe(asset: &Asset) -> bool {
    asset.id.len() == 64
        && asset.id.bytes().all(|b| b.is_ascii_hexdigit())
        && ["png", "jpg", "webp", "gif"]
            .iter()
            .any(|ext| asset.file == format!("{}.{ext}", asset.id))
}

/// Checks that every image the archive should hold is there. With `hash`, each one is also
/// read and compared with the hash in its name, which catches a changed or cut-off file.
pub fn check_assets<R: Read + Seek>(
    reader: R,
    assets: &[Asset],
    hash: bool,
) -> Result<(), ArchiveError> {
    let mut zip = ZipArchive::new(reader).map_err(fail)?;
    let mut buffer = vec![0u8; 64 * 1024];
    for asset in assets {
        if !is_safe(asset) {
            return Err(ArchiveError(format!(
                "the file has a bad image entry: {}",
                asset.name
            )));
        }
        let mut entry = zip
            .by_name(&format!("{ASSETS_DIR}{}", asset.file))
            .map_err(|_| ArchiveError(format!("the file is missing image {}", asset.name)))?;
        if !hash {
            continue;
        }
        let damaged = || ArchiveError(format!("image {} is damaged", asset.name));
        let mut hasher = Sha256::new();
        loop {
            let read = entry.read(&mut buffer).map_err(|_| damaged())?;
            if read == 0 {
                break;
            }
            hasher.update(&buffer[..read]);
        }
        if format!("{:x}", hasher.finalize()) != asset.id {
            return Err(damaged());
        }
    }
    Ok(())
}

/// Copies the archive's images into `dir`, checking each against its hash. Files already
/// there are left alone.
pub fn extract_assets<R: Read + Seek>(
    reader: R,
    assets: &[Asset],
    dir: &Path,
) -> Result<(), ArchiveError> {
    let mut zip = ZipArchive::new(reader).map_err(fail)?;
    fs::create_dir_all(dir).map_err(fail)?;
    for asset in assets {
        if !is_safe(asset) {
            return Err(ArchiveError(format!(
                "the file has a bad image entry: {}",
                asset.name
            )));
        }
        let target = dir.join(&asset.file);
        if target.exists() {
            continue;
        }
        let entry = zip
            .by_name(&format!("{ASSETS_DIR}{}", asset.file))
            .map_err(|_| ArchiveError(format!("the file is missing image {}", asset.name)))?;
        let mut bytes = Vec::new();
        entry
            .take(MAX_ENTRY_BYTES)
            .read_to_end(&mut bytes)
            .map_err(|_| ArchiveError(format!("image {} is damaged", asset.name)))?;
        if sha256_hex(&bytes) != asset.id {
            return Err(ArchiveError(format!("image {} is damaged", asset.name)));
        }
        let partial = dir.join(format!("{}.part", asset.file));
        fs::write(&partial, &bytes)
            .and_then(|_| fs::rename(&partial, &target))
            .map_err(fail)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    fn header(format: &str) -> Header<'_> {
        Header {
            format,
            format_version: 1,
            app_version: "0.1.0",
            created_at: 7,
            counts: Counts::default(),
        }
    }

    fn written(entries: &[(&str, Vec<u8>)]) -> Vec<u8> {
        write(
            Cursor::new(Vec::new()),
            header("proflo-backup"),
            entries,
            &[],
            Path::new("."),
            true,
        )
        .unwrap()
        .into_inner()
    }

    #[test]
    fn the_manifest_comes_first_and_entries_round_trip() {
        let bytes = written(&[("a.json", b"{}".to_vec())]);
        let mut zip = ZipArchive::new(Cursor::new(bytes.clone())).unwrap();
        assert_eq!(zip.by_index(0).unwrap().name(), MANIFEST);
        assert!(zip.by_name(ASSETS_DIR).is_ok());

        let mut file = open(Cursor::new(bytes), "proflo-backup", 1, "backup").unwrap();
        assert_eq!(file.manifest.created_at, 7);
        assert_eq!(file.entry("a.json").unwrap(), b"{}".to_vec());
    }

    #[test]
    fn a_changed_entry_is_detected() {
        let options = SimpleFileOptions::default();
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file(MANIFEST, options).unwrap();
        zip.write_all(
            br#"{"format":"proflo-backup","formatVersion":1,"appVersion":"1","createdAt":0,
                 "checksums":{"a.json":"00"}}"#,
        )
        .unwrap();
        zip.start_file("a.json", options).unwrap();
        zip.write_all(b"{}").unwrap();
        let bytes = zip.finish().unwrap().into_inner();

        let mut file = open(Cursor::new(bytes), "proflo-backup", 1, "backup").unwrap();
        let error = file.entry("a.json").unwrap_err();
        assert!(error.0.contains("checksum"), "{error}");
    }

    #[test]
    fn an_entry_without_a_checksum_is_refused() {
        let options = SimpleFileOptions::default();
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file(MANIFEST, options).unwrap();
        zip.write_all(
            br#"{"format":"proflo-backup","formatVersion":1,"appVersion":"1","createdAt":0}"#,
        )
        .unwrap();
        zip.start_file("a.json", options).unwrap();
        zip.write_all(b"{}").unwrap();
        let bytes = zip.finish().unwrap().into_inner();

        let mut file = open(Cursor::new(bytes), "proflo-backup", 1, "backup").unwrap();
        let error = file.entry("a.json").unwrap_err();
        assert!(error.0.contains("no checksum"), "{error}");
    }

    #[test]
    fn a_manifest_without_a_format_is_refused() {
        let options = SimpleFileOptions::default();
        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        zip.start_file(MANIFEST, options).unwrap();
        zip.write_all(br#"{"formatVersion":1,"appVersion":"1","createdAt":0}"#)
            .unwrap();
        let bytes = zip.finish().unwrap().into_inner();
        assert!(open(Cursor::new(bytes), "proflo-backup", 1, "backup")
            .err()
            .is_some());
    }

    #[test]
    fn a_file_of_another_kind_is_refused_whatever_it_is_called() {
        let bytes = write(
            Cursor::new(Vec::new()),
            header("proflo-project"),
            &[],
            &[],
            Path::new("."),
            true,
        )
        .unwrap()
        .into_inner();
        let error = open(Cursor::new(bytes), "proflo-backup", 1, "backup")
            .err()
            .unwrap();
        assert!(error.0.contains("not a ProFlo backup"), "{error}");
    }

    #[test]
    fn a_truncated_file_is_refused() {
        let mut bytes = written(&[("a.json", b"{}".to_vec())]);
        bytes.truncate(bytes.len() / 2);
        let error = open(Cursor::new(bytes), "proflo-backup", 1, "backup")
            .err()
            .unwrap();
        assert!(error.0.contains("not a ProFlo backup"), "{error}");
    }

    fn with_image(pixels: &[u8]) -> (Vec<u8>, Vec<Asset>, tempfile::TempDir) {
        let from = tempfile::tempdir().unwrap();
        let id = sha256_hex(pixels);
        let file = format!("{id}.png");
        fs::write(from.path().join(&file), pixels).unwrap();
        let assets = vec![Asset {
            id,
            name: "a".into(),
            file,
            width: 1,
            height: 1,
            source_path: String::new(),
        }];
        let bytes = write(
            Cursor::new(Vec::new()),
            header("proflo-backup"),
            &[],
            &assets,
            from.path(),
            true,
        )
        .unwrap()
        .into_inner();
        (bytes, assets, from)
    }

    #[test]
    fn images_survive_a_round_trip_and_are_stored_not_compressed() {
        let (bytes, assets, _from) = with_image(b"pixels");
        let to = tempfile::tempdir().unwrap();
        check_assets(Cursor::new(bytes.clone()), &assets, true).unwrap();
        extract_assets(Cursor::new(bytes), &assets, to.path()).unwrap();
        assert_eq!(fs::read(to.path().join(&assets[0].file)).unwrap(), b"pixels");
    }

    #[test]
    fn a_changed_image_is_detected_before_anything_is_written() {
        let (mut bytes, assets, _from) = with_image(b"pixels");
        let at = bytes.windows(6).position(|w| w == b"pixels").unwrap();
        bytes[at + 5] = b'z';
        assert!(check_assets(Cursor::new(bytes.clone()), &assets, true).is_err());
        let to = tempfile::tempdir().unwrap();
        assert!(extract_assets(Cursor::new(bytes), &assets, to.path()).is_err());
        assert!(!to.path().join(&assets[0].file).exists());
    }

    #[test]
    fn a_missing_image_is_detected() {
        let (_, assets, _from) = with_image(b"pixels");
        let bytes = written(&[]);
        let error = check_assets(Cursor::new(bytes), &assets, false).unwrap_err();
        assert!(error.0.contains("missing image"), "{error}");
    }
}
