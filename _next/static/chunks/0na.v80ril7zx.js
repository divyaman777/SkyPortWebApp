(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,95242,e=>{"use strict";let t=(0,e.i(75254).default)("pause",[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]);e.s(["Pause",0,t],95242)},31343,e=>{"use strict";let t=(0,e.i(75254).default)("play",[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]);e.s(["Play",0,t],31343)},19698,e=>{"use strict";var t=e.i(90072),a=e.i(90201),i=e.i(53700);let[s,r]=[.12,5],l={share:0,centre:new t.Vector3,axes:new t.Quaternion,distance:1,earthDistance:1,isReady:!1},o={azimuth:0,elevation:0,zoom:1},n=new t.Quaternion,h=new t.Euler(0,0,0,"YXZ");class u{elapsed=0;isDrifting=!0;wanted={...o};current={...o};reset(){this.elapsed=0,this.isDrifting=!0,Object.assign(this.wanted,o),Object.assign(this.current,o),l.share=0}drag(e,a){this.isDrifting=!1,this.wanted.azimuth-=.0052*e,this.wanted.elevation=t.MathUtils.clamp(this.wanted.elevation+.0052*a,-1.45,1.45)}zoom(e){this.wanted.zoom=t.MathUtils.clamp(this.wanted.zoom*e,s,r)}update(e,s,r,o,u,d,c){let f,{reducedMotion:p}=(0,i.getView)(),m=d&&l.isReady;this.elapsed=t.MathUtils.clamp(this.elapsed+(m?c:-(1.4*c)),0,4),p&&(this.elapsed=4*!!m);let g=(f=this.elapsed/4)*f*f*(f*(6*f-15)+10);m?this.isDrifting&&(this.wanted.azimuth=p?.6:this.wanted.azimuth+.055*c*g):(this.wanted.azimuth=2*Math.round(this.current.azimuth/(2*Math.PI))*Math.PI,Object.assign(this.wanted,{elevation:0,zoom:1}));let v=p?1:1-Math.exp(-7*c);for(let e of["azimuth","elevation","zoom"])this.current[e]+=(this.wanted[e]-this.current[e])*v;let[w]=(0,a.photoHalfSize)(s);if(l.share=g,l.earthDistance=1/w,l.axes.copy(r),0===g)return o;let y=Math.exp(t.MathUtils.lerp(Math.log(o),Math.log(u),g)),b=o*l.earthDistance,x=1.12*Math.max(s.height/s.width,1/e.aspect);return l.distance=t.MathUtils.lerp(b,x*this.current.zoom,g)/y,n.setFromEuler(h.set(-this.current.elevation*g,this.current.azimuth*g,0)),e.quaternion.copy(r).multiply(n),l.centre.set(0,0,-l.distance).applyQuaternion(e.quaternion),y}}e.s(["Flight",0,u,"flight",0,l])},35048,(e,t,a)=>{t.exports=JSON.parse('{"m42":{"aspect":0.9607,"depth":0.6,"relief":0.05,"fade":0.55,"isDouble":false,"basis":"model","why":"The gas glows on the curved wall of a dark cloud, 0.8 light-years behind the brightest of the Trapezium stars. Farther out, its brightness tells how deep it lies.","source":"https://arxiv.org/abs/1906.07779","isShell":false},"horsehead":{"aspect":1.0167,"depth":0.5,"relief":0.07,"fade":0.6,"isDouble":false,"basis":"estimate","why":"The dark pillar stands in front of a curtain of glowing gas. That is certain; how far in front has not been measured.","source":"https://arxiv.org/abs/1501.02256","isShell":false},"rosette":{"aspect":0.8507,"depth":1,"relief":0.06,"fade":0.85,"isDouble":true,"isShell":true,"basis":"model","why":"A thick, round shell around a hollow that its young stars have blown: 23 light-years from the middle to its inside and 62 to its outside. Another model sees a flatter cloud with a hole through it.","source":"https://arxiv.org/abs/1501.00922"},"tarantula":{"aspect":1.0036,"depth":0.6,"relief":0.05,"fade":0.65,"isDouble":false,"isShell":false,"basis":"model","why":"Its middle is a bowl, open towards us and 130 to 200 light-years deep, with the star cluster R136 inside. The outer threads have no measured depth: they are placed by their brightness.","source":"https://arxiv.org/abs/1101.3778"},"carina":{"aspect":1.0736,"depth":0.6,"relief":0.07,"fade":0.65,"isDouble":false,"isShell":false,"basis":"estimate","why":"The brightest gas is about 33 light-years deep and the dark lanes lie in front of it. The rest is placed by its brightness: no full 3D map exists.","source":"https://arxiv.org/abs/1604.01208"},"m8":{"aspect":0.67,"depth":0.55,"relief":0.06,"fade":0.6,"isDouble":false,"isShell":false,"basis":"estimate","why":"A hollow in the near side of a dark cloud. Its main star stands at least 3.5 to 5 light-years in front of the gas; the rest is placed by its brightness.","source":"https://arxiv.org/abs/1705.08194"},"m20":{"aspect":1.6451,"depth":1.1,"relief":0.08,"fade":0.75,"isDouble":true,"isShell":true,"basis":"estimate","why":"A ball of gas around one hot star, with the dark lanes in a cloud before it. It is taken to be as deep as it is wide, because its edge looks round.","source":"https://arxiv.org/abs/1612.09458"},"m16":{"aspect":1,"depth":0.6,"relief":0.07,"fade":0.65,"isDouble":false,"isShell":false,"basis":"estimate","why":"Young stars have opened a hollow in a long cloud. Gas speeds show that three of the four Pillars of Creation are nearer to us than the stars and one is behind; how far has not been measured.","source":"https://arxiv.org/abs/1504.03323"},"m17":{"aspect":0.9343,"depth":0.6,"relief":0.07,"fade":0.6,"isDouble":false,"isShell":false,"basis":"estimate","why":"A hollow in the side of a dark cloud: the bright bars are its walls, and the cloud curves round in front. The distances between them have not been measured.","source":"https://arxiv.org/abs/astro-ph/0611808"},"m1":{"aspect":1.0057,"depth":1,"relief":0.07,"fade":0.9,"isDouble":true,"isShell":true,"basis":"model","why":"A cage of threads around a hollow. Its size and tilt fit a 3D map made from the speeds of 400,000 points in it. Which single thread is in front and which behind is drawn by chance.","source":"https://arxiv.org/abs/2101.02709"},"veil":{"aspect":1.005,"depth":1.1,"relief":0.035,"fade":0.95,"isDouble":true,"isShell":true,"basis":"model","why":"A thin shell, about 120 light-years wide and nearly empty inside. Its depth is taken to be its width. Which threads are on the near side and which on the far side is drawn by chance.","source":"https://arxiv.org/abs/2109.05368"},"m57":{"aspect":0.9645,"depth":0.8,"relief":0.03,"fade":0.8,"isDouble":false,"isShell":true,"shells":[{"centre":[-0.070139385767362,-0.01430747657971313,0],"axes":[0.4160756501182033,0.28368794326241137,0.557919621749409],"turn":329.173,"tilt":6.5}],"basis":"model","why":"Not a flat ring but a barrel that we see from its end: 1.3 times as long as the ring is wide in the model shown here. A newer model makes it shorter.","source":"https://arxiv.org/abs/1301.6636"},"m27":{"aspect":0.84,"depth":0.6,"relief":0.06,"fade":0.8,"isDouble":true,"isShell":true,"basis":"estimate","why":"A stubby barrel seen from the side. Its depth has not been published: it is taken to be as deep as its short side is wide.","source":"https://arxiv.org/abs/astro-ph/0501569"},"helix":{"aspect":0.9257,"depth":0.8,"relief":0.03,"fade":0.85,"isDouble":true,"basis":"model","why":"Two thick rings at different tilts, 23° and 53°, that we see almost along their axis. Another model explains the same gas speeds with two lobes and a ring at their waist.","source":"https://arxiv.org/abs/astro-ph/0407556","isShell":false},"m31":{"aspect":0.315,"depth":1.5,"relief":0.012,"fade":0.85,"isDouble":true,"disc":{"lean":77,"long":2.18,"nearSide":-1},"basis":"measured","why":"A flat disc, tilted 77° away from facing us, with its north-western side nearer. Its two small companions are shown at the same distance as its middle.","source":"https://arxiv.org/abs/1106.3564","isShell":false},"m33":{"aspect":1.4894,"depth":1.429941632193079,"relief":0.012,"fade":0.85,"isDouble":false,"disc":{"lean":52,"long":112.53,"nearSide":-1},"basis":"measured","why":"A thin disc, tilted 52°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is taken from similar galaxies.","source":"https://arxiv.org/abs/1706.04248","isShell":false},"m51":{"aspect":1.0558,"depth":0.5540262258351568,"relief":0.012,"fade":0.85,"isDouble":true,"disc":{"lean":22,"long":262.62,"nearSide":-1},"basis":"measured","why":"A disc seen almost from above, tilted 22°. Its companion lies behind it: gas of the big galaxy dims its light. That it is about 16,000 light-years behind comes from a computer model.","source":"https://arxiv.org/abs/1401.3759","isShell":false},"m81":{"aspect":0.674,"depth":1.2,"relief":0.012,"fade":0.85,"isDouble":true,"disc":{"lean":59,"long":509.72,"nearSide":-1},"basis":"measured","why":"Two galaxies, at the same distance as far as can be measured. M81 is a disc tilted 59°; M82 is one tilted 77°. Their thickness has not been measured.","source":"https://arxiv.org/abs/0810.2100","isShell":false},"m101":{"aspect":1.0079,"depth":0.4749196962329063,"relief":0.012,"fade":0.85,"isDouble":false,"disc":{"lean":18,"long":218.65,"nearSide":-1},"basis":"measured","why":"A wide disc seen almost from above, tilted only 18°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is assumed.","source":"https://arxiv.org/abs/0810.2125","isShell":false},"m83":{"aspect":1,"depth":0.5952286853085361,"relief":0.012,"fade":0.85,"isDouble":false,"disc":{"lean":24,"long":316,"nearSide":1},"basis":"measured","why":"A disc tilted 24°. Farther out than this photo reaches it bends up to 46°. That its north-western side is nearer follows from its spin and the way its arms trail. Its thickness is assumed.","source":"https://arxiv.org/abs/0910.0266","isShell":false},"m104":{"aspect":0.8643,"depth":0.7,"relief":0.004,"fade":0.55,"isDouble":false,"isShell":false,"disc":{"lean":84.3,"long":180.03,"nearSide":1},"basis":"measured","why":"A disc seen almost edge-on, tilted 84°, inside a huge round cloud of stars. The dark line is the near half of a ring of dust, about 50,000 light-years across. The round part is taken to be as deep as it is wide.","source":"https://arxiv.org/abs/1101.2900"},"cen-a":{"aspect":0.9779,"depth":1,"relief":0.004,"fade":0.9,"isDouble":false,"isShell":false,"basis":"measured","why":"A great ball of stars with a thin, bent disc of dust inside it, measured as rings of different tilts. We see that disc almost edge-on, which makes the dark band. The ball is taken to be as deep as it is wide.","source":"https://arxiv.org/abs/0912.0632"},"lmc":{"aspect":1.1173,"depth":0.8,"relief":0.03,"fade":0.85,"isDouble":false,"disc":{"lean":25.3,"long":229.89,"nearSide":-1},"basis":"measured","why":"A thick disc of stars, tilted 25°, with its north-eastern side nearer to us. Its outer edge, beyond this photo, is bent.","source":"https://arxiv.org/abs/2410.05374","isShell":false},"smc":{"aspect":0.885,"depth":1.5,"relief":0.05,"fade":0.85,"isDouble":false,"isShell":false,"basis":"measured","why":"Not a disc but an egg of old stars that points almost straight at us: about 1.4 times as deep as it is wide. Its young stars reach even farther, through 80,000 to 100,000 light-years. The star balls 47 Tucanae and NGC 362 in the photo belong to our own galaxy, so they stay behind on the way there.","source":"https://arxiv.org/abs/1707.04500"},"m45":{"aspect":0.73,"depth":0.5,"relief":0.05,"fade":0.8,"isDouble":false,"basis":"measured","why":"Each star stands at its own distance, as measured by ESA’s Gaia. The brightest ones dazzle Gaia, so they stand in the middle. On which side of them the blue dust lies is not known: it is drawn around them.","source":"https://gea.esac.esa.int/archive/","isShell":false},"m13":{"aspect":1,"depth":1,"relief":0,"fade":0.9,"isDouble":false,"isShell":false,"basis":"model","why":"A ball of stars as deep as it is wide. Half of its light comes from the inner 11 light-years. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.","source":"https://people.smp.uq.edu.au/HolgerBaumgardt/globular/"},"omega-cen":{"aspect":0.94,"depth":1,"relief":0,"fade":0.9,"isDouble":false,"isShell":false,"basis":"model","why":"A ball of stars that its spin has flattened to 78% of its width. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.","source":"https://arxiv.org/abs/astro-ph/0509228"},"47-tuc":{"aspect":1,"depth":1,"relief":0,"fade":0.9,"isDouble":false,"isShell":false,"basis":"model","why":"A ball of stars with a very dense middle. Half of its light comes from the inner 13 light-years. How deep each single star stands is drawn by chance, following how the stars crowd towards the middle.","source":"https://people.smp.uq.edu.au/HolgerBaumgardt/globular/"}}')},36480,e=>{"use strict";let t=e.i(35048).default;e.s(["DEPTH_BASIS",0,{measured:"Depth: measured",model:"Depth: from a scientific model",estimate:"Depth: an estimate"},"shapeOf",0,e=>t[e]])},87968,31451,e=>{"use strict";var t=e.i(90072),a=e.i(36480),i=e.i(90201),s=e.i(19435),r=e.i(53700),l=e.i(19698),o=e.i(19109);let[n,h]=[.25,12],[u,d]=[3,14],c=e=>Math.tan(t.MathUtils.degToRad(e/2)),f={share:0,wideness:1,photoShown:0,away:0},p={zoom:1,x:0,y:0},m=new t.Quaternion,g=new t.Euler;class v{id=null;elapsed=2.6;start={rotation:new t.Quaternion,tangent:c(45),share:0};last={rotation:new t.Quaternion,tangent:c(45)};aim=new t.Quaternion;wanted={zoom:1,x:0,y:0};current={zoom:1,x:0,y:0};flight=new l.Flight;get isOn(){return null!==this.id}zoom(e){l.flight.share>0?this.flight.zoom(e):this.wanted.zoom=t.MathUtils.clamp(this.wanted.zoom*e,n,h)}drag(e,a,s){let r=this.id&&(0,i.getDeepSkyObject)(this.id);if(!r)return;if(l.flight.share>0)return void this.flight.drag(e,a);let[o,n]=(0,i.photoHalfSize)(r),h=2*this.last.tangent/s;this.wanted.x=t.MathUtils.clamp(this.wanted.x-e*h/o,-1,1),this.wanted.y=t.MathUtils.clamp(this.wanted.y+a*h/n,-1,1)}update(e,o){let n,{deepSkyId:h,deepSkyFrom:v}=(0,s.getSolarView)();h!==this.id&&this.turnTo(h),this.elapsed+=o;let w=(0,r.getView)().reducedMotion?1:(n=Math.min(1,this.elapsed/2.6))*n*n*(n*(6*n-15)+10);f.share=t.MathUtils.lerp(this.start.share,+!!this.id,w);let y=c(45),b=this.id&&(0,i.getDeepSkyObject)(this.id),x=m.copy(e.quaternion);if(b){let t=(0,r.getView)().reducedMotion?1:1-Math.exp(-9*o);for(let e of["zoom","x","y"])this.current[e]+=(this.wanted[e]-this.current[e])*t;let[a,s]=(0,i.photoHalfSize)(b);y=Math.min(c(45),Math.max(s,a/e.aspect)/.95*this.current.zoom),g.set(Math.atan(this.current.y*s),-Math.atan(this.current.x*a),0),x.setFromEuler(g).premultiply(this.aim)}let{rotation:S,tangent:M}=this.last;S.slerpQuaternions(this.start.rotation,x,w);let D=Math.min(1.2,this.start.rotation.angleTo(x))*Math.sin(Math.PI*w);if(this.last.tangent=w>=1?y:Math.min(c(45),Math.exp(t.MathUtils.lerp(Math.log(this.start.tangent),Math.log(y),w)+D)),e.quaternion.copy(S),b&&(0,a.shapeOf)(b.id)){let t=w>=1&&f.photoShown>=1;l.flight.share>0&&Object.assign(this.wanted,p),this.last.tangent=this.flight.update(e,b,x,this.last.tangent,c(45),t&&"nearby"===v,o),S.copy(e.quaternion)}if(this.last.tangent!==M){let a;a=this.last.tangent,e.fov=t.MathUtils.radToDeg(2*Math.atan(a)),e.updateProjectionMatrix()}f.away=t.MathUtils.smoothstep(l.flight.share,0,.02)*f.share,f.wideness=b&&l.flight.share>0?0:t.MathUtils.smoothstep(e.fov,u,d)}turnTo(e){this.id=e,this.elapsed=0,this.start.rotation.copy(this.last.rotation),this.start.tangent=this.last.tangent,this.start.share=f.share,Object.assign(this.wanted,p),Object.assign(this.current,p);let a=e&&(0,i.getDeepSkyObject)(e);a&&(this.aim.copy(function(e){let[a,s,r]=(({towards:e,right:t,up:a})=>[e,t,a])((0,i.photoAxes)(e)).map(e=>new t.Vector3(...e).applyQuaternion(o.SKY_TURN));return new t.Quaternion().setFromRotationMatrix(new t.Matrix4().makeBasis(s,r,a.negate()))}(a)),this.flight.reset())}}e.s(["Telescope",0,v,"WIDE_FOV",0,45,"telescope",0,f],87968);var w=e.i(43476),y=e.i(71645),b=e.i(71753),x=e.i(97335),S=e.i(84955),M=e.i(78623);let D=`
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
`,z=`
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
`,k=`
  uniform vec2 uCentre; // clip space
  uniform vec2 uSize;
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy * 2.0;
    gl_Position = vec4(uCentre + position.xy * uSize, 0.0, 1.0);
  }
`,T=`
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
`,[E,R]=[new t.Vector3,new t.Vector3];function P(){let e=(0,y.useRef)(null),a=(0,y.useMemo)(()=>new t.ShaderMaterial({vertexShader:D,fragmentShader:z}),[]);return(0,y.useEffect)(()=>()=>a.dispose(),[a]),(0,b.useFrame)(()=>{e.current&&((0,o.toScene)([0,0,0],e.current.position),e.current.scale.setScalar(695700*o.solarFrame.unitsPerKm))}),(0,w.jsx)("mesh",{ref:e,material:a,frustumCulled:!1,children:(0,w.jsx)("sphereGeometry",{args:[1,96,48]})})}function C({shareSeen:e=()=>1,widest:a=1/0}){let i=(0,y.useRef)(null),r=(0,y.useRef)(0),l=(0,y.useMemo)(()=>new t.ShaderMaterial({vertexShader:k,fragmentShader:T,uniforms:{uCentre:{value:new t.Vector2},uSize:{value:new t.Vector2},uStrength:{value:1},uDisc:{value:0}},blending:t.AdditiveBlending,transparent:!0,depthTest:!1,depthWrite:!1}),[]);(0,y.useEffect)(()=>()=>l.dispose(),[l]),(0,b.useFrame)(({camera:n,size:h})=>{if(!i.current)return;(0,o.toScene)([0,0,0],E);let u=E.dot(n.getWorldDirection(A))>0;if(i.current.visible=u,!u)return;let d=695700*o.solarFrame.pixelsPerTangent*o.solarFrame.unitsPerKm/E.length(),c="sun"===(0,s.getSolarView)().focusId,f=Math.max(Math.min((0,x.roomIn)(h).height*(c?.1:.42),a*o.solarFrame.pixelsPerTangent),2.2*d);r.current=f/o.solarFrame.pixelsPerTangent,l.uniforms.uDisc.value=d/f,l.uniforms.uStrength.value=function(){let{eye:e,days:a}=o.solarFrame,i=e.map(e=>-e),s=Math.hypot(...i),r=695700/s,l=1;for(let o of S.BODIES){if("planet"!==o.kind&&"moon"!==o.kind&&"dwarf"!==o.kind)continue;let n=(0,M.positionOf)(o.id,a);if(!n)continue;let h=n.map((t,a)=>t-e[a]),u=Math.hypot(...h);if(u>s)continue;let d=((0,S.radiusKm)(o)??0)/u;if(d<.05*r)continue;let c=(h[0]*i[0]+h[1]*i[1]+h[2]*i[2])/(u*s),f=Math.acos(t.MathUtils.clamp(c,-1,1));l=Math.min(l,1-Math.min(1,(d/r)**2)*(1-t.MathUtils.smoothstep(f,Math.abs(d-r),d+r)))}return l}()*e()});let n=(0,y.useCallback)((e,t,a)=>{let{elements:i}=a.projectionMatrix;R.copy(E).project(a),l.uniforms.uCentre.value.set(R.x,R.y),l.uniforms.uSize.value.set(i[0],i[5]).multiplyScalar(2*r.current)},[l]);return(0,w.jsx)("mesh",{ref:i,material:l,frustumCulled:!1,renderOrder:20,raycast:()=>null,onBeforeRender:n,children:(0,w.jsx)("planeGeometry",{})})}let A=new t.Vector3;e.s(["Sun",0,()=>(0,w.jsxs)(w.Fragment,{children:[(0,w.jsx)(P,{}),(0,w.jsx)(C,{})]}),"SunDisc",0,P,"SunGlare",0,C],31451)},86207,55687,e=>{"use strict";var t=e.i(43476),a=e.i(71645),i=e.i(71753),s=e.i(15080),r=e.i(90072),l=e.i(36480),o=e.i(53700),n=e.i(87968),h=e.i(19698);let u={high:[192,112],low:[128,72]},d=new r.PlaneGeometry(2,2),c=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,f=`
  float light(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`,p=`
  uniform sampler2D uShape;
  uniform float uDepth;
  vec3 tile(float index, vec2 uv) {
    vec2 margin = 0.5 / vec2(textureSize(uShape, 0));
    float share = 1.0 / 4.0;
    vec2 low = vec2(index * share, 0.0) + margin;
    return texture2D(uShape, clamp(vec2((uv.x + index) * share, uv.y), low, low + vec2(share, 1.0) - 2.0 * margin)).rgb;
  }
  vec3 fromSrgb(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
`,m=`
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y) * 2.0 - 1.0;
  }
`,g=`
  precision highp float;
  ${f} ${m} ${p}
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
  ${f} ${m} ${p}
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
`,y=(e,t)=>new r.ShaderMaterial({vertexShader:c,fragmentShader:e,uniforms:t,depthTest:!1,depthWrite:!1});function b(e,t,a,i=0){let s=new r.Mesh(d,t);s.frustumCulled=!1,e.setRenderTarget(a,i),e.render(s,new r.Camera)}let x=`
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
`,D=`
  precision highp float;
  precision highp sampler3D;
  ${x} ${S} ${p}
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
`,z=`
    vPlace = place;
    vClear = clearView(place);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`,k=`
  precision highp sampler3D;
  ${x}
  uniform sampler2D uReliefMap;
  uniform float uIsBack;
  varying vec3 vPlace;
  varying float vClear;
  void main() {
    vec4 relief = texture2D(uReliefMap, uv);
    vec3 place = vec3(position.xy * uHalf.xy, mix(relief.r, relief.g, uIsBack));
  ${z}
`,T=`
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
  ${z}
`,E=e=>`
  precision highp float;
  ${S} ${p}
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
`,R={blending:r.AdditiveBlending,transparent:!0,depthTest:!1,depthWrite:!1,side:r.DoubleSide},P={high:6e5,low:26e4},C={high:3e6,low:1e6},A={high:72,low:40},F={high:384,low:224},U=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,V=`
  uniform sampler2D uPicture;
  varying vec2 vUv;
  void main() { gl_FragColor = texture2D(uPicture, vUv); }
`,O=`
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
`,B=(e,t,a)=>new r.ShaderMaterial({vertexShader:U,fragmentShader:e,uniforms:t,depthTest:!1,depthWrite:!1,...a?{blending:r.CustomBlending,blendSrc:r.OneFactor,blendDst:r.OneMinusSrcAlphaFactor}:{blending:r.NoBlending}}),_=()=>new r.WebGLRenderTarget(4,4,{type:r.HalfFloatType,depthBuffer:!1}),j=new r.Vector3;class I{eye;quality;develop;volume;half;hazeScene;detailScene;haze;picture;disc;constructor(e,t,a,i,s){this.eye=i,this.quality=s,this.hazeScene=new r.Scene,this.detailScene=new r.Scene,this.haze=_(),this.picture=_(),this.disc=a.disc?function({lean:e,long:t,nearSide:a}){let[i,s]=[r.MathUtils.degToRad(t),Math.tan(r.MathUtils.degToRad(e))*a];return new r.Vector3(s*Math.sin(i),-s*Math.cos(i),1).normalize()}(a.disc):null,this.volume=function(e,t,a,i,s){let[l,o]=u[s],n=Math.round(l/Math.max(1,i.aspect)),h=Math.round(n*i.aspect),d=new r.WebGL3DRenderTarget(n,h,o,{depthBuffer:!1});d.texture.minFilter=d.texture.magFilter=r.LinearFilter,d.texture.generateMipmaps=!1;let c={type:r.HalfFloatType,depthBuffer:!1},f=new r.WebGLRenderTarget(512,512,c),p=new r.WebGLRenderTarget(n,h,c),m={uGas:{value:t},uShape:{value:a},uDepth:{value:i.depth},uAspect:{value:i.aspect},uRelief:{value:i.relief},uTexels:{value:t.image.width}},x=y(g,m),S=y(v,{...m,uSlice:{value:0},uVoxels:{value:n},uIsShell:{value:+!!i.isShell}}),M=y(w,{uVolume:{value:d.texture},uReliefMap:{value:f.texture},uDepth:{value:i.depth}}),D={target:e.getRenderTarget(),toneMapping:e.toneMapping};e.toneMapping=r.NoToneMapping,b(e,x,f);for(let t=0;t<o;t++)S.uniforms.uSlice.value=(t+.5)/o*2-1,b(e,S,d,t);return b(e,M,p),e.setRenderTarget(D.target),e.toneMapping=D.toneMapping,[x,S,M].forEach(e=>e.dispose()),{volume:d,relief:f,veil:p,dispose:()=>[d,f,p].forEach(e=>e.dispose())}}(e,t.gas,t.shape,a,s);const l=((e,t,a,i,s)=>({uGas:{value:e},uShape:{value:t},uDepth:{value:i.depth},uVolume:{value:a.volume.texture},uVeil:{value:a.veil.texture},uReliefMap:{value:a.relief.texture},uFade:{value:i.fade},uHalf:{value:new r.Vector3(1,i.aspect,i.depth)},uEye:{value:s}}))(t.gas,t.shape,this.volume,a,i);this.half=l.uHalf.value,this.hazeScene.add(new r.Mesh(new r.BoxGeometry(2*this.half.x,2*this.half.y,2*this.half.z),((e,t)=>new r.ShaderMaterial({vertexShader:M,fragmentShader:D,uniforms:{...e,uSteps:{value:t}},side:r.BackSide,depthTest:!1,depthWrite:!1,blending:r.NoBlending}))(l,A[s])));const o=new r.Mesh(new r.PlaneGeometry(2,2),B(V,{uPicture:{value:this.haze.texture}},!1));o.renderOrder=-1,this.detailScene.add(o,...function(e,t,a){return e.shells?e.shells.map(e=>new r.Mesh(new r.SphereGeometry(1,a,a/2),new r.ShaderMaterial({vertexShader:T,fragmentShader:E(!0),uniforms:{...t,uIsBack:{value:0},uShare:{value:1},uShell:{value:function({centre:e,axes:t,turn:a,tilt:i}){let[s,l]=[r.MathUtils.degToRad(a),r.MathUtils.degToRad(i)];return new r.Matrix4().makeTranslation(...e).multiply(new r.Matrix4().makeRotationZ(s)).multiply(new r.Matrix4().makeRotationY(l)).multiply(new r.Matrix4().makeScale(...t))}(e)},uCentre:{value:new r.Vector3(...e.centre)}},...R}))):(e.isDouble?[!1,!0]:[!1]).map(e=>new r.Mesh(new r.PlaneGeometry(2,2,a,a),new r.ShaderMaterial({vertexShader:k,fragmentShader:E(!1),uniforms:{...t,uIsBack:{value:+!!e},uShare:{value:1}},...R})))}(a,l,F[s])),this.meshes().forEach(e=>{e.frustumCulled=!1}),this.develop=B(O,{uPicture:{value:this.picture.texture},uOpacity:{value:0},uExposure:{value:1},uSqueeze:{value:0}},!0)}meshes(){return[...this.hazeScene.children,...this.detailScene.children]}paint(e,t,a,i,s){let{uniforms:l}=this.develop;if(l.uOpacity.value=s,0===s)return;for(let e of(l.uSqueeze.value=h.flight.share,l.uExposure.value=r.MathUtils.lerp(1,this.exposure(),h.flight.share),[this.hazeScene,this.detailScene]))e.position.copy(h.flight.centre),e.quaternion.copy(h.flight.axes);let[o,n,u]=[e.getRenderTarget(),e.getClearAlpha(),e.toneMapping];e.setClearAlpha(0),e.toneMapping=r.NoToneMapping,this.fill(e,this.haze,this.hazeScene,t,a,i,P[this.quality]),this.fill(e,this.picture,this.detailScene,t,a,i,C[this.quality]),e.setRenderTarget(o),e.setClearAlpha(n),e.toneMapping=u}exposure(){return(j.copy(this.eye).normalize(),this.disc)?(Math.max(Math.abs(j.dot(this.disc)),.16)/Math.max(this.disc.z,.16))**.65:r.MathUtils.lerp(.72,1,Math.abs(j.z))}fill(e,t,a,i,s,r,l){let o=Math.min(1,Math.sqrt(l/(s*r)));t.setSize(Math.round(s*o),Math.round(r*o)),e.setRenderTarget(t),e.clear(),e.render(a,i)}dispose(){for(let{geometry:e,material:t}of this.meshes())e.dispose(),t.dispose();[this.volume,this.haze,this.picture,this.develop].forEach(e=>e.dispose())}}var H=e.i(97335);let[G,N]=[12,16e3],$=`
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
`,q=`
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
`;function W({geometry:e,cloud:l,eye:o}){let{size:u,viewport:d}=(0,s.useThree)(),c=(0,a.useMemo)(()=>new r.ShaderMaterial({vertexShader:$,fragmentShader:q,uniforms:{uVolume:{value:l?.volume.volume.texture??null},uHalf:{value:l?.half??new r.Vector3(1,1,1)},uHasCloud:{value:+!!l},uEye:{value:o},uDistance:{value:1},uEarth:{value:1},uPhotoPx:{value:1},uPixelRatio:{value:1},uOpacity:{value:1}},blending:r.AdditiveBlending,transparent:!0,depthTest:!1,depthWrite:!1}),[l,o]);return(0,a.useEffect)(()=>()=>c.dispose(),[c]),(0,i.useFrame)(({camera:e})=>{let{uniforms:t}=c,a=Math.tan(r.MathUtils.degToRad(e.fov/2));t.uDistance.value=h.flight.distance,t.uEarth.value=h.flight.earthDistance,t.uPhotoPx.value=(0,H.roomIn)(u).height/(a*h.flight.distance)/1400,t.uPixelRatio.value=d.dpr,t.uOpacity.value=n.telescope.away}),(0,t.jsx)("points",{geometry:e,material:c,renderOrder:-6,frustumCulled:!1,raycast:()=>null})}function K({painter:e}){let{size:a,viewport:r}=(0,s.useThree)();return(0,i.useFrame)(({gl:t,camera:i})=>{e.paint(t,i,a.width*r.dpr,a.height*r.dpr,n.telescope.away)}),(0,t.jsx)("mesh",{material:e.develop,renderOrder:-8,frustumCulled:!1,raycast:()=>null,children:(0,t.jsx)("planeGeometry",{args:[2,2]})})}let Q=new r.Quaternion;e.s(["Cloud",0,function({id:e}){let n=(0,a.useMemo)(()=>new r.Vector3,[]),u=function(e,t,i){let r=(0,s.useThree)(e=>e.gl),{quality:l}=(0,o.useView)(),[n,h]=(0,a.useState)(null);return(0,a.useEffect)(()=>{if(!e)return;let a=new I(r,e,t,i,l);return h(a),()=>{h(null),a.dispose()}},[r,e,t,l,i]),n}(function(e){let[t,i]=(0,a.useState)(null);return(0,a.useEffect)(()=>{let t=!1,a=new r.TextureLoader,s=Promise.all(["gas","depth"].map(t=>a.loadAsync(`/textures/deep-sky/${e}-${t}.webp`)));return s.then(([e,a])=>{t||(e.colorSpace=r.SRGBColorSpace,a.colorSpace=r.NoColorSpace,a.generateMipmaps=!1,a.minFilter=a.magFilter=r.LinearFilter,i({gas:e,shape:a}))}).catch(t=>console.warn(`[SKYPORT] ${e} cannot be shown in 3D:`,t)),()=>{t=!0,s.then(e=>e.forEach(e=>e.dispose())).catch(()=>void 0)}},[e]),t}(e),(0,l.shapeOf)(e),n),d=function(e){let[t,i]=(0,a.useState)(null);return(0,a.useEffect)(()=>{let t=!1,a=null;return fetch(`/data/deep-sky/${e}.stars`).then(e=>{if(!e.ok)throw Error(`HTTP ${e.status}`);return e.arrayBuffer()}).then(e=>{t||i(a=function(e){let t=new DataView(e),a=Math.floor(e.byteLength/G),[i,s,l]=[new Float32Array(3*a),new Float32Array(3*a),new Float32Array(a)],o=new r.Color;for(let e=0;e<a;e++){let a=e*G,n=t.getFloat32(a+4,!0),u=1-n/h.flight.earthDistance;i.set([t.getInt16(a,!0)/N*u,t.getInt16(a+2,!0)/N*u,n],3*e),o.setRGB(t.getUint8(a+8)/255,t.getUint8(a+9)/255,t.getUint8(a+10)/255,r.SRGBColorSpace),s.set([o.r,o.g,o.b],3*e),l[e]=10**(t.getUint8(a+11)/24-2)}let n=new r.BufferGeometry;return n.setAttribute("position",new r.BufferAttribute(i,3)),n.setAttribute("tint",new r.BufferAttribute(s,3)),n.setAttribute("flux",new r.BufferAttribute(l,1)),n}(e))}).catch(t=>console.warn(`[SKYPORT] Stars of ${e} unavailable:`,t)),()=>{t=!0,a?.dispose()}},[e]),t}(e),c=(0,a.useRef)(null);return(0,a.useEffect)(()=>(h.flight.isReady=null!==u&&null!==d,()=>{h.flight.isReady=!1}),[u,d]),(0,i.useFrame)(()=>{n.copy(h.flight.centre).negate().applyQuaternion(Q.copy(h.flight.axes).invert()),c.current&&(c.current.visible=h.flight.share>0,c.current.position.copy(h.flight.centre),c.current.quaternion.copy(h.flight.axes))},-50),(0,t.jsxs)(t.Fragment,{children:[u&&(0,t.jsx)(K,{painter:u}),(0,t.jsx)("group",{ref:c,visible:!1,children:d&&u&&(0,t.jsx)(W,{geometry:d,cloud:u,eye:n})})]})}],86207);var L=e.i(84955),Y=e.i(78623),Z=e.i(39875),J=e.i(19435),X=e.i(19109),ee=e.i(85328),et=e.i(95571);let ea=new r.Vector3;function ei({body:e,geometry:r,sizeOf:l}){let o=(0,a.useRef)(null),n=(0,s.useThree)(e=>e.gl.capabilities.getMaxAnisotropy()),h=(0,a.useMemo)(()=>(0,ee.surfaceOf)(e),[e]);(0,a.useEffect)(()=>()=>h.dispose(),[h]);let u=(0,a.useMemo)(()=>(0,ee.halfAxesOf)(e),[e]),d=Math.max(u.x,u.y,u.z);return(0,i.useFrame)(()=>{if(!o.current)return;let{days:t,unitsPerKm:a}=X.solarFrame,i=(0,Y.positionOf)(e.id,t);if(o.current.visible=!1,!i)return;(0,X.toScene)(i,ea);let s=(0,X.pixelRadius)(d,ea.length());s<1.1||(s>5&&(()=>{let{uniforms:t,userData:a}=h,i=e.hiddenMap&&(0,J.getSolarView)().underClouds,s="earth"===e.id?"/textures/earth-day-4k.jpg":i?e.hiddenMap.map:e.map??"";if(s===a.map)return;if(a.map=s,!s){t.uHasMap.value=0;return}let r=(e,i)=>{a.map===s&&(t[i].value=e,t.uHasMap.value=1)},l=t=>console.warn(`[SKYPORT] No picture of ${e.name}:`,t);(0,et.loadMap)(s,n).then(e=>r(e,"uMap")).catch(l),"earth"===e.id&&(0,et.loadMap)("/textures/earth-masks-4k.jpg",n).then(e=>r(e,"uMasks")).catch(l),"saturn"===e.id&&(0,Z.loadRings)().then(e=>{t.uRings.value=e}).catch(l)})(),(0,ee.lightWorld)(h,e,t,o.current.quaternion),o.current.position.copy(ea),o.current.scale.copy(u).multiplyScalar(a*(l?.(e.id)??1)),o.current.visible=!0)}),(0,t.jsx)("mesh",{ref:o,geometry:r,material:h,frustumCulled:!1,visible:!1})}let es=["planet","dwarf","moon","asteroid","comet"];e.s(["Worlds",0,function({ids:e,sizeOf:i}){let s=(0,a.useMemo)(()=>new r.SphereGeometry(1,128,80),[]);return(0,a.useEffect)(()=>()=>s.dispose(),[s]),L.BODIES.filter(t=>es.includes(t.kind)&&null!==(0,L.radiusKm)(t)&&(!e||e.includes(t.id))).map(e=>(0,t.jsx)(ei,{body:e,geometry:s,sizeOf:i},e.id))}],55687)}]);