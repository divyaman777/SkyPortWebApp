import { CityFinder } from '@/components/city-sky/city-finder';
import { MoreToSee } from '@/components/city-sky/more-to-see';
import { REGIONS } from '@/lib/city-sky/big-cities';
import { CITY_PAGES } from '@/lib/city-sky/city-pages';
import { describePage } from '@/lib/feature-pages';

export const metadata = describePage({
  path: '/iss',
  title: 'When can I see the space station? ISS times for your city | Skyport',
  description: 'Pick your city and see when the International Space Station flies over: day, time, where to look, how bright, and whether the sky will be clear. Free, no app to install.',
  image: '/share-iss.jpg',
  imageAlt: 'The path of the space station across the night sky',
});

export default function CitiesPage() {
  const regions = REGIONS.map(({ name }) => ({
    name,
    cities: CITY_PAGES.filter(({ region }) => region === name).map(({ slug, name: city, country, lat, lon }) => ({ slug, name: city, country, lat, lon })),
  }));
  return (
    <main>
      <div className="city-title">
        <p>The International Space Station</p>
        <h1>When does it fly over you?</h1>
        <p className="city-lead">On a good evening it outshines every star, and you can see it with your own eyes. Pick your city.</p>
      </div>
      <CityFinder regions={regions} />
      <MoreToSee city={null} />
    </main>
  );
}
