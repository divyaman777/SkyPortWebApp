import type { MetadataRoute } from 'next';
import { CITY_PAGES } from '@/lib/city-sky/city-pages';
import { FEATURES } from '@/lib/share-params';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: SITE_URL, lastModified, changeFrequency: 'weekly', priority: 1.0 },
    ...FEATURES.map(feature => ({ url: `${SITE_URL}/${feature}`, lastModified, changeFrequency: 'weekly' as const, priority: 0.8 })),
    { url: `${SITE_URL}/iss`, lastModified, changeFrequency: 'weekly', priority: 0.8 },
    ...CITY_PAGES.map(({ slug }) => ({ url: `${SITE_URL}/iss/${slug}`, lastModified, changeFrequency: 'daily' as const, priority: 0.7 })),
  ];
}
