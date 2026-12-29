import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { generateCoverPage, generateEnvelopePage, mergePdfs, textToPdf } from '@/lib/pdf';
import { NextRequest, NextResponse } from 'next/server';
import mammoth from 'mammoth';
import type { User, Contest, Document } from '@/types/database';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { application_id } = await req.json();
  const log: string[] = [];
  const svc = createServiceClient();

  try {
    log.push('1. Dohvaćam aplikaciju...');
    const { data: app, error: appErr } = await svc
      .from('applications')
      .select('id, status_placanja, users(ime, prezime, adresa_posiljatelja, oib), contests(naslov, institucija, adresa_primatelja)')
      .eq('id', application_id)
      .single();
    if (appErr || !app) {
      return NextResponse.json({ log, error: 'Aplikacija nije pronađena: ' + appErr?.message }, { status: 404 });
    }
    const appRow = app as unknown as { status_placanja: string; users: User; contests: Contest };
    log.push(`   OK — status: ${appRow.status_placanja}`);

    const appUser = appRow.users;
    const contest = appRow.contests;
    log.push(`   Korisnik: ${appUser?.ime} ${appUser?.prezime}`);
    log.push(`   Natječaj: ${contest?.naslov?.substring(0, 60)}`);

    log.push('2. Dohvaćam dokumente...');
    const { data: docs, error: docsErr } = await svc
      .from('documents')
      .select('storage_path, document_type, redoslijed_ispisa, naziv_datoteke')
      .eq('application_id', application_id)
      .is('deleted_at', null)
      .order('redoslijed_ispisa', { ascending: true });
    if (docsErr) return NextResponse.json({ log, error: 'Greška dohvata dokumenata: ' + docsErr.message }, { status: 500 });
    log.push(`   Pronađeno ${docs?.length ?? 0} dokumenata`);
    const docsTyped = (docs ?? []) as unknown as Array<{
      storage_path: string; document_type: string;
      redoslijed_ispisa: number; naziv_datoteke: string | null;
    }>;
    docsTyped.forEach(d => log.push(`   - ${d.storage_path} (${d.document_type})`));
    if (!docs?.length) return NextResponse.json({ log, error: 'Nema dokumenata' }, { status: 422 });

    log.push('3. Generiram naslovnicu (pdf-lib)...');
    const coverBytes = await generateCoverPage({
      senderName: `${appUser.ime} ${appUser.prezime}`,
      senderAddress: appUser.adresa_posiljatelja ?? '(nema adrese)',
      senderOib: appUser.oib ?? '',
      recipientName: contest.institucija,
      recipientAddress: contest.adresa_primatelja,
      contestName: contest.naslov,
    });
    log.push(`   OK — naslovnica: ${coverBytes.length} bytes`);

    const pdfBuffers: ArrayBuffer[] = [coverBytes.buffer as ArrayBuffer];

    for (const doc of docsTyped as unknown as Document[]) {
      log.push(`4. Preuzimam: ${doc.storage_path}`);
      const { data: fileData, error: dlErr } = await svc.storage
        .from('documents-private')
        .download(doc.storage_path);

      if (dlErr || !fileData) {
        log.push(`   GREŠKA download: ${dlErr?.message ?? 'nema podataka'}`);
        continue;
      }
      log.push(`   Download OK — ${(fileData.size / 1024).toFixed(0)} KB`);

      const isWord = doc.storage_path.endsWith('.docx');
      if (isWord) {
        log.push('   Konvertiram Word → PDF...');
        try {
          const wordBuffer = await fileData.arrayBuffer();
          const { value: text } = await mammoth.extractRawText({ buffer: Buffer.from(wordBuffer) });
          log.push(`   Tekst izvučen: ${text.length} znakova`);
          const wordPdfBytes = await textToPdf(text);
          pdfBuffers.push(wordPdfBytes.buffer as ArrayBuffer);
          log.push('   Word → PDF OK');
        } catch (e: unknown) {
          log.push(`   GREŠKA Word konverzija: ${e instanceof Error ? e.message : String(e)}`);
        }
      } else {
        pdfBuffers.push(await fileData.arrayBuffer());
        log.push('   PDF dodan direktno');
      }
    }

    log.push('5. Generiram stranicu omotnice...');
    const envelopeBytes = await generateEnvelopePage({
      senderName: `${appUser.ime} ${appUser.prezime}`,
      senderAddress: appUser.adresa_posiljatelja ?? '',
      senderOib: appUser.oib ?? '',
      recipientName: contest.institucija,
      recipientAddress: contest.adresa_primatelja,
      contestName: contest.naslov,
    });
    pdfBuffers.push(envelopeBytes.buffer as ArrayBuffer);
    log.push(`   OK — omotnica: ${envelopeBytes.length} bytes`);

    log.push(`6. Spajam ${pdfBuffers.length} PDF-ova...`);
    if (pdfBuffers.length < 2) {
      return NextResponse.json({ log, error: 'Nedovoljno PDF buffera za spajanje' }, { status: 500 });
    }

    const finalBytes = await mergePdfs(pdfBuffers);
    log.push(`   Merge OK — ${finalBytes.length} bytes`);

    const finalPath = `final/final_prijava_${application_id}.pdf`;
    log.push(`7. Uploadam na: final-pdfs-private/${finalPath}`);
    const { error: uploadErr } = await svc.storage
      .from('final-pdfs-private')
      .upload(finalPath, finalBytes, { contentType: 'application/pdf', upsert: true });
    if (uploadErr) return NextResponse.json({ log, error: 'Upload greška: ' + uploadErr.message }, { status: 500 });
    log.push('   Upload OK');

    await svc.from('applications').update({ final_pdf_path: finalPath } as never).eq('id', application_id);
    log.push('8. Baza ažurirana');

    return NextResponse.json({ success: true, log });
  } catch (e: unknown) {
    log.push(`IZNIMKA: ${e instanceof Error ? e.message : String(e)}`);
    return NextResponse.json({ log, error: String(e) }, { status: 500 });
  }
}
