// Mapiranje poštanskih brojeva → grad (HR šifarnik)
export const HR_POSTAL_MAP: Record<string, string> = {
  // Zagreb i okolica (Grad Zagreb + Zagrebačka županija)
  '10000': 'Zagreb', '10001': 'Zagreb', '10002': 'Zagreb', '10010': 'Zagreb',
  '10020': 'Zagreb', '10040': 'Zagreb', '10090': 'Zagreb', '10110': 'Zagreb',
  '10115': 'Zagreb', '10119': 'Zagreb', '10120': 'Zagreb', '10131': 'Zagreb',
  '10140': 'Zagreb', '10150': 'Zagreb', '10160': 'Zagreb', '10170': 'Zagreb',
  '10250': 'Zagreb', '10257': 'Zagreb',
  '10290': 'Zaprešić', '10295': 'Zaprešić',
  '10310': 'Ivanić-Grad', '10314': 'Kloštar Ivanić',
  '10340': 'Vrbovec', '10342': 'Sv. Ivan Žabno',
  '10360': 'Sesvete', '10370': 'Dugo Selo', '10372': 'Rugvica',
  '10380': 'Sveti Ivan Zelina', '10410': 'Velika Gorica',
  '10430': 'Samobor', '10431': 'Sveta Nedelja',
  '10450': 'Jastrebarsko', '10451': 'Pisarovina',

  // Dubrovačko-neretvanska županija
  '20000': 'Dubrovnik', '20101': 'Dubrovnik', '20207': 'Mlini',
  '20210': 'Cavtat', '20230': 'Ston', '20235': 'Ston',
  '20240': 'Korčula', '20260': 'Korčula', '20270': 'Vela Luka',
  '20275': 'Blato', '20290': 'Lastovo',
  '20340': 'Ploče', '20350': 'Metković', '20360': 'Ploče',

  // Splitsko-dalmatinska županija
  '21000': 'Split', '21101': 'Split',
  '21210': 'Solin', '21211': 'Solin',
  '21212': 'Kaštel Sućurac', '21213': 'Kaštel Gomilica',
  '21214': 'Kaštel Kambelovac', '21215': 'Kaštel Lukšić',
  '21216': 'Kaštel Stari', '21217': 'Kaštel Novi', '21218': 'Kaštel Štafilić',
  '21220': 'Trogir', '21221': 'Trogir',
  '21230': 'Sinj', '21232': 'Dicmo', '21235': 'Trilj', '21240': 'Trilj',
  '21260': 'Imotski', '21276': 'Vrgorac',
  '21300': 'Makarska', '21310': 'Omiš',
  '21311': 'Dugi Rat', '21312': 'Podstrana',
  '21320': 'Baška Voda', '21325': 'Tučepi', '21328': 'Brela', '21330': 'Gradac',
  '21400': 'Supetar', '21420': 'Bol', '21450': 'Hvar',
  '21460': 'Stari Grad', '21465': 'Jelsa',
  '21470': 'Vis', '21480': 'Komiža',

  // Šibensko-kninska županija
  '22000': 'Šibenik', '22001': 'Šibenik',
  '22240': 'Tisno', '22300': 'Knin', '22305': 'Knin',
  '22310': 'Drniš', '22320': 'Drniš',
  '22400': 'Vodice', '22410': 'Primošten', '22202': 'Primošten',

  // Zadarska županija
  '23000': 'Zadar', '23001': 'Zadar',
  '23202': 'Nin', '23203': 'Novigrad', '23205': 'Privlaka',
  '23210': 'Biograd na Moru', '23211': 'Biograd na Moru',
  '23222': 'Pakoštane', '23233': 'Murter',
  '23250': 'Pag', '23252': 'Novalja',
  '23420': 'Benkovac', '23421': 'Benkovac',
  '23430': 'Obrovac', '23440': 'Gračac', '23450': 'Obrovac',

  // Osječko-baranjska županija
  '31000': 'Osijek', '31100': 'Osijek',
  '31221': 'Bilje', '31300': 'Beli Manastir', '31301': 'Beli Manastir',
  '31400': 'Đakovo', '31410': 'Đakovo',
  '31500': 'Našice', '31511': 'Đurđenovac',
  '31540': 'Donji Miholjac', '31541': 'Donji Miholjac',
  '31551': 'Belišće', '31552': 'Valpovo',

  // Vukovarsko-srijemska županija
  '32000': 'Vukovar', '32100': 'Vinkovci',
  '32112': 'Nuštar', '32200': 'Županja', '32270': 'Županja',
  '32400': 'Ilok',

  // Virovitičko-podravska županija
  '33000': 'Virovitica', '33410': 'Slatina', '33520': 'Slatina',
  '33521': 'Pitomača',

  // Požeško-slavonska županija
  '34000': 'Požega', '34300': 'Pleternica', '34340': 'Kutjevo',
  '34550': 'Pakrac', '34551': 'Lipik',

  // Brodsko-posavska županija
  '35000': 'Slavonski Brod', '35101': 'Slavonski Brod',
  '35250': 'Oriovac', '35400': 'Nova Gradiška', '35410': 'Nova Gradiška',

  // Međimurska županija
  '40000': 'Čakovec', '40300': 'Mursko Središće',
  '40305': 'Nedelišće', '40310': 'Prelog', '40320': 'Kotoriba',

  // Varaždinska županija
  '42000': 'Varaždin', '42002': 'Varaždin',
  '42200': 'Ludbreg', '42202': 'Ludbreg',
  '42220': 'Novi Marof', '42222': 'Novi Marof',
  '42230': 'Lepoglava', '42240': 'Ivanec',
  '42250': 'Varaždinske Toplice',

  // Bjelovarsko-bilogorska županija
  '43000': 'Bjelovar', '43240': 'Čazma',
  '43270': 'Grubišno Polje', '43280': 'Grubišno Polje',
  '43290': 'Garešnica', '43500': 'Daruvar',

  // Sisačko-moslavačka županija
  '44000': 'Sisak', '44100': 'Sisak',
  '44200': 'Petrinja', '44210': 'Sunja', '44250': 'Petrinja',
  '44300': 'Kutina', '44310': 'Kutina', '44317': 'Popovača', '44320': 'Kutina',
  '44400': 'Glina', '44410': 'Glina',
  '44430': 'Hrvatska Kostajnica', '44440': 'Dvor',

  // Karlovačka županija
  '47000': 'Karlovac', '47101': 'Karlovac',
  '47201': 'Duga Resa', '47250': 'Duga Resa',
  '47220': 'Vojnić', '47240': 'Slunj',
  '47280': 'Ozalj', '47300': 'Ogulin', '47306': 'Plaški',

  // Koprivničko-križevačka županija
  '48000': 'Koprivnica', '48001': 'Koprivnica',
  '48200': 'Križevci', '48260': 'Križevci',
  '48300': 'Đurđevac', '48306': 'Đurđevac',

  // Krapinsko-zagorska županija
  '49000': 'Krapina', '49210': 'Zabok',
  '49221': 'Bedekovčina', '49240': 'Donja Stubica',
  '49241': 'Stubičke Toplice', '49243': 'Oroslavje',
  '49246': 'Marija Bistrica', '49250': 'Zlatar', '49290': 'Klanjec',

  // Primorsko-goranska županija
  '51000': 'Rijeka', '51100': 'Rijeka',
  '51211': 'Matulji', '51212': 'Viškovo', '51215': 'Kastav',
  '51221': 'Kostrena', '51250': 'Novi Vinodolski',
  '51260': 'Crikvenica', '51261': 'Crikvenica', '51265': 'Dramalj',
  '51270': 'Senj', '51280': 'Rab',
  '51410': 'Opatija', '51414': 'Opatija', '51416': 'Lovran',
  '51500': 'Krk', '51506': 'Krk', '51511': 'Malinska',
  '51550': 'Mali Lošinj', '51557': 'Cres', '51558': 'Cres',

  // Istarska županija
  '52000': 'Pula', '52100': 'Pula',
  '52203': 'Medulin', '52210': 'Rovinj', '52211': 'Rovinj',
  '52220': 'Labin', '52221': 'Labin',
  '52341': 'Žminj', '52400': 'Poreč', '52440': 'Novigrad',
  '52450': 'Umag', '52460': 'Buje',

  // Ličko-senjska županija
  '53000': 'Gospić', '53220': 'Otočac', '53222': 'Brinje',
  '53230': 'Korenica', '53231': 'Udbina', '53260': 'Senj',
};

