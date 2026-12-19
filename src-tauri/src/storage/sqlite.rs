use super::{Storage, StorageError, StorageResult, highest_id};
use crate::model::{Asset, Crop, Id, Object, ObjectKind, Pile, Placement, Rect, Tag, TagLink};
use rusqlite::types::Type;
use rusqlite::{Connection, OptionalExtension, Row, params};
use std::fs;
use std::path::Path;

/// Schema versions, oldest first. The index plus one is the version stored in `user_version`.
/// 1.0.0 ships version 1. From then on: never edit a released migration, add a new file.
const MIGRATIONS: &[&str] = &[include_str!("../../migrations/0001_init.sql")];

/// WAL keeps readers and the writer apart and survives a forced quit. FULL waits for the disk
/// at every commit, so a finished action is on disk when it returns.
const SETTINGS: &str =
    "PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;";

const SELECT_OBJECT: &str = "SELECT id, kind, title, asset_id, background, border, cover, trash, data, project, hide_in_tree, thumb_mode, thumb_items FROM objects";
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
                    tag.id as i64,
                    tag.name,
                    tag.parent.map(|parent| parent as i64),
                    tag.project.map(|project| project as i64),
                ])?;
        }
        for link in tag_links {
            self.conn
                .prepare_cached("INSERT INTO tag_assignments (tag_id, object_id) VALUES (?1, ?2)")?
                .execute(params![link.tag as i64, link.object as i64])?;
        }
        // Tags share the id counter with everything else, so it must clear them too
        let top = highest_id(objects, placements)
            .max(tags.iter().map(|tag| tag.id).max().unwrap_or(0));
        self.conn.execute(
            "UPDATE meta SET value = MAX(value, ?1) WHERE key = 'next_id'",
            params![(top + 1) as i64],
        )?;
        self.conn
            .execute("UPDATE meta SET value = 1 WHERE key = 'seeded'", [])?;
        Ok(())
    }
}

/// Before a migration touches an existing library, keeps a consistent copy of it as it was.
/// Does nothing for a new database or one that is already up to date.
fn backup_before_migrating(conn: &Connection, path: &Path, latest: usize) -> StorageResult<()> {
    let current: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if current <= 0 || current >= latest as i64 {
        return Ok(());
    }
    let copy = path.with_extension(format!("db.v{current}.bak"));
    if copy.exists() {
        fs::remove_file(&copy).map_err(|error| {
            StorageError(format!("could not replace {}: {error}", copy.display()))
        })?;
    }
    conn.execute(
        "VACUUM INTO ?1",
        params![copy.to_string_lossy().into_owned()],
    )?;
    Ok(())
}

/// Applies the migrations the database has not seen yet, each in its own transaction.
fn migrate(conn: &mut Connection, migrations: &[&str]) -> StorageResult<()> {
    let current: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    let latest = migrations.len() as i64;
    if current < 0 || current > latest {
        return Err(StorageError(format!(
            "this library was made by a newer version of ProFlo (schema {current}, \
             this version understands up to {latest})"
        )));
    }
    // Rebuilding a table needs foreign keys off, and that cannot change inside a transaction
    conn.execute_batch("PRAGMA foreign_keys = OFF")?;
    let applied = (|| -> StorageResult<()> {
        for (index, sql) in migrations.iter().enumerate().skip(current as usize) {
            let tx = conn.transaction()?;
            tx.execute_batch(sql)?;
            tx.execute_batch(&format!("PRAGMA user_version = {}", index + 1))?;
            tx.commit()?;
        }
        Ok(())
    })();
    conn.execute_batch("PRAGMA foreign_keys = ON")?;
    applied
}

