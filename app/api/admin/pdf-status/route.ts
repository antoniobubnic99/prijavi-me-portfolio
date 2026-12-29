import { requireAdmin } from '@/lib/auth-helpers';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Nedostaje ID' }, { status: 400 });

  const { data } = await auth.supabase
    .from('applications')
    .select('final_pdf_path')
    .eq('id', id)
    .single();

  return NextResponse.json({ ready: !!data?.final_pdf_path });
}
