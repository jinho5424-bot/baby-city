// Every place of the city for the big map: read from the buildings, blocks, districts, bridges and rides that really stand there,
// so the map cannot drift from the city. mapPlaces() in main.js adds what changes while playing (own houses, businesses, stations).
import { list as schools, LEVEL } from './schools.js';
import { world } from './world.js';
import { DISTRICTS, BRIDGES, districtAt } from './land.js';
import { S, PLACES, inSeoul, guAt, halls } from './seoulland.js';
import { areaNames } from './mapsteps.js';
import { SERVICES } from './fronts.js';
import { academyStreets } from './tenants.js';

// name of the building -> [name on the map, picture, colour, tier, other words people use for it]
// tier: 0 large areas, 1 landmarks and stations, 2 what people look for often, 3 shops, 4 homes. The further in, the more is shown
const FOOD = '밥 식당 음식점 맛집 먹을 곳 먹는 곳 배고파', HOTEL = '숙소 자는 곳 잠잘 곳 호텔', HOME = '집 사람 사는 곳 주거', DOC = '의사 아플 때 진료 치료 병원 의원', FUN = '놀 곳 노는 곳 놀이', FACT = '일하는 곳 산업 공단', BEAUTY = '머리 자르는 곳 헤어 미용 이발', DRESS = '옷 사는 곳 패션 의류 옷가게 캐릭터 변경';
const T = {
	'은행': ['은행', '🏦', '#ffd76a', 2, '돈 찾는 곳 돈 뽑는 곳 현금 저금 예금 에이티엠 atm bank 뱅크 돈 맡기는 곳'], '증권사': ['증권사', '📈', '#ffd76a', 3, '주식 투자 증권'], '보석상': ['보석상', '💎', '#ffd76a', 2, '금은방 반지 목걸이 다이아몬드 쥬얼리 귀금속'],
	'HARBOR HOSPITAL': ['병원', '🏥', '#ff8a8a', 2, DOC + ' 응급실 하버 병원 입원 hospital'], CLINIC: ['의원', '🩺', '#ff8a8a', 2, DOC + ' 클리닉 clinic'], '피부과': ['피부과', '🩺', '#ff8a8a', 3, DOC + ' 피부'], '의무대': ['의무대', '🏥', '#ff8a8a', 3, DOC + ' 군병원'], '약국': ['약국', '💊', '#ff8a8a', 2, '약 약 사는 곳 약방 감기약 pharmacy'],
	'편의점': ['편의점', '🏪', '#3ad07a', 3, '응애24 마트 가게 간식 음료 과자 슈퍼 cu gs'], MARKET: ['마켓', '🛒', '#3ad07a', 3, '마트 시장 슈퍼 장보기 market'], '마트': ['마트', '🛒', '#3ad07a', 3, '시장 슈퍼 장보기 마켓'], '구멍가게': ['구멍가게', '🏪', '#3ad07a', 3, '편의점 가게 슈퍼 과자'], PX: ['PX', '🏪', '#3ad07a', 3, '피엑스 군대 매점 편의점'], '수산시장': ['수산시장', '🐟', '#3ad07a', 2, '생선 해산물 시장 회'],
	'카페': ['카페', '☕', '#c9a27a', 3, '커피 커피숍 다방 음료 cafe'], '한옥 카페': ['한옥 카페', '☕', '#c9a27a', 3, '커피 전통'], '빵집': ['빵집', '🍞', '#c9a27a', 3, '베이커리 제과점 빵 케이크'], '떡집': ['떡집', '🍡', '#c9a27a', 3, '떡 간식'], '전통 찻집': ['전통 찻집', '🍵', '#c9a27a', 3, '차 카페'], '궁궐 찻집': ['궁궐 찻집', '🍵', '#c9a27a', 3, '차 카페'], '치즈 가게': ['치즈 가게', '🧀', '#c9a27a', 3, '우유 목장'],
	'레스토랑': ['레스토랑', '🍝', '#ffa45a', 3, FOOD + ' 양식 파스타 스테이크'], '치킨집': ['치킨집', '🍗', '#ffa45a', 3, FOOD + ' 닭 통닭'], '피자': ['피자집', '🍕', '#ffa45a', 3, FOOD], '버거': ['버거집', '🍔', '#ffa45a', 3, FOOD + ' 햄버거 패스트푸드'], '국밥집': ['국밥집', '🍲', '#ffa45a', 3, FOOD + ' 순대국 해장국'], '중국집': ['중국집', '🥟', '#ffa45a', 3, FOOD + ' 짜장면 짬뽕 탕수육'], '분식': ['분식집', '🍢', '#ffa45a', 3, FOOD + ' 떡볶이 김밥 라면'], '횟집': ['횟집', '🐟', '#ffa45a', 3, FOOD + ' 회 생선'], '스시': ['스시집', '🍣', '#ffa45a', 3, FOOD + ' 초밥 일식'], '고깃집': ['고깃집', '🥩', '#ffa45a', 3, FOOD + ' 삼겹살 갈비'], '한정식': ['한정식집', '🍚', '#ffa45a', 3, FOOD + ' 한식'], '병영식당': ['병영식당', '🍚', '#ffa45a', 3, FOOD + ' 군대'],
	'옷가게': ['옷가게', '👕', '#e7a0d0', 2, DRESS], '의류': ['옷가게', '👕', '#e7a0d0', 2, DRESS], '미용실': ['미용실', '💇', '#e7a0d0', 3, BEAUTY], BARBER: ['이발소', '💈', '#e7a0d0', 3, BEAUTY + ' 바버샵 타투 barber'], '백화점': ['백화점', '🛍', '#e7a0d0', 2, '쇼핑 쇼핑몰 명품'], '기념품': ['기념품 가게', '🎁', '#e7a0d0', 3, '선물 장난감'], '꽃집': ['꽃집', '💐', '#e7a0d0', 3, '꽃 화원 꽃다발'], '안경점': ['안경점', '👓', '#e7a0d0', 3, '안경 선글라스 렌즈'], '세탁소': ['세탁소', '🧺', '#e7a0d0', 3, '빨래 드라이'], '휴대폰': ['휴대폰 가게', '📱', '#e7a0d0', 3, '핸드폰 스마트폰 폰 전화기'], '전자상가': ['전자상가', '🔌', '#e7a0d0', 3, '컴퓨터 전자제품'], '가구점': ['가구점', '🛋', '#e7a0d0', 3, '침대 소파'], '서점': ['서점', '📚', '#e7a0d0', 3, '책 책방 문구'], '사진관': ['사진관', '📷', '#e7a0d0', 3, '사진 스튜디오 증명사진'],
	'영화관': ['영화관', '🎬', '#c9a0ff', 2, '영화 극장 시네마'], '극장': ['극장', '🎭', '#c9a0ff', 2, '영화 공연 연극 영화관'], '오락실': ['오락실', '🕹', '#c9a0ff', 2, FUN + ' 게임 게임장'], 'PC방': ['PC방', '🖥', '#c9a0ff', 3, FUN + ' 피시방 피씨방 게임 컴퓨터'], '노래방': ['노래방', '🎤', '#c9a0ff', 3, FUN + ' 코인노래방 가라오케'], '당구장': ['당구장', '🎱', '#c9a0ff', 3, FUN + ' 포켓볼'], '볼링장': ['볼링장', '🎳', '#c9a0ff', 3, FUN], '클럽': ['클럽', '🪩', '#c9a0ff', 3, FUN + ' 춤 나이트'], '카지노': ['카지노', '🎰', '#c9a0ff', 2, '도박'], '헬스장': ['헬스장', '🏋️', '#c9a0ff', 3, '운동 짐 피트니스 헬스클럽 gym'], '미술관': ['미술관', '🖼', '#c9a0ff', 2, '그림 전시 박물관'], '마법의 성': ['마법의 성', '🏰', '#c9a0ff', 2, FUN + ' 놀이공원 성'], '골프 클럽': ['골프 클럽', '⛳', '#c9a0ff', 3, '골프장 운동'], '레이싱 센터': ['레이싱 센터', '🏁', '#c9a0ff', 2, '서킷 경주 자동차 경기 레이스'], '하버 경기장': ['하버 경기장', '🏟', '#c9a0ff', 2, '축구장 운동장 스타디움 축구'], '경기장 북쪽 관중석': ['경기장 북쪽 관중석', '🏟', '#c9a0ff', 3, '축구장'],
	'호텔 로비': ['호텔', '🏨', '#8fd0ff', 2, HOTEL], '하버 호텔': ['하버 호텔', '🏨', '#8fd0ff', 2, HOTEL], '오션 호텔': ['오션 호텔', '🏨', '#8fd0ff', 2, HOTEL], '그랜드 호텔': ['그랜드 호텔', '🏨', '#8fd0ff', 2, HOTEL], '모텔': ['모텔', '🛏', '#8fd0ff', 3, HOTEL + ' 여관'],
	'구청': ['구청', '🏛', '#b8d0e0', 2, '관공서 시청 민원'], '도서관': ['도서관', '📖', '#b8d0e0', 2, '책 공부 독서실'], '응애 고등학교': ['응애 고등학교', '🏫', '#b8d0e0', 2, '학교 고교 학생'], '응애대학교 본관': ['응애대학교 본관', '🎓', '#b8d0e0', 2, '대학 학교'], '공학관': ['공학관', '🎓', '#b8d0e0', 3, '대학 학교 공대'], '기숙사': ['기숙사', '🛏', '#b8d0e0', 4, '대학 학생 ' + HOME], '성당': ['성당', '⛪', '#b8d0e0', 2, '교회 기도 결혼식'], '깊은 산사': ['깊은 산사', '🛕', '#b8d0e0', 2, '절 스님 불교'], '사령부': ['사령부', '🎖', '#a0b070', 3, '군대 군부대 육군'], '마을회관': ['마을회관', '🏡', '#b8d0e0', 3, '시골 마을'], '오피스 빌딩': ['오피스 빌딩', '🏢', '#a8b4bc', 3, '회사 사무실 직장 빌딩'], '응애타워': ['응애타워', '🗼', '#ffe08a', 1, '전망대 탑 타워 높은 건물'], '응애월드타워': ['응애월드타워', '🏙', '#ffe08a', 1, '전망대 높은 건물 초고층'], '응애궁 정전': ['응애궁 정전', '🏯', '#ffe08a', 2, '궁궐 왕 경복궁'], '응애궁 침전': ['응애궁 침전', '🏯', '#ffe08a', 3, '궁궐 왕 침실'],
	'공장': ['공장', '🏭', '#a8a090', 3, FACT], '제철소': ['제철소', '🏭', '#a8a090', 3, FACT + ' 철강'], '물류센터': ['물류센터', '📦', '#a8a090', 3, FACT + ' 창고 택배'], WAREHOUSE: ['항구 창고', '📦', '#a8a090', 3, FACT + ' warehouse'], DEPOT: ['배차 창고', '📦', '#a8a090', 3, FACT + ' 물류 depot'], '선박 정비소': ['선박 정비소', '⚓', '#a8a090', 3, '배 수리 조선소'], '항만 사무소': ['항만 사무소', '⚓', '#a8a090', 3, '항구 컨테이너'], '정비창': ['정비창', '🔧', '#a8a090', 3, '수리'], 'AUTO SERVICE': ['정비소', '🔧', '#e7ca79', 2, '차 고치는 곳 자동차 수리 카센터 튜닝 도색 auto service'], PARTS: ['자동차 부품점', '🔩', '#e7ca79', 3, '차 부속 parts'], 'HARBOR MOTORS': ['자동차 매장', '🚗', '#ffd23a', 2, '차 사는 곳 자동차 대리점 슈퍼카 harbor motors'], 'HARBOR RANGE': ['총포사·사격장', '🔫', '#ff7a3a', 2, '총 사는 곳 무기 상점 총알 사격 harbor range'],
	'국제선 터미널': ['국제선 터미널', '✈️', '#8fd0ff', 2, '공항 비행기 여행'], '관제소': ['관제소', '📡', '#8fd0ff', 3, '공항 관제탑'], '등대': ['등대', '🗼', '#ffe08a', 2, '바다 불빛'], '산림 관리소': ['산림 관리소', '🌲', '#8ab07a', 3, '숲 산'], '야영장 오두막': ['야영장 오두막', '🏕', '#8ab07a', 3, '캠핑 텐트 캠핑장'], '농장 창고': ['농장 창고', '🚜', '#8ab07a', 3, '농사 헛간'], '초원 외양간': ['초원 외양간', '🐄', '#8ab07a', 3, '소 목장 헛간'],
	'우리 집': ['우리 집', '🏠', '#9fd7ff', 2, HOME + ' 내 집'], '빌라': ['빌라', '🏘', '#b0a89c', 4, HOME], '주택': ['주택', '🏠', '#b0a89c', 4, HOME], '한옥': ['한옥', '🏠', '#b0a89c', 4, HOME + ' 기와집'], '시골집': ['시골집', '🏠', '#b0a89c', 4, HOME + ' 농가'], '농가': ['농가', '🏠', '#b0a89c', 4, HOME], '과수원집': ['과수원집', '🏠', '#b0a89c', 4, HOME + ' 과일'], '목장집': ['목장집', '🏠', '#b0a89c', 4, HOME],
};
// kinds of mapPlaces() -> [picture, tier, other words]
const K = { dive: ['🤿', 2, '잠수 다이빙 바다 보물 난파선 유물 물속'], metro: ['🚇', 1, '전철 지하철역 전철역 메트로'], mark: ['⭐', 1, '명소 관광지 구경'], boat: ['⛵', 2, '배 요트 보트 항구'], heli: ['🚁', 2, '헬리콥터'], plane: ['🛩', 2, '비행기 활주로'], air: ['✈️', 2, '군대 전투기 폭격기'], car: ['🚗', 2, ''], gun: ['🔫', 2, ''], realty: ['🏘', 2, '집 사는 곳 집 구하기 복덕방 아파트'], crime: ['🕵️', 2, '의뢰 강도 나쁜 일 범죄'], garage: ['🅿️', 3, '주차장 차고'], home: ['🏠', 2, HOME], hosp: ['🏥', 2, ''], work: ['📦', 2, '알바 아르바이트 돈 버는 곳 택배'], fix: ['🔧', 2, ''], gas: ['⛽', 2, '기름 기름 넣는 곳 휘발유 충전 연료'], barber: ['💈', 2, ''], fight: ['🥊', 2, '싸움 권투 복싱'], fish: ['🎣', 2, '낚시 물고기'], farm: ['🌱', 2, '푸른 농장 밭 농사 농부 텃밭 작물 채소 과일 씨앗 비료 트랙터 돈 버는 곳'], store: ['🏪', 3, ''], biz: ['💼', 3, '가게 사기 사업 매물'] };
const SPOT = { homes: '주택가', commercial: '먹자골목', apartments: '아파트 단지', downtown: '하버 시티 도심', park: '공원', beach: '남쪽 해변', harbor: '항구' };
const LAND = { park: '산책 나무 쉼터 놀이터', woods: '숲 나무 산책', beach: '바다 바닷가 해수욕장 모래사장', plaza: '광장 바다', harbor: '배 바다 부두', port: '배 바다 항구', homes: HOME, apartments: HOME + ' 아파트', commercial: FOOD, industrial: '공장 공단', pitch: '운동장 축구', church: '교회', stadium: '운동장', mountain: '산 등산', rock: '산 등산', lakepark: '공원 물 호수', palace: '궁궐 왕 경복궁', hanok: '전통 옛날 집', campus: '대학 학교', army: '군대 군부대', drill: '군대', warbase: '군대 군부대 우주 캐논 사령부 활주로', theme: '놀이공원 놀이동산 롤러코스터 에버랜드', cargo: '항구 배', paddy: '논 벼 농사', farmland: '과일 사과 농사', village: '농촌 농사', newtown: HOME + ' 아파트', golf: '운동', circuit: '레이스 경주 트랙 자동차', wind: '풍력 풍차', ranch: '소 양 말 동물', airport: '비행기 여행', forest: '숲 나무', island: '섬 무인도', tower: '빌딩 회사 도심', plaza2: '광장', mall2: '쇼핑 쇼핑몰 백화점', central: '공원 나무', gas2: '기름', villas: HOME };
// the public places of Seoul, in the order of SE.SIGHT
const SIGHTS = [['⛰', '#a8c88a', '산 등산 봉우리'], ['🏯', '#ffe08a', '궁궐 문화재 유적 옛날'], ['🏛', '#e0c0ff', '박물관 미술관 전시 구경'], ['📖', '#b8d0e0', '도서관 책 공부'], ['🏛', '#b8d0e0', '관공서 민원 공공기관'], ['🏥', '#ff8a8a', DOC + ' 보건소'], ['🏟', '#ffe08a', '경기장 운동 체육관 수영장'], ['🌳', '#8ad06a', '공원 산책 나무 쉼터'], ['🏢', '#b0a89c', '아파트 단지'], ['🧺', '#3ad07a', '전통시장 재래시장 장보기'], ['💧', '#8fc8ff', '하천 호수 강 물'], ['🌉', '#cfd8dc', '다리 대교 건너기'], ['🏮', '#ffe08a', '거리 골목 구경'], ['🚦', '#dfe6ee', '사거리 교차로'], ['🚌', '#6ab0ff', '버스 터미널 환승센터'], ['🚇', '#cfd8dc', '터널 지하차도']];
const ROOM = /\d호$|^객실|^침실$|^다락|^창고$|실$|라운지$|구내식당$|창구$/; // rooms nobody looks for

