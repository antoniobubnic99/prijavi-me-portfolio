-- ============================================================
-- 001_schema.sql — Osnovna shema baze podataka
-- Pokrenuti u Supabase SQL Editoru
-- ============================================================

-- Proširenje auth.users s korisničkim podacima
CREATE TABLE public.users (
  id                  UUID        REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email               TEXT        NOT NULL,
  ime                 TEXT        NOT NULL DEFAULT '',
  prezime             TEXT        NOT NULL DEFAULT '',
  adresa_posiljatelja TEXT,
  oib                 TEXT        CHECK (oib ~ '^\d{11}$'),
  is_admin            BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Natječaji (dodaje admin)
CREATE TABLE public.contests (
  id                UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  naslov            TEXT        NOT NULL,
  institucija       TEXT        NOT NULL,
  adresa_primatelja TEXT        NOT NULL,
  rok_prijave       DATE,
  izvor_link        TEXT,
  aktivan           BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prijave korisnika
CREATE TABLE public.applications (
  id                    UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id               UUID        REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  contest_id            UUID        REFERENCES public.contests(id) ON DELETE CASCADE NOT NULL,
  status_placanja       TEXT        NOT NULL DEFAULT 'unpaid'
                          CHECK (status_placanja IN ('unpaid', 'paid')),
  status_slanja         TEXT        NOT NULL DEFAULT 'u_obradi'
                          CHECK (status_slanja IN ('u_obradi', 'poslano', 'uruceno')),
  tracking_code         TEXT,
  stripe_session_id     TEXT        UNIQUE,
  stripe_payment_intent TEXT,
  final_pdf_path        TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at               TIMESTAMPTZ,
  sent_at               TIMESTAMPTZ,
  deleted_at            TIMESTAMPTZ
);

-- Uploadani dokumenti
CREATE TABLE public.documents (
  id                UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  application_id    UUID        REFERENCES public.applications(id) ON DELETE CASCADE NOT NULL,
  storage_path      TEXT        NOT NULL,
  document_type     TEXT        NOT NULL
                      CHECK (document_type IN (
                        'zivotopis',
                        'domovnica',
                        'diploma',
                        'potvrda_o_nekaznjivosti',
                        'motivacijsko_pismo',
                        'ostalo'
                      )),
  redoslijed_ispisa INTEGER     NOT NULL DEFAULT 0,
  naziv_datoteke    TEXT,
  velicina_bytes    BIGINT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit log za GDPR
CREATE TABLE public.audit_log (
  id             BIGSERIAL   PRIMARY KEY,
  actor_id       UUID        REFERENCES public.users(id) ON DELETE SET NULL,
  action         TEXT        NOT NULL CHECK (action IN ('view', 'print', 'delete', 'download')),
  application_id UUID        REFERENCES public.applications(id) ON DELETE SET NULL,
  ip_address     INET,
  metadata       JSONB,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeksi za performanse
CREATE INDEX idx_applications_user_id     ON public.applications(user_id);
CREATE INDEX idx_applications_contest_id  ON public.applications(contest_id);
CREATE INDEX idx_applications_status      ON public.applications(status_placanja, status_slanja);
CREATE INDEX idx_documents_application_id ON public.documents(application_id);
CREATE INDEX idx_audit_log_actor_id       ON public.audit_log(actor_id);
CREATE INDEX idx_audit_log_created_at     ON public.audit_log(created_at DESC);
