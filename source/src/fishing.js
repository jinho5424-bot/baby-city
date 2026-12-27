// Fishing: from the beach, the pier, or a stopped boat (deep sea, bigger fish). Catch is sold at the tackle shop.
import { did } from './daily.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as MD from './models.js';
import { world, isLand, shoreDist } from './world.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const WATER = -.42;

// at: where it lives (s shore, p pier, d deep sea) · w: how common · pull: how hard it fights · kg range · $ per kg
export const FISH = [
	{ id: 'boot', name: '낡은 장화', at: 'sp', w: 7, pull: .1, kg: [.6, 1.2], per: 0, col: '#4a3a2c', junk: true },
	{ id: 'mackerel', name: '고등어', at: 'spd', w: 26, pull: .25, kg: [.3, 1.1], per: 40, col: '#3f6f86', belly: '#dfe6e6' },
	{ id: 'rockfish', name: '우럭', at: 'sp', w: 20, pull: .3, kg: [.4, 2.4], per: 45, col: '#4c463e', belly: '#a59a86' },
	{ id: 'flounder', name: '광어', at: 'sp', w: 15, pull: .38, kg: [1, 6], per: 38, col: '#7a6848', belly: '#efe8d8', flat: true },
	{ id: 'bream', name: '참돔', at: 'spd', w: 11, pull: .48, kg: [1, 7], per: 60, col: '#c9605a', belly: '#f0d0c6' },
	{ id: 'bass', name: '농어', at: 'spd', w: 10, pull: .52, kg: [2, 9], per: 48, col: '#8a979b', belly: '#eef0ee' },
	{ id: 'hairtail', name: '갈치', at: 'pd', w: 14, pull: .4, kg: [.8, 3.5], per: 70, col: '#c9d2da', belly: '#eef3f7', long: true, night: true },
	{ id: 'eel', name: '장어', at: 'sp', w: 12, pull: .45, kg: [.4, 2], per: 110, col: '#3b3a2c', belly: '#b9ad84', long: true, night: true },
	{ id: 'octopus', name: '문어', at: 'p', w: 7, pull: .5, kg: [1, 8], per: 55, col: '#a4503f', belly: '#d8a08c' },
	{ id: 'amberjack', name: '대방어', at: 'pd', w: 9, pull: .66, kg: [6, 16], per: 48, col: '#4c6d80', belly: '#ecebdc' },
	{ id: 'gold', name: '황금 잉어', at: 'sp', w: .8, pull: .6, kg: [3, 9], per: 900, col: '#e0a52c', belly: '#ffe49a', rare: true },
	{ id: 'sunfish', name: '개복치', at: 'd', w: 7, pull: .55, kg: [200, 700], per: 3, col: '#7e8a92', belly: '#c4ccd0', flat: true },
	{ id: 'shark', name: '청상아리', at: 'd', w: 7, pull: .85, kg: [60, 220], per: 14, col: '#4e6377', belly: '#e6eaec' },
	{ id: 'marlin', name: '청새치', at: 'd', w: 6, pull: .9, kg: [50, 260], per: 22, col: '#26466e', belly: '#d8e0e6', bill: true },
	{ id: 'tuna', name: '참다랑어', at: 'd', w: 4, pull: 1, kg: [40, 280], per: 45, col: '#1f3350', belly: '#cfd8de', rare: true },
];
export const RODS = [
	null,
	{ name: '대나무 낚싯대', price: 80, power: 1, hold: 1, wait: 1, d: '고등어, 우럭 정도는 충분' },
	{ name: '카본 낚싯대', price: 1800, power: 1.3, hold: 1.35, wait: .8, d: '큰 물고기도 줄이 잘 안 끊김' },
	{ name: '프로 릴 낚싯대', price: 14000, power: 1.7, hold: 1.8, wait: .6, d: '먼바다 참다랑어용 · 입질도 빠름' },
];
const BAG_MAX = 40;
export const fishById = id => FISH.find(f => f.id === id);
const FISH_PAY = 3; // on top of the real-world price per kg
const value = c => Math.round(c.kg * (fishById(c.id)?.per || 0) * FISH_PAY);

