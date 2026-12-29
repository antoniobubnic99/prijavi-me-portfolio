ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT UNIQUE;

CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  id                      UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id                 UUID        REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  stripe_customer_id      TEXT        NOT NULL,
  stripe_subscription_id  TEXT        UNIQUE NOT NULL,
  status                  TEXT        NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'past_due', 'canceled', 'trialing')),
  current_period_end      TIMESTAMPTZ NOT NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  canceled_at             TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_subscriptions_user_active
  ON public.user_subscriptions(user_id)
  WHERE status IN ('active', 'trialing');

ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own_subscription" ON public.user_subscriptions
  FOR ALL USING (user_id = auth.uid() OR public.is_admin());
