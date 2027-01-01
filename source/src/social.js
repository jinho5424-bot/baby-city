// 「옹알」: the social network of the city, on the game phone (폰 > 놀이 > 옹알, or the red line on the phone's first page while a stream is on).
//   feed     what the people of the city write: the weather, real places near here (one tap shows the way), what the player has just done, with a photo of it
//   streams  not a film: a second camera stands where it is happening and draws the real street, a few pictures a second, for as long as the
//            page is open. So whoever goes there finds what he saw.
// Two kinds of streams:
//   scenes   SCENES: played by citizens who are in the street anyway (nobody is made for it), somewhere out of sight 60 to 140 m away. One at a time.
//            They move through ai.grab(), like the people of cashmob.js, so a shot or a crash ends the show as it would end anything else.
//   real     what goes on without this file: a thief, a robbery, an accident with its ambulance, the player hunted by the police or throwing money about.
// Everything is local to one player's game, like the random events. The network, the names and the words are ours; nothing leaves the game.
// Cost while the page is closed: a look round once a second. While it is open: one small picture drawn into the corner of the canvas before the
// real one (as fitting.js does), and up to CLOSE people with their fine bodies on. No textures and no targets of its own, no new shaders but one.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const V3 = THREE.Vector3, rand = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, pick = L => L[rand() * L.length | 0], TAU = Math.PI * 2;
const NEAR = 60, FAR = 140, LOSE = 168; // metres: how far away a scene starts, and when it is given up (ai.js moves people on beyond 180)
const LAST = 130, WAIT = [110, 210], KEEP = 26, PHOTOS = 7; // seconds a scene lasts, seconds between two; posts and photos kept
const PAY = { dance: 3000, fight: 4000, confess: 2000 };
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

// who writes: [name, picture, colour]
const WHO = [['뒤집기장인', '🙃', '#ff8a5c'], ['옹알이박사', '🎓', '#6c8cff'], ['새벽분유런', '🍼', '#5cc8b0'], ['낮잠연구소', '😴', '#8f7bff'], ['까꿍마스터', '🫣', '#ff6f91'], ['골목산책러', '🚶', '#58b368'], ['한입만요', '🍗', '#f0a03c'], ['야식은사랑', '🍜', '#e8604c'], ['퇴근하고싶다', '💼', '#5f7f95'], ['버스놓친사람', '🚌', '#3fa7d6'], ['우유두팩', '🥛', '#7aa5c9'], ['동네소식통', '📢', '#d65db1'], ['딸랑이수집가', '🔔', '#c9a227'], ['비오면파전', '☔', '#4d8fac'], ['차덕후응삼', '🚗', '#d9534f'], ['찍고보자', '📸', '#845ec2']];
// everyday posts. k: only when it is true (see facts()); p: pictures (places.js) of the kinds of places it can be about, {p} is the name of a real one
const TALK = [
	{ t: '오늘도 아무 일 없이 지나가게 해 주세요' }, { t: '신호등 앞에서 다들 동시에 폰 보는 거 나만 웃겨?' }, { t: '산책 나왔는데 아는 사람만 다섯 명 만남. 동네 무섭다' }, { t: '길에서 인사했더니 상대방이 더 반가워함. 오늘 하루 다 했다' }, { t: '횡단보도 흰 줄만 밟고 집까지 가기 성공' }, { t: '택시 기사님이랑 인생 얘기하다가 내릴 곳 지나침' }, { t: '누가 하늘 보고 있길래 나도 봤는데 아무것도 없었음' }, { t: '운동하려고 나왔다가 붕어빵 네 개 먹고 들어감' },
	{ k: 'rain', t: '우산 없는 사람 손. 나야 나' }, { k: 'rain', t: '비 오는 날 처마 밑에 모르는 사람 넷이랑 나란히 서 있는 중. 정들겠음' }, { k: 'rain', t: '비 소리 좋다. 신발은 안 좋다' }, { k: 'snow', t: '눈이다!!! 눈사람 만들 사람' }, { k: 'snow', t: '길 미끄러워요. 방금 셋이 연달아 미끄러짐. 저 포함' },
	{ k: 'fog', t: '안개 때문에 앞사람이 안 보임. 앞사람도 내가 안 보이겠지' }, { k: 'clear', t: '오늘 하늘 색깔 뭐야. 집에 있는 사람 손해' }, { k: 'clear', t: '날씨가 이렇게 좋은데 왜 출근해야 하죠' },
	{ k: 'night', t: '이 시간에 깨어 있는 사람들 다 뭐 해요' }, { k: 'night', t: '밤에 걸으면 가로등이 나만 비춰 주는 것 같음' }, { k: 'morning', t: '아침 공기 마시러 나왔다가 졸려서 다시 들어가는 중' }, { k: 'evening', t: '퇴근길 하늘 때문에 오늘 용서함' }, { k: 'winter', t: '주머니에 손 넣고 걷다가 넘어질 뻔. 다들 조심' }, { k: 'fest', t: '{f}라서 온 동네가 들떴다. 나도 들떴다' },
	{ p: '☕', t: '{p} 자리 났다. 창가다. 안 일어날 거다' }, { p: '☕', t: '{p} 왔는데 옆자리 커플 싸우는 중. 귀 열어 둠' }, { p: '🍗', t: '{p} 냄새에 끌려 들어왔습니다. 후회 없습니다' }, { p: '🍕🍝🍔🍜🍲', t: '{p} 줄 서 있는데 이 줄 맞아요?' }, { p: '🍞', t: '{p} 방금 빵 나왔어요. 저만 알고 싶었는데 양심상 올림' }, { p: '🎬🎭', t: '{p} 나오는 길. 결말 말하고 싶어서 입이 근질근질' }, { p: '🛍👕', t: '{p} 구경만 하려고 했습니다. 구경만' }, { p: '📖', t: '{p} 너무 조용해서 내 배 소리가 제일 큼' }, { p: '🏯🏛', t: '{p} 앞에서 사진 서른 장 찍고 한 장 건짐' }, { p: '🚇', t: '{p}에서 만나자고 했는데 출구가 이렇게 많을 줄은' }, { p: '🌳🌲⛰', t: '{p} 공기 좋다. 다리는 안 좋다' }, { p: '🕹', t: '{p}에서 신기록 세움. 증거는 없음' }, { p: '🏪', t: '{p} 앞 의자가 이 동네 최고 명당' },
];
// about the player. Written when it happens; daily.js tells (did)
const DEED = { jump: ['방금 차 날아가는 거 본 사람???', '저게 왜 하늘에 있지. 차인데'], escape: ['경찰차 여러 대 따돌리는 거 실시간으로 봄. 영화인 줄', '저 사람 진짜로 빠져나갔어. 대박'], bounty: ['수배범 잡혔대요. 오늘은 문 하나만 잠글게요'], heist: ['은행 앞에 경찰차 쫙 깔림. 무슨 일이야'], race: ['레이스 하는 거 봤는데 바람에 모자 날아감'], gang: ['골목에 있던 무서운 형들이 싹 사라졌어요. 누구세요 감사합니다'], podium: ['랠리 시상대 선 사람 우리 동네 사람이래'] };
const PIC = { jump: 1, escape: 1, race: 1 };
const RIDE = ['방금 지나간 차 뭐야. 소리부터 다름', '신호 대기 중인데 옆에 이런 차가 섰다. 창문 못 내리겠음', '이 차 본 사람? 오늘 소원 빌어도 되나'], SKY = ['저기 하늘에 저거 사람이야???', '새인 줄 알고 봤는데 사람이 날아감'];

