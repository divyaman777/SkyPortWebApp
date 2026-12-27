/**
 * The ride and tonight's sky have pages of their own, so that a shared link shows
 * their picture and words. Such a page opens the app at the feature.
 */

import type { Metadata } from 'next';

interface FeaturePage { path: string; title: string; description: string; image: string; imageAlt: string }

export function describePage({ path, title, description, image, imageAlt }: FeaturePage): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', url: path, title, description, siteName: 'Skyport', locale: 'en_US', images: [{ url: image, width: 1200, height: 630, alt: imageAlt }] },
    twitter: { card: 'summary_large_image', title, description, images: [image], creator: '@divyaman' },
  };
}
