import { createServiceClient } from '@/lib/supabase/server';
import { generateCoverPage, generateEnvelopePage, mergePdfs, htmlToPdf } from '@/lib/pdf';
import mammoth from 'mammoth';
import type { User, Contest, Document } from '@/types/database';

function sanitizeMammothHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\s+on\w+="[^"]*"/gi, '')
    .replace(/\s+on\w+='[^']*'/gi, '')
    .replace(/href\s*=\s*["']javascript:[^"']*["']/gi, 'href="#"');
}

export async function buildFinalPdf(
  applicationId: string
): Promise<{ path: string } | { error: string }> {
  const svc = createServiceClient();

  const { data: app } = await svc
    .from('applications')
    .select('id, client_ime, client_prezime, client_oib, users(ime, prezime, adresa_posiljatelja, oib), contests(naslov, institucija, adresa_primatelja, napomena_kuverte)')
    .eq('id', applicationId)
    .single();

  if (!app) return { error: 'Aplikacija nije pronadena' };

  type AppRow = {
    client_ime: string | null;
    client_prezime: string | null;
    client_oib: string | null;
    users: User;
    contests: Contest & { napomena_kuverte: string | null };
  };
  const appRow = app as unknown as AppRow;
  const appUser = appRow.users;
  const contest = appRow.contests;

  // B2B: klijentski podaci na naslovnici umjesto agentovih ako su postavljeni
  const senderName = appRow.client_ime
    ? `${appRow.client_ime} ${appRow.client_prezime ?? ''}`.trim()
    : `${appUser.ime} ${appUser.prezime}`;
  const senderOib = appRow.client_oib ?? appUser.oib ?? '';

  const { data: docs } = await svc
    .from('documents')
    .select('storage_path, document_type, redoslijed_ispisa')
    .eq('application_id', applicationId)
    .is('deleted_at', null)
    .order('redoslijed_ispisa', { ascending: true });

  if (!docs?.length) return { error: 'Nema dokumenata' };

  const coverBytes = await generateCoverPage({
    senderName,
    senderAddress: appUser.adresa_posiljatelja ?? '',
    senderOib,
    recipientName: contest.institucija,
    recipientAddress: contest.adresa_primatelja,
    contestName: contest.naslov,
  });

  const pdfBuffers: ArrayBuffer[] = [coverBytes.buffer as ArrayBuffer];
  const failedDocs: string[] = [];

  for (const doc of docs as Document[]) {
    const { data: fileData, error: dlError } = await svc.storage
      .from('documents-private')
      .download(doc.storage_path);

    if (dlError || !fileData) {
      console.error('Download failed:', doc.storage_path, dlError);
      failedDocs.push(doc.storage_path.split('/').pop() ?? doc.storage_path);
      continue;
    }

    if (doc.storage_path.endsWith('.docx')) {
      try {
        const wordBuffer = await fileData.arrayBuffer();
        const MAMMOTH_TIMEOUT_MS = 30_000;
        const { value: html } = await Promise.race([
          mammoth.convertToHtml({ buffer: Buffer.from(wordBuffer) }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('DOCX konverzija prekoracila timeout')), MAMMOTH_TIMEOUT_MS)
          ),
        ]);
        const wordPdfBytes = await htmlToPdf(sanitizeMammothHtml(html));
        pdfBuffers.push(wordPdfBytes.buffer as ArrayBuffer);
      } catch (e) {
        console.error('Word conversion failed:', doc.storage_path, e);
        failedDocs.push(doc.storage_path.split('/').pop() ?? doc.storage_path);
      }
    } else {
      pdfBuffers.push(await fileData.arrayBuffer());
    }
  }

  if (failedDocs.length > 0) {
    return { error: `Nije moguce obraditi ${failedDocs.length} dokument(e): ${failedDocs.join(', ')}` };
  }

  if (pdfBuffers.length < 2) return { error: 'Nije moguce obraditi dokumente' };

  const MAX_MERGE_BYTES = 40 * 1024 * 1024; // 40MB — Vercel serverless limit
  const totalBytes = pdfBuffers.reduce((sum, buf) => sum + buf.byteLength, 0);
  if (totalBytes > MAX_MERGE_BYTES) {
    const totalMb = (totalBytes / 1024 / 1024).toFixed(1);
    return {
      error: `PREVELIKO: Ukupna veličina dokumenata je ${totalMb}MB (limit 40MB). Preuzmite dokumente zasebno iz admin panela i pošaljite ih ručno.`,
    };
  }

  const envelopeBytes = await generateEnvelopePage({
    senderName,
    senderAddress: appUser.adresa_posiljatelja ?? '',
    senderOib,
    recipientName: contest.institucija,
    recipientAddress: contest.adresa_primatelja,
    contestName: contest.naslov,
    envelopeNote: contest.napomena_kuverte ?? undefined,
  });
  pdfBuffers.push(envelopeBytes.buffer as ArrayBuffer);

  const finalBytes = await mergePdfs(pdfBuffers);
  const finalPath = `final/final_prijava_${applicationId}.pdf`;

  const { error: uploadError } = await svc.storage
    .from('final-pdfs-private')
    .upload(finalPath, finalBytes, { contentType: 'application/pdf', upsert: true });

  if (uploadError) return { error: 'Upload greska: ' + uploadError.message };

  await svc.from('applications').update({ final_pdf_path: finalPath } as never).eq('id', applicationId);

  return { path: finalPath };
}
