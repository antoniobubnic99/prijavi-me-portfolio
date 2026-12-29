/** JSON za <script type="application/ld+json">. Tekst oglasa dolazi izvana i ne smije zatvoriti script oznaku. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
