(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,78623,e=>{"use strict";var t=e.i(71645),a=e.i(96888);function r(e,t){let a=e%(2*Math.PI),r=a+t*Math.sin(a);for(let e=0;e<12;e++){let e=(r-t*Math.sin(r)-a)/(1-t*Math.cos(r));if(r-=e,1e-12>Math.abs(e))break}return r}let i=({from:e,step:t,at:a})=>e+t*(a.length-1);function o(e,t){let a=e.find(({t:e})=>t>=e[0]&&t<=e[e.length-1]);return a?{center:a.center,r:function({t:e,r:t,v:a},r,i){let o=e[r+1]-e[r],s=(i-e[r])/o,[l,n]=[s*s,s*s*s],[u,h,c,d]=[2*n-3*l+1,n-2*l+s,3*l-2*n,n-l],f=86400*o,[m,p]=[3*r,3*r+3];return[0,1,2].map(e=>u*t[m+e]+h*f*a[m+e]+c*t[p+e]+d*f*a[p+e])}(a,function(e,t){let[a,r]=[0,e.length-1];for(;r-a>1;){let i=a+r>>1;e[i]<=t?a=i:r=i}return a}(a.t,t),t)}:null}var s=e.i(84955);async function l(e="https://raw.githubusercontent.com/divyaman777/SkyPortWebApp/spacecraft-paths/paths.json"){if(!e)return null;try{let t=await fetch(e,{signal:AbortSignal.timeout(1e4)});if(!t.ok)throw Error(`HTTP ${t.status}`);let a=await t.json();if(!a?.generatedAt||!a.tracks||!a.orbiters)throw Error("the file is not complete");return a}catch(t){return console.warn(`[SKYPORT] Refreshed spacecraft paths not available from ${e}:`,t),null}}e.i(47167);let n=e=>Math.max(...e.map(({t:e})=>e[e.length-1])),u=(e,t)=>{var a;return[...t,...(a=Math.min(...t.map(({t:e})=>e[0])),e.filter(({t:e})=>e[0]<a).map(({center:e,t,r,v:i})=>{let o=t.findIndex(e=>e>=a),s=-1===o?t.length:o+1;return{center:e,t:t.slice(0,s),r:r.slice(0,3*s),v:i.slice(0,3*s)}}))]},h=Math.PI/180*23.4392911,[c,d]=[Math.cos(h),Math.sin(h)],f=([e,t,a])=>[e,t*c+a*d,a*c-t*d],m=({x:e,y:t,z:a})=>f([149597870.7*e,149597870.7*t,149597870.7*a]),p={mercury:a.Body.Mercury,venus:a.Body.Venus,earth:a.Body.Earth,mars:a.Body.Mars,jupiter:a.Body.Jupiter,saturn:a.Body.Saturn,uranus:a.Body.Uranus,neptune:a.Body.Neptune,pluto:a.Body.Pluto},g=["io","europa","ganymede","callisto"],v={moons:{},tracks:{},orbiters:{}},w=new Set;function y(e){v=e,A.clear(),w.forEach(e=>e())}async function b(e){let t=await fetch(e);if(!t.ok)throw Error(`HTTP ${t.status} for ${e}`);return t.json()}async function x(){let e=l(),[[t,a,r],o]=await Promise.all([Promise.all(["moons","tracks","orbiters"].map(e=>b(`/data/solar/${e}.json`))),Promise.race([e,new Promise(e=>setTimeout(e,2500,null))])]),s={tracks:a.generatedAt,orbiters:r.made},h=(e,t)=>t?{...e,...function(e,t,a){let r={...e.tracks};for(let[i,o]of Object.entries(t.tracks)){let s=e.tracks[i];s&&(t.generatedAt>a.tracks||n(o)>n(s))&&(r[i]=u(s,o))}let o={...e.orbiters};for(let[r,s]of Object.entries(t.orbiters)){let l=e.orbiters[r];l&&(t.generatedAt>a.orbiters||i(s)>i(l))&&(o[r]=s)}return{tracks:r,orbiters:o}}(e,t,s)}:e;y(h({moons:t.orbits,tracks:a.tracks,orbiters:r.orbiters},o)),o||e.then(e=>{e&&y(h(v,e))})}let S=null;function M(){return S??=x().catch(e=>{throw S=null,e})}let k=null,D=Date.UTC(2e3,0,1,12),T=e=>(Date.parse(e)-D)/864e5,R=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],z=[0,0,0];function P(e,t){let i=a.AstroTime.FromTerrestrialTime(t);if("moon"===e)return m(a.GeoMoon(i));if(g.includes(e))return m(a.JupiterMoons(i)[e]);if(e in v.moons)return function(e,t){let{a,e:i,i:o}=e,s=e.node[0]+e.node[1]*t,l=e.peri[0]+e.peri[1]*t,n=e.lon[0]+e.lon[1]*t;for(let[a,r,i]of e.waves)n+=a*Math.sin(r*t+i);let u=r(n-l,i),h=a*(Math.cos(u)-i),c=a*Math.sqrt(1-i*i)*Math.sin(u),[d,f]=[Math.cos(l-s),Math.sin(l-s)],m=h*d-c*f,p=h*f+c*d,[g,v,w,y]=[Math.cos(s),Math.sin(s),Math.cos(o),Math.sin(o)],b=m*g-p*v*w,x=m*v+p*g*w,S=p*y,[M,k]=e.pole,[D,T,R,z]=[Math.sin(k),Math.cos(k),Math.cos(M),Math.sin(M)],P=b*D+S*T;return[P*R-x*z,P*z+x*R,S*D-b*T]}(v.moons[e],t);if(e in v.orbiters)return function(e,t){let a=(t-e.from)/e.step;if(!(a>=0)||a>e.at.length-1)return null;let i=Math.min(e.at.length-2,Math.floor(a)),[o,s]=[e.at[i],e.at[i+1]],[l,n,u,h,c,d]=o.map((e,t)=>e+(s[t]-e)*(a-i)),f=d+e.rate*(t-e.from),m=Math.hypot(n,u),p=Math.atan2(n,u),g=r(f-p,m),v=l*(Math.cos(g)-m),w=l*Math.sqrt(1-m*m)*Math.sin(g),[y,b]=[Math.cos(p),Math.sin(p)],[x,S]=[v*y-w*b,v*b+w*y],M=1/(1+h*h+c*c),k=[(1-h*h+c*c)*M,2*h*c*M,-2*h*M],D=[2*h*c*M,(1+h*h-c*c)*M,2*c*M];return[x*k[0]+S*D[0],x*k[1]+S*D[1],x*k[2]+S*D[2]]}(v.orbiters[e],t);let s=e in v.tracks?o(v.tracks[e],t):null;return s&&s.center===_(e,t)?s.r:null}function E(e,t){if("sun"===e)return z;if(e in p)return m(a.HelioVector(p[e],a.AstroTime.FromTerrestrialTime(t)));let r=_(e,t);if(r){let[a,i]=[F(r,t),P(e,t)];return a&&i&&R(a,i)}if(!(e in v.tracks))return null;let i=o(v.tracks[e],t);if(i){let e=F(i.center,t);return e&&R(e,i.r)}return null}let A=new Map,C=NaN;function F(e,t){t!==C&&(A.clear(),C=t);let a=A.get(e);if(void 0!==a)return a;let r=E(e,t);return C===t&&A.set(e,r),r}function B(e,t){let a=(0,s.getBody)(e)?.inOrbit;return!a||t<T(a.since)||a.until&&t>T(a.until)?null:a}let _=(e,t)=>(0,s.getBody)(e)?.parent??B(e,t)?.world??null,U=1/1440;e.s(["AU_KM",0,149597870.7,"arrival",0,function(e,t){let a=B(e,t);return a&&!P(e,t)?{world:a.world,note:`In orbit around ${(0,s.getBody)(a.world).name}`}:null},"arrivalDay",0,function(e){let t=(0,s.getBody)(e)?.inOrbit;return t?T(t.since):null},"dateOfDays",0,e=>new Date(D+864e5*e),"distanceKm",0,(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2]),"equatorToEcliptic",0,f,"hostOf",0,_,"loadPastTracks",0,function(){return k??=Promise.all([M(),b("/data/solar/past-tracks.json")]).then(([,e])=>y({...v,tracks:{...v.tracks,...e.tracks}})).catch(e=>{throw k=null,e})},"loadSolarData",0,M,"nearbyWorld",0,function(e,t){let a=B(e,t);if(a)return P(e,t)&&a.world;let r=e in v.tracks?o(v.tracks[e],t)?.center:void 0;return r&&"sun"!==r?r:null},"offsetFromHost",0,P,"positionOf",0,F,"recordedSpan",0,function(e){let t=v.tracks[e];return t?[Math.min(...t.map(({t:e})=>e[0])),n(t)]:null},"terrestrialDays",0,e=>a.MakeTime(e).tt,"useSolarData",0,()=>(0,t.useSyncExternalStore)(e=>(w.add(e),()=>{w.delete(e)}),()=>v,()=>v),"velocityOf",0,function(e,t){let a=_(e,t),r=t=>a?P(e,t):E(e,t),[i,o]=[r(t-U),r(t+U)];return i&&o?[0,1,2].map(e=>(o[e]-i[e])/120):null}],78623)},19109,28650,e=>{"use strict";var t=e.i(90072),a=e.i(84955),r=e.i(78623),i=e.i(96888);let o=Math.PI/180,s=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],l=[0,0,1],n=new Map,u=NaN;function h(e,t){t!==u&&(n.clear(),u=t);let a=n.get(e.id);if(a)return a;let h=function(e,t){if(e.id in d)return function(e,t){let{ra:a,dec:r,spin:s}=i.RotationAxis(e,i.AstroTime.FromTerrestrialTime(t));return c(15*a*o,r*o,s%360*o)}(d[e.id],t);let{poleRaDec:a,spinDeg:n}=e.facts;if(!a)return{north:l,prime:[1,0,0]};let[u,h]=n??[0,0],f=c(a[0]*o,a[1]*o,(u+h*t)%360*o);if(e.parent){let{north:a}=f,i=(0,r.offsetFromHost)(e.id,t);if(i){var m;let e,t=(e=Math.hypot(...m=s(a,[-i[0],-i[1],-i[2]])),[m[0]/e,m[1]/e,m[2]/e]);return{north:a,prime:s(t,a)}}}return f}(e,t);return n.set(e.id,h),h}function c(e,t,a){let i=(0,r.equatorToEcliptic)([Math.cos(t)*Math.cos(e),Math.cos(t)*Math.sin(e),Math.sin(t)]),o=(0,r.equatorToEcliptic)([-Math.sin(e),Math.cos(e),0]),l=s(i,o);return{north:i,prime:o.map((e,t)=>e*Math.cos(a)+l[t]*Math.sin(a))}}let d={sun:i.Body.Sun,mercury:i.Body.Mercury,venus:i.Body.Venus,earth:i.Body.Earth,moon:i.Body.Moon,mars:i.Body.Mars,jupiter:i.Body.Jupiter,saturn:i.Body.Saturn,uranus:i.Body.Uranus,neptune:i.Body.Neptune,pluto:i.Body.Pluto};function f(e,{lat:t,lon:a},r){let{north:i,prime:l}=h(e,r),n=s(i,l),[u,c,d,m]=[Math.cos(t*o),Math.sin(t*o),Math.cos(a*o),Math.sin(a*o)];return i.map((e,t)=>e*c+(l[t]*d+n[t]*m)*u)}function m(e,t){let i=(0,a.getBody)(e.parent??""),s=i&&(0,r.positionOf)(i.id,t);if(!s||!e.place)return null;let[l,n,u]=[...f(i,e.place,t)],[h=0,c=h,d=h]=i.facts.radiiKm??[i.facts.radiusKm],m=Math.min(h??0,c??0)*Math.cos(e.place.lat*o)**2+(d??0)*Math.sin(e.place.lat*o)**2;return[s[0]+l*m,s[1]+n*m,s[2]+u*m]}e.s(["axesOf",0,h,"outwardAt",0,f,"surfacePosition",0,m],28650);let p={days:0,eye:[0,0,0],unitsPerKm:1,pixelsPerTangent:1},g=new t.Quaternion().setFromEuler(new t.Euler(-Math.PI/2-t.MathUtils.degToRad(23.4392911),0,0));e.s(["SKY_TURN",0,g,"pixelRadius",0,(e,t)=>p.pixelsPerTangent*e*p.unitsPerKm/t,"shownPosition",0,function(e,t){let i=(0,a.getBody)(e);if(i?.place)return m(i,t);let o=(0,r.arrival)(e,t);return(0,r.positionOf)(o?o.world:e,t)},"solarFrame",0,p,"toScene",0,function(e,t){let{eye:a,unitsPerKm:r}=p;return t.set((e[0]-a[0])*r,(e[2]-a[2])*r,-(e[1]-a[1])*r)},"toSceneAxes",0,(e,t)=>t.set(e[0],e[2],-e[1])],19109)},61839,39875,85328,e=>{"use strict";var t=e.i(43476),a=e.i(71645),r=e.i(71753),i=e.i(90072),o=e.i(84955),s=e.i(78623),l=e.i(28650);let n=null;function u(){return n??=fetch("/textures/solar/rings.bin").then(e=>e.ok?e.arrayBuffer():Promise.reject(Error(`HTTP ${e.status} for the ring data`))).then(e=>{let t=new i.DataTexture(new Uint8Array(e),4096,3,i.RGBAFormat);return t.minFilter=t.magFilter=i.LinearFilter,t.needsUpdate=!0,t}).catch(e=>{throw n=null,e})}let h=`
  const int RING_TAPS = 8;
  float ringPlace(float u, float width, int k) { return clamp(u + width * ((float(k) + 0.5) / float(RING_TAPS) - 0.5), 0.0, 1.0); }
  float ringDepth(sampler2D rings, float u) { return texture2D(rings, vec2(u, 5.0 / 6.0)).r * 5.0; }
  float throughRings(sampler2D rings, float u, float width, float slant) {
    float through = 0.0;
    for (int k = 0; k < RING_TAPS; k++) through += exp(-ringDepth(rings, ringPlace(u, width, k)) / slant);
    return through / float(RING_TAPS);
  }
`;e.s(["RING_FROM_KM",0,72e3,"RING_SHADER",0,h,"RING_TO_KM",0,142e3,"loadRings",0,u],39875);var c=e.i(19109);let d=`
  uniform float uScale;
  varying vec3 vFromCentre; // km
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vFromCentre = mat3(modelMatrix) * position / uScale;
    vToEye = -world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`,f=`
  uniform sampler2D uRings;
  uniform vec3 uSun;
  uniform vec3 uNormal;
  uniform vec2 uRadii; // Saturn's, at the equator and the pole, km
  varying vec3 vFromCentre;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  ${h}

  /** Saturn's own shadow, with the planet squashed into a unit ball. */
  float sunlight() {
    vec3 stretch = vec3(1.0) / uRadii.x;
    float flat_ = uRadii.x / uRadii.y - 1.0;
    vec3 p = vFromCentre * stretch;
    vec3 d = uSun;
    p += uNormal * dot(p, uNormal) * flat_;
    d += uNormal * dot(d, uNormal) * flat_;
    float b = dot(p, d);
    float a = dot(d, d);
    float c = dot(p, p) - 1.0;
    if (b > 0.0) return 1.0;
    float aside = sqrt(max(0.0, dot(p, p) - b * b / a));
    return smoothstep(0.996, 1.004, aside);
  }

  void main() {
    #include <logdepthbuf_fragment>
    float u = (length(vFromCentre) - 72000.0) / 70000.0;
    float width = min(fwidth(u), 0.1);
    if (u <= 0.0 || u >= 1.0) discard;
    float sunHeight = dot(uSun, uNormal);
    float eyeHeight = dot(normalize(vToEye), uNormal);
    bool lit = sunHeight * eyeHeight > 0.0;
    float mu0 = abs(sunHeight);
    float mu = max(abs(eyeHeight), 0.03);
    vec3 color = vec3(0.0);
    float cover = 0.0;
    for (int k = 0; k < RING_TAPS; k++) {
      float place = ringPlace(u, width, k);
      float share = 1.0 - exp(-ringDepth(uRings, place) / mu);
      color += pow(texture2D(uRings, vec2(place, lit ? 1.0 / 6.0 : 0.5)).rgb, vec3(2.2)) * share;
      cover += share;
    }
    color /= max(cover, 1e-4);
    cover /= float(RING_TAPS);
    // Both pictures were taken with the Sun higher above the rings than it often is
    float reference = lit ? 0.612 : 0.29;
    float brightness = min(1.4, (mu0 / (mu0 + mu)) / reference);
    gl_FragColor = vec4(color * 2.1 * brightness * sunlight(), cover);
    if (cover < 0.004) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,[m,p,g]=[new i.Vector3,new i.Vector3,new i.Vector3],v=new i.Vector3(0,1,0);function w(){let[e,,t]=(0,o.getBody)("saturn").facts.radiiKm,a=new i.RingGeometry(72e3,142e3,256,1);return a.rotateX(-Math.PI/2),{geometry:a,material:new i.ShaderMaterial({vertexShader:d,fragmentShader:f,uniforms:{uRings:{value:null},uScale:{value:1},uSun:{value:new i.Vector3},uNormal:{value:new i.Vector3},uRadii:{value:new i.Vector2(e,t)}},side:i.DoubleSide,transparent:!0,depthWrite:!1})}}e.s(["SaturnRings",0,function(){let e=(0,a.useRef)(null),i=(0,o.getBody)("saturn"),{geometry:n,material:h}=(0,a.useMemo)(w,[]);(0,a.useEffect)(()=>()=>{h.dispose(),n.dispose()},[h,n]);let d=(0,a.useRef)(!1);return(0,r.useFrame)(()=>{if(!e.current)return;e.current.visible=!1;let t=(0,s.positionOf)("saturn",c.solarFrame.days);!t||((0,c.toScene)(t,g),2>(0,c.pixelRadius)(142e3,g.length())||(d.current||(d.current=!0,u().then(e=>{h.uniforms.uRings.value=e}).catch(e=>console.warn("[SKYPORT] No ring data:",e))),h.uniforms.uRings.value&&((0,c.toSceneAxes)((0,l.axesOf)(i,c.solarFrame.days).north,m),(0,c.toSceneAxes)(t.map(e=>-e),p).normalize(),h.uniforms.uSun.value.copy(p),h.uniforms.uNormal.value.copy(m),h.uniforms.uScale.value=c.solarFrame.unitsPerKm,e.current.position.copy(g),e.current.quaternion.setFromUnitVectors(v,m),e.current.scale.setScalar(c.solarFrame.unitsPerKm),e.current.visible=!0)))}),(0,t.jsx)("mesh",{ref:e,geometry:n,material:h,frustumCulled:!1,visible:!1,renderOrder:2})},"createRings",0,w],61839);let y=`
  uniform mat3 uTurn;    // body axes -> scene axes
  uniform vec3 uShape;   // half-axes in units of the largest one
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vFromCentre; // in units of the largest half-axis
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vUv = uv;
    vNormal = uTurn * normalize(position / uShape);
    vFromCentre = uTurn * (position * uShape);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vToEye = -world.xyz; // the camera sits at the origin
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`,b=`
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec3 uColor;
  uniform vec3 uSun;          // direction to the Sun
  uniform float uSunAngle;    // angular radius of the Sun, rad
  uniform float uLimb;        // Minnaert exponent: 0.5 flat like our Moon, 1 matte
  uniform vec3 uAir;          // colour and strength of the rim of air
  uniform vec4 uShadows[4]; // centre and radius of what may block the Sun, same units as vFromCentre
  uniform int uShadowCount;
  uniform float uNight;       // light on the night side
  #ifdef EARTH
    uniform sampler2D uMasks; // R city lights, G water, B clouds
  #endif
  #ifdef RINGED
    uniform sampler2D uRings;
    uniform vec3 uRingNormal;
    uniform vec2 uRingSpan;   // inner and outer edge
    ${h}
  #endif
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vFromCentre;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  /** Share of the Sun's disc that stays uncovered. */
  float sunlight(vec3 point) {
    float light = 1.0;
    for (int i = 0; i < 4; i++) {
      if (i >= uShadowCount) break;
      vec3 toBlocker = uShadows[i].xyz - point;
      float along = dot(toBlocker, uSun);
      if (along <= 0.0) continue;
      float aside = length(toBlocker - along * uSun);
      float sunWidth = along * uSunAngle;
      float radius = uShadows[i].w;
      // Between the full shadow and the outer edge of the half shadow
      float open = smoothstep(radius - sunWidth, radius + sunWidth, aside);
      // Too small to cover the Sun: the shadow never gets fully dark
      float covered = min(1.0, (radius * radius) / max(sunWidth * sunWidth, 1e-12));
      light *= mix(1.0 - covered, 1.0, open);
    }
    #ifdef RINGED
      float height = dot(uSun, uRingNormal);
      float t = -dot(point, uRingNormal) / height;
      float u = (length(point + t * uSun) - uRingSpan.x) / (uRingSpan.y - uRingSpan.x);
      float width = min(fwidth(u), 0.1);
      if (t > 0.0 && u > 0.0 && u < 1.0) light *= throughRings(uRings, u, width, max(abs(height), 0.02));
    #endif
    return light;
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 normal = normalize(vNormal);
    vec3 toEye = normalize(vToEye);
    float sunHeight = dot(normal, uSun);
    float eyeHeight = max(dot(normal, toEye), 0.07);
    float airGlow = max(uAir.r, max(uAir.g, uAir.b));

    // Air bends light a little way past the edge of day
    float day = max(0.0, (sunHeight + airGlow * 0.08) / (1.0 + airGlow * 0.08));
    float shade = pow(day, uLimb) * pow(eyeHeight, uLimb - 1.0);
    float light = sunlight(vFromCentre);

    vec3 ground = mix(uColor, texture2D(uMap, vUv).rgb, uHasMap);
    vec3 color = ground * 2.1 * shade * light;

    #ifdef EARTH
      vec3 masks = texture2D(uMasks, vUv).rgb;
      vec3 halfway = normalize(uSun + toEye);
      float glint = pow(max(dot(normal, halfway), 0.0), 160.0) * masks.g * 0.35;
      color = ground * 1.7 * shade * light + vec3(1.0, 0.92, 0.8) * glint * light * step(0.0, sunHeight);
      color = mix(color, vec3(0.86) * shade * light, masks.b * 0.92);
      float night = 1.0 - smoothstep(-0.16, 0.02, sunHeight);
      color += vec3(1.0, 0.72, 0.38) * masks.r * night * 0.8 * (1.0 - masks.b * 0.7);
    #endif

    float rim = pow(1.0 - eyeHeight, 3.0);
    color += uAir * rim * day * light * 0.9;
    color += ground * uNight;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,x=new i.DataTexture(new Uint8Array([255,255,255,255]),1,1);x.needsUpdate=!0;let S={},M={color:[.105,.1,.095]},k={venus:{limb:.9,air:[.25,.24,.2],color:[.4,.389,.371]},earth:{limb:.85,air:[.25,.5,1]},mars:{limb:.7,air:[.16,.12,.09]},jupiter:{limb:.9},saturn:{limb:.85},uranus:{limb:.85,air:[.05,.1,.12]},neptune:{limb:.85,air:[.05,.09,.16]},titan:{limb:.9,air:[.3,.2,.07],color:[.31,.236,.055]},pluto:{air:[.02,.03,.05]}};function D(e){let t=(0,o.radiusKm)(e)??1,[a,r,s]=e.facts.radiiKm??[t,t,t];return new i.Vector3(a,s,r)}let T=new Map,[R,z,P]=[new i.Vector3,new i.Vector3,new i.Vector3],E=new i.Matrix4;e.s(["halfAxesOf",0,D,"lightWorld",0,function(e,t,a,r){let i=(0,s.positionOf)(t.id,a);if(!i)return;let n=(0,l.axesOf)(t,a);(0,c.toSceneAxes)(n.north,R),(0,c.toSceneAxes)(n.prime,z),P.crossVectors(z,R),E.makeBasis(z,R,P),r.setFromRotationMatrix(E);let u=D(t),h=Math.max(u.x,u.y,u.z),{uniforms:d}=e;d.uTurn.value.setFromMatrix4(E),d.uShape.value.copy(u).divideScalar(h),(0,c.toSceneAxes)(i.map(e=>-e),d.uSun.value).normalize(),d.uSunAngle.value=695700/Math.hypot(...i),"saturn"===t.id&&(d.uRingNormal.value.copy(R),d.uRingSpan.value.set(72e3/h,142e3/h)),function(e,t,a,r,i){let l,n=0,u=Math.hypot(...a);for(let h of((l=T.get(t.id))||(l=[...t.parent?[(0,o.getBody)(t.parent)]:[],...(0,o.moonsOf)(t.id)],T.set(t.id,l)),l)){if(4===n)break;let t=(0,s.positionOf)(h.id,i);if(!t)continue;let l=t.map((e,t)=>e-a[t]),d=-(l[0]*a[0]+l[1]*a[1]+l[2]*a[2])/u,f=Math.sqrt(Math.max(0,Math.hypot(...l)**2-d**2)),m=(0,o.radiusKm)(h);d<=0||f>r+m+695700*d/u||((0,c.toSceneAxes)(l,P).divideScalar(r),e.uShadows.value[n++].set(P.x,P.y,P.z,m/r))}e.uShadowCount.value=n}(d,t,i,h,a)},"surfaceOf",0,function(e){var t;let a=k[e.id]??("comet"===e.kind?M:S),r=(t="earth"===e.id?"earth":"saturn"===e.id?"ringed":"plain",new i.ShaderMaterial({vertexShader:y,fragmentShader:b,defines:"earth"===t?{EARTH:""}:"ringed"===t?{RINGED:""}:{},uniforms:{uTurn:{value:new i.Matrix3},uShape:{value:new i.Vector3(1,1,1)},uMap:{value:x},uHasMap:{value:0},uColor:{value:new i.Color(.3,.3,.3)},uSun:{value:new i.Vector3(1,0,0)},uSunAngle:{value:.0046},uLimb:{value:.6},uAir:{value:new i.Color(0,0,0)},uShadows:{value:Array.from({length:4},()=>new i.Vector4)},uShadowCount:{value:0},uNight:{value:.004},..."earth"===t&&{uMasks:{value:x}},..."ringed"===t&&{uRings:{value:x},uRingNormal:{value:new i.Vector3(0,1,0)},uRingSpan:{value:new i.Vector2(1,2)}}}})),{uniforms:o}=r;return o.uLimb.value=a.limb??.6,a.air&&o.uAir.value.setRGB(...a.air),a.color?o.uColor.value.setRGB(...a.color):o.uColor.value.set(e.color).multiplyScalar(.45),r}],85328)},95571,e=>{"use strict";var t=e.i(90072);let a=new Map;e.s(["loadMap",0,function(e,r){let i=e.startsWith("/")?e:`/textures/solar/${e}.webp`,o=a.get(i);return o||((o=new t.TextureLoader().loadAsync(i).then(a=>(a.colorSpace=e.includes("masks")?t.NoColorSpace:t.SRGBColorSpace,a.wrapS=t.RepeatWrapping,a.anisotropy=r,a))).catch(()=>a.delete(i)),a.set(i,o)),o}])},95242,e=>{"use strict";let t=(0,e.i(75254).default)("pause",[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]);e.s(["Pause",0,t],95242)},31343,e=>{"use strict";let t=(0,e.i(75254).default)("play",[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]);e.s(["Play",0,t],31343)},35048,(e,t,a)=>{t.exports=JSON.parse('{"m42":{"aspect":0.9607,"depth":0.6,"relief":0.05,"fade":0.55,"isDouble":false,"basis":"model","why":"The gas glows on the curved wall of a dark cloud, 0.8 light-years behind the brightest of the Trapezium stars. Farther out, its brightness tells how deep it lies.","source":"https://arxiv.org/abs/1906.07779","isShell":false},"horsehead":{"aspect":1.0167,"depth":0.5,"relief":0.07,"fade":0.6,"isDouble":false,"basis":"estimate","why":"The dark pillar stands in front of a curtain of glowing gas. That is certain; how far in front has not been measured.","source":"https://arxiv.org/abs/1501.02256","isShell":false},"rosette":{"aspect":0.8507,"depth":1,"relief":0.06,"fade":0.85,"isDouble":true,"isShell":true,"basis":"model","why":"A thick, round shell around a hollow that its young stars have blown: 23 light-years from the middle to its inside and 62 to its outside. Another model sees a flatter cloud with a hole through it.","source":"https://arxiv.org/abs/1501.00922"},"tarantula":{"aspect":1.0036,"depth":0.6,"relief":0.05,"fade":0.65,"isDouble":false,"isShell":false,"basis":"model","why":"Its middle is a bowl, open towards us and 130 to 200 light-years deep, with the star cluster R136 inside. The outer threads have no measured depth: they are placed by their brightness.","source":"https://arxiv.org/abs/1101.3778"},"carina":{"aspect":1.0736,"depth":0.6,"relief":0.07,"fade":0.65,"isDouble":false,"isShell":false,"basis":"estimate","why":"The brightest gas is about 33 light-years deep and the dark lanes lie in front of it. The rest is placed by its brightness: no full 3D map exists.","source":"https://arxiv.org/abs/1604.01208"},"m8":{"aspect":0.67,"depth":0.55,"relief":0.06,"fade":0.6,"isDouble":false,"isShell":false,"basis":"estimate","why":"A hollow in the near side of a dark cloud. Its main star stands at least 3.5 to 5 light-years in front of the gas; the rest is placed by its brightness.","source":"https://arxiv.org/abs/1705.08194"},"m20":{"aspect":1.6451,"depth":1.1,"relief":0.08,"fade":0.75,"isDouble":true,"isShell":true,"basis":"estimate","why":"A ball of gas around one hot star, with the dark lanes in a cloud before it. It is taken to be as deep as it is wide, because its edge looks round.","source":"https://arxiv.org/abs/1612.09458"},"m16":{"aspect":1,"depth":0.6,"relief":0.07,"fade":0.65,"isDouble":false,"isShell":false,"basis":"estimate","why":"Young stars have opened a hollow in a long cloud. Gas speeds show that three of the four Pillars of Creation are nearer to us than the stars and one is behind; how far has not been measured.","source":"https://arxiv.org/abs/1504.03323"},"m17":{"aspect":0.9343,"depth":0.6,"relief":0.07,"fade":0.6,"isDouble":false,"isShell":false,"basis":"estimate","why":"A hollow in the side of a dark cloud: the bright bars are its walls, and the cloud curves round in front. The distances between them have not been measured.","source":"https://arxiv.org/abs/astro-ph/0611808"},"m1":{"aspect":1.0057,"depth":1,"relief":0.07,"fade":0.9,"isDouble":true,"isShell":true,"basis":"model","why":"A cage of threads around a hollow. Its size and tilt fit a 3D map made from the speeds of 400,000 points in it. Which single thread is in front and which behind is drawn by chance.","source":"https://arxiv.org/abs/2101.02709"},"veil":{"aspect":1.005,"depth":1.1,"relief":0.035,"fade":0.95,"isDouble":true,"isShell":true,"basis":"model","why":"A thin shell, about 120 light-years wide and nearly empty inside. Its depth is taken to be its width. Which threads are on the near side and which on the far side is drawn by chance.","source":"https://arxiv.org/abs/2109.05368"},"m57":{"aspect":0.9645,"depth":0.8,"relief":0.03,"fade":0.8,"isDouble":false,"isShell":true,"shells":[{"centre":[-0.070139385767362,-0.01430747657971313,0],"axes":[0.4160756501182033,0.28368794326241137,0.557919621749409],"turn":329.173,"tilt":6.5}],"basis":"model","why":"Not a flat ring but a barrel that we see from its end: 1.3 times as long as the ring is wide in the model shown here. A newer model makes it shorter.","source":"https://arxiv.org/abs/1301.6636"},"m27":{"aspect":0.84,"depth":0.6,"relief":0.06,"fade":0.8,"isDouble":true,"isShell":true,"basis":"estimate","why":"A stubby barrel seen from the side. Its depth has not been published: it is taken to be as deep as its short side is wide.","source":"https://arxiv.org/abs/astro-ph/0501569"},"helix":{"aspect":0.9257,"depth":0.8,"relief":0.03,"fade":0.85,"isDouble":true,"basis":"model","why":"Two thick rings at different tilts, 23° and 53°, that we see almost along their axis. Another model explains the same gas speeds with two lobes and a ring at their waist.","source":"https://arxiv.org/abs/astro-ph/0407556","isShell":false},"m31":{"aspect":0.315,"depth":1.5,"relief":0.012,"fade":0.85,"isDouble":true,"disc":{"lean":77,"long":2.18,"nearSide":-1},"basis":"measured","why":"A flat disc, tilted 77° away from facing us, with its north-western side nearer. Its two small companions are shown at the same distance as its middle.","source":"https://arxiv.org/abs/1106.3564","isShell":false},"m33":{"aspect":1.4894,"depth":1.429941632193079,"relief":0.012,"fade":0.85,"isDouble":false,"disc":{"lean":52,"long":112.53,"nearSide":-1},"basis":"measured","why":"A thin disc, tilted 52°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is taken from similar galaxies.","source":"https://arxiv.org/abs/1706.04248","isShell":false},"m51":{"aspect":1.0558,"depth":0.5540262258351568,"relief":0.012,"fade":0.85,"isDouble":true,"disc":{"lean":22,"long":262.62,"nearSide":-1},"basis":"measured","why":"A disc seen almost from above, tilted 22°. Its companion lies behind it: gas of the big galaxy dims its light. That it is about 16,000 light-years behind comes from a computer model.","source":"https://arxiv.org/abs/1401.3759","isShell":false},"m81":{"aspect":0.674,"depth":1.2,"relief":0.012,"fade":0.85,"isDouble":true,"disc":{"lean":59,"long":509.72,"nearSide":-1},"basis":"measured","why":"Two galaxies, at the same distance as far as can be measured. M81 is a disc tilted 59°; M82 is one tilted 77°. Their thickness has not been measured.","source":"https://arxiv.org/abs/0810.2100","isShell":false},"m101":{"aspect":1.0079,"depth":0.4749196962329063,"relief":0.012,"fade":0.85,"isDouble":false,"disc":{"lean":18,"long":218.65,"nearSide":-1},"basis":"measured","why":"A wide disc seen almost from above, tilted only 18°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is assumed.","source":"https://arxiv.org/abs/0810.2125","isShell":false},"m83":{"aspect":1,"depth":0.5952286853085361,"relief":0.012,"fade":0.85,"isDouble":false,"disc":{"lean":24,"long":316,"nearSide":1},"basis":"measured","why":"A disc tilted 24°. Farther out than this photo reaches it bends up to 46°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is assumed.","source":"https://arxiv.org/abs/0910.0266","isShell":false},"m104":{"aspect":0.8643,"depth":0.7,"relief":0.004,"fade":0.55,"isDouble":false,"isShell":false,"disc":{"lean":84.3,"long":180.03,"nearSide":1},"basis":"measured","why":"A disc seen almost edge-on, tilted 84°, inside a huge round cloud of stars. The dark line is the near half of a ring of dust, about 50,000 light-years across. The round part is taken to be as deep as it is wide.","source":"https://arxiv.org/abs/1101.2900"},"cen-a":{"aspect":0.9779,"depth":1,"relief":0.004,"fade":0.9,"isDouble":false,"isShell":false,"basis":"measured","why":"A great ball of stars with a thin, bent disc of dust inside it, measured as rings of different tilts. We see that disc almost edge-on, which makes the dark band. The ball is taken to be as deep as it is wide.","source":"https://arxiv.org/abs/0912.0632"},"lmc":{"aspect":1.1173,"depth":0.8,"relief":0.03,"fade":0.85,"isDouble":false,"disc":{"lean":25.3,"long":229.89,"nearSide":-1},"basis":"measured","why":"A thick disc of stars, tilted 25°, with its north-eastern side nearer to us. Its outer edge, beyond this photo, is bent.","source":"https://arxiv.org/abs/2410.05374","isShell":false},"smc":{"aspect":0.885,"depth":1.5,"relief":0.05,"fade":0.85,"isDouble":false,"isShell":false,"basis":"measured","why":"Not a disc but an egg of old stars that points almost straight at us: about 1.4 times as deep as it is wide. Its young stars reach even farther, through 80,000 to 100,000 light-years. The star balls 47 Tucanae and NGC 362 in the photo belong to our own galaxy, so they stay behind on the way there.","source":"https://arxiv.org/abs/1707.04500"},"m45":{"aspect":0.73,"depth":0.5,"relief":0.05,"fade":0.8,"isDouble":false,"basis":"measured","why":"Each star stands at its own distance, as measured by ESA’s Gaia. The brightest ones dazzle Gaia, so they stand in the middle. On which side of them the blue dust lies is not known: it is drawn around them.","source":"https://gea.esac.esa.int/archive/","isShell":false},"m13":{"aspect":1,"depth":1,"relief":0,"fade":0.9,"isDouble":false,"isShell":false,"basis":"model","why":"A ball of stars as deep as it is wide. Half of its light comes from the inner 11 light-years. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.","source":"https://people.smp.uq.edu.au/HolgerBaumgardt/globular/"},"omega-cen":{"aspect":0.94,"depth":1,"relief":0,"fade":0.9,"isDouble":false,"isShell":false,"basis":"model","why":"A ball of stars that its spin has flattened to 78% of its width. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.","source":"https://arxiv.org/abs/astro-ph/0509228"},"47-tuc":{"aspect":1,"depth":1,"relief":0,"fade":0.9,"isDouble":false,"isShell":false,"basis":"model","why":"A ball of stars with a very dense middle. Half of its light comes from the inner 13 light-years. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.","source":"https://people.smp.uq.edu.au/HolgerBaumgardt/globular/"}}')},36480,e=>{"use strict";let t=e.i(35048).default;e.s(["DEPTH_BASIS",0,{measured:"Depth: measured",model:"Depth: from a scientific model",estimate:"Depth: an estimate"},"shapeOf",0,e=>t[e]])},19698,e=>{"use strict";var t=e.i(90072),a=e.i(90201),r=e.i(53700);let[i,o]=[.12,5],s={share:0,centre:new t.Vector3,axes:new t.Quaternion,distance:1,earthDistance:1,isReady:!1},l={azimuth:0,elevation:0,zoom:1},n=new t.Quaternion,u=new t.Euler(0,0,0,"YXZ");class h{elapsed=0;isDrifting=!0;wanted={...l};current={...l};reset(){this.elapsed=0,this.isDrifting=!0,Object.assign(this.wanted,l),Object.assign(this.current,l),s.share=0}drag(e,a){this.isDrifting=!1,this.wanted.azimuth-=.0052*e,this.wanted.elevation=t.MathUtils.clamp(this.wanted.elevation+.0052*a,-1.45,1.45)}zoom(e){this.wanted.zoom=t.MathUtils.clamp(this.wanted.zoom*e,i,o)}update(e,i,o,l,h,c,d){let f,{reducedMotion:m}=(0,r.getView)(),p=c&&s.isReady;this.elapsed=t.MathUtils.clamp(this.elapsed+(p?d:-(1.4*d)),0,4),m&&(this.elapsed=4*!!p);let g=(f=this.elapsed/4)*f*f*(f*(6*f-15)+10);p?this.isDrifting&&(this.wanted.azimuth=m?.6:this.wanted.azimuth+.055*d*g):(this.wanted.azimuth=2*Math.round(this.current.azimuth/(2*Math.PI))*Math.PI,Object.assign(this.wanted,{elevation:0,zoom:1}));let v=m?1:1-Math.exp(-7*d);for(let e of["azimuth","elevation","zoom"])this.current[e]+=(this.wanted[e]-this.current[e])*v;let[w]=(0,a.photoHalfSize)(i);if(s.share=g,s.earthDistance=1/w,s.axes.copy(o),0===g)return l;let y=Math.exp(t.MathUtils.lerp(Math.log(l),Math.log(h),g)),b=l*s.earthDistance,x=1.12*Math.max(i.height/i.width,1/e.aspect);return s.distance=t.MathUtils.lerp(b,x*this.current.zoom,g)/y,n.setFromEuler(u.set(-this.current.elevation*g,this.current.azimuth*g,0)),e.quaternion.copy(o).multiply(n),s.centre.set(0,0,-s.distance).applyQuaternion(e.quaternion),y}}e.s(["Flight",0,h,"flight",0,s])},87968,31451,e=>{"use strict";var t=e.i(90072),a=e.i(36480),r=e.i(90201),i=e.i(19435),o=e.i(53700),s=e.i(19698),l=e.i(19109);let[n,u]=[.25,12],[h,c]=[3,14],d=e=>Math.tan(t.MathUtils.degToRad(e/2)),f={share:0,wideness:1,photoShown:0,away:0},m={zoom:1,x:0,y:0},p=new t.Quaternion,g=new t.Euler;class v{id=null;elapsed=2.6;start={rotation:new t.Quaternion,tangent:d(45),share:0};last={rotation:new t.Quaternion,tangent:d(45)};aim=new t.Quaternion;wanted={zoom:1,x:0,y:0};current={zoom:1,x:0,y:0};flight=new s.Flight;get isOn(){return null!==this.id}zoom(e){s.flight.share>0?this.flight.zoom(e):this.wanted.zoom=t.MathUtils.clamp(this.wanted.zoom*e,n,u)}drag(e,a,i){let o=this.id&&(0,r.getDeepSkyObject)(this.id);if(!o)return;if(s.flight.share>0)return void this.flight.drag(e,a);let[l,n]=(0,r.photoHalfSize)(o),u=2*this.last.tangent/i;this.wanted.x=t.MathUtils.clamp(this.wanted.x-e*u/l,-1,1),this.wanted.y=t.MathUtils.clamp(this.wanted.y+a*u/n,-1,1)}update(e,l){let n,{deepSkyId:u,deepSkyFrom:v}=(0,i.getSolarView)();u!==this.id&&this.turnTo(u),this.elapsed+=l;let w=(0,o.getView)().reducedMotion?1:(n=Math.min(1,this.elapsed/2.6))*n*n*(n*(6*n-15)+10);f.share=t.MathUtils.lerp(this.start.share,+!!this.id,w);let y=d(45),b=this.id&&(0,r.getDeepSkyObject)(this.id),x=p.copy(e.quaternion);if(b){let t=(0,o.getView)().reducedMotion?1:1-Math.exp(-9*l);for(let e of["zoom","x","y"])this.current[e]+=(this.wanted[e]-this.current[e])*t;let[a,i]=(0,r.photoHalfSize)(b);y=Math.min(d(45),Math.max(i,a/e.aspect)/.95*this.current.zoom),g.set(Math.atan(this.current.y*i),-Math.atan(this.current.x*a),0),x.setFromEuler(g).premultiply(this.aim)}let{rotation:S,tangent:M}=this.last;S.slerpQuaternions(this.start.rotation,x,w);let k=Math.min(1.2,this.start.rotation.angleTo(x))*Math.sin(Math.PI*w);if(this.last.tangent=w>=1?y:Math.min(d(45),Math.exp(t.MathUtils.lerp(Math.log(this.start.tangent),Math.log(y),w)+k)),e.quaternion.copy(S),b&&(0,a.shapeOf)(b.id)){let t=w>=1&&f.photoShown>=1;s.flight.share>0&&Object.assign(this.wanted,m),this.last.tangent=this.flight.update(e,b,x,this.last.tangent,d(45),t&&"nearby"===v,l),S.copy(e.quaternion)}if(this.last.tangent!==M){let a;a=this.last.tangent,e.fov=t.MathUtils.radToDeg(2*Math.atan(a)),e.updateProjectionMatrix()}f.away=t.MathUtils.smoothstep(s.flight.share,0,.02)*f.share,f.wideness=b&&s.flight.share>0?0:t.MathUtils.smoothstep(e.fov,h,c)}turnTo(e){this.id=e,this.elapsed=0,this.start.rotation.copy(this.last.rotation),this.start.tangent=this.last.tangent,this.start.share=f.share,Object.assign(this.wanted,m),Object.assign(this.current,m);let a=e&&(0,r.getDeepSkyObject)(e);a&&(this.aim.copy(function(e){let[a,i,o]=(({towards:e,right:t,up:a})=>[e,t,a])((0,r.photoAxes)(e)).map(e=>new t.Vector3(...e).applyQuaternion(l.SKY_TURN));return new t.Quaternion().setFromRotationMatrix(new t.Matrix4().makeBasis(i,o,a.negate()))}(a)),this.flight.reset())}}e.s(["Telescope",0,v,"WIDE_FOV",0,45,"telescope",0,f],87968);var w=e.i(43476),y=e.i(71645),b=e.i(71753),x=e.i(97335),S=e.i(84955),M=e.i(78623);let k=`
  varying vec3 vNormal;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(position);
    vToEye = -world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`,D=`
  varying vec3 vNormal;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    float mu = max(0.0, dot(normalize(vNormal), normalize(vToEye)));
    // Measured limb darkening in red, green and blue light: the edge is dimmer and warmer
    vec3 light = vec3(1.0) - vec3(0.50, 0.60, 0.72) * (1.0 - mu);
    gl_FragColor = vec4(light * vec3(1.0, 0.985, 0.94), 1.0);
    #include <colorspace_fragment>
  }
`,T=`
  uniform vec2 uCentre; // clip space
  uniform vec2 uSize;
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy * 2.0;
    gl_Position = vec4(uCentre + position.xy * uSize, 0.0, 1.0);
  }
`,R=`
  uniform float uStrength;
  uniform float uDisc; // radius of the Sun's disc, as a share of the glare's
  varying vec2 vPlace;
  void main() {
    float r = length(vPlace);
    float outside = max(0.0, r - uDisc);
    float halo = 0.014 / (0.012 + outside * outside * 6.0) * 0.5 + 0.16 * exp(-outside * 6.0);
    float fade = 1.0 - smoothstep(0.55, 1.0, r);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * min(halo, 1.0) * fade * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`,[z,P]=[new t.Vector3,new t.Vector3];function E(){let e=(0,y.useRef)(null),a=(0,y.useMemo)(()=>new t.ShaderMaterial({vertexShader:k,fragmentShader:D}),[]);return(0,y.useEffect)(()=>()=>a.dispose(),[a]),(0,b.useFrame)(()=>{e.current&&((0,l.toScene)([0,0,0],e.current.position),e.current.scale.setScalar(695700*l.solarFrame.unitsPerKm))}),(0,w.jsx)("mesh",{ref:e,material:a,frustumCulled:!1,children:(0,w.jsx)("sphereGeometry",{args:[1,96,48]})})}function A({shareSeen:e=()=>1,widest:a=1/0}){let r=(0,y.useRef)(null),o=(0,y.useRef)(0),s=(0,y.useMemo)(()=>new t.ShaderMaterial({vertexShader:T,fragmentShader:R,uniforms:{uCentre:{value:new t.Vector2},uSize:{value:new t.Vector2},uStrength:{value:1},uDisc:{value:0}},blending:t.AdditiveBlending,transparent:!0,depthTest:!1,depthWrite:!1}),[]);(0,y.useEffect)(()=>()=>s.dispose(),[s]),(0,b.useFrame)(({camera:n,size:u})=>{if(!r.current)return;(0,l.toScene)([0,0,0],z);let h=z.dot(n.getWorldDirection(C))>0;if(r.current.visible=h,!h)return;let c=695700*l.solarFrame.pixelsPerTangent*l.solarFrame.unitsPerKm/z.length(),d="sun"===(0,i.getSolarView)().focusId,f=Math.max(Math.min((0,x.roomIn)(u).height*(d?.1:.42),a*l.solarFrame.pixelsPerTangent),2.2*c);o.current=f/l.solarFrame.pixelsPerTangent,s.uniforms.uDisc.value=c/f,s.uniforms.uStrength.value=function(){let{eye:e,days:a}=l.solarFrame,r=e.map(e=>-e),i=Math.hypot(...r),o=695700/i,s=1;for(let l of S.BODIES){if("planet"!==l.kind&&"moon"!==l.kind&&"dwarf"!==l.kind)continue;let n=(0,M.positionOf)(l.id,a);if(!n)continue;let u=n.map((t,a)=>t-e[a]),h=Math.hypot(...u);if(h>i)continue;let c=((0,S.radiusKm)(l)??0)/h;if(c<.05*o)continue;let d=(u[0]*r[0]+u[1]*r[1]+u[2]*r[2])/(h*i),f=Math.acos(t.MathUtils.clamp(d,-1,1));s=Math.min(s,1-Math.min(1,(c/o)**2)*(1-t.MathUtils.smoothstep(f,Math.abs(c-o),c+o)))}return s}()*e()});let n=(0,y.useCallback)((e,t,a)=>{let{elements:r}=a.projectionMatrix;P.copy(z).project(a),s.uniforms.uCentre.value.set(P.x,P.y),s.uniforms.uSize.value.set(r[0],r[5]).multiplyScalar(2*o.current)},[s]);return(0,w.jsx)("mesh",{ref:r,material:s,frustumCulled:!1,renderOrder:20,raycast:()=>null,onBeforeRender:n,children:(0,w.jsx)("planeGeometry",{})})}let C=new t.Vector3;e.s(["Sun",0,()=>(0,w.jsxs)(w.Fragment,{children:[(0,w.jsx)(E,{}),(0,w.jsx)(A,{})]}),"SunDisc",0,E,"SunGlare",0,A],31451)},86207,55687,e=>{"use strict";var t=e.i(43476),a=e.i(71645),r=e.i(71753),i=e.i(15080),o=e.i(90072),s=e.i(36480),l=e.i(53700),n=e.i(87968),u=e.i(19698);let h={high:[192,112],low:[128,72]},c=new o.PlaneGeometry(2,2),d=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,f=`
  float light(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`,m=`
  uniform sampler2D uShape;
  uniform float uDepth;
  vec3 tile(float index, vec2 uv) {
    vec2 margin = 0.5 / vec2(textureSize(uShape, 0));
    float share = 1.0 / 4.0;
    vec2 low = vec2(index * share, 0.0) + margin;
    return texture2D(uShape, clamp(vec2((uv.x + index) * share, uv.y), low, low + vec2(share, 1.0) - 2.0 * margin)).rgb;
  }
  vec3 fromSrgb(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
`,p=`
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) * 2.0 - 1.0;
  }
`,g=`
  precision highp float;
  ${f} ${p} ${m}
  uniform sampler2D uGas;
  uniform float uAspect;
  uniform float uRelief;
  uniform float uTexels; // photo width
  varying vec2 vUv;

  float folds(float seed) {
    vec2 place = vec2(vUv.x, vUv.y * uAspect) * 2.0;
    float sum = 0.0;
    float finer = light(textureLod(uGas, vUv, 1.5).rgb);
    for (int k = 2; k < 8; k++) {
      float size = exp2(float(k)) * 2.0 / uTexels; // of the structures at this scale
      float coarser = light(textureLod(uGas, vUv, float(k)).rgb);
      float contrast = (finer - coarser) / (finer + coarser + 0.02);
      float height = min(uRelief, size * 1.6);
      sum += height * (clamp(contrast * 2.2, -0.7, 0.9) + 0.35 * noise(place / (size * 7.0) + float(k) * 17.3 + seed));
      finer = coarser;
    }
    return clamp(sum, -uRelief * 2.0, uRelief * 2.0);
  }

  void main() {
    vec3 sheets = tile(0.0, vUv);
    gl_FragColor = vec4((sheets.r * 2.0 - 1.0) * uDepth + folds(0.0), (sheets.g * 2.0 - 1.0) * uDepth - folds(31.0), sheets.b, folds(7.0));
  }
`,v=`
  precision highp float;
  ${f} ${p} ${m}
  uniform sampler2D uGas;
  uniform float uSlice; // -1 (far side) to 1 (towards Earth)
  uniform float uAspect;
  uniform float uRelief;
  uniform float uTexels;
  uniform float uVoxels; // volume width
  uniform float uIsShell;
  varying vec2 vUv;

  // Spread around a middle, not always equally far towards Earth and away from it
  float bell(float z, float middle, float nearer, float farther) {
    float d = (z - middle) / (z > middle ? nearer : farther);
    return exp(-d * d) / ((nearer + farther) * 0.8862269);
  }

  void main() {
    float z = uSlice * uDepth;
    vec3 sheets = tile(0.0, vUv);
    vec3 body = tile(1.0, vUv);
    float front = (sheets.r * 2.0 - 1.0) * uDepth;
    float back = (sheets.g * 2.0 - 1.0) * uDepth;
    float haze = max(0.04, body.r * uDepth);
    vec2 place = vec2(vUv.x, vUv.y * uAspect) * 2.0;

    float outside = uIsShell > 0.5 ? min(haze, 0.05) : haze;
    float glow = mix(bell(z, back, haze, outside), bell(z, front, outside, haze), sheets.b);

    float seen = light(textureLod(uGas, vUv, log2(uTexels / uVoxels)).rgb);
    float clean = light(fromSrgb(tile(2.0, vUv)));
    float dark = clamp(log((clean + 0.003) / (seen + 0.003)), 0.0, 3.2) * body.b;
    // Dark clouds are about as deep as they are wide, and lumpy
    float lumps = 0.5 * noise(place * 6.0 + 3.7) + 0.3 * noise(place * 14.0 + 11.1) + 0.2 * noise(place * 30.0);
    float width = mix(0.03, 0.09, smoothstep(0.2, 2.0, dark));
    float dust = dark * bell(z, (body.g * 2.0 - 1.0) * uDepth + lumps * uRelief, width, width);

    float grain = (hash(gl_FragCoord.xy + uSlice * 91.7) - 0.5) / 255.0;
    gl_FragColor = vec4(dust / 48.0 + (dust > 0.05 ? grain : 0.0), glow / 6.0 + grain, 0.0, 1.0);
  }
`,w=`
  precision highp float;
  precision highp sampler3D;
  uniform sampler3D uVolume;
  uniform sampler2D uReliefMap;
  uniform float uDepth;
  varying vec2 vUv;
  void main() {
    int layers = textureSize(uVolume, 0).z;
    float stride = 2.0 * uDepth / float(layers);
    vec4 relief = texture2D(uReliefMap, vUv);
    float clear = 1.0, front = 1.0, back = 1.0, haze = 0.0;
    for (int k = layers - 1; k >= 0; k--) {
      float z = ((float(k) + 0.5) / float(layers) * 2.0 - 1.0) * uDepth;
      vec2 here = texture(uVolume, vec3(vUv, (float(k) + 0.5) / float(layers))).rg * vec2(48.0, 6.0);
      haze += here.g * stride * clear;
      clear *= exp(-here.r * stride);
      if (z > relief.r) front = clear;
      if (z > relief.g) back = clear;
    }
    gl_FragColor = vec4(front, back, haze, clear);
  }
`,y=(e,t)=>new o.ShaderMaterial({vertexShader:d,fragmentShader:e,uniforms:t,depthTest:!1,depthWrite:!1});function b(e,t,a,r=0){let i=new o.Mesh(c,t);i.frustumCulled=!1,e.setRenderTarget(a,r),e.render(i,new o.Camera)}let x=`
  uniform sampler3D uVolume;
  uniform vec3 uHalf; // half the size of the box around the cloud
  uniform vec3 uEye;  // the camera, in the nebula's own axes
  vec2 cloudAt(vec3 p) { return texture(uVolume, p / uHalf * 0.5 + 0.5).rg * vec2(48.0, 6.0); }
  float clearView(vec3 from) {
    vec3 way = uEye - from;
    vec3 a = (-uHalf - from) / way, b = (uHalf - from) / way;
    vec3 near = min(a, b), far = max(a, b);
    float start = max(0.0, max(near.x, max(near.y, near.z)));
    float end = min(1.0, min(far.x, min(far.y, far.z)));
    if (end <= start) return 1.0;
    float dark = 0.0;
    for (int k = 0; k < 24; k++) dark += cloudAt(from + way * mix(start, end, (float(k) + 0.5) / 24.0)).r;
    return exp(-dark / 24.0 * (end - start) * length(way));
  }
`,S=`
  uniform float uFade;
  float edge(vec2 place) { return 1.0 - smoothstep(uFade, 1.0, length(pow(abs(place), vec2(1.25)))); }
`,M=`
  varying vec3 vPlace;
  void main() {
    vPlace = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,k=`
  precision highp float;
  precision highp sampler3D;
  ${x} ${S} ${m}
  uniform sampler2D uVeil;
  uniform float uSteps;
  varying vec3 vPlace;

  float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  void main() {
    vec3 ray = normalize(vPlace - uEye);
    vec3 a = (-uHalf - uEye) / ray, b = (uHalf - uEye) / ray;
    vec3 near = min(a, b), far = max(a, b);
    float start = max(0.0, max(near.x, max(near.y, near.z)));
    float end = min(far.x, min(far.y, far.z));
    if (end <= start) discard;

    float stride = (end - start) / uSteps;
    float t = start + stride * dither(gl_FragCoord.xy);
    vec3 sum = vec3(0.0);
    float clear = 1.0;
    for (int i = 0; i < 128; i++) {
      if (t > end || clear < 0.01) break;
      vec3 p = uEye + ray * t;
      vec2 here = cloudAt(p);
      float passed = exp(-here.r * stride);
      if (here.g > 0.01) {
        vec2 place = p.xy / uHalf.xy;
        vec2 uv = place * 0.5 + 0.5;
        sum += fromSrgb(tile(3.0, uv)) / max(0.15, texture2D(uVeil, uv).b) * (here.g * stride * clear * edge(place) * 0.5 * (1.0 + passed));
      }
      clear *= passed;
      t += stride;
    }
    gl_FragColor = vec4(sum, 1.0 - clear);
  }
`,D=`
    vPlace = place;
    vClear = clearView(place);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`,T=`
  precision highp sampler3D;
  ${x}
  uniform sampler2D uReliefMap;
  uniform float uIsBack;
  varying vec3 vPlace;
  varying float vClear;
  void main() {
    vec4 relief = texture2D(uReliefMap, uv);
    vec3 place = vec3(position.xy * uHalf.xy, mix(relief.r, relief.g, uIsBack));
  ${D}
`,R=`
  precision highp sampler3D;
  ${x}
  uniform sampler2D uReliefMap;
  uniform mat4 uShell; // from the unit ball to the ellipsoid
  uniform vec3 uCentre;
  varying vec3 vPlace;
  varying vec3 vNormal;
  varying float vClear;
  void main() {
    vec3 smoothPlace = (uShell * vec4(position, 1.0)).xyz;
    float fold = texture2D(uReliefMap, smoothPlace.xy / uHalf.xy * 0.5 + 0.5).a;
    vec3 place = uCentre + (smoothPlace - uCentre) * (1.0 + fold * 0.8);
    vNormal = normalize(mat3(transpose(inverse(uShell))) * position);
  ${D}
`,z=e=>`
  precision highp float;
  ${S} ${m}
  uniform sampler2D uGas;
  uniform sampler2D uVeil;
  uniform sampler2D uReliefMap;
  uniform vec3 uHalf;
  uniform vec3 uEye;
  uniform float uIsBack;
  uniform float uShare;
  varying vec3 vPlace;
  varying float vClear;
  ${e?"varying vec3 vNormal;":""}

  void main() {
    vec2 place = vPlace.xy / uHalf.xy;
    vec2 uv = place * 0.5 + 0.5;
    if (max(abs(place.x), abs(place.y)) > 1.0) discard;
    vec4 relief = texture2D(uReliefMap, uv);
    ${e?`
    vec3 facing = normalize(vNormal);
    float isBack = step(facing.z, 0.0);
    float share = uShare * 0.5;`:`
    vec2 gap = 1.5 / vec2(textureSize(uReliefMap, 0));
    vec4 dx = texture2D(uReliefMap, uv + vec2(gap.x, 0.0)) - texture2D(uReliefMap, uv - vec2(gap.x, 0.0));
    vec4 dy = texture2D(uReliefMap, uv + vec2(0.0, gap.y)) - texture2D(uReliefMap, uv - vec2(0.0, gap.y));
    vec2 slope = mix(vec2(dx.r, dy.r), vec2(dx.g, dy.g), uIsBack) / (gap * 4.0 * uHalf.xy);
    vec3 facing = normalize(vec3(-slope, 1.0));
    float isBack = uIsBack;
    float share = mix(relief.b, 1.0 - relief.b, uIsBack);`}

    // Thin gas looks brighter the more slanting it is seen, because there is more of it along the way
    float towardsEarth = max(abs(facing.z), 0.12);
    float towardsEye = max(abs(dot(facing, normalize(uEye - vPlace))), 0.16);
    float slant = min(towardsEarth / towardsEye, 2.6);

    vec3 photo = texture2D(uGas, uv).rgb;
    vec3 haze = fromSrgb(tile(3.0, uv));
    vec4 veil = texture2D(uVeil, uv);
    float clear = max(mix(veil.r, veil.g, isBack), 0.02);
    // Behind a dark cloud the photo shows nothing: there, the gas around it is continued
    vec3 behind = max(fromSrgb(tile(2.0, uv)) - haze, 0.0);
    vec3 detail = mix(behind, max(photo - haze * veil.b, 0.0) / clear, smoothstep(0.35, 0.8, clear));
    gl_FragColor = vec4(detail * share * slant * vClear * edge(place), 1.0);
  }
`,P={blending:o.AdditiveBlending,transparent:!0,depthTest:!1,depthWrite:!1,side:o.DoubleSide},E={high:6e5,low:26e4},A={high:3e6,low:1e6},C={high:72,low:40},F={high:384,low:224},B=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,_=`
  uniform sampler2D uPicture;
  varying vec2 vUv;
  void main() { gl_FragColor = texture2D(uPicture, vUv); }
`,U=`
  uniform sampler2D uPicture;
  uniform float uOpacity;
  uniform float uExposure;
  uniform float uSqueeze; // 0 leaves the light as it is in the photo
  varying vec2 vUv;
  const float KNEE = 0.5;
  void main() {
    vec3 light = texture2D(uPicture, vUv).rgb * uExposure;
    float peak = max(light.r, max(light.g, light.b));
    float shown = peak < KNEE ? peak : KNEE + (1.0 - KNEE) * (1.0 - exp((KNEE - peak) / (1.0 - KNEE) * 0.6));
    light *= mix(1.0, shown / max(peak, 1e-4), uSqueeze);
    gl_FragColor = vec4(light, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb, 1.0) * uOpacity;
  }
`,N=(e,t,a)=>new o.ShaderMaterial({vertexShader:B,fragmentShader:e,uniforms:t,depthTest:!1,depthWrite:!1,...a?{blending:o.CustomBlending,blendSrc:o.OneFactor,blendDst:o.OneMinusSrcAlphaFactor}:{blending:o.NoBlending}}),O=()=>new o.WebGLRenderTarget(4,4,{type:o.HalfFloatType,depthBuffer:!1}),V=new o.Vector3;class H{eye;quality;develop;volume;half;hazeScene;detailScene;haze;picture;disc;constructor(e,t,a,r,i){this.eye=r,this.quality=i,this.hazeScene=new o.Scene,this.detailScene=new o.Scene,this.haze=O(),this.picture=O(),this.disc=a.disc?function({lean:e,long:t,nearSide:a}){let[r,i]=[o.MathUtils.degToRad(t),Math.tan(o.MathUtils.degToRad(e))*a];return new o.Vector3(i*Math.sin(r),-i*Math.cos(r),1).normalize()}(a.disc):null,this.volume=function(e,t,a,r,i){let[s,l]=h[i],n=Math.round(s/Math.max(1,r.aspect)),u=Math.round(n*r.aspect),c=new o.WebGL3DRenderTarget(n,u,l,{depthBuffer:!1});c.texture.minFilter=c.texture.magFilter=o.LinearFilter,c.texture.generateMipmaps=!1;let d={type:o.HalfFloatType,depthBuffer:!1},f=new o.WebGLRenderTarget(512,512,d),m=new o.WebGLRenderTarget(n,u,d),p={uGas:{value:t},uShape:{value:a},uDepth:{value:r.depth},uAspect:{value:r.aspect},uRelief:{value:r.relief},uTexels:{value:t.image.width}},x=y(g,p),S=y(v,{...p,uSlice:{value:0},uVoxels:{value:n},uIsShell:{value:+!!r.isShell}}),M=y(w,{uVolume:{value:c.texture},uReliefMap:{value:f.texture},uDepth:{value:r.depth}}),k={target:e.getRenderTarget(),toneMapping:e.toneMapping};e.toneMapping=o.NoToneMapping,b(e,x,f);for(let t=0;t<l;t++)S.uniforms.uSlice.value=(t+.5)/l*2-1,b(e,S,c,t);return b(e,M,m),e.setRenderTarget(k.target),e.toneMapping=k.toneMapping,[x,S,M].forEach(e=>e.dispose()),{volume:c,relief:f,veil:m,dispose:()=>[c,f,m].forEach(e=>e.dispose())}}(e,t.gas,t.shape,a,i);const s=((e,t,a,r,i)=>({uGas:{value:e},uShape:{value:t},uDepth:{value:r.depth},uVolume:{value:a.volume.texture},uVeil:{value:a.veil.texture},uReliefMap:{value:a.relief.texture},uFade:{value:r.fade},uHalf:{value:new o.Vector3(1,r.aspect,r.depth)},uEye:{value:i}}))(t.gas,t.shape,this.volume,a,r);this.half=s.uHalf.value,this.hazeScene.add(new o.Mesh(new o.BoxGeometry(2*this.half.x,2*this.half.y,2*this.half.z),((e,t)=>new o.ShaderMaterial({vertexShader:M,fragmentShader:k,uniforms:{...e,uSteps:{value:t}},side:o.BackSide,depthTest:!1,depthWrite:!1,blending:o.NoBlending}))(s,C[i])));const l=new o.Mesh(new o.PlaneGeometry(2,2),N(_,{uPicture:{value:this.haze.texture}},!1));l.renderOrder=-1,this.detailScene.add(l,...function(e,t,a){return e.shells?e.shells.map(e=>new o.Mesh(new o.SphereGeometry(1,a,a/2),new o.ShaderMaterial({vertexShader:R,fragmentShader:z(!0),uniforms:{...t,uIsBack:{value:0},uShare:{value:1},uShell:{value:function({centre:e,axes:t,turn:a,tilt:r}){let[i,s]=[o.MathUtils.degToRad(a),o.MathUtils.degToRad(r)];return new o.Matrix4().makeTranslation(...e).multiply(new o.Matrix4().makeRotationZ(i)).multiply(new o.Matrix4().makeRotationY(s)).multiply(new o.Matrix4().makeScale(...t))}(e)},uCentre:{value:new o.Vector3(...e.centre)}},...P}))):(e.isDouble?[!1,!0]:[!1]).map(e=>new o.Mesh(new o.PlaneGeometry(2,2,a,a),new o.ShaderMaterial({vertexShader:T,fragmentShader:z(!1),uniforms:{...t,uIsBack:{value:+!!e},uShare:{value:1}},...P})))}(a,s,F[i])),this.meshes().forEach(e=>{e.frustumCulled=!1}),this.develop=N(U,{uPicture:{value:this.picture.texture},uOpacity:{value:0},uExposure:{value:1},uSqueeze:{value:0}},!0)}meshes(){return[...this.hazeScene.children,...this.detailScene.children]}paint(e,t,a,r,i){let{uniforms:s}=this.develop;if(s.uOpacity.value=i,0===i)return;for(let e of(s.uSqueeze.value=u.flight.share,s.uExposure.value=o.MathUtils.lerp(1,this.exposure(),u.flight.share),[this.hazeScene,this.detailScene]))e.position.copy(u.flight.centre),e.quaternion.copy(u.flight.axes);let[l,n,h]=[e.getRenderTarget(),e.getClearAlpha(),e.toneMapping];e.setClearAlpha(0),e.toneMapping=o.NoToneMapping,this.fill(e,this.haze,this.hazeScene,t,a,r,E[this.quality]),this.fill(e,this.picture,this.detailScene,t,a,r,A[this.quality]),e.setRenderTarget(l),e.setClearAlpha(n),e.toneMapping=h}exposure(){return(V.copy(this.eye).normalize(),this.disc)?(Math.max(Math.abs(V.dot(this.disc)),.16)/Math.max(this.disc.z,.16))**.65:o.MathUtils.lerp(.72,1,Math.abs(V.z))}fill(e,t,a,r,i,o,s){let l=Math.min(1,Math.sqrt(s/(i*o)));t.setSize(Math.round(i*l),Math.round(o*l)),e.setRenderTarget(t),e.clear(),e.render(a,r)}dispose(){for(let{geometry:e,material:t}of this.meshes())e.dispose(),t.dispose();[this.volume,this.haze,this.picture,this.develop].forEach(e=>e.dispose())}}var I=e.i(97335);let[G,j]=[12,16e3],$=`
  precision highp sampler3D;
  ${x}
  attribute vec3 tint;
  attribute float flux;       // in the photo
  uniform float uDistance;    // from the camera to the middle of the object
  uniform float uEarth;       // from Earth to there
  uniform float uPhotoPx;     // size of one photo pixel on the screen
  uniform float uPixelRatio;
  uniform float uHasCloud;
  uniform float uOpacity;
  varying vec3 vColour;

  void main() {
    vec3 place = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
    // As bright as in the photo when seen from Earth; from nearer by the inverse square, within what a screen can show
    float own = (uEarth - place.z) / uEarth;
    float nearer = uDistance / max(0.02, distance(uEye, place));
    float seen = flux * clamp(own * own * nearer * nearer, 0.3, 6.0);
    float arrived = smoothstep(uEarth * 0.6, uEarth * 0.2, uDistance);
    if (uHasCloud > 0.5) seen *= mix(1.0, clearView(place), arrived);
    // Stars that only happen to be in the same direction from Earth would huddle in one spot of the sky here
    seen *= 1.0 - arrived * smoothstep(2.5, 7.0, abs(place.z));
    float radius = sqrt(seen) * 0.62 * uPhotoPx;
    float size = clamp(radius, 0.55, 26.0);
    vColour = tint * min(1.0, (radius * radius) / (size * size) * 1.4) * uOpacity;
    gl_PointSize = size * 5.0 * uPixelRatio;
  }
`,K=`
  varying vec3 vColour;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 5.0;
    float core = exp(-r * r * 1.9);
    float glow = 0.05 * max(0.0, 1.0 - r / 2.5);
    // The middle of a bright star is white in any photo
    vec3 colour = mix(vColour, vec3(max(vColour.r, max(vColour.g, vColour.b))), core * 0.55);
    gl_FragColor = vec4(colour * core + vColour * glow, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;function q({geometry:e,cloud:s,eye:l}){let{size:h,viewport:c}=(0,i.useThree)(),d=(0,a.useMemo)(()=>new o.ShaderMaterial({vertexShader:$,fragmentShader:K,uniforms:{uVolume:{value:s?.volume.volume.texture??null},uHalf:{value:s?.half??new o.Vector3(1,1,1)},uHasCloud:{value:+!!s},uEye:{value:l},uDistance:{value:1},uEarth:{value:1},uPhotoPx:{value:1},uPixelRatio:{value:1},uOpacity:{value:1}},blending:o.AdditiveBlending,transparent:!0,depthTest:!1,depthWrite:!1}),[s,l]);return(0,a.useEffect)(()=>()=>d.dispose(),[d]),(0,r.useFrame)(({camera:e})=>{let{uniforms:t}=d,a=Math.tan(o.MathUtils.degToRad(e.fov/2));t.uDistance.value=u.flight.distance,t.uEarth.value=u.flight.earthDistance,t.uPhotoPx.value=(0,I.roomIn)(h).height/(a*u.flight.distance)/1400,t.uPixelRatio.value=c.dpr,t.uOpacity.value=n.telescope.away}),(0,t.jsx)("points",{geometry:e,material:d,renderOrder:-6,frustumCulled:!1,raycast:()=>null})}function W({painter:e}){let{size:a,viewport:o}=(0,i.useThree)();return(0,r.useFrame)(({gl:t,camera:r})=>{e.paint(t,r,a.width*o.dpr,a.height*o.dpr,n.telescope.away)}),(0,t.jsx)("mesh",{material:e.develop,renderOrder:-8,frustumCulled:!1,raycast:()=>null,children:(0,t.jsx)("planeGeometry",{args:[2,2]})})}let L=new o.Quaternion;e.s(["Cloud",0,function({id:e}){let n=(0,a.useMemo)(()=>new o.Vector3,[]),h=function(e,t,r){let o=(0,i.useThree)(e=>e.gl),{quality:s}=(0,l.useView)(),[n,u]=(0,a.useState)(null);return(0,a.useEffect)(()=>{if(!e)return;let a=new H(o,e,t,r,s);return u(a),()=>{u(null),a.dispose()}},[o,e,t,s,r]),n}(function(e){let[t,r]=(0,a.useState)(null);return(0,a.useEffect)(()=>{let t=!1,a=new o.TextureLoader,i=Promise.all(["gas","depth"].map(t=>a.loadAsync(`/textures/deep-sky/${e}-${t}.webp`)));return i.then(([e,a])=>{t||(e.colorSpace=o.SRGBColorSpace,a.colorSpace=o.NoColorSpace,a.generateMipmaps=!1,a.minFilter=a.magFilter=o.LinearFilter,r({gas:e,shape:a}))}).catch(t=>console.warn(`[SKYPORT] ${e} cannot be shown in 3D:`,t)),()=>{t=!0,i.then(e=>e.forEach(e=>e.dispose())).catch(()=>void 0)}},[e]),t}(e),(0,s.shapeOf)(e),n),c=function(e){let[t,r]=(0,a.useState)(null);return(0,a.useEffect)(()=>{let t=!1,a=null;return fetch(`/data/deep-sky/${e}.stars`).then(e=>{if(!e.ok)throw Error(`HTTP ${e.status}`);return e.arrayBuffer()}).then(e=>{t||r(a=function(e){let t=new DataView(e),a=Math.floor(e.byteLength/G),[r,i,s]=[new Float32Array(3*a),new Float32Array(3*a),new Float32Array(a)],l=new o.Color;for(let e=0;e<a;e++){let a=e*G,n=t.getFloat32(a+4,!0),h=1-n/u.flight.earthDistance;r.set([t.getInt16(a,!0)/j*h,t.getInt16(a+2,!0)/j*h,n],3*e),l.setRGB(t.getUint8(a+8)/255,t.getUint8(a+9)/255,t.getUint8(a+10)/255,o.SRGBColorSpace),i.set([l.r,l.g,l.b],3*e),s[e]=10**(t.getUint8(a+11)/24-2)}let n=new o.BufferGeometry;return n.setAttribute("position",new o.BufferAttribute(r,3)),n.setAttribute("tint",new o.BufferAttribute(i,3)),n.setAttribute("flux",new o.BufferAttribute(s,1)),n}(e))}).catch(t=>console.warn(`[SKYPORT] Stars of ${e} unavailable:`,t)),()=>{t=!0,a?.dispose()}},[e]),t}(e),d=(0,a.useRef)(null);return(0,a.useEffect)(()=>(u.flight.isReady=null!==h&&null!==c,()=>{u.flight.isReady=!1}),[h,c]),(0,r.useFrame)(()=>{n.copy(u.flight.centre).negate().applyQuaternion(L.copy(u.flight.axes).invert()),d.current&&(d.current.visible=u.flight.share>0,d.current.position.copy(u.flight.centre),d.current.quaternion.copy(u.flight.axes))},-50),(0,t.jsxs)(t.Fragment,{children:[h&&(0,t.jsx)(W,{painter:h}),(0,t.jsx)("group",{ref:d,visible:!1,children:c&&h&&(0,t.jsx)(q,{geometry:c,cloud:h,eye:n})})]})}],86207);var Q=e.i(84955),Y=e.i(78623),J=e.i(39875),X=e.i(19435),Z=e.i(19109),ee=e.i(85328),et=e.i(95571);let ea=new o.Vector3;function er({body:e,geometry:o,sizeOf:s}){let l=(0,a.useRef)(null),n=(0,i.useThree)(e=>e.gl.capabilities.getMaxAnisotropy()),u=(0,a.useMemo)(()=>(0,ee.surfaceOf)(e),[e]);(0,a.useEffect)(()=>()=>u.dispose(),[u]);let h=(0,a.useMemo)(()=>(0,ee.halfAxesOf)(e),[e]),c=Math.max(h.x,h.y,h.z);return(0,r.useFrame)(()=>{if(!l.current)return;let{days:t,unitsPerKm:a}=Z.solarFrame,r=(0,Y.positionOf)(e.id,t);if(l.current.visible=!1,!r)return;(0,Z.toScene)(r,ea);let i=(0,Z.pixelRadius)(c,ea.length());i<1.1||(i>5&&(()=>{let{uniforms:t,userData:a}=u,r=e.hiddenMap&&(0,X.getSolarView)().underClouds,i="earth"===e.id?"/textures/earth-day-4k.jpg":r?e.hiddenMap.map:e.map??"";if(i===a.map)return;if(a.map=i,!i){t.uHasMap.value=0;return}let o=(e,r)=>{a.map===i&&(t[r].value=e,t.uHasMap.value=1)},s=t=>console.warn(`[SKYPORT] No picture of ${e.name}:`,t);(0,et.loadMap)(i,n).then(e=>o(e,"uMap")).catch(s),"earth"===e.id&&(0,et.loadMap)("/textures/earth-masks-4k.jpg",n).then(e=>o(e,"uMasks")).catch(s),"saturn"===e.id&&(0,J.loadRings)().then(e=>{t.uRings.value=e}).catch(s)})(),(0,ee.lightWorld)(u,e,t,l.current.quaternion),l.current.position.copy(ea),l.current.scale.copy(h).multiplyScalar(a*(s?.(e.id)??1)),l.current.visible=!0)}),(0,t.jsx)("mesh",{ref:l,geometry:o,material:u,frustumCulled:!1,visible:!1})}let ei=["planet","dwarf","moon","asteroid","comet"];e.s(["Worlds",0,function({ids:e,sizeOf:r}){let i=(0,a.useMemo)(()=>new o.SphereGeometry(1,128,80),[]);return(0,a.useEffect)(()=>()=>i.dispose(),[i]),Q.BODIES.filter(t=>ei.includes(t.kind)&&null!==(0,Q.radiusKm)(t)&&(!e||e.includes(t.id))).map(e=>(0,t.jsx)(er,{body:e,geometry:i,sizeOf:r},e.id))}],55687)}]);