// Pokretanje: npx tsx scripts/time-hzz.ts
// Read-only mjerenje: koliko traje pun HZZ prolaz i koliko poštanskih natječaja nađe po županiji.
// NE piše u bazu — služi samo za vremensku analizu (procjena broja 40s-segmenata / lančanja).
import { fetchHzzPostalContests } from '../lib/hzz-scraper';

const COUNTY_NAMES: Record<number, string> = {
  1: 'Zagrebačka', 2: 'Krapinsko-zagorska', 3: 'Sisačko-moslavačka', 4: 'Karlovačka',
  5: 'Varaždinska', 6: 'Koprivničko-križ.', 7: 'Bjelovarsko-bilog.', 8: 'Primorsko-goranska',
  9: 'Ličko-senjska', 10: 'Virovitičko-podr.', 11: 'Požeško-slav.', 12: 'Brodsko-posav.',
  13: 'Zadarska', 14: 'Osječko-baranjska', 15: 'Šibensko-kninska', 16: 'Vukovarsko-srij.',
  17: 'Splitsko-dalm.', 18: 'Istarska', 19: 'Dubrovačko-ner.', 20: 'Međimurska', 21: 'Grad Zagreb',
};

const BUDGET_S = 40; // vremenski budžet po segmentu u ruti (TIME_BUDGET_MS = 40s)

async function main() {
  console.log('\n=== HZZ vremenska analiza (read-only, bez upisa) ===\n');
  const seen = new Set<string>();
  let grandCount = 0;
  const t0 = Date.now();
  const perCounty: Array<{ id: number; count: number; secs: number }> = [];

  for (let id = 1; id <= 21; id++) {
    const t = Date.now();
    const { contests } = await fetchHzzPostalContests(seen, { countyList: [id] });
    for (const c of contests) seen.add(c.hzz_web_sifra);
    const secs = (Date.now() - t) / 1000;
    grandCount += contests.length;
    perCounty.push({ id, count: contests.length, secs });
    console.log(
      `Ž${String(id).padStart(2)} ${(COUNTY_NAMES[id] ?? '').padEnd(20)} ` +
      `${String(contests.length).padStart(3)} natječaja  ${secs.toFixed(1).padStart(6)}s`
    );
  }

  const totalS = (Date.now() - t0) / 1000;
  console.log('\n' + '='.repeat(60));
  console.log(`UKUPNO: ${grandCount} poštanskih natječaja`);
  console.log(`UKUPNO VRIJEME: ${totalS.toFixed(1)}s (${(totalS / 60).toFixed(1)} min)`);
  console.log(`PROSJEK po natječaju: ${grandCount ? (totalS / grandCount).toFixed(2) : '—'}s`);
  console.log(`Procjena segmenata @${BUDGET_S}s budžeta (broj lančanja): ${Math.ceil(totalS / BUDGET_S)}`);
  console.log('='.repeat(60) + '\n');
}

main().catch(console.error);
