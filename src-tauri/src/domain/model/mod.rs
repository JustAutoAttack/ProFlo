use serde::{Deserialize, Serialize};

pub type Id = uuid::Uuid;

/// The global space. It exists from the start and is never created or deleted by an edit.
pub const ROOT_ID: Id = legacy_id(1);

/// The UUID an integer id from 1.1.2 or earlier turns into. Must match migration 0007.
pub const fn legacy_id(number: u64) -> Id {
    Id::from_u128(0x0000_0000_0000_7000_8000_0000_0000_0000 | number as u128)
}

/// Imported content. Live content is only a path to a file the person owns. A copy is kept
/// inside ProFlo and never follows the original. Not undoable, so redo keeps working.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Asset {
    pub id: String,
    pub name: String,
    pub file: String,
    pub width: u32,
    pub height: u32,
    /// Live content: the file itself. A copy: where it came from, as a record only.
    pub source_path: String,
    #[serde(default)]
    pub live: bool,
}

impl Asset {
    /// True for a text file.
    pub fn is_document(&self) -> bool {
        crate::files::assets::TEXT_EXTENSIONS
            .iter()
            .any(|ext| self.file.ends_with(&format!(".{ext}")))
    }

    /// Where the file is read from. `dir` holds the copies.
    pub fn location(&self, dir: &std::path::Path) -> std::path::PathBuf {
        if self.live {
            std::path::PathBuf::from(&self.source_path)
        } else {
            dir.join(&self.file)
        }
    }
}

/// A label that can be put on spaces and images. Objects refer to it by id, so renaming
/// it renames it everywhere at once.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Tag {
    pub id: Id,
    pub name: String,
    /// The tag this one sits under, for tags like `content.video`. None for a top-level tag.
    #[serde(default)]
    pub parent: Option<Id>,
    /// The project this tag belongs to. None means global.
    #[serde(default)]
    pub project: Option<Id>,
}

/// One tag on one object.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct TagLink {
    pub tag: Id,
    pub object: Id,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Rect {
    pub fn is_valid(&self) -> bool {
        self.x.is_finite()
            && self.y.is_finite()
            && self.width.is_finite()
            && self.height.is_finite()
            && self.width > 0.0
            && self.height > 0.0
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ObjectKind {
    Space,
    Text,
    Drawing,
    Shape,
    Comment,
    Image { asset_id: String },
    Document { asset_id: String },
}

/// What a thing is. Shared by every place it appears.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Object {
    pub id: Id,
    #[serde(flatten)]
    pub kind: ObjectKind,
    pub title: String,
    /// A space's canvas color as "#rrggbb". None means the default look.
    #[serde(default)]
    pub background: Option<String>,
    /// A space's frame border color as "#rrggbb". None means the default look.
    #[serde(default)]
    pub border: Option<String>,
    /// A space's grid line color as "#rrggbb". None means the default look.
    #[serde(default)]
    pub grid: Option<String>,
    /// An asset shown instead of a space's generated preview.
    #[serde(default)]
    pub cover: Option<String>,
    /// True for the one hidden space that holds deleted items. It is never placed anywhere.
    #[serde(default)]
    pub trash: bool,
    /// A JSON document for text and drawings: their content and style. None for other kinds.
    #[serde(default)]
    pub data: Option<String>,
    /// True for a project: a space that is the root of its own world. Never placed anywhere.
    #[serde(default)]
    pub project: bool,
    /// True if the tree leaves out what is inside this space. Spaces only.
    #[serde(default, rename = "hideInTree")]
    pub hide_in_tree: bool,
    /// "auto" (follow Settings), "arrange", "images" or "preserve".
    #[serde(default = "default_thumb_mode", rename = "thumbMode")]
    pub thumb_mode: String,
    /// The library images chosen for the "images" thumbnail.
    #[serde(default, rename = "thumbItems", deserialize_with = "asset_ids")]
    pub thumb_items: Vec<String>,
}

/// Early builds stored placement numbers here. Those are dropped.
fn asset_ids<'de, D: serde::Deserializer<'de>>(input: D) -> Result<Vec<String>, D::Error> {
    let values = Vec::<serde_json::Value>::deserialize(input)?;
    Ok(values
        .into_iter()
        .filter_map(|value| value.as_str().map(str::to_string))
        .collect())
}

fn default_thumb_mode() -> String {
    "auto".to_string()
}

/// A space's thumbnail behavior, as one value, so a change to it is one reversible edit.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ThumbSetting {
    pub mode: String,
    #[serde(default)]
    pub items: Vec<String>,
}

