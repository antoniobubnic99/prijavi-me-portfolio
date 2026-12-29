import { createServiceClient } from '@/lib/supabase/server';
import { sendContestAlert } from '@/lib/email';
import { sendSms } from '@/lib/sms';
import type { ContestAlert } from '@/types/database';

export interface NewContest {
  id: string;
  naslov: string;
  institucija: string;
  lokacija: string | null;
  vrsta_ugovora: string | null;
  tekst_natjecaja: string | null;
  rok_prijave: string | null;
  izvor_link: string | null;
}

export async function checkAndSendAlerts(newContests: NewContest[]): Promise<void> {
  if (newContests.length === 0) return;

  const svc = createServiceClient();

  const { data: alertRows, error } = await svc
    .from('contest_alerts')
    .select('id, user_id, lokacija, vrsta_ugovora, kljucne_rijeci, channel, institucija, users(email, sms_phone)')
    .eq('aktivan', true);

  if (error || !alertRows?.length) return;

  type AlertWithUser = ContestAlert & { users: { email: string; sms_phone: string | null } | null };
  const alerts = alertRows as unknown as AlertWithUser[];

  // Batch-check subscriptions for all users that want SMS — avoids N separate DB calls
  const smsUserIds = alerts
    .filter(a => {
      const ch = a.channel ?? 'email';
      return (ch === 'sms' || ch === 'both') && !!a.users?.sms_phone;
    })
    .map(a => a.user_id);

  const activeSubIds = new Set<string>();
  if (smsUserIds.length > 0) {
    const { data: subRows } = await svc
      .from('user_subscriptions')
      .select('user_id')
      .in('user_id', smsUserIds)
      .in('status', ['active', 'trialing']);
    for (const row of subRows ?? []) {
      activeSubIds.add((row as { user_id: string }).user_id);
    }
  }

  for (const alert of alerts) {
    const email = alert.users?.email;
    if (!email) continue;

    const matched = newContests.filter(c => matchesAlert(c, alert));
    if (matched.length === 0) continue;

    const channel = alert.channel ?? 'email';
    const wantsSms = channel === 'sms' || channel === 'both';
    const wantsEmail = channel === 'email' || channel === 'both';

    const smsAllowed = wantsSms && !!alert.users?.sms_phone && activeSubIds.has(alert.user_id);

    for (const contest of matched) {
      if (wantsEmail) {
        sendContestAlert({
          to: email,
          contestName: contest.naslov,
          institucija: contest.institucija,
          lokacija: contest.lokacija,
          vrstaUgovora: contest.vrsta_ugovora,
          rokPrijave: contest.rok_prijave,
          izvorLink: contest.izvor_link,
          contestId: contest.id,
        }).catch((e: unknown) => console.error('[Alerts] Email failed:', email, e instanceof Error ? e.message : String(e)));
      }

      if (smsAllowed) {
        const phone = alert.users!.sms_phone!;
        const msg = `Novi natječaj: ${contest.naslov} — ${contest.institucija}. Rok: ${contest.rok_prijave ?? 'N/A'}. ${process.env.NEXT_PUBLIC_APP_URL}/contests/${contest.id}`;
        sendSms(phone, msg).catch((e: unknown) => console.error('[Alerts] SMS failed:', phone, e instanceof Error ? e.message : String(e)));
      }
    }
  }
}

export function matchesAlert(contest: NewContest, alert: ContestAlert): boolean {
  if (alert.lokacija) {
    const contestLokacija = (contest.lokacija ?? '').toLowerCase();
    if (!contestLokacija.includes(alert.lokacija.toLowerCase())) return false;
  }

  if (alert.vrsta_ugovora) {
    if (contest.vrsta_ugovora !== alert.vrsta_ugovora) return false;
  }

  if (alert.institucija) {
    if (!contest.institucija.toLowerCase().includes(alert.institucija.toLowerCase())) return false;
  }

  if (alert.kljucne_rijeci) {
    const keywords = alert.kljucne_rijeci
      .split(/[,;]+/)
      .map(k => k.trim().toLowerCase())
      .filter(k => k.length > 1);

    if (keywords.length > 0) {
      const searchText = [
        contest.naslov,
        contest.institucija,
        contest.tekst_natjecaja ?? '',
      ].join(' ').toLowerCase();

      if (!keywords.some(kw => searchText.includes(kw))) return false;
    }
  }

  return true;
}