// Popis HR gradova za regex pretragu kad ZIP nije pronađen
const HR_CITY_NAMES = [
  'Zagreb', 'Split', 'Rijeka', 'Osijek', 'Zadar', 'Slavonski Brod',
  'Pula', 'Karlovac', 'Sisak', 'Šibenik', 'Varaždin', 'Dubrovnik',
  'Bjelovar', 'Koprivnica', 'Čakovec', 'Petrinja', 'Vinkovci',
  'Vukovar', 'Požega', 'Pakrac', 'Velika Gorica', 'Samobor',
  'Zaprešić', 'Sesvete', 'Makarska', 'Trogir', 'Solin', 'Omiš',
  'Hvar', 'Sinj', 'Imotski', 'Knin', 'Drniš', 'Benkovac',
  'Biograd na Moru', 'Đakovo', 'Našice', 'Nova Gradiška', 'Županja',
  'Ilok', 'Virovitica', 'Slatina', 'Daruvar', 'Kutina', 'Glina',
  'Ogulin', 'Duga Resa', 'Križevci', 'Đurđevac', 'Krapina', 'Zabok',
  'Opatija', 'Krk', 'Cres', 'Mali Lošinj', 'Rovinj', 'Labin',
  'Poreč', 'Umag', 'Buje', 'Gospić', 'Otočac', 'Senj',
  'Metković', 'Ploče', 'Korčula', 'Vela Luka', 'Blato',
  'Ivanić-Grad', 'Dugo Selo', 'Jastrebarsko', 'Sveti Ivan Zelina',
  'Cavtat', 'Ston', 'Makarska', 'Bol', 'Stari Grad', 'Vis',
  'Komiža', 'Vodice', 'Primošten', 'Nin', 'Pag', 'Novalja',
  'Beli Manastir', 'Valpovo', 'Belišće', 'Donji Miholjac',
  'Mursko Središće', 'Prelog', 'Čakovec', 'Ludbreg', 'Novi Marof',
  'Ivanec', 'Lepoglava', 'Varaždinske Toplice',
  'Čazma', 'Garešnica', 'Grubišno Polje',
  'Hrvatska Kostajnica', 'Popovača', 'Sunja',
  'Ozalj', 'Slunj', 'Vojnić',
  'Novi Vinodolski', 'Crikvenica', 'Rab', 'Kastav', 'Lovran',
  'Malinska', 'Matulji', 'Viškovo',
  'Medulin', 'Novigrad', 'Žminj', 'Labin',
  'Korenica', 'Brinje', 'Udbina',
  'Nuštar', 'Gunja', 'Vinkovci',
  'Pitomača', 'Lipik', 'Oriovac',
  'Klanjec', 'Marija Bistrica', 'Stubičke Toplice', 'Zlatar',
  'Donja Stubica', 'Oroslavje', 'Bedekovčina',
  'Supetar', 'Tučepi', 'Baška Voda', 'Brela', 'Gradac', 'Vrgorac',
  'Jelsa', 'Kaštel Lukšić', 'Podstrana', 'Dugi Rat',
  'Benkovac', 'Gračac', 'Obrovac', 'Murter', 'Pakoštane',
  'Pleternica', 'Kutjevo', 'Đurđenovac',
];

