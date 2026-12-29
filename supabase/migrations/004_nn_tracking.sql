-- ============================================================
-- 004_nn_tracking.sql — Praćenje obrađenih NN članaka
-- ============================================================

-- Tablica za praćenje svih pokušanih NN article ID-eva
-- (i onih koji su postali natječaji i onih koji su preskočeni)
CREATE TABLE IF NOT EXISTS public.nn_seen_ids (
  article_id  TEXT        PRIMARY KEY,
  seen_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  was_contest BOOLEAN     NOT NULL DEFAULT FALSE
);

-- Samo admin čita; service role piše (iz cron joба)
ALTER TABLE public.nn_seen_ids ENABLE ROW LEVEL SECURITY;

CREATE POLICY "nn_seen_select_admin"
  ON public.nn_seen_ids FOR SELECT
  USING (public.is_admin());
