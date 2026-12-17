-- Schema version 1: objects, placements and a few counters.
-- Migrations are applied in order and never edited once released.
CREATE TABLE objects (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('space', 'image')),
    title TEXT NOT NULL,
    asset_id TEXT,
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
    group_id INTEGER
);

CREATE INDEX placements_by_space ON placements (space_id);

CREATE INDEX placements_by_object ON placements (object_id);

CREATE TABLE meta (
    KEY TEXT PRIMARY KEY,
    value INTEGER NOT NULL
) WITHOUT ROWID;

-- next_id starts after the global space (ROOT_ID = 1).
INSERT INTO meta (KEY, value)
VALUES ('next_id', 2),
    ('seeded', 0);