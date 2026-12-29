import { createServiceClient } from '@/lib/supabase/server';

export interface CompletenessResult {
  complete: boolean;
  score: number;
  present: string[];
  missing: string[];
  notes: string;
}

async function callClaude(prompt: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API error: ${res.status}`);
  const data = await res.json();
  return (data.content?.[0]?.text ?? '') as string;
}

export async function runCompletenessCheck(applicationId: string): Promise<void> {
  const svc = createServiceClient();

  const { data: app } = await svc
    .from('applications')
    .select('id, contests ( dokumenti_zahtjevi, uvjeti, tekst_natjecaja ), documents ( document_type, naziv_datoteke )')
    .eq('id', applicationId)
    .single();

  if (!app) return;

  type AppRow = {
    contests: { dokumenti_zahtjevi: string | null; uvjeti: string | null; tekst_natjecaja: string | null } | null;
    documents: { document_type: string; naziv_datoteke: string | null }[];
  };
  const row = app as unknown as AppRow;
  const c = row.contests;
  const docs = row.documents ?? [];

  const contestInfo = [
    c?.dokumenti_zahtjevi ? `Zahtijevana dokumentacija:\n${c.dokumenti_zahtjevi}` : '',
    c?.uvjeti ? `Uvjeti natječaja:\n${c.uvjeti}` : '',
    c?.tekst_natjecaja ? `Tekst natječaja (odlomak):\n${c.tekst_natjecaja.slice(0, 1000)}` : '',
  ].filter(Boolean).join('\n\n');

  const fallback = (notes: string) =>
    svc.from('applications').update({
      completeness_result: { complete: false, score: 0, present: [], missing: [], notes } as never,
    } as never).eq('id', applicationId);

  if (!contestInfo) {
    await fallback('Natječaj nema dovoljno podataka za provjeru.');
    return;
  }

  const docList = docs.map(d =>
    `- ${d.document_type}${d.naziv_datoteke ? ` (${d.naziv_datoteke})` : ''}`
  ).join('\n');

  const prompt = `Analiziraj je li dokumentacija za prijavu na natječaj kompletna.

${contestInfo}

Korisnik je uploadao:
${docList || '(nema uploadanih dokumenata)'}

Odgovori ISKLJUČIVO kao JSON objekt (bez markdowna) u formatu:
{"complete":true,"score":85,"present":["životopis","diploma"],"missing":["potvrda o nekažnjavanju"],"notes":"kratka napomena na hrvatskom"}

U "present" navedi predane dokumente. U "missing" navedi dokumente koji nedostaju prema zahtjevima. Score 0-100.`;

  try {
    const raw = await callClaude(prompt);
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    const result: CompletenessResult = JSON.parse(jsonMatch[0]);
    await svc.from('applications').update({ completeness_result: result as never } as never).eq('id', applicationId);
  } catch (e) {
    console.error('Completeness check failed for', applicationId, e);
    await fallback('Provjera nije uspjela.');
  }
}
