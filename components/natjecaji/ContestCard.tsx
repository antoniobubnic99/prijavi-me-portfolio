import Link from 'next/link';
import { extractCityForContest } from '@/lib/hr-locations';
import { rokIstekao } from '@/lib/deadline';
import type { LandingContest } from '@/lib/natjecaji';

/** Server-rendana kartica natječaja za SEO landing stranice (bez client JS-a). */
export function ContestCard({ contest }: { contest: LandingContest }) {
  const grad = extractCityForContest(contest.lokacija, contest.adresa_primatelja, contest.institucija);
  const isExpired = rokIstekao(contest.rok_prijave);
  const rokLabel = contest.rok_prijave
    ? new Date(contest.rok_prijave).toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : null;

  return (
    <div
      className={`bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200 ${
        isExpired ? 'opacity-60' : ''
      }`}
    >
      <div className="p-4 sm:p-5 flex gap-4">
        <div className="flex-1 min-w-0 space-y-1.5">
          {contest.institucija && (
            <p className="text-xs text-slate-500 font-medium truncate">{contest.institucija}</p>
          )}
          <Link href={`/contests/${contest.id}`} className="group block">
            <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug text-base line-clamp-2">
              {contest.radno_mjesto ?? contest.naslov}
            </h3>
          </Link>
          {grad && <p className="text-xs text-slate-400">{grad}</p>}
        </div>

        <div className="shrink-0 flex flex-col items-end gap-2 min-w-[84px]">
          <span
            className={`text-xs font-bold px-2 py-0.5 rounded ${
              contest.izvor === 'HZZ' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {contest.izvor ?? 'NN'}
          </span>
          {rokLabel && (
            <div className="text-right">
              <p className="text-[10px] text-slate-400 uppercase tracking-wide">Rok</p>
              <p className="text-xs font-semibold text-slate-600">{rokLabel}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
