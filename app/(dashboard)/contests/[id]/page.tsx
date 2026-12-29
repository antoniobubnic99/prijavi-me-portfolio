import { jsonLd as serializeJsonLd } from '@/lib/json-ld';
import { createClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isSafeUrl } from '@/lib/url-validation';
import { danaDoRoka, primaPrijave, rokIstekao } from '@/lib/deadline';
import { APP_URL } from '@/lib/constants';
import { ShareButtons } from '@/components/ShareButtons';
import type { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: contest } = await supabase
    .from('contests')
    .select('naslov, institucija, radno_mjesto, lokacija')
    .eq('id', id)
    .single();

  if (!contest) return { title: 'Natječaj nije pronađen' };

  const title = contest.radno_mjesto ?? contest.naslov;
  const desc = `Prijavi se na natječaj: ${title} — ${contest.institucija}${contest.lokacija ? `, ${contest.lokacija}` : ''}. Pošaljemo fizičku prijavu poštom.`;
  return {
    title,
    description: desc,
    openGraph: { title, description: desc },
    alternates: { canonical: `${APP_URL}/contests/${id}` },
  };
}

export default async function ContestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (e) {
    console.error('[ContestDetailPage] auth.getUser failed:', e);
  }

  const { data: contest } = await supabase
    .from('contests')
    .select('*')
    .eq('id', id)
    .eq('aktivan', true)
    .single();

  if (!contest) notFound();

  const isExpired = rokIstekao(contest.rok_prijave);
  const daysLeft = danaDoRoka(contest.rok_prijave);

  const rokLabel = contest.rok_prijave
    ? new Date(contest.rok_prijave).toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : null;

  const objavljenoLabel = new Date(contest.created_at).toLocaleDateString('hr-HR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });

  const izvor = (contest as { izvor?: string }).izvor ?? 'NN';

  const employmentTypeMap: Record<string, string> = {
    'neodređeno': 'FULL_TIME',
    'određeno': 'TEMPORARY',
    'stručno osposobljavanje': 'INTERN',
    'volonterski': 'VOLUNTEER',
    'nepuno radno vrijeme': 'PART_TIME',
  };
  const employmentType =
    contest.vrsta_ugovora
      ? (employmentTypeMap[contest.vrsta_ugovora.toLowerCase()] ?? 'OTHER')
      : undefined;

  const jobPostingSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: contest.radno_mjesto ?? contest.naslov,
    description: contest.tekst_natjecaja ?? `Natječaj za radno mjesto ${contest.radno_mjesto ?? contest.naslov} u instituciji ${contest.institucija}.`,
    datePosted: contest.created_at,
    ...(contest.rok_prijave && { validThrough: contest.rok_prijave }),
    ...(employmentType && { employmentType }),
    hiringOrganization: {
      '@type': 'Organization',
      name: contest.institucija,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: contest.lokacija ?? 'Hrvatska',
        addressCountry: 'HR',
      },
    },
    url: `${APP_URL}/contests/${id}`,
  };

  const shareUrl = `${APP_URL}/contests/${id}`;
  const shareTitle = contest.radno_mjesto ?? contest.naslov;

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Početna', item: APP_URL },
      { '@type': 'ListItem', position: 2, name: 'Natječaji', item: `${APP_URL}/contests` },
      { '@type': 'ListItem', position: 3, name: shareTitle, item: shareUrl },
    ],
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jobPostingSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link href="/contests" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-blue-600 transition-colors font-medium">
          ← Natrag na popis
        </Link>
        <ShareButtons url={shareUrl} title={shareTitle} />
      </div>

      {/* Glavna kartica */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">

        {/* Gornji dio — institucija + meta */}
        <div className="p-6 sm:p-7 flex flex-col sm:flex-row gap-5">

          {/* Lijevo */}
          <div className="flex-1 min-w-0 space-y-2">
            {contest.radno_mjesto && (
              <p className="text-sm text-slate-500 font-medium">{contest.radno_mjesto}</p>
            )}
            <h1 className="text-xl font-extrabold text-slate-900 leading-snug">{contest.institucija}</h1>
            {contest.odjel && (
              <p className="text-sm text-slate-500">{contest.odjel}</p>
            )}
            {contest.lokacija && (
              <p className="text-sm text-slate-500">📍 {contest.lokacija}</p>
            )}

            {/* Tagovi */}
            <div className="flex flex-wrap gap-2 pt-1">
              {contest.vrsta_ugovora && (
                <span className="text-xs border border-slate-200 text-slate-600 px-2.5 py-1 rounded-full">
                  {contest.vrsta_ugovora}
                </span>
              )}
              {isExpired && (
                <span className="text-xs bg-red-50 border border-red-100 text-red-600 px-2.5 py-1 rounded-full font-semibold">
                  Istekao rok
                </span>
              )}
              {!isExpired && daysLeft !== null && daysLeft <= 7 && (
                <span className="text-xs bg-amber-50 border border-amber-100 text-amber-700 px-2.5 py-1 rounded-full font-semibold">
                  {daysLeft === 0 ? 'Rok je danas' : `Ističe za ${daysLeft}d`}
                </span>
              )}
            </div>
          </div>

          {/* Desno — meta podaci */}
          <div className="shrink-0 flex flex-row sm:flex-col gap-4 sm:gap-3 sm:items-end sm:min-w-[120px]">
            <span className={`text-xs font-bold px-2.5 py-1 rounded self-start sm:self-end ${
              izvor === 'HZZ' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
            }`}>
              {izvor}
            </span>

            <div className="text-left sm:text-right">
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">Objavljeno</p>
              <p className="text-sm font-semibold text-slate-700">{objavljenoLabel}</p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">Rok prijave</p>
              {rokLabel ? (
                <p className={`text-sm font-bold ${isExpired ? 'text-red-500' : daysLeft !== null && daysLeft <= 3 ? 'text-amber-600' : 'text-slate-800'}`}>
                  {rokLabel}
                </p>
              ) : (
                <p className="text-sm text-slate-400">Nije naveden</p>
              )}
            </div>

            {contest.nn_broj && (
              <div className="text-left sm:text-right">
                <p className="text-[10px] text-slate-400 uppercase tracking-wide">Broj</p>
                <p className="text-xs text-slate-500">{contest.nn_broj}</p>
              </div>
            )}
          </div>
        </div>

        {/* Link na izvor */}
        {isSafeUrl(contest.izvor_link) && (
          <div className="px-6 sm:px-7 pb-5">
            <a
              href={contest.izvor_link!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              Pogledaj originalni oglas ↗
            </a>
          </div>
        )}
      </div>

      {/* Oglas — svi dostupni podaci */}
      {(contest.tekst_natjecaja || contest.uvjeti || contest.dokumenti_zahtjevi) ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Oglas</h2>

          {contest.tekst_natjecaja && (
            <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {contest.tekst_natjecaja.replace(/\n{3,}/g, '\n\n').trim()}
            </div>
          )}

          {contest.uvjeti && (
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Uvjeti</p>
              <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{contest.uvjeti}</div>
            </div>
          )}

        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-sm text-slate-400">
          Detalji natječaja nisu dostupni. Pogledaj originalni oglas putem linka iznad.
        </div>
      )}


      {/* Upozorenje — zadnji dan prijave */}
      {!isExpired && daysLeft === 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-sm text-amber-800">
          <strong>Upozorenje:</strong> Danas je zadnji dan prijave na ovaj natječaj. Prijave šaljemo idući radni dan, pa je preko nas više ne bismo stigli poslati na vrijeme. Pošaljite je sami prema uputama iz oglasa.
        </div>
      )}

      {/* CTA */}
      {primaPrijave(contest.rok_prijave) && (
        <div className="bg-blue-600 rounded-2xl p-6 text-center space-y-4">
          <h2 className="font-bold text-white text-lg">Zainteresirani/a ste za ovaj natječaj?</h2>
          <p className="text-sm text-blue-200">
            Uploadajte dokumente i mi ćemo ispisati i poslati vašu prijavu preporučenom poštom.
          </p>
          {user ? (
            <Link
              href={`/contests/${contest.id}/apply`}
              className="inline-block bg-white text-blue-700 font-bold px-8 py-3 rounded-xl hover:bg-blue-50 transition-colors"
            >
              Prijavi se na ovaj natječaj
            </Link>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href={`/register?redirect=${encodeURIComponent(`/contests/${contest.id}/apply`)}`}
                className="inline-block bg-white text-blue-700 font-bold px-8 py-3 rounded-xl hover:bg-blue-50 transition-colors"
              >
                Registriraj se i prijavi
              </Link>
              <Link
                href={`/login?redirect=${encodeURIComponent(`/contests/${contest.id}/apply`)}`}
                className="inline-block border-2 border-white/50 text-white font-bold px-8 py-3 rounded-xl hover:bg-white/10 transition-colors"
              >
                Već imam račun
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
