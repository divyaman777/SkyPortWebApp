/**
 * vr-guide.ts
 *
 * Everything that somebody with a viewer in front of their eyes has to be told,
 * and all that they can choose. They see neither the page nor their fingers, so
 * it stands in the space around them.
 */

import * as THREE from 'three';
import { captionStrength } from '@/lib/ride/captions';
import type { FlightPlayer } from '@/lib/starship/player';
import { VR_CAPTIONS, VR_SCENES, vrLightAt, vrSceneAt, type VrShot } from '@/lib/starship/vr-cut';
import { EYES_APART } from '@/lib/starship/vr-seats';
import { headingOf } from '@/lib/vr/head-tracker';
import { offView, OUT_OF_SIGHT } from '@/lib/vr/off-view';
import type { EyeView } from '@/lib/vr/optics';
import { Gaze, type Choice } from '../vr/gaze';
import { Sign, SIGN_DISTANCE } from '../vr/sign';

/** Before the start, in the film, in the menu, after the end. */
type Step = 'gate' | 'film' | 'menu' | 'end';

const degrees = THREE.MathUtils.radToDeg;
const MIDDLE = 0.98; // of the distance of the signs, for what goes along with the head

/** Degrees. */
const CAPTION = { width: 40, height: 15 };
const LOADING_UP = -15;
const BUTTON = { width: 24, height: 6, apart: 7.4 };
const MENU_AT = { heading: -40, up: -30 };
const ARROW_AT = 0.27; // slope from the middle of the view
/** Who looks this far aside at the start has another front than the phone thinks. */
const ASIDE = 26;
const PATIENCE = { aside: 0.7, lost: 1.2, loading: 1 }; // seconds
const DIM = { gate: 0.94, menu: 0.6, end: 0.72 };

const VEIL_VERTEX = 'void main() { gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }';
const VEIL_FRAGMENT = 'uniform float uDark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uDark); }';

