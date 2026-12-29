import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { extractCityForContest } from '@/lib/hr-locations';
import { NextResponse } from 'next/server';

type Row = { id: string; lokacija: string | null; adresa_primatelja: string; institucija: string };

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const svc = createServiceClient();
  const { data: rows, error } = await svc
    .from('contests')
    .select('id, lokacija, adresa_primatelja, institucija') as { data: Row[] | null; error: unknown };

  if (error || !rows) return NextResponse.json({ error: 'DB fetch failed' }, { status: 500 });

  let updated = 0;
  const errors: string[] = [];

  for (const row of rows) {
    const clean = extractCityForContest(row.lokacija, row.adresa_primatelja, row.institucija);
    if (!clean || clean === row.lokacija) continue;

    const { error: upErr } = await svc
      .from('contests')
      .update({ lokacija: clean } as never)
      .eq('id', row.id);

    if (upErr) errors.push(row.id);
    else updated++;
  }

  return NextResponse.json({ total: rows.length, updated, errors });
}
