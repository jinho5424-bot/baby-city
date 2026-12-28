// Who rents the floors above the shops of Seoul. The sign on the wall (seoulsigns.js), the floor behind it (floorplan.js) and the map
// (mapsteps.js) all read it from here, so a sign never names a place that is not there. All names are made up.
import { PLACES, KIND } from './seoulland.js';

// [name on the sign, room (buildings.js), what its counter does (services.js), subject of an academy (lessons.js)]
export const ACADEMIES = [
	['응애수학학원', 'academy', null, 'math'], ['옹알이 영어학원', 'academy', null, 'english'], ['까꿍 논술학원', 'academy', null, 'essay'], ['걸음마 과학학원', 'academy', null, 'science'], ['응애 코딩학원', 'academy', null, 'coding'],
	['꼬물꼬물 미술학원', 'academy', null, 'art'], ['딸랑이 피아노학원', 'academy', null, 'piano'], ['아장아장 태권도학원', 'dojo', 'dojo'], ['응애 한자학원', 'academy', null, 'hanja'], ['옛날옛적 역사학원', 'academy', null, 'history'], ['젖병 입시학원', 'academy', null, 'exam'], ['뒤집기 댄스학원', 'academy', null, 'dance'],
];
const OTHERS = [
	['까까 당구장', 'pool'], ['유치 치과의원', 'dental'], ['낮잠 스터디카페', 'study', 'study'], ['응애 PC방', 'pc', 'snack'], ['맥박 한의원', 'medical'], ['배냇머리 헤어', 'barber'], ['걸음마 부동산', 'office', 'realty'], ['응애 헬스장', 'gym', 'gym'], ['옹알이 노래방', 'karaoke'], ['분유라떼 카페', 'cafe'],
	['응애 법률사무소', 'office', 'law'], ['돼지저금통 세무회계', 'office', 'tax'], ['튼튼 내과의원', 'medical'], ['뽀얀 피부과의원', 'medical'], ['우유 한잔 호프', 'skybar'], ['까꿍 스크린골프', 'play'], ['그림책 만화카페', 'library', 'book'], ['뒤집기 필라테스', 'gym', 'pilates'], ['맘마 고깃집', 'food'], ['꿈나라 안경원', 'shop', 'optic'],
];
export const SEOUL_TENANTS = [...ACADEMIES, ...OTHERS];

// the streets of Seoul known for their academies: [name on the map, stations in the middle of it, how far they reach]
export const ACADEMY_STREETS = [['대치동 학원가', ['대치', '한티', '도곡'], 750], ['목동 학원가', ['오목교', '목동'], 750], ['중계동 학원가', ['중계', '하계'], 900], ['노량진 학원가', ['노량진'], 600], ['서초 학원가', ['교대', '강남'], 450]];
let mids = null;
export const academyStreets = () => mids ||= ACADEMY_STREETS.flatMap(([name, st, r]) => { const L = PLACES.stations.filter(s => st.includes(s.name)); return L.length ? [{ name, L, r, x: L[0].x, z: L[0].z }] : []; });
const dense = (x, z) => academyStreets().some(a => a.L.some(s => Math.hypot(s.x - x, s.z - z) < a.r));

const mix = (a, b) => { let h = Math.imul(a ^ b * 0x9e3779b1, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
const seed = b => mix(Math.round(b.x0 * 10), Math.round(b.z0 * 10));
// a house whose upper floors are let to businesses
export const letOut = b => b.k === KIND.shop && !(b.from > 1) && b.L > 1 && b.L < 10;
// the floors from the second one up: numbers into SEOUL_TENANTS
export function tenantsOf(b) {
	if (b.lets) return b.lets; if (!letOut(b)) return b.lets = [];
	const s = seed(b), n = ACADEMIES.length, share = dense((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) ? 82 : 34, out = [];
	for (let f = 2; f <= b.L; f++) { const q = mix(s, f), school = q % 100 < share, size = school ? n : OTHERS.length; let i = (q >>> 8) % size; for (let k = 0; k < size && out.includes((school ? 0 : n) + i); k++) i = (i + 1) % size; out.push((school ? 0 : n) + i); }
	return b.lets = out;
}
export const floorOf = i => { const [label, kind, svc, ac] = SEOUL_TENANTS[i]; return { kind, label, sign: label, svc, ac }; };
