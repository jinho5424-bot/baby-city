// The room around the furniture: floor, walls, ceiling, lamps and what hangs on the walls, for the buildings in town (buildings.js)
// and for homes (home.js). STYLE says how each kind of room is fitted out; which pieces stand in it is in EDGE and ITEMS.
//   ceil   'grid' office ceiling with light panels, 'plain' painted with spots and hanging lamps, 'raw' bare concrete with ducts
//   dado   lower part of the walls: [material, height, colour]
//   decor  what hangs on the side walls, repeated along them
import * as THREE from 'three';
import * as MD from './models.js';
import { kit, box, slab, cyl, turned, pipe, have, floorMat, floorGeo, wallMat, wallGeo, wallFace, dadoMat, ceilMat, ceilGeo, ceilLight, curtain, lightOf, lit } from './roomkit.js';
import { SHOW, show, photo, books, lying } from './goods.js';

const PI = Math.PI, H = PI / 2;

// ---------------------------------------------------------------- how each kind of room is fitted out
const WOOD = c => ['wood', 1, c], TILE = (c = '#ffffff', h = 1.25) => ['tile', h, c], PAINT = (c, h = 1.05) => ['paint', h, c];
const GRID = { ceil: 'grid' }, RAW = { ceil: 'raw', ceilColor: '#b9b6b0' };
export const STYLE = {
	retail: { ...GRID, decor: ['poster', 'poster'], top: 'marble' },
	shop: { ceil: 'plain', dado: WOOD('#b98c62'), decor: ['photo', 'shelf', 'poster'], hang: 1 },
	food: { ceil: 'plain', dado: WOOD('#8a5f40'), decor: ['menu', 'photo', 'shelf'], hang: 1, blind: 1 },
	cafe: { ceil: 'raw', ceilColor: '#8f9092', floor2: 'parquet', dado: WOOD('#7a543a'), decor: ['photo', 'shelf', 'menu'], hang: 1 },
	clothes: { ceil: 'plain', decor: ['mirror', 'photo'], spots: 1 },
	barber: { ...GRID, dado: TILE('#f3f6f5'), decor: ['poster', 'mirror'] },
	play: { ceil: 'raw', ceilColor: '#15131f', decor: ['poster', 'poster'] },
	pool: { ceil: 'plain', ceilColor: '#4a5a50', dado: WOOD('#5a3a26'), decor: ['dart', 'photo', 'cues'], hang: 1 },
	club: { ceil: 'plain', ceilColor: '#2a1a28', dado: PAINT('#22141f'), decor: ['photo', 'mirror'] },
	pc: { ceil: 'raw', ceilColor: '#1c2230', decor: ['poster', 'poster'] },
	gym: { ...RAW, dado: PAINT('#33383e'), decor: ['poster', 'clock'] },
	bank: { ceil: 'plain', dado: TILE('#d8ccb4', 1.15), decor: [], curtain: '#23473a', top: 'marble' },
	broker: { ...GRID, decor: ['photo', 'clock', 'board'], blind: 1 },
	gem: { ceil: 'plain', dado: WOOD('#3a2620'), decor: ['mirror', 'photo'], chandelier: 1, curtain: '#4a1522', top: 'marble' },
	medical: { ...GRID, dado: PAINT('#a9cdc6'), decor: ['poster', 'board', 'photo'], blind: 1 },
	hotel: { ceil: 'plain', dado: WOOD('#6e4a34'), decor: ['mirror', 'photo'], chandelier: 1, curtain: '#8a6a4a', top: 'marble' },
	guns: { ...RAW, dado: WOOD('#4c3a2c'), decor: ['poster', 'board'] },
	dealer: { ...GRID, decor: ['poster', 'photo'], spots: 1, top: 'marble' },
	workshop: { ...RAW, dado: PAINT('#4f6470', 1.3), decor: ['board', 'clock', 'poster'] },
	depot: { ...RAW, dado: PAINT('#d0a42a', .25), decor: ['board'] },
	office: { ...GRID, decor: ['board', 'photo', 'clock', 'shelf'], blind: 1 },
	library: { ceil: 'plain', dado: WOOD('#8f6847'), decor: ['photo', 'clock'], hang: 1, curtain: '#7d8a78' },
	gallery: { ceil: 'plain', decor: [], spots: 1, floor2: 'parquet' },
	cinema: { ceil: 'plain', ceilColor: '#6a565a', decor: ['poster', 'poster'], drape: '#5a1c22' },
	school: { ...GRID, dado: PAINT('#b7c4a2'), decor: ['board', 'clock', 'photo'], curtain: '#d9d2b4' },
	church: { ceil: 'plain', dado: WOOD('#8a6242'), decor: ['photo'], chandelier: 1 },
	house: { ceil: 'plain', decor: ['photo', 'shelf', 'mirror'], curtain: '#c9b79a', hang: 1 },
	lobby: { ceil: 'plain', dado: ['tile', 1.25, '#d6cfc2'], decor: ['board', 'mirror', 'photo'], spots: 1 },
	barn: { ...RAW, ceilColor: '#6a4a32', decor: [] }, stadium: { ceil: 'plain', ceilColor: '#c4c6c2', dado: PAINT('#1f3b73', 1.1), decor: [] }, changing: { ...GRID, dado: TILE('#cfd8de', 1.3), decor: ['clock'], blind: 1 }, lookout: { ceil: 'plain', ceilColor: '#eef0ef', dado: PAINT('#2a5f9e', .9), decor: ['photo', 'photo', 'clock'] }, lighthouse: { ceil: 'plain', ceilColor: '#efe9dc', dado: WOOD('#5f86a0'), decor: ['clock', 'photo'] },

	hagwon: { ...GRID, decor: ['board', 'clock'] }, music: { ...GRID, dado: WOOD('#b08a62'), decor: ['photo', 'clock'] },
	dental: { ...GRID, dado: PAINT('#a8d4cc'), decor: ['poster', 'photo'], blind: 1 }, clinic: { ...GRID, decor: ['poster', 'clock'], blind: 1 }, ward: { ...GRID, decor: ['photo', 'clock'], curtain: '#b8d0c8' },
	surgery: { ...GRID, dado: TILE('#d8ece6', 1.5), decor: ['clock'] }, study: { ceil: 'plain', dado: WOOD('#8a6648'), decor: ['clock', 'photo'], blind: 1 }, oneroom: { ceil: 'plain', decor: ['photo', 'mirror'], curtain: '#cfc3ae' },
	dojo: { ...GRID, dado: WOOD('#a87c54'), decor: ['photo', 'poster'] }, karaoke: { ceil: 'plain', ceilColor: '#241a30', decor: ['mirror', 'photo'] }, meeting: { ...GRID, decor: ['photo', 'clock'], blind: 1 },
	server: { ...GRID, decor: [] }, cells: { ...GRID, decor: ['photo', 'clock', 'shelf'], blind: 1 }, canteen: { ...GRID, dado: TILE('#f6efe0', 1.2), decor: ['menu', 'poster', 'clock'] }, foodcourt: { ceil: 'plain', dado: WOOD('#a67a52'), decor: ['menu', 'photo'], hang: 1 },
	lounge: { ceil: 'plain', dado: WOOD('#a27a58'), decor: ['photo', 'shelf', 'tv'], hang: 1, blind: 1 }, exec: { ceil: 'plain', dado: WOOD('#5a3c28'), decor: [], curtain: '#5a4a42', chandelier: 1 }, skybar: { ceil: 'plain', ceilColor: '#2e2826', dado: WOOD('#4a3022'), decor: [], hang: 1 },
	electronics: { ...GRID, decor: ['tv', 'poster', 'tv'] }, guest: { ceil: 'plain', dado: WOOD('#7a583e'), decor: ['photo', 'mirror'], curtain: '#9a8468' }, jail: { ...RAW, dado: PAINT('#6f7d78', 1.3), decor: [] }, dorm: { ...RAW, dado: PAINT('#7a6a5c'), decor: ['clock', 'board'] },
	lab: { ...GRID, dado: TILE('#eef5f2'), decor: ['poster', 'clock'] }, vault: { ...RAW, decor: [] }, bedrooms: { ceil: 'plain', decor: ['photo', 'mirror', 'shelf'], curtain: '#b9a88e' }, attic: { ceil: 'plain', dado: WOOD('#a87b52'), decor: ['photo', 'shelf'], curtain: '#b59f7c' },
	unitA: { ceil: 'plain', decor: ['photo', 'mirror', 'shelf'], curtain: '#c4b8a4' }, unitB: { ceil: 'plain', decor: ['photo', 'shelf', 'mirror'], curtain: '#a9b0a4', hang: 1 }, unitC: { ceil: 'plain', decor: ['shelf', 'mirror'], curtain: '#c9b49a', hang: 1 },
};
// what stands with its back to the side walls, from the door inwards, and freely in the middle (instead of the lists in buildings.js)
export const EDGE = {
	retail: ['coolerwall', 'wallgoods', 'wallgoods', 'coolerwall', 'wallgoods'], shop: ['loft', 'wallgoods', 'drawers', 'plant'], food: ['bigplant', 'cafeset', 'cafeset', 'drawers'], cafe: ['highbar', 'bigplant', 'cafeset', 'loft', 'cafeset'],
	clothes: ['wallwear', 'wallwear', 'bigplant'], barber: ['barberset', 'barberset', 'barberset', 'plant'], play: ['arcade', 'arcade', 'arcade', 'arcade', 'vending'], pool: ['lounge', 'plant', 'waitrow', 'vending'], club: ['sofa', 'sidetable', 'lounge', 'sofa', 'bar'], pc: ['gamedesk', 'gamedesk', 'gamedesk', 'vending'],
	gym: ['treadmill', 'treadmill', 'mirrorwall', 'lockers', 'sandbag', 'cooler'], bank: ['bigplant', 'waitrow', 'bust', 'waitrow'], broker: ['bigplant', 'tvwall', 'cabinet', 'cooler'], gem: ['gemcase', 'gemcase', 'bigplant', 'gemcase', 'classicchair'], medical: ['hospitalbed', 'medshelf', 'hospitalbed', 'waitrow', 'plant'], hotel: ['bust', 'classicchair', 'bigplant', 'dresser', 'lounge'],
	guns: ['gunwall', 'gunwall', 'lockers'], dealer: ['bigplant', 'lounge', 'plant'], workshop: ['toolwall', 'loft', 'workbench', 'toolwall', 'crates'], depot: ['rackwall', 'rackwall', 'crates', 'rackwall'], office: ['cabinet', 'copier', 'bigplant', 'shelf', 'cooler', 'cabinet'],
	library: ['bookwall', 'bookwall', 'bookwall', 'bookwall', 'lounge'], gallery: ['bust', 'bigplant'], house: ['kitchen', 'fridge', 'dresser', 'tv', 'shelf', 'bigplant', 'bed', 'sidetable', 'lounge', 'desk'], lobby: ['mailboxes', 'bigplant', 'bench2', 'plant'], school: ['lockers', 'shelf'], stadium: ['vending', 'bench2', 'bigplant'], lookout: ['vending', 'bench2', 'bigplant', 'bench2'], changing: ['cooler'],
	dental: ['cabinet', 'waitrow', 'plant', 'medshelf'], surgery: ['cabinet', 'server', 'medshelf'], study: ['carrel', 'carrel', 'carrel', 'bookwall', 'cooler'], dojo: ['mirrorwall', 'sandbag', 'lockers', 'bench2'], meeting: ['bigplant', 'cabinet', 'cooler', 'plant'], canteen: ['vending', 'buffet', 'vending', 'cooler', 'plant'], foodcourt: ['buffet', 'buffet', 'bigplant', 'vending'],
	lounge: ['vending', 'bigplant', 'loft', 'highbar', 'lounge'], exec: ['bookwall', 'bust', 'trophy', 'dresser', 'bigplant'], skybar: ['sofa', 'bigplant', 'lounge', 'sidetable', 'sofa'], electronics: ['tvwall', 'washers', 'fridge', 'tvwall', 'fridge'], dorm: ['bunk', 'bunk', 'lockers', 'bunk'], lab: ['cabinet', 'server', 'medshelf'], vault: ['safes', 'safes', 'crates', 'safes'],
	attic: ['loft', 'bookwall', 'dresser', 'crates'], unitB: ['kitchen', 'fridge', 'tv', 'drawers', 'bigplant', 'shelf', 'desk', 'sidetable', 'lounge', 'dresser'], unitC: ['kitchen', 'fridge', 'bed', 'sidetable', 'dresser', 'piano', 'lamp', 'tv', 'bigplant'],
};
export const ITEMS = {
	retail: ['goods', 'goods', 'produce', 'goods'], shop: ['goods', 'roundtable', 'foldtable', 'goods'], food: ['table', 'table', 'cafeset'], cafe: ['cafeset', 'cafeset', 'table'], clothes: ['clothes', 'foldtable', 'clothes', 'clothes'], barber: ['lounge', 'roundtable'], club: ['loungeset', 'piano', 'loungeset'],
	bank: ['loungeset'], broker: ['officepod', 'desk'], gem: ['gemcase', 'gemcase', 'roundtable'], medical: ['waitrow', 'hospitalbed', 'waitrow'], hotel: ['classicset', 'loungeset', 'plant'], guns: ['crates', 'gunwall'], dealer: ['loungeset', 'plant'], office: ['officepod', 'desk'], library: ['bookaisle', 'bookaisle', 'table', 'lounge'], gallery: ['bench2', 'bust', 'bench2'],
	pc: ['gamedesk'], house: ['loungeset', 'table'], lobby: ['loungeset'], gym: ['bench', 'bench', 'treadmill'], canteen: ['table'], foodcourt: ['table', 'cafeset'], lounge: ['loungeset', 'cafeset', 'pool'], exec: ['steeldesk', 'classicset'], unitB: ['loungeset', 'table', 'piano'], unitC: ['table', 'loungeset'], electronics: ['tvwall', 'washers', 'goods'], attic: ['steeldesk', 'classicchair', 'suitcase'], dorm: ['bench2', 'bench2', 'table'], study: ['carrel', 'carrel', 'lounge'],
};
// stands on the wall behind the counter, and next to the counter
// at most so many of these in one room; the rest of the floor stays free
export const FEW = { loungeset: 3, classicset: 3, lounge: 5, roundtable: 2, piano: 1, bust: 4, bigplant: 4, plant: 5, dresser: 2, drawers: 2, bed: 1, kitchen: 1, tv: 1, crates: 5, produce: 2, vending: 4, suitcase: 1, steeldesk: 2, classicchair: 3, mailboxes: 3, copier: 1, cooler: 1, trophy: 1, tvwall: 4, desk: 14, waitrow: 6, pool: 6, highbar: 2, sidetable: 2, washers: 4, loft: 2, hospitalbed: 6, medshelf: 3, fridge: 4, buffet: 4, cabinet: 5, lamp: 1, server: 40, arcade: 24 };
export const BACK = { retail: 'wallgoods', cafe: 'espresso', food: 'espresso', guns: 'gunwall', medical: 'medshelf', shop: 'bookwall', skybar: 'espresso', dental: 'medshelf' };
export const BESIDE = { cafe: 'cakecase', food: 'cakecase', foodcourt: 'cakecase' };
export const styleModels = R => ['security_camera_01', 'wall_clock', 'props/korean_fire_extinguisher_01', ...(R.hang && R.ceil === 'plain' ? ['modern_ceiling_lamp_01'] : []), ...(R.chandelier ? ['Chandelier_03'] : []), ...(R.ceil === 'raw' ? ['hanging_industrial_lamp'] : []), ...(R.decor?.includes('mirror') ? ['ornate_mirror_01'] : []), ...(R.decor?.includes('shelf') ? ['ceramic_vase_01', 'potted_plant_04'] : []), ...(R.decor?.includes('dart') ? ['dartboard'] : [])];

