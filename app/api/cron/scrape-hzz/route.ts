import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { fetchHzzPostalContests } from '@/lib/hzz-scraper';
import { checkAndSendAlerts } from '@/lib/contest-alerts';
import { sendAdminScraperAlert } from '@/lib/email';
import type { NewContest } from '@/lib/contest-alerts';
import { chainPost } from '@/lib/internal-url';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// Uobičajeni puni prolaz traje oko 15 s, a i kad nijedan od 21 feeda ne odgovara (timeout 10 s) stane u budžet.
// Ostatak do 300 s je za insert + okidanje idućeg segmenta.
const TIME_BUDGET_MS = 240_000;

async function alertAdmin(message: string): Promise<void> {
  await sendAdminScraperAlert({ source: 'HZZ', message })
    .catch(e => console.error('[HZZ Scraper] Admin alarm nije poslan:', e));
}

async function saveReport(
  supabase: ReturnType<typeof createServiceClient>,
  added: Array<{ institucija: string; radno_mjesto: string; rok_prijave: string | null }>,
  errors: string[],
): Promise<void> {
  const now = new Date();
  const datum = now.toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });
  const vrijeme = now.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' });
  const lines: string[] = [
    'IZVJESTAJ UVOZA - HZZ (Burza rada)',
    '='.repeat(50),
    `Datum: ${datum} u ${vrijeme}`,
    '',
    `DODANO: ${added.length}`,
  ];
  added.forEach((c, i) => {
    lines.push(`  ${i + 1}. ${c.radno_mjesto}`);
    lines.push(`     ${c.institucija}${c.rok_prijave ? ' | Rok: ' + c.rok_prijave : ''}`);
  });
  lines.push('');
  lines.push(`GRESKE: ${errors.length}`);
  errors.forEach(e => lines.push('  - ' + e));

  const text = lines.join('\n');
  // Segmenti unutar iste minute bi se gazili — dodaj timestamp da svaki segment ima svoj report
  const filename = `reports/hzz-${now.toISOString().replace(/[:.]/g, '-')}.txt`;
  await supabase.storage
    .from('final-pdfs-private')
    .upload(filename, new TextEncoder().encode(text), { contentType: 'text/plain; charset=utf-8', upsert: true });
}

async function runScrape(startFromCountyIdx = 0) {
  const supabase = createServiceClient();
  const start = Date.now();

  const { data: seenRows } = await supabase
    .from('nn_seen_ids').select('article_id').like('article_id', 'hzz_%');

  const seenIds = new Set<string>(
    ((seenRows ?? []) as Array<{ article_id: string }>).map(r => r.article_id.replace('hzz_', ''))
  );

  const { contests, done, nextCountyIdx, failedCounties } = await fetchHzzPostalContests(seenIds, {
    deadlineMs: start + TIME_BUDGET_MS,
    startFromCountyIdx,
  });

  let totalAdded = 0;
  const errors: string[] = [];
  const addedContests: Array<{ institucija: string; radno_mjesto: string; rok_prijave: string | null }> = [];
  const newContestsForAlerts: NewContest[] = [];

  for (const contest of contests) {
    const { data: inserted, error } = await supabase
      .from('contests')
      .insert(({
        naslov: contest.naslov,
        institucija: contest.institucija,
        odjel: null,
        radno_mjesto: contest.radno_mjesto,
        adresa_primatelja: contest.adresa_primatelja,
        rok_prijave: contest.rok_prijave,
        izvor_link: contest.izvor_link,
        nn_broj: null,
        tekst_natjecaja: contest.tekst_natjecaja,
        dokumenti_zahtjevi: null,
        vrsta_ugovora: contest.vrsta_ugovora,
        lokacija: contest.lokacija,
        izvor: 'HZZ',
        aktivan: true,
      }) as never)
      .select('id, naslov, institucija, lokacija, vrsta_ugovora, tekst_natjecaja, rok_prijave, izvor_link')
      .single();

    if (error) {
      if (error.code === '23505') {
        await supabase.from('nn_seen_ids').insert({ article_id: `hzz_${contest.hzz_web_sifra}`, was_contest: true } as never);
      } else {
        errors.push(`${contest.hzz_web_sifra}: ${error.message}`);
      }
    } else {
      await supabase.from('nn_seen_ids').insert({ article_id: `hzz_${contest.hzz_web_sifra}`, was_contest: true } as never);
      addedContests.push({ institucija: contest.institucija, radno_mjesto: contest.radno_mjesto, rok_prijave: contest.rok_prijave });
      if (inserted) newContestsForAlerts.push(inserted as unknown as NewContest);
      totalAdded++;
    }
  }

  if (failedCounties.length) errors.push(`RSS feed ne odgovara za županije: ${failedCounties.join(', ')}`);

  await saveReport(supabase, addedContests, errors);

  await checkAndSendAlerts(newContestsForAlerts).catch(e =>
    console.error('[HZZ Scraper] Alert check failed:', e)
  );

  // Nula novih je kod HZZ-a normalna i tjednima, pa alarmiramo na feedove koji ne odgovaraju
  const scannedCounties = nextCountyIdx - startFromCountyIdx;
  if (failedCounties.length > 0 && failedCounties.length >= scannedCounties / 2) {
    await alertAdmin(`${failedCounties.length} od ${scannedCounties} HZZ RSS feedova ne odgovara. HZZ možda blokira server ili je promijenio adrese.`);
  }

  return {
    total_found: contests.length,
    total_added: totalAdded,
    done,
    // Ako cijeli segment nije stigao dalje od početne županije, prijeđi na iduću da se lanac ne vrti u krug
    next_county_idx: done ? nextCountyIdx : Math.max(nextCountyIdx, startFromCountyIdx + 1),
    failed_counties: failedCounties.length ? failedCounties : undefined,
    errors: errors.length ? errors : undefined,
    timestamp: new Date().toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await runScrape(0);
    if (!result.done) chainPost('/api/cron/scrape-hzz', req.url, { startFromCountyIdx: result.next_county_idx });
    return NextResponse.json(result);
  } catch (e) {
    await alertAdmin(`Scraper se srušio s iznimkom: ${e}`);
    return NextResponse.json({ error: `Scrape failed: ${e}` }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await req.json().catch(() => ({}));
    const startFromCountyIdx = Number((body as { startFromCountyIdx?: number })?.startFromCountyIdx ?? 0) || 0;
    const result = await runScrape(startFromCountyIdx);
    if (!result.done) chainPost('/api/cron/scrape-hzz', req.url, { startFromCountyIdx: result.next_county_idx });
    return NextResponse.json(result);
  } catch (e) {
    await alertAdmin(`Scraper se srušio s iznimkom: ${e}`);
    return NextResponse.json({ error: `Scrape failed: ${e}` }, { status: 500 });
  }
}
