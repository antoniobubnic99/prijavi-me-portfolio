-- ============================================================
-- 002_rls.sql — Row Level Security politike
-- ============================================================

ALTER TABLE public.users       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contests     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log    ENABLE ROW LEVEL SECURITY;

-- Helper: provjera admin statusa bez rekurzije
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT is_admin FROM public.users WHERE id = auth.uid()),
    FALSE
  );
$$;

-- ── USERS ────────────────────────────────────────────────────
CREATE POLICY "users_select_own"
  ON public.users FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "users_insert_own"
  ON public.users FOR INSERT
  WITH CHECK (id = auth.uid());

CREATE POLICY "users_update_own"
  ON public.users FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid() AND
    -- Korisnik ne može sebi dodijeliti admin ulogu
    is_admin = (SELECT is_admin FROM public.users WHERE id = auth.uid())
  );

CREATE POLICY "users_update_admin"
  ON public.users FOR UPDATE
  USING (public.is_admin());

-- ── CONTESTS ─────────────────────────────────────────────────
CREATE POLICY "contests_select_active"
  ON public.contests FOR SELECT
  USING (aktivan = TRUE OR public.is_admin());

CREATE POLICY "contests_insert_admin"
  ON public.contests FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "contests_update_admin"
  ON public.contests FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "contests_delete_admin"
  ON public.contests FOR DELETE
  USING (public.is_admin());

-- ── APPLICATIONS ─────────────────────────────────────────────
CREATE POLICY "apps_select_own"
  ON public.applications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "apps_insert_own"
  ON public.applications FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "apps_update_own"
  ON public.applications FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "apps_update_admin"
  ON public.applications FOR UPDATE
  USING (public.is_admin());

-- ── DOCUMENTS ────────────────────────────────────────────────
CREATE POLICY "docs_select_own"
  ON public.documents FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = application_id AND a.user_id = auth.uid()
    )
    OR public.is_admin()
  );

CREATE POLICY "docs_insert_own"
  ON public.documents FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = application_id
        AND a.user_id = auth.uid()
        AND a.status_placanja = 'unpaid'
    )
  );

CREATE POLICY "docs_delete_own"
  ON public.documents FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = application_id
        AND a.user_id = auth.uid()
        AND a.status_placanja = 'unpaid'
    )
    OR public.is_admin()
  );

-- ── AUDIT LOG ────────────────────────────────────────────────
-- Samo admin čita; inserti se rade kroz SECURITY DEFINER funkciju
CREATE POLICY "audit_select_admin"
  ON public.audit_log FOR SELECT
  USING (public.is_admin());

-- Funkcija za pisanje audit loga (zaobilazi RLS)
CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_action         TEXT,
  p_application_id UUID,
  p_ip_address     TEXT DEFAULT NULL,
  p_metadata       JSONB DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.audit_log (actor_id, action, application_id, ip_address, metadata)
  VALUES (auth.uid(), p_action, p_application_id, p_ip_address::INET, p_metadata);
END;
$$;
