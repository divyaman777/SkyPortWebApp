'use client';

/** The solar system with nothing chosen: the worlds in a row, and everything else one pull away. */

import { useState } from 'react';
import { Maximize } from 'lucide-react';
import { getBody } from '@/lib/solar/bodies';
import { setSolarView, useSolarView, visitBody } from '@/lib/solar/solar-store';
import { MomentList } from '../solar/moment-list';
import { SOLAR_OPTIONS, SolarScaleNote } from '../solar/solar-options';
import { WorldPicker } from '../solar/world-picker';
import { SolarClockPill } from './clock';
import { Segments, SwitchRow } from './controls';
import { Sheet } from './sheet';

const FAMOUS = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'voyager-1'].map(id => getBody(id)!);

const SECTIONS = [{ value: 'places', label: 'Places' }, { value: 'moments', label: 'Moments' }, { value: 'view', label: 'What to show' }] as const;
type Section = (typeof SECTIONS)[number]['value'];

/** What lies on the view of the solar system, whatever is chosen there. */
export function SolarFloats() {
  const { focusId, selectedId, deepSkyId, flight } = useSolarView();
  const isWhole = focusId === 'sun' && !selectedId && !deepSkyId;
  return (
    <>
      {isWhole ? <span /> : (
        <button onClick={() => setSolarView({ focusId: 'sun', selectedId: null, deepSkyId: null, flight: flight + 1 })} className="phone-float px-4">
          <Maximize className="w-[17px] h-[17px]" /> Whole system
        </button>
      )}
      {deepSkyId ? <span /> : <SolarClockPill />}
    </>
  );
}

export function SolarHomeSheet() {
  const view = useSolarView();
  const [section, setSection] = useState<Section>('places');
  const nothing = () => {}; // choosing a world replaces this sheet by its own
  return (
    <Sheet
      label="Solar system"
      isAboveTabs
      floats={<SolarFloats />}
      head={
        <div className="phone-chips pb-3.5">
          {FAMOUS.map(({ id, name, color }) => (
            <button key={id} onClick={() => visitBody(id)} className="phone-chip">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />{name}
            </button>
          ))}
        </div>
      }
    >
      <Segments label="Section" options={SECTIONS} value={section} onChoose={setSection} />
      <div className="mt-3">
        {section === 'places' && <div className="-mx-2"><WorldPicker onPicked={nothing} /></div>}
        {section === 'moments' && <div className="-mx-2"><MomentList onPicked={nothing} /></div>}
        {section === 'view' && (
          <>
            <div className="phone-group">
              {SOLAR_OPTIONS.map(({ key, label }) => <SwitchRow key={key} label={label} isOn={view[key]} onToggle={() => setSolarView({ [key]: !view[key] })} />)}
            </div>
            <p className="mt-4 text-[13px] leading-snug text-muted-foreground"><SolarScaleNote /></p>
          </>
        )}
      </div>
    </Sheet>
  );
}
