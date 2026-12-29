// What the big map tells at each step of zooming: regions, then the parts of town (gu), sights, neighbourhoods and stations, streets, and at last every shop.
import { schoolAt } from './schools.js';
import * as SE from './seoulland.js';
import DONG from './seouldong.json';
import { SHOPS, TYPE, signOf } from './seoulnames.js';
import { CITIES } from './land2.js';
import { ACADEMIES, SEOUL_TENANTS, letOut, tenantsOf } from './tenants.js';

// from: pixels per metre at which the step begins
export const STEPS = [
	{ from: 0, name: '지역', say: '도시와 대륙' }, { from: .0125, name: '구', say: '구 이름과 경계' }, { from: .035, name: '명소', say: '명소와 지하철 노선' },
	{ from: .1, name: '동네', say: '동 이름과 지하철역' }, { from: .5, name: '길', say: '길 이름, 병원·학교·은행' }, { from: 1.35, name: '가게', say: '가게와 역 출구, 집' },
];
export const stepOf = k => { let i = STEPS.length - 1; while (i && k < STEPS[i].from) i--; return i; };
const LEGEND = [['#8fe3ff', '구 이름', 1, 4], ['#f5efd8', '지역 이름', 0, 5], ['#ffe08a', '명소·탈것', 2, 5], ['#4ac07a', '지하철역', 3, 5], ['#c9f2b0', '동 이름', 3, 4], ['#dfe6ee', '길 이름', 4, 5], ['#ff8a8a', '병원·약국', 4, 5], ['#ffd76a', '은행·증권사·보석상', 4, 5], ['#b8d0e0', '관공서·학교', 4, 5], ['#8fd0ff', '호텔·공항·집', 4, 5], ['#c9a0ff', '놀 곳·사업체 (매물)', 4, 5], ['#ff5a5a', '주유소', 4, 5], ['#3ad07a', '편의점·시장', 5, 5], ['#ffa45a', '음식점', 5, 5], ['#c9a27a', '카페·빵집', 5, 5], ['#e7a0d0', '옷·미용·쇼핑', 5, 5], ['#a8a090', '공장·창고', 5, 5], ['#b0a89c', '집·아파트', 5, 5], ['#ff4fd8', '목적지', 0, 5]];
export const legend = k => { const s = stepOf(k); return LEGEND.filter(q => s >= q[2] && s <= q[3]); };

// is this place told at this step? from and to are steps; without them the kind of place decides
const TIER = [1, 2, 4, 5, 5];
export const shown = (q, s) => s >= (q.from ?? TIER[q.tier]) && s <= (q.to ?? 9);

// names that never change: regions, parts of town and neighbourhoods
export function areaNames() {
	const L = [], zone = (x, z, label, o) => L.push({ x, z, label, zone: true, tier: 0, e: '📍', col: '#f5efd8', words: '', area: '', ...o });
	zone(1480, 900, '응애마을', { to: 1, size: 14 }); zone(-500, 6800, '응애 아메리카', { from: 0, to: 0, size: 14 });
	for (const c of CITIES) if (c.name) L.push({ ...L[0], x: c.cx, z: c.cz, label: c.name, from: 1, to: 2, size: 12 });
	if (!SE.S.ready) return L; zone(-12500, -14500, '서울', { from: 0, to: 0, size: 20 }); zone(-22500, -26500, '고양', { from: 0, to: 0, size: 13 }); zone(-1500, -24500, '남양주', { from: 0, to: 0, size: 13 }); zone(-28500, -6500, '부천', { from: 0, to: 0, size: 13 }); zone(-1500, -3800, '성남', { from: 0, to: 0, size: 13 });
	for (const [label, x, z] of DONG) zone(x, z, label, { tier: 1, from: 3, to: 4, fill: '#c9f2b0', words: '동네 동', area: SE.guAt(x, z) });
	return L;
}

