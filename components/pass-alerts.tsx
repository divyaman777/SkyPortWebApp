'use client';

/** The offer of a notification before the ISS passes over, shown next to pass times. */

import { useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { useApproximateLocation } from '@/lib/observer-location';
import { pushSupport, togglePassAlerts, usePassAlerts, type PushSupport } from '@/lib/push-alerts';

export function PassAlerts() {
  const { isOn, isBusy, error } = usePassAlerts();
  const location = useApproximateLocation();
  const [support, setSupport] = useState<PushSupport | null>(null); // unknown until in the browser
  useEffect(() => setSupport(pushSupport()), []);

  if (support === null) return null;
  if (support === 'needs-home-screen') {
    return (
      <p className="text-[11px] text-muted-foreground leading-snug">
        <Bell className="inline w-3 h-3 mr-1 text-[#FFB300]" />
        Want an alert before the ISS passes over? On an iPhone or iPad, tap your browser&apos;s Share button, choose
        <span className="text-foreground"> Add to Home Screen</span>, and open Skyport from there.
      </p>
    );
  }
  if (support === 'unsupported') {
    return <p className="text-[11px] text-muted-foreground">This browser cannot show alerts before the ISS passes over.</p>;
  }

  return (
    <div className="space-y-1">
      <button
        onClick={togglePassAlerts}
        disabled={isBusy}
        aria-pressed={isOn}
        className={`w-full flex items-center justify-center gap-2 px-2 py-2 rounded border text-[11px] font-mono transition-colors ${
          isOn
            ? 'border-[rgba(0,255,65,0.5)] text-[#00FF41] bg-[rgba(0,255,65,0.08)]'
            : 'border-[rgba(255,179,0,0.5)] text-[#FFB300] hover:bg-[rgba(255,179,0,0.1)]'
        } ${isBusy ? 'opacity-50' : ''}`}
      >
        {isOn ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
        {isBusy ? 'One moment…' : isOn ? 'ISS alerts are on. Tap to turn off' : 'Alert me 10 min before the ISS passes'}
      </button>
      {error && <p role="alert" className="text-[#FFB300] text-[11px] leading-snug">{error}</p>}
      {location && (
        <p className="text-[10px] text-muted-foreground leading-snug">
          Alerts use your approximate location{location.city && `, ${location.city}`}, found from your internet connection.
        </p>
      )}
    </div>
  );
}
