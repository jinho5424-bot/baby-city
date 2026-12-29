// Every phrase of the voice pack n.bin: { key: how it is said }. The key is the text as it stands in the subtitle; numbers are
// written out so that they are read right. Whole sentences come straight from the source, the changing ones are put together
// here from their parts. The game finds the longest keys that make up a line.
// Run from source/: node tools/sound/lines.mjs > lines.json, then lines.py (see there). Prints what it could not cover on stderr.
import fs from 'fs';
const SINO = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], NAT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], TEN = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
const sino = n => !n ? '영' : [1000, 100, 10, 1].map((u, i) => { const d = Math.floor(n / u) % 10; return d ? (d > 1 || u === 1 ? SINO[d] : '') + ['천', '백', '십', ''][i] : ''; }).join('');
const nat = n => n === 20 ? '스무' : TEN[Math.floor(n / 10)] + NAT[n % 10];
const say = t => t.replace(/R이에요/g, '알이에요').replace(/천 퍼센트/g, '천 퍼센트').replace(/(\d+)(미터|단계|퍼센트|국면)/g, (_, n, u) => sino(+n) + ' ' + u).replace(/9번/g, '구번').replace(/(\d+)(개|대|명|번|발)/g, (_, n, u) => nat(+n) + ' ' + u).replace(/마하 (\d+)/g, (_, n) => '마하 ' + sino(+n)).replace(/체력 (\d+)/g, (_, n) => '체력 ' + sino(+n));
const out = {}, add = (...L) => { for (const t of L.flat()) out[t] = say(t); }, range = (a, b, s = 1) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s);

// ---- the lines without anything changing in them
const left = [];
for (const f of fs.readdirSync('src').filter(f => f.endsWith('.js') && f !== 'bronte.js')) {
	const s = fs.readFileSync('src/' + f, 'utf8');
	for (const m of s.matchAll(/(aide\.say|\btell)\('([^']+)'/g)) {
		if (m[1] === 'tell' && !m[2].startsWith('raid')) continue;
		let d = 0, q = null, a = 0;
		for (let i = m.index + m[1].length; i < s.length; i++) {
			const ch = s[i];
			if (q) { if (ch === q) { const t = s.slice(a, i); q = null; if (/[가-힣].*[.!?]$/.test(t)) t.includes('${') ? left.push(t) : add(t); } }
			else if (ch === "'" || ch === '`') { q = ch; a = i + 1; } else if (ch === '(') d++; else if (ch === ')' && !--d) break;
		}
	}
}
// ---- the changing ones
const SIDE = ['앞', '오른쪽 앞', '오른쪽', '오른쪽 뒤', '뒤', '왼쪽 뒤', '왼쪽', '왼쪽 앞'], josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? a : b);
const pull = (f, k) => fs.readFileSync(`src/${f}.js`, 'utf8').match(new RegExp(`\\b${k}: *'([^']+)'`))[1];
const BOSS = ['bosskit', 'boss2', 'boss3', 'boss4', 'boss5'].map(f => ({ name: pull(f, 'name'), node: pull(f, 'node'), hint: pull(f, 'hint') }));
const NAMES = ['경찰', '두목', '구급대원', '조직원', '적', '시민', '경찰차', '차량', '경찰 헬기', '항공기', '플레이어', '전차', '공격 헬기', '전투기', '서슬', ...BOSS.flatMap(b => [`${b.name} 장갑`, `${b.name}의 심장`, b.node])];
add(SIDE.flatMap(s => [`${s},`, `${s}.`, `${s}에 무장한 사람이 있어요.`]), SIDE.filter(s => s.includes('뒤')).map(s => `${s}에서 쏴요!`));
add([...new Set(NAMES)].flatMap(n => [`${n},`, `${n}.`, `${n} 조준했어요.`]), '표적.', '지웁니다.', '다음 표적,', '조심하세요.', '근처에 플레이어가 있어요.');
add([...range(5, 100, 5), ...range(110, 400, 10)].map(n => `${n}미터.`), range(5, 40, 5).map(n => `${n}미터에 적이에요.`), range(5, 70, 5).map(n => `${n}미터에 플레이어가 있어요.`), range(5, 100, 5).map(n => `체력 ${n}.`));
add(range(1, 6).flatMap(n => [`경찰이 쫓아와요. 수배 ${n}단계예요.`, `수배 ${n}단계. 경찰을 조심하세요.`, `수배 ${n}단계예요. 크게 몰려와요.`]));
add(range(2, 10).flatMap(n => [`궁극기 ${n}번 쓸 수 있어요.`, `궁극기 ${n}발 장전.`]), range(1, 5).flatMap(n => [`드론 ${n}대, 대열에 붙였어요.`, `드론 ${n}대가 모든 기술을 도와요.`]));
add(range(5, 40).map(n => `적이 ${n}명이에요.`), '적이 아주 많아요.', '넓게 쓸어요.', range(1, 5).flatMap(n => [`마하 ${n}.`, `마하 ${n}예요.`]), range(2, 3).map(n => `${n}국면이에요. 공격이 거세져요.`));
add(['뇌전 붕괴, 준비됐어요.', '뇌전 붕괴, 갑니다!', '뇌전 붕괴! 눈 감지 마세요.', '황뢰 종말. 준비됐어요.', '황뢰 종말. 전부 쓸어버립니다.', '황뢰 종말. 하늘을 엽니다.']);
for (const b of BOSS) add(`큰 게 와요. ${josa(b.name, '이에요', '예요')}.`, `장갑이 너무 두꺼워요. 빛나는 ${josa(b.node, '을', '를')} 노리세요.`, `${b.hint}. 다 부수면 심장이 열려요.`);
console.error('put together above, check by hand:\n' + [...new Set(left)].join('\n')); console.error(Object.keys(out).length, 'phrases');
console.log(JSON.stringify(out, null, 1));
