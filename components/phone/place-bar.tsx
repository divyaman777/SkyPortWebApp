'use client';

/** On the ground of a place there are no tabs: only the way back, and a few round buttons. */

import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { closeOverlay } from '@/lib/phone/phone-store';
import { CloseButton, SheetTitle } from './controls';
import { Sheet } from './sheet';
import { useCover } from './use-cover';

export function PlaceBar({ back, onBack, children }: { back: string; onBack: () => void; children: ReactNode }) {
  const ref = useCover('top', 'top');
  return (
    <header ref={ref} className="phone-bar-top phone-ui">
      <button onClick={onBack} className="phone-float pl-2.5 pr-4 !gap-1"><ChevronLeft className="w-5 h-5" />{back}</button>
      <div className="flex gap-2.5">{children}</div>
    </header>
  );
}

/** Where else to go. */
export function PlacesSheet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Sheet label={title} rests="full" isModal onClose={closeOverlay} head={<SheetTitle title={title}><CloseButton onClick={closeOverlay} /></SheetTitle>}>
      <div className="-mx-2">{children}</div>
    </Sheet>
  );
}
