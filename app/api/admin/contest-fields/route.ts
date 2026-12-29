import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const { contest_id, lokacija, vrsta_ugovora } = body;

  if (!contest_id) {
    return NextResponse.json({ error: 'Nedostaje ID natječaja' }, { status: 400 });
  }

  const updates: Record<string, string | null> = {};
  if ('lokacija' in body) updates.lokacija = lokacija ?? null;
  if ('vrsta_ugovora' in body) updates.vrsta_ugovora = vrsta_ugovora ?? null;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'Nema polja za ažuriranje' }, { status: 400 });
  }

  const svc = createServiceClient();
  const { data, error } = await svc
    .from('contests')
    .update(updates as never)
    .eq('id', contest_id)
    .select('id, lokacija, vrsta_ugovora')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
