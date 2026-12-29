-- 029: Parcijalni unique index na contests.izvor_link
-- Sprječava duplikate ako nn_seen_ids izgubi zapis (DB rollback, transient greška).
-- Parcijalni (WHERE izvor_link IS NOT NULL) da ne blokira ručno dodane natječaje bez linka.
CREATE UNIQUE INDEX IF NOT EXISTS contests_izvor_link_unique
  ON public.contests (izvor_link)
  WHERE izvor_link IS NOT NULL;
