// v1.12 minigames (street race, shooting challenge, bowling, screen golf) and the big heist plan.
// main.js passes in what it needs through ctx.
import { did } from './daily.js';
import { passed } from './devcar.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const BIG_PAY = 3000000; // the central bank heist
export function createFun(ctx) {
	const { S, $, fmt, toast, save } = ctx;
	const G = () => ctx.game;

	// ================================================================ street race (phone app, from any car)
	function startRace() {
		const p = ctx.player(), c = p.car;
		if (!c) { toast('차에 탄 상태에서 시작하세요'); return; }
		if (G().race) { toast('이미 레이스 중이에요'); return; }
		if (G().story) { toast('스토리 미션을 먼저 끝내세요'); return; }
		let [i, j] = ctx.nearestNode(c.pos.x, c.pos.z), prev = null;
		const cps = [];
		for (let k = 0; cps.length < 7 && k < 200; k++) {
			const nb = ctx.neighbors(i, j).filter(n => !prev || n[0] !== prev[0] || n[1] !== prev[1]);
			const n = nb[(Math.random() * nb.length) | 0] || prev; prev = [i, j]; [i, j] = n;
			const q = ctx.nodeXZ(i, j);
			if (k % 2 === 1 && (!cps.length || Math.hypot(q.x - cps.at(-1).x, q.y - cps.at(-1).z) > 60)) cps.push({ x: q.x, z: q.y });
		}
		let len = Math.hypot(cps[0].x - c.pos.x, cps[0].z - c.pos.z); for (let k = 1; k < cps.length; k++) len += Math.hypot(cps[k].x - cps[k - 1].x, cps[k].z - cps[k - 1].z);
		G().race = { cps, i: 0, t: 0, limit: Math.round(len / 12 + 15), car: c, len };
		ctx.setWaypoint(null); ctx.setWaypoint(cps[0].x, cps[0].z);
		toast(`🏁 스트리트 레이스 · 체크포인트 ${cps.length}개 · 제한 ${G().race.limit}초`); ctx.closePhone?.();
	}
	function updateRace(dt) {
		const r = G().race; if (!r) return '';
		const p = ctx.player(); r.t += dt;
		const end = (ok, msg) => { G().race = null; ctx.setWaypoint(null); if (ok) { const best = S.raceBest; const prize = 15000 + Math.round(Math.max(0, r.limit - r.t) * 500); S.cash += prize; did('race'); if (!best || r.t < best) S.raceBest = Math.round(r.t * 10) / 10; toast(`🏁 완주! ${r.t.toFixed(1)}초 · 상금 ${fmt(prize)}${!best || r.t < best ? ' · 최고 기록!' : ''}`); save(); } else toast(msg); };
		if (p.car !== r.car) { end(false, '차에서 내려서 레이스 실패'); return ''; }
		if (r.t > r.limit) { end(false, '시간 초과 · 레이스 실패'); return ''; }
		const cp = r.cps[r.i];
		const was = r.at || p.pos; r.at = { x: p.pos.x, z: p.pos.z };
		if (passed(was, p.pos, cp.x, cp.z, 12)) {
			r.i++; ctx.beep?.(880);
			if (r.i >= r.cps.length) { end(true); return ''; }
			ctx.setWaypoint(null); ctx.setWaypoint(r.cps[r.i].x, r.cps[r.i].z);
		}
		return `🏁 레이스 · 체크포인트 ${r.i}/${r.cps.length} · 남은 시간 ${Math.ceil(r.limit - r.t)}초`;
	}

	// ================================================================ shooting challenge at the range
	function startRange() {
		if (G().rangeCh) return;
		G().rangeCh = { t: 30, base: ctx.hits() };
		toast('🎯 사격 챌린지 시작 · 30초 동안 표적을 최대한 맞히세요');
	}
	function updateRange(dt) {
		const r = G().rangeCh; if (!r) return '';
		r.t -= dt; const n = ctx.hits() - r.base;
		if (r.t <= 0) { G().rangeCh = null; const prize = n * 500; S.cash += prize; did('range', n); const best = S.rangeBest || 0; if (n > best) S.rangeBest = n; toast(`🎯 ${n}발 명중 · 상금 ${fmt(prize)}${n > best ? ' · 최고 기록!' : ''}`); save(); return ''; }
		return `🎯 사격 챌린지 · 명중 ${n} · ${Math.ceil(r.t)}초`;
	}

	// ================================================================ 2D canvas minigames (bowling, screen golf)
	let mini = null;
	function openMini(kind) {
		ctx.closeShop?.();
		let box = $('mini');
		if (!box) {
			box = document.createElement('div'); box.id = 'mini';
			box.innerHTML = '<div class="miniIn glass"><div class="miniTop"><b id="miniTitle"></b><span id="miniInfo"></span><button id="miniX">닫기</button></div><canvas id="miniCv" width="420" height="640"></canvas><div id="miniHelp"></div></div>';
			document.body.append(box);
			$('miniX').onclick = closeMini;
		}
		box.hidden = false; ctx.setUi('mini');
		const cv = $('miniCv'), g = cv.getContext('2d');
		mini = kind === 'bowl' ? bowling(cv, g) : golf(cv, g);
		const pt = e => { const r = cv.getBoundingClientRect(), t = e.touches?.[0] || e.changedTouches?.[0] || e; let x = (t.clientX - r.left) / r.width, y = (t.clientY - r.top) / r.height; const rot = ctx.rot(); if (rot === 90) [x, y] = [y, 1 - x]; else if (rot === -90) [x, y] = [1 - y, x]; return [x * cv.width, y * cv.height]; };
		cv.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); mini?.down(...pt(e)); };
		cv.onpointermove = e => { e.preventDefault(); mini?.move(...pt(e)); };
		cv.onpointerup = e => { e.preventDefault(); mini?.up(...pt(e)); };
		cv.style.touchAction = 'none';
		let last = performance.now();
		const loop = now => { if (!mini) return; const dt = Math.min(.033, (now - last) / 1000); last = now; mini.step(dt); mini.draw(); requestAnimationFrame(loop); };
		requestAnimationFrame(loop);
	}
	function closeMini() { mini = null; const b = $('mini'); if (b) b.hidden = true; ctx.setUi(null); }
	function finish(title, prize, text) { S.cash += prize; did('arcade'); save(); toast(`${title} · ${text} · 상금 ${fmt(prize)}`); }

	function bowling(cv, g) {
		const W = cv.width, H = cv.height, L = { x0: 110, x1: 310 }, R = 9, PR = 8;
		const pinsAt = () => { const out = [], cx = (L.x0 + L.x1) / 2; let k = 0; for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) out.push({ x: cx + (i - row / 2) * 26, y: 120 - row * 22, vx: 0, vy: 0, down: false, id: k++ }); return out; };
		const st = { frame: 1, roll: 1, score: 0, frames: [], pins: pinsAt(), ball: null, aim: (L.x0 + L.x1) / 2, phase: 'aim', power: 0, pdir: 1, msg: '' };
		$('miniTitle').textContent = '🎳 볼링 (3프레임)'; $('miniHelp').textContent = '공을 좌우로 끌어 위치를 정하고, 손을 떼는 순간의 파워로 굴려요. 위쪽으로 끌면 휘어져요.';
		let drag = null;
		const info = () => $('miniInfo').textContent = `프레임 ${Math.min(st.frame, 3)}/3 · ${st.roll}구 · 점수 ${st.score}`;
		info();
		return {
			down(x, y) { if (st.phase === 'aim') { drag = { x, y }; st.phase = 'power'; st.power = 0; } },
			move(x, y) { if (drag && st.phase === 'power') { st.aim = clamp(x, L.x0 + R, L.x1 - R); st.curve = clamp((drag.y - y) / 300, -1, 1) * (x > drag.x ? 1 : -1); } },
			up() {
				if (st.phase !== 'power') return; drag = null;
				const sp = 380 + st.power * 520; st.ball = { x: st.aim, y: H - 60, vx: 0, vy: -sp, spin: (st.curve || 0) * 140 }; st.phase = 'roll';
			},
			step(dt) {
				if (st.phase === 'power') { st.power += st.pdir * dt * 1.4; if (st.power > 1 || st.power < 0) { st.pdir *= -1; st.power = clamp(st.power, 0, 1); } }
				if (st.phase !== 'roll') return;
				const b = st.ball;
				if (b) { b.vx += b.spin * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < L.x0 + R || b.x > L.x1 - R) { b.vx = 0; b.spin = 0; b.x = clamp(b.x, L.x0 + R, L.x1 - R); b.gutter = true; } }
				for (const p of st.pins) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-2.5 * dt); p.vy *= Math.exp(-2.5 * dt); if (p.x < L.x0 || p.x > L.x1 || p.y < 20) p.down = true; }
				const hit = (a, ra, c, rc, push) => { const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy); if (d < ra + rc && d > 0) { const nx = dx / d, ny = dy / d, rv = ((a.vx || 0) - c.vx) * nx + ((a.vy || 0) - c.vy) * ny; if (rv > 0) { c.vx += nx * rv * push; c.vy += ny * rv * push; if (a.vx != null && a !== st.ball) { a.vx -= nx * rv * (1 - push * .5); a.vy -= ny * rv * (1 - push * .5); } } c.x = a.x + nx * (ra + rc); c.y = a.y + ny * (ra + rc); c.down = true; } };
				if (b && !b.gutter) for (const p of st.pins) if (!p.gone) hit(b, R, p, PR, 1.1);
				for (const a of st.pins) for (const c of st.pins) if (a !== c && a.down && !a.gone && !c.gone && Math.hypot(a.vx, a.vy) > 30) hit(a, PR, c, PR, .9);
				const moving = st.pins.some(p => Math.hypot(p.vx, p.vy) > 8);
				if (b && b.y < 10 && !moving) {
					const fell = st.pins.filter(p => p.down && !p.gone).length;
					for (const p of st.pins) if (p.down) p.gone = true;
					st.score += fell; st.ball = null;
					const left = st.pins.filter(p => !p.gone).length;
					st.msg = left === 0 ? (st.roll === 1 ? '스트라이크!' : '스페어!') : `${fell}개 쓰러뜨림`;
					if (left === 0 && st.roll === 1) st.score += 10;
					if (st.roll === 2 || left === 0) { st.frame++; st.roll = 1; st.pins = pinsAt(); } else st.roll = 2;
					st.phase = 'aim'; info();
					if (st.frame > 3) { st.phase = 'done'; const prize = st.score * 250; finish('🎳 볼링', prize, `${st.score}점`); if (st.score > (S.bowlBest || 0)) S.bowlBest = st.score; st.msg = `끝! ${st.score}점 · 상금 ${fmt(prize)}`; }
				}
			},
			draw() {
				g.fillStyle = '#1b1410'; g.fillRect(0, 0, W, H);
				g.fillStyle = '#d6b07a'; g.fillRect(L.x0, 0, L.x1 - L.x0, H);
				g.fillStyle = '#2a2a2a'; g.fillRect(L.x0 - 18, 0, 18, H); g.fillRect(L.x1, 0, 18, H);
				g.strokeStyle = '#b08d5a'; for (let x = L.x0 + 20; x < L.x1; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
				g.fillStyle = '#7a4a2a'; for (let k = 0; k < 7; k++) { const x = L.x0 + 30 + k * 23; g.beginPath(); g.moveTo(x, H - 200); g.lineTo(x - 6, H - 188); g.lineTo(x + 6, H - 188); g.fill(); }
				for (const p of st.pins) if (!p.gone) { g.fillStyle = p.down ? '#bbb' : '#fff'; g.beginPath(); g.arc(p.x, p.y, PR, 0, 7); g.fill(); g.fillStyle = '#c33'; g.fillRect(p.x - 5, p.y - 1.5, 10, 3); }
				const bx = st.ball ? st.ball.x : st.aim, by = st.ball ? st.ball.y : H - 60;
				g.fillStyle = '#2b3f8c'; g.beginPath(); g.arc(bx, by, R, 0, 7); g.fill();
				if (st.phase === 'power') { g.fillStyle = '#0008'; g.fillRect(20, H - 220, 26, 200); g.fillStyle = st.power > .8 ? '#ff5a3a' : '#e7ca79'; g.fillRect(20, H - 20 - 200 * st.power, 26, 200 * st.power); }
				g.fillStyle = '#fff'; g.font = '800 20px system-ui'; g.textAlign = 'center'; if (st.msg) g.fillText(st.msg, W / 2, H / 2);
				if (st.phase === 'aim' && st.frame <= 3) { g.font = '600 14px system-ui'; g.fillText('공을 눌러 끌고, 원하는 파워에서 떼세요', W / 2, H - 20); }
			},
		};
	}

	function golf(cv, g) {
		const W = cv.width, H = cv.height;
		const HOLES = [
			{ par: 3, tee: [210, 580], cup: [210, 90], walls: [[120, 300, 300, 318]], sand: [[60, 160, 150, 230]], water: [] },
			{ par: 3, tee: [80, 580], cup: [340, 100], walls: [[0, 360, 260, 378], [160, 200, 420, 218]], sand: [[280, 420, 380, 500]], water: [[40, 120, 150, 190]] },
			{ par: 4, tee: [340, 590], cup: [90, 80], walls: [[120, 450, 420, 466], [0, 300, 300, 316], [120, 150, 420, 166]], sand: [[200, 60, 300, 120]], water: [[40, 480, 110, 560]] },
		];
		const st = { h: 0, strokes: 0, total: 0, ball: null, drag: null, msg: '', done: false };
		$('miniTitle').textContent = '⛳ 스크린 골프 (3홀)'; $('miniHelp').textContent = '공에서 반대 방향으로 끌었다 놓으면 그 방향으로 쳐요. 모래는 느리고, 물에 빠지면 1타 벌점이에요.';
		const load = () => { const o = HOLES[st.h]; st.ball = { x: o.tee[0], y: o.tee[1], vx: 0, vy: 0, last: [...o.tee] }; st.strokes = 0; info(); };
		const info = () => $('miniInfo').textContent = `${st.h + 1}번 홀 (파 ${HOLES[st.h].par}) · ${st.strokes}타 · 합계 ${st.total}타`;
		const inR = (r, x, y) => x > r[0] && x < r[2] && y > r[1] && y < r[3];
		load();
		return {
			down(x, y) { const b = st.ball; if (st.done || Math.hypot(b.vx, b.vy) > 2) return; st.drag = [x, y]; },
			move(x, y) { if (st.drag) st.drag = [x, y]; },
			up(x, y) {
				if (!st.drag) return; const b = st.ball, dx = b.x - st.drag[0], dy = b.y - st.drag[1], d = Math.hypot(dx, dy); st.drag = null;
				if (d < 8) return; const p = Math.min(d, 220) * 3.2; b.vx = dx / d * p; b.vy = dy / d * p; b.last = [b.x, b.y]; st.strokes++; info();
			},
			step(dt) {
				const o = HOLES[st.h], b = st.ball; if (st.done) return;
				const sand = o.sand.some(r => inR(r, b.x, b.y));
				const f = Math.exp(-(sand ? 4 : 1.1) * dt); b.vx *= f; b.vy *= f;
				let nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
				for (const w of o.walls) if (inR([w[0] - 5, w[1] - 5, w[2] + 5, w[3] + 5], nx, ny)) { if (inR([w[0] - 5, w[1] - 5, w[2] + 5, w[3] + 5], b.x, ny)) b.vy *= -.7; else b.vx *= -.7; nx = b.x + b.vx * dt; ny = b.y + b.vy * dt; }
				if (nx < 6 || nx > W - 6) b.vx *= -.7; if (ny < 6 || ny > H - 6) b.vy *= -.7;
				b.x = clamp(b.x + b.vx * dt, 6, W - 6); b.y = clamp(b.y + b.vy * dt, 6, H - 6);
				const sp = Math.hypot(b.vx, b.vy);
				if (o.water.some(r => inR(r, b.x, b.y))) { st.strokes++; b.x = b.last[0]; b.y = b.last[1]; b.vx = b.vy = 0; st.msg = '퐁당! 1타 벌점'; info(); }
				if (sp < 6) { b.vx = b.vy = 0; }
				const dc = Math.hypot(b.x - o.cup[0], b.y - o.cup[1]);
				if (dc < 10 && sp < 260) {
					st.total += st.strokes; const diff = st.strokes - o.par;
					st.msg = st.strokes === 1 ? '홀인원!!' : diff <= -2 ? '이글!' : diff === -1 ? '버디!' : diff === 0 ? '파' : `+${diff}`;
					if (st.h < HOLES.length - 1) { st.h++; load(); }
					else { st.done = true; const par = HOLES.reduce((a, h) => a + h.par, 0), under = par - st.total, prize = Math.max(3000, 12000 + under * 6000); finish('⛳ 스크린 골프', prize, `${st.total}타 (파 ${par})`); if (!S.golfBest || st.total < S.golfBest) S.golfBest = st.total; st.msg = `끝! ${st.total}타 · 상금 ${fmt(prize)}`; }
				}
			},
			draw() {
				const o = HOLES[st.h], b = st.ball;
				g.fillStyle = '#2f6b33'; g.fillRect(0, 0, W, H);
				g.fillStyle = '#3f8a41'; for (let y = 0; y < H; y += 40) g.fillRect(0, y, W, 20);
				g.fillStyle = '#e1cf8f'; for (const r of o.sand) g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
				g.fillStyle = '#2d6fb0'; for (const r of o.water) g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
				g.fillStyle = '#6b4a2a'; for (const w of o.walls) g.fillRect(w[0], w[1], w[2] - w[0], w[3] - w[1]);
				g.fillStyle = '#5fb35f'; g.beginPath(); g.arc(o.cup[0], o.cup[1], 34, 0, 7); g.fill();
				g.fillStyle = '#111'; g.beginPath(); g.arc(o.cup[0], o.cup[1], 9, 0, 7); g.fill();
				g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(o.cup[0], o.cup[1]); g.lineTo(o.cup[0], o.cup[1] - 40); g.stroke(); g.fillStyle = '#e33'; g.fillRect(o.cup[0], o.cup[1] - 40, 18, 11);
				if (st.drag) { g.strokeStyle = '#ffffffaa'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + (b.x - st.drag[0]), b.y + (b.y - st.drag[1])); g.stroke(); g.setLineDash([]); }
				g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, 6, 0, 7); g.fill();
				g.font = '800 20px system-ui'; g.textAlign = 'center'; if (st.msg) g.fillText(st.msg, W / 2, 30);
			},
		};
	}

	// ================================================================ big heist plan (broker)
	function plan() {
		const P = (S.bigHeist ||= {});
		const b = ctx.bank(); P.tx = b.door.x; P.tz = b.door.z; P.place = b.title; // the one bank with that name
		return P;
	}
	const bigJob = () => ({ id: 'bank', title: '응애 중앙은행 대작전', pay: BIG_PAY, stars: 5, desc: '', bank: ctx.bank(), big: true });
	const gearOk = () => S.weapons.filter(Boolean).length >= 4 && (S.armor || 0) > 0;
	function planShop(list) {
		const P = plan();
		$('shopTitle').textContent = '💼 대형 강도 계획 · 응애 중앙은행'; $('shopSub').textContent = `목표: 금융 타운에 있는 ${P.place}의 금고. 준비 3단계를 끝내면 작전을 시작할 수 있어요. 성공 보상 ${fmt(BIG_PAY)}, 수배 5성.`;
		const row = (done, t, d, act) => { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:${done ? '#3ad07a' : '#d23cff'}"></span><span class="d"><strong>${done ? '✅ ' : ''}${t}</strong><small>${d}</small></span><em>${done ? '완료' : ''}</em>`; b.onclick = act || (() => { }); list.append(b); };
		row(!!P.car, '1. 도주 차량', '아무 차나 훔쳐서(내 차 아님) 아지트까지 몰고 오세요.');
		row(gearOk(), '2. 장비', '총 4종 이상 + 방탄복(편의점)을 갖추세요.');
		row(!!P.scout, '3. 정찰', `폰 > 도구에서 드론을 날려 ${P.place} 50m 안까지 접근하세요.`, () => { ctx.setWaypoint(null); ctx.setWaypoint(P.tx, P.tz); toast('정찰 목표를 지도에 표시했어요'); });
		const ready = P.car && gearOk() && P.scout;
		const go = document.createElement('button'); go.className = 'btn'; go.textContent = ready ? '🚨 작전 개시' : '준비가 끝나면 작전을 시작할 수 있어요'; go.disabled = !ready || !!G().heist || !!G().story;
		go.onclick = () => {
			ctx.closeShop();
			ctx.startHeist(bigJob());
		};
		list.append(go);
	}
	function updatePlan() {
		const P = S.bigHeist; if (!P) return;
		const p = ctx.player(), cr = ctx.crimePoi();
		if (!P.car && p.car && !p.car.owned && cr && Math.hypot(cr.x - p.pos.x, cr.z - p.pos.z) < 12) { P.car = true; toast('💼 강도 준비 1/3 · 도주 차량 확보'); save(); }
		const d = G().drone;
		if (!P.scout && d && Math.hypot(d.pos.x - P.tx, d.pos.z - P.tz) < 50) { P.scout = true; toast('💼 강도 준비 · 정찰 완료'); save(); }
	}
	function heistDone(h) { if (h?.big) S.bigHeist = null; }

	function update(dt) { updatePlan(); return updateRace(dt) || updateRange(dt); }
	return { bigJob, startRace, startRange, openMini, closeMini, planShop, update, heistDone, get miniOpen() { return !!mini; } };
}
