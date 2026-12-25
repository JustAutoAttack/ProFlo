-- Schema version 4

-- Documents become their own object type. Changing a CHECK means rebuilding the table.
CREATE TABLE objects_new (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('space', 'image', 'document', 'text', 'drawing')),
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

-- Text files that were stored as images turn into documents on the way across
INSERT INTO objects_new (id, kind, title, asset_id, background, border, cover, trash, data,
    project, hide_in_tree, thumb_mode, thumb_items, grid)
SELECT id,
    CASE WHEN kind = 'image' AND asset_id IN (
        SELECT id FROM assets
        WHERE file GLOB '*.txt' OR file GLOB '*.md' OR file GLOB '*.markdown'
            OR file GLOB '*.csv' OR file GLOB '*.log' OR file GLOB '*.json'
    ) THEN 'document' ELSE kind END,
    title, asset_id, background, border, cover, trash, data, project, hide_in_tree,
    thumb_mode, thumb_items, grid
FROM objects;

DROP TABLE objects;

ALTER TABLE objects_new RENAME TO objects;
