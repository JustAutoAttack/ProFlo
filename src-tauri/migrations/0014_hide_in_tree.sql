-- Schema version 14: a space can leave its contents out of the tree.
-- Scratch pads are gone. Each existing pad becomes an ordinary space that keeps its
-- contents and stays hidden in the tree, as it was. The `pad` column is left unused.
ALTER TABLE objects ADD COLUMN hide_in_tree INTEGER NOT NULL DEFAULT 0;
UPDATE objects SET hide_in_tree = 1, pad = 0, data = NULL WHERE pad = 1;
