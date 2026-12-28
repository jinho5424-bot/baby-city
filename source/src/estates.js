// The expensive homes of Seoul: where they stand, what they cost and how the flat is furnished when it is bought.
// The house itself with its lobby is a plan in seoulplans.js, the rooms are those of home.js.
import * as SE from './seoulland.js';

const V = '부동산 집 사기 고급 아파트 펜트하우스 부자 ';
// look: how the house is dressed. up: how high the flat lies. size: width, depth, height of the rooms and how many pieces fit in
export const ESTATES = [
	{ id: 'thehing', name: '한남더힝', price: 9000000, say: '남산 자락 언덕 위 · 울음소리도 안 새어 나가는 집', x: -11356, z: -12982, a: -55, w: 89, d: 24, top: 27, look: 'stone', up: 21, size: [21, 14, 3.8, 60], words: V + '한남더힐 한남동 언덕' },
	{ id: 'naptime', name: '나인원한잠', price: 12000000, say: '한남동 돌담 안 · 낮잠이 솔솔 오는 집', x: -12137, z: -13024, a: -130, w: 26, d: 110, top: 30, look: 'bronze', up: 24, size: [22, 15, 4, 64], words: V + '나인원한남 한남동' },
	{ id: 'burp', name: '트림하제', price: 7500000, say: '서울숲 옆 한강 앞 · 먹고 나서 시원하게', x: -8392, z: -13251, a: -122, w: 35, d: 42, top: 157, look: 'glass', up: 138, size: [18, 14, 3.6, 54], words: V + '트리마제 성수동 서울숲 한강뷰' },
	{ id: 'galbaby', name: '갤러리아기 포레', price: 8500000, say: '서울숲이 앞마당 · 벽에 낙서해도 작품', x: -8624, z: -14050, a: 78, w: 40, d: 43, top: 172, look: 'dark', up: 150, size: [20, 14, 3.8, 58], words: V + '갤러리아포레 성수동 서울숲' },
	{ id: 'ajangcro', name: '아장크로 서울포레스트', price: 14000000, say: '성수동 200m · 아장아장 걸어서 서울숲', x: -8493, z: -13865, a: -123, w: 50, d: 34, top: 200, look: 'glass', up: 182, size: [23, 15, 4.2, 66], words: V + '아크로서울포레스트 성수동 서울숲' },
	{ id: 'mamma', name: '더맘마하우스 청담', price: 18000000, say: '한 층에 한 집 · 맘마는 룸서비스로', x: -7537, z: -11848, a: -70, w: 69, d: 22, top: 73, look: 'bronze', up: 62, size: [24, 16, 5.2, 70], words: V + '더펜트하우스청담 PH129 청담동 한강뷰' },
	{ id: 'babble', name: '타워옹알리스', price: 6500000, say: '도곡동 66층 · 이웃끼리 옹알옹알', x: -7488, z: -7664, a: -28, w: 42, d: 42, top: 234, look: 'dark', up: 205, size: [18, 14, 3.5, 54], words: V + '타워팰리스 도곡동 강남' },
	{ id: 'onebaby', name: '원베이비', price: 7000000, say: '반포 한강 바로 앞 · 아기는 하나, 한강은 통째로', x: -12629, z: -9851, a: -28, w: 52, d: 52, top: 110, look: 'cream', up: 96, size: [19, 14, 3.6, 56], words: V + '래미안원베일리 반포동 한강뷰' },
	{ id: 'signi', name: '시그니앙 레지던스', price: 30000000, say: '응애월드타워 60층 · 구름 위에서 앙!', hall: 'tower555', up: 262, size: [26, 17, 5, 76], words: V + '시그니엘 롯데월드타워 잠실' },
];
export const sites = ESTATES.filter(q => !q.hall).map(q => ({ kind: 'estate', e: '🏰', ...q }));
export const estate = id => ESTATES.find(q => q.id === id);
const hallOf = q => SE.halls.find(h => h.id === (q.hall || q.id));
export const spotOf = q => { const h = hallOf(q), s = h?.spots.find(s => s.kind === 'estate' && s.id === q.id); if (!s) return null; const [x, z] = SE.fromHall(h, s.x, s.z); return { x, z, y: h.y + s.y, yaw: Math.PI / 2 * (s.face ?? 0) - h.a }; };
// out of the front window: seen from the outer wall on the side with the best view, which is the way to the river or the park
export function outlook(q) {
	const h = hallOf(q), goal = { thehing: [-11900, -11700], naptime: [-12300, -11600], burp: [-8700, -12600], galbaby: [-8000, -13600], ajangcro: [-8300, -12700], mamma: [-7700, -12700], babble: [-7700, -6500], onebaby: [-12300, -10900], signi: [-4300, -11700] }[q.id];
	let best = null, bd = 9; for (let i = 0; i < 4; i++) { const yaw = i * Math.PI / 2 - h.a, d = Math.abs(Math.atan2(Math.sin(yaw - Math.atan2(goal[0] - h.x, goal[1] - h.z)), Math.cos(yaw - Math.atan2(goal[0] - h.x, goal[1] - h.z)))); if (d < bd) { bd = d; best = { yaw, o: (i % 2 ? h.w : h.d) / 2 + 1.2 }; } }
	return { x: h.x + Math.sin(best.yaw) * best.o, y: h.y + q.up, z: h.z + Math.cos(best.yaw) * best.o, yaw: best.yaw };
}
// what home.js needs to know to open the door
export function open(home, q) { const s = spotOf(q); home.enter('e_' + q.id, q.name, { x: s.x, z: s.z, exit: s, view: outlook(q), size: q.size, fit: q.size }); }
