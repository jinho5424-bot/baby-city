// Military aircraft for sale at the air base: data, upgrades and models. The simple shapes here stand in until the detailed ones (realair.js) have arrived.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as AIR from './realair.js';

// weapon 'jet' = gun + missiles, 'bomb' = bombs. gun = damage and seconds per shot, shot = count, seconds to reload one, blast radius and power
// plate = damage the airframe takes before it goes down
export const MILITARY = {
	fa50: { name: 'FA-50 경공격기', role: '전투기', kind: 'plane', price: 5700000, min: 65, cruise: 140, max: 235, boost: 320, acc: 70, vto: 40, turn: 1.7, pitchR: 1.5, resp: 8, bank: 1.25, L: 13, cam: [19, 4.6], eye: [2.75, 4.6], weapon: 'jet', plate: 260, gun: [110, .06], shot: [16, 2.6, 14, 380], d_: '가볍고 싸요. 전투기 입문용' },
	ah64: { name: 'AH-64 아파치', role: '공격헬기', kind: 'heli', price: 7200000, max: 82, boost: 115, climb: 20, turn: 2, resp: 7, L: 14, cam: [18, 5.4], eye: [2.6, 4.4], weapon: 'jet', plate: 480, gun: [130, .09], shot: [38, 1.1, 12, 330], d_: '제자리에 떠서 쏠 수 있어요. 로켓 38발' },
	a10: { name: 'A-10 썬더볼트', role: '공격기', kind: 'plane', price: 8100000, min: 45, cruise: 95, max: 155, boost: 200, acc: 50, vto: 32, turn: 1.55, pitchR: 1.4, resp: 7, bank: 1.1, L: 16, cam: [22, 5.4], eye: [2.9, 5.4], weapon: 'jet', plate: 850, gun: [300, .05], shot: [24, 2, 16, 450], d_: '느리지만 튼튼하고 기관포가 제일 세요' },
	kf21: { name: 'KF-21 보라매', role: '전투기', kind: 'plane', price: 9000000, min: 72, cruise: 160, max: 270, boost: 370, acc: 80, vto: 42, turn: 1.8, pitchR: 1.65, resp: 8, bank: 1.25, L: 17, cam: [23, 5.6], eye: [2.95, 6], weapon: 'jet', plate: 340, gun: [140, .05], shot: [20, 2.2, 15, 420], d_: '한국형 전투기. 선회가 제일 날카로워요' },
	jet: { name: 'F-22 랩터', role: '전투기', kind: 'plane', price: 10500000, min: 75, cruise: 170, max: 290, boost: 400, acc: 85, vto: 42, turn: 1.75, pitchR: 1.6, resp: 8, bank: 1.25, L: 19, cam: [25, 6], eye: [3, 6.6], weapon: 'jet', plate: 380, gun: [160, .045], shot: [24, 2, 16, 450], d_: '제일 빠른 전투기' },
	b52: { name: 'B-52 폭격기', role: '폭격기', kind: 'plane', price: 16500000, min: 50, cruise: 105, max: 165, boost: 215, acc: 40, vto: 38, turn: .85, pitchR: .8, resp: 4.5, bank: .8, L: 34, cam: [50, 14], eye: [4.6, 15], weapon: 'bomb', plate: 1100, shot: [150, .6, 24, 700], d_: '폭탄 150발. 크고 튼튼해요' },
	bomber: { name: 'B-2 폭격기', role: '폭격기', kind: 'plane', price: 24000000, min: 55, cruise: 120, max: 190, boost: 250, acc: 50, vto: 38, turn: 1, pitchR: .9, resp: 5, bank: .85, L: 21, cam: [46, 13], eye: [4, 9], weapon: 'bomb', plate: 700, stealth: 1, shot: [100, .75, 28, 900], d_: '스텔스 폭격기. 하늘에서 수배가 빨리 풀려요' },
	b1b: { name: 'B-1B 랜서', role: '폭격기', kind: 'plane', price: 36000000, min: 65, cruise: 160, max: 275, boost: 370, acc: 75, vto: 42, turn: 1.15, pitchR: 1.05, resp: 6, bank: 1, L: 32, cam: [44, 11], eye: [4.1, 13], weapon: 'bomb', plate: 900, shot: [130, .55, 30, 1050], d_: '전투기만큼 빠른 폭격기. 폭탄도 제일 세요' },
};

// called from the developer screen only. Not enumerable: shops, the air base, upgrades and every list go over the others and never meet it
export const count = n => n === Infinity ? '∞' : n;
export const DEV_JET = 'devjet';
Object.defineProperty(MILITARY, DEV_JET, { value: {
	name: '응애 제로 전투기', role: '전투기', kind: 'plane', price: 0, dev: true, tough: true, min: 70, cruise: 320, max: 860, boost: 1280, boostT: 1e6, acc: 900, vto: 40, turn: 7, pitchR: 6, resp: 24, lead: 9, even: true, range: 5000, bank: 1.35, L: 18, cam: [25, 6], eye: [3, 6.2], weapon: 'jet', plate: 1e6, repair: 1, stealth: 12,
	gun: [900, .035], shot: [Infinity, 1, 26, 4000], homing: 9, salvo: 12, reach: 2200, rapid: .45, spread: true, nuke: .4, dropT: .18, cluster: 0, guide: 0, flares: [Infinity, 1],
} });

