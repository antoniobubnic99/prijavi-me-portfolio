ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'Starter'
    CHECK (plan IN ('Starter', 'Pro', 'Enterprise')),
  ADD COLUMN IF NOT EXISTS monthly_quota INTEGER NOT NULL DEFAULT 25;

COMMENT ON COLUMN public.organizations.plan IS 'B2B plan: Starter (25/mj), Pro (100/mj), Enterprise (300/mj)';
COMMENT ON COLUMN public.organizations.monthly_quota IS 'Maksimalni broj placenih prijava u kalendarskom mjesecu';
