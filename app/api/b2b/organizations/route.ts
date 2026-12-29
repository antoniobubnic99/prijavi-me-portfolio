import { requireUser } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const OIB_RE = /^\d{11}$/;

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { name, email, adresa, oib } = body as Record<string, unknown>;

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return NextResponse.json({ error: 'Naziv organizacije je obavezan.' }, { status: 422 });
  }
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return NextResponse.json({ error: 'Neispravna email adresa organizacije.' }, { status: 422 });
  }
  if (oib && (typeof oib !== 'string' || !OIB_RE.test(oib))) {
    return NextResponse.json({ error: 'OIB mora imati 11 znamenki.' }, { status: 422 });
  }

  const { data: existing } = await auth.supabase
    .from('organization_members')
    .select('id')
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ error: 'Već ste član organizacije.' }, { status: 409 });
  }

  const svc = createServiceClient();

  const { data: org, error: orgErr } = await svc
    .from('organizations')
    .insert({
      name: (name as string).trim(),
      email: (email as string).trim().toLowerCase(),
      adresa: typeof adresa === 'string' ? adresa.trim() || null : null,
      oib: typeof oib === 'string' ? oib.trim() || null : null,
    } as never)
    .select('id, name')
    .single();

  if (orgErr || !org) {
    console.error('Org create error:', orgErr);
    return NextResponse.json({ error: 'Greška pri kreiranju organizacije.' }, { status: 500 });
  }

  const { error: memberErr } = await svc
    .from('organization_members')
    .insert({ org_id: (org as { id: string }).id, user_id: auth.user.id, role: 'owner' } as never);

  if (memberErr) {
    console.error('Member insert error:', memberErr);
    return NextResponse.json({ error: 'Greška pri dodavanju vlasnika.' }, { status: 500 });
  }

  return NextResponse.json({ org }, { status: 201 });
}
