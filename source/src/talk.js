// Talking to people in the street. Walk up to somebody and look at him: F greets him (or calms him down, if he is angry), R picks a quarrel.
// There is no button of its own and no list: both are ordinary hints, so touch, keyboard and pad have them already (main.js interactions()).
//  - Everybody has a character (KINDS) from the first word on, for as long as he is in the street: what he says, how fast he gets angry (fuse),
//    how many good words he needs (cool), and what he does when it is too much (end).
//  - One conversation at a time: T. It takes turns: while somebody answers there is no hint. He stands still through ai.grab(), the mind's 'grab' act.
//  - Anger T.mad: 0 calm, 1 annoyed, 2 in your face, 3 the end: fight, bluff, flee, leave, laugh. People annoyed by something else
//    (the finger, a car that nearly hit them) carry it as mind.sore, and are angry when they are spoken to.
//  - A gun that is aimed ends every conversation: ai.js think() has their hands up then.
// The words are ours. Where a recorded curse fits (sound.js), it is spoken and written over the head instead.
import * as THREE from 'three';
import { running, today } from './calendar.js';

const REACH = 2.6, KEEP = 3.3, LOST = 5; // metres: to be offered, to stay offered, until a conversation is over
const V3 = THREE.Vector3, rand = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, any = L => L[rand() * L.length | 0], said = [], pick = L => { const N = L.filter(t => !said.includes(t)), t = any(N.length ? N : L); said.push(t); if (said.length > 14) said.shift(); return t; }; // not what was just said

