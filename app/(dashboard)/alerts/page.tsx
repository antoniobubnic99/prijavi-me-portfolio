'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { ContestAlert } from '@/types/database';

type VrstaUgovoraAlert = string;

const VRSTA_OPTIONS: { value: string; label: string }[] = [
  { value: 'Neodređeno', label: 'Na neodređeno' },
  { value: 'Određeno', label: 'Na određeno' },
  { value: 'Stručno osposobljavanje', label: 'Stručno osposobljavanje' },
];

export default function AlertsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [alerts, setAlerts] = useState<ContestAlert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // forma
  const [lokacija, setLokacija] = useState('');
  const [vrstaUgovora, setVrstaUgovora] = useState<VrstaUgovoraAlert | ''>('');
  const [kljucneRijeci, setKljucneRijeci] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) router.push('/login');
    });
    fetchAlerts();
  }, []);

  async function fetchAlerts() {
    setIsLoading(true);
    const res = await fetch('/api/alerts');
    if (res.ok) {
      const json = await res.json();
      setAlerts(json.alerts ?? []);
    }
    setIsLoading(false);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!lokacija.trim() && !vrstaUgovora && !kljucneRijeci.trim()) {
      setError('Unesite barem jedan kriterij.');
      return;
    }

    setIsSubmitting(true);
    const res = await fetch('/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lokacija: lokacija.trim() || null,
        vrsta_ugovora: vrstaUgovora || null,
        kljucne_rijeci: kljucneRijeci.trim() || null,
      }),
    });

    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? 'Greška pri kreiranju alarma.');
    } else {
      setAlerts(prev => [json.alert, ...prev]);
      setLokacija('');
      setVrstaUgovora('');
      setKljucneRijeci('');
      setSuccessMsg('Alarm je postavljen! Primiti ćete email čim izađe odgovarajući natječaj.');
      setTimeout(() => setSuccessMsg(null), 5000);
    }
    setIsSubmitting(false);
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/alerts/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setAlerts(prev => prev.filter(a => a.id !== id));
    }
  }

  async function handleToggle(alert: ContestAlert) {
    const res = await fetch(`/api/alerts/${alert.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aktivan: !alert.aktivan }),
    });
    if (res.ok) {
      setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, aktivan: !a.aktivan } : a));
    }
  }

  function alertSummary(alert: ContestAlert): string {
    const parts: string[] = [];
    if (alert.lokacija) parts.push(alert.lokacija);
    if (alert.vrsta_ugovora) parts.push(alert.vrsta_ugovora.toLowerCase());
    if (alert.kljucne_rijeci) parts.push(`"${alert.kljucne_rijeci}"`);
    return parts.join(' · ');
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Alarmi za natječaje</h1>
        <p className="text-gray-500 text-sm mt-1">
          Primajte email obavijest čim izađe novi natječaj koji odgovara vašim kriterijima.
        </p>
      </div>

      {/* Forma za novi alarm */}
      <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <h2 className="font-semibold text-slate-800">Novi alarm</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Grad / lokacija
            </label>
            <input
              type="text"
              value={lokacija}
              onChange={e => setLokacija(e.target.value)}
              placeholder="npr. Zagreb, Split, Rijeka..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Vrsta ugovora
            </label>
            <select
              value={vrstaUgovora}
              onChange={e => setVrstaUgovora(e.target.value as VrstaUgovoraAlert | '')}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Sve vrste ugovora</option>
              {VRSTA_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Ključne riječi
            </label>
            <input
              type="text"
              value={kljucneRijeci}
              onChange={e => setKljucneRijeci(e.target.value)}
              placeholder="npr. učitelj, računovodstvo, vozač..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-slate-400 mt-1">
              Možete unijeti više ključnih riječi odvojenih zarezom.
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg px-3 py-2">
            ✓ {successMsg}
          </div>
        )}

        {alerts.length >= 2 ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg px-3 py-2.5">
            Dostigli ste maksimalni broj alarma (2/2) za besplatni plan.{' '}
            <a href="/subscription" className="underline font-medium hover:text-amber-900">Pretplatite se</a>{' '}
            za neograničene alarme.
          </div>
        ) : (
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm flex items-center justify-center gap-2"
          >
            {isSubmitting && (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            {isSubmitting ? 'Postavljam alarm...' : `+ Postavi alarm (${alerts.length}/2)`}
          </button>
        )}
      </form>

      {/* Lista alarma */}
      <div className="space-y-3">
        <h2 className="font-semibold text-slate-800">Vaši alarmi</h2>

        {isLoading ? (
          <div className="text-center py-8 text-gray-400 text-sm">Učitavanje...</div>
        ) : alerts.length === 0 ? (
          <div className="text-center py-10 bg-white border border-dashed border-slate-200 rounded-xl text-slate-400 text-sm">
            <p className="text-2xl mb-2">🔔</p>
            <p>Nemate postavljenih alarma.</p>
            <p className="mt-1">Koristite gornju formu za postavljanje prvog alarma.</p>
          </div>
        ) : (
          alerts.map(alert => (
            <div
              key={alert.id}
              className={`bg-white border rounded-xl px-4 py-4 flex items-start justify-between gap-4 transition-opacity ${
                alert.aktivan ? 'border-slate-200' : 'border-slate-100 opacity-60'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="text-lg mt-0.5">{alert.aktivan ? '🔔' : '🔕'}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">
                    {alertSummary(alert)}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {alert.lokacija && (
                      <span className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full">
                        📍 {alert.lokacija}
                      </span>
                    )}
                    {alert.vrsta_ugovora && (
                      <span className="inline-flex items-center gap-1 text-xs bg-purple-50 text-purple-700 border border-purple-100 px-2 py-0.5 rounded-full">
                        📋 {alert.vrsta_ugovora}
                      </span>
                    )}
                    {alert.kljucne_rijeci && (
                      <span className="inline-flex items-center gap-1 text-xs bg-amber-50 text-amber-700 border border-amber-100 px-2 py-0.5 rounded-full">
                        🔍 {alert.kljucne_rijeci}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleToggle(alert)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg hover:bg-slate-50 transition-colors"
                  title={alert.aktivan ? 'Pauzirati alarm' : 'Aktivirati alarm'}
                >
                  {alert.aktivan ? 'Pauziraj' : 'Aktiviraj'}
                </button>
                <button
                  onClick={() => handleDelete(alert.id)}
                  className="text-xs font-medium text-red-500 hover:text-red-700 border border-red-100 px-2.5 py-1 rounded-lg hover:bg-red-50 transition-colors"
                >
                  Obriši
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {alerts.length > 0 && (
        <p className="text-xs text-slate-400 text-center">
          Alarmi se provjeravaju svake noći kada se provjeravaju novi natječaji.
        </p>
      )}
    </div>
  );
}
