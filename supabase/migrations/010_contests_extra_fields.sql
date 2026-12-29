-- Dodaje polja za odjel, radno mjesto, puni tekst natječaja i napomenu na kuverty
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS odjel TEXT;
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS radno_mjesto TEXT;
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS tekst_natjecaja TEXT;
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS napomena_kuverte TEXT;
