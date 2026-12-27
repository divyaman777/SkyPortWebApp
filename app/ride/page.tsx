import { describePage } from '@/lib/feature-pages';
import Page from '../page';

export const metadata = describePage({
  path: '/ride',
  title: 'Take me to space: a 100-second ride from your city | Skyport',
  description: 'Lift off from your own city, look out of the space station’s window, see the Earth rise over the Moon, fly behind Saturn and into a nebula. Free, in your browser.',
  image: '/share-ride.jpg',
  imageAlt: 'The International Space Station over the coast of India, as seen on the ride',
});

export default function RidePage() {
  return <Page />;
}
