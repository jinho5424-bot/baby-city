// Hair and clothes that move by themselves. Two small pendulums hang from the head and one from the hips of everybody close to the
// camera; the shader of looks.js bends the loose strands, hems, sleeves and skirts after them and lets the wind run through the cloth.
// Nothing here changes a body file: how loose a spot is follows from where it sits on the resting body.
import * as THREE from 'three';

export const air = { wind: new THREE.Vector3(), indoors: false }, time = { value: 0 }; // wind in m/s, set by the weather
let clock = 0; const gust = new THREE.Vector3();
export function tick(dt) { clock += dt; time.value = clock % 1000; const g = .55 + .45 * Math.sin(clock * .7) * Math.sin(clock * .31 + 1.7) + .25 * Math.sin(clock * 2.3); gust.copy(air.wind).multiplyScalar(Math.max(.1, g)); if (air.indoors) gust.set(0, 0, 0); }

export const uniforms = () => ({ uSwA: { value: new THREE.Vector4() }, uSwB: { value: new THREE.Vector3() }, uSwC: { value: new THREE.Vector3() }, uSwW: { value: new THREE.Vector3() }, uSwT: time });
// per mesh: where head, chest and pelvis sit in its own resting numbers, and whether the lower clothes are a skirt
export function measure(o, woman) {
	const S = o.skeleton, at = re => S.bones.findIndex(b => re.test(b.name)), i = [at(/Head$/), at(/Spine2$/), at(/Pelvis$/)]; if (i.some(k => k < 0)) return null;
	const inv = S.plainInverses || S.boneInverses, rest = i.map(k => new THREE.Vector3().setFromMatrixPosition(inv[k].clone().invert())), g = o.geometry;
	if (o.material.name === 'body' && g.userData.skirt === undefined) { let hem = 9, n = 0; const p = g.attributes.position; for (let k = 0; k < p.count; k++) if (Math.abs(p.getX(k)) < .02) { const y = p.getZ(k) * .5 + .5; if (y > .15 && y < .365) { n++; hem = Math.min(hem, y); } } g.userData.skirt = woman && n > 3 ? hem : 0; } // baggy trousers touch in the middle as well
	S.bones[i[0]].updateWorldMatrix(true, false);
	return { uSwI: { value: new THREE.Vector3(...i) }, uSwH: { value: rest[0] }, uSwS: { value: rest[1] }, uSwP: { value: rest[2] }, uSwM: { value: S.bones[i[0]].matrixWorld.clone().multiply(inv[i[0]]).premultiply(new THREE.Matrix4().makeTranslation(new THREE.Vector3().setFromMatrixPosition(S.bones[i[0]].matrixWorld).negate())) }, uSwK: { value: g.userData.skirt || 0 } };
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), R = new THREE.Vector3(), V = new THREE.Vector3(), U = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), L = .25;
// a weight on a spring under a moving point. f: swings per second, z: how soon it comes to rest
function hang(s, to, dt, f, z) {
	const n = Math.max(1, Math.ceil(dt / .014)), h = dt / n, w = f * 6.283, k = Math.exp(-2 * z * w * h);
	for (let i = 1; i <= n; i++) { V.copy(s.a).lerp(to, i / n); s.v.sub(s.av).multiplyScalar(k).add(s.av); s.v.addScaledVector(R.copy(V).sub(s.p), w * w * h); s.p.addScaledVector(s.v, h); }
	s.a.copy(to); R.copy(s.p).sub(to).divideScalar(L); const l = R.length(); if (l > .85) { R.multiplyScalar(.85 / l); s.p.copy(to).addScaledVector(R, L); s.v.lerp(s.av, .5); } return R;
}
const fresh = () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3(), av: new THREE.Vector3() });
// h: the person, u: the uniforms of the body, head / hips: joints in the person's own space, q, i: turn of the head, rest: that turn at rest. on = close enough to see it
export function move(h, u, P, W, head, pelvis, rest, on, shelter) {
	let m = h.userData.sway; if (!on) { u.uSwA.value.w = 0; if (m) m.t = -1; return; } if (!m) m = h.userData.sway = { t: -1, one: fresh(), two: fresh(), hem: fresh(), wind: new THREE.Vector3(), last: new THREE.Vector3(), v: new THREE.Vector3(), on: 0 };
	const dt = Math.min(.1, clock - m.t); if (clock === m.t) return; const first = m.t < 0 || clock - m.t > .3; m.t = clock; h.updateWorldMatrix(true, false);
	A.fromArray(P, head * 3).applyMatrix4(h.matrixWorld); B.fromArray(P, pelvis * 3).applyMatrix4(h.matrixWorld);
	if (first || A.distanceTo(m.last) > 1.2 + 90 * dt) { m.last.copy(A); m.v.set(0, 0, 0); m.wind.set(0, 0, 0); for (const s of [m.one, m.two, m.hem]) { s.v.set(0, 0, 0); s.av.set(0, 0, 0); s.reset = true; } if (first) m.on = 0; }
	V.copy(A).sub(m.last).divideScalar(Math.max(dt, .004)); m.last.copy(A); m.v.lerp(V, 1 - Math.exp(-dt * 14)); m.on = Math.min(1, m.on + dt * 3);
	m.wind.lerp(shelter ? V.set(0, 0, 0) : V.copy(gust).sub(m.v), 1 - Math.exp(-dt * 6)); const w = m.wind.length();
	// down as the head knows it, against down as the ground knows it: hair hangs from a bowed or lying head
	h.matrixWorld.decompose(V, Q, U); Q.multiply(Q2.fromArray(W, head * 4)).multiply(Q2.copy(rest).invert()); U.set(0, 1, 0).applyQuaternion(Q); U.y -= 1; U.multiplyScalar(.75);
	U.addScaledVector(m.wind, .95 / (w + 7)); A.addScaledVector(U, L); B.addScaledVector(m.wind, .3 * L / (w + 9));
	for (const [s, to] of [[m.one, A], [m.two, A], [m.hem, B]]) { if (s.reset) { s.a.copy(to); s.p.copy(to); s.reset = false; } s.av.lerp(V.copy(to).sub(s.a).divideScalar(Math.max(dt, .004)), .6); }
	const k = u.uSwA.value; R.copy(hang(m.one, A, dt, 2.5, .3)).add(U).clampLength(0, 1.1); k.set(R.x, R.y, R.z, m.on); hang(m.two, A, dt, 1.55, .24); u.uSwB.value.copy(R).add(U).clampLength(0, 1.25); hang(m.hem, B, dt, 2.7, .28); u.uSwC.value.copy(R).clampLength(0, .7); u.uSwW.value.copy(m.wind);
}

