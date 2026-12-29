import * as cheerio from 'cheerio';

const NN_BASE = 'https://narodne-novine.nn.hr';

export interface NNContest {
  naslov: string;
  institucija: string;
  odjel: string | null;
  radno_mjesto: string | null;
  adresa_primatelja: string;
  rok_prijave: string | null;
  izvor_link: string;
  nn_article_id: string;
  nn_broj: string | null;
  uvjeti: string | null;
  tekst_natjecaja: string | null;
  dokumenti_zahtjevi: string | null;
  vrsta_ugovora: string | null;
  lokacija: string | null;
}

const UA = 'Mozilla/5.0 (compatible; PrijavaMe/1.0)';

// NN izdaje i do 156 svezaka godišnje — limit mora biti iznad tog broja
const MAX_PART = 200;
// Brojevi bez oglasa ("Edition not found!") su normalna rupa u nizu, pa jedan takav NE znači kraj.
// Kraj godine je tek kad ih je ovoliko uzastopno. U 2026. najduža rupa bila je 2.
const MAX_CONSECUTIVE_MISSING = 10;
const SITEMAP_CONCURRENCY = 10;

export interface SitemapPart {
  part: number;
  articleIds: string[];
}

function parseArticleIds(xml: string): string[] {
  return [...new Set([...xml.matchAll(/clanci\/oglasi\/(o\d+)\.html/g)].map(m => m[1]))];
}

