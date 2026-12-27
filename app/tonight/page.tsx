import { describePage } from '@/lib/feature-pages';
import Page from '../page';

export const metadata = describePage({
  path: '/tonight',
  title: 'My sky tonight: when the space station flies over you | Skyport',
  description: 'See when the space station flies over your city and where to look, and make a picture or a video of your own sky to share. Free, no sign-up.',
  image: '/share-tonight.jpg',
  imageAlt: 'The path of the space station across a starry sky, with the time and where to look',
});

export default function TonightPage() {
  return <Page />;
}
