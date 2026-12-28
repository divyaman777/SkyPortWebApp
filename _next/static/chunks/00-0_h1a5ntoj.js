(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,17725,40160,23102,e=>{"use strict";var t=e.i(43476),r=e.i(71645);e.s(["OwnWords",0,function({onChange:e}){let[a,n]=(0,r.useState)(""),o=(0,r.useRef)(e);return o.current=e,(0,r.useEffect)(()=>{let e=setTimeout(()=>o.current(a),600);return()=>clearTimeout(e)},[a]),(0,t.jsxs)("label",{className:"studio-own",children:[(0,t.jsx)("span",{children:"Your own words on it"}),(0,t.jsx)("input",{type:"text",value:a,maxLength:48,placeholder:"For example: Good night, Mum",autoComplete:"off",enterKeyHint:"done",onChange:e=>n(e.target.value),onKeyDown:e=>{"Enter"===e.key&&e.currentTarget.blur()}})]})}],17725);var a=e.i(75254);let n=(0,a.default)("download",[["path",{d:"M12 15V3",key:"m9g1x1"}],["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["path",{d:"m7 10 5 5 5-5",key:"brsn70"}]]);e.s(["Download",0,n],40160);let o=(0,a.default)("instagram",[["rect",{width:"20",height:"20",x:"2",y:"2",rx:"5",ry:"5",key:"2e1cvw"}],["path",{d:"M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z",key:"9exkf1"}],["line",{x1:"17.5",x2:"17.51",y1:"6.5",y2:"6.5",key:"r4j83e"}]]);e.s(["Instagram",0,o],23102)},24314,e=>{"use strict";async function t(){let e,t=(e="u"<typeof document?"":getComputedStyle(document.body).getPropertyValue("--font-jost").trim())?`${e}, sans-serif`:"sans-serif";return await Promise.all([300,400,500].map(e=>document.fonts.load(`${e} 40px ${t}`,"Aő"))).catch(()=>{}),t}e.s(["SHEETS",0,{story:{width:1080,height:1920,top:268,bottom:1580,side:76},post:{width:1080,height:1350,top:76,bottom:1274,side:76}},"SITE_NAME",0,"skyport.space","loadPosterFont",0,t,"wrapWords",0,function(e,t,r){let a=[],n="";for(let o of t.split(" ")){let t=n?`${n} ${o}`:o;n&&e.measureText(t).width>r?(a.push(n),n=o):n=t}return n?[...a,n]:a}])},90862,e=>{"use strict";var t=e.i(43476),r=e.i(71645),a=e.i(43531),n=e.i(40160),o=e.i(23102),i=e.i(62031),s=e.i(37727),l=e.i(58249),u=e.i(72311),c=e.i(24314);function h({userAgent:e,maxTouchPoints:t}){return/iPhone|iPad|iPod/.test(e)||/Macintosh/.test(e)&&t>1?"apple":/Android/.test(e)?"android":"computer"}let d={picture:"Hold your finger on the picture above and tap “Save to Photos”.",video:"The video goes to the Files app, under Downloads. Open it there, tap Share, then “Save Video”."};async function m(e){try{return await navigator.share({files:[e],title:""}),"shared"}catch(e){return e instanceof DOMException&&"AbortError"===e.name?"cancelled":"failed"}}function f(e,t){let r=document.createElement("a");r.href=t,r.download=e.name,r.click()}let p=({width:e,height:t})=>Math.round(e*t*2.4),g=()=>new Promise(e=>setTimeout(e)),v=[{},{fullCodecString:"avc1.4d0028"},{fullCodecString:"avc1.42e028"}];async function w(t){if("u"<typeof VideoEncoder)return null;try{let{canEncodeVideo:r}=await e.A(78784);for(let e of v)if(await r("avc",{...t,...e,bitrate:p(t)}))return e}catch(e){console.warn("[SKYPORT] Videos cannot be made:",e)}return null}async function y(t,r){let{BufferSource:a,EncodedAudioPacketSource:n,EncodedPacketSink:o,Input:i,MP4:s}=await e.A(78784),l=await new i({source:new a(r),formats:[s]}).getPrimaryAudioTrack(),u=await l?.getDecoderConfig();if(!l||!u)throw Error("The music file has no sound track");let c=new n("aac");return t.addAudioTrack(c),async()=>{for await(let e of new o(l).packets())e.timestamp>=0&&await c.add(e,{decoderConfig:u});c.close()}}async function x({width:t,height:r,encoding:a,script:{seconds:n,drawFrame:o,sound:i},sheetWidth:s,onProgress:l,signal:u}){let{BufferTarget:c,CanvasSource:h,Mp4OutputFormat:d,Output:m}=await e.A(78784),f=document.createElement("canvas");Object.assign(f,{width:t,height:r});let v=f.getContext("2d",{alpha:!1});v.scale(t/s,t/s);let w=new c,S=new m({format:new d({fastStart:"in-memory"}),target:w}),b=new h(f,{...a,codec:"avc",bitrate:p({width:t,height:r}),keyFrameInterval:2});S.addVideoTrack(b,{frameRate:30});let M=i&&await y(S,i);await S.start();try{await M?.();let e=Math.round(30*n),t=performance.now();for(let r=0;r<e;r++)u.throwIfAborted(),await o(v,r/30),await b.add(r/30,.03333333333333333),performance.now()-t<60||(l((r+1)/e,f),await g(),t=performance.now());b.close(),await S.finalize()}catch(e){throw"finalized"!==S.state&&await S.cancel(),e}return new Blob([w.buffer],{type:"video/mp4"})}var S=e.i(53700);let b=2/3;async function M(){try{let e=await navigator.wakeLock.request("screen");return()=>{e.release()}}catch{return()=>{}}}let k=[{value:"story",name:"Story",hint:"Full screen, 9:16"},{value:"post",name:"Post",hint:"For the feed, 4:5"}];function T({label:e,choices:r,value:a,onChange:n}){return(0,t.jsxs)("fieldset",{className:"studio-choices",children:[(0,t.jsx)("legend",{className:"sr-only",children:e}),r.map(r=>(0,t.jsxs)("label",{"data-checked":r.value===a,children:[(0,t.jsx)("input",{type:"radio",name:e,checked:r.value===a,onChange:()=>n(r.value)}),(0,t.jsx)("strong",{children:r.name}),(0,t.jsx)("span",{children:r.hint})]},r.value))]})}function C({state:e,medium:r,format:a,canvas:n}){let{width:o,height:i}=c.SHEETS[a],s="working"===e.status&&"video"===r;return(0,t.jsxs)("div",{className:"studio-preview",style:{aspectRatio:`${o} / ${i}`},"data-format":a,children:["ready"===e.status&&("picture"===r?(0,t.jsx)("img",{src:e.creation.url,alt:"Your picture, as it will be shared"}):(0,t.jsx)("video",{src:e.creation.url,autoPlay:!0,loop:!0,muted:!0,playsInline:!0,controls:!0,"aria-label":"Your video, as it will be shared"})),(0,t.jsx)("canvas",{ref:n,width:o/3,height:i/3,hidden:!s,"aria-hidden":!0}),"working"===e.status&&!s&&(0,t.jsx)("p",{role:"status",children:"Developing your picture…"})]})}function R({medium:e,format:a}){let n=(0,r.useRef)(null),i=h(navigator);return(0,r.useEffect)(()=>{n.current?.scrollIntoView({block:"nearest"})},[]),(0,t.jsxs)("div",{ref:n,className:"studio-steps",role:"status",children:[(0,t.jsx)("ol",{children:("computer"===i?[`The ${e} is saved in your downloads.`,"story"===a?"Stories are made in the phone app: send the file to your phone, or open this page there.":"Open Instagram, start a new post and choose the file."]:["apple"===i?d[e]:`The ${e} is saved on your device.`,`Open Instagram, start a new ${a} and choose the ${e}.`,..."story"===a?["Add a Link sticker and paste, so that friends can open it. The link is copied."]:[]]).map(e=>(0,t.jsx)("li",{children:e},e))}),(0,t.jsxs)("a",{href:"computer"!==i&&"story"===a?"https://www.instagram.com/create/story":"https://www.instagram.com/",target:"_blank",rel:"noopener noreferrer",children:[(0,t.jsx)(o.Instagram,{"aria-hidden":!0})," Open Instagram"]})]})}e.s(["ShareStudio",0,function({kind:e,heading:d,children:p,paint:g,film:v,filmSeconds:y,fileName:j,message:P,link:A,onClose:D}){let E,F=(0,r.useRef)(null),N=(0,r.useRef)(null),$=(0,r.useRef)(null),[B,I]=(0,r.useState)("story"),[_,O]=(0,r.useState)("picture"),U=v?_:"picture",[L,V]=(0,r.useState)(!1),[G,H]=(0,r.useState)(null),[z,q]=(0,r.useState)(null),K=function({paint:e,film:t,medium:a,format:n,fileName:o,onPicture:i}){let[s,l]=(0,r.useState)({status:"working",progress:0}),[u,h]=(0,r.useState)(0),d=(0,r.useRef)(new Map),m=(0,r.useRef)(i);return m.current=i,(0,r.useEffect)(()=>{let e=d.current;return()=>{e.forEach(({url:e})=>URL.revokeObjectURL(e)),e.clear()}},[e,t]),(0,r.useEffect)(()=>{let r=`${a}-${n}`,i=d.current.get(r);if(i)return void l({status:"ready",creation:i});let s=new AbortController;return l({status:"working",progress:0}),(async()=>{if("picture"===a){let t;return t=await e(n),new Promise((e,r)=>t.toBlob(t=>t?e(t):r(Error("The picture could not be packed")),"image/jpeg",.94))}let{width:r,height:o}=c.SHEETS[n],i="high"===(0,S.getView)().quality?1:b,u={width:Math.round(r*i),height:Math.round(o*i)},h=t&&await w(u);if(!t||!h)return null;let d=await M();try{let e=await t(n);try{return s.signal.throwIfAborted(),await x({...u,script:e,encoding:h,sheetWidth:r,signal:s.signal,onProgress:(e,t)=>{m.current(t),l({status:"working",progress:e})}})}finally{e.close?.()}}finally{d()}})().then(e=>{if(s.signal.aborted)return;if(!e)return l({status:"unsupported"});let t=new File([e],`${o}-${n}.${"picture"===a?"jpg":"mp4"}`,{type:e.type}),i={file:t,url:URL.createObjectURL(t)};d.current.set(r,i),l({status:"ready",creation:i})}).catch(e=>{s.signal.aborted||(console.error("[SKYPORT] Making the",a,"failed:",e),l({status:"failed"}))}),()=>s.abort()},[e,t,a,n,o,u]),{...s,retry:()=>h(e=>e+1)}}({paint:g,film:v,medium:U,format:B,fileName:j,onPicture:e=>{let{current:t}=$;t?.getContext("2d").drawImage(e,0,0,t.width,t.height)}});(0,r.useEffect)(()=>{F.current?.showModal(),N.current?.focus()},[]),(0,r.useEffect)(()=>{if(!L)return;let e=setTimeout(()=>V(!1),2500);return()=>clearTimeout(e)},[L]);let W="ready"===K.status?K.creation:null,Y=null!==W&&(E=W.file,"function"==typeof navigator.canShare&&navigator.maxTouchPoints>0&&navigator.canShare({files:[E]})),Z="working"===K.status&&"video"===U,X="working"===K.status?Math.round(100*K.progress):100,J=async()=>{if(!W)return;H(null);let t=await m(W.file);(0,l.trackCreation)(e,U,t),"failed"===t&&H("Your phone did not take the file. Save it, then add it in the app you like.")},Q=async()=>{if(!W)return;H(null),(0,u.copyText)(A);let t=Y?await m(W.file):"failed";(0,l.trackCreation)(e,U,Y?`instagram_${t}`:"instagram_steps"),"failed"===t&&(("video"===U||"apple"!==h(navigator))&&f(W.file,W.url),q(W.file))},ee=async()=>{(0,l.trackCreation)(e,U,"link"),await (0,u.copyText)(A)?V(!0):H(`Copy this link: ${A}`)},et=[{value:"picture",name:"Picture",hint:"Ready at once"},{value:"video",name:"Video",hint:`${Math.round(y)} s, with music`}];return(0,t.jsxs)("dialog",{ref:F,className:"studio","aria-labelledby":"studio-heading",onCancel:e=>{e.preventDefault(),D()},onKeyDown:e=>e.stopPropagation(),children:[(0,t.jsx)(C,{state:K,medium:U,format:B,canvas:$}),(0,t.jsxs)("div",{className:"studio-panel",children:[(0,t.jsx)("h2",{id:"studio-heading",ref:N,tabIndex:-1,children:d}),v&&(0,t.jsx)(T,{label:"Picture or video",choices:et,value:U,onChange:O}),(0,t.jsx)(T,{label:"Story or post",choices:k,value:B,onChange:I}),p(U),Z&&(0,t.jsxs)("div",{className:"studio-progress",children:[(0,t.jsx)("div",{role:"progressbar","aria-label":"Making your video","aria-valuenow":X,children:(0,t.jsx)("div",{style:{transform:`scaleX(${K.progress})`}})}),(0,t.jsx)("p",{children:"It is made on your device, so keep this page open."})]}),"failed"===K.status&&(0,t.jsxs)("p",{className:"studio-problem",role:"alert",children:["That did not work. ",(0,t.jsx)("button",{onClick:K.retry,children:"Try again"})]}),"unsupported"===K.status&&(0,t.jsx)("p",{className:"studio-problem",role:"alert",children:"This browser cannot make videos. The picture works everywhere, and a newer browser can do both."}),(0,t.jsx)("div",{className:"studio-actions",children:Z?(0,t.jsx)("button",{disabled:!0,children:`Making your video: ${X}%`}):(0,t.jsxs)(t.Fragment,{children:[(0,t.jsxs)("button",{className:"studio-main",onClick:Q,disabled:!W,children:[(0,t.jsx)(o.Instagram,{"aria-hidden":!0})," Instagram"]}),Y&&(0,t.jsxs)("button",{onClick:J,children:[(0,t.jsx)(i.Share2,{"aria-hidden":!0})," More"]}),(0,t.jsxs)("button",{onClick:()=>{W&&(f(W.file,W.url),(0,l.trackCreation)(e,U,"saved"))},disabled:!W,children:[(0,t.jsx)(n.Download,{"aria-hidden":!0})," Save"]})]})}),W&&z===W.file&&(0,t.jsx)(R,{medium:U,format:B}),G&&(0,t.jsx)("p",{className:"studio-problem",role:"alert",children:G}),(0,t.jsxs)("div",{className:"studio-links",children:[(0,t.jsx)("p",{children:Y?"Pick Instagram in the list that opens. The link is copied for you: add it as a Link sticker, so that friends can open it.":"Or send the link:"}),Y&&"apple"===h(navigator)&&(0,t.jsxs)("p",{children:["To keep it in Photos, tap More, then Save ","picture"===U?"Image":"Video","."]}),(0,t.jsx)("button",{onClick:ee,children:L?(0,t.jsxs)(t.Fragment,{children:[(0,t.jsx)(a.Check,{"aria-hidden":!0})," ",(0,t.jsx)("span",{role:"status",children:"Link copied"})]}):"Copy link"}),!Y&&(function(e,t){let[r,a]=[encodeURIComponent(e),encodeURIComponent(t)];return[{name:"WhatsApp",href:`https://wa.me/?text=${r}%20${a}`},{name:"X",href:`https://x.com/intent/post?text=${r}&url=${a}`},{name:"Facebook",href:`https://www.facebook.com/sharer/sharer.php?u=${a}`},{name:"Telegram",href:`https://t.me/share/url?url=${a}&text=${r}`}]})(P,A).map(({name:r,href:a})=>(0,t.jsx)("a",{href:a,target:"_blank",rel:"noopener noreferrer",onClick:()=>(0,l.trackCreation)(e,U,r.toLowerCase()),children:r},r))]})]}),(0,t.jsx)("button",{className:"studio-close",onClick:D,"aria-label":"Close",children:(0,t.jsx)(s.X,{"aria-hidden":!0})})]})}],90862)},96172,e=>{"use strict";let t=()=>!0===new Intl.DateTimeFormat(void 0,{hour:"numeric"}).resolvedOptions().hour12,r=new Map;function a(e){if(e){if(!r.has(e))try{new Intl.DateTimeFormat("en-GB",{timeZone:e}),r.set(e,e)}catch{r.set(e,void 0)}return r.get(e)}}function n(e,t){let r=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:a(t),hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric"}).formatToParts(e).map(({type:e,value:t})=>[e,Number(t)]));return{hour:r.hour,minute:r.minute,day:Date.UTC(r.year,r.month-1,r.day)/864e5}}let[o,i]=[17,4];e.s(["clockTime",0,(e,r,n=t())=>e.toLocaleTimeString(n?"en-US":"en-GB",{timeZone:a(r),hour:n?"numeric":"2-digit",minute:"2-digit",hour12:n}),"dayWords",0,function(e,t,r){if(function(e,t,r){let{hour:a}=n(e,r);return(a>=o||a<i)&&e.getTime()-t.getTime()<504e5&&(n(t,r).hour>=i||a<i)}(e,t,r))return"Tonight";let{hour:s,day:l}=n(e,r),u=s<i?"night":s<12?"morning":s<o?"afternoon":"evening",c=l-n(t,r).day;return 0===c?`This ${u}`:1===c?`Tomorrow ${u}`:`${e.toLocaleDateString("en-GB",{timeZone:a(r),weekday:"long"})} ${u}`},"sharesClock",0,function(e,t){let[r,a]=[n(t,e),n(t,void 0)];return r.hour===a.hour&&r.minute===a.minute},"shortDay",0,(e,t)=>e.toLocaleDateString("en-GB",{timeZone:a(t),day:"numeric",month:"long"})])},12867,e=>{"use strict";let t=(e,t=0)=>e.toLocaleString("en-US",{maximumFractionDigits:t});e.s(["KM_PER_LIGHT_YEAR",0,94607e8,"about",0,e=>t(Number(e.toPrecision(3))),"count",0,t,"formatDistance",0,function(e){if(e<1)return`${10*Math.round(100*e)} m`;if(e<10)return`${t(e,1)} km`;if(e<1e6)return`${t(e)} km`;if(e<1e9)return`${t(e/1e6,+(e<1e7))} million km`;if(e<94607e6)return`${t(e/1e9,2)} billion km`;let r=e/94607e8;return`${t(r,+(r<10))} light-years`},"lightTime",0,function(e){let r=e/299792.458;if(r<90)return`${t(r,+(r<10))} seconds`;let a=Math.round(r/60);return a<60?`${a} minutes`:`${Math.floor(a/60)} h ${a%60} min`}])},59574,64011,e=>{"use strict";e.s(["Dice",0,class{seed;state;constructor(e){this.seed=e,this.state=e>>>0}roll(){this.state=this.state+0x6d2b79f5>>>0;let e=this.state;return e=Math.imul(e^e>>>15,1|e),(((e^=e+Math.imul(e^e>>>7,61|e))^e>>>14)>>>0)/0x100000000}pick(e){return e[Math.floor(this.roll()*e.length)]}some(e,t){let r=e.map((e,t)=>t);for(;r.length>t;)r.splice(Math.floor(this.roll()*r.length),1);return r.map(t=>e[t])}between(e,t){return e+this.roll()*(t-e)}},"newSeed",0,()=>crypto.getRandomValues(new Uint32Array(1))[0]],59574),e.s(["newPaper",0,function({width:e,height:t},{alpha:r=!0}={}){let a=document.createElement("canvas");return Object.assign(a,{width:e,height:t}),[a,a.getContext("2d",{alpha:r,willReadFrequently:!0})]}],64011)},87527,e=>{"use strict";var t=e.i(90072),r=e.i(24314),a=e.i(64011);let n=e=>[...new Intl.Segmenter(void 0,{granularity:"grapheme"}).segment(e)].map(({segment:e})=>e);function o(e,t,r){let a=n(t);return a.reduce((t,r)=>t+e.measureText(r).width,0)+r*(a.length-1)}function i(e,t,r,a,i){let s=r-o(e,t,i)/2;for(let r of n(t))e.fillText(r,s,a),s+=e.measureText(r).width+i}let s=`
  uniform float uRise;
  varying vec2 vUv;
  void main() { vUv = uv - vec2(0.0, uRise); gl_Position = vec4(position.xy, 0.0, 1.0); }
`,l=`
  uniform sampler2D uWord;
  uniform float uPower;
  uniform float uShown;
  uniform float uHasShade;
  uniform sampler2D uSolid; // how deep the solid things of a scene lie
  uniform float uDepth;     // and how deep the word stands among them, 0 = in front of everything
  varying vec2 vUv;
  void main() {
    vec4 word = texture2D(uWord, vUv);
    float cover = word.a * uShown;
    if (uDepth > 0.0) {
      vec2 aside = 0.35 / vec2(textureSize(uSolid, 0));
      vec4 depths = vec4(texture2D(uSolid, vUv + aside).r, texture2D(uSolid, vUv - aside).r, texture2D(uSolid, vUv + aside * vec2(1.0, -1.0)).r, texture2D(uSolid, vUv + aside * vec2(-1.0, 1.0)).r);
      cover *= dot(step(uDepth, depths), vec4(0.25));
    }
    gl_FragColor = vec4(vec3(1.0, 0.985, 0.96) * uPower * mix(1.0, word.r, uHasShade), cover);
  }
`,u={story:310,post:112},c={story:{foot:520,largest:240,hook:u.story},post:{foot:318,largest:236,hook:u.post}},h=new t.Vector3,d=(e,{sheet:{bottom:t}})=>t-74-30*e*1.7;function m(e,t){e.save(),e.textBaseline="alphabetic",e.textAlign="left",e.fillStyle="#ffffff",e.shadowColor="rgba(0, 0, 0, 0.6)",e.shadowBlur=24,t(),e.restore()}let f=(e,t,r,a)=>m(e,()=>(function(e,t,r,{font:a,sheet:{width:s,side:l}}){let u=s-2*l,c=t.toLocaleUpperCase("en");e.font=`500 30px ${a}`;let h=o(e,c,0);h>.92*u&&(e.font=`500 ${30*u*.92/h}px ${a}`);let d=Math.max(1,n(c).length-1);i(e,c,s/2,r,Math.min(7.199999999999999,Math.max(0,(u-o(e,c,0))/d)))})(e,t,r,a));function p(e,t,a,{font:n,sheet:{width:o,side:i}}){t&&m(e,()=>{e.font=`400 46px ${n}`,e.textAlign="center";let s=(0,r.wrapWords)(e,t,o-2*i);s.forEach((t,r)=>e.fillText(t,o/2,a-16-(s.length-1-r)*57.5))})}e.s(["HOOK_ROWS",0,u,"OVER_IT_ALL",0,c,"Title",0,class{gl;sheet;font;place;hasShade;scene;eye;material;quad;ink;texture;word;constructor(e,r,n,o,i=!1){this.gl=e,this.sheet=r,this.font=n,this.place=o,this.hasShade=i,this.scene=new t.Scene,this.eye=new t.Camera,this.word="";const[u,c]=(0,a.newPaper)(r);this.ink=c,this.texture=new t.CanvasTexture(u),this.texture.generateMipmaps=!1,this.texture.minFilter=t.LinearFilter,this.material=new t.ShaderMaterial({vertexShader:s,fragmentShader:l,transparent:!0,depthTest:!1,depthWrite:!1,uniforms:{uWord:{value:this.texture},uPower:{value:1},uShown:{value:1},uRise:{value:0},uHasShade:{value:Number(i)},uSolid:{value:null},uDepth:{value:0}}}),this.quad=new t.Mesh(new t.PlaneGeometry(2,2),this.material),this.quad.frustumCulled=!1,this.scene.add(this.quad)}write(e){if(e===this.word)return;this.word=e;let{ink:t,font:r,place:{foot:a,largest:n,hook:s},sheet:{width:l,height:u,side:c}}=this;t.clearRect(0,0,l,u);let{size:h,rows:d}=function(e,t,r,a,n){let i=t=>(e.font=`300 100px ${a}`,Math.min(1===t.length?n:.7*n,...t.map(t=>100*r/o(e,t,16)))),s={size:i([t]),rows:[t]},l=t.split(" ");if(1===l.length||s.size>118.4)return s;let u=l.slice(1).map((e,t)=>[l.slice(0,t+1).join(" "),l.slice(t+1).join(" ")]).map(e=>({size:i(e),rows:e})).reduce((e,t)=>t.size>e.size?t:e);return u.size>s.size?u:s}(t,e.toLocaleUpperCase("en"),l-2*c,r,n);t.font=`300 ${h}px ${r}`,t.fillStyle="#ffffff",t.textBaseline="alphabetic",Object.assign(t,this.hasShade?{shadowColor:"rgba(8, 14, 24, 0.75)",shadowBlur:.3*h}:{shadowColor:"transparent",shadowBlur:0});let m=Math.max(a-(d.length-1)*h*1.08,s+36+.72*h);d.forEach((e,r)=>i(t,e,l/2,m+r*h*1.08,.16*h)),this.texture.needsUpdate=!0}draw(e,t=1,r=0){if(t<=0)return;let{uPower:a,uShown:n,uRise:o}=this.material.uniforms;a.value=e,n.value=t,o.value=r,this.gl.render(this.scene,this.eye)}drawAt(e,{projectionMatrix:t},r,a,n=1){let{uSolid:o,uDepth:i}=this.material.uniforms;o.value=r,i.value=.5*h.set(0,0,-e).applyMatrix4(t).z+.5,this.draw(a,n),i.value=0}close(){this.texture.dispose(),this.material.dispose(),this.quad.geometry.dispose()}},"footRow",0,d,"printAddress",0,function(e,t,{font:a,sheet:{width:n,bottom:o}}){m(e,()=>{e.globalAlpha=.9,e.font=`500 27px ${a}`,i(e,r.SITE_NAME,n/2,o,3.4),t&&(e.globalAlpha=.65,e.font=`400 15px ${a}`,i(e,t,n/2,o+32,.4))})},"printFoot",0,function(e,{lines:t,own:r},a){t.forEach((r,n)=>f(e,r,d(t.length-1-n,a),a)),p(e,r,d(t.length,a),a)},"printHook",0,f,"printLine",0,f,"printOwn",0,p])},97875,e=>{"use strict";var t=e.i(90072);let r=`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`,a=`
  uniform sampler2D uFrom;
  uniform vec2 uPixel;
  uniform float uIsFirst;
  varying vec2 vUv;
  vec3 at(float x, float y) {
    vec3 light = min(texture2D(uFrom, vUv + vec2(x, y) * uPixel).rgb, vec3(60.0));
    return light;
  }
  vec3 box(vec3 a, vec3 b, vec3 c, vec3 d) {
    // The first time, one very bright pixel may not outweigh its neighbours
    vec4 weight = uIsFirst > 0.5 ? 1.0 / (1.0 + vec4(max(a.r, a.g), max(b.r, b.g), max(c.r, c.g), max(d.r, d.g))) : vec4(1.0);
    return (a * weight.x + b * weight.y + c * weight.z + d * weight.w) / dot(weight, vec4(1.0));
  }
  void main() {
    vec3 a = at(-2.0, 2.0), b = at(0.0, 2.0), c = at(2.0, 2.0), d = at(-2.0, 0.0), e = at(0.0, 0.0), f = at(2.0, 0.0), g = at(-2.0, -2.0), h = at(0.0, -2.0), i = at(2.0, -2.0);
    vec3 j = at(-1.0, 1.0), k = at(1.0, 1.0), l = at(-1.0, -1.0), m = at(1.0, -1.0);
    gl_FragColor = vec4(0.5 * box(j, k, l, m) + 0.125 * (box(a, b, d, e) + box(b, c, e, f) + box(d, e, g, h) + box(e, f, h, i)), 1.0);
  }
`,n=`
  uniform sampler2D uFrom;   // the smaller, softer one
  uniform sampler2D uOnto;
  uniform vec2 uPixel;
  uniform float uShare;
  varying vec2 vUv;
  vec3 at(float x, float y) { return texture2D(uFrom, vUv + vec2(x, y) * uPixel).rgb; }
  void main() {
    vec3 soft = 4.0 * at(0.0, 0.0) + 2.0 * (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) + at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
    gl_FragColor = vec4(mix(texture2D(uOnto, vUv).rgb, soft / 16.0, uShare), 1.0);
  }
`,o=`
  uniform sampler2D uScene;
  uniform sampler2D uGlow;
  uniform float uExposure, uContrast, uBloom, uSaturation, uVignette, uFoot, uGrain, uAspect, uSeed;
  uniform vec3 uShadows, uLights;
  varying vec2 vUv;

  /** ACES filmic curve, fitted by Stephen Hill. */
  vec3 film(vec3 color) {
    const mat3 IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
    const mat3 OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    color = IN * color;
    color = (color * (color + 0.0245786) - 0.000090537) / (color * (0.983729 * color + 0.4329510) + 0.238081);
    return clamp(OUT * color, 0.0, 1.0);
  }
  float random(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  void main() {
    vec3 light = mix(texture2D(uScene, vUv).rgb, texture2D(uGlow, vUv).rgb, uBloom);
    vec2 fromMiddle = (vUv - 0.5) * vec2(uAspect, 1.0) / length(vec2(uAspect, 1.0)) * 2.0;
    light *= uExposure * (1.0 - uVignette * smoothstep(0.25, 1.1, length(fromMiddle)));
    light *= 1.0 - uFoot * smoothstep(0.42, 0.16, vUv.y);
    float level = max(dot(light, vec3(0.2126, 0.7152, 0.0722)), 1e-5);
    light *= pow(level / 0.18, uContrast - 1.0);
    vec3 color = film(light);
    float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = max(mix(vec3(grey), color, uSaturation), 0.0) * mix(vec3(1.0), uLights, smoothstep(0.15, 0.9, grey));
    color += uShadows * (1.0 - smoothstep(0.0, 0.3, grey));
    vec3 seen = mix(color * 12.92, 1.055 * pow(max(color, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
    // Two throws of the dice: the grain of a film gathers around the middle. It also keeps soft skies free of steps
    vec2 grainAt = gl_FragCoord.xy + uSeed;
    float grain = random(grainAt) + random(grainAt + 71.7) - 1.0;
    seen += grain * uGrain * (0.35 + 0.65 * (1.0 - smoothstep(0.35, 1.0, grey)));
    gl_FragColor = vec4(seen, 1.0);
  }
`,i=(e,a)=>new t.ShaderMaterial({vertexShader:r,fragmentShader:e,uniforms:a,depthTest:!1,depthWrite:!1,toneMapped:!1});e.s(["Darkroom",0,class{gl;width;height;negative;small;soft;shrink;spread;print;quad;stage;eye;constructor(e,r,s){this.gl=e,this.width=r,this.height=s,this.small=[],this.soft=[],this.shrink=i(a,{uFrom:{value:null},uPixel:{value:new t.Vector2},uIsFirst:{value:0}}),this.spread=i(n,{uFrom:{value:null},uOnto:{value:null},uPixel:{value:new t.Vector2},uShare:{value:.62}}),this.quad=new t.Mesh(new t.PlaneGeometry(2,2)),this.stage=new t.Scene,this.eye=new t.Camera;const l=(e=>({type:e.extensions.has("EXT_color_buffer_float")||e.extensions.has("EXT_color_buffer_half_float")?t.HalfFloatType:t.UnsignedByteType,minFilter:t.LinearFilter,magFilter:t.LinearFilter}))(e);this.negative=new t.WebGLRenderTarget(r,s,{...l,samples:4});for(let e=1;e<=7;e++){const[a,n]=[Math.max(1,r>>e),Math.max(1,s>>e)];this.small.push(new t.WebGLRenderTarget(a,n,{...l,depthBuffer:!1})),e<7&&this.soft.push(new t.WebGLRenderTarget(a,n,{...l,depthBuffer:!1}))}this.print=i(o,{uScene:{value:this.negative.texture},uGlow:{value:null},uExposure:{value:1},uContrast:{value:1},uBloom:{value:0},uSaturation:{value:1},uVignette:{value:0},uFoot:{value:0},uGrain:{value:0},uAspect:{value:r/s},uSeed:{value:0},uShadows:{value:new t.Vector3},uLights:{value:new t.Vector3}}),this.quad.frustumCulled=!1,this.stage.add(this.quad)}expose(e){this.gl.setRenderTarget(this.negative),this.gl.setClearColor(0,1),this.gl.clear(!0,!0,!0),e()}develop(e,t=0){this.small.forEach((e,t)=>{let r=0===t?this.negative:this.small[t-1];this.shrink.uniforms.uFrom.value=r.texture,this.shrink.uniforms.uPixel.value.set(1/r.width,1/r.height),this.shrink.uniforms.uIsFirst.value=+(0===t),this.run(this.shrink,e)});let r=this.small[6];for(let e=5;e>=0;e--)this.spread.uniforms.uFrom.value=r.texture,this.spread.uniforms.uOnto.value=this.small[e].texture,this.spread.uniforms.uPixel.value.set(1/r.width,1/r.height),this.run(this.spread,this.soft[e]),r=this.soft[e];let{uniforms:a}=this.print;return a.uGlow.value=r.texture,a.uExposure.value=e.exposure,a.uContrast.value=e.contrast,a.uBloom.value=e.bloom,a.uSaturation.value=e.saturation,a.uVignette.value=e.vignette,a.uFoot.value=e.foot,a.uGrain.value=e.grain,a.uSeed.value=17.31*t%977,a.uShadows.value.set(...e.shadows),a.uLights.value.set(...e.lights),this.run(this.print,null),this.gl.domElement}run(e,t){this.quad.material=e,this.gl.setRenderTarget(t),this.gl.render(this.stage,this.eye)}close(){[this.negative,...this.small,...this.soft].forEach(e=>e.dispose()),[this.shrink,this.spread,this.print].forEach(e=>e.dispose()),this.quad.geometry.dispose()}},"FILM",0,{exposure:1,contrast:1,bloom:.12,shadows:[6e-4,.0012,.0032],lights:[1.02,1,.97],saturation:1.08,vignette:.3,foot:.35,grain:.022}])},25808,e=>{"use strict";var t=e.i(90072),r=e.i(8560),a=e.i(97875);let n=t.MathUtils.degToRad;e.s(["openStage",0,function(e,t,n){let[o,i]=[Math.round(e.width*n),Math.round(e.height*n)],s=new r.WebGLRenderer({antialias:!1,preserveDrawingBuffer:!0,powerPreference:"high-performance"});s.setPixelRatio(1),s.setSize(o,i,!1),s.autoClear=!1;let l=new a.Darkroom(s,o,i);return{gl:s,room:l,sheet:e,font:t,aspect:o/i,close:()=>{l.close(),s.dispose(),s.forceContextLoss()}}},"placeInPicture",0,function({x:e,y:r},a){let o=.5625*Math.tan(n(a/2));return new t.Vector3(e*o,r*o,-1).normalize()},"sameWidth",0,(e,r)=>2*t.MathUtils.radToDeg(Math.atan(.5625*Math.tan(n(e/2))/r))])},5347,e=>{"use strict";var t=e.i(90072);let r=e=>Math.min(1,Math.max(0,e)),a=(e,t,r)=>e+(t-e)*r;function n(e,t){if(t<=e[0][0])return e[0][1];let r=e.length-1;if(t>=e[r][0])return e[r][1];let a=e.findIndex(([e])=>t<e)-1,n=t=>(e[t+1][1]-e[t][1])/(e[t+1][0]-e[t][0]),o=e=>{if(0===e||e===r)return 0;let[t,a]=[n(e-1),n(e)];return t*a<=0?0:2*t*a/(t+a)},[[i,s],[l,u]]=[e[a],e[a+1]],c=l-i,h=(t-i)/c,[d,m]=[h*h,h*h*h];return s*(2*m-3*d+1)+o(a)*c*(m-2*d+h)+u*(3*d-2*m)+o(a+1)*c*(m-d)}let o=new t.Vector3;e.s(["curve",0,n,"curveLog",0,(e,t)=>Math.exp(n(e.map(([e,t])=>[e,Math.log(t)]),t)),"ease",0,function(e,t,a){let n=r((e-t)/(a-t));return n*n*n*(n*(6*n-15)+10)},"lerp",0,a,"lerpLog",0,(e,t,r)=>Math.exp(a(Math.log(e),Math.log(t),r)),"smoothSteps",0,function(e,t,a){let n=r((e-t)/(a-t));return n*n*(3-2*n)},"turnTowards",0,function(e,t,r,a){o.crossVectors(e,t);let n=o.length(),i=Math.atan2(n,e.dot(t));return n<1e-9?a.copy(r<.5?e:t):a.copy(e).applyAxisAngle(o.divideScalar(n),i*r)}])},66892,e=>{"use strict";var t=e.i(43476);let r=(0,e.i(75254).default)("shuffle",[["path",{d:"m18 14 4 4-4 4",key:"10pe0f"}],["path",{d:"m18 2 4 4-4 4",key:"pucp1d"}],["path",{d:"M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22",key:"1ailkh"}],["path",{d:"M2 6h1.972a4 4 0 0 1 3.6 2.2",key:"km57vx"}],["path",{d:"M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45",key:"os18l9"}]]);e.s(["SubjectChip",0,function({isChosen:e,onChoose:r,children:a}){return(0,t.jsx)("button",{"aria-pressed":e,onClick:r,children:a})},"SubjectChips",0,function({label:e,onAnother:a,children:n}){return(0,t.jsxs)("div",{className:"studio-chips",role:"group","aria-label":e,children:[(0,t.jsxs)("button",{className:"studio-another",onClick:a,children:[(0,t.jsx)(r,{"aria-hidden":!0})," Show me another"]}),n]})}],66892)},78623,e=>{"use strict";var t=e.i(71645),r=e.i(96888);function a(e,t){let r=e%(2*Math.PI),a=r+t*Math.sin(r);for(let e=0;e<12;e++){let e=(a-t*Math.sin(a)-r)/(1-t*Math.cos(a));if(a-=e,1e-12>Math.abs(e))break}return a}let n=({from:e,step:t,at:r})=>e+t*(r.length-1);function o(e,t){let r=e.find(({t:e})=>t>=e[0]&&t<=e[e.length-1]);return r?{center:r.center,r:function({t:e,r:t,v:r},a,n){let o=e[a+1]-e[a],i=(n-e[a])/o,[s,l]=[i*i,i*i*i],[u,c,h,d]=[2*l-3*s+1,l-2*s+i,3*s-2*l,l-s],m=86400*o,[f,p]=[3*a,3*a+3];return[0,1,2].map(e=>u*t[f+e]+c*m*r[f+e]+h*t[p+e]+d*m*r[p+e])}(r,function(e,t){let[r,a]=[0,e.length-1];for(;a-r>1;){let n=r+a>>1;e[n]<=t?r=n:a=n}return r}(r.t,t),t)}:null}var i=e.i(84955);async function s(e="https://raw.githubusercontent.com/divyaman777/SkyPortWebApp/spacecraft-paths/paths.json"){if(!e)return null;try{let t=await fetch(e,{signal:AbortSignal.timeout(1e4)});if(!t.ok)throw Error(`HTTP ${t.status}`);let r=await t.json();if(!r?.generatedAt||!r.tracks||!r.orbiters)throw Error("the file is not complete");return r}catch(t){return console.warn(`[SKYPORT] Refreshed spacecraft paths not available from ${e}:`,t),null}}e.i(47167);let l=e=>Math.max(...e.map(({t:e})=>e[e.length-1])),u=(e,t)=>{var r;return[...t,...(r=Math.min(...t.map(({t:e})=>e[0])),e.filter(({t:e})=>e[0]<r).map(({center:e,t,r:a,v:n})=>{let o=t.findIndex(e=>e>=r),i=-1===o?t.length:o+1;return{center:e,t:t.slice(0,i),r:a.slice(0,3*i),v:n.slice(0,3*i)}}))]},c=Math.PI/180*23.4392911,[h,d]=[Math.cos(c),Math.sin(c)],m=([e,t,r])=>[e,t*h+r*d,r*h-t*d],f=({x:e,y:t,z:r})=>m([149597870.7*e,149597870.7*t,149597870.7*r]),p={mercury:r.Body.Mercury,venus:r.Body.Venus,earth:r.Body.Earth,mars:r.Body.Mars,jupiter:r.Body.Jupiter,saturn:r.Body.Saturn,uranus:r.Body.Uranus,neptune:r.Body.Neptune,pluto:r.Body.Pluto},g=["io","europa","ganymede","callisto"],v={moons:{},tracks:{},orbiters:{}},w=new Set;function y(e){v=e,D.clear(),w.forEach(e=>e())}async function x(e){let t=await fetch(e);if(!t.ok)throw Error(`HTTP ${t.status} for ${e}`);return t.json()}async function S(){let e=s(),[[t,r,a],o]=await Promise.all([Promise.all(["moons","tracks","orbiters"].map(e=>x(`/data/solar/${e}.json`))),Promise.race([e,new Promise(e=>setTimeout(e,2500,null))])]),i={tracks:r.generatedAt,orbiters:a.made},c=(e,t)=>t?{...e,...function(e,t,r){let a={...e.tracks};for(let[n,o]of Object.entries(t.tracks)){let i=e.tracks[n];i&&(t.generatedAt>r.tracks||l(o)>l(i))&&(a[n]=u(i,o))}let o={...e.orbiters};for(let[a,i]of Object.entries(t.orbiters)){let s=e.orbiters[a];s&&(t.generatedAt>r.orbiters||n(i)>n(s))&&(o[a]=i)}return{tracks:a,orbiters:o}}(e,t,i)}:e;y(c({moons:t.orbits,tracks:r.tracks,orbiters:a.orbiters},o)),o||e.then(e=>{e&&y(c(v,e))})}let b=null;function M(){return b??=S().catch(e=>{throw b=null,e})}let k=null,T=Date.UTC(2e3,0,1,12),C=e=>(Date.parse(e)-T)/864e5,R=(e,t)=>[e[0]+t[0],e[1]+t[1],e[2]+t[2]],j=[0,0,0];function P(e,t){let n=r.AstroTime.FromTerrestrialTime(t);if("moon"===e)return f(r.GeoMoon(n));if(g.includes(e))return f(r.JupiterMoons(n)[e]);if(e in v.moons)return function(e,t){let{a:r,e:n,i:o}=e,i=e.node[0]+e.node[1]*t,s=e.peri[0]+e.peri[1]*t,l=e.lon[0]+e.lon[1]*t;for(let[r,a,n]of e.waves)l+=r*Math.sin(a*t+n);let u=a(l-s,n),c=r*(Math.cos(u)-n),h=r*Math.sqrt(1-n*n)*Math.sin(u),[d,m]=[Math.cos(s-i),Math.sin(s-i)],f=c*d-h*m,p=c*m+h*d,[g,v,w,y]=[Math.cos(i),Math.sin(i),Math.cos(o),Math.sin(o)],x=f*g-p*v*w,S=f*v+p*g*w,b=p*y,[M,k]=e.pole,[T,C,R,j]=[Math.sin(k),Math.cos(k),Math.cos(M),Math.sin(M)],P=x*T+b*C;return[P*R-S*j,P*j+S*R,b*T-x*C]}(v.moons[e],t);if(e in v.orbiters)return function(e,t){let r=(t-e.from)/e.step;if(!(r>=0)||r>e.at.length-1)return null;let n=Math.min(e.at.length-2,Math.floor(r)),[o,i]=[e.at[n],e.at[n+1]],[s,l,u,c,h,d]=o.map((e,t)=>e+(i[t]-e)*(r-n)),m=d+e.rate*(t-e.from),f=Math.hypot(l,u),p=Math.atan2(l,u),g=a(m-p,f),v=s*(Math.cos(g)-f),w=s*Math.sqrt(1-f*f)*Math.sin(g),[y,x]=[Math.cos(p),Math.sin(p)],[S,b]=[v*y-w*x,v*x+w*y],M=1/(1+c*c+h*h),k=[(1-c*c+h*h)*M,2*c*h*M,-2*c*M],T=[2*c*h*M,(1+c*c-h*h)*M,2*h*M];return[S*k[0]+b*T[0],S*k[1]+b*T[1],S*k[2]+b*T[2]]}(v.orbiters[e],t);let i=e in v.tracks?o(v.tracks[e],t):null;return i&&i.center===$(e,t)?i.r:null}function A(e,t){if("sun"===e)return j;if(e in p)return f(r.HelioVector(p[e],r.AstroTime.FromTerrestrialTime(t)));let a=$(e,t);if(a){let[r,n]=[F(a,t),P(e,t)];return r&&n&&R(r,n)}if(!(e in v.tracks))return null;let n=o(v.tracks[e],t);if(n){let e=F(n.center,t);return e&&R(e,n.r)}return null}let D=new Map,E=NaN;function F(e,t){t!==E&&(D.clear(),E=t);let r=D.get(e);if(void 0!==r)return r;let a=A(e,t);return E===t&&D.set(e,a),a}function N(e,t){let r=(0,i.getBody)(e)?.inOrbit;return!r||t<C(r.since)||r.until&&t>C(r.until)?null:r}let $=(e,t)=>(0,i.getBody)(e)?.parent??N(e,t)?.world??null,B=1/1440;e.s(["AU_KM",0,149597870.7,"arrival",0,function(e,t){let r=N(e,t);return r&&!P(e,t)?{world:r.world,note:`In orbit around ${(0,i.getBody)(r.world).name}`}:null},"arrivalDay",0,function(e){let t=(0,i.getBody)(e)?.inOrbit;return t?C(t.since):null},"dateOfDays",0,e=>new Date(T+864e5*e),"distanceKm",0,(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2]),"equatorToEcliptic",0,m,"hostOf",0,$,"loadPastTracks",0,function(){return k??=Promise.all([M(),x("/data/solar/past-tracks.json")]).then(([,e])=>y({...v,tracks:{...v.tracks,...e.tracks}})).catch(e=>{throw k=null,e})},"loadSolarData",0,M,"nearbyWorld",0,function(e,t){let r=N(e,t);if(r)return P(e,t)&&r.world;let a=e in v.tracks?o(v.tracks[e],t)?.center:void 0;return a&&"sun"!==a?a:null},"offsetFromHost",0,P,"positionOf",0,F,"recordedSpan",0,function(e){let t=v.tracks[e];return t?[Math.min(...t.map(({t:e})=>e[0])),l(t)]:null},"terrestrialDays",0,e=>r.MakeTime(e).tt,"useSolarData",0,()=>(0,t.useSyncExternalStore)(e=>(w.add(e),()=>{w.delete(e)}),()=>v,()=>v),"velocityOf",0,function(e,t){let r=$(e,t),a=t=>r?P(e,t):A(e,t),[n,o]=[a(t-B),a(t+B)];return n&&o?[0,1,2].map(e=>(o[e]-n[e])/120):null}],78623)},19109,28650,e=>{"use strict";var t=e.i(90072),r=e.i(84955),a=e.i(78623),n=e.i(96888);let o=Math.PI/180,i=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],s=[0,0,1],l=new Map,u=NaN;function c(e,t){t!==u&&(l.clear(),u=t);let r=l.get(e.id);if(r)return r;let c=function(e,t){if(e.id in d)return function(e,t){let{ra:r,dec:a,spin:i}=n.RotationAxis(e,n.AstroTime.FromTerrestrialTime(t));return h(15*r*o,a*o,i%360*o)}(d[e.id],t);let{poleRaDec:r,spinDeg:l}=e.facts;if(!r)return{north:s,prime:[1,0,0]};let[u,c]=l??[0,0],m=h(r[0]*o,r[1]*o,(u+c*t)%360*o);if(e.parent){let{north:r}=m,n=(0,a.offsetFromHost)(e.id,t);if(n){var f;let e,t=(e=Math.hypot(...f=i(r,[-n[0],-n[1],-n[2]])),[f[0]/e,f[1]/e,f[2]/e]);return{north:r,prime:i(t,r)}}}return m}(e,t);return l.set(e.id,c),c}function h(e,t,r){let n=(0,a.equatorToEcliptic)([Math.cos(t)*Math.cos(e),Math.cos(t)*Math.sin(e),Math.sin(t)]),o=(0,a.equatorToEcliptic)([-Math.sin(e),Math.cos(e),0]),s=i(n,o);return{north:n,prime:o.map((e,t)=>e*Math.cos(r)+s[t]*Math.sin(r))}}let d={sun:n.Body.Sun,mercury:n.Body.Mercury,venus:n.Body.Venus,earth:n.Body.Earth,moon:n.Body.Moon,mars:n.Body.Mars,jupiter:n.Body.Jupiter,saturn:n.Body.Saturn,uranus:n.Body.Uranus,neptune:n.Body.Neptune,pluto:n.Body.Pluto};function m(e,{lat:t,lon:r},a){let{north:n,prime:s}=c(e,a),l=i(n,s),[u,h,d,f]=[Math.cos(t*o),Math.sin(t*o),Math.cos(r*o),Math.sin(r*o)];return n.map((e,t)=>e*h+(s[t]*d+l[t]*f)*u)}function f(e,t){let n=(0,r.getBody)(e.parent??""),i=n&&(0,a.positionOf)(n.id,t);if(!i||!e.place)return null;let[s,l,u]=[...m(n,e.place,t)],[c=0,h=c,d=c]=n.facts.radiiKm??[n.facts.radiusKm],f=Math.min(c??0,h??0)*Math.cos(e.place.lat*o)**2+(d??0)*Math.sin(e.place.lat*o)**2;return[i[0]+s*f,i[1]+l*f,i[2]+u*f]}e.s(["axesOf",0,c,"outwardAt",0,m,"surfacePosition",0,f],28650);let p={days:0,eye:[0,0,0],unitsPerKm:1,pixelsPerTangent:1},g=new t.Quaternion().setFromEuler(new t.Euler(-Math.PI/2-t.MathUtils.degToRad(23.4392911),0,0));e.s(["SKY_TURN",0,g,"pixelRadius",0,(e,t)=>p.pixelsPerTangent*e*p.unitsPerKm/t,"shownPosition",0,function(e,t){let n=(0,r.getBody)(e);if(n?.place)return f(n,t);let o=(0,a.arrival)(e,t);return(0,a.positionOf)(o?o.world:e,t)},"solarFrame",0,p,"toScene",0,function(e,t){let{eye:r,unitsPerKm:a}=p;return t.set((e[0]-r[0])*a,(e[2]-r[2])*a,-(e[1]-r[1])*a)},"toSceneAxes",0,(e,t)=>t.set(e[0],e[2],-e[1])],19109)},95571,e=>{"use strict";var t=e.i(90072);let r=new Map;e.s(["loadMap",0,function(e,a){let n=e.startsWith("/")?e:`/textures/solar/${e}.webp`,o=r.get(n);return o||((o=new t.TextureLoader().loadAsync(n).then(r=>(r.colorSpace=e.includes("masks")?t.NoColorSpace:t.SRGBColorSpace,r.wrapS=t.RepeatWrapping,r.anisotropy=a,r))).catch(()=>r.delete(n)),r.set(n,o)),o}])},61839,39875,85328,e=>{"use strict";var t=e.i(43476),r=e.i(71645),a=e.i(71753),n=e.i(90072),o=e.i(84955),i=e.i(78623),s=e.i(28650);let l=null;function u(){return l??=fetch("/textures/solar/rings.bin").then(e=>e.ok?e.arrayBuffer():Promise.reject(Error(`HTTP ${e.status} for the ring data`))).then(e=>{let t=new n.DataTexture(new Uint8Array(e),4096,3,n.RGBAFormat);return t.minFilter=t.magFilter=n.LinearFilter,t.needsUpdate=!0,t}).catch(e=>{throw l=null,e})}let c=`
  const int RING_TAPS = 8;
  float ringPlace(float u, float width, int k) { return clamp(u + width * ((float(k) + 0.5) / float(RING_TAPS) - 0.5), 0.0, 1.0); }
  float ringDepth(sampler2D rings, float u) { return texture2D(rings, vec2(u, 5.0 / 6.0)).r * 5.0; }
  float throughRings(sampler2D rings, float u, float width, float slant) {
    float through = 0.0;
    for (int k = 0; k < RING_TAPS; k++) through += exp(-ringDepth(rings, ringPlace(u, width, k)) / slant);
    return through / float(RING_TAPS);
  }
`;e.s(["RING_FROM_KM",0,72e3,"RING_SHADER",0,c,"RING_TO_KM",0,142e3,"loadRings",0,u],39875);var h=e.i(19109);let d=`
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
`,[f,p,g]=[new n.Vector3,new n.Vector3,new n.Vector3],v=new n.Vector3(0,1,0);function w(){let[e,,t]=(0,o.getBody)("saturn").facts.radiiKm,r=new n.RingGeometry(72e3,142e3,256,1);return r.rotateX(-Math.PI/2),{geometry:r,material:new n.ShaderMaterial({vertexShader:d,fragmentShader:m,uniforms:{uRings:{value:null},uScale:{value:1},uSun:{value:new n.Vector3},uNormal:{value:new n.Vector3},uRadii:{value:new n.Vector2(e,t)}},side:n.DoubleSide,transparent:!0,depthWrite:!1})}}e.s(["SaturnRings",0,function(){let e=(0,r.useRef)(null),n=(0,o.getBody)("saturn"),{geometry:l,material:c}=(0,r.useMemo)(w,[]);(0,r.useEffect)(()=>()=>{c.dispose(),l.dispose()},[c,l]);let d=(0,r.useRef)(!1);return(0,a.useFrame)(()=>{if(!e.current)return;e.current.visible=!1;let t=(0,i.positionOf)("saturn",h.solarFrame.days);!t||((0,h.toScene)(t,g),2>(0,h.pixelRadius)(142e3,g.length())||(d.current||(d.current=!0,u().then(e=>{c.uniforms.uRings.value=e}).catch(e=>console.warn("[SKYPORT] No ring data:",e))),c.uniforms.uRings.value&&((0,h.toSceneAxes)((0,s.axesOf)(n,h.solarFrame.days).north,f),(0,h.toSceneAxes)(t.map(e=>-e),p).normalize(),c.uniforms.uSun.value.copy(p),c.uniforms.uNormal.value.copy(f),c.uniforms.uScale.value=h.solarFrame.unitsPerKm,e.current.position.copy(g),e.current.quaternion.setFromUnitVectors(v,f),e.current.scale.setScalar(h.solarFrame.unitsPerKm),e.current.visible=!0)))}),(0,t.jsx)("mesh",{ref:e,geometry:l,material:c,frustumCulled:!1,visible:!1,renderOrder:2})},"createRings",0,w],61839);let y=`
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
`,x=`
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
`,S=new n.DataTexture(new Uint8Array([255,255,255,255]),1,1);S.needsUpdate=!0;let b={},M={color:[.105,.1,.095]},k={venus:{limb:.9,air:[.25,.24,.2],color:[.4,.389,.371]},earth:{limb:.85,air:[.25,.5,1]},mars:{limb:.7,air:[.16,.12,.09]},jupiter:{limb:.9},saturn:{limb:.85},uranus:{limb:.85,air:[.05,.1,.12]},neptune:{limb:.85,air:[.05,.09,.16]},titan:{limb:.9,air:[.3,.2,.07],color:[.31,.236,.055]},pluto:{air:[.02,.03,.05]}};function T(e){let t=(0,o.radiusKm)(e)??1,[r,a,i]=e.facts.radiiKm??[t,t,t];return new n.Vector3(r,i,a)}let C=new Map,[R,j,P]=[new n.Vector3,new n.Vector3,new n.Vector3],A=new n.Matrix4;e.s(["halfAxesOf",0,T,"lightWorld",0,function(e,t,r,a){let n=(0,i.positionOf)(t.id,r);if(!n)return;let l=(0,s.axesOf)(t,r);(0,h.toSceneAxes)(l.north,R),(0,h.toSceneAxes)(l.prime,j),P.crossVectors(j,R),A.makeBasis(j,R,P),a.setFromRotationMatrix(A);let u=T(t),c=Math.max(u.x,u.y,u.z),{uniforms:d}=e;d.uTurn.value.setFromMatrix4(A),d.uShape.value.copy(u).divideScalar(c),(0,h.toSceneAxes)(n.map(e=>-e),d.uSun.value).normalize(),d.uSunAngle.value=695700/Math.hypot(...n),"saturn"===t.id&&(d.uRingNormal.value.copy(R),d.uRingSpan.value.set(72e3/c,142e3/c)),function(e,t,r,a,n){let s,l=0,u=Math.hypot(...r);for(let c of((s=C.get(t.id))||(s=[...t.parent?[(0,o.getBody)(t.parent)]:[],...(0,o.moonsOf)(t.id)],C.set(t.id,s)),s)){if(4===l)break;let t=(0,i.positionOf)(c.id,n);if(!t)continue;let s=t.map((e,t)=>e-r[t]),d=-(s[0]*r[0]+s[1]*r[1]+s[2]*r[2])/u,m=Math.sqrt(Math.max(0,Math.hypot(...s)**2-d**2)),f=(0,o.radiusKm)(c);d<=0||m>a+f+695700*d/u||((0,h.toSceneAxes)(s,P).divideScalar(a),e.uShadows.value[l++].set(P.x,P.y,P.z,f/a))}e.uShadowCount.value=l}(d,t,n,c,r)},"surfaceOf",0,function(e){var t;let r=k[e.id]??("comet"===e.kind?M:b),a=(t="earth"===e.id?"earth":"saturn"===e.id?"ringed":"plain",new n.ShaderMaterial({vertexShader:y,fragmentShader:x,defines:"earth"===t?{EARTH:""}:"ringed"===t?{RINGED:""}:{},uniforms:{uTurn:{value:new n.Matrix3},uShape:{value:new n.Vector3(1,1,1)},uMap:{value:S},uHasMap:{value:0},uColor:{value:new n.Color(.3,.3,.3)},uSun:{value:new n.Vector3(1,0,0)},uSunAngle:{value:.0046},uLimb:{value:.6},uAir:{value:new n.Color(0,0,0)},uShadows:{value:Array.from({length:4},()=>new n.Vector4)},uShadowCount:{value:0},uNight:{value:.004},..."earth"===t&&{uMasks:{value:S}},..."ringed"===t&&{uRings:{value:S},uRingNormal:{value:new n.Vector3(0,1,0)},uRingSpan:{value:new n.Vector2(1,2)}}}})),{uniforms:o}=a;return o.uLimb.value=r.limb??.6,r.air&&o.uAir.value.setRGB(...r.air),r.color?o.uColor.value.setRGB(...r.color):o.uColor.value.set(e.color).multiplyScalar(.45),a}],85328)},7851,73478,e=>{"use strict";let t=e=>e.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().trim();class r{names;cities;zones;countries=new Intl.DisplayNames(["en"],{type:"region"});constructor({zones:e,cities:r,aliases:a}){this.zones=e,this.cities=r;const n=a.map(([e,a])=>({text:t(e),row:r[a]}));this.names=[...n,...r.map(e=>({text:t(e[0]),row:e}))]}search(e,r){let a=t(e);return a?[...new Set([...this.names.filter(e=>e.text===a),...this.names.filter(e=>e.text.startsWith(a)),...this.names.filter(e=>e.text.includes(` ${a}`))].map(e=>e.row))].slice(0,r).map(e=>this.toCity(e)):[]}nearest(e,t){let r=Math.cos(e*Math.PI/180),a=([,,a,n])=>{let o=Math.abs(n-t);return 111.2*Math.hypot(a-e,Math.min(o,360-o)*r)},n=this.cities.find(e=>25>a(e));return this.toCity(n??this.cities.reduce((e,t)=>a(t)<a(e)?t:e))}toCity([e,t,r,a,n,o]){let i=this.countries.of(t)??t;return{name:e,place:o?`${o}, ${i}`:i,lat:r,lon:a,timeZone:this.zones[n]}}}let a=null;e.s(["loadCityIndex",0,function(){return a??=fetch("/data/cities.json").then(e=>{if(!e.ok)throw Error(`HTTP ${e.status}`);return e.json()}).then(e=>new r(e)).catch(e=>(console.warn("[SKYPORT] City list not available:",e),a=null,null))}],7851);var n=e.i(48387),o=e.i(53457);async function i(){let e=(0,n.loadCatalog)(),t=(0,o.initializeTLEs)().catch(e=>console.error("[SKYPORT] Initialization failed:",e));await Promise.race([t,new Promise(e=>setTimeout(e,3e3))]),await Promise.race([t,e])}e.s(["loadFirstOrbits",0,i],73478)},82740,e=>{"use strict";var t=e.i(43476),r=e.i(71645),a=e.i(7851);e.s(["CitySearch",0,function({label:e,onPick:n,onCancel:o}){let[i,s]=(0,r.useState)(""),[l,u]=(0,r.useState)(null),[c,h]=(0,r.useState)(0),d=(0,r.useRef)(null),m=l?.search(i,5)??[];return(0,r.useEffect)(()=>{d.current?.focus();let e=!0;return(0,a.loadCityIndex)().then(t=>{e&&u(t)}),()=>{e=!1}},[]),(0,t.jsxs)("form",{className:"ride-city-search",onSubmit:e=>{e.preventDefault(),m[c]&&n(m[c])},children:[(0,t.jsx)("input",{ref:d,value:i,onChange:e=>{s(e.target.value),h(0)},onKeyDown:e=>{e.stopPropagation(),"Escape"===e.key&&o(),0!==m.length&&("ArrowDown"===e.key||"ArrowUp"===e.key)&&(e.preventDefault(),h(t=>(t+("ArrowDown"===e.key?1:-1)+m.length)%m.length))},role:"combobox","aria-label":e,"aria-expanded":m.length>0,"aria-controls":"ride-cities","aria-activedescendant":m[c]?`ride-city-${c}`:void 0,autoComplete:"off",placeholder:"Type a city"}),m.length>0&&(0,t.jsx)("ul",{id:"ride-cities",role:"listbox","aria-label":"Matching cities",children:m.map((e,r)=>(0,t.jsxs)("li",{id:`ride-city-${r}`,role:"option","aria-selected":r===c,onClick:()=>n(e),onMouseEnter:()=>h(r),children:[e.name," ",(0,t.jsx)("span",{children:e.place})]},`${e.name}-${e.lat}-${e.lon}`))}),l&&i.trim()&&0===m.length&&(0,t.jsx)("p",{role:"status",children:"No city found. Try the nearest bigger one."}),(0,t.jsx)("button",{type:"button",onClick:o,children:"Cancel"})]})}])},40157,e=>{"use strict";var t=e.i(43476);e.s(["CitySwitch",0,function({city:e,isShown:r,onChange:a}){return(0,t.jsx)("div",{className:"studio-options",children:(0,t.jsxs)("label",{className:"studio-switch",children:[(0,t.jsx)("input",{type:"checkbox",checked:r,onChange:e=>a(e.target.checked)})," Show my city (",e,"): its name and its lights"]})})}])},27929,e=>{"use strict";var t=e.i(7851),r=e.i(23693);async function a(){let[e]=await Promise.all([(0,t.loadCityIndex)(),(0,r.getObserver)()?null:Promise.race([(0,r.getObserverLocation)(),new Promise(e=>setTimeout(()=>e(null),2500))])]);if(!e)return null;let a=(0,r.getObserver)();if(a)return e.nearest(a.lat,a.lon);let n=((Intl.DateTimeFormat().resolvedOptions().timeZone??"").split("/").at(-1)??"").replaceAll("_"," ");return e.search(n,1)[0]??e.search("London",1)[0]??null}e.s(["findHomeCity",0,a])}]);