fn insert_object(conn: &Connection, object: &Object) -> StorageResult<()> {
    let (kind, asset_id) = match &object.kind {
        ObjectKind::Space => ("space", None),
        ObjectKind::Text => ("text", None),
        ObjectKind::Drawing => ("drawing", None),
        ObjectKind::Image { asset_id } => ("image", Some(asset_id.as_str())),
    };
    conn.prepare_cached(
        "INSERT INTO objects (id, kind, title, asset_id, background, border, cover, trash, data, project, hide_in_tree, thumb_mode, thumb_items)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
         ON CONFLICT(id) DO UPDATE SET
             kind = excluded.kind, title = excluded.title, asset_id = excluded.asset_id,
             background = excluded.background, border = excluded.border, cover = excluded.cover,
             trash = excluded.trash, data = excluded.data, project = excluded.project,
             hide_in_tree = excluded.hide_in_tree,
             thumb_mode = excluded.thumb_mode, thumb_items = excluded.thumb_items",
    )?
    .execute(params![
        object.id as i64,
        kind,
        object.title,
        asset_id,
        object.background,
        object.border,
        object.cover,
        object.trash as i64,
        object.data,
        object.project as i64,
        object.hide_in_tree as i64,
        object.thumb_mode,
        thumb_items_json(&object.thumb_items),
    ])?;
    Ok(())
}

/// The chosen thumbnail images as stored: a JSON list, or NULL when there are none.
fn thumb_items_json(items: &[String]) -> Option<String> {
    if items.is_empty() {
        None
    } else {
        serde_json::to_string(items).ok()
    }
}

fn insert_placement(conn: &Connection, placement: &Placement) -> StorageResult<()> {
    conn.prepare_cached(
        "INSERT INTO placements (id, space_id, object_id, x, y, width, height, group_id, z,
             rotation, crop_x, crop_y, crop_w, crop_h, link_mode,
             pile_dx, pile_dy, pile_group)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)
         ON CONFLICT(id) DO UPDATE SET
             space_id = excluded.space_id, object_id = excluded.object_id,
             x = excluded.x, y = excluded.y,
             width = excluded.width, height = excluded.height,
             group_id = excluded.group_id, z = excluded.z,
             rotation = excluded.rotation, crop_x = excluded.crop_x, crop_y = excluded.crop_y,
             crop_w = excluded.crop_w, crop_h = excluded.crop_h,
             link_mode = excluded.link_mode, pile_dx = excluded.pile_dx,
             pile_dy = excluded.pile_dy, pile_group = excluded.pile_group",
    )?
    .execute(params![
        placement.id as i64,
        placement.space as i64,
        placement.object as i64,
        placement.rect.x,
        placement.rect.y,
        placement.rect.width,
        placement.rect.height,
        placement.group.map(|group| group as i64),
        placement.order,
        placement.rotation,
        placement.crop.map(|crop| crop.x),
        placement.crop.map(|crop| crop.y),
        placement.crop.map(|crop| crop.width),
        placement.crop.map(|crop| crop.height),
        placement.link_mode,
        placement.pile.map(|pile| pile.dx),
        placement.pile.map(|pile| pile.dy),
        placement.pile.and_then(|pile| pile.group).map(|group| group as i64),
    ])?;
    Ok(())
}

fn object_from_row(row: &Row<'_>) -> rusqlite::Result<Object> {
    let id: i64 = row.get(0)?;
    let kind: String = row.get(1)?;
    let title: String = row.get(2)?;
    let asset_id: Option<String> = row.get(3)?;
    let background: Option<String> = row.get(4)?;
    let border: Option<String> = row.get(5)?;
    let cover: Option<String> = row.get(6)?;
    let trash: i64 = row.get(7)?;
    let data: Option<String> = row.get(8)?;
    let project: i64 = row.get(9)?;
    let hide_in_tree: i64 = row.get(10)?;
    let thumb_mode: String = row.get(11)?;
    let thumb_items: Option<String> = row.get(12)?;
    let kind = match (kind.as_str(), asset_id) {
        ("space", _) => ObjectKind::Space,
        ("text", _) => ObjectKind::Text,
        ("drawing", _) => ObjectKind::Drawing,
        ("image", Some(asset_id)) => ObjectKind::Image { asset_id },
        (other, _) => {
            return Err(rusqlite::Error::FromSqlConversionFailure(
                1,
                Type::Text,
                format!("unknown object kind {other:?}").into(),
            ));
        }
    };
    Ok(Object {
        id: id as Id,
        kind,
        title,
        background,
        border,
        cover,
        trash: trash != 0,
        project: project != 0,
        hide_in_tree: hide_in_tree != 0,
        thumb_mode,
        thumb_items: thumb_items
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default(),
        data,
    })
}

