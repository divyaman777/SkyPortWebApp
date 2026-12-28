'use client';

/** The Sun where it stands at the site, the light it gives, and the real stars once it is dark. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import { SKY_MAP_GLSL, type SkyMap } from '@/lib/sites/atmosphere';
import type { Rgb } from '@/lib/sites/atmosphere';
import type { SunPlace } from '@/lib/sites/daylight';
import { lightAt } from '@/lib/sites/light';
import { getView } from '@/lib/view-store';
import { MILKY_WAY_BRIGHTNESS, MilkyWay, STAR_BRIGHTNESS, useStars } from '../scene/sky';
import { groundLook, setAir } from './ground-material';
import { siteFrame } from './site-frame';
import { SunLamp, sunDirection } from './sun-lamp';

// ─── The dome ────────────────────────────────────────────────

const DOME_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const SUN_RADIUS_DEG = 0.2666;
const DOME_FRAGMENT = /* glsl */ `
  uniform vec3 uSun, uSunlight, uGround;
  uniform float uOpacity, uDisc;
  varying vec3 vDirection;
  ${SKY_MAP_GLSL}
  void main() {
    vec3 d = normalize(vDirection);
    // Below the horizon the ground takes over, which every mesh here hides
    vec3 sky = skyFrom(normalize(vec3(d.x, max(d.y, 0.002), d.z)));
    sky = mix(sky, uGround, uGround.x < 0.0 ? 0.0 : smoothstep(0.0, 0.03, -d.y));
    float angle = degrees(acos(clamp(dot(d, uSun), -1.0, 1.0)));
    float disc = 1.0 - smoothstep(${SUN_RADIUS_DEG.toFixed(4)} * 0.92, ${SUN_RADIUS_DEG.toFixed(4)} * 1.08, angle);
    // Much dimmer than the real disc, yet far brighter than the screen; the glare around it is what the eye adds
    float glare = 0.05 / (0.12 + angle * angle);
    sky += uSunlight * uDisc * (disc * 40.0 + glare * step(0.0, d.y + 0.02));
    // Thick air hides the stars near the horizon
    gl_FragColor = vec4(sky, mix(uOpacity, 1.0, exp(-max(d.y, 0.0) * 9.0)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const newDomeMaterial = () => new THREE.ShaderMaterial({
  vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, side: THREE.BackSide,
  depthTest: false, depthWrite: false,
  // Blended over the stars, yet not marked transparent: those things are drawn last, over the ground
  transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: {
    uSky: { value: null }, uSunFlat: { value: new THREE.Vector2(1, 0) }, uSunlight: { value: new THREE.Vector3() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uGround: { value: new THREE.Vector3(-1, -1, -1) }, uOpacity: { value: 1 }, uDisc: { value: 1 },
  },
});

function skyTexture({ data, columns, rows }: SkyMap): THREE.DataTexture {
  const texture = new THREE.DataTexture(Uint16Array.from(data, THREE.DataUtils.toHalfFloat), columns, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const DOME_RADIUS = 800;
const STAR_BOOST = 1.7; // makes up for the veil of air in front of them

/** Celestial axes (z to the north pole) → scene axes at the site. */
function skyTurn(date: Date, lat: number, lon: number): THREE.Quaternion {
  const { rot } = Astronomy.Rotation_EQJ_HOR(date, new Astronomy.Observer(lat, lon, 0));
  // rot[from][to]; its horizon axes are north, west and up
  const row = (to: number, sign: number) => [0, 1, 2].map(from => rot[from][to] * sign);
  const [east, up, south] = [row(1, -1), row(2, 1), row(0, -1)];
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(
    east[0], east[1], east[2], 0, up[0], up[1], up[2], 0, south[0], south[1], south[2], 0, 0, 0, 0, 1,
  ));
}

interface SiteSkyProps {
  date: Date;
  sun: SunPlace;
  lat: number;
  lon: number;
  elevationM: number;
  /** Share of the light that the ground sends back, if it is not like most ground. */
  ground?: Rgb;
}

export function SiteSky({ date, sun, lat, lon, elevationM, ground }: SiteSkyProps) {
  const { gl, scene } = useThree();
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { stars, material: starMaterial } = useStars(pixelRatio);
  const milkyWay = useMemo(() => ({ value: 0 }), []);
  const dome = useMemo(newDomeMaterial, []);
  const light = useMemo(() => lightAt(sun.altitude, elevationM, ground), [sun.altitude, elevationM, ground]);
  const direction = useMemo(() => sunDirection(sun), [sun]);
  const turn = useMemo(() => skyTurn(date, lat, lon), [date, lat, lon]);
  const backdrop = useRef<THREE.Group>(null);
  const sunlight = useMemo(() => {
    const intensity = Math.max(...light.sun);
    return { intensity, color: new THREE.Color(...light.sun).multiplyScalar(1 / Math.max(intensity, 1e-6)) };
  }, [light]);

  useEffect(() => {
    const map = skyTexture(light.sky);
    const flat = new THREE.Vector2(direction.x, direction.z).normalize();
    const { uSky, uSunFlat, uSun, uSunlight, uOpacity } = dome.uniforms;
    uSky.value = map;
    uSunFlat.value.copy(flat);
    uSun.value.copy(direction);
    uSunlight.value.set(...light.sun);
    uOpacity.value = 1 - light.darkness * 0.8;
    groundLook.uSky.value = map;
    groundLook.uSunFlat.value.copy(flat);
    setAir(elevationM);
    starMaterial.uniforms.uBrightness.value = STAR_BRIGHTNESS * STAR_BOOST * light.darkness;
    milkyWay.value = MILKY_WAY_BRIGHTNESS * STAR_BOOST * light.darkness;

    // The same sky, over sunlit ground, lights everything from all sides and is what metal reflects
    const mirror = newDomeMaterial();
    Object.assign(mirror.uniforms, { uSky: { value: map }, uSunFlat: { value: flat }, uDisc: { value: 0 }, uGround: { value: new THREE.Vector3(...light.fromGround) } });
    mirror.toneMapped = false;
    const surroundings = new THREE.Scene();
    const ball = new THREE.SphereGeometry(5, 64, 48);
    surroundings.add(new THREE.Mesh(ball, mirror));
    const generator = new THREE.PMREMGenerator(gl);
    const target = generator.fromScene(surroundings, 0);
    generator.dispose();
    ball.dispose();
    mirror.dispose();
    scene.environment = target.texture;
    siteFrame.areShadowsStale = true;
    return () => {
      scene.environment = null;
      target.dispose();
      map.dispose();
    };
  }, [gl, scene, dome, light, direction, starMaterial, milkyWay, elevationM]);
  useEffect(() => () => dome.dispose(), [dome]);

  useFrame(({ camera, clock }) => {
    backdrop.current?.position.copy(camera.position);
    if (!getView().reducedMotion) groundLook.uSeconds.value = clock.elapsedTime;
  }, -40);

  return (
    <>
      <group ref={backdrop}>
        {light.darkness > 0 && (
          <group quaternion={turn}>
            <MilkyWay brightness={milkyWay} />
            {stars && <points geometry={stars} material={starMaterial} renderOrder={-10} frustumCulled={false} raycast={() => null} />}
          </group>
        )}
        <mesh material={dome} renderOrder={-9} frustumCulled={false} raycast={() => null}>
          <sphereGeometry args={[DOME_RADIUS, 48, 32]} />
        </mesh>
      </group>
      <SunLamp color={sunlight.color} intensity={sunlight.intensity} direction={direction} />
    </>
  );
}
