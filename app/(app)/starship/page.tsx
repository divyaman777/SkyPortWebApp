import { describePage } from '@/lib/feature-pages';
import Page from '../page';

export const metadata = describePage({
  path: '/starship',
  title: 'Starship Flight 16 in 3D: launch, orbit and both catches | Skyport',
  description: 'Fly along with SpaceX’s Starship from the launch pad in Texas to orbit and back into the arms of the tower. Real times, real land, computed flight. Free, in your browser.',
  image: '/share-starship.jpg',
  imageAlt: 'Starship lifts off from Starbase between two clouds of steam, as seen in the simulation',
});

export default function StarshipPage() {
  return <Page />;
}