// what is said in the chat of a stream. in: when the player walks into the picture
const CHAT = {
	any: ['ㅋㅋㅋㅋㅋㅋ', '여기 어디예요?', '나 지금 근처인데 갈까', '방금 들어왔는데 무슨 상황?', '화면 흔들지 마요 ㅠㅠ', '헐', '이걸 라이브로 보네', '소리 너무 작아요', '저 우리 집 앞인데요?', '녹화하는 사람 있죠?', '와 사람 많다'],
	dance: ['춤선 미쳤다', '저 동작 어떻게 하는 거예요', '무릎 괜찮으신가요', '앙코르!!', '옆에 아저씨도 어깨 들썩임 ㅋㅋ', '나보다 잘 추네', '학원 어디 다녀요'],
	fight: ['말려요 좀!', '왜 싸우는 거예요?', '둘 다 진정해요 제발', '주차 때문이래요', '아니 붕어빵 새치기했대요', '구경만 하지 말고 누가 좀 말려 줘요', '저러다 다친다'],
	confess: ['내가 다 떨린다', '받아 줘 받아 줘 받아 줘', '꽃은요? 꽃은 준비했어요?', '저 표정 뭐야 ㅠㅠ', '무릎 꿇은 거 봐 진심이다', '숨을 못 쉬겠어', '제발 해피 엔딩'],
	money: ['진짜 돈이에요???', '저기 어디야 나 지금 뛴다', '바람아 우리 집 쪽으로 불어라', '저분 어디 회사 다녀요', '한 장만요 제발', '다들 허리 조심', '나 왜 집이지'],
	snatch: ['저 사람 잡아요!!', '가방 주인 어떡해', '왜 이렇게 빨라', '누가 다리 좀 걸어 봐'], robbery: ['다들 숨어요', '총 든 거 맞죠? 피해요', '찍지 말고 도망가요!!', '신고했어요'], help: ['길 잃으셨나 봐', '근처 계신 분 도와주세요', '저분 아까부터 저기 계심'], crash: ['다친 사람 없어야 할 텐데', '구급차 불렀어요?', '저 길 막히겠다', '안전거리 진짜 중요함', '119 온다 비켜요'],
	me: ['저 사람 뭐 한 거예요?', '경찰 몇 대야 지금', '이쪽으로 오는 거 아니죠?', '도망가는 거 봐', '저 옷 어디서 샀지', '뉴스보다 빠르다', '와 아직도 안 잡혔어'], rich: ['진짜 돈이에요???', '저분 누구세요', '친하게 지내요 우리', '나 지금 뛴다'],
	in: ['어 저 사람 누구야', '방송 보고 진짜 온 거야?? ㅋㅋㅋ', '주인공 등장', '나도 갈걸', '손 흔들어 줘요!!'], ok: ['와아아아아', '최고다', '박수 ㅉㅉㅉ', '오늘 방송 레전드'],
};
const REAL = { snatch: ['날치기 실시간으로 쫓는 중', '👜'], robbery: ['강도예요. 숨어서 찍고 있어요', '🚨'], help: ['길 잃은 분이 도움을 기다려요', '🙋'], crash: ['교통사고 현장이에요', '🚑'], me: ['경찰 추격전 실화냐', '🚔'], rich: ['돈 뿌리는 사람 나타남', '💸'] };
const AFTER = { snatch: '날치기 쫓는 거 다 찍었는데 손이 떨려서 다 흔들림', robbery: '강도 봤습니다. 아직도 다리가 후들거려요', help: '아까 길 잃은 분, 누가 도와주셨대요. 세상 살 만하다', crash: '아까 사고 난 곳이에요. 다들 운전 조심합시다', me: '아까 경찰에 쫓기던 사람 근황 아는 사람?', rich: '돈 뿌리는 사람 실제로 봄. 나는 한 장도 못 주움' };