export const KINDS = {
	warm: { fuse: .55, cool: 1, end: 'leave', gest: 'wave',
		hi: ['안녕하세요! 반가워요.', '어머, 안녕하세요. 좋은 하루 보내요!', '네, 안녕하세요. 인사해 줘서 고마워요.'], day: ['덕분에 방금 좋아졌어요.', '아주 좋아요. 그쪽은요?'], go: ['집에 가요. 오늘 저녁은 된장찌개예요.', '친구 만나러 가요. 오랜만이라 설레요.'], bye: ['조심히 다녀요!', '또 봐요. 밥 잘 챙겨 먹고요.'],
		m0: ['네? 제가 뭘 잘못했나요?', '무슨 일 있어요? 괜찮아요?'], m1: ['그런 말은 좀 속상하네요.', '왜 그러세요. 좋게 말해요, 우리.'], m2: ['정말 너무하시네요!', '저도 참는 데 한계가 있어요!'], out: ['그만할래요. 실망이에요.'], soft: ['그래도 아까 말은 심했어요.'], ok: ['괜찮아요. 누구나 그런 날이 있죠.', '사과해 줘서 고마워요.'], back: '아까 일은 다 잊었어요. 안녕하세요!' },
	gruff: { fuse: 1, cool: 2, end: 'fight', voice: true,
		hi: ['…네.', '뭐, 안녕하슈.', '어. 그래요.'], day: ['그냥 그렇수다.', '먹고살기 바쁘지, 뭐.'], go: ['알아서 뭐 하게.', '일 가요, 일.'], bye: ['갑니다.', '됐수. 볼일 봐요.'],
		m0: ['뭐요?', '지금 나한테 한 말이오?'], m1: ['시비 거는 거요, 지금?', '좋은 말로 할 때 가요.'], m2: ['이 양반이 진짜!', '한마디만 더 해 봐요!'], out: ['그래, 한판 합시다!'], soft: ['말로만 미안하다 하면 다요?', '…흥.'], ok: ['됐수. 없던 일로 합시다.', '나도 좀 욱했수.'], back: '아까 그 사람이네. 됐고, 안녕하슈.' },
	shy: { fuse: .9, cool: 1, end: 'leave',
		hi: ['아… 안녕하세요.', '저, 저요? 안녕하세요…', '(꾸벅) 안녕하세요.'], day: ['그냥… 괜찮아요.', '좋은 것 같아요. 아마도요.'], go: ['그, 그냥 산책이요.', '서점이요… 신간이 나와서.'], bye: ['저… 이만 가 볼게요.', '안, 안녕히 가세요.'],
		m0: ['네…? 저한테 하신 말이에요?', '죄, 죄송해요…?'], m1: ['저 아무것도 안 했는데요…', '왜 그러세요…'], m2: ['그만하세요… 제발요.', '저도 화낼 줄 알아요!'], out: ['저 갈래요…'], soft: ['진짜예요…? 또 그러실 거잖아요.'], ok: ['네… 괜찮아요. 놀라서 그랬어요.', '사과하시니까… 알겠어요.'], back: '아, 아까 그분… 안녕하세요.' },
	joker: { fuse: .7, cool: 1, end: 'laugh', gest: 'thumb',
		hi: ['안녕하세요! 사인은 한 장만 해 드려요.', '오, 이 얼굴을 알아보시네.', '안녕 못 해요. 농담이에요, 안녕해요!'], day: ['어제보다 하루 더 멋있어졌어요.', '최고예요. 양말도 짝이 맞거든요.'], go: ['길이 저를 부르는 데로요.', '냉장고요. 아, 집에 있는 거.'], bye: ['그럼 저는 바람과 함께 퇴장!', '다음 공연은 내일 이 시간입니다.'],
		m0: ['와, 첫마디가 강한데요?', '그거 연습하고 온 말이죠?'], m1: ['십 점 만점에 삼 점. 더 세게 해 봐요.', '우리 할머니가 더 무서워요.'], m2: ['이야, 이제 좀 재미없어지는데요.', '웃어 주는 것도 여기까지예요.'], out: ['하하, 관객 없는 데서 계속하세요!'], soft: ['사과 멘트가 약해요. 한 번 더!'], ok: ['좋아요, 화해 기념으로 악수… 는 마음으로!', '앙코르는 없는 걸로 합시다.'], back: '어, 아까 그 악역! 안녕하세요.' },
	busy: { fuse: 1, cool: 1, end: 'leave',
		hi: ['네, 안녕하세요. 제가 좀 바빠서요.', '안녕하세요. 아, 늦었다.', '네네, 안녕하세요!'], day: ['회의가 네 개예요. 네 개.', '바빠요. 묻는 동안 더 바빠졌어요.'], go: ['회사요. 이미 지각이에요.', '약속이 오 분 전이었어요.'], bye: ['저 진짜 가야 돼요!', '다음에 얘기해요, 다음에!'],
		m0: ['네? 저 지금 바쁜데요.', '용건만 말해 주세요.'], m1: ['시간 아깝게 왜 이러세요.', '이럴 시간 없어요, 저.'], m2: ['아, 진짜! 사람 바쁜 거 안 보여요?', '지금 일 분에 한 번씩 화나고 있어요!'], out: ['상대할 시간 없어요!'], soft: ['네, 네. 짧게 해 주세요.'], ok: ['알겠어요. 됐죠? 저 갈게요.', '사과 접수했어요. 처리 완료.'], back: '아까 그분이죠? 아직도 바빠요, 저.' },
	hot: { fuse: 1.5, cool: 3, end: 'fight', voice: true,
		hi: ['어, 왜요? 아, 인사구나. 안녕하세요.', '깜짝이야! …안녕하세요.', '네! 안녕하세요! 저 화난 거 아니에요.'], day: ['아침부터 신호란 신호는 다 걸렸어요!', '묻지 마요. 생각하니까 또 열받네.'], go: ['헬스장이요. 샌드백 치러.', '환불하러요. 아주 끝장을 볼 거예요.'], bye: ['저 갑니다. 막지 마요.', '수고해요!'],
		m0: ['뭐라고요?!', '지금 뭐라 그랬어요?!'], m1: ['야, 너 이리 와 봐!', '오늘 잘 걸렸다, 진짜!'], m2: ['참는 데도 정도가 있지!', '말로 해선 안 되겠네!'], out: ['그래, 덤벼!'], soft: ['진정? 내가 지금 진정하게 생겼어?!', '…말투가 아직 마음에 안 들어요!'], ok: ['후우… 알았어요. 나도 좀 심했네.', '좋아요. 오늘은 여기까지 합시다.'], back: '아까 그쪽이네. 나 이제 화 풀렸어요.' },
	timid: { fuse: 1.6, cool: 1, end: 'flee',
		hi: ['히익! 아, 안녕하세요…', '저 돈 없어요! …인사요? 안녕하세요.', '아, 네… 안녕하세요. 놀랐어요.'], day: ['무사해요. 그거면 됐죠.', '별일 없었어요. 아직은요.'], go: ['사람 많은 데로요. 거기가 안전해요.', '집이요. 문 세 번 잠글 거예요.'], bye: ['저, 저 가도 되죠?', '밤길 조심하세요. 저도 조심할게요.'],
		m0: ['죄송합니다! 뭔지 몰라도 죄송해요!', '제, 제가 비킬게요!'], m1: ['때리지만 마세요!', '저 진짜 갈게요, 네?'], m2: ['사, 사람 살려!', '여기 누구 없어요?!'], out: ['으아아, 살려 주세요!'], soft: ['진짜 안 때리실 거죠…?'], ok: ['휴… 심장 떨어지는 줄 알았어요.', '좋은 분이었네요. 다행이다…'], back: '아, 아까 그분! 오늘은 안 무섭게 해 주세요…' },
	chatty: { fuse: 1, cool: 2, end: 'leave', gest: 'wave', long: true,
		hi: ['어머, 안녕하세요! 안 그래도 심심했는데!', '안녕하세요! 여기 자주 와요? 나는 매일 와요.', '아이고, 반가워라. 말 걸어 주는 사람이 다 있네!'], day: ['오늘요? 얘기하자면 긴데, 아침에 버스가요…', '좋죠! 방금 옆집 사람 얘기도 다 들었거든요.'], go: ['시장 갔다가, 은행 갔다가, 또 시장이요.', '딱히 없어요. 가다가 아는 사람 만나면 거기가 목적지예요.'], bye: ['어머, 시간 봐. 다음에 이어서 얘기해요!', '아쉽네. 다음엔 커피 들고 봐요!'],
		m0: ['어머머, 지금 뭐라고 했어요?', '방금 그 말, 동네에 다 얘기할 거예요?'], m1: ['세상에, 말하는 것 좀 봐. 누가 그렇게 가르쳤어요?', '내가 이 동네 십 년인데 이런 사람은 처음이야.'], m2: ['여러분! 여기 이 사람 좀 보세요!', '다들 나와서 이것 좀 들어 봐요!'], out: ['두고 봐요. 내일이면 온 동네가 다 알 거예요!'], soft: ['그건 그거고, 아까 그 말은 진짜 서운했어요.', '잠깐, 나 할 말 아직 반도 안 했어요.'], ok: ['그래요, 내가 또 뒤끝은 없어요.', '사과도 할 줄 알고, 됐네요. 비밀로 해 줄게요.'], back: '어머, 아까 그 사람! 화해했으니까 또 얘기해요.' },
	polite: { fuse: .7, cool: 1, end: 'leave', gest: 'bow',
		hi: ['안녕하십니까. 좋은 하루 되십시오.', '예, 안녕하세요. 날이 참 좋지요.', '반갑습니다. 요즘 먼저 인사하는 분이 드문데요.'], day: ['평안합니다. 물어봐 주셔서 고맙습니다.', '덕분에 무탈합니다.'], go: ['약수터에 다녀오는 길입니다.', '조카 선물을 사러 갑니다.'], bye: ['그럼 살펴 가십시오.', '좋은 말씀 나눴습니다. 이만.'],
		m0: ['실례지만, 저를 아십니까?', '말씀이 좀 지나치십니다.'], m1: ['처음 보는 사이에 그러시면 안 되지요.', '점잖게 말씀하시지요.'], m2: ['예의를 아주 잊으셨군요!', '더는 듣고 있을 수가 없습니다!'], out: ['이런 분과는 할 말이 없습니다.'], soft: ['진심이신지 한번 더 여쭙겠습니다.'], ok: ['사과를 받겠습니다. 젊은 날엔 그럴 수 있지요.', '잘못을 아시는 분이군요. 괜찮습니다.'], back: '아까 그분이시군요. 다시 뵈니 좋습니다.' },
	cool: { fuse: 1, cool: 2, end: 'bluff', voice: true, gest: 'thumb',
		hi: ['훗, 나를 아는군.', '어, 그래. 안녕. 사진은 안 돼.', '인사는 받아 주지.'], day: ['매일이 전설이지.', '바람이 나를 따라다니더군.'], go: ['바람이 부는 곳으로.', '비밀이야. …편의점 가.'], bye: ['그럼 이만. 뒤는 돌아보지 않는다.', '또 보자고.'],
		m0: ['훗, 지금 나한테 한 말인가?', '겁이 없는 친구군.'], m1: ['내 주먹이 울고 있어.', '왕년에 내가 누군지 알아?'], m2: ['마지막 경고다!', '이 손이 풀리면 아무도 못 막아!'], out: ['간다! 필살…!'], soft: ['흥, 내 분노는 쉽게 식지 않아.', '조금 더 정중하게 말해 보지?'], ok: ['훗, 운 좋은 줄 알아. 용서하지.', '좋아. 오늘 싸움은 무승부다.'], back: '아까 그 도전자군. 인사는 받아 주지.' },
};
const NAMES = Object.keys(KINDS);
// what the player says
const ME = {
	hi: ['안녕하세요!', '안녕하세요, 처음 뵙네요.', '저기요, 안녕하세요.'], morning: '좋은 아침이에요!', night: '늦은 시간이네요. 안녕하세요!', again: '또 만났네요!', day: '오늘 어때요?', go: '어디 가는 길이에요?', news: '요즘 이 동네 어때요?', bye: ['그럼 가 볼게요.', '네, 다음에 또 봐요!'],
	jab: [['길 좀 비켜요.', '뭘 봐요?', '거기 서 있으니까 답답하네.', '왜 그렇게 느릿느릿 걸어요?'], ['왜요, 할 말 있어요?', '표정이 왜 그래요? 불만 있어요?', '못 들었어요? 비키라고요.'], ['그래서 어쩔 건데요?', '말만 하지 말고 해 봐요.', '하나도 안 무서운데요?']],
	calm: [['미안해요. 제가 말이 심했어요.', '진정해요. 싸우려던 거 아니에요.', '제 잘못이에요. 화 푸세요.'], ['정말이에요. 진심으로 미안해요.', '잠깐만요, 우리 숨 한번 쉬고 얘기해요.', '맞아요, 제가 잘못했어요.'], ['그쪽 말이 다 맞아요. 다신 안 그럴게요.', '커피라도 한잔 사고 싶네요. 미안해요.']],
	finger: '아까 손가락 욕은 미안했어요.', car: '많이 놀라셨죠? 제가 운전을 잘못했어요.', ease: '괜찮아요. 해치지 않아요.',
};
// answers to "how are things here": true of the game, whoever says them
const NEWS = ['신호등 기둥에 카메라 달린 거 봤어요? 다 찍힌대요.', '편의점에서 젖병처럼 생긴 돈 총을 판대요.', '누가 길에서 돈을 뿌렸다는데, 나만 없었어요.', '요즘은 은행 문이 활짝 열려 있어서 그냥 걸어 들어가면 돼요.', '지하철 타 봤어요? 역마다 정말 내릴 수 있어요.', '밤에 레이드 보스가 나타난다는 소문이 있어요.', '농장에 가면 씨도 뿌리고 수확도 할 수 있대요.', '옷만 갈아입어도 경찰이 못 알아본다던데요. 그냥 소문이에요.', '길에서 못된 짓 하면 금방 신고 들어가요. 다들 보고 있거든요.', '방망이 든 사람보다 무서운 게 운전 험한 사람이에요.'];
const SKY = { rain: ['비 오는데 우산은 챙겼어요?', '비 냄새 좋네요. 신발은 다 젖었지만요.'], snow: ['눈 와요! 미끄러우니까 조심해요.', '이런 날은 붕어빵이죠.'], late: ['이 시간까지 안 자고 뭐 해요?', '밤공기가 차네요. 얼른 들어가요.'] };
const GUN = ['그, 그 총부터 좀 넣고 얘기해요…', '손에 든 거 보고 인사를 어떻게 해요!', '네, 네! 안녕하세요! 쏘지만 마세요!'], STAR = ['어…? 경찰이 찾는 사람 아니에요?', '저는 아무것도 못 봤어요. 진짜로요.'];
const FIGHT = { yell: ['피하지 마!', '이거나 받아라!', '거기 서!'], give: ['아야야… 졌어요, 졌어!', '그만! 내가 잘못했어요!'], far: ['도망가냐? 겁쟁이!', '다음에 만나면 가만 안 둬!'], tired: ['헉, 헉… 오늘은 봐준다.'], won: ['그러게 왜 시비를 걸어.'], bluff: ['…는 다음에 보여 주지! 안녕!'] };

