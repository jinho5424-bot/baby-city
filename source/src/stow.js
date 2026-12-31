// Memory for things that nobody looks at.
//   spent(geometry)       the arrays go once they are on the graphics chip (for meshes that are never read or changed again)
//   lean(geometry)        phones: the arrays go once they are on the graphics chip, and come back from there by themselves
//                         when somebody touches `attribute.array` (three-patch.mjs)
//   onDemand(texture, draw)  phones: a canvas that is drawn when the chip asks for it and thrown away right after
//   stowable(meshes)      arrays that somebody may still want (doors, ruins): kept folded up, bit for bit the same, and
//                         unfolded by themselves the moment anybody touches `attribute.array`
//   late(texture, w, h, draw)  a big picture that is only drawn when one comes near it
// If the chip ever loses what it has, the page is opened afresh (blackbox.js), so nothing has to be sent twice from here.
import * as THREE from 'three';
const NONE = new Float32Array(0);
function gone() { this.array = NONE; }
export function spent(g, index = false) { for (const k in g.attributes) g.attributes[k].onUpload(gone); if (index && g.index) g.index.onUpload(gone); }

let phone = false, returns = false; export const thrifty = (on, gl) => { phone = on; returns = on && gives(gl); };
function gives(gl) { // does the chip really hand back what it was given? If not, the arrays stay here
	try {
		for (const [T, C] of [[gl.ARRAY_BUFFER, Float32Array], [gl.ELEMENT_ARRAY_BUFFER, Uint16Array]]) {
			const b = gl.createBuffer(), a = C.from({ length: 128 }, (_, i) => i * 7 + 1), r = new C(128); gl.bindBuffer(T, b); gl.bufferData(T, a, gl.STATIC_DRAW); gl.bindBuffer(T, null);
			gl.bindBuffer(gl.COPY_READ_BUFFER, b); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, r); gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.deleteBuffer(b); if (!r.every((v, i) => v === a[i])) return false;
		}
		return true;
	} catch { return false; }
}
function leave(gl, buffer) {
	const a = this.array, C = a.constructor, n = a.length; if (n < 64) return;
	Object.defineProperty(this, 'array', { get() {
		const back = new C(n); gl.bindBuffer(gl.COPY_READ_BUFFER, buffer); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, back); gl.bindBuffer(gl.COPY_READ_BUFFER, null); plain(this, back); return back;
	}, set(v) { plain(this, v); }, enumerable: true, configurable: true });
}
export function lean(g) {
	if (!returns || !g) return g; const one = a => { a = a?.isInterleavedBufferAttribute ? a.data : a; if (a && a.usage === THREE.StaticDrawUsage && !a.version) a.lean = leave; };
	for (const k in g.attributes) one(g.attributes[k]); one(g.index); return g;
}
export function discard(g) { for (const k in g.attributes) { const a = g.attributes[k], d = a.isInterleavedBufferAttribute ? a.data : a; d.lean = undefined; } if (g.index) g.index.lean = undefined; g.dispose(); } // for good: nothing has to come back
export function onDemand(t, draw) {
	if (!phone) { t.image = draw(); return t; } let c = null;
	Object.defineProperty(t.source, 'data', { get: () => c ||= draw(), set(v) { c = v; draw = () => v; }, enumerable: true, configurable: true });
	t.onUpdate = () => { if (c?.getContext) c.width = c.height = 0; c = null; }; return t;
}

