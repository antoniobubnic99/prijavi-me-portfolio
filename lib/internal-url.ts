import { after } from 'next/server';

// Interni pozivi moraju ići na javnu domenu: Vercel Cron poziva deployment URL (*.vercel.app),
// a njega Deployment Protection odbija kad ga pozove naš kod.
export function internalUrl(path: string, requestUrl: string): string {
  return new URL(path, process.env.NEXT_PUBLIC_APP_URL || requestUrl).toString();
}

// Okine idući segment kao NOVU serverless invokaciju (svaka ima svoj vremenski budžet).
// Čekamo samo da zahtjev bude zaprimljen; istek 8 s je očekivan jer dijete radi dalje samo.
export function chainPost(path: string, requestUrl: string, body: unknown): void {
  after(async () => {
    try {
      const res = await fetch(internalUrl(path, requestUrl), {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.CRON_SECRET}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) console.error(`[chain] ${path}: HTTP ${res.status}`);
    } catch (e) {
      if (e instanceof Error && e.name === 'TimeoutError') return;
      console.error(`[chain] ${path}:`, e);
    }
  });
}
