'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

export default function AcceptForm({
  token,
  email,
  orgName,
}: {
  token: string;
  email: string;
  orgName: string;
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const inp = 'w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Lozinka mora imati najmanje 8 znakova.');
      return;
    }
    if (password !== confirm) {
      setError('Lozinke se ne podudaraju.');
      return;
    }

    setLoading(true);

    const res = await fetch('/api/b2b/register-and-accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    });
    const json = await res.json();

    if (!res.ok) {
      setError(json.error ?? 'Greška pri kreiranju računa.');
      setLoading(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError('Račun je kreiran. Prijavite se s vašim novim podacima.');
      setLoading(false);
      return;
    }

    router.push('/dashboard?joined=1');
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-gradient-to-r from-violet-600 to-violet-700 px-8 py-6">
          <p className="text-violet-300 text-xs font-semibold uppercase tracking-widest mb-1">Pozivnica za organizaciju</p>
          <h1 className="text-white text-2xl font-extrabold">{orgName}</h1>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          <p className="text-slate-500 text-sm">
            Kreirajte lozinku kako biste aktivirali vaš račun i pristupili B2B dashboardu.
          </p>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">E-mail adresa</label>
            <input
              type="email"
              value={email}
              disabled
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm bg-slate-50 text-slate-400 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Lozinka <span className="font-normal text-slate-400">(min. 8 znakova)</span>
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={8}
              className={inp}
              placeholder="••••••••"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Potvrdi lozinku</label>
            <input
              type="password"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              required
              minLength={8}
              className={inp}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 flex items-start gap-2">
              <span className="shrink-0 mt-0.5">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-violet-600 text-white font-bold py-3.5 rounded-xl hover:bg-violet-700 disabled:opacity-50 transition-colors text-sm"
          >
            {loading ? 'Kreiram račun...' : 'Kreiraj račun i prihvati pozivnicu →'}
          </button>

          <p className="text-center text-sm text-slate-500">
            Već imate račun?{' '}
            <Link
              href={`/login?redirect=${encodeURIComponent(`/b2b/accept?token=${token}`)}`}
              className="text-violet-600 hover:underline font-medium"
            >
              Prijavite se
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
