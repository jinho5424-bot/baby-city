// What kind of country a place is, for the animals (animals.js): 'forest', 'mountain', 'seoul' (the wooded hills of Seoul), 'rock', 'rocky' (the great mountains of the
// continent), 'field', 'plain', 'desert', 'park', 'street', 'beach', 'water', 'sea', or '' where nothing lives.
import { world } from './world.js';
import { groundY, surf, SURF, south, districtAt } from './land.js';
import * as SE from './seoulland.js';
import * as L2 from './land2.js';
import * as SW from './swim.js';
import { inSpace } from './space.js';

const COUNTRY = { mountain: 'mountain', forest: 'forest', rock: 'rock', lakepark: 'park', central: 'park', golf: 'park', palace: 'park', campus: 'park', hanok: 'street', wind: 'field', ranch: 'field', paddy: 'field', farmland: 'field', village: 'field', newtown: 'street', villas: 'street', tower: 'street', plaza2: 'park', mall2: 'street' };
const LOT = { woods: 'park', park: 'park', farm: 'field', beach: 'beach', plaza: 'park', pitch: 'park', port: 'beach' };
export function habitat(x, z) {
	if (inSpace(x) || x > 4700) return '';
	const o = SW.offshore(x, z); if (o > -1.5) { if (o < 1) return ''; const g = groundY(x, z); if (SE.inSeoul(x, z)) return g < -.6 ? 'water' : ''; return x > -20 && x < 3000 && z > 487 && z < 726 || surf(x, z) === SURF.PATCH && !(south(x, z) && L2.coast(x, z) < 60) ? 'water' : o < 160 ? 'sea' : ''; }
	if (SE.inSeoul(x, z)) { if (!SE.chunkAt(x, z)) return ''; const s = surf(x, z); if (s === SURF.ROAD) return ''; if (s === SURF.WALK) return 'street'; const C = SE.COVER, k = SE.coverAt(x, z); return k === C.wood || k === C.rock || k === C.grave ? 'seoul' : k === C.grass || k === C.pitch ? 'park' : k === C.farm ? 'field' : k === C.sand ? 'beach' : k === C.town || k === C.yard || k === C.paved ? 'street' : ''; }
	const s = surf(x, z); if (s === SURF.ROAD || s === SURF.BRIDGE || s === SURF.PIER) return '';
	if (south(x, z)) {
		const p = L2.placeAt(x, z); if (p) return p.city ? p.id === 'snow' && s !== SURF.WALK ? 'field' : 'street' : p.id === 'camp' || p.id === 'observatory' ? 'forest' : ''; if (L2.roadAt(x, z)) return '';
		if (L2.coast(x, z) < 45) return 'beach'; const n = L2.nameAt(x, z); if (n === '로키 응애산맥') return 'rocky'; if (n === '응애 대협곡' || L2.desert(x, z) > .5) return 'desert'; return n === '서부 숲' || n === '응애우드 언덕' || n === '애팔래응애 언덕' ? 'forest' : 'plain';
	}
	const d = districtAt(x, z); if (d) return s === SURF.WALK ? 'street' : COUNTRY[d[0]] ?? '';
	if (s === SURF.LOW) return 'beach'; for (const L of world.lots) if (x > L.x0 && x < L.x1 && z > L.z0 && z < L.z1) return LOT[L.special] || 'street'; return s === SURF.WALK ? 'street' : x < 760 && z < 520 ? 'park' : 'field';
}
// where to look for each of them, first the ones in the old country. [name, x, z, for whom]
const SPOTS = [['도심 거리', 239, 265, 'pigeon sparrow magpie crow bulbul swallow'], ['호수공원', 1620, 252, 'squirrel tanuki duck swan mandarin cormorant heron egret hoopoe tit'], ['바닷가', 620, -80, 'gull falcon flamingo pelican macaw otter'], ['깊은 숲', 1500, 1640, 'deer white wolf boar fox roe tiger leopard moonbear lynx marten badger oriole jay owl'], ['응애산', 1030, 330, 'waterdeer boar pheasant hawk roe chipmunk marten jay owl'], ['큰바위산', 2150, 1500, 'bear goat leopard falcon eagle'], ['초원 목장', 1420, 1370, 'hare pheasant raccoon crane goose quail egret heron'], ['로키 응애산맥', -3300, 6500, 'bear wolf goat elk moose bighorn puma lynx eagle'], ['대평원', 200, 6200, 'deer hare elk bison pronghorn prairiedog skunk turkey quail raccoon'], ['응애 사막', -900, 9900, 'coyote kitfox pronghorn skunk condor roadrunner']];
const LIVES = { park: [1620, 252, '호수공원'], water: [1620, 252, '호수공원'], field: [1420, 1370, '초원 목장'], street: [239, 265, '도심 거리'], plain: [200, 6200, '대평원'], seoul: [-13250, -14500, '서울 남산'], forest: [1500, 1640, '깊은 숲'], mountain: [1030, 330, '응애산'], rock: [2150, 1500, '큰바위산'], rocky: [-3300, 6500, '로키 응애산맥'], desert: [-900, 9900, '응애 사막'], beach: [620, -80, '바닷가'] };
export const spotsFor = (k, p, at) => { if (at) { const [x, z, name] = LIVES[at.split(' ').map(q => q.match(/^([a-z]+)([\d.]+)$/)).sort((a, b) => b[2] - a[2])[0][1]]; return { x, z, name }; } const L = SPOTS.filter(s => s[3].split(' ').includes(k)).map(([name, x, z]) => ({ name, x, z })); return L.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || null; };
