// The weather: what it is now, what comes next, and everything that falls or flies through the air (rain, snow, leaves).
// What a disaster does to the city (flood, tornado, earthquake) is in disasters.js, lying snow is drawn by snowcover.js.
// It is the real weather of Seoul (seoul.js), so everybody has the same sky without sending anything. Without internet it is drawn by lot;
// weather an admin sets by hand reaches everybody and wins until it is over (shared.js).
import * as THREE from 'three';
import { setSnow } from './snowcover.js';
import { season } from './xmaskit.js';
import { LOOK } from './seasons.js';

const rand = Math.random, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
// sun, fog, grey: light and haze. cover, dark: clouds on ultra. rain: 0 none, 1, 2 pouring. snow: 0..1. wind: 1 = 30 m/s.
// flood: metres the water ends above the pavement. dur: seconds; only disasters have one, and an alert
export const WX = {
	clear: { name: '맑음', sun: 1, fog: 1, grey: 0, rain: 0, cover: .27, dark: 0 },
	cloudy: { name: '흐림', sun: .55, fog: 1.6, grey: .45, rain: 0, cover: .66, dark: .25, wind: .06 },
	rain: { name: '비', sun: .35, fog: 2.6, grey: .7, rain: 1, cover: .95, dark: .75, wind: .1 },
	fog: { name: '안개', sun: .45, fog: 9, grey: .8, rain: 0, cover: .7, dark: 0 },
	storm: { name: '폭풍', sun: .2, fog: 3.5, grey: .9, rain: 2, cover: 1, dark: 1, wind: .3 },
	snow: { name: '눈', sun: .5, fog: 3, grey: .6, rain: 0, cover: .9, dark: .15, wind: .06, snow: .45 },
	blizzard: { name: '폭설', sun: .3, fog: 13, grey: .85, rain: 0, cover: 1, dark: .3, wind: .5, snow: 1, dur: 270, alert: ['대설 경보', '폭설로 도로가 얼어붙습니다. 천천히 운전하세요.'] },
	typhoon: { name: '태풍', sun: .15, fog: 4, grey: 1, rain: 2, cover: 1, dark: 1, wind: 1, flood: .1, dur: 270, alert: ['태풍 경보', '강풍과 폭우가 몰려옵니다. 건물 뒤나 차 안으로 피하세요.'] },
	flood: { name: '홍수', sun: .25, fog: 3.2, grey: .9, rain: 2, cover: 1, dark: .9, wind: .22, flood: .5, dur: 270, alert: ['홍수 경보', '도로가 물에 잠깁니다. 낮은 차는 두고 언덕이나 옥상으로 가세요.'] },
	tornado: { name: '토네이도', sun: .22, fog: 1.9, grey: .95, rain: 0, cover: 1, dark: 1, wind: .4, dur: 112, alert: ['토네이도 경보', '회오리바람이 다가옵니다. 지도의 🌪 표시에서 멀리 달아나세요.'] },
	quake: { name: '지진', sun: .55, fog: 1.8, grey: .5, rain: 0, cover: .7, dark: .25, wind: .05, dur: 75, alert: ['지진 조기경보', '곧 강하게 흔들립니다. 건물에서 떨어져 넓은 곳으로 가세요.'] },
};
// how often each weather comes, per season; the last row of each are the disasters
const ODDS = {
	spring: { clear: 36, cloudy: 14, rain: 14, fog: 8, storm: 3, flood: 3, tornado: 7, quake: 4 },
	summer: { clear: 32, cloudy: 12, rain: 17, fog: 2, storm: 10, typhoon: 9, flood: 8, tornado: 4, quake: 3 },
	autumn: { clear: 42, cloudy: 14, rain: 9, fog: 9, storm: 3, typhoon: 7, flood: 3, tornado: 4, quake: 4 },
	winter: { clear: 34, cloudy: 14, rain: 2, fog: 4, snow: 24, blizzard: 12, quake: 5 },
};
const TAME = { blizzard: 'snow', typhoon: 'storm', flood: 'rain', tornado: 'cloudy', quake: 'cloudy' }; // with disasters switched off
const draw = (r, s) => { const L = Object.entries(ODDS[s]).map(([k, w]) => [k, k === 'snow' && season() ? 34 : w]); r *= L.reduce((a, o) => a + o[1], 0); for (const [k, w] of L) if ((r -= w) < 0) return k; return 'clear'; }; // more snow at Christmas
const turn = a => Math.atan2(Math.sin(a), Math.cos(a)); // the short way round
const SLOT = 600; // online the weather changes every ten minutes
const hash = n => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

