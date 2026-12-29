import { requireUser } from '@/lib/auth-helpers';
import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  const { error } = await auth.supabase
    .from('contest_alerts')
    .delete()
    .eq('id', id)
    .eq('user_id', auth.user.id);

  if (error) return NextResponse.json({ error: 'Greška pri brisanju alarma.' }, { status: 500 });

  return NextResponse.json({ success: true });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { aktivan } = body as Record<string, unknown>;
  if (typeof aktivan !== 'boolean') {
    return NextResponse.json({ error: 'Polje aktivan mora biti boolean.' }, { status: 422 });
  }

  const { error } = await auth.supabase
    .from('contest_alerts')
    .update({ aktivan } as never)
    .eq('id', id)
    .eq('user_id', auth.user.id);

  if (error) return NextResponse.json({ error: 'Greška pri ažuriranju alarma.' }, { status: 500 });

  return NextResponse.json({ success: true });
}
