import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAvailableSitemapParts, scanSitemapParts, fetchAndParseArticle, extractDeadline } from '@/lib/nn-scraper';
import { ingestNn, WINDOW_PARTS } from '@/lib/nn-ingest';
import { fetchHzzPostalContests } from '@/lib/hzz-scraper';

type Route = (url: string) => Response | Promise<Response>;

const NOT_FOUND = () => new Response('Edition not found!', { status: 200 });
const sitemap = (...ids: string[]) =>
  new Response(ids.map(i => `<loc>https://narodne-novine.nn.hr/clanci/oglasi/${i}.html</loc>`).join(''));
const sitemapKey = (url: string) => url.match(/sitemap_3_(\d+)_(\d+)\.xml/)?.slice(1).map(Number) ?? null;

const natjecaj = (rok: string) => new Response(
  `<h3>NN 1/2026 (1.12.2026.), JAVNI NATJEČAJ - Grad Sisak</h3>
   <p>raspisuje natječaj za radno mjesto: referent, 1 izvršitelj na neodređeno.
   Kandidati podnose prijavu do ${rok} na adresu: Grad Sisak, Rimska 26, 44000 Sisak.</p>`,
);

function mockFetch(route: Route) {
  const fn = vi.fn(async (input: unknown) => route(String(input)));
  vi.stubGlobal('fetch', fn);
  return fn;
}

// Minimalna zamjena za Supabase klijent: samo pozivi koje koristi ingestNn
function fakeSupabase(processed: Array<{ year: number; part: number }> = [], seen: string[] = []) {
  const db = { contests: [] as Array<Record<string, unknown>>, processed: [...processed], seen: new Set(seen) };
  const client = {
    from: (table: string) => ({
      select: () => ({
        eq: async (_c: string, year: number) => ({ data: db.processed.filter(p => p.year === year), error: null }),
        in: async (_c: string, ids: string[]) => ({
          data: ids.filter(i => db.seen.has(i)).map(article_id => ({ article_id })), error: null,
        }),
      }),
      insert: (row: Record<string, unknown>) => ({
        select: () => ({
          single: async () => {
            db.contests.push(row);
            return { data: { id: String(db.contests.length), ...row }, error: null };
          },
        }),
      }),
      upsert: async (row: Record<string, unknown>) => {
        if (table === 'nn_seen_ids') db.seen.add(row.article_id as string);
        else db.processed.push(row as { year: number; part: number });
        return { error: null };
      },
    }),
  };
  return { db, client: client as unknown as Parameters<typeof ingestNn>[0] };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-24T03:00:00Z'));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('NN sitemap', () => {
  it('preskače rupe u nizu brojeva (regresija: stajao na NN 9/2026)', async () => {
    const exists = new Set([8, 10, 11, 14]);
    mockFetch(url => (exists.has(sitemapKey(url)![1]) ? sitemap('o1') : NOT_FOUND()));
    expect(await getAvailableSitemapParts(2026, 8)).toEqual([8, 10, 11, 14]);
  });

  it('mrežnu grešku prijavljuje umjesto da je tretira kao rupu', async () => {
    mockFetch(url => {
      const part = sitemapKey(url)![1];
      if (part === 2) return new Response('', { status: 503 });
      return part <= 3 ? sitemap('o1') : NOT_FOUND();
    });
    const { parts, errors } = await scanSitemapParts(2026);
    expect(parts.map(p => p.part)).toEqual([1, 3]);
    expect(errors).toHaveLength(1);
  });

  it('baca kad NN uopće ne odgovara', async () => {
    mockFetch(() => { throw new Error('ECONNRESET'); });
    await expect(scanSitemapParts(2026)).rejects.toThrow('ne odgovara');
  });

  it('prolazna HTTP greška članka baca, a 404 vraća null', async () => {
    mockFetch(() => new Response('', { status: 503 }));
    await expect(fetchAndParseArticle('o1')).rejects.toThrow('503');
    mockFetch(() => new Response('', { status: 404 }));
    expect(await fetchAndParseArticle('o1')).toBeNull();
  });
});

