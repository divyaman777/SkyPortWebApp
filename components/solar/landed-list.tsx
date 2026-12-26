'use client';

/** Spacecraft around a world and on its ground, to pick from. */

import { landedOn, orbitersOf, unplacedOn, type SolarBody } from '@/lib/solar/bodies';
import { visitBody } from '@/lib/solar/solar-store';

function Choices({ title, bodies }: { title: string; bodies: SolarBody[] }) {
  if (bodies.length === 0) return null;
  return (
    <section>
      <h3 className="text-[11px] text-[#00D4FF] mb-2">{title}</h3>
      <div className="flex flex-wrap gap-1.5">
        {bodies.map(({ id, name, color }) => (
          <button
            key={id}
            onClick={() => visitBody(id)}
            className="text-xs px-2.5 py-1.5 rounded border border-white/15 hover:border-white/50 transition-colors"
            style={{ color }}
          >
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}

const byName = (a: SolarBody, b: SolarBody) => a.name.localeCompare(b.name, 'en', { numeric: true });

export function LandedList({ world, except }: { world: SolarBody; except?: string }) {
  const place = world.id === 'moon' ? 'THE MOON' : world.name.toUpperCase();
  const others = (bodies: SolarBody[]) => bodies.filter(({ id }) => id !== except).sort(byName);
  const lost = unplacedOn(world.id);
  return (
    <>
      <Choices title={`SPACECRAFT AROUND ${place}`} bodies={others(orbitersOf(world.id))} />
      <Choices title={`ON THE GROUND OF ${place}`} bodies={others(landedOn(world.id))} />
      {lost.length > 0 && <p className="text-xs leading-relaxed text-muted-foreground">Also came down, nobody knows exactly where: {lost.join(', ')}.</p>}
    </>
  );
}
