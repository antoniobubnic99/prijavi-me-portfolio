-- ============================================================
-- 013_stripe_idempotency.sql — Idempotency zaštita za Stripe webhooks
-- ============================================================
-- Sprječava duplikat obrade kada Stripe pošalje isti event više puta.

CREATE TABLE IF NOT EXISTS public.processed_stripe_events (
  stripe_event_id  TEXT        PRIMARY KEY,
  processed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Samo service role smije pisati; nitko drugi nema pristup
ALTER TABLE public.processed_stripe_events ENABLE ROW LEVEL SECURITY;
