ALTER TABLE public.contest_alerts
  ADD COLUMN IF NOT EXISTS channel     TEXT NOT NULL DEFAULT 'email'
    CHECK (channel IN ('email', 'sms', 'both')),
  ADD COLUMN IF NOT EXISTS institucija TEXT;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS sms_phone TEXT;
