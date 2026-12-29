import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_URL } from '@/lib/constants';
import { getActiveContests, cityCounts, occupationCounts } from '@/lib/natjecaji';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Natječaji po gradu i zanimanju — Hrvatska 2026',
  description:
    'Pregledajte aktualne natječaje iz Narodnih novina i HZZ-a po gradu (Zagreb, Split, Rijeka, Osijek…) ili zanimanju (učitelj, medicinska sestra, referent…). Prijava online — mi šaljemo poštom.',
  alternates: { canonical: `${APP_URL}/natjecaji` },
  openGraph: {
    title: 'Natječaji po gradu i zanimanju — Hrvatska 2026',
    description: 'Aktualni natječaji iz Narodnih novina i HZZ-a po gradu i zanimanju. Prijava online, slanje poštom.',
    url: `${APP_URL}/natjecaji`,
    type: 'website',
  },
};

export default async function NatjecajiHub() {
  const all = await getActiveContests();
  const cities = cityCounts(all).filter((c) => c.count > 0);
  const occupations = occupationCounts(all).filter((o) => o.count > 0);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-10">
      <nav aria-label="Putanja" className="text-xs text-slate-400">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-blue-600 transition-colors">
              Naslovnica
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li className="text-slate-500">Natječaji</li>
        </ol>
      </nav>

      <header className="space-y-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
          Natječaji po gradu i zanimanju
        </h1>
        <p className="text-slate-500 leading-relaxed">
          Pronađite aktualne natječaje iz Narodnih novina i HZZ-a filtrirane po gradu ili zanimanju. Odaberite
          natječaj, uploadajte dokumente i mi ćemo ispisati i poslati vašu prijavu preporučenom poštom — bez
          odlaska na poštu.
        </p>
        <Link
          href="/contests"
          className="inline-flex items-center bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-blue-700 transition-colors"
        >
          Pregledaj sve natječaje →
        </Link>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Natječaji po gradu</h2>
        {cities.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {cities.map((c) => (
              <Link
                key={c.slug}
                href={`/natjecaji/${c.slug}`}
                className="inline-flex items-center gap-1.5 text-sm text-slate-600 bg-white border border-slate-200 rounded-full px-3 py-1.5 hover:border-blue-400 hover:text-blue-600 transition-colors"
              >
                {c.name}
                <span className="text-xs text-slate-400">({c.count})</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Trenutačno nema aktivnih natječaja.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Natječaji po zanimanju</h2>
        {occupations.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {occupations.map((o) => (
              <Link
                key={o.slug}
                href={`/natjecaji/zanimanje/${o.slug}`}
                className="inline-flex items-center gap-1.5 text-sm text-slate-600 bg-white border border-slate-200 rounded-full px-3 py-1.5 hover:border-blue-400 hover:text-blue-600 transition-colors"
              >
                {o.label}
                <span className="text-xs text-slate-400">({o.count})</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Trenutačno nema aktivnih natječaja.</p>
        )}
        <Link href="/natjecaji/zanimanje" className="inline-block text-sm font-semibold text-blue-600 hover:underline">
          Sva zanimanja →
        </Link>
      </section>
    </div>
  );
}
