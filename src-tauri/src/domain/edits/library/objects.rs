use super::*;

impl<S: Storage> Library<S> {
    pub fn create_space(
        &mut self,
        parent: Id,
        title: &str,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        self.create(parent, title, ObjectKind::Space, rect)
    }

    pub fn create_image(
        &mut self,
        parent: Id,
        title: &str,
        asset_id: &str,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        let document = self
            .assets()?
            .iter()
            .any(|asset| asset.id == asset_id && asset.is_document());
        let asset_id = asset_id.to_string();
        let kind = if document {
            ObjectKind::Document { asset_id }
        } else {
            ObjectKind::Image { asset_id }
        };
        self.create(parent, title, kind, rect)
    }

    /// Creates a text, drawing, shape or comment object, with its content, in a space.
    pub fn create_content(
        &mut self,
        parent: Id,
        kind: ObjectKind,
        title: &str,
        data: String,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        if !matches!(
            kind,
            ObjectKind::Text | ObjectKind::Drawing | ObjectKind::Shape | ObjectKind::Comment
        ) {
            return Err(EditError::Invalid(
                "only text, drawings, shapes and comments are created this way".into(),
            ));
        }
        self.ensure_target(parent)?;
        let mut object = Object::new(self.storage.next_id()?, kind, title);
        object.data = Some(data);
        let placement = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: object.id,
            rect,
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
        };
        self.commit(
            format!("Create {title}"),
            vec![Edit::AddObject { object }, Edit::AddPlacement { placement }],
        )
    }

    /// Replaces a text's or drawing's content and style. A text takes its first line as its title
    /// whenever the words change. One undo step.
    pub fn set_data(&mut self, object: Id, data: String) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if !matches!(
            current.kind,
            ObjectKind::Text
                | ObjectKind::Drawing
                | ObjectKind::Shape
                | ObjectKind::Comment
                | ObjectKind::Document { .. }
        ) {
            return Err(EditError::Invalid(
                "only text, drawings, shapes, comments and documents hold data".into(),
            ));
        }
        if current.data.as_deref() == Some(data.as_str()) {
            return self.commit("Edit", Vec::new());
        }
        let mut edits = vec![Edit::SetData {
            object,
            from: current.data.clone(),
            to: Some(data.clone()),
        }];
        // A document is named after its file, not its first line
        if matches!(current.kind, ObjectKind::Text) && !is_document(&data) {
            let old = current.data.as_deref().map(text_of).unwrap_or_default();
            let new = text_of(&data);
            if old != new {
                let line: String = new
                    .lines()
                    .next()
                    .unwrap_or("")
                    .trim()
                    .chars()
                    .take(40)
                    .collect();
                let title = if line.is_empty() {
                    "Text".to_string()
                } else {
                    line
                };
                if title != current.title {
                    edits.push(Edit::SetTitle {
                        object,
                        from: current.title.clone(),
                        to: title,
                    });
                }
            }
        }
        self.commit("Edit", edits)
    }

    pub(crate) fn create(
        &mut self,
        parent: Id,
        title: &str,
        kind: ObjectKind,
        rect: Rect,
    ) -> Result<Applied, EditError> {
        let object = Object::new(self.storage.next_id()?, kind, title);
        let placement = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: object.id,
            rect,
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
        };
        self.commit(
            format!("Create {title}"),
            vec![Edit::AddObject { object }, Edit::AddPlacement { placement }],
        )
    }

    /// The edits that give one object a new title. Empty when the title is already that.
    /// A text object's words live in its data, so renaming it also updates the drawn words,
    /// which keeps the canvas label and the title in step.
    pub(crate) fn title_edits(&self, object: Id, title: &str) -> Result<Vec<Edit>, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if current.title == title {
            return Ok(Vec::new());
        }
        let mut edits = vec![Edit::SetTitle {
            object,
            from: current.title,
            to: title.to_string(),
        }];
        if matches!(current.kind, ObjectKind::Text)
            && let Some(old_data) = current.data.as_deref()
            && let Ok(mut value) = serde_json::from_str::<serde_json::Value>(old_data)
            && let Some(map) = value.as_object_mut()
            && !map.contains_key("doc")
        {
            map.insert(
                "text".to_string(),
                serde_json::Value::String(title.to_string()),
            );
            let new_data = value.to_string();
            if new_data != old_data {
                edits.push(Edit::SetData {
                    object,
                    from: Some(old_data.to_string()),
                    to: Some(new_data),
                });
            }
        }
        Ok(edits)
    }

    pub fn rename(&mut self, object: Id, title: &str) -> Result<Applied, EditError> {
        let edits = self.title_edits(object, title)?;
        self.commit("Rename", edits)
    }

    /// Renames several objects as one undo step. An object listed twice is renamed once, to
    /// its first title. Objects that already have the title are left alone. If any object
    /// does not exist, nothing is renamed.
    pub fn rename_many(&mut self, renames: &[(Id, String)]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        let mut seen = HashSet::new();
        for (object, title) in renames {
            if !seen.insert(*object) {
                continue;
            }
            edits.extend(self.title_edits(*object, title)?);
        }
        let label = if seen.len() == 1 {
            "Rename".to_string()
        } else {
            format!("Rename {} items", seen.len())
        };
        self.commit(label, edits)
    }

    /// Sets a space's canvas color, or clears it with None. Setting what is already there
    /// is not an undo step.
    pub fn set_background(
        &mut self,
        object: Id,
        color: Option<&str>,
    ) -> Result<Applied, EditError> {
        let to = normalized(color)?;
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let edits = if current.background == to {
            Vec::new()
        } else {
            vec![Edit::SetBackground {
                object,
                from: current.background,
                to,
            }]
        };
        self.commit("Change background", edits)
    }

    /// Sets a space's border color, or clears it with None.
    pub fn set_border(&mut self, object: Id, color: Option<&str>) -> Result<Applied, EditError> {
        let to = normalized(color)?;
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let edits = if current.border == to {
            Vec::new()
        } else {
            vec![Edit::SetBorder {
                object,
                from: current.border,
                to,
            }]
        };
        self.commit("Change border", edits)
    }

    /// Sets a space's grid line color, or clears it with None.
    pub fn set_grid(&mut self, object: Id, color: Option<&str>) -> Result<Applied, EditError> {
        let to = normalized(color)?;
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let edits = if current.grid == to {
            Vec::new()
        } else {
            vec![Edit::SetGrid {
                object,
                from: current.grid,
                to,
            }]
        };
        self.commit("Change grid color", edits)
    }

    /// Sets or clears the picture shown for a space from outside.
    pub fn set_cover(&mut self, object: Id, to: Option<String>) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        let edits = if current.cover == to {
            Vec::new()
        } else {
            vec![Edit::SetCover {
                object,
                from: current.cover,
                to,
            }]
        };
        self.commit("Change thumbnail", edits)
    }

    /// Leaves a space's contents out of the tree, or puts them back. One undo step.
    pub fn set_hide_in_tree(&mut self, object: Id, to: bool) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if !matches!(current.kind, ObjectKind::Space) {
            return Err(EditError::NotASpace(object));
        }
        let edits = if current.hide_in_tree == to {
            Vec::new()
        } else {
            vec![Edit::SetHideInTree {
                object,
                from: current.hide_in_tree,
                to,
            }]
        };
        self.commit(
            if to {
                "Hide contents in tree"
            } else {
                "Show contents in tree"
            },
            edits,
        )
    }

    /// Changes how a space's thumbnail is made. One undo step.
    pub fn set_thumbnail(
        &mut self,
        object: Id,
        to: crate::domain::model::ThumbSetting,
    ) -> Result<Applied, EditError> {
        let current = self
            .storage
            .object(object)?
            .ok_or(EditError::Missing(object))?;
        if !matches!(current.kind, ObjectKind::Space) {
            return Err(EditError::NotASpace(object));
        }
        if !to.is_valid() {
            return Err(EditError::Invalid(
                "that thumbnail behavior is not known".into(),
            ));
        }
        let from = crate::domain::model::ThumbSetting {
            mode: current.thumb_mode.clone(),
            items: current.thumb_items.clone(),
        };
        let edits = if from == to {
            Vec::new()
        } else {
            vec![Edit::SetThumbnail { object, from, to }]
        };
        self.commit("Change thumbnail layout", edits)
    }

    /// Moves and resizes are both a new rect. Called once, when the drag ends.
    pub fn set_rect(&mut self, placement: Id, rect: Rect) -> Result<Applied, EditError> {
        let current = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let edits = if current.rect == rect {
            Vec::new()
        } else {
            vec![Edit::SetRect {
                placement,
                from: current.rect,
                to: rect,
            }]
        };
        self.commit("Move or resize", edits)
    }

    /// Moves or resizes several placements as one undo step.
    pub fn set_rects(&mut self, changes: &[PlacementRect]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        for change in changes {
            let current = self
                .storage
                .placement(change.placement)?
                .ok_or(EditError::Missing(change.placement))?;
            if current.rect != change.rect {
                edits.push(Edit::SetRect {
                    placement: change.placement,
                    from: current.rect,
                    to: change.rect,
                });
            }
        }
        self.commit("Move or resize", edits)
    }

    /// The placement, if it holds an image. Only images can be rotated or cropped.
    pub(crate) fn image_placement(&self, id: Id) -> Result<Placement, EditError> {
        let current = self.storage.placement(id)?.ok_or(EditError::Missing(id))?;
        let object = self
            .storage
            .object(current.object)?
            .ok_or(EditError::Missing(current.object))?;
        if !matches!(object.kind, ObjectKind::Image { .. }) {
            return Err(EditError::Invalid("only images can be cropped".into()));
        }
        Ok(current)
    }

    /// Turns an image to an angle in degrees, clockwise. One undo step.
    pub fn set_rotation(&mut self, placement: Id, degrees: f64) -> Result<Applied, EditError> {
        if !degrees.is_finite() {
            return Err(EditError::Invalid("the rotation is not a number".into()));
        }
        let current = self
            .storage
            .placement(placement)?
            .ok_or(EditError::Missing(placement))?;
        let to = degrees.rem_euclid(360.0);
        let edits = if current.rotation == to {
            Vec::new()
        } else {
            vec![Edit::SetRotation {
                placement,
                from: current.rotation,
                to,
            }]
        };
        self.commit("Rotate", edits)
    }

    /// Sets the final rect and rotation of items that were just created or moved, and folds
    /// that into the same undo step.
    pub fn settle(&mut self, changes: &[(Id, Rect, f64)]) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        for &(placement, to, degrees) in changes {
            if !to.is_valid() || !degrees.is_finite() {
                return Err(EditError::Invalid("the position is not valid".into()));
            }
            let current = self
                .storage
                .placement(placement)?
                .ok_or(EditError::Missing(placement))?;
            if current.rect != to {
                edits.push(Edit::SetRect {
                    placement,
                    from: current.rect,
                    to,
                });
            }
            let angle = degrees.rem_euclid(360.0);
            if current.rotation != angle {
                edits.push(Edit::SetRotation {
                    placement,
                    from: current.rotation,
                    to: angle,
                });
            }
        }
        if edits.is_empty() {
            return Ok(self.applied("Place".to_string(), edits));
        }
        apply_all(&mut self.storage, &edits)?;
        self.redo.clear();
        match self.undo.last_mut() {
            Some(last) => last.edits.extend(edits.clone()),
            None => self.undo.push(Transaction {
                label: "Place".to_string(),
                edits: edits.clone(),
            }),
        }
        Ok(self.applied("Place".to_string(), edits))
    }

    /// Crops an image, or clears the crop with None. The picture keeps its scale and place:
    /// the rect shrinks or grows to the visible part. One undo step.
    pub fn set_crop(&mut self, placement: Id, crop: Option<Crop>) -> Result<Applied, EditError> {
        if crop.is_some_and(|crop| !crop.is_valid()) {
            return Err(EditError::Invalid("the crop is not valid".into()));
        }
        let current = self.image_placement(placement)?;
        let to = crop.filter(|crop| !crop.is_full());
        if current.crop == to {
            return self.commit("Crop", Vec::new());
        }
        let old = current.crop.unwrap_or(Crop::FULL);
        let new = to.unwrap_or(Crop::FULL);
        // The size of the whole picture, as it is drawn now
        let whole_width = current.rect.width / old.width;
        let whole_height = current.rect.height / old.height;
        let rect = Rect {
            x: current.rect.x + (new.x - old.x) * whole_width,
            y: current.rect.y + (new.y - old.y) * whole_height,
            width: new.width * whole_width,
            height: new.height * whole_height,
        };
        let mut edits = vec![Edit::SetCrop {
            placement,
            from: current.crop,
            to,
        }];
        if rect != current.rect {
            edits.push(Edit::SetRect {
                placement,
                from: current.rect,
                to: rect,
            });
        }
        self.commit("Crop", edits)
    }
}

fn is_document(data: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(data).is_ok_and(|value| value.get("doc").is_some())
}
