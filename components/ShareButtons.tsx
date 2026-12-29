'use client';

import { useState } from 'react';

/**
 * Gumbi za dijeljenje natječaja (Facebook, kopiranje linka, native share sheet
 * koji na mobitelu pokriva Instagram/WhatsApp/…). Preview koristi per-natječaj OG sliku.
 */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);

  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard nedostupan (npr. nesiguran kontekst) — tiho ignoriraj */
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        /* korisnik otkazao dijeljenje */
      }
    } else {
      handleCopy();
    }
  }

  const btn =
    'inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-400 font-medium">Podijeli:</span>

      <a href={fbUrl} target="_blank" rel="noopener noreferrer" className={btn} aria-label="Podijeli na Facebooku">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
        Facebook
      </a>

      <button type="button" onClick={handleCopy} className={btn} aria-label="Kopiraj link">
        {copied ? '✓ Kopirano' : '🔗 Kopiraj link'}
      </button>

      <button type="button" onClick={handleNativeShare} className={`${btn} sm:hidden`} aria-label="Podijeli">
        📤 Podijeli
      </button>
    </div>
  );
}
