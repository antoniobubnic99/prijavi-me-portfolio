import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { ingestNn, type AddedContest } from '@/lib/nn-ingest';
import { checkAndSendAlerts } from '@/lib/contest-alerts';
import { sendAdminScraperAlert } from '@/lib/email';
import { chainPost } from '@/lib/internal-url';
import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

// Ostatak do 300 s je za izvještaj i obavijesti. Što ne stane, nastavlja idući segment lanca
// (ili sutrašnji cron, ako lanac pukne).
const TIME_BUDGET_MS = 240_000;
// NN izlazi 2–3 puta tjedno; 7 dana bez ijednog novog natječaja znači kvar, i preko blagdana
const STALE_DAYS = 7;
// NN povremeno vrati 500 za pojedini članak; takvi se ponavljaju idući put i nisu kvar
const MIN_FAILED_FOR_ALERT = 10;

async function saveReport(
  supabase: ReturnType<typeof createServiceClient>,
  year: number,
  lastPart: number | null,
  added: AddedContest[],
  totalSkipped: number,
  errors: string[],
): Promise<void> {
  const now = new Date();
  const datum = now.toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });
  const vrijeme = now.toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' });
  const lines: string[] = [
    'IZVJESTAJ UVOZA - Narodne Novine',
    '='.repeat(50),
    `Datum: ${datum} u ${vrijeme}`,
    `Godina: ${year} | Zadnji dio: ${lastPart ?? 'nema'}`,
    '',
    `DODANO: ${added.length}`,
  ];
  added.forEach((c, i) => {
    lines.push(`  ${i + 1}. ${c.naslov.substring(0, 80)}`);
    lines.push(`     ${c.institucija}${c.rok_prijave ? ' | Rok: ' + c.rok_prijave : ''}`);
  });
  lines.push('');
  lines.push(`PRESKOCENO: ${totalSkipped}`);
  lines.push(`GRESKE: ${errors.length}`);
  errors.forEach(e => lines.push('  - ' + e));

  const text = lines.join('\n');
  // Vrijeme u imenu, da segmenti istog dana ne gaze jedan drugom izvještaj
  const filename = `reports/nn-${now.toISOString().replace(/[:.]/g, '-')}.txt`;
  await supabase.storage
    .from('final-pdfs-private')
    .upload(filename, new TextEncoder().encode(text), { contentType: 'text/plain; charset=utf-8', upsert: true });
}

async function alertAdmin(message: string): Promise<void> {
  await sendAdminScraperAlert({ source: 'Narodne Novine', message })
    .catch(e => console.error('[NN Scraper] Admin alarm nije poslan:', e));
}

async function runScrape(req: NextRequest) {
  const supabase = createServiceClient();
  const result = await ingestNn(supabase, { deadlineMs: Date.now() + TIME_BUDGET_MS });

  await saveReport(supabase, result.year, result.lastPart, result.added, result.totalSkipped, result.errors);

  await checkAndSendAlerts(result.newContests).catch(e =>
    console.error('[NN Scraper] Alert check failed:', e)
  );

  // Jedan alarm po pokretanju: prvo konkretna greška, inače predugo bez novih natječaja.
  // Duplikati ne ulaze u `errors`, pa desinkroniziran nn_seen_ids ne diže lažni alarm.
  if (result.added.length === 0) {
    if (result.totalSkipped === 0 && result.errors.length >= MIN_FAILED_FOR_ALERT) {
      await alertAdmin(`Scraper pronašao ${result.totalNewIds} novih ID-eva ali su svi završili greškom (0 dodano, 0 preskočeno). Moguć problem s bazom ili promjena strukture NN.`);
    } else {
      const { data } = await supabase
        .from('contests').select('created_at').not('nn_broj', 'is', null)
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      const last = (data as unknown as { created_at: string } | null)?.created_at;
      if (last && Date.now() - new Date(last).getTime() > STALE_DAYS * 86_400_000) {
        await alertAdmin(`Zadnji novi NN natječaj dodan je ${last.split('T')[0]}, prije više od ${STALE_DAYS} dana. Zadnji pronađeni broj: ${result.lastPart ?? 'nema'}/${result.year}.`);
      }
    }
  }

  // Bez ijednog obrađenog oglasa ne lančaj, inače bi se kod kvara vrtjelo u krug
  if (!result.done && result.added.length + result.totalSkipped > 0) {
    chainPost('/api/cron/scrape-nn', req.url, {});
  }

  return {
    year: result.year,
    last_available_part: result.lastPart,
    parts_processed: result.parts,
    total_added: result.added.length,
    total_skipped: result.totalSkipped,
    done: result.done,
    errors: result.errors.length ? result.errors : undefined,
    timestamp: new Date().toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Neautoriziran pristup' }, { status: 401 });
  }
  try {
    return NextResponse.json(await runScrape(req));
  } catch (e) {
    await alertAdmin(`Scraper se srušio s iznimkom: ${e}`);
    return NextResponse.json({ error: `Scrape nije uspio: ${e}` }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Neautoriziran pristup' }, { status: 401 });
  }
  try {
    return NextResponse.json(await runScrape(req));
  } catch (e) {
    await alertAdmin(`Scraper se srušio s iznimkom: ${e}`);
    return NextResponse.json({ error: `Scrape nije uspio: ${e}` }, { status: 500 });
  }
}
