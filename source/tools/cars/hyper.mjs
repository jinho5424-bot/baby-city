// The bought-in hypercars: free CC-BY models from Sketchfab (authors in assets/CREDITS.md; fetched from the Objaverse copy) -> assets/cars.
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
//   node tools/cars/hyper.mjs <folder with zudlic.glb afsona.glb imag.glb elec.glb samjok.glb> [name ...]        (run in source/)
// The files look exactly like those of build.mjs: <name>.glb has the medium and far level, <name>_hi.glb the full one; the car's entry goes to
// src/carindex.json and new colours are added at the end of src/carpalette.json. Makers' logos and number plates are left out.
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';

const SRC = process.argv[2], OUT = '../assets/cars';
await MeshoptEncoder.ready; await MS.ready;
const quiet = { debug() { }, info() { }, warn: console.warn, error: console.error };
const io = new NodeIO().setLogger(quiet).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

// ---- colours of everything that is not paint, glass or a lamp: linear r, g, b, metal, rough
const SW = {
	black: [.012, .012, .013, 0, .5], gloss: [.012, .012, .014, 0, .1], matt: [.02, .02, .021, 0, .85], carbon: [.03, .031, .034, .3, .28], rubber: [.014, .014, .014, 0, .86], steel: [.5, .51, .52, 1, .35], dark: [.07, .072, .078, 1, .32], disc: [.3, .29, .28, 1, .4], chrome: [.8, .8, .8, 1, .08],
	leather: [.025, .025, .027, 0, .55], suede: [.03, .03, .033, 0, .9], red: [.5, .012, .01, 0, .3], navy: [.012, .05, .13, 0, .5], amber: [.72, .3, .02, .3, .35], blue: [.01, .09, .55, .4, .35], glow: [.1, .45, .9, 0, .3], rim: [.055, .056, .06, .9, .3], cream: [.46, .45, .43, 0, .6],
};
const PAL = 'src/carpalette.json', palette = JSON.parse(fs.readFileSync(PAL)), swatch = {};
for (const k in SW) { const s = JSON.stringify(SW[k]); let i = palette.findIndex(p => JSON.stringify(p) === s); if (i < 0) i = palette.push(SW[k]) - 1; swatch[k] = i; }
if (palette.length > 256) throw new Error('palette full');

