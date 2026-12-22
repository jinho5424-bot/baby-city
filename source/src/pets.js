// Dogs: six breeds bought at the pet shop. They follow the player, help in fights, get hungry and level up.
// Each breed is one skinned mesh (about 4k triangles, one draw call) grown at runtime from a list of capsules.
import * as THREE from 'three';
import { groundY, solidsNear, CURB } from './world.js';
import { footY, offshore, WATER_Y } from './swim.js';
const ground = q => offshore(q.x, q.z, q.y) < -6 ? groundY(q.x, q.z) : Math.max(footY(q.x, q.z, q.y), WATER_Y - .42); // dogs paddle

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

export const BREEDS = {
	malti: { name: '말티즈', price: 1800, d: '작고 애교 많음', bite: 9, speed: 6.4, scale: .62, ears: 'flop', tail: 'curl', fluff: .022, snout: .75, col: ['#f6f3ec', '#f6f3ec', '#fbfaf5'] },
	jindo: { name: '진돗개', price: 2500, d: '주인에게 충성, 빠름', bite: 20, speed: 8.4, scale: 1, ears: 'up', tail: 'curl', fluff: 0, snout: 1, col: ['#dcc096', '#ead9ba', '#f3e9d6'] },
	shiba: { name: '시바견', price: 3500, d: '작지만 용감함', bite: 16, speed: 7.8, scale: .86, ears: 'up', tail: 'curl', fluff: .006, snout: .85, col: ['#b9692c', '#b9692c', '#f1e4cf'] },
	golden: { name: '골든 리트리버', price: 4500, d: '순하고 배고픔을 덜 탐', bite: 17, speed: 7.8, scale: 1.16, ears: 'flop', tail: 'down', fluff: .012, snout: 1.05, col: ['#c08a45', '#d4a45f', '#e6c48b'], lazyEater: true },
	husky: { name: '허스키', price: 6500, d: '지치지 않는 체력', bite: 24, speed: 8.8, scale: 1.14, ears: 'up', tail: 'curl', fluff: .012, snout: 1, col: ['#3f454d', '#565d66', '#eceae4'], mask: true },
	shepherd: { name: '셰퍼드', price: 12000, d: '경찰견 출신, 가장 강함', bite: 34, speed: 8.8, scale: 1.24, ears: 'up', tail: 'down', fluff: .004, snout: 1.15, col: ['#1f1a17', '#9a6a3c', '#a97c4c'], saddle: true },
};
export const MAX_LV = 10;

