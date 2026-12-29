'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

interface Subscription {
  status: string;
  current_period_end: string;
}

export default function SubscriptionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [sub, setSub] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const justSubscribed = searchParams.get('subscribed') === '1';

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return; }
      supabase
        .from('user_subscriptions')
        .select('status, current_period_end')
        .eq('user_id', user.id)
        .in('status', ['active', 'trialing', 'past_due'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => { setSub(data); setLoading(false); });
    });
  }, []);

  async function handleSubscribe() {
    setWorking(true);
    setError(null);
    const res = await fetch('/api/subscriptions', { method: 'POST' });
    const json = await res.json();
    if (res.ok && json.url) {
      window.location.href = json.url;
    } else {
      setError(json.error ?? 'Greška pri pokretanju pretplate.');
      setWorking(false);
    }
  }

  async function handlePortal() {
    setWorking(true);
    setError(null);
    const res = await fetch('/api/subscriptions/portal', { method: 'POST' });
    const json = await res.json();
    if (res.ok && json.url) {
      window.location.href = json.url;
    } else {
      setError(json.error ?? 'Greška pri otvaranju portala.');
      setWorking(false);
    }
  }

  const isActive = sub?.status === 'active' || sub?.status === 'trialing';
  const isPastDue = sub?.status === 'past_due';
  const endDate = sub?.current_period_end
    ? new Date(sub.current_period_end).toLocaleDateString('hr-HR')
    : null;

  if (loading) return (
    <div className="max-w-lg mx-auto px-4 py-16 text-center text-gray-400">
      <div className="animate-spin text-3xl mb-3">⏳</div>
      <p>Učitavanje...</p>
    </div>
  );

  return (
    <div className="max-w-lg mx-auto px-4 py-10 space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Pretplata</h1>

      {justSubscribed && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-green-800 text-sm font-medium">
          Pretplata je aktivirana! Uživajte u 20% popustu na sve prijave.
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm">{error}</div>
      )}

      {isActive || isPastDue ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-800">Godišnja pretplata</h2>
            <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
              isActive ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
            }`}>
              {isActive ? 'Aktivna' : 'Kasni plaćanje'}
            </span>
          </div>
          {endDate && (
            <p className="text-sm text-slate-500">
              {isActive ? 'Obnavlja se' : 'Ističe'}: <strong>{endDate}</strong>
            </p>
          )}
          <ul className="text-sm text-slate-600 space-y-1.5">
            <li className="flex items-center gap-2"><span className="text-green-500">✓</span> 20% popusta na svaku prijavu</li>
            <li className="flex items-center gap-2"><span className="text-green-500">✓</span> SMS notifikacije za natječaje</li>
            <li className="flex items-center gap-2"><span className="text-green-500">✓</span> Neograničeni alarmi</li>
          </ul>
          <button
            onClick={handlePortal}
            disabled={working}
            className="w-full border border-slate-300 text-slate-700 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            {working ? 'Otvaranje...' : 'Upravljaj pretplatom'}
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-sm">
          <div>
            <h2 className="font-semibold text-slate-800 text-lg">Godišnja pretplata</h2>
            <p className="text-3xl font-extrabold text-blue-600 mt-1">20 <span className="text-lg font-semibold text-slate-500">€ / god</span></p>
          </div>
          <ul className="text-sm text-slate-600 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-blue-500 shrink-0 mt-0.5">✓</span>
              <span><strong>20% popusta</strong> na svaku poštansku prijavu</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 shrink-0 mt-0.5">✓</span>
              <span><strong>SMS notifikacije</strong> za nove natječaje koji odgovaraju vašem profilu</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 shrink-0 mt-0.5">✓</span>
              <span><strong>Alarmi bez limita</strong> — do 10 na besplatnom planu, neograničeno uz pretplatu</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-blue-500 shrink-0 mt-0.5">✓</span>
              <span>Otkazivanje u bilo kojem trenutku</span>
            </li>
          </ul>
          <button
            onClick={handleSubscribe}
            disabled={working}
            className="w-full bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm"
          >
            {working ? 'Preusmjeravanje...' : 'Pretplati se — 20 €/god'}
          </button>
          <p className="text-xs text-slate-400 text-center">Sigurno plaćanje putem Stripe-a. Otkazivanje u bilo kojem trenutku.</p>
        </div>
      )}

      <p className="text-xs text-slate-400 text-center">
        Bez pretplate možete besplatno koristiti email alarme (do 10) i plaćati standardnu cijenu po prijavi.
      </p>
    </div>
  );
}
