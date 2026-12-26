'use client';

/** Standing at a landing place on another world: the 3D scene with its controls and panel. */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Compass, ExternalLink, Info, Orbit, Rocket, Tag } from 'lucide-react';
import { useLoaded } from '@/hooks/use-loaded';
import { LANDED_MODELS } from '@/lib/landing/landed-models';
import { loadLanding, type LandingDetails } from '@/lib/landing/landing-data';
import { getLandingView, setLandingView, useLandingView, visitLanding } from '@/lib/landing/landing-store';
import { getLandingPlace, LANDING_PLACES, type LandingPlace } from '@/lib/landing/places';
import { getBody } from '@/lib/solar/bodies';
import { formatDate, formatNumber } from '@/lib/solar/format';
import { visitBody } from '@/lib/solar/solar-store';
import { openWorld } from '@/lib/world-store';
import { LandedPanel } from '../solar/landed-panel';
import { TOOLBAR_BUTTON, ToolbarMenu } from '../solar/toolbar-menu';
import { buildLandedStage } from './landed-stage';
import { LandingLabels, newLandingLabelBoard } from './landing-labels';
import { LandingScene } from './landing-scene';

const WORLD_NAMES: Record<LandingPlace['world'], string> = { moon: 'the Moon', mars: 'Mars' };

function leaveToSpace(): void {
  visitBody(getLandingView().craftId);
  openWorld('solar');
}

