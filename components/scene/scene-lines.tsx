'use client';

/**
 * Line drawing for the scene. Each component is a single draw call, however
 * many points or separate strokes it has.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type { Vec3 } from '@/lib/frames';
import { getScaleBlend } from '@/lib/space-scale';
import { getWelcomeShare } from '@/lib/start/start-store';
import { toScene } from './frame-state';

interface LineStyle {
  color: string;
  width: number;
  opacity: number;
  dashed?: boolean;
  dashSize?: number;
  gapSize?: number;
  /** Explains the globe, so it stays away from the start page and fades in as that leaves. */
  isMark?: boolean;
}

function useLineMaterial({ color, width, opacity, dashed = false, dashSize = 1, gapSize = 1, isMark = false }: LineStyle): LineMaterial {
  const material = useMemo(() => new LineMaterial({ transparent: true, depthWrite: false }), []);
  useEffect(() => {
    material.color.set(color);
    material.linewidth = width;
    material.opacity = opacity;
    material.dashed = dashed;
    material.dashSize = dashSize;
    material.gapSize = gapSize;
    material.needsUpdate = true; // dashing is compiled into the shader
  }, [material, color, width, opacity, dashed, dashSize, gapSize]);
  useFrame(() => {
    if (isMark) material.opacity = opacity * (1 - getWelcomeShare());
  });
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

/** Many separate strokes (borders, grid) merged into one object. */
export function MergedLines({ strokes, ...style }: LineStyle & { strokes: THREE.Vector3[][] }) {
  const material = useLineMaterial(style);
  const object = useMemo(() => {
    const segments: number[] = [];
    for (const stroke of strokes) {
      for (let i = 0; i + 1 < stroke.length; i++) {
        segments.push(...stroke[i].toArray(), ...stroke[i + 1].toArray());
      }
    }
    const geometry = new LineSegmentsGeometry().setPositions(new Float32Array(segments));
    const lines = new LineSegments2(geometry, material);
    lines.raycast = () => {}; // decorative; must not swallow clicks
    return lines;
  }, [strokes, material]);
  useEffect(() => () => object.geometry.dispose(), [object]);
  return <primitive object={object} />;
}

type Projection = (km: Vec3, out: THREE.Vector3, index: number) => THREE.Vector3;

/** A path given in kilometres, redrawn whenever the distance scale changes. */
export function SpaceLine({ path, project = toScene, ...style }: LineStyle & {
  path: Vec3[];
  /** Must be a stable function; defaults to the plain distance scale. */
  project?: Projection;
}) {
  const material = useLineMaterial(style);
  const line = useMemo(() => {
    const object = new Line2(new LineGeometry(), material);
    object.frustumCulled = false;
    object.raycast = () => {};
    return object;
  }, [material]);
  const drawn = useRef<{ path: Vec3[]; blend: number } | null>(null);

  useFrame(() => {
    const blend = getScaleBlend();
    if (path.length < 2 || (drawn.current?.path === path && drawn.current.blend === blend)) return;
    drawn.current = { path, blend };

    const point = new THREE.Vector3();
    const positions = new Float32Array(path.length * 3);
    path.forEach((km, i) => project(km, point, i).toArray(positions, i * 3));
    line.geometry.dispose();
    line.geometry = new LineGeometry().setPositions(positions);
    if (style.dashed) line.computeLineDistances();
  });

  useEffect(() => () => line.geometry.dispose(), [line]);
  return path.length < 2 ? null : <primitive object={line} />;
}
