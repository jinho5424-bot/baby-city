// The helmet view of 아스트라페: thin violet lines bent like the visor, drawn on one canvas under the buttons.
// First person: the suit (energy, grains, shield, health, height, speed, drones), marks on people, police and cars, arrows to threats
// out of sight, and a warning where an attack comes from. Third person: three short bars. Computers also get the list of keys.
import * as THREE from 'three';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let VIO = '#b79cff', PALE = '#efe9ff', DIM = 'rgba(183,156,255,.32)'; const AMBER = '#ffc861', RED = '#ff5a6e';
const HUES = [['#b79cff', '#efe9ff', 'rgba(183,156,255,.32)'], ['#ffd54a', '#fff6d2', 'rgba(255,205,60,.34)'], ['#a9dcff', '#f0f8ff', 'rgba(150,205,240,.32)'], ['#4fe6bd', '#e4fff6', 'rgba(70,220,180,.32)'], ['#dcc0ff', '#fffaff', 'rgba(214,170,255,.42)']], hue = k => { [VIO, PALE, DIM] = HUES[k || 0]; }; // the killing mode is yellow here too
const FONT = 'system-ui, -apple-system, sans-serif';

export function createHelmet(c) { // c: { info(player): what he sends of himself, el (the #hud layer), camera, touch(), mobile, NAME, CORE, GRAIN, SKILLS }
	const cv = document.createElement('canvas'), g = cv.getContext('2d'), v = new V3(), fwd = new V3(), S = c.SKILLS; cv.id = 'suitView'; cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; cv.hidden = true; c.el.prepend(cv);
	// the keys, for computers
	const list = document.createElement('div'), cells = {}; list.id = 'suitKeys'; list.className = 'controls glass'; list.hidden = true; c.el.append(list);
	const head = document.createElement('b'); { const h = head; list.append(h); const row = (k, t, id) => { const d = document.createElement('div'), a = document.createElement('kbd'), n = document.createElement('span'); a.textContent = k; n.textContent = t; d.append(a, n); list.append(d); if (id) cells[id] = { d, on: null, p: -1 }; };
		row('SPACE', '날기 · 상승'); row('C', '하강'); row('SHIFT', '누르는 동안 계속 가속'); row('S', '급정지'); for (const id in S) row(S[id][1], S[id][2], id); row('U', '입기 · 벗기'); }
	let W = 0, H = 0, D = 1, shown = false, geo = null, geoT = 0;
	function size() { const w = c.el.clientWidth, h = c.el.clientHeight, d = Math.min(devicePixelRatio || 1, c.mobile ? 1.75 : 2); if (w !== W || h !== H || d !== D) { W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); geo = null; } }
	// where there is room for the small display on a phone: between the run button and the skill buttons, else above them
	function room() { if (!c.touch()) return { x: W / 2, y: H - 46 }; const R = document.querySelector('#pad .right'), B = document.getElementById('runBtn'), P = document.getElementById('stick'); if (!R?.offsetWidth) return { x: W / 2, y: H - 46 }; const l = B?.offsetWidth ? B.offsetLeft + B.offsetWidth : P.offsetLeft + P.offsetWidth, r = R.offsetLeft, b = R.offsetTop + R.offsetHeight; return r - l > 128 ? { x: (l + r) / 2, y: b - 34 } : { x: W / 2, y: Math.min(R.offsetTop, P.offsetTop, B?.offsetWidth ? B.offsetTop : 1e9) - 44 }; }
	const line = (pts, col, w) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
	// part of a bent line, 0..k of its length
	function part(P, k, col, w) { let L = 0; const s = []; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); s.push(l); L += l; } let left = L * clamp(k, 0, 1); if (left <= 0) return; const o = [P[0]]; for (let i = 0; i < s.length && left > 0; i++) { const f = Math.min(1, left / s[i]); o.push([P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]); left -= s[i]; } line(o, col, w); }
	function text(t, x, y, px, col = PALE, al = 'left', w = 600) { g.font = `${w} ${px}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.lineWidth = 2.6; g.strokeStyle = 'rgba(8,4,20,.72)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
	
	const DRONE = ['호위', '원격', '사냥'], fmt = v => v >= 1e8 ? `${(v / 1e8).toFixed(1)}억` : v >= 1e4 ? `${Math.round(v / 1e4).toLocaleString()}만` : Math.round(v).toLocaleString();
	const speed = s => s.speed > 335 ? `마하 ${(s.speed / 340).toFixed(1)} · ${Math.round(s.speed * 3.6).toLocaleString()} km/h` : `${Math.round(s.speed * 3.6)} km/h`;
	// signs of what is switched on, and how many are about: one line at the top
	function modes(s, y) { const n = s.count, q = []; if (s.over) q.push(['만뢰 개방 · 쿨타임 없음', '#f0dcff']); if (s.kill) q.push(['킬링 모드', '#ffd54a']); if (s.auto) q.push(['자동 모드', '#8dffb0']); if (s.droneMode === 2) q.push(['드론 사냥', RED]); if (s.grab) q.push(['들고 있음', AMBER]); const t = [`사람 ${n.people}`, `차 ${n.cars}`]; if (n.players) t.push(`플레이어 ${n.players}`); if (n.police) t.push(`경찰 ${n.police}`); if (n.threat) t.push(`위협 ${n.threat}`); const f = c.touch() ? 10 : 12; text(t.join('  '), W / 2, y, f, n.threat ? RED : VIO, 'center'); g.font = `700 ${f}px ${FONT}`; const w = q.map(k => g.measureText(k[0]).width + 16), sum = w.reduce((a, b) => a + b, 0) + 6 * (q.length - 1); let x = W / 2 - sum / 2; q.forEach(([k, col], i) => { const Y = y + f + 8; line([[x, Y - 8], [x + w[i] - 5, Y - 8], [x + w[i], Y - 3], [x + w[i], Y + 8], [x + 5, Y + 8], [x, Y + 3], [x, Y - 8]], col, 1.2); text(k, x + w[i] / 2, Y, f, col, 'center', 700); x += w[i] + 6; }); return y + (q.length ? f + 26 : 14); }

	function suit(s) { // the two bent lines beside the middle, and what stands next to them
		const t = c.touch(), wide = W > H, a = wide ? clamp(W * .2, 130, 300) : W * .34, u = clamp(H * .19, 62, 150), cx = W / 2, top = H / 2 - u * (t ? 1.02 : .85), f = t ? 11 : 13, bend = x => [[cx + x * a, top], [cx + x * (a + u * .17), top + u * .52], [cx + x * (a + u * .05), top + u * .60], [cx + x * (a + u * .24), top + u * 1.22]];
		const low = s.energy < 20, Lp = bend(-1).reverse(), Rp = bend(1).reverse(); for (const P of [Lp, Rp]) line(P, DIM, 1.5); part(Lp, s.energy / 100, low && s.time % .5 < .25 ? RED : VIO, 3); part(Rp, s.grain / 100, s.grain < 15 ? AMBER : '#e2d6ff', 3);
		if (s.sh.type) { const off = x => bend(x).reverse().map(([p, q]) => [p + x * 7, q]); part(off(-1), s.sh.hp / s.sh.max, '#7fd6ff', 2); part(off(1), s.sh.hp / s.sh.max, '#7fd6ff', 2); }
		const x0 = cx - a + 8, x1 = cx + a - 8, y = top + 4, dy = f + 5; text(`에너지 ${Math.round(s.energy)}`, x0, y, f, low ? RED : PALE); text(`체력 ${Math.round(s.health)}`, x0, y + dy, f, s.health < 30 ? RED : PALE); text(speed(s), x0, y + dy * 2, f, s.flying ? PALE : VIO); text(s.ult >= 100 ? s.over ? `만뢰 ${Math.floor(s.ult)}%` : s.ult >= s.open / 2 && !s.off.size ? `궁극기 ${Math.floor(s.ult)}% / ${s.open}%` : `궁극기 ${Math.floor(s.ult)}% · ${Math.floor(s.ult / 100)}번` : `궁극기 ${Math.floor(s.ult)}%`, x0, y + dy * 3, f, s.ult >= 100 ? AMBER : VIO);
		text(`${c.GRAIN} ${Math.round(s.grain)}`, x1, y, f, s.grain < 15 ? AMBER : PALE, 'right'); text(s.sh.type ? `방패 ${Math.round(s.sh.hp)}` : '방패 없음', x1, y + dy, f, s.sh.type ? '#a9e4ff' : VIO, 'right'); text(`고도 ${s.alt < 1 ? 0 : Math.round(s.alt)} m`, x1, y + dy * 2, f, s.flying ? PALE : VIO, 'right');
		if (s.drones.length) text(`드론 ${s.drones.length} · ${DRONE[s.droneMode]}`, x1, y + dy * 3, f, s.droneMode === 2 ? RED : PALE, 'right');
		if (!t) { // which skills are still coming back
			const on = Object.keys(S).filter(k => S[k][6] >= 1 && k !== 'kill' && s.cool[k] > .05).slice(0, 5); if (!s.over) on.forEach((k, i) => { const w = 74, X = cx + (i - (on.length - 1) / 2) * w, Y = top + u * 1.75; text(S[k][3], X, Y, 11, VIO, 'center'); line([[X - 26, Y + 10], [X + 26, Y + 10]], DIM, 2); line([[X - 26, Y + 10], [X - 26 + 52 * (1 - clamp(s.cool[k] / S[k][6], 0, 1)), Y + 10]], VIO, 2); });
		}
		return { a, u, top, cx };
	}
	// everybody about: a bent bracket, the name, how far, a bar with the health as a number. The one meant gets a card with everything known
	const COL = m => m.threat >= 3 ? RED : m.threat >= 1 ? AMBER : m.kind === 'player' ? (m.mate ? '#8dffb0' : '#7fd6ff') : VIO, bar = (x, y, w, k, col) => { line([[x, y], [x + w, y]], 'rgba(8,4,20,.75)', 4.5); if (k > 0) line([[x, y], [x + w * clamp(k, 0, 1), y]], col, 3); };
	const hpCol = k => k < .3 ? RED : k < .65 ? AMBER : '#8dffb0';
	function marks(s, q, topY) {
		const cam = c.camera, t = c.touch(), max = t ? 7 : 14, f = t ? 10 : 11, put = []; let n = 0, edge = 0, best = null, bd = t ? 70 : 90; cam.getWorldDirection(fwd);
		for (const m of s.marks) {
			const o = m.o; if (o.dead || o.wrecked || o.s?.d) continue; const p = s.hit(o), d = p.distanceTo(cam.position), dp = Math.round(o.pos.distanceTo(s.pos)), meant = o === s.tgt; v.copy(p).sub(cam.position); const ahead = v.dot(fwd) > .4; v.copy(p).project(cam); const X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H, inside = ahead && X > 20 && X < W - 20 && Y > 16 && Y < H - 16;
			if (!inside) { if (m.threat < 2 && !(m.kind === 'player' && dp < 120) || edge >= 5) continue; edge++; let x = X - W / 2, y = Y - H / 2; if (!ahead) { x = -x; y = Math.abs(y) + H * .2; } const l = Math.hypot(x, y) || 1; x /= l; y /= l; const rx = q.a + q.u * .55, ry = q.u * 1.28, ex = W / 2 + x * rx, ey = H / 2 + y * ry, C = COL(m); line([[ex - x * 9 - y * 8, ey - y * 9 + x * 8], [ex, ey], [ex - x * 9 + y * 8, ey - y * 9 - x * 8]], C, 2.5); text(`${m.name} ${dp}m`, ex - x * 22, ey - y * 20, f, C, 'center'); continue; }
			const hp = s.hpOf(m), k = clamp(hp / (m.full || 100), 0, 1), off = Math.hypot(X - W / 2, Y - H / 2), hurt = m.o === s.focus; if (off - (meant ? 60 : hurt ? 30 : 0) < bd) { bd = off - (meant ? 60 : hurt ? 30 : 0); best = m; }
			if (n >= max && !meant && m.threat < 2) continue; if (!meant && put.some(e => Math.abs(e.x - X) < (t ? 60 : 74) && Math.abs(e.y - Y) < 34)) { if (m.threat < 2) { bar(X - 11, Y - 14, 22, k, hpCol(k)); continue; } } n++;
			const C = COL(m), z = clamp((m.kind === 'air' ? 2600 : m.kind === 'car' ? 900 : 620) / Math.max(d, 2) * (H / 900) * 1.3, 9, t ? 44 : 60), b = z * .45, ty = Y - z - 20; put.push({ x: X, y: Y }); g.globalAlpha = m.clear || meant ? 1 : .55;
			line([[X - z * .55, Y - z + b], [X - z * .55, Y - z], [X - z * .55 + b * .7, Y - z - b * .3]], C, meant ? 2.6 : 1.6); line([[X + z * .55, Y + z - b], [X + z * .55, Y + z], [X + z * .55 - b * .7, Y + z + b * .3]], C, meant ? 2.6 : 1.6);
			if (meant) { const r = z * 1.25 + 5 + Math.sin(s.time * 6) * 2, a0 = s.time * 1.4; for (const e of [0, 2.09, 4.19]) { const A = a0 + e; line([[X + Math.cos(A - .28) * r, Y + Math.sin(A - .28) * r], [X + Math.cos(A) * (r + 5), Y + Math.sin(A) * (r + 5)], [X + Math.cos(A + .28) * r, Y + Math.sin(A + .28) * r]], RED, 2.2); } }
			if (Y > topY + 20 || ty > topY) { text(`${m.name} ${dp}m`, X, ty, f, C, 'center'); const w = t ? 36 : 44; bar(X - w / 2 - 8, ty + 10, w, k, hpCol(k)); text(String(Math.max(0, Math.round(hp))), X + w / 2 - 4, ty + 10, f - 1, PALE); } g.globalAlpha = 1;
		}
		if (s.tgt) best = s.marks.find(m => m.o === s.tgt) || best; if (best) card(s, best, topY);
	}
	function card(s, m, y) { // all there is to know about the one in the middle, or the one the assistant goes for
		const o = m.o, t = c.touch(), f = t ? 10.5 : 12, hp = s.hpOf(m), k = clamp(hp / (m.full || 100), 0, 1), d = Math.round(o.pos.distanceTo(s.pos)), C = COL(m), L = [], w = t ? 176 : 232, x = t || W < 700 ? W / 2 - w / 2 : W / 2 + clamp(W * .17, 150, 300); if (!t) y = H / 2 - 40;
		if (m.kind === 'player') { const i = c.info ? c.info(o) : null; if (i) { L.push(i.money == null ? '돈 정보 없음' : `돈 $${fmt(i.money)}`, `방어력 ${i.armor}${i.armorMax ? ` / ${i.armorMax}` : ''}`); L.push(`무기 ${i.weapon}`); if (i.car) L.push(`탈것 ${i.car}`); L.push(`${Math.round(i.speed * 3.6)} km/h${i.wanted ? ` · 수배 ${i.wanted}단계` : ''}`); if (i.state) L.push(i.state); } }
		else { const q = m.state?.(o); if (q) L.push(q); if (m.kind === 'car') { const V = o.V || {}; L.push(`내구도 ${Math.max(0, Math.round(o.health))}% · 최고 ${Math.round((V.speed || 0) * 3.6)} km/h`); } else L.push(m.threat >= 2 ? '위험한 상대' : '위협 없음'); }
		const dy = f + 5, rows = Math.ceil(L.length / (t ? 2 : 1)), h = 12 + dy * 2 + rows * dy; g.fillStyle = 'rgba(10,6,24,.5)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w - 9, y); g.lineTo(x + w, y + 9); g.lineTo(x + w, y + h); g.lineTo(x + 9, y + h); g.lineTo(x, y + h - 9); g.closePath(); g.fill(); line([[x, y + 14], [x, y], [x + 30, y]], C, 1.6); line([[x + w - 30, y + h], [x + w, y + h], [x + w, y + h - 14]], C, 1.6);
		text(clip(m.name, w - 58, f + 1), x + 9, y + 6 + dy / 2, f + 1, C, 'left', 700); text(`${d}m`, x + w - 9, y + 6 + dy / 2, f, PALE, 'right'); const Y = y + 6 + dy * 1.5; text('체력', x + 9, Y, f, VIO); bar(x + 40, Y, w - 40 - 44, k, hpCol(k)); text(String(Math.max(0, Math.round(hp))), x + w - 9, Y, f, PALE, 'right', 700);
		L.forEach((q, i) => t ? text(clip(q, w / (L.length > 1 ? 2 : 1) - 12, f), x + 9 + (i % 2) * (w / 2), y + 6 + dy * (2.5 + (i >> 1)), f, PALE) : text(clip(q, w - 18, f), x + 9, y + 6 + dy * (2.5 + i), f, PALE));
	}
	function clip(t, w, px) { g.font = `600 ${px}px ${FONT}`; if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; }
	// thin strokes that rush past from the middle outwards at speed
	const rush = Array.from({ length: 34 }, () => ({ a: Math.random() * TAU, r: Math.random(), k: .6 + Math.random() * .8 }));
	function streaks(s, dt) { const k = clamp((s.speed - 110) / 700, 0, 1) * (s.flying ? 1 : 0); if (k <= 0) return; const R = Math.hypot(W, H) / 2, n = Math.round((c.touch() ? 14 : 34) * (.4 + .6 * k)); g.globalAlpha = .16 + .30 * k; for (let i = 0; i < n; i++) { const q = rush[i]; q.r += dt * q.k * (1.4 + k * 2.6); if (q.r > 1) { q.r = .38 + Math.random() * .2; q.a = Math.random() * TAU; } const a = q.r ** 2 * R, b = (q.r + .03 + .07 * k) ** 2 * R; if (a < R * .34) continue; line([[W / 2 + Math.cos(q.a) * a, H / 2 + Math.sin(q.a) * a], [W / 2 + Math.cos(q.a) * b, H / 2 + Math.sin(q.a) * b]], i % 3 ? VIO : PALE, 1 + k); } g.globalAlpha = 1; }
	// the ultimate darkens the edges of the picture and glows; it swells and fades slowly, nothing flickers
	let veil = 0, vg = null, vk = ''; function shade(s, dt) { const u = s.ultS, to = u ? (u.y ? .5 : u.t < 1.25 ? .62 : .3) : s.over ? .24 : s.kill ? .16 : 0; veil += (to - veil) * (1 - Math.exp(-3 * dt)); if (veil < .012) return; const key = `${W}x${H}${s.kill || u?.y ? 'y' : 'v'}`; if (key !== vk) { vk = key; vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .36, W / 2, H / 2, Math.hypot(W, H) * .56); const q = s.kill || u?.y ? '58,38,0' : '26,8,64'; vg.addColorStop(0, `rgba(${q},0)`); vg.addColorStop(1, `rgba(${q},.95)`); } g.globalAlpha = veil; g.fillStyle = vg; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
	// 만뢰 개방: lightning creeps along the four corners of the picture. It drifts, it does not flicker
	const edge = [0, 1, 2, 3].map(() => ({ t: 9, P: [] })); function corners(s, dt) { if (!s.over) return; edge.forEach((q, i) => { if ((q.t += dt) > 1.1 + i * .13) { q.t = 0; const n = 9, L = Math.min(W, H) * .42; q.P = [1, 0].map(v => Array.from({ length: n }, (_, j) => { const l = j / (n - 1) * L, o = 5 + (Math.random() * 16) * (1 - j / n); return v ? [o, l] : [l, o]; })); } const k = Math.sin(Math.PI * clamp(q.t / (1.1 + i * .13), 0, 1)), X = i % 2 ? W : 0, Y = i > 1 ? H : 0, f = ([x, y]) => [X ? W - x : x, Y ? H - y : y]; for (const p of q.P) { g.globalAlpha = .28 * k; line(p.map(f), VIO, 7); g.globalAlpha = .9 * k; line(p.map(f), PALE, 1.6); } }); g.globalAlpha = 1; }
	const SIDES = ['정면', '오른쪽 앞', '오른쪽', '오른쪽 뒤', '뒤', '왼쪽 뒤', '왼쪽', '왼쪽 앞'];
	function warn(s, q) { // a bent stroke on the side the attack comes from
		let last = null; for (const a of s.alerts) { last = a; if (!a.from) continue; const w = Math.atan2(a.from.x - s.pos.x, a.from.z - s.pos.z), d = s.yaw - w, x = Math.sin(d), y = -Math.cos(d), k = clamp(1.6 - a.t, 0, 1); a.side = SIDES[Math.round(((d % TAU) + TAU) % TAU / (TAU / 8)) % 8]; const rx = q.a * .62, ry = q.u * 1.0, P = [-.34, -.1, -.04, .34].map((o, i) => { const e = Math.atan2(y, x) + o, m = i === 1 ? 1.07 : i === 2 ? .97 : 1; return [W / 2 + Math.cos(e) * rx * m, H / 2 + Math.sin(e) * ry * m]; }); g.globalAlpha = k; line(P, RED, 4); g.globalAlpha = 1; }
		if (last && last.t < 1.4) text(last.side ? `공격받는 중 · ${last.side}` : '공격받는 중', W / 2, H / 2 - q.u * .72, c.touch() ? 12 : 14, RED, 'center', 800);
	}
	function small(s) { // third person
		if (!geo || (geoT -= 1) < 0) { geo = room(); geoT = 30; } const { x } = geo, y = geo.y - (c.touch() ? 0 : 24), w = c.touch() ? 104 : 190, bar = (i, k, col, n) => { const Y = y + i * 11; line([[x - w / 2, Y], [x + w / 2, Y]], 'rgba(8,4,20,.6)', 5); line([[x - w / 2, Y], [x + w / 2, Y]], DIM, 3); if (k > 0) line([[x - w / 2, Y], [x - w / 2 + w * clamp(k, 0, 1), Y]], col, 3); if (!c.touch()) text(n, x - w / 2 - 8, Y, 11, PALE, 'right'); };
		bar(0, s.energy / 100, s.energy < 20 ? RED : VIO, '에너지'); bar(1, s.grain / 100, s.grain < 15 ? AMBER : '#e2d6ff', c.GRAIN); if (s.sh.type) { bar(2, s.sh.hp / s.sh.max, '#7fd6ff', s.sh.store >= 40 ? `방패 · 모음 ${Math.round(s.sh.store)}` : '방패'); if (c.touch() && s.sh.store >= 40) text(`모음 ${Math.round(s.sh.store)}`, x - w / 2 - 6, y + 22, 9, '#7fd6ff', 'right'); } const nU = Math.floor(s.ult / 100), iU = s.sh.type ? 3 : 2; bar(iU, s.over ? (s.ult - s.open / 2) / (s.open / 2) : s.ult >= s.open / 2 && !s.off.size ? s.ult / s.open : nU ? Math.max(.03, s.ult % 100 / 100) : s.ult / 100, s.over ? '#f0dcff' : nU ? AMBER : 'rgba(255,200,97,.75)', s.over ? '만뢰' : '궁극기'); if (nU) text(s.over ? `${Math.floor(s.ult)}%` : s.ult >= s.open / 2 && !s.off.size && !c.touch() ? `${Math.floor(s.ult)}% / ${s.open}%` : `${Math.floor(s.ult)}% ×${nU}`, x + w / 2 + 8, y + iU * 11, c.touch() ? 10 : 11, AMBER, 'left', 700); if (c.touch()) text(`${Math.round(s.energy)} · ${Math.round(s.grain)}`, x, y - 13, 10, PALE, 'center');
		if (s.flying && !c.touch()) text(`${speed(s)} · ${Math.round(s.alt)} m`, x, y - 16, 12, PALE, 'center'); if (c.touch() && s.flying) text(`${s.speed > 335 ? `마하 ${(s.speed / 340).toFixed(1)}` : `${Math.round(s.speed * 3.6)} km/h`} · ${Math.round(s.alt)} m`, x, y - 26, 10, PALE, 'center');
	}
	function keysShow(s) {
		const on = s.on && s.live && !c.touch() && !document.body.classList.contains('mode'); if (list.hidden === on) list.hidden = !on; document.body.classList.toggle('suitkeys', on); if (!on) return;
		if (list.dataset.n !== s.name) { list.dataset.n = s.name; head.textContent = `${s.name} · 베타`; for (const id in cells) cells[id].d.hidden = s.off.has(id); }
		if (list.over !== s.over) { list.over = s.over; list.classList.toggle('surge', s.over); head.textContent = s.over ? `${s.name} · 만뢰 개방` : `${s.name} · 베타`; for (const id in cells) cells[id].d.lastChild.textContent = s.names?.[id]?.[0] || S[id][2]; }
		for (const id in cells) { const q = cells[id], p = Math.round(100 * (id === 'ult' ? s.ult / 100 : S[id][6] > .5 ? clamp(1 - (s.cool[id] || 0) / S[id][6], 0, 1) : 1)), a = s.sh.type === id || id === 'ult' && s.ult >= 100 || id === 'kill' && s.kill || id === 'auto' && s.auto || id === 'hunt' && s.droneMode === 2 || id === 'chain' && s.grab; if (p !== q.p) { q.p = p; q.d.style.setProperty('--p', p + '%'); } if (a !== q.on) { q.on = a; q.d.classList.toggle('on', a); } }
	}
	return {
		canvas: cv, draw(s, dt = .016) {
			keysShow(s); const on = s.on && s.live; if (!on) { if (shown) { shown = false; cv.hidden = true; } return; } if (!shown) { shown = true; cv.hidden = false; } size(); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = 'miter'; g.lineCap = 'butt';
hue(s.hue); shade(s, dt); corners(s, dt); streaks(s, dt); c.camera.updateMatrixWorld(); const t = c.touch(), wide = W > H, y = modes(s, t ? (wide ? 62 : 136) : 34); // on foot, in the air, in first or third person: everyone about is shown
			if (s.fp) { const q = suit(s); marks(s, q, y); warn(s, q); } else { const q = { a: W * .3, u: H * .22 }; small(s); marks(s, q, y); warn(s, q); }
		},
	};
}
