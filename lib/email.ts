import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.RESEND_FROM_EMAIL ?? 'support@example.com';

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function h(s: string): string { return s.replace(/[&<>"']/g, c => ESC[c]); }

export async function sendPaymentConfirmation({
  to,
  ime,
  prezime,
  contestName,
  institucija,
  applicationId,
}: {
  to: string;
  ime: string;
  prezime: string;
  contestName: string;
  institucija: string;
  applicationId: string;
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn('RESEND_API_KEY nije postavljen — email nije poslan.');
    return;
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
  const datum = new Date().toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });

  await resend.emails.send({
    from: `Prijavi me na natječaj <${FROM}>`,
    to,
    subject: 'Potvrda plaćanja — Vaša prijava se obrađuje',
    html: `
<!DOCTYPE html>
<html lang="hr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#1d4ed8,#1e40af);padding:28px 32px;">
      <h1 style="color:#fff;margin:0;font-size:20px;font-weight:800;">Prijavi me na natječaj</h1>
    </div>
    <div style="padding:32px;">
      <p style="color:#1e293b;font-size:15px;margin:0 0 8px;">Poštovani/a <strong>${h(ime)} ${h(prezime)}</strong>,</p>
      <p style="color:#475569;font-size:14px;margin:0 0 24px;">
        Vaše plaćanje je uspješno obrađeno i vaša prijava na natječaj je primljena.
        Prijava će biti obrađena i poslana <strong>unutar 1 radnog dana</strong>.
      </p>

      <div style="background:#f1f5f9;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Natječaj</p>
        <p style="color:#0f172a;font-size:14px;font-weight:600;margin:0 0 12px;">${h(contestName)}</p>
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Institucija</p>
        <p style="color:#0f172a;font-size:14px;margin:0 0 12px;">${h(institucija)}</p>
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Datum plaćanja</p>
        <p style="color:#0f172a;font-size:14px;margin:0;">${datum}</p>
      </div>

      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:16px;margin-bottom:24px;">
        <p style="color:#1e40af;font-size:13px;margin:0;line-height:1.6;">
          <strong>Što slijedi?</strong><br>
          Vaše dokumente ćemo ispisati i poslati preporučenom poštom na adresu primatelja.
          Dobit ćete obavijest kada pošiljka bude predana na poštu.
        </p>
      </div>

      <a href="${appUrl}/applications"
         style="display:inline-block;background:#1d4ed8;color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">
        Pregledaj prijave
      </a>
    </div>
    <div style="padding:16px 32px;border-top:1px solid #e2e8f0;">
      <p style="color:#94a3b8;font-size:11px;margin:0;">
        Prijavi me na natječaj &mdash; Vaša dokumentacija, naša briga.<br>
        Dokumenti se brišu automatski 30 dana nakon dostave.
      </p>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}

export async function sendApplicationShipped({
  to,
  ime,
  prezime,
  contestName,
  institucija,
  applicationId,
}: {
  to: string;
  ime: string;
  prezime: string;
  contestName: string;
  institucija: string;
  applicationId: string;
}) {
  if (!process.env.RESEND_API_KEY) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
  const datum = new Date().toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });

  await resend.emails.send({
    from: `Prijavi me na natječaj <${FROM}>`,
    to,
    subject: `Vaša prijava je poslana — ${institucija}`,
    html: `
<!DOCTYPE html>
<html lang="hr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#1d4ed8,#1e40af);padding:28px 32px;">
      <h1 style="color:#fff;margin:0;font-size:20px;font-weight:800;">Prijava poslana poštom</h1>
    </div>
    <div style="padding:32px;">
      <p style="color:#1e293b;font-size:15px;margin:0 0 8px;">Poštovani/a <strong>${h(ime)} ${h(prezime)}</strong>,</p>
      <p style="color:#475569;font-size:14px;margin:0 0 24px;">
        Vaša prijava je ispisana i predana na poštu kao preporučena pošiljka.
      </p>

      <div style="background:#f1f5f9;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Natječaj</p>
        <p style="color:#0f172a;font-size:14px;font-weight:600;margin:0 0 12px;">${h(contestName)}</p>
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Primatelj</p>
        <p style="color:#0f172a;font-size:14px;margin:0 0 12px;">${h(institucija)}</p>
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Datum slanja</p>
        <p style="color:#0f172a;font-size:14px;margin:0;">${datum}</p>
      </div>

      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px;margin-bottom:24px;">
        <p style="color:#166534;font-size:13px;margin:0;line-height:1.6;">
          Dokumenti će biti uništeni 30 dana nakon što vaša prijava bude uručena.
        </p>
      </div>

      <a href="${appUrl}/applications"
         style="display:inline-block;background:#1d4ed8;color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">
        Pregledaj prijave
      </a>
    </div>
    <div style="padding:16px 32px;border-top:1px solid #e2e8f0;">
      <p style="color:#94a3b8;font-size:11px;margin:0;">
        Prijavi me na natječaj &mdash; Vaša dokumentacija, naša briga.
      </p>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}

export async function sendAdminPdfFailed({
  applicationId,
  reason,
}: {
  applicationId: string;
  reason: string;
}) {
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';

  await resend.emails.send({
    from: `Prijavi me na natječaj <${FROM}>`,
    to: process.env.ADMIN_EMAIL,
    subject: `⚠️ PDF greška — prijava ${applicationId}`,
    html: `
<!DOCTYPE html>
<html lang="hr">
<head><meta charset="UTF-8"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #fca5a5;">
    <div style="background:#dc2626;padding:20px 28px;">
      <h1 style="color:#fff;margin:0;font-size:17px;font-weight:800;">PDF generacija nije uspjela</h1>
    </div>
    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:14px;margin:0 0 16px;">
        Korisnik je platio ali PDF nije mogao biti generiran. Potrebna je ručna intervencija.
      </p>
      <div style="background:#fef2f2;border:1px solid #fca5a5;border-radius:10px;padding:16px;margin-bottom:24px;font-size:13px;">
        <p style="color:#64748b;margin:0 0 4px;text-transform:uppercase;font-size:10px;letter-spacing:.5px;">Application ID</p>
        <p style="color:#0f172a;font-weight:600;font-family:monospace;margin:0 0 12px;">${h(applicationId)}</p>
        <p style="color:#64748b;margin:0 0 4px;text-transform:uppercase;font-size:10px;letter-spacing:.5px;">Greška</p>
        <p style="color:#dc2626;margin:0;">${h(reason)}</p>
      </div>
      <a href="${appUrl}/admin"
         style="display:inline-block;background:#dc2626;color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">
        Idi na admin panel →
      </a>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}

export async function sendAdminNewApplication({
  ime,
  prezime,
  contestName,
  institucija,
  applicationId,
}: {
  ime: string;
  prezime: string;
  contestName: string;
  institucija: string;
  applicationId: string;
}) {
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';

  await resend.emails.send({
    from: `Prijavi me na natječaj <${FROM}>`,
    to: process.env.ADMIN_EMAIL,
    subject: `Nova prijava: ${ime} ${prezime} — ${institucija}`,
    html: `
<!DOCTYPE html>
<html lang="hr">
<head><meta charset="UTF-8"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#1d4ed8,#1e40af);padding:20px 28px;">
      <h1 style="color:#fff;margin:0;font-size:17px;font-weight:800;">Nova prijava stigla</h1>
    </div>
    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:15px;margin:0 0 20px;">
        <strong>${h(ime)} ${h(prezime)}</strong> se prijavio/la na natječaj.
      </p>
      <div style="background:#f1f5f9;border-radius:10px;padding:16px;margin-bottom:24px;font-size:13px;">
        <p style="color:#64748b;margin:0 0 4px;text-transform:uppercase;font-size:10px;letter-spacing:.5px;">Natječaj</p>
        <p style="color:#0f172a;font-weight:600;margin:0 0 12px;">${h(contestName)}</p>
        <p style="color:#64748b;margin:0 0 4px;text-transform:uppercase;font-size:10px;letter-spacing:.5px;">Institucija</p>
        <p style="color:#0f172a;margin:0;">${h(institucija)}</p>
      </div>
      <a href="${appUrl}/admin#${h(applicationId)}"
         style="display:inline-block;background:#1d4ed8;color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">
        Idi na ispis →
      </a>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}

export async function sendApplicationRefunded({
  to, ime, prezime, contestName, institucija, applicationId,
}: { to: string; ime: string; prezime: string; contestName: string; institucija: string; applicationId: string; }) {
  if (!process.env.RESEND_API_KEY) return;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
  await resend.emails.send({
    from: `Prijavi me na natječaj <${FROM}>`,
    to,
    subject: 'Povrat plaćanja — tehnička greška pri obradi prijave',
    html: `<!DOCTYPE html><html lang="hr"><head><meta charset="UTF-8"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #fca5a5;">
    <div style="background:#dc2626;padding:28px 32px;">
      <h1 style="color:#fff;margin:0;font-size:20px;font-weight:800;">Tehnička greška — povrat plaćanja</h1>
    </div>
    <div style="padding:32px;">
      <p style="color:#1e293b;font-size:15px;margin:0 0 16px;">Poštovani/a <strong>${h(ime)} ${h(prezime)}</strong>,</p>
      <p style="color:#475569;font-size:14px;margin:0 0 16px;">
        Nažalost, došlo je do tehničke greške pri obradi Vaše prijave za natječaj
        <strong>${h(contestName)}</strong> (${h(institucija)}).
        Plaćanje je automatski poništeno i iznos će biti vraćen na Vašu karticu unutar 3–5 radnih dana.
      </p>
      <p style="color:#475569;font-size:14px;margin:0 0 24px;">
        Možete pokušati ponovo ili nas kontaktirati za pomoć.
      </p>
      <a href="${appUrl}/contests" style="display:inline-block;background:#1d4ed8;color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">
        Pokušaj ponovo
      </a>
    </div>
    <div style="padding:16px 32px;border-top:1px solid #e2e8f0;">
      <p style="color:#94a3b8;font-size:11px;margin:0;">ID prijave: ${h(applicationId)}</p>
    </div>
  </div>
</body></html>`.trim(),
  });
}

export async function sendAdminScraperAlert({
  source,
  message,
}: {
  source: string;
  message: string;
}) {
  if (!process.env.RESEND_API_KEY || !process.env.ADMIN_EMAIL) return;

  await resend.emails.send({
    from: `Prijavi me na natjecaj <${FROM}>`,
    to: process.env.ADMIN_EMAIL,
    subject: `Scraper upozorenje — ${source}`,
    html: `<!DOCTYPE html><html lang="hr"><head><meta charset="UTF-8"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #fde68a;">
    <div style="background:#d97706;padding:20px 28px;">
      <h1 style="color:#fff;margin:0;font-size:17px;font-weight:800;">Scraper upozorenje: ${h(source)}</h1>
    </div>
    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:14px;margin:0;">${h(message)}</p>
    </div>
  </div>
</body></html>`.trim(),
  });
}

export async function sendOrgInvite({
  to,
  orgName,
  inviteToken,
  role = 'agent',
}: {
  to: string;
  orgName: string;
  inviteToken: string;
  role?: 'owner' | 'agent';
}): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL
    || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
  const link = `${appUrl}/b2b/accept?token=${encodeURIComponent(inviteToken)}`;
  const roleLabel = role === 'owner' ? 'vlasnik' : 'agent';
  const ttlLabel = role === 'owner' ? '7 dana' : '48 sati';
  await resend.emails.send({
    from: `Prijavi me na natječaj <${FROM}>`,
    to,
    subject: `Pozivnica za organizaciju: ${orgName}`,
    html: `
<!DOCTYPE html><html lang="hr"><head><meta charset="UTF-8"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:24px 28px;">
      <h1 style="color:#fff;margin:0;font-size:18px;font-weight:800;">Pozivnica za organizaciju</h1>
    </div>
    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:15px;margin:0 0 16px;">Pozvani ste da se pridružite organizaciji <strong>${h(orgName)}</strong> kao <strong>${roleLabel}</strong>.</p>
      <a href="${link}" style="display:inline-block;background:#7c3aed;color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">Prihvati pozivnicu</a>
      <p style="color:#94a3b8;font-size:12px;margin:20px 0 0;">Pozivnica vrijedi ${ttlLabel}. Ako niste očekivali ovu poruku, ignorirajte je.</p>
    </div>
  </div>
</body></html>`.trim(),
  });
}

export async function sendContestAlert({
  to,
  contestName,
  institucija,
  lokacija,
  vrstaUgovora,
  rokPrijave,
  izvorLink,
  contestId,
}: {
  to: string;
  contestName: string;
  institucija: string;
  lokacija: string | null;
  vrstaUgovora: string | null;
  rokPrijave: string | null;
  izvorLink: string | null;
  contestId: string;
}): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
  const rokFormatted = rokPrijave
    ? new Date(rokPrijave).toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  const lokacijaHtml = lokacija
    ? '<p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Lokacija</p>'
      + '<p style="color:#0f172a;font-size:14px;margin:0 0 16px;">' + h(lokacija) + '</p>'
    : '';
  const vrstaHtml = vrstaUgovora
    ? '<p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Vrsta ugovora</p>'
      + '<p style="color:#0f172a;font-size:14px;margin:0 0 16px;">' + h(vrstaUgovora) + '</p>'
    : '';
  const rokHtml = rokFormatted
    ? '<p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Rok prijave</p>'
      + '<p style="color:#dc2626;font-size:14px;font-weight:600;margin:0;">' + h(rokFormatted) + '</p>'
    : '';
  const izvorHtml = izvorLink
    ? '<a href="' + encodeURI(izvorLink) + '" target="_blank" style="display:inline-block;background:#f1f5f9;color:#475569;font-weight:600;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;margin-left:12px;">Pogledaj oglas</a>'
    : '';

  await resend.emails.send({
    from: `Prijavi me na natjecaj <${FROM}>`,
    to,
    subject: `Novi natjecaj koji vas zanima: ${institucija}`,
    html: `
<!DOCTYPE html>
<html lang="hr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#059669,#047857);padding:28px 32px;">
      <p style="color:#d1fae5;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;margin:0 0 6px;">Alarm za natjecaje</p>
      <h1 style="color:#fff;margin:0;font-size:20px;font-weight:800;">Izasao je novi natjecaj!</h1>
    </div>
    <div style="padding:32px;">
      <p style="color:#475569;font-size:14px;margin:0 0 24px;">Pronasli smo novi natjecaj koji odgovara vasim postavkama alarma.</p>
      <div style="background:#f1f5f9;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Radno mjesto</p>
        <p style="color:#0f172a;font-size:15px;font-weight:700;margin:0 0 16px;">${h(contestName)}</p>
        <p style="color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;margin:0 0 4px;">Institucija</p>
        <p style="color:#0f172a;font-size:14px;margin:0 0 16px;">${h(institucija)}</p>
        ${lokacijaHtml}${vrstaHtml}${rokHtml}
      </div>
      <a href="${appUrl}/contests/${contestId}" style="display:inline-block;background:#1d4ed8;color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">Prijavi se</a>
      ${izvorHtml}
    </div>
    <div style="padding:16px 32px;border-top:1px solid #e2e8f0;">
      <p style="color:#94a3b8;font-size:11px;margin:0;">
        Primili ste ovaj email jer imate aktivan alarm za natjecaje.
        <a href="${appUrl}/alerts" style="color:#94a3b8;">Upravljajte alarmima ovdje.</a>
      </p>
    </div>
  </div>
</body>
</html>
    `.trim(),
  });
}

export async function sendB2BInquiry({
  tvrtka,
  email,
  plan,
  poruka,
}: {
  tvrtka: string;
  email: string;
  plan: string;
  poruka?: string;
}): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  const adminEmail = process.env.ADMIN_EMAIL ?? FROM;
  const porukaHtml = poruka
    ? `<div style="margin-top:16px;padding:16px;background:#f8fafc;border-left:3px solid #7c3aed;border-radius:4px;">
        <p style="margin:0 0 6px;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:.5px;">Poruka</p>
        <p style="margin:0;color:#1e293b;font-size:14px;white-space:pre-wrap;">${h(poruka)}</p>
      </div>`
    : '';
  await resend.emails.send({
    from: `Prijavi me na natječaj <${FROM}>`,
    to: adminEmail,
    replyTo: email,
    subject: `B2B upit — ${plan} — ${tvrtka}`,
    html: `
<!DOCTYPE html><html lang="hr"><head><meta charset="UTF-8"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:32px 0;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#7c3aed,#6d28d9);padding:24px 28px;">
      <h1 style="color:#fff;margin:0;font-size:18px;font-weight:800;">Novi B2B upit</h1>
    </div>
    <div style="padding:28px;">
      <p style="margin:0 0 10px;color:#1e293b;"><strong>Tvrtka:</strong> ${h(tvrtka)}</p>
      <p style="margin:0 0 10px;color:#1e293b;"><strong>Email:</strong> <a href="mailto:${h(email)}">${h(email)}</a></p>
      <p style="margin:0 0 10px;color:#1e293b;"><strong>Plan:</strong> ${h(plan)}</p>
      ${porukaHtml}
    </div>
  </div>
</body></html>`.trim(),
  });
}
