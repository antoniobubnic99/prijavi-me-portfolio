import { ImageResponse } from 'next/og';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'edge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OGImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: contest } = await supabase
    .from('contests')
    .select('naslov, institucija, radno_mjesto, lokacija')
    .eq('id', id)
    .single();

  const title = contest?.radno_mjesto ?? contest?.naslov ?? 'Natječaj';
  const subtitle = contest
    ? `${contest.institucija}${contest.lokacija ? ` · ${contest.lokacija}` : ''}`
    : 'Prijavi me na natječaj';

  return new ImageResponse(
    <div
      style={{
        background: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '80px',
      }}
    >
      <div
        style={{
          color: '#93c5fd',
          fontSize: '20px',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '2px',
          marginBottom: '20px',
        }}
      >
        NATJEČAJ
      </div>
      <div
        style={{
          color: '#ffffff',
          fontSize: '52px',
          fontWeight: 800,
          lineHeight: 1.15,
          maxWidth: '900px',
        }}
      >
        {title}
      </div>
      <div
        style={{
          color: '#bfdbfe',
          fontSize: '28px',
          marginTop: '20px',
          maxWidth: '800px',
        }}
      >
        {subtitle}
      </div>
      <div
        style={{
          color: '#60a5fa',
          fontSize: '20px',
          marginTop: '32px',
        }}
      >
        Prijavi me na natječaj
      </div>
    </div>,
  );
}
