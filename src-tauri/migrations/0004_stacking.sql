-- Schema version 4: stacking order. 0 means "as created", which is the id.
ALTER TABLE placements
ADD COLUMN z INTEGER NOT NULL DEFAULT 0;