impl ThumbSetting {
    pub fn is_valid(&self) -> bool {
        matches!(
            self.mode.as_str(),
            "auto" | "arrange" | "images" | "preserve"
        )
    }
}

impl Object {
    pub fn new(id: Id, kind: ObjectKind, title: impl Into<String>) -> Self {
        Self {
            id,
            kind,
            title: title.into(),
            background: None,
            border: None,
            grid: None,
            cover: None,
            trash: false,
            data: None,
            project: false,
            hide_in_tree: false,
            thumb_mode: default_thumb_mode(),
            thumb_items: Vec::new(),
        }
    }
}

/// True for exactly "#" followed by six hex digits.
pub fn is_valid_color(color: &str) -> bool {
    let bytes = color.as_bytes();
    bytes.len() == 7 && bytes[0] == b'#' && bytes[1..].iter().all(|b| b.is_ascii_hexdigit())
}

/// Turns "#abc", "ABC", "#AABBCC" and the like into "#aabbcc". None if it is not a color.
pub fn normalize_color(input: &str) -> Option<String> {
    let trimmed = input.trim();
    let digits = trimmed.strip_prefix('#').unwrap_or(trimmed);
    if !digits.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    match digits.len() {
        6 => Some(format!("#{}", digits.to_ascii_lowercase())),
        3 => {
            let doubled: String = digits.chars().flat_map(|c| [c, c]).collect();
            Some(format!("#{}", doubled.to_ascii_lowercase()))
        }
        _ => None,
    }
}

/// The visible part of an image, as fractions of the whole picture (0 to 1).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Crop {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Crop {
    pub const FULL: Crop = Crop {
        x: 0.0,
        y: 0.0,
        width: 1.0,
        height: 1.0,
    };

    pub fn is_full(&self) -> bool {
        *self == Self::FULL
    }

    pub fn is_valid(&self) -> bool {
        [self.x, self.y, self.width, self.height]
            .iter()
            .all(|v| v.is_finite())
            && self.x >= 0.0
            && self.y >= 0.0
            && self.width > 0.0
            && self.height > 0.0
            && self.x + self.width <= 1.0 + 1e-9
            && self.y + self.height <= 1.0 + 1e-9
    }
}

/// What a stacked placement was before: how far it moved, and the group it was in.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Pile {
    pub dx: f64,
    pub dy: f64,
    #[serde(default)]
    pub group: Option<Id>,
}

/// One appearance of an object inside a space.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Placement {
    pub id: Id,
    pub space: Id,
    pub object: Id,
    pub rect: Rect,
    /// Placements in the same space with the same group id move together.
    #[serde(default)]
    pub group: Option<Id>,
    /// Higher draws on top. 0 until the edit that adds the placement numbers it.
    #[serde(default)]
    pub order: i64,
    /// Degrees clockwise, 0 up to 360, around the center of the rect. Images only.
    #[serde(default)]
    pub rotation: f64,
    /// The visible part of an image. None shows all of it. The rect is the cropped size.
    #[serde(default)]
    pub crop: Option<Crop>,
    /// 'delete_all' or 'keep_links' if the placement was trashed because
    /// its object had links. NULL otherwise. Used by restore to re-link.
    #[serde(default)]
    pub link_mode: Option<String>,
    /// Set while the placement is part of a stack.
    #[serde(default)]
    pub pile: Option<Pile>,
}

impl Placement {
    pub fn stack(&self) -> i64 {
        // Not yet numbered: it was just created, so it goes on top
        if self.order == 0 {
            i64::MAX
        } else {
            self.order
        }
    }
}

/// A new rect for one placement, as the interface sends it.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct PlacementRect {
    pub placement: Id,
    pub rect: Rect,
}

/// Where one placement goes: which space, and where in it.
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct PlacementMove {
    pub placement: Id,
    pub space: Id,
    pub rect: Rect,
}

/// A starting tree, as the interface describes it. Ids are assigned when it is created.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewNode {
    pub title: String,
    #[serde(flatten)]
    pub kind: NewKind,
    pub rect: Rect,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum NewKind {
    Space {
        #[serde(default)]
        children: Vec<NewNode>,
    },
    Image {
        asset_id: String,
    },
    Document {
        asset_id: String,
    },
}

impl NewKind {
    /// A text file becomes a document, and anything else an image.
    pub fn for_asset(asset: &Asset) -> Self {
        let asset_id = asset.id.clone();
        if asset.is_document() {
            NewKind::Document { asset_id }
        } else {
            NewKind::Image { asset_id }
        }
    }
}

#[cfg(test)]
mod tests;
