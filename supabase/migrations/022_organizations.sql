CREATE TABLE IF NOT EXISTS public.organizations (
  id                  UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
  name                TEXT    NOT NULL,
  oib                 TEXT    CHECK (oib ~ '^\d{11}$'),
  email               TEXT    NOT NULL,
  adresa              TEXT,
  stripe_customer_id  TEXT    UNIQUE,
  aktivan             BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id      UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  user_id     UUID REFERENCES public.users(id)         ON DELETE CASCADE NOT NULL,
  role        TEXT NOT NULL DEFAULT 'agent' CHECK (role IN ('owner', 'agent')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(org_id, user_id)
);

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_ime      TEXT,
  ADD COLUMN IF NOT EXISTS client_prezime  TEXT,
  ADD COLUMN IF NOT EXISTS client_oib      TEXT;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_member_select" ON public.organizations
  FOR SELECT USING (
    id IN (SELECT org_id FROM public.organization_members WHERE user_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "org_admin_write" ON public.organizations
  FOR ALL USING (public.is_admin());

CREATE POLICY "member_select" ON public.organization_members
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM public.organization_members WHERE user_id = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "member_admin_write" ON public.organization_members
  FOR ALL USING (public.is_admin());
