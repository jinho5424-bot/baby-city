// Shapes of the explosives and of the developer-only items. makeGun() in models.js calls these like any other weapon:
// barrel along +z, hand at the origin, returns where the muzzle is. h = the shape helpers of models.js.
const HALF = Math.PI / 2;
export const BOOM_MODELS = {
	moneygun(p, h) { // 응애(BaBy): a feeding bottle lying on its side that has learned to spit banknotes. Our own shape and colours
		p.add('toyMint', h.rbox(.036, .125, .052, .016), [0, -.058, -.052], [-.25, 0, 0]); for (let i = 0; i < 4; i++) p.add('toyCream', h.rbox(.0385, .007, .0545, .003), [0, -.032 - i * .018, -.0585 + i * .0045], [-.25, 0, 0]); // grip
		p.add('toyYellow', h.ring(.024, .0045), [0, -.014, .022], [0, HALF, 0]); p.add('toyLilac', h.rbox(.01, .026, .008, .003), [0, -.012, .016], [.3, 0, 0]); // trigger
		h.bar(p, 'toyMint', .046, .25, .055, .052, 0, 28); p.add('toyMint', h.sph(.046, 24, 14), [0, .052, -.07]); // the bottle
		for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.add('toyCream', h.box(.002, i % 2 ? .012 : .02, .003), [s * .0465, .052, -.04 + i * .012]); // the marks for the milk
		p.add('toyCream', h.rbox(.104, .054, .13, .016), [0, .05, .085]); for (const s of [-1, 1]) p.add('babyTag', h.plane(.126, .05), [s * .0525, .05, .085], [0, s * HALF, 0]); // the badge
		p.add('toyYellow', h.cyl(.055, .055, .03, 28), [0, .052, .185], [HALF, 0, 0]); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; p.add('toyYellow', h.box(.008, .008, .031), [Math.cos(a) * .055, .052 + Math.sin(a) * .055, .185], [0, 0, a]); } // the screw ring
		p.add('toyMint', h.rbox(.112, .058, .07, .014), [0, .052, .23]); p.add('gunBlack', h.box(.094, .026, .004), [0, .052, .2645]); // the mouth
		for (const s of [-1, 1]) p.add('rubber', h.cyl(.0085, .0085, .09, 14), [0, .052 + s * .014, .262], [0, 0, HALF]); p.add('cashEdge', h.box(.084, .003, .05), [0, .052, .275], [.06, 0, 0]); p.add('cashEdge', h.box(.084, .002, .04), [.003, .054, .29], [-.12, .08, 0]); // rollers, and the next notes
		p.add('toyYellow', h.rbox(.1, .012, .14, .005), [0, .1, .06]); p.add('cashEdge', h.box(.076, .058, .165), [0, .136, .06]); p.add('toyYellow', h.box(.078, .06, .02), [0, .136, .06]); // the money
		p.add('toyClear', h.rbox(.096, .08, .19, .014), [0, .142, .06]); p.add('toyLilac', h.rbox(.1, .014, .194, .006), [0, .186, .06]); p.add('toyYellow', h.sph(.012, 14, 10), [0, .197, .06]); // the see-through box and its lid
		p.add('toyLilac', h.cyl(.036, .036, .01, 26), [0, .052, -.12], [HALF, 0, 0], [1.25, 1, 1]); p.add('toyCream', h.cyl(.014, .014, .02, 18), [0, .052, -.125], [HALF, 0, 0]); p.add('toyYellow', h.ring(.024, .0045), [0, .034, -.142], [.35, 0, 0]); // a dummy at the back
		return [0, .052, .31];
	},
	grenade(p, h) {
		p.add('olive', h.sph(.034, 18, 14), [0, 0, 0], [0, 0, 0], [1, 1.15, 1]);
		for (let i = -2; i <= 2; i++) p.add('gunBlack', h.cyl(.0345 * Math.cos(i * .42), .0345 * Math.cos(i * .42), .0025, 18), [0, i * .0135, 0]);
		p.add('gunmetal', h.cyl(.012, .014, .022, 12), [0, .046, 0]);
		p.add('gunmetal', h.box(.012, .004, .034), [0, .058, .01]); p.add('gunmetal', h.box(.012, .05, .003), [0, .034, .034], [.25, 0, 0]); // lever
		p.add('chrome', h.ring(.012, .0018), [.02, .05, 0], [0, HALF, 0]); p.add('brass', h.cyl(.0025, .0025, .03, 8), [.006, .05, 0], [0, 0, HALF]);
		return [0, 0, .05];
	},
	molotov(p, h) {
		p.add('bottle', h.cyl(.036, .036, .13, 18), [0, 0, 0]); p.add('bottle', h.cyl(.014, .036, .045, 18), [0, .087, 0]); p.add('bottle', h.cyl(.013, .013, .06, 14), [0, .138, 0]);
		p.add('tan', h.cyl(.0365, .0365, .055, 18), [0, -.012, 0]); // label
		p.add('white', h.cyl(.011, .013, .05, 8), [.004, .178, 0], [0, 0, -.2]); p.add('ember', h.sph(.016, 10, 8), [.012, .208, 0], [0, 0, 0], [1, 1.5, 1]);
		return [0, .2, 0];
	},
	c4(p, h) {
		p.add('tan', h.rbox(.1, .045, .15, .008), [0, 0, .03]);
		for (const z of [-.015, .075]) p.add('gunBlack', h.box(.103, .048, .012), [0, 0, z]);
		p.add('polymer', h.rbox(.055, .02, .07, .004), [0, .032, .03]); p.add('neon', h.box(.034, .003, .02), [0, .043, .04]);
		p.add('redPaint', h.cyl(.003, .003, .08, 6), [.032, .03, .03], [HALF, 0, .4]); p.add('brass', h.cyl(.003, .003, .08, 6), [-.032, .03, .03], [HALF, 0, -.4]);
		p.add('gunBlack', h.cyl(.002, .002, .09, 6), [.02, .08, .0]);
		return [0, .03, .1];
	},
	mine(p, h) {
		p.add('olive', h.cyl(.13, .14, .045, 28), [0, 0, .06]); p.add('gunBlack', h.cyl(.085, .09, .022, 28), [0, .032, .06]); p.add('olive', h.cyl(.045, .05, .014, 20), [0, .048, .06]);
		for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; p.add('gunmetal', h.box(.016, .012, .03), [Math.sin(a) * .108, .026, .06 + Math.cos(a) * .108], [0, a, 0]); }
		p.add('ember', h.sph(.006, 8, 6), [0, .058, .06]);
		return [0, .05, .2];
	},
	launcher40(p, h) { // six-shot grenade launcher
		h.bar(p, 'gunBlack', .026, .3, .36, .05); p.add('gunmetal', h.cyl(.031, .031, .03, 20), [0, .05, .5], [HALF, 0, 0]);
		p.on('cyl', [0, .03, .12], p => { p.add('gunmetal', h.cyl(.075, .075, .15, 24), [0, .03, .12], [HALF, 0, 0]);
		for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.add('gunBlack', h.cyl(.021, .021, .154, 14), [Math.cos(a) * .046, .03 + Math.sin(a) * .046, .12], [HALF, 0, 0]); } });
		p.add('gunBlack', h.rbox(.05, .05, .2, .01), [0, .05, -.04]); p.add('gunBlack', h.box(.03, .014, .3), [0, .115, .12]);
		p.add('gunBlack', h.rbox(.03, .05, .03, .006), [0, .145, .04]); p.add('lens', h.box(.022, .024, .003), [0, .15, .056]);
		h.pistolGrip(p, 'polymer', -.06, -.03); p.add('polymer', h.rbox(.034, .1, .036, .01), [0, -.03, .34]);
		h.bar(p, 'gunmetal', .012, .2, -.22, .05); p.add('rubber', h.rbox(.04, .13, .03, .01), [0, .02, -.33]);
		return [0, .05, .53];
	},
	rocket(p, h) { // shoulder tube with the warhead in front
		h.bar(p, 'olive', .036, .95, .02, .07, 0, 22); p.add('gunBlack', h.cyl(.055, .036, .12, 22), [0, .07, -.5], [-HALF, 0, 0]); p.add('gunBlack', h.cyl(.041, .041, .03, 22), [0, .07, .48], [HALF, 0, 0]);
		p.add('gunWood', h.cyl(.043, .043, .24, 20), [0, .07, -.02], [HALF, 0, 0]);
		p.on('head', [0, .07, .5], p => { p.add('olive', h.cyl(.045, .03, .1, 18), [0, .07, .56], [HALF, 0, 0]); p.add('olive', h.cyl(.008, .045, .16, 18), [0, .07, .69], [HALF, 0, 0]); p.add('brass', h.cyl(.006, .008, .02, 10), [0, .07, .775], [HALF, 0, 0]); });
		h.pistolGrip(p, 'polymer', .1, -.01); h.pistolGrip(p, 'polymer', -.12, -.01);
		p.add('gunBlack', h.rbox(.024, .06, .1, .006), [.045, .12, .12]); p.add('lens', h.cyl(.014, .014, .004, 14), [.045, .13, .172], [HALF, 0, 0]);
		return [0, .07, .8];
	},
	// what flies out of the launchers
	p_rocket(p, h) {
		h.bar(p, 'olive', .03, .5, -.1, 0, 0, 16); p.add('olive', h.cyl(.045, .03, .1, 16), [0, 0, .2], [HALF, 0, 0]); p.add('olive', h.cyl(.008, .045, .16, 16), [0, 0, .33], [HALF, 0, 0]);
		for (let i = 0; i < 4; i++) p.add('gunmetal', h.box(.004, .12, .1), [Math.sin(i * HALF) * .05, Math.cos(i * HALF) * .05, -.32], [0, 0, -i * HALF]);
		p.add('ember', h.sph(.03, 10, 8), [0, 0, -.38]); return [0, 0, .4];
	},
	p_shell40(p, h) { p.add('brass', h.cyl(.02, .02, .05, 14), [0, 0, 0], [HALF, 0, 0]); p.add('gunmetal', h.sph(.02, 12, 10), [0, 0, .03]); return [0, 0, .05]; },
	p_nuke(p, h) {
		p.add('toyYellow', h.sph(.14, 22, 16), [0, 0, 0], [0, 0, 0], [1, 1, 1.4]); p.add('gunBlack', h.cyl(.143, .143, .03, 24), [0, 0, 0], [HALF, 0, 0]); p.add('gunBlack', h.cyl(.08, .05, .16, 18), [0, 0, -.22], [HALF, 0, 0]);
		for (let i = 0; i < 4; i++) p.add('gunBlack', h.box(.008, .16, .14), [Math.sin(i * HALF) * .09, Math.cos(i * HALF) * .09, -.27], [0, 0, -i * HALF]);
		p.add('ember', h.sph(.04, 10, 8), [0, 0, -.32]); return [0, 0, .2];
	},
	// ---- developer items
	nuke(p, h) {
		h.bar(p, 'gunmetal', .06, .7, .0, .08, 0, 26); for (const z of [-.3, -.05, .2]) p.add('toyYellow', h.cyl(.063, .063, .03, 26), [0, .08, z], [HALF, 0, 0]);
		p.add('gunBlack', h.cyl(.085, .06, .12, 26), [0, .08, -.4], [-HALF, 0, 0]);
		p.add('toyYellow', h.sph(.085, 22, 16), [0, .08, .46], [0, 0, 0], [1, 1, 1.35]); p.add('gunBlack', h.cyl(.087, .087, .02, 24), [0, .08, .44], [HALF, 0, 0]);
		for (let i = 0; i < 4; i++) { const a = i * HALF + .785; p.add('gunBlack', h.box(.006, .07, .09), [Math.sin(a) * .07, .08 + Math.cos(a) * .07, .35], [0, 0, -a]); }
		h.pistolGrip(p, 'polymer', .0, -.03); h.pistolGrip(p, 'polymer', .2, -.03);
		p.add('gunBlack', h.rbox(.05, .07, .12, .008), [.08, .12, .0]); p.add('neon', h.box(.036, .045, .004), [.08, .125, -.062]);
		return [0, .08, .6];
	},
	// a dish that calls the beam down
	orbital(p, h) {
		p.add('gunBlack', h.rbox(.055, .075, .34, .014), [0, .04, .02]); p.add('chrome', h.rbox(.059, .02, .24, .008), [0, .075, .02]); p.add('neon', h.box(.061, .008, .2), [0, .045, .04]);
		h.bar(p, 'gunmetal', .012, .3, .3, .05); p.add('chrome', h.cyl(.085, .02, .05, 28), [0, .05, .4], [HALF, 0, 0]); p.add('neon', h.ring(.083, .005), [0, .05, .425]); p.add('neon', h.sph(.016, 14, 10), [0, .05, .47]);
		p.add('gunBlack', h.rbox(.04, .09, .2, .012), [0, .015, -.23]); p.add('lens', h.rbox(.04, .05, .07, .008), [0, .12, -.02]); h.pistolGrip(p, 'polymer', -.05, -.035);
		return [0, .05, .49];
	},
	blackhole(p, h) {
		h.bar(p, 'gunBlack', .058, .5, .04, .08, 0, 26); for (const z of [-.16, .04, .24]) p.add('chrome', h.cyl(.064, .064, .025, 26), [0, .08, z], [HALF, 0, 0]);
		for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + HALF; p.add('chrome', h.box(.018, .03, .2), [Math.cos(a) * .078, .08 + Math.sin(a) * .078, .37], [0, 0, a]); }
		p.add('neon', h.ring(.07, .007), [0, .08, .3]); p.add('gunBlack', h.sph(.042, 22, 16), [0, .08, .38]); p.add('neon', h.ring(.052, .004), [0, .08, .38]);
		p.add('gunBlack', h.rbox(.045, .1, .2, .014), [0, .05, -.28]); h.pistolGrip(p, 'polymer', .0, -.02); h.pistolGrip(p, 'polymer', .16, -.02);
		return [0, .08, .5];
	},
	// the present cannon of the Christmas race: a candy-striped barrel with fur at the mouth and the next present on top
	gift(p, h) {
		h.bar(p, 'xmasRed', .066, .56, .06, .08, 0, 44); for (let i = 0; i < 6; i++) p.add('white', h.cyl(.0695, .0695, .034, 44), [0, .08, -.17 + i * .085], [HALF + .42, 0, 0], [1, 1, 1.05]);
		p.add('brass', h.ring(.07, .008), [0, .08, -.215]); p.add('brass', h.ring(.07, .008), [0, .08, .3]); p.add('fur', h.ring(.07, .024), [0, .08, .35], [0, 0, 0], [1, 1, 1.2]); p.add('gunBlack', h.cyl(.052, .052, .004, 24), [0, .08, .346], [HALF, 0, 0]);
		p.add('xmasGreen', h.rbox(.13, .11, .13, .008), [0, .205, -.03]); p.add('brass', h.box(.024, .113, .133), [0, .205, -.03]); p.add('brass', h.box(.133, .113, .024), [0, .205, -.03]);
		for (const s of [-1, 1]) p.add('brass', h.ring(.024, .007), [s * .026, .275, -.03], [0, .3 * s, s * .7], [1.3, .8, 1.6]); p.add('brass', h.sph(.011, 12, 10), [0, .272, -.03]);
		p.add('xmasGreen', h.rbox(.05, .1, .2, .014), [0, .05, -.3]); p.add('fur', h.rbox(.056, .115, .03, .012), [0, .045, -.405]); h.pistolGrip(p, 'xmasGreen', .0, -.02); h.pistolGrip(p, 'xmasGreen', .16, -.02);
		for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.add(i % 2 ? 'ember' : 'brass', h.sph(.011, 10, 8), [s * .066, .105, -.12 + i * .11]);
		return [0, .08, .4];
	},
	p_gift(p, h) { p.add('xmasRed', h.rbox(.2, .18, .2, .012), [0, 0, 0]); p.add('white', h.box(.036, .186, .206), [0, 0, 0]); p.add('white', h.box(.206, .186, .036), [0, 0, 0]); for (const s of [-1, 1]) p.add('white', h.ring(.036, .011), [s * .04, .11, 0], [0, .3 * s, s * .7], [1.3, .8, 1.6]); return [0, 0, .1]; },
	snowball(p, h) { p.add('fur', h.sph(.05, 14, 10), [0, 0, 0]); p.add('fur', h.sph(.03, 10, 8), [.022, .02, .018]); p.add('fur', h.sph(.028, 10, 8), [-.024, -.012, .02]); return [0, 0, .06]; },
	p_hole(p, h) { p.add('gunBlack', h.sph(.09, 20, 14), [0, 0, 0]); p.add('neon', h.ring(.12, .012), [0, 0, 0]); return [0, 0, .1]; },
	zap(p, h) {
		p.add('white', h.rbox(.05, .08, .3, .016), [0, .04, .02]); h.bar(p, 'gunBlack', .012, .34, .32, .05);
		for (let i = 0; i < 6; i++) p.add(i % 2 ? 'neon' : 'brass', h.ring(.034 - i * .0025, .006), [0, .05, .2 + i * .045]);
		p.add('neon', h.sph(.024, 14, 10), [0, .05, .5]); p.add('neon', h.box(.053, .012, .18), [0, .055, .02]);
		p.add('gunBlack', h.rbox(.04, .09, .2, .012), [0, .015, -.22]); h.pistolGrip(p, 'polymer', -.05, -.035);
		return [0, .05, .53];
	},
	gravity(p, h) {
		p.add('gunBlack', h.rbox(.09, .1, .26, .02), [0, .04, .0]); p.add('white', h.rbox(.094, .04, .2, .012), [0, .085, .0]);
		h.bar(p, 'neon', .022, .26, .24, .045); h.bar(p, 'chrome', .01, .34, .26, .045);
		for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + HALF; p.add('chrome', h.box(.014, .02, .2), [Math.cos(a) * .07, .045 + Math.sin(a) * .07, .36], [Math.sin(a) * .3, -Math.cos(a) * .3, 0]); p.add('neon', h.sph(.012, 10, 8), [Math.cos(a) * .045, .045 + Math.sin(a) * .045, .46]); }
		h.pistolGrip(p, 'polymer', -.09, -.04); p.add('polymer', h.rbox(.034, .08, .04, .01), [0, -.04, .14]);
		return [0, .045, .5];
	},
	toyhammer(p, h) {
		p.add('toyYellow', h.cyl(.017, .02, .62, 14), [0, 0, .22], [HALF, 0, 0]);
		p.add('redPaint', h.cyl(.1, .1, .16, 26), [0, 0, .58]);
		for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) p.add('toyYellow', h.cyl(.092 - (i % 2) * .012, .092 - (i % 2) * .012, .024, 26), [0, s * (.092 + i * .024), .58]); p.add('redPaint', h.cyl(.104, .104, .03, 26), [0, s * .168, .58]); }
		return [0, 0, .7];
	},
};
