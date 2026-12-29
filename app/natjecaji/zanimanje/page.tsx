import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_URL } from '@/lib/constants';
import { getActiveContests, occupationCounts } from '@/lib/natjecaji';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Natječaji po zanimanju — Hrvatska 2026',
  description:
    'Natječaji iz Narodnih novina i HZZ-a po zanimanju: učitelj, nastavnik, medicinska sestra, referent, spremačica, vozač i drugi. Prijava online — mi šaljemo poštom.',
  alternates: { canonical: `${APP_URL}/natjecaji/zanimanje` },
  openGraph: {
    title: 'Natječaji po zanimanju — Hrvatska 2026',
    description: 'Natječaji iz Narodnih novina i HZZ-a po zanimanju. Prijava online, slanje poštom.',
    url: `${APP_URL}/natjecaji/zanimanje`,
    type: 'website',
  },
};

export default async function ZanimanjaHub() {
  const all = await getActiveContests();
  const occupations = occupationCounts(all);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      <nav aria-label="Putanja" className="text-xs text-slate-400">
        <ol className="flex items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-blue-600 transition-colors">
              Naslovnica
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li>
            <Link href="/natjecaji" className="hover:text-blue-600 transition-colors">
              Natječaji
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li className="text-slate-500">Zanimanja</li>
        </ol>
      </nav>

      <header className="space-y-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
          Natječaji po zanimanju
        </h1>
        <p className="text-slate-500 leading-relaxed">
          Odaberite zanimanje i pregledajte aktualne natječaje iz Narodnih novina i HZZ-a. Prijavu ispisujemo i
          šaljemo preporučenom poštom na adresu institucije.
        </p>
      </header>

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

      <Link href="/natjecaji" className="inline-block text-sm font-semibold text-blue-600 hover:underline">
        ← Natječaji po gradu
      </Link>
    </div>
  );
}
