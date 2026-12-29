import { requireUser } from '@/lib/auth-helpers';
import { hasActiveSubscription } from '@/lib/subscriptions';
import { NextRequest, NextResponse } from 'next/server';

const VALID_VRSTA = ['Određeno', 'Neodređeno', 'Stručno osposobljavanje'];
const VALID_CHANNEL = ['email', 'sms', 'both'];
const FREE_ALERT_LIMIT = 2;

export async function GET(_req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from('contest_alerts')
    .select('id, lokacija, vrsta_ugovora, kljucne_rijeci, channel, institucija, aktivan, created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: 'Greška pri dohvatu alarma.' }, { status: 500 });

  return NextResponse.json({ alerts: data ?? [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Neispravni JSON.' }, { status: 400 });
  }

  const { lokacija, vrsta_ugovora, kljucne_rijeci, channel = 'email', institucija } = body as Record<string, unknown>;

  const hasLokacija = typeof lokacija === 'string' && lokacija.trim().length > 0;
  const hasVrsta = typeof vrsta_ugovora === 'string' && vrsta_ugovora.trim().length > 0;
  const hasKljucne = typeof kljucne_rijeci === 'string' && kljucne_rijeci.trim().length > 0;
  const hasInstitucija = typeof institucija === 'string' && institucija.trim().length > 0;

  if (!hasLokacija && !hasVrsta && !hasKljucne && !hasInstitucija) {
    return NextResponse.json(
      { error: 'Unesite barem jedan kriterij: lokacija, institucija, vrsta ugovora ili ključne riječi.' },
      { status: 422 },
    );
  }

  if (hasVrsta && !VALID_VRSTA.includes(vrsta_ugovora as string)) {
    return NextResponse.json({ error: 'Neispravna vrsta ugovora.' }, { status: 422 });
  }

  if (!VALID_CHANNEL.includes(channel as string)) {
    return NextResponse.json({ error: 'Neispravni kanal notifikacije.' }, { status: 422 });
  }

  const isPaid = await hasActiveSubscription(auth.user.id);

  if (!isPaid) {
    if (channel !== 'email') {
      return NextResponse.json(
        { error: 'SMS notifikacije dostupne su samo uz aktivnu pretplatu.' },
        { status: 403 },
      );
    }

    const { count } = await auth.supabase
      .from('contest_alerts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', auth.user.id)
      .eq('aktivan', true);

    if ((count ?? 0) >= FREE_ALERT_LIMIT) {
      return NextResponse.json(
        { error: `Besplatni plan dozvoljava najviše ${FREE_ALERT_LIMIT} aktivnih alarma. Pretplatite se za neograničene alarme.` },
        { status: 403 },
      );
    }
  }

  if (isPaid && (channel === 'sms' || channel === 'both')) {
    const { data: profileRaw } = await auth.supabase
      .from('users')
      .select('sms_phone')
      .eq('id', auth.user.id)
      .single();

    const profile = profileRaw as { sms_phone: string | null } | null;
    if (!profile?.sms_phone) {
      return NextResponse.json(
        { error: 'Dodajte broj mobitela u profilu da biste koristili SMS alarme.' },
        { status: 422 },
      );
    }
  }

  const { data, error } = await auth.supabase
    .from('contest_alerts')
    .insert({
      user_id: auth.user.id,
      lokacija: hasLokacija ? (lokacija as string).trim() : null,
      vrsta_ugovora: hasVrsta ? (vrsta_ugovora as string) : null,
      kljucne_rijeci: hasKljucne ? (kljucne_rijeci as string).trim() : null,
      channel,
      institucija: hasInstitucija ? (institucija as string).trim() : null,
    } as never)
    .select('id, lokacija, vrsta_ugovora, kljucne_rijeci, channel, institucija, aktivan, created_at')
    .single();

  if (error) return NextResponse.json({ error: 'Greška pri kreiranju alarma.' }, { status: 500 });

  return NextResponse.json({ alert: data }, { status: 201 });
}
