use super::*;

impl<S: Storage> Library<S> {
    /// Adds an Untag edit for every tag on `object`, so that removing it leaves nothing
    /// dangling and undo can put the tags back.
    pub(crate) fn untag_all(&self, object: Id, edits: &mut Vec<Edit>) -> Result<(), EditError> {
        for tag in self.storage.tags_of(object)? {
            edits.push(Edit::UntagObject { object, tag });
        }
        Ok(())
    }

    /// A tag name as it is stored: trimmed, not empty, not absurdly long.
    pub(crate) fn clean_tag_name(name: &str) -> Result<String, EditError> {
        let name = name.trim();
        if name.is_empty() {
            return Err(EditError::Invalid("a tag needs a name".into()));
        }
        if name.chars().count() > MAX_TAG_NAME {
            return Err(EditError::Invalid(format!(
                "a tag name can be at most {MAX_TAG_NAME} characters"
            )));
        }
        Ok(name.to_string())
    }

    /// The top-level global tag with this name, ignoring case.
    pub(crate) fn find_tag(&self, name: &str) -> Result<Option<Tag>, EditError> {
        let wanted = name.to_lowercase();
        Ok(self.storage.all_tags()?.into_iter().find(|tag| {
            tag.parent.is_none() && tag.project.is_none() && tag.name.to_lowercase() == wanted
        }))
    }

    /// Creates a tag that is not on anything yet. One undo step.
    pub fn create_tag(&mut self, name: &str) -> Result<Applied, EditError> {
        let name = Self::clean_tag_name(name)?;
        if self.find_tag(&name)?.is_some() {
            return Err(EditError::Invalid(format!(
                "there is already a tag called \"{name}\""
            )));
        }
        let tag = Tag {
            id: self.storage.next_id()?,
            name: name.clone(),
            parent: None,
            project: None,
        };
        self.commit(
            format!("Create tag \"{name}\""),
            vec![Edit::AddTag { tag }],
        )
    }

    /// Renames a tag. Everything that has it shows the new name, because they only hold its id.
    pub fn rename_tag(&mut self, tag: Id, name: &str) -> Result<Applied, EditError> {
        let current = self.storage.tag(tag)?.ok_or(EditError::Missing(tag))?;
        let name = Self::clean_tag_name(name)?;
        if current.name == name {
            return self.commit("Rename tag", Vec::new());
        }
        if let Some(other) = self.find_tag(&name)?
            && other.id != tag
        {
            return Err(EditError::Invalid(format!(
                "there is already a tag called \"{name}\""
            )));
        }
        let label = format!("Rename tag \"{}\" to \"{}\"", current.name, name);
        self.commit(
            label,
            vec![Edit::SetTagName {
                tag,
                from: current.name,
                to: name,
            }],
        )
    }

    /// Deletes a tag and takes it off everything that had it, as one undo step.
    pub fn delete_tag(&mut self, tag: Id) -> Result<Applied, EditError> {
        let current = self.storage.tag(tag)?.ok_or(EditError::Missing(tag))?;
        let mut objects = self.storage.objects_tagged(tag)?;
        objects.sort_unstable();
        let mut edits: Vec<Edit> = objects
            .into_iter()
            .map(|object| Edit::UntagObject { object, tag })
            .collect();
        let label = format!("Delete tag \"{}\"", current.name);
        edits.push(Edit::RemoveTag { tag: current });
        self.commit(label, edits)
    }

    /// Puts the tag with this name on the objects, creating the tag if there is none yet.
    /// Objects that already have it are skipped. One undo step.
    pub fn tag_objects(&mut self, name: &str, objects: &[Id]) -> Result<Applied, EditError> {
        let name = Self::clean_tag_name(name)?;
        let mut edits = Vec::new();
        let (tag, shown) = match self.find_tag(&name)? {
            Some(existing) => (existing.id, existing.name),
            None => {
                let id = self.storage.next_id()?;
                edits.push(Edit::AddTag {
                    tag: Tag {
                        id,
                        name: name.clone(),
                        parent: None,
                        project: None,
                    },
                });
                (id, name)
            }
        };
        let mut seen = HashSet::new();
        for &object in objects {
            if !seen.insert(object) || self.storage.has_tag_link(tag, object)? {
                continue;
            }
            edits.push(Edit::TagObject { object, tag });
        }
        self.commit(format!("Add tag \"{shown}\""), edits)
    }

    /// Takes a tag off the objects. The tag itself stays. One undo step.
    pub fn untag_objects(&mut self, tag: Id, objects: &[Id]) -> Result<Applied, EditError> {
        let current = self.storage.tag(tag)?.ok_or(EditError::Missing(tag))?;
        let mut edits = Vec::new();
        let mut seen = HashSet::new();
        for &object in objects {
            if seen.insert(object) && self.storage.has_tag_link(tag, object)? {
                edits.push(Edit::UntagObject { object, tag });
            }
        }
        self.commit(format!("Remove tag \"{}\"", current.name), edits)
    }
}
