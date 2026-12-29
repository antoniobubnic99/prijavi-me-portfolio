import { timingSafeEqual } from 'crypto';

const MIN_SECRET_LENGTH = 32;

/** INVITE_SECRET bez zadane vrijednosti: s poznatom tajnom svatko može potpisati pozivnicu. */
export function getInviteSecret(): string {
  const secret = process.env.INVITE_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`INVITE_SECRET nije postavljen ili je prekratak (min ${MIN_SECRET_LENGTH} znaka)`);
  }
  return secret;
}

/** Bez postavljenog CRON_SECRET-a odbija sve, umjesto da prihvati "Bearer undefined". */
export function isCronAuthorized(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authHeader) return false;
  const actual = Buffer.from(authHeader);
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
