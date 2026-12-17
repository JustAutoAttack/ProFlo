-- A scratch pad is a space with a fixed size (kept in `data`) that holds no spaces.
ALTER TABLE objects ADD COLUMN pad INTEGER NOT NULL DEFAULT 0;
