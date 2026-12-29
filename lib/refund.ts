import type { SupabaseClient } from '@supabase/supabase-js';
import { stripe } from '@/lib/stripe';
import { sendApplicationRefunded } from '@/lib/email';

type AppRow = {
  stripe_payment_intent: string | null;
  status_slanja: string;
  users: { ime: string; prezime: string; email: string } | null;
  contests: { naslov: string; institucija: string } | null;
};

/**
 * Vraća novac za prijavu čiji PDF nije uspio i obavještava korisnika.
 * Baca grešku ako povrat ne uspije, pa se prijava ne označi vraćenom.
 * Ponovljeni poziv ne radi drugi povrat (status + Stripe idempotency key).
 */
export async function issueRefundAndNotify(supabase: SupabaseClient, applicationId: string) {
  const { data, error } = await supabase
    .from('applications')
    .select('stripe_payment_intent, status_slanja, users ( ime, prezime, email ), contests ( naslov, institucija )')
    .eq('id', applicationId)
    .single();

  if (error || !data) throw new Error(`Povrat: prijava ${applicationId} nije učitana: ${error?.message}`);
  const app = data as unknown as AppRow;
  if (app.status_slanja === 'refunded') return;
  if (!app.stripe_payment_intent) throw new Error(`Povrat: prijava ${applicationId} nema payment intent`);

  await stripe.refunds.create(
    { payment_intent: app.stripe_payment_intent },
    { idempotencyKey: `refund-${applicationId}` },
  );

  const { error: updateError } = await supabase
    .from('applications')
    .update({ status_slanja: 'refunded' } as never)
    .eq('id', applicationId);
  if (updateError) throw new Error(`Povrat: status prijave ${applicationId} nije spremljen: ${updateError.message}`);

  if (app.users?.email && app.contests) {
    await sendApplicationRefunded({
      to: app.users.email,
      ime: app.users.ime,
      prezime: app.users.prezime,
      contestName: app.contests.naslov,
      institucija: app.contests.institucija,
      applicationId,
    });
  }
}
