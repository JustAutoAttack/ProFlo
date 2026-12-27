use super::*;

impl<S: Storage> Library<S> {
    /// A space that things may be placed in: it exists, is a space, and is not the Trash.
    pub(crate) fn ensure_target(&self, space: Id) -> Result<(), EditError> {
        match self.storage.object(space)? {
            None => Err(EditError::Missing(space)),
            Some(object) if !matches!(object.kind, ObjectKind::Space) => {
                Err(EditError::NotASpace(space))
            }
            Some(object) if object.trash => Err(EditError::Invalid(
                "nothing can be placed in the Trash directly: delete it instead".into(),
            )),
            Some(_) => Ok(()),
        }
    }

    /// Moves a space's contents into the space around it and removes the empty frame, as one
    /// undo step. The contents keep their sizes and layout, and their top-left corner goes
    /// where the frame's top-left was. They are drawn above everything else there.
    pub fn dissolve_space(&mut self, placement: Id) -> Result<Applied, EditError> {
        let frame = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let object = self
            .storage
            .object(frame.object)?
            .ok_or(EditError::Missing(frame.object))?;
        if !matches!(object.kind, ObjectKind::Space) {
            return Err(EditError::NotASpace(object.id));
        }
        if self.storage.placements_of(object.id)?.len() > 1 {
            return Err(EditError::Invalid(
                "this space appears in more than one place, so its contents cannot be moved out"
                    .into(),
            ));
        }
        let mut members = self.storage.placements_in(object.id)?;
        members.sort_by_key(|member| (member.stack(), member.id));

        let mut edits = Vec::new();
        if !members.is_empty() {
            let left = members
                .iter()
                .map(|m| m.rect.x)
                .fold(f64::INFINITY, f64::min);
            let top = members
                .iter()
                .map(|m| m.rect.y)
                .fold(f64::INFINITY, f64::min);
            let dx = frame.rect.x - left;
            let dy = frame.rect.y - top;
            for member in &members {
                if self.is_inside(member.object, frame.space)? {
                    return Err(EditError::WouldNest(member.object));
                }
                edits.push(Edit::SetSpace {
                    placement: member.id,
                    from: member.space,
                    to: frame.space,
                });
                edits.push(Edit::SetRect {
                    placement: member.id,
                    from: member.rect,
                    to: Rect {
                        x: member.rect.x + dx,
                        y: member.rect.y + dy,
                        ..member.rect
                    },
                });
                edits.push(Edit::SetOrder {
                    placement: member.id,
                    from: member.order,
                    to: self.storage.next_order()?,
                });
            }
        }
        edits.push(Edit::RemovePlacement { placement: frame });
        self.untag_all(object.id, &mut edits)?;
        edits.push(Edit::RemoveObject { object });
        self.commit("Move contents out", edits)
    }

    /// Binds placements of one space so they move together. Fewer than two does nothing.
    pub fn group(&mut self, placements: &[Id]) -> Result<Applied, EditError> {
        let group = self.storage.next_id()?;
        let mut edits = Vec::new();
        let mut space: Option<Id> = None;
        for &id in placements {
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            match space {
                None => space = Some(current.space),
                Some(existing) if existing != current.space => {
                    return Err(EditError::DifferentSpaces);
                }
                Some(_) => {}
            }
            edits.push(Edit::SetGroup {
                placement: id,
                from: current.group,
                to: Some(group),
            });
        }
        if edits.len() < 2 {
            edits.clear();
        }
        self.commit("Group", edits)
    }

