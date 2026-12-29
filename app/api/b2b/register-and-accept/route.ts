import { createServiceClient } from '@/lib/supabase/server';
import { verifyInviteToken } from '@/lib/b2b';
import { checkRateLimit } from '@/lib/rate-limit';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'unknown';
  const rl = await checkRateLimit(`b2b-register:${ip}`, 10);
  if (!rl.allowed) return NextResponse.json({ error: 'Previse zahtjeva' }, { status: 429 });

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { token, password } = body as Record<string, unknown>;

  if (!token || typeof token !== 'string') {
    return NextResponse.json({ error: 'Nedostaje token.' }, { status: 400 });
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    return NextResponse.json({ error: 'Lozinka mora imati najmanje 8 znakova.' }, { status: 422 });
  }

  const payload = verifyInviteToken(token);
  if (!payload || payload.exp < Date.now()) {
    return NextResponse.json({ error: 'Pozivnica je nevažeća ili je istekla.' }, { status: 400 });
  }

  const svc = createServiceClient();

  const { data: newUser, error: createError } = await svc.auth.admin.createUser({
    email: payload.email,
    password,
    email_confirm: true,
  });

  if (createError) {
    const msg = createError.message.toLowerCase();
    if (msg.includes('already been registered') || msg.includes('already exists') || msg.includes('user already')) {
      return NextResponse.json(
        { error: 'Račun s ovom e-mail adresom već postoji. Prijavite se s postojećom lozinkom.' },
        { status: 409 }
      );
    }
    console.error('register-and-accept createUser error:', createError);
    return NextResponse.json({ error: 'Greška pri kreiranju računa.' }, { status: 500 });
  }

  const userId = newUser.user.id;

  const { data: existing } = await svc
    .from('organization_members')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (!existing) {
    const { error: memberError } = await svc
      .from('organization_members')
      .insert({ org_id: payload.orgId, user_id: userId, role: payload.role ?? 'agent' } as never);

    if (memberError) {
      console.error('register-and-accept insert member error:', memberError);
      return NextResponse.json({ error: 'Greška pri pridruživanju organizaciji.' }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
