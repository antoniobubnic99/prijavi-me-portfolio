-- 016_lokacija_vrsta_ugovora.sql
-- Dodaje lokaciju radnog mjesta i vrstu ugovora na natječaje.
-- Vrijednosti se auto-parsiraju iz adrese/teksta, admin ih može korigirati.

ALTER TABLE public.contests
  ADD COLUMN IF NOT EXISTS lokacija TEXT,
  ADD COLUMN IF NOT EXISTS vrsta_ugovora TEXT;
