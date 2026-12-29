'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

interface OrgApp {
  id: string;
  status_placanja: string;
  status_slanja: string;
  created_at: string;
  client_ime: string | null;
  client_prezime: string | null;
  contests: { naslov: string; institucija: string } | null;
  users: { ime: string; prezime: string } | null;
}

interface OrgInfo {
  id: string;
  name: string;
  email: string;
  plan: 'Starter' | 'Pro' | 'Enterprise';
  monthly_quota: number;
}

const PLAN_UPGRADE: Record<string, string | null> = {
  Starter: 'Pro',
  Pro: 'Enterprise',
  Enterprise: null,
};

function B2BDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [org, setOrg] = useState<OrgInfo | null>(null);
  const [role, setRole] = useState<'owner' | 'agent' | null>(null);
  const [apps, setApps] = useState<OrgApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthlyUsed, setMonthlyUsed] = useState<number | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);

  const justJoined = searchParams.get('joined') === '1';

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { router.push('/login'); return; }

      const { data: membership } = await supabase
        .from('organization_members')
        .select('role, organizations ( id, name, email, plan, monthly_quota )')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!membership) { router.push('/contests'); return; }

      const orgData = membership.organizations as unknown as OrgInfo;
      setOrg(orgData);
      setRole(membership.role as 'owner' | 'agent');

      // Dohvati kvotu tekućeg mjeseca
      const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
      const { data: orgMembers } = await supabase
        .from('organization_members')
        .select('user_id')
        .eq('org_id', orgData.id);
      const memberIds = (orgMembers ?? []).map((m: { user_id: string }) => m.user_id);
      if (memberIds.length > 0) {
        const { count } = await supabase
          .from('applications')
          .select('id', { count: 'exact', head: true })
          .in('user_id', memberIds)
          .eq('status_placanja', 'paid')
          .gte('paid_at', monthStart);
        setMonthlyUsed(count ?? 0);
      } else {
        setMonthlyUsed(0);
      }

      const { data: appData } = await supabase
        .from('applications')
        .select('id, status_placanja, status_slanja, created_at, client_ime, client_prezime, contests ( naslov, institucija ), users ( ime, prezime )')
        .eq('organization_id', orgData.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(50);

      setApps((appData ?? []) as unknown as OrgApp[]);
      setLoading(false);
    });
  }, []);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setInviteMsg(null);
    const res = await fetch('/api/b2b/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invite_email: inviteEmail }),
    });
    const json = await res.json();
    setInviteMsg(res.ok ? 'Pozivnica poslana!' : (json.error ?? 'Greška.'));
    if (res.ok) setInviteEmail('');
    setInviting(false);
  }

  const STATUS_LABEL: Record<string, string> = {
    unpaid: 'Nije plaćeno', paid: 'Plaćeno',
    u_obradi: 'U obradi', poslano: 'Poslano', uruceno: 'Urućeno',
  };

  if (loading) return (
    <div className="max-w-4xl mx-auto px-4 py-16 text-center text-gray-400">
      <div className="animate-spin text-3xl mb-3">⏳</div>
      <p>Učitavanje...</p>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{org?.name}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{org?.email} · <span className="capitalize">{role}</span></p>
        </div>
        <Link href="/contests" className="text-sm font-semibold bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors">
          + Nova prijava
        </Link>
      </div>

      {/* Kvota widget */}
      {org && monthlyUsed !== null && (() => {
        const quota = org.monthly_quota;
        const remaining = quota - monthlyUsed;
        const pct = Math.min(100, Math.round((monthlyUsed / quota) * 100));
        const upgrade = PLAN_UPGRADE[org.plan];
        const nearLimit = remaining <= 5 && remaining >= 0;
        const exceeded = remaining < 0;
        return (
          <div className={`rounded-xl border p-4 space-y-3 ${exceeded ? 'bg-red-50 border-red-200' : nearLimit ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'}`}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-700">Kvota ovog mjeseca — plan {org.plan}</span>
              <span className={`font-bold ${exceeded ? 'text-red-600' : nearLimit ? 'text-amber-600' : 'text-slate-700'}`}>
                {monthlyUsed} / {quota}
              </span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${exceeded ? 'bg-red-500' : nearLimit ? 'bg-amber-400' : 'bg-violet-500'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {exceeded && (
              <p className="text-xs text-red-700 font-medium">
                Kvota je iscrpljena — prijave se naplaćuju po punoj cijeni (6,70 €/prijavi).
                {upgrade && ` Nadogradite na ${upgrade} za veći volumen.`}
              </p>
            )}
            {nearLimit && !exceeded && upgrade && (
              <p className="text-xs text-amber-700 font-medium">
                Preostalo vam je samo <strong>{remaining}</strong> {remaining === 1 ? 'prijava' : 'prijave'} po sniženoj cijeni ovog mjeseca.{' '}
                Razmislite o nadogradnji na plan <strong>{upgrade}</strong> kako biste izbjegli punu naplatu.{' '}
                <a href="/b2b" className="underline hover:text-amber-900">Pogledajte planove →</a>
              </p>
            )}
            {nearLimit && !exceeded && !upgrade && (
              <p className="text-xs text-amber-700 font-medium">
                Preostalo vam je samo <strong>{remaining}</strong> {remaining === 1 ? 'prijava' : 'prijave'} po sniženoj cijeni ovog mjeseca.
              </p>
            )}
          </div>
        );
      })()}

      {justJoined && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-green-800 text-sm font-medium">
          Uspješno ste se pridružili organizaciji!
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Ukupno', value: apps.length },
          { label: 'U obradi', value: apps.filter(a => a.status_slanja === 'u_obradi').length },
          { label: 'Poslano', value: apps.filter(a => a.status_slanja === 'poslano').length },
          { label: 'Urućeno', value: apps.filter(a => a.status_slanja === 'uruceno').length },
        ].map(s => (
          <div key={s.label} className="bg-white border border-slate-200 rounded-xl p-4 text-center">
            <p className="text-2xl font-extrabold text-slate-800">{s.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold text-slate-800">Prijave organizacije</h2>
        {apps.length === 0 ? (
          <p className="text-gray-400 text-sm">
            Nema prijava. <Link href="/contests" className="text-blue-600 hover:underline">Pregledaj natječaje →</Link>
          </p>
        ) : apps.map(app => {
          const clientName = app.client_ime
            ? `${app.client_ime} ${app.client_prezime ?? ''}`.trim()
            : `${app.users?.ime ?? ''} ${app.users?.prezime ?? ''}`.trim();
          const contest = app.contests as unknown as { naslov: string } | null;
          return (
            <div key={app.id} className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-4 flex-wrap">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-800 truncate text-sm">{contest?.naslov ?? '—'}</p>
                <p className="text-xs text-slate-400">{clientName || '—'} · {new Date(app.created_at).toLocaleDateString('hr-HR')}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${app.status_placanja === 'paid' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                  {STATUS_LABEL[app.status_placanja] ?? app.status_placanja}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600">
                  {STATUS_LABEL[app.status_slanja] ?? app.status_slanja}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {role === 'owner' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="font-semibold text-slate-800">Pozovi agenta</h2>
          <form onSubmit={handleInvite} className="flex gap-3 flex-wrap">
            <input
              type="email"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              placeholder="agent@firma.hr"
              required
              className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={inviting}
              className="bg-violet-600 text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-violet-700 disabled:opacity-50 transition-colors shrink-0"
            >
              {inviting ? 'Šaljem...' : 'Pošalji pozivnicu'}
            </button>
          </form>
          {inviteMsg && (
            <p className={`text-sm ${inviteMsg === 'Pozivnica poslana!' ? 'text-green-600' : 'text-red-600'}`}>{inviteMsg}</p>
          )}
        </section>
      )}
    </div>
  );
}

export default function B2BDashboardPage() {
  return (
    <Suspense>
      <B2BDashboardContent />
    </Suspense>
  );
}
