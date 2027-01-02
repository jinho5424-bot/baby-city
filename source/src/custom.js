// The player's own look: body and face shape, and things worn on the head. Colours are AS.wear (looks.js).
// Shape is built into the body once, by changing the rig's own bind matrices: every movement, blink and fall then works on top of it,
// and it costs nothing per frame.
import * as THREE from 'three';
import { wearOnBack } from './armor.js';
import { fluffy } from './xmaskit.js';

// each slider runs from -1 to 1, 0 = as the body was made
export const SHAPES = [
	['tall', '키'], ['fat', '살집'], ['chest', '가슴·어깨'], ['arms', '팔 근육'], ['belly', '배'], ['legs', '다리 굵기'], ['head', '머리 크기'],
	['face', '얼굴 너비'], ['jaw', '턱 길이'], ['cheek', '볼살'], ['nose', '코 크기'], ['noseup', '코 높이'], ['eyes', '눈 크기'], ['brow', '눈썹 높이'], ['mouth', '입 크기'],
];
export const SHAPE_BODY = 7; // the first seven are the body, the rest the face
const V3 = THREE.Vector3, M4 = THREE.Matrix4, clamp1 = v => Math.max(-1, Math.min(1, +v || 0)), clampS = v => Math.max(-1, Math.min(1.4, +v || 0)); // clampS: food and training go past the end of the sliders (body.js)

// what is measured once per body model, in its own rest pose (metres, Y up)
const rest = new WeakMap();
export function restOf(src) {
	let r = rest.get(src); if (r) return r;
	const keep = src.parent; src.parent = null; src.updateMatrixWorld(true);
	const W = {}, inv = {}; let meshes = [];
	src.traverse(o => { if (/^Bip01/.test(o.name)) { const n = o.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' '); W[n] = o.matrixWorld.clone(); inv[n] = W[n].clone().invert(); } if (o.isSkinnedMesh) meshes.push(o); });
	const at = n => new V3().setFromMatrixPosition(W[n]), eyes = [at('LEye'), at('REye')], head = at('Head'), fwd = Math.sign(eyes[0].z - head.z) || 1;
	// the skull and the hair, sliced by height, for hats and glasses
	const hi = eyes[0].y, slices = []; for (let i = 0; i < 16; i++) slices.push({ x: 0, z0: 9, z1: -9 });
	let top = hi, ear = .07, front = 0; const v = new V3(), m = new M4();
	for (const o of meshes) {
		const I = o.geometry.attributes.skinIndex, Q = o.geometry.attributes.skinWeight, P = o.geometry.attributes.position, S = o.skeleton, faceB = new Set(S.bones.map((b, i) => b.name.replace(/_/g, ' ') === 'Bip01 Head' || b.parent && b.parent.name.replace(/_/g, ' ') === 'Bip01 Head' ? i : -1));
		const isHair = [].concat(o.material).some(q => /hair|opacity/i.test(q.name) && !/head|body/i.test(q.name));
		for (let i = 0; i < P.count; i++) {
			const b = I.getX(i); if (!faceB.has(b) || Q.getX(i) < .5) continue;
			v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).applyMatrix4(m.multiplyMatrices(S.bones[b].matrixWorld, S.boneInverses[b]));
			const z = (v.z - head.z) * fwd, x = Math.abs(v.x - head.x);
			if (isHair) continue;
			top = Math.max(top, v.y); const k = Math.floor((v.y - hi) / .01) + 2; if (k >= 0 && k < 16) { const s = slices[k]; s.x = Math.max(s.x, x); s.z0 = Math.min(s.z0, z); s.z1 = Math.max(s.z1, z); }
			if (Math.abs(v.y - hi) < .012) { ear = Math.max(ear, x); if (x < .05) front = Math.max(front, z); }
		}
	}
	src.parent = keep;
	r = { W, inv, at, head, fwd, eyeY: hi, eyeX: Math.abs(eyes[0].x - head.x), eyeZ: (eyes[0].z - head.z) * fwd, top, ear, front, slices };
	rest.set(src, r); return r;
}

const about = (p, sx, sy, sz, tx = 0, ty = 0, tz = 0) => new M4().makeTranslation(p.x + tx, p.y + ty, p.z + tz).scale(new V3(sx, sy, sz)).multiply(new M4().makeTranslation(-p.x, -p.y, -p.z));
const along = (r, n, f) => r.W[n].clone().multiply(new M4().makeScale(1, f, f)).multiply(r.inv[n]); // thicker, same length: x runs along a Biped bone
export function shape(h, s = {}) {
	const R = h.userData.rig; if (!R) return;
	const g = k => clampS(s[k]), key = SHAPES.map(([k]) => g(k).toFixed(2)).join(); if (R.shapeKey === key) return; R.shapeKey = key;
	const r = restOf(R.src), M = {}, fat = g('fat'), at = r.at, F = r.fwd;
	h.scale.setScalar(1 + g('tall') * .1);
	const bw = 1 + fat * (fat > 0 ? .34 : .16), belly = g('belly') * (g('belly') > 0 ? .5 : .2) + (fat > 0 ? fat * .22 : fat * .05), ch = 1 + g('chest') * .2;
	const torso = (n, x, z) => { const p = at(n); p.x = r.head.x; M[n] = about(p, x, 1, z); };
	torso('Pelvis', bw, bw); torso('Spine', bw, bw + belly); torso('Spine1', (bw + ch - 1), (bw + belly * .7)); torso('Spine2', (bw - 1) * .7 + ch, (bw - 1) * .8 + ch);
	const limb = 1 + fat * (fat > 0 ? .28 : .16), arm = limb + g('arms') * (g('arms') > 0 ? .5 : .22), leg = limb + g('legs') * (g('legs') > 0 ? .36 : .2);
	for (const S of ['L', 'R']) {
		M[S + ' Clavicle'] = M.Spine2; M[S + ' UpperArm'] = along(r, S + ' UpperArm', arm); M[S + ' Forearm'] = along(r, S + ' Forearm', 1 + (arm - 1) * .7);
		M[S + ' Thigh'] = along(r, S + ' Thigh', leg); M[S + ' Calf'] = along(r, S + ' Calf', 1 + (leg - 1) * .75);
	}
	const hd = 1 + g('head') * .12; M.Neck = along(r, 'Neck', 1 + fat * .16 + g('arms') * .08);
	const H = about(r.head, hd, hd, hd); M.Head = H; R.headK = hd;
	const wide = 1 + g('face') * .09, face = new M4().multiplyMatrices(H, about(r.head, wide, 1, 1)); // every face bone goes with the head, then does its own bit
	M.Head = face; R.faceW = wide;
	const eye = 1 + g('eyes') * .22, nose = 1 + g('nose') * .4, mouth = 1 + g('mouth') * .22, lip = at('MUpperLip'); lip.y = (lip.y + at('MBottomLip').y) / 2; lip.x = r.head.x;
	for (const n in r.W) {
		if (M[n] || n === '' || /^(L|R) /.test(n) || /^(Spine\d?|Pelvis|Neck)$/.test(n)) continue;
		let own = null; const side = Math.sign(at(n).x - r.head.x);
		if (/^(L|R)Eye/.test(n)) own = about(at(n[0] + 'Eye'), eye, eye, eye);
		else if (/Eyebrow/.test(n)) own = about(at(n), 1, 1, 1, 0, g('brow') * .0045);
		else if (n === 'MNose') own = about(at(n), nose, 1 + g('nose') * .12, 1 + g('nose') * .15 + g('noseup') * .3, 0, 0, F * g('noseup') * .003);
		else if (n === 'MJaw') own = about(new V3(r.head.x, lip.y - .006, at(n).z), 1 + g('cheek') * .05, 1 + g('jaw') * .3, 1);
		else if (/Masseter/.test(n)) own = about(at(n), 1, 1, 1, side * g('cheek') * .01, -g('jaw') * .002, 0);
		else if (/Cheek/.test(n)) own = about(at(n), 1, 1, 1, side * g('cheek') * .008, 0, F * g('cheek') * .006);
		else if (/Mouth|Lip|lip|Caninus/.test(n)) own = about(lip, mouth, mouth, 1, 0, 0, 0);
		M[n] = own ? new M4().multiplyMatrices(face, own) : face;
	}
	const done = new Set();
	R.av.traverse(o => {
		const S = o.isSkinnedMesh && o.skeleton; if (!S || done.has(S)) return; done.add(S);
		S.plainInverses ||= S.boneInverses;
		S.boneInverses = S.bones.map((b, i) => { const n = b.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' '), m = M[n]; return m && n ? r.inv[n].clone().multiply(m).multiply(r.W[n]).multiply(S.plainInverses[i]) : S.plainInverses[i]; });
	});
	fit(h);
}

