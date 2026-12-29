-- Dodaj soft-delete stupac na documents tablicu
ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Indeks za brzo filtriranje aktivnih dokumenata i GDPR cleanup
CREATE INDEX IF NOT EXISTS idx_documents_deleted_at
  ON public.documents (deleted_at)
  WHERE deleted_at IS NULL;

-- Indeks za GDPR cleanup po datumu uploada
CREATE INDEX IF NOT EXISTS idx_documents_created_at
  ON public.documents (created_at);