// ---------------------------------------------------------------- model
// bones: 0 body, 1 neck, 2 head, 3 tail, 4-11 legs (upper, lower for FL FR BL BR)
const JOINTS = [[0, .42, -.02], [0, .47, .24], [0, .61, .34], [0, .49, -.29]];
for (const z of ['F', 'B']) for (const s of [-1, 1]) JOINTS.push(z === 'F' ? [s * .07, .37, .17] : [s * .07, .38, -.21], z === 'F' ? [s * .07, .2, .155] : [s * .075, .2, -.2]);
const PARENT = [-1, 0, 1, 0, 0, 4, 0, 6, 0, 8, 0, 10];
function capsules(B) {
	const L = [], f = B.fluff, sn = B.snout;
	const c = (bone, a, b, ra, rb, col) => L.push({ bone, a, b, ra: ra + f * (bone < 4 ? 1 : .5), rb: rb + f * (bone < 4 ? 1 : .5), col: new THREE.Color(B.col[col]) });
	c(0, [0, .405, .17], [0, .435, -.06], .12, .098, 0); c(0, [0, .435, -.06], [0, .435, -.24], .098, .096, 0);
	c(0, [0, .35, .16], [0, .385, -.05], .07, .05, 2); // chest and belly
	c(1, [0, .46, .24], [0, .59, .335], .09, .07, 0); c(1, [0, .41, .27], [0, .55, .37], .055, .04, 2);
	c(2, [0, .648, .365], [0, .648, .375], .08, .075, 0); c(2, [0, .625, .41], [0, .612, .41 + .11 * sn], .046, .028, 2); c(2, [0, .648, .42], [0, .632, .4 + .11 * sn], .03, .022, 1);
	for (const s of [-1, 1]) {
		if (B.ears === 'up') c(2, [s * .042, .695, .345], [s * .056, .772, .335], .026, .007, 1); else c(2, [s * .062, .69, .345], [s * .092, .595, .36], .02, .026, 1);
		const F = s < 0 ? 4 : 6, R = s < 0 ? 8 : 10;
		c(F, [s * .066, .37, .165], [s * .07, .2, .155], .05, .031, 1); c(F + 1, [s * .07, .2, .155], [s * .07, .045, .165], .03, .024, 2); c(F + 1, [s * .07, .026, .17], [s * .07, .024, .2], .027, .024, 2);
		c(R, [s * .066, .4, -.21], [s * .074, .24, -.17], .076, .043, 1); c(R, [s * .074, .24, -.17], [s * .075, .2, -.2], .04, .032, 1);
		c(R + 1, [s * .075, .2, -.2], [s * .075, .13, -.27], .032, .024, 1); c(R + 1, [s * .075, .13, -.27], [s * .075, .04, -.25], .024, .022, 2); c(R + 1, [s * .075, .026, -.245], [s * .075, .024, -.205], .027, .024, 2);
	}
	if (B.tail === 'curl') { c(3, [0, .49, -.3], [0, .62, -.37], .026, .034, 0); c(3, [0, .62, -.37], [0, .68, -.28], .034, .024, 2); }
	else { c(3, [0, .47, -.3], [0, .36, -.42], .027, .036, 0); c(3, [0, .36, -.42], [0, .25, -.47], .036, .014, 1); }
	return L;
}
const capD = (c, x, y, z) => {
	const [ax, ay, az] = c.a, bx = c.b[0] - ax, by = c.b[1] - ay, bz = c.b[2] - az, px = x - ax, py = y - ay, pz = z - az;
	const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1), 0, 1);
	return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (c.ra + (c.rb - c.ra) * t);
};
function field(caps, x, y, z) { // smooth union
	let s = 0; const k = .011;
	for (const c of caps) { const d = capD(c, x, y, z); if (d < .12) s += Math.exp(-d / k); }
	return s > 0 ? -k * Math.log(s) : .12;
}
const geoCache = {};
function dogGeometry(id, cell) {
	const key = id + cell; if (geoCache[key]) return geoCache[key];
	const B = BREEDS[id], caps = capsules(B);
	const x0 = -.2, y0 = -.03, z0 = -.56, nx = Math.ceil(.4 / cell) + 1, ny = Math.ceil(.88 / cell) + 1, nz = Math.ceil(1.18 / cell) + 1;
	const F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
	for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[I(i, j, k)] = field(caps, x0 + i * cell, y0 + j * cell, z0 + k * cell);
	// surface nets: one vertex per cell that the surface crosses, one quad per crossed grid edge
	const vid = new Int32Array(nx * ny * nz).fill(-1), P = [], idx = [];
	for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
		let n = 0, sx = 0, sy = 0, sz = 0;
		for (let e = 0; e < 12; e++) {
			const ax = e >> 2, u = e & 1, v = (e >> 1) & 1, o = [0, 0, 0]; o[(ax + 1) % 3] = u; o[(ax + 2) % 3] = v;
			const q = [...o]; q[ax] = 1;
			const a = F[I(i + o[0], j + o[1], k + o[2])], b = F[I(i + q[0], j + q[1], k + q[2])];
			if ((a < 0) === (b < 0)) continue;
			const t = a / (a - b); n++; sx += o[0] + (q[0] - o[0]) * t; sy += o[1] + (q[1] - o[1]) * t; sz += o[2] + (q[2] - o[2]) * t;
		}
		if (n) { vid[I(i, j, k)] = P.length / 3; P.push(x0 + (i + sx / n) * cell, y0 + (j + sy / n) * cell, z0 + (k + sz / n) * cell); }
	}
	for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
		const a = F[I(i, j, k)] < 0, quad = (p, q, r, s, flip) => { if (flip) idx.push(p, r, q, p, s, r); else idx.push(p, q, r, p, r, s); };
		if (a !== F[I(i + 1, j, k)] < 0) quad(vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j, k)], vid[I(i, j - 1, k)], !a);
		if (a !== F[I(i, j + 1, k)] < 0) quad(vid[I(i - 1, j, k - 1)], vid[I(i - 1, j, k)], vid[I(i, j, k)], vid[I(i, j, k - 1)], !a);
		if (a !== F[I(i, j, k + 1)] < 0) quad(vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i, j, k)], vid[I(i - 1, j, k)], !a);
	}
	const N = [], C = [], SI = [], SW = [], col = new THREE.Color(), black = new THREE.Color('#0d0b0b'), white = new THREE.Color(B.col[2]);
	const extra = (cx, cy, cz, r, color, sy = 1) => { // eyes and nose, same mesh
		const g = new THREE.SphereGeometry(r, 8, 6), at = P.length / 3, p = g.attributes.position, n = g.attributes.normal;
		for (let i = 0; i < p.count; i++) { P.push(cx + p.getX(i), cy + p.getY(i) * sy, cz + p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(color.r, color.g, color.b); SI.push(2, 0, 0, 0); SW.push(1, 0, 0, 0); }
		for (const i of g.index.array) idx.push(at + i);
	};
	const nv = P.length / 3, e = .004;
	for (let v = 0; v < nv; v++) {
		const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
		const gx = field(caps, x + e, y, z) - field(caps, x - e, y, z), gy = field(caps, x, y + e, z) - field(caps, x, y - e, z), gz = field(caps, x, y, z + e) - field(caps, x, y, z - e), gl = Math.hypot(gx, gy, gz) || 1;
		N.push(gx / gl, gy / gl, gz / gl);
		const w = new Float32Array(12); let ws = 0; col.setRGB(0, 0, 0);
		for (const c of caps) { const d = capD(c, x, y, z), q = Math.exp(-Math.max(d, -.02) / .013); w[c.bone] += q; ws += q; col.r += c.col.r * q; col.g += c.col.g * q; col.b += c.col.b * q; }
		col.multiplyScalar(1 / ws);
		if (B.saddle) { if (y > .4 && z < .2 && gy > -.2 * gl) col.lerp(new THREE.Color(B.col[0]), .85); if (z > .43) col.lerp(new THREE.Color(B.col[0]), .7); }
		if (B.mask && z > .36 && y < .665) col.lerp(white, .85);
		col.multiplyScalar(.9 + Math.random() * .16); // fur grain
		C.push(col.r, col.g, col.b);
		const o = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), s4 = o.reduce((a, i) => a + w[i], 0);
		SI.push(...o); SW.push(...o.map(i => w[i] / s4));
	}
	// walk outwards until the fur ends, so eyes and nose sit on the surface of every breed
	const out = (x, y, z, dx, dz) => { let k = 0; while (k < .25 && field(caps, x + dx * k, y, z + dz * k) < 0) k += .002; return k; };
	const nk = out(0, .624, .45, 0, 1); extra(0, .626, .45 + nk - .003, .017, black, .8);
	for (const s of [-1, 1]) { const ax = s * .72, k = out(0, .667, .385, ax, .69) - .003; extra(ax * k, .667, .385 + .69 * k, .0125, black); }
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
	g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(idx);
	return geoCache[key] = g;
}
let furMat = null;
export function makeDog(id, cell = .018) {
	furMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
	const root = new THREE.Group(), bones = JOINTS.map(() => new THREE.Bone());
	bones.forEach((b, i) => { const p = PARENT[i], o = p < 0 ? [0, 0, 0] : JOINTS[p]; b.position.set(JOINTS[i][0] - o[0], JOINTS[i][1] - o[1], JOINTS[i][2] - o[2]); if (p >= 0) bones[p].add(b); });
	const m = new THREE.SkinnedMesh(dogGeometry(id, cell), furMat);
	m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
	m.boundingSphere = new THREE.Sphere(new V3(0, .4, 0), 1); m.boundingBox = new THREE.Box3(new V3(-.6, -.3, -.8), new V3(.6, 1.1, .9));
	m.castShadow = true; m.receiveShadow = true;
	root.add(m); root.scale.setScalar(BREEDS[id].scale); root.userData = { bones, mesh: m };
	return root;
}
// s: { t phase, k move amount, run 0..1, sit 0..1, bite 0..1, wag, look }
export function poseDog(d, s) {
	const b = d.userData.bones, t = s.t, k = s.k, r = s.run, sit = s.sit, now = s.now;
	const amp = k * (.5 + r * .35);
	b[0].position.y = .42 - sit * .1 + Math.abs(Math.sin(t)) * .02 * k * (1 + r * 2) + Math.sin(now * 2.2) * .002;
	b[0].rotation.set(-sit * .62 + Math.sin(t * 1) * .1 * r * k - s.bite * .25, 0, 0);
	b[1].rotation.set(sit * .45 + r * k * .35 + Math.sin(now * .7) * .04 - s.bite * .2, s.look * .5, 0);
	b[2].rotation.set(sit * .1 - r * k * .25 + s.bite * .35, s.look * .5, Math.sin(now * .43) * .05);
	b[3].rotation.set(-sit * .1, Math.sin(now * (6 + s.wag * 9)) * (.12 + s.wag * .4), 0);
	const leg = (i, ph, front) => {
		const a = Math.sin(t + ph) * amp, lift = Math.max(0, Math.cos(t + ph)) * amp;
		if (front) { b[i].rotation.x = a + sit * .55; b[i + 1].rotation.x = lift * 1.1 + sit * .07; }
		else { b[i].rotation.x = a - sit * .85; b[i + 1].rotation.x = -lift * .9 + sit * 1.55; }
	};
	const g = r > .5 ? .5 : Math.PI; // trot: diagonal pairs, gallop: front and rear pairs
	leg(4, 0, true); leg(6, g, true); leg(8, r > .5 ? Math.PI : Math.PI, false); leg(10, r > .5 ? Math.PI + .5 : 0, false);
}

