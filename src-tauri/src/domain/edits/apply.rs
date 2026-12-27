use super::*;

/// Sets or clears one of a space's colors. Only spaces have colors.
pub(crate) fn set_space_color<S: Storage>(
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
            Edit::SetGrid { object, from, to } => Edit::SetGrid {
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
            Edit::SetAsset { object, from, to } => Edit::SetAsset {
                object: *object,
                from: to.clone(),
                to: from.clone(),
            },
            Edit::SetProject { object, from, to } => Edit::SetProject {
                object: *object,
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
            Edit::SetGrid { object, to, .. } => {
                set_space_color(storage, *object, to, |o, color| o.grid = color)?;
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
                if !matches!(
                    current.kind,
                    ObjectKind::Text
                        | ObjectKind::Drawing
                        | ObjectKind::Shape
                        | ObjectKind::Comment
                        | ObjectKind::Document { .. }
                ) {
                    return Err(EditError::Invalid(
                        "only text, drawings, shapes, comments and documents hold data".into(),
                    ));
                }
                current.data = to.clone();
                storage.put_object(current)?;
            }
            Edit::SetPile { placement, to, .. } => {
                if to.is_some_and(|pile| !pile.dx.is_finite() || !pile.dy.is_finite()) {
                    return Err(EditError::Invalid(
                        "the stack offset is not a number".into(),
                    ));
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
            Edit::SetAsset { object, to, .. } => {
                let mut current = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                if !matches!(current.kind, ObjectKind::Image { .. }) {
                    return Err(EditError::Invalid("only an image has a picture".into()));
                }
                current.kind = ObjectKind::Image {
                    asset_id: to.clone(),
                };
                storage.put_object(current)?;
            }
            Edit::SetProject { object, to, .. } => {
                let mut current = storage
                    .object(*object)?
                    .ok_or(EditError::Missing(*object))?;
                if !matches!(current.kind, ObjectKind::Space) {
                    return Err(EditError::NotASpace(*object));
                }
                if *to && !storage.placements_of(*object)?.is_empty() {
                    return Err(EditError::InUse(*object));
                }
                current.project = *to;
                storage.put_object(current)?;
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
                if !matches!(
                    target.kind,
                    ObjectKind::Space | ObjectKind::Image { .. } | ObjectKind::Document { .. }
                ) {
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
