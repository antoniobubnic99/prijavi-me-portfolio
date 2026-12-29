-- ============================================================
-- 018_contest_alerts.sql
-- Alarmi za natječaje — korisnik prima email kad izađe natječaj
-- koji odgovara zadanim kriterijima (lokacija, vrsta ugovora, ključne riječi).
-- ============================================================

CREATE TABLE public.contest_alerts (
  id              UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id         UUID        REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  lokacija        TEXT,
  vrsta_ugovora   TEXT        CHECK (vrsta_ugovora IN ('Određeno', 'Neodređeno', 'Stručno osposobljavanje')),
  kljucne_rijeci  TEXT,
  aktivan         BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contest_alerts_user_id ON public.contest_alerts(user_id);
CREATE INDEX idx_contest_alerts_aktivan ON public.contest_alerts(aktivan) WHERE aktivan = TRUE;

ALTER TABLE public.contest_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "alerts_select_own"
  ON public.contest_alerts FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "alerts_insert_own"
  ON public.contest_alerts FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "alerts_update_own"
  ON public.contest_alerts FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "alerts_delete_own"
  ON public.contest_alerts FOR DELETE
  USING (user_id = auth.uid() OR public.is_admin());
