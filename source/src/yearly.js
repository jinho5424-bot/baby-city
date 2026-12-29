// The festivals of the year as the player meets them: ornaments on the lamp posts, a gate in the park by the player's home, fireworks in the
// evening, a present of money once a year, and the calendar on the phone. When each one is on is in calendar.js; they come and go by
// themselves, also while somebody is playing. Christmas is only announced here, its city is built by xmas.js.
import * as THREE from 'three';
import { world, groundY, solidsNear, buildGrid, CURB } from './world.js';
import { onStreet, ROAD } from './land.js';
import { join, tint, at, curve } from './xmaskit.js';
import { FESTIVALS, SEASONS, running, coming, today, dateText, dayText, dayNumber, month } from './calendar.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), PI = Math.PI, ball = (r, x, y, z, s = 1, w = 14, h = 10) => at(new THREE.SphereGeometry(r, w, h), x, y, z, 0, 0, 0, s);
const plate = (pts, depth) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2 }).translate(0, 0, -depth / 2); };
// ---------------------------------------------------------------- what hangs on a post, about 80 cm high, middle at the origin: { matt, glow }
const HOOK = () => tint(curve([[0, .42, 0], [0, .56, 0], [0, .62, -.2], [0, .62, -.42]], .018, 10, 5), '#2a2c30');
export const DECO = {
	lantern() { // cheongsachorong: red silk over blue, a gold rim, a tassel
		const body = (y, c) => tint(new THREE.CylinderGeometry(.24, .24, .3, 18, 1, true).scale(1, 1, 1).translate(0, y, 0), c, 1.5), ring = y => tint(new THREE.CylinderGeometry(.255, .255, .05, 18).translate(0, y, 0), '#d9a72e');
		return { glow: join([body(.15, '#d8202a'), body(-.15, '#2450c8')]), matt: join([ring(.32), ring(0), ring(-.32), HOOK(), tint(ball(.05, 0, -.4, 0), '#d9a72e'), tint(new THREE.CylinderGeometry(.03, .055, .26, 8).translate(0, -.56, 0), '#c4161e')]) };
	},
	star() { const pts = Array.from({ length: 10 }, (_, i) => { const a = i * PI / 5, r = i % 2 ? .19 : .44; return [Math.sin(a) * r, Math.cos(a) * r]; }); return { glow: join([tint(plate(pts, .1), '#ffc23a', 1.5), tint(ball(.07, -.34, -.36, 0), '#ff5a4a', 2), tint(ball(.07, .34, -.36, 0), '#5aa8ff', 2)]), matt: HOOK() }; },
	heart() { const pts = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * PI * 2; return [.026 * 16 * Math.sin(a) ** 3, .026 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }); return { glow: tint(plate(pts, .14), '#ff3a6a', 1.3), matt: HOOK() }; },
	flower() {
		const pink = [], bits = [HOOK()]; for (const [x, y, z, s, t] of [[0, .08, .05, 1, 0], [-.26, -.2, .02, .75, .5], [.25, -.24, .06, .8, 1.1]]) { for (let i = 0; i < 5; i++) { const a = t + i / 5 * PI * 2; pink.push(tint(at(new THREE.SphereGeometry(.13 * s, 12, 8), x + Math.sin(a) * .16 * s, y + Math.cos(a) * .16 * s, z, 0, 0, -a, [.85, 1.15, .4]), i % 2 ? '#ffc4d6' : '#ffb0c8')); } bits.push(tint(ball(.05 * s, x, y, z + .06), '#ffd75a')); }
		return { glow: null, matt: join([...pink, ...bits]) };
	},
	balloon() { const o = [], bits = [HOOK()]; [['#ff4a4a', 0, .16, .04], ['#3a9cff', -.28, -.06, 0], ['#ffc23a', .28, -.04, -.02]].forEach(([c, x, y, z]) => { o.push(tint(ball(.21, x, y, z, [1, 1.18, 1], 18, 14), c)); bits.push(tint(curve([[x, y - .24, z], [x * .4, y - .45, z], [0, -.62, 0]], .007, 8, 4), '#e8e8e8')); }); return { glow: null, matt: join([...o, ...bits]) }; },
	pumpkin() {
		const o = []; for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; o.push(tint(at(new THREE.SphereGeometry(.2, 12, 10), Math.sin(a) * .16, 0, Math.cos(a) * .16, 0, a, 0, [.62, 1.25, 1]), i % 2 ? '#e8741a' : '#d8620f')); }
		const tri = (x, y, s) => at(plate([[-.075, -.06], [.075, -.06], [0, .08]], .03), x, y, .335, 0, x * 1.5, 0, s), mouth = at(plate([[-.19, .04], [-.1, -.03], [-.05, .02], [0, -.05], [.05, .02], [.1, -.03], [.19, .04], [.1, -.12], [-.1, -.12]], .03), 0, -.07, .345);
		return { glow: join([tri(-.13, .08, 1), tri(.13, .08, 1), mouth].map(g => tint(g, '#ffc23a', 2))), matt: join([...o, tint(new THREE.CylinderGeometry(.03, .05, .16, 8).rotateZ(.25).translate(0, .3, 0), '#3f6a2a'), HOOK()]) };
	},
};
const COL = { star: ['#1c2a6a', '#ffd75a'], lantern: ['#8a1420', '#ffe08a'], heart: ['#b81a4a', '#ffffff'], flower: ['#e889a8', '#ffffff'], balloon: ['#1f6fd0', '#fff2b0'], pumpkin: ['#2a1a3a', '#ff9a3a'] };

