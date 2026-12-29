import Link from 'next/link';
import type { LandingContest } from '@/lib/natjecaji';
import { ContestCard } from './ContestCard';

export interface RelatedLink {
  href: string;
  label: string;
  count?: number;
}

export interface RelatedSection {
  heading: string;
  links: RelatedLink[];
}

interface LandingViewProps {
  breadcrumb: Array<{ label: string; href?: string }>;
  h1: string;
  lead: string;
  contests: LandingContest[];
  related: RelatedSection[];
  /** Maksimalan broj kartica (ostatak je dostupan preko /contests). */
  maxCards?: number;
}

export function LandingView({ breadcrumb, h1, lead, contests, related, maxCards = 60 }: LandingViewProps) {
  const shown = contests.slice(0, maxCards);
  const hasMore = contests.length > shown.length;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      {/* Breadcrumb */}
      <nav aria-label="Putanja" className="text-xs text-slate-400">
        <ol className="flex flex-wrap items-center gap-1.5">
          {breadcrumb.map((b, i) => (
            <li key={i} className="flex items-center gap-1.5">
              {b.href ? (
                <Link href={b.href} className="hover:text-blue-600 transition-colors">
                  {b.label}
                </Link>
              ) : (
                <span className="text-slate-500">{b.label}</span>
              )}
              {i < breadcrumb.length - 1 && <span aria-hidden>›</span>}
            </li>
          ))}
        </ol>
      </nav>

      {/* Hero */}
      <header className="space-y-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">{h1}</h1>
        <p className="text-slate-500 leading-relaxed">{lead}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 bg-slate-100 rounded-full px-3 py-1">
            {contests.length} {contests.length === 1 ? 'aktivan natječaj' : 'aktivnih natječaja'}
          </span>
          <Link
            href="/register"
            className="inline-flex items-center bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl hover:bg-blue-700 transition-colors"
          >
            Prijavi se u par klikova
          </Link>
        </div>
      </header>

      {/* Lista natječaja */}
      {shown.length > 0 ? (
        <section aria-label="Natječaji" className="space-y-3">
          {shown.map((c) => (
            <ContestCard key={c.id} contest={c} />
          ))}
          {hasMore && (
            <Link
              href="/contests"
              className="block text-center text-sm font-semibold text-blue-600 hover:underline pt-2"
            >
              Prikaži sve natječaje →
            </Link>
          )}
        </section>
      ) : (
        <section className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center space-y-2">
          <p className="text-slate-600 font-medium">Trenutačno nema aktivnih natječaja u ovoj kategoriji.</p>
          <p className="text-sm text-slate-400">
            Novi natječaji iz Narodnih novina i HZZ-a dodaju se svakodnevno.{' '}
            <Link href="/alerts" className="text-blue-600 hover:underline">
              Uključi obavijesti
            </Link>{' '}
            pa te obavijestimo čim se pojavi.
          </p>
        </section>
      )}

      {/* Interni linkovi */}
      {related.map((section) => (
        <section key={section.heading} className="space-y-3">
          <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wide">{section.heading}</h2>
          <div className="flex flex-wrap gap-2">
            {section.links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="inline-flex items-center gap-1.5 text-sm text-slate-600 bg-white border border-slate-200 rounded-full px-3 py-1.5 hover:border-blue-400 hover:text-blue-600 transition-colors"
              >
                {l.label}
                {typeof l.count === 'number' && (
                  <span className="text-xs text-slate-400">({l.count})</span>
                )}
              </Link>
            ))}
          </div>
        </section>
      ))}

      {/* Objašnjenje usluge (SEO + konverzija) */}
      <section className="bg-blue-50 border border-blue-100 rounded-2xl p-6 space-y-2">
        <h2 className="font-bold text-slate-900">Kako funkcionira prijava poštom?</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Odaberete natječaj, uploadate dokumente (životopis, diplomu, potvrde) i platite online. Mi ispisujemo
          vašu prijavu i šaljemo je <strong>preporučenom poštom</strong> na adresu institucije — bez odlaska na
          poštu i bez printanja. Dokumenti su šifrirani i automatski se brišu nakon 30 dana.
        </p>
        <Link
          href="/contests"
          className="inline-flex items-center text-sm font-semibold text-blue-600 hover:underline pt-1"
        >
          Pregledaj sve aktualne natječaje →
        </Link>
      </section>
    </div>
  );
}
