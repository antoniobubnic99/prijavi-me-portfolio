-- 007_dokumenti_zahtjevi.sql — Zahtijevana dokumentacija po natječaju
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS dokumenti_zahtjevi TEXT;