// Unique city names sorted longest-first for greedy matching
const SORTED_CITIES = Array.from(new Set(Object.values(HR_POSTAL_MAP)))
  .sort((a, b) => b.length - a.length);

function findCityInText(text: string): string | null {
  const lower = text.toLowerCase();
  for (const city of SORTED_CITIES) {
    if (lower.includes(city.toLowerCase())) return city;
  }
  return null;
}

function isStreetAddress(text: string): boolean {
  return /\b\d+[a-zA-Z/]*\b/.test(text) ||
    /\b(ulica|cesta|trg|avenija|put|šetalište|obala|aleja|bb|b\.b\.)\b/i.test(text);
}

/**
 * Server-side ekstrakcija grada za zapis u bazu.
 * Isti prioriteti kao klijentski izvuciGrad() u ContestsClient.tsx.
 */
export function extractCityForContest(
  lokacija: string | null,
  adresaPrimatelja: string,
  institucija: string,
): string | null {
  // 1. ZIP u lokacija polju
  if (lokacija) {
    const z = lokacija.match(/\b(\d{5})\b/);
    if (z && HR_POSTAL_MAP[z[1]]) return HR_POSTAL_MAP[z[1]];
    const c = findCityInText(lokacija);
    if (c) return c;
  }

  // 2. ZIP u adresi primatelja
  const z2 = adresaPrimatelja.match(/\b(\d{5})\b/);
  if (z2 && HR_POSTAL_MAP[z2[1]]) return HR_POSTAL_MAP[z2[1]];

  // 3. Grad u adresi (samo ako nije ulična adresa)
  if (!isStreetAddress(adresaPrimatelja)) {
    const c = findCityInText(adresaPrimatelja);
    if (c) return c;
  }

  // 4. Grad u nazivu institucije
  return findCityInText(institucija);
}

