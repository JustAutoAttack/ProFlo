use serde::{Deserialize, Serialize};

pub type Id = u64;

/// The global space. It exists from the start and is never created or deleted by an edit.
pub const ROOT_ID: Id = 1;

/// A file copied into the library. Not undoable: an undone import keeps its file, so redo works.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Asset {
    pub id: String,
    pub name: String,
    pub file: String,
    pub width: u32,
    pub height: u32,
    /// Where it came from, for a future relink feature.
    pub source_path: String,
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
    Image { asset_id: String },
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
        matches!(self.mode.as_str(), "auto" | "arrange" | "images" | "preserve")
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
    /// Higher draws on top. 0 means "as created", see `stack`.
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
        if self.order == 0 {
            self.id as i64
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
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_tree_reads_from_the_json_the_interface_sends() {
        let json = r#"[{
            "title": "A", "kind": "space",
            "rect": { "x": 0, "y": 0, "width": 10, "height": 10 },
            "children": [{
                "title": "p", "kind": "image", "assetId": "p.jpg",
                "rect": { "x": 1, "y": 2, "width": 3, "height": 4 }
            }]
        }]"#;
        let nodes: Vec<NewNode> = serde_json::from_str(json).unwrap();
        assert_eq!(nodes.len(), 1);
        match &nodes[0].kind {
            NewKind::Space { children } => {
                assert_eq!(children.len(), 1);
                assert_eq!(
                    children[0].kind,
                    NewKind::Image {
                        asset_id: "p.jpg".into()
                    }
                );
            }
            other => panic!("expected a space, got {other:?}"),
        }
    }

    #[test]
    fn a_space_without_children_is_allowed() {
        let json = r#"{ "title": "A", "kind": "space",
            "rect": { "x": 0, "y": 0, "width": 10, "height": 10 } }"#;
        let node: NewNode = serde_json::from_str(json).unwrap();
        assert_eq!(node.kind, NewKind::Space { children: vec![] });
    }

    #[test]
    fn an_object_from_before_colors_existed_still_reads() {
        let json = r#"{ "id": 1, "kind": "space", "title": "Home" }"#;
        let object: Object = serde_json::from_str(json).unwrap();
        assert_eq!(object, Object::new(1, ObjectKind::Space, "Home"));
    }

    #[test]
    fn an_object_writes_its_colors_for_the_interface() {
        let mut object = Object::new(2, ObjectKind::Space, "A");
        object.background = Some("#112233".into());
        let value = serde_json::to_value(&object).unwrap();
        assert_eq!(value["kind"], "space");
        assert_eq!(value["background"], "#112233");
        assert!(value["border"].is_null());
    }

    #[test]
    fn colors_are_checked_and_normalized() {
        assert!(is_valid_color("#a1B2c3"));
        assert!(!is_valid_color("a1b2c3"));
        assert!(!is_valid_color("#abc"));
        assert!(!is_valid_color("#gggggg"));

        assert_eq!(normalize_color("#ABCDEF").as_deref(), Some("#abcdef"));
        assert_eq!(normalize_color(" abc ").as_deref(), Some("#aabbcc"));
        assert_eq!(normalize_color("#FFF").as_deref(), Some("#ffffff"));
        assert_eq!(normalize_color("red"), None);
        assert_eq!(normalize_color("#12345"), None);
        assert_eq!(normalize_color(""), None);
    }
}
