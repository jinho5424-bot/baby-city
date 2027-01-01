// The fitting room of the clothing shop: a preview you can turn, and every part of a character to change (custom.js, looks.js).
// Each of the characters keeps its own look in S.looks[body]; the admin glow is one setting for all of them, S.glow.
import * as THREE from 'three';
import * as AS from './assets.js';
import * as MD from './models.js';
import * as CU from './custom.js';
import { isSuit } from './suits.js';
import { ID as NANO, NAME as NANO_NAME } from './nanosuit.js';
import { assetUrl } from './offline.js';
import { season } from './xmaskit.js';

const SW = {
	top: ['#e9e6df', '#1f2328', '#b8393a', '#2f6fa8', '#3f8a5a', '#e3b23c', '#644c82', '#e07aa8'], bottom: ['#252c39', '#414e60', '#c8b48a', '#1b1b1b', '#5a6b4a', '#7a3030', '#e9e6df'], shoes: ['#f2f2f2', '#1b1715', '#b83030', '#2f6fa8', '#5a2e1a', '#e3b23c'],
	hair: ['#1c1a1e', '#55352c', '#92513a', '#d8b25c', '#c6c5c3', '#e07aa8', '#3a6fd8', '#4aa86a'], skin: ['#dcae90', '#c89270', '#b07a55', '#8a5a3a', '#65402a', '#45291a'], glow: ['#00e5ff', '#ff2bd6', '#39ff5a', '#ffd000', '#ff3b2f', '#7a5cff', '#ffffff'],
};
const TABS = [['who', '캐릭터'], ['color', '색'], ['body', '체형'], ['face', '얼굴'], ['worn', '액세서리'], ['suit', '⚡ 비행 슈트'], ['glow', '✨ 관리자']];

