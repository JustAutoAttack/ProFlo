use super::*;

impl<S: Storage> Library<S> {
    /// The hidden space that holds deleted items, if anything has been deleted yet.
    pub(crate) fn trash_id(&self) -> Result<Option<Id>, EditError> {
        Ok(self
            .storage
            .all_objects()?
            .into_iter()
            .find(|object| object.trash)
            .map(|object| object.id))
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
                to: self.storage.next_order()?,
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
                    to: self.storage.next_order()?,
                });
            }
        }
        self.commit("Restore", edits)
    }

    /// Removes placements for good, along with every object that can then no longer be reached
    /// from the global space or from what is left in the Trash. Permanent: clears undo history.
    pub(crate) fn purge(
        &mut self,
        label: &str,
        removed: Vec<Placement>,
    ) -> Result<Applied, EditError> {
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
            if let ObjectKind::Image { asset_id } | ObjectKind::Document { asset_id } = &object.kind
            {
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

    /// Forgets every image that is not in `listed`, and returns them. For right after a
    /// restore, when there is no history that could need them.
    pub fn drop_assets_except(
        &mut self,
        listed: &HashSet<String>,
    ) -> Result<Vec<Asset>, EditError> {
        let dropped: Vec<Asset> = self
            .storage
            .all_assets()?
            .into_iter()
            .filter(|asset| !listed.contains(&asset.id))
            .collect();
        for asset in &dropped {
            self.storage.remove_asset(&asset.id)?;
        }
        Ok(dropped)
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
}
