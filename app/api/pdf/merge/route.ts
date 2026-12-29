import { createServiceClient } from '@/lib/supabase/server';
import { buildFinalPdf } from '@/lib/buildFinalPdf';
import { sendAdminPdfFailed } from '@/lib/email';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret || secret.length < 32) {
    console.error('INTERNAL_API_SECRET nije ispravno konfiguriran (min 32 znaka)');
    return NextResponse.json({ error: 'Pogrešna konfiguracija servera' }, { status: 500 });
  }
  if (req.headers.get('Authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Neautoriziran pristup' }, { status: 401 });
  }

  let applicationId: string;
  try {
    const body = await req.json();
    applicationId = body.application_id;
    if (!applicationId) throw new Error('missing application_id');
  } catch {
    return NextResponse.json({ error: 'Neispravno tijelo zahtjeva' }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: rawApp } = await supabase
    .from('applications')
    .select('status_placanja, final_pdf_path')
    .eq('id', applicationId)
    .is('deleted_at', null)
    .single();

  const app = rawApp as unknown as { status_placanja: string; final_pdf_path: string | null } | null;

  if (!app) return NextResponse.json({ error: 'Prijava nije pronađena' }, { status: 404 });
  if (app.status_placanja !== 'paid') return NextResponse.json({ error: 'Prijava nije plaćena' }, { status: 422 });

  if (app.final_pdf_path) {
    console.log('PDF merge: already done for', applicationId, '— skipping');
    return NextResponse.json({ success: true, path: app.final_pdf_path, cached: true });
  }

  const result = await buildFinalPdf(applicationId);
  if ('error' in result) {
    sendAdminPdfFailed({ applicationId, reason: result.error }).catch(() => {});
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({ success: true, path: result.path });
}
