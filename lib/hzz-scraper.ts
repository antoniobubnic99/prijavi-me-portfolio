import * as cheerio from 'cheerio';

const HZZ_BASE = 'https://burzarada.hzz.hr';
const UA = 'Mozilla/5.0 (compatible; PrijavaMe/1.0)';

// RSS feedovi po županijama (1–21) + 1000 (posebni/online)
const COUNTY_IDS = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21];

export interface HZZContest {
  naslov: string;
  institucija: string;
  radno_mjesto: string;
  adresa_primatelja: string;
  rok_prijave: string | null;
  izvor_link: string;
  hzz_web_sifra: string;
  tekst_natjecaja: string;
  lokacija: string | null;
  vrsta_ugovora: string | null;
}

// Ključne riječi koje indiciraju poštansku prijavu
const POSTAL_KEYWORDS = [
  'pisanim putem',
  'pisanom prijavom',
  'preporučenom poštom',
  'dostaviti na adresu',
  'dostavljaju se pisanim',
  'prijave na adresu',
  'šaljite na adresu',
  'pismenu prijavu',
  'prijavu dostaviti',
];

function isPostalApplication(text: string): boolean {
  const lower = text.toLowerCase();
  return POSTAL_KEYWORDS.some(kw => lower.includes(kw));
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/;

function hasEmail(text: string): boolean {
  return EMAIL_REGEX.test(text);
}

// Dekodira višestruko HZZ-enkodiran HTML i skida tagove
function stripHtml(html: string): string {
  let s = html;
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/&amp;amp;amp;nbsp;/g, ' ')
      .replace(/&amp;amp;nbsp;/g, ' ')
      .replace(/&amp;amp;amp;/g, '&')
      .replace(/&amp;amp;/g, '&')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ');
  }
  return s
    .replace(/<[^>]+>/g, '')     // kompletni tagovi
    .replace(/<\/?\w{1,10}$/gm, '')  // krnji tag na kraju retka (</ST, </P itd.)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Izvuci datum u YYYY-MM-DD formatu iz "DD.MM.YYYY" ili teksta "Rok za prijavu: DD.MM.YYYY"
function parseDate(text: string): string | null {
  const m = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (!m) return null;
  const [, d, mo, y] = m;
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

// Izvuci grad iz "Mjesto rada: GRAD, ŽUPANIJA" — HZZ piše sve velikim slovima
function extractLokacija(desc: string): string | null {
  const m = desc.match(/Mjesto rada:\s*([A-ZŠĐŽČĆ][^,\n]+?)(?:,|\s+[A-ZŠĐŽČĆ]+-[A-ZŠĐŽČĆ]|$)/i);
  if (!m) return null;
  const raw = m[1].trim().replace(/\s+ŽUPANIJA.*$/i, '');
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

// Izvuci grad iz adrese primatelja (npr. "KBC ZAGREB, ZAGREB, ULICA..." → "Zagreb")
function extractGradFromAdresa(adresa: string): string | null {
  if (!adresa) return null;
  // Traži poštanski broj + grad
  const m = adresa.match(/\b\d{5}\s+([A-ZŠĐŽČĆ][^\d,]+?)(?:\s*,|$)/i);
  if (m) return m[1].trim().charAt(0).toUpperCase() + m[1].trim().slice(1).toLowerCase();
  // Zadnja komponenta odvojena zarezom koja nije broj/ulica
  const parts = adresa.split(',').map(s => s.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i].replace(/\d+[a-z]?$/i, '').trim();
    if (p.length >= 2 && !/^\d/.test(p) && !/ulica|trg|put|cesta|avenija/i.test(p)) {
      return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
    }
  }
  return null;
}

// Izvuci vrstu ugovora
function extractVrstaUgovora(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.includes('neodređeno')) return 'Neodređeno';
  if (lower.includes('određeno')) return 'Određeno';
  if (lower.includes('stručno osposobljavanje')) return 'Stručno osposobljavanje';
  return null;
}

