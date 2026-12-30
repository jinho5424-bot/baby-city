// What the player has on him: six weapons in fixed places, the rest in the boot of any of his cars (one shared store, so nothing is lost with
// a car). S.weapons stays the list of everything owned; S.carry = six places (index in WEAPONS or null), S.stowed = the others. sync() sorts
// whatever arrives by any road into the first empty place, else into the boot, so shops, gifts and old saves need to know nothing of this.
// Fists, developer items and toys (free()) take no place. Holding the change button opens the wheel, a short press takes the next one.
import * as THREE from 'three';
import { WEAPONS, makeGun } from './models.js';
import * as DOORS from './cardoors.js';
import { lid, lidKeys, atFront, space, drop } from './cartrunk.js';

export const PLACES = 6;
export const free = i => { const w = WEAPONS[i]; return !i || !!(w.dev || w.season || w.cash); };
const HOLD = 190, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const GROUPS = [['rifle'], ['shotgun'], ['pistol'], ['smg'], ['sniper'], ['launcher'], ['throw'], ['melee']];

// c: { S, $, save, toast, fmt, game, scene, renderer, camera, registerGun, player(), weapon(i): with its parts, select(i), mouse, keys, pressed, pad: the gamepad, isTouch(), turn(dx, dy), cars, open(kind), isOpen(), close(), tone, door(shut), vibrate(ms), aim(piv, dir, far), hint(html) }
export function createArms(c) {
	const { S, game, mouse } = c;

	// ---------------------------------------------------------------- who is where
	let told = 0;
	function sync() {
		if (!Array.isArray(S.carry)) { // the first time: one of each kind, the best ones first
			const own = S.weapons.map((v, i) => v && !free(i) ? i : -1).filter(i => i > 0), best = L => L.sort((a, b) => (WEAPONS[b].limited ? 1e9 : WEAPONS[b].price) - (WEAPONS[a].limited ? 1e9 : WEAPONS[a].price)), took = own.length <= PLACES ? own : [];
			if (own.length > PLACES) { for (const g of GROUPS) { const b = best(own.filter(i => g.includes(WEAPONS[i].base)))[0]; if (b && took.length < PLACES) took.push(b); } for (const i of best([...own])) if (took.length < PLACES && !took.includes(i)) took.push(i); took.sort((a, b) => a - b); }
			S.carry = Array.from({ length: PLACES }, (_, k) => took[k] ?? null); S.stowed = own.filter(i => !took.includes(i)); if (S.stowed.length) S.armsNote = 1;
		}
		if (!Array.isArray(S.stowed)) S.stowed = [];
		const C = S.carry, seen = new Set(); C.length = PLACES;
		for (let k = 0; k < PLACES; k++) { const i = C[k]; if (i == null || !S.weapons[i] || free(i) || seen.has(i) || !WEAPONS[i]) C[k] = null; else seen.add(i); }
		if (S.stowed.some((i, n) => !S.weapons[i] || free(i) || seen.has(i) || S.stowed.indexOf(i) !== n)) S.stowed = S.stowed.filter((i, n) => S.weapons[i] && !free(i) && !seen.has(i) && S.stowed.indexOf(i) === n);
		let late = null; for (let i = 1; i < S.weapons.length; i++) if (S.weapons[i] && WEAPONS[i] && !free(i) && !seen.has(i) && !S.stowed.includes(i)) { const k = C.indexOf(null); if (k >= 0) { C[k] = i; seen.add(i); } else { S.stowed.push(i); late = late ? [late[0], late[1] + 1] : [WEAPONS[i].name, 0]; } }
		if (late && game.started && performance.now() - told > 500) { told = performance.now(); setTimeout(() => c.toast(`🎒 여섯 자루를 다 들고 있어서 ${late[0]}${late[1] ? ` 외 ${late[1]}자루` : ''}은(는) 트렁크에 넣었어요`), 1400); }
	}
	const extras = () => S.weapons.map((v, i) => v && i && free(i) && WEAPONS[i] ? i : -1).filter(i => i > 0);
	const places = () => { sync(); return [0, ...S.carry, ...extras()]; }; // as on the wheel and the number keys, null = an empty place
	const inHand = i => !!S.weapons[i] && (free(i) || (sync(), S.carry.includes(i)));
	const list = () => places().filter(i => i != null);
	function put(k) { sync(); const i = S.carry[k]; if (i == null) return; S.carry[k] = null; S.stowed.push(i); if (c.player().weapon === i) c.select(0); c.save(); }
	function take(i, k = -1) { // into place k, or the first empty one; false: all full
		sync(); if (!S.stowed.includes(i)) return false; if (k < 0) k = S.carry.indexOf(null); if (k < 0) return false; const was = S.carry[k]; S.stowed = S.stowed.filter(q => q !== i); S.carry[k] = i; if (was != null) { S.stowed.unshift(was); } c.select(i); c.save(); return true;
	}

	// ---------------------------------------------------------------- pictures: the real model from the side, as light metal, drawn once
	const bench = new Map(), pics = new Map(), PW = 288, PH = 120; let rt = null, pScene = null, pCam = null, buf = null;
	const model = i => { const t = WEAPONS[i].type; let g = bench.get(t); if (!g) { g = c.registerGun(makeGun(t), t); g.userData.shared = true; bench.set(t, g); } const A = g.userData.att, a = S.att?.[i] || []; if (A) for (const k in A) A[k].visible = a.includes(k); g.visible = true; return g; };
	const sign = (i, g) => { let s = (S.att?.[i] || []).join(); g.traverse(o => { if (o.isMesh) s += o.geometry.id + ','; }); return s; };
	const box = g => { const b = new THREE.Box3(), q = new THREE.Box3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(); g.updateMatrixWorld(true); I.copy(g.matrixWorld).invert(); g.traverse(o => { if (!o.isMesh || !vis(o, g)) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); b.union(q.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(I, o.matrixWorld))); }); return b; };
	const vis = (o, top) => { for (; o && o !== top; o = o.parent) if (!o.visible) return false; return true; };
	function draw(i) {
		const g = model(i), key = sign(i, g), had = pics.get(i); if (had?.key === key) return had.cv;
		if (!rt) {
			rt = new THREE.WebGLRenderTarget(PW * 2, PH * 2); buf = new Uint8Array(PW * PH * 16); pScene = new THREE.Scene(); pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -5, 5); pCam.position.set(3, 0, 0); pCam.up.set(0, 1, 0); pCam.lookAt(0, 0, 0);
			pScene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;void main(){vec3 q=normalize(n);if(!gl_FrontFacing)q=-q;float l=max(dot(q,normalize(vec3(-.35,.8,.5))),0.),r=pow(1.-abs(q.z),2.5);gl_FragColor=vec4(vec3(.30+.52*l+.30*r)*vec3(1.,.985,.94),1.);}' });
		}
		const parent = g.parent, at = [g.position.clone(), g.rotation.clone()], shot = new THREE.Group(); shot.add(g); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); const b = box(g), s = b.getSize(new THREE.Vector3()), m = b.getCenter(new THREE.Vector3()); g.position.set(-m.x, -m.y, -m.z); pScene.add(shot);
		const h = Math.max(s.y / 2, s.z / 2 * PH / PW) * 1.06 || .1; pCam.top = h; pCam.bottom = -h; pCam.right = h * PW / PH; pCam.left = -pCam.right; pCam.updateProjectionMatrix();
		const R = c.renderer, was = R.getRenderTarget(), col = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(), sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(pScene, pCam); R.readRenderTargetPixels(rt, 0, 0, PW * 2, PH * 2, buf); R.setRenderTarget(was); R.setClearColor(col, al); R.shadowMap.autoUpdate = sh;
		pScene.remove(shot); shot.remove(g); if (parent) parent.add(g); g.position.copy(at[0]); g.rotation.copy(at[1]);
		const cv = had?.cv || document.createElement('canvas'); cv.width = PW; cv.height = PH; const x = cv.getContext('2d'), im = x.createImageData(PW, PH), d = im.data; // four samples for each point: smooth edges
		for (let v = 0; v < PH; v++) for (let u = 0; u < PW; u++) { let a = 0, e = 0; for (let k = 0; k < 4; k++) { const o = (((PH - 1 - v) * 2 + (k >> 1)) * PW * 2 + u * 2 + (k & 1)) * 4; if (buf[o + 3] > 127) { a++; e += buf[o]; } } const o = (v * PW + u) * 4; if (a) { e /= a; d[o] = e; d[o + 1] = e * .985; d[o + 2] = e * .93; d[o + 3] = a * 63.75; } }
		x.putImageData(im, 0, 0); const dk = had?.dk || document.createElement('canvas'); dk.width = PW; dk.height = PH; const y = dk.getContext('2d'); y.drawImage(cv, 0, 0); y.globalCompositeOperation = 'source-atop'; y.fillStyle = 'rgba(20,19,12,.84)'; y.fillRect(0, 0, PW, PH); // on the gold of the chosen field
		pics.set(i, { key, cv, dk }); return cv;
	}
	const pic = i => { try { return draw(i); } catch (e) { console.warn('weapon picture', e); return null; } };

	// ---------------------------------------------------------------- the wheel
	const el = c.$('armsWheel'), cv = el.querySelector('canvas'); let on = false, stick = false, by = null, t0 = 0, dir = 1, pick = 0, ax = 0, ay = 0, L = [], shown = '', seen = 0, finger = null, size = 0;
	const angle = k => Math.PI / 2 + k * TAU / L.length; // fists at the bottom, then clockwise
	const at = (x, y) => { const a = Math.atan2(y, x) - Math.PI / 2; return ((Math.round(a / (TAU / L.length)) % L.length) + L.length) % L.length; };
	function open(sticky = false) {
		L = places(); on = true; stick = sticky; pick = Math.max(0, L.indexOf(c.player().weapon)); ax = ay = 0; shown = ''; el.hidden = false; el.classList.toggle('tap', sticky || c.isTouch()); mouse.right = false; c.tone(430, .05, 'sine', .05); c.vibrate(12); paint();
	}
	function shut(go) { if (!on) return; on = stick = false; el.hidden = true; by = null; finger = null; mouse.clicked = mouse.left = false; mouse.dx = mouse.dy = 0; if (go && L[pick] != null && L[pick] !== c.player().weapon) c.select(L[pick]); }
	function aimAt(x, y, far) { if (Math.hypot(x, y) < far) return; const k = at(x, y); if (k !== pick) { pick = k; c.tone(640, .025, 'square', .025); c.vibrate(4); } }
	const middle = () => { const r = cv.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
	// the finger that holds the button goes on choosing; let go without having moved and the wheel stays for a tap
	for (const btn of document.querySelectorAll('#pad [data-key="tab"]')) { // beside the shot on foot, behind ⋯ at the wheel
		const find = e => [...e.changedTouches].find(t => t.identifier === finger?.id);
		btn.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (!finger) finger = { id: t.identifier, x: t.clientX, y: t.clientY, far: 0 }; }, { passive: true });
		btn.addEventListener('touchmove', e => { const t = find(e); if (!t || !on) return; const [x, y] = c.turn(t.clientX - finger.x, t.clientY - finger.y); finger.far = Math.max(finger.far, Math.hypot(x, y)); aimAt(x, y, 24); }, { passive: true });
		for (const n of ['touchend', 'touchcancel']) btn.addEventListener(n, e => { const t = find(e); if (!t) return; const f = finger; finger = null; if (on) { if (f.far > 24) shut(n === 'touchend'); else { stick = true; el.classList.add('tap'); } } });
	}
	const tap = (X, Y) => { const [mx, my] = middle(), [x, y] = c.turn(X - mx, Y - my), r = Math.hypot(x, y); if (finger && r > size * .52) return; if (r < size * .19 || r > size * .52) { shut(false); return; } const k = at(x, y); if (L[k] == null) { pick = k; return; } pick = k; shut(true); };
	el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); const t = e.changedTouches[0]; tap(t.clientX, t.clientY); }, { passive: false });
	el.addEventListener('mousedown', e => { if (!c.isTouch() && stick) tap(e.clientX, e.clientY); });
	addEventListener('mousemove', e => { if (!on || mouse.locked || c.isTouch()) return; const [mx, my] = middle(); aimAt(e.clientX - mx, e.clientY - my, 30); });
	// every frame in which weapons can be used. true: the wheel has the hands
	function tick(inCar) {
		seen = performance.now(); sync(); const now = seen, P = c.pressed, pad = c.pad;
		if (!on && !by) {
			if (P.has('tab')) { by = 'tab'; dir = 1; t0 = now; }
			else if (!inCar) for (const [k, d] of [['q', -1], ['e', 1]]) if (P.has(k)) { if (pad.on) { by = k; dir = d; t0 = now; } else cycle(d); }
		}
		if (by && !on) { if (!c.keys.has(by)) { by = null; cycle(dir); } else if (now - t0 > HOLD) open(); }
		if (on) {
			for (let n = 1; n <= 10; n++) if (P.has(String(n % 10)) && L[n - 1] != null) { pick = n - 1; shut(true); return true; }
			if (P.has('x') || P.has('f')) { P.delete('x'); P.delete('f'); shut(false); return true; }
			const s = pad.look; if (s) aimAt(s[0], s[1], .45); else if (mouse.dx || mouse.dy) { ax += mouse.dx; ay += mouse.dy; const r = Math.hypot(ax, ay); if (r > 70) { ax *= 70 / r; ay *= 70 / r; } aimAt(ax, ay, 26); }
			mouse.dx = mouse.dy = 0; mouse.left = mouse.clicked = mouse.right = false;
			if (by && !finger && !stick && !c.keys.has(by)) { shut(true); return true; }
			paint(); return true;
		}
		return false;
	}
	function cycle(d) { const l = list(), k = l.indexOf(c.player().weapon); c.select(l[(k + d + l.length) % l.length]); }

	const ammo = i => { const w = WEAPONS[i], a = S.ammo[i]; return w.cash ? '내 돈' : w.cap ? w.base === 'throw' ? `${a.mag + a.res}개` : `${a.mag} / ${a.res}` : ''; };
	function paint() {
		const vw = innerWidth, vh = innerHeight, css = Math.min(vw, vh) * (Math.min(vw, vh) < 520 ? .94 : .74), px = Math.min(devicePixelRatio || 1, 2), key = [pick, css, L.join(), L.map(i => i != null && i ? ammo(i) + (pics.get(i)?.key || '') : '').join()].join('|');
		let fresh = false; for (const i of L) if (i && !pics.has(i)) { pic(i); fresh = true; break; } // one picture a frame
		if (key === shown && !fresh) { const i = L[Math.floor(performance.now() / 300) % L.length]; if (i) { const k = pics.get(i)?.key; pic(i); if (k !== pics.get(i)?.key) shown = ''; } return; } shown = key; size = css;
		const W = Math.round(css * px); if (cv.width !== W) { cv.width = cv.height = W; cv.style.width = cv.style.height = css + 'px'; } const x = cv.getContext('2d'), R = W / 2, r1 = R * .985, r0 = R * .42, n = L.length, st = TAU / n, gap = .012;
		x.clearRect(0, 0, W, W); x.save(); x.translate(R, R); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
		for (let k = 0; k < n; k++) {
			const a = angle(k), i = L[k], me = k === pick, now = i != null && i === c.player().weapon; x.beginPath(); x.arc(0, 0, r1 * (me ? 1 : .97), a - st / 2 + gap, a + st / 2 - gap); x.arc(0, 0, r0, a + st / 2 - gap * 2.2, a - st / 2 + gap * 2.2, true); x.closePath();
			const f = x.createRadialGradient(0, 0, r0, 0, 0, r1); if (me) { f.addColorStop(0, 'rgba(231,202,121,.50)'); f.addColorStop(1, 'rgba(231,202,121,.92)'); } else { f.addColorStop(0, 'rgba(10,18,16,.62)'); f.addColorStop(1, `rgba(18,31,28,${i == null ? .5 : .84})`); } x.fillStyle = f; x.fill();
			x.lineWidth = R * .006; x.strokeStyle = me ? '#fff3c9' : 'rgba(255,255,255,.14)'; x.stroke(); if (now) { x.beginPath(); x.arc(0, 0, r1 * .985, a - st / 2 + gap * 2, a + st / 2 - gap * 2); x.lineWidth = R * .018; x.strokeStyle = me ? '#1b1b14' : '#e7ca79'; x.stroke(); }
			const rm = (r0 + r1) / 2, cx = Math.cos(a) * rm, cy = Math.sin(a) * rm, room = Math.min((r1 - r0) * .92, 2 * rm * Math.sin(st / 2) * .9), ink = me ? '#14130c' : '#f0eee3';
			if (i == null) { x.strokeStyle = 'rgba(255,255,255,.22)'; x.setLineDash([R * .02, R * .018]); x.lineWidth = R * .006; x.beginPath(); x.arc(cx, cy, room * .2, 0, TAU); x.stroke(); x.setLineDash([]); continue; }
			const p = i ? pics.get(i)?.[me ? 'dk' : 'cv'] : null, w = room, h = w * PH / PW;
			if (p) { x.drawImage(p, cx - w / 2, cy - h / 2 - R * .03, w, h); }
			else if (!i) { fist(x, cx, cy - R * .01, room * .3, ink); }
			x.fillStyle = ink; const fs = clamp(room * .125, R * .042, R * .058); x.font = `800 ${fs}px system-ui`; const am = i ? ammo(i) : ''; if (am) x.fillText(am, cx, cy + h / 2 + R * .015); 
		}
		// the middle: what it is and what it can do
		x.beginPath(); x.arc(0, 0, r0 * .93, 0, TAU); x.fillStyle = 'rgba(10,18,16,.86)'; x.fill(); x.lineWidth = R * .006; x.strokeStyle = 'rgba(255,255,255,.16)'; x.stroke();
		const i = L[pick], w = i == null ? null : c.weapon(i), T = (s, y, f, col, max = r0 * 1.62) => { x.font = f; x.fillStyle = col; const m = x.measureText(s).width; x.save(); x.translate(0, y); if (m > max) x.scale(max / m, max / m); x.fillText(s, 0, 0); x.restore(); };
		if (!w) { T('비어 있어요', -R * .02, `800 ${R * .075}px system-ui`, '#c4cdbd'); T('트렁크나 총포사에서 채워요', R * .07, `600 ${R * .045}px system-ui`, '#9aa596'); }
		else {
			T(w.name, -R * .2, `900 ${R * .088}px system-ui`, '#f0e9cf'); T(i ? ammo(i) || (w.beam ? '무제한' : '근접무기') : '근접', -R * .1, `800 ${R * .066}px system-ui`, '#ecd79b');
			if (w.cash) T('누르고 있으면 돈이 날아가요', R * .05, `700 ${R * .046}px system-ui`, '#c4cdbd'); const B = w.cash ? [] : [['피해', clamp(w.dmg * (w.pellets || 1) / (w.proj ? 330 : 180), .04, 1)], ['연사', clamp(.08 / w.rate, .05, 1)], ['사거리', clamp(Math.sqrt(w.range / 260), .05, 1)]]; B.forEach(([s, v], k) => { const y = -R * .01 + k * R * .068, l = -r0 * .72; x.textAlign = 'left'; x.font = `700 ${R * .043}px system-ui`; x.fillStyle = '#c4cdbd'; x.fillText(s, l, y); x.textAlign = 'center'; x.fillStyle = '#ffffff22'; x.fillRect(l + R * .16, y - R * .012, r0 * 1.44 - R * .16, R * .022); x.fillStyle = '#e7ca79'; x.fillRect(l + R * .16, y - R * .012, (r0 * 1.44 - R * .16) * v, R * .022); });
			T(S.stowed.length ? `트렁크에 ${S.stowed.length}자루` : `${S.carry.filter(q => q != null).length} / ${PLACES}자루`, R * .235, `700 ${R * .045}px system-ui`, '#9fd7c9');
		}
		x.restore();
	}
	function fist(x, X, Y, r, ink) { x.save(); x.translate(X, Y); x.fillStyle = ink; const rr = (a, b, w, h, q) => { x.beginPath(); x.roundRect(a * r, b * r, w * r, h * r, q * r); x.fill(); }; for (let k = 0; k < 4; k++) rr(-.86 + k * .4, -.72 + Math.abs(k - 1.4) * .06, .36, .82, .16); rr(-.86, .0, 1.56, .74, .24); x.globalCompositeOperation = 'destination-out'; x.lineWidth = r * .06; x.beginPath(); x.moveTo(-.5 * r, .16 * r); x.lineTo(.62 * r, .16 * r); x.stroke(); x.globalCompositeOperation = 'source-over'; rr(-.3, .08, 1.12, .3, .15); rr(-.5, .8, 1.1, .3, .06); x.restore(); }

	// ---------------------------------------------------------------- the boot of a car
	let T = null, swap = null; // T: { c, k: how far the lid is up, to, box, guns }
	const own = q => q && q.ownIdx != null && !q.forSale && !q.wrecked && !q.V.bike && !q.V.light && !q.fly && Math.abs(q.vf || 0) < .4;
	function near(q) { // standing at the lid
		if (!own(q) || c.player().car) return false; const p = c.player().pos, n = Math.sin(q.a), k = Math.cos(q.a), dx = p.x - q.pos.x, dz = p.z - q.pos.z, x = dx * k - dz * n, z = (dx * n + dz * k) * (atFront(q.V) ? 1 : -1), h = q.V.L / 2; return Math.abs(x) < q.V.W / 2 + .35 && z > h - .3 && z < h + 1.5 && Math.abs(p.y - q.pos.y) < 1.4;
	}
	function lift(q) { finish(); T = { c: q, k: 0, to: 1, box: null, guns: [], when: performance.now(), high: 0 }; const u = q.obj.userData; if (lid(u)) { try { T.box = space(u); } catch (e) { console.warn('boot', e); } if (T.box) { u.real.add(T.box.group); lay(); } } c.door(false); c.open('trunk'); }
	function finish() { if (!T) return; const u = T.c.obj.userData; for (const g of T.guns) g.removeFromParent(); if (T.box) drop(T.box.group); for (const k of u.real ? lidKeys(u) : []) DOORS.setDoor(u, k, 0); c.player().model.visible = !c.player().car; if (T.lit) { const [l, p, i, d, k] = T.lit; l.position.copy(p); l.intensity = i; l.distance = d; l.color.copy(k); } T = null; }
	// everything in the store side by side on the floor, the long ones first, a second layer on top when it is full
	function lay() {
		if (!T?.box) return; for (const g of T.guns) g.removeFromParent(); T.guns = []; const F = T.box.floor, S_ = new THREE.Vector3(), all = S.stowed.map(i => { const g = model(i); g.removeFromParent(); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); const b = box(g); b.getSize(S_); return { g, b, l: S_.z, h: S_.y, w: S_.x }; }).sort((a, b) => b.l - a.l);
		const front = atFront(T.c.V), W = F.x1 - F.x0 - .04, rows = []; for (const o of all) { let r = rows.find(r => r.l + o.l + .05 <= W); if (!r) rows.push(r = { l: 0, h: 0, w: 0, list: [] }); r.list.push(o); r.l += o.l + .05; r.h = Math.max(r.h, o.h); r.w = Math.max(r.w, o.w); }
		let z = 0, y = 0, tall = 0; const deep = F.z1 - F.z0 - .06; for (const r of rows) { if (z && z + r.h > deep) { z = 0; y += tall + .004; tall = 0; if (y > .3) break; } let X = -Math.min(W, r.l - .05) / 2;
			for (const o of r.list) { const zc = front ? F.z1 - .03 - z - r.h / 2 : F.z0 + .03 + z + r.h / 2, m = o.b.getCenter(S_); // on its left side, the muzzle to the right
				const G = new THREE.Group(); G.add(o.g); o.g.position.set(-m.x, -m.y, -m.z); G.rotation.set(0, Math.PI / 2, 0); const H = new THREE.Group(); H.add(G); H.rotation.x = front ? Math.PI / 2 : -Math.PI / 2; H.position.set(X + o.l / 2, F.y + y + o.w / 2, zc); X += o.l + .05; T.box.group.parent.add(H); T.guns.push(H); H.traverse(q => { if (q.isMesh) q.castShadow = true; }); }
			z += r.h + .025; tall = Math.max(tall, r.w); }
		T.mark = S.stowed.join() + '|' + T.guns.length;
	}
	function frame(dt) { // the lid moves also while the window stops the town
		if (on && performance.now() - seen > 250) shut(false);
		if (S.armsNote && game.started && !c.isOpen() && !c.player()?.dead) { S.armsNote = 0; const n = S.stowed.length; if (n) setTimeout(() => { c.toast(`🎒 이제 무기는 여섯 자루까지 들어요. 나머지 ${n}자루는 내 차 트렁크에 있어요`); setTimeout(() => c.toast(c.isTouch() ? '무기 버튼을 꾹 누르면 원에서 골라요' : c.pad.on ? 'L1을 꾹 누르면 원에서 골라요' : 'TAB을 꾹 누르면 원에서 골라요'), 3600); }, 5000); c.save(); }
		if (!T) return; const q = T.c, u = q.obj.userData; if (T.to && !c.isOpen('trunk')) { T.to = 0; c.door(true); c.player().model.visible = !c.player().car; }
		if (!c.cars.includes(q) || q.wrecked || Math.abs(q.vf || 0) > 1) { const was = T.to; finish(); if (was && c.isOpen('trunk')) c.close(); return; }
		T.k = clamp(T.k + (T.to ? dt / .7 : -dt / .5), 0, 1); const e = T.k * T.k * (3 - 2 * T.k); for (const k of u.real ? lidKeys(u) : []) DOORS.setDoor(u, k, Math.max(e, .002)); if (T.box && !T.late && performance.now() - T.when > 1200) { T.late = true; lay(); } // models that have come meanwhile
		if (T.box?.lamp && c.night() > .08) { // at night one of the street lamps' lights is lent to the boot while the town stands still
			if (!T.lit) { const l = c.lamps.findLast(l => l.visible); if (l) T.lit = [l, l.position.clone(), l.intensity, l.distance, l.color.clone()]; } if (T.lit) { const l = T.lit[0], F = T.box.floor; l.position.set(T.box.lamp[0], F.y + T.box.lamp[1], (F.z0 + F.z1) / 2); T.box.group.parent.localToWorld(l.position); l.parent.worldToLocal(l.position); l.color.set(0xffe9cc); l.intensity = 1.5 * T.k; l.distance = 2.6; } }
		if (!T.k && !T.to) finish();
	}
	function look() { // the camera over the open boot, which lies in the free half of the screen
		if (!T || !c.isOpen('trunk')) return; const q = T.c, s = atFront(q.V) ? 1 : -1, F = T.box?.floor, z = F ? (F.z0 + F.z1) / 2 : s * (q.V.L / 2 - .3), y = F ? F.y : .7, V = THREE.Vector3, a = q.a + (s < 0 ? Math.PI : 0), piv = new V(q.pos.x + Math.sin(q.a) * z, q.pos.y + y, q.pos.z + Math.cos(q.a) * z), kind = lid(q.obj.userData)?.t, up = kind === 'gate' ? .44 : kind === 'front' ? .95 : .72, dir = new V(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)), far = kind === 'gate' || kind === 'barn' ? 2.5 : 2.05, C = c.camera, d = Math.max(1.3, Math.min(far, c.aim(piv.clone().addScaledVector(dir, 1), dir, far) + .8));
		c.player().model.visible = false; C.position.copy(piv).addScaledVector(dir, d); const wide = innerWidth > innerHeight, h = Math.tan(C.fov * Math.PI / 360) * d; C.lookAt(piv.add(new V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(wide ? h * C.aspect * .46 : 0)).add(new V(0, wide ? 0 : -h * .4, 0)));
	}

	// ---------------------------------------------------------------- the window: what is carried above, what is stored below
	const WHERE = { trunk: '트렁크', rack: '진열장', shop: '총포사 보관함' }; let where = 'trunk';
	function screen(box, at) {
		if (at !== where) swap = null; where = at; sync(); const n = S.carry.filter(i => i != null).length, shop = c.$('shop'); shop.classList.toggle('tnSide', at === 'trunk'); if (swap != null && !S.stowed.includes(swap)) swap = null;
		c.$('shopTitle').textContent = at === 'trunk' ? `🧳 트렁크 · ${T?.c.V.name || '내 차'}` : at === 'rack' ? '🔫 무기 진열장' : '🔫 맡긴 무기'; c.$('shopSub').textContent = at === 'trunk' ? '어느 내 차에서 열어도 같은 무기가 들어 있어요.' : '트렁크에 넣은 무기도 여기서 꺼낼 수 있어요.';
		const again = () => { if (T) lay(); c.open(c.kind()); };
		const head = t => { const h = document.createElement('div'); h.className = 'shopHead amHead'; h.textContent = t; box.append(h); return h; }, grid = () => { const g = document.createElement('div'); g.className = 'amGrid'; box.append(g); return g; };
		const card = (g, i, act, note) => {
			const b = document.createElement('button'); b.className = 'amCard'; if (i == null) { b.classList.add('none'); b.innerHTML = '<i></i><strong>빈자리</strong>'; b.disabled = true; g.append(b); return b; }
			const p = pic(i), k = document.createElement('canvas'); k.width = PW; k.height = PH; if (p) k.getContext('2d').drawImage(p, 0, 0); const s = document.createElement('strong'), m = document.createElement('small'); s.textContent = WEAPONS[i].name; m.textContent = ammo(i) || '근접무기'; b.append(k, s, m); if (note) { const e = document.createElement('em'); e.textContent = note; b.append(e); } b.onclick = () => { act(); c.tone(520, .06, 'square', .05); again(); }; g.append(b); return b;
		};
		head(swap != null ? `${WEAPONS[swap].name}와(과) 바꿀 무기를 고르세요` : `들고 있는 무기 ${n} / ${PLACES}`).classList.toggle('ask', swap != null);
		const A = grid(); A.classList.toggle('ask', swap != null); S.carry.forEach((i, k) => card(A, i, () => { if (swap != null) { take(swap, k); swap = null; } else put(k); }, swap != null ? '바꾸기' : '넣기'));
		if (swap != null) { const b = document.createElement('button'); b.className = 'btn ghost amBack'; b.textContent = '그만두기'; b.onclick = () => { swap = null; again(); }; box.append(b); }
		head(`${WHERE[at]}에 있는 무기 ${S.stowed.length}`); const B = grid(); for (const i of S.stowed) { const b = card(B, i, () => { if (!take(i)) swap = i; }, '꺼내기'); if (i === swap) b.classList.add('on'); }
		if (!S.stowed.length) { const p = document.createElement('p'); p.className = 'amNote'; p.textContent = '비어 있어요. 위의 무기를 누르면 여기에 넣어요.'; box.append(p); }
		const x = extras(); if (x.length) { const p = document.createElement('p'); p.className = 'amNote'; p.textContent = `자리를 차지하지 않는 것: ${x.map(i => WEAPONS[i].name).join(', ')}`; box.append(p); }
	}
	return { sync, tick, frame, look, near, lift, screen, inHand, places, list, cycle, take, put, pic, get open() { return on; }, stowed: i => (sync(), S.stowed.includes(i)), get count() { sync(); return S.stowed.length; }, get car() { return T?.c || null; }, wheel: { open, shut, tap, get pick() { return pick; }, get list() { return L; }, paint } };
}
