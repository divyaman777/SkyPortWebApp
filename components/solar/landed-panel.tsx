'use client';

/** What stands or lies on another world: a rover, a lander or a wreck. */

import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { FactTable, type FactRow } from '@/components/fact-table';
import { PlacePanel, type PhoneExtras } from '@/components/place-panel';
import { getBody, type SolarBody } from '@/lib/solar/bodies';
import { useCraftDetails, type CraftDetails } from '@/lib/solar/craft-details';
import { formatCoordinates, formatDate, formatKilograms, formatNumber } from '@/lib/solar/format';

const WHAT: Record<NonNullable<CraftDetails['what']>, string> = {
  lander: 'Lander', rover: 'Rover', impact: 'Crashed on purpose', 'orbiter-crash': 'Crash site', 'rocket-stage': 'Rocket stage', probe: 'Probe', aircraft: 'Helicopter', balloon: 'Balloon',
};
const SURE_WITHIN_M = 100;

function precision(metres: number): string {
  if (metres < SURE_WITHIN_M) return 'known to within 100 m';
  return metres < 1000 ? `within about ${metres} m` : `within about ${formatNumber(metres / 1000)} km`;
}

function factRows({ landed, ended, isWorking, country, agency, massKg, drivenKm, positionMetres, stillThere }: CraftDetails, { lat, lon }: { lat: number; lon: number }): FactRow[] {
  const rows: [string, string | null | undefined | false][] = [
    ['Arrived', landed && formatDate(landed)],
    ['Mission', isWorking ? 'Still working' : ended === landed ? 'Ended on arrival' : ended && `Ended ${formatDate(ended)}`],
    ['From', country],
    ['Built by', agency],
    ['Mass', massKg !== null && formatKilograms(massKg)],
    ['Driven', drivenKm !== undefined && `${formatNumber(drivenKm, 2)} km`],
    ['Place', formatCoordinates(lat, lon)],
    ['There today', stillThere === false && 'No'],
    ['Place is', typeof positionMetres === 'number' && precision(positionMetres)],
  ];
  return rows.filter((row): row is FactRow => !!row[1]);
}

interface LandedPanelProps {
  body: SolarBody;
  onClose: () => void;
  /** Between the facts and the sources. */
  children: ReactNode;
  phone: PhoneExtras;
}

function titleOf(details: CraftDetails | null): string {
  if (details?.stillThere === false) return 'Came down here on';
  return `${details?.what ? WHAT[details.what] : 'Spacecraft'} on`;
}

export function LandedPanel({ body, onClose, children, phone }: LandedPanelProps) {
  const details = useCraftDetails(body.id);
  const world = getBody(body.parent!)!;
  return (
    <PlacePanel
      name={body.name}
      fullName={details?.fullName?.replace(/"([^"]+)"/g, '“$1”')}
      kind={`${titleOf(details)} ${world.id === 'moon' ? 'the Moon' : world.name}`}
      color={body.color}
      onClose={onClose}
      {...phone}
    >
        {details && (
          <>
            <p className="text-[13px] leading-relaxed text-foreground/90 font-sans">{details.about}</p>
            {details.reached !== 'certain' && <p className="text-xs text-[#FFB300]">Nobody saw it arrive: that it is here is worked out from its orbit.</p>}
            {!world.facts.poleRaDec && <p className="text-xs text-muted-foreground">{world.name} is drawn without its real spin, so the spot may be on its other side right now.</p>}
            <FactTable rows={factRows(details, body.place!)} />
          </>
        )}
        {children}
        {details && (
          <footer className="text-micro text-muted-foreground leading-relaxed space-y-1 pt-1">
            {details.sources.map(({ name, url }) => (
              <p key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:underline">{name} <ExternalLink className="w-3 h-3 inline" /></a>
              </p>
            ))}
          </footer>
        )}
    </PlacePanel>
  );
}
