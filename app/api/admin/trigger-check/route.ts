import { requireAdmin } from '@/lib/auth-helpers';
import { runCompletenessCheck } from '@/lib/completeness-check';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { application_id } = await req.json();
  if (!application_id) {
    return NextResponse.json({ error: 'Nedostaje application_id.' }, { status: 400 });
  }

  try {
    await runCompletenessCheck(application_id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('trigger-check failed:', msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
