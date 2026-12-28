(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,8361,e=>{"use strict";let t,n;var i=e.i(43476),r=e.i(71645),a=e.i(94908),s=e.i(48256),o=e.i(52571),l=e.i(75254);let d=(0,l.default)("moon",[["path",{d:"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401",key:"kfwtm"}]]);var c=e.i(97250),u=e.i(51975),f=e.i(32393);let h=new Map;var m=e.i(86193),p=e.i(88740),x=e.i(33814),g=e.i(40172),b=e.i(67731),v=e.i(99774),y=e.i(19315),w=e.i(19679),S=e.i(15416),M=e.i(59640),j=e.i(1995);let E=e=>{let{siteId:t,focus:n}=(0,v.getSiteView)();return e.site.id!==t?2:+(e.name!==n)},A=()=>new j.LabelBoard(E);function N({board:e,items:t}){let{showLabels:n,siteId:r}=(0,v.useSiteView)();return(0,i.jsxs)("div",{className:"absolute inset-0 overflow-hidden [contain:strict] pointer-events-none font-mono",children:[n&&t.map(({key:t,name:n,site:a,object:s})=>(0,i.jsxs)("button",{ref:e.register(t),onClick:()=>{a.id!==r&&(0,v.visitSite)(a.id),(0,v.lookAt)(n)},title:`Look at ${n}`,style:{visibility:"hidden",color:x.SITE_KINDS[a.kind].color},className:"absolute left-0 top-0 pointer-events-auto whitespace-nowrap text-[11px] px-1.5 py-0.5 rounded bg-black/45 hover:bg-black/75 will-change-transform after:absolute after:left-1/2 after:top-full after:h-2.5 after:w-px after:bg-current after:opacity-60",children:[s?"":"◦ ",n]},t)),(0,i.jsx)(M.Compass,{ref:e.registerCompass})]})}let L=(0,l.default)("crosshair",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"22",x2:"18",y1:"12",y2:"12",key:"l9bcsi"}],["line",{x1:"6",x2:"2",y1:"12",y2:"12",key:"13hhkx"}],["line",{x1:"12",x2:"12",y1:"6",y2:"2",key:"10w3f3"}],["line",{x1:"12",x2:"12",y1:"22",y2:"18",key:"15g9kq"}]]);var k=e.i(37727),T=e.i(26827),_=e.i(41164),O=e.i(59395),D=e.i(2660);let U={dishDiameterM:"dish",reflectorDiameterM:"dish",apertureDiameterM:"dish",reflectorLongAxisM:"dish, long side",reflectorShortAxisM:"dish, short side",primaryMirrorM:"main mirror",ringDiameterM:"ring",armLengthM:"each arm",cylinderLengthM:"each trough, length",cylinderWidthM:"each trough, width",overallHeightM:"height",maxHeightM:"height",totalBuildingHeightM:"height",domeTopHeightM:"height",enclosureHeightM:"building height",buildingHeightM:"building height",heightM:"height",tallestHeightM:"tallest",lengthM:"length",widthM:"width",depthM:"depth",towerHeightM:"tower",domeDiameterM:"dome",enclosureDiameterM:"building width",enclosureBaseDiameterM:"base width",subreflectorDiameterM:"second mirror",secondaryMirrorM:"second mirror",secondaryDiameterM:"second mirror",stationDiameterM:"each station",tileWidthM:"each tile",elementHeightM:"panel height",maxDistanceFromCentreM:"farthest from the centre",maxBaselineM:"farthest apart"};function z(e){return e>=1e3?`${(e/1e3).toLocaleString("en-US",{maximumFractionDigits:1})} km`:e<1?`${(100*e).toLocaleString("en-US",{maximumFractionDigits:1})} cm`:`${e.toLocaleString("en-US",{maximumFractionDigits:1})} m`}let C=e=>e.toLocaleString("en-US",{maximumFractionDigits:1});var B=e.i(67323);function F({children:e}){return(0,i.jsx)("h3",{className:"text-[11px] text-[#00D4FF] mb-2",children:e})}let I=["Second","Minute","Hour"];function R({launch:e}){let[,t]=(0,r.useState)(0),n=!e.precision||I.includes(e.precision);(0,r.useEffect)(()=>{if(!n)return;let e=setInterval(()=>t(e=>e+1),1e3);return()=>clearInterval(e)},[n]);let a=new Date(e.net),s=n?a.toLocaleString("en-GB",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit",timeZoneName:"short"}):`${a.toLocaleDateString("en-GB",{month:"long",year:"numeric",..."Day"===e.precision&&{day:"numeric"}})}, time not fixed yet`;return(0,i.jsxs)("section",{className:"rounded border border-[#ff9a4d]/40 bg-[#ff9a4d]/10 p-2.5 text-xs leading-relaxed",children:[(0,i.jsx)("div",{className:"text-[10px] text-[#ff9a4d]",children:"NEXT LAUNCH FROM THIS PAD"}),(0,i.jsx)("div",{className:"text-foreground mt-0.5",children:e.name.replace(" | ",": ")}),(0,i.jsxs)("div",{className:"text-muted-foreground",children:[s,n&&(0,i.jsx)("span",{className:"text-[#ff9a4d] ml-2 tabular-nums",children:(0,B.formatCountdown)(e.net)})]})]})}function H({names:e,dishes:t}){let n=e.flatMap(e=>t.get(e)??[]);return 0===n.length?null:(0,i.jsxs)("section",{children:[(0,i.jsx)(F,{children:"RIGHT NOW"}),(0,i.jsx)("ul",{className:"space-y-1.5 text-xs",children:n.map(({dish:e,links:t,azimuth:n,elevation:r,activity:a})=>(0,i.jsxs)("li",{className:"flex gap-2",children:[(0,i.jsx)("span",{className:`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${t.length>0?"bg-[#6dffa8] animate-pulse":"bg-white/25"}`}),(0,i.jsxs)("span",{children:[(0,i.jsx)("button",{onClick:()=>(0,v.lookAt)(e.replace("DSS","DSS-")),className:"text-foreground hover:underline",children:e.replace("DSS","DSS-")}),t.length>0?(0,i.jsxs)("span",{className:"text-[#a9ffcb]",children:[" talking to ",t.map(({spacecraft:e,dataRateBps:t})=>`${e}${t?` (${(0,f.formatDataRate)(t)})`:""}`).join(" and ")]}):(0,i.jsxs)("span",{className:"text-muted-foreground",children:[" ",a?a.toLowerCase():"not in use"]}),(0,i.jsxs)("span",{className:"text-muted-foreground",children:[", points ",Math.round(r),"° up towards ",Math.round(n),"°"]})]})]},e))}),(0,i.jsx)("p",{className:"text-[10px] text-muted-foreground mt-1.5",children:"Live from NASA’s Deep Space Network. The dishes in the 3D view point the same way."})]})}function P({site:e,rockets:t,shownId:n}){let[a,s]=(0,r.useState)(null),[o,l]=[e.rockets??[],e.history??[]],d=t.get(a??n??o[0]??l[0]??"");if(o.length+l.length===0)return null;let c=e=>{let n=d?.id===e;return(0,i.jsx)("button",{"aria-pressed":n,onClick:()=>{s(e),(0,g.hasRocketModel)(e)&&(0,v.setSiteView)({rocketId:e})},className:`text-xs px-2.5 py-1.5 rounded border transition-colors ${n?"border-[#ff9a4d] text-[#ffb77d] bg-[#ff9a4d]/10":"border-white/15 text-foreground hover:border-white/50"}`,children:t.get(e)?.name??e},e)};return(0,i.jsxs)("section",{className:"space-y-2.5",children:[o.length>0&&(0,i.jsxs)("div",{children:[(0,i.jsx)(F,{children:"ROCKETS THAT FLY FROM HERE"}),(0,i.jsx)("div",{className:"flex flex-wrap gap-1.5",children:o.map(c)})]}),l.length>0&&(0,i.jsxs)("div",{children:[(0,i.jsx)(F,{children:"ROCKETS THAT FLEW FROM HERE"}),(0,i.jsx)("div",{className:"flex flex-wrap gap-1.5",children:l.map(c)})]}),d&&(0,i.jsxs)("div",{children:[d.look&&(0,i.jsx)("p",{className:"text-xs leading-relaxed text-foreground/85 font-sans",children:d.look}),!(0,g.hasRocketModel)(d.id)&&(0,i.jsxs)("p",{className:"text-xs text-[#FFB300] mt-1.5",children:["Not shown in 3D: ",d.dims.heightM?"no clear photo of it is published":"its height is not published","."]}),(0,i.jsx)(T.FactTable,{rows:function({dims:e,massAtLiftoffT:t,thrustAtLiftoffKN:n,payloadLeoKg:i,firstFlight:r,stages:a,maker:s}){let o=a.map(({engines:e,engineCount:t})=>t?`${t} \xd7 ${e}`:e);return[["Built by",s],["First flight",r],["Height",null!==e.heightM&&z(e.heightM)],["Weight at launch",null!==t&&`${C(t)} tonnes`],["Thrust at launch",null!==n&&`${C(n)} kN, enough to lift ${C(Math.round(n/9.80665))} tonnes`],["Can carry to low orbit",null!==i&&`${C(i/1e3)} tonnes`],["Engines, bottom to top",o.join("; ")]].filter(e=>!!e[1])}(d)}),g.ROCKET_SHAPES[d.id]?.jointsFromPhotos&&(0,i.jsx)("p",{className:"text-[10px] text-muted-foreground mt-1.5",children:"Height and widths as published. Where one stage meets the next was read from photos."})]}),null!==n&&(0,i.jsx)("button",{onClick:()=>(0,v.setSiteView)({rocketId:null}),className:"text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2",children:"Empty the pad"})]})}function V({site:e,items:t}){let{focus:n}=(0,v.useSiteView)(),r=t.filter(t=>t.site.id===e.id),a=r.filter(({name:t})=>!e.hardware.some(e=>e.name===t)),s=[...e.hardware.map(e=>({name:e.name,look:e.look,size:function({dims:e}){let t=new Set;return Object.entries(U).flatMap(([n,i])=>{let r=e[n];return null==r||t.has(i)?[]:(t.add(i),[`${i} ${z(r)}`])}).slice(0,4).join(", ")}(e),item:r.find(({name:t})=>t===e.name)})),...a.map(e=>({name:e.name,look:null,size:`height ${Math.round(e.height)} m`,item:e}))];return(0,i.jsxs)("section",{children:[(0,i.jsx)(F,{children:"WHAT STANDS HERE"}),(0,i.jsx)("ul",{className:"space-y-2.5 text-xs",children:s.map(({name:e,look:t,size:r,item:a})=>(0,i.jsxs)("li",{className:n===e?"border-l-2 border-[#00D4FF] pl-2":"",children:[(0,i.jsxs)("div",{className:"flex items-start justify-between gap-2",children:[(0,i.jsxs)("span",{className:"text-foreground",children:[e,r&&(0,i.jsxs)("span",{className:"text-muted-foreground",children:[": ",r]})]}),a&&(0,i.jsx)("button",{onClick:()=>(0,v.lookAt)(e),"aria-label":`Look at ${e}`,title:"Look at it",className:"p-1 -m-1 text-[#00D4FF] hover:text-white flex-shrink-0",children:(0,i.jsx)(L,{className:"w-4 h-4"})})]}),t&&(0,i.jsx)("p",{className:"text-muted-foreground font-sans leading-relaxed mt-0.5",children:t}),a&&!a.object&&(0,i.jsx)("p",{className:"text-[10px] text-[#FFB300]/80",children:"Marked by its name only: not enough of its sizes are published for a true model."})]},e))})]})}function W({site:e,place:t}){let n=[...new Set([t.ground.far.photo,...t.ground.near.flatMap(({photo:e})=>e??[])].map(({credit:e,date:t})=>t?`${e} (${t})`:e))],r=[...new Set(e.models.flatMap(({source:e})=>e??[]))];return(0,i.jsxs)("footer",{className:"text-[10px] text-muted-foreground leading-relaxed space-y-1.5 pt-1",children:[(0,i.jsx)("p",{children:"Models are simplified and built to published sizes. Where none are published, sizes are measured in photos, maps and scans, and details inside domes are typical. Which way a dish or dome faces is live only for NASA’s Deep Space Network."}),e.scan&&(0,i.jsxs)("p",{children:["Within 250 m: ground, buildings, tanks and trees where a laser scan of ",e.scan.year," (",e.scan.by,") found them and the newer photo still shows them. What walls and trees look like, nobody recorded: those are typical ones, and the trees are those of the region’s natural forest (RESOLVE Ecoregions 2017)."]}),e.mapped&&(0,i.jsxs)("p",{children:["Within 250 m: ","everything"===e.mapped&&"roads, rails, ","buildings and tanks stand where the map has them (© OpenStreetMap contributors, Overture Maps Foundation, Google, Microsoft), trees where Meta and the World Resources Institute measured their height from space."," ","everything"===e.mapped&&"No sharp photo of this place is free to use: colours are those that the satellite saw, 10 m apart. ","Typical, because nobody recorded them: the height of most buildings, ","everything"===e.mapped&&"the width of roads, ","what walls and the round covers of antennas look like, and the trees, which are those of the region’s natural forest (RESOLVE Ecoregions 2017)."]}),(0,i.jsxs)("p",{children:["Ground: ",n.join("; "),". Dishes that stand here as models are taken out of the photos. Finer grain than the photos have is added from scans of ordinary soil, grass and rock (ambientCG). Heights: Terrain Tiles (Mapzen, SRTM and others). Out to the horizon: © ESA WorldCover 2021, contains modified Copernicus Sentinel data."]}),(0,i.jsx)("p",{children:"The light is calculated for a clear day; real weather is not shown."}),r.length>0&&(0,i.jsxs)("p",{children:["Positions of towers: ",r.join("; ").replace("OpenStreetMap","© OpenStreetMap contributors"),"."]}),(0,i.jsxs)("p",{children:["Facts:"," ",e.sources.map((e,t)=>(0,i.jsxs)("span",{children:[t>0&&", ",(0,i.jsx)("a",{href:e,target:"_blank",rel:"noopener noreferrer",className:"text-[#00D4FF] hover:underline",children:new URL(e).hostname.replace(/^www\./,"")})]},e)),"."]})]})}function $({site:e,place:t,items:n,dishes:a,rockets:s,shownRocketId:o}){let{one:l,color:d}=x.SITE_KINDS[e.kind],c=function(e){let t=e?.[0],[n,i]=(0,r.useState)(null);return(0,r.useEffect)(()=>{if(void 0===t)return;let e=!1;return(0,B.fetchNextLaunchFrom)(t).then(n=>{e||i({padId:t,launch:n})}).catch(e=>console.warn("[SKYPORT] Next launch unavailable:",e)),()=>{e=!0}},[t]),null!==n&&n.padId===t?n.launch:null}(e.launchLibraryPadIds),u=t.sites.filter(({id:t})=>t!==e.id);return(0,i.jsxs)(O.SidePanel,{label:e.name,borderColor:d,children:[(0,i.jsxs)("header",{className:"flex items-start justify-between gap-3 p-4 border-b border-white/10",children:[(0,i.jsxs)("div",{children:[(0,i.jsx)("div",{className:"text-[10px] font-mono",style:{color:d},children:l.toUpperCase()}),(0,i.jsx)("h2",{className:"font-vt323 text-2xl leading-none mt-1 text-foreground",children:e.name}),(0,i.jsxs)("div",{className:"text-xs text-muted-foreground mt-1.5",children:[e.town,e.town.includes(e.country)?"":`, ${e.country}`]})]}),(0,i.jsxs)("div",{className:"flex items-center gap-2 font-mono text-[11px]",children:[(0,i.jsx)(_.ShareButton,{title:e.name,getLink:D.getPlaceLink,className:"p-1.5"}),(0,i.jsx)("button",{onClick:()=>(0,v.setSiteView)({isPanelOpen:!1}),"aria-label":"Close",className:"p-2 -m-1 text-muted-foreground hover:text-foreground",children:(0,i.jsx)(k.X,{className:"w-5 h-5"})})]})]}),(0,i.jsxs)("div",{className:"flex-1 overflow-y-auto p-4 space-y-4 font-mono",children:[(0,i.jsx)("p",{className:"text-[13px] leading-relaxed text-foreground/90 font-sans",children:e.summary}),e.shownAs&&(0,i.jsx)("p",{className:"text-xs text-muted-foreground leading-relaxed",children:e.shownAs}),e.arms&&(0,i.jsxs)("p",{className:"text-xs text-[#ff8a80]",children:["The red lines show where the laser light runs",e.arms.isUnderground?", deep below the surface":", inside long tubes on the ground","."]}),c&&(0,i.jsx)(R,{launch:c}),(0,i.jsx)(H,{names:e.hardware.map(({name:e})=>e),dishes:a}),(0,i.jsx)(P,{site:e,rockets:s,shownId:o}),(0,i.jsx)(T.FactTable,{rows:[["Status",e.status],["Run by",e.operator],...e.since?[["Since",e.since]]:[],...null!==e.elevationM?[["Height above the sea",`${e.elevationM.toLocaleString("en-US")} m`]]:[],...e.facts.map(({label:e,value:t})=>[e,t])]}),(0,i.jsx)(V,{site:e,items:n}),u.length>0&&(0,i.jsxs)("section",{children:[(0,i.jsx)(F,{children:"NEARBY"}),(0,i.jsx)("div",{className:"flex flex-wrap gap-1.5",children:u.map(({id:e,name:t,kind:n})=>(0,i.jsx)("button",{onClick:()=>(0,v.visitSite)(e),className:"text-xs px-2.5 py-1.5 rounded border border-white/15 hover:border-white/50 transition-colors text-left",style:{color:x.SITE_KINDS[n].color},children:t},e))})]}),(0,i.jsx)(W,{site:e,place:t})]})]})}let G=Object.keys(x.SITE_KINDS),K=x.PLACES.flatMap(({country:e,sites:t})=>t.map(t=>({...t,country:e})));function q({onPicked:e}){let{siteId:t}=(0,v.useSiteView)(),[n,a]=(0,r.useState)(""),s=(0,r.useMemo)(()=>{let e=n.trim().toLowerCase(),t=K.filter(({name:t,keywords:n,country:i})=>`${t} ${n} ${i}`.toLowerCase().includes(e));return G.map(e=>({kind:e,sites:t.filter(t=>t.kind===e)})).filter(({sites:e})=>e.length>0)},[n]);return(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("div",{className:"p-2 border-b border-white/10",children:(0,i.jsx)("input",{value:n,onChange:e=>a(e.target.value),placeholder:"Name, country or rocket","aria-label":"Find a site by name, country or rocket",className:"w-full bg-black/40 rounded px-2 py-1.5 text-base sm:text-xs outline-none border border-white/10 focus:border-[#00D4FF]"})}),(0,i.jsxs)("div",{className:"overflow-y-auto p-2 space-y-3",children:[s.map(({kind:n,sites:r})=>(0,i.jsxs)("section",{children:[(0,i.jsx)("h3",{className:"text-[10px] px-1 mb-1",style:{color:x.SITE_KINDS[n].color},children:x.SITE_KINDS[n].many}),r.map(n=>(0,i.jsxs)("button",{onClick:()=>{(0,v.visitSite)(n.id),e()},"aria-pressed":t===n.id,className:`w-full flex justify-between gap-3 text-left text-xs px-2 py-1.5 rounded transition-colors ${t===n.id?"bg-white/15":"hover:bg-white/10"}`,children:[(0,i.jsx)("span",{className:(0,x.isAtWork)(n)?"text-foreground":"text-muted-foreground",children:n.name}),(0,i.jsx)("span",{className:"text-muted-foreground flex-shrink-0",children:n.country})]},n.id))]},n)),0===s.length&&(0,i.jsx)("p",{className:"text-xs text-muted-foreground p-2",children:"Nothing by that name here."})]})]})}var Y=e.i(75056),X=e.i(71753),J=e.i(90072),Q=e.i(53700),Z=e.i(76364),ee=e.i(61866),et=e.i(31067),en=e.i(15080),ei=J,er=J;let ea=new er.Box3,es=new er.Vector3;class eo extends er.InstancedBufferGeometry{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry",this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute("position",new er.Float32BufferAttribute([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute("uv",new er.Float32BufferAttribute([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return void 0!==t&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),null!==this.boundingBox&&this.computeBoundingBox(),null!==this.boundingSphere&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new er.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceStart",new er.InterleavedBufferAttribute(n,3,0)),this.setAttribute("instanceEnd",new er.InterleavedBufferAttribute(n,3,3)),this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e,t=3){let n;e instanceof Float32Array?n=e:Array.isArray(e)&&(n=new Float32Array(e));let i=new er.InstancedInterleavedBuffer(n,2*t,1);return this.setAttribute("instanceColorStart",new er.InterleavedBufferAttribute(i,t,0)),this.setAttribute("instanceColorEnd",new er.InterleavedBufferAttribute(i,t,t)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new er.WireframeGeometry(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){null===this.boundingBox&&(this.boundingBox=new er.Box3);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;void 0!==e&&void 0!==t&&(this.boundingBox.setFromBufferAttribute(e),ea.setFromBufferAttribute(t),this.boundingBox.union(ea))}computeBoundingSphere(){null===this.boundingSphere&&(this.boundingSphere=new er.Sphere),null===this.boundingBox&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(void 0!==e&&void 0!==t){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let i=0;for(let r=0,a=e.count;r<a;r++)es.fromBufferAttribute(e,r),i=Math.max(i,n.distanceToSquared(es)),es.fromBufferAttribute(t,r),i=Math.max(i,n.distanceToSquared(es));this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}applyMatrix(e){return console.warn("THREE.LineSegmentsGeometry: applyMatrix() has been renamed to applyMatrix4()."),this.applyMatrix4(e)}}var el=J,ed=e.i(8560);let ec=parseInt(J.REVISION.replace(/\D+/g,""));class eu extends el.ShaderMaterial{constructor(e){super({type:"LineMaterial",uniforms:el.UniformsUtils.clone(el.UniformsUtils.merge([ed.UniformsLib.common,ed.UniformsLib.fog,{worldUnits:{value:1},linewidth:{value:1},resolution:{value:new el.Vector2(1,1)},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}}])),vertexShader:`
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
					#include <${ec>=154?"colorspace_fragment":"encodings_fragment"}>
					#include <fog_fragment>
					#include <premultiplied_alpha_fragment>

				}
			`,clipping:!0}),this.isLineMaterial=!0,this.onBeforeCompile=function(){this.transparent?this.defines.USE_LINE_COLOR_ALPHA="1":delete this.defines.USE_LINE_COLOR_ALPHA},Object.defineProperties(this,{color:{enumerable:!0,get:function(){return this.uniforms.diffuse.value},set:function(e){this.uniforms.diffuse.value=e}},worldUnits:{enumerable:!0,get:function(){return"WORLD_UNITS"in this.defines},set:function(e){!0===e?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}},linewidth:{enumerable:!0,get:function(){return this.uniforms.linewidth.value},set:function(e){this.uniforms.linewidth.value=e}},dashed:{enumerable:!0,get:function(){return"USE_DASH"in this.defines},set(e){!!e!="USE_DASH"in this.defines&&(this.needsUpdate=!0),!0===e?this.defines.USE_DASH="":delete this.defines.USE_DASH}},dashScale:{enumerable:!0,get:function(){return this.uniforms.dashScale.value},set:function(e){this.uniforms.dashScale.value=e}},dashSize:{enumerable:!0,get:function(){return this.uniforms.dashSize.value},set:function(e){this.uniforms.dashSize.value=e}},dashOffset:{enumerable:!0,get:function(){return this.uniforms.dashOffset.value},set:function(e){this.uniforms.dashOffset.value=e}},gapSize:{enumerable:!0,get:function(){return this.uniforms.gapSize.value},set:function(e){this.uniforms.gapSize.value=e}},opacity:{enumerable:!0,get:function(){return this.uniforms.opacity.value},set:function(e){this.uniforms.opacity.value=e}},resolution:{enumerable:!0,get:function(){return this.uniforms.resolution.value},set:function(e){this.uniforms.resolution.value.copy(e)}},alphaToCoverage:{enumerable:!0,get:function(){return"USE_ALPHA_TO_COVERAGE"in this.defines},set:function(e){!!e!="USE_ALPHA_TO_COVERAGE"in this.defines&&(this.needsUpdate=!0),!0===e?(this.defines.USE_ALPHA_TO_COVERAGE="",this.extensions.derivatives=!0):(delete this.defines.USE_ALPHA_TO_COVERAGE,this.extensions.derivatives=!1)}}}),this.setValues(e)}}let ef=ec>=125?"uv1":"uv2",eh=new ei.Vector4,em=new ei.Vector3,ep=new ei.Vector3,ex=new ei.Vector4,eg=new ei.Vector4,eb=new ei.Vector4,ev=new ei.Vector3,ey=new ei.Matrix4,ew=new ei.Line3,eS=new ei.Vector3,eM=new ei.Box3,ej=new ei.Sphere,eE=new ei.Vector4;function eA(e,t,i){return eE.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),eE.multiplyScalar(1/eE.w),eE.x=n/i.width,eE.y=n/i.height,eE.applyMatrix4(e.projectionMatrixInverse),eE.multiplyScalar(1/eE.w),Math.abs(Math.max(eE.x,eE.y))}class eN extends ei.Mesh{constructor(e=new eo,t=new eu({color:0xffffff*Math.random()})){super(e,t),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,i=new Float32Array(2*t.count);for(let e=0,r=0,a=t.count;e<a;e++,r+=2)em.fromBufferAttribute(t,e),ep.fromBufferAttribute(n,e),i[r]=0===r?0:i[r-1],i[r+1]=i[r]+em.distanceTo(ep);let r=new ei.InstancedInterleavedBuffer(i,2,1);return e.setAttribute("instanceDistanceStart",new ei.InterleavedBufferAttribute(r,1,0)),e.setAttribute("instanceDistanceEnd",new ei.InterleavedBufferAttribute(r,1,1)),this}raycast(e,i){let r,a,s=this.material.worldUnits,o=e.camera;null!==o||s||console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.');let l=void 0!==e.params.Line2&&e.params.Line2.threshold||0;t=e.ray;let d=this.matrixWorld,c=this.geometry,u=this.material;if(n=u.linewidth+l,null===c.boundingSphere&&c.computeBoundingSphere(),ej.copy(c.boundingSphere).applyMatrix4(d),s)r=.5*n;else{let e=Math.max(o.near,ej.distanceToPoint(t.origin));r=eA(o,e,u.resolution)}if(ej.radius+=r,!1!==t.intersectsSphere(ej)){if(null===c.boundingBox&&c.computeBoundingBox(),eM.copy(c.boundingBox).applyMatrix4(d),s)a=.5*n;else{let e=Math.max(o.near,eM.distanceToPoint(t.origin));a=eA(o,e,u.resolution)}eM.expandByScalar(a),!1!==t.intersectsBox(eM)&&(s?function(e,i){let r=e.matrixWorld,a=e.geometry,s=a.attributes.instanceStart,o=a.attributes.instanceEnd,l=Math.min(a.instanceCount,s.count);for(let a=0;a<l;a++){ew.start.fromBufferAttribute(s,a),ew.end.fromBufferAttribute(o,a),ew.applyMatrix4(r);let l=new ei.Vector3,d=new ei.Vector3;t.distanceSqToSegment(ew.start,ew.end,d,l),d.distanceTo(l)<.5*n&&i.push({point:d,pointOnLine:l,distance:t.origin.distanceTo(d),object:e,face:null,faceIndex:a,uv:null,[ef]:null})}}(this,i):function(e,i,r){let a=i.projectionMatrix,s=e.material.resolution,o=e.matrixWorld,l=e.geometry,d=l.attributes.instanceStart,c=l.attributes.instanceEnd,u=Math.min(l.instanceCount,d.count),f=-i.near;t.at(1,eb),eb.w=1,eb.applyMatrix4(i.matrixWorldInverse),eb.applyMatrix4(a),eb.multiplyScalar(1/eb.w),eb.x*=s.x/2,eb.y*=s.y/2,eb.z=0,ev.copy(eb),ey.multiplyMatrices(i.matrixWorldInverse,o);for(let i=0;i<u;i++){if(ex.fromBufferAttribute(d,i),eg.fromBufferAttribute(c,i),ex.w=1,eg.w=1,ex.applyMatrix4(ey),eg.applyMatrix4(ey),ex.z>f&&eg.z>f)continue;if(ex.z>f){let e=ex.z-eg.z,t=(ex.z-f)/e;ex.lerp(eg,t)}else if(eg.z>f){let e=eg.z-ex.z,t=(eg.z-f)/e;eg.lerp(ex,t)}ex.applyMatrix4(a),eg.applyMatrix4(a),ex.multiplyScalar(1/ex.w),eg.multiplyScalar(1/eg.w),ex.x*=s.x/2,ex.y*=s.y/2,eg.x*=s.x/2,eg.y*=s.y/2,ew.start.copy(ex),ew.start.z=0,ew.end.copy(eg),ew.end.z=0;let l=ew.closestPointToPointParameter(ev,!0);ew.at(l,eS);let u=ei.MathUtils.lerp(ex.z,eg.z,l),h=u>=-1&&u<=1,m=ev.distanceTo(eS)<.5*n;if(h&&m){ew.start.fromBufferAttribute(d,i),ew.end.fromBufferAttribute(c,i),ew.start.applyMatrix4(o),ew.end.applyMatrix4(o);let n=new ei.Vector3,a=new ei.Vector3;t.distanceSqToSegment(ew.start,ew.end,a,n),r.push({point:a,pointOnLine:n,distance:t.origin.distanceTo(a),object:e,face:null,faceIndex:i,uv:null,[ef]:null})}}}(this,o,i))}}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(eh),this.material.uniforms.resolution.value.set(eh.z,eh.w))}}class eL extends eo{constructor(){super(),this.isLineGeometry=!0,this.type="LineGeometry"}setPositions(e){let t=e.length-3,n=new Float32Array(2*t);for(let i=0;i<t;i+=3)n[2*i]=e[i],n[2*i+1]=e[i+1],n[2*i+2]=e[i+2],n[2*i+3]=e[i+3],n[2*i+4]=e[i+4],n[2*i+5]=e[i+5];return super.setPositions(n),this}setColors(e,t=3){let n=e.length-t,i=new Float32Array(2*n);if(3===t)for(let r=0;r<n;r+=t)i[2*r]=e[r],i[2*r+1]=e[r+1],i[2*r+2]=e[r+2],i[2*r+3]=e[r+3],i[2*r+4]=e[r+4],i[2*r+5]=e[r+5];else for(let r=0;r<n;r+=t)i[2*r]=e[r],i[2*r+1]=e[r+1],i[2*r+2]=e[r+2],i[2*r+3]=e[r+3],i[2*r+4]=e[r+4],i[2*r+5]=e[r+5],i[2*r+6]=e[r+6],i[2*r+7]=e[r+7];return super.setColors(i,t),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}}class ek extends eN{constructor(e=new eL,t=new eu({color:0xffffff*Math.random()})){super(e,t),this.isLine2=!0,this.type="Line2"}}let eT=r.forwardRef(function({points:e,color:t=0xffffff,vertexColors:n,linewidth:i,lineWidth:a,segments:s,dashed:o,...l},d){var c,u;let f=(0,en.useThree)(e=>e.size),h=r.useMemo(()=>s?new eN:new ek,[s]),[m]=r.useState(()=>new eu),p=(null==n||null==(c=n[0])?void 0:c.length)===4?4:3,x=r.useMemo(()=>{let i=s?new eo:new eL,r=e.map(e=>{let t=Array.isArray(e);return e instanceof J.Vector3||e instanceof J.Vector4?[e.x,e.y,e.z]:e instanceof J.Vector2?[e.x,e.y,0]:t&&3===e.length?[e[0],e[1],e[2]]:t&&2===e.length?[e[0],e[1],0]:e});if(i.setPositions(r.flat()),n){t=0xffffff;let e=n.map(e=>e instanceof J.Color?e.toArray():e);i.setColors(e.flat(),p)}return i},[e,s,n,p]);return r.useLayoutEffect(()=>{h.computeLineDistances()},[e,h]),r.useLayoutEffect(()=>{o?m.defines.USE_DASH="":delete m.defines.USE_DASH,m.needsUpdate=!0},[o,m]),r.useEffect(()=>()=>{x.dispose(),m.dispose()},[x]),r.createElement("primitive",(0,et.default)({object:h,ref:d},l),r.createElement("primitive",{object:x,attach:"geometry"}),r.createElement("primitive",(0,et.default)({object:m,attach:"material",color:t,vertexColors:!!n,resolution:[f.width,f.height],linewidth:null!=(u=null!=i?i:a)?u:1,dashed:o,transparent:4===p},l)))});var e_=e.i(95142);function eO({place:e,site:t}){return(0,r.useMemo)(()=>{let{lengthM:n,azimuths:i}=t.arms,r=Math.ceil(n/50);return i.map(i=>Array.from({length:r+1},(a,s)=>{let o=(0,e_.onGround)(e,(0,e_.armEnd)(t.at,i,n*s/r));return o.setY(o.y+5)}))},[e,t]).map((e,t)=>(0,i.jsx)(eT,{points:e,color:"#ff4d4d",lineWidth:2.5,toneMapped:!1},t))}var eD=e.i(38187),eU=e.i(49253),ez=e.i(52260);let eC=e=>[e,{...e,a:[-e.a[0],e.a[1],e.a[2]],b:[-e.b[0],e.b[1],e.b[2]]}],eB=[{a:[-.055,1.02,0],b:[.055,1.02,0],from:.125,flat:.85},{a:[-.045,1.12,0],b:[-.05,1.25,0],from:.128,flat:.86},{a:[.045,1.12,0],b:[.05,1.25,0],from:.128,flat:.86},{a:[-.065,1.3,-.005],b:[.065,1.3,-.005],from:.13,flat:.82},{a:[-.12,1.41,-.01],b:[.12,1.41,-.01],from:.075}],eF=[{hex:"#2b2724",blend:.03,floor:0,limbs:[...eC({a:[.115,.045,-.04],b:[.135,.035,.14],from:.052,to:.045}),...eC({a:[.115,.05,-.03],b:[.112,.2,-.02],from:.052,to:.056})]},{hex:"#33415a",blend:.05,floor:.09,folds:.004,limbs:[...eC({a:[.112,.12,-.02],b:[.105,.48,.012],from:.068,to:.07}),...eC({a:[.105,.48,.012],b:[.085,.86,0],from:.07,to:.092}),{a:[-.05,.95,0],b:[.05,.95,0],from:.122,flat:.88}]},{hex:"#8a98a6",blend:.045,floor:.92,folds:.004,limbs:[...eB,...eC({a:[.185,1.4,-.01],b:[.25,1.14,-.025],from:.062,to:.052}),...eC({a:[.25,1.14,-.025],b:[.265,.9,.04],from:.05,to:.038}),{a:[0,1.43,-.01],b:[0,1.485,0],from:.07}]},{hex:"#c3cf35",blend:.04,floor:.96,ceiling:1.475,folds:.003,limbs:eB.map(e=>({...e,from:e.from+.013}))},...[1.04,1.2].map(e=>({hex:"#c9cdca",blend:.04,floor:e,ceiling:e+.05,folds:.003,limbs:eB.map(e=>({...e,from:e.from+.017}))})),{hex:"#a9714f",blend:.022,limbs:[{a:[0,1.46,0],b:[0,1.56,.012],from:.052},{a:[0,1.655,.002],b:[0,1.6,.03],from:.083,to:.058},{a:[0,1.625,.09],b:[0,1.605,.1],from:.011,to:.015},...eC({a:[.08,1.63,0],b:[.081,1.61,0],from:.013}),...eC({a:[.266,.89,.044],b:[.262,.8,.062],from:.03,to:.034}),...eC({a:[.262,.79,.064],b:[.255,.72,.07],from:.027,to:.018}),...eC({a:[.25,.83,.08],b:[.236,.775,.1],from:.014,to:.011})]},{hex:"#f1f2ef",blend:.012,floor:1.665,limbs:[{a:[0,1.682,-.014],b:[0,1.682,.014],from:.116}]},{hex:"#f1f2ef",blend:.01,floor:1.664,ceiling:1.682,limbs:[{a:[0,1.672,-.012],b:[0,1.672,.04],from:.13}]}];function eI(e){let t=function({limbs:e,blend:t,floor:n=-1,ceiling:i=9,folds:r=0}){return(a,s,o)=>{let l=1;for(let n of e){let e=function({a:e,b:t,from:n,to:i=n,flat:r=1},a,s,o){let[l,d,c]=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],[u,f,h]=[a-e[0],s-e[1],o-e[2]],m=Math.min(1,Math.max(0,(u*l+f*d+h*c)/(l*l+d*d+c*c)));return Math.hypot(u-l*m,f-d*m,(h-c*m)/r)-(n+(i-n)*m)}(n,a,s,o),i=Math.max(0,t-Math.abs(l-e))/t;l=Math.min(l,e)-i*i*t/4}return Math.max(l+r*Math.sin(46*s+9*Math.abs(a)+2.4*Math.sin(31*o+23*a))*Math.sin(17*s+12*o),n-s,s-i)}}(e),n=e.limbs.flatMap(({a:e,b:t,from:n,to:i=n})=>{let r=Math.max(n,i)+.03;return[e,t].flatMap(([e,t,n])=>[new J.Vector3(e-r,t-r,n-r),new J.Vector3(e+r,t+r,n+r)])}),{min:i,max:r}=new J.Box3().setFromPoints(n),[a,s,o]=[r.x-i.x,r.y-i.y,r.z-i.z].map(e=>Math.ceil(e/.019)+1),l=(e,t,n)=>e+a*(t+s*n),d=new Float32Array(a*s*o);for(let e=0;e<o;e++)for(let n=0;n<s;n++)for(let r=0;r<a;r++)d[l(r,n,e)]=t(i.x+.019*r,i.y+.019*n,i.z+.019*e);let c=new Int32Array(d.length).fill(-1),[u,f,h]=[[],[],[]],m=[1,a,a*s];for(let e=0;e<o-1;e++)for(let n=0;n<s-1;n++)for(let r=0;r<a-1;r++){let a=l(r,n,e),s=[0,0,0],o=0;for(let e=0;e<3;e++){let[t,n]=[(e+1)%3,(e+2)%3];for(let[i,r]of[[0,0],[1,0],[0,1],[1,1]]){let l=a+i*m[t]+r*m[n],[c,u]=[d[l],d[l+m[e]]];c<0!=u<0&&(s[e]+=c/(c-u),s[t]+=i,s[n]+=r,o++)}}if(!o)continue;c[a]=u.length/3;let[h,p,x]=[i.x+(r+s[0]/o)*.019,i.y+(n+s[1]/o)*.019,i.z+(e+s[2]/o)*.019];u.push(h,p,x);f.push(...new J.Vector3(t(h+.011399999999999999,p,x)-t(h-.011399999999999999,p,x),t(h,p+.011399999999999999,x)-t(h,p-.011399999999999999,x),t(h,p,x+.011399999999999999)-t(h,p,x-.011399999999999999)).normalize().toArray())}for(let e=1;e<o-1;e++)for(let t=1;t<s-1;t++)for(let n=1;n<a-1;n++){let i=l(n,t,e);for(let e=0;e<3;e++){let t=d[i]<0;if(t===d[i+m[e]]<0)continue;let[n,r]=[m[(e+1)%3],m[(e+2)%3]],[a,s,o,l]=[c[i-n-r],c[i-r],c[i],c[i-n]];h.push(...t?[a,s,o,a,o,l]:[a,o,s,a,l,o])}}let p=new J.BufferGeometry;p.setAttribute("position",new J.Float32BufferAttribute(u,3)),p.setAttribute("normal",new J.Float32BufferAttribute(f,3));let x=new J.Color(e.hex);return p.setAttribute("color",new J.Float32BufferAttribute(u.map((e,t)=>[x.r,x.g,x.b][t%3]),3)),p.setIndex(h)}let eR=new J.MeshStandardMaterial({vertexColors:!0,roughness:.82});function eH(){let e=eF.map(eI),t=new J.Mesh((0,ez.mergeGeometries)(e),eR);return e.forEach(e=>e.dispose()),t.castShadow=t.receiveShadow=!0,t}var eP=e.i(43224),eV=e.i(23490),eW=e.i(85110),e$=e.i(10386);function eG(e,t){let n=new Float32Array(3*e.count),i=new J.Vector3;for(let r=0;r<e.count;r++)i.fromBufferAttribute(e,r),t&&i.applyMatrix4(t),i.toArray(n,3*r);return new J.BufferAttribute(n,3)}async function eK(e){let{scene:t}=await new eV.GLTFLoader().setMeshoptDecoder(eW.MeshoptDecoder).loadAsync(`/models/${e}.glb`);t.updateMatrixWorld(!0);let n=new e$.Kit;return t.traverse(e=>{if(!(e instanceof J.Mesh))return;let{position:t,normal:i,color:r}=e.geometry.attributes,a=new J.BufferGeometry;a.setAttribute("position",eG(t,e.matrixWorld)),a.setAttribute("normal",eG(i)),a.setAttribute("color",eG(r)),a.setIndex(e.geometry.index),n.add(e.name,"#ffffff",a),e.geometry.dispose()}),n.build()}var eq=e.i(38917),eY=e.i(78431),eX=e.i(18694);let[eJ,eQ,eZ]=["#b5611f","#9c501a",eq.FINISHES.white[1]],e0=g.SHUTTLE.tank.diameter/2,e1=g.SHUTTLE.height-g.SHUTTLE.tank.length,e2={barrel:e1+2.95,intertank:35.5,oxygenTank:42.4},e3={segments:120},e5={cone:g.SHUTTLE.booster.length-5.55,joints:[9.3,17.4,25.55,33.65,37.35]};function e4(){let e=new e$.Kit,t=Array.from({length:10},(e,t)=>{let n=t/9*(Math.PI/2);return[e0*Math.sin(n),e2.barrel-2.95*Math.cos(n)]});for(let n of(e.revolve("foam",eJ,[...t,[e0,e2.intertank]],e3),e.ribs("foam",eQ,[e0,e0],e2.intertank,e2.oxygenTank-e2.intertank,108,.055,{isAt:e=>!(20>Math.abs(e%180-90))}),[90,270]))e.revolve("foam",eQ,[[e0+.03,e2.intertank],[e0+.03,e2.oxygenTank]],{segments:120,heading:n,span:41});for(let t of[e2.intertank,e2.oxygenTank])e.revolve("foam","#c98a45",[[e0,t-.28],[e0+.07,t-.18],[e0+.07,t+.18],[e0,t+.28]],e3);let n=g.SHUTTLE.height-.55;for(let t of(e.revolve("foam",eJ,[[e0,e2.oxygenTank],[e0,e2.oxygenTank+1.6]],e3),e.revolve("foam",eJ,(0,eY.raised)((0,eY.bluntOgive)(e0,n-e2.oxygenTank-1.6,.42,26),e2.oxygenTank+1.6),e3),e.revolve("metal","#b9bbbc",[[.42,n-.32],[.3,n],[.05,n+.12],[.012,g.SHUTTLE.height]],{segments:32}),!function(e){for(let[t,n]of((0,eq.addFeedLine)(e,eq.FINISHES.foam,33,e0,e1+4.6,e2.oxygenTank-2.2,.22),[[24,.045],[27,.045],[-30,.05]]))e.tube("foam",eQ,(0,e$.around)(e0+.1,t,e1+4),(0,e$.around)(e0+.1,t,e2.oxygenTank+1.5),n,n,8);let t=e0+1.1+.55,n=e2.intertank-.6;for(let i of[-1,1]){let r=14*i;e.at((0,e$.around)(e0-.05,r,n),0,()=>e.revolve("foam",eJ,[[.36,-.36],[.26,.1],[.1,.3]],{segments:20})),e.tube("metal","#c9cbcb",(0,e$.around)(e0+.05,r,n),[0,n-.7,t],.09,.07);let a=(0,e$.around)(e0+.02,38*i,e1+6.2),s=[2.45*i,e1+3,t];e.tube("foam",eJ,a,[...s],.2,.2,14),e.tube("foam",eJ,(0,e$.around)(e0-.1,46*i,e1+3.1),[...s],.17,.17,14),e.box("foam",eJ,[1.55*i,e1+3,t-.75],[.9,1.1,.6])}e.tube("foam",eJ,[-2.45,e1+3,t-.25],[2.45,e1+3,t-.25],.2,.2,14)}(e),[90,270])){let n=new J.Matrix4().makeRotationY(J.MathUtils.degToRad(t)).setPosition(...(0,e$.around)(6.36,t));e.within(n,()=>(0,eX.addSolidBooster)(e,{...e5,isBanded:270===t,hasLines:!1}));let[i,r]=[e0-.05,6.36-eX.BOOSTER_RADIUS+.05];for(let[n,a]of(e.box("foam",eJ,(0,e$.around)((i+r)/2,t,39),[.7,.7,r-i+.1],t),[[-20,-12],[20,12],[-15,13]]))e.tube("paint",eZ,(0,e$.around)(i,t+n,e1+3.3),(0,e$.around)(5.66,t+a,e1+3.3),.1)}return e.build()}var e9=e.i(80790),e6=e.i(77139);let e8={lite:!1,detailed:!0};function e7(e){(0,r.useEffect)(()=>(e6.siteFrame.areShadowsStale=!0,()=>{e6.siteFrame.areShadowsStale=!0}),[e])}function te({id:e,position:t}){let n=(0,r.useMemo)(()=>(0,eP.buildRocket)(e),[e]);return e7(n),(0,r.useEffect)(()=>()=>(0,eP.disposeRocket)(n),[n]),(0,r.useEffect)(()=>{let{radius:e,bottom:i,top:r}=(0,eD.obstacleOf)(n);return(0,eD.addObstacle)({x:t.x,z:t.z,radius:e,bottom:i+t.y,top:r+t.y})},[n,t]),(0,i.jsx)("primitive",{object:n,position:t})}function tt({position:e}){let[t,n]=(0,r.useState)(null);return e7(t),(0,r.useEffect)(()=>{let e=!1,t=null;return eK(e9.SLS_HARDWARE).then(i=>{t=i,e?(0,eP.disposeRocket)(i):n(i)},e=>console.warn("[sites] NASA's SLS hardware did not load",e)),()=>{e=!0,t&&(0,eP.disposeRocket)(t)}},[]),t&&(0,i.jsx)("primitive",{object:t,position:e})}function tn({position:e}){let t=(0,r.useMemo)(()=>({value:1}),[]),n=(0,eU.useSpacecraft)(g.SHUTTLE.orbiterFile,e8,t)?.root??null,a=(0,r.useMemo)(()=>n&&function(e){let[t,n,i]=[new J.Vector3(0,1,0),new J.Vector3(0,0,1),new J.Vector3(1,0,0)],r=new J.Quaternion().setFromRotationMatrix(new J.Matrix4().makeBasis(t,n,i)),a=e.clone(!0);a.position.set(0,0,0),a.quaternion.copy(r);let{min:s}=new J.Box3().setFromObject(a);return{quaternion:r,position:new J.Vector3(0,3.4-s.y,e0+1.1-s.z)}}(n),[n]),s=(0,r.useMemo)(e4,[]);return e7(n),(0,r.useEffect)(()=>()=>(0,eP.disposeRocket)(s),[s]),(0,r.useEffect)(()=>(0,eD.addObstacle)({x:e.x,z:e.z,radius:12,bottom:e.y,top:e.y+g.SHUTTLE.height}),[e]),(0,i.jsxs)("group",{position:e,children:[(0,i.jsx)("primitive",{object:s}),n&&a&&(0,i.jsx)("primitive",{object:n,position:a.position,quaternion:a.quaternion})]})}function ti({id:e,position:t,groundY:n}){let a=(0,r.useMemo)(eH,[]);return(0,r.useEffect)(()=>()=>a.geometry.dispose(),[a]),(0,i.jsxs)(i.Fragment,{children:[g.ROCKET_SHAPES[e]?(0,i.jsx)(te,{id:e,position:t}):(0,i.jsx)(tn,{position:t}),e===e9.SLS_HARDWARE&&(0,i.jsx)(tt,{position:t}),(0,i.jsx)("primitive",{object:a,position:[t.x+12,n,t.z+15]})]})}var tr=e.i(99343),ta=e.i(33515);function ts({item:e,dish:t}){let n=(0,r.useRef)(null);return(0,X.useFrame)((i,r)=>{let a={azimuth:J.MathUtils.degToRad(t.azimuth),elevation:J.MathUtils.degToRad(t.elevation)},s=n.current;if(s){let e=Math.atan2(Math.sin(a.azimuth-s.azimuth),Math.cos(a.azimuth-s.azimuth)),t=a.elevation-s.elevation;if(Math.abs(e)+Math.abs(t)<.002)return;let n=1-Math.exp(-.8*Math.min(r,.1));s.azimuth+=e*n,s.elevation+=t*n}else n.current=a;e.built.aim(n.current.azimuth,n.current.elevation),e6.siteFrame.areShadowsStale=!0}),null}function to({items:e,dishes:t,isNight:n}){return(0,r.useEffect)(()=>{e.forEach(({built:e})=>e?.setOpen?.(n)),e6.siteFrame.areShadowsStale=!0},[e,n]),(0,r.useEffect)(()=>{let t=e.flatMap(({obstacles:e})=>e.map(eD.addObstacle));return()=>t.forEach(e=>e())},[e]),(0,i.jsxs)(i.Fragment,{children:[e.map(({key:e,object:t})=>t&&(0,i.jsx)("primitive",{object:t},e)),e.map(e=>{let n=e.built?.aim&&t.get(e.name);return n&&(0,i.jsx)(ts,{item:e,dish:n},e.key)})]})}var tl=e.i(21025),td=e.i(64901);function tc({board:e,items:t}){return(0,X.useFrame)(({camera:n,size:i})=>e.update(t,n,i.width,i.height),-90),null}function tu({place:e,items:t,board:n,date:a,sun:s,dishes:o,rocketId:l,onReady:d}){let{quality:c}=(0,Q.useView)(),{siteId:u,focus:f,flight:h}=(0,v.useSiteView)(),{details:m,terrain:p}=e,{size:x}=p.notes.far,b=p.closeups.find(e=>e.siteId===u)??null,y=(0,r.useMemo)(()=>(0,e_.framingOf)(e,t,u,f),[e,t,u,f]),w=(0,r.useMemo)(()=>{let t=m.sites.find(({id:e})=>e===u);return t?(0,e_.standOf)(e,t):null},[m,e,u]),S=(0,r.useCallback)(e=>{let n=(0,eD.hiddenShare)(y.target,y.radius,e,t.flatMap(({obstacles:e})=>e));if(!l||!w||f)return n;let i=t.flatMap(({object:e})=>e??[]);return n+(0,Z.hiddenRocketShare)({position:w.position,height:(0,g.rocketHeight)(l)},e,i)},[y,t,l,w,f]),M=(0,r.useMemo)(()=>l&&w?t.map(e=>!e.built&&40>Math.hypot(e.position.x-w.position.x,e.position.z-w.position.z)?{...e,labelHeight:(0,g.rocketHeight)(l)+w.position.y-e.position.y}:e):t,[t,w,l]);return(0,i.jsxs)(Y.Canvas,{camera:{fov:42,near:.5,far:3e5},dpr:"high"===c?[1,2]:[1,1.5],shadows:{type:J.PCFSoftShadowMap},gl:{antialias:!0,powerPreference:"high-performance",toneMapping:td.SITE_TONE_MAPPING},role:"img","aria-label":`${m.sites[0].name} and its surroundings in 3D`,children:[(0,i.jsx)(tr.SiteCamera,{framing:y,flightNumber:h,sun:s,heightAt:p.heightAt,topAt:p.topAt,hiddenFrom:S,size:x}),(0,i.jsx)(tc,{board:n,items:M}),(0,i.jsx)(tl.SiteSky,{date:a,sun:s,lat:m.lat,lon:m.lon,elevationM:p.notes.base}),(0,i.jsx)(ta.SiteGround,{placeId:m.id,terrain:p,close:b,onReady:d}),b&&(0,i.jsx)(ee.CloseSurroundings,{ground:b},b.siteId),(0,i.jsx)(to,{items:t,dishes:o,isNight:s.altitude<-6}),m.sites.map(t=>t.arms&&(0,i.jsx)(eO,{place:e,site:t},t.id)),l&&w&&(0,i.jsx)(ti,{id:l,...w},l)]})}function tf({light:e,rocketNote:t}){let{isLightNow:n}=(0,v.useSiteView)(),{isDark:r,borrowed:a,sun:s}=e,o=a?`Dark there now. Shown in ${a.isToday?"this morning’s light":"midsummer light, as the Sun does not rise there today"}.`:r?"The real sky there now, brightened so that you can see the site.":`Lit by the Sun as it stands there now, ${Math.round(s.altitude)}\xb0 up.`;return(0,i.jsxs)("div",{className:"absolute bottom-3 left-1/2 -translate-x-1/2 z-30 glass-panel rounded px-3 py-2 max-sm:py-1.5 font-mono text-[11px] max-sm:text-[10px] w-max max-w-[calc(100%-1rem)] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:o}),r&&(0,i.jsx)("button",{onClick:()=>(0,v.setSiteView)({isLightNow:!n}),className:"flex items-center gap-1.5 text-[#FFB300] hover:text-white whitespace-nowrap",children:n?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(c.Sun,{className:"w-3.5 h-3.5"})," SHOW DAYLIGHT"]}):(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(d,{className:"w-3.5 h-3.5"})," SHOW THE NIGHT"]})}),t&&(0,i.jsx)("span",{className:"text-[#ffb77d]",children:t})]})}e.s(["default",0,function(){var e,t;let n,{siteId:l,isPanelOpen:d,showLabels:c,isLightNow:M,rocketId:j}=(0,v.useSiteView)(),E=(0,x.placeOf)(l),{value:L,hasFailed:k}=(0,m.useLoaded)(E.id,b.loadPlace),T=function(){let[e,t]=(0,r.useState)(new Map);return(0,r.useEffect)(()=>{let e=!1;return(0,b.loadRockets)().then(n=>{e||t(n)}).catch(e=>console.warn("[SKYPORT] Rocket facts unavailable:",e)),()=>{e=!0}},[]),e}(),_=(e=E.lat,t=E.lon,n=function(){let[e,t]=(0,r.useState)(()=>new Date);return(0,r.useEffect)(()=>{let e=setInterval(()=>t(new Date),6e4);return()=>clearInterval(e)},[]),e}(),(0,r.useMemo)(()=>{let i=!(0,p.isDaylight)(n,e,t),r=i&&!M?(0,p.daylightAt)(n,e,t):null,a=r?.date??n;return{date:a,sun:(0,p.sunAt)(a,e,t),isDark:i,borrowed:r}},[n,e,t,M])),O=(0,r.useMemo)(A,[]),D=(0,r.useMemo)(()=>L?(0,e_.buildStage)(L):[],[L]);(0,r.useEffect)(()=>()=>{D.forEach(({object:e})=>e&&(0,S.disposeGeometry)(e))},[D]);let U=function(e){let[t,n]=(0,r.useState)(h);return(0,r.useEffect)(()=>{if(!e)return;let t=!1,i=async()=>{let e=await (0,f.fetchDsnDishes)();t||n(new Map(e.map(e=>[e.dish.replace("DSS","DSS-"),e])))};i();let r=setInterval(i,6e4);return()=>{t=!0,clearInterval(r)}},[e]),e?t:h}(E.id.startsWith("dsn-")),[z,C]=(0,r.useState)(null),B=(0,r.useCallback)(()=>C(E.id),[E.id]),[F,I]=(0,r.useState)(!1),R=L?.details.sites.find(({id:e})=>e===l),H=void 0!==j?j:R?.rockets?.find(g.hasRocketModel)??null,P=H?T.get(H):void 0,V=P?`${P.name}, ${Math.round((0,g.rocketHeight)(P.id))} m: shown for size, not live.`:null;return(0,r.useEffect)(()=>{let e=e=>{e.target===document.body&&"Escape"===e.key&&(I(!1),(0,v.getSiteView)().isPanelOpen?(0,v.setSiteView)({isPanelOpen:!1}):(0,y.openWorld)("earth"))};return window.addEventListener("keydown",e),()=>window.removeEventListener("keydown",e)},[]),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("div",{className:`fixed inset-0 pt-14 pb-10 z-[36] bg-black transition-[padding] duration-300 ${d?"md:pr-[380px] max-md:pb-[calc(45dvh_+_2.5rem)]":""}`,children:(0,i.jsxs)("div",{className:"relative w-full h-full overflow-hidden",children:[L&&(0,i.jsx)(tu,{place:L,items:D,board:O,dishes:U,date:_.date,sun:_.sun,rocketId:H,onReady:B},E.id),L&&(0,i.jsx)(N,{board:O,items:D}),(0,i.jsx)("div",{className:`absolute inset-0 bg-black flex items-center justify-center font-mono text-sm text-[#00FF41] transition-opacity duration-700 ${z===E.id?"opacity-0 pointer-events-none":""}`,role:"status",children:k?(0,i.jsx)("span",{className:"text-[#FFB300] px-6 text-center",children:"This place could not be loaded. Check your connection and try again."}):z!==E.id&&(0,i.jsx)("span",{className:"animate-pulse",children:"Coming down to the ground..."})}),F&&(0,i.jsx)("div",{className:"absolute inset-0 z-[34]",onClick:()=>I(!1)}),(0,i.jsxs)("div",{className:"absolute top-3 left-3 right-3 z-[35] font-mono text-[11px] flex flex-wrap items-start gap-2 pointer-events-none [&>*]:pointer-events-auto",children:[(0,i.jsxs)("button",{onClick:()=>(0,y.openWorld)("earth"),className:`${w.TOOLBAR_BUTTON} !text-[#7fb4ff]`,title:"Back to Earth and its satellites",children:[(0,i.jsx)(s.Globe,{className:"w-3.5 h-3.5"})," EARTH",(0,i.jsx)("span",{className:"max-sm:sr-only",children:" VIEW"})]}),(0,i.jsx)(w.ToolbarMenu,{label:"GO TO",icon:(0,i.jsx)(a.Compass,{className:"w-3.5 h-3.5 text-[#FFB300]"}),isOpen:F,onToggle:()=>I(e=>!e),width:"sm:w-96",children:(0,i.jsx)(q,{onPicked:()=>I(!1)})}),(0,i.jsxs)("button",{onClick:()=>(0,v.setSiteView)({showLabels:!c}),"aria-pressed":c,className:`${w.TOOLBAR_BUTTON} ${c?"!text-foreground":""}`,children:[(0,i.jsx)(u.Tag,{className:"w-3.5 h-3.5 text-[#00D4FF]"})," NAMES"]}),!d&&(0,i.jsxs)("button",{onClick:()=>(0,v.setSiteView)({isPanelOpen:!0}),className:w.TOOLBAR_BUTTON,children:[(0,i.jsx)(o.Info,{className:"w-3.5 h-3.5 text-[#6dffa8]"})," ABOUT"]})]}),(0,i.jsx)(tf,{light:_,rocketNote:V})]})}),d&&R&&L&&(0,i.jsx)($,{site:R,place:L.details,items:D,dishes:U,rockets:T,shownRocketId:H},R.id)]})}],8361)}]);