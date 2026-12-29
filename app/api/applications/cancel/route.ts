import { requireUser } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { application_id } = await req.json();
  if (!application_id) return NextResponse.json({ error: 'Nedostaje ID prijave' }, { status: 400 });

  const svc = createServiceClient();

  // Atomski soft-delete: uspijeva samo ako prijava pripada korisniku, nije plaćena i nije već obrisana.
  // Rješava race condition između cancel i Stripe webhook-a.
  const { data: deleted, error } = await svc
    .from('applications')
    .update({ deleted_at: new Date().toISOString() } as never)
    .eq('id', application_id)
    .eq('user_id', auth.user.id)
    .eq('status_placanja', 'unpaid')
    .is('deleted_at', null)
    .select('id')
    .single();

  if (error || !deleted) {
    return NextResponse.json(
      { error: 'Prijava nije pronađena ili je već plaćena — otkazivanje nije moguće.' },
      { status: 409 }
    );
  }

  // Obriši dokumente iz storagea
  const { data: docs } = await svc
    .from('documents')
    .select('storage_path')
    .eq('application_id', application_id)
    .is('deleted_at', null);

  if (docs?.length) {
    const typedDocs = docs as unknown as Array<{ storage_path: string }>;
    await svc.storage.from('documents-private').remove(typedDocs.map(d => d.storage_path));
  }

  await svc.from('documents')
    .update({ deleted_at: new Date().toISOString() } as never)
    .eq('application_id', application_id);

  return NextResponse.json({ success: true });
}
