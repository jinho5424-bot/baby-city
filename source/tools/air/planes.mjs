// what each downloaded aircraft is made of. at(node, box, material) -> part of the game model, or null = left out
// axis: a left and a right piece that mirror each other (as seen in the file), nose: 1 = the file's nose points to +z after that, -1 = away
// z: where tail and nose end up; ground: height of the lowest point; wipe: badges and lettering painted over, as fractions of a picture: [node, material ending, u0, v0, u1, v1]
import { fa50, kf21 } from './korean.mjs';
const F22_GEAR = /^(Nose|Left_Main|Right_Main)_(Gear|Wheel)|^OilTank/;
export const PLANES = {
	jet: {
		file: 'f22', park: true, axis: ['Left_Main_Gear_Pnevmatic', 'Right_Main_Gear_Pnevmatic'], nose: -1, z: [-9.5, 9.6], ground: 0, tris: 24000, far: 3400,
		at(n, b) {
			if (/_MGear_Door|_Gear_Door/.test(n)) return 'hatch'; if (/_Gear_Bay$/.test(n)) return 'body'; if (/^(Pilot_Fuel|Box1[4-7]|Box9|Box10|Box12)/.test(n)) return null;
			if (F22_GEAR.test(n)) return n.startsWith('Nose') ? 'leg0' : (b.lo[0] + b.hi[0]) / 2 < 0 ? 'leg1' : 'leg2'; return n === 'Cabin_Glass' ? 'glass' : 'body';
		},
		wipe: [['Left_Wing', '', .42, .46, .66, .78], ['Right_Wing', '_0', .42, .46, .66, .78], ['Fuselage', '_1', .7, .35, .8, .9], ['Left_Keel', '', .2, .14, .68, .41], ['Right_Keel', '', .2, .14, .68, .41], ['Fuselage', '_2', .47, .52, .66, .8], ['Fuselage', '_3', .47, .52, .66, .8]],
	},
	ah64: {
		file: 'ah64', park: true, axis: ['ah86b', 'ah86b01'], hub: { rotor: /^ah63$/, tail: /^ah59/ }, nose: -1, z: [-7.6, 5.5], ground: 0, tris: 26000, far: 3000,
		at(n, b, m, a) {
			if (/^ah(63|64|73|79|62\d)/.test(n)) return 'rotor'; if (/^ah(59|60|61|77|78|76)/.test(n)) return 'tail'; if (/^ah(05|Object)|^Object01/.test(n)) return a < .9 ? 'glass' : 'body'; return 'body';
		},
		wipe: [['ah2', '', .4, .6, .62, .655], ['ah2', '', .85, .67, .95, .73], ['ah1', '', .4, .175, .62, .22], ['ah1', '', .05, .235, .14, .3]],
	},
	a10: {
		file: 'a10', axis: ['Torus02', 'Torus03'], nose: -1, z: [-8.1, 8.1], ground: 0, tris: 26000, far: 3400,
		at(n, b, m, a) {
			if (/^cmj(rcalf|lcalf|.shoe|.sole|.sock|.laces|plv|eye|iris|lips|brow|pupil|lhandnl)/.test(n)) return null; if (/^Sphere0[4]|^Shape01|^Cylinder(117|44)$/.test(n)) return 'body';
			const x = (b.lo[0] + b.hi[0]) / 2, nose = b.hi[2] < -5; if (/^(Capsule|ChamferBox|pilon|Line2[15]|Box(6|7[0-4]|9|10|11[4-9]|120))/.test(n)) return a < .9 ? 'glass' : 'body';
			if (/^(Line02|Line23|Object04|Cone0|Box(7[5-9]|80)$|Cylinder(01|36)$|Torus01)/.test(n)) return 'leg0'; if (/^(Object08|Object05)$/.test(n)) return 'hatch';
			if (/^(Torus0[23]|Cylinder(4[0-3]|04|11[2-6])$|Object(1[3-6]|2[4-7])$|Box(8[23]|10[78])$)/.test(n)) return x < -.3 ? 'leg1' : 'leg2'; return a < .9 ? 'glass' : 'body';
		},
		wipe: [['Object21', '', .53, .35, .7, .45], ['Object06', '', .46, .63, .64, .73], ['f17', '', .27, .12, .36, .23], ['f17', '', .27, .36, .36, .47], ['f17', '', 0, .1, .08, .19], ['f17', '', 0, .4, .08, .49], ['kil02', '', .37, .6, .5, .85], ['kil02', '', .15, .66, .25, .86], ['kil01', '', .38, .6, .5, .82], ['kil01', '', .15, .66, .24, .87]],
	},
	b52: {
		file: 'b52', axis: ['Cylinder14', 'Cylinder16'], nose: -1, z: [-17.2, 17], ground: 1.6, tris: 20000, far: 3400, at: () => 'body',
		gear: [[-1.1, 9, .95], [1.1, 9, .95], [-1.1, -4, .95], [1.1, -4, .95]], // legs borrowed from the B-2: x, z, size
		wipe: [['KRIL02', '', .28, .38, .4, .46], ['KRIL01', '', .28, .38, .4, .46], ...[[.06, .02, .16, .09], [.06, .175, .16, .24], [.63, .02, .7, .09], [.63, .175, .7, .235]].map(r => ['FUZEL', '', ...r]), ['Circle07', '', .32, .02, .53, .25], ['Circle07', '', .26, .3, .35, .39], ['Circle07', '', .61, .55, .8, .77], ['Circle07', '', .71, .81, .8, .89]],
	},
	b1b: {
		file: 'b1', axis: ['_LAYER02_01', '_LAYER03'], nose: -1, z: [-16, 16.2], ground: 1.75, tris: 12000, far: 3000, at: () => 'body',
		gear: [[0, 10, .8, 'nose'], [-1.7, -1.2, .95], [1.7, -1.2, .95]],
		wipe: [['_LAYER02_03', '', .16, .27, .21, .32], ['_LAYER02_03', '', .16, .65, .21, .7], ['_LAYER02_03', '', .7, .27, .78, .31], ['_LAYER02_03', '', .7, .66, .78, .7], ['_LAYER07', '', .32, .14, .42, .22], ['_LAYER08', '', .26, .66, .35, .73], ['_LAYER01_0', '', .74, .165, 1, .335], ['_LAYER01_0', '', .74, .65, 1, .81]],
	},
	bomber: {
		file: 'b2', axis: ['Object_56', 'Object_53'], base: [.0152, .0152, .0152], calm: .3, split: ['Object_161', (x, y, z) => y > .02 ? null : Math.abs(x) < 1.6 && z > -3.5 ? 'gone' : 'hatch'], nose: -1, z: [-10.4, 10.9], ground: 0, tris: 22000, far: 2600,
		at(n, b, m) {
			const x = (b.lo[0] + b.hi[0]) / 2, k = +n.split('_')[1]; if (k >= 83 && k <= 104 || k === 28 || k === 41 || k === 44) return null; // the bombs: the game has its own doors in front of the bay
			if (k <= 38 || k >= 53 && k <= 80 || k >= 107 && k <= 134) return b.hi[2] < -3.8 ? 'leg0' : x < -2.43 ? 'leg1' : 'leg2'; return k === 146 ? 'glass' : k === 158 ? 'hatch' : 'body';
		},
		wipe: [],
	},
	fa50: { make: fa50, park: true, tris: 26000, far: 3400, calm: 0, gear: [[0, 2.35, .84, 'f0'], [1.15, -1.55, .9, 'f1'], [-1.15, -1.55, .9, 'f2']], wipe: [] },
	kf21: { make: kf21, tris: 28000, far: 3400, gear: [[0, 3.9, .98, 'f0'], [1.45, -2, .98, 'f1'], [-1.45, -2, .98, 'f2']], wipe: [] },
};