// Izvuci adresu primatelja iz teksta oglasa
function extractAdresa(text: string): string {
  // Traži "na adresu: ADRESA" ili "NA ADRESU:\n ADRESA"
  const patterns = [
    /(?:na adresu|na adres[ui]):?\s*\n?\s*([A-ZŠĐŽČĆ][^,\n]{3,60},\s*\d{5}\s+[^\n,]{2,40})/i,
    /(?:na adresu|na adres[ui]):?\s+([^\n]{5,80}(?:\d{5}|\b\w+\s+\d+)[^\n]{0,40})/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1].trim();
  }
  return '';
}

// null = feed nije odgovorio (za razliku od praznog feeda)
async function fetchRssFeed(countyId: number): Promise<Array<{ webSifra: string; title: string; description: string; pubDate: string; link: string }> | null> {
  const url = `${HZZ_BASE}/rss/rsszup${countyId}.xml`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;

    // HZZ RSS je kodiran u ISO-8859-2 ali fetch vraća kao UTF-8 string
    // Koristimo ArrayBuffer i ručno dekodiramo
    const buf = await res.arrayBuffer();
    const text = new TextDecoder('iso-8859-2').decode(buf);

    const items: Array<{ webSifra: string; title: string; description: string; pubDate: string; link: string }> = [];
    const itemMatches = text.matchAll(/<item>([\s\S]*?)<\/item>/g);

    for (const match of itemMatches) {
      const itemXml = match[1];
      const link = itemXml.match(/<link>(.*?)<\/link>/)?.[1]?.trim() ?? '';
      const webSifraMatch = link.match(/WebSifra=(\d+)/);
      if (!webSifraMatch) continue;

      const title = itemXml.match(/<title>(.*?)<\/title>/)?.[1]?.trim() ?? '';
      const description = itemXml.match(/<description>([\s\S]*?)<\/description>/)?.[1]?.trim() ?? '';
      const pubDate = itemXml.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]?.trim() ?? '';

      items.push({
        webSifra: webSifraMatch[1],
        title,
        description,
        pubDate,
        link,
      });
    }
    return items;
  } catch {
    return null;
  }
}

