// The helmet view of 아스트라페: thin violet lines bent like the visor, drawn on one canvas under the buttons.
// First person: the suit (energy, grains, shield, health, height, speed, drones), marks on people, police and cars, arrows to threats
// out of sight, and a warning where an attack comes from. Third person: three short bars. Computers also get the list of keys.
import * as THREE from 'three';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const VIO = '#b79cff', PALE = '#efe9ff', DIM = 'rgba(183,156,255,.32)', AMBER = '#ffc861', RED = '#ff5a6e';
const FONT = 'system-ui, -apple-system, sans-serif';

export function createHelmet(c) { // c: { el (the #hud layer), camera, touch(), mobile, NAME, CORE, GRAIN, SKILLS }
	const cv = document.createElement('canvas'), g = cv.getContext('2d'), v = new V3(), fwd = new V3(), S = c.SKILLS; cv.id = 'suitView'; cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; cv.hidden = true; c.el.prepend(cv);
	// the keys, for computers
	const list = document.createElement('div'), cells = {}; list.id = 'suitKeys'; list.className = 'controls glass'; list.hidden = true; c.el.append(list);
	{ const h = document.createElement('b'); h.textContent = `${c.NAME} · 베타`; list.append(h); const row = (k, t, id) => { const d = document.createElement('div'), a = document.createElement('kbd'), n = document.createElement('span'); a.textContent = k; n.textContent = t; d.append(a, n); list.append(d); if (id) cells[id] = { d, on: null, p: -1 }; };
		row('SPACE', '날기 · 상승'); row('C', '하강'); row('SHIFT', '가속'); for (const id in S) row(S[id][1], S[id][2], id); row('U', '입기 · 벗기'); }
	let W = 0, H = 0, D = 1, shown = false, geo = null, geoT = 0;
	function size() { const w = c.el.clientWidth, h = c.el.clientHeight, d = Math.min(devicePixelRatio || 1, c.mobile ? 1.75 : 2); if (w !== W || h !== H || d !== D) { W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); geo = null; } }
	// where there is room for the small display on a phone: between the run button and the skill buttons, else above them
	function room() { if (!c.touch()) return { x: W / 2, y: H - 46 }; const R = document.querySelector('#pad .right'), B = document.getElementById('runBtn'), P = document.getElementById('stick'); if (!R?.offsetWidth) return { x: W / 2, y: H - 46 }; const l = B?.offsetWidth ? B.offsetLeft + B.offsetWidth : P.offsetLeft + P.offsetWidth, r = R.offsetLeft, b = R.offsetTop + R.offsetHeight; return r - l > 128 ? { x: (l + r) / 2, y: b - 34 } : { x: W / 2, y: Math.min(R.offsetTop, P.offsetTop, B?.offsetWidth ? B.offsetTop : 1e9) - 44 }; }
	const line = (pts, col, w) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
	// part of a bent line, 0..k of its length
	function part(P, k, col, w) { let L = 0; const s = []; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); s.push(l); L += l; } let left = L * clamp(k, 0, 1); if (left <= 0) return; const o = [P[0]]; for (let i = 0; i < s.length && left > 0; i++) { const f = Math.min(1, left / s[i]); o.push([P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]); left -= s[i]; } line(o, col, w); }
	function text(t, x, y, px, col = PALE, al = 'left', w = 600) { g.font = `${w} ${px}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = 2.6; g.strokeStyle = 'rgba(8,4,20,.72)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
	const tone = m => m.threat >= 3 ? RED : m.threat >= 1 ? AMBER : m.mate ? '#8dffb0' : VIO;

	function suit(s) { // the two bent lines beside the middle, and what stands next to them
		const t = c.touch(), wide = W > H, a = wide ? clamp(W * .2, 130, 300) : W * .34, u = clamp(H * .19, 62, 150), cx = W / 2, top = H / 2 - u * (t ? 1.02 : .85), f = t ? 11 : 13, bend = x => [[cx + x * a, top], [cx + x * (a + u * .17), top + u * .52], [cx + x * (a + u * .05), top + u * .60], [cx + x * (a + u * .24), top + u * 1.22]];
		const low = s.energy < 20, Lp = bend(-1).reverse(), Rp = bend(1).reverse(); for (const P of [Lp, Rp]) line(P, DIM, 1.5); part(Lp, s.energy / 100, low && s.time % .5 < .25 ? RED : VIO, 3); part(Rp, s.grain / 100, s.grain < 15 ? AMBER : '#e2d6ff', 3);
		if (s.sh.type) { const off = x => bend(x).reverse().map(([p, q]) => [p + x * 7, q]); part(off(-1), s.sh.hp / s.sh.max, '#7fd6ff', 2); part(off(1), s.sh.hp / s.sh.max, '#7fd6ff', 2); }
		const x0 = cx - a + 8, x1 = cx + a - 8, y = top + 4, dy = f + 5; text(`에너지 ${Math.round(s.energy)}`, x0, y, f, low ? RED : PALE); text(`체력 ${Math.round(s.health)}`, x0, y + dy, f, s.health < 30 ? RED : PALE); text(`${Math.round(s.speed * 3.6)} km/h`, x0, y + dy * 2, f, s.flying ? PALE : VIO);
		text(`${c.GRAIN} ${Math.round(s.grain)}`, x1, y, f, s.grain < 15 ? AMBER : PALE, 'right'); text(s.sh.type ? `방패 ${Math.round(s.sh.hp)}` : '방패 없음', x1, y + dy, f, s.sh.type ? '#a9e4ff' : VIO, 'right'); text(`고도 ${s.alt < 1 ? 0 : Math.round(s.alt)} m`, x1, y + dy * 2, f, s.flying ? PALE : VIO, 'right');
		if (s.drones.length) text(`드론 ${s.drones.length} · ${s.droneAI ? '자동' : '원격'}`, x1, y + dy * 3, f, PALE, 'right');
		{ const n = s.count, q = [`사람 ${n.people}`, `차 ${n.cars}`]; if (n.police) q.push(`경찰 ${n.police}`); if (n.threat) q.push(`위협 ${n.threat}`); text(q.join('  '), cx, t ? (wide ? 62 : top - 26) : 34, f, n.threat ? RED : VIO, 'center'); }
		if (!t) { // which skills are still coming back
			const on = Object.keys(S).filter(k => S[k][6] >= 1 && s.cool[k] > .05).slice(0, 5); on.forEach((k, i) => { const w = 74, X = cx + (i - (on.length - 1) / 2) * w, Y = top + u * 1.75; text(S[k][3], X, Y, 11, VIO, 'center'); line([[X - 26, Y + 10], [X + 26, Y + 10]], DIM, 2); line([[X - 26, Y + 10], [X - 26 + 52 * (1 - clamp(s.cool[k] / S[k][6], 0, 1)), Y + 10]], VIO, 2); });
		}
		return { a, u, top, cx };
	}
	function marks(s, q) {
		const cam = c.camera, t = c.touch(), max = t ? 5 : 10, f = t ? 10 : 11, put = []; let n = 0, edge = 0; cam.getWorldDirection(fwd);
		for (const m of s.marks) {
			const o = m.o; if (o.dead || o.wrecked) continue; const p = s.hit(o), d = p.distanceTo(cam.position); v.copy(p).sub(cam.position); const ahead = v.dot(fwd) > .4; v.copy(p).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H, inside = ahead && X > 20 && X < W - 20 && Y > 16 && Y < H - 16;
			if (!inside) { if (m.threat < 2 || edge >= 4) continue; edge++; let x = X - W / 2, y = Y - H / 2; if (!ahead) { x = -x; y = Math.abs(y) + H * .2; } const l = Math.hypot(x, y) || 1; x /= l; y /= l; const rx = q.a + q.u * .55, ry = q.u * 1.28, ex = W / 2 + x * rx, ey = H / 2 + y * ry, C = tone(m); line([[ex - x * 9 - y * 8, ey - y * 9 + x * 8], [ex, ey], [ex - x * 9 + y * 8, ey - y * 9 - x * 8]], C, 2.5); text(`${m.name} ${Math.round(m.d)}m`, ex - x * 22, ey - y * 20, f, C, 'center'); continue; }
			if (n >= max || m.kind === 'car' && m.threat < 1 && (m.d > 45 || put.filter(k => k.car).length > (t ? 0 : 2)) || m.threat < 1 && m.kind === 'npc' && m.d > (t ? 30 : 45)) continue; if (put.some(k => Math.abs(k.x - X) < 62 && Math.abs(k.y - Y) < 30)) continue; if (n && m.threat < 1 && Math.abs(X - W / 2) > q.a && Math.abs(Y - H / 2) > q.u) continue; n++; put.push({ x: X, y: Y, car: m.kind === 'car' });
			const C = tone(m), z = clamp((m.kind === 'car' ? 900 : 620) / Math.max(d, 2) * (H / 900) * 1.3, 9, 60), k = z * .45; g.globalAlpha = m.clear ? 1 : .5; // two bent corners, like the visor
			line([[X - z * .55, Y - z + k], [X - z * .55, Y - z], [X - z * .55 + k * .7, Y - z - k * .3]], C, 1.6); line([[X + z * .55, Y + z - k], [X + z * .55, Y + z], [X + z * .55 - k * .7, Y + z + k * .3]], C, 1.6);
			const ty = Y - z - 11; if (Math.abs(ty - q.top - 24) < 46 && Math.abs(Math.abs(X - W / 2) - q.a + 50) < 78) { g.globalAlpha = 1; continue; } text(`${m.name} ${Math.round(m.d)}m`, X, ty, f, C, 'center'); if (m.threat > 0 || m.hp < .99 || m.kind === 'player') { line([[X - 16, ty + 9], [X + 16, ty + 9]], 'rgba(8,4,20,.7)', 3); line([[X - 16, ty + 9], [X - 16 + 32 * m.hp, ty + 9]], C, 2); } g.globalAlpha = 1;
		}
	}
	const SIDES = ['정면', '오른쪽 앞', '오른쪽', '오른쪽 뒤', '뒤', '왼쪽 뒤', '왼쪽', '왼쪽 앞'];
	function warn(s, q) { // a bent stroke on the side the attack comes from
		let last = null; for (const a of s.alerts) { last = a; if (!a.from) continue; const w = Math.atan2(a.from.x - s.pos.x, a.from.z - s.pos.z), d = s.yaw - w, x = Math.sin(d), y = -Math.cos(d), k = clamp(1.6 - a.t, 0, 1); a.side = SIDES[Math.round(((d % TAU) + TAU) % TAU / (TAU / 8)) % 8]; const rx = q.a * .62, ry = q.u * 1.0, P = [-.34, -.1, -.04, .34].map((o, i) => { const e = Math.atan2(y, x) + o, m = i === 1 ? 1.07 : i === 2 ? .97 : 1; return [W / 2 + Math.cos(e) * rx * m, H / 2 + Math.sin(e) * ry * m]; }); g.globalAlpha = k; line(P, RED, 4); g.globalAlpha = 1; }
		if (last && last.t < 1.4) text(last.side ? `공격받는 중 · ${last.side}` : '공격받는 중', W / 2, H / 2 - q.u * .72, c.touch() ? 12 : 14, RED, 'center', 800);
	}
	function small(s) { // third person
		if (!geo || (geoT -= 1) < 0) { geo = room(); geoT = 30; } const { x, y } = geo, w = c.touch() ? 104 : 190, bar = (i, k, col, n) => { const Y = y + i * 11; line([[x - w / 2, Y], [x + w / 2, Y]], 'rgba(8,4,20,.6)', 5); line([[x - w / 2, Y], [x + w / 2, Y]], DIM, 3); if (k > 0) line([[x - w / 2, Y], [x - w / 2 + w * clamp(k, 0, 1), Y]], col, 3); if (!c.touch()) text(n, x - w / 2 - 8, Y, 11, PALE, 'right'); };
		bar(0, s.energy / 100, s.energy < 20 ? RED : VIO, '에너지'); bar(1, s.grain / 100, s.grain < 15 ? AMBER : '#e2d6ff', c.GRAIN); if (s.sh.type) bar(2, s.sh.hp / s.sh.max, '#7fd6ff', '방패'); if (c.touch()) text(`${Math.round(s.energy)} · ${Math.round(s.grain)}`, x, y - 13, 10, PALE, 'center');
		if (s.flying && !c.touch()) text(`${Math.round(s.speed * 3.6)} km/h · ${Math.round(s.alt)} m`, x, y - 16, 12, PALE, 'center'); if (c.touch() && s.flying) text(`${Math.round(s.speed * 3.6)} km/h · ${Math.round(s.alt)} m`, x, y - 26, 10, PALE, 'center');
	}
	function keysShow(s) {
		const on = s.on && s.live && !c.touch() && !document.body.classList.contains('mode'); if (list.hidden === on) list.hidden = !on; document.body.classList.toggle('suitkeys', on); if (!on) return;
		for (const id in cells) { const q = cells[id], p = Math.round(100 * (S[id][6] > .5 ? clamp(1 - (s.cool[id] || 0) / S[id][6], 0, 1) : 1)), a = s.sh.type === id; if (p !== q.p) { q.p = p; q.d.style.setProperty('--p', p + '%'); } if (a !== q.on) { q.on = a; q.d.classList.toggle('on', a); } }
	}
	return {
		canvas: cv, draw(s) {
			keysShow(s); const on = s.on && s.live; if (!on) { if (shown) { shown = false; cv.hidden = true; } return; } if (!shown) { shown = true; cv.hidden = false; } size(); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = 'miter'; g.lineCap = 'butt';
			if (s.fp) { c.camera.updateMatrixWorld(); const q = suit(s); marks(s, q); warn(s, q); } else { small(s); warn(s, { a: W * .3, u: H * .2 }); }
		},
	};
}
