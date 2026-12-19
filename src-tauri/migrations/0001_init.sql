-- Schema version 1

CREATE TABLE objects (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('space', 'image', 'text', 'drawing')),
    title TEXT NOT NULL,
    -- Images only: the id of a row in `assets`.
    asset_id TEXT,
    -- A space's canvas and frame colors as "#rrggbb". NULL means the default look.
    background TEXT,
    border TEXT,
    -- An asset shown instead of a space's generated preview.
    cover TEXT,
    -- The one hidden space that holds deleted items.
    trash INTEGER NOT NULL DEFAULT 0,
    -- Text and drawings: a JSON document with their content and style.
    data TEXT,
    -- A project is a space that is the root of its own world. It is never placed anywhere.
    project INTEGER NOT NULL DEFAULT 0,
    -- A space can leave its contents out of the tree.
    hide_in_tree INTEGER NOT NULL DEFAULT 0,
    -- How a space's thumbnail is made: 'auto', 'arrange', 'images' or 'preserve'.
    -- thumb_items is a JSON list of the asset ids chosen for 'images' mode, or NULL.
    thumb_mode TEXT NOT NULL DEFAULT 'auto',
    thumb_items TEXT,
    CHECK ((kind = 'image') = (asset_id IS NOT NULL))
);

CREATE TABLE placements (
    id INTEGER PRIMARY KEY,
    space_id INTEGER NOT NULL REFERENCES objects (id),
    object_id INTEGER NOT NULL REFERENCES objects (id),
    x REAL NOT NULL,
    y REAL NOT NULL,
    width REAL NOT NULL,
    height REAL NOT NULL,
    group_id INTEGER,
    -- Stacking order. 0 means "as created", which is the id.
    z INTEGER NOT NULL DEFAULT 0,
    -- Degrees clockwise, and the visible part of an image as fractions of the whole.
    rotation REAL NOT NULL DEFAULT 0,
    crop_x REAL,
    crop_y REAL,
    crop_w REAL,
    crop_h REAL,
    -- Set when the placement was trashed because its object had links: how the person chose
    -- to resolve them, so a restore can re-link correctly. NULL otherwise.
    link_mode TEXT,
    -- What a stacked placement was before, so it can be put back.
    pile_dx REAL,
    pile_dy REAL,
    pile_group INTEGER
);

CREATE INDEX placements_by_space ON placements (space_id);

CREATE INDEX placements_by_object ON placements (object_id);

-- Counters. next_id starts after the global space (ROOT_ID = 1). revision goes up with every
-- saved change, so a backup can tell whether anything changed since the last one.
CREATE TABLE meta (
    KEY TEXT PRIMARY KEY,
    value INTEGER NOT NULL
) WITHOUT ROWID;

INSERT INTO meta (KEY, value)
VALUES ('next_id', 2),
    ('seeded', 0),
    ('revision', 0);

-- App state that is not part of the library: where you left off, interface state.
CREATE TABLE settings (
    KEY TEXT PRIMARY KEY,
    value TEXT NOT NULL
) WITHOUT ROWID;

-- Image files copied into the library. The id is the SHA-256 of the contents.
CREATE TABLE assets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    file TEXT NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    source_path TEXT NOT NULL
) WITHOUT ROWID;

-- Labels that spaces and images can carry. An object holds only a tag's id, so renaming a
-- tag is one change in one row. parent_id and project_id are for tag hierarchy and project
-- scope, later.
CREATE TABLE tags (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    parent_id INTEGER,
    project_id INTEGER
);

CREATE TABLE tag_assignments (
    tag_id INTEGER NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    object_id INTEGER NOT NULL REFERENCES objects (id) ON DELETE CASCADE,
    PRIMARY KEY (tag_id, object_id)
) WITHOUT ROWID;

CREATE INDEX tag_assignments_object ON tag_assignments (object_id);