// what only the part of Seoul in view has: streets, exits, shops and public buildings
const KIND = SE.KIND, WHAT = { [KIND.school]: ['학교', '🏫', '#b8d0e0', 4], [KIND.hospital]: ['응애병원', '🏥', '#ff8a8a', 4], [KIND.church]: ['교회', '⛪', '#b8d0e0', 4], [KIND.civic]: ['관공서', '🏛', '#b8d0e0', 4], [KIND.hotel]: ['호텔', '🏨', '#8fd0ff', 4], [KIND.apt]: ['아파트', '🏢', '#b0a89c', 5] };
const SHOP = { 1: ['🏪', '#3ad07a'], 2: ['☕', '#c9a27a'], 3: ['🍴', '#ffa45a'], 4: ['🏦', '#ffd76a'], 5: ['💊', '#ff8a8a'], 6: ['👕', '#e7a0d0'], 7: ['🛒', '#3ad07a'], 8: ['⛽', '#ff5a5a'], 9: ['🚓', '#b8d0e0'], 10: ['🎤', '#c9a0ff'], 11: ['💇', '#e7a0d0'], 12: ['🏨', '#8fd0ff'], 13: ['🏥', '#ff8a8a'], 14: ['🔧', '#a8a090'], 15: ['📱', '#e7a0d0'], 16: ['💪', '#c9a0ff'], 17: ['🏬', '#b8c4cc'] }, SOON = new Set(['4', '5', '8', '9', '13']);
export function local(x0, z0, x1, z1, k) {
	const s = stepOf(k), S = SE.S, L = []; if (s < 4 || !S.ready || z0 > S.z1 || x1 < S.x0 || x0 > S.x1) return L;
	const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, by = new Map(), lim = s > 4 ? 6 : 4;
	for (const e of SE.edgesNear(cx, cz, Math.max(x1 - x0, z1 - z0) / 2)) { const n = SE.E.name[e]; if (!n || SE.E.c[e] > lim) continue; const i = (SE.E.p0[e] + SE.E.p0[e + 1]) >> 1, x = SE.P.x[i], z = SE.P.z[i]; if (x < x0 || x > x1 || z < z0 || z > z1) continue; const d = Math.hypot(x - cx, z - cz), o = by.get(n); if (!o || d < o.d) by.set(n, { d, x, z, c: SE.E.c[e] }); }
	for (const [n, q] of [...by].sort((a, b) => a[1].c - b[1].c).slice(0, 40)) L.push({ x: q.x, z: q.z, label: SE.NAMES[n], zone: true, road: true, tier: 3, fill: '#dfe6ee' });
	if (s > 4) for (const q of SE.PLACES.exits) if (q.n && q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1) L.push({ x: q.x, z: q.z, label: q.n + '번 출구', e: '🚇', col: '#4ac07a', tier: 2 });
	for (let i = Math.floor((x0 - S.x0) / SE.CHUNK); i <= Math.floor((x1 - S.x0) / SE.CHUNK); i++) for (let j = Math.floor((z0 - S.z0) / SE.CHUNK); j <= Math.floor((z1 - S.z0) / SE.CHUNK); j++) for (const b of SE.chunkIJ(i, j)?.B || []) {
		if (b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue; const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, w = WHAT[b.k];
		if (w && s >= w[3] && (b.k !== KIND.apt || b.L > 9) && (b.x1 - b.x0) * (b.z1 - b.z0) > 260) { if (!SE.sightOf(b) && !(b.k === KIND.school && schoolAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)?.name)) L.push({ x, z, label: w[0], e: w[1], col: w[2], tier: w[3] === 4 ? 2 : 4 }); } else if (b.k === KIND.hanok && s > 4 && b.L > 1) L.push({ x, z, label: '궁궐 전각', e: '🏯', col: '#ffe08a', tier: 2 }); else if (s > 4 && letOut(b)) { const n = tenantsOf(b).findIndex(i => i < ACADEMIES.length); if (n >= 0) L.push({ x, z, label: `${SEOUL_TENANTS[b.lets[n]][0]} ${n + 2}층`, e: '🎒', col: '#ffe08a', tier: 3 }); }
	}
	for (let i = Math.floor((x0 - S.x0) / SE.CHUNK); i <= Math.floor((x1 - S.x0) / SE.CHUNK); i++) for (let j = Math.floor((z0 - S.z0) / SE.CHUNK); j <= Math.floor((z1 - S.z0) / SE.CHUNK); j++) { const R = SE.chunkIJ(i, j)?.real; if (!R) continue; const see = q => q[0] > x0 && q[0] < x1 && q[1] > z0 && q[1] < z1;
		for (const q of R.shops) { const soon = SOON.has(String(q[2])); if ((s > 4 || soon) && TYPE[q[2]] && SHOP[q[2]] && see(q)) L.push({ x: q[0], z: q[1], label: SHOPS[signOf(q)][0], e: SHOP[q[2]][0], col: SHOP[q[2]][1], tier: soon ? 2 : 3 }); }
		if (s > 4) for (const q of R.stops) if (q[2] && see(q)) L.push({ x: q[0], z: q[1], label: q[2], e: '🚏', col: '#6ab0ff', tier: 3 });
	}
	return L;
}
