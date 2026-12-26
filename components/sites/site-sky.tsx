'use client';

/** The Sun where it stands at the site, the light it gives, and the real stars once it is dark. */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import type { SunPlace } from '@/lib/sites/daylight';
import { MILKY_WAY_BRIGHTNESS, MilkyWay, STAR_BRIGHTNESS, useStars } from '../scene/sky';
import { siteFrame } from './site-frame';
import { SunLamp, sunDirection } from './sun-lamp';

// ─── Colours by the Sun's height ─────────────────────────────

interface Light {
  zenith: THREE.Color;
  horizon: THREE.Color;
  /** Around the Sun. */
  glow: THREE.Color;
  sun: THREE.Color;
  sunIntensity: number;
  skyIntensity: number;
  /** 0 = day, 1 = full night. */
  darkness: number;
}
type Stop = [altitude: number, zenith: string, horizon: string, glow: string, sun: string, sunIntensity: number, skyIntensity: number, darkness: number];
const STOPS: Stop[] = [
  [-18, '#070c18', '#18223a', '#0a101c', '#000000', 0, 3.2, 1],
  [-10, '#0b1730', '#263453', '#5a4a4a', '#000000', 0, 2.4, 0.75],
  [-4, '#16294f', '#5e6480', '#d9814e', '#ff7a3c', 0, 1.1, 0.2],
  [0, '#2c4d85', '#a9a3a6', '#ff9d52', '#ff8a45', 0.35, 0.75, 0],
  [6, '#3569b0', '#c4ccd4', '#ffc98a', '#ffc48a', 2.1, 0.95, 0],
  [20, '#2f69b8', '#bfd3e6', '#fff0d2', '#ffeacb', 3.1, 1.15, 0],
  [60, '#2660b4', '#b9d2ea', '#ffffff', '#fff6ea', 3.5, 1.25, 0],
];
const PARSED = STOPS.map(([altitude, zenith, horizon, glow, sun, ...numbers]) =>
  ({ altitude, colors: [zenith, horizon, glow, sun].map(color => new THREE.Color(color)), numbers }));

export function lightAt(altitude: number): Light {
  const k = Math.max(1, PARSED.findIndex(stop => stop.altitude >= altitude));
  const above = altitude > PARSED[PARSED.length - 1].altitude ? PARSED[PARSED.length - 1] : PARSED[k];
  const below = altitude > PARSED[PARSED.length - 1].altitude ? above : PARSED[k - 1];
  const share = above === below ? 0 : THREE.MathUtils.clamp((altitude - below.altitude) / (above.altitude - below.altitude), 0, 1);
  const [zenith, horizon, glow, sun] = below.colors.map((color, c) => color.clone().lerp(above.colors[c], share));
  const [sunIntensity, skyIntensity, darkness] = below.numbers.map((value, n) => THREE.MathUtils.lerp(value, above.numbers[n], share));
  return { zenith, horizon, glow, sun, sunIntensity, skyIntensity, darkness };
}

// ─── The dome ────────────────────────────────────────────────

