// How a tuned car looks: paint finishes and patterns, wheels and callipers, stance, underglow, lamps, tailpipe flames, plate, body kit.
// dress(g, V, m) puts it on any vehicle made by makeVehicle(): the player's own (main.js) and other players' (online.js).
// m is the car's entry in S.carMods: { color, kit, look: { fin, pat, c2, rim, rc, cc, low, nc, nm, lamp, flame, smoke, plate, kc, tc } } (kc: colour of the carbon and metal parts, tc: of the tint). Colours are '#rrggbb', the rest numbers.
// Lists only ever grow at the end: a look is saved and sent by the place in its list.
import * as THREE from 'three';
import * as MD from './models.js';
import * as T from './tex.js';
const { Parts } = MD.shapes, V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export const FINISH = [['유광', 0, '깊은 광택'], ['메탈릭', 15000, '햇빛에 반짝이는 금속 가루'], ['펄', 40000, '보는 각도마다 은은한 빛'], ['캔디', 45000, '사탕처럼 투명하고 진한 색'], ['무광', 20000, '반사 없이 묵직하게'], ['새틴', 25000, '비단 같은 반광'], ['크롬', 120000, '거울처럼 비쳐요'], ['카멜레온', 150000, '각도에 따라 두 번째 색으로 변해요'], ['카본', 180000, '진짜처럼 짠 탄소 섬유'], ['별가루', 90000, '밤하늘처럼 굵게 반짝여요']];
export const PATTERN = [['없음', 0], ['두 줄', 10000], ['비스듬한 멋', 10000], ['옆 띠', 12000], ['투톤 지붕', 15000], ['불꽃', 40000], ['청해파', 45000], ['위장', 30000], ['체커', 30000], ['번개', 40000], ['그라데이션', 35000], ['호랑이', 50000]];
export const RIMS = [['순정', 0], ['다섯 살', 8000], ['열 살', 15000], ['갈래 살', 25000], ['그물', 40000], ['터빈', 55000], ['딥 디시', 70000], ['에어로 디스크', 90000], ['꽃살', 120000]];
export const NEON = [['꺼짐', 0], ['계속 켜기', 5000], ['숨쉬기', 15000], ['무지개', 40000], ['달리는 빛', 40000], ['비트', 25000]];
export const RAINBOW = 3; // its place in NEON: the one light that takes no colour
const hex = (v, d = null) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : d, idx = (v, L) => { const n = v | 0; return n > 0 && n < L.length ? n : 0; };
export const cleanPlate = s => String(s ?? '').replace(/[^0-9A-Za-z가-힣 ]/g, '').trim().slice(0, 8).trim();

