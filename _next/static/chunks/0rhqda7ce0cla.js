(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,49098,e=>{e.v(function(t,r){return e.b(t,"static/chunks/turbopack-worker-0sjn--fhq~1cg.js",["static/chunks/06ycdghojkti1.js","static/chunks/0m6te-g~8ei7i.js","static/chunks/turbopack-00abf4c1lmsyp.js"],r)})},16396,e=>{"use strict";let t,r;var i=e.i(43476),a=e.i(71645),n=e.i(75056),o=e.i(71753),s=e.i(15080),l=e.i(41864),u=e.i(48387),c=e.i(53457),d=e.i(22139),h=e.i(65916),f=e.i(53700),p=e.i(99774),m=e.i(19315),g=e.i(90072),v=e.i(41959),x=e.i(53744),y=e.i(78681);let S=new g.Vector3(...(0,v.eciToSceneAxes)([.5304,.7081,-.4662])).normalize(),w=new g.Vector3(...(0,v.eciToSceneAxes)([0,-.3978,.9175])),b=(e,t)=>e.getTime()/1e3%t/t*2*Math.PI,M=new g.Vector3,T=new g.Vector3,A=new g.Vector3,_=new g.Matrix4;function E(e){return A.crossVectors(M,T).normalize(),M.crossVectors(T,A).normalize(),e.setFromRotationMatrix(_.makeBasis(M,T,A))}function C(e,t){return T.set(...(0,v.eciToSceneAxes)(e.r)).normalize(),M.set(...(0,v.eciToSceneAxes)(e.v)),E(t)}var P=e.i(48849),j=e.i(50242),R=e.i(82152),F=e.i(8560),L=g;F.UniformsLib.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new L.Vector2(1,1)},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},F.ShaderLib.line={uniforms:L.UniformsUtils.merge([F.UniformsLib.common,F.UniformsLib.fog,F.UniformsLib.line]),vertexShader:`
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
		`};class U extends L.ShaderMaterial{constructor(e){super({type:"LineMaterial",uniforms:L.UniformsUtils.clone(F.ShaderLib.line.uniforms),vertexShader:F.ShaderLib.line.vertexShader,fragmentShader:F.ShaderLib.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return"WORLD_UNITS"in this.defines}set worldUnits(e){!0===e?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return"USE_DASH"in this.defines}set dashed(e){!0===e!==this.dashed&&(this.needsUpdate=!0),!0===e?this.defines.USE_DASH="":delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return"USE_ALPHA_TO_COVERAGE"in this.defines}set alphaToCoverage(e){this.defines&&(!0===e!==this.alphaToCoverage&&(this.needsUpdate=!0),!0===e?this.defines.USE_ALPHA_TO_COVERAGE="":delete this.defines.USE_ALPHA_TO_COVERAGE)}}var O=g;let D=new O.Box3,k=new O.Vector3;class B extends O.InstancedBufferGeometry{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry",this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute("position",new O.Float32BufferAttribute([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute("uv",new O.Float32BufferAttribute([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,r=this.attributes.instanceEnd;return void 0!==t&&(t.applyMatrix4(e),r.applyMatrix4(e),t.needsUpdate=!0),null!==this.boundingBox&&this.computeBoundingBox(),null!==this.boundingSphere&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let r=new O.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceStart",new O.InterleavedBufferAttribute(r,3,0)),this.setAttribute("instanceEnd",new O.InterleavedBufferAttribute(r,3,3)),this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let r=new O.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceColorStart",new O.InterleavedBufferAttribute(r,3,0)),this.setAttribute("instanceColorEnd",new O.InterleavedBufferAttribute(r,3,3)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new O.WireframeGeometry(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){null===this.boundingBox&&(this.boundingBox=new O.Box3);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;void 0!==e&&void 0!==t&&(this.boundingBox.setFromBufferAttribute(e),D.setFromBufferAttribute(t),this.boundingBox.union(D))}computeBoundingSphere(){null===this.boundingSphere&&(this.boundingSphere=new O.Sphere),null===this.boundingBox&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(void 0!==e&&void 0!==t){let r=this.boundingSphere.center;this.boundingBox.getCenter(r);let i=0;for(let a=0,n=e.count;a<n;a++)k.fromBufferAttribute(e,a),i=Math.max(i,r.distanceToSquared(k)),k.fromBufferAttribute(t,a),i=Math.max(i,r.distanceToSquared(k));this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}}class I extends B{constructor(){super(),this.isLineGeometry=!0,this.type="LineGeometry"}setPositions(e){let t=e.length-3,r=new Float32Array(2*t);for(let i=0;i<t;i+=3)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5];return super.setPositions(r),this}setColors(e){let t=e.length-3,r=new Float32Array(2*t);for(let i=0;i<t;i+=3)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5];return super.setColors(r),this}setFromPoints(e){let t=e.length-1,r=new Float32Array(6*t);for(let i=0;i<t;i++)r[6*i]=e[i].x,r[6*i+1]=e[i].y,r[6*i+2]=e[i].z||0,r[6*i+3]=e[i+1].x,r[6*i+4]=e[i+1].y,r[6*i+5]=e[i+1].z||0;return super.setPositions(r),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}}var V=g;let z=new V.Vector4,N=new V.Vector3,G=new V.Vector3,W=new V.Vector4,H=new V.Vector4,K=new V.Vector4,Q=new V.Vector3,Y=new V.Matrix4,X=new V.Line3,$=new V.Vector3,q=new V.Box3,Z=new V.Sphere,J=new V.Vector4;function ee(e,t,i){return J.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),J.multiplyScalar(1/J.w),J.x=r/i.width,J.y=r/i.height,J.applyMatrix4(e.projectionMatrixInverse),J.multiplyScalar(1/J.w),Math.abs(Math.max(J.x,J.y))}class et extends V.Mesh{constructor(e=new B,t=new U({color:0xffffff*Math.random()})){super(e,t),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,r=e.attributes.instanceEnd,i=new Float32Array(2*t.count);for(let e=0,a=0,n=t.count;e<n;e++,a+=2)N.fromBufferAttribute(t,e),G.fromBufferAttribute(r,e),i[a]=0===a?0:i[a-1],i[a+1]=i[a]+N.distanceTo(G);let a=new V.InstancedInterleavedBuffer(i,2,1);return e.setAttribute("instanceDistanceStart",new V.InterleavedBufferAttribute(a,1,0)),e.setAttribute("instanceDistanceEnd",new V.InterleavedBufferAttribute(a,1,1)),this}raycast(e,i){let a,n,o=this.material.worldUnits,s=e.camera;null!==s||o||console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.');let l=void 0!==e.params.Line2&&e.params.Line2.threshold||0;t=e.ray;let u=this.matrixWorld,c=this.geometry,d=this.material;if(r=d.linewidth+l,null===c.boundingSphere&&c.computeBoundingSphere(),Z.copy(c.boundingSphere).applyMatrix4(u),o)a=.5*r;else{let e=Math.max(s.near,Z.distanceToPoint(t.origin));a=ee(s,e,d.resolution)}if(Z.radius+=a,!1!==t.intersectsSphere(Z)){if(null===c.boundingBox&&c.computeBoundingBox(),q.copy(c.boundingBox).applyMatrix4(u),o)n=.5*r;else{let e=Math.max(s.near,q.distanceToPoint(t.origin));n=ee(s,e,d.resolution)}q.expandByScalar(n),!1!==t.intersectsBox(q)&&(o?function(e,i){let a=e.matrixWorld,n=e.geometry,o=n.attributes.instanceStart,s=n.attributes.instanceEnd,l=Math.min(n.instanceCount,o.count);for(let n=0;n<l;n++){X.start.fromBufferAttribute(o,n),X.end.fromBufferAttribute(s,n),X.applyMatrix4(a);let l=new V.Vector3,u=new V.Vector3;t.distanceSqToSegment(X.start,X.end,u,l),u.distanceTo(l)<.5*r&&i.push({point:u,pointOnLine:l,distance:t.origin.distanceTo(u),object:e,face:null,faceIndex:n,uv:null,uv1:null})}}(this,i):function(e,i,a){let n=i.projectionMatrix,o=e.material.resolution,s=e.matrixWorld,l=e.geometry,u=l.attributes.instanceStart,c=l.attributes.instanceEnd,d=Math.min(l.instanceCount,u.count),h=-i.near;t.at(1,K),K.w=1,K.applyMatrix4(i.matrixWorldInverse),K.applyMatrix4(n),K.multiplyScalar(1/K.w),K.x*=o.x/2,K.y*=o.y/2,K.z=0,Q.copy(K),Y.multiplyMatrices(i.matrixWorldInverse,s);for(let i=0;i<d;i++){if(W.fromBufferAttribute(u,i),H.fromBufferAttribute(c,i),W.w=1,H.w=1,W.applyMatrix4(Y),H.applyMatrix4(Y),W.z>h&&H.z>h)continue;if(W.z>h){let e=W.z-H.z,t=(W.z-h)/e;W.lerp(H,t)}else if(H.z>h){let e=H.z-W.z,t=(H.z-h)/e;H.lerp(W,t)}W.applyMatrix4(n),H.applyMatrix4(n),W.multiplyScalar(1/W.w),H.multiplyScalar(1/H.w),W.x*=o.x/2,W.y*=o.y/2,H.x*=o.x/2,H.y*=o.y/2,X.start.copy(W),X.start.z=0,X.end.copy(H),X.end.z=0;let l=X.closestPointToPointParameter(Q,!0);X.at(l,$);let d=V.MathUtils.lerp(W.z,H.z,l),f=d>=-1&&d<=1,p=Q.distanceTo($)<.5*r;if(f&&p){X.start.fromBufferAttribute(u,i),X.end.fromBufferAttribute(c,i),X.start.applyMatrix4(s),X.end.applyMatrix4(s);let r=new V.Vector3,n=new V.Vector3;t.distanceSqToSegment(X.start,X.end,n,r),a.push({point:n,pointOnLine:r,distance:t.origin.distanceTo(n),object:e,face:null,faceIndex:i,uv:null,uv1:null})}}}(this,s,i))}}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(z),this.material.uniforms.resolution.value.set(z.z,z.w))}}class er extends et{constructor(e=new I,t=new U({color:0xffffff*Math.random()})){super(e,t),this.isLine2=!0,this.type="Line2"}}function ei({color:e,width:t,opacity:r,dashed:i=!1,dashSize:n=1,gapSize:s=1,isMark:l=!1}){let u=(0,a.useMemo)(()=>new U({transparent:!0,depthWrite:!1}),[]);return(0,a.useEffect)(()=>{u.color.set(e),u.linewidth=t,u.opacity=r,u.dashed=i,u.dashSize=n,u.gapSize=s,u.needsUpdate=!0},[u,e,t,r,i,n,s]),(0,o.useFrame)(()=>{l&&(u.opacity=r*(1-(0,h.getWelcomeShare)()))}),(0,a.useEffect)(()=>()=>u.dispose(),[u]),u}function ea({strokes:e,...t}){let r=ei(t),n=(0,a.useMemo)(()=>{let t=[];for(let r of e)for(let e=0;e+1<r.length;e++)t.push(...r[e].toArray(),...r[e+1].toArray());let i=new et(new B().setPositions(new Float32Array(t)),r);return i.raycast=()=>{},i},[e,r]);return(0,a.useEffect)(()=>()=>n.geometry.dispose(),[n]),(0,i.jsx)("primitive",{object:n})}function en({path:e,project:t=y.toScene,...r}){let n=ei(r),s=(0,a.useMemo)(()=>{let e=new er(new I,n);return e.frustumCulled=!1,e.raycast=()=>{},e},[n]),l=(0,a.useRef)(null);return(0,o.useFrame)(()=>{let i=(0,x.getScaleBlend)();if(e.length<2||l.current?.path===e&&l.current.blend===i)return;l.current={path:e,blend:i};let a=new g.Vector3,n=new Float32Array(3*e.length);e.forEach((e,r)=>t(e,a,r).toArray(n,3*r)),s.geometry.dispose(),s.geometry=new I().setPositions(n),r.dashed&&s.computeLineDistances()}),(0,a.useEffect)(()=>()=>s.geometry.dispose(),[s]),e.length<2?null:(0,i.jsx)("primitive",{object:s})}var eo=e.i(51359),es=e.i(49253);let el=1/60,eu=new g.Quaternion,ec=new g.Vector3;function ed({satellite:e,isSelected:t,onClick:r,onHover:n}){let s=(0,a.useRef)(null),l=(0,a.useRef)(null),u=(0,a.useRef)({value:1}),[h,p]=(0,a.useState)(!1),{cameraMode:m}=(0,f.useView)(),_=P.categoryColors[e.category],F=(0,a.useMemo)(()=>(0,j.getSpacecraftModel)(e),[e.id]),L=(0,es.useSpacecraft)(F.file,{lite:F.isOnGlobe,detailed:t},u.current),U=t&&("earth"===m||"cupola"===m),O="SPACE_STATION"===e.category?1.5:h?1.2:1;(0,o.useFrame)(({camera:r})=>{if(!s.current||!l.current)return;let i=(0,d.getFrameDate)(),a=(0,c.getStateVector)(e,i);if(s.current.visible=null!==a&&!U,!a)return;(0,y.toScene)(a.r,s.current.position),function(e,t,r,i,a){switch(e){case"earth-pointing":return C(t,a);case"star-pointing":return A.crossVectors(S,r).normalize(),T.crossVectors(A,S).normalize(),M.copy(S),E(a);case"sun-shielded":return T.copy(r).negate(),M.set(0,1,0).cross(T),E(a);case"sun-pointing":return T.copy(r),M.set(0,1,0).cross(T),E(a);case"spinning":{let e=b(i,20);return T.copy(w),M.set(1,0,0).applyAxisAngle(T,e),E(a)}case"tumbling":return a.setFromAxisAngle(T.set(.36,.8,.48),b(i,240))}}(F.attitude,a,y.frameState.sunDirection,i,l.current.quaternion);let n=Math.max(el,Math.min(1,r.position.distanceTo(s.current.position)/2)*g.MathUtils.lerp(1,.4,(0,x.getScaleBlend)()));s.current.scale.setScalar(n*O),u.current.value=(0,v.sunlitFraction)(a.r,y.frameState.sun),L&&(!function(e){for(let t of e){let e=t.userData.sunHinge;t.parent.getWorldQuaternion(eu).invert(),ec.copy(y.frameState.sunDirection).applyQuaternion(eu),t.rotation[e]="z"===e?Math.atan2(-ec.x,ec.y):Math.atan2(ec.z,ec.y)}}(L.hinges),t&&!(0,f.isOverview)(m)&&(0,R.castSunShadowOn)(s.current.position,F.span*n*O))}),(0,a.useEffect)(()=>()=>{document.body.style.cursor="auto"},[]);let D=t&&!U||"sky"===m;return(0,i.jsxs)("group",{ref:s,visible:!1,children:[(0,i.jsxs)("group",{ref:l,onClick:e=>{e.stopPropagation(),e.delta<=6&&r()},onPointerOver:t=>{t.stopPropagation(),p(!0),document.body.style.cursor="pointer",n(e,t.nativeEvent.clientX,t.nativeEvent.clientY)},onPointerOut:()=>{p(!1),document.body.style.cursor="auto",n(null,0,0)},children:[L&&(0,i.jsx)("primitive",{object:L.root,scale:F.span/L.metres,dispose:null}),(0,i.jsx)(ep,{})]}),(0,f.isOverview)(m)&&(0,i.jsx)(ef,{color:_,isBright:h||t}),t&&(0,f.isOverview)(m)&&(0,i.jsxs)("mesh",{rotation:[Math.PI/2,0,0],raycast:()=>null,children:[(0,i.jsx)("ringGeometry",{args:[.1,.12,32]}),(0,i.jsx)("meshBasicMaterial",{color:_,transparent:!0,opacity:.9,side:g.DoubleSide})]}),D&&(0,i.jsx)(eo.SceneLabel,{position:[0,.17,0],children:(0,i.jsx)("div",{className:"bg-[rgba(0,0,0,0.8)] border border-[rgba(0,255,65,0.5)] px-2 py-1 rounded text-xs whitespace-nowrap",children:(0,i.jsx)("span",{className:"text-[#00FF41] font-mono",children:e.name})})})]})}let eh=null;function ef({color:e,isBright:t}){return(0,i.jsx)("sprite",{scale:.34,raycast:()=>null,children:(0,i.jsx)("spriteMaterial",{map:function(){if(eh)return eh;let e=document.createElement("canvas");e.width=e.height=64;let t=e.getContext("2d"),r=t.createRadialGradient(32,32,0,32,32,32);return r.addColorStop(0,"rgba(255,255,255,1)"),r.addColorStop(.4,"rgba(255,255,255,0.25)"),r.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=r,t.fillRect(0,0,64,64),eh=new g.CanvasTexture(e)}(),color:e,opacity:t?.6:.32,blending:g.AdditiveBlending,depthWrite:!1,transparent:!0})})}function ep(){return(0,i.jsxs)("mesh",{children:[(0,i.jsx)("sphereGeometry",{args:[.1,8,8]}),(0,i.jsx)("meshBasicMaterial",{transparent:!0,opacity:0,depthWrite:!1,colorWrite:!1})]})}function em({satellite:e}){let{cameraMode:t}=(0,f.useView)(),[r,n]=(0,a.useState)(d.getSimDate);(0,o.useFrame)(()=>{let e=(0,d.getFrameDate)();Math.abs(e.getTime()-r.getTime())>12e5&&n(e)});let s=(0,a.useMemo)(()=>(e.special?"GEOSTATIONARY"===e.special:e.noradId>0)?(0,c.getOrbitPath)(e,r,720):[],[e.noradId,e.special,r]);if("cupola"===t)return null;let l=!(0,f.isOverview)(t);return(0,i.jsx)(en,{path:s,color:P.categoryColors[e.category],width:l?1.2:2,opacity:l?.35:.6})}function eg({satellites:e,selectedSatellite:t,onSatelliteClick:r,onSatelliteHover:a,filters:n}){let o=t?[t]:e.filter(e=>n[e.category]);return(0,i.jsxs)(i.Fragment,{children:[t&&(0,i.jsx)(em,{satellite:t}),o.filter(e=>"MOON"!==e.special).map(e=>(0,i.jsx)(ed,{satellite:e,isSelected:t?.id===e.id,onClick:()=>r(e),onHover:a},e.id))]})}let ev=new g.Vector3(0,1,0),ex=.62*el,ey=new g.Vector3;function eS({trajectory:e,elapsed:t,isSelected:r,onClick:n,status:s}){let u=(0,a.useRef)(null),c=(0,a.useRef)(null),d=(0,a.useRef)({value:1}),[h,p]=(0,a.useState)(!1),{cameraMode:m}=(0,f.useView)(),S=(0,es.useSpacecraft)("orion",{lite:!1,detailed:!0},d.current);return(0,o.useFrame)(({camera:i})=>{if(!u.current||!c.current)return;let{r:a}=(0,l.orionStateAt)(e,t.current);u.current.position.set(...(0,l.orionScenePosition)(a,(0,v.moonPosition)((0,l.dateAtHour)(t.current))));let n=Math.max(el,Math.min(1,i.position.distanceTo(u.current.position)/2)*g.MathUtils.lerp(1,.4,(0,x.getScaleBlend)()))*(h?1.15:1);u.current.scale.setScalar(n),r&&!(0,f.isOverview)(m)&&(0,R.castSunShadowOn)(u.current.position,.62*n),d.current.value=(0,v.sunlitFraction)(a,y.frameState.sun),c.current.quaternion.setFromUnitVectors(ev,ey.copy(y.frameState.sunDirection).negate())}),(0,a.useEffect)(()=>()=>{document.body.style.cursor="auto"},[]),(0,i.jsxs)("group",{ref:u,children:[(0,i.jsxs)("group",{ref:c,visible:"earth"!==m,onClick:e=>{e.stopPropagation(),e.delta<=6&&n?.()},onPointerOver:e=>{e.stopPropagation(),p(!0),document.body.style.cursor="pointer"},onPointerOut:()=>{p(!1),document.body.style.cursor="auto"},children:[S&&(0,i.jsx)("primitive",{object:S.root,scale:.62/S.metres,dispose:null}),(0,f.isOverview)(m)&&(0,i.jsxs)("mesh",{children:[(0,i.jsx)("sphereGeometry",{args:[.2,16,16]}),(0,i.jsx)("meshBasicMaterial",{color:l.ARTEMIS_COLOR,transparent:!0,depthWrite:!1,opacity:r?.15:.06})]})]}),r&&(0,f.isOverview)(m)&&(0,i.jsxs)("mesh",{rotation:[Math.PI/2,0,0],raycast:()=>null,children:[(0,i.jsx)("ringGeometry",{args:[.22,.25,32]}),(0,i.jsx)("meshBasicMaterial",{color:l.ARTEMIS_COLOR,transparent:!0,opacity:.6,side:g.DoubleSide})]}),r&&"earth"!==m&&!("COMPLETE"===s&&(0,f.isOverview)(m))&&(0,i.jsx)(ew,{elapsed:t,status:s})]})}function ew({elapsed:e,status:t}){let[r,n]=(0,a.useState)(e.current);(0,a.useEffect)(()=>{let t=setInterval(()=>n(e.current),200);return()=>clearInterval(t)},[e]);let o=(0,l.getCurrentPhase)(r);return(0,i.jsx)(eo.SceneLabel,{position:[0,.45,0],children:(0,i.jsxs)("div",{className:"bg-[rgba(0,0,0,0.9)] border border-[rgba(68,138,255,0.5)] px-2.5 py-2 rounded text-[10px] whitespace-nowrap font-mono",children:[(0,i.jsxs)("div",{className:"flex items-center gap-1.5 mb-1",children:[(0,i.jsx)("span",{className:"text-[#448AFF] font-bold",children:"ORION MPCV"}),(0,i.jsx)("span",{className:`w-1.5 h-1.5 rounded-full bg-[#448AFF] ${"REPLAY"===t?"animate-pulse":""}`}),(0,i.jsx)("span",{className:"text-[#448AFF]",children:t})]}),(0,i.jsx)("div",{className:"text-muted-foreground",children:o.name}),(0,i.jsxs)("div",{className:"flex items-center gap-3 mt-0.5",children:[(0,i.jsxs)("span",{className:"text-foreground",children:[(0,l.getVelocity)(r).toFixed(1)," km/s"]}),(0,i.jsx)("span",{className:"text-[#448AFF]",children:(0,l.formatMET)(r)})]})]})})}function eb({point:e,label:t,sublabel:r,color:n}){let s=(0,a.useRef)(null);return(0,o.useFrame)(()=>{s.current?.position.set(...(0,l.orionScenePosition)(e.r,e.moon))}),(0,i.jsxs)("group",{ref:s,children:[(0,i.jsxs)("mesh",{raycast:()=>null,children:[(0,i.jsx)("octahedronGeometry",{args:[.06,0]}),(0,i.jsx)("meshBasicMaterial",{color:n,transparent:!0,opacity:.7})]}),(0,i.jsx)(eo.SceneLabel,{position:[0,.22,0],children:(0,i.jsxs)("div",{className:"text-center whitespace-nowrap font-mono pointer-events-none",children:[(0,i.jsx)("div",{className:"text-[10px] font-bold",style:{color:n},children:t}),(0,i.jsx)("div",{className:"text-[10px] text-muted-foreground",children:r})]})})]})}function eM({trajectory:e,elapsed:t}){let[r,n]=(0,a.useState)(()=>(0,l.trajectoryIndex)(e,t.current));(0,o.useFrame)(()=>{let i=(0,l.trajectoryIndex)(e,t.current);Math.abs(i-r)>=4&&n(i)});let s=(0,a.useCallback)((t,r)=>{let i=e.slice(t,r);return{path:i.map(e=>e.r),project:(e,t,r)=>t.set(...(0,l.orionScenePosition)(e,i[r].moon))}},[e]),u=(0,a.useMemo)(()=>s(0,r+1),[s,r]),c=(0,a.useMemo)(()=>s(r,e.length),[s,r,e]);return(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(en,{...u,color:l.ARTEMIS_COLOR,width:2.5,opacity:.9}),(0,i.jsx)(en,{...c,color:l.ARTEMIS_COLOR,width:2,opacity:.35,dashed:!0,dashSize:.4,gapSize:.3})]})}function eT({onElapsedUpdate:e,onOrionClick:t,isOrionSelected:r,isPlayback:n}){let[s,u]=(0,a.useState)(null),c=(0,a.useRef)(l.MISSION_DURATION_HOURS),h=(0,a.useRef)(0);(0,a.useEffect)(()=>{let e=!1;return(0,l.loadTrajectory)().then(t=>{e||u(t)}),()=>{e=!0}},[]),(0,a.useEffect)(()=>{if(c.current=n?0:(0,l.clampHour)((0,l.hourAtDate)(new Date)),e(c.current),n)return(0,d.setSimTimeOverride)((0,l.dateAtHour)(0)),()=>(0,d.setSimTimeOverride)(null)},[n,e]),(0,o.useFrame)((t,r)=>{if(!n||!s)return;c.current=(0,l.clampHour)(c.current+Math.min(r,.25)*l.SIM_HOURS_PER_SECOND),(0,d.setSimTimeOverride)((0,l.dateAtHour)(c.current));let i=performance.now();(i-h.current>=250||c.current===l.MISSION_DURATION_HOURS)&&(h.current=i,e(c.current))},-200);let{trueScale:p}=(0,f.useView)(),m=(0,a.useMemo)(()=>s?.reduce((e,t)=>Math.hypot(...t.r)>Math.hypot(...e.r)?t:e),[s]);return s&&m?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(eM,{trajectory:s,elapsed:c}),(0,i.jsx)(eS,{trajectory:s,elapsed:c,isSelected:r,onClick:t,status:n?"REPLAY":"COMPLETE"}),!p&&(0,i.jsx)(eb,{point:s[0],label:"DEPART",sublabel:"KSC LC-39B",color:"#00FF41"}),(0,i.jsx)(eb,{point:m,label:"LUNAR FLYBY",sublabel:`${l.PERILUNE_KM.toLocaleString("en-US")} km`,color:"#FFFFFF"}),(0,i.jsx)(eb,{point:s[s.length-1],label:"SPLASHDOWN",sublabel:"Pacific Ocean",color:"#00D4FF"})]}):null}var eA=e.i(51887);let e_={high:14,low:12},eE=55*Math.PI/180,eC=`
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
    float radius = 2.0 + altitudeKm * ${x.UNITS_PER_KM.toPrecision(8)} * uThickness;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * radius, 1.0);
  }
`,eP=`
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
`;function ej(e){let t=new Uint8Array(65160);for(let{lon:r,lat:i,prob:a}of e)t[(Math.round(i)+90)*360+(Math.round(r)+180)%360]=Math.min(255,a/60*255);let r=new g.DataTexture(t,360,181,g.RedFormat);return r.wrapS=g.RepeatWrapping,r.magFilter=g.LinearFilter,r.minFilter=g.LinearFilter,r.needsUpdate=!0,r}function eR(e,t){let r="north"===e?0:Math.PI-eE,i=new g.SphereGeometry(1,180,40,0,2*Math.PI,r,eE),{position:a,uv:n}=i.attributes;for(let e=0;e<n.count;e++)n.setY(e,.5+Math.asin(g.MathUtils.clamp(a.getY(e),-1,1))/Math.PI);let o=new g.InstancedBufferGeometry;o.index=i.index,o.setAttribute("position",a),o.setAttribute("uv",n);let s=Float32Array.from({length:t},(e,r)=>r/(t-1));return o.setAttribute("layer",new g.InstancedBufferAttribute(s,1)),o.instanceCount=t,o}function eF(){let{quality:e}=(0,f.useView)(),t=e_[e],r=(0,a.useMemo)(()=>new g.ShaderMaterial({vertexShader:eC,fragmentShader:eP,uniforms:{uProbability:{value:ej([])},uSunDirection:{value:y.frameState.sunDirection},uThickness:{value:1},uTime:{value:0},uLayerCount:{value:t},uGain:{value:11}},transparent:!0,depthWrite:!1,blending:g.AdditiveBlending,side:g.DoubleSide}),[t]),n=(0,a.useMemo)(()=>[eR("north",t),eR("south",t)],[t]);return(0,a.useEffect)(()=>{let e=!1,t=()=>(0,eA.fetchAuroraOval)().then(t=>{!e&&t&&(r.uniforms.uProbability.value.dispose(),r.uniforms.uProbability.value=ej(t.points))});t();let i=setInterval(t,6e5);return()=>{e=!0,clearInterval(i),r.uniforms.uProbability.value.dispose(),r.dispose(),n.forEach(e=>e.dispose())}},[r,n]),(0,o.useFrame)(e=>{let t=e.camera.position.length()-x.EARTH_RADIUS;r.uniforms.uGain.value=g.MathUtils.lerp(5,11,g.MathUtils.smoothstep(t,.3,3)),r.uniforms.uTime.value=e.clock.elapsedTime,r.uniforms.uThickness.value=y.frameState.atmosphereThickness}),(0,i.jsx)(i.Fragment,{children:n.map((e,t)=>(0,i.jsx)("mesh",{geometry:e,material:r,renderOrder:2,frustumCulled:!1,raycast:()=>null},t))})}var eL=e.i(23693),eU=e.i(21080);let eO=g.MathUtils.degToRad,eD=eO(89.5),ek=["earth","cupola","sky"],eB=1.5*x.EARTH_RADIUS,eI=()=>({yaw:(0,eU.startYaw)(),pitch:eU.GLOBE_PITCH,distance:eU.GLOBE_DISTANCE,fov:eU.GLOBE_FOV}),eV=eO(48),ez=eO(98);function eN(e,t){let r=[-eD,eD];if("globe"===e){let e=(0,x.getScaleBlend)();return{distance:[g.MathUtils.lerp(2.6,2.1,e),g.MathUtils.lerp(40,700,e)],fov:[45,45],pitch:r}}return"mission"===e?{distance:[.15,3],fov:[45,45],pitch:r}:ek.includes(e)?{distance:[0,0],fov:[.5,85],pitch:r}:t?.kind==="moon"?{distance:[1.35*x.MOON_RADIUS,60],fov:[45,45],pitch:r}:{distance:[Math.min(.005,(t?.size??0)*.7),1.5],fov:[30,70],pitch:r}}let eG=e=>({position:e.position.clone(),rotation:e.rotation.clone(),subject:e.subject.clone(),fov:e.fov}),eW=new g.Vector3(0,1,0),eH=new g.Vector3,eK=new g.Quaternion,eQ=new g.Vector3,eY=new g.Vector3,eX=new g.Vector3,e$=new g.Vector3,eq=new g.Matrix4,eZ=new g.Vector3,eJ=new g.Quaternion;function e0(e,t){e$.crossVectors(t,e).normalize(),eX.crossVectors(e,e$).normalize(),eK.setFromRotationMatrix(eq.makeBasis(eX,e,e$))}let e1=eO(5),e2=1,e3=null;function e4(e,t){if("globe"===e)return eH.set(0,0,0),eK.identity(),!0;if("mission"===e){let e=e3??=(0,l.getTrajectory)()?.reduce((e,{r:t})=>Math.hypot(...t)>Math.hypot(...e)?t:e,[0,0,0])??null;return!!e&&((0,y.toScene)(e,eH).multiplyScalar(.46),eK.identity(),!0)}if("sky"===e){let e=(0,eL.getObserver)();if(!e)return!1;let[t,r,i]=(0,c.observerEci)(e.lat,e.lon,(0,d.getFrameDate)(),1);return eY.set(t,i,-r),eH.copy(eY).multiplyScalar(x.EARTH_RADIUS+4e-4),e0(eY,eW),!0}let r=t?.getState((0,d.getFrameDate)());return!!t&&!!r&&((0,y.toScene)(r.r,eH),"earth"===e&&"moon"===t.kind?(eQ.copy(eH).normalize().negate(),eY.copy(eQ).multiplyScalar(Math.sin(e1)),e$.crossVectors(eW,eQ).normalize(),eY.addScaledVector(eX.crossVectors(eQ,e$),Math.cos(e1)).normalize(),eH.addScaledVector(eY,1.02*x.MOON_RADIUS),e0(eY,eQ)):"orbit"===e&&"satellite"!==t.kind?eK.identity():C(r,eK),!0)}function e5(e,t,r){let i=Math.cos(t.pitch);eQ.set(i*Math.cos(t.yaw),Math.sin(t.pitch),i*Math.sin(t.yaw)).applyQuaternion(eK),eY.copy(eW).applyQuaternion(eK),r.rotation.setFromRotationMatrix(eq.lookAt(eZ,eQ,eY)),r.position.copy(eH);let a="mission"===e?eH.length()/.46*Math.max(1,1.3/e2):1;ek.includes(e)||r.position.addScaledVector(eQ,-t.distance*a),"ride"===e&&r.position.addScaledVector(eY,.12*t.distance);let n=x.EARTH_RADIUS+4e-4;r.position.length()<n&&r.position.setLength(n),r.subject.copy(r.position).addScaledVector(eQ,ek.includes(e)?.3:t.distance*a),r.fov=t.fov}let e8=new g.Vector3,e6=new g.Vector3,e9=new g.Quaternion,e7=eO(6);function te({focus:e}){let{camera:t,gl:r}=(0,s.useThree)(),i=(0,a.useRef)(new Map),n=(0,a.useRef)(null),u=(0,a.useRef)(null),c=(0,a.useRef)({position:new g.Vector3,rotation:new g.Quaternion,subject:new g.Vector3,fov:45}),d=(0,a.useRef)(e);return d.current=e,(0,a.useEffect)(()=>{let e=r.domElement,t=new Map;e.style.touchAction="none";let a=()=>n.current?i.current.get(n.current.key)?.goal:void 0,o=(t,r)=>{let i=a();if(!i||!n.current)return;let{mode:o}=n.current;if(ek.includes(o)){let a=eO(i.fov)/e.clientHeight;i.yaw-=t*a,i.pitch+=r*a}else{let a=2*Math.PI/e.clientHeight;i.yaw+=t*a,i.pitch-=r*a}let[s,l]=eN(o,n.current.focus).pitch;i.pitch=g.MathUtils.clamp(i.pitch,s,l)},s=e=>{let t,r=a();if(!r||!n.current)return;let i=eN(n.current.mode,n.current.focus);(t=n.current.mode,ek.includes(t))?r.fov=g.MathUtils.clamp(r.fov*e,...i.fov):r.distance=g.MathUtils.clamp(r.distance*e,...i.distance)},l=()=>{let[e,r]=[...t.values()];return Math.hypot(e.x-r.x,e.y-r.y)},u=r=>{t.set(r.pointerId,{x:r.clientX,y:r.clientY}),e.setPointerCapture(r.pointerId)},c=e=>{let r=t.get(e.pointerId);if(!r)return;let i=2===t.size?l():0;t.set(e.pointerId,{x:e.clientX,y:e.clientY}),1===t.size?o(e.clientX-r.x,e.clientY-r.y):2===t.size&&s(i/Math.max(1,l()))},d=e=>{t.delete(e.pointerId)},h=e=>{e.preventDefault();let t=e.deltaMode===WheelEvent.DOM_DELTA_LINE?33*e.deltaY:e.deltaY;s(Math.exp(g.MathUtils.clamp(t,-250,250)*(e.ctrlKey?.01:.0012)))},f=t=>{if(t.target!==document.body||t.metaKey||t.ctrlKey||t.altKey)return;let r=e7/(2*Math.PI)*e.clientHeight,i={ArrowLeft:()=>o(r,0),ArrowRight:()=>o(-r,0),ArrowUp:()=>o(0,r),ArrowDown:()=>o(0,-r),"+":()=>s(.85),"=":()=>s(.85),"-":()=>s(1/.85)}[t.key];i&&(t.preventDefault(),i())};return e.addEventListener("pointerdown",u),e.addEventListener("pointermove",c),e.addEventListener("pointerup",d),e.addEventListener("pointercancel",d),e.addEventListener("wheel",h,{passive:!1}),window.addEventListener("keydown",f),()=>{e.removeEventListener("pointerdown",u),e.removeEventListener("pointermove",c),e.removeEventListener("pointerup",d),e.removeEventListener("pointercancel",d),e.removeEventListener("wheel",h),window.removeEventListener("keydown",f)}},[r]),(0,o.useFrame)(({size:e},r)=>{var a,o,s,p,m,S,w,b,M;let T,A,_,E;e2=e.width/e.height;let C=(0,f.getView)(),P=C.cameraMode;e4(P,d.current)||e4(P="globe",null);let j=(0,f.isOverview)(P)||"sky"===P?null:d.current,R=`${P}:${j?.id??""}`;n.current?.key!==R&&(a=R,o=P,s=j,p=C.reducedMotion,(T=null===n.current)&&(m=o,S=s,e4("globe",null),e5("globe",eI(),c.current),e4(m,S)),A=eG(c.current),_=function(e,t,r){switch(e){case"globe":return eI();case"mission":return{yaw:Math.atan2(eH.z,eH.x)+function(){let[e,,t]=(0,v.eciToSceneAxes)((0,v.sunPosition)(l.MISSION_START));return eH.z*e-eH.x*t>0?1:-1}()*(Math.PI/2),pitch:eO(-32),distance:1.45,fov:45};case"orbit":let i;if(t?.kind==="moon")return{yaw:Math.atan2(y.frameState.sunDirection.z,y.frameState.sunDirection.x)+Math.PI+.7,pitch:eO(-8),distance:2.4,fov:45};return{yaw:(eQ.copy(y.frameState.sunDirection).applyQuaternion(eJ.clone().copy(eK).invert()),Math.atan2(eQ.z,eQ.x)+Math.PI+(t?.kind==="deep-space"&&"orion"!==t.id?ez:eV)),pitch:eO(t?.kind==="deep-space"?-14:-20),distance:(i=t?.size??0)*(i>.012?1.05:1.75),fov:45};case"ride":return{yaw:0,pitch:eO(-11),distance:Math.min(.011,(t?.size??0)*2.2),fov:60};case"earth":if(t?.kind==="moon")return{yaw:0,pitch:eO(-3),distance:0,fov:26};if(r<eB)return{yaw:0,pitch:-Math.acos(x.EARTH_RADIUS/r)-eO(12),distance:0,fov:60};return{yaw:0,pitch:-eD,distance:0,fov:g.MathUtils.clamp(g.MathUtils.radToDeg(3*Math.asin(x.EARTH_RADIUS/r)),1,60)};case"cupola":return{yaw:0,pitch:eO(-48),distance:0,fov:72};case"sky":return{yaw:((0,eL.getObserver)()?.lat??0)>=0?Math.PI:0,pitch:eO(24),distance:0,fov:65}}}(o,s,eH.length()),"globe"!==o||T||(_.yaw=Math.atan2(-A.position.z,-A.position.x),_.distance=i.current.get(a)?.goal.distance??eU.GLOBE_DISTANCE),i.current.set(a,{goal:{..._},current:{..._}}),n.current={key:a,mode:o,focus:s},E=T&&"globe"===o,u.current=p||E?null:{from:A,elapsed:0});let{goal:F,current:L}=i.current.get(R),U=eN(P,j);F.distance=g.MathUtils.clamp(F.distance,...U.distance);let O=1-Math.exp(-(6*r));L.yaw+=(F.yaw-L.yaw)*O,L.pitch+=(F.pitch-L.pitch)*O,L.fov+=(F.fov-L.fov)*O,L.distance*=Math.pow(F.distance/Math.max(L.distance,1e-6),O)||0;let D={width:window.innerWidth,height:window.innerHeight},{distance:k,shiftX:B,shiftY:I}=(0,eU.frameEarth)(e,D,(0,h.getWelcomeShare)(),L.distance);if(e5(P,"globe"===P?{...L,distance:k}:L,c.current),u.current){u.current.elapsed+=Math.min(r,.05);let e=u.current.elapsed/2.4;if(e>=1)u.current=null;else{let t,r,i,a;w=u.current.from,b=eG(c.current),M=c.current,t=w.position.length(),r=b.position.length(),e8.copy(w.position).divideScalar(t),e6.copy(b.position).divideScalar(r),i=r<t,a=(0,h.ease)(Math.min(1,i?1.35*e:Math.max(0,1.35*e-.35))),e9.setFromUnitVectors(e8,e6),M.position.copy(e8).applyQuaternion(eJ.clone().slerp(e9,a)).multiplyScalar(Math.exp(g.MathUtils.lerp(Math.log(t),Math.log(r),(0,h.ease)(e)))),M.subject.lerpVectors(w.subject,b.subject,(0,h.ease)(e)),eY.copy(eW).applyQuaternion(w.rotation).lerp(e$.copy(eW).applyQuaternion(b.rotation),(0,h.ease)(e)),M.rotation.setFromRotationMatrix(eq.lookAt(M.position,M.subject,eY)),M.fov=g.MathUtils.lerp(w.fov,b.fov,(0,h.ease)(e))}}B||I?t.setViewOffset(e.width,e.height,-B,-I,e.width,e.height):t.clearViewOffset(),function(e,r){t.position.copy(c.current.position),t.quaternion.copy(c.current.rotation),t.fov=c.current.fov;let i=t.position.length()-x.EARTH_RADIUS,a=ek.includes(e)?1/0:t.position.distanceTo(eH),n="earth"===e&&r?.kind==="moon"?.02:.1;t.near=g.MathUtils.clamp(Math.min(.25*i,.08*a),8e-5,n),t.updateProjectionMatrix(),t.updateMatrixWorld()}(P,j)},-50),null}var tt=e.i(98531),tr=e.i(50809);let ti=Object.keys(P.categoryColors),ta=`
  uniform sampler2D uPositionA;
  uniform sampler2D uVelocityA;
  uniform sampler2D uPositionB;
  uniform sampler2D uVelocityB;
  uniform float uPhase;       // 0 at keyframe A, 1 at keyframe B
  uniform float uSpanSeconds;
  uniform float uScaleBlend;
  ${x.SCALE_GLSL}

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
`,tn=`
  attribute float satIndex;
  attribute float category;
  attribute float starlink;
  uniform vec3 uColors[${ti.length}];
  uniform float uShown[${ti.length}];
  uniform vec3 uSunDirection;
  uniform float uStarlinkMode;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying vec4 vColor;
  ${ta}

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
`,to=`
  varying vec4 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor.rgb, vColor.a * (1.0 - smoothstep(0.45, 1.0, r)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`,ts=`
  attribute float satIndex;
  varying float vAlpha;
  ${ta}
  void main() {
    vec4 km = satelliteKm(satIndex);
    vAlpha = km.w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(toScene(km.xyz), 1.0);
  }
`,tl=`
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    if (vAlpha < 1.0) discard;
    gl_FragColor = vec4(vec3(0.31, 0.76, 0.97) * uOpacity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;class tu{worker;frames=[];isWaiting=!1;linksComputedAt=-1/0;wantsLinks=!1;onLinks=()=>{};constructor(t,r){this.worker=e.r(49098)(Worker,{type:"module"});const i=Uint32Array.from(t.flatMap((e,t)=>(0,tr.isStarlink)(e.name)&&e.noradId>=tr.FIRST_LASER_NORAD_ID?[t]:[]));this.send({type:"load",lines:t.map(e=>[e.line1,e.line2]),laserSats:i,texelCount:r}),this.worker.onmessage=({data:e})=>{this.isWaiting=!1,this.frames.push(e),e.links&&(this.linksComputedAt=e.ms,this.onLinks(e.links))}}send(e){this.worker.postMessage(e)}at(e,t){let{frames:r}=this;for(;r.length>2&&r[1].ms<=e;)r.shift();let i=r[r.length-1],a=!i||e<r[0].ms||e>i.ms+3*t;return!this.isWaiting&&(a?(r.length=0,this.request(Math.floor(e/t)*t)):i.ms<e+1.5*t&&this.request(i.ms+t)),r.length>=2?[r[0],r[1]]:null}request(e){this.isWaiting=!0;let t=this.wantsLinks&&Math.abs(e-this.linksComputedAt)>12e4;this.send({type:"keyframe",ms:e,withLinks:t})}dispose(){this.worker.terminate()}}let tc=new g.Vector3,td=new g.Vector3,th=e=>{let t=new g.DataTexture(e,128,e.length/4/128,g.RGBAFormat,g.FloatType);return t.needsUpdate=!0,t};function tf({catalog:e,filters:t,isStarlinkMode:r,matches:n,isAnySelected:l,picker:c}){let{entries:h}=e,{camera:p,gl:m}=(0,s.useThree)(),v=(0,s.useThree)(e=>e.viewport.dpr),{cameraMode:S,showCatalog:w}=(0,f.useView)(),b=(0,a.useRef)(null),M=128*Math.ceil(h.length/128),T=(0,a.useMemo)(()=>h.map(e=>(0,tr.isStarlink)(e.name)),[h]),A=(0,a.useMemo)(()=>{let e=th(new Float32Array(4*M));return{uPositionA:{value:e},uVelocityA:{value:e},uPositionB:{value:e},uVelocityB:{value:e},uPhase:{value:0},uSpanSeconds:{value:1},uScaleBlend:{value:0}}},[M]),_=(0,a.useMemo)(()=>{let e=new g.BufferGeometry,t=h.length;e.setAttribute("position",new g.BufferAttribute(new Float32Array(3*t),3)),e.setAttribute("satIndex",new g.BufferAttribute(Float32Array.from({length:t},(e,t)=>t),1)),e.setAttribute("category",new g.BufferAttribute(Float32Array.from(h,e=>ti.indexOf(e.category)),1)),e.setAttribute("starlink",new g.BufferAttribute(Float32Array.from(T,e=>+!!e),1));let r=new g.ShaderMaterial({vertexShader:tn,fragmentShader:to,uniforms:{...A,uColors:{value:ti.map(e=>new g.Color(P.categoryColors[e]))},uShown:{value:ti.map(()=>1)},uSunDirection:{value:y.frameState.sunDirection},uStarlinkMode:{value:0},uPixelRatio:{value:1},uOpacity:{value:.6}},transparent:!0,depthWrite:!1}),i=new g.Points(e,r);return i.frustumCulled=!1,i.raycast=()=>{},i.renderOrder=3,i},[h,T,A]),E=(0,a.useMemo)(()=>{let e=new g.ShaderMaterial({vertexShader:ts,fragmentShader:tl,uniforms:{...A,uOpacity:{value:.13}},transparent:!0,depthWrite:!1,blending:g.AdditiveBlending}),t=new g.LineSegments(new g.BufferGeometry,e);return t.frustumCulled=!1,t.raycast=()=>{},t.renderOrder=3,t},[A]);(0,a.useEffect)(()=>{_.geometry.setIndex(n?[...n]:null)},[_,n]),(0,a.useEffect)(()=>{_.material.uniforms.uShown.value=ti.map(e=>+!!t[e]),_.material.uniforms.uStarlinkMode.value=+!!r,_.material.uniforms.uPixelRatio.value=v},[_,t,r,v]);let C=l&&(0,f.isOverview)(S)?.22:.6,j=(0,a.useRef)(null),R=(0,a.useRef)(new Map),F=(0,a.useRef)(null);(0,a.useEffect)(()=>{let e=new tu(h,M);e.onLinks=e=>{let t=new g.BufferGeometry;t.setAttribute("position",new g.BufferAttribute(new Float32Array(3*e.length),3)),t.setAttribute("satIndex",new g.BufferAttribute(Float32Array.from(e),1)),E.geometry.dispose(),E.geometry=t},j.current=e;let t=R.current;return()=>{e.dispose(),(0,tt.publishKeyframes)(h,null),j.current=null,F.current=null,t.forEach(e=>e.forEach(e=>e.dispose())),t.clear()}},[h,M,E]),(0,a.useEffect)(()=>()=>{_.geometry.dispose(),_.material.dispose()},[_]),(0,a.useEffect)(()=>()=>{E.geometry.dispose(),E.material.dispose()},[E]);let L=w||r;return(0,o.useFrame)(({camera:t,size:i})=>{let a;if(!b.current||!j.current)return;let n=(0,d.getFrameDate)().getTime(),o=(0,u.isCatalogUsable)(e,n);j.current.wantsLinks=r;let s=o?j.current.at(n,((a=(0,d.getClockSnapshot)().rate)>=1e3?300:a>=10?120:30)*1e3):null;if((0,tt.publishKeyframes)(h,s),b.current.visible=L&&null!==s,!L||!s){F.current=null;return}let l=Math.tan(g.MathUtils.degToRad(t.fov/2)),c=Math.min(1,x.EARTH_RADIUS/t.position.length()/l*(i.height/2)/130)**1.6;_.material.uniforms.uOpacity.value=C*g.MathUtils.lerp(.35,1,y.frameState.skyDarkness)*c;let f=e=>{let t=R.current.get(e);return t||(t=[th(e.positions),th(e.velocities)],R.current.set(e,t)),t},[p,m]=s;for(let[e,t]of([A.uPositionA.value,A.uVelocityA.value]=f(p),[A.uPositionB.value,A.uVelocityB.value]=f(m),R.current))e!==p&&e!==m&&(t.forEach(e=>e.dispose()),R.current.delete(e));let v=g.MathUtils.clamp((n-p.ms)/(m.ms-p.ms),0,1);A.uPhase.value=v,A.uSpanSeconds.value=(m.ms-p.ms)/1e3,A.uScaleBlend.value=(0,x.getScaleBlend)(),E.visible=r,F.current={pair:s,phase:v}}),(0,a.useEffect)(()=>{let e=e=>(null===n||n.has(e))&&(r&&T[e]||w&&t[h[e].category]);return c.current={pick:(t,r,i)=>{if(!F.current)return null;let a=function(e,t,r,i,a){let{pair:n,phase:o,isShown:s,camera:l,canvas:u}=a,c=u.getBoundingClientRect(),d=(0,tt.readPositions)(n,o),h=[0,0,0],f=-1,p=i;for(let i=0;i<e;i++){if(!s(i)||!d(i,h))continue;let[e,a,n]=h,o=Math.hypot(e,a,n);if(tc.set(e,n,-a).multiplyScalar((0,x.sceneRadius)(o)/o),td.copy(tc).project(l),td.z>1||td.z<-1)continue;let u=Math.hypot(c.left+(td.x+1)/2*c.width-t,c.top+(1-td.y)/2*c.height-r);u<p&&!(0,eo.isBehindEarth)(l.position,tc)&&(p=u,f=i)}return f}(h.length,t,r,i,{...F.current,isShown:e,camera:p,canvas:m.domElement});return a<0?null:h[a]}},()=>{c.current=null}},[c,h,T,n,t,r,w,p,m]),(0,i.jsxs)("group",{ref:b,visible:!1,children:[(0,i.jsx)("primitive",{object:_}),(0,i.jsx)("primitive",{object:E})]})}var tp=e.i(12823);let tm=["N","NE","E","SE","S","SW","W","NW"],tg=new g.Vector3(0,1,0);function tv(){let e=(0,a.useRef)(null),{cameraMode:t}=(0,f.useView)();return((0,o.useFrame)(({camera:t})=>{if(!e.current)return;let r=t.position.clone().normalize(),i=new g.Vector3().crossVectors(tg,r).normalize(),a=new g.Vector3().crossVectors(r,i);e.current.position.copy(t.position),e.current.quaternion.setFromRotationMatrix(new g.Matrix4().makeBasis(a,r,i))}),"sky"!==t)?null:(0,i.jsx)("group",{ref:e,children:tm.map((e,t)=>{let r=t/tm.length*2*Math.PI;return(0,i.jsx)(eo.SceneLabel,{position:[.02*Math.cos(r),4e-4,.02*Math.sin(r)],children:(0,i.jsx)("span",{className:`font-mono text-sm pointer-events-none ${"N"===e?"text-[#FF6B6B]":"text-[#00FF41]"}`,children:e})},e)})})}let tx=[{radius:2.03,color:"#00FFFF",opacity:.12},{radius:2.08,color:"#00AAFF",opacity:.06},{radius:2.18,color:"#004488",opacity:.04}];function ty(){let e=(0,a.useMemo)(()=>{let e=new g.CanvasTexture(function(){let e=document.createElement("canvas");e.width=1024,e.height=512;let t=e.getContext("2d");t.fillStyle="#050a12",t.fillRect(0,0,1024,512);let r=137,i=()=>(r=16807*r%0x7fffffff)/0x7fffffff;for(let e of[{cx:.15,cy:.45,rx:.18,ry:.14},{cx:.85,cy:.5,rx:.12,ry:.16},{cx:.48,cy:.55,rx:.1,ry:.12},{cx:.45,cy:.35,rx:.08,ry:.1},{cx:.1,cy:.6,rx:.14,ry:.1},{cx:.7,cy:.4,rx:.09,ry:.08},{cx:.25,cy:.3,rx:.11,ry:.09},{cx:.6,cy:.7,rx:.13,ry:.08}]){let r=1024*e.cx,i=512*e.cy,a=1024*e.rx,n=512*e.ry;t.save(),t.translate(r,i),t.scale(1,n/a);let o=t.createRadialGradient(0,0,0,0,0,a);o.addColorStop(0,"rgba(8,22,42,0.9)"),o.addColorStop(.4,"rgba(6,18,35,0.6)"),o.addColorStop(1,"transparent"),t.fillStyle=o,t.beginPath(),t.arc(0,0,a,0,2*Math.PI),t.fill(),t.restore()}for(let e=0;e<120;e++){let e=1024*i(),r=512*i(),a=8+20*i(),n=t.createRadialGradient(e,r,0,e,r,a),o=Math.floor(30+25*i()),s=Math.floor(12+10*i());n.addColorStop(0,`rgba(${Math.floor(4+4*i())},${s},${o},${.3+.25*i()})`),n.addColorStop(1,"transparent"),t.fillStyle=n,t.beginPath(),t.arc(e,r,a,0,2*Math.PI),t.fill()}let a=t.getImageData(0,0,1024,512),n=a.data;for(let e=0;e<n.length;e+=4){let t=(i()-.5)*6;n[e]=Math.max(0,Math.min(255,n[e]+.5*t)),n[e+1]=Math.max(0,Math.min(255,n[e+1]+.7*t)),n[e+2]=Math.max(0,Math.min(255,n[e+2]+1.2*t))}return t.putImageData(a,0,0),e}());return e.colorSpace=g.SRGBColorSpace,e},[]);(0,a.useEffect)(()=>()=>e.dispose(),[e]);let t=(0,a.useRef)(!0);return(0,o.useFrame)(()=>{t.current||(0,h.reportLoaded)("globe"),t.current=!1}),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsxs)("mesh",{children:[(0,i.jsx)("sphereGeometry",{args:[2,128,128]}),(0,i.jsx)("meshStandardMaterial",{map:e,roughness:.85,metalness:.15})]}),tx.map(({radius:e,color:t,opacity:r})=>(0,i.jsxs)("mesh",{raycast:()=>null,children:[(0,i.jsx)("sphereGeometry",{args:[e,64,64]}),(0,i.jsx)("meshBasicMaterial",{color:t,transparent:!0,opacity:r,side:g.BackSide,depthWrite:!1})]},e))]})}var tS=e.i(32636);let[tw,tb]=[108,88],[tM,tT]=[-4,4.5],tA=`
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
`,tE=(e,t)=>e+Math.random()*(t-e),tC=(e,t)=>new g.Vector3(...(0,v.eciToSceneAxes)((0,v.j2000ToEci)((0,tS.radiantOn)(e,t),t)));function tP(){let e=new g.InstancedBufferGeometry;return e.setAttribute("position",new g.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3)),e.setIndex([0,1,2,0,2,3]),e.setAttribute("aStart",new g.InstancedBufferAttribute(new Float32Array(30),3)),e.setAttribute("aPath",new g.InstancedBufferAttribute(new Float32Array(30),3)),e.setAttribute("aLook",new g.InstancedBufferAttribute(new Float32Array(40).fill(-1),4)),e.instanceCount=10,e}function tj({sources:e}){let t=(0,a.useMemo)(tP,[]),r=(0,a.useMemo)(()=>new g.ShaderMaterial({vertexShader:tA,fragmentShader:t_,uniforms:{uTime:{value:0},uScreen:{value:new g.Vector2(1,1)},uPixelRatio:{value:1}},blending:g.AdditiveBlending,transparent:!0,depthWrite:!1,side:g.DoubleSide}),[]),n=(0,a.useRef)({at:0,slot:0});return(0,a.useEffect)(()=>()=>{t.dispose(),r.dispose()},[t,r]),(0,o.useFrame)(({camera:i,clock:a,gl:o})=>{let s=a.elapsedTime;if(r.uniforms.uTime.value=s,r.uniforms.uPixelRatio.value=o.getPixelRatio(),o.getDrawingBufferSize(r.uniforms.uScreen.value),s<n.current.at||y.frameState.skyDarkness<.45)return;let l=function(e,t,r){let i,a=e.getWorldDirection(new g.Vector3).addScaledVector(new g.Vector3().randomDirection(),.75).normalize(),n=a.dot(t);if(n<.12)return null;let o=(tw+tb)/2,s=x.EARTH_RADIUS/x.UNITS_PER_KM,l=Math.sqrt((s*n)**2+2*s*o+o**2)-s*n,u=e.position.clone().addScaledVector(a,l*x.UNITS_PER_KM),{direction:c,speedKmS:d,populationIndex:h}=function(e,t){let r=e.map(e=>({source:e,chance:e.weight*e.direction.dot(t)})).filter(({source:e})=>e.direction.dot(t)>.08);if(0===r.length||.3>Math.random()){let e;return 0>(e=new g.Vector3().randomDirection()).dot(t)&&e.negate(),{direction:e,speedKmS:tE(12,70),populationIndex:3,weight:1}}let i=Math.random()*r.reduce((e,{chance:t})=>e+t,0);return(r.find(({chance:e})=>(i-=e)<=0)??r[0]).source}(r,t),f=Math.min(2.4,(tw-tb)/Math.max(.08,c.dot(t))/d),p=c.clone().multiplyScalar(-d*f*x.UNITS_PER_KM),m=.12+.18*Math.random();return{start:u.addScaledVector(p,-.5),path:p,seconds:f,brightness:(i=Math.max(tM,tT+Math.log(1-Math.random())/Math.log(h)),Math.min(6,Math.max(.35,10**(-.22*(i-2.6))))),trail:Math.min(.8,m/f)}}(i,i.position.clone().normalize(),e);if(!l)return;let{slot:u}=n.current;n.current={at:s+tE(1.2,5.5),slot:(u+1)%10};let{aStart:c,aPath:d,aLook:h}=t.attributes;for(let e of(c.setXYZ(u,...l.start.toArray()),d.setXYZ(u,...l.path.toArray()),h.setXYZW(u,s,l.seconds,l.brightness*y.frameState.skyDarkness,l.trail),[c,d,h]))e.needsUpdate=!0}),(0,i.jsx)("mesh",{geometry:t,material:r,renderOrder:40,frustumCulled:!1,raycast:()=>null})}function tR({showers:e,date:t}){let r=(0,a.useRef)(null);return(0,o.useFrame)(({camera:e})=>{r.current?.position.copy(e.position)}),(0,i.jsx)("group",{ref:r,children:e.map(e=>(0,i.jsx)(eo.SceneLabel,{position:tC(e,t).multiplyScalar(900).toArray(),children:(0,i.jsxs)("div",{className:"flex flex-col items-center font-mono text-[10px] text-[#a9d2ff] whitespace-nowrap",children:[(0,i.jsx)("span",{className:"text-sm leading-none","aria-hidden":!0,children:"✶"}),(0,i.jsxs)("span",{className:"opacity-80",children:[e.name," come from here"]})]})},e.id))})}function tF(){let{cameraMode:e,showMeteors:t,reducedMotion:r}=(0,f.useView)(),n="sky"===e&&t,[s,l]=(0,a.useState)(()=>(0,d.getFrameDate)());(0,o.useFrame)(()=>{let e=(0,d.getFrameDate)();n&&Math.abs(e.getTime()-s.getTime())>3e5&&l(e)});let u=(0,a.useMemo)(()=>n?(0,tS.activeShowers)(s):[],[n,s]),c=(0,a.useMemo)(()=>u.map(e=>({direction:tC(e,s),speedKmS:e.speedKmS,populationIndex:e.populationIndex,weight:(({hourlyRate:e})=>Math.sqrt(e??1))(e)})),[u,s]);return n?(0,i.jsxs)(i.Fragment,{children:[!r&&(0,i.jsx)(tj,{sources:c}),(0,i.jsx)(tR,{showers:u,date:s})]}):null}let tL=new g.Color("#3a1408"),tU=new g.Color("#ffffff");function tO({isSelected:e,onClick:t}){let r=(0,a.useRef)(null),n=(0,a.useRef)(null),s=(0,a.useRef)(null),[l,u]=(0,a.useState)(!1),{cameraMode:c}=(0,f.useView)(),[h,p]=(0,a.useState)(0),m=(0,a.useMemo)(()=>{let e=new g.TextureLoader().load("/moon-texture.jpg");return e.colorSpace=g.SRGBColorSpace,e.anisotropy=8,e},[]);(0,a.useEffect)(()=>()=>m.dispose(),[m]),(0,o.useFrame)(()=>{let t=(0,d.getFrameDate)(),i=(0,v.moonPosition)(t);if(r.current&&(0,y.toScene)(i,r.current.position),n.current){var a;let{pole:e,primeMeridian:r}=(0,v.moonAxes)(t);a=n.current.quaternion,T.set(...(0,v.eciToSceneAxes)(e)).normalize(),M.set(...(0,v.eciToSceneAxes)(r)),E(a)}s.current?.color.lerpColors(tL,tU,(0,v.sunlitFraction)(i,y.frameState.sun));let o=Math.floor(t.getTime()/864e5);e&&o!==h&&p(o)});let S=(0,a.useMemo)(()=>{var e;return h?(e=new Date(864e5*h),Array.from({length:181},(t,r)=>(0,v.moonPosition)(new Date(e.getTime()+(r/180-.5)*2360448e3)))):[]},[h]),w=(0,f.isOverview)(c);return(0,i.jsxs)(i.Fragment,{children:[e&&"earth"!==c&&(0,i.jsx)(en,{path:S,color:"#AAAAAA",width:1.5,opacity:.5}),(0,i.jsxs)("group",{ref:r,children:[(0,i.jsxs)("mesh",{ref:n,onClick:e=>{e.stopPropagation(),e.delta<=6&&t()},onPointerOver:e=>{e.stopPropagation(),u(!0),document.body.style.cursor="pointer"},onPointerOut:()=>{u(!1),document.body.style.cursor="auto"},children:[(0,i.jsx)("sphereGeometry",{args:[x.MOON_RADIUS,96,96]}),(0,i.jsx)("meshLambertMaterial",{ref:s,map:m})]}),w&&(0,i.jsxs)("mesh",{raycast:()=>null,children:[(0,i.jsx)("sphereGeometry",{args:[1.1*x.MOON_RADIUS,32,32]}),(0,i.jsx)("meshBasicMaterial",{color:"#ffffff",transparent:!0,opacity:e||l?.18:.03,side:g.BackSide,depthWrite:!1})]}),(e||l||"sky"===c)&&(0,i.jsx)(eo.SceneLabel,{position:[0,1.6*x.MOON_RADIUS,0],children:(0,i.jsx)("div",{className:"bg-[rgba(0,0,0,0.8)] border border-[rgba(136,136,136,0.5)] px-2 py-1 rounded text-xs whitespace-nowrap",children:(0,i.jsx)("span",{className:"text-[#cccccc] font-mono",children:"MOON"})})})]})]})}var tD=e.i(58249);let tk=[{name:"LEO",fullName:"Low Earth Orbit",ringAltitudeKm:x.LEO_MAX_ALT_KM,color:"#00FF41",altitude:"160 - 2,000 km",period:"88 - 127 min",uses:"ISS, Imaging, Starlink, Internet",examples:"ISS, Hubble, Starlink"},{name:"MEO",fullName:"Medium Earth Orbit",ringAltitudeKm:x.GPS_ALT_KM,color:"#00D4FF",altitude:"2,000 - 35,786 km",period:"2 - 24 hours",uses:"Navigation (GPS, Galileo, GLONASS)",examples:"GPS, Galileo, GLONASS"},{name:"GEO",fullName:"Geostationary Orbit",ringAltitudeKm:x.GEO_ALT_KM,color:"#FFB300",altitude:"35,786 km",period:"24 hours (stationary)",uses:"Weather, Television, Telecom",examples:"GOES, DirecTV, Intelsat"}],tB=tk.map(e=>{var t;return t=x.EARTH_RADIUS_KM+e.ringAltitudeKm,Array.from({length:181},(e,r)=>{let i=r/180*2*Math.PI;return[t*Math.cos(i),t*Math.sin(i),0]})}),tI=new g.Vector3;function tV({zone:e,ring:t,hasLabel:r,isOpen:n,onToggle:s}){let l=(0,a.useRef)(null);return(0,o.useFrame)(({camera:t})=>{l.current&&(tI.setFromMatrixColumn(t.matrixWorld,0).setY(0).normalize(),l.current.position.copy(tI).multiplyScalar((0,x.sceneRadius)(x.EARTH_RADIUS_KM+e.ringAltitudeKm)+.15))}),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(en,{path:t,color:e.color,width:n?2:1,opacity:n?.45:.2,dashed:!0,dashSize:.15,gapSize:.1,isMark:!0}),r&&(0,i.jsxs)("group",{ref:l,children:[(0,i.jsx)(eo.SceneLabel,{position:[0,.15,0],children:(0,i.jsx)("button",{onClick:s,"aria-expanded":n,className:`pointer-events-auto text-xs font-mono px-2 py-1 rounded transition-all cursor-pointer ${n?"bg-[rgba(0,0,0,0.9)] border opacity-100":"bg-[rgba(0,0,0,0.6)] border border-transparent opacity-70 hover:opacity-100"}`,style:{color:e.color,borderColor:n?e.color:"transparent"},children:e.name})}),n&&(0,i.jsx)(eo.SceneLabel,{position:[0,-.5,0],children:(0,i.jsx)(tz,{zone:e,onClose:s})})]})]})}function tz({zone:e,onClose:t}){return(0,i.jsxs)("div",{className:"pointer-events-auto bg-[rgba(0,0,0,0.95)] border rounded-lg p-3 w-56 text-xs font-mono",style:{borderColor:e.color},children:[(0,i.jsxs)("div",{className:"flex items-center justify-between mb-2 pb-2 border-b",style:{borderColor:`${e.color}40`},children:[(0,i.jsx)("span",{style:{color:e.color},className:"font-bold",children:e.fullName}),(0,i.jsx)("button",{onClick:t,"aria-label":"Close",className:"text-muted-foreground hover:text-foreground",children:"[x]"})]}),(0,i.jsxs)("div",{className:"space-y-1.5 text-[11px]",children:[(0,i.jsxs)("div",{className:"flex justify-between",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"ALTITUDE:"}),(0,i.jsx)("span",{className:"text-foreground",children:e.altitude})]}),(0,i.jsxs)("div",{className:"flex justify-between",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"PERIOD:"}),(0,i.jsx)("span",{className:"text-foreground",children:e.period})]}),(0,i.jsxs)("div",{className:"mt-2",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"PRIMARY USE:"}),(0,i.jsx)("div",{className:"text-foreground mt-0.5",children:e.uses})]}),(0,i.jsxs)("div",{className:"mt-2",children:[(0,i.jsx)("span",{className:"text-muted-foreground",children:"EXAMPLES:"}),(0,i.jsx)("div",{style:{color:e.color},className:"mt-0.5",children:e.examples})]})]})]})}function tN(){let{cameraMode:e}=(0,f.useView)(),{isWelcoming:t}=(0,h.useStart)(),[r,n]=(0,a.useState)(null);return(0,f.isOverview)(e)?(0,i.jsx)(i.Fragment,{children:tk.map((a,o)=>(0,i.jsx)(tV,{zone:a,ring:tB[o],hasLabel:"globe"===e&&!t,isOpen:r===a.name,onToggle:()=>{var e;let t;n((t=r!==(e=a.name))?e:null),t&&(0,tD.trackOrbitZoneClick)(e)}},a.name))}):null}let tG={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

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


		}`};var tW=g;class tH{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}}let tK=new tW.OrthographicCamera(-1,1,1,-1,0,1);class tQ extends tW.BufferGeometry{constructor(){super(),this.setAttribute("position",new tW.Float32BufferAttribute([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new tW.Float32BufferAttribute([0,2,0,0,2,0],2))}}let tY=new tQ;class tX{constructor(e){this._mesh=new tW.Mesh(tY,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,tK)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}}class t$ extends tH{constructor(e,t="tDiffuse"){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof g.ShaderMaterial?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=g.UniformsUtils.clone(e.uniforms),this.material=new g.ShaderMaterial({name:void 0!==e.name?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new tX(this.material)}render(e,t,r){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=r.texture),this._fsQuad.material=this.material,this.renderToScreen?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)),this._fsQuad.render(e)}dispose(){this.material.dispose(),this._fsQuad.dispose()}}class tq extends tH{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,r){let i,a,n=e.getContext(),o=e.state;o.buffers.color.setMask(!1),o.buffers.depth.setMask(!1),o.buffers.color.setLocked(!0),o.buffers.depth.setLocked(!0),this.inverse?(i=0,a=1):(i=1,a=0),o.buffers.stencil.setTest(!0),o.buffers.stencil.setOp(n.REPLACE,n.REPLACE,n.REPLACE),o.buffers.stencil.setFunc(n.ALWAYS,i,0xffffffff),o.buffers.stencil.setClear(a),o.buffers.stencil.setLocked(!0),e.setRenderTarget(r),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),o.buffers.color.setLocked(!1),o.buffers.depth.setLocked(!1),o.buffers.color.setMask(!0),o.buffers.depth.setMask(!0),o.buffers.stencil.setLocked(!1),o.buffers.stencil.setFunc(n.EQUAL,1,0xffffffff),o.buffers.stencil.setOp(n.KEEP,n.KEEP,n.KEEP),o.buffers.stencil.setLocked(!0)}}class tZ extends tH{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}}class tJ{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),void 0===t){const r=e.getSize(new g.Vector2);this._width=r.width,this._height=r.height,(t=new g.WebGLRenderTarget(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:g.HalfFloatType})).texture.name="EffectComposer.rt1"}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new t$(tG),this.copyPass.material.blending=g.NoBlending,this.clock=new g.Clock}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);-1!==t&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){void 0===e&&(e=this.clock.getDelta());let t=this.renderer.getRenderTarget(),r=!1;for(let t=0,i=this.passes.length;t<i;t++){let i=this.passes[t];if(!1!==i.enabled){if(i.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),i.render(this.renderer,this.writeBuffer,this.readBuffer,e,r),i.needsSwap){if(r){let t=this.renderer.getContext(),r=this.renderer.state.buffers.stencil;r.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),r.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}void 0!==tq&&(i instanceof tq?r=!0:i instanceof tZ&&(r=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(void 0===e){let t=this.renderer.getSize(new g.Vector2);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,(e=this.renderTarget1.clone()).setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let r=this._width*this._pixelRatio,i=this._height*this._pixelRatio;this.renderTarget1.setSize(r,i),this.renderTarget2.setSize(r,i);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(r,i)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}}class t0 extends tH{constructor(e,t,r=null,i=null,a=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=r,this.clearColor=i,this.clearAlpha=a,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new g.Color}render(e,t,r){let i,a,n=e.autoClear;e.autoClear=!1,null!==this.overrideMaterial&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),null!==this.clearColor&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),null!==this.clearAlpha&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),!0==this.clearDepth&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:r),!0===this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),null!==this.clearColor&&e.setClearColor(this._oldClearColor),null!==this.clearAlpha&&e.setClearAlpha(i),null!==this.overrideMaterial&&(this.scene.overrideMaterial=a),e.autoClear=n}}let t1={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new g.Color(0)},defaultOpacity:{value:0}},vertexShader:`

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

		}`};class t2 extends tH{constructor(e,t=1,r,i){super(),this.strength=t,this.radius=r,this.threshold=i,this.resolution=void 0!==e?new g.Vector2(e.x,e.y):new g.Vector2(256,256),this.clearColor=new g.Color(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let a=Math.round(this.resolution.x/2),n=Math.round(this.resolution.y/2);this.renderTargetBright=new g.WebGLRenderTarget(a,n,{type:g.HalfFloatType}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){const t=new g.WebGLRenderTarget(a,n,{type:g.HalfFloatType});t.texture.name="UnrealBloomPass.h"+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);const r=new g.WebGLRenderTarget(a,n,{type:g.HalfFloatType});r.texture.name="UnrealBloomPass.v"+e,r.texture.generateMipmaps=!1,this.renderTargetsVertical.push(r),a=Math.round(a/2),n=Math.round(n/2)}this.highPassUniforms=g.UniformsUtils.clone(t1.uniforms),this.highPassUniforms.luminosityThreshold.value=i,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new g.ShaderMaterial({uniforms:this.highPassUniforms,vertexShader:t1.vertexShader,fragmentShader:t1.fragmentShader}),this.separableBlurMaterials=[];const o=[3,5,7,9,11];a=Math.round(this.resolution.x/2),n=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(o[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new g.Vector2(1/a,1/n),a=Math.round(a/2),n=Math.round(n/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1,this.compositeMaterial.uniforms.bloomFactors.value=[1,.8,.6,.4,.2],this.bloomTintColors=[new g.Vector3(1,1,1),new g.Vector3(1,1,1),new g.Vector3(1,1,1),new g.Vector3(1,1,1),new g.Vector3(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=g.UniformsUtils.clone(tG.uniforms),this.blendMaterial=new g.ShaderMaterial({uniforms:this.copyUniforms,vertexShader:tG.vertexShader,fragmentShader:tG.fragmentShader,blending:g.AdditiveBlending,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new g.Color,this._oldClearAlpha=1,this._basic=new g.MeshBasicMaterial,this._fsQuad=new tX(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let r=Math.round(e/2),i=Math.round(t/2);this.renderTargetBright.setSize(r,i);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(r,i),this.renderTargetsVertical[e].setSize(r,i),this.separableBlurMaterials[e].uniforms.invSize.value=new g.Vector2(1/r,1/i),r=Math.round(r/2),i=Math.round(i/2)}render(e,t,r,i,a){e.getClearColor(this._oldClearColor),this._oldClearAlpha=e.getClearAlpha();let n=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),a&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,e.setRenderTarget(null),e.clear(),this._fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this._fsQuad.render(e);let o=this.renderTargetBright;for(let t=0;t<this.nMips;t++)this._fsQuad.material=this.separableBlurMaterials[t],this.separableBlurMaterials[t].uniforms.colorTexture.value=o.texture,this.separableBlurMaterials[t].uniforms.direction.value=t2.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[t]),e.clear(),this._fsQuad.render(e),this.separableBlurMaterials[t].uniforms.colorTexture.value=this.renderTargetsHorizontal[t].texture,this.separableBlurMaterials[t].uniforms.direction.value=t2.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[t]),e.clear(),this._fsQuad.render(e),o=this.renderTargetsVertical[t];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this._fsQuad.render(e),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?e.setRenderTarget(null):e.setRenderTarget(r),this._fsQuad.render(e),e.setClearColor(this._oldClearColor,this._oldClearAlpha),e.autoClear=n}_getSeparableBlurMaterial(e){let t=[];for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(e*e))/e);return new g.ShaderMaterial({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new g.Vector2(.5,.5)},direction:{value:new g.Vector2(.5,.5)},gaussianCoefficients:{value:t}},vertexShader:`varying vec2 vUv;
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
				}`})}_getCompositeMaterial(e){return new g.ShaderMaterial({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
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
				}`})}}t2.BlurDirectionX=new g.Vector2(1,0),t2.BlurDirectionY=new g.Vector2(0,1);let t3={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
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

		}`};class t4 extends tH{constructor(){super(),this.uniforms=g.UniformsUtils.clone(t3.uniforms),this.material=new g.RawShaderMaterial({name:t3.name,uniforms:this.uniforms,vertexShader:t3.vertexShader,fragmentShader:t3.fragmentShader}),this._fsQuad=new tX(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,r){this.uniforms.tDiffuse.value=r.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},g.ColorManagement.getTransfer(this._outputColorSpace)===g.SRGBTransfer&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===g.LinearToneMapping?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===g.ReinhardToneMapping?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===g.CineonToneMapping?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===g.ACESFilmicToneMapping?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===g.AgXToneMapping?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===g.NeutralToneMapping?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===g.CustomToneMapping&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),!0===this.renderToScreen?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)),this._fsQuad.render(e)}dispose(){this.material.dispose(),this._fsQuad.dispose()}}function t5(){let{gl:e,scene:t,camera:r,size:i}=(0,s.useThree)(),n=(0,s.useThree)(e=>e.viewport.dpr),l=(0,a.useMemo)(()=>{let i=new tJ(e,new g.WebGLRenderTarget(1,1,{type:g.HalfFloatType,samples:4}));i.addPass(new t0(t,r));let a=new t2(new g.Vector2(1,1),.35,.6,.9);return a.highPassUniforms.smoothWidth.value=2,i.addPass(a),i.addPass(new t4),i},[e,t,r]);return(0,a.useEffect)(()=>()=>{l.passes.forEach(e=>e.dispose()),l.dispose()},[l]),(0,a.useEffect)(()=>{l.setPixelRatio(n),l.setSize(i.width,i.height)},[l,i,n]),(0,o.useFrame)(()=>l.render(),1),null}function t8(e,t,r){let i=e.length/4,a=new Uint8Array(i),n=0;for(let o=0;o<i;o++){let i=4*o,s=e[i],l=e[i+1],u=e[i+2];if(s+l+u<14){n++,a[o]=r?r[o]:0;continue}let c=Math.min(s,l,u)/255,d=Math.max(s,l,u)/255,h=d>0?(d-c)/d:0,f=Math.max(0,Math.min(1,(c*(1-.8*h)-.27-.55*(Math.min(t[i],t[i+1],t[i+2])/255))/.75));a[o]=Math.round(255*f*f*(3-2*f))}return{mask:a,missing:n/i}}let t6=3/32;var t9=e.i(63369),t7=e.i(38288);let re=new g.TextureLoader;async function rt(e){let[t,r]=await Promise.all([re.loadAsync(`/textures/earth-day-${e}.jpg`),re.loadAsync(`/textures/earth-masks-${e}.jpg`)]);for(let e of(t.colorSpace=g.SRGBColorSpace,[t,r]))e.wrapS=g.RepeatWrapping,e.anisotropy=8;return{day:t,masks:r}}async function rr(e,t){t(await rt("2k")),"high"===e&&t(await rt("4k"))}let ri=2048*t6,ra=`-90,-180,90,${-180+360*t6}`,rn=[1,2,3];async function ro(e,t,r=t){let i=new Image;i.crossOrigin="anonymous",i.src=e,await i.decode();let a=document.createElement("canvas");a.width=t,a.height=1024;let n=a.getContext("2d",{willReadFrequently:!0});if(!n)throw Error("2D canvas unavailable");return n.drawImage(i,0,0,r,1024),n.getImageData(0,0,t,1024).data}let rs=e=>Uint8Array.from({length:e.length/4},(t,r)=>e[4*r+2]);async function rl(e){let[t,r,i]=await Promise.all([ro((0,t9.gibsTrueColorUrl)(e,ra,ri,1024),ri),ro(t7.START_MAPS.day,ri,2048),ro(t7.START_MAPS.masks,ri,2048)]);return t8(t,r,rs(i)).mask}async function ru(){try{let[e,t]=await Promise.all([ro(t7.START_MAPS.day,2048),ro(t7.START_MAPS.masks,2048)]),r=rs(t);for(let t of rn){let i=(0,t9.daysAgo)(t),a=await ro((0,t9.gibsTrueColorUrl)(i,"-90,-180,90,180",2048,1024),2048).catch(()=>null);if(!a)continue;let{mask:n,missing:o}=t8(a,e,r);if(!(o>.3)){try{!function(e,t,r){for(let i=0;2048*i<e.length;i++)for(let a=0;a<r;a++){let n=a/r,o=n*n*(3-2*n),s=2048*i+a;e[s]=Math.round(e[s]*o+t[i*r+a]*(1-o))}}(n,await rl((0,t9.daysAgo)(t+1)),ri)}catch(e){console.warn("[SKYPORT] The clouds keep their edge at the date line:",e)}return{texture:function(e){let t=new Uint8Array(e.length);for(let r=0;r<1024;r++)t.set(e.subarray(2048*r,(r+1)*2048),(1023-r)*2048);let r=new g.DataTexture(t,2048,1024,g.RedFormat);return r.wrapS=g.RepeatWrapping,r.magFilter=g.LinearFilter,r.minFilter=g.LinearMipmapLinearFilter,r.generateMipmaps=!0,r.anisotropy=8,r.needsUpdate=!0,r}(n),date:i}}}}catch(e){console.warn("[SKYPORT] Live clouds unavailable, using the bundled map:",e)}return null}let rc=new g.Vector3(0,1,0),rd=()=>({uSunDirection:{value:y.frameState.sunDirection},uThickness:{value:1},uNightVision:{value:1}});function rh(e){let t=e.position.length(),r=1-g.MathUtils.smoothstep(t,2.3,4),i=1-g.MathUtils.smoothstep(e.position.dot(y.frameState.sunDirection)/t,-.35,0);return g.MathUtils.lerp(1,3,r*i)}function rf(){let e=new g.DataTexture(new Uint8Array([0,0,0,255]),1,1);return e.needsUpdate=!0,e}function rp(){let{quality:e}=(0,f.useView)(),t=(0,a.useMemo)(()=>new g.ShaderMaterial({vertexShader:tp.WORLD_VERTEX,fragmentShader:tp.SURFACE_FRAGMENT,defines:{SCATTER_STEPS:tp.SCATTER_STEPS[e],DETAIL_OCTAVES:tp.DETAIL_OCTAVES[e]},uniforms:{...rd(),uDay:{value:rf()},uMasks:{value:rf()},uLiveClouds:{value:rf()},uLiveCloudBlend:{value:0},uReady:{value:0},uMoonlight:{value:y.frameState.moonlight},uSunOnGround:{value:new g.Vector3}}}),[e]),r=(0,a.useRef)(!1),n=(0,a.useRef)(0);(0,a.useEffect)(()=>{let i=!1,a=[],{uniforms:n}=t,o=(e,t)=>{a.push(t),n[e].value=t};return rr(e,e=>{i||(o("uDay",e.day),o("uMasks",e.masks))}).catch(e=>{console.warn("[SKYPORT] Earth maps failed to load:",e),(0,h.reportLoaded)("globe")}),ru().then(e=>{!i&&e&&(o("uLiveClouds",e.texture),r.current=!0,(0,f.setLiveCloudDate)(e.date))}),()=>{i=!0,r.current=!1,a.forEach(e=>e.dispose()),t.dispose()}},[t,e]),(0,o.useFrame)(({camera:e},i)=>{let{uniforms:a}=t;a.uThickness.value=y.frameState.atmosphereThickness,a.uNightVision.value=rh(e),a.uSunOnGround.value.copy(y.frameState.sunDirection).applyAxisAngle(rc,-(0,c.getGMST)((0,d.getFrameDate)())),a.uDay.value.image.width>1&&(a.uReady.value=(0,h.isStartPictureUp)()?1:Math.min(1,a.uReady.value+i),n.current++,3===n.current&&(0,h.reportLoaded)("globe")),r.current&&(a.uLiveCloudBlend.value=Math.min(1,a.uLiveCloudBlend.value+i/1.5))});let[s,l]="high"===e?[360,180]:[180,90];return(0,i.jsx)("mesh",{material:t,children:(0,i.jsx)("sphereGeometry",{args:[2,s,l]})})}function rm(){let{quality:e}=(0,f.useView)(),t=(0,a.useRef)(null),r=(0,a.useMemo)(()=>new g.ShaderMaterial({vertexShader:tp.WORLD_VERTEX,fragmentShader:tp.ATMOSPHERE_FRAGMENT,defines:{SCATTER_STEPS:tp.SCATTER_STEPS[e]+tp.LIMB_EXTRA_STEPS},uniforms:rd(),side:g.BackSide,transparent:!0,depthWrite:!1,blending:g.CustomBlending,blendSrc:g.OneFactor,blendDst:g.OneMinusSrcAlphaFactor}),[e]);return(0,a.useEffect)(()=>()=>r.dispose(),[r]),(0,o.useFrame)(({camera:e})=>{let i=y.frameState.atmosphereThickness;r.uniforms.uThickness.value=i,r.uniforms.uNightVision.value=rh(e),t.current?.scale.setScalar(2+tp.SHELL_HEIGHT*i)}),(0,i.jsx)("mesh",{ref:t,material:r,renderOrder:1,raycast:()=>null,children:(0,i.jsx)("sphereGeometry",{args:[1,192,96]})})}var rg=e.i(33814);let rv=`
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
  uniform float uOpacity;
  varying vec3 vTint;
  varying float vFacing;
  void main() {
    vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
    float d = p.x + p.y;
    float edge = fwidth(d);
    float shape = 1.0 - smoothstep(0.95 - edge, 0.95, d);
    float fill = 1.0 - smoothstep(0.6 - edge, 0.6, d);
    gl_FragColor = vec4(mix(vec3(0.0), vTint, fill), shape * mix(0.7, 1.0, fill) * vFacing * uOpacity);
  }`,ry=rg.PLACES.map(({lat:e,lon:t})=>(0,y.latLonToVector3)(e,t,2.013));function rS(){let e=rg.PLACES.flatMap(({sites:e})=>{let t=e.find(rg.isAtWork)??e[0];return new g.Color(rg.SITE_KINDS[t.kind].color).multiplyScalar((0,rg.isAtWork)(t)?1:.45).toArray()}),t=new g.BufferGeometry().setFromPoints(ry);return t.setAttribute("tint",new g.Float32BufferAttribute(e,3)),t}function rw({picker:e}){let{camera:t,gl:r}=(0,s.useThree)(),n=(0,s.useThree)(e=>e.viewport.dpr),{cameraMode:l,showSites:u}=(0,f.useView)(),c=u&&(0,f.isOverview)(l),d=(0,a.useRef)(null),[p,m]=(0,a.useState)(null),v=(0,a.useMemo)(rS,[]),x=(0,a.useMemo)(()=>new g.ShaderMaterial({vertexShader:rv,fragmentShader:rx,transparent:!0,depthWrite:!1,uniforms:{uSize:{value:13},uOpacity:{value:0}}}),[]);return((0,a.useEffect)(()=>{x.uniforms.uSize.value=13*n},[x,n]),(0,o.useFrame)(()=>{x.uniforms.uOpacity.value=1-(0,h.getWelcomeShare)()}),(0,a.useEffect)(()=>()=>{v.dispose(),x.dispose()},[v,x]),(0,a.useEffect)(()=>{if(!c)return;let i=new g.Vector3;return e.current={hover:m,pick(e,a,n){if(!d.current)return null;let o=r.domElement.getBoundingClientRect(),[s,l]=[null,n];return ry.forEach((r,n)=>{if(i.copy(r).applyMatrix4(d.current.matrixWorld),(0,eo.isBehindEarth)(t.position,i))return;i.project(t);let u=Math.hypot(o.left+(i.x+1)/2*o.width-e,o.top+(1-i.y)/2*o.height-a);u<l&&([s,l]=[rg.PLACES[n],u])}),s}},()=>{e.current=null,m(null)}},[c,e,t,r]),c)?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("points",{ref:d,geometry:v,material:x,renderOrder:3,raycast:()=>null}),p&&(0,i.jsx)(eo.SceneLabel,{position:ry[rg.PLACES.indexOf(p)].toArray(),children:(0,i.jsxs)("div",{className:"-translate-y-7 bg-black/85 border border-white/25 px-2 py-1 rounded text-[11px] font-mono whitespace-nowrap",children:[(0,i.jsx)("span",{style:{color:rg.SITE_KINDS[p.sites[0].kind].color},children:p.sites[0].name}),p.sites.length>1&&(0,i.jsxs)("span",{className:"text-muted-foreground",children:[" and ",p.sites.length-1," more"]})]})},p.id)]}):null}var rb=e.i(559),rM=e.i(98511);let rT=e.i(8831).default.rings.map(e=>e.map(([e,t])=>(0,y.latLonToVector3)(t,e,2.01))),rA=(()=>{let e=[],t=(e,t,r)=>Array.from({length:Math.floor((t-e)/r)+1},(t,i)=>e+i*r);for(let r of t(-60,60,30))e.push(t(-180,180,5).map(e=>(0,y.latLonToVector3)(r,e,2.005)));for(let r of t(-180,150,30))e.push(t(-90,90,5).map(e=>(0,y.latLonToVector3)(e,r,2.005)));return e})();function r_(){let{earthStyle:e,cameraMode:t}=(0,f.useView)(),r="holo"===e;return r||(0,f.isOverview)(t)?(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)(ea,{strokes:rT,color:"#40E0D0",width:r?1.2:.8,opacity:r?.9:.28,isMark:!0}),r&&(0,i.jsx)(ea,{strokes:rA,color:"#1a3a4a",width:.5,opacity:.4,isMark:!0})]}):null}function rE(){let e=(0,eL.useObserver)(),{cameraMode:t}=(0,f.useView)(),r=(0,a.useRef)(null);(0,a.useEffect)(()=>{let e=!1,t=null;return(0,eL.getObserverLocation)().then(r=>{r&&!e&&(t=(0,rM.registerPresence)(r.lat,r.lon))}),()=>{e=!0,t?.()}},[]);let n=(0,a.useMemo)(()=>{if(!e)return null;let t=(0,y.latLonToVector3)(e.lat,e.lon,2.015),r=new g.Quaternion().setFromUnitVectors(new g.Vector3(0,1,0),t.clone().normalize());return{position:t,outwards:r}},[e]);return((0,o.useFrame)(({clock:e})=>{r.current?.scale.setScalar(.8+.2*Math.sin(4*e.elapsedTime))}),n&&(0,f.isOverview)(t))?(0,i.jsxs)("group",{position:n.position,quaternion:n.outwards,children:[(0,i.jsxs)("group",{ref:r,children:[(0,i.jsxs)("mesh",{position:[0,.012,0],children:[(0,i.jsx)("octahedronGeometry",{args:[.01,0]}),(0,i.jsx)("meshBasicMaterial",{color:"#FF4444"})]}),(0,i.jsxs)("mesh",{rotation:[Math.PI/2,0,0],children:[(0,i.jsx)("ringGeometry",{args:[.012,.016,16]}),(0,i.jsx)("meshBasicMaterial",{color:"#FF4444",transparent:!0,opacity:.5,side:g.DoubleSide})]})]}),(0,i.jsx)(eo.SceneLabel,{position:[0,.05,0],children:(0,i.jsx)("div",{className:"bg-[rgba(0,0,0,0.85)] border border-[rgba(255,68,68,0.4)] px-1.5 py-0.5 rounded text-[10px] whitespace-nowrap",children:(0,i.jsx)("span",{className:"text-[#FF6B6B] font-mono",children:"YOU"})})})]}):null}function rC(){let{cameraMode:e}=(0,f.useView)(),[t,r]=(0,a.useState)([]);(0,a.useEffect)(()=>(0,rM.subscribePresence)(r),[]);let n=(0,a.useMemo)(()=>t.map((e,t)=>({key:`${e.lat.toFixed(1)}-${e.lon.toFixed(1)}-${t}`,position:(0,y.latLonToVector3)(e.lat,e.lon,2.015)})),[t]);return(0,f.isOverview)(e)?(0,i.jsx)(i.Fragment,{children:n.map(e=>(0,i.jsxs)("mesh",{position:e.position,children:[(0,i.jsx)("sphereGeometry",{args:[.006,6,6]}),(0,i.jsx)("meshBasicMaterial",{color:"#E0E0E0",transparent:!0,opacity:.75})]},e.key))}):null}function rP(){return(0,o.useFrame)((e,t)=>(0,y.advanceFrame)(t),-100),null}function rj(){let e=(0,a.useRef)(0);return(0,o.useFrame)((t,r)=>{let i=(0,f.getView)();"auto"===i.qualityPreference&&"low"!==i.quality&&!(r>.5)&&(e.current=Math.max(0,e.current+(r>.03571428571428571?r:-r)),e.current>6&&(0,f.setView)({quality:"low"}))}),null}function rR({onClick:e,sitePicker:t}){let r=(0,a.useRef)(null),{earthStyle:n}=(0,f.useView)(),s="real"===n;return(0,o.useFrame)(()=>{r.current&&(r.current.rotation.y=(0,c.getGMST)((0,d.getFrameDate)()))}),(0,i.jsxs)(i.Fragment,{children:[(0,i.jsx)("group",{ref:r,onClick:t=>{t.stopPropagation(),t.delta<=6&&e(t.nativeEvent.clientX,t.nativeEvent.clientY)},onPointerOver:e=>e.stopPropagation(),children:s?(0,i.jsx)(rp,{}):(0,i.jsx)(ty,{})}),(0,i.jsx)(rF,{sitePicker:t}),s&&(0,i.jsx)(rm,{})]})}function rF({sitePicker:e}){let t=(0,a.useRef)(null);return(0,o.useFrame)(()=>{t.current&&(t.current.rotation.y=(0,c.getGMST)((0,d.getFrameDate)()))}),(0,i.jsxs)("group",{ref:t,children:[(0,i.jsx)(r_,{}),(0,i.jsx)(eF,{}),(0,i.jsx)(rC,{}),(0,i.jsx)(rE,{}),(0,i.jsx)(rw,{picker:e})]})}function rL({picker:e,sitePicker:t,onHover:r}){let i=(0,s.useThree)(e=>e.gl.domElement);return(0,a.useEffect)(()=>{let a,n=0,o=null,s=s=>{let l=performance.now();if((0,h.getStart)().isWelcoming||s.buttons||"touch"===s.pointerType||l-n<90)return;n=l;let c=t.current?.pick(s.clientX,s.clientY,8)??null;c?.id!==a&&(a=c?.id,t.current?.hover(c),i.style.cursor=c?"pointer":"");let d=c?null:e.current?.pick(s.clientX,s.clientY,7)??null;(d?.noradId??null)!==o&&(o=d?.noradId??null,i.style.cursor=d||c?"pointer":"",d?r((0,u.toSatellite)(d),s.clientX,s.clientY):r(null,0,0))};return i.addEventListener("pointermove",s),()=>i.removeEventListener("pointermove",s)},[i,e,t,r]),null}let rU=()=>e.A(80236),rO=()=>e.A(68661),rD=()=>e.A(65265);e.s(["loadLandingView",0,rD,"loadSiteView",0,rO,"loadSolarSystemView",0,rU],44551),e.i(44551),e.s(["EarthScene",0,function({satellites:e,selectedSatellite:t,onSatelliteClick:r,onSatelliteHover:o,onMoonClick:s,onBackgroundClick:d,filters:h,searchQuery:g,isArtemisActive:v,onSimElapsedUpdate:x,onOrionClick:y,isOrionSelected:S,isPlayback:w,isStarlinkActive:b}){let{quality:M}=(0,f.useView)(),T="earth"===(0,m.useWorld)(),A=(0,u.useCatalog)(),_=(0,a.useRef)(null),E=(0,a.useRef)(null),C=(0,a.useMemo)(()=>{let e=g.trim().toUpperCase();if(!A||e.length<2)return null;let t=new Set;return A.entries.forEach((r,i)=>{(r.name.includes(e)||String(r.noradId).startsWith(e))&&t.add(i)}),t},[A,g]),P=(0,a.useCallback)((e,i)=>{let a=E.current?.pick(e,i,8);if(a){(0,p.visitSite)(a.sites[0].id),(0,m.openWorld)("site");return}let n=_.current?.pick(e,i,12);n&&(0,u.catalogId)(n.noradId)!==t?.id?r((0,u.toSatellite)(n)):d()},[t,r,d]),F=(0,a.useMemo)(()=>{let e;if(S)return{id:"orion",kind:"deep-space",size:ex,getState:l.getOrionState};if(!t)return null;let{id:r,noradId:i,special:a}=t;return{id:r,kind:"MOON"===a?"moon":"L2_POINT"===a?"deep-space":"satellite",size:(e="SPACE_STATION"===t.category?1.5:1,(0,j.getSpacecraftModel)(t).span*el*e),getState:e=>(0,c.getStateVector)({noradId:i,special:a},e)}},[S,t?.id]);return(0,i.jsxs)(n.Canvas,{frameloop:T?"always":"never",camera:{position:[0,3,10],fov:45,far:3e3},dpr:"high"===M?[1,2]:[1,1.5],shadows:"high"===M,gl:{antialias:!0,powerPreference:"high-performance",toneMappingExposure:tp.OVERVIEW_EXPOSURE},onPointerMissed:e=>P(e.clientX,e.clientY),children:[(0,i.jsx)("color",{attach:"background",args:["#000000"]}),(0,i.jsx)(rP,{}),(0,i.jsx)(te,{focus:F}),(0,i.jsx)(rj,{}),(0,i.jsx)(R.Lights,{}),(0,i.jsxs)(a.Suspense,{fallback:null,children:[(0,i.jsx)(rb.Sky,{}),(0,i.jsx)(rR,{onClick:P,sitePicker:E}),(0,i.jsx)(tO,{isSelected:t?.special==="MOON",onClick:s}),(0,i.jsx)(tN,{}),(0,i.jsx)(tv,{}),(0,i.jsx)(tF,{}),(0,i.jsx)(eg,{satellites:e,selectedSatellite:t,onSatelliteClick:r,onSatelliteHover:o,filters:h}),A&&(0,i.jsx)(tf,{catalog:A,filters:h,isStarlinkMode:b,matches:C,isAnySelected:null!==t,picker:_}),(0,i.jsx)(rL,{picker:_,sitePicker:E,onHover:o}),v&&(0,i.jsx)(eT,{onElapsedUpdate:x,onOrionClick:y,isOrionSelected:S,isPlayback:w})]}),"high"===M&&(0,i.jsx)(t5,{})]})},"loadLandingView",0,rD,"loadSiteView",0,rO,"loadSolarSystemView",0,rU],16396)}]);