-- Schema version 6

-- 0 used to mean "as created", read from the id. Ids will stop counting up, so write it down.
UPDATE placements SET z = id WHERE z = 0;
