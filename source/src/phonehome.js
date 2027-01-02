// The phone's home screen: ten tiles (six on the screen, four in the dock) and the page of a tile that holds several apps.
// Every app of the game is listed once, in TILES. main.js opens them (phoneApp) and says which ones show, which work with busy hands, and what is unread.
// tile: id, name, colours, drawing (24 x 24, lines), and either `open` (an app) or `apps`: [id, icon, name, what it is for]
export const TILES = [
	{ id: 'story', name: '스토리', c: ['#f2a65a', '#c8553d'], d: '<path d="M12 6.6C10 5.1 7 4.6 4 5v13c3-.4 6 .1 8 1.6 2-1.5 5-2 8-1.6V5c-3-.4-6 .1-8 1.6zM12 6.6v13"/>', open: 'story' },
	{ id: 'play', name: '놀이', c: ['#ff8fa3', '#d6336c'], d: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.2-4.1 5.8-.8z"/>', apps: [
		['ongal', '📸', '옹알', '시민들이 올린 글과 라이브 방송'], ['boss', '👹', '레이드', '보스를 쓰러뜨리고 상금과 슈트 받기'], ['bounty', '🎯', '현상금', '숨은 수배범을 찾아 잡기'], ['race', '🏁', '레이스', '바로 시작하는 자동차 경주'], ['hunt', '🦌', '사냥', '동물과 곤충 도감, 사는 곳, 사냥 가방'],
		['cal', '🗓️', '달력과 이벤트', '오늘 날짜, 해마다 열리는 축제와 선물'], ['xmas', '🎄', '크리스마스', '산타의 선물 레이스'], ['todo', '🎡', '할 거리', '관광, 놀이공원, 잠입까지 가는 길 찾기']] },
	{ id: 'money', name: '돈벌이', c: ['#63d39b', '#12805c'], d: '<circle cx="12" cy="12" r="8.6"/><path d="M14.9 9.4c-.4-1-1.5-1.6-2.9-1.6-1.6 0-2.8.8-2.8 2.1 0 2.9 5.8 1.3 5.8 4.2 0 1.3-1.3 2.1-3 2.1-1.5 0-2.6-.6-3-1.7M12 6.2v11.6"/>', apps: [
		['earn', '🧭', '돈 버는 길', '지금 하기 좋은 일 찾기'], ['daily', '📅', '매일 임무', '날마다 새 임무 3개, 큰 상금'], ['jobs', '💼', '일자리', '택시 기사, 구급대원 같은 근무'], ['biz', '🏢', '사업', '가게를 사고 수익 받기'], ['bill', '🧾', '고지서', '집세, 세금, 보험 같은 나갈 돈'], ['stock', '📈', '주식', '사고팔기와 뉴스'], ['bank', '🏦', '은행', '저축과 송금']] },
	{ id: 'net', name: '온라인', c: ['#6cb8ff', '#2563c9'], d: '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.6 2.4 3.8 5.3 3.8 8.6s-1.2 6.2-3.8 8.6c-2.6-2.4-3.8-5.3-3.8-8.6s1.2-6.2 3.8-8.6z"/>', apps: [
		['gest', '🖕', '모션', '돈 뿌리기, 뻐큐, 춤 같은 동작'], ['pal', '🤝', '친구', '친구 추가하고 친구 서버로 가기'], ['net', '🌐', '서버와 모임', '접속, 서버 고르기, 크루, 같이 하는 레이스']] },
	{ id: 'me', name: '내 기록', c: ['#ffd166', '#c98a10'], d: '<circle cx="12" cy="14.8" r="5.2"/><path d="M8.6 10.6L5.8 3.6h4l2.2 4.6 2.2-4.6h4l-2.8 7"/>', apps: [
		['trophy', '🏅', '업적', '업적과 황금 젖병'], ['skills', '💪', '능력치', '체력, 운전, 사격, 근력'], ['rank', '🏆', '순위', '다른 플레이어와 겨루기']] },
	{ id: 'tool', name: '도구', c: ['#a58bff', '#5b3fc4'], d: '<path d="M5.6 8.6h12.8A1.6 1.6 0 0 1 20 10.2v7.2A1.6 1.6 0 0 1 18.4 19H5.6A1.6 1.6 0 0 1 4 17.4v-7.2a1.6 1.6 0 0 1 1.6-1.6zM9 8.6V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5v2.1M4 13.2h16M12 11.9v2.7"/>', apps: [
		['suit', '⚡', '', '사기, 입고 벗기, 조작 보기'], ['cam', '📷', '카메라', '사진과 녹화'], ['drone', '🛸', '드론', '하늘에서 주변 살피기'],
		['ammo', '📦', '탄약 배달', '가진 총 탄약 채우기'], ['lawyer', '⚖️', '변호사', '수배 풀기'], ['slow', '🐢', '슬로우', '잠깐 시간을 느리게']] },
	{ id: 'car', dock: true, name: '내 차', c: ['#ff7b6b', '#c0281f'], d: '<path d="M4 16.6v-4.2l1.9-4.9A2 2 0 0 1 7.8 6.2h8.4a2 2 0 0 1 1.9 1.3l1.9 4.9v4.2zM4.2 12.2h15.6M6.6 16.6v2.2M17.4 16.6v2.2M7 14.4h1.4M15.6 14.4H17"/>', apps: [
		['valet', '🚗', '차 호출', '내 차를 내 옆으로 부르기'], ['tune', '🔧', '튜닝', '내 차에 앉아 어디서나 성능과 겉모습 바꾸기'], ['auto', '🧭', '자율주행', '목적지까지 알아서 운전'], ['ins', '🛡️', '보험', '수리, 폐차 복구, 주유, 견인'], ['tow', '🚤', '보트 트레일러', '보트를 차에 달아 물가로'], ['mycar', '🔑', '내 차 관리', '가진 차 보기와 등록해제']] },
	{ id: 'taxi', dock: true, name: '택시', c: ['#ffcf3f', '#e08e00'], d: '<path d="M4 17v-4.2l1.9-4.3a2 2 0 0 1 1.9-1.3h8.4a2 2 0 0 1 1.9 1.3l1.9 4.3V17zM9.6 7.2V4.4h4.8v2.8M6.6 17v2.2M17.4 17v2.2M7 14.7h1.4M15.6 14.7H17"/>', open: 'taxi' },
	{ id: 'chat', dock: true, name: '채팅', c: ['#5fe07f', '#159a4a'], d: '<path d="M5.2 4.8h13.6a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2h-6.4L8 20.4v-3.6H5.2A2.2 2.2 0 0 1 3 14.6V7a2.2 2.2 0 0 1 2.2-2.2zM8 10.9h.01M12 10.9h.01M16 10.9h.01"/>', open: 'msg' },
	{ id: 'set', dock: true, name: '설정', c: ['#9aa7b3', '#4b5763'], d: '<path d="M4 7.5h8.6M17 7.5h3M4 16.5h3M11.4 16.5H20"/><circle cx="14.8" cy="7.5" r="2.2"/><circle cx="9.2" cy="16.5" r="2.2"/>', apps: [
		['set', '⚙️', '게임 설정', '그래픽, 소리, 조작, 메뉴'], ['keys', '⌨️', '키 배치', '키보드 키, 지도와 속도계 크기'], ['lay', '🖥', '화면 배치', '걷기·운전 화면 옮기고 키우기'], ['pad', '🎮', '게임패드', '연결과 버튼 보기'], ['full', '⛶', '전체 화면', '화면 꽉 채우기']] },
];
const HANDS_BUSY = ['cal', 'net', 'pal', 'msg', 'rank', 'cam', 'slow', 'set', 'full', 'pad']; // what works on a ride or while fishing
const LATER = '지금은 못 써요 · 탈것에서 내리거나 낚시를 끝내면 열려요';

