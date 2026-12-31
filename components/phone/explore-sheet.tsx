'use client';

/** Everything there is to do, with a picture of each: the way to whatever has no tab of its own. */

import { useEffect, useState } from 'react';
import { BellRing, Calendar, Coffee, Eye, Sparkles, Users } from 'lucide-react';
import { visitLanding } from '@/lib/landing/landing-store';
import { closeOverlay, openOverlay } from '@/lib/phone/phone-store';
import { countOnline, subscribePresence, type ActiveUser } from '@/lib/presence';
import { pushSupport, togglePassAlerts, usePassAlerts, type PushSupport } from '@/lib/push-alerts';
import { openPoint } from '@/lib/point/point-store';
import { viewDeepSky } from '@/lib/solar/solar-store';
import { fetchUpcomingLaunches, formatCountdown, type SpaceLaunch } from '@/lib/space-events';
import { fetchKpIndex } from '@/lib/space-weather';
import { setTonightOpen } from '@/lib/tonight/tonight-store';
import { openWorld } from '@/lib/world-store';
import { CloseButton, LinkRow, SheetTitle, SwitchRow } from './controls';
import { Sheet } from './sheet';

interface ExploreSheetProps {
  activeSimulations: string[];
  onSimulationToggle: (id: string) => void;
  onSupport: () => void;
}

interface Card { name: string; note: string; picture: string; isWide?: boolean; open: () => void }

function PictureCard({ name, note, picture, isWide, open }: Card) {
  return (
    <button
      onClick={() => { closeOverlay(); open(); }}
      className={`relative overflow-hidden rounded-[16px] bg-[#1a1f29] text-left active:scale-[0.98] transition-transform ${isWide ? 'col-span-2 aspect-[2/1]' : 'aspect-[4/3.4]'}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/phone/${picture}.webp`} alt="" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
      <span className="absolute inset-0 bg-[linear-gradient(to_top,rgba(5,7,11,0.92),rgba(5,7,11,0.35)_45%,transparent_75%)]" />
      <span className="absolute inset-x-0 bottom-0 p-3">
        <span className={`block font-bold leading-tight ${isWide ? 'text-[19px]' : 'text-[16px]'}`}>{name}</span>
        <span className="block mt-0.5 text-[13px] leading-snug text-[#c4cad5]">{note}</span>
      </span>
    </button>
  );
}

function useNextLaunch(): SpaceLaunch | undefined {
  const [launches, setLaunches] = useState<SpaceLaunch[]>([]);
  const [, tick] = useState(0);
  useEffect(() => {
    let isGone = false;
    fetchUpcomingLaunches().then(all => { if (!isGone) setLaunches(all); });
    const interval = setInterval(() => tick(n => n + 1), 1000);
    return () => { isGone = true; clearInterval(interval); };
  }, []);
  return launches.find(({ net }) => Date.parse(net) > Date.now());
}

function useKp(): number | null {
  const [kp, setKp] = useState<number | null>(null);
  useEffect(() => {
    let isGone = false;
    fetchKpIndex().then(reading => { if (!isGone && reading) setKp(reading.kp); });
    return () => { isGone = true; };
  }, []);
  return kp;
}

function describeKp(kp: number): string {
  if (kp >= 5) return 'A geomagnetic storm: aurora is likely far from the poles';
  return kp >= 4 ? 'Active: aurora may reach further than usual' : 'Quiet: aurora stays near the poles';
}

const ICON = 'w-[22px] h-[22px] flex-shrink-0';

function PassAlertRow() {
  const { isOn, isBusy, error } = usePassAlerts();
  const [support] = useState<PushSupport>(pushSupport);
  const icon = <BellRing className={`${ICON} text-[#FFB300]`} />;
  if (support === 'supported') {
    return <SwitchRow icon={icon} label="ISS pass alerts" note={error ?? (isBusy ? 'One moment…' : '10 minutes before it flies over you')} isOn={isOn} onToggle={togglePassAlerts} />;
  }
  return (
    <div className="phone-row">
      {icon}
      <span className="flex-1 min-w-0">
        <span className="block">ISS pass alerts</span>
        <span className="block text-[13px] leading-snug text-muted-foreground">
          {support === 'needs-home-screen' ? 'Tap your browser’s Share button, choose Add to Home Screen, and open Skyport from there.' : 'This browser cannot show them.'}
        </span>
      </span>
    </div>
  );
}

