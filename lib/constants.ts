/**
 * Jedan izvor istine za javni URL aplikacije.
 * Koristi se za canonical/OG host, sitemap, robots i strukturirane podatke.
 * U produkciji postavi NEXT_PUBLIC_APP_URL.
 */
export const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
