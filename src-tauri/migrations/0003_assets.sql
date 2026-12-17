-- Schema version 3: files copied into the library. The id is the SHA-256 of the contents.
CREATE TABLE assets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    file TEXT NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    source_path TEXT NOT NULL
) WITHOUT ROWID;