// ---------------------------------------------------------------- paint
// Patterns are worked out in the shader from the place on the car (metres: x left, y up, z forward), so they fit every model and cost no texture.
export const PATTERN_GLSL = /* glsl */`
	float lkH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
	float lkN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lkH(i), lkH(i + vec2(1., 0.)), f.x), mix(lkH(i + vec2(0., 1.)), lkH(i + vec2(1., 1.)), f.x), f.y); }
	float lkA(float d) { return clamp(d / max(fwidth(d), 1e-5) + .5, 0., 1.); } // a sharp edge at d = 0 that never shimmers
	// x: how much of the second colour, y: a fine line along the edge
	vec2 lkPattern(vec3 p, vec3 car, int k) { // car: half width, height, half length
		float ax = abs(p.x), up = p.y / car.y, z = p.z / car.z, wrap = p.y + (car.x - ax), d = -1., line = 0.;
		if (k == 1) { d = .085 - abs(ax - .15); line = .011 - abs(ax - .265); }
		else if (k == 2) { float x = p.x + p.z * .16; d = max(.14 - abs(x - .3), .022 - abs(x - .08)); line = .009 - abs(x - .02); }
		else if (k == 3) { float side = ax - car.x * .62, y = p.y - car.y * (.43 + .035 * z), w = mix(.085, .018, smoothstep(-1., 1., z)); d = min(side, w - abs(y)); line = min(side, .007 - abs(y + w + .03)); }
		else if (k == 4) { d = up - .715; line = .006 - abs(p.y - car.y * .7); }
		else if (k == 5) { float s = car.z - p.z, n = lkN(vec2(wrap * 5., s * 1.6)), tongue = pow(abs(sin(wrap * 8.5 + n * 2.6)), .8); d = .42 + tongue * (.75 + .7 * lkN(vec2(floor((wrap * 8.5 + n * 2.6) / 3.14159) * 3.7, 2.))) - s; line = .018 - abs(d + .035); }
		else if (k == 6) { vec2 q = vec2(p.z, wrap) / .15; q.y *= 2.; float row = floor(q.y); float best = 9.; for (int i = 0; i < 3; i++) { float r = row - float(i); vec2 c = vec2(floor(q.x + mod(r, 2.) * .5) + .5 - mod(r, 2.) * .5, r); float l = length(vec2(q.x - c.x, (q.y - c.y) * .5)); if (l < .5) { best = l; break; } } float rings = .055 - abs(fract(best * 6.) - .5) * .5 + .06; d = min(rings, (.6 - up) * 4.); d = best > 8. ? -.1 : d; }
		else if (k == 7) { float n = lkN(p.zy * 2.6 + ax * 1.7) * .65 + lkN(p.zy * 6.1 + ax * 3.) * .35; d = (n - .53) * .4; line = (n < .36 ? 1. : 0.) * .02 - .001; }
		else if (k == 8) { vec2 q = vec2(p.z, wrap) / .13, c = floor(q), f = abs(fract(q) - .5); float grow = clamp((-.05 - (c.x + .5) * .13 / car.z) * 1.5, 0., 1.); float on = mod(c.x + c.y, 2.); d = on > .5 ? (grow * .53 - max(f.x, f.y)) * .13 : -.02; }
		else if (k == 9) { float side = ax - car.x * .5, s = (p.z + car.z) / .62, y = p.y - car.y * .46 - (abs(fract(s) - .5) * 2. - .5) * .2 * (1. - .35 * z), w = .052 * (1. - .75 * z * step(0., z)); d = min(side, w - abs(y)); line = min(side, .012 - abs(abs(y) - w - .022)); }
		else if (k == 10) { float g = smoothstep(.75, -.75, z + (lkN(p.zy * 9.) - .5) * .06); return vec2(g, 0.); }
		else if (k == 11) { float n = lkN(vec2(p.z * 2.2, wrap * 3.1)), s = sin(p.z * 8. + n * 4.6 + wrap * 1.6); d = (s - mix(.92, .3, clamp(wrap / (car.y + car.x) * 1.15, 0., 1.))) * .09; }
		return vec2(lkA(d), k == 7 ? step(.001, line) : lkA(line));
	}`;