// the shops and services of Seoul, by the number of their sign (fronts.js: SERVICES): [name, picture, colour, step of the map, other words]
const CITY = { 28: ['주유소', '⛽', '#ff5a5a', 3, '기름 넣는 곳 휘발유 충전 연료 주유 응애주유소'], 66: ['정비소', '🔧', '#e7ca79', 3, '차 고치는 곳 자동차 수리 카센터 튜닝 개조 도색 부릉부릉 정비소'], 64: ['자동차 매장', '🚗', '#ffd23a', 3, '차 사는 곳 자동차 대리점 슈퍼카 응애 모터스'], 65: ['총포사', '🔫', '#ff7a3a', 3, '총 사는 곳 무기 상점 총알 응애 총포사'], 22: ['옷가게', '👕', '#e7a0d0', 4, DRESS], 33: ['미용실', '💇', '#e7a0d0', 4, BEAUTY + ' 바버샵 타투'], 16: ['은행', '🏦', '#ffd76a', 4, '돈 찾는 곳 현금 저금 예금 응애은행'], 51: ['부동산', '🏘', '#9fd7ff', 4, '집 사는 곳 집 구하기 복덕방 아파트'], 67: ['오락실', '🕹', '#c9a0ff', 4, FUN + ' 게임장 볼링 골프 까꿍 오락실'], 18: ['병원·약국', '💊', '#ff8a8a', 4, DOC + ' 약 약국'], 0: ['편의점', '🏪', '#3ad07a', 5, '가게 간식 음료 과자 슈퍼 마트'] };