describe('rok prijave', () => {
  const rok = (tekst: string) => extractDeadline(tekst, new Date('2026-12-02'));

  // Izrazi iz stvarnih NN oglasa od prosinca 2026.
  it.each([
    ['Prijave se podnose do 11. prosinca 2026. na adresu', '2026-12-11'],
    ['Rok za prijavu: od 4. do 12. prosinca 2026. Način podnošenja', '2026-12-12'],
    ['Krajnji rok za podnošenje molbi je 31. 12. 2026. god.', '2026-12-31'],
    ['Rok za podnošenje prijava je 8 dana od posljednje objave natječaja', '2026-12-10'],
    ['Natječaj je otvoren 10 dana od objavljivanja u Narodnim novinama', '2026-12-12'],
    ['prijave se podnose u roku od osam dana od dana objave natječaja', '2026-12-10'],
    ['prijave se podnose u roku od 5 radnih dana od objave', '2026-12-09'],
  ])('%s', (tekst, ocekivano) => {
    expect(rok(tekst)).toBe(ocekivano);
  });

  it('starost dokumenata nije rok', () => {
    const uvjerenje = 'uz prijavu dostaviti uvjerenje (ne starije od 30 dana od dana objave natječaja)';
    expect(rok(uvjerenje)).toBeNull();
    expect(rok(`${uvjerenje}. Rok za podnošenje prijava je 8 dana od objave natječaja`)).toBe('2026-12-10');
  });

  it('trajanje ugovora i obavijest o rezultatima nisu rok', () => {
    expect(rok('Prijave za radno mjesto na određeno puno radno vrijeme do 30. 6. 2029.')).toBeNull();
    expect(rok('prijavljeni će biti obaviješteni o rezultatima u roku od 45 dana od objave')).toBeNull();
  });
});

describe('ingestNn', () => {
  const nn = (maxPart: number, rok = '31.12.2026.', brokenArticle?: string): Route => url => {
    const key = sitemapKey(url);
    if (key) return key[0] === 2026 && key[1] <= maxPart ? sitemap(`o${key[1]}`) : NOT_FOUND();
    if (brokenArticle && url.includes(`/${brokenArticle}.html`)) return new Response('', { status: 500 });
    return natjecaj(rok);
  };

  it('uzima samo zadnji prozor brojeva, a najnoviji ne označava dovršenim', async () => {
    mockFetch(nn(40));
    const { db, client } = fakeSupabase([{ year: 2026, part: 7 }]);
    const r = await ingestNn(client);
    expect(r.added).toHaveLength(WINDOW_PARTS);
    expect(Object.keys(r.parts)[0]).toBe('2026/40');
    const done = db.processed.map(p => p.part);
    expect(done).toContain(39);
    expect(done).not.toContain(40);
    expect(r.done).toBe(true);
  });

  it('ne upisuje natječaje kojima je rok prošao', async () => {
    mockFetch(nn(1, '20.12.2026.'));
    const { db, client } = fakeSupabase();
    const r = await ingestNn(client);
    expect(db.contests).toHaveLength(0);
    expect(db.seen.has('o1')).toBe(true);
    expect(r.totalSkipped).toBe(1);
  });

  it('oglas s prolaznom greškom ostaje za idući put, a broj nedovršen', async () => {
    mockFetch(nn(3, '31.12.2026.', 'o2'));
    const { db, client } = fakeSupabase();
    const r = await ingestNn(client);
    expect(r.errors).toHaveLength(1);
    expect(db.seen.has('o2')).toBe(false);
    expect(db.processed.map(p => p.part)).toEqual([1]);
  });

  it('staje kad istekne vremenski budžet', async () => {
    mockFetch(nn(3));
    const { db, client } = fakeSupabase();
    const r = await ingestNn(client, { deadlineMs: Date.now() - 1 });
    expect(r.done).toBe(false);
    expect(db.contests).toHaveLength(0);
  });

  it('u siječnju dovršava i kraj prošle godine', async () => {
    vi.setSystemTime(new Date('2027-01-02T03:00:00Z'));
    mockFetch(url => {
      const key = sitemapKey(url);
      if (!key) return natjecaj('10.1.2027.');
      const [year, part] = key;
      return (year === 2026 && part >= 130 && part <= 150) || (year === 2027 && part === 1)
        ? sitemap(`o${year}${part}`) : NOT_FOUND();
    });
    const { client } = fakeSupabase(
      Array.from({ length: 20 }, (_, i) => ({ year: 2026, part: 130 + i })).filter(p => p.part !== 148),
    );
    const r = await ingestNn(client);
    expect(Object.keys(r.parts)).toEqual(['2027/1', '2026/150', '2026/148']);
    expect([r.year, r.lastPart]).toEqual([2027, 1]);
  });
});

describe('HZZ feedovi', () => {
  it('razlikuje feed koji ne odgovara od praznog', async () => {
    mockFetch(url => {
      if (url.includes('rsszup1.xml')) throw new Error('ECONNRESET');
      return new Response('<rss></rss>');
    });
    const r = await fetchHzzPostalContests(new Set(), { countyList: [1, 2] });
    expect(r).toMatchObject({ done: true, failedCounties: [1] });
  });
});
