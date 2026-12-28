// Step 5: the small things that really stand in the streets: bus stops, trees, crossings and shops, and the parts famous buildings are made of.
import { readPbf } from './pbf.mjs';
import { px, pz, inBox } from './geo.mjs';
const BRAND = [[/롯데캐슬/g, '응애캐슬'], [/롯데/g, '응애'], [/래미안/g, '아기안'], [/푸르지오/g, '푸르지응'], [/힐스테이트/g, '힝스테이트'], [/e편한세상|이편한세상/g, '응편한세상'], [/아이파크/g, '아이응파크'], [/홈플러스/g, '맘플러스'], [/이마트/g, '맘마트'], [/신세계/g, '응세계'], [/현대백화점/g, '응대백화점'], [/현대/g, '응대'], [/코스트코/g, '까꿍스트코'], [/스타필드/g, '아장필드'], [/트레이더스/g, '응레이더스'], [/삼성(전자|생명|화재|병원|서울병원|아파트|래미안)/g, '삼응$1'], [/자이아파트/g, '자장아파트'], [/트라팰리스|타워팰리스/g, '타워옹알리스'], [/한남더힐/g, '한남더힝'], [/나인원한남/g, '나인원한잠'], [/트리마제/g, '트림하제'], [/맥도날드/g, '맘도날드'], [/스타벅스/g, '분유벅스'], [/하이마트/g, '하이맘마트'], [/교보/g, '교응'], [/한화/g, '한응'], [/두산/g, '두응'], [/대우/g, '대응'], [/쌍용/g, '쌍응'], [/금호/g, '금응'], [/LG/g, 'L응'], [/SK/g, 'S응'], [/KT/g, 'K응'], [/GS/g, 'G응'], [/KBS/g, 'K응S'], [/MBC/g, 'M응C'], [/SBS/g, 'S응S'], [/CJ/g, 'C응'], [/CGV/g, 'C응V'], [/농협/g, '응협'], [/우리은행|국민은행|신한은행|하나은행|기업은행/g, '응애은행']];
export const witty = s => BRAND.reduce((t, [a, b]) => t.replace(a, b), s);
const PALACE = [[126.9738, 37.5757, 126.9797, 37.5842], [126.9895, 37.5785, 126.9936, 37.587], [126.9936, 37.5762, 126.997, 37.5828], [126.9922, 37.573, 126.9957, 37.577]].map(([a, b, c, d]) => [px(a), pz(d), px(c), pz(b)]);
const HANOK = [[126.9822, 37.579, 126.9872, 37.5852, .7], [126.9887, 37.5733, 126.9912, 37.5752, .95], [126.9362, 37.6393, 126.9402, 37.6428, .9], [126.9685, 37.5772, 126.973, 37.5815, .35], [126.9925, 37.5583, 126.995, 37.56, 1]].map(([a, b, c, d, p]) => [px(a), pz(d), px(c), pz(b), p]);
const within = (q, x, z) => x > q[0] && x < q[2] && z > q[1] && z < q[3];
// is it a house of the old kind, with a tiled roof?  a: its ground in square metres, r: a fixed number 0..1
export const hanok = (T, x, z, a, r) => { if (/양관|석조전|박물관|미술관|주차|화장실|지하/.test(T.name || '') ) return false; if (a > 2600) return a < 9000 && PALACE.some(q => within(q, x, z)) && !(+T['building:levels'] > 2); if (T['building:architecture'] === 'joseon' || /^(palace|shrine|gatehouse|pavilion|temple|city_gate)$/.test(T.building) || /^(city_gate|shrine|palace)$/.test(T.historic || '') || T.religion === 'buddhist' && a < 700 && !(+T['building:levels'] > 2)) return true; return PALACE.some(q => within(q, x, z)) && !(+T['building:levels'] > 2) || a < 330 && !(+T['building:levels'] > 2) && HANOK.some(q => within(q, x, z) && r < q[4]); };
// where nothing may be made up: palaces and the squares around the old gates
const GATE = [[126.9769, 37.5737, 130, 460], [126.9753, 37.5599, 70, 60], [127.0096, 37.5711, 70, 60], [126.9779, 37.5657, 90, 70]].map(([a, b, w, d]) => [px(a) - w / 2, pz(b) - d / 2, px(a) + w / 2, pz(b) + d / 2]);
export const keep = (x, z) => PALACE.some(q => within(q, x, z)) || GATE.some(q => within(q, x, z));
export const gate = (x, z) => within(GATE[1], x, z) || within(GATE[2], x, z);
export function real(dir) {
	const pos = new Map(), R = { trees: [], stops: [], cross: [], parts: [] }, line = r => { const o = []; for (const i of r) { const p = pos.get(i); if (p) o.push(p[0], p[1]); } return o; };
	readPbf(dir + '/Seoul.osm.pbf', {
		node(id, la, lo, T) { const x = px(lo), z = pz(la); if (!inBox(x, z)) return; pos.set(id, [x, z]); if (!T) return; if (T.natural === 'tree') R.trees.push([x, z]); if (T.highway === 'bus_stop') R.stops.push([x, z, witty((T['name:ko'] || T.name || '').replace(/\s*\(.*\)|\s*\[.*\]/g, '').replace(/([가-힣0-9]{2,})[.,;·/].*/, '$1').trim()).slice(0, 14)]); if (T.highway === 'crossing' && !/^(unmarked|no)$/.test(T.crossing || '')) R.cross.push([x, z]); },
		way(id, refs, T) { if (!T) return; if (T.natural === 'tree_row') { const p = line(refs); let left = 0; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l = Math.hypot(dx, dz); for (; left < l; left += 8) R.trees.push([p[i - 2] + dx * left / l, p[i - 1] + dz * left / l]); left -= l; } }
			if (T['building:part'] && T['building:part'] !== 'no' && refs[0] === refs.at(-1)) { const p = line(refs), L = parseFloat(T['building:levels']) || 0, h = parseFloat(T.height) || L * 3.6; if (p.length >= 8 && h > 2) R.parts.push({ p, h, from: parseFloat(T.min_height) || (parseFloat(T['building:min_level']) || 0) * 3.6, roof: /^(pyramidal|dome|hipped|cone|onion)$/.test(T['roof:shape'] || '') ? 1 : 0 }); } },
		relation() { },
	});
	return R;
}
