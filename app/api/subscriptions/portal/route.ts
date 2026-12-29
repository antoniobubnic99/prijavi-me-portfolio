import { requireUser } from '@/lib/auth-helpers';
import { createBillingPortalSession, getOrCreateStripeCustomer } from '@/lib/subscriptions';
import { NextResponse } from 'next/server';

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const customerId = await getOrCreateStripeCustomer(auth.user.id, auth.user.email!);
    const url = await createBillingPortalSession(customerId);
    return NextResponse.json({ url });
  } catch (e) {
    console.error('Billing portal error:', e);
    return NextResponse.json({ error: 'Greška pri otvaranju portala pretplate.' }, { status: 500 });
  }
}
