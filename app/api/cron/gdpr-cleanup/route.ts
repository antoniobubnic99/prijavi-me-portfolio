import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceClient();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const { data: apps, error } = await supabase
    .from('applications')
    .select('id, final_pdf_path')
    // 'uruceno' se broji od dostave; hp-tracking prebacuje 'poslano' u 'uruceno'
    .or(`and(status_slanja.eq.poslano,sent_at.lt.${thirtyDaysAgo}),and(status_slanja.eq.uruceno,uruceno_at.lt.${thirtyDaysAgo})`)
    .is('deleted_at', null);

  if (error) {
    console.error('GDPR cleanup fetch error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Bez ranog izlaza: ostatak (IP adrese, istekli natječaji, pozivnice) mora se izvršiti svaki dan
  const appsTyped = (apps ?? []) as unknown as Array<{ id: string; final_pdf_path: string | null }>;
  let cleaned = 0;
  const errors: string[] = [];

  for (const app of appsTyped) {
    try {
      const { data: docs } = await supabase
        .from('documents')
        .select('storage_path')
        .eq('application_id', app.id);

      if (docs?.length) {
        const paths = (docs as unknown as Array<{ storage_path: string }>).map(d => d.storage_path);
        await supabase.storage.from('documents-private').remove(paths);
      }

      if (app.final_pdf_path) {
        await supabase.storage.from('final-pdfs-private').remove([app.final_pdf_path]);
      }

      await supabase.from('documents').delete().eq('application_id', app.id);

      await supabase
        .from('applications')
        .update({ deleted_at: new Date().toISOString(), final_pdf_path: null } as never)
        .eq('id', app.id);

      await supabase.from('audit_log').insert({
        actor_id: null,
        action: 'delete',
        application_id: app.id,
        metadata: { reason: 'gdpr_auto_cleanup_30_days' },
      } as never);

      cleaned++;
    } catch (e) {
      const msg = `Failed to clean app ${app.id}: ${e}`;
      console.error(msg);
      errors.push(msg);
    }
  }

  // Brisanje dokumenata za vec POSLANE prijave ciji je sent_at stariji od 30 dana
  // (prvi blok vec brise storage za aplikacije s deleted_at, ovaj hvata ostatak)
  const { data: sentApps } = await supabase
    .from('applications')
    .select('id')
    .eq('status_placanja', 'paid')
    .eq('status_slanja', 'poslano')
    .lt('sent_at', thirtyDaysAgo)
    .is('deleted_at', null);

  const sentIds = (sentApps ?? []).map((a: { id: string }) => a.id);
  let cleanedDocs = 0;
  const docErrors: string[] = [];

  if (sentIds.length > 0) {
    const { data: oldDocs, error: docsError } = await supabase
      .from('documents')
      .select('id, storage_path')
      .is('deleted_at', null)
      .in('application_id', sentIds);

    if (docsError) {
      console.error('Document cleanup fetch error:', docsError);
    } else if (oldDocs?.length) {
      const oldDocsTyped = oldDocs as unknown as Array<{ id: string; storage_path: string }>;
      await supabase.storage.from('documents-private').remove(oldDocsTyped.map(d => d.storage_path));

      const ids = oldDocsTyped.map(d => d.id);
      const { error: dbErr } = await supabase
        .from('documents')
        .update({ deleted_at: new Date().toISOString() } as never)
        .in('id', ids);

      if (dbErr) {
        docErrors.push(dbErr.message);
      } else {
        cleanedDocs = ids.length;
      }
    }
  }

  // Hard-delete korisnika koji su zatražili brisanje računa prije >30 dana
  // Koristi deleted_at (datum zahtjeva), ne created_at (datum registracije)
  const { data: deletedUsers } = await (supabase
    .from('users')
    .select('id')
    .not('deleted_at', 'is', null)
    .lt('deleted_at', thirtyDaysAgo) as unknown as Promise<{ data: Array<{ id: string }> | null }>);

  let deletedUserCount = 0;
  const userErrors: string[] = [];

  if (deletedUsers?.length) {
    for (const u of deletedUsers as Array<{ id: string }>) {
      try {
        const { data: userDocs } = await supabase
          .from('documents')
          .select('storage_path')
          .eq('user_id', u.id)
          .is('deleted_at', null);

        if (userDocs?.length) {
          const paths = (userDocs as Array<{ storage_path: string }>).map(d => d.storage_path);
          await supabase.storage.from('documents-private').remove(paths);
        }

        await supabase
          .from('audit_log')
          .update({ ip_address: null } as never)
          .eq('actor_id', u.id);

        await supabase.auth.admin.deleteUser(u.id);

        deletedUserCount++;
      } catch (e) {
        userErrors.push(`Failed to hard-delete user ${u.id}: ${e}`);
        console.error(`GDPR hard-delete failed for user ${u.id}:`, e);
      }
    }
  }

  // Anonimizacija IP adresa starijih od 90 dana
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  await supabase
    .from('audit_log')
    .update({ ip_address: null } as never)
    .lt('created_at', ninetyDaysAgo)
    .not('ip_address', 'is', null);

  // Deaktivacija natjecaja kojima je proslo 30+ dana od roka prijave.
  // Istekli natjecaji ostaju na popisu (oznaceni "isteklo") jos 30 dana, pa se onda gase.
  const CONTEST_GRACE_DAYS = 30;
  const contestCutoff = new Date(Date.now() - CONTEST_GRACE_DAYS * 24 * 60 * 60 * 1000)
    .toISOString().split('T')[0];
  const { data: expired } = await supabase
    .from('contests')
    .update({ aktivan: false } as never)
    .eq('aktivan', true)
    .not('rok_prijave', 'is', null)
    .lt('rok_prijave', contestCutoff)
    .select('id');
  const deactivated = expired?.length ?? 0;

  // Brisanje isteklih/starih pozivnica (N16)
  const now = new Date().toISOString();
  const { error: inviteErr } = await supabase
    .from('org_invites')
    .delete()
    .or(`and(accepted_at.is.null,expires_at.lt.${now}),accepted_at.lt.${ninetyDaysAgo}`);
  if (inviteErr) console.error('org_invites cleanup error:', inviteErr.message);

  return NextResponse.json({
    cleaned,
    cleaned_documents: cleanedDocs,
    contests_deactivated: deactivated,
    deleted_users: deletedUserCount,
    errors: [...errors, ...docErrors, ...userErrors].length ? [...errors, ...docErrors, ...userErrors] : undefined,
    timestamp: new Date().toISOString(),
  });
}
