'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = createClient();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [validSession, setValidSession] = useState<boolean | null>(null);

  useEffect(() => {
    // Jedino PASSWORD_RECOVERY event potvrđuje da je link za resetiranje lozinke ispravan.
    // getSession() bi vratio postojeću sesiju prijavljenog korisnika — pogrešan korisnik.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setValidSession(true);
      }
    });

    // Ako event ne stigne u 8s, link je istekao ili nevažeći
    const timeout = setTimeout(() => {
      setValidSession(prev => prev === null ? false : prev);
    }, 8000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) { setError('Lozinke se ne podudaraju.'); return; }
    if (password.length < 8) { setError('Lozinka mora imati najmanje 8 znakova.'); return; }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setError('Greška pri postavljanju lozinke: ' + error.message);
    } else {
      setDone(true);
      setTimeout(() => router.push('/contests'), 3000);
    }
  }

  if (validSession === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-400">Provjera linka...</p>
      </div>
    );
  }

  if (!validSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4">
          <div className="text-4xl">⚠️</div>
          <h1 className="text-xl font-bold text-slate-900">Link je istekao ili nevažeći</h1>
          <p className="text-sm text-slate-500">Zatražite novi link za resetiranje lozinke.</p>
          <Link href="/login" className="block bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 transition-colors">
            Natrag na prijavu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md space-y-6">
        <Link href="/" className="block text-2xl font-extrabold text-blue-600">
          Prijavi me na natječaj
        </Link>

        {done ? (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center space-y-3">
            <div className="text-4xl">✅</div>
            <h2 className="text-xl font-bold text-slate-900">Lozinka uspješno promijenjena!</h2>
            <p className="text-sm text-slate-500">Preusmjeravamo vas na natječaje...</p>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-3xl font-extrabold text-slate-900">Nova lozinka</h1>
              <p className="text-slate-500 mt-1">Unesite novu lozinku za vaš račun.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-slate-700">
                  Nova lozinka <span className="font-normal text-slate-400">(min. 8 znakova)</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  placeholder="••••••••"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-slate-700">Potvrdi lozinku</label>
                <input
                  type="password"
                  required
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold text-base hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Sprema...' : 'Postavi novu lozinku'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
