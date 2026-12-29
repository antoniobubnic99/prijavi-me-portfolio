-- ============================================================
-- 025_atomic_quota.sql — Atomic quota/discount check functions
-- ============================================================

-- Atomarna provjera godišnjeg discount capa za subscription korisnike.
CREATE OR REPLACE FUNCTION check_yearly_discount_available(p_user_id UUID, p_cap INT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_used INT;
BEGIN
  PERFORM pg_advisory_xact_lock(('x' || substr(md5(p_user_id::text), 1, 16))::bit(64)::bigint);

  SELECT COUNT(*) INTO v_used
  FROM public.applications
  WHERE user_id = p_user_id
    AND subscription_discount_applied = true
    AND status_placanja = 'paid'
    AND paid_at >= date_trunc('year', NOW());

  RETURN v_used < p_cap;
END;
$$;

-- Atomarna provjera mjese?ne B2B kvote za organizaciju.
CREATE OR REPLACE FUNCTION check_org_quota_available(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_quota    INT;
  v_used     INT;
  v_user_ids UUID[];
BEGIN
  PERFORM pg_advisory_xact_lock(('x' || substr(md5(p_org_id::text), 1, 16))::bit(64)::bigint);

  SELECT monthly_quota INTO v_quota
  FROM public.organizations
  WHERE id = p_org_id;

  IF v_quota IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT ARRAY_AGG(user_id) INTO v_user_ids
  FROM public.organization_members
  WHERE org_id = p_org_id;

  IF v_user_ids IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT COUNT(*) INTO v_used
  FROM public.applications
  WHERE user_id = ANY(v_user_ids)
    AND status_placanja = 'paid'
    AND paid_at >= date_trunc('month', NOW());

  RETURN v_used < v_quota;
END;
$$;

-- Proširi status_slanja constraint s novim stanjima
ALTER TABLE public.applications
  DROP CONSTRAINT IF EXISTS applications_status_slanja_check;

ALTER TABLE public.applications
  ADD CONSTRAINT applications_status_slanja_check
    CHECK (status_slanja IN ('u_obradi', 'poslano', 'uruceno', 'failed', 'vraceno', 'refunded'));