// null = broj ne postoji ili nema oglasa. Mrežne i serverske greške se bacaju, da se ne pobrkaju s rupom.
async function fetchSitemapPart(year: number, part: number): Promise<SitemapPart | null> {
  const res = await fetch(`${NN_BASE}/sitemap_3_${year}_${part}.xml`, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // NN za nepostojeće brojeve vraća 200 i tekst "Edition not found!"
  const articleIds = parseArticleIds(await res.text());
  return articleIds.length ? { part, articleIds } : null;
}

// Svi brojevi s oglasima od `fromPart` nadalje, uzlazno, plus greške za brojeve koji nisu odgovorili.
export async function scanSitemapParts(
  year: number,
  fromPart = 1,
): Promise<{ parts: SitemapPart[]; errors: string[] }> {
  const parts: SitemapPart[] = [];
  const errors: string[] = [];
  let consecutiveMissing = 0;

  for (let start = fromPart; start <= MAX_PART; start += SITEMAP_CONCURRENCY) {
    const batch = Array.from(
      { length: Math.min(SITEMAP_CONCURRENCY, MAX_PART - start + 1) },
      (_, i) => start + i,
    );
    const settled = await Promise.allSettled(batch.map(p => fetchSitemapPart(year, p)));

    if (settled.every(r => r.status === 'rejected')) {
      throw new Error(`NN sitemap ne odgovara (${year}, dijelovi ${batch[0]}–${batch[batch.length - 1]}): ${(settled[0] as PromiseRejectedResult).reason}`);
    }

    for (const [i, r] of settled.entries()) {
      if (r.status === 'rejected') {
        errors.push(`sitemap ${year}/${batch[i]}: ${r.reason}`);
        consecutiveMissing = 0;
      } else if (r.value) {
        parts.push(r.value);
        consecutiveMissing = 0;
      } else if (++consecutiveMissing >= MAX_CONSECUTIVE_MISSING) {
        return { parts, errors };
      }
    }
  }
  return { parts, errors };
}

export async function getAvailableSitemapParts(year: number, fromPart = 1): Promise<number[]> {
  const { parts } = await scanSitemapParts(year, fromPart);
  return parts.map(p => p.part);
}

export async function getArticleIdsForPart(year: number, part: number): Promise<string[]> {
  const url = `${NN_BASE}/sitemap_3_${year}_${part}.xml`;
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return [];
  const xml = await res.text();
  return parseArticleIds(xml);
}


export async function fetchAndParseArticle(articleId: string): Promise<NNContest | null> {
  const url = `${NN_BASE}/clanci/oglasi/${articleId}.html`;

  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15000),
  });

  if (res.status === 404 || res.status === 410) return null;
  // Prolazna greška (429, 5xx): baci, da pozivatelj ne označi oglas kao viđen i trajno ga izgubi
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const html = await res.text();
  const $ = cheerio.load(html);

  // ── 1. H3 naslov — format: "NN 1/2026 (2.1.2026.), JAVNI NATJEČAJ - Institucija" ──
  const h3Raw = $('h3').first().text().trim();
  if (!h3Raw || h3Raw.length < 10) return null;

  const nnBrojMatch = h3Raw.match(/^NN\s+(\d+\/\d{4})/i);
  const nn_broj = nnBrojMatch ? `NN ${nnBrojMatch[1]}` : null;

  const pubDateMatch = h3Raw.match(/\((\d{1,2})\.(\d{1,2})\.(202\d)\.\)/);
  const pubDate = pubDateMatch
    ? new Date(`${pubDateMatch[3]}-${pubDateMatch[2].padStart(2, '0')}-${pubDateMatch[1].padStart(2, '0')}`)
    : new Date();

  const h3Clean = h3Raw
    .replace(/^NN\s+\d+\/\d{4}\s+\(\d{1,2}\.\d{1,2}\.\d{4}\.\),?\s*/i, '')
    .trim();

  // Tip oglasa i institucija — razdvojeni crticom (ASCII ili en-dash)
  const dashMatch = h3Clean.match(/^(.+?)\s+[-–]\s+(.+)$/);
  const tipOglasa = dashMatch ? dashMatch[1].trim() : h3Clean;
  const institucija = dashMatch ? dashMatch[2].trim() : '';

  // ── 2. Faza 1: Je li ovo natječaj za zaposlenje? ──
  const tipUpper = tipOglasa.toUpperCase();

  const jeRelevantni =
    /NATJE/.test(tipUpper) ||
    /^OGLAS/.test(tipUpper) ||
    /JAVNI\s+POZIV/.test(tipUpper);

  const jeIsklucen =
    /SUDSKI|STE.AJ|LIKVID|NADMET|OBAVIJEST|KONCESIJ|PONI.TENJ|PONI.TI|OBUSTAVA/.test(tipUpper);

  if (!jeRelevantni || jeIsklucen) return null;

  // ── 3. Čišćenje HTML-a u čisti tekst ──
  const rawText = html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#\d+;/g, ' ')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const lowerText = rawText.toLowerCase();

  const imaPrijavu =
    lowerText.includes('prijav') ||
    lowerText.includes('zamolb') ||
    lowerText.includes('kandidat');
  if (!imaPrijavu) return null;

  // Mora biti oglas za zaposlenje, ne stipendija/zakup/nagrada
  const imaZaposlenje =
    /izvršitel|radno\s+mjest|prijam\s+u|zasnivanje\s+radnog|zasnivanje\s+služb|prijem\s+u\s+služb|zasnivanje\s+radnog\s+odnosa|izbor\s+\d+\s+(?:nastavnik|profesor|docent|asistent|istraživač|suradnik)/i.test(rawText);
  if (!imaZaposlenje) return null;

  // ── 4. Naslov natječaja ──
  let naslov = h3Clean;
  const objavljujeMatch = rawText.match(
    /objavljuje\s+se\s+((?:JAVNI\s+)?(?:NATJEČAJ|OGLAS|JAVNI\s+POZIV)[^\n.]{5,200})/i
  );
  if (objavljujeMatch) {
    naslov = objavljujeMatch[1].trim().replace(/\s+/g, ' ');
  }
  naslov = naslov.substring(0, 500);

  const adresaPrimatelja = extractAddress(rawText, institucija);
  const rokPrijave = extractDeadline(rawText, pubDate);
  const tekst = extractTekstNatjecaja(rawText, h3Clean);

  // Ako natječaj navodi e-mail, postoji besplatna alternativa — preskoči
  const EMAIL_REGEX = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/;
  if (EMAIL_REGEX.test(tekst ?? rawText)) return null;

  return {
    naslov,
    institucija: institucija.substring(0, 300) || 'Nepoznata institucija',
    odjel: extractOdjel(rawText, institucija),
    radno_mjesto: extractRadnoMjesto(rawText),
    adresa_primatelja: adresaPrimatelja.substring(0, 500),
    rok_prijave: rokPrijave,
    izvor_link: url,
    nn_article_id: articleId,
    nn_broj,
    uvjeti: extractUvjeti(rawText),
    tekst_natjecaja: tekst,
    dokumenti_zahtjevi: extractRequiredDocuments(rawText),
    vrsta_ugovora: extractVrstaUgovora(rawText),
    lokacija: extractLokacija(rawText, adresaPrimatelja, institucija),
  };
}

