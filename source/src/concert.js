// The concert hall in Olympic Park (올림픽체조경기장): shows one after another, day and night, tickets at the counter in the lobby.
//   ACTS, stateAt(t)   who plays what. It follows from the clock alone, so everybody online sees and hears the same moment of the same show
//   arena(h)           the building, one of the big ones one walks into (a plan like those in seoulplans.js)
//   createConcert(c)   the tickets, who may go where, the performers, the crowd, light, screens and sound; there only while somebody is near
// The performers are invented. The music is what the radio plays too (assets/CREDITS.md); the screen names song and composer.
// Nobody brings a weapon in: it stays at the cloakroom, shots from outside do nothing in here and nobody in here is hurt.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { slab, box, cyl, ball, kit, free } from './roomkit.js';
import { canvasTexture } from './tex.js';
import { now as dateNow } from './calendar.js';
import * as AS from './assets.js';

const PI = Math.PI, H = PI / 2, V3 = THREE.Vector3, FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ================================================================ the shows
// song: [file, title, composer, seconds, beats per minute, seconds to the first beat]
const SONG = {
	blade: ['r-bladehand', 'Bladehand', 'Alexandr Zhelanov', 201, 140, .055], murder: ['r-nightmurder', 'Night Murder', 'Alexandr Zhelanov', 136, 121, .359],
	cruiser: ['r-cruiser', 'Midnight Cruiser', 'Zane Little Music', 144, 126.24, .193], rush: ['r-rush', 'The Rush', 'tebruno99', 139, 110, .484],
	club: ['r-nightclub', 'Sewer Nightclub', 'Section 31 -Tech', 139, 110, .005], prowler: ['r-prowler', 'Night Prowler', 'Section 31 -Tech', 152, 110, .103],
	wednesday: ['r-wednesday', 'Wednesday Night', 'Zane Little Music', 176, 140, .299], drive: ['r-drive', 'Drive', 'Zane Little Music', 97, 140, .371],
	hiphop: ['r-hiphop', 'New Hip Hop Beat', 'vandalorum', 127, 76, .068], sweet: ['r-sweet70s', '(Funky) Sweet 70s', 'Clement Panchout', 115, 75, .383],
	shopping: ['r-shopping', "Let's Go Shopping", 'Purrple Cat', 116, 75, .045], night: ['r-upallnight', 'Up All Night', 'Purrple Cat', 68, 75, .025], walk: ['r-walk', 'A Short Walk With You', 'Purrple Cat', 91, 72.5, .01],
};
// col: main colour, second colour, colour of the light sticks
export const ACTS = [
	{ id: 'stella', name: '까꿍스텔라', genre: '댄스 그룹', kind: 'dance', col: ['#ff4fa3', '#8a5cff', '#ff9ad0'], songs: ['cruiser', 'rush'], say: ['여러분, 까꿍!', '응원봉 높이 들어 주세요!', '다음 곡도 같이 놀아요!'] },
	{ id: 'storm', name: '기저귀 폭풍', genre: '록 밴드', kind: 'band', col: ['#ff3a1e', '#ffb020', '#ff6a3a'], songs: ['blade', 'murder'], say: ['소리 질러!', '아직 안 졸리지?', '다 같이 뛰어!'] },
	{ id: 'jjok', name: 'DJ 쪽쪽이', genre: '일렉트로닉', kind: 'dj', col: ['#20d8ff', '#3a5cff', '#7af0ff'], songs: ['club', 'prowler'], say: ['손 머리 위로!', '쪽! 쪽! 쪽!', '볼륨 더 올린다!'] },
	{ id: 'formula', name: '분유 한 스푼', genre: '펑크 밴드', kind: 'band', col: ['#ffb84a', '#ff5a7a', '#ffe08a'], songs: ['wednesday', 'drive'], say: ['오늘도 한 스푼 듬뿍!', '리듬 타고 있죠?', '박수 한 번 주세요!'] },
	{ id: 'ongari', name: 'MC 옹알이', genre: '힙합', kind: 'rap', col: ['#9aff3a', '#20b070', '#c8ff7a'], songs: ['hiphop', 'sweet'], say: ['옹알 말고 함성!', '왼쪽 소리 질러! 오른쪽도!', '한 곡 더 간다!'] },
	{ id: 'lullaby', name: '자장가 트리오', genre: '로파이', kind: 'trio', col: ['#6a8aff', '#c08aff', '#b8c8ff'], songs: ['shopping', 'night', 'walk'], say: ['눈 감고 들어 보세요', '졸리면 자도 돼요', '마지막까지 포근하게'] },
];
const CHANGE = 30, INTRO = 16, TALK = 8, BYE = 16;
let at0 = 0; for (const a of ACTS) { a.at = at0; a.parts = []; let t = 0; const add = (part, len, song = null, i = 0) => { a.parts.push({ part, from: t, len, song, i }); t += len; }; add('change', CHANGE); add('intro', INTRO); a.songs.forEach((s, i) => { if (i) add('talk', TALK, null, i); add('song', SONG[s][3], SONG[s], i); }); add('bye', BYE); a.len = t; at0 += t; }
export const CYCLE = at0;
// t: seconds since 1970. n: number of the show, counted since then
export function stateAt(t) {
	const c = Math.floor(t / CYCLE), u = t - c * CYCLE, i = Math.max(0, ACTS.findLastIndex(a => a.at <= u)), act = ACTS[i], v = u - act.at, p = act.parts.findLast(q => q.from <= v) || act.parts[0], s = p.song, k = v - p.from;
	const beat = s ? (k - s[5]) * s[4] / 60 : k * 1.5, bar = Math.floor(beat / 32) % 4;
	return { n: c * ACTS.length + i, act, i, part: p.part, song: s, no: p.i, t: k, len: p.len, left: act.len - v, start: t - v, beat, energy: p.part === 'song' ? [.62, .82, 1, .88][Math.max(0, bar)] * smooth(0, 3, k) : p.part === 'intro' ? .3 + .6 * smooth(INTRO - 7, INTRO, k) : p.part === 'talk' ? .3 : p.part === 'bye' ? .9 * (1 - smooth(BYE - 5, BYE, k)) : 0 };
}
export function showAt(n) { const c = Math.floor(n / ACTS.length), a = ACTS[n - c * ACTS.length]; return { n, act: a, start: c * CYCLE + a.at + CHANGE, end: c * CYCLE + a.at + a.len }; }
export const GRADES = { seat: ['지정석', 50, '앉아서 무대 전체를 봐요'], stand: ['스탠딩', 80, '1층에서 서서 즐겨요. 빈 좌석에 앉아도 돼요'], vip: ['VIP', 150, '돌출 무대 바로 앞. 응원봉도 드려요'] };
const STICK = 15;

