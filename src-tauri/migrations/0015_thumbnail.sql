-- Schema version 15: how a space's thumbnail is made.
-- thumb_mode is 'auto', 'images' or 'preserve'. thumb_items is a JSON list of the
-- placement ids of the images chosen for 'images' mode, or NULL.
ALTER TABLE objects ADD COLUMN thumb_mode TEXT NOT NULL DEFAULT 'auto';
ALTER TABLE objects ADD COLUMN thumb_items TEXT;
