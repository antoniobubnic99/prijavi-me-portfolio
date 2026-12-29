import { jsonLd as serializeJsonLd } from '@/lib/json-ld';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import PostHogInit from '@/components/PostHogInit';
import './globals.css';
import { NavigationProgress } from '@/components/NavigationProgress';

const inter = Inter({ subsets: ['latin'] });

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'Prijavi me na natječaj — Bez odlaska na poštu',
    template: '%s | Prijavi me na natječaj',
  },
  description: 'Pronađite natječaj iz Narodnih novina RH, uploadajte dokumente — a mi ćemo ispisati i poslati vašu prijavu preporučenom poštom na adresu institucije. Bez printanja, bez pošte.',
  keywords: ['natječaj', 'Narodne novine', 'prijava na natječaj', 'posao Hrvatska', 'natječaji za posao', 'HZZ', 'slanje prijave poštom'],
  authors: [{ name: 'Prijavi me na natječaj' }],
  openGraph: {
    type: 'website',
    locale: 'hr_HR',
    url: APP_URL,
    siteName: 'Prijavi me na natječaj',
    title: 'Prijavi me na natječaj — Bez odlaska na poštu',
    description: 'Pronađite natječaj iz Narodnih novina RH i pošaljite prijavu fizičkom poštom — bez printanja i bez odlaska na poštu.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Prijavi me na natječaj' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Prijavi me na natječaj',
    description: 'Natječaji iz Narodnih novina RH — mi ispisujemo i šaljemo vašu prijavu poštom.',
    images: ['/opengraph-image'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  alternates: { canonical: APP_URL },
};

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Prijavi me na natječaj',
  url: APP_URL,
  logo: `${APP_URL}/opengraph-image`,
  description: 'Servis za prijavu na natječaje iz Narodnih novina RH — ispisujemo i šaljemo vašu prijavu poštom.',
};

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Prijavi me na natječaj',
  url: APP_URL,
  potentialAction: {
    '@type': 'SearchAction',
    target: `${APP_URL}/contests?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hr">
      <body className={inter.className}>
        <NavigationProgress />
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteSchema) }}
        />
        <Analytics />
        <PostHogInit />
      </body>
    </html>
  );
}
