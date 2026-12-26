use super::{Storage, StorageError, StorageResult, highest_order};
use crate::domain::model::{Asset, Crop, Id, Object, ObjectKind, Pile, Placement, Rect, Tag, TagLink};
use rusqlite::types::Type;
use rusqlite::{Connection, OptionalExtension, Row, params};
use std::fs;
use std::path::Path;

mod migrate;
mod rows;
mod store;
#[cfg(test)]
mod tests;

pub(crate) use migrate::{backup_before_migrating, migrate};
pub(crate) use rows::{id_at, insert_object, insert_placement, object_from_row, placement_from_row, tag_from_row};

/// Schema versions, oldest first. The index plus one is the version stored in `user_version`.
/// 1.0.0 ships version 1. From then on: never edit a released migration, add a new file.
const MIGRATIONS: &[&str] = &[
    include_str!("../../../migrations/0001_init.sql"),
    include_str!("../../../migrations/0002_grid_color.sql"),
    include_str!("../../../migrations/0003_live_assets.sql"),
    include_str!("../../../migrations/0004_documents.sql"),
    include_str!("../../../migrations/0005_comments.sql"),
    include_str!("../../../migrations/0006_explicit_order.sql"),
    include_str!("../../../migrations/0007_uuid_ids.sql"),
    include_str!("../../../migrations/0008_shapes.sql"),
];

/// WAL keeps readers and the writer apart and survives a forced quit. FULL waits for the disk
/// at every commit, so a finished action is on disk when it returns.
const SETTINGS: &str =
    "PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;";

const SELECT_OBJECT: &str = "SELECT id, kind, title, asset_id, background, border, cover, trash, data, project, hide_in_tree, thumb_mode, thumb_items, grid FROM objects";

const SELECT_PLACEMENT: &str =
    "SELECT id, space_id, object_id, x, y, width, height, group_id, z, rotation, crop_x, crop_y, crop_w, crop_h, link_mode, pile_dx, pile_dy, pile_group FROM placements";

impl From<rusqlite::Error> for StorageError {
    fn from(error: rusqlite::Error) -> Self {
        StorageError(error.to_string())
    }
}

pub struct SqliteStorage {
    conn: Connection,
}

impl SqliteStorage {
    /// Opens the database at `path`, creating it and bringing its schema up to date.
    /// An existing database that needs upgrading is copied aside first, to
    /// `<name>.v<old version>.bak`.
    pub fn open(path: impl AsRef<Path>) -> StorageResult<Self> {
        let path = path.as_ref();
        Self::init(Connection::open(path)?, Some(path))
    }

    #[cfg(test)]
    pub fn in_memory() -> StorageResult<Self> {
        Self::init(Connection::open_in_memory()?, None)
    }

    fn init(mut conn: Connection, path: Option<&Path>) -> StorageResult<Self> {
        conn.execute_batch(SETTINGS)?;
        if let Some(path) = path {
            backup_before_migrating(&conn, path, MIGRATIONS.len())?;
        }
        migrate(&mut conn, MIGRATIONS)?;
        Ok(Self { conn })
    }

    fn rewrite(
        &self,
        objects: &[Object],
        placements: &[Placement],
        tags: &[Tag],
        tag_links: &[TagLink],
    ) -> StorageResult<()> {
        self.conn
            .execute_batch(
                "DELETE FROM tag_assignments; DELETE FROM tags;
                 DELETE FROM placements; DELETE FROM objects;",
            )?;
        for object in objects {
            insert_object(&self.conn, object)?;
        }
        for placement in placements {
            insert_placement(&self.conn, placement)?;
        }
        for tag in tags {
            self.conn
                .prepare_cached(
                    "INSERT INTO tags (id, name, parent_id, project_id) VALUES (?1, ?2, ?3, ?4)",
                )?
                .execute(params![
                    tag.id.to_string(),
                    tag.name,
                    tag.parent.map(|parent| parent.to_string()),
                    tag.project.map(|project| project.to_string()),
                ])?;
        }
        for link in tag_links {
            self.conn
                .prepare_cached("INSERT INTO tag_assignments (tag_id, object_id) VALUES (?1, ?2)")?
                .execute(params![link.tag.to_string(), link.object.to_string()])?;
        }
        self.conn.execute(
            "UPDATE meta SET value = MAX(value, ?1) WHERE key = 'next_order'",
            params![highest_order(placements) + 1],
        )?;
        self.conn
            .execute("UPDATE meta SET value = 1 WHERE key = 'seeded'", [])?;
        Ok(())
    }
}

impl SqliteStorage {
    fn placements_where(&self, column: &str, id: Id) -> StorageResult<Vec<Placement>> {
        let sql = format!("{SELECT_PLACEMENT} WHERE {column} = ?1 ORDER BY id");
        let mut statement = self.conn.prepare_cached(&sql)?;
        let rows = statement.query_map(params![id.to_string()], placement_from_row)?;
        let placements = rows.collect::<Result<Vec<Placement>, rusqlite::Error>>()?;
        Ok(placements)
    }
}
