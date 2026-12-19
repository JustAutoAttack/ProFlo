use super::{Edit, EditError};
use crate::model::{
    Asset, Crop, Id, NewKind, NewNode, Object, ObjectKind, Pile, Placement, PlacementMove,
    PlacementRect, ROOT_ID, Rect, Tag, TagLink, is_valid_color, normalize_color,
};
use std::collections::{HashMap, HashSet};

use crate::storage::Storage;
use serde::Serialize;

/// Ids live in SQLite as signed 64-bit integers, so anything above this cannot be stored.
const MAX_ID: Id = i64::MAX as Id;

/// The longest a tag's name can be, in characters.
const MAX_TAG_NAME: usize = 64;

#[derive(Debug, Clone)]
struct Transaction {
    label: String,
    edits: Vec<Edit>,
}

/// What an action changed, for the interface to replay, plus whether undo and redo are available.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Applied {
    pub label: String,
    pub edits: Vec<Edit>,
    pub can_undo: bool,
    pub can_redo: bool,
}

/// The whole library, sent once when the interface starts or needs to resync.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub objects: Vec<Object>,
    pub placements: Vec<Placement>,
    pub tags: Vec<Tag>,
    pub tag_links: Vec<TagLink>,
    pub can_undo: bool,
    pub can_redo: bool,
}

/// The one place edits happen. Validates, applies, and remembers how to reverse each action.
pub struct Library<S: Storage> {
    storage: S,
    undo: Vec<Transaction>,
    redo: Vec<Transaction>,
}

/// Applies all edits, or none, as one storage transaction. If one fails, the ones already
/// applied are reversed (which is what protects backends without real transactions) and the
/// transaction is dropped.
fn apply_all<S: Storage>(storage: &mut S, edits: &[Edit]) -> Result<(), EditError> {
    storage.begin()?;
    for (i, edit) in edits.iter().enumerate() {
        if let Err(error) = edit.apply(storage) {
            for done in edits[..i].iter().rev() {
                let _ = done.inverse().apply(storage);
            }
            let _ = storage.rollback();
            return Err(error);
        }
    }
    // The revision counts this change, inside the same transaction, so a backup can tell
    // whether anything changed since it was made
    let finished = storage.bump_revision().and_then(|()| storage.commit());
    if let Err(error) = finished {
        let _ = storage.rollback();
        return Err(error.into());
    }
    Ok(())
}

/// Placements grouped by the space they sit in.
fn index_by_space(all: &[Placement]) -> HashMap<Id, Vec<&Placement>> {
    let mut by_space: HashMap<Id, Vec<&Placement>> = HashMap::new();
    for placement in all {
        by_space.entry(placement.space).or_default().push(placement);
    }
    by_space
}

/// Every object reachable from `roots` by walking into spaces, as if the placements in
/// `skip` did not exist. Loops are fine: each object is visited once.
fn reach(
    by_space: &HashMap<Id, Vec<&Placement>>,
    roots: impl IntoIterator<Item = Id>,
    skip: &HashSet<Id>,
) -> HashSet<Id> {
    let mut seen = HashSet::new();
    let mut stack: Vec<Id> = roots.into_iter().collect();
    while let Some(object) = stack.pop() {
        if !seen.insert(object) {
            continue;
        }
        for placement in by_space.get(&object).into_iter().flatten() {
            if !skip.contains(&placement.id) {
                stack.push(placement.object);
            }
        }
    }
    seen
}

/// Checks a whole library, such as one read from a backup, against the rules the edits keep.
/// Changes nothing.
pub fn validate_library(objects: &[Object], placements: &[Placement]) -> Result<(), EditError> {
    let mut is_space: HashMap<Id, bool> = HashMap::with_capacity(objects.len());
    for object in objects {
        if object.id > MAX_ID {
            return Err(EditError::Invalid(format!("id {} is too large", object.id)));
        }
        for color in [&object.background, &object.border].into_iter().flatten() {
            if !is_valid_color(color) {
                return Err(EditError::InvalidColor(color.clone()));
            }
        }
        let space = matches!(object.kind, ObjectKind::Space);
        if is_space.insert(object.id, space).is_some() {
            return Err(EditError::Exists(object.id));
        }
    }
    if is_space.get(&ROOT_ID) != Some(&true) {
        return Err(EditError::Invalid("the global space is missing".into()));
    }

    let mut seen = HashSet::with_capacity(placements.len());
    for placement in placements {
        if placement.id > MAX_ID || placement.group.is_some_and(|group| group > MAX_ID) {
            return Err(EditError::Invalid(format!(
                "id {} is too large",
                placement.id
            )));
        }
        if !seen.insert(placement.id) {
            return Err(EditError::Exists(placement.id));
        }
        if !placement.rect.is_valid() {
            return Err(EditError::InvalidRect);
        }
        if !placement.rotation.is_finite() {
            return Err(EditError::Invalid("a rotation is not a number".into()));
        }
        if placement.crop.is_some_and(|crop| !crop.is_valid()) {
            return Err(EditError::Invalid("a crop is not valid".into()));
        }
        if placement.pile.is_some_and(|pile| {
            !pile.dx.is_finite()
                || !pile.dy.is_finite()
                || pile.group.is_some_and(|group| group > MAX_ID)
        }) {
            return Err(EditError::Invalid("a stack is not valid".into()));
        }
        match is_space.get(&placement.space) {
            None => return Err(EditError::Missing(placement.space)),
            Some(false) => return Err(EditError::NotASpace(placement.space)),
            Some(true) => {}
        }
        if placement.object == ROOT_ID {
            return Err(EditError::Invalid(
                "the global space cannot be placed inside another space".into(),
            ));
        }
        if !is_space.contains_key(&placement.object) {
            return Err(EditError::Missing(placement.object));
        }
    }
    Ok(())
}

/// The text a text object's data holds, or nothing if it cannot be read.
fn text_of(data: &str) -> String {
    serde_json::from_str::<serde_json::Value>(data)
        .ok()
        .and_then(|value| value.get("text")?.as_str().map(str::to_string))
        .unwrap_or_default()
}

/// Reads a color the interface sent into the stored "#rrggbb" form. None clears it.
fn normalized(color: Option<&str>) -> Result<Option<String>, EditError> {
    match color {
        None => Ok(None),
        Some(text) => normalize_color(text)
            .map(Some)
            .ok_or_else(|| EditError::InvalidColor(text.to_string())),
    }
}

impl<S: Storage> Library<S> {
    pub fn new(mut storage: S) -> Result<Self, EditError> {
        if storage.object(ROOT_ID)?.is_none() {
            storage.put_object(Object::new(ROOT_ID, ObjectKind::Space, "Home"))?;
        }
        Ok(Self {
            storage,
            undo: Vec::new(),
            redo: Vec::new(),
        })
    }

    #[cfg(test)]
    pub fn storage(&self) -> &S {
        &self.storage
    }

    pub fn add_asset(&mut self, asset: &Asset) -> Result<(), EditError> {
        Ok(self.storage.put_asset(asset)?)
    }

    pub fn assets(&self) -> Result<Vec<Asset>, EditError> {
        Ok(self.storage.all_assets()?)
    }

    pub fn snapshot(&self) -> Result<Snapshot, EditError> {
        Ok(Snapshot {
            objects: self.storage.all_objects()?,
            placements: self.storage.all_placements()?,
            tags: self.storage.all_tags()?,
            tag_links: self.storage.all_tag_links()?,
            can_undo: self.can_undo(),
            can_redo: self.can_redo(),
        })
    }

    pub fn can_undo(&self) -> bool {
        !self.undo.is_empty()
    }

    pub fn can_redo(&self) -> bool {
        !self.redo.is_empty()
    }

    /// A stored piece of app state, such as where the person left off. Not an edit,
    /// so it is never undone and never touches history.
    pub fn setting(&self, key: &str) -> Result<Option<String>, EditError> {
        Ok(self.storage.setting(key)?)
    }

    pub fn put_setting(&mut self, key: &str, value: &str) -> Result<(), EditError> {
        Ok(self.storage.put_setting(key, value)?)
    }

    pub fn settings_with_prefix(&self, prefix: &str) -> Result<Vec<(String, String)>, EditError> {
        Ok(self.storage.settings_with_prefix(prefix)?)
    }

    /// Goes up with every saved change. Not an edit, and not part of history.
    pub fn revision(&self) -> Result<u64, EditError> {
        Ok(self.storage.revision()?)
    }

    fn applied(&self, label: String, edits: Vec<Edit>) -> Applied {
        Applied {
            label,
            edits,
            can_undo: self.can_undo(),
            can_redo: self.can_redo(),
        }
    }

    /// Applies one action as a single undo step. An action with no edits changes nothing
    /// and leaves history alone.
    pub fn commit(
        &mut self,
        label: impl Into<String>,
        edits: Vec<Edit>,
    ) -> Result<Applied, EditError> {
        let label = label.into();
        if edits.is_empty() {
            return Ok(self.applied(label, edits));
        }
        apply_all(&mut self.storage, &edits)?;
        self.undo.push(Transaction {
            label: label.clone(),
            edits: edits.clone(),
        });
        self.redo.clear();
        Ok(self.applied(label, edits))
    }

    pub fn undo(&mut self) -> Result<Option<Applied>, EditError> {
        let Some(transaction) = self.undo.pop() else {
            return Ok(None);
        };
        let inverse: Vec<Edit> = transaction.edits.iter().rev().map(Edit::inverse).collect();
        if let Err(error) = apply_all(&mut self.storage, &inverse) {
            self.undo.push(transaction);
            return Err(error);
        }
        let label = transaction.label.clone();
        self.redo.push(transaction);
        Ok(Some(self.applied(label, inverse)))
    }

    pub fn redo(&mut self) -> Result<Option<Applied>, EditError> {
        let Some(transaction) = self.redo.pop() else {
            return Ok(None);
        };
        if let Err(error) = apply_all(&mut self.storage, &transaction.edits) {
            self.redo.push(transaction);
            return Err(error);
        }
        let label = transaction.label.clone();
        let edits = transaction.edits.clone();
        self.undo.push(transaction);
        Ok(Some(self.applied(label, edits)))
    }

    pub fn create_space(
        &mut self,
        parent: Id,
        title: &str,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        self.create(parent, title, ObjectKind::Space, rect)
    }

    pub fn create_image(
        &mut self,
        parent: Id,
        title: &str,
        asset_id: &str,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        let kind = ObjectKind::Image {
            asset_id: asset_id.to_string(),
        };
        self.create(parent, title, kind, rect)
    }

