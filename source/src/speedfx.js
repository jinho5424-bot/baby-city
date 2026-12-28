// What speed feels like: a wider and lower picture, a little trembling, edges that smear along the way one goes, wind, the rush of a car
// going by, the kick of nitro. Also the short slow motion (cine) and the film colours of the hour and the weather.
// Settings: S.speedFx 'on' | 'soft' | 'off' (for people who get dizzy: off means the picture stays exactly still), S.film 'on' | 'off'.
import * as THREE from 'three';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (k, dt) => 1 - Math.exp(-k * dt), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// the shader part, used by finalGrade() in post.js and by the grade of ultra. Needs tDiffuse, time and h() before it.
export const RUSH_UNIFORMS = () => ({ rush: { value: new THREE.Vector4(0, 0, .5, .5) }, pan: { value: new THREE.Vector2() }, shade: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() }, film: { value: new THREE.Vector2(0, 1) } });
export const RUSH = n => /* glsl */`
	uniform vec4 rush; uniform vec2 pan, film; uniform vec3 shade, glow;
	vec3 rushed(vec3 c, vec2 uv) { // rush: strength, streaks, the point one drives towards. Its surroundings and the car in the middle stay sharp
		if (rush.x + rush.y + abs(pan.x) + abs(pan.y) < .002) return c;
		vec2 d = uv - rush.zw; float r = length(d * vec2(1.5, 1.)), e = smoothstep(.16, .8, r) * smoothstep(.12, .42, length(uv - vec2(.5, .42)));
		vec2 v = d * rush.x * .15 * e + pan * smoothstep(.14, .42, length(uv - vec2(.5, .42))); float l = length(v);
		if (l > .0008) {
			float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(time * 7.) * 61., vec2(.06711056, .00583715)))); vec3 s = vec3(0.);
			for (int i = 0; i < ${n}; i++) s += min(texture2D(tDiffuse, uv - v * (float(i) + j) / ${n}.).rgb, vec3(12.));
			c = mix(c, sRGBTransferOETF(vec4(ACESFilmicToneMapping(s / ${n}.), 1.)).rgb, smoothstep(.0008, .004, l));
		}
		if (rush.y > .01) { // streaks of air along the edge
			float a = atan(d.y, d.x) * 34., k = h(vec2(floor(a), floor(time * 16.))), w = 1. - abs(fract(a) - .5) * 2.;
			c += vec3(.75, .88, 1.) * step(.86, k) * w * w * smoothstep(.45, 1.1, r) * rush.y * .16;
		}
		return c;
	}
	vec3 filmed(vec3 c) { // a soft curve, coloured shadows and lights, more or less colour
		c = clamp(c, 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(c, c * c * (3. - 2. * c), film.x);
		c += mix(shade, glow, smoothstep(.08, .8, l)) * (1. - abs(2. * l - 1.) * .5); l = dot(c, vec3(.2126, .7152, .0722)); return mix(vec3(l), c, film.y);
	}`;

