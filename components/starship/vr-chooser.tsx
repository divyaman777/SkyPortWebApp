'use client';

/** Before VR: with a viewer or without one, and how the picture is fitted to the viewer. */

import { useEffect, useState } from 'react';
import { ArrowLeft, RectangleGoggles, Smartphone } from 'lucide-react';
import { trackVr } from '@/lib/analytics';
import { CARD_SIDE_MM, FEWEST, mostForCard, readFit, rememberFit, type Fit } from '@/lib/vr/fit';
import { VIEWERS, type ViewerId } from '@/lib/vr/optics';
import { isPhone } from '@/lib/vr/screen';
import type { Vr } from './use-vr';

type Page = 'choice' | 'viewer' | 'fit';

const PERCENT = 100;
const VIEWER_IDS = Object.keys(VIEWERS) as ViewerId[];

/** The size of the screen from a bank card that is laid on it, and the kind of viewer. */
function FitPage({ fit, onChange }: { fit: Fit; onChange: (fit: Fit) => void }) {
  const cardWidth = CARD_SIDE_MM * fit.pointsPerMm;
  const most = mostForCard(Math.min(screen.width, screen.height), fit.pointsPerMm);
  return (
    <>
      <h1>Fit your viewer</h1>
      <fieldset className="vr-kinds">
        <legend>Which one do you have? The first fits most.</legend>
        {VIEWER_IDS.map(id => (
          <button key={id} aria-pressed={id === fit.viewer} onClick={() => onChange({ ...fit, viewer: id })}><b>{VIEWERS[id].name}</b><span>{VIEWERS[id].hint}</span></button>
        ))}
      </fieldset>
      {most && (
        <label className="vr-card">
          <span>Lay a bank card upright on the box, and make the box as wide as the card.</span>
          {/* On a narrow phone it reaches into the space beside the text */}
          <i style={{ width: cardWidth, marginLeft: `min(0px, calc((100% - ${cardWidth}px) / 2))` }} aria-hidden />
          <input
            type="range" min={FEWEST * PERCENT} max={Math.floor(most * PERCENT)} step={1} value={fit.pointsPerMm * PERCENT}
            onChange={e => onChange({ ...fit, pointsPerMm: Number(e.target.value) / PERCENT })}
          />
        </label>
      )}
    </>
  );
}

export function VrChooser({ vr, onClose }: { vr: Vr; onClose: () => void }) {
  const [page, setPage] = useState<Page>('choice');
  const [fit, setFit] = useState(readFit);
  useEffect(() => trackVr('choose'), []);
  const change = (next: Fit) => {
    setFit(next);
    rememberFit(next);
  };
  const back = { choice: onClose, viewer: () => setPage('choice'), fit: () => setPage('viewer') }[page];
  return (
    <section className="ride-boarding vr-chooser" aria-label="The flight in VR">
      <button className="ride-round vr-back" onClick={back} aria-label="Back"><ArrowLeft aria-hidden /></button>
      {page === 'choice' && (
        <>
          <h1>Fly it in VR</h1>
          <p>Stand in front of the rocket, look down from the tower, and let the Starlink satellites fly past you.</p>
          <div className="vr-ways">
            {isPhone() && (
              <button onClick={() => setPage('viewer')}>
                <RectangleGoggles aria-hidden />
                <b>With a VR viewer</b>
                <span>Google Cardboard, or another holder with two lenses</span>
              </button>
            )}
            <button onClick={() => vr.start('window', fit)}>
              <Smartphone aria-hidden />
              <b>Without a viewer</b>
              <span>Hold up your {isPhone() ? 'phone' : 'tablet'} and turn around with it</span>
            </button>
          </div>
        </>
      )}
      {page === 'viewer' && (
        <>
          <h1>Into the viewer</h1>
          <ol className="vr-steps">
            <li>Tap Start. If your phone asks about motion, allow it.</li>
            <li>Turn the phone sideways and put it in the viewer.</li>
            <li>Look at the words “Look here to begin”.</li>
          </ol>
          {vr.isRefused && <p className="ride-problem" role="alert">Your phone did not allow motion. Close this tab, open the page again, and tap Allow.</p>}
          <button className="ride-start" onClick={() => vr.start('viewer', fit)}>Start</button>
          <button className="vr-fit" onClick={() => setPage('fit')}>You see everything twice? Fit your viewer</button>
        </>
      )}
      {page === 'fit' && (
        <>
          <FitPage fit={fit} onChange={change} />
          <button className="ride-start" onClick={() => setPage('viewer')}>Done</button>
        </>
      )}
    </section>
  );
}
