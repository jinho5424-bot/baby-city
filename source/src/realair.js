// The detailed aircraft (tools/air): fetched the first time somebody asks for one. Until then military.js hands out its own simple
// shapes, and when the file is here the same object gets its new body, so nobody who holds it has to know.
import * as THREE from 'three';
import INDEX from './airindex.json';
import { load, BASE } from './assets.js';

const LEVELS = {}, waiting = {}; // type -> { far, glass, legs, hatch, rotor, tail }; type -> [what to do when it is there]
let phone = false; export const setPhone = on => { phone = on; };
export const known = t => t in INDEX, ready = t => LEVELS[t]?.far ? LEVELS[t] : null, info = t => INDEX[t];
export function want(t, then) {
	if (!known(t)) return; if (ready(t)) { then?.(); return; } if (waiting[t]) { then && waiting[t].push(then); return; }
	const l = waiting[t] = then ? [then] : [];
	load(`air/${t}.glb`).then(g => { const o = {}; g.scene.traverse(m => { if (m.isMesh) o[m.name] = bare(m); }); LEVELS[t] = o; for (const f of l) f(); }).catch(() => { }).finally(() => { delete waiting[t]; });
}
// positions in metres, colours as the game's own paint wants them: the file keeps square roots, and the share of paint in the fourth number
function bare(m) {
	const g = m.geometry, p = g.attributes.position, c = g.attributes.color, out = new THREE.BufferGeometry(); m.updateMatrixWorld(true);
	const P = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3);
	const n = g.attributes.normal, N = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) v.fromBufferAttribute(n, i).normalize().toArray(N, i * 3);
	out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setIndex(g.index);
	if (c) { const C = new Float32Array(c.count * 3), L = new Float32Array(c.count); for (let i = 0; i < c.count; i++) { C[i * 3] = c.getX(i) ** 2; C[i * 3 + 1] = c.getY(i) ** 2; C[i * 3 + 2] = c.getZ(i) ** 2; L[i] = c.getW(i); } out.setAttribute('color', new THREE.BufferAttribute(C, 3)); out.setAttribute('livery', new THREE.BufferAttribute(L, 1)); }
	return out;
}
const lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11, painted = new Map();
// the same shape in the player's colour: darker and lighter places stay darker and lighter
export function inColour(t, part, color) {
	const g = LEVELS[t][part]; if (!color || !g.attributes.livery) return g; const key = t + part + color; if (painted.has(key)) return painted.get(key);
	const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); const a = g.attributes.color, l = g.attributes.livery, C = Float32Array.from(a.array), c = new THREE.Color(color), b = lum(INDEX[t].base);
	for (let i = 0; i < l.count; i++) if (l.getX(i) > .5) { const k = Math.min(1.8, lum([a.getX(i), a.getY(i), a.getZ(i)]) / b); C[i * 3] = c.r * k; C[i * 3 + 1] = c.g * k; C[i * 3 + 2] = c.b * k; }
	q.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (painted.size > 40) painted.clear(); painted.set(key, q); return q;
}

// ---------------------------------------------------------------- the full body, for whoever stands or flies next to it
const FULL = {}; // type -> { geo, map } or a promise
async function picture(url) {
	const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await r.blob(); let i = await createImageBitmap(b, { imageOrientation: 'none', colorSpaceConversion: 'none' });
	if (phone && i.width > 1024) { const s = await createImageBitmap(i, { resizeWidth: 1024, resizeHeight: Math.round(i.height * 1024 / i.width), resizeQuality: 'high' }); i.close(); i = s; } // shrunk without a canvas
	const t = new THREE.Texture(i); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; t.needsUpdate = true; t.onUpdate = () => { i.close?.(); t.onUpdate = null; }; return t;
}
function full(t) {
	const f = FULL[t]; if (f) return f.geo ? f : null;
	FULL[t] = Promise.all([load(`air/${t}_hi.glb`), picture(`${BASE}air/${t}.webp`)]).then(([g, map]) => { let geo = null; g.scene.traverse(m => { if (m.isMesh) { geo = bare(m); geo.setAttribute('uv', m.geometry.attributes.uv); geo.setAttribute('_livery', m.geometry.attributes._livery); } }); FULL[t] = { geo, map }; }).catch(() => { }); return null;
}
const skins = new Map();
function skin(t, color) {
	const key = t + (color || ''); if (skins.has(key)) return skins.get(key);
	const m = new THREE.MeshStandardMaterial({ map: FULL[t].map, roughness: .6, metalness: .12, envMapIntensity: .55 }), b = INDEX[t].base, l = lum(b);
	if (color) {
		const u = { airTint: { value: new THREE.Color(color) }, airBase: { value: new THREE.Vector4(b[0] / (l + .004), b[1] / (l + .004), b[2] / (l + .004), l) } };
		m.onBeforeCompile = s => {
			Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _livery; varying float vPaint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = _livery.x;');
			s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 airTint; uniform vec4 airBase; varying float vPaint;').replace('#include <map_fragment>', `#include <map_fragment>
			{ float l = dot(diffuseColor.rgb, vec3(.3, .59, .11)), d = distance(diffuseColor.rgb / (l + .004), airBase.xyz), k = l / airBase.w; diffuseColor.rgb = mix(diffuseColor.rgb, airTint * min(k, 1.8), vPaint * smoothstep(.55, .25, d) * smoothstep(3.2, 2.2, k)); }`);
		};
		m.customProgramCacheKey = () => 'aircraft';
	}
	skins.set(key, m); return m;
}
// two bodies, one of them shown. three.js calls update() for everything that is on the screen
class Body extends THREE.LOD {
	constructor(t, color, far, reach) { super(); this.t = t; this.colour = color; this.far = far; this.reach = reach; this.fine = null; far.userData.hull = true; this.add(far); }
	update(cam) {
		const e = this.matrixWorld.elements, c = cam.matrixWorld.elements, d = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]) / cam.zoom, near = d < this.reach * (this.fine?.visible ? 1.08 : 1);
		if (near && !this.fine) { const f = full(this.t); if (f) { const m = this.fine = new THREE.Mesh(f.geo, skin(this.t, this.colour)); m.castShadow = m.receiveShadow = true; m.userData.fine = true; this.add(m); m.updateMatrixWorld(true); } }
		if (this.fine) { this.fine.visible = near; this.far.visible = !near; }
	}
}
export const body = (t, color, far, L) => new Body(t, color, far, L * 4 + 30);
