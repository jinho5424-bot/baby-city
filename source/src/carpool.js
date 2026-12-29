// Riding along: the player who brought the vehicle drives, other online players take the free seats.
// The driver's game hands out the seats. A passenger sends rd: [driver id, seat] with his state, so everybody can draw him in the right place.
// A cab is any vehicle with { obj, V, pos, a, vf, roll }: the player's own Car, or the one online.js draws for another player.
import * as THREE from 'three';
import { carTop } from './shapes.js';
import * as MD from './models.js';
import * as DOORS from './cardoors.js';

// seats per vehicle, the driver's included. rows: how far each row of seats is behind the driver, how many fit and how much lower they sit; bed: people in the back of a truck
const ROWS = {
	bicycle: { pillion: 1 }, kick: { pillion: 1 }, bike: { pillion: 1 }, scooter: { pillion: 1 }, cruiser: { pillion: 1 }, superbike: { pillion: 1 },
	sport: { rows: [] }, goldGT: { rows: [] }, hyper: { rows: [] }, hyperEV: { rows: [] }, hyperTrack: { rows: [] },
	hatch: { rows: [[.82, 2]] }, rally: { rows: [[.82, 2]] }, police: { rows: [[.88, 2]] }, patrol: { rows: [[.88, 2]] },
	sedan: { rows: [[.78, 3, .14]] }, taxi: { rows: [[.78, 3, .14]] }, luxury: { rows: [[.9, 3]] }, suv: { rows: [[.88, 3]] }, hyeonmu: { rows: [[1.02, 2]] }, bulgasari: { rows: [[.86, 2], [1.70, 2]] },
	minivan: { rows: [[.95, 3], [1.75, 3]] }, outdoor: { rows: [[.86, 3]] }, citySuv: { rows: [[.84, 3]] }, coupeSuv: { rows: [[.9, 3]] }, bigSuv: { rows: [[.92, 3], [1.75, 2]] }, gwagon: { rows: [[.88, 3]] }, retro: { rows: [[.74, 2, .1]] }, legend: { rows: [[.74, 2, .1]] }, roadster: { rows: [] }, zcoupe: { rows: [] },
	van: { rows: [[1, 3], [1.9, 3]] }, pickup: { rows: [], bed: 4 }, offroad: { rows: [[.95, 2]], bed: 2 },
};
const rowsOf = type => { const V = MD.VEHICLES[type]; return V?.dev ? null : ROWS[type] || ROWS[V?.model] || (V ? V.bike ? { pillion: 1 } : { rows: [] } : null); }; // a new kind of car has two seats until it is listed; the developer's car takes nobody along
export const LOW = .15; // metres: the roof of the hypercars is that much too low for a grown-up on the normal seat
export const seatCount = type => { const R = rowsOf(type); return !R ? 1 : R.pillion ? 2 : 2 + R.rows.reduce((n, r) => n + r[1], 0) + (R.bed || 0); };
// -> [{ at: [x, y, z] of the hips in the body's space, name, open: no roof over it }], the driver first
export function seatsOf(type, cab) {
	const R = rowsOf(type), [x, y, z] = cab.obj.userData.seat, out = [{ at: [x, y, z], name: '운전석' }]; if (!R) return out;
	if (R.pillion) { out.push({ at: type === 'bicycle' ? [0, y - .12, z - .42] : [0, y - .11, z - .36], name: '뒷자리', open: true, pillion: true }); return out; }
	out.push({ at: [-x, y - (!cab.V.real && cab.V.model === 'hyper' ? LOW : 0), z], name: '조수석' });
	for (const [back, n, low = 0] of R.rows) for (const k of n === 3 ? [-1, 1, 0] : [-1, 1]) out.push({ at: [k * (n === 3 ? .44 : Math.abs(x)), y + .02 - low, z - back], name: '뒷좌석' });
	if (R.bed) {
		const u = cab.obj.userData, L = cab.V.L, W = cab.V.W; let floor = u.bedY;
		if (!floor) { floor = carTop({ V: cab.V, obj: cab.obj, a: 0, pos: { x: 0, z: 0 } }, 0, -L * .32); if (!(floor > .4 && floor < 1.3)) floor = .8; else if (u.real) u.bedY = floor; }
		for (let i = 0; i < R.bed; i++) out.push({ at: [(i % 2 ? 1 : -1) * W * .2, floor + .16, -L * (R.bed > 2 && i < 2 ? .14 : .34)], name: '짐칸', open: true });
	}
	return out;
}

