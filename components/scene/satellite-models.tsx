'use client';

/**
 * Spacecraft, hand-built from primitives. Body axes are shared by every model
 * (see lib/attitude.ts): +X forward, -Y towards Earth, +Z to starboard.
 */

import { useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import type { Satellite, SatelliteCategory } from '@/lib/satellite-data';

/**
 * A solar-array joint. SatelliteMarker finds these by their userData and turns
 * them about `axis` each frame so the panels (+Y face) track the Sun.
 */
function SunHinge({ axis, position, children }: {
  axis: 'x' | 'z';
  position?: [number, number, number];
  children: ReactNode;
}) {
  return <group position={position} userData={{ sunHinge: axis }}>{children}</group>;
}

// ─── Shared spacecraft material presets ─────────────────────
// Low emissive: the real sun light does the shading; emissive only keeps
// hardware faintly readable on the night side.
const M = {
  issGold:   { color: '#96712f', roughness: 0.45, metalness: 0.5, emissive: '#3d2c10', emissiveIntensity: 0.25 },
  cellBlue:  { color: '#16233f', roughness: 0.3, metalness: 0.6, emissive: '#0a1424', emissiveIntensity: 0.3 },
  cellDark:  { color: '#10192e', roughness: 0.25, metalness: 0.65, emissive: '#080e1c', emissiveIntensity: 0.3 },
  whiteHull: { color: '#e3e1da', roughness: 0.55, metalness: 0.15, emissive: '#7a7972', emissiveIntensity: 0.08 },
  grayHull:  { color: '#b9b6ae', roughness: 0.55, metalness: 0.3, emissive: '#5c5a54', emissiveIntensity: 0.08 },
  silverMLI: { color: '#c9ccd1', roughness: 0.2, metalness: 0.9, emissive: '#5c5e63', emissiveIntensity: 0.08 },
  goldMLI:   { color: '#c9982f', roughness: 0.3, metalness: 0.85, emissive: '#57400f', emissiveIntensity: 0.2 },
  darkMLI:   { color: '#25272c', roughness: 0.5, metalness: 0.55, emissive: '#101114', emissiveIntensity: 0.25 },
  radiator:  { color: '#dfe3e6', roughness: 0.4, metalness: 0.2, emissive: '#6d7073', emissiveIntensity: 0.08 },
  blackOptic:{ color: '#141414', roughness: 0.25, metalness: 0.8, emissive: '#060606', emissiveIntensity: 0.2 },
  strut:     { color: '#9a9a98', roughness: 0.5, metalness: 0.6 },
} as const;

let cells: THREE.CanvasTexture | null = null;

/** The grid of cells on a solar array, multiplied with the panel's colour. */
export function solarCells(): THREE.CanvasTexture {
  if (cells) return cells;
  const [width, height, columns, rows] = [512, 256, 16, 8];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#8a8a8a';
  context.fillRect(0, 0, width, height);
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      const shade = 226 + ((column * 7 + row * 13) % 5) * 7; // cells never match exactly
      context.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      context.fillRect(column * (width / columns) + 1.5, row * (height / rows) + 1.5, width / columns - 3, height / rows - 3);
    }
  }
  cells = new THREE.CanvasTexture(canvas);
  cells.colorSpace = THREE.SRGBColorSpace;
  cells.anisotropy = 8;
  return cells;
}

