(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,7851,73478,e=>{"use strict";let t=e=>e.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().trim();class r{names;cities;zones;countries=new Intl.DisplayNames(["en"],{type:"region"});constructor({zones:e,cities:r,aliases:a}){this.zones=e,this.cities=r;const n=a.map(([e,a])=>({text:t(e),row:r[a]}));this.names=[...n,...r.map(e=>({text:t(e[0]),row:e}))]}search(e,r){let a=t(e);return a?[...new Set([...this.names.filter(e=>e.text===a),...this.names.filter(e=>e.text.startsWith(a)),...this.names.filter(e=>e.text.includes(` ${a}`))].map(e=>e.row))].slice(0,r).map(e=>this.toCity(e)):[]}nearest(e,t){let r=Math.cos(e*Math.PI/180),a=([,,a,n])=>{let o=Math.abs(n-t);return 111.2*Math.hypot(a-e,Math.min(o,360-o)*r)},n=this.cities.find(e=>25>a(e));return this.toCity(n??this.cities.reduce((e,t)=>a(t)<a(e)?t:e))}toCity([e,t,r,a,n,o]){let i=this.countries.of(t)??t;return{name:e,place:o?`${o}, ${i}`:i,lat:r,lon:a,timeZone:this.zones[n]}}}let a=null;e.s(["loadCityIndex",0,function(){return a??=fetch("/data/cities.json").then(e=>{if(!e.ok)throw Error(`HTTP ${e.status}`);return e.json()}).then(e=>new r(e)).catch(e=>(console.warn("[SKYPORT] City list not available:",e),a=null,null))}],7851);var n=e.i(48387),o=e.i(53457);async function i(){let e=(0,n.loadCatalog)(),t=(0,o.initializeTLEs)().catch(e=>console.error("[SKYPORT] Initialization failed:",e));await Promise.race([t,new Promise(e=>setTimeout(e,3e3))]),await Promise.race([t,e])}e.s(["loadFirstOrbits",0,i],73478)},78623,e=>{"use strict";var t=e.i(71645),r=e.i(96888);function a(e,t){let r=e%(2*Math.PI),a=r+t*Math.sin(r);for(let e=0;e<12;e++){let e=(a-t*Math.sin(a)-r)/(1-t*Math.cos(a));if(a-=e,1e-12>Math.abs(e))break}return a}let n=({from:e,step:t,at:r})=>e+t*(r.length-1);function o(e,t){let r=e.find(({t:e})=>t>=e[0]&&t<=e[e.length-1]);return r?{center:r.center,r:function({t:e,r:t,v:r},a,n){let o=e[a+1]-e[a],i=(n-e[a])/o,[l,u]=[i*i,i*i*i],[s,c,h,f]=[2*u-3*l+1,u-2*l+i,3*l-2*u,u-l],d=86400*o,[m,p]=[3*a,3*a+3];return[0,1,2].map(e=>s*t[m+e]+c*d*r[m+e]+h*t[p+e]+f*d*r[p+e])}(r,function(e,t){let[r,a]=[0,e.length-1];for(;a-r>1;){let n=r+a>>1;e[n]<=t?r=n:a=n}return r}(r.t,t),t)}:null}var i=e.i(84955);async function l(e="https://raw.githubusercontent.com/divyaman777/SkyPortWebApp/spacecraft-paths/paths.json"){if(!e)return null;try{let t=await fetch(e,{signal:AbortSignal.timeout(1e4)});if(!t.ok)throw Error(`HTTP ${t.status}`);let r=await t.json();if(!r?.generatedAt||!r.tracks||!r.orbiters)throw Error("the file is not complete");return r}catch(t){return console.warn(`[SKYPORT] Refreshed spacecraft paths not available from ${e}:`,t),null}}e.i(47167);let u=e=>Math.max(...e.map(({t:e})=>e[e.length-1])),s=(e,t)=>{var r;return[...t,...(r=Math.min(...t.map(({t:e})=>e[0])),e.filter(({t:e})=>e[0]<r).map(({center:e,t,r:a,v:n})=>{let o=t.findIndex(e=>e>=r),i=-1===o?t.length:o+1;return{center:e,t:t.slice(0,i),r:a.slice(0,3*i),v:n.slice(0,3*i)}}))]},c=Math.PI/180*23.4392911,[h,f]=[Math.cos(c),Math.sin(c)],d=([e,t,r])=>[e,t*h+r*f,r*h-t*f],m=({x:e,y:t,z:r})=>d([149597870.7*e,149597870.7*t,149597870.7*r]),p={mercury:r.Body.Mercury,venus:r.Body.Venus,earth:r.Body.Earth,mars:r.Body.Mars,jupiter:r.Body.Jupiter,saturn:r.Body.Saturn,uranus:r.Body.Uranus,neptune:r.Body.Neptune,pluto:r.Body.Pluto},g=["io","europa","ganymede","callisto"],v={moons:{},tracks:{},orbiters:{}},y=new Set;function w(e){v=e,C.clear(),y.forEach(e=>e())}async function M(e){let t=await fetch(e);if(!t.ok)throw Error(`HTTP ${t.status} for ${e}`);return t.json()}async function S(){let e=l(),[[t,r,a],o]=await Promise.all([Promise.all(["moons","tracks","orbiters"].map(e=>M(`/data/solar/${e}.json`))),Promise.race([e,new Promise(e=>setTimeout(e,2500,null))])]),i={tracks:r.generatedAt,orbiters:a.made},c=(e,t)=>t?{...e,...function(e,t,r){let a={...e.tracks};for(let[n,o]of Object.entries(t.tracks)){let i=e.tracks[n];i&&(t.generatedAt>r.tracks||u(o)>u(i))&&(a[n]=s(i,o))}let o={...e.orbiters};for(let[a,i]of Object.entries(t.orbiters)){let l=e.orbiters[a];l&&(t.generatedAt>r.orbiters||n(i)>n(l))&&(o[a]=i)}return{tracks:a,orbiters:o}}(e,t,i)}:e;w(c({moons:t.orbits,tracks:r.tracks,orbiters:a.orbiters},o)),o||e.then(e=>{e&&w(c(v,e))})}let x=null;function b(){return x??=S().catch(e=>{throw x=null,e})}let R=null,T=Date.UTC(2e3,0,1,12),k=e=>(Date.parse(e)-T)/864e5,P=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],A=[0,0,0];function N(e,t){let n=r.AstroTime.FromTerrestrialTime(t);if("moon"===e)return m(r.GeoMoon(n));if(g.includes(e))return m(r.JupiterMoons(n)[e]);if(e in v.moons)return function(e,t){let{a:r,e:n,i:o}=e,i=e.node[0]+e.node[1]*t,l=e.peri[0]+e.peri[1]*t,u=e.lon[0]+e.lon[1]*t;for(let[r,a,n]of e.waves)u+=r*Math.sin(a*t+n);let s=a(u-l,n),c=r*(Math.cos(s)-n),h=r*Math.sqrt(1-n*n)*Math.sin(s),[f,d]=[Math.cos(l-i),Math.sin(l-i)],m=c*f-h*d,p=c*d+h*f,[g,v,y,w]=[Math.cos(i),Math.sin(i),Math.cos(o),Math.sin(o)],M=m*g-p*v*y,S=m*v+p*g*y,x=p*w,[b,R]=e.pole,[T,k,P,A]=[Math.sin(R),Math.cos(R),Math.cos(b),Math.sin(b)],N=M*T+x*k;return[N*P-S*A,N*A+S*P,x*T-M*k]}(v.moons[e],t);if(e in v.orbiters)return function(e,t){let r=(t-e.from)/e.step;if(!(r>=0)||r>e.at.length-1)return null;let n=Math.min(e.at.length-2,Math.floor(r)),[o,i]=[e.at[n],e.at[n+1]],[l,u,s,c,h,f]=o.map((e,t)=>e+(i[t]-e)*(r-n)),d=f+e.rate*(t-e.from),m=Math.hypot(u,s),p=Math.atan2(u,s),g=a(d-p,m),v=l*(Math.cos(g)-m),y=l*Math.sqrt(1-m*m)*Math.sin(g),[w,M]=[Math.cos(p),Math.sin(p)],[S,x]=[v*w-y*M,v*M+y*w],b=1/(1+c*c+h*h),R=[(1-c*c+h*h)*b,2*c*h*b,-2*c*b],T=[2*c*h*b,(1+c*c-h*h)*b,2*h*b];return[S*R[0]+x*T[0],S*R[1]+x*T[1],S*R[2]+x*T[2]]}(v.orbiters[e],t);let i=e in v.tracks?o(v.tracks[e],t):null;return i&&i.center===D(e,t)?i.r:null}function B(e,t){if("sun"===e)return A;if(e in p)return m(r.HelioVector(p[e],r.AstroTime.FromTerrestrialTime(t)));let a=D(e,t);if(a){let[r,n]=[E(a,t),N(e,t)];return r&&n&&P(r,n)}if(!(e in v.tracks))return null;let n=o(v.tracks[e],t);if(n){let e=E(n.center,t);return e&&P(e,n.r)}return null}let C=new Map,_=NaN;function E(e,t){t!==_&&(C.clear(),_=t);let r=C.get(e);if(void 0!==r)return r;let a=B(e,t);return _===t&&C.set(e,a),a}function F(e,t){let r=(0,i.getBody)(e)?.inOrbit;return!r||t<k(r.since)||r.until&&t>k(r.until)?null:r}let D=(e,t)=>(0,i.getBody)(e)?.parent??F(e,t)?.world??null,O=1/1440;e.s(["AU_KM",0,149597870.7,"arrival",0,function(e,t){let r=F(e,t);return r&&!N(e,t)?{world:r.world,note:`In orbit around ${(0,i.getBody)(r.world).name}`}:null},"arrivalDay",0,function(e){let t=(0,i.getBody)(e)?.inOrbit;return t?k(t.since):null},"dateOfDays",0,e=>new Date(T+864e5*e),"distanceKm",0,(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2]),"equatorToEcliptic",0,d,"hostOf",0,D,"loadPastTracks",0,function(){return R??=Promise.all([b(),M("/data/solar/past-tracks.json")]).then(([,e])=>w({...v,tracks:{...v.tracks,...e.tracks}})).catch(e=>{throw R=null,e})},"loadSolarData",0,b,"nearbyWorld",0,function(e,t){let r=F(e,t);if(r)return N(e,t)&&r.world;let a=e in v.tracks?o(v.tracks[e],t)?.center:void 0;return a&&"sun"!==a?a:null},"offsetFromHost",0,N,"positionOf",0,E,"recordedSpan",0,function(e){let t=v.tracks[e];return t?[Math.min(...t.map(({t:e})=>e[0])),u(t)]:null},"terrestrialDays",0,e=>r.MakeTime(e).tt,"useSolarData",0,()=>(0,t.useSyncExternalStore)(e=>(y.add(e),()=>{y.delete(e)}),()=>v,()=>v),"velocityOf",0,function(e,t){let r=D(e,t),a=t=>r?N(e,t):B(e,t),[n,o]=[a(t-O),a(t+O)];return n&&o?[0,1,2].map(e=>(o[e]-n[e])/120):null}],78623)},19109,28650,e=>{"use strict";var t=e.i(90072),r=e.i(84955),a=e.i(78623),n=e.i(96888);let o=Math.PI/180,i=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],l=[0,0,1],u=new Map,s=NaN;function c(e,t){t!==s&&(u.clear(),s=t);let r=u.get(e.id);if(r)return r;let c=function(e,t){if(e.id in f)return function(e,t){let{ra:r,dec:a,spin:i}=n.RotationAxis(e,n.AstroTime.FromTerrestrialTime(t));return h(15*r*o,a*o,i%360*o)}(f[e.id],t);let{poleRaDec:r,spinDeg:u}=e.facts;if(!r)return{north:l,prime:[1,0,0]};let[s,c]=u??[0,0],d=h(r[0]*o,r[1]*o,(s+c*t)%360*o);if(e.parent){let{north:r}=d,n=(0,a.offsetFromHost)(e.id,t);if(n){var m;let e,t=(e=Math.hypot(...m=i(r,[-n[0],-n[1],-n[2]])),[m[0]/e,m[1]/e,m[2]/e]);return{north:r,prime:i(t,r)}}}return d}(e,t);return u.set(e.id,c),c}function h(e,t,r){let n=(0,a.equatorToEcliptic)([Math.cos(t)*Math.cos(e),Math.cos(t)*Math.sin(e),Math.sin(t)]),o=(0,a.equatorToEcliptic)([-Math.sin(e),Math.cos(e),0]),l=i(n,o);return{north:n,prime:o.map((e,t)=>e*Math.cos(r)+l[t]*Math.sin(r))}}let f={sun:n.Body.Sun,mercury:n.Body.Mercury,venus:n.Body.Venus,earth:n.Body.Earth,moon:n.Body.Moon,mars:n.Body.Mars,jupiter:n.Body.Jupiter,saturn:n.Body.Saturn,uranus:n.Body.Uranus,neptune:n.Body.Neptune,pluto:n.Body.Pluto};function d(e,{lat:t,lon:r},a){let{north:n,prime:l}=c(e,a),u=i(n,l),[s,h,f,m]=[Math.cos(t*o),Math.sin(t*o),Math.cos(r*o),Math.sin(r*o)];return n.map((e,t)=>e*h+(l[t]*f+u[t]*m)*s)}function m(e,t){let n=(0,r.getBody)(e.parent??""),i=n&&(0,a.positionOf)(n.id,t);if(!i||!e.place)return null;let[l,u,s]=[...d(n,e.place,t)],[c=0,h=c,f=c]=n.facts.radiiKm??[n.facts.radiusKm],m=Math.min(c??0,h??0)*Math.cos(e.place.lat*o)**2+(f??0)*Math.sin(e.place.lat*o)**2;return[i[0]+l*m,i[1]+u*m,i[2]+s*m]}e.s(["axesOf",0,c,"outwardAt",0,d,"surfacePosition",0,m],28650);let p={days:0,eye:[0,0,0],unitsPerKm:1,pixelsPerTangent:1},g=new t.Quaternion().setFromEuler(new t.Euler(-Math.PI/2-t.MathUtils.degToRad(23.4392911),0,0));e.s(["SKY_TURN",0,g,"pixelRadius",0,(e,t)=>p.pixelsPerTangent*e*p.unitsPerKm/t,"shownPosition",0,function(e,t){let n=(0,r.getBody)(e);if(n?.place)return m(n,t);let o=(0,a.arrival)(e,t);return(0,a.positionOf)(o?o.world:e,t)},"solarFrame",0,p,"toScene",0,function(e,t){let{eye:r,unitsPerKm:a}=p;return t.set((e[0]-r[0])*a,(e[2]-r[2])*a,-(e[1]-r[1])*a)},"toSceneAxes",0,(e,t)=>t.set(e[0],e[2],-e[1])],19109)},95571,e=>{"use strict";var t=e.i(90072);let r=new Map;e.s(["loadMap",0,function(e,a){let n=e.startsWith("/")?e:`/textures/solar/${e}.webp`,o=r.get(n);return o||((o=new t.TextureLoader().loadAsync(n).then(r=>(r.colorSpace=e.includes("masks")?t.NoColorSpace:t.SRGBColorSpace,r.wrapS=t.RepeatWrapping,r.anisotropy=a,r))).catch(()=>r.delete(n)),r.set(n,o)),o}])},61839,39875,85328,e=>{"use strict";var t=e.i(43476),r=e.i(71645),a=e.i(71753),n=e.i(90072),o=e.i(84955),i=e.i(78623),l=e.i(28650);let u=null;function s(){return u??=fetch("/textures/solar/rings.bin").then(e=>e.ok?e.arrayBuffer():Promise.reject(Error(`HTTP ${e.status} for the ring data`))).then(e=>{let t=new n.DataTexture(new Uint8Array(e),4096,3,n.RGBAFormat);return t.minFilter=t.magFilter=n.LinearFilter,t.needsUpdate=!0,t}).catch(e=>{throw u=null,e})}let c=`
  const int RING_TAPS = 8;
  float ringPlace(float u, float width, int k) { return clamp(u + width * ((float(k) + 0.5) / float(RING_TAPS) - 0.5), 0.0, 1.0); }
  float ringDepth(sampler2D rings, float u) { return texture2D(rings, vec2(u, 5.0 / 6.0)).r * 5.0; }
  float throughRings(sampler2D rings, float u, float width, float slant) {
    float through = 0.0;
    for (int k = 0; k < RING_TAPS; k++) through += exp(-ringDepth(rings, ringPlace(u, width, k)) / slant);
    return through / float(RING_TAPS);
  }
`;e.s(["RING_FROM_KM",0,72e3,"RING_SHADER",0,c,"RING_TO_KM",0,142e3,"loadRings",0,s],39875);var h=e.i(19109);let f=`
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
`,d=`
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
`,[m,p,g]=[new n.Vector3,new n.Vector3,new n.Vector3],v=new n.Vector3(0,1,0);function y(){let[e,,t]=(0,o.getBody)("saturn").facts.radiiKm,r=new n.RingGeometry(72e3,142e3,256,1);return r.rotateX(-Math.PI/2),{geometry:r,material:new n.ShaderMaterial({vertexShader:f,fragmentShader:d,uniforms:{uRings:{value:null},uScale:{value:1},uSun:{value:new n.Vector3},uNormal:{value:new n.Vector3},uRadii:{value:new n.Vector2(e,t)}},side:n.DoubleSide,transparent:!0,depthWrite:!1})}}e.s(["SaturnRings",0,function(){let e=(0,r.useRef)(null),n=(0,o.getBody)("saturn"),{geometry:u,material:c}=(0,r.useMemo)(y,[]);(0,r.useEffect)(()=>()=>{c.dispose(),u.dispose()},[c,u]);let f=(0,r.useRef)(!1);return(0,a.useFrame)(()=>{if(!e.current)return;e.current.visible=!1;let t=(0,i.positionOf)("saturn",h.solarFrame.days);!t||((0,h.toScene)(t,g),2>(0,h.pixelRadius)(142e3,g.length())||(f.current||(f.current=!0,s().then(e=>{c.uniforms.uRings.value=e}).catch(e=>console.warn("[SKYPORT] No ring data:",e))),c.uniforms.uRings.value&&((0,h.toSceneAxes)((0,l.axesOf)(n,h.solarFrame.days).north,m),(0,h.toSceneAxes)(t.map(e=>-e),p).normalize(),c.uniforms.uSun.value.copy(p),c.uniforms.uNormal.value.copy(m),c.uniforms.uScale.value=h.solarFrame.unitsPerKm,e.current.position.copy(g),e.current.quaternion.setFromUnitVectors(v,m),e.current.scale.setScalar(h.solarFrame.unitsPerKm),e.current.visible=!0)))}),(0,t.jsx)("mesh",{ref:e,geometry:u,material:c,frustumCulled:!1,visible:!1,renderOrder:2})},"createRings",0,y],61839);let w=`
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
`,M=`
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
`,S=new n.DataTexture(new Uint8Array([255,255,255,255]),1,1);S.needsUpdate=!0;let x={},b={color:[.105,.1,.095]},R={venus:{limb:.9,air:[.25,.24,.2],color:[.4,.389,.371]},earth:{limb:.85,air:[.25,.5,1]},mars:{limb:.7,air:[.16,.12,.09]},jupiter:{limb:.9},saturn:{limb:.85},uranus:{limb:.85,air:[.05,.1,.12]},neptune:{limb:.85,air:[.05,.09,.16]},titan:{limb:.9,air:[.3,.2,.07],color:[.31,.236,.055]},pluto:{air:[.02,.03,.05]}};function T(e){let t=(0,o.radiusKm)(e)??1,[r,a,i]=e.facts.radiiKm??[t,t,t];return new n.Vector3(r,i,a)}let k=new Map,[P,A,N]=[new n.Vector3,new n.Vector3,new n.Vector3],B=new n.Matrix4;e.s(["halfAxesOf",0,T,"lightWorld",0,function(e,t,r,a){let n=(0,i.positionOf)(t.id,r);if(!n)return;let u=(0,l.axesOf)(t,r);(0,h.toSceneAxes)(u.north,P),(0,h.toSceneAxes)(u.prime,A),N.crossVectors(A,P),B.makeBasis(A,P,N),a.setFromRotationMatrix(B);let s=T(t),c=Math.max(s.x,s.y,s.z),{uniforms:f}=e;f.uTurn.value.setFromMatrix4(B),f.uShape.value.copy(s).divideScalar(c),(0,h.toSceneAxes)(n.map(e=>-e),f.uSun.value).normalize(),f.uSunAngle.value=695700/Math.hypot(...n),"saturn"===t.id&&(f.uRingNormal.value.copy(P),f.uRingSpan.value.set(72e3/c,142e3/c)),function(e,t,r,a,n){let l,u=0,s=Math.hypot(...r);for(let c of((l=k.get(t.id))||(l=[...t.parent?[(0,o.getBody)(t.parent)]:[],...(0,o.moonsOf)(t.id)],k.set(t.id,l)),l)){if(4===u)break;let t=(0,i.positionOf)(c.id,n);if(!t)continue;let l=t.map((e,t)=>e-r[t]),f=-(l[0]*r[0]+l[1]*r[1]+l[2]*r[2])/s,d=Math.sqrt(Math.max(0,Math.hypot(...l)**2-f**2)),m=(0,o.radiusKm)(c);f<=0||d>a+m+695700*f/s||((0,h.toSceneAxes)(l,N).divideScalar(a),e.uShadows.value[u++].set(N.x,N.y,N.z,m/a))}e.uShadowCount.value=u}(f,t,n,c,r)},"surfaceOf",0,function(e){var t;let r=R[e.id]??("comet"===e.kind?b:x),a=(t="earth"===e.id?"earth":"saturn"===e.id?"ringed":"plain",new n.ShaderMaterial({vertexShader:w,fragmentShader:M,defines:"earth"===t?{EARTH:""}:"ringed"===t?{RINGED:""}:{},uniforms:{uTurn:{value:new n.Matrix3},uShape:{value:new n.Vector3(1,1,1)},uMap:{value:S},uHasMap:{value:0},uColor:{value:new n.Color(.3,.3,.3)},uSun:{value:new n.Vector3(1,0,0)},uSunAngle:{value:.0046},uLimb:{value:.6},uAir:{value:new n.Color(0,0,0)},uShadows:{value:Array.from({length:4},()=>new n.Vector4)},uShadowCount:{value:0},uNight:{value:.004},..."earth"===t&&{uMasks:{value:S}},..."ringed"===t&&{uRings:{value:S},uRingNormal:{value:new n.Vector3(0,1,0)},uRingSpan:{value:new n.Vector2(1,2)}}}})),{uniforms:o}=a;return o.uLimb.value=r.limb??.6,r.air&&o.uAir.value.setRGB(...r.air),r.color?o.uColor.value.setRGB(...r.color):o.uColor.value.set(e.color).multiplyScalar(.45),a}],85328)},78784,e=>{e.v(t=>Promise.all(["static/chunks/09~cj1psouzq0.js"].map(t=>e.l(t))).then(()=>t(61769)))}]);