// ---------------------------------------------------------------- worn on the head
const std = o => { const m = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide, ...o }); m.userData.dye = o.color === DYE; return m; }, DYE = '#fefefe', built = new WeakMap();
function item(src, D, d, col) { // geometry is made once per body and thing; only the coloured material is a copy
	let B = built.get(src); if (!B) built.set(src, B = {}); const t = B[d[0]] ||= d[2](D, DYE), o = t.clone(true); let m = null;
	o.traverse(q => { if (q.isMesh && q.material.userData.dye) { if (!m || m.from !== q.material) { const c = q.material.clone(); c.from = q.material; c.color.set(col); m = c; } q.material = m; } }); return o;
}
let weave = null;
function weaveTex() { // knitted or woven surface, shared
	if (weave) return weave; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 64, 64);
	for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) { g.strokeStyle = '#d8d8d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 7); g.lineTo(x + 8, y); g.stroke(); }
	weave = new THREE.CanvasTexture(c); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; return weave;
}
// a cap that follows the skull: from height y0 (metres above the eyes) to the crown
function dome(D, y0, o = {}) {
	const { grow = .008, flat = 0, tall = 0, n = 36, m = 14, tip = 0 } = o, pos = [], uv = [], idx = [], H = D.top - D.eyeY + grow + tall;
	for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
		const t = j / m, a = i / n * Math.PI * 2, e = Math.pow(1 - Math.pow(t, 2.6 + flat * 5), 1 / 2.2), y = y0(a) + (H - y0(a)) * t, k = t === 1 ? 0 : e;
		pos.push(Math.sin(a) * (D.rx + grow) * k, y, D.cz + Math.cos(a) * (D.rz + grow) * k + tip * t); uv.push(i / n * 14, t * 7);
	}
	for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a flat brim between two ellipses; f(angle) = how far it reaches out, drop(angle) = how far the edge hangs down