fn placement_from_row(row: &Row<'_>) -> rusqlite::Result<Placement> {
    Ok(Placement {
        id: row.get::<_, i64>(0)? as Id,
        space: row.get::<_, i64>(1)? as Id,
        object: row.get::<_, i64>(2)? as Id,
        rect: Rect {
            x: row.get(3)?,
            y: row.get(4)?,
            width: row.get(5)?,
            height: row.get(6)?,
        },
        group: row.get::<_, Option<i64>>(7)?.map(|group| group as Id),
        order: row.get(8)?,
        rotation: row.get(9)?,
        crop: match (
            row.get::<_, Option<f64>>(10)?,
            row.get::<_, Option<f64>>(11)?,
            row.get::<_, Option<f64>>(12)?,
            row.get::<_, Option<f64>>(13)?,
        ) {
            (Some(x), Some(y), Some(width), Some(height)) => Some(Crop {
                x,
                y,
                width,
                height,
            }),
            _ => None,
        },
        link_mode: row.get::<_, Option<String>>(14)?,
        pile: match (
            row.get::<_, Option<f64>>(15)?,
            row.get::<_, Option<f64>>(16)?,
        ) {
            (Some(dx), Some(dy)) => Some(Pile {
                dx,
                dy,
                group: row.get::<_, Option<i64>>(17)?.map(|group| group as Id),
            }),
            _ => None,
        },
    })
}

fn tag_from_row(row: &Row<'_>) -> rusqlite::Result<Tag> {
    Ok(Tag {
        id: row.get::<_, i64>(0)? as Id,
        name: row.get(1)?,
        parent: row.get::<_, Option<i64>>(2)?.map(|parent| parent as Id),
        project: row.get::<_, Option<i64>>(3)?.map(|project| project as Id),
    })
}

impl SqliteStorage {
    fn placements_where(&self, column: &str, id: Id) -> StorageResult<Vec<Placement>> {
        let sql = format!("{SELECT_PLACEMENT} WHERE {column} = ?1 ORDER BY id");
        let mut statement = self.conn.prepare_cached(&sql)?;
        let rows = statement.query_map(params![id as i64], placement_from_row)?;
        let placements = rows.collect::<Result<Vec<Placement>, rusqlite::Error>>()?;
        Ok(placements)
    }
}

impl Storage for SqliteStorage {
    fn next_id(&mut self) -> StorageResult<Id> {
        let id: i64 = self.conn.query_row(
            "UPDATE meta SET value = value + 1 WHERE key = 'next_id' RETURNING value - 1",
            [],
            |row| row.get(0),
        )?;
        Ok(id as Id)
    }

    fn begin(&mut self) -> StorageResult<()> {
        self.conn.execute_batch("BEGIN IMMEDIATE")?;
        Ok(())
    }

    fn commit(&mut self) -> StorageResult<()> {
        self.conn.execute_batch("COMMIT")?;
        Ok(())
    }

    fn rollback(&mut self) -> StorageResult<()> {
        self.conn.execute_batch("ROLLBACK")?;
        Ok(())
    }

    fn object(&self, id: Id) -> StorageResult<Option<Object>> {
        let sql = format!("{SELECT_OBJECT} WHERE id = ?1");
        let object = self
            .conn
            .prepare_cached(&sql)?
            .query_row(params![id as i64], object_from_row)
            .optional()?;
        Ok(object)
    }

