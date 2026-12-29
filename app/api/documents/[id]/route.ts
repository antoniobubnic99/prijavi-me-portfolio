import { requireUser } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const svc = createServiceClient();

  // Provjeri vlasništvo: dokument mora pripadati prijavi koja pripada ovom korisniku
  const { data: doc } = await svc
    .from('documents')
    .select('id, storage_path, application_id, applications!inner(user_id)')
    .eq('id', id)
    .is('deleted_at', null)
    .single();

  const docTyped = doc as unknown as {
    id: string;
    storage_path: string;
    application_id: string;
    applications: { user_id: string };
  } | null;

  if (!docTyped) return NextResponse.json({ error: 'Dokument nije pronađen' }, { status: 404 });
  if (docTyped.applications.user_id !== auth.user.id) {
    return NextResponse.json({ error: 'Zabranjen pristup' }, { status: 403 });
  }

  // Atomarno: obriši iz Storage-a, pa soft-delete iz baze
  await svc.storage.from('documents-private').remove([docTyped.storage_path]);

  const { error: dbErr } = await svc
    .from('documents')
    .update({ deleted_at: new Date().toISOString() } as never)
    .eq('id', id);

  if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
