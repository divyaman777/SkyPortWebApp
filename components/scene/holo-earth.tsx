'use client';

/** The original neon globe: dark procedural ocean under glowing rims. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reportLoaded } from '@/lib/start/start-store';

const WIDTH = 1024;
const HEIGHT = 512;

function generateOceanTexture(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;

  // Dark base matching the existing ocean color
  ctx.fillStyle = '#050a12';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Seeded random
  let seed = 137;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // Large-scale ocean current / depth variation — soft blueish patches
  const patches = [
    { cx: 0.15, cy: 0.45, rx: 0.18, ry: 0.14 },  // Pacific
    { cx: 0.85, cy: 0.50, rx: 0.12, ry: 0.16 },  // Indian Ocean
    { cx: 0.48, cy: 0.55, rx: 0.10, ry: 0.12 },  // Atlantic south
    { cx: 0.45, cy: 0.35, rx: 0.08, ry: 0.10 },  // Atlantic north
    { cx: 0.10, cy: 0.60, rx: 0.14, ry: 0.10 },  // South Pacific
    { cx: 0.70, cy: 0.40, rx: 0.09, ry: 0.08 },  // Arabian Sea
    { cx: 0.25, cy: 0.30, rx: 0.11, ry: 0.09 },  // North Pacific
    { cx: 0.60, cy: 0.70, rx: 0.13, ry: 0.08 },  // Southern Ocean
  ];

  for (const p of patches) {
    const cx = p.cx * WIDTH, cy = p.cy * HEIGHT;
    const rx = p.rx * WIDTH, ry = p.ry * HEIGHT;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    grad.addColorStop(0, 'rgba(8,22,42,0.9)');
    grad.addColorStop(0.4, 'rgba(6,18,35,0.6)');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Medium scattered blue shimmer spots
  for (let i = 0; i < 120; i++) {
    const x = rand() * WIDTH, y = rand() * HEIGHT;
    const r = 8 + rand() * 20;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const blue = Math.floor(30 + rand() * 25);
    const green = Math.floor(12 + rand() * 10);
    grad.addColorStop(0, `rgba(${Math.floor(4 + rand() * 4)},${green},${blue},${0.3 + rand() * 0.25})`);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine pixel-level noise for subtle texture
  const imgData = ctx.getImageData(0, 0, WIDTH, HEIGHT);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    // Add slight blue-biased noise
    const n = (rand() - 0.5) * 6;
    d[i] = Math.max(0, Math.min(255, d[i] + n * 0.5));       // R: minimal
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.7)); // G: slight
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 1.2)); // B: most variation
  }
  ctx.putImageData(imgData, 0, 0);

  return canvas;
}

/** Soft halos drawn on back faces, from the limb outwards. */
const GLOWS = [
  { radius: 2.03, color: '#00FFFF', opacity: 0.12 },
  { radius: 2.08, color: '#00AAFF', opacity: 0.06 },
  { radius: 2.18, color: '#004488', opacity: 0.04 },
];

export function HoloEarth() {
  const oceanTexture = useMemo(() => {
    const texture = new THREE.CanvasTexture(generateOceanTexture());
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => oceanTexture.dispose(), [oceanTexture]);

  const isFirstFrame = useRef(true);
  useFrame(() => {
    if (!isFirstFrame.current) reportLoaded('globe'); // the first is drawn after this has run
    isFirstFrame.current = false;
  });

  return (
    <>
      <mesh>
        <sphereGeometry args={[2, 128, 128]} />
        <meshStandardMaterial map={oceanTexture} roughness={0.85} metalness={0.15} />
      </mesh>
      {GLOWS.map(({ radius, color, opacity }) => (
        <mesh key={radius} raycast={() => null}>
          <sphereGeometry args={[radius, 64, 64]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.BackSide} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}
