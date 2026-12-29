// Pokretanje: npx tsx scripts/test-scraper.ts
// Prolazi kroz sve dostupne dijelove sitemapa i prikazuje aktivne natječaje.

import { getAvailableSitemapParts, getArticleIdsForPart, fetchAndParseArticle } from '../lib/nn-scraper';
import type { NNContest } from '../lib/nn-scraper';

const YEAR = new Date().getFullYear();
const TODAY = new Date().toISOString().split('T')[0];

// Provjeri samo zadnja 2 dijela (svježi sadržaj) za brži test
const ONLY_LAST_N_PARTS = parseInt(process.argv[2] ?? '2');

async function main() {
  console.log(`\n=== NN Scraper test — ${YEAR} (aktivni natječaji, rok >= ${TODAY}) ===\n`);

  const allParts = await getAvailableSitemapParts(YEAR, 1);
  if (allParts.length === 0) {
    console.log('Nema dostupnih dijelova sitemapa.');
    return;
  }

  const parts = ONLY_LAST_N_PARTS > 0 ? allParts.slice(-ONLY_LAST_N_PARTS) : allParts;
  console.log(`Svi dijelovi: ${allParts.join(', ')}`);
  console.log(`Testiram dijelove: ${parts.join(', ')}\n`);

  const active: NNContest[] = [];
  const expired: NNContest[] = [];
  let totalChecked = 0;
  let totalSkipped = 0;

  for (const part of parts) {
    const articleIds = await getArticleIdsForPart(YEAR, part);
    process.stdout.write(`Dio ${part}: ${articleIds.length} oglasa`);

    let partFound = 0;
    for (const id of articleIds) {
      await new Promise(r => setTimeout(r, 250));
      const contest = await fetchAndParseArticle(id);
      totalChecked++;

      if (!contest) {
        totalSkipped++;
        continue;
      }

      const isActive = !contest.rok_prijave || contest.rok_prijave >= TODAY;
      if (isActive) {
        active.push(contest);
        partFound++;
      } else {
        expired.push(contest);
      }
    }
    console.log(` → ${partFound} aktivnih natječaja`);
  }

  console.log(`\n${'='.repeat(70)}`);
  console.log(`Ukupno pregledano:  ${totalChecked}`);
  console.log(`Nije natječaj:      ${totalSkipped}`);
  console.log(`Aktivnih:           ${active.length}`);
  console.log(`Isteklih:           ${expired.length}`);
  console.log('='.repeat(70));

  const bezRoka    = active.filter(c => !c.rok_prijave).length;
  const bezAdrese  = active.filter(c => c.adresa_primatelja === c.institucija || c.adresa_primatelja === 'Vidjeti oglas').length;
  const bezMjesta  = active.filter(c => !c.radno_mjesto).length;
  const bezLok     = active.filter(c => !c.lokacija).length;
  const bezUgovora = active.filter(c => !c.vrsta_ugovora).length;
  const bezDok     = active.filter(c => !c.dokumenti_zahtjevi).length;

  console.log('\n--- Kvaliteta podataka ---');
  console.log(`Bez roka:           ${bezRoka}/${active.length}`);
  console.log(`Bez fizičke adrese: ${bezAdrese}/${active.length}`);
  console.log(`Bez radnog mjesta:  ${bezMjesta}/${active.length}`);
  console.log(`Bez lokacije:       ${bezLok}/${active.length}`);
  console.log(`Bez vrste ugovora:  ${bezUgovora}/${active.length}`);
  console.log(`Bez dokumenti:      ${bezDok}/${active.length}`);

  console.log('\n--- Aktivni natječaji ---\n');
  for (let i = 0; i < active.length; i++) {
    const c = active[i];
    const adresaJednaka = c.adresa_primatelja === c.institucija || c.adresa_primatelja === 'Vidjeti oglas';
    console.log(`[${String(i + 1).padStart(3)}] ${c.nn_broj ?? '?'} | ${c.institucija.substring(0, 55)}`);
    console.log(`       Radno:   ${c.radno_mjesto?.substring(0, 70) ?? '—'}`);
    console.log(`       Vrsta:   ${c.vrsta_ugovora ?? '—'}  |  Lok: ${c.lokacija ?? '—'}`);
    console.log(`       Adresa:  ${adresaJednaka ? '⚠ SAMO INSTITUCIJA' : c.adresa_primatelja.substring(0, 75)}`);
    console.log(`       Rok: ${c.rok_prijave ?? '—'}  | Dok: ${c.dokumenti_zahtjevi ? 'DA' : 'NE'}  | Tekst: ${c.tekst_natjecaja?.length ?? 0}z`);
    console.log(`       ${c.izvor_link}`);
    console.log('');
  }
}

main().catch(console.error);
