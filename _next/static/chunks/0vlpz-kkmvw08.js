(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,78623,e=>{"use strict";var t=e.i(71645),r=e.i(96888);function a(e,t){let r=e%(2*Math.PI),a=r+t*Math.sin(r);for(let e=0;e<12;e++){let e=(a-t*Math.sin(a)-r)/(1-t*Math.cos(a));if(a-=e,1e-12>Math.abs(e))break}return a}let n=({from:e,step:t,at:r})=>e+t*(r.length-1);function o(e,t){let r=e.find(({t:e})=>t>=e[0]&&t<=e[e.length-1]);return r?{center:r.center,r:function({t:e,r:t,v:r},a,n){let o=e[a+1]-e[a],i=(n-e[a])/o,[l,s]=[i*i,i*i*i],[u,c,d,h]=[2*s-3*l+1,s-2*l+i,3*l-2*s,s-l],m=86400*o,[f,p]=[3*a,3*a+3];return[0,1,2].map(e=>u*t[f+e]+c*m*r[f+e]+d*t[p+e]+h*m*r[p+e])}(r,function(e,t){let[r,a]=[0,e.length-1];for(;a-r>1;){let n=r+a>>1;e[n]<=t?r=n:a=n}return r}(r.t,t),t)}:null}var i=e.i(84955);async function l(e="https://raw.githubusercontent.com/divyaman777/SkyPortWebApp/spacecraft-paths/paths.json"){if(!e)return null;try{let t=await fetch(e,{signal:AbortSignal.timeout(1e4)});if(!t.ok)throw Error(`HTTP ${t.status}`);let r=await t.json();if(!r?.generatedAt||!r.tracks||!r.orbiters)throw Error("the file is not complete");return r}catch(t){return console.warn(`[SKYPORT] Refreshed spacecraft paths not available from ${e}:`,t),null}}e.i(47167);let s=e=>Math.max(...e.map(({t:e})=>e[e.length-1])),u=(e,t)=>{var r;return[...t,...(r=Math.min(...t.map(({t:e})=>e[0])),e.filter(({t:e})=>e[0]<r).map(({center:e,t,r:a,v:n})=>{let o=t.findIndex(e=>e>=r),i=-1===o?t.length:o+1;return{center:e,t:t.slice(0,i),r:a.slice(0,3*i),v:n.slice(0,3*i)}}))]},c=Math.PI/180*23.4392911,[d,h]=[Math.cos(c),Math.sin(c)],m=([e,t,r])=>[e,t*d+r*h,r*d-t*h],f=({x:e,y:t,z:r})=>m([149597870.7*e,149597870.7*t,149597870.7*r]),p={mercury:r.Body.Mercury,venus:r.Body.Venus,earth:r.Body.Earth,mars:r.Body.Mars,jupiter:r.Body.Jupiter,saturn:r.Body.Saturn,uranus:r.Body.Uranus,neptune:r.Body.Neptune,pluto:r.Body.Pluto},g=["io","europa","ganymede","callisto"],v={moons:{},tracks:{},orbiters:{}},y=new Set;function x(e){v=e,B.clear(),y.forEach(e=>e())}async function w(e){let t=await fetch(e);if(!t.ok)throw Error(`HTTP ${t.status} for ${e}`);return t.json()}async function b(){let e=l(),[[t,r,a],o]=await Promise.all([Promise.all(["moons","tracks","orbiters"].map(e=>w(`/data/solar/${e}.json`))),Promise.race([e,new Promise(e=>setTimeout(e,2500,null))])]),i={tracks:r.generatedAt,orbiters:a.made},c=(e,t)=>t?{...e,...function(e,t,r){let a={...e.tracks};for(let[n,o]of Object.entries(t.tracks)){let i=e.tracks[n];i&&(t.generatedAt>r.tracks||s(o)>s(i))&&(a[n]=u(i,o))}let o={...e.orbiters};for(let[a,i]of Object.entries(t.orbiters)){let l=e.orbiters[a];l&&(t.generatedAt>r.orbiters||n(i)>n(l))&&(o[a]=i)}return{tracks:a,orbiters:o}}(e,t,i)}:e;x(c({moons:t.orbits,tracks:r.tracks,orbiters:a.orbiters},o)),o||e.then(e=>{e&&x(c(v,e))})}let M=null;function S(){return M??=b().catch(e=>{throw M=null,e})}let k=null,N=Date.UTC(2e3,0,1,12),R=e=>(Date.parse(e)-N)/864e5,T=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],A=[0,0,0];function E(e,t){let n=r.AstroTime.FromTerrestrialTime(t);if("moon"===e)return f(r.GeoMoon(n));if(g.includes(e))return f(r.JupiterMoons(n)[e]);if(e in v.moons)return function(e,t){let{a:r,e:n,i:o}=e,i=e.node[0]+e.node[1]*t,l=e.peri[0]+e.peri[1]*t,s=e.lon[0]+e.lon[1]*t;for(let[r,a,n]of e.waves)s+=r*Math.sin(a*t+n);let u=a(s-l,n),c=r*(Math.cos(u)-n),d=r*Math.sqrt(1-n*n)*Math.sin(u),[h,m]=[Math.cos(l-i),Math.sin(l-i)],f=c*h-d*m,p=c*m+d*h,[g,v,y,x]=[Math.cos(i),Math.sin(i),Math.cos(o),Math.sin(o)],w=f*g-p*v*y,b=f*v+p*g*y,M=p*x,[S,k]=e.pole,[N,R,T,A]=[Math.sin(k),Math.cos(k),Math.cos(S),Math.sin(S)],E=w*N+M*R;return[E*T-b*A,E*A+b*T,M*N-w*R]}(v.moons[e],t);if(e in v.orbiters)return function(e,t){let r=(t-e.from)/e.step;if(!(r>=0)||r>e.at.length-1)return null;let n=Math.min(e.at.length-2,Math.floor(r)),[o,i]=[e.at[n],e.at[n+1]],[l,s,u,c,d,h]=o.map((e,t)=>e+(i[t]-e)*(r-n)),m=h+e.rate*(t-e.from),f=Math.hypot(s,u),p=Math.atan2(s,u),g=a(m-p,f),v=l*(Math.cos(g)-f),y=l*Math.sqrt(1-f*f)*Math.sin(g),[x,w]=[Math.cos(p),Math.sin(p)],[b,M]=[v*x-y*w,v*w+y*x],S=1/(1+c*c+d*d),k=[(1-c*c+d*d)*S,2*c*d*S,-2*c*S],N=[2*c*d*S,(1+c*c-d*d)*S,2*d*S];return[b*k[0]+M*N[0],b*k[1]+M*N[1],b*k[2]+M*N[2]]}(v.orbiters[e],t);let i=e in v.tracks?o(v.tracks[e],t):null;return i&&i.center===j(e,t)?i.r:null}function P(e,t){if("sun"===e)return A;if(e in p)return f(r.HelioVector(p[e],r.AstroTime.FromTerrestrialTime(t)));let a=j(e,t);if(a){let[r,n]=[D(a,t),E(e,t)];return r&&n&&T(r,n)}if(!(e in v.tracks))return null;let n=o(v.tracks[e],t);if(n){let e=D(n.center,t);return e&&T(e,n.r)}return null}let B=new Map,C=NaN;function D(e,t){t!==C&&(B.clear(),C=t);let r=B.get(e);if(void 0!==r)return r;let a=P(e,t);return C===t&&B.set(e,a),a}function $(e,t){let r=(0,i.getBody)(e)?.inOrbit;return!r||t<R(r.since)||r.until&&t>R(r.until)?null:r}let j=(e,t)=>(0,i.getBody)(e)?.parent??$(e,t)?.world??null,O=1/1440;e.s(["AU_KM",0,149597870.7,"arrival",0,function(e,t){let r=$(e,t);return r&&!E(e,t)?{world:r.world,note:`In orbit around ${(0,i.getBody)(r.world).name}`}:null},"arrivalDay",0,function(e){let t=(0,i.getBody)(e)?.inOrbit;return t?R(t.since):null},"dateOfDays",0,e=>new Date(N+864e5*e),"distanceKm",0,(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2]),"equatorToEcliptic",0,m,"hostOf",0,j,"loadPastTracks",0,function(){return k??=Promise.all([S(),w("/data/solar/past-tracks.json")]).then(([,e])=>x({...v,tracks:{...v.tracks,...e.tracks}})).catch(e=>{throw k=null,e})},"loadSolarData",0,S,"nearbyWorld",0,function(e,t){let r=$(e,t);if(r)return E(e,t)&&r.world;let a=e in v.tracks?o(v.tracks[e],t)?.center:void 0;return a&&"sun"!==a?a:null},"offsetFromHost",0,E,"positionOf",0,D,"recordedSpan",0,function(e){let t=v.tracks[e];return t?[Math.min(...t.map(({t:e})=>e[0])),s(t)]:null},"terrestrialDays",0,e=>r.MakeTime(e).tt,"useSolarData",0,()=>(0,t.useSyncExternalStore)(e=>(y.add(e),()=>{y.delete(e)}),()=>v,()=>v),"velocityOf",0,function(e,t){let r=j(e,t),a=t=>r?E(e,t):P(e,t),[n,o]=[a(t-O),a(t+O)];return n&&o?[0,1,2].map(e=>(o[e]-n[e])/120):null}],78623)},19109,28650,e=>{"use strict";var t=e.i(90072),r=e.i(84955),a=e.i(78623),n=e.i(96888);let o=Math.PI/180,i=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],l=[0,0,1],s=new Map,u=NaN;function c(e,t){t!==u&&(s.clear(),u=t);let r=s.get(e.id);if(r)return r;let c=function(e,t){if(e.id in h)return function(e,t){let{ra:r,dec:a,spin:i}=n.RotationAxis(e,n.AstroTime.FromTerrestrialTime(t));return d(15*r*o,a*o,i%360*o)}(h[e.id],t);let{poleRaDec:r,spinDeg:s}=e.facts;if(!r)return{north:l,prime:[1,0,0]};let[u,c]=s??[0,0],m=d(r[0]*o,r[1]*o,(u+c*t)%360*o);if(e.parent){let{north:r}=m,n=(0,a.offsetFromHost)(e.id,t);if(n){var f;let e,t=(e=Math.hypot(...f=i(r,[-n[0],-n[1],-n[2]])),[f[0]/e,f[1]/e,f[2]/e]);return{north:r,prime:i(t,r)}}}return m}(e,t);return s.set(e.id,c),c}function d(e,t,r){let n=(0,a.equatorToEcliptic)([Math.cos(t)*Math.cos(e),Math.cos(t)*Math.sin(e),Math.sin(t)]),o=(0,a.equatorToEcliptic)([-Math.sin(e),Math.cos(e),0]),l=i(n,o);return{north:n,prime:o.map((e,t)=>e*Math.cos(r)+l[t]*Math.sin(r))}}let h={sun:n.Body.Sun,mercury:n.Body.Mercury,venus:n.Body.Venus,earth:n.Body.Earth,moon:n.Body.Moon,mars:n.Body.Mars,jupiter:n.Body.Jupiter,saturn:n.Body.Saturn,uranus:n.Body.Uranus,neptune:n.Body.Neptune,pluto:n.Body.Pluto};function m(e,{lat:t,lon:r},a){let{north:n,prime:l}=c(e,a),s=i(n,l),[u,d,h,f]=[Math.cos(t*o),Math.sin(t*o),Math.cos(r*o),Math.sin(r*o)];return n.map((e,t)=>e*d+(l[t]*h+s[t]*f)*u)}function f(e,t){let n=(0,r.getBody)(e.parent??""),i=n&&(0,a.positionOf)(n.id,t);if(!i||!e.place)return null;let[l,s,u]=[...m(n,e.place,t)],[c=0,d=c,h=c]=n.facts.radiiKm??[n.facts.radiusKm],f=Math.min(c??0,d??0)*Math.cos(e.place.lat*o)**2+(h??0)*Math.sin(e.place.lat*o)**2;return[i[0]+l*f,i[1]+s*f,i[2]+u*f]}e.s(["axesOf",0,c,"outwardAt",0,m,"surfacePosition",0,f],28650);let p={days:0,eye:[0,0,0],unitsPerKm:1,pixelsPerTangent:1},g=new t.Quaternion().setFromEuler(new t.Euler(-Math.PI/2-t.MathUtils.degToRad(23.4392911),0,0));e.s(["SKY_TURN",0,g,"pixelRadius",0,(e,t)=>p.pixelsPerTangent*e*p.unitsPerKm/t,"shownPosition",0,function(e,t){let n=(0,r.getBody)(e);if(n?.place)return f(n,t);let o=(0,a.arrival)(e,t);return(0,a.positionOf)(o?o.world:e,t)},"solarFrame",0,p,"toScene",0,function(e,t){let{eye:r,unitsPerKm:a}=p;return t.set((e[0]-r[0])*a,(e[2]-r[2])*a,-(e[1]-r[1])*a)},"toSceneAxes",0,(e,t)=>t.set(e[0],e[2],-e[1])],19109)},61839,39875,85328,e=>{"use strict";var t=e.i(43476),r=e.i(71645),a=e.i(71753),n=e.i(90072),o=e.i(84955),i=e.i(78623),l=e.i(28650);let s=null;function u(){return s??=fetch("/textures/solar/rings.bin").then(e=>e.ok?e.arrayBuffer():Promise.reject(Error(`HTTP ${e.status} for the ring data`))).then(e=>{let t=new n.DataTexture(new Uint8Array(e),4096,3,n.RGBAFormat);return t.minFilter=t.magFilter=n.LinearFilter,t.needsUpdate=!0,t}).catch(e=>{throw s=null,e})}let c=`
  const int RING_TAPS = 8;
  float ringPlace(float u, float width, int k) { return clamp(u + width * ((float(k) + 0.5) / float(RING_TAPS) - 0.5), 0.0, 1.0); }
  float ringDepth(sampler2D rings, float u) { return texture2D(rings, vec2(u, 5.0 / 6.0)).r * 5.0; }
  float throughRings(sampler2D rings, float u, float width, float slant) {
    float through = 0.0;
    for (int k = 0; k < RING_TAPS; k++) through += exp(-ringDepth(rings, ringPlace(u, width, k)) / slant);
    return through / float(RING_TAPS);
  }
`;e.s(["RING_FROM_KM",0,72e3,"RING_SHADER",0,c,"RING_TO_KM",0,142e3,"loadRings",0,u],39875);var d=e.i(19109);let h=`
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
`,m=`
  uniform sampler2D uRings;
  uniform vec3 uSun;
  uniform vec3 uNormal;
  uniform vec2 uRadii; // Saturn's, at the equator and the pole, km
  varying vec3 vFromCentre;
  varying vec3 vToEye;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  ${c}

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
`,[f,p,g]=[new n.Vector3,new n.Vector3,new n.Vector3],v=new n.Vector3(0,1,0);function y(){let[e,,t]=(0,o.getBody)("saturn").facts.radiiKm,r=new n.RingGeometry(72e3,142e3,256,1);return r.rotateX(-Math.PI/2),{geometry:r,material:new n.ShaderMaterial({vertexShader:h,fragmentShader:m,uniforms:{uRings:{value:null},uScale:{value:1},uSun:{value:new n.Vector3},uNormal:{value:new n.Vector3},uRadii:{value:new n.Vector2(e,t)}},side:n.DoubleSide,transparent:!0,depthWrite:!1})}}e.s(["SaturnRings",0,function(){let e=(0,r.useRef)(null),n=(0,o.getBody)("saturn"),{geometry:s,material:c}=(0,r.useMemo)(y,[]);(0,r.useEffect)(()=>()=>{c.dispose(),s.dispose()},[c,s]);let h=(0,r.useRef)(!1);return(0,a.useFrame)(()=>{if(!e.current)return;e.current.visible=!1;let t=(0,i.positionOf)("saturn",d.solarFrame.days);!t||((0,d.toScene)(t,g),2>(0,d.pixelRadius)(142e3,g.length())||(h.current||(h.current=!0,u().then(e=>{c.uniforms.uRings.value=e}).catch(e=>console.warn("[SKYPORT] No ring data:",e))),c.uniforms.uRings.value&&((0,d.toSceneAxes)((0,l.axesOf)(n,d.solarFrame.days).north,f),(0,d.toSceneAxes)(t.map(e=>-e),p).normalize(),c.uniforms.uSun.value.copy(p),c.uniforms.uNormal.value.copy(f),c.uniforms.uScale.value=d.solarFrame.unitsPerKm,e.current.position.copy(g),e.current.quaternion.setFromUnitVectors(v,f),e.current.scale.setScalar(d.solarFrame.unitsPerKm),e.current.visible=!0)))}),(0,t.jsx)("mesh",{ref:e,geometry:s,material:c,frustumCulled:!1,visible:!1,renderOrder:2})},"createRings",0,y],61839);let x=`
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
`,w=`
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
    ${c}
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
`,b=new n.DataTexture(new Uint8Array([255,255,255,255]),1,1);b.needsUpdate=!0;let M={},S={color:[.105,.1,.095]},k={venus:{limb:.9,air:[.25,.24,.2],color:[.4,.389,.371]},earth:{limb:.85,air:[.25,.5,1]},mars:{limb:.7,air:[.16,.12,.09]},jupiter:{limb:.9},saturn:{limb:.85},uranus:{limb:.85,air:[.05,.1,.12]},neptune:{limb:.85,air:[.05,.09,.16]},titan:{limb:.9,air:[.3,.2,.07],color:[.31,.236,.055]},pluto:{air:[.02,.03,.05]}};function N(e){let t=(0,o.radiusKm)(e)??1,[r,a,i]=e.facts.radiiKm??[t,t,t];return new n.Vector3(r,i,a)}let R=new Map,[T,A,E]=[new n.Vector3,new n.Vector3,new n.Vector3],P=new n.Matrix4;e.s(["halfAxesOf",0,N,"lightWorld",0,function(e,t,r,a){let n=(0,i.positionOf)(t.id,r);if(!n)return;let s=(0,l.axesOf)(t,r);(0,d.toSceneAxes)(s.north,T),(0,d.toSceneAxes)(s.prime,A),E.crossVectors(A,T),P.makeBasis(A,T,E),a.setFromRotationMatrix(P);let u=N(t),c=Math.max(u.x,u.y,u.z),{uniforms:h}=e;h.uTurn.value.setFromMatrix4(P),h.uShape.value.copy(u).divideScalar(c),(0,d.toSceneAxes)(n.map(e=>-e),h.uSun.value).normalize(),h.uSunAngle.value=695700/Math.hypot(...n),"saturn"===t.id&&(h.uRingNormal.value.copy(T),h.uRingSpan.value.set(72e3/c,142e3/c)),function(e,t,r,a,n){let l,s=0,u=Math.hypot(...r);for(let c of((l=R.get(t.id))||(l=[...t.parent?[(0,o.getBody)(t.parent)]:[],...(0,o.moonsOf)(t.id)],R.set(t.id,l)),l)){if(4===s)break;let t=(0,i.positionOf)(c.id,n);if(!t)continue;let l=t.map((e,t)=>e-r[t]),h=-(l[0]*r[0]+l[1]*r[1]+l[2]*r[2])/u,m=Math.sqrt(Math.max(0,Math.hypot(...l)**2-h**2)),f=(0,o.radiusKm)(c);h<=0||m>a+f+695700*h/u||((0,d.toSceneAxes)(l,E).divideScalar(a),e.uShadows.value[s++].set(E.x,E.y,E.z,f/a))}e.uShadowCount.value=s}(h,t,n,c,r)},"surfaceOf",0,function(e){var t;let r=k[e.id]??("comet"===e.kind?S:M),a=(t="earth"===e.id?"earth":"saturn"===e.id?"ringed":"plain",new n.ShaderMaterial({vertexShader:x,fragmentShader:w,defines:"earth"===t?{EARTH:""}:"ringed"===t?{RINGED:""}:{},uniforms:{uTurn:{value:new n.Matrix3},uShape:{value:new n.Vector3(1,1,1)},uMap:{value:b},uHasMap:{value:0},uColor:{value:new n.Color(.3,.3,.3)},uSun:{value:new n.Vector3(1,0,0)},uSunAngle:{value:.0046},uLimb:{value:.6},uAir:{value:new n.Color(0,0,0)},uShadows:{value:Array.from({length:4},()=>new n.Vector4)},uShadowCount:{value:0},uNight:{value:.004},..."earth"===t&&{uMasks:{value:b}},..."ringed"===t&&{uRings:{value:b},uRingNormal:{value:new n.Vector3(0,1,0)},uRingSpan:{value:new n.Vector2(1,2)}}}})),{uniforms:o}=a;return o.uLimb.value=r.limb??.6,r.air&&o.uAir.value.setRGB(...r.air),r.color?o.uColor.value.setRGB(...r.color):o.uColor.value.set(e.color).multiplyScalar(.45),a}],85328)},95571,e=>{"use strict";var t=e.i(90072);let r=new Map;e.s(["loadMap",0,function(e,a){let n=e.startsWith("/")?e:`/textures/solar/${e}.webp`,o=r.get(n);return o||((o=new t.TextureLoader().loadAsync(n).then(r=>(r.colorSpace=e.includes("masks")?t.NoColorSpace:t.SRGBColorSpace,r.wrapS=t.RepeatWrapping,r.anisotropy=a,r))).catch(()=>r.delete(n)),r.set(n,o)),o}])},94908,e=>{"use strict";let t=(0,e.i(75254).default)("compass",[["path",{d:"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z",key:"9ktpf1"}],["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}]]);e.s(["Compass",0,t],94908)},26827,e=>{"use strict";var t=e.i(43476);e.s(["FactTable",0,function({rows:e}){return(0,t.jsx)("dl",{className:"text-xs",children:e.map(([e,r])=>(0,t.jsxs)("div",{className:"flex justify-between gap-4 py-1.5 border-b border-white/5",children:[(0,t.jsx)("dt",{className:"text-muted-foreground flex-shrink-0 max-w-[45%]",children:e}),(0,t.jsx)("dd",{className:"text-right text-foreground tabular-nums",children:r})]},e))})}])},27407,e=>{"use strict";var t=e.i(90072);e.s(["listenForOrbitGestures",0,function(e,{turn:r,zoom:a,shift:n=(e,t)=>r(e/2,t/2)}){let o=new Map,i=()=>{let[e,t]=[...o.values()];return Math.hypot(e.x-t.x,e.y-t.y)},l=new AbortController,{signal:s}=l,u=e=>{o.delete(e.pointerId)};return e.style.touchAction="none",e.addEventListener("pointerdown",t=>{e.setPointerCapture(t.pointerId),o.set(t.pointerId,{x:t.clientX,y:t.clientY})},{signal:s}),e.addEventListener("pointermove",e=>{let t=o.get(e.pointerId);if(!t)return;let l=2===o.size?i():0;o.set(e.pointerId,{x:e.clientX,y:e.clientY});let[s,u]=[e.clientX-t.x,e.clientY-t.y];1===o.size?2===e.buttons||e.shiftKey?n(s,u):r(s,u):2===o.size&&(a((l/Math.max(1,i()))**1.5),n(s,u))},{signal:s}),e.addEventListener("pointerup",u,{signal:s}),e.addEventListener("pointercancel",u,{signal:s}),e.addEventListener("contextmenu",e=>e.preventDefault(),{signal:s}),e.addEventListener("wheel",e=>{e.preventDefault();let r=e.deltaMode===WheelEvent.DOM_DELTA_LINE?16*e.deltaY:e.deltaY;a(Math.exp(.0022*t.MathUtils.clamp(r,-240,240)))},{passive:!1,signal:s}),window.addEventListener("keydown",e=>{e.target!==document.body||({ArrowLeft:()=>r(-30,0),ArrowRight:()=>r(30,0),ArrowUp:()=>r(0,30),ArrowDown:()=>r(0,-30),"+":()=>a(.7),"=":()=>a(.7),"-":()=>a(1.4)})[e.key]?.()},{signal:s}),()=>l.abort()}])},19679,e=>{"use strict";var t=e.i(43476);let r="flex items-center gap-1.5 glass-panel rounded px-2.5 py-2 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap";e.s(["TOOLBAR_BUTTON",0,r,"ToolbarMenu",0,function({label:e,icon:a,isOpen:n,onToggle:o,width:i="sm:w-80",children:l}){return(0,t.jsxs)("div",{className:"sm:relative",children:[(0,t.jsxs)("button",{onClick:o,"aria-expanded":n,className:`${r} ${n?"!text-foreground":""}`,children:[a," ",e]}),n&&(0,t.jsx)("div",{className:`absolute top-full left-0 right-0 sm:right-auto ${i} mt-2 max-h-[min(60dvh,30rem)] glass-panel rounded flex flex-col !bg-[#0a0a0f]/95 z-40`,children:l})]})}])},1426,23783,39577,95494,e=>{"use strict";let t={file:"apollo-lm",size:[9.4,7.3],leftBehind:{file:"apollo-lm-descent",size:[9.4,3.2]},heading:270},r={file:"lunar-rover",size:[3.7,2.1],note:"3D model by Alex Maietta (CC0), made after NASA’s handbook of the rover."},a={file:"mer",size:[2.3,1.6]},n={file:"viking-lander",size:[3.9,2.1]},o=(e,t)=>({file:e,size:t,note:"No exact 3D model of it is public. This one was built for SkyPort from its published size and from photos: the shape is right, small fittings are simplified."}),i=o("surveyor",[4.2,3]),l=o("change",[4.8,2.8]),s=o("yutu",[3.1,1.5]),u=o("luna-sampler",[4.1,2]),c=o("luna-ramps",[6.3,1.6]),d={"apollo-11-lm":t,"apollo-12-lm":t,"apollo-14-lm":t,"apollo-15-lm":t,"apollo-16-lm":t,"apollo-17-lm":t,"lrv-apollo-15":r,"lrv-apollo-16":r,"lrv-apollo-17":r,"vikram-chandrayaan-3":{file:"vikram",size:[4.6,3.1],note:"Simplified 3D model by Space Curiosity (CC BY 4.0)."},"luna-16":u,"luna-20":u,"luna-24":u,"luna-17":c,"luna-21":c,"lunokhod-1":o("lunokhod-1",[4.4,1.9]),"lunokhod-2":o("lunokhod-2",[4.4,1.9]),"pragyan-chandrayaan-3":{file:"pragyan",size:[.95,.9],note:"Simplified 3D model by sohamr.sr (CC BY 4.0)."},"surveyor-3":i,"surveyor-7":i,"change-3":l,"change-4":l,yutu:s,"yutu-2":s,curiosity:{file:"curiosity",size:[3.9,2.2]},perseverance:{file:"perseverance",size:[4.1,2.2]},spirit:a,opportunity:a,insight:{file:"insight",size:[6.1,2.2]},zhurong:o("zhurong",[3,1.85]),"viking-1":n,"viking-2":n};e.s(["LANDED_MODELS",0,d],1426);var h=e.i(78623);let m=(e,t=0)=>e.toLocaleString("en-US",{maximumFractionDigits:t,minimumFractionDigits:0});function f(e){let[,t,r]=e.slice(0,10).split("-");return new Date(e.slice(0,10)).toLocaleDateString("en-GB",{...r&&{day:"numeric"},...t&&{month:"long"},year:"numeric",timeZone:"UTC"})}let p=e=>e<1e4?`${m(e,+(e<10))} kg`:`${m(e/1e3,1)} tonnes`,g=(e,t)=>`${m(Math.abs(e),4)}\xb0 ${e<0?"S":"N"}, ${m(Math.abs(t),4)}\xb0 ${t<0?"W":"E"}`;e.s(["formatAu",0,e=>`${m(e/h.AU_KM,e<10*h.AU_KM?3:2)} AU`,"formatCoordinates",0,g,"formatDate",0,f,"formatDays",0,function(e){let t=Math.abs(e);if(t<2)return`${m(24*t,2)} hours`;if(t<800)return`${m(t,2*(t<100))} days`;let r=t/365.25;return`${m(r,+(r<100))} years`},"formatKilograms",0,p,"formatKm",0,function(e){return e<1?`${m(1e3*e)} m`:e<100?`${m(e,1)} km`:e<1e6?`${m(Number(e.toPrecision(6)))} km`:e<1e9?`${m(e/1e6,e<1e8?2:1)} million km`:`${m(e/1e9,3)} billion km`},"formatLightTime",0,function(e){let t=e/299792.458;return t<60?`${m(t,1)} s`:t<3600?`${Math.floor(t/60)} min ${Math.round(t%60)} s`:`${Math.floor(t/3600)} h ${Math.round(t%3600/60)} min`},"formatLightYears",0,e=>e<1e6?`${m(e)} light-years`:`${m(e/1e6,1)} million light-years`,"formatMass",0,function(e){let[t,r]=e.toExponential(2).split("e");return`${t} \xd7 10${[...String(Number(r))].map(e=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(e)]).join("")} kg`},"formatNumber",0,m,"formatSkyWidth",0,function(e){let t=e/31,r=e<60?`${m(e,+(e<10))} arcminutes`:`${m(e/60,1)}\xb0`;return`${r}, ${m(t,t<.2?2:1)} \xd7 the full Moon`}],23783);var v=e.i(43476),y=e.i(78917),x=e.i(37727),w=e.i(26827),b=e.i(41164),M=e.i(59395),S=e.i(2660),k=e.i(84955),N=e.i(71645);let R=null;function T(e){let[t,r]=(0,N.useState)(null);return(0,N.useEffect)(()=>{let t=!1;return(R??=fetch("/data/solar/craft-details.json").then(e=>{if(!e.ok)throw Error(`HTTP ${e.status}`);return e.json()}).catch(e=>{throw R=null,e})).then(a=>{t||r({id:e,details:a[e]??null})}).catch(e=>console.warn("[SKYPORT] Facts about spacecraft unavailable:",e)),()=>{t=!0}},[e]),t?.id===e?t.details:null}e.s(["useCraftDetails",0,T],39577);let A={lander:"LANDER",rover:"ROVER",impact:"CRASHED ON PURPOSE","orbiter-crash":"CRASH SITE","rocket-stage":"ROCKET STAGE",probe:"PROBE",aircraft:"HELICOPTER",balloon:"BALLOON"};e.s(["LandedPanel",0,function({body:e,onClose:t,children:r}){let a=T(e.id),n=(0,k.getBody)(e.parent);return(0,v.jsxs)(M.SidePanel,{label:e.name,borderColor:e.color,children:[(0,v.jsxs)("header",{className:"flex items-start justify-between gap-3 p-4 border-b border-white/10",children:[(0,v.jsxs)("div",{children:[(0,v.jsxs)("div",{className:"text-[10px] font-mono",style:{color:e.color},children:[a?.stillThere===!1?"CAME DOWN HERE ON":`${a?.what?A[a.what]:"SPACECRAFT"} ON`," ","moon"===n.id?"THE MOON":n.name.toUpperCase()]}),(0,v.jsx)("h2",{className:"font-vt323 text-3xl leading-none mt-1 text-foreground",children:a?.fullName?.replace(/"([^"]+)"/g,"“$1”")??e.name})]}),(0,v.jsxs)("div",{className:"flex items-center gap-2 font-mono text-[11px]",children:[(0,v.jsx)(b.ShareButton,{title:e.name,getLink:S.getPlaceLink,className:"p-1.5"}),(0,v.jsx)("button",{onClick:t,"aria-label":"Close",className:"p-2 -m-1 text-muted-foreground hover:text-foreground",children:(0,v.jsx)(x.X,{className:"w-5 h-5"})})]})]}),(0,v.jsxs)("div",{className:"flex-1 overflow-y-auto p-4 space-y-4 font-mono",children:[a&&(0,v.jsxs)(v.Fragment,{children:[(0,v.jsx)("p",{className:"text-[13px] leading-relaxed text-foreground/90 font-sans",children:a.about}),"certain"!==a.reached&&(0,v.jsx)("p",{className:"text-xs text-[#FFB300]",children:"Nobody saw it arrive: that it is here is worked out from its orbit."}),!n.facts.poleRaDec&&(0,v.jsxs)("p",{className:"text-xs text-muted-foreground",children:[n.name," is drawn without its real spin, so the spot may be on its other side right now."]}),(0,v.jsx)(w.FactTable,{rows:function({landed:e,ended:t,isWorking:r,country:a,agency:n,massKg:o,drivenKm:i,positionMetres:l,stillThere:s},{lat:u,lon:c}){return[["Arrived",e&&f(e)],["Mission",r?"Still working":t===e?"Ended on arrival":t&&`Ended ${f(t)}`],["From",a],["Built by",n],["Mass",null!==o&&p(o)],["Driven",void 0!==i&&`${m(i,2)} km`],["Place",g(u,c)],["There today",!1===s&&"No"],["Place is","number"==typeof l&&(l<100?"known to within 100 m":l<1e3?`within about ${l} m`:`within about ${m(l/1e3)} km`)]].filter(e=>!!e[1])}(a,e.place)})]}),r,a&&(0,v.jsx)("footer",{className:"text-[10px] text-muted-foreground leading-relaxed space-y-1 pt-1",children:a.sources.map(({name:e,url:t})=>(0,v.jsx)("p",{children:(0,v.jsxs)("a",{href:t,target:"_blank",rel:"noopener noreferrer",className:"text-[#00D4FF] hover:underline",children:[e," ",(0,v.jsx)(y.ExternalLink,{className:"w-3 h-3 inline"})]})},t))})]})]})}],95494)}]);