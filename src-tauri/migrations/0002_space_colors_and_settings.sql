-- Schema version 2: optional colors on spaces, and a small key/value table for app state
-- such as where you left off. NULL colors mean the default look.
ALTER TABLE objects
ADD COLUMN background TEXT;

ALTER TABLE objects
ADD COLUMN border TEXT;

CREATE TABLE settings (
    KEY TEXT PRIMARY KEY,
    value TEXT NOT NULL
) WITHOUT ROWID;