import { createClient, createServiceClient } from '@/lib/supabase/server';
import { verifyInviteToken } from '@/lib/b2b';
import { redirect } from 'next/navigation';
import AcceptForm from './AcceptForm';
import Link from 'next/link';

export default async function AcceptPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) redirect('/');

  const payload = verifyInviteToken(token);

  if (!payload || payload.exp < Date.now()) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-sm space-y-4">
          <div className="text-4xl">❌</div>
          <h1 className="text-xl font-bold text-slate-900">Pozivnica je nevažeća</h1>
          <p className="text-slate-500 text-sm">
            Ovaj link je istekao ili je neispravan. Zamolite administratora da vam pošalje novu pozivnicu.
          </p>
          <Link href="/" className="inline-block text-sm text-violet-600 hover:underline font-medium">
            ← Povratak na početnu
          </Link>
        </div>
      </div>
    );
  }

  const svc = createServiceClient();
  const { data: orgRow } = await svc
    .from('organizations')
    .select('name')
    .eq('id', payload.orgId)
    .single();
  const org = orgRow as { name: string } | null;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user?.email?.toLowerCase() === payload.email.toLowerCase()) {
    const { data: existing } = await svc
      .from('organization_members')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!existing) {
      await svc
        .from('organization_members')
        .insert({ org_id: payload.orgId, user_id: user.id, role: payload.role ?? 'agent' } as never);
    }

    redirect('/dashboard?joined=1');
  }

  return (
    <AcceptForm
      token={token}
      email={payload.email}
      orgName={org?.name ?? 'organizacija'}
    />
  );
}
