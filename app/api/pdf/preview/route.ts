import { requireUser } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { mergePdfs, textToPdf } from '@/lib/pdf';
import mammoth from 'mammoth';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const applicationId = searchParams.get('application_id');
  if (!applicationId) return NextResponse.json({ error: 'Nedostaje ID prijave' }, { status: 400 });

  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  // Provjeri da prijava pripada korisniku
  const { data: app } = await auth.supabase
    .from('applications')
    .select('id, status_placanja')
    .eq('id', applicationId)
    .eq('user_id', auth.user.id)
    .is('deleted_at', null)
    .single();

  if (!app) return NextResponse.json({ error: 'Prijava nije pronađena' }, { status: 404 });

  const svc = createServiceClient();

  const { data: docs } = await svc
    .from('documents')
    .select('storage_path, document_type, redoslijed_ispisa, naziv_datoteke')
    .eq('application_id', applicationId)
    .is('deleted_at', null)
    .order('redoslijed_ispisa', { ascending: true });

  if (!docs?.length) return NextResponse.json({ error: 'Nema dokumenata' }, { status: 422 });

  const pdfBuffers: ArrayBuffer[] = [];
  const typedDocs = docs as unknown as Array<{ storage_path: string; document_type: string }>;

  for (const doc of typedDocs) {
    const { data: fileData, error: dlError } = await svc.storage
      .from('documents-private')
      .download(doc.storage_path);

    if (dlError || !fileData) continue;

    if (doc.storage_path.toLowerCase().endsWith('.docx')) {
      try {
        const wordBuffer = await fileData.arrayBuffer();
        const { value: text } = await mammoth.extractRawText({ buffer: Buffer.from(wordBuffer) });
        const wordPdfBytes = await textToPdf(text);
        pdfBuffers.push(wordPdfBytes.buffer as ArrayBuffer);
      } catch {
        // Preskoči neuspješnu konverziju
      }
    } else {
      pdfBuffers.push(await fileData.arrayBuffer());
    }
  }

  if (!pdfBuffers.length) return NextResponse.json({ error: 'Nije moguće generirati preview' }, { status: 422 });

  let finalBytes: Uint8Array;
  if (pdfBuffers.length === 1) {
    finalBytes = new Uint8Array(pdfBuffers[0]);
  } else {
    finalBytes = await mergePdfs(pdfBuffers);
  }

  return new NextResponse(finalBytes.buffer as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="preview_${applicationId}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