// ---------------------------------------------------------------- upgrades: price is a share of a third of the aircraft's own price per level (aircraft went up threefold in v1.34.1, upgrades did not)
const STEP = [.03, .05, .08, .13, .2, .3, .4, .5];
export const UPGRADES = [
	{ id: 'engine', name: '엔진', n: 6, d_: '최고 속도 +6%, 가속 +10%' },
	{ id: 'burner', name: '애프터버너', n: 5, d_: '부스트 속도 +5%, 부스트 시간 +25%' },
	{ id: 'control', name: '조종 장치', n: 5, d_: '선회 +8%, 반응 +6%' },
	{ id: 'plate', name: '장갑', n: 6, d_: '기체 내구도 +30%' },
	{ id: 'repair', name: '자동 수리', n: 4, d_: '비행 중 초당 내구도 1% 회복' },
	{ id: 'stealth', name: '스텔스 도료', n: 3, d_: '하늘에 있으면 수배가 더 빨리 풀림' },
	{ id: 'gun', name: '기관포 위력', n: 6, d_: '기관포 피해 +25%', w: 'jet' },
	{ id: 'rate', name: '기관포 연사', n: 4, d_: '연사 속도 +15%', w: 'jet' },
	{ id: 'power', name: '미사일 탄두', b: '폭탄 위력', n: 6, d_: '폭발 피해 +20%, 범위 +5%' },
	{ id: 'ammo', name: '미사일 장착대', b: '폭탄창 확장', n: 8, d_: '탑재량 +25%' },
	{ id: 'load', name: '재장전 장치', n: 5, d_: '채워지는 시간 -14%' },
	{ id: 'homing', name: '유도 미사일', n: 4, k: 1.5, d_: '표적을 따라감. 단계마다 더 넓고 날카롭게', w: 'jet' },
	{ id: 'salvo', name: '다연장 발사', n: 3, k: 1.5, d_: '한 번에 미사일 +1발', w: 'jet' },
	{ id: 'flare', name: '플레어 발사기', n: 4, d_: '플레어 +3번, 더 빨리 채워짐' },
	{ id: 'guide', name: '유도폭탄', n: 3, k: 1.5, d_: '떨어질 곳 근처의 표적으로 휘어 들어감. 단계마다 더 넓게', w: 'bomb' },
	{ id: 'drop', name: '고속 투하기', n: 4, d_: '투하 속도 +25%', w: 'bomb' },
	{ id: 'cluster', name: '집속탄', n: 4, k: 1.5, d_: '터질 때 작은 폭탄 +2개가 퍼짐', w: 'bomb' },
];
export const upgradesFor = t => UPGRADES.filter(U => !U.w || U.w === MILITARY[t].weapon);
export const upgradePrice = (t, U, lv) => Math.round(MILITARY[t].price / 3 * STEP[lv - 1] * (U.k || 1) / 1000) * 1000;
export function tuned(t, m = {}) {
	if (MILITARY[t].dev) return { ...MILITARY[t] };
	const B = MILITARY[t], v = id => m[id] | 0, spd = 1 + v('engine') * .06, sh = B.shot;
	return {
		...B, max: B.max * spd, cruise: B.cruise && B.cruise * spd, boost: B.boost * spd * (1 + v('burner') * .05), acc: B.acc && B.acc * (1 + v('engine') * .1), boostT: 7 * (1 + v('burner') * .25),
		turn: B.turn * (1 + v('control') * .08), pitchR: B.pitchR && B.pitchR * (1 + v('control') * .08), resp: B.resp * (1 + v('control') * .06),
		plate: Math.round(B.plate * (1 + v('plate') * .3)), repair: v('repair') * .01, stealth: (B.stealth || 0) + v('stealth'),
		gun: B.gun && [B.gun[0] * (1 + v('gun') * .25), B.gun[1] / (1 + v('rate') * .15)],
		shot: [Math.round(sh[0] * (1 + v('ammo') * .25)), sh[1] * Math.pow(.86, v('load')), sh[2] * (1 + v('power') * .05), sh[3] * (1 + v('power') * .2)],
		homing: v('homing'), salvo: 1 + v('salvo'), dropT: .18 / (1 + v('drop') * .25), cluster: v('cluster') * 2, guide: v('guide'), flares: [6 + v('flare') * 3, 6 * Math.pow(.85, v('flare'))],
	};
}
export const PAINTS = [['', '기본 도색'], ['#1b1d21', '무광 블랙'], ['#e9ebec', '화이트'], ['#b3121a', '레드'], ['#1f4fa8', '블루'], ['#5b6b3a', '정글 그린'], ['#b99a66', '사막 모래색'], ['#ffb000', '골드 옐로'], ['#7a2fd0', '퍼플'], ['#e83e8c', '핫 핑크']];

