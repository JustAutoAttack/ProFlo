mod library;

pub use library::{Applied, Library, Snapshot, validate_library};

use crate::model::{
    Crop, Id, Object, ObjectKind, Pile, Placement, Rect, Tag, TagLink, ThumbSetting,
    is_valid_color,
};
use crate::storage::{Storage, StorageError};
use serde::{Deserialize, Serialize};
use std::fmt;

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

/// Sets or clears one of a space's colors. Only spaces have colors.
fn set_space_color<S: Storage>(
    storage: &mut S,
    object: Id,
    color: &Option<String>,
    set: fn(&mut Object, Option<String>),
) -> Result<(), EditError> {
    if let Some(color) = color
        && !is_valid_color(color)
    {
        return Err(EditError::InvalidColor(color.clone()));
    }
    let mut current = storage.object(object)?.ok_or(EditError::Missing(object))?;
    if !matches!(current.kind, ObjectKind::Space) {
        return Err(EditError::NotASpace(object));
    }
    set(&mut current, color.clone());
    storage.put_object(current)?;
    Ok(())
}

impl Edit {
    /// The edit that undoes this one.
    pub fn inverse(&self) -> Edit {
        match self {
            Edit::AddObject { object } => Edit::RemoveObject {
                object: object.clone(),
            },
            Edit::RemoveObject { object } => Edit::AddObject {
                object: object.clone(),
            },
            Edit::AddPlacement { placement } => Edit::RemovePlacement {
                placement: placement.clone(),
    },
            Edit::RemovePlacement { placement } => Edit::AddPlacement {
                placement: placement.clone(),
    },
            Edit::SetTitle { object, from, to } => Edit::SetTitle {
                object: *object,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::SetBackground { object, from, to } => Edit::SetBackground {
                object: *object,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::SetBorder { object, from, to } => Edit::SetBorder {
                object: *object,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::SetRect {
                placement,
                from,
                to,
            } => Edit::SetRect {
                placement: *placement,
                from: *to,
                to: *from,
            },
            Edit::SetGroup {
                placement,
                from,
                to,
            } => Edit::SetGroup {
                placement: *placement,
                from: *to,
                to: *from,
            },
            Edit::SetHideInTree { object, from, to } => Edit::SetHideInTree {
                object: *object,
                from: *to,
                to: *from,
            },
            Edit::SetThumbnail { object, from, to } => Edit::SetThumbnail {
                object: *object,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::SetCover { object, from, to } => Edit::SetCover {
                object: *object,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::SetRotation {
                placement,
                from,
                to,
            } => Edit::SetRotation {
                placement: *placement,
                from: *to,
                to: *from,
            },
            Edit::SetCrop {
                placement,
                from,
                to,
            } => Edit::SetCrop {
                placement: *placement,
                from: *to,
                to: *from,
            },
            Edit::SetPile {
                placement,
                from,
                to,
            } => Edit::SetPile {
                placement: *placement,
                from: *to,
                to: *from,
            },
            Edit::SetData { object, from, to } => Edit::SetData {
                object: *object,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::SetOrder {
                placement,
                from,
                to,
            } => Edit::SetOrder {
                placement: *placement,
                from: *to,
                to: *from,
            },
            Edit::SetSpace {
                placement,
                from,
                to,
            } => Edit::SetSpace {
                placement: *placement,
                from: *to,
                to: *from,
            },
            Edit::AddTag { tag } => Edit::RemoveTag { tag: tag.clone() },
            Edit::RemoveTag { tag } => Edit::AddTag { tag: tag.clone() },
            Edit::SetTagName { tag, from, to } => Edit::SetTagName {
                tag: *tag,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::TagObject { object, tag } => Edit::UntagObject {
                object: *object,
                tag: *tag,
            },
            Edit::UntagObject { object, tag } => Edit::TagObject {
                object: *object,
                tag: *tag,
            },
        }
    }

    pub fn apply<S: Storage>(&self, storage: &mut S) -> Result<(), EditError> {
        match self {
            Edit::AddObject { object } => {
                if storage.object(object.id)?.is_some() {
                    return Err(EditError::Exists(object.id));
                }
                storage.put_object(object.clone())?;
            }
            Edit::RemoveObject { object } => {
                if storage.object(object.id)?.is_none() {
                    return Err(EditError::Missing(object.id));
                }
                if !storage.placements_of(object.id)?.is_empty()
                    || !storage.placements_in(object.id)?.is_empty()
                {
                    return Err(EditError::InUse(object.id));
                }
                // Tags are taken off first (by their own edits), so undo can put them back
                if !storage.tags_of(object.id)?.is_empty() {
                    return Err(EditError::InUse(object.id));
                }
                storage.remove_object(object.id)?;
            }
            Edit::AddPlacement { placement } => {
                if !placement.rect.is_valid() {
                    return Err(EditError::InvalidRect);
                }
                if storage.placement(placement.id)?.is_some() {
                    return Err(EditError::Exists(placement.id));
                }
                match storage.object(placement.space)? {
                    None => return Err(EditError::Missing(placement.space)),
                    Some(space) if !matches!(space.kind, ObjectKind::Space) => {
                        return Err(EditError::NotASpace(placement.space));
                    }
                    Some(_) => {}
                }
                if storage.object(placement.object)?.is_none() {
                    return Err(EditError::Missing(placement.object));
                }
                storage.put_placement(placement.clone())?;
            }
            Edit::RemovePlacement { placement } => {
                if storage.placement(placement.id)?.is_none() {
                    return Err(EditError::Missing(placement.id));
                }
                storage.remove_placement(placement.id)?;
            }
            Edit::SetTitle { object, to, .. } => {
                let mut current = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                current.title = to.clone();
                storage.put_object(current)?;
            }
            Edit::SetBackground { object, to, .. } => {
                set_space_color(storage, *object, to, |o, color| o.background = color)?;
            }
            Edit::SetBorder { object, to, .. } => {
                set_space_color(storage, *object, to, |o, color| o.border = color)?;
            }
            Edit::SetRect { placement, to, .. } => {
                if !to.is_valid() {
                    return Err(EditError::InvalidRect);
                }
                let mut current = storage
                    .placement(*placement)?
                    .ok_or(EditError::Missing(*placement))?;
                current.rect = *to;
                storage.put_placement(current)?;
            }
            Edit::SetGroup { placement, to, .. } => {
                let mut current = storage
                    .placement(*placement)?
                    .ok_or(EditError::Missing(*placement))?;
                current.group = *to;
                storage.put_placement(current)?;
            }
            Edit::SetCover { object, to, .. } => {
                let mut current = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                if !matches!(current.kind, ObjectKind::Space) {
                    return Err(EditError::NotASpace(*object));
                }
                current.cover = to.clone();
                storage.put_object(current)?;
            }
            Edit::SetHideInTree { object, to, .. } => {
                let mut current = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                if !matches!(current.kind, ObjectKind::Space) {
                    return Err(EditError::NotASpace(*object));
                }
                current.hide_in_tree = *to;
                storage.put_object(current)?;
            }
            Edit::SetThumbnail { object, to, .. } => {
                if !to.is_valid() {
                    return Err(EditError::Invalid(
                        "that thumbnail behavior is not known".into(),
                    ));
                }
                let mut current = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                if !matches!(current.kind, ObjectKind::Space) {
                    return Err(EditError::NotASpace(*object));
                }
                current.thumb_mode = to.mode.clone();
                current.thumb_items = to.items.clone();
                storage.put_object(current)?;
            }
            Edit::SetRotation { placement, to, .. } => {
                if !to.is_finite() {
                    return Err(EditError::Invalid("the rotation is not a number".into()));
                }
                let mut current = storage
                    .placement(*placement)?
                    .ok_or(EditError::Missing(*placement))?;
                current.rotation = *to;
                storage.put_placement(current)?;
            }
            Edit::SetCrop { placement, to, .. } => {
                if to.as_ref().is_some_and(|crop| !crop.is_valid()) {
                    return Err(EditError::Invalid("the crop is not valid".into()));
                }
                let mut current = storage
                    .placement(*placement)?
                    .ok_or(EditError::Missing(*placement))?;
                current.crop = *to;
                storage.put_placement(current)?;
            }
            Edit::SetData { object, to, .. } => {
                let mut current = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                if !matches!(current.kind, ObjectKind::Text | ObjectKind::Drawing) {
                    return Err(EditError::Invalid(
                        "only text and drawings hold data".into(),
                    ));
                }
                current.data = to.clone();
                storage.put_object(current)?;
            }
            Edit::SetPile { placement, to, .. } => {
                if to.is_some_and(|pile| !pile.dx.is_finite() || !pile.dy.is_finite()) {
                    return Err(EditError::Invalid("the stack offset is not a number".into()));
                }
                let mut current = storage
                    .placement(*placement)?
                    .ok_or(EditError::Missing(*placement))?;
                current.pile = *to;
                storage.put_placement(current)?;
            }
            Edit::SetOrder { placement, to, .. } => {
                let mut current = storage
                    .placement(*placement)?
                    .ok_or(EditError::Missing(*placement))?;
                current.order = *to;
                storage.put_placement(current)?;
            }
            Edit::SetSpace { placement, to, .. } => {
                match storage.object(*to)? {
                    None => return Err(EditError::Missing(*to)),
                    Some(space) if !matches!(space.kind, ObjectKind::Space) => {
                        return Err(EditError::NotASpace(*to));
                    }
                    Some(_) => {}
                }
                let mut current = storage
                    .placement(*placement)?
                    .ok_or(EditError::Missing(*placement))?;
                current.space = *to;
                storage.put_placement(current)?;
            }
            Edit::AddTag { tag } => {
                if storage.tag(tag.id)?.is_some() {
                    return Err(EditError::Exists(tag.id));
                }
                storage.put_tag(tag.clone())?;
            }
            Edit::RemoveTag { tag } => {
                if storage.tag(tag.id)?.is_none() {
                    return Err(EditError::Missing(tag.id));
                }
                if !storage.objects_tagged(tag.id)?.is_empty() {
                    return Err(EditError::InUse(tag.id));
                }
                storage.remove_tag(tag.id)?;
            }
            Edit::SetTagName { tag, to, .. } => {
                let mut current = storage.tag(*tag)?.ok_or(EditError::Missing(*tag))?;
                current.name = to.clone();
                storage.put_tag(current)?;
            }
            Edit::TagObject { object, tag } => {
                if storage.tag(*tag)?.is_none() {
                    return Err(EditError::Missing(*tag));
                }
                let target = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                if !matches!(target.kind, ObjectKind::Space | ObjectKind::Image { .. }) {
                    return Err(EditError::Invalid(
                        "only spaces and images can be tagged".into(),
                    ));
                }
                if storage.has_tag_link(*tag, *object)? {
                    return Err(EditError::Invalid("it already has that tag".into()));
                }
                storage.add_tag_link(TagLink {
                    tag: *tag,
                    object: *object,
                })?;
            }
            Edit::UntagObject { object, tag } => {
                if !storage.has_tag_link(*tag, *object)? {
                    return Err(EditError::Invalid("it does not have that tag".into()));
                }
                storage.remove_tag_link(TagLink {
                    tag: *tag,
                    object: *object,
                })?;
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rect(x: f64) -> Rect {
        Rect {
            x,
            y: 0.0,
            width: 10.0,
            height: 10.0,
        }
    }

    #[test]
    fn inverse_of_inverse_is_the_original() {
        let object = Object::new(2, ObjectKind::Space, "A");
        let placement = Placement {
            id: 3,
            space: 1,
            object: 2,
            rect: rect(0.0),
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
        };
        let edits = vec![
            Edit::AddObject {
                object: object.clone(),
            },
            Edit::RemoveObject { object },
            Edit::AddPlacement {
                placement: placement.clone(),
    },
            Edit::RemovePlacement { placement },
            Edit::SetTitle {
                object: 2,
                from: "A".into(),
                to: "B".into(),
            },
            Edit::SetBackground {
                object: 2,
                from: None,
                to: Some("#112233".into()),
            },
            Edit::SetBorder {
                object: 2,
                from: Some("#112233".into()),
                to: None,
            },
            Edit::SetRect {
                placement: 3,
                from: rect(0.0),
                to: rect(5.0),
            },
            Edit::SetGroup {
                placement: 3,
                from: None,
                to: Some(9),
            },
            Edit::SetSpace {
                placement: 3,
                from: 1,
                to: 4,
            },
            Edit::SetHideInTree {
                object: 2,
                from: false,
                to: true,
            },
            Edit::SetThumbnail {
                object: 2,
                from: ThumbSetting {
                    mode: "auto".into(),
                    items: vec![],
                },
                to: ThumbSetting {
                    mode: "images".into(),
                    items: vec!["a".into(), "b".into()],
                },
            },
        ];
        for edit in edits {
            assert_eq!(edit.inverse().inverse(), edit);
        }
    }
}
