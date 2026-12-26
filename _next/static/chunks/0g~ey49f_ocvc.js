(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,49098,e=>{e.v(function(t,r){return e.b(t,"static/chunks/turbopack-worker-0sjn--fhq~1cg.js",["static/chunks/06ycdghojkti1.js","static/chunks/0m6te-g~8ei7i.js","static/chunks/turbopack-00abf4c1lmsyp.js"],r)})},16396,e=>{"use strict";let t,r;var i=e.i(43476),a=e.i(71645),n=e.i(75056),o=e.i(71753),s=e.i(15080),l=e.i(41864),u=e.i(48387),c=e.i(53457),d=e.i(22139),h=e.i(53700),f=e.i(99774),p=e.i(19315),m=e.i(90072),v=e.i(41959),g=e.i(53744),x=e.i(78681);let y=new m.Vector3(...(0,v.eciToSceneAxes)([.5304,.7081,-.4662])).normalize(),S=new m.Vector3(...(0,v.eciToSceneAxes)([0,-.3978,.9175])),w=(e,t)=>e.getTime()/1e3%t/t*2*Math.PI,b=new m.Vector3,M=new m.Vector3,T=new m.Vector3,A=new m.Matrix4;function _(e){return T.crossVectors(b,M).normalize(),b.crossVectors(M,T).normalize(),e.setFromRotationMatrix(A.makeBasis(b,M,T))}function E(e,t){return M.set(...(0,v.eciToSceneAxes)(e.r)).normalize(),b.set(...(0,v.eciToSceneAxes)(e.v)),_(t)}var C=e.i(48849),P=e.i(50242),R=e.i(82152),j=e.i(8560),D=m;j.UniformsLib.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new D.Vector2(1,1)},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},j.ShaderLib.line={uniforms:D.UniformsUtils.merge([j.UniformsLib.common,j.UniformsLib.fog,j.UniformsLib.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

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

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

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

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = normalize( mix( start.xyz, end.xyz, 0.5 ) );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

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
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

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

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};class L extends D.ShaderMaterial{constructor(e){super({type:"LineMaterial",uniforms:D.UniformsUtils.clone(j.ShaderLib.line.uniforms),vertexShader:j.ShaderLib.line.vertexShader,fragmentShader:j.ShaderLib.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return"WORLD_UNITS"in this.defines}set worldUnits(e){!0===e?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return"USE_DASH"in this.defines}set dashed(e){!0===e!==this.dashed&&(this.needsUpdate=!0),!0===e?this.defines.USE_DASH="":delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return"USE_ALPHA_TO_COVERAGE"in this.defines}set alphaToCoverage(e){this.defines&&(!0===e!==this.alphaToCoverage&&(this.needsUpdate=!0),!0===e?this.defines.USE_ALPHA_TO_COVERAGE="":delete this.defines.USE_ALPHA_TO_COVERAGE)}}var F=m;let I=new F.Box3,k=new F.Vector3;class U extends F.InstancedBufferGeometry{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry",this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute("position",new F.Float32BufferAttribute([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute("uv",new F.Float32BufferAttribute([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,r=this.attributes.instanceEnd;return void 0!==t&&(t.applyMatrix4(e),r.applyMatrix4(e),t.needsUpdate=!0),null!==this.boundingBox&&this.computeBoundingBox(),null!==this.boundingSphere&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let r=new F.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceStart",new F.InterleavedBufferAttribute(r,3,0)),this.setAttribute("instanceEnd",new F.InterleavedBufferAttribute(r,3,3)),this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let r=new F.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceColorStart",new F.InterleavedBufferAttribute(r,3,0)),this.setAttribute("instanceColorEnd",new F.InterleavedBufferAttribute(r,3,3)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new F.WireframeGeometry(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){null===this.boundingBox&&(this.boundingBox=new F.Box3);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;void 0!==e&&void 0!==t&&(this.boundingBox.setFromBufferAttribute(e),I.setFromBufferAttribute(t),this.boundingBox.union(I))}computeBoundingSphere(){null===this.boundingSphere&&(this.boundingSphere=new F.Sphere),null===this.boundingBox&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(void 0!==e&&void 0!==t){let r=this.boundingSphere.center;this.boundingBox.getCenter(r);let i=0;for(let a=0,n=e.count;a<n;a++)k.fromBufferAttribute(e,a),i=Math.max(i,r.distanceToSquared(k)),k.fromBufferAttribute(t,a),i=Math.max(i,r.distanceToSquared(k));this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}}class O extends U{constructor(){super(),this.isLineGeometry=!0,this.type="LineGeometry"}setPositions(e){let t=e.length-3,r=new Float32Array(2*t);for(let i=0;i<t;i+=3)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5];return super.setPositions(r),this}setColors(e){let t=e.length-3,r=new Float32Array(2*t);for(let i=0;i<t;i+=3)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5];return super.setColors(r),this}setFromPoints(e){let t=e.length-1,r=new Float32Array(6*t);for(let i=0;i<t;i++)r[6*i]=e[i].x,r[6*i+1]=e[i].y,r[6*i+2]=e[i].z||0,r[6*i+3]=e[i+1].x,r[6*i+4]=e[i+1].y,r[6*i+5]=e[i+1].z||0;return super.setPositions(r),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}}var B=m;let z=new B.Vector4,V=new B.Vector3,N=new B.Vector3,G=new B.Vector4,H=new B.Vector4,W=new B.Vector4,K=new B.Vector3,Y=new B.Matrix4,Q=new B.Line3,q=new B.Vector3,$=new B.Box3,X=new B.Sphere,Z=new B.Vector4;function J(e,t,i){return Z.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),Z.multiplyScalar(1/Z.w),Z.x=r/i.width,Z.y=r/i.height,Z.applyMatrix4(e.projectionMatrixInverse),Z.multiplyScalar(1/Z.w),Math.abs(Math.max(Z.x,Z.y))}class ee extends B.Mesh{constructor(e=new U,t=new L({color:0xffffff*Math.random()})){super(e,t),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,r=e.attributes.instanceEnd,i=new Float32Array(2*t.count);for(let e=0,a=0,n=t.count;e<n;e++,a+=2)V.fromBufferAttribute(t,e),N.fromBufferAttribute(r,e),i[a]=0===a?0:i[a-1],i[a+1]=i[a]+V.distanceTo(N);let a=new B.InstancedInterleavedBuffer(i,2,1);return e.setAttribute("instanceDistanceStart",new B.InterleavedBufferAttribute(a,1,0)),e.setAttribute("instanceDistanceEnd",new B.InterleavedBufferAttribute(a,1,1)),this}raycast(e,i){let a,n,o=this.material.worldUnits,s=e.camera;null!==s||o||console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.');let l=void 0!==e.params.Line2&&e.params.Line2.threshold||0;t=e.ray;let u=this.matrixWorld,c=this.geometry,d=this.material;if(r=d.linewidth+l,null===c.boundingSphere&&c.computeBoundingSphere(),X.copy(c.boundingSphere).applyMatrix4(u),o)a=.5*r;else{let e=Math.max(s.near,X.distanceToPoint(t.origin));a=J(s,e,d.resolution)}if(X.radius+=a,!1!==t.intersectsSphere(X)){if(null===c.boundingBox&&c.computeBoundingBox(),$.copy(c.boundingBox).applyMatrix4(u),o)n=.5*r;else{let e=Math.max(s.near,$.distanceToPoint(t.origin));n=J(s,e,d.resolution)}$.expandByScalar(n),!1!==t.intersectsBox($)&&(o?function(e,i){let a=e.matrixWorld,n=e.geometry,o=n.attributes.instanceStart,s=n.attributes.instanceEnd,l=Math.min(n.instanceCount,o.count);for(let n=0;n<l;n++){Q.start.fromBufferAttribute(o,n),Q.end.fromBufferAttribute(s,n),Q.applyMatrix4(a);let l=new B.Vector3,u=new B.Vector3;t.distanceSqToSegment(Q.start,Q.end,u,l),u.distanceTo(l)<.5*r&&i.push({point:u,pointOnLine:l,distance:t.origin.distanceTo(u),object:e,face:null,faceIndex:n,uv:null,uv1:null})}}(this,i):function(e,i,a){let n=i.projectionMatrix,o=e.material.resolution,s=e.matrixWorld,l=e.geometry,u=l.attributes.instanceStart,c=l.attributes.instanceEnd,d=Math.min(l.instanceCount,u.count),h=-i.near;t.at(1,W),W.w=1,W.applyMatrix4(i.matrixWorldInverse),W.applyMatrix4(n),W.multiplyScalar(1/W.w),W.x*=o.x/2,W.y*=o.y/2,W.z=0,K.copy(W),Y.multiplyMatrices(i.matrixWorldInverse,s);for(let i=0;i<d;i++){if(G.fromBufferAttribute(u,i),H.fromBufferAttribute(c,i),G.w=1,H.w=1,G.applyMatrix4(Y),H.applyMatrix4(Y),G.z>h&&H.z>h)continue;if(G.z>h){let e=G.z-H.z,t=(G.z-h)/e;G.lerp(H,t)}else if(H.z>h){let e=H.z-G.z,t=(H.z-h)/e;H.lerp(G,t)}G.applyMatrix4(n),H.applyMatrix4(n),G.multiplyScalar(1/G.w),H.multiplyScalar(1/H.w),G.x*=o.x/2,G.y*=o.y/2,H.x*=o.x/2,H.y*=o.y/2,Q.start.copy(G),Q.start.z=0,Q.end.copy(H),Q.end.z=0;let l=Q.closestPointToPointParameter(K,!0);Q.at(l,q);let d=B.MathUtils.lerp(G.z,H.z,l),f=d>=-1&&d<=1,p=K.distanceTo(q)<.5*r;if(f&&p){Q.start.fromBufferAttribute(u,i),Q.end.fromBufferAttribute(c,i),Q.start.applyMatrix4(s),Q.end.applyMatrix4(s);let r=new B.Vector3,n=new B.Vector3;t.distanceSqToSegment(Q.start,Q.end,n,r),a.push({point:n,pointOnLine:r,distance:t.origin.distanceTo(n),object:e,face:null,faceIndex:i,uv:null,uv1:null})}}}(this,s,i))}}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(z),this.material.uniforms.resolution.value.set(z.z,z.w))}}class et extends ee{constructor(e=new O,t=new L({color:0xffffff*Math.random()})){super(e,t),this.isLine2=!0,this.type="Line2"}}function er({color:e,width:t,opacity:r,dashed:i=!1,dashSize:n=1,gapSize:o=1}){let s=(0,a.useMemo)(()=>new L({transparent:!0,depthWrite:!1}),[]);return(0,a.useEffect)(()=>{s.color.set(e),s.linewidth=t,s.opacity=r,s.dashed=i,s.dashSize=n,s.gapSize=o,s.needsUpdate=!0},[s,e,t,r,i,n,o]),(0,a.useEffect)(()=>()=>s.dispose(),[s]),s}function ei({strokes:e,...t}){let r=er(t),n=(0,a.useMemo)(()=>{let t=[];for(let r of e)for(let e=0;e+1<r.length;e++)t.push(...r[e].toArray(),...r[e+1].toArray());let i=new ee(new U().setPositions(new Float32Array(t)),r);return i.raycast=()=>{},i},[e,r]);return(0,a.useEffect)(()=>()=>n.geometry.dispose(),[n]),(0,i.jsx)("primitive",{object:n})}function ea({path:e,project:t=x.toScene,...r}){let n=er(r),s=(0,a.useMemo)(()=>{let e=new et(new O,n);return e.frustumCulled=!1,e.raycast=()=>{},e},[n]),l=(0,a.useRef)(null);return(0,o.useFrame)(()=>{let i=(0,g.getScaleBlend)();if(e.length<2||l.current?.path===e&&l.current.blend===i)return;l.current={path:e,blend:i};let a=new m.Vector3,n=new Float32Array(3*e.length);e.forEach((e,r)=>t(e,a,r).toArray(n,3*r)),s.geometry.dispose(),s.geometry=new O().setPositions(n),r.dashed&&s.computeLineDistances()}),(0,a.useEffect)(()=>()=>s.geometry.dispose(),[s]),e.length<2?null:(0,i.jsx)("primitive",{object:s})}var en=e.i(51359),eo=e.i(49253);let es=1/60,el=new m.Quaternion,eu=new m.Vector3;function ec({satellite:e,isSelected:t,onClick:r,onHover:n}){let s=(0,a.useRef)(null),l=(0,a.useRef)(null),u=(0,a.useRef)({value:1}),[f,p]=(0,a.useState)(!1),{cameraMode:A}=(0,h.useView)(),j=C.categoryColors[e.category],D=(0,a.useMemo)(()=>(0,P.getSpacecraftModel)(e),[e.id]),L=(0,eo.useSpacecraft)(D.file,{lite:D.isOnGlobe,detailed:t},u.current),F=t&&("earth"===A||"cupola"===A),I="SPACE_STATION"===e.category?1.5:f?1.2:1;(0,o.useFrame)(({camera:r})=>{if(!s.current||!l.current)return;let i=(0,d.getFrameDate)(),a=(0,c.getStateVector)(e,i);if(s.current.visible=null!==a&&!F,!a)return;(0,x.toScene)(a.r,s.current.position),function(e,t,r,i,a){switch(e){case"earth-pointing":return E(t,a);case"star-pointing":return T.crossVectors(y,r).normalize(),M.crossVectors(T,y).normalize(),b.copy(y),_(a);case"sun-shielded":return M.copy(r).negate(),b.set(0,1,0).cross(M),_(a);case"sun-pointing":return M.copy(r),b.set(0,1,0).cross(M),_(a);case"spinning":{let e=w(i,20);return M.copy(S),b.set(1,0,0).applyAxisAngle(M,e),_(a)}case"tumbling":return a.setFromAxisAngle(M.set(.36,.8,.48),w(i,240))}}(D.attitude,a,x.frameState.sunDirection,i,l.current.quaternion);let n=Math.max(es,Math.min(1,r.position.distanceTo(s.current.position)/2)*m.MathUtils.lerp(1,.4,(0,g.getScaleBlend)()));s.current.scale.setScalar(n*I),u.current.value=(0,v.sunlitFraction)(a.r,x.frameState.sun),L&&(!function(e){for(let t of e){let e=t.userData.sunHinge;t.parent.getWorldQuaternion(el).invert(),eu.copy(x.frameState.sunDirection).applyQuaternion(el),t.rotation[e]="z"===e?Math.atan2(-eu.x,eu.y):Math.atan2(eu.z,eu.y)}}(L.hinges),t&&!(0,h.isOverview)(A)&&(0,R.castSunShadowOn)(s.current.position,D.span*n*I))}),(0,a.useEffect)(()=>()=>{document.body.style.cursor="auto"},[]);let k=t&&!F||"sky"===A;return(0,i.jsxs)("group",{ref:s,visible:!1,children:[(0,i.jsxs)("group",{ref:l,onClick:e=>{e.stopPropagation(),e.delta<=6&&r()},onPointerOver:t=>{t.stopPropagation(),p(!0),document.body.style.cursor="pointer",n(e,t.nativeEvent.clientX,t.nativeEvent.clientY)},onPointerOut:()=>{p(!1),document.body.style.cursor="auto",n(null,0,0)},children:[L&&(0,i.jsx)("primitive",{object:L.root,scale:D.span/L.metres,dispose:null}),(0,i.jsx)(ef,{})]}),(0,h.isOverview)(A)&&(0,i.jsx)(eh,{color:j,isBright:f||t}),t&&(0,h.isOverview)(A)&&(0,i.jsxs)("mesh",{rotation:[Math.PI/2,0,0],raycast:()=>null,children:[(0,i.jsx)("ringGeometry",{args:[.1,.12,32]}),(0,i.jsx)("meshBasicMaterial",{color:j,transparent:!0,opacity:.9,side:m.DoubleSide})]}),k&&(0,i.jsx)(en.SceneLabel,{position:[0,.17,0],children:(0,i.jsx)("div",{className:"bg-[rgba(0,0,0,0.8)] border border-[rgba(0,255,65,0.5)] px-2 py-1 rounded text-xs whitespace-nowrap",children:(0,i.jsx)("span",{className:"text-[#00FF41] font-mono",children:e.name})})})]})}let ed=null;function eh({color:e,isBright:t}){return(0,i.jsx)("sprite",{scale:.34,raycast:()=>null,children:(0,i.jsx)("spriteMaterial",{map:function(){if(ed)return ed;let e=document.createElement("canvas");e.width=e.height=64;let t=e.getContext("2d"),r=t.createRadialGradient(32,32,0,32,32,32);return r.addColorStop(0,"rgba(255,255,255,1)"),r.addColorStop(.4,"rgba(255,255,255,0.25)"),r.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=r,t.fillRect(0,0,64,64),ed=new m.CanvasTexture(e)}(),color:e,opacity:t?.6:.32,blending:m.AdditiveBlending,depthWrite:!1,transparent:!0})})}function ef(){return(0,i.jsxs)("mesh",{children:[(0,i.jsx)("sphereGeometry",{args:[.1,8,8]}),(0,i.jsx)("meshBasicMaterial",{transparent:!0,opacity:0,depthWrite:!1,colorWrite:!1})]})}function ep({satellite:e}){let{cameraMode:t}=(0,h.useView)(),[r,n]=(0,a.useState)(d.getSimDate);(0,o.useFrame)(()=>{let e=(0,d.getFrameDate)();Math.abs(e.getTime()-r.getTime())>12e5&&n(e)});let s=(0,a.useMemo)(()=>(e.special?"GEOSTATIONARY"===e.special:e.noradId>0)?(0,c.getOrbitPath)(e,r,720):[],[e.noradId,e.special,r]);if("cupola"===t)return null;let l=!(0,h.isOverview)(t);return(0,i.jsx)(ea,{path:s,color:C.categoryColors[e.category],width:l?1.2:2,opacity:l?.35:.6})}function em({satellites:e,selectedSatellite:t,onSatelliteClick:r,onSatelliteHover:a,filters:n}){let o=t?[t]:e.filter(e=>n[e.category]);return(0,i.jsxs)(i.Fragment,{children:[t&&(0,i.jsx)(ep,{satellite:t}),o.filter(e=>"MOON"!==e.special).map(e=>(0,i.jsx)(ec,{satellite:e,isSelected:t?.id===e.id,onClick:()=>r(e),onHover:a},e.id))]})}let ev=new m.Vector3(0,1,0),eg=.62*es,ex=new m.Vector3;function ey({trajectory:e,elapsed:t,isSelected:r,onClick:n,status:s}){let u=(0,a.useRef)(null),c=(0,a.useRef)(null),d=(0,a.useRef)({value:1}),[f,p]=(0,a.useState)(!1),{cameraMode:y}=(0,h.useView)(),S=(0,eo.useSpacecraft)("orion",{lite:!1,detailed:!0},d.current);return(0,o.useFrame)(({camera:i})=>{if(!u.current||!c.current)return;let{r:a}=(0,l.orionStateAt)(e,t.current);u.current.position.set(...(0,l.orionScenePosition)(a,(0,v.moonPosition)((0,l.dateAtHour)(t.current))));let n=Math.max(es,Math.min(1,i.position.distanceTo(u.current.position)/2)*m.MathUtils.lerp(1,.4,(0,g.getScaleBlend)()))*(f?1.15:1);u.current.scale.setScalar(n),r&&!(0,h.isOverview)(y)&&(0,R.castSunShadowOn)(u.current.position,.62*n),d.current.value=(0,v.sunlitFraction)(a,x.frameState.sun),c.current.quaternion.setFromUnitVectors(ev,ex.copy(x.frameState.sunDirection).negate())}),(0,a.useEffect)(()=>()=>{document.body.style.cursor="auto"},[]),(0,i.jsxs)("group",{ref:u,children:[(0,i.jsxs)("group",{ref:c,visible:"earth"!==y,onClick:e=>{e.stopPropagation(),e.delta<=6&&n?.()},onPointerOver:e=>{e.stopPropagation(),p(!0),document.body.style.cursor="pointer"},onPointerOut:()=>{p(!1),document.body.style.cursor="auto"},children:[S&&(0,i.jsx)("primitive",{object:S.root,scale:.62/S.metres,dispose:null}),(0,h.isOverview)(y)&&(0,i.jsxs)("mesh",{children:[(0,i.jsx)("sphereGeometry",{args:[.2,16,16]}),(0,i.jsx)("meshBasicMaterial",{color:l.ARTEMIS_COLOR,transparent:!0,depthWrite:!1,opacity:r?.15:.06})]})]}),r&&(0,h.isOverview)(y)&&(0,i.jsxs)("mesh",{rotation:[Math.PI/2,0,0],raycast:()=>null,children:[(0,i.jsx)("ringGeometry",{args:[.22,.25,32]}),(0,i.jsx)("meshBasicMaterial",{color:l.ARTEMIS_COLOR,transparent:!0,opacity:.6,side:m.DoubleSide})]}),r&&"earth"!==y&&!("COMPLETE"===s&&(0,h.isOverview)(y))&&(0,i.jsx)(eS,{elapsed:t,status:s})]})}function eS({elapsed:e,status:t}){let[r,n]=(0,a.useState)(e.current);(0,a.useEffect)(()=>{let t=setInterval(()=>n(e.current),200);return()=>clearInterval(t)},[e]);let o=(0,l.getCurrentPhase)(r);return(0,i.jsx)(en.SceneLabel,{position:[0,.45,0],children:(0,i.jsxs)("div",{className:"bg-[rgba(0,0,0,0.9)] border border-[rgba(68,138,255,0.5)] px-2.5 py-2 rounded text-[10px] whitespace-nowrap font-mono",children:[(0,i.jsxs)("div",{className:"flex items-center gap-1.5 mb-1",children:[(0,i.jsx)("span",{className:"text-[#448AFF] font-bold",children:"ORION MPCV"}),(0,i.jsx)("span",{className:`w-1.5 h-1.5 rounded-full bg-[#448AFF] ${"REPLAY"===t?"animate-pulse":""}`}),(0,i.jsx)("span",{className:"text-[#448AFF]",children:t})]}),(0,i.jsx)("div",{className:"text-muted-foreground",children:o.name}),(0,i.jsxs)("div",{className:"flex items-center gap-3 mt-0.5",children:[(0,i.jsxs)("span",{className:"text-foreground",children:[(0,l.getVelocity)(r).toFixed(1)," km/s"]}),(0,i.jsx)("span",{className:"text-[#448AFF]",children:(0,l.formatMET)(r)})]})]})})}function ew({point:e,label:t,sublabel:r,color:n}){let s=(0,a.useRef)(null);return(0,o.useFrame)(()=>{s.current?.position.set(...(0,l.orionScenePosition)(e.r,e.moon))}),(0,i.jsxs)("group",{ref:s,children:[(0,i.jsxs)("mesh",{raycast:()=>null,children:[(0,i.jsx)("octahedronGeometry",{args:[.06,0]}),(0,i.jsx)("meshBasicMaterial",{color:n,transparent:!0,opacity:.7})]}),(0,i.jsx)(en.SceneLabel,{position:[0,.22,0],children:(0,i.jsxs)("div",{className:"text-center whitespace-nowrap font-mono pointer-events-none",children:[(0,i.jsx)("div",{className:"text-[10px] font-bold",style:{color:n},children:t}),(0,i.jsx)("div",{className:"text-[10px] text-muted-foreground",children:r})]})})]})}function eb({trajectory:e,elapsed:t}){let[r,n]=(0,a.useState)(()=>(0,l.trajectoryIndex)(e,t.current));(0,o.useFrame)(()=>{let i=(0,l.trajectoryIndex)(e,t.current);Math.abs(i-r)>=4&&n(i)});let s=(0,a.useCallback)((t,r)=>{let i=e.slice(t,r);return{path:i.map(e=>e.r),project:(e,t,r)=>t.set(...(0,l.orionScenePosition)(e,i[r].moon))}},[e]),u=(0,a.useMemo)(()=>s(0,r+1),[s,r]),c=(0,a.useMemo)(()=>s(r,e.length),[s,r,e]);return(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(ea,{...u,color:l.ARTEMIS_COLOR,width:2.5,opacity:.9}),(0,i.jsx)(ea,{...c,color:l.ARTEMIS_COLOR,width:2,opacity:.35,dashed:!0,dashSize:.4,gapSize:.3})]})}function eM({onElapsedUpdate:e,onOrionClick:t,isOrionSelected:r,isPlayback:n}){let[s,u]=(0,a.useState)(null),c=(0,a.useRef)(l.MISSION_DURATION_HOURS),f=(0,a.useRef)(0);(0,a.useEffect)(()=>{let e=!1;return(0,l.loadTrajectory)().then(t=>{e||u(t)}),()=>{e=!0}},[]),(0,a.useEffect)(()=>{if(c.current=n?0:(0,l.clampHour)((0,l.hourAtDate)(new Date)),e(c.current),n)return(0,d.setSimTimeOverride)((0,l.dateAtHour)(0)),()=>(0,d.setSimTimeOverride)(null)},[n,e]),(0,o.useFrame)((t,r)=>{if(!n||!s)return;c.current=(0,l.clampHour)(c.current+Math.min(r,.25)*l.SIM_HOURS_PER_SECOND),(0,d.setSimTimeOverride)((0,l.dateAtHour)(c.current));let i=performance.now();(i-f.current>=250||c.current===l.MISSION_DURATION_HOURS)&&(f.current=i,e(c.current))},-200);let{trueScale:p}=(0,h.useView)(),m=(0,a.useMemo)(()=>s?.reduce((e,t)=>Math.hypot(...t.r)>Math.hypot(...e.r)?t:e),[s]);return s&&m?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(eb,{trajectory:s,elapsed:c}),(0,i.jsx)(ey,{trajectory:s,elapsed:c,isSelected:r,onClick:t,status:n?"REPLAY":"COMPLETE"}),!p&&(0,i.jsx)(ew,{point:s[0],label:"DEPART",sublabel:"KSC LC-39B",color:"#00FF41"}),(0,i.jsx)(ew,{point:m,label:"LUNAR FLYBY",sublabel:`${l.PERILUNE_KM.toLocaleString("en-US")} km`,color:"#FFFFFF"}),(0,i.jsx)(ew,{point:s[s.length-1],label:"SPLASHDOWN",sublabel:"Pacific Ocean",color:"#00D4FF"})]}):null}var eT=e.i(51887);let eA={high:14,low:12},e_=55*Math.PI/180,eE=`
  uniform float uThickness;
  attribute float layer; // 0 = lowest shell, 1 = highest
  varying float vLayer;
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vWorldNormal;
  void main() {
    vLayer = layer;
    vUv = uv;
    vLocal = position;
    vWorldNormal = normalize(mat3(modelMatrix) * position);
    float altitudeKm = mix(95.0, 270.0, layer);
    float radius = 2.0 + altitudeKm * ${g.UNITS_PER_KM.toPrecision(8)} * uThickness;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * radius, 1.0);
  }
`,eC=`
  uniform sampler2D uProbability;
  uniform vec3 uSunDirection;
  uniform float uTime;
  uniform float uLayerCount;
  uniform float uGain;
  varying float vLayer;
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vWorldNormal;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }

  void main() {
    float probability = texture2D(uProbability, vUv).r;
    float night = 1.0 - smoothstep(-0.12, 0.08, dot(vWorldNormal, uSunDirection));
    float strength = probability * night;
    if (strength < 0.01) discard;

    // Folded sheets: thin ridges of a slowly drifting, warped noise field
    vec3 warp = vLocal * 9.0 + vec3(0.0, uTime * 0.02, 0.0);
    vec3 p = vLocal * 16.0 + 1.6 * vec3(noise(warp), noise(warp + 7.0), noise(warp + 13.0));
    float ridge = 1.0 - abs(2.0 * noise(p + uTime * 0.03) - 1.0);
    float rays = 0.6 + 0.4 * noise(vLocal * 130.0 + uTime * 0.15);
    float curtains = pow(ridge, 7.0) * rays * 1.5 + 0.12;

    vec3 green = vec3(0.10, 1.0, 0.42) * exp(-vLayer * 4.0);
    vec3 red = vec3(0.85, 0.12, 0.32) * 0.28 * smoothstep(0.25, 0.8, vLayer) * (1.0 - vLayer);
    float fadeIn = smoothstep(0.0, 0.08, vLayer + 0.04);
    gl_FragColor = vec4((green + red) * strength * curtains * fadeIn * uGain / uLayerCount, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;function eP(e){let t=new Uint8Array(65160);for(let{lon:r,lat:i,prob:a}of e)t[(Math.round(i)+90)*360+(Math.round(r)+180)%360]=Math.min(255,a/60*255);let r=new m.DataTexture(t,360,181,m.RedFormat);return r.wrapS=m.RepeatWrapping,r.magFilter=m.LinearFilter,r.minFilter=m.LinearFilter,r.needsUpdate=!0,r}function eR(e,t){let r="north"===e?0:Math.PI-e_,i=new m.SphereGeometry(1,180,40,0,2*Math.PI,r,e_),{position:a,uv:n}=i.attributes;for(let e=0;e<n.count;e++)n.setY(e,.5+Math.asin(m.MathUtils.clamp(a.getY(e),-1,1))/Math.PI);let o=new m.InstancedBufferGeometry;o.index=i.index,o.setAttribute("position",a),o.setAttribute("uv",n);let s=Float32Array.from({length:t},(e,r)=>r/(t-1));return o.setAttribute("layer",new m.InstancedBufferAttribute(s,1)),o.instanceCount=t,o}function ej(){let{quality:e}=(0,h.useView)(),t=eA[e],r=(0,a.useMemo)(()=>new m.ShaderMaterial({vertexShader:eE,fragmentShader:eC,uniforms:{uProbability:{value:eP([])},uSunDirection:{value:x.frameState.sunDirection},uThickness:{value:1},uTime:{value:0},uLayerCount:{value:t},uGain:{value:11}},transparent:!0,depthWrite:!1,blending:m.AdditiveBlending,side:m.DoubleSide}),[t]),n=(0,a.useMemo)(()=>[eR("north",t),eR("south",t)],[t]);return(0,a.useEffect)(()=>{let e=!1,t=()=>(0,eT.fetchAuroraOval)().then(t=>{!e&&t&&(r.uniforms.uProbability.value.dispose(),r.uniforms.uProbability.value=eP(t.points))});t();let i=setInterval(t,6e5);return()=>{e=!0,clearInterval(i),r.uniforms.uProbability.value.dispose(),r.dispose(),n.forEach(e=>e.dispose())}},[r,n]),(0,o.useFrame)(e=>{let t=e.camera.position.length()-g.EARTH_RADIUS;r.uniforms.uGain.value=m.MathUtils.lerp(5,11,m.MathUtils.smoothstep(t,.3,3)),r.uniforms.uTime.value=e.clock.elapsedTime,r.uniforms.uThickness.value=x.frameState.atmosphereThickness}),(0,i.jsx)(i.Fragment,{children:n.map((e,t)=>(0,i.jsx)("mesh",{geometry:e,material:r,renderOrder:2,frustumCulled:!1,raycast:()=>null},t))})}var eD=e.i(23693);let eL=m.MathUtils.degToRad,eF=eL(89.5),eI=["earth","cupola","sky"],ek=eL(50),eU=1.5*g.EARTH_RADIUS,eO=()=>Math.atan2(x.frameState.sunDirection.z,x.frameState.sunDirection.x),eB=eL(48),ez=eL(98);function eV(e,t){let r=[-eF,eF];if("globe"===e){let e=(0,g.getScaleBlend)();return{distance:[m.MathUtils.lerp(2.6,2.1,e),m.MathUtils.lerp(40,700,e)],fov:[45,45],pitch:r}}return"mission"===e?{distance:[.15,3],fov:[45,45],pitch:r}:eI.includes(e)?{distance:[0,0],fov:[.5,85],pitch:r}:t?.kind==="moon"?{distance:[1.35*g.MOON_RADIUS,60],fov:[45,45],pitch:r}:{distance:[Math.min(.005,(t?.size??0)*.7),1.5],fov:[30,70],pitch:r}}let eN=()=>({position:new m.Vector3,rotation:new m.Quaternion,subject:new m.Vector3,fov:45}),eG=e=>({position:e.position.clone(),rotation:e.rotation.clone(),subject:e.subject.clone(),fov:e.fov}),eH=new m.Vector3(0,1,0),eW=new m.Vector3,eK=new m.Quaternion,eY=new m.Vector3,eQ=new m.Vector3,eq=new m.Vector3,e$=new m.Vector3,eX=new m.Matrix4,eZ=new m.Vector3,eJ=new m.Quaternion;function e0(e,t){e$.crossVectors(t,e).normalize(),eq.crossVectors(e,e$).normalize(),eK.setFromRotationMatrix(eX.makeBasis(eq,e,e$))}let e1=eL(5),e2=1,e3=null;function e5(e,t){if("globe"===e)return eW.set(0,0,0),eK.identity(),!0;if("mission"===e){let e=e3??=(0,l.getTrajectory)()?.reduce((e,{r:t})=>Math.hypot(...t)>Math.hypot(...e)?t:e,[0,0,0])??null;return!!e&&((0,x.toScene)(e,eW).multiplyScalar(.46),eK.identity(),!0)}if("sky"===e){let e=(0,eD.getObserver)();if(!e)return!1;let[t,r,i]=(0,c.observerEci)(e.lat,e.lon,(0,d.getFrameDate)(),1);return eQ.set(t,i,-r),eW.copy(eQ).multiplyScalar(g.EARTH_RADIUS+4e-4),e0(eQ,eH),!0}let r=t?.getState((0,d.getFrameDate)());return!!t&&!!r&&((0,x.toScene)(r.r,eW),"earth"===e&&"moon"===t.kind?(eY.copy(eW).normalize().negate(),eQ.copy(eY).multiplyScalar(Math.sin(e1)),e$.crossVectors(eH,eY).normalize(),eQ.addScaledVector(eq.crossVectors(eY,e$),Math.cos(e1)).normalize(),eW.addScaledVector(eQ,1.02*g.MOON_RADIUS),e0(eQ,eY)):"orbit"===e&&"satellite"!==t.kind?eK.identity():E(r,eK),!0)}function e4(e,t,r){let i=Math.cos(t.pitch);eY.set(i*Math.cos(t.yaw),Math.sin(t.pitch),i*Math.sin(t.yaw)).applyQuaternion(eK),eQ.copy(eH).applyQuaternion(eK),r.rotation.setFromRotationMatrix(eX.lookAt(eZ,eY,eQ)),r.position.copy(eW);let a="mission"===e?eW.length()/.46*Math.max(1,1.3/e2):1;eI.includes(e)||r.position.addScaledVector(eY,-t.distance*a),"ride"===e&&r.position.addScaledVector(eQ,.12*t.distance);let n=g.EARTH_RADIUS+4e-4;r.position.length()<n&&r.position.setLength(n),r.subject.copy(r.position).addScaledVector(eY,eI.includes(e)?.3:t.distance*a),r.fov=t.fov}let e8=e=>e*e*e*(e*(6*e-15)+10),e6=new m.Vector3,e9=new m.Vector3,e7=new m.Quaternion,te=eL(6);function tt({focus:e}){let{camera:t,gl:r}=(0,s.useThree)(),i=(0,a.useRef)(new Map),n=(0,a.useRef)(null),u=(0,a.useRef)(null),c=(0,a.useRef)(eN()),d=(0,a.useRef)(e);return d.current=e,(0,a.useEffect)(()=>{let e=r.domElement,t=new Map;e.style.touchAction="none";let a=()=>n.current?i.current.get(n.current.key)?.goal:void 0,o=(t,r)=>{let i=a();if(!i||!n.current)return;let{mode:o}=n.current;if(eI.includes(o)){let a=eL(i.fov)/e.clientHeight;i.yaw-=t*a,i.pitch+=r*a}else{let a=2*Math.PI/e.clientHeight;i.yaw+=t*a,i.pitch-=r*a}let[s,l]=eV(o,n.current.focus).pitch;i.pitch=m.MathUtils.clamp(i.pitch,s,l)},s=e=>{let t,r=a();if(!r||!n.current)return;let i=eV(n.current.mode,n.current.focus);(t=n.current.mode,eI.includes(t))?r.fov=m.MathUtils.clamp(r.fov*e,...i.fov):r.distance=m.MathUtils.clamp(r.distance*e,...i.distance)},l=()=>{let[e,r]=[...t.values()];return Math.hypot(e.x-r.x,e.y-r.y)},u=r=>{t.set(r.pointerId,{x:r.clientX,y:r.clientY}),e.setPointerCapture(r.pointerId)},c=e=>{let r=t.get(e.pointerId);if(!r)return;let i=2===t.size?l():0;t.set(e.pointerId,{x:e.clientX,y:e.clientY}),1===t.size?o(e.clientX-r.x,e.clientY-r.y):2===t.size&&s(i/Math.max(1,l()))},d=e=>{t.delete(e.pointerId)},h=e=>{e.preventDefault();let t=e.deltaMode===WheelEvent.DOM_DELTA_LINE?33*e.deltaY:e.deltaY;s(Math.exp(m.MathUtils.clamp(t,-250,250)*(e.ctrlKey?.01:.0012)))},f=t=>{if(t.target!==document.body||t.metaKey||t.ctrlKey||t.altKey)return;let r=te/(2*Math.PI)*e.clientHeight,i={ArrowLeft:()=>o(r,0),ArrowRight:()=>o(-r,0),ArrowUp:()=>o(0,r),ArrowDown:()=>o(0,-r),"+":()=>s(.85),"=":()=>s(.85),"-":()=>s(1/.85)}[t.key];i&&(t.preventDefault(),i())};return e.addEventListener("pointerdown",u),e.addEventListener("pointermove",c),e.addEventListener("pointerup",d),e.addEventListener("pointercancel",d),e.addEventListener("wheel",h,{passive:!1}),window.addEventListener("keydown",f),()=>{e.removeEventListener("pointerdown",u),e.removeEventListener("pointermove",c),e.removeEventListener("pointerup",d),e.removeEventListener("pointercancel",d),e.removeEventListener("wheel",h),window.removeEventListener("keydown",f)}},[r]),(0,o.useFrame)(({size:e},r)=>{e2=e.width/e.height;let a=(0,h.getView)(),o=a.cameraMode;e5(o,d.current)||e5(o="globe",null);let s=(0,h.isOverview)(o)||"sky"===o?null:d.current,f=`${o}:${s?.id??""}`;n.current?.key!==f&&function(e,t,r,a){let o=null===n.current,s=eG(c.current),d=function(e,t,r){switch(e){case"globe":return{yaw:eO()+ek+Math.PI,pitch:eL(-16.7),distance:10.44,fov:45};case"mission":return{yaw:Math.atan2(eW.z,eW.x)+function(){let[e,,t]=(0,v.eciToSceneAxes)((0,v.sunPosition)(l.MISSION_START));return eW.z*e-eW.x*t>0?1:-1}()*(Math.PI/2),pitch:eL(-32),distance:1.45,fov:45};case"orbit":let i;if(t?.kind==="moon")return{yaw:eO()+Math.PI+.7,pitch:eL(-8),distance:2.4,fov:45};return{yaw:(eY.copy(x.frameState.sunDirection).applyQuaternion(eJ.clone().copy(eK).invert()),Math.atan2(eY.z,eY.x)+Math.PI+(t?.kind==="deep-space"&&"orion"!==t.id?ez:eB)),pitch:eL(t?.kind==="deep-space"?-14:-20),distance:(i=t?.size??0)*(i>.012?1.05:1.75),fov:45};case"ride":return{yaw:0,pitch:eL(-11),distance:Math.min(.011,(t?.size??0)*2.2),fov:60};case"earth":if(t?.kind==="moon")return{yaw:0,pitch:eL(-3),distance:0,fov:26};if(r<eU)return{yaw:0,pitch:-Math.acos(g.EARTH_RADIUS/r)-eL(12),distance:0,fov:60};return{yaw:0,pitch:-eF,distance:0,fov:m.MathUtils.clamp(m.MathUtils.radToDeg(3*Math.asin(g.EARTH_RADIUS/r)),1,60)};case"cupola":return{yaw:0,pitch:eL(-48),distance:0,fov:72};case"sky":return{yaw:((0,eD.getObserver)()?.lat??0)>=0?Math.PI:0,pitch:eL(24),distance:0,fov:65}}}(t,r,eW.length());if("globe"!==t||o||(d.yaw=Math.atan2(-s.position.z,-s.position.x),d.distance=i.current.get(e)?.goal.distance??10.44),i.current.set(e,{goal:{...d},current:{...d}}),n.current={key:e,mode:t,focus:r},a)u.current=null;else if(o){let e=eN();e4("globe",{...d,yaw:d.yaw+1.1,pitch:eL(-34),distance:27},e),u.current={from:e,elapsed:0,duration:3.6}}else u.current={from:s,elapsed:0,duration:2.4}}(f,o,s,a.reducedMotion);let{goal:p,current:y}=i.current.get(f),S=eV(o,s);p.distance=m.MathUtils.clamp(p.distance,...S.distance);let w=1-Math.exp(-(6*r));if(y.yaw+=(p.yaw-y.yaw)*w,y.pitch+=(p.pitch-y.pitch)*w,y.fov+=(p.fov-y.fov)*w,y.distance*=Math.pow(p.distance/Math.max(y.distance,1e-6),w)||0,e4(o,y,c.current),u.current){u.current.elapsed+=Math.min(r,.05);let e=u.current.elapsed/u.current.duration;if(e>=1)u.current=null;else{var b,M,T;let t,r,i;b=u.current.from,M=eG(c.current),T=c.current,t=b.position.length(),r=M.position.length(),e6.copy(b.position).divideScalar(t),e9.copy(M.position).divideScalar(r),i=e8(Math.min(1,r<t?1.35*e:Math.max(0,1.35*e-.35))),e7.setFromUnitVectors(e6,e9),T.position.copy(e6).applyQuaternion(eJ.clone().slerp(e7,i)).multiplyScalar(Math.exp(m.MathUtils.lerp(Math.log(t),Math.log(r),e8(e)))),T.subject.lerpVectors(b.subject,M.subject,e8(e)),eQ.copy(eH).applyQuaternion(b.rotation).lerp(e$.copy(eH).applyQuaternion(M.rotation),e8(e)),T.rotation.setFromRotationMatrix(eX.lookAt(T.position,T.subject,eQ)),T.fov=m.MathUtils.lerp(b.fov,M.fov,e8(e))}}!function(e,r){t.position.copy(c.current.position),t.quaternion.copy(c.current.rotation),t.fov=c.current.fov;let i=t.position.length()-g.EARTH_RADIUS,a=eI.includes(e)?1/0:t.position.distanceTo(eW),n="earth"===e&&r?.kind==="moon"?.02:.1;t.near=m.MathUtils.clamp(Math.min(.25*i,.08*a),8e-5,n),t.updateProjectionMatrix(),t.updateMatrixWorld()}(o,s)},-50),null}var tr=e.i(98531),ti=e.i(50809);let ta=Object.keys(C.categoryColors),tn=`
  uniform sampler2D uPositionA;
  uniform sampler2D uVelocityA;
  uniform sampler2D uPositionB;
  uniform sampler2D uVelocityB;
  uniform float uPhase;       // 0 at keyframe A, 1 at keyframe B
  uniform float uSpanSeconds;
  uniform float uScaleBlend;
  ${g.SCALE_GLSL}

  /** Inertial km; w = 0 if there is no valid position. */
  vec4 satelliteKm(float index) {
    int i = int(index);
    ivec2 cell = ivec2(i % 128, i / 128);
    vec4 a = texelFetch(uPositionA, cell, 0);
    vec4 b = texelFetch(uPositionB, cell, 0);
    vec3 va = texelFetch(uVelocityA, cell, 0).xyz * uSpanSeconds;
    vec3 vb = texelFetch(uVelocityB, cell, 0).xyz * uSpanSeconds;
    float t = uPhase, t2 = t * t, t3 = t2 * t;
    return vec4(
      (2.0 * t3 - 3.0 * t2 + 1.0) * a.xyz + (t3 - 2.0 * t2 + t) * va +
      (3.0 * t2 - 2.0 * t3) * b.xyz + (t3 - t2) * vb,
      a.w * b.w);
  }

  vec3 toScene(vec3 km) {
    float d = length(km);
    return vec3(km.x, km.z, -km.y) * (sceneRadius(d, uScaleBlend) / d);
  }
`,to=`
  attribute float satIndex;
  attribute float category;
  attribute float starlink;
  uniform vec3 uColors[${ta.length}];
  uniform float uShown[${ta.length}];
  uniform vec3 uSunDirection;
  uniform float uStarlinkMode;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying vec4 vColor;
  ${tn}

  void main() {
    int c = int(category);
    vec4 km = satelliteKm(satIndex);
    float featured = uStarlinkMode * starlink;
    if (km.w == 0.0 || max(uShown[c], featured) == 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // off screen
      return;
    }
    vec3 position = toScene(km.xyz);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;

    // Dim in Earth's shadow, where satellites really are invisible
    float towardsSun = dot(vec3(km.x, km.z, -km.y), uSunDirection);
    float offAxis = length(vec3(km.x, km.z, -km.y) - towardsSun * uSunDirection);
    float lit = (towardsSun < 0.0 && offAxis < 6371.0) ? 0.35 : 1.0;

    float nearness = clamp(0.35 / -view.z, 0.0, 2.5);
    gl_PointSize = (1.7 + featured * 1.3 + nearness) * uPixelRatio;
    float emphasis = mix(1.0, mix(0.18, 1.6, starlink), uStarlinkMode);
    vec3 color = mix(uColors[c], vec3(0.72, 0.86, 1.0), featured);
    vColor = vec4(color, uOpacity * lit * emphasis);
  }
`,ts=`
  varying vec4 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor.rgb, vColor.a * (1.0 - smoothstep(0.45, 1.0, r)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,tl=`
  attribute float satIndex;
  varying float vAlpha;
  ${tn}
  void main() {
    vec4 km = satelliteKm(satIndex);
    vAlpha = km.w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(toScene(km.xyz), 1.0);
  }
`,tu=`
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    if (vAlpha < 1.0) discard;
    gl_FragColor = vec4(vec3(0.31, 0.76, 0.97) * uOpacity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;class tc{worker;frames=[];isWaiting=!1;linksComputedAt=-1/0;wantsLinks=!1;onLinks=()=>{};constructor(t,r){this.worker=e.r(49098)(Worker,{type:"module"});const i=Uint32Array.from(t.flatMap((e,t)=>(0,ti.isStarlink)(e.name)&&e.noradId>=ti.FIRST_LASER_NORAD_ID?[t]:[]));this.send({type:"load",lines:t.map(e=>[e.line1,e.line2]),laserSats:i,texelCount:r}),this.worker.onmessage=({data:e})=>{this.isWaiting=!1,this.frames.push(e),e.links&&(this.linksComputedAt=e.ms,this.onLinks(e.links))}}send(e){this.worker.postMessage(e)}at(e,t){let{frames:r}=this;for(;r.length>2&&r[1].ms<=e;)r.shift();let i=r[r.length-1],a=!i||e<r[0].ms||e>i.ms+3*t;return!this.isWaiting&&(a?(r.length=0,this.request(Math.floor(e/t)*t)):i.ms<e+1.5*t&&this.request(i.ms+t)),r.length>=2?[r[0],r[1]]:null}request(e){this.isWaiting=!0;let t=this.wantsLinks&&Math.abs(e-this.linksComputedAt)>12e4;this.send({type:"keyframe",ms:e,withLinks:t})}dispose(){this.worker.terminate()}}let td=new m.Vector3,th=new m.Vector3,tf=e=>{let t=new m.DataTexture(e,128,e.length/4/128,m.RGBAFormat,m.FloatType);return t.needsUpdate=!0,t};function tp({catalog:e,filters:t,isStarlinkMode:r,matches:n,isAnySelected:l,picker:c}){let{entries:f}=e,{camera:p,gl:v}=(0,s.useThree)(),y=(0,s.useThree)(e=>e.viewport.dpr),{cameraMode:S,showCatalog:w}=(0,h.useView)(),b=(0,a.useRef)(null),M=128*Math.ceil(f.length/128),T=(0,a.useMemo)(()=>f.map(e=>(0,ti.isStarlink)(e.name)),[f]),A=(0,a.useMemo)(()=>{let e=tf(new Float32Array(4*M));return{uPositionA:{value:e},uVelocityA:{value:e},uPositionB:{value:e},uVelocityB:{value:e},uPhase:{value:0},uSpanSeconds:{value:1},uScaleBlend:{value:0}}},[M]),_=(0,a.useMemo)(()=>{let e=new m.BufferGeometry,t=f.length;e.setAttribute("position",new m.BufferAttribute(new Float32Array(3*t),3)),e.setAttribute("satIndex",new m.BufferAttribute(Float32Array.from({length:t},(e,t)=>t),1)),e.setAttribute("category",new m.BufferAttribute(Float32Array.from(f,e=>ta.indexOf(e.category)),1)),e.setAttribute("starlink",new m.BufferAttribute(Float32Array.from(T,e=>+!!e),1));let r=new m.ShaderMaterial({vertexShader:to,fragmentShader:ts,uniforms:{...A,uColors:{value:ta.map(e=>new m.Color(C.categoryColors[e]))},uShown:{value:ta.map(()=>1)},uSunDirection:{value:x.frameState.sunDirection},uStarlinkMode:{value:0},uPixelRatio:{value:1},uOpacity:{value:.6}},transparent:!0,depthWrite:!1}),i=new m.Points(e,r);return i.frustumCulled=!1,i.raycast=()=>{},i.renderOrder=3,i},[f,T,A]),E=(0,a.useMemo)(()=>{let e=new m.ShaderMaterial({vertexShader:tl,fragmentShader:tu,uniforms:{...A,uOpacity:{value:.13}},transparent:!0,depthWrite:!1,blending:m.AdditiveBlending}),t=new m.LineSegments(new m.BufferGeometry,e);return t.frustumCulled=!1,t.raycast=()=>{},t.renderOrder=3,t},[A]);(0,a.useEffect)(()=>{_.geometry.setIndex(n?[...n]:null)},[_,n]),(0,a.useEffect)(()=>{_.material.uniforms.uShown.value=ta.map(e=>+!!t[e]),_.material.uniforms.uStarlinkMode.value=+!!r,_.material.uniforms.uPixelRatio.value=y},[_,t,r,y]);let P=l&&(0,h.isOverview)(S)?.22:.6,R=(0,a.useRef)(null),j=(0,a.useRef)(new Map),D=(0,a.useRef)(null);(0,a.useEffect)(()=>{let e=new tc(f,M);e.onLinks=e=>{let t=new m.BufferGeometry;t.setAttribute("position",new m.BufferAttribute(new Float32Array(3*e.length),3)),t.setAttribute("satIndex",new m.BufferAttribute(Float32Array.from(e),1)),E.geometry.dispose(),E.geometry=t},R.current=e;let t=j.current;return()=>{e.dispose(),(0,tr.publishKeyframes)(f,null),R.current=null,D.current=null,t.forEach(e=>e.forEach(e=>e.dispose())),t.clear()}},[f,M,E]),(0,a.useEffect)(()=>()=>{_.geometry.dispose(),_.material.dispose()},[_]),(0,a.useEffect)(()=>()=>{E.geometry.dispose(),E.material.dispose()},[E]);let L=w||r;return(0,o.useFrame)(({camera:t,size:i})=>{let a;if(!b.current||!R.current)return;let n=(0,d.getFrameDate)().getTime(),o=(0,u.isCatalogUsable)(e,n);R.current.wantsLinks=r;let s=o?R.current.at(n,((a=(0,d.getClockSnapshot)().rate)>=1e3?300:a>=10?120:30)*1e3):null;if((0,tr.publishKeyframes)(f,s),b.current.visible=L&&null!==s,!L||!s){D.current=null;return}let l=Math.tan(m.MathUtils.degToRad(t.fov/2)),c=Math.min(1,g.EARTH_RADIUS/t.position.length()/l*(i.height/2)/130)**1.6;_.material.uniforms.uOpacity.value=P*m.MathUtils.lerp(.35,1,x.frameState.skyDarkness)*c;let h=e=>{let t=j.current.get(e);return t||(t=[tf(e.positions),tf(e.velocities)],j.current.set(e,t)),t},[p,v]=s;for(let[e,t]of([A.uPositionA.value,A.uVelocityA.value]=h(p),[A.uPositionB.value,A.uVelocityB.value]=h(v),j.current))e!==p&&e!==v&&(t.forEach(e=>e.dispose()),j.current.delete(e));let y=m.MathUtils.clamp((n-p.ms)/(v.ms-p.ms),0,1);A.uPhase.value=y,A.uSpanSeconds.value=(v.ms-p.ms)/1e3,A.uScaleBlend.value=(0,g.getScaleBlend)(),E.visible=r,D.current={pair:s,phase:y}}),(0,a.useEffect)(()=>{let e=e=>(null===n||n.has(e))&&(r&&T[e]||w&&t[f[e].category]);return c.current={pick:(t,r,i)=>{if(!D.current)return null;let a=function(e,t,r,i,a){let{pair:n,phase:o,isShown:s,camera:l,canvas:u}=a,c=u.getBoundingClientRect(),d=(0,tr.readPositions)(n,o),h=[0,0,0],f=-1,p=i;for(let i=0;i<e;i++){if(!s(i)||!d(i,h))continue;let[e,a,n]=h,o=Math.hypot(e,a,n);if(td.set(e,n,-a).multiplyScalar((0,g.sceneRadius)(o)/o),th.copy(td).project(l),th.z>1||th.z<-1)continue;let u=Math.hypot(c.left+(th.x+1)/2*c.width-t,c.top+(1-th.y)/2*c.height-r);u<p&&!(0,en.isBehindEarth)(l.position,td)&&(p=u,f=i)}return f}(f.length,t,r,i,{...D.current,isShown:e,camera:p,canvas:v.domElement});return a<0?null:f[a]}},()=>{c.current=null}},[c,f,T,n,t,r,w,p,v]),(0,i.jsxs)("group",{ref:b,visible:!1,children:[(0,i.jsx)("primitive",{object:_}),(0,i.jsx)("primitive",{object:E})]})}let tm=["N","NE","E","SE","S","SW","W","NW"],tv=new m.Vector3(0,1,0);function tg(){let e=(0,a.useRef)(null),{cameraMode:t}=(0,h.useView)();return((0,o.useFrame)(({camera:t})=>{if(!e.current)return;let r=t.position.clone().normalize(),i=new m.Vector3().crossVectors(tv,r).normalize(),a=new m.Vector3().crossVectors(r,i);e.current.position.copy(t.position),e.current.quaternion.setFromRotationMatrix(new m.Matrix4().makeBasis(a,r,i))}),"sky"!==t)?null:(0,i.jsx)("group",{ref:e,children:tm.map((e,t)=>{let r=t/tm.length*2*Math.PI;return(0,i.jsx)(en.SceneLabel,{position:[.02*Math.cos(r),4e-4,.02*Math.sin(r)],children:(0,i.jsx)("span",{className:`font-mono text-sm pointer-events-none ${"N"===e?"text-[#FF6B6B]":"text-[#00FF41]"}`,children:e})},e)})})}let tx=[{radius:2.03,color:"#00FFFF",opacity:.12},{radius:2.08,color:"#00AAFF",opacity:.06},{radius:2.18,color:"#004488",opacity:.04}];function ty(){let e=(0,a.useMemo)(()=>{let e=new m.CanvasTexture(function(){let e=document.createElement("canvas");e.width=1024,e.height=512;let t=e.getContext("2d");t.fillStyle="#050a12",t.fillRect(0,0,1024,512);let r=137,i=()=>(r=16807*r%0x7fffffff)/0x7fffffff;for(let e of[{cx:.15,cy:.45,rx:.18,ry:.14},{cx:.85,cy:.5,rx:.12,ry:.16},{cx:.48,cy:.55,rx:.1,ry:.12},{cx:.45,cy:.35,rx:.08,ry:.1},{cx:.1,cy:.6,rx:.14,ry:.1},{cx:.7,cy:.4,rx:.09,ry:.08},{cx:.25,cy:.3,rx:.11,ry:.09},{cx:.6,cy:.7,rx:.13,ry:.08}]){let r=1024*e.cx,i=512*e.cy,a=1024*e.rx,n=512*e.ry;t.save(),t.translate(r,i),t.scale(1,n/a);let o=t.createRadialGradient(0,0,0,0,0,a);o.addColorStop(0,"rgba(8,22,42,0.9)"),o.addColorStop(.4,"rgba(6,18,35,0.6)"),o.addColorStop(1,"transparent"),t.fillStyle=o,t.beginPath(),t.arc(0,0,a,0,2*Math.PI),t.fill(),t.restore()}for(let e=0;e<120;e++){let e=1024*i(),r=512*i(),a=8+20*i(),n=t.createRadialGradient(e,r,0,e,r,a),o=Math.floor(30+25*i()),s=Math.floor(12+10*i());n.addColorStop(0,`rgba(${Math.floor(4+4*i())},${s},${o},${.3+.25*i()})`),n.addColorStop(1,"transparent"),t.fillStyle=n,t.beginPath(),t.arc(e,r,a,0,2*Math.PI),t.fill()}let a=t.getImageData(0,0,1024,512),n=a.data;for(let e=0;e<n.length;e+=4){let t=(i()-.5)*6;n[e]=Math.max(0,Math.min(255,n[e]+.5*t)),n[e+1]=Math.max(0,Math.min(255,n[e+1]+.7*t)),n[e+2]=Math.max(0,Math.min(255,n[e+2]+1.2*t))}return t.putImageData(a,0,0),e}());return e.colorSpace=m.SRGBColorSpace,e},[]);return(0,a.useEffect)(()=>()=>e.dispose(),[e]),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsxs)("mesh",{children:[(0,i.jsx)("sphereGeometry",{args:[2,128,128]}),(0,i.jsx)("meshStandardMaterial",{map:e,roughness:.85,metalness:.15})]}),tx.map(({radius:e,color:t,opacity:r})=>(0,i.jsxs)("mesh",{raycast:()=>null,children:[(0,i.jsx)("sphereGeometry",{args:[e,64,64]}),(0,i.jsx)("meshBasicMaterial",{color:t,transparent:!0,opacity:r,side:m.BackSide,depthWrite:!1})]},e))]})}var tS=e.i(32636);let[tw,tb]=[108,88],[tM,tT]=[-4,4.5],tA=`
  attribute vec3 aStart;
  attribute vec3 aPath;    // from where it lights up to where it goes out
  attribute vec4 aLook;    // birth, seconds alive, brightness, length of its trail as a share of the path
  uniform float uTime;
  uniform vec2 uScreen;    // pixels
  uniform float uPixelRatio;
  varying vec2 vAt;        // along the streak from tail to head, across it
  varying float vLight;
  void main() {
    float age = (uTime - aLook.x) / aLook.y;
    float head = clamp(age, 0.0, 1.0);
    float tail = clamp(age - aLook.w, 0.0, 1.0);
    vec4 from = projectionMatrix * viewMatrix * vec4(aStart + aPath * tail, 1.0);
    vec4 to = projectionMatrix * viewMatrix * vec4(aStart + aPath * head, 1.0);
    vAt = position.xy;
    // Brightens steadily, then goes out fast
    vLight = aLook.z * smoothstep(0.0, 0.55, age) * (1.0 - smoothstep(0.82, 1.0 + aLook.w, age));
    if (age <= 0.0 || tail >= 1.0 || from.w <= 0.0 || to.w <= 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec2 along = (to.xy / to.w - from.xy / from.w) * uScreen;
    along = length(along) > 0.01 ? normalize(along) : vec2(1.0, 0.0);
    float halfWidth = (1.6 + min(aLook.z, 4.0) * 0.55) * uPixelRatio;
    vec4 at = position.x > 0.5 ? to : from;
    vec2 offset = vec2(-along.y, along.x) * position.y * halfWidth + along * (position.x > 0.5 ? halfWidth : 0.0);
    at.xy += offset / uScreen * 2.0 * at.w;
    gl_Position = at;
  }
`,t_=`
  varying vec2 vAt;
  varying float vLight;
  void main() {
    float across = exp(-3.5 * vAt.y * vAt.y);
    float along = pow(clamp(vAt.x, 0.0, 1.0), 2.2) * (1.0 - smoothstep(0.985, 1.0, vAt.x));
    vec3 color = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.98, 0.94), smoothstep(0.75, 1.0, vAt.x));
    gl_FragColor = vec4(color * across * along * vLight, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,tE=(e,t)=>e+Math.random()*(t-e),tC=(e,t)=>new m.Vector3(...(0,v.eciToSceneAxes)((0,v.j2000ToEci)((0,tS.radiantOn)(e,t),t)));function tP(){let e=new m.InstancedBufferGeometry;return e.setAttribute("position",new m.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3)),e.setIndex([0,1,2,0,2,3]),e.setAttribute("aStart",new m.InstancedBufferAttribute(new Float32Array(30),3)),e.setAttribute("aPath",new m.InstancedBufferAttribute(new Float32Array(30),3)),e.setAttribute("aLook",new m.InstancedBufferAttribute(new Float32Array(40).fill(-1),4)),e.instanceCount=10,e}function tR({sources:e}){let t=(0,a.useMemo)(tP,[]),r=(0,a.useMemo)(()=>new m.ShaderMaterial({vertexShader:tA,fragmentShader:t_,uniforms:{uTime:{value:0},uScreen:{value:new m.Vector2(1,1)},uPixelRatio:{value:1}},blending:m.AdditiveBlending,transparent:!0,depthWrite:!1,side:m.DoubleSide}),[]),n=(0,a.useRef)({at:0,slot:0});return(0,a.useEffect)(()=>()=>{t.dispose(),r.dispose()},[t,r]),(0,o.useFrame)(({camera:i,clock:a,gl:o})=>{let s=a.elapsedTime;if(r.uniforms.uTime.value=s,r.uniforms.uPixelRatio.value=o.getPixelRatio(),o.getDrawingBufferSize(r.uniforms.uScreen.value),s<n.current.at||x.frameState.skyDarkness<.45)return;let l=function(e,t,r){let i,a=e.getWorldDirection(new m.Vector3).addScaledVector(new m.Vector3().randomDirection(),.75).normalize(),n=a.dot(t);if(n<.12)return null;let o=(tw+tb)/2,s=g.EARTH_RADIUS/g.UNITS_PER_KM,l=Math.sqrt((s*n)**2+2*s*o+o**2)-s*n,u=e.position.clone().addScaledVector(a,l*g.UNITS_PER_KM),{direction:c,speedKmS:d,populationIndex:h}=function(e,t){let r=e.map(e=>({source:e,chance:e.weight*e.direction.dot(t)})).filter(({source:e})=>e.direction.dot(t)>.08);if(0===r.length||.3>Math.random()){let e;return 0>(e=new m.Vector3().randomDirection()).dot(t)&&e.negate(),{direction:e,speedKmS:tE(12,70),populationIndex:3,weight:1}}let i=Math.random()*r.reduce((e,{chance:t})=>e+t,0);return(r.find(({chance:e})=>(i-=e)<=0)??r[0]).source}(r,t),f=Math.min(2.4,(tw-tb)/Math.max(.08,c.dot(t))/d),p=c.clone().multiplyScalar(-d*f*g.UNITS_PER_KM),v=.12+.18*Math.random();return{start:u.addScaledVector(p,-.5),path:p,seconds:f,brightness:(i=Math.max(tM,tT+Math.log(1-Math.random())/Math.log(h)),Math.min(6,Math.max(.35,10**(-.22*(i-2.6))))),trail:Math.min(.8,v/f)}}(i,i.position.clone().normalize(),e);if(!l)return;let{slot:u}=n.current;n.current={at:s+tE(1.2,5.5),slot:(u+1)%10};let{aStart:c,aPath:d,aLook:h}=t.attributes;for(let e of(c.setXYZ(u,...l.start.toArray()),d.setXYZ(u,...l.path.toArray()),h.setXYZW(u,s,l.seconds,l.brightness*x.frameState.skyDarkness,l.trail),[c,d,h]))e.needsUpdate=!0}),(0,i.jsx)("mesh",{geometry:t,material:r,renderOrder:40,frustumCulled:!1,raycast:()=>null})}function tj({showers:e,date:t}){let r=(0,a.useRef)(null);return(0,o.useFrame)(({camera:e})=>{r.current?.position.copy(e.position)}),(0,i.jsx)("group",{ref:r,children:e.map(e=>(0,i.jsx)(en.SceneLabel,{position:tC(e,t).multiplyScalar(900).toArray(),children:(0,i.jsxs)("div",{className:"flex flex-col items-center font-mono text-[10px] text-[#a9d2ff] whitespace-nowrap",children:[(0,i.jsx)("span",{className:"text-sm leading-none","aria-hidden":!0,children:"✶"}),(0,i.jsxs)("span",{className:"opacity-80",children:[e.name," come from here"]})]})},e.id))})}function tD(){let{cameraMode:e,showMeteors:t,reducedMotion:r}=(0,h.useView)(),n="sky"===e&&t,[s,l]=(0,a.useState)(()=>(0,d.getFrameDate)());(0,o.useFrame)(()=>{let e=(0,d.getFrameDate)();n&&Math.abs(e.getTime()-s.getTime())>3e5&&l(e)});let u=(0,a.useMemo)(()=>n?(0,tS.activeShowers)(s):[],[n,s]),c=(0,a.useMemo)(()=>u.map(e=>({direction:tC(e,s),speedKmS:e.speedKmS,populationIndex:e.populationIndex,weight:(({hourlyRate:e})=>Math.sqrt(e??1))(e)})),[u,s]);return n?(0,i.jsxs)(i.Fragment,{children:[!r&&(0,i.jsx)(tR,{sources:c}),(0,i.jsx)(tj,{showers:u,date:s})]}):null}let tL=new m.Color("#3a1408"),tF=new m.Color("#ffffff");function tI({isSelected:e,onClick:t}){let r=(0,a.useRef)(null),n=(0,a.useRef)(null),s=(0,a.useRef)(null),[l,u]=(0,a.useState)(!1),{cameraMode:c}=(0,h.useView)(),[f,p]=(0,a.useState)(0),y=(0,a.useMemo)(()=>{let e=new m.TextureLoader().load("/moon-texture.jpg");return e.colorSpace=m.SRGBColorSpace,e.anisotropy=8,e},[]);(0,a.useEffect)(()=>()=>y.dispose(),[y]),(0,o.useFrame)(()=>{let t=(0,d.getFrameDate)(),i=(0,v.moonPosition)(t);if(r.current&&(0,x.toScene)(i,r.current.position),n.current){var a;let{pole:e,primeMeridian:r}=(0,v.moonAxes)(t);a=n.current.quaternion,M.set(...(0,v.eciToSceneAxes)(e)).normalize(),b.set(...(0,v.eciToSceneAxes)(r)),_(a)}s.current?.color.lerpColors(tL,tF,(0,v.sunlitFraction)(i,x.frameState.sun));let o=Math.floor(t.getTime()/864e5);e&&o!==f&&p(o)});let S=(0,a.useMemo)(()=>{var e;return f?(e=new Date(864e5*f),Array.from({length:181},(t,r)=>(0,v.moonPosition)(new Date(e.getTime()+(r/180-.5)*2360448e3)))):[]},[f]),w=(0,h.isOverview)(c);return(0,i.jsxs)(i.Fragment,{children:[e&&"earth"!==c&&(0,i.jsx)(ea,{path:S,color:"#AAAAAA",width:1.5,opacity:.5}),(0,i.jsxs)("group",{ref:r,children:[(0,i.jsxs)("mesh",{ref:n,onClick:e=>{e.stopPropagation(),e.delta<=6&&t()},onPointerOver:e=>{e.stopPropagation(),u(!0),document.body.style.cursor="pointer"},onPointerOut:()=>{u(!1),document.body.style.cursor="auto"},children:[(0,i.jsx)("sphereGeometry",{args:[g.MOON_RADIUS,96,96]}),(0,i.jsx)("meshLambertMaterial",{ref:s,map:y})]}),w&&(0,i.jsxs)("mesh",{raycast:()=>null,children:[(0,i.jsx)("sphereGeometry",{args:[1.1*g.MOON_RADIUS,32,32]}),(0,i.jsx)("meshBasicMaterial",{color:"#ffffff",transparent:!0,opacity:e||l?.18:.03,side:m.BackSide,depthWrite:!1})]}),(e||l||"sky"===c)&&(0,i.jsx)(en.SceneLabel,{position:[0,1.6*g.MOON_RADIUS,0],children:(0,i.jsx)("div",{className:"bg-[rgba(0,0,0,0.8)] border border-[rgba(136,136,136,0.5)] px-2 py-1 rounded text-xs whitespace-nowrap",children:(0,i.jsx)("span",{className:"text-[#cccccc] font-mono",children:"MOON"})})})]})]})}var tk=e.i(58249);let tU=[{name:"LEO",fullName:"Low Earth Orbit",ringAltitudeKm:g.LEO_MAX_ALT_KM,color:"#00FF41",altitude:"160 - 2,000 km",period:"88 - 127 min",uses:"ISS, Imaging, Starlink, Internet",examples:"ISS, Hubble, Starlink"},{name:"MEO",fullName:"Medium Earth Orbit",ringAltitudeKm:g.GPS_ALT_KM,color:"#00D4FF",altitude:"2,000 - 35,786 km",period:"2 - 24 hours",uses:"Navigation (GPS, Galileo, GLONASS)",examples:"GPS, Galileo, GLONASS"},{name:"GEO",fullName:"Geostationary Orbit",ringAltitudeKm:g.GEO_ALT_KM,color:"#FFB300",altitude:"35,786 km",period:"24 hours (stationary)",uses:"Weather, Television, Telecom",examples:"GOES, DirecTV, Intelsat"}],tO=tU.map(e=>{var t;return t=g.EARTH_RADIUS_KM+e.ringAltitudeKm,Array.from({length:181},(e,r)=>{let i=r/180*2*Math.PI;return[t*Math.cos(i),t*Math.sin(i),0]})}),tB=new m.Vector3;function tz({zone:e,ring:t,hasLabel:r,isOpen:n,onToggle:s}){let l=(0,a.useRef)(null);return(0,o.useFrame)(({camera:t})=>{l.current&&(tB.setFromMatrixColumn(t.matrixWorld,0).setY(0).normalize(),l.current.position.copy(tB).multiplyScalar((0,g.sceneRadius)(g.EARTH_RADIUS_KM+e.ringAltitudeKm)+.15))}),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(ea,{path:t,color:e.color,width:n?2:1,opacity:n?.45:.2,dashed:!0,dashSize:.15,gapSize:.1}),r&&(0,i.jsxs)("group",{ref:l,children:[(0,i.jsx)(en.SceneLabel,{position:[0,.15,0],children:(0,i.jsx)("button",{onClick:s,"aria-expanded":n,className:`pointer-events-auto text-xs font-mono px-2 py-1 rounded transition-all cursor-pointer ${n?"bg-[rgba(0,0,0,0.9)] border opacity-100":"bg-[rgba(0,0,0,0.6)] border border-transparent opacity-70 hover:opacity-100"}`,style:{color:e.color,borderColor:n?e.color:"transparent"},children:e.name})}),n&&(0,i.jsx)(en.SceneLabel,{position:[0,-.5,0],children:(0,i.jsx)(tV,{zone:e,onClose:s})})]})]})}function tV({zone:e,onClose:t}){return(0,i.jsxs)("div",{className:"pointer-events-auto bg-[rgba(0,0,0,0.95)] border rounded-lg p-3 w-56 text-xs font-mono",style:{borderColor:e.color},children:[(0,i.jsxs)("div",{className:"flex items-center justify-between mb-2 pb-2 border-b",style:{borderColor:`${e.color}40`},children:[(0,i.jsx)("span",{style:{color:e.color},className:"font-bold",children:e.fullName}),(0,i.jsx)("button",{onClick:t,"aria-label":"Close",className:"text-muted-foreground hover:text-foreground",children:"[x]"})]}),(0,i.jsxs)("div",{className:"space-y-1.5 text-[11px]",children:[(0,i.jsxs)("div",{className:"flex justify-between",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"ALTITUDE:"}),(0,i.jsx)("span",{className:"text-foreground",children:e.altitude})]}),(0,i.jsxs)("div",{className:"flex justify-between",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"PERIOD:"}),(0,i.jsx)("span",{className:"text-foreground",children:e.period})]}),(0,i.jsxs)("div",{className:"mt-2",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"PRIMARY USE:"}),(0,i.jsx)("div",{className:"text-foreground mt-0.5",children:e.uses})]}),(0,i.jsxs)("div",{className:"mt-2",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"EXAMPLES:"}),(0,i.jsx)("div",{style:{color:e.color},className:"mt-0.5",children:e.examples})]})]})]})}function tN(){let{cameraMode:e}=(0,h.useView)(),[t,r]=(0,a.useState)(null);return(0,h.isOverview)(e)?(0,i.jsx)(i.Fragment,{children:tU.map((a,n)=>(0,i.jsx)(tz,{zone:a,ring:tO[n],hasLabel:"globe"===e,isOpen:t===a.name,onToggle:()=>{var e;let i;r((i=t!==(e=a.name))?e:null),i&&(0,tk.trackOrbitZoneClick)(e)}},a.name))}):null}let tG={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var tH=m;class tW{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}}let tK=new tH.OrthographicCamera(-1,1,1,-1,0,1);class tY extends tH.BufferGeometry{constructor(){super(),this.setAttribute("position",new tH.Float32BufferAttribute([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new tH.Float32BufferAttribute([0,2,0,0,2,0],2))}}let tQ=new tY;class tq{constructor(e){this._mesh=new tH.Mesh(tQ,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,tK)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}}class t$ extends tW{constructor(e,t="tDiffuse"){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof m.ShaderMaterial?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=m.UniformsUtils.clone(e.uniforms),this.material=new m.ShaderMaterial({name:void 0!==e.name?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new tq(this.material)}render(e,t,r){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=r.texture),this._fsQuad.material=this.material,this.renderToScreen?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)),this._fsQuad.render(e)}dispose(){this.material.dispose(),this._fsQuad.dispose()}}class tX extends tW{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,r){let i,a,n=e.getContext(),o=e.state;o.buffers.color.setMask(!1),o.buffers.depth.setMask(!1),o.buffers.color.setLocked(!0),o.buffers.depth.setLocked(!0),this.inverse?(i=0,a=1):(i=1,a=0),o.buffers.stencil.setTest(!0),o.buffers.stencil.setOp(n.REPLACE,n.REPLACE,n.REPLACE),o.buffers.stencil.setFunc(n.ALWAYS,i,0xffffffff),o.buffers.stencil.setClear(a),o.buffers.stencil.setLocked(!0),e.setRenderTarget(r),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),o.buffers.color.setLocked(!1),o.buffers.depth.setLocked(!1),o.buffers.color.setMask(!0),o.buffers.depth.setMask(!0),o.buffers.stencil.setLocked(!1),o.buffers.stencil.setFunc(n.EQUAL,1,0xffffffff),o.buffers.stencil.setOp(n.KEEP,n.KEEP,n.KEEP),o.buffers.stencil.setLocked(!0)}}class tZ extends tW{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}}class tJ{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),void 0===t){const r=e.getSize(new m.Vector2);this._width=r.width,this._height=r.height,(t=new m.WebGLRenderTarget(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:m.HalfFloatType})).texture.name="EffectComposer.rt1"}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new t$(tG),this.copyPass.material.blending=m.NoBlending,this.clock=new m.Clock}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);-1!==t&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){void 0===e&&(e=this.clock.getDelta());let t=this.renderer.getRenderTarget(),r=!1;for(let t=0,i=this.passes.length;t<i;t++){let i=this.passes[t];if(!1!==i.enabled){if(i.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),i.render(this.renderer,this.writeBuffer,this.readBuffer,e,r),i.needsSwap){if(r){let t=this.renderer.getContext(),r=this.renderer.state.buffers.stencil;r.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),r.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}void 0!==tX&&(i instanceof tX?r=!0:i instanceof tZ&&(r=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(void 0===e){let t=this.renderer.getSize(new m.Vector2);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,(e=this.renderTarget1.clone()).setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let r=this._width*this._pixelRatio,i=this._height*this._pixelRatio;this.renderTarget1.setSize(r,i),this.renderTarget2.setSize(r,i);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(r,i)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}}class t0 extends tW{constructor(e,t,r=null,i=null,a=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=r,this.clearColor=i,this.clearAlpha=a,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new m.Color}render(e,t,r){let i,a,n=e.autoClear;e.autoClear=!1,null!==this.overrideMaterial&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),null!==this.clearColor&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),null!==this.clearAlpha&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),!0==this.clearDepth&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:r),!0===this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),null!==this.clearColor&&e.setClearColor(this._oldClearColor),null!==this.clearAlpha&&e.setClearAlpha(i),null!==this.overrideMaterial&&(this.scene.overrideMaterial=a),e.autoClear=n}}let t1={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new m.Color(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};class t2 extends tW{constructor(e,t=1,r,i){super(),this.strength=t,this.radius=r,this.threshold=i,this.resolution=void 0!==e?new m.Vector2(e.x,e.y):new m.Vector2(256,256),this.clearColor=new m.Color(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let a=Math.round(this.resolution.x/2),n=Math.round(this.resolution.y/2);this.renderTargetBright=new m.WebGLRenderTarget(a,n,{type:m.HalfFloatType}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){const t=new m.WebGLRenderTarget(a,n,{type:m.HalfFloatType});t.texture.name="UnrealBloomPass.h"+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);const r=new m.WebGLRenderTarget(a,n,{type:m.HalfFloatType});r.texture.name="UnrealBloomPass.v"+e,r.texture.generateMipmaps=!1,this.renderTargetsVertical.push(r),a=Math.round(a/2),n=Math.round(n/2)}this.highPassUniforms=m.UniformsUtils.clone(t1.uniforms),this.highPassUniforms.luminosityThreshold.value=i,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new m.ShaderMaterial({uniforms:this.highPassUniforms,vertexShader:t1.vertexShader,fragmentShader:t1.fragmentShader}),this.separableBlurMaterials=[];const o=[3,5,7,9,11];a=Math.round(this.resolution.x/2),n=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(o[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new m.Vector2(1/a,1/n),a=Math.round(a/2),n=Math.round(n/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1,this.compositeMaterial.uniforms.bloomFactors.value=[1,.8,.6,.4,.2],this.bloomTintColors=[new m.Vector3(1,1,1),new m.Vector3(1,1,1),new m.Vector3(1,1,1),new m.Vector3(1,1,1),new m.Vector3(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=m.UniformsUtils.clone(tG.uniforms),this.blendMaterial=new m.ShaderMaterial({uniforms:this.copyUniforms,vertexShader:tG.vertexShader,fragmentShader:tG.fragmentShader,blending:m.AdditiveBlending,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new m.Color,this._oldClearAlpha=1,this._basic=new m.MeshBasicMaterial,this._fsQuad=new tq(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let r=Math.round(e/2),i=Math.round(t/2);this.renderTargetBright.setSize(r,i);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(r,i),this.renderTargetsVertical[e].setSize(r,i),this.separableBlurMaterials[e].uniforms.invSize.value=new m.Vector2(1/r,1/i),r=Math.round(r/2),i=Math.round(i/2)}render(e,t,r,i,a){e.getClearColor(this._oldClearColor),this._oldClearAlpha=e.getClearAlpha();let n=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),a&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,e.setRenderTarget(null),e.clear(),this._fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this._fsQuad.render(e);let o=this.renderTargetBright;for(let t=0;t<this.nMips;t++)this._fsQuad.material=this.separableBlurMaterials[t],this.separableBlurMaterials[t].uniforms.colorTexture.value=o.texture,this.separableBlurMaterials[t].uniforms.direction.value=t2.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[t]),e.clear(),this._fsQuad.render(e),this.separableBlurMaterials[t].uniforms.colorTexture.value=this.renderTargetsHorizontal[t].texture,this.separableBlurMaterials[t].uniforms.direction.value=t2.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[t]),e.clear(),this._fsQuad.render(e),o=this.renderTargetsVertical[t];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this._fsQuad.render(e),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?e.setRenderTarget(null):e.setRenderTarget(r),this._fsQuad.render(e),e.setClearColor(this._oldClearColor,this._oldClearAlpha),e.autoClear=n}_getSeparableBlurMaterial(e){let t=[];for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(e*e))/e);return new m.ShaderMaterial({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new m.Vector2(.5,.5)},direction:{value:new m.Vector2(.5,.5)},gaussianCoefficients:{value:t}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {
					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}_getCompositeMaterial(e){return new m.ShaderMaterial({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}}t2.BlurDirectionX=new m.Vector2(1,0),t2.BlurDirectionY=new m.Vector2(0,1);let t3={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};class t5 extends tW{constructor(){super(),this.uniforms=m.UniformsUtils.clone(t3.uniforms),this.material=new m.RawShaderMaterial({name:t3.name,uniforms:this.uniforms,vertexShader:t3.vertexShader,fragmentShader:t3.fragmentShader}),this._fsQuad=new tq(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,r){this.uniforms.tDiffuse.value=r.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},m.ColorManagement.getTransfer(this._outputColorSpace)===m.SRGBTransfer&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===m.LinearToneMapping?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===m.ReinhardToneMapping?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===m.CineonToneMapping?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===m.ACESFilmicToneMapping?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===m.AgXToneMapping?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===m.NeutralToneMapping?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===m.CustomToneMapping&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),!0===this.renderToScreen?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)),this._fsQuad.render(e)}dispose(){this.material.dispose(),this._fsQuad.dispose()}}function t4(){let{gl:e,scene:t,camera:r,size:i}=(0,s.useThree)(),n=(0,s.useThree)(e=>e.viewport.dpr),l=(0,a.useMemo)(()=>{let i=new tJ(e,new m.WebGLRenderTarget(1,1,{type:m.HalfFloatType,samples:4}));i.addPass(new t0(t,r));let a=new t2(new m.Vector2(1,1),.35,.6,.9);return a.highPassUniforms.smoothWidth.value=2,i.addPass(a),i.addPass(new t5),i},[e,t,r]);return(0,a.useEffect)(()=>()=>{l.passes.forEach(e=>e.dispose()),l.dispose()},[l]),(0,a.useEffect)(()=>{l.setPixelRatio(n),l.setSize(i.width,i.height)},[l,i,n]),(0,o.useFrame)(()=>l.render(),1),null}var t8=e.i(63369);let t6=new m.TextureLoader;async function t9(e){let[t,r]=await Promise.all([t6.loadAsync(`/textures/earth-day-${e}.jpg`),t6.loadAsync(`/textures/earth-masks-${e}.jpg`)]);for(let e of(t.colorSpace=m.SRGBColorSpace,[t,r]))e.wrapS=m.RepeatWrapping,e.anisotropy=8;return{day:t,masks:r}}async function t7(e,t){t(await t9("2k")),"high"===e&&t(await t9("4k"))}let re=[1,2,3];async function rt(e){let t=new Image;t.crossOrigin="anonymous",t.src=e,await t.decode();let r=document.createElement("canvas");r.width=2048,r.height=1024;let i=r.getContext("2d",{willReadFrequently:!0});if(!i)throw Error("2D canvas unavailable");return i.drawImage(t,0,0,2048,1024),i.getImageData(0,0,2048,1024).data}async function rr(){try{let[e,t]=await Promise.all([rt("/textures/earth-day-2k.jpg"),rt("/textures/earth-masks-2k.jpg")]),r=new Uint8Array(2097152);for(let e=0;e<r.length;e++)r[e]=t[4*e+2];for(let t of re){let i=(0,t8.daysAgo)(t),a=await rt((0,t8.gibsTrueColorUrl)(i,"-90,-180,90,180",2048,1024)),{mask:n,missing:o}=function(e,t,r){let i=e.length/4,a=new Uint8Array(i),n=0;for(let o=0;o<i;o++){let i=4*o,s=e[i],l=e[i+1],u=e[i+2];if(s+l+u<14){n++,a[o]=r?r[o]:0;continue}let c=Math.min(s,l,u)/255,d=Math.max(s,l,u)/255,h=d>0?(d-c)/d:0,f=Math.max(0,Math.min(1,(c*(1-.8*h)-.27-.55*(Math.min(t[i],t[i+1],t[i+2])/255))/.75));a[o]=Math.round(255*f*f*(3-2*f))}return{mask:a,missing:n/i}}(a,e,r);if(!(o>.3))return{texture:function(e){let t=new Uint8Array(e.length);for(let r=0;r<1024;r++)t.set(e.subarray(2048*r,(r+1)*2048),(1023-r)*2048);let r=new m.DataTexture(t,2048,1024,m.RedFormat);return r.wrapS=m.RepeatWrapping,r.magFilter=m.LinearFilter,r.minFilter=m.LinearMipmapLinearFilter,r.generateMipmaps=!0,r.anisotropy=8,r.needsUpdate=!0,r}(n),date:i}}}catch(e){console.warn("[SKYPORT] Live clouds unavailable, using the bundled map:",e)}return null}let ri=`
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
`,ra={high:10,low:6},rn={high:5,low:3},ro=new m.Vector3(0,1,0),rs=`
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
`,rl=`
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
`,ru=`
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

  ${ri}
  ${rl}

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
`,rc=`
  uniform float uNightVision;
  varying vec3 vWorldPosition;
  ${ri}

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
`,rd=()=>({uSunDirection:{value:x.frameState.sunDirection},uThickness:{value:1},uNightVision:{value:1}});function rh(e){let t=e.position.length(),r=1-m.MathUtils.smoothstep(t,2.3,4),i=1-m.MathUtils.smoothstep(e.position.dot(x.frameState.sunDirection)/t,-.35,0);return m.MathUtils.lerp(1,3,r*i)}function rf(){let e=new m.DataTexture(new Uint8Array([0,0,0,255]),1,1);return e.needsUpdate=!0,e}function rp(){let{quality:e}=(0,h.useView)(),t=(0,a.useMemo)(()=>new m.ShaderMaterial({vertexShader:rs,fragmentShader:ru,defines:{SCATTER_STEPS:ra[e],DETAIL_OCTAVES:rn[e]},uniforms:{...rd(),uDay:{value:rf()},uMasks:{value:rf()},uLiveClouds:{value:rf()},uLiveCloudBlend:{value:0},uReady:{value:0},uMoonlight:{value:x.frameState.moonlight},uSunOnGround:{value:new m.Vector3}}}),[e]),r=(0,a.useRef)(!1);(0,a.useEffect)(()=>{let i=!1,a=[],{uniforms:n}=t,o=(e,t)=>{a.push(t),n[e].value=t};return t7(e,e=>{i||(o("uDay",e.day),o("uMasks",e.masks))}).catch(e=>console.warn("[SKYPORT] Earth maps failed to load:",e)),rr().then(e=>{!i&&e&&(o("uLiveClouds",e.texture),r.current=!0,(0,h.setLiveCloudDate)(e.date))}),()=>{i=!0,r.current=!1,a.forEach(e=>e.dispose()),t.dispose()}},[t,e]),(0,o.useFrame)(({camera:e},i)=>{let{uniforms:a}=t;a.uThickness.value=x.frameState.atmosphereThickness,a.uNightVision.value=rh(e),a.uSunOnGround.value.copy(x.frameState.sunDirection).applyAxisAngle(ro,-(0,c.getGMST)((0,d.getFrameDate)())),a.uDay.value.image.width>1&&(a.uReady.value=Math.min(1,a.uReady.value+i)),r.current&&(a.uLiveCloudBlend.value=Math.min(1,a.uLiveCloudBlend.value+i/1.5))});let[n,s]="high"===e?[360,180]:[180,90];return(0,i.jsx)("mesh",{material:t,children:(0,i.jsx)("sphereGeometry",{args:[2,n,s]})})}function rm(){let{quality:e}=(0,h.useView)(),t=(0,a.useRef)(null),r=(0,a.useMemo)(()=>new m.ShaderMaterial({vertexShader:rs,fragmentShader:rc,defines:{SCATTER_STEPS:ra[e]+4},uniforms:rd(),side:m.BackSide,transparent:!0,depthWrite:!1,blending:m.CustomBlending,blendSrc:m.OneFactor,blendDst:m.OneMinusSrcAlphaFactor}),[e]);return(0,a.useEffect)(()=>()=>r.dispose(),[r]),(0,o.useFrame)(({camera:e})=>{let i=x.frameState.atmosphereThickness;r.uniforms.uThickness.value=i,r.uniforms.uNightVision.value=rh(e),t.current?.scale.setScalar(2+.037*i)}),(0,i.jsx)("mesh",{ref:t,material:r,renderOrder:1,raycast:()=>null,children:(0,i.jsx)("sphereGeometry",{args:[1,192,96]})})}var rv=e.i(33814);let rg=`
  uniform float uSize;
  attribute vec3 tint;
  varying vec3 vTint;
  varying float vFacing;
  void main() {
    vTint = tint;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vFacing = smoothstep(0.02, 0.25, dot(normalize(world.xyz), normalize(cameraPosition - world.xyz)));
    gl_Position = projectionMatrix * viewMatrix * world;
    gl_PointSize = uSize;
  }`,rx=`
  varying vec3 vTint;
  varying float vFacing;
  void main() {
    vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
    float d = p.x + p.y;
    float edge = fwidth(d);
    float shape = 1.0 - smoothstep(0.95 - edge, 0.95, d);
    float fill = 1.0 - smoothstep(0.6 - edge, 0.6, d);
    gl_FragColor = vec4(mix(vec3(0.0), vTint, fill), shape * mix(0.7, 1.0, fill) * vFacing);
  }`,ry=rv.PLACES.map(({lat:e,lon:t})=>(0,x.latLonToVector3)(e,t,2.013));function rS(){let e=rv.PLACES.flatMap(({sites:e})=>{let t=e.find(rv.isAtWork)??e[0];return new m.Color(rv.SITE_KINDS[t.kind].color).multiplyScalar((0,rv.isAtWork)(t)?1:.45).toArray()}),t=new m.BufferGeometry().setFromPoints(ry);return t.setAttribute("tint",new m.Float32BufferAttribute(e,3)),t}function rw({picker:e}){let{camera:t,gl:r}=(0,s.useThree)(),n=(0,s.useThree)(e=>e.viewport.dpr),{cameraMode:o,showSites:l}=(0,h.useView)(),u=l&&(0,h.isOverview)(o),c=(0,a.useRef)(null),[d,f]=(0,a.useState)(null),p=(0,a.useMemo)(rS,[]),v=(0,a.useMemo)(()=>new m.ShaderMaterial({vertexShader:rg,fragmentShader:rx,transparent:!0,depthWrite:!1,uniforms:{uSize:{value:13}}}),[]);return((0,a.useEffect)(()=>{v.uniforms.uSize.value=13*n},[v,n]),(0,a.useEffect)(()=>()=>{p.dispose(),v.dispose()},[p,v]),(0,a.useEffect)(()=>{if(!u)return;let i=new m.Vector3;return e.current={hover:f,pick(e,a,n){if(!c.current)return null;let o=r.domElement.getBoundingClientRect(),[s,l]=[null,n];return ry.forEach((r,n)=>{if(i.copy(r).applyMatrix4(c.current.matrixWorld),(0,en.isBehindEarth)(t.position,i))return;i.project(t);let u=Math.hypot(o.left+(i.x+1)/2*o.width-e,o.top+(1-i.y)/2*o.height-a);u<l&&([s,l]=[rv.PLACES[n],u])}),s}},()=>{e.current=null,f(null)}},[u,e,t,r]),u)?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("points",{ref:c,geometry:p,material:v,renderOrder:3,raycast:()=>null}),d&&(0,i.jsx)(en.SceneLabel,{position:ry[rv.PLACES.indexOf(d)].toArray(),children:(0,i.jsxs)("div",{className:"-translate-y-7 bg-black/85 border border-white/25 px-2 py-1 rounded text-[11px] font-mono whitespace-nowrap",children:[(0,i.jsx)("span",{style:{color:rv.SITE_KINDS[d.sites[0].kind].color},children:d.sites[0].name}),d.sites.length>1&&(0,i.jsxs)("span",{className:"text-muted-foreground",children:[" and ",d.sites.length-1," more"]})]})},d.id)]}):null}var rb=e.i(559),rM=e.i(98511);let rT=e.i(8831).default.rings.map(e=>e.map(([e,t])=>(0,x.latLonToVector3)(t,e,2.01))),rA=(()=>{let e=[],t=(e,t,r)=>Array.from({length:Math.floor((t-e)/r)+1},(t,i)=>e+i*r);for(let r of t(-60,60,30))e.push(t(-180,180,5).map(e=>(0,x.latLonToVector3)(r,e,2.005)));for(let r of t(-180,150,30))e.push(t(-90,90,5).map(e=>(0,x.latLonToVector3)(e,r,2.005)));return e})();function r_(){let{earthStyle:e,cameraMode:t}=(0,h.useView)(),r="holo"===e;return r||(0,h.isOverview)(t)?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(ei,{strokes:rT,color:"#40E0D0",width:r?1.2:.8,opacity:r?.9:.28}),r&&(0,i.jsx)(ei,{strokes:rA,color:"#1a3a4a",width:.5,opacity:.4})]}):null}function rE(){let e=(0,eD.useObserver)(),{cameraMode:t}=(0,h.useView)(),r=(0,a.useRef)(null);(0,a.useEffect)(()=>{let e=!1,t=null;return(0,eD.getObserverLocation)().then(r=>{r&&!e&&(t=(0,rM.registerPresence)(r.lat,r.lon))}),()=>{e=!0,t?.()}},[]);let n=(0,a.useMemo)(()=>{if(!e)return null;let t=(0,x.latLonToVector3)(e.lat,e.lon,2.015),r=new m.Quaternion().setFromUnitVectors(new m.Vector3(0,1,0),t.clone().normalize());return{position:t,outwards:r}},[e]);return((0,o.useFrame)(({clock:e})=>{r.current?.scale.setScalar(.8+.2*Math.sin(4*e.elapsedTime))}),n&&(0,h.isOverview)(t))?(0,i.jsxs)("group",{position:n.position,quaternion:n.outwards,children:[(0,i.jsxs)("group",{ref:r,children:[(0,i.jsxs)("mesh",{position:[0,.012,0],children:[(0,i.jsx)("octahedronGeometry",{args:[.01,0]}),(0,i.jsx)("meshBasicMaterial",{color:"#FF4444"})]}),(0,i.jsxs)("mesh",{rotation:[Math.PI/2,0,0],children:[(0,i.jsx)("ringGeometry",{args:[.012,.016,16]}),(0,i.jsx)("meshBasicMaterial",{color:"#FF4444",transparent:!0,opacity:.5,side:m.DoubleSide})]})]}),(0,i.jsx)(en.SceneLabel,{position:[0,.05,0],children:(0,i.jsx)("div",{className:"bg-[rgba(0,0,0,0.85)] border border-[rgba(255,68,68,0.4)] px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap",children:(0,i.jsx)("span",{className:"text-[#FF6B6B] font-mono",children:"YOU"})})})]}):null}function rC(){let{cameraMode:e}=(0,h.useView)(),[t,r]=(0,a.useState)([]);(0,a.useEffect)(()=>(0,rM.subscribePresence)(r),[]);let n=(0,a.useMemo)(()=>t.map((e,t)=>({key:`${e.lat.toFixed(1)}-${e.lon.toFixed(1)}-${t}`,position:(0,x.latLonToVector3)(e.lat,e.lon,2.015)})),[t]);return(0,h.isOverview)(e)?(0,i.jsx)(i.Fragment,{children:n.map(e=>(0,i.jsxs)("mesh",{position:e.position,children:[(0,i.jsx)("sphereGeometry",{args:[.006,6,6]}),(0,i.jsx)("meshBasicMaterial",{color:"#E0E0E0",transparent:!0,opacity:.75})]},e.key))}):null}function rP(){return(0,o.useFrame)((e,t)=>(0,x.advanceFrame)(t),-100),null}function rR(){let e=(0,a.useRef)(0);return(0,o.useFrame)((t,r)=>{let i=(0,h.getView)();"auto"===i.qualityPreference&&"low"!==i.quality&&!(r>.5)&&(e.current=Math.max(0,e.current+(r>.03571428571428571?r:-r)),e.current>6&&(0,h.setView)({quality:"low"}))}),null}function rj({onClick:e,sitePicker:t}){let r=(0,a.useRef)(null),{earthStyle:n}=(0,h.useView)(),s="real"===n;return(0,o.useFrame)(()=>{r.current&&(r.current.rotation.y=(0,c.getGMST)((0,d.getFrameDate)()))}),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("group",{ref:r,onClick:t=>{t.stopPropagation(),t.delta<=6&&e(t.nativeEvent.clientX,t.nativeEvent.clientY)},onPointerOver:e=>e.stopPropagation(),children:s?(0,i.jsx)(rp,{}):(0,i.jsx)(ty,{})}),(0,i.jsx)(rD,{sitePicker:t}),s&&(0,i.jsx)(rm,{})]})}function rD({sitePicker:e}){let t=(0,a.useRef)(null);return(0,o.useFrame)(()=>{t.current&&(t.current.rotation.y=(0,c.getGMST)((0,d.getFrameDate)()))}),(0,i.jsxs)("group",{ref:t,children:[(0,i.jsx)(r_,{}),(0,i.jsx)(ej,{}),(0,i.jsx)(rC,{}),(0,i.jsx)(rE,{}),(0,i.jsx)(rw,{picker:e})]})}function rL({picker:e,sitePicker:t,onHover:r}){let i=(0,s.useThree)(e=>e.gl.domElement);return(0,a.useEffect)(()=>{let a,n=0,o=null,s=s=>{let l=performance.now();if(s.buttons||"touch"===s.pointerType||l-n<90)return;n=l;let c=t.current?.pick(s.clientX,s.clientY,8)??null;c?.id!==a&&(a=c?.id,t.current?.hover(c),i.style.cursor=c?"pointer":"");let d=c?null:e.current?.pick(s.clientX,s.clientY,7)??null;(d?.noradId??null)!==o&&(o=d?.noradId??null,i.style.cursor=d||c?"pointer":"",d?r((0,u.toSatellite)(d),s.clientX,s.clientY):r(null,0,0))};return i.addEventListener("pointermove",s),()=>i.removeEventListener("pointermove",s)},[i,e,t,r]),null}let rF=()=>e.A(80236),rI=()=>e.A(68661),rk=()=>e.A(65265);e.s(["loadLandingView",0,rk,"loadSiteView",0,rI,"loadSolarSystemView",0,rF],44551),e.i(44551),e.s(["EarthScene",0,function({satellites:e,selectedSatellite:t,onSatelliteClick:r,onSatelliteHover:o,onMoonClick:s,onBackgroundClick:d,filters:m,searchQuery:v,isArtemisActive:g,onSimElapsedUpdate:x,onOrionClick:y,isOrionSelected:S,isPlayback:w,isStarlinkActive:b}){let{quality:M}=(0,h.useView)(),T="earth"===(0,p.useWorld)(),A=(0,u.useCatalog)(),_=(0,a.useRef)(null),E=(0,a.useRef)(null),C=(0,a.useMemo)(()=>{let e=v.trim().toUpperCase();if(!A||e.length<2)return null;let t=new Set;return A.entries.forEach((r,i)=>{(r.name.includes(e)||String(r.noradId).startsWith(e))&&t.add(i)}),t},[A,v]),j=(0,a.useCallback)((e,i)=>{let a=E.current?.pick(e,i,8);if(a){(0,f.visitSite)(a.sites[0].id),(0,p.openWorld)("site");return}let n=_.current?.pick(e,i,12);n&&(0,u.catalogId)(n.noradId)!==t?.id?r((0,u.toSatellite)(n)):d()},[t,r,d]),D=(0,a.useMemo)(()=>{let e;if(S)return{id:"orion",kind:"deep-space",size:eg,getState:l.getOrionState};if(!t)return null;let{id:r,noradId:i,special:a}=t;return{id:r,kind:"MOON"===a?"moon":"L2_POINT"===a?"deep-space":"satellite",size:(e="SPACE_STATION"===t.category?1.5:1,(0,P.getSpacecraftModel)(t).span*es*e),getState:e=>(0,c.getStateVector)({noradId:i,special:a},e)}},[S,t?.id]);return(0,i.jsxs)(n.Canvas,{frameloop:T?"always":"never",camera:{position:[0,3,10],fov:45,far:3e3},dpr:"high"===M?[1,2]:[1,1.5],shadows:"high"===M,gl:{antialias:!0,powerPreference:"high-performance"},onPointerMissed:e=>j(e.clientX,e.clientY),children:[(0,i.jsx)("color",{attach:"background",args:["#000000"]}),(0,i.jsx)(rP,{}),(0,i.jsx)(tt,{focus:D}),(0,i.jsx)(rR,{}),(0,i.jsx)(R.Lights,{}),(0,i.jsxs)(a.Suspense,{fallback:null,children:[(0,i.jsx)(rb.Sky,{}),(0,i.jsx)(rj,{onClick:j,sitePicker:E}),(0,i.jsx)(tI,{isSelected:t?.special==="MOON",onClick:s}),(0,i.jsx)(tN,{}),(0,i.jsx)(tg,{}),(0,i.jsx)(tD,{}),(0,i.jsx)(em,{satellites:e,selectedSatellite:t,onSatelliteClick:r,onSatelliteHover:o,filters:m}),A&&(0,i.jsx)(tp,{catalog:A,filters:m,isStarlinkMode:b,matches:C,isAnySelected:null!==t,picker:_}),(0,i.jsx)(rL,{picker:_,sitePicker:E,onHover:o}),g&&(0,i.jsx)(eM,{onElapsedUpdate:x,onOrionClick:y,isOrionSelected:S,isPlayback:w})]}),"high"===M&&(0,i.jsx)(t4,{})]})},"loadLandingView",0,rk,"loadSiteView",0,rI,"loadSolarSystemView",0,rF],16396)}]);