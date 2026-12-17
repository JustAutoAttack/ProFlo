-- Schema version 7: the Trash. One hidden space, flagged here, holds deleted items.
ALTER TABLE objects ADD COLUMN trash INTEGER NOT NULL DEFAULT 0;
