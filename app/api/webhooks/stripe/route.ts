import Stripe from 'stripe';
import { createServiceClient } from '@/lib/supabase/server';
import { sendPaymentConfirmation, sendAdminNewApplication } from '@/lib/email';
import { NextRequest, NextResponse } from 'next/server';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Nedostaje stripe-signature zaglavlje' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error('Stripe webhook signature verification failed:', err);
    return NextResponse.json({ error: 'Neispravan potpis' }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const applicationId = session.metadata?.application_id;

    if (!applicationId) {
      console.error('Webhook: missing application_id in metadata', session.id);
      return NextResponse.json({ error: 'Nedostaje application_id u metapodacima' }, { status: 400 });
    }

    const supabase = createServiceClient();

    // Idempotency: provjeri je li ovaj Stripe event već obrađen
    const { data: alreadyProcessed } = await supabase
      .from('processed_stripe_events')
      .select('stripe_event_id')
      .eq('stripe_event_id', event.id)
      .maybeSingle();

    if (alreadyProcessed) {
      console.log('Webhook: duplicate event, skipping', event.id);
      return NextResponse.json({ received: true, duplicate: true });
    }

    const { error } = await supabase
      .from('applications')
      .update({
        status_placanja: 'paid',
        status_slanja: 'u_obradi',
        stripe_session_id: session.id,
        stripe_payment_intent: session.payment_intent as string,
        paid_at: new Date().toISOString(),
        ...(session.metadata?.discount_applied === 'true' ? { subscription_discount_applied: true } : {}),
      } as never)
      .eq('id', applicationId)
      .eq('status_placanja', 'unpaid');

    if (error) {
      console.error('DB update error after payment:', error);
      return NextResponse.json({ error: 'Greška ažuriranja baze' }, { status: 500 });
    }

    // PDF build ide u async queue — ne blokira webhook odgovor.
    // UNIQUE(stripe_event_id) + ignoreDuplicates: ponovljeni event ne stvara drugi posao.
    const { error: jobError } = await supabase
      .from('pdf_build_jobs')
      .upsert({
        application_id: applicationId,
        stripe_event_id: event.id,
        status: 'pending',
      } as never, { onConflict: 'stripe_event_id', ignoreDuplicates: true });

    if (jobError) {
      console.error('PDF job insert error:', applicationId, jobError);
      return NextResponse.json({ error: 'Greška upisa PDF posla' }, { status: 500 });
    }

    // Event se označava obrađenim tek na kraju: ako nešto iznad padne, Stripe
    // ponavlja isporuku i koraci iznad se smiju ponoviti.
    const { error: insertError } = await supabase
      .from('processed_stripe_events')
      .insert({ stripe_event_id: event.id } as never);

    if (insertError?.code === '23505') {
      // Usporedna isporuka istog eventa je stigla prva i šalje mailove
      return NextResponse.json({ received: true, duplicate: true });
    }
    if (insertError) {
      console.error('Stripe event marker error:', event.id, insertError);
      return NextResponse.json({ error: 'Greška upisa eventa' }, { status: 500 });
    }

    // Emailovi — fire-and-forget
    const { data: appData } = await supabase
      .from('applications')
      .select('users ( email, ime, prezime ), contests ( naslov, institucija )')
      .eq('id', applicationId)
      .single();

    if (appData) {
      const appRow = appData as unknown as {
        users: { email: string; ime: string; prezime: string } | null;
        contests: { naslov: string; institucija: string } | null;
      };
      const u = appRow.users;
      const c = appRow.contests;
      const emailTo = u?.email ?? session.customer_email;
      if (emailTo && u && c) {
        sendPaymentConfirmation({
          to: emailTo,
          ime: u.ime,
          prezime: u.prezime,
          contestName: c.naslov,
          institucija: c.institucija,
          applicationId,
        }).catch(e => console.error('Payment email failed:', e?.message ?? e));

        sendAdminNewApplication({
          ime: u.ime,
          prezime: u.prezime,
          contestName: c.naslov,
          institucija: c.institucija,
          applicationId,
        }).catch(e => console.error('Admin email failed:', e?.message ?? e));
      }
    }
  }

  // Subscription eventi (F2)
  if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated') {
    const sub = event.data.object as Stripe.Subscription;
    const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
    const supabase = createServiceClient();

    const { data: userRaw } = await supabase
      .from('users')
      .select('id')
      .eq('stripe_customer_id', customerId)
      .maybeSingle();

    const user = userRaw as { id: string } | null;
    if (user) {
      await supabase.from('user_subscriptions').upsert({
        user_id: user.id,
        stripe_customer_id: customerId,
        stripe_subscription_id: sub.id,
        status: sub.status as string,
        current_period_end: new Date((sub as unknown as { current_period_end: number }).current_period_end * 1000).toISOString(),
      } as never, { onConflict: 'stripe_subscription_id' });
    }
  }

  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription;
    const supabase = createServiceClient();
    await supabase
      .from('user_subscriptions')
      .update({ status: 'canceled', canceled_at: new Date().toISOString() } as never)
      .eq('stripe_subscription_id', sub.id);
  }

  return NextResponse.json({ received: true });
}
