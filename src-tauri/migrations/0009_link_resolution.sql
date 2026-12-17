-- 0009_link_resolution.sql
-- A placement that is trashed because its object has links records how the
-- user chose to resolve those links, so restore can re-link correctly.
-- NULL means the placement is not part of a linked delete.
ALTER TABLE placements ADD COLUMN link_mode TEXT;
