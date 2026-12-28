// What is on every floor of every building. Pure data worked out from the building itself, so the rooms inside (buildings.js),
// the lift's directory and the signs outside (streets.js) always agree, on every player's screen.
import { schoolPlan } from './schoolrooms.js';
import { letOut, tenantsOf, floorOf } from './tenants.js';
import { KIND } from './seoulland.js';
const hash = (...a) => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ (Math.round(v * 10) | 0), 16777619) ^ (h >>> 13); h = Math.imul(h ^ (h >>> 15), 2246822519); return (h ^ (h >>> 13)) >>> 0; };
export const seedOf = (b, n = 0) => hash(b.x0, b.z0, n + 1);

// upstairs tenants of an ordinary shop building: [kind of room (buildings.js), name on the sign]
const TENANTS = [['academy', '수학학원', 'math'], ['pool', '당구장'], ['dental', '바른치과'], ['study', '스터디카페'], ['pc', 'PC방'], ['oneroom', '원룸'], ['dojo', '태권도'], ['karaoke', '노래방'], ['clinic', '한의원'], ['barber', '미용실'], ['office', '부동산'], ['gym', '헬스장'], ['academy', '피아노학원', 'piano'], ['cafe', '2층카페'], ['office', '법무사']];
const DOES = { 부동산: 'realty', 헬스장: 'gym', 태권도: 'dojo', 스터디카페: 'study', 법무사: 'law', PC방: 'snack' }; // what the counter does (services.js)
const FIRMS = ['하버테크', '응애전자', '바다물산', '푸른증권', '한빛디자인', '동해상사', '별빛게임즈', '미래보험'];
const FIXED = { // by the name over the door; the last entry repeats if the building is taller
	'백화점': [['clothes', '여성 의류'], ['clothes', '남성 의류'], ['electronics', '가전·디지털'], ['library', '서점·문구'], ['play', '키즈·오락'], ['foodcourt', '푸드코트']],
	'HARBOR HOSPITAL': [['clinic', '진료실'], ['ward', '입원실'], ['surgery', '수술실'], ['office', '의국·행정실']],
	'CLINIC': [['clinic', '진료실'], ['ward', '회복실']],
	'경찰서': [['office', '형사과'], ['jail', '유치장']],
	'소방서': [['dorm', '출동 대기실'], ['gym', '체력단련실']],
	'우체국': [['depot', '우편 분류실'], ['office', '행정실']],
	'구청': [['meeting', '대회의실'], ['exec', '구청장실']],
	'도서관': [['study', '열람실'], ['library', '종합 자료실']],
	'미술관': [['gallery', '특별 전시실']],
	'응애 고등학교': [['school', '1학년 교실'], ['lab', '과학실'], ['library', '도서실']],
	'은행': [['office', '상담 창구'], ['vault', '금고실'], ['meeting', '회의실']],
	'HARBOR MOTORS': [['lounge', '계약 상담실']],
	'HARBOR RANGE': [['lounge', '회원 휴게실']],
	'MARKET': [['electronics', '생활·가전']],
	'옷가게': [['clothes', '남성복'], ['depot', '창고']],
	'의류': [['clothes', '스포츠 의류'], ['depot', '창고']],
	'극장': [['cinema', '2관'], ['cinema', '3관'], ['lounge', 'VIP 라운지']],
	'영화관': [['cinema', '2관'], ['cinema', '3관'], ['cinema', '4관'], ['lounge', 'VIP 라운지']],
	'WAREHOUSE': [['office', '관리 사무실']], 'DEPOT': [['office', '배차 사무실']], '선박 정비소': [['office', '설계 사무실']],
	'카지노': [['karaoke', 'VIP룸']], '클럽': [['lounge', 'VIP 라운지']], '노래방': [['karaoke', '대형룸']],
};
const HOTELS = ['그랜드 호텔', '하버 호텔', '오션 호텔', '호텔 로비', '모텔'];

