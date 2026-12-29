const SAFE_PATH = /^\/[a-zA-Z0-9\-_/?=&%#.]*$/;

export function getSafeRedirect(raw: string | null, fallback = '/contests'): string {
  if (!raw) return fallback;
  if (raw.startsWith('//') || raw.includes('://')) return fallback;
  if (!raw.startsWith('/')) return fallback;
  if (!SAFE_PATH.test(raw)) return fallback;
  if (raw.length > 200) return fallback;
  return raw;
}