/**
 * Pokušava izvući grad iz adrese.
 * Strategija: 1) ZIP → grad iz mape, 2) regex match poznatih gradova.
 */
export function extractLokacija(adresa: string | null | undefined): string | null {
  if (!adresa) return null;

  // 1) Pronađi 5-znamenkasti poštanski broj
  const zipMatch = adresa.match(/\b(\d{5})\b/);
  if (zipMatch) {
    const city = HR_POSTAL_MAP[zipMatch[1]];
    if (city) return city;
  }

  // 2) Traži poznate gradove u tekstu (case-insensitive)
  const upper = adresa;
  for (const city of HR_CITY_NAMES) {
    if (upper.toLowerCase().includes(city.toLowerCase())) return city;
  }

  // 3) Heuristika: zadnja "riječ" iza zareza ili broja (često je grad)
  const parts = adresa.split(/,\s*|\s{2,}/);
  const last = parts[parts.length - 1]?.trim().replace(/^\d{5}\s*/, '');
  if (last && last.length > 2 && !/^\d/.test(last)) return last;

  return null;
}

/**
 * Pokušava odrediti vrstu ugovora iz teksta natječaja.
 * Vraća: 'Određeno' | 'Neodređeno' | 'Stručno osposobljavanje' | null
 */
export function extractVrstaUgovora(tekst: string | null | undefined): string | null {
  if (!tekst) return null;
  const t = tekst.toLowerCase();

  if (t.includes('stručno osposobljavanje') || t.includes('strucno osposobljavanje')) {
    return 'Stručno osposobljavanje';
  }
  if (t.includes('neodređeno') || t.includes('neodredjeno') || t.includes('na neodređen')) {
    return 'Neodređeno';
  }
  if (t.includes('određeno') || t.includes('odredjeno') || t.includes('na određen')) {
    return 'Određeno';
  }

  return null;
}
