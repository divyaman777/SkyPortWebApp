/**
 * Physically based sky: single Rayleigh + Mie scattering, with the light's
 * path to the Sun solved by a Chapman-function approximation (Schüler, "An
 * Approximation to the Chapman Grazing-Incidence Function", GPU Pro 3). It
 * gives the blue limb, orange terminator and dark night side from one model.
 *
 * Lengths are scene units (Earth radius 2). uThickness exaggerates the air's
 * height for the whole-globe view, where the real 100 km would be a hairline;
 * its opacity stays correct because optical depths are fixed constants.
 */
export const ATMOSPHERE_GLSL = /* glsl */ `
  uniform vec3 uSunDirection;
  uniform float uThickness;

  const float PI = 3.14159265;
  const float EARTH_R = 2.0;
  const float RAYLEIGH_HEIGHT = 0.00267; // 8.5 km
  const float MIE_HEIGHT = 0.00056;      // 1.8 km
  const vec3 RAYLEIGH_DEPTH = vec3(0.046, 0.108, 0.265); // straight up, per RGB
  const float MIE_DEPTH = 0.016;
  const float SUN_POWER = 9.0;
  const vec3 SKY_BOUNCE = vec3(0.05, 0.10, 0.18);

  /** Air mass towards the Sun relative to straight up. x = radius/height. */
  float chapman(float x, float h, float cosZenith) {
    float c = sqrt(x + h);
    if (cosZenith >= 0.0) return c / (c * cosZenith + 1.0) * exp(-h);
    float x0 = sqrt(max(0.0, 1.0 - cosZenith * cosZenith)) * (x + h);
    float grazing = 2.0 * sqrt(x0) * exp(min(x - x0, 30.0));
    return grazing - c / (1.0 - c * cosZenith) * exp(-h);
  }

  vec3 sunTransmittance(vec3 p) {
    float r = length(p);
    float cosZenith = dot(p / r, uSunDirection);
    float hr = RAYLEIGH_HEIGHT * uThickness;
    float hm = MIE_HEIGHT * uThickness;
    float altitude = max(0.0, r - EARTH_R);
    return exp(-(RAYLEIGH_DEPTH * chapman(EARTH_R / hr, altitude / hr, cosZenith)
               + MIE_DEPTH * chapman(EARTH_R / hm, altitude / hm, cosZenith)));
  }

  vec2 sphereHits(vec3 origin, vec3 dir, float radius) {
    float b = dot(origin, dir);
    float d = b * b - dot(origin, origin) + radius * radius;
    if (d < 0.0) return vec2(1e9, -1e9);
    d = sqrt(d);
    return vec2(-b - d, -b + d);
  }

  float atmosphereTop() { return EARTH_R + 11.0 * RAYLEIGH_HEIGHT * uThickness; }

  /** Light scattered towards the eye along a ray, and what survives of the background. */
  vec3 scatterAlong(vec3 origin, vec3 dir, float maxDistance, out vec3 transmittance) {
    transmittance = vec3(1.0);
    vec2 hits = sphereHits(origin, dir, atmosphereTop());
    float start = max(hits.x, 0.0);
    float end = min(hits.y, maxDistance);
    if (end <= start) return vec3(0.0);

    // Put samples where the air is dense: near the eye if it is inside the
    // atmosphere, near the ground if the ray ends there
    bool eyeInside = hits.x < 0.0;
    bool endsOnGround = maxDistance < 1e8;

    float hr = RAYLEIGH_HEIGHT * uThickness;
    float hm = MIE_HEIGHT * uThickness;
    vec2 depth = vec2(0.0);
    vec3 rayleigh = vec3(0.0);
    vec3 mie = vec3(0.0);
    float previous = 0.0;

    for (int i = 0; i < SCATTER_STEPS; i++) {
      float u = float(i + 1) / float(SCATTER_STEPS);
      float next = eyeInside ? u * u : (endsOnGround ? 1.0 - (1.0 - u) * (1.0 - u) : u);
      float stepLength = (next - previous) * (end - start);
      vec3 p = origin + dir * (start + 0.5 * (previous + next) * (end - start));
      previous = next;

      float altitude = max(0.0, length(p) - EARTH_R);
      vec2 density = exp(-altitude / vec2(hr, hm)) * stepLength / vec2(hr, hm);
      vec3 light = sunTransmittance(p)
        * exp(-(RAYLEIGH_DEPTH * (depth.x + 0.5 * density.x) + MIE_DEPTH * (depth.y + 0.5 * density.y)));
      // Light that bounced more than once keeps the sky blue after sunset
      vec3 bounced = SKY_BOUNCE * smoothstep(-0.24, 0.35, dot(normalize(p), uSunDirection))
        * exp(-RAYLEIGH_DEPTH * (depth.x + 0.5 * density.x));
      rayleigh += density.x * (light + bounced);
      mie += density.y * light;
      depth += density;
    }

    transmittance = exp(-(RAYLEIGH_DEPTH * depth.x + MIE_DEPTH * depth.y));
    float mu = dot(dir, uSunDirection);
    float rayleighPhase = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
    const float G = 0.76;
    float miePhase = (1.0 - G * G) / (4.0 * PI * pow(1.0 + G * G - 2.0 * G * mu, 1.5));
    return SUN_POWER * (rayleigh * RAYLEIGH_DEPTH * rayleighPhase + mie * MIE_DEPTH * miePhase);
  }
`;
