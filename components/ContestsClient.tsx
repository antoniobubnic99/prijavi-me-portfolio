'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { HR_POSTAL_MAP } from '@/lib/hr-locations';
import { danaDoRoka, primaPrijave, rokIstekao } from '@/lib/deadline';
import type { Contest } from '@/types/database';

const PAGE_SIZE_KEY = 'contests_page_size';

const DEFAULT_PAGE_SIZE = 50;

function getSavedPageSize(): number {
  if (typeof window === 'undefined') return DEFAULT_PAGE_SIZE;
  const raw = localStorage.getItem(PAGE_SIZE_KEY);
  if (!raw) return DEFAULT_PAGE_SIZE;
  if (raw === 'Infinity') return Infinity;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_PAGE_SIZE;
}

// ── Login Required Modal ──────────────────────────────────────────────────────
function LoginModal({ onClose, redirectTo }: { onClose: () => void; redirectTo: string }) {
  const params = redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : '';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 space-y-5" onClick={e => e.stopPropagation()}>
        <div className="text-center space-y-2">
          <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto text-2xl">🔒</div>
          <h2 className="text-xl font-bold text-gray-900">Prijava je potrebna</h2>
          <p className="text-gray-500 text-sm leading-relaxed">
            Za prijavu na natječaj potrebno je imati račun.<br />
            Registracija je besplatna i traje manje od minute.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <Link href={`/login${params}`} className="flex items-center justify-center border-2 border-blue-600 text-blue-600 font-semibold px-4 py-3 rounded-xl hover:bg-blue-50 transition-colors text-sm">
            Prijavi se
          </Link>
          <Link href={`/register${params}`} className="flex items-center justify-center bg-blue-600 text-white font-semibold px-4 py-3 rounded-xl hover:bg-blue-700 transition-colors text-sm">
            Registriraj se
          </Link>
        </div>
        <button onClick={onClose} className="w-full text-center text-xs text-gray-400 hover:text-gray-600 transition-colors pt-1">
          Zatvori
        </button>
      </div>
    </div>
  );
}

