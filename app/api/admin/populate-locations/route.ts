import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { extractLokacija, extractVrstaUgovora } from '@/lib/hr-locations';

type ContestRow = {
  id: string; adresa_primatelja: string; tekst_natjecaja: string | null;
  naslov: string; lokacija: string | null; vrsta_ugovora: string | null;
};

async function runPopulate(supabase: Awaited<ReturnType<typeof createServiceClient>>) {
  const { data: rawContests, error: fetchError } = await supabase
    .from('contests')
    .select('id, adresa_primatelja, tekst_natjecaja, naslov, lokacija, vrsta_ugovora');

  if (fetchError) return { error: fetchError.message };

  const contests = (rawContests ?? []) as unknown as ContestRow[];
  let updated = 0;

  for (const c of contests) {
    const needsLokacija = !c.lokacija;
    const needsVrsta = !c.vrsta_ugovora;
    if (!needsLokacija && !needsVrsta) continue;

    const update: Record<string, string | null> = {};
    if (needsLokacija) update.lokacija = extractLokacija(c.adresa_primatelja);
    if (needsVrsta) update.vrsta_ugovora = extractVrstaUgovora(c.tekst_natjecaja ?? c.naslov);

    if (Object.values(update).some(v => v !== null)) {
      await supabase.from('contests').update(update as never).eq('id', c.id);
      updated++;
    }
  }

  return { updated, total: contests.length };
}

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const svc = createServiceClient();
  const result = await runPopulate(svc);
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 500 });

  return NextResponse.redirect(
    new URL('/admin/review-contests', process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
    { status: 303 },
  );
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const svc = createServiceClient();
  const result = await runPopulate(svc);
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 500 });

  return NextResponse.json(result);
}
