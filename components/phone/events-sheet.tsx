'use client';

import { closeOverlay } from '@/lib/phone/phone-store';
import { SpaceEvents } from '../space-events-panel';
import { CloseButton, SheetTitle } from './controls';
import { Sheet } from './sheet';

export function EventsSheet() {
  return (
    <Sheet
      label="Launches and events" rests="full" isModal onClose={closeOverlay}
      head={<SheetTitle title="Launches and events" note="Live, around the world"><CloseButton onClick={closeOverlay} /></SheetTitle>}
    >
      <div className="space-y-6"><SpaceEvents onLeave={closeOverlay} /></div>
    </Sheet>
  );
}
