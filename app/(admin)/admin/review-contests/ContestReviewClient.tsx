'use client';

import { useState } from 'react';

const VRSTA_OPTIONS = ['', 'Određeno', 'Neodređeno', 'Stručno osposobljavanje'];

interface ContestRow {
  id: string;
  naslov: string;
  institucija: string;
  adresa_primatelja: string;
  lokacija: string | null;
  vrsta_ugovora: string | null;
  parsedLokacija: string | null;
  parsedVrsta: string | null;
}

function Row({ contest: initial }: { contest: ContestRow }) {
  const [lokacija, setLokacija] = useState(initial.lokacija ?? '');
  const [vrstaUgovora, setVrstaUgovora] = useState(initial.vrsta_ugovora ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    const res = await fetch('/api/admin/contest-fields', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contest_id: initial.id,
        lokacija: lokacija.trim() || null,
        vrsta_ugovora: vrstaUgovora || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setDirty(false);
      setTimeout(() => setSaved(false), 2500);
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? 'Greška pri spremanju');
    }
  }

  const hasAutoparse = initial.parsedLokacija || initial.parsedVrsta;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
      {/* Contest header */}
      <div>
        <a
          href={`/contests/${initial.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-blue-700 hover:underline text-sm leading-snug line-clamp-1 block"
        >
          {initial.naslov} ↗
        </a>
        <p className="text-xs text-slate-400 mt-0.5">{initial.institucija}</p>
        <p className="text-xs text-slate-400 font-mono mt-0.5">{initial.adresa_primatelja}</p>
      </div>

      {/* Auto-parsed suggestions */}
      {hasAutoparse && (!initial.lokacija || !initial.vrsta_ugovora) && (
        <div className="flex flex-wrap gap-2 text-xs">
          {initial.parsedLokacija && !initial.lokacija && (
            <button
              type="button"
              onClick={() => { setLokacija(initial.parsedLokacija!); setDirty(true); }}
              className="bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-1 rounded-lg hover:bg-amber-100 transition-colors"
              title="Klikni da prihvatiš auto-parsirano"
            >
              📍 Auto: {initial.parsedLokacija}
            </button>
          )}
          {initial.parsedVrsta && !initial.vrsta_ugovora && (
            <button
              type="button"
              onClick={() => { setVrstaUgovora(initial.parsedVrsta!); setDirty(true); }}
              className="bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-1 rounded-lg hover:bg-amber-100 transition-colors"
              title="Klikni da prihvatiš auto-parsirano"
            >
              📄 Auto: {initial.parsedVrsta}
            </button>
          )}
        </div>
      )}

      {/* Editable fields */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-36">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wide block mb-1">Grad</label>
          <input
            type="text"
            value={lokacija}
            onChange={e => { setLokacija(e.target.value); setDirty(true); }}
            placeholder="npr. Zagreb"
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex-1 min-w-44">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wide block mb-1">Vrsta ugovora</label>
          <select
            value={vrstaUgovora}
            onChange={e => { setVrstaUgovora(e.target.value); setDirty(true); }}
            className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {VRSTA_OPTIONS.map(opt => (
              <option key={opt} value={opt}>{opt || '— nije navedeno —'}</option>
            ))}
          </select>
        </div>
        <button
          onClick={save}
          disabled={saving || !dirty}
          className="shrink-0 text-sm font-semibold px-4 py-1.5 rounded-lg transition-colors border disabled:opacity-40 disabled:cursor-not-allowed bg-blue-600 text-white border-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200"
        >
          {saving ? 'Sprema...' : saved ? '✓ Spremljeno' : 'Spremi'}
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default function ContestReviewClient({ contests }: { contests: ContestRow[] }) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'missing'>('missing');

  const filtered = contests.filter(c => {
    if (filterMode === 'missing' && c.lokacija && c.vrsta_ugovora) return false;
    if (search) {
      const q = search.toLowerCase();
      return `${c.naslov} ${c.institucija} ${c.adresa_primatelja}`.toLowerCase().includes(q);
    }
    return true;
  });

  const missingCount = contests.filter(c => !c.lokacija || !c.vrsta_ugovora).length;

  return (
    <div className="space-y-4">
      {/* Stats bar */}
      <div className="flex flex-wrap gap-4 text-sm text-slate-500">
        <span>Ukupno natječaja: <strong>{contests.length}</strong></span>
        <span>Bez podataka: <strong className={missingCount > 0 ? 'text-amber-600' : 'text-green-600'}>{missingCount}</strong></span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Pretraži natječaje..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-48 text-sm border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex rounded-xl border border-slate-200 overflow-hidden text-sm">
          <button
            type="button"
            onClick={() => setFilterMode('missing')}
            className={`px-4 py-2 font-medium transition-colors ${filterMode === 'missing' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
          >
            Bez podataka ({missingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-4 py-2 font-medium transition-colors border-l border-slate-200 ${filterMode === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
          >
            Svi ({contests.length})
          </button>
        </div>
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12 text-slate-400">
          <p className="text-2xl mb-2">✅</p>
          <p className="font-medium">Svi natječaji imaju grad i vrstu ugovora.</p>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map(c => <Row key={c.id} contest={c} />)}
      </div>
    </div>
  );
}