// ---------------------------------------------------------------- lamps: where they hang, and how they look (k = kit for the fittings)
// cells: the separate rooms of a corridor floor. Returns [x, y, z, strength]
export function lampsOf(R, w, d, h, cells) {
	const l = []; if (cells) { for (const c of cells) l.push([(c.x0 + c.x1) / 2, h - .05, (c.z0 + c.z1) / 2, 1, 'cell']); for (let z = -d / 2 + 1.5; z < d / 2 - .6; z += 3) l.push([0, h - .05, z, .6, 'hall']); return l; }
	const nx = Math.max(1, Math.round(w / (R.ceil === 'grid' ? 3 : 3.6))), nz = Math.max(1, Math.round(d / 3.3)), y = R.ceil === 'raw' ? h - (h > 4 ? 1.4 : .75) : h - .05, snap = v => R.ceil === 'grid' ? (Math.round((v + .3) / .6) - .5) * .6 : v;
	for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) l.push([snap(((i + .5) / nx - .5) * w), y, snap(((j + .5) / nz - .5) * d), 1, 'main']); return l;
}
export function fittings(k, R, w, d, h, lamps, cells) {
	const raw = R.ceil === 'raw', grid = R.ceil === 'grid';
	const panel = (x, z, a, b) => k.add('panel', slab(a - .06, .008, b - .06), x, h - .004, z).add('white', slab(a, .012, .03), x, h - .006, z - b / 2 + .015).add('white', slab(a, .012, .03), x, h - .006, z + b / 2 - .015).add('white', slab(.03, .012, b), x - a / 2 + .015, h - .006, z).add('white', slab(.03, .012, b), x + a / 2 - .015, h - .006, z);
	const spot = (x, z) => k.add('panel', cyl(.05, .05, .006, 18), x, h - .004, z).add('white', turned([[.052, 0], [.075, 0], [.075, .01], [.052, .012]], 20), x, h - .012, z);
	const disc = (x, z, r = .24) => k.add('panel', turned([[0, 0], [r * .9, .005], [r, .05], [r, .07], [0, .07]], 32), x, h - .075, z).add('white', cyl(r * 1.04, r * 1.04, .015, 32), x, h - .006, z);
	lamps.forEach(([x, y, z, , kind], i) => {
		if (kind === 'hall') { if (raw) disc(x, z, .14); else if (grid) panel(x, z, .6, .6); else spot(x, z); return; }
		if (kind === 'cell') { if (grid) panel(x, z, 1.2, .6); else disc(x, z, .27); return; }
		if (raw) { if (have(['hanging_industrial_lamp'])) k.real('hanging_industrial_lamp', x, y - .05, z).add('panel', cyl(.12, .12, .01, 20), x, y - .02, z); else k.add('black', cyl(.06, .26, .22, 24, 1, true), x, y + .08, z).add('panel', cyl(.12, .12, .01, 20), x, y - .02, z); const top = y - .05 + 1.36; if (top < h) k.add('black', cyl(.008, .008, h - top, 6), x, (h + top) / 2, z); return; }
		if (grid) { panel(x, z, 1.2, .6); return; }
		if (R.chandelier && i === (lamps.length >> 1) && have(['Chandelier_03'])) { k.real('Chandelier_03', x, h - 1.04, z).add('gold', cyl(.07, .07, .02, 20), x, h - .01, z); return; }
		if (R.hang && i % 2 && have(['modern_ceiling_lamp_01'])) { k.real('modern_ceiling_lamp_01', x, h - .95, z).add('panel', cyl(.09, .09, .008, 20), x, h - .93, z); return; }
		if (R.hang || !R.spots) disc(x, z); for (const [a, b] of R.spots ? [[-.8, -.7], [.8, -.7], [-.8, .7], [.8, .7]] : [[-1.1, 0], [1.1, 0]]) if (Math.abs(x + a) < w / 2 - .3) spot(x + a, z + b);
	});
	const L = lamps.filter(l => l[4] === 'main' || l[4] === 'cell'), near = (x, z) => L.some(l => Math.abs(l[0] - x) < 1 && Math.abs(l[2] - z) < .75);
	if (grid) { // air conditioning in the ceiling, sprinklers, a speaker
		const ac = (x, z) => { k.add('white', box(.88, .035, .88, .012), x, h - .012, z).add('gloss:#c9ccca', slab(.42, .006, .42), x, h - .031, z); for (let i = 0; i < 9; i++) k.add('black', slab(.38, .003, .008), x, h - .035, z - .16 + i * .04); for (const [a, b, u, v] of [[0, .33, .56, .07], [0, -.33, .56, .07], [.33, 0, .07, .56], [-.33, 0, .07, .56]]) k.add('black', slab(u, .004, v), x + a, h - .031, z + b).add('white', slab(u * .96, .012, v * .5), x + a, h - .034, z + b, u > v ? .3 : 0, 0, u > v ? 0 : .3); };
		let n = 0; if (!cells) for (let z = -d / 2 + 2.1; z < d / 2 - 1 && n < 2; z += .6) for (let x = -w / 4; x <= w / 4 && n < 2; x += w / 2) if (!near(x, z) && (n === 0 || z > 0)) { ac(x, z); n++; }
	}
	if (!raw) for (let x = -w / 2 + 1.05; x < w / 2; x += 3.1) for (let z = -d / 2 + 2; z < d / 2; z += 3.7) if (!near(x, z)) k.add('chrome', cyl(.035, .035, .006, 14), x, h - .003, z).add('chrome', cyl(.008, .012, .035, 8), x, h - .02, z).add('chrome', cyl(.022, .022, .003, 12), x, h - .04, z);
	if (!raw) k.add('white', cyl(.055, .065, .035, 20), w / 4 + .3, h - .018, d / 5); // smoke detector
	if (raw) { // ducts, pipes and a cable tray under the bare ceiling
		const r = h > 4 ? .24 : .16, x = w / 2 - .9; k.add('metal', cyl(r, r, d - .1, 24), x, h - r - .12, 0, H); for (let z = -d / 2 + .8; z < d / 2; z += 1.6) { k.add('metal', cyl(r + .014, r + .014, .04, 24), x, h - r - .12, z, H).add('black', slab(.012, .14, .02), x - r, h - .07, z).add('black', slab(.012, .14, .02), x + r, h - .07, z); if (Math.round(z / 1.6) % 2) k.add('black', slab(.012, .1, .4), x - r - .01, h - r - .12, z + .8); }
		k.add('gloss:#a8281e', cyl(.03, .03, d - .1, 10), -w / 2 + .7, h - .12, 0, H).add('metal', cyl(.018, .018, d - .1, 8), -w / 2 + .85, h - .1, 0, H).add('metal', slab(.26, .012, d - .1), -w / 2 + 1.3, h - .16, 0); for (let i = 0; i < 3; i++) k.add('black', cyl(.012, .012, d - .1, 6), -w / 2 + 1.22 + i * .05, h - .145, 0, H);
		if (h > 4) for (let z = -d / 2 + 2; z < d / 2 - .5; z += 3) k.add('gloss:#5a6168', box(w, .26, .16, .008), 0, h - .13, z);
	} else if (!grid) for (const [a, b, u, v] of [[0, d / 2 - .03, w, .06], [0, -d / 2 + .03, w, .06], [w / 2 - .03, 0, .06, d], [-w / 2 + .03, 0, .06, d]]) k.add('white', box(u, .09, v, .012), a, h - .045, b);
}