// c: screen() the phone's screen, cleared · page(title) a page with a way back · open(id) · has(id) does the app show at all · name(id) · busy() · unread(id) · clock() · date() · line() · toast
export function createPhoneHome(c) {
	const appsOf = t => t.open ? [t.open] : t.apps.map(a => a[0]).filter(c.has), usable = id => !c.busy() || HANDS_BUSY.includes(id), badge = n => n ? `<u>${n > 9 ? '9+' : n}</u>` : '';
	const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
	const press = (b, ok, act) => { if (!ok) { b.classList.add('off'); b.setAttribute('aria-disabled', 'true'); } b.onclick = () => ok ? act() : c.toast(LATER); return b; };
	function home() {
		const sc = c.screen(); sc.className = 'phHome';
		const grid = el('div', 'phGrid'), dock = el('div', 'phGrid phDock');
		for (const t of TILES) {
			const L = appsOf(t), n = L.reduce((s, id) => s + c.unread(id), 0);
			const b = press(el('button', 'phApp', `<span style="--a:${t.c[0]};--b:${t.c[1]}"><svg viewBox="0 0 24 24" aria-hidden="true">${t.d}</svg>${badge(n)}</span><small>${t.name}</small>`), L.some(usable), () => t.open ? c.open(t.open) : group(t.id)); b.dataset.app = t.id; (t.dock ? dock : grid).append(b);
		}
		const w = el('div', 'phWatch', '<button aria-label="달력 열기"></button><b></b><i></i>'); const d = w.querySelector('button'); d.textContent = c.date(); d.onclick = () => c.open('cal'); w.querySelector('b').textContent = c.clock(); w.querySelector('i').textContent = c.line();
		const a = c.live(), l = a && el('button', 'phLive', '<em>LIVE</em><span></span>'); if (l) { l.lastChild.textContent = a.text; l.onclick = a.open; } // what somebody is streaming near here (social.js)
		sc.append(w, ...l ? [l] : [], grid, dock);
	}
	function group(id) {
		const t = TILES.find(q => q.id === id), sc = c.page(t.name);
		for (const [a, icon, name, what] of t.apps) if (c.has(a)) { const b = press(el('button', 'item phRow', `<span class="ic">${icon}</span><span class="d"><strong>${name || c.name(a)}</strong><small>${what}</small></span>${badge(c.unread(a))}`), usable(a), () => c.open(a)); b.dataset.app = a; sc.append(b); }
	}
	return { home, group, groupOf: a => TILES.find(t => t.apps?.some(q => q[0] === a)) };
}
