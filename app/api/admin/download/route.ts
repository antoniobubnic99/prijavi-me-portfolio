import { requireAdmin } from '@/lib/auth-helpers';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const path = req.nextUrl.searchParams.get('path');
  const bucket = req.nextUrl.searchParams.get('bucket') ?? 'documents-private';
  if (!path) return NextResponse.json({ error: 'Nedostaje putanja' }, { status: 400 });

  const ALLOWED_BUCKETS = ['documents-private', 'final-pdfs-private'];
  if (!ALLOWED_BUCKETS.includes(bucket)) {
    return NextResponse.json({ error: 'Nevaljani bucket' }, { status: 400 });
  }

  if (path.includes('..') || path.startsWith('/')) {
    return NextResponse.json({ error: 'Nevaljana putanja' }, { status: 400 });
  }

  const svc = createServiceClient();
  const { data: fileData, error } = await svc.storage.from(bucket).download(path);

  if (error || !fileData) return NextResponse.json({ error: 'Datoteka nije pronađena' }, { status: 404 });

  const rawFilename = path.split('/').pop() ?? 'dokument';
  const safeFilename = rawFilename.replace(/[^\w.\-]/g, '_').substring(0, 200);
  const encodedFilename = encodeURIComponent(safeFilename);

  try {
    await svc.from('audit_log').insert({
      actor_id: auth.user.id,
      action: 'download',
      application_id: null,
      ip_address: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      metadata: { path, bucket },
    } as never);
  } catch (e) {
    console.error('[admin/download] audit_log insert failed:', e);
  }

  const buffer = Buffer.from(await fileData.arrayBuffer());

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': fileData.type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
