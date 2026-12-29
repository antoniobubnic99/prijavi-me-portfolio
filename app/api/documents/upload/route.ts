import { requireUser } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { PDFDocument } from 'pdf-lib';
import { NextRequest, NextResponse } from 'next/server';
import {
  hasPdfMagicBytes,
  hasDocxMagicBytes,
  isValidDocxBuffer,
  estimateDocxPages,
  isSupportedFileType,
  MAX_FILE_BYTES,
  MAX_PAGES,
} from '@/lib/pdf-validation';

const MAX_DOCS_PER_APPLICATION = 20;

const VALID_DOCUMENT_TYPES = [
  'zivotopis', 'motivacijsko_pismo', 'domovnica', 'rodni_list',
  'osobna_iskaznica', 'diploma', 'svjedodzba', 'potvrda_o_nekaznjivosti',
  'potvrda_radnog_staza', 'elektronicki_zapis_hzmo', 'certifikat_jezika',
  'vozacka_dozvola', 'uvjerenje_o_zdravlju', 'preporuka', 'izjava', 'ostalo',
] as const;

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimit(`upload:${auth.user.id}`, 20);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Previse zahtjeva. Pokusajte ponovo za sat vremena.' }, { status: 429 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Neispravni podaci forme' }, { status: 400 });
  }

  const file = formData.get('file') as File | null;
  const applicationId = formData.get('application_id') as string | null;
  const documentType = (formData.get('document_type') as string | null) ?? 'ostalo';

  if (!file || !applicationId) {
    return NextResponse.json({ error: 'Nedostaje datoteka ili ID prijave' }, { status: 400 });
  }

  if (!(VALID_DOCUMENT_TYPES as readonly string[]).includes(documentType)) {
    return NextResponse.json({ error: 'Neispravni tip dokumenta.' }, { status: 422 });
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: 'Dokument ne smije biti veci od 10 MB.' }, { status: 422 });
  }

  if (!isSupportedFileType(file.type, file.name)) {
    return NextResponse.json({ error: 'Dozvoljeni su PDF i Word (.docx) dokumenti.' }, { status: 422 });
  }

  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isDocx =
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.name.toLowerCase().endsWith('.docx');

  const { data: app } = await auth.supabase
    .from('applications')
    .select('id')
    .eq('id', applicationId)
    .eq('user_id', auth.user.id)
    .is('deleted_at', null)
    .single();

  if (!app) {
    return NextResponse.json({ error: 'Prijava nije pronadena' }, { status: 404 });
  }

  const service = createServiceClient();

  const { count } = await service
    .from('documents')
    .select('id', { count: 'exact', head: true })
    .eq('application_id', applicationId)
    .is('deleted_at', null);

  if ((count ?? 0) >= MAX_DOCS_PER_APPLICATION) {
    return NextResponse.json({ error: `Maksimalno ${MAX_DOCS_PER_APPLICATION} dokumenata po prijavi.` }, { status: 422 });
  }

  const buffer = await file.arrayBuffer();
  const header = new Uint8Array(buffer.slice(0, 4));

  if (isPdf && !hasPdfMagicBytes(header)) {
    return NextResponse.json({ error: 'Datoteka nije validan PDF.' }, { status: 422 });
  }
  if (isDocx && (!hasDocxMagicBytes(header) || !isValidDocxBuffer(buffer))) {
    return NextResponse.json({ error: 'Datoteka nije validan Word dokument.' }, { status: 422 });
  }

  let pageCount = 1;

  if (isPdf) {
    try {
      const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
      pageCount = pdfDoc.getPageCount();
      if (pageCount === 0) return NextResponse.json({ error: 'PDF nema stranica.' }, { status: 422 });
      if (pageCount > MAX_PAGES) {
        return NextResponse.json({ error: `PDF ima previse stranica (${pageCount}). Maksimalno ${MAX_PAGES}.` }, { status: 422 });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.toLowerCase().includes('encrypt')) {
        return NextResponse.json({ error: 'PDF je enkriptiran. Uklonite zastitu lozinkom prije uploada.' }, { status: 422 });
      }
      return NextResponse.json({ error: 'PDF je ostecen ili nije citljiv.' }, { status: 422 });
    }
  } else {
    pageCount = estimateDocxPages(file.size);
    if (pageCount > MAX_PAGES) {
      return NextResponse.json({ error: `Dokument je prevelik (procijenjeno ${pageCount} stranica). Maksimalno ${MAX_PAGES}.` }, { status: 422 });
    }
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._\-]/g, '_').substring(0, 100);
  const storagePath = `${auth.user.id}/${applicationId}/${Date.now()}_${safeName}`;
  const contentType = isDocx
    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : 'application/pdf';

  const { error: storageError } = await service.storage
    .from('documents-private')
    .upload(storagePath, Buffer.from(buffer), { contentType });

  if (storageError) {
    console.error('[upload] Storage error:', storageError.message);
    return NextResponse.json({ error: 'Upload nije uspio. Pokušajte ponovo.' }, { status: 500 });
  }

  const { data: existingDocs } = await service
    .from('documents')
    .select('redoslijed_ispisa')
    .eq('application_id', applicationId)
    .is('deleted_at', null)
    .order('redoslijed_ispisa', { ascending: false })
    .limit(1);

  const existingTyped = (existingDocs ?? []) as unknown as Array<{ redoslijed_ispisa: number }>;
  const nextOrder = existingTyped[0]?.redoslijed_ispisa != null
    ? existingTyped[0].redoslijed_ispisa + 1
    : 0;

  const { data: docRecord, error: dbError } = await service
    .from('documents')
    .insert({
      application_id: applicationId,
      storage_path: storagePath,
      document_type: documentType,
      redoslijed_ispisa: nextOrder,
      naziv_datoteke: safeName,
      velicina_bytes: file.size,
      page_count: pageCount,
    } as never)
    .select()
    .single();

  if (dbError || !docRecord) {
    await service.storage.from('documents-private').remove([storagePath]);
    return NextResponse.json({ error: 'Greska pri snimanju zapisa dokumenta.' }, { status: 500 });
  }

  const docRow = docRecord as unknown as { id: string };
  return NextResponse.json({
    id: docRow.id,
    storage_path: storagePath,
    page_count: pageCount,
    naziv_datoteke: file.name,
    velicina_bytes: file.size,
    document_type: documentType,
    redoslijed_ispisa: nextOrder,
  });
}
