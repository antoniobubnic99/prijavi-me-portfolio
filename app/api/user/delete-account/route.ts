import { requireUser } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(_req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const svc = createServiceClient();
  const { user } = auth;

  // Blokiraj brisanje ako je korisnik jedini vlasnik neke organizacije
  const { data: ownerMemberships } = await svc
    .from('organization_members')
    .select('org_id')
    .eq('user_id', user.id)
    .eq('role', 'owner');

  if (ownerMemberships?.length) {
    for (const { org_id } of ownerMemberships as Array<{ org_id: string }>) {
      const { count } = await svc
        .from('organization_members')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', org_id)
        .eq('role', 'owner');

      if ((count ?? 0) <= 1) {
        return NextResponse.json(
          { error: 'Ne možete obrisati račun dok ste jedini vlasnik organizacije. Dodijelite vlasništvo drugom članu ili obrišite organizaciju.' },
          { status: 400 },
        );
      }
    }
  }

  // Dohvati sve prijave korisnika
  const { data: apps } = await svc
    .from('applications')
    .select('id, final_pdf_path')
    .eq('user_id', user.id)
    .is('deleted_at', null);

  const appsTyped = (apps ?? []) as unknown as Array<{ id: string; final_pdf_path: string | null }>;

  for (const app of appsTyped) {
    // Dohvati i obriši dokumente iz Storage-a
    const { data: docs } = await svc
      .from('documents')
      .select('storage_path')
      .eq('application_id', app.id)
      .is('deleted_at', null);

    if (docs?.length) {
      const paths = (docs as unknown as Array<{ storage_path: string }>).map(d => d.storage_path);
      await svc.storage.from('documents-private').remove(paths).catch(() => {});
    }

    // Obriši finalni PDF
    if (app.final_pdf_path) {
      await svc.storage.from('final-pdfs-private').remove([app.final_pdf_path]).catch(() => {});
    }

    // Hard-delete zapisa dokumenata
    await svc.from('documents').delete().eq('application_id', app.id);
  }

  // Soft-delete svih prijava
  if (appsTyped.length) {
    await svc
      .from('applications')
      .update({ deleted_at: new Date().toISOString(), final_pdf_path: null } as never)
      .eq('user_id', user.id)
      .is('deleted_at', null);
  }

  // Zapiši u audit log
  try {
    await svc.from('audit_log').insert({
      actor_id: user.id,
      action: 'delete',
      application_id: null,
      metadata: { reason: 'gdpr_user_deletion_request' },
    } as never);
  } catch (e) {
    console.error('[delete-account] audit_log insert failed:', e);
  }

  // Obriši korisnika iz auth (kaskadira na public.users)
  const { error: deleteErr } = await svc.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    console.error('Error deleting user from auth:', deleteErr);
    return NextResponse.json({ error: 'Brisanje računa nije uspjelo.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
