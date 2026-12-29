import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import CancelButton from './CancelButton';
import type { Application } from '@/types/database';

const STATUS_PLACANJA_LABEL: Record<string, string> = {
  unpaid: 'Nije plaćeno',
  paid: 'Plaćeno',
};

const STATUS_SLANJA_LABEL: Record<string, string> = {
  u_obradi: 'U obradi',
  poslano: 'Poslano',
  uruceno: 'Uručeno',
};

const STATUS_SLANJA_COLOR: Record<string, string> = {
  u_obradi: 'bg-yellow-100 text-yellow-800',
  poslano: 'bg-blue-100 text-blue-800',
  uruceno: 'bg-green-100 text-green-800',
};

export default async function ApplicationsPage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: applications } = await supabase
    .from('applications')
    .select(`
      id, contest_id, status_placanja, status_slanja, tracking_code,
      created_at, paid_at, sent_at,
      contests ( naslov, institucija, rok_prijave )
    `)
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Moje prijave</h1>
        <Link href="/contests" className="text-sm text-blue-600 hover:underline">Novi natječaj</Link>
      </div>

      {!applications?.length && (
        <div className="text-center py-16 text-gray-400">
          <p>Nemate još nijedne prijave.</p>
          <Link href="/contests" className="text-blue-600 hover:underline text-sm mt-2 block">
            Pregledajte natječaje
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {applications?.map(app => {
          const contest = app.contests as unknown as { naslov: string; institucija: string; rok_prijave: string | null } | null;

          return (
            <div key={app.id} className="bg-white border rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <Link href={`/applications/${app.id}`} className="hover:underline">
                    <h3 className="font-semibold text-gray-900">{contest?.naslov}</h3>
                  </Link>
                  <p className="text-sm text-gray-500">{contest?.institucija}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${app.status_placanja === 'unpaid' ? 'bg-gray-100 text-gray-600' : (STATUS_SLANJA_COLOR[app.status_slanja] ?? 'bg-yellow-100 text-yellow-800')}`}>
                    {app.status_placanja === 'unpaid' ? 'U radu' : (STATUS_SLANJA_LABEL[app.status_slanja] ?? 'U obradi')}
                  </span>
                  {app.status_placanja === 'unpaid' && (
                    <CancelButton applicationId={app.id} />
                  )}
                </div>
              </div>

              <div className="flex gap-4 text-xs text-gray-400">
                <span>Plaćanje: {STATUS_PLACANJA_LABEL[app.status_placanja]}</span>
                <span>Kreirano: {new Date(app.created_at).toLocaleDateString('hr-HR')}</span>
                {app.sent_at && <span>Poslano: {new Date(app.sent_at).toLocaleDateString('hr-HR')}</span>}
              </div>


              {app.status_placanja === 'unpaid' && (
                <Link
                  href={`/contests/${app.contest_id}/apply`}
                  className="text-sm text-blue-600 hover:underline"
                >
                  Nastavi s prijavom i plati
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
