'use client';

/** How to look at the scene: camera views for the selected object, and display options. */

import { useState, type ReactNode } from 'react';
import { Binoculars, Eye, Globe, Orbit, Plane, SatelliteDish, Sun, Telescope } from 'lucide-react';
import { isCatalogUsable, useCatalog } from '@/lib/catalog';
import { getSimDate } from '@/lib/sim-clock';
import { setView, useView, type CameraMode, type ViewState } from '@/lib/view-store';
import { openWorld } from '@/lib/world-store';

export interface CameraOption {
  mode: CameraMode;
  label: string;
  hint: string;
  icon: typeof Globe;
}

const CAMERA_OPTIONS: CameraOption[] = [
  { mode: 'globe', label: 'Globe', hint: 'Step back to see the whole Earth', icon: Globe },
  { mode: 'orbit', label: 'Close-up', hint: 'Fly around it: drag to look, scroll to zoom', icon: Orbit },
  { mode: 'ride', label: 'Ride along', hint: 'Fly just behind it', icon: Plane },
  { mode: 'earth', label: 'Look at Earth', hint: 'See Earth from there', icon: Eye },
];
const CUPOLA_OPTION: CameraOption = {
  mode: 'cupola', label: 'Cupola', hint: "Through the ISS's seven-window observation module", icon: Binoculars,
};
const MISSION_OPTION: CameraOption = {
  mode: 'mission', label: 'Mission', hint: 'Earth, the Moon and the whole flight path', icon: Orbit,
};

export const cameraOptions = ({ isIss, isMission }: { isIss: boolean; isMission: boolean }): CameraOption[] => [
  ...(isMission ? [MISSION_OPTION] : []),
  ...CAMERA_OPTIONS,
  ...(isIss ? [CUPOLA_OPTION] : []),
];

