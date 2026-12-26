'use client';

/** Where to go: every world, comet, spacecraft, landing site and nebula in lists, with a search field. */

import { useMemo, useState } from 'react';
import { visitLanding } from '@/lib/landing/landing-store';
import { LANDING_PLACES } from '@/lib/landing/places';
import { BODIES, getBody, landedOn, type SolarBody } from '@/lib/solar/bodies';
import { DEEP_SKY, DEEP_SKY_KINDS } from '@/lib/solar/deep-sky';
import { useSolarView, viewDeepSky, visitBody } from '@/lib/solar/solar-store';
import { openWorld } from '@/lib/world-store';

interface Choice { id: string; name: string; color: string; words: string; open: () => void }
/** Long lists start folded. */
interface Group { title: string; choices: Choice[]; isLong?: boolean }

const byName = (a: SolarBody, b: SolarBody) => a.name.localeCompare(b.name, 'en', { numeric: true });
const choicesFrom = (bodies: SolarBody[], words = ''): Choice[] =>
  bodies.map(({ id, name, color }) => ({ id, name, color, words: `${name} ${words}`, open: () => visitBody(id) }));
const ofKind = (...kinds: SolarBody['kind'][]) => choicesFrom(BODIES.filter(({ kind }) => kinds.includes(kind)));
const craft = (isWanted: (body: SolarBody) => boolean) => BODIES.filter(body => body.kind === 'craft' && isWanted(body));

/** Those that still circle another world are listed there. */
const isOver = ({ seenOn, inOrbit, untracked }: SolarBody) => untracked === 'gone' || (seenOn !== undefined && !(inOrbit && !inOrbit.until));
const isTravelling = (body: SolarBody) => !isOver(body) && !body.inOrbit && !body.untracked;
const GROUND = ['moon', 'mars', 'venus', 'mercury', 'jupiter', 'saturn', 'titan', 'ryugu', 'bennu', 'itokawa', 'eros', 'didymos', 'churyumov-gerasimenko'];

const groundPlaces: Choice[] = LANDING_PLACES.map(({ id, name, world }) => ({
  id: `landing-${id}`, name, color: '#7dffb0', words: `${name} ${getBody(world)!.name} landing ground`,
  open: () => {
    visitLanding(id);
    openWorld('landing');
  },
}));

const GROUPS: Group[] = [
  { title: 'SUN AND PLANETS', choices: ofKind('star', 'planet') },
  { title: 'MOONS', choices: ofKind('moon') },
  { title: 'STAND ON THE REAL GROUND', choices: groundPlaces },
  { title: 'SPACECRAFT ON THEIR WAY', choices: choicesFrom(craft(isTravelling)) },
  { title: 'SPACECRAFT AROUND OTHER WORLDS', choices: craft(body => !!body.inOrbit && !isOver(body)).flatMap(body => choicesFrom([body], getBody(body.inOrbit!.world)!.name)) },
  ...GROUND.map(id => {
    const choices = choicesFrom([...landedOn(id)].sort(byName), getBody(id)!.name);
    return { title: `ON THE GROUND: ${id === 'moon' ? 'THE MOON' : getBody(id)!.name.toUpperCase()}`, choices, isLong: choices.length > 14 };
  }),
  { title: 'FAMOUS MISSIONS OF THE PAST', choices: choicesFrom(craft(isOver)) },
  { title: 'STILL OUT THERE, WITHOUT A KNOWN PLACE', choices: choicesFrom(craft(({ untracked }) => untracked !== undefined && untracked !== 'gone')), isLong: true },
  { title: 'COMETS', choices: ofKind('comet', 'interstellar') },
  { title: 'DWARF PLANETS', choices: ofKind('dwarf') },
  { title: 'ASTEROIDS', choices: ofKind('asteroid') },
  {
    title: 'NEBULAE, STAR CLUSTERS AND GALAXIES, IN 3D',
    choices: DEEP_SKY.map(({ id, name, catalogue, kind }) => ({
      id, name, color: DEEP_SKY_KINDS[kind].color, words: `${name} ${catalogue} ${DEEP_SKY_KINDS[kind].name}`, open: () => viewDeepSky(id),
    })),
  },
];

export function WorldPicker({ onPicked }: { onPicked: () => void }) {
  const { selectedId, deepSkyId } = useSolarView();
  const chosen = deepSkyId ?? selectedId;
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const text = query.trim().toLowerCase();
    return GROUPS
      .map(group => ({ ...group, isLong: group.isLong && text === '', choices: group.choices.filter(({ words }) => words.toLowerCase().includes(text)) }))
      .filter(({ choices }) => choices.length > 0);
  }, [query]);

  return (
    <>
      <div className="p-2 border-b border-white/10">
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Find a world, spacecraft or nebula"
          aria-label="Find a world, spacecraft or nebula"
          className="w-full bg-black/40 rounded px-2 py-1.5 text-base sm:text-xs outline-none border border-white/10 focus:border-[#00D4FF]"
        />
      </div>
      <div className="overflow-y-auto p-2 space-y-3">
        {groups.map(({ title, choices, isLong }) => (
          <details key={`${title} ${isLong}`} open={!isLong}>
            <summary className="text-[10px] text-muted-foreground px-1 py-1 mb-1 cursor-pointer hover:text-foreground">{title} ({choices.length})</summary>
            <div className="flex flex-wrap gap-1">
              {choices.map(({ id, name, color, open }) => (
                <button
                  key={id}
                  onClick={() => { open(); onPicked(); }}
                  aria-pressed={chosen === id}
                  className={`text-xs px-2 py-1.5 max-sm:py-2.5 rounded border transition-colors ${chosen === id ? 'border-white/60 bg-white/10' : 'border-white/10 hover:border-white/40'}`}
                  style={{ color }}
                >
                  {name}
                </button>
              ))}
            </div>
          </details>
        ))}
        {groups.length === 0 && <p className="text-xs text-muted-foreground p-2">Nothing by that name here.</p>}
      </div>
    </>
  );
}