// ---------------------------------------------------------------- fireworks: each one a shell that climbs, then a ball of trails. Everything moves on the graphics chip
export function createFireworks(scene, camera, light, boom) {
	const N = light ? 110 : 230, LAG = light ? 3 : 5, POOL = light ? 5 : 9, RISE = 1.1, pos = [], lag = []; let pool = null;
	for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = .9 + (i * 7 % 10) * .015; for (let j = 0; j < LAG; j++) { pos.push(Math.cos(a) * r * k, y * k, Math.sin(a) * r * k); lag.push(j / LAG, i / N); } }
	const make = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lag', new THREE.Float32BufferAttribute(lag, 2)); return Array.from({ length: POOL }, () => {
		const m = new THREE.ShaderMaterial({
			transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // the picture's alpha is spoken for on ultra
			uniforms: { uT: { value: 0 }, uR: { value: 30 }, uH: { value: 70 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uPx: { value: 600 } },
			vertexShader: /* glsl */`attribute vec2 lag; uniform float uT, uR, uH, uPx; uniform vec3 uA, uB; varying vec4 vC;
				void main() { float t = uT - lag.x * (uT < 0. ? .3 : .34); vec3 p; float a; vec3 c = mix(uA, uB, step(.62, fract(lag.y * 37.3)));
					if (uT < 0.) { p = vec3(sin(t * 9.) * .4, -uH * t * t / ${(RISE * RISE).toFixed(2)}, 0.); a = lag.y < .01 ? 1. - lag.x : 0.; c = vec3(1., .75, .4); }
					else { t = max(t, 0.); p = position * uR * (1. - exp(-t * 1.9)); p.y -= 2.6 * t * t; a = smoothstep(2.7, 1.1, t) * (1. - lag.x * .85) * (t > 1.4 ? .55 + .45 * sin(t * 40. + lag.y * 300.) : 1.); c = mix(vec3(1.), c, smoothstep(0., .35, t)); }
					vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * .5 / -v.z, 1.6, 9.); vC = vec4(c * 2.6, a); if (a <= .01) gl_Position = vec4(0., 0., 2., 1.); }`,
			fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = vC.a * smoothstep(1., .2, d); if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a); }',
		});
		const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; o.userData.skip = true; o.renderOrder = 7; scene.add(o); return o;
	}); };
	const fwd = new V3(), PAIRS = [[0xff4a3a, 0xffd27a], [0x4aa8ff, 0xffffff], [0xffc23a, 0xff7a2a], [0xb45aff, 0xff7ad0], [0x4aff8a, 0xfff0a0], [0xff5ab0, 0x7ad8ff]];
	return {
		shoot() {
			pool ||= make(); const o = pool.find(q => !q.visible); if (!o) return; camera.getWorldDirection(fwd); const a = Math.atan2(fwd.x, fwd.z) + (Math.random() - .5) * 1.5, d = 130 + Math.random() * 90, u = o.material.uniforms, [p, q] = PAIRS[Math.random() * PAIRS.length | 0];
			u.uH.value = 60 + Math.random() * 25; u.uR.value = 22 + Math.random() * 16; u.uA.value.setHex(p); u.uB.value.setHex(q); u.uT.value = -RISE; o.position.set(camera.position.x + Math.sin(a) * d, Math.max(0, camera.position.y) + 52 + Math.random() * 34, camera.position.z + Math.cos(a) * d); o.visible = true; o.userData.wait = d / 340; o.userData.said = false; o.updateMatrixWorld();
		},
		update(dt, hide) { if (!pool) return; for (const o of pool) { if (!o.visible) continue; const u = o.material.uniforms; u.uT.value += dt; u.uPx.value = innerHeight * Math.min(2, devicePixelRatio || 1); if (!o.userData.said && u.uT.value > o.userData.wait) { o.userData.said = true; if (!hide) boom(.1 + Math.random() * .06); } if (u.uT.value > 3 || hide) o.visible = false; } },
	};
}

