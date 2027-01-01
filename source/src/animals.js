// Animals living in the city, the parks and the wild, and hunting. How they look and walk is in beasts.js; here is where they live and what they do.
// Only what is near the player exists: every place has its own mix (HOME), groups come up out of sight and go when left behind.
// They hear and see the player: running, a car or a shot carries far, slow steps do not. Animals of the city (tame) come closer and let one come closer.
// All of them can be shot; what has a price (per) goes in the bag. A clean hit (head or behind the shoulder) keeps the hide good: three stars. S.hunt = { bag: [{ id, kg, q, w }], dex: { id: { n, best, q } } }.
// Everything is local to one player's game, like the people in the streets.
import * as THREE from 'three';
import * as BE from './beasts.js';
import { createBugs, CHAPTERS, SMALLKINDS, whereOf } from './bugs.js';
import { did } from './daily.js';

const V3 = THREE.Vector3, { sin, cos, hypot, atan2, abs, min, max, PI, random: rnd } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a)), pick = L => L[rnd() * L.length | 0];

// body: file in assets/beasts · v: walking, running (m/s) · hear: metres at which quiet walking is noticed · kg, per: weight and $ a kilo · hp · tame: lives among people
// mad: what it does when cornered or hurt: ram (boar), claw (bear), bite (wolves) · n: how many together · night: only after dark, day: only by day
export const KINDS = {
	deer: { name: '꽃사슴', body: 'deer', v: [1.2, 14], hear: 26, kg: [48, 105], per: 70, hp: 62, n: [2, 4], where: '큰 산, 숲, 대평원', cry: 'bark' },
	white: { name: '하얀 사슴', body: 'deer', coat: 1, v: [1.2, 15], hear: 32, kg: [70, 110], per: 900, hp: 70, n: [1, 1], where: '깊은 숲에서 아주 가끔', rare: true, cry: 'bark' },
	waterdeer: { name: '고라니', body: 'waterdeer', v: [1, 13], hear: 22, kg: [9, 16], per: 190, hp: 40, n: [1, 2], where: '산기슭, 들판, 강가', cry: 'scream' },
	boar: { name: '멧돼지', body: 'boar', v: [1, 10], hear: 18, kg: [60, 190], per: 60, hp: 150, n: [1, 2], young: .45, mad: 'ram', where: '산과 숲', cry: 'grunt' },
	hare: { name: '멧토끼', body: 'hare', v: [.9, 13], hear: 13, kg: [1.8, 3.6], per: 420, hp: 10, n: [1, 2], hop: true, where: '들판, 숲, 공원', cry: '' },
	fox: { name: '여우', body: 'fox', v: [1.1, 12], hear: 24, kg: [5, 10], per: 380, hp: 30, n: [1, 1], where: '숲, 들판, 스노우응애 둘레', cry: 'yap' },
	wolf: { name: '늑대', body: 'wolf', v: [1.4, 12.5], hear: 30, kg: [28, 55], per: 170, hp: 72, n: [3, 4], mad: 'bite', where: '깊은 숲, 로키 응애산맥', cry: 'howl' },
	coyote: { name: '코요테', body: 'wolf', coat: 1, scale: .72, v: [1.2, 12], hear: 28, kg: [9, 18], per: 210, hp: 38, n: [1, 2], where: '응애 사막, 대협곡', cry: 'howl' },
	bear: { name: '불곰', body: 'bear', alone: true, v: [1.1, 10.5], hear: 20, kg: [150, 380], per: 75, hp: 340, n: [1, 1], mad: 'claw', where: '큰바위산, 로키 응애산맥', cry: 'roar' },
	goat: { name: '산양', body: 'goat', v: [.9, 9.5], hear: 24, kg: [25, 42], per: 150, hp: 60, n: [2, 3], horns: true, where: '바위산 높은 곳', cry: 'bleat' },
	pheasant: { name: '꿩', bird: 'pheasant', kg: [.8, 1.6], per: 900, where: '들판, 산기슭' },
	pigeon: { name: '비둘기', bird: 'pigeon', kg: [.3, .5], per: 160, where: '거리와 공원' },
	magpie: { name: '까치', bird: 'magpie', kg: [.2, .3], per: 300, where: '거리, 공원, 산' },
	sparrow: { name: '참새', bird: 'sparrow', kg: [.1, .1], per: 400, where: '거리와 들판' },
	gull: { name: '괭이갈매기', bird: 'gull', kg: [.5, .8], per: 160, where: '바닷가' },
	hawk: { name: '말똥가리', bird: 'hawk', kg: [.7, 1.2], per: 500, where: '산과 들의 하늘' },
	duck: { name: '청둥오리', bird: 'duck', kg: [.8, 1.4], per: 800, where: '호수와 강' },
	roe: { name: '노루', body: 'roe', scale: 1.28, v: [1.1, 14], hear: 24, kg: [18, 30], per: 130, hp: 46, n: [1, 3], horns: true, where: '산과 숲', cry: 'bark' },
	elk: { name: '엘크', body: 'elk', scale: 1.5, v: [1.3, 14], hear: 27, kg: [180, 380], per: 42, hp: 150, n: [2, 4], where: '대평원, 로키 응애산맥', cry: 'bugle' },
	moose: { name: '무스', body: 'moose', scale: 1.55, v: [1.2, 12], hear: 18, kg: [300, 560], per: 36, hp: 320, n: [1, 1], mad: 'ram', where: '로키 응애산맥', cry: 'grunt' },
	bison: { name: '들소', body: 'bison', scale: 1.75, v: [1, 12], hear: 14, kg: [420, 900], per: 26, hp: 420, n: [3, 5], horns: true, mad: 'ram', where: '대평원', cry: 'grunt' },
	pronghorn: { name: '가지뿔영양', body: 'pronghorn', scale: 1.05, v: [1.3, 19], hear: 34, kg: [36, 62], per: 140, hp: 50, n: [3, 5], horns: true, where: '대평원, 사막', cry: 'bark' },
	bighorn: { name: '큰뿔양', body: 'bighorn', scale: 1.35, v: [1, 11], hear: 24, kg: [60, 130], per: 110, hp: 90, n: [2, 4], where: '로키 응애산맥, 대협곡', cry: 'bleat' },
	tiger: { name: '호랑이', body: 'tiger', big: 'cat', scale: 4.2, v: [1.3, 13], hear: 22, kg: [130, 260], per: 420, hp: 260, n: [1, 1], mad: 'claw', alone: true, rare: true, where: '깊은 숲에서 아주 가끔', cry: 'roar' },
	leopard: { name: '표범', body: 'leopard', big: 'cat', scale: 3, v: [1.2, 14], hear: 24, kg: [35, 75], per: 620, hp: 120, n: [1, 1], mad: 'claw', alone: true, night: true, where: '밤의 바위산과 숲', cry: 'roar' },
	puma: { name: '퓨마', body: 'puma', big: 'cat', scale: 3, v: [1.2, 14], hear: 25, kg: [40, 85], per: 380, hp: 120, n: [1, 1], mad: 'claw', alone: true, where: '로키 응애산맥, 대협곡', cry: 'scream' },
	lynx: { name: '스라소니', body: 'lynx', big: 'cat', scale: 2.05, v: [1, 12], hear: 26, kg: [14, 28], per: 480, hp: 60, n: [1, 1], where: '로키 응애산맥, 깊은 숲', cry: 'yap' },
	moonbear: { name: '반달가슴곰', body: 'moonbear', scale: .84, v: [1, 10], hear: 20, kg: [70, 160], per: 130, hp: 220, n: [1, 1], mad: 'claw', alone: true, where: '깊은 숲, 응애산', cry: 'roar' },
	raccoon: { name: '라쿤', body: 'raccoon', like: 'tanuki', v: [.7, 6], hear: 8, kg: [4, 10], per: 110, hp: 28, n: [1, 3], night: true, where: '밤의 들판과 대평원', cry: '' },
	skunk: { name: '스컹크', body: 'skunk', like: 'tanuki', v: [.5, 4], hear: 4, kg: [2, 5], per: 160, hp: 20, n: [1, 1], stink: true, where: '대평원, 사막', cry: '' },
	otter: { name: '수달', body: 'otter', like: 'tanuki', scale: 1.05, v: [.8, 6.5], hear: 13, kg: [6, 13], per: 300, hp: 32, n: [1, 3], where: '강가와 바닷가', cry: 'yap' },
	marten: { name: '담비', body: 'marten', like: 'fox', scale: .78, v: [1, 9], hear: 17, kg: [1.2, 3], per: 900, hp: 22, n: [1, 2], where: '응애산, 깊은 숲', cry: '' },
	badger: { name: '오소리', body: 'badger', like: 'tanuki', scale: 1.05, v: [.7, 6], hear: 10, kg: [8, 15], per: 130, hp: 44, n: [1, 1], night: true, where: '밤의 산과 들', cry: 'grunt' },
	chipmunk: { name: '다람쥐', body: 'chipmunk', like: 'squirrel', scale: .78, v: [.8, 5], hear: 5, kg: [.1, .1], per: 1800, hp: 6, n: [1, 2], hop: true, tame: true, day: true, where: '산과 공원의 나무', cry: '' },
	prairiedog: { name: '프레리도그', body: 'prairiedog', like: 'hole', scale: 1.5, v: [.7, 5], hear: 13, kg: [.7, 1.4], per: 300, hp: 10, n: [3, 6], day: true, where: '대평원', cry: 'yap' },
	kitfox: { name: '사막여우', body: 'kitfox', like: 'fox', scale: .72, v: [1, 11], hear: 20, kg: [1.5, 3], per: 620, hp: 20, n: [1, 2], night: true, where: '밤의 사막', cry: 'yap' },
	crow: { name: '까마귀', bird: 'crow', kg: [0.4, 0.7], per: 260, where: '거리, 산, 들판' },
	swallow: { name: '제비', bird: 'swallow', kg: [0.1, 0.1], per: 700, where: '거리와 들판의 하늘' },
	falcon: { name: '매', bird: 'falcon', kg: [0.6, 1.1], per: 900, where: '바닷가와 바위산의 하늘' },
	eagle: { name: '흰꼬리수리', bird: 'eagle', kg: [3.5, 6.5], per: 420, where: '강가와 바위산의 하늘' },
	condor: { name: '콘도르', bird: 'condor', kg: [8, 13], per: 300, where: '대협곡과 사막의 하늘' },
	owl: { name: '수리부엉이', bird: 'owl', kg: [1.6, 3.2], per: 520, where: '밤의 숲과 산' },
	heron: { name: '왜가리', bird: 'heron', kg: [1, 2], per: 300, where: '물가와 들판' },
	egret: { name: '중대백로', bird: 'egret', kg: [0.8, 1.4], per: 340, where: '물가와 들판' },
	crane: { name: '두루미', bird: 'crane', kg: [6, 10], per: 260, where: '들판' },
	flamingo: { name: '홍학', bird: 'flamingo', kg: [2, 3.5], per: 360, where: '바닷가' },
	swan: { name: '큰고니', bird: 'swan', kg: [7, 12], per: 190, where: '호수와 강' },
	goose: { name: '큰기러기', bird: 'goose', kg: [2.5, 4], per: 220, where: '들판과 물가' },
	mandarin: { name: '원앙', bird: 'mandarin', kg: [0.4, 0.7], per: 1200, where: '호수와 강' },
	cormorant: { name: '가마우지', bird: 'cormorant', kg: [1.8, 3.2], per: 180, where: '강과 바닷가' },
	pelican: { name: '펠리컨', bird: 'pelican', kg: [5, 9], per: 160, where: '바닷가' },
	hoopoe: { name: '후투티', bird: 'hoopoe', kg: [0.1, 0.1], per: 1500, where: '공원과 들판' },
	tit: { name: '박새', bird: 'tit', kg: [0.1, 0.1], per: 500, where: '공원과 숲' },
	bulbul: { name: '직박구리', bird: 'bulbul', kg: [0.1, 0.1], per: 450, where: '거리와 공원' },
	oriole: { name: '꾀꼬리', bird: 'oriole', kg: [0.1, 0.1], per: 1400, where: '숲과 공원' },
	jay: { name: '어치', bird: 'jay', kg: [0.1, 0.2], per: 700, where: '산과 숲' },
	turkey: { name: '칠면조', bird: 'turkey', kg: [4, 10], per: 90, where: '대평원, 숲' },
	quail: { name: '메추라기', bird: 'quail', kg: [0.1, 0.2], per: 600, where: '들판과 대평원' },
	macaw: { name: '금강앵무', bird: 'macaw', kg: [0.8, 1.3], per: 1100, where: '바닷가' },
	roadrunner: { name: '길달리기새', bird: 'roadrunner', kg: [0.3, 0.5], per: 900, where: '사막' },
	tanuki: { name: '너구리', body: 'tanuki', v: [.7, 5.5], hear: 8, kg: [3.5, 7.5], per: 90, hp: 26, n: [1, 2], tame: true, night: true, where: '밤의 공원', cry: '' },
	cat: { name: '길고양이', body: 'cat', v: [.7, 8.5], hear: 4.2, kg: [3, 6], hp: 20, n: [1, 1], coats: 4, tame: true, where: '골목과 공원', cry: 'meow' },
	squirrel: { name: '청설모', body: 'squirrel', v: [.9, 5], hear: 6, kg: [.2, .4], per: 500, hp: 8, n: [1, 2], hop: true, tame: true, day: true, where: '나무가 있는 곳', cry: '' },
};
for (const k in KINDS) KINDS[k].like ||= KINDS[k].body; // whose manners it has
const GAME = Object.keys(KINDS).filter(k => KINDS[k].per);
// how often each comes up in a place; `` _ is nobody
const HOME = {
	forest: { deer: 3, waterdeer: 3, boar: 4, hare: 2.5, fox: 1.5, squirrel: 3, wolf: 1.2, white: .08, roe: 2, tiger: .12, leopard: .5, lynx: .35, moonbear: .6, marten: .8, badger: 1.2, chipmunk: 2.5 }, mountain: { waterdeer: 4, boar: 3.5, deer: 2.5, hare: 2, squirrel: 3, white: .03, roe: 2.2, moonbear: .35, marten: .7, badger: 1, chipmunk: 2.5, tiger: .04 }, seoul: { boar: 3, waterdeer: 3.5, squirrel: 4, hare: 1, tanuki: 2, chipmunk: 2, badger: .7, marten: .25 },
	rock: { goat: 4, bear: 1.6, deer: 2, boar: 1.5, wolf: 1, leopard: .7, bighorn: 1, marten: .5 }, rocky: { bear: 1.8, wolf: 2, goat: 2.5, deer: 3.5, fox: 1, hare: 1, white: .08, elk: 2.2, moose: 1.2, bighorn: 2, puma: .8, lynx: .7, marten: .6 }, field: { waterdeer: 4, hare: 3.5, fox: 1, _: 3, raccoon: 1.6, badger: .8, otter: .5 }, plain: { deer: 4, hare: 3, fox: 1.6, waterdeer: 2, coyote: .5, _: 1.5, bison: 2.6, pronghorn: 2.6, elk: 1.2, prairiedog: 2.8, skunk: .8, raccoon: 1.4 }, desert: { coyote: 3, hare: 2, _: 3, kitfox: 2.2, pronghorn: 1, bighorn: .6, puma: .5, skunk: .7 },
	park: { squirrel: 4, cat: 1.6, tanuki: 3, hare: 1, _: 2, chipmunk: 2 }, street: { cat: 2, _: 5 }, beach: { cat: .6, _: 5, otter: .7 },
};
const SKY = { street: { pigeon: 4, sparrow: 3, magpie: 1.6, crow: 1, bulbul: 1.6, swallow: 1.4 }, park: { pigeon: 3, magpie: 3, sparrow: 3, bulbul: 2, tit: 2, hoopoe: .8, oriole: .5, crow: .8, egret: .4 }, seoul: { magpie: 3, pheasant: 1.5, hawk: .8, crow: 2, jay: 1.6, tit: 2, bulbul: 1.5, owl: 2 }, forest: { magpie: 1.5, pheasant: 2.5, hawk: 1, jay: 2, tit: 2, oriole: 1, turkey: .7, owl: 2, crow: 1 }, mountain: { magpie: 2, pheasant: 2.5, hawk: 1.2, jay: 2, tit: 1.6, crow: 1.6, owl: 2, eagle: .3 }, field: { pheasant: 4, sparrow: 3, magpie: 2, hawk: 1, heron: 1.4, egret: 1.6, crane: .9, goose: 1.6, quail: 1.8, hoopoe: .8, swallow: 1.6, crow: 1.2 }, plain: { pheasant: 3, sparrow: 2, hawk: 1.6, turkey: 2, quail: 2, eagle: .8, crane: .6, goose: 1 }, rock: { hawk: 3, falcon: 1.6, eagle: 1.2, crow: 1 }, rocky: { hawk: 3, eagle: 2, falcon: 1, crow: 1, owl: 1.5 }, desert: { hawk: 2.5, condor: 2, roadrunner: 3, quail: 1.4, owl: .8 }, beach: { gull: 5, pelican: 1.6, flamingo: 1.4, macaw: .8, falcon: .7, egret: .7 }, water: { duck: 5, gull: 1.5, swan: 1.6, mandarin: 1.8, goose: 1.2, cormorant: 1.8, heron: 1.6, egret: 1.2, eagle: .4 } };
const FLOCK = { pigeon: { n: [7, 13], shy: 4.2, v: 11, up: 13, hop: 0 }, sparrow: { n: [7, 14], shy: 5, v: 9, up: 6, hop: 1 }, magpie: { n: [2, 3], shy: 6, v: 8.5, up: 7, hop: .5 }, gull: { n: [5, 9], shy: 7, v: 9.5, up: 11, hop: 0, soar: .5 }, duck: { n: [3, 7], shy: 13, v: 14, up: 16, hop: 0, swim: true, two: 1 }, pheasant: { n: [1, 2], shy: 7, v: 14, up: 4.5, hop: 0, low: 1, two: 1 }, hawk: { n: [1, 1], shy: 0, v: 10, up: 48, soar: 1 } ,
	crow: { n: [2, 6], shy: 7, v: 9, up: 11, hop: .3, big: 1.18, beat: 27 }, swallow: { n: [4, 8], shy: 6, v: 12, up: 5, hop: 0, soar: .6, beat: 42, big: 1.15 }, falcon: { n: [1, 1], shy: 0, v: 13, up: 40, soar: 1, beat: 26 }, eagle: { n: [1, 2], shy: 0, v: 11, up: 55, soar: 1, beat: 11, big: 1.45 }, condor: { n: [1, 3], shy: 0, v: 11, up: 50, soar: 1, beat: 9, big: 1.7 },
	owl: { n: [1, 1], shy: 9, v: 9, up: 9, hop: 0, beat: 14, big: 1.1, night: 1 }, heron: { n: [1, 2], shy: 16, v: 9, up: 15, hop: 0, beat: 13, big: 1.45, wade: 1 }, egret: { n: [2, 5], shy: 14, v: 9, up: 14, hop: 0, beat: 15, big: 1.3, wade: 1 }, crane: { n: [2, 5], shy: 20, v: 11, up: 20, hop: 0, beat: 12, big: 1.5, wade: 1 }, flamingo: { n: [5, 9], shy: 15, v: 11, up: 14, hop: 0, beat: 18, big: 1.3, wade: 1 },
	swan: { n: [2, 5], shy: 12, v: 13, up: 16, hop: 0, swim: true, beat: 20, big: 1.9 }, goose: { n: [5, 9], shy: 14, v: 14, up: 22, hop: 0, swim: 'both', beat: 26, big: 1.4 }, mandarin: { n: [2, 5], shy: 11, v: 13, up: 9, hop: 0, swim: true, beat: 52, big: .85 }, cormorant: { n: [3, 7], shy: 12, v: 13, up: 6, hop: 0, swim: true, beat: 32, big: 1.3 }, pelican: { n: [3, 6], shy: 9, v: 11, up: 12, hop: 0, soar: .4, beat: 12, big: 1.6 },
	hoopoe: { n: [1, 2], shy: 6, v: 7.5, up: 5, hop: 0, beat: 24, big: 1.7 }, tit: { n: [3, 7], shy: 4.5, v: 8, up: 6, hop: 1, beat: 80, big: .95 }, bulbul: { n: [2, 5], shy: 5.5, v: 9, up: 9, hop: 1, beat: 45, big: 1.7 }, oriole: { n: [1, 2], shy: 8, v: 9, up: 10, hop: 1, beat: 42, big: 1.6 }, jay: { n: [1, 3], shy: 8, v: 8.5, up: 8, hop: 1, beat: 32, big: 2 },
	turkey: { n: [3, 6], shy: 11, v: 12, up: 4, hop: 0, beat: 40, big: 1.45, low: 1 }, quail: { n: [4, 8], shy: 4, v: 12, up: 2.6, hop: 0, beat: 72, big: 1.4, low: 1 }, macaw: { n: [2, 4], shy: 8, v: 11, up: 12, hop: 0, beat: 30 }, roadrunner: { n: [1, 2], shy: 9, v: 9, up: 1.6, hop: 0, beat: 34, big: .85, low: 1, run: 3.2 } };

