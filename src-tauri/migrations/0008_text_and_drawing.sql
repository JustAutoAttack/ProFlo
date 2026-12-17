-- Schema version 8: text and drawing objects. Their content is a JSON document in `data`.
-- The kind check has to change, which SQLite only allows by rebuilding the table.
CREATE TABLE objects_new (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('space', 'image', 'text', 'drawing')),
    title TEXT NOT NULL,
    asset_id TEXT,
    background TEXT,
    border TEXT,
    cover TEXT,
    trash INTEGER NOT NULL DEFAULT 0,
    data TEXT,
    CHECK ((kind = 'image') = (asset_id IS NOT NULL))
);

INSERT INTO objects_new (id, kind, title, asset_id, background, border, cover, trash)
SELECT id, kind, title, asset_id, background, border, cover, trash FROM objects;

DROP TABLE objects;

ALTER TABLE objects_new RENAME TO objects;
