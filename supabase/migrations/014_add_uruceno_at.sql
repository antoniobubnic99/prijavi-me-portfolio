ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS uruceno_at TIMESTAMPTZ;
