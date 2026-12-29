-- ============================================================
-- 015_rls_soft_delete.sql
-- Dodaje deleted_at IS NULL provjeru u RLS politike da bi
-- soft-deleted zapisi bili nevidljivi korisnicima putem direktnog API-ja.
-- Admini i dalje mogu vidjeti sve (is_admin() bypass).
-- ============================================================

-- ── APPLICATIONS ─────────────────────────────────────────────

DROP POLICY IF EXISTS "apps_select_own" ON public.applications;
CREATE POLICY "apps_select_own"
  ON public.applications FOR SELECT
  USING (
    (user_id = auth.uid() AND deleted_at IS NULL)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "apps_update_own" ON public.applications;
CREATE POLICY "apps_update_own"
  ON public.applications FOR UPDATE
  USING (user_id = auth.uid() AND deleted_at IS NULL);

-- ── DOCUMENTS ────────────────────────────────────────────────

DROP POLICY IF EXISTS "docs_select_own" ON public.documents;
CREATE POLICY "docs_select_own"
  ON public.documents FOR SELECT
  USING (
    (
      deleted_at IS NULL AND
      EXISTS (
        SELECT 1 FROM public.applications a
        WHERE a.id = application_id
          AND a.user_id = auth.uid()
          AND a.deleted_at IS NULL
      )
    )
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "docs_insert_own" ON public.documents;
CREATE POLICY "docs_insert_own"
  ON public.documents FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = application_id
        AND a.user_id = auth.uid()
        AND a.status_placanja = 'unpaid'
        AND a.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS "docs_delete_own" ON public.documents;
CREATE POLICY "docs_delete_own"
  ON public.documents FOR DELETE
  USING (
    (
      deleted_at IS NULL AND
      EXISTS (
        SELECT 1 FROM public.applications a
        WHERE a.id = application_id
          AND a.user_id = auth.uid()
          AND a.status_placanja = 'unpaid'
          AND a.deleted_at IS NULL
      )
    )
    OR public.is_admin()
  );
