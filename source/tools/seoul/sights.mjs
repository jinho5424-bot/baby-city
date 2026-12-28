// The public places of Seoul by their real names, for the map, the search and the signs: node sights.mjs <map folder> <sights.bin>
// Only what belongs to everybody: hills, parks, palaces, offices, libraries, museums, stadiums, public hospitals. Shops, companies and
// anything doubtful are left out here and keep the names of the game; schools are left out until their own rules are in the game.
import fs from 'fs';
import zlib from 'zlib';
import { readPbf } from './pbf.mjs';
import { load } from './read.mjs';
import { px, pz, inBox } from './geo.mjs';
const [, , dir, out] = process.argv, O = load(dir), L = [];
const NO = /아이파크|자이(?!로)|래미안|푸르지오|힐스테이트|더샵|편한세상|캐슬|리버시티|위브|센트럴|파크뷰|학교|대학|유치원|어린이집|학원|캠퍼스|교회|성당|아파트|롯데|삼성(?!동|로|1|2|역)|현대(?!미술관)|엘지|LG|SK|KT|CJ|한화|신세계|이마트|교보|아모레|포스코|메리츠|키움|주차|화장실|매점|카페|관리사무소|정문|후문|출입구|매표|ATM|호텔|놀이|웨이브|갤러리|김치|음악사|약령시|선교|조계사|펄벅|신아|현암|도암|소사 야구|미진|유성|88체육|로욜라|상허|관정|학산도서|베리타스|과학도서관|전자정보|법학|별마당|일가도서|더샵|동은|원이|산소망|족보|정보자료|[A-Za-z]{4,}/i;
const PLAIN = /^(중앙|작은|어린이|미니|숲속|숲속작은|사회과학)?\s*도서관( .*)?$|^(종합|실내|부고)?\s*체육관$|^(대|녹지|실내 ?)?운동장$|^실내수영장$|^공공청사$|^(근린|어린이|소)?공원$|^서울미술관$|^(민속)?박물관$|^(보건소|우체국|파출소|지구대|주민센터|소방서|경찰서|청사|구청)$|^(뒷|동)산$|^뒷동산$|^(옥상|잔디|중앙)?(광장|마당)$|^국기봉$/;
const RULE = [ // [kind, what the map says it is, what the name has to be like]
	['peak', T => T.natural === 'peak', /산$|봉$|대$|바위$|재$|악$/],
	['palace', T => /^(palace|city_gate|castle|fort|citywalls|monument|memorial|tomb|archaeological_site|building|heritage|yes)$/.test(T.historic || '') || /^(attraction|museum)$/.test(T.tourism || '') || T.building === 'palace' || T.boundary === 'protected_area', /궁$|^종묘$|^사직단$|^숭례문|^흥인지문|^광화문$|^보신각$|^독립문$|^운현궁|릉$|^서대문형무소|^환구단$|^동묘$|^창의문$|^혜화문$|^숙정문$|^몽촌토성$|^풍납토성$/],
	['museum', T => /^(museum|gallery)$/.test(T.tourism || '') || T.amenity === 'arts_centre', /국립|시립|구립|^서울|대한민국|전쟁기념관|예술의전당|세종문화회관|역사관|역사박물관|기념관|민속박물관|한성백제/],
	['library', T => T.amenity === 'library' || /^(public|civic|government)$/.test(T.building || ''), /도서관$|도서관 /],
	['civic', T => /^(townhall|police|fire_station|courthouse|post_office|public_building)$/.test(T.amenity || '') || /^(government|administrative)$/.test(T.office || '') || /^(government|public|civic|fire_station)$/.test(T.building || '') || T.government, /구청$|시청|시청사|청사|주민센터$|경찰서$|경찰청$|파출소$|지구대$|치안센터$|소방서$|119안전센터$|우체국$|법원$|검찰청$|세무서$|등기소$|국회의사당$|헌법재판소$|보건소$|구의회$|출입국/],
	['hospital', T => /^(hospital|clinic)$/.test(T.amenity || '') || T.building === 'hospital' || T.healthcare, /^국립|^서울특별시|^서울시|서울의료원|보라매병원|경찰병원|적십자병원|보훈병원|원자력병원|^국군|보건소$/],
	['stadium', T => /^(stadium|sports_centre|sports_hall|ice_rink)$/.test(T.leisure || '') || /^(stadium|sports_centre|sports_hall)$/.test(T.building || ''), /종합운동장|올림픽|월드컵|운동장$|스카이돔|장충체육관|야구장$|구민체육|체육관$|체조경기장|수영장$|빙상장/],
	['park', T => /^(park|nature_reserve|garden)$/.test(T.leisure || ''), /공원|숲$|서울숲|식물원|수목원|광장$|유수지|마당$/],
	['park', T => T.place === 'square', /광장$/],
];
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const SCH = O.areas.filter(a => /^(school|university|college)$/.test(a.k)).flatMap(a => a.rings).map(p => { let b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) b = [Math.min(b[0], p[i]), Math.min(b[1], p[i + 1]), Math.max(b[2], p[i]), Math.max(b[3], p[i + 1])]; return [p, ...b]; }), school = (x, z) => SCH.some(q => x > q[1] && z > q[2] && x < q[3] && z < q[4] && inside(q[0], x, z)); // what stands on the grounds of a school belongs to it
// known by everybody, whatever the map calls them; and the few that the map has no outline of
const SURE = { 정독도서관: 'library', 국립중앙도서관: 'library', 광화문: 'palace', 광화문광장: 'park', 청와대: 'palace', '청와대 사랑채': 'museum', '예술의전당 음악당': 'museum', 세종문화회관: 'museum', 송파구보건소: 'hospital' };
const MORE = [['전쟁기념관', 'museum', 126.9771, 37.5366], ['강남구청', 'civic', 127.0473, 37.5173], ['예술의전당', 'museum', 127.0117, 37.4786], ['남산공원', 'park', 126.9905, 37.5512]];
const add = (T, x, z, a = 0) => { const name = (T['name:ko'] || T.name || '').replace(/\s*[([].*$/, '').replace(/^서울특별시\s+/, '서울특별시 ').trim(); if (name.length < 2 || name.length > 18 || !/[가-힣]/.test(name) || !inBox(x, z)) return; if (SURE[name]) { L.push([name, SURE[name], Math.round(x), Math.round(z), Math.round(a), 0]); return; } const r = RULE.find(([, is, nm]) => is(T) && nm.test(name)); if (!r || NO.test(name) || PLAIN.test(name) || r[0] !== 'peak' && r[0] !== 'park' && school(x, z)) return; L.push([name, r[0], Math.round(x), Math.round(z), Math.round(a), +T.ele || 0]); };
readPbf(dir + '/Seoul.osm.pbf', { node(id, la, lo, T) { if (T?.name) add(T, px(lo), pz(la)); }, way() { }, relation() { } });
const size = p => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a / 2); };
for (const b of [...O.buildings, ...O.areas]) { if (!b.T.name && !b.T['name:ko']) continue; const p = b.rings.reduce((m, r) => size(r) > size(m) ? r : m), n = p.length / 2; let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i] / n; z += p[i + 1] / n; } add(b.T, x, z, b.rings.reduce((s, r) => s + size(r), 0)); }
for (const [n, k, lo, la] of MORE) if (!L.some(q => q[0] === n)) L.push([n, k, Math.round(px(lo)), Math.round(pz(la)), 0, 0]);
// the same place twice (a point and an outline): the larger one stays
L.sort((a, b) => b[4] - a[4]); const S = []; for (const q of L) if (!S.some(o => o[0] === q[0] && Math.hypot(o[2] - q[2], o[3] - q[3]) < (o[1] === 'park' ? 2500 : 700))) S.push(q);
const KS = ['peak', 'palace', 'museum', 'library', 'civic', 'hospital', 'stadium', 'park']; S.sort((a, b) => Math.floor(a[3] / 500) - Math.floor(b[3] / 500) || a[2] - b[2]); // name, kind, x, z, radius of its ground (0: only a point), height of a hill
fs.writeFileSync(out, zlib.deflateRawSync(S.map(q => [q[0], KS.indexOf(q[1]), q[2], q[3], Math.round(Math.sqrt(q[4] / Math.PI)), Math.round(q[5])].join('|')).join('\n') + '\n', { level: 9 })); const n = {}; for (const q of S) (n[q[1]] ||= []).push(q[0]); for (const k in n) console.log(k, n[k].length, n[k].slice(0, 400).join(' · '));
