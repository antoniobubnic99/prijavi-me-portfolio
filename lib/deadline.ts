/** Današnji datum u Hrvatskoj (YYYY-MM-DD), isti oblik kao `contests.rok_prijave`. */
function danas(now: Date): string {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Zagreb' });
}

/** Cijeli dana do roka: 0 na zadnji dan, negativno nakon isteka, null kad rok nije poznat. */
export function danaDoRoka(rok: string | null, now = new Date()): number | null {
  if (!rok) return null;
  return Math.round((Date.parse(rok.slice(0, 10)) - Date.parse(danas(now))) / 86400000);
}

export function rokIstekao(rok: string | null, now = new Date()): boolean {
  const dana = danaDoRoka(rok, now);
  return dana !== null && dana < 0;
}

/**
 * Smije li se natječaj platiti. Zadnjeg dana roka više ne: PDF se slaže tek idućeg jutra,
 * pa pošiljka ne bi otišla na vrijeme.
 */
export function primaPrijave(rok: string | null, now = new Date()): boolean {
  const dana = danaDoRoka(rok, now);
  return dana === null || dana > 0;
}

export const ROK_ZATVOREN =
  'Prijava preko nas više nije moguća: rok je danas ili je već prošao, pa pošiljka ne bi otišla na vrijeme.';