// c: { S, game, player(), ai(), pressed, first(), armed(): a gun in the hand, aiming(), rOff(): R is busy with something else, can(): on foot and free, peace(): no quarrels here, show(key, q): a line over a head (names.js),
//      hurt(d, from), thud(v), swing(), rain(): 0 to 1, snow(): bool, hour(), known(): the police look for this very face, male(n) }
export function createTalk(c) {
	const { game, pressed } = c; let swing = 0, T = null, cand = null, candT = 0, mine = null, theirs = null;
	const A = () => c.ai(), time = () => game.time, me = () => c.player();
	const kind = m => KINDS[m.kind ||= any(NAMES)];
	const near2 = n => { const p = me().pos; return Math.hypot(n.pos.x - p.x, n.pos.z - p.z); };
	const off = o => { const p = me(); return Math.abs(A().wrapA(Math.atan2(o.x - p.pos.x, o.z - p.pos.z) - (c.first() ? p.camYaw : p.yaw))); };
	const long = t => .9 + t.length * .075;

	// ---------------------------------------------------------------- who could be spoken to
	const human = n => A().calm(n) && !n.cop && !A().isGang(n) && !n.thief && !n.safe && !n.onStage && !n.snow;
	const idle = n => { const a = A().mind(n).act; return a === 'walk' || a === 'chat' || a === 'watch' || a === 'shelter'; };
	function look(dt) {
		if (cand && (!human(cand) || !idle(cand) || near2(cand) > KEEP || off(cand.pos) > 1.25)) { cand = null; candT = 0; }
		const p = me(); let b = null, bs = 1e9; A().near(p.pos.x, p.pos.z, REACH, n => { if (!human(n) || !idle(n) || Math.abs(n.pos.y - p.pos.y) > 1.2) return; const a = off(n.pos); if (a > .7) return; const s = near2(n) + a * 2.2 - (n === cand ? .8 : 0); if (s < bs) { bs = s; b = n; } });
		if (b && b !== cand && A().sees(b.pos.x, b.pos.y + 1.4, b.pos.z, p.pos.x, p.pos.y + 1.4, p.pos.z)) { if (!cand) candT = 0; cand = b; }
		if (cand) candT += dt;
	}

	// ---------------------------------------------------------------- words over the heads
	function mumble(who, text, mad) { if (who !== me() && c.male(who)) text = text.replace(/어머머?/g, '아이고').replace(/^아이고, 아이고/, '아이고'); const q = { who, text, mad, from: time(), until: time() + long(text) + .5 }; if (who === me()) { mine = q; who.talkEnd = time() + Math.min(2, .3 + text.length * .07); } else { theirs = q; q.talk = time() + .3 + text.length * .085; if (who.model) who.model.userData.talkT = performance.now() / 1000 + .3 + text.length * .085; } return q; }
	function curse(n, text) { const w = A().say(n, 'swear', true); return mumble(n, typeof w === 'string' && w ? w : text, true); }
	function draw() {
		const p = me();
		if (mine && (time() > mine.until || p.dead)) mine = null; if (theirs && (time() > theirs.until || theirs.who.dead || !theirs.who.model.visible)) theirs = null;
		const two = mine && theirs && !c.first(); // side by side, each over its own head
		if (mine) { const y = p.camYaw, f = c.first(); c.show('talk0', { text: mine.text, color: '#fff', cls: 'say me' + (two ? ' r' : ''), ax: two ? -86 : -50, x: p.pos.x + (f ? Math.sin(y) * 1.5 : 0), y: p.pos.y + (f ? 1.02 : 2.12), z: p.pos.z + (f ? Math.cos(y) * 1.5 : 0), range: 30 }); }
		if (theirs) { const n = theirs.who; c.show('talk1', { text: theirs.text, color: theirs.mad ? '#c4261b' : '#14161a', cls: 'say' + (two ? ' l' : ''), ax: two ? -14 : -50, x: n.pos.x, y: n.pos.y + 2.02 * (n.tall || 1), z: n.pos.z, range: 26 }); }
	}

	// ---------------------------------------------------------------- the conversation
	function open(n) {
		const m = A().mind(n), K = kind(m), s = m.sore && time() < m.sore.until ? m.sore : null; m.sore = null; cand = null;
		T = { n, m, K, mad: s ? s.lvl : 0, why: s?.why, calm: 0, phase: 'talk', next: [], turn: 0, quiet: 0, said: 0, hp: n.hp, t: 0 }; hold(); return T;
	}
	const hold = () => A().grab(T.n, act, 90);
	function end(gone) { if (!T) return; const { n, m } = T; T = null; n.talk = n.lean = n.guard = n.mad = n.glad = 0; if (m.act === 'grab' && m.rush === act) { m.rush = null; A().relax(n); m.act = 'walk'; m.actT = 0; } if (gone) gone(n, m); }
	const later = (sec, f) => T.next.push({ t: T.t + sec, f });
	const away = sec => (n, m) => { const p = me().pos; m.tx = p.x; m.tz = p.z; n.flee = Math.max(n.flee, sec); m.ran = false; };
	const stroll = (n, m) => { const p = me().pos, s = Math.sign(n.horiz ? n.pos.x - p.x : n.pos.z - p.z); if (s) n.dir = s; m.hurry = time() + 4; };
	function crowd(film) { let k = 0; const { n } = T; A().near(n.pos.x, n.pos.z, 12, o => { if (o === n || k > 4 || !human(o) || !idle(o) || rand() < .35) return; const q = A().mind(o); if (q.act === 'watch') return; k++; q.tx = n.pos.x; q.tz = n.pos.z; q.film = film && rand() < .6; A().setAct(o, 'watch', 6 + rand() * 6); }); }
	// my line now, the answer a moment later; no hint until it has been said
	function exchange(line, f) { const g = T; g.quiet = 0; mumble(me(), line); const wait = .55 + line.length * .035; g.turn = g.t + wait + 1.1; later(wait, () => { const q = f(); if (T === g && q) g.turn = g.t + Math.min(1.7, .5 + q.text.length * .045); }); }

	function greet() {
		const n = T.n, m = T.m, K = T.K, k = m.met || 0, h = c.hour(); if (c.armed() || c.known()) { T.phase = 'talk'; const L = c.armed() ? GUN : STAR; exchange(c.armed() ? ME.ease : pick(ME.hi), () => { const q = mumble(n, pick(L)); if (K.end === 'flee' || rand() < .4) later(1.3, () => end(away(6))); return q; }); m.met = k + 1; return; }
		m.met = k + 1; const p = me(); if (!k) p.gest = { id: 'wave', at: time() };
		if (!k || m.bad) { const again = m.bad; m.bad = 0; exchange(again ? ME.again : h >= 5 && h < 10 && rand() < .6 ? ME.morning : (h >= 22 || h < 4) && rand() < .6 ? ME.night : pick(ME.hi), () => { n.glad = K.end === 'fight' || K === KINDS.timid ? .3 : 1; if (K.gest) n.gest = { id: K.gest, at: time() + .1 }; const fest = !again && running().find(t => Math.abs(today().n - t.day) < 2)?.f; return mumble(n, again ? K.back : fest?.hi && rand() < .3 ? `안녕하세요! ${fest.hi}` : pick(K.hi)); }); return; }
		const last = K.long ? 5 : K === KINDS.busy ? 2 : 4; if (k >= last) { m.met = 1; m.bad = 0; exchange(pick(ME.bye), () => { const q = mumble(n, pick(K.bye)); n.gest = K.gest ? { id: K.gest === 'thumb' ? 'wave' : K.gest, at: time() + .1 } : n.gest; later(1.6, () => end(stroll)); return q; }); return; }
		const topic = ['day', 'go', 'news', 'news'][k - 1] || 'news'; exchange(ME[topic], () => { n.glad = .7; const sky = c.snow() ? SKY.snow : c.rain() > .15 ? SKY.rain : h >= 23 || h < 5 ? SKY.late : null; let L = topic === 'news' ? sky && rand() < .5 ? sky : NEWS.filter(t => t !== m.told) : K[topic]; const t = pick(L); if (topic === 'news') m.told = t; return mumble(n, t); });
	}
	function jab() {
		const { n, m, K } = T; T.calm = 0; m.bad = 1; m.met ||= 1; const lvl = Math.min(2, Math.floor(T.mad)); T.mad += K.fuse * (.85 + rand() * .3);
		exchange(pick(ME.jab[lvl]), () => {
			n.glad = 0; n.mad = clamp(T.mad / 2, .3, 1); if (T.mad >= 3) return finish();
			const L = T.mad < 1 ? K.m0 : T.mad < 2 ? K.m1 : K.m2; if (T.mad >= 2) crowd(false); return T.mad >= 2 && K.voice && rand() < .6 ? curse(n, pick(L)) : mumble(n, pick(L), T.mad >= 1);
		});
	}
	function finish() {
		const { n, K } = T, how = K.end === 'fight' && n.armed && !n.armHurt && !c.peace() ? 'gun' : K.end, q = K.voice && how !== 'bluff' ? curse(n, pick(K.out)) : mumble(n, pick(K.out), how !== 'laugh'); T.turn = 1e9; crowd(how === 'fight');
		if (how === 'gun') later(.9, () => end(o => { o.hostile = 12; })); // one of the few who carry one (main.js civFight)
		else if (how === 'fight') later(.7, () => { T.phase = 'fight'; T.at = .5; T.ai = 'rest'; T.turn = 0; T.since = T.t; });
		else if (how === 'bluff') { T.phase = 'guard'; later(1.8, () => { mumble(n, pick(FIGHT.bluff)); later(.7, () => end(away(5))); }); }
		else if (how === 'flee') later(.35, () => { A().say(n, 'scream', true); end(away(9)); });
		else if (how === 'laugh') { n.glad = 1; n.mad = 0; later(1.5, () => end(stroll)); } else later(1.5, () => end(stroll));
		return q;
	}
	function soothe() {
		const { n, m, K } = T, was = T.phase === 'fight', need = K.cool + (was ? 1 : 0) + (n.hp < T.hp - 5 ? 1 : 0); T.calm++; const line = T.why && T.calm === 1 ? ME[T.why] : pick(ME.calm[Math.min(2, T.calm - 1)]);
		exchange(line, () => {
			if (T.calm < need) { T.mad = Math.max(1, T.mad - .5); n.mad = .6; return mumble(n, pick(K.soft), true); }
			T.mad = T.calm = 0; T.why = null; T.phase = 'talk'; T.hp = n.hp; n.mad = n.guard = n.lean = 0; n.glad = .8; m.met = Math.max(1, m.met || 0); m.bad = 0; if (K.gest) n.gest = { id: K.gest, at: time() + .2 }; later(3.5, () => { if (T && !T.mad && T.quiet > 1.5) end(stroll); }); return mumble(n, pick(K.ok));
		});
	}

	// what he does meanwhile: called from ai.js act() for as long as it says true
	function act(n, m, dt, A) {
		if (!T || T.n !== n) return false; const p = me(), d = near2(n), mad = T.mad >= 1; n.punch = Math.max(0, (n.punch || 0) - dt * 2.6); n.punchL = Math.max(0, (n.punchL || 0) - dt * 2.6);
		n.talk = theirs?.who === n && time() < theirs.talk ? 1 : 0; m.actT = 90;
		if (T.phase === 'fight') return brawl(n, dt, A, d);
		if (T.phase === 'guard') { n.guard = 1; n.lean = Math.sin(T.t * 9) * .06; A.face(n, p.pos.x, p.pos.z, dt); return true; }
		if (mad && T.mad >= 2 && d > 1.15 && d < 12 && T.t > (T.stepT || 0)) A.step(n, p.pos.x, p.pos.z, d > 3 ? 2.2 : 1.5, dt); // right up to your face
		else { n.k = 0; A.face(n, p.pos.x, p.pos.z, dt); if (d < .9) A.step(n, n.pos.x * 2 - p.pos.x, n.pos.z * 2 - p.pos.z, .8, dt, Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z)); }
		n.lean = mad ? .05 + (n.talk ? Math.sin(T.t * 7) * .05 : 0) : 0; return true;
	}
	function brawl(n, dt, A, d) {
		const p = me(); T.at -= dt; n.guard = T.ai === 'wind' ? .1 : .7; n.run = 0;
		if (p.dead) { mumble(n, pick(FIGHT.won), true); end(stroll); return false; }
		if (d > 20) { mumble(n, pick(FIGHT.far), true); end(stroll); return false; }
		if (T.t - T.since > 45) { mumble(n, pick(FIGHT.tired)); end(stroll); return false; }
		if (T.ai === 'rest') { if (d > 1.25) { A.go(n, p.pos.x, p.pos.z, d > 4 ? 3.9 : 2.6, dt); n.run = d > 4 ? 1 : 0; } else { n.k = 0; A.face(n, p.pos.x, p.pos.z, dt); } n.lean = .06; if (T.at <= 0 && d < 1.5 && !(p.fall > 0)) { T.ai = 'wind'; T.at = .42; if (rand() < .3) mumble(n, pick(FIGHT.yell), true); } } // half a second of warning: a step back is enough
		else if (T.ai === 'wind') { n.lean = -.2; A.face(n, p.pos.x, p.pos.z, dt); if (T.at <= 0) { T.ai = 'hit'; T.at = .12; T.left = !T.left; if (T.left) n.punchL = 1; else n.punch = 1; c.swing(); } }
		else if (T.ai === 'hit') { n.lean = .22; A.face(n, p.pos.x, p.pos.z, dt); if (T.at <= 0) { if (d < 1.45 && !c.peace()) { c.hurt(5 + rand() * 4, n.pos); c.thud(.5); } T.ai = 'rest'; T.at = .75 + rand() * .6; } }
		return true;
	}

	// ---------------------------------------------------------------- the hints. null: nothing to say here, '': he is speaking
	const HI = '<kbd>F</kbd> 인사하기', TALK = '<kbd>F</kbd> 말 걸기', CALM = '<kbd>F</kbd> 진정시키기', QUARREL = ' · <kbd>R</kbd> 시비 걸기';
	const hintFor = (mad, met) => (mad ? CALM : met ? TALK : HI) + (c.rOff() || c.peace() ? '' : QUARREL);
	function keys(run) { const f = pressed.has('f'), r = !f && pressed.has('r') && !c.rOff() && !c.peace(); if (!f && !r) return; pressed.delete(f ? 'f' : 'r'); run(f); }
	function prompt() {
		if (!T) return null; if (near2(T.n) > (T.phase === 'fight' ? 5 : LOST) || c.aiming()) return null; if (T.t < T.turn) return ''; keys(f => f ? T.mad >= 1 ? soothe() : greet() : T.phase === 'fight' ? 0 : jab()); if (!T || T.t < T.turn) return ''; return T.phase === 'fight' ? CALM : hintFor(T.mad >= 1, T.m.met);
	}
	// car: the one next to the player. Whoever looks at the car means the car
	function offer(car) {
		if (T || !cand || candT < .18 || c.aiming() || car && off(car.pos) < .95) return null; const m = A().mind(cand), sore = m.sore && time() < m.sore.until; let out = hintFor(sore, m.met);
		keys(f => { open(cand); if (f) { if (sore) soothe(); else greet(); } else jab(); out = ''; }); return out;
	}

	// something else made him angry: 'finger' or 'car'. He stops and stares, and can be calmed down
	function provoked(n, lvl, why) { if (n.cop || n.mob || T?.n === n || !A().calm(n, true)) return; const m = A().mind(n); m.sore = { lvl, why, until: time() + 25 }; const p = me(), q = p.car ? p.car.pos : p.pos; if (m.act === 'walk' && !m.dodge) { m.tx = q.x; m.tz = q.z; m.film = false; A().setAct(n, 'watch', 5 + rand() * 3); } }

	function update(dt) { // once a frame, after the people have moved
		const p = me(); if (p.talkEnd) { if (time() < p.talkEnd) p.talk = 1; else { p.talk = 0; p.talkEnd = 0; } }
		if (!c.can()) { cand = null; if (T) end(); draw(); return; }
		if (T) {
			T.t += dt; if (T.t > T.turn) T.quiet += dt; const { n, m } = T, d = near2(n);
			if (n.dead || n.down) end(); else if (m !== n.mind || n.cop || n.held || n.waitHelp) end();
			else if (T.phase === 'fight' && !(n.fall > 0) && m.act !== 'grab' && m.act !== 'hands' && m.act !== 'cower') { // was struck down: up again, or enough
				if (n.hp >= 45) { n.flee = 0; m.ran = false; n.curse = 0; T.ai = 'rest'; T.at = .5; hold(); } else { mumble(n, pick(FIGHT.give), true); end(away(9)); }
			} else if (m.act !== 'grab' && !(n.fall > 0)) end(); // frightened, on the phone, running: whatever it is, it comes first
			else if (T.phase === 'talk' && T.mad < 1 && (d > LOST || T.quiet > 7)) end(stroll); else if (T.phase === 'talk' && T.mad >= 1 && (d > 12 || T.quiet > 12)) { mumble(n, pick(T.K.voice ? FIGHT.far : T.K.out), true); end(stroll); }
			else { for (let i = 0; T && i < T.next.length; i++) if (T.t >= T.next[i].t) { const f = T.next.splice(i--, 1)[0].f, g = T; f(); if (T !== g) break; } }
			if (T && T.phase !== 'fight' && p.k < .15 && d > .4 && !c.first()) p.yaw += A().wrapA(Math.atan2(T.n.pos.x - p.pos.x, T.n.pos.z - p.pos.z) - p.yaw) * Math.min(1, dt * 6);
		} else if (p.run > .5 || c.aiming()) cand = null; else look(dt);
		draw();
	}
	// the camera comes round a little, so that both are in the picture
	const turn = dt => { swing += ((T && me().k < .2 ? T.phase === 'fight' ? .4 : .62 : 0) - swing) * (1 - Math.exp(-3.5 * dt)); return Math.abs(swing) < .002 ? swing = 0 : swing; };
	return { update, turn, prompt, offer, provoked, get lines() { return [mine?.text, theirs?.text]; }, fair: n => !!T && T.n === n && T.phase === 'fight', stop: () => end(), get on() { return T; }, get cand() { return cand; }, KINDS };
}
