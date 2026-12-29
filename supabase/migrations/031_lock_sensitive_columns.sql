-- ============================================================
-- 031_lock_sensitive_columns.sql
-- PRIMIJENITI TEK NAKON deploya koda iz istog PR-a: checkout prije toga
-- upisuje include_completeness_check korisničkom sesijom.
--
-- RLS politike ograničavaju retke, ne stupce. Zato je prijavljeni korisnik preko
-- REST API-ja mogao sam postaviti status_placanja = 'paid', upisati si pretplatu
-- ili dokument s tuđim storage_path / krivim brojem stranica.
-- Server koristi service_role i ove izmjene ga ne ograničavaju.
-- ============================================================

-- ── APPLICATIONS ─────────────────────────────────────────────
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.applications FROM anon, authenticated;
GRANT INSERT (user_id, contest_id) ON public.applications TO authenticated;
GRANT UPDATE (client_ime, client_prezime, client_oib) ON public.applications TO authenticated;

DROP POLICY IF EXISTS "apps_update_own" ON public.applications;
CREATE POLICY "apps_update_own"
  ON public.applications FOR UPDATE
  USING (user_id = auth.uid() AND deleted_at IS NULL AND status_placanja = 'unpaid')
  WITH CHECK (user_id = auth.uid());

-- ── DOCUMENTS ────────────────────────────────────────────────
-- Upload i brisanje idu kroz server (service_role). Korisnik smije samo
-- promijeniti vrstu i redoslijed; za to dosad nije bilo politike pa se nije spremalo.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.documents FROM anon, authenticated;
GRANT UPDATE (document_type, redoslijed_ispisa) ON public.documents TO authenticated;

DROP POLICY IF EXISTS "docs_update_own" ON public.documents;
CREATE POLICY "docs_update_own"
  ON public.documents FOR UPDATE
  USING (
    deleted_at IS NULL AND
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = application_id
        AND a.user_id = auth.uid()
        AND a.status_placanja = 'unpaid'
        AND a.deleted_at IS NULL
    )
  );

-- ── USERS ────────────────────────────────────────────────────
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.users FROM anon, authenticated;
GRANT UPDATE (ime, prezime, adresa_posiljatelja, oib, sms_phone) ON public.users TO authenticated;

-- ── USER_SUBSCRIPTIONS ───────────────────────────────────────
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.user_subscriptions FROM anon, authenticated;
DROP POLICY IF EXISTS "own_subscription" ON public.user_subscriptions;
CREATE POLICY "own_subscription"
  ON public.user_subscriptions FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

-- ── PDF_BUILD_JOBS ───────────────────────────────────────────
-- Kod nakon zadnjeg pokušaja upisuje 'abandoned', što je CHECK dosad odbijao.
ALTER TABLE public.pdf_build_jobs DROP CONSTRAINT IF EXISTS pdf_build_jobs_status_check;
ALTER TABLE public.pdf_build_jobs ADD CONSTRAINT pdf_build_jobs_status_check
  CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'abandoned'));