    /// Piles placements at the positions given and groups them, remembering where each was.
    /// Members of an earlier stack keep what that stack remembered. One undo step.
    pub fn pile_up(&mut self, changes: &[PlacementRect]) -> Result<Applied, EditError> {
        if changes.len() < 2 {
            return self.commit("Stack", Vec::new());
        }
        let group = self.storage.next_id()?;
        let mut edits = Vec::new();
        let mut space: Option<Id> = None;
        for change in changes {
            let id = change.placement;
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            match space {
                None => {
                    self.ensure_target(current.space)?;
                    space = Some(current.space);
                }
                Some(existing) if existing != current.space => {
                    return Err(EditError::DifferentSpaces);
                }
                Some(_) => {}
            }
            let (x, y, before) = match current.pile {
                Some(pile) => (
                    current.rect.x + pile.dx,
                    current.rect.y + pile.dy,
                    pile.group,
                ),
                None => (current.rect.x, current.rect.y, current.group),
            };
            if current.rect != change.rect {
                edits.push(Edit::SetRect {
                    placement: id,
                    from: current.rect,
                    to: change.rect,
                });
            }
            edits.push(Edit::SetGroup {
                placement: id,
                from: current.group,
                to: Some(group),
            });
            edits.push(Edit::SetPile {
                placement: id,
                from: current.pile,
                to: Some(Pile {
                    dx: x - change.rect.x,
                    dy: y - change.rect.y,
                    group: before,
                }),
            });
        }
        self.commit("Stack", edits)
    }

    /// Breaks every group that any of the placements belongs to.
    pub fn ungroup(&mut self, placements: &[Id]) -> Result<Applied, EditError> {
        let mut targets: Vec<Placement> = Vec::new();
        for &id in placements {
            let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
            let Some(group) = current.group else { continue };
            for member in self.storage.placements_in(current.space)? {
                if member.group == Some(group) && !targets.iter().any(|t| t.id == member.id) {
                    targets.push(member);
                }
            }
        }
        let mut edits = Vec::new();
        let mut label = "Ungroup";
        for member in &targets {
            let mut group = None;
            if let Some(pile) = member.pile {
                label = "Unstack";
                group = pile.group;
                let rect = Rect {
                    x: member.rect.x + pile.dx,
                    y: member.rect.y + pile.dy,
                    ..member.rect
                };
                if rect != member.rect {
                    edits.push(Edit::SetRect {
                        placement: member.id,
                        from: member.rect,
                        to: rect,
                    });
                }
                edits.push(Edit::SetPile {
                    placement: member.id,
                    from: member.pile,
                    to: None,
                });
            }
            edits.push(Edit::SetGroup {
                placement: member.id,
                from: member.group,
                to: group,
            });
        }
        self.commit(label, edits)
    }

