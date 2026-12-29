'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { calculatePostage, ENVELOPE, HANDLING, COST_PER_PAGE } from '@/lib/pdf-validation';
import { primaPrijave, ROK_ZATVOREN } from '@/lib/deadline';
import { isSafeUrl } from '@/lib/url-validation';
import type { Contest, DocumentType } from '@/types/database';

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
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


interface UploadedDoc {
  id?: string;
  file: File;
  type: DocumentType;
  order: number;
  uploading: boolean;
  storagePath?: string;
  pages: number;
  isDocx?: boolean;
}

export default function ApplyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: contestId } = use(params);
  const router = useRouter();
  const supabase = createClient();

  const [contest, setContest] = useState<Contest | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveDokumenti, setLiveDokumenti] = useState<string | null | 'loading'>('loading');
  const [hasPaidApplication, setHasPaidApplication] = useState(false);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [includeCheck, setIncludeCheck] = useState(false);
  const [isB2BAgent, setIsB2BAgent] = useState(false);
  const [clientIme, setClientIme] = useState('');
  const [clientPrezime, setClientPrezime] = useState('');
  const [clientOib, setClientOib] = useState('');

  useEffect(() => {
    supabase.from('contests').select('*').eq('id', contestId).single()
      .then(({ data }) => {
        setContest(data);
        setLiveDokumenti(data?.dokumenti_zahtjevi ?? null);
      });

    // Auth guard + B2B provjera + provjera postojeće prijave — jedan getUser poziv
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push(`/login?redirect=${encodeURIComponent(`/contests/${contestId}/apply`)}`);
        return;
      }

      supabase.from('organization_members').select('id').eq('user_id', user.id).maybeSingle()
        .then(({ data }) => { if (data) setIsB2BAgent(true); });

      supabase.from('applications')
        .select('id, status_placanja')
        .eq('user_id', user.id)
        .eq('contest_id', contestId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .single()
        .then(({ data }) => {
          if (!data) return;
          if (data.status_placanja === 'unpaid') {
            setApplicationId(data.id);
          } else {
            setHasPaidApplication(true);
          }
        });
    });
  }, [contestId]);

  const COMPLETENESS_CHECK_PRICE = 3;
  const totalPages = docs.reduce((sum, d) => sum + d.pages, 0);
  const baseCost = docs.length > 0 ? calculatePostage(totalPages) + ENVELOPE + HANDLING + totalPages * COST_PER_PAGE : 0;
  const totalCost = baseCost + (docs.length > 0 && includeCheck ? COMPLETENESS_CHECK_PRICE : 0);

  async function createApplication(): Promise<string | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/login'); return null; }

    const { data, error } = await supabase
      .from('applications')
      .insert({ user_id: user.id, contest_id: contestId })
      .select('id')
      .single();

    if (error || !data) { setError('Greška pri kreiranju prijave.'); return null; }
    setApplicationId(data.id);
    return data.id;
  }

  async function handleFileAdd(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setError(null);

    // Kreiraj aplikaciju pri prvom uploadu
    let appId = applicationId;
    if (!appId) {
      appId = await createApplication();
      if (!appId) return;
    }

    // Optimistički dodaj entry s uploading stanjem (stranice nepoznate dok server ne odgovori)
    const docEntry: UploadedDoc = { file, type: 'ostalo', order: docs.length, uploading: true, pages: 0 };
    setDocs(prev => [...prev, docEntry]);

    const fd = new FormData();
    fd.append('file', file);
    fd.append('application_id', appId);
    fd.append('document_type', 'ostalo');

    const res = await fetch('/api/documents/upload', { method: 'POST', body: fd });
    const json = await res.json();

    if (!res.ok) {
      setDocs(prev => prev.filter(d => d !== docEntry));
      setError(json.error ?? 'Upload nije uspio.');
      return;
    }

    const isDocx = file.name.toLowerCase().endsWith('.docx');
    setDocs(prev => prev.map(d =>
      d === docEntry
        ? { ...d, uploading: false, storagePath: json.storage_path, id: json.id, pages: json.page_count, isDocx }
        : d
    ));
  }

  async function updateDocType(index: number, type: DocumentType) {
    const doc = docs[index];
    if (doc.id) await supabase.from('documents').update({ document_type: type }).eq('id', doc.id);
    setDocs(prev => prev.map((d, i) => i === index ? { ...d, type } : d));
  }

  async function removeDoc(index: number) {
    const doc = docs[index];
    if (doc.id) {
      await fetch(`/api/documents/${doc.id}`, { method: 'DELETE' });
    }
    setDocs(prev => prev.filter((_, i) => i !== index));
  }

  function handleDragStart(i: number) {
    setDragIndex(i);
  }

  function handleDragOver(e: React.DragEvent, i: number) {
    e.preventDefault();
    setDragOverIndex(i);
  }

  function handleDrop(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }
    const reordered = [...docs];
    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(targetIndex, 0, moved);
    setDocs(reordered);
    setDragIndex(null);
    setDragOverIndex(null);
  }

  function handleDragEnd() {
    setDragIndex(null);
    setDragOverIndex(null);
  }

  async function handleCheckout() {
    if (!applicationId || docs.length === 0) return;
    setSubmitting(true);

    for (let i = 0; i < docs.length; i++) {
      if (docs[i].id) {
        await supabase.from('documents').update({ redoslijed_ispisa: i }).eq('id', docs[i].id);
      }
    }

    // B2B: spremi klijentske podatke na aplikaciju prije plaćanja
    if (isB2BAgent && applicationId && (clientIme || clientPrezime || clientOib)) {
      await supabase.from('applications').update({
        client_ime: clientIme.trim() || null,
        client_prezime: clientPrezime.trim() || null,
        client_oib: clientOib.trim() || null,
      } as never).eq('id', applicationId);
    }

    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ application_id: applicationId, include_check: includeCheck }),
    });

    if (res.ok) {
      const { url } = await res.json();
      window.location.href = url;
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? 'Greška pri pokretanju plaćanja.');
      setSubmitting(false);
    }
  }

  if (!contest) return (
    <div className="max-w-2xl mx-auto px-4 py-16 text-center text-gray-400">
      <div className="animate-spin text-3xl mb-3">⏳</div>
      <p>Učitavanje natječaja...</p>
    </div>
  );

  if (!contest.aktivan || !primaPrijave(contest.rok_prijave)) return (
    <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
      <h1 className="text-xl font-bold text-gray-900">{contest.naslov}</h1>
      <p className="text-gray-600">{ROK_ZATVOREN}</p>
      <button onClick={() => router.push('/contests')} className="text-sm font-semibold text-blue-600 hover:text-blue-700">
        Pogledaj otvorene natječaje
      </button>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{contest.naslov}</h1>
        <p className="text-gray-500 text-sm mt-0.5">{contest.institucija} — {contest.adresa_primatelja}</p>
      </div>

      {hasPaidApplication && !duplicateConfirmed && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex-1">
            <p className="font-semibold text-amber-900 text-sm">Već ste se prijavili na ovaj natječaj</p>
            <p className="text-amber-700 text-sm mt-0.5">Jeste li sigurni da se želite prijaviti ponovo?</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setDuplicateConfirmed(true)}
              className="text-sm font-semibold bg-amber-600 text-white px-4 py-2 rounded-lg hover:bg-amber-700 transition-colors"
            >
              Da, prijavi se ponovo
            </button>
            <button
              onClick={() => router.push('/applications')}
              className="text-sm font-semibold border border-amber-300 text-amber-700 px-4 py-2 rounded-lg hover:bg-amber-100 transition-colors"
            >
              Moje prijave
            </button>
          </div>
        </div>
      )}

      {/* Potrebna dokumentacija */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
        <h2 className="font-semibold text-amber-900 flex items-center gap-2">
          📋 Potrebna dokumentacija
        </h2>
        {liveDokumenti ? (
          <ul className="text-sm text-amber-800 space-y-1 mt-1 ml-1">
            {liveDokumenti
              .split(/[,\n;•\-–]/)
              .map(s => s.trim())
              .filter(s => s.length > 3)
              .map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5"></span>
                  <span>{item}</span>
                </li>
              ))
            }
          </ul>
        ) : (
          <p className="text-sm text-amber-800">
            Provjerite originalni oglas za popis potrebnih dokumenata.
          </p>
        )}
        {isSafeUrl(contest.izvor_link) && (
          <a
            href={contest.izvor_link!}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 underline hover:text-amber-900 mt-1"
          >
            Pogledaj cijeli oglas ↗
          </a>
        )}
      </div>

      {/* Dvije kolone na desktopu */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Lijevo: Upload dokumenti */}
        <div className={`lg:col-span-2 space-y-4 ${hasPaidApplication && !duplicateConfirmed ? 'pointer-events-none opacity-40 select-none' : ''}`}>
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800 space-y-1.5">
            <p><strong>Kako funkcionira:</strong> Uploadajte sve potrebne dokumente, odredite redoslijed ispisa i pokrenite plaćanje. Mi ćemo ispisati i poslati vašu prijavu preporučenom poštom.</p>
            <p className="text-blue-700">
              <strong>Preporučujemo PDF format</strong> — dokumenti zadržavaju originalni izgled i formatiranje.
              Word (.docx) dokumenti se konvertiraju u obični tekst; boldovi, tablice i posebni znakovi <strong>neće biti vidljivi</strong> na ispisu. Izvezite Word u PDF prije uploada.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold text-gray-800">Dokumenti za prijavu</h2>
              <label className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors shrink-0">
                + Dodaj dokument
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleFileAdd}
                  className="hidden"
                />
              </label>
            </div>

            {docs.length === 0 && (
              <label className="cursor-pointer block text-gray-400 text-sm text-center py-10 border-2 border-dashed border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-colors">
                <span className="block text-3xl mb-2">📄</span>
                Dodirnite za odabir PDF ili Word dokumenta
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleFileAdd}
                  className="hidden"
                />
              </label>
            )}

            {docs.length > 1 && (
              <p className="text-xs text-gray-400 text-center hidden sm:block">
                Povucite dokumenta za promjenu redoslijeda ispisa
              </p>
            )}

            {docs.map((doc, i) => (
              <div key={doc.id ?? i}>
              <div
                draggable={!doc.uploading}
                onDragStart={() => handleDragStart(i)}
                onDragOver={e => handleDragOver(e, i)}
                onDrop={() => handleDrop(i)}
                onDragEnd={handleDragEnd}
                className={`bg-white border rounded-lg px-3 py-3 transition-all ${
                  dragIndex === i ? 'opacity-40 scale-95' : ''
                } ${
                  dragOverIndex === i && dragIndex !== i
                    ? 'border-blue-400 bg-blue-50 shadow-sm'
                    : 'border-gray-200'
                }`}
              >
                {/* Top row: handle + number + filename + desktop-only controls */}
                <div className="flex items-center gap-2">
                  {/* Drag handle — desktop only (touch DnD isn't supported) */}
                  <span
                    className={`hidden sm:inline text-gray-300 cursor-grab active:cursor-grabbing shrink-0 select-none ${doc.uploading ? 'opacity-0 pointer-events-none' : ''}`}
                    title="Povucite za promjenu redoslijeda"
                  >
                    ⠿
                  </span>
                  <span className="text-gray-400 text-sm w-5 shrink-0 text-right">{i + 1}.</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{doc.file.name}</p>
                    <p className="text-xs text-gray-400">
                      {(doc.file.size / 1024).toFixed(0)} KB
                      {doc.pages > 0 && ` · ${doc.pages} ${doc.pages === 1 ? 'stranica' : 'stranice'}`}
                    </p>
                  </div>
                  {/* Select — desktop only, moved below for mobile */}
                  <select
                    value={doc.type}
                    onChange={e => updateDocType(i, e.target.value as DocumentType)}
                    className="hidden sm:block text-xs border rounded px-2 py-1 shrink-0"
                    onClick={e => e.stopPropagation()}
                  >
                    {Object.entries(DOC_TYPE_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                  {doc.uploading ? (
                    <span className="text-xs text-blue-600 shrink-0 flex items-center gap-1">
                      <span className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin inline-block" />
                      Upload...
                    </span>
                  ) : (
                    <button
                      onClick={() => removeDoc(i)}
                      className="text-red-400 hover:text-red-600 text-lg leading-none shrink-0 px-1"
                      title="Ukloni dokument"
                    >
                      ✕
                    </button>
                  )}
                </div>
                {/* Mobile: type select on second row */}
                {!doc.uploading && (
                  <div className="sm:hidden mt-2 pl-7">
                    <select
                      value={doc.type}
                      onChange={e => updateDocType(i, e.target.value as DocumentType)}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white"
                    >
                      {Object.entries(DOC_TYPE_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>{l}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              {!doc.uploading && doc.isDocx && (
                <div className="ml-8 mt-1 flex items-start gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <span className="shrink-0">⚠️</span>
                  <span>
                    Word (.docx) dokumenti konvertiraju se u plain text — formatiranje, boldovi i tablice
                    neće biti vidljivi na ispisu. Preporučujemo izvoz u PDF iz Worda prije uploada.
                  </span>
                </div>
              )}
              </div>
            ))}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3">{error}</div>
          )}

          {isB2BAgent && (
            <div className="bg-violet-50 border border-violet-200 rounded-xl p-4 space-y-3">
              <p className="text-sm font-semibold text-violet-900">Podaci klijenta (B2B)</p>
              <p className="text-xs text-violet-700">Ovi podaci idu na naslovnicu umjesto vaših. Ostavite prazno za vlastite podatke.</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Ime klijenta"
                  value={clientIme}
                  onChange={e => setClientIme(e.target.value)}
                  className="border border-violet-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
                <input
                  type="text"
                  placeholder="Prezime klijenta"
                  value={clientPrezime}
                  onChange={e => setClientPrezime(e.target.value)}
                  className="border border-violet-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>
              <input
                type="text"
                placeholder="OIB klijenta (11 znamenki)"
                value={clientOib}
                onChange={e => setClientOib(e.target.value.replace(/\D/g, '').slice(0, 11))}
                maxLength={11}
                className="w-full border border-violet-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>
          )}
        </div>

        {/* Desno: Kalkulator cijene */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm lg:sticky lg:top-20 space-y-4">
            <h2 className="font-semibold text-slate-800">Procijenjeni trošak</h2>

            {docs.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-3xl font-extrabold text-slate-300">0,00 €</p>
                <p className="text-xs text-slate-400 mt-1">Dodajte dokumente za procjenu</p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Poštarina (preporučeno)</span>
                  <span>{calculatePostage(totalPages).toFixed(2)} €</span>
                </div>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Omotnica + rukovanje</span>
                  <span>{(ENVELOPE + HANDLING).toFixed(2)} €</span>
                </div>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Ispis ({totalPages} {totalPages === 1 ? 'str.' : 'str.'})</span>
                  <span>{(totalPages * COST_PER_PAGE).toFixed(2)} €</span>
                </div>
                {includeCheck && (
                  <div className="flex justify-between text-sm text-violet-700">
                    <span>AI provjera kompletnosti</span>
                    <span>+{COMPLETENESS_CHECK_PRICE.toFixed(2)} €</span>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-slate-900 text-base">
                  <span>Ukupno</span>
                  <span className="text-blue-600">{totalCost.toFixed(2)} €</span>
                </div>
              </div>
            )}

            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={includeCheck}
                onChange={e => setIncludeCheck(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
              />
              <span className="text-sm text-slate-700 group-hover:text-slate-900 leading-snug">
                <strong>Provjera kompletnosti +{COMPLETENESS_CHECK_PRICE} €</strong>
                <span className="block text-xs text-slate-400 mt-0.5">AI provjerava je li vaša prijava potpuna prema uvjetima natječaja</span>
              </span>
            </label>

            <p className="text-xs text-slate-400 leading-relaxed">
              Cijena se izračunava prema broju stranica dokumenata.
            </p>

            <button
              onClick={handleCheckout}
              disabled={docs.length === 0 || submitting || docs.some(d => d.uploading)}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm flex items-center justify-center gap-2"
            >
              {submitting && (
                <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              )}
              {submitting
                ? 'Pripremam dokumente...'
                : docs.length === 0
                  ? 'Plati i pošalji prijavu'
                  : `Plati ${totalCost.toFixed(2)} € i pošalji prijavu`
              }
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
