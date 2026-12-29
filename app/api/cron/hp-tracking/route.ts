import { isCronAuthorized } from '@/lib/secrets';
import { createServiceClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

// HP Hrvatska tracking API
async function checkHpDelivery(trackingCode: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://track.posta.hr/api/v1/shipment?barkod=${encodeURIComponent(trackingCode)}`,
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!res.ok) return false;

    const data = await res.json();
    // HP vraća niz statusa; tražimo isporuku ("delivered"/"uručeno" u statusnom kodu)
    const statuses: Array<{ statusCode?: string; status?: string; opis?: string }> =
      data?.statusi ?? data?.events ?? data?.items ?? [];

    return statuses.some(s => {
      const code = (s.statusCode ?? s.status ?? '').toString().toUpperCase();
      const desc = (s.opis ?? '').toString().toLowerCase();
      return (
        code.includes('DELIVERED') ||
        code.includes('URUČEN') ||
        code === 'DLV' ||
        desc.includes('uručen') ||
        desc.includes('preuzeto')
      );
    });
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!isCronAuthorized(authHeader)) {
    return NextResponse.json({ error: 'Neautoriziran pristup' }, { status: 401 });
  }

  const svc = createServiceClient();

  // Dohvati poslane prijave s tracking kodom koje još nisu označene kao uručene
  const { data: apps, error } = await svc
    .from('applications')
    .select('id, tracking_code')
    .eq('status_slanja', 'poslano')
    .not('tracking_code', 'is', null)
    .is('deleted_at', null)
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const appsTyped = (apps ?? []) as unknown as Array<{ id: string; tracking_code: string | null }>;
  if (!appsTyped.length) return NextResponse.json({ checked: 0, delivered: 0 });

  let delivered = 0;

  for (const app of appsTyped) {
    if (!app.tracking_code) continue;

    const isDelivered = await checkHpDelivery(app.tracking_code);
    if (!isDelivered) continue;

    await svc
      .from('applications')
      .update({ status_slanja: 'uruceno', uruceno_at: new Date().toISOString() } as never)
      .eq('id', app.id);

    delivered++;
  }

  return NextResponse.json({ checked: appsTyped.length, delivered });
}
