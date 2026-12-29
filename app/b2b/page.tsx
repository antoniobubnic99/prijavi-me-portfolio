'use client';

import { useState } from 'react';
import Link from 'next/link';

const PLANS = [
  {
    name: 'Starter',
    volume: 'do 25 prijava mjesečno',
    pricePerApp: '5,99 €',
    basePrice: '6,70 €',
    discount: '10%',
    savingsMonth: '~18 €/mj',
    extras: ['Centralizirana naplata', 'B2B dashboard', 'Pregled svih prijava'],
    highlight: false,
  },
  {
    name: 'Pro',
    volume: 'do 100 prijava mjesečno',
    pricePerApp: '5,35 €',
    basePrice: '6,70 €',
    discount: '20%',
    savingsMonth: '~135 €/mj',
    extras: ['Centralizirana naplata', 'B2B dashboard', 'Pregled svih prijava', 'Prioritetna obrada'],
    highlight: true,
  },
  {
    name: 'Enterprise',
    volume: '300+ prijava mjesečno',
    pricePerApp: '4,70 €',
    basePrice: '6,70 €',
    discount: '30%',
    savingsMonth: '~600 €/mj',
    extras: ['Centralizirana naplata', 'B2B dashboard', 'Pregled svih prijava', 'Prioritetna obrada', 'Dedicirani kontakt'],
    highlight: false,
  },
];

export default function B2BPage() {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [tvrtka, setTvrtka] = useState('');
  const [email, setEmail] = useState('');
  const [poruka, setPoruka] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan) return;
    setLoading(true);
    setError(null);

    const res = await fetch('/api/b2b/inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tvrtka, email, plan: selectedPlan, poruka }),
    });
    const json = await res.json();

    if (res.ok) {
      setSent(true);
    } else {
      setError(json.error ?? 'Greška pri slanju. Pokušajte ponovo.');
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-white font-sans">
      <header className="bg-white/80 backdrop-blur border-b border-gray-100 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="text-xl font-extrabold tracking-tight text-blue-600">
            Prijavi me na natječaj
          </Link>
          <Link href="/contests" className="text-sm text-gray-600 hover:text-gray-900 font-medium px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors">
            Natječaji
          </Link>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-16 space-y-16">

        <div className="text-center space-y-4">
          <span className="inline-block bg-violet-100 text-violet-700 text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-widest">
            B2B pristup
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-gray-900">
            Prijavite klijente na natječaje
          </h1>
          <p className="text-lg text-gray-500 max-w-2xl mx-auto">
            Centralizirano upravljanje, sva dokumentacija na jednom mjestu i niža cijena po prijavi što veći volumen.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {PLANS.map(plan => (
            <button
              key={plan.name}
              type="button"
              onClick={() => {
                setSelectedPlan(plan.name);
                document.getElementById('inquiry-form')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`text-left rounded-2xl border-2 p-6 space-y-4 transition-all focus:outline-none ${
                selectedPlan === plan.name
                  ? 'border-violet-600 shadow-lg shadow-violet-100'
                  : plan.highlight
                  ? 'border-violet-300 shadow-md'
                  : 'border-slate-200 hover:border-violet-300'
              }`}
            >
              {plan.highlight && (
                <span className="inline-block bg-violet-600 text-white text-xs font-bold px-3 py-1 rounded-full">
                  Najpopularnije
                </span>
              )}
              <div>
                <h2 className="text-xl font-extrabold text-gray-900">{plan.name}</h2>
                <p className="text-sm text-gray-500 mt-0.5">{plan.volume}</p>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-violet-700">{plan.pricePerApp}</span>
                  <span className="text-sm text-gray-400">/ prijavi</span>
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Cijena prosječne prijave: <span className="line-through">{plan.basePrice}</span>
                  {' '}— ušteda <strong className="text-green-600">{plan.discount}</strong>
                </p>
                <p className="text-xs font-semibold text-green-600 mt-1">{plan.savingsMonth} uštede</p>
              </div>
              <ul className="space-y-1.5">
                {plan.extras.map(e => (
                  <li key={e} className="flex items-center gap-2 text-sm text-gray-600">
                    <span className="text-violet-500 font-bold">✓</span> {e}
                  </li>
                ))}
              </ul>
              <div className={`text-center text-sm font-semibold py-2 rounded-xl transition-colors ${
                selectedPlan === plan.name
                  ? 'bg-violet-600 text-white'
                  : 'bg-violet-50 text-violet-700 hover:bg-violet-100'
              }`}>
                {selectedPlan === plan.name ? 'Odabrano ✓' : 'Odaberi plan'}
              </div>
            </button>
          ))}
        </div>

        <div id="inquiry-form" className="max-w-xl mx-auto">
          {sent ? (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center space-y-3">
              <div className="text-4xl">✅</div>
              <h2 className="text-xl font-bold text-green-900">Upit poslan!</h2>
              <p className="text-green-700 text-sm">Javit ćemo vam se u roku 1 radnog dana na {email}.</p>
              <Link href="/" className="inline-block mt-2 text-sm text-green-700 hover:underline">
                ← Natrag na početnu
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-slate-50 border border-slate-200 rounded-2xl p-8 space-y-5">
              <h2 className="text-xl font-bold text-gray-900">Zatražite B2B pristup</h2>
              {!selectedPlan && (
                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
                  Odaberite plan gore pa ispunite formu.
                </p>
              )}
              {selectedPlan && (
                <p className="text-sm text-violet-700 bg-violet-50 border border-violet-200 rounded-lg px-4 py-2 font-medium">
                  Odabrani plan: <strong>{selectedPlan}</strong>
                </p>
              )}
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Naziv tvrtke / agencije"
                  value={tvrtka}
                  onChange={e => setTvrtka(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
                <input
                  type="email"
                  placeholder="Email adresa"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
                <textarea
                  placeholder="Opišite vaše potrebe — broj zaposlenika koji prijavljuju, vrste natječaja, posebni zahtjevi..."
                  value={poruka}
                  onChange={e => setPoruka(e.target.value)}
                  rows={5}
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={loading || !selectedPlan}
                className="w-full bg-violet-600 text-white font-bold py-3 rounded-xl hover:bg-violet-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Šaljem...' : 'Pošalji upit →'}
              </button>
              <p className="text-xs text-gray-400 text-center">
                Javit ćemo se u roku 1 radnog dana.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
