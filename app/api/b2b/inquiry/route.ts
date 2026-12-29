import { sendB2BInquiry } from '@/lib/email';
import { checkRateLimit } from '@/lib/rate-limit';
import { NextRequest, NextResponse } from 'next/server';

const PLANS = ['Starter', 'Pro', 'Enterprise'];

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') ?? 'unknown';
  const rl = await checkRateLimit(`b2b-inquiry:${ip}`, 5);
  if (!rl.allowed) return NextResponse.json({ error: 'Previše zahtjeva' }, { status: 429 });

  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { tvrtka, email, plan, poruka } = body as Record<string, unknown>;

  if (!tvrtka || typeof tvrtka !== 'string' || tvrtka.trim().length < 2)
    return NextResponse.json({ error: 'Unesite naziv tvrtke.' }, { status: 422 });
  if (!email || typeof email !== 'string' || !email.includes('@'))
    return NextResponse.json({ error: 'Neispravna email adresa.' }, { status: 422 });
  if (!plan || !PLANS.includes(plan as string))
    return NextResponse.json({ error: 'Odaberite plan.' }, { status: 422 });

  await sendB2BInquiry({
    tvrtka: (tvrtka as string).trim(),
    email: (email as string).trim(),
    plan: plan as string,
    poruka: typeof poruka === 'string' ? poruka.trim() : undefined,
  });

  return NextResponse.json({ ok: true });
}
