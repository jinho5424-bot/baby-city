// What a driver can set in a car besides driving it. Windows, signals, ignition and pushing are in carctl.js; the tiles and lamps these show up as
// are in deck.js. Every one of them does something in the game:
//   lights    automatic headlights, and passing: a short flash of the high beam. Who drives ahead moves over, who is dazzled at night flashes back
//   wipers    automatic, off, slow, fast, and the washer. Switched off in the rain the drops stay on the glass (cabin.js draws them)
//   cruise    keeps the speed, and in newer cars the distance to the car ahead; brakes down to a stop behind it and holds the car there
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, kmh = v => Math.round(v * 3.6);
const FLASH = .32, DAZZLE = 2.4; // seconds of one flash; of high beam in somebody's eyes before he complains
export const OLD = new Set(['retro', 'minivan', 'pickup', 'legend']); // from before there were radars and automatic things

// x: { S, game, deck, ctl, pressed, keys, cars, toast, save, player(), isTouch(), night(), weather(): its kind, lights: headlights, tone, noise, fuel(c): 0-1, V3, smoke, radio(), station(), press(key), escape(), admin(), weapons(): how many, sky, scare(p), ghosts(), buses(), remotes() }
export function createCarFeat(x) {
	const { S, game, deck: D, ctl, pressed, keys, cars, toast } = x, me = () => x.player()?.car, modern = c => !OLD.has(c.type);
	const click = on => x.tone(on ? 1500 : 1100, .025, 'square', .04);
	let held = null, dazed = 0, blinkT = 0;

	// ---------------------------------------------------------------- lights
	const LAMP = ['꺼짐', '하향등', '상향등'];
	function lamp(c) { c.lamp = c.lamp === undefined ? 1 : c.lamp === 1 ? 2 : c.lamp === 2 ? 0 : undefined; click(c.lamp !== 0); } // automatic, low, high, off
	const ahead = (c, k, far, wide) => { const s = Math.sin(c.a), q = Math.cos(c.a), dx = k.pos.x - c.pos.x, dz = k.pos.z - c.pos.z, a = dx * s + dz * q; return a > 3 && a < far && Math.abs(dx * q - dz * s) < wide ? a : 0; };
	function passing(c) {
		c.flashT = FLASH; c.flashN = 1; click(true); game.passed = (game.passed || 0) + 1;
		for (const k of cars) if (k !== c && k.ai?.mode === 'traffic' && Math.cos(k.a - c.a) > .8 && ahead(c, k, 48, 3.2)) { k.ai.yieldT = 5; break; }
	}
	function beams(c, dt) { // who comes towards a high beam in the dark
		if (x.night() < .3 || x.lights.state(c, true) !== 2 || c.flashT > 0) { dazed = Math.max(0, dazed - dt); return; }
		const k = cars.find(k => k !== c && k.ai?.mode === 'traffic' && k.driver && !(k.flashT > 0) && !(k.told > game.time) && Math.cos(k.a - c.a) < -.8 && ahead(c, k, 55, 7)); if (!k) return;
		if ((dazed += dt) > DAZZLE / 3) { dazed = 0; k.flashT = FLASH * .8; k.flashN = 2; k.told = game.time + 20; }
	}
	function flashes(dt) { for (const k of cars) { if (k.flashT === undefined) continue; if ((k.flashT -= dt) > -.16) continue; if (--k.flashN > 0) { k.flashT = FLASH * .8; continue; } k.flashT = undefined; if (k !== me() && k.lamp == null) for (const o of k.obj.userData.flares || []) o.visible = false; } }

	// ---------------------------------------------------------------- wipers: c.wipe undefined = automatic, 0 off, 1 slow, 2 fast
	const WIPE = ['꺼짐', '느리게', '빠르게'];
	const wipe = c => { c.wipe = c.wipe === undefined ? 1 : c.wipe === 1 ? 2 : c.wipe === 2 ? 0 : undefined; click(c.wipe !== 0); };
	const wash = c => { if (c.washT > 0) return; c.washT = 2.6; x.noise(.1, 'highpass', 2400, .8, .9); };
	function spray(c, dt) { // two jets from the bonnet up onto the glass
		c.washT -= dt; if (c.washT < 1.7 || Math.random() > dt * 40) return; const s = Math.sin(c.a), k = Math.cos(c.a), f = c.V.L * .22, o = (Math.random() < .5 ? -1 : 1) * c.V.W * .2;
		x.smoke(new x.V3(c.pos.x + s * f + k * o, c.pos.y + Math.min(1.15, c.V.H * .72), c.pos.z + k * f - s * o), 0xe8f4ff, .16, .35);
	}

	// ---------------------------------------------------------------- cruise control: c.cruise = the speed it keeps, m/s
	const LOW = 30 / 3.6;
	function cruise(c, on = !c.cruise) {
		if (!on) { if (c.cruise) { c.cruise = 0; x.tone(700, .05, 'sine', .05); } return; }
		if (c.gear !== 'D' || c.vf < LOW - .6) { toast('시속 30km부터 쓸 수 있어요'); return; } c.cruise = clamp(c.vf, LOW, c.V.speed); c.ccI = .2; x.tone(1000, .05, 'sine', .05); if (c.held) c.held = false;
		if (!S.ccHint) { S.ccHint = 1; toast(x.isTouch() ? '지금 속도를 지켜요 · 브레이크를 밟으면 꺼져요' : '지금 속도를 지켜요 · − 와 = 로 바꾸고, 브레이크를 밟으면 꺼져요'); }
	}
	const faster = (c, d) => { if (!c.cruise) return; c.cruise = clamp((Math.round(kmh(c.cruise) / 5) + d) * 5 / 3.6, LOW, c.V.speed); x.tone(d > 0 ? 1200 : 950, .03, 'sine', .04); };
	function leader(c) { // the nearest car in front in our lane: [metres between the bumpers, its speed along our way]
		const s = Math.sin(c.a), k = Math.cos(c.a); let best = null; const far = 12 + c.vf * 3.2;
		for (const L of [cars, x.ghosts(), x.buses(), x.remotes().map(r => r.car).filter(Boolean)]) for (const o of L) {
			if (o === c || !o.pos || !o.V) continue; const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, a = dx * s + dz * k; if (a < 1 || a > far || Math.abs(dx * k - dz * s) > (c.V.W + (o.V.W || 2)) / 2 + .15 || Math.abs(o.pos.y - c.pos.y) > 3) continue;
			const g = a - (c.V.L + (o.V.L || 4.5)) / 2; if (!best || g < best[0]) best = [g, o.vel ? o.vel.x * s + (o.vel.y ?? 0) * k : 0];
		} return best;
	}
	// what the pedals do in the end: called with what the player's feet do. main.js, updatePlayerCar
	function pedals(c, gas, brk, dt) {
		if (c.held) { if (gas > .05 || c.gear === 'P' || c.gear === 'N') c.held = false; else brk = Math.max(brk, .7); }
		if (!c.cruise) return [gas, brk];
		if (brk > .05 || keys.has(' ') || c.gear !== 'D' || c.engOff || c.fuel <= 0 || c.wrecked || c.aloft) { cruise(c, false); return [gas, brk]; }
		let want = c.cruise; c.ccLead = false; if (modern(c)) { const L = leader(c); if (L) { const v = Math.max(0, L[1]) + (L[0] - (3.5 + c.vf * 1.25)) * .38; if (v < want) { want = Math.max(0, v); c.ccLead = true; } } }
		const e = want - c.vf; c.ccI = clamp((c.ccI || 0) + e * dt * .22, 0, 1); let g = clamp(e * .42 + c.ccI, 0, 1), b = e < -.9 ? clamp((-e - .9) * .16, 0, 1) : 0; if (b) { g = 0; c.ccI = 0; }
		if (c.ccLead && want < .8 && c.vf < .9) { cruise(c, false); c.held = true; toast('앞차 뒤에 멈췄어요 · 엑셀을 밟으면 출발해요'); return [0, 1]; }
		return gas > g ? [gas, 0] : [g, b];
	}

	// ---------------------------------------------------------------- keys at the wheel; before anything else is driven
	function before(c, dt) {
		if (!ctl.plain(c)) return; const sky = c.V.sky;
		if (!sky && pressed.has('c')) cruise(c); if (pressed.has('-')) faster(c, -1); if (pressed.has('=')) faster(c, 1);
		if (!sky) { if (pressed.has('i')) held = { t: 0 }; if (held) { held.t += dt; if (!keys.has('i')) { wipe(c); toast(`와이퍼 ${c.wipe === undefined ? '자동' : WIPE[c.wipe]}`); held = null; } else if (held.t > .35) { wash(c); held = null; } } }
	}
	function update(dt) {
		flashes(dt); const c = me(); if (!c || !ctl.plain(c)) { held = null; return; } beams(c, dt); if (c.washT > 0) spray(c, dt); if (c.ap) { c.cruise = 0; c.held = false; }
	}

	// ---------------------------------------------------------------- the tiles
	D.add({ id: 'head', page: 'light', at: 10, icon: 'lamp', name: '전조등', on: c => x.lights.state(c, true) > 0, text: c => c.lamp === undefined ? '자동' : LAMP[c.lamp], press: lamp });
	D.add({ id: 'pass', page: 'light', at: 20, icon: 'passing', name: '상향등 깜빡', on: c => c.flashT > 0, press: passing });
	D.add({ id: 'wipe', page: 'glass', at: 30, icon: 'wiper', name: '와이퍼', on: c => c.wipe > 0 || c.wipe === undefined && x.weather().rain > 0, text: c => c.wipe === undefined ? '자동' : WIPE[c.wipe], press: wipe });
	D.add({ id: 'wash', page: 'glass', at: 40, icon: 'washer', name: '워셔액', on: c => c.washT > 0, press: wash });
	D.add({ id: 'cruise', page: 'drive', at: 20, icon: 'cruise', name: '크루즈', on: c => !!c.cruise, text: c => c.cruise ? kmh(c.cruise) + 'km/h' : '꺼짐', press: c => cruise(c) });
	D.add({ id: 'ccDn', page: 'drive', at: 21, icon: '<path d="M6 12h12"/>', name: '속도 −5', show: c => !!c.cruise, press: c => faster(c, -1) });
	D.add({ id: 'ccUp', page: 'drive', at: 22, icon: '<path d="M6 12h12M12 6v12"/>', name: '속도 +5', show: c => !!c.cruise, press: c => faster(c, 1) });
	D.add({ id: 'horn', page: 'cabin', at: 80, icon: 'horn', name: '경적', show: c => !(c.V.sky && !x.isTouch()), press: () => x.press('h') });
	D.add({ id: 'radio', page: 'cabin', at: 70, icon: 'radio', name: '라디오', on: () => !!x.station(), text: () => x.station() ? '켜짐' : '꺼짐', press: () => x.radio() });
	// what a phone has no keys for
	const T = o => D.add({ page: 'game', ...o, show: c => x.isTouch() && (!o.show || o.show(c)) });
	T({ id: 'view', at: 10, icon: 'view', name: '시점', text: () => S.view === 'first' ? '1인칭' : '3인칭', press: () => x.press('v') });
	T({ id: 'gun', at: 20, icon: 'gun', name: '무기', show: () => x.weapons() > 1, press: () => x.press('tab') });
	T({ id: 'out', at: 30, icon: 'exit', name: '내리기', text: c => Math.abs(c.vf) > 6 ? '뛰어내려요' : '', press: () => x.press('f'), shut: true });
	T({ id: 'fly', at: 40, icon: 'wing', name: '날기', show: c => c.V.sky, on: () => x.sky.flies(), press: () => x.press('i') });
	T({ id: 'stick', at: 50, icon: 'magnet', name: '벽 붙기', show: c => c.V.sky, on: () => x.sky.sticks(), press: () => x.press('o') });
	T({ id: 'adm', at: 60, icon: 'crown', name: '관리자', show: () => !!S.admin, press: () => x.admin(), shut: true });
	T({ id: 'menu', at: 70, icon: 'menu', name: '메뉴', press: () => x.escape(), shut: true });

	// ---------------------------------------------------------------- the lamps in the speedometer
	D.lamp({ id: 'low', icon: 'lamp', tone: 'green', name: '하향등', on: c => x.lights.state(c, true) === 1 });
	D.lamp({ id: 'high', icon: 'high', tone: 'blue', name: '상향등', on: c => x.lights.state(c, true) === 2 });
	D.lamp({ id: 'cc', icon: 'cruise', tone: 'green', name: '크루즈', on: c => !!c.cruise, text: c => kmh(c.cruise) });
	D.lamp({ id: 'hold', icon: 'hand', tone: 'green', name: '정차 유지', on: c => !!c.held });
	D.lamp({ id: 'park', icon: 'hand', tone: 'red', name: '주차 브레이크', on: c => c.gear === 'P' && !c.ap });
	D.lamp({ id: 'fuel', icon: 'fuel', tone: 'amber', name: '연료 부족', on: c => !c.V.light && x.fuel(c) < .12 });
	D.lamp({ id: 'eng', icon: 'engine', tone: 'amber', name: '엔진 점검', on: c => c.health < 45 });
	return { before, pedals, update, passing, cruise, wipe, wash, leader };
}