/** Camera views for whatever is selected, with room for an action on it. */
export function CameraControls({ isIss, isMission, children }: { isIss: boolean; isMission: boolean; children?: ReactNode }) {
  const { cameraMode } = useView();
  return (
    // Up beside the other buttons only where the panels leave room for them all
    <div className="absolute top-14 @min-[90rem]:top-3 left-1/2 -translate-x-1/2 z-20 flex gap-2 max-w-[calc(100%-1rem)] font-mono text-[11px]">
      <div role="group" aria-label="Camera view" className="flex min-w-0 overflow-x-auto glass-panel rounded">
        {cameraOptions({ isIss, isMission }).map(({ mode, label, hint, icon: Icon }) => (
          <button
            key={mode}
            onClick={() => setView({ cameraMode: mode })}
            aria-pressed={cameraMode === mode}
            aria-label={label}
            title={hint}
            className={`flex items-center gap-1.5 px-2.5 py-2 whitespace-nowrap transition-colors ${
              cameraMode === mode
                ? 'bg-[rgba(0,255,65,0.18)] text-[#00FF41]'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline uppercase">{label}</span>
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

function Toggle({ label, hint, isOn, onToggle }: { label: string; hint: string; isOn: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      role="switch"
      aria-checked={isOn}
      title={hint}
      className="w-full flex items-center gap-2 px-1 py-1 text-left hover:bg-[rgba(0,255,65,0.05)] rounded"
    >
      <span className="text-[#00FF41]">[{isOn ? 'x' : '\u00A0'}]</span>
      <span className={isOn ? 'text-foreground' : 'text-muted-foreground'}>{label}</span>
    </button>
  );
}

const QUALITY_LABELS: Record<ViewState['qualityPreference'], string> = { auto: 'AUTO', high: 'HIGH', low: 'LIGHT' };

/** Display options, top left. */
export function DisplayOptions({ trackedCount }: { trackedCount: number }) {
  const catalog = useCatalog();
  const catalogSize = catalog ? catalog.entries.length + trackedCount : 0;
  const { earthStyle, trueScale, showCatalog, showSites, qualityPreference, quality, cameraMode, liveCloudDate } = useView();
  const [isOpen, setIsOpen] = useState(false);
  const isSky = cameraMode === 'sky';

  return (
    <div className="absolute top-3 left-3 z-[35] font-mono text-[11px] flex flex-col items-start gap-2">
      <div className="flex gap-2">
        <button
          onClick={() => setIsOpen(open => !open)}
          aria-expanded={isOpen}
          className="flex items-center gap-1.5 glass-panel rounded px-2.5 py-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <Eye className="w-3.5 h-3.5 text-[#00D4FF]" />
          VIEW
        </button>
        <button
          onClick={() => setView({ cameraMode: isSky ? 'globe' : 'sky' })}
          aria-pressed={isSky}
          title="Stand where you are and look up"
          className={`flex items-center gap-1.5 glass-panel rounded px-2.5 py-2 transition-colors ${
            isSky ? 'text-[#00FF41] !border-[rgba(0,255,65,0.6)]' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Telescope className="w-3.5 h-3.5 text-[#FFB300]" />
          MY SKY
        </button>
        <button
          onClick={() => openWorld('solar')}
          title="Fly to the planets, moons, comets and deep-space probes"
          className="flex items-center gap-1.5 glass-panel rounded px-2.5 py-2 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
        >
          <Sun className="w-3.5 h-3.5 text-[#FFD54A]" />
          SOLAR<span className="max-sm:sr-only"> SYSTEM</span>
        </button>
        <button
          onClick={() => openWorld('site')}
          title="Visit real launch pads, telescopes and antennas on the ground"
          className="flex items-center gap-1.5 glass-panel rounded px-2.5 py-2 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
        >
          <SatelliteDish className="w-3.5 h-3.5 text-[#ff9a4d]" />
          <span className="max-sm:sr-only">SPACE </span>SITES
        </button>
      </div>

      {isOpen && (
        <div className="glass-panel rounded p-2.5 w-60 space-y-0.5 animate-in">
          <Toggle
            label="Realistic Earth"
            hint="Off: the original neon globe"
            isOn={earthStyle === 'real'}
            onToggle={() => setView({ earthStyle: earthStyle === 'real' ? 'holo' : 'real' })}
          />
          <Toggle
            label="True distances"
            hint="Off: orbits are squeezed so everything fits in view"
            isOn={trueScale}
            onToggle={() => setView({ trueScale: !trueScale })}
          />
          <Toggle
            label={catalogSize > 0 ? `All ${catalogSize.toLocaleString('en-US')} satellites` : 'All satellites'}
            hint="Every active satellite, from CelesTrak"
            isOn={showCatalog}
            onToggle={() => setView({ showCatalog: !showCatalog })}
          />
          <Toggle
            label="Space sites"
            hint="Launch pads, telescopes and antennas on the ground; select one to go there"
            isOn={showSites}
            onToggle={() => setView({ showSites: !showSites })}
          />
          <div className="flex items-center gap-1 px-1 pt-1.5">
            <span className="text-muted-foreground mr-1">Graphics:</span>
            {(['auto', 'high', 'low'] as const).map(option => (
              <button
                key={option}
                onClick={() => setView({ qualityPreference: option })}
                aria-pressed={qualityPreference === option}
                className={`px-1.5 py-0.5 rounded border ${
                  qualityPreference === option
                    ? 'border-[rgba(0,255,65,0.5)] text-[#00FF41]'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {QUALITY_LABELS[option]}
                {option === 'auto' && qualityPreference === 'auto' && quality === 'low' ? ' (LIGHT)' : ''}
              </button>
            ))}
          </div>
          <div className="text-[10px] text-muted-foreground px-1 pt-1.5 leading-snug space-y-0.5">
            {earthStyle === 'real' && <p>Clouds: {liveCloudDate ? `NASA satellite photo, ${liveCloudDate}` : 'archive photo'}</p>}
            {catalog && (
              <p>
                Orbits: CelesTrak, {catalog.generatedAt.toISOString().slice(0, 10)}
                {!isCatalogUsable(catalog, getSimDate().getTime()) && (
                  <span className="text-[#FFB300]"> (too far from the clock, so most satellites are hidden)</span>
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
