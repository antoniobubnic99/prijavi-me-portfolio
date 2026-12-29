import { requireUser } from '@/lib/auth-helpers';
import { NextRequest, NextResponse } from 'next/server';

const E164_HR = /^\+385[1-9]\d{7,8}$/;

export async function PATCH(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { sms_phone } = body as Record<string, unknown>;

  if (sms_phone !== null && sms_phone !== '') {
    if (typeof sms_phone !== 'string' || !E164_HR.test(sms_phone)) {
      return NextResponse.json(
        { error: 'Neispravni format broja. Koristite oblik +385XXXXXXXXX.' },
        { status: 422 },
      );
    }
  }

  const { error } = await auth.supabase
    .from('users')
    .update({ sms_phone: sms_phone || null } as never)
    .eq('id', auth.user.id);

  if (error) return NextResponse.json({ error: 'Greška pri spremanju broja.' }, { status: 500 });

  return NextResponse.json({ ok: true });
}
