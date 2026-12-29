ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS include_completeness_check BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS completeness_result        JSONB;

-- completeness_result shape:
-- { complete: bool, score: 0-100, present: string[], missing: string[], notes: string }
