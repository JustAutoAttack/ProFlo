#[cfg(test)]
mod memory;
mod sqlite;

#[cfg(test)]
pub use memory::MemoryStorage;
pub use sqlite::SqliteStorage;

use crate::domain::model::{Asset, Id, Object, Placement, Tag, TagLink};
use std::fmt;

#[derive(Debug, Clone, PartialEq)]
pub struct StorageError(pub String);

impl fmt::Display for StorageError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "storage error: {}", self.0)
    }
}

impl std::error::Error for StorageError {}

pub type StorageResult<T> = Result<T, StorageError>;

/// The largest id used by any object, placement or group. Ids handed out later must be above it.
pub(crate) fn highest_id(objects: &[Object], placements: &[Placement]) -> Id {
    let objects_max = objects.iter().map(|o| o.id).max().unwrap_or(0);
    let placements_max = placements
        .iter()
        .map(|p| p.id.max(p.group.unwrap_or(0))
            .max(p.pile.and_then(|pile| pile.group).unwrap_or(0)).max(p.order.max(0) as Id))
        .max()
        .unwrap_or(0);
    objects_max.max(placements_max)
}

/// Everything the app needs from a store. SQLite is the real one. The in-memory one
/// exists for tests, and both must pass the same tests.
/// Methods return owned values so a database can implement them without borrowing tricks.
pub trait Storage {
    /// Hands out an id that has never been used, even across restarts.
    fn next_id(&mut self) -> StorageResult<Id>;

    /// Starts a group of writes that become durable together or not at all.
    /// Backends with nothing to protect can ignore it.
    fn begin(&mut self) -> StorageResult<()> {
        Ok(())
    }
    /// Makes the writes since `begin` permanent.
    fn commit(&mut self) -> StorageResult<()> {
        Ok(())
    }
    /// Drops the writes since `begin`, where the backend can.
    fn rollback(&mut self) -> StorageResult<()> {
        Ok(())
    }

    fn object(&self, id: Id) -> StorageResult<Option<Object>>;
    fn placement(&self, id: Id) -> StorageResult<Option<Placement>>;
    /// Placements located inside `space`, ordered by id.
    fn placements_in(&self, space: Id) -> StorageResult<Vec<Placement>>;
    /// Every placement of `object`, ordered by id.
    fn placements_of(&self, object: Id) -> StorageResult<Vec<Placement>>;

    fn all_objects(&self) -> StorageResult<Vec<Object>>;
    fn put_object(&mut self, object: Object) -> StorageResult<()>;
    fn remove_object(&mut self, id: Id) -> StorageResult<()>;

    fn all_placements(&self) -> StorageResult<Vec<Placement>>;
    fn put_placement(&mut self, placement: Placement) -> StorageResult<()>;
    fn remove_placement(&mut self, id: Id) -> StorageResult<()>;

    fn tag(&self, id: Id) -> StorageResult<Option<Tag>>;
    /// Every tag, ordered by id.
    fn all_tags(&self) -> StorageResult<Vec<Tag>>;
    fn put_tag(&mut self, tag: Tag) -> StorageResult<()>;
    fn remove_tag(&mut self, id: Id) -> StorageResult<()>;
    /// Every tag on every object, ordered by tag, then object.
    fn all_tag_links(&self) -> StorageResult<Vec<TagLink>>;
    /// The tags on one object, ordered by id.
    fn tags_of(&self, object: Id) -> StorageResult<Vec<Id>>;
    /// The objects that have one tag, ordered by id.
    fn objects_tagged(&self, tag: Id) -> StorageResult<Vec<Id>>;
    fn has_tag_link(&self, tag: Id, object: Id) -> StorageResult<bool>;
    fn add_tag_link(&mut self, link: TagLink) -> StorageResult<()>;
    fn remove_tag_link(&mut self, link: TagLink) -> StorageResult<()>;

    fn put_asset(&mut self, asset: &Asset) -> StorageResult<()>;
    fn all_assets(&self) -> StorageResult<Vec<Asset>>;
    fn remove_asset(&mut self, id: &str) -> StorageResult<()>;

    /// Gives disk space back after a permanent delete.
    fn compact(&mut self) -> StorageResult<()> {
        Ok(())
    }

    /// Whether the starting sample has already been offered to this library.
    fn seeded(&self) -> StorageResult<bool>;
    fn mark_seeded(&mut self) -> StorageResult<()>;

    /// A stored piece of app state, such as where the person left off. Not part of the library:
    /// it is not undoable and not backed up.
    fn setting(&self, key: &str) -> StorageResult<Option<String>>;
    fn put_setting(&mut self, key: &str, value: &str) -> StorageResult<()>;

    /// Every stored setting whose key starts with `prefix`, ordered by key.
    fn settings_with_prefix(&self, prefix: &str) -> StorageResult<Vec<(String, String)>>;

    /// A number that goes up with every saved change, so a backup can tell whether anything
    /// changed since the last one. Zero for a library that has never been changed.
    fn revision(&self) -> StorageResult<u64>;
    /// Called inside the same transaction as the change it counts.
    fn bump_revision(&mut self) -> StorageResult<()>;

    /// Replaces the whole library, with its tags, adds the given image records and writes the
    /// given settings, all in one step, all or nothing. Also marks the library as seeded and
    /// keeps the id counter above every id in the new content.
    fn replace_all_with(
        &mut self,
        objects: Vec<Object>,
        placements: Vec<Placement>,
        tags: Vec<Tag>,
        tag_links: Vec<TagLink>,
        assets: Vec<Asset>,
        settings: Vec<(String, String)>,
    ) -> StorageResult<()>;

    /// Replaces the whole library in one step, all or nothing.
    #[cfg_attr(not(test), allow(dead_code))]
    fn replace_all(
        &mut self,
        objects: Vec<Object>,
        placements: Vec<Placement>,
    ) -> StorageResult<()> {
        self.replace_all_with(
            objects,
            placements,
            Vec::new(),
            Vec::new(),
            Vec::new(),
            Vec::new(),
        )
    }
}