// ctx: { online(), player(), game, S, MO, AS, boarding, pressed, toast, tone, put(cab, side) = stand beside it, knock, hurt, snap, V3 }
export function createCarpool(ctx) {
	const { game, pressed, toast, MO, AS } = ctx, now = () => performance.now(), v = new THREE.Vector3();
	let ride = null, ask = null; // ride: { host, seat, cab, key, last }; ask: { host, t }
	const grants = new Map(); // passenger -> { seat, t }, for the moment between the answer and his next state
	const remote = id => ctx.online().remotes().find(r => r.id === id);
	const aboard = id => ctx.online().remotes().filter(r => r.s?.rd?.[0] === id);
	const cabOf = id => id === ctx.online().id ? ctx.player()?.car || null : remote(id)?.car || null;
	const typeOf = (id, cab) => id === ctx.online().id ? cab.type : remote(id)?.s?.c?.t;
	const busy = () => game.inside || game.ride || game.drone || game.seat || game.hiding || game.fishing || game.farming || game.fight || game.fair;

	// ---- the driver's side
	function taken() {
		const s = new Set([0]); for (const r of aboard(ctx.online().id)) { s.add(r.s.rd[1]); grants.delete(r.id); }
		for (const [id, g] of grants) if (now() - g.t > 13000) grants.delete(id); else s.add(g.seat);
		return s;
	}
	function asked(m) {
		const o = ctx.online(), c = ctx.player().car, no = why => o.emit({ t: 'cpno', to: m.i, why });
		if (!c || c.wrecked || c.taxi) return no('gone');
		if (Math.abs(c.vf) > 4) return no('fast');
		const s = taken(), all = seatsOf(c.type, c), free = all.findIndex((q, i) => !s.has(i) && !(c.gigPax && i === 2));
		if (free < 0) return no('full');
		grants.set(m.i, { seat: free, t: now() }); o.emit({ t: 'cpok', to: m.i, s: free });
		toast(`🚗 ${m.n}님이 ${all[free].name}에 탑니다 (${s.size + 1}/${all.length}명)`);
	}
	// the driver was thrown out: 'boom' = the car blew up, 'fall' = the bike went over
	function spill(how) { if (ctx.online().on && (aboard(ctx.online().id).length || grants.size)) ctx.online().emit({ t: 'cpev', k: how }); }

	// ---- the passenger's side
	function board(host, seat, on = false) {
		const r = remote(host), p = ctx.player(), q = r?.car && seatsOf(r.s?.c?.t, r.car)[seat], no = () => ctx.online().emit({ t: 'cpx', to: host }); if (!q || p.dead || p.car || busy() || r.pos.distanceTo(p.pos) > 14) return no();
		if (!q.open && !on && !ctx.boarding.busy) { // first to the door of that seat
			const cab = r.car, key = r.carKey, u = cab.obj.userData, still = () => remote(host)?.car === cab && remote(host).carKey === key;
			if (ctx.boarding.enter(cab, { seat: q.at, near: () => ctx.online().emit({ t: 'cpdr', h: host, s: seat }), off: () => { no(); toast('같이 타기를 그만뒀어요'); }, done: () => still() ? board(host, seat, true) : no() })) return;
		}
		ctx.boarding.cancel(); ride = { host, seat, cab: r.car, key: r.carKey, last: r.pos.clone() };
		p.pos.copy(r.pos); p.vel.set(0, 0, 0); p.camPitch = -.12; ctx.snap(true); ctx.tone(220);
		toast(`🚗 ${r.name}님의 ${r.car.V.name} · ${seatsOf(r.s.c.t, r.car)[seat].name}에 탔습니다`);
	}
	// gets out on the seat's own side. speed: m/s the vehicle was doing
	function leave() {
		if (!ride) return; const { cab, seat, host } = ride, at = seatsOf(typeOf(host, cab) || cab.obj.userData.type, cab)[seat]?.at || [-1, 0, 0], p = ctx.player();
		ride = null; p.model.visible = true; p.model.rotation.set(0, cab.a, 0); p.yaw = p.camYaw = cab.a; ctx.put(cab, at[0] > .05 ? 1 : -1, at[2]); ctx.snap(false);
	}
	function jump() {
		const { cab, host, seat } = ride, sp = cab.vf || 0, a = cab.a; if (Math.abs(sp) < 6) { ctx.online().emit({ t: 'cpdr', h: host, s: seat }); flap(host, seat); } leave(); if (Math.abs(sp) < 6) return;
		const p = ctx.player(); p.vel.set(Math.sin(a) * sp * .6, 2, Math.cos(a) * sp * .6); p.onGround = false;
		MO.bodyHit(p, null, new THREE.Vector3(Math.sin(a) * sp, 0, Math.cos(a) * sp), Math.min(12, Math.abs(sp) * .6)); ctx.knock(2.4); ctx.hurt(Math.min(60, (Math.abs(sp) - 6) * 2));
	}
	// a door opens and shuts by itself for whoever gets in or out there
	function flap(host, seat) { const cab = cabOf(host), q = cab && seatsOf(typeOf(host, cab), cab)[seat]; if (q && !q.open && !cab.V.bike) DOORS.swing(cab.obj.userData, DOORS.doorOf(cab.obj.userData, q.at)); }
	// is the seat still there?
	function check() {
		if (!ride) return false; const p = ctx.player(), r = remote(ride.host);
		if (p.dead || p.car || game.inside || game.ride || p.pos.distanceTo(ride.last) > 6) { ride = null; p.model.visible = true; return false; } // taken somewhere else: hospital, phone, admin
		if (!r?.car || r.carKey !== ride.key || r.s?.d || r.pos.distanceTo(ride.last) > 60) { leave(); toast('운전하던 사람이 내려서 같이 내렸습니다'); return false; }
		ride.cab = r.car; return true;
	}
	// a body in a seat
	function sit(h, cab, type, i) {
		const Q = seatsOf(type, cab), q = Q[i], u = cab.obj.userData; if (!q) return false;
		if (type === 'kick') { ctx.boarding.ride(cab, h, 1); return true; }
		const b = u.body || cab.obj; b.updateWorldMatrix(true, false); h.quaternion.setFromRotationMatrix(b.matrixWorld);
		if (!MO.ready()) { h.position.set(q.at[0], q.at[1] - .53, q.at[2]).applyMatrix4(b.matrixWorld); MD.poseHuman(h, { t: 0, k: 0, run: 0, aim: 0, sit: true }); return true; }
		const s = q.pillion && type !== 'bicycle' ? [q.at[0], q.at[1] - .06, q.at[2]] : q.at; h.position.set(...s).applyMatrix4(b.matrixWorld);
		if (!q.pillion) { AS.seated(h, { lap: true }); return true; }
		const D = Q[0].at, y = D[1] - (type === 'bicycle' ? 0 : .17) + .12 - s[1], z = D[2] + .1 - s[2]; // hands round the driver's waist
		AS.seated(h, { bike: true, grips: [[.15, y, z], [-.15, y, z]], foot: type === 'bicycle' ? [.2, .3 - s[1], .02] : [.2, .42 - s[1], .1] });
		return true;
	}
	return {
		// the vehicle one rides along in; null otherwise
		get cab() { return ride?.cab || null; }, get seat() { return ride?.seat || 0; }, get host() { return ride && remote(ride.host); },
		get open() { return !!ride && !!seatsOf(typeOf(ride.host, ride.cab), ride.cab)[ride.seat]?.open; },
		cabOf, sit, spill, leave, check, typeOf,
		state: () => ride ? [ride.host, ride.seat] : undefined,
		// sits in the same vehicle as this player
		mate(r) { const me = ctx.online().id, mine = ride ? ride.host : me, his = r.s?.rd?.[0]; return ride ? r.id === mine || his === mine : his === me; },
		// in the open: on the back of a bike or in the bed of a truck
		exposed(r) { const [id, i] = r.s.rd, cab = cabOf(id); return !!cab && !!seatsOf(typeOf(id, cab), cab)[i]?.open; },
		carrying: () => aboard(ctx.online().id).length > 0,
		// eyes of the passenger, in the body's space
		eye() { const u = ride.cab.obj.userData, q = seatsOf(typeOf(ride.host, ride.cab), ride.cab)[ride.seat]; return q ? u.eye.map((e, k) => e - u.seat[k] + q.at[k] + (k === 1 && q.pillion ? .22 : 0)) : u.eye; },
		// passengers in this player's own car
		seatMine() { if (!ctx.online().on) return; const c = ctx.player().car; for (const r of aboard(ctx.online().id)) if (r.model.visible) { r.pos.copy(c.pos); sit(r.model, c, c.type, r.s.rd[1]); } },
		// after the other players have moved: stay in the seat
		follow() {
			if (!check()) return false; const p = ctx.player(), r = remote(ride.host); p.pos.copy(r.pos); ride.last.copy(r.pos); p.vel.set(0, 0, 0); p.yaw = ride.cab.a; p.k = p.run = p.aim = p.punch = p.fall = 0; p.onGround = true; p.swim = false;
			for (const t in p.guns) p.guns[t].visible = false; p.model.visible = ctx.S.view !== 'first'; p.model.userData.head.visible = true;
			if (p.model.visible) { AS.wantAvatarIdx(p.model, ctx.S.avatar ?? 0); sit(p.model, ride.cab, typeOf(ride.host, ride.cab), ride.seat); }
			return true;
		},
		// F next to somebody's car, or F to get out
		prompt() {
			if (ride) { if (pressed.has('f')) { pressed.delete('f'); jump(); return ''; } const r = remote(ride.host); return `<kbd>F</kbd> ${Math.abs(ride.cab.vf || 0) < 6 ? '내리기' : '뛰어내리기 (다쳐요)'} · 운전 ${esc(r?.name || '')}`; }
			const o = ctx.online(), p = ctx.player(); if (!o.on || busy()) return '';
			if (ask && now() - ask.t > 3000) { ask = null; toast('대답이 없어요 · 다시 해 보세요'); }
			let best = null, bd = 3.2; for (const r of o.remotes()) if (r.car && !r.s?.d && Math.abs(r.pos.y - p.pos.y) < 2) { const d = Math.hypot(r.pos.x - p.pos.x, r.pos.z - p.pos.z) - r.car.V.W / 2; if (d < bd) { bd = d; best = r; } }
			if (!best) return ''; const n = seatCount(best.s.c.t), in_ = aboard(best.id).length + 1, who = `${esc(best.name)}님의 ${best.car.V.name} (${in_}/${n}명)`;
			if (n < 2) return ''; if (in_ >= n) return `${who} · 자리가 없어요`; if (Math.abs(best.s.c.vf || 0) > 4) return `${who} · 멈추면 탈 수 있어요`;
			if (pressed.has('f') && ctx.boarding.busy) { pressed.delete('f'); ctx.boarding.cancel(); return ''; }
			if (pressed.has('f') && !ask) { pressed.delete('f'); ask = { host: best.id, t: now() }; o.emit({ t: 'cpin', to: best.id }); }
			return ask || ctx.boarding.busy ? `${who} · 타는 중…` : `<kbd>F</kbd> 같이 타기 · ${who}`;
		},
		onEvent(m) {
			const mine = m.to === ctx.online().id;
			if (m.t === 'cpin') { if (mine) asked(m); return true; }
			if (m.t === 'cpok' || m.t === 'cpno') {
				if (!mine || ask?.host !== m.i) return true; ask = null;
				if (m.t === 'cpok') board(m.i, m.s | 0); else toast({ fast: '차가 멈추면 탈 수 있어요', full: '자리가 없어요' }[m.why] || '지금은 탈 수 없어요');
				return true;
			}
			if (m.t === 'cpx') { if (mine) grants.delete(m.i); return true; }
			if (m.t === 'cpdr') { flap(m.h, m.s | 0); return true; }
			if (m.t !== 'cpev') return false;
			if (ride?.host === m.i) {
				const p = ctx.player(), a = ride.cab.a, sp = ride.cab.vf || 0, boom = m.k === 'boom'; leave();
				p.vel.set(boom ? (Math.random() - .5) * 6 : Math.sin(a) * sp * .5, boom ? 6 : 2, boom ? (Math.random() - .5) * 6 : Math.cos(a) * sp * .5); p.onGround = false;
				MO.bodyHit(p, null, v.set(Math.sin(a), .3, Math.cos(a)).clone(), boom ? 12 : 6); ctx.knock(2.4); ctx.hurt(boom ? 55 : 9);
			}
			return true;
		},
		// offline: out of the car
		drop() { ask = null; grants.clear(); if (ride) leave(); },
	};
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