// Seoul's own kinds of building (seoulview.js: roomOf gives b.use): what is upstairs, from the second floor. mid repeats, top is the last floor
const CITY = {
	hospital: { up: [['clinic', '외래 진료실'], ['surgery', '수술실']], mid: [['ward', '입원실'], ['ward', '입원실'], ['clinic', '검사실']], top: ['canteen', '구내식당'] },
	health: { up: [['clinic', '진료실'], ['meeting', '보건 교육실']], mid: [['office', '보건 행정과']] },
	community: { up: [['meeting', '주민 회의실'], ['gym', '주민 체력단련실']], mid: [['office', '복지 상담실'], ['study', '주민 열람실']] },
	hall: { up: [['office', '민원 여권과'], ['office', '복지 정책과']], mid: [['office', '건축과'], ['office', '교통 행정과'], ['meeting', '대회의실'], ['office', '세무과'], ['canteen', '구내식당']], top: ['exec', '기관장실'] },
	police: { up: [['office', '형사과'], ['jail', '유치장']], mid: [['office', '교통과'], ['office', '수사과'], ['canteen', '구내식당'], ['gym', '체력단련실']], top: ['exec', '서장실'] },
	box: { up: [['dorm', '대기실']], mid: [['office', '사무실']] },
	fire: { up: [['dorm', '출동 대기실'], ['gym', '체력단련실']], mid: [['office', '소방 행정과'], ['canteen', '구내식당']] },
	post: { up: [['depot', '우편 분류실']], mid: [['office', '행정실'], ['meeting', '회의실']] },
	court: { up: [['meeting', '조정실'], ['cells', '판사실']], mid: [['office', '사무과'], ['cells', '판사실'], ['library', '법률 자료실']], top: ['canteen', '구내식당'] },
	library: { up: [['study', '열람실'], ['library', '종합 자료실']], mid: [['study', '열람실'], ['library', '정기 간행물실'], ['canteen', '구내식당']] },
	museum: { up: [['gallery', '제2 전시실']], mid: [['gallery', '특별 전시실'], ['gallery', '기획 전시실'], ['library', '자료실']] },
	plant: { up: [['workshop', '작업장']], mid: [['depot', '자재 창고'], ['office', '생산 관리실'], ['canteen', '구내식당']] },
	mall: { up: [['clothes', '여성 의류'], ['clothes', '남성 의류']], mid: [['electronics', '가전·디지털'], ['library', '서점·문구'], ['clothes', '스포츠 의류'], ['play', '키즈·오락'], ['shop', '생활용품']], top: ['foodcourt', '푸드코트'] },
	station: { up: [['office', '역무실']], mid: [['lounge', '직원 휴게실'], ['office', '통신 사무실']] },
};
const cityFloor = (q, n, N, start) => { const f = n === N && N > 2 && q.top ? q.top : q.up[n - 2] || q.mid[(start + n) % q.mid.length]; return { kind: f[0], label: f[1] }; };
const SINGLE = ['church', 'barn', 'stadium', 'lighthouse', 'myhome']; // one tall hall, whatever the outside suggests
export function plan(b) {
	if (b.plan) return b.plan;
	const N = SINGLE.includes(b.type) ? 1 : Math.max(1, b.floors || 1), out = [{ kind: null, label: b.name }], tower = N > 9;
	if (b.school) return b.plan = schoolPlan(b, N);
	const q = b.seoul, start = q ? hash(q.x0, q.z0, 1) : seedOf(b), used = new Set([b.name]);
	const tenant = n => { for (let i = 0; ; i++) { const t = TENANTS[(start + n * 7 + i) % TENANTS.length]; if (used.has(t[1]) && i < TENANTS.length || (t[1] === '2층카페' && n !== 2)) continue; used.add(t[1]); return { kind: t[0], label: t[1], ac: t[2], svc: DOES[t[1]], sign: t[1] }; } };
	const work = n => {
		const f = FIRMS[(start + (n >> 2)) % FIRMS.length], k = [['office', '사무실'], ['cells', '개인 사무실'], ['meeting', '회의실'], ['office', '개발실'], ['server', '전산실'], ['office', '디자인실'], ['canteen', '구내식당'], ['lounge', '휴게 라운지']][(start + n) % 8];
		return { kind: k[0], label: `${f} ${k[1]}` };
	};
	for (let n = 2; n <= N; n++) {
		const top = n === N, fixed = FIXED[b.name];
		if (q && letOut(q)) { out.push(floorOf(tenantsOf(q)[n - 2])); continue; } // the same as on the signs outside (seoulsigns.js)
		if (q && b.type === 'shop' && !b.use && (q.k === KIND.villa || q.k === KIND.house)) { out.push({ kind: ['unitA', 'unitB', 'unitC'][hash(q.x0, q.z0, n) % 3], label: `${n}0${1 + hash(q.x0, q.z0, n) % 4}호` }); continue; } // a shop under a house: people live upstairs
		if (b.type === 'house') out.push(n === 2 ? { kind: 'bedrooms', label: '침실' } : { kind: 'attic', label: '다락 서재' });
		else if (b.type === 'lobby') out.push({ kind: ['unitA', 'unitB', 'unitC'][seedOf(b, n) % 3], label: `${n}0${1 + seedOf(b, n) % 4}호` });
		else if (CITY[b.use]) out.push(cityFloor(CITY[b.use], n, N, start));
		else if (b.use === 'office' && N > 2 && !tower) out.push(work(n));
		else if (HOTELS.includes(b.name) || b.use === 'hotel') out.push(top && N > 3 ? { kind: 'skybar', label: '스카이라운지' } : n === 2 && N > 3 ? { kind: 'foodcourt', label: '뷔페' } : n === 3 && N > 4 ? { kind: 'gym', label: '피트니스' } : { kind: 'guest', label: `객실 ${n}01–${n}08` });
		else if (fixed && (!tower || n - 2 < fixed.length)) { const f = fixed[Math.min(n - 2, fixed.length - 1)]; out.push({ kind: f[0], label: f[1] }); }
		else if (tower) out.push(top ? { kind: 'skybar', label: '전망 라운지' } : n === N - 1 ? { kind: 'exec', label: '회장실' } : work(n));
		else out.push(tenant(n));
	}
	return b.plan = out;
}
