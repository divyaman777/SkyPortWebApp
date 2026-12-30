/** The good passes over a city as a calendar that can be followed: /calendar/pune.ics. New with every deployment. */

import { calendarFile, entryOf } from '@/lib/city-sky/calendar';
import { bundledOrbits, CITY_PAGES, cityPage } from '@/lib/city-sky/city-pages';
import { forecast } from '@/lib/city-sky/forecast';
import { ISS } from '@/lib/city-sky/shapes';
import { worthOf } from '@/lib/city-sky/words';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => CITY_PAGES.map(({ slug }) => ({ file: `${slug}.ics` }));

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const city = cityPage((await params).file.replace(/\.ics$/, ''));
  const now = new Date();
  const passes = forecast(city, bundledOrbits(), [], now).passes.filter(pass => pass.craftId === ISS && worthOf(pass) !== 'low');
  return new Response(calendarFile(`Space station over ${city.name}`, passes.map(pass => entryOf(pass, city)), now), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
