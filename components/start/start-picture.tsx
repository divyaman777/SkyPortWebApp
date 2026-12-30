'use client';

/** The Earth as it is lit now, standing in for the globe until the 3D code has loaded. */

import { useEffect, useRef, useState } from 'react';
import { isPhone } from '@/lib/phone/phone';
import { isCovered, nextRoomIn } from '@/lib/phone/room';
import {
  frameEarth, focalLength, globeArea, GLOBE_DISTANCE, GLOBE_PITCH, phoneGlobeArea, phoneGlobeDistance, startYaw, type CanvasArea,
} from '@/lib/start/framing';
import { getStart, getWelcomeShare, reportLoaded, subscribeStart } from '@/lib/start/start-store';
import { getView } from '@/lib/view-store';
import { createStartEarth, type EarthView, type StartEarth } from './start-earth';

const MAX_PIXEL_RATIO = 2;

/** Where the globe will be once the start page has gone. */
function areaOfGlobe(screen: { width: number; height: number }): CanvasArea {
  if (!isPhone()) return globeArea(screen.width, screen.height);
  return isCovered() ? nextRoomIn(screen) : phoneGlobeArea(screen.width, screen.height); // the bars may still be loading
}

/** What the 3D camera shows, or will show, at this moment. */
function currentView(): EarthView {
  const screen = { width: window.innerWidth, height: window.innerHeight };
  const canvas = getStart().isWelcoming ? { left: 0, top: 0, ...screen } : areaOfGlobe(screen);
  const globeDistance = isPhone() ? phoneGlobeDistance(canvas) : GLOBE_DISTANCE;
  const { distance, shiftX, shiftY } = frameEarth(canvas, screen, getWelcomeShare(), globeDistance);
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  return {
    yaw: startYaw(),
    pitch: GLOBE_PITCH,
    distance,
    width: Math.round(screen.width * ratio),
    height: Math.round(screen.height * ratio),
    focal: focalLength(canvas.height) * ratio,
    offsetX: (canvas.left + canvas.width / 2 + shiftX - screen.width / 2) * ratio,
    offsetY: (canvas.top + canvas.height / 2 + shiftY - screen.height / 2) * ratio,
  };
}

export function StartPicture() {
  const holder = useRef<HTMLDivElement>(null);
  const [isUnsupported, setIsUnsupported] = useState(false);
  if (isUnsupported) throw new Error('This browser has no WebGL 2'); // the globe could not start either: LoadGuard says so

  useEffect(() => {
    // Its own canvas each time: one whose WebGL was given back cannot be used again
    const canvas = document.createElement('canvas');
    canvas.className = 'start-picture';
    holder.current!.append(canvas);
    let earth: StartEarth | null = null;
    let isCancelled = false;
    let frame = 0;

    // The picture only changes with the window and on the way to the globe
    const draw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        earth?.draw(currentView(), new Date());
        const share = getWelcomeShare();
        if (share > 0 && share < 1) draw();
      });
    };

    const { quality, trueScale } = getView();
    createStartEarth(canvas, quality, trueScale)
      .then(created => {
        if (isCancelled) {
          created?.dispose();
          return;
        }
        if (!created) {
          setIsUnsupported(true);
          return;
        }
        earth = created;
        created.draw(currentView(), new Date());
        canvas.dataset.drawn = 'true';
      })
      .catch(err => console.warn('[SKYPORT] No start picture:', err)) // the globe follows in any case
      .finally(() => reportLoaded('picture'));

    window.addEventListener('resize', draw);
    const stopListening = subscribeStart(draw);
    return () => {
      isCancelled = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', draw);
      stopListening();
      earth?.dispose();
      canvas.remove();
    };
  }, []);

  return <div ref={holder} aria-hidden="true" className="w-full h-full" />;
}