function PlacePicker({ onPicked }: { onPicked: () => void }) {
  const { placeId } = useLandingView();
  const worlds = (Object.keys(WORLD_NAMES) as LandingPlace['world'][])
    .map(world => ({ world, places: LANDING_PLACES.filter(place => place.world === world) }))
    .filter(({ places }) => places.length > 0);
  return (
    <div className="overflow-y-auto p-2 space-y-3">
      {worlds.map(({ world, places }) => (
        <section key={world}>
          <h3 className="text-[10px] px-1 mb-1 text-[#7dffb0]">ON {WORLD_NAMES[world].toUpperCase()}</h3>
          {places.map(({ id, name }) => (
            <button
              key={id}
              onClick={() => { visitLanding(id); onPicked(); }}
              aria-pressed={id === placeId}
              className={`w-full text-left text-xs px-2 py-1.5 max-sm:py-2.5 rounded transition-colors ${id === placeId ? 'bg-white/15' : 'hover:bg-white/10'}`}
            >
              {name}
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}

function LightNote({ photo: { takenAt }, earth }: LandingDetails) {
  const sky = earth ? 'The Sun and Earth stand where they stood that day.' : 'The Sun stands where it stood that day.';
  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 glass-panel rounded px-3 py-2 max-sm:py-1.5 font-mono text-[11px] max-sm:text-[10px] w-max max-w-[calc(100%-1rem)] text-center text-muted-foreground">
      {takenAt ? `The real ground, photographed from orbit on ${formatDate(takenAt)}. ${sky}` : 'The real ground, photographed from orbit.'}
    </div>
  );
}

function modelNote(craftId: string): string {
  const model = LANDED_MODELS[craftId];
  const name = getBody(craftId)!.name;
  if (!model) return `There is no free 3D model that is true to ${name}, so only its place is marked.`;
  const origin = model.note ?? '3D model by NASA, at its true size.';
  const heading = model.heading === undefined
    ? 'Which way it really faces is not known here: it is turned to the Sun.'
    : 'It faces west, the way the crew flew in; the exact angle may differ a little.';
  return `${origin} ${heading}`;
}

function GroundNotes({ craftId, details }: { craftId: string; details: LandingDetails }) {
  const { photo, heightsCredit, world, atLanding } = details;
  return (
    <>
      {atLanding && (
        <p className="text-xs leading-relaxed text-[#5fe0ff]">
          This is where it landed. Since then it has driven on to land that no public map shows in such detail; its place today is marked on the globe.
        </p>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">{modelNote(craftId)}</p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        The ground is measured, not drawn: heights and photos from orbit, {formatNumber(photo.metresPerPixel, 2)} m per pixel around the landing place. Only the finest grain up close is added.
        {world === 'moon' && ' There are no stars because the sunlit ground outshines them, as in the astronauts’ photos.'}
        {world === 'mars' && ' The photos are black and white: ground and sky have the colours that the camera of Mars Pathfinder measured.'}
      </p>
      <p className="text-[10px] text-muted-foreground">
        Photo:{' '}
        <a href={photo.page} target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:underline">{photo.credit} <ExternalLink className="w-3 h-3 inline" /></a>
        <br />Heights: {heightsCredit}
      </p>
    </>
  );
}

export default function LandingView() {
  const { placeId, craftId, isPanelOpen, showLabels, isLandingDay } = useLandingView();
  const place = getLandingPlace(placeId)!;
  const { value: landing, hasFailed } = useLoaded(placeId, loadLanding);
  const items = useMemo(() => (landing ? buildLandedStage(landing, isLandingDay) : []), [landing, isLandingDay]);
  const board = useMemo(newLandingLabelBoard, []);
  const [readyId, setReadyId] = useState<string | null>(null);
  const markReady = useCallback(() => setReadyId(placeId), [placeId]);
  const [isPicking, setIsPicking] = useState(false);
  const isReady = readyId === placeId;
  const hasFlownHome = place.craft.some(id => LANDED_MODELS[id]?.leftBehind);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body || e.key !== 'Escape') return;
      setIsPicking(false);
      if (getLandingView().isPanelOpen) setLandingView({ isPanelOpen: false });
      else leaveToSpace();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className={`fixed inset-0 pt-14 pb-10 z-[36] bg-black transition-[padding] duration-300 ${isPanelOpen ? 'md:pr-[380px] max-md:pb-[calc(45dvh_+_2.5rem)]' : ''}`}>
        <div className="relative w-full h-full overflow-hidden">
          {landing && <LandingScene key={placeId} landing={landing} items={items} board={board} onReady={markReady} />}
          {landing && <LandingLabels board={board} items={items} />}
          <div className={`absolute inset-0 bg-black flex items-center justify-center font-mono text-sm text-[#00FF41] transition-opacity duration-700 ${isReady ? 'opacity-0 pointer-events-none' : ''}`} role="status">
            {hasFailed
              ? <span className="text-[#FFB300] px-6 text-center">This place could not be loaded. Check your connection and try again.</span>
              : !isReady && <span className="animate-pulse">Landing on {WORLD_NAMES[place.world]}...</span>}
          </div>
          {isPicking && <div className="absolute inset-0 z-[34]" onClick={() => setIsPicking(false)} />}
          <div className="absolute top-3 left-3 right-3 z-[35] font-mono text-[11px] flex flex-wrap items-start gap-2 pointer-events-none [&>*]:pointer-events-auto">
            <button onClick={leaveToSpace} className={`${TOOLBAR_BUTTON} !text-[#7fb4ff]`} title="Back to space">
              <Orbit className="w-3.5 h-3.5" /> TAKE OFF
            </button>
            <ToolbarMenu label="GO TO" icon={<Compass className="w-3.5 h-3.5 text-[#FFB300]" />} isOpen={isPicking} onToggle={() => setIsPicking(open => !open)} width="sm:w-96">
              <PlacePicker onPicked={() => setIsPicking(false)} />
            </ToolbarMenu>
            <button onClick={() => setLandingView({ showLabels: !showLabels })} aria-pressed={showLabels} className={`${TOOLBAR_BUTTON} ${showLabels ? '!text-foreground' : ''}`}>
              <Tag className="w-3.5 h-3.5 text-[#00D4FF]" /> NAMES
            </button>
            {hasFlownHome && (
              <button
                onClick={() => setLandingView({ isLandingDay: !isLandingDay })}
                className={TOOLBAR_BUTTON}
                title={isLandingDay ? 'Show what stands there today: the upper half flew the crew back to orbit' : 'Show the whole lander, with the crew’s cabin on top'}
              >
                <Rocket className="w-3.5 h-3.5 text-[#d39bff]" /> {isLandingDay ? 'AS IT IS TODAY' : 'AS ON LANDING DAY'}
              </button>
            )}
            {!isPanelOpen && (
              <button onClick={() => setLandingView({ isPanelOpen: true })} className={TOOLBAR_BUTTON}>
                <Info className="w-3.5 h-3.5 text-[#6dffa8]" /> ABOUT
              </button>
            )}
          </div>
          {landing && <LightNote {...landing.details} />}
        </div>
      </div>
      {isPanelOpen && landing && (
        <LandedPanel key={craftId} body={getBody(craftId)!} onClose={() => setLandingView({ isPanelOpen: false })}>
          <GroundNotes craftId={craftId} details={landing.details} />
        </LandedPanel>
      )}
    </>
  );
}
