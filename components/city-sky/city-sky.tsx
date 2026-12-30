'use client';

/** What there is to see over a city. The server writes it once a day; in the browser it goes on from there by itself. */

import { CalendarPlus } from 'lucide-react';
import { trackCity } from '@/lib/analytics';
import { followAddress, googleFollowLink } from '@/lib/city-sky/calendar';
import type { CityPage } from '@/lib/city-sky/city-pages';
import { DAYS_AHEAD, ISS, type CityForecast, type OrbitLines } from '@/lib/city-sky/shapes';
import { plainDay } from '@/lib/city-sky/words';
import type { NamedStar } from '@/lib/tonight/evening';
import { NextPass } from './next-pass';
import { NightCards } from './night-cards';
import { PassList } from './pass-list';
import { useClouds, useForecast } from './use-forecast';

interface CitySkyProps { city: CityPage; orbits: OrbitLines; stars: NamedStar[]; built: CityForecast }

export function CitySky({ city, orbits, stars, built }: CitySkyProps) {
  const { forecast, now, oldOrbitDays } = useForecast(city, orbits, stars, built);
  const clouds = useClouds(city);
  const { passes, next, night, from } = forecast;
  const station = passes.filter(({ craftId }) => craftId === ISS);
  const others = passes.filter(({ craftId }) => craftId !== ISS);
  const lastDay = new Date(from.getTime() + DAYS_AHEAD * 86_400_000);

  return (
    <>
      {oldOrbitDays !== null && <p className="city-notice">The newest orbits did not arrive. These are {oldOrbitDays} days old, so times can be off by some minutes.</p>}
      {station.length === 0 && (
        <p className="city-notice">
          The space station cannot be seen from {city.name} until {plainDay(lastDay, city)} at least. It only passes by day or in the Earth’s shadow now.
          {next ? ' But this one can be seen:' : ' This page looks again every day.'}
        </p>
      )}
      <NextPass city={city} forecast={forecast} now={now} clouds={clouds} />

      <section aria-label="All passes">
        {station.length + others.length > 0 && <h2>The next {DAYS_AHEAD} days over {city.name}</h2>}
        {station.length > 0 && (
          <>
            <p className="city-lead">Every time that you can see the space station, in {city.name} time.</p>
            <PassList passes={station} city={city} now={now} clouds={clouds} />
          </>
        )}
        {others.length > 0 && (
          <details className="city-others" open={station.length === 0}>
            <summary>China’s space station and Hubble: {others.length} good {others.length === 1 ? 'pass' : 'passes'}</summary>
            <PassList passes={others} city={city} now={now} clouds={clouds} />
          </details>
        )}
        <div className="city-follow">
          <div>
            <h3>{station.length > 0 ? 'Never miss a good one' : 'Be there when it is back'}</h3>
            <p>Good passes of the space station over {city.name} appear in your calendar by themselves, with a reminder 10 minutes before.</p>
          </div>
          <a className="city-button is-main" href={followAddress(city.slug)} onClick={() => trackCity('follow', city.slug)}><CalendarPlus aria-hidden /> Add to my calendar</a>
          <a className="city-button" href={googleFollowLink(city.slug)} target="_blank" rel="noopener" onClick={() => trackCity('follow', city.slug)}>Google Calendar</a>
        </div>
      </section>

      <section aria-labelledby="night">
        <h2 id="night">Also in the sky over {city.name} tonight</h2>
        <NightCards night={night} city={city} />
      </section>
    </>
  );
}
