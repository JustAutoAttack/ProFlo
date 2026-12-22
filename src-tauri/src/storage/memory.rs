use super::{Storage, StorageResult, highest_id};
use crate::domain::model::{Asset, Id, Object, Placement, ROOT_ID, Tag, TagLink};
use std::collections::{HashMap, HashSet};

pub struct MemoryStorage {
    objects: HashMap<Id, Object>,
    placements: HashMap<Id, Placement>,
    settings: HashMap<String, String>,
    assets: HashMap<String, Asset>,
    tags: HashMap<Id, Tag>,
    tag_links: HashSet<TagLink>,
    next: Id,
    seeded: bool,
    revision: u64,
}

impl MemoryStorage {
    pub fn new() -> Self {
        Self {
            objects: HashMap::new(),
            placements: HashMap::new(),
            settings: HashMap::new(),
            assets: HashMap::new(),
            tags: HashMap::new(),
            tag_links: HashSet::new(),
            next: ROOT_ID + 1,
            seeded: false,
            revision: 0,
        }
    }
}

impl Default for MemoryStorage {
    fn default() -> Self {
        Self::new()
    }
}

fn sorted(mut placements: Vec<Placement>) -> Vec<Placement> {
    placements.sort_by_key(|p| p.id);
    placements
}

impl Storage for MemoryStorage {
    fn next_id(&mut self) -> StorageResult<Id> {
        let id = self.next;
        self.next += 1;
        Ok(id)
    }

    fn object(&self, id: Id) -> StorageResult<Option<Object>> {
        Ok(self.objects.get(&id).cloned())
    }

    fn placement(&self, id: Id) -> StorageResult<Option<Placement>> {
        Ok(self.placements.get(&id).cloned())
    }

    fn placements_in(&self, space: Id) -> StorageResult<Vec<Placement>> {
        Ok(sorted(
            self.placements
                .values()
                .filter(|p| p.space == space)
                .cloned()
                .collect(),
        ))
    }

    fn placements_of(&self, object: Id) -> StorageResult<Vec<Placement>> {
        Ok(sorted(
            self.placements
                .values()
                .filter(|p| p.object == object)
                .cloned()
                .collect(),
        ))
    }

    fn all_objects(&self) -> StorageResult<Vec<Object>> {
        let mut objects: Vec<Object> = self.objects.values().cloned().collect();
        objects.sort_by_key(|o| o.id);
        Ok(objects)
    }

    fn put_object(&mut self, object: Object) -> StorageResult<()> {
        self.objects.insert(object.id, object);
        Ok(())
    }

    fn remove_object(&mut self, id: Id) -> StorageResult<()> {
        self.objects.remove(&id);
        Ok(())
    }

    fn put_placement(&mut self, placement: Placement) -> StorageResult<()> {
        self.placements.insert(placement.id, placement);
        Ok(())
    }

    fn remove_placement(&mut self, id: Id) -> StorageResult<()> {
        self.placements.remove(&id);
        Ok(())
    }

    fn all_placements(&self) -> StorageResult<Vec<Placement>> {
        Ok(sorted(self.placements.values().cloned().collect()))
    }

    fn tag(&self, id: Id) -> StorageResult<Option<Tag>> {
        Ok(self.tags.get(&id).cloned())
    }

    fn all_tags(&self) -> StorageResult<Vec<Tag>> {
        let mut tags: Vec<Tag> = self.tags.values().cloned().collect();
        tags.sort_by_key(|tag| tag.id);
        Ok(tags)
    }

    fn put_tag(&mut self, tag: Tag) -> StorageResult<()> {
        self.tags.insert(tag.id, tag);
        Ok(())
    }

    fn remove_tag(&mut self, id: Id) -> StorageResult<()> {
        self.tags.remove(&id);
        self.tag_links.retain(|link| link.tag != id);
        Ok(())
    }

    fn all_tag_links(&self) -> StorageResult<Vec<TagLink>> {
        let mut links: Vec<TagLink> = self.tag_links.iter().copied().collect();
        links.sort_by_key(|link| (link.tag, link.object));
        Ok(links)
    }

    fn tags_of(&self, object: Id) -> StorageResult<Vec<Id>> {
        let mut tags: Vec<Id> = self
            .tag_links
            .iter()
            .filter(|link| link.object == object)
            .map(|link| link.tag)
            .collect();
        tags.sort_unstable();
        Ok(tags)
    }

    fn objects_tagged(&self, tag: Id) -> StorageResult<Vec<Id>> {
        let mut objects: Vec<Id> = self
            .tag_links
            .iter()
            .filter(|link| link.tag == tag)
            .map(|link| link.object)
            .collect();
        objects.sort_unstable();
        Ok(objects)
    }

    fn has_tag_link(&self, tag: Id, object: Id) -> StorageResult<bool> {
        Ok(self.tag_links.contains(&TagLink { tag, object }))
    }

    fn add_tag_link(&mut self, link: TagLink) -> StorageResult<()> {
        self.tag_links.insert(link);
        Ok(())
    }

    fn remove_tag_link(&mut self, link: TagLink) -> StorageResult<()> {
        self.tag_links.remove(&link);
        Ok(())
    }

    fn put_asset(&mut self, asset: &Asset) -> StorageResult<()> {
        self.assets.insert(asset.id.clone(), asset.clone());
        Ok(())
    }

    fn remove_asset(&mut self, id: &str) -> StorageResult<()> {
        self.assets.remove(id);
        Ok(())
    }

    fn all_assets(&self) -> StorageResult<Vec<Asset>> {
        Ok(self.assets.values().cloned().collect())
    }

    fn seeded(&self) -> StorageResult<bool> {
        Ok(self.seeded)
    }

    fn mark_seeded(&mut self) -> StorageResult<()> {
        self.seeded = true;
        Ok(())
    }

    fn setting(&self, key: &str) -> StorageResult<Option<String>> {
        Ok(self.settings.get(key).cloned())
    }

    fn put_setting(&mut self, key: &str, value: &str) -> StorageResult<()> {
        self.settings.insert(key.to_string(), value.to_string());
        Ok(())
    }

    fn settings_with_prefix(&self, prefix: &str) -> StorageResult<Vec<(String, String)>> {
        let mut found: Vec<(String, String)> = self
            .settings
            .iter()
            .filter(|(key, _)| key.starts_with(prefix))
            .map(|(key, value)| (key.clone(), value.clone()))
            .collect();
        found.sort();
        Ok(found)
    }

    fn revision(&self) -> StorageResult<u64> {
        Ok(self.revision)
    }

    fn bump_revision(&mut self) -> StorageResult<()> {
        self.revision += 1;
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
        let top = highest_id(&objects, &placements)
            .max(tags.iter().map(|tag| tag.id).max().unwrap_or(0));
        self.next = self.next.max(top + 1);
        self.tags = tags.into_iter().map(|tag| (tag.id, tag)).collect();
        self.tag_links = tag_links.into_iter().collect();
        self.objects = objects.into_iter().map(|o| (o.id, o)).collect();
        self.placements = placements.into_iter().map(|p| (p.id, p)).collect();
        for asset in assets {
            self.assets.entry(asset.id.clone()).or_insert(asset);
        }
        for (key, value) in settings {
            self.settings.insert(key, value);
        }
        self.seeded = true;
        self.revision += 1;
        Ok(())
    }
}
