// The combo: brushing past cars, sliding and flying add up while one keeps going, and pay when it ends well. A crash takes all of it.
// passes() finds the cars that go by, also for the sound of them. Nothing here touches the driving.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const HOLD = 4.5, CAP = 10000, MOST = 10; // seconds until it is paid out, the most one combo pays, the highest multiplier

export function createCombo(ctx) {
	const el = document.createElement('div'); el.id = 'combo'; el.hidden = true; el.innerHTML = '<b></b><span></span><i><u></u></i>'; ctx.host.append(el); const [big, what, bar] = [el.children[0], el.children[1], el.querySelector('u')];
	const q = { pts: 0, n: 0, left: 0, hide: 0, drift: 0 }, side = new WeakMap(); let shown = '';
	const mult = () => Math.min(MOST, 1 + Math.floor(q.n / 2) * .5 + (q.n > 0 ? .5 : 0)), worth = () => Math.min(CAP, Math.round(q.pts * mult()));
	const put = (cls, a, b) => { const s = cls + a + b; if (s === shown) return; shown = s; el.className = cls; big.textContent = a; what.textContent = b; };
	function add(pts, text, step = 1) {
		q.pts += pts; q.n += step; q.left = HOLD; q.hide = 0; q.text = text; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
		const c = ctx.car(); if (c && c.nos != null) c.nos = Math.min(1, c.nos + (step ? .1 : 0)); if (step) ctx.tick(q.n);
	}
	function bank() { const w = worth(), n = q.n; if (w >= 100) { ctx.pay(w, n); if (n > (ctx.S.comboBest || 0)) ctx.S.comboBest = n; put('paid', `+${ctx.fmt(w)}`, `콤보 ${n}번 성공`); q.hide = 1.8; } else q.hide = .01; q.pts = q.n = q.left = 0; }
	const api = {
		get on() { return q.n > 0; }, get state() { return { ...q, mult: mult(), worth: worth() }; },
		jump(l) { const s = l.t, m = Math.round(l.m); if (s < .6) return; add(Math.round(60 * s * s + m * 3), `점프 ${s.toFixed(1)}초 · ${m}m`, s > 1.5 ? 2 : 1); ctx.jumped?.(s, m); },
		drift(pts) { add(pts * .9, `드리프트 ${Math.round(pts)}점`); },
		extra(pts, text) { add(pts, text); },
		lose() { if (!q.n) return; const w = worth(); q.pts = q.n = q.left = 0; put('lost', '콤보 끝!', w >= 100 ? `${ctx.fmt(w)} 날아감` : '부딪혔어요'); q.hide = 1.6; el.hidden = false; ctx.lost(); },
		// cars going by: they were in front, now they are behind
		passes(me, cars) {
			const v = me.vel.length(); if (v < 9 || me.aloft && me.lift.top - me.pos.y > 3) return; const S = Math.sin(me.a), C = Math.cos(me.a);
			for (const o of cars) {
				if (o === me || o.fly) continue; const dx = o.pos.x - me.pos.x, dz = o.pos.z - me.pos.z; if (dx * dx + dz * dz > 400 || Math.abs(o.pos.y - me.pos.y) > 2.5) { side.delete(o); continue; }
				const f = dx * S + dz * C, r = dz * S - dx * C, was = side.get(o); side.set(o, f); if (was === undefined || was <= 0 || f > 0) continue; // r: right of the car
				const t = o.a - me.a, half = Math.abs(Math.cos(t)) * o.V.W / 2 + Math.abs(Math.sin(t)) * o.V.L / 2, gap = Math.abs(r) - me.V.W / 2 - half, rel = Math.hypot(me.vel.x - (o.vel?.x || 0), me.vel.y - (o.vel?.y || 0)); if (rel < 7) continue;
				if (gap < 5) ctx.whoosh(Math.sign(r), clamp(rel / 60, .1, 1) * clamp(1.2 - gap / 5, .15, 1));
				if (gap > 1.15 || gap < -.35 || v < 14 || me.ap || me.taxi || o.parked && v < 22 || ctx.time() - (o.brushed || -9) < 3) continue; o.brushed = ctx.time(); // just past it
				const on = Math.cos(t) < -.3 && o.vf > 4; add(Math.round((30 + rel * 1.6) * (gap < .5 ? 1.7 : 1) * (on ? 1.5 : 1)), (on ? '역주행 ' : '') + (gap < .5 ? '종이 한 장 차이!' : '아슬아슬!'));
			}
		},
		update(dt, me) {
			if (q.hide > 0) { if ((q.hide -= dt) <= 0) { el.hidden = true; shown = ''; } return; } if (!q.n) return;
			if (!me) { bank(); return; } if (!me.aloft && !me.drift) q.left -= dt; if (q.left <= 0) { bank(); return; } // it waits while one slides or flies
			put(q.n > 11 ? 'hot max' : q.n > 5 ? 'hot' : '', `x${mult().toFixed(1).replace('.0', '')}  ${ctx.fmt(worth())}`, q.text); bar.style.width = clamp(q.left / HOLD, 0, 1) * 100 + '%';
		},
	};
	return api;
}
