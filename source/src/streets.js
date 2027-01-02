// What makes each neighbourhood look like itself: shop signs for the floors above (the same tenants you find inside), billboards,
// banners, posters, worn asphalt, wires, balconies, and the clutter on the pavement. Every sign in town is one texture and every
// stain another, merged per 120 m block, so a whole street of them is two draws.
import { POLITICS } from './politics.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plan, seedOf } from './floorplan.js';
import { createClutter, boxOf } from './clutter.js';
import { STATIONS } from './land.js';

// walls and pavement per kind of lot
export const LOOK = {
	commercial: { walls: ['#c9785a', '#d8a860', '#a8605a', '#c8b088', '#8a9a88', '#b88a9a'], walk: 0xeac4a4 },
	market: { walls: ['#b39a71', '#a5705a', '#c8b48a'], walk: 0xe6d6b8 },
	mall: { walls: ['#b86a78', '#5a9a92', '#c09858'], walk: 0xe4d4c4 },
	homes: { walls: ['#e6d8bc', '#d8b494', '#c8ccb4', '#e8e0d0', '#cfa88c', '#b8c4c4'], walk: 0xdcd8cc },
	home: { walk: 0xdcd8cc },
	apartments: { walk: 0xe2e2da },
	downtown: { walls: ['#a8a8a6', '#8a94a0', '#b8b0a4', '#70808c'], walk: 0xb4bac2 },
	hotel: { walk: 0xf0d0ac },
	civic: { walk: 0xd6d8d4 },
	industrial: { walls: ['#7b8a8f', '#8f7b6a', '#6d7a6a'], walk: 0x98948c },
	port: { walk: 0xa4a8a8 }, harbor: { walk: 0xa8a8a4 },
	school: { walk: 0xe8d0a0 }, park: { walk: 0xd2d8c4 }, woods: { walk: 0xccd4bc }, beach: { walk: 0xeadcb8 },
};

const FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", Pretendard, sans-serif';
const HUES = ['#c8281e', '#1d5fae', '#1d7a46', '#d88a12', '#6a2a8a', '#12343f', '#b8265e', '#f2c21a', '#f4f1e8', '#20242a'];
const inkOn = c => ['#f2c21a', '#f4f1e8'].includes(c) ? '#1d1a16' : '#fffdf4';
const hashText = t => { let h = 7; for (const ch of t) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h; };
function fit(g, text, x, y, w, h, weight = 900) { let f = h; g.font = `${weight} ${f}px ${FONT}`; const m = g.measureText(text).width; if (m > w) f *= w / m; g.font = `${weight} ${f}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); }
// shelf-packed canvas atlas; get(key) → [u0, v0, u1, v1]
function atlas(size, list) {
	const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), uv = {}; let x = 0, y = 0, row = 0;
	for (const [key, w, h, draw] of [...list].sort((a, b) => b[2] - a[2])) {
		if (x + w + 4 > size) { x = 0; y += row + 4; row = 0; } if (y + h > size) { console.warn('atlas full', key); continue; }
		g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(g, w, h); g.restore();
		uv[key] = [(x + 1) / size, 1 - (y + h - 1) / size, (x + w - 1) / size, 1 - (y + 1) / size]; x += w + 4; row = Math.max(row, h);
	}
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, uv };
}
const board = (bg, fg, text, sub) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = fg; fit(g, text, w / 2, h * (sub ? .4 : .53), w * .86, h * (sub ? .42 : .62)); if (sub) fit(g, sub, w / 2, h * .78, w * .8, h * .2, 700); };
const tall = (bg, fg, text) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = fg; const s = [...text], q = Math.min(w * .78, (h - 16) / s.length); s.forEach((t, i) => fit(g, t, w / 2, h / 2 + (i - (s.length - 1) / 2) * q, w * .8, q * .88)); };
const ADS = [ // [headline, line, colours, picture]
	['응애콜라', '한 모금에 시원하게', ['#7a0a10', '#e8202a'], 'drops'], ['응애24', '24시간 언제나 가까이', ['#0a3a22', '#1d9a56'], 'sun'], ['응애은행', '돈 찾을 땐 가까운 응애은행', ['#0a1a3a', '#2a6ad0'], 'bars'], ['HARBOR MOTORS', '바람보다 먼저', ['#101216', '#5a6472'], 'road'],
	['응애폰', '서울 응애폰 매장에서 만나요', ['#1a0a3a', '#8a3ad0'], 'rings'], ['수산시장', '오늘 잡아 오늘 팝니다', ['#06283a', '#1a9ab8'], 'waves'], ['오락실', '볼링도 스크린 골프도 한 판 $20', ['#0a0a22', '#d02a8a'], 'stars'], ['국제선 터미널', '비행기 타고 떠나는 여행', ['#1a4a8a', '#8ac8f0'], 'sun'],
];
const adArt = { drops: (g, w, h) => { for (let i = 0; i < 40; i++) { g.globalAlpha = .12 + i % 5 * .05; g.beginPath(); g.arc(i * 97 % w, i * 61 % h, 4 + i * 7 % 22, 0, 7); g.fill(); } }, sun: (g, w, h) => { g.globalAlpha = .25; for (let i = 5; i; i--) { g.beginPath(); g.arc(w * .82, h * .3, i * h * .13, 0, 7); g.fill(); } }, bars: (g, w, h) => { g.globalAlpha = .28; for (let i = 0; i < 12; i++) g.fillRect(w * .06 + i * w * .075, h - (i + 2) * h * .06, w * .05, h); }, road: (g, w, h) => { g.globalAlpha = .3; g.beginPath(); g.moveTo(w * .46, h * .35); g.lineTo(w * .54, h * .35); g.lineTo(w * .95, h); g.lineTo(w * .05, h); g.fill(); }, rings: (g, w, h) => { g.globalAlpha = .3; g.strokeStyle = g.fillStyle; g.lineWidth = 5; for (let i = 1; i < 9; i++) { g.beginPath(); g.arc(w * .85, h * .75, i * h * .11, 0, 7); g.stroke(); } }, waves: (g, w, h) => { g.globalAlpha = .22; for (let r = 0; r < 5; r++) { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (.55 + r * .1) + Math.sin(x * .03 + r * 2) * h * .05); g.lineTo(w, h); g.fill(); } }, stars: (g, w, h) => { for (let i = 0; i < 110; i++) { g.globalAlpha = .3 + i % 6 * .1; g.fillRect(i * 131 % w, i * 79 % h, 1.5 + i % 3, 1.5 + i % 3); } } };
const ad = ([t, s, [a, b], art]) => (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.save(); adArt[art](g, w, h); g.restore(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 10; fit(g, t, w / 2, h * .43, w * .86, h * .3); fit(g, s, w / 2, h * .73, w * .8, h * .12, 700); };
const BANNERS = [...POLITICS.map(([say, who, bg]) => [`${say}  ${who}`, bg]), ['안전 운전! 어린이가 먼저', '#1d7a46'], ['쓰레기를 버리지 맙시다', '#f4f1e8']];
const MENUS = [['오늘의 메뉴', '국밥 · 냉면'], ['커피', '아메리카노 $4'], ['1+1', '오늘만!'], ['생맥주', '시원하게 한 잔'], ['점심 특선', '11시–2시'], ['영업중', '어서 오세요']];
const POSTERS = [['LIVE', '#1a1a2a', '#ff4a8a'], ['영화제', '#e8c23a', '#20202a'], ['전시', '#e8e4da', '#b8281e'], ['구인', '#f4f1e8', '#1d5fae'], ['춤 배우기', '#c83a6a', '#fff4e0'], ['실종견', '#fbfbf4', '#20242a']];
const NAMES = ['수학학원', '당구장', '바른치과', '스터디카페', 'PC방', '원룸', '태권도', '노래방', '한의원', '미용실', '부동산', '헬스장', '피아노학원', '2층카페', '법무사'];

// stains, cracks and paint on the ground and walls (transparent)
function blot(g, w, h, color, n, seed, spread = .36) { for (let i = 0; i < n; i++) { const a = i * 2.399 + seed, r = Math.sqrt(i / n) * w * spread, x = w / 2 + Math.cos(a) * r * (1 + .3 * Math.sin(i * seed)), y = h / 2 + Math.sin(a) * r, s = w * (.05 + (i * 37 % 11) / 90), q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); } }
const crack = (g, x, y, a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < l; i++) { a += Math.sin(i * 7.3 + x) * .5; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); if (i % 5 === 3 && w > 1) { const p = [x, y]; g.stroke(); crack(g, x, y, a + (i % 2 ? .9 : -.9), l * .4 | 0, w * .6); g.lineWidth = w; g.beginPath(); g.moveTo(...p); } } g.stroke(); };
const GRIME = [
	['oil', 192, 192, (g, w, h) => blot(g, w, h, 'rgba(14,13,12,.34)', 26, 1.7)], ['damp', 192, 192, (g, w, h) => blot(g, w, h, 'rgba(38,36,32,.2)', 30, 4.1, .4)], ['rust', 128, 192, (g, w, h) => { for (let i = 0; i < 14; i++) { const x = w * .15 + i * 37 % 100 / 100 * w * .7, l = h * (.35 + i * 13 % 7 / 11), q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(116,58,24,.4)'); q.addColorStop(1, 'rgba(116,58,24,0)'); g.fillStyle = q; g.fillRect(x, 0, 3 + i % 4 * 3, l); } }],
	['streak', 128, 192, (g, w, h) => { for (let i = 0; i < 20; i++) { const x = i * 53 % 100 / 100 * w * .9 + 4, l = h * (.4 + i * 17 % 9 / 15), q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(34,32,28,.26)'); q.addColorStop(1, 'rgba(34,32,28,0)'); g.fillStyle = q; g.fillRect(x, 0, 2 + i % 4 * 3, l); } }],
	['crack', 256, 256, (g, w, h) => { g.strokeStyle = 'rgba(16,16,16,.62)'; g.lineCap = 'round'; crack(g, 20, h * .5, .1, 24, 2.6); crack(g, w * .5, h * .5, 1.5, 11, 1.8); }], ['crack2', 256, 256, (g, w, h) => { g.strokeStyle = 'rgba(16,16,16,.55)'; g.lineCap = 'round'; for (let i = 0; i < 5; i++) crack(g, w / 2, h / 2, i * 1.26, 12, 2); }],
	['patch', 256, 160, (g, w, h) => { g.fillStyle = 'rgba(24,24,26,.5)'; g.fillRect(8, 8, w - 16, h - 16); g.strokeStyle = 'rgba(8,8,8,.7)'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); }],
	['manhole', 128, 128, (g, w, h) => { g.translate(w / 2, h / 2); g.fillStyle = '#3c3c3a'; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); g.strokeStyle = '#1c1c1b'; g.lineWidth = 5; for (const r of [57, 44, 20]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.lineWidth = 3; for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(22, 0); g.lineTo(42, 0); g.stroke(); } }],
	['drain', 128, 64, (g, w, h) => { g.fillStyle = '#4a4a48'; g.fillRect(2, 2, w - 4, h - 4); g.fillStyle = '#0c0c0c'; for (let i = 0; i < 9; i++) g.fillRect(9 + i * 12.6, 9, 7, h - 18); }],
	['skid', 256, 64, (g, w, h) => { for (const y of [14, 46]) { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(10,10,10,0)'); q.addColorStop(.3, 'rgba(10,10,10,.5)'); q.addColorStop(1, 'rgba(10,10,10,.1)'); g.fillStyle = q; g.fillRect(0, y - 6, w, 12); } }],
	['gum', 192, 192, (g, w, h) => { for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(40,38,36,${.2 + i % 4 * .08})`; g.beginPath(); g.ellipse(8 + i * 71 % (w - 16), 8 + i * 43 % (h - 16), 1.6 + i % 3, 1.4 + i % 2, i, 0, 7); g.fill(); } }],
	['fallen', 256, 256, (g, w, h) => { for (let i = 0; i < 90; i++) { g.save(); g.translate(w / 2 + Math.cos(i * 2.4) * Math.sqrt(i / 90) * w * .46, h / 2 + Math.sin(i * 2.4) * Math.sqrt(i / 90) * h * .46); g.rotate(i * 1.7); g.fillStyle = ['#a86a24', '#8a5020', '#c09636', '#6a6a2c', '#9a7a30'][i % 5]; g.beginPath(); g.ellipse(0, 0, 6, 3, 0, 0, 7); g.fill(); g.restore(); } }],
	['zone', 256, 128, (g, w, h) => { g.globalAlpha = .85; g.fillStyle = '#f2d23a'; fit(g, '어린이 보호구역', w / 2, h * .28, w * .94, h * .4); fit(g, '30', w / 2, h * .74, w * .5, h * .5); }],
	['bus', 192, 192, (g, w, h) => { g.globalAlpha = .75; g.fillStyle = '#5aa0e0'; fit(g, '버스', w / 2, h / 2, w * .9, h * .6); }],
	['tag0', 256, 128, (g, w, h) => { g.lineJoin = 'round'; g.font = `900 italic 74px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#141418'; g.strokeText('EUNG', w / 2, h / 2); g.fillStyle = '#4ad0c8'; g.fillText('EUNG', w / 2, h / 2); }], ['tag1', 256, 128, (g, w, h) => { g.lineJoin = 'round'; g.font = `900 italic 66px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#f4f0e0'; g.strokeText('자유다', w / 2, h / 2); g.fillStyle = '#d8285a'; g.fillText('자유다', w / 2, h / 2); }],
	['tag2', 192, 128, (g, w, h) => { g.strokeStyle = '#2a2a30'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 40; i++) g.lineTo(18 + i * 4, h / 2 + Math.sin(i * .9) * 34 * Math.cos(i * .13)); g.stroke(); }],
];

