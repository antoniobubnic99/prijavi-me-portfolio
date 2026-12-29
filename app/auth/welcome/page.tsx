import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function WelcomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/contests');
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md text-center space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 shadow-sm space-y-6">
          <div className="text-6xl">✅</div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-slate-900">E-mail potvrđen</h1>
            <p className="text-slate-600 leading-relaxed">
              Hvala na registraciji! Vaš račun je aktiviran.
              <br />
              Sada se možete prijaviti i početi s pretraživanjem natječaja.
            </p>
          </div>
          <Link
            href="/login"
            className="block w-full bg-blue-600 text-white font-bold py-3.5 rounded-xl hover:bg-blue-700 transition-colors"
          >
            Prijavite se →
          </Link>
        </div>
        <Link href="/" className="text-sm text-slate-400 hover:text-slate-600">
          Prijavi me na natječaj
        </Link>
      </div>
    </div>
  );
}