function extractRadnoMjesto(rawText: string): string | null {
  // Višestruka radna mjesta — "za radna mjesta" + 2+ numerirane stavke
  if (/za\s+radna\s+mjesta\b/i.test(rawText)) {
    const stavke = [...rawText.matchAll(/\b[1-9]\.\s+[a-zšđžčćA-ZŠĐŽČĆ]/g)];
    if (stavke.length >= 2) return 'više radnih mjesta';
  }

  // Pretražuj samo relevantan dio teksta — iza "raspisuje natječaj/oglas"
  const startIdx = rawText.search(/raspisuje\s+(?:javni\s+)?(?:natje[čc]aj|oglas)/i);
  const tekst = startIdx > 0 ? rawText.substring(startIdx) : rawText;

  const patterns: RegExp[] = [
    // "radno mjesto IV. vrste – naziv" (akademske/javne institucije s vrstom)
    /radno\s+mjesto\s+[IVX]+\.\s+vrste?\s*[–—-]\s*([^\n(,;]{3,80})/i,
    // "za radno mjesto – naziv" ili "za radno mjesto: naziv"
    /za\s+radno\s+mjesto[:\s]*[–—-]\s*([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\n(]{3,80})/i,
    // "na radnom mjestu naziv" — zasnivanje/prijam
    /na\s+radnom\s+mjestu\s+([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\n(,]{3,100})(?=\s*[,–—(]|\s+na\s+(?:određeno|neodređeno)|\s+izvršitel|\s+u\s+punom)/i,
    // "za izbor na [vrsta] radno mjesto naziv"
    /za\s+izbor\s+na\s+(?:(?:znanstveno-nastavno|nastavno|suradničko|istraživačko|nastavno\/istraživačko|stručno|slobodno\s+\w+)\s+)*radno\s+mjesto\s+([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\n(,–—]{3,80})/i,
    // "popunu radnog mjesta naziv" — specifičniji od "radno mjesto:", mora biti ispred
    /popunu\s+radnog\s+mjesta\s+([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\n(,;.–—]{3,100})/i,
    // "za izbor: – naziv" (FESB/akademski obrasci)
    /za\s+izbor[:\s]*[–—]\s*([a-zA-ZšđžčćŠĐŽČĆÀ-ž][^\n(]{3,80})/i,
    // "radno mjesto: naziv" ili "radno mjesto – naziv" — zahtijeva eksplicitni separator
    /radno\s+mjesto[:\s]*[:–—]\s*([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\n(,;.]{3,80})/i,
    // "za zapošljavanje/prijam/zasnivanje ... naziv"
    /(?:zapošljavanje|prijam|zasnivanje)\s+(?:u\s+(?:radni\s+odnos|službu)\s+)?(?:na\s+radno\s+mjesto\s+)?([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\n\r—–(,;]{5,120})(?:\s*[—–]|\s+izvršitel|\s+na\s+(?:određeno|neodređeno))/i,
  ];

  for (const pattern of patterns) {
    const match = tekst.match(pattern);
    if (!match?.[1]) continue;

    let cleaned = match[1].replace(/\s+/g, ' ').trim();

    // Odreži interni naziv u zagradi: "(interni naziv: ...)" ili "(voditelj ...)"
    cleaned = cleaned.replace(/\s*\([^)]{0,120}\).*$/, '').trim();
    // Odreži organizacijske sufikse iza crtice: "– Odjel/Služba/Odsjek..."
    cleaned = cleaned.replace(/\s*[–—]\s*(?:Odjel|Služba|Odsjek|Zavod|Ured|Sektor|Centar|Katedra|Fakultet|Sveučilište)\b.*/i, '').trim();
    // Odreži "za područje/polje/granu/rad na projektu"
    cleaned = cleaned.replace(/\s+za\s+(?:područje|polje|granu|rad\s+na\s+projektu)\b.*/i, '').trim();
    // Odreži "na određeno/neodređeno..."
    cleaned = cleaned.replace(/\s+na\s+(?:određeno|neodređeno).*/i, '').trim();
    // Odreži "u punom/nepunom radnom vremenu"
    cleaned = cleaned.replace(/\s+u\s+(?:punom|nepunom)\s+.*/i, '').trim();
    // Odreži " – N izvršitelja"
    cleaned = cleaned.replace(/\s*[–—]\s*\d+\s+izvršitel.*/i, '').trim();
    // Odreži leading count word: "jednog/jedne/jednoga "
    cleaned = cleaned.replace(/^(?:jednog[ae]?|jedne)\s+/i, '').trim();
    // Odreži trailing interpunkciju
    cleaned = cleaned.replace(/[,;.–—]\s*$/, '').trim();

    if (/^\s*\d+\s*$/.test(cleaned)) continue;
    if (/^[IVX]+$/.test(cleaned)) continue;
    if (/^(?:izbor|radna\s+mjesta?|radno\s+mjesto)\s*[:\-–]?\s*\d+$/i.test(cleaned)) continue;
    if (cleaned.length >= 3 && cleaned.length <= 150) return cleaned;
  }
  return null;
}

function extractOdjel(rawText: string, institucija: string): string | null {
  // Escape navodnika i posebnih znakova u imenu institucije
  const escaped = institucija.replace(/[.*+?^${}()|[\]\\»«""''–—]/g, '\\$&');
  if (escaped.length > 5) {
    try {
      const afterInst = new RegExp(escaped + '[,\\s]+([^,\\.\\n\\r]{5,180}?)[,\\s]+(?:raspisuje|objavljuje)', 'i');
      const match = rawText.match(afterInst);
      if (match?.[1]) {
        const cleaned = match[1].replace(/\s+/g, ' ').trim();
        if (/odjel|ured|sektor|odsjek|zavod|služb|centar|uprav/i.test(cleaned)) {
          return cleaned.substring(0, 200);
        }
      }
    } catch {
      // Ako regex pukne zbog čudnih znakova u imenu institucije, preskoči
    }
  }

  const deptMatch = rawText.match(/(?:Upravni\s+)?(?:Odjel|Ured|Sektor|Odsjek|Služba)\s+za\s+[^\n\r,;.]{5,150}/i);
  if (deptMatch?.[0]) return deptMatch[0].replace(/\s+/g, ' ').trim().substring(0, 200);

  return null;
}

function extractTekstNatjecaja(rawText: string, h3Clean: string): string | null {
  let startIdx = rawText.indexOf(h3Clean);
  if (startIdx < 0) {
    const m = rawText.match(/raspisuje\s+(?:javni\s+)?(?:natje[čc]aj|oglas)/i);
    startIdx = m ? rawText.indexOf(m[0]) : 0;
  }
  const body = startIdx > 0 ? rawText.substring(startIdx) : rawText;

  const footerMarkers = ['© Narodne novine', 'Kontakt', 'Mapa stranica', 'info@nn.hr', 'Povratak na vrh'];
  let endIdx = body.length;
  for (const marker of footerMarkers) {
    const idx = body.indexOf(marker);
    if (idx > 50 && idx < endIdx) endIdx = idx;
  }

  const text = body.substring(0, endIdx).replace(/\s+/g, ' ').trim();
  return text.length > 50 ? text : null;
}

function extractUvjeti(rawText: string): string | null {
  const patterns = [
    /(?:ispunjava[ti]?\s+(?:i\s+)?(?:sljedeće\s+)?(?:posebne\s+)?uvjete?|uvjeti\s+(?:su|natječaja|za\s+kandidate)[:\s])([\s\S]{30,1200}?)(?=uz\s+pisanu\s+prijavu|kandidati\s+su\s+obv|potrebna\s+dokumenta|prijave\s+s\s+dokumenta|na\s+natječaj\s+se\s+mogu)/i,
    /uvjet(?:i)?\s+(?:za|koje)[\s\S]{0,50}?:([\s\S]{30,1000}?)(?=uz\s+prijavu|dokumenta|kandidati\s+su\s+obv)/i,
  ];

  for (const pattern of patterns) {
    const match = rawText.match(pattern);
    if (match?.[1]) {
      const cleaned = match[1].replace(/\s+/g, ' ').trim();
      if (cleaned.length > 30) return cleaned.substring(0, 1500);
    }
  }
  return null;
}

function extractRequiredDocuments(rawText: string): string | null {
  const patterns = [
    /(?:uz\s+prijavu\s+(?:je\s+)?(?:potrebno\s+)?)?(?:priložiti|priložite)[:\s]+([\s\S]{20,800}?)(?=\n\n|\brok\b|\bna\s+adresu\b|\bPrijave\b|\bNepotpune\b|\bNatječaj\b)/i,
    /(?:prijavi\s+dostaviti|dostaviti\s+uz\s+prijavu)[:\s]+([\s\S]{20,800}?)(?=\n\n|\brok\b|\bna\s+adresu\b)/i,
    /(?:potrebna\s+)?(?:dokumentacija|dokumenti)[:\s]+([\s\S]{20,600}?)(?=\n\n|\brok\b|\bna\s+adresu\b)/i,
  ];
  for (const pattern of patterns) {
    const match = rawText.match(pattern);
    if (match?.[1]) {
      const cleaned = match[1].replace(/\s+/g, ' ').trim();
      if (cleaned.length > 20) return cleaned.substring(0, 1000);
    }
  }
  return null;
}

function extractAddress(rawText: string, institucija: string): string {
  const patterns = [
    /(?:poštom\s+)?na\s+adresu:\s*([^,\n]{3,80}(?:,\s*[^,\n]{3,80}){1,3})/i,
    /(?:dostaviti|dostavlja\s+se|šalje\s+se)\s+na\s+adresu:\s*([^,\n]{3,80}(?:,\s*[^,\n]{3,80}){0,3})/i,
    /na\s+adresu:\s*([\w\s,.\-/]+\d{5}\s+[\w\s]{3,50})/i,
  ];

  for (const pattern of patterns) {
    const match = rawText.match(pattern);
    if (match?.[1]) {
      let addr = match[1].replace(/\s+/g, ' ').trim();

      // Odreži upute za dostavu, natpis kuverte i sve iza
      addr = addr.replace(/,?\s*(?:s\s+(?:obveznom\s+)?naznakom|s\s+natpisom|uz\s+naznaku|u\s+zatvoren\w+|preporučenom\s+poštom|uz\s+napomenu|osobno\s+u\s+pisarnicu|ili\s+(?:osobno|na\s+e)|zaključno\s+s|u\s+roku|s\s+obveznom).*/i, '').trim();
      // Odreži rečenicu iza točke — ali ne ako je točka kratica (npr. "J. F. Kennedy")
      // Hvata samo točku iza pune riječi (≥ 2 znaka) + razmak + veliko slovo
      addr = addr.replace(/(?<=\w{2,})\.\s+[A-ZŠĐŽČĆ].*/s, '').trim();
      addr = addr.replace(/,\s*$|[.–—]\s*$/, '').trim();

      // Odbaci ako izgleda kao email adresa
      if (/^[\w.+-]+@[\w.-]+\.\w+$/.test(addr)) continue;

      if (addr.length > 5) return addr;
    }
  }

  return institucija || 'Vidjeti oglas';
}

const MJESECI: Record<string, number> = {
  siječnja: 1, veljače: 2, ožujka: 3, travnja: 4, svibnja: 5, lipnja: 6,
  srpnja: 7, kolovoza: 8, rujna: 9, listopada: 10, studenoga: 11, studenog: 11, prosinca: 12,
};
const BROJEVI: Record<string, number> = {
  tri: 3, pet: 5, sedam: 7, osam: 8, deset: 10, petnaest: 15, dvadeset: 20, trideset: 30,
};
// Dulji razmak od objave nije rok za prijavu nego npr. trajanje ugovora
const MAX_DEADLINE_DAYS = 90;

function dodajDane(od: Date, dana: number, samoRadni: boolean): Date {
  const d = new Date(od);
  for (let dodano = 0; dodano < dana;) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dan = d.getUTCDay();
    if (!samoRadni || (dan !== 0 && dan !== 6)) dodano++;
  }
  return d;
}

// Vraća rok (YYYY-MM-DD) samo kad ga tekst veže uz prijavu; inače null. Krivi rok je gori od nepoznatog:
// korisnik plaća slanje prijave, a natječaj je možda već zatvoren.
export function extractDeadline(rawText: string, pubDate: Date): string | null {
  // Podne UTC, da vremenska zona ne pomakne dan
  const objava = new Date(Date.UTC(pubDate.getFullYear(), pubDate.getMonth(), pubDate.getDate(), 12));
  const kandidati: Array<{ index: number; rok: Date }> = [];

  const uzPrijavu = (index: number): boolean => {
    const prije = rawText.slice(Math.max(0, index - 100), index);
    // Starost dokumenata, trajanje ugovora, obavijest o rezultatima
    if (/starij\S*(?:\s+\S+){0,3}\s*$|(?:od|do)ređeno[^.]{0,60}$|(?:obavij|izvije|rezultat)[^.]{0,80}$/i.test(prije)) return false;
    return /rok|prijav|molb|otvoren|podno|dostav/i.test(prije);
  };

  // "do 31. 12. 2026.", "rok … je 31. 12. 2026.", "od 4. do 12. prosinca 2026."
  const datum = /(?:\bdo|\bs|\bje|\brok|prijavu|:)\s*(?:dana?\s+)?(\d{1,2})\.\s*(?:(\d{1,2})\.|([a-zčćšđž]+))\s*(20\d{2})/gi;
  for (const m of rawText.matchAll(datum)) {
    const mjesec = m[2] ? Number(m[2]) : MJESECI[m[3].toLowerCase()];
    if (!mjesec || !uzPrijavu(m.index)) continue;
    kandidati.push({ index: m.index, rok: new Date(Date.UTC(Number(m[4]), mjesec - 1, Number(m[1]), 12)) });
  }

  // "8 dana od (dana/posljednje) objave", "30 dana po objavljivanju", "2 tjedna od objave"
  const trajanje = /(\d{1,3}|\btri|\bpet|\bsedam|\bosam|\bdeset|\bpetnaest|\bdvadeset|\btrideset)\s+(?:\([^)]{1,20}\)\s*)?(kalendarskih\s+|radnih\s+)?(dana?|tjed\S+),?\s+(?:računajući\s+)?(?:od|po|nakon)\s+(?:dana?\s+)?(?:posljednje\s+|zadnje\s+)?(?:objav|raspisivanj)/gi;
  for (const m of rawText.matchAll(trajanje)) {
    if (!uzPrijavu(m.index)) continue;
    const broj = Number(m[1]) || BROJEVI[m[1].toLowerCase()];
    const dana = /^tjed/i.test(m[3]) ? broj * 7 : broj;
    kandidati.push({ index: m.index, rok: dodajDane(objava, dana, /^radnih/i.test(m[2] ?? '')) });
  }

  const max = dodajDane(objava, MAX_DEADLINE_DAYS, false);
  const prvi = kandidati
    .filter(k => k.rok > objava && k.rok <= max)
    .sort((x, y) => x.index - y.index)[0];
  return prvi ? prvi.rok.toISOString().split('T')[0] : null;
}

function extractVrstaUgovora(rawText: string): string | null {
  const lower = rawText.toLowerCase();
  if (/stručno\s+osposobljavanje|volontersk/i.test(rawText)) return 'stručno_osposobljavanje';
  if (lower.includes('neodređeno')) return 'neodređeno';
  if (lower.includes('određeno')) return 'određeno';
  return null;
}

// Normalizira lokativ u nominativ za hrvatske gradove
function normalizirajGrad(grad: string): string {
  const lokativNominativ: Record<string, string> = {
    // Veliki gradovi
    'zagrebu': 'Zagreb', 'splitu': 'Split', 'rijeci': 'Rijeka',
    'osijeku': 'Osijek', 'zadru': 'Zadar', 'puli': 'Pula',
    'dubrovniku': 'Dubrovnik', 'varaždinu': 'Varaždin', 'šibeniku': 'Šibenik',
    'slavonskom brodu': 'Slavonski Brod', 'karlovcu': 'Karlovac',
    'koprivnici': 'Koprivnica', 'bjelovaru': 'Bjelovar', 'sisku': 'Sisak',
    'virovitici': 'Virovitica', 'požegi': 'Požega', 'čakovcu': 'Čakovec',
    'krapini': 'Krapina', 'gospiću': 'Gospić', 'pazinu': 'Pazin',
    'poreču': 'Poreč', 'rovinju': 'Rovinj',
    // Prošireni popis
    'vukovaru': 'Vukovar', 'vinkovcima': 'Vinkovci', 'đakovu': 'Đakovo',
    'petrinji': 'Petrinja', 'kutini': 'Kutina', 'samoboru': 'Samobor',
    'zaprešiću': 'Zaprešić', 'zaboku': 'Zabok', 'zlataru': 'Zlatar',
    'velikoj gorici': 'Velika Gorica', 'dugom selu': 'Dugo Selo',
    'svetoj nedjelji': 'Sveta Nedjelja', 'jastrebarskom': 'Jastrebarsko',
    'novom marofu': 'Novi Marof', 'ivanić-gradu': 'Ivanić-Grad',
    'ivaniću-gradu': 'Ivanić-Grad', 'križevcima': 'Križevci',
    'đurđevcu': 'Đurđevac', 'prelogu': 'Prelog',
    'makarskoj': 'Makarska', 'omišu': 'Omiš', 'solinu': 'Solin',
    'trogiru': 'Trogir', 'sinju': 'Sinj', 'imotskom': 'Imotski',
    'kninu': 'Knin', 'metkoviću': 'Metković', 'pločama': 'Ploče',
    'benkovcu': 'Benkovac', 'biogradu na moru': 'Biograd na Moru',
    'novalji': 'Novalja', 'pakracu': 'Pakrac', 'lipiku': 'Lipik',
    'daruvaru': 'Daruvar', 'novoj gradiški': 'Nova Gradiška',
    'vinkovačkom': 'Vinkovci', 'vukovarsko-srijemskoj': 'Vukovarsko-srijemska',
    'županjil': 'Županja', 'županji': 'Županja',
    'čazmi': 'Čazma', 'garešnici': 'Garešnica', 'grubišnom polju': 'Grubišno Polje',
    'hvaru': 'Hvar', 'korčuli': 'Korčula', 'supetru': 'Supetar',
    'otoku': 'Otok', 'trilju': 'Trilj', 'dugom ratu': 'Dugi Rat',
    'iloku': 'Ilok', 'tovarniku': 'Tovarnik',
    'otočcu': 'Otočac', 'senju': 'Senj',
    'opatiji': 'Opatija', 'mošćeničkoj dragi': 'Mošćenička Draga',
    'lovranu': 'Lovran', 'malom lošinju': 'Mali Lošinj', 'cresu': 'Cres',
    'novom vinodolskom': 'Novi Vinodolski', 'crikvenici': 'Crikvenica',
    'čabru': 'Čabar', 'delnicama': 'Delnice', 'vrbovskom': 'Vrbovsko',
    'glini': 'Glina',
    'topuskom': 'Topusko', 'dvor': 'Dvor',
    'oroslavju': 'Oroslavje', 'stubičkim toplicama': 'Stubičke Toplice',
    'svetom ivanu zelini': 'Sveti Ivan Zelina',
    'varaždinskim toplicama': 'Varaždinske Toplice',
    'ludbregu': 'Ludbreg', 'ivancu': 'Ivanec', 'lepoglavi': 'Lepoglava',
  };
  const key = grad.toLowerCase().trim();
  return lokativNominativ[key] ?? grad;
}

function trimLokacija(raw: string): string {
  return raw
    // Odreži samo iza točke koja nije kratica (kratica = 1-3 slova iza točke)
    .replace(/(?<=[A-Za-zšđžčćŠĐŽČĆ]{4,})\.\s+.*/s, '')
    .replace(/\s+(?:ili|Nepravovremene|Zakašnjele|Sveučilište|Agencija|Dom|Centar).*/i, '')
    .replace(/[.,;–—]\s*$/, '')
    .trim();
}

function extractLokacija(rawText: string, adresa: string, institucija: string): string | null {
  // 1. Iz adrese — grad dolazi iza poštanskog broja (5 znamenki)
  const postalMatch = adresa.match(/\b\d{5}\s+([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\d,\n]{2,40})/);
  if (postalMatch?.[1]) {
    const grad = trimLokacija(postalMatch[1].replace(/\s+/g, ' '));
    if (grad.length > 1) return normalizirajGrad(grad).substring(0, 100);
  }

  // 2. Iz adrese — zadnji dio iza zareze koji izgleda kao grad
  const adresaDijelovi = adresa.split(',').map(p => p.trim()).filter(Boolean);
  if (adresaDijelovi.length >= 2) {
    const last = trimLokacija(adresaDijelovi[adresaDijelovi.length - 1]);
    const izgledaKaoGrad =
      last &&
      !/\d/.test(last) &&
      last.length > 2 &&
      last.length < 50 &&
      !/fakultet|odjel|zavod|škola|centar|akademija|institut|sveučilište|veleučilište|knjižnica|dom\s+za|ured|sektor/i.test(last);
    if (izgledaKaoGrad) return normalizirajGrad(last).substring(0, 100);
  }

  // 3. Iz teksta — "Mjesto rada: Grad" (eksplicitno navedena lokacija rada)
  const mjestoPosaoMatch = rawText.match(/Mjesto\s+rada[:\s]+([A-ZŠĐŽČĆÀ-ž][^\d,\n.–—]{2,50})/i);
  if (mjestoPosaoMatch?.[1]) {
    return normalizirajGrad(trimLokacija(mjestoPosaoMatch[1].replace(/\s+/g, ' '))).substring(0, 100);
  }

  // 4. Iz teksta — "sa sjedištem u Gradu"
  const sjedisteMatch = rawText.match(/sa\s+sjedištem\s+u\s+([A-ZŠĐŽČĆÀ-ž][^\d,\n.–—]{2,50})/i);
  if (sjedisteMatch?.[1]) {
    return normalizirajGrad(trimLokacija(sjedisteMatch[1].replace(/\s+/g, ' '))).substring(0, 100);
  }

  // 5. Iz naziva institucije — "Grad Sisak", "Općina Makarska"
  const gradOpcMatch = institucija.match(/(?:Grad|Općina|Gradu|Županija)\s+([A-ZŠĐŽČĆÀ-ž][^\d,\n–—]{2,40})/i);
  if (gradOpcMatch?.[1]) {
    return normalizirajGrad(trimLokacija(gradOpcMatch[1].replace(/\s+/g, ' '))).substring(0, 100);
  }

  // 6. Iz naziva institucije — "Sveučilište/Institut u X" → "X"
  const sveuMatch = institucija.match(/(?:Sveučilište|Veleučilište|Učiteljski\s+fakultet|Institut|Akademija|Bolnica|Dom\s+zdravlja|Medicinski\s+fakultet|Pravni\s+fakultet)\s+u\s+([A-ZŠĐŽČĆÀ-ža-zšđžčćà-ž][^\d,\n–—]{2,40})/i);
  if (sveuMatch?.[1]) {
    const grad = trimLokacija(sveuMatch[1].replace(/\s+/g, ' '));
    if (grad.length > 1) return normalizirajGrad(grad).substring(0, 100);
  }

  // 7. Fallback — zadnja stavka u nazivu institucije iza zareza (npr. "Institut za X, Poreč")
  const instDijelovi = institucija.split(',').map(p => p.trim()).filter(Boolean);
  if (instDijelovi.length >= 2) {
    const last = trimLokacija(instDijelovi[instDijelovi.length - 1]);
    const izgledaKaoGrad =
      last &&
      !/\d/.test(last) &&
      last.length > 2 &&
      last.length < 40 &&
      !/fakultet|odjel|zavod|škola|centar|akademija|institut|sveučilište|veleučilište|knjižnica|dom\s+za|ured|sektor|odsjek|katedra/i.test(last);
    if (izgledaKaoGrad) return normalizirajGrad(last).substring(0, 100);
  }

  return null;
}
