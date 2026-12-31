'use client';

/** What lies over the picture in VR. Behind a viewer that is next to nothing: there the words stand in the space itself. */

import { useEffect, useRef, useState } from 'react';
import { ChevronRight, List, LocateFixed, RotateCw, X } from 'lucide-react';
import { trackVr } from '@/lib/analytics';
import { usePlayer } from '@/lib/ride/ride-player';
import { VR_CAPTIONS, VR_SCENES, vrLightAt, vrSceneAt } from '@/lib/starship/vr-cut';
import { offView, OUT_OF_SIGHT } from '@/lib/vr/off-view';
import { Captions, Controls, useEachFrame, type FilmGuide } from '../ride/ride-overlay';
import { Menu, useLookAround } from './flight-controls';
import { useScreen } from './use-data-display';
import type { VrSession } from './vr-session';

const GUIDE: FilmGuide = { label: 'Place in the flight', marks: VR_SCENES.slice(1).map(({ start }) => start), nameAt: time => vrSceneAt(time).name };
const SENSOR_PATIENCE_MS = 2500;

interface ScreenProps {
  session: VrSession;
  hasSound: boolean;
  onSoundToggle: () => void;
  onLeave: () => void;
}

/** Some browsers never say how the phone is held, and do not say that either. */
function useIsStill(session: VrSession): boolean {
  const [isStill, setIsStill] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setIsStill(!session.hasSensors), SENSOR_PATIENCE_MS);
    return () => clearInterval(timer);
  }, [session]);
  return isStill;
}

function ViewerScreen({ session, onLeave }: Pick<ScreenProps, 'session' | 'onLeave'>) {
  const isUpright = useScreen('(orientation: portrait)');
  const isStill = useIsStill(session);
  useEffect(() => { if (isUpright) session.guide?.rest(); }, [isUpright, session]);
  return (
    <>
      <div className="vr-touch" onPointerDown={() => session.guide?.press()} />
      {isUpright && (
        <div className="vr-turn" role="status">
          <RotateCw aria-hidden />
          <b>Turn your phone sideways</b>
          <span>If the picture does not turn with it, switch off the rotation lock.</span>
        </div>
      )}
      {isStill && !isUpright && <p className="vr-note" role="alert">This browser does not tell how the phone is held. Open the page in Safari or Chrome, or go back and choose “Without a viewer”.</p>}
      <button className="ride-round vr-leave" onClick={onLeave} aria-label="Leave VR"><X aria-hidden /></button>
    </>
  );
}

/** Points to what there is to see while that is out of the picture. */
function Pointer({ session }: { session: VrSession }) {
  const arrow = useRef<HTMLDivElement>(null);
  useEachFrame(() => {
    if (!arrow.current || !session.shot) return;
    const { angle, way } = offView(session.shot);
    const isLost = angle > OUT_OF_SIGHT && session.player.getState().isPlaying;
    arrow.current.style.opacity = isLost ? '1' : '0';
    if (isLost) arrow.current.style.transform = `rotate(${-way}rad)`;
  });
  return <div ref={arrow} className="vr-pointer" aria-hidden><ChevronRight /></div>;
}

function WindowScreen({ session, hasSound, onSoundToggle, onLeave }: ScreenProps) {
  const { player } = session;
  const { isOver } = usePlayer(player);
  const isStill = useIsStill(session);
  const touch = useLookAround(session);
  const curtain = useRef<HTMLDivElement>(null);
  useEachFrame(() => { if (curtain.current) curtain.current.style.opacity = isOver ? '0' : player.isLanding ? '1' : String(1 - vrLightAt(player.time)); });
  return (
    <>
      <div className="vr-touch" {...touch} />
      <div ref={curtain} className="flight-curtain" />
      <Pointer session={session} />
      {isStill && !isOver && <p className="vr-note" role="status">Drag to look around.</p>}
      {!isOver && (
        <>
          <Captions captions={VR_CAPTIONS} player={player} />
          <Controls player={player} guide={GUIDE} hasSound={hasSound} onSoundToggle={onSoundToggle} onClose={onLeave}>
            <Menu label="Jump to a scene" icon={<List />}>
              {close => VR_SCENES.map(({ name, start }) => (
                <button key={name} aria-pressed={vrSceneAt(player.time).name === name} onClick={() => { player.seek(start); close(); }}><b>{name}</b></button>
              ))}
            </Menu>
            <button className="ride-round" onClick={() => session.recentre()} aria-label="Put the rocket in front of me"><LocateFixed /></button>
          </Controls>
        </>
      )}
      {isOver && (
        <section className="ride-boarding ride-end" aria-label="The flight is over">
          <h1>Both came home</h1>
          <p>The ship after 22 and a half hours, and 14 trips around the Earth.</p>
          <div className="ride-next">
            <button className="ride-start" onClick={() => player.play()}>Fly again</button>
            <button onClick={onLeave}>Leave VR</button>
          </div>
        </section>
      )}
    </>
  );
}

export function VrScreen(props: ScreenProps) {
  const { session } = props;
  const { isOver } = usePlayer(session.player);
  useEffect(() => { if (isOver) trackVr('home', session.mode); }, [isOver, session]);
  return session.mode === 'viewer' ? <ViewerScreen {...props} /> : <WindowScreen {...props} />;
}