// ---------------------------------------------------------------- floor, walls and ceiling, coloured with the light that reaches them
// solids in room coordinates. extra: partition walls [geometry in room coordinates]. Returns meshes' materials (to free) and the lamps
// ---------------------------------------------------------------- one bounce of light inside the room (ultra)
// Each surface sends back its own colour times the lamp light it got: a wooden floor warms the walls and the ceiling, a red wall
// tints what faces it, a lit patch of floor brightens the ceiling above it. Worked out once per room, from small maps of the light on
// the floor, the ceiling and the four walls, looked up along 24 directions from every corner of the floor, walls and ceiling.
const DIRS = Array.from({ length: 24 }, (_, i) => { const r = Math.sqrt((i + .5) / 24), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r)]; });
const FLOOR_MEAN = { tile: '#dbd9d6', wood: '#ad8764', parquet: '#9e7d5e', rug: '#8f8f8f', concrete: '#94908a' };
function bounceOf(w, d, h, light, ceil, albedo) {
	const G = 8, GY = 4, W2 = w / 2, D2 = d / 2, grid = (n, m, f) => { const a = new Float32Array(n * m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) a[j * n + i] = f((i + .5) / n, (j + .5) / m); return a; };
	const fl = grid(G, G, (u, v) => light(-W2 + u * w, .02, -D2 + v * d, 0, 1, 0)), ce = grid(G, G, (u, v) => ceil(-W2 + u * w, h, -D2 + v * d) * .5);
	const x0 = grid(G, GY, (u, v) => light(-W2 + .02, v * h, -D2 + u * d, 1, 0, 0)), x1 = grid(G, GY, (u, v) => light(W2 - .02, v * h, -D2 + u * d, -1, 0, 0));
	const z0 = grid(G, GY, (u, v) => light(-W2 + u * w, v * h, -D2 + .02, 0, 0, 1)), z1 = grid(G, GY, (u, v) => light(-W2 + u * w, v * h, D2 - .02, 0, 0, -1));
	const at = (a, n, m, u, v) => a[Math.min(m - 1, Math.max(0, Math.floor(v * m))) * n + Math.min(n - 1, Math.max(0, Math.floor(u * n)))], { floor: F, wall: Wc, ceil: C } = albedo;
	const cl = (v, a) => Math.min(a - .01, Math.max(-a + .01, v));
	return (x, y, z, nx, ny, nz) => {
		let tx = 1, tz = 0; if (Math.abs(ny) < .9) { const l = Math.hypot(nz, nx) || 1; tx = nz / l; tz = -nx / l; }
		const bx = ny * tz, by = nz * tx - nx * tz, bz = -ny * tx, px = cl(x + nx * .03, W2), py = Math.min(h - .01, Math.max(.01, y + ny * .03)), pz = cl(z + nz * .03, D2);
		let r = 0, gg = 0, b = 0;
		for (const [a1, a2, a3] of DIRS) {
			const dx = tx * a1 + bx * a2 + nx * a3, dy = by * a2 + ny * a3, dz = tz * a1 + bz * a2 + nz * a3;
			const ix = dx > 1e-6 ? (W2 - px) / dx : dx < -1e-6 ? (-W2 - px) / dx : 1e9, iy = dy > 1e-6 ? (h - py) / dy : dy < -1e-6 ? -py / dy : 1e9, iz = dz > 1e-6 ? (D2 - pz) / dz : dz < -1e-6 ? (-D2 - pz) / dz : 1e9;
			let e, c;
			if (iy <= ix && iy <= iz) { const u = (px + dx * iy + W2) / w, v = (pz + dz * iy + D2) / d; if (dy > 0) { e = at(ce, G, G, u, v); c = C; } else { e = at(fl, G, G, u, v); c = F; } }
			else if (ix <= iz) { e = at(dx > 0 ? x1 : x0, G, GY, (pz + dz * ix + D2) / d, (py + dy * ix) / h); c = Wc; }
			else { e = at(dz > 0 ? z1 : z0, G, GY, (px + dx * iz + W2) / w, (py + dy * iz) / h); c = Wc; }
			r += e * c.r; gg += e * c.g; b += e * c.b;
		}
		return [r / DIRS.length, gg / DIRS.length, b / DIRS.length];
	};
}
// colours a geometry with light that has a colour: f returns [r, g, b]
function litRGB(g, f) {
	const P = g.attributes.position, N = g.attributes.normal, a = new Float32Array(P.count * 3), memo = new Map();
	for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)], key = v.map(q => Math.round(q * 50)).join(); let e = memo.get(key); if (!e) memo.set(key, e = f(...v)); a.set(e, i * 3); }
	g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