    fn placement(&self, id: Id) -> StorageResult<Option<Placement>> {
        let sql = format!("{SELECT_PLACEMENT} WHERE id = ?1");
        let placement = self
            .conn
            .prepare_cached(&sql)?
            .query_row(params![id as i64], placement_from_row)
            .optional()?;
        Ok(placement)
    }

    fn placements_in(&self, space: Id) -> StorageResult<Vec<Placement>> {
        self.placements_where("space_id", space)
    }

    fn placements_of(&self, object: Id) -> StorageResult<Vec<Placement>> {
        self.placements_where("object_id", object)
    }

    fn all_objects(&self) -> StorageResult<Vec<Object>> {
        let sql = format!("{SELECT_OBJECT} ORDER BY id");
        let mut statement = self.conn.prepare_cached(&sql)?;
        let rows = statement.query_map([], object_from_row)?;
        let objects = rows.collect::<Result<Vec<Object>, rusqlite::Error>>()?;
        Ok(objects)
    }

    fn put_object(&mut self, object: Object) -> StorageResult<()> {
        insert_object(&self.conn, &object)
    }

    fn remove_object(&mut self, id: Id) -> StorageResult<()> {
        self.conn
            .prepare_cached("DELETE FROM objects WHERE id = ?1")?
            .execute(params![id as i64])?;
        Ok(())
    }

    fn all_placements(&self) -> StorageResult<Vec<Placement>> {
        let sql = format!("{SELECT_PLACEMENT} ORDER BY id");
        let mut statement = self.conn.prepare_cached(&sql)?;
        let rows = statement.query_map([], placement_from_row)?;
        let placements = rows.collect::<Result<Vec<Placement>, rusqlite::Error>>()?;
        Ok(placements)
    }

    fn put_placement(&mut self, placement: Placement) -> StorageResult<()> {
        insert_placement(&self.conn, &placement)
    }

    fn remove_placement(&mut self, id: Id) -> StorageResult<()> {
        self.conn
            .prepare_cached("DELETE FROM placements WHERE id = ?1")?
            .execute(params![id as i64])?;
        Ok(())
    }

    fn tag(&self, id: Id) -> StorageResult<Option<Tag>> {
        let tag = self
            .conn
            .prepare_cached("SELECT id, name, parent_id, project_id FROM tags WHERE id = ?1")?
            .query_row(params![id as i64], tag_from_row)
            .optional()?;
        Ok(tag)
    }

    fn all_tags(&self) -> StorageResult<Vec<Tag>> {
        let mut statement = self
            .conn
            .prepare_cached("SELECT id, name, parent_id, project_id FROM tags ORDER BY id")?;
        let rows = statement.query_map([], tag_from_row)?;
        Ok(rows.collect::<Result<Vec<Tag>, rusqlite::Error>>()?)
    }

    fn put_tag(&mut self, tag: Tag) -> StorageResult<()> {
        self.conn
            .prepare_cached(
                "INSERT INTO tags (id, name, parent_id, project_id) VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(id) DO UPDATE SET name = excluded.name,
                     parent_id = excluded.parent_id, project_id = excluded.project_id",
            )?
            .execute(params![
                tag.id as i64,
                tag.name,
                tag.parent.map(|parent| parent as i64),
                tag.project.map(|project| project as i64),
            ])?;
        Ok(())
    }

    fn remove_tag(&mut self, id: Id) -> StorageResult<()> {
        self.conn
            .prepare_cached("DELETE FROM tags WHERE id = ?1")?
            .execute(params![id as i64])?;
        Ok(())
    }

