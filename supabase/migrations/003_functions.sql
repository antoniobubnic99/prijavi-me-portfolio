-- ============================================================
-- 003_functions.sql — Triggeri, funkcije i cron jobovi
-- ============================================================

-- ── TRIGGER: Auto-kreiranje users retka nakon registracije ──
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, ime, prezime)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'ime', ''),
    COALESCE(NEW.raw_user_meta_data->>'prezime', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ── GDPR: Soft-delete i brisanje dokumenata ──────────────────
-- NAPOMENA: Brisanje iz Supabase Storage se radi iz API routea
-- (/api/cron/gdpr-cleanup) jer pg ima ograničen pristup Storage API-ju.
-- Ova funkcija samo označava redke i briše iz baze.
CREATE OR REPLACE FUNCTION public.gdpr_mark_for_deletion()
RETURNS TABLE(app_id UUID, pdf_path TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH marked AS (
    UPDATE public.applications
    SET deleted_at = NOW()
    WHERE status_slanja = 'poslano'
      AND sent_at < NOW() - INTERVAL '30 days'
      AND deleted_at IS NULL
    RETURNING applications.id AS app_id, applications.final_pdf_path AS pdf_path
  )
  SELECT m.app_id, m.pdf_path FROM marked m;
END;
$$;

-- ── STORAGE BUCKETS (pokrenuti jednom ručno) ─────────────────
-- Kreiraj buckete u Supabase Storage:
--
-- 1. documents-private (privatni bucket za korisničke PDFove)
-- 2. final-pdfs-private (privatni bucket za finalne PDFove)
--
-- Storage RLS politike za documents-private:
--   - INSERT: auth.uid() = owner_user_id (provjera na app razini)
--   - SELECT: is_admin() = TRUE (samo admin čita)
--   - DELETE: is_admin() = TRUE (samo admin briše)
--
-- Storage RLS politike za final-pdfs-private:
--   - SELECT: is_admin() = TRUE
--   - DELETE: is_admin() = TRUE

-- ── SUPABASE STORAGE POLICIES SQL ────────────────────────────
-- Pokrenuti u SQL editoru NAKON kreiranja bucketa:

-- INSERT policy za documents-private (korisnik uploadá samo u svoju mapu)
-- CREATE POLICY "documents_insert_own_user"
-- ON storage.objects FOR INSERT
-- WITH CHECK (
--   bucket_id = 'documents-private'
--   AND (storage.foldername(name))[1] = auth.uid()::text
-- );
--
-- SELECT policy za documents-private (admin download)
-- CREATE POLICY "documents_select_admin"
-- ON storage.objects FOR SELECT
-- USING (
--   bucket_id = 'documents-private'
--   AND public.is_admin()
-- );
--
-- SELECT policy za final-pdfs-private (admin download)
-- CREATE POLICY "final_pdfs_select_admin"
-- ON storage.objects FOR SELECT
-- USING (
--   bucket_id = 'final-pdfs-private'
--   AND public.is_admin()
-- );

-- ── pg_cron (aktivirati ako je dostupno na Supabase planu) ───
-- Provjeri: SELECT * FROM cron.job; — ako radi, odkomentiraj:
--
-- SELECT cron.schedule(
--   'gdpr-cleanup',
--   '0 2 * * *',
--   $$SELECT public.gdpr_mark_for_deletion()$$
-- );