// c: { scene, S, game, mobile, low(), furry(), camera, player(), ride(), cars, npcs, ground(x, z, y), solids(x, z, r), land(x, z), wall(o, d, max), night(), wet(), hurt, knock, blood, toast, tone, thud, audio(), fmt, save, busy(), quiet(), phonePage, phoneBtn, closePhone, setWaypoint, spots() }
export function createAnimals(c) {
	const { S, game, scene } = c, list = [], flocks = [], pools = new Map(), H = () => { const h = S.hunt ||= {}; h.bag ||= []; h.dex ||= {}; return h; }, BAG = 12;
	let tick = 0, lookT = 1, noise = null, take = null, tip = 0; const _o = new V3(), _a = new V3(), _b = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new V3(1, 1, 1);
	const cap = () => c.low() || c.mobile ? 8 : 14, FAR = () => c.mobile ? 150 : 200, me = () => { const v = c.ride(); return v ? v.pos : c.player().pos; };
	const speedOfMe = () => { const v = c.ride(); if (v) return v.vel ? hypot(v.vel.x, v.vel.y || 0) + 4 : 20; const p = c.player().vel; return hypot(p.x, p.z); };
	const roll = T => { let s = 0; for (const k in T) s += T[k]; let r = rnd() * s; for (const k in T) if ((r -= T[k]) <= 0) return k; return '_'; };
	const free = (x, z, r) => c.solids(x, z, r).every(s => x < s.x0 - r || x > s.x1 + r || z < s.z0 - r || z > s.z1 + r);
	const unseen = (x, z, d) => { if (d > (c.mobile ? 95 : 125)) return true; const f = c.camera.getWorldDirection(_a), p = c.camera.position; return (x - p.x) * f.x + (z - p.z) * f.z < d * .35; };

	const bugs = createBugs({ ...c, free, unseen, voice: (k, at, l) => voice(k, at, l) }); // the small ones

	// ---------------------------------------------------------------- coming and going
	function populate() {
		const p = me(), dark = c.night() > .5, groups = new Set(list.map(b => b.herd)).size; if (list.length < cap() && groups < (c.mobile ? 4 : 6)) for (let t = 0; t < 5; t++) {
			const a = rnd() * 6.283, d = 48 + rnd() * 78, x = p.x + sin(a) * d, z = p.z + cos(a) * d; if (!unseen(x, z, d)) continue; const w = c.land(x, z), T = HOME[w]; if (!T) continue; const k = roll(T); if (k === '_') break; const K = KINDS[k];
			if (K.tame && !c.quiet() || K.night && !dark || K.day && dark || !free(x, z, 1)) break; if (list.filter(b => b.kind === k).length >= (K.mad ? 4 : 5) || (k === 'cat' || K.alone) && list.some(b => b.kind === k)) break; if (!BE.kit(K.body)) break; herd(k, x, z); break;
		}
		if (flocks.length < (c.mobile ? 2 : 3)) for (let t = 0; t < 4; t++) { const a = rnd() * 6.283, d = 30 + rnd() * 65, x = p.x + sin(a) * d, z = p.z + cos(a) * d, w = c.land(x, z), T = SKY[w]; if (!T) continue; const k = roll(T); const F = FLOCK[k]; if (!F || dark !== !!F.night && !F.swim && k !== 'gull' || flocks.some(f => f.kind === k)) break; if (F.soar !== 1 && (!unseen(x, z, d) || w !== 'water' && !free(x, z, 1.5))) continue; if (['rain', 'storm', 'typhoon'].includes(S.weather) && !F.swim) break; if (!BE.birdKit(k)) break; flock(k, x, z); break; }
	}
	function herd(k, x, z, n) { // n: for tests
		const K = KINDS[k], q = { kind: k, x, z, calm: 1 }, m = n || K.n[0] + (rnd() * (K.n[1] - K.n[0] + 1) | 0), young = !n && K.young && rnd() < K.young ? 2 + (rnd() * 3 | 0) : 0, out = [];
		for (let i = 0; i < m + young; i++) {
			const baby = i >= m, a = rnd() * 6.283, r = i ? 2 + rnd() * 4 : 0, X = x + sin(a) * r, Z = z + cos(a) * r; if (i && !free(X, Z, .6)) continue; if (young && i && i < m) continue; // a sow with her young is alone
			const u = rnd() ** 1.5, kg = K.kg ? K.kg[0] + (K.kg[1] - K.kg[0]) * u : 4, size = (K.scale || 1) * (baby ? .36 : .9 + .22 * u), male = k === 'white' || i === 0 && !young && rnd() < .75, b = BE.makeBeast(K.body, { coat: K.coats ? rnd() * K.coats | 0 : K.coat || 0, scale: size, horns: K.horns || male, young: baby }); if (!b) return out;
			b.hop = K.hop; if (K.body === 'cat') { b.tailUp = 2.1; b.sitUp = .95; } if (K.like === 'squirrel') { b.sitUp = .6; b.tailUp = .4; } if (K.big === 'cat') b.tailUp = .9; if (k === 'boar') b.low = .12; if (k === 'bear') b.low = .1;
			Object.assign(b, { kind: k, K, herd: q, baby, male, kg: Math.round((baby ? kg * .06 : kg) * 10) / 10, pos: new V3(X, c.ground(X, Z, 1e3), Z), yaw: rnd() * 6.283, v: 0, want: 0, dir: 0, act: 'eat', t: rnd() * 5, hp: K.hp ? baby ? 14 : K.hp * (.8 + .4 * u) : 1, hits: 0, clean: 0, s: { down: 0, up: 0, yaw: 0, ears: 0, tail: 0, sit: 0, lie: 0, dead: 0 }, seenT: rnd() * .3, alarm: 0, gz: 0, gx: 0, air: 0, stuck: 0, leadX: (rnd() - .5) * 5, leadZ: (rnd() - .5) * 5 });
			b.pos.y = c.ground(X, Z, b.pos.y); scene.add(b.g); list.push(b); out.push(b); b.dir = b.yaw;
		}
		return out;
	}
	function gone(b) { const i = list.indexOf(b); if (i >= 0) list.splice(i, 1); b.drop(); if (take?.b === b) take = null; }

	// ---------------------------------------------------------------- noticing
	function danger(b) { // how near is too near, right now. 1: at the edge of noticing
		const p = me(), d = hypot(p.x - b.pos.x, p.z - b.pos.z), v = speedOfMe(), rid = !!c.ride(), K = b.K; if (abs(p.y - b.pos.y) > 25) return 0;
		let r = K.hear * (rid ? 1.35 : v > 4.5 ? 1.7 : v > 1.7 ? 1 : v > .3 ? .62 : .42); if (c.night() > .5) r *= .8; if (c.wet() > .3) r *= .8; if (c.sneak()) r *= .62; const front = abs(wrap(atan2(p.x - b.pos.x, p.z - b.pos.z) - b.yaw)); r *= front < 1.9 ? 1.1 : .72; if (b.s.down > .6) r *= .82; if (c.player().dead || game.hiding) r *= .3; return r / max(1, d);
	}
	function hear(p, r, kind) { bugs.scatter(p, r); noise = { x: p.x, z: p.z, r: r * (kind === 'horn' ? 1.2 : 3.4), t: game.time }; for (const b of list) if (b.act !== 'dead') { const d = hypot(b.pos.x - p.x, b.pos.z - p.z); if (d < noise.r) flee(b, p, d < noise.r * .5 ? 7 : 4); } for (const f of flocks) if (hypot(f.x - p.x, f.z - p.z) < noise.r) lift(f, p); }
	function flee(b, from, sec, alone) {
		if (b.act === 'dead' || b.act === 'mad') return; if (b.act !== 'flee' && rnd() < .5) cry(b); b.from = { x: from.x, z: from.z }; b.act = 'flee'; b.t = max(b.t2 || 0, sec) * (.8 + rnd() * .5); b.dir = atan2(b.pos.x - from.x, b.pos.z - from.z) + (rnd() - .5) * .9; b.climb = b.climb || null;
		if (!alone) for (const o of list) if (o !== b && o.herd === b.herd && o.act !== 'flee' && o.act !== 'mad') { flee(o, from, sec, true); o.dir = b.dir + (rnd() - .5) * .35; }
	}
	function mad(b, why) { // turns on the player
		if (b.act === 'dead' || b.act === 'mad' || b.baby || !b.K.mad || c.player().dead || c.quiet() === 'peace') return false; b.act = 'mad'; b.t = b.K.mad === 'claw' ? 16 : 13; b.turns = 2 + (rnd() * 2 | 0); b.hitT = 0; b.why = why; b.warn = why === 'hurt' ? 0 : 1.1; cry(b, 1.4); if (game.time - tip > 30) { tip = game.time; c.toast({ ram: `${b.kind === 'boar' ? '🐗' : '🐂'} ${b.K.name}가 달려들어요 · 옆으로 피하세요!`, claw: `${b.K.big ? '🐯' : '🐻'} ${b.K.name}${/[곰범]$/.test(b.K.name) ? '이' : '가'} 덤벼요 · 차로 달아나거나 맞서세요!`, bite: '🐺 늑대 떼가 다가와요!' }[b.K.mad]); }
		if (b.K.mad === 'bite') for (const o of list) if (o !== b && o.herd === b.herd && o.act !== 'mad') { o.hitT = rnd() * 1.5; mad(o, why); } return true;
	}

	// ---------------------------------------------------------------- one animal
	function think(b, dt) {
		const { K, s } = b, p = me(), dx = p.x - b.pos.x, dz = p.z - b.pos.z, d = hypot(dx, dz); b.t -= dt; b.want = 0; let down = 0, up = 0, yaw = 0, pit = 0, ears = 0, tail = 0, sit = 0, lie = 0, turn = 3.2, chew = 0;
		if ((b.seenT -= dt) <= 0) { b.seenT = .22 + rnd() * .08; const k = danger(b); b.alarm = clamp(b.alarm + (k > 1 ? .10 + (k - 1) * .30 : -.08), 0, 1.2);
			if (!['flee', 'mad', 'climb'].includes(b.act)) { if (K.mad && !b.baby && !c.ride() && !(b.rest > game.time) && k > 1 && (K.mad === 'ram' ? d < 8 && (list.some(o => o.baby && o.herd === b.herd) || rnd() < .15) : K.mad === 'claw' ? d < 13 : d < 26 && c.night() > .3)) mad(b, 'near'); else if (b.alarm > 1 || k > 2.4) { if (K.stink && d < 3.2 && !c.ride() && c.quiet() !== 'peace') spray(b); flee(b, p, 5 + rnd() * 3); if (K.like === 'squirrel') tree(b); } else if (b.alarm > .28 && b.act !== 'look') { b.act = 'look'; b.t = 2.5 + rnd() * 3; } }
			for (const k of c.cars) { const v = hypot(k.vel.x, k.vel.y); if (v > 5 && b.act !== 'mad') { const X = k.pos.x - b.pos.x, Z = k.pos.z - b.pos.z, q = hypot(X, Z); if (q < 9 + v * .55 && X * k.vel.x + Z * k.vel.y < 0) { flee(b, k.pos, 2.5); const side = Math.sign(k.vel.x * -Z - k.vel.y * -X) || 1; b.dir = atan2(k.vel.x, k.vel.y) + side * -1.35; } } } }
		switch (b.act) {
			case 'eat': down = K.like === 'cat' || K.big ? 0 : 1; chew = 1; if (K.like === 'cat') sit = 1; if (K.like === 'squirrel') { down = 0; sit = 1; s.paw = 1; } if (b.creep > 0) { b.creep -= dt; b.want = K.v[0] * .35; } else if (rnd() < dt * .3 && !sit) b.creep = 1.2; if (b.t <= 0) next(b); break;
			case 'look': up = 1; ears = 1; yaw = clamp(wrap(atan2(dx, dz) - b.yaw), -1.25, 1.25); pit = -.05; if (b.t <= 0) next(b); if (K.like === 'cat' && b.alarm < .6) sit = 1; tail = K.like === 'waterdeer' || K.like === 'deer' ? .5 : 0; break;
			case 'walk': b.want = K.v[0]; follow(b); if (K.like === 'cat') tail = .9; yaw = sin(game.time * .7 + b.ph) * .2; if (b.t <= 0) next(b); break;
			case 'rest': if (K.like === 'cat' || K.like === 'fox' || K.like === 'squirrel') sit = 1; else lie = 1; ears = .3; yaw = sin(game.time * .4 + b.leadX) * .5; if (b.t <= 0) next(b); break;
			case 'groom': sit = 1; s.paw = .5 + .5 * sin(game.time * 6); pit = .5; yaw = .3 * sin(game.time * 1.3); if (b.t <= 0) next(b); break;
			case 'climb': climb(b, dt); break;
			case 'flee': { const f = b.from, lame = b.hp < (K.hp || 1) * .5 ? .62 : 1; b.want = K.v[1] * lame * (b.baby ? .75 : 1) * (d > 70 ? .6 : 1); ears = -.7; tail = 1; turn = 4.5; const away = atan2(b.pos.x - f.x, b.pos.z - f.z); b.dir += clamp(wrap(away - b.dir), -1, 1) * dt * .8 + sin(game.time * 1.9 + b.leadX) * dt * .9; if ((K.like === 'hare') && rnd() < dt * 1.6) b.dir += (rnd() - .5) * 2.2; if (K.like === 'deer' && b.air <= 0 && b.v > 9 && rnd() < dt * 1.1) b.jump = 4.3; if (b.t <= 0) { b.alarm = .35; b.act = 'look'; b.t = 2 + rnd() * 3; } break; }
			case 'mad': attack(b, dt, d, dx, dz); ears = -1; turn = b.K.mad === 'ram' ? b.charge ? .9 : 4 : 5; s.open = b.K.mad === 'claw' ? .8 : .4; tail = .6; break;
		}
		if (b.act !== 'mad') s.open = max(0, (s.open || 0) - dt * 2); if (!['groom', 'eat'].includes(b.act) || K.body !== 'squirrel' && b.act === 'eat') s.paw = max(0, (s.paw || 0) - dt * 4);
		const g = 1 - Math.exp(-5 * dt), G = 1 - Math.exp(-2.6 * dt); s.down += (down - s.down) * G; s.up += (up - s.up) * g; s.yaw += (yaw - s.yaw) * g; s.pitch = (s.pitch || 0) + (pit - (s.pitch || 0)) * g; s.ears += (ears - s.ears) * g; s.tail += (tail - s.tail) * g; s.sit += (sit * (b.v < .2 ? 1 : 0) - s.sit) * G; s.lie += (lie * (b.v < .2 ? 1 : 0) - s.lie) * G; s.chew = chew * s.down; s.hit = max(0, (s.hit || 0) - dt * 3);
		if (b.act === 'climb') return; if (s.lie > .3 || s.sit > .3) b.want = 0;
		const dy = wrap(b.dir - b.yaw), tr = clamp(dy, -turn * dt, turn * dt); if (b.want > .05) b.yaw += tr; s.turn = clamp(dy, -1, 1) * (b.want > .05 ? 1 : 0); b.v += clamp(b.want * (abs(dy) > 1.2 ? .45 : 1) - b.v, -14 * dt, (b.want > 3 ? 11 : 3) * dt);
		if (b.v > .02) move(b, dt); else b.v = 0; fly(b, dt);
	}
	function next(b) { // what now, with nothing to fear
		const K = b.K, r = rnd(), k = K.like; s0(b); if (b.act === 'look' && b.alarm > .3) { b.dir = atan2(b.pos.x - me().x, b.pos.z - me().z) + (rnd() - .5); b.act = 'walk'; b.t = 3 + rnd() * 3; return; }
		if (k === 'cat') { b.act = r < .35 ? 'walk' : r < .6 ? 'groom' : r < .85 ? 'rest' : 'eat'; if (rnd() < .3 && hypot(me().x - b.pos.x, me().z - b.pos.z) < 14) cry(b, .6); } else if (r < (k === 'wolf' || k === 'fox' || k === 'tanuki' ? .72 : .38)) b.act = 'walk'; else if (r > .93 && b.v < .1 && k !== 'goat') b.act = 'rest'; else b.act = 'eat';
		if (k === 'squirrel' && rnd() < .3) tree(b); b.dir = b.yaw + (rnd() - .5) * 2.4; b.t = b.act === 'rest' ? 12 + rnd() * 20 : b.act === 'walk' ? 3 + rnd() * 6 : 5 + rnd() * 9; if (b.kind === 'wolf' && c.night() > .6 && rnd() < .08) cry(b);
	}
	function spray(b) { if (game.time - (b.sprayT || -99) < 20) return; b.sprayT = game.time; b.yaw = b.dir; c.toast('🦨 스컹크가 방귀를 뿌렸어요! 으웩'); c.hurt(6, false, b.pos); voice('honk', b.pos, .4); }
	const s0 = b => { b.jump = 0; };
	function follow(b) { const L = list.find(o => o.herd === b.herd && !o.baby && o.act !== 'dead'); if (!L || L === b) { const q = b.herd; if (hypot(b.pos.x - q.x, b.pos.z - q.z) > 45) b.dir = atan2(q.x - b.pos.x, q.z - b.pos.z); return; } const x = L.pos.x + b.leadX * (b.baby ? .35 : 1) - b.pos.x, z = L.pos.z + b.leadZ * (b.baby ? .35 : 1) - b.pos.z, d = hypot(x, z); if (d > (b.baby ? 1.6 : 5)) { b.dir = atan2(x, z); b.want = b.K.v[0] * (d > 9 ? 2.2 : 1.1); b.t = max(b.t, .6); } }
	function move(b, dt) {
		const r = max(.14, b.k.r * b.scale * 1.05), x0 = b.pos.x, z0 = b.pos.z, st = b.v * dt; let x = x0 + sin(b.yaw) * st, z = z0 + cos(b.yaw) * st; const f = b.k.toe.f[0][0] * b.scale; if (!b.K.tame && b.v > 1 && (b.probeT = (b.probeT || 0) - dt) <= 0) { b.probeT = .16; const L = 1.5 + b.v * .32, bad = a => { const X = x0 + sin(a) * L, Z = z0 + cos(a) * L; return !free(X, Z, r + .1) || !dry(X, Z) || c.ground(X, Z, b.pos.y) - b.pos.y > L * .95; }; if (bad(b.dir)) for (const a of [.5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) if (!bad(b.dir + a)) { b.dir += a; break; } }
		if (!dry(x, z)) { b.dir = b.yaw + (b.leadX > 0 ? 1.7 : -1.7); b.v *= .5; return; }
		for (const s of c.solids(x, z, r + .8)) { if (b.pos.y > s.h) continue; for (const off of f > .2 ? [0, f] : [0]) { const px = x + sin(b.yaw) * off, pz = z + cos(b.yaw) * off, cx = clamp(px, s.x0, s.x1), cz = clamp(pz, s.z0, s.z1), ex = px - cx, ez = pz - cz, q = hypot(ex, ez); if (q >= r) continue; if (q > 1e-4) { x += ex / q * (r - q); z += ez / q * (r - q); } else { const m = [px - s.x0, s.x1 - px, pz - s.z0, s.z1 - pz], i = m.indexOf(min(...m)); if (i === 0) x = s.x0 - r; else if (i === 1) x = s.x1 + r; else if (i === 2) z = s.z0 - r; else z = s.z1 + r; } } }
		const got = hypot(x - x0, z - z0); if (got < st * .4) { if ((b.stuck += dt) > .25) { b.stuck = 0; b.dir = b.yaw + (rnd() < .5 ? 1 : -1) * (.9 + rnd()); } } else b.stuck = 0; b.pos.x = x; b.pos.z = z;
	}
	const dry = (x, z) => c.dry(x, z);
	function fly(b, dt) { // the ground under it, and leaps
		if (b.jump > 0 && b.air <= 0) { b.vy = b.jump; b.jump = 0; b.air = .001; } if (b.air > 0) { b.vy -= 13 * dt; b.air = max(0, b.air + b.vy * dt); }
		const y = c.ground(b.pos.x, b.pos.z, b.pos.y); b.pos.y += abs(y - b.pos.y) > 1.5 ? y - b.pos.y : (y - b.pos.y) * (1 - Math.exp(-18 * dt));
		if (b.close || (tick + b.leadX * 10 | 0) % 6 === 0) { const l = max(.25, b.h * .6), S1 = sin(b.yaw) * l, C1 = cos(b.yaw) * l, g = (x, z) => { const v = c.ground(b.pos.x + x, b.pos.z + z, b.pos.y); return abs(v - y) > l * 1.6 ? y : v; }, gz = (g(S1, C1) - g(-S1, -C1)) / (2 * l), gx = (g(C1 * .5, -S1 * .5) - g(-C1 * .5, S1 * .5)) / l, k = b.gInit ? 1 - Math.exp(-9 * dt) : 1; b.gInit = true; b.gz += (clamp(gz, -1, 1) - b.gz) * k; b.gx += (clamp(gx, -1, 1) - b.gx) * k; }
	}
	function tree(b) { const L = c.solids(b.pos.x, b.pos.z, 16).filter(s => s.kind === 'trunk' && s.h > b.pos.y + 2.5); if (!L.length) return; const q = L.map(s => ({ s, d: hypot((s.x0 + s.x1) / 2 - b.pos.x, (s.z0 + s.z1) / 2 - b.pos.z) })).sort((x, y) => x.d - y.d)[0].s; b.act = 'climb'; b.climb = { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, r: .2, y: 0, top: 2.2 + rnd() * 2, up: true, a: 0, on: false }; b.t = 9 + rnd() * 12; }
	function climb(b, dt) { // runs to a trunk, up it in a spiral, waits, comes down head first
		const q = b.climb; if (!q) { b.act = 'eat'; return; } const dx = q.x - b.pos.x, dz = q.z - b.pos.z, d = hypot(dx, dz);
		if (!q.on) { b.dir = atan2(dx, dz); b.yaw += clamp(wrap(b.dir - b.yaw), -9 * dt, 9 * dt); b.v = min(b.K.v[1], b.v + 14 * dt); b.pos.x += sin(b.yaw) * b.v * dt; b.pos.z += cos(b.yaw) * b.v * dt; b.pos.y = c.ground(b.pos.x, b.pos.z, b.pos.y); if (d < q.r + .22) { q.on = true; q.a = atan2(b.pos.x - q.x, b.pos.z - q.z); q.g = c.ground(q.x, q.z, b.pos.y); } else if (b.t < -4) { b.climb = null; b.act = 'eat'; } return; }
		const going = q.up ? q.y < q.top : b.t <= 0; if (going) { b.v = 2.6; q.y += (q.up ? 1 : -1) * 2.4 * dt; q.a += (q.up ? .9 : -.7) * dt; } else { b.v = 0; if (q.up && q.y >= q.top) q.up = false; } if (!q.up && q.y <= .05) { b.climb = null; b.tilt = 0; b.act = 'eat'; b.t = 4; b.yaw = b.dir = q.a; b.pos.x = q.x + sin(q.a) * .5; b.pos.z = q.z + cos(q.a) * .5; return; }
		b.pos.set(q.x + sin(q.a) * q.r, q.g + q.y, q.z + cos(q.a) * q.r); b.yaw = q.a + PI; b.tilt = q.up || !going ? -PI / 2 : PI / 2;
	}
	function attack(b, dt, d, dx, dz) {
		const p = c.player(), K = b.K, to = atan2(dx, dz), v = c.ride(); b.hitT -= dt; if (b.warn > 0) { b.warn -= dt; b.dir = to; b.yaw += clamp(wrap(to - b.yaw), -4 * dt, 4 * dt); b.s.up = 1; return; }
		if (p.dead || b.t <= 0 || v && d > 12 || d > 60 || p.pos.y - b.pos.y > 2.2) { b.act = 'x'; b.rest = game.time + 30; flee(b, me(), 7, true); return; } if (p.fall > 0) b.hitT = max(b.hitT, .9); // whoever lies on the ground gets a moment
		if (K.mad === 'ram') { if (b.charge > 0) { b.charge -= dt; b.want = K.v[1]; if (d < 1.5 && b.hitT <= 0 && !v) { b.hitT = 1.5; hit(b, min(45, 16 + b.kg * .06), 2.2); } if (b.charge <= 0 && --b.turns <= 0) b.t = 0; } else { b.dir = to; b.want = d < 5 ? 1.5 : 5; if (abs(wrap(to - b.yaw)) < .16 && d > 2.5) b.charge = clamp(d / 8 + .7, .9, 2.4); else if (d < 2.5) b.want = 6, b.dir = to + 2.4; } }
		else { const R = K.mad === 'claw' ? 2.1 : 1.3; b.dir = K.mad === 'bite' && b.hitT > .5 ? to + (b.leadX > 0 ? 1.15 : -1.15) : to; b.want = d < R * .8 ? 0 : K.mad === 'bite' && b.hitT > .5 && d < 6 ? 5 : K.v[1] * .9; if (d < R && b.hitT <= 0 && !v) { b.hitT = K.mad === 'claw' ? 1.9 : 2.4 + rnd() * 1.6; b.s.hit = .9; hit(b, K.mad === 'claw' ? 27 : 9, K.mad === 'claw' ? 1.8 : 0); } }
	}
	function hit(b, dmg, knock) { c.hurt(dmg, false, b.pos); if (knock) c.knock(knock); c.thud(.5); game.shake = max(game.shake || 0, .3); cry(b, 1); }

	// ---------------------------------------------------------------- shooting
	const seg = (o, d, A, B, r, best) => { // a ray against a thick line: the distance along the ray, or best
		const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, wx = o.x - A.x, wy = o.y - A.y, wz = o.z - A.z, a = ux * ux + uy * uy + uz * uz, b = ux * d.x + uy * d.y + uz * d.z, e = ux * wx + uy * wy + uz * wz, f = d.x * wx + d.y * wy + d.z * wz, D = a - b * b; let s = D > 1e-7 ? clamp((e - b * f) / D, 0, 1) : 0; const t = b * s - f; if (t < 0) return best; const qx = o.x + d.x * t - A.x - ux * s, qy = o.y + d.y * t - A.y - uy * s, qz = o.z + d.z * t - A.z - uz * s, q2 = qx * qx + qy * qy + qz * qz; if (q2 > r * r) return best; const T = max(0, t - Math.sqrt(r * r - q2) * .8); return T < best ? T : best; };
	const P = [new V3(), new V3(), new V3(), new V3(), new V3()];
	function ray(o, d, best) { // what a bullet meets: { t, b, zone } or null
		let out = null; for (const b of list) {
			if (b.act === 'dead' && b.deadT > 3) continue; const x = b.pos.x - o.x, y = b.pos.y + b.h * .8 - o.y, z = b.pos.z - o.z, a = x * d.x + y * d.y + z * d.z, R = b.h * 1.5 + .4; if (a < -R || a > best + R || x * x + y * y + z * z - a * a > R * R) continue;
			const J = b.bones; [0, 1, 2, 3].forEach(i => P[i].setFromMatrixPosition(J[i].matrixWorld)); P[4].set(0, b.k.mouth[1] - b.k.bones[3][2], b.k.mouth[0] - b.k.bones[3][3]).applyMatrix4(J[3].matrixWorld); const r = b.k.r * b.scale, fat = c.mobile ? .05 : .02;
			const h = seg(o, d, P[3], P[4], r * .42 + fat, best); if (h < best) { best = h; out = { t: h, b, zone: 'head' }; } const n = seg(o, d, P[2], P[3], r * .45 + fat, best); if (n < best) { best = n; out = { t: n, b, zone: 'neck' }; }
			_a.lerpVectors(P[0], P[1], .62); const v = seg(o, d, _a, P[1], r * .92 + fat, best); if (v < best) { best = v; out = { t: v, b, zone: 'chest' }; } const w = seg(o, d, P[0], _a, r * .9 + fat, best); if (w < best) { best = w; out = { t: w, b, zone: 'belly' }; }
			for (const i of [9, 13, 17, 21]) { P[2].setFromMatrixPosition(J[i + 1].matrixWorld); P[3].setFromMatrixPosition(J[i + 3].matrixWorld); const l = seg(o, d, P[2], P[3], .035 * b.scale + r * .12 + fat, best); if (l < best) { best = l; out = { t: l, b, zone: 'leg' }; } }
		}
		for (const f of flocks) if (KINDS[f.kind]) for (const q of f.birds) if (!q.dead) { const x = q.p.x - o.x, y = q.p.y + (f.F.wade && q.open < .5 ? .42 : .16) * (f.F.big || 1) - o.y, z = q.p.z - o.z, a = x * d.x + y * d.y + z * d.z; if (a < 0 || a > best) continue; const R = (c.mobile ? .3 : .22) * max(1, (f.F.big || 1) * (KINDS[f.kind].kg[1] > .3 ? 1 : .6)); if (x * x + y * y + z * z - a * a < R * R) { best = a; out = { t: a, bird: q, flock: f, zone: 'chest' }; } }
		return bugs.ray(o, d, best) || out;
	}
	const FACT = { head: 5, neck: 2.2, chest: 2.4, belly: 1, leg: .45 };
	function shot(h, dir, dmg) { // a bullet of the player's
		if (h.bug) return bugs.shot(h.bug); if (h.bird) { drop(h.flock, h.bird, dir); return true; } const b = h.b; if (b.act === 'dead') return false; const at = game.time; if (at - (b.lastHit || -9) > .12) { b.hits++; if (h.zone === 'head' || h.zone === 'chest' || h.zone === 'neck') b.clean++; b.lastHit = at; } b.zone = h.zone; wound(b, dmg * FACT[h.zone], dir); return b.act === 'dead';
	}
	function wound(b, d, dir) {
		if (b.act === 'dead') return; b.hp -= d; b.s.hit = 1; const p = _o.copy(b.pos).setY(b.pos.y + b.h * .8); c.blood(p, 4); if (b.hp <= 0) { die(b, dir); return; } b.bleed = b.hp < b.K.hp * .45 ? 1 : 0; cry(b, 1.1); if (!(b.K.mad && b.hp > b.K.hp * .18 && rnd() < .85 && mad(b, 'hurt')) && b.act !== 'mad') { b.act = 'x'; flee(b, me(), 9); } else for (const o of list) if (o.herd === b.herd && o !== b && !o.K.mad) flee(o, me(), 7, true);
	}
	function die(b, dir) {
		if (b.climb?.on) { const q = b.climb; b.pos.x = q.x + sin(q.a) * .5; b.pos.z = q.z + cos(q.a) * .5; const g = c.ground(b.pos.x, b.pos.z, b.pos.y); b.air = max(0, b.pos.y - g); b.pos.y = g; } b.act = 'dead'; b.deadT = 0; b.climb = null; b.tilt = 0; b.s.side = dir && dir.x * cos(b.yaw) - dir.z * sin(b.yaw) > 0 ? -1 : 1; b.slide = min(b.v, 9); b.side = b.s.side; for (const o of list) if (o.herd === b.herd && o !== b && o.act !== 'mad') { o.act = 'x'; flee(o, me(), 8, true); }
	}
	function blast(p, r, power) { bugs.blast(p, r); for (const b of [...list]) { const d = hypot(b.pos.x - p.x, b.pos.y - p.y, b.pos.z - p.z); if (d < r) { b.torn = true; b.hits += 3; wound(b, power * (1 - d / r) * 1.5, b.pos.clone().sub(p).normalize()); } } }
	function runOver(k) { // a car: most of them are gone before it comes
		const v = hypot(k.vel.x, k.vel.y); if (v < 3.5) return; for (const b of list) { if (b.act === 'dead' || b.act === 'climb') continue; const x = b.pos.x - k.pos.x, z = b.pos.z - k.pos.z; if (abs(x) > 6 || abs(z) > 6 || abs(b.pos.y + b.air - k.pos.y) > 1.5) continue; const f = sin(k.a) * x + cos(k.a) * z, s = cos(k.a) * x - sin(k.a) * z; if (abs(f) > k.V.L / 2 + .3 || abs(s) > k.V.W / 2 + .25) continue;
			if (game.time - (b.carT || -9) < .8) continue; b.carT = game.time; b.torn = true; b.hits += 2; const m = b.kg / (b.kg + 1100); wound(b, v * 9, { x: k.vel.x / v, z: k.vel.y / v }); b.slide = v * .8; b.yaw = b.act === 'dead' ? b.yaw : atan2(k.vel.x, k.vel.y); b.push = { x: k.vel.x * .8, z: k.vel.y * .8 }; if (k === c.player().car && b.kg > 25) { c.crash(k, v * (.35 + m), b.pos.clone().setY(b.pos.y + .6)); k.vel.multiplyScalar(1 - m * 1.6); } else c.thud(.5); }
	}

	// ---------------------------------------------------------------- what is left of it
	function dead(b, dt) {
		b.deadT += dt; b.s.dead = clamp(b.s.dead + dt * 2.6, 0, 1); b.s.down = b.s.sit = b.s.lie = 0; b.air = max(0, b.air - 6 * dt); const q = b.push; if (q) { b.pos.x += q.x * dt; b.pos.z += q.z * dt; const k = Math.exp(-3.4 * dt); q.x *= k; q.z *= k; if (hypot(q.x, q.z) < .2) b.push = null; } else if (b.slide > .1) { b.pos.x += sin(b.yaw) * b.slide * dt; b.pos.z += cos(b.yaw) * b.slide * dt; b.slide *= Math.exp(-3.2 * dt); } b.v = 0; fly(b, dt); if (b.deadT > 150) gone(b);
	}
	const stars = b => b.torn ? 1 : b.hits <= 1 ? 3 : b.hits <= 2 && b.clean ? 3 : b.hits <= 5 ? 2 : 1, starText = q => '★'.repeat(q) + '☆'.repeat(3 - q), worth = o => Math.round(o.kg * KINDS[o.id].per * [0, .4, .7, 1][o.q] * (o.w ? 1.25 : 1) / 10) * 10;
	const body = o => o.b ? { id: o.b.kind, kg: o.b.kg, q: stars(o.b), w: o.b.male && ['deer', 'white', 'roe', 'elk', 'moose'].includes(o.b.kind) ? 1 : 0 } : { id: o.f.kind, kg: o.bird.kg, q: o.bird.torn ? 1 : 3 };
	function nearest() { const p = c.player().pos; let b = null, bd = 2.6; for (const o of list) if (o.act === 'dead' && !o.baby && o.K.per) { const d = max(0, hypot(o.pos.x - p.x, o.pos.z - p.z) - o.h * .4); if (d < bd && abs(o.pos.y - p.y) < 3) { bd = d; b = { b: o }; } } for (const f of flocks) for (const q of f.birds) if (q.dead && q.down) { const d = hypot(q.p.x - p.x, q.p.z - p.z); if (d < bd) { bd = d; b = { bird: q, f }; } } return b; }
	function prompt(pressed) { // at a downed animal
		if (take || c.ride()) return take ? '사냥감을 챙기는 중…' : ''; const o = nearest(); if (!o) return ''; const it = body(o), K = KINDS[it.id], full = H().bag.length >= BAG; if (full) return `사냥 가방이 가득 찼어요 (${BAG}마리) · 총포사에서 팔 수 있어요`;
		if (pressed.has('f')) { pressed.delete('f'); take = { ...o, it, t: 0 }; c.thud(.12); } return `<kbd>F</kbd> 챙기기 · ${K.name} ${it.kg}kg ${starText(it.q)}`;
	}
	function hold(dt) { // on one knee beside it; true while the hands are busy
		if (!take) return false; const p = c.player(), at = take.b ? take.b.pos : take.bird.p, want = atan2(at.x - p.pos.x, at.z - p.pos.z); if (p.dead || p.fall > 0 || p.swim) { take = null; return false; }
		p.vel.set(0, 0, 0); p.onGround = true; p.aim = p.k = p.run = 0; p.yaw += wrap(want - p.yaw) * min(1, dt * 9); p.model.userData.head.visible = S.view !== 'first'; for (const t in p.guns) p.guns[t].visible = false; const w = p.crouch; p.crouch = sin(clamp(take.t / 1.5, 0, 1) * PI) ** .5 * .9; p.pose(); p.crouch = w; return true;
	}
	function taking(dt) {
		if (!take) return; take.t += dt; const p = c.player(); if (p.dead || p.car) { take = null; return; } if (take.t < 1.5) return; const { it } = take, K = KINDS[it.id], h = H(), x = h.dex[it.id] ||= { n: 0, best: 0, q: 0 }, first = !x.n, best = it.kg > x.best; h.bag.push(it); x.n++; x.best = max(x.best, it.kg); x.q = max(x.q, it.q); did('hunt');
		c.toast(`${K.rare ? '✨ ' : '🎒 '}${K.name} ${it.kg}kg ${starText(it.q)} · ${c.fmt(worth(it))}${first ? ' · 새 도감!' : best ? ' · 최고 기록!' : ''}`); c.tone(880, .16, 'sine', .08); c.tone(1175, .22, 'sine', .07); if (take.b) gone(take.b); else take.f.birds.splice(take.f.birds.indexOf(take.bird), 1); take = null; c.save();
	}

	// ---------------------------------------------------------------- birds
	function flock(k, x, z, n) {
		const F = FLOCK[k], m = n || F.n[0] + (rnd() * (F.n[1] - F.n[0] + 1) | 0), f = { kind: k, F, x, z, up: !!F.soar && (F.soar === 1 || rnd() < .6), t: 8 + rnd() * 10, birds: [], calm: 0 }; f.wet = c.land(x, z) === 'water'; f.y = F.swim && f.wet ? c.water(x, z) : c.ground(x, z, 1e3);
		for (let i = 0; i < m; i++) { const a = rnd() * 6.283, r = F.soar === 1 ? 0 : Math.sqrt(rnd()) * (k === 'sparrow' ? 2 : F.swim ? 4 : 3.2), q = { p: new V3(x + sin(a) * r, 0, z + cos(a) * r), v: new V3(), yaw: rnd() * 6.283, open: 0, ph: rnd() * 6.28, act: 'eat', t: rnd() * 2, head: 0, walk: 0, r: rnd(), hen: F.two ? i % 2 : 0, kg: KINDS[k] ? Math.round((KINDS[k].kg[0] + rnd() * (KINDS[k].kg[1] - KINDS[k].kg[0])) * 10) / 10 : 0, size: (.92 + rnd() * .16) * (F.big || 1) }; q.p.y = f.up ? f.y + F.up * (.8 + rnd() * .4) : ground(f, q.p); if (f.up) q.open = 1, q.act = 'fly'; f.birds.push(q); } flocks.push(f); return f;
	}
	const afloat = f => f.F.swim && f.wet, ground = (f, p) => afloat(f) ? c.water(p.x, p.z) - .085 * (f.F.big || 1) : c.ground(p.x, p.z, p.y || 1e3);
	function lift(f, from) { if (f.up && f.t > 3) return; f.up = true; f.t = f.F.low ? 4.5 : f.F.soar === 1 ? 1e3 : 7 + rnd() * 7; const a = atan2(f.x - from.x, f.z - from.z) + (rnd() - .5) * 1.2, d = f.F.low ? 45 : 30 + rnd() * 25; for (let i = 0; i < 6; i++) { const b = a + (i % 2 ? 1 : -1) * i * .35, X = f.x + sin(b) * d, Z = f.z + cos(b) * d, w = c.land(X, Z); if (afloat(f) ? w === 'water' : (w !== 'water' || f.F.wade) && w && free(X, Z, 1.6)) { f.tx = X; f.tz = Z; break; } else f.tx = null; } if (f.tx == null) { f.tx = f.x + sin(a) * d * 3; f.tz = f.z + cos(a) * d * 3; f.leave = true; }
		const near = hypot(f.x - me().x, f.z - me().z); if (near < 30) wings(f.birds.length, near); for (const q of f.birds) if (!q.dead) { q.act = 'up'; q.t = rnd() * .35; } f.x0 = f.x; f.z0 = f.z; }
	function birdsStep(f, dt) {
		const F = f.F, p = me(), v = speedOfMe(), d = hypot(p.x - f.x, p.z - f.z); f.t -= dt; if (!f.up) { const shy = F.shy * (c.ride() ? 2.2 : v > 4 ? 1.7 : v > 1.5 ? 1 : .55); let near = 0; for (const q of f.birds) if (!q.dead && hypot(q.p.x - p.x, q.p.z - p.z) < shy && abs(q.p.y - p.y) < 6) near++; if (near) lift(f, p); else if ((tick + f.birds.length) % 7 === 0) for (const k of c.cars) if (hypot(k.vel.x, k.vel.y) > 3 && hypot(k.pos.x - f.x, k.pos.z - f.z) < 9) { lift(f, k.pos); break; } if (F.soar && f.t <= 0 && !f.up) lift(f, { x: f.x + 1, z: f.z }); }
		else if (f.t <= 0 && F.soar !== 1) { f.land = true; if (f.tx != null) { f.x = f.tx; f.z = f.tz; } }
		if (f.up && f.tx != null && !f.land) { f.x += (f.tx - f.x) * min(1, dt * .28); f.z += (f.tz - f.z) * min(1, dt * .28); } let still = 0;
		f.birds.forEach((q, i) => {
			if (q.dead) { if (!q.down) { q.v.y -= 11 * dt; q.p.addScaledVector(q.v, dt); q.yaw += dt * 6; const g = c.ground(q.p.x, q.p.z, q.p.y); if (q.p.y <= g + .05) { q.p.y = g + .05; q.down = true; c.thud(.12); } } q.open += ((q.down ? .35 : .8) - q.open) * min(1, dt * 5); q.t += dt; return; }
			if (f.up && !(f.land && q.act === 'eat')) {
				if (q.act === 'up' && (q.t -= dt) > 0) return; const a = game.time * (F.soar === 1 ? .22 : .55) * (q.r < .5 && F.soar !== 1 ? .92 : 1) + i * (F.soar ? 2.1 : .22) + q.r, R = F.soar === 1 ? 26 : F.soar ? 13 + q.r * 9 : F.low ? 0 : 6 + q.r * 3; let tx = f.x + sin(a) * R, tz = f.z + cos(a) * R, ty = max(f.y, c.ground(q.p.x, q.p.z, q.p.y)) + F.up * (.8 + q.r * .45); if (f.land) { const la = i * 2.4, lr = .6 + .5 * Math.sqrt(i) * (F.swim ? 1.5 : 1) * (F.big || 1); tx = f.x + sin(la) * lr; tz = f.z + cos(la) * lr; const g = ground(f, _o.set(tx, q.p.y, tz)), l = hypot(tx - q.p.x, tz - q.p.z); ty = g + min(F.up, l * .45); if (l < .7 && q.p.y - g < .4) { q.act = 'eat'; q.p.y = g; q.v.set(0, 0, 0); q.t = rnd(); return; } }
				q.act = 'fly'; const dx = tx - q.p.x, dy = ty - q.p.y, dz = tz - q.p.z, l = hypot(dx, dy, dz) || 1, sp = F.v * (f.land ? clamp(l / 6, .25, 1) : 1), k = min(1, dt * 2.4); q.v.x += (dx / l * sp - q.v.x) * k; q.v.y += (clamp(dy * .9, -5, 6.5) - q.v.y) * k * 1.4; q.v.z += (dz / l * sp - q.v.z) * k; q.p.addScaledVector(q.v, dt); const g = ground(f, q.p); if (q.p.y < g + .02) q.p.y = g + .02; const y1 = atan2(q.v.x, q.v.z), dw = wrap(y1 - q.yaw); q.yaw += clamp(dw, -4 * dt, 4 * dt); q.bank = (q.bank || 0) + (clamp(-dw * 1.4, -.8, .8) - (q.bank || 0)) * min(1, dt * 4); q.open = min(1, q.open + dt * 6); const climb = q.v.y > .6 || f.land; q.glide = (q.glide || 0) + ((F.soar && !climb ? (sin(game.time * .5 + q.r * 20) > (F.soar === 1 ? .96 : .3) ? 0 : 1) : f.F.low && !climb ? 1 : sin(game.time * 1.7 + q.r * 9) > .55 && !climb ? .9 : 0) - (q.glide || 0)) * min(1, dt * 5); q.ph += dt * (F.beat || { sparrow: 75, pigeon: 46, magpie: 30, duck: 50, gull: 17, pheasant: 58, hawk: 15 }[f.kind]) * (climb ? 1.12 : 1); return;
			}
			still++; q.open = max(0, q.open - dt * 5); q.bank = 0; q.t -= dt; if (q.t <= 0) { const r = rnd(); q.act2 = r < .55 ? 'peck' : r < .85 ? 'walk' : 'look'; q.t = q.act2 === 'peck' ? .8 + rnd() * 1.6 : .5 + rnd() * 1.8; q.to = q.yaw + (rnd() - .5) * 2.6; if (hypot(q.p.x - f.x, q.p.z - f.z) > 4.5) q.to = atan2(f.x - q.p.x, f.z - q.p.z); }
			let hd = 0; if (afloat(f)) { const g = .22; q.yaw += clamp(wrap((q.to ?? q.yaw) - q.yaw), -dt, dt); q.p.x += sin(q.yaw) * g * dt; q.p.z += cos(q.yaw) * g * dt; if (c.land(q.p.x, q.p.z) !== 'water') { q.p.x -= sin(q.yaw) * g * dt * 2; q.p.z -= cos(q.yaw) * g * dt * 2; q.to = q.yaw + 2.5; } q.p.y = ground(f, q.p) + sin(game.time * 1.6 + q.r * 9) * .012; hd = q.act2 === 'peck' ? .9 : 0; }
			else if (q.act2 === 'walk') { q.yaw += clamp(wrap(q.to - q.yaw), -6 * dt, 6 * dt); const s = F.run || (f.kind === 'sparrow' ? .5 : .38) * (F.big || 1) ** .5; const go = F.hop > .4 ? max(0, sin(game.time * 11 + q.r * 9)) : 1; q.p.x += sin(q.yaw) * s * go * dt; q.p.z += cos(q.yaw) * s * go * dt; q.p.y = ground(f, q.p) + (F.hop > .4 ? go * .03 : 0); q.walk = sin(game.time * 12 + q.r * 9) * .5; hd = sin(game.time * 12 + q.r * 9) * .12; } else { q.walk = 0; if (q.act2 === 'peck') hd = max(0, sin(game.time * 9 + q.r * 20)) * 1.5; else hd = -.15; } q.head += (hd - q.head) * min(1, dt * 16);
		});
		if (f.land && still >= f.birds.filter(q => !q.dead).length) { f.land = false; f.up = false; f.t = 14 + rnd() * 25; if (f.leave) f.t = 6; } draw(f);
	}
	function draw(f) {
		const K = KINDS[f.kind], two = f.F.two; for (const hen of two ? [0, 1] : [0]) {
			const id = f.kind + hen; let F = pools.get(id); if (!F) { F = BE.makeFlock(f.kind, hen, f.F.n[1] + 2); if (!F) return; pools.set(id, F); scene.add(F.mesh); } let n = 0; void K;
			for (const q of f.birds) { if (q.hen !== hen) continue; const up = q.open > .5 && !q.dead, pit = up ? clamp(-q.v.y * .06, -.6, .5) : 0; _e.set(pit, q.yaw, q.dead && q.down ? 2.6 : q.bank || 0); _q.setFromEuler(_e); _s.setScalar(q.size); _m.compose(_o.copy(q.p), _q, _s); if (q.dead && q.down) _m.elements[13] += .1; const soft = 1 - (q.glide || 0) * .93, amp = f.F.soar === 1 ? .5 : .95; F.set(n++, _m, q.open, q.dead ? -.5 : (sin(q.ph) * amp + .12) * soft + (q.glide || 0) * .13, up ? -.1 : q.head, afloat(f) && !up ? .75 : q.open > .3 ? min(1, q.open * 1.4) : 0, q.dead ? .4 : cos(q.ph) * .55 * soft + .12, q.walk); if (n >= f.F.n[1] + 2) break; }
			F.done(n);
		}
	}
	function drop(f, q, dir) { if (q.dead) return; q.dead = true; q.down = false; q.act = 'dead'; q.t = 0; q.v.set((dir?.x || 0) * 3 + q.v.x * .6, max(0, q.v.y) * .3 + 1, (dir?.z || 0) * 3 + q.v.z * .6); c.blood(q.p, 2); lift(f, me()); }
	function unflock(f) { flocks.splice(flocks.indexOf(f), 1); for (const h of [0, 1]) { const id = f.kind + h, P = pools.get(id); if (P) { P.drop(); pools.delete(id); } } }

	// ---------------------------------------------------------------- voices: made of tones, no recordings
	const VOICE = { bark: [[0, 640], [.05, 900], [.22, 420], 'sawtooth', .24, 900], scream: [[0, 520], [.10, 860], [.35, 780], [.55, 340], 'sawtooth', .6, 1300], grunt: [[0, 95], [.07, 135], [.2, 78], 'sawtooth', .24, 420], yap: [[0, 700], [.06, 1150], [.16, 600], 'triangle', .2, 1600], howl: [[0, 300], [.5, 560], [1.6, 540], [2.4, 330], 'triangle', 2.6, 900], roar: [[0, 120], [.25, 165], [.9, 70], 'sawtooth', 1.1, 520], bleat: [[0, 430], [.1, 520], [.5, 450], 'sawtooth', .55, 1100, 11], meow: [[0, 520], [.14, 860], [.45, 560], 'triangle', .55, 1700], coo: [[0, 330], [.2, 390], [.5, 300], 'sine', .55, 700, 16], caw: [[0, 950], [.05, 1250], [.12, 900], 'square', .14, 2300], gull: [[0, 1100], [.12, 1750], [.4, 1150], 'triangle', .45, 2600], quack: [[0, 520], [.05, 640], [.16, 470], 'sawtooth', .18, 1500], cheep: [[0, 3300], [.04, 4400], [.09, 3500], 'sine', .1, 6000], kewp: [[0, 1700], [.2, 2300], [.8, 1500], 'triangle', .85, 3200],
		cicada: [[0, 3900], [.5, 4500], [1.4, 4300], [2.4, 3700], 'sawtooth', 2.5, 6800, 46], cicada2: [[0, 5200], [1, 5600], [2.8, 5300], 'sawtooth', 2.9, 7600, 120], cricket: [[0, 4300], [.3, 4400], [.9, 4300], 'sine', .95, 7000, 27], buzz: [[0, 205], [.5, 235], [1.1, 190], 'sawtooth', 1.2, 900], frog: [[0, 560], [.1, 640], [.34, 520], 'sawtooth', .38, 1500, 62], bugle: [[0, 420], [.5, 1150], [1.5, 1250], [2, 500], 'triangle', 2.1, 2400], croak: [[0, 520], [.08, 560], [.3, 430], 'sawtooth', .34, 1700, 58], hoot: [[0, 330], [.18, 350], [.45, 300], 'sine', .5, 700], trumpet: [[0, 620], [.1, 820], [.6, 760], 'sawtooth', .7, 1900, 30], honk: [[0, 420], [.07, 620], [.22, 480], 'sawtooth', .25, 1600], chirp: [[0, 2100], [.08, 2900], [.2, 2300], [.34, 2800], 'sine', .38, 5000], gobble: [[0, 520], [.3, 700], [.9, 380], 'sawtooth', .95, 1500, 15], squawk: [[0, 900], [.1, 1300], [.5, 800], 'sawtooth', .55, 2800, 42], rattle: [[0, 2600], [.9, 2900], 'square', 1, 5200, 48] };
	const BIRDV = { pigeon: 'coo', magpie: 'caw', gull: 'gull', duck: 'quack', sparrow: 'cheep', hawk: 'kewp', pheasant: 'caw', crow: 'croak', swallow: 'cheep', falcon: 'kewp', eagle: 'kewp', condor: '', owl: 'hoot', heron: 'croak', egret: 'croak', crane: 'trumpet', flamingo: 'quack', swan: 'trumpet', goose: 'honk', mandarin: 'cheep', cormorant: 'croak', pelican: 'quack', hoopoe: 'coo', tit: 'cheep', bulbul: 'chirp', oriole: 'chirp', jay: 'caw', turkey: 'gobble', quail: 'chirp', macaw: 'squawk', roadrunner: 'coo' };
	function voice(k, at, loud = 1) {
		const A = c.audio(), W = VOICE[k]; if (!W || !A?.ctx || !A.master) return; const d = hypot(at.x - c.camera.position.x, at.z - c.camera.position.z), far = k === 'howl' || k === 'scream' ? 170 : 60, vol = .16 * loud * (S.volSfx === 0 ? 0 : 1) * clamp(1 - d / far, 0, 1) ** 1.6; if (vol < .004) return; const n = W.findIndex(q => typeof q === 'string'), x = A.ctx, t = x.currentTime + .01, dur = W[n + 1], o = x.createOscillator(), g = x.createGain(), f = x.createBiquadFilter(), k0 = .94 + rnd() * .14; o.type = W[n]; W.slice(0, n).forEach(([s, h], i) => i ? o.frequency.exponentialRampToValueAtTime(h * k0, t + s) : o.frequency.setValueAtTime(h * k0, t)); f.type = 'lowpass'; f.frequency.value = W[n + 2] * (1 - .5 * d / far); f.Q.value = 1.5; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + min(.06, dur * .2)); g.gain.setValueAtTime(vol, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
		if (W[n + 3]) { const l = x.createOscillator(), lg = x.createGain(); l.frequency.value = W[n + 3]; lg.gain.value = W[0][1] * .06; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur); } o.connect(f); f.connect(g); if (x.createStereoPanner) { const s = x.createStereoPanner(); _b.set(at.x, at.y || 0, at.z).sub(c.camera.position); const r = _a.set(1, 0, 0).applyQuaternion(c.camera.quaternion); s.pan.value = clamp(_b.dot(r) / max(3, d), -.8, .8); g.connect(s); s.connect(A.master); } else g.connect(A.master); o.start(t); o.stop(t + dur + .05);
	}
	function cry(b, loud = 1) { if (game.time - (b.cryT || -9) < 1.5) return; b.cryT = game.time; if (!b.baby) voice(b.K.cry, b.pos, loud); if (b.K.cry === 'howl') setTimeout(() => list.filter(o => o.herd === b.herd && o !== b).slice(0, 2).forEach((o, i) => setTimeout(() => voice('howl', o.pos, .7), i * 700)), 900); b.s.open = .7; }
	function wings(n, d) { const A = c.audio(); if (!A?.ctx || !A.noise) return; for (let i = 0; i < min(9, n + 2); i++) { const x = A.ctx, t = x.currentTime + i * .055 + rnd() * .03, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = A.noise; f.type = 'bandpass'; f.frequency.value = 900 + rnd() * 500; f.Q.value = .8; const v = .11 * clamp(1 - d / 32, 0, 1); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + .05); s.connect(f); f.connect(g); g.connect(A.master); s.start(t, rnd()); s.stop(t + .07); } }

	// ---------------------------------------------------------------- every frame
	function update(dt, off) {
		tick++; bugs.update(dt, off); if (off) { if (list.length || flocks.length) clear(); return; } const p = me(), cam = c.camera.position; BE.LIT.uShine.value = clamp(c.night() * 1.6 - .5, 0, 1); BE.LIT.uWet.value = clamp(c.wet(), 0, 1);
		if ((lookT -= dt) <= 0) { lookT = .8; populate(); BE.rest(new Set(list.map(b => b.K.body))); }
		const furry = c.furry(); let hairy = 0; list.sort((a, b) => a.d - b.d); for (const b of [...list]) {
			const d = b.d = hypot(b.pos.x - cam.x, b.pos.y - cam.y, b.pos.z - cam.z), dp = hypot(b.pos.x - p.x, b.pos.z - p.z); if (dp > FAR() || b.act !== 'dead' && dp > 110 && unseen(b.pos.x, b.pos.z, dp) && rnd() < dt * .08) { gone(b); continue; }
			b.close = d < 45; if (b.act === 'dead') dead(b, dt); else { think(b, dt); if (b.bleed && (b.bleedT = (b.bleedT || 0) - dt) <= 0 && b.v > 1) { b.bleedT = .5; c.blood(_o.copy(b.pos).setY(b.pos.y + b.h * .5), 1); b.hp -= 1.2; if (b.hp <= 0) die(b); } if (dp < 26 && rnd() < dt * .012) cry(b, .5); }
			const on = d < (c.mobile ? 170 : 230); b.g.visible = on; b.g.position.copy(b.pos); b.g.rotation.set(b.tilt || 0, b.yaw, 0, 'YXZ'); if (!on) continue; b.lod(d, furry && hairy < 3); if (furry && d < 12) hairy++; b.acc = (b.acc || 0) + dt; if (d < 40 || (tick + (b.leadX * 9 | 0)) % (d < 90 ? 2 : 3) === 0) { const s = b.s; s.dt = b.acc; b.acc = 0; s.v = b.v; s.gz = b.gz; s.gx = b.gx; s.air = b.air; BE.pose(b, s); }
		}
		for (const f of [...flocks]) { const d = hypot(f.x - p.x, f.z - p.z); if (d > FAR() * (f.F.soar === 1 ? 1.2 : .85) || f.leave && d > 90 || !f.birds.length) { unflock(f); continue; } birdsStep(f, dt); if (d < 50 && rnd() < dt * .16) { const q = pick(f.birds); if (!q.dead) voice(BIRDV[f.kind], q.p, .55); } }
		for (const k of c.cars) if (hypot(k.pos.x - p.x, k.pos.z - p.z) < 120) runOver(k); taking(dt);
	}
	function clear() { bugs.clear(); for (const b of [...list]) gone(b); for (const f of [...flocks]) unflock(f); }

	// ---------------------------------------------------------------- the bag, the book
	const value = () => H().bag.reduce((a, o) => a + worth(o), 0), found = () => GAME.filter(k => H().dex[k]).length;
	function sell() { const h = H(), n = h.bag.length, v = value(); if (!n) return 0; S.cash += v; h.bag = []; h.sold = (h.sold || 0) + v; c.toast(`🦌 사냥감 ${n}마리 판매 · +${c.fmt(v)}`); c.tone(1320, .2, 'sine', .1); c.save(); return v; }
	function shop(list, again) { const h = H(); if (!h.bag.length) return; const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:#8a5a34"></span><span class="d"><strong>🦌 사냥감 모두 팔기 (${h.bag.length}마리)</strong><small>${h.bag.slice(-4).map(o => `${KINDS[o.id].name} ${starText(o.q)}`).join(', ')}${h.bag.length > 4 ? ' …' : ''}</small></span><em>+${c.fmt(value())}</em>`; b.onclick = () => { sell(); again(); }; list.append(b); }
	function app() {
		const h = H(), sc = c.phonePage('🦌 사냥', '살살 걸어서 다가가 급소를 한 번에 맞히면 별 세 개예요. 잡은 자리에서 챙겨 총포사에 팔아요.');
		c.phoneBtn(sc, `사냥 가방 ${h.bag.length}/${BAG}`, h.bag.length ? h.bag.map(o => `${KINDS[o.id].name} ${o.kg}kg ${starText(o.q)}`).join(', ') : '비어 있어요', null, h.bag.length > 0, () => { const q = c.shopAt(); if (q) { c.closePhone(); c.setWaypoint(q.x, q.z); c.toast('🔫 지도에 총포사를 표시했어요'); } }).querySelector('em').textContent = h.bag.length ? c.fmt(value()) : '';
const D = h.dex, chap = [['beast', '🦌 짐승', GAME.filter(k => !KINDS[k].bird)], ['bird', '🐦 새', GAME.filter(k => KINDS[k].bird)], ...CHAPTERS.map(([g, n]) => [g, n, Object.keys(SMALLKINDS).filter(k => SMALLKINDS[k].g === g)])], all = chap.flatMap(q => q[2]);
		const t = document.createElement('h3'); t.textContent = `도감 ${all.filter(k => D[k]).length}/${all.length}`; sc.append(t); for (const [g, n, L] of chap) c.phoneBtn(sc, n, `${L.filter(k => D[k]).length}/${L.length}종을 만났어요`, null, true, () => g === 'bug' || g === 'small' ? smallBook(n, L) : book(n, L)).querySelector('em').textContent = '›';
	}
	function back(sc) { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = '<span class="d"><strong>‹ 사냥과 도감</strong></span>'; b.onclick = app; sc.append(b); }
	function book(title, L) { const D = H().dex, sc = c.phonePage(title, '누르면 사는 곳을 지도에 표시해요.'); back(sc); for (const k of L) { const K = KINDS[k], d = D[k]; c.phoneBtn(sc, d ? K.name : K.rare ? '???' : `${K.name} · 아직 못 잡음`, d ? `${d.n}마리 · 최고 ${d.best}kg · ${starText(d.q)}` : K.where, null, true, () => guide(k)).querySelector('em').textContent = d ? `${c.fmt(K.per)}/kg` : ''; } }
	function smallBook(title, L) { const D = H().dex, sc = c.phonePage(title, '천천히 걸어 다가가 F로 잡아요(휴대폰은 하얀 버튼). 처음 잡으면 세 배를 받아요.'); back(sc); for (const k of L) { const K = SMALLKINDS[k], d = D[k]; c.phoneBtn(sc, d ? K.name : `${K.name} · 아직 못 잡음`, d ? `${d.n}마리 · 최고 ${d.best}cm` : whereOf(K), null, true, () => { const q = c.spots(k, K.at); if (q) { c.closePhone(); c.setWaypoint(q.x, q.z); c.toast(`${K.name}: ${whereOf(K)} · 지도에 ${q.name}을(를) 표시했어요`); } }).querySelector('em').textContent = d ? c.fmt(K.per) : ''; } }
	function guide(k) { const q = c.spots(k); if (!q) return; c.closePhone(); c.setWaypoint(q.x, q.z); c.toast(`🦌 ${KINDS[k].name}: ${KINDS[k].where} · 지도에 ${q.name}을(를) 표시했어요`); }
	return { bugs, update, hold, ray, shot, hear, blast, prompt, shop, sell, app, clear, herd, flock, list, flocks, mad, flee, die, wound, lift, voice, get taking() { return !!take; }, get count() { return found(); }, worth, value };
}
