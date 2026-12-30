import { CitySky } from '@/components/city-sky/city-sky';
import { MoreToSee } from '@/components/city-sky/more-to-see';
import { brightStars, bundledOrbits, CITY_PAGES, cityPage, fullName, neighbours, type CityPage } from '@/lib/city-sky/city-pages';
import { forecast } from '@/lib/city-sky/forecast';
import { DAYS_AHEAD, ISS } from '@/lib/city-sky/shapes';
import { plainDay, timeWords } from '@/lib/city-sky/words';
import { describePage } from '@/lib/feature-pages';
import { directionWords } from '@/lib/sky-words';
import { SITE_URL } from '@/lib/site';

export const dynamicParams = false;
export const generateStaticParams = () => CITY_PAGES.map(({ slug }) => ({ city: slug }));

interface CityProps { params: Promise<{ city: string }> }

/** All pages of one build are worked out for the same moment. */
const BUILT_AT = new Date();
const NEIGHBOURS = 8;

const forecastFor = (city: CityPage) => forecast(city, bundledOrbits(), brightStars(), BUILT_AT);

export async function generateMetadata({ params }: CityProps) {
  const city = cityPage((await params).city);
  const next = forecastFor(city).passes.find(({ craftId }) => craftId === ISS);
  const when = next
    ? `Next: ${plainDay(next.first.at, city)} at ${timeWords(next.first.at, city)}, look ${directionWords(next.first.azimuth)}.`
    : 'See when it comes back, and what else is up tonight.';
  return describePage({
    path: `/iss/${city.slug}`,
    title: `Space station over ${city.name} tonight: when and where to look | Skyport`,
    description: `When can you see the ISS from ${city.name}? ${when} All passes for ${DAYS_AHEAD} days with direction, height, brightness and clouds.`,
    image: '/share-iss.jpg',
    imageAlt: 'The path of the space station across the night sky',
  });
}

export default async function CityRoute({ params }: CityProps) {
  const city = cityPage((await params).city);
  const crumbs = [['Skyport', '/'], ['Space station', '/iss'], [city.name, `/iss/${city.slug}`]];
  const crumbsJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], k) => ({ '@type': 'ListItem', position: k + 1, name, item: `${SITE_URL}${path}` })),
  };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbsJsonLd) }} />
      <div className="city-title">
        <p><a href="/iss">Space station</a> · {fullName(city)}</p>
        <h1>Space station over {city.name}</h1>
      </div>
      <CitySky city={city} orbits={bundledOrbits()} stars={brightStars()} built={forecastFor(city)} />
      <MoreToSee city={city.name} />
      <section aria-labelledby="near">
        <h2 id="near">Other cities</h2>
        <ul className="city-links">
          {neighbours(city, NEIGHBOURS).map(({ slug, name }) => <li key={slug}><a href={`/iss/${slug}`}>{name}</a></li>)}
          <li><a href="/iss">All cities</a></li>
        </ul>
      </section>
    </main>
  );
}
