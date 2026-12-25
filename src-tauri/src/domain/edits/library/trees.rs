use super::*;

impl<S: Storage> Library<S> {
    /// Adds the objects and placements for `node` and everything under it, parents first,
    /// so every placement's space exists by the time it is applied.
    pub(crate) fn plan_node(
        &mut self,
        parent: Id,
        node: &NewNode,
        edits: &mut Vec<Edit>,
    ) -> Result<(), EditError> {
        let kind = match &node.kind {
            NewKind::Space { .. } => ObjectKind::Space,
            NewKind::Image { asset_id } => ObjectKind::Image {
                asset_id: asset_id.clone(),
            },
            NewKind::Document { asset_id } => ObjectKind::Document {
                asset_id: asset_id.clone(),
            },
        };
        let object = Object::new(self.storage.next_id()?, kind, node.title.clone());
        let placement = Placement {
            id: self.storage.next_id()?,
            space: parent,
            object: object.id,
            rect: node.rect,
            group: None,
            order: 0,
            rotation: 0.0,
            crop: None,
            link_mode: None,
            pile: None,
            };
        let object_id = object.id;
        edits.push(Edit::AddObject { object });
        edits.push(Edit::AddPlacement { placement });
        if let NewKind::Space { children } = &node.kind {
            for child in children {
                self.plan_node(object_id, child, edits)?;
            }
        }
        Ok(())
    }

    /// Creates a whole nested tree under `parent` as one undo step.
    pub fn create_tree(
        &mut self,
        parent: Id,
        label: &str,
        nodes: &[NewNode],
    ) -> Result<Applied, EditError> {
        let mut edits = Vec::new();
        for node in nodes {
            self.plan_node(parent, node, &mut edits)?;
        }
        self.commit(label, edits)
    }

    /// Fills a library with a starting tree the first time it is offered, without leaving an
    /// undo step. Returns false, and changes nothing, if the library was already seeded or the
    /// global space already has contents. After the first time it never seeds again, so
    /// emptying the library on purpose does not bring the sample back.
    pub fn seed(&mut self, nodes: &[NewNode]) -> Result<bool, EditError> {
        if self.storage.seeded()? {
            return Ok(false);
        }
        if !self.storage.placements_in(ROOT_ID)?.is_empty() {
            self.storage.mark_seeded()?;
            return Ok(false);
        }
        self.create_tree(ROOT_ID, "Seed", nodes)?;
        self.storage.mark_seeded()?;
        self.undo.clear();
        self.redo.clear();
        Ok(true)
    }
}