const PAINT_GLSL = /* glsl */`
	{
		vec3 lp = vLk; vec2 pt = lkPattern(lp, uLkCar, uLkPat); float lfw = length(fwidth(lp)), lnv = saturate(dot(normal, normalize(vViewPosition)));
		if (uLkFin == 7) diffuseColor.rgb = mix(diffuseColor.rgb, uLkC2, smoothstep(.42, .96, 1. - lnv * lnv)); // chameleon
		if (uLkPat > 0) {
			vec3 second = uLkFin == 7 ? mix(uLkC2, diffuse, smoothstep(.3, .95, 1. - lnv)) : uLkC2;
			diffuseColor.rgb = mix(diffuseColor.rgb, second, pt.x); float dark = dot(second, vec3(.3, .6, .1));
			diffuseColor.rgb = mix(diffuseColor.rgb, uLkPat == 7 ? diffuse * .28 : uLkPat == 5 || uLkPat == 9 ? mix(second, vec3(1.), .55) : second, pt.y * (1. - pt.x));
		}
		if (uLkFin == 1 || uLkFin == 2 || uLkFin == 3) { float near = 1. - smoothstep(.0015, .006, lfw); if (near > 0.) { vec3 c = floor(lp * 620.); vec3 j = vec3(lkH(c.xy + c.z), lkH(c.yz + c.x), lkH(c.zx + c.y)) - .5; normal = normalize(normal + j * .16 * near); } } // metal flakes, each lying a little differently
		if (uLkFin == 9) { vec3 c = floor(lp * 150.); float h = lkH(c.xy + c.z * 7.3), near = 1. - smoothstep(.008, .03, lfw); vec3 j = vec3(lkH(c.yz), lkH(c.zx), lkH(c.xy)) - .5; if (h > .86) { normal = normalize(normal + j * .75 * near); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .4 + vec3(.75), near * (h - .86) * 6.); roughnessFactor = .14; metalnessFactor = 1.; } }
		if (uLkFin == 8) { // carbon: a 2/2 twill, laid flat on whichever side the panel faces
			vec3 fn = abs(normalize(cross(dFdx(lp), dFdy(lp)))); vec2 q = (fn.y > fn.x && fn.y > fn.z ? lp.xz : fn.x > fn.z ? lp.zy : lp.xy) / .011; vec2 c = floor(q), f = fract(q);
			float over = step(mod(c.x + c.y, 4.), 1.5), t = over > .5 ? f.x : f.y, near = 1. - smoothstep(.002, .010, lfw), round = sin(t * PI);
			float weave = mix(.5, (over > .5 ? .72 : .3) * (.55 + .45 * round), near); diffuseColor.rgb *= weave; roughnessFactor = mix(.42, over > .5 ? .3 : .52, near);
		}
	}`;
const cache = new Map();
function paintOf(color, L, V) {
	const fin = idx(L.fin, FINISH), pat = V.bike ? 0 : idx(L.pat, PATTERN), c2 = hex(L.c2, '#f2f2f0'); if (!fin && !pat) return MD.paint(color);
	const key = [color, fin, pat, pat || fin === 7 ? c2 : '', V.W, V.H, V.L].join(); let m = cache.get(key); if (m) return m;
	const P = [{}, { metalness: .88, roughness: .34 }, { metalness: .35, roughness: .3, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 420] }, { metalness: .95, roughness: .2, envMapIntensity: 1.5 }, { metalness: .15, roughness: .82, clearcoat: 0, envMapIntensity: .7 }, { metalness: .5, roughness: .5, clearcoat: .25, clearcoatRoughness: .4 }, { metalness: 1, roughness: .03, envMapIntensity: 1.6 }, { metalness: .8, roughness: .26 }, { metalness: .4, roughness: .4 }, { metalness: .6, roughness: .32 }][fin];
	m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), metalness: .55, roughness: .32, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.2, ...P });
	const U = { uLkC2: { value: new THREE.Color(c2) }, uLkCar: { value: new V3(V.W / 2, V.H, V.L / 2) }, uLkPat: { value: pat }, uLkFin: { value: fin } };
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, U); // aLk: the place on the car, for parts that are not drawn in the body's own space (doors); w tells it from the empty value
		s.vertexShader = 'attribute vec4 aLk;\nvarying vec3 vLk;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n	vLk = aLk.w > 1.5 ? aLk.xyz : position;');
		s.fragmentShader = 'varying vec3 vLk; uniform vec3 uLkC2, uLkCar; uniform int uLkPat, uLkFin;\n' + s.fragmentShader.replace('#include <common>', '#include <common>\n' + PATTERN_GLSL).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + PAINT_GLSL);
	};
	m.customProgramCacheKey = () => 'car-look'; m.name = 'tuned paint'; m.userData.look = U; cache.set(key, m); return m;
}
// tells a mesh's points where on the car they are. M: from the mesh to the body
export function place(geo, M) {
	if (geo.attributes.aLk) return; const P = geo.attributes.position, d = new Float32Array(P.count * 4), v = new V3();
	for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); d.set([v.x, v.y, v.z, 2], i * 4); } geo.setAttribute('aLk', new THREE.BufferAttribute(d, 4));
}

