import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { getArticleIdsForPart, fetchAndParseArticle } from '@/lib/nn-scraper';
import { chainPost } from '@/lib/internal-url';
import { NextRequest, NextResponse } from 'next/server';

// Jednokratni backfill: ingestira NN natječaje iz raspona sitemap dijelova [fromPart, toPart],
// IGNORIRAJUĆI nn_processed_parts — tako pokupi i starije-ali-još-otvorene natječaje koje
// inkrementalni cron nikad ne bi obradio. Za razliku od /admin/backfill-nn (koji samo puni tekst
// postojećih redova), ova ruta DODAJE nove redove. Ista dedup/filter logika kao scrape-nn.

// Hobby plan reže na 60s. Lančanjem se vrti koliko god puta treba dok se sve ne izvuče.
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const TIME_BUDGET_MS = 40_000;

type Body = {
  fromPart?: number;
  toPart?: number;
  cursorPart?: number;   // resume: dio od kojeg nastaviti
  cursorOffset?: number; // resume: index unutar articleIds tog dijela
};

async function runBackfill(fromPart: number, toPart: number, cursorPart: number, cursorOffset: number) {
  const supabase = createServiceClient();
  const year = new Date().getFullYear();
  const deadline = Date.now() + TIME_BUDGET_MS;

  let totalAdded = 0;
  let totalSkipped = 0;
  const errors: string[] = [];

  for (let part = cursorPart; part <= toPart; part++) {
    const articleIds = await getArticleIdsForPart(year, part);
    if (articleIds.length === 0) continue;

    // Samo za prvi dio u ovom segmentu preskačemo već obrađene (resume offset)
    const startOffset = part === cursorPart ? cursorOffset : 0;

    // Filtriraj već viđene ID-eve
    const { data: seenRows } = await supabase
      .from('nn_seen_ids').select('article_id').in('article_id', articleIds);
    const seenIds = new Set<string | number>(
      ((seenRows ?? []) as unknown as Array<{ article_id: string | number }>).map(r => r.article_id)
    );

    for (let i = startOffset; i < articleIds.length; i++) {
      if (Date.now() > deadline) {
        // Vremenski budžet potrošen — vrati kursor (nastavi od ovog dijela/indexa)
        return { done: false, nextPart: part, nextOffset: i, totalAdded, totalSkipped, errors, year, toPart, fromPart };
      }

      const articleId = articleIds[i];
      if (seenIds.has(articleId)) continue;

      try {
        await new Promise(r => setTimeout(r, 300));
        const contest = await fetchAndParseArticle(articleId);

        if (!contest) {
          await supabase.from('nn_seen_ids').insert({ article_id: articleId, was_contest: false } as never);
          totalSkipped++;
          continue;
        }

        const { error: insertError } = await supabase
          .from('contests')
          .insert(({
            naslov: contest.naslov,
            institucija: contest.institucija,
            odjel: contest.odjel,
            radno_mjesto: contest.radno_mjesto,
            adresa_primatelja: contest.adresa_primatelja,
            rok_prijave: contest.rok_prijave,
            izvor_link: contest.izvor_link,
            nn_broj: contest.nn_broj,
            uvjeti: contest.uvjeti,
            tekst_natjecaja: contest.tekst_natjecaja,
            dokumenti_zahtjevi: contest.dokumenti_zahtjevi,
            vrsta_ugovora: contest.vrsta_ugovora,
            lokacija: contest.lokacija,
            aktivan: true,
          }) as never);

        if (insertError) {
          if (insertError.code === '23505') {
            // Duplikat — već u bazi, samo označi kao viđen
            await supabase.from('nn_seen_ids').upsert({ article_id: articleId, was_contest: true } as never);
          } else {
            // Transient greška — NE označavaj kao viđen da se pokuša ponovo
            errors.push(`${articleId}: ${insertError.message}`);
          }
        } else {
          await supabase.from('nn_seen_ids').insert({ article_id: articleId, was_contest: true } as never);
          totalAdded++;
        }
      } catch (e) {
        errors.push(`${articleId}: ${e}`);
      }
    }
  }

  return { done: true, nextPart: toPart + 1, nextOffset: 0, totalAdded, totalSkipped, errors, year, toPart, fromPart };
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Body;
  const fromPart = Number(body.fromPart ?? 1) || 1;
  const toPart = Number(body.toPart ?? 0) || 0;
  if (toPart < fromPart) {
    return NextResponse.json({ error: 'Nedostaje ili neispravan raspon: pošalji { fromPart, toPart }' }, { status: 400 });
  }
  const cursorPart = Number(body.cursorPart ?? fromPart) || fromPart;
  const cursorOffset = Number(body.cursorOffset ?? 0) || 0;

  try {
    const result = await runBackfill(fromPart, toPart, cursorPart, cursorOffset);
    if (!result.done) {
      chainPost('/api/admin/backfill-nn-ingest', req.url, { fromPart, toPart, cursorPart: result.nextPart, cursorOffset: result.nextOffset });
    }
    return NextResponse.json({
      ...result,
      errors: result.errors.length ? result.errors : undefined,
      timestamp: new Date().toISOString(),
    });
  } catch (e) {
    return NextResponse.json({ error: `Backfill nije uspio: ${e}` }, { status: 500 });
  }
}