// ---------------------------------------------------------------- models
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (a, b, l, n = 14) => new THREE.CylinderGeometry(a, b, l, n).rotateX(Math.PI / 2); // a = front, b = back
const at = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z);
// smooth body through cross sections [z, y, half width, half height, squareness 2 = round]
function loft(secs, seg = 20) {
	const pos = [], idx = [], n = secs.length;
	for (const [z, y, w, h, e = 2] of secs) for (let i = 0; i < seg; i++) {
		const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
		pos.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * w, y + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * h, z);
	}
	for (let k = 0; k < n - 1; k++) for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + (i + 1) % seg; idx.push(a, b, a + seg, b, b + seg, a + seg); }
	for (const k of [0, n - 1]) { const c = pos.length / 3; pos.push(0, secs[k][1], secs[k][0]); for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + (i + 1) % seg; k ? idx.push(a, b, c) : idx.push(b, a, c); } }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.userData.smooth = true;
	return fix(g);
}
// normals, with every face turned outwards
function fix(g) {
	const p = g.attributes.position, ix = g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i), a = new THREE.Vector3(), b = a.clone(), c = a.clone(); let vol = 0;
	for (let i = 0; i < ix.length; i += 3) vol += a.fromBufferAttribute(p, ix[i]).dot(b.fromBufferAttribute(p, ix[i + 1]).cross(c.fromBufferAttribute(p, ix[i + 2])));
	if (vol < 0) for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
	g.setIndex(ix); if (!g.userData.smooth) { const q = g.toNonIndexed(); q.computeVertexNormals(); return q; } g.computeVertexNormals(); return g;
}
// tapered wing panel: root and tip as [x, y, leading z, trailing z, thickness]
function wing(r, t) {
	const up = Math.abs(t[1] - r[1]) > Math.abs(t[0] - r[0]); // a fin is thick sideways
	const P = ([x, y, l, tr, th]) => { const m = l + (tr - l) * .35, h = th / 2; return [[x, y, l], up ? [x + h, y, m] : [x, y + h, m], [x, y, tr], up ? [x - h, y, m] : [x, y - h, m]]; };
	const a = P(r), b = P(t), v = [], quad = (p, q, u, w) => v.push(...p, ...q, ...u, ...p, ...u, ...w);
	for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; quad(a[i], a[k], b[k], b[i]); }
	quad(a[3], a[2], a[1], a[0]); quad(b[0], b[1], b[2], b[3]);
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return fix(g);
}
const COL = { body: 0x656c73, dark: 0x3b4046, black: 0x15171a, white: 0xe6e8ea, metal: 0x8b8f94, tyre: 0x111214, red: 0xb8322a };
// collects painted geometry; everything solid ends up in two meshes (paint and glass) plus moving parts
class Kit {
	constructor() { this.l = { paint: [], glass: [], glow: [] }; this.legs = []; this.doors = []; this.burn = []; this.tip = null; }
	add(g, col = 'body', slot = 'paint') {
		g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
		const n = g.attributes.position.count, c = new THREE.Color(COL[col] ?? 0xffffff), a = new Float32Array(n * 3), b = new Float32Array(n);
		for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; b[i] = col === 'body' ? 1 : 0; }
		g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('livery', new THREE.BufferAttribute(b, 1)); this.l[slot].push(g); return this;
	}
	both(f, col, slot) { for (const s of [-1, 1]) this.add(f(s), col, slot); return this; }
	// a wheel leg that folds backwards into the body
	gear(x, z, r = .3, two = false) { const slot = 'leg' + this.legs.length, y = 1.5 + r * .5; this.l[slot] = []; this.legs.push({ slot, x, y, z }); return this.wheel(0, 0, r, two, slot, -y); }
	wheel(x, z, r = .3, two = false, slot = 'paint', dy = 0) { for (const d of two ? [-.22, .22] : [0]) this.add(at(new THREE.CylinderGeometry(r, r, .2, 14).rotateZ(Math.PI / 2), x + d, r + dy, z), 'tyre', slot); this.add(at(new THREE.CylinderGeometry(.07, .07, 1.5, 8), x, .75 + r * .5 + dy, z), 'metal', slot); return this; }
	// bomb bay: a dark opening under two doors that swing down. w = half width, y = belly height
	bay(w, y, z0, z1) { const l = z1 - z0, z = (z0 + z1) / 2; this.add(at(box(w * 2, .02, l), 0, y - .01, z), 'black'); for (const s of [-1, 1]) { const slot = 'door' + this.doors.length; this.l[slot] = []; this.doors.push({ slot, s, x: s * w, y: y - .05, z }); this.add(at(box(w - .01, .05, l), -s * w / 2, 0, 0), 'body', slot); } return this; }
	// afterburner flame behind a nozzle
	flame(x, y, z, r) { this.burn.push([x, y, z, r]); return this; }
	tips(x, y, z) { this.tip = [x, y, z]; return this; }
	missile(x, y, z, l = 2.6) { this.add(at(tube(.09, .09, l, 10), x, y, z), 'white').add(at(new THREE.ConeGeometry(.09, .3, 10).rotateX(Math.PI / 2), x, y, z + l / 2 + .15), 'dark'); for (const r of [0, Math.PI / 2]) this.add(at(box(.5, .03, .3).rotateZ(r + Math.PI / 4), x, y, z - l / 2 + .2), 'white'); return this; }
	nozzle(x, y, z, r) { this.add(at(tube(r, r * .8, .9, 18), x, y, z), 'dark').add(at(new THREE.CircleGeometry(r * .7, 18).rotateY(Math.PI), x, y, z - .46), 'white', 'glow'); return this; }
	build(color, dev = false) {
		const g = new THREE.Group();
		const skin = dev ? DEV_SKIN : PAINT.clone(); if (color) for (const m of [...this.l.paint, ...this.doors.flatMap(q => this.l[q.slot])]) { const c = new THREE.Color(color), a = m.attributes.color, b = m.attributes.livery; for (let i = 0; i < a.count; i++) if (b.getX(i)) a.setXYZ(i, c.r, c.g, c.b); }
		const put = (l, m) => { if (!l.length) return null; const k = new THREE.Mesh(mergeGeometries(l.map(q => { q.deleteAttribute('livery'); return q; })), m); k.castShadow = m !== GLASS; k.receiveShadow = true; g.add(k); return k; };
		put(this.l.paint, skin); put(this.l.glass, GLASS); if (this.l.edge) put(this.l.edge, DEV_EDGE).castShadow = false;
		// moving parts, driven by airfx.js
		const P = g.userData.parts = { legs: [], doors: [], flame: null, tips: this.tip };
		for (const q of this.legs) { const m = put(this.l[q.slot], skin); m.position.set(q.x, q.y, q.z); P.legs.push(m); }
		for (const q of this.doors) { const m = put(this.l[q.slot], skin); m.position.set(q.x, q.y, q.z); m.userData.side = q.s; P.doors.push(m); }
		if (this.burn.length) { P.flame = new THREE.Mesh(flameGeo(this.burn), dev ? Object.assign(FLAME.clone(), { color: DEV_FLAME }) : FLAME); P.flame.position.z = this.burn[0][2]; P.flame.visible = false; g.add(P.flame); }
		if (this.l.glow.length) { const m = new THREE.MeshBasicMaterial({ color: 0xff9a40 }); put(this.l.glow, m).castShadow = false; g.userData.glow = m; }
		return g;
	}
}
const FLAME = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, forceSinglePass: true });
// orange plume that fades to nothing, a short blue-white core and three shock diamonds. z = 0 at the nozzle
function flameGeo(list) {
	const out = [], paint = (g, f) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); out.push(g); };
	for (const [x, y, , r] of list) {
		const cone = (a, b, l) => new THREE.CylinderGeometry(a, b, l, 16, 6, true).rotateX(Math.PI / 2).translate(x, y, -l / 2), L = r * 9, C = r * 4;
		paint(cone(r * .8, r * .12, L), z => { const k = (1 + z / L) ** 1.6; return [.95 * k, .36 * k, .1 * k]; });
		paint(cone(r * .55, .02, C), z => { const k = 1 + z / C; return [.5 * k, .6 * k, k]; });
		for (let i = 0; i < 3; i++) paint(new THREE.SphereGeometry(r * (.34 - i * .07), 8, 6).scale(1, 1, 1.7).translate(x, y, -r * (1.6 + i * 1.7)), () => [1 - i * .22, .72 - i * .2, .4 - i * .1]);
	}
	return mergeGeometries(out);
}
// the developer jet's own materials: dark shifting skin, and edges of light that wander through the colours (devJetTick, once a frame)
const DEV_SKIN = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: .45, roughness: .42, clearcoat: .5, clearcoatRoughness: .25, iridescence: .25, iridescenceIOR: 1.5, iridescenceThicknessRange: [420, 420], envMapIntensity: .45 });
const DEV_EDGE = new THREE.MeshBasicMaterial({ toneMapped: false }), DEV_FLAME = new THREE.Color(.75, .7, 3.2); let devHue = .75;
export function devJetTick(dt) { devHue = (devHue + dt * .06) % 1; DEV_EDGE.color.setHSL(devHue, 1, .6).multiplyScalar(2.4); }
const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .05, envMapIntensity: .45 });
const GLASS = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, roughness: .06, metalness: .85, transparent: true, opacity: .82 });
const canopy = (z, y, w, h, l) => { const g = new THREE.SphereGeometry(1, 20, 12); g.scale(w, h, l); return at(g, 0, y, z); };

