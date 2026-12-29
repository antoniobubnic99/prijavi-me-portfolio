-- Migration 017: Add izvor (source) column to contests
ALTER TABLE contests ADD COLUMN IF NOT EXISTS izvor text NOT NULL DEFAULT 'NN';

-- Index for filtering by source
CREATE INDEX IF NOT EXISTS contests_izvor_idx ON contests (izvor);