// c: { S, scene, camera, shared (shared.js), season(): spring, summer, autumn or winter, toast, snd, boom, player, isMobile, low(), ultra(), photo, calm(), night(), inside(), away(), spot(seed), alert(title, text), seoul (seoul.js) }
export function createWeather(c) {
	const { S, scene, camera } = c;
	const st = { t: 0, flash: 0, drops: null, snow: 0, ev: null, now: null, wind: new THREE.Vector3(), gust: 0, base: 0, dir: rand() * 6.28, dirTo: null, e: 0 };
	const sh = c.shared, real = c.seoul; let handT = 0, saidT = 5, seen = ''; // handT: seconds left of weather an admin set offline.
	 // seen: which of the shared weathers is on

	// o: { e: seconds already gone, x, z: where, seed, quiet }
	function begin(k, o = {}) {
		const W = WX[k], p = c.player()?.pos; S.weather = k; st.t = 480 + rand() * 600;
		st.ev = W.dur ? { k, e: o.e || 0, x: o.x ?? p?.x ?? 0, z: o.z ?? p?.z ?? 0, seed: o.seed ?? Math.floor(rand() * 1e6), k1: o.k1 ?? 1 } : null; // k1: strength of an earthquake
		if (o.quiet) return;
		if (W.alert && st.ev.e < 20) c.alert(...(o.alert || (o.real ? real.alert(k, W) : W.alert))); else c.toast(o.real ? `서울 날씨: ${W.name} ${real.temp()}` : `날씨: ${W.name}`);
	}
	let tuned = false; // the sky now is Seoul's
	// by hand: online it reaches everybody, see shared.js
	function set(k) { if (sh.on) { if (sh.setWeather(k)) schedule(0); } else { begin(k); handT = WX[k].dur || 900; } }
	// the weather nobody chose, for a ten-minute slot
	const natural = s => real.on ? real.slot(s) : draw(hash(s), c.season());
	function schedule(dt) {
		real.update(); handT = Math.max(0, handT - dt); const held = S.admin && S.devWx, solo = !sh.on && real.on && !held && !handT; tuned = false; if (real.waiting && !st.ev) return; // a moment at the start: don't show a sky that is gone a second later
		if (sh.on || solo) { // the same for everybody
			let q = solo ? null : sh.weather(SLOT, natural, real.on ? real.kind() : undefined);
			if (solo) { const t = sh.now(), s = Math.floor(t / SLOT), e = t - s * SLOT; q = { k: natural(s), e, id: s }; const D = WX[q.k].dur; if (D && e > D) q = { k: real.kind(), e, id: s + .5 }; }
			const byHand = q.x !== undefined, shake = byHand ? null : real.quake(), calm = c.calm() || !byHand && (sh.on ? sh.quiet : S.disasters === 'off'); if (shake && !calm) q = { k: 'quake', e: shake.e, id: shake.id };
			tuned = real.on && !byHand; const k = TAME[q.k] && calm ? TAME[q.k] : q.k, key = k + q.id;
			if (key !== seen) { seen = key; const id = Math.floor(q.id); if (k !== S.weather || WX[k].dur) begin(k, { e: q.e, seed: id, real: tuned, ...(k === 'quake' && shake ? { k1: shake.k, alert: ['지진 발생', `서울에서 ${Math.round(shake.km)}km 떨어진 곳에서 규모 ${shake.mag.toFixed(1)} 지진이 났어요. 흔들림에 대비하세요.`] } : {}), ...(byHand ? { x: q.x, z: q.z } : c.spot(hash(id + 7))) }); const d = hash(id + 3) * 6.28; if (st.dirTo === null) st.dir = d; st.dirTo = d; }
			st.e = q.e; if (st.ev) st.ev.e = q.e; return;
		}
		seen = ''; st.e = 0; st.dirTo = null;
		if (st.ev && (st.ev.e += dt) > WX[st.ev.k].dur && !(S.admin && S.devWx && st.ev.k !== 'tornado' && st.ev.k !== 'quake')) { st.ev = null; begin('cloudy', { quiet: true }); }
		const ok = k => TAME[k] && (S.disasters === 'off' || c.calm()) ? TAME[k] : k;
		if (S.admin && S.devWx || st.ev) return;
		st.t -= dt * (S.timeSpeed ?? 1); if (st.t > 0) return;
		const k = ok(draw(rand(), c.season())); if (k !== S.weather || WX[k].dur) begin(k); else st.t = 480 + rand() * 600;
	}

	// ---------------------------------------------------------------- things in the air: moved on the graphics chip in a box around the camera
	const lit = { value: new THREE.Color() }, time = { value: 0 };
	function flying(count, box, leaf, tone = 'kind > .88 ? vec3(.75, .73, .66) : kind > .45 ? vec3(.10, .15, .04) : vec3(.20, .11, .04)') { // tone: the colour of a leaf
		const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
		const r = new Float32Array(count * 4); for (let i = 0; i < r.length; i++) r[i] = rand(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = count;
		const own = { uOff: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3(0, -1, 0) }, uAmt: { value: 0 }, uLit: lit, uT: time };
		const m = new THREE.ShaderMaterial({
			transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: own,
			vertexShader: /* glsl */`
				attribute vec4 seed; uniform vec3 uOff, uVel, uLit; uniform float uAmt, uT; varying vec2 vQ; varying vec4 vC;
				void main() {
					const vec3 B = vec3(${box.map(v => v.toFixed(1)).join()}); vQ = position.xy; vC = vec4(0.); gl_Position = vec4(0., 0., 2., 1.); if (seed.w > uAmt) return;
					vec3 p = seed.xyz * B + uOff * (.75 + .5 * fract(seed.w * 91.7)) + vec3(sin(uT * 1.3 + seed.y * 40.), ${leaf ? 'sin(uT * 2.1 + seed.x * 30.) * 1.4' : '0.'}, cos(uT * 1.1 + seed.x * 40.)) * .35;
					p = mod(p - cameraPosition + B * .5, B) - B * .5; float d = length(p), sz; vec3 q;
					${leaf ? `
					float a = uT * (5. + 6. * seed.x) + seed.y * 6.28, b = uT * (3. + 5. * seed.z) + seed.x * 6.28, kind = fract(seed.w * 57.3); sz = mix(.045, .10, seed.x) * (kind > .88 ? 1.7 : 1.);
					vec3 u = vec3(cos(a), sin(a) * sin(b), sin(a) * cos(b)), v = vec3(0., cos(b), -sin(b)); q = p + (u * position.x + v * position.y * .65) * sz;
					vC = vec4((${tone}) * uLit, 1.);` : `
					sz = max(mix(.018, .050, seed.x * seed.x), d * .0013); vec3 side = normalize(cross(uVel, p)), up = normalize(cross(p, side)); float streak = min(.35, abs(dot(uVel, up)) * .012);
					q = p + side * position.x * sz + up * position.y * (sz + streak); vC = vec4(uLit, .95 * sz / (sz + streak * .7) + .1);`}
					vC.a *= smoothstep(.5, 1.6, d) * smoothstep(${(box[0] * .5).toFixed(1)}, ${(box[0] * .36).toFixed(1)}, d);
					gl_Position = projectionMatrix * viewMatrix * vec4(q + cameraPosition, 1.);
				}`,
			fragmentShader: leaf ? 'varying vec2 vQ; varying vec4 vC; void main(){ if (abs(vQ.x) > 1. - vQ.y * vQ.y * .8) discard; gl_FragColor = vC; }' : 'varying vec2 vQ; varying vec4 vC; void main(){ float a = smoothstep(1., .25, length(vQ)) * vC.a; if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a); }',
		});
		const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 8; mesh.visible = false; scene.add(mesh);
		return { mesh, own, move(v, dt) { own.uVel.value.copy(v); own.uOff.value.addScaledVector(v, dt); } };
	}
	let flakes = null, leaves = null, petals = null, falling = null; const v3 = new THREE.Vector3();
	function air(W, dt) {
		const hide = c.inside() || c.away() || c.photo.active, few = c.isMobile || c.low(), n = c.night();
		time.value += dt; lit.value.setRGB(1, 1.02, 1.06).multiplyScalar(lerp(.8, .10, n) * (.5 + .5 * st.now.sun) + st.flash);
		const s = W.snow || 0; if (s && !flakes) flakes = flying(few ? 3500 : 14000, [36, 22, 36]);
		if (flakes) { flakes.own.uAmt.value += ((s ? .25 + .75 * s : 0) - flakes.own.uAmt.value) * Math.min(1, dt * .8); flakes.mesh.visible = !hide && flakes.own.uAmt.value > .01; flakes.move(v3.set(st.wind.x * .8, -1.7, st.wind.z * .8), dt); }
		const l = st.snow > .3 ? 0 : clamp((st.base - .25) * 1.5, 0, 1); if (l && !leaves) leaves = flying(few ? 90 : 320, [44, 16, 44], true);
		if (leaves) { leaves.own.uAmt.value = l; leaves.mesh.visible = !hide && l > 0; leaves.move(v3.set(st.wind.x * .7, -.5, st.wind.z * .7), dt); }
		// cherry petals in spring, coloured leaves in autumn: a few are always in the air
		const low = !W.rain && !s && camera.position.y < 45, pk = low ? LOOK[2] * .8 : 0, fk = low ? LOOK[1] * (1 - LOOK[0]) * .7 : 0;
		if (pk > .02 && !petals) petals = flying(few ? 110 : 420, [44, 14, 44], true, 'vec3(.86, .56, .64)');
		if (fk > .02 && !falling) falling = flying(few ? 40 : 130, [44, 14, 44], true, 'kind > .6 ? vec3(.62, .38, .04) : kind > .25 ? vec3(.52, .16, .02) : vec3(.36, .05, .02)');
		for (const [o, k, v] of [[petals, pk, -.55], [falling, fk, -.8]]) if (o) { o.own.uAmt.value = k; o.mesh.visible = !hide && k > .02; o.move(v3.set(st.wind.x * .7 + .25, v, st.wind.z * .7 + .15), dt); }
		// rain: a box of streaks that follows the camera (ultra draws its own, see ultra/rain.js)
		if (W.rain && !st.drops) {
			const N = c.isMobile ? 1500 : 4000, pos = new Float32Array(N * 6);
			for (let i = 0; i < N; i++) { const x = (rand() - .5) * 60, y = rand() * 30, z = (rand() - .5) * 60; pos.set([x, y, z, x + .05, y - .6, z], i * 6); }
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
			st.drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaebfd0, transparent: true, opacity: .35, depthWrite: false }));
			st.drops.frustumCulled = false; st.drops.userData.skip = true; st.drops.matrixAutoUpdate = false; scene.add(st.drops);
		}
		if (st.drops) {
			st.drops.visible = !!W.rain && !hide; if (!st.drops.visible || c.ultra()) return;
			const a = st.drops.geometry.attributes.position, arr = a.array, sp = 22 * (W.rain > 1 ? 1.4 : 1), fall = sp * dt;
			for (let i = 1; i < arr.length; i += 6) { arr[i] -= fall; arr[i + 3] -= fall; if (arr[i] < 0) { arr[i] += 30; arr[i + 3] += 30; } }
			a.needsUpdate = true; const kx = -st.wind.x / sp, kz = -st.wind.z / sp, p = camera.position; // the box leans with the wind, its middle stays at the camera
			st.drops.matrix.set(1, kx, 0, p.x - 12 * kx, 0, 1, 0, p.y - 12, 0, kz, 1, p.z - 12 * kz, 0, 0, 0, 1); st.drops.matrixWorldNeedsUpdate = true;
		}
	}

	function update(dt) {
		if (!WX[S.weather]) S.weather = 'clear';
		schedule(dt);
		const live = tuned && real.on, W = live ? real.tune(WX[S.weather]) : WX[S.weather], e = st.ev?.e ?? 99, f = st.now && dt ? 1 - Math.exp(-dt / 5) : 1; st.now ||= {};
		for (const k of ['sun', 'fog', 'grey', 'cover', 'dark']) st.now[k] = lerp(st.now[k] ?? W[k], W[k], f);
		st.now.rain = W.rain; st.now.snow = W.snow || 0; st.now.wind = st.base;
		// wind: slow swells and sharp gusts, turning a little all the time
		const t = sh.on ? sh.now() % 86400 : performance.now() / 1000; st.base = lerp(st.base, (W.wind || 0) * clamp(.25 + e / 22, 0, 1), dt ? 1 - Math.exp(-dt / 3) : 0);
		st.gust = clamp(.62 + .24 * Math.sin(t * .53) + .2 * Math.sin(t * 1.31 + 1) + .16 * Math.sin(t * 2.9 + 2), .15, 1.15); st.dir += live ? turn(real.to + .4 * Math.sin(t * .02) - st.dir) * (1 - Math.exp(-dt * 1.2)) : st.dirTo === null ? dt * .012 * Math.sin(t * .05) : turn(st.dirTo + .4 * Math.sin(t * .02) - st.dir) * (1 - Math.exp(-dt * 1.2));
		st.wind.set(Math.cos(st.dir), 0, Math.sin(st.dir)).multiplyScalar(st.base * 30 * st.gust);
		// lying snow
		const lies = live ? real.lying() : 0, most = Math.max(lies, W.snow ? .35 + .65 * W.snow : 0);
		if (lies && !st.lay) { st.lay = true; st.snow = Math.max(st.snow, lies); } // it lay there before the game was opened
		if (st.ev?.k === 'blizzard' && e - dt < .5 && dt) st.snow = Math.max(st.snow, .02); if (W.snow && st.ev && e > 40 && st.snow < .2) st.snow = clamp(e / 80, 0, most); // came in late
		if (W.snow && sh.on) st.snow = Math.max(st.snow, Math.min(most, st.e / 80 * W.snow)); // as deep as for those who were here before
		st.snow = st.snow < most ? Math.min(most, st.snow + dt / 80 * (W.snow || .3)) : Math.max(most, st.snow - dt / (W.rain ? 45 : 170));
		const p = c.player(), car = p?.car, q = car ? car.pos : p?.pos; setSnow(c.away() ? 0 : st.snow, q?.x ?? 0, (q?.y ?? 0) + .3, q?.z ?? 0, car ? Math.max(1.6, car.V.L * .5) : 1.1);
		air(W, dt);
		if ((saidT -= dt) < 0) { saidT = 30; const x = real.extreme(); if (x && S.saidWx !== x.id && !c.calm() && c.player()) { S.saidWx = x.id; c.alert(x.title, x.text); } }
		// lightning + thunder
		st.flash = Math.max(0, st.flash - dt * 4);
		// a stroke seldom comes alone: the same channel lights up again once or twice within a third of a second, so the light flickers
		if (st.re?.length) { st.re = st.re.map(t => t - dt); if (st.re.some(t => t <= 0)) { st.flash = Math.max(st.flash, .55 + rand() * .45); st.re = st.re.filter(t => t > 0); } }
		if ((W.rain > 1 && !(W.quiet && !W.dur) || S.weather === 'tornado') && rand() < dt * (st.ev ? .14 : .08)) { st.flash = 1; st.bolt = (st.bolt || 0) + 1; st.re = rand() < .7 ? [.07 + rand() * .08, .2 + rand() * .15] : [.1 + rand() * .12]; setTimeout(() => { if (!c.snd.thunder()) c.boom(.35); }, 400 + rand() * 1800); }
		return st.now;
	}
	return {
		st, set, update, get kind() { return WX[S.weather] || WX.clear; },
		hideAir() { if (st.drops) st.drops.visible = false; if (flakes) flakes.mesh.visible = false; for (const o of [leaves, petals, falling]) if (o) o.mesh.visible = false; },
		grip: () => [1, .66, .57][WX[S.weather]?.rain || 0] * (1 - .55 * st.snow), // 1 = dry; drive.js and Car read it as c.wet
	};
}
