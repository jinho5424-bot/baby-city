// The car shop: a wall of cards with a picture and a price, and behind every card a page with the vehicle in 3D, its specs as bars and the buy button.
// The pictures are small files (assets/shop/<type>.webp, made by tools/cars/shop.mjs). A vehicle that has none yet is photographed on the spot,
// one at a time. Only the vehicle on show is ever loaded in full, and it is let go again afterwards.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as MD from './models.js';
import * as AS from './assets.js';
import * as RC from './realcars.js';
import * as TU from './tuning.js';
import { stepBike, specOf } from './drive.js';
import { assetUrl } from './offline.js';

const BACK = 0x2b353a; // the studio behind the vehicles; .csPic and .csView in template.html have the same colour
const TABS = [['all', '전체', () => true], ['car', '자동차', V => !V.bike && !V.low], ['super', '슈퍼카', V => !!V.low], ['bike', '두 바퀴', V => !!V.bike], ['fav', '♥ 찜', null]];
export const forSale = () => Object.keys(MD.VEHICLES).filter(t => { const V = MD.VEHICLES[t]; return t !== 'police' && !V.noSale && !V.retired; }).sort((a, b) => MD.VEHICLES[a].price - MD.VEHICLES[b].price);

// ---------------------------------------------------------------- the numbers
const NO_BIKE = ['turbo', 'drive', 'tyre', 'launch', 'airbrake', 'chute']; // what tuning.js does not offer for motorcycles
// everything the garage can fit, at its highest stage, with the settings left in the middle
export function fullTune(type) {
	const V = MD.VEHICLES[type], m = { kit: {} }; if (V.light) return null; // nothing can be fitted to a bicycle
	for (const P of TU.TUNE) if (!P.pick && !(V.bike && NO_BIKE.includes(P.id))) m[P.id] = P.lv.length - 1;
	if (V.bike) return m;
	m.tyre = 4; if ((V.drive || 'F') !== 'A') m.drive = 3; // slicks, all four wheels driven
	const hyper = V.low || (V.model || type) === 'hyper';
	for (const id in MD.KIT) { const K = MD.KIT[id]; if (id === 'glow' || id === 'tint' || K.noHyper && (hyper || V.real === 'pickup') || id === 'spoiler' && V.ownWing) continue; m.kit[id] = K.opts.length - 1; }
	let best = 0, t = Infinity; for (let i = 0; i < TU.TUNE.find(P => P.id === 'turbo').lv.length; i++) { const q = TU.bench(type, { ...m, turbo: i }).t100 ?? 99; if (q < t) { t = q; best = i; } } // the blower that is quickest to 100
	m.turbo = best; return m;
}
const known = new Map();
// { top km/h, to: the speed the start is timed to, t: seconds for it, stop: metres from there to a halt, g, armor }
function measure(type, m) {
	const b = TU.bench(type, m), V = TU.tunedV(type, m), armor = 1 - (V.armorK ?? 1) * (V.plate || 1); if (!V.bike) return { top: b.top, to: 100, t: b.t100, stop: b.stop, g: b.g, armor };
	const to = V.light ? 20 : 100, v1 = to / 3.6, dt = 1 / 60, o = { surface: { mu: 1, soft: 0 }, wet: 1, maxS: V.speed, boost: 1 }, c = { V, a: 0, vel: new THREE.Vector2(), steer: 0, steerA: 0, vf: 0, throttle: 1, brakeIn: 0, gear: 'D' };
	let t = 0, stop = 0; while (t < 60 && c.vel.y < v1) { const was = c.vel.y; stepBike(c, dt, o); t += c.vel.y >= v1 ? dt * (v1 - was) / (c.vel.y - was) : dt; }
	c.vel.set(0, v1); c.throttle = 0; c.thr = 0; c.brakeIn = 1; for (let i = 0; i < 1200 && c.vel.y > .1; i++) { stepBike(c, dt, o); stop += Math.max(0, c.vel.y) * dt; }
	return { top: b.top, to, t: t < 60 ? t : null, stop, g: specOf(V).mu, armor };
}
export function specs(type) {
	if (!known.has(type)) { const full = fullTune(type); known.set(type, { base: measure(type, null), full: full && measure(type, full) }); }
	return known.get(type);
}
// [name, how long the bar is (in a unit that grows with how good it is), length of a full bar, the number that is written, unit]
const n1 = v => v == null ? '–' : v.toFixed(1);
const BARS = [
	['최고속도', q => q.top, 900, q => Math.round(q.top).toLocaleString(), 'km/h', () => ''],
	['가속', q => q.t ? q.to / q.t : 0, 130, q => n1(q.t), '초', q => `0→${q.to}`],
	['제동', q => (q.to / 3.6) ** 2 / 2 / q.stop, 52, q => n1(q.stop), 'm', q => `${q.to}→0`],
	['코너링', q => q.g, 3, q => q.g.toFixed(2), 'g', () => ''],
	['방탄', q => q.armor, 1, q => q.armor > .95 ? (Math.floor(q.armor * 1000) / 10).toFixed(1) : Math.round(q.armor * 100), '%', () => ''],
];
const shot1 = t => `assets/shop/${t}.webp`;
const wide = (B, q) => Math.max(0, Math.min(100, B[1](q) / B[2] * 100));