function brim(D, y, f, drop, grow = .008, n = 48) {
	const pos = [], idx = [];
	for (let q = 0; q < 2; q++) for (let j = 0; j <= 5; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, t = j / 5, w = f(a) * t; pos.push(Math.sin(a) * (D.rx + grow + w), y(a) - drop(a) * t * t - q * .0035, D.cz + Math.cos(a) * (D.rz + grow + w)); }
	for (let q = 0; q < 2; q++) for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) { const a = q * 6 * (n + 1) + j * (n + 1) + i, b = a + n + 1; q ? idx.push(a, a + 1, b, a + 1, b + 1, b) : idx.push(a, b, a + 1, a + 1, b, b + 1); }
	const e = 5 * (n + 1), k = 6 * (n + 1); for (let i = 0; i < n; i++) idx.push(e + i, e + k + i, e + i + 1, e + i + 1, e + k + i, e + k + i + 1);
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const tube = (pts, r, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), n, r, 8);
const front = a => Math.max(0, Math.cos(a)); // 1 at the forehead, 0 from the ears back
function specs(D, col, lens, square, out) { // out: the outline of a lens, angle to [x, y], for shapes that are not round or square
	const g = new THREE.Group(), fm = std({ color: col, roughness: .3, metalness: square ? 0 : .8 }), lm = new THREE.MeshPhysicalMaterial({ color: lens.c, roughness: .04, transparent: true, opacity: lens.o, metalness: .1, side: THREE.DoubleSide }), z = D.front + .006, w = square ? .029 : .024, hh = square ? .021 : .023, rim = square ? .0022 : .0012;
	for (const s of [-1, 1]) {
		const P = [], sh = new THREE.Shape(); for (let i = 0, n = out ? 40 : 28; i <= n; i++) { const a = i / n * Math.PI * 2, e = square ? .55 : 1, c = Math.cos(a), q = Math.sin(a), [x, y] = out ? out(a, w) : [Math.sign(c) * Math.abs(c) ** e * w, Math.sign(q) * Math.abs(q) ** e * hh]; if (i < n) P.push(new V3(x, y, 0)); i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
		const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true, 'catmullrom', out ? .05 : .5), out ? 80 : 56, rim, 6, true), fm), new THREE.Mesh(new THREE.ShapeGeometry(sh), lm));
		o.position.set(s * Math.max(D.eyeX, w + .006), -.003, z); o.rotation.y = s * .12; g.add(o);
		const x1 = s * (Math.max(D.eyeX, w + .006) + w), x2 = s * (D.ear + .002); g.add(new THREE.Mesh(tube([[x1, .004, z - .003], [x1 + (x2 - x1) * .3, .004, z - (z - D.cz) * .3], [x1 + (x2 - x1) * .72, .003, z - (z - D.cz) * .7], [x2, .001, D.cz + .012], [x2 * .98, -.022, D.cz - .012]], square ? .0024 : .0014), fm));
	}
	g.add(new THREE.Mesh(tube([[-.009, .003, z + .001], [0, .007, z + .003], [.009, .003, z + .001]], rim * 1.1, 10), fm)); return g;
}
export const HATS = [
	['cap', '야구 모자', (D, c) => { const m = std({ color: c, bumpMap: weaveTex(), bumpScale: .4 }), y = a => .042 - .012 * (1 - front(a)), g = new THREE.Group(); g.add(new THREE.Mesh(dome(D, y, { grow: .011 }), m), new THREE.Mesh(brim(D, y, a => .075 * Math.sqrt(Math.max(0, 1 - (1 - Math.cos(a)) / .42)), a => .006 + Math.sin(a) ** 2 * .035, .011), m)); const b = new THREE.Mesh(new THREE.SphereGeometry(.007, 10, 8), m); b.position.set(0, D.top - D.eyeY + .011, D.cz); g.add(b); return g; }],
	['back', '뒤로 쓴 모자', (D, c) => { const g = HATS[0][2](D, c), o = new THREE.Group(); g.position.z = 2 * D.cz; g.scale.set(1, 1, -1); g.traverse(q => { if (q.isMesh) q.material.side = THREE.DoubleSide; }); o.add(g); return o; }],
	['beanie', '비니', (D, c) => { const m = std({ color: c, bumpMap: weaveTex(), bumpScale: 1.6, roughness: 1 }), y = a => .03 - .035 * (1 - front(a)), g = new THREE.Group(); g.add(new THREE.Mesh(dome(D, y, { grow: .012, tall: .018, tip: -.012 }), m), new THREE.Mesh(cuff(D, y, .035, .017), m)); return g; }],
	['bucket', '벙거지', (D, c) => { const m = std({ color: c, bumpMap: weaveTex(), bumpScale: .5 }), y = () => .045, g = new THREE.Group(); g.add(new THREE.Mesh(dome(D, y, { grow: .014, flat: .35 }), m), new THREE.Mesh(brim(D, y, () => .042, () => .03, .014), m)); return g; }],
	['fedora', '중산모', (D, c) => { const m = std({ color: c, roughness: .95 }), y = () => .05, g = new THREE.Group(); g.add(new THREE.Mesh(dome(D, y, { grow: .012, flat: .7, tall: .03 }), m), new THREE.Mesh(brim(D, y, () => .055, a => .008 - .014 * Math.abs(Math.sin(a)), .012), m), new THREE.Mesh(cuff(D, y, .022, .0145), std({ color: 0x15130f, roughness: .5 }))); return g; }],
	['crown', '왕관', (D, c) => { const m = std({ color: c, metalness: 1, roughness: .22 }), g = new THREE.Group(), w = cuff(D, () => .055, .05, .014, true); g.add(new THREE.Mesh(w, m)); return g; }],
	// won with golden bottles and achievements (trophies.js). New ones go at the end: a look is sent and saved by the place in this list
	['bonnet', '아기 보닛', (D, c) => { const m = std({ color: c, roughness: .95 }), lace = std({ color: 0xfffaf2, roughness: 1 }), y = a => .052 - .115 * (1 - front(a)), g = new THREE.Group(); g.add(new THREE.Mesh(dome(D, y, { grow: .013 }), m), new THREE.Mesh(brim(D, y, a => .02 + .014 * front(a), a => .004 + .006 * Math.sin(a * 22), .011, 132), lace)); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.019, 14, 10).scale(1, .62, .42), lace); b.position.set(D.rx + .02, .03 + s * .015, D.cz + .03); b.rotation.set(0, Math.PI / 2, 0); b.rotateZ(s * .9); g.add(b); } return g; }],
	['horns', '꼬마 악마 뿔', (D, c) => { const m = std({ color: c, roughness: .28 }), g = new THREE.Group(), H = D.top - D.eyeY; for (const s of [-1, 1]) { const q = new THREE.ConeGeometry(.019, .1, 18, 12).translate(0, .05, 0), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const t = P.getY(i) / .1; P.setX(i, P.getX(i) - s * .03 * t * t); } q.computeVertexNormals(); const o = new THREE.Mesh(q, m); o.position.set(s * D.rx * .56, H * .8, D.cz + D.rz * .3); o.rotation.z = -s * .42; g.add(o); } return g; }],
	['halo', '천사 고리', (D, c) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), g = new THREE.Group(); m.userData.dye = true; const o = new THREE.Mesh(new THREE.TorusGeometry(.082, .0075, 12, 56).rotateX(Math.PI / 2 - .12), m); o.position.set(0, D.top - D.eyeY + .085, D.cz); g.add(o); return g; }],
	['bottle', '황금 젖병 모자', (D, c) => { const m = std({ color: c, metalness: .9, roughness: .24 }), milk = std({ color: 0xfff6e4, roughness: .5 }), g = new THREE.Group(), y = D.top - D.eyeY - .012, L = (rows, q) => { const o = new THREE.Mesh(new THREE.LatheGeometry(rows.map(([x, h]) => new THREE.Vector2(x, h)), 30), q); o.position.set(0, y, D.cz); g.add(o); }; L([[.075, 0], [.08, .006], [.06, .014], [.055, .02], [.055, .115], [.044, .132]], m); L([[.046, .13], [.05, .134], [.05, .152], [.045, .156]], milk); L([[.045, .155], [.034, .166], [.018, .176], [.014, .194], [.01, .203], [0, .206]], std({ color: 0xf0b088, roughness: .55 })); return g; }],
	['santa', '산타 모자', (D, c) => santaCap(D, std({ color: c, roughness: .95 }), std({ color: 0xf6f3ee, roughness: 1 }), .013, .05)],
	['antler', '사슴 뿔', (D, c) => { const g = new THREE.Group(), m = std({ color: c, roughness: .6 }), band = std({ color: 0xa81018, roughness: .6 }), T = D.top - D.eyeY + .004, P = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; P.push([-Math.cos(a) * (D.ear + .006), -.004 + Math.sin(a) ** .8 * T, D.cz + .012]); } g.add(new THREE.Mesh(tube(P, .0055, 48), band)); for (const s of [-1, 1]) for (const [q, r] of [[[[.045, .0, 0], [.075, .06, .0], [.105, .125, -.015], [.098, .19, -.01]], .0085], [[[.075, .06, 0], [.12, .085, .018], [.138, .12, .022]], .0065], [[[.1, .118, -.012], [.142, .15, -.02], [.15, .185, -.015]], .006]]) g.add(new THREE.Mesh(tube(q.map(([x, y, z]) => [s * x, T - .012 + y, D.cz + .012 + z]), r, 16), m)); return g; }],
	['tree', '트리 모자', (D, c) => { const g = new THREE.Group(), green = std({ color: 0x14602e, roughness: 1 }), ball = std({ color: c, metalness: .6, roughness: .25 }), y0 = .045, H = D.top - D.eyeY + .2 - y0; for (let j = 0; j < 4; j++) { const k = 1 - j * .22, o = new THREE.Mesh(fluffy(new THREE.ConeGeometry(1, H * .46, 40, 4, true), .02), green); o.scale.set((D.rx + .05) * k, 1, (D.rz + .055) * k); o.position.set(0, y0 + H * (.2 + j * .22), D.cz); g.add(o); for (let i = 0; i < 7 - j; i++) { const a = i / (7 - j) * 6.283 + j, b = new THREE.Mesh(new THREE.SphereGeometry(.0125, 10, 8), ball); b.position.set(Math.sin(a) * (D.rx + .045) * k * .93, y0 + H * (.2 + j * .22) - H * .19, D.cz + Math.cos(a) * (D.rz + .05) * k * .93); g.add(b); } } const s = new THREE.Mesh(new THREE.OctahedronGeometry(.032, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc84a).multiplyScalar(1.8), toneMapped: false })); s.scale.set(1, 1.3, .6); s.position.set(0, y0 + H * 1.12, D.cz); g.add(s); return g; }, 'all'], // the last field: locked until S.xmas has it
];
const OVER_HAIR = new Set(['crown', 'horns', 'halo', 'bottle', 'antler']); // these sit on the hair, so none of it is cut away
const STAR = (a, w) => { const R = w * 1.12, r = R * .5, d = Math.abs(((a - Math.PI / 2) / (Math.PI * .4) % 1 + 1.5) % 1 - .5) * Math.PI * .4, k = R * r * Math.sin(Math.PI / 5) / (R * Math.sin(d) + r * Math.sin(Math.PI / 5 - d)); return [Math.cos(a) * k, Math.sin(a) * k]; };
const HEART = (a, w) => [w * Math.sin(a) ** 3, w / 16 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2)];
// a full white beard with a moustache; hangs from ear to ear
function beard(D, c) {
	const g = new THREE.Group(), m = std({ color: c, roughness: 1 }), n = 40, rows = 12, pos = [], idx = [], A = 1.42;
	for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
		const u = i / n * 2 - 1, a = u * A, t = j / rows, f = Math.cos(u * Math.PI / 2), hi = -.088 + .078 * Math.pow(Math.abs(u), 1.5), lo = -.055 - .165 * Math.pow(f, .75), y = hi + (lo - hi) * t, tuck = t > .5 ? 1 - .34 * (t - .5) * 2 * (1 - .35 * f) : 1, puff = .016 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (.4 + f), curl = Math.sin(u * 34 + t * 9) * .0035 * t;
		pos.push(Math.sin(a) * (D.rx + .006 + puff + curl) * (.93 + .07 * (1 - t)) * tuck, y, D.cz + Math.cos(a) * (D.rz * .97 + .008 + puff + curl) * tuck + (j === rows ? -.004 : 0));
	}
	for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
	const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); g.add(new THREE.Mesh(q, m));
	for (const s of [-1, 1]) { const o = new THREE.Mesh(fluffy(new THREE.SphereGeometry(1, 18, 12), .08), m); o.scale.set(.034, .0125, .013); o.position.set(s * .026, -.064, D.front + .004 - .004); o.rotation.set(0, s * .42, -s * .28); g.add(o); } return g;
}
const CHIN = [['beard', '산타 수염', beard]]; // no two things worn may share an id: item() keeps the shapes by it
function cuff(D, y, high, grow, spikes) {
	const n = 80, pos = [], idx = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, up = q === 1 || q === 2, out = q < 2 ? 0 : .003, t = spikes ? Math.abs(((i / n * 8) % 1) - .5) * 2 : 1, k = grow + out; pos.push(Math.sin(a) * (D.rx + k), y(a) + (up ? high * (spikes ? .45 + .55 * t : 1) : 0), D.cz + Math.cos(a) * (D.rz + k)); }
	for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) { const a = q * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [(i / 3 % (n + 1)) / n * 14, (i / 3 > n && i / 3 < 3 * n) ? 1.4 : 0]), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const GLASSES = [
	['round', '동그란 안경', (D, c) => specs(D, c, { c: 0xffffff, o: .12 }, false)],
	['square', '뿔테 안경', (D, c) => specs(D, c, { c: 0xffffff, o: .12 }, true)],
	['sun', '선글라스', (D, c) => specs(D, c, { c: 0x0a0c10, o: .93 }, true)],
	['aviator', '금테 선글라스', (D, c) => specs(D, c, { c: 0x2a2016, o: .8 }, false)],
	['heart', '하트 안경', (D, c) => specs(D, c, { c: 0xff5a86, o: .72 }, true, HEART)],
	['star', '별 안경', (D, c) => specs(D, c, { c: 0x2a2440, o: .85 }, true, STAR)],
];
export const EARS = [
	['phones', '헤드폰', (D, c) => { const g = new THREE.Group(), m = std({ color: c, roughness: .4 }), k = std({ color: 0x17181a, roughness: .9 }), x = D.ear + .012, T = D.top - D.eyeY + .016, P = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; P.push([-Math.cos(a) * x * (1 + .06 * Math.sin(a)), -.008 + Math.sin(a) ** .8 * T, D.cz + .004]); } g.add(new THREE.Mesh(tube(P, .0055, 48), m)); for (const s of [-1, 1]) for (const [r, d, o, q] of [[.031, .014, .006, k], [.028, .012, .017, m]]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 28), q); e.rotation.z = Math.PI / 2; e.scale.z = .85; e.position.set(s * (D.ear + o - .002), -.014, D.cz + .004); g.add(e); } return g; }],
	['studs', '귀걸이', (D, c) => { const g = new THREE.Group(), m = std({ color: c, metalness: 1, roughness: .15 }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(.007, .0011, 8, 22), m); e.position.set(s * (D.ear - .004), -.046, D.cz + .016); e.rotation.y = Math.PI / 2; g.add(e); } return g; }],
];
// a KF94 mask, for the people of the town (styles.js): from the bridge of the nose to under the chin, with loops round the ears
const kf = (D, c) => {
	const g = new THREE.Group(), m = std({ color: c, roughness: .95 }), n = 28, rows = 12, pos = [], idx = [], A = 1.18;
	for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
		const u = i / n * 2 - 1, t = j / rows, f = Math.cos(u * Math.PI / 2), a = u * A, hi = -.05 + .03 * f ** 1.5, lo = -.072 - .05 * f ** .6, nose = Math.exp(-((u / .3) ** 2)), out = .003 + f * (.004 + .01 * Math.sin(Math.min(1, t * 1.1) * Math.PI) + .017 * nose * (1 - t * .75)) - (t > .7 ? (t - .7) * .09 * f : 0);
		pos.push(Math.sin(a) * (D.rx * .93 + out * .5), hi + (lo - hi) * t, D.cz + (D.front - D.cz) * Math.cos(a) ** .8 + out);
	}
	for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
	const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); g.add(new THREE.Mesh(q, m));
	const e = Math.sin(A) * D.rx * .93, z = D.cz + (D.front - D.cz) * Math.cos(A) ** .8 + .006; for (const s of [-1, 1]) g.add(new THREE.Mesh(tube([[s * e, -.054, z], [s * (D.ear + .001), -.02, D.cz + .02], [s * (D.ear + .001), -.045, D.cz + .004], [s * e, -.073, z]], .0011, 16), m));
	return g;
};
const TOWN = [['mask', '', [['kf', '', kf]], '#f3f3f1']]; // not for sale, so not in WORN: a look is sent by the places in that list
export const WORN = [['hat', '모자', HATS, '#24324a'], ['glasses', '안경', GLASSES, '#16171a'], ['ears', '귀', EARS, '#d8d8dc'], ['chin', '수염', CHIN, '#f4f1ec']];

