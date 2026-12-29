import { getInviteSecret } from '@/lib/secrets';
import { requireUser } from '@/lib/auth-helpers';
import { sendOrgInvite } from '@/lib/email';
import { createServiceClient } from '@/lib/supabase/server';
import { createHmac, createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

const INVITE_TTL_MS = 48 * 60 * 60 * 1000;

function signToken(orgId: string, email: string): string {
  const secret = getInviteSecret();
  const payload = Buffer.from(JSON.stringify({ orgId, email, exp: Date.now() + INVITE_TTL_MS })).toString('base64url');
  const sig = createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { invite_email } = body as Record<string, unknown>;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!invite_email || typeof invite_email !== 'string' || !emailRegex.test(invite_email.trim())) {
    return NextResponse.json({ error: 'Neispravna email adresa.' }, { status: 422 });
  }

  const svc = createServiceClient();

  const { data: membershipRaw } = await svc
    .from('organization_members')
    .select('org_id, organizations ( id, name )')
    .eq('user_id', auth.user.id)
    .eq('role', 'owner')
    .maybeSingle();

  if (!membershipRaw) {
    return NextResponse.json({ error: 'Samo vlasnik organizacije može slati pozivnice.' }, { status: 403 });
  }

  const membership = membershipRaw as unknown as { org_id: string; organizations: { id: string; name: string } | null };
  const org = membership.organizations;
  if (!org) {
    return NextResponse.json({ error: 'Organizacija nije pronađena.' }, { status: 404 });
  }
  const token = signToken(org.id, invite_email.toLowerCase().trim());

  await sendOrgInvite({ to: invite_email.trim(), orgName: org.name, inviteToken: token });

  const tokenHash = createHash('sha256').update(token).digest('hex');
  await svc.from('org_invites').insert({
    org_id: org.id,
    invited_email: invite_email.toLowerCase().trim(),
    invited_by: auth.user.id,
    token_hash: tokenHash,
    expires_at: new Date(Date.now() + INVITE_TTL_MS).toISOString(),
  } as never).select('id').maybeSingle();

  return NextResponse.json({ ok: true });
}
