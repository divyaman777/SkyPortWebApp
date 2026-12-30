'use client';

/** The chosen satellite, or the Moon: its name, ways to look at it and what matters most; the rest further down. */

import { Antenna, Radio, Tv } from 'lucide-react';
import { launchYear, useCatalog } from '@/lib/catalog';
import { revealView } from '@/lib/phone/phone-store';
import { plainWords } from '@/lib/phone/plain-words';
import { categoryColors, categoryLabels, type Satellite, type SatelliteSignal } from '@/lib/satellite-data';
import { getSpacecraftModel } from '@/lib/spacecraft-models';
import { STARLINK_SPECS } from '@/lib/starlink-data';
import { FIRST_LASER_NORAD_ID, isStarlink } from '@/lib/starlink-links';
import { setView, useView } from '@/lib/view-store';
import { FactTable, type FactRow } from '../fact-table';
import { describeModel } from '../model-source';
import { useOrbitForecast } from '../orbit-forecast';
import { PassAlerts } from '../pass-alerts';
import { ConnectButton, formatPosition } from '../satellite-detail';
import { ShareButton } from '../share-button';
import { FIRST_V2_YEAR } from '../starlink-detail';
import { cameraOptions } from '../view-controls';
import { EarthClockPill } from './clock';
import { ChipRow } from './chip-row';
import { CloseButton, SheetTitle, Stats, type Stat } from './controls';
import { Sheet } from './sheet';

const LONG_PERIOD_MINUTES = 2 * 1440;

/** Where to look at it from. */
export function CameraChips(subject: { isIss: boolean; isMission: boolean }) {
  const { cameraMode } = useView();
  return (
    <ChipRow label="Camera view" chosen={cameraMode}>
      {cameraOptions(subject).map(({ mode, label, icon: Icon }) => (
        <button key={mode} onClick={() => { setView({ cameraMode: mode }); revealView(); }} aria-pressed={cameraMode === mode} className="phone-chip"><Icon aria-hidden />{label}</button>
      ))}
    </ChipRow>
  );
}

function statsOf({ altitude, velocity, period }: Satellite): Stat[] {
  const orbit = period < LONG_PERIOD_MINUTES ? `${period.toFixed(1)} min` : `${(period / 1440).toFixed(1)} days`;
  return [
    ['Height', `${Math.round(altitude).toLocaleString('en-US')} km`],
    ['Speed', `${velocity.toFixed(2)} km/s`],
    ...(period > 0 ? [['One orbit', orbit] as Stat] : []),
  ];
}

function useFacts(satellite: Satellite): FactRow[] {
  const forecast = useOrbitForecast(satellite);
  const { type, category, launchDate, country, status, inclination, noradId, special } = satellite;
  const year = launchDate ? null : launchYear(noradId);
  const facts: [string, string | number | null | undefined | false][] = [
    ...forecast.map(({ label, value }): FactRow => [plainWords(label), value]),
    ['Above', formatPosition(satellite)],
    ['Tilt of its orbit', inclination > 0 && `${inclination.toFixed(1)}°`],
    ['Type', type],
    ['Group', categoryLabels[category]],
    ['Launched', launchDate ?? year],
    ['From', country],
    ['Status', plainWords(status)],
    ['Catalogue number', noradId > 0 && noradId],
    ['3D model', special !== 'MOON' && describeModel(getSpacecraftModel(satellite))],
  ];
  return facts.flatMap(([label, value]): FactRow[] => (value ? [[label, String(value)]] : []));
}

const SIGNAL_ICONS: Record<SatelliteSignal['type'], typeof Radio> = { AMATEUR_RADIO: Radio, SSTV_IMAGES: Tv, TELEMETRY: Antenna, BROADCAST: Radio };

function Signals({ signals }: { signals: SatelliteSignal[] }) {
  return (
    <section>
      <h3 className="phone-heading">What it sends</h3>
      <div className="phone-group">
        {signals.map(({ type, frequency, mode, status, description }, k) => {
          const Icon = SIGNAL_ICONS[type];
          return (
            <div key={k} className="phone-row">
              <Icon aria-hidden className="w-5 h-5 flex-shrink-0 text-[#00D4FF]" />
              <span className="flex-1 min-w-0">
                <span className="block">{plainWords(type)}{frequency && <span className="phone-digits text-[14px]"> {frequency}</span>}</span>
                <span className="block text-[13px] text-muted-foreground">{[mode, status, description].filter(Boolean).join(' · ')}</span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function StarlinkFacts({ noradId }: { noradId: number }) {
  const catalog = useCatalog();
  const inOrbit = catalog?.entries.filter(entry => isStarlink(entry.name)).length;
  const year = launchYear(noradId);
  const hasLasers = noradId >= FIRST_LASER_NORAD_ID;
  const S = STARLINK_SPECS;
  return (
    <>
      <section>
        <h3 className="phone-heading">A typical Starlink (v2 Mini)</h3>
        {year !== null && year < FIRST_V2_YEAR && <p className="mb-2 text-[14px] text-[#FFC94D]">This one is an earlier, smaller version.</p>}
        <FactTable rows={[
          ['Mass at launch', `${S.launchMassKg} kg`],
          ['Body', S.bodyDimensions],
          ['Solar panels', `${S.solarArraySpan} span`],
          ['Power', `${S.powerKw} kW`],
          ['Engine', S.propulsion],
          ['Built to last', `${S.designLifeYears} years`],
          ['Rocket', S.launchVehicle],
          ['Laser links', hasLasers ? `${S.laserTerminals}, to neighbours in space` : 'Probably none (before Sept 2021)'],
          ['Data rate', `${S.perSatThroughputGbps} Gbps`],
        ]} />
      </section>
      <section>
        <h3 className="phone-heading">All of them</h3>
        <FactTable rows={[
          ...(inOrbit ? [['In orbit', inOrbit.toLocaleString('en-US')] as FactRow] : []),
          ['Coverage', S.coverage],
          ['Subscribers', S.subscribers],
        ]} />
      </section>
      <p className="mt-4 text-[13px] leading-snug text-muted-foreground">
        Orbit: CelesTrak. Specs: FCC filings, SpaceX public records. SpaceX does not publish live laser links; the lines on the globe connect each satellite to its likely neighbours.
      </p>
    </>
  );
}

export function SatelliteSheet({ satellite, onClose, getLink }: { satellite: Satellite; onClose: () => void; getLink: () => string }) {
  const { name, type, category, registryId, statusNote, signals } = satellite;
  const isIss = registryId === 'iss';
  const isOneStarlink = !registryId && isStarlink(name);
  return (
    <Sheet
      label={name}
      subject={satellite.id}
      onClose={onClose}
      floats={<><span /><EarthClockPill /></>}
      head={
        <>
          <SheetTitle title={name} note={type ?? categoryLabels[category]} color={categoryColors[category]}>
            <ShareButton title={name} getLink={getLink} isRound />
            <CloseButton onClick={onClose} />
          </SheetTitle>
          <CameraChips isIss={isIss} isMission={false} />
          <Stats stats={statsOf(satellite)} />
        </>
      }
    >
      <div className="space-y-4">
        {statusNote && <p className="text-[14px] leading-snug text-[#FFC94D]">{statusNote}</p>}
        {!isOneStarlink && <ConnectButton satellite={satellite} />}
        {isIss && <PassAlerts />}
        <FactTable rows={useFacts(satellite)} />
        {signals && signals.length > 0 && <Signals signals={signals} />}
        {isOneStarlink && <StarlinkFacts noradId={satellite.noradId} />}
      </div>
    </Sheet>
  );
}