// put on what is listed, e.g. { hat: ['cap', '#b03030'] }; rebuilds only what changed
export function dress(h, w = {}) {
	const R = h.userData.rig; if (!R) return;
	const ALL = [...WORN, ...TOWN], key = ALL.map(([k]) => (w[k] || []).join()).join('|'); if (R.wornKey === key) return; R.wornKey = key;
	R.worn?.traverse(o => { if (o.material?.from) o.material.dispose(); }); R.worn?.parent?.remove(R.worn); R.worn = null;
	const list = ALL.flatMap(([k, , L]) => { const d = L.find(q => q[0] === w[k]?.[0]); return d ? [[d, w[k][1], k]] : []; }); const hat = list.find(q => q[2] === 'hat')?.[0][0]; trim(R, hat && !OVER_HAIR.has(hat)); if (!list.length) return;
	const r = restOf(R.src), D = headSize(r), g = new THREE.Group(), box = new THREE.Group(); for (const [d, c] of list) g.add(item(R.src, D, d, c || '#222222'));
	g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
	g.position.set(r.head.x, r.eyeY, r.head.z); if (r.fwd < 0) g.rotation.y = Math.PI;
	box.add(g); box.matrixAutoUpdate = false; R.worn = box; R.headBone.add(box); fit(h);
}
// under a hat only what is below its edge is kept: the same meshes, without the triangles that would poke through
const cut = new WeakMap();
function trim(R, on) { R.av.traverse(o => { if (o.isSkinnedMesh && !/vest/i.test(o.name)) { o.userData.full ||= o.geometry; o.geometry = on ? under(R, o, o.userData.full) : o.userData.full; } }); }
function under(R, o, G) {
	let g = cut.get(G); if (g) return g; const r = restOf(R.src), P = G.attributes.position, I = G.attributes.skinIndex, S = o.skeleton, inv = S.plainInverses || S.boneInverses, m = new M4(), v = new V3(), up = [], low = o.material.name === 'hair' ? 0 : .012;
	const names = S.bones.map(b => b.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' '));
	for (let i = 0; i < P.count; i++) { const n = names[I.getX(i)]; if (!r.W[n]) { up.push(false); continue; } v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).applyMatrix4(m.multiplyMatrices(r.W[n], inv[I.getX(i)])); up.push(v.y > r.eyeY + low + ((v.z - r.head.z) * r.fwd > .05 ? .038 : .046)); }
	const idx = [], X = G.index; for (let i = 0; i < X.count; i += 3) { const a = X.getX(i), b = X.getX(i + 1), c = X.getX(i + 2); if (low ? !(up[a] && up[b] && up[c]) : !(up[a] || up[b] || up[c])) idx.push(a, b, c); }
	if (idx.length === X.count) g = G; else { g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(idx); }
	cut.set(G, g); return g;
}
export function headSize(r) {
	const S = r.slices.filter((s, i) => i >= 6 && s.x); const rx = Math.max(.07, ...S.map(s => s.x)), z0 = Math.min(...S.map(s => s.z0)), z1 = Math.max(...S.map(s => s.z1));
	return { eyeY: r.eyeY, top: r.top, eyeX: r.eyeX, ear: r.ear, front: r.front, rx, rz: (z1 - z0) / 2, cz: (z0 + z1) / 2 };
}
// what is worn follows the head's own size
function fit(h) {
	const R = h.userData.rig; if (!R?.worn) return; const r = restOf(R.src), k = R.headK || 1;
	R.worn.matrix.copy(r.inv.Head).multiply(about(r.head, k * (R.faceW || 1), k, k)); R.worn.matrixWorldNeedsUpdate = true;
}

