-- What a stacked placement was before, so it can be put back.
ALTER TABLE placements ADD COLUMN pile_dx REAL;
ALTER TABLE placements ADD COLUMN pile_dy REAL;
ALTER TABLE placements ADD COLUMN pile_group INTEGER;
