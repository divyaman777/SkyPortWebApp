'use client';

/** Every city with a page, by continent. Typing leaves those that match, and the one around the visitor comes first. */

import { useEffect, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { kmApart, slugOf } from '@/lib/city-sky/big-cities';
import { locateDevice, recallObserver, type ObserverLocation } from '@/lib/observer-location';

interface City { slug: string; name: string; country: string; lat: number; lon: number }
interface Region { name: string; cities: City[] }

/** So near that a pass looks the same: it only moves by a few degrees. */
const AROUND_KM = 100;

function NearYou({ cities }: { cities: City[] }) {
  const [place, setPlace] = useState<ObserverLocation | null>(null);
  const [state, setState] = useState<'idle' | 'asking' | 'refused'>('idle');
  useEffect(() => setPlace(recallObserver()), []);

  const ask = () => {
    setState('asking');
    locateDevice().then(() => { setPlace(recallObserver()); setState('idle'); }).catch(() => setState('refused'));
  };

  const nearest = place && cities.reduce((best, city) => (kmApart(place, city) < kmApart(place, best) ? city : best));
  if (nearest && kmApart(place, nearest) < AROUND_KM) return <a className="city-button is-main" href={`/iss/${nearest.slug}`}>Near you: {nearest.name}</a>;
  if (place) return <a className="city-button is-main" href="/?view=sky">Open the sky over your place</a>;
  return (
    <>
      <button type="button" className="city-button" onClick={ask} disabled={state === 'asking'}><LocateFixed aria-hidden /> {state === 'asking' ? 'Looking…' : 'Use my location'}</button>
      {state === 'refused' && <p role="status" className="city-dim">Your device did not tell. Pick a city below.</p>}
    </>
  );
}

export function CityFinder({ regions }: { regions: Region[] }) {
  const [query, setQuery] = useState('');
  const wanted = slugOf(query);
  const found = regions
    .map(({ name, cities }) => ({ name, cities: cities.filter(city => slugOf(`${city.name} ${city.country}`).includes(wanted)) }))
    .filter(({ cities }) => cities.length > 0);
  return (
    <div className="city-finder">
      <div className="city-search">
        <input
          type="search" value={query} onChange={event => setQuery(event.target.value)}
          aria-label="Find your city" placeholder="Find your city" autoComplete="off"
        />
        <NearYou cities={regions.flatMap(({ cities }) => cities)} />
      </div>
      {found.map(({ name, cities }) => (
        <section key={name} aria-label={name}>
          <h2>{name}</h2>
          <ul className="city-links">{cities.map(({ slug, name: city }) => <li key={slug}><a href={`/iss/${slug}`}>{city}</a></li>)}</ul>
        </section>
      ))}
      <p className="city-other">
        {found.length === 0 && 'There is no page for this city yet. '}
        Somewhere else? <a href="/?view=sky">Open My sky</a>: it works for every place on Earth.
      </p>
    </div>
  );
}
