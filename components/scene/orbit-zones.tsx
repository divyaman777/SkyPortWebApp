'use client';

/** Reference rings for the main orbit regimes, with a fact card for each. */

import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { trackOrbitZoneClick } from '@/lib/analytics';
import type { Vec3 } from '@/lib/frames';
import { EARTH_RADIUS_KM, GEO_ALT_KM, GPS_ALT_KM, LEO_MAX_ALT_KM, sceneRadius } from '@/lib/space-scale';
import { useStart } from '@/lib/start/start-store';
import { isOverview, useView } from '@/lib/view-store';
import { SpaceLine } from './scene-lines';
import { SceneLabel } from './scene-label';

interface Zone {
  name: string;
  fullName: string;
  ringAltitudeKm: number;
  color: string;
  altitude: string;
  period: string;
  uses: string;
  examples: string;
}

const ZONES: Zone[] = [
  {
    name: 'LEO',
    fullName: 'Low Earth Orbit',
    ringAltitudeKm: LEO_MAX_ALT_KM, // its outer edge
    color: '#00FF41',
    altitude: '160 - 2,000 km',
    period: '88 - 127 min',
    uses: 'ISS, Imaging, Starlink, Internet',
    examples: 'ISS, Hubble, Starlink',
  },
  {
    name: 'MEO',
    fullName: 'Medium Earth Orbit',
    ringAltitudeKm: GPS_ALT_KM, // where the navigation satellites are
    color: '#00D4FF',
    altitude: '2,000 - 35,786 km',
    period: '2 - 24 hours',
    uses: 'Navigation (GPS, Galileo, GLONASS)',
    examples: 'GPS, Galileo, GLONASS',
  },
  {
    name: 'GEO',
    fullName: 'Geostationary Orbit',
    ringAltitudeKm: GEO_ALT_KM,
    color: '#FFB300',
    altitude: '35,786 km',
    period: '24 hours (stationary)',
    uses: 'Weather, Television, Telecom',
    examples: 'GOES, DirecTV, Intelsat',
  },
];

const RING_STEPS = 180;

function equatorialRing(radiusKm: number): Vec3[] {
  return Array.from({ length: RING_STEPS + 1 }, (_, i) => {
    const angle = (i / RING_STEPS) * 2 * Math.PI;
    return [radiusKm * Math.cos(angle), radiusKm * Math.sin(angle), 0];
  });
}

const RINGS = ZONES.map(zone => equatorialRing(EARTH_RADIUS_KM + zone.ringAltitudeKm));
const cameraRight = new THREE.Vector3();

function ZoneMarker({ zone, ring, hasLabel, isOpen, onToggle }: {
  zone: Zone;
  ring: Vec3[];
  hasLabel: boolean;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const label = useRef<THREE.Group>(null);

  // Slide the label around its ring so it stays at the right-hand side
  useFrame(({ camera }) => {
    if (!label.current) return;
    cameraRight.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    label.current.position.copy(cameraRight).multiplyScalar(sceneRadius(EARTH_RADIUS_KM + zone.ringAltitudeKm) + 0.15);
  });

  return (
    <>
      <SpaceLine
        path={ring}
        color={zone.color}
        width={isOpen ? 2 : 1}
        opacity={isOpen ? 0.45 : 0.2}
        dashed
        dashSize={0.15}
        gapSize={0.1}
        isMark
      />
      {hasLabel && <group ref={label}>
        <SceneLabel position={[0, 0.15, 0]}>
          <button
            onClick={onToggle}
            aria-expanded={isOpen}
            className={`pointer-events-auto text-xs font-mono px-2 py-1 rounded transition-all cursor-pointer ${
              isOpen
                ? 'bg-[rgba(0,0,0,0.9)] border opacity-100'
                : 'bg-[rgba(0,0,0,0.6)] border border-transparent opacity-70 hover:opacity-100'
            }`}
            style={{ color: zone.color, borderColor: isOpen ? zone.color : 'transparent' }}
          >
            {zone.name}
          </button>
        </SceneLabel>
        {isOpen && (
          <SceneLabel position={[0, -0.5, 0]}>
            <ZoneCard zone={zone} onClose={onToggle} />
          </SceneLabel>
        )}
      </group>}
    </>
  );
}

function ZoneCard({ zone, onClose }: { zone: Zone; onClose: () => void }) {
  return (
    <div
      className="pointer-events-auto bg-[rgba(0,0,0,0.95)] border rounded-lg p-3 w-56 text-xs font-mono"
      style={{ borderColor: zone.color }}
    >
      <div className="flex items-center justify-between mb-2 pb-2 border-b" style={{ borderColor: `${zone.color}40` }}>
        <span style={{ color: zone.color }} className="font-bold">{zone.fullName}</span>
        <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground">
          [x]
        </button>
      </div>
      <div className="space-y-1.5 text-[11px]">
        <div className="flex justify-between">
          <span className="text-muted-foreground">ALTITUDE:</span>
          <span className="text-foreground">{zone.altitude}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">PERIOD:</span>
          <span className="text-foreground">{zone.period}</span>
        </div>
        <div className="mt-2">
          <span className="text-muted-foreground">PRIMARY USE:</span>
          <div className="text-foreground mt-0.5">{zone.uses}</div>
        </div>
        <div className="mt-2">
          <span className="text-muted-foreground">EXAMPLES:</span>
          <div style={{ color: zone.color }} className="mt-0.5">{zone.examples}</div>
        </div>
      </div>
    </div>
  );
}

export function OrbitZones() {
  const { cameraMode } = useView();
  const { isWelcoming } = useStart();
  const [openZone, setOpenZone] = useState<string | null>(null);
  if (!isOverview(cameraMode)) return null;

  const toggle = (name: string) => {
    const opening = openZone !== name;
    setOpenZone(opening ? name : null);
    if (opening) trackOrbitZoneClick(name);
  };

  return (
    <>
      {ZONES.map((zone, i) => (
        <ZoneMarker
          key={zone.name}
          zone={zone}
          ring={RINGS[i]}
          hasLabel={cameraMode === 'globe' && !isWelcoming} // the mission view is too far out to fit them
          isOpen={openZone === zone.name}
          onToggle={() => toggle(zone.name)}
        />
      ))}
    </>
  );
}
