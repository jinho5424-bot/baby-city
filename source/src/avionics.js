// The electronics of a military aircraft (v1.33): head-up display, radar, lock-on tones, missile warnings and the bomb sight.
// Only shows and warns; flying stays in flight.js and the weapons in craft.js.
import { count } from './military.js';
import * as THREE from 'three';
import { groundY } from './world.js';
import { SOUND } from './airfx.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const RANGE = 1200, W = 560, H = 340, R = 60; // radar range in metres, canvas sizes in css pixels
export const LOCK_T = .5; // seconds on a target before a missile follows it
const GREEN = '#8dffb0', RED = '#ff5a48', AMBER = '#ffc46a';

// ctx: craft.js context plus { threats(): missiles chasing the player [{ p }], painted(): someone aims at the player }
export function createAvionics(ctx) {
	const { camera } = ctx, box = document.getElementById('flyHud'), cv = document.getElementById('flyCv'), rc = document.getElementById('flyRadar'), dpr = Math.min(2, window.devicePixelRatio || 1);
	const size = (c, w, h) => { c.width = w * dpr; c.height = h * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr); g.lineJoin = 'round'; return g; };
	const g = size(cv, W, H), r = size(rc, R * 2, R * 2);
	let lockOf = null, lockT = 0, beepT = 0, warnT = 0, blips = [], blipT = 0, sweep = 0, radarT = 0;

	function reset() { lockOf = null; lockT = beepT = warnT = blipT = 0; blips = []; }
	// how long the same target has been held; true = locked
	function track(t, dt) {
		if (!t || t.pos !== lockOf) { lockOf = t?.pos || null; lockT = 0; beepT = 0; } if (!t) return false;
		lockT += dt; const on = lockT > LOCK_T;
		if ((beepT -= dt) <= 0) { ctx.tone(on ? 1480 : 980, on ? .11 : .06, 'square', on ? .022 : .03); beepT = on ? .13 : .16; }
		return on;
	}
	function update(u, dt) {
		sweep = (sweep + dt * 2.4) % (Math.PI * 2);
		if ((blipT -= dt) <= 0) { blipT = .25; blips = ctx.targets().filter(t => t.foe); }
		const T = ctx.threats(), near = T.reduce((m, s) => Math.min(m, s.p.distanceTo(u.pos)), Infinity);
		if ((warnT -= dt) <= 0) { // the closer the missile, the faster the alarm
			if (T.length) { u.alarm = !u.alarm; ctx.tone(u.alarm ? 1250 : 900, .09, 'sawtooth', .06); warnT = clamp(near / 3500, .07, .2); }
			else if (ctx.painted()) { ctx.tone(620, .08, 'square', .035); warnT = .45; }
		}
	}

	// ---------------------------------------------------------------- drawing
	const text = (s, x, y, a = 'left', c = GREEN, f = '700 14px ui-monospace,Menlo,Consolas,monospace') => { g.font = f; g.textAlign = a; g.lineWidth = 3; g.strokeStyle = '#000a'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
	const line = (c, w, ...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 4) { g.moveTo(p[i], p[i + 1]); g.lineTo(p[i + 2], p[i + 3]); } g.strokeStyle = '#0007'; g.lineWidth = w + 2; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
	const look = new V3();
	function draw(u, sight) {
		if (cv.hidden) cv.hidden = rc.hidden = false;
		g.clearRect(0, 0, W, H); const D = u.D, cx = W / 2, cy = H / 2, T = ctx.threats(), alt = Math.max(0, u.pos.y - groundY(u.pos.x, u.pos.z)), blink = performance.now() % 360 < 220;
		// heading tape: north is up on the map
		const hd = ((180 - u.a * 180 / Math.PI) % 360 + 360) % 360;
		if (!sight) for (let d = Math.ceil((hd - 40) / 10) * 10; d <= hd + 40; d += 10) { const x = cx + (d - hd) * 3.2, n = (d + 360) % 360, big = n % 30 === 0; line(GREEN, 1.5, x, 24, x, big ? 32 : 28); if (big) text({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[n] || String(n / 10).padStart(2, '0'), x, 18, 'center', GREEN, '700 12px ui-monospace,Menlo,monospace'); }
		if (!sight) line(GREEN, 2, cx, 44, cx - 5, 37, cx, 44, cx + 5, 37);
		// speed left, altitude right
		const box2 = (x, w, s, c) => { g.fillStyle = '#04140a80'; g.fillRect(x, cy - 13, w, 26); g.strokeStyle = c; g.lineWidth = 1.5; g.strokeRect(x, cy - 13, w, 26); text(s, x + w / 2, cy + 6, 'center', c, '800 17px ui-monospace,Menlo,monospace'); };
		const kmh = Math.round(u.v * 3.6), fast = u.v > SOUND;
		box2(30, 78, kmh.toLocaleString(), fast ? AMBER : GREEN); box2(W - 108, 78, Math.round(alt).toLocaleString(), alt < 25 && u.air && u.v > 90 && blink ? RED : GREEN);
		text('km/h', 32, cy - 20, 'left', GREEN, '700 11px system-ui'); text('고도 m', W - 32, cy - 20, 'right', GREEN, '700 11px system-ui');
		for (let i = -4; i <= 4; i++) { const f = 1 - (u.v / 10 % 1), y = cy + (i - .5 + f) * 14, y2 = cy + (i - .5 + (1 - (alt / 10 % 1))) * 14; if (Math.abs(y - cy) > 14) line('#8dffb090', 1, 108, y, 113, y); if (Math.abs(y2 - cy) > 14) line('#8dffb090', 1, W - 113, y2, W - 108, y2); }
		text(`M ${(u.v / SOUND).toFixed(2)}`, 32, cy + 32, 'left', fast ? AMBER : GREEN); text(`G ${(1 + (u.load || 0) * 8).toFixed(1)}`, 32, cy + 50, 'left', u.load > .85 ? AMBER : GREEN);
		text(`${D.weapon === 'bomb' ? '폭탄' : D.kind === 'heli' ? '로켓' : '미사일'} ${count(u.ammo ?? D.shot[0])}`, W - 32, cy + 32, 'right', u.ammo < 1 ? RED : GREEN, '700 13px system-ui'); text(`플레어 ${count(u.flares ?? D.flares[0])}`, W - 32, cy + 50, 'right', u.flares < 1 ? RED : GREEN, '700 13px system-ui');
		// pitch ladder, seen from the cockpit
		if (ctx.S.view === 'first' && !sight && D.kind === 'plane') {
			camera.getWorldDirection(look); const p = Math.asin(clamp(look.y, -1, 1)), k = innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360) / (cv.clientHeight / H || 1);
			g.save(); g.beginPath(); g.rect(120, 50, W - 240, H - 80); g.clip(); g.translate(cx, cy); g.rotate(u.roll * .85);
			for (let d = -80; d <= 80; d += 10) { const y = (p - d * Math.PI / 180) * k; if (Math.abs(y) > 170) continue; const w = d ? 62 : 110; line(d ? '#8dffb0b0' : GREEN, d ? 1.2 : 2, -w, y, -26, y, 26, y, w, y); if (d) { text(String(d), -w - 6, y + 4, 'right', GREEN, '700 11px ui-monospace,monospace'); text(String(d), w + 6, y + 4, 'left', GREEN, '700 11px ui-monospace,monospace'); } }
			g.restore();
		}
		if (sight) drawSight(u, sight, cx, cy);
		else if (lockOf) { const on = lockT > LOCK_T; text(on ? '락온' : '조준 중', cx, cy + 62, 'center', on ? RED : AMBER, '800 14px system-ui'); }
		if (T.length) {
			const s = T.reduce((a, b) => a.p.distanceTo(u.pos) < b.p.distanceTo(u.pos) ? a : b), d = Math.round(s.p.distanceTo(u.pos)), a = wrapA(Math.atan2(s.p.x - u.pos.x, s.p.z - u.pos.z) - ctx.player().camYaw);
			if (blink) text('⚠ 미사일 접근', cx, cy + 96, 'center', RED, `800 ${ctx.isTouch ? 30 : 22}px system-ui`); text(`${d} m · ${u.flares < 1 ? '급선회로 피하세요' : ctx.isTouch ? '플레어 버튼!' : 'G 플레어!'}`, cx, cy + (ctx.isTouch ? 124 : 116), 'center', '#fff', `700 ${ctx.isTouch ? 20 : 13}px system-ui`);
			g.save(); g.translate(cx, cy); g.rotate(-a); g.fillStyle = RED; g.beginPath(); g.moveTo(0, -86); g.lineTo(-9, -70); g.lineTo(9, -70); g.fill(); g.restore(); // points to where it comes from
		} else if (ctx.painted() && blink) text('⚠ 조준당하고 있어요', cx, cy + 96, 'center', AMBER, `800 ${ctx.isTouch ? 24 : 16}px system-ui`);
		if ((radarT = (radarT + 1) % 2) === 0) drawRadar(u, T, blink);
	}
	function drawSight(u, s, cx, cy) {
		g.strokeStyle = GREEN; g.lineWidth = 1.5; for (const q of [34, 90]) { g.beginPath(); g.arc(cx, cy, q, 0, 7); g.stroke(); }
		line(GREEN, 1.5, cx - 150, cy, cx - 12, cy, cx + 12, cy, cx + 150, cy, cx, cy - 130, cx, cy - 12, cx, cy + 12, cx, cy + 130); g.fillStyle = RED; g.beginPath(); g.arc(cx, cy, 2.5, 0, 7); g.fill();
		text(`폭격 조준 · 떨어지는 시간 ${s.t.toFixed(1)}초`, cx, H - 14, 'center', GREEN, '700 13px system-ui'); if (u.carpet > 0) text(`융단폭격 ${u.carpet}`, cx, 40, 'center', AMBER, '800 16px system-ui');
	}
	// your own aircraft in the middle, flying up
	function drawRadar(u, T, blink) {
		r.clearRect(0, 0, R * 2, R * 2); r.save(); r.translate(R, R);
		r.fillStyle = '#03160cb8'; r.beginPath(); r.arc(0, 0, R - 1, 0, 7); r.fill(); r.strokeStyle = '#8dffb060'; r.lineWidth = 1; for (const q of [R - 1, R * .66, R * .33]) { r.beginPath(); r.arc(0, 0, q, 0, 7); r.stroke(); }
		r.beginPath(); r.moveTo(-R, 0); r.lineTo(R, 0); r.moveTo(0, -R); r.lineTo(0, R); r.stroke();
		for (let i = 0; i < 9; i++) { r.fillStyle = `rgba(141,255,176,${.16 - i * .017})`; r.beginPath(); r.moveTo(0, 0); r.arc(0, 0, R - 2, sweep - i * .07 - .07, sweep - i * .07); r.fill(); }
		const at = p => { const dx = p.x - u.pos.x, dz = p.z - u.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - u.a, k = Math.min(1, d / RANGE) * (R - 6); return [-Math.sin(a) * k, -Math.cos(a) * k, d]; };
		for (const t of blips) { const [x, y, d] = at(t.pos); if (d > RANGE) continue; r.fillStyle = t.pos === lockOf ? '#fff' : t.air ? RED : AMBER; r.beginPath(); if (t.air) { r.moveTo(x, y - 5); r.lineTo(x - 4, y + 4); r.lineTo(x + 4, y + 4); } else r.arc(x, y, 2.4, 0, 7); r.fill(); }
		if (blink) for (const s of T) { const [x, y] = at(s.p); r.fillStyle = '#ff2a1a'; r.fillRect(x - 3, y - 3, 6, 6); }
		r.fillStyle = GREEN; r.beginPath(); r.moveTo(0, -6); r.lineTo(-4, 5); r.lineTo(4, 5); r.fill(); r.restore();
	}
	function off() { cv.hidden = rc.hidden = true; reset(); }
	return { reset, track, update, draw, off };
}
