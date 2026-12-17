-- Schema version 6: turning and cropping images.
ALTER TABLE placements ADD COLUMN rotation REAL NOT NULL DEFAULT 0;
ALTER TABLE placements ADD COLUMN crop_x REAL;
ALTER TABLE placements ADD COLUMN crop_y REAL;
ALTER TABLE placements ADD COLUMN crop_w REAL;
ALTER TABLE placements ADD COLUMN crop_h REAL;
