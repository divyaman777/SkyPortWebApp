import { describePage } from '@/lib/feature-pages';
import Page from '../page';

export const metadata = describePage({
  path: '/point',
  title: 'What is that in the sky? Point your phone and see | Skyport',
  description: 'Hold up your phone and see the names of the stars, planets and satellites in front of you, live. An arrow leads you to the space station. Free, no app to install.',
  image: '/share-point.jpg',
  imageAlt: 'The night sky with the names of stars, planets and the path of the space station',
});

export default function PointPage() {
  return <Page />;
}