// c: { S, game, scene, renderer, camera, npcs, isMobile, player(), ai(), pressed, groundY, level(y), raySolids, solidsNear, placeNPC, street(n): which way his street runs [x, z], null where it has no pavement, lamps: the lamp lights, posts(): where street lamps stand, night(), cars, toast, fmt, save, tone, thud, show(key, q), page(title), close(), showing(): the phone is in the hand, goTo(x, z),
//      can(): may a scene start, calm(): nothing else is going on, facts(): what is true now, places(), area(x, z), event(), wrecks(), gesture(id), throwing(), toss(who, n, level), cash(), buffer(): a picture buffer that is free before the real picture is drawn, blocks(): the pieces of the city, ride(): the car or suit he is seen in, hear(f), view: { first(), third(on) } }
export function createSocial(c) {
	const { S, game, npcs, pressed } = c, CLOSE = c.isMobile ? 4 : 9, HZ = c.isMobile ? 9 : 15;
	const A = () => c.ai(), me = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; }, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), time = () => game.time;
	const posts = [], airs = [], eye = new V3(), aim = new V3(), t0 = new V3(), dir = new V3(), size = new THREE.Vector2(), cam = new THREE.PerspectiveCamera(56, .66, .15, 1600);
	let why = null, act = null, wait = 70 + rand() * 40, asked = -99, lookT = 0, postT = 0, open = null, filmed = null, shotT = 0, hp = 0, said = new Map(), third = false, rideT = 0, pending = null, no = 0;
	const near2 = n => flat(n.pos, me());
	const writer = () => { const used = posts.slice(0, 6).map(p => p.who); return pick(WHO.filter(w => !used.includes(w))); };

	// ---------------------------------------------------------------- the posts
	const facts = () => c.facts();
	function post(q) { posts.unshift({ who: writer(), at: Date.now(), likes: 3 + (rand() * rand() * 900 | 0), ...q }); while (posts.length > KEEP) posts.pop(); let k = 0; for (const p of posts) if (p.pic && ++k > PHOTOS) p.pic = null; return posts[0]; }
	const recent = []; // texts not to be used again soon
	function everyday(at) {
		const F = facts(), P = me(), L = TALK.filter(t => !recent.includes(t.t) && (!t.k || F[t.k])); let q = null, text = '', place = null;
		for (let i = 0; i < 8 && !text; i++) {
			q = pick(rand() < .45 ? L.filter(t => t.p) : L.filter(t => !t.p)); if (!q) continue;
			if (q.p) { const N = c.places().filter(o => !o.zone && o.e && q.p.includes(o.e) && o.label.length < 13 && flat(o, P) < 1500); if (!N.length) continue; place = N.sort((a, b) => flat(a, P) - flat(b, P))[rand() * Math.min(6, N.length) | 0]; text = q.t.replace('{p}', place.label); } else text = q.t.replace('{f}', F.fest || '');
		}
		if (!text) return; recent.push(q.t); if (recent.length > 24) recent.shift(); post({ text, at, place: place && { x: place.x, z: place.z, name: place.label } });
	}
	function fill() { // what was written since the last look
		const now = Date.now(), n = postT ? clamp((now - postT) / 45e3 | 0, 0, 4) : 7; for (let i = n; i > 0; i--) everyday(now - i * (n > 4 ? 60e3 + rand() * 80e3 : 40e3)); if (n) postT = now; posts.sort((a, b) => b.at - a.at);
	}
	// something about the player, seldom enough to stay a surprise
	const seldom = (k, sec) => { if (time() - (said.get(k) ?? -1e9) < sec) return false; said.set(k, time()); return true; };
	function deed(kind) { const L = DEED[kind]; if (!L || game.inside || !seldom(kind, 420)) return; const p = post({ text: pick(L), likes: 200 + (rand() * 4000 | 0) }); if (PIC[kind]) photo(p, () => me()); }
	const photo = (p, at, o = {}) => { pending = { p, at, o }; };
	c.hear?.(kind => deed(kind));

	// ---------------------------------------------------------------- the streams: { id, kind, title, ic, who, at(): where to look, seen, chat, v: people watching, act: the scene }
	function begin(kind, title, ic, at, o = {}) { const a = { id: ++no, kind, title, ic, at, who: writer(), v: 30 + (rand() * 300 | 0), t: 0, chat: [], next: .4, hearts: 0, y: 1.25, d: 6.4, thumb: null, ...o }; airs.push(a); return a; }
	function over(a, text, keep = true) {
		const i = airs.indexOf(a); if (i < 0) return; airs.splice(i, 1); a.over = true; if (a.act) { leave(a.act); act = null; wait = WAIT[0] + rand() * (WAIT[1] - WAIT[0]); } if (filmed === a) filmed = null;
		if (keep) post({ who: a.who, text: text || AFTER[a.kind], pic: a.thumb, likes: a.v * 2 + a.hearts, place: null });
		if (open?.air === a) { open.end = true; const e = open.el.querySelector('.ogEnd'); if (e) e.hidden = false; open.go?.remove(); }
	}
	function chat(a, L) { const t = pick(L.filter(q => !a.chat.some(o => o[1] === q))) || pick(L); a.chat.push([pick(WHO)[0], t]); if (a.chat.length > 5) a.chat.shift(); if (open?.air === a) lines(); }

	// what really goes on in the street
	function real() {
		const e = c.event(), W = c.wrecks(), p = c.player(), P = me(), has = k => airs.find(a => a.kind === k && !a.act), start = (k, key, at, o) => { const a = has(k); if (a && a.key === key) return; if (a) over(a); begin(k, ...REAL[k], at, { key, ...o }); };
		const stop = (k, on) => { const a = has(k); if (a && !on) over(a, null, a.t > 6); };
		for (const k of ['snatch', 'robbery', 'help']) stop(k, e?.kind === k && has(k)?.key === e.n); if (e?.n && flat(e.n.pos, P) < LOSE) start(e.kind, e.n, () => e.n.pos, { y: 1.1 });
		const w = W.find(s => flat(s, P) < LOSE) || (e?.kind === 'crash' ? e : null), wk = w && Math.round(w.x) + ',' + Math.round(w.z); stop('crash', w && has('crash')?.key === wk); if (w) { const at = new V3(w.x, w.y ?? 0, w.z); start('crash', wk, () => at, { d: 10, y: .9 }); }
		const hot = game.wanted >= 2 && !p.dead && !game.inside; stop('me', hot); if (hot) start('me', 1, () => me(), { d: 8, mine: true });
		const rich = c.throwing() && !game.inside; if (rich) { start('rich', 1, () => me(), { d: 7, mine: true }); has('rich').hold = time() + 20; } else stop('rich', has('rich')?.hold > time() && !game.inside);
		const r = c.ride(); if (r && !airs.some(a => a.mine)) { if ((rideT += 1) > 50 && seldom(r, 900)) { rideT = 0; photo(post({ text: pick(r === 'sky' ? SKY : RIDE), likes: 400 + (rand() * 6000 | 0) }), () => me(), { d: r === 'sky' ? 9 : 7.5 }); } } else rideT = 0;
	}

	// ================================================================ the scenes
	// n: how many play, crowd: how many stand round; tick(g, dt): the play; hint(g): what the player can do there; end: what is written afterwards, if nobody came
	const near = (g, r) => { const p = c.player(); return !p.car && !p.dead && flat(p.pos, g.at) < r && Math.abs(p.pos.y - g.at.y) < 1.6; };
	const every = (g, k, sec) => { if (g.t < (g[k] ?? 0)) return false; g[k] = g.t + sec * (.8 + rand() * .4); return true; };
	const cheer = (g, id = 'cheer') => { for (const q of g.cast) if (q.role === 'crowd') q.n.gest = { id: rand() < .7 ? id : 'clap', at: time() + rand() * .5 }; };
	const say = (n, text, mad) => { n.say = { text, mad, until: time() + 1.4 + text.length * .08 }; n.talk = 1; };
	const earn = (g, n, text) => { S.cash += n; c.save(); c.toast(`${text} · ${c.fmt(n)}`); c.tone(880, .15, 'sine', .1); g.won = true; };
	const finish = (g, sec, text) => { if (g.stop === undefined) { g.stop = g.t + sec; g.words = text; } };
	const SCENES = {
		dance: { title: '길거리 춤판 벌어짐', ic: '🕺', n: 1, crowd: 5, end: '오늘 길에서 본 춤, 아직도 머릿속에서 재생 중', tick(g) {
			const [a] = g.stars; if (every(g, 'a', 8.4)) a.gest = { id: 'dance', at: time() }; if (every(g, 'b', 3.4)) for (const q of g.cast) if (q.role === 'crowd' && rand() < .5) q.n.gest = { id: rand() < .75 ? 'clap' : 'cheer', at: time() + rand() };
			if (g.join !== undefined) { const p = c.player(); if (p.gest?.id === 'dance' && near(g, 6)) { if ((g.join += g.dt) > 5 && !g.won) { cheer(g); say(a, '와, 같이 추니까 더 신나요!'); earn(g, PAY.dance, '🕺 구경꾼들이 팁을 모아 줬어요'); chat(g.air, CHAT.ok); finish(g, 9, '춤판에 난입한 사람 실력 뭐야. 오늘 주인공 바뀜'); } } else if (!g.won) g.join = undefined; }
		}, hint: g => g.won || g.join !== undefined || !near(g, 5.5) ? null : ['같이 춤추기', () => { if (c.gesture('dance')) g.join = 0; }] },
		fight: { title: '길에서 싸움 났어요. 말려 주세요', ic: '🥊', n: 2, crowd: 4, face: true, end: '아까 싸우던 두 분, 화해하고 같이 국밥 먹으러 감', tick(g) {
			const [a, b] = g.stars; if (g.calm) { for (const n of g.stars) { n.guard = 0; n.lean = 0; } return; }
			for (const n of g.stars) { n.guard = .7; n.mad = .7; n.punch = Math.max(0, (n.punch || 0) - g.dt * 2.6); n.punchL = Math.max(0, (n.punchL || 0) - g.dt * 2.6); n.lean += ((n.duck > time() ? -.2 : .06) - n.lean) * Math.min(1, g.dt * 10); }
			if (every(g, 'a', 1.15)) { const h = rand() < .5, x = h ? a : b, y = h ? b : a; if (rand() < .5) x.punch = 1; else x.punchL = 1; y.duck = time() + .5; if (near2(x) < 30) c.thud(.25); } if (every(g, 'b', 6)) say(pick(g.stars), pick(['내가 먼저 줄 섰다고!', '거기 내 자리라니까!', '붕어빵은 양보 못 해!', '먼저 밀었잖아요!']), true);
		}, hint: g => g.won || !near(g, 3.4) ? null : ['싸움 말리기', () => { g.calm = true; c.gesture('wave'); const [a, b] = g.stars; for (const n of g.stars) { n.mad = 0; n.gest = { id: 'bow', at: time() + 1.4 }; } say(a, '…제가 좀 심했네요.'); say(b, '저도요. 미안합니다.'); cheer(g, 'clap'); chat(g.air, CHAT.ok); earn(g, PAY.fight, '🤝 싸움을 말렸어요'); finish(g, 6, '싸움 말리고 쿨하게 사라진 분 찾습니다. 멋있었어요'); }] },
		confess: { title: '공개 고백 라이브. 떨려요', ic: '💐', n: 2, crowd: 5, face: true, end: '공개 고백 결과는 두 사람만 아는 걸로 합시다', tick(g) {
			const [a, b] = g.stars; if (!g.answer) { a.crouch = 1; b.crouch = 0; if (every(g, 'a', 7)) say(a, pick(['나랑 평생 붕어빵 나눠 먹을래?', '처음 본 날부터 좋아했어요.', '매일 아침 같이 걷고 싶어요.', '떨려서 말을 다 까먹었어요…'])); if (every(g, 'b', 5)) b.gest = { id: 'wave', at: time() }; }
			const yes = g.clap !== undefined && g.t > g.clap + 3.2; if (!g.answer && (yes || g.t > LAST - 14)) { g.answer = yes || rand() < .6 ? 'yes' : 'no'; a.crouch = 0; if (g.answer === 'yes') { say(b, '네! 좋아요!'); a.glad = b.glad = 1; a.gest = { id: 'cheer', at: time() + .5 }; b.gest = { id: 'clap', at: time() + .6 }; cheer(g); chat(g.air, CHAT.ok); if (yes) { earn(g, PAY.confess, '💐 응원 덕분에 성공했다며 사례했어요'); finish(g, 9, '공개 고백 성공!!! 옆에서 박수 쳐 준 분 덕분이래요'); } else finish(g, 8, '공개 고백 성공!!! 나 왜 울어'); } else { say(b, '미안해요. 우리 친구로 지내요.'); finish(g, 7, '공개 고백은… 다음 사랑을 응원합니다'); } }
		}, hint: g => g.answer || g.clap !== undefined || !near(g, 6) ? null : ['박수로 응원하기', () => { if (c.gesture('clap')) { g.clap = g.t; cheer(g, 'clap'); } }] },
		money: { title: '여기 돈 뿌리는 사람 있어요!!', ic: '💸', n: 1, crowd: 0, end: '오늘 길에서 돈 비 맞음. 우산을 거꾸로 들 걸 그랬다', tick(g) {
			const [a] = g.stars; g.n ??= 0; if (g.n < 6 && every(g, 'a', 9)) { g.n++; a.gest = { id: 'money', at: time() }; c.toss('social', a, 1); if (g.n % 2) say(a, pick(['오늘은 내가 쏜다!', '다들 주워 가세요!', '돈은 돌고 도는 거예요!'])); } if (g.n >= 6 && g.t > g.a + 6) finish(g, 0, g.got ? '돈 비 내린 자리에 한 장도 없음. 다들 손이 빨라' : null);
		}, hint: g => { const p = c.player(), K = c.cash(), at = () => K.pile(p.pos.x, p.pos.y, p.pos.z, 3.2); return near(g, 16) && g.t > g.a - 5.5 && at() ? ['돈 줍기', () => { let n = 0; for (let i = 0; i < 6 && n < 9; i++) { const C = at(); if (C) n += K.take(C, 9 - n); } if (!(n *= 100)) return; /* still in the air */ g.got = (g.got || 0) + n; S.cash += n; c.save(); c.toast(`💵 ${c.fmt(n)} 주웠어요 · 모두 ${c.fmt(g.got)}`); c.tone(660, .08, 'sine', .07); }] : null; } },
	};
	const unseen = v => { const C = c.camera.position; return !A().sees(v.x, v.y + 1.4, v.z, C.x, C.y, C.z); };
	const fine = n => A().calm(n, true) && !n.cop && !n.rest && !n.onStage && !n.gang && !A().isGang(n) && !n.hall && !n.thief && !n.robber && !n.safe && !n.snow && !n.pupil && !n.ko && !n.tied && !n.model.visible && n.model.parent === c.scene && ['walk', 'chat', 'watch', undefined].includes(n.mind?.act);
	const low = (x, z, y) => { c.level(y); return Math.abs(c.groundY(x, z) - y) < .3 && !c.solidsNear(x, z, 1.5).some(s => (s.h ?? 9) > .4 && x > s.x0 - .35 && x < s.x1 + .35 && z > s.z0 - .35 && z < s.z1 + .35); };
	function stage(kind) { // false: no room or nobody about
		const D = SCENES[kind], P = me(), free = npcs.filter(n => fine(n) && near2(n) < 175 && (near2(n) > 55 || unseen(n.pos))), want = D.n + D.crowd + 1; why = { free: free.length }; if (free.length < Math.max(4, D.n + 3)) return false; const no = k => { why[k] = (why[k] || 0) + 1; };
		const h = free[rand() * free.length | 0]; let g = null;
		for (let i = 0; i < 14 && !g; i++) {
			c.placeNPC(h, P); const p = h.pos, d = flat(p, P); if (d < NEAR || d > FAR) { no('far'); continue; } if (d < 105 && !unseen(p)) { no('seen'); continue; } if (h.hall || h.sw?.wait) { no('hall'); continue; } const way = c.street(h); if (!way) { no('road'); continue; } const [ux, uz] = way;
			for (const s of rand() < .5 ? [1, -1] : [-1, 1]) { const x = ux * s, z = uz * s; if (g || ![-3.9, -2, 0, 1.6].every(k => low(p.x + x * k, p.z + z * k, p.y))) { no('rough'); continue; } dir.set(-x, 0, -z); if (c.raySolids(t0.set(p.x, p.y + 1.3, p.z), dir, 5) < 4.6) { no('wall'); continue; } g = { kind, D, at: p.clone(), u: [x, z], t: 0, dt: 0, cast: [], stars: [] }; }
		}
		h.model.visible = false; A().reset(h); if (!g) return false; const [x, z] = g.u, put = (n, role, k, v, face) => { const q = { n, role, x: g.at.x + x * k + z * v, z: g.at.z + z * k - x * v, face }; if (role === 'crowd' && !low(q.x, q.z, g.at.y)) return false; c.level(g.at.y); n.pos.set(q.x, c.groundY(q.x, q.z), q.z); n.yaw = Math.atan2(g.at.x - q.x, g.at.z - q.z); n.model.visible = false; n.sw = null; g.cast.push(q); if (role === 'star') g.stars.push(n); A().grab(n, play, 1e4); return true; };
		const L = [h, ...free.filter(n => n !== h).sort((a, b) => flat(a.pos, g.at) - flat(b.pos, g.at))]; put(L.shift(), 'host', -3.7, .25); g.host = g.cast[0].n; for (let i = 0; i < D.n; i++) put(L.shift(), 'star', 0, D.n > 1 ? (i ? .56 : -.56) : 0);
		const SLOTS = [[1.7, .5], [1.5, -.7], [.5, 1.75], [.4, -1.8], [-1.2, 1.9], [-1.1, -1.95], [2.2, 1.5]]; for (const [k, v] of SLOTS) { if (g.cast.length >= want || !L.length) break; if (put(L[0], 'crowd', k + rand() * .2, v + rand() * .2)) L.shift(); }
		act = g; g.air = begin(kind, D.title, D.ic, () => g.at, { act: g, y: 1.12, place: c.area(g.at.x, g.at.z) }); c.level(c.player().pos.y); return true;
	}
	// one of them, one step (ai.js calls it while his act is 'grab'); false: back to his own day
	function play(n, m, dt) {
		const g = act, q = g?.cast.find(o => o.n === n); if (!q || g.air.over) return calm(n), false; const two = g.D.face && q.role === 'star', o = two ? g.stars.find(s => s !== n) : null; n.k = 0; n.run = 0; n.brolly = 0;
		if (Math.hypot(q.x - n.pos.x, q.z - n.pos.z) > .5) { A().step(n, q.x, q.z, 1.5, dt); return true; } const to = q.role === 'host' && g.greet > g.t ? c.player().pos : o ? o.pos : q.role === 'star' ? g.cast[0].n.pos : g.at; if (!(q.role === 'star' && n.gest?.id === 'dance' && time() - n.gest.at < 8)) A().face(n, to.x, to.z, dt);
		n.talk = n.say && time() < n.say.until ? 1 : 0; n.phone = q.role === 'host' || q.role === 'crowd' && n.avSeed % 3 === 0 && !(n.gest && time() - n.gest.at < 2.6) ? .5 : 0; return true;
	}
	const calm = n => { n.guard = n.lean = n.punch = n.punchL = n.crouch = n.phone = n.talk = n.mad = n.glad = 0; n.air = 0; n.say = null; if (n.gest?.id === 'dance') n.gest = null; };
	function leave(g) { for (const { n } of g.cast) { calm(n); const m = n.mind; if (m?.act === 'grab' && m.rush === play) { m.rush = null; A().relax(n); m.act = 'walk'; m.actT = 0; } } }
	function run(dt) {
		const g = act, a = g.air; g.t += dt; g.dt = dt; const d = flat(me(), g.at), gone = q => q.n.dead || q.n.ko || q.n.tied || q.n.down || q.n.mind?.act !== 'grab' || q.n.mind.rush !== play;
		if (d > LOSE) return over(a, null, false); if (g.stars.some(n => gone({ n })) || gone(g.cast[0]) || g.cast.filter(gone).length > g.cast.length / 2) return over(a, '방송하다가 큰일 날 뻔. 다들 무사하죠?'); if (game.wanted > 1) return over(a, null, false);
		g.D.tick(g); if (g.stop !== undefined ? g.t > g.stop : g.t > (a.going && d < 120 ? LAST * 2 : LAST)) return over(a, g.words || g.D.end);
		for (const { n } of g.cast) if (n.say && time() < n.say.until) c.show('og' + g.cast.findIndex(q => q.n === n), { text: n.say.text, color: n.say.mad ? '#c4261b' : '#14161a', cls: 'say', x: n.pos.x, y: n.pos.y + 2.02 * (n.tall || 1), z: n.pos.z, range: 24 });
		if (!g.met && near(g, 9)) { g.met = true; g.greet = g.t + 3; const h = g.host; h.gest = { id: 'wave', at: time() }; say(h, a.going ? '어, 방송 보고 오셨어요? 반가워요!' : '지금 라이브 중이에요. 인사해 주세요!'); for (let i = 0; i < 3; i++) chat(a, CHAT.in); a.v = a.v * 1.6 | 0; }
		if (d < 60 && !(g.host.say && time() < g.host.say.until)) { const n = g.host; c.show('ogLive', { text: '● LIVE', color: '#fff', cls: 'ogTag', x: n.pos.x, y: n.pos.y + 2.05 * (n.tall || 1), z: n.pos.z, range: 60 }); }
	}
	// the hint in front of the player (main.js interactions()); null: nothing here
	function prompt() { const h = act && act.stop === undefined && act.D.hint(act); if (!h) return null; if (pressed.has('f')) { pressed.delete('f'); h[1](); return ''; } return `<kbd>F</kbd> ${h[0]}`; }

	// ================================================================ the picture: where the one who films stands
	function stand(a, dt) {
		const T = a.at(); aim.set(T.x, T.y + a.y, T.z); const e = a.eye ||= new V3(1e9, 0, 0), s = time();
		if (a.act) { const n = a.act.host, [x, z] = a.act.u; e.set(n.pos.x + x * .42, n.pos.y + 1.72, n.pos.z + z * .42); }
		else {
			const d = e.distanceTo(aim); a.look = (a.look ?? 0) - dt; let bad = d > a.d * 2.1 || d < 2; if (!bad && a.look <= 0) { a.look = .4; bad = c.raySolids(aim, dir.copy(e).sub(aim).normalize(), d) < d - .3; }
			if (bad) { let best = null, bs = -1; const b0 = Math.atan2(aim.x - c.camera.position.x, aim.z - c.camera.position.z) + (rand() - .5) * 2; for (let i = 0; i < 9; i++) { const w = b0 + i * TAU / 9, r = a.d * (.85 + rand() * .3); c.level(T.y); const x = T.x + Math.sin(w) * r, z = T.z + Math.cos(w) * r, g = c.groundY(x, z), up = T.y - g > 5 ? T.y : clamp(g, T.y - 1, T.y + 1.5); t0.set(x, up + 1.62, z); const l = t0.distanceTo(aim), f = Math.min(l, c.raySolids(aim, dir.copy(t0).sub(aim).normalize(), l)); if (f > bs + .4) { bs = f; best = aim.clone().addScaledVector(dir, Math.max(1.5, f - .3)); } } if (best) e.copy(best); a.look = .4; c.level(c.player().pos.y); }
		}
		eye.copy(e); eye.x += Math.sin(s * 1.3) * .03; eye.y += Math.sin(s * 1.9 + 1) * .022; (a.aim ||= aim.clone()).lerp(aim, 1 - Math.exp(-dt * 7)); if (a.aim.distanceTo(aim) > 6) a.aim.copy(aim);
		cam.position.copy(eye); cam.lookAt(t0.copy(a.aim).add(dir.set(Math.sin(s * .9) * .05, Math.sin(s * 1.6) * .04, 0))); cam.rotateZ(Math.sin(s * .7) * .012); cam.updateMatrixWorld();
	}
	// who is in the picture: they get their real bodies and keep moving, however far from the player they are (updateNPC in main.js reads n.air: 2 fine, 1 simple)
	let cast = [], castT = 0;
	function people(a) {
		const T = a.at(), L = []; for (const n of npcs) { const d = Math.min(flat(n.pos, T), flat(n.pos, eye)); if (d < 15 && !n.dead) L.push([d - (a.act?.stars.includes(n) ? 20 : 0), n]); } L.sort((p, q) => p[0] - q[0]);
		const now = L.slice(0, c.isMobile ? 9 : 18).map(q => q[1]); for (const n of cast) if (!now.includes(n)) n.air = 0; now.forEach((n, i) => { n.air = i < CLOSE ? 2 : 1; }); cast = now;
	}
	const dark = () => { for (const n of cast) n.air = 0; cast = []; };
	const l0 = l => { l.position.copy(cam.position); l.position.y += .5; l.intensity *= .22; l.updateMatrixWorld(); }; // and one of them is the light of the phone
	const print = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, part: { value: new THREE.Vector2(1, 1) } }, depthTest: false, depthWrite: false, vertexShader: 'uniform vec2 part; varying vec2 vP; void main(){ vP = uv * part; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D map; varying vec2 vP; void main(){ gl_FragColor = vec4(texture2D(map, vP).rgb, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), quad = new FullScreenQuad(print);
	function shoot(to, W, H) { // the street as cam sees it, into a canvas of the page. Called inside render(), before the real picture
		const r = c.renderer; r.getDrawingBufferSize(size); const k = Math.min(1, size.x / W, size.y / H), w = Math.floor(W * k), h = Math.floor(H * k); if (to.width !== w || to.height !== h) { to.width = w; to.height = h; }
		cam.aspect = w / h; cam.fov = w < h ? 58 : 44; cam.updateProjectionMatrix(); const pr = r.getPixelRatio(), rt = r.getRenderTarget(), sh = r.shadowMap, u = sh.autoUpdate, v = sh.needsUpdate; sh.autoUpdate = sh.needsUpdate = false;
		const rt2 = c.buffer(), W2 = Math.min(w, rt2.width), H2 = Math.min(h, rt2.height), old = [rt2.viewport.clone(), rt2.scissor.clone(), rt2.scissorTest]; // a buffer the real picture needs only later; drawn into it, everything keeps the shaders it has
		let glow = 0; const was = [], hide = (o, d) => { if (o.visible && d) { was.push(o); o.visible = false; } }; for (const n of npcs) if (n.model.visible) hide(n.model, flat(n.pos, cam.position) < 1.5); for (const k of c.cars) if (k.obj.visible) hide(k.obj, flat(k.pos, cam.position) < 2.6); // right in front of the lens
		const dark = c.night(), ex = r.toneMappingExposure, at = dark > .08 ? c.lamps.map(l => l.position.clone()) : null; if (at) { r.toneMappingExposure = ex * (1 + dark * .9); const N = c.posts().map(l => [l.distanceToSquared(cam.position), l]).sort((a, b) => a[0] - b[0]); c.lamps.forEach((l, i) => { if (N[i]) l.position.copy(N[i][1]); l.updateMatrixWorld(); }); glow = c.lamps[0].intensity; l0(c.lamps[0]); } // the lamps give light round the player only: they come over for this picture, and a phone sees more at night than an eye
		const B = c.blocks(), seen = [], far = c.isMobile ? 190 : 320; if (B) for (const o of B) { if (o.userData.keep) continue; const k = o.userData.chunk, d = Math.hypot(k.x - cam.position.x, k.z - cam.position.z), v = o.userData.proxy ? d >= far : o.visible && d < far; if (v !== o.visible) { seen.push(o); o.visible = v; } } // further off the simple houses do
		try {
			rt2.viewport.set(0, 0, W2, H2); rt2.scissor.set(0, 0, W2, H2); rt2.scissorTest = true; r.setRenderTarget(rt2); r.render(c.scene, cam); rt2.viewport.copy(old[0]); rt2.scissor.copy(old[1]); rt2.scissorTest = old[2];
			r.setRenderTarget(null); r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true); print.uniforms.map.value = rt2.texture; print.uniforms.part.value.set(W2 / rt2.width, H2 / rt2.height); quad.render(r);
			to.getContext('2d').drawImage(r.domElement, 0, size.y - h, w, h, 0, 0, w, h); } finally { rt2.viewport.copy(old[0]); rt2.scissor.copy(old[1]); rt2.scissorTest = old[2]; for (const o of seen) o.visible = !o.visible; for (const o of was) o.visible = true; if (at) { c.lamps.forEach((l, i) => { l.position.copy(at[i]); l.updateMatrixWorld(); }); c.lamps[0].intensity = glow; r.toneMappingExposure = ex; } r.setScissorTest(false); r.setViewport(0, 0, size.x / pr, size.y / pr); r.setRenderTarget(rt); sh.autoUpdate = u; sh.needsUpdate = v; }
	}
	const TH = c.isMobile ? [232, 150] : [300, 190], small = () => document.createElement('canvas');
	let ready = false;
	function draw(dt) {
		if (open && gone()) shut();
		if (pending) { const q = pending; { pending = null; if (!game.inside && posts.includes(q.p)) { const a = { at: q.at, y: 1, d: 6.5, ...q.o }; stand(a, 1); shoot(q.p.pic = small(), ...TH); } } return; }
		if (!filmed || !ready || (shotT -= dt) > 0) return; const full = open?.air === filmed, el = full ? open.cv : filmed.thumb ||= small(); shotT = full ? 1 / HZ : c.isMobile ? .5 : .2; stand(filmed, full ? 1 / HZ : .3);
		if (full) { const m = c.isMobile ? 1 : Math.min(2, devicePixelRatio || 1), W = open.cv.clientWidth, H = open.cv.clientHeight; if (W && H) shoot(open.cv, Math.round(W * m), Math.round(H * m)); if (filmed.t > (filmed.nextT || 0)) { filmed.nextT = filmed.t + 4; const t = filmed.thumb ||= small(); [t.width, t.height] = TH; const s = Math.max(TH[0] / el.width, TH[1] / el.height); t.getContext('2d').drawImage(el, (TH[0] - el.width * s) / 2, (TH[1] - el.height * s) * .55, el.width * s, el.height * s); } } else shoot(el, ...TH);
	}

	// ================================================================ the pages
	const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; }, num = n => n < 1000 ? '' + n : n < 1e4 ? (n / 1000).toFixed(1).replace('.0', '') + '천' : (n / 1e4).toFixed(1).replace('.0', '') + '만';
	const ago = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? '방금' : m < 60 ? `${m | 0}분 전` : `${m / 60 | 0}시간 전`; }, face = w => `<span class="ogMe" style="background:${w[2]}">${w[1]}</span>`;
	const far = a => { const d = flat(a.at(), me()); return d < 12 ? '바로 앞' : `${Math.round(d / 5) * 5}m`; };
	const gone = () => !open || !open.mark.isConnected || !c.showing(); // another page, or the phone is put away
	function app() { // the feed
		shut(); if (!act && c.can() && time() - asked > 15) { asked = time(); start(); } real(); fill();
		const sc = c.page('옹알'); sc.classList.add('og'); open = { el: sc, list: true, mark: sc.firstChild }; hp = S.health; lookT = 0; ready = false; const row = el('div', 'ogRow'); sc.append(row); open.row = row; cards(); const L = el('div', 'ogList'); sc.append(L);
		for (const p of posts) {
			const e = el('article', 'ogPost', `<header>${face(p.who)}<b>${esc(p.who[0])}</b><small>${ago(p.at)}</small></header><p>${esc(p.text)}</p>`); if (p.pic) { const v = el('canvas', 'ogPic'); v.width = p.pic.width; v.height = p.pic.height; if (v.width && v.height) v.getContext('2d').drawImage(p.pic, 0, 0); e.append(v); }
			const f = el('footer', ''), h = el('button', 'ogHeart' + (p.liked ? ' on' : ''), `<i>♥</i><span>${num(p.likes)}</span>`); h.setAttribute('aria-label', '좋아요'); h.onclick = () => { p.liked = !p.liked; p.likes += p.liked ? 1 : -1; h.classList.toggle('on', p.liked); h.lastChild.textContent = num(p.likes); }; f.append(h);
			if (p.place) { const g = el('button', 'ogWay', `${esc(p.place.name)} 가 보기`); g.onclick = () => { c.close(); c.goTo(p.place.x, p.place.z); c.toast(`🧭 ${p.place.name}까지 길을 표시했어요`); }; f.append(g); } e.append(f); L.append(e);
		}
	}
	function cards() { // the streams on top of the feed
		open.sig = airs.map(a => a.id).join(); open.row.replaceChildren(...airs.map(a => { const b = el('button', 'ogCard', `<em>LIVE</em><span class="ogIc">${a.ic}</span><b>${esc(a.title)}</b><small></small>`), v = a.thumb ||= small(); v.className = 'ogTv'; b.prepend(v); b.onclick = () => watch(a); a.small = b.lastChild; return b; })); if (!airs.length) open.row.append(el('p', 'ogNone', game.inside ? '밖으로 나가면 근처에서 하는 라이브를 볼 수 있어요.' : '지금은 근처에 라이브가 없어요. 잠시 뒤에 다시 열어 보세요.'));
	}
	function watch(a) { // one stream, all over the phone
		if (a.over) return app(); shut(); const sc = c.page(''); sc.replaceChildren(); sc.classList.add('ogLive'); const v = el('canvas', 'ogFull'); sc.append(v); open = { el: sc, air: a, cv: v, mark: v }; hp = S.health; ready = false; shotT = 0;
		const top = el('div', 'ogTop', `<button class="ogBack" aria-label="뒤로">‹</button>${face(a.who)}<div><b>${esc(a.who[0])}</b><small></small></div><em>LIVE</em>`); top.querySelector('.ogBack').onclick = () => app(); open.num = top.querySelector('small'); sc.append(top);
		open.end = false; const e = el('div', 'ogEnd', '<b>방송이 끝났어요</b>'); e.hidden = true; sc.append(e); open.log = el('div', 'ogChat'); sc.append(open.log); lines(); const bar = el('div', 'ogBar'); open.go = null;
		if (!a.mine) { const g = open.go = el('button', 'ogGo', '<b>여기로 가기</b><small></small>'); g.onclick = () => { const p = a.at(); a.going = true; c.close(); c.goTo(p.x, p.z); c.toast(`🧭 ${a.title} · 분홍 선을 따라가세요`); }; bar.append(g); } else bar.append(el('div', 'ogYou', '지금 화면 속 사람은 나예요'));
		const h = el('button', 'ogLove', '♥'); h.setAttribute('aria-label', '하트 보내기'); h.onclick = () => { a.hearts++; const f = el('i', 'ogFly', '♥'); f.style.setProperty('--x', (rand() * 40 - 20 | 0) + 'px'); sc.append(f); setTimeout(() => f.remove(), 1300); }; bar.append(h); sc.append(bar); tally();
		if (a.mine && c.view.first()) { third = true; c.view.third(true); }
	}
	function lines() { open.log.replaceChildren(...open.air.chat.map(([w, t]) => el('p', '', `<b>${esc(w)}</b> ${esc(t)}`))); }
	function tally() { if (open.air) { open.num.textContent = `${num(open.air.v)}명 보는 중`; if (open.go) open.go.lastChild.textContent = far(open.air); } else for (const a of airs) if (a.small) a.small.textContent = `${num(a.v)}명 · ${a.mine ? '나' : far(a)}`; }
	function shut() { open = null; filmed = null; dark(); if (third) { third = false; c.view.third(false); } }
	function start() { const L = Object.keys(SCENES).filter(k => k !== start.last || rand() < .1); L.sort(() => rand() - .5); for (const k of L.slice(0, 2)) if (stage(k)) { start.last = k; return true; } return false; }

	// ---------------------------------------------------------------- once a frame, after the people have moved
	function update(dt) {
		const p = c.player(); if (!p) return; if (open && (gone() || S.health < hp - .5)) { const hurt = !gone(); shut(); if (hurt) { c.close(); c.toast('📱 공격받고 있어요'); } } if (open) hp = Math.max(S.health, hp - .01);
		if (act) run(dt); else if ((wait -= dt) <= 0) { wait = 25; if (c.can() && !p.car) start(); }
		if ((lookT -= dt) <= 0) { lookT = 1; if (!game.inside) real(); else for (const a of [...airs]) if (!a.act) over(a, null, false); if (open) { if (open.list && open.sig !== airs.map(a => a.id).join()) cards(); tally(); } }
		for (const a of airs) { a.t += dt; if (rand() < dt) a.v = Math.max(12, a.v + ((rand() - .32) * a.v * .09 | 0) + (rand() * 4 | 0)); if ((a.next -= dt) <= 0) { a.next = 1.1 + rand() * 2.6; chat(a, rand() < .6 ? CHAT[a.kind] : CHAT.any); } }
		if (open) { const a = open.air ? open.end ? null : open.air : airs.length ? airs[(time() / (c.isMobile ? 1 : .4) | 0) % airs.length] : null; if (a !== filmed) { filmed = a; ready = false; if (!a) dark(); } if (a) { if (!ready || (castT -= dt) <= 0) { castT = .4; stand(a, dt); people(a); } if (!ready) ready = a.t > .1; } }
	}
	return {
		app, update, draw, prompt, eye, now: () => airs.length ? airs[airs.length - 1] : null, stage: k => { if (act) over(act.air, null, false); return stage(k); }, watch, post,
		get on() { return !gone(); }, get filming() { return !!filmed && !!open; }, get airs() { return airs; }, get posts() { return posts; }, get act() { return act; }, get why() { return why; }, // why: what stood in the way of the last scene
	 SCENES, everyday,
	};
}
