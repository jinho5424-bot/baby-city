// Reads an OpenStreetMap .osm.pbf file: calls node(id, lat, lon, tags), way(id, refs, tags), relation(id, members, tags).
import fs from 'fs';
import zlib from 'zlib';

class Reader {
	constructor(b, p = 0, e = b.length) { this.b = b; this.p = p; this.e = e; }
	varint() { let r = 0, m = 1, c; do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; }
	big() { let r = 0n, s = 0n, c; do { c = this.b[this.p++]; r |= BigInt(c & 127) << s; s += 7n; } while (c & 128); return BigInt.asIntN(64, r); }
	zig() { const v = this.varint(); return v % 2 ? -(v + 1) / 2 : v / 2; }
	sub() { const n = this.varint(), r = new Reader(this.b, this.p, this.p + n); this.p += n; return r; }
	skip(w) { if (w === 0) this.varint(); else if (w === 1) this.p += 8; else if (w === 2) { const n = this.varint(); this.p += n; } else if (w === 5) this.p += 4; else throw new Error('wire type ' + w); }
	each(f) { while (this.p < this.e) { const t = this.varint(), at = this.p; if (f(t >> 3, t & 7) === false || this.p === at) this.skip(t & 7); } }
	list(how) { const r = this.sub(), out = []; while (r.p < r.e) out.push(how === 'zig' ? r.zig() : r.varint()); return out; }
	bytes() { const r = this.sub(); return this.b.subarray(r.p, r.e); }
}

export function readPbf(file, on) {
	const buf = fs.readFileSync(file); let p = 0;
	while (p < buf.length) {
		const hl = buf.readUInt32BE(p); p += 4; let type = '', size = 0;
		{ const r = new Reader(buf, p, p + hl); while (r.p < r.e) { const t = r.varint(); if (t >> 3 === 1) type = r.bytes().toString(); else if (t >> 3 === 3) size = r.varint(); else r.skip(t & 7); } }
		p += hl; let data = null; const r = new Reader(buf, p, p + size); p += size;
		while (r.p < r.e) { const t = r.varint(); if (t >> 3 === 1) data = r.bytes(); else if (t >> 3 === 3) data = zlib.inflateSync(r.bytes()); else r.skip(t & 7); }
		if (type === 'OSMData') block(data, on);
	}
}
function block(data, on) {
	const S = [], groups = []; let gran = 100, latO = 0, lonO = 0; const r = new Reader(data);
	while (r.p < r.e) {
		const t = r.varint(), f = t >> 3;
		if (f === 1) { const q = r.sub(); while (q.p < q.e) { q.varint(); S.push(q.bytes().toString()); } }
		else if (f === 2) groups.push(r.sub()); else if (f === 17) gran = r.varint(); else if (f === 19) latO = Number(r.big()); else if (f === 20) lonO = Number(r.big()); else r.skip(t & 7);
	}
	const deg = (v, o) => (o + gran * v) * 1e-9, tags = (K, V) => { const o = {}; for (let i = 0; i < K.length; i++) o[S[K[i]]] = S[V[i]]; return o; };
	for (const g of groups) while (g.p < g.e) {
		const t = g.varint(), f = t >> 3;
		if (f === 2 && on.node) { // dense nodes
			const q = g.sub(); let ids = [], la = [], lo = [], kv = []; while (q.p < q.e) { const u = q.varint(), h = u >> 3; if (h === 1) ids = q.list('zig'); else if (h === 8) la = q.list('zig'); else if (h === 9) lo = q.list('zig'); else if (h === 10) kv = q.list(); else q.skip(u & 7); }
			let id = 0, a = 0, o = 0, k = 0; for (let i = 0; i < ids.length; i++) { id += ids[i]; a += la[i]; o += lo[i]; let T = null; if (kv.length) { while (kv[k]) { (T ||= {})[S[kv[k]]] = S[kv[k + 1]]; k += 2; } k++; } on.node(id, deg(a, latO), deg(o, lonO), T); }
		} else if (f === 1 && on.node) { const q = g.sub(); let id = 0, a = 0, o = 0, K = [], V = []; while (q.p < q.e) { const u = q.varint(), h = u >> 3; if (h === 1) id = q.zig(); else if (h === 2) K = q.list(); else if (h === 3) V = q.list(); else if (h === 8) a = q.zig(); else if (h === 9) o = q.zig(); else q.skip(u & 7); } on.node(id, deg(a, latO), deg(o, lonO), K.length ? tags(K, V) : null); }
		else if (f === 3 && on.way) { const q = g.sub(); let id = 0, K = [], V = [], R = []; while (q.p < q.e) { const u = q.varint(), h = u >> 3; if (h === 1) id = q.varint(); else if (h === 2) K = q.list(); else if (h === 3) V = q.list(); else if (h === 8) R = q.list('zig'); else q.skip(u & 7); } let c = 0; on.way(id, R.map(d => c += d), tags(K, V)); }
		else if (f === 4 && on.relation) { const q = g.sub(); let id = 0, K = [], V = [], ro = [], me = [], ty = []; while (q.p < q.e) { const u = q.varint(), h = u >> 3; if (h === 1) id = q.varint(); else if (h === 2) K = q.list(); else if (h === 3) V = q.list(); else if (h === 8) ro = q.list(); else if (h === 9) me = q.list('zig'); else if (h === 10) ty = q.list(); else q.skip(u & 7); } let c = 0; on.relation(id, me.map((d, i) => ({ id: c += d, type: ['node', 'way', 'relation'][ty[i]], role: S[ro[i]] })), tags(K, V)); }
		else g.skip(t & 7);
	}
}