const RAID = { fort: '철옹을', tide: '너울을', wyrm: '이무쇠를', bell: '종지기를', midnight: '자정을' }; // the costumes of the raid bosses (boss.js)
const OWN_COL = { crown: '#e8c050', aviator: '#e8c050', studs: '#e8c050', bonnet: '#f2b9cf', horns: '#b3121a', halo: '#ffe08a', bottle: '#e8b22a', heart: '#d83a60', star: '#e8b22a', santa: '#b3121a', antler: '#7a4e2c', tree: '#e8c050' }; // what a thing looks best in at first
export function createFitting(c) { // c: { S, $, save, toast, renderer, scene, player(), isOpen(), has(key), how(key) }: has / how: is a reward won, and how to win it
	const { S } = c;
	let tab = 'who', view = null, box = null, wanted = -1, turn = .3, close = false, stopSave = 0;
	const body = () => S.avatar ?? 0, look = () => { const L = (S.looks ||= {})[body()] ||= {}; L.c ||= {}; L.s ||= {}; L.w ||= {}; return L; };
	const sup = () => !!(S.admin && S.superDev), own_ = k => k === 'santa' ? !!S.xmas?.won : RAID[k] ? k === 'fort' && !!S.boss?.suit || !!S.boss?.suits?.[k] : c.has(k), free = k => k === 'tree' ? !!S.xmas?.all : c.has(k), worn1 = () => c.suits?.().some(q => q.on) ? null /* metal of its own, not a costume */ : sup() && !isSuit(S.devSuit) && S.devSuit || S.eventSuit && own_(S.eventSuit) && S.eventSuit || null, code = () => CU.encode({ ...S.looks?.[body()], s: c.shaped(S.looks?.[body()]?.s) }, sup() ? S.glow : null, worn1());
	let sent = '', dirty = true, worn_ = null; const text = () => { if (dirty || worn_ !== worn1()) { sent = code(); dirty = false; worn_ = worn1(); } return sent; };
	const changed = () => { dirty = true; clearTimeout(stopSave); stopSave = setTimeout(c.save, 300); };
	const el = (t, cls, html, up) => { const e = document.createElement(t); if (cls) e.className = cls; if (html != null) e.innerHTML = html; up?.append(e); return e; };

	function open(list) {
		dirty = true;
		c.$('shopTitle').textContent = '옷가게 · 내 마음대로 꾸미기'; c.$('shopSub').textContent = '캐릭터마다 따로 꾸밀 수 있고, 저절로 저장돼요. 꾸미기는 모두 무료예요.';
		const root = el('div', 'fit', null, list), left = el('div', 'fitL', null, root); box = el('div', 'fitR', null, root);
		view = el('canvas', '', null, left); const row = el('div', 'fitB', null, left);
		const zoom = el('button', '', '', row), z = () => { zoom.textContent = close ? '🧍 전신' : '🔍 얼굴'; }; z(); zoom.onclick = () => { close = !close; z(); };
		el('button', '', '🎲 랜덤', row).onclick = () => { random(); changed(); draw_(); };
		el('button', '', '↺ 처음으로', row).onclick = () => { delete S.looks?.[body()]; changed(); draw_(); };
		view.onpointerdown = e => { view.setPointerCapture(e.pointerId); };
		view.onpointermove = e => { if (view.hasPointerCapture(e.pointerId)) turn += (document.body.classList.contains('rot90') ? e.movementY : document.body.classList.contains('rotm90') ? -e.movementY : e.movementX) * .012; };
		draw_();
	}
	function draw_() {
		const top = box.scrollTop, same = box.dataset.tab === tab; box.replaceChildren(); box.dataset.tab = tab;
		const bar = el('div', 'fitT', null, box); if (tab === 'glow' && !sup()) tab = 'who';
		for (const [k, t] of TABS) if (k !== 'glow' || sup()) { const b = el('button', k === tab ? 'on' : '', t, bar); b.onclick = () => { tab = k; if (k === 'face' && !close) c.$('shopList').querySelector('.fitB button').click(); draw_(); }; }
		({ who, color, body: () => { if (c.grown()) el('p', 'fitN', '먹고 운동해서 달라진 몸이 여기에 더해져요. 폰 > 능력치에서 끌 수 있어요.', box); sliders(CU.SHAPES.slice(0, CU.SHAPE_BODY)); }, face: () => sliders(CU.SHAPES.slice(CU.SHAPE_BODY)), worn, suit: suits, glow })[tab]();
		if (same) box.scrollTop = top;
	}
	// a row of colours: "original", swatches, and any colour from the picker
	function colours(name, now, list, set, orig = true) {
		const r = el('div', 'fitC', null, box); if (name) el('b', '', name, r);
		if (orig) { const b = el('button', now ? 'no' : 'no on', '원래', r); b.onclick = () => { set(null); changed(); draw_(); }; }
		for (const q of list) { const b = el('button', now === q ? 'on' : '', '', r); b.style.background = q; b.setAttribute('aria-label', `${name} ${q}`); b.onclick = () => { set(q); changed(); draw_(); }; }
		const own = now && !list.includes(now), l = el('label', own ? 'on' : '', '🎨', r), i = el('input', '', null, l); if (own) l.style.background = now; i.type = 'color'; i.value = now || list[0]; i.setAttribute('aria-label', `${name} 직접 고르기`);
		i.oninput = () => { set(i.value); l.style.background = i.value; changed(); }; i.onchange = () => { set(i.value); changed(); draw_(); };
	}
	function who() {
		const grid = el('div', 'charGrid', null, box);
		for (const i of AS.CITIZENS) {
			const on = i === body(), name = AS.PEOPLE_LABELS[i], b = el('button', on ? 'on' : '', `<img src="${assetUrl(`assets/mugs/${String(i).padStart(2, '0')}.webp`)}" alt="" loading="lazy">${on ? '지금 나' : name}`, grid);
			b.onclick = async () => {
				if (i === body()) { wanted = -1; return; }
				wanted = i; b.classList.add('busy'); const ok = await AS.ensureBody(i); b.classList.remove('busy');
				if (wanted !== i) return; // tapped someone else meanwhile
				wanted = -1; if (!ok) { c.toast('캐릭터를 받지 못했어요. 인터넷을 확인하고 다시 눌러 주세요'); return; }
				S.avatar = i; AS.wantAvatarIdx(c.player().model, i); changed(); if (c.isOpen() && box.isConnected) draw_();
			};
		}
	}
	function color() {
		const L = look(), can = me?.userData.rig ? AS.canDye(me) : null;
		for (const [k, n] of CU.PARTS) {
			if (can && !can[k]) { if (k !== 'shoes') el('p', 'fitN', k === 'hair' ? '이 캐릭터는 머리색을 바꿀 수 없어요.' : `이 캐릭터는 ${n} 색을 바꿀 수 없어요.`, box); continue; }
			colours(n, L.c[k], SW[k], v => { if (v) look().c[k] = v; else delete look().c[k]; });
		}
	}
	function sliders(list) {
		for (const [k, n] of list) {
			const r = el('label', 'fitS', `<b>${n}</b>`, box), i = el('input', '', null, r); i.type = 'range'; i.min = -1; i.max = 1; i.step = .1; i.value = look().s[k] || 0;
			i.oninput = () => { const v = Math.round(i.value * 10) / 10; if (v) look().s[k] = v; else delete look().s[k]; changed(); }; i.ondblclick = () => { i.value = 0; i.oninput(); };
		}
	}
	function worn() {
		const EV = CU.SUITS.filter(([k, , , , ev]) => ev && (k !== 'santa' || own_(k) || season())), won = EV.filter(([k]) => own_(k)); // limited costumes: won, not bought
		el('div', 'shopHead', '한정판 코스튬', box);
		if (won.length) { const q = el('div', 'fitP', null, box), on = won.some(([k]) => k === S.eventSuit); el('button', on ? '' : 'on', '벗기', q).onclick = () => { S.eventSuit = null; changed(); draw_(); }; for (const [k, n] of won) el('button', S.eventSuit === k ? 'on' : '', n, q).onclick = () => { S.eventSuit = k; changed(); draw_(); }; }
		for (const [k, n] of EV) if (!own_(k)) el('p', 'fitN', `🔒 ${n} · ${k === 'santa' ? '크리스마스 레이스를 제한 시간 안에 완주하면' : RAID[k] ? `보스 레이드에서 ${RAID[k]} 처음 이기면` : c.how(k)} 받아요.`, box);
		if (season()) { const q = el('div', 'fitP', null, box); el('button', '', '🎅 산타 옷 한 벌 입기', q).onclick = () => { const L = look(); L.c.top = L.c.bottom = '#a80f18'; L.c.shoes = '#1b1715'; L.w.hat = ['santa', '#b3121a']; L.w.chin = ['beard', '#f4f1ec']; changed(); draw_(); }; }
		for (const [k, n, T, d] of CU.WORN) {
			const now = look().w[k]; el('div', 'shopHead', n, box); const r = el('div', 'fitP', null, box);
			el('button', now ? '' : 'on', '없음', r).onclick = () => { delete look().w[k]; changed(); draw_(); };
			for (const [id, name] of T) { const got = free(id); el('button', now?.[0] === id ? 'on' : '', got ? name : `🔒 ${name}`, r).onclick = () => { if (!got) { c.toast(`🔒 ${name} · ${id === 'tree' ? '크리스마스 선물 상자 30개를 모두 찾으면' : c.how(id)} 받아요`); return; } look().w[k] = [id, OWN_COL[id] || (OWN_COL[now?.[0]] ? d : now?.[1] || d)]; changed(); draw_(); }; }
			if (now) colours('', now[1], ['#16171a', '#e9e6df', '#b03030', '#24324a', '#3f8a5a', '#e8c050', '#e07aa8'], v => { look().w[k] = [now[0], v]; }, false);
		}
	}
	function suits() {
		el('p', 'fitN', '입으면 하늘을 날고 번개를 쏠 수 있어요. 차에서 내려 밖에 있을 때 써요.', box);
		for (const q of c.suits()) { el('div', 'shopHead', `⚡ ${q.name}`, box); el('p', 'fitN', q.have ? '가지고 있어요. 폰의 ⚡ 앱이나 U 키로도 입고 벗어요.' : q.note, box); const r = el('div', 'fitP', null, box); el('button', q.on ? 'on' : '', q.have ? q.on ? '벗기' : '입기' : `${c.money(q.price)}에 사기`, r).onclick = () => { if (q.have) c.wearSuit(q.id); else c.buySuit(q.id); dirty = true; draw_(); }; }
	}
	function glow() {
		const G = (S.glow ||= { on: false, mode: 'steady', color: '#00e5ff' });
		el('p', 'fitN', '관리자만 입을 수 있어요. 어떤 캐릭터로 바꿔도 계속 빛나고, 온라인에서 다른 사람에게도 보여요.', box);
		const r = el('div', 'fitP', null, box); el('button', G.on ? '' : 'on', '끄기', r).onclick = () => { G.on = false; changed(); draw_(); };
		for (const [k, n] of CU.GLOWS) el('button', G.on && G.mode === k ? 'on' : '', n, r).onclick = () => { G.on = true; G.mode = k; changed(); draw_(); };
		el('div', 'shopHead', '코스튬', box); const q = el('div', 'fitP', null, box); el('button', S.devSuit ? '' : 'on', '벗기', q).onclick = () => { S.devSuit = null; changed(); draw_(); };
		for (const [k, n, , , ev] of CU.SUITS) if (!ev) el('button', S.devSuit === k ? 'on' : '', n, q).onclick = () => { S.devSuit = k; changed(); draw_(); };
		el('button', S.devSuit === NANO ? 'on' : '', `⚡ ${NANO_NAME} (베타)`, q).onclick = () => { S.devSuit = NANO; changed(); draw_(); };
		if (!G.on) return;
		if (G.mode !== 'rainbow') colours('빛 색', G.color, SW.glow, v => { G.color = v; }, false);
		el('div', 'shopHead', '빛나는 곳', box); const p = el('div', 'fitP', null, box);
		for (const [k, n] of CU.PARTS) if (CU.GLOW_PARTS.includes(k)) el('button', G[k] === false ? '' : 'on', n, p).onclick = () => { G[k] = G[k] === false; changed(); draw_(); };
	}
	function random() {
		const L = look(), pick = a => a[Math.random() * a.length | 0], maybe = q => Math.random() < q; L.c = {}; L.s = {}; L.w = {};
		for (const k of ['top', 'bottom', 'shoes', 'hair']) if (maybe(.75)) L.c[k] = pick(SW[k]);
		for (const [k] of CU.SHAPES) { const v = Math.round((Math.random() + Math.random() - 1) * 8) / 10; if (v) L.s[k] = v; }
		for (const [k, , T, d] of CU.WORN) if (k !== 'chin' && maybe(.4)) { const id = pick(T.filter(q => free(q[0])))[0]; L.w[k] = [id, maybe(.5) ? OWN_COL[id] || d : pick(SW.top)]; }
	}

	// ---------------------------------------------------------------- preview: drawn by the game's own renderer just before the game picture, then copied
	let me = null, sc = null, cam = null; const size = new THREE.Vector2(), own = { };
	function draw(time) {
		if (!view?.isConnected || !c.isOpen()) return;
		if (!sc) {
			sc = new THREE.Scene(); sc.background = new THREE.Color(0x39434a); cam = new THREE.PerspectiveCamera(24, 1, .05, 20);
			sc.add(new THREE.HemisphereLight(0xffffff, 0x6a6660, 1.6)); for (const [x, y, z, i] of [[1.5, 2.6, 3, 2.4], [-3, 2, -2, 1.6]]) { const d = new THREE.DirectionalLight(0xffffff, i); d.position.set(x, y, z); sc.add(d, d.target); }
			const f = new THREE.Mesh(new THREE.CylinderGeometry(.55, .58, .06, 48), new THREE.MeshStandardMaterial({ color: 0x22282c, roughness: .4 })); f.position.y = -.03; sc.add(f);
			me = MD.makeHuman({}); me.userData.indoor = true; sc.add(me);
		}
		const had = me.userData.rig; AS.wantAvatarIdx(me, body(), true); if (!me.userData.rig) return;
		if (had !== me.userData.rig && tab === 'color') draw_(); // only now is it known which colours this body can change
		const p = { k: 0, run: 0, aim: 0, near: true }; me.rotation.y = turn; if (!AS.motion(me, p, own)) { MD.poseHuman(me, { t: 0, k: 0, run: 0, aim: 0 }); AS.syncAvatar(me); }
		CU.put(me, text(), sup(), time, AS);
		const r = c.renderer, W = view.clientWidth, H = view.clientHeight; if (!W || !H) return;
		r.getDrawingBufferSize(size); const k = Math.min(2, devicePixelRatio, size.x / W, size.y / H), w = Math.floor(W * k), h = Math.floor(H * k); if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
		sc.environment = c.scene.environment; sc.environmentIntensity = .5;
		const tall = me.scale.y, y = close ? 1.63 * tall : .9 * tall, fit = Math.tan(cam.fov * Math.PI / 360); cam.aspect = W / H; const d = close ? Math.max(.21, .17 / cam.aspect) / fit : Math.max(1.06, .5 / cam.aspect) * tall / fit; cam.position.set(0, y, d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
		const pr = r.getPixelRatio(), ex = r.toneMappingExposure; r.toneMappingExposure = 1; r.setRenderTarget(null); r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true);
		r.render(sc, cam);
		view.getContext('2d').drawImage(r.domElement, 0, size.y - h, w, h, 0, 0, w, h);
		r.setScissorTest(false); r.setViewport(0, 0, size.x / pr, size.y / pr); r.toneMappingExposure = ex;
	}
	// the text for other players: once a second is enough
	let n = 0; const net = () => (n++ % 12 ? undefined : text());
	return { open, draw, text, net, refresh: () => { dirty = true; } };
}
