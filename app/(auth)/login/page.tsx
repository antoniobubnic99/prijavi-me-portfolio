'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { getSafeRedirect } from '@/lib/safe-redirect';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  useEffect(() => {
    const prefill = searchParams.get('email');
    if (prefill) setEmail(decodeURIComponent(prefill));
  }, [searchParams]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError('Pogrešan e-mail ili lozinka. Pokušajte ponovo.');
    } else {
      const redirect = getSafeRedirect(searchParams.get('redirect'));
      router.push(redirect);
      router.refresh();
    }
    setLoading(false);
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setResetError(null);
    setResetLoading(true);
    const appUrl = window.location.origin;
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${appUrl}/reset-password`,
    });
    setResetLoading(false);
    if (error) {
      setResetError('Greška pri slanju. Provjerite e-mail adresu.');
    } else {
      setResetSent(true);
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-blue-700 to-blue-900 text-white flex-col justify-between p-12">
        <Link href="/" className="text-2xl font-extrabold tracking-tight">Prijavi me na natječaj</Link>
        <div className="space-y-4">
          <h2 className="text-4xl font-extrabold leading-tight">Dobro došli<br />natrag!</h2>
          <p className="text-blue-200 text-lg leading-relaxed">
            Prijavite se i nastavite s vašim prijavama na natječaje iz Narodnih novina.
          </p>
        </div>
        <p className="text-blue-300 text-sm">© 2026 Prijavi me na natječaj</p>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8">
          <Link href="/" className="lg:hidden block text-2xl font-extrabold text-blue-600 mb-2">
            Prijavi me na natječaj
          </Link>

          {!showReset ? (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-slate-900">Prijava</h1>
                <p className="text-slate-500 mt-1">Unesite svoje podatke za pristup računu</p>
              </div>

              <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700">E-mail adresa</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                    placeholder="vase@email.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-semibold text-slate-700">Lozinka</label>
                    <button
                      type="button"
                      onClick={() => { setShowReset(true); setResetEmail(email); }}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Zaboravili ste lozinku?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                    placeholder="••••••••"
                  />
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 flex items-center gap-2">
                    <span>⚠️</span> {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold text-base hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
                >
                  {loading ? 'Prijavljujem...' : 'Prijavi se'}
                </button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200" /></div>
                <div className="relative flex justify-center"><span className="px-3 bg-slate-50 text-xs text-slate-400 font-medium">ili</span></div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center space-y-3">
                <p className="text-sm text-slate-600 font-medium">Nemate račun?</p>
                <Link
                  href="/register"
                  className="block w-full border-2 border-blue-600 text-blue-600 font-bold py-3 rounded-xl hover:bg-blue-50 transition-colors text-sm"
                >
                  Stvorite ga besplatno →
                </Link>
              </div>
            </>
          ) : (
            <div className="space-y-6">
              <div>
                <button
                  onClick={() => { setShowReset(false); setResetSent(false); setResetError(null); }}
                  className="text-sm text-slate-500 hover:text-slate-700 flex items-center gap-1 mb-4"
                >
                  ← Natrag na prijavu
                </button>
                <h1 className="text-3xl font-extrabold text-slate-900">Resetiranje lozinke</h1>
                <p className="text-slate-500 mt-1">Unesite e-mail adresu računa — poslat ćemo vam link za resetiranje.</p>
              </div>

              {resetSent ? (
                <div className="bg-green-50 border border-green-200 rounded-2xl p-6 text-center space-y-3">
                  <div className="text-4xl">📧</div>
                  <h2 className="font-bold text-slate-900">Link je poslan!</h2>
                  <p className="text-sm text-slate-600">
                    Provjerite inbox za <strong>{resetEmail}</strong>.<br />
                    Kliknite link u mailu za postavljanje nove lozinke.
                  </p>
                  <p className="text-xs text-slate-400">Ako ne vidite mail, provjerite Spam.</p>
                </div>
              ) : (
                <form onSubmit={handleReset} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-sm font-semibold text-slate-700">E-mail adresa</label>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={e => setResetEmail(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                      placeholder="vase@email.com"
                    />
                  </div>

                  {resetError && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                      {resetError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold text-base hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    {resetLoading ? 'Šaljem...' : 'Pošalji link za resetiranje'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
