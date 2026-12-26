// The camera as a real lens: blur along the movement of the picture, softness behind the point of focus, and flare towards the sun.
// One pass. A still, sharp pixel is only copied.
import * as THREE from 'three';
import { SKY_LOOKUP } from './sky.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export const MOVERS = 6;
export function createLens(U, SU, mobile = false) {
	// distance in focus (as 1 / metres), followed smoothly like an eye does: two one-pixel pictures taking turns
	const tiny = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
	const eye = [tiny(), tiny()]; let flip = 0;
	const own = {
		tEye: { value: null }, uFollow: { value: 1 }, uPrev: { value: new THREE.Matrix4() }, uBlur: { value: 0 }, uAperture: { value: 0 }, uFlare: { value: 0 }, uSunCol: { value: new THREE.Color() },
		uMover: { value: Array.from({ length: MOVERS }, () => new THREE.Vector4()) }, uMoved: { value: Array.from({ length: MOVERS }, () => new THREE.Vector3()) },
	};
	const take = (from, k) => Object.fromEntries(k.split(' ').map(n => [n, from[n]]));
	const flat = { depthTest: false, depthWrite: false, blending: THREE.NoBlending };
	const focus = new THREE.ShaderMaterial({ ...flat, vertexShader: VS, uniforms: { ...take(own, 'tEye uFollow'), tGrab: U.tGrab },
		fragmentShader: `uniform sampler2D tEye, tGrab; uniform float uFollow; void main() { float s = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += 1. / max(.3, texture2D(tGrab, vec2(.5) + vec2(x, y) * vec2(.012, .02)).r); float o = texture2D(tEye, vec2(.5)).r; gl_FragColor = vec4(o > 0. ? mix(o, s / 9., uFollow) : s / 9.); }` });
	const lens = new THREE.ShaderMaterial({
		...flat, uniforms: { ...own, ...take(U, 'tColor tGrab uCamW uProj uView uCamP uTan uRes uFar uKeyDir'), ...take(SU, 'uSkyLut uCloudA uCloudB uCloudMix') },
		vertexShader: SKY_LOOKUP + /* glsl */`
			uniform sampler2D tGrab; uniform mat4 uProj, uView; uniform vec3 uKeyDir; uniform float uFlare, uFar; varying vec2 vUv; varying vec3 vSun;
			void main() {
				vUv = uv; gl_Position = vec4(position.xy, 0., 1.); vSun = vec3(0.);
				if (uFlare > 0.) {
					vec4 c = uProj * vec4(mat3(uView) * uKeyDir, 0.); vec2 s = c.xy / c.w * .5 + .5; float e = max(abs(s.x - .5), abs(s.y - .5));
					if (c.w > 0. && e < .6) { float o = 0.; for (int i = 0; i < 12; i++) { float a = float(i) * 2.4; o += step(uFar * .98, texture2D(tGrab, clamp(s + vec2(cos(a), sin(a) * 1.7) * .0045 * sqrt(float(i)), .001, .999)).r); } vSun = vec3(s, o / 12. * cloudAt(uKeyDir).a * smoothstep(.6, .46, e) * uFlare); }
				}
			}`,
		fragmentShader: /* glsl */`
			uniform sampler2D tColor, tGrab, tEye; uniform mat4 uCamW, uPrev, uProj; uniform vec3 uCamP, uSunCol; uniform vec2 uTan, uRes; uniform float uBlur, uAperture; uniform vec4 uMover[${MOVERS}]; uniform vec3 uMoved[${MOVERS}]; varying vec2 vUv; varying vec3 vSun;
			float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
			float disc(vec2 p, float r, float soft) { return smoothstep(r, r * soft, length(p)); }
			void main() {
				vec3 c = texture2D(tColor, vUv).rgb; float z = texture2D(tGrab, vUv).r; vec2 v = vec2(0.);
				if (uBlur > 0.) {
					vec3 P = uCamP + mat3(uCamW) * (vec3((vUv * 2. - 1.) * uTan, -1.) * z);
					// whoever moves by himself: where was this point a frame ago?
					for (int i = 0; i < ${MOVERS}; i++) { vec3 q = P - uMover[i].xyz; if (uMover[i].w > 0. && dot(q.xz, q.xz) < uMover[i].w * uMover[i].w && abs(q.y - 1.) < max(1.9, uMover[i].w)) { P -= uMoved[i]; break; } }
					vec4 o = uPrev * vec4(P, 1.); if (o.w > 0.) v = (vUv - (o.xy / o.w * .5 + .5)) * uBlur;
					float l = length(v); v *= min(1., .035 / max(l, 1e-6));
				}
				float coc = uAperture * max(0., texture2D(tEye, vec2(.5)).r - 1. / z) * uRes.y / 1080.; coc = min(coc, uRes.y * .008);
				float len = length(v * uRes);
				if (coc > .6 || len > 1.) {
					vec3 s = c; float w = 1., j = ign(gl_FragCoord.xy), n = coc > .6 || len > 14. ? ${mobile ? '12. : 6.' : '20. : 10.'};
					for (float i = 0.; i < n; i++) {
						float a = (i + j) * 2.39996; vec2 uv = vUv + v * ((i + j) / n - .5) + vec2(cos(a), sin(a)) * sqrt((i + .5) / n) * coc / uRes;
						if (texture2D(tGrab, uv).r < z * .9 - .1) continue; // what stands in front stays out of the blur behind it
						s += min(texture2D(tColor, uv).rgb, vec3(12.)); w++;
					}
					c = s / w;
				}
				if (vSun.z > .001) {
					vec2 k = vec2(uRes.x / uRes.y, 1.), d = (vUv - vSun.xy) * k, ax = (vec2(.5) - vSun.xy); float r = length(d), an = atan(d.y, d.x); vec3 f = vec3(0.);
					f += (.5 + .5 * sin(an * 6. + 1.) * sin(an * 14.)) * exp(-r * 11.) * .10; // rays from the blades of the aperture
					f += vec3(1., .75, .5) * exp(-r * 4.) * .022; f += vec3(1., .45, .2) * exp(-pow(abs(r - .42) * 26., 2.)) * .018; // veil and ring
					f += vec3(.35, .9, .6) * disc((vUv - vSun.xy - ax * 1.45) * k, .035, .75) * .05;
					f += vec3(.9, .5, .3) * disc((vUv - vSun.xy - ax * 1.75) * k, .075, .85) * .025;
					f += vec3(.4, .55, 1.) * disc((vUv - vSun.xy - ax * 2.25) * k, .13, .9) * .02;
					f += vec3(.8, .4, 1.) * disc((vUv - vSun.xy - ax * .62) * k, .018, .5) * .05;
					c += f * uSunCol * vSun.z;
				}
				gl_FragColor = vec4(c, 1.);
			}`,
	});
	const old = new Map(); let fresh = true; const vp = new THREE.Matrix4(), at = new THREE.Vector3(), was = new THREE.Vector3();
	return {
		own, still() { fresh = true; },
		// movers: [{ id, pos, r }] nearest first
		update(dt, { on, aim, sunCol, day, movers, camera }) {
			own.uFollow.value = 1 - Math.exp(-dt * 7); own.uAperture.value = on ? (aim ? 22 : 7) : 0; own.uFlare.value = on ? day : 0; own.uSunCol.value.copy(sunCol);
			own.uBlur.value = on && dt > 0 && !fresh ? Math.min(.6, .009 / dt) : 0; // an exposure of about 1/110 s, whatever the frame rate
			at.setFromMatrixPosition(camera.matrixWorld); if (at.distanceTo(was) > 12 + dt * 400) own.uBlur.value = 0; was.copy(at); fresh = false;
			for (let i = 0; i < MOVERS; i++) {
				const m = movers[i], q = own.uMover.value[i]; if (!m) { q.w = 0; continue; }
				q.set(m.pos.x, m.pos.y, m.pos.z, m.r); let o = old.get(m.id); if (!o) old.set(m.id, o = m.pos.clone()); own.uMoved.value[i].subVectors(m.pos, o); if (own.uMoved.value[i].length() > 6) own.uMoved.value[i].set(0, 0, 0); o.copy(m.pos);
			}
			if (old.size > 60) old.clear();
		},
		draw(run, camera, from, to) {
			if (own.uAperture.value > 0) { own.tEye.value = eye[flip].texture; flip ^= 1; run(focus, eye[flip]); } own.tEye.value = eye[flip].texture;
			U.tColor.value = from; run(lens, to);
			own.uPrev.value.copy(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
		},
		dispose() { eye.forEach(e => e.dispose()); focus.dispose(); lens.dispose(); },
	};
}
