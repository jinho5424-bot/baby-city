// What each building is made of and what sits on its walls. Everything is decided from where the building stands, so it is the
// same on every visit and the town's own random numbers (which decide what stands where) stay untouched.
import * as THREE from 'three';

// metres one tile of each wall texture covers
export const WALLS = { plaster: 6, brick: 1.4, cladding: 2, stone: 2.4, tile: 1.6, panel: 3.6, sheet: 2.7, concrete: 6 };
export const hash = (x, z, n = 0) => { let h = (Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663) ^ Math.imul(n + 1, 83492791)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 1540483477) >>> 0; return (h ^ h >>> 15) >>> 0; };

// how often each wall turns up per kind of block
const MIX = {
	commercial: 'tile tile stone cladding brick plaster panel', market: 'tile cladding brick plaster', mall: 'stone tile stone panel', homes: 'brick brick cladding stone tile plaster',
	downtown: 'stone stone tile panel cladding', apartments: 'plaster', hotel: 'stone stone cladding', civic: 'stone panel', school: 'cladding tile', hospital: 'tile', industrial: 'sheet sheet panel', port: 'sheet', harbor: 'sheet', garage: 'sheet panel', gas: 'tile', church: 'stone', range: 'panel',
};
const BRICK = ['#ffffff', '#ffffff', '#e8d0c4', '#c9a898', '#f6e2b8', '#d8d4cc', '#a88478']; // red, red, pale, brown, yellow, grey, dark
const FRAMES = { homes: [0, 0, 1], commercial: [1, 2, 0, 3], downtown: [2, 3], apartments: [0], industrial: [3], port: [3], hotel: [2, 1] }; // white, bronze, black, silver
const c = new THREE.Color(), hsl = {};
// paint keeps its colour; stone and tile only lean towards it
const lean = (color, k, l) => { c.set(color).getHSL(hsl, THREE.SRGBColorSpace); return '#' + c.setHSL(hsl.h, hsl.s * k, l + (hsl.l - .5) * .35, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace); };

const TOWERS = ['glassBlue', 'office', 'glassDark', 'glassBlue', null, 'office', 'glassGold', null]; // towers whose whole face is one drawn facade (regions.js)
export function dress({ x0, z0, floors, mat, color, kind, gable, skin }) {
	const h = hash(x0, z0), F = FRAMES[kind] || [0, 1, 3], frame = F[(h >>> 9) % F.length];
	if (skin) return { mat, color, frame, bands: false };
	if (kind === 'downtown' && floors >= 10) { const t = TOWERS[h % TOWERS.length]; if (t) return { mat, color: '#ffffff', frame, bands: false, skin: t }; }
	if (mat === 'plaster' || mat === 'concrete') { const m = (gable ? 'plaster plaster cladding brick' : MIX[kind] || 'plaster').split(' '); mat = m[h % m.length]; }
	if (mat === 'brick' || mat === 'cladding') color = BRICK[(h >>> 5) % BRICK.length];
	else if (mat === 'stone') color = lean(color, .35, .82); else if (mat === 'tile') color = lean(color, .75, .80); else if (mat === 'panel') color = lean(color, .2, .86); else if (mat === 'sheet') color = lean(color, .9, .66);
	return { mat, color, frame, bands: mat === 'plaster' || mat === 'brick', barred: kind === 'homes' && !gable && floors > 2 };
}

// ---------------------------------------------------------------- windows (about 20,000 of them, all copies of a few shapes)
export const FRAME_COLOURS = [0xe9e6df, 0x43342a, 0x222527, 0xa4a9ad].map(v => new THREE.Color(v));
// a bar without the sides nobody sees: front, and the long sides (+ ends when asked)
function bar(out, w, h, z0, z1, x, y, ends = false) {
	const g = new THREE.BoxGeometry(w, h, z1 - z0).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, wide = w > h;
	for (let i = 0; i < P.count; i++) { const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); if (nz < -.5 || !ends && (wide ? nx : ny)) continue; out.p.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + (z0 + z1) / 2); out.n.push(nx, ny, nz); out.u.push(U.getX(i), U.getY(i)); }
}
const finish = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); return g; };
const start = () => ({ p: [], n: [], u: [] });
export function windowGeo() { // casing, two sliding sashes one behind the other, a sill with a lip
	const o = start();
	bar(o, 1.5, .06, -.03, .11, 0, .80); bar(o, 1.5, .05, -.03, .11, 0, -.775); for (const s of [-1, 1]) bar(o, .055, 1.6, -.03, .11, s * .7225, .012);
	for (const [x, z] of [[-.335, .06], [.335, .03]]) { for (const s of [-1, 1]) bar(o, .05, 1.52, z - .025, z + .02, x + s * .335, .012); for (const y of [.75, -.725]) bar(o, .62, .055, z - .025, z + .02, x, y); }
	bar(o, 1.68, .05, -.03, .17, 0, -.835, true); bar(o, 1.68, .035, .14, .175, 0, -.875);
	return finish(o);
}
export function barsGeo() { // the steel bars villas have on their ground floor
	const o = start(); for (let i = 0; i < 11; i++) bar(o, .018, 1.5, .185, .203, -.7 + i * .14, 0); for (const y of [-.68, -.05, .68]) bar(o, 1.5, .028, .175, .2, 0, y); for (const s of [-1, 1]) for (const y of [-.68, .68]) bar(o, .03, .03, 0, .2, s * .73, y, true); return finish(o);
}