// ---- reading: every mesh as loose triangles in its own metres
async function read(file, scale) {
	const d = await io.read(path.join(SRC, file + '.glb')), out = [];
	for (const n of d.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) {
		const mat = p.getMaterial()?.getName() || ''; if (CARS[file].skip?.test(n.getName())) continue;
		const M = new THREE.Matrix4().fromArray(n.getWorldMatrix()), N3 = new THREE.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0, a = p.getAttribute('POSITION'), b = p.getAttribute('NORMAL'), I = p.getIndices(), cnt = I ? I.getCount() : a.getCount();
		const P = new Float32Array(cnt * 3), N = new Float32Array(cnt * 3), v = new THREE.Vector3(), e = [];
		for (let i = 0; i < cnt; i++) { const t = i - i % 3, j = flip ? t + [0, 2, 1][i % 3] : i, k = I ? I.getScalar(j) : j; v.fromArray(a.getElement(k, e)).applyMatrix4(M).multiplyScalar(scale).toArray(P, i * 3); if (b) v.fromArray(b.getElement(k, e)).applyMatrix3(N3).normalize().toArray(N, i * 3); }
		out.push({ node: n.getName(), mat: CARS[file].name?.(n.getName(), mat) || mat, P, N });
	}
	return out;
}
const tri = (P, t) => [(P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, (P[t * 9 + 1] + P[t * 9 + 4] + P[t * 9 + 7]) / 3, (P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3];
// one number per triangle: pieces that hang together. crease: a sharper edge than this (cosine) also separates two pieces
function pieces(P, N, crease) {
	const nt = P.length / 9, at = new Map(), id = new Uint32Array(nt * 3); for (let i = 0; i < nt * 3; i++) { const k = `${Math.round(P[i * 3] * 5e3)},${Math.round(P[i * 3 + 1] * 5e3)},${Math.round(P[i * 3 + 2] * 5e3)}`; let v = at.get(k); if (v === undefined) at.set(k, v = at.size); id[i] = v; }
	const par = Uint32Array.from({ length: nt }, (_, i) => i), f = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, edge = new Map();
	const fn = t => { const a = new THREE.Vector3().fromArray(P, t * 9), b = new THREE.Vector3().fromArray(P, t * 9 + 3).sub(a), c = new THREE.Vector3().fromArray(P, t * 9 + 6).sub(a); return b.cross(c).normalize(); }, nn = crease ? Array.from({ length: nt }, (_, t) => fn(t)) : null;
	for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const a = id[t * 3 + k], b = id[t * 3 + (k + 1) % 3]; if (a === b) continue; const q = a < b ? a * 4194304 + b : b * 4194304 + a, o = edge.get(q); if (o === undefined) edge.set(q, t); else if (!crease || nn[o].dot(nn[t]) > crease) par[f(o)] = f(t); }
	return Uint32Array.from({ length: nt }, (_, t) => f(t));
}
const spans = (P, L) => { const m = new Map(); L.forEach((k, t) => { let g = m.get(k); if (!g) m.set(k, g = { n: 0, lo: [99, 99, 99], hi: [-99, -99, -99] }); g.n++; for (let i = 0; i < 9; i++) { g.lo[i % 3] = Math.min(g.lo[i % 3], P[t * 9 + i]); g.hi[i % 3] = Math.max(g.hi[i % 3], P[t * 9 + i]); } }); return m; };

// ---- the cars. sort(node, material, centre of the triangle in raw units, piece) -> [part, material or swatch] or null = left out
const RIM = { Disks: 'rim', Brake: 'red', Tyre: 'rubber', DiscHold: 'rim', Brakes: 'red', Discs: 'rim', DiscDecor: 'steel', Tyres: 'rubber', Bolts: 'steel', TireBrake: 'disc', Tire: 'rubber', Rims: 'rim', BrakeCaliperBlue: 'blue', RimBlueVeins: 'amber', 'Rims.001': 'dark', Thread: 'rubber', Sidewall: 'rubber', Brake_Disc: 'disc', calipers: 'red', WheelNut: 'dark' };
const CARS = {
	zudlic: {
		scale: .2135, flat: true, wheels: 'zudlic', sort(n, m, c) {
			const left = c[0] > -1.05 * .2135, door = left ? 'door' : 'body';
			if (/^(Logo|Plane\.002)/.test(n)) return null;
			if (/^Doors_0|^DoorHandle|^SideMirror/.test(n)) return [door, m === 'DoorHandle' ? 'gloss' : 'paint'];
			if (/^Plane\.003/.test(n)) return [door, 'chrome'];
			if (/^SideWindows/.test(n)) return [door, 'glass'];
			if (/^(Windshield_0|MainEngineCover_1)/.test(n)) return ['body', 'glass'];
			if (m === 'Windshields') return ['body', 'lens'];
			return ['body', { CarBody: 'paint', HoneyCombs: 'dark', CarFloor: 'matt', CoversAndParts: 'carbon', 'ExhaustPipe.001': 'chrome', FrontBumperTagMaterial: 'carbon', 'Headlights.001': 'head', HeadlightsDoubleMain: 'head', 'Material.002': 'gloss', SideAirPasser: 'matt', SideAirThroughParts: 'red', RearLightsGlass: 'tail', RearLights: 'tail', 'Tumanka.001': 'head' }[m]];
		},
	},
	afsona: {
		scale: 1.045, up: 1.05, wheels: 'afsona', sort(n, m, c) {
			const o = +/_(\d+)/.exec(n)?.[1];
			if (n.startsWith('mesh_') || [73, 126, 128].includes(o)) return null;
			if (o >= 97 && o <= 118) return ['steer', { CarbonFiber: 'carbon', BlackMetallic: 'dark', DarkerMetallic: 'steel', RimBloodVeins: 'red' }[m] || 'black'];
			if ([90, 91, 92, 93, 95, 120].includes(o)) return ['cabin', { InteriorVelvet: 'suede', Seats: 'navy', CarbonFiber: 'carbon' }[m] || 'gloss'];
			const door = [31, 32, 82, 88, 136].includes(o) && c[0] > 0 ? 'door' : 'body';
			if (m === 'WindowsGlass') return [door, o === 26 || o === 32 ? 'glass' : 'gloss'];
			return [door, { CarBodyDarkBlue: 'paint', CarUnder: 'matt', FrontGrille: 'black', BlackTemperedGlassRoof: 'gloss', HeadlightsWhite: 'head', CarbonFiber: 'carbon', BlackMetallic: 'dark', HeadlightsGlass: 'lens', HeadlightsInvisiblePart: 'dark', LightMetal: 'steel', BluLineLight: 'glow' }[m] || (/^RearLight/.test(m) ? 'tail' : 'gloss')];
		},
	},
	imag: {
		scale: .195, wheels: 'imag', sort(n, m, c) {
			if (/Logo|Charge(Icon)/.test(m)) return null;
			if (/^SideMirrors\.001/.test(n)) return ['body', 'chrome'];
			if (m === 'Glass') return ['body', /^CarBody\.00[13]/.test(n) ? 'glass' : 'lens'];
			if (m === 'CarSurface') return ['body', c[1] < 1.02 * .195 ? 'carbon' : 'paint'];
			return ['body', { HeadlightsEdge: 'gloss', Tumanka: 'head', BacklightEdge: 'gloss', Backlight: 'tail', ExhaustPipeEdge: 'dark', ExhaustPipe: 'steel', Doorstep: 'carbon', Headlights: 'head', ChargeLid: 'paint' }[m]];
		},
	},
	// has its own inside; badges, lettering and hub caps with the maker's sign are left out
	samjok: {
		scale: 1, wheels: 'samjok', cabin: true, skip: /^roadster\.0(38|39|42|71|77|79)_|^TR\.DEF-Wheel\..*_mirror_/, name: (n, m) => /^TR\.DEF-Wheel\./.test(n) && m.startsWith('Metal') ? 'WheelNut' : m, sort(n, m, c) {
			const o = +/^roadster\.(\d+)/.exec(n)?.[1], side = c[0] > 0 && [15, 18, 19, 20, 59].includes(o) ? 'door' : 'body';
			if (o === 14) return ['steer', 'dark'];
			if ([8, 9, 10, 12].includes(o)) return ['cabin', o === 8 ? 'suede' : o === 12 ? 'gloss' : 'cream'];
			if (o === 19 || o === 11) return [side, 'chrome'];
			if (o === 27) return ['body', 'dark'];
			if (o === 50) return null; if (o === 44) return ['body', 'tail']; // hundreds of tiny diodes under a clear strip: the strip itself glows
			return [side, { car_main_paint: 'paint', Glass_mid_tint: 'glass', Glass_Tint_max: 'gloss', Glass_Clear: 'lens', headlights_AHO: 'head', headlights_main: 'head', ior_1: 'tail', carbon_fibre: 'carbon', chrome: 'dark', grill: 'black', non_lustrous_metal: 'matt', Glass_Amber: 'amber', licence_plate_light: 'steel' }[m] || (/^Glass_rear/.test(m) ? 'tail' : /^indicator/.test(m) ? 'amber' : 'gloss')];
		},
	},
	elec: { scale: .00106, wheels: 'imag', sort: null },
};

// ---- triangles -> indexed mesh, simplified (as in build.mjs)
function weld(parts, soft = 40) {
	const map = new Map(), pos = [], nor = [], pal = [], idx = [];
	for (const { P, N, S } of parts) for (let i = 0; i < P.length / 3; i++) {
		const s = S[i / 3 | 0], key = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)},${Math.round(N[i * 3] * soft)},${Math.round(N[i * 3 + 1] * soft)},${Math.round(N[i * 3 + 2] * soft)},${s}`;
		let v = map.get(key); if (v === undefined) { v = pal.length; map.set(key, v); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); pal.push(s); }
		idx.push(v);
	}
	return { pos: new Float32Array(pos), nor: new Float32Array(nor), pal, idx: new Uint32Array(idx) };
}
function level(m, tris, err, { prune = true, sloppy = false } = {}) {
	const n = m.pal.length, at = new Float32Array(n * 4); let idx = m.idx;
	for (let i = 0; i < n; i++) at.set([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], m.pal[i]], i * 4);
	for (let e = err; idx.length / 3 > tris * 1.08 && e < .12; e *= 1.4) idx = MS.simplifyWithAttributes(m.idx, m.pos, 3, at, 4, [.25, .25, .25, .05], null, Math.floor(tris) * 3, e, prune ? ['Prune'] : [])[0];
	if (sloppy && idx.length / 3 > tris * 1.6) idx = MS.simplifySloppy(m.idx, m.pos, 3, null, Math.floor(tris) * 3, .3)[0];
	const re = new Map(), o = { pos: [], nor: [], pal: [], idx: [] };
	for (const v of idx) { let k = re.get(v); if (k === undefined) { k = re.size; re.set(v, k); for (let j = 0; j < 3; j++) { o.pos.push(m.pos[v * 3 + j]); o.nor.push(m.nor[v * 3 + j]); } o.pal.push(m.pal[v]); } o.idx.push(k); }
	return o;
}
const join = L => { const o = { pos: [], nor: [], pal: [], idx: [] }; for (const b of L) { const k = o.pal.length; for (const f of ['pos', 'nor', 'pal']) for (const v of b[f]) o[f].push(v); for (const i of b.idx) o.idx.push(i + k); } return o; };
const moved = (m, f, g = (x, y, z) => [x, y, z]) => { const o = { pos: [], nor: [], pal: [...m.pal], idx: [...m.idx] }; for (let i = 0; i < m.pal.length; i++) { o.pos.push(...f(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2])); o.nor.push(...g(m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2])); } return o; };
// a round tyre with a tread groove or two, turned on a lathe: outside faces +x
function tyre(R, ri, x0, x1, seg, fine) {
	const w = x1 - x0, b = w * .13, prof = fine ? [[x1 - b * .3, ri], [x1, ri + (R - ri) * .35], [x1, R - b], [x1 - b * .35, R - b * .3], [x1 - b, R], [x1 - w * .33, R], [x1 - w * .34, R - .007], [x1 - w * .38, R - .007], [x1 - w * .39, R], [x0 + w * .39, R], [x0 + w * .38, R - .007], [x0 + w * .34, R - .007], [x0 + w * .33, R], [x0 + b, R], [x0 + b * .35, R - b * .3], [x0, R - b], [x0, ri + (R - ri) * .35], [x0 + b * .3, ri]] : [[x1 - b * .3, ri], [x1, (ri + R) / 2], [x1 - b, R], [x0 + b, R], [x0, (ri + R) / 2]];
	const m = { pos: [], nor: [], pal: [], idx: [] }, nrm = prof.map((_, i) => { const a = prof[Math.max(0, i - 1)], c = prof[Math.min(prof.length - 1, i + 1)], dx = c[0] - a[0], dr = c[1] - a[1], l = Math.hypot(dx, dr) || 1; return [dr / l, -dx / l]; });
	prof.forEach(([x, r], i) => { for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2; m.pos.push(x, r * Math.cos(a), r * Math.sin(a)); m.nor.push(nrm[i][0], nrm[i][1] * Math.cos(a), nrm[i][1] * Math.sin(a)); m.pal.push(swatch.rubber); } });
	for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, a = i * seg + j, b2 = i * seg + k; m.idx.push(a, a + seg, b2, b2, a + seg, b2 + seg); }
	// the profile runs from the outer bead over the tread to the inner bead: wind so that it faces away from the axle
	const P = m.pos, t = Math.floor(prof.length / 2) * seg * 6 - seg * 6, [a, b3, c] = m.idx.slice(t, t + 3), u = [0, 1, 2].map(k => P[b3 * 3 + k] - P[a * 3 + k]), v = [0, 1, 2].map(k => P[c * 3 + k] - P[a * 3 + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
	if (n[0] * m.nor[a * 3] + n[1] * m.nor[a * 3 + 1] + n[2] * m.nor[a * 3 + 2] < 0) for (let i = 0; i < m.idx.length; i += 3) [m.idx[i + 1], m.idx[i + 2]] = [m.idx[i + 2], m.idx[i + 1]];
	return m;
}

// flat-shaded sources: one normal per corner again, except across edges sharper than about 35 degrees
function smooth(g) {
	const { P, N } = g, nt = P.length / 9, F = new Float32Array(nt * 3), at = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
	for (let t = 0; t < nt; t++) { a.fromArray(P, t * 9); b.fromArray(P, t * 9 + 3).sub(a); c.fromArray(P, t * 9 + 6).sub(a); b.cross(c); if (b.x * N[t * 9] + b.y * N[t * 9 + 1] + b.z * N[t * 9 + 2] < 0) b.negate(); b.toArray(F, t * 3); for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3, q = `${Math.round(P[i] * 5e3)},${Math.round(P[i + 1] * 5e3)},${Math.round(P[i + 2] * 5e3)}`; let l = at.get(q); if (!l) at.set(q, l = []); l.push(t, k); } }
	for (const l of at.values()) for (let i = 0; i < l.length; i += 2) { const t = l[i]; a.fromArray(F, t * 3); const la = a.length() || 1; c.set(0, 0, 0); for (let j = 0; j < l.length; j += 2) { b.fromArray(F, l[j] * 3); if (b.dot(a) >= .82 * la * b.length()) c.add(b); } c.normalize(); if (c.lengthSq() > .5) c.toArray(N, t * 9 + l[i + 1] * 3); }
}

// ---- rays
const rc = new THREE.Ray();
class Solid {
	constructor(L) { const n = L.reduce((a, p) => a + p.length, 0), P = new Float32Array(n); let o = 0; for (const p of L) { P.set(p, o); o += p.length; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.bvh = new MeshBVH(g); }
	hit(o, d) { rc.origin.set(...o); rc.direction.set(...d).normalize(); return this.bvh.raycastFirst(rc, THREE.DoubleSide); }
}
const DIRS = (() => { let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), L = []; while (L.length < 28) { const v = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], l = Math.hypot(...v); if (l < 1 && l > .1) L.push(v.map(q => q / l)); } return L; })();
function shade(m, solid) { // share of the sky each corner sees
	const seen = new Map(); m.ao = m.pal.map((_, i) => {
		const p = m.pos.slice(i * 3, i * 3 + 3), n = m.nor.slice(i * 3, i * 3 + 3), k = [...p.map(v => Math.round(v * 400)), ...n.map(v => Math.round(v * 4))].join(); if (seen.has(k)) return seen.get(k);
		const o = p.map((v, j) => v + n[j] * .006); let h = 0, t = 0; for (const d of DIRS) { const w = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], s = w > 0 ? 1 : -1, q = solid.hit(o, d.map(v => v * s)); t += Math.abs(w); if (!q || q.distance > 1.2) h += Math.abs(w); }
		const a = Math.min(1, Math.max(0, .25 + .75 * (h / t) ** .8)); seen.set(k, a); return a;
	}); return m;
}

const cache = {}, raw = async f => cache[f] ||= await read(f, CARS[f].scale);
// a wheel, standing at the origin and facing +x, made from the left wheels of a car: { R, width, rim, hub }
async function wheel(f, front) {
	const L = await raw(f), up = 1, P = [], pick = L.filter(p => RIM[p.mat] && !(f === 'afsona' && [126, 128].includes(+/_(\d+)/.exec(p.node)?.[1]))), mid = pick.reduce((a, p) => { for (let i = 0; i < p.P.length; i += 3) { a[0] = Math.min(a[0], p.P[i]); a[1] = Math.max(a[1], p.P[i]); } return a; }, [99, -99]), cx = (mid[0] + mid[1]) / 2;
	for (const p of pick) for (let t = 0; t < p.P.length / 9; t++) { const c = tri(p.P, t); if (c[0] > cx && c[2] > 0 === front) P.push([p, t]); }
	const b = { lo: [99, 99, 99], hi: [-99, -99, -99] }; for (const [p, t] of P) if (RIM[p.mat] === 'rubber') for (let i = 0; i < 9; i++) { b.lo[i % 3] = Math.min(b.lo[i % 3], p.P[t * 9 + i]); b.hi[i % 3] = Math.max(b.hi[i % 3], p.P[t * 9 + i]); }
	// front wheels may stand turned in: the disc's own axis is found from its rim
	const c = [0, 1, 2].map(k => (b.lo[k] + b.hi[k]) / 2), R = (b.hi[1] - b.lo[1]) / 2, xx = { a: 0, b: 0 };
	for (const [p, t] of P) if (RIM[p.mat] === 'rubber') for (let k = 0; k < 3; k++) { const x = p.P[t * 9 + k * 3] - c[0], z = p.P[t * 9 + k * 3 + 2] - c[2]; if (Math.abs(p.P[t * 9 + k * 3 + 1] - c[1]) < R * .3) { xx.a += x * z; xx.b += z * z; } }
	const turn = Math.atan2(xx.a, xx.b), cs = Math.cos(turn), sn = Math.sin(turn), fix = (x, y, z) => [x * cs - z * sn, y, x * sn + z * cs], out = { rim: { P: [], N: [], S: [] }, hub: { P: [], N: [], S: [] } }; let x0 = 9, x1 = -9;
	for (const [p, t] of P) {
		const s = RIM[p.mat]; if (s === 'rubber') { for (let k = 0; k < 3; k++) { const q = fix(p.P[t * 9 + k * 3] - c[0], 0, p.P[t * 9 + k * 3 + 2] - c[2]); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); } continue; }
		const o = /^(Brake|Brakes|BrakeCaliperBlue|calipers)$/.test(p.mat) ? out.hub : out.rim; o.S.push(swatch[s]); for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3; o.P.push(...fix(p.P[i] - c[0], p.P[i + 1] - c[1], p.P[i + 2] - c[2])); o.N.push(...fix(p.N[i], p.N[i + 1], p.N[i + 2])); }
	}
	let ro = 0; for (let i = 0; i < out.rim.P.length; i += 3) ro = Math.max(ro, Math.hypot(out.rim.P[i + 1], out.rim.P[i + 2]));
	return { c, cx, R, ro: Math.min(ro, R * .86), x0, x1, turn, rim: weld([out.rim]), hub: weld([out.hub]) };
}

async function track() { // the track car comes as one grey body: canopy, lamps and carbon parts are told apart by the pieces they are made of
	const L = await raw('elec'), n = L.reduce((a, p) => a + p.P.length, 0), P = new Float32Array(n), N = new Float32Array(n); let o = 0; for (const p of L) { P.set(p.P, o); N.set(p.N, o); o += p.P.length; }
	const I = pieces(P, N), G = spans(P, I), main = [...G].sort((a, b) => b[1].n - a[1].n)[0][0], mt = []; I.forEach((k, t) => { if (k === main) mt.push(t); });
	const mp = new Float32Array(mt.length * 9); mt.forEach((t, i) => mp.set(P.subarray(t * 9, t * 9 + 9), i * 9)); const J = pieces(mp, null, .985), H = spans(mp, J);
	return { P, N, I, G, main, mt, J, H };
}

// ---- one car: { 'part.material': { P, N, S } } in the game's space: ground at 0, origin between the axles, +z forwards, +x = the car's left
const SPECIAL = ['paint', 'glass', 'lens', 'head', 'tail'];
const box = (g, w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z); return [b.attributes.position.array, b.attributes.normal.array]; };
const PLACE = { // cab: how far the cabin moves along z to sit under this roof; eye: how far the driver's eyes are under the roof; plate heights
	zudlic: { cab: -.16, eye: .155, plateF: .3, plateR: .4 }, afsona: { cab: 0, plateF: .34, plateR: .4 }, imag: { cab: -.1, eye: .175, plateF: .3, plateR: .3 },
	samjok: { cab: 0, eye: .15, plateF: .3, plateR: .55 },
	elec: { cab: -.2, plateF: .24, plateR: .42, axles: [.925, -1.95], ground: -1.625, track: [.86, .845] },
};
// so: everything there is; key: the piece each triangle belongs to
function outward(so, P, N, key) {
	const by = new Map(); key.forEach((k, t) => { let l = by.get(k); if (!l) by.set(k, l = []); l.push(t); }); let n0 = 0;
	for (const l of by.values()) {
		let v = 0; for (let i = 0; i < l.length; i += Math.ceil(l.length / 60)) { const t = l[i], c = tri(P, t), n = tri(N, t); for (const d of DIRS) { const s = Math.sign(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]); for (const g of [1, -1]) if (!so.hit(c.map((x, j) => x + n[j] * .003 * g), d.map(x => x * s * g))) v += g; } }
		const turn = v < 0; if (turn) n0 += l.length;
		for (const t of l) { // the winding follows the normals
			if (turn) for (let k = 0; k < 9; k++) N[t * 9 + k] *= -1;
			const q = t * 9, e = [0, 1, 2].map(k => P[q + 3 + k] - P[q + k]), f = [0, 1, 2].map(k => P[q + 6 + k] - P[q + k]), n = tri(N, t);
			if ((e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2] < 0) for (let k = 0; k < 3; k++) for (const A of [P, N]) { const x = A[q + 3 + k]; A[q + 3 + k] = A[q + 6 + k]; A[q + 6 + k] = x; }
		}
	} return n0;
}
// what the driver sees inside: the soft shell of the donor cabin turned inwards, and a lining (dashboard top, door cards, ceiling, floor, bulkhead)
// that follows the inside of the bodywork, measured with rays
function tub(G, at, add) {
	const of = r => new Solid(Object.entries(G).filter(([k]) => r.test(k)).map(([, g]) => Float32Array.from(g.P))), hard = of(/^(body|door)\.(paint|trim|tail|head)/), all = of(/^(body|door)\.(paint|trim|glass)/), clear = of(/^(body|door)\.glass/);
	const g = G['cabin.trim'], C = [0, .62, at.steer[2] - .45]; // the shell faces the people
	g.S.forEach((s, t) => { if (s !== swatch.suede) return; const c = tri(g.P, t), n = tri(g.N, t); if (n[0] * (C[0] - c[0]) + n[1] * (C[1] - c[1]) + n[2] * (C[2] - c[2]) >= 0) return; const q = t * 9; for (let k = 0; k < 9; k++) g.N[q + k] *= -1; for (let k = 0; k < 3; k++) for (const A of [g.P, g.N]) { const x = A[q + 3 + k]; A[q + 3 + k] = A[q + 6 + k]; A[q + 6 + k] = x; } });
	const sheet = (key, rows, face, col) => { for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1]; for (let q of [[a, b, c], [a, c, d]]) {
		if (q.some(p => !p)) continue; const e = q[1].map((v, k) => v - q[0][k]), f = q[2].map((v, k) => v - q[0][k]); let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n); if (l < 1e-9) continue; n = n.map(v => v / l);
		if (n[0] * face[0] + n[1] * face[1] + n[2] * face[2] < 0) { q = [q[0], q[2], q[1]]; n = n.map(v => -v); } add(key, q.flat(), [...n, ...n, ...n], swatch[col], 0); } } };
	const st = at.steer, zd = st[2] + .13, top = st[1] + .075, y0 = .17, back = st[2] - 1.12, X = Array.from({ length: 13 }, (_, i) => i / 6 - 1), Z = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
	const wide = (y, z, s) => { const h = all.hit([s * .2, y, z], [s, 0, 0]); return Math.min(.82, h ? h.distance + .2 - .025 : .8); }, up = (x, z) => { const h = all.hit([x, .5, z], [0, 1, 0]); return h ? h.point.y : null; };
	const dash = Z(zd, zd + 1.05, 14).map((z, i) => X.map(x => { const w = wide(top - .05, z, Math.sign(x) || 1), px = x * w, u = up(px, z); return [px, Math.min(top + Math.min(i, 2) * .012 - Math.abs(x) ** 4 * .03, (u ?? 9) - .012), z]; }));
	sheet('cabin.trim', dash, [0, 1, 0], 'suede');
	sheet('cabin.trim', [dash[0], dash[0].map(([x, y, z]) => [x, y - .1, z + .02]), dash[0].map(([x, y, z]) => [x, y - .2, z + .1]), dash[0].map(([x, , z]) => [x, y0, z + .3])], [0, 0, -1], 'leather');
	for (const s of [-1, 1]) { // from the floor to the foot of the side window
		const card = Z(back, zd + .06, 12).map(z => { let sill = .55; for (let y = .55; y < .95; y += .02) { const a = hard.hit([s * .2, y, z], [s, 0, 0]), b = clear.hit([s * .2, y, z], [s, 0, 0]); if (b && (!a || b.distance < a.distance + .03) || !a) break; sill = y; } return [y0, .32, .46, sill - .05, sill].map((y, i) => [s * (wide(Math.max(y, .3), z, s) - (i === 2 ? .035 : 0) - (i === 4 ? -.02 : 0)), y, z]); });
		sheet(s > 0 && at.door ? 'door.trim' : 'cabin.trim', card, [-s, 0, 0], 'suede');
	}
	for (const k of ['body.paint', 'body.trim', 'body.gloss', 'door.paint', 'door.trim']) if (G[k]) { // roof pillars and window frames are only skin-deep from outside: the same shapes again, facing in
		const { P, N } = G[k], n0 = G[k].S.length; for (let t = 0; t < n0; t++) {
			const c = tri(P, t), n = tri(N, t); if (c[1] < top - .04 || c[2] < back - .05 || c[2] > zd + 1.1 || Math.abs(c[0]) > .86 || n[1] + n[0] * Math.sign(c[0]) < .15) continue;
			const from = [c[0] - n[0] * .012, c[1] - n[1] * .012, c[2] - n[2] * .012], to = [at.steer[0] * Math.sign(c[0]) * .5 - from[0], top + .16 - from[1], st[2] - .45 - from[2]], l = Math.hypot(...to), h = hard.hit(from, to.map(v => v / l)); if (h && h.distance < l - .05) continue;
			const a = [], b = []; for (const v of [0, 2, 1]) for (let j = 0; j < 3; j++) { const q = t * 9 + v * 3 + j; a.push(P[q] - N[q] * .009); b.push(-N[q]); } add(k.startsWith('door') ? 'door.trim' : 'cabin.trim', a, b, swatch.suede, 0);
		}
	}
	sheet('cabin.trim', Z(back, zd + .06, 12).map(z => X.map(x => { const px = x * .66, a = hard.hit([px, .6, z], [0, 1, 0]), b = clear.hit([px, .6, z], [0, 1, 0]); return a && a.point.y > .8 && (!b || b.distance > a.distance - .004) ? [px, a.point.y - .012, z] : null; })), [0, -1, 0], 'suede');
	sheet('cabin.trim', [back, zd + .4].map(z => [[-.8, y0, z], [.8, y0, z]]), [0, 1, 0], 'matt');
	sheet('cabin.trim', [y0, .5, .8].map(y => X.map(x => [x * wide(Math.max(y, .3), back, Math.sign(x) || 1), y, back])), [0, 0, 1], 'suede');
}
async function assemble(name) {
	const C = CARS[name], Q = PLACE[name], up = C.up || 1, G = {}, W = { F: await wheel(C.wheels, true), R: await wheel(C.wheels, false) }, at = {};
	const add = (key, P, N, s, t) => { const g = G[key] ||= { P: [], N: [], S: [] }; for (let k = 0; k < 9; k++) { g.P.push(P[t * 9 + k]); g.N.push(N[t * 9 + k]); } g.S.push(s); };
	const own = Q.axles ? null : W, mx = own ? W.F.cx : 0, zm = Q.axles ? (Q.axles[0] + Q.axles[1]) / 2 : (W.F.c[2] + W.R.c[2]) / 2, y0 = Q.ground ?? W.F.c[1] - W.F.R;
	const put = (L, sort, dz = 0) => { for (const p of L) {
		const n = p.P.length / 9, P = new Float32Array(p.P.length), N = new Float32Array(p.N.length); for (let i = 0; i < P.length; i += 3) { P[i] = p.P[i] - mx; P[i + 1] = (p.P[i + 1] - y0) * up; P[i + 2] = p.P[i + 2] - zm + dz; const l = Math.hypot(p.N[i], p.N[i + 1] / up, p.N[i + 2]) || 1; N[i] = p.N[i] / l; N[i + 1] = p.N[i + 1] / up / l; N[i + 2] = p.N[i + 2] / l; }
		for (let t = 0; t < n; t++) { const r = sort(p, t); if (!r || !r[1]) { if (r) throw new Error(`${name}: ${p.node} ${p.mat}`); continue; } add(r[0] + '.' + (SPECIAL.includes(r[1]) ? r[1] : 'trim'), P, N, SPECIAL.includes(r[1]) ? 0 : swatch[r[1]], t); }
	} };
	if (name === 'elec') {
		const { P, N, I, G: Gs, main, mt, J, H } = await track(), can = [...H].filter(([, g]) => g.n > 5000 && g.hi[1] > -.5 && g.lo[0] < -.6)[0][0], glass = new Set(); mt.forEach((t, i) => { if (J[i] === can) glass.add(t); });
		// some pieces are inside out: whichever side sees more of the sky is the outside
		const so = new Solid([P]), key = new Uint32Array(I.length); I.forEach((k, t) => { key[t] = k * 2; }); mt.forEach((t, i) => { key[t] = J[i] * 2 + 1; });
		outward(so, P, N, key);
		put([{ P, N, node: '', mat: '' }], (_, t) => {
			const c = tri(P, t); if (I[t] === main) return ['body', glass.has(t) ? c[2] > -.6 ? 'glass' : 'gloss' : c[1] < -1.42 ? 'carbon' : 'paint'];
			const g = Gs.get(I[t]), w = g.hi[0] - g.lo[0]; if (g.lo[2] > 1.3 && g.hi[1] < -1.02 && Math.abs(c[0]) > .65 && w < .2) return ['body', 'head'];
			return ['body', /* the bonnet */ g.lo[2] > .1 && w > 1 && g.hi[1] > -1.1 ? 'paint' : 'carbon'];
		});
		// lamps the grey body has no pieces for: a light bar under the tail, and daytime lights in the front wings
		at.bar = true;
	} else put((await raw(name)).filter(p => !RIM[p.mat]), (p, t) => { const c = tri(p.P, t); return C.sort(p.node, p.mat, c); });
	if (name !== 'elec') { const so = new Solid(Object.entries(G).filter(([k]) => !/^(steer|cabin)|lens/.test(k)).map(([, g]) => Float32Array.from(g.P))); for (const k in G) outward(so, G[k].P, G[k].N, pieces(G[k].P, G[k].N)); }
	if (C.cabin) { const g = G['cabin.trim']; g.S.forEach((s, t) => { // its own lining is a single sheet: it faces the people
		if (s !== swatch.suede) return; const c = tri(g.P, t), n = tri(g.N, t), e = [Math.max(-.3, Math.min(.3, c[0])), .92, -.2]; if (n[0] * (e[0] - c[0]) + n[1] * (e[1] - c[1]) + n[2] * (e[2] - c[2]) >= 0) return;
		const q = t * 9; for (let k = 0; k < 9; k++) g.N[q + k] *= -1; for (let k = 0; k < 3; k++) for (const A of [g.P, g.N]) { const x = A[q + 3 + k]; A[q + 3 + k] = A[q + 6 + k]; A[q + 6 + k] = x; }
	}); }
	for (const k of ['body.glass', 'door.glass']) if (G[k]) { const g = G[k], o = { P: [], N: [], S: [] }; g.S.forEach((s, t) => { const c = tri(g.P, t), n = tri(g.N, t); if (n[0] * c[0] + n[1] * (c[1] - .7) + n[2] * c[2] * .4 > 0) { o.P.push(...g.P.slice(t * 9, t * 9 + 9)); o.N.push(...g.N.slice(t * 9, t * 9 + 9)); o.S.push(s); } }); G[k] = o; }
	if (C.flat) for (const k in G) if (!/glass|lens/.test(k)) smooth(G[k]);
	const shell = new Solid(Object.entries(G).filter(([k]) => /^(body|door)\./.test(k)).map(([, g]) => Float32Array.from(g.P)));
	if (name !== 'afsona' && !C.cabin) { // the two smaller makers left the inside empty: seats, dashboard and wheel come from the car that has them
		const A = CARS.afsona, wf = await wheel('afsona', true), wr = await wheel('afsona', false), z = (wf.c[2] + wr.c[2]) / 2, L = (await raw('afsona')).filter(p => !RIM[p.mat]);
		for (const p of L) for (let t = 0; t < p.P.length / 9; t++) {
			const r = A.sort(p.node, p.mat, [1, 0, 0]); if (!r || r[0] !== 'cabin' && r[0] !== 'steer') continue;
			const P = Float32Array.from(p.P.subarray(t * 9, t * 9 + 9)); for (let k = 0; k < 9; k += 3) { P[k] *= .94; P[k + 1] = P[k + 1] * 1.03; P[k + 2] += Q.cab - z; }
			const c = tri(P, 0); if (r[0] === 'cabin') { const a = shell.hit(c, [0, 1, 0]), b = shell.hit(c, [Math.sign(c[0]) || 1, .02, 0]), d = shell.hit(c, [0, .35, 1]); if (!a || !b || !d || a.distance < .012 || b.distance < .012) continue; }
			add(r[0] + '.trim', P, p.N.subarray(t * 9, t * 9 + 9), swatch[r[1]], 0);
		}
	}
	const S = G['steer.trim'], lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < S.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], S.P[i]); hi[i % 3] = Math.max(hi[i % 3], S.P[i]); }
	at.steer = [(lo[0] + hi[0]) / 2, hi[1] - (hi[0] - lo[0]) / 2, lo[2] + .06];
	const roof = shell.hit([at.steer[0], 3, at.steer[2] - .45], [0, -1, 0])?.point.y ?? 1.05;
	at.eye = [at.steer[0], roof - (Q.eye || .13), at.steer[2] - .47]; at.sit = [at.steer[0], roof - 1.0, at.steer[2] - .62];
	if (G['door.paint']) { const p = G['door.paint'].P; let z = -9, y0 = 9, y1 = -9, x = 0; for (let i = 0; i < p.length; i += 3) { if (Math.abs(p[i]) < 1.0) { z = Math.max(z, p[i + 2]); } y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); x = Math.max(x, p[i]); } at.door = [Math.min(x, .93), (y0 + y1) / 2, z]; }
	if (!C.cabin) tub(G, at, add);
	const half = own ? null : Q.track, wheelAt = (w, i) => { const x = half ? half[i] : Math.abs(w.c[0] - mx); return [x, w.R, Q.axles ? Q.axles[i] - zm : w.c[2] - zm]; };
	at.wF = wheelAt(W.F, 0); at.wR = wheelAt(W.R, 1);
	if (name === 'imag') at.wF[0] -= .045;
	const front = y => shell.hit([.02, y, 9], [0, 0, -1])?.point.z ?? 2.2, rear = y => shell.hit([.02, y, -9], [0, 0, 1])?.point.z ?? -2.2;
	if (at.bar) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = s * (.1 + i * .085), z = shell.hit([x, .56, -9], [0, 0, 1])?.point.z; if (z == null) continue; const [P, N] = box(G, .08, .022, .03, x, .56, z); for (let t = 0; t < 12; t++) add('body.tail', P, N, 0, t); }
	delete at.bar; at.plateF = [0, Q.plateF, front(Q.plateF)]; at.plateR = [0, Q.plateR, rear(Q.plateR)];
	return { G, W, at };
}
function outline(G, at) { // the numbers body kits and seats are fitted to (as in extract.py)
	const so = new Solid(Object.entries(G).filter(([k]) => /^(body|door)\./.test(k) && !k.endsWith('.lens')).map(([, g]) => Float32Array.from(g.P))), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const k in G) if (/^(body|door)\./.test(k)) for (let i = 0; i < G[k].P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], G[k].P[i]); hi[i % 3] = Math.max(hi[i % 3], G[k].P[i]); }
	const f = v => v == null ? null : +v.toFixed(3), ray = (o, d, a) => { const h = so.hit(o, d); return h ? h.point.getComponent(a) : null; }, side = (y, z) => ray([5, y, z], [-1, 0, 0], 0), [wF, wR] = [at.wF, at.wR], r = wF[1], mid = (wF[2] + wR[2]) / 2, m = { z0: f(lo[2] + .02), top: [] };
	for (let i = 0; i <= Math.floor((hi[2] - lo[2] - .04) / .05); i++) m.top.push(f(ray([.12, 6, lo[2] + .02 + i * .05], [0, -1, 0], 1)));
	m.side = f(side(r + .12, mid)); m.sill = f(ray([m.side - .12, -1, mid + .1], [0, 1, 0], 1)); m.arch = [wF, wR].map(w => f(Math.max(0, ...[.05, .09, .13].map(q => side(r + r + q, w[2]) || 0))));
	m.front = [.22, .3, .4].flatMap(y => [0, .55].map(x => f(ray([x, y, 9], [0, 0, -1], 2)))); m.rear = [.3, .4, .5].flatMap(y => [0, .5].map(x => f(ray([x, y, -9], [0, 0, 1], 2)))); m.bottom = [hi[2] - .15, lo[2] + .25].map(z => f(ray([.05, -1, z], [0, 1, 0], 1)));
	m.roof = f(ray([0, 6, at.eye[2] - .15], [0, -1, 0], 1)); m.width = f(2 * Math.max(...[.5, .6, .7, .8].flatMap(y => [-.9, -.4, 0, .3].map(z => side(y, z) || 0))));
	return [m, [lo.map(f), hi.map(f)]];
}

const IDX = 'src/carindex.json', index = JSON.parse(fs.readFileSync(IDX)), only = process.argv.slice(3);
for (const name of only.length ? only : Object.keys(CARS)) {
	const { G, W, at } = await assemble(name), M = {}; for (const k in G) M[k] = weld([G[k]], k.endsWith('.glass') ? 8 : 40);
	const isBody = k => /^(body|door|cabin)\./.test(k), count = o => Object.entries(o).filter(([k]) => isBody(k)).reduce((a, [, m]) => a + m.idx.length / 3, 0);
	const levels = (budget, seg, rimN, err) => { // paint and glass get more than their share, the hidden cabin less
		const wgt = { paint: 1.6, glass: .5, lens: .3, head: .35, tail: .35, trim: 1 }, L = {}, keys = Object.keys(M).filter(isBody), w = k => Math.sqrt(M[k].idx.length / 3) * wgt[k.split('.')[1]] * (k === 'cabin.trim' && CARS[name].cabin && seg > 40 ? 1.5 : 1), sum = keys.reduce((a, k) => a + w(k), 0);
		for (const k of keys) L[k] = level(M[k], Math.max(24, budget * w(k) / sum), err, { prune: !/head|tail|glass|door/.test(k) });
		L['steer.trim'] = level(M['steer.trim'], budget > 20000 ? 1500 : 420, err);
		for (const q of ['F', 'R']) { const w = W[q], x1 = Math.min(.16, w.x1), x0 = Math.max(-.16, w.x0); L[`wheel${q}.trim`] = join([level(w.rim, rimN, err, { sloppy: rimN < 1500 }), tyre(w.R, w.ro * .97, x0, x1, seg, seg > 40)]); L[`hub${q}.trim`] = level(w.hub, rimN * .12, err, { sloppy: true }); }
		return L;
	};
	const HI = levels(27000, 72, 3200, .002), MID = levels(9000, 36, 620, .004), pivot = { door: at.door, steer: at.steer };
	const occ = new Solid(Object.entries(MID).filter(([k]) => isBody(k) && /paint|trim/.test(k)).map(([, m]) => Float32Array.from(m.idx.flatMap(i => m.pos.slice(i * 3, i * 3 + 3)))));
	for (const L of [HI, MID]) for (const k in L) if (k.endsWith('.trim') && isBody(k)) shade(L[k], occ);
	const far = {}, T = q => { const w = W[q], c = q === 'F' ? at.wF : at.wR, one = join([level(w.rim, 170, .02, { sloppy: true }), tyre(w.R, w.ro * .97, -.15, .15, 18, false)]); return [1, -1].map(s => moved(one, (x, y, z) => [s * x + s * c[0], y + c[1], s * z + c[2]], (x, y, z) => [s * x, y, s * z])); };
	const flat = { glass: 'gloss', lens: 'dark' }, B = { paint: 1900, trim: 1200, glass: 220, lens: 60, head: 60, tail: 90 };
	for (const k in G) if (/^(body|door)\./.test(k)) { const m = k.split('.')[1]; (far[m] ||= []).push(G[k]); }
	const F = {}; for (const m in far) { const g = level(weld(far[m].map(p => flat[m] ? { ...p, S: p.S.map(() => swatch[flat[m]]) } : p), m === 'paint' ? 6 : 1.5), B[m], .004, { prune: !/head|tail|glass/.test(m), sloppy: true }), t = flat[m] ? 'trim' : m; F[t] = F[t] ? join([F[t], g]) : g; }
	F.trim = join([F.trim, ...T('F'), ...T('R')]);
	const write = async (file, L) => {
		const doc = new Document().setLogger(quiet), buf = doc.createBuffer(), scene = doc.createScene(name), mats = {}; doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
		const acc = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), stat = {};
		if (L['cabin.trim']) { const a = L['body.trim'].ao, b = L['cabin.trim'].ao; L['body.trim'] = join([L['body.trim'], L['cabin.trim']]); L['body.trim'].ao = [...a, ...b]; delete L['cabin.trim']; }
		for (const k in L) {
			const [nd, mat] = k.split('.'), g = L[k], n = g.pal.length, o = pivot[nd]; if (!g.idx.length) continue; stat[k] = g.idx.length / 3;
			const P = new Float32Array(g.pos); if (o) for (let i = 0; i < P.length; i++) P[i] -= o[i % 3];
			const pr = doc.createPrimitive().setMaterial(mats[mat] ||= doc.createMaterial(mat)).setIndices(acc(n < 65536 ? new Uint16Array(g.idx) : new Uint32Array(g.idx), 'SCALAR')).setAttribute('POSITION', acc(P, 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.nor), 'VEC3'));
			if (mat === 'trim') { const uv = new Float32Array(n * 2), c = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) { uv[i * 2] = g.pal[i]; c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = Math.round((g.ao?.[i] ?? 1) * 255); } pr.setAttribute('TEXCOORD_0', acc(uv, 'VEC2')).setAttribute('COLOR_0', acc(c, 'VEC4').setNormalized(true)); }
			scene.addChild(doc.createNode(k).setMesh(doc.createMesh(k).addPrimitive(pr)));
		}
		await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 10 }));
		const bin = await io.writeBinary(doc); fs.writeFileSync(`${OUT}/${file}.glb`, bin); return [bin.length, stat];
	};
	const [n1, s1] = await write(name, { ...MID, ...Object.fromEntries(Object.entries(F).map(([k, v]) => ['far.' + k, v])) }), [n2, s2] = await write(name + '_hi', HI), [fit, size] = outline(G, at), r3 = v => v.map(x => +x.toFixed(3));
	index[name] = { size, fit, ...Object.fromEntries(['wF', 'wR', 'steer', 'eye', 'door', 'plateF', 'plateR', 'sit'].filter(k => at[k]).map(k => [k, r3(at[k])])) };
	console.log(name, (n1 / 1024).toFixed(0) + 'KB +', (n2 / 1024).toFixed(0) + 'KB', JSON.stringify(s1), JSON.stringify(s2)); const { top, ...rest } = fit; console.log('  ', JSON.stringify(rest), JSON.stringify({ ...index[name], fit: 0 }));
}
fs.writeFileSync(PAL, JSON.stringify(palette));
fs.writeFileSync(IDX, '{\n' + Object.entries(index).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
