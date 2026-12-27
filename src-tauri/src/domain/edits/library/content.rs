//! Changes to imported content itself. None of these is an undo step: like an import, they
//! change the library of files, not what is on a canvas.

use super::*;
use sha2::{Digest, Sha256};

const MAX_CONTENT_NAME: usize = 200;

impl<S: Storage> Library<S> {
    fn content(&self, id: &str) -> Result<Asset, EditError> {
        self.storage
            .all_assets()?
            .into_iter()
            .find(|asset| asset.id == id)
            .ok_or_else(|| EditError::Refused("that content is no longer here".into()))
    }

    /// Runs several storage writes as one, and counts them as a change for backups.
    fn write_content(
        &mut self,
        write: impl FnOnce(&mut S) -> Result<(), EditError>,
    ) -> Result<(), EditError> {
        self.storage.begin()?;
        let done = write(&mut self.storage).and_then(|()| {
            self.storage.bump_revision()?;
            Ok(self.storage.commit()?)
        });
        if done.is_err() {
            let _ = self.storage.rollback();
        }
        done
    }

    /// Adds newly imported content, or returns the record already held for it, so that a
    /// name or a relink made earlier survives importing the same file again.
    pub fn adopt(&mut self, mut found: Asset) -> Result<Asset, EditError> {
        let all = self.storage.all_assets()?;
        let same = all.iter().find(|held| {
            if found.live {
                held.live && held.source_path == found.source_path
            } else {
                held.id == found.id
            }
        });
        if let Some(held) = same {
            return Ok(held.clone());
        }
        // A relinked item still has the id made from its old path, so this file needs another
        let mut salt = 0u32;
        while all.iter().any(|held| held.id == found.id) {
            salt += 1;
            let key = format!("live\0{}\0{salt}", found.source_path);
            let id = format!("{:x}", Sha256::digest(key.as_bytes()));
            found.file = found.file.replacen(&found.id, &id, 1);
            found.id = id;
        }
        self.storage.put_asset(&found)?;
        Ok(found)
    }

    pub fn rename_content(&mut self, id: &str, name: &str) -> Result<Asset, EditError> {
        let name = name.trim();
        if name.is_empty() || name.chars().count() > MAX_CONTENT_NAME {
            return Err(EditError::Refused("that name is empty or too long".into()));
        }
        let mut asset = self.content(id)?;
        asset.name = name.to_string();
        self.write_content(|storage| {
            storage.remove_asset(id)?;
            Ok(storage.put_asset(&asset)?)
        })?;
        Ok(asset)
    }

    /// Points live content at another file. It keeps its id, so every use follows. With
    /// `take_name` the content is also renamed after the new file.
    pub fn relink_content(
        &mut self,
        id: &str,
        found: Asset,
        take_name: bool,
    ) -> Result<Asset, EditError> {
        let mut asset = self.content(id)?;
        if !asset.live {
            return Err(EditError::Refused(
                "only live content can be relinked".into(),
            ));
        }
        if self
            .storage
            .all_assets()?
            .iter()
            .any(|held| held.id != id && held.live && held.source_path == found.source_path)
        {
            return Err(EditError::Refused(
                "that file is already in your content".into(),
            ));
        }
        let extension = found.file.rsplit('.').next().unwrap_or("png");
        asset.file = format!("{id}.{extension}");
        asset.width = found.width;
        asset.height = found.height;
        asset.source_path = found.source_path;
        if take_name {
            asset.name = found.name;
        }
        self.write_content(|storage| {
            storage.remove_asset(id)?;
            Ok(storage.put_asset(&asset)?)
        })?;
        Ok(asset)
    }

    /// Replaces live content with a clone of it everywhere it is used. A clone's id is the
    /// hash of its bytes, so uses have to move to the new id. Older undo steps name the old
    /// one, so the history is cleared.
    pub fn convert_to_clone(&mut self, id: &str, mut copy: Asset) -> Result<Asset, EditError> {
        let old = self.content(id)?;
        if !old.live || copy.live {
            return Err(EditError::Refused(
                "only live content can be converted".into(),
            ));
        }
        let held = self
            .storage
            .all_assets()?
            .into_iter()
            .find(|asset| asset.id == copy.id);
        let is_new = held.is_none();
        match held {
            Some(held) => copy = held,
            None => copy.name = old.name,
        }
        let objects = self.storage.all_objects()?;
        self.write_content(|storage| {
            if is_new {
                storage.put_asset(&copy)?;
            }
            for mut object in objects {
                let mut changed = false;
                if let ObjectKind::Image { asset_id } | ObjectKind::Document { asset_id } =
                    &mut object.kind
                    && asset_id == id
                {
                    *asset_id = copy.id.clone();
                    changed = true;
                }
                if object.cover.as_deref() == Some(id) {
                    object.cover = Some(copy.id.clone());
                    changed = true;
                }
                for item in object.thumb_items.iter_mut().filter(|item| *item == id) {
                    *item = copy.id.clone();
                    changed = true;
                }
                if changed {
                    storage.put_object(object)?;
                }
            }
            Ok(storage.remove_asset(id)?)
        })?;
        self.undo.clear();
        self.redo.clear();
        Ok(copy)
    }

    /// Forgets the listed content that nothing uses, and returns it. Anything on a canvas,
    /// in the Trash, used as a thumbnail or named by an undo step stays.
    pub fn remove_content(&mut self, ids: &[String]) -> Result<Vec<Asset>, EditError> {
        let objects = self.storage.all_objects()?;
        let history: String = self
            .undo
            .iter()
            .chain(&self.redo)
            .filter_map(|step| serde_json::to_string(&step.edits).ok())
            .collect();
        let used = |id: &str| {
            history.contains(id)
                || objects.iter().any(|object| {
                    matches!(&object.kind, ObjectKind::Image { asset_id } | ObjectKind::Document { asset_id } if asset_id == id)
                        || object.cover.as_deref() == Some(id)
                        || object.thumb_items.iter().any(|item| item == id)
                })
        };
        let removed: Vec<Asset> = self
            .storage
            .all_assets()?
            .into_iter()
            .filter(|asset| ids.contains(&asset.id) && !used(&asset.id))
            .collect();
        self.write_content(|storage| {
            for asset in &removed {
                storage.remove_asset(&asset.id)?;
            }
            Ok(())
        })?;
        Ok(removed)
    }
}
