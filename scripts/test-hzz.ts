// Pokretanje: npx tsx scripts/test-hzz.ts
import { fetchHzzPostalContests } from '../lib/hzz-scraper';

async function main() {
  console.log('\n=== HZZ Scraper test — poštanske prijave ===\n');

  // Testiramo podskup županija [4, 5, 6] uz kratki vremenski budžet
  const { contests } = await fetchHzzPostalContests(new Set(), {
    countyList: [4, 5, 6],
    deadlineMs: Date.now() + 60_000,
  });

  if (contests.length === 0) {
    console.log('Nema pronađenih natječaja s poštanskom prijavom.');
    return;
  }

  console.log(`Pronađeno: ${contests.length} natječaja\n`);
  console.log('='.repeat(70));

  for (const c of contests) {
    console.log(`[HZZ] ${c.hzz_web_sifra} | ${c.institucija}`);
    console.log(`  Radno: ${c.radno_mjesto}`);
    console.log(`  Adresa: ${c.adresa_primatelja}`);
    console.log(`  Rok: ${c.rok_prijave ?? '—'} | Lok: ${c.lokacija ?? '—'}`);
    console.log(`  Link: ${c.izvor_link}`);
    console.log('');
  }
}

main().catch(console.error);