const fishMeshes = {};
export function fishMesh(id) { // nose towards +z, about 1 unit long
	if (!fishMeshes[id]) {
		const f = fishById(id) || FISH[1], mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .25 });
		const back = new THREE.Color(f.col), belly = new THREE.Color(f.belly || f.col), parts = [];
		const paint = (g, both) => { g = g.toNonIndexed(); const p = g.attributes.position, c = []; const k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.copy(back); if (both) k.lerp(belly, clamp(.5 - p.getY(i) * 9, 0, 1)); c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.deleteAttribute('uv'); parts.push(g); };
		const tri = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...pts.flat(), ...[...pts].reverse().flat()], 3)); g.computeVertexNormals(); const c = []; for (let i = 0; i < 6; i++) c.push(back.r, back.g, back.b); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); parts.push(g); };
		if (id === 'boot') { paint(MD.xf(new THREE.CylinderGeometry(.13, .12, .5, 12), [0, .2, -.1])); paint(MD.xf(new THREE.SphereGeometry(.15, 12, 8), [0, -.04, .08], [0, 0, 0], [.85, .6, 1.7])); }
		else if (id === 'octopus') { paint(MD.xf(new THREE.SphereGeometry(.2, 14, 10), [0, .05, .25], [0, 0, 0], [1, 1, 1.35])); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; paint(MD.xf(new THREE.ConeGeometry(.05, .6, 6), [Math.cos(a) * .12, .03 + Math.sin(a) * .1, -.25], [-Math.PI / 2 + Math.sin(a) * .25, 0, Math.cos(a) * .25])); } }
		else {
			const w = f.long ? .035 : f.flat ? .05 : .085, h = f.long ? .055 : f.flat ? .3 : .15;
			paint(MD.xf(new THREE.SphereGeometry(.5, 18, 12), [0, 0, 0], [0, 0, 0], [w * 2, h * 2, 1]), true);
			tri([[0, 0, -.42], [0, .19, -.66], [0, 0, -.55]]); tri([[0, 0, -.42], [0, 0, -.55], [0, -.19, -.66]]);
			tri([[0, h * .8, .15], [0, h + .1, -.08], [0, h * .7, -.2]]); tri([[0, -h * .8, .05], [0, -h - .07, -.12], [0, -h * .7, -.15]]);
			for (const s of [-1, 1]) tri([[s * w * .9, -.02, .18], [s * (w + .1), -.08, .02], [s * w * .9, -.05, .08]]);
			if (f.bill) paint(MD.xf(new THREE.ConeGeometry(.018, .42, 6), [0, .01, .66], [Math.PI / 2, 0, 0]));
			for (const s of [-1, 1]) { const g = MD.xf(new THREE.SphereGeometry(.016, 6, 5), [s * w * .55, h * .2, .37]).toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); parts.push(g); }
		}
		for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
		fishMeshes[id] = new THREE.Mesh(mergeGeometries(parts, false), mat); fishMeshes[id].userData.shared = true; // geometry is reused, never disposed
	}
	return fishMeshes[id].clone();
}