/** Three corners that point to the right. */
function arrow(): THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial> {
  const shape = new THREE.Shape([[-0.5, 0.8], [0.3, 0], [-0.5, -0.8], [-0.2, -0.8], [0.62, 0], [-0.2, 0.8]].map(([x, y]) => new THREE.Vector2(x * 0.075, y * 0.075)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

interface Hooks {
  /** Straight ahead is from now on where the head points. */
  recentre: () => void;
  leave: () => void;
}

export class VrGuide {
  private step: Step = 'gate';
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly head = new THREE.Quaternion();
  private readonly gaze = new Gaze();
  private readonly veil: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly arrow = arrow();
  private readonly words: Sign;
  private readonly start: Sign;
  private readonly menu: Sign;
  private readonly buttons: Sign[];
  private choices: Choice[] = [];
  /** Seconds that something has been so. */
  private readonly since = { aside: 0, lost: 0, loading: 0 };
  private lastTitle = '';

  constructor(font: string, private readonly player: FlightPlayer, private readonly hooks: Hooks) {
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: VEIL_VERTEX, fragmentShader: VEIL_FRAGMENT, uniforms: { uDark: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.veil.frustumCulled = false;
    this.words = new Sign(font, CAPTION);
    this.start = new Sign(font, BUTTON, 'button');
    this.start.write({ title: 'Look here to begin', titleSize: 2.2 });
    this.menu = new Sign(font, { width: 13, height: 5 }, 'button');
    this.menu.write({ title: 'Menu', titleSize: 2.2 });
    this.menu.place(MENU_AT.heading, MENU_AT.up);
    this.buttons = Array.from({ length: 4 }, () => new Sign(font, BUTTON, 'button'));
    this.scene.add(this.veil, this.arrow, this.gaze.ring, ...[this.words, this.start, this.menu, ...this.buttons].map(({ mesh }) => mesh));
    this.enter('gate');
  }

  // ── What can be chosen ──

  private enter(step: Step): void {
    this.step = step;
    [this.words, this.start, this.menu, ...this.buttons].forEach(sign => sign.show(0));
    this.choices = [];
    this.lastTitle = '';
    if (step === 'gate') {
      this.start.place(0, -2);
      this.start.show(1);
      this.words.place(0, 9);
      this.words.write({ title: 'Starship Flight 16', text: 'Sit down, and look around as you like. Stop if you feel dizzy.' });
      this.words.show(1);
      this.choices = [{ sign: this.start, act: this.begin }];
    } else if (step === 'film') {
      this.menu.show(0.8);
      this.choices = [{ sign: this.menu, act: this.openMenu }];
    } else if (step === 'menu') {
      const next = VR_SCENES[VR_SCENES.indexOf(vrSceneAt(this.player.time)) + 1];
      this.offer([
        ['Go on', this.goOn],
        ...(next ? [[`Next: ${next.name}`, () => { this.goOn(); this.player.seek(next.start); }] as const] : []),
        ['Face this way', () => { this.hooks.recentre(); this.goOn(); }],
        ['Leave VR', this.hooks.leave],
      ]);
    } else {
      this.words.place(this.heading, 12);
      this.words.write({ title: 'Both came home', text: 'The ship after 22 and a half hours, and 14 trips around the Earth.' });
      this.words.show(1);
      this.offer([['Fly again', this.goOn], ['Leave VR', this.hooks.leave]]);
    }
  }

  /** One under the other, where the visitor looks. */
  private offer(items: readonly (readonly [name: string, act: () => void])[]): void {
    this.choices = items.map(([title, act], k) => {
      const sign = this.buttons[k];
      sign.write({ title, titleSize: 2.1 });
      sign.place(this.heading, ((items.length - 1) / 2 - k) * BUTTON.apart - 2);
      sign.show(1);
      return { sign, act };
    });
  }

  private get heading(): number { return degrees(headingOf(this.head)); }

  private readonly begin = () => {
    this.hooks.recentre();
    this.goOn();
  };
  private readonly goOn = () => {
    this.enter('film');
    this.player.play();
  };
  private readonly openMenu = () => {
    this.player.pause();
    this.enter('menu');
  };

  /** The phone has been taken out of the viewer. */
  rest(): void { if (this.step === 'film') this.openMenu(); }

  /** The visitor has touched the screen, or pressed the button of the viewer, which does the same. */
  press(): void {
    if (this.gaze.press()) return;
    if (this.step === 'film') this.openMenu();
    else if (this.step === 'menu') this.goOn();
  }

  // ── Every picture ──

  update(shot: VrShot, head: THREE.Quaternion, seconds: number): void {
    this.head.copy(head);
    const { player, since } = this;
    const { isOver, isWaiting } = player.getState();
    if (isOver && this.step === 'film') this.enter('end');
    const lasts = (what: keyof typeof since, isSo: boolean): boolean => (since[what] = isSo ? since[what] + seconds : 0) > PATIENCE[what];

    if (this.step === 'gate') {
      if (lasts('aside', Math.abs(this.heading) > ASIDE)) {
        this.hooks.recentre();
        since.aside = 0;
      }
    } else if (this.step === 'film') {
      this.tell(lasts('loading', isWaiting));
    }
    this.point(shot, lasts('lost', this.step === 'film' && offView(shot).angle > OUT_OF_SIGHT));
    const film = player.isLanding ? 1 : 1 - vrLightAt(player.time);
    this.veil.material.uniforms.uDark.value = this.step === 'film' ? film : Math.max(film, DIM[this.step]);
    this.gaze.update(head, this.choices, this.step !== 'film', seconds);
  }

  /** Words appear where the visitor looks, and then stay there. */
  private tell(isLoading: boolean): void {
    const { player, words } = this;
    const caption = VR_CAPTIONS.find(({ from, to }) => player.time >= from && player.time < to);
    const title = isLoading ? 'Loading the view ahead…' : caption?.title ?? '';
    if (title !== this.lastTitle) {
      this.lastTitle = title;
      const [aside, up] = isLoading || !caption ? [0, LOADING_UP] : caption.words;
      words.place(this.heading + aside, up);
      if (isLoading) words.write({ text: title });
      else if (caption) words.write(caption);
    }
    words.show(isLoading ? 1 : caption ? captionStrength(caption, player.time) : 0);
  }

  private point(shot: VrShot, isLost: boolean): void {
    this.arrow.visible = isLost;
    if (!isLost) return;
    const { way } = offView(shot);
    this.arrow.position.set(Math.cos(way) * ARROW_AT, Math.sin(way) * ARROW_AT, -1).multiplyScalar(SIGN_DISTANCE * MIDDLE).applyQuaternion(this.head);
    this.arrow.quaternion.copy(this.head).multiply(roll.setFromAxisAngle(OUTWARDS, way));
  }

  /** Over the finished picture of one eye. */
  draw(gl: THREE.WebGLRenderer, { side, reach }: EyeView, out: THREE.WebGLRenderTarget): void {
    const { camera } = this;
    const { near, far } = camera;
    camera.quaternion.copy(this.head);
    camera.position.set((side * EYES_APART) / 2, 0, 0).applyQuaternion(this.head);
    camera.projectionMatrix.makePerspective(-reach.left * near, reach.right * near, reach.up * near, -reach.down * near, near, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    gl.setRenderTarget(out);
    gl.render(this.scene, camera);
  }

  dispose(): void {
    [this.words, this.start, this.menu, ...this.buttons].forEach(sign => sign.dispose());
    this.gaze.dispose();
    for (const { geometry, material } of [this.veil, this.arrow]) {
      geometry.dispose();
      material.dispose();
    }
  }
}

const OUTWARDS = new THREE.Vector3(0, 0, 1);
const roll = new THREE.Quaternion();
