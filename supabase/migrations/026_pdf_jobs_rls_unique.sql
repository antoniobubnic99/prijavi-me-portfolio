-- ============================================================
-- 026_pdf_jobs_rls_unique.sql
-- ============================================================

-- N2: UNIQUE na stripe_event_id — zaštita od Stripe at-least-once delivery
ALTER TABLE public.pdf_build_jobs
  ADD CONSTRAINT pdf_build_jobs_stripe_event_id_unique UNIQUE (stripe_event_id);

-- N10: RLS politike za pdf_build_jobs
-- Autentificirani korisnici ne smiju direktno čitati/pisati jobove
CREATE POLICY "pdf_build_jobs_no_user_access"
  ON public.pdf_build_jobs
  FOR ALL
  TO authenticated
  USING (false)
  WITH CHECK (false);
