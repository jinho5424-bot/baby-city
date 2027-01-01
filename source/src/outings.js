// Getting on the rides (world.rides, from sights.js): pay at the gate, wait for the ride to come round, sit along, get off with F or at the end.
import { did } from './daily.js';
import * as THREE from 'three';
import { world, groundY, floorY } from './world.js';

const now = () => performance.timeOrigin / 1000 % 86400 + performance.now() / 1000; // the clock the rides run on

export function createOutings({ S, game, player, pressed, toast, fmt, save, snap, tone }) {
	function off(end) {
		const s = game.seat; if (!s) return; game.seat = null; const p = player(), r = s.r, [x, z] = end && r.end ? r.end : [r.x, r.z];
		p.pos.set(x, groundY(x, z), z); p.pos.y = floorY(x, z, (r.floor ?? p.pos.y) + 1); p.vel.set(0, 0, 0); p.onGround = true; snap();
	}
	// moves the player with the seat; true while on a ride
	function update(dt) {
		const s = game.seat, p = player(); if (!s) return false; if (p.dead) { game.seat = null; return false; }
		const T = now(), r = s.r; s.t += dt;
		if (!s.on) { const w = r.wait?.(T) || 0; if (w > .05) { s.left = w; p.vel.set(0, 0, 0); p.k = p.run = 0; p.pose(); return true; } s.on = true; s.t = 0; s.st = r.start?.(T); if (r.secs > 20 && !r.concert && !r.train && !r.boat) toast(`${r.name} 출발!`); tone(740, .15, 'sine', .06); snap(); }
		const [x, y, z, yaw] = r.seat(s.st, T, s.t, dt); p.pos.set(x, y - .45, z); if (s.yaw !== undefined) p.camYaw += Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)); s.yaw = p.yaw = yaw; if (!s.set) { s.set = true; p.camYaw = yaw + (r.face ? Math.PI : 0); if (r.air) p.camPitch = -.16; } // face: with one's back to a wall, so seen from the front
		p.vel.set(0, 0, 0); p.k = p.run = p.aim = p.punch = 0; p.onGround = true; if (r.pose) r.pose(p); else p.pose({ sit: true }); s.left = r.secs - s.t; if (s.t >= r.secs) { off(true); toast(`${r.name}, 재미있었나요?`); }
		return true;
	}
	function prompt() {
		const s = game.seat, p = player().pos;
		if (s) { if (pressed.has('f')) { if (!s.r.exit?.(s)) off(false); return ''; } if (s.on && s.r.hint) return s.r.hint(s); return s.on ? `${s.r.name} · ${Math.ceil(s.left)}초 · <kbd>F</kbd> 내리기` : `${s.r.name} · ${Math.ceil(s.left)}초 뒤에 타요 · <kbd>F</kbd> 그만두기`; }
		for (const r of world.rides) if (!r.razed && Math.hypot(r.x - p.x, r.z - p.z) < 2.6 && Math.abs(p.y - groundY(p.x, p.z)) < 2) {
			if (pressed.has('f')) { if (game.wanted) toast('수배 중에는 탈 수 없어요'); else if (S.cash < r.price) toast(`표가 ${fmt(r.price)}예요`); else { S.cash -= r.price; did('ride'); save(); game.seat = { r, t: 0, on: false }; pressed.delete('f'); } return ''; }
			return `<kbd>F</kbd> ${r.name} 타기 ${fmt(r.price)}`;
		}
		return '';
	}
	return { update, prompt, off };
}
