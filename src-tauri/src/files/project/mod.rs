//! `.pflop`: one project and everything reachable from it, in the shared archive layout
//! (see `archive`). `project.json` holds the data, `assets/` the images it uses.

use crate::domain::edits::{EditError, validate_library};
use crate::domain::model::{Asset, Id, Object, ObjectKind, Placement, ROOT_ID, Tag, TagLink};
use crate::files::archive::{self, ArchiveError, Counts, Header, Manifest};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::io::{Read, Seek, Write};
use std::path::Path;

pub use crate::files::archive::{check_assets, extract_assets};

pub const FORMAT: &str = "proflo-project";
/// Bump when the layout changes, and teach `read_archive` to read the old one too.
pub const FORMAT_VERSION: u32 = 3;

const PROJECT: &str = "project.json";

/// A project, as stored in `project.json`. Ids are the ones from the library it came from:
/// an import gives everything new ids.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectData {
    /// The id of the project object itself.
    pub project: Id,
    /// The project and every object reachable from it.
    pub objects: Vec<Object>,
    /// Every placement inside those spaces.
    pub placements: Vec<Placement>,
    /// The images those objects use.
    #[serde(default)]
    pub assets: Vec<Asset>,
    /// The tags on those objects.
    #[serde(default)]
    pub tags: Vec<Tag>,
    #[serde(default)]
    pub tag_links: Vec<TagLink>,
    /// How many objects in the file also live outside the project, in the library it came
    /// from. They arrive as ordinary copies.
    #[serde(default)]
    pub outside: u64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Project {
    pub manifest: Manifest,
    pub data: ProjectData,
}

/// Writes a project file and hands the writer back, so the caller can flush it to disk.
pub fn write_archive<W: Write + Seek>(
    writer: W,
    data: &ProjectData,
    app_version: &str,
    created_at: u64,
    assets_dir: &Path,
    require_all: bool,
) -> Result<W, ArchiveError> {
    let counts = Counts {
        projects: 1,
        items: data.placements.len() as u64,
        images: data.assets.len() as u64,
        outside: data.outside,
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
        &[(PROJECT, bytes)],
        &data.assets,
        assets_dir,
        require_all,
    )
}

/// Reads a project file: its manifest, its checksums and its data. Does not look at the
/// images (`check_assets` does) or at whether the data is sound (`validate` does).
pub fn read_archive<R: Read + Seek>(reader: R) -> Result<Project, ArchiveError> {
    let mut file = archive::open(reader, FORMAT, FORMAT_VERSION, "project")?;
    let bytes = file.entry(PROJECT)?;
    let data: ProjectData = archive::parse_data(&bytes, PROJECT, file.manifest.format_version)?;
    Ok(Project {
        manifest: file.manifest.clone(),
        data,
    })
}

/// Checks a project file's data against the rules the library keeps, so an import can never
/// bring in something an edit would have refused. Changes nothing.
pub fn validate(data: &ProjectData) -> Result<(), EditError> {
    let invalid = |message: &str| EditError::Invalid(message.to_string());

    // Checked as if it sat in a library with only the global space
    let mut objects = data.objects.clone();
    objects.push(Object::new(ROOT_ID, ObjectKind::Space, "Home"));
    validate_library(&objects, &data.placements)?;

    match data.objects.iter().find(|object| object.id == data.project) {
        Some(object) if object.project && matches!(object.kind, ObjectKind::Space) => {}
        Some(_) => return Err(invalid("the file's project is not a project")),
        None => return Err(EditError::Missing(data.project)),
    }

    let assets: HashSet<&str> = data.assets.iter().map(|asset| asset.id.as_str()).collect();
    for object in &data.objects {
        if object.trash {
            return Err(invalid("a project file cannot hold the Trash"));
        }
        if let ObjectKind::Image { asset_id } | ObjectKind::Document { asset_id } = &object.kind
            && !assets.contains(asset_id.as_str())
        {
            return Err(invalid("an image is missing from the file"));
        }
        if let Some(cover) = &object.cover
            && !assets.contains(cover.as_str())
        {
            return Err(invalid("a thumbnail image is missing from the file"));
        }
        if !matches!(
            object.thumb_mode.as_str(),
            "auto" | "arrange" | "images" | "preserve"
        ) {
            return Err(invalid("a thumbnail behavior is not known"));
        }
    }

    let tag_ids: HashSet<Id> = data.tags.iter().map(|tag| tag.id).collect();
    if tag_ids.len() != data.tags.len() {
        return Err(invalid("two tags have the same id"));
    }
    if data
        .tags
        .iter()
        .any(|tag| tag.name.trim().is_empty() || tag.name.len() > 200)
    {
        return Err(invalid("a tag name is not valid"));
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
    if data
        .tag_links
        .iter()
        .any(|link| !tag_ids.contains(&link.tag) || !taggable.contains(&link.object))
    {
        return Err(invalid(
            "a tag is attached to something that is not in the file",
        ));
    }
    Ok(())
}

/// `base`, or `base (2)`, `base (3)` and so on, whichever is not in `taken` (lower case).
pub fn free_name(base: &str, taken: &HashSet<String>) -> String {
    if !taken.contains(&base.to_lowercase()) {
        return base.to_string();
    }
    let mut number = 2;
    loop {
        let candidate = format!("{base} ({number})");
        if !taken.contains(&candidate.to_lowercase()) {
            return candidate;
        }
        number += 1;
    }
}

#[cfg(test)]
mod tests;
