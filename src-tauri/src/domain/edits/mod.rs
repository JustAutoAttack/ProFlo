mod library;
pub use library::{Applied, Library, Snapshot, validate_library};
use crate::domain::model::{
    Crop, Id, Object, ObjectKind, Pile, Placement, Rect, Tag, TagLink, ThumbSetting,
    is_valid_color,
};
use crate::storage::{Storage, StorageError};
use serde::{Deserialize, Serialize};
use std::fmt;

mod apply;
#[cfg(test)]
mod tests;

/// The smallest reversible change. Every user action is a list of these.
/// Each carries enough data to be applied, and to be reversed, on its own.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Edit {
    AddObject {
        object: Object,
    },
    RemoveObject {
        object: Object,
    },
    AddPlacement {
        placement: Placement,
    },
    RemovePlacement {
        placement: Placement,
    },
    SetTitle {
        object: Id,
        from: String,
        to: String,
    },
    SetBackground {
        object: Id,
        from: Option<String>,
        to: Option<String>,
    },
    SetBorder {
        object: Id,
        from: Option<String>,
        to: Option<String>,
    },
    SetGrid {
        object: Id,
        from: Option<String>,
        to: Option<String>,
    },
    SetRect {
        placement: Id,
        from: Rect,
        to: Rect,
    },
    SetGroup {
        placement: Id,
        from: Option<Id>,
        to: Option<Id>,
    },
    SetSpace {
        placement: Id,
        from: Id,
        to: Id,
    },
    SetOrder {
        placement: Id,
        from: i64,
        to: i64,
    },
    SetCover {
        object: Id,
        from: Option<String>,
        to: Option<String>,
    },
    SetHideInTree {
        object: Id,
        from: bool,
        to: bool,
    },
    SetThumbnail {
        object: Id,
        from: ThumbSetting,
        to: ThumbSetting,
    },
    SetRotation {
        placement: Id,
        from: f64,
        to: f64,
    },
    SetCrop {
        placement: Id,
        from: Option<Crop>,
        to: Option<Crop>,
    },
    SetPile {
        placement: Id,
        from: Option<Pile>,
        to: Option<Pile>,
    },
    SetData {
        object: Id,
        from: Option<String>,
        to: Option<String>,
    },
    /// The picture an image object shows.
    SetAsset {
        object: Id,
        from: String,
        to: String,
    },
    SetProject {
        object: Id,
        from: bool,
        to: bool,
    },
    AddTag {
        tag: Tag,
    },
    RemoveTag {
        tag: Tag,
    },
    SetTagName {
        tag: Id,
        from: String,
        to: String,
    },
    TagObject {
        object: Id,
        tag: Id,
    },
    UntagObject {
        object: Id,
        tag: Id,
    },
}

#[derive(Debug, Clone, PartialEq)]
pub enum EditError {
    Missing(Id),
    Exists(Id),
    /// An object cannot be removed while it still has placements or contents.
    InUse(Id),
    NotASpace(Id),
    InvalidRect,
    InvalidColor(String),
    DifferentSpaces,
    /// A space cannot be placed inside itself or anything within it.
    WouldNest(Id),
    /// A whole library, such as one read from a backup, breaks the rules.
    Invalid(String),
    /// An action that is not allowed, in words meant for the person.
    Refused(String),
    Storage(String),
}

impl fmt::Display for EditError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            EditError::Missing(id) => write!(f, "nothing with id {id}"),
            EditError::Exists(id) => write!(f, "id {id} already exists"),
            EditError::InUse(id) => write!(f, "id {id} is still in use"),
            EditError::NotASpace(id) => write!(f, "id {id} is not a space"),
            EditError::InvalidRect => write!(f, "position or size is not valid"),
            EditError::InvalidColor(color) => {
                write!(
                    f,
                    "\"{color}\" is not a color (use a hex code like #1a2b3c)"
                )
            }
            EditError::DifferentSpaces => write!(f, "the items are in different spaces"),
            EditError::WouldNest(id) => write!(f, "space {id} cannot be placed inside itself"),
            EditError::Invalid(message) => write!(f, "the library is not valid: {message}"),
            EditError::Refused(message) => write!(f, "{message}"),
            EditError::Storage(message) => write!(f, "storage error: {message}"),
        }
    }
}

impl std::error::Error for EditError {}

impl From<StorageError> for EditError {
    fn from(error: StorageError) -> Self {
        EditError::Storage(error.0)
    }
}
