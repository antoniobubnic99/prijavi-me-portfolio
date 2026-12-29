import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OGImage() {
  return new ImageResponse(
    <div
      style={{
        background: 'linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '80px',
      }}
    >
      <div
        style={{
          color: '#ffffff',
          fontSize: '64px',
          fontWeight: 800,
          textAlign: 'center',
          lineHeight: 1.1,
        }}
      >
        Prijavi me na natječaj
      </div>
      <div
        style={{
          color: '#bfdbfe',
          fontSize: '28px',
          marginTop: '24px',
          textAlign: 'center',
          maxWidth: '800px',
        }}
      >
        Pošaljemo vašu prijavu poštom — bez printanja, bez odlaska na poštu
      </div>
      <div
        style={{
          color: '#93c5fd',
          fontSize: '22px',
          marginTop: '20px',
        }}
      >
        Narodne novine · HZZ
      </div>
    </div>,
  );
}