export const VERT_PARS = /* glsl */`
uniform vec4 uSwA; uniform vec3 uSwB, uSwC, uSwW, uSwI, uSwH, uSwS, uSwP; uniform mat4 uSwM; uniform float uSwT, uSwK, uSuit; uniform vec4 uNano;
#ifdef PERSON_BODY
uniform sampler2D roughnessMap; varying float vRip;
#endif
`;
export const VERT = /* glsl */`
#ifdef PERSON_BODY
vRip = 0.;
#endif
#if defined( USE_SKINNING ) && ( defined( PERSON_BODY ) || defined( PERSON_HAIR ) )
if (uSwA.w > 0.) {
	vec3 sw = (bindMatrix * vec4(transformed, 1.)).xyz, sd = vec3(0.); float gale = length(uSwW), blow = gale / (gale + 7.); vec3 gd = uSwW / (gale + .01);
	#ifdef PERSON_HAIR
		vec3 hq = (uSwM * vec4(position, 1.)).xyz, piv = (getBoneMatrix(uSwI.x) * (bindMatrix * vec4(uSwH, 1.))).xyz; // hq: metres from the top of the neck, y up, z to the face
		float below = clamp((.05 - hq.y) / .28, 0., 1.), off = smoothstep(.115, .23, length(hq - vec3(0., .09, .01))), tail = smoothstep(.085, .12, -hq.z) * clamp((.13 - hq.y) / .26, 0., 1.), loose = max(max(below, tail), off * .3); loose *= loose * .4 + .6;
		vec3 r = sw - piv; float lever = .05 + .24 * loose;
		sd = mix(uSwA.xyz, uSwB, loose) * loose * lever * 1.9;
		float ph = dot(position, vec3(37., 29., 23.)); sd += (gd * sin(uSwT * (5. + 9. * blow) + ph) + cross(gd, vec3(0., 1., 0.)) * sin(uSwT * (6.5 + 8. * blow) + ph * 1.7)) * .03 * blow * (loose + .1 * off);
		vec3 c1 = (getBoneMatrix(uSwI.y) * (bindMatrix * vec4(uSwS, 1.))).xyz, ax = normalize(piv - c1), a = c1 + ax * dot(sw - c1, ax), hub = mix(piv + ax * .09, a, smoothstep(.06, -.04, dot(r, ax))); // out of the skull, the neck and the back
		vec3 rad = sw - hub; rad /= length(rad) + 1e-4; sd -= rad * min(0., dot(sd, rad)) * .92;
		sd = mix(sd, normalize(r + sd) * length(r) - r, max(below, tail)); // hair does not grow longer
	#else
		vec4 cm = texture2D(roughnessMap, vRoughnessMapUv); float sh = min(cm.r, cm.b), top = cm.r - sh, bot = cm.b - sh, x = abs(vBodyQ.x), y = vBodyQ.y;
		float arm = smoothstep(.112, .135, x) * step(.68, y), cape = uSwK > 0. ? smoothstep(.55, uSwK, y) * step(uSwK - .04, y) : 0.;
		float hem = top * (1. - arm) * smoothstep(.73, .57, y), sleeve = top * arm * smoothstep(.13, .26, x) * .55, leg = bot * smoothstep(.45, .12, y) * .6, g = max(max(hem, sleeve), max(leg, bot * cape * 1.6)) * (1. - uSuit) * step(uNano.x, 0.);
		if (g > .01) {
			vec3 n = normalize(mat3(modelMatrix) * objectNormal), q = vec3(vBodyQ.x, vBodyQ.z, y);
			float wv = sin(dot(q, vec3(38., 31., 13.)) + uSwT * (3. + 13. * blow)) * .6 + sin(dot(q, vec3(-27., 44., 27.)) + uSwT * (4.1 + 17. * blow)) * .4, lee = .3 + .7 * max(0., dot(n, gd));
			vRip = wv * g * (.12 + blow) * lee;
			sd = n * g * blow * lee * (.034 + .024 * wv) + uSwC * g * (.05 + .13 * bot * cape) + gd * blow * (bot * cape * .07 + hem * .012);
			sd -= n * min(0., dot(sd, n)); // cloth swings out, never into the body
		}
	#endif
	transformed += (bindMatrixInverse * vec4(sd * uSwA.w, 0.)).xyz;
}
#endif
`;