const DOME_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const DOME_FRAGMENT = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uGlow, uSun, uGround;
  uniform float uOpacity, uDisc;
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize(vDirection);
    float up = max(d.y, 0.0);
    vec3 sky = mix(uHorizon, uZenith, 1.0 - exp(-up * 4.2));
    float towards = max(dot(d, uSun), 0.0);
    float low = exp(-up * 5.0);
    sky += uGlow * (pow(towards, 6.0) * 0.28 * low + pow(towards, 60.0) * 0.32 + pow(towards, 900.0) * 1.2);
    float angle = acos(clamp(dot(d, uSun), -1.0, 1.0)) * 57.29578;
    sky += uGlow * (1.0 - smoothstep(0.24, 0.3, angle)) * uDisc;
    sky = mix(sky, uGround, smoothstep(0.0, 0.06, -d.y));
    // Thick air hides the stars near the horizon
    gl_FragColor = vec4(sky, mix(uOpacity, 1.0, exp(-up * 9.0)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const newDomeMaterial = () => new THREE.ShaderMaterial({
  vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, side: THREE.BackSide,
  depthTest: false, depthWrite: false,
  // The haze over the ground is not tone mapped either, so the two meet without a line
  toneMapped: false,
  // Blended over the stars, yet not marked transparent: those things are drawn last, over the ground
  transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: {
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uGround: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uOpacity: { value: 1 }, uDisc: { value: 1 },
  },
});

const DOME_RADIUS = 800;
const SKY_LIGHT_WHITENESS = 0.62;
const STAR_BOOST = 1.7; // makes up for the veil of air in front of them
const brightnessOf = ({ r, g, b }: THREE.Color) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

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

interface SiteSkyProps { date: Date; sun: SunPlace; lat: number; lon: number; size: number }

export function SiteSky({ date, sun, lat, lon, size }: SiteSkyProps) {
  const { gl, scene } = useThree();
  const pixelRatio = useThree(state => state.viewport.dpr);
  const { stars, material: starMaterial } = useStars(pixelRatio);
  const milkyWay = useMemo(() => ({ value: 0 }), []);
  const dome = useMemo(newDomeMaterial, []);
  const light = useMemo(() => lightAt(sun.altitude), [sun.altitude]);
  const direction = useMemo(() => sunDirection(sun), [sun]);
  const turn = useMemo(() => skyTurn(date, lat, lon), [date, lat, lon]);
  const backdrop = useRef<THREE.Group>(null);
  const fog = useMemo(() => new THREE.FogExp2('#ffffff', 0.0002), []);

  useEffect(() => {
    const { uZenith, uHorizon, uGlow, uSun, uOpacity, uGround } = dome.uniforms;
    uZenith.value.copy(light.zenith);
    uHorizon.value.copy(light.horizon);
    uGlow.value.copy(light.glow).multiplyScalar(1 - light.darkness);
    uGround.value.copy(light.horizon);
    uSun.value.copy(direction);
    uOpacity.value = 1 - light.darkness * 0.8;
    starMaterial.uniforms.uBrightness.value = STAR_BRIGHTNESS * STAR_BOOST * light.darkness;
    milkyWay.value = MILKY_WAY_BRIGHTNESS * STAR_BOOST * light.darkness;
    fog.color.copy(light.horizon);
    scene.fog = fog;

    // The same sky, over brown ground, is what metal reflects
    const mirror = newDomeMaterial();
    Object.entries(dome.uniforms).forEach(([name, { value }]) => { mirror.uniforms[name].value = typeof value === 'number' ? value : value.clone(); });
    mirror.uniforms.uOpacity.value = 1;
    mirror.uniforms.uDisc.value = 0;
    // White clouds and lit ground share in a real sky's light: shade is cool, not blue
    mirror.uniforms.uZenith.value.lerp(new THREE.Color(1, 1, 1).multiplyScalar(brightnessOf(light.zenith)), SKY_LIGHT_WHITENESS);
    mirror.uniforms.uHorizon.value.lerp(new THREE.Color(1, 1, 1).multiplyScalar(brightnessOf(light.horizon)), SKY_LIGHT_WHITENESS);
    mirror.uniforms.uGround.value.copy(light.horizon).multiply(new THREE.Color('#8c7f6c')).multiplyScalar(0.7);
    const surroundings = new THREE.Scene();
    const ball = new THREE.SphereGeometry(5, 48, 32);
    surroundings.add(new THREE.Mesh(ball, mirror));
    const generator = new THREE.PMREMGenerator(gl);
    const target = generator.fromScene(surroundings, 0.02);
    generator.dispose();
    ball.dispose();
    mirror.dispose();
    scene.environment = target.texture;
    siteFrame.areShadowsStale = true;
    return () => {
      scene.environment = null;
      scene.fog = null;
      target.dispose();
    };
  }, [gl, scene, dome, light, direction, starMaterial, milkyWay, fog]);
  useEffect(() => () => dome.dispose(), [dome]);

  useFrame(({ camera }) => {
    backdrop.current?.position.copy(camera.position);
    // Haze hides the edge of the photo, and thins out as one rises above it
    fog.density = 1.5 / (size / 2 + siteFrame.distance * 1.5);
    scene.environmentIntensity = light.skyIntensity;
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
      <SunLamp color={light.sun} intensity={light.sunIntensity} direction={direction} />
      <hemisphereLight color={light.darkness > 0.5 ? '#8fa3cc' : '#e9eef4'} groundColor="#7a705f" intensity={light.skyIntensity * 0.55} />
    </>
  );
}
