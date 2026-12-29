import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { sendApplicationShipped } from '@/lib/email';
import { NextRequest, NextResponse } from 'next/server';
import type { StatusSlanja } from '@/types/database';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const statusSlanja = searchParams.get('status_slanja') as StatusSlanja | null;
  const statusPlacanja = searchParams.get('status_placanja');

  const limitParam = parseInt(searchParams.get('limit') ?? '25', 10);
  const offsetParam = parseInt(searchParams.get('offset') ?? '0', 10);
  const limit = Math.min(Math.max(limitParam, 1), 100);
  const offset = Math.max(offsetParam, 0);

  let query = auth.supabase
    .from('applications')
    .select(`
      id, status_placanja, status_slanja, tracking_code,
      final_pdf_path, created_at, paid_at, sent_at,
      users ( ime, prezime, email, adresa_posiljatelja, oib ),
      contests ( naslov, institucija, adresa_primatelja, rok_prijave ),
      documents ( id, document_type, naziv_datoteke, redoslijed_ispisa )
    `)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (statusSlanja) query = query.eq('status_slanja', statusSlanja);
  if (statusPlacanja) query = query.eq('status_placanja', statusPlacanja);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { application_id, status_slanja, tracking_code } = body;

  if (!application_id) {
    return NextResponse.json({ error: 'Nedostaje ID prijave' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (status_slanja) updates.status_slanja = status_slanja;
  if (tracking_code !== undefined) updates.tracking_code = tracking_code;
  if (status_slanja === 'poslano') updates.sent_at = new Date().toISOString();
  if (status_slanja === 'uruceno') updates.uruceno_at = new Date().toISOString();

  const svc = createServiceClient();
  const { data, error } = await svc
    .from('applications')
    .update(updates as never)
    .eq('id', application_id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (status_slanja === 'poslano' && data) {
    const { data: full } = await svc
      .from('applications')
      .select('users ( email, ime, prezime ), contests ( naslov, institucija )')
      .eq('id', application_id)
      .single();

    if (full) {
      const row = full as unknown as {
        users: { email: string; ime: string; prezime: string } | null;
        contests: { naslov: string; institucija: string } | null;
      };
      const u = row.users;
      const c = row.contests;
      if (u?.email && c) {
        sendApplicationShipped({
          to: u.email, ime: u.ime, prezime: u.prezime,
          contestName: c.naslov, institucija: c.institucija, applicationId: application_id,
        }).catch(e => console.error('Greška slanja emaila:', e?.message ?? e));
      }
    }
  }

  return NextResponse.json(data);
}
