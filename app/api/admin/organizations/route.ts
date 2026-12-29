import { getInviteSecret } from '@/lib/secrets';
import { requireAdmin } from '@/lib/auth-helpers';
import { sendOrgInvite } from '@/lib/email';
import { createServiceClient } from '@/lib/supabase/server';
import { stripe } from '@/lib/stripe';
import { createHmac } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dana za vlasnika

function signToken(orgId: string, email: string, role: string): string {
  const payload = Buffer.from(
    JSON.stringify({ orgId, email, role, exp: Date.now() + INVITE_TTL_MS }),
  ).toString('base64url');
  const sig = createHmac('sha256', getInviteSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { name, email, plan } = body as Record<string, unknown>;

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return NextResponse.json({ error: 'Naziv organizacije je obavezan.' }, { status: 422 });
  }
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return NextResponse.json({ error: 'Neispravna email adresa.' }, { status: 422 });
  }
  const validPlans = ['Starter', 'Pro', 'Enterprise'];
  const orgPlan = validPlans.includes(plan as string) ? (plan as string) : 'Starter';
  const monthlyQuota = orgPlan === 'Pro' ? 100 : orgPlan === 'Enterprise' ? 300 : 25;

  const svc = createServiceClient();

  const { data: org, error } = await svc
    .from('organizations')
    .insert({ name: name.trim(), email: email.trim().toLowerCase(), plan: orgPlan, monthly_quota: monthlyQuota } as never)
    .select('id, name, email, plan')
    .single();

  if (error || !org) {
    return NextResponse.json({ error: 'Greška pri kreiranju organizacije.' }, { status: 500 });
  }

  const orgRow = org as { id: string; name: string; email: string };

  // Kreiraj Stripe customer vezan uz organizaciju (ne uz individualnog korisnika)
  try {
    const customer = await stripe.customers.create({
      name: orgRow.name,
      email: orgRow.email,
      metadata: { org_id: orgRow.id, plan: orgPlan },
    });
    await svc
      .from('organizations')
      .update({ stripe_customer_id: customer.id } as never)
      .eq('id', orgRow.id);
  } catch (e) {
    console.error('Stripe customer creation failed for org', orgRow.id, e);
    // Non-fatal: organizacija je kreirana, Stripe customer može biti dodan kasnije
  }

  const token = signToken(orgRow.id, orgRow.email, 'owner');

  await sendOrgInvite({
    to: orgRow.email,
    orgName: orgRow.name,
    inviteToken: token,
    role: 'owner',
  });

  return NextResponse.json({ org: orgRow }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { id } = body as Record<string, unknown>;
  if (!id || typeof id !== 'string') {
    return NextResponse.json({ error: 'Neispravni ID.' }, { status: 400 });
  }

  const svc = createServiceClient();
  const { error } = await svc.from('organizations').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: 'Greška pri brisanju organizacije.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const svc = createServiceClient();
  const { data } = await svc
    .from('organizations')
    .select('id, name, email, created_at')
    .order('created_at', { ascending: false }) as {
      data: Array<{ id: string; name: string; email: string; created_at: string }> | null;
    };

  return NextResponse.json({ orgs: data ?? [] });
}