// ISS — integrated truss with 4 pairs of bronze-gold solar wings (the real
// arrays are gold, not blue), white radiators, and the pressurized module
// stack (Zvezda→Zarya→Unity→Destiny→Harmony) with Columbus/Kibo laterals
function ISSModel({ color: _color }: { color: string }) {
  return (
    <group scale={1.8}>
      {/* Integrated truss — segmented backbone, port-starboard */}
      <mesh>
        <boxGeometry args={[0.016, 0.012, 0.3]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {[-0.09, 0.09].map((z, i) => (
        <mesh key={`truss-j-${i}`} position={[0, 0, z]}>
          <boxGeometry args={[0.02, 0.016, 0.014]} />
          <meshStandardMaterial {...M.whiteHull} />
        </mesh>
      ))}

      {/* Solar wings — 8 bronze blankets in 4 gimbaled pairs at the truss ends */}
      <SunHinge axis="z">
      {[0.105, 0.155].map((z, zi) =>
        [1, -1].map(sign =>
          [1, -1].map(side => (
            <SunHinge axis="x" key={`saw-${zi}-${sign}-${side}`} position={[0, 0, z * sign]}>
              <mesh position={[side * 0.055, 0, 0]}>
                <boxGeometry args={[0.095, 0.0025, 0.042]} />
                <meshStandardMaterial {...M.issGold} map={solarCells()} />
              </mesh>
              {/* blanket center seam */}
              <mesh position={[side * 0.055, 0.0002, 0]}>
                <boxGeometry args={[0.096, 0.0026, 0.0025]} />
                <meshStandardMaterial color="#6e5322" roughness={0.5} metalness={0.4} />
              </mesh>
              {/* wing mast */}
              <mesh position={[side * 0.03, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.0018, 0.0018, 0.055, 6]} />
                <meshStandardMaterial {...M.strut} />
              </mesh>
            </SunHinge>
          ))
        )
      )}
      </SunHinge>

      {/* Heat radiators — white panels perpendicular to the arrays */}
      {[-0.045, -0.065].map((z, i) => (
        <mesh key={`rad-${i}`} position={[0, -0.035, z]} rotation={[Math.PI / 2, 0, 0]}>
          <boxGeometry args={[0.055, 0.0018, 0.022]} />
          <meshStandardMaterial {...M.radiator} />
        </mesh>
      ))}
      <mesh position={[0, -0.035, 0.055]} rotation={[Math.PI / 2, 0, 0]}>
        <boxGeometry args={[0.055, 0.0018, 0.022]} />
        <meshStandardMaterial {...M.radiator} />
      </mesh>

      {/* Pressurized module stack along velocity axis */}
      {/* Zvezda (aft, with small solar wings) */}
      <mesh position={[-0.095, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.019, 0.05, 32]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {[1, -1].map(s => (
        <mesh key={`zv-${s}`} position={[-0.1, 0, s * 0.028]}>
          <boxGeometry args={[0.03, 0.0018, 0.032]} />
          <meshStandardMaterial {...M.issGold} map={solarCells()} />
        </mesh>
      ))}
      {/* Zarya (gold-tinged MLI) */}
      <mesh position={[-0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.019, 0.019, 0.045, 32]} />
        <meshStandardMaterial {...M.goldMLI} />
      </mesh>
      {/* Unity node */}
      <mesh position={[-0.018, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.021, 0.021, 0.024, 32]} />
        <meshStandardMaterial {...M.whiteHull} />
      </mesh>
      {/* Destiny lab */}
      <mesh position={[0.015, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.042, 32]} />
        <meshStandardMaterial {...M.whiteHull} />
      </mesh>
      {/* Harmony node */}
      <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.028, 32]} />
        <meshStandardMaterial {...M.whiteHull} />
      </mesh>
      {/* Columbus + Kibo — lateral modules on Harmony */}
      <mesh position={[0.05, 0, 0.026]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.026, 32]} />
        <meshStandardMaterial {...M.whiteHull} />
      </mesh>
      <mesh position={[0.05, 0, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.034, 32]} />
        <meshStandardMaterial {...M.whiteHull} />
      </mesh>
      {/* Cupola — nadir on Unity */}
      <mesh position={[-0.018, -0.024, 0]}>
        <cylinderGeometry args={[0.008, 0.012, 0.008, 32]} />
        <meshStandardMaterial {...M.blackOptic} />
      </mesh>
      {/* Docked crew vehicle (forward port) */}
      <mesh position={[0.075, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.012, 0.02, 32]} />
        <meshStandardMaterial {...M.silverMLI} />
      </mesh>
      {/* Docked Soyuz/Progress (aft) */}
      <mesh position={[-0.128, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.008, 0.01, 0.018, 32]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
    </group>
  );
}