// ── Multi-check dropdown filter ───────────────────────────────────────────────
function MultiCheck({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: string[];
  selected: Set<string>;
  onChange: (v: Set<string>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const visible = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));
  const count = selected.size;

  function toggle(opt: string) {
    const next = new Set(selected);
    if (next.has(opt)) next.delete(opt); else next.add(opt);
    onChange(next);
  }

  return (
    <div ref={ref} className="flex flex-col gap-1 relative">
      <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</label>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        <span className="text-slate-700 truncate">
          {count > 0 ? `${count} odabrano` : 'Sve'}
        </span>
        <span className="text-slate-400 shrink-0">{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl">
          <div className="p-2 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
            <input
              type="text"
              placeholder="Pretraži..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full text-xs border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
              autoFocus
            />
          </div>
          <div className="max-h-52 overflow-y-auto p-1">
            {/* Sve opcija */}
            <label className="flex items-center gap-2.5 px-2.5 py-2 hover:bg-slate-50 rounded-lg cursor-pointer border-b border-slate-100 mb-1">
              <input
                type="checkbox"
                checked={count === 0}
                onChange={() => onChange(new Set())}
                className="h-3.5 w-3.5 accent-blue-600 shrink-0"
              />
              <span className="text-sm font-semibold text-slate-700">Sve</span>
            </label>
            {visible.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-3">Nema rezultata</p>
            )}
            {visible.map(opt => (
              <label key={opt} className="flex items-center gap-2.5 px-2.5 py-2 hover:bg-slate-50 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.has(opt)}
                  onChange={() => toggle(opt)}
                  className="h-3.5 w-3.5 accent-blue-600 shrink-0"
                />
                <span className="text-sm text-slate-700 truncate">{opt}</span>
              </label>
            ))}
          </div>
          {count > 0 && (
            <div className="p-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onChange(new Set())}
                className="w-full text-xs text-blue-600 hover:underline font-medium py-1"
              >
                Poništi odabir ({count})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Poznati gradovi iz HR_POSTAL_MAP (deduplicirani, sortirani po duljini) ────
const KNOWN_CITIES = Array.from(new Set(Object.values(HR_POSTAL_MAP)))
  .sort((a, b) => b.length - a.length);

// Vraća prvi poznati HR grad pronađen u tekstu, null ako nije nađen
function findCityInText(text: string): string | null {
  const lower = text.toLowerCase();
  for (const city of KNOWN_CITIES) {
    if (lower.includes(city.toLowerCase())) return city;
  }
  return null;
}

// Vraća true ako tekst izgleda kao ulična adresa (ima kućni broj ili ključnu riječ)
function isStreetAddress(text: string): boolean {
  return /\b\d+[a-zA-Z/]*\b/.test(text) ||
    /\b(ulica|cesta|trg|avenija|put|šetalište|obala|aleja|bb|b\.b\.)\b/i.test(text);
}

// ── Izvuci grad iz natječaja ──────────────────────────────────────────────────
function izvuciGrad(contest: Contest): string | null {
  // 1. ZIP u lokacija polju
  if (contest.lokacija) {
    const zipMatch = contest.lokacija.match(/\b(\d{5})\b/);
    if (zipMatch && HR_POSTAL_MAP[zipMatch[1]]) return HR_POSTAL_MAP[zipMatch[1]];
    // Traži poznati grad u lokacija tekstu (npr. HZZ stavlja instituciju umjesto grada)
    const cityFromLok = findCityInText(contest.lokacija);
    if (cityFromLok) return cityFromLok;
  }

  // 2. ZIP u adresi primatelja
  const zipMatch = contest.adresa_primatelja.match(/\b(\d{5})\b/);
  if (zipMatch && HR_POSTAL_MAP[zipMatch[1]]) return HR_POSTAL_MAP[zipMatch[1]];

  // 3. Poznati grad u adresi (samo ako nije ulična adresa)
  if (!isStreetAddress(contest.adresa_primatelja)) {
    const cityFromAddr = findCityInText(contest.adresa_primatelja);
    if (cityFromAddr) return cityFromAddr;
  }

  // 4. Poznati grad u nazivu institucije
  const cityFromInst = findCityInText(contest.institucija);
  if (cityFromInst) return cityFromInst;

  return null;
}

// ── Contest Card ──────────────────────────────────────────────────────────────
function ContestCard({
  contest,
  isLoggedIn,
  onApplyClick,
}: {
  contest: Contest;
  isLoggedIn: boolean;
  onApplyClick: () => void;
}) {
  const isExpired = rokIstekao(contest.rok_prijave);
  const daysLeft = danaDoRoka(contest.rok_prijave);

  const grad = izvuciGrad(contest);

  const rokLabel = contest.rok_prijave
    ? new Date(contest.rok_prijave).toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : null;

  const objavljenoLabel = new Date(contest.created_at).toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const rokColor = isExpired
    ? 'text-red-500'
    : daysLeft !== null && daysLeft <= 3
    ? 'text-amber-600'
    : 'text-slate-800';

  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200 ${isExpired ? 'opacity-60' : ''}`}>
      <div className="p-4 sm:p-5 flex gap-4">

        {/* Lijeva strana — glavni sadržaj */}
        <div className="flex-1 min-w-0 space-y-1.5">
          {/* Institucija — sekundarni label */}
          {contest.institucija && (
            <p className="text-xs text-slate-500 font-medium truncate">{contest.institucija}</p>
          )}

          {/* Radno mjesto — naslov (link) */}
          <Link href={`/contests/${contest.id}`} className="group block">
            <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug text-base line-clamp-2">
              {contest.radno_mjesto ?? contest.naslov}
            </h3>
          </Link>

          {/* Lokacija */}
          {grad && (
            <p className="text-xs text-slate-400">{grad}</p>
          )}

          {/* Tagovi */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {contest.vrsta_ugovora && (
              <span className="text-xs border border-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                {contest.vrsta_ugovora}
              </span>
            )}
            {contest.odjel && (
              <span className="text-xs border border-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                {contest.odjel}
              </span>
            )}
          </div>
        </div>

        {/* Desna strana — meta i akcija */}
        <div className="shrink-0 flex flex-col items-end gap-2 min-w-[90px]">
          {/* Izvor badge */}
          <span className={`text-xs font-bold px-2 py-0.5 rounded ${
            contest.izvor === 'HZZ'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-500'
          }`}>
            {contest.izvor ?? 'NN'}
          </span>

          {/* Objavljeno */}
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase tracking-wide">Objavljeno</p>
            <p className="text-xs font-semibold text-slate-700">{objavljenoLabel}</p>
          </div>

          {/* Rok */}
          <div className="text-right">
            <p className="text-[10px] text-slate-400 uppercase tracking-wide">Rok</p>
            {rokLabel ? (
              <p className={`text-xs font-semibold ${rokColor}`}>
                {isExpired ? rokLabel : daysLeft !== null && daysLeft <= 7 ? daysLeft === 0 ? 'danas' : `još ${daysLeft}d` : rokLabel}
              </p>
            ) : (
              <p className="text-xs text-slate-300">—</p>
            )}
          </div>

          {/* NN broj */}
          {contest.nn_broj && (
            <p className="text-[10px] text-slate-400">{contest.nn_broj}</p>
          )}

          {/* Gumb */}
          <div className="mt-auto pt-1">
            {!primaPrijave(contest.rok_prijave) ? (
              <Link href={`/contests/${contest.id}`} className="text-xs text-slate-400 hover:text-slate-600 transition-colors">
                Detalji →
              </Link>
            ) : isLoggedIn ? (
              <Link
                href={`/contests/${contest.id}/apply`}
                className="text-xs font-bold bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Prijavi se
              </Link>
            ) : (
              <button
                onClick={onApplyClick}
                className="text-xs font-bold bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Prijavi se
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

const VRSTA_OPTIONS = ['Određeno', 'Neodređeno', 'Stručno osposobljavanje'];

// ── Main component ────────────────────────────────────────────────────────────
export default function ContestsClient({
  contests,
  isLoggedIn,
}: {
  contests: Contest[];
  isLoggedIn: boolean;
}) {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('aktivni');
  const [selectedLokacije, setSelectedLokacije] = useState<Set<string>>(new Set());
  const [selectedVrsteUgovora, setSelectedVrsteUgovora] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState('newest');
  const [showModal, setShowModal] = useState(false);
  const [modalRedirect, setModalRedirect] = useState('');
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSizeLoaded, setPageSizeLoaded] = useState(false);

  // Učitaj pageSize iz localStorage nakon hydracije
  useEffect(() => {
    setPageSize(getSavedPageSize());
    setPageSizeLoaded(true);
  }, []);

  // Spremi pageSize u localStorage kad se mijenja
  useEffect(() => {
    if (!pageSizeLoaded) return;
    if (pageSize === Infinity) {
      localStorage.setItem(PAGE_SIZE_KEY, 'Infinity');
    } else {
      localStorage.setItem(PAGE_SIZE_KEY, String(pageSize));
    }
  }, [pageSize, pageSizeLoaded]);

  function getLokacija(contest: Contest): string | null {
    return izvuciGrad(contest);
  }

  const lokacije = useMemo(() =>
    Array.from(new Set(
      contests.map(getLokacija).filter((x): x is string => x !== null)
    )).sort(),
    [contests]
  );

  const vrsteUgovora = useMemo(() => {
    const fromDb = new Set(contests.map(c => c.vrsta_ugovora).filter(Boolean) as string[]);
    return VRSTA_OPTIONS.filter(v => fromDb.has(v));
  }, [contests]);

  const filtered = useMemo(() => {
    return contests.filter(c => {
      const isExpired = rokIstekao(c.rok_prijave);
      if (filterStatus === 'aktivni' && isExpired) return false;
      if (filterStatus === 'istekli' && !isExpired) return false;
      if (selectedLokacije.size > 0) {
        const grad = getLokacija(c);
        if (!grad || !selectedLokacije.has(grad)) return false;
      }
      if (selectedVrsteUgovora.size > 0 && (!c.vrsta_ugovora || !selectedVrsteUgovora.has(c.vrsta_ugovora))) return false;
      if (search) {
        const q = search.toLowerCase();
        const haystack = `${c.naslov} ${c.institucija} ${c.adresa_primatelja} ${c.lokacija ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [contests, search, filterStatus, selectedLokacije, selectedVrsteUgovora]);

  // Reset na prvu stranicu kad se filteri mijenjaju
  useEffect(() => {
    setCurrentPage(0);
  }, [search, filterStatus, selectedLokacije, selectedVrsteUgovora]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'deadline_asc': {
          if (!a.rok_prijave) return 1;
          if (!b.rok_prijave) return -1;
          return new Date(a.rok_prijave).getTime() - new Date(b.rok_prijave).getTime();
        }
        case 'deadline_desc': {
          if (!a.rok_prijave) return 1;
          if (!b.rok_prijave) return -1;
          return new Date(b.rok_prijave).getTime() - new Date(a.rok_prijave).getTime();
        }
        case 'naslov_az':
          return a.naslov.localeCompare(b.naslov, 'hr');
        default: // newest
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });
  }, [filtered, sortBy]);

  const totalPages = Math.ceil(sorted.length / pageSize);
  const paginated = pageSize === Infinity
    ? sorted
    : sorted.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  const activeCount = contests.filter(c => !rokIstekao(c.rok_prijave)).length;
  const hasActiveFilters = search || filterStatus !== 'aktivni' || selectedLokacije.size > 0 || selectedVrsteUgovora.size > 0;

  function resetFilters() {
    setSearch('');
    setFilterStatus('aktivni');
    setSelectedLokacije(new Set());
    setSelectedVrsteUgovora(new Set());
    setCurrentPage(0);
  }

  return (
    <>
      {showModal && <LoginModal onClose={() => setShowModal(false)} redirectTo={modalRedirect} />}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Natječaji</h1>
          <p className="text-slate-500 text-sm mt-0.5">{activeCount} aktivnih natječaja iz Narodnih novina i HZZ-a</p>
        </div>
        {isLoggedIn && (
          <Link href="/applications" className="text-sm text-blue-600 hover:underline font-medium">
            Moje prijave
          </Link>
        )}
      </div>

      {!isLoggedIn && (
        <div className="mb-6 bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl px-5 py-4 flex items-center justify-between gap-4 text-white">
          <p className="text-sm font-medium">🔒 Za prijavu na natječaj potreban je račun — besplatno i brzo!</p>
          <div className="flex gap-2 shrink-0">
            <Link href="/login" className="text-xs font-semibold bg-white/20 border border-white/30 px-3 py-2 rounded-lg hover:bg-white/30 transition-colors">Prijava</Link>
            <Link href="/register" className="text-xs font-semibold bg-white text-blue-700 px-3 py-2 rounded-lg hover:bg-blue-50 transition-colors">Registracija</Link>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-4 shadow-sm space-y-4">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
          <input
            type="text"
            placeholder="Pretraži po instituciji, natječaju ili lokaciji..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {/* Status */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</label>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="text-sm border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700"
            >
              <option value="aktivni">Aktivni</option>
              <option value="istekli">Istekli</option>
              <option value="svi">Svi</option>
            </select>
          </div>

          {/* Vrsta ugovora */}
          {vrsteUgovora.length > 0 && (
            <MultiCheck
              label="Vrsta ugovora"
              options={vrsteUgovora}
              selected={selectedVrsteUgovora}
              onChange={setSelectedVrsteUgovora}
            />
          )}

          {/* Grad */}
          <MultiCheck
            label="Grad"
            options={lokacije}
            selected={selectedLokacije}
            onChange={setSelectedLokacije}
          />
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">{sorted.length} rezultata</span>
            <button onClick={resetFilters} className="text-blue-600 hover:underline font-medium">
              Poništi filtere
            </button>
          </div>
        )}
      </div>

      {/* Sortiraj po */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 mb-4 shadow-sm flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-slate-700">
          {sorted.length} {sorted.length === 1 ? 'natječaj' : 'natječaja'}
        </p>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500 font-medium whitespace-nowrap">Sortiraj po:</label>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-700"
          >
            <option value="newest">Najnoviji</option>
            <option value="deadline_asc">Rok (najbliži prvo)</option>
            <option value="deadline_desc">Rok (najdalji prvo)</option>
            <option value="naslov_az">Naziv (A–Ž)</option>
          </select>
        </div>
      </div>

      {/* Results */}
      <div className="space-y-3">
        {sorted.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <div className="text-4xl mb-3">🔎</div>
            <p className="font-medium">Nema rezultata za odabrane filtere</p>
            <button onClick={resetFilters} className="mt-3 text-sm text-blue-600 hover:underline">
              Poništi filtere
            </button>
          </div>
        ) : (
          paginated.map(c => (
            <ContestCard
              key={c.id}
              contest={c}
              isLoggedIn={isLoggedIn}
              onApplyClick={() => { setModalRedirect(`/contests/${c.id}/apply`); setShowModal(true); }}
            />
          ))
        )}
      </div>

      {/* Pagination */}
      <div className="mt-6 space-y-3">
        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
              disabled={currentPage === 0}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              ← Prethodni
            </button>

            <span className="text-xs text-slate-400">
              stranica {currentPage + 1} od {totalPages}
              <span className="ml-1 text-slate-300">({sorted.length} natječaja)</span>
            </span>

            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={currentPage >= totalPages - 1}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              Sljedeći →
            </button>
          </div>
        )}

        {/* Natječaja po stranici */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <span>Prikaži po stranici:</span>
          <select
            value={pageSize === Infinity ? 'sve' : pageSize}
            onChange={e => {
              const v = e.target.value;
              setPageSize(v === 'sve' ? Infinity : Number(v));
              setCurrentPage(0);
            }}
            className="border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-600 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value="sve">Sve</option>
          </select>
        </div>
      </div>
    </>
  );
}