// Panes: a dim room with curtains or a blind behind the glass, and a mirror that grows towards the edge of view.
// Ultra puts whole rooms there instead (ultra/skin.js), so what is between the two marks is taken out again on ultra.
export function windowGlass(night) {
	const m = new THREE.MeshStandardMaterial({ color: 0x334048, metalness: .9, roughness: .05, envMapIntensity: 1.3 });
	m.onBeforeCompile = s => {
		s.uniforms.uNight = night.glow;
		s.vertexShader = 'varying vec3 vGP, vGV; flat varying float vGS;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
			vGP = position; vGS = 0.; vGV = vec3(0., 0., -1.);
			#ifdef USE_INSTANCING
				vGS = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.99, 78.23, 37.72))) * 43758.5); vGV = transpose(mat3(instanceMatrix)) * ((modelMatrix * instanceMatrix * vec4(position, 1.)).xyz - cameraPosition);
			#endif`);
		s.fragmentShader = 'uniform float uNight; varying vec3 vGP, vGV; flat varying float vGS;\n' + s.fragmentShader
			.replace('#include <color_fragment>', '')
			.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
				/*plain*/ material.diffuseColor = gIn; material.specularColor = vec3(.20, .23, .25); /*end*/`)
			.replace('void main() {', 'vec3 gIn = vec3(0.);\nvoid main() {')
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				float gLamp = 1.;
				/*plain*/ {
					float a = fract(vGS * 91.7), b = fract(vGS * 377.1), c = fract(vGS * 1753.3); vec3 d = vGV / max(-vGV.z, .05), q = vGP + d * .14; vec3 r = vGP + d * 2.2; // cloth just behind the pane, the room's back wall further in
					vec3 room = mix(vec3(.05, .047, .042), vec3(.16, .15, .13), smoothstep(-1.1, .9, r.y)) * (.6 + .4 * step(abs(fract(r.x * .31 + c) - .5), .34)), cloth; float over;
					if (a < .22) { float drop = .7 - 1.3 * b, slat = abs(fract(q.y * 15.) - .5); over = step(drop, q.y); cloth = mix(vec3(.62, .60, .55), vec3(.42, .46, .50), c) * (.62 + .7 * slat); gLamp = mix(1., .45, over); }
					else if (a < .85) { float open = b < .25 ? .06 : .30 + .34 * b; over = smoothstep(open, open + .02, abs(q.x)); cloth = mix(vec3(.66, .62, .54), mix(vec3(.38, .30, .24), vec3(.30, .36, .42), c), step(.55, fract(c * 7.3))) * (.72 + .28 * sin(q.x * 44. + b * 9.)); gLamp = mix(1., .5, over); }
					else over = 0.;
					gIn = mix(room, cloth * .55, over); if (over < .5) gLamp *= .55 + .5 * smoothstep(-1., .8, r.y);
				} /*end*/
				#ifdef USE_COLOR
				 totalEmissiveRadiance += vColor.rgb * uNight * 1.3;
				 /*plain*/ totalEmissiveRadiance *= gLamp; /*end*/
				 diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb*.25, step(.01, uNight*vColor.r));
				#endif`);
	};
	return m;
}

