//! Replacing an image's picture, turning a space into a project, and reordering layers.

use super::*;

impl<S: Storage> Library<S> {
    /// Gives an image object another picture, everywhere it appears, as one undo step. Each
    /// appearance keeps its center and area, takes the new picture's shape, and loses its
    /// crop, which described the old picture.
    pub fn replace_image(&mut self, object: Id, asset_id: &str) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let ObjectKind::Image { asset_id: old } = current.kind else {
            return Err(EditError::Refused("only an image can be replaced".into()));
        };
        if old == asset_id {
            return self.commit("Replace image", Vec::new());
        }
        let asset = self
            .storage
            .all_assets()?
            .into_iter()
            .find(|asset| asset.id == asset_id)
            .ok_or_else(|| EditError::Refused("that content is no longer here".into()))?;
        if asset.is_document() || asset.width == 0 || asset.height == 0 {
            return Err(EditError::Refused("choose a picture".into()));
        }

        let shape = f64::from(asset.width) / f64::from(asset.height);
        let mut edits = vec![Edit::SetAsset {
            object,
            from: old,
            to: asset.id,
        }];
        for placement in self.storage.placements_of(object)? {
            let rect = placement.rect;
            let width = (rect.width * rect.height * shape).sqrt();
            let height = width / shape;
            edits.push(Edit::SetRect {
                placement: placement.id,
                from: rect,
                to: Rect {
                    x: rect.x + (rect.width - width) / 2.0,
                    y: rect.y + (rect.height - height) / 2.0,
                    width,
                    height,
                },
            });
            if placement.crop.is_some() {
                edits.push(Edit::SetCrop {
                    placement: placement.id,
                    from: placement.crop,
                    to: None,
                });
            }
        }
        self.commit("Replace image", edits)
    }

    /// Takes a space out of where it sits and makes it a project, as one undo step. Its
    /// contents, colors and tags stay with it.
    pub fn convert_to_project(&mut self, placement: Id) -> Result<Applied, EditError> {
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
        if object.id == ROOT_ID || object.trash || object.project {
            return Err(EditError::Refused(
                "this space cannot become a project".into(),
            ));
        }
        if Some(frame.space) == self.trash_id()? {
            return Err(EditError::Refused("restore this space first".into()));
        }
        // A project is never placed anywhere, so there can be no other appearance,
        // not even one in the Trash that could be restored later
        if self.storage.placements_of(object.id)?.len() > 1 {
            return Err(EditError::Refused(
                "this space is linked in another place (or a link to it is in the Trash). Remove the other links first".into(),
            ));
        }
        self.commit(
            "Convert to project",
            vec![
                Edit::RemovePlacement { placement: frame },
                Edit::SetProject {
                    object: object.id,
                    from: false,
                    to: true,
                },
            ],
        )
    }

    /// Puts placements at one level of a space's stack, directly above `above`, or at the
    /// bottom without it. They may come from other spaces. One undo step.
    pub fn reorder_placements(
        &mut self,
        moves: &[PlacementMove],
        above: Option<Id>,
    ) -> Result<Applied, EditError> {
        let Some(space) = moves.first().map(|change| change.space) else {
            return self.commit("Reorder", Vec::new());
        };
        self.ensure_target(space)?;

        let mut edits = Vec::new();
        let mut moved = Vec::new();
        for change in moves {
            if change.space != space {
                return Err(EditError::DifferentSpaces);
            }
            let current = self
                .storage
                .placement(change.placement)?
                .ok_or(EditError::Missing(change.placement))?;
            if current.space != space {
                if self.is_inside(current.object, space)? {
                    return Err(EditError::WouldNest(current.object));
                }
                edits.push(Edit::SetSpace {
                    placement: current.id,
                    from: current.space,
                    to: space,
                });
            }
            if current.rect != change.rect {
                edits.push(Edit::SetRect {
                    placement: current.id,
                    from: current.rect,
                    to: change.rect,
                });
            }
            moved.push(current);
        }
        moved.sort_by_key(|member| (member.stack(), member.id));

        let mut level = self.storage.placements_in(space)?;
        level.sort_by_key(|member| (member.stack(), member.id));
        let before: Vec<Id> = level.iter().map(|member| member.id).collect();
        level.retain(|member| !moved.iter().any(|other| other.id == member.id));

        let at = match above {
            None => 0,
            Some(anchor) => {
                level
                    .iter()
                    .position(|member| member.id == anchor)
                    .ok_or(EditError::Missing(anchor))?
                    + 1
            }
        };
        let raised = level.split_off(at);
        let after: Vec<Id> = level
            .iter()
            .chain(&moved)
            .chain(&raised)
            .map(|member| member.id)
            .collect();
        if edits.is_empty() && before == after {
            return self.commit("Reorder", edits);
        }

        // Fresh ids are above everything, so only the moved items and those over them change
        for member in moved.iter().chain(&raised) {
            edits.push(Edit::SetOrder {
                placement: member.id,
                from: member.order,
                to: self.storage.next_id()? as i64,
            });
        }
        self.commit("Reorder", edits)
    }
}
