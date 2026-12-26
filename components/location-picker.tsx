'use client';

/** Where the user is: found by GPS, by city name, or by coordinates. */

import { useEffect, useState, type KeyboardEvent } from 'react';
import { LocateFixed } from 'lucide-react';
import { loadCityIndex, type City, type CityIndex } from '@/lib/cities';
import {
  chooseObserver, isValidLocation, locateDevice, useIsLocating, useObserver, type ObserverLocation,
} from '@/lib/observer-location';

const MAX_CITIES = 6;

const formatCoordinates = ({ lat, lon }: ObserverLocation) =>
  `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;

/** "51.5, -0.1" as a location; null if it is not a pair of numbers. */
function parseCoordinates(text: string): { lat: number; lon: number } | null {
  const numbers = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  return numbers && { lat: Number(numbers[1]), lon: Number(numbers[2]) };
}

export function LocationPicker() {
  const observer = useObserver();
  const isLocating = useIsLocating();
  const [isChanging, setIsChanging] = useState(false);

  if (observer && !isChanging) {
    return (
      <p className="flex justify-between gap-2">
        <span className="text-foreground">{observer.city ? `${observer.city} · ` : ''}{formatCoordinates(observer)}</span>
        <button onClick={() => setIsChanging(true)} className="text-[#00D4FF] hover:text-white underline underline-offset-2">change</button>
      </p>
    );
  }
  if (isLocating) return <p role="status" className="text-muted-foreground">Finding roughly where you are…</p>;
  return <LocationForm onDone={() => setIsChanging(false)} canCancel={observer !== null} />;
}

function LocationForm({ onDone, canCancel }: { onDone: () => void; canCancel: boolean }) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [index, setIndex] = useState<CityIndex | null>(null);
  const [highlighted, setHighlighted] = useState(0);
  const cities = index?.search(text, MAX_CITIES) ?? [];
  const isTyping = text.trim().length > 0 && !parseCoordinates(text);

  useEffect(() => {
    if (!isTyping || index) return;
    let cancelled = false;
    loadCityIndex().then(loaded => {
      if (cancelled) return;
      setIndex(loaded);
      setMessage(loaded ? null : 'The list of cities did not load. Use GPS, or type a latitude and longitude such as 51.5, -0.1');
    });
    return () => { cancelled = true; };
  }, [isTyping, index]);

  const choose = (location: ObserverLocation) => {
    chooseObserver(location);
    onDone();
  };
  const chooseCity = ({ name, lat, lon }: City) => choose({ lat, lon, city: name });

  const submit = () => {
    const coordinates = parseCoordinates(text);
    if (coordinates) {
      if (isValidLocation(coordinates.lat, coordinates.lon)) choose(coordinates);
      else setMessage('Latitude goes from -90 to 90 and longitude from -180 to 180.');
    } else if (cities[highlighted]) {
      chooseCity(cities[highlighted]);
    } else {
      setMessage('Type a city, or a latitude and longitude such as 51.5, -0.1');
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && canCancel) onDone();
    if (cities.length === 0 || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    setHighlighted(i => (i + (e.key === 'ArrowDown' ? 1 : -1) + cities.length) % cities.length);
  };
  const askDevice = () => {
    setMessage('Waiting for your device…');
    locateDevice().then(onDone, () => setMessage('Your device did not share its location. Type your city instead.'));
  };

  return (
    <div className="space-y-1.5">
      <p className="text-foreground">{canCancel ? 'Where should we look from?' : 'Where are you? Your sky needs a location.'}</p>
      <div className="flex gap-1.5">
        <form onSubmit={e => { e.preventDefault(); submit(); }} className="flex-1 min-w-0">
          <input
            value={text}
            onChange={e => { setText(e.target.value); setHighlighted(0); setMessage(null); }}
            onKeyDown={onKeyDown}
            autoFocus={canCancel} // they asked to change it, and the button they pressed is gone
            role="combobox"
            aria-label="Your city, or latitude and longitude"
            aria-expanded={cities.length > 0}
            aria-controls="city-results"
            aria-activedescendant={cities[highlighted] ? `city-result-${highlighted}` : undefined}
            autoComplete="off"
            placeholder="Your city"
            // 16px on touch screens: iPhones zoom the whole page for smaller text
            className="w-full bg-[rgba(0,0,0,0.4)] border border-[rgba(0,255,65,0.2)] rounded px-2 py-1 text-[#00D4FF] placeholder:text-muted-foreground [@media(pointer:coarse)]:text-base"
          />
        </form>
        <button
          onClick={askDevice}
          className="flex items-center gap-1 px-2 py-1 rounded border border-[rgba(0,255,65,0.3)] text-[#00FF41] hover:bg-[rgba(0,255,65,0.1)]"
        >
          <LocateFixed className="w-3 h-3" /> GPS
        </button>
      </div>
      {isTyping && index && (
        cities.length > 0 ? (
          <ul id="city-results" role="listbox" aria-label="Matching cities" className="rounded border border-[rgba(0,255,65,0.2)] overflow-hidden">
            {cities.map((city, i) => (
              <li
                key={`${city.name}-${city.lat}-${city.lon}`}
                id={`city-result-${i}`}
                role="option"
                aria-selected={i === highlighted}
                onClick={() => chooseCity(city)}
                onMouseEnter={() => setHighlighted(i)}
                className={`px-2 py-1.5 cursor-pointer ${i === highlighted ? 'bg-[rgba(0,255,65,0.12)]' : ''}`}
              >
                <span className="text-foreground">{city.name}</span> <span className="text-muted-foreground">{city.place}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted-foreground">No city found. Try the nearest bigger one.</p>
      )}
      {message && <p role="status" className="text-[#FFB300] text-[10px]">{message}</p>}
      <p className="flex justify-between gap-2 text-[10px] text-muted-foreground">
        <span>A location you set here stays on this device. Cities: GeoNames</span>
        {canCancel && <button onClick={onDone} className="text-[#00D4FF] hover:text-white underline underline-offset-2">cancel</button>}
      </p>
    </div>
  );
}
