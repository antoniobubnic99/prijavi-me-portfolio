'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';

type AppData = {
  id: string;
  contest_id: string;
  status_placanja: string;
  status_slanja: string;
  tracking_code: string | null;
  created_at: string;
  paid_at: string | null;
  sent_at: string | null;
  uruceno_at: string | null;
  contests: {
    naslov: string;
    institucija: string;
    adresa_primatelja: string;
    rok_prijave: string | null;
    izvor_link: string | null;
  } | null;
  documents: Array<{
    id: string;
    document_type: string;
    naziv_datoteke: string | null;
    redoslijed_ispisa: number;
    velicina_bytes: number | null;
    page_count: number;
  }>;
};

function fmt(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('hr-HR', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

function fmtTime(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString('hr-HR', { hour: '2-digit', minute: '2-digit' });
}

const DOC_TYPE_LABEL: Record<string, string> = {
  zivotopis: 'Životopis',
  motivacijsko_pismo: 'Motivacijsko pismo',
  domovnica: 'Domovnica',
  rodni_list: 'Rodni list',
  osobna_iskaznica: 'Preslika osobne iskaznice',
  diploma: 'Diploma',
  svjedodzba: 'Svjedodžba',
  potvrda_o_nekaznjivosti: 'Potvrda o nekažnjavanju',
  potvrda_radnog_staza: 'Potvrda o radnom stažu',
  elektronicki_zapis_hzmo: 'Elektronički zapis HZMO',
  certifikat_jezika: 'Certifikat o poznavanju jezika',
  vozacka_dozvola: 'Vozačka dozvola',
  uvjerenje_o_zdravlju: 'Uvjerenje o zdravstvenoj sposobnosti',
  preporuka: 'Preporuka / Referenca',
  izjava: 'Izjava',
  ostalo: 'Ostalo',
};

export default function ApplicationDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const paymentSuccess = searchParams.get('payment') === 'success';
  const paymentCancelled = searchParams.get('payment') === 'cancelled';

  const [app, setApp] = useState<AppData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const supabase = createClient();

  const fetchApp = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = '/login'; return; }

    const { data } = await supabase
      .from('applications')
      .select(`
        id, contest_id, status_placanja, status_slanja, tracking_code,
        created_at, paid_at, sent_at, uruceno_at,
        contests ( naslov, institucija, adresa_primatelja, rok_prijave, izvor_link ),
        documents ( id, document_type, naziv_datoteke, redoslijed_ispisa, velicina_bytes, page_count )
      `)
      .eq('id', id)
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .single();

    if (!data) { setNotFound(true); setLoading(false); return; }
    setApp(data as unknown as AppData);
    setLoading(false);
  }, [id, supabase]);

  useEffect(() => {
    fetchApp();
  }, [fetchApp]);

  // Realtime pretplata na promjene statusa
  useEffect(() => {
    const channel = supabase
      .channel(`application-${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'applications', filter: `id=eq.${id}` },
        () => { fetchApp(); },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, supabase, fetchApp]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-400 text-sm mt-4">Učitavanje...</p>
      </div>
    );
  }

  if (notFound || !app) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500">Prijava nije pronađena.</p>
        <Link href="/applications" className="text-blue-600 underline text-sm mt-2 block">← Sve prijave</Link>
      </div>
    );
  }

  const contest = app.contests;
  const docs = [...(app.documents ?? [])].sort((a, b) => a.redoslijed_ispisa - b.redoslijed_ispisa);
  const totalPages = docs.reduce((s, d) => s + (d.page_count ?? 0), 0);

  const isPaid = app.status_placanja === 'paid';
  const isSent = app.status_slanja === 'poslano' || app.status_slanja === 'uruceno';
  const isDelivered = app.status_slanja === 'uruceno';

  type Step = { label: string; desc: string; done: boolean; active: boolean; date: string | null; time: string | null };
  const steps: Step[] = [
    {
      label: 'Prijava kreirana',
      desc: 'Dokumenti su uploadani i prijava je spremna.',
      done: true,
      active: !isPaid,
      date: fmt(app.created_at),
      time: fmtTime(app.created_at),
    },
    {
      label: 'Plaćanje potvrđeno',
      desc: 'Stripe je potvrdio uplatu.',
      done: isPaid,
      active: false,
      date: fmt(app.paid_at),
      time: fmtTime(app.paid_at),
    },
    {
      label: 'Dokumenti se pripremaju za ispis',
      desc: 'Vaši dokumenti su primljeni i čekaju ispis i pakiranje.',
      done: isSent,
      active: isPaid && !isSent,
      date: null,
      time: null,
    },
    {
      label: 'Prijava poslana poštom',
      desc: 'Dokumenti su ispisani i predani na poštu kao preporučena pošiljka.',
      done: isSent,
      active: isSent && !isDelivered,
      date: fmt(app.sent_at),
      time: null,
    },
    {
      label: 'Dostava potvrđena',
      desc: 'Primatelj je preuzeo pošiljku.',
      done: isDelivered,
      active: false,
      date: fmt(app.uruceno_at),
      time: null,
    },
  ];

  // Pronađi indeks trenutno aktivnog koraka
  const activeIdx = steps.findIndex(s => s.active);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">

      {/* Payment success banner */}
      {paymentSuccess && (
        <div className="bg-green-50 border border-green-300 rounded-2xl p-6 text-center space-y-3">
          <div className="text-5xl">✅</div>
          <h2 className="text-xl font-extrabold text-green-800">Plaćanje je uspješno!</h2>
          <p className="text-green-700 text-sm leading-relaxed">
            Vaša prijava je primljena. Ispisujemo dokumente i šaljemo ih preporučenom
            poštom. Dobit ćete e-mail potvrdu i obavijest kad pošiljka bude predana na poštu.
          </p>
        </div>
      )}

      {paymentCancelled && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-amber-800 text-sm font-medium">Plaćanje je otkazano. Prijava nije obrađena.</p>
          <Link href={`/contests/${app.contest_id}/apply`} className="text-amber-700 underline text-sm mt-1 block">
            Pokušajte ponovo →
          </Link>
        </div>
      )}

      {/* Naslov */}
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Prijava na natječaj</p>
        <h1 className="text-xl font-bold text-gray-900 leading-snug">{contest?.naslov}</h1>
        <p className="text-gray-500 text-sm mt-0.5">{contest?.institucija}</p>
      </div>

      {/* Timeline */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Status prijave</h2>
        </div>
        <ol className="divide-y divide-gray-50">
          {steps.map((step, i) => {
            const isActive = i === activeIdx;
            return (
              <li key={i} className={`flex items-start gap-4 px-5 py-4 ${isActive ? 'bg-blue-50/60' : ''}`}>
                {/* Ikona */}
                <div className="mt-0.5 shrink-0">
                  {step.done ? (
                    <span className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center">
                      <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                  ) : isActive ? (
                    <span className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center">
                      <span className="w-3 h-3 rounded-full bg-white animate-pulse" />
                    </span>
                  ) : (
                    <span className="w-7 h-7 rounded-full border-2 border-gray-200 flex items-center justify-center text-xs text-gray-300 font-bold">
                      {i + 1}
                    </span>
                  )}
                </div>
                {/* Tekst */}
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-semibold ${step.done ? 'text-gray-900' : isActive ? 'text-blue-700' : 'text-gray-400'}`}>
                    {step.label}
                    {isActive && (
                      <span className="ml-2 text-xs font-normal bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                        u tijeku
                      </span>
                    )}
                  </p>
                  <p className={`text-xs mt-0.5 ${step.done || isActive ? 'text-gray-500' : 'text-gray-300'}`}>
                    {step.desc}
                  </p>
                </div>
                {/* Datum */}
                {step.date && (
                  <div className="shrink-0 text-right">
                    <p className="text-xs text-gray-600 font-medium">{step.date}</p>
                    {step.time && <p className="text-xs text-gray-400">{step.time}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {/* Tracking code */}
        {app.tracking_code && (
          <div className="px-5 py-4 bg-gray-50 border-t border-gray-100 flex items-center gap-3">
            <div className="w-7 h-7 shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-gray-500">
              📦
            </div>
            <div>
              <p className="text-xs text-gray-500">Broj praćenja pošiljke (HP)</p>
              <p className="font-mono font-semibold text-gray-800 text-sm tracking-wider">{app.tracking_code}</p>
            </div>
            <a
              href={`https://track.posta.hr/?barkod=${app.tracking_code}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto text-xs text-blue-600 hover:underline shrink-0"
            >
              Prati pošiljku →
            </a>
          </div>
        )}

        {/* U obradi info */}
        {isPaid && !isSent && (
          <div className="px-5 py-4 bg-blue-50 border-t border-blue-100">
            <p className="text-xs text-blue-700 leading-relaxed">
              <strong>Što slijedi?</strong> Vaše dokumente ćemo ispisati i predati na poštu
              unutar 1 radnog dana. Dobit ćete e-mail s potvrdom slanja.
            </p>
          </div>
        )}
      </div>


      {/* Detalji natječaja */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Detalji</h2>
        </div>
        <dl className="divide-y divide-gray-50 text-sm">
          <div className="flex items-start gap-2 px-5 py-3">
            <dt className="text-gray-400 w-32 shrink-0">Institucija</dt>
            <dd className="text-gray-800 font-medium">{contest?.institucija}</dd>
          </div>
          <div className="flex items-start gap-2 px-5 py-3">
            <dt className="text-gray-400 w-32 shrink-0">Adresa</dt>
            <dd className="text-gray-700">{contest?.adresa_primatelja}</dd>
          </div>
          {contest?.rok_prijave && (
            <div className="flex items-start gap-2 px-5 py-3">
              <dt className="text-gray-400 w-32 shrink-0">Rok prijave</dt>
              <dd className="text-gray-700">{fmt(contest.rok_prijave)}</dd>
            </div>
          )}
          {totalPages > 0 && (
            <div className="flex items-start gap-2 px-5 py-3">
              <dt className="text-gray-400 w-32 shrink-0">Ukupno stranica</dt>
              <dd className="text-gray-700">{totalPages}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* Dokumenti */}
      {docs.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Dokumenti u prijavi</h2>
          </div>
          <ul className="divide-y divide-gray-50">
            {docs.map((doc, i) => (
              <li key={doc.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="text-gray-300 w-5 text-right font-medium shrink-0">{i + 1}</span>
                <span className="flex-1 truncate text-gray-800">{doc.naziv_datoteke ?? DOC_TYPE_LABEL[doc.document_type] ?? doc.document_type}</span>
                <span className="text-xs text-gray-400 shrink-0">{DOC_TYPE_LABEL[doc.document_type] ?? doc.document_type}</span>
                {doc.page_count > 0 && (
                  <span className="text-xs text-gray-400 shrink-0">{doc.page_count} str.</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Linkovi */}
      <div className="flex justify-between pb-4">
        <Link
          href="/applications"
          className="text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl transition-colors"
        >
          ← Moje prijave
        </Link>
        <Link
          href="/contests"
          className="text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl transition-colors"
        >
          Natječaji →
        </Link>
      </div>
    </div>
  );
}
