-- B2B billing: Stripe Customer ID po organizaciji
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT UNIQUE;

-- pg_cron fallback za PDF queue (svakih 10 minuta)
-- Zahtijeva pg_cron i pg_net ekstenzije (dostupno na Supabase Free tier)
-- Prije pokretanja, postavi:
--   ALTER DATABASE postgres SET app.base_url = 'https://tvoja-app.vercel.app';
--   ALTER DATABASE postgres SET app.cron_secret = 'tvoj-cron-secret';

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'pdf-queue-fallback',
  '*/10 * * * *',
  $$
    SELECT net.http_post(
      url        := current_setting('app.base_url') || '/api/cron/process-pdf-queue',
      headers    := ('{"Authorization": "Bearer ' || current_setting('app.cron_secret') || '"}')::jsonb,
      body       := '{}'::jsonb
    );
  $$
);