// ---------------------------------------------------------------- the armoured suit: the body's own surface turned into armour (looks.js), a closed helmet, shoulder plates and a cape.
// Fits every body, whatever it wears underneath, and costs no extra triangles for the body itself
export const SUITS = [['zero', '제로 블랙', '#0b0a12', '#8a4dff'], ['gold', '골드 킹', '#c28a22', '#ffe9a0'], ['ice', '아이스 화이트', '#dfe6ee', '#22c8ff'], ['blood', '블러드 레드', '#5a070b', '#ff3b20'], ['santa', '산타 레이서', '#9c0c14', '#ffd98a', true], ['trophy', '트로피 슈트', '#0c5b49', '#ffd04a', true], ['fort', '철옹 갑주', '#2b2f36', '#ff7a1e', true], ['tide', '너울 비늘갑', '#12384a', '#ffd23a', true], ['wyrm', '이무쇠 허물', '#4b5148', '#a8ff3a', true], ['bell', '종지기 예복', '#5a4a1e', '#fff0b0', true], ['midnight', '자정 갑주', '#0b0b14', '#ffe08a', true]]; // the last field: a limited edition, won in an event (xmas.js) or with every achievement (trophies.js), and worn without the developer code
const LIMITED = new Set(SUITS.filter(q => q[4]).map(q => q[0]));
export const bones = R => { if (!R.byName) { R.byName = {}; R.av.traverse(o => { if (/^Bip01/.test(o.name)) R.byName[o.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' ')] = o; }); } return R.byName; };
function helmet(D, plate, light, dark) {
	const g = new THREE.Group(), low = -.135, add = (geo, m) => { const k = new THREE.Mesh(geo, m); k.castShadow = true; g.add(k); return k; };
	// one closed shell from under the chin over the crown, pushed out at the jaw
	const shell = (grow, a0, a1, y0, y1, n = 48, m = 26) => {
		const pos = [], idx = [], top = D.top - D.eyeY + .028, H = top - low;
		for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = y0 + (y1 - y0) * j / m, a = a0 + (a1 - a0) * i / n, y = low + H * t, up = Math.max(0, (t - .5) / .5), k = Math.sqrt(Math.max(0, 1 - up ** 2.6)) * (t < .3 ? .8 + .2 * Math.sin(t / .3 * Math.PI / 2) : 1), f = Math.max(0, Math.cos(a)) ** 3; pos.push(Math.sin(a) * (D.rx + .022 + grow) * k, y, D.cz + Math.cos(a) * (D.rz + .024 + grow) * k + f * (.016 * k + (t < .45 ? .012 : 0))); }
		for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
		const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); return q;
	};
	add(shell(0, -Math.PI, Math.PI, 0, 1), plate); add(shell(.004, -1.12, 1.12, .40, .60, 40, 8), dark); // visor
	add(shell(.0065, -1.16, 1.16, .395, .408, 40, 1), light); add(shell(.0065, -1.16, 1.16, .592, .605, 40, 1), light); add(shell(.005, -.03, .03, .62, .97, 2, 16), light); // its edges and a crest line
	add(new THREE.CylinderGeometry(.062, .078, .13, 24, 1, true).translate(0, -.165, D.cz - .012), dark); // collar
	for (const s of [-1, 1]) { const e = add(new THREE.CylinderGeometry(.03, .034, .02, 24), dark), r = add(new THREE.TorusGeometry(.027, .003, 8, 28), light); e.rotation.z = Math.PI / 2; e.position.set(s * (D.rx + .027), -.012, D.cz); r.rotation.y = Math.PI / 2; r.position.set(s * (D.rx + .039), -.012, D.cz); }
	return g;
}
const CW = 8, CH = 10, CAPE = 1.02; // cape: columns, rows, length in metres
// what turns the racing suit into Santa's: a cap with a fur band on the helmet, fur at the neck, the wrists and the boots
function santaCap(D, red, fur, grow = .034, y0 = .062) {
	const g = new THREE.Group(), rx = D.rx + grow, rz = D.rz + grow + .004, add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
	add(fluffy(new THREE.TorusGeometry(1, .17, 14, 72).scale(rx, rz, .15).rotateX(Math.PI / 2), .006).translate(0, y0, D.cz), fur);
	const pos = [], idx = [], n = 28, m = 18, top = D.top - D.eyeY + .03, tip = [.13, top + .015, D.cz - rz - .075]; // from the band up over the crown, then the point falls back and to the side
	for (let j = 0; j <= m; j++) { const t = j / m, q = t < .4 ? 0 : (t - .4) / .6, up = y0 + (top + .055 - y0) * Math.sin(Math.min(1, t / .55) * Math.PI / 2), cy = up + (tip[1] - .05 - up) * q * q, cx = tip[0] * q * q, cz = D.cz + (tip[2] - D.cz) * q, k = Math.pow(1 - t, .62) * (1 + .05 * Math.sin(t * 24)) + .06 * t; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; pos.push(cx + Math.sin(a) * rx * k, cy + Math.cos(a) * rz * k * q * .6, cz + Math.cos(a) * rz * k * (1 - q * .5)); } }
	for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
	const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(q, red); add(fluffy(new THREE.SphereGeometry(.036, 22, 16), .006), fur).position.set(tip[0], tip[1] - .055, tip[2] - .01); return g;
}
function furRing(a, b, at, R, r, fur) { // round a limb that runs from a to b, `at` metres along it
	const dir = b.clone().sub(a).normalize(), o = new THREE.Mesh(fluffy(new THREE.TorusGeometry(R, r, 12, 40), .005), fur); o.castShadow = true; o.position.copy(a).addScaledVector(dir, at); o.quaternion.setFromUnitVectors(new V3(0, 0, 1), dir); return o;
}
function capeMesh(col, glow) {
	const pos = new Float32Array((CW + 1) * (CH + 1) * 3), c = new Float32Array(pos.length), idx = [], a = new THREE.Color(col), b = new THREE.Color(glow).multiplyScalar(1.4);
	for (let j = 0; j <= CH; j++) for (let i = 0; i <= CW; i++) { const k = j * (CW + 1) + i, q = i === 0 || i === CW || j === CH ? b : a; c.set([q.r, q.g, q.b], k * 3); if (i < CW && j < CH) idx.push(k, k + 1, k + CW + 1, k + 1, k + CW + 2, k + CW + 1); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(idx);
	const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55, metalness: .15 })); m.frustumCulled = false; m.castShadow = true; return m;
}
const _p = new V3(), _q = new THREE.Quaternion(), _f = new V3();
function capeTick(h, W, time) {
	const o = W.cape, dt = Math.min(.1, Math.max(.001, time - (W.t ?? time - .016))); W.t = time;
	h.getWorldPosition(_p); if (W.at) { _f.copy(_p).sub(W.at).divideScalar(dt); const v = _f.length() < 60 ? _f : _f.set(0, 0, 0); _q.copy(h.getWorldQuaternion(_q)).invert(); v.applyQuaternion(_q); const e = 1 - Math.exp(-6 * dt); W.fwd = (W.fwd || 0) + (Math.max(-1, v.z) - (W.fwd || 0)) * e; W.up = (W.up || 0) + (v.y - (W.up || 0)) * e; W.side = (W.side || 0) + (v.x - (W.side || 0)) * e; } (W.at ||= new V3()).copy(_p);
	const lift = Math.min(1.25, Math.max(0, W.fwd) * .15 + Math.max(0, -W.up) * .12), flap = .012 + Math.min(.05, Math.abs(W.fwd) * .009), P = o.geometry.attributes.position, seg = CAPE / CH;
	for (let i = 0; i <= CW; i++) {
		const u = i / CW * 2 - 1; let y = .17 - .035 * u * u, z = -.03;
		for (let j = 0; j <= CH; j++) {
			const t = j / CH, w = .17 + .16 * Math.sqrt(t), wave = Math.sin(time * (3 + Math.abs(W.fwd)) - j * .75 + u * 1.8) * flap * t;
			P.setXYZ(j * (CW + 1) + i, u * w + Math.max(-.3, Math.min(.3, -W.side * .05)) * t, y, z + wave - Math.cos(u * 4.7) * .018 * t + .03 * u * u * (1 - t));
			const a = .1 + lift * (.45 + .55 * t); y -= Math.cos(a) * seg; z -= Math.sin(a) * seg;
		}
	}
	P.needsUpdate = true; o.geometry.computeVertexNormals();
}
function undress(h) { const W = h.userData.suit; if (!W) return; h.userData.suit = null; for (const o of W.parts) { o.removeFromParent(); o.traverse(q => { if (q.isMesh) q.geometry.dispose(); }); } for (const m of W.mats) m.dispose(); W.R.wear.uSuit.value = 0; if (h.userData.rig === W.R) W.AS.hideHair(h, false); else h.userData.noHair = false; }
export function suit(h, id, time, AS) {
	const R = h.userData.rig, d = R && SUITS.find(q => q[0] === id); let W = h.userData.suit; if (W && (W.R !== R || W.id !== id)) { undress(h); W = null; } if (!d) return;
	if (!W) {
		const r = restOf(R.src), D = headSize(r), [, , base, glow] = d, B = bones(R), U = R.wear;
		const plate = new THREE.MeshPhysicalMaterial({ color: base, metalness: .8, roughness: .26, clearcoat: .8, clearcoatRoughness: .1, side: THREE.DoubleSide }), light = new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(2.2), toneMapped: false, side: THREE.DoubleSide }), dark = new THREE.MeshPhysicalMaterial({ color: 0x030306, metalness: .4, roughness: .06, clearcoat: 1, side: THREE.DoubleSide });
		W = h.userData.suit = { id, R, AS, fwd: 0, up: 0, side: 0, parts: [], mats: [plate, light, dark] };
		const on = (bone, o) => { const box = new THREE.Group(); box.add(o); box.matrixAutoUpdate = false; box.matrix.copy(r.inv[bone]); box.matrixWorldNeedsUpdate = true; B[bone].add(box); W.parts.push(box); return box; };
		const hm = helmet(D, plate, light, dark); hm.position.set(r.head.x, r.eyeY, r.head.z); if (r.fwd < 0) hm.rotation.y = Math.PI; on('Head', hm); W.head = W.parts[0];
		for (const S of ['L', 'R']) { // shoulder plates: a bowl over the joint with a line of light
			const a = r.at(S + ' UpperArm'), b = r.at(S + ' Forearm'), dir = b.clone().sub(a).normalize(), g = new THREE.Group(); const cup = new THREE.Mesh(new THREE.SphereGeometry(.092, 28, 12, 0, Math.PI * 2, 0, 1.45), plate), rim = new THREE.Mesh(new THREE.TorusGeometry(.0915, .0035, 8, 40).rotateX(Math.PI / 2).translate(0, .011, 0), light);
			for (const m of [cup, rim]) { m.castShadow = m === cup; g.add(m); } g.scale.set(.95, 1.05, .95); g.position.copy(a).addScaledVector(dir, .03); g.position.y += .004; g.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir.clone().multiplyScalar(.55).add(new V3(Math.sign(a.x - r.head.x) * .5, .55, 0)).normalize()); on(S + ' UpperArm', g);
		}
		if (d[0] === 'santa') {
			const fur = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 1 }), red = new THREE.MeshStandardMaterial({ color: 0xa80f18, roughness: .85, side: THREE.DoubleSide }), len = (a, b) => r.at(a).distanceTo(r.at(b)); W.mats.push(fur, red); hm.add(santaCap(D, red, fur));
			for (const S of ['L', 'R']) { if (B[S + ' Hand']) { const n = S + ' Forearm', m = S + ' Hand'; on(n, furRing(r.at(n), r.at(m), len(n, m) - .035, .042, .019, fur)); } if (B[S + ' Foot']) { const n = S + ' Calf', m = S + ' Foot'; on(n, furRing(r.at(n), r.at(m), len(n, m) * .42, .067, .024, fur)); } }
			const neck = r.at('Neck'), ring = new THREE.Mesh(fluffy(new THREE.TorusGeometry(.098, .034, 14, 48).scale(1.12, 1, 1).rotateX(Math.PI / 2 - .22 * r.fwd), .008), fur); ring.castShadow = true; ring.position.set(neck.x, neck.y + .008, neck.z + .012 * r.fwd); on('Spine2', ring);
		}
		W.cape = capeMesh(d[0] === 'santa' ? '#8c0d14' : d[0] === 'ice' ? '#1c2a3c' : d[0] === 'gold' ? '#3a0d10' : d[0] === 'trophy' ? '#0a2e27' : d[0] === 'fort' ? '#3a1610' : '#120f1c', d[0] === 'santa' ? '#c9c5bd' : glow); W.mats.push(W.cape.material); W.parts.push(W.cape);
		// where a point of the surface lies on the resting body: the same for every bone, so one matrix will do
		R.av.traverse(o => { if (!o.isSkinnedMesh || o.material.name !== 'body') return; const S = o.skeleton, i = S.bones.findIndex(b => /Spine1$/.test(b.name)), n = 'Spine1', M = r.W[n].clone().multiply((S.plainInverses || S.boneInverses)[i]).multiply(o.bindMatrix); U.uSuitM.value.makeScale(1, 1 / r.eyeY, r.fwd).multiply(new M4().makeTranslation(-r.head.x, 0, -r.head.z)).multiply(M); });
		const col = new THREE.Color(base); U.uSuitA.value.set(col.r, col.g, col.b); col.set(glow); U.uSuitG.value.set(col.r, col.g, col.b); U.uSuit.value = 1; AS.hideHair(h, true);
	}
	R.wear.uSuitT.value = time; if (R.hair?.visible) AS.hideHair(h, true); if (R.worn) R.worn.visible = false;
	const k = R.headK || 1, fw = R.faceW || 1; if (W.hk !== k * 10 + fw) { W.hk = k * 10 + fw; W.head.matrix.copy(restOf(R.src).inv.Head).multiply(about(restOf(R.src).head, k * fw, k, k)); W.head.matrixWorldNeedsUpdate = true; }
	wearOnBack(h, W.cape); if (h.visible) capeTick(h, W, time);
}

