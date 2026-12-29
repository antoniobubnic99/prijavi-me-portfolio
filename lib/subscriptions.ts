import { stripe } from '@/lib/stripe';
import { createServiceClient } from '@/lib/supabase/server';
import type { SupabaseClient } from '@supabase/supabase-js';

export const SUBSCRIPTION_DISCOUNT = 0.20;
export const YEARLY_DISCOUNT_CAP = 20;

export async function getDiscountUsedThisYear(userId: string): Promise<number> {
  const svc = createServiceClient();
  const yearStart = new Date(new Date().getFullYear(), 0, 1).toISOString();
  const { count } = await svc
    .from('applications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('subscription_discount_applied', true)
    .eq('status_placanja', 'paid')
    .gte('paid_at', yearStart);
  return count ?? 0;
}

export async function hasActiveSubscription(userId: string): Promise<boolean> {
  const svc = createServiceClient();
  const { data } = await svc
    .from('user_subscriptions')
    .select('id')
    .eq('user_id', userId)
    .in('status', ['active', 'trialing'])
    .maybeSingle();
  return !!data;
}

export async function getUserSubscription(userId: string) {
  const svc = createServiceClient();
  const { data } = await svc
    .from('user_subscriptions')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['active', 'trialing', 'past_due'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function getOrCreateStripeCustomer(
  userId: string,
  email: string,
  supabase?: SupabaseClient
): Promise<string> {
  const svc = supabase ?? createServiceClient();

  const { data: userRaw } = await svc
    .from('users')
    .select('stripe_customer_id')
    .eq('id', userId)
    .single();

  const user = userRaw as { stripe_customer_id: string | null } | null;
  if (user?.stripe_customer_id) return user.stripe_customer_id;

  const customer = await stripe.customers.create({ email, metadata: { user_id: userId } });

  await svc
    .from('users')
    .update({ stripe_customer_id: customer.id } as never)
    .eq('id', userId);

  return customer.id;
}

export async function createSubscriptionCheckoutSession(
  userId: string,
  userEmail: string
): Promise<string> {
  const customerId = await getOrCreateStripeCustomer(userId, userEmail);

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: process.env.STRIPE_SUBSCRIPTION_PRICE_ID!, quantity: 1 }],
    metadata: { user_id: userId },
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/subscription?subscribed=1`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/subscription`,
  });

  return session.url!;
}

export async function createBillingPortalSession(customerId: string): Promise<string> {
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/subscription`,
  });
  return session.url;
}
