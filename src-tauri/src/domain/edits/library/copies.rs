use super::*;

impl<S: Storage> Library<S> {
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
    pub(crate) fn clone_object(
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
    pub(crate) fn copied_pile(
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

    /// Breaks links: each placement given gets its own copy of the object, and stays where and
    /// how it is. The other appearances keep sharing the old one. One undo step.
    pub fn make_original(&mut self, placements: &[Id]) -> Result<Applied, EditError> {
        let trash = self.trash_id()?;
        let mut edits = Vec::new();
        for &id in placements {
            let source = self
                .storage
                .placement(id)?
                .ok_or(EditError::Missing(id))?;
            if Some(source.space) == trash {
                return Err(EditError::Invalid(
                    "restore it from the Trash first".into(),
                ));
            }
            // A memo each, so two links to one thing become two separate things
            let mut memo = HashMap::new();
            let object = self.clone_object(source.object, &mut memo, &mut edits)?;
            let mut own = source.clone();
            own.object = object;
            // Removed and added again under the same id, so it stays selected
            edits.push(Edit::RemovePlacement { placement: source });
            edits.push(Edit::AddPlacement { placement: own });
        }
        self.commit("Make original", edits)
    }
}
