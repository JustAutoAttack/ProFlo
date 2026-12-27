use super::*;

impl<S: Storage> Library<S> {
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
    pub(crate) fn live_roots(&self) -> Result<Vec<Id>, EditError> {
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

    /// Replaces the whole library with the given content, for restoring a backup. Checks it
    /// first and changes nothing if it is not valid. Clears undo history, because the edits
    /// it holds no longer describe this library.
    #[cfg_attr(not(test), allow(dead_code))]
    pub fn restore(
        &mut self,
        objects: Vec<Object>,
        mut placements: Vec<Placement>,
    ) -> Result<Snapshot, EditError> {
        validate_library(&objects, &placements)?;
        number_orders(&mut placements);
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
        mut placements: Vec<Placement>,
        tags: Vec<crate::domain::model::Tag>,
        tag_links: Vec<crate::domain::model::TagLink>,
        assets: Vec<Asset>,
        settings: Vec<(String, String)>,
    ) -> Result<Snapshot, EditError> {
        validate_library(&objects, &placements)?;
        number_orders(&mut placements);
        self.storage
            .replace_all_with(objects, placements, tags, tag_links, assets, settings)?;
        self.undo.clear();
        self.redo.clear();
        self.snapshot()
    }

    /// Everything a project file holds: the project, all that can be reached from it, the
    /// images those use, and the tags on them. Changes nothing.
    pub fn export_project(
        &self,
        project: Id,
    ) -> Result<crate::files::project::ProjectData, EditError> {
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
            if let ObjectKind::Image { asset_id } | ObjectKind::Document { asset_id } = &object.kind
            {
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
                // Live content is its path, so that one has to travel
                if !asset.live {
                    asset.source_path = "imported project".to_string();
                }
                asset
            })
            .collect();

        let tag_links: Vec<crate::domain::model::TagLink> = self
            .storage
            .all_tag_links()?
            .into_iter()
            .filter(|link| inside.contains(&link.object))
            .collect();
        let used_tags: HashSet<Id> = tag_links.iter().map(|link| link.tag).collect();
        let tags: Vec<crate::domain::model::Tag> = self
            .storage
            .all_tags()?
            .into_iter()
            .filter(|tag| used_tags.contains(&tag.id))
            .collect();

        Ok(crate::files::project::ProjectData {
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
    pub(crate) fn fresh_group(
        &mut self,
        groups: &mut HashMap<Id, Id>,
        old: Id,
    ) -> Result<Id, EditError> {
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
        data: crate::files::project::ProjectData,
    ) -> Result<Applied, EditError> {
        crate::files::project::validate(&data)?;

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
        let title = crate::files::project::free_name(&base, &taken);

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
                renamed.name = crate::files::project::free_name(&wanted, &taken);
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
                    tag: crate::domain::model::Tag {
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
                Some(old) => Some(crate::domain::model::Pile {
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
                return Err(EditError::Invalid(
                    "a placement points outside the file".into(),
                ));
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
}

/// Gives placements without a stacking order one, in the order given.
fn number_orders(placements: &mut [Placement]) {
    let mut order = crate::storage::highest_order(placements);
    for placement in placements
        .iter_mut()
        .filter(|placement| placement.order == 0)
    {
        order += 1;
        placement.order = order;
    }
}
