'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { getSafeRedirect } from '@/lib/safe-redirect';

function RegisterForm() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const redirectParam = getSafeRedirect(searchParams.get('redirect'), '');

  const [form, setForm] = useState({
    email: '', password: '', ime: '', prezime: '',
    adresa_posiljatelja: '',
  });
  const [registered, setRegistered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [gdprConsent, setGdprConsent] = useState(false);

  function update(field: string, value: string) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!gdprConsent) { setError('Morate prihvatiti uvjete privatnosti.'); return; }
    setLoading(true);

    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: { ime: form.ime, prezime: form.prezime, full_name: `${form.ime} ${form.prezime}` },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (signUpError) {
      const msg = signUpError.message.toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists') || msg.includes('user already')) {
        setError('Račun s ovom e-mail adresom već postoji. Prijavite se ili resetirajte lozinku.');
      } else {
        setError(signUpError.message);
      }
      setLoading(false);
      return;
    }

    // Supabase ne vraća grešku za postojeći email — vraća user s praznim identities
    if (authData.user?.identities?.length === 0) {
      setError('Račun s ovom e-mail adresom već postoji. Prijavite se ili resetirajte lozinku.');
      setLoading(false);
      return;
    }

    if (authData.user) {
      await supabase.from('users').update({
        adresa_posiljatelja: form.adresa_posiljatelja || null,
      }).eq('id', authData.user.id);
    }

    setRegistered(true);
    setLoading(false);
  }

  const inp = 'w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white';
  const lbl = 'block text-sm font-semibold text-slate-700 mb-1.5';

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left brand panel */}
      <div className="hidden lg:flex lg:w-2/5 bg-gradient-to-br from-blue-700 to-blue-900 text-white flex-col justify-between p-12">
        <Link href="/" className="text-2xl font-extrabold tracking-tight">Prijavi me na natječaj</Link>
        <div className="space-y-4">
          <h2 className="text-4xl font-extrabold leading-tight">Kreirajte<br />besplatan račun</h2>
          <p className="text-blue-200 text-lg leading-relaxed">
            Prijavite se na natječaje iz Narodnih novina bez papira i gužvi.
          </p>
          <ul className="space-y-2 text-blue-200 text-sm">
            <li className="flex items-center gap-2">✓ Brza registracija (1 minuta)</li>
            <li className="flex items-center gap-2">✓ Sigurna pohrana dokumenata</li>
            <li className="flex items-center gap-2">✓ Cijena po broju stranica</li>
            <li className="flex items-center gap-2">✓ Dokumenti se brišu nakon 30 dana</li>
          </ul>
        </div>
        <p className="text-blue-300 text-sm">© 2026 Prijavi me na natječaj</p>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 overflow-y-auto">
        <div className="w-full max-w-lg py-8 space-y-6">
          <Link href="/" className="lg:hidden block text-2xl font-extrabold text-blue-600">Prijavi me na natječaj</Link>

          {registered ? (
            <div className="space-y-6">
              <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center space-y-4">
                <div className="text-5xl">📧</div>
                <h2 className="text-2xl font-extrabold text-slate-900">Provjerite svoju e-poštu</h2>
                <p className="text-slate-600 leading-relaxed">
                  Poslali smo poruku na{' '}
                  <span className="font-semibold text-slate-800">{form.email}</span>.
                  <br />
                  Kliknite na link u mailu kako biste potvrdili račun i mogli se prijaviti.
                </p>
                <p className="text-sm text-slate-400">
                  Ako ne vidite mail, provjerite mapu Spam.
                </p>
              </div>
              <Link
                href={`/login?email=${encodeURIComponent(form.email)}${redirectParam ? `&redirect=${encodeURIComponent(redirectParam)}` : ''}`}
                className="block w-full bg-blue-600 text-white font-bold py-3.5 rounded-xl text-center hover:bg-blue-700 transition-colors"
              >
                Idi na prijavu →
              </Link>
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-3xl font-extrabold text-slate-900">Registracija</h1>
                <p className="text-slate-500 mt-1">Ispunite podatke za kreiranje računa</p>
              </div>

              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={lbl}>Ime *</label>
                    <input type="text" required value={form.ime} onChange={e => update('ime', e.target.value)} className={inp} placeholder="Ana" />
                  </div>
                  <div>
                    <label className={lbl}>Prezime *</label>
                    <input type="text" required value={form.prezime} onChange={e => update('prezime', e.target.value)} className={inp} placeholder="Horvat" />
                  </div>
                </div>

                <div>
                  <label className={lbl}>E-mail *</label>
                  <input type="email" required value={form.email} onChange={e => update('email', e.target.value)} className={inp} placeholder="vase@email.com" />
                </div>

                <div>
                  <label className={lbl}>Lozinka * <span className="font-normal text-slate-400">(min. 8 znakova)</span></label>
                  <input type="password" required minLength={8} value={form.password} onChange={e => update('password', e.target.value)} className={inp} placeholder="••••••••" />
                </div>

                <div>
                  <label className={lbl}>Adresa pošiljatelja *</label>
                  <input type="text" required value={form.adresa_posiljatelja} onChange={e => update('adresa_posiljatelja', e.target.value)} className={inp} placeholder="Ulica i broj, Poštanski broj Grad" />
                </div>

                {/* GDPR */}
                <div className="flex items-start gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <input
                    type="checkbox" id="gdpr"
                    checked={gdprConsent} onChange={e => setGdprConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-blue-600 rounded"
                  />
                  <label htmlFor="gdpr" className="text-sm text-slate-600 leading-relaxed cursor-pointer">
                    Prihvaćam{' '}
                    <Link href="/privacy" className="text-blue-600 hover:underline font-medium">Politiku privatnosti</Link>
                    {' '}i{' '}
                    <Link href="/terms" className="text-blue-600 hover:underline font-medium">Uvjete korištenja</Link>.
                    Razumijem da se moji osobni dokumenti čuvaju samo za potrebe ispisa
                    i brišu se automatski 30 dana nakon dostave.
                  </label>
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 flex items-center gap-2">
                    <span>⚠️</span> {error}
                  </div>
                )}

                <button
                  type="submit" disabled={loading}
                  className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-bold text-base hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
                >
                  {loading ? 'Kreiram račun...' : 'Kreiraj račun'}
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center space-y-3">
                <p className="text-sm text-slate-600 font-medium">Već imate račun?</p>
                <Link
                  href={`/login${redirectParam ? `?redirect=${encodeURIComponent(redirectParam)}` : ''}`}
                  className="block w-full border-2 border-blue-600 text-blue-600 font-bold py-3 rounded-xl hover:bg-blue-50 transition-colors text-sm"
                >
                  Prijavite se →
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
