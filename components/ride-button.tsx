'use client';

/** The way from the globe to the ride. */

import { Rocket } from 'lucide-react';
import { trackRide } from '@/lib/analytics';
import { allowSound } from '@/lib/ride/ride-sound';
import { openRide } from '@/lib/ride/ride-store';

/** Only from a tap: without one, browsers keep the music silent. */
export function boardRide(): void {
  trackRide('open');
  allowSound();
  openRide(true);
}

export function RideButton() {
  return (
    <button
      onClick={boardRide}
      className="flex items-center gap-3 flex-shrink-0 glass-panel rounded-lg px-4 py-2.5 font-mono text-left !border-[rgba(0,212,255,0.55)] hover:!bg-[rgba(0,45,62,0.9)] transition-colors animate-in"
    >
      <Rocket className="w-5 h-5 text-[#00D4FF] flex-shrink-0" />
      <span>
        <span className="block text-sm font-bold text-[#5fe0ff]">Take me to space</span>
        <span className="block text-[11px] text-muted-foreground max-sm:hidden [@media(max-height:500px)]:hidden">A 100-second ride from your city</span>
      </span>
    </button>
  );
}
