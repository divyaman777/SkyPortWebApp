import type { MetadataRoute } from 'next';
import { FEATURES } from '@/lib/share-params';

export const dynamic = 'force-static';

const SITE_URL = 'https://skyport.space';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: SITE_URL, lastModified, changeFrequency: 'weekly', priority: 1.0 },
    ...FEATURES.map(feature => ({ url: `${SITE_URL}/${feature}`, lastModified, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
