import { jsonLd as serializeJsonLd } from '@/lib/json-ld';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { APP_URL } from '@/lib/constants';
import { OCCUPATIONS, occupationFromSlug } from '@/lib/hr-occupations';
import {
  getActiveContests,
  filterByOccupation,
  occupationCounts,
  cityCounts,
} from '@/lib/natjecaji';
import { LandingView, type RelatedSection } from '@/components/natjecaji/LandingView';

export const revalidate = 3600;

export function generateStaticParams() {
  return OCCUPATIONS.map((o) => ({ zanimanje: o.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ zanimanje: string }>;
}): Promise<Metadata> {
  const { zanimanje } = await params;
  const occ = occupationFromSlug(zanimanje);
  if (!occ) return { title: 'Natječaji' };

  const title = `Natječaji ${occ.label} 2026 — prijava poštom`;
  const description = `Aktualni natječaji za ${occ.label} iz Narodnih novina i HZZ-a. Prijavite se online — ispisujemo i šaljemo vašu prijavu preporučenom poštom na adresu institucije.`;
  const url = `${APP_URL}/natjecaji/zanimanje/${zanimanje}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website' },
  };
}

export default async function ZanimanjePage({
  params,
}: {
  params: Promise<{ zanimanje: string }>;
}) {
  const { zanimanje } = await params;
  const occ = occupationFromSlug(zanimanje);
  if (!occ) notFound();

  const all = await getActiveContests();
  const contests = filterByOccupation(all, occ);

  const related: RelatedSection[] = [
    {
      heading: 'Druga zanimanja',
      links: occupationCounts(all)
        .filter((o) => o.slug !== occ.slug && o.count > 0)
        .slice(0, 12)
        .map((o) => ({ href: `/natjecaji/zanimanje/${o.slug}`, label: o.label, count: o.count })),
    },
    {
      heading: 'Natječaji po gradu',
      links: cityCounts(all)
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
      { '@type': 'ListItem', position: 3, name: 'Zanimanja', item: `${APP_URL}/natjecaji/zanimanje` },
      { '@type': 'ListItem', position: 4, name: occ.label, item: `${APP_URL}/natjecaji/zanimanje/${zanimanje}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <LandingView
        breadcrumb={[
          { label: 'Naslovnica', href: '/' },
          { label: 'Natječaji', href: '/natjecaji' },
          { label: 'Zanimanja', href: '/natjecaji/zanimanje' },
          { label: occ.label },
        ]}
        h1={`Natječaji — ${occ.label}`}
        lead={`Pregledajte ${contests.length} aktualnih natječaja za ${occ.label} iz Narodnih novina i HZZ-a. Odaberite natječaj, uploadajte dokumente i mi šaljemo vašu prijavu preporučenom poštom.`}
        contests={contests}
        related={related}
      />
    </>
  );
}
