-- A project is a space that is the root of its own world. It is never placed in another space.
ALTER TABLE objects ADD COLUMN project INTEGER NOT NULL DEFAULT 0;

-- Spaces that used to sit directly in the global space become projects
UPDATE objects SET project = 1
WHERE kind = 'space' AND trash = 0 AND id != 1
  AND id IN (SELECT object_id FROM placements WHERE space_id = 1);

DELETE FROM placements
WHERE space_id = 1
  AND object_id IN (SELECT id FROM objects WHERE project = 1);