function titleCase(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

function fieldText($: ReturnType<typeof cheerio.load>, id: string): string {
  return $(`#${id}`).text().trim();
}

function listItems($: ReturnType<typeof cheerio.load>, id: string): string {
  return $(`#${id} li`).map((_, el) => $(el).text().trim()).get().filter(Boolean).join('\n');
}

// Dohvati detail stranicu — izvlači sve strukturirane sekcije
export async function fetchJobDetail(webSifra: string): Promise<{
  institucija: string;
  adresa: string;
  vrstaZaposlenja: string;
  vrijediDo: string | null;
  tekst: string;
} | null> {
  const url = `${HZZ_BASE}/RadnoMjesto_Ispis.aspx?WebSifra=${webSifra}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Cookie': 'AspxAutoDetectCookieSupport=1' },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;

    const html = await res.text();
    if (html.includes('OglasIstekao') || html.includes('oglas je istekao')) return null;

    const $ = cheerio.load(html);

    const institucija = fieldText($, 'ctl00_MainContent_lblNazivPoslodavca');
    const vrstaZaposlenja = fieldText($, 'ctl00_MainContent_lblVrstaZaposlenja');
    const vrijediDoRaw = fieldText($, 'ctl00_MainContent_lblVrijediDo');
    const vrijediDo = parseDate(vrijediDoRaw);

    // Radno mjesto sekcija
    const mjestoRada = titleCase(fieldText($, 'ctl00_MainContent_lblMjestoRada'));
    const brojRadnika = fieldText($, 'ctl00_MainContent_lblBrojRadnika');
    const radnoVrijeme = fieldText($, 'ctl00_MainContent_lblRadnoVrijeme');
    const smjestaj = fieldText($, 'ctl00_MainContent_lblSmjestaj');
    const naknada = fieldText($, 'ctl00_MainContent_lblNaknada');
    const vrijediOd = fieldText($, 'ctl00_MainContent_lblVrijediOd');

    // Posloprimac sekcija
    const razinaObr = listItems($, 'ctl00_MainContent_bulRazinaObrazovanja') ||
                      fieldText($, 'ctl00_MainContent_bulRazinaObrazovanja');
    const radnoIskustvo = fieldText($, 'ctl00_MainContent_lblRadnoIskustvo');
    const ostaleInfo = fieldText($, 'ctl00_MainContent_lblOstaleInformacije');

    // Opis posla i uvjeti — obično su u div-ovima unutar panela
    const opisPosla = $('#ctl00_MainContent_pnlAjaxBlock [id*="OpisPosla"], #ctl00_MainContent_pnlAjaxBlock .OpisPosla')
      .text().trim() ||
      $('[id*="lblOpisPosla"]').text().trim();

    const uvjetiText = $('[id*="lblUvjeti"]').text().trim();

    // Kontakt / adresa
    const kontaktEl = $('[id*="KontaktKandidata"]').last();
    const kontaktText = kontaktEl.length
      ? kontaktEl.parent().text().trim()
      : $('[id*="Kontakt"]').last().closest('tr').text().trim();

    const adresaMatch = kontaktText.match(/([A-ZŠĐŽČĆ][^\n,]{3,50},?\s*\d{5}\s+[A-ZŠĐŽČĆ][^\n,]{2,30})/i)
      || kontaktText.match(/pisana zamolba:\s*([^\n;]+)/i);
    const adresa = adresaMatch ? adresaMatch[1].trim() : '';

    // Sastavi čitljivi tekst
    const lines: string[] = [];

    lines.push('Radno mjesto\n');
    if (mjestoRada) lines.push(`Mjesto rada: ${mjestoRada}`);
    if (brojRadnika) lines.push(`Broj traženih radnika: ${brojRadnika}`);
    if (vrstaZaposlenja) lines.push(`Vrsta zaposlenja: ${vrstaZaposlenja}`);
    if (radnoVrijeme) lines.push(`Radno vrijeme: ${radnoVrijeme}`);
    if (smjestaj) lines.push(`Smještaj: ${smjestaj}`);
    if (naknada) lines.push(`Naknada za prijevoz: ${naknada}`);
    if (vrijediOd) lines.push(`Natječaj vrijedi od: ${vrijediOd}`);
    if (vrijediDoRaw) lines.push(`Natječaj vrijedi do: ${vrijediDoRaw}`);

    if (razinaObr || radnoIskustvo || ostaleInfo) {
      lines.push('\nPosloprimac\n');
      if (razinaObr) lines.push(`Razina obrazovanja:\n${razinaObr}`);
      if (radnoIskustvo) lines.push(`Radno iskustvo: ${radnoIskustvo}`);
      if (ostaleInfo) lines.push(`Ostale informacije:\n${ostaleInfo}`);
    }

    if (opisPosla) {
      lines.push('\nOpis posla\n');
      lines.push(opisPosla);
    }

    if (uvjetiText) {
      lines.push('\nUvjeti\n');
      lines.push(uvjetiText);
    }

    lines.push('\nPoslodavac\n');
    if (institucija) lines.push(`Poslodavac: ${institucija}`);
    if (kontaktText) lines.push(`Kontakt:\n${kontaktText.replace(/^[^\n]*Kontakt[^\n]*\n?/i, '').trim()}`);

    const tekst = lines
      .map(l => l.trim())
      .join('\n')
      .replace(/[ \t]+$/gm, '')       // trailing spaces u svakom retku
      .replace(/\n{3,}/g, '\n\n')     // max 2 uzastopna prazna retka
      .trim();

    return { institucija, adresa, vrstaZaposlenja, vrijediDo, tekst };
  } catch {
    return null;
  }
}

export interface HzzScrapeResult {
  contests: HZZContest[];
  done: boolean;
  nextCountyIdx: number;
  failedCounties: number[]; // županije čiji feed nije odgovorio
}

// Glavna funkcija — dohvati HZZ natječaje koji zahtijevaju poštansku prijavu.
// Bez brojčanog capa: skenira sve županije. Uz opcionalni vremenski budžet (deadlineMs) stane i
// vrati kursor (nextCountyIdx) da ga pozivatelj nastavi idućim pozivom — ništa se ne preskače.
export async function fetchHzzPostalContests(
  seenIds: Set<string>,
  opts: { deadlineMs?: number; startFromCountyIdx?: number; countyList?: number[] } = {}
): Promise<HzzScrapeResult> {
  const { deadlineMs, startFromCountyIdx = 0, countyList = COUNTY_IDS } = opts;
  const results: HZZContest[] = [];
  const seen = new Set(seenIds);
  const failedCounties: number[] = [];

  const budgetReached = () => deadlineMs !== undefined && Date.now() > deadlineMs;

  let countyIdx = startFromCountyIdx;
  for (; countyIdx < countyList.length; countyIdx++) {
    if (budgetReached()) {
      return { contests: results, done: false, nextCountyIdx: countyIdx, failedCounties };
    }

    const countyId = countyList[countyIdx];
    const items = await fetchRssFeed(countyId);
    if (!items) {
      failedCounties.push(countyId);
      continue;
    }

    for (const item of items) {
      if (budgetReached()) {
        // stani, ali ostani na istoj županiji — dedup preskače već obrađene idući poziv
        return { contests: results, done: false, nextCountyIdx: countyIdx, failedCounties };
      }
      if (seen.has(item.webSifra)) continue;
      seen.add(item.webSifra);

      const plainDesc = stripHtml(item.description);

      // Provjeri je li prijava poštom i nema e-mail alternative
      if (!isPostalApplication(plainDesc)) continue;
      if (hasEmail(plainDesc)) continue;

      const vrstaUgovoraDesc = extractVrstaUgovora(plainDesc);
      const adresaFromDesc = extractAdresa(plainDesc);
      const lokacijaFromDesc = extractLokacija(plainDesc);

      // Radno mjesto — očisti redni broj i "u [instituciji]" suffix
      const rawTitle = item.title || '';
      const cleanTitle = rawTitle
        .replace(/^\d+\.\s*/, '')           // makni "10. " prefiks
        .replace(/\s*[-–]\s*u\s+.+$/i, '')  // makni " - u kliničkom bolničkom..."
        .trim();
      const radno_mjesto = cleanTitle
        ? cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1).toLowerCase()
        : 'Radno mjesto';

      // Dohvati detalje za instituciju, adresu i rok
      await new Promise(r => setTimeout(r, 300));
      const detail = await fetchJobDetail(item.webSifra);
      if (!detail) continue; // oglas istekao ili nedostupan
      if (hasEmail(detail.tekst)) continue; // e-mail = besplatna alternativa

      // Rok — iz opisa ili iz detail stranice
      const rokDescMatch = plainDesc.match(/Rok za prijavu:\s*(\d{1,2}\.\d{1,2}\.\d{4})/);
      const rok_prijave = rokDescMatch ? parseDate(rokDescMatch[1]) : detail.vrijediDo;

      // Provjeri nije li istekao rok
      const TODAY = new Date().toISOString().split('T')[0];
      if (rok_prijave && rok_prijave < TODAY) continue;

      const institucija = detail.institucija || 'Nepoznati poslodavac';
      const vrsta_ugovora = vrstaUgovoraDesc ?? extractVrstaUgovora(detail.vrstaZaposlenja);
      const adresa_primatelja = adresaFromDesc || detail.adresa;
      const lokacija = lokacijaFromDesc ?? extractGradFromAdresa(adresa_primatelja);

      if (!adresa_primatelja) continue; // bez adrese nema smisla

      results.push({
        naslov: `Natječaj: ${radno_mjesto} — ${institucija}`,
        institucija,
        radno_mjesto,
        adresa_primatelja,
        rok_prijave,
        izvor_link: item.link,
        hzz_web_sifra: item.webSifra,
        tekst_natjecaja: detail.tekst || plainDesc,
        lokacija,
        vrsta_ugovora,
      });
    }

    await new Promise(r => setTimeout(r, 200)); // između county feedova
  }

  return { contests: results, done: true, nextCountyIdx: countyList.length, failedCounties };
}