// the same a few hundred corners at a time
function* litSlowly(a, g, f) {
	const P = g.attributes.position, N = g.attributes.normal, memo = new Map();
	for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)], key = v.map(q => Math.round(q * 50)).join(); let e = memo.get(key); if (e === undefined) memo.set(key, e = f(...v)); if (e.length) a.set(e, i * 3); else a.fill(e, i * 3, i * 3 + 3); if (i % 250 === 249) yield; }
}

// slowly: the light is left to steps(), which the caller runs bit by bit before the room is shown
export function shell(g, { cx, w, d, h, R, wall, floor, floorColor, solids, lamps, extra = [], frontLow = .8, holes = null, glow = [], bounce = false, door = null, slowly = false }) {
	const jobs = [];
	const base = R.neon || R.dim ? .3 : .42, own = [], made = [], lampL = lamps.map(l => l.slice(0, 4)), direct = q => lightOf([...lampL, ...glow], q, base), cL = ceilLight(lampL, w, d, h);
	// with bounce: part of the flat fill light is replaced by what the room's own surfaces send back, in their colours
	const albedo = { floor: new THREE.Color(FLOOR_MEAN[R.floor2 || floor] || '#999999').multiply(new THREE.Color(floorColor ?? 0xffffff)), wall: new THREE.Color(wall), ceil: new THREE.Color(R.ceilColor || '#f1efe9') };
	const shine = q => { const L = direct(q); if (!bounce) return L; const B = bounceOf(w, d, h, L, cL, albedo), cut = base * .7; return (x, y, z, nx, ny, nz) => { const e = L(x, y, z, nx, ny, nz) - cut, c = B(x, y, z, nx, ny, nz), l = (c[0] + c[1] + c[2]) / 3, k = q => Math.max(.04, e + (l + (q - l) * 1.8) * .8); return [k(c[0]), k(c[1]), k(c[2])]; }; }; // colour of the bounce a little stronger than its share, as the eye sees it
	const light = shine(solids), paint = (geo, L) => { if (!slowly) return bounce ? litRGB(geo, L) : lit(geo, L); const a = new Float32Array(geo.attributes.position.count * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); jobs.push(() => litSlowly(a, geo, L)); return geo; };
	const ceilOf = L => { if (!bounce) return cL; return (x, y, z) => { const c = L(x, y - .02, z, 0, -1, 0), m = (c[0] + c[1] + c[2]) / 3 || 1, e = cL(x, y, z); return [e * (.55 + .45 * c[0] / m), e * (.55 + .45 * c[1] / m), e * (.55 + .45 * c[2] / m)]; }; }; // the ceiling takes the colour of what lies below
	const mesh = (geo, m) => { own.push(m); const o = new THREE.Mesh(geo, m); o.position.x = cx; o.receiveShadow = true; g.add(o); return o; };
	const fl = mesh(paint(floorGeo(R.floor2 || floor, w, d), light), floorMat(R.floor2 || floor, floorColor, { cx, w, h, d })); made.push(fl);
	const sides = [[w, 0, d / 2, PI], [w, 0, -d / 2, 0], [d, -w / 2, 0, H], [d, w / 2, 0, -H]];
	made.push(mesh(paint(MD.merge([...holes ? sides.map(([l, x, z, ry], i) => MD.xf(wallFace(l, h, holes[i]), [x, 0, z], [0, ry + PI, 0])) : sides.map(([l, x, z, ry], i) => door && i === 1 ? MD.xf(wallFace(l, h, [[0, 0, ...door]]), [x, 0, z], [0, ry + PI, 0]) : wallGeo(l, h, x, z, ry)), ...extra]), light), wallMat(wall)));
	if (R.dado) { const [kind, dh, c] = R.dado; const parts = door ? sides.flatMap((q, i) => i === 1 ? [-1, 1].map(s => [(q[0] - door[0]) / 2, s * (q[0] + door[0]) / 4, q[2], q[3], 1]) : [[...q, i]]) : sides.map((q, i) => [...q, i]); made.push(mesh(paint(MD.merge(parts.map(([l, x, z, ry, i]) => { const q = Math.min(dh, i === 1 ? frontLow : 9), n = [Math.sin(ry), Math.cos(ry)], G = wallGeo(l, q, x + n[0] * .009, z + n[1] * .009, ry), s = kind === 'paint' ? 1 : 1.2 / (kind === 'tile' ? 1.6 : 1.8), uv = G.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * s, uv.getY(j) * s); return G; })), light), dadoMat(kind, c))); }
	const ce = mesh(paint(ceilGeo(R.ceil || 'plain', w, d, h), ceilOf(light)), ceilMat(R.ceil || 'plain', new THREE.Color(R.ceilColor || '#f1efe9').multiplyScalar(R.neon ? 3.5 : R.dim ? 3.5 : 1)));
	return { own, *steps() { for (const j of jobs) { yield* j(); yield; } }, relight(q) { slowly = false; const L = shine(q); for (const o of made) { paint(o.geometry, L); o.geometry.attributes.color.needsUpdate = true; } if (bounce) { paint(ce.geometry, ceilOf(L)); ce.geometry.attributes.color.needsUpdate = true; } } }; // after furniture was moved
}
// rails, slats and skirting that go with it
export function trim(k, R, w, d, h, { door = 0, at = 0, frontLow = .8 } = {}) { // at: where the door is, from the middle
	const base = R.ceil === 'raw' ? 'black' : R.dado?.[0] === 'wood' ? 'dark' : 'white';
	const run = (x, z, l, ry, y, hh, t, m) => k.add(m, box(l, hh, t, .004), x, y, z, 0, ry);
	run(0, d / 2 - .012, w, 0, .05, .1, .024, base); run(-w / 2 + .012, 0, d, H, .05, .1, .024, base); run(w / 2 - .012, 0, d, H, .05, .1, .024, base); const a = w / 2 - door; for (const s of door ? [-1, 1] : [0]) run(s * (door + a / 2) + (s ? at / 2 : 0), -d / 2 + .012, s ? a - s * at : w, 0, .05, .1, .024, base);
	if (!R.dado) return; const [kind, dh, c] = R.dado, m = kind === 'wood' ? 'dark' : kind === 'tile' ? 'white' : 'gloss:' + c;
	run(0, d / 2 - .017, w, 0, dh, .045, .034, m); run(-w / 2 + .017, 0, d, H, dh, .045, .034, m); run(w / 2 - .017, 0, d, H, dh, .045, .034, m); const f = Math.min(dh, frontLow - .03); for (const s of door ? [-1, 1] : [0]) run(s * (door + a / 2), -d / 2 + .017, s ? a : w, 0, f, .045, .034, m);
	if (kind === 'wood') for (const s of [-1, 1]) for (let z = -d / 2 + .3; z < d / 2; z += .6) k.add('dye:' + c, slab(.014, dh - .1, .05), s * (w / 2 - .016), dh / 2 + .03, z);
}

