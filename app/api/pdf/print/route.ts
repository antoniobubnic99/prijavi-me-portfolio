import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { sendPrintJob } from '@/lib/printnode';
import { NextRequest, NextResponse } from 'next/server';
import type { Contest } from '@/types/database';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let applicationId: string;
  let copies = 1;
  try {
    const body = await req.json();
    applicationId = body.application_id;
    if (!applicationId) throw new Error();
    if (body.copies && Number.isInteger(body.copies) && body.copies >= 1 && body.copies <= 10) {
      copies = body.copies;
    }
  } catch {
    return NextResponse.json({ error: 'Nedostaje ID prijave' }, { status: 400 });
  }

  const svc = createServiceClient();

  const { data: app } = await svc
    .from('applications')
    .select('final_pdf_path, contests ( naslov )')
    .eq('id', applicationId)
    .single();

  const appRow = app as unknown as { final_pdf_path: string | null; contests: Contest | null } | null;
  if (!appRow?.final_pdf_path) {
    return NextResponse.json(
      { error: 'Finalni PDF nije spreman. Molimo pričekajte nakon plaćanja.' },
      { status: 404 },
    );
  }

  const contestName = appRow.contests?.naslov ?? applicationId;

  const { data: fileData, error: dlError } = await svc.storage
    .from('final-pdfs-private')
    .download(appRow.final_pdf_path);

  if (dlError || !fileData) {
    console.error('Greška preuzimanja iz storagea:', dlError);
    return NextResponse.json({ error: 'Greška pri preuzimanju PDFa' }, { status: 500 });
  }

  const base64 = Buffer.from(await fileData.arrayBuffer()).toString('base64');

  let printJobId: number;
  try {
    printJobId = await sendPrintJob(base64, `Prijava — ${contestName}`, copies);
  } catch (err) {
    console.error('Greška PrintNode:', err);
    return NextResponse.json({ error: 'Greška pri slanju na printer' }, { status: 500 });
  }

  await svc.from('audit_log').insert({
    actor_id: auth.user.id,
    action: 'print',
    application_id: applicationId,
    ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? null,
    metadata: { print_job_id: printJobId },
  } as never);

  return NextResponse.json({ success: true, print_job_id: printJobId });
}
