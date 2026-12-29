-- ============================================================
-- 005_nn_parts.sql — Praćenje obrađenih dijelova NN sitemapa
-- ============================================================

-- Svaki "dio" (part) sitemapa odgovara jednom ili više NN oglasnih brojeva.
-- Kada se pojavi novi dio → novi broj Narodnih novina je izišao.
-- Čuvamo samo dijelove koji su POTPUNO obrađeni (nije zadnji dostupni dio,
-- koji može još rasti dok NN ne objavi sljedeći broj).

CREATE TABLE IF NOT EXISTS public.nn_processed_parts (
  id            BIGINT      PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  year          INT         NOT NULL,
  part          INT         NOT NULL,
  article_count INT         NOT NULL DEFAULT 0,
  added_count   INT         NOT NULL DEFAULT 0,
  processed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(year, part)
);

ALTER TABLE public.nn_processed_parts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "nn_parts_select_admin"
  ON public.nn_processed_parts FOR SELECT
  USING (public.is_admin());