export function createCarShop(c) { // c: { S, $, fmt, save, renderer, isOpen(), buy(type), turn(dx, dy): a drag as the player sees it, inUse(real): is such a car in the city }
	const { S, $ } = c, el = (t, cls, html, up) => { const e = document.createElement(t); if (cls) e.className = cls; if (html != null) e.innerHTML = html; up?.append(e); return e; };
	let list = null, tab = 'all', at = null, view = null, scroll = 0;
	const favs = () => S.carFav ||= [], owned = t => S.cars.filter(q => q === t).length;
	const heart = (t, up) => {
		const b = el('button', 'csHeart', '♥', up), put = () => { const on = favs().includes(t); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${MD.VEHICLES[t].name} 찜하기`); }; put();
		b.onclick = e => { e.stopPropagation(); const f = favs(), i = f.indexOf(t); if (i < 0) f.push(t); else f.splice(i, 1); put(); c.save(); };
	};

	function open(to, sub) { list = to; if (sub != null) open.sub = sub; if (at && !MD.VEHICLES[at]) at = null; if (at) page(); else wall(); }
	function start() { at = null; scroll = 0; } // somebody walks in: from the top
	function wall() {
		$('shopTitle').textContent = '응애 모터스 · 자동차 매장'; $('shopSub').textContent = open.sub || ''; list.replaceChildren(); view = null;
		const root = el('div', 'cs', null, list), bar = el('div', 'csTabs', null, root), grid = el('div', 'csGrid', null, root);
		for (const [k, n] of TABS) { const b = el('button', k === tab ? 'on' : '', n, bar); b.onclick = () => { tab = k; scroll = 0; wall(); }; }
		el('span', 'csCash', `내 돈 <b>${c.fmt(S.cash)}</b>`, bar);
		const T = TABS.find(q => q[0] === tab), show = forSale().filter(t => T[2] ? T[2](MD.VEHICLES[t]) : favs().includes(t));
		if (!show.length) el('p', 'csNone', '아직 찜한 차가 없어요. 카드의 ♥를 누르면 여기에 모여요.', grid);
		for (const t of show) {
			const V = MD.VEHICLES[t], n = owned(t), card = el('div', 'csCard', null, grid), b = el('button', 'csOpen', null, card); b.setAttribute('aria-label', `${V.name} ${c.fmt(V.price)} 자세히 보기`);
			el('strong', '', V.name, b); const pic = el('span', 'csPic', null, b), im = el('img', '', null, pic); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; picture(t, im); if (n) el('i', 'csHave', n > 1 ? `보유 ${n}대` : '보유 중', pic);
			b.onclick = () => { scroll = list.scrollTop; at = t; page(); };
			const foot = el('div', 'csFoot', `<em class="${S.cash < V.price ? 'far' : ''}">${c.fmt(V.price)}</em>`, card); heart(t, foot);
		}
		list.scrollTop = scroll;
	}
	const about = V => [V.light ? '가볍게 타는 탈것' : V.bike ? '오토바이' : { F: '앞바퀴 굴림', R: '뒷바퀴 굴림', A: '네 바퀴 굴림' }[V.drive || 'F'], V.mass ? V.mass.toLocaleString() + 'kg' : '', V.sky ? '🪽 하늘을 날고 벽을 달려요' : '', V.plate ? `🛡️ 총·폭발에 ${Math.round(1 / V.plate)}배 버팀` : '', V.boom ? '💥 폭발에 약해요' : ''].filter(Boolean);
	function page() {
		const t = at, V = MD.VEHICLES[t], { base, full } = specs(t), n = owned(t), short = V.price - S.cash;
		$('shopTitle').textContent = V.name; $('shopSub').textContent = open.sub || ''; list.replaceChildren(); list.scrollTop = 0;
		const root = el('div', 'cs csPage', null, list), L = el('div', 'csL', null, root), R = el('div', 'csR', null, root);
		view = el('canvas', 'csView', null, L); view.setAttribute('aria-label', `${V.name} 3D 모습. 끌면 돌아가요`); if (assetUrl(shot1(t)) !== shot1(t)) view.style.background = `#2b353a url("${assetUrl(shot1(t))}") center / contain no-repeat`; /* until the vehicle itself is there */ const wait = el('span', 'csWait', '불러오는 중…', L); wait.hidden = true; view.wait = wait;
		const row = el('div', 'csLook', null, L); for (const [nm, y, h] of [['앞', 0, .08], ['옆', Math.PI / 2, .06], ['뒤', Math.PI, .1], ['위', .6, 1.2]]) el('button', '', nm, row).onclick = () => { cam.toYaw = nearest(y); cam.toHigh = h; cam.idle = -6; };
		el('button', '', '🔍＋', row).onclick = () => { zoom(.8); }; el('button', '', '🔍－', row).onclick = () => { zoom(1.25); }; row.children[4].setAttribute('aria-label', '가까이'); row.children[5].setAttribute('aria-label', '멀리');
		look(view); cam.yaw = cam.toYaw = .72; cam.high = cam.toHigh = .2; cam.far = cam.toFar = 1; cam.idle = 0;

		const top = el('div', 'csTop', null, R); el('button', 'csBack', '← 목록', top).onclick = wall0; el('p', 'csAbout', (n ? `<span class="csHave">${n > 1 ? `보유 ${n}대` : '보유 중'}</span> ` : '') + about(V).join(' · '), top); heart(t, top);
		el('div', 'csKey', full ? '<span><i></i>깡스펙 (순정)</span><span><i class="mx"></i>최대스펙 (풀튜닝)</span>' : '<span><i></i>깡스펙</span><span>튜닝할 수 없는 탈것이라 최대스펙도 같아요</span>', R);
		const bars = el('div', 'csBars', null, R);
		for (const B of BARS) {
			const a = wide(B, base), z = full ? Math.max(a, wide(B, full)) : a, u = `<u>${B[4]}</u>`, x = B[5](base);
			el('div', 'csBar', `<b>${B[0]}${x ? `<small>${x}</small>` : ''}</b><span class="n"><em>${B[3](base)}${u}</em>${full ? `<em class="mx">${B[3](full)}${u}</em>` : ''}</span><span class="t"><i class="mx" style="width:${z.toFixed(1)}%"></i><i style="width:${a.toFixed(1)}%"></i></span>`, bars);
		}
		const pay = el('div', 'csBuy', `<div><small>가격</small><strong>${c.fmt(V.price)}</strong></div><div><small>내 돈</small><span>${c.fmt(S.cash)}</span></div>`, R), b = el('button', 'btn', short > 0 ? `${c.fmt(short)} 모자라요` : '구매하기', pay);
		b.disabled = short > 0; b.onclick = () => { if (S.cash < V.price) return; at = null; c.buy(t); };
	}
	function wall0() { at = null; wall(); }

	// ---------------------------------------------------------------- the camera: a drag turns it, wheel or two fingers bring it closer
	const cam = { yaw: .72, toYaw: .72, high: .2, toHigh: .2, far: 1, toFar: 1, idle: 0 }, nearest = y => y + Math.round((cam.yaw - y) / (Math.PI * 2)) * Math.PI * 2;
	const zoom = k => { cam.toFar = Math.max(.42, Math.min(1.3, cam.toFar * k)); cam.idle = -3; };
	function look(e) {
		const on = new Map(); let wide = 0; const gap = () => { const [a, b] = [...on.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
		e.onpointerdown = q => { e.setPointerCapture(q.pointerId); on.set(q.pointerId, [q.clientX, q.clientY]); if (on.size === 2) wide = gap(); cam.idle = -1; };
		e.onpointermove = q => {
			const p = on.get(q.pointerId); if (!p) return; const [dx, dy] = c.turn(q.clientX - p[0], q.clientY - p[1]); on.set(q.pointerId, [q.clientX, q.clientY]); cam.idle = -1;
			if (on.size === 1) { cam.toYaw -= dx * .011; cam.toHigh = Math.max(.02, Math.min(1.4, cam.toHigh + dy * .008)); } else if (on.size === 2) { const g = gap(); if (wide > 0 && g > 0) zoom(wide / g); wide = g; }
		};
		e.onpointerup = e.onpointercancel = q => { on.delete(q.pointerId); wide = 0; };
		e.addEventListener('wheel', q => { q.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, q.deltaY)) * .004)); }, { passive: false });
	}

	// ---------------------------------------------------------------- the studio, drawn by the game's own renderer just before the game picture
	let sc = null, eye = null, env = null, spot = null, car = null, last = 0; const size = new THREE.Vector2();
	function studio() {
		if (sc) return; sc = new THREE.Scene(); sc.background = new THREE.Color(BACK); eye = new THREE.PerspectiveCamera(26, 1, .05, 60);
		const pm = new THREE.PMREMGenerator(c.renderer), room = new RoomEnvironment(); env = pm.fromScene(room, .04); pm.dispose(); room.dispose?.(); sc.environment = env.texture; sc.environmentIntensity = .75; // always the same light, whatever the hour
		for (const [x, y, z, i] of [[4, 6, 5, 2.2], [-5, 4, -4, 1.3]]) { const d = new THREE.DirectionalLight(0xffffff, i); d.position.set(x, y, z); sc.add(d, d.target); }
		const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d'), a = g.createRadialGradient(64, 64, 10, 64, 64, 64); a.addColorStop(0, 'rgba(0,0,0,.85)'); a.addColorStop(.55, 'rgba(0,0,0,.6)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128);
		spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), transparent: true, depthWrite: false, toneMapped: false })); spot.rotation.x = -Math.PI / 2; spot.position.y = .004; sc.add(spot);
	}
	// everything of it that is not needed any more goes out of the memory
	function clear() {
		if (!car) return; sc.remove(car.obj); const u = car.obj.userData; for (const m of [u.bodyMat, u.head, u.tail]) m?.dispose?.(); if (u.plateMat) { u.plateMat.map?.dispose(); u.plateMat.dispose(); } if (!c.inUse(car.V.real)) RC.release(car.V.real); car = null;
	}
	function leave() { clear(); if (sc) { env.dispose(); spot.material.map.dispose(); spot.material.dispose(); spot.geometry.dispose(); sc = null; } view = null; for (const [, w] of queue.splice(0)) w(null); }
	function bring(t) {
		if (car?.t === t) return; clear(); const V = MD.VEHICLES[t], obj = MD.makeVehicle(t, V.color); obj.userData.show = true; car = { t, V, obj, since: performance.now(), real: RC.usable(V) }; if (!V.light) AS.registerCar(obj); sc.add(obj);
	}
	const settled = () => { const u = car.obj.userData; return !car.real || !!u.real && !u.hiWait || performance.now() - car.since > 15000; }; // no internet: the plain model has to do
	function frame(aspect, yaw, high, far) {
		const V = car.V, h = V.H * .48, half = Math.tan(eye.fov * Math.PI / 360), flat = Math.abs(Math.sin(yaw)) * V.L + Math.abs(Math.cos(yaw)) * V.W, w = Math.max(flat, V.L * .82) / 2, near = (Math.abs(Math.cos(yaw)) * V.L + Math.abs(Math.sin(yaw)) * V.W) / 2;
		const d = Math.max(w * .94 / (half * aspect), (V.H * .62 + Math.sin(high) * near) / half) * far + near * .6 * Math.cos(high), up = Math.cos(high);
		eye.aspect = aspect; eye.position.set(Math.sin(yaw) * up * d, h + Math.sin(high) * d, Math.cos(yaw) * up * d); eye.lookAt(0, h, 0); eye.updateProjectionMatrix(); spot.scale.set(V.W * 1.5, V.L * 1.22, 1);
	}
	function shot(to, W, H, k) { // draws the studio into a canvas of W x H on the page
		const r = c.renderer; r.getDrawingBufferSize(size); k = Math.min(k, size.x / W, size.y / H); const w = Math.floor(W * k), h = Math.floor(H * k); if (to.width !== w || to.height !== h) { to.width = w; to.height = h; }
		const pr = r.getPixelRatio(), ex = r.toneMappingExposure, rt = r.getRenderTarget(); r.toneMappingExposure = 1; r.setRenderTarget(null); r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true);
		r.render(sc, eye); to.getContext('2d').drawImage(r.domElement, 0, size.y - h, w, h, 0, 0, w, h);
		r.setScissorTest(false); r.setViewport(0, 0, size.x / pr, size.y / pr); r.toneMappingExposure = ex; r.setRenderTarget(rt);
	}

	// ---------------------------------------------------------------- pictures: the ready file, or a photo taken here
	const queue = [], photos = new Map();
	function picture(t, im) {
		const f = shot1(t), u = assetUrl(f), own = () => photo(t).then(q => { if (q) im.src = q; });
		if (u === f) own(); else { im.onerror = () => { im.onerror = null; own(); }; im.src = u; }
	}
	function photo(t) { if (!photos.has(t)) { const p = new Promise(ok => queue.push([t, ok])); photos.set(t, p); p.then(q => { if (!q) photos.delete(t); }); } return photos.get(t); }
	function snap() {
		if (!queue.length) return; const [t, ok] = queue[0]; studio(); bring(t); if (!settled() || performance.now() - car.since < 80) return; queue.shift();
		const e = document.createElement('canvas'); frame(16 / 9, .72, .17, .92); shot(e, 480, 270, 1); e.toBlob(b => ok(b && URL.createObjectURL(b)), 'image/webp', .86);
	}
	// once a frame while the shop is open
	function draw(time) {
		if (!list?.isConnected || !c.isOpen() || !list.querySelector('.cs')) { if (sc) leave(); return; }
		const dt = Math.min(.1, Math.max(0, time - last)); last = time;
		if (!view?.isConnected) { if (queue.length) snap(); else if (car) clear(); return; }
		const W = view.clientWidth, H = view.clientHeight; if (!W || !H) return;
		studio(); bring(at); view.wait.hidden = !car.real || !!car.obj.userData.real || performance.now() - car.since > 15000;
		if ((cam.idle += dt) > 1.2) cam.toYaw += dt * .3; const k = 1 - Math.exp(-dt * 12); cam.yaw += (cam.toYaw - cam.yaw) * k; cam.high += (cam.toHigh - cam.high) * k; cam.far += (cam.toFar - cam.far) * k;
		frame(W / H, cam.yaw, cam.high, cam.far); if (view.wait.hidden) shot(view, W, H, 2);
	}
	return { open, start, draw, photo, forSale, back() { if (!at || !c.isOpen() || !list?.querySelector('.csPage')) return false; wall0(); return true; } };
}
