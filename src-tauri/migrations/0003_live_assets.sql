-- Schema version 3

-- 1: the file is read from source_path and ProFlo keeps no copy of it.
-- 0: a copy inside ProFlo, which is what every existing image is.
ALTER TABLE assets ADD COLUMN live INTEGER NOT NULL DEFAULT 0;
