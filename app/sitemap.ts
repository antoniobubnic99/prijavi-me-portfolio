import { MetadataRoute } from 'next';
import { APP_URL } from '@/lib/constants';
import { getActiveContests, cityCounts, occupationCounts } from '@/lib/natjecaji';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: APP_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${APP_URL}/contests`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.9 },
    { url: `${APP_URL}/natjecaji`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${APP_URL}/natjecaji/zanimanje`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.6 },
    { url: `${APP_URL}/login`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
    { url: `${APP_URL}/register`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.4 },
    { url: `${APP_URL}/privacy`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.2 },
    { url: `${APP_URL}/terms`, lastModified: new Date(), changeFrequency: 'yearly', priority: 0.2 },
  ];

  try {
    const contests = await getActiveContests();

    const cityRoutes: MetadataRoute.Sitemap = cityCounts(contests).map((c) => ({
      url: `${APP_URL}/natjecaji/${c.slug}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    }));

    const occupationRoutes: MetadataRoute.Sitemap = occupationCounts(contests)
      .filter((o) => o.count > 0)
      .map((o) => ({
        url: `${APP_URL}/natjecaji/zanimanje/${o.slug}`,
        lastModified: new Date(),
        changeFrequency: 'daily' as const,
        priority: 0.6,
      }));

    const contestRoutes: MetadataRoute.Sitemap = contests.map((c) => ({
      url: `${APP_URL}/contests/${c.id}`,
      lastModified: new Date(c.created_at),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));

    return [...staticRoutes, ...cityRoutes, ...occupationRoutes, ...contestRoutes];
  } catch {
    return staticRoutes;
  }
}
