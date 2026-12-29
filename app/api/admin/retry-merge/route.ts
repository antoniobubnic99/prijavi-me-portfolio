import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { buildFinalPdf } from '@/lib/buildFinalPdf';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { application_id } = await req.json();
  if (!application_id) {
    return NextResponse.json({ error: 'Nedostaje ID prijave' }, { status: 400 });
  }

  const svc = createServiceClient();
  const { data: rawApp } = await svc
    .from('applications')
    .select('status_placanja')
    .eq('id', application_id)
    .single();

  const app = rawApp as unknown as { status_placanja: string } | null;
  if (!app || app.status_placanja !== 'paid') {
    return NextResponse.json({ error: 'Prijava nije pronađena ili nije plaćena' }, { status: 404 });
  }

  const result = await buildFinalPdf(application_id);
  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({ success: true, path: result.path });
}
