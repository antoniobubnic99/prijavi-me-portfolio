import { requireUser } from '@/lib/auth-helpers';
import { createSubscriptionCheckoutSession, hasActiveSubscription } from '@/lib/subscriptions';
import { NextResponse } from 'next/server';

export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const alreadySubscribed = await hasActiveSubscription(auth.user.id);
  if (alreadySubscribed) {
    return NextResponse.json({ error: 'Već imate aktivnu pretplatu.' }, { status: 409 });
  }

  try {
    const url = await createSubscriptionCheckoutSession(auth.user.id, auth.user.email!);
    return NextResponse.json({ url });
  } catch (e) {
    console.error('Subscription checkout error:', e);
    return NextResponse.json({ error: 'Greška pri kreiranju pretplate.' }, { status: 500 });
  }
}
