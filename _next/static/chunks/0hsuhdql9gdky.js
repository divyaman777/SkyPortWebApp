(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,8361,e=>{"use strict";let t,n;var i=e.i(43476),r=e.i(71645),a=e.i(94908),s=e.i(48256),o=e.i(52571),l=e.i(75254);let d=(0,l.default)("moon",[["path",{d:"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401",key:"kfwtm"}]]);var c=e.i(97250),u=e.i(51975),f=e.i(32393);let h=new Map;var m=e.i(86193),p=e.i(57190),x=e.i(80993),g=e.i(88740),b=e.i(33814),v=e.i(40172),w=e.i(67731),y=e.i(99774),S=e.i(19315),j=e.i(84119),M=e.i(27918),E=e.i(19679),A=e.i(75305),N=e.i(15416),k=e.i(59640),L=e.i(1995);let T=e=>{let{siteId:t,focus:n}=(0,y.getSiteView)();return e.site.id!==t?2:+(e.name!==n)},_=()=>new L.LabelBoard(T);function D({board:e,items:t}){let{showLabels:n,siteId:r}=(0,y.useSiteView)();return(0,i.jsxs)("div",{className:"absolute inset-0 overflow-hidden [contain:strict] pointer-events-none font-mono",children:[n&&t.map(({key:t,name:n,site:a,object:s})=>(0,i.jsxs)("button",{ref:e.register(t),onClick:()=>{a.id!==r&&(0,y.visitSite)(a.id),(0,y.lookAt)(n)},title:`Look at ${n}`,style:{visibility:"hidden",color:b.SITE_KINDS[a.kind].color},className:"absolute left-0 top-0 pointer-events-auto whitespace-nowrap text-[11px] px-1.5 py-0.5 rounded bg-black/45 hover:bg-black/75 will-change-transform after:absolute after:left-1/2 after:top-full after:h-2.5 after:w-px after:bg-current after:opacity-60",children:[s?"":"◦ ",n]},t)),(0,i.jsx)(k.Compass,{ref:e.registerCompass})]})}let O=(0,l.default)("crosshair",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"22",x2:"18",y1:"12",y2:"12",key:"l9bcsi"}],["line",{x1:"6",x2:"2",y1:"12",y2:"12",key:"13hhkx"}],["line",{x1:"12",x2:"12",y1:"6",y2:"2",key:"10w3f3"}],["line",{x1:"12",x2:"12",y1:"22",y2:"18",key:"15g9kq"}]]);var U=e.i(26827),z=e.i(31035);let B={dishDiameterM:"dish",reflectorDiameterM:"dish",apertureDiameterM:"dish",reflectorLongAxisM:"dish, long side",reflectorShortAxisM:"dish, short side",primaryMirrorM:"main mirror",ringDiameterM:"ring",armLengthM:"each arm",cylinderLengthM:"each trough, length",cylinderWidthM:"each trough, width",overallHeightM:"height",maxHeightM:"height",totalBuildingHeightM:"height",domeTopHeightM:"height",enclosureHeightM:"building height",buildingHeightM:"building height",heightM:"height",tallestHeightM:"tallest",lengthM:"length",widthM:"width",depthM:"depth",towerHeightM:"tower",domeDiameterM:"dome",enclosureDiameterM:"building width",enclosureBaseDiameterM:"base width",subreflectorDiameterM:"second mirror",secondaryMirrorM:"second mirror",secondaryDiameterM:"second mirror",stationDiameterM:"each station",tileWidthM:"each tile",elementHeightM:"panel height",maxDistanceFromCentreM:"farthest from the centre",maxBaselineM:"farthest apart"};function C(e){return e>=1e3?`${(e/1e3).toLocaleString("en-US",{maximumFractionDigits:1})} km`:e<1?`${(100*e).toLocaleString("en-US",{maximumFractionDigits:1})} cm`:`${e.toLocaleString("en-US",{maximumFractionDigits:1})} m`}let F=e=>e.toLocaleString("en-US",{maximumFractionDigits:1});var I=e.i(67323);function R(e){(0,y.lookAt)(e),(0,x.revealView)()}function P({children:e}){return(0,i.jsx)("h3",{className:"text-tiny text-[#00D4FF] mb-2 caps",children:e})}let H=["Second","Minute","Hour"];function V({launch:e}){let[,t]=(0,r.useState)(0),n=!e.precision||H.includes(e.precision);(0,r.useEffect)(()=>{if(!n)return;let e=setInterval(()=>t(e=>e+1),1e3);return()=>clearInterval(e)},[n]);let a=new Date(e.net),s=n?a.toLocaleString("en-GB",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit",timeZoneName:"short"}):`${a.toLocaleDateString("en-GB",{month:"long",year:"numeric",..."Day"===e.precision&&{day:"numeric"}})}, time not fixed yet`;return(0,i.jsxs)("section",{className:"rounded border border-[#ff9a4d]/40 bg-[#ff9a4d]/10 p-2.5 text-xs leading-relaxed",children:[(0,i.jsx)("div",{className:"text-micro text-[#ff9a4d] caps",children:"Next launch from this pad"}),(0,i.jsx)("div",{className:"text-foreground mt-0.5",children:e.name.replace(" | ",": ")}),(0,i.jsxs)("div",{className:"text-muted-foreground",children:[s,n&&(0,i.jsx)("span",{className:"text-[#ff9a4d] ml-2 tabular-nums",children:(0,I.formatCountdown)(e.net)})]})]})}function $({names:e,dishes:t}){let n=e.flatMap(e=>t.get(e)??[]);return 0===n.length?null:(0,i.jsxs)("section",{children:[(0,i.jsx)(P,{children:"Right now"}),(0,i.jsx)("ul",{className:"space-y-1.5 text-xs",children:n.map(({dish:e,links:t,azimuth:n,elevation:r,activity:a})=>(0,i.jsxs)("li",{className:"flex gap-2",children:[(0,i.jsx)("span",{className:`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${t.length>0?"bg-[#6dffa8] animate-pulse":"bg-white/25"}`}),(0,i.jsxs)("span",{children:[(0,i.jsx)("button",{onClick:()=>R(e.replace("DSS","DSS-")),className:"text-foreground hover:underline",children:e.replace("DSS","DSS-")}),t.length>0?(0,i.jsxs)("span",{className:"text-[#a9ffcb]",children:[" talking to ",t.map(({spacecraft:e,dataRateBps:t})=>`${e}${t?` (${(0,f.formatDataRate)(t)})`:""}`).join(" and ")]}):(0,i.jsxs)("span",{className:"text-muted-foreground",children:[" ",a?a.toLowerCase():"not in use"]}),(0,i.jsxs)("span",{className:"text-muted-foreground",children:[", points ",Math.round(r),"° up towards ",Math.round(n),"°"]})]})]},e))}),(0,i.jsx)("p",{className:"text-micro text-muted-foreground mt-1.5",children:"Live from NASA’s Deep Space Network. The dishes in the 3D view point the same way."})]})}function W({site:e,rockets:t,shownId:n}){let[a,s]=(0,r.useState)(null),[o,l]=[e.rockets??[],e.history??[]],d=t.get(a??n??o[0]??l[0]??"");if(o.length+l.length===0)return null;let c=e=>{let n=d?.id===e;return(0,i.jsx)("button",{"aria-pressed":n,onClick:()=>{s(e),(0,v.hasRocketModel)(e)&&((0,y.setSiteView)({rocketId:e}),(0,x.revealView)())},className:`text-xs px-2.5 py-1.5 rounded border transition-colors ${n?"border-[#ff9a4d] text-[#ffb77d] bg-[#ff9a4d]/10":"border-white/15 text-foreground hover:border-white/50"}`,children:t.get(e)?.name??e},e)};return(0,i.jsxs)("section",{className:"space-y-2.5",children:[o.length>0&&(0,i.jsxs)("div",{children:[(0,i.jsx)(P,{children:"Rockets that fly from here"}),(0,i.jsx)("div",{className:"flex flex-wrap gap-1.5",children:o.map(c)})]}),l.length>0&&(0,i.jsxs)("div",{children:[(0,i.jsx)(P,{children:"Rockets that flew from here"}),(0,i.jsx)("div",{className:"flex flex-wrap gap-1.5",children:l.map(c)})]}),d&&(0,i.jsxs)("div",{children:[d.look&&(0,i.jsx)("p",{className:"text-xs leading-relaxed text-foreground/85 font-sans",children:d.look}),!(0,v.hasRocketModel)(d.id)&&(0,i.jsxs)("p",{className:"text-xs text-[#FFB300] mt-1.5",children:["Not shown in 3D: ",d.dims.heightM?"no clear photo of it is published":"its height is not published","."]}),(0,i.jsx)(U.FactTable,{rows:function({dims:e,massAtLiftoffT:t,thrustAtLiftoffKN:n,payloadLeoKg:i,firstFlight:r,stages:a,maker:s}){let o=a.map(({engines:e,engineCount:t})=>t?`${t} \xd7 ${e}`:e);return[["Built by",s],["First flight",r],["Height",null!==e.heightM&&C(e.heightM)],["Weight at launch",null!==t&&`${F(t)} tonnes`],["Thrust at launch",null!==n&&`${F(n)} kN, enough to lift ${F(Math.round(n/9.80665))} tonnes`],["Can carry to low orbit",null!==i&&`${F(i/1e3)} tonnes`],["Engines, bottom to top",o.join("; ")]].filter(e=>!!e[1])}(d)}),v.ROCKET_SHAPES[d.id]?.jointsFromPhotos&&(0,i.jsx)("p",{className:"text-micro text-muted-foreground mt-1.5",children:"Height and widths as published. Where one stage meets the next was read from photos."})]}),null!==n&&(0,i.jsx)("button",{onClick:()=>(0,y.setSiteView)({rocketId:null}),className:"text-tiny text-muted-foreground hover:text-foreground underline underline-offset-2",children:"Empty the pad"})]})}function G({site:e,items:t}){let{focus:n}=(0,y.useSiteView)(),r=t.filter(t=>t.site.id===e.id),a=r.filter(({name:t})=>!e.hardware.some(e=>e.name===t)),s=[...e.hardware.map(e=>({name:e.name,look:e.look,size:function({dims:e}){let t=new Set;return Object.entries(B).flatMap(([n,i])=>{let r=e[n];return null==r||t.has(i)?[]:(t.add(i),[`${i} ${C(r)}`])}).slice(0,4).join(", ")}(e),item:r.find(({name:t})=>t===e.name)})),...a.map(e=>({name:e.name,look:null,size:`height ${Math.round(e.height)} m`,item:e}))];return(0,i.jsxs)("section",{children:[(0,i.jsx)(P,{children:"What stands here"}),(0,i.jsx)("ul",{className:"space-y-2.5 text-xs",children:s.map(({name:e,look:t,size:r,item:a})=>(0,i.jsxs)("li",{className:n===e?"border-l-2 border-[#00D4FF] pl-2":"",children:[(0,i.jsxs)("div",{className:"flex items-start justify-between gap-2",children:[(0,i.jsxs)("span",{className:"text-foreground",children:[e,r&&(0,i.jsxs)("span",{className:"text-muted-foreground",children:[": ",r]})]}),a&&(0,i.jsx)("button",{onClick:()=>R(e),"aria-label":`Look at ${e}`,title:"Look at it",className:"p-1 -m-1 text-[#00D4FF] hover:text-white flex-shrink-0",children:(0,i.jsx)(O,{className:"w-4 h-4"})})]}),t&&(0,i.jsx)("p",{className:"text-muted-foreground font-sans leading-relaxed mt-0.5",children:t}),a&&!a.object&&(0,i.jsx)("p",{className:"text-micro text-[#FFB300]/80",children:"Marked by its name only: not enough of its sizes are published for a true model."})]},e))})]})}function K({site:e,place:t}){let n=[...new Set([t.ground.far.photo,...t.ground.near.flatMap(({photo:e})=>e??[])].map(({credit:e,date:t})=>t?`${e} (${t})`:e))],r=[...new Set(e.models.flatMap(({source:e})=>e??[]))];return(0,i.jsxs)("footer",{className:"text-micro text-muted-foreground leading-relaxed space-y-1.5 pt-1",children:[(0,i.jsx)("p",{children:"Models are simplified and built to published sizes. Where none are published, sizes are measured in photos, maps and scans, and details inside domes are typical. Which way a dish or dome faces is live only for NASA’s Deep Space Network."}),e.scan&&(0,i.jsxs)("p",{children:["Within 250 m: ground, buildings, tanks and trees where a laser scan of ",e.scan.year," (",e.scan.by,") found them and the newer photo still shows them. What walls and trees look like, nobody recorded: those are typical ones, and the trees are those of the region’s natural forest (RESOLVE Ecoregions 2017)."]}),e.mapped&&(0,i.jsxs)("p",{children:["Within 250 m: ","everything"===e.mapped&&"roads, rails, ","buildings and tanks stand where the map has them (© OpenStreetMap contributors, Overture Maps Foundation, Google, Microsoft), trees where Meta and the World Resources Institute measured their height from space."," ","everything"===e.mapped&&"No sharp photo of this place is free to use: colours are those that the satellite saw, 10 m apart. ","Typical, because nobody recorded them: the height of most buildings, ","everything"===e.mapped&&"the width of roads, ","what walls and the round covers of antennas look like, and the trees, which are those of the region’s natural forest (RESOLVE Ecoregions 2017)."]}),(0,i.jsxs)("p",{children:["Ground: ",n.join("; "),". Dishes that stand here as models are taken out of the photos. Finer grain than the photos have is added from scans of ordinary soil, grass and rock (ambientCG). Heights: Terrain Tiles (Mapzen, SRTM and others). Out to the horizon: © ESA WorldCover 2021, contains modified Copernicus Sentinel data."]}),(0,i.jsx)("p",{children:"The light is calculated for a clear day; real weather is not shown."}),r.length>0&&(0,i.jsxs)("p",{children:["Positions of towers: ",r.join("; ").replace("OpenStreetMap","© OpenStreetMap contributors"),"."]}),(0,i.jsxs)("p",{children:["Facts:"," ",e.sources.map((e,t)=>(0,i.jsxs)("span",{children:[t>0&&", ",(0,i.jsx)("a",{href:e,target:"_blank",rel:"noopener noreferrer",className:"text-[#00D4FF] hover:underline",children:new URL(e).hostname.replace(/^www\./,"")})]},e)),"."]})]})}function q({site:e,place:t,items:n,dishes:a,rockets:s,shownRocketId:o,phone:l}){let{one:d,color:c}=b.SITE_KINDS[e.kind],u=function(e){let t=e?.[0],[n,i]=(0,r.useState)(null);return(0,r.useEffect)(()=>{if(void 0===t)return;let e=!1;return(0,I.fetchNextLaunchFrom)(t).then(n=>{e||i({padId:t,launch:n})}).catch(e=>console.warn("[SKYPORT] Next launch unavailable:",e)),()=>{e=!0}},[t]),null!==n&&n.padId===t?n.launch:null}(e.launchLibraryPadIds),f=t.sites.filter(({id:t})=>t!==e.id);return(0,i.jsxs)(z.PlacePanel,{name:e.name,isNameLong:!0,kind:d,note:`${e.town}${e.town.includes(e.country)?"":`, ${e.country}`}`,color:c,onClose:()=>(0,y.setSiteView)({isPanelOpen:!1}),...l,children:[(0,i.jsx)("p",{className:"text-[13px] leading-relaxed text-foreground/90 font-sans",children:e.summary}),e.shownAs&&(0,i.jsx)("p",{className:"text-xs text-muted-foreground leading-relaxed",children:e.shownAs}),e.arms&&(0,i.jsxs)("p",{className:"text-xs text-[#ff8a80]",children:["The red lines show where the laser light runs",e.arms.isUnderground?", deep below the surface":", inside long tubes on the ground","."]}),u&&(0,i.jsx)(V,{launch:u}),(0,i.jsx)($,{names:e.hardware.map(({name:e})=>e),dishes:a}),(0,i.jsx)(W,{site:e,rockets:s,shownId:o}),(0,i.jsx)(U.FactTable,{rows:[["Status",e.status],["Run by",e.operator],...e.since?[["Since",e.since]]:[],...null!==e.elevationM?[["Height above the sea",`${e.elevationM.toLocaleString("en-US")} m`]]:[],...e.facts.map(({label:e,value:t})=>[e,t])]}),(0,i.jsx)(G,{site:e,items:n}),f.length>0&&(0,i.jsxs)("section",{children:[(0,i.jsx)(P,{children:"Nearby"}),(0,i.jsx)("div",{className:"flex flex-wrap gap-1.5",children:f.map(({id:e,name:t,kind:n})=>(0,i.jsx)("button",{onClick:()=>(0,y.visitSite)(e),className:"text-xs px-2.5 py-1.5 rounded border border-white/15 hover:border-white/50 transition-colors text-left",style:{color:b.SITE_KINDS[n].color},children:t},e))})]}),(0,i.jsx)(K,{site:e,place:t})]})}let Y=Object.keys(b.SITE_KINDS),J=b.PLACES.flatMap(({country:e,sites:t})=>t.map(t=>({...t,country:e})));function Q({onPicked:e}){let{siteId:t}=(0,y.useSiteView)(),[n,a]=(0,r.useState)(""),s=(0,r.useMemo)(()=>{let e=n.trim().toLowerCase(),t=J.filter(({name:t,keywords:n,country:i})=>`${t} ${n} ${i}`.toLowerCase().includes(e));return Y.map(e=>({kind:e,sites:t.filter(t=>t.kind===e)})).filter(({sites:e})=>e.length>0)},[n]);return(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("div",{className:"p-2 border-b border-white/10",children:(0,i.jsx)("input",{value:n,onChange:e=>a(e.target.value),placeholder:"Name, country or rocket","aria-label":"Find a site by name, country or rocket",className:"w-full bg-black/40 rounded px-2 py-1.5 text-base sm:text-xs outline-none border border-white/10 focus:border-[#00D4FF]"})}),(0,i.jsxs)("div",{className:"overflow-y-auto p-2 space-y-3",children:[s.map(({kind:n,sites:r})=>(0,i.jsxs)("section",{children:[(0,i.jsx)("h3",{className:"text-micro px-1 mb-1 caps",style:{color:b.SITE_KINDS[n].color},children:b.SITE_KINDS[n].many}),r.map(n=>(0,i.jsxs)("button",{onClick:()=>{(0,y.visitSite)(n.id),e()},"aria-pressed":t===n.id,className:`w-full flex justify-between gap-3 text-left text-xs px-2 py-1.5 rounded transition-colors ${t===n.id?"bg-white/15":"hover:bg-white/10"}`,children:[(0,i.jsx)("span",{className:(0,b.isAtWork)(n)?"text-foreground":"text-muted-foreground",children:n.name}),(0,i.jsx)("span",{className:"text-muted-foreground flex-shrink-0",children:n.country})]},n.id))]},n)),0===s.length&&(0,i.jsx)("p",{className:"text-xs text-muted-foreground p-2",children:"Nothing by that name here."})]})]})}var X=e.i(75056),Z=e.i(71753),ee=e.i(90072),et=e.i(53700),en=e.i(76364),ei=e.i(61866),er=e.i(31067),ea=e.i(15080),es=ee,eo=ee;let el=new eo.Box3,ed=new eo.Vector3;class ec extends eo.InstancedBufferGeometry{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry",this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute("position",new eo.Float32BufferAttribute([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute("uv",new eo.Float32BufferAttribute([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return void 0!==t&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),null!==this.boundingBox&&this.computeBoundingBox(),null!==this.boundingSphere&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new eo.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceStart",new eo.InterleavedBufferAttribute(n,3,0)),this.setAttribute("instanceEnd",new eo.InterleavedBufferAttribute(n,3,3)),this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e,t=3){let n;e instanceof Float32Array?n=e:Array.isArray(e)&&(n=new Float32Array(e));let i=new eo.InstancedInterleavedBuffer(n,2*t,1);return this.setAttribute("instanceColorStart",new eo.InterleavedBufferAttribute(i,t,0)),this.setAttribute("instanceColorEnd",new eo.InterleavedBufferAttribute(i,t,t)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new eo.WireframeGeometry(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){null===this.boundingBox&&(this.boundingBox=new eo.Box3);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;void 0!==e&&void 0!==t&&(this.boundingBox.setFromBufferAttribute(e),el.setFromBufferAttribute(t),this.boundingBox.union(el))}computeBoundingSphere(){null===this.boundingSphere&&(this.boundingSphere=new eo.Sphere),null===this.boundingBox&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(void 0!==e&&void 0!==t){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let i=0;for(let r=0,a=e.count;r<a;r++)ed.fromBufferAttribute(e,r),i=Math.max(i,n.distanceToSquared(ed)),ed.fromBufferAttribute(t,r),i=Math.max(i,n.distanceToSquared(ed));this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}applyMatrix(e){return console.warn("THREE.LineSegmentsGeometry: applyMatrix() has been renamed to applyMatrix4()."),this.applyMatrix4(e)}}var eu=ee,ef=e.i(8560);let eh=parseInt(ee.REVISION.replace(/\D+/g,""));class em extends eu.ShaderMaterial{constructor(e){super({type:"LineMaterial",uniforms:eu.UniformsUtils.clone(eu.UniformsUtils.merge([ef.UniformsLib.common,ef.UniformsLib.fog,{worldUnits:{value:1},linewidth:{value:1},resolution:{value:new eu.Vector2(1,1)},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}}])),vertexShader:`
				#include <common>
				#include <fog_pars_vertex>
				#include <logdepthbuf_pars_vertex>
				#include <clipping_planes_pars_vertex>

				uniform float linewidth;
				uniform vec2 resolution;

				attribute vec3 instanceStart;
				attribute vec3 instanceEnd;

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
						attribute vec4 instanceColorStart;
						attribute vec4 instanceColorEnd;
					#else
						varying vec3 vLineColor;
						attribute vec3 instanceColorStart;
						attribute vec3 instanceColorEnd;
					#endif
				#endif

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#ifdef USE_DASH

					uniform float dashScale;
					attribute float instanceDistanceStart;
					attribute float instanceDistanceEnd;
					varying float vLineDistance;

				#endif

				void trimSegment( const in vec4 start, inout vec4 end ) {

					// trim end segment so it terminates between the camera plane and the near plane

					// conservative estimate of the near plane
					float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
					float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column
					float nearEstimate = - 0.5 * b / a;

					float alpha = ( nearEstimate - start.z ) / ( end.z - start.z );

					end.xyz = mix( start.xyz, end.xyz, alpha );

				}

				void main() {

					#ifdef USE_COLOR

						vLineColor = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

					#endif

					#ifdef USE_DASH

						vLineDistance = ( position.y < 0.5 ) ? dashScale * instanceDistanceStart : dashScale * instanceDistanceEnd;
						vUv = uv;

					#endif

					float aspect = resolution.x / resolution.y;

					// camera space
					vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
					vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

					#ifdef WORLD_UNITS

						worldStart = start.xyz;
						worldEnd = end.xyz;

					#else

						vUv = uv;

					#endif

					// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
					// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
					// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
					// perhaps there is a more elegant solution -- WestLangley

					bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

					if ( perspective ) {

						if ( start.z < 0.0 && end.z >= 0.0 ) {

							trimSegment( start, end );

						} else if ( end.z < 0.0 && start.z >= 0.0 ) {

							trimSegment( end, start );

						}

					}

					// clip space
					vec4 clipStart = projectionMatrix * start;
					vec4 clipEnd = projectionMatrix * end;

					// ndc space
					vec3 ndcStart = clipStart.xyz / clipStart.w;
					vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

					// direction
					vec2 dir = ndcEnd.xy - ndcStart.xy;

					// account for clip-space aspect ratio
					dir.x *= aspect;
					dir = normalize( dir );

					#ifdef WORLD_UNITS

						// get the offset direction as perpendicular to the view vector
						vec3 worldDir = normalize( end.xyz - start.xyz );
						vec3 offset;
						if ( position.y < 0.5 ) {

							offset = normalize( cross( start.xyz, worldDir ) );

						} else {

							offset = normalize( cross( end.xyz, worldDir ) );

						}

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						float forwardOffset = dot( worldDir, vec3( 0.0, 0.0, 1.0 ) );

						// don't extend the line if we're rendering dashes because we
						// won't be rendering the endcaps
						#ifndef USE_DASH

							// extend the line bounds to encompass  endcaps
							start.xyz += - worldDir * linewidth * 0.5;
							end.xyz += worldDir * linewidth * 0.5;

							// shift the position of the quad so it hugs the forward edge of the line
							offset.xy -= dir * forwardOffset;
							offset.z += 0.5;

						#endif

						// endcaps
						if ( position.y > 1.0 || position.y < 0.0 ) {

							offset.xy += dir * 2.0 * forwardOffset;

						}

						// adjust for linewidth
						offset *= linewidth * 0.5;

						// set the world position
						worldPos = ( position.y < 0.5 ) ? start : end;
						worldPos.xyz += offset;

						// project the worldpos
						vec4 clip = projectionMatrix * worldPos;

						// shift the depth of the projected points so the line
						// segments overlap neatly
						vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;
						clip.z = clipPose.z * clip.w;

					#else

						vec2 offset = vec2( dir.y, - dir.x );
						// undo aspect ratio adjustment
						dir.x /= aspect;
						offset.x /= aspect;

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						// endcaps
						if ( position.y < 0.0 ) {

							offset += - dir;

						} else if ( position.y > 1.0 ) {

							offset += dir;

						}

						// adjust for linewidth
						offset *= linewidth;

						// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
						offset /= resolution.y;

						// select end
						vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

						// back to clip space
						offset *= clip.w;

						clip.xy += offset;

					#endif

					gl_Position = clip;

					vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

					#include <logdepthbuf_vertex>
					#include <clipping_planes_vertex>
					#include <fog_vertex>

				}
			`,fragmentShader:`
				uniform vec3 diffuse;
				uniform float opacity;
				uniform float linewidth;

				#ifdef USE_DASH

					uniform float dashOffset;
					uniform float dashSize;
					uniform float gapSize;

				#endif

				varying float vLineDistance;

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#include <common>
				#include <fog_pars_fragment>
				#include <logdepthbuf_pars_fragment>
				#include <clipping_planes_pars_fragment>

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
					#else
						varying vec3 vLineColor;
					#endif
				#endif

				vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

					float mua;
					float mub;

					vec3 p13 = p1 - p3;
					vec3 p43 = p4 - p3;

					vec3 p21 = p2 - p1;

					float d1343 = dot( p13, p43 );
					float d4321 = dot( p43, p21 );
					float d1321 = dot( p13, p21 );
					float d4343 = dot( p43, p43 );
					float d2121 = dot( p21, p21 );

					float denom = d2121 * d4343 - d4321 * d4321;

					float numer = d1343 * d4321 - d1321 * d4343;

					mua = numer / denom;
					mua = clamp( mua, 0.0, 1.0 );
					mub = ( d1343 + d4321 * ( mua ) ) / d4343;
					mub = clamp( mub, 0.0, 1.0 );

					return vec2( mua, mub );

				}

				void main() {

					#include <clipping_planes_fragment>

					#ifdef USE_DASH

						if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

						if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

					#endif

					float alpha = opacity;

					#ifdef WORLD_UNITS

						// Find the closest points on the view ray and the line segment
						vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
						vec3 lineDir = worldEnd - worldStart;
						vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

						vec3 p1 = worldStart + lineDir * params.x;
						vec3 p2 = rayEnd * params.y;
						vec3 delta = p1 - p2;
						float len = length( delta );
						float norm = len / linewidth;

						#ifndef USE_DASH

							#ifdef USE_ALPHA_TO_COVERAGE

								float dnorm = fwidth( norm );
								alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

							#else

								if ( norm > 0.5 ) {

									discard;

								}

							#endif

						#endif

					#else

						#ifdef USE_ALPHA_TO_COVERAGE

							// artifacts appear on some hardware if a derivative is taken within a conditional
							float a = vUv.x;
							float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
							float len2 = a * a + b * b;
							float dlen = fwidth( len2 );

							if ( abs( vUv.y ) > 1.0 ) {

								alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

							}

						#else

							if ( abs( vUv.y ) > 1.0 ) {

								float a = vUv.x;
								float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
								float len2 = a * a + b * b;

								if ( len2 > 1.0 ) discard;

							}

						#endif

					#endif

					vec4 diffuseColor = vec4( diffuse, alpha );
					#ifdef USE_COLOR
						#ifdef USE_LINE_COLOR_ALPHA
							diffuseColor *= vLineColor;
						#else
							diffuseColor.rgb *= vLineColor;
						#endif
					#endif

					#include <logdepthbuf_fragment>

					gl_FragColor = diffuseColor;

					#include <tonemapping_fragment>
					#include <${eh>=154?"colorspace_fragment":"encodings_fragment"}>
					#include <fog_fragment>
					#include <premultiplied_alpha_fragment>

				}
			`,clipping:!0}),this.isLineMaterial=!0,this.onBeforeCompile=function(){this.transparent?this.defines.USE_LINE_COLOR_ALPHA="1":delete this.defines.USE_LINE_COLOR_ALPHA},Object.defineProperties(this,{color:{enumerable:!0,get:function(){return this.uniforms.diffuse.value},set:function(e){this.uniforms.diffuse.value=e}},worldUnits:{enumerable:!0,get:function(){return"WORLD_UNITS"in this.defines},set:function(e){!0===e?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}},linewidth:{enumerable:!0,get:function(){return this.uniforms.linewidth.value},set:function(e){this.uniforms.linewidth.value=e}},dashed:{enumerable:!0,get:function(){return"USE_DASH"in this.defines},set(e){!!e!="USE_DASH"in this.defines&&(this.needsUpdate=!0),!0===e?this.defines.USE_DASH="":delete this.defines.USE_DASH}},dashScale:{enumerable:!0,get:function(){return this.uniforms.dashScale.value},set:function(e){this.uniforms.dashScale.value=e}},dashSize:{enumerable:!0,get:function(){return this.uniforms.dashSize.value},set:function(e){this.uniforms.dashSize.value=e}},dashOffset:{enumerable:!0,get:function(){return this.uniforms.dashOffset.value},set:function(e){this.uniforms.dashOffset.value=e}},gapSize:{enumerable:!0,get:function(){return this.uniforms.gapSize.value},set:function(e){this.uniforms.gapSize.value=e}},opacity:{enumerable:!0,get:function(){return this.uniforms.opacity.value},set:function(e){this.uniforms.opacity.value=e}},resolution:{enumerable:!0,get:function(){return this.uniforms.resolution.value},set:function(e){this.uniforms.resolution.value.copy(e)}},alphaToCoverage:{enumerable:!0,get:function(){return"USE_ALPHA_TO_COVERAGE"in this.defines},set:function(e){!!e!="USE_ALPHA_TO_COVERAGE"in this.defines&&(this.needsUpdate=!0),!0===e?(this.defines.USE_ALPHA_TO_COVERAGE="",this.extensions.derivatives=!0):(delete this.defines.USE_ALPHA_TO_COVERAGE,this.extensions.derivatives=!1)}}}),this.setValues(e)}}let ep=eh>=125?"uv1":"uv2",ex=new es.Vector4,eg=new es.Vector3,eb=new es.Vector3,ev=new es.Vector4,ew=new es.Vector4,ey=new es.Vector4,eS=new es.Vector3,ej=new es.Matrix4,eM=new es.Line3,eE=new es.Vector3,eA=new es.Box3,eN=new es.Sphere,ek=new es.Vector4;function eL(e,t,i){return ek.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),ek.multiplyScalar(1/ek.w),ek.x=n/i.width,ek.y=n/i.height,ek.applyMatrix4(e.projectionMatrixInverse),ek.multiplyScalar(1/ek.w),Math.abs(Math.max(ek.x,ek.y))}class eT extends es.Mesh{constructor(e=new ec,t=new em({color:0xffffff*Math.random()})){super(e,t),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,i=new Float32Array(2*t.count);for(let e=0,r=0,a=t.count;e<a;e++,r+=2)eg.fromBufferAttribute(t,e),eb.fromBufferAttribute(n,e),i[r]=0===r?0:i[r-1],i[r+1]=i[r]+eg.distanceTo(eb);let r=new es.InstancedInterleavedBuffer(i,2,1);return e.setAttribute("instanceDistanceStart",new es.InterleavedBufferAttribute(r,1,0)),e.setAttribute("instanceDistanceEnd",new es.InterleavedBufferAttribute(r,1,1)),this}raycast(e,i){let r,a,s=this.material.worldUnits,o=e.camera;null!==o||s||console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.');let l=void 0!==e.params.Line2&&e.params.Line2.threshold||0;t=e.ray;let d=this.matrixWorld,c=this.geometry,u=this.material;if(n=u.linewidth+l,null===c.boundingSphere&&c.computeBoundingSphere(),eN.copy(c.boundingSphere).applyMatrix4(d),s)r=.5*n;else{let e=Math.max(o.near,eN.distanceToPoint(t.origin));r=eL(o,e,u.resolution)}if(eN.radius+=r,!1!==t.intersectsSphere(eN)){if(null===c.boundingBox&&c.computeBoundingBox(),eA.copy(c.boundingBox).applyMatrix4(d),s)a=.5*n;else{let e=Math.max(o.near,eA.distanceToPoint(t.origin));a=eL(o,e,u.resolution)}eA.expandByScalar(a),!1!==t.intersectsBox(eA)&&(s?function(e,i){let r=e.matrixWorld,a=e.geometry,s=a.attributes.instanceStart,o=a.attributes.instanceEnd,l=Math.min(a.instanceCount,s.count);for(let a=0;a<l;a++){eM.start.fromBufferAttribute(s,a),eM.end.fromBufferAttribute(o,a),eM.applyMatrix4(r);let l=new es.Vector3,d=new es.Vector3;t.distanceSqToSegment(eM.start,eM.end,d,l),d.distanceTo(l)<.5*n&&i.push({point:d,pointOnLine:l,distance:t.origin.distanceTo(d),object:e,face:null,faceIndex:a,uv:null,[ep]:null})}}(this,i):function(e,i,r){let a=i.projectionMatrix,s=e.material.resolution,o=e.matrixWorld,l=e.geometry,d=l.attributes.instanceStart,c=l.attributes.instanceEnd,u=Math.min(l.instanceCount,d.count),f=-i.near;t.at(1,ey),ey.w=1,ey.applyMatrix4(i.matrixWorldInverse),ey.applyMatrix4(a),ey.multiplyScalar(1/ey.w),ey.x*=s.x/2,ey.y*=s.y/2,ey.z=0,eS.copy(ey),ej.multiplyMatrices(i.matrixWorldInverse,o);for(let i=0;i<u;i++){if(ev.fromBufferAttribute(d,i),ew.fromBufferAttribute(c,i),ev.w=1,ew.w=1,ev.applyMatrix4(ej),ew.applyMatrix4(ej),ev.z>f&&ew.z>f)continue;if(ev.z>f){let e=ev.z-ew.z,t=(ev.z-f)/e;ev.lerp(ew,t)}else if(ew.z>f){let e=ew.z-ev.z,t=(ew.z-f)/e;ew.lerp(ev,t)}ev.applyMatrix4(a),ew.applyMatrix4(a),ev.multiplyScalar(1/ev.w),ew.multiplyScalar(1/ew.w),ev.x*=s.x/2,ev.y*=s.y/2,ew.x*=s.x/2,ew.y*=s.y/2,eM.start.copy(ev),eM.start.z=0,eM.end.copy(ew),eM.end.z=0;let l=eM.closestPointToPointParameter(eS,!0);eM.at(l,eE);let u=es.MathUtils.lerp(ev.z,ew.z,l),h=u>=-1&&u<=1,m=eS.distanceTo(eE)<.5*n;if(h&&m){eM.start.fromBufferAttribute(d,i),eM.end.fromBufferAttribute(c,i),eM.start.applyMatrix4(o),eM.end.applyMatrix4(o);let n=new es.Vector3,a=new es.Vector3;t.distanceSqToSegment(eM.start,eM.end,a,n),r.push({point:a,pointOnLine:n,distance:t.origin.distanceTo(a),object:e,face:null,faceIndex:i,uv:null,[ep]:null})}}}(this,o,i))}}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(ex),this.material.uniforms.resolution.value.set(ex.z,ex.w))}}class e_ extends ec{constructor(){super(),this.isLineGeometry=!0,this.type="LineGeometry"}setPositions(e){let t=e.length-3,n=new Float32Array(2*t);for(let i=0;i<t;i+=3)n[2*i]=e[i],n[2*i+1]=e[i+1],n[2*i+2]=e[i+2],n[2*i+3]=e[i+3],n[2*i+4]=e[i+4],n[2*i+5]=e[i+5];return super.setPositions(n),this}setColors(e,t=3){let n=e.length-t,i=new Float32Array(2*n);if(3===t)for(let r=0;r<n;r+=t)i[2*r]=e[r],i[2*r+1]=e[r+1],i[2*r+2]=e[r+2],i[2*r+3]=e[r+3],i[2*r+4]=e[r+4],i[2*r+5]=e[r+5];else for(let r=0;r<n;r+=t)i[2*r]=e[r],i[2*r+1]=e[r+1],i[2*r+2]=e[r+2],i[2*r+3]=e[r+3],i[2*r+4]=e[r+4],i[2*r+5]=e[r+5],i[2*r+6]=e[r+6],i[2*r+7]=e[r+7];return super.setColors(i,t),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}}class eD extends eT{constructor(e=new e_,t=new em({color:0xffffff*Math.random()})){super(e,t),this.isLine2=!0,this.type="Line2"}}let eO=r.forwardRef(function({points:e,color:t=0xffffff,vertexColors:n,linewidth:i,lineWidth:a,segments:s,dashed:o,...l},d){var c,u;let f=(0,ea.useThree)(e=>e.size),h=r.useMemo(()=>s?new eT:new eD,[s]),[m]=r.useState(()=>new em),p=(null==n||null==(c=n[0])?void 0:c.length)===4?4:3,x=r.useMemo(()=>{let i=s?new ec:new e_,r=e.map(e=>{let t=Array.isArray(e);return e instanceof ee.Vector3||e instanceof ee.Vector4?[e.x,e.y,e.z]:e instanceof ee.Vector2?[e.x,e.y,0]:t&&3===e.length?[e[0],e[1],e[2]]:t&&2===e.length?[e[0],e[1],0]:e});if(i.setPositions(r.flat()),n){t=0xffffff;let e=n.map(e=>e instanceof ee.Color?e.toArray():e);i.setColors(e.flat(),p)}return i},[e,s,n,p]);return r.useLayoutEffect(()=>{h.computeLineDistances()},[e,h]),r.useLayoutEffect(()=>{o?m.defines.USE_DASH="":delete m.defines.USE_DASH,m.needsUpdate=!0},[o,m]),r.useEffect(()=>()=>{x.dispose(),m.dispose()},[x]),r.createElement("primitive",(0,er.default)({object:h,ref:d},l),r.createElement("primitive",{object:x,attach:"geometry"}),r.createElement("primitive",(0,er.default)({object:m,attach:"material",color:t,vertexColors:!!n,resolution:[f.width,f.height],linewidth:null!=(u=null!=i?i:a)?u:1,dashed:o,transparent:4===p},l)))});var eU=e.i(95142);function ez({place:e,site:t}){return(0,r.useMemo)(()=>{let{lengthM:n,azimuths:i}=t.arms,r=Math.ceil(n/50);return i.map(i=>Array.from({length:r+1},(a,s)=>{let o=(0,eU.onGround)(e,(0,eU.armEnd)(t.at,i,n*s/r));return o.setY(o.y+5)}))},[e,t]).map((e,t)=>(0,i.jsx)(eO,{points:e,color:"#ff4d4d",lineWidth:2.5,toneMapped:!1},t))}var eB=e.i(38187),eC=e.i(49253),eF=e.i(52260);let eI=e=>[e,{...e,a:[-e.a[0],e.a[1],e.a[2]],b:[-e.b[0],e.b[1],e.b[2]]}],eR=[{a:[-.055,1.02,0],b:[.055,1.02,0],from:.125,flat:.85},{a:[-.045,1.12,0],b:[-.05,1.25,0],from:.128,flat:.86},{a:[.045,1.12,0],b:[.05,1.25,0],from:.128,flat:.86},{a:[-.065,1.3,-.005],b:[.065,1.3,-.005],from:.13,flat:.82},{a:[-.12,1.41,-.01],b:[.12,1.41,-.01],from:.075}],eP=[{hex:"#2b2724",blend:.03,floor:0,limbs:[...eI({a:[.115,.045,-.04],b:[.135,.035,.14],from:.052,to:.045}),...eI({a:[.115,.05,-.03],b:[.112,.2,-.02],from:.052,to:.056})]},{hex:"#33415a",blend:.05,floor:.09,folds:.004,limbs:[...eI({a:[.112,.12,-.02],b:[.105,.48,.012],from:.068,to:.07}),...eI({a:[.105,.48,.012],b:[.085,.86,0],from:.07,to:.092}),{a:[-.05,.95,0],b:[.05,.95,0],from:.122,flat:.88}]},{hex:"#8a98a6",blend:.045,floor:.92,folds:.004,limbs:[...eR,...eI({a:[.185,1.4,-.01],b:[.25,1.14,-.025],from:.062,to:.052}),...eI({a:[.25,1.14,-.025],b:[.265,.9,.04],from:.05,to:.038}),{a:[0,1.43,-.01],b:[0,1.485,0],from:.07}]},{hex:"#c3cf35",blend:.04,floor:.96,ceiling:1.475,folds:.003,limbs:eR.map(e=>({...e,from:e.from+.013}))},...[1.04,1.2].map(e=>({hex:"#c9cdca",blend:.04,floor:e,ceiling:e+.05,folds:.003,limbs:eR.map(e=>({...e,from:e.from+.017}))})),{hex:"#a9714f",blend:.022,limbs:[{a:[0,1.46,0],b:[0,1.56,.012],from:.052},{a:[0,1.655,.002],b:[0,1.6,.03],from:.083,to:.058},{a:[0,1.625,.09],b:[0,1.605,.1],from:.011,to:.015},...eI({a:[.08,1.63,0],b:[.081,1.61,0],from:.013}),...eI({a:[.266,.89,.044],b:[.262,.8,.062],from:.03,to:.034}),...eI({a:[.262,.79,.064],b:[.255,.72,.07],from:.027,to:.018}),...eI({a:[.25,.83,.08],b:[.236,.775,.1],from:.014,to:.011})]},{hex:"#f1f2ef",blend:.012,floor:1.665,limbs:[{a:[0,1.682,-.014],b:[0,1.682,.014],from:.116}]},{hex:"#f1f2ef",blend:.01,floor:1.664,ceiling:1.682,limbs:[{a:[0,1.672,-.012],b:[0,1.672,.04],from:.13}]}];function eH(e){let t=function({limbs:e,blend:t,floor:n=-1,ceiling:i=9,folds:r=0}){return(a,s,o)=>{let l=1;for(let n of e){let e=function({a:e,b:t,from:n,to:i=n,flat:r=1},a,s,o){let[l,d,c]=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],[u,f,h]=[a-e[0],s-e[1],o-e[2]],m=Math.min(1,Math.max(0,(u*l+f*d+h*c)/(l*l+d*d+c*c)));return Math.hypot(u-l*m,f-d*m,(h-c*m)/r)-(n+(i-n)*m)}(n,a,s,o),i=Math.max(0,t-Math.abs(l-e))/t;l=Math.min(l,e)-i*i*t/4}return Math.max(l+r*Math.sin(46*s+9*Math.abs(a)+2.4*Math.sin(31*o+23*a))*Math.sin(17*s+12*o),n-s,s-i)}}(e),n=e.limbs.flatMap(({a:e,b:t,from:n,to:i=n})=>{let r=Math.max(n,i)+.03;return[e,t].flatMap(([e,t,n])=>[new ee.Vector3(e-r,t-r,n-r),new ee.Vector3(e+r,t+r,n+r)])}),{min:i,max:r}=new ee.Box3().setFromPoints(n),[a,s,o]=[r.x-i.x,r.y-i.y,r.z-i.z].map(e=>Math.ceil(e/.019)+1),l=(e,t,n)=>e+a*(t+s*n),d=new Float32Array(a*s*o);for(let e=0;e<o;e++)for(let n=0;n<s;n++)for(let r=0;r<a;r++)d[l(r,n,e)]=t(i.x+.019*r,i.y+.019*n,i.z+.019*e);let c=new Int32Array(d.length).fill(-1),[u,f,h]=[[],[],[]],m=[1,a,a*s];for(let e=0;e<o-1;e++)for(let n=0;n<s-1;n++)for(let r=0;r<a-1;r++){let a=l(r,n,e),s=[0,0,0],o=0;for(let e=0;e<3;e++){let[t,n]=[(e+1)%3,(e+2)%3];for(let[i,r]of[[0,0],[1,0],[0,1],[1,1]]){let l=a+i*m[t]+r*m[n],[c,u]=[d[l],d[l+m[e]]];c<0!=u<0&&(s[e]+=c/(c-u),s[t]+=i,s[n]+=r,o++)}}if(!o)continue;c[a]=u.length/3;let[h,p,x]=[i.x+(r+s[0]/o)*.019,i.y+(n+s[1]/o)*.019,i.z+(e+s[2]/o)*.019];u.push(h,p,x);f.push(...new ee.Vector3(t(h+.011399999999999999,p,x)-t(h-.011399999999999999,p,x),t(h,p+.011399999999999999,x)-t(h,p-.011399999999999999,x),t(h,p,x+.011399999999999999)-t(h,p,x-.011399999999999999)).normalize().toArray())}for(let e=1;e<o-1;e++)for(let t=1;t<s-1;t++)for(let n=1;n<a-1;n++){let i=l(n,t,e);for(let e=0;e<3;e++){let t=d[i]<0;if(t===d[i+m[e]]<0)continue;let[n,r]=[m[(e+1)%3],m[(e+2)%3]],[a,s,o,l]=[c[i-n-r],c[i-r],c[i],c[i-n]];h.push(...t?[a,s,o,a,o,l]:[a,o,s,a,l,o])}}let p=new ee.BufferGeometry;p.setAttribute("position",new ee.Float32BufferAttribute(u,3)),p.setAttribute("normal",new ee.Float32BufferAttribute(f,3));let x=new ee.Color(e.hex);return p.setAttribute("color",new ee.Float32BufferAttribute(u.map((e,t)=>[x.r,x.g,x.b][t%3]),3)),p.setIndex(h)}let eV=new ee.MeshStandardMaterial({vertexColors:!0,roughness:.82});function e$(){let e=eP.map(eH),t=new ee.Mesh((0,eF.mergeGeometries)(e),eV);return e.forEach(e=>e.dispose()),t.castShadow=t.receiveShadow=!0,t}var eW=e.i(43224),eG=e.i(23490),eK=e.i(85110),eq=e.i(10386);function eY(e,t){let n=new Float32Array(3*e.count),i=new ee.Vector3;for(let r=0;r<e.count;r++)i.fromBufferAttribute(e,r),t&&i.applyMatrix4(t),i.toArray(n,3*r);return new ee.BufferAttribute(n,3)}async function eJ(e){let{scene:t}=await new eG.GLTFLoader().setMeshoptDecoder(eK.MeshoptDecoder).loadAsync(`/models/${e}.glb`);t.updateMatrixWorld(!0);let n=new eq.Kit;return t.traverse(e=>{if(!(e instanceof ee.Mesh))return;let{position:t,normal:i,color:r}=e.geometry.attributes,a=new ee.BufferGeometry;a.setAttribute("position",eY(t,e.matrixWorld)),a.setAttribute("normal",eY(i)),a.setAttribute("color",eY(r)),a.setIndex(e.geometry.index),n.add(e.name,"#ffffff",a),e.geometry.dispose()}),n.build()}var eQ=e.i(38917),eX=e.i(78431),eZ=e.i(18694);let[e0,e1,e2]=["#b5611f","#9c501a",eQ.FINISHES.white[1]],e3=v.SHUTTLE.tank.diameter/2,e5=v.SHUTTLE.height-v.SHUTTLE.tank.length,e4={barrel:e5+2.95,intertank:35.5,oxygenTank:42.4},e9={segments:120},e6={cone:v.SHUTTLE.booster.length-5.55,joints:[9.3,17.4,25.55,33.65,37.35]};function e8(){let e=new eq.Kit,t=Array.from({length:10},(e,t)=>{let n=t/9*(Math.PI/2);return[e3*Math.sin(n),e4.barrel-2.95*Math.cos(n)]});for(let n of(e.revolve("foam",e0,[...t,[e3,e4.intertank]],e9),e.ribs("foam",e1,[e3,e3],e4.intertank,e4.oxygenTank-e4.intertank,108,.055,{isAt:e=>!(20>Math.abs(e%180-90))}),[90,270]))e.revolve("foam",e1,[[e3+.03,e4.intertank],[e3+.03,e4.oxygenTank]],{segments:120,heading:n,span:41});for(let t of[e4.intertank,e4.oxygenTank])e.revolve("foam","#c98a45",[[e3,t-.28],[e3+.07,t-.18],[e3+.07,t+.18],[e3,t+.28]],e9);let n=v.SHUTTLE.height-.55;for(let t of(e.revolve("foam",e0,[[e3,e4.oxygenTank],[e3,e4.oxygenTank+1.6]],e9),e.revolve("foam",e0,(0,eX.raised)((0,eX.bluntOgive)(e3,n-e4.oxygenTank-1.6,.42,26),e4.oxygenTank+1.6),e9),e.revolve("metal","#b9bbbc",[[.42,n-.32],[.3,n],[.05,n+.12],[.012,v.SHUTTLE.height]],{segments:32}),!function(e){for(let[t,n]of((0,eQ.addFeedLine)(e,eQ.FINISHES.foam,33,e3,e5+4.6,e4.oxygenTank-2.2,.22),[[24,.045],[27,.045],[-30,.05]]))e.tube("foam",e1,(0,eq.around)(e3+.1,t,e5+4),(0,eq.around)(e3+.1,t,e4.oxygenTank+1.5),n,n,8);let t=e3+1.1+.55,n=e4.intertank-.6;for(let i of[-1,1]){let r=14*i;e.at((0,eq.around)(e3-.05,r,n),0,()=>e.revolve("foam",e0,[[.36,-.36],[.26,.1],[.1,.3]],{segments:20})),e.tube("metal","#c9cbcb",(0,eq.around)(e3+.05,r,n),[0,n-.7,t],.09,.07);let a=(0,eq.around)(e3+.02,38*i,e5+6.2),s=[2.45*i,e5+3,t];e.tube("foam",e0,a,[...s],.2,.2,14),e.tube("foam",e0,(0,eq.around)(e3-.1,46*i,e5+3.1),[...s],.17,.17,14),e.box("foam",e0,[1.55*i,e5+3,t-.75],[.9,1.1,.6])}e.tube("foam",e0,[-2.45,e5+3,t-.25],[2.45,e5+3,t-.25],.2,.2,14)}(e),[90,270])){let n=new ee.Matrix4().makeRotationY(ee.MathUtils.degToRad(t)).setPosition(...(0,eq.around)(6.36,t));e.within(n,()=>(0,eZ.addSolidBooster)(e,{...e6,isBanded:270===t,hasLines:!1}));let[i,r]=[e3-.05,6.36-eZ.BOOSTER_RADIUS+.05];for(let[n,a]of(e.box("foam",e0,(0,eq.around)((i+r)/2,t,39),[.7,.7,r-i+.1],t),[[-20,-12],[20,12],[-15,13]]))e.tube("paint",e2,(0,eq.around)(i,t+n,e5+3.3),(0,eq.around)(5.66,t+a,e5+3.3),.1)}return e.build()}var e7=e.i(80790),te=e.i(77139);let tt={lite:!1,detailed:!0};function tn(e){(0,r.useEffect)(()=>(te.siteFrame.areShadowsStale=!0,()=>{te.siteFrame.areShadowsStale=!0}),[e])}function ti({id:e,position:t}){let n=(0,r.useMemo)(()=>(0,eW.buildRocket)(e),[e]);return tn(n),(0,r.useEffect)(()=>()=>(0,eW.disposeRocket)(n),[n]),(0,r.useEffect)(()=>{let{radius:e,bottom:i,top:r}=(0,eB.obstacleOf)(n);return(0,eB.addObstacle)({x:t.x,z:t.z,radius:e,bottom:i+t.y,top:r+t.y})},[n,t]),(0,i.jsx)("primitive",{object:n,position:t})}function tr({position:e}){let[t,n]=(0,r.useState)(null);return tn(t),(0,r.useEffect)(()=>{let e=!1,t=null;return eJ(e7.SLS_HARDWARE).then(i=>{t=i,e?(0,eW.disposeRocket)(i):n(i)},e=>console.warn("[sites] NASA's SLS hardware did not load",e)),()=>{e=!0,t&&(0,eW.disposeRocket)(t)}},[]),t&&(0,i.jsx)("primitive",{object:t,position:e})}function ta({position:e}){let t=(0,r.useMemo)(()=>({value:1}),[]),n=(0,eC.useSpacecraft)(v.SHUTTLE.orbiterFile,tt,t)?.root??null,a=(0,r.useMemo)(()=>n&&function(e){let[t,n,i]=[new ee.Vector3(0,1,0),new ee.Vector3(0,0,1),new ee.Vector3(1,0,0)],r=new ee.Quaternion().setFromRotationMatrix(new ee.Matrix4().makeBasis(t,n,i)),a=e.clone(!0);a.position.set(0,0,0),a.quaternion.copy(r);let{min:s}=new ee.Box3().setFromObject(a);return{quaternion:r,position:new ee.Vector3(0,3.4-s.y,e3+1.1-s.z)}}(n),[n]),s=(0,r.useMemo)(e8,[]);return tn(n),(0,r.useEffect)(()=>()=>(0,eW.disposeRocket)(s),[s]),(0,r.useEffect)(()=>(0,eB.addObstacle)({x:e.x,z:e.z,radius:12,bottom:e.y,top:e.y+v.SHUTTLE.height}),[e]),(0,i.jsxs)("group",{position:e,children:[(0,i.jsx)("primitive",{object:s}),n&&a&&(0,i.jsx)("primitive",{object:n,position:a.position,quaternion:a.quaternion})]})}function ts({id:e,position:t,groundY:n}){let a=(0,r.useMemo)(e$,[]);return(0,r.useEffect)(()=>()=>a.geometry.dispose(),[a]),(0,i.jsxs)(i.Fragment,{children:[v.ROCKET_SHAPES[e]?(0,i.jsx)(ti,{id:e,position:t}):(0,i.jsx)(ta,{position:t}),e===e7.SLS_HARDWARE&&(0,i.jsx)(tr,{position:t}),(0,i.jsx)("primitive",{object:a,position:[t.x+12,n,t.z+15]})]})}var to=e.i(99343),tl=e.i(33515);function td({item:e,dish:t}){let n=(0,r.useRef)(null);return(0,Z.useFrame)((i,r)=>{let a={azimuth:ee.MathUtils.degToRad(t.azimuth),elevation:ee.MathUtils.degToRad(t.elevation)},s=n.current;if(s){let e=Math.atan2(Math.sin(a.azimuth-s.azimuth),Math.cos(a.azimuth-s.azimuth)),t=a.elevation-s.elevation;if(Math.abs(e)+Math.abs(t)<.002)return;let n=1-Math.exp(-.8*Math.min(r,.1));s.azimuth+=e*n,s.elevation+=t*n}else n.current=a;e.built.aim(n.current.azimuth,n.current.elevation),te.siteFrame.areShadowsStale=!0}),null}function tc({items:e,dishes:t,isNight:n}){return(0,r.useEffect)(()=>{e.forEach(({built:e})=>e?.setOpen?.(n)),te.siteFrame.areShadowsStale=!0},[e,n]),(0,r.useEffect)(()=>{let t=e.flatMap(({obstacles:e})=>e.map(eB.addObstacle));return()=>t.forEach(e=>e())},[e]),(0,i.jsxs)(i.Fragment,{children:[e.map(({key:e,object:t})=>t&&(0,i.jsx)("primitive",{object:t},e)),e.map(e=>{let n=e.built?.aim&&t.get(e.name);return n&&(0,i.jsx)(td,{item:e,dish:n},e.key)})]})}var tu=e.i(21025),tf=e.i(64901);function th({board:e,items:t}){return(0,Z.useFrame)(({camera:n,size:i})=>e.update(t,n,i.width,i.height),-90),null}function tm({place:e,items:t,board:n,date:a,sun:s,dishes:o,rocketId:l,onReady:d}){let{quality:c}=(0,et.useView)(),{siteId:u,focus:f,flight:h}=(0,y.useSiteView)(),{details:m,terrain:p}=e,{size:x}=p.notes.far,g=p.closeups.find(e=>e.siteId===u)??null,b=(0,r.useMemo)(()=>(0,eU.framingOf)(e,t,u,f),[e,t,u,f]),w=(0,r.useMemo)(()=>{let t=m.sites.find(({id:e})=>e===u);return t?(0,eU.standOf)(e,t):null},[m,e,u]),S=(0,r.useCallback)(e=>{let n=(0,eB.hiddenShare)(b.target,b.radius,e,t.flatMap(({obstacles:e})=>e));if(!l||!w||f)return n;let i=t.flatMap(({object:e})=>e??[]);return n+(0,en.hiddenRocketShare)({position:w.position,height:(0,v.rocketHeight)(l)},e,i)},[b,t,l,w,f]),j=(0,r.useMemo)(()=>l&&w?t.map(e=>!e.built&&40>Math.hypot(e.position.x-w.position.x,e.position.z-w.position.z)?{...e,labelHeight:(0,v.rocketHeight)(l)+w.position.y-e.position.y}:e):t,[t,w,l]);return(0,i.jsxs)(X.Canvas,{camera:{fov:42,near:.5,far:3e5},dpr:"high"===c?[1,2]:[1,1.5],shadows:{type:ee.PCFSoftShadowMap},gl:{antialias:!0,powerPreference:"high-performance",toneMapping:tf.SITE_TONE_MAPPING},role:"img","aria-label":`${m.sites[0].name} and its surroundings in 3D`,children:[(0,i.jsx)(to.SiteCamera,{framing:b,flightNumber:h,sun:s,heightAt:p.heightAt,topAt:p.topAt,hiddenFrom:S,size:x}),(0,i.jsx)(th,{board:n,items:j}),(0,i.jsx)(tu.SiteSky,{date:a,sun:s,lat:m.lat,lon:m.lon,elevationM:p.notes.base}),(0,i.jsx)(tl.SiteGround,{placeId:m.id,terrain:p,close:g,onReady:d}),g&&(0,i.jsx)(ei.CloseSurroundings,{ground:g},g.siteId),(0,i.jsx)(tc,{items:t,dishes:o,isNight:s.altitude<-6}),m.sites.map(t=>t.arms&&(0,i.jsx)(ez,{place:e,site:t},t.id)),l&&w&&(0,i.jsx)(ts,{id:l,...w},l)]})}function tp({isDark:e,borrowed:t,sun:n}){return t?`Dark there now. Shown in ${t.isToday?"this morning’s light":"midsummer light, as the Sun does not rise there today"}.`:e?"The real sky there now, brightened so that you can see the site.":`Lit by the Sun as it stands there now, ${Math.round(n.altitude)}\xb0 up.`}function tx({className:e}){let{isLightNow:t}=(0,y.useSiteView)();return(0,i.jsx)("button",{onClick:()=>(0,y.setSiteView)({isLightNow:!t}),className:e,children:t?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(c.Sun,{className:"w-3.5 h-3.5"})," ",(0,i.jsx)("span",{className:"caps",children:"Show daylight"})]}):(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(d,{className:"w-3.5 h-3.5"})," ",(0,i.jsx)("span",{className:"caps",children:"Show the night"})]})})}function tg({light:e,rocketNote:t}){return(0,i.jsxs)("div",{className:"absolute bottom-3 left-1/2 -translate-x-1/2 z-30 glass-panel rounded px-3 py-2 font-mono text-[11px] w-max max-w-[calc(100%-1rem)] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:tp(e)}),e.isDark&&(0,i.jsx)(tx,{className:"flex items-center gap-1.5 text-[#FFB300] hover:text-white whitespace-nowrap"}),t&&(0,i.jsx)("span",{className:"text-[#ffb77d]",children:t})]})}e.s(["default",0,function(){var e,t;let n,{siteId:l,isPanelOpen:d,showLabels:c,isLightNow:k,rocketId:L}=(0,y.useSiteView)(),T=(0,b.placeOf)(l),{value:O,hasFailed:U}=(0,m.useLoaded)(T.id,w.loadPlace),z=function(){let[e,t]=(0,r.useState)(new Map);return(0,r.useEffect)(()=>{let e=!1;return(0,w.loadRockets)().then(n=>{e||t(n)}).catch(e=>console.warn("[SKYPORT] Rocket facts unavailable:",e)),()=>{e=!0}},[]),e}(),B=(e=T.lat,t=T.lon,n=function(){let[e,t]=(0,r.useState)(()=>new Date);return(0,r.useEffect)(()=>{let e=setInterval(()=>t(new Date),6e4);return()=>clearInterval(e)},[]),e}(),(0,r.useMemo)(()=>{let i=!(0,g.isDaylight)(n,e,t),r=i&&!k?(0,g.daylightAt)(n,e,t):null,a=r?.date??n;return{date:a,sun:(0,g.sunAt)(a,e,t),isDark:i,borrowed:r}},[n,e,t,k])),C=(0,r.useMemo)(_,[]),F=(0,r.useMemo)(()=>O?(0,eU.buildStage)(O):[],[O]);(0,r.useEffect)(()=>()=>{F.forEach(({object:e})=>e&&(0,N.disposeGeometry)(e))},[F]);let I=function(e){let[t,n]=(0,r.useState)(h);return(0,r.useEffect)(()=>{if(!e)return;let t=!1,i=async()=>{let e=await (0,f.fetchDsnDishes)();t||n(new Map(e.map(e=>[e.dish.replace("DSS","DSS-"),e])))};i();let r=setInterval(i,6e4);return()=>{t=!0,clearInterval(r)}},[e]),e?t:h}(T.id.startsWith("dsn-")),[R,P]=(0,r.useState)(null),H=(0,r.useCallback)(()=>P(T.id),[T.id]),[V,$]=(0,r.useState)(!1),W=(0,p.usePhone)(),G=(0,x.useOverlay)(),K=O?.details.sites.find(({id:e})=>e===l),Y=void 0!==L?L:K?.rockets?.find(v.hasRocketModel)??null,J=Y?z.get(Y):void 0,X=J?`${J.name}, ${Math.round((0,v.rocketHeight)(J.id))} m: shown for size, not live.`:null;return(0,r.useEffect)(()=>{let e=e=>{e.target===document.body&&"Escape"===e.key&&($(!1),(0,y.getSiteView)().isPanelOpen?(0,y.setSiteView)({isPanelOpen:!1}):(0,S.openWorld)("earth"))};return window.addEventListener("keydown",e),()=>window.removeEventListener("keydown",e)},[]),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("div",{className:(0,A.worldFrame)(d),children:(0,i.jsxs)("div",{className:"relative w-full h-full overflow-hidden",children:[O&&(0,i.jsx)(tm,{place:O,items:F,board:C,dishes:I,date:B.date,sun:B.sun,rocketId:Y,onReady:H},T.id),O&&(0,i.jsx)(D,{board:C,items:F}),(0,i.jsx)("div",{className:`absolute inset-0 bg-black flex items-center justify-center font-mono text-sm text-[#00FF41] transition-opacity duration-700 ${R===T.id?"opacity-0 pointer-events-none":""}`,role:"status",children:U?(0,i.jsx)("span",{className:"text-[#FFB300] px-6 text-center",children:"This place could not be loaded. Check your connection and try again."}):R!==T.id&&(0,i.jsx)("span",{className:"animate-pulse",children:"Coming down to the ground..."})}),!W&&(0,i.jsxs)(i.Fragment,{children:[V&&(0,i.jsx)("div",{className:"absolute inset-0 z-[34]",onClick:()=>$(!1)}),(0,i.jsxs)("div",{className:"absolute top-3 left-3 right-3 z-[35] font-mono text-[11px] flex flex-wrap items-start gap-2 pointer-events-none [&>*]:pointer-events-auto",children:[(0,i.jsxs)("button",{onClick:()=>(0,S.openWorld)("earth"),className:`${E.TOOLBAR_BUTTON} !text-[#7fb4ff]`,title:"Back to Earth and its satellites",children:[(0,i.jsx)(s.Globe,{className:"w-3.5 h-3.5"})," EARTH VIEW"]}),(0,i.jsx)(E.ToolbarMenu,{label:"GO TO",icon:(0,i.jsx)(a.Compass,{className:"w-3.5 h-3.5 text-[#FFB300]"}),isOpen:V,onToggle:()=>$(e=>!e),width:"sm:w-96",children:(0,i.jsx)(Q,{onPicked:()=>$(!1)})}),(0,i.jsxs)("button",{onClick:()=>(0,y.setSiteView)({showLabels:!c}),"aria-pressed":c,className:`${E.TOOLBAR_BUTTON} ${c?"!text-foreground":""}`,children:[(0,i.jsx)(u.Tag,{className:"w-3.5 h-3.5 text-[#00D4FF]"})," NAMES"]}),!d&&(0,i.jsxs)("button",{onClick:()=>(0,y.setSiteView)({isPanelOpen:!0}),className:E.TOOLBAR_BUTTON,children:[(0,i.jsx)(o.Info,{className:"w-3.5 h-3.5 text-[#6dffa8]"})," ABOUT"]})]}),(0,i.jsx)(tg,{light:B,rocketNote:X})]})]})}),W&&(0,i.jsxs)(M.PlaceBar,{back:"Earth",onBack:()=>(0,S.openWorld)("earth"),children:[(0,i.jsx)("button",{onClick:()=>(0,y.setSiteView)({showLabels:!c}),"aria-pressed":c,"aria-label":"Names",className:"phone-float",children:(0,i.jsx)(u.Tag,{className:`w-[19px] h-[19px] ${c?"text-[#00D4FF]":""}`})}),(0,i.jsxs)("button",{onClick:()=>(0,x.openOverlay)("places"),className:"phone-float px-4",children:[(0,i.jsx)(a.Compass,{className:"w-[19px] h-[19px]"})," Other sites"]})]}),(d||W)&&K&&O&&(0,i.jsx)(q,{site:K,place:O.details,items:F,dishes:I,rockets:z,shownRocketId:Y,phone:{isAlwaysThere:!0,caption:[tp(B),X].filter(Boolean).join(" "),floats:B.isDark&&(0,i.jsx)(tx,{className:"phone-float px-4 [&_svg]:w-[18px] [&_svg]:h-[18px] [&_svg]:text-[#FFB300]"})}},W?"sheet":K.id),W&&(0,i.jsx)(j.Leaving,{children:"places"===G&&(0,i.jsx)(M.PlacesSheet,{title:"Space sites",children:(0,i.jsx)(Q,{onPicked:x.closeOverlay})})})]})}],8361)}]);