-- ============================================================
-- 024_pdf_build_queue.sql — Async PDF build queue
-- Razdvaja webhook od sinkronog PDF builda.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pdf_build_jobs (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id  UUID        NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  stripe_event_id TEXT        NOT NULL,
  status          TEXT        NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  attempts        INT         NOT NULL DEFAULT 0,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at    TIMESTAMPTZ
);

ALTER TABLE public.pdf_build_jobs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_pdf_build_jobs_status
  ON public.pdf_build_jobs(status)
  WHERE status IN ('pending', 'failed');

CREATE INDEX IF NOT EXISTS idx_pdf_build_jobs_application_id
  ON public.pdf_build_jobs(application_id);

-- Dodaj processing_status u processed_stripe_events
ALTER TABLE public.processed_stripe_events
  ADD COLUMN IF NOT EXISTS processing_status TEXT NOT NULL DEFAULT 'completed'
    CHECK (processing_status IN ('completed', 'failed'));
