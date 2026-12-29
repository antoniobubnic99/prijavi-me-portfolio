import { createClient } from '@/lib/supabase/server';
import { extractCityForContest } from '@/lib/hr-locations';
import { HR_POSTAL_MAP } from '@/lib/hr-locations';
import { slugify } from '@/lib/slug';
import { OCCUPATIONS, matchesOccupation, type Occupation } from '@/lib/hr-occupations';

/** Polja natječaja korištena na landing stranicama. */
export interface LandingContest {
  id: string;
  naslov: string;
  institucija: string;
  adresa_primatelja: string;
  radno_mjesto: string | null;
  odjel: string | null;
  tekst_natjecaja: string | null;
  lokacija: string | null;
  izvor: string | null;
  rok_prijave: string | null;
  created_at: string;
}

const SELECT_COLS =
  'id, naslov, institucija, adresa_primatelja, radno_mjesto, odjel, tekst_natjecaja, lokacija, izvor, rok_prijave, created_at';

/**
 * Dohvati sve aktivne natječaje (jednom po renderu stranice; stranice su ISR).
 * Fail-safe: vraća [] ako Supabase nije dostupan.
 */
export async function getActiveContests(): Promise<LandingContest[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('contests')
      .select(SELECT_COLS)
      .eq('aktivan', true)
      .order('created_at', { ascending: false })
      .limit(2000);
    return (data as LandingContest[] | null) ?? [];
  } catch (e) {
    console.error('[natjecaji] getActiveContests failed:', e);
    return [];
  }
}

/** Kanonski grad natječaja (ista logika kao ContestsClient i sitemap). */
export function cityOfContest(c: LandingContest): string | null {
  return extractCityForContest(c.lokacija, c.adresa_primatelja, c.institucija);
}

// ---- Gradovi -------------------------------------------------------------

export interface CityRef {
  name: string;
  slug: string;
}

/** Jedinstveni popis HR gradova iz šifarnika, abecedno, sa slugom. */
export const ALL_CITIES: CityRef[] = Array.from(new Set(Object.values(HR_POSTAL_MAP)))
  .map((name) => ({ name, slug: slugify(name) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'hr'));

const CITY_BY_SLUG = new Map(ALL_CITIES.map((c) => [c.slug, c.name]));

export function cityFromSlug(slug: string): string | null {
  return CITY_BY_SLUG.get(slug) ?? null;
}

export function filterByCity(contests: LandingContest[], cityName: string): LandingContest[] {
  return contests.filter((c) => cityOfContest(c) === cityName);
}

// ---- Zanimanja -----------------------------------------------------------

function haystack(c: LandingContest): string {
  return `${c.radno_mjesto ?? ''} ${c.naslov} ${c.odjel ?? ''} ${c.tekst_natjecaja ?? ''}`;
}

export function filterByOccupation(contests: LandingContest[], occupation: Occupation): LandingContest[] {
  return contests.filter((c) => matchesOccupation(haystack(c), occupation));
}

// ---- Brojači za hub ------------------------------------------------------

/** Broj natječaja po gradu (samo gradovi s ≥1 natječajem), sortirano silazno. */
export function cityCounts(contests: LandingContest[]): Array<CityRef & { count: number }> {
  const counts = new Map<string, number>();
  for (const c of contests) {
    const city = cityOfContest(c);
    if (city) counts.set(city, (counts.get(city) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, slug: slugify(name), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'hr'));
}

/** Broj natječaja po zanimanju, sortirano silazno. */
export function occupationCounts(contests: LandingContest[]): Array<Occupation & { count: number }> {
  return OCCUPATIONS.map((o) => ({
    ...o,
    count: contests.filter((c) => matchesOccupation(haystack(c), o)).length,
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'hr'));
}