// c: { S, scene, camera, game, seasons, light, night(), player(), toast, tell(icon, title, text), busy(), tone, boom, fmt, save, phonePage, phoneBtn, closePhone, setWaypoint, open(id) }
export function createYearly(c) {
	const { S, scene, camera, game } = c, got = () => (S.yearly ||= {}), works = createFireworks(scene, camera, c.light, c.boom), GATE = { x: 158, z: 109.6 }, CELL = 180;
	const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), NONE = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new V3(), one = new V3(1, 1, 1);
	let on = [], shown = null, slow = 0, shotT = 0, lastDay = 0, count = 99, party = 0, sites = null; const wasXmas = running().some(t => t.f.id === 'xmas');

	// every other lamp post by a road; the ones between carry the Christmas wreaths (xmascity.js counts them the same way)
	function places() {
		if (sites) return sites; const list = []; for (const l of world.lamps) { const s = l.y > 5 && l.x < 5000 && onStreet(l.x, l.z), d = s ? Math.hypot(l.x - s.x, l.z - s.z) : 0; if (d < 3 || d > 5.2) continue; const h = s.e.h, side = Math.sign(h ? l.z - s.z : l.x - s.x); list.push({ l, x: h ? l.x : s.x + side * (ROAD + .7), z: h ? s.z + side * (ROAD + .7) : l.z, dx: h ? 0 : -side * .42, dz: h ? -side * .42 : 0, a: h ? (side > 0 ? PI : 0) : -side * PI / 2 }); }
		const cells = new Map(); list.forEach((p, i) => { if (i % 2) return; const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL), k = cx + ',' + cz; (cells.get(k) || cells.set(k, { x: (cx + .5) * CELL, z: (cz + .5) * CELL, posts: [] }).get(k)).posts.push(p); }); return sites = [...cells.values()];
	}
	const free = (x, z, r) => !solidsNear(x, z, r + 1).some(s => !s.off && x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r);
	function hang(t) {
		const kind = t.f.deco, D = DECO[kind](), parts = [[D.matt, paint], [D.glow, glow]].filter(q => q[0]), o = { t, cells: [], own: [], solids: [] };
		const place = p => m4.compose(p3.set(p.x + p.dx, groundY(p.x, p.z) + 3.55, p.z + p.dz), q4.setFromAxisAngle(UP, p.a), one);
		for (const k of places()) { const I = parts.map(([g, m]) => { const i = new THREE.InstancedMesh(g, m, k.posts.length); i.castShadow = m === paint; i.userData.skip = m === glow; i.matrixAutoUpdate = false; i.visible = false; k.posts.forEach((p, n) => i.setMatrixAt(n, p.l.off ? NONE : place(p))); i.computeBoundingSphere(); scene.add(i); return i; });
			let down = -1; o.cells.push({ ...k, I, fix() { const n = k.posts.reduce((s, p) => s + (p.l.off ? 1 : 0), 0); if (n === down) return; down = n; for (const i of I) { k.posts.forEach((p, q) => i.setMatrixAt(q, p.l.off ? NONE : place(p))); i.instanceMatrix.needsUpdate = true; } } }); }
		// the gate on the path of the park: two posts, a curved board with the greeting, ornaments left and right
		const [back, ink] = COL[kind], cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const g = cv.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, 1024, 192); g.strokeStyle = ink; g.lineWidth = 8; g.strokeRect(14, 14, 996, 164); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; const text = `${t.f.icon} ${t.f.hi} ${t.f.icon}`; let px = 92; do g.font = `800 ${px}px system-ui, sans-serif`; while (g.measureText(text).width > 930 && (px -= 4) > 30); g.fillText(text, 512, 100);
		const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const board = new THREE.MeshStandardMaterial({ map, roughness: .6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .15 }), y = CURB, X = 3.5, G = new THREE.Group(); G.position.set(GATE.x, y, GATE.z);
		const add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = m !== glow; q.receiveShadow = true; G.add(q); return q; }, posts = [-X, X].flatMap(x => [tint(new THREE.CylinderGeometry(.13, .16, 4.2, 14).translate(x, 2.1, 0), back), tint(ball(.24, x, 4.32, 0), ink), tint(new THREE.CylinderGeometry(.34, .4, .3, 16).translate(x, .15, 0), '#8a8a86')]);
		add(join([...posts, tint(new THREE.BoxGeometry(X * 2 + .1, 1.36, .1).translate(0, 3.55, 0), back)]), paint); for (const s of [0, PI]) add(new THREE.PlaneGeometry(X * 2 - .2, 1.26).translate(0, 3.55, .056).rotateY(s), board);
		for (const [geo, m] of parts) for (const x of [-X, X]) for (const s of [0, PI]) { const q = add(geo, m); q.position.set(x, 2.3, s ? -.45 : .45); q.rotation.y = s; q.scale.setScalar(1.15); }
		scene.add(G); G.updateMatrixWorld(true); for (const s of [-X, X]) { const q = { x0: GATE.x + s - .2, z0: GATE.z - .2, x1: GATE.x + s + .2, z1: GATE.z + .2, h: 4, kind: 'prop', box: true }; world.solids.push(q); o.solids.push(q); } buildGrid();
		o.end = () => { for (const k of o.cells) for (const i of k.I) { i.removeFromParent(); i.dispose(); } G.removeFromParent(); for (const q of [...parts.map(p => p[0]), ...G.children.map(p => p.geometry)]) q.dispose(); map.dispose(); board.dispose(); for (const q of o.solids) { q.off = true; const i = world.solids.indexOf(q); if (i >= 0) world.solids.splice(i, 1); } buildGrid(); }; o.board = board; o.gate = G; return o;
	}
	const key = t => t.f.id + t.y, open_ = t => got()[t.f.id] !== t.y;
	function refresh() { // which festivals are on now
		on = running(); const top = on.filter(t => !t.f.own).sort((a, b) => (a.to - a.from) - (b.to - b.from))[0] || null; // two at once: the shorter one decorates
		if ((shown && key(shown.t)) !== (top && key(top)) && !game.inside) { shown?.end(); shown = null; if (top) shown = hang(top); }
		const x = on.some(t => t.f.id === 'xmas'); if (x !== wasXmas && !refresh.said) { refresh.said = true; c.toast(x ? '🎄 크리스마스가 시작됐어요 · 게임을 다시 켜면 마을이 바뀌어요' : '🎄 크리스마스가 끝났어요 · 장식은 게임을 다시 켜면 정리돼요'); }
	}
	function hello() { const seen = S.yearlyHi ||= {}; for (const t of on) if (seen[t.f.id] !== t.y && !c.busy()) { seen[t.f.id] = t.y; c.tell(t.f.icon, `${t.f.name} 이벤트가 열렸어요`, `${dayText(t.to)}까지 · 폰 > 놀이 > 달력과 이벤트에서 선물 받기`); return; } }
	function update(dt) {
		const away = camera.position.x > 5000 || !!game.inside, q = today();
		if ((slow -= dt) <= 0) {
			slow = .5; if (q.n !== lastDay || shown && !on.length) { lastDay = q.n; refresh(); } else if (!shown && !game.inside && on.some(t => !t.f.own)) refresh(); if (!game.inside) hello();
			if (shown) { const reach = c.light ? 200 : 340, n = c.night(); glow.color.setScalar(.45 + .55 * n); shown.board.emissiveIntensity = .12 + .5 * n; shown.gate.visible = !away; for (const k of shown.cells) { const v = !away && Math.max(Math.abs(camera.position.x - k.x), Math.abs(camera.position.z - k.z)) - CELL / 2 < reach; for (const i of k.I) i.visible = v; if (v) k.fix(); } }
		}
		// the last ten seconds of the year, in real time
		if (q.m === 12 && q.d === 31 && q.sec > 86389) { const left = Math.ceil(86400 - q.sec); if (left < count && left > 0) { count = left; c.toast(`🎆 새해까지 ${left}`); c.tone(660, .16, 'sine', .1); } }
		else if (count < 99) { count = 99; if (q.m === 1 && q.d === 1) { party = 120; c.toast(`🎉 ${q.y}년 새해 복 많이 받으세요!`); [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => c.tone(f, .5, 'sine', .12), i * 140)); } }
		party = Math.max(0, party - dt); const evening = on.some(t => t.f.sky) && c.night() > .6 && S.clock >= 1170 && S.clock < 1410; // half past seven to half past eleven
		if ((party || evening) && !away && (shotT -= dt) <= 0) { shotT = party ? .25 + Math.random() * .5 : Math.random() < .3 ? .3 : 1.6 + Math.random() * 2.6; works.shoot(); }
		works.update(dt, away);
	}

	// ---------------------------------------------------------------- phone: the calendar
	const el = (tag, cls, text, to) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; to?.append(e); return e; };
	function app(at = null) {
		const q = today(), s = c.seasons.info, y = at?.y ?? q.y, m = at?.m ?? q.m, sc = c.phonePage('달력과 이벤트', `오늘은 ${q.y}년 ${dateText(q)} · ${s.icon} ${s.name}`), box = el('div', 'phCal', null, sc), head = el('div', 'phCalTop', null, box), go = k => { const n = y * 12 + m - 1 + k; app({ y: Math.floor(n / 12), m: n % 12 + 1 }); };
		const prev = el('button', '', '‹', head), title = el('b', '', `${y}년 ${m}월`, head), next = el('button', '', '›', head); prev.setAttribute('aria-label', '지난달'); next.setAttribute('aria-label', '다음 달'); title.setAttribute('aria-live', 'polite'); prev.onclick = () => go(-1); next.onclick = () => go(1);
		const grid = el('div', 'phDays', null, box), M = month(y, m); for (const d of '일월화수목금토') el('small', '', d, grid); for (let i = 0; i < M.first; i++) el('i', '', '', grid);
		for (let d = 1; d <= M.days; d++) { const n = dayNumber(y, m, d), T = running(n), main = T.find(t => t.day === n), e = el('i', `${n === q.n ? 'now' : ''}${T.length ? ' fest' : ''}`, String(d), grid); if (main) el('u', '', main.f.icon, e); }
		for (const t of running()) {
			const ok = open_(t), b = c.phoneBtn(sc, `${t.f.icon} ${t.f.name}`, `${t.f.hi} · ${dayText(t.to)}까지${t.f.sky ? ' · 저녁 7시 반부터 불꽃놀이' : ''}`, null, ok, () => { if (!open_(t)) return; got()[t.f.id] = t.y; S.cash += t.f.gift; c.toast(`${t.f.icon} ${t.f.name} 선물 ${c.fmt(t.f.gift)}`); [988, 1319, 1568].forEach((f, i) => setTimeout(() => c.tone(f, .22, 'sine', .09), i * 90)); c.save(); app(at); });
			b.querySelector('em').textContent = ok ? `선물 ${c.fmt(t.f.gift)}` : '받았어요';
		}
		const B = c.bell?.(); if (B) { const b = c.phoneBtn(sc, B.title, B.sub, null, true, () => c.guide(B)); b.querySelector('em').textContent = '길 안내'; if (B.live) { const g = c.phoneBtn(sc, '🔔 보신각으로 바로 가기', '행사장 앞 광장으로 한 번에 가요', null, true, () => c.bring()); g.querySelector('em').textContent = '이동'; } }
		if (running().some(t => t.f.id === 'xmas')) c.phoneBtn(sc, '🎄 크리스마스 놀거리', '선물 레이스, 눈싸움, 숨은 선물 상자', null, true, () => c.open('xmas'));
		el('p', '', '다가오는 이벤트', sc); for (const t of coming()) { const b = c.phoneBtn(sc, `${t.f.icon} ${t.f.name}`, `${dayText(t.from)}부터 ${dayText(t.to)}까지`, null, false, () => { }); b.querySelector('em').textContent = `D-${t.from - q.n}`; }
	}
	return { update, app, works, get on() { return on; }, get unread() { return running().filter(open_).length; }, refresh, get shown() { return shown; }, set party(v) { party = v; } };
}
export { FESTIVALS, SEASONS };
