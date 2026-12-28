/**
 * cloud-shader.ts
 *
 * Looks through the computed clouds. Each picture element follows its line of
 * sight through the steam and adds up the light that is scattered towards the
 * camera. The flow simulation gives the shape, the light inside and the way it
 * moves; lumps finer than its cells are added on the edges and travel along.
 */

/** What every shader needs that looks something up in the clouds. Metres on the axes of the box; it stands on the ground, in the middle. */
export const CLOUD_GLSL = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uLightA, uLightB;
  uniform vec3 uBox;
  uniform float uShare;
  uniform vec3 uSun;
  vec3 inBox(vec3 p) { return p / uBox + vec3(0.5, 0.0, 0.5); }
  /** Share of the sunlight that comes straight in, and the light that arrives from all sides: of the Sun, the sky and the fire. */
  vec4 lightAt(vec3 q) {
    vec4 light = mix(texture(uLightA, q), texture(uLightB, q), uShare);
    return light * light * vec4(1.0, 0.5, 1.25, 4.0);
  }`;

/** Where a picture element looks, and how far it is to what stands there. */
export const VIEW_GLSL = /* glsl */ `
  uniform sampler2D uDepth;
  uniform vec2 uRange;                 // nearest and farthest distance of the camera
  uniform vec3 uEye, uAhead, uRight, uUp; // on the axes of the box; per metre of depth
  float depthAt(vec2 uv) {
    float d = texture(uDepth, uv).r;
    return d >= 1.0 ? 1e9 : uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x));
  }`;

export const FULL_VERTEX = /* glsl */ `
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const CLOUD_FRAGMENT = /* glsl */ `
  ${CLOUD_GLSL}
  ${VIEW_GLSL}
  uniform sampler3D uSteamA, uSteamB, uMotionA, uMotionB, uClearA, uClearB, uBillows;
  uniform float uSince, uUntil, uTime, uStrength, uPixel, uAge;
  uniform vec2 uFlame;    // the fire stands here; what lies in front of it is kept apart
  uniform vec3 uSunlight, uSkylight, uFirelight;
  in vec2 vUv;
  layout(location = 0) out vec4 front;
  layout(location = 1) out vec4 behind;

  const float THICK = 0.48;     // of dense steam, per metre
  const float LUMPS = 74.0;     // metres after which they repeat
  const float LUMP_SECONDS = 2.2;
  const float FINE_LUMPS = 19.0;
  const float WALL = 45.0;

  float lumpsAt(vec3 p, float level) { vec2 n = textureLod(uBillows, p / LUMPS, level).rg; return n.r * 0.66 + n.g * 0.34; }
  /** Small ones on top of the large ones, as long as a pixel can show them. */
  float allLumps(vec3 p, float level) {
    float lumps = lumpsAt(p, level);
    float fine = 1.0 - smoothstep(1.2, 3.4, level);
    if (fine <= 0.0) return lumps;
    vec2 n = textureLod(uBillows, p / FINE_LUMPS + 0.37, level + 1.96).rg;
    return lumps + (n.r * 0.6 + n.g * 0.4 - 0.45) * 0.42 * fine;
  }
  /** Drops of water hide what is behind them even when the cloud has mixed with ten times as much air. */
  float hides(float steam) { return smoothstep(0.012, 0.11, steam) * (0.5 + 0.5 * min(1.0, steam * 1.6)); }
  /** The largest cloud reaches the walls of its box: it thins out before them, and beyond them the air is clear. */
  float within(vec3 q) { vec2 toWall = (0.5 - abs(q.xz - 0.5)) * uBox.xz; return smoothstep(0.0, WALL, min(toWall.x, toWall.y)); }
  /** Steam at a place, given once for each of the two moments. */
  float steamAt(vec3 qa, vec3 qb) {
    float a = texture(uSteamA, qa).r, b = texture(uSteamB, qb).r;
    return mix(a * a * within(qa), b * b * within(qb), uShare) * uStrength;
  }
  /** Boiling steam is all lumps with sharp edges; when it has come to rest it frays out softly. */
  float rough(float steam, float lumps) { return steam * exp((lumps - 0.42) * mix(8.5, 3.4, uAge)); }

  void main() {
    front = behind = vec4(0.0);
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 way = uAhead + ndc.x * uRight + ndc.y * uUp;
    float perDepth = length(way);
    way /= perDepth;
    vec3 safe = mix(way, vec3(1e-5), vec3(lessThan(abs(way), vec3(1e-5))));
    vec3 a = (vec3(-0.5 * uBox.x, 0.0, -0.5 * uBox.z) - uEye) / safe, b = (vec3(0.5 * uBox.x, uBox.y, 0.5 * uBox.z) - uEye) / safe;
    vec3 near = min(a, b), far = max(a, b);
    vec2 span = vec2(max(0.0, max(near.x, max(near.y, near.z))), min(depthAt(vUv) * perDepth, min(far.x, min(far.y, far.z))));
    if (span.y <= span.x) return;

    float split = uFlame.x > 1e5 ? 1e9 : dot(uFlame - uEye.xz, way.xz) / max(dot(way.xz, way.xz), 1e-5);
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float facing = dot(way, uSun);
    float phase = 0.0119 * pow(1.36 - 1.2 * facing, -1.5) * 3.2 + 0.0199; // forwards most of all, as drops do
    float turnA = fract(uTime / LUMP_SECONDS), turnB = fract(turnA + 0.5);
    float early = abs(turnA * 2.0 - 1.0);
    vec3 light = vec3(0.0);
    float through = 1.0;
    bool isPast = split <= span.x;
    float t = span.x + grain * 7.0;

    for (int i = 0; i < STEPS; i++) {
      if (t >= span.y || through < 0.012) break;
      if (!isPast && t > split) {
        front = vec4(light, 1.0 - through);
        light = vec3(0.0);
        through = 1.0;
        isPast = true;
      }
      vec3 p = uEye + way * t, q = inBox(p);
      float clear = min(texture(uClearA, q).r, texture(uClearB, q).r) * 400.0;
      if (clear > 34.0) { t += clear - 16.0; continue; }
      float fine = max(3.2, t * uPixel * 1.6) * (1.0 + 1.4 * (1.0 - through));

      vec4 motion = mix(texture(uMotionA, q), texture(uMotionB, q), uShare);
      vec3 speed = motion.xyz * 2.0 - 1.0;
      speed *= abs(speed) * 200.0;
      vec3 qa = inBox(p - speed * uSince), qb = inBox(p + speed * uUntil);
      float steam = steamAt(qa, qb);
      if (steam < 0.0012) { t += fine * 2.4; continue; }

      float level = log2(max(1.0, t * uPixel * 64.0 / LUMPS)) + 0.3;
      vec3 driftA = speed * (turnA - 0.5) * LUMP_SECONDS, driftB = speed * (turnB - 0.5) * LUMP_SECONDS;
      float lumps = mix(allLumps(p - driftA, level), allLumps(p - driftB + 31.0, level), early);
      float thick = hides(rough(steam, lumps)) * THICK;
      float fire = motion.a * motion.a;
      if (thick < 0.002 && fire < 0.02) { t += fine; continue; }

      // What stands close by in the sunlight, finer than the light was computed
      vec3 drift = early < 0.5 ? driftA : driftB - 31.0;
      vec3 near1 = uSun * 5.0, near2 = uSun * 14.0;
      float s1 = steamAt(qa + near1 / uBox, qb + near1 / uBox), s2 = steamAt(qa + near2 / uBox, qb + near2 / uBox);
      float shade = hides(rough(s1, lumpsAt(p + near1 - drift, level))) * 8.0 + hides(rough(s2, lumpsAt(p + near2 - drift, level + 0.6))) * 12.0;
      float open = exp(-shade * 0.34);
      vec4 inside = lightAt(q);
      float straight = open * mix(1.0, texture(uLightA, q + uSun * 22.0 / uBox).r, 0.9);
      // In a hollow between two lumps less light arrives from all sides, too
      float hollow = 0.42 + 0.74 * smoothstep(0.12, 0.7, lumps);
      vec3 shine = uSunlight * 3.14159 * (straight * phase * 2.3 + inside.y * hollow * (0.42 + 0.62 * open)) + uSkylight * inside.z * hollow + uFirelight * (inside.w + 0.7 * inside.w * inside.w) * hollow;

      float gone = 1.0 - exp(-thick * fine);
      light += through * gone * shine;
      // Fuel that still burns: from deep red to yellow
      vec3 burning = vec3(1.0, 0.36 + 0.34 * fire, 0.08 + 0.26 * fire * fire);
      light += through * burning * fire * fire * 0.16 * fine * (0.35 + 1.3 * lumps) * uFirelight.r;
      through *= 1.0 - gone;
      t += fine;
    }
    if (isPast) behind = vec4(light, 1.0 - through);
    else front = vec4(light, 1.0 - through);
  }`;
