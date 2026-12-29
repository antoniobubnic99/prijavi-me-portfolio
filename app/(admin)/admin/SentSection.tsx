'use client';

import { useState } from 'react';

interface SentApp {
  id: string;
  status_slanja: string;
  sent_at: string | null;
  paid_at: string | null;
  userName: string;
  contestName: string;
  institucija: string;
  trackingCode?: string | null;
  adresaPosiljatelja?: string | null;
  adresaPrimatelja?: string | null;
}

const BADGE: Record<string, string> = {
  poslano: 'bg-blue-100 text-blue-800',
  uruceno: 'bg-green-100 text-green-800',
};

const PAGE = 25;

function SentRow({ app }: { app: SentApp }) {
  const [expanded, setExpanded] = useState(false);
  const isPoslano = app.status_slanja === 'poslano';

  return (
    <div className="bg-white border rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        className="w-full px-5 py-3 flex items-center gap-4 flex-wrap text-left hover:bg-slate-50 transition-colors"
      >
        <span className={`shrink-0 text-xs px-2.5 py-1 rounded-full font-medium ${BADGE[app.status_slanja] ?? 'bg-gray-100 text-gray-700'}`}>
          {app.status_slanja === 'poslano' ? 'Poslano' : 'Uručeno'}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 truncate">{app.contestName}</p>
          <p className="text-xs text-gray-400">{app.institucija} · {app.userName}</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {app.trackingCode && (
            <span className="text-xs font-mono text-gray-500 hidden sm:inline">{app.trackingCode}</span>
          )}
          {app.sent_at && (
            <span className="text-xs text-gray-400">
              {new Date(app.sent_at).toLocaleDateString('hr-HR')}
            </span>
          )}
          <span className="text-gray-300 text-xs">{expanded ? '▴' : '▾'}</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-5 py-4 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Pošiljatelj</p>
            <p className="text-slate-800">{app.userName}</p>
            {app.adresaPosiljatelja && (
              <p className="text-slate-500 text-xs mt-0.5">{app.adresaPosiljatelja}</p>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Primatelj</p>
            <p className="text-slate-800">{app.institucija}</p>
            {app.adresaPrimatelja && (
              <p className="text-slate-500 text-xs mt-0.5">{app.adresaPrimatelja}</p>
            )}
          </div>
          {app.trackingCode && (
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Tracking kod (HP pošta)</p>
              <p className="font-mono text-slate-800 text-sm">{app.trackingCode}</p>
            </div>
          )}
          <div className="sm:col-span-2 flex gap-6 text-xs text-slate-500">
            {app.paid_at && (
              <span>Plaćeno: <strong>{new Date(app.paid_at).toLocaleDateString('hr-HR')}</strong></span>
            )}
            {app.sent_at && (
              <span>Poslano: <strong>{new Date(app.sent_at).toLocaleDateString('hr-HR')}</strong></span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SentSection({
  apps: initialApps,
  hasMore: initialHasMore,
}: {
  apps: SentApp[];
  hasMore: boolean;
}) {
  const [apps, setApps] = useState<SentApp[]>(initialApps);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  async function loadMore() {
    setLoading(true);
    const res = await fetch(
      `/api/admin/applications?status_placanja=paid&limit=${PAGE + 1}&offset=${apps.length}`,
    );
    if (!res.ok) { setLoading(false); return; }

    const data = await res.json();
    const mapped = data.slice(0, PAGE).map((a: Record<string, unknown>) => {
      const u = a.users as Record<string, string> | null;
      const c = a.contests as Record<string, string> | null;
      return {
        id: a.id as string,
        status_slanja: a.status_slanja as string,
        sent_at: a.sent_at as string | null,
        paid_at: a.paid_at as string | null,
        userName: `${u?.ime ?? ''} ${u?.prezime ?? ''}`.trim(),
        contestName: c?.naslov ?? '',
        institucija: c?.institucija ?? '',
        trackingCode: (a.tracking_code as string | null) ?? null,
        adresaPosiljatelja: u?.adresa_posiljatelja ?? null,
        adresaPrimatelja: c?.adresa_primatelja ?? null,
      };
    });

    setApps(prev => [...prev, ...mapped]);
    setHasMore(data.length > PAGE);
    setLoading(false);
  }

  const filtered = apps.filter(app => {
    const sentDate = app.sent_at ? app.sent_at.split('T')[0] : app.paid_at?.split('T')[0] ?? '';
    if (dateFrom && sentDate < dateFrom) return false;
    if (dateTo && sentDate > dateTo) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${app.contestName} ${app.institucija} ${app.userName} ${app.trackingCode ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-400 inline-block"></span>
          Poslano ({filtered.length}{hasMore ? '+' : ''})
        </h2>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <input
          type="text"
          placeholder="Pretraži (natječaj, osoba, tracking)..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-48 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <label className="text-gray-500 shrink-0">Od:</label>
        <input
          type="date"
          value={dateFrom}
          onChange={e => setDateFrom(e.target.value)}
          className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <label className="text-gray-500 shrink-0">Do:</label>
        <input
          type="date"
          value={dateTo}
          onChange={e => setDateTo(e.target.value)}
          className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {(dateFrom || dateTo || search) && (
          <button
            onClick={() => { setDateFrom(''); setDateTo(''); setSearch(''); }}
            className="text-xs text-gray-400 hover:text-gray-700"
          >
            Očisti
          </button>
        )}
      </div>

      {filtered.length === 0 && (
        <p className="text-gray-400 text-sm">Nema poslanih prijava za odabrani filter.</p>
      )}

      <div className="space-y-2">
        {filtered.map(app => <SentRow key={app.id} app={app} />)}
      </div>

      {hasMore && (
        <div className="text-center pt-2">
          <button
            onClick={loadMore}
            disabled={loading}
            className="text-sm text-blue-600 hover:underline disabled:opacity-50"
          >
            {loading ? 'Učitavam...' : 'Učitaj starije prijave →'}
          </button>
        </div>
      )}
    </section>
  );
}