// ---------------------------------------------------------------- wheels. Made in the wheel's own space: the axle along x, +x outwards; scaled to the tyre they replace
const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2); // [radius, x]
// a spoke from radius a to b, wide wa to wb, its face at x xa to xb, t thick; twist: how far (radians) it leans round the wheel on the way out
function spoke(a, b, wa, wb, xa, xb, t, turn = 0, twist = 0, belly = 0) {
	const g = new THREE.BoxGeometry(1, 1, 1, 2, 7, 2), P = g.attributes.position;
	for (let i = 0; i < P.count; i++) {
		const k = P.getY(i) + .5, s = P.getZ(i) * 2, out = P.getX(i) + .5, r = a + (b - a) * k, w = (wa + (wb - wa) * k) / 2 * (1 - .28 * out * out), x = xa + (xb - xa) * k + belly * Math.sin(k * Math.PI) - t * (1 - out) + (out > .9 ? -.12 * t * s * s : 0), q = turn + twist * k + Math.atan2(s * w, r), l = Math.hypot(r, s * w);
		P.setXYZ(i, x, Math.cos(q) * l, Math.sin(q) * l);
	}
	g.computeVertexNormals(); return g;
}
const rimCache = new Map(), TAU = Math.PI * 2;
function wheelParts(style, R, W) {
	const key = [style, R.toFixed(3), W.toFixed(3)].join(); if (rimCache.has(key)) return rimCache.get(key);
	const p = new Parts(), h = W / 2, r = R * .775, face = h * .72, deep = style === 6;
	// tyre: rounded shoulders, a bulging sidewall and three grooves round the tread
	const tread = []; for (const [x, d] of [[-.74, 0], [-.5, 0], [-.47, 1], [-.37, 1], [-.34, 0], [-.07, 0], [-.05, 1], [.05, 1], [.07, 0], [.34, 0], [.37, 1], [.47, 1], [.5, 0], [.74, 0]]) tread.push([R - d * .009, x * h]);
	p.add('tyre', lathe([[r * .99, -h * .78], [r * 1.03, -h * .95], [(r + R) / 2, -h * 1.02], [R * .975, -h * .9], ...tread, [R * .975, h * .9], [(r + R) / 2, h * 1.02], [r * 1.03, h * .95], [r * .99, h * .78]], 56));
	// barrel and lip
	p.add('rim', lathe([[r * .97, h * .5], [r * .985, h * .8], [r * 1.02, h * .93], [r * 1.0, h * .97], [r * .95, h * .9], [r * .93, deep ? -h * .15 : h * .55], [r * .9, -h * .7], [r * 1.0, -h * .8]], 56));
	p.add('dark', lathe([[r * .88, -h * .72], [r * .89, h * .3], [r * .92, h * .5]], 40));
	const hub = r * .2, x0 = deep ? -h * .05 : face - .012, x1 = deep ? h * .02 : face, T_ = Math.min(.04, W * .17), spokes = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); }, out = r * .955;
	if (style === 1) spokes(5, q => { p.add('rim', spoke(hub * .7, out, r * .3, r * .2, x0, x1, T_, q, 0, -.006)); p.add('dark', spoke(hub * 1.6, out * .8, r * .05, r * .03, x0 + .002, x1 + .0005, .004, q, 0, -.006)); });
	else if (style === 2) spokes(10, q => p.add('rim', spoke(hub * .7, out, r * .1, r * .07, x0, x1, T_, q, 0, -.004)));
	else if (style === 3) spokes(5, q => { p.add('rim', spoke(hub * .7, r * .56, r * .2, r * .17, x0, (x0 + x1) / 2, T_, q)); for (const s of [-1, 1]) p.add('rim', spoke(r * .5, out, r * .1, r * .08, (x0 + x1) / 2, x1, T_ * .9, q + s * .06, s * .24)); });
	else if (style === 4) { spokes(12, q => { for (const s of [-1, 1]) p.add('rim', spoke(hub, out, r * .055, r * .045, x0, x1, T_ * .8, q, s * .52)); }); spokes(24, q => p.add('bolt', new THREE.CylinderGeometry(r * .013, r * .013, .01, 6).rotateZ(Math.PI / 2).translate(h * .93, Math.cos(q) * r * .975, Math.sin(q) * r * .975))); }
	else if (style === 5) spokes(15, q => p.add('rim', spoke(hub * .8, out, r * .12, r * .15, x0 + .004, x1, T_ * .55, q, .55)));
	else if (style === 6) { spokes(5, q => p.add('rim', spoke(hub * .7, r * .93, r * .26, r * .22, x0, x1, T_, q))); spokes(30, q => p.add('bolt', new THREE.CylinderGeometry(r * .012, r * .012, .012, 6).rotateZ(Math.PI / 2).translate(h * .955, Math.cos(q) * r * .985, Math.sin(q) * r * .985))); }
	else if (style === 7) { p.add('rim', lathe([[hub * .8, x0], [r * .55, x0 + .008], [r * .6, x0 + .006]], 48)); p.add('rim', lathe([[r * .84, x1 + .002], [r * .96, x1]], 48)); spokes(10, q => p.add('rim', spoke(r * .58, r * .86, r * .235, r * .33, x0 + .006, x1 + .002, .012, q))); }
	else { spokes(8, q => { const g = new THREE.TorusGeometry(r * .185, r * .036, 8, 26); g.scale(1, 1.9, .8).rotateY(Math.PI / 2).translate(x1 - .014, r * .56, 0).rotateX(q); p.add('rim', g); p.add('rim', spoke(r * .28, r * .84, r * .035, r * .035, x1 - .014, x1 - .012, .012, q)); p.add('rim', spoke(r * .86, out, r * .06, r * .1, x1 - .014, x1, .02, q)); }); p.add('rim', new THREE.TorusGeometry(r * .27, r * .035, 8, 32).rotateY(Math.PI / 2).translate(x1 - .012, 0, 0)); }
	// hub: cap, bolts
	const hx = style === 8 ? x1 - .012 : x0; p.add('rim', lathe([[0, hx + .012], [hub * .55, hx + .011], [hub * .62, hx + .004], [hub * 1.05, hx + .002], [hub * 1.1, hx - T_]], 28)); p.add('dark', lathe([[0, hx + .0135], [hub * .4, hx + .013], [hub * .42, hx + .011]], 20));
	spokes(5, q => p.add('bolt', new THREE.CylinderGeometry(hub * .1, hub * .1, .012, 6).rotateZ(Math.PI / 2).translate(hx + .005, Math.cos(q + .6) * hub * .82, Math.sin(q + .6) * hub * .82)));
	const spin = p.build(), f = new Parts(), d = r * .8, dx = -h * .12;
	// what stands still behind it: calliper; the disc turns, but looks the same all round
	f.add('disc', lathe([[d * .55, dx + .012], [d, dx + .012], [d, dx - .012], [d * .55, dx - .012]], 48)); f.add('dark', lathe([[0, dx + .03], [d * .5, dx + .028], [d * .56, dx + .012]], 32));
	{ const s = new THREE.Shape(), a0 = -.52, a1 = .52, n = 12; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, q = d * 1.09; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n, q = d * .68; s.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
		const g = new THREE.ExtrudeGeometry(s, { depth: .052, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -.026).rotateY(Math.PI / 2).rotateX(-.5); g.translate(dx + .004, 0, 0); g.rotateX(Math.PI / 2); f.add('cal', g); }
	const res = { spin, fix: f.build() }; rimCache.set(key, res); return res;
}
let WM = null; const metal = new Map(), calM = new Map();
function wheelMats() { return WM ||= { tyre: new THREE.MeshStandardMaterial({ color: 0x131314, roughness: .9 }), dark: new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: .5, roughness: .55 }), bolt: new THREE.MeshStandardMaterial({ color: 0xd0d3d8, metalness: 1, roughness: .22 }), disc: new THREE.MeshStandardMaterial({ color: 0x8c8f94, metalness: 1, roughness: .34 }) }; }
const rimMat = c => { if (!metal.has(c)) metal.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: .92, roughness: .24, clearcoat: .6, clearcoatRoughness: .1, side: THREE.DoubleSide })); return metal.get(c); };
const calMat = c => { if (!calM.has(c)) calM.set(c, new THREE.MeshPhysicalMaterial({ color: c, metalness: .2, roughness: .3, clearcoat: 1 })); return calM.get(c); };
const box3 = new THREE.Box3(), inv = new THREE.Matrix4(), mat4 = new THREE.Matrix4();
function wheels(u, V, L) {
	const style = idx(L.rim, RIMS), cal = hex(L.cc); if (V.bike) return;
	for (const w of u.wheels) {
		if (w.mine) { w.mine.forEach(o => o.removeFromParent()); w.mine = null; if (w.hidReal === u.real) for (const o of w.hidden) o.visible = true; w.hidden = null; }
		if (!style && !cal) continue;
		// size of the wheel that is there now
		if (!w.size || w.sizeOf !== u.real) { box3.makeEmpty(); const at = w.spin.rotation.x; w.spin.rotation.x = 0; w.spin.updateWorldMatrix(true, true); inv.copy(w.spin.matrixWorld).invert(); w.spin.traverse(o => { if (o.isMesh && o.visible) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); box3.union(o.geometry.boundingBox.clone().applyMatrix4(mat4.multiplyMatrices(inv, o.matrixWorld))); } }); w.spin.rotation.x = at; w.size = box3.isEmpty() ? [V.wr, .24, 0] : [clamp((box3.max.y - box3.min.y) / 2, .2, .7), clamp(box3.max.x - box3.min.x, .12, .42), (box3.max.x + box3.min.x) / 2]; w.sizeOf = u.real; }
		const [R, W, cx] = w.size, P = wheelParts(style || 1, R, W), m = wheelMats(), side = w.pivot.position.x < 0 ? -1 : 1, rim = rimMat(hex(L.rc, '#c4c8ce'));
		const build = (set, only) => { const g = new THREE.Group(); g.name = 'tuned wheel'; for (const k in set) { if (only && !only.includes(k)) continue; const o = new THREE.Mesh(set[k], k === 'rim' ? rim : k === 'cal' ? calMat(cal || '#b01818') : m[k]); o.castShadow = k === 'tyre' || k === 'rim'; o.receiveShadow = true; g.add(o); } g.position.x = cx; g.scale.x = side; return g; };
		w.hidden = [...(style ? w.spin.children : []), ...w.pivot.children.filter(o => o !== w.spin)].filter(o => o.visible); for (const o of w.hidden) o.visible = false; w.hidReal = u.real;
		const fix = build(P.fix); if (/^(hatch|suv)$/.test(V.real)) { const o = fix.children.find(q => q.geometry === P.fix.cal); o.rotation.x = 2.14; o.position.x = .014; o.scale.set(1.2, .92, .92); } // these two models have a calliper drawn into the body: ours goes over it
		w.mine = [fix]; w.pivot.add(fix); if (style) { const g = build(P.spin); w.mine.push(g); w.spin.add(g); }
	}
}

