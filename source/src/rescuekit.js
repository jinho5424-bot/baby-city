// What the 119 crews and the scene officers carry, all drawn in code: stretcher with blanket, first-aid bag, fire hose and water,
// police line, traffic cones, numbered evidence markers and the open rear of the ambulance.
import * as THREE from 'three';
import * as MD from './models.js';
import * as T from './tex.js';
import { lazy } from './perf.js';

const V3 = THREE.Vector3, { Parts, rbox, box, cyl } = MD.shapes;
const std = (color, roughness = .7, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
let M;
function mats() {
	if (M) return M;
	const m = MD.mats(), fab = T.fabric().normalMap;
	return M = {
		alu: m.alu, rubber: m.rubber, black: m.blackPlastic,
		orange: std(0xd8481c, .75, 0, { normalMap: fab }), pad: std(0x23262b, .8, 0, { normalMap: fab }), sheet: std(0xe9ecee, .9, 0, { side: THREE.DoubleSide }), blanket: std(0x3f6f8f, .95, 0, { side: THREE.DoubleSide }),
		cone: std(0xe8501a, .6), white: std(0xf2f2ee, .4), yellow: std(0xf2c414, .55), hose: std(0xb9b2a0, .85, 0, { normalMap: fab }),
	};
}
const meshes = (P, mat = mats()) => { const g = new THREE.Group(), G = P.build(); for (const k in G) { const o = new THREE.Mesh(G[k], mat[k]); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; g.add(o); } return lazy(g); };
const cache = {}, once = (k, f) => cache[k] ||= f();
const copy = src => { const g = src.clone(); g.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = false; }); return lazy(g); };

// a cloth lying over a body: long side along z, head end at -z
function cover(z0, z1, high, w = .37) {
	const nx = 14, nz = 22, g = new THREE.PlaneGeometry(1, 1, nx, nz), P = g.attributes.position;
	for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) {
		const u = k / nx * 2 - 1, v = j / nz, z = z0 + (z1 - z0) * Math.min(1, v * 1.03), a = Math.abs(u), foot = Math.max(0, 1 - Math.abs(z - .82) / .1) * .07, head = high ? Math.max(0, 1 - Math.abs(z + .8) / .16) * .05 : 0;
		const shut = Math.sqrt(Math.min(1, (1 - v) / .09)), body = .02 + shut * (.05 + .235 * Math.sqrt(Math.max(0, 1 - (a / .78) ** 2)) + (foot + head) * (1 - a)), hang = a > .86 ? (a - .86) * 1.5 : 0;
		P.setXYZ(i, u * w, body - hang + Math.sin(z * 17 + u * 5) * .006 + Math.sin(u * 13 + z * 4) * .005, z);
	}
	g.computeVertexNormals(); return g;
}
export const BED = .76; // height of the mattress
export function stretcher() {
	const src = once('bed', () => {
		const p = new Parts(), y = BED - .1;
		for (const s of [-1, 1]) {
			p.add('alu', cyl(.018, .018, 1.95, 8), [s * .29, y, 0], [Math.PI / 2, 0, 0]);
			for (const z of [-.72, .72]) { p.add('alu', cyl(.014, .014, y - .1, 8), [s * .27, y / 2 + .05, z * .94], [z > 0 ? .1 : -.1, 0, 0]); p.add('rubber', cyl(.075, .075, .035, 14), [s * .27, .075, z], [0, 0, Math.PI / 2]); }
			p.add('alu', cyl(.01, .01, .8, 6), [s * .31, y + .2, .1], [Math.PI / 2, 0, 0]);
			for (const z of [-.28, .48]) p.add('alu', cyl(.009, .009, .2, 6), [s * .31, y + .1, z]);
		}
		for (const z of [-.96, .96]) p.add('alu', cyl(.018, .018, .58, 8), [0, y, z], [0, 0, Math.PI / 2]);
		p.add('alu', cyl(.016, .016, .54, 8), [0, .92, -1.0], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) p.add('alu', cyl(.013, .013, .29, 8), [s * .27, y + .13, -.985], [.12, 0, 0]);
		p.add('alu', rbox(.5, .02, 1.5, .008), [0, .3, 0]);
		p.add('orange', rbox(.56, .08, 1.9, .035), [0, y + .06, 0]); p.add('white', rbox(.4, .07, .3, .03), [0, BED + .03, -.78]);
		for (const z of [-.25, .4]) p.add('pad', box(.57, .012, .05), [0, y + .105, z]);
		return meshes(p);
	}), g = copy(src);
	const over = new THREE.Mesh(once('blanket', () => cover(-.42, .95, false)), mats().blanket), full = new THREE.Mesh(once('sheet', () => cover(-.96, .95, true)), mats().sheet);
	for (const o of [over, full]) { o.position.y = BED - .02; o.castShadow = o.receiveShadow = true; o.visible = false; g.add(o); }
	g.userData = { over, full }; return g;
}
export const sheet = () => { const o = new THREE.Mesh(once('sheet', () => cover(-.96, .95, true)), mats().sheet); o.castShadow = o.receiveShadow = true; o.scale.set(1.25, 1, 1); return o; };
export const bag = () => copy(once('bag', () => {
	const p = new Parts(); p.add('orange', rbox(.46, .26, .26, .05), [0, .13, 0]); p.add('white', box(.1, .1, .004), [0, .14, .131]); p.add('white', box(.24, .035, .004), [0, .235, .13]); p.add('pad', rbox(.2, .03, .04, .012), [0, .285, 0]);
	return meshes(p);
}));
// the rear doors swung open; the stretcher disappears behind the dark cabin
export const rearDoors = z => copy(once('doors', () => {
	const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
	x.fillStyle = '#0d1013'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#23292e'; x.fillRect(18, 16, 92, 86); x.fillStyle = '#39424a'; x.fillRect(34, 26, 60, 62); x.fillStyle = '#cfe3ea'; x.fillRect(48, 18, 32, 4);
	x.fillStyle = '#1b2025'; x.beginPath(); x.moveTo(0, 128); x.lineTo(34, 88); x.lineTo(94, 88); x.lineTo(128, 128); x.fill(); x.fillStyle = '#7a3322'; x.fillRect(20, 60, 12, 30); x.fillStyle = '#59646c'; x.fillRect(96, 36, 12, 50);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
	const g = new THREE.Group(), hole = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.42), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .35, roughness: .9 })); hole.rotation.y = Math.PI; hole.position.set(0, 1.36, z - .03); g.add(hole);
	const p = new Parts(); for (const s of [-1, 1]) { const a = s * 1.75; p.add('white', rbox(.74, 1.44, .045, .02), [s * (.76 - Math.cos(1.75) * .37), 1.36, z - .02 - Math.sin(1.75) * .37], [0, a, 0]); p.add('black', box(.46, .42, .052), [s * (.76 - Math.cos(1.75) * .37), 1.72, z - .02 - Math.sin(1.75) * .37], [0, a, 0]); }
	const d = meshes(p); g.add(...d.children); g.traverse(o => { if (o.isMesh) o.updateMatrix(); }); return lazy(g);
}));

