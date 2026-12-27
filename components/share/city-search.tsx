'use client';

/** Picks a city for the ride or for a picture of its sky. It is not kept. */

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { loadCityIndex, type City, type CityIndex } from '@/lib/cities';

const MAX_CITIES = 5;

interface CitySearchProps { label: string; onPick: (city: City) => void; onCancel: () => void }

export function CitySearch({ label, onPick, onCancel }: CitySearchProps) {
  const [text, setText] = useState('');
  const [index, setIndex] = useState<CityIndex | null>(null);
  const [highlighted, setHighlighted] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const cities = index?.search(text, MAX_CITIES) ?? [];

  useEffect(() => {
    field.current?.focus();
    let isCurrent = true;
    loadCityIndex().then(loaded => { if (isCurrent) setIndex(loaded); });
    return () => { isCurrent = false; };
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') onCancel();
    if (cities.length === 0 || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    setHighlighted(i => (i + (e.key === 'ArrowDown' ? 1 : -1) + cities.length) % cities.length);
  };

  return (
    <form
      className="ride-city-search"
      onSubmit={e => { e.preventDefault(); if (cities[highlighted]) onPick(cities[highlighted]); }}
    >
      <input
        ref={field}
        value={text}
        onChange={e => { setText(e.target.value); setHighlighted(0); }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-label={label}
        aria-expanded={cities.length > 0}
        aria-controls="ride-cities"
        aria-activedescendant={cities[highlighted] ? `ride-city-${highlighted}` : undefined}
        autoComplete="off"
        placeholder="Type a city"
      />
      {cities.length > 0 && (
        <ul id="ride-cities" role="listbox" aria-label="Matching cities">
          {cities.map((city, i) => (
            <li
              key={`${city.name}-${city.lat}-${city.lon}`}
              id={`ride-city-${i}`}
              role="option"
              aria-selected={i === highlighted}
              onClick={() => onPick(city)}
              onMouseEnter={() => setHighlighted(i)}
            >
              {city.name} <span>{city.place}</span>
            </li>
          ))}
        </ul>
      )}
      {index && text.trim() && cities.length === 0 && <p role="status">No city found. Try the nearest bigger one.</p>}
      <button type="button" onClick={onCancel}>Cancel</button>
    </form>
  );
}