export function ExploreSheet({ activeSimulations, onSimulationToggle, onSupport }: ExploreSheetProps) {
  const launch = useNextLaunch();
  const kp = useKp();
  const [users, setUsers] = useState<ActiveUser[] | null>(null);
  useEffect(() => subscribePresence(setUsers), []);

  const isStarlinkOn = activeSimulations.includes('starlink');
  const cards: Card[] = [
    { name: 'Point your phone at the sky', note: 'The name of every star, planet and satellite', picture: 'point', isWide: true, open: openPoint },
    { name: 'Starship Flight 16', note: 'Launch, orbit and both catches, also in VR', picture: 'starship', isWide: true, open: () => onSimulationToggle('starship') },
    { name: 'Space sites', note: 'Real launch pads and telescopes', picture: 'sites', open: () => openWorld('site') },
    { name: 'Stand on the Moon', note: 'Where Apollo 11 landed', picture: 'moon', open: () => { visitLanding('apollo-11'); openWorld('landing'); } },
    { name: 'Nebulae in 3D', note: 'And galaxies, up close', picture: 'nebula', open: () => { viewDeepSky('m42'); openWorld('solar'); } },
    { name: 'Your sky tonight', note: 'A picture to share', picture: 'tonight', open: () => setTonightOpen(true) },
    {
      name: 'Artemis II', note: 'Fly around the Moon again', picture: 'artemis',
      open: () => { if (activeSimulations.includes('artemis-ii')) onSimulationToggle('artemis-ii'); onSimulationToggle('artemis-ii'); },
    },
    { name: 'Starlink', note: isStarlinkOn ? 'Shown. Tap to hide its links' : 'The whole network and its links', picture: 'starlink', open: () => onSimulationToggle('starlink') },
  ];

  return (
    <Sheet
      label="Explore" rests="full" isModal onClose={closeOverlay}
      head={<SheetTitle title="Explore"><CloseButton onClick={closeOverlay} /></SheetTitle>}
    >
      <div className="grid grid-cols-2 gap-2.5">{cards.map(card => <PictureCard key={card.name} {...card} />)}</div>

      <h3 className="phone-heading">Right now in space</h3>
      <div className="phone-group">
        <LinkRow
          icon={<Calendar className={`${ICON} text-[#00D4FF]`} />} label="Launches and events"
          note={launch ? `Next: ${launch.name.replace(' | ', ', ')}` : 'Launches, spacewalks, meteor showers'}
          value={launch && formatCountdown(launch.net)} onClick={() => openOverlay('events')}
        />
        <PassAlertRow />
        {kp !== null && (
          <div className="phone-row">
            <Sparkles className={`${ICON} text-[#7dffb0]`} />
            <span className="flex-1 min-w-0">
              <span className="block">Northern and southern lights</span>
              <span className="block text-[13px] leading-snug text-muted-foreground">{describeKp(kp)} (NOAA)</span>
            </span>
            <span className="phone-digits text-[14px] text-muted-foreground">Kp {kp.toFixed(1)}</span>
          </div>
        )}
      </div>

      <h3 className="phone-heading">Skyport</h3>
      <div className="phone-group">
        <LinkRow icon={<Eye className={`${ICON} text-[#d39bff]`} />} label="What to show" note="Kinds of satellites, globe and graphics" onClick={() => openOverlay('show')} />
        {users && (
          <div className="phone-row">
            <Users className={`${ICON} text-[#00FF41]`} />
            <span className="flex-1">People here now</span>
            <span className="phone-digits">{countOnline(users).toLocaleString('en-US')}</span>
          </div>
        )}
        <LinkRow icon={<Coffee className={`${ICON} text-[#FFB300]`} />} label="Support Skyport" onClick={() => { closeOverlay(); onSupport(); }} />
      </div>
      <p className="mt-5 text-[13px] leading-snug text-muted-foreground">Orbits: CelesTrak. Worlds and spacecraft: NASA JPL. Launches: Launch Library 2. Aurora: NOAA. The pictures above are views from Skyport; the photo of the Orion Nebula in one of them is by ESO/Igor Chekalin (CC BY 4.0).</p>
    </Sheet>
  );
}
