// Pokretanje: npx tsx --env-file=.env.local scripts/run-ingest.ts [hzz|nn]   (bez argumenta: oboje)
// Ručna ingestija (piše u produkcijski Supabase) — HZZ svih županija + NN zadnjih ~30 dana.
// Lokalno nema 60s serverless limita, pa ide u jednom prolazu bez lančanja.
import { createServiceClient } from '../lib/supabase/server';
import { fetchHzzPostalContests } from '../lib/hzz-scraper';
import { ingestNn } from '../lib/nn-ingest';

const supabase = createServiceClient();

async function ingestHzz() {
  console.log('\n=== HZZ ingestija (sve županije) ===');
  const t0 = Date.now();

  const { data: seenRows } = await supabase
    .from('nn_seen_ids').select('article_id').like('article_id', 'hzz_%');
  const seenIds = new Set<string>(
    ((seenRows ?? []) as Array<{ article_id: string }>).map(r => r.article_id.replace('hzz_', ''))
  );

  const { contests, failedCounties } = await fetchHzzPostalContests(seenIds, {}); // pun prolaz, bez deadlinea

  if (failedCounties.length) console.log(`  Feed ne odgovara za županije: ${failedCounties.join(', ')}`);

  let added = 0;
  for (const c of contests) {
    const { error } = await supabase
      .from('contests')
      .insert(({
        naslov: c.naslov, institucija: c.institucija, odjel: null, radno_mjesto: c.radno_mjesto,
        adresa_primatelja: c.adresa_primatelja, rok_prijave: c.rok_prijave, izvor_link: c.izvor_link,
        nn_broj: null, tekst_natjecaja: c.tekst_natjecaja, dokumenti_zahtjevi: null,
        vrsta_ugovora: c.vrsta_ugovora, lokacija: c.lokacija, izvor: 'HZZ', aktivan: true,
      }) as never);
    if (error) {
      if (error.code === '23505') {
        await supabase.from('nn_seen_ids').insert({ article_id: `hzz_${c.hzz_web_sifra}`, was_contest: true } as never);
      } else {
        console.log(`  HZZ greška ${c.hzz_web_sifra}: ${error.message}`);
      }
    } else {
      await supabase.from('nn_seen_ids').insert({ article_id: `hzz_${c.hzz_web_sifra}`, was_contest: true } as never);
      added++;
    }
  }
  console.log(`HZZ: pronađeno ${contests.length}, dodano ${added} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

async function runNn() {
  console.log('\n=== NN ingestija (zadnjih ~30 dana) ===');
  const t0 = Date.now();
  const r = await ingestNn(supabase);
  for (const [part, p] of Object.entries(r.parts)) {
    console.log(`  NN ${part}: ${p.new_ids} novih ID-eva, dodano ${p.added}`);
  }
  r.errors.forEach(e => console.log(`  NN greška ${e}`));
  console.log(`NN: dodano ${r.added.length}, preskočeno ${r.totalSkipped} (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
}

async function main() {
  const only = process.argv[2];
  if (only && only !== 'hzz' && only !== 'nn') throw new Error(`Nepoznat argument "${only}", očekujem hzz ili nn`);
  console.log('POKRETANJE INGESTIJE — piše u produkcijski Supabase');
  if (only !== 'nn') await ingestHzz();
  if (only !== 'hzz') await runNn();

  const { count } = await supabase
    .from('contests').select('*', { count: 'exact', head: true }).eq('aktivan', true);
  console.log(`\n==> AKTIVNIH natječaja u bazi sada: ${count}`);
  console.log('GOTOVO.');
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