// ---------------------------------------------------------------- police line: stands, ribbon and cones, one mesh per material and scene
let ribbon;
function ribbonMat() {
	if (ribbon) return ribbon;
	const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d');
	x.fillStyle = '#f6cf12'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#17181a'; x.font = '900 40px system-ui, sans-serif'; x.textBaseline = 'middle'; x.fillText('출입금지', 30, 34); x.fillText('POLICE LINE', 300, 34); x.fillText('수사중', 700, 34);
	for (const k of [0, 880]) for (let i = 0; i < 5; i++) { x.beginPath(); const a = k + i * 28; x.moveTo(a, 0); x.lineTo(a + 14, 0); x.lineTo(a + 1, 64); x.lineTo(a - 13, 64); if (k) x.fill(); }
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
	return ribbon = new THREE.MeshStandardMaterial({ map: t, roughness: .45 });
}
// a, b: [x, z] ends; the ribbon hangs through a little and is printed on both sides
function strip(a, b, floor, pos, nor, uv, idx) {
	const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) return; const n = Math.max(2, Math.ceil(L / .8)), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
	for (const s of [1, -1]) {
		const at = pos.length / 3;
		for (let i = 0; i <= n; i++) {
			const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = floor(a[0], a[1]) * (1 - t) + floor(b[0], b[1]) * t + .98 - Math.min(.16, L * .025) * 4 * t * (1 - t);
			for (const h of [0, .075]) { pos.push(x, y + h, z); nor.push(nx * s, 0, nz * s); uv.push((s > 0 ? t : 1 - t) * L / 1.2, h ? 1 : 0); }
			if (i < n) { const k = at + i * 2; if (s > 0) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); else idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
		}
	}
}
const geoOf = (pos, nor, uv, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
export function policeLine(scene, floor) {
	const G = new THREE.Group(), segs = [], cones = []; scene.add(G); let dirty = false;
	function rebuild() {
		dirty = false; clear();
		const p = new Parts(), pos = [], nor = [], uv = [], idx = [];
		for (const s of segs) for (let i = 0; i < s.posts.length; i++) {
			const [x, z] = s.posts[i], y = floor(x, z);
			if (s.cut) { const a = i * 2.4 + 1; p.add('white', cyl(.02, .02, 1.05, 8), [x + Math.cos(a) * .5, y + .05, z + Math.sin(a) * .5], [0, a, Math.PI / 2]); p.add('black', cyl(.17, .19, .05, 16), [x, y + .16, z], [1.4, 0, a]); continue; }
			p.add('white', cyl(.02, .02, 1.05, 8), [x, y + .54, z]); p.add('black', cyl(.17, .19, .05, 16), [x, y + .03, z]); p.add('yellow', cyl(.028, .028, .12, 8), [x, y + 1.0, z]);
			if (i) strip(s.posts[i - 1], s.posts[i], floor, pos, nor, uv, idx);
		}
		for (const s of segs) if (s.end && !s.cut && s.posts.length) strip(s.posts.at(-1), s.end, floor, pos, nor, uv, idx);
		for (const [x, z, flat] of cones) { const y = floor(x, z); if (flat) p.add('cone', cyl(.03, .15, .62, 14), [x, y + .15, z], [Math.PI / 2 - .2, flat, 0]); else { p.add('cone', cyl(.03, .15, .62, 14), [x, y + .34, z]); p.add('white', cyl(.077, .101, .12, 14), [x, y + .42, z]); p.add('cone', rbox(.38, .04, .38, .015), [x, y + .02, z]); } }
		const g = p.build(); for (const k in g) { const o = new THREE.Mesh(g[k], mats()[k]); o.castShadow = o.receiveShadow = true; G.add(o); }
		if (idx.length) { const o = new THREE.Mesh(geoOf(pos, nor, uv, idx), ribbonMat()); o.castShadow = true; G.add(o); }
	}
	function clear() { for (const o of [...G.children]) { o.geometry.dispose(); G.remove(o); } }
	return { segs, cones, touch() { dirty = true; }, update() { if (dirty) rebuild(); }, remove() { clear(); scene.remove(G); segs.length = cones.length = 0; } };
}

// ---------------------------------------------------------------- numbered markers beside the evidence
const numbers = [];
function numberMat(n) {
	if (numbers[n]) return numbers[n];
	const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#f6cf12'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#141414'; x.font = '900 50px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 32, 35);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return numbers[n] = new THREE.MeshStandardMaterial({ map: t, roughness: .5, side: THREE.DoubleSide });
}
export function marker(n) {
	const geo = once('marker', () => { const a = new THREE.PlaneGeometry(.17, .22); a.rotateX(-.35); a.translate(0, .1, .04); const b = new THREE.PlaneGeometry(.17, .22); b.rotateX(-.35); b.translate(0, .1, .04); b.rotateY(Math.PI); const p = new Parts(); p.add('m', a); p.add('m', b); return p.build().m; });
	const o = new THREE.Mesh(geo, numberMat(n)); o.castShadow = o.receiveShadow = true; return o;
}

export const camera = () => copy(once('camera', () => { const p = new Parts(); p.add('black', rbox(.13, .085, .06, .012)); p.add('black', cyl(.034, .036, .07, 16), [0, 0, .06], [Math.PI / 2, 0, 0]); p.add('black', rbox(.05, .03, .04, .008), [0, .055, 0]); return meshes(p); }));

// ---------------------------------------------------------------- fire hose and its water
const RAD = 5, SEG = 26;
export function hose(scene) {
	const pos = new Float32Array((SEG + 1) * RAD * 3), nor = new Float32Array(pos.length), uv = new Float32Array((SEG + 1) * RAD * 2), idx = [];
	for (let i = 0; i <= SEG; i++) for (let k = 0; k < RAD; k++) { uv[(i * RAD + k) * 2] = i; uv[(i * RAD + k) * 2 + 1] = k / RAD; if (i < SEG) { const a = i * RAD + k, b = i * RAD + (k + 1) % RAD; idx.push(a, a + RAD, b, b, a + RAD, b + RAD); } }
	const g = geoOf(pos, nor, uv, idx), o = new THREE.Mesh(g, mats().hose); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o);
	const tip = copy(once('nozzle', () => { const p = new Parts(); p.add('black', cyl(.035, .05, .3, 12), [0, 0, .1], [Math.PI / 2, 0, 0]); p.add('alu', cyl(.03, .028, .12, 12), [0, 0, .3], [Math.PI / 2, 0, 0]); p.add('orange', rbox(.03, .16, .04, .01), [0, -.09, .05]); return meshes(p); })); scene.add(tip);
	const A = new V3(), B = new V3(), c = new V3(), d = new V3(), s = new V3(), up = new V3(), q = new V3(); let curve = null;
	return {
		// from: outlet on the engine, to: the firefighter's hands, dir: where the nozzle points
		set(from, to, dir, floor) {
			A.copy(from); B.copy(to); const L = Math.hypot(B.x - A.x, B.z - A.z), sx = -(B.z - A.z) / (L || 1), sz = (B.x - A.x) / (L || 1);
			const P = attr(g, 'position'), N = attr(g, 'normal'), at = (t, out) => { // out of the engine, along the ground in a lazy bend, up to the hands
				const x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t, w = Math.sin(t * Math.PI * 2) * Math.min(1.1, L * .09), gy = floor(x, z) + .045, e = Math.max(0, 1 - t * L / 1.1), f = Math.max(0, 1 - (1 - t) * L / 1.3);
				return out.set(x + sx * w, gy + (A.y - gy) * e * e * (3 - 2 * e) + (B.y - gy) * f * f * (3 - 2 * f), z + sz * w);
			};
			for (let i = 0; i <= SEG; i++) {
				at(i / SEG, c); at(Math.min(1, i / SEG + .01), d); if (i === SEG) { at(.99, d); d.subVectors(c, d); } else d.sub(c); d.normalize(); s.set(d.z, 0, -d.x); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize(); up.crossVectors(d, s);
				for (let k = 0; k < RAD; k++) { const a = k / RAD * Math.PI * 2; q.copy(s).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); const j = (i * RAD + k) * 3; N[j] = q.x; N[j + 1] = q.y; N[j + 2] = q.z; P[j] = c.x + q.x * .036; P[j + 1] = c.y + q.y * .036; P[j + 2] = c.z + q.z * .036; }
			}
			g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
			tip.position.copy(B); tip.lookAt(q.copy(B).add(dir));
		},
		remove() { scene.remove(o, tip); g.dispose(); },
	};
}
const attr = (g, k) => g.attributes[k].array;

