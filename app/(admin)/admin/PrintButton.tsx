'use client';

import { useState } from 'react';

interface PrintButtonProps {
  applicationId: string;
  hasPdf: boolean;
}

export default function PrintButton({ applicationId, hasPdf }: PrintButtonProps) {
  const [state, setState] = useState<'idle' | 'merging' | 'loading' | 'done' | 'error'>('idle');
  const [jobId, setJobId] = useState<number | null>(null);
  const [copies, setCopies] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (state === 'done') {
    return (
      <span className="text-xs text-green-700 bg-green-50 border border-green-200 px-3 py-2 rounded-lg font-medium">
        ✓ Poslano na printer{jobId ? ` (Job #${jobId})` : ''}
      </span>
    );
  }

  async function handlePrint() {
    setState('loading');
    setErrorMsg(null);

    if (!hasPdf) {
      setState('merging');
      const mergeRes = await fetch('/api/admin/retry-merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ application_id: applicationId }),
      });
      if (!mergeRes.ok) {
        const data = await mergeRes.json().catch(() => ({}));
        setErrorMsg(data.error ?? 'Generiranje PDF-a nije uspjelo.');
        setState('error');
        return;
      }
      await new Promise(r => setTimeout(r, 1500));
    }

    setState('loading');
    const res = await fetch('/api/pdf/print', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ application_id: applicationId, copies }),
    });
    if (res.ok) {
      const data = await res.json();
      setJobId(data.print_job_id);
      setState('done');
    } else {
      const data = await res.json().catch(() => ({}));
      setErrorMsg(data.error ?? 'Slanje na printer nije uspjelo.');
      setState('error');
    }
  }

  const busy = state === 'loading' || state === 'merging';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1 border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-700 bg-white">
          <span className="text-xs text-gray-400 mr-1">Kopija:</span>
          <button
            onClick={() => setCopies(c => Math.max(1, c - 1))}
            disabled={copies <= 1 || busy}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 disabled:opacity-30 font-bold"
          >−</button>
          <span className="w-5 text-center font-semibold">{copies}</span>
          <button
            onClick={() => setCopies(c => Math.min(10, c + 1))}
            disabled={copies >= 10 || busy}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-gray-100 disabled:opacity-30 font-bold"
          >+</button>
        </div>

        <button
          onClick={handlePrint}
          disabled={busy}
          className="text-sm font-bold px-5 py-2.5 rounded-lg transition-colors flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
        >
          {state === 'merging' ? (
            <><span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />Generira PDF...</>
          ) : state === 'loading' ? (
            <><span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />Šaljem na printer...</>
          ) : (
            '🖨️ Ispiši dokumente'
          )}
        </button>

        {state === 'error' && (
          <button
            onClick={handlePrint}
            disabled={busy}
            className="text-sm font-semibold px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white transition-colors"
          >
            ↺ Pokušaj ponovo
          </button>
        )}
      </div>

      {state === 'error' && errorMsg && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 max-w-md">
          ⚠ {errorMsg}
        </p>
      )}
    </div>
  );
}
