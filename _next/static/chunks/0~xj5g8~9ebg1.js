(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,12823,57532,e=>{"use strict";let t=`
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
`,n=`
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
`,r=`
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
  ${n}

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
`;e.s(["ATMOSPHERE_FRAGMENT",0,a,"DETAIL_OCTAVES",0,{high:5,low:3},"GLOBE_VIEW_THICKNESS",0,2.6,"LIMB_EXTRA_STEPS",0,4,"OVERVIEW_EXPOSURE",0,.85,"SCATTER_STEPS",0,{high:10,low:6},"SHELL_HEIGHT",0,.037,"SURFACE_FRAGMENT",0,r,"WORLD_VERTEX",0,o],12823)},65916,e=>{"use strict";var t=e.i(71645),o=e.i(53700);let n={arrival:"first",isWelcoming:!0,choice:null,loaded:{picture:!1,globe:!1,satellites:!1},satelliteCount:null,destination:null},r=function(){if("u"<typeof document)return n;let e=document.documentElement.dataset.arrival??"first";return{...n,arrival:e,isWelcoming:"first"===e}}(),a=-1/0,i=new Set;function s(e){r={...r,...e},i.forEach(e=>e())}let l=()=>r;function c(e){return i.add(e),()=>{i.delete(e)}}let u=e=>e*e*e*(e*(6*e-15)+10);e.s(["LOADING_STEPS",0,["picture","globe","satellites"],"ease",0,u,"getStart",0,l,"getWelcomeShare",0,function(e=performance.now()){if(r.isWelcoming)return 1;let t=(e-a)/2400;return t>=1||(0,o.getView)().reducedMotion?0:1-u(Math.max(0,t))},"isStartPictureUp",0,()=>!r.loaded.globe,"leaveStart",0,function(e){r.isWelcoming&&(a=performance.now(),s({isWelcoming:!1,choice:e}))},"reportLoaded",0,function(e){r.loaded[e]||s({loaded:{...r.loaded,[e]:!0}})},"reportSatellites",0,function(e){s({satelliteCount:e,loaded:{...r.loaded,satellites:!0}})},"setDestination",0,e=>s({destination:e}),"subscribeStart",0,c,"useStart",0,()=>(0,t.useSyncExternalStore)(c,l,()=>n)])},38288,e=>{"use strict";e.s(["START_MAPS",0,{day:"/textures/earth-day-2k.jpg",masks:"/textures/earth-masks-2k.jpg"}])},21080,69959,e=>{"use strict";var t=e.i(97335),o=e.i(53744);let n=Date.UTC(2e3,0,1,12),r=e=>e*Math.PI/180,a=e=>Math.sin(r(e));function i(e,t,o){let[n,a,i]=[r(e),r(t),r(o)],s=Math.cos(a)*Math.cos(n),l=Math.cos(a)*Math.sin(n),c=Math.sin(a);return[s,l*Math.sin(i)+c*Math.cos(i),-(l*Math.cos(i)-c*Math.sin(i))]}function s(e){let t,o=(e.getTime()-n)/864e5,s=o/36525,l=23.439-4e-7*o;return{sun:i((t=357.528+.9856003*o,280.46+.9856474*o+1.915*a(t)+.02*a(2*t)),0,l),moon:i(218.32+481267.881*s+6.29*a(135+477198.87*s)-1.27*a(259.3-413335.36*s)+.66*a(235.7+890534.22*s)+.21*a(269.9+954397.74*s)-.19*a(357.5+35999.05*s)-.11*a(186.5+966404.03*s),5.13*a(93.3+483202.02*s)+.28*a(228.2+960400.89*s)-.28*a(318.3+6003.15*s)-.17*a(217.6-407332.21*s),l),earthTurn:r((280.46062+360.98564737*o)%360)}}e.s(["skyNow",0,s],69959);let l=e=>e*Math.PI/180,c=l(-16.7),u={top:56,right:0,bottom:118,left:0},d=e=>e/2/Math.tan(l(22.5)),h=(e,t)=>Math.hypot(o.EARTH_RADIUS,o.EARTH_RADIUS*d(t)/e),f=l(60),m=l(77),g=null;e.s(["GLOBE_DISTANCE",0,10.44,"GLOBE_FOV",0,45,"GLOBE_PITCH",0,c,"focalLength",0,d,"frameEarth",0,function(e,t,o,n){var r,a;if(0===o)return{distance:n,shiftX:0,shiftY:0};let i=(r=t.width)<(a=t.height)||r<=760?{x:.5*r,y:.3*a,radius:Math.min(.44*r,.25*a)}:{x:.7*r,y:.5*a,radius:Math.min(.25*r,.37*a)};return{distance:n*Math.pow(h(i.radius,e.height)/n,o),shiftX:o*(i.x-e.left-e.width/2),shiftY:o*(i.y-e.top-e.height/2)}},"globeArea",0,(e,t)=>({left:0,top:56,width:e,height:t-56-40}),"phoneGlobeArea",0,(e,o)=>(0,t.areaWithin)({width:e,height:o},u),"phoneGlobeDistance",0,({width:e,height:t})=>h(.44*Math.min(e,t),t),"startYaw",0,function(){let e=new Date;return g??=function(e,t){let o,{sun:n,earthTurn:r}=s(e),a=l(-t/4)+r,i=(o=Math.atan2(-n[2],n[0])-a)-2*Math.PI*Math.round(o/(2*Math.PI));return Math.PI-(a+Math.sign(i)*Math.min(Math.max(Math.abs(i)-f,0),m))}(e,e.getTimezoneOffset())}],21080)},58249,e=>{"use strict";function t(e,t){"function"==typeof window.gtag&&window.gtag("event",e,t)}e.s(["trackAboveMe",0,function(){t("above_me_click",{event_category:"my_sky"})},"trackAudioPlay",0,function(e,o){t("audio_play",{event_category:"audio",satellite_name:e,frequency:o||"unknown"})},"trackAudioStop",0,function(e){t("audio_stop",{event_category:"audio",satellite_name:e})},"trackCity",0,function(e,o){t("city_page",{event_category:"city",step:e,city:o})},"trackCreation",0,function(e,o,n){t("creation",{event_category:"share",kind:e,medium:o,outcome:n})},"trackDataFeedConnect",0,function(e,o,n){t("data_feed_connect",{event_category:"data_feed",satellite_name:e,feed_type:o,feed_label:n})},"trackFilterPanelToggle",0,function(e){t("filter_panel_toggle",{event_category:"filter",panel_open:e})},"trackFilterToggle",0,function(e,o){t("filter_toggle",{event_category:"filter",filter_category:e,filter_enabled:o})},"trackMoonClick",0,function(){t("moon_click",{event_category:"celestial"})},"trackOrbitZoneClick",0,function(e){t("orbit_zone_click",{event_category:"orbit_zone",zone_name:e})},"trackPassAlerts",0,function(e){t("pass_alerts",{event_category:"my_sky",alerts_enabled:e})},"trackPoint",0,function(e){t("point",{event_category:"point",step:e})},"trackRide",0,function(e){t("ride",{event_category:"ride",step:e})},"trackSatelliteClick",0,function(e,o,n,r){t("satellite_click",{event_category:"satellite",satellite_name:e,satellite_category:o,orbit_type:n,registry_id:r||"generic"})},"trackSearch",0,function(e){t("search",{event_category:"search",search_term:e})},"trackShare",0,function(e){t("share",{event_category:"share",item_name:e})},"trackSharedLinkOpen",0,function(e){t("shared_link_open",{event_category:"share",item_name:e})},"trackStarship",0,function(e){t("starship",{event_category:"starship",step:e})},"trackStart",0,function(e){t("start_choice",{event_category:"start",choice:e})},"trackVideoStream",0,function(e,o){t("video_stream",{event_category:"video",satellite_name:e,video_action:o})},"trackVr",0,function(e,o){t("vr",{event_category:"starship",step:e,mode:o})}])},19315,e=>{"use strict";var t=e.i(71645);let o="earth",n=new Set,r=()=>o;function a(e){return n.add(e),()=>{n.delete(e)}}e.s(["getWorld",0,r,"openWorld",0,function(e){e!==o&&(o=e,n.forEach(e=>e()))},"subscribeWorld",0,a,"useWorld",0,()=>(0,t.useSyncExternalStore)(a,r,()=>"earth")])},53700,53744,e=>{"use strict";var t=e.i(71645);let o=[[0,2],[160,2.3],[2e3,3.5],[35786,4.5],[378029,20]];function n(e){let t=e-6371,n=1;for(;n<o.length-1&&t>o[n][0];)n++;let[r,a]=o[n-1],[i,s]=o[n];return Math.min(26,a+(t-r)/(i-r)*(s-a))}let r=`
  float sceneRadius(float distanceKm, float blend) {
    float altitude = distanceKm - 6371.0;
    float compressed = ${o[0][1].toFixed(4)};
    ${o.slice(1).map(([e,t],n)=>{let[r,a]=o[n],i=n===o.length-2,s=`(altitude - ${r.toFixed(1)}) / ${(e-r).toFixed(1)}`,l=i?`max(${s}, 0.0)`:`clamp(${s}, 0.0, 1.0)`;return`compressed += ${(t-a).toFixed(4)} * ${l};`}).join("\n    ")}
    compressed = min(compressed, 26.0);
    return mix(compressed, distanceKm * 0.000313922461, blend);
  }
`,a=0,i=0;function s(e,t=!1){a=+!!e,t&&(i=a)}function l(){return i*i*(3-2*i)}e.s(["EARTH_RADIUS",0,2,"EARTH_RADIUS_KM",0,6371,"GEO_ALT_KM",0,35786,"GPS_ALT_KM",0,20200,"LEO_MAX_ALT_KM",0,2e3,"MOON_RADIUS",0,.5454088840056506,"MOON_RADIUS_KM",0,1737.4,"SCALE_GLSL",0,r,"UNITS_PER_KM",0,3139224611520954e-19,"advanceScale",0,function(e){let t=e/1.6;i=a>i?Math.min(a,i+t):Math.max(a,i-t)},"compressedRadius",0,n,"getScaleBlend",0,l,"sceneRadius",0,function(e,t=l()){let o=n(e);return o+(3139224611520954e-19*e-o)*t},"setTrueScale",0,s],53744);let c="skyport_view",u=["earthStyle","trueScale","showCatalog","showSites","showMeteors","qualityPreference"],d={cameraMode:"globe",earthStyle:"real",trueScale:!1,showCatalog:!0,showSites:!0,showMeteors:!0,qualityPreference:"auto",quality:"high",reducedMotion:!1,liveCloudDate:null};function h(){return window.matchMedia("(pointer: coarse)").matches||window.innerWidth<768||navigator.hardwareConcurrency<=4?"low":"high"}let f=function(){let e={};try{e=JSON.parse(localStorage.getItem(c)??"{}")}catch{}let t={...d,...e,cameraMode:d.cameraMode};return{...t,quality:"auto"===t.qualityPreference?h():t.qualityPreference,reducedMotion:window.matchMedia("(prefers-reduced-motion: reduce)").matches}}(),m=new Set,g=e=>"globe"===e||"mission"===e,p=e=>e.trueScale||!g(e.cameraMode);function v(){return f}function E(e){f={...f,...e},e.qualityPreference&&(f.quality="auto"===e.qualityPreference?h():e.qualityPreference),s(p(f),f.reducedMotion);try{localStorage.setItem(c,JSON.stringify(Object.fromEntries(u.map(e=>[e,f[e]]))))}catch{}m.forEach(e=>e())}function x(e){return m.add(e),()=>{m.delete(e)}}s(p(f),!0),e.s(["CAMERA_MODES",0,["globe","mission","orbit","ride","earth","cupola","sky"],"getView",0,v,"isOverview",0,g,"setLiveCloudDate",0,e=>E({liveCloudDate:e}),"setView",0,E,"useView",0,function(){return(0,t.useSyncExternalStore)(x,v,()=>d)}],53700)},97335,e=>{"use strict";let t={top:0,right:0,bottom:0,left:0},o=new Map,n=t,r=t,a=(e,t,o)=>{let n=Math.min(1,Math.max(0,o-120)/Math.max(1,e+t));return[e*n,t*n]};function i({width:e,height:t},o){let[n,r]=a(o.left,o.right,e),[s,l]=a(o.top,o.bottom,t);return{left:n,top:s,width:e-n-r,height:t-s-l}}e.s(["advanceRoom",0,function(e=1/0){let t=1-Math.exp(-11*e),o={...n};for(let e of Object.keys(o)){let a=(n[e]-r[e])*t;o[e]=.3>Math.abs(n[e]-r[e])?n[e]:r[e]+a}r=o},"aimAtRoom",0,function(e,t,o,n=0,r=0){if(o.width===t.width&&o.height===t.height&&!n&&!r){if(!e.view?.enabled)return;e.aspect=t.width/t.height,e.clearViewOffset();return}e.setViewOffset(o.width,o.height,-o.left-n,-o.top-r,t.width,t.height)},"areaWithin",0,i,"cover",0,function(e,r){r?o.set(e,r):o.delete(e),n=function(e){let o={...t};for(let t of e)for(let e of Object.keys(o))o[e]=Math.max(o[e],t[e]??0);return o}(o.values())},"isCovered",0,()=>o.size>0,"nextRoomIn",0,e=>i(e,n),"roomIn",0,e=>i(e,r)])},57190,e=>{"use strict";var t=e.i(71645);let o=null,n=()=>o??=window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-height: 500px) and (max-width: 1000px)"),r=()=>n().matches;function a(e){return n().addEventListener("change",e),()=>n().removeEventListener("change",e)}e.s(["isPhone",0,r,"usePhone",0,()=>(0,t.useSyncExternalStore)(a,r,()=>!1)])},24647,e=>{"use strict";async function t(e){try{return await e()}catch(e){return console.warn("[SKYPORT] There is no music:",e),null}}let o=e=>t(async()=>{let t=await fetch(e);if(!t.ok)throw Error(`HTTP ${t.status}`);return t.arrayBuffer()});e.s(["fetchMusic",0,o,"loadMusic",0,e=>t(async()=>{let t=await o(e);return t&&new OfflineAudioContext(2,1,48e3).decodeAudioData(t)})])},15100,e=>{"use strict";let t="skyport_ride_sound";e.s(["announceSound",0,function(e){let{audioSession:t}=navigator;t&&(t.type=e)},"rememberSound",0,function(e){try{localStorage.setItem(t,e?"on":"off")}catch{}},"wantsSound",0,function(){try{return"off"!==localStorage.getItem(t)}catch{return!0}}])},25777,e=>{"use strict";var t=e.i(24647),o=e.i(15100);let n=null,r=null,a=null,i=null,s=!1;function l(){!r&&(0,o.wantsSound)()&&(a??=(0,t.loadMusic)("/audio/ride.m4a").then(e=>{r=e,a=null}))}function c(){n&&"running"!==n.state&&!s&&(s=!0,n.resume().catch(()=>{}).finally(()=>{s=!1}))}function u(){if(!i)return;let{source:e,volume:t}=i,o=n.currentTime;t.gain.cancelScheduledValues(o),t.gain.setValueAtTime(t.gain.value,o),t.gain.linearRampToValueAtTime(0,o+.25),e.stop(o+.25),i=null}function d(){if(!i||"running"!==n.state)return null;let e=Math.min(.5,n.outputLatency||0);return i.from+Math.max(0,n.currentTime-i.startedAt-e)}e.s(["allowSound",0,function(){(0,o.wantsSound)()&&"u">typeof AudioContext&&((0,o.announceSound)("playback"),n??=new AudioContext,c(),l())},"followRide",0,function(e,t){if(!t)return u();if(!n||!r)return;if("running"!==n.state)return c();let o=d();if(!(null!==o&&1>Math.abs(o-e))){let t,o,a;u(),e<r.duration-.25&&(t=new AudioBufferSourceNode(n,{buffer:r}),o=new GainNode(n,{gain:0}),t.connect(o).connect(n.destination),a=n.currentTime,o.gain.setValueAtTime(0,a),o.gain.linearRampToValueAtTime(1,a+.25),t.start(a,e),i={source:t,volume:o,startedAt:a,from:e})}},"heardTime",0,d,"prepareMusic",0,l,"stopSound",0,function(){u(),setTimeout(()=>{i||(n?.suspend(),(0,o.announceSound)("auto"))},250)}])},83655,67539,e=>{"use strict";var t=e.i(71645);e.s(["useLingering",0,function(e,o){let[n,r]=(0,t.useState)(!e);return(0,t.useEffect)(()=>{if(e)return void r(!1);let t=setTimeout(()=>r(!0),o);return()=>clearTimeout(t)},[e,o]),e||!n}],83655);let o={solar:"world",site:"site",landing:"landing"},n="open",r=[n,"sat","view","sim","t",...Object.values(o)];e.s(["FEATURES",0,["ride","tonight","starship","point"],"FEATURE_PARAM",0,n,"PLACE_PARAMS",0,o,"SHARED_VIEW_PARAMS",0,r],67539)},67585,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"BailoutToCSR",{enumerable:!0,get:function(){return r}});let n=e.r(32061);function r({reason:e,children:t}){if("u"<typeof window)throw Object.defineProperty(new n.BailoutToCSRError(e),"__NEXT_ERROR_CODE",{value:"E394",enumerable:!1,configurable:!0});return t}},9885,(e,t,o)=>{"use strict";function n(e){return e.split("/").map(e=>encodeURIComponent(e)).join("/")}Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"encodeURIPath",{enumerable:!0,get:function(){return n}})},52157,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"PreloadChunks",{enumerable:!0,get:function(){return l}});let n=e.r(43476),r=e.r(74080),a=e.r(63599),i=e.r(9885),s=e.r(43369);function l({moduleIds:e}){if("u">typeof window)return null;let t=a.workAsyncStorage.getStore();if(void 0===t)return null;let o=[];if(t.reactLoadableManifest&&e){let n=t.reactLoadableManifest;for(let t of e){if(!n[t])continue;let e=n[t].files;o.push(...e)}}if(0===o.length)return null;let c=(0,s.getAssetTokenQuery)();return(0,n.jsx)(n.Fragment,{children:o.map(e=>{let o=`${t.assetPrefix}/_next/${(0,i.encodeURIPath)(e)}${c}`;return e.endsWith(".css")?(0,n.jsx)("link",{precedence:"dynamic",href:o,rel:"stylesheet",as:"style",nonce:t.nonce},e):((0,r.preload)(o,{as:"script",fetchPriority:"low",nonce:t.nonce}),null)})})}},69093,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"default",{enumerable:!0,get:function(){return c}});let n=e.r(43476),r=e.r(71645),a=e.r(67585),i=e.r(52157);function s(e){return{default:e&&"default"in e?e.default:e}}let l={loader:()=>Promise.resolve(s(()=>null)),loading:null,ssr:!0},c=function(e){let t={...l,...e},o=(0,r.lazy)(()=>t.loader().then(s)),c=t.loading;function u(e){let s=c?(0,n.jsx)(c,{isLoading:!0,pastDelay:!0,error:null}):null,l=!t.ssr||!!t.loading,u=l?r.Suspense:r.Fragment,d=t.ssr?(0,n.jsxs)(n.Fragment,{children:["u"<typeof window?(0,n.jsx)(i.PreloadChunks,{moduleIds:t.modules}):null,(0,n.jsx)(o,{...e})]}):(0,n.jsx)(a.BailoutToCSR,{reason:"next/dynamic",children:(0,n.jsx)(o,{...e})});return(0,n.jsx)(u,{...l?{fallback:s}:{},children:d})}return u.displayName="LoadableComponent",u}},70703,(e,t,o)=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),Object.defineProperty(o,"default",{enumerable:!0,get:function(){return r}});let n=e.r(55682)._(e.r(69093));function r(e,t){let o={};"function"==typeof e&&(o.loader=e);let r={...o,...t};return(0,n.default)({...r,modules:r.loadableGenerated?.modules})}("function"==typeof o.default||"object"==typeof o.default&&null!==o.default)&&void 0===o.default.__esModule&&(Object.defineProperty(o.default,"__esModule",{value:!0}),Object.assign(o.default,o),t.exports=o.default)},96819,e=>{"use strict";var t=e.i(43476),o=e.i(71645),n=e.i(70703),r=o;class a extends r.Component{state={hasFailed:!1};static getDerivedStateFromError(){return{hasFailed:!0}}componentDidCatch(e,t){console.error("[SKYPORT] The site stopped:",e,t.componentStack)}render(){return this.state.hasFailed?(0,t.jsxs)("main",{role:"alert",className:"fixed inset-0 bg-black flex flex-col items-center justify-center gap-5 px-6 text-center",children:[(0,t.jsx)("h1",{className:"text-2xl font-bold text-[#e8eef5]",children:"Skyport had to stop"}),(0,t.jsx)("p",{className:"max-w-[44ch] text-[#c3cedb]",children:"This can happen when the connection drops while the site loads, or when the browser has no 3D graphics (WebGL)."}),(0,t.jsx)("button",{onClick:()=>window.location.reload(),className:"min-h-12 px-6 rounded-xl bg-[#00FF41] text-[#021206] font-bold",children:"Try again"})]}):this.props.children}}var i=e.i(83655),s=e.i(58249),l=e.i(67539);let c="skyport_visited",u="#start";(function(e,t,o,n,r){let a=e.replace(/^\/|\/$/g,"");return 0>n.indexOf(a)?null:"/?"+r+"="+a+(t?"&"+t.slice(1):"")+o}).toString(),JSON.stringify(l.FEATURES),JSON.stringify(l.FEATURE_PARAM),JSON.stringify(c),(function(e,t,o,n,r){if(t===n)return"first";let a=new URLSearchParams(e);return r.some(e=>a.has(e))?"link":o?"again":"first"}).toString(),JSON.stringify(u),JSON.stringify(l.SHARED_VIEW_PARAMS);var d=e.i(25777),h=e.i(65916),f=e.i(53700),m=e.i(19315),g=e.i(57190),p=e.i(97335),v=e.i(21080);let E=`

vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}

vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}

vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}

`,x=`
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
`;var _=e.i(12823),T=e.i(53744),y=e.i(38288),S=e.i(69959);let A=`#version 300 es
  precision highp float;
  #define attribute in
  #define varying out
  uniform mat4 modelMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 projectionMatrix;
  attribute vec3 position;
  attribute vec2 uv;
`;function w(e,t,o){let n=e.createProgram();for(let[r,a]of[[e.VERTEX_SHADER,A+_.WORLD_VERTEX],[e.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  #define varying in
  #define texture2D texture
  #define gl_FragColor fragColor
  ${Object.entries(o).map(([e,t])=>`#define ${e} ${t}`).join("\n")}
  out vec4 fragColor;
  uniform vec3 cameraPosition;
  ${x}
  ${E}
`+t.replace("#include <tonemapping_fragment>","fragColor.rgb = ACESFilmicToneMapping(fragColor.rgb);").replace("#include <colorspace_fragment>","fragColor = sRGBTransferOETF(fragColor);")]]){let t=e.createShader(r);e.shaderSource(t,a),e.compileShader(t),e.attachShader(n,t)}if(e.bindAttribLocation(n,R,"position"),e.bindAttribLocation(n,M,"uv"),e.linkProgram(n),!e.getProgramParameter(n,e.LINK_STATUS)){let t=e.getAttachedShaders(n)?.map(t=>e.getShaderInfoLog(t));throw Error(`Start picture shader: ${t?.join(" ")} ${e.getProgramInfoLog(n)}`)}return n}let R=0,M=1;async function b(e){let t=new Image;return t.crossOrigin="anonymous",t.src=e,await t.decode(),t}function P(e,t,o,n){e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,o,e.RGBA,e.UNSIGNED_BYTE,n),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.REPEAT),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR)}let[L,I]=[.1,100],O=(e,t)=>{let[o,n]=[e*Math.cos(t),e*Math.sin(t)];return[o,0,-n,0,0,e,0,0,n,0,o,0,0,0,0,1]},[D,k,C]=[0,1,2];function G(e,t,o){for(let[n,r]of(e.useProgram(t),Object.entries(o))){let o=e.getUniformLocation(t,n);"number"==typeof r?e.uniform1f(o,r):"textureUnit"in r?e.uniform1i(o,r.textureUnit):3===r.length?e.uniform3fv(o,r):e.uniformMatrix4fv(o,!1,r)}}async function N(e,t,o){let n=Promise.all([b(y.START_MAPS.day),b(y.START_MAPS.masks)]),r=e.getContext("webgl2",{alpha:!1,antialias:!0});if(!r)return n.catch(()=>{}),null;let a=_.SCATTER_STEPS[t],i=w(r,_.SURFACE_FRAGMENT,{SCATTER_STEPS:a,DETAIL_OCTAVES:_.DETAIL_OCTAVES[t]}),s=w(r,_.ATMOSPHERE_FRAGMENT,{SCATTER_STEPS:a+_.LIMB_EXTRA_STEPS}),l=function(e){let t=[],o=[];for(let e=0;e<=64;e++)for(let o=0;o<=128;o++){let[n,r]=[o/128,e/64],[a,i]=[2*n*Math.PI,r*Math.PI];t.push(-Math.cos(a)*Math.sin(i),Math.cos(i),Math.sin(a)*Math.sin(i),n,1-r)}for(let e=0;e<64;e++)for(let t=0;t<128;t++){let n=129*e+t,r=n+128+1;o.push(n+1,n,r+1,n,r,r+1)}e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array(t),e.STATIC_DRAW),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ELEMENT_ARRAY_BUFFER,new Uint16Array(o),e.STATIC_DRAW);let n=5*Float32Array.BYTES_PER_ELEMENT;return e.enableVertexAttribArray(R),e.vertexAttribPointer(R,3,e.FLOAT,!1,n,0),e.enableVertexAttribArray(M),e.vertexAttribPointer(M,2,e.FLOAT,!1,n,3*Float32Array.BYTES_PER_ELEMENT),o.length}(r),c=o?1:_.GLOBE_VIEW_THICKNESS,[u,d]=await n;P(r,D,r.SRGB8_ALPHA8,u),P(r,k,r.RGBA8,d);let h=()=>r.drawElements(r.TRIANGLES,l,r.UNSIGNED_SHORT,0);return{draw(t,o){let n,{sun:a,moon:l,earthTurn:u}=(0,S.skyNow)(o),{position:d,viewMatrix:f}=function({yaw:e,pitch:t,distance:o}){let n=[-Math.cos(t)*Math.cos(e),-Math.sin(t),-Math.cos(t)*Math.sin(e)],r=[-Math.sin(e),0,Math.cos(e)],a=[n[1]*r[2]-n[2]*r[1],n[2]*r[0]-n[0]*r[2],n[0]*r[1]-n[1]*r[0]];return{position:[n[0]*o,n[1]*o,n[2]*o],viewMatrix:[r[0],a[0],n[0],0,r[1],a[1],n[1],0,r[2],a[2],n[2],0,0,0,-o,1]}}(t),m={viewMatrix:f,projectionMatrix:function({width:e,height:t,focal:o,offsetX:n,offsetY:r}){return[2*o/e,0,0,0,0,2*o/t,0,0,-2*n/e,2*r/t,(L+I)/(L-I),-1,0,0,2*L*I/(L-I),0]}(t),cameraPosition:d,uSunDirection:a,uThickness:c,uNightVision:1,toneMappingExposure:_.OVERVIEW_EXPOSURE};(e.width!==t.width||e.height!==t.height)&&(e.width=t.width,e.height=t.height),r.viewport(0,0,t.width,t.height),r.clearColor(0,0,0,1),r.clear(r.COLOR_BUFFER_BIT|r.DEPTH_BUFFER_BIT),r.enable(r.DEPTH_TEST),r.enable(r.CULL_FACE),G(r,i,{...m,modelMatrix:O(T.EARTH_RADIUS,u),uDay:{textureUnit:D},uMasks:{textureUnit:k},uLiveClouds:{textureUnit:C},uLiveCloudBlend:0,uReady:1,uMoonlight:(n=(1-(l[0]*a[0]+l[1]*a[1]+l[2]*a[2]))/2,l.map(e=>e*n**3)),uSunOnGround:(([e,t,o],n)=>[e*Math.cos(n)-o*Math.sin(n),t,e*Math.sin(n)+o*Math.cos(n)])(a,u)}),r.disable(r.BLEND),r.cullFace(r.BACK),h(),G(r,s,{...m,modelMatrix:O(T.EARTH_RADIUS+_.SHELL_HEIGHT*c,0)}),r.enable(r.BLEND),r.blendFunc(r.ONE,r.ONE_MINUS_SRC_ALPHA),r.cullFace(r.FRONT),h()},dispose:()=>r.getExtension("WEBGL_lose_context")?.loseContext()}}function H(){let e={width:window.innerWidth,height:window.innerHeight},t=(0,h.getStart)().isWelcoming?{left:0,top:0,...e}:(0,g.isPhone)()?(0,p.isCovered)()?(0,p.nextRoomIn)(e):(0,v.phoneGlobeArea)(e.width,e.height):(0,v.globeArea)(e.width,e.height),o=(0,g.isPhone)()?(0,v.phoneGlobeDistance)(t):v.GLOBE_DISTANCE,{distance:n,shiftX:r,shiftY:a}=(0,v.frameEarth)(t,e,(0,h.getWelcomeShare)(),o),i=Math.min(window.devicePixelRatio,2);return{yaw:(0,v.startYaw)(),pitch:v.GLOBE_PITCH,distance:n,width:Math.round(e.width*i),height:Math.round(e.height*i),focal:(0,v.focalLength)(t.height)*i,offsetX:(t.left+t.width/2+r-e.width/2)*i,offsetY:(t.top+t.height/2+a-e.height/2)*i}}function F(){let e=(0,o.useRef)(null),[n,r]=(0,o.useState)(!1);if(n)throw Error("This browser has no WebGL 2");return(0,o.useEffect)(()=>{let t=document.createElement("canvas");t.className="start-picture",e.current.append(t);let o=null,n=!1,a=0,i=()=>{cancelAnimationFrame(a),a=requestAnimationFrame(()=>{o?.draw(H(),new Date);let e=(0,h.getWelcomeShare)();e>0&&e<1&&i()})},{quality:s,trueScale:l}=(0,f.getView)();N(t,s,l).then(e=>{n?e?.dispose():e?(o=e,e.draw(H(),new Date),t.dataset.drawn="true"):r(!0)}).catch(e=>console.warn("[SKYPORT] No start picture:",e)).finally(()=>(0,h.reportLoaded)("picture")),window.addEventListener("resize",i);let c=(0,h.subscribeStart)(i);return()=>{n=!0,cancelAnimationFrame(a),window.removeEventListener("resize",i),c(),o?.dispose(),t.remove()}},[]),(0,t.jsx)("div",{ref:e,"aria-hidden":"true",className:"w-full h-full"})}let j="#globe";function U(e){(0,h.getStart)().isWelcoming&&((0,h.leaveStart)(e),(0,s.trackStart)(e),function(){let{pathname:e,search:t,hash:o}=window.location;(o===j||o===u)&&History.prototype.replaceState.call(window.history,window.history.state,"",e+t)}())}let B={picture:"Loading the Earth",globe:"Loading the 3D globe",satellites:"Loading the satellites"};function W(){let[e,n]=(0,o.useState)("");return(0,o.useEffect)(()=>{let e=()=>n(new Date().toISOString().slice(11,19));e();let t=setInterval(e,1e3);return()=>clearInterval(t)},[]),(0,t.jsx)("span",{className:"tabular-nums text-sm text-[#b9c6d3]",children:e&&`${e} UTC`})}function V({start:e}){let o=h.LOADING_STEPS.filter(t=>e.loaded[t]).length,n=o===h.LOADING_STEPS.length;return(0,t.jsxs)(t.Fragment,{children:[(0,t.jsxs)("p",{role:"status",className:"start-status",children:[n&&(0,t.jsx)("span",{"aria-hidden":"true",className:"inline-block w-2 h-2 mr-2 rounded-full bg-[#00FF41] shadow-[0_0_10px_#00FF41]"}),function({loaded:e,satelliteCount:t,isWelcoming:o,arrival:n,destination:r}){if(!o&&"link"===n)return r?`Opening ${r}`:"Opening your link";let a=h.LOADING_STEPS.find(t=>!e[t]);return a?B[a]:`${t?.toLocaleString("en-US")} satellites, live positions`}(e)]}),(0,t.jsx)("div",{"aria-hidden":"true",className:`start-bar start-fade ${n?"opacity-0":""}`,children:(0,t.jsx)("div",{style:{transform:`scaleX(${o/h.LOADING_STEPS.length})`}})})]})}function X(){let e=e=>t=>{t.metaKey||t.ctrlKey||t.shiftKey||(t.preventDefault(),"ride"===e&&(0,d.allowSound)(),U(e))};return(0,t.jsxs)("div",{className:"start-words",children:[(0,t.jsx)("h1",{children:"Every satellite above you, live."}),(0,t.jsx)("p",{className:"start-lead",children:"Thousands of active satellites around the real Earth, with day and night as they are this minute. Then fly on to the Moon, Mars and beyond."}),(0,t.jsxs)("div",{className:"start-buttons",children:[(0,t.jsx)("a",{href:"?open=ride",onClick:e("ride"),className:"start-main bg-[#00FF41] text-[#021206] hover:bg-[#5cff85]",children:"Take me to space"}),(0,t.jsx)("a",{href:"?view=sky",onClick:e("sky"),className:"border border-white/30 bg-[#03050a]/40 text-[#e8eef5] hover:bg-white/10",children:"What’s above me?"}),(0,t.jsx)("a",{href:j,onClick:e("globe"),className:"border border-white/30 bg-[#03050a]/40 text-[#e8eef5] hover:bg-white/10",children:"Explore Earth"})]}),(0,t.jsxs)("p",{className:"start-free",children:["Free. No sign-up. ",(0,t.jsx)("a",{href:"/iss",children:"Space station over your city"})]})]})}function Y(){let e=(0,h.useStart)(),n="earth"===(0,m.useWorld)(),{earthStyle:r}=(0,f.useView)(),{isWelcoming:a,loaded:s}=e,l=!s.globe&&n,u=(0,i.useLingering)(a,600),d=(0,i.useLingering)(l,600);return(0,o.useEffect)(()=>{window.location.hash===j&&U("globe")},[]),(0,o.useEffect)(()=>{a||"link"===e.arrival||function(){try{localStorage.setItem(c,"1")}catch{}}()},[a,e.arrival]),(0,o.useEffect)(()=>{if(!a)return;let e=e=>{"Escape"===e.key&&U("globe")};return window.addEventListener("keydown",e),()=>window.removeEventListener("keydown",e)},[a]),(0,t.jsxs)(t.Fragment,{children:[d&&(0,t.jsx)("div",{className:`start-page fixed inset-0 z-[60] bg-black start-fade ${l?"":"opacity-0 pointer-events-none"}`,onPointerDown:()=>U("globe"),children:"real"===r&&(0,t.jsx)(F,{})}),(u||d)&&(0,t.jsxs)("div",{className:`start-page fixed inset-0 z-[61] pointer-events-none start-fade ${a||l?"":"opacity-0"}`,children:[u&&(0,t.jsx)("div",{inert:!a,className:`start-welcome start-fade ${a?"":"opacity-0"}`,children:(0,t.jsx)(X,{})}),(0,t.jsxs)("header",{className:"start-header",children:[(0,t.jsxs)("span",{className:"text-xl font-extrabold tracking-[0.06em]",children:[(0,t.jsx)("span",{className:"text-[#00FF41]",children:"SKY"}),(0,t.jsx)("span",{className:"text-[#00D4FF]",children:"PORT"})]}),(0,t.jsx)(W,{})]}),(0,t.jsx)(V,{start:e})]})]})}let $=(0,n.default)(()=>e.A(21751).then(e=>e.SkyportApp),{loadableGenerated:{modules:[4020]},ssr:!1});e.s(["default",0,function(){return(0,o.useEffect)(()=>{e.A(29753).catch(()=>{})},[]),(0,t.jsxs)(a,{children:[(0,t.jsx)($,{}),(0,t.jsx)(Y,{})]})}],96819)}]);