-- Schema version 7

-- Integer ids become UUIDs. An old id n becomes 00000000-0000-7000-8000-<n in hex>, so saved
-- state and old backup files can be converted the same way, and old ids keep their order.
-- meta.next_id lives on as the stacking order counter, which never was an id.
UPDATE meta SET KEY = 'next_order' WHERE KEY = 'next_id';

CREATE TABLE objects_new (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('space', 'image', 'document', 'text', 'drawing', 'comment')),
    title TEXT NOT NULL,
    -- Images and documents only: the id of a row in `assets`.
    asset_id TEXT,
    background TEXT,
    border TEXT,
    cover TEXT,
    trash INTEGER NOT NULL DEFAULT 0,
    data TEXT,
    project INTEGER NOT NULL DEFAULT 0,
    hide_in_tree INTEGER NOT NULL DEFAULT 0,
    thumb_mode TEXT NOT NULL DEFAULT 'auto',
    thumb_items TEXT,
    grid TEXT,
    CHECK ((kind IN ('image', 'document')) = (asset_id IS NOT NULL))
);

INSERT INTO objects_new (id, kind, title, asset_id, background, border, cover, trash, data,
    project, hide_in_tree, thumb_mode, thumb_items, grid)
SELECT printf('00000000-0000-7000-8000-%012x', id), kind, title, asset_id, background, border,
    cover, trash, data, project, hide_in_tree, thumb_mode, thumb_items, grid
FROM objects;

CREATE TABLE placements_new (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL REFERENCES objects (id),
    object_id TEXT NOT NULL REFERENCES objects (id),
    x REAL NOT NULL,
    y REAL NOT NULL,
    width REAL NOT NULL,
    height REAL NOT NULL,
    group_id TEXT,
    z INTEGER NOT NULL DEFAULT 0,
    rotation REAL NOT NULL DEFAULT 0,
    crop_x REAL,
    crop_y REAL,
    crop_w REAL,
    crop_h REAL,
    link_mode TEXT,
    pile_dx REAL,
    pile_dy REAL,
    pile_group TEXT
);

INSERT INTO placements_new (id, space_id, object_id, x, y, width, height, group_id, z,
    rotation, crop_x, crop_y, crop_w, crop_h, link_mode, pile_dx, pile_dy, pile_group)
SELECT printf('00000000-0000-7000-8000-%012x', id),
    printf('00000000-0000-7000-8000-%012x', space_id),
    printf('00000000-0000-7000-8000-%012x', object_id),
    x, y, width, height,
    CASE WHEN group_id IS NOT NULL THEN printf('00000000-0000-7000-8000-%012x', group_id) END,
    z, rotation, crop_x, crop_y, crop_w, crop_h, link_mode, pile_dx, pile_dy,
    CASE WHEN pile_group IS NOT NULL THEN printf('00000000-0000-7000-8000-%012x', pile_group) END
FROM placements;

CREATE TABLE tags_new (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    parent_id TEXT,
    project_id TEXT
);

INSERT INTO tags_new (id, name, parent_id, project_id)
SELECT printf('00000000-0000-7000-8000-%012x', id), name,
    CASE WHEN parent_id IS NOT NULL THEN printf('00000000-0000-7000-8000-%012x', parent_id) END,
    CASE WHEN project_id IS NOT NULL THEN printf('00000000-0000-7000-8000-%012x', project_id) END
FROM tags;

CREATE TABLE tag_assignments_new (
    tag_id TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    object_id TEXT NOT NULL REFERENCES objects (id) ON DELETE CASCADE,
    PRIMARY KEY (tag_id, object_id)
) WITHOUT ROWID;

INSERT INTO tag_assignments_new (tag_id, object_id)
SELECT printf('00000000-0000-7000-8000-%012x', tag_id),
    printf('00000000-0000-7000-8000-%012x', object_id)
FROM tag_assignments;

DROP TABLE tag_assignments;
DROP TABLE placements;
DROP TABLE tags;
DROP TABLE objects;

ALTER TABLE objects_new RENAME TO objects;
ALTER TABLE placements_new RENAME TO placements;
ALTER TABLE tags_new RENAME TO tags;
ALTER TABLE tag_assignments_new RENAME TO tag_assignments;

CREATE INDEX placements_by_space ON placements (space_id);
CREATE INDEX placements_by_object ON placements (object_id);
CREATE INDEX tag_assignments_object ON tag_assignments (object_id);
