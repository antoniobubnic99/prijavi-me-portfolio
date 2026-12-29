import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import ContestReviewClient from './ContestReviewClient';
import { extractLokacija, extractVrstaUgovora } from '@/lib/hr-locations';

export default async function ReviewContestsPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase.from('users').select('is_admin').eq('id', user.id).single();
  if (!profile?.is_admin) redirect('/contests');

  const { data: contests } = await supabase
    .from('contests')
    .select('id, naslov, institucija, adresa_primatelja, tekst_natjecaja, lokacija, vrsta_ugovora')
    .order('created_at', { ascending: false });

  const rows = (contests ?? []).map(c => ({
    id: c.id,
    naslov: c.naslov,
    institucija: c.institucija,
    adresa_primatelja: c.adresa_primatelja,
    lokacija: c.lokacija,
    vrsta_ugovora: c.vrsta_ugovora,
    parsedLokacija: extractLokacija(c.adresa_primatelja),
    parsedVrsta: extractVrstaUgovora(c.tekst_natjecaja ?? c.naslov),
  }));

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center gap-3 flex-wrap">
        <Link href="/admin" className="text-sm text-slate-500 hover:text-blue-600 font-medium">
          ← Admin panel
        </Link>
        <span className="text-slate-300">/</span>
        <h1 className="text-xl font-bold text-slate-900">Pregled parsing lokacija</h1>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800">
        <p>
          Ovdje možete pregledati i korigirati automatski detektiranu lokaciju i vrstu ugovora za svaki natječaj.
          Narančasti gumbi su <strong>prijedlozi</strong> sustava — kliknite da ih prihvatite ili upišite ručno.
        </p>
      </div>

      <div className="flex justify-end">
        <form action="/api/admin/populate-locations" method="POST">
          <button
            type="submit"
            className="text-sm border border-slate-300 text-slate-600 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Automatski popuni prazna polja
          </button>
        </form>
      </div>

      <ContestReviewClient contests={rows} />
    </div>
  );
}