// Hubble — silver MLI forward shell + darker aft shroud, OPEN aperture door,
// twin rigid SA3 solar wings, two high-gain antenna dishes on booms
function HubbleModel() {
  return (
    <group scale={1.4}>
      {/* Forward shell — bright silver MLI */}
      <mesh position={[0.025, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.029, 0.029, 0.095, 32]} />
        <meshStandardMaterial {...M.silverMLI} roughness={0.15} />
      </mesh>
      {/* Light shield ring at the very front */}
      <mesh position={[0.075, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0295, 0.029, 0.012, 32]} />
        <meshStandardMaterial color="#9ea2a8" roughness={0.35} metalness={0.85} />
      </mesh>
      {/* Open aperture — black optical cavity */}
      <mesh position={[0.081, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.026, 0.026, 0.002, 32]} />
        <meshStandardMaterial color="#050505" roughness={0.9} metalness={0.1} />
      </mesh>
      {/* Aperture door — hinged open ~65° above the opening */}
      <mesh position={[0.096, 0.026, 0]} rotation={[0, 0, 1.15]}>
        <cylinderGeometry args={[0.029, 0.029, 0.0025, 32]} />
        <meshStandardMaterial {...M.silverMLI} roughness={0.15} />
      </mesh>
      {/* Equipment section — wider gray band */}
      <mesh position={[-0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.033, 0.033, 0.04, 32]} />
        <meshStandardMaterial {...M.grayHull} metalness={0.6} />
      </mesh>
      {/* Aft shroud — darker */}
      <mesh position={[-0.078, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.031, 0.033, 0.038, 32]} />
        <meshStandardMaterial color="#7d8187" roughness={0.4} metalness={0.75} emissive="#3a3c40" emissiveIntensity={0.08} />
      </mesh>
      {/* Aft bulkhead */}
      <mesh position={[-0.098, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.031, 0.028, 0.006, 32]} />
        <meshStandardMaterial {...M.darkMLI} />
      </mesh>
      {/* Twin rigid solar wings on short masts */}
      {[1, -1].map(s => (
        <group key={`hst-sa-${s}`}>
          <mesh position={[-0.02, 0, s * 0.034]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.002, 0.002, 0.014, 6]} />
            <meshStandardMaterial {...M.strut} />
          </mesh>
          <SunHinge axis="z" position={[-0.02, 0, s * 0.062]}>
            <mesh>
              <boxGeometry args={[0.075, 0.0025, 0.042]} />
              <meshStandardMaterial {...M.cellBlue} map={solarCells()} />
            </mesh>
          </SunHinge>
        </group>
      ))}
      {/* Two high-gain antenna dishes on deployed booms */}
      {[1, -1].map(s => (
        <group key={`hst-hga-${s}`}>
          <mesh position={[0.03, s * 0.042, 0]} rotation={[0, 0, s * -0.35]}>
            <cylinderGeometry args={[0.0015, 0.0015, 0.036, 6]} />
            <meshStandardMaterial {...M.strut} />
          </mesh>
          <mesh position={[0.036, s * 0.06, 0]} rotation={[s * Math.PI / 2.4, 0, 0]}>
            <coneGeometry args={[0.009, 0.005, 32]} />
            <meshStandardMaterial color="#d8dade" roughness={0.35} metalness={0.7} emissive="#63656a" emissiveIntensity={0.08} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// GOES-R series (GOES-19/18) — dark charcoal MLI bus (the real spacecraft is
// wrapped nearly black), single 5-panel solar wing on the south side, long
// magnetometer boom opposite, ABI + GLM on the Earth-facing deck
function GOESModel() {
  return (
    <group scale={1.3}>
      {/* Bus — dark MLI wrap */}
      <mesh>
        <boxGeometry args={[0.055, 0.048, 0.05]} />
        <meshStandardMaterial {...M.darkMLI} />
      </mesh>
      {/* Gold MLI trim on the sun-facing edge */}
      <mesh position={[0, 0, 0.0255]}>
        <boxGeometry args={[0.05, 0.043, 0.002]} />
        <meshStandardMaterial {...M.goldMLI} />
      </mesh>
      {/* ABI — the main imager, silver housing with black aperture */}
      <mesh position={[-0.012, -0.027, 0.008]}>
        <boxGeometry args={[0.02, 0.01, 0.018]} />
        <meshStandardMaterial {...M.silverMLI} />
      </mesh>
      <mesh position={[-0.012, -0.033, 0.008]}>
        <cylinderGeometry args={[0.007, 0.007, 0.004, 32]} />
        <meshStandardMaterial {...M.blackOptic} />
      </mesh>
      {/* GLM — lightning mapper beside ABI */}
      <mesh position={[0.014, -0.028, -0.01]}>
        <cylinderGeometry args={[0.005, 0.006, 0.008, 32]} />
        <meshStandardMaterial {...M.blackOptic} />
      </mesh>
      {/* Earth-pointing antenna farm */}
      <mesh position={[0.02, -0.028, 0.012]}>
        <coneGeometry args={[0.006, 0.008, 32]} />
        <meshStandardMaterial color="#cfd2d6" roughness={0.4} metalness={0.6} />
      </mesh>
      {/* Magnetometer boom — long truss away from the wing */}
      <mesh position={[0, 0.004, -0.075]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0015, 0.0015, 0.1, 6]} />
        <meshStandardMaterial {...M.strut} />
      </mesh>
      <mesh position={[0, 0.004, -0.128]}>
        <boxGeometry args={[0.006, 0.006, 0.008]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {/* Solar wing — yoke + 5 segmented panels, south side */}
      <mesh position={[0, 0, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.002, 0.002, 0.034, 6]} />
        <meshStandardMaterial {...M.strut} />
      </mesh>
      <SunHinge axis="z">
        {[0, 1, 2, 3, 4].map(i => (
          <mesh key={`goes-sa-${i}`} position={[0, 0, 0.068 + i * 0.0335]}>
            <boxGeometry args={[0.075, 0.0025, 0.031]} />
            <meshStandardMaterial {...M.cellDark} map={solarCells()} />
          </mesh>
        ))}
      </SunHinge>
      {/* SUVI/EXIS solar-pointing platform on the wing yoke */}
      <mesh position={[0.03, 0.008, 0.05]}>
        <boxGeometry args={[0.012, 0.01, 0.012]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
    </group>
  );
}

// NOAA-19 (POES) — long silver-MLI cylinder bus, one large 8-segment solar
// paddle on a canted boom, AVHRR/instrument cluster at the forward end
function NOAAModel() {
  return (
    <group scale={1.3}>
      {/* Main bus — silver-wrapped cylinder */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.017, 0.017, 0.075, 32]} />
        <meshStandardMaterial {...M.silverMLI} roughness={0.3} />
      </mesh>
      {/* Equipment support module — boxy forward section */}
      <mesh position={[0.045, 0, 0]}>
        <boxGeometry args={[0.02, 0.03, 0.028]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {/* AVHRR — black scanner on the forward nadir face */}
      <mesh position={[0.045, -0.018, 0]}>
        <boxGeometry args={[0.012, 0.008, 0.012]} />
        <meshStandardMaterial {...M.blackOptic} />
      </mesh>
      {/* HIRS + MHS sounder boxes along the nadir side */}
      <mesh position={[0.01, -0.02, 0]}>
        <boxGeometry args={[0.014, 0.006, 0.014]} />
        <meshStandardMaterial {...M.darkMLI} />
      </mesh>
      <mesh position={[-0.015, -0.019, 0.005]}>
        <boxGeometry args={[0.01, 0.005, 0.01]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {/* Single large solar paddle on canted boom (sun-tracking) */}
      <mesh position={[-0.03, 0.012, 0.02]} rotation={[Math.PI / 2.6, 0, 0]}>
        <cylinderGeometry args={[0.002, 0.002, 0.03, 6]} />
        <meshStandardMaterial {...M.strut} />
      </mesh>
      <SunHinge axis="z" position={[-0.03, 0.02, 0.048]}>
        <mesh>
          <boxGeometry args={[0.052, 0.0025, 0.062]} />
          <meshStandardMaterial {...M.cellBlue} map={solarCells()} />
        </mesh>
        {/* paddle segment seams */}
        {[-0.02, 0, 0.02].map((z, i) => (
          <mesh key={`noaa-seam-${i}`} position={[0, 0.0002, z]}>
            <boxGeometry args={[0.053, 0.0026, 0.0012]} />
            <meshStandardMaterial color="#0c1526" roughness={0.4} />
          </mesh>
        ))}
      </SunHinge>
      {/* S-band + SAR antennas */}
      <mesh position={[0.02, 0.02, 0]}>
        <cylinderGeometry args={[0.0012, 0.0012, 0.018, 6]} />
        <meshStandardMaterial {...M.strut} />
      </mesh>
      <mesh position={[-0.03, -0.02, -0.008]} rotation={[0.3, 0, 0.2]}>
        <cylinderGeometry args={[0.001, 0.001, 0.016, 4]} />
        <meshStandardMaterial {...M.strut} />
      </mesh>
    </group>
  );
}

// Landsat 9 — bus wrapped in gold + black MLI, OLI-2 and TIRS-2 telescope
// apertures on the nadir deck, X-band dish, single articulating solar wing
function LandsatModel() {
  return (
    <group scale={1.3}>
      {/* Bus — dark MLI body */}
      <mesh>
        <boxGeometry args={[0.042, 0.05, 0.038]} />
        <meshStandardMaterial {...M.darkMLI} />
      </mesh>
      {/* Gold MLI wrap — dominant on the real spacecraft */}
      <mesh position={[0.0215, 0, 0]}>
        <boxGeometry args={[0.002, 0.048, 0.036]} />
        <meshStandardMaterial {...M.goldMLI} />
      </mesh>
      <mesh position={[0, 0.0255, 0]}>
        <boxGeometry args={[0.04, 0.002, 0.036]} />
        <meshStandardMaterial {...M.goldMLI} />
      </mesh>
      <mesh position={[-0.0215, 0, 0.008]}>
        <boxGeometry args={[0.002, 0.044, 0.02]} />
        <meshStandardMaterial {...M.goldMLI} />
      </mesh>
      {/* OLI-2 — larger telescope, canted on the nadir deck */}
      <mesh position={[0.008, -0.03, 0.004]} rotation={[0.15, 0, 0]}>
        <cylinderGeometry args={[0.009, 0.011, 0.014, 32]} />
        <meshStandardMaterial {...M.silverMLI} />
      </mesh>
      <mesh position={[0.008, -0.038, 0.005]} rotation={[0.15, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.002, 32]} />
        <meshStandardMaterial {...M.blackOptic} />
      </mesh>
      {/* TIRS-2 — thermal imager, smaller cryocooled housing */}
      <mesh position={[-0.012, -0.03, -0.006]}>
        <boxGeometry args={[0.013, 0.012, 0.013]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      <mesh position={[-0.012, -0.037, -0.006]}>
        <cylinderGeometry args={[0.005, 0.005, 0.002, 32]} />
        <meshStandardMaterial {...M.blackOptic} />
      </mesh>
      {/* X-band downlink dish on the nadir deck */}
      <mesh position={[0.012, -0.028, -0.013]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.006, 0.005, 32]} />
        <meshStandardMaterial color="#d5d7db" roughness={0.35} metalness={0.7} />
      </mesh>
      {/* Star trackers on the zenith deck */}
      {[0.008, -0.008].map((x, i) => (
        <mesh key={`ls-st-${i}`} position={[x, 0.028, 0.01]} rotation={[-0.4, 0, i ? 0.3 : -0.3]}>
          <cylinderGeometry args={[0.003, 0.004, 0.008, 32]} />
          <meshStandardMaterial {...M.blackOptic} />
        </mesh>
      ))}
      {/* Single articulating solar wing — 3 segmented panels */}
      <mesh position={[0, 0.008, 0.032]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.002, 0.002, 0.026, 6]} />
        <meshStandardMaterial {...M.strut} />
      </mesh>
      <SunHinge axis="z" position={[0, 0.008, 0.045]}>
        {[0, 1, 2].map(i => (
          <mesh key={`ls-sa-${i}`} position={[0, 0, 0.017 + i * 0.033]}>
            <boxGeometry args={[0.052, 0.0025, 0.031]} />
            <meshStandardMaterial {...M.cellDark} map={solarCells()} />
          </mesh>
        ))}
      </SunHinge>
    </group>
  );
}

// JWST — 18 gold hex segments in the true honeycomb (6-ring + 12-ring around
// a central gap), secondary mirror on a converging tripod, 5 separate
// kite-shaped sunshield layers, spacecraft bus + solar array underneath
const JWST_HEX_R = 0.0115;
const JWST_HEX_POSITIONS: [number, number][] = (() => {
  const d = JWST_HEX_R * Math.sqrt(3) * 1.05; // center-to-center with a thin gap
  const pts: [number, number][] = [];
  // Inner ring — 6 segments around the (empty) center
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    pts.push([d * Math.cos(a), d * Math.sin(a)]);
  }
  // Outer ring — 6 corner + 6 edge segments
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    pts.push([2 * d * Math.cos(a), 2 * d * Math.sin(a)]);
    const b = a + Math.PI / 6;
    pts.push([d * Math.sqrt(3) * Math.cos(b), d * Math.sqrt(3) * Math.sin(b)]);
  }
  return pts;
})();

function JWSTModel() {
  const kiteShape = useMemo(() => {
    // The sunshield's signature kite silhouette
    const s = new THREE.Shape();
    s.moveTo(0.078, 0);
    s.lineTo(0.02, 0.047);
    s.lineTo(-0.05, 0.04);
    s.lineTo(-0.078, 0);
    s.lineTo(-0.05, -0.04);
    s.lineTo(0.02, -0.047);
    s.closePath();
    return s;
  }, []);

  return (
    <group scale={1.6}>
      {/* Telescope stands upright on the shield and looks sideways (+X), so the
          mirror never sees the Sun, Earth or Moon */}
      <group position={[-0.03, 0.055, 0]} rotation={[0, 0, -Math.PI / 2]}>
      {/* Primary mirror — 18 gold hexes, honeycomb-packed */}
      {JWST_HEX_POSITIONS.map(([hx, hz], i) => (
        <mesh key={`jwst-hex-${i}`} position={[hx, 0.012, hz]} rotation={[0, Math.PI / 6, 0]}>
          <cylinderGeometry args={[JWST_HEX_R, JWST_HEX_R, 0.0018, 6]} />
          <meshStandardMaterial color="#e8b83a" roughness={0.08} metalness={1.0} emissive="#6b4d0e" emissiveIntensity={0.25} />
        </mesh>
      ))}
      {/* Aft optics — black stack in the central gap */}
      <mesh position={[0, 0.016, 0]}>
        <cylinderGeometry args={[0.006, 0.008, 0.01, 32]} />
        <meshStandardMaterial {...M.blackOptic} />
      </mesh>
      {/* Secondary mirror on converging tripod */}
      <mesh position={[0, 0.066, 0]} rotation={[Math.PI, 0, 0]}>
        <cylinderGeometry args={[0.0045, 0.0045, 0.0025, 32]} />
        <meshStandardMaterial color="#d9b545" roughness={0.1} metalness={1.0} emissive="#5c430e" emissiveIntensity={0.2} />
      </mesh>
      {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((a, i) => {
        const bx = Math.cos(a) * 0.036;
        const bz = Math.sin(a) * 0.036;
        return (
          <group key={`jwst-strut-${i}`} position={[bx / 2, 0.039, bz / 2]}>
            <mesh rotation={[Math.atan2(bz, 0.054), 0, -Math.atan2(bx, 0.054)]}>
              <cylinderGeometry args={[0.0012, 0.0012, 0.062, 4]} />
              <meshStandardMaterial {...M.darkMLI} />
            </mesh>
          </group>
        );
      })}
      </group>
      {/* Sunshield — 5 discrete kapton layers, silver → violet, spread apart */}
      {[0, 1, 2, 3, 4].map(i => (
        <mesh
          key={`jwst-shield-${i}`}
          position={[0, -0.012 - i * 0.0035, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={1 + i * 0.025}
        >
          <shapeGeometry args={[kiteShape]} />
          <meshStandardMaterial
            color={['#d9dbe0', '#cfc9dd', '#c4b8d8', '#b9a8d2', '#ae98cc'][i]}
            roughness={0.25}
            metalness={0.85}
            emissive="#3d3552"
            emissiveIntensity={0.15}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {/* Deployable tower between shield and mirror */}
      <mesh position={[-0.024, 0.004, 0]}>
        <cylinderGeometry args={[0.003, 0.003, 0.032, 32]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {/* Spacecraft bus below the shield */}
      <mesh position={[0, -0.034, 0]}>
        <boxGeometry args={[0.028, 0.014, 0.02]} />
        <meshStandardMaterial {...M.darkMLI} />
      </mesh>
      {/* Solar array — fixed panel angled off the bus bottom */}
      <mesh position={[-0.005, -0.046, 0]} rotation={[0, 0, 0.35]}>
        <boxGeometry args={[0.036, 0.0022, 0.016]} />
        <meshStandardMaterial {...M.cellDark} map={solarCells()} />
      </mesh>
      {/* High-gain antenna */}
      <mesh position={[0.012, -0.044, 0.008]} rotation={[0.6, 0, 0]}>
        <coneGeometry args={[0.005, 0.004, 32]} />
        <meshStandardMaterial color="#d5d7db" roughness={0.35} metalness={0.7} />
      </mesh>
    </group>
  );
}

// AO-91 (Fox-1B) — 1U CubeSat: gold-rail chassis, dark solar cells with gold
// busbar frames on every face, four deployed whip antennas
function CubeSatModel({ color: _color }: { color: string }) {
  return (
    <group scale={1.2}>
      {/* Chassis — gold anodized rails */}
      <mesh>
        <boxGeometry args={[0.03, 0.03, 0.03]} />
        <meshStandardMaterial {...M.goldMLI} roughness={0.4} />
      </mesh>
      {/* Solar cell faces — dark cells inset within the gold frame */}
      {[
        { pos: [0, 0, 0.0152], rot: [0, 0, 0] },
        { pos: [0, 0, -0.0152], rot: [0, Math.PI, 0] },
        { pos: [0.0152, 0, 0], rot: [0, Math.PI / 2, 0] },
        { pos: [-0.0152, 0, 0], rot: [0, -Math.PI / 2, 0] },
        { pos: [0, 0.0152, 0], rot: [-Math.PI / 2, 0, 0] },
        { pos: [0, -0.0152, 0], rot: [Math.PI / 2, 0, 0] },
      ].map((face, i) => (
        <mesh key={i} position={face.pos as [number, number, number]} rotation={face.rot as [number, number, number]}>
          <planeGeometry args={[0.024, 0.024]} />
          <meshStandardMaterial {...M.cellDark} map={solarCells()} roughness={0.2} />
        </mesh>
      ))}
      {/* Four deployed whip antennas (2m/70cm turnstile) */}
      {[
        { rot: [0.5, 0, 0.5], len: 0.045 },
        { rot: [-0.5, 0, 0.55], len: 0.045 },
        { rot: [0.55, 0, -0.5], len: 0.032 },
        { rot: [-0.55, 0, -0.55], len: 0.032 },
      ].map((w, i) => (
        <mesh key={`whip-${i}`} position={[0, 0.016, 0]} rotation={w.rot as [number, number, number]}>
          <cylinderGeometry args={[0.0004, 0.0004, w.len, 4]} />
          <meshStandardMaterial color="#d8d8d8" roughness={0.4} metalness={0.8} emissive="#666666" emissiveIntensity={0.15} />
        </mesh>
      ))}
    </group>
  );
}

// Tiangong (CSS) — T-shape: Tianhe core with docking hub, Wentian + Mengtian
// labs each carrying the station's signature LARGE flexible wing pairs, with
// docked Shenzhou (nadir) and Tianzhou (aft)
function TiangongModel({ color: _color }: { color: string }) {
  const wing = { color: '#1d3557', roughness: 0.25, metalness: 0.65, emissive: '#0d1a2e', emissiveIntensity: 0.3 };
  return (
    <group scale={1.5}>
      {/* Tianhe core module */}
      <mesh position={[-0.015, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.019, 0.019, 0.085, 32]} />
        <meshStandardMaterial {...M.whiteHull} />
      </mesh>
      {/* Docking hub node at the forward end */}
      <mesh position={[0.035, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 0.026, 32]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {/* Hub radial ports */}
      {[[0, 0.024, 0], [0, -0.024, 0]].map((p, i) => (
        <mesh key={`cssport-${i}`} position={[0.035 + p[0], p[1], p[2]]}>
          <cylinderGeometry args={[0.008, 0.008, 0.008, 32]} />
          <meshStandardMaterial {...M.grayHull} />
        </mesh>
      ))}
      {/* Wentian + Mengtian labs — perpendicular, forming the T */}
      {[1, -1].map(s => (
        <mesh key={`csslab-${s}`} position={[0.035, 0, s * 0.05]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.017, 0.017, 0.07, 32]} />
          <meshStandardMaterial {...M.whiteHull} />
        </mesh>
      ))}
      {/* The signature giant flexible wings on each lab's far end */}
      <SunHinge axis="z" position={[0.035, 0, 0]}>
      {[1, -1].map(s =>
        [1, -1].map(side => (
          <SunHinge axis="x" key={`csswing-${s}-${side}`} position={[0, 0, s * 0.088]}>
            <mesh position={[side * 0.062, 0, 0]}>
              <boxGeometry args={[0.11, 0.002, 0.026]} />
              <meshStandardMaterial {...wing} />
            </mesh>
            <mesh position={[side * 0.062, 0.0002, 0]}>
              <boxGeometry args={[0.111, 0.0021, 0.0018]} />
              <meshStandardMaterial color="#0f1e33" roughness={0.4} />
            </mesh>
          </SunHinge>
        ))
      )}
      </SunHinge>
      {/* Tianhe's smaller wing pair near the aft */}
      <SunHinge axis="z" position={[-0.048, 0, 0]}>
        {[1, -1].map(s => (
          <mesh key={`cssthw-${s}`} position={[0, 0, s * 0.038]}>
            <boxGeometry args={[0.024, 0.002, 0.05]} />
            <meshStandardMaterial {...wing} />
          </mesh>
        ))}
      </SunHinge>
      {/* Docked Shenzhou — nadir port (white/green-tinged) */}
      <group position={[0.035, -0.043, 0]}>
        <mesh rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.009, 0.011, 0.022, 32]} />
          <meshStandardMaterial {...M.whiteHull} />
        </mesh>
        {[1, -1].map(s => (
          <mesh key={`sz-${s}`} position={[s * 0.018, -0.006, 0]}>
            <boxGeometry args={[0.018, 0.0015, 0.012]} />
            <meshStandardMaterial {...M.cellBlue} map={solarCells()} />
          </mesh>
        ))}
      </group>
      {/* Docked Tianzhou cargo — aft */}
      <mesh position={[-0.068, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.013, 0.015, 0.026, 32]} />
        <meshStandardMaterial {...M.grayHull} />
      </mesh>
      {/* Robotic arm hint on the core */}
      <mesh position={[-0.01, 0.021, 0.008]} rotation={[0.3, 0, 1.2]}>
        <cylinderGeometry args={[0.0015, 0.0015, 0.035, 6]} />
        <meshStandardMaterial color="#d9d3c8" roughness={0.5} metalness={0.4} />
      </mesh>
    </group>
  );
}

// Generic satellite with solar panels — used for category-based rendering
function GenericSatModel({ color, category }: { color: string; category: SatelliteCategory }) {
  const isComms = category === 'COMMS';
  const isGPS = category === 'GPS_GNSS';
  const isWeather = category === 'WEATHER_SAT';
  const isEarthObs = category === 'EARTH_OBS';

  return (
    <group>
      {isGPS ? (
        // GPS — cylindrical bus + two solar wings
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.05, 32]} />
            <meshStandardMaterial color="#d0cdc5" roughness={0.5} metalness={0.4} emissive="#a0a098" emissiveIntensity={0.12} />
          </mesh>
          <SunHinge axis="z">
            {[0.05, -0.05].map(z => (
              <mesh key={z} position={[0, 0, z]}>
                <boxGeometry args={[0.06, 0.003, 0.04]} />
                <meshStandardMaterial color="#1a2a4a" roughness={0.3} metalness={0.5} emissive="#0a1530" emissiveIntensity={0.4} />
              </mesh>
            ))}
          </SunHinge>
          {/* Antenna array (nadir) */}
          <mesh position={[0, -0.03, 0]}>
            <coneGeometry args={[0.012, 0.01, 32]} />
            <meshStandardMaterial color="#cccccc" roughness={0.4} metalness={0.6} emissive="#888888" emissiveIntensity={0.1} />
          </mesh>
        </group>
      ) : isWeather ? (
        // Weather — boxy + single solar wing + sensor
        <group>
          <mesh>
            <boxGeometry args={[0.035, 0.04, 0.035]} />
            <meshStandardMaterial color="#d8d5cc" roughness={0.5} metalness={0.3} emissive="#b0ada5" emissiveIntensity={0.1} />
          </mesh>
          <SunHinge axis="z">
            <mesh position={[0, 0, 0.05]}>
              <boxGeometry args={[0.05, 0.003, 0.04]} />
              <meshStandardMaterial color="#1a2a4a" roughness={0.3} metalness={0.5} emissive="#0a1530" emissiveIntensity={0.4} />
            </mesh>
          </SunHinge>
          <mesh position={[0, -0.024, 0]}>
            <cylinderGeometry args={[0.008, 0.006, 0.006, 32]} />
            <meshStandardMaterial color="#333333" roughness={0.3} metalness={0.7} emissive="#1a1a1a" emissiveIntensity={0.2} />
          </mesh>
        </group>
      ) : isComms ? (
        // Comms — flat bus + large solar wings (Starlink-like)
        <group>
          <mesh>
            <boxGeometry args={[0.04, 0.008, 0.025]} />
            <meshStandardMaterial color="#cccccc" roughness={0.5} metalness={0.4} emissive="#999999" emissiveIntensity={0.1} />
          </mesh>
          <SunHinge axis="z">
            <mesh position={[0, 0, 0.04]}>
              <boxGeometry args={[0.06, 0.002, 0.04]} />
              <meshStandardMaterial color="#1a2a4a" roughness={0.3} metalness={0.5} emissive="#0a1530" emissiveIntensity={0.4} />
            </mesh>
          </SunHinge>
          {/* Antenna (phased array face) */}
          <mesh position={[0, -0.006, 0]}>
            <boxGeometry args={[0.035, 0.002, 0.02]} />
            <meshStandardMaterial color="#444444" roughness={0.3} metalness={0.7} emissive="#222222" emissiveIntensity={0.15} />
          </mesh>
        </group>
      ) : isEarthObs ? (
        // Earth obs — boxy + single solar array + instrument
        <group>
          <mesh>
            <boxGeometry args={[0.035, 0.04, 0.03]} />
            <meshStandardMaterial color="#d0cdc5" roughness={0.5} metalness={0.3} emissive="#b0ada5" emissiveIntensity={0.1} />
          </mesh>
          <SunHinge axis="z">
            <mesh position={[0, 0, 0.05]}>
              <boxGeometry args={[0.05, 0.003, 0.04]} />
              <meshStandardMaterial color="#1a2a4a" roughness={0.3} metalness={0.5} emissive="#0a1530" emissiveIntensity={0.4} />
            </mesh>
          </SunHinge>
          <mesh position={[0, -0.024, 0]}>
            <cylinderGeometry args={[0.009, 0.007, 0.008, 32]} />
            <meshStandardMaterial color="#333333" roughness={0.3} metalness={0.7} emissive="#1a1a1a" emissiveIntensity={0.2} />
          </mesh>
          {/* Gold thermal foil strip */}
          <mesh position={[0.019, 0, 0]}>
            <boxGeometry args={[0.002, 0.038, 0.028]} />
            <meshStandardMaterial color="#c8a832" roughness={0.35} metalness={0.8} emissive="#8a7420" emissiveIntensity={0.12} />
          </mesh>
        </group>
      ) : (
        // Amateur radio / generic CubeSat
        <group>
          <mesh>
            <boxGeometry args={[0.025, 0.025, 0.025]} />
            <meshStandardMaterial color="#1a1a2a" roughness={0.4} metalness={0.5} emissive="#0a0a15" emissiveIntensity={0.3} />
          </mesh>
          <mesh position={[0.03, 0, 0]}>
            <boxGeometry args={[0.03, 0.003, 0.02]} />
            <meshStandardMaterial color="#1a2a4a" roughness={0.3} metalness={0.5} emissive="#0a1530" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[-0.03, 0, 0]}>
            <boxGeometry args={[0.03, 0.003, 0.02]} />
            <meshStandardMaterial color="#1a2a4a" roughness={0.3} metalness={0.5} emissive="#0a1530" emissiveIntensity={0.4} />
          </mesh>
          {/* Antenna */}
          <mesh position={[0.012, 0.02, 0]} rotation={[0, 0, 0.4]}>
            <cylinderGeometry args={[0.0005, 0.0005, 0.025, 4]} />
            <meshStandardMaterial color="#cccccc" roughness={0.5} metalness={0.6} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// Resolve which 3D model to render for a given satellite
export function SatelliteModel({ satellite, color }: { satellite: Satellite; color: string }) {
  const rid = satellite.registryId;
  if (rid === 'iss') return <ISSModel color={color} />;
  if (rid === 'hubble') return <HubbleModel />;
  if (rid === 'goes-19' || rid === 'goes-18') return <GOESModel />;
  if (rid === 'noaa-19') return <NOAAModel />;
  if (rid === 'landsat-9') return <LandsatModel />;
  if (rid === 'jwst') return <JWSTModel />;
  if (rid === 'ao-91') return <CubeSatModel color={color} />;
  if (rid === 'tiangong') return <TiangongModel color={color} />;
  // Fallback: category-based generic model
  return <GenericSatModel color={color} category={satellite.category} />;
}
