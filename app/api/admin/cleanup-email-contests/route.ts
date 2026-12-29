import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const EMAIL_REGEX = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/;

export async function POST(req: NextRequest) {
  const auth = req.headers.get('Authorization');
  if (!isCronAuthorized(auth)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceClient();

  const { data: rawContests, error } = await supabase
    .from('contests')
    .select('id, institucija, izvor, tekst_natjecaja, uvjeti')
    .eq('aktivan', true);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const contests = (rawContests ?? []) as unknown as Array<{
    id: string; institucija: string; izvor: string;
    tekst_natjecaja: string | null; uvjeti: string | null;
  }>;

  if (!contests.length) return NextResponse.json({ deactivated: 0, message: 'Nema natječaja' });

  const toDeactivate: string[] = [];

  for (const c of contests) {
    const combined = [c.tekst_natjecaja, c.uvjeti].filter(Boolean).join(' ');
    if (combined && EMAIL_REGEX.test(combined)) {
      toDeactivate.push(c.id);
    }
  }

  if (!toDeactivate.length) {
    return NextResponse.json({ deactivated: 0, message: 'Nema natječaja s e-mailom' });
  }

  const { error: updError } = await supabase
    .from('contests')
    .update({ aktivan: false } as never)
    .in('id', toDeactivate);

  if (updError) return NextResponse.json({ error: updError.message }, { status: 500 });

  return NextResponse.json({ deactivated: toDeactivate.length, total: contests.length });
}
