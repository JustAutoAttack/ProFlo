-- Tags: labels that spaces and images can carry. An object holds only a tag's id, so
-- renaming a tag is one change in one row.
-- parent_id and project_id are for tag hierarchy and project scope (Phase 9, later).
CREATE TABLE tags (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    parent_id INTEGER,
    project_id INTEGER
);

CREATE TABLE tag_assignments (
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    object_id INTEGER NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
    PRIMARY KEY (tag_id, object_id)
) WITHOUT ROWID;

CREATE INDEX tag_assignments_object ON tag_assignments(object_id);
