-- 027_org_invites.sql
-- Praćenje poslanh pozivnica za B2B organizacije (N16)

CREATE TABLE IF NOT EXISTS public.org_invites (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invited_email TEXT NOT NULL,
  invited_by   UUID REFERENCES public.users(id) ON DELETE SET NULL,
  token_hash   TEXT NOT NULL UNIQUE,
  expires_at   TIMESTAMPTZ NOT NULL,
  accepted_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX org_invites_email_idx ON public.org_invites (invited_email);
CREATE INDEX org_invites_org_idx   ON public.org_invites (org_id);

ALTER TABLE public.org_invites ENABLE ROW LEVEL SECURITY;

-- Vlasnici organizacije mogu vidjeti pozivnice
CREATE POLICY "org_owners_view_invites"
  ON public.org_invites FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_members
      WHERE org_id = org_invites.org_id
        AND user_id = auth.uid()
        AND role = 'owner'
    )
  );