export function createFishing(ctx) {
	const { scene, S, game, toast, fmt, save, keys, pressed, mouse } = ctx;
	S.fishBag ||= []; S.fishDex ||= {}; S.rod ||= 0; S.bait ||= 0;
	let st = null, gear = null, hud = null;
	const pier = () => { const { X0, X1 } = world.bounds, I = world.island, px = (X0 + X1) / 2, pz = I.GZ1 + I.BEACH - 4; return [px, pz, px + 4, pz + 60]; };
	function spot() { // { kind, dir } where the player could cast from, or null
		const p = ctx.player(), I = world.island; if (!I || p.swim) return null;
		if (game.ride) { const u = game.ride; if (u.D.kind !== 'boat') return null; let far = true; for (let k = 0; k < 16 && far; k++) for (const r of [30, 70]) if (isLand(u.pos.x + Math.cos(k * .393) * r, u.pos.z + Math.sin(k * .393) * r)) far = false; return { kind: far ? 'd' : 'p', dir: new V3(Math.cos(u.a), 0, -Math.sin(u.a)), slow: Math.abs(u.v) < 2 }; }
		const [x0, z0, x1, z1] = pier(), { x, z } = p.pos;
		if (x > x0 - .6 && x < x1 + .6 && z > z0 + 8 && z < z1 + 2) return { kind: 'p', dir: z > z1 - 5 ? new V3(0, 0, 1) : new V3(x < x0 + 2 ? -1 : 1, 0, 0) };
		if (shoreDist(x, z) > 26) return null; // the nearest water, tried in every direction
		for (const r of [4, 8, 12]) for (let k = 0; k < 16; k++) { const dx = Math.cos(k * .393), dz = Math.sin(k * .393); if (!isLand(x + dx * r, z + dz * r)) return { kind: 's', dir: new V3(dx, 0, dz) }; }
		return null;
	}
	function prompt() {
		const s = spot(); if (!s) return '';
		if (!S.rod) return s.kind === 's' ? '' : '낚싯대가 필요해요 · 부두 앞 낚시점';
		const k = game.ride ? 'r' : 'f';
		if (game.ride && !s.slow) return '';
		if (pressed.has(k)) { pressed.delete(k); start(s); return ''; }
		return `<kbd>${k.toUpperCase()}</kbd> 낚시하기 (${{ s: '해변', p: '부두·앞바다', d: '먼바다' }[s.kind]})`;
	}
	function makeGear() {
		if (gear) return gear;
		const rod = new THREE.Group(), blank = new THREE.Mesh(new THREE.CylinderGeometry(.005, .016, 2.7, 6), new THREE.MeshStandardMaterial({ color: 0x6b4a22, roughness: .4 })); blank.position.y = 1.35; rod.add(blank);
		const reel = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .06, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: .7, roughness: .3 })); reel.position.set(0, .3, .06); rod.add(reel);
		const bob = new THREE.Group(), a = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), new THREE.MeshStandardMaterial({ color: 0xe23b2e, roughness: .35 })), b = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 6), new THREE.MeshStandardMaterial({ color: 0xffffff })); b.position.y = .14; bob.add(a, b);
		const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3));
		const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xe8eef0, transparent: true, opacity: .65 })); line.frustumCulled = false;
		const ring = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4, depthWrite: false }));
		return gear = { rod, blank, bob, line, ring };
	}
	function start(s) {
		const g = makeGear(), p = ctx.player();
		st = game.fishing = { kind: s.kind, dir: s.dir, s: 'cast', t: 0, age: 0, tens: .3, prog: 0, burst: 0, bobP: new V3() };
		g.blank.material.color.set([0, 0x8a6a35, 0x23272c, 0x5a1620][S.rod]);
		scene.add(g.rod, g.bob, g.line, g.ring); keys.delete('f'); mouse.left = false;
		p.vel.set(0, 0, 0); if (!game.ride) p.yaw = p.camYaw = Math.atan2(s.dir.x, s.dir.z);
	}
	function stop() {
		if (!st) return; const g = gear; scene.remove(g.rod, g.bob, g.line, g.ring); if (st.fishM) scene.remove(st.fishM);
		st = game.fishing = null; ctx.touchLabels(null); if (hud) hud.hidden = true;
	}
	function roll() {
		const night = S.clock < 330 || S.clock > 1140, rain = ['rain', 'storm', 'typhoon', 'flood'].includes(S.weather), good = S.bait > 0;
		const list = FISH.filter(f => f.at.includes(st.kind) && (!f.night || night)).map(f => [f, f.w * (f.rare ? (good ? 2.5 : 1) * (rain ? 1.6 : 1) : f.junk ? (good ? .2 : 1) : 1)]);
		let r = Math.random() * list.reduce((a, q) => a + q[1], 0), f = list[0][0]; for (const q of list) { r -= q[1]; if (r <= 0) { f = q[0]; break; } }
		if (good) S.bait--;
		const u = Math.pow(Math.random(), 1.7); return { id: f.id, kg: Math.round((f.kg[0] + (f.kg[1] - f.kg[0]) * u) * 10) / 10 };
	}
	function land() {
		const c = st.fish, f = fishById(c.id), dex = S.fishDex[c.id] ||= { n: 0, best: 0 }, first = !dex.n, best = c.kg > dex.best;
		dex.n++; dex.best = Math.max(dex.best, c.kg);
		if (!f.junk) { did('fish'); if (S.fishBag.length < BAG_MAX) S.fishBag.push(c); else { S.cash += Math.round(value(c) * .7); toast('아이스박스가 가득 차서 바로 팔았어요'); } }
		st.msg = f.junk ? `${f.name}… 꽝!` : `${f.name} ${c.kg}kg · ${fmt(value(c))}${first ? ' · 새 물고기!' : best ? ' · 최고 기록!' : ''}`;
		ctx.tone(f.junk ? 200 : 880, .18, 'sine', .1); if (!f.junk) ctx.tone(1320, .25, 'sine', .08);
		st.fishM = fishMesh(c.id); st.fishM.scale.setScalar(clamp(.38 * Math.cbrt(Math.max(.4, c.kg)), .35, 1.7)); scene.add(st.fishM);
		st.s = 'show'; st.t = 0; save();
	}
	function drawHud() {
		if (!hud) {
			hud = document.createElement('div'); hud.id = 'fishHud'; hud.className = 'glass';
			hud.innerHTML = '<b id="fishMsg"></b><div class="fBar" id="fishT"><i></i><u></u></div><div class="fBar g" id="fishP"><i></i></div><small id="fishSub"></small>'; document.body.append(hud);
		}
		hud.hidden = false; const q = i => hud.querySelector(i), act = mouse.pad ? '오른쪽 트리거' : ctx.isTouch ? '감기 버튼' : 'F 또는 클릭';
		const T = { cast: ['던지는 중…', ''], wait: ['입질을 기다리는 중…', ctx.isTouch ? '스틱을 움직이면 그만해요' : '움직이면 그만해요'], bite: ['❗ 물었다! 지금!', act], reel: [st.tens > .8 ? '⚠️ 줄이 끊어지려 해요! 손을 떼세요' : '당기세요!', `${act}을 누르면 감기 · 떼면 줄이 느슨해져요`], show: [st.msg, `${act} 다시 던지기 · 아이스박스 ${S.fishBag.length}/${BAG_MAX}`], lost: [st.msg, `${act} 다시 던지기`] }[st.s];
		q('#fishMsg').textContent = T[0]; q('#fishSub').textContent = T[1];
		const r = st.s === 'reel'; q('#fishT').hidden = q('#fishP').hidden = !r;
		if (r) { q('#fishT i').style.cssText = `width:${st.tens * 100}%;background:${st.tens > .8 ? '#ff5a3a' : st.tens > .6 ? '#ffb03a' : '#5fd08a'}`; q('#fishP i').style.width = st.prog * 100 + '%'; }
	}
	function update(dt) {
		if (!st) return false;
		const p = ctx.player(), g = gear, R = RODS[S.rod], tap = pressed.has('f') || mouse.clicked, hold = keys.has('f') || mouse.left;
		const moved = !game.ride && ((ctx.touchState.stickId !== null && Math.hypot(ctx.touchState.mx, ctx.touchState.my) > .5) || ['w', 'a', 's', 'd'].some(k => keys.has(k))) || pressed.has('x');
		if (p.dead || (moved && st.age > .3) || p.car) { stop(); return false; }
		pressed.delete('f'); st.t += dt; st.age += dt;
		const base = game.ride ? game.ride.pos.clone().add(new V3(0, 1.2, 0)).addScaledVector(st.dir, 1) : p.pos.clone();
		const reach = game.ride ? 9 : st.kind === 's' ? 17 : 10, target = base.clone().addScaledVector(st.dir, reach); target.y = WATER;
		const right = new V3(-st.dir.z, 0, st.dir.x), hand = base.clone().addScaledVector(st.dir, .42).add(new V3(0, 1.12, 0)).addScaledVector(right, .12);
		let tilt = .75;
		if (st.s === 'cast') { const k = clamp(st.t / .9, 0, 1); tilt = k < .4 ? lerp(.7, -.5, k / .4) : lerp(-.5, .95, (k - .4) / .6); st.bobP.lerpVectors(hand, target, clamp((k - .5) * 2, 0, 1)); st.bobP.y += Math.sin(clamp((k - .5) * 2, 0, 1) * Math.PI) * 3; if (k >= 1) { st.s = 'wait'; st.t = 0; st.need = (3 + Math.random() * 7) * R.wait; ctx.thud(.12); } }
		else if (st.s === 'wait') {
			st.bobP.copy(target); st.bobP.y += Math.sin(game.time * 2) * .04 - (Math.sin(game.time * 3.7) > .97 ? .08 : 0);
			if (tap && st.t > .5) { st.s = 'cast'; st.t = 0; }
			else if (st.t > st.need) { st.s = 'bite'; st.t = 0; st.fish = roll(); ctx.tone(1100, .1, 'square', .07); navigator.vibrate?.(60); }
		} else if (st.s === 'bite') {
			st.bobP.copy(target); st.bobP.y -= .22 + Math.sin(game.time * 25) * .06; tilt = .6;
			if (tap) { st.s = 'reel'; st.t = 0; st.tens = .35; st.prog = .08; st.slack = 0; }
			else if (st.t > 1.5) { st.s = 'lost'; st.t = 0; st.msg = '놓쳤어요 · 미끼만 먹고 갔네요'; }
		} else if (st.s === 'reel') {
			const f = fishById(st.fish.id), size = clamp(st.fish.kg / f.kg[1], .2, 1), pull = f.pull * (.6 + size * .5);
			if ((st.burst -= dt) < -1.2 - Math.random() * 2) st.burst = .5 + Math.random() * .8;
			const wild = st.burst > 0 ? 1 : .35;
			st.tens += (hold ? .3 + pull * wild * 1.15 : -.75 + pull * wild * .35) * dt / (hold ? R.hold : 1);
			st.prog += (hold ? .34 / (.75 + pull * 2.1) * R.power : -.05 - pull * .05) * dt;
			st.tens = Math.max(0, st.tens); st.prog = Math.max(0, st.prog); st.slack = st.tens < .04 ? st.slack + dt : 0;
			if (hold && Math.random() < dt * 18) ctx.tone(700 + st.tens * 500, .02, 'square', .025);
			st.bobP.copy(target).addScaledVector(st.dir, -reach * .75 * st.prog).addScaledVector(right, Math.sin(game.time * 2.3) * 1.6 * wild); st.bobP.y = WATER - .08; tilt = lerp(.55, .2, st.tens);
			if (st.tens >= 1) { st.s = 'lost'; st.t = 0; st.msg = '줄이 끊어졌어요!'; ctx.tone(180, .2, 'sawtooth', .1); }
			else if (st.slack > 2.5) { st.s = 'lost'; st.t = 0; st.msg = '줄이 느슨해져서 도망갔어요'; }
			else if (st.prog >= 1) land();
		} else { // show / lost
			st.bobP.copy(hand).addScaledVector(st.dir, .5);
			if (st.fishM) { const c = ctx.camera, f = new V3(); c.getWorldDirection(f); st.fishM.position.copy(c.position).addScaledVector(f, 1.9 + st.fishM.scale.x * .5); st.fishM.position.y -= .12; st.fishM.rotation.set(0, Math.atan2(-f.z, f.x) + Math.sin(game.time * 1.5) * .35, 0); }
			if (tap && st.t > .7) { if (st.fishM) scene.remove(st.fishM); st.fishM = null; st.s = 'cast'; st.t = 0; }
		}
		if (!game.ride) { p.yaw = Math.atan2(st.dir.x, st.dir.z); p.vel.set(0, 0, 0); p.k = 0; p.run = 0; p.aim = .8; for (const t in p.guns) p.guns[t].visible = false; p.pose({ pitch: st.s === 'reel' ? .1 : -.25, twoHand: true }); p.model.userData.head.visible = S.view !== 'first'; ctx.showAvatar(); }
		// rod, line and ripples
		g.rod.position.copy(hand).addScaledVector(st.dir, -.1); g.rod.position.y -= .1; g.rod.rotation.set(0, Math.atan2(st.dir.x, st.dir.z), 0); g.rod.rotateX(tilt);
		g.rod.updateMatrixWorld(); const tip = new V3(0, 2.7, 0).applyMatrix4(g.rod.matrixWorld), A = g.line.geometry.attributes.position, sag = st.s === 'reel' ? .1 : 1.1;
		for (let i = 0; i <= 12; i++) { const k = i / 12; A.setXYZ(i, lerp(tip.x, st.bobP.x, k), lerp(tip.y, st.bobP.y, k) - Math.sin(k * Math.PI) * sag, lerp(tip.z, st.bobP.z, k)); } A.needsUpdate = true;
		g.bob.position.copy(st.bobP); const wet = ['wait', 'bite', 'reel'].includes(st.s); g.bob.visible = st.s !== 'show'; g.line.visible = st.s !== 'show';
		g.ring.visible = wet; const rr = (game.time * (st.s === 'wait' ? .5 : 1.8)) % 1; g.ring.position.set(st.bobP.x, WATER + .03, st.bobP.z); g.ring.scale.setScalar(.2 + rr * (st.s === 'wait' ? .8 : 1.6)); g.ring.material.opacity = (1 - rr) * .45;
		drawHud(); ctx.touchLabels({ fire: '감기' }); return true;
	}
	function shop(list) {
		const total = S.fishBag.reduce((a, c) => a + value(c), 0);
		ctx.title('🎣 부두 낚시점', '해변 물가, 부두, 멈춘 보트 위에서 낚시할 수 있어요. 먼바다로 나가면 큰 물고기가 나와요. 갈치와 장어는 밤에만 잡혀요.');
		ctx.item(list, '#3ad07a', `물고기 전부 팔기 (${S.fishBag.length}마리)`, S.fishBag.length ? S.fishBag.slice(-4).map(c => `${fishById(c.id)?.name} ${c.kg}kg`).join(', ') + (S.fishBag.length > 4 ? ' …' : '') : '아이스박스가 비었어요', null, total > 0, () => { S.cash += total; toast(`🎣 물고기 ${S.fishBag.length}마리 판매 · +${fmt(total)}`); S.fishBag = []; ctx.tone(1320, .2, 'sine', .1); ctx.reopen('fishshop'); }, total ? '+' + fmt(total) : '—');
		RODS.forEach((R, i) => { if (R) ctx.item(list, ['', '#8a6a35', '#3a4048', '#8a2030'][i], R.name + (S.rod === i ? ' · 사용 중' : ''), R.d, S.rod >= i ? null : R.price, S.rod < i, () => { S.rod = i; toast(`🎣 ${R.name} 구매! 물가에서 낚시해 보세요`); ctx.reopen('fishshop'); }); });
		ctx.item(list, '#d07a5a', '고급 미끼 10개', `희귀한 물고기가 더 잘 물어요 · 지금 ${S.bait}개`, 150, true, () => { S.bait += 10; ctx.reopen('fishshop'); });
		ctx.head(list, `물고기 도감 ${FISH.filter(f => !f.junk && S.fishDex[f.id]).length}/${FISH.filter(f => !f.junk).length}`);
		for (const f of FISH) if (!f.junk) { const d = S.fishDex[f.id]; ctx.item(list, d ? f.col : '#222', d ? f.name : '???', d ? `${d.n}마리 · 최고 ${d.best}kg` : `${f.at === 'd' ? '먼바다' : f.at.includes('s') ? '해변·부두' : '부두·먼바다'}${f.night ? ' · 밤에만' : ''}${f.rare ? ' · 희귀' : ''}`, null, false, () => { }, d ? `${fmt(f.per * FISH_PAY)}/kg` : ''); }
	}
	return { prompt, update, stop, shop, spot, start, pier, get state() { return st; } };
}