// ---------------------------------------------------------------- one short text for a whole look, saved and sent to other players
// colours . shape . worn . glow; an empty part means "as the body was made"
export const PARTS = [['top', '윗옷'], ['bottom', '아래옷'], ['shoes', '신발'], ['hair', '머리'], ['skin', '피부']];
export const GLOWS = [['steady', '계속 빛나기'], ['pulse', '숨쉬듯 빛나기'], ['rainbow', '무지개']], GLOW_PARTS = ['top', 'bottom', 'shoes', 'hair'];
const hex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c.slice(1).toLowerCase() : '', un = c => /^[0-9a-f]{6}$/.test(c || '') ? '#' + c : null;
export function encode(L = {}, glow = null, suitId = null) {
	const c = PARTS.map(([k]) => hex(L.c?.[k])).join(','), s = SHAPES.map(([k]) => Math.round((clampS(L.s?.[k]) + 1) * 10).toString(36)).join('');
	const w = WORN.map(([k, , T]) => { const i = T.findIndex(q => q[0] === L.w?.[k]?.[0]); return i < 0 ? '' : i.toString(36) + hex(L.w[k][1]); }).join(',');
	const g = glow?.on ? Math.max(0, GLOWS.findIndex(q => q[0] === glow.mode)) + GLOW_PARTS.map(k => glow[k] === false ? 0 : 1).join('') + (hex(glow.color) || 'ffffff') : '';
	const u = SUITS.findIndex(q => q[0] === suitId), out = [/^,*$/.test(c) ? '' : c, /^a*$/.test(s) ? '' : s, /^,*$/.test(w) ? '' : w, g, ...(u < 0 ? [] : [String(u)])]; return out.join('') ? out.join('.') : '';
}
export function decode(t) {
	const [c = '', s = '', w = '', g = '', u = ''] = String(t || '').slice(0, 120).split('.'), L = { c: {}, s: {}, w: {}, glow: null, suit: SUITS[/^\d{1,2}$/.test(u) ? +u : -1]?.[0] || null };
	c.split(',').forEach((v, i) => { if (PARTS[i] && un(v)) L.c[PARTS[i][0]] = un(v); });
	if (s.length === SHAPES.length) SHAPES.forEach(([k], i) => { const v = parseInt(s[i], 36); if (v !== 10) L.s[k] = clampS((v - 10) / 10); });
	w.split(',').forEach((v, i) => { const T = WORN[i], d = T && v && T[2][parseInt(v[0], 36)]; if (d) L.w[T[0]] = [d[0], un(v.slice(1)) || T[3]]; });
	if (/^[0-2][01]{4}[0-9a-f]{6}$/.test(g)) { L.glow = { mode: GLOWS[+g[0]][0], color: '#' + g.slice(5) }; GLOW_PARTS.forEach((k, i) => { L.glow[k] = g[1 + i] === '1'; }); }
	return L;
}
const col = new THREE.Color(), looks = new Map();
// call every frame for a body that has an avatar; does work only when the text or the body changed, or while it glows
export function put(h, text, admin, time, AS) {
	const R = h.userData.rig; if (!R) return; text ||= '';
	let L = looks.get(text); if (!L) { if (looks.size > 60) looks.clear(); looks.set(text, L = decode(text)); }
	const id = admin || LIMITED.has(L.suit) ? L.suit : null; if (h.userData.suit || id) suit(h, id, time, AS); if (R.worn && !h.userData.suit) R.worn.visible = true;
	const G = admin ? L.glow : null;
	if (R.dyed === undefined) R.dyed = !!AS.canDye(h)?.hair; // some heads have hair the dye would only half cover
	const C = R.dyed || !L.c.hair ? L.c : { ...L.c, hair: null };
	if (R.look !== text) { R.look = text; R.glowed = false; shape(h, L.s); dress(h, L.w); if (!G) AS.wear(h, C); }
	else if (!G && !R.glowed) return;
	if (!G) { R.glowed = false; AS.wear(h, C); return; }
	R.glowed = true; const glow = {}, one = i => G.mode === 'rainbow' ? '#' + col.setHSL((time * .15 + i * .12) % 1, 1, .5).getHexString() : G.color;
	GLOW_PARTS.forEach((k, i) => { if (G[k] && (k !== 'hair' || R.dyed)) glow[k] = one(i); });
	AS.wear(h, { ...C, glow, glowPower: G.mode === 'pulse' ? 1.1 + Math.sin(time * 2.6) * .8 : 1.6 });
}
// one helmet over the head, with the hair put away (the dirt bike race). col null: bare-headed again; call it every frame
export function hat(h, col, AS, make) {
	const u = h.userData, R = u.rig, W = u.hat; if (W && (!col || W.R !== R || W.col !== col || u.suit)) { W.box.removeFromParent(); u.hat = null; if (!u.suit) AS.hideHair(h, false); if (W.R.worn) W.R.worn.visible = true; } if (!col || !R || u.suit) return;
	if (!u.hat) { const r = restOf(R.src), D = headSize(r), o = make(col, Math.max(D.rx, D.rz * .9) + .012), box = new THREE.Group(); o.position.set(r.head.x, r.eyeY - .012, r.head.z + D.cz * r.fwd); if (r.fwd < 0) o.rotation.y = Math.PI; box.add(o); box.matrixAutoUpdate = false; box.matrix.copy(r.inv.Head); box.matrixWorldNeedsUpdate = true; bones(R).Head.add(box); u.hat = { R, col, box }; }
	if (R.hair?.visible || !u.noHair) AS.hideHair(h, true); if (R.worn) R.worn.visible = false;
}
