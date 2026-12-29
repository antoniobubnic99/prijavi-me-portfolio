import { requireUser } from '@/lib/auth-helpers';
import { createCheckoutSession } from '@/lib/stripe';
import { calculateApplicationCost } from '@/lib/pdf-validation';
import { checkRateLimit } from '@/lib/rate-limit';
import { primaPrijave, ROK_ZATVOREN } from '@/lib/deadline';
import { hasActiveSubscription, SUBSCRIPTION_DISCOUNT, YEARLY_DISCOUNT_CAP, getOrCreateStripeCustomer } from '@/lib/subscriptions';
import { getUserOrg, getOrgStripeCustomer, PLAN_CONFIG } from '@/lib/b2b';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const CHECK_PRICE_CENTS = 300;

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimit(`checkout:${auth.user.id}`, 5);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Previse zahtjeva. Pokusajte ponovo za sat vremena.' }, { status: 429 });
  }

  const { application_id, include_check = false } = await req.json();
  if (!application_id) return NextResponse.json({ error: 'Nedostaje ID prijave' }, { status: 400 });

  const { data: app } = await auth.supabase
    .from('applications')
    .select('id, status_placanja, contests ( naslov, rok_prijave, aktivan )')
    .eq('id', application_id)
    .eq('user_id', auth.user.id)
    .single();

  if (!app) return NextResponse.json({ error: 'Prijava nije pronadena' }, { status: 404 });
  if (app.status_placanja === 'paid') return NextResponse.json({ error: 'Prijava je vec placena' }, { status: 409 });

  // RLS neaktivan natječaj može sakriti, pa je i null zatvoren
  const contest = app.contests as unknown as { naslov: string; rok_prijave: string | null; aktivan: boolean } | null;
  if (!contest?.aktivan || !primaPrijave(contest.rok_prijave)) {
    return NextResponse.json({ error: ROK_ZATVOREN }, { status: 409 });
  }

  const { data: docPages } = await auth.supabase
    .from('documents')
    .select('page_count')
    .eq('application_id', application_id)
    .is('deleted_at', null);

  if (!docPages?.length) {
    return NextResponse.json({ error: 'Nema uploadanih dokumenata.' }, { status: 422 });
  }

  // Service client: korisnik ne smije sam mijenjati ovaj stupac (migracija 031).
  // Upisuje se i false, da ranije označena provjera ne ostane uključena bez naplate.
  const svc = createServiceClient();
  const { error: checkError } = await svc
    .from('applications')
    .update({ include_completeness_check: !!include_check } as never)
    .eq('id', application_id)
    .eq('user_id', auth.user.id);
  if (checkError) return NextResponse.json({ error: 'Greška pri spremanju prijave.' }, { status: 500 });

  const totalPages = docPages.reduce((sum, d) => sum + (d.page_count ?? 1), 0);
  let totalEur = calculateApplicationCost(totalPages);

  // B2B plan pricing takes priority over individual subscription
  const orgData = await getUserOrg(auth.user.id);
  let discountApplied = false;

  if (orgData) {
    const config = PLAN_CONFIG[orgData.org.plan];
    // Atomarna provjera kvote — sprjecava race condition
    const { data: quotaOk } = await svc.rpc('check_org_quota_available', { p_org_id: orgData.org.id } as never);
    if (quotaOk) {
      totalEur = totalEur * (1 - config.discount);
      discountApplied = true;
    }
  } else {
    const hasSub = await hasActiveSubscription(auth.user.id);
    if (hasSub) {
      // Atomarna provjera godisnjeg capa — sprjecava race condition
      const { data: discountOk } = await svc.rpc('check_yearly_discount_available', {
        p_user_id: auth.user.id,
        p_cap: YEARLY_DISCOUNT_CAP,
      } as never);
      if (discountOk) {
        totalEur = totalEur * (1 - SUBSCRIPTION_DISCOUNT);
        discountApplied = true;
      }
    }
  }

  let unitAmountCents = Math.round(totalEur * 100);
  if (include_check) unitAmountCents += CHECK_PRICE_CENTS;

  const contestName = contest.naslov;

  const stripeCustomerId = orgData?.org
    ? await getOrgStripeCustomer(orgData.org)
    : await getOrCreateStripeCustomer(auth.user.id, auth.user.email!);

  try {
    const url = await createCheckoutSession(
      application_id, auth.user.email!, contestName, unitAmountCents,
      { customerId: stripeCustomerId, includeCheck: !!include_check, discountApplied }
    );
    return NextResponse.json({ url });
  } catch (e) {
    console.error('Stripe checkout error:', e);
    return NextResponse.json({ error: 'Greska pri kreiranju Stripe sesije.' }, { status: 500 });
  }
}