export function dressCity({ B, boxAt, addInst, solid, rnd, RX, RZ, ROAD, CURB }, world, scene) {
	const clutter = createClutter(), pick = a => a[(rnd() * a.length) | 0], range = (a, b) => a + rnd() * (b - a);
	const signs = {}, grime = {};
	const A = atlas(2048, [
		...NAMES.flatMap(t => { const c = HUES[hashText(t) % HUES.length], i = inkOn(c); return [['h:' + t, 256, 56, board(c, i, t)], ['v:' + t, 64, 232, tall(c, i, t)]]; }),
		...ADS.map((q, i) => ['ad' + i, 512, 288, ad(q)]), ...BANNERS.map(([t, c], i) => ['ban' + i, 512, 60, board(c, inkOn(c), t)]),
		...MENUS.map(([t, s], i) => ['menu' + i, 112, 184, (g, w, h) => { const c = HUES[i]; g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = inkOn(c); fit(g, t, w / 2, h * .3, w * .86, h * .24); fit(g, s, w / 2, h * .58, w * .86, h * .12, 700); g.globalAlpha = .7; g.fillRect(w * .15, h * .74, w * .7, 3); g.fillRect(w * .25, h * .82, w * .5, 3); }]),
		...POSTERS.map(([t, b, f], i) => ['post' + i, 96, 132, (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = f; g.globalAlpha = .35; g.beginPath(); g.arc(w * .5, h * .62, w * .32, 0, 7); g.fill(); g.globalAlpha = 1; fit(g, t, w / 2, h * .2, w * .84, h * .22); for (let k = 0; k < 3; k++) g.fillRect(w * .15, h * (.86 + k * .035), w * (.7 - k * .15), 2); }]),
		['stop', 128, 200, (g, w, h) => { g.fillStyle = '#1d5fae'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; fit(g, '버스', w / 2, h * .17, w * .7, h * .16); g.fillStyle = '#f4f6f4'; g.fillRect(8, h * .3, w - 16, h * .64); g.fillStyle = '#20242a'; ['101 시청', '7 해변', '24 부두', '330 도심'].forEach((t, i) => fit(g, t, w / 2, h * (.4 + i * .14), w * .76, h * .085, 700)); }],
		['bulb', 12, 12, (g, w, h) => { g.fillStyle = '#ffd890'; g.fillRect(0, 0, w, h); }], ['neonA', 12, 12, (g, w, h) => { g.fillStyle = '#3ad0ff'; g.fillRect(0, 0, w, h); }], ['neonB', 12, 12, (g, w, h) => { g.fillStyle = '#ff4aa0'; g.fillRect(0, 0, w, h); }], ['neonC', 12, 12, (g, w, h) => { g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, w, h); }],
	]), G = atlas(1024, GRIME);

	// a textured quad: centre, facing ry (0 = +z), or flat on the ground turned by ry
	function quad(store, uvs, key, x, y, z, w, h, ry = 0, flat = false) {
		const q = uvs[key]; if (!q) return; const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, i % 2 ? q[2] : q[0], i < 2 ? q[3] : q[1]);
		if (flat) g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x, y, z); (store[Math.floor(x / 120) + ',' + Math.floor(z / 120)] ||= []).push(g);
	}
	const sign = (key, x, y, z, w, h, ry) => quad(signs, A.uv, key, x, y, z, w, h, ry), stain = (key, x, y, z, w, h, ry) => quad(grime, G.uv, key, x, y, z, w, h, ry), floor = (key, x, z, w, h, ry = 0, road = false) => quad(grime, G.uv, key, x, (road ? .006 : CURB + .022) + rnd() * .003, z, w, h, ry, true);
	const cube = (key, x, y, z, w, h, d) => { for (let i = 0; i < 4; i++) sign(key, x + [0, w / 2, 0, -w / 2][i], y, z + [d / 2, 0, -d / 2, 0][i], i % 2 ? d : w, h, i * Math.PI / 2); };

	// ---- room to put things: away from doors, pick-up points and whatever already stands there
	const grid = new Map(), cellOf = v => Math.floor(v / 8);
	const block = s => { for (let i = cellOf(s.x0 - 1); i <= cellOf(s.x1 + 1); i++) for (let j = cellOf(s.z0 - 1); j <= cellOf(s.z1 + 1); j++) { const k = i * 1000 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } };
	world.solids.forEach(block);
	const clear = []; for (const b of world.buildings) clear.push([b.door.x, b.door.z, 2.3]); for (const s of STATIONS) clear.push([s.x, s.z, 1.8]); for (const k in world.pois) if (world.pois[k]?.x != null) clear.push([world.pois[k].x, world.pois[k].z, 3]);
	for (const L of world.lots) { clear.push([(L.x0 + L.x1) / 2, L.z1 + 1.5, 2.6], [L.x0 + 4, L.z1 + 1.6, 2], [L.x1 - 4, L.z1 + 1.6, 2]); if (L.special === 'dealer') clear.push([L.x0 + 18, L.z0 + 27, 19]); if (L.special === 'gas') clear.push([L.x0 + 15, L.z0 + 21, 14]); if (L.special === 'range') clear.push([L.x0 + 31, L.z0 + 16, 15]); }
	const free = (x, z, r) => !clear.some(c => { const a = c[0] - x, b = c[1] - z, q = c[2] + r * .5; return a < q && a > -q && b < q && b > -q && a * a + b * b < q * q; }) && !(grid.get(cellOf(x) * 1000 + cellOf(z)) || []).some(s => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r);
	// put(kind): returns false when the spot is taken. Only pieces with a collision box block people and cars.
	function put(kind, x, z, ry = 0, s = 1, tint, r = null) {
		const b = boxOf(kind), q = r ?? (b ? Math.max(b[0], b[1]) * s : .3); if (!free(x, z, q)) return false;
		clutter.add(kind, x, CURB, z, ry, s, tint);
		if (b) { const c = Math.abs(Math.cos(ry)), n = Math.abs(Math.sin(ry)), hx = (b[0] * c + b[1] * n) * s, hz = (b[0] * n + b[1] * c) * s; block(solid(x - hx, z - hz, x + hx, z + hz, b[2] * s, 'prop')); } else block({ x0: x - .25, x1: x + .25, z0: z - .25, z1: z + .25 });
		return true;
	}
	// a stretch of clipped hedge, about 2 m, from the same leaves as the trees
	function hedge(x, z) { if (!free(x, z, .3)) return; for (const o of [-.8, -.27, .27, .8]) addInst('bush', x + o, CURB - .12, z, rnd() * 6, .6 + rnd() * .08); const s = solid(x - 1, z - .3, x + 1, z + .3, .8, 'prop'); s.hedge = true; block(s); }
	const LITTER = ['cup', 'can', 'bottle', 'paper', 'paper', 'cup'], TINTS = [0xf2efe6, 0xc8302a, 0x2a62b0, 0x3a9a58, 0xe8e4d8, 0xd8a83a];
	const drop = (x, z, y = CURB) => { if (!free(x, z, .1)) return; const k = pick(LITTER); clutter.add(k, x, y, z, rnd() * 6, .85 + rnd() * .25, k === 'can' ? pick(TINTS) : k === 'bottle' ? pick([0xbfd8e0, 0x3a7a4a, 0x6a4a2a]) : pick([0xf2efe6, 0xe8e2d2, 0xd8cdb4, 0xdfe4e6])); };
	// n pieces along the edge of the pavement and against walls, where litter really collects
	function litter(L, n) { for (let i = 0; i < n; i++) { const t = rnd(), e = (rnd() * 4) | 0, o = rnd() < .5 ? range(-2.7, -2.2) : range(-.6, .4), x = L.x0 + t * (L.x1 - L.x0), z = L.z0 + t * (L.z1 - L.z0); if (e === 0) drop(x, L.z1 - o); else if (e === 1) drop(x, L.z0 + o); else if (e === 2) drop(L.x1 - o, z); else drop(L.x0 + o, z); } }
	const wire = (x0, y0, z0, x1, y1, z1, sag = .5, t = .022) => { const N = 4; let a = [x0, y0, z0]; for (let i = 1; i <= N; i++) { const k = i / N, b = [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * sag, z0 + (z1 - z0) * k], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.BoxGeometry(t, t, d); g.lookAt(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); B.add('wire', g, 0x151515); a = b; } };
	function poleRow(L, z, x0 = L.x0 + 7, step = 13) { let p = null; for (let x = x0; x < L.x1 + 1; x += step) { if (!free(x, z, .25)) continue; clutter.add('pole', x, CURB, z, 0); block(solid(x - .16, z - .16, x + .16, z + .16, 8, 'pole')); if (p != null) for (const o of [-.75, 0, .75]) wire(p + o * .2, 7.95, z + o * .5, x + o * .2, 7.95, z + o * .5, .45); p = x; } return p; }
	function banner(x, z, w = 5) { if (!free(x - w / 2, z, .2) || !free(x + w / 2, z, .2)) return; const k = 'ban' + (rnd() * BANNERS.length | 0); for (const s of [-1, 1]) B.add('metal', boxAt(x + s * w / 2 - .03, CURB, z - .03, x + s * w / 2 + .03, CURB + 3.1, z + .03), 0x8a8e90); sign(k, x, CURB + 2.65, z + .02, w, .62, 0); sign(k, x, CURB + 2.65, z - .02, w, .62, Math.PI); }
	function aboard(x, z, ry = 0) { if (!put('board', x, z, ry)) return; const k = 'menu' + (rnd() * MENUS.length | 0); for (const s of [0, Math.PI]) { const g = new THREE.PlaneGeometry(.54, .94), q = A.uv[k], u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, i % 2 ? q[2] : q[0], i < 2 ? q[3] : q[1]); g.rotateX(-.2); g.translate(0, .565, .195); g.rotateY(ry + s); g.translate(x, CURB, z); (signs[Math.floor(x / 120) + ',' + Math.floor(z / 120)] ||= []).push(g); } }

	// ---- buildings: the four faces as [centre along, wall position, direction], fronts first
	const wallAt = (b, f, t, out) => { const [x, z, ry] = [[b.x0 + t * (b.x1 - b.x0), b.z1 + out, 0], [b.x0 + t * (b.x1 - b.x0), b.z0 - out, Math.PI], [b.x1 + out, b.z0 + t * (b.z1 - b.z0), Math.PI / 2], [b.x0 - out, b.z0 + t * (b.z1 - b.z0), -Math.PI / 2]][f]; return [x, z, ry]; };
	const lenOf = (b, f) => f < 2 ? b.x1 - b.x0 : b.z1 - b.z0;
	const houses = world.solids.filter(s => s.kind === 'building'), isFree = (b, f) => { const [x, z] = wallAt(b, f, .5, 1.1); return !houses.some(s => x > s.x0 - .2 && x < s.x1 + .2 && z > s.z0 - .2 && z < s.z1 + .2); };
	for (const b of world.buildings) {
		if (!b.floors || b.type === 'church' || b.grand) continue;
		const N = b.floors, fh = b.fh, front = b.front, len = lenOf(b, front), P = plan(b), low = N < 9, old = ['commercial', 'homes', 'market', 'mall', 'plaza', 'civic', 'garage'].includes(b.special), h = N * fh, seed = seedOf(b);
		const sides = [0, 1, 2, 3].filter(f => f !== front && isFree(b, f));
		if (low && N > 1 && P.some(q => q.sign)) { // one sign per tenant: over their windows, and a stack of boxes sticking out at the corner
			const end = seed & 1 ? .04 : .96, [, , ry] = wallAt(b, front, .5, 0), nx = Math.sin(ry), nz = Math.cos(ry);
			for (let n = 2; n <= N; n++) {
				const t = P[n - 1].sign; if (!t) continue; const w = Math.min(4.4, len * .5), [x, z] = wallAt(b, front, end < .5 ? .62 : .38, .16), y = CURB + n * fh - .46;
				if (n < N || true) { B.add('dark', boxAt(x - (nz ? w / 2 : .07), y - .27, z - (nx ? w / 2 : .07), x + (nz ? w / 2 : .07), y + .27, z + (nx ? w / 2 : .07)), 0x24282a); sign('h:' + t, x + nx * .08, y, z + nz * .08, w - .06, .5, ry); }
				const [bx, bz] = wallAt(b, front, end, .72), vy = CURB + (n - .5) * fh + .1, vh = 2.3; // seen by people walking along the street
				B.add('dark', boxAt(bx - (nz ? .1 : .4), vy - vh / 2, bz - (nx ? .1 : .4), bx + (nz ? .1 : .4), vy + vh / 2, bz + (nx ? .1 : .4)), 0x24282a);
				for (const s of [-1, 1]) sign('v:' + t, bx + (nz ? s * .11 : 0), vy, bz + (nx ? s * .11 : 0), .74, vh - .08, nz ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI);
			}
		}
		if (low && old) { // air conditioners under side windows, drainpipes, rain streaks, a water tank and a dish on the roof
			for (const f of sides) { const L = lenOf(b, f), n = Math.max(1, Math.floor((L - 1.5) / 2.8)); for (let q = 1; q < N; q++) for (let k = 0; k < n; k++) if (rnd() < .3) { const [x, z, ry] = wallAt(b, f, (k + .5) / n, 0); clutter.add('ac', x, CURB + q * fh + .42, z, ry); } const [x, z] = wallAt(b, f, .97, .09); B.add('metal', boxAt(x - .05, CURB, z - .05, x + .05, CURB + h, z + .05), 0xb4b0a6); for (let k = 0; k < L / 5; k++) { const [sx, sz, ry] = wallAt(b, f, range(.08, .92), .035); stain('streak', sx, CURB + h - 1.3, sz, range(1.2, 2.4), 2.4, ry); } }
			if (b.type !== 'house' && b.roof) { const top = CURB + h, sol = world.solids.find(s => s.x0 === b.x0 && s.z0 === b.z0 && s.tops), tx = b.x1 - 1.9, tz = b.z0 + 1.9; if (rnd() < .7 && sol && !sol.tops.some(t => tx > t.x0 - 1.1 && tx < t.x1 + 1.1 && tz > t.z0 - 1.1 && tz < t.z1 + 1.1)) { clutter.add('tank', tx, top, tz, 0, 1, pick([0xe0b62a, 0x3a78b0, 0x3a78b0, 0xc8ccc8])); sol.tops.push({ x0: tx - 1, z0: tz - 1, x1: tx + 1, z1: tz + 1, h: sol.h + 2.2 }); } if (rnd() < .6) clutter.add('dish', b.x1 - 1, top + .05, b.z1 - .9, range(-1, 1)); }
		}
		if (/동$/.test(b.name) && b.special === 'apartments') for (let n = 1; n < N - 1; n++) { // balconies with glass rails
			const y = CURB + n * fh, z = b.z1; B.add('concrete', boxAt(b.x0 + .6, y - .14, z, b.x1 - .6, y, z + 1.15, 3), 0xe2ded4); B.add('balcony', boxAt(b.x0 + .62, y, z + 1.08, b.x1 - .62, y + 1, z + 1.12), 0x9ab8c0); B.add('metal', boxAt(b.x0 + .6, y + 1, z + 1.06, b.x1 - .6, y + 1.05, z + 1.14), 0xc8ccd0);
			for (const x of [b.x0 + .6, (b.x0 + b.x1) / 2, b.x1 - .6]) B.add('concrete', boxAt(x - .06, y - .1, z, x + .06, y + fh - .14, z + 1.12, 3), 0xdcd8ce);
		}
		if (N > 9 && b.special === 'downtown') { // a screen on the tower and light along its edges
			const w = Math.min(len - 2, 10), hh = w * .5625, [x, z, ry] = wallAt(b, front, .5, .3), y = CURB + Math.min(h * .45, 17) + (seed % 3) * 3.5, nx = Math.sin(ry), nz = Math.cos(ry);
			if (seed % 3) { B.add('dark', boxAt(x - (nz ? w / 2 + .15 : .22), y - hh / 2 - .15, z - (nx ? w / 2 + .15 : .22), x + (nz ? w / 2 + .15 : .22), y + hh / 2 + .15, z + (nx ? w / 2 + .15 : .22)), 0x141618); sign('ad' + seed % ADS.length, x + nx * .24, y, z + nz * .24, w, hh, ry); }
			const k = ['neonA', 'neonB', 'neonC', 'neonC'][seed >> 3 & 3]; for (const cx of [b.x0, b.x1]) for (const cz of [b.z0, b.z1]) cube(k, cx, CURB + h / 2 + 2, cz, .16, h - 5, .16); for (const f of [0, 1, 2, 3]) { const [ex, ez, r] = wallAt(b, f, .5, .1); sign(k, ex, CURB + h - .4, ez, lenOf(b, f), .16, r); }
		}
		if (b.special === 'hotel' && N > 9) { const [x, z] = wallAt(b, 0, .5, .1); for (const s of [b.x0, b.x1]) cube('neonB', s, CURB + h / 2 + 2, b.z1, .16, h - 5, .16); sign('neonC', x, CURB + h - .4, z, len, .18, 0); }
		// posters, tags and dirt at street level
		if (low && ['commercial', 'mall', 'market', 'industrial', 'port', 'harbor', 'garage', 'range'].includes(b.special)) for (const f of sides) { const L = lenOf(b, f), out = .065; for (let k = 0; k < L / 3; k++) { const [x, z, ry] = wallAt(b, f, range(.1, .9), out), q = rnd(); if (q < .3) for (let i = 0, m = 1 + rnd() * 3 | 0; i < m; i++) { const [px, pz] = [x + Math.cos(ry) * i * .66, z - Math.sin(ry) * i * .66]; sign('post' + (rnd() * POSTERS.length | 0), px, CURB + 1.35 + rnd() * .1, pz, .56, .78, ry); } else if (q < .52) stain('tag' + (rnd() * 3 | 0), x, CURB + 1.25, z, range(1.8, 3), range(.9, 1.4), ry); else if (q < .8) stain(b.special === 'commercial' ? 'damp' : 'rust', x, CURB + range(.8, 1.6), z, range(1.4, 2.6), range(1.4, 2.4), ry); } }
	}

	// ---- lots
	for (const L of world.lots) {
		const cx = (L.x0 + L.x1) / 2, k = L.special, w = L.x1 - L.x0;
		const DIRT = { commercial: 60, market: 46, industrial: 46, port: 40, harbor: 40, garage: 34, mall: 34, homes: 20, gas: 26, downtown: 14, park: 14, plaza: 16, apartments: 10, beach: 24, pitch: 16, range: 16, civic: 8, school: 10, hotel: 6 };
		litter(L, DIRT[k] ?? 10);
		for (let i = 0; i < (DIRT[k] ?? 8) / 9; i++) floor('gum', range(L.x0, L.x1), L.z1 + range(.6, 2.4), 2.2, 2.2, rnd() * 6);
		switch (k) {
			case 'commercial': { // food street: an alley of tables under strings of lights between the two rows
				const a0 = L.z0 + 13, a1 = L.z1 - 14;
				for (let x = L.x0 + 3; x < L.x1; x += 5.6) { wire(x, 4.6, a0 + .2, x + 2, 4.4, a1 - .1, .8); for (let i = 1; i < 9; i++) { const q = i / 9; cube('bulb', x + 2 * q, 4.6 - .2 * q - Math.sin(q * Math.PI) * .8 - .09, a0 + (a1 - a0) * q, .11, .13, .11); } }
				for (let x = L.x0 + 4; x < L.x1 - 2; x += 3.4) if (rnd() < .85) { const z = (rnd() < .5 ? a1 - 2.4 : a0 + 3.4) + range(-.4, .4), c = pick([0xc8302a, 0x2a62b0, 0xe8e4da]); if (put('ptable', x, z, 0, 1, c, 1)) { if (rnd() < .45) clutter.add('parasol', x, CURB, z, rnd(), 1, c); for (let i = 0; i < 4; i++) clutter.add('stool', x + Math.cos(i * 1.57 + .6) * .8, CURB, z + Math.sin(i * 1.57 + .6) * .8, 0, 1, c); } }
				for (const [z, n] of [[a0 + .7, 9], [L.z1 - 2.2, 6]]) for (let i = 0; i < n; i++) { const x = range(L.x0 + 1, L.x1 - 1), q = rnd(); if (q < .3) put('bags', x, z, rnd() * 6, 1, pick([0x23262a, 0xe8e6de, 0x23262a]), .6); else if (q < .55) put('cartons', x, z, rnd() * .6, 1, 0xc49a66, .6); else if (q < .8) put('pcrate', x, z, rnd() * .4, 1, pick([0xc8302a, 0x2a62b0, 0x2f8a4a, 0xe0a92a]), .4); else aboard(x, z, range(-.4, .4)); }
				for (const z of [L.z1 + .7, L.z0 - .7]) for (let i = 0; i < 2; i++) aboard(range(L.x0 + 2, L.x1 - 2), z, range(-.3, .3) + (z < L.z0 ? Math.PI : 0));
				put('vending', L.x0 - .1, L.z0 + 18, -Math.PI / 2, 1, pick([0xc8302a, 0x2a62b0])); for (let i = 0; i < 3; i++) put('bike', L.x1 + .2, a0 + 1.5 + i * 1.6, range(-.2, .2), 1, pick([0xe8e4da, 0x2a62b0, 0x20242a]), .6);
				banner(L.x0 + 9, L.z1 + .4); banner(L.x1 - 9, L.z0 - .4); poleRow(L, L.z1 + .35); for (let i = 0; i < 6; i++) floor(pick(['oil', 'damp']), range(L.x0 + 2, L.x1 - 2), range(a0 + 1, a1 - 1), 2.4, 2.4, rnd() * 6);
				break;
			}
			case 'market': case 'mall': {
				const z = k === 'market' ? L.z0 + 18 : L.z0 + 17.5; for (let i = 0; i < 6; i++) put('stall', L.x0 + 5 + i * 5.6, z, i % 2 ? 0 : Math.PI, 1, pick([0xc83a2a, 0x2a7a4a, 0x2a5aa0, 0xe0a92a]), 1.3); for (let i = 0; i < 4; i++) put('cartons', range(L.x0 + 2, L.x1 - 2), z + 2.4, rnd() * 6, 1, 0xc49a66, .6);
				put('cart', L.x1 - 5, L.z1 - 4, .3, 1, 0xf0e8d8); aboard(L.x0 + 6, L.z1 + .6); aboard(L.x1 - 8, L.z1 + .6); banner(cx - 8, L.z1 + .4, 6); for (let i = 0; i < 4; i++) put('flowers', L.x0 + 6 + i * 9, L.z1 - .5, 0, 1, pick([0xe05a8a, 0xf2f0e4, 0xd8302a]), .5);
				break;
			}
			case 'homes': case 'home': { // quiet back street: wires, bikes, jars, washing
				if (k === 'homes') poleRow(L, L.z1 + .35, L.x0 + 5, 14);
				const near = world.buildings.filter(b => b.x0 >= L.x0 && b.x1 <= L.x1 && b.z0 >= L.z0 && b.z1 <= L.z1);
				for (const b of near) { const side = b.x1 + .7; put('pots', side, range(b.z0 + 1, b.z1 - 1), rnd() * 6, 1, undefined, .5); if (rnd() < .6) put('laundry', b.x0 + 1.6, b.front ? b.z1 + 1.4 : b.z0 - 1.4, range(-.3, .3), 1, undefined, .7); if (rnd() < .7) put('bike', b.door.x + pick([-3, 3]), b.door.z - (b.front ? -.8 : .8), range(-.15, .15), 1, pick([0xc8302a, 0x2a62b0, 0x2f8a4a, 0xe8e4da]), .6); if (b.type === 'house') for (const s of [-1, 1]) put('flowers', b.door.x + s * 1.9, b.door.z - (b.front ? -.95 : .95), 0, 1, pick([0xe05a8a, 0xf2f0e4, 0x8a5ad0, 0xd8302a]), .1); }
				for (let x = L.x0 + 1.4; x < L.x1 - 1; x += 2.05) if (k === 'homes' && Math.abs(x - cx) > 3) hedge(x, L.z1 - .45);
				put('recycle', L.x0 - .1 + 2.4, L.z0 - .55, Math.PI, 1, undefined, .5); put('bags', L.x0 + 5.4, L.z0 - .5, 0, 1, 0xe8e6de, .4); if (rnd() < .5) put('mailbox', L.x1 - 2, L.z1 + .5);
				floor('fallen', range(L.x0 + 4, L.x1 - 4), range(L.z0 + 16, L.z0 + 22), 4, 4, rnd() * 6);
				break;
			}
			case 'apartments': {
				put('slide', L.x0 + 7, L.z1 - 4.4); put('swing', L.x0 + 13, L.z1 - 4.4, 0, 1, 0x3a7ac0, 1.2); put('picnic', L.x0 + 18.5, L.z1 - 4.4); put('recycle', L.x1 - 4, L.z1 - 3.4); put('recycle', L.x1 - 7.3, L.z1 - 3.4);
				for (let i = 0; i < 7; i++) put('bike', L.x1 - 10.5 - i * .62, L.z1 - 3.4, Math.PI / 2 + .06, 1, pick([0xc8302a, 0x2a62b0, 0x2f8a4a, 0xe8e4da, 0x20242a]), .12); for (let x = L.x0 + 1.4; x < L.x1 - 1; x += 2.05) { if (Math.abs(x - cx) > 3.4) hedge(x, L.z1 - .5); } for (let i = 0; i < 5; i++) put('bike', L.x0 + 4 + i * 1.1, L.z0 + 16.6, Math.PI / 2, 1, pick([0xe8e4da, 0x20242a, 0xc8302a]), .25); put('mailbox', L.x1 - 1.4, L.z1 + .6);
				break;
			}
			case 'downtown': {
				for (let x = L.x0 + 2; x < L.x1; x += 2.6) if (Math.abs(x - cx) > 2.6) put('bollard', x, L.z1 + .5, 0, 1, 0x70767a, .15);
				for (let i = 0; i < 6; i++) put('planter', L.x0 + 3 + i * 7, L.z1 - 4.4, 0, 1, undefined, .7); put('vending', L.x1 + .1, L.z0 + 10, Math.PI / 2, 1, 0x2a62b0); put('mailbox', L.x0 + 5, L.z0 - .6, Math.PI);
				if (put('shelter', cx + 8, L.z1 + .75, 0, 1, undefined, .4)) { sign('stop', cx + 9.25, CURB + 1.25, L.z1 + .52, .82, 1.6, 0); floor('bus', cx + 8, L.z1 + 5.6, 2.4, 3.2, 0, true); }
				for (let i = 0; i < 3; i++) put('bike', L.x0 - .2, L.z0 + 6 + i * 1.2, .1, 1, 0x3ac08a, .3);
				break;
			}
			case 'hotel': for (let i = 0; i < 4; i++) clutter.add('flag', L.x0 + 6 + i * 4, CURB, L.z1 - 1.4, .2, 1, [0xc8302a, 0xf2f0ea, 0x2a62b0, 0x2f8a4a][i]); for (let i = 0; i < 8; i++) put('planter', L.x0 + 3 + i * 5, L.z0 + 20.4, 0, 1, undefined, .7); for (let i = 0; i < 4; i++) put('parasol', L.x0 + 9 + i * 4, L.z0 + 31, 0, 1, [0xf2f0ea, 0x2a8ac0][i % 2], .4); break;
			case 'civic': case 'hospital': for (let i = 0; i < 3; i++) clutter.add('flag', L.x0 + 31.8 + i * 1.7, CURB, L.z0 + (k === 'civic' ? 17 : 19), .2, 1, [0xf2f0ea, 0x2a62b0, 0x2f8a4a][i]); for (let i = 0; i < 8; i++) put('flowers', L.x0 + 3 + i * 2.8, L.z0 + 19, 0, 1, pick([0xe05a8a, 0xf2f0e4, 0xf0b02a]), .5); for (let x = L.x0 + 2; x < L.x1; x += 3) if (Math.abs(x - cx) > 2.6) put('bollard', x, L.z1 + .5, 0, 1, 0xd8d4c8, .15); break;
			case 'industrial': case 'port': case 'harbor': case 'garage': {
				const cs = [0xb8402a, 0x2a5a8a, 0x3a7a52, 0xd89a2a, 0x8a8e90, 0x6a3a3a], far = k !== 'garage';
				if (far) for (let i = 0; i < 3; i++) { const x = L.x0 + 5.5 + i * 7, z = L.z1 - 2.2, c = pick(cs); if (put('container', x, z, 0, 1, c, 1.3)) { if (rnd() < .6) clutter.add('container', x + .3, CURB + 2.6, z, 0, 1, pick(cs)); stain('rust', x - 1.4, CURB + 1.6, z + 1.26, 1.8, 1.9, 0); } }
				for (let i = 0; i < 12; i++) { const x = range(L.x0 + 2, L.x1 - 2), z = range(L.z0 + (k === 'industrial' ? 30 : 17), L.z1 - 5), q = rnd(); if (k === 'garage' && z > L.z0 + 21) continue; if (q < .3) put('goods', x, z, range(-.3, .3), 1, pick([0xc49a66, 0xd8d4c8, 0x8a9aa8])); else if (q < .5) put('pallet', x, z, rnd() * 3, 1, undefined, .7); else if (q < .75) put('drum', x, z, 0, 1, pick([0x2a5a8a, 0xb8402a, 0x3a7a52, 0x6a6e72])); else if (q < .88) put('tires', x, z, 0, 1, undefined, .4); else put('cone', x, z, rnd(), 1, undefined, .3); }
				for (let i = 0; i < 9; i++) floor(pick(['oil', 'oil', 'damp', 'crack', 'crack2']), range(L.x0 + 2, L.x1 - 2), range(L.z0 + 15, L.z1 - 2), 3, 3, rnd() * 6); if (far) poleRow(L, L.z1 + .35, L.x0 + 6, 15);
				break;
			}
			case 'gas': for (let i = 0; i < 6; i++) floor('oil', L.x0 + 7 + i * 3, L.z0 + 19 + i % 2 * 3, 2.4, 2.4, i); put('tires', L.x1 - 3, L.z0 + 15, 0, 1, undefined, .4); put('drum', L.x1 - 4.2, L.z0 + 15, 0, 1, 0xb8402a); put('vending', L.x1 - 6, L.z0 + 14, 0, 1, 0xc8302a); for (let i = 0; i < 5; i++) put('cone', L.x0 + 4 + i * 5, L.z1 - 2, 0, 1, undefined, .3); aboard(L.x0 + 30, L.z1 + .6); break;
			case 'school': for (let i = 0; i < 3; i++) clutter.add('flag', L.x0 + 14 + i * 2, CURB, L.z0 + 14.4, .2, 1, [0xf2f0ea, 0x2a62b0, 0xe0a92a][i]); put('hoop', L.x0 + 4.5, L.z0 + 24, Math.PI / 2); put('hoop', L.x1 - 4.5, L.z0 + 24, -Math.PI / 2); for (let x = L.x0 + 1.4; x < L.x1 - 1; x += 2.05) if (Math.abs(x - cx) > 3) hedge(x, L.z1 - .5); for (let i = 0; i < 9; i++) put('bike', L.x1 - 4 - i * .62, L.z0 + 14, Math.PI / 2, 1, pick([0xc8302a, 0x2a62b0, 0xe8e4da]), .12); for (const s of [-1, 1]) floor('zone', cx + s * 8, L.z1 + 5.4, 6, 3, 0, true); break;
			case 'park': case 'woods': case 'plaza': for (let i = 0; i < 8; i++) floor('fallen', range(L.x0 + 3, L.x1 - 3), range(L.z0 + 3, L.z1 - 3), range(3, 5), range(3, 5), rnd() * 6); for (let i = 0; i < 16; i++) clutter.add('leaves', range(L.x0, L.x1), CURB + .02, range(L.z0, L.z1), rnd() * 6, 1.6); if (k !== 'woods') { for (const [a, b] of [[-1, 1], [1, -1]]) put('picnic', cx + a * 11, L.z0 + 18 + b * 11, rnd()); for (let i = -2; i <= 2; i++) if (i) for (const s of [-1, 1]) put('flowers', cx + s * 2.1, (L.z0 + L.z1) / 2 + i * 5, Math.PI / 2, 1, pick([0xe05a8a, 0xf0b02a, 0x8a5ad0, 0xf2f0e4]), .4); put('cart', cx + 5, L.z1 - 2.6, 0, 1, 0xf0e8d8); } break;
			case 'beach': for (let i = 0; i < 5; i++) put('surf', L.x0 + 9 + i * .75, L.z0 + 10, .1, 1, [0xe85a3a, 0x2a9ac0, 0xf2d23a, 0xe8e4da, 0x3aa86a][i], .1); put('cart', cx, L.z0 + 7, 0, 1, 0xf0f4f4); for (let i = 0; i < 3; i++) put('parasol', L.x0 + 8 + i * 11, L.z0 + 26, 0, 1, [0xe85a3a, 0xf2f0ea, 0x2a9ac0][i], .4); break;
		}
	}
	// ---- roads: manholes, drains, repairs, cracks and tyre marks
	const zMax = RZ.at(-1), xMax = RX.at(-1);
	const along = (v, ends) => ends.every(e => Math.abs(e - v) > 13);
	for (const [lines, ends, max, ew] of [[RZ, RX, xMax, 1], [RX, RZ, zMax, 0]]) for (const c of lines) for (let v = 24; v < max - 6; v += 9) {
		if (!along(v, ends)) continue; const q = rnd(), o = pick([-2.6, 2.6]), at = (key, off, w, h, ry = 0) => ew ? floor(key, v, c + off, w, h, ry, true) : floor(key, c + off, v, w, h, ry + Math.PI / 2, true);
		if (q < .2) at('manhole', o + .5, .85, .85); else if (q < .36) at('patch', o, range(2.4, 4.6), 2); else if (q < .56) at(pick(['crack', 'crack2']), o, 4, 4, rnd() * 3); else if (q < .7) at('oil', o, 2.2, 2.2, rnd() * 6); else if (q < .78) at('skid', o, range(5, 8), 1.7);
		if (rnd() < .3) at('drain', pick([-1, 1]) * (ROAD - .3), .9, .42);
		if (rnd() < .5) { const side = pick([-1, 1]) * (ROAD - .22); if (ew) drop(v + rnd() * 6, c + side, 0); else drop(c + side, v + rnd() * 6, 0); }
	}

	// ---- meshes
	const lit = new THREE.MeshStandardMaterial({ map: A.tex, emissiveMap: A.tex, emissive: 0xffffff, emissiveIntensity: .25, roughness: .55 });
	const dirt = new THREE.MeshStandardMaterial({ map: G.tex, transparent: true, depthWrite: false, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
	(world.signMats ??= []).push(lit); (world.bigPictures ??= []).push(A.tex, G.tex);
	const chunked = (store, m, hide) => { for (const k in store) { const g = mergeGeometries(store[k], false), o = new THREE.Mesh(g, m), [ix, iz] = k.split(',').map(Number); o.receiveShadow = true; o.userData.static = true; o.userData.chunk = new THREE.Vector3(ix * 120 + 60, 0, iz * 120 + 60); if (hide) o.userData.lod = { near: g, far: g, at: 999, hide }; scene.add(o); } };
	chunked(signs, lit); chunked(grime, dirt, 150);
	for (const a of world.regions?.later || []) clutter.add(...a); // things the new districts asked for
	clutter.build(scene); world.clutter = clutter;
}
