import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { fetchAndParseArticle } from '@/lib/nn-scraper';
import { NextRequest, NextResponse } from 'next/server';

// Backfilla NN natječaje koji nemaju tekst — dohvati iz NN i updateaj
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const limit = Number(body.limit ?? 20);

  const supabase = createServiceClient();

  // Dohvati NN natječaje bez teksta (izvor_link sadrži nn.hr)
  const { data: rawContests } = await supabase
    .from('contests')
    .select('id, izvor_link, naslov')
    .is('tekst_natjecaja', null)
    .like('izvor_link', '%narodne-novine%')
    .limit(limit);

  const contestsToFill = (rawContests ?? []) as unknown as Array<{ id: string; izvor_link: string | null; naslov: string }>;

  if (!contestsToFill.length) {
    return NextResponse.json({ message: 'Nema natječaja za backfill', updated: 0 });
  }

  console.log(`[Backfill] Pronađeno ${contestsToFill.length} NN natječaja bez teksta`);

  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const c of contestsToFill) {
    // Izvuci article ID iz linka (npr. o8415543)
    const match = c.izvor_link?.match(/\/([a-z0-9]+)\.html$/);
    if (!match) { skipped++; continue; }

    const articleId = match[1];

    try {
      await new Promise(r => setTimeout(r, 300));
      const parsed = await fetchAndParseArticle(articleId);

      if (!parsed) { skipped++; continue; }

      const { error } = await supabase
        .from('contests')
        .update({
          tekst_natjecaja: parsed.tekst_natjecaja,
          uvjeti: parsed.uvjeti,
          dokumenti_zahtjevi: parsed.dokumenti_zahtjevi,
          radno_mjesto: parsed.radno_mjesto,
          vrsta_ugovora: parsed.vrsta_ugovora,
          lokacija: parsed.lokacija,
          adresa_primatelja: parsed.adresa_primatelja,
          rok_prijave: parsed.rok_prijave,
          odjel: parsed.odjel,
        } as never)
        .eq('id', c.id);

      if (error) {
        errors.push(`${articleId}: ${error.message}`);
      } else {
        updated++;
        console.log(`[Backfill] Updated: ${parsed.institucija.substring(0, 50)}`);
      }
    } catch (e) {
      errors.push(`${articleId}: ${e}`);
    }
  }

  return NextResponse.json({
    total: contestsToFill.length,
    updated,
    skipped,
    errors: errors.length ? errors : undefined,
  });
}
