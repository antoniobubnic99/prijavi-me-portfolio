'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type StatusSlanja = 'u_obradi' | 'poslano' | 'uruceno';

const STATUS_OPTIONS: { value: StatusSlanja; label: string }[] = [
  { value: 'u_obradi', label: 'U obradi' },
  { value: 'poslano', label: 'Poslano' },
  { value: 'uruceno', label: 'Uručeno' },
];

interface UpdateStatusFormProps {
  applicationId: string;
  currentStatus: StatusSlanja;
  currentTrackingCode?: string | null;
}

export default function UpdateStatusForm({
  applicationId,
  currentStatus,
  currentTrackingCode,
}: UpdateStatusFormProps) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusSlanja>(currentStatus);
  const [trackingCode, setTrackingCode] = useState(currentTrackingCode ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsTracking = status === 'poslano';

  async function handleSave() {
    if (needsTracking && !trackingCode.trim()) {
      setError('Unesite broj praćenja (tracking kod) prije označavanja kao Poslano.');
      return;
    }

    setSaving(true);
    setSaved(false);
    setError(null);

    const body: Record<string, string> = {
      application_id: applicationId,
      status_slanja: status,
    };
    if (trackingCode.trim()) body.tracking_code = trackingCode.trim();

    const res = await fetch('/api/admin/applications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    setSaving(false);
    if (res.ok) {
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 3000);
    } else {
      setError('Greška pri spremanju.');
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <select
          value={status}
          onChange={e => {
            const next = e.target.value as StatusSlanja;
            setStatus(next);
            setError(null);
            if (next === 'poslano' && !trackingCode.trim()) {
              const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('');
              setTrackingCode(`HR${digits}`);
            }
          }}
          className="text-sm border rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {STATUS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <button
          onClick={handleSave}
          disabled={saving}
          className="text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Sprema...' : saved ? 'Spremljeno!' : 'Spremi'}
        </button>
      </div>

      {needsTracking && (
        <div className="space-y-1.5">
          <input
            type="text"
            value={trackingCode}
            onChange={e => { setTrackingCode(e.target.value.toUpperCase()); setError(null); }}
            placeholder="Tracking kod (npr. HR123456789)"
            className="w-full text-sm border rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
          />
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
