import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { buildFinalPdf } from '@/lib/buildFinalPdf';
import { runCompletenessCheck } from '@/lib/completeness-check';
import { sendAdminPdfFailed } from '@/lib/email';
import { issueRefundAndNotify } from '@/lib/refund';
import { NextRequest, NextResponse } from 'next/server';

const MAX_ATTEMPTS = 3;

type PdfJob = {
  id: string;
  application_id: string;
  stripe_event_id: string;
  attempts: number;
  applications: { include_completeness_check: boolean | null } | null;
};

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServiceClient();

  const { data: jobs, error: fetchError } = await supabase
    .from('pdf_build_jobs')
    .select('id, application_id, stripe_event_id, attempts, applications ( include_completeness_check )')
    .in('status', ['pending', 'failed'])
    .lt('attempts', MAX_ATTEMPTS)
    .order('created_at', { ascending: true })
    .limit(10);

  if (fetchError) {
    console.error('PDF queue fetch error:', fetchError);
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  if (!jobs?.length) {
    return NextResponse.json({ processed: 0, message: 'Nema pending PDF jobova' });
  }

  const results = { processed: 0, failed: 0, errors: [] as string[] };

  for (const jobRaw of jobs) {
    const job = jobRaw as unknown as PdfJob;

    const { error: lockError } = await supabase
      .from('pdf_build_jobs')
      .update({ status: 'processing', attempts: job.attempts + 1 } as never)
      .eq('id', job.id)
      .in('status', ['pending', 'failed']);

    if (lockError) {
      console.warn('PDF job already taken:', job.id);
      continue;
    }

    try {
      const pdfResult = await buildFinalPdf(job.application_id);

      if ('error' in pdfResult) {
        const isLastAttempt = job.attempts + 1 >= MAX_ATTEMPTS;

        await supabase
          .from('pdf_build_jobs')
          .update({
            status: isLastAttempt ? 'abandoned' : 'failed',
            error_message: pdfResult.error,
            processed_at: new Date().toISOString(),
          } as never)
          .eq('id', job.id);

        if (isLastAttempt) {
          await handleAbandoned(supabase, job.application_id, pdfResult.error);
        }

        results.failed++;
        results.errors.push(`${job.application_id}: ${pdfResult.error}`);
      } else {
        await supabase
          .from('pdf_build_jobs')
          .update({
            status: 'completed',
            error_message: null,
            processed_at: new Date().toISOString(),
          } as never)
          .eq('id', job.id);

        if (job.applications?.include_completeness_check) {
          runCompletenessCheck(job.application_id)
            .catch(e => console.error('Completeness check failed:', job.application_id, e?.message ?? e));
        }

        results.processed++;
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e);
      console.error('PDF build exception:', job.application_id, errMsg);

      const isLastAttempt = job.attempts + 1 >= MAX_ATTEMPTS;

      await supabase
        .from('pdf_build_jobs')
        .update({
          status: isLastAttempt ? 'abandoned' : 'failed',
          error_message: errMsg,
          processed_at: new Date().toISOString(),
        } as never)
        .eq('id', job.id);

      if (isLastAttempt) {
        await handleAbandoned(supabase, job.application_id, errMsg);
      }

      results.failed++;
      results.errors.push(`${job.application_id}: ${errMsg}`);
    }
  }

  return NextResponse.json({ ...results, timestamp: new Date().toISOString() });
}

// Čeka se do kraja: nakon odgovora Vercel može prekinuti funkciju usred povrata.
async function handleAbandoned(
  supabase: ReturnType<typeof createServiceClient>,
  applicationId: string,
  reason: string,
) {
  let note = reason;
  try {
    await issueRefundAndNotify(supabase, applicationId);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('Refund flow error:', msg);
    note = `${reason} | POVRAT NIJE POTVRĐEN, provjeri u Stripeu: ${msg}`;
  }
  await sendAdminPdfFailed({ applicationId, reason: note })
    .catch(e => console.error('Admin PDF failed email error:', e));
}