export function createPlaces(dynamic) { // dynamic(): mapPlaces() of main.js
	let fixed = null, now = null, at = -1e9, built = -1, last = '';
	const key = (x, z) => Math.round(x) + ',' + Math.round(z);
	const area = (x, z) => { if (inSeoul(x, z)) return guAt(x, z); const d = districtAt(x, z); if (d) return d[1] + (x < 700 && z > 760 && z < 1080 ? '/강남' : ''); const l = world.lots.find(l => x >= l.x0 - 9 && x <= l.x1 + 9 && z >= l.z0 - 9 && z <= l.z1 + 9); return l ? l.name || SPOT[l.special] || '' : ''; };
	function build() {
		const L = [];
		for (const b of world.buildings) {
			const block = /^\d+동$/.test(b.name), t = T[b.name] || (block || /생활관$/.test(b.name) ? [b.name, '🏢', '#b0a89c', 4, HOME + (block ? ' 아파트' : ' 군대')] : [b.name, b.type === 'shop' ? '🏬' : '🏠', '#b8c4cc', b.type === 'shop' ? 3 : 4, '']);
			const floors = (b.plan || []).map((f, i) => [f.label, i]).filter(([l]) => l && l !== b.name && !ROOM.test(l));
			L.push({ x: b.door.x, z: b.door.z, label: b.title || t[0], e: t[1], col: t[2], tier: t[3], words: b.title ? t[0] + ' ' + t[4] : t[4], real: b.name, area: area((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), floors });
		}
		for (const q of world.rides) L.push({ x: q.x, z: q.z, label: q.name, e: '🎡', col: '#ffe08a', tier: 2, words: FUN + ' 놀이기구', area: area(q.x, q.z) });
		for (const b of BRIDGES) L.push({ x: b.x, z: (b.z0 + b.z1) / 2, label: b.name, e: '🌉', col: '#cfd8dc', tier: 2, words: '다리 한강 강 건너기', area: '' });
		const zone = (x, z, name, kind, big, plain) => name && L.push({ x, z, label: name, zone: true, plain, tier: big ? 0 : 1, e: '📍', col: '#f5efd8', words: LAND[kind] || '', area: '' });
		for (const [kind, name, x0, z0, x1, z1] of DISTRICTS) zone((x0 + x1) / 2, (z0 + z1) / 2, name, kind, x1 - x0 > 150);
		for (const l of world.lots) if (l.special !== 'gas' && (l.name || SPOT[l.special])) zone((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, l.name || SPOT[l.special], l.special, false, !l.name || l.special === 'commercial' || l.special === 'beach');
		for (const l of world.labels) if (l.name && !L.some(q => q.zone && q.label === l.name && Math.hypot(q.x - l.x, q.z - l.z) < 60)) zone(l.x, l.z, l.name, '', l.big);
		if (S.ready) { for (const h of halls) if (h.name) L.push({ x: h.pin ? h.pin[0] : h.x - Math.sin(h.a) * (h.d / 2 + 5), z: h.pin ? h.pin[1] : h.z + Math.cos(h.a) * (h.d / 2 + 5), label: h.name, e: h.e || ({ mart: '🛒', mall: '🛍', world: '🎡', airport: '✈️', base: '🪖', stadium: '🏟' })[h.kind] || '⭐', col: '#ffe08a', tier: 1, words: h.words || '', area: guAt(h.x, h.z) }); for (const q of schools) if (q.name) L.push({ x: q.x, z: q.z, label: q.name, e: q.k === 4 ? '🎓' : '🏫', col: '#b8d0e0', tier: q.k === 4 ? 1 : 2, from: q.k === 4 ? 3 : 4, words: '학교 ' + LEVEL[q.k], area: guAt(q.x, q.z) }); for (const q of PLACES.sights || []) { const [e, col, words] = SIGHTS[q.k], big = [q.top > 250, true, /^국립|서울역사|서울시립미술관$/.test(q.name) && q.r > 0, /^국립중앙|^국회/.test(q.name), /^(서울특별시청|국회의사당|대법원|경찰청|헌법재판소)$/.test(q.name), false, q.r > 60, q.r > 260, false, false, false, q.r > 330 && /대교$/.test(q.name), false, false, true][q.k], mid = [true, true, true, q.r > 18, /(구|시)청$|경찰서$|소방서$|법원$/.test(q.name), !/보건소/.test(q.name), true, q.r > 90, false, true, q.r > 300, q.r > 160, true, false, true, q.r > 250][q.k], far = q.k === 13 || q.k === 8 || q.k === 11 && q.r < 60; if (halls.some(h => /stadium|airport/.test(h.kind) && Math.hypot(h.x - q.x, h.z - q.z) < 170) && q.k === 6) continue; if (halls.some(h => h.name === q.name && Math.hypot(h.x - q.x, h.z - q.z) < 170)) continue;
				L.push({ x: q.x, z: q.z, label: q.name, e, col, tier: big ? 1 : 2, from: big ? 2 : mid ? 3 : far ? 5 : 4, words, area: guAt(q.x, q.z), ...q.k === 7 && { fill: '#a8e08a' }, ...q.k === 10 && { fill: '#a8d8ff' } }); } for (const q of PLACES.areas) L.push({ x: q.x, z: q.z, label: q.name, zone: true, tier: 0, from: 1, to: 4, size: 14, fill: '#8fe3ff', e: '📍', col: '#8fe3ff', words: '구 지역', area: '' }); for (const q of PLACES.stations) L.push({ x: q.x, z: q.z, label: q.name + '역', e: '🚇', col: '#4ac07a', tier: 1, words: '전철 지하철역 전철역 메트로 서울', from: 3, area: guAt(q.x, q.z) }); }
		if (S.ready) { for (const q of SERVICES) { const [label, e, col, from, words] = CITY[q.s]; L.push({ x: q.x, z: q.z, label, e, col, tier: from < 4 ? 2 : 3, from, words, area: guAt(q.x, q.z) }); } for (const a of academyStreets()) L.push({ x: a.x, z: a.z, label: a.name, e: '🎒', col: '#ffe08a', tier: 1, from: 3, words: '학원 학원가 수학학원 영어학원 공부 수업 과외 태권도 피아노 미술 코딩', area: guAt(a.x, a.z) }); }
		L.push(...areaNames());
		for (const q of L) q.id = key(q.x, q.z);
		return L;
	}
	// everything, the changing places first; a building that mapPlaces() already names is shown once
	function all() {
		const t = performance.now(); if (now && t - at < 1500) return now; at = t; let fresh = !now; if (built !== world.buildings.length) { built = world.buildings.length; fixed = build(); fresh = true; }
		const D = dynamic(), s = D.map(q => q.x + ' ' + q.z + q.label + q.k + q.col).join(); if (!fresh && s === last) return now; last = s; // nothing has moved: the same list, with thousands of places, is still right
		const byId = new Map(fixed.filter(q => !q.zone).map(q => [q.id, q])), ground = new Map(fixed.filter(q => q.zone).map(q => [q.label, q.words])), out = [], seen = new Set(), marks = new Set();
		for (const q of D) { const id = key(q.x, q.z), b = byId.get(id), k = K[q.k] || ['📍', 2, '']; if (q.k === 'mark') marks.add(q.label); if (b) seen.add(id); out.push({ x: q.x, z: q.z, label: q.label, col: q.col, e: b && q.k === 'mark' ? b.e : k[0], tier: q.k === 'garage' && /보유/.test(q.label) ? 2 : k[1], words: `${k[2]} ${b ? `${b.label} ${b.words}` : ''} ${(q.k === 'mark' && ground.get(q.label)) || ''}`, real: b?.real, area: b ? b.area : area(q.x, q.z), floors: b?.floors, k: q.k, id }); }
		for (const q of fixed) if (!(q.zone ? marks.has(q.label) : seen.has(q.id) || marks.has(q.label))) out.push(q);
		return now = out;
	}
	return { all, get count() { const L = all(); return { all: L.length, areas: L.filter(q => q.zone).length }; } };
}

// ---------------------------------------------------------------- drawing: pictures and names that do not cover each other
const width = new Map();
// items: { x, z, label, col, tier, e?, r?, zone?, top? }, the more important first; toM: metres -> pixels
export function drawPlaces(g, items, toM, k, w, h) {
	const FONT = s => `${s} system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif`, font = q => FONT(q.size ? `800 ${q.size}px` : q.zone ? '700 11px' : '800 12px'), wide = (t, f) => { const id = f + t; let v = width.get(id); if (v == null) { g.font = f; v = g.measureText(t).width; width.set(id, v); } return v; };
	const boxes = [], pics = [], hit = (a, b, c, d) => { for (const q of boxes) if (q[0] < c && a < q[2] && q[1] < d && b < q[3]) return true; return false; }, todo = [];
	const close = k > .7;
	for (const q of items) {
		const [x, y] = toM(q.x, q.z); if (x < -60 || y < -20 || x > w + 60 || y > h + 20) continue;
		if (q.zone) { todo.push([q, x, y, 0]); continue; }
		let r = q.r || (q.e && close ? q.tier > 3 ? 7 : 9 : 4.5);
		if (!q.top) { const min = r + 5; if (pics.some(p => Math.abs(p[0] - x) < min && Math.abs(p[1] - y) < min)) { todo.push([q, x, y, 2.5]); continue; } } // something more important stands here
		pics.push([x, y]); boxes.push([x - r, y - r, x + r, y + r]); todo.push([q, x, y, r]);
	}
	// names after all pictures, so no name covers one. First what matters most, then the areas (in the middle of their ground or a little above or below), then shops
	const order = q => (q.top ? 0 : q.size ? 1.2 : q.road ? 2.5 : q.zone ? q.plain ? 5 : close ? 3 : 1.5 : q.tier <= 2 ? q.tier : q.tier + 1);
	for (const t of [...todo].sort((a, b) => order(a[0]) - order(b[0]))) {
		const [q, x, y, r] = t; if (!q.label || !q.zone && r < 4) continue; const n = wide(q.label, font(q)), H = (q.size || 10) / 2 + 2;
		for (const [a, b] of q.zone ? close ? [[-n / 2, 0], [-n / 2, -17], [-n / 2, 17], [-n / 2, -30], [-n / 2, 30]] : [[-n / 2, 0]] : [[r + 3, 0], [-n / 2, r + 9], [-n / 2, -r - 9], [-r - 3 - n, 0]]) if (!hit(x + a - 2, y + b - H, x + a + n + 2, y + b + H)) { t[4] = x + a; t[5] = y + b; boxes.push([t[4] - 2, t[5] - H, t[4] + n + 2, t[5] + H]); break; }
	}
	g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#000';
	for (let i = todo.length - 1; i >= 0; i--) { // the important ones last, on top
		const [q, x, y, r] = todo[i]; if (!r) continue;
		g.globalAlpha = 1; g.fillStyle = q.col; g.lineWidth = r < 4 ? 1 : 2; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
		if (q.e && r >= 7) { g.font = `${r < 9 ? 9 : 12}px system-ui`; g.textAlign = 'center'; g.fillStyle = '#000'; g.fillText(q.e, x, y + .5); }
	}
	g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.85)';
	for (let i = todo.length - 1; i >= 0; i--) {
		const [q, , , r, x, y] = todo[i]; if (x == null) continue; g.font = font(q); g.textAlign = 'left'; g.strokeText(q.label, x, y); g.fillStyle = q.fill || (r ? '#fff' : 'rgba(255,236,170,.95)'); g.fillText(q.label, x, y);
	}
}