// ---------------------------------------------------------------- light under the car: one flat sheet on the road
export const time = { value: 0 }, dusk = { value: 0 }; // set once a frame by main.js
const glowMats = new Map();
function glow(u, g, V, L) {
	if (u.neon) { u.neon.removeFromParent(); u.neon = null; } const mode = idx(L.nm, NEON); if (!mode || V.bike) return;
	const c = hex(L.nc, '#2aa8ff'), key = [mode, c, V.W, V.L].join(); let m = glowMats.get(key);
	if (!m) glowMats.set(key, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: time, uDusk: dusk, uC: { value: new THREE.Color(c) }, uHalf: { value: new THREE.Vector2(V.W / 2 - .12, V.L / 2 - .2) }, uMode: { value: mode } },
		vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
		fragmentShader: `varying vec2 vP; uniform float uT, uDusk; uniform vec3 uC; uniform vec2 uHalf; uniform int uMode;
			void main() {
				vec2 q = abs(vP) - uHalf + .22; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .22; // distance to the outline of the car
				float a = exp(-max(d, 0.) * 5.2) * smoothstep(.62, .2, d) * mix(.55, 1., smoothstep(-.5, -.02, d)) + exp(-abs(d + .06) * 42.) * .9; // soft pool, and the tube itself
				float round = atan(vP.x / uHalf.x, vP.y / uHalf.y) / 6.28318 + .5; vec3 c = uC;
				if (uMode == 2) a *= .25 + .75 * pow(.5 + .5 * sin(uT * 2.1), 1.5);
				else if (uMode == 3) c = clamp(abs(mod((round + uT * .12) * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
				else if (uMode == 4) a *= .12 + 1.5 * pow(fract(round * 2. - uT * .7), 4.);
				else if (uMode == 5) { float b = fract(uT * 2.); a *= .2 + 1.2 * exp(-b * 5.) + (step(.5, fract(uT * .5)) * .5 * exp(-fract(uT * 4.) * 6.)); }
				gl_FragColor = vec4(c * a * mix(.7, 1.9, uDusk), 1.);
			}` }));
	const o = new THREE.Mesh(new THREE.PlaneGeometry(V.W + 1.2, V.L + 1.1), m); o.rotation.x = -Math.PI / 2; o.position.y = .035; o.renderOrder = 2; o.name = 'neon'; o.userData.noFar = o.userData.noDent = true; g.add(o); u.neon = o;
}

