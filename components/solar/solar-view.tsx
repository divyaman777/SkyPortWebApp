'use client';

/** The solar system: the 3D scene with its controls and panel. */

import { useEffect, useMemo, useState } from 'react';
import { Compass, Eye, Footprints, Globe, History, Maximize } from 'lucide-react';
import { usePastMission } from '@/hooks/use-past-mission';
import { LANDED_MODELS } from '@/lib/landing/landed-models';
import { visitLanding } from '@/lib/landing/landing-store';
import { landingPlaceOf } from '@/lib/landing/places';
import { usePhone } from '@/lib/phone/phone';
import { getBody, type SolarBody } from '@/lib/solar/bodies';
import { getDeepSkyObject } from '@/lib/solar/deep-sky';
import { getSolarView, setSolarView, useSolarView, type SolarViewState } from '@/lib/solar/solar-store';
import { getSolarClock, setSolarPaused } from '@/lib/solar/solar-clock';
import { openWorld } from '@/lib/world-store';
import { Leaving } from '../phone/leaving';
import { SolarFloats, SolarHomeSheet } from '../phone/solar-home';
import type { PhoneExtras } from '../place-panel';
import { worldFrame } from '../world-frame';
import { CraftPortrait } from './craft-portrait';
import { DeepSkyPanel } from './deep-sky-panel';
import { LabelBoard, SolarLabels } from './solar-labels';
import { LandedList } from './landed-list';
import { LandedPanel } from './landed-panel';
import { SOLAR_OPTIONS, SolarScaleNote } from './solar-options';
import { SolarPanel } from './solar-panel';
import { SolarScene } from './solar-scene';
import { SolarTimeBar } from './solar-time-bar';
import { MomentList } from './moment-list';
import { TOOLBAR_BUTTON, ToolbarMenu } from './toolbar-menu';
import { WorldPicker } from './world-picker';

function Options({ view }: { view: SolarViewState }) {
  return (
    <div className="p-2">
      {SOLAR_OPTIONS.map(({ key, label }) => (
        <button
          key={key}
          role="switch"
          aria-checked={view[key]}
          onClick={() => setSolarView({ [key]: !view[key] })}
          className="w-full flex items-center gap-2 px-1 py-1.5 text-left hover:bg-[rgba(0,255,65,0.05)] rounded"
        >
          <span className="text-[#00FF41]">[{view[key] ? 'x' : '\u00A0'}]</span>
          <span className={`caps ${view[key] ? 'text-foreground' : 'text-muted-foreground'}`}>{label}</span>
        </button>
      ))}
      <p className="text-micro text-muted-foreground mt-2 px-1 leading-relaxed font-sans">
        <SolarScaleNote />
      </p>
    </div>
  );
}

type Menu = 'worlds' | 'moments' | 'options';

const PHONE_EXTRAS: PhoneExtras = { floats: <SolarFloats /> };

function LandedCraft({ body }: { body: SolarBody }) {
  const place = landingPlaceOf(body.id);
  const model = LANDED_MODELS[body.id];
  return (
    <LandedPanel body={body} onClose={() => setSolarView({ selectedId: null })} phone={PHONE_EXTRAS}>
      {place && (
        <button
          onClick={() => {
            visitLanding(place.id, body.id);
            openWorld('landing');
          }}
          className="w-full flex items-center justify-center gap-2 rounded border border-[#7dffb0]/60 text-[#7dffb0] hover:bg-[#7dffb0]/10 px-3 py-2.5 text-xs transition-colors"
        >
          <Footprints className="w-4 h-4" /> <span className="caps">Stand on the ground there</span>
        </button>
      )}
      {model && !place && (
        <>
          <CraftPortrait file={model.file} name={body.name} />
          <p className="text-micro leading-relaxed text-muted-foreground">{model.note ?? '3D model by NASA.'}</p>
        </>
      )}
      <LandedList world={getBody(body.parent!)!} except={body.id} />
    </LandedPanel>
  );
}

