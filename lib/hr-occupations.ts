import { normalizeText } from './slug';

/**
 * Registar zanimanja za SEO landing stranice /natjecaji/zanimanje/[zanimanje].
 * `keywords` su već normalizirani (bez dijakritike, lowercase) — matchaju se
 * protiv normaliziranog teksta natječaja (radno_mjesto + naslov + odjel + tekst).
 */
export interface Occupation {
  slug: string;
  /** Prikazni naziv (s dijakritikom) */
  label: string;
  /** Ključne riječi (ASCII, lowercase) za filtriranje natječaja */
  keywords: string[];
}

export const OCCUPATIONS: Occupation[] = [
  { slug: 'ucitelj', label: 'Učitelj/ica', keywords: ['ucitelj'] },
  { slug: 'nastavnik', label: 'Nastavnik/ca', keywords: ['nastavnik', 'nastavnic'] },
  { slug: 'odgojitelj', label: 'Odgojitelj/ica (vrtić)', keywords: ['odgojitelj', 'odgajatelj'] },
  { slug: 'profesor', label: 'Profesor/ica', keywords: ['profesor'] },
  {
    slug: 'strucni-suradnik',
    label: 'Stručni suradnik',
    keywords: ['strucni suradnik', 'strucni suradnic', 'pedagog', 'psiholog', 'logoped', 'edukacijski rehabilitator', 'defektolog'],
  },
  {
    slug: 'medicinska-sestra',
    label: 'Medicinska sestra / tehničar',
    keywords: ['medicinska sestr', 'medicinski tehnicar', 'med sestr', 'prvostupnica sestrinstva', 'bacc med'],
  },
  { slug: 'lijecnik', label: 'Liječnik/ca', keywords: ['lijecnik', 'doktor medicine', 'dr med'] },
  { slug: 'fizioterapeut', label: 'Fizioterapeut/ica', keywords: ['fizioterapeut'] },
  { slug: 'spremacica', label: 'Spremačica / čistačica', keywords: ['spremacic', 'cistacic', 'cistac'] },
  { slug: 'kuhar', label: 'Kuhar/ica', keywords: ['kuhar', 'kuharic'] },
  { slug: 'domar', label: 'Domar / ložač', keywords: ['domar', 'lozac', 'kotlovnicar'] },
  { slug: 'tajnik', label: 'Tajnik/ca', keywords: ['tajnik', 'tajnic'] },
  { slug: 'referent', label: 'Referent/ica', keywords: ['referent'] },
  { slug: 'vozac', label: 'Vozač', keywords: ['vozac'] },
  { slug: 'socijalni-radnik', label: 'Socijalni radnik', keywords: ['socijaln radnik', 'socijalna radnic'] },
  { slug: 'knjiznicar', label: 'Knjižničar/ka', keywords: ['knjiznicar'] },
  { slug: 'pravnik', label: 'Pravnik / dipl. iur.', keywords: ['pravnik', 'dipl iur', 'magistar prava', 'mag iur', 'diplomirani pravnik'] },
  { slug: 'ekonomist', label: 'Ekonomist / računovođa', keywords: ['ekonomist', 'racunovod'] },
  { slug: 'informaticar', label: 'Informatičar / IT', keywords: ['informatic', 'programer', 'sistem inzenjer'] },
  { slug: 'vatrogasac', label: 'Vatrogasac', keywords: ['vatrogasac'] },
];

const OCCUPATION_BY_SLUG = new Map(OCCUPATIONS.map((o) => [o.slug, o]));

export function occupationFromSlug(slug: string): Occupation | null {
  return OCCUPATION_BY_SLUG.get(slug) ?? null;
}

/**
 * Vraća true ako normalizirani tekst natječaja sadrži bilo koju ključnu riječ zanimanja.
 */
export function matchesOccupation(haystack: string, occupation: Occupation): boolean {
  const normalized = normalizeText(haystack);
  return occupation.keywords.some((k) => normalized.includes(k));
}