// ---------------------------------------------------------------- folding
// Walls, floors and roofs repeat themselves: every distinct point, direction, colour is kept once, with a number for each corner.
let table = new Int32Array(1 << 12);
export function fold(a, w) { // Float32Array of w numbers a corner -> { d: the distinct ones, i: which } or null where it would not pay
	const n = a.length / w, u = new Uint32Array(a.buffer, a.byteOffset, a.length); let size = 1 << 12; while (size < n * 2) size <<= 1; if (table.length < size) table = new Int32Array(size); else table.fill(0, 0, size);
	const mask = size - 1, i = n < 65536 ? new Uint16Array(n) : new Uint32Array(n), first = new Uint32Array(n), most = n * (w * 4 - i.BYTES_PER_ELEMENT) / (w * 4) * .8; let m = 0;
	for (let q = 0, o = 0; q < n; q++, o += w) {
		let h = 0; for (let k = 0; k < w; k++) { h = Math.imul(h ^ u[o + k], 0x9e3779b1); h ^= h >>> 15; } h &= mask;
		for (; ;) { const t = table[h]; if (!t) { if (m >= most) return null; first[m] = o; table[h] = ++m; i[q] = m - 1; break; } const s = first[t - 1]; let k = 0; while (k < w && u[s + k] === u[o + k]) k++; if (k === w) { i[q] = t - 1; break; } h = (h + 1) & mask; }
	}
	const d = new Float32Array(m * w), D = new Uint32Array(d.buffer); for (let q = 0; q < m; q++) for (let k = 0; k < w; k++) D[q * w + k] = u[first[q] + k];
	return { d, i: m <= 256 ? Uint8Array.from(i) : i, w };
}
export function unfold({ d, i, w }) {
	const n = i.length, a = new Float32Array(n * w); let o = 0;
	if (w === 3) for (let q = 0; q < n; q++) { const s = i[q] * 3; a[o++] = d[s]; a[o++] = d[s + 1]; a[o++] = d[s + 2]; } else for (let q = 0; q < n; q++) { let s = i[q] * w; for (let k = 0; k < w; k++) a[o++] = d[s++]; }
	return a;
}
const plain = (t, value) => Object.defineProperty(t, 'array', { value, writable: true, enumerable: true, configurable: true });
function shut(t) { Object.defineProperty(t, 'array', { get() { const a = unfold(t.folded); plain(t, a); return a; }, set(v) { t.folded = null; plain(t, v); }, enumerable: true, configurable: true }); }
const open = t => 'value' in Object.getOwnPropertyDescriptor(t, 'array');
function put(t) { // fold it, or fold it back; whoever has changed it keeps it as it is
	if (!open(t)) return; if (t.folded === null) return; if (t.folded) { if (t.version !== t.foldedAt) { t.folded = null; return; } shut(t); return; }
	if (!(t.array instanceof Float32Array) || t.isInterleavedBufferAttribute || t.version) { t.folded = null; return; } const f = fold(t.array, t.itemSize); t.folded = f; t.foldedAt = t.version; if (f) shut(t);
}
export function stowable(meshes) {
	const list = meshes.flatMap(m => Object.values(m.geometry.attributes)); let at = 0, rest = 0; const sent = new Set(); for (const t of list) t.onUpload(function () { sent.add(this); });
	return { // a little of it in every frame
		update(ms = 1.2) { const t0 = performance.now(); for (const t of sent) { sent.delete(t); put(t); if (performance.now() - t0 > ms) return; } if (rest > 0) { rest--; return; } while (at < list.length) { put(list[at++]); if (performance.now() - t0 > ms) return; } at = 0; rest = 600; },
		all() { for (const t of list) put(t); }, get bytes() { let a = 0, b = 0; for (const t of list) { a += t.count * t.itemSize * 4; b += t.folded && !open(t) ? t.folded.d.byteLength + t.folded.i.byteLength : t.array.byteLength; } return [a, b]; } };
}

// ---------------------------------------------------------------- pictures drawn late
const waiting = [];
export function late(texture, w, h, draw, x, z) { waiting.push({ texture, w, h, draw, x, z }); }
export function pictures(p, done, r = 1500) { // those near p, one in a frame; all at once where one has been set down right beside them
	for (let i = waiting.length; i--;) { const q = waiting[i], d = Math.hypot(Math.max(q.x[0] - p.x, 0, p.x - q.x[1]), Math.max(q.z[0] - p.z, 0, p.z - q.z[1])); if (d > r) continue; waiting.splice(i, 1);
		const c = q.texture.image; q.texture.dispose(); c.width = q.w; c.height = q.h; q.draw(c.getContext('2d')); q.texture.needsUpdate = true; done?.(q.texture); if (d > 900) return; }
}