// ---------------------------------------------------------------- everything together
export function dress(g, V, m = {}) {
	const u = g.userData, L = m.look || {}, kit = { ...(m.kit || {}) }; if (!u.body || V.light) return;
	// paint
	const color = hex(m.color) || (L.fin || L.pat || u.color0 ? '#' + (u.color0 ||= u.bodyMat.color.clone()).getHexString() : null);
	if (color) {
		u.color0 ||= u.bodyMat.color.clone(); const from = u.bodyMat, to = paintOf(color, L, V);
		if (to.userData.look) { // parts that hang in a frame of their own
			u.body.updateWorldMatrix(true, true); inv.copy(u.body.matrixWorld).invert();
			if (!u.cabI) u.body.traverse(o => { if (o.isMesh && o.material === from && o.visible) { mat4.multiplyMatrices(inv, o.matrixWorld); const e = mat4.elements; if (Math.abs(e[0] - 1) + Math.abs(e[5] - 1) + Math.abs(e[10] - 1) + Math.abs(e[12]) + Math.abs(e[13]) + Math.abs(e[14]) > .01) place(o.geometry, mat4); } });
		}
		if (to !== from) { g.traverse(o => { if (o.isMesh && o.material === from) o.material = to; }); u.bodyMat = to; }
	}
	// body kit, wide track and window tint
	if (L.nm) delete kit.glow; if (u.kitG) { u.kitG.removeFromParent(); u.kitG = null; }
	const k = MD.buildKit(u.type, kit, u.bodyMat, hex(L.kc), V); if (k) { u.body.add(k); u.kitG = k; } u.kitKey = JSON.stringify(kit);
	for (const w of u.wheels) { w.x0 ??= w.pivot.position.x; w.pivot.position.x = w.x0 + (kit.wide ? Math.sign(w.x0) * MD.WIDE_TRACK : 0); }
	const glass = MD.mats().glass;
	u.body.traverse(o => {
		if (!o.isMesh) return;
		o.userData.glass0 ??= (o.material === glass || (o.material.transparent && /glass|window/i.test(o.material.name || ''))) ? o.material : null;
		if (o.userData.glass0) o.material = MD.tinted(o.userData.glass0, kit.tint | 0, hex(L.tc));
	});
	wheels(u, V, L); glow(u, g, V, L);
	// stance: closer to the road, the wheels leaning in
	if (!V.bike) { const n = clamp(L.low | 0, 0, 5); u.low = n * (V.low ? .006 : .013); u.body.position.y = -u.low; for (const w of u.wheels) w.pivot.rotation.z = Math.sign(w.pivot.position.x) * n * .011; }
	if (hex(L.lamp)) { u.lampCol = L.lamp; u.head.emissive.set(L.lamp); } else if (u.lampCol) { u.lampCol = null; u.head.emissive.set(0xfff3d6); }
	u.smokeCol = hex(L.smoke) ? new THREE.Color(L.smoke).getHex() : null;
	u.flame = hex(L.flame) ? new THREE.Color(L.flame).multiplyScalar(2.4) : null; u.pipesAt = u.flame && !V.bike ? kit.exhaust || !u.cabI?.pipes ? tailpipes(V, kit) : u.cabI.pipes : null;
	const plate = cleanPlate(L.plate); if (u.plateMat && (plate || u.plate0)) { u.plate0 ||= u.plateMat.map; u.plateMat.map = plate ? T.plateTexture(plate) : u.plate0; u.plateMat.needsUpdate = true; }
}
function tailpipes(V, kit) { const f = MD.kitFit.pipes?.(V, kit); return f || (kit.exhaust === 2 ? [-.42, -.31, .31, .42] : [-.36, .36]).map(x => [x * V.W / 1.86, .3, -V.L / 2 - .02]); }
export const smokeOf = c => c.obj.userData.smokeCol ?? 0xdddddd;

