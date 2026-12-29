// Pokretanje: npx tsx scripts/time-nn.ts
// Read-only mjerenje NN izvora: broj sitemap dijelova, članaka po dijelu, stopa kvalificiranih
// (poštanski/zaposlenje/bez-emaila) i vrijeme parsiranja po članku. NE piše u bazu.
import { getAvailableSitemapParts, getArticleIdsForPart, fetchAndParseArticle } from '../lib/nn-scraper';

const YEAR = new Date().getFullYear();
const SAMPLE_PER_PART = 15;   // koliko članaka uzorkovati za parse-timing
const SAMPLE_PARTS = 2;       // koliko zadnjih dijelova uzorkovati
const BUDGET_S = 40;

async function main() {
  console.log(`\n=== NN vremenska analiza ${YEAR} (read-only, bez upisa) ===\n`);

  const tParts = Date.now();
  const parts = await getAvailableSitemapParts(YEAR, 1);
  const partsSecs = (Date.now() - tParts) / 1000;
  console.log(`Dostupno sitemap dijelova: ${parts.length} (skeniranje: ${partsSecs.toFixed(1)}s)`);
  if (parts.length === 0) { console.log('Nema dijelova.'); return; }

  // Broj članaka u nekoliko zadnjih dijelova
  const lastParts = parts.slice(-SAMPLE_PARTS);
  let sampledArticleTotal = 0;
  const partCounts: Array<{ part: number; count: number }> = [];
  for (const part of lastParts) {
    const ids = await getArticleIdsForPart(YEAR, part);
    partCounts.push({ part, count: ids.length });
    sampledArticleTotal += ids.length;
    console.log(`  dio ${part}: ${ids.length} članaka`);
  }
  const avgArticlesPerPart = sampledArticleTotal / lastParts.length;

  // Parse-timing i kvalifikacijska stopa na uzorku iz zadnjeg dijela
  const latest = parts[parts.length - 1];
  const ids = await getArticleIdsForPart(YEAR, latest);
  const sample = ids.slice(0, SAMPLE_PER_PART);
  let qualified = 0;
  const tParse = Date.now();
  for (const id of sample) {
    await new Promise(r => setTimeout(r, 300)); // ista ljubaznost kao scraper
    const c = await fetchAndParseArticle(id);
    if (c) qualified++;
  }
  const parseSecs = (Date.now() - tParse) / 1000;
  const perArticle = sample.length ? parseSecs / sample.length : 0;
  const qualifyRate = sample.length ? qualified / sample.length : 0;

  console.log('\n' + '='.repeat(60));
  console.log(`Uzorak parsiranja: ${sample.length} članaka, ${qualified} kvalificiranih (${(qualifyRate * 100).toFixed(0)}%)`);
  console.log(`Vrijeme po članku: ${perArticle.toFixed(2)}s`);
  console.log(`Prosjek članaka po dijelu: ${avgArticlesPerPart.toFixed(0)}`);

  // Projekcija za backfill cijele godine (svi dijelovi)
  const totalArticles = Math.round(avgArticlesPerPart * parts.length);
  const estTotalS = totalArticles * perArticle;
  const estQualified = Math.round(totalArticles * qualifyRate);
  console.log('\n-- Projekcija za pun backfill svih dijelova --');
  console.log(`Procjena ukupno članaka: ~${totalArticles}`);
  console.log(`Procjena kvalificiranih (novih NN natječaja): ~${estQualified}`);
  console.log(`Procjena vremena: ~${estTotalS.toFixed(0)}s (${(estTotalS / 60).toFixed(1)} min)`);
  console.log(`Procjena segmenata @${BUDGET_S}s (broj lančanja): ~${Math.ceil(estTotalS / BUDGET_S)}`);
  console.log('='.repeat(60) + '\n');
}

main().catch(console.error);