function fighter(o, color) {
	const k = new Kit(), h = o.L / 2, w = o.w, y = 1.75;
	k.add(loft([[-h + .8, y, w * .82, .55, 3], [-h * .45, y, w, .68, 3.4], [0, y + .05, w, .72, 3.2], [h * .3, y + .12, w * .72, .7, 2.6], [h * .55, y + .08, w * .5, .55, 2.2], [h * .8, y - .02, w * .3, .32, 2], [h * .97, y - .1, .07, .07, 2]]));
	k.add(at(tube(.02, .05, 1), 0, y - .1, h + .1), 'dark'); // probe
	k.add(canopy(h * .42, y + .55, w * .42, .52, h * .26), 'white', 'glass').add(at(box(.05, .04, h * .3), 0, y + 1.04, h * .4), 'dark');
	k.both(s => loft([[-h * .3, y - .12, .42, .55, 5], [h * .1, y - .14, .44, .52, 5], [h * .26, y - .14, .42, .5, 6]]).translate(s * w * .82, 0, 0)); // intakes
	k.both(s => at(box(.72, .86, .06), s * w * .82, y - .14, h * .262), 'black');
	k.both(s => wing([s * w * .6, y + .1, h * .42, -h * .1, .1], [s * w * 1.05, y + .08, h * .12, -h * .2, .08])); // strakes
	k.both(s => wing([s * w * .8, y + .08, h * o.we[0], h * o.we[1], .22], [s * o.span / 2, y + .02, h * o.we[2], h * o.we[3], .07]));
	k.both(s => wing([s * w * .75, y - .02, -h * .62, -h * .98, .14], [s * o.span * .3, y - .06, -h * .86, -h * 1.05, .05])); // stabilators
	if (o.twin) k.both(s => wing([s * w * .8, y + .45, -h * .38, -h * .82, .14], [s * (w * .8 + o.cant), y + o.fin, -h * .72, -h * .92, .05]));
	else k.add(wing([0, y + .5, -h * .35, -h * .85, .16], [0, y + o.fin, -h * .78, -h * .98, .06]));
	for (const x of o.twin ? [-w * .42, w * .42] : [0]) k.nozzle(x, y, -h + .5, o.noz).flame(x, y, -h + .05, o.noz);
	k.tips(o.span / 2, y, -h * .3);
	k.gear(0, h * .5, .24).gear(-w, -h * .18, .32).gear(w, -h * .18, .32);
	if (o.tipMsl) k.both(s => at(box(.08, .08, 1.6), s * o.span / 2, y, -h * .15), 'dark').missile(o.span / 2 + .1, y, -h * .12, 2.4).missile(-o.span / 2 - .1, y, -h * .12, 2.4);
	for (const f of o.pyl || []) for (const s of [-1, 1]) { k.add(at(box(.08, .34, .9), s * o.span * f, y - .2, -h * .1), 'dark'); k.missile(s * o.span * f, y - .45, -h * .06, 2.9); }
	return k.build(color);
}
const SHAPES = {
	// forward canards, a wide cranked wing, four engines, two canted fins; every edge glows
	devjet() {
		const k = new Kit(), y = 1.8, h = 9; k.l.edge = [];
		const strip = (a, b, r = .06) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 6, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())); const m = p.add(q).multiplyScalar(.5); k.add(at(g, m.x, m.y, m.z), 'white', 'edge'); };
		k.add(loft([[-8, y, 1.9, .42, 3], [-4.5, y, 2.1, .62, 3.4], [0, y + .05, 1.75, .74, 3], [3.4, y + .1, 1, .66, 2.5], [6, y + .02, .62, .46, 2.1], [8.4, y - .1, .24, .2], [9.6, y - .16, .03, .03]]));
		k.add(canopy(3.6, y + .5, .5, .52, 2.3), 'white', 'glass').add(at(box(.3, .16, 5), 0, y + .74, -1.6), 'dark');
		k.both(s => at(loft([[-2.6, 0, .46, .44, 4], [1, 0, .5, .46, 5], [2.4, .02, .46, .42, 6]]), s * 1.42, y - .22, .2)).both(s => at(box(.8, .7, .06), s * 1.42, y - .2, 2.6), 'black');
		k.both(s => wing([s * 1.3, y, 3.8, -6.6, .34], [s * 4.1, y - .02, -.6, -6.2, .2])).both(s => wing([s * 4.1, y - .02, -.6, -6.2, .2], [s * 8, y - .2, -5.4, -7.2, .06]));
		k.both(s => wing([s * .75, y + .12, 5.7, 4.1, .1], [s * 2.9, y + .3, 3.9, 3.2, .04])); // canards
		k.both(s => wing([s * 1.5, y + .35, -3.6, -7.4, .2], [s * 2.9, y + 2.5, -6.7, -8.3, .05]));
		for (const x of [-1.35, -.48, .48, 1.35]) k.nozzle(x, y, -8.05, .4).flame(x, y, -8.5, .4);
		for (const s of [-1, 1]) {
			strip([s * 1.3, y + .02, 3.8], [s * 4.1, y, -.6]); strip([s * 4.1, y, -.6], [s * 8, y - .2, -5.4]); strip([s * 8, y - .2, -5.4], [s * 8, y - .2, -7.2]); strip([s * .75, y + .13, 5.7], [s * 2.9, y + .3, 3.9], .045); strip([s * 1.5, y + .4, -3.6], [s * 2.9, y + 2.5, -6.7]); strip([s * 2.9, y + 2.5, -6.7], [s * 2.9, y + 2.5, -8.3]); strip([s * 1.05, y + .16, 3.3], [s * .58, y + .1, 6.4], .035);
		}
		for (const s of [-1, 1]) for (const x of [2.6, 3.7, 4.8]) k.missile(s * x, y - .4, -3.2 - (x - 2.6) * .5, 2.6);
		k.tips(8, y - .2, -6.4).gear(0, 4.6, .26).gear(-1.7, -2.4, .34).gear(1.7, -2.4, .34); return k.build('#1a1238', true);
	},
	fa50: c => fighter({ L: 13, w: 1, span: 9.4, we: [.2, -.36, -.16, -.4], fin: 2.6, noz: .55, tipMsl: true, pyl: [.3] }, c),
	kf21: c => fighter({ L: 17, w: 1.35, span: 11.4, we: [.22, -.42, -.2, -.42], twin: true, cant: .9, fin: 2.5, noz: .55, pyl: [.26, .38] }, c),
	jet: c => fighter({ L: 19, w: 1.6, span: 13.6, we: [.24, -.4, -.24, -.38], twin: true, cant: 1.3, fin: 2.5, noz: .62 }, c),
	a10(c) {
		const k = new Kit(), y = 1.9;
		k.add(loft([[-8, y + .5, .16, .22], [-5, y + .3, .45, .5], [-1, y + .05, .7, .8, 2.6], [3, y, .72, .85, 2.6], [5.6, y - .05, .62, .7, 2.3], [7.4, y - .15, .3, .36], [7.8, y - .2, .1, .12]]));
		k.add(at(tube(.13, .13, 1.4, 12), .05, y - .42, 7.8), 'black').add(canopy(4.6, y + .72, .5, .55, 1.3), 'white', 'glass');
		k.both(s => wing([s * .6, y - .45, 1.7, -1.2, .4], [s * 3.4, y - .45, 1.7, -1.1, .34])).both(s => wing([s * 3.4, y - .45, 1.7, -1.1, .34], [s * 8.6, y + .15, 1.1, -.9, .18]));
		k.both(s => at(loft([[-1.6, 0, .32, .36], [-.6, 0, .62, .66], [1.2, 0, .68, .7], [1.6, 0, .62, .64]]), s * 1.3, y + 1.35, -3)).both(s => at(new THREE.CircleGeometry(.56, 18), s * 1.3, y + 1.35, -1.39), 'black').both(s => at(box(.5, .3, 1.4), s * .7, y + .9, -3));
		k.both(s => at(new THREE.CircleGeometry(.26, 14).rotateY(Math.PI), s * 1.3, y + 1.35, -4.62), 'white', 'glow');
		k.both(s => wing([0, y + .55, -6.4, -8.1, .16], [s * 2.8, y + .55, -6.4, -8.1, .12])).both(s => wing([s * 2.8, y + .1, -6.3, -8.1, .1], [s * 2.8, y + 2.4, -6.7, -8.2, .08]));
		k.both(s => loft([[-.9, y - .75, .22, .3], [0, y - .7, .32, .4], [1.4, y - .72, .24, .3], [1.9, y - .75, .06, .08]]).translate(s * 2.5, 0, 0)); // wheel pods
		for (const x of [3.4, 4.4, 5.4]) for (const s of [-1, 1]) k.missile(s * x, y - .95 + (x - 3.4) * .1, .4, 2.2);
		k.tips(8.6, 2, -.8).gear(.1, 5, .26).gear(-2.5, .3, .36).gear(2.5, .3, .36); return k.build(c);
	},
	b52(c) {
		const k = new Kit(), y = 3;
		k.add(loft([[-17, y + .5, .35, .5], [-12, y + .2, .9, 1.1, 2.4], [-4, y, 1.3, 1.45, 2.8], [8, y, 1.3, 1.45, 2.8], [13.5, y, 1.2, 1.35, 2.5], [16, y - .25, .75, .85], [17, y - .45, .2, .25]]));
		k.add(at(box(1.9, .42, .9).rotateX(-.5), 0, y + 1.12, 14.1), 'black').add(at(box(1.1, .5, .6), 0, y - 1.2, 14.6), 'dark');
		k.both(s => wing([s * 1, y + 1, 5.5, -1.5, .75], [s * 20.5, y + .5, -7.4, -9.8, .16])).both(s => wing([s * .4, y + .7, -12.6, -15.6, .3], [s * 6.4, y + .7, -15.4, -17, .1]));
		k.add(wing([0, y + .9, -11.4, -16.2, .34], [0, y + 5.4, -15.2, -17.2, .12]));
		for (const [x, z] of [[7, 3], [12.4, -.6]]) for (const s of [-1, 1]) {
			k.add(at(box(.16, 1, 2.6), s * x, y + .1, z - 1.4));
			for (const d of [-.52, .52]) k.add(at(loft([[-2, 0, .3, .3], [-.4, 0, .5, .5], [1.6, 0, .54, .54], [2, 0, .48, .48]]), s * x + d, y - .55, z)).add(at(new THREE.CircleGeometry(.42, 14), s * x + d, y - .55, z + 2.01), 'black').add(at(new THREE.CircleGeometry(.22, 12).rotateY(Math.PI), s * x + d, y - .55, z - 2.02), 'white', 'glow');
		}
		k.both(s => at(loft([[-1.6, 0, .1, .1], [0, 0, .35, .35], [1.8, 0, .1, .1]]), s * 17, y - .1, -6));
		k.tips(20.5, y + .5, -9.6).bay(.75, 1.54, -1.5, 6.5);
		for (const z of [9, -4]) k.gear(-1.1, z, .5, true).gear(1.1, z, .5, true); k.add(at(box(2.6, .7, 2), 0, 1.5, 9)).add(at(box(2.6, .7, 2), 0, 1.5, -4));
		return k.build(c);
	},
	b1b(c) {
		const k = new Kit(), y = 2.6;
		k.add(loft([[-15.5, y + .3, .15, .3], [-11, y + .1, 1, .8, 2.6], [-3, y, 2, 1, 3], [3, y, 2, 1.05, 2.8], [8, y + .15, 1.25, 1.1, 2.3], [12, y + .1, .95, .95], [15, y - .15, .4, .45], [16.2, y - .3, .06, .06]]));
		k.add(at(box(1.5, .4, .9).rotateX(-.45), 0, y + .98, 12), 'black');
		k.both(s => wing([s * 1.2, y + .2, 7.5, -4.5, .8], [s * 4, y + .2, 1.6, -4.5, .5])).both(s => wing([s * 3.8, y + .2, 1.7, -2.4, .5], [s * 14, y + .1, -5.4, -7.6, .12]));
		k.both(s => wing([s * .8, y - .4, 10.8, 9.8, .06], [s * 1.9, y - .5, 10, 9.6, .04])); // nose canards
		k.add(wing([0, y + .8, -8.6, -14.6, .4], [0, y + 4.4, -13.4, -16, .14])).both(s => wing([0, y + 2.1, -11.2, -14.4, .22], [s * 5, y + 2.1, -14, -15.8, .08]));
		for (const s of [-1, 1]) for (const d of [-.62, .62]) { k.add(at(loft([[-3.2, 0, .5, .5], [-1, 0, .6, .62, 3], [2.4, 0, .6, .66, 5]]), s * 2.7 + d, y - 1, -4)).add(at(box(1, 1.1, .05), s * 2.7 + d, y - 1, -1.59), 'black').nozzle(s * 2.7 + d, y - 1, -7.4, .52).flame(s * 2.7 + d, y - 1, -7.85, .52); }
		k.tips(14, y + .1, -7).bay(.8, 1.53, 1, 7.5);
		k.gear(0, 10, .34, true).gear(-1.7, -1.2, .46, true).gear(1.7, -1.2, .46, true); return k.build(c);
	},
	bomber(c) {
		const k = new Kit(), y = 1.75;
		// flying wing: lifting body in the middle, thin outer wings, sawtooth trailing edge
		const b = 'body';
		k.both(s => wing([0, y, 11, -5.5, 1.5], [s * 6, y, 6.8, -8.5, 1.1]), b).both(s => wing([s * 6, y, 6.8, -8.5, 1.1], [s * 12, y, 3.4, -5, .7]), b).both(s => wing([s * 12, y, 3.4, -5, .7], [s * 18, y, .4, -8.5, .4]), b).both(s => wing([s * 18, y, .4, -8.5, .4], [s * 26, y, -3.4, -5, .14]), b);
		k.add(loft([[-4.5, y + .5, .5, .1], [-1, y + .6, 2.4, .8], [3, y + .65, 3, 1.25], [6.4, y + .5, 2.3, 1], [9.6, y + .1, .6, .3]]), b).both(s => at(loft([[-3.4, .3, 1, .1], [-.6, .4, 1.5, .55, 2.6], [2, .4, 1.4, .6, 3]]), s * 4.8, y, 0), b).both(s => at(box(2.3, .5, .05), s * 4.8, y + .55, 2.02), 'black');
		k.add(at(box(3, .34, .9).rotateX(-.55), 0, y + 1.38, 6.15), 'black').both(s => at(new THREE.PlaneGeometry(1.7, .2).rotateY(Math.PI), s * 4.8, y + .42, -3.42), 'white', 'glow');
		k.tips(26, y, -4.6).add(at(box(2.4, .3, 4.6), 0, 1.13, 4.4), b).bay(1.1, .97, 2.2, 6.6);
		k.gear(0, 8.2, .35, true).gear(-5, -1, .42, true).gear(5, -1, .42, true); return k.build(c || '#353a41');
	},
	ah64(c) {
		const k = new Kit(), y = 1.9;
		k.add(loft([[-6.6, y + .5, .16, .3], [-2.4, y + .35, .3, .5, 2.6], [-1, y + .1, .62, .85, 3], [1.4, y, .62, .9, 3], [3.6, y - .15, .5, .72, 2.6], [5, y - .3, .34, .42], [5.5, y - .35, .14, .18]]));
		k.add(loft([[1, y + .75, .5, .3], [1.9, y + 1, .46, .5, 3], [3, y + .72, .44, .42, 3], [4.5, y + .15, .3, .22]]), 'white', 'glass');
		k.both(s => at(loft([[-1.6, .1, .24, .28], [-.4, 0, .4, .42, 3], [1.1, 0, .38, .42, 3]]), s * .85, y + .75, -.3)).both(s => at(box(.6, .66, .05), s * .85, y + .75, .82), 'black').both(s => at(new THREE.CircleGeometry(.2, 12).rotateY(Math.PI), s * .85, y + .85, -1.92), 'white', 'glow');
		k.both(s => wing([s * .5, y - .1, .7, -.6, .22], [s * 2.7, y - .2, .5, -.5, .14]));
		for (const s of [-1, 1]) { k.add(at(tube(.3, .3, 1.7, 14), s * 1.6, y - .6, .1), 'dark').add(at(new THREE.CircleGeometry(.26, 12), s * 1.6, y - .6, .96), 'black'); for (const [a, b] of [[-.14, 0], [.14, 0], [-.14, -.24], [.14, -.24]]) k.missile(s * 2.45 + a, y - .5 + b, .1, 1.5); }
		k.add(at(tube(.07, .07, 1.5, 8), 0, y - 1.05, 3.7), 'black').add(at(box(.4, .34, .6), 0, y - .95, 3), 'dark').add(at(new THREE.SphereGeometry(.26, 12, 8), 0, y - .35, 5.5), 'dark');
		k.add(wing([0, y + .4, -5.4, -6.8, .2], [0, y + 2.3, -6.4, -7.2, .1])).both(s => wing([0, y + .5, -6.2, -7, .1], [s * 1.5, y + .5, -6.3, -6.9, .06]));
		k.add(at(new THREE.CylinderGeometry(.16, .22, 1, 10), 0, y + 1.3, .1), 'dark').wheel(-1.05, 1.3, .32).wheel(1.05, 1.3, .32).wheel(0, -5.6, .22); k.both(s => at(box(.9, .1, .14), s * .65, y - .9, 1.3), 'dark');
		const g = k.build(c || '#4d5540'), blade = new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: .6 }), arms = (n, w, l) => { const m = new THREE.Mesh(mergeGeometries(Array.from({ length: n }, (_, i) => box(w, .05, l).translate(0, 0, l / 2).rotateY(i / n * Math.PI * 2))), blade); m.castShadow = true; return m; };
		const rotor = arms(4, .42, 6.6); rotor.position.set(0, y + 1.85, .1); const tail = new THREE.Group(), tb = arms(4, .2, 1.25); tb.rotation.z = Math.PI / 2; tail.add(tb); tail.position.set(.22, y + 2, -6.8); g.add(rotor, tail); g.userData.rotor = rotor; g.userData.tail = tail; return g;
	},
};
// ---- the detailed ones: what the downloaded bodies do not have by themselves. y0 = belly over the bomb bay
const WELL = (x, y, z, w, l, yo = y) => [x, y, z, w, l, yo]; // a lid over a wheel well: middle, half width, half length, height of the outer edge
const REAL = {
	jet: { color: '#87909a', fit(k) { for (const s of [-1, 1]) k.flame(s * .6, 1.84, -7.6, .46).add(at(new THREE.PlaneGeometry(.86, .3).rotateY(Math.PI), s * .6, 1.84, -5.6), 'white', 'glow'); k.tips(6.9, 1.85, -4); }, lids: [WELL(0, .98, 3.85, .3, .7), WELL(1.88, .98, -2.35, .8, .6, 1.95), WELL(-1.88, .98, -2.35, .8, .6, 1.95)] },
	fa50: { fit(k) { k.flame(0, 1.95, -6.3, .42).add(at(new THREE.CircleGeometry(.36, 18).rotateY(Math.PI), 0, 1.95, -5.72), 'white', 'glow'); k.tips(4.6, 2.05, -2.2); } },
	kf21: { fit(k) { for (const s of [-1, 1]) k.flame(s * .53, 2, -7.6, .4).add(at(new THREE.CircleGeometry(.34, 18).rotateY(Math.PI), s * .53, 2, -7), 'white', 'glow'); k.tips(5.6, 2.05, -3); } },
	a10: { color: '#5b685c', fit(k) { for (const s of [-1, 1]) k.add(at(new THREE.CircleGeometry(.3, 16).rotateY(Math.PI), s * 1.45, 3.05, -3.6), 'white', 'glow'); k.tips(8.7, 2.5, -.8); } },
	b52: { fit(k) { k.tips(19, 3.6, -8).bay(.75, 1.75, -1.5, 6.5); } },
	b1b: { fit(k) { for (const s of [-1, 1]) for (const x of [2.1, 3.25]) k.flame(s * x, 2.3, -8.3, .5).add(at(new THREE.CircleGeometry(.36, 16).rotateY(Math.PI), s * x, 2.3, -7.7), 'white', 'glow'); k.tips(14.2, 2.6, -5).bay(.8, 2.4, 1, 7.5); } },
	bomber: { color: '#30343a', fit(k) { k.tips(26, 3, -6).bay(1.1, 1.75, -1.6, 2.6); } },
	ah64: { color: '#4d5540', fit(k) { k.tip = null; } },
};
const CLEAR = new THREE.MeshStandardMaterial({ color: 0x20241f, roughness: .05, metalness: .6, transparent: true, opacity: .42, envMapIntensity: 1.2 });
function detailed(t, color, plain) {
	const R = REAL[t], M = AIR.ready(t), I = AIR.info(t), paint = color || R.color || null, k = new Kit(); R.fit(k); const g = k.build(paint || new THREE.Color(...I.base)), P = g.userData.parts, skin = PAINT.clone(); skin.side = THREE.DoubleSide;
	const mesh = (geo, m = skin, to = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = m !== CLEAR; o.receiveShadow = true; to.add(o); return o; }, far = new THREE.Mesh(AIR.inColour(t, 'far', paint), skin); far.castShadow = far.receiveShadow = true;
	if (plain) g.add(far); else g.add(AIR.body(t, paint, far, MILITARY[t].L)); if (M.glass) mesh(M.glass, CLEAR);
	I.legs.forEach((p, i) => { const l = mesh(M['leg' + i]); l.position.set(...p); P.legs.push(l); });
	if (M.hatch) (P.down = []).push(mesh(AIR.inColour(t, 'hatch', paint)));
	if (R.lids) { const q = new Kit(); for (const [x, y, z, w, l, yo] of R.lids) { const s = Math.sign(x) || 1, a = [x - s * w, y, z + l], b = [x + s * w, yo, z + l], c = [x + s * w, yo, z - l], d = [x - s * w, y, z - l], f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); f.computeVertexNormals(); q.add(f); } const o = q.build(paint || new THREE.Color(...I.base)).children[0]; o.material = skin; o.visible = false; g.add(o); P.up = [o]; }
	if (M.rotor) { const o = g.userData.rotor = mesh(M.rotor); o.position.set(...I.rotor); } if (M.tail) { const o = g.userData.tail = mesh(M.tail); o.position.set(...I.tail); }
	g.userData.dressed = true; return g;
}
// the detailed body moves into the group that somebody already holds
function dress(g, t, color, plain) {
	const n = detailed(t, color, plain), U = g.userData, P = U.parts, Q = n.userData.parts, fold = P.legs[0], keep = new Set([U.fx?.cone, ...(U.fx?.puffs || [])]), burning = P.flame?.visible;
	for (const o of g.children.slice()) if (!keep.has(o)) { g.remove(o); if (o.isMesh) o.geometry.dispose(); } g.add(...n.children);
	for (const l of Q.legs) if (fold) { l.rotation.copy(fold.rotation); l.visible = fold.visible; } for (const o of Q.down || []) o.visible = !fold || fold.visible; for (const o of Q.up || []) o.visible = !!fold && !fold.visible; if (Q.flame) Q.flame.visible = !!burning;
	Object.assign(P, Q); for (const k of ['rotor', 'tail', 'glow']) if (n.userData[k]) { if (U[k]?.isObject3D) n.userData[k].rotation.copy(U[k].rotation); U[k] = n.userData[k]; } U.dressed = true;
}
// plain: the far body only, for crowds of them. simple: do not fetch anything
export const makeMilitary = (t, color, plain, simple) => {
	if (simple) return SHAPES[t](color || null); if (AIR.ready(t)) return detailed(t, color, plain); const g = SHAPES[t](color || null);
	AIR.want(t, () => dress(g, t, color, plain)); return g;
};