// ---------------------------------------------------------------- shop fronts: you can see in. One quad per shop; the room behind it is worked out per pixel
const KIND = [[/편의점|마트|MARKET|백화점|PX|구멍가게|기념품|약국|서점|휴대폰|전자|안경|꽃집|치즈|보석|PARTS|DEPOT|WAREHOUSE/, 0], [/카페|찻집|빵집|치킨|피자|버거|국밥|중국집|분식|횟집|고깃집|스시|레스토랑|한정식|핫도그|식당|수산/, 1], [/옷|의류|세탁|가구/, 2], [/PC방|노래방|클럽|카지노|오락|당구|볼링|헬스|모텔/, 4]];
export const shopKind = name => (KIND.find(k => k[0].test(name)) || [0, 3])[1];
const SUBS = [['연중무휴 · 24시', 'OPEN 24H', '없는 게 없어요'], ['포장 · 배달 됩니다', '단체석 완비', 'SINCE 1998', '원조 손맛'], ['신상품 입고', 'NEW ARRIVALS'], ['예약 환영', '친절 상담', '응애시 공식 지정점'], ['연중무휴 · 새벽까지', '최신 시설 완비']];
export const shopSub = (name, h) => { const l = SUBS[shopKind(name)]; return l[h % l.length]; };
export const nameHash = t => { let h = 7; for (const ch of t) h = (h * 31 + ch.codePointAt(0)) >>> 0; h ^= h >>> 11; return Math.imul(h, 2654435761) >>> 0; };
export const shopTag = (name, x, z, w) => new THREE.Color((shopKind(name) + .5) / 8, (hash(x, z, 5) % 1000 + .5) / 1000, w / 64); // carried in the vertex colour
export function shopInside(night) {
	const m = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0, roughness: .04, envMapIntensity: 1.25, vertexColors: true });
	m.onBeforeCompile = s => {
		s.uniforms.uNight = night.glow;
		s.vertexShader = 'varying vec3 vSV; varying vec2 vSU;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
			vSU = uv; { vec3 n = normal, r = vec3(n.z, 0., -n.x), v = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition; vSV = vec3(dot(v, r), v.y, -dot(v, n)); }`);
		s.fragmentShader = 'uniform float uNight; varying vec3 vSV; varying vec2 vSU;\n' + s.fragmentShader
			.replace('#include <color_fragment>', '')
			.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = vec3(.075);')
			.replace('void main() {', /* glsl */`
			float sh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + vColor.g * 311.) * 43758.5453); }
			vec3 hue(float h) { return .5 + .5 * cos(6.283 * (h + vec3(0., .33, .67))); }
			// rows of goods on boards: u along, v up
			vec3 shelf(vec2 q, vec3 back, float fine) {
				float row = floor(q.y / .42), y = fract(q.y / .42) * .42; if (y < .035) return vec3(.62, .60, .56);
				float w = .10 + .10 * sh(vec2(row, 3.)), col = floor(q.x / w), k = sh(vec2(col, row)), top = .16 + .18 * sh(vec2(row, 9.)) * (.7 + .3 * k), x = abs(fract(q.x / w) - .5);
				if (y > top || k < .06) return back; vec3 c = mix(hue(sh(vec2(floor(col / 3.), row + 5.))), vec3(.85), .25 + .4 * sh(vec2(col, row + 2.)));
				float label = step(abs(y - top * .5), top * .16) * step(x, .34); c = mix(c, vec3(.92, .9, .84), label * .7 * fine); return mix(mix(back, vec3(.50, .47, .44), .5), c * (.55 + .45 * smoothstep(.5, .38, x)), .25 + .75 * fine);
			}
			vec3 shopAt(vec3 p, vec3 d) { // p: on the pane in metres from its lower left corner. rgb: light coming back
				int kind = int(vColor.r * 8.); float W = vColor.b * 64., D = 4.6 + 1.5 * sh(vec2(1.)), Hh = 2.75, fine = 1. - smoothstep(.012, .045, fwidth(vSU.x) + fwidth(vSU.y)); vec3 inv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-5);
				vec3 lo = vec3(0., 0., 0.), hi = vec3(W, Hh, D), t3 = (mix(lo, hi, step(0., d)) - p) * inv; float t = min(t3.x, min(t3.y, t3.z)); vec3 q = p + d * t, c;
				float warm = kind == 1 ? 1. : kind == 0 ? .15 : kind == 2 ? .55 : .3; vec3 lamp = mix(vec3(.93, .98, 1.), vec3(1., .80, .56), warm), wall = kind == 4 ? mix(vec3(.10, .09, .13), hue(sh(vec2(2.))) * .3, .4) : mix(vec3(.80, .78, .73), hue(sh(vec2(2.))), .16);
				float shade = 1.;
				if (t == t3.y) {
					if (d.y > 0.) { vec2 g = abs(fract(vec2(q.x / 2.1, q.z / 1.7)) - .5); float on = step(g.x, .30) * step(g.y, .06); return kind == 4 ? mix(vec3(.05), hue(sh(vec2(3.))) * 1.6, on) : mix(wall * .62, lamp * 2.6, on); }
					vec2 g = abs(fract(q.xz / .6) - .5); c = kind == 1 || kind == 2 ? vec3(.40, .27, .16) * (.75 + .4 * sh(floor(vec2(q.x / .14, q.z / 1.3)))) : vec3(.60, .59, .56) * (1. - .25 * fine * step(.485, max(g.x, g.y)));
				} else {
					vec2 s = t == t3.z ? q.xy : q.zy; c = wall;
					if (kind == 0) { c = shelf(s + 7., wall * .55, fine); if (t == t3.z && abs(s.x - W * .5) < W * .28 && s.y < 2.15) { float f = abs(fract(s.x / .75) - .5); c = shelf(s, vec3(.9), fine) * 1.35; c = mix(c, vec3(.13), step(.455, f)); } }
					else if (kind == 1) { if (t == t3.z) { if (s.y < 1.1) c = vec3(.30, .20, .13); else if (s.y > 1.85 && s.y < 2.5) { float k = floor(s.x / 1.15), f = abs(fract(s.x / 1.15) - .5); if (f < .45) { c = vec3(.07, .065, .06); float ln = step(.4, fract(s.y * 11.)) * step(sh(vec2(floor(s.x * 9.), floor(s.y * 11.))), .6); c = mix(c, vec3(.9, .84, .66), ln * .8 * fine); if (sh(vec2(k, 4.)) > .6) c = mix(c, hue(sh(vec2(k, 8.))) * .6 + .1, .7); } } } }
					else if (kind == 2) { if (s.y > .35 && s.y < 1.75) { float k = floor(s.x / .11); c = mix(hue(sh(vec2(k, 1.))), vec3(.5), .45) * (.35 + .65 * sh(vec2(k, 2.))) * (.7 + .3 * sin(s.x * 57.)); if (s.y < .5 + .35 * sh(vec2(k, 6.))) c = wall * .5; } else if (abs(s.y - 1.8) < .03) c = vec3(.75); }
					else if (kind == 3) { float k = floor(s.x / .95); vec2 f = vec2(fract(s.x / .95) - .5, s.y - 1.6 - .12 * sh(vec2(k, 3.))), r = vec2(.30, .24 + .14 * sh(vec2(k, 4.))); if (sh(vec2(k, 5.)) > .22 && abs(f.x) < r.x && abs(f.y) < r.y) { c = vec3(.12, .10, .09); if (abs(f.x) < r.x - .04 && abs(f.y) < r.y - .05) c = mix(hue(sh(vec2(k, 6.))) * .5 + .2, vec3(.82, .78, .70), smoothstep(-.2, .15, f.y + .12 * sin(f.x * 9. + k))); } else if (s.y < .95) c *= vec3(.62, .52, .44); }
					else { float k = floor(s.x / 1.3); vec2 f = vec2(fract(s.x / 1.3) - .5, s.y - 1.25); if (abs(f.x) < .33 && abs(f.y) < .27) return (hue(sh(vec2(k, 1.))) * .8 + .15) * (.5 + .7 * sh(floor(s * 9.))) * .9; c = wall; }
					shade = .72 + .28 * smoothstep(0., .5, s.y);
				}
				// one row of furniture standing in the middle of the room
				float zf = kind == 0 ? 2.1 : kind == 3 ? 3.1 : 1.5, tz = (zf - p.z) * inv.z; vec3 k = p + d * tz;
				if (tz > 0. && tz < t && k.x > .5 && k.x < W - .5) {
					float cell = fract(k.x / 1.7) - .5, id = floor(k.x / 1.7); vec3 b = vec3(-1.);
					if (kind == 0 && k.y < 1.35 && abs(cell) < .44) b = k.y > 1.3 ? vec3(.7) : shelf(k.xy + 3., vec3(.35), fine);
					else if (kind == 1) { if (abs(k.y - .74) < .025 && abs(cell) < .34) b = vec3(.52, .36, .21); else if (k.y < .74 && abs(cell) < .025) b = vec3(.1); else if (abs(abs(cell) - .40) < .07 && k.y < .9 && k.y > .42) b = mix(vec3(.22, .15, .1), hue(sh(vec2(4.))) * .5, .5); else if (abs(abs(cell) - .40) < .06 && k.y < .42 && abs(abs(abs(cell) - .40) - .05) < .012) b = vec3(.1); }
					else if (kind == 2) { if (sh(vec2(id, 2.)) > .3) { float body = abs(cell) - (k.y > 1.5 ? .055 : k.y > 1.38 ? .03 : k.y > .85 ? .13 - .04 * abs(k.y - 1.3) : .11); if (k.y < 1.7 && k.y > .1 && body < 0.) b = k.y > 1.38 ? vec3(.82, .76, .68) : mix(hue(sh(vec2(id, k.y > .85 ? 5. : 6.))), vec3(.4), .4) * .7; } }
					else if (kind == 3) { if (abs(k.x - W * .5) < W * .3 && k.y < 1.08) b = k.y > 1.03 ? vec3(.75) : vec3(.40, .28, .19); }
					else if (kind == 4) { if (k.y < 1.2 && abs(cell) < .36) { b = vec3(.05); if (k.y > .76 && abs(cell) < .27) return hue(sh(vec2(id, 7.))) * .5 + .12; } }
					if (b.x >= 0.) { c = b; q = k; shade = .85; }
				}
				float fall = kind == 4 ? .35 : .55 + .35 * cos(q.x * 3. + 1.) * cos(q.z * 3.7) * .3 + .3 * q.y / Hh;
				return c * lamp * fall * shade;
			}
			void main() {`)
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				vec3 inside = shopAt(vec3(vSU, 0.), normalize(vSV)); totalEmissiveRadiance = inside * mix(.60, .34, uNight);`);
	};
	return m;
}

