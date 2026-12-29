import type { createServiceClient } from '@/lib/supabase/server';
import type { NewContest } from '@/lib/contest-alerts';
import { scanSitemapParts, fetchAndParseArticle, type SitemapPart } from '@/lib/nn-scraper';

type Supabase = ReturnType<typeof createServiceClient>;

// Oko 30 dana izdanja (NN izlazi 2–3 puta tjedno). Starijim oglasima rok je uglavnom prošao.
export const WINDOW_PARTS = 14;
const ARTICLE_CONCURRENCY = 4;
const ARTICLE_DELAY_MS = 300;

export type YearPart = SitemapPart & { year: number };
export type AddedContest = { naslov: string; institucija: string; rok_prijave: string | null };

export interface NnIngestResult {
  year: number;
  lastPart: number | null;
  parts: Record<string, { added: number; skipped: number; new_ids: number; complete: boolean }>;
  added: AddedContest[];
  newContests: NewContest[];
  totalSkipped: number;
  totalNewIds: number;
  errors: string[];
  done: boolean;
}

async function getProcessedParts(supabase: Supabase, year: number): Promise<Set<number>> {
  const { data, error } = await supabase.from('nn_processed_parts').select('part').eq('year', year);
  if (error) throw new Error(`nn_processed_parts: ${error.message}`);
  return new Set(((data ?? []) as unknown as Array<{ part: number }>).map(r => r.part));
}

// Zadnjih WINDOW_PARTS brojeva (u siječnju i oni iz prošle godine) koji nisu dovršeni, najnoviji prvi.
async function getPartsToProcess(supabase: Supabase, year: number) {
  const errors: string[] = [];

  const scanYear = async (y: number) => {
    const processed = await getProcessedParts(supabase, y);
    const fromPart = Math.max(1, Math.max(0, ...processed) - WINDOW_PARTS);
    const scan = await scanSitemapParts(y, fromPart);
    errors.push(...scan.errors);
    return scan.parts.map(p => ({ ...p, year: y, processed: processed.has(p.part) }));
  };

  let available = await scanYear(year);
  if (available.length < WINDOW_PARTS && new Date().getMonth() === 0) {
    available = [...(await scanYear(year - 1)), ...available];
  }

  const window = available.slice(-WINDOW_PARTS);
  const latest = window.at(-1) ?? null;
  // Najnoviji broj se uvijek ponovno čita jer mu se oglasi mogu još dodavati
  const pending = window.filter(p => !p.processed || p === latest).reverse();
  return { pending: pending as YearPart[], latest: latest as YearPart | null, errors };
}

export async function ingestNn(
  supabase: Supabase,
  opts: { deadlineMs?: number; year?: number } = {},
): Promise<NnIngestResult> {
  const year = opts.year ?? new Date().getFullYear();
  const budgetReached = () => opts.deadlineMs !== undefined && Date.now() > opts.deadlineMs;
  const today = new Date().toISOString().split('T')[0];

  const { pending, latest, errors } = await getPartsToProcess(supabase, year);
  const result: NnIngestResult = {
    year: latest?.year ?? year,
    lastPart: latest?.part ?? null,
    parts: {},
    added: [],
    newContests: [],
    totalSkipped: 0,
    totalNewIds: 0,
    errors,
    done: true,
  };

  const markSeen = async (articleId: string, wasContest: boolean) => {
    const { error } = await supabase
      .from('nn_seen_ids')
      .upsert({ article_id: articleId, was_contest: wasContest } as never);
    if (error) throw new Error(`nn_seen_ids: ${error.message}`);
  };

  // Vraća true ako je natječaj dodan, false ako je preskočen; na grešku baca (oglas ostaje neviđen)
  const processArticle = async (articleId: string): Promise<boolean> => {
    const contest = await fetchAndParseArticle(articleId);
    if (!contest) {
      await markSeen(articleId, false);
      return false;
    }
    if (contest.rok_prijave && contest.rok_prijave < today) {
      await markSeen(articleId, true);
      return false;
    }

    const { data: inserted, error } = await supabase
      .from('contests')
      .insert({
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
      } as never)
      .select('id, naslov, institucija, lokacija, vrsta_ugovora, tekst_natjecaja, rok_prijave, izvor_link')
      .single();

    if (error) {
      if (error.code !== '23505') throw new Error(error.message);
      await markSeen(articleId, true); // duplikat: već je u bazi
      return false;
    }

    result.added.push({ naslov: contest.naslov, institucija: contest.institucija, rok_prijave: contest.rok_prijave });
    if (inserted) result.newContests.push(inserted as unknown as NewContest);
    await markSeen(articleId, true);
    return true;
  };

  for (const { year: partYear, part, articleIds } of pending) {
    if (budgetReached()) {
      result.done = false;
      break;
    }

    const { data: seenRows, error: seenError } = await supabase
      .from('nn_seen_ids').select('article_id').in('article_id', articleIds);
    if (seenError) throw new Error(`nn_seen_ids: ${seenError.message}`);
    const seen = new Set(((seenRows ?? []) as unknown as Array<{ article_id: string }>).map(r => r.article_id));
    const queue = articleIds.filter(id => !seen.has(id));

    const stats = { added: 0, skipped: 0, new_ids: queue.length, complete: false };
    result.parts[`${partYear}/${part}`] = stats;
    result.totalNewIds += queue.length;
    let failed = 0;

    await Promise.all(Array.from({ length: ARTICLE_CONCURRENCY }, async () => {
      while (queue.length && !budgetReached()) {
        const articleId = queue.shift()!;
        try {
          if (await processArticle(articleId)) {
            stats.added++;
          } else {
            stats.skipped++;
            result.totalSkipped++;
          }
        } catch (e) {
          failed++;
          result.errors.push(`${articleId}: ${e instanceof Error ? e.message : e}`);
        }
        await new Promise(r => setTimeout(r, ARTICLE_DELAY_MS));
      }
    }));

    if (queue.length) result.done = false;
    stats.complete = queue.length === 0 && failed === 0;

    const isLatest = partYear === latest?.year && part === latest?.part;
    if (stats.complete && !isLatest) {
      const { error } = await supabase.from('nn_processed_parts').upsert(
        { year: partYear, part, article_count: articleIds.length, added_count: stats.added } as never,
        { onConflict: 'year,part' },
      );
      if (error) result.errors.push(`nn_processed_parts ${partYear}/${part}: ${error.message}`);
    }
  }

  return result;
}
