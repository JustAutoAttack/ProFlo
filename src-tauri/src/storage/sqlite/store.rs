use super::*;

impl Storage for SqliteStorage {
    fn next_order(&mut self) -> StorageResult<i64> {
        let order: i64 = self.conn.query_row(
            "UPDATE meta SET value = value + 1 WHERE key = 'next_order' RETURNING value - 1",
            [],
            |row| row.get(0),
        )?;
        Ok(order)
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
            .query_row(params![id.to_string()], object_from_row)
            .optional()?;
        Ok(object)
    }

    fn placement(&self, id: Id) -> StorageResult<Option<Placement>> {
        let sql = format!("{SELECT_PLACEMENT} WHERE id = ?1");
        let placement = self
            .conn
            .prepare_cached(&sql)?
            .query_row(params![id.to_string()], placement_from_row)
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
            .execute(params![id.to_string()])?;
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
            .execute(params![id.to_string()])?;
        Ok(())
    }

    fn tag(&self, id: Id) -> StorageResult<Option<Tag>> {
        let tag = self
            .conn
            .prepare_cached("SELECT id, name, parent_id, project_id FROM tags WHERE id = ?1")?
            .query_row(params![id.to_string()], tag_from_row)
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
                tag.id.to_string(),
                tag.name,
                tag.parent.map(|parent| parent.to_string()),
                tag.project.map(|project| project.to_string()),
            ])?;
        Ok(())
    }

    fn remove_tag(&mut self, id: Id) -> StorageResult<()> {
        self.conn
            .prepare_cached("DELETE FROM tags WHERE id = ?1")?
            .execute(params![id.to_string()])?;
        Ok(())
    }

    fn all_tag_links(&self) -> StorageResult<Vec<TagLink>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT tag_id, object_id FROM tag_assignments ORDER BY tag_id, object_id",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(TagLink {
                tag: id_at(row, 0)?,
                object: id_at(row, 1)?,
            })
        })?;
        Ok(rows.collect::<Result<Vec<TagLink>, rusqlite::Error>>()?)
    }

    fn tags_of(&self, object: Id) -> StorageResult<Vec<Id>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT tag_id FROM tag_assignments WHERE object_id = ?1 ORDER BY tag_id",
        )?;
        let rows = statement.query_map(params![object.to_string()], |row| {
            id_at(row, 0)
        })?;
        Ok(rows.collect::<Result<Vec<Id>, rusqlite::Error>>()?)
    }

    fn objects_tagged(&self, tag: Id) -> StorageResult<Vec<Id>> {
        let mut statement = self.conn.prepare_cached(
            "SELECT object_id FROM tag_assignments WHERE tag_id = ?1 ORDER BY object_id",
        )?;
        let rows = statement.query_map(params![tag.to_string()], |row| {
            id_at(row, 0)
        })?;
        Ok(rows.collect::<Result<Vec<Id>, rusqlite::Error>>()?)
    }

    fn has_tag_link(&self, tag: Id, object: Id) -> StorageResult<bool> {
        let found: Option<i64> = self
            .conn
            .prepare_cached(
                "SELECT 1 FROM tag_assignments WHERE tag_id = ?1 AND object_id = ?2",
            )?
            .query_row(params![tag.to_string(), object.to_string()], |row| row.get(0))
            .optional()?;
        Ok(found.is_some())
    }

    fn add_tag_link(&mut self, link: TagLink) -> StorageResult<()> {
        self.conn
            .prepare_cached(
                "INSERT OR IGNORE INTO tag_assignments (tag_id, object_id) VALUES (?1, ?2)",
            )?
            .execute(params![link.tag.to_string(), link.object.to_string()])?;
        Ok(())
    }

    fn remove_tag_link(&mut self, link: TagLink) -> StorageResult<()> {
        self.conn
            .prepare_cached("DELETE FROM tag_assignments WHERE tag_id = ?1 AND object_id = ?2")?
            .execute(params![link.tag.to_string(), link.object.to_string()])?;
        Ok(())
    }

    fn put_asset(&mut self, asset: &Asset) -> StorageResult<()> {
        self.conn.execute(
            "INSERT INTO assets (id, name, file, width, height, source_path, live)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT (id) DO UPDATE SET width = excluded.width, height = excluded.height",
            params![
                asset.id,
                asset.name,
                asset.file,
                asset.width,
                asset.height,
                asset.source_path,
                asset.live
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
            .prepare("SELECT id, name, file, width, height, source_path, live FROM assets")?;
        let rows = statement.query_map([], |row| {
            Ok(Asset {
                id: row.get(0)?,
                name: row.get(1)?,
                file: row.get(2)?,
                width: row.get(3)?,
                height: row.get(4)?,
                source_path: row.get(5)?,
                live: row.get(6)?,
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