// ---------------------------------------------------------------- how a car looks, in a few letters for other players: numbers in base 36, one digit for each part of the kit, colours, plate
const NUM = [['fin', FINISH], ['pat', PATTERN], ['rim', RIMS], ['nm', NEON]], COL = ['c2', 'rc', 'cc', 'nc', 'lamp', 'kc', 'tc'], KITS = Object.keys(MD.KIT);
export function pack(m) {
	const L = m?.look || {}, k = m?.kit || {}; const a = NUM.map(([id, list]) => idx(L[id], list).toString(36)).join('') + clamp(L.low | 0, 0, 5) + KITS.map(id => clamp(k[id] | 0, 0, 9)).join('');
	const c = COL.map(id => (hex(L[id]) || '').slice(1)).join('.'), p = cleanPlate(L.plate); return /[^0]/.test(a) || /[^.]/.test(c) || p ? [a, c, p].join('_') : undefined;
}
export function unpack(s, color) { // whatever arrives, only values that exist come out
	const m = { color, look: {}, kit: {} }; if (typeof s !== 'string' || s.length > 90) return m; const [a = '', c = '', p = ''] = s.split('_');
	NUM.forEach(([id, list], i) => { m.look[id] = idx(parseInt(a[i], 36), list); }); m.look.low = clamp(+a[4] || 0, 0, 5); KITS.forEach((id, i) => { const n = +a[5 + i] || 0; if (MD.KIT[id].opts[n]) m.kit[id] = n; });
	c.split('.').forEach((v, i) => { if (COL[i] && hex('#' + v)) m.look[COL[i]] = '#' + v.toLowerCase(); }); m.look.plate = cleanPlate(p); return m;
}
