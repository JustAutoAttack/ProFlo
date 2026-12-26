-- Schema version 8

-- Shapes are their own object type. Changing a CHECK means rebuilding the table.
CREATE TABLE objects_new (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('space', 'image', 'document', 'text', 'drawing', 'comment', 'shape')),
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
SELECT id, kind, title, asset_id, background, border, cover, trash, data,
    project, hide_in_tree, thumb_mode, thumb_items, grid
FROM objects;

-- Shapes made by an early 1.2 build were saved as drawings
UPDATE objects_new
SET kind = 'shape',
    data = json_object(
        'type', json_extract(data, '$.shape.type'),
        'width', json_extract(data, '$.width'),
        'height', json_extract(data, '$.height'),
        'color', json_extract(data, '$.strokes[0].color'),
        'size', json_extract(data, '$.strokes[0].size'),
        'fill', json_extract(data, '$.shape.fill'))
WHERE kind = 'drawing'
    AND CASE WHEN json_valid(data) THEN json_extract(data, '$.shape.type') END IS NOT NULL;

DROP TABLE objects;

ALTER TABLE objects_new RENAME TO objects;
