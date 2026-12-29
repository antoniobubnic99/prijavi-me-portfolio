import { requireUser } from '@/lib/auth-helpers';
import { NextRequest, NextResponse } from 'next/server';

const UA = 'Mozilla/5.0 (compatible; PrijavaMe/1.0)';

function extractRequirements(rawText: string): string | null {
  const patterns = [
    /(?:uz\s+prijavu\s+(?:je\s+)?(?:potrebno\s+)?)?(?:priložiti|priložite)[:\s]+([\s\S]{20,800}?)(?=rok\s+prijav|na\s+adresu|prijave\s+se\s+(?:dostavljaju|šalju|podnose)|nepotpune\s+prijave|natje[cč]aj\s+se\s+objavljuje)/i,
    /(?:prijavi\s+dostaviti|dostaviti\s+uz\s+prijavu)[:\s]+([\s\S]{20,800}?)(?=rok|na\s+adresu)/i,
    /(?:potrebna\s+)?(?:dokumentacija|dokumenti)\s*:[:\s]+([\s\S]{20,600}?)(?=rok|na\s+adresu|\n\n)/i,
    /kandidati\s+su\s+dužni\s+(?:uz\s+prijavu\s+)?priložiti[:\s]*([\s\S]{20,800}?)(?=rok|na\s+adresu|prijave\s+se)/i,
  ];

  for (const pattern of patterns) {
    const match = rawText.match(pattern);
    if (match?.[1]) {
      const cleaned = match[1].replace(/\s+/g, ' ').trim();
      if (cleaned.length > 20) return cleaned.substring(0, 800);
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { url } = await req.json();

  if (!url || !url.startsWith('https://narodne-novine.nn.hr/')) {
    return NextResponse.json({ error: 'Nevažeći URL' }, { status: 400 });
  }

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return NextResponse.json({ dokumenti: null });

    const html = await res.text();
    const rawText = html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&#\d+;/g, ' ')
      .replace(/&[a-z]+;/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const dokumenti = extractRequirements(rawText);
    return NextResponse.json({ dokumenti });
  } catch {
    return NextResponse.json({ dokumenti: null });
  }
}