    fn all_tag_links(&self) -> StorageResult<Vec<TagLink>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT tag_id, object_id FROM tag_assignments ORDER BY tag_id, object_id",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(TagLink {
                tag: row.get::<_, i64>(0)? as Id,
                object: row.get::<_, i64>(1)? as Id,
            })
        })?;
        Ok(rows.collect::<Result<Vec<TagLink>, rusqlite::Error>>()?)
    }

    fn tags_of(&self, object: Id) -> StorageResult<Vec<Id>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT tag_id FROM tag_assignments WHERE object_id = ?1 ORDER BY tag_id",
        )?;
        let rows = statement.query_map(params![object as i64], |row| {
            Ok(row.get::<_, i64>(0)? as Id)
        })?;
        Ok(rows.collect::<Result<Vec<Id>, rusqlite::Error>>()?)
    }

    fn objects_tagged(&self, tag: Id) -> StorageResult<Vec<Id>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT object_id FROM tag_assignments WHERE tag_id = ?1 ORDER BY object_id",
        )?;
        let rows = statement.query_map(params![tag as i64], |row| {
            Ok(row.get::<_, i64>(0)? as Id)
        })?;
        Ok(rows.collect::<Result<Vec<Id>, rusqlite::Error>>()?)
    }

    fn has_tag_link(&self, tag: Id, object: Id) -> StorageResult<bool> {
        let found: Option<i64> = self
            .conn
            .prepare_cached(
                "SELECT 1 FROM tag_assignments WHERE tag_id = ?1 AND object_id = ?2",
            )?
            .query_row(params![tag as i64, object as i64], |row| row.get(0))
            .optional()?;
        Ok(found.is_some())
    }

    fn add_tag_link(&mut self, link: TagLink) -> StorageResult<()> {
        self.conn
            .prepare_cached(
                "INSERT OR IGNORE INTO tag_assignments (tag_id, object_id) VALUES (?1, ?2)",
            )?
            .execute(params![link.tag as i64, link.object as i64])?;
        Ok(())
    }

    fn remove_tag_link(&mut self, link: TagLink) -> StorageResult<()> {
        self.conn
            .prepare_cached("DELETE FROM tag_assignments WHERE tag_id = ?1 AND object_id = ?2")?
            .execute(params![link.tag as i64, link.object as i64])?;
        Ok(())
    }

    fn put_asset(&mut self, asset: &Asset) -> StorageResult<()> {
        self.conn.execute(
            "INSERT OR IGNORE INTO assets (id, name, file, width, height, source_path)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                asset.id,
                asset.name,
                asset.file,
                asset.width,
                asset.height,
                asset.source_path
            ],
        )?;
        Ok(())
    }

    fn remove_asset(&mut self, id: &str) -> StorageResult<()> {
        self.conn
            .execute("DELETE FROM assets WHERE id = ?1", params![id])?;
        Ok(())
    }

    fn compact(&mut self) -> StorageResult<()> {
        self.conn
            .execute_batch("VACUUM; PRAGMA wal_checkpoint(TRUNCATE);")?;
        Ok(())
    }

    fn all_assets(&self) -> StorageResult<Vec<Asset>> {
        let mut statement = self
            .conn
            .prepare("SELECT id, name, file, width, height, source_path FROM assets")?;
        let rows = statement.query_map([], |row| {
            Ok(Asset {
                id: row.get(0)?,
                name: row.get(1)?,
                file: row.get(2)?,
                width: row.get(3)?,
                height: row.get(4)?,
                source_path: row.get(5)?,
            })
        })?;
        Ok(rows.collect::<Result<Vec<_>, rusqlite::Error>>()?)
    }

    fn seeded(&self) -> StorageResult<bool> {
        let value: i64 =
            self.conn
                .query_row("SELECT value FROM meta WHERE key = 'seeded'", [], |row| {
                    row.get(0)
                })?;
        Ok(value != 0)
    }

    fn mark_seeded(&mut self) -> StorageResult<()> {
        self.conn
            .execute("UPDATE meta SET value = 1 WHERE key = 'seeded'", [])?;
        Ok(())
    }

    fn setting(&self, key: &str) -> StorageResult<Option<String>> {
        let value = self
            .conn
            .query_row(
                "SELECT value FROM settings WHERE key = ?1",
                params![key],
                |row| row.get::<_, String>(0),
            )
            .optional()?;
        Ok(value)
    }

    fn put_setting(&mut self, key: &str, value: &str) -> StorageResult<()> {
        self.conn.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?;
        Ok(())
    }

    fn settings_with_prefix(&self, prefix: &str) -> StorageResult<Vec<(String, String)>> {
        let mut statement = self.conn.prepare(
            "SELECT key, value FROM settings WHERE substr(key, 1, length(?1)) = ?1 ORDER BY key",
        )?;
        let rows = statement.query_map(params![prefix], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;
        let found = rows.collect::<Result<Vec<_>, rusqlite::Error>>()?;
        Ok(found)
    }

    fn revision(&self) -> StorageResult<u64> {
        let value: Option<i64> = self
            .conn
            .query_row("SELECT value FROM meta WHERE key = 'revision'", [], |row| {
                row.get(0)
            })
            .optional()?;
        Ok(value.unwrap_or(0) as u64)
    }

    fn bump_revision(&mut self) -> StorageResult<()> {
        self.conn.execute(
            "INSERT INTO meta (KEY, value) VALUES ('revision', 1)
             ON CONFLICT(KEY) DO UPDATE SET value = value + 1",
            [],
        )?;
        Ok(())
    }

    fn replace_all_with(
        &mut self,
        objects: Vec<Object>,
        placements: Vec<Placement>,
        tags: Vec<Tag>,
        tag_links: Vec<TagLink>,
        assets: Vec<Asset>,
        settings: Vec<(String, String)>,
    ) -> StorageResult<()> {
        self.begin()?;
        let result = (|| -> StorageResult<()> {
            self.rewrite(&objects, &placements, &tags, &tag_links)?;
            for asset in &assets {
                self.put_asset(asset)?;
            }
            for (key, value) in &settings {
                self.put_setting(key, value)?;
            }
            self.bump_revision()
        })();
        match result {
            Ok(()) => self.commit(),
            Err(error) => {
                let _ = self.rollback();
                Err(error)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::edits::Library;
    use crate::model::ROOT_ID;

    fn rect() -> Rect {
        Rect {
            x: 0.0,
            y: 0.0,
            width: 10.0,
            height: 10.0,
        }
    }

    fn open(path: &Path) -> Library<SqliteStorage> {
        Library::new(SqliteStorage::open(path).unwrap()).unwrap()
    }

    fn highest(library: &Library<SqliteStorage>) -> Id {
        let snapshot = library.snapshot().unwrap();
        highest_id(&snapshot.objects, &snapshot.placements)
    }

    fn version_of(storage: &SqliteStorage) -> i64 {
        storage
            .conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap()
    }

    #[test]
    fn a_fresh_database_is_at_the_latest_schema() {
        let storage = SqliteStorage::in_memory().unwrap();
        assert_eq!(version_of(&storage), MIGRATIONS.len() as i64);
    }

    #[test]
    fn reopening_an_up_to_date_database_changes_nothing() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        drop(SqliteStorage::open(&path).unwrap());
        let storage = SqliteStorage::open(&path).unwrap();
        assert_eq!(version_of(&storage), MIGRATIONS.len() as i64);
        // Nothing to upgrade, so nothing is copied aside
        assert!(!dir.path().join("library.db.v1.bak").exists());
    }

    #[test]
    fn a_library_from_a_newer_version_is_refused() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        drop(SqliteStorage::open(&path).unwrap());
        Connection::open(&path)
            .unwrap()
            .execute_batch("PRAGMA user_version = 99")
            .unwrap();
        let error = SqliteStorage::open(&path).err().unwrap();
        assert!(error.0.contains("newer version"), "{error}");
    }

    #[test]
    fn an_older_library_is_upgraded_and_kept_aside() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        let steps = [
            "CREATE TABLE t (a INTEGER); INSERT INTO t VALUES (1);",
            "ALTER TABLE t ADD COLUMN b INTEGER NOT NULL DEFAULT 7;",
        ];
        {
            // A library as the first release left it
            let mut conn = Connection::open(&path).unwrap();
            migrate(&mut conn, &steps[..1]).unwrap();
        }
        {
            let mut conn = Connection::open(&path).unwrap();
            backup_before_migrating(&conn, &path, steps.len()).unwrap();
            migrate(&mut conn, &steps).unwrap();
            let b: i64 = conn
                .query_row("SELECT b FROM t", [], |row| row.get(0))
                .unwrap();
            assert_eq!(b, 7);
            let version: i64 = conn
                .query_row("PRAGMA user_version", [], |row| row.get(0))
                .unwrap();
            assert_eq!(version, 2);
        }
        // The copy is the library as it was: it has the row, and not the new column
        let old = Connection::open(dir.path().join("library.db.v1.bak")).unwrap();
        let a: i64 = old
            .query_row("SELECT a FROM t", [], |row| row.get(0))
            .unwrap();
        assert_eq!(a, 1);
        assert!(old.prepare("SELECT b FROM t").is_err());
    }

    #[test]
    fn saved_work_survives_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        let moved = Rect {
            x: 50.0,
            y: 20.0,
            width: 30.0,
            height: 15.0,
        };
        {
            let mut library = open(&path);
            library.create_space(ROOT_ID, "Campaign", rect()).unwrap();
            let placement = library.snapshot().unwrap().placements[0].id;
            library.set_rect(placement, moved).unwrap();
        }
        let library = open(&path);
        let snapshot = library.snapshot().unwrap();
        assert_eq!(snapshot.objects.len(), 2);
        assert!(snapshot.objects.iter().any(|o| o.title == "Campaign"));
        assert_eq!(snapshot.placements.len(), 1);
        assert_eq!(snapshot.placements[0].rect, moved);
        // History is per session
        assert!(!snapshot.can_undo && !snapshot.can_redo);
    }

    #[test]
    fn colors_survive_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        {
            let mut library = open(&path);
            library.set_background(ROOT_ID, Some("#102030")).unwrap();
            library.set_border(ROOT_ID, Some("#fedcba")).unwrap();
        }
        let snapshot = open(&path).snapshot().unwrap();
        let home = snapshot.objects.iter().find(|o| o.id == ROOT_ID).unwrap();
        assert_eq!(home.background.as_deref(), Some("#102030"));
        assert_eq!(home.border.as_deref(), Some("#fedcba"));
    }

    #[test]
    fn rotation_and_crop_survive_a_restart() {
        use crate::model::Crop;
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        let crop = Crop {
            x: 0.1,
            y: 0.2,
            width: 0.5,
            height: 0.6,
        };
        let image = {
            let mut library = open(&path);
            library
                .create_image(ROOT_ID, "photo", "a", rect())
                .unwrap();
            let image = library.snapshot().unwrap().placements[0].id;
            library.set_rotation(image, 90.0).unwrap();
            library.set_crop(image, Some(crop)).unwrap();
            image
        };
        let snapshot = open(&path).snapshot().unwrap();
        let saved = snapshot.placements.iter().find(|p| p.id == image).unwrap();
        assert_eq!(saved.rotation, 90.0);
        assert_eq!(saved.crop, Some(crop));
    }

    #[test]
    fn tags_survive_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        {
            let mut library = open(&path);
            library.create_space(ROOT_ID, "A", rect()).unwrap();
            let space = library
                .snapshot()
                .unwrap()
                .objects
                .iter()
                .find(|o| o.title == "A")
                .unwrap()
                .id;
            library.tag_objects("Moodboard", &[space]).unwrap();
        }
        let snapshot = open(&path).snapshot().unwrap();
        assert_eq!(snapshot.tags.len(), 1);
        assert_eq!(snapshot.tags[0].name, "Moodboard");
        assert_eq!(snapshot.tag_links.len(), 1);
    }

    #[test]
    fn settings_survive_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        {
            let mut library = open(&path);
            assert_eq!(library.setting("session").unwrap(), None);
            library.put_setting("session", "{\"a\":1}").unwrap();
            library.put_setting("session", "{\"a\":2}").unwrap();
        }
        let library = open(&path);
        assert_eq!(
            library.setting("session").unwrap().as_deref(),
            Some("{\"a\":2}")
        );
    }

    #[test]
    fn undone_work_stays_undone_after_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        {
            let mut library = open(&path);
            library.create_space(ROOT_ID, "Gone", rect()).unwrap();
            library.undo().unwrap();
        }
        let snapshot = open(&path).snapshot().unwrap();
        assert_eq!(snapshot.objects.len(), 1);
        assert!(snapshot.placements.is_empty());
    }

    #[test]
    fn ids_are_never_reused_across_restarts() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        let used = {
            let mut library = open(&path);
            library.create_space(ROOT_ID, "First", rect()).unwrap();
            let used = highest(&library);
            library.undo().unwrap();
            used
        };
        let mut library = open(&path);
        library.create_space(ROOT_ID, "Second", rect()).unwrap();
        assert!(highest(&library) > used);
    }

    #[test]
    fn an_unfinished_action_is_not_saved() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        {
            let mut storage = SqliteStorage::open(&path).unwrap();
            storage.begin().unwrap();
            storage
                .put_object(Object::new(50, ObjectKind::Space, "Ghost"))
                .unwrap();
            // Dropped without a commit, as in a forced quit
        }
        let storage = SqliteStorage::open(&path).unwrap();
        assert!(storage.object(50).unwrap().is_none());
    }

    #[test]
    fn the_trash_survives_a_restart() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        let (object, placement) = {
            let mut library = open(&path);
            library.create_space(ROOT_ID, "Gone", rect()).unwrap();
            let placement = library.snapshot().unwrap().placements[0].clone();
            library.delete_placement(placement.id).unwrap();
            (placement.object, placement.id)
        };
        let snapshot = open(&path).snapshot().unwrap();
        let trash = snapshot
            .objects
            .iter()
            .find(|o| o.trash)
            .expect("a trash space");
        let held = snapshot
            .placements
            .iter()
            .find(|p| p.id == placement)
            .unwrap();
        assert_eq!(held.space, trash.id);
        assert_eq!(held.object, object);
        assert!(!snapshot.placements.iter().any(|p| p.space == ROOT_ID));
    }

    #[test]
    fn a_failed_restore_leaves_the_library_alone() {
        let mut storage = SqliteStorage::in_memory().unwrap();
        storage
            .put_object(Object::new(1, ObjectKind::Space, "Home"))
            .unwrap();
        // A placement pointing at an object that does not exist breaks the foreign key
        let bad = Placement {
            id: 5,
            space: 1,
            object: 404,
            rect: rect(),
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
            };
        let home = Object::new(1, ObjectKind::Space, "Replaced");
        assert!(storage.replace_all(vec![home], vec![bad]).is_err());
        assert_eq!(storage.object(1).unwrap().unwrap().title, "Home");
    }

    #[test]
    fn a_restore_keeps_the_tags() {
        let mut storage = SqliteStorage::in_memory().unwrap();
        let home = Object::new(1, ObjectKind::Space, "Home");
        let board = Object::new(2, ObjectKind::Space, "Board");
        let tag = Tag {
            id: 3,
            name: "Moodboard".into(),
            parent: None,
            project: None,
        };
        storage
            .replace_all_with(
                vec![home, board],
                Vec::new(),
                vec![tag.clone()],
                vec![TagLink { tag: 3, object: 2 }],
                Vec::new(),
                Vec::new(),
            )
            .unwrap();
        assert_eq!(storage.all_tags().unwrap(), vec![tag]);
        assert_eq!(
            storage.all_tag_links().unwrap(),
            vec![TagLink { tag: 3, object: 2 }]
        );
        // New ids stay above the tag's
        assert!(storage.next_id().unwrap() > 3);
    }
}
