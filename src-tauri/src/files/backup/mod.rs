//! `.pflob`: a whole-app backup. The library, the portable settings and every image, in the
//! shared archive layout (see `archive`).

use crate::domain::model::{Asset, Id, Object, ObjectKind, Placement, Tag, TagLink};
use crate::files::archive::{self, ArchiveError, Counts, Header, Manifest};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, HashSet};
use std::io::{Read, Seek, Write};

pub use crate::files::archive::{check_assets, extract_assets};
pub type BackupError = ArchiveError;

pub const FORMAT: &str = "proflo-backup";
/// Bump when the layout changes, and teach `read_archive` to read the old one too.
pub const FORMAT_VERSION: u32 = 3;

const LIBRARY: &str = "library.json";
const SETTINGS: &str = "settings.json";

/// The whole library as stored in `library.json`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LibraryData {
    pub objects: Vec<Object>,
    pub placements: Vec<Placement>,
    #[serde(default)]
    pub tags: Vec<Tag>,
    #[serde(default)]
    pub tag_links: Vec<TagLink>,
    #[serde(default)]
    pub assets: Vec<Asset>,
}

/// `settings.json`: the portable settings only.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct PortableSettings {
    /// The portable app preferences. Opaque to Rust: the interface writes and reads them.
    #[serde(default)]
    pub app: Value,
    /// Interface state such as the dock layout. Every key starts with `ui.`.
    #[serde(default)]
    pub ui: BTreeMap<String, String>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Backup {
    pub manifest: Manifest,
    pub data: LibraryData,
    pub settings: PortableSettings,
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
    let data: LibraryData =
        archive::parse_data(&file.entry(LIBRARY)?, LIBRARY, file.manifest.format_version)?;
    let settings: PortableSettings = parse(&file.entry(SETTINGS)?, SETTINGS)?;
    Ok(Backup {
        manifest: file.manifest.clone(),
        data,
        settings,
    })
}

/// The settings that go into a backup: the portable app preferences exactly as saved, and all
/// interface state. Anything that is not a JSON object is dropped.
pub fn portable_settings(app_json: Option<&str>, ui: Vec<(String, String)>) -> PortableSettings {
    let app = app_json
        .and_then(|text| serde_json::from_str::<Value>(text).ok())
        .filter(Value::is_object)
        .unwrap_or(Value::Null);
    PortableSettings {
        app,
        ui: ui
            .into_iter()
            .filter(|(key, _)| key.starts_with("ui."))
            .collect(),
    }
}

/// The portable app preferences as the settings table stores them. Empty means "nothing
/// saved", which the interface reads as the defaults.
pub fn portable_blob(app: &Value) -> String {
    if app.is_object() {
        app.to_string()
    } else {
        String::new()
    }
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

/// Checks the tags in a library read from a file, the way `validate_library` checks objects
/// and placements. Changes nothing.
pub fn validate_tags(data: &LibraryData) -> Result<(), String> {
    let mut ids: HashSet<Id> = HashSet::new();
    for tag in &data.tags {
        if tag.name.trim().is_empty() || tag.name.len() > 200 {
            return Err("a tag name is not valid".into());
        }
        if !ids.insert(tag.id) {
            return Err("two tags have the same id".into());
        }
    }
    let taggable: HashSet<Id> = data
        .objects
        .iter()
        .filter(|object| {
            matches!(
                object.kind,
                ObjectKind::Space | ObjectKind::Image { .. } | ObjectKind::Document { .. }
            )
        })
        .map(|object| object.id)
        .collect();
    let mut seen: HashSet<(Id, Id)> = HashSet::new();
    for link in &data.tag_links {
        if !ids.contains(&link.tag) || !taggable.contains(&link.object) {
            return Err("a tag is attached to something that is not in the file".into());
        }
        if !seen.insert((link.tag, link.object)) {
            return Err("a tag is attached to the same thing twice".into());
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests;