// ---------------------------------------------------------------- what hangs on the walls. Each hangs at the origin, looking along +z
const frame = (k, w, h, m, t = .035) => { k.add(m, box(w, t, .03, .005), 0, h / 2 - t / 2, .016).add(m, box(w, t, .03, .005), 0, -h / 2 + t / 2, .016).add(m, box(t, h, .03, .005), -w / 2 + t / 2, 0, .016).add(m, box(t, h, .03, .005), w / 2 - t / 2, 0, .016); return k; };
const DECOR = {
	photo: (k, i) => { const [w, h, m] = [[.9, .64, 'black'], [.62, .8, 'wood'], [1.15, .72, 'dark'], [.7, .52, 'gold']][i % 4]; frame(k, w, h, m).add('gloss:#f3f0e8', slab(w - .05, h - .05, .008), 0, 0, .008).add('photo', photo(w - .22, h - .2, i * 3 + 1), 0, 0, .0135); return 1.6; },
	poster: (k, i) => { k.add('black', slab(.66, .92, .01), 0, 0, .006).add('photo', photo(.63, .89, i * 5 + 2), 0, 0, .012).add('gloss:' + ['#b32626', '#1f4f8a', '#22252b', '#c98a1c'][i % 4], slab(.63, .2, .002), 0, -.345, .0125).add('gloss:#f7f5ef', slab(.4, .03, .002), -.06, -.32, .0145).add('gloss:#f7f5ef', slab(.26, .014, .002), -.13, -.365, .0145); return 1.6; },
	clock: k => { if (have(['wall_clock'])) k.real('wall_clock', 0, -.16, .02); else k.add('gloss:#f4f4f0', cyl(.16, .16, .03, 28), 0, 0, .016, H); return 2.05; },
	mirror: (k, i) => { if (i % 2 && have(['ornate_mirror_01'])) k.real('ornate_mirror_01', 0, -.5, .02, 0, 1.4); else frame(k, .62, 1.5, 'black', .02).add('mirror', slab(.6, 1.48, .006), 0, 0, .01); return i % 2 ? 1.6 : 1.15; },
	board: (k, i) => { frame(k, 1.25, .85, 'wood', .03).add('felt', slab(1.2, .8, .012), 0, 0, .008); for (let q = 0; q < 8; q++) { const x = -.45 + q % 4 * .3 + (q * 7 % 5 - 2) * .012, y = q > 3 ? -.19 : .18, a = (q * 13 % 7 - 3) * .025; k.add('gloss:' + ['#fbfaf6', '#fff3b8', '#dcebf5', '#fbfaf6', '#f7d9d2'][(q + i) % 5], slab(.21, .29, .002), x, y, .0155, 0, 0, a).add('gloss:#3b4450', slab(.14, .012, .001), x, y + .09, .0172, 0, 0, a).add('gloss:#9aa2a8', slab(.15, .05, .001), x, y - .02, .0172, 0, 0, a).add('gloss:#c8231c', cyl(.008, .008, .01, 8), x, y + .13, .02, H); } return 1.55; },
	menu: (k, i) => { for (const s of [-1, 1]) k.add('black', box(.66, .66, .04, .008), s * .34, 0, .022).add('show', show(.62, .62, SHOW.menu), s * .34, 0, .0425); return 1.95; },
	tv: (k, i) => { k.add('black', box(1.3, .75, .045, .008), 0, 0, .06).add('black', slab(.3, .3, .04), 0, 0, .02).add('tv', photo(1.27, .72, i), 0, 0, .083); return 1.75; },
	shelf: (k, i) => { k.add('wood', box(1, .035, .2, .006), 0, 0, .1); for (const s of [-1, 1]) k.add('black', slab(.02, .14, .14), s * .38, -.085, .07); const q = kit(); books(q, .42, .018, .08, i * 3 + 2); k.put(q, -.24, 0, .02); if (have(['ceramic_vase_01', 'potted_plant_04'])) k.real(i % 2 ? 'ceramic_vase_01' : 'potted_plant_04', .16, .018, .1, i, i % 2 ? .6 : .9); lying(k, .37, .018, .1, 3, i, .2); return 1.7; },
	cues: k => { k.add('dark', box(.9, .06, .05, .006), 0, .4, .03).add('dark', box(.9, .05, .09, .006), 0, -.72, .045); for (let i = 0; i < 6; i++) k.add('wood', cyl(.006, .014, 1.42, 8), -.36 + i * .145, .02, .06).add('gloss:#f2efe6', cyl(.006, .006, .02, 8), -.36 + i * .145, .74, .06); return 1.3; },
	dart: k => { k.add('leather', cyl(.36, .36, .02, 32), 0, 0, .012, H); if (have(['dartboard'])) k.real('dartboard', 0, -.225, .045); return 1.72; },
};
// walls: [x, z, ry, length]; tall: solids over 1.2 m in room coordinates, where nothing can hang
export function decorate(k, R, walls, solids, h, seed) {
	const list = R.decor || []; if (!list.length) return; let n = seed % 97;
	for (const [x, z, ry, len, every = 1.9] of walls) {
		const c = Math.cos(ry), s = Math.sin(ry), many = Math.max(1, Math.floor((len - .6) / every));
		for (let i = 0; i < many; i++) {
			const a = ((i + .5) / many - .5) * (len - .4), px = x + a * c, pz = z - a * s, kind = list[n % list.length], q = kit(), y = DECOR[kind](q, n++), low = y - .8;
			const X = .62 * Math.abs(c) + .3 * Math.abs(s), Z = .62 * Math.abs(s) + .3 * Math.abs(c); if (solids.some(b => b.h > low && b.x0 < px + X && b.x1 > px - X && b.z0 < pz + Z && b.z1 > pz - Z && b.kind !== 'building')) continue;
			if (y + .4 > h - .1) continue; k.put(q, px, y, pz, ry);
		}
	}
}
const plate = (k, x, y, z, ry, sw) => { const q = kit().add('white', box(.075, .12, .01, .004), 0, 0, .005); sw ? q.add('gloss:#fbfbf8', box(.03, .06, .008, .003), 0, 0, .012) : q.add('gloss:#dcdcd6', cyl(.022, .022, .006, 16), 0, 0, .011, H).add('black', cyl(.003, .003, .002, 6), -.009, 0, .0145, H).add('black', cyl(.003, .003, .002, 6), .009, 0, .0145, H); k.put(q, x, y, z, ry); };
// small fixed things: sockets, a switch, the air conditioner of small rooms, a camera, a fire extinguisher
export function fixtures(k, R, w, d, h, { shop, up, home }) {
	for (let z = -d / 2 + 1.7; z < d / 2 - 1; z += 3.1) { plate(k, -w / 2, .32, z, H); plate(k, w / 2, .32, z, -H); }
	plate(k, home ? home - .72 : 1.12, 1.15, -d / 2, 0, 1); if (!R.bars && !home) plate(k, w / 2 - 1.98 + .02, 1.15, d / 2, PI, 1);
	if (R.ceil === 'plain' && h < 4 && !R.cells) { const q = kit().add('white', box(.92, .29, .2, .045), 0, 0, .1).add('gloss:#dfe2e2', slab(.84, .004, .11), 0, -.142, .11).add('black', slab(.8, .025, .006), 0, -.118, .197, .4).add('panel', slab(.03, .006, .002), .36, -.06, .201); k.put(q, -w / 2, h - .34, 0, H); }
	if (shop && have(['security_camera_01'])) { k.real('security_camera_01', w / 2 - .16, h - .36, -d / 2 + .34, -PI * .75, .8); if (w > 9) k.real('security_camera_01', -w / 2 + .16, h - .36, d / 2 - .34, PI * .25, .8); }
	if (!home && have(['props/korean_fire_extinguisher_01'])) k.real('props/korean_fire_extinguisher_01', w / 2 - .22, 0, d / 2 - .25, PI);
}
// curtains, or a rolled-up blind, for a window of w x h with its middle at x, y
export function dressWindow(k, R, x, y, w, h, z, n = 0, ry = 0) {
	const q = kit(); if (R.curtain) { const cw = Math.min(.42, w * .28), y1 = y + h / 2 + .16, y0 = .06; for (const s of [-1, 1]) q.add('dye:' + R.curtain, curtain(cw, y0, y1, n * 2 + s), s * (w / 2 + .02), 0, .18).add('black', turned([[0, 0], [.022, .01], [.022, .03], [0, .045]], 12), s * (w / 2 + .3), y1 + .03, .18, 0, 0, -s * H); q.add('black', cyl(.012, .012, w + .6, 10), 0, y1 + .03, .18, 0, 0, H); }
	else if (R.blind) q.add('white', box(w + .06, .06, .07, .015), 0, y + h / 2 + .03, .07).add('dye:#ddd9cf', slab(w, .5 + n % 3 * .12, .004), 0, y + h / 2 - .25 - n % 3 * .06, .07).add('white', cyl(.01, .01, w, 8), 0, y + h / 2 - .5 - n % 3 * .12, .07, 0, 0, H);
	k.put(q, x, 0, z, ry);
}
