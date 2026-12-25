use super::{Edit, EditError};
use crate::domain::model::{
    Asset, Crop, Id, NewKind, NewNode, Object, ObjectKind, Pile, Placement, PlacementMove,
    PlacementRect, ROOT_ID, Rect, Tag, TagLink, is_valid_color, normalize_color,
};
use std::collections::{HashMap, HashSet};
use crate::storage::Storage;
use serde::Serialize;

mod arrange;
mod content;
mod copies;
mod frame;
mod layers;
mod objects;
mod projects;
mod tags;
mod trash;
mod trees;
#[cfg(test)]
mod tests;
#[cfg(test)]
mod frame_tests;

pub(crate) use frame::{padded_frame};
#[cfg(test)]
use frame::{FRAME_MAX_ASPECT};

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
        for color in [&object.background, &object.border, &object.grid].into_iter().flatten() {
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
}
