// Which big streets have their bus lanes in the middle: those whose stops stand between the two directions and not at the kerb. Marks e.bus.
const KNOWN = new Set('통일로 천호대로 도봉로 미아로 동소문로 시흥대로 한강대로 공항대로 경인로 종로 송파대로 수색로 성산로 신촌로 망우로 왕산로 마포대로 동작대로 신반포로 노량진로 양화로 강남대로 중앙로'.split(' ')); // the axes that have them; the stops say on which stretch
export function busLanes(E, V, stops, log) {
	const D = 40, cell = new Map(), key = (x, z) => Math.floor(x / D) * 8192 + Math.floor(z / D), use = E.filter(e => e.s.c > 0 && e.s.c < 5 && !e.s.link && !e.s.tu && e.s.name);
	for (const e of use) { e.L = 0; for (let i = 1; i < e.V.length; i++) { const a = V[e.V[i - 1]], b = V[e.V[i]], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < .5) continue; for (let t = 0; t < l; t += D) { const k = key(a.x + (b.x - a.x) * t / l, a.z + (b.z - a.z) * t / l); (cell.get(k) || cell.set(k, []).get(k)).push([e, a, b, l, e.L]); } e.L += l; } }
	const got = new Map();
	for (const [x, z] of stops) { let best = 26, h = null; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [e, a, b, l] of cell.get(key(x + i * D, z + j * D)) || []) { const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, t = Math.max(0, Math.min(l, (x - a.x) * ux + (z - a.z) * uz)), d = Math.hypot(x - a.x - ux * t, z - a.z - uz * t); if (d < best) { best = d; h = { e, d, s: (z - a.z) * ux - (x - a.x) * uz }; } }
		if (!h) continue; const e = h.e, mid = e.med !== undefined ? h.s < e.hw * .1 : e.s.one ? false : h.d < e.hw * .5; const g = got.get(e.s.name) || got.set(e.s.name, { mid: [], n: 0 }).get(e.s.name); g.n++; if (mid) g.mid.push([x, z]); }
	const out = []; let n = 0; for (const [name, g] of got) if (KNOWN.has(name) && (g.mid.length > 3 || name === '강남대로')) { out.push(`${name} ${g.mid.length}/${g.n}`); for (const e of use) if (e.s.name === name && (e.lanes || e.s.lanes) >= (e.med === undefined && !e.s.one ? 6 : 3)) { const m = V[e.V[e.V.length >> 1]]; if (name === '강남대로' || g.mid.some(q => Math.hypot(q[0] - m.x, q[1] - m.z) < 900)) { e.bus = true; n++; } } }
	log('bus lanes in the middle', n, out.sort((a, b) => b.split(' ').at(-1).split('/')[0] - a.split(' ').at(-1).split('/')[0]).join(', '));
}
