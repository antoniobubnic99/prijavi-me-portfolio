-- Broj stranica za svaki uploadani dokument (koristi se za izračun cijene)
ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS page_count INTEGER NOT NULL DEFAULT 1;
