import { MetadataRoute } from 'next';
import { APP_URL } from '@/lib/constants';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/contests', '/contests/', '/natjecaji', '/natjecaji/'],
        disallow: ['/admin', '/api/', '/applications', '/alerts', '/auth/'],
      },
    ],
    sitemap: `${APP_URL}/sitemap.xml`,
  };
}
