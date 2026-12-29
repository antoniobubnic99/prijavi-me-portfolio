import { getInviteSecret } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe';
import { createHmac, timingSafeEqual } from 'crypto';

export interface OrgRow {
  id: string;
  name: string;
  email: string;
  adresa: string | null;
  oib: string | null;
  stripe_customer_id: string | null;
  aktivan: boolean;
  plan: 'Starter' | 'Pro' | 'Enterprise';
  monthly_quota: number;
}

export const PLAN_CONFIG = {
  Starter:    { quota: 25,  discount: 0.10 },
  Pro:        { quota: 100, discount: 0.20 },
  Enterprise: { quota: 300, discount: 0.20 },
} as const;

export function verifyInviteToken(token: string): { orgId: string; email: string; exp: number; role?: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = createHmac('sha256', getInviteSecret())
    .update(payload)
    .digest('base64url');
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  } catch {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export async function getUserOrg(userId: string): Promise<{ role: 'owner' | 'agent'; org: OrgRow } | null> {
  const svc = createServiceClient();
  const { data: raw } = await svc
    .from('organization_members')
    .select('org_id, role, organizations ( id, name, email, adresa, oib, stripe_customer_id, aktivan, plan, monthly_quota )')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();
  if (!raw) return null;
  const data = raw as unknown as { role: string; organizations: OrgRow | null };
  if (!data.organizations) return null;
  return { role: data.role as 'owner' | 'agent', org: data.organizations };
}

export async function isOrgOwner(userId: string, orgId: string): Promise<boolean> {
  const svc = createServiceClient();
  const { data } = await svc
    .from('organization_members')
    .select('id')
    .eq('user_id', userId)
    .eq('org_id', orgId)
    .eq('role', 'owner')
    .maybeSingle();
  return !!data;
}

export async function getOrgStripeCustomer(org: OrgRow): Promise<string> {
  if (org.stripe_customer_id) return org.stripe_customer_id;

  const svc = createServiceClient();
  const customer = await stripe.customers.create({
    name: org.name,
    email: org.email,
    metadata: { org_id: org.id },
  });

  await svc
    .from('organizations')
    .update({ stripe_customer_id: customer.id } as never)
    .eq('id', org.id);

  return customer.id;
}

export async function getOrgMonthlyUsage(orgId: string): Promise<number> {
  const svc = createServiceClient();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

  const { data: members } = await svc
    .from('organization_members')
    .select('user_id')
    .eq('org_id', orgId);

  if (!members?.length) return 0;
  const userIds = members.map((m: { user_id: string }) => m.user_id);

  const { count } = await svc
    .from('applications')
    .select('id', { count: 'exact', head: true })
    .in('user_id', userIds)
    .eq('status_placanja', 'paid')
    .gte('paid_at', monthStart);

  return count ?? 0;
}
