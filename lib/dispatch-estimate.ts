const TZ = 'Europe/Zagreb';
const CUTOFF_HOUR = 14;

function crHour(d: Date): number {
  return parseInt(d.toLocaleString('hr-HR', { hour: '2-digit', hour12: false, timeZone: TZ }), 10);
}

function isBusinessDay(d: Date): boolean {
  const day = d.toLocaleString('en-US', { weekday: 'short', timeZone: TZ });
  return day !== 'Sat' && day !== 'Sun';
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function nextBusinessDay(from: Date): Date {
  let d = addDays(from, 1);
  while (!isBusinessDay(d)) d = addDays(d, 1);
  return d;
}

function hrDate(d: Date): string {
  return d.toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', timeZone: TZ });
}

export interface DispatchEstimate {
  sameDay: boolean;
  label: string;
  short: string;
}

/**
 * Dispatch rule: payment before 14:00 CET/CEST on a business day → same-day dispatch.
 */
export function getDispatchEstimate(paidAt: Date | string | null): DispatchEstimate {
  const d = paidAt ? new Date(paidAt) : new Date();

  if (isBusinessDay(d) && crHour(d) < CUTOFF_HOUR) {
    return { sameDay: true, label: `Danas (${hrDate(d)})`, short: 'Danas' };
  }

  const next = nextBusinessDay(d);
  const tomorrow = addDays(d, 1);
  const isTomorrow = next.toDateString() === tomorrow.toDateString();

  return {
    sameDay: false,
    label: `Sljedeći radni dan (${hrDate(next)})`,
    short: isTomorrow ? 'Sutra' : hrDate(next),
  };
}
