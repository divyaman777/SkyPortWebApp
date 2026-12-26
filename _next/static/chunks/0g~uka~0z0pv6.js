(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,52137,e=>{e.q("/_next/static/media/catalog.worker.0if1zhyaheu_x.ts")},78681,e=>{"use strict";var t=e.i(90072),r=e.i(41959),i=e.i(53744),n=e.i(22139),o=e.i(12823);let a={sun:[1,0,0],sunDirection:new t.Vector3(1,0,0),moonlight:new t.Vector3,sunVisible:1,skyDarkness:1,atmosphereThickness:o.GLOBE_VIEW_THICKNESS};e.s(["advanceFrame",0,function(e){let s=(0,n.latchFrameDate)();(0,i.advanceScale)(e),a.sun=(0,r.sunPosition)(s),a.sunDirection.set(...(0,r.eciToSceneAxes)(a.sun)).normalize(),a.moonlight.set(...(0,r.eciToSceneAxes)((0,r.moonPosition)(s))).normalize();let l=(1-a.moonlight.dot(a.sunDirection))/2;a.moonlight.multiplyScalar(l**3),a.atmosphereThickness=t.MathUtils.lerp(o.GLOBE_VIEW_THICKNESS,1,(0,i.getScaleBlend)())},"frameState",0,a,"latLonToVector3",0,function(e,r,i){let n=Math.PI/180*(90-e),o=Math.PI/180*(r+180);return new t.Vector3(-(i*Math.sin(n)*Math.cos(o)),i*Math.cos(n),i*Math.sin(n)*Math.sin(o))},"toScene",0,function(e,t){let r=Math.hypot(...e),n=(0,i.sceneRadius)(r)/r;return t.set(e[0]*n,e[2]*n,-e[1]*n)}])},31067,e=>{"use strict";function t(){return(t=Object.assign.bind()).apply(null,arguments)}e.s(["default",()=>t])},559,51359,e=>{"use strict";let t,r;var i=e.i(43476),n=e.i(71645),o=e.i(71753),a=e.i(15080),s=e.i(90072),l=e.i(96888),c=e.i(41959),u=e.i(53744),d=e.i(22139),m=e.i(53700),h=e.i(78681),f=e.i(31067),p=e.i(88014);let g=new s.Vector3,v=new s.Vector3,x=new s.Vector3,y=new s.Vector2;function M(e,t,r){let i=g.setFromMatrixPosition(e.matrixWorld);i.project(t);let n=r.width/2,o=r.height/2;return[i.x*n+n,-(i.y*o)+o]}let S=e=>1e-10>Math.abs(e)?0:e;function w(e,t,r=""){let i="matrix3d(";for(let r=0;16!==r;r++)i+=S(t[r]*e.elements[r])+(15!==r?",":")");return r+i}let b=(t=[1,-1,1,1,1,-1,1,1,1,-1,1,1,1,-1,1,1],e=>w(e,t)),P=(r=e=>[1/e,1/e,1/e,1,-1/e,-1/e,-1/e,-1,1/e,1/e,1/e,1,1,1,1,1],(e,t)=>w(e,r(t),"translate(-50%,-50%)")),j=n.forwardRef(({children:e,eps:t=.001,style:r,className:i,prepend:l,center:c,fullscreen:u,portal:d,distanceFactor:m,sprite:h=!1,transform:w=!1,occlude:j,onOcclude:E,castShadow:R,receiveShadow:A,material:F,geometry:k,zIndexRange:T=[0x1000037,0],calculatePosition:V=M,as:_="div",wrapperClass:z,pointerEvents:D="auto",...B},W)=>{let{gl:C,camera:U,scene:I,size:O,raycaster:H,events:G,viewport:$}=(0,a.useThree)(),[L]=n.useState(()=>document.createElement(_)),N=n.useRef(null),q=n.useRef(null),K=n.useRef(0),Y=n.useRef([0,0]),J=n.useRef(null),Q=n.useRef(null),X=(null==d?void 0:d.current)||G.connected||C.domElement.parentNode,Z=n.useRef(null),ee=n.useRef(!1),et=n.useMemo(()=>{var e;return j&&"blending"!==j||Array.isArray(j)&&j.length&&(e=j[0])&&"object"==typeof e&&"current"in e},[j]);n.useLayoutEffect(()=>{let e=C.domElement;j&&"blending"===j?(e.style.zIndex=`${Math.floor(T[0]/2)}`,e.style.position="absolute",e.style.pointerEvents="none"):(e.style.zIndex=null,e.style.position=null,e.style.pointerEvents=null)},[j]),n.useLayoutEffect(()=>{if(q.current){let e=N.current=p.createRoot(L);if(I.updateMatrixWorld(),w)L.style.cssText="position:absolute;top:0;left:0;pointer-events:none;overflow:hidden;";else{let e=V(q.current,U,O);L.style.cssText=`position:absolute;top:0;left:0;transform:translate3d(${e[0]}px,${e[1]}px,0);transform-origin:0 0;`}return X&&(l?X.prepend(L):X.appendChild(L)),()=>{X&&X.removeChild(L),e.unmount()}}},[X,w]),n.useLayoutEffect(()=>{z&&(L.className=z)},[z]);let er=n.useMemo(()=>w?{position:"absolute",top:0,left:0,width:O.width,height:O.height,transformStyle:"preserve-3d",pointerEvents:"none"}:{position:"absolute",transform:c?"translate3d(-50%,-50%,0)":"none",...u&&{top:-O.height/2,left:-O.width/2,width:O.width,height:O.height},...r},[r,c,u,O,w]),ei=n.useMemo(()=>({position:"absolute",pointerEvents:D}),[D]);n.useLayoutEffect(()=>{var t,o;ee.current=!1,w?null==(t=N.current)||t.render(n.createElement("div",{ref:J,style:er},n.createElement("div",{ref:Q,style:ei},n.createElement("div",{ref:W,className:i,style:r,children:e})))):null==(o=N.current)||o.render(n.createElement("div",{ref:W,style:er,className:i,children:e}))});let en=n.useRef(!0);(0,o.useFrame)(e=>{if(q.current){U.updateMatrixWorld(),q.current.updateWorldMatrix(!0,!1);let e=w?Y.current:V(q.current,U,O);if(w||Math.abs(K.current-U.zoom)>t||Math.abs(Y.current[0]-e[0])>t||Math.abs(Y.current[1]-e[1])>t){var r;let t,i,n,o,a=(r=q.current,t=g.setFromMatrixPosition(r.matrixWorld),i=v.setFromMatrixPosition(U.matrixWorld),n=t.sub(i),o=U.getWorldDirection(x),n.angleTo(o)>Math.PI/2),l=!1;et&&(Array.isArray(j)?l=j.map(e=>e.current):"blending"!==j&&(l=[I]));let c=en.current;l?en.current=function(e,t,r,i){let n=g.setFromMatrixPosition(e.matrixWorld),o=n.clone();o.project(t),y.set(o.x,o.y),r.setFromCamera(y,t);let a=r.intersectObjects(i,!0);if(a.length){let e=a[0].distance;return n.distanceTo(r.ray.origin)<e}return!0}(q.current,U,H,l)&&!a:en.current=!a,c!==en.current&&(E?E(!en.current):L.style.display=en.current?"block":"none");let u=Math.floor(T[0]/2),d=j?et?[T[0],u]:[u-1,0]:T;if(L.style.zIndex=`${function(e,t,r){if(t instanceof s.PerspectiveCamera||t instanceof s.OrthographicCamera){let i=g.setFromMatrixPosition(e.matrixWorld),n=v.setFromMatrixPosition(t.matrixWorld),o=i.distanceTo(n),a=(r[1]-r[0])/(t.far-t.near),s=r[1]-a*t.far;return Math.round(a*o+s)}}(q.current,U,d)}`,w){let[e,t]=[O.width/2,O.height/2],r=U.projectionMatrix.elements[5]*t,{isOrthographicCamera:i,top:n,left:o,bottom:a,right:s}=U,l=b(U.matrixWorldInverse),c=i?`scale(${r})translate(${S(-(s+o)/2)}px,${S((n+a)/2)}px)`:`translateZ(${r}px)`,u=q.current.matrixWorld;h&&((u=U.matrixWorldInverse.clone().transpose().copyPosition(u).scale(q.current.scale)).elements[3]=u.elements[7]=u.elements[11]=0,u.elements[15]=1),L.style.width=O.width+"px",L.style.height=O.height+"px",L.style.perspective=i?"":`${r}px`,J.current&&Q.current&&(J.current.style.transform=`${c}${l}translate(${e}px,${t}px)`,Q.current.style.transform=P(u,1/((m||10)/400)))}else{let t=void 0===m?1:function(e,t){if(t instanceof s.OrthographicCamera)return t.zoom;if(!(t instanceof s.PerspectiveCamera))return 1;{let r=g.setFromMatrixPosition(e.matrixWorld),i=v.setFromMatrixPosition(t.matrixWorld);return 1/(2*Math.tan(t.fov*Math.PI/180/2)*r.distanceTo(i))}}(q.current,U)*m;L.style.transform=`translate3d(${e[0]}px,${e[1]}px,0) scale(${t})`}Y.current=e,K.current=U.zoom}}if(!et&&Z.current&&!ee.current)if(w){if(J.current){let e=J.current.children[0];if(null!=e&&e.clientWidth&&null!=e&&e.clientHeight){let{isOrthographicCamera:t}=U;if(t||k)B.scale&&(Array.isArray(B.scale)?B.scale instanceof s.Vector3?Z.current.scale.copy(B.scale.clone().divideScalar(1)):Z.current.scale.set(1/B.scale[0],1/B.scale[1],1/B.scale[2]):Z.current.scale.setScalar(1/B.scale));else{let t=(m||10)/400,r=e.clientWidth*t,i=e.clientHeight*t;Z.current.scale.set(r,i,1)}ee.current=!0}}}else{let t=L.children[0];if(null!=t&&t.clientWidth&&null!=t&&t.clientHeight){let e=1/$.factor,r=t.clientWidth*e,i=t.clientHeight*e;Z.current.scale.set(r,i,1),ee.current=!0}Z.current.lookAt(e.camera.position)}});let eo=n.useMemo(()=>({vertexShader:w?void 0:`
          /*
            This shader is from the THREE's SpriteMaterial.
            We need to turn the backing plane into a Sprite
            (make it always face the camera) if "transfrom"
            is false.
          */
          #include <common>

          void main() {
            vec2 center = vec2(0., 1.);
            float rotation = 0.0;

            // This is somewhat arbitrary, but it seems to work well
            // Need to figure out how to derive this dynamically if it even matters
            float size = 0.03;

            vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
            vec2 scale;
            scale.x = length( vec3( modelMatrix[ 0 ].x, modelMatrix[ 0 ].y, modelMatrix[ 0 ].z ) );
            scale.y = length( vec3( modelMatrix[ 1 ].x, modelMatrix[ 1 ].y, modelMatrix[ 1 ].z ) );

            bool isPerspective = isPerspectiveMatrix( projectionMatrix );
            if ( isPerspective ) scale *= - mvPosition.z;

            vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale * size;
            vec2 rotatedPosition;
            rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
            rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
            mvPosition.xy += rotatedPosition;

            gl_Position = projectionMatrix * mvPosition;
          }
      `,fragmentShader:`
        void main() {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
        }
      `}),[w]);return n.createElement("group",(0,f.default)({},B,{ref:q}),j&&!et&&n.createElement("mesh",{castShadow:R,receiveShadow:A,ref:Z},k||n.createElement("planeGeometry",null),F||n.createElement("shaderMaterial",{side:s.DoubleSide,vertexShader:eo.vertexShader,fragmentShader:eo.fragmentShader})))}),E=.99*u.EARTH_RADIUS,R=new s.Vector3;function A(e,t){R.subVectors(t,e);let r=s.MathUtils.clamp(-e.dot(R)/R.lengthSq(),0,1);return R.multiplyScalar(r).add(e).lengthSq()<E*E}function F({position:e,children:t}){let r=(0,n.useRef)(null),a=(0,n.useRef)(null),l=(0,n.useRef)(new s.Vector3);return(0,o.useFrame)(({camera:e})=>{r.current&&a.current&&(r.current.getWorldPosition(l.current),a.current.style.visibility=A(e.position,l.current)?"hidden":"visible")}),(0,i.jsx)("group",{ref:r,position:e,children:(0,i.jsx)(j,{center:!0,zIndexRange:[5,0],style:{pointerEvents:"none"},children:(0,i.jsx)("div",{ref:a,children:t})})})}e.s(["SceneLabel",0,F,"isBehindEarth",0,A],51359);let k={depthTest:!1,depthWrite:!1,transparent:!1},T=`
  attribute vec3 tint;
  attribute float magnitude;
  uniform float uPixelRatio;
  uniform float uBrightness;
  varying vec3 vColor;
  void main() {
    // The eye's response is compressed: 100x the light looks ~10x as bright
    float light = pow(10.0, -0.22 * (magnitude - 2.6));
    vColor = tint * min(light, 2.6) * uBrightness;
    gl_PointSize = (1.5 + clamp(light - 0.7, 0.0, 3.6) * 0.8) * uPixelRatio;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,V=`
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor * exp(-3.5 * r * r) * step(r, 1.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;function _(e,t,r){let i=new s.BufferGeometry;return i.setAttribute("position",new s.BufferAttribute(e,3)),i.setAttribute("tint",new s.BufferAttribute(t,3)),i.setAttribute("magnitude",new s.BufferAttribute(r,1)),i}function z(e){let[t,r]=(0,n.useState)(null),i=(0,n.useMemo)(()=>new s.ShaderMaterial({vertexShader:T,fragmentShader:V,uniforms:{uPixelRatio:{value:1},uBrightness:{value:.85}},blending:s.AdditiveBlending,...k}),[]);return(0,n.useEffect)(()=>{i.uniforms.uPixelRatio.value=e},[i,e]),(0,n.useEffect)(()=>{let e=!1;return fetch("/data/stars.bin").then(e=>e.ok?e.arrayBuffer():Promise.reject(Error(`HTTP ${e.status}`))).then(t=>{e||r(function(e){let t=e.length/5,r=new Float32Array(3*t),i=new Float32Array(3*t),n=new Float32Array(t),o=new s.Color;for(let a=0;a<t;a++){let[t,l,c,u,d]=e.subarray(5*a,(a+1)*5);r.set([900*t,900*l,900*c],3*a),(function(e,t){let r=4600*(1/(.92*e+1.7)+1/(.92*e+.62))/100,i=r<=66?255:329.7*Math.pow(r-60,-.1332),n=r<=66?99.47*Math.log(r)-161.12:288.12*Math.pow(r-60,-.0755),o=r>=66?255:r<=19?0:138.52*Math.log(r-10)-305.04,a=e=>s.MathUtils.clamp(e/255,0,1);return t.setRGB(a(i),a(n),a(o),s.SRGBColorSpace)})(d,o).toArray(i,3*a),n[a]=u}return _(r,i,n)}(new Float32Array(t)))}).catch(e=>console.warn("[SKYPORT] Star catalogue unavailable:",e)),()=>{e=!0}},[]),{stars:t,material:i}}let D=[{body:l.Body.Mercury,name:"Mercury",color:"#d8cfc4"},{body:l.Body.Venus,name:"Venus",color:"#fff6e0"},{body:l.Body.Mars,name:"Mars",color:"#ff9a62"},{body:l.Body.Jupiter,name:"Jupiter",color:"#ffeecf"},{body:l.Body.Saturn,name:"Saturn",color:"#ffe3a6"}];function B({material:e}){let{cameraMode:t}=(0,m.useView)(),[r,a]=(0,n.useState)(()=>(0,d.getFrameDate)());(0,o.useFrame)(()=>{let e=(0,d.getFrameDate)();Math.abs(e.getTime()-r.getTime())>12e5&&a(e)});let c=(0,n.useMemo)(()=>D.map(e=>{var t;let i,n;return t=e.body,n=900/(i=l.GeoVector(t,r,!0)).Length(),[i.x*n,i.y*n,i.z*n]}),[r]),u=(0,n.useMemo)(()=>_(new Float32Array(c.flat()),new Float32Array(D.flatMap(e=>new s.Color(e.color).toArray())),Float32Array.from(D,e=>l.Illumination(e.body,r).mag)),[c,r]);return(0,n.useEffect)(()=>()=>u.dispose(),[u]),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("points",{geometry:u,material:e,renderOrder:-10,frustumCulled:!1,raycast:()=>null}),"sky"===t&&D.map((e,t)=>(0,i.jsx)(F,{position:c[t],children:(0,i.jsx)("div",{className:"mt-6 font-mono text-[10px] text-[#ffe9b8] opacity-80 whitespace-nowrap",children:e.name})},e.name))]})}let W=`
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 900.0, 1.0);
  }
`,C=`
  uniform sampler2D uMap;
  uniform float uBrightness;
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize(vDirection);
    // Right ascension grows to the left in the source image
    vec2 uv = vec2(0.5 - atan(d.y, d.x) / 6.2831853, 0.5 + asin(clamp(d.z, -1.0, 1.0)) / 3.14159265);
    vec3 light = texture2D(uMap, uv).rgb;
    gl_FragColor = vec4(light * light * uBrightness, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;function U({brightness:e}){let t=(0,n.useMemo)(()=>{let t=new s.TextureLoader().load("/textures/milkyway-2k.jpg");return t.colorSpace=s.SRGBColorSpace,t.wrapS=s.RepeatWrapping,t.minFilter=s.LinearFilter,t.generateMipmaps=!1,new s.ShaderMaterial({vertexShader:W,fragmentShader:C,uniforms:{uMap:{value:t},uBrightness:e},side:s.DoubleSide,...k})},[e]);return(0,n.useEffect)(()=>()=>{t.uniforms.uMap.value.dispose(),t.dispose()},[t]),(0,i.jsx)("mesh",{material:t,renderOrder:-11,frustumCulled:!1,raycast:()=>null,children:(0,i.jsx)("sphereGeometry",{args:[1,48,24]})})}let I=`
  varying vec2 vAngle; // degrees from the Sun's centre
  void main() {
    vAngle = position.xy * 40.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,O=`
  varying vec2 vAngle;
  void main() {
    float angle = length(vAngle);
    float edge = min(1.0, angle / 0.266);
    float limbDarkening = 0.4 + 0.6 * sqrt(1.0 - edge * edge);
    float disc = (1.0 - smoothstep(0.25, 0.28, angle)) * limbDarkening;
    gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * disc * 60.0, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,H=`
  uniform float uVisible;
  varying vec2 vAngle;
  void main() {
    float angle = length(vAngle);
    float fade = 1.0 - smoothstep(4.0, 20.0, angle);
    float halo = 0.55 / (0.35 + angle * angle * 1.4) + 0.05 * exp(-angle * 0.28);
    float direction = atan(vAngle.y, vAngle.x);
    float rays = pow(abs(cos(direction * 3.0)), 60.0) * 0.16 * exp(-angle * 0.5);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * (halo + rays) * fade * uVisible, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;function G(){let e=(0,n.useRef)(null),t=(0,n.useMemo)(()=>new s.ShaderMaterial({vertexShader:I,fragmentShader:O,blending:s.AdditiveBlending,...k}),[]),r=(0,n.useMemo)(()=>new s.ShaderMaterial({vertexShader:I,fragmentShader:H,uniforms:{uVisible:{value:1}},blending:s.AdditiveBlending,transparent:!0,depthTest:!1,depthWrite:!1}),[]);(0,n.useEffect)(()=>()=>{t.dispose(),r.dispose()},[t,r]),(0,o.useFrame)(({camera:t})=>{if(!e.current)return;e.current.position.copy(t.position).addScaledVector(h.frameState.sunDirection,900),e.current.quaternion.copy(t.quaternion);let i=t.position.clone().divideScalar(u.UNITS_PER_KM),n=h.frameState.sunDirection.clone().multiplyScalar(1496e5);r.uniforms.uVisible.value=h.frameState.sunVisible=(0,c.sunlitFraction)(i.toArray(),n.toArray())});let a=1800*Math.tan(s.MathUtils.degToRad(20));return(0,i.jsx)("group",{ref:e,children:(0,i.jsxs)("group",{scale:a,children:[(0,i.jsx)("mesh",{material:t,renderOrder:-9,frustumCulled:!1,raycast:()=>null,children:(0,i.jsx)("planeGeometry",{})}),(0,i.jsx)("mesh",{material:r,renderOrder:50,frustumCulled:!1,raycast:()=>null,children:(0,i.jsx)("planeGeometry",{})})]})})}let $=new s.Matrix4,L=new s.Vector3;e.s(["MILKY_WAY_BRIGHTNESS",0,.3,"MilkyWay",0,U,"STAR_BRIGHTNESS",0,.85,"Sky",0,function(){let e=(0,n.useRef)(null),{stars:t,material:r}=z((0,a.useThree)(e=>e.viewport.dpr)),l=(0,n.useMemo)(()=>({value:.3}),[]);return(0,o.useFrame)(({camera:t})=>{if(!e.current)return;e.current.position.copy(t.position),function(e,t){let[r,i,n]=(0,c.precessionMatrix)(e);$.set(r[0],r[1],r[2],0,n[0],n[1],n[2],0,-i[0],-i[1],-i[2],0,0,0,0,1),t.setFromRotationMatrix($)}((0,d.getFrameDate)(),e.current.quaternion);let i=t.position.length()-2,n=t.position.dot(h.frameState.sunDirection)/t.position.length(),o=1-s.MathUtils.smoothstep(i,.005,.06),a=h.frameState.skyDarkness=1-o*s.MathUtils.smoothstep(n,-.25,-.02),u=t.getWorldDirection(L).angleTo(h.frameState.sunDirection),m=s.MathUtils.degToRad(t.fov/2)*Math.max(1,t.aspect),f=.85*h.frameState.sunVisible*(1-s.MathUtils.smoothstep(u,m,m+.25));r.uniforms.uBrightness.value=.85*a*(1-f),l.value=.3*a*(1-f)}),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsxs)("group",{ref:e,children:[(0,i.jsx)(U,{brightness:l}),t&&(0,i.jsx)("points",{geometry:t,material:r,renderOrder:-10,frustumCulled:!1,raycast:()=>null}),(0,i.jsx)(B,{material:r})]}),(0,i.jsx)(G,{})]})},"useStars",0,z],559)},82152,e=>{"use strict";var t=e.i(43476),r=e.i(71645),i=e.i(71753),n=e.i(15080),o=e.i(90072),a=e.i(8560),s=e.i(53700),l=e.i(12823),c=e.i(78681);let u={overview:l.OVERVIEW_EXPOSURE,sunlitEarth:.46,dark:1,holo:1},d=new o.Vector3(0,-1,0),m=new o.Vector3,h=new o.Quaternion,f={horizon:-.33,sky:.02},p={horizon:-.985,sky:.22};function g(e,{horizon:t,sky:r}){let i=new o.Scene,n=new o.ShaderMaterial({side:o.BackSide,uniforms:{uHorizon:{value:t},uSky:{value:r}},vertexShader:"varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`
      uniform float uHorizon;
      uniform float uSky;
      varying vec3 vDirection;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDirection);
        float earth = 1.0 - smoothstep(uHorizon - 0.03, uHorizon + 0.01, d.y);
        vec2 ground = d.xz / max(0.15, -d.y);
        float cloud = noise(ground * 1.6 + 3.0) * 0.55 + noise(ground * 4.1) * 0.3 + noise(ground * 9.0) * 0.15;
        vec3 surface = mix(vec3(0.07, 0.17, 0.36), vec3(1.05, 1.08, 1.12), smoothstep(0.42, 0.66, cloud));
        surface = mix(surface, vec3(0.55, 0.72, 1.0), smoothstep(uHorizon - 0.29, uHorizon - 0.03, d.y) * 0.6);
        float limb = exp(-pow((d.y - uHorizon) * 22.0, 2.0));
        float galaxy = exp(-pow(dot(d, vec3(0.48, 0.6, 0.64)) * 2.6, 2.0));
        gl_FragColor = vec4(surface * earth + vec3(0.35, 0.65, 1.3) * limb + uSky * (0.45 + 1.6 * galaxy), 1.0);
      }`}),s=new o.SphereGeometry(5,64,48);i.add(new o.Mesh(s,n));let l=new a.PMREMGenerator(e),c=l.fromScene(i,.01);return l.dispose(),s.dispose(),n.dispose(),c}let v=null;e.s(["HIGH_ORBIT_SURROUNDINGS",0,p,"Lights",0,function(){let{gl:e,scene:a}=(0,n.useThree)(),{earthStyle:l}=(0,s.useView)(),x="real"===l,y=(0,r.useRef)(null);return(0,r.useEffect)(()=>{let t=g(e,f),r=g(e,p);return y.current={low:t,high:r},a.environment=t.texture,()=>{a.environment=null,y.current=null,t.dispose(),r.dispose()}},[e,a]),(0,i.useFrame)(({camera:t},r)=>{var i,n;let l;v&&((i=v).position.copy(c.frameState.sunDirection).multiplyScalar(60),i.target.position.set(0,0,0),i.target.updateMatrixWorld()),m.copy(t.position).normalize().negate(),a.environmentRotation.setFromQuaternion(h.setFromUnitVectors(d,m));let f=Math.max(0,-m.dot(c.frameState.sunDirection)),p=!(0,s.isOverview)((0,s.getView)().cameraMode)&&t.position.length()>8;y.current&&(a.environment=y.current[p?"high":"low"].texture),a.environmentIntensity=(0,s.isOverview)((0,s.getView)().cameraMode)?1.3:o.MathUtils.lerp(.4+1.3*f,1.2,o.MathUtils.smoothstep(t.position.length(),3,8));let{cameraMode:g}=(0,s.getView)(),M=(1-o.MathUtils.smoothstep(t.position.length(),2.3,6))*o.MathUtils.smoothstep(f,0,.25),S=x?"sky"===g?(n=-m.dot(c.frameState.sunDirection),l=o.MathUtils.lerp(1,2.8,o.MathUtils.smoothstep(n,-.22,0)),o.MathUtils.lerp(l,1.5,o.MathUtils.smoothstep(n,0,.25))):(0,s.isOverview)(g)?u.overview:o.MathUtils.lerp(u.dark,u.sunlitEarth,M):u.holo;e.toneMappingExposure=o.MathUtils.damp(e.toneMappingExposure,S,1.6,r)}),(0,t.jsxs)(t.Fragment,{children:[(0,t.jsx)("directionalLight",{ref:e=>{v=e},intensity:x?2.8:2,color:"#fff3e0",castShadow:!0,"shadow-mapSize":[2048,2048],"shadow-autoUpdate":!1,"shadow-bias":-4e-4}),(0,t.jsx)("ambientLight",{intensity:x?.14:.3}),!x&&(0,t.jsx)("directionalLight",{position:[-5,-3,-5],intensity:.2,color:"#4488cc"})]})},"castSunShadowOn",0,function(e,t){if(!v)return;let r=.75*t;v.target.position.copy(e),v.position.copy(c.frameState.sunDirection).multiplyScalar(3*r).add(e),v.target.updateMatrixWorld();let{shadow:i}=v,{camera:n}=i;n.left=n.bottom=-r,n.right=n.top=r,n.near=r,n.far=5*r,n.updateProjectionMatrix(),i.normalBias=r/2048*3,i.needsUpdate=!0},"createSurroundings",0,g])},15019,e=>{e.n(e.i(16396))},80236,e=>{e.v(t=>Promise.all(["static/chunks/0fqb6f.ptl0r7.js","static/chunks/02dzk9o5cuqvu.js"].map(t=>e.l(t))).then(()=>t(65361)))},68661,e=>{e.v(t=>Promise.all(["static/chunks/09vi8tff24t0..js","static/chunks/0zv4ecdckrzbd.js","static/chunks/0fw_rcg5j.ut8.js"].map(t=>e.l(t))).then(()=>t(8361)))},65265,e=>{e.v(t=>Promise.all(["static/chunks/0vsg3k~ks68so.js","static/chunks/0fw_rcg5j.ut8.js"].map(t=>e.l(t))).then(()=>t(86517)))}]);