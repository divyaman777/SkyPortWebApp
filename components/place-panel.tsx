'use client';

/** What is known about a place: a world, a wreck, a nebula or a launch pad. A column beside the view on a computer, a sheet below it on a phone. */

import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { CloseButton, SheetTitle, Stats, type Stat } from '@/components/phone/controls';
import { Sheet } from '@/components/phone/sheet';
import { ShareButton } from '@/components/share-button';
import { SidePanel } from '@/components/side-panel';
import { getPlaceLink } from '@/hooks/use-open-place';
import { usePhone } from '@/lib/phone/phone';

/** What a phone shows besides, because there the view has no bars of its own. */
export interface PhoneExtras {
  /** Buttons that ride on the sheet's upper edge. */
  floats?: ReactNode;
  /** Choices below the name, in sight even when the sheet is low. */
  chips?: ReactNode;
  /** The numbers that matter most. */
  stats?: Stat[];
  /** What has to be known about the picture: where its light comes from. */
  caption?: string;
  /** The view is about this place alone, so the sheet can only be lowered. */
  isAlwaysThere?: boolean;
}

interface PlacePanelProps extends PhoneExtras {
  name: string;
  /** If it differs from the one in links and labels. */
  fullName?: string;
  /** What it is, in a few words: "Moon of Saturn". */
  kind: string;
  /** A line below the name. */
  note?: string;
  color: string;
  isNameLong?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function PlacePanel(props: PlacePanelProps) {
  return usePhone() ? <PlaceSheet {...props} /> : <PlaceColumn {...props} />;
}

function PlaceSheet({ name, fullName, kind, note, color, onClose, floats, chips, stats, caption, isAlwaysThere, children }: PlacePanelProps) {
  return (
    <Sheet
      label={name}
      subject={name}
      floats={floats}
      onClose={isAlwaysThere ? undefined : onClose}
      head={
        <>
          <SheetTitle title={fullName ?? name} note={note ? `${kind} · ${note}` : kind} color={color}>
            <ShareButton title={name} getLink={getPlaceLink} isRound />
            {!isAlwaysThere && <CloseButton onClick={onClose} />}
          </SheetTitle>
          {stats && stats.length > 0 && <Stats stats={stats} />}
          {caption && <p className="px-[18px] pb-4 text-[14px] leading-snug text-muted-foreground">{caption}</p>}
          {chips && <div className="phone-chips pb-4">{chips}</div>}
        </>
      }
    >
      <div className="space-y-5">{children}</div>
    </Sheet>
  );
}

function PlaceColumn({ name, fullName, kind, note, color, isNameLong, onClose, children }: PlacePanelProps) {
  return (
    <SidePanel label={name} borderColor={color}>
      <header className="flex items-start justify-between gap-3 p-4 border-b border-white/10">
        <div>
          <div className="text-micro font-mono uppercase" style={{ color }}>{kind}</div>
          <h2 className={`font-vt323 ${isNameLong ? 'text-2xl' : 'text-3xl'} leading-none mt-1 text-foreground`}>{fullName ?? name}</h2>
          {note && <div className="text-xs text-muted-foreground mt-1.5">{note}</div>}
        </div>
        <div className="flex items-center gap-2 font-mono text-tiny">
          <ShareButton title={name} getLink={getPlaceLink} className="p-1.5" />
          <button onClick={onClose} aria-label="Close" className="p-2 -m-1 text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono">{children}</div>
    </SidePanel>
  );
}