// ---------------------------------------------------------------- controller
export function createPets(ctx) {
	const { scene, S, game, toast, fmt, save, npcs } = ctx;
	S.pets ||= { active: -1, list: [] };
	const cell = () => ctx.isMobile ? .023 : .018;
	let dog = null, target = null, biteT = 0, idleT = 0, barkT = 3, saved = null;
	const rec = () => S.pets.list[S.pets.active] || null;
	const Lv = r => Math.min(MAX_LV, r.lv || 1);
	const dmg = r => BREEDS[r.breed].bite * (1 + (Lv(r) - 1) * .14) * (r.hunger < 15 ? .5 : 1);
	function bark(n = 2, small = false) { for (let i = 0; i < n; i++) setTimeout(() => { if (dog && ctx.bark(dog.pos, small)) return; ctx.tone(small ? 620 : 330, .09, 'sawtooth', .06); ctx.tone(small ? 430 : 210, .12, 'square', .04); }, i * 330); }
	function spawn() {
		drop(); const r = rec(); if (!r || !BREEDS[r.breed]) return;
		const m = makeDog(r.breed, cell()); scene.add(m);
		dog = { m, B: BREEDS[r.breed], pos: new V3(), yaw: 0, t: 0, k: 0, run: 0, sit: 0, bite: 0, look: 0, sp: 0 };
		toHeel();
	}
	function drop() { if (dog) scene.remove(dog.m); dog = null; target = null; }
	// walking the pier with its owner, the dog stays on the planks
	function onPier(p) {
		const [x0, z0, x1, z1] = ctx.pier();
		if (p.pos.x > x0 - .5 && p.pos.x < x1 + .5 && p.pos.z > z0 + 4 && p.pos.z < z1 + 1) { dog.pos.x = clamp(dog.pos.x, x0 + .3, x1 - .3); dog.pos.z = Math.min(dog.pos.z, z1 - .3); }
	}
	function toHeel() {
		const p = ctx.player(); if (!dog || !p) return;
		const a = p.yaw; dog.pos.set(p.pos.x - Math.sin(a) * 1.3 + Math.cos(a) * .8, 0, p.pos.z - Math.cos(a) * 1.3 - Math.sin(a) * .8);
		push(dog.pos); onPier(p); dog.pos.y = ground(dog.pos); dog.yaw = a;
	}
	function push(q, r = .24) {
		let hit = false;
		for (const s of solidsNear(q.x, q.z, 1)) {
			const cx = clamp(q.x, s.x0, s.x1), cz = clamp(q.z, s.z0, s.z1), dx = q.x - cx, dz = q.z - cz, d = Math.hypot(dx, dz);
			if (d >= r) continue; hit = true;
			if (d > 1e-5) { q.x = cx + dx / d * r; q.z = cz + dz / d * r; continue; }
			const l = q.x - s.x0, ri = s.x1 - q.x, u = q.z - s.z0, w = s.z1 - q.z, m = Math.min(l, ri, u, w);
			if (m === l) q.x = s.x0 - r; else if (m === ri) q.x = s.x1 + r; else if (m === u) q.z = s.z0 - r; else q.z = s.z1 + r;
		}
		return hit;
	}
	function xp(n) {
		const r = rec(); if (!r || r.lv >= MAX_LV) return;
		r.xp = (r.xp || 0) + n; const need = 20 + r.lv * 15;
		if (r.xp >= need) { r.xp -= need; r.lv++; toast(`🐶 ${r.name} 레벨 ${r.lv}! 공격력이 올랐어요`); ctx.tone(990, .15, 'sine', .08); save(); }
	}
	// the player hit someone: help out
	const sic = n => { if (dog && n && !n.dead && !S.pets.stay) target = n; };
	function pickTarget(p) {
		if (target && (target.dead || target.pos.distanceTo(p.pos) > 26)) target = null;
		if (target || S.pets.stay) return;
		let bd = 22;
		for (const n of npcs) if (!n.dead && !n.down && n.hostile > 0) { const d = n.pos.distanceTo(p.pos); if (d < bd) { bd = d; target = n; } }
		if (target) bark(3, dog.B.scale < .8);
	}
	function update(dt) {
		const r = rec(), p = ctx.player(); remotePets(dt);
		if (!r) { if (dog) drop(); return; }
		if (saved !== r) { saved = r; spawn(); }
		const gm = dt * (S.timeSpeed || 1);
		const before = r.hunger; r.hunger = Math.max(0, (r.hunger ?? 100) - gm * 100 / (dog.B.lazyEater ? 2200 : 1300)); r.mood = Math.max(0, (r.mood ?? 60) - gm * .02);
		if (before >= 20 && r.hunger < 20) toast(`🐶 ${r.name}이(가) 배고파해요 · 폰 반려견 앱에서 밥을 주세요`);
		const away = !!(p.car || game.ride || game.drone || game.fight || p.dead || p.pos.y > groundY(p.pos.x, p.pos.z) + 2.4); // rides along in the car, waits below when its owner is on a roof
		dog.m.visible = !away; if (away) { dog.wasAway = true; target = null; return; }
		if (dog.wasAway) { dog.wasAway = false; toHeel(); }
		if (S.pets.stay && S.pets.stayInside !== !!game.inside) S.pets.stay = false;
		if (!S.pets.stay && dog.pos.distanceTo(p.pos) > 28) toHeel();
		pickTarget(p); biteT -= dt; barkT -= dt; dog.bite = Math.max(0, dog.bite - dt * 3);
		// where to go
		let gx, gz, stop, max = dog.B.speed;
		if (target) { gx = target.pos.x; gz = target.pos.z; stop = .75; }
		else if (S.pets.stay) { gx = dog.pos.x; gz = dog.pos.z; stop = 1; }
		else { const a = p.yaw; gx = p.pos.x - Math.sin(a) * .9 + Math.cos(a) * 1; gz = p.pos.z - Math.cos(a) * .9 - Math.sin(a) * 1; stop = .5; const d = Math.hypot(gx - dog.pos.x, gz - dog.pos.z); max = d > 5 ? 9.5 : d > 2 ? 5 : 2.4; if (Math.hypot(p.vel.x, p.vel.z) < .3 && d < 1.7) stop = 1.7; }
		const dx = gx - dog.pos.x, dz = gz - dog.pos.z, d = Math.hypot(dx, dz), want = d > stop ? Math.min(max, (d - stop) * 4 + .6) : 0;
		dog.sp = lerp(dog.sp, want, 1 - Math.exp(-7 * dt));
		if (d > .05 && dog.sp > .1) {
			const wy = Math.atan2(dx, dz); dog.yaw += wrapA(wy - dog.yaw) * Math.min(1, dt * 9);
			dog.pos.x += Math.sin(dog.yaw) * dog.sp * dt; dog.pos.z += Math.cos(dog.yaw) * dog.sp * dt;
			if (push(dog.pos) && !target) { dog.stuck = (dog.stuck || 0) + dt; if (dog.stuck > 2 && d > 4) { dog.stuck = 0; toHeel(); } } else dog.stuck = 0;
		}
		onPier(p);
		dog.pos.y = lerp(dog.pos.y, ground(dog.pos), Math.min(1, dt * 14));
		if (target && d < 1.25 && biteT <= 0) {
			biteT = .95; dog.bite = 1; const n = target;
			n.hp -= dmg(r); n.fall = Math.max(n.fall || 0, .9); n.fallDir = 1; n.shootT = (n.shootT || 0) + 1.2;
			ctx.thud(.4); ctx.blood(n.pos.clone().add(new V3(0, .7, 0)), 4); if (!ctx.growl(dog.pos)) ctx.tone(150, .12, 'sawtooth', .07);
			if (n.hp <= 0) { ctx.petKill(n); target = null; xp(10); toast(`🐶 ${r.name}이(가) 적을 쓰러뜨렸어요`); } else xp(2);
		}
		idleT = dog.sp < .25 ? idleT + dt : 0;
		dog.sit = lerp(dog.sit, S.pets.stay || idleT > 2.5 ? 1 : 0, 1 - Math.exp(-5 * dt));
		dog.k = lerp(dog.k, Math.min(1, dog.sp / 1.6), 1 - Math.exp(-10 * dt)); dog.run = lerp(dog.run, dog.sp > 5.2 ? 1 : 0, 1 - Math.exp(-6 * dt));
		dog.t += dt * (dog.sp * (dog.run > .5 ? 2.1 : 3.6) / dog.B.scale);
		const toP = wrapA(Math.atan2(p.pos.x - dog.pos.x, p.pos.z - dog.pos.z) - dog.yaw); dog.look = lerp(dog.look, idleT > .6 ? clamp(toP, -1.1, 1.1) : 0, 1 - Math.exp(-4 * dt));
		draw(dog, (r.mood || 0) / 100);
	}
	function draw(o, wag) {
		o.m.position.copy(o.pos); o.m.rotation.y = o.yaw;
		const near = ctx.camera.position.distanceTo(o.pos) < 45; o.m.visible = near; if (!near) return;
		o.m.userData.mesh.castShadow = ctx.camera.position.distanceTo(o.pos) < 18;
		poseDog(o.m, { t: o.t, k: o.k, run: o.run, sit: o.sit, bite: Math.sin(o.bite * Math.PI), wag, look: o.look, now: game.time });
	}
	// other online players' dogs: only the breed is sent, the walk is worked out here
	const others = new Map();
	function remotePets(dt) {
		const seen = new Set();
		for (const q of ctx.remotes()) {
			const br = q.s?.pt; if (!br || !Object.hasOwn(BREEDS, br) || q.s.c) continue; seen.add(q.id);
			let o = others.get(q.id);
			if (o && o.br !== br) { scene.remove(o.m); o = null; }
			if (!o) { o = { br, m: makeDog(br, .023), pos: q.pos.clone(), yaw: q.yaw, t: 0, k: 0, run: 0, sit: 0, bite: 0, look: 0, sp: 0 }; scene.add(o.m); others.set(q.id, o); }
			const gx = q.pos.x - Math.sin(q.yaw) * .9 + Math.cos(q.yaw), gz = q.pos.z - Math.cos(q.yaw) * .9 - Math.sin(q.yaw), dx = gx - o.pos.x, dz = gz - o.pos.z, d = Math.hypot(dx, dz);
			if (d > 25) o.pos.set(gx, 0, gz);
			o.sp = lerp(o.sp, d > .5 ? Math.min(9.5, d * 3) : 0, 1 - Math.exp(-7 * dt));
			if (o.sp > .1) { o.yaw += wrapA(Math.atan2(dx, dz) - o.yaw) * Math.min(1, dt * 9); o.pos.x += Math.sin(o.yaw) * o.sp * dt; o.pos.z += Math.cos(o.yaw) * o.sp * dt; }
			o.pos.y = ground(o.pos); o.k = Math.min(1, o.sp / 1.6); o.run = o.sp > 5.2 ? 1 : 0; o.sit = lerp(o.sit, o.sp < .2 ? 1 : 0, dt * 3); o.t += dt * o.sp * 3 / BREEDS[br].scale;
			draw(o, .5);
		}
		for (const [id, o] of others) if (!seen.has(id)) { scene.remove(o.m); others.delete(id); }
	}
	// ------------------------------------------------ petting, shop and phone app
	function pet() {
		const r = rec(); if (!r) return; r.mood = Math.min(100, (r.mood || 0) + 12); idleT = 9; bark(1, dog.B.scale < .8);
		if (!(game.time - (dog.petT ?? -99) < 20)) { dog.petT = game.time; xp(1); }
		toast(`🐶 ${r.name}이(가) 꼬리를 흔들어요 · 기분 ${Math.round(r.mood)}`);
	}
	const canPet = () => dog && dog.m.visible && !target && dog.pos.distanceTo(ctx.player().pos) < 1.9 && Math.hypot(ctx.player().vel.x, ctx.player().vel.z) < .5;
	const NAMES = ['콩이', '보리', '초코', '두부', '감자', '까미', '호두', '별이'];
	function shop(list) {
		ctx.title('🐶 응애 펫샵', '한 마리씩 데리고 다녀요. 싸움이 나면 도와주고, 차에도 같이 타요. 밥과 이름은 폰의 반려견 앱에서 챙겨요.');
		for (const id in BREEDS) {
			const B = BREEDS[id], has = S.pets.list.some(q => q.breed === id);
			ctx.item(list, B.col[1], B.name + (has ? ' · 우리 식구' : ''), `${B.d} · 공격력 ${B.bite} · 속도 ${Math.round(B.speed * 3.6)} km/h`, has ? null : B.price, !has, () => {
				const used = S.pets.list.map(q => q.name);
				S.pets.list.push({ breed: id, name: NAMES.find(n => !used.includes(n)) || B.name, lv: 1, xp: 0, hunger: 100, mood: 70 }); S.pets.active = S.pets.list.length - 1; S.pets.stay = false;
				toast(`🎉 ${B.name}을(를) 데려왔어요! 이름은 폰에서 바꿀 수 있어요`); ctx.reopen('petshop');
			});
		}
	}
	function app() {
		const r = rec(), sc = ctx.phonePage('반려견', S.pets.list.length ? '' : '아직 강아지가 없어요. 지도에서 펫샵을 찾아가 보세요.');
		if (S.pets.list.length) {
			if (r) {
				const B = BREEDS[r.breed], p = document.createElement('p'); p.innerHTML = `${B.name} · 레벨 ${Lv(r)}${r.lv < MAX_LV ? ` (${Math.floor(r.xp || 0)}/${20 + r.lv * 15})` : ' (최고)'} · 공격력 ${Math.round(dmg(r))}<br>🍖 배부름 ${Math.round(r.hunger)} · 💛 기분 ${Math.round(r.mood)}`; sc.append(p);
				const row = document.createElement('div'); row.className = 'phInput'; row.style.marginBottom = '8px';
				const inp = document.createElement('input'); inp.maxLength = 8; inp.value = r.name; const ok = document.createElement('button'); ok.textContent = '이름 저장';
				for (const k of ['keydown', 'keyup']) inp.addEventListener(k, e => e.stopPropagation());
				ok.onclick = () => { const n = inp.value.replace(/[<>&"]/g, '').trim(); if (!n) return; r.name = n; save(); toast(`🐶 이제 이름은 ${n}!`); app(); }; row.append(inp, ok); sc.append(row);
				ctx.phoneBtn(sc, '사료 주기', '배부름 +50', 15, r.hunger < 95, () => { r.hunger = Math.min(100, r.hunger + 50); app(); });
				ctx.phoneBtn(sc, '고급 간식', '배부름 +20 · 기분 +40 · 경험치 +4', 60, true, () => { r.hunger = Math.min(100, r.hunger + 20); r.mood = Math.min(100, r.mood + 40); xp(4); app(); });
				ctx.phoneBtn(sc, S.pets.stay ? '이리 와!' : '기다려', S.pets.stay ? '다시 따라와요' : '지금 자리에서 앉아 기다려요', null, true, () => { S.pets.stay = !S.pets.stay; S.pets.stayInside = !!game.inside; target = null; toast(S.pets.stay ? `🐶 ${r.name}: 기다리는 중` : `🐶 ${r.name}: 멍!`); app(); });
				ctx.phoneBtn(sc, '집에서 쉬게 하기', '데리고 다니지 않아요', null, true, () => { S.pets.active = -1; saved = null; app(); });
			}
			S.pets.list.forEach((q, i) => { if (i !== S.pets.active) ctx.phoneBtn(sc, `${q.name} 데리고 나가기`, `${BREEDS[q.breed].name} · 레벨 ${q.lv}`, null, true, () => { S.pets.active = i; S.pets.stay = false; app(); }); });
		}
		ctx.phoneBtn(sc, '펫샵 위치 보기', '지도에 목적지로 표시해요', null, true, () => ctx.goTo('pet'));
	}
	return { update, shop, app, pet, canPet, sic, toHeel, get dog() { return dog; }, rec, get target() { return target; } };
}
