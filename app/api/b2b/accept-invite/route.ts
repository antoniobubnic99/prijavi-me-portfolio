import { requireUser } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { verifyInviteToken } from '@/lib/b2b';
import { checkRateLimit } from '@/lib/rate-limit';
import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'unknown';
  const rl = await checkRateLimit(`b2b-invite:${ip}`, 10);
  if (!rl.allowed) return NextResponse.json({ error: 'Previse zahtjeva' }, { status: 429 });

  const token = req.nextUrl.searchParams.get('token');
  if (!token) {
    return NextResponse.redirect(new URL('/?invite=invalid', req.url));
  }

  const payload = verifyInviteToken(token);
  if (!payload || payload.exp < Date.now()) {
    return NextResponse.redirect(new URL('/?invite=expired', req.url));
  }

  const auth = await requireUser();
  if (!auth.ok) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', `/b2b/accept?token=${token}`);
    return NextResponse.redirect(loginUrl);
  }

  if (auth.user.email?.toLowerCase() !== payload.email.toLowerCase()) {
    return NextResponse.redirect(new URL('/?invite=mismatch', req.url));
  }

  const svc = createServiceClient();

  const tokenHash = createHash('sha256').update(token).digest('hex');

  // Atomično zauzmi invite — sprječava race condition gdje dva istovremena zahtjeva
  // oba prođu provjeru "nije korišten" pa oba upišu člana
  const { data: claimed } = await svc
    .from('org_invites')
    .update({ accepted_at: new Date().toISOString() } as never)
    .eq('token_hash', tokenHash)
    .is('accepted_at', null)
    .select('id')
    .maybeSingle() as { data: { id: string } | null };

  if (!claimed) {
    return NextResponse.redirect(new URL('/?invite=used', req.url));
  }

  const { data: existing } = await svc
    .from('organization_members')
    .select('id')
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!existing) {
    const { error } = await svc
      .from('organization_members')
      .insert({ org_id: payload.orgId, user_id: auth.user.id, role: payload.role ?? 'agent' } as never);

    if (error) {
      console.error('Accept invite error:', error);
      // Vrati invite u stanje "nije korišten" ako insert člana padne
      await svc.from('org_invites').update({ accepted_at: null } as never).eq('id', claimed.id);
      return NextResponse.redirect(new URL('/?invite=error', req.url));
    }
  }

  return NextResponse.redirect(new URL('/dashboard?joined=1', req.url));
}