/** The ways to go and to look, over the view on a computer. */
function Toolbar({ view }: { view: SolarViewState }) {
  const place = view.deepSkyId ?? view.selectedId ?? view.focusId;
  const [opened, setOpened] = useState<{ menu: Menu; place: string } | null>(null);
  const menu = opened?.place === place ? opened.menu : null; // going somewhere else closes it
  const closeMenu = () => setOpened(null);
  const toggleMenu = (name: Menu) => () => setOpened(menu === name ? null : { menu: name, place });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.target === document.body && e.key === 'Escape') setOpened(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      {menu && <div className="absolute inset-0 z-[34]" onClick={closeMenu} />}
      <div className="absolute top-3 left-3 right-3 z-[35] font-mono text-tiny flex flex-wrap items-start gap-2 pointer-events-none [&>*]:pointer-events-auto">
        <button onClick={() => openWorld('earth')} className={`${TOOLBAR_BUTTON} !text-[#7fb4ff]`} title="Back to Earth and its satellites">
          <Globe className="w-3.5 h-3.5" /> EARTH VIEW
        </button>
        <ToolbarMenu label="GO TO" icon={<Compass className="w-3.5 h-3.5 text-[#FFB300]" />} isOpen={menu === 'worlds'} onToggle={toggleMenu('worlds')}>
          <WorldPicker onPicked={closeMenu} />
        </ToolbarMenu>
        <ToolbarMenu label="MOMENTS" icon={<History className="w-3.5 h-3.5 text-[#d39bff]" />} isOpen={menu === 'moments'} onToggle={toggleMenu('moments')} width="sm:w-96">
          <MomentList onPicked={closeMenu} />
        </ToolbarMenu>
        <ToolbarMenu label="VIEW" icon={<Eye className="w-3.5 h-3.5 text-[#00D4FF]" />} isOpen={menu === 'options'} onToggle={toggleMenu('options')} width="sm:w-64">
          <Options view={view} />
        </ToolbarMenu>
        {(view.focusId !== 'sun' || view.selectedId || view.deepSkyId) && (
          <button onClick={() => setSolarView({ focusId: 'sun', selectedId: null, deepSkyId: null, flight: view.flight + 1 })} className={TOOLBAR_BUTTON} title="See the whole inner solar system">
            <Maximize className="w-3.5 h-3.5" /> WHOLE SYSTEM
          </button>
        )}
      </div>
      {!view.deepSkyId && <SolarTimeBar />}
    </>
  );
}

export default function SolarSystemView() {
  const view = useSolarView();
  const isPhone = usePhone();
  usePastMission(view.focusId);
  const board = useMemo(() => new LabelBoard(), []);
  const selected = view.selectedId ? getBody(view.selectedId) : undefined;
  const deepSky = view.deepSkyId ? getDeepSkyObject(view.deepSkyId) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSolarPaused(!getSolarClock().paused);
      } else if (e.key === 'Escape') {
        const { selectedId, deepSkyId } = getSolarView();
        if (selectedId || deepSkyId) setSolarView({ selectedId: null, deepSkyId: null });
        else openWorld('earth');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // On a phone the same sheet goes on to the next world; a panel is built anew
  const keyOf = (id: string) => (isPhone ? 'sheet' : id);
  const panel = selected
    ? selected.kind === 'landed' ? <LandedCraft key={keyOf(selected.id)} body={selected} /> : <SolarPanel key={keyOf(selected.id)} body={selected} phone={PHONE_EXTRAS} />
    : deepSky && <DeepSkyPanel key={keyOf(deepSky.id)} object={deepSky} phone={PHONE_EXTRAS} />;

  return (
    <>
      <div className={worldFrame(!!panel)}>
        <div className="relative w-full h-full">
          <SolarScene board={board} />
          <SolarLabels board={board} />
          {!isPhone && <Toolbar view={view} />}
        </div>
      </div>
      {isPhone ? <Leaving>{panel}</Leaving> : panel}
      {isPhone && <Leaving>{!panel && <SolarHomeSheet />}</Leaving>}
    </>
  );
}
