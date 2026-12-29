import { jsonLd as serializeJsonLd } from '@/lib/json-ld';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { APP_URL } from '@/lib/constants';
import {
  getActiveContests,
  filterByCity,
  cityFromSlug,
  cityCounts,
  occupationCounts,
  ALL_CITIES,
} from '@/lib/natjecaji';
import { LandingView, type RelatedSection } from '@/components/natjecaji/LandingView';

export const revalidate = 3600;

export function generateStaticParams() {
  return ALL_CITIES.map((c) => ({ grad: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ grad: string }>;
}): Promise<Metadata> {
  const { grad } = await params;
  const city = cityFromSlug(grad);
  if (!city) return { title: 'Natječaji' };

  const title = `Natječaji ${city} 2026 — poslovi i prijava poštom`;
  const description = `Svi aktualni natječaji za posao u gradu ${city} iz Narodnih novina i HZZ-a. Prijavite se online — ispisujemo i šaljemo vašu prijavu preporučenom poštom.`;
  const url = `${APP_URL}/natjecaji/${grad}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website' },
  };
}

export default async function GradPage({ params }: { params: Promise<{ grad: string }> }) {
  const { grad } = await params;
  const city = cityFromSlug(grad);
  if (!city) notFound();

  const all = await getActiveContests();
  const contests = filterByCity(all, city);

  const related: RelatedSection[] = [
    {
      heading: 'Natječaji po zanimanju',
      links: occupationCounts(all)
        .filter((o) => o.count > 0)
        .slice(0, 12)
        .map((o) => ({ href: `/natjecaji/zanimanje/${o.slug}`, label: o.label, count: o.count })),
    },
    {
      heading: 'Natječaji u drugim gradovima',
      links: cityCounts(all)
        .filter((c) => c.name !== city)
        .slice(0, 15)
        .map((c) => ({ href: `/natjecaji/${c.slug}`, label: c.name, count: c.count })),
    },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Naslovnica', item: APP_URL },
      { '@type': 'ListItem', position: 2, name: 'Natječaji', item: `${APP_URL}/natjecaji` },
      { '@type': 'ListItem', position: 3, name: city, item: `${APP_URL}/natjecaji/${grad}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <LandingView
        breadcrumb={[
          { label: 'Naslovnica', href: '/' },
          { label: 'Natječaji', href: '/natjecaji' },
          { label: city },
        ]}
        h1={`Natječaji za posao — ${city}`}
        lead={`Pregledajte ${contests.length} aktualnih natječaja iz Narodnih novina i HZZ-a za grad ${city}. Odaberite natječaj, uploadajte dokumente i mi šaljemo vašu prijavu preporučenom poštom.`}
        contests={contests}
        related={related}
      />
    </>
  );
}