let drop;
export function water(scene, many) {
	const N = many ? 260 : 120, pos = new Float32Array(N * 3).fill(-99), vel = new Float32Array(N * 3), life = new Float32Array(N), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	if (!drop) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), q = x.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.4, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32); drop = new THREE.CanvasTexture(c); }
	const o = new THREE.Points(g, new THREE.PointsMaterial({ map: drop, color: 0xcfdde4, size: .3, transparent: true, opacity: .42, depthWrite: false, sizeAttenuation: true })); o.frustumCulled = false; scene.add(o);
	let at = 0, owed = 0;
	return {
		// a jet from `from` that comes down on `to`; onHit(x, y, z) for a few of the drops
		update(dt, from, to, onHit) {
			if (from) {
				owed += dt * N / .75; const L = Math.max(1, Math.hypot(to.x - from.x, to.z - from.z)), t = L / 15, vy = (to.y - from.y) / t + 4.9 * t;
				while (owed >= 1) {
					owed--; const i = at++ % N, j = i * 3, k = Math.random() * dt, sp = .055 * 15; life[i] = t * (.96 + Math.random() * .12);
					vel[j] = (to.x - from.x) / t + (Math.random() - .5) * sp; vel[j + 1] = vy + (Math.random() - .5) * sp; vel[j + 2] = (to.z - from.z) / t + (Math.random() - .5) * sp;
					pos[j] = from.x + vel[j] * k; pos[j + 1] = from.y + vel[j + 1] * k; pos[j + 2] = from.z + vel[j + 2] * k;
				}
			}
			for (let i = 0; i < N; i++) if (life[i] > 0) {
				const j = i * 3; vel[j + 1] -= 9.8 * dt; pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
				if ((life[i] -= dt) <= 0) { if (onHit && Math.random() < .12) onHit(pos[j], pos[j + 1], pos[j + 2]); pos[j + 1] = -99; }
			}
			g.attributes.position.needsUpdate = true;
		},
		remove() { scene.remove(o); g.dispose(); o.material.dispose(); },
	};
}
