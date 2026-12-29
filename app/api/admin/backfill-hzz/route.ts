import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { fetchJobDetail } from '@/lib/hzz-scraper';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const auth = req.headers.get('Authorization');
  if (!isCronAuthorized(auth)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceClient();

  const { data: rawContests } = await supabase
    .from('contests')
    .select('id, izvor_link')
    .eq('izvor', 'HZZ')
    .is('tekst_natjecaja', null)
    .limit(50);

  const contests = (rawContests ?? []) as unknown as Array<{ id: string; izvor_link: string | null }>;

  if (!contests.length) {
    return NextResponse.json({ message: 'Nema HZZ natječaja za backfill', updated: 0 });
  }

  let updated = 0;
  const errors: string[] = [];

  for (const c of contests) {
    const match = c.izvor_link?.match(/WebSifra=(\d+)/);
    if (!match) continue;

    const webSifra = match[1];

    try {
      await new Promise(r => setTimeout(r, 400));
      const detail = await fetchJobDetail(webSifra);
      if (!detail?.tekst) continue;

      const { error } = await supabase
        .from('contests')
        .update({
          tekst_natjecaja: detail.tekst,
          institucija: detail.institucija || undefined,
        } as never)
        .eq('id', c.id);

      if (error) errors.push(`${webSifra}: ${error.message}`);
      else updated++;
    } catch (e) {
      errors.push(`${webSifra}: ${e}`);
    }
  }

  return NextResponse.json({ total: rawContests?.length ?? 0, updated, errors: errors.length ? errors : undefined });
}