// ---------------------------------------------------------------- front doors: a leaf with panels and glass in a deep frame, a small roof and a lamp above
const LEAF = [[0x5a3b26, 0x4a2f1e], [0x2f4238, 0x26362e], [0x6b2a24, 0x59221d], [0x2c3440, 0x232a34], [0x7d8286, 0x6b7074], [0x3a2c22, 0x2d221a]];
export function doorParts(x, z) { // [w, h, d, material, colour, x, y, z] around the foot of the door, z out of the wall
	const h = hash(x, z, 3), [a, b] = LEAF[h % LEAF.length], T = 0xd6d2c8, l = [
		[.13, 2.56, .20, 'concrete', T, -.87, 1.28, .06], [.13, 2.56, .20, 'concrete', T, .87, 1.28, .06], [1.61, .13, .20, 'concrete', T, 0, 2.495, .06],
		[1.6, 2.4, .06, 'leaf', a, 0, 1.22, .0], [2.1, .13, .75, 'concrete', 0xb8b4aa, 0, .065, .40],
		[.028, .5, .028, 'metal', 0xd8dadc, .62, 1.12, .115], [.05, .03, .08, 'metal', 0xd8dadc, .62, 1.34, .07], [.05, .03, .08, 'metal', 0xd8dadc, .62, .90, .07],
		[1.5, .22, .012, 'metal', 0x9a9c9e, 0, .26, .036], [.09, .2, .02, 'leaf', 0x25282a, .87, 1.42, .165], [.06, .05, .012, 'metal', 0x9fb4bc, .87, 1.47, .175],
	];
	if (h & 16) for (const s of [-1, 1]) { l.push([.62, .62, .035, 'leaf', b, s * .37, .74, .035], [.52, .52, .02, 'leaf', a, s * .37, .74, .05], [.62, 1.06, .035, 'leaf', b, s * .37, 1.68, .035], [.5, .94, .02, 'leaf', 0x1b2428, s * .37, 1.68, .048]); } // panels below, glass above
	else { l.push([.34, 1.86, .02, 'leaf', 0x1b2428, -.42, 1.3, .036], [.40, .04, .03, 'metal', 0xb8bcc0, -.42, 2.25, .035], [.40, .04, .03, 'metal', 0xb8bcc0, -.42, .37, .035]); for (let i = 0; i < 5; i++) l.push([.98, .02, .012, 'leaf', b, .26, .5 + i * .42, .033]); }
	if (h & 32) l.push([2.3, .09, 1.0, 'concrete', 0xc4c0b6, 0, 2.86, .5], [2.34, .05, .05, 'metal', 0x8a8e90, 0, 2.86, 1.0]); else l.push([2.0, .05, .8, 'metal', 0x5a6064, 0, 2.84, .42], [.04, .5, .04, 'metal', 0x5a6064, -.92, 2.62, .05], [.04, .5, .04, 'metal', 0x5a6064, .92, 2.62, .05]);
	l.push([.34, .05, .14, 'sign', 0xfff0c8, 0, 2.70, .2]);
	return l;
}