    /// Creates a text or drawing object, with its content, in a space.
    pub fn create_content(
        &mut self,
        parent: Id,
        kind: ObjectKind,
        title: &str,
        data: String,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        if !matches!(kind, ObjectKind::Text | ObjectKind::Drawing) {
            return Err(EditError::Invalid(
                "only text and drawings are created this way".into(),
            ));
        }
        self.ensure_target(parent)?;
        let mut object = Object::new(self.storage.next_id()?, kind, title);
        object.data = Some(data);
        let placement = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: object.id,
            rect,
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
            };
        self.commit(
            format!("Create {title}"),
            vec![Edit::AddObject { object }, Edit::AddPlacement { placement }],
        )
    }

    /// Replaces a text's or drawing's content and style. A text takes its first line as its title
    /// whenever the words change. One undo step.
    pub fn set_data(&mut self, object: Id, data: String) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if !matches!(current.kind, ObjectKind::Text | ObjectKind::Drawing) {
            return Err(EditError::Invalid("only text and drawings hold data".into()));
        }
        if current.data.as_deref() == Some(data.as_str()) {
            return self.commit("Edit", Vec::new());
        }
        let mut edits = vec![Edit::SetData {
            object,
            from: current.data.clone(),
            to: Some(data.clone()),
        }];
        if matches!(current.kind, ObjectKind::Text) {
            let old = current.data.as_deref().map(text_of).unwrap_or_default();
            let new = text_of(&data);
            if old != new {
                let line: String = new
                    .lines()
                    .next()
                    .unwrap_or("")
                    .trim()
                    .chars()
                    .take(40)
                    .collect();
                let title = if line.is_empty() { "Text".to_string() } else { line };
                if title != current.title {
                    edits.push(Edit::SetTitle {
                        object,
                        from: current.title.clone(),
                        to: title,
                    });
                }
            }
        }
        self.commit("Edit", edits)
    }

    fn create(
        &mut self,
        parent: Id,
        title: &str,
        kind: ObjectKind,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        let object = Object::new(self.storage.next_id()?, kind, title);
        let placement = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: object.id,
            rect,
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
            };
        self.commit(
            format!("Create {title}"),
            vec![Edit::AddObject { object }, Edit::AddPlacement { placement }],
        )
    }

    /// The edits that give one object a new title. Empty when the title is already that.
    /// A text object's words live in its data, so renaming it also updates the drawn words,
    /// which keeps the canvas label and the title in step.
    fn title_edits(&self, object: Id, title: &str) -> Result<Vec<Edit>, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if current.title == title {
            return Ok(Vec::new());
        }
        let mut edits = vec![Edit::SetTitle {
            object,
            from: current.title,
            to: title.to_string(),
        }];
        if matches!(current.kind, ObjectKind::Text)
            && let Some(old_data) = current.data.as_deref()
            && let Ok(mut value) = serde_json::from_str::<serde_json::Value>(old_data)
            && let Some(map) = value.as_object_mut()
        {
            map.insert(
                "text".to_string(),
                serde_json::Value::String(title.to_string()),
            );
            let new_data = value.to_string();
            if new_data != old_data {
                edits.push(Edit::SetData {
                    object,
                    from: Some(old_data.to_string()),
                    to: Some(new_data),
                });
            }
        }
        Ok(edits)
    }

    pub fn rename(&mut self, object: Id, title: &str) -> Result<Applied, EditError> {
        let edits = self.title_edits(object, title)?;
        self.commit("Rename", edits)
    }

    /// Renames several objects as one undo step. An object listed twice is renamed once, to
    /// its first title. Objects that already have the title are left alone. If any object
    /// does not exist, nothing is renamed.
    pub fn rename_many(&mut self, renames: &[(Id, String)]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        let mut seen = HashSet::new();
        for (object, title) in renames {
            if !seen.insert(*object) {
                continue;
            }
            edits.extend(self.title_edits(*object, title)?);
        }
        let label = if seen.len() == 1 {
            "Rename".to_string()
        } else {
            format!("Rename {} items", seen.len())
        };
        self.commit(label, edits)
    }

    /// Sets a space's canvas color, or clears it with None. Setting what is already there
    /// is not an undo step.
    pub fn set_background(
        &mut self,
        object: Id,
        color: Option<&str>,
    ) -> Result<Applied, EditError> {
        let to = normalized(color)?;
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let edits = if current.background == to {
            Vec::new()
        } else {
            vec![Edit::SetBackground {
                object,
                from: current.background,
                to,
            }]
        };
        self.commit("Change background", edits)
    }

    /// Sets a space's border color, or clears it with None.
    pub fn set_border(&mut self, object: Id, color: Option<&str>) -> Result<Applied, EditError> {
        let to = normalized(color)?;
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let edits = if current.border == to {
            Vec::new()
        } else {
            vec![Edit::SetBorder {
                object,
                from: current.border,
                to,
            }]
        };
        self.commit("Change border", edits)
    }

    /// Sets or clears the picture shown for a space from outside.
    pub fn set_cover(&mut self, object: Id, to: Option<String>) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let edits = if current.cover == to {
            Vec::new()
        } else {
            vec![Edit::SetCover {
                object,
                from: current.cover,
                to,
            }]
        };
        self.commit("Change thumbnail", edits)
    }

    /// Leaves a space's contents out of the tree, or puts them back. One undo step.
    pub fn set_hide_in_tree(&mut self, object: Id, to: bool) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if !matches!(current.kind, ObjectKind::Space) {
            return Err(EditError::NotASpace(object));
        }
        let edits = if current.hide_in_tree == to {
            Vec::new()
        } else {
            vec![Edit::SetHideInTree {
                object,
                from: current.hide_in_tree,
                to,
            }]
        };
        self.commit(
            if to {
                "Hide contents in tree"
            } else {
                "Show contents in tree"
            },
            edits,
        )
    }

    /// Changes how a space's thumbnail is made. One undo step.
    pub fn set_thumbnail(
        &mut self,
        object: Id,
        to: crate::model::ThumbSetting,
    ) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if !matches!(current.kind, ObjectKind::Space) {
            return Err(EditError::NotASpace(object));
        }
        if !to.is_valid() {
            return Err(EditError::Invalid(
                "that thumbnail behavior is not known".into(),
            ));
        }
        let from = crate::model::ThumbSetting {
            mode: current.thumb_mode.clone(),
            items: current.thumb_items.clone(),
        };
        let edits = if from == to {
            Vec::new()
        } else {
            vec![Edit::SetThumbnail { object, from, to }]
        };
        self.commit("Change thumbnail layout", edits)
    }

    /// Moves and resizes are both a new rect. Called once, when the drag ends.
    pub fn set_rect(&mut self, placement: Id, rect: Rect) -> Result<Applied, EditError> {
        let current = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let edits = if current.rect == rect {
            Vec::new()
        } else {
            vec![Edit::SetRect {
                placement,
                from: current.rect,
                to: rect,
            }]
        };
        self.commit("Move or resize", edits)
    }

    /// Moves or resizes several placements as one undo step.
    pub fn set_rects(&mut self, changes: &[PlacementRect]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        for change in changes {
            let current = self
                .storage
                .placement(change.placement)?
                .ok_or(EditError::Missing(change.placement))?;
            if current.rect != change.rect {
                edits.push(Edit::SetRect {
                    placement: change.placement,
                    from: current.rect,
                    to: change.rect,
                });
            }
        }
        self.commit("Move or resize", edits)
    }

    /// Adds the objects and placements for `node` and everything under it, parents first,
    /// so every placement's space exists by the time it is applied.
    fn plan_node(
        &mut self,
        parent: Id,
        node: &NewNode,
        edits: &mut Vec<Edit>,
    ) -> Result<(), EditError> {
        let kind = match &node.kind {
            NewKind::Space { .. } => ObjectKind::Space,
            NewKind::Image { asset_id } => ObjectKind::Image {
                asset_id: asset_id.clone(),
            },
        };
        let object = Object::new(self.storage.next_id()?, kind, node.title.clone());
        let placement = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: object.id,
            rect: node.rect,
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
            };
        let object_id = object.id;
        edits.push(Edit::AddObject { object });
        edits.push(Edit::AddPlacement { placement });
        if let NewKind::Space { children } = &node.kind {
            for child in children {
                self.plan_node(object_id, child, edits)?;
            }
        }
        Ok(())
    }

    /// Adds an Untag edit for every tag on `object`, so that removing it leaves nothing
    /// dangling and undo can put the tags back.
    fn untag_all(&self, object: Id, edits: &mut Vec<Edit>) -> Result<(), EditError> {
        for tag in self.storage.tags_of(object)? {
            edits.push(Edit::UntagObject { object, tag });
        }
        Ok(())
    }

    /// A tag name as it is stored: trimmed, not empty, not absurdly long.
    fn clean_tag_name(name: &str) -> Result<String, EditError> {
        let name = name.trim();
        if name.is_empty() {
            return Err(EditError::Invalid("a tag needs a name".into()));
        }
        if name.chars().count() > MAX_TAG_NAME {
            return Err(EditError::Invalid(format!(
                "a tag name can be at most {MAX_TAG_NAME} characters"
            )));
        }
        Ok(name.to_string())
    }

    /// The top-level global tag with this name, ignoring case.
    fn find_tag(&self, name: &str) -> Result<Option<Tag>, EditError> {
        let wanted = name.to_lowercase();
        Ok(self.storage.all_tags()?.into_iter().find(|tag| {
            tag.parent.is_none() && tag.project.is_none() && tag.name.to_lowercase() == wanted
        }))
    }

    /// Creates a tag that is not on anything yet. One undo step.
    pub fn create_tag(&mut self, name: &str) -> Result<Applied, EditError> {
        let name = Self::clean_tag_name(name)?;
        if self.find_tag(&name)?.is_some() {
            return Err(EditError::Invalid(format!(
                "there is already a tag called \"{name}\""
            )));
        }
        let tag = Tag {
            id: self.storage.next_id()?,
            name: name.clone(),
            parent: None,
            project: None,
        };
        self.commit(
            format!("Create tag \"{name}\""),
            vec![Edit::AddTag { tag }],
        )
    }

    /// Renames a tag. Everything that has it shows the new name, because they only hold its id.
    pub fn rename_tag(&mut self, tag: Id, name: &str) -> Result<Applied, EditError> {
        let current = self.storage.tag(tag)?.ok_or(EditError::Missing(tag))?;
        let name = Self::clean_tag_name(name)?;
        if current.name == name {
            return self.commit("Rename tag", Vec::new());
        }
        if let Some(other) = self.find_tag(&name)?
            && other.id != tag
        {
            return Err(EditError::Invalid(format!(
                "there is already a tag called \"{name}\""
            )));
        }
        let label = format!("Rename tag \"{}\" to \"{}\"", current.name, name);
        self.commit(
            label,
            vec![Edit::SetTagName {
                tag,
                from: current.name,
                to: name,
            }],
        )
    }

    /// Deletes a tag and takes it off everything that had it, as one undo step.
    pub fn delete_tag(&mut self, tag: Id) -> Result<Applied, EditError> {
        let current = self.storage.tag(tag)?.ok_or(EditError::Missing(tag))?;
        let mut objects = self.storage.objects_tagged(tag)?;
        objects.sort_unstable();
        let mut edits: Vec<Edit> = objects
            .into_iter()
            .map(|object| Edit::UntagObject { object, tag })
            .collect();
        let label = format!("Delete tag \"{}\"", current.name);
        edits.push(Edit::RemoveTag { tag: current });
        self.commit(label, edits)
    }

    /// Puts the tag with this name on the objects, creating the tag if there is none yet.
    /// Objects that already have it are skipped. One undo step.
    pub fn tag_objects(&mut self, name: &str, objects: &[Id]) -> Result<Applied, EditError> {
        let name = Self::clean_tag_name(name)?;
        let mut edits = Vec::new();
        let (tag, shown) = match self.find_tag(&name)? {
            Some(existing) => (existing.id, existing.name),
            None => {
                let id = self.storage.next_id()?;
                edits.push(Edit::AddTag {
                    tag: Tag {
                        id,
                        name: name.clone(),
                        parent: None,
                        project: None,
                    },
                });
                (id, name)
            }
        };
        let mut seen = HashSet::new();
        for &object in objects {
            if !seen.insert(object) || self.storage.has_tag_link(tag, object)? {
                continue;
            }
            edits.push(Edit::TagObject { object, tag });
        }
        self.commit(format!("Add tag \"{shown}\""), edits)
    }

    /// Takes a tag off the objects. The tag itself stays. One undo step.
    pub fn untag_objects(&mut self, tag: Id, objects: &[Id]) -> Result<Applied, EditError> {
        let current = self.storage.tag(tag)?.ok_or(EditError::Missing(tag))?;
        let mut edits = Vec::new();
        let mut seen = HashSet::new();
        for &object in objects {
            if seen.insert(object) && self.storage.has_tag_link(tag, object)? {
                edits.push(Edit::UntagObject { object, tag });
            }
        }
        self.commit(format!("Remove tag \"{}\"", current.name), edits)
    }

    /// Creates a project: a space that is the root of its own world, with nothing in it.
    /// It is never placed in another space.
    pub fn create_project(&mut self, title: &str) -> Result<Applied, EditError> {
        let mut object = Object::new(self.storage.next_id()?, ObjectKind::Space, title);
        object.project = true;
        self.commit(format!("Create {title}"), vec![Edit::AddObject { object }])
    }

    /// Deletes a project and everything in it for good, including anything of its that sits in
    /// the Trash. Not an undo step: history is cleared, because it may refer to what is gone.
    pub fn delete_project(&mut self, project: Id) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(project)?
            .ok_or(EditError::Missing(project))?;
        if !current.project {
            return Err(EditError::Invalid(
                "only a project can be deleted this way".into(),
            ));
        }
        let trash = self.trash_id()?;
        let all = self.storage.all_placements()?;
        let by_space = index_by_space(&all);
        let none = HashSet::new();
        let inside = reach(&by_space, [project], &none);
        let mut roots = vec![project];
        if let Some(trash) = trash {
            roots.extend(
                all.iter()
                    .filter(|p| {
                        p.space == trash && p.group.is_some_and(|origin| inside.contains(&origin))
                    })
                    .map(|p| p.object),
            );
        }
        let purged = reach(&by_space, roots, &none);

        // Placements first, so every object is empty by the time it is removed
        let mut edits = Vec::new();
        for placement in &all {
            if purged.contains(&placement.space) || purged.contains(&placement.object) {
                edits.push(Edit::RemovePlacement {
                    placement: placement.clone(),
                });
            }
        }
        let mut ids: Vec<Id> = purged.into_iter().collect();
        ids.sort_unstable();
        for id in ids {
            if let Some(object) = self.storage.object(id)? {
                self.untag_all(id, &mut edits)?;
                edits.push(Edit::RemoveObject { object });
            }
        }
        apply_all(&mut self.storage, &edits)?;
        self.undo.clear();
        self.redo.clear();
        Ok(self.applied("Delete project".to_string(), edits))
    }

    /// Where reachability starts: the global space and every project.
    fn live_roots(&self) -> Result<Vec<Id>, EditError> {
        let mut roots = vec![ROOT_ID];
        roots.extend(
            self.storage
                .all_objects()?
                .into_iter()
                .filter(|object| object.project)
                .map(|object| object.id),
        );
        Ok(roots)
    }

    /// The hidden space that holds deleted items, if anything has been deleted yet.
    fn trash_id(&self) -> Result<Option<Id>, EditError> {
        Ok(self
            .storage
            .all_objects()?
            .into_iter()
            .find(|object| object.trash)
            .map(|object| object.id))
    }

    /// A space that things may be placed in: it exists, is a space, and is not the Trash.
    fn ensure_target(&self, space: Id) -> Result<(), EditError> {
        match self.storage.object(space)? {
            None => Err(EditError::Missing(space)),
            Some(object) if !matches!(object.kind, ObjectKind::Space) => {
                Err(EditError::NotASpace(space))
            }
            Some(object) if object.trash => Err(EditError::Invalid(
                "nothing can be placed in the Trash directly: delete it instead".into(),
            )),
            Some(_) => Ok(()),
        }
    }

    /// Deletes one placement. See `delete_placements`.
    pub fn delete_placement(&mut self, placement: Id) -> Result<Applied, EditError> {
        self.delete_placements(&[placement])
    }

    /// Deletes placements as one undo step. A placement is simply removed while its object can
    /// still be reached from the global space some other way. When it cannot, the placement
    /// moves into the Trash, ungrouped, and the object keeps everything inside it.
    pub fn delete_placements(&mut self, placements: &[Id]) -> Result<Applied, EditError> {
        let mut removed: Vec<Placement> = Vec::new();
        let mut seen = HashSet::new();
        for &id in placements {
            if seen.insert(id) {
                removed.push(self.storage.placement(id)?.ok_or(EditError::Missing(id))?);
            }
        }
        if removed.is_empty() {
            return self.commit("Delete", Vec::new());
        }
        let mut trash = self.trash_id()?;
        if let Some(trash) = trash
            && removed.iter().any(|placement| placement.space == trash)
        {
            return Err(EditError::Invalid(
                "items in the Trash are removed from the Trash itself".into(),
            ));
        }

        let all = self.storage.all_placements()?;
        let by_space = index_by_space(&all);
        let skip: HashSet<Id> = removed.iter().map(|placement| placement.id).collect();
        let alive = reach(&by_space, self.live_roots()?, &skip);
        // One Trash entry per object, even if it is already there
        let mut held: HashSet<Id> = match trash {
            Some(trash) => all
                .iter()
                .filter(|placement| placement.space == trash)
                .map(|placement| placement.object)
                .collect(),
            None => HashSet::new(),
        };

        let mut edits: Vec<Edit> = Vec::new();
        for placement in &removed {
            if alive.contains(&placement.object) || !held.insert(placement.object) {
                edits.push(Edit::RemovePlacement {
                    placement: placement.clone(),
    });
                continue;
            }
            let trash_space = match trash {
                Some(id) => id,
                None => {
                    let mut object =
                        Object::new(self.storage.next_id()?, ObjectKind::Space, "Trash");
                    object.trash = true;
                    let id = object.id;
                    edits.insert(0, Edit::AddObject { object });
                    trash = Some(id);
                    id
                }
            };
            if placement.pile.is_some() {
                edits.push(Edit::SetPile {
                    placement: placement.id,
                    from: placement.pile,
                    to: None,
                });
            }
            // While an item sits in the Trash, `group` holds the space it was deleted from
            edits.push(Edit::SetGroup {
                placement: placement.id,
                from: placement.group,
                to: Some(placement.space),
            });
            edits.push(Edit::SetSpace {
                placement: placement.id,
                from: placement.space,
                to: trash_space,
            });
        }
        self.commit("Delete", edits)
    }

    /// Puts items from the Trash back where they were deleted from, at their old position and
    /// drawn on top. An item whose old space is gone, or can no longer be reached from the
    /// global space, goes into `space` instead, to the right of what is already there.
    /// One undo step.
    pub fn restore_from_trash(
        &mut self,
        placements: &[Id],
        space: Id,
    ) -> Result<Applied, EditError> {
        self.ensure_target(space)?;
        let trash = self.trash_id()?;
        let alive = {
            let all = self.storage.all_placements()?;
            let by_space = index_by_space(&all);
            reach(&by_space, self.live_roots()?, &HashSet::new())
        };
        let mut homed: Vec<(Placement, Id)> = Vec::new();
        let mut strays: Vec<Placement> = Vec::new();
        let mut seen = HashSet::new();
        for &id in placements {
            if !seen.insert(id) {
                continue;
            }
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            if Some(current.space) != trash {
                return Err(EditError::Invalid("that item is not in the Trash".into()));
            }
            let mut home = None;
            if let Some(origin) = current.group
                && alive.contains(&origin)
                && self.ensure_target(origin).is_ok()
                && !self.is_inside(current.object, origin)?
            {
                home = Some(origin);
            }
            match home {
                Some(origin) => homed.push((current, origin)),
                None => {
                    if self.is_inside(current.object, space)? {
                        return Err(EditError::WouldNest(current.object));
                    }
                    strays.push(current);
                }
            }
        }
        if homed.is_empty() && strays.is_empty() {
            return self.commit("Restore", Vec::new());
        }

        let mut edits = Vec::new();
        for (member, origin) in &homed {
            edits.push(Edit::SetSpace {
                placement: member.id,
                from: member.space,
                to: *origin,
            });
            edits.push(Edit::SetGroup {
                placement: member.id,
                from: member.group,
                to: None,
            });
            edits.push(Edit::SetOrder {
                placement: member.id,
                from: member.order,
                to: self.storage.next_id()? as i64,
            });
        }

        if !strays.is_empty() {
            let existing = self.storage.placements_in(space)?;
            let (origin_x, origin_y) = if existing.is_empty() {
                (0.0, 0.0)
            } else {
                let right = existing
                    .iter()
                    .map(|p| p.rect.x + p.rect.width)
                    .fold(f64::NEG_INFINITY, f64::max);
                let top = existing
                    .iter()
                    .map(|p| p.rect.y)
                    .fold(f64::INFINITY, f64::min);
                (right + 50.0, top)
            };
            let left = strays
                .iter()
                .map(|m| m.rect.x)
                .fold(f64::INFINITY, f64::min);
            let top = strays
                .iter()
                .map(|m| m.rect.y)
                .fold(f64::INFINITY, f64::min);
            for member in &strays {
                edits.push(Edit::SetSpace {
                    placement: member.id,
                    from: member.space,
                    to: space,
                });
                if member.group.is_some() {
                    edits.push(Edit::SetGroup {
                        placement: member.id,
                        from: member.group,
                        to: None,
                    });
                }
                let to = Rect {
                    x: origin_x + member.rect.x - left,
                    y: origin_y + member.rect.y - top,
                    ..member.rect
                };
                if to != member.rect {
                    edits.push(Edit::SetRect {
                        placement: member.id,
                        from: member.rect,
                        to,
                    });
                }
                edits.push(Edit::SetOrder {
                    placement: member.id,
                    from: member.order,
                    to: self.storage.next_id()? as i64,
                });
            }
        }
        self.commit("Restore", edits)
    }

    /// Removes placements for good, along with every object that can then no longer be reached
    /// from the global space or from what is left in the Trash. Permanent: clears undo history.
    fn purge(&mut self, label: &str, removed: Vec<Placement>) -> Result<Applied, EditError> {
        if removed.is_empty() {
            return self.commit(label, Vec::new());
        }
        let trash = self.trash_id()?;
        let all = self.storage.all_placements()?;
        let by_space = index_by_space(&all);
        let skip: HashSet<Id> = removed.iter().map(|placement| placement.id).collect();

        // What the removed items lead to, and what stays reachable without them
        let candidates = reach(
            &by_space,
            removed.iter().map(|placement| placement.object),
            &HashSet::new(),
        );
        let mut keep_roots = self.live_roots()?;
        keep_roots.extend(trash);
        let keep = reach(&by_space, keep_roots, &skip);
        let mut purged: Vec<Id> = candidates.difference(&keep).copied().collect();
        purged.sort_unstable();
        let purged_set: HashSet<Id> = purged.iter().copied().collect();

        // Placements first, so every object is empty by the time it is removed
        let mut edits = Vec::new();
        for placement in &all {
            if skip.contains(&placement.id)
                || purged_set.contains(&placement.space)
                || purged_set.contains(&placement.object)
            {
                edits.push(Edit::RemovePlacement {
                    placement: placement.clone(),
    });
            }
        }
        for id in purged {
            let object = self.storage.object(id)?.ok_or(EditError::Missing(id))?;
            self.untag_all(id, &mut edits)?;
            edits.push(Edit::RemoveObject { object });
        }
        // Final: there is no undo, and older steps may refer to what is gone
        apply_all(&mut self.storage, &edits)?;
        self.undo.clear();
        self.redo.clear();
        Ok(self.applied(label.to_string(), edits))
    }

    /// Forgets images that nothing uses, and returns them so their files can be removed.
    /// Does nothing while an undo or redo step could still bring one back.
    pub fn sweep_assets(&mut self) -> Result<Vec<Asset>, EditError> {
        if self.can_undo() || self.can_redo() {
            return Ok(Vec::new());
        }
        let mut used = HashSet::new();
        for object in self.storage.all_objects()? {
            if let ObjectKind::Image { asset_id } = &object.kind {
                used.insert(asset_id.clone());
            }
            if let Some(cover) = object.cover {
                used.insert(cover);
            }
            used.extend(object.thumb_items);
        }
        let unused: Vec<Asset> = self
            .storage
            .all_assets()?
            .into_iter()
            .filter(|asset| !used.contains(&asset.id))
            .collect();
        for asset in &unused {
            self.storage.remove_asset(&asset.id)?;
        }
        Ok(unused)
    }

    pub fn compact(&mut self) -> Result<(), EditError> {
        Ok(self.storage.compact()?)
    }

    /// Permanently deletes items that are in the Trash.
    pub fn delete_forever(&mut self, placements: &[Id]) -> Result<Applied, EditError> {
        let trash = self.trash_id()?;
        let mut removed = Vec::new();
        let mut seen = HashSet::new();
        for &id in placements {
            if !seen.insert(id) {
                continue;
            }
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            if Some(current.space) != trash {
                return Err(EditError::Invalid(
                    "only items in the Trash can be deleted for good".into(),
                ));
            }
            removed.push(current);
        }
        self.purge("Delete forever", removed)
    }

    /// Permanently deletes everything in the Trash.
    pub fn empty_trash(&mut self) -> Result<Applied, EditError> {
        let removed = match self.trash_id()? {
            Some(trash) => self.storage.placements_in(trash)?,
            None => Vec::new(),
        };
        self.purge("Empty Trash", removed)
    }

    /// Adds another appearance of each object, in the space and place given. The object is
    /// shared, so a change to it shows everywhere. Loops are allowed. One undo step.
    pub fn link_placements(&mut self, links: &[PlacementMove]) -> Result<Applied, EditError> {
        let trash = self.trash_id()?;
        let mut edits = Vec::new();
        for link in links {
            self.ensure_target(link.space)?;
            let source = self
                .storage
                .placement(link.placement)?
                .ok_or(EditError::Missing(link.placement))?;
            if Some(source.space) == trash {
                return Err(EditError::Invalid(
                    "restore it from the Trash before linking it".into(),
                ));
            }
            edits.push(Edit::AddPlacement {
                placement: Placement {
                    id: self.storage.next_id()?,
                    space: link.space,
                    object: source.object,
                    rect: link.rect,
                    group: None,
                    order: 0,
                    rotation: source.rotation,
                    crop: source.crop,
                    link_mode: None,
                    pile: None,
                    },
            });
        }
        self.commit("Link", edits)
    }

    /// Copies an object, and for a space everything inside it, as new objects. `memo` maps each
    /// original to its copy, so something used twice is copied once and a loop stays a loop.
    fn clone_object(
        &mut self,
        old: Id,
        memo: &mut HashMap<Id, Id>,
        edits: &mut Vec<Edit>,
    ) -> Result<Id, EditError> {
        if let Some(&copy) = memo.get(&old) {
            return Ok(copy);
        }
        let source = self.storage.object(old)?.ok_or(EditError::Missing(old))?;
        let mut object = source.clone();
        object.id = self.storage.next_id()?;
        object.trash = false;
        let id = object.id;
        memo.insert(old, id);
        edits.push(Edit::AddObject { object });
        // A copy keeps the tags of what it was copied from
        for tag in self.storage.tags_of(old)? {
            edits.push(Edit::TagObject { object: id, tag });
        }

        if matches!(source.kind, ObjectKind::Space) {
            let mut children = self.storage.placements_in(old)?;
            // Bottom first, so the copies get ids, and so stacking, in the same order
            children.sort_by_key(|child| (child.stack(), child.id));
            let mut groups: HashMap<Id, Id> = HashMap::new();
            for child in children {
                let object = self.clone_object(child.object, memo, edits)?;
                let group = match child.group {
                    None => None,
                    Some(old_group) => match groups.get(&old_group) {
                        Some(&new_group) => Some(new_group),
                        None => {
                            let new_group = self.storage.next_id()?;
                            groups.insert(old_group, new_group);
                            Some(new_group)
                        }
                    },
                };
                let pile = self.copied_pile(child.pile, &mut groups)?;
                edits.push(Edit::AddPlacement {
                    placement: Placement {
                        id: self.storage.next_id()?,
                        space: id,
                        object,
                        rect: child.rect,
                        group,
                        order: 0,
                        rotation: child.rotation,
                        crop: child.crop,
                        link_mode: None,
                        pile,
                    },
                });
            }
        }
        Ok(id)
    }

    /// A copy's stack memory, with its old group swapped for the copy's own.
    fn copied_pile(
        &mut self,
        pile: Option<Pile>,
        groups: &mut HashMap<Id, Id>,
    ) -> Result<Option<Pile>, EditError> {
        let Some(mut pile) = pile else {
            return Ok(None);
        };
        if let Some(old) = pile.group {
            let new = match groups.get(&old) {
                Some(&new) => new,
                None => {
                    let new = self.storage.next_id()?;
                    groups.insert(old, new);
                    new
                }
            };
            pile.group = Some(new);
        }
        Ok(Some(pile))
    }

    /// Makes independent copies in the places given, as one undo step. Copying a space copies
    /// everything inside it. The copies share nothing with the originals.
    pub fn copy_placements(&mut self, copies: &[PlacementMove]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        let mut memo: HashMap<Id, Id> = HashMap::new();
        let mut groups: HashMap<Id, Id> = HashMap::new();
        for copy in copies {
            self.ensure_target(copy.space)?;
            let source = self
                .storage
                .placement(copy.placement)?
                .ok_or(EditError::Missing(copy.placement))?;
            let object = self.clone_object(source.object, &mut memo, &mut edits)?;
            let group = match source.group {
                None => None,
                Some(old_group) => match groups.get(&old_group) {
                    Some(&new_group) => Some(new_group),
                    None => {
                        let new_group = self.storage.next_id()?;
                        groups.insert(old_group, new_group);
                        Some(new_group)
                    }
                },
            };
            let pile = self.copied_pile(source.pile, &mut groups)?;
            edits.push(Edit::AddPlacement {
                placement: Placement {
                    id: self.storage.next_id()?,
                    space: copy.space,
                    object,
                    rect: copy.rect,
                    group,
                    order: 0,
                    rotation: source.rotation,
                    crop: source.crop,
                    link_mode: None,
                    pile,
                },
            });
        }
        self.commit("Copy", edits)
    }

    /// Moves a space's contents into the space around it and removes the empty frame, as one
    /// undo step. The contents keep their sizes and layout, and their top-left corner goes
    /// where the frame's top-left was. They are drawn above everything else there.
    pub fn dissolve_space(&mut self, placement: Id) -> Result<Applied, EditError> {
        let frame = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let object = self
            .storage
            .object(frame.object)?
            .ok_or(EditError::Missing(frame.object))?;
        if !matches!(object.kind, ObjectKind::Space) {
            return Err(EditError::NotASpace(object.id));
        }
        if self.storage.placements_of(object.id)?.len() > 1 {
            return Err(EditError::Invalid(
                "this space appears in more than one place, so its contents cannot be moved out"
                    .into(),
            ));
        }
        let mut members = self.storage.placements_in(object.id)?;
        members.sort_by_key(|member| (member.stack(), member.id));

        let mut edits = Vec::new();
        if !members.is_empty() {
            let left = members
                .iter()
                .map(|m| m.rect.x)
                .fold(f64::INFINITY, f64::min);
            let top = members
                .iter()
                .map(|m| m.rect.y)
                .fold(f64::INFINITY, f64::min);
            let dx = frame.rect.x - left;
            let dy = frame.rect.y - top;
            for member in &members {
                if self.is_inside(member.object, frame.space)? {
                    return Err(EditError::WouldNest(member.object));
                }
                edits.push(Edit::SetSpace {
                    placement: member.id,
                    from: member.space,
                    to: frame.space,
                });
                edits.push(Edit::SetRect {
                    placement: member.id,
                    from: member.rect,
                    to: Rect {
                        x: member.rect.x + dx,
                        y: member.rect.y + dy,
                        ..member.rect
                    },
                });
                edits.push(Edit::SetOrder {
                    placement: member.id,
                    from: member.order,
                    to: self.storage.next_id()? as i64,
                });
            }
        }
        edits.push(Edit::RemovePlacement { placement: frame });
        self.untag_all(object.id, &mut edits)?;
        edits.push(Edit::RemoveObject { object });
        self.commit("Move contents out", edits)
    }

    /// The placement, if it holds an image. Only images can be rotated or cropped.
    fn image_placement(&self, id: Id) -> Result<Placement, EditError> {
        let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
        let object = self
            .storage
            .object(current.object)?
            .ok_or(EditError::Missing(current.object))?;
        if !matches!(object.kind, ObjectKind::Image { .. }) {
            return Err(EditError::Invalid(
                "only images can be cropped".into(),
            ));
        }
        Ok(current)
    }

    /// Turns an image to an angle in degrees, clockwise. One undo step.
    pub fn set_rotation(&mut self, placement: Id, degrees: f64) -> Result<Applied, EditError> {
        if !degrees.is_finite() {
            return Err(EditError::Invalid("the rotation is not a number".into()));
        }
        let current = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let to = degrees.rem_euclid(360.0);
        let edits = if current.rotation == to {
            Vec::new()
        } else {
            vec![Edit::SetRotation {
                placement,
                from: current.rotation,
                to,
            }]
        };
        self.commit("Rotate", edits)
    }

    /// Crops an image, or clears the crop with None. The picture keeps its scale and place:
    /// the rect shrinks or grows to the visible part. One undo step.
    pub fn set_crop(&mut self, placement: Id, crop: Option<Crop>) -> Result<Applied, EditError> {
        if crop.is_some_and(|crop| !crop.is_valid()) {
            return Err(EditError::Invalid("the crop is not valid".into()));
        }
        let current = self.image_placement(placement)?;
        let to = crop.filter(|crop| !crop.is_full());
        if current.crop == to {
            return self.commit("Crop", Vec::new());
        }
        let old = current.crop.unwrap_or(Crop::FULL);
        let new = to.unwrap_or(Crop::FULL);
        // The size of the whole picture, as it is drawn now
        let whole_width = current.rect.width / old.width;
        let whole_height = current.rect.height / old.height;
        let rect = Rect {
            x: current.rect.x + (new.x - old.x) * whole_width,
            y: current.rect.y + (new.y - old.y) * whole_height,
            width: new.width * whole_width,
            height: new.height * whole_height,
        };
        let mut edits = vec![Edit::SetCrop {
            placement,
            from: current.crop,
            to,
        }];
        if rect != current.rect {
            edits.push(Edit::SetRect {
                placement,
                from: current.rect,
                to: rect,
            });
        }
        self.commit("Crop", edits)
    }

    /// Binds placements of one space so they move together. Fewer than two does nothing.
    pub fn group(&mut self, placements: &[Id]) -> Result<Applied, EditError> {
        let group = self.storage.next_id()?;
        let mut edits = Vec::new();
        let mut space: Option<Id> = None;
        for &id in placements {
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            match space {
                None => space = Some(current.space),
                Some(existing) if existing != current.space => {
                    return Err(EditError::DifferentSpaces);
                }
                Some(_) => {}
            }
            edits.push(Edit::SetGroup {
                placement: id,
                from: current.group,
                to: Some(group),
            });
        }
        if edits.len() < 2 {
            edits.clear();
        }
        self.commit("Group", edits)
    }

    /// Piles placements at the positions given and groups them, remembering where each was.
    /// Members of an earlier stack keep what that stack remembered. One undo step.
    pub fn pile_up(&mut self, changes: &[PlacementRect]) -> Result<Applied, EditError> {
        if changes.len() < 2 {
            return self.commit("Stack", Vec::new());
        }
        let group = self.storage.next_id()?;
        let mut edits = Vec::new();
        let mut space: Option<Id> = None;
        for change in changes {
            let id = change.placement;
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            match space {
                None => {
                    self.ensure_target(current.space)?;
                    space = Some(current.space);
                }
                Some(existing) if existing != current.space => {
                    return Err(EditError::DifferentSpaces);
                }
                Some(_) => {}
            }
            let (x, y, before) = match current.pile {
                Some(pile) => (current.rect.x + pile.dx, current.rect.y + pile.dy, pile.group),
                None => (current.rect.x, current.rect.y, current.group),
            };
            if current.rect != change.rect {
                edits.push(Edit::SetRect {
                    placement: id,
                    from: current.rect,
                    to: change.rect,
                });
            }
            edits.push(Edit::SetGroup {
                placement: id,
                from: current.group,
                to: Some(group),
            });
            edits.push(Edit::SetPile {
                placement: id,
                from: current.pile,
                to: Some(Pile {
                    dx: x - change.rect.x,
                    dy: y - change.rect.y,
                    group: before,
                }),
            });
        }
        self.commit("Stack", edits)
    }

    /// Breaks every group that any of the placements belongs to.
    pub fn ungroup(&mut self, placements: &[Id]) -> Result<Applied, EditError> {
        let mut targets: Vec<Placement> = Vec::new();
        for &id in placements {
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            let Some(group) = current.group else { continue };
            for member in self.storage.placements_in(current.space)? {
                if member.group == Some(group) && !targets.iter().any(|t| t.id == member.id) {
                    targets.push(member);
                }
            }
        }
        let mut edits = Vec::new();
        let mut label = "Ungroup";
        for member in &targets {
            let mut group = None;
            if let Some(pile) = member.pile {
                label = "Unstack";
                group = pile.group;
                let rect = Rect {
                    x: member.rect.x + pile.dx,
                    y: member.rect.y + pile.dy,
                    ..member.rect
                };
                if rect != member.rect {
                    edits.push(Edit::SetRect {
                        placement: member.id,
                        from: member.rect,
                        to: rect,
                    });
                }
                edits.push(Edit::SetPile {
                    placement: member.id,
                    from: member.pile,
                    to: None,
                });
            }
            edits.push(Edit::SetGroup {
                placement: member.id,
                from: member.group,
                to: group,
            });
        }
        self.commit(label, edits)
    }

    /// Creates a space around the placements and moves them inside. Their positions inside
    /// the new space are unchanged. The frame is padded a little and never allowed to become
    /// a thin sliver, which is what a line of strokes would otherwise give.
    pub fn move_to_new_space(
        &mut self,
        placements: &[Id],
        title: &str,
    ) -> Result<Applied, EditError> {
        let mut members = Vec::new();
        for &id in placements {
            members.push(self.storage.placement(id)?.ok_or(EditError::Missing(id))?);
        }
        let Some(first) = members.first() else {
            return self.commit("Move to new space", Vec::new());
        };
        let parent = first.space;
        if members.iter().any(|member| member.space != parent) {
            return Err(EditError::DifferentSpaces);
        }

        let x0 = members
            .iter()
            .map(|m| m.rect.x)
            .fold(f64::INFINITY, f64::min);
        let y0 = members
            .iter()
            .map(|m| m.rect.y)
            .fold(f64::INFINITY, f64::min);
        let x1 = members
            .iter()
            .map(|m| m.rect.x + m.rect.width)
            .fold(f64::NEG_INFINITY, f64::max);
        let y1 = members
            .iter()
            .map(|m| m.rect.y + m.rect.height)
            .fold(f64::NEG_INFINITY, f64::max);

        let object = Object::new(self.storage.next_id()?, ObjectKind::Space, title);
        let space_id = object.id;
        let frame = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: space_id,
            rect: padded_frame(x0, y0, x1, y1),
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
        };
        let mut edits = vec![
            Edit::AddObject { object },
            Edit::AddPlacement { placement: frame },
        ];
        for member in &members {
            edits.push(Edit::SetSpace {
                placement: member.id,
                from: member.space,
                to: space_id,
            });
        }
        self.commit("Move to new space", edits)
    }

    /// Draws placements of one space above or below the rest, keeping their order among themselves.
    pub fn restack(&mut self, placements: &[Id], to_front: bool) -> Result<Applied, EditError> {
        let mut members = Vec::new();
        for &id in placements {
            members.push(self.storage.placement(id)?.ok_or(EditError::Missing(id))?);
        }
        let Some(space) = members.first().map(|member| member.space) else {
            return self.commit("Restack", Vec::new());
        };
        if members.iter().any(|member| member.space != space) {
            return Err(EditError::DifferentSpaces);
        }
        members.sort_by_key(|member| (member.stack(), member.id));

        let count = members.len() as i64;
        let lowest = self
            .storage
            .placements_in(space)?
            .iter()
            .map(Placement::stack)
            .min();
        let mut back = lowest.unwrap_or(0) - count;
        // 0 has its own meaning, so the block must not cross it
        if back <= 0 && back + count > 0 {
            back = -count;
        }

        let mut edits = Vec::new();
        for (i, member) in members.iter().enumerate() {
            // A fresh id is above everything, including whatever is created later
            let to = if to_front {
                self.storage.next_id()? as i64
            } else {
                back + i as i64
            };
            edits.push(Edit::SetOrder {
                placement: member.id,
                from: member.order,
                to,
            });
        }
        self.commit(
            if to_front {
                "Bring to front"
            } else {
                "Send to back"
            },
            edits,
        )
    }

    /// Replaces an image with a space of the same place and title, with the image inside.
    pub fn convert_to_space(&mut self, placement: Id) -> Result<Applied, EditError> {
        let current = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let image = self
            .storage
            .object(current.object)?
            .ok_or(EditError::Missing(current.object))?;
        if !matches!(image.kind, ObjectKind::Image { .. }) {
            return Err(EditError::Invalid("only an image can be converted".into()));
        }
        let object = Object::new(self.storage.next_id()?, ObjectKind::Space, image.title);
        let space = object.id;
        let frame = Placement {
            id: self.storage.next_id()?,
            object: space,
            order: current.stack(),
            // The frame is a space: it does not inherit the image's turn or crop
            rotation: 0.0,
            crop: None,
            link_mode: None,
            ..current.clone()
        };
        let mut edits = vec![
            Edit::AddObject { object },
            Edit::AddPlacement { placement: frame },
            Edit::SetSpace {
                placement,
                from: current.space,
                to: space,
            },
        ];
        if current.group.is_some() {
            edits.push(Edit::SetGroup {
                placement,
                from: current.group,
                to: None,
            });
        }
        if current.pile.is_some() {
            edits.push(Edit::SetPile {
                placement,
                from: current.pile,
                to: None,
            });
        }
        // The new space starts with the image's tags
        for tag in self.storage.tags_of(current.object)? {
            edits.push(Edit::TagObject { object: space, tag });
        }
        self.commit("Convert to space", edits)
    }

    /// Creates a whole nested tree under `parent` as one undo step.
    pub fn create_tree(
        &mut self,
        parent: Id,
        label: &str,
        nodes: &[NewNode],
    ) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        for node in nodes {
            self.plan_node(parent, node, &mut edits)?;
        }
        self.commit(label, edits)
    }

    /// Fills a library with a starting tree the first time it is offered, without leaving an
    /// undo step. Returns false, and changes nothing, if the library was already seeded or the
    /// global space already has contents. After the first time it never seeds again, so
    /// emptying the library on purpose does not bring the sample back.
    pub fn seed(&mut self, nodes: &[NewNode]) -> Result<bool, EditError> {
        if self.storage.seeded()? {
            return Ok(false);
        }
        if !self.storage.placements_in(ROOT_ID)?.is_empty() {
            self.storage.mark_seeded()?;
            return Ok(false);
        }
        self.create_tree(ROOT_ID, "Seed", nodes)?;
        self.storage.mark_seeded()?;
        self.undo.clear();
        self.redo.clear();
        Ok(true)
    }

    /// Replaces the whole library with the given content, for restoring a backup. Checks it
    /// first and changes nothing if it is not valid. Clears undo history, because the edits
    /// it holds no longer describe this library.
    #[cfg_attr(not(test), allow(dead_code))]
    pub fn restore(
        &mut self,
        objects: Vec<Object>,
        placements: Vec<Placement>,
    ) -> Result<Snapshot, EditError> {
        validate_library(&objects, &placements)?;
        self.storage.replace_all(objects, placements)?;
        self.undo.clear();
        self.redo.clear();
        self.snapshot()
    }

    /// Replaces the whole library like `restore`, and in the same transaction adds the image
    /// records and writes the given settings, so a restore is all or nothing.
    pub fn restore_all(
        &mut self,
        objects: Vec<Object>,
        placements: Vec<Placement>,
        tags: Vec<crate::model::Tag>,
        tag_links: Vec<crate::model::TagLink>,
        assets: Vec<Asset>,
        settings: Vec<(String, String)>,
    ) -> Result<Snapshot, EditError> {
        validate_library(&objects, &placements)?;
        self.storage
            .replace_all_with(objects, placements, tags, tag_links, assets, settings)?;
        self.undo.clear();
        self.redo.clear();
        self.snapshot()
    }

    /// Everything a project file holds: the project, all that can be reached from it, the
    /// images those use, and the tags on them. Changes nothing.
    pub fn export_project(&self, project: Id) -> Result<crate::project::ProjectData, EditError> {
        let root = self
            .storage
            .object(project)?
            .ok_or(EditError::Missing(project))?;
        if !root.project || !matches!(root.kind, ObjectKind::Space) {
            return Err(EditError::Invalid("only a project can be exported".into()));
        }
        let all = self.storage.all_placements()?;
        let by_space = index_by_space(&all);
        let none = HashSet::new();
        let inside = reach(&by_space, [project], &none);
        let trash = self.trash_id()?;

        let mut objects: Vec<Object> = self
            .storage
            .all_objects()?
            .into_iter()
            .filter(|object| inside.contains(&object.id))
            .collect();
        objects.sort_by_key(|object| object.id);
        let placements: Vec<Placement> = all
            .iter()
            .filter(|placement| inside.contains(&placement.space))
            .cloned()
            .collect();

        // Objects that also appear somewhere outside the project come along as copies
        let placed_outside: HashSet<Id> = all
            .iter()
            .filter(|placement| {
                !inside.contains(&placement.space) && Some(placement.space) != trash
            })
            .map(|placement| placement.object)
            .collect();
        let outside = objects
            .iter()
            .filter(|object| object.id != project && placed_outside.contains(&object.id))
            .count() as u64;

        let mut used: HashSet<String> = HashSet::new();
        for object in &objects {
            if let ObjectKind::Image { asset_id } = &object.kind {
                used.insert(asset_id.clone());
            }
            if let Some(cover) = &object.cover {
                used.insert(cover.clone());
            }
            used.extend(object.thumb_items.iter().cloned());
        }
        let assets: Vec<Asset> = self
            .storage
            .all_assets()?
            .into_iter()
            .filter(|asset| used.contains(&asset.id))
            .map(|mut asset| {
                // Where the file came from on this computer is nobody else's business
                asset.source_path = "imported project".to_string();
                asset
            })
            .collect();

        let tag_links: Vec<crate::model::TagLink> = self
            .storage
            .all_tag_links()?
            .into_iter()
            .filter(|link| inside.contains(&link.object))
            .collect();
        let used_tags: HashSet<Id> = tag_links.iter().map(|link| link.tag).collect();
        let tags: Vec<crate::model::Tag> = self
            .storage
            .all_tags()?
            .into_iter()
            .filter(|tag| used_tags.contains(&tag.id))
            .collect();

        Ok(crate::project::ProjectData {
            project,
            objects,
            placements,
            assets,
            tags,
            tag_links,
            outside,
        })
    }

    /// A group id that has not been used, one for each old group, so groups stay groups.
    fn fresh_group(&mut self, groups: &mut HashMap<Id, Id>, old: Id) -> Result<Id, EditError> {
        if let Some(&new) = groups.get(&old) {
            return Ok(new);
        }
        let new = self.storage.next_id()?;
        groups.insert(old, new);
        Ok(new)
    }

    /// Adds a project from a project file as a new project, as one undo step. Everything gets
    /// a new id and every reference is remapped, so it shares nothing with the library. A
    /// name already taken gets a number. Tags are matched by name and created if missing.
    /// The caller adds the file's image records first.
    pub fn import_project(
        &mut self,
        data: crate::project::ProjectData,
    ) -> Result<Applied, EditError> {
        crate::project::validate(&data)?;

        let taken: HashSet<String> = self
            .storage
            .all_objects()?
            .iter()
            .filter(|object| object.project)
            .map(|object| object.title.to_lowercase())
            .collect();
        let base = data
            .objects
            .iter()
            .find(|object| object.id == data.project)
            .map(|object| object.title.clone())
            .ok_or(EditError::Missing(data.project))?;
        let title = crate::project::free_name(&base, &taken);

        // The project first, so the interface can find it among the new objects
        let mut objects: Vec<&Object> = data.objects.iter().collect();
        objects.sort_by_key(|object| (object.id != data.project, object.id));
        let mut placements: Vec<&Placement> = data.placements.iter().collect();
        placements.sort_by_key(|placement| placement.id);

        let mut object_map: HashMap<Id, Id> = HashMap::new();
        for object in &objects {
            object_map.insert(object.id, self.storage.next_id()?);
        }
        let mut placement_map: HashMap<Id, Id> = HashMap::new();
        for placement in &placements {
            placement_map.insert(placement.id, self.storage.next_id()?);
        }

        let mut edits = Vec::new();
        for object in &objects {
            let mut new = (*object).clone();
            new.id = object_map[&object.id];
            new.trash = false;
            new.project = object.id == data.project;
            if new.project {
                new.title = title.clone();
            }
            new.thumb_items = object.thumb_items.clone();
            edits.push(Edit::AddObject { object: new });
        }

        // Tags: reuse a global tag with the same name, otherwise make one
        let existing: HashMap<String, Id> = self
            .storage
            .all_tags()?
            .into_iter()
            .filter(|tag| tag.parent.is_none() && tag.project.is_none())
            .map(|tag| (tag.name.trim().to_lowercase(), tag.id))
            .collect();
        let mut made: HashMap<String, Id> = HashMap::new();
        let mut tag_map: HashMap<Id, Id> = HashMap::new();
        let mut taken: HashSet<String> = existing.keys().cloned().collect();
        taken.extend(data.tags.iter().map(|tag| tag.name.trim().to_lowercase()));
        for tag in &data.tags {
            // A name already in use here gets its own tag, labelled with the project
            let mut renamed = tag.clone();
            if existing.contains_key(&tag.name.trim().to_lowercase()) {
                let wanted = format!("{} ({})", tag.name.trim(), title);
                renamed.name = crate::project::free_name(&wanted, &taken);
                taken.insert(renamed.name.to_lowercase());
            }
            let tag = &renamed;
            let key = tag.name.trim().to_lowercase();
            let id = if let Some(&id) = existing.get(&key) {
                id
            } else if let Some(&id) = made.get(&key) {
                id
            } else {
                let id = self.storage.next_id()?;
                made.insert(key, id);
                edits.push(Edit::AddTag {
                    tag: crate::model::Tag {
                        id,
                        name: tag.name.trim().to_string(),
                        parent: None,
                        project: None,
                    },
                });
                id
            };
            tag_map.insert(tag.id, id);
        }

        // Stacking: inside a space that has an explicit order, keep the same order by rank
        let mut spaces: HashMap<Id, Vec<&Placement>> = HashMap::new();
        for placement in &placements {
            spaces.entry(placement.space).or_default().push(placement);
        }
        let mut order_of: HashMap<Id, i64> = HashMap::new();
        for list in spaces.values_mut() {
            if list.iter().all(|placement| placement.order == 0) {
                continue;
            }
            list.sort_by_key(|placement| (placement.stack(), placement.id));
            for (rank, placement) in list.iter().enumerate() {
                order_of.insert(placement.id, rank as i64 + 1);
            }
        }

        let mut groups: HashMap<Id, Id> = HashMap::new();
        for placement in &placements {
            let group = match placement.group {
                None => None,
                Some(old) => Some(self.fresh_group(&mut groups, old)?),
            };
            let pile = match placement.pile {
                None => None,
                Some(old) => Some(crate::model::Pile {
                    dx: old.dx,
                    dy: old.dy,
                    group: match old.group {
                        None => None,
                        Some(old_group) => Some(self.fresh_group(&mut groups, old_group)?),
                    },
                }),
            };
            let (Some(&space), Some(&object)) = (
                object_map.get(&placement.space),
                object_map.get(&placement.object),
            ) else {
                return Err(EditError::Invalid("a placement points outside the file".into()));
            };
            edits.push(Edit::AddPlacement {
                placement: Placement {
                    id: placement_map[&placement.id],
                    space,
                    object,
                    rect: placement.rect,
                    group,
                    order: order_of.get(&placement.id).copied().unwrap_or(0),
                    rotation: placement.rotation,
                    crop: placement.crop,
                    link_mode: None,
                    pile,
                },
            });
        }

        let mut tagged: HashSet<(Id, Id)> = HashSet::new();
        for link in &data.tag_links {
            let (Some(&tag), Some(&object)) =
                (tag_map.get(&link.tag), object_map.get(&link.object))
            else {
                continue;
            };
            if tagged.insert((tag, object)) {
                edits.push(Edit::TagObject { object, tag });
            }
        }

        self.commit(format!("Import {title}"), edits)
    }

    fn is_inside(&self, ancestor: Id, candidate: Id) -> Result<bool, EditError> {
        let mut seen = HashSet::new();
        let mut stack = vec![ancestor];
        while let Some(space) = stack.pop() {
            if space == candidate {
                return Ok(true);
            }
            if !seen.insert(space) {
                continue;
            }
            for placement in self.storage.placements_in(space)? {
                stack.push(placement.object);
            }
        }
        Ok(false)
    }

    /// Moves placements to a position in a space, which may be a different one, as one undo step.
    pub fn move_placements(&mut self, moves: &[PlacementMove]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        for change in moves {
            let current = self
                .storage
                .placement(change.placement)?
                .ok_or(EditError::Missing(change.placement))?;
            if current.space != change.space {
                self.ensure_target(change.space)?;
                if self.is_inside(current.object, change.space)? {
                    return Err(EditError::WouldNest(current.object));
                }
                edits.push(Edit::SetSpace {
                    placement: change.placement,
                    from: current.space,
                    to: change.space,
                });
            }
            if current.rect != change.rect {
                edits.push(Edit::SetRect {
                    placement: change.placement,
                    from: current.rect,
                    to: change.rect,
                });
            }
        }
        self.commit("Move", edits)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::{MemoryStorage, SqliteStorage};

    fn rect(x: f64, y: f64, w: f64, h: f64) -> Rect {
        Rect {
            x,
            y,
            width: w,
            height: h,
        }
    }

    fn space_node(title: &str, children: Vec<NewNode>) -> NewNode {
        NewNode {
            title: title.into(),
            kind: NewKind::Space { children },
            rect: rect(0.0, 0.0, 100.0, 100.0),
        }
    }

    fn image_node(title: &str) -> NewNode {
        NewNode {
            title: title.into(),
            kind: NewKind::Image {
                asset_id: format!("{title}.jpg"),
            },
            rect: rect(0.0, 0.0, 10.0, 10.0),
        }
    }

    /// Space A holds image p and space B, which holds image q.
    fn sample_tree() -> Vec<NewNode> {
        vec![space_node(
            "A",
            vec![image_node("p"), space_node("B", vec![image_node("q")])],
        )]
    }

    /// The object and placement ids a create action made.
    fn created(applied: &Applied) -> (Id, Id) {
        match applied.edits.as_slice() {
            [Edit::AddObject { object }, Edit::AddPlacement { placement }] => {
                (object.id, placement.id)
            }
            other => panic!("unexpected edits: {other:?}"),
        }
    }

    /// The same tests, run once per storage backend. Both must behave identically.
    macro_rules! library_tests {
        ($name:ident, $storage:ty, $make:expr) => {
            mod $name {
                use super::*;

                fn library() -> Library<$storage> {
                    Library::new($make).unwrap()
                }

                #[test]
                fn starts_with_a_root_space_and_no_history() {
                    let lib = library();
                    let root = lib.storage().object(ROOT_ID).unwrap().unwrap();
                    assert_eq!(root.kind, ObjectKind::Space);
                    assert!(!lib.can_undo());
                    assert!(!lib.can_redo());
                }

                #[test]
                fn create_undo_redo_restores_the_same_ids() {
                    let mut lib = library();
                    let applied = lib
                        .create_space(ROOT_ID, "Campaign", rect(0.0, 0.0, 100.0, 80.0))
                        .unwrap();
                    let (object, placement) = created(&applied);
                    assert!(applied.can_undo && !applied.can_redo);
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);

                    let undone = lib.undo().unwrap().unwrap();
                    assert!(matches!(
                        undone.edits.as_slice(),
                        [Edit::RemovePlacement { ..
    }, Edit::RemoveObject { .. }]
                    ));
                    assert!(lib.storage().object(object).unwrap().is_none());
                    assert!(lib.storage().placement(placement).unwrap().is_none());
                    assert!(!undone.can_undo && undone.can_redo);

                    lib.redo().unwrap().unwrap();
                    let back = lib.storage().object(object).unwrap().unwrap();
                    assert_eq!(back.title, "Campaign");
                    assert!(lib.storage().placement(placement).unwrap().is_some());
                }

                #[test]
                fn undo_and_redo_with_nothing_to_do_return_none() {
                    let mut lib = library();
                    assert_eq!(lib.undo().unwrap(), None);
                    assert_eq!(lib.redo().unwrap(), None);
                }

                #[test]
                fn text_is_created_edited_retitled_and_undone() {
                    let mut lib = library();
                    let applied = lib
                        .create_content(
                            ROOT_ID,
                            ObjectKind::Text,
                            "Text",
                            r#"{"text":""}"#.into(),
                            rect(0.0, 0.0, 50.0, 20.0),
                        )
                        .unwrap();
                    let (object, _) = created(&applied);
                    lib.set_data(object, r#"{"text":"Hello\nworld"}"#.into())
                        .unwrap();
                    let stored = lib.storage().object(object).unwrap().unwrap();
                    assert_eq!(stored.title, "Hello");
                    lib.undo().unwrap();
                    let back = lib.storage().object(object).unwrap().unwrap();
                    assert_eq!(back.title, "Text");
                    assert_eq!(back.data.as_deref(), Some(r#"{"text":""}"#));
                    assert!(lib.set_data(ROOT_ID, "{}".into()).is_err());
                }

                #[test]
                fn rename_undoes_and_redoes() {
                    let mut lib = library();
                    let (object, _) = created(
                        &lib.create_space(ROOT_ID, "Old", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.rename(object, "New").unwrap();
                    assert_eq!(lib.storage().object(object).unwrap().unwrap().title, "New");
                    lib.undo().unwrap();
                    assert_eq!(lib.storage().object(object).unwrap().unwrap().title, "Old");
                    lib.redo().unwrap();
                    assert_eq!(lib.storage().object(object).unwrap().unwrap().title, "New");
                }
                
                                #[test]
                fn renaming_several_objects_undoes_in_one_step() {
                    let mut lib = library();
                    let (a, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (b, _) = created(
                        &lib.create_space(ROOT_ID, "B", rect(20.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let title = |lib: &Library<$storage>, id| {
                        lib.storage().object(id).unwrap().unwrap().title
                    };

                    lib.rename_many(&[(a, "X 1".into()), (b, "X 2".into())])
                        .unwrap();
                    assert_eq!(title(&lib, a), "X 1");
                    assert_eq!(title(&lib, b), "X 2");

                    // One undo reverts both
                    lib.undo().unwrap();
                    assert_eq!(title(&lib, a), "A");
                    assert_eq!(title(&lib, b), "B");

                    // A missing object means nothing is renamed
                    assert!(lib
                        .rename_many(&[(a, "Y".into()), (12345, "Z".into())])
                        .is_err());
                    assert_eq!(title(&lib, a), "A");
                }
                
                #[test]
                fn renaming_to_the_same_title_is_not_an_undo_step() {
                    let mut lib = library();
                    let (object, _) = created(
                        &lib.create_space(ROOT_ID, "Same", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.undo().unwrap();
                    lib.redo().unwrap();
                    let applied = lib.rename(object, "Same").unwrap();
                    assert!(applied.edits.is_empty());
                    // The create is still the latest step
                    lib.undo().unwrap();
                    assert!(lib.storage().object(object).unwrap().is_none());
                }

                #[test]
                fn colors_are_set_cleared_and_undone() {
                    let mut lib = library();
                    let (space, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let read = |lib: &Library<$storage>| {
                        let object = lib.storage().object(space).unwrap().unwrap();
                        (object.background, object.border)
                    };

                    lib.set_background(space, Some("#ABCDEF")).unwrap();
                    lib.set_border(space, Some("fff")).unwrap();
                    assert_eq!(
                        read(&lib),
                        (Some("#abcdef".to_string()), Some("#ffffff".to_string()))
                    );

                    lib.set_background(space, None).unwrap();
                    assert_eq!(read(&lib), (None, Some("#ffffff".to_string())));

                    lib.undo().unwrap();
                    assert_eq!(
                        read(&lib),
                        (Some("#abcdef".to_string()), Some("#ffffff".to_string()))
                    );
                    lib.undo().unwrap();
                    assert_eq!(read(&lib), (Some("#abcdef".to_string()), None));
                    lib.redo().unwrap();
                    assert_eq!(
                        read(&lib),
                        (Some("#abcdef".to_string()), Some("#ffffff".to_string()))
                    );
                }

                #[test]
                fn the_global_space_can_have_colors_too() {
                    let mut lib = library();
                    lib.set_background(ROOT_ID, Some("#101010")).unwrap();
                    let root = lib.storage().object(ROOT_ID).unwrap().unwrap();
                    assert_eq!(root.background.as_deref(), Some("#101010"));
                }

                #[test]
                fn setting_the_same_color_is_not_an_undo_step() {
                    let mut lib = library();
                    let (space, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.set_background(space, Some("#123456")).unwrap();
                    let again = lib.set_background(space, Some("#123456")).unwrap();
                    assert!(again.edits.is_empty());
                    let cleared = lib.set_border(space, None).unwrap();
                    assert!(cleared.edits.is_empty());
                    // The first color change is still the latest step
                    lib.undo().unwrap();
                    assert_eq!(
                        lib.storage().object(space).unwrap().unwrap().background,
                        None
                    );
                }

                #[test]
                fn bad_colors_are_rejected() {
                    let mut lib = library();
                    let (space, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let error = lib.set_background(space, Some("nope")).unwrap_err();
                    assert_eq!(error, EditError::InvalidColor("nope".into()));
                    assert!(lib.set_border(space, Some("#12")).is_err());
                    assert_eq!(
                        lib.storage().object(space).unwrap().unwrap().background,
                        None
                    );
                }

                #[test]
                fn images_cannot_have_colors() {
                    let mut lib = library();
                    let (image, _) = created(
                        &lib.create_image(ROOT_ID, "photo", "a.jpg", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let error = lib.set_background(image, Some("#112233")).unwrap_err();
                    assert_eq!(error, EditError::NotASpace(image));
                }

                #[test]
                fn a_title_change_keeps_the_colors() {
                    let mut lib = library();
                    let (space, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.set_border(space, Some("#00ff00")).unwrap();
                    lib.rename(space, "B").unwrap();
                    let object = lib.storage().object(space).unwrap().unwrap();
                    assert_eq!(object.title, "B");
                    assert_eq!(object.border.as_deref(), Some("#00ff00"));
                }

                #[test]
                fn settings_are_stored_apart_from_history() {
                    let mut lib = library();
                    assert_eq!(lib.setting("session").unwrap(), None);
                    lib.put_setting("session", "one").unwrap();
                    lib.put_setting("session", "two").unwrap();
                    assert_eq!(lib.setting("session").unwrap().as_deref(), Some("two"));
                    assert!(!lib.can_undo());
                }

                #[test]
                fn move_and_resize_undo_and_redo() {
                    let mut lib = library();
                    let (_, placement) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let moved = rect(50.0, 20.0, 30.0, 15.0);
                    lib.set_rect(placement, moved).unwrap();
                    assert_eq!(
                        lib.storage().placement(placement).unwrap().unwrap().rect,
                        moved
                    );
                    lib.undo().unwrap();
                    assert_eq!(
                        lib.storage().placement(placement).unwrap().unwrap().rect,
                        rect(0.0, 0.0, 10.0, 10.0)
                    );
                    lib.redo().unwrap();
                    assert_eq!(
                        lib.storage().placement(placement).unwrap().unwrap().rect,
                        moved
                    );
                }

                #[test]
                fn a_new_action_clears_redo() {
                    let mut lib = library();
                    let (object, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.rename(object, "B").unwrap();
                    lib.undo().unwrap();
                    assert!(lib.can_redo());
                    lib.rename(object, "C").unwrap();
                    assert!(!lib.can_redo());
                }

                #[test]
                fn a_failed_action_changes_nothing() {
                    let mut lib = library();
                    let ghost = Object::new(99, ObjectKind::Space, "Ghost");
                    let result = lib.commit(
                        "Bad",
                        vec![
                            Edit::AddObject { object: ghost },
                            Edit::SetTitle {
                                object: 12345,
                                from: "a".into(),
                                to: "b".into(),
                            },
                        ],
                    );
                    assert_eq!(result.unwrap_err(), EditError::Missing(12345));
                    assert!(lib.storage().object(99).unwrap().is_none());
                    assert!(!lib.can_undo());
                }

                #[test]
                fn only_spaces_can_hold_placements() {
                    let mut lib = library();
                    let (image, _) = created(
                        &lib.create_image(ROOT_ID, "photo", "a.jpg", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let error = lib
                        .create_space(image, "Inside", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap_err();
                    assert_eq!(error, EditError::NotASpace(image));
                }

                #[test]
                fn invalid_rects_are_rejected() {
                    let mut lib = library();
                    let error = lib
                        .create_space(ROOT_ID, "Flat", rect(0.0, 0.0, 0.0, 10.0))
                        .unwrap_err();
                    assert_eq!(error, EditError::InvalidRect);
                    assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());

                    let (_, placement) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let error = lib
                        .set_rect(placement, rect(0.0, 0.0, f64::NAN, 10.0))
                        .unwrap_err();
                    assert_eq!(error, EditError::InvalidRect);
                }

                #[test]
                fn an_object_in_use_cannot_be_removed() {
                    let mut lib = library();
                    let (object, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let stored = lib.storage().object(object).unwrap().unwrap();
                    let error = lib
                        .commit("Remove", vec![Edit::RemoveObject { object: stored }])
                        .unwrap_err();
                    assert_eq!(error, EditError::InUse(object));
                }

                #[test]
                fn nested_spaces_keep_their_contents_separate() {
                    let mut lib = library();
                    let (outer, _) = created(
                        &lib.create_space(ROOT_ID, "Outer", rect(0.0, 0.0, 100.0, 100.0))
                            .unwrap(),
                    );
                    lib.create_space(outer, "Inner", rect(5.0, 5.0, 20.0, 20.0))
                        .unwrap();
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
                    assert_eq!(lib.storage().placements_in(outer).unwrap().len(), 1);
                }

                #[test]
                fn snapshot_lists_everything() {
                    let mut lib = library();
                    lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap();
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 2);
                    assert_eq!(snapshot.placements.len(), 1);
                    assert!(snapshot.can_undo && !snapshot.can_redo);
                }

                #[test]
                fn a_tree_is_created_nested_and_undoes_in_one_step() {
                    let mut lib = library();
                    let applied = lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                    assert_eq!(applied.edits.len(), 8);

                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 5);
                    assert_eq!(snapshot.placements.len(), 4);
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);

                    let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].object;
                    assert_eq!(lib.storage().placements_in(a).unwrap().len(), 2);

                    lib.undo().unwrap();
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 1);
                    assert_eq!(snapshot.placements.len(), 0);

                    lib.redo().unwrap();
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 5);
                    assert_eq!(snapshot.placements.len(), 4);
                }

                #[test]
                fn a_bad_node_deep_in_a_tree_creates_nothing() {
                    let mut lib = library();
                    let mut bad = image_node("bad");
                    bad.rect = rect(0.0, 0.0, 0.0, 10.0);
                    let tree = vec![space_node("A", vec![image_node("ok"), bad])];
                    let error = lib.create_tree(ROOT_ID, "Sample", &tree).unwrap_err();
                    assert_eq!(error, EditError::InvalidRect);
                    assert_eq!(lib.snapshot().unwrap().objects.len(), 1);
                    assert!(!lib.can_undo());
                }

                #[test]
                fn seeding_fills_an_empty_library_without_undo_steps() {
                    let mut lib = library();
                    assert!(lib.seed(&sample_tree()).unwrap());
                    assert!(!lib.can_undo() && !lib.can_redo());
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 5);
                    assert_eq!(snapshot.placements.len(), 4);
                }

                #[test]
                fn seeding_does_nothing_when_the_library_has_contents() {
                    let mut lib = library();
                    assert!(lib.seed(&sample_tree()).unwrap());
                    assert!(!lib.seed(&sample_tree()).unwrap());
                    assert_eq!(lib.snapshot().unwrap().objects.len(), 5);
                }

                #[test]
                fn seeding_happens_only_once_even_if_the_library_is_emptied() {
                    let mut lib = library();
                    assert!(lib.seed(&sample_tree()).unwrap());
                    let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].id;
                    lib.delete_placement(a).unwrap();
                    assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());
                    assert!(!lib.seed(&sample_tree()).unwrap());
                    assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());
                }

                #[test]
                fn deleting_a_space_sends_it_to_the_trash_with_its_contents() {
                    let mut lib = library();
                    lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                    let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].clone();
                    lib.delete_placement(a.id).unwrap();
                    assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());

                    let trash = lib.trash_id().unwrap().unwrap();
                    let held = lib.storage().placements_in(trash).unwrap();
                    assert_eq!(held.len(), 1);
                    assert_eq!(held[0].object, a.object);
                    // Its contents stay inside it
                    assert_eq!(lib.storage().placements_in(a.object).unwrap().len(), 2);
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 6);
                    assert_eq!(snapshot.placements.len(), 4);

                    // One undo step, including the Trash space itself
                    lib.undo().unwrap();
                    assert_eq!(lib.trash_id().unwrap(), None);
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 5);
                    assert_eq!(snapshot.placements.len(), 4);
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
                }

                #[test]
                fn a_deleted_space_keeps_its_colors_through_the_trash_and_a_restore() {
                    let mut lib = library();
                    let (space, placement) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.set_background(space, Some("#334455")).unwrap();
                    lib.delete_placement(placement).unwrap();
                    let color = |lib: &Library<$storage>| {
                        lib.storage()
                            .object(space)
                            .unwrap()
                            .unwrap()
                            .background
                            .clone()
                    };
                    assert_eq!(color(&lib).as_deref(), Some("#334455"));
                    lib.restore_from_trash(&[placement], ROOT_ID).unwrap();
                    assert_eq!(color(&lib).as_deref(), Some("#334455"));
                    assert_eq!(
                        lib.storage().placement(placement).unwrap().unwrap().space,
                        ROOT_ID
                    );
                }

                #[test]
                fn deleting_several_placements_undoes_in_one_step() {
                    let mut lib = library();
                    lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                    lib.create_space(ROOT_ID, "Extra", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap();
                    let ids: Vec<Id> = lib
                        .storage()
                        .placements_in(ROOT_ID)
                        .unwrap()
                        .iter()
                        .map(|p| p.id)
                        .collect();
                    assert_eq!(ids.len(), 2);
                    lib.delete_placements(&ids).unwrap();
                    assert!(lib.storage().placements_in(ROOT_ID).unwrap().is_empty());
                    let trash = lib.trash_id().unwrap().unwrap();
                    assert_eq!(lib.storage().placements_in(trash).unwrap().len(), 2);

                    lib.undo().unwrap();
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 6);
                    assert_eq!(snapshot.placements.len(), 5);
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
                }

                #[test]
                fn restoring_puts_the_item_beside_what_is_there_and_undoes_in_one_step() {
                    let mut lib = library();
                    let (_, a) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                            .unwrap(),
                    );
                    let (_, b) = created(
                        &lib.create_space(ROOT_ID, "B", rect(0.0, 0.0, 50.0, 50.0))
                            .unwrap(),
                    );
                    lib.delete_placement(a).unwrap();
                    let trash = lib.trash_id().unwrap().unwrap();

                    lib.restore_from_trash(&[a], ROOT_ID).unwrap();
                    let back = lib.storage().placement(a).unwrap().unwrap();
                    assert_eq!(back.space, ROOT_ID);
                    // Back where it was deleted from
                    assert_eq!(back.rect, rect(0.0, 0.0, 100.0, 100.0));
                    assert_eq!(back.group, None);

                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placement(a).unwrap().unwrap().space, trash);

                    // Only Trash items can be restored, and nothing can be put into the Trash
                    assert!(lib.restore_from_trash(&[b], ROOT_ID).is_err());
                    let into_trash = lib.move_placements(&[PlacementMove {
                        placement: b,
                        space: trash,
                        rect: rect(0.0, 0.0, 10.0, 10.0),
                    }]);
                    assert!(into_trash.is_err());
                }

                #[test]
                fn emptying_the_trash_is_permanent_and_frees_the_images() {
                    let mut lib = library();
                    lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                    for id in ["p.jpg", "q.jpg"] {
                        lib.add_asset(&Asset {
                            id: id.into(),
                            name: id.into(),
                            file: id.into(),
                            width: 1,
                            height: 1,
                            source_path: String::new(),
                        })
                        .unwrap();
                    }
                    let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].id;
                    lib.delete_placement(a).unwrap();
                    // Still in the Trash, and undoable, so nothing is freed
                    assert!(lib.sweep_assets().unwrap().is_empty());
                    lib.empty_trash().unwrap();
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 2);
                    assert_eq!(snapshot.placements.len(), 0);
                    assert!(!lib.can_undo() && !lib.can_redo());
                    assert_eq!(lib.sweep_assets().unwrap().len(), 2);
                    assert!(lib.assets().unwrap().is_empty());
                }

                #[test]
                fn deleting_forever_keeps_what_is_still_reachable_elsewhere() {
                    let mut lib = library();
                    let (a, a_placement) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                            .unwrap(),
                    );
                    let (photo, inside) = created(
                        &lib.create_image(a, "p", "p.jpg", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.link_placements(&[PlacementMove {
                        placement: inside,
                        space: ROOT_ID,
                        rect: rect(200.0, 0.0, 10.0, 10.0),
                    }])
                    .unwrap();

                    lib.delete_placement(a_placement).unwrap();
                    lib.empty_trash().unwrap();

                    assert!(lib.storage().object(a).unwrap().is_none());
                    assert!(lib.storage().object(photo).unwrap().is_some());
                    assert_eq!(lib.storage().placements_of(photo).unwrap().len(), 1);
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
                }

                #[test]
                fn linking_adds_another_appearance_and_deleting_one_keeps_the_object() {
                    let mut lib = library();
                    let (image, first) = created(
                        &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (space, _) = created(
                        &lib.create_space(ROOT_ID, "S", rect(20.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.link_placements(&[PlacementMove {
                        placement: first,
                        space,
                        rect: rect(1.0, 1.0, 10.0, 10.0),
                    }])
                    .unwrap();
                    assert_eq!(lib.storage().placements_of(image).unwrap().len(), 2);

                    // Deleting one appearance leaves the other, and nothing goes to the Trash
                    lib.delete_placement(first).unwrap();
                    assert_eq!(lib.storage().placements_of(image).unwrap().len(), 1);
                    assert_eq!(lib.trash_id().unwrap(), None);

                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placements_of(image).unwrap().len(), 2);
                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placements_of(image).unwrap().len(), 1);
                }

                #[test]
                fn copying_a_space_makes_an_independent_deep_copy_in_one_undo_step() {
                    let mut lib = library();
                    lib.create_tree(ROOT_ID, "Sample", &sample_tree()).unwrap();
                    let a = lib.storage().placements_in(ROOT_ID).unwrap()[0].clone();
                    lib.copy_placements(&[PlacementMove {
                        placement: a.id,
                        space: ROOT_ID,
                        rect: rect(300.0, 0.0, 100.0, 100.0),
                    }])
                    .unwrap();
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 9);
                    assert_eq!(snapshot.placements.len(), 8);

                    let roots = lib.storage().placements_in(ROOT_ID).unwrap();
                    assert_eq!(roots.len(), 2);
                    let copy = roots.iter().find(|p| p.id != a.id).unwrap();
                    assert_ne!(copy.object, a.object);
                    assert_eq!(lib.storage().placements_in(copy.object).unwrap().len(), 2);

                    // Nothing is shared with the original
                    lib.rename(a.object, "Changed").unwrap();
                    assert_eq!(
                        lib.storage().object(copy.object).unwrap().unwrap().title,
                        "A"
                    );

                    lib.undo().unwrap();
                    lib.undo().unwrap();
                    let snapshot = lib.snapshot().unwrap();
                    assert_eq!(snapshot.objects.len(), 5);
                    assert_eq!(snapshot.placements.len(), 4);
                }

                #[test]
                fn a_space_linked_into_itself_copies_and_trashes_cleanly() {
                    let mut lib = library();
                    let (a, a_placement) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                            .unwrap(),
                    );
                    lib.link_placements(&[PlacementMove {
                        placement: a_placement,
                        space: a,
                        rect: rect(10.0, 10.0, 20.0, 20.0),
                    }])
                    .unwrap();

                    // The copy's loop points at the copy, not the original
                    lib.copy_placements(&[PlacementMove {
                        placement: a_placement,
                        space: ROOT_ID,
                        rect: rect(200.0, 0.0, 100.0, 100.0),
                    }])
                    .unwrap();
                    let copy = lib
                        .storage()
                        .placements_in(ROOT_ID)
                        .unwrap()
                        .into_iter()
                        .find(|p| p.id != a_placement)
                        .unwrap();
                    let inner = lib.storage().placements_in(copy.object).unwrap();
                    assert_eq!(inner.len(), 1);
                    assert_eq!(inner[0].object, copy.object);

                    // Its own loop still holds the original, yet it has no route from Home
                    lib.delete_placement(a_placement).unwrap();
                    let trash = lib.trash_id().unwrap().unwrap();
                    assert_eq!(lib.storage().placements_in(trash).unwrap()[0].object, a);

                    lib.empty_trash().unwrap();
                    assert!(lib.storage().object(a).unwrap().is_none());
                    assert!(lib.storage().object(copy.object).unwrap().is_some());
                }

                #[test]
                fn dissolving_a_space_moves_its_contents_out_and_undoes_in_one_step() {
                    let mut lib = library();
                    let (a, frame) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                            .unwrap(),
                    );
                    lib.create_space(a, "B", rect(10.0, 10.0, 20.0, 20.0)).unwrap();
                    lib.create_space(a, "C", rect(40.0, 10.0, 20.0, 20.0)).unwrap();
                    lib.dissolve_space(frame).unwrap();
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
                    assert!(lib.storage().object(a).unwrap().is_none());
                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placements_in(a).unwrap().len(), 2);
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);
                }

                #[test]
                fn rotating_an_image_normalizes_and_undoes() {
                    let mut lib = library();
                    let (_, image) = created(
                        &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let turn = |lib: &Library<$storage>| {
                        lib.storage().placement(image).unwrap().unwrap().rotation
                    };
                    lib.set_rotation(image, 450.0).unwrap();
                    assert_eq!(turn(&lib), 90.0);
                    lib.set_rotation(image, -90.0).unwrap();
                    assert_eq!(turn(&lib), 270.0);
                    let same = lib.set_rotation(image, 270.0).unwrap();
                    assert!(same.edits.is_empty());
                    lib.undo().unwrap();
                    assert_eq!(turn(&lib), 90.0);
                    lib.redo().unwrap();
                    assert_eq!(turn(&lib), 270.0);
                }

                #[test]
                fn cropping_keeps_the_picture_in_place_and_undoes_in_one_step() {
                    let mut lib = library();
                    let (_, image) = created(
                        &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 100.0, 50.0))
                            .unwrap(),
                    );
                    let crop = Crop {
                        x: 0.25,
                        y: 0.25,
                        width: 0.5,
                        height: 0.5,
                    };
                    lib.set_crop(image, Some(crop)).unwrap();
                    let cropped = lib.storage().placement(image).unwrap().unwrap();
                    assert_eq!(cropped.crop, Some(crop));
                    assert_eq!(cropped.rect, rect(25.0, 12.5, 50.0, 25.0));

                    // Clearing the crop puts the whole picture back where it was
                    lib.set_crop(image, None).unwrap();
                    let whole = lib.storage().placement(image).unwrap().unwrap();
                    assert_eq!(whole.crop, None);
                    assert_eq!(whole.rect, rect(0.0, 0.0, 100.0, 50.0));

                    lib.undo().unwrap();
                    let back = lib.storage().placement(image).unwrap().unwrap();
                    assert_eq!(back.crop, Some(crop));
                    assert_eq!(back.rect, rect(25.0, 12.5, 50.0, 25.0));
                }

                #[test]
                fn bad_crops_and_non_images_are_refused() {
                    let mut lib = library();
                    let (_, image) = created(
                        &lib.create_image(ROOT_ID, "photo", "a", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (_, space) = created(
                        &lib.create_space(ROOT_ID, "S", rect(20.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let outside = Crop {
                        x: 0.5,
                        y: 0.0,
                        width: 0.8,
                        height: 1.0,
                    };
                    assert!(lib.set_crop(image, Some(outside)).is_err());
                    assert!(lib.set_crop(space, None).is_err());
                    assert!(lib.set_rotation(image, f64::NAN).is_err());
                }

                #[test]
                fn unstacking_puts_things_back_around_where_the_pile_went() {
                    let mut lib = library();
                    let (_, a) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (_, b) = created(
                        &lib.create_space(ROOT_ID, "B", rect(100.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let at = |placement, x, y| PlacementRect {
                        placement,
                        rect: rect(x, y, 10.0, 10.0),
                    };
                    lib.pile_up(&[at(a, 0.0, 0.0), at(b, 1.0, 1.0)]).unwrap();
                    lib.set_rects(&[at(a, 50.0, 0.0), at(b, 51.0, 1.0)]).unwrap();
                    lib.ungroup(&[a]).unwrap();
                    let get = |lib: &Library<$storage>, id| {
                        lib.storage().placement(id).unwrap().unwrap()
                    };
                    assert_eq!(get(&lib, a).rect, rect(50.0, 0.0, 10.0, 10.0));
                    assert_eq!(get(&lib, b).rect, rect(150.0, 0.0, 10.0, 10.0));
                    assert_eq!(get(&lib, b).group, None);
                    assert_eq!(get(&lib, b).pile, None);

                    lib.undo().unwrap();
                    assert_eq!(get(&lib, b).rect, rect(51.0, 1.0, 10.0, 10.0));
                    assert!(get(&lib, b).pile.is_some());
                }

                #[test]
                fn group_and_ungroup_undo_in_one_step() {
                    let mut lib = library();
                    let (_, a) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (_, b) = created(
                        &lib.create_space(ROOT_ID, "B", rect(20.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    lib.group(&[a, b]).unwrap();
                    let group = lib.storage().placement(a).unwrap().unwrap().group;
                    assert!(group.is_some());
                    assert_eq!(group, lib.storage().placement(b).unwrap().unwrap().group);

                    lib.ungroup(&[a]).unwrap();
                    assert_eq!(lib.storage().placement(b).unwrap().unwrap().group, None);

                    lib.undo().unwrap();
                    assert!(lib.storage().placement(b).unwrap().unwrap().group.is_some());
                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placement(a).unwrap().unwrap().group, None);
                }

                #[test]
                fn moving_into_a_new_space_wraps_the_selection_and_undoes_in_one_step() {
                    let mut lib = library();
                    let (_, a) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (_, b) = created(
                        &lib.create_space(ROOT_ID, "B", rect(20.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let applied = lib.move_to_new_space(&[a, b], "Box").unwrap();
                    let space = match applied.edits.first() {
                        Some(Edit::AddObject { object }) => object.id,
                        other => panic!("unexpected edit: {other:?}"),
                    };
                    assert_eq!(lib.storage().placements_in(space).unwrap().len(), 2);
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 1);

                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
                    assert!(lib.storage().object(space).unwrap().is_none());
                }

                #[test]
                fn moving_into_another_space_undoes_and_refuses_cycles() {
                    let mut lib = library();
                    let (a, a_placement) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (b, _) =
                        created(&lib.create_space(a, "B", rect(0.0, 0.0, 5.0, 5.0)).unwrap());
                    let (c, c_placement) = created(
                        &lib.create_space(ROOT_ID, "C", rect(20.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );

                    lib.move_placements(&[PlacementMove {
                        placement: c_placement,
                        space: a,
                        rect: rect(1.0, 1.0, 10.0, 10.0),
                    }])
                    .unwrap();
                    assert_eq!(lib.storage().placements_in(a).unwrap().len(), 2);
                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap().len(), 2);
                    let _ = c;

                    let error = lib
                        .move_placements(&[PlacementMove {
                            placement: a_placement,
                            space: b,
                            rect: rect(0.0, 0.0, 10.0, 10.0),
                        }])
                        .unwrap_err();
                    assert_eq!(error, EditError::WouldNest(a));
                }

                #[test]
                fn restoring_replaces_the_library_and_clears_history() {
                    let mut source = library();
                    source
                        .create_tree(ROOT_ID, "Sample", &sample_tree())
                        .unwrap();
                    source.set_background(ROOT_ID, Some("#222222")).unwrap();
                    let saved = source.snapshot().unwrap();

                    let mut lib = library();
                    lib.create_space(ROOT_ID, "Other", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap();
                    let restored = lib
                        .restore(saved.objects.clone(), saved.placements.clone())
                        .unwrap();
                    assert_eq!(restored.objects, saved.objects);
                    assert_eq!(restored.placements, saved.placements);
                    assert!(!restored.can_undo && !restored.can_redo);
                    assert_eq!(lib.undo().unwrap(), None);
                    assert_eq!(
                        lib.storage()
                            .object(ROOT_ID)
                            .unwrap()
                            .unwrap()
                            .background
                            .as_deref(),
                        Some("#222222")
                    );

                    // New ids must not collide with restored ones
                    let applied = lib
                        .create_space(ROOT_ID, "New", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap();
                    let (object, placement) = created(&applied);
                    assert!(saved.objects.iter().all(|o| o.id != object));
                    assert!(saved.placements.iter().all(|p| p.id != placement));
                }

                #[test]
                fn converting_an_image_wraps_it_and_undoes_in_one_step() {
                    let mut lib = library();
                    let (_, image) = created(
                        &lib.create_image(ROOT_ID, "photo", "a", rect(1.0, 2.0, 30.0, 20.0))
                            .unwrap(),
                    );
                    lib.convert_to_space(image).unwrap();
                    let frame = lib.storage().placements_in(ROOT_ID).unwrap()[0].clone();
                    assert_eq!(frame.rect, rect(1.0, 2.0, 30.0, 20.0));
                    assert_eq!(
                        lib.storage().placements_in(frame.object).unwrap()[0].id,
                        image
                    );

                    lib.undo().unwrap();
                    assert_eq!(lib.storage().placements_in(ROOT_ID).unwrap()[0].id, image);
                }

                #[test]
                fn restacking_changes_the_order_and_undoes() {
                    let mut lib = library();
                    let area = rect(0.0, 0.0, 10.0, 10.0);
                    let (_, a) = created(&lib.create_space(ROOT_ID, "A", area).unwrap());
                    let (_, b) = created(&lib.create_space(ROOT_ID, "B", area).unwrap());
                    let above = |lib: &Library<$storage>| {
                        let stack = |id| lib.storage().placement(id).unwrap().unwrap().stack();
                        stack(a) > stack(b)
                    };

                    lib.restack(&[a], true).unwrap();
                    assert!(above(&lib));
                    lib.restack(&[a], false).unwrap();
                    assert!(!above(&lib));
                    lib.undo().unwrap();
                    assert!(above(&lib));
                }

                #[test]
                fn tags_are_created_assigned_renamed_and_removed_with_undo() {
                    let mut lib = library();
                    let (space, _) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );
                    let (image, _) = created(
                        &lib.create_image(ROOT_ID, "p", "p.jpg", rect(20.0, 0.0, 10.0, 10.0))
                            .unwrap(),
                    );

                    lib.tag_objects("Moodboard", &[space, image]).unwrap();
                    let tags = lib.storage().all_tags().unwrap();
                    assert_eq!(tags.len(), 1);
                    let tag = tags[0].id;
                    assert_eq!(
                        lib.storage().objects_tagged(tag).unwrap(),
                        vec![space, image]
                    );

                    // The same name in another case reuses the tag, and adds nothing new
                    let again = lib.tag_objects("moodboard", &[space]).unwrap();
                    assert!(again.edits.is_empty());
                    assert_eq!(lib.storage().all_tags().unwrap().len(), 1);

                    // Renaming changes one record, and everything tagged shows the new name
                    lib.rename_tag(tag, "Reference").unwrap();
                    assert_eq!(
                        lib.storage().tag(tag).unwrap().unwrap().name,
                        "Reference"
                    );
                    assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);
                    lib.undo().unwrap();
                    assert_eq!(
                        lib.storage().tag(tag).unwrap().unwrap().name,
                        "Moodboard"
                    );

                    lib.untag_objects(tag, &[image]).unwrap();
                    assert_eq!(lib.storage().objects_tagged(tag).unwrap(), vec![space]);
                    lib.undo().unwrap();
                    assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);

                    // Deleting a tag takes it off everything, in one undo step
                    lib.delete_tag(tag).unwrap();
                    assert!(lib.storage().tag(tag).unwrap().is_none());
                    assert!(lib.storage().tags_of(space).unwrap().is_empty());
                    lib.undo().unwrap();
                    assert!(lib.storage().tag(tag).unwrap().is_some());
                    assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);
                }

                #[test]
                fn only_spaces_and_images_take_tags_and_names_cannot_clash() {
                    let mut lib = library();
                    let (text, _) = created(
                        &lib.create_content(
                            ROOT_ID,
                            ObjectKind::Text,
                            "Text",
                            r#"{"text":""}"#.into(),
                            rect(0.0, 0.0, 50.0, 20.0),
                        )
                        .unwrap(),
                    );
                    assert!(lib.tag_objects("Nope", &[text]).is_err());
                    // The failed action left nothing behind, not even the new tag
                    assert!(lib.storage().all_tags().unwrap().is_empty());

                    lib.create_tag("Red").unwrap();
                    assert!(lib.create_tag("red").is_err());
                    assert!(lib.create_tag("   ").is_err());
                    lib.create_tag("Blue").unwrap();
                    let blue = lib
                        .storage()
                        .all_tags()
                        .unwrap()
                        .into_iter()
                        .find(|tag| tag.name == "Blue")
                        .unwrap()
                        .id;
                    assert!(lib.rename_tag(blue, "RED").is_err());
                    // Changing only the case of its own name is fine
                    lib.rename_tag(blue, "BLUE").unwrap();
                    assert_eq!(lib.storage().tag(blue).unwrap().unwrap().name, "BLUE");
                }

                #[test]
                fn copies_keep_their_tags_and_dissolving_a_tagged_space_undoes_cleanly() {
                    let mut lib = library();
                    let (a, a_placement) = created(
                        &lib.create_space(ROOT_ID, "A", rect(0.0, 0.0, 100.0, 100.0))
                            .unwrap(),
                    );
                    lib.tag_objects("Keep", &[a]).unwrap();
                    lib.copy_placements(&[PlacementMove {
                        placement: a_placement,
                        space: ROOT_ID,
                        rect: rect(200.0, 0.0, 100.0, 100.0),
                    }])
                    .unwrap();
                    let tag = lib.storage().all_tags().unwrap()[0].id;
                    assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);

                    lib.dissolve_space(a_placement).unwrap();
                    assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 1);
                    lib.undo().unwrap();
                    assert_eq!(lib.storage().objects_tagged(tag).unwrap().len(), 2);
                }

                #[test]
                fn restoring_bad_data_changes_nothing() {
                    let mut lib = library();
                    lib.create_space(ROOT_ID, "Keep", rect(0.0, 0.0, 10.0, 10.0))
                        .unwrap();
                    let before = lib.snapshot().unwrap();

                    // No global space
                    assert!(lib.restore(Vec::new(), Vec::new()).is_err());

                    // A placement in a space that does not exist
                    let mut placements = before.placements.clone();
                    placements[0].space = 999;
                    let error = lib.restore(before.objects.clone(), placements).unwrap_err();
                    assert_eq!(error, EditError::Missing(999));

                    // A color that is not a color
                    let mut objects = before.objects.clone();
                    objects[0].background = Some("red".into());
                    let error = lib.restore(objects, before.placements.clone()).unwrap_err();
                    assert_eq!(error, EditError::InvalidColor("red".into()));

                    assert_eq!(lib.snapshot().unwrap(), before);
                }
            }
        };
    }

    library_tests!(memory, MemoryStorage, MemoryStorage::new());
    library_tests!(sqlite, SqliteStorage, SqliteStorage::in_memory().unwrap());
}

/// Share of the longer side added around a new space's contents.
const FRAME_PAD: f64 = 0.04;
/// A new space's frame is never more than this many times longer than it is tall, or the reverse.
const FRAME_MAX_ASPECT: f64 = 3.0;

/// The frame for a new space around contents spanning x0..x1 and y0..y1: padded, and widened or
/// heightened (about its center) until it is not a sliver. It always contains the contents.
fn padded_frame(x0: f64, y0: f64, x1: f64, y1: f64) -> Rect {
    let pad = (x1 - x0).max(y1 - y0) * FRAME_PAD;
    let mut x = x0 - pad;
    let mut y = y0 - pad;
    let mut width = x1 - x0 + 2.0 * pad;
    let mut height = y1 - y0 + 2.0 * pad;
    if width > height * FRAME_MAX_ASPECT {
        let taller = width / FRAME_MAX_ASPECT;
        y -= (taller - height) / 2.0;
        height = taller;
    } else if height > width * FRAME_MAX_ASPECT {
        let wider = height / FRAME_MAX_ASPECT;
        x -= (wider - width) / 2.0;
        width = wider;
    }
    Rect {
        x,
        y,
        width,
        height,
    }
}

#[cfg(test)]
mod frame_tests {
    use super::*;

    #[test]
    fn a_thin_line_of_contents_gets_a_frame_that_is_not_a_sliver() {
        let frame = padded_frame(0.0, 0.0, 100.0, 4.0);
        assert!(frame.width / frame.height <= FRAME_MAX_ASPECT + 1e-9);
        assert!(frame.x <= 0.0 && frame.x + frame.width >= 100.0);
        assert!(frame.y <= 0.0 && frame.y + frame.height >= 4.0);
        assert!(frame.is_valid());
    }

    #[test]
    fn a_tall_line_is_widened_the_same_way() {
        let frame = padded_frame(0.0, 0.0, 4.0, 100.0);
        assert!(frame.height / frame.width <= FRAME_MAX_ASPECT + 1e-9);
        assert!(frame.x <= 0.0 && frame.x + frame.width >= 4.0);
    }

    #[test]
    fn an_ordinary_selection_is_only_padded() {
        let frame = padded_frame(0.0, 0.0, 100.0, 80.0);
        assert!((frame.x + 4.0).abs() < 1e-9);
        assert!((frame.width - 108.0).abs() < 1e-9);
        assert!((frame.height - 88.0).abs() < 1e-9);
    }
}