    /// Creates a space around the placements and moves them inside. Their positions inside
    /// the new space are unchanged. The frame is padded a little and never allowed to become
    /// a thin sliver, which is what a line of strokes would otherwise give.
    pub fn move_to_new_space(
        &mut self,
        placements: &[Id],
        title: &str,
    ) -> Result<Applied, EditError> {
        let mut members = Vec::new();
        for &id in placements {
            members.push(self.storage.placement(id)?.ok_or(EditError::Missing(id))?);
        }
        let Some(first) = members.first() else {
            return self.commit("Move to new space", Vec::new());
        };
        let parent = first.space;
        if members.iter().any(|member| member.space != parent) {
            return Err(EditError::DifferentSpaces);
        }

        let x0 = members
            .iter()
            .map(|m| m.rect.x)
            .fold(f64::INFINITY, f64::min);
        let y0 = members
            .iter()
            .map(|m| m.rect.y)
            .fold(f64::INFINITY, f64::min);
        let x1 = members
            .iter()
            .map(|m| m.rect.x + m.rect.width)
            .fold(f64::NEG_INFINITY, f64::max);
        let y1 = members
            .iter()
            .map(|m| m.rect.y + m.rect.height)
            .fold(f64::NEG_INFINITY, f64::max);

        let object = Object::new(self.storage.next_id()?, ObjectKind::Space, title);
        let space_id = object.id;
        let frame = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: space_id,
            rect: padded_frame(x0, y0, x1, y1),
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
        };
        let mut edits = vec![
            Edit::AddObject { object },
            Edit::AddPlacement { placement: frame },
        ];
        for member in &members {
            edits.push(Edit::SetSpace {
                placement: member.id,
                from: member.space,
                to: space_id,
            });
        }
        self.commit("Move to new space", edits)
    }

    /// Draws placements of one space above or below the rest, keeping their order among themselves.
    pub fn restack(&mut self, placements: &[Id], to_front: bool) -> Result<Applied, EditError> {
        let mut members = Vec::new();
        for &id in placements {
            members.push(self.storage.placement(id)?.ok_or(EditError::Missing(id))?);
        }
        let Some(space) = members.first().map(|member| member.space) else {
            return self.commit("Restack", Vec::new());
        };
        if members.iter().any(|member| member.space != space) {
            return Err(EditError::DifferentSpaces);
        }
        members.sort_by_key(|member| (member.stack(), member.id));

        let count = members.len() as i64;
        let lowest = self
            .storage
            .placements_in(space)?
            .iter()
            .map(Placement::stack)
            .min();
        let mut back = lowest.unwrap_or(0) - count;
        // 0 has its own meaning, so the block must not cross it
        if back <= 0 && back + count > 0 {
            back = -count;
        }

        let mut edits = Vec::new();
        for (i, member) in members.iter().enumerate() {
            // A fresh id is above everything, including whatever is created later
            let to = if to_front {
                self.storage.next_order()?
            } else {
                back + i as i64
            };
            edits.push(Edit::SetOrder {
                placement: member.id,
                from: member.order,
                to,
            });
        }
        self.commit(
            if to_front {
                "Bring to front"
            } else {
                "Send to back"
            },
            edits,
        )
    }

    /// Replaces an image with a space of the same place and title, with the image inside.
    pub fn convert_to_space(&mut self, placement: Id) -> Result<Applied, EditError> {
        let current = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let image = self
            .storage
            .object(current.object)?
            .ok_or(EditError::Missing(current.object))?;
        if !matches!(image.kind, ObjectKind::Image { .. }) {
            return Err(EditError::Invalid("only an image can be converted".into()));
        }
        let object = Object::new(self.storage.next_id()?, ObjectKind::Space, image.title);
        let space = object.id;
        let frame = Placement {
            id: self.storage.next_id()?,
            object: space,
            order: current.stack(),
            // The frame is a space: it does not inherit the image's turn or crop
            rotation: 0.0,
            crop: None,
            link_mode: None,
            ..current.clone()
        };
        let mut edits = vec![
            Edit::AddObject { object },
            Edit::AddPlacement { placement: frame },
            Edit::SetSpace {
                placement,
                from: current.space,
                to: space,
            },
        ];
        if current.group.is_some() {
            edits.push(Edit::SetGroup {
                placement,
                from: current.group,
                to: None,
            });
        }
        if current.pile.is_some() {
            edits.push(Edit::SetPile {
                placement,
                from: current.pile,
                to: None,
            });
        }
        // The new space starts with the image's tags
        for tag in self.storage.tags_of(current.object)? {
            edits.push(Edit::TagObject { object: space, tag });
        }
        self.commit("Convert to space", edits)
    }

    pub(crate) fn is_inside(&self, ancestor: Id, candidate: Id) -> Result<bool, EditError> {
        let mut seen = HashSet::new();
        let mut stack = vec![ancestor];
        while let Some(space) = stack.pop() {
            if space == candidate {
                return Ok(true);
            }
            if !seen.insert(space) {
                continue;
            }
            for placement in self.storage.placements_in(space)? {
                stack.push(placement.object);
            }
        }
        Ok(false)
    }

    /// Moves placements to a position in a space, which may be a different one, as one undo step.
    pub fn move_placements(&mut self, moves: &[PlacementMove]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        for change in moves {
            let current = self
                .storage
                .placement(change.placement)?
                .ok_or(EditError::Missing(change.placement))?;
            if current.space != change.space {
                self.ensure_target(change.space)?;
                if self.is_inside(current.object, change.space)? {
                    return Err(EditError::WouldNest(current.object));
                }
                edits.push(Edit::SetSpace {
                    placement: change.placement,
                    from: current.space,
                    to: change.space,
                });
            }
            if current.rect != change.rect {
                edits.push(Edit::SetRect {
                    placement: change.placement,
                    from: current.rect,
                    to: change.rect,
                });
            }
        }
        self.commit("Move", edits)
    }
}