const LOOK = { // shadows, lights, curve, colour
	day: [[-.006, .001, .012], [.012, .005, -.012], .16, 1.08], gold: [[-.004, -.006, .026], [.062, .018, -.04], .2, 1.16],
	night: [[-.014, .001, .034], [.026, -.002, .012], .2, 1.2], grey: [[-.01, .004, .016], [-.008, .001, .01], .1, .86],
};
export function createSpeedFx(ctx) {
	const { S, camera } = ctx, v3 = new THREE.Vector3(), dir = new THREE.Vector3(), jolt = new THREE.Vector3();
	const soft0 = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'soft' : 'on';
	const amount = () => ({ on: 1, soft: .4, off: 0 })[S.speedFx || soft0] ?? 1;
	let k = 0, kick = 0, thump = 0, air = 0, clock = 0, yaw0 = 0, panX = 0, wind = null, burn = null;
	const shot = { t: 0, len: 0, low: 1, kind: '', next: 0, side: 1 }, bars = document.createElement('div'); bars.id = 'cineBars'; bars.innerHTML = '<i></i><i></i>'; ctx.host.prepend(bars);
	const env = () => shot.t > 0 ? smooth((shot.len - shot.t) / .12) * smooth(shot.t / .35) : 0;

	// ------------------------------------------------------------ sound
	const vol = () => S.volSfx ?? 1;
	function hiss(type, f) { const c = ctx.audio.ctx; if (!c || !ctx.audio.noise) return null; const src = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); src.buffer = ctx.audio.noise; src.loop = true; b.type = type; b.frequency.value = f; b.Q.value = .5; g.gain.value = 0; src.connect(b); b.connect(g); g.connect(ctx.audio.master); src.start(); return { src, b, g }; }
	const set = (L, v, f, c) => { L.g.gain.setTargetAtTime(v, c.currentTime, .08); L.b.frequency.setTargetAtTime(f, c.currentTime, .1); };
	function sounds(speed, nos, closed) {
		const c = ctx.audio.ctx; if (!c || c.state !== 'running') return; const w = speed > 14 ? Math.min(1, (speed - 14) / 60) : 0;
		if (w > 0 && !wind) wind = hiss('bandpass', 500); if (nos && !burn) burn = hiss('lowpass', 700);
		if (wind) set(wind, w ** 1.4 * .3 * (closed ? .55 : 1) * (1 + air * .5) * vol(), 380 + w * (closed ? 700 : 1500), c); if (burn) set(burn, nos ? .34 * vol() : 0, nos ? 520 + k * 700 : 200, c);
	}
	// a car, a post, a wall goes by. side: -1 left to 1 right, power 0 to 1
	function whoosh(side, power) {
		const c = ctx.audio.ctx; if (!c || !ctx.audio.noise || vol() <= 0) return; const t = c.currentTime, len = .34 - power * .1, src = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner?.(); src.buffer = ctx.audio.noise;
		b.type = 'bandpass'; b.Q.value = .9; b.frequency.setValueAtTime(900 + power * 1500, t); b.frequency.exponentialRampToValueAtTime(260, t + len); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime((.12 + power * .4) * vol(), t + len * .3); g.gain.exponentialRampToValueAtTime(.001, t + len);
		src.connect(b); b.connect(g); if (p) { p.pan.setValueAtTime(side * .4, t); p.pan.linearRampToValueAtTime(side * .95, t + len); g.connect(p); p.connect(ctx.audio.master); } else g.connect(ctx.audio.master); src.start(t, Math.random()); src.stop(t + len + .05);
	}

	const api = {
		get k() { return k * amount(); }, get kick() { return kick * amount(); }, get off() { return amount() === 0; }, whoosh, jolt, shot,
		ignite() { kick = Math.max(kick, .6); ctx.ignite?.(); }, thump(v) { thump = Math.max(thump, v); }, leap(t) { if (t > .5) air = Math.min(1, t / 2); },
		// once a frame, before the camera. car: what one sits in (or null), dt: time of the game
		update(dt, car, inside) {
			clock += dt; const v = car && !inside ? car.vel ? car.vel.length() : Math.abs(car.vf || 0) : 0, nos = !!car?.nosOn;
			k += (smooth((v - 10) / 62) - k) * ease(3, dt); kick += ((nos ? 1 : 0) - kick) * ease(nos ? 9 : 2.6, dt); thump *= Math.exp(-7 * dt); if (!car?.aloft) air *= Math.exp(-4 * dt); if (!car) k = kick = 0;
			sounds(v, nos, !!car && !car.V.bike && !car.V.light);
			const a = amount(), q = (k * k * .035 + kick * .04) * a; // a slow trembling made of a few waves, not noise: that would only blur
			jolt.set(Math.sin(clock * 31) * .6 + Math.sin(clock * 47.3) * .4, Math.sin(clock * 37.1 + 1) * .6 + Math.sin(clock * 53) * .4 - thump * 4, 0).multiplyScalar(q + thump * .05 * a);
		},
		fov: () => { const a = amount(); return 1 + a * (.24 * k + .1 * kick) - .14 * env() * (a ? 1 : 0); },
		// how far the camera may fall behind at this speed, in metres; null: as ever
		lag: v => { const a = amount(); return a ? Math.min(v / 9, 1.1 + 1.5 * k + 1.3 * kick) : null; },
		low: () => amount() * (.35 * k + .15 * kick), turn: () => env() * shot.side * (shot.kind === 'jump' ? .6 : .25),
		roll: car => amount() * k * clamp((car.latA || 0) * .0022, -.035, .035),

		// ------------------------------------------------------------ slow motion for one moment. Online the town cannot wait: only the picture changes
		cine(kind, t = 1) {
			if (!amount() || shot.t > 0 || clock < shot.next) return false; const [len, low, rest] = { jump: [Math.min(2.4, 1 + t * .4), .4, 9], crash: [1, .3, 14], last: [1.5, .28, 14] }[kind];
			shot.t = shot.len = len; shot.low = low; shot.kind = kind; shot.next = clock + rest; shot.side = Math.random() < .5 ? -1 : 1; return true;
		},
		time(dt, online) { if (shot.t <= 0) return 1; shot.t = Math.max(0, shot.t - dt); return online ? 1 : lerp(1, shot.low, env()); }, // dt: real time
		stop() { shot.t = 0; },

		// ------------------------------------------------------------ the picture. u: uniforms of the grade
		draw(u, dt, car, ultra, st) {
			const e = env(); bars.style.setProperty('--h', e > .01 ? (e * 8).toFixed(1) + '%' : '0'); if (!u.rush) return;
			const a = amount() * (car ? 1 : 0), R = u.rush.value; let s = 0; const yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0)); yaw0 = yaw;
			if (a && car.vel) {
				dir.set(car.vel.x, car.lift?.vy && car.aloft ? car.lift.vy : 0, car.vel.y); const v = dir.length();
				if (v > 8) { camera.getWorldDirection(v3); dir.divideScalar(v); const f = v3.dot(dir); if (f < 0) dir.negate(); s = Math.abs(f) * (k * .85 + kick * .75 * Math.min(1, v / 28)); v3.copy(camera.position).addScaledVector(dir, 100).project(camera); const x = clamp(v3.x * .5 + .5, -.2, 1.2), y = clamp(v3.y * .5 + .5, -.2, 1.2), g = ease(10, dt || .016); R.z += (x - R.z) * g; R.w += (y - R.w) * g; }
			}
			R.x = (s * (ultra ? .45 : 1) + e * .25) * (a || (e ? 1 : 0)); R.y = car?.vel?.length() > 14 ? a * Math.max(0, kick - .15) * 1.1 : 0;
			const want = a && !ultra && dt > 0 && Math.abs(turn) < .3 ? clamp(turn / dt * .009 / (camera.fov * camera.aspect * Math.PI / 180), -.02, .02) * Math.min(1, k * 2) * a : 0; panX += (want - panX) * .5; u.pan.value.set(panX, 0);
			// colours
			const n = clamp(st.night, 0, 1), gold = clamp(1 - Math.abs(st.el - .07) / .2, 0, 1) * (1 - n * .8), g = clamp(st.grey, 0, 1), on = (S.film || 'on') === 'on', w = [(1 - n) * (1 - gold), gold, n * (1 - gold)].map(q => q * (1 - g * .75)), all = w[0] + w[1] + w[2] + g * .75;
			const mix = i => (LOOK.day[i] * w[0] + LOOK.gold[i] * w[1] + LOOK.night[i] * w[2] + LOOK.grey[i] * g * .75) / all, mix3 = (i, o) => o.set(...[0, 1, 2].map(j => (LOOK.day[i][j] * w[0] + LOOK.gold[i][j] * w[1] + LOOK.night[i][j] * w[2] + LOOK.grey[i][j] * g * .75) / all));
			if (on) { mix3(0, u.shade.value); mix3(1, u.glow.value); u.film.value.set(mix(2) + e * .15, mix(3)); }
			else if (ultra) { u.shade.value.set(-.006, .001, .012); u.glow.value.set(.012, .004, -.012); u.film.value.set(.22, 1.1); } else { u.shade.value.set(0, 0, 0); u.glow.value.set(0, 0, 0); u.film.value.set(0, 1); }
			if (st.bloom) { const b = st.bloom.userData0 ||= { s: st.bloom.strength, r: st.bloom.radius, t: st.bloom.threshold }, q = on ? n : 0; st.bloom.strength = b.s * (1 + q * .9); st.bloom.radius = b.r + q * .15; st.bloom.threshold = b.t - q * .18; } // neon spreads at night
		},
	};
	return api;
}