// ================================================================ the building. x to the right, z towards the street, y up; the stage is at the far end
const R = 60, AX = 42, BACK = -42, FRONT = 30, ROWS = 17, RD = .94, RH = .42, SY = 1.5, FENCE = 11, B0 = -6; // B0: middle of the small stage at the end of the runway
const rowY = r => RH * (r + 1);
export function arena(h) {
	const N = 64, el = (i, r = R) => [Math.sin(i / N * PI * 2) * r, Math.cos(i / N * PI * 2) * r], door = i => i < 1 || i >= N - 1; // i = 0: the front
	h.near = 120; h.guards = 1; h.cap = 26; h.yard = [[-20, 20, 40]];
	h.noWalk = [27, 21.5, 18]; for (let r = 0; r < ROWS; r++) h.noWalk.push(Math.round(rowY(r) * 10) / 10);
	h.keep = [[-AX - 1, BACK - 1, AX + 1, FRONT + .5]]; // strollers stay in the lobby
	h.outside(() => {
		h.floor('stone', -h.w / 2, -h.d / 2, h.w / 2, h.d / 2, 0, { t: .05 });
		for (let i = 0; i < N; i++) { const p = el(i), q = el(i + 1), glass = i < 11 || i >= N - 11; if (door(i)) h.slant('facade', ...p, ...q, 4.2, 15, .4); else { h.slant(glass ? 'pane' : 'clad', ...p, ...q, 0, glass ? 7 : 15, .4); if (glass) h.slant('facade', ...p, ...q, 7, 15, .4); } if (i % 2) { const o = el(i, R + 1.1), l = el(i, R + 2.06); h.add('panel', () => slab(.1, 11, .06), l[0], 6.5, l[1], 0, i / N * PI * 2); h.add('gloss:#e8eaec', () => slab(.7, 17, 1.8), o[0], 8.5, o[1], 0, i / N * PI * 2); h.block(o[0] - .5, 0, o[1] - .5, o[0] + .5, 15, o[1] + .5); } }
		// the roof: a white tent with folds running to the top
		h.add('white', () => tent(64), 0, 0, 0); h.add('gloss:#cfd4d8', () => new THREE.TorusGeometry(R + 1.6, .55, 8, 72).rotateX(H), 0, 15.6, 0); h.add('gloss:#cfd4d8', () => cyl(3, 4, 2, 24), 0, 31.4, 0);
		for (const [a, b, c, d, y] of [[-28, -28, 28, 28, 27], [-28, -52, 28, -28, 21.5], [-28, 28, 28, 52, 21.5], [-52, -28, -28, 28, 21.5], [28, -28, 52, 28, 21.5], [-45, -45, -28, -28, 18], [28, -45, 45, -28, 18], [-45, 28, -28, 45, 18], [28, 28, 45, 45, 18]]) h.floor(null, a, b, c, d, y);
		h.sign('올림픽체조경기장', 0, 11.6, R + 2.3, 0, 30, 3.4, null, '#ffffff', 1.2); h.add('panel', () => new THREE.TorusGeometry(R + 1.6, .1, 6, 96).rotateX(H), 0, 14.98, 0);
		for (const x of [-5, -3, -1, 1, 3, 5]) { h.add('metal', () => cyl(.13, .13, .95, 10), x, .47, R + 2.4); h.block(x - .13, 0, R + 2.27, x + .13, .95, R + 2.53); } // no car gets in
	});
	// ---- the hall itself: black walls all round, the ceiling of the tent painted black
	h.add('black', () => tent(48, true), 0, -.6, 0);
	h.wall('black', -AX, BACK, AX, BACK, 0, 17).wall('black', -AX, BACK, -AX, FRONT, 0, 17).wall('black', AX, BACK, AX, FRONT, 0, 17).wall('black', -AX, FRONT, AX, FRONT, 0, 19, [[-4.6, 4.6, 4]], .5);
	for (const s of [-1, 1]) { h.wall('black', s * 26, 14, s * 26, FRONT, 0, 17); h.wall('black', s * 26, 14, s * AX, 14, 0, 17); h.wall('black', s * 26, -20, s * AX, -20, 0, 12); h.wall('black', s * 21, -38, s * 21, -24.3, 0, 14); h.wall('black', s * 21, -24.3, s * 26, -20, 0, 1, [], .3, false); h.slant('black', s * 21, -24.3, s * 26, -20, 0, 14, .3); }
	h.box('rubber', -AX, 0, BACK, AX, .015, FRONT, false);
	// the stands: every row a step
	for (const s of [-1, 1]) for (let r = 0; r < ROWS; r++) { const y = rowY(r), a = 26 + r * RD, b = a + RD, z0 = 14 + r * RD, x0 = Math.min(s * a, s * b), x1 = Math.max(s * a, s * b), u0 = s > 0 ? 5 : -26, u1 = s > 0 ? 26 : -5;
		h.floors.push([x0, -20, x1, 14, y, y, null], [u0, z0, u1, z0 + RD, y, y, null]); h.box('gloss:#2b2e35', x0, y - RH, -20, x1, y, 14, false).box('gloss:#2b2e35', u0, y - RH, z0, u1, y, z0 + RD, false);
		h.box('gloss:#24262c', s > 0 ? 4.8 : -5, 0, z0, s > 0 ? 5 : -4.8, y + .9, z0 + RD); // the side towards the way in
		if (r % 3 === 1) for (const z of [-12, -3, 6]) h.add('lamp', () => slab(.05, .03, .5), s * (a + .03), y - .05, z); }
	h.floors.push([-AX, FRONT - .02, AX, FRONT, 0, 0, null]); for (const s of [-1, 1]) h.block(s > 0 ? 5 : -26, 0, FRONT - .3, s > 0 ? 26 : -5, 17, FRONT);
	h.many('aseat', k => k.add('gloss:#5a2438', slab(.5, .06, .42), 0, .44, 0).add('gloss:#5a2438', slab(.5, .46, .05), 0, .68, -.2), seats().map(q => q.slice(0, 4)), null, null, 55);
	// rails between the seats, the standing room and the pit in front
	const rail = (x0, z0, x1, z1, gaps = []) => { const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0); let p = ax ? x0 : z0; for (const [f, g] of [...gaps, [ax ? x1 : z1, 0]]) { const a = ax ? [p, z0 - .05, f, z0 + .05] : [x0 - .05, p, x0 + .05, f]; h.block(a[0], 0, a[1], a[2], 1.12, a[3]); h.add('metal', () => slab(a[2] - a[0], .06, a[3] - a[1]), (a[0] + a[2]) / 2, 1.1, (a[1] + a[3]) / 2).add('gloss:#3a3e46', () => slab(Math.max(.03, a[2] - a[0] - .1), .85, Math.max(.03, a[3] - a[1] - .1)), (a[0] + a[2]) / 2, .5, (a[1] + a[3]) / 2); p = g; } };
	rail(-26, FENCE, 26, FENCE, [[-3, 3]]); for (const s of [-1, 1]) { rail(s * 25.6, -20, s * 25.6, FENCE); rail(s * 14, -22.6, s * 14, 3); } rail(-14, 3, 14, 3, [[-12.5, -9.5], [9.5, 12.5]]); rail(-20, -22.6, 20, -22.6, [[-3.2, 3.2]]);
	for (const k of [-1, 1]) h.sign('스탠딩', k * 5.4, .62, FENCE + .09, 0, 3.4, .6, '#1c1f2a', '#ffffff', 1).sign('VIP', k * 7.6, .62, 3.09, 0, 2.6, .6, '#7a5a10', '#fff0b0', 1);
	// ---- the stage with its runway
	h.box('gloss:#3a3c46', -20, 0, -38, 20, SY, -24).box('gloss:#3a3c46', -2, 0, -24, 2, SY, B0 - 3); h.add('gloss:#3a3c46', () => cyl(4, 4, SY, 40), 0, SY / 2, B0); for (const [w, d] of [[4, 1.6], [3.4, 2.3], [2.6, 3.1], [1.4, 3.75]]) h.block(-w, 0, B0 - d, w, SY, B0 + d);
	h.box('black', -20, 0, -38.6, 20, 14, -38.2); // behind the big screen
	for (const z of [-20, -30]) { for (const y of [13.4, 14.2]) for (const d of [-.4, .4]) h.add('metal', () => cyl(.06, .06, 44, 6), 0, y, z + d, 0, 0, H); for (let x = -21; x <= 21; x += 1.5) h.add('metal', () => slab(.05, 1.1, .05), x, 13.8, z + .4, 0, 0, x % 3 ? .75 : -.75).add('metal', () => slab(.05, 1.1, .05), x, 13.8, z - .4, 0, 0, x % 3 ? -.75 : .75); }
	for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) h.add('gloss:#0e0f12', () => box(1.5, .5, .9, .04), s * 17.5, 12.6 - i * .53, -21.6 - i * i * .02, .04 * i, 0, 0); h.box('gloss:#0e0f12', s * 17 - 1.4, 0, -23.6, s * 17 + 1.4, 1.35, -22.7); }
	// ---- the lobby
	h.box('ceil', -52, 6.6, FRONT, 52, 6.75, 42, false).box('ceil', -40, 6.6, 42, 40, 6.75, 50, false); for (let x = -36; x <= 36; x += 9) for (const z of [34, 40, 46]) h.light(x, 6.6, z, 3, .5);
	h.box('gloss:#c8323c', -4.6, .004, FRONT, 4.6, .012, 57, false);
	h.sign('공연장 입구', 0, 4.9, FRONT + .3, 0, 7, 1, '#1c1f2a', '#ffffff', 1);
	for (const x of [-3, 0, 3]) { for (const s of [-1, 1]) { h.box('gloss:#d8dce0', x + s * .62 - .09, 0, 32.4, x + s * .62 + .09, 2.2, 33); } h.box('gloss:#d8dce0', x - .71, 2.2, 32.4, x + .71, 2.42, 33, false); h.add('neon2', () => slab(1.1, .04, .02), x, 2.31, 33.01); } // the gates that find weapons
	for (const s of [-1, 1]) { h.wall('pane', s * 3.71, 32.7, s * 4.6, 32.7, 0, 2.2, [], .06); h.wall('pane', s * 1.29, 32.7, s * 2.29, 32.7, 0, 2.2, [], .06); }
	const counter = (x, w, col, text, kind, label) => { h.box('gloss:' + col, x - w / 2, 0, 38, x + w / 2, 1.05, 38.8).box('marble', x - w / 2 - .1, 1.05, 37.9, x + w / 2 + .1, 1.1, 38.95, false); h.box('gloss:#e8e8ea', x - w / 2, 0, 33.4, x + w / 2, 3.6, 33.6); for (const s of [-1, 1]) h.box('gloss:#e8e8ea', x + s * w / 2 - .08, 0, 33.6, x + s * w / 2 + .08, 3.6, 38); h.box('gloss:' + col, x - w / 2 - .1, 3.3, 38, x + w / 2 + .1, 4.2, 38.5, false); h.sign(text, x, 3.75, 38.53, 0, w * .7, .72, null, '#ffffff', 1.2); h.spot(kind, x, 0, 39.9, label, w / 2); };
	counter(-20, 14, '#3a3fae', '🎫 매표소', 'concert', '매표소 · 공연 표 사기'); counter(20, 9, '#c8327a', '응원봉 · 굿즈', 'concertgoods', '굿즈 가게 · 응원봉 사기'); counter(33, 9, '#c86a1c', '간식', 'food', '간식 사기');
	h.many('cbench', k => k.add('gloss:#d8d4cc', box(2.2, .12, .6, .03), 0, .42, 0).add('black', slab(1.8, .36, .4), 0, .18, 0), [[-10, 0, 48, 0], [10, 0, 48, 0], [-24, 0, 47, 0], [24, 0, 47, 0]], [2.2, .48, .6]);
}
// the tent as a skin; inside: seen from below
function tent(n, inside = false) {
	const ringsR = [0, 6, 14, 24, 36, 48, 56, R + 1.4], y = r => 15.4 + 15.4 * Math.pow(Math.cos(Math.min(1, r / (R + 1.4)) * H), .8), P = [];
	const at = (k, i) => { const r = ringsR[k], a = i / n * PI * 2, fold = (i % 2 ? .55 : -.2) * Math.min(1, r / 24) * (inside ? 0 : 1); return [Math.sin(a) * r, y(r) + fold, Math.cos(a) * r]; };
	for (let k = 0; k < ringsR.length - 1; k++) for (let i = 0; i < n; i++) { const a = at(k, i), b = at(k + 1, i), c = at(k + 1, i + 1), d = at(k, i + 1); (inside ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).forEach(v => P.push(...v)); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
// every seat: [x, y, z, turn, taken]
let _seats = null;
export function seats() {
	if (_seats) return _seats; const L = _seats = [], add = (x, y, z, i, r) => L.push([x, y, z, Math.atan2(-x, -24 - z), hash(i * 3.7 + x, r) > .22]);
	for (const s of [-1, 1]) for (let r = 0; r < ROWS; r++) { for (let i = 0; i < 40; i++) { const z = -18.5 + i * .8; if (Math.abs(z + 8) < .7 || Math.abs(z - 4) < .7) continue; add(s * (26 + (r + .45) * RD), rowY(r), z, i, r + s * 50); } for (let i = 0; i < 25; i++) add(s * (5.9 + i * .8), rowY(r), 14 + (r + .45) * RD, i, r + s * 90); }
	return L;
}
// who is where, in the hall's own measures
const onStage = (x, z) => z < -23.8 && Math.abs(x) < 26 || Math.abs(x) < 2.2 && z < B0 || Math.hypot(x, z - B0) < 4.15;
export function zoneOf(x, z) { if (Math.abs(x) > AX || z > FRONT || z < BACK) return 'lobby'; if (onStage(x, z)) return 'stage'; if (Math.abs(x) < 14 && z < 3) return 'vip'; if (Math.abs(x) < 25.6 && z < FENCE) return 'stand'; return 'seat'; }
const MAY = { seat: ['seat'], stand: ['seat', 'stand'], vip: ['seat', 'stand', 'vip'] };

// ================================================================ the people in the crowd: one drawing per block, moved by the graphics chip
const crowdU = { uBeat: { value: 0 }, uWild: { value: 0 }, uGlow: { value: 0 }, uLit: { value: 1 }, uStick: { value: new THREE.Color() }, uMe: { value: new V3(0, -99, 0) }, uCam: { value: new V3(0, -99, 0) } };
let _fan = null, _fanM = null;
function fanGeo() { // part: 0 clothes, 1 skin, 2 hair, 3 the stick, 4 trousers. arm: 1 hangs from the right shoulder
	if (_fan) return _fan; const L = [], add = (g, x, y, z, part, arm = 0) => { g = g.toNonIndexed(); g.translate(x, y, z); g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(n * 2).map((_, i) => i % 2 ? arm : part), 2)); L.push(g); };
	const tube = (a, b, l, n, sz = 1, sx = 1) => cyl(a, b, l, n).scale(sx, 1, sz); add(tube(.17, .165, .5, 8, .62, 1.12), 0, 1.08, 0, 0); add(tube(.07, .19, .09, 8, .62), 0, 1.37, 0, 0); add(tube(.085, .06, .84, 6), -.09, .42, 0, 4); add(tube(.085, .06, .84, 6), .09, .42, 0, 4); add(tube(.055, .045, .56, 6), .235, 1.07, .02, 0); add(tube(.045, .045, .1, 6), 0, 1.43, 0, 1);
	add(new THREE.SphereGeometry(.112, 8, 6), 0, 1.53, .01, 1); add(new THREE.SphereGeometry(.124, 8, 5, 0, PI * 2, 0, 1.75), 0, 1.545, -.018, 2);
	add(tube(.047, .055, .3, 6), -.25, 1.47, 0, 0, 1); add(tube(.034, .045, .28, 6), -.25, 1.74, 0, 1, 1); add(cyl(.022, .022, .16, 5), -.25, 1.94, 0, 2, 1); add(new THREE.SphereGeometry(.062, 6, 5), -.25, 2.06, 0, 3, 1);
	const n = L.reduce((a, g) => a + g.attributes.position.count, 0), g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['part', 2]]) { const a = new Float32Array(n * s); let o = 0; for (const q of L) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, s)); } return _fan = g;
}
function fanMat() {
	if (_fanM) return _fanM; const m = _fanM = new THREE.MeshStandardMaterial({ roughness: .9 }); m.name = 'concert:fans';
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, crowdU);
		s.vertexShader = 'attribute vec2 part; attribute vec4 fan; uniform float uBeat, uWild; uniform vec3 uMe, uCam; varying vec3 vFan; varying float vLit;\n' + s.vertexShader
			.replace('#include <begin_vertex>', `vec3 transformed = position; {
				float w = clamp(uWild * 1.5 - fan.y * .5, 0., 1.), hop = abs(sin(3.14159 * (uBeat + fan.x * .14)));
				if (part.y > .5) { float a = mix(2.75, sin(3.14159 * uBeat + fan.x * .9) * .5, smoothstep(0., .55, w + fan.z * .25 * step(.05, uWild))), c = cos(a), n = sin(a); vec2 q = transformed.xy - vec2(-.25, 1.33); transformed.xy = vec2(-.25, 1.33) + vec2(q.x * c - q.y * n, q.x * n + q.y * c); transformed.z += .12 * w; }
				transformed.y *= .93 + fan.z * .14; transformed.x += sin(1.5708 * uBeat + fan.x) * .05 * transformed.y * (.3 + uWild); transformed.y += hop * w * .11 * (.4 + fan.y);
				vec3 cloth = vec3(fract(fan.w * 7.), fract(fan.w * 13.), fract(fan.w * 29.)); cloth = mix(vec3(dot(cloth, vec3(.33))), cloth, .45) * (fan.w > .55 ? .5 : .14);
				vFan = part.x < .5 ? cloth : part.x < 1.5 ? mix(vec3(.62, .38, .25), vec3(.8, .56, .42), fan.z) : part.x < 2.5 ? vec3(.02 + .05 * fan.y * fan.y, .015, .012) : part.x < 3.5 ? vec3(.8) : vec3(.03, .035, .05); vLit = step(2.5, part.x) * step(part.x, 3.5) * (.72 + .28 * sin(3.14159 * uBeat + instanceMatrix[3].x * .12 + instanceMatrix[3].z * .09)); }`)
			.replace('#include <project_vertex>', `vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); { vec3 o = instanceMatrix[3].xyz - uMe; float d = length(o.xz); { vec2 l = uCam.xz - uMe.xz, m = instanceMatrix[3].xz; float t = clamp(dot(m - uMe.xz, l) / max(dot(l, l), .01), 0., 1.25); if (uMe.y > -50. && abs(o.y) < 3. && t > .02) { float near = distance(m, uMe.xz + l * t); mvPosition.xyz = mix(instanceMatrix[3].xyz, mvPosition.xyz, smoothstep(.62, .74, near)); } } if (d < 1.15 && abs(o.y) < 1.2) mvPosition.xz += (d > .01 ? o.xz / d : vec2(1., 0.)) * (1.15 - d); } mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
		s.fragmentShader = 'uniform float uGlow, uLit; uniform vec3 uStick; varying vec3 vFan; varying float vLit;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vFan * uLit;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uStick * vLit * uGlow;');
	}; return m;
}
function places(few) { // blocks of people: [x, y, z, turn]
	const B = {}, put = (k, ...p) => (B[k] ||= []).push(p); seats().forEach(([x, y, z, r, on], i) => { if (on && !(few && i % 3)) put((x > 0 ? 'r' : 'l') + (z > 14 ? 'b' : z > -4 ? 's' : 't'), x, y, z, r); });
	const step = few ? 1.5 : .98; for (let z = -21.8, j = 0; z < FENCE - .7; z += step, j++) for (let x = -25, i = 0; x < 25.1; x += step * .8, i++) { const a = x + (hash(i, j) - .5) * .5, b = z + (hash(j, i + 7) - .5) * .45, zone = zoneOf(a, b); if (zone === 'stage' || onStage(a * .8, b) || Math.hypot(a, b - B0) < 5 || Math.abs(Math.abs(a) - 14) < .5 && b < 3.4 || Math.abs(b - 3) < .5 && Math.abs(a) < 14.4) continue; if (Math.abs(a) < 2.4 && b > 5 || Math.abs(Math.abs(a) - 11) < 1.3 && b > 1 && b < 5 || hash(i + 50, j) < (zone === 'vip' ? .12 : .22 + Math.max(0, b) * .02)) continue; put((a > 0 ? 'f' : 'g') + (b > -5 ? 'a' : 'b'), a, 0, b, Math.atan2(-a * .5, -24 - b)); }
	return Object.values(B);
}

// ================================================================ beams of light
let _beam = null; const beamM = (o = {}) => {
	const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#ffffff'); q.addColorStop(.12, '#b0b0b0'); q.addColorStop(.5, '#4a4a4a'); q.addColorStop(1, '#000000'); g.fillStyle = q; g.fillRect(0, 0, 4, 128);
	const m = new THREE.MeshBasicMaterial({ map: canvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o }); m.name = 'concert:beam';
	m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vBn, vBv;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vBn = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vBv = -mvPosition.xyz;'); s.fragmentShader = 'varying vec3 vBn, vBv;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float e = abs(dot(normalize(vBn), normalize(vBv))); diffuseColor.a *= e * e; }'); }; return m;
};
const beamGeo = (r0, r1, l) => { const g = new THREE.CylinderGeometry(r0, r1, l, 14, 1, true); g.translate(0, -l / 2, 0); return g; }; // hangs down from its lamp

// ================================================================ one evening: everything that is only there while somebody is near
export function createConcert(c) {
	// c: { scene, renderer, S, game, npcs, snd, halls(), player(), newHuman, toast, tone, fmt, save, pressed, isMobile, low(), real(), lod(model, distance), item, title, lamps }
	const { scene, renderer, S, game } = c, L5 = 5; let h = null, E = null, st = null, dark = 0, held = null, ok = null, told = -99, hello = -999, cheer = 0, lastRoar = '', wasShow = null, seated = null;
	const hall = () => h ||= SE.halls.find(q => q.id === 'olympic');
	const clock = () => dateNow() / 1000 + (createConcert.skip || 0);
	const local = p => SE.toHall(hall(), p.x, p.z), here = p => { if (!hall() || p.x > 5000 || p.y < h.y - 2 || p.y > h.y + 16) return null; const q = local(p); return Math.hypot(...q) < R - .2 ? q : null; };
	const ticket = () => S.show && (S.show.n === st?.n || S.show.in) ? S.show : null;

	// ------------------------------------------------ the stage, the crowd and the lights
	const own = (o, f) => { o.traverse(m => { m.layers.enable(L5); m.userData.noTrace = true; f?.(m); }); return o; };
	function open() {
		const g = new THREE.Group(), few = c.isMobile || c.low(); g.position.set(h.x, h.y, h.z); g.rotation.y = -h.a; E = { g, few, fans: [], people: [], act: null, tick: 0, cut: 0, shot: 0 };
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), one = new V3(1, 1, 1), at = new V3();
		for (const L of places(few)) { const base = fanGeo(), geo = new THREE.BufferGeometry(); for (const k in base.attributes) geo.setAttribute(k, base.attributes[k]); const a = new Float32Array(L.length * 4), im = new THREE.InstancedMesh(geo, fanMat(), L.length); L.forEach(([x, y, z, r], i) => { im.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromAxisAngle(up, r), one)); a.set([hash(x, z) * 2 - 1, hash(z, x), hash(x + 3, z), hash(x, z + 9)], i * 4); }); geo.setAttribute('fan', new THREE.InstancedBufferAttribute(a, 4)); im.computeBoundingSphere(); im.boundingSphere.radius += 2; im.userData.noTrace = true; g.add(im); E.fans.push(im); }
		// the screens
		const cv = document.createElement('canvas'); cv.width = few ? 480 : 800; cv.height = cv.width * .3; E.cv = cv; E.ctx = cv.getContext('2d'); E.tex = canvasTexture(cv); E.led = new THREE.MeshBasicMaterial({ map: E.tex, fog: false }); E.led.name = 'concert:led';
		const big = new THREE.Mesh(new THREE.PlaneGeometry(36, 10.8), E.led); big.position.set(0, SY + 5.8, -38.05); g.add(own(big));
		if (!few) { E.rt = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 2 }); E.cam = new THREE.PerspectiveCamera(30, 16 / 9, .5, 120); E.cam.layers.set(L5); scene.add(E.cam); }
		E.side = new THREE.MeshBasicMaterial({ map: few ? E.tex : E.rt.texture, fog: false }); E.side.name = 'concert:side'; for (const s of [-1, 1]) { const w = 11.6, p = new THREE.Mesh(few ? new THREE.PlaneGeometry(w, w * .3) : new THREE.PlaneGeometry(w, w * 9 / 16), E.side); p.position.set(s * 27.2, 8.6, -19.3); p.rotation.y = -s * .32; g.add(p); const fr = new THREE.Mesh(slab(w + .3, few ? w * .3 + .3 : w * 9 / 16 + .3, .2), c.black()); fr.position.copy(p.position); fr.rotation.copy(p.rotation); fr.translateZ(-.13); g.add(fr); }
		// tonight's programme, in the lobby and over the door
		const pv = document.createElement('canvas'); pv.width = 1024; pv.height = 512; E.pv = pv; E.ptex = canvasTexture(pv); E.pm = new THREE.MeshBasicMaterial({ map: E.ptex, fog: false }); E.pm.name = 'concert:board'; for (const [x, y, z, r, w] of [[-20, 5.05, 38.6, 0, 3.2], [-9.5, 3.2, FRONT + .32, 0, 5.4], [9.5, 3.2, FRONT + .32, 0, 5.4], [-15, 9.9, R - 1, -.24, 0]]) { if (!w) continue; const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), E.pm); p.position.set(x, y, z); p.rotation.y = r; g.add(p); }
		{ const p = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), E.pm); p.position.set(0, 6.6, R + .75); g.add(p); }
		// lamps on the bars above and on the floor at the back: [x, y, z, up]
		E.lamps = []; for (let i = 0; i < (few ? 8 : 14); i++) E.lamps.push([lerp(-19, 19, i / (few ? 7 : 13)), 13.2, -20, 0]); for (let i = 0; i < (few ? 4 : 9); i++) E.lamps.push([lerp(-17, 17, i / (few ? 3 : 8)), SY + .3, -37, 1]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) E.lamps.push([s * 25, 12, -14 + i * 9, 2]);
		E.beams = new THREE.InstancedMesh(beamGeo(.12, 1.5, 34), _beam ||= beamM(), E.lamps.length + 1); E.beams.frustumCulled = false; E.beams.renderOrder = 5; g.add(own(E.beams)); for (let i = 0; i <= E.lamps.length; i++) E.beams.setColorAt(i, new THREE.Color(0));
		const heads = kit(); for (const [x, y, z, k] of E.lamps) heads.add('gloss:#101114', box(.42, .5, .42, .08), x, y + (k === 1 ? -.05 : .25), z).add('gloss:#101114', cyl(.17, .2, .3, 12), x, y + (k === 1 ? .2 : -.1), z); g.add(own(heads.build()));
		E.jets = new THREE.InstancedMesh(beamGeo(.75, .12, 7).translate(0, 7, 0), new THREE.MeshBasicMaterial().copy(_beam), 8); E.jets.material.onBeforeCompile = _beam.onBeforeCompile; E.jets.material.map = null; E.jets.material.name = 'concert:jet'; E.jets.frustumCulled = false; E.jets.visible = false; E.jets.renderOrder = 6; g.add(own(E.jets)); for (let i = 0; i < 8; i++) E.jets.setColorAt(i, new THREE.Color(.5, .55, .6));
		// light along the edges of the stage
		E.strip = new THREE.MeshBasicMaterial({ fog: false }); E.strip.name = 'concert:strip'; const sg = []; const S1 = (x, y, z, w, d) => { const q = new THREE.Mesh(slab(w, .07, d), E.strip); q.position.set(x, y, z); sg.push(q); }; for (const s of [-1, 1]) { S1(s * 11, SY - .06, -23.98, 18, .06); S1(s * 2.01, SY - .06, -16.6, .06, 14.8); } S1(0, SY + .5, -37.9, 36, .06); { const q = new THREE.Mesh(new THREE.TorusGeometry(4.02, .045, 6, 60).rotateX(H), E.strip); q.position.set(0, SY - .06, B0); sg.push(q); } for (const q of sg) g.add(own(q));
		// paper snow for the last chorus
		E.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.07, .12), confettiM(), few ? 250 : 700); E.conf.frustumCulled = false; E.conf.visible = false; const col = new THREE.Color(); for (let i = 0; i < E.conf.count; i++) { E.conf.setMatrixAt(i, m4.makeTranslation((hash(i, 1) - .5) * 44, hash(i, 2) * 13, lerp(-26, 14, hash(i, 3)))); E.conf.setColorAt(i, col.setHSL(hash(i, 4), .9, .6)); } g.add(own(E.conf));
		scene.add(g);
		// who works here: the clerk, the shop, two at the gate
		E.staff = [[-20, 36.6, 0, '#3a3fae'], [20, 36.6, 0, '#c8327a'], [-5.6, 33.4, .3, '#23262e'], [5.6, 33.4, -.3, '#23262e']].map(([x, z, r, shirt], i) => { const n = human({ skin: '#e2b08c', hair: '#201b18', shirt, pants: '#1c1f28', shoes: '#101114', longHair: i < 2 }); n.seed = 71 + i * 13; put(n, x, 0, z, r); return n; });
		board();
	}
	const human = look => { const n = c.newHuman(look); n.onStage = true; return n; };
	const put = (n, x, y, z, r) => { const [X, Z] = SE.fromHall(h, x, z); n.pos.set(X, h.y + y, Z); n.yaw = r - h.a; n.at = [x, z]; };
	const gone = n => { n.prop?.removeFromParent(); if (n.prop) free(n.prop); n.mic?.removeFromParent(); AS.wantAvatar(n.model, false); scene.remove(n.model); };
	function close() {
		strike(); E.staff.forEach(gone); scene.remove(E.g); if (E.cam) scene.remove(E.cam); E.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); }); _fan = null; for (const k of ['tex', 'ptex', 'rt', 'led', 'side', 'pm', 'strip']) E[k]?.dispose(); E.jets.material.dispose(); E = null; dark = 0; c.snd.gig(null); shell(true);
	}
	// what stands on the stage for an act, and who
	const LOOK = [['#f1c6a4', '#2e2019'], ['#e8b894', '#b88b4d'], ['#dba985', '#1c1512'], ['#f1c6a4', '#92513a'], ['#e2b08c', '#2e2019']];
	const BODY = { f: ['Female_Party_02', 'Female_Adult_15', 'Female_Adult_17', 'Female_Adult_04', 'Female_Adult_09'], m: ['Male_Adult_11', 'Male_Adult_14', 'Male_Adult_17', 'Male_Adult_18', 'Sports_Male_04'] };
	function strike() { E.people.forEach(gone); E.people = []; if (E.set) { E.g.remove(E.set); free(E.set); E.set = null; } E.act = null; }
	function stage(act) {
		strike(); E.act = act; const k = kit(), K = act.kind, [a, b] = act.col, G = x => 'gloss:' + x; let P = [];
		if (K === 'dance') { P = [0, 1, 2, 3, 4].map(i => ({ role: 'dance', sex: 'f', i, home: [(i - 2) * 2.2, -29 - Math.abs(i - 2) * .8] })); for (const s of [-1, 1]) k.add(G(b), box(6, .5, 3, .05), s * 11, SY + .25, -34).add(G(a), box(4, .5, 2.4, .05), s * 12, SY + .75, -34.4); }
		else if (K === 'dj') { P = [{ role: 'dj', sex: 'm', i: 0, home: [0, -33] }, { role: 'dance', sex: 'f', i: 1, home: [-7, -30] }, { role: 'dance', sex: 'f', i: 3, home: [7, -30] }]; k.add(G('#15171d'), box(6, 1.15, 1.2, .06), 0, SY + .57, -32).add('neon2', slab(5.6, .06, .02), 0, SY + .95, -31.38).add('neon2', slab(5.6, .06, .02), 0, SY + .25, -31.38); for (const s of [-1, 1]) k.add('metal', cyl(.24, .24, .05, 24), s * .8, SY + 1.18, -32).add('black', box(.5, .08, .6, .02), s * 1.6, SY + 1.19, -32); k.add('black', box(.7, .1, .6, .02), 0, SY + 1.2, -32); }
		else if (K === 'rap') { P = [{ role: 'sing', sex: 'm', i: 3, home: [0, -28] }, { role: 'dance', sex: 'm', i: 1, home: [-4.5, -30.5] }, { role: 'dance', sex: 'm', i: 0, home: [4.5, -30.5] }, { role: 'dj', sex: 'm', i: 4, home: [0, -35] }]; k.add(G('#1c2420'), box(4, 1.15, 1.1, .05), 0, SY + .57, -34); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add(G('#101210'), box(1.8, 1.2, 1.2, .06), s * (9 + i % 2 * .3), SY + .6 + i * 1.22, -34).add(G('#2a2f2c'), cyl(.42, .42, .04, 20), s * (9 + i % 2 * .3), SY + .6 + i * 1.22, -33.38, H); }
		else { const trio = K === 'trio'; P = trio ? [{ role: 'sing', sex: 'f', i: 0, home: [0, -27.5] }, { role: 'guitar', sex: 'm', i: 1, home: [-3.4, -29] }, { role: 'keys', sex: 'm', i: 2, home: [3.6, -29] }] : [{ role: 'guitar', sex: act.id === 'storm' ? 'm' : 'f', i: 0, home: [0, -27], voice: true }, { role: 'guitar', sex: 'm', i: 1, home: [-5.5, -29] }, { role: 'guitar', sex: 'm', i: 3, home: [5.5, -29], bass: true }, { role: 'drums', sex: 'm', i: 2, home: [0, -34.4] }];
			if (!trio) { k.add(G('#22242b'), box(6, .6, 4, .04), 0, SY + .3, -34); const y = SY + .6, z = -33.4; k.add(G(a), cyl(.5, .5, .5, 24), 0, y + .5, z, H).add('white', cyl(.46, .46, .02, 24), 0, y + .5, z + .26, H); for (const [x, q, r, hh] of [[-.42, .1, .22, 1.0], [.42, .1, .24, 1.0], [.85, -.45, .28, .62], [-.62, -.45, .22, .78]]) k.add(G(a), cyl(r, r, .3, 20), x, y + hh - .15, z + q).add('white', cyl(r * .97, r * .97, .012, 20), x, y + hh + .006, z + q); for (const [x, q, hh] of [[-1.05, 0, 1.35], [1.1, .1, 1.45], [-1.15, -.5, 1.05]]) k.add('gold', cyl(.3, .32, .015, 24), x, y + hh, z + q, .15).add('metal', cyl(.015, .015, hh, 6), x, y + hh / 2, z + q); }
			for (const s of trio ? [1] : [-1, 1]) for (let i = 0; i < 2; i++) k.add(G('#17181c'), box(1.3, 1, .6, .05), s * (7 + i * 1.4), SY + .5, -33).add(G('#2c2e34'), slab(1.15, .8, .02), s * (7 + i * 1.4), SY + .5, -32.69).add(G('#17181c'), box(1.3, .4, .55, .04), s * (7 + i * 1.4), SY + 1.2, -33);
			if (trio) { k.add('black', box(1.5, .12, .42, .03), 3.6, SY + .98, -28.4).add('white', slab(1.36, .02, .16), 3.6, SY + 1.05, -28.3).add('metal', cyl(.02, .02, 1.25, 6), 3.2, SY + .5, -28.4, 0, 0, .6).add('metal', cyl(.02, .02, 1.25, 6), 4, SY + .5, -28.4, 0, 0, -.6); for (const [x, z] of [[-6, -31], [6.4, -31], [-1.8, -32]]) k.add('metal', cyl(.02, .02, 1.7, 6), x, SY + .85, z).add('lamp', ball(.24, 14, 10), x, SY + 1.8, z); } }
		E.set = own(k.build(), m => { m.castShadow = true; }); E.g.add(E.set);
		for (const p of P) { const [skin, hair] = LOOK[p.i], n = human({ skin, hair, shirt: p.i % 2 ? b : a, pants: K === 'dance' ? '#f2f0f4' : '#17181d', shoes: '#f2f2f2', longHair: p.sex === 'f' }); Object.assign(n, p); n.body = AS.PEOPLE.indexOf(BODY[p.sex][p.i]); n.col = [p.i % 2 ? b : a, K === 'dance' ? '#f2f0f4' : p.role === 'dance' ? '#26282e' : '#17181d']; put(n, p.home[0], SY + (p.role === 'drums' ? .6 : 0), p.home[1], 0); instrument(n); E.people.push(n); }
	}
	function instrument(n) {
		if (n.role === 'guitar') { const k = kit(), col = 'gloss:' + n.col[0]; k.add(col, box(.34, .28, .055, .025), -.1, 0, 0).add(col, box(.2, .34, .05, .025), .04, 0, 0).add('dark', slab(n.bass ? .78 : .62, .045, .03), n.bass ? .5 : .42, 0, .02).add('black', box(.16, .07, .03, .01), n.bass ? .94 : .78, 0, .02).add('chrome', slab(.05, .09, .02), -.12, 0, .035).add('black', slab(.05, .1, .02), .02, 0, .035); n.prop = k.build(); n.prop.rotation.z = .32; n.model.add(n.prop); own(n.prop); }
		if (n.role === 'sing') { const k = kit(); k.add('black', cyl(.016, .012, .17, 8), 0, 0, 0).add('metal', ball(.03, 10, 8), 0, .1, 0); n.mic = k.build(); n.mic.position.set(0, -.05, .04); n.mic.rotation.x = H + .35; n.model.userData.handR.add(n.mic); own(n.mic); }
	}
	// where a dancer stands in this bar: all of them change places together
	const FORM = [(i, n) => [(i - (n - 1) / 2) * 2, -28.5], (i, n) => [(i - (n - 1) / 2) * 1.7, -27 - Math.abs(i - (n - 1) / 2) * 1.5], (i, n) => { const a = i / n * PI * 2; return [Math.sin(a) * 2.6, -29 + Math.cos(a) * 2.2]; }, (i, n) => [(i % 2 ? 1 : -1) * (1 + (i >> 1) * 1.6), -28 - (i % 2) * 1.8], (i, n) => [(i - (n - 1) / 2) * 1.35, B0 + 1.6 - Math.abs(i - (n - 1) / 2) * 1.1]];
	function perform(dt) {
		const s = st, b = s.beat, dn = E.people.filter(n => n.role === 'dance').length, block = Math.floor(b / 16), playing = s.part === 'song'; let di = 0;
		for (const n of E.people) {
			let [x, z] = n.home, y = SY + (n.role === 'drums' ? .6 : 0), D = null; const live = playing ? 1 : s.part === 'bye' ? .5 : .25;
			if (n.role === 'dance') { const i = di++; if (E.act.kind === 'dance' && playing) { let f = ((block % 6) + 6) % 6; f = [0, 1, 2, 4, 4, 3][f]; [x, z] = FORM[f](i, dn); if (s.t > s.len - 9) [x, z] = FORM[1](i, dn); } D = { b, k: live, m: playing ? [0, 1, 4, 3, 2, 5, 1, 0][((Math.floor(b / 8) + s.no) % 8 + 8) % 8] : s.part === 'bye' ? 2 : 0 }; }
			else if (n.role === 'sing') { if (playing) { const q = ((block % 5) + 5) % 5; [x, z] = [[0, -28], [-6, -26], [0, -13], [0, B0 + 1], [6, -26]][q]; } D = { b, k: live * .7, m: 6 }; }
			else if (n.role === 'guitar') { if (n.voice && playing && Math.floor(b / 64) % 3 === 2) [x, z] = [0, B0]; D = { b, k: live * .55, m: -1 }; }
			else D = { b, k: live * .45, m: -1 };
			if (s.part === 'bye' && n.role !== 'drums') { const i = E.people.indexOf(n); [x, z] = [(i - (E.people.length - 1) / 2) * 1.5, -26]; if (s.t > 9) D = { b: 0, k: 1, m: 8, bow: smooth(9, 10, s.t) * (1 - smooth(12, 13, s.t)) }; else D.m = 2; }
			// walk there; nobody steps off the edge of the runway
			let [X, Z] = n.at; const far = Math.hypot(x - X, z - Z); if (z > -24 && Z < -24.6 && Math.abs(X) > 1.2) { x = 0; z = -25.2; } else if (z < -24 && Z > -24 && Z > B0 - 3 && Math.abs(X) > 1.2) { x = 0; z = B0 - 3; } if (Z > -24.6 && Z < B0 - 3) x = clamp(x, -1.2, 1.2); if (z > -24 && Math.abs(X) > 1.4 && Z < -24.4) z = Math.min(z, -25);
			const dx = x - X, dz = z - Z, l = Math.hypot(dx, dz), v = Math.min(l, dt * (far > 6 ? 3.6 : 2.1)); if (l > .02) { X += dx / l * v; Z += dz / l * v; } for (const o of E.people) if (o !== n) { const ox = X - o.at[0], oz = Z - o.at[1], q = Math.hypot(ox, oz); if (q < .85 && n.role !== 'drums') { X += (q > .01 ? ox / q : 1) * (.85 - q) * .5; Z += (q > .01 ? oz / q : 0) * (.85 - q) * .5; } } const going = l > .15; let yaw = going && far > 2.5 ? Math.atan2(dx, dz) : Z > -20 && E.act.kind !== 'dance' ? Math.sin(b * .1) * 1.1 : 0; if (n.role === 'dance' && D.m === 3) yaw += Math.sin(b * PI / 4) * .5;
			const w = yaw - h.a - n.yaw, was = n.yaw; put(n, X, y, Z, 0); n.yaw = was + Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 7); n.at = [X, Z]; n.k = going ? 1 : 0; n.run = far > 6 && going ? .6 : 0; if (D && going && far > 1) { D.k *= .35; if (D.m > 0 && D.m !== 6) D.m = 0; }
			n.dance = D; const e = Math.abs(Math.sin(b * PI)), hit = Math.pow(Math.max(0, Math.cos(b * PI * 2)), 3);
			n.hands = undefined; if (n.role === 'guitar') { const bob = D.k * .05 * (.5 - .5 * Math.cos(b * PI * 2)); n.prop.position.set(-.02, 1.03 - bob, .2); n.hands = [.42, 1.2 - bob + Math.sin(b * .8) * .02, .3, .13, 1.0 - bob + (playing ? Math.sin(b * PI * 2) * .06 : 0), .3]; }
			else if (n.role === 'drums') { const t = playing ? 1 : 0; n.hands = [.34, 1.02 + .22 * t * (1 - Math.pow(Math.max(0, Math.cos(b * PI)), 4)), .5, .38, 1.08 + .2 * t * (1 - Math.pow(Math.max(0, Math.cos(b * PI * 2)), 4)), .46]; }
			else if (n.role === 'keys') n.hands = [.2 + Math.sin(b * 1.3) * .08, 1.1 + .02 * hit, .5, .2 + Math.sin(b * .9) * .08, 1.1 + .02 * e, .5];
			else if (n.role === 'dj') n.hands = playing && s.energy > .95 ? [.35, 1.95 + .1 * e, .1, .3, 1.95 + .1 * e, .1] : [.4 + Math.sin(b * .4) * .2, 1.25, .5, .3, playing && Math.floor(b / 8) % 2 ? 1.85 + .1 * e : 1.25, .4];
			dress(n); n.pose({}); show(n);
		}
	}
	function dress(n) { if (!c.real()) return; AS.wantAvatar(n.model, true, n.seed || 0, n.body >= 0 ? [n.body] : null); const r = n.model.userData.rig; if (r && n.worn !== r) { n.worn = r; own(r.av); if (n.col) AS.wear(n.model, { top: n.col[0], bottom: n.col[1], shoes: '#f0f0f0', glow: E.act?.kind === 'dance' || E.act?.kind === 'rap' ? { top: n.col[0], shoes: n.col[0] } : null, glowPower: .22 }); } }
	const eye = new V3(), show = n => { n.model.visible = true; if (n.lit !== n.model.children.length) { n.lit = n.model.children.length; own(n.model); } c.lod(n.model, n.model.position.distanceTo(eye)); };

	// ------------------------------------------------ light
	const C1 = new THREE.Color(), C2 = new THREE.Color(), CW = new THREE.Color(1, .96, .9), tmp = new THREE.Color(), dir = new V3(), down = new V3(0, -1, 0), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), p1 = new V3(), one1 = new V3(1, 1, 1);
	function lights(dt) {
		const s = st, b = s.beat, e = s.energy, hit = Math.pow(.5 + .5 * Math.cos(b * PI * 2), 3), on = s.part === 'change' ? 0 : s.part === 'talk' ? .3 : 1; C1.set(E.act.col[0]); C2.set(E.act.col[1]);
		const mode = ((Math.floor(b / 16) % 5) + 5) % 5, n = E.lamps.length; E.lamps.forEach(([x, y, z, k], i) => {
			const f = i * .7; let pan, tilt; if (k === 1) { pan = Math.sin(b * PI / 8 + f) * .7 + (mode === 2 ? 0 : (i % 2 ? .3 : -.3)); tilt = 2.35 + .35 * Math.sin(b * PI / 8 + f * 2); dir.set(Math.sin(pan) * Math.sin(tilt), -Math.cos(tilt), Math.sin(tilt) * Math.cos(pan)); }
			else if (k === 2) { dir.set(-Math.sign(x) * .75, -.45 + .25 * Math.sin(b * PI / 8 + f), -.6 + .5 * Math.sin(b * PI / 16 + f)); }
			else { pan = mode === 0 ? Math.sin(b * PI / 8) * .9 : mode === 1 ? x * .07 * Math.sin(b * PI / 8) : mode === 2 ? Math.sin(b * PI / 4 + f) : mode === 3 ? (i % 2 ? 1 : -1) * .6 : -x * .05; tilt = mode === 3 ? .3 + .8 * (.5 + .5 * Math.sin(b * PI / 4 + (i % 2) * PI)) : mode === 4 ? .2 : .9 + .35 * Math.sin(b * PI / 8 + f); dir.set(Math.sin(pan) * .9, -Math.cos(tilt), Math.sin(tilt) * (mode === 4 ? -1 : 1)); }
			E.beams.setMatrixAt(i, m1.compose(p1.set(x, y, z), q1.setFromUnitVectors(down, dir.normalize()), one1)); const p = (mode === 2 ? (Math.floor(b * 2) + i) % 3 === 0 ? 1.4 : .15 : .45 + .75 * hit) * e * on * .55; E.beams.setColorAt(i, tmp.copy((i + Math.floor(b / 4)) % 2 ? C1 : C2).multiplyScalar(p)); });
		{ const l = E.people[0], to = l ? l.at : [0, -28]; p1.set(17, 13.5, 6); dir.set(to[0], SY + 1, to[1]).sub(p1).normalize(); E.beams.setMatrixAt(n, m1.compose(p1, q1.setFromUnitVectors(down, dir), one1)); E.beams.setColorAt(n, tmp.setRGB(1, .95, .85).multiplyScalar(s.part === 'change' || s.part === 'intro' && s.t < INTRO - 4 ? 0 : .16)); }
		E.beams.instanceMatrix.needsUpdate = E.beams.instanceColor.needsUpdate = true;
		const k = ((b % 64) + 64) % 64, jet = s.part === 'song' && k < 2.4 && b > 4 && E.act.kind !== 'trio' || s.part === 'intro' && s.t > INTRO - 1.5; E.jets.visible = jet; if (jet) { const t = s.part === 'intro' ? .7 : Math.sin(Math.min(1, k / 2.4) * PI) * (.8 + .2 * Math.sin(b * 60)); for (let i = 0; i < 8; i++) E.jets.setMatrixAt(i, m1.compose(p1.set((i - 3.5) * 4.6 + Math.sign(i - 3.5) * 1.2, SY, -24.6), q1.identity(), dir.set(.6 + t * .5, Math.max(.01, t), .6 + t * .5))); E.jets.instanceMatrix.needsUpdate = true; }
		const last = s.act.songs.length - 1, snow = E.act.kind !== 'trio' && (s.part === 'bye' || s.part === 'song' && s.no === last && s.t > s.len - 24); E.conf.visible = snow; confU.uT.value = s.start % 1000 + s.t + (s.part === 'bye' ? 24 : 0);
		E.strip.color.copy(C1).lerp(C2, .5 + .5 * Math.sin(b * PI / 4)).multiplyScalar(.25 + (on ? 1.6 * (.4 + .6 * hit) * Math.max(.3, e) : .2));
		crowdU.uBeat.value = b; crowdU.uWild.value += ((s.part === 'change' ? 0 : E.act.kind === 'trio' ? e * .45 : e) - crowdU.uWild.value) * Math.min(1, dt * 2); crowdU.uGlow.value = lerp(.6, 2.6, crowdU.uWild.value) * (.4 + .6 * dark); crowdU.uStick.value.set(E.act.col[2]).multiplyScalar(.8); crowdU.uLit.value = lerp(1, .28, dark); E.led.color.setScalar(lerp(.7, 1.15, on)); E.side.color.setScalar(E.few ? 1 : 1.1);
	}
	// called from seoulhalls.js once the light of the building is set: from the lamps of the lobby to a dark hall lit by the show
	function mood({ sun, hemi, scene: s }) {
		if (!E || !st || dark <= .001) return; const b = st.beat, hit = Math.pow(.5 + .5 * Math.cos(b * PI * 2), 3), e = st.energy, idle = st.part === 'change' ? 1 : st.part === 'talk' ? .4 : 0, k = dark;
		C1.set(st.act.col[0]); C2.set(st.act.col[1]); hemi.intensity = lerp(hemi.intensity, .16 + .22 * e * hit + idle * .4, k); hemi.color.lerp(tmp.copy(C1).lerp(C2, .5 + .5 * Math.sin(b * PI / 8)).lerp(CW, .25 + idle * .6), k); hemi.groundColor.lerp(tmp.copy(C2).multiplyScalar(.35), k); s.environmentIntensity = lerp(s.environmentIntensity, .05 + idle * .08, k);
		const key = (st.part === 'intro' ? .25 + 1.6 * smooth(INTRO - 4, INTRO, st.t) : st.part === 'change' ? .7 : 2.1); if (k < .5) sun.intensity *= 1 - k * 2; else { const [x, z] = [SE.fromHall(h, 0, 0), SE.fromHall(h, .22, .86)]; sun.position.copy(sun.target.position).add(dir.set(z[0] - x[0], .5, z[1] - x[1]).normalize().multiplyScalar(200)); sun.intensity = key * (k * 2 - 1); sun.color.copy(CW).lerp(C1, .12); }
		s.fog.color.lerp(tmp.copy(C1).lerp(C2, .5).multiplyScalar(.05 + .05 * e), k); s.fog.density = lerp(s.fog.density, .006, k);
	}
	let open_ = true; const shell = on => { if (on === open_) return; open_ = on; c.halls()?.live.get(h)?.out?.traverse(o => { if (o.isMesh) o.castShadow = on; }); };

	// ------------------------------------------------ the pictures on the screens
	const write = (g, t, x, y, s, max, col = '#fff', w = 900) => { g.fillStyle = col; do g.font = `${w} ${s}px ${FONT}`; while (g.measureText(t).width > max && (s -= 2) > 8); g.fillText(t, x, y); };
	const mmss = t => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`, hhmm = t => new Date(t * 1000).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Seoul' });
	function screen() {
		const g = E.ctx, W = E.cv.width, Hh = E.cv.height, s = st, [a, b] = E.act.col, t = s.beat, u = Hh / 100, hit = Math.pow(.5 + .5 * Math.cos(t * PI * 2), 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
		const bg = g.createLinearGradient(0, 0, W, Hh); bg.addColorStop(0, '#05060c'); bg.addColorStop(.5, '#0c0d1a'); bg.addColorStop(1, '#05060c'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
		if (s.part === 'change') { write(g, '잠시 뒤 공연', W / 2, 26 * u, 13 * u, W * .8, '#aab0c8', 700); write(g, E.act.name, W / 2, 54 * u, 34 * u, W * .8, a); write(g, `${E.act.genre} · ${mmss(s.len - s.t)} 뒤 시작`, W / 2, 82 * u, 12 * u, W * .8, '#ffffff', 700); return E.tex.needsUpdate = true; }
		if (s.part === 'intro') { const k = smooth(0, INTRO, s.t); g.globalAlpha = .25 + .75 * k; for (let i = 0; i < 24; i++) { const q = i / 24 * PI * 2 + s.t * .3; g.strokeStyle = i % 2 ? a : b; g.lineWidth = 2 * u * k; g.beginPath(); g.moveTo(W / 2 + Math.cos(q) * 20 * u, Hh / 2 + Math.sin(q) * 20 * u); g.lineTo(W / 2 + Math.cos(q) * W * k, Hh / 2 + Math.sin(q) * W * k); g.stroke(); } if (s.t > INTRO - 7) write(g, s.t > INTRO - 5 ? s.t > INTRO - 4 ? E.act.name : '1' : '2', W / 2, Hh / 2, (s.t > INTRO - 4 ? 40 + 6 * hit : 70) * u, W * .9); return E.tex.needsUpdate = true; }
		g.globalCompositeOperation = 'lighter'; const pat = ((Math.floor(t / 16) % 4) + 4) % 4;
		if (E.act.kind === 'trio') { for (let j = 0; j < 5; j++) { g.strokeStyle = j % 2 ? a : b; g.globalAlpha = .5; g.lineWidth = 3 * u; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(i / 40 * W, Hh * (.3 + j * .12) + Math.sin(i * .25 + t * .5 + j) * 9 * u); g.stroke(); } for (let i = 0; i < 30; i++) { g.globalAlpha = .3 + .5 * hash(i, 5) * (.5 + .5 * Math.sin(t + i)); g.fillStyle = '#fff'; g.beginPath(); g.arc(hash(i) * W, hash(i, 2) * Hh * .8, 1.2 * u, 0, 7); g.fill(); } }
		else if (pat === 0) { const n = 40; for (let i = 0; i < n; i++) { const v = (.25 + .75 * Math.abs(Math.sin(i * 1.7 + Math.floor(t * 2) * 2.3) * Math.sin(i * .4 + t))) * (.5 + .5 * hit); g.fillStyle = i % 2 ? a : b; g.globalAlpha = .85; g.fillRect(i / n * W + 1, Hh - v * Hh * .85, W / n - 3, v * Hh * .85); } }
		else if (pat === 1) for (let i = 0; i < 9; i++) { const r = ((i / 9 + t / 8) % 1); g.globalAlpha = 1 - r; g.strokeStyle = i % 2 ? a : b; g.lineWidth = (2 + 5 * hit) * u; g.beginPath(); g.arc(W / 2, Hh / 2, r * W * .55, 0, 7); g.stroke(); }
		else if (pat === 2) for (let i = 0; i < 14; i++) { const x = ((i / 14 + t / 16) % 1) * W * 1.2 - W * .1; g.globalAlpha = .35 + .4 * hit; g.fillStyle = i % 2 ? a : b; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 14 * u, 0); g.lineTo(x - 16 * u, Hh); g.lineTo(x - 30 * u, Hh); g.fill(); }
		else for (let j = 0; j < 5; j++) for (let i = 0; i < 17; i++) { const v = hash(i + Math.floor(t) * 3, j); g.globalAlpha = v * v * (.4 + .6 * hit); g.fillStyle = v > .5 ? a : b; g.fillRect(i / 17 * W + 2, j / 5 * Hh + 2, W / 17 - 4, Hh / 5 - 4); }
		g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.shadowColor = '#000'; g.shadowBlur = 8 * u;
		if (s.part === 'talk') write(g, `“${E.act.say[(s.no + s.n) % E.act.say.length]}”`, W / 2, Hh / 2, 26 * u, W * .9); else if (s.part === 'bye') write(g, s.t < 9 ? '고마워요!' : E.act.name, W / 2, Hh / 2, 38 * u, W * .8);
		else { const k = Math.floor(t / 8) % 4; if (k === 0) write(g, E.act.name, W / 2, Hh * .46, (34 + 5 * hit) * u, W * .8); if (s.song[1] && s.t < 14) write(g, `♪ ${s.song[1]} · ${s.song[2]}`, W / 2, 90 * u, 8 * u, W * .8, '#ffffff', 700); }
		g.shadowBlur = 0; E.tex.needsUpdate = true;
	}
	function board() {
		const g = E.pv.getContext('2d'), s = st; g.fillStyle = '#0a0c16'; g.fillRect(0, 0, 1024, 512); g.textBaseline = 'middle'; g.textAlign = 'center'; write(g, s.part === 'change' ? '곧 시작합니다' : '지금 공연 중', 512, 46, 40, 900, '#aab4d8', 700); write(g, s.act.name, 512, 130, 104, 940, s.act.col[0]); g.fillStyle = '#2a3050'; g.fillRect(60, 206, 904, 3);
		for (let i = 1; i < 5; i++) { const q = showAt(s.n + i), y = 206 + i * 64; g.textAlign = 'left'; write(g, hhmm(q.start), 90, y, 46, 200, '#ffffff', 800); write(g, q.act.name, 300, y, 46, 420, q.act.col[2], 800); g.textAlign = 'right'; write(g, q.act.genre, 940, y, 34, 220, '#8a94b8', 600); } E.ptex.needsUpdate = true;
	}
	// the camera of the hall: close to whoever is in front, another view every eight beats
	function film() {
		const s = st, l = E.people[E.act.kind === 'dance' ? Math.floor(s.beat / 8 + 50) % E.people.length : 0]; if (!l) return; const cut = Math.floor(s.beat / 8) % 4, [x, z] = l.at, y = SY + 1.35, a = s.beat * .04, from = cut === 1 ? [x + 3.4, y - .2, z + 6] : cut === 2 ? [x - 6, y + 1.4, z + 9.5] : cut === 3 ? [x - 2.4, y - .5, z + 5] : [x + Math.sin(a) * 2.5, y + .3, z + 8.5];
		E.g.updateMatrixWorld(); E.cam.position.set(...from).applyMatrix4(E.g.matrixWorld); E.cam.up.set(0, 1, 0); E.cam.lookAt(p1.set(x, y - (cut === 2 ? .3 : .15), z).applyMatrix4(E.g.matrixWorld)); const rt = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate, ac = renderer.autoClear, bg = scene.background; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.autoClear = true; scene.background = null; const col = renderer.getClearColor(tmp), al = renderer.getClearAlpha(); C2.copy(col); renderer.setClearColor(0x05060a, 1);
		for (const q of c.suns) q.layers.enable(L5); renderer.setRenderTarget(E.rt); renderer.clear(); renderer.render(scene, E.cam); renderer.setRenderTarget(rt); renderer.setClearColor(C2, al); scene.background = bg; renderer.shadowMap.autoUpdate = sh; renderer.shadowMap.needsUpdate = nu; renderer.autoClear = ac;
	}

	// ------------------------------------------------ who may go where
	const say = t => { if (game.time - told < 2.5) return; told = game.time; c.toast(t); c.tone(420, .12, 'square', .04); };
	function doors(p) {
		if (game.seat?.r.concert && game.wanted) game.seat = null;
		if (p.car || game.ride || p.dead || game.seat || game.inside) { ok = null; return; } const q = here(p.pos), Q = q || local(p.pos); let why = '';
		if (q) {
			const z = zoneOf(...q), T = ticket(); if (game.wanted) why = '👮 보안 요원: 수배 중인 사람은 들어올 수 없어요'; else if (z !== 'lobby') {
				if (!T) why = S.show ? `🎫 ${showAt(S.show.n).act.name} 공연은 ${hhmm(showAt(S.show.n).start)}에 시작해요` : '🎫 표가 있어야 들어갈 수 있어요. 왼쪽 매표소에서 살 수 있어요'; else if (z === 'stage') why = '👮 보안 요원: 무대에는 올라갈 수 없어요'; else if (!MAY[T.g].includes(z)) why = z === 'vip' ? '🎫 여기는 VIP 구역이에요' : '🎫 여기는 스탠딩 구역이에요. 계단 위 빈자리에 앉아 보세요';
				else if (!T.in) { T.in = true; c.save(); c.toast(`🎤 ${GRADES[T.g][0]} 입장! 나갈 때까지 계속 볼 수 있어요`); c.tone(880, .12, 'sine', .07); c.tone(1320, .16, 'sine', .05); }
			} else if (T?.in && Math.abs(Q[1] - FRONT) > 4) { T.in = false; if (T.n !== st.n) { S.show = null; c.toast('🎫 다음 공연은 매표소에서 새 표를 사 주세요'); } c.save(); }
		}
		if (!q && S.show?.in) { if (S.show.n === st.n) S.show.in = false; else S.show = null; c.save(); }
		if (why) { say(why); if (ok && !game.wanted) p.pos.copy(ok); else { ok = null; const [x, z] = game.wanted ? SE.fromHall(h, 0, R + 5) : SE.fromHall(h, 0, FRONT + 6); p.pos.set(x, h.y, z); } p.vel?.set(0, 0, 0); } else (ok ||= new V3()).copy(p.pos);
	}
	const peace = () => { const p = c.player(); return !!p && !p.car && !game.ride && !game.inside && !!here(p.pos); }, safe = p => !!(p && hall() && here(p));
	function weapons(p) { const q = peace(); if (q && p.weapon) { if (held == null) c.toast('🧳 무기는 보관소에 맡겼어요. 나갈 때 돌려받아요'); held = p.weapon; p.weapon = 0; p.reload = 0; } if (!q && held != null) { if (S.weapons[held] && !p.weapon) p.weapon = held; held = null; } }

	// ------------------------------------------------ tickets and light sticks
	function buy(n, g) { const [t, price] = GRADES[g]; if (S.cash < price) return; S.cash -= price; if (S.show && !S.show.in) S.cash += GRADES[S.show.g][1]; S.show = { n, g }; /* a ticket not used yet is given back */ if (g === 'vip') S.lightstick = true; c.save(); c.toast(`🎫 ${showAt(n).act.name} · ${t} 표를 샀어요`); c.tone(880, .12, 'sine', .07); }
	function shop(kind, list, reopen) {
		const head = (t, d, col) => { const b = document.createElement('div'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:${col}"></span><span class="d"><strong></strong><small></small></span>`; b.querySelector('strong').textContent = t; b.querySelector('small').textContent = d; list.append(b); };
		const item = (t, d, price, off, fn, col, own_ = '') => { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:${col}"></span><span class="d"><strong>${t}</strong><small>${d}</small></span><em>${own_ || c.fmt(price)}</em>`; b.disabled = off || S.cash < price; b.onclick = () => { fn(); reopen(); }; list.append(b); };
		if (kind === 'concertgoods') { c.title('✨ 응원봉 · 굿즈', '응원봉은 공연장 안에서 응원할 때 켜져요.'); item('응애 공식 응원봉', '공연하는 팀 색으로 저절로 바뀌어요', STICK, !!S.lightstick, () => { S.cash -= STICK; S.lightstick = true; c.save(); c.toast('✨ 응원봉을 샀어요'); }, '#ff9ad0', S.lightstick ? '있음' : ''); return; }
		const s = stateAt(clock()), T = S.show; c.title('🎫 올림픽체조경기장 매표소', '공연은 하루 종일 이어져요. 표 한 장으로 나갈 때까지 볼 수 있어요.');
		if (T) head(`내 표: ${showAt(T.n).act.name} · ${GRADES[T.g][0]}`, T.n === s.n ? '지금 들어갈 수 있어요. 입구는 가운데예요' : `${hhmm(showAt(T.n).start)} 시작`, '#ffe08a');
		for (let i = s.left < 60 ? 1 : 0; i < 4; i++) { const q = showAt(s.n + i), now = i === 0; head(`${now ? '🔴 ' : ''}${q.act.name}`, `${q.act.genre} · ${now ? s.part === 'change' ? '곧 시작' : `공연 중 · ${Math.ceil(s.left / 60)}분 남음` : `${hhmm(q.start)} 시작`}`, q.act.col[0]); for (const g in GRADES) { const mine = T?.n === q.n && T.g === g; item(GRADES[g][0], GRADES[g][2], GRADES[g][1], mine, () => buy(q.n, g), q.act.col[2], mine ? '내 표' : ''); } }
	}
	// ------------------------------------------------ sitting down, and cheering
	function prompt() {
		const p = c.player(), q = here(p.pos); if (!E || !q || !ticket()?.in) return ''; const z = zoneOf(...q); if (z === 'lobby' || z === 'stage') return '';
		let s = null, bd = 1.1; for (const k of seats()) if (!k[4] && Math.abs(k[1] + h.y - p.pos.y) < .5) { const d = Math.hypot(k[0] - q[0], k[2] - q[1]); if (d < bd) { bd = d; s = k; } }
		if (s) { if (c.pressed.has('f')) { c.pressed.delete('f'); sit(s); } return '<kbd>F</kbd> 자리에 앉기'; }
		if (st.part === 'change') return `다음 공연 ${st.act.name} · ${Math.ceil(st.len - st.t)}초 뒤 시작`; if (c.pressed.has('f')) { c.pressed.delete('f'); cheer = cheer > 0 ? 0 : 12; if (cheer) c.snd.roar?.(.35, 1.2); } return cheer > 0 ? '<kbd>F</kbd> 응원 그만하기' : `<kbd>F</kbd> ${S.lightstick ? '응원봉 흔들며 ' : ''}응원하기`;
	}
	function sit(k) { const [x, z] = SE.fromHall(h, k[0], k[2]), v = [x, h.y + k[1] + .98, z, k[3] - h.a]; game.seat = { t: 0, on: false, r: { concert: true, floor: h.y + k[1], name: '객석', x, z, price: 0, air: false, cam: 4, secs: 1e7, seat: () => v, hint: () => '<kbd>F</kbd> 일어나기' } }; seated = v; }
	let stick = null; function wave(p, dt) {
		const on = cheer > 0 && !!st && here(p.pos) && !game.seat; cheer = Math.max(0, cheer - dt); if (!on) { if (p.dance) p.dance = null; if (stick) stick.visible = false; return; }
		p.dance = Math.hypot(p.vel?.x || 0, p.vel?.z || 0) > .5 ? null : { b: st.beat, k: .9, m: 7 }; if (!S.lightstick) return; if (!stick) { stick = new THREE.Group(); const a = new THREE.Mesh(cyl(.018, .022, .2, 10), c.black()), b = new THREE.Mesh(ball(.06, 14, 10), new THREE.MeshBasicMaterial({ fog: false })); b.position.y = .15; stick.add(a, b); stick.bulb = b.material; stick.position.set(0, -.05, .03); stick.rotation.x = PI - .5; }
		if (stick.of !== p.model) { stick.of = p.model; (p.model.userData.rig?.handM || p.model.userData.handR).add(stick); } stick.visible = !!p.dance; stick.bulb.color.set(st.act.col[2]).multiplyScalar(1.6 + .8 * Math.cos(st.beat * PI * 2));
	}

	// ------------------------------------------------ every frame
	function update(dt, still) {
		if (!hall() || !h.y) return; const p = c.player(); if (!p) return; st = stateAt(clock()); h.mood = mood; eye.copy(c.camera.position);
		if (S.show && S.show.n < st.n && !S.show.in) { S.show = null; c.save(); }
		const away = p.pos.x > 5000 || still, d = away ? 1e9 : Math.hypot(p.pos.x - h.x, p.pos.z - h.z), live = c.halls()?.live.get(h); weapons(p); if (d < 90) doors(p);
		if (d < 110 && live?.in && !E) open(); else if (E && (d > 145 || !live?.in)) close(); if (d < 130) for (const n of c.npcs) if (n.hall?.h === h) n.safe = true;
		wave(p, dt); if (d < 95 && !p.car && game.time - hello > 600) { hello = game.time; c.toast(`🎤 올림픽체조경기장 · ${st.part === 'change' ? '곧' : '지금'} ${st.act.name} 공연`); }
		if (!E) return; E.tick++; const q = here(p.pos), inHall = q && zoneOf(...q) !== 'lobby'; const want = q && Math.abs(q[0]) < AX + 1 && q[1] < FRONT + 2 ? clamp((FRONT + 2 - q[1]) / 13, 0, 1) : 0; dark += clamp(want - dark, -dt * 1.6, dt * 1.6); shell(dark < .02);
		if (E.act !== st.act) { if (st.part !== 'change' || st.t > 3) stage(st.act); else if (!E.act) stage(st.act); } if (E.tick % 240 === 1) board();
		// the hall is only at work when somebody can see it
		const see = d < 70, act = E.people; for (const im of E.fans) im.visible = see; E.beams.visible = see; if (see) { crowdU.uMe.value.set(...(q ? [q[0], p.pos.y - h.y, q[1]] : [0, -99, 0])); { const e = SE.toHall(h, eye.x, eye.z); crowdU.uCam.value.set(e[0], eye.y - h.y, e[1]); } if (st.part === 'change') for (const n of act) { n.model.visible = false; } else perform(dt); lights(dt); if (E.set) E.set.visible = true; if (E.tick % (E.few ? 8 : 4) === 0) screen(); if (E.rt && inHall && st.part !== 'change' && E.tick % 3 === 0) film(); } else for (const n of act) n.model.visible = false;
		for (const n of E.staff) { const [x, z] = n.at, D = q ? Math.hypot(q[0] - x, q[1] - z) : 99; n.model.visible = d < 90; if (d >= 90) continue; if (D < 9) { const a = Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z), w = a - n.yaw; n.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 4); } if (c.real() && d < 75) AS.wantAvatar(n.model, true, n.seed); n.pose({}); c.lod(n.model, n.model.position.distanceTo(eye)); }
		sound(d, q);
	}
	function sound(d, q) {
		const s = st, near = q ? zoneOf(...q) === 'lobby' ? .3 : 1 : .22 * clamp(1 - (d - R) / 45, 0, 1), k = q ? smooth(FRONT + 3, FRONT - 14, q[1]) : 0, vol = near >= .3 ? lerp(.3, 1, k) : near; c.snd.gig(s.song && vol > .01 ? { file: s.song[0], at: s.t, vol: vol * smooth(0, 1, s.t) * smooth(0, 1.5, s.len - s.t), cut: q ? lerp(500, 20000, k * k) : 260 } : null, q ? lerp(.12, s.part === 'change' ? .5 : .32, k) : 0);
		const id = s.n + s.part + s.no; if (id !== lastRoar) { const first = !lastRoar; lastRoar = id; if (!first && q && s.part !== 'change') c.snd.roar?.((s.part === 'intro' ? .8 : s.part === 'bye' ? 1 : .6) * Math.max(.15, k), 1); if (!first && k > .5 && s.part === 'talk') c.toast(`🎤 ${s.act.name}: “${s.act.say[(s.no + s.n) % s.act.say.length]}”`); }
	}
	return { update, mood, peace, safe, near: () => { const p = c.player(), h = hall(); return !!(p && h && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < 200); }, prompt, shop, stateAt, showAt, get on() { return E; }, get state() { return st; }, get dark() { return dark; }, get hall() { return hall(); }, buy, film, refuse: () => say('🧳 무기는 보관소에 있어요. 공연장에서는 꺼낼 수 없어요') };
}
const confU = { uT: { value: 0 } }; let _conf = null;
function confettiM() {
	if (_conf) return _conf; const m = _conf = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.name = 'concert:paper';
	m.onBeforeCompile = s => { s.uniforms.uT = confU.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 o = instanceMatrix[3].xyz; float a = uT * (2. + fract(o.x * 7.)) + o.z, c = cos(a), n = sin(a); vec3 transformed = vec3(position.x * c, position.y * n, position.x * n + position.y * c); transformed.y += mod(o.y - uT * (1.1 + fract(o.z * 3.) * .6), 13.) - o.y; transformed.x += sin(a * .4) * .5;'); }; return m;
}
