(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,58249,e=>{"use strict";function t(e,t){"function"==typeof window.gtag&&window.gtag("event",e,t)}e.s(["trackAboveMe",0,function(){t("above_me_click",{event_category:"my_sky"})},"trackAudioPlay",0,function(e,o){t("audio_play",{event_category:"audio",satellite_name:e,frequency:o||"unknown"})},"trackAudioStop",0,function(e){t("audio_stop",{event_category:"audio",satellite_name:e})},"trackCreation",0,function(e,o,r){t("creation",{event_category:"share",kind:e,medium:o,outcome:r})},"trackDataFeedConnect",0,function(e,o,r){t("data_feed_connect",{event_category:"data_feed",satellite_name:e,feed_type:o,feed_label:r})},"trackFilterPanelToggle",0,function(e){t("filter_panel_toggle",{event_category:"filter",panel_open:e})},"trackFilterToggle",0,function(e,o){t("filter_toggle",{event_category:"filter",filter_category:e,filter_enabled:o})},"trackMoonClick",0,function(){t("moon_click",{event_category:"celestial"})},"trackOrbitZoneClick",0,function(e){t("orbit_zone_click",{event_category:"orbit_zone",zone_name:e})},"trackPassAlerts",0,function(e){t("pass_alerts",{event_category:"my_sky",alerts_enabled:e})},"trackRide",0,function(e){t("ride",{event_category:"ride",step:e})},"trackSatelliteClick",0,function(e,o,r,n){t("satellite_click",{event_category:"satellite",satellite_name:e,satellite_category:o,orbit_type:r,registry_id:n||"generic"})},"trackSearch",0,function(e){t("search",{event_category:"search",search_term:e})},"trackShare",0,function(e){t("share",{event_category:"share",item_name:e})},"trackSharedLinkOpen",0,function(e){t("shared_link_open",{event_category:"share",item_name:e})},"trackStart",0,function(e){t("start_choice",{event_category:"start",choice:e})},"trackVideoStream",0,function(e,o){t("video_stream",{event_category:"video",satellite_name:e,video_action:o})}])},53744,e=>{"use strict";let t=[[0,2],[160,2.3],[2e3,3.5],[35786,4.5],[378029,20]];function o(e){let o=e-6371,r=1;for(;r<t.length-1&&o>t[r][0];)r++;let[n,a]=t[r-1],[i,s]=t[r];return Math.min(26,a+(o-n)/(i-n)*(s-a))}let r=`
  float sceneRadius(float distanceKm, float blend) {
    float altitude = distanceKm - 6371.0;
    float compressed = ${t[0][1].toFixed(4)};
    ${t.slice(1).map(([e,o],r)=>{let[n,a]=t[r],i=r===t.length-2,s=`(altitude - ${n.toFixed(1)}) / ${(e-n).toFixed(1)}`,l=i?`max(${s}, 0.0)`:`clamp(${s}, 0.0, 1.0)`;return`compressed += ${(o-a).toFixed(4)} * ${l};`}).join("\n    ")}
    compressed = min(compressed, 26.0);
    return mix(compressed, distanceKm * 0.000313922461, blend);
  }
`,n=0,a=0;function i(){return a*a*(3-2*a)}e.s(["EARTH_RADIUS",0,2,"EARTH_RADIUS_KM",0,6371,"GEO_ALT_KM",0,35786,"GPS_ALT_KM",0,20200,"LEO_MAX_ALT_KM",0,2e3,"MOON_RADIUS",0,.5454088840056506,"MOON_RADIUS_KM",0,1737.4,"SCALE_GLSL",0,r,"UNITS_PER_KM",0,3139224611520954e-19,"advanceScale",0,function(e){let t=e/1.6;a=n>a?Math.min(n,a+t):Math.max(n,a-t)},"compressedRadius",0,o,"getScaleBlend",0,i,"sceneRadius",0,function(e,t=i()){let r=o(e);return r+(3139224611520954e-19*e-r)*t},"setTrueScale",0,function(e,t=!1){n=+!!e,t&&(a=n)}])},53700,e=>{"use strict";var t=e.i(71645),o=e.i(53744);let r="skyport_view",n=["earthStyle","trueScale","showCatalog","showSites","showMeteors","qualityPreference"],a={cameraMode:"globe",earthStyle:"real",trueScale:!1,showCatalog:!0,showSites:!0,showMeteors:!0,qualityPreference:"auto",quality:"high",reducedMotion:!1,liveCloudDate:null};function i(){return window.matchMedia("(pointer: coarse)").matches||window.innerWidth<768||navigator.hardwareConcurrency<=4?"low":"high"}let s=function(){let e={};try{e=JSON.parse(localStorage.getItem(r)??"{}")}catch{}let t={...a,...e,cameraMode:a.cameraMode};return{...t,quality:"auto"===t.qualityPreference?i():t.qualityPreference,reducedMotion:window.matchMedia("(prefers-reduced-motion: reduce)").matches}}(),l=new Set,c=e=>"globe"===e||"mission"===e,u=e=>e.trueScale||!c(e.cameraMode);function d(){return s}function h(e){s={...s,...e},e.qualityPreference&&(s.quality="auto"===e.qualityPreference?i():e.qualityPreference),(0,o.setTrueScale)(u(s),s.reducedMotion);try{localStorage.setItem(r,JSON.stringify(Object.fromEntries(n.map(e=>[e,s[e]]))))}catch{}l.forEach(e=>e())}function f(e){return l.add(e),()=>{l.delete(e)}}(0,o.setTrueScale)(u(s),!0),e.s(["CAMERA_MODES",0,["globe","mission","orbit","ride","earth","cupola","sky"],"getView",0,d,"isOverview",0,c,"setLiveCloudDate",0,e=>h({liveCloudDate:e}),"setView",0,h,"useView",0,function(){return(0,t.useSyncExternalStore)(f,d,()=>a)}])},19315,e=>{"use strict";var t=e.i(71645);let o="earth",r=new Set,n=()=>o;function a(e){return r.add(e),()=>{r.delete(e)}}e.s(["getWorld",0,n,"openWorld",0,function(e){e!==o&&(o=e,r.forEach(e=>e()))},"subscribeWorld",0,a,"useWorld",0,()=>(0,t.useSyncExternalStore)(a,n,()=>"earth")])},12823,57532,e=>{"use strict";let t=`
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
`;e.s(["ATMOSPHERE_GLSL",0,t],57532);let o=`
  varying vec3 vWorldPosition;
  varying vec3 vGround; // on the unit sphere, turning with the Earth
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vGround = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`,r=`
  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float valueNoise(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = p - cell;
    f = f * f * (3.0 - 2.0 * f);
    vec2 e = vec2(0.0, 1.0);
    return mix(
      mix(mix(hash(cell), hash(cell + e.yxx), f.x), mix(hash(cell + e.xyx), hash(cell + e.yyx), f.x), f.y),
      mix(mix(hash(cell + e.xxy), hash(cell + e.yxy), f.x), mix(hash(cell + e.xyy), hash(cell + e.yyy), f.x), f.y),
      f.z);
  }

  /** Structure from ~60 km down to ~2 km, about -0.5 to 0.5. Octaves finer than a pixel fade out. */
  float fineDetail(vec3 p, float pixel) {
    float frequency = 110.0;
    float weight = 0.5;
    float sum = 0.0;
    for (int i = 0; i < DETAIL_OCTAVES; i++) {
      float visible = 1.0 - smoothstep(0.12, 0.45, pixel * frequency);
      if (visible > 0.0) sum += weight * visible * (valueNoise(p * frequency) - 0.5);
      frequency *= 2.13;
      weight *= 0.6;
    }
    return sum;
  }
`,n=`
  uniform sampler2D uDay;
  uniform sampler2D uMasks;      // R = city lights, G = water, B = fallback clouds
  uniform sampler2D uLiveClouds;
  uniform float uLiveCloudBlend;
  uniform float uReady;
  uniform vec3 uMoonlight;       // towards the Moon, length = brightness
  uniform vec3 uSunOnGround;     // the Sun's direction in the turning Earth's own axes
  uniform float uNightVision;    // the eye adapts when it is close to the dark side
  varying vec3 vWorldPosition;
  varying vec3 vGround;
  varying vec2 vUv;

  ${t}
  ${r}

  const float CLOUD_SHADOW_REACH = 0.0016; // cloud height / Earth radius
  const vec3 CITY_LIGHT = vec3(1.0, 0.72, 0.38);
  const vec3 MOONLIGHT = vec3(0.055, 0.075, 0.12);

  float cloudsAt(vec2 uv) {
    return mix(texture2D(uMasks, uv).b, texture2D(uLiveClouds, uv).r, uLiveCloudBlend);
  }

  void main() {
    vec3 normal = normalize(vWorldPosition);
    vec3 fromEye = vWorldPosition - cameraPosition;
    float eyeDistance = length(fromEye);
    vec3 dir = fromEye / eyeDistance;
    float sunHeight = dot(normal, uSunDirection);

    vec4 masks = texture2D(uMasks, vUv);
    vec3 ground = texture2D(uDay, vUv).rgb;
    float clouds = cloudsAt(vUv);

    // Close up, the maps run out of pixels; break up their blur with noise
    float pixel = length(fwidth(vGround));
    float closeness = 1.0 - smoothstep(0.0012, 0.006, pixel);
    float grain = 0.0;
    float relief = 0.0;
    if (closeness > 0.0) {
      grain = fineDetail(vGround, pixel) * closeness;
      // Bumps catch the light on their sunward side
      vec3 sunward = uSunOnGround - vGround * dot(uSunOnGround, vGround);
      relief = grain - fineDetail(vGround + sunward * 0.0022, pixel) * closeness;
    }
    float eroded = smoothstep(0.1, 0.72, clouds + 1.5 * grain * smoothstep(0.02, 0.2, clouds));
    clouds = mix(clouds, eroded, closeness);
    ground *= 1.0 + (0.9 * grain + 0.8 * relief) * (1.0 - masks.g);
    vec3 cloudColor = vec3(0.8) * (1.0 + closeness * (0.35 * clouds - 0.35) + 0.5 * grain + 1.5 * relief);

    // Clouds cast their shadow away from the Sun
    float cosLat = max(0.05, length(normal.xz));
    vec3 east = vec3(normal.z, 0.0, -normal.x) / cosLat;
    vec3 north = cross(normal, east);
    vec2 towardsSun = vec2(dot(uSunDirection, east) / cosLat, dot(uSunDirection, north) * 2.0) / (2.0 * PI);
    float shadow = cloudsAt(vUv + towardsSun * CLOUD_SHADOW_REACH / max(0.2, sunHeight));

    // Direct sunlight, reddened by the air it crossed, plus light from the sky
    vec3 sunlight = SUN_POWER * sunTransmittance(vWorldPosition);
    float direct = max(0.0, sunHeight);
    vec3 skylight = vec3(0.10, 0.16, 0.26) * smoothstep(-0.12, 0.35, sunHeight);
    vec3 onGround = sunlight * direct * (1.0 - 0.55 * shadow) + skylight;
    vec3 onClouds = sunlight * smoothstep(-0.03, 1.0, sunHeight) + skylight;

    vec3 radiance = ground / PI * onGround;

    // Sun glint: a wind-roughened sea mirrors the Sun into a broad patch
    float water = masks.g;
    vec3 halfway = normalize(uSunDirection - dir);
    float facing = max(0.0, dot(normal, halfway));
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(-dir, halfway)), 5.0);
    float glint = (0.9 * pow(facing, 90.0) + 3.0 * pow(facing, 700.0)) * max(0.3, 1.0 + 2.5 * grain);
    radiance += sunlight * water * fresnel * glint * smoothstep(0.0, 0.1, sunHeight);

    radiance = mix(radiance, cloudColor / PI * onClouds, clouds);

    // City lights come on as the Sun sets, dimmed by cloud cover
    float night = 1.0 - smoothstep(-0.14, 0.02, sunHeight);
    float streets = mix(1.0, clamp(0.5 + 7.0 * grain, 0.0, 3.0), closeness);
    float cities = pow(max(0.0, masks.r - 0.06), 1.5) * 3.2 * streets * (1.0 - 0.8 * clouds)
      * smoothstep(0.0, 0.06, eyeDistance); // standing among them, the map's glow is all blur
    vec3 albedo = mix(ground, cloudColor, clouds);
    vec3 moonlit = albedo * MOONLIGHT * (max(0.0, dot(normal, uMoonlight)) + 0.06);
    radiance += (CITY_LIGHT * cities + moonlit * uNightVision) * night;

    vec3 transmittance;
    vec3 haze = scatterAlong(cameraPosition, dir, eyeDistance, transmittance);
    gl_FragColor = vec4((radiance * transmittance + haze) * uReady, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,a=`
  uniform float uNightVision;
  varying vec3 vWorldPosition;
  ${t}

  const float AIRGLOW_ALTITUDE = 0.0298; // 95 km
  const float AIRGLOW_WIDTH = 0.0025;    // 8 km
  const vec3 AIRGLOW = vec3(0.028, 0.05, 0.022);

  /** The faint green shell astronauts see along the night horizon. */
  vec3 airglowAlong(vec3 dir) {
    float ahead = -dot(cameraPosition, dir);
    if (ahead < 0.0) return vec3(0.0);
    vec3 closest = cameraPosition + dir * ahead;
    float radius = length(closest);
    float offset = ((radius - EARTH_R) / uThickness - AIRGLOW_ALTITUDE) / AIRGLOW_WIDTH;
    float shell = exp(-offset * offset) + 0.05 * (1.0 - smoothstep(-1.0, 0.5, offset));
    float night = 1.0 - smoothstep(-0.25, 0.0, dot(closest / radius, uSunDirection));
    return AIRGLOW * shell * night;
  }

  void main() {
    vec3 dir = normalize(vWorldPosition - cameraPosition);
    vec3 transmittance;
    vec3 glow = scatterAlong(cameraPosition, dir, 1e9, transmittance);
    glow += airglowAlong(dir) * uNightVision;
    gl_FragColor = vec4(glow, 1.0 - dot(transmittance, vec3(1.0 / 3.0)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;e.s(["ATMOSPHERE_FRAGMENT",0,a,"DETAIL_OCTAVES",0,{high:5,low:3},"GLOBE_VIEW_THICKNESS",0,2.6,"LIMB_EXTRA_STEPS",0,4,"OVERVIEW_EXPOSURE",0,.85,"SCATTER_STEPS",0,{high:10,low:6},"SHELL_HEIGHT",0,.037,"SURFACE_FRAGMENT",0,n,"WORLD_VERTEX",0,o],12823)},65916,e=>{"use strict";var t=e.i(71645),o=e.i(53700);let r={arrival:"first",isWelcoming:!0,choice:null,loaded:{picture:!1,globe:!1,satellites:!1},satelliteCount:null,destination:null},n=function(){if("u"<typeof document)return r;let e=document.documentElement.dataset.arrival??"first";return{...r,arrival:e,isWelcoming:"first"===e}}(),a=-1/0,i=new Set;function s(e){n={...n,...e},i.forEach(e=>e())}let l=()=>n;function c(e){return i.add(e),()=>{i.delete(e)}}let u=e=>e*e*e*(e*(6*e-15)+10);e.s(["LOADING_STEPS",0,["picture","globe","satellites"],"ease",0,u,"getStart",0,l,"getWelcomeShare",0,function(e=performance.now()){if(n.isWelcoming)return 1;let t=(e-a)/2400;return t>=1||(0,o.getView)().reducedMotion?0:1-u(Math.max(0,t))},"isStartPictureUp",0,()=>!n.loaded.globe,"leaveStart",0,function(e){n.isWelcoming&&(a=performance.now(),s({isWelcoming:!1,choice:e}))},"reportLoaded",0,function(e){n.loaded[e]||s({loaded:{...n.loaded,[e]:!0}})},"reportSatellites",0,function(e){s({satelliteCount:e,loaded:{...n.loaded,satellites:!0}})},"setDestination",0,e=>s({destination:e}),"subscribeStart",0,c,"useStart",0,()=>(0,t.useSyncExternalStore)(c,l,()=>r)])},38288,e=>{"use strict";e.s(["START_MAPS",0,{day:"/textures/earth-day-2k.jpg",masks:"/textures/earth-masks-2k.jpg"}])},21080,69959,e=>{"use strict";var t=e.i(53744);let o=Date.UTC(2e3,0,1,12),r=e=>e*Math.PI/180,n=e=>Math.sin(r(e));function a(e,t,o){let[n,a,i]=[r(e),r(t),r(o)],s=Math.cos(a)*Math.cos(n),l=Math.cos(a)*Math.sin(n),c=Math.sin(a);return[s,l*Math.sin(i)+c*Math.cos(i),-(l*Math.cos(i)-c*Math.sin(i))]}function i(e){let t,i=(e.getTime()-o)/864e5,s=i/36525,l=23.439-4e-7*i;return{sun:a((t=357.528+.9856003*i,280.46+.9856474*i+1.915*n(t)+.02*n(2*t)),0,l),moon:a(218.32+481267.881*s+6.29*n(135+477198.87*s)-1.27*n(259.3-413335.36*s)+.66*n(235.7+890534.22*s)+.21*n(269.9+954397.74*s)-.19*n(357.5+35999.05*s)-.11*n(186.5+966404.03*s),5.13*n(93.3+483202.02*s)+.28*n(228.2+960400.89*s)-.28*n(318.3+6003.15*s)-.17*n(217.6-407332.21*s),l),earthTurn:r((280.46062+360.98564737*i)%360)}}e.s(["skyNow",0,i],69959);let s=e=>e*Math.PI/180,l=s(-16.7),c=e=>e/2/Math.tan(s(22.5)),u=s(60),d=s(77),h=null;e.s(["GLOBE_DISTANCE",0,10.44,"GLOBE_FOV",0,45,"GLOBE_PITCH",0,l,"focalLength",0,c,"frameEarth",0,function(e,o,r,n){var a,i;let s,l;if(0===r)return{distance:n,shiftX:0,shiftY:0};let u=(a=o.width)<(i=o.height)||a<=760?{x:.5*a,y:.3*i,radius:Math.min(.44*a,.25*i)}:{x:.7*a,y:.5*i,radius:Math.min(.25*a,.37*i)};return{distance:n*Math.pow((s=u.radius,l=e.height,Math.hypot(t.EARTH_RADIUS,t.EARTH_RADIUS*c(l)/s)/n),r),shiftX:r*(u.x-e.left-e.width/2),shiftY:r*(u.y-e.top-e.height/2)}},"globeArea",0,(e,t)=>({left:0,top:56,width:e,height:t-56-40}),"startYaw",0,function(){let e=new Date;return h??=function(e,t){let o,{sun:r,earthTurn:n}=i(e),a=s(-t/4)+n,l=(o=Math.atan2(-r[2],r[0])-a)-2*Math.PI*Math.round(o/(2*Math.PI));return Math.PI-(a+Math.sign(l)*Math.min(Math.max(Math.abs(l)-u,0),d))}(e,e.getTimezoneOffset())}],21080)},67539,e=>{"use strict";let t={solar:"world",site:"site",landing:"landing"},o="open",r=[o,"sat","view","sim","t",...Object.values(t)];e.s(["FEATURES",0,["ride","tonight"],"FEATURE_PARAM",0,o,"PLACE_PARAMS",0,t,"SHARED_VIEW_PARAMS",0,r])},24647,e=>{"use strict";async function t(e){try{return await e()}catch(e){return console.warn("[SKYPORT] There is no music:",e),null}}let o=e=>t(async()=>{let t=await fetch(e);if(!t.ok)throw Error(`HTTP ${t.status}`);return t.arrayBuffer()});e.s(["fetchMusic",0,o,"loadMusic",0,e=>t(async()=>{let t=await o(e);return t&&new OfflineAudioContext(2,1,48e3).decodeAudioData(t)})])},25330,e=>{"use strict";var t=e.i(24647);let o="skyport_ride_sound",r=null,n=null,a=null,i=null,s=!1;function l(){try{return"off"!==localStorage.getItem(o)}catch{return!0}}function c(){!n&&l()&&(a??=(0,t.loadMusic)("/audio/ride.m4a").then(e=>{n=e,a=null}))}function u(){r&&"running"!==r.state&&!s&&(s=!0,r.resume().catch(()=>{}).finally(()=>{s=!1}))}function d(e){let{audioSession:t}=navigator;t&&(t.type=e)}function h(){if(!i)return;let{source:e,volume:t}=i,o=r.currentTime;t.gain.cancelScheduledValues(o),t.gain.setValueAtTime(t.gain.value,o),t.gain.linearRampToValueAtTime(0,o+.25),e.stop(o+.25),i=null}function f(){if(!i||"running"!==r.state)return null;let e=Math.min(.5,r.outputLatency||0);return i.from+Math.max(0,r.currentTime-i.startedAt-e)}e.s(["allowSound",0,function(){l()&&"u">typeof AudioContext&&(d("playback"),r??=new AudioContext,u(),c())},"followRide",0,function(e,t){if(!t)return h();if(!r||!n)return;if("running"!==r.state)return u();let o=f();if(!(null!==o&&1>Math.abs(o-e))){let t,o,a;h(),e<n.duration-.25&&(t=new AudioBufferSourceNode(r,{buffer:n}),o=new GainNode(r,{gain:0}),t.connect(o).connect(r.destination),a=r.currentTime,o.gain.setValueAtTime(0,a),o.gain.linearRampToValueAtTime(1,a+.25),t.start(a,e),i={source:t,volume:o,startedAt:a,from:e})}},"heardTime",0,f,"prepareMusic",0,c,"rememberSound",0,function(e){try{localStorage.setItem(o,e?"on":"off")}catch{}},"stopSound",0,function(){h(),setTimeout(()=>{i||(r?.suspend(),d("auto"))},250)},"wantsSound",0,l])},67585,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"BailoutToCSR",{enumerable:!0,get:function(){return n}});let r=e.r(32061);function n({reason:e,children:t}){if("u"<typeof window)throw Object.defineProperty(new r.BailoutToCSRError(e),"__NEXT_ERROR_CODE",{value:"E394",enumerable:!1,configurable:!0});return t}},9885,(e,t,o)=>{"use strict";function r(e){return e.split("/").map(e=>encodeURIComponent(e)).join("/")}Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"encodeURIPath",{enumerable:!0,get:function(){return r}})},52157,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"PreloadChunks",{enumerable:!0,get:function(){return l}});let r=e.r(43476),n=e.r(74080),a=e.r(63599),i=e.r(9885),s=e.r(43369);function l({moduleIds:e}){if("u">typeof window)return null;let t=a.workAsyncStorage.getStore();if(void 0===t)return null;let o=[];if(t.reactLoadableManifest&&e){let r=t.reactLoadableManifest;for(let t of e){if(!r[t])continue;let e=r[t].files;o.push(...e)}}if(0===o.length)return null;let c=(0,s.getAssetTokenQuery)();return(0,r.jsx)(r.Fragment,{children:o.map(e=>{let o=`${t.assetPrefix}/_next/${(0,i.encodeURIPath)(e)}${c}`;return e.endsWith(".css")?(0,r.jsx)("link",{precedence:"dynamic",href:o,rel:"stylesheet",as:"style",nonce:t.nonce},e):((0,n.preload)(o,{as:"script",fetchPriority:"low",nonce:t.nonce}),null)})})}},69093,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"default",{enumerable:!0,get:function(){return c}});let r=e.r(43476),n=e.r(71645),a=e.r(67585),i=e.r(52157);function s(e){return{default:e&&"default"in e?e.default:e}}let l={loader:()=>Promise.resolve(s(()=>null)),loading:null,ssr:!0},c=function(e){let t={...l,...e},o=(0,n.lazy)(()=>t.loader().then(s)),c=t.loading;function u(e){let s=c?(0,r.jsx)(c,{isLoading:!0,pastDelay:!0,error:null}):null,l=!t.ssr||!!t.loading,u=l?n.Suspense:n.Fragment,d=t.ssr?(0,r.jsxs)(r.Fragment,{children:["u"<typeof window?(0,r.jsx)(i.PreloadChunks,{moduleIds:t.modules}):null,(0,r.jsx)(o,{...e})]}):(0,r.jsx)(a.BailoutToCSR,{reason:"next/dynamic",children:(0,r.jsx)(o,{...e})});return(0,r.jsx)(u,{...l?{fallback:s}:{},children:d})}return u.displayName="LoadableComponent",u}},70703,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"default",{enumerable:!0,get:function(){return n}});let r=e.r(55682)._(e.r(69093));function n(e,t){let o={};"function"==typeof e&&(o.loader=e);let n={...o,...t};return(0,r.default)({...n,modules:n.loadableGenerated?.modules})}("function"==typeof o.default||"object"==typeof o.default&&null!==o.default)&&void 0===o.default.__esModule&&(Object.defineProperty(o.default,"__esModule",{value:!0}),Object.assign(o.default,o),t.exports=o.default)},31713,e=>{"use strict";var t=e.i(43476),o=e.i(71645),r=e.i(70703),n=o;class a extends n.Component{state={hasFailed:!1};static getDerivedStateFromError(){return{hasFailed:!0}}componentDidCatch(e,t){console.error("[SKYPORT] The site stopped:",e,t.componentStack)}render(){return this.state.hasFailed?(0,t.jsxs)("main",{role:"alert",className:"fixed inset-0 bg-black flex flex-col items-center justify-center gap-5 px-6 text-center",children:[(0,t.jsx)("h1",{className:"text-2xl font-bold text-[#e8eef5]",children:"Skyport had to stop"}),(0,t.jsx)("p",{className:"max-w-[44ch] text-[#c3cedb]",children:"This can happen when the connection drops while the site loads, or when the browser has no 3D graphics (WebGL)."}),(0,t.jsx)("button",{onClick:()=>window.location.reload(),className:"min-h-12 px-6 rounded-xl bg-[#00FF41] text-[#021206] font-bold",children:"Try again"})]}):this.props.children}}function i(e,t){let[r,n]=(0,o.useState)(!e);return(0,o.useEffect)(()=>{if(e)return void n(!1);let o=setTimeout(()=>n(!0),t);return()=>clearTimeout(o)},[e,t]),e||!r}var s=e.i(58249),l=e.i(67539);let c="skyport_visited",u="#start";(function(e,t,o,r,n){let a=e.replace(/^\/|\/$/g,"");return 0>r.indexOf(a)?null:"/?"+n+"="+a+(t?"&"+t.slice(1):"")+o}).toString(),JSON.stringify(l.FEATURES),JSON.stringify(l.FEATURE_PARAM),JSON.stringify(c),(function(e,t,o,r,n){if(t===r)return"first";let a=new URLSearchParams(e);return n.some(e=>a.has(e))?"link":o?"again":"first"}).toString(),JSON.stringify(u),JSON.stringify(l.SHARED_VIEW_PARAMS);var d=e.i(25330),h=e.i(65916),f=e.i(53700),m=e.i(19315),g=e.i(21080);let p=`

vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}

vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}

vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}

`,v=`
#ifndef saturate
// <common> may have defined saturate() already
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif

uniform float toneMappingExposure;

// exposure only
vec3 LinearToneMapping( vec3 color ) {

	return saturate( toneMappingExposure * color );

}

// source: https://www.cs.utah.edu/docs/techreports/2002/pdf/UUCS-02-001.pdf
vec3 ReinhardToneMapping( vec3 color ) {

	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );

}

// source: http://filmicworlds.com/blog/filmic-tonemapping-operators/
vec3 CineonToneMapping( vec3 color ) {

	// filmic operator by Jim Hejl and Richard Burgess-Dawson
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );

}

// source: https://github.com/selfshadow/ltc_code/blob/master/webgl/shaders/ltc/ltc_blit.fs
vec3 RRTAndODTFit( vec3 v ) {

	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;

}

// this implementation of ACES is modified to accommodate a brighter viewing environment.
// the scale factor of 1/0.6 is subjective. see discussion in #19621.

vec3 ACESFilmicToneMapping( vec3 color ) {

	// sRGB => XYZ => D65_2_D60 => AP1 => RRT_SAT
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ), // transposed from source
		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);

	// ODT_SAT => XYZ => D60_2_D65 => sRGB
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ), // transposed from source
		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);

	color *= toneMappingExposure / 0.6;

	color = ACESInputMat * color;

	// Apply RRT and ODT
	color = RRTAndODTFit( color );

	color = ACESOutputMat * color;

	// Clamp to [0, 1]
	return saturate( color );

}

// Matrices for rec 2020 <> rec 709 color space conversion
// matrix provided in row-major order so it has been transposed
// https://www.itu.int/pub/R-REP-BT.2407-2017
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);

const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);

// https://iolite-engine.com/blog_posts/minimal_agx_implementation
// Mean error^2: 3.6705141e-06
vec3 agxDefaultContrastApprox( vec3 x ) {

	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;

	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;

}

// AgX Tone Mapping implementation based on Filament, which in turn is based
// on Blender's implementation using rec 2020 primaries
// https://github.com/google/filament/pull/7236
// Inputs and outputs are encoded as Linear-sRGB.

vec3 AgXToneMapping( vec3 color ) {

	// AgX constants
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);

	// explicit AgXOutsetMatrix generated from Filaments AgXOutsetMatrixInv
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);

	// LOG2_MIN      = -10.0
	// LOG2_MAX      =  +6.5
	// MIDDLE_GRAY   =  0.18
	const float AgxMinEv = - 12.47393;  // log2( pow( 2, LOG2_MIN ) * MIDDLE_GRAY )
	const float AgxMaxEv = 4.026069;    // log2( pow( 2, LOG2_MAX ) * MIDDLE_GRAY )

	color *= toneMappingExposure;

	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;

	color = AgXInsetMatrix * color;

	// Log2 encoding
	color = max( color, 1e-10 ); // avoid 0 or negative numbers for log2
	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );

	color = clamp( color, 0.0, 1.0 );

	// Apply sigmoid
	color = agxDefaultContrastApprox( color );

	// Apply AgX look
	// v = agxLook(v, look);

	color = AgXOutsetMatrix * color;

	// Linearize
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );

	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;

	// Gamut mapping. Simple clamp for now.
	color = clamp( color, 0.0, 1.0 );

	return color;

}

// https://modelviewer.dev/examples/tone-mapping

vec3 NeutralToneMapping( vec3 color ) {

	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;

	color *= toneMappingExposure;

	float x = min( color.r, min( color.g, color.b ) );

	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;

	color -= offset;

	float peak = max( color.r, max( color.g, color.b ) );

	if ( peak < StartCompression ) return color;

	float d = 1. - StartCompression;

	float newPeak = 1. - d * d / ( peak + d - StartCompression );

	color *= newPeak / peak;

	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );

	return mix( color, vec3( newPeak ), g );

}

vec3 CustomToneMapping( vec3 color ) { return color; }
`;var E=e.i(12823),_=e.i(53744),x=e.i(38288),T=e.i(69959);let S=`#version 300 es
  precision highp float;
  #define attribute in
  #define varying out
  uniform mat4 modelMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 projectionMatrix;
  attribute vec3 position;
  attribute vec2 uv;
`;function y(e,t,o){let r=e.createProgram();for(let[n,a]of[[e.VERTEX_SHADER,S+E.WORLD_VERTEX],[e.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  #define varying in
  #define texture2D texture
  #define gl_FragColor fragColor
  ${Object.entries(o).map(([e,t])=>`#define ${e} ${t}`).join("\n")}
  out vec4 fragColor;
  uniform vec3 cameraPosition;
  ${v}
  ${p}
`+t.replace("#include <tonemapping_fragment>","fragColor.rgb = ACESFilmicToneMapping(fragColor.rgb);").replace("#include <colorspace_fragment>","fragColor = sRGBTransferOETF(fragColor);")]]){let t=e.createShader(n);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t)}if(e.bindAttribLocation(r,A,"position"),e.bindAttribLocation(r,w,"uv"),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS)){let t=e.getAttachedShaders(r)?.map(t=>e.getShaderInfoLog(t));throw Error(`Start picture shader: ${t?.join(" ")} ${e.getProgramInfoLog(r)}`)}return r}let A=0,w=1;async function R(e){let t=new Image;return t.crossOrigin="anonymous",t.src=e,await t.decode(),t}function M(e,t,o,r){e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,o,e.RGBA,e.UNSIGNED_BYTE,r),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.REPEAT),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR)}let[b,P]=[.1,100],L=(e,t)=>{let[o,r]=[e*Math.cos(t),e*Math.sin(t)];return[o,0,-r,0,0,e,0,0,r,0,o,0,0,0,0,1]},[I,D,O]=[0,1,2];function C(e,t,o){for(let[r,n]of(e.useProgram(t),Object.entries(o))){let o=e.getUniformLocation(t,r);"number"==typeof n?e.uniform1f(o,n):"textureUnit"in n?e.uniform1i(o,n.textureUnit):3===n.length?e.uniform3fv(o,n):e.uniformMatrix4fv(o,!1,n)}}async function k(e,t,o){let r=Promise.all([R(x.START_MAPS.day),R(x.START_MAPS.masks)]),n=e.getContext("webgl2",{alpha:!1,antialias:!0});if(!n)return r.catch(()=>{}),null;let a=E.SCATTER_STEPS[t],i=y(n,E.SURFACE_FRAGMENT,{SCATTER_STEPS:a,DETAIL_OCTAVES:E.DETAIL_OCTAVES[t]}),s=y(n,E.ATMOSPHERE_FRAGMENT,{SCATTER_STEPS:a+E.LIMB_EXTRA_STEPS}),l=function(e){let t=[],o=[];for(let e=0;e<=64;e++)for(let o=0;o<=128;o++){let[r,n]=[o/128,e/64],[a,i]=[2*r*Math.PI,n*Math.PI];t.push(-Math.cos(a)*Math.sin(i),Math.cos(i),Math.sin(a)*Math.sin(i),r,1-n)}for(let e=0;e<64;e++)for(let t=0;t<128;t++){let r=129*e+t,n=r+128+1;o.push(r+1,r,n+1,r,n,n+1)}e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array(t),e.STATIC_DRAW),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ELEMENT_ARRAY_BUFFER,new Uint16Array(o),e.STATIC_DRAW);let r=5*Float32Array.BYTES_PER_ELEMENT;return e.enableVertexAttribArray(A),e.vertexAttribPointer(A,3,e.FLOAT,!1,r,0),e.enableVertexAttribArray(w),e.vertexAttribPointer(w,2,e.FLOAT,!1,r,3*Float32Array.BYTES_PER_ELEMENT),o.length}(n),c=o?1:E.GLOBE_VIEW_THICKNESS,[u,d]=await r;M(n,I,n.SRGB8_ALPHA8,u),M(n,D,n.RGBA8,d);let h=()=>n.drawElements(n.TRIANGLES,l,n.UNSIGNED_SHORT,0);return{draw(t,o){let r,{sun:a,moon:l,earthTurn:u}=(0,T.skyNow)(o),{position:d,viewMatrix:f}=function({yaw:e,pitch:t,distance:o}){let r=[-Math.cos(t)*Math.cos(e),-Math.sin(t),-Math.cos(t)*Math.sin(e)],n=[-Math.sin(e),0,Math.cos(e)],a=[r[1]*n[2]-r[2]*n[1],r[2]*n[0]-r[0]*n[2],r[0]*n[1]-r[1]*n[0]];return{position:[r[0]*o,r[1]*o,r[2]*o],viewMatrix:[n[0],a[0],r[0],0,n[1],a[1],r[1],0,n[2],a[2],r[2],0,0,0,-o,1]}}(t),m={viewMatrix:f,projectionMatrix:function({width:e,height:t,focal:o,offsetX:r,offsetY:n}){return[2*o/e,0,0,0,0,2*o/t,0,0,-2*r/e,2*n/t,(b+P)/(b-P),-1,0,0,2*b*P/(b-P),0]}(t),cameraPosition:d,uSunDirection:a,uThickness:c,uNightVision:1,toneMappingExposure:E.OVERVIEW_EXPOSURE};(e.width!==t.width||e.height!==t.height)&&(e.width=t.width,e.height=t.height),n.viewport(0,0,t.width,t.height),n.clearColor(0,0,0,1),n.clear(n.COLOR_BUFFER_BIT|n.DEPTH_BUFFER_BIT),n.enable(n.DEPTH_TEST),n.enable(n.CULL_FACE),C(n,i,{...m,modelMatrix:L(_.EARTH_RADIUS,u),uDay:{textureUnit:I},uMasks:{textureUnit:D},uLiveClouds:{textureUnit:O},uLiveCloudBlend:0,uReady:1,uMoonlight:(r=(1-(l[0]*a[0]+l[1]*a[1]+l[2]*a[2]))/2,l.map(e=>e*r**3)),uSunOnGround:(([e,t,o],r)=>[e*Math.cos(r)-o*Math.sin(r),t,e*Math.sin(r)+o*Math.cos(r)])(a,u)}),n.disable(n.BLEND),n.cullFace(n.BACK),h(),C(n,s,{...m,modelMatrix:L(_.EARTH_RADIUS+E.SHELL_HEIGHT*c,0)}),n.enable(n.BLEND),n.blendFunc(n.ONE,n.ONE_MINUS_SRC_ALPHA),n.cullFace(n.FRONT),h()},dispose:()=>n.getExtension("WEBGL_lose_context")?.loseContext()}}function G(){let e={width:window.innerWidth,height:window.innerHeight},t=(0,h.getStart)().isWelcoming?{left:0,top:0,...e}:(0,g.globeArea)(e.width,e.height),{distance:o,shiftX:r,shiftY:n}=(0,g.frameEarth)(t,e,(0,h.getWelcomeShare)(),g.GLOBE_DISTANCE),a=Math.min(window.devicePixelRatio,2);return{yaw:(0,g.startYaw)(),pitch:g.GLOBE_PITCH,distance:o,width:Math.round(e.width*a),height:Math.round(e.height*a),focal:(0,g.focalLength)(t.height)*a,offsetX:(t.left+t.width/2+r-e.width/2)*a,offsetY:(t.top+t.height/2+n-e.height/2)*a}}function N(){let e=(0,o.useRef)(null),[r,n]=(0,o.useState)(!1);if(r)throw Error("This browser has no WebGL 2");return(0,o.useEffect)(()=>{let t=document.createElement("canvas");t.className="start-picture",e.current.append(t);let o=null,r=!1,a=0,i=()=>{cancelAnimationFrame(a),a=requestAnimationFrame(()=>{o?.draw(G(),new Date);let e=(0,h.getWelcomeShare)();e>0&&e<1&&i()})},{quality:s,trueScale:l}=(0,f.getView)();k(t,s,l).then(e=>{r?e?.dispose():e?(o=e,e.draw(G(),new Date),t.dataset.drawn="true"):n(!0)}).catch(e=>console.warn("[SKYPORT] No start picture:",e)).finally(()=>(0,h.reportLoaded)("picture")),window.addEventListener("resize",i);let c=(0,h.subscribeStart)(i);return()=>{r=!0,cancelAnimationFrame(a),window.removeEventListener("resize",i),c(),o?.dispose(),t.remove()}},[]),(0,t.jsx)("div",{ref:e,"aria-hidden":"true",className:"w-full h-full"})}let H="#globe";function F(e){(0,h.getStart)().isWelcoming&&((0,h.leaveStart)(e),(0,s.trackStart)(e),function(){let{pathname:e,search:t,hash:o}=window.location;(o===H||o===u)&&History.prototype.replaceState.call(window.history,window.history.state,"",e+t)}())}let j={picture:"Loading the Earth",globe:"Loading the 3D globe",satellites:"Loading the satellites"};function U(){let[e,r]=(0,o.useState)("");return(0,o.useEffect)(()=>{let e=()=>r(new Date().toISOString().slice(11,19));e();let t=setInterval(e,1e3);return()=>clearInterval(t)},[]),(0,t.jsx)("span",{className:"tabular-nums text-sm text-[#b9c6d3]",children:e&&`${e} UTC`})}function B({start:e}){let o=h.LOADING_STEPS.filter(t=>e.loaded[t]).length,r=o===h.LOADING_STEPS.length;return(0,t.jsxs)(t.Fragment,{children:[(0,t.jsxs)("p",{role:"status",className:"start-status",children:[r&&(0,t.jsx)("span",{"aria-hidden":"true",className:"inline-block w-2 h-2 mr-2 rounded-full bg-[#00FF41] shadow-[0_0_10px_#00FF41]"}),function({loaded:e,satelliteCount:t,isWelcoming:o,arrival:r,destination:n}){if(!o&&"link"===r)return n?`Opening ${n}`:"Opening your link";let a=h.LOADING_STEPS.find(t=>!e[t]);return a?j[a]:`${t?.toLocaleString("en-US")} satellites, live positions`}(e)]}),(0,t.jsx)("div",{"aria-hidden":"true",className:`start-bar start-fade ${r?"opacity-0":""}`,children:(0,t.jsx)("div",{style:{transform:`scaleX(${o/h.LOADING_STEPS.length})`}})})]})}function W(){let e=e=>t=>{t.metaKey||t.ctrlKey||t.shiftKey||(t.preventDefault(),"ride"===e&&(0,d.allowSound)(),F(e))};return(0,t.jsxs)("div",{className:"start-words",children:[(0,t.jsx)("h1",{children:"Every satellite above you, live."}),(0,t.jsx)("p",{className:"start-lead",children:"Thousands of active satellites around the real Earth, with day and night as they are this minute. Then fly on to the Moon, Mars and beyond."}),(0,t.jsxs)("div",{className:"start-buttons",children:[(0,t.jsx)("a",{href:"?open=ride",onClick:e("ride"),className:"start-main bg-[#00FF41] text-[#021206] hover:bg-[#5cff85]",children:"Take me to space"}),(0,t.jsx)("a",{href:"?view=sky",onClick:e("sky"),className:"border border-white/30 bg-[#03050a]/40 text-[#e8eef5] hover:bg-white/10",children:"What’s above me?"}),(0,t.jsx)("a",{href:H,onClick:e("globe"),className:"border border-white/30 bg-[#03050a]/40 text-[#e8eef5] hover:bg-white/10",children:"Explore Earth"})]}),(0,t.jsx)("p",{className:"start-free",children:"Free. No sign-up."})]})}function X(){let e=(0,h.useStart)(),r="earth"===(0,m.useWorld)(),{earthStyle:n}=(0,f.useView)(),{isWelcoming:a,loaded:s}=e,l=!s.globe&&r,u=i(a,600),d=i(l,600);return(0,o.useEffect)(()=>{window.location.hash===H&&F("globe")},[]),(0,o.useEffect)(()=>{a||"link"===e.arrival||function(){try{localStorage.setItem(c,"1")}catch{}}()},[a,e.arrival]),(0,o.useEffect)(()=>{if(!a)return;let e=e=>{"Escape"===e.key&&F("globe")};return window.addEventListener("keydown",e),()=>window.removeEventListener("keydown",e)},[a]),(0,t.jsxs)(t.Fragment,{children:[d&&(0,t.jsx)("div",{className:`start-page fixed inset-0 z-[60] bg-black start-fade ${l?"":"opacity-0 pointer-events-none"}`,onPointerDown:()=>F("globe"),children:"real"===n&&(0,t.jsx)(N,{})}),(u||d)&&(0,t.jsxs)("div",{className:`start-page fixed inset-0 z-[61] pointer-events-none start-fade ${a||l?"":"opacity-0"}`,children:[u&&(0,t.jsx)("div",{inert:!a,className:`start-welcome start-fade ${a?"":"opacity-0"}`,children:(0,t.jsx)(W,{})}),(0,t.jsxs)("header",{className:"start-header",children:[(0,t.jsxs)("span",{className:"text-xl font-extrabold tracking-[0.06em]",children:[(0,t.jsx)("span",{className:"text-[#00FF41]",children:"SKY"}),(0,t.jsx)("span",{className:"text-[#00D4FF]",children:"PORT"})]}),(0,t.jsx)(U,{})]}),(0,t.jsx)(B,{start:e})]})]})}let Y=(0,r.default)(()=>e.A(21751).then(e=>e.SkyportApp),{loadableGenerated:{modules:[4020]},ssr:!1});e.s(["default",0,function(){return(0,o.useEffect)(()=>{e.A(29753).catch(()=>{})},[]),(0,t.jsxs)(a,{children:[(0,t.jsx)(Y,{}),(0,t.jsx)(X,{})]})}],31713)}]);