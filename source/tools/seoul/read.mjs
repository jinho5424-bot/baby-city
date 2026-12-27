// Step 1: the parts of the map file the game needs, as { roads, paths, rails, buildings, areas, pois } in metres. Cached, because reading takes a while.
import fs from 'fs';
import v8 from 'v8';
import { readPbf } from './pbf.mjs';
import { px, pz, inBox } from './geo.mjs';
const DRIVE = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(unclassified|residential|living_street|service)$/, FOOT = /^(footway|path|steps|pedestrian|track|cycleway)$/;
export function load(dir) {
	const cache = dir + '/osm.cache'; if (fs.existsSync(cache)) return v8.deserialize(fs.readFileSync(cache));
	const pos = new Map(), nodeTags = new Map(), ways = new Map(), O = { roads: [], paths: [], rails: [], buildings: [], areas: [], pois: [], signals: new Set(), stations: [], waters: [], aero: [] }, rels = [];
	const R1 = v => Math.round(v * 100) / 100, line = refs => { const o = []; for (const r of refs) { const p = pos.get(r); if (p) o.push(p[0], p[1]); } return o; }, near = l => { for (let i = 0; i < l.length; i += 2) if (inBox(l[i], l[i + 1])) return true; return false; };
	const area = T => T.natural === 'water' || T.waterway === 'riverbank' || T.waterway === 'dock' ? 'water' : T.natural && /^(wood|scrub|heath|grassland|sand|shingle|beach|bare_rock|rock|wetland)$/.test(T.natural) ? T.natural : T.leisure && /^(park|garden|pitch|golf_course|playground|track|stadium|sports_centre|swimming_pool|nature_reserve|marina)$/.test(T.leisure) ? T.leisure : T.aeroway && /^(apron|aerodrome|runway|taxiway|helipad)$/.test(T.aeroway) ? T.aeroway : T.landuse || (T.military ? 'military' : T.amenity && /^(parking|school|university|hospital|grave_yard|college)$/.test(T.amenity) ? T.amenity : T.highway === 'pedestrian' ? 'plaza' : T.man_made === 'pier' ? 'pier' : T.tourism === 'theme_park' || T.tourism === 'zoo' ? T.tourism : T.historic || null);
	readPbf(dir + '/Seoul.osm.pbf', {
		node(id, la, lo, T) { const x = R1(px(lo)), z = R1(pz(la)); if (!inBox(x, z, 40000)) return; pos.set(id, [x, z]); if (!T) return; if (T.highway === 'traffic_signals') O.signals.add(id); if (T.railway === 'station' || T.railway === 'subway_entrance') O.stations.push({ x, z, k: T.railway, name: T.name, ref: T.ref, station: T.station, T }); else if (T.shop || T.amenity || T.tourism || T.office || T.leisure) if (inBox(x, z)) O.pois.push({ x, z, k: T.shop ? 'shop:' + T.shop : T.amenity ? 'amenity:' + T.amenity : T.tourism ? 'tourism:' + T.tourism : T.leisure ? 'leisure:' + T.leisure : 'office:' + T.office, name: T.name }); },
		way(id, refs, T) {
			const p = line(refs); if (p.length < 4) return; const closed = refs[0] === refs.at(-1);
			ways.set(id, { refs, p }); if (!near(p)) return;
			if (T.highway && DRIVE.test(T.highway) && T.area !== 'yes') { if (T.access === 'no' && !/^(trunk|primary|motorway)/.test(T.highway)) return; O.roads.push({ id, refs, p, T }); return; }
			if (T.highway && FOOT.test(T.highway) && !(closed && (T.area === 'yes'))) { O.paths.push({ p, k: T.highway, T }); return; }
			if (T.railway && /^(rail|subway|light_rail|platform|monorail)$/.test(T.railway)) { O.rails.push({ p, k: T.railway, T, refs }); if (!closed) return; }
			if (T.waterway && !closed) { O.waters.push({ p, k: T.waterway, T }); return; } if (T.aeroway && !closed) { O.aero.push({ p, k: T.aeroway, T }); return; }
			if ((T.building || T['building:part']) && closed) { if (T.building && T.building !== 'no') O.buildings.push({ rings: [p], T }); return; }
			if (closed) { const k = area(T); if (k) O.areas.push({ rings: [p], k, T }); }
		},
		relation(id, M, T) { if (T.type === 'multipolygon') rels.push([M, T]); else if (T.route === 'subway' || T.route === 'light_rail' || T.route === 'train' && /호선|분당|경의|경춘|공항철도|서해선|경강/.test((T.ref || '') + (T.name || ''))) (O.lines ||= []).push({ T, stops: M.filter(m => m.type === 'node').map(m => pos.get(m.id)).filter(Boolean), ways: M.filter(m => m.type === 'way' && !/platform/.test(m.role)).map(m => m.id) }); else if (T.boundary === 'administrative' && (T.admin_level === '4' && T.name === '서울특별시' || T.admin_level === '6')) (O.admin ||= []).push([M, T]); },
	});
	const join = ms => { const segs = ms.map(m => ways.get(m.id)).filter(Boolean).map(w => ({ r: w.refs, p: w.p })), out = []; while (segs.length) { let { r, p } = segs.pop(); r = [...r]; p = [...p]; for (let go = true; go && r[0] !== r.at(-1);) { go = false; for (let i = 0; i < segs.length; i++) { const s = segs[i]; if (s.r[0] === r.at(-1)) { r.push(...s.r.slice(1)); p.push(...s.p.slice(2)); } else if (s.r.at(-1) === r.at(-1)) { r.push(...[...s.r].reverse().slice(1)); const q = []; for (let k = s.p.length - 4; k >= 0; k -= 2) q.push(s.p[k], s.p[k + 1]); p.push(...q); } else if (s.r.at(-1) === r[0]) { r.unshift(...s.r.slice(0, -1)); p.unshift(...s.p.slice(0, -2)); } else if (s.r[0] === r[0]) { r.unshift(...[...s.r].reverse().slice(0, -1)); const q = []; for (let k = s.p.length - 2; k >= 2; k -= 2) q.push(s.p[k], s.p[k + 1]); p.unshift(...q); } else continue; segs.splice(i, 1); go = true; break; } } if (p.length >= 6) out.push(p); } return out; };
	for (const [M, T] of rels) { const isB = T.building && T.building !== 'no', k = isB ? 'b' : area(T); if (!k) continue; const rings = join(M.filter(m => m.type === 'way')); if (!rings.length || !rings.some(near)) continue; (isB ? O.buildings : O.areas).push(isB ? { rings, T } : { rings, k, T }); }
	O.admin = (O.admin || []).map(([M, T]) => ({ name: T.name, level: T.admin_level, rings: join(M.filter(m => m.type === 'way')) })); O.lines = (O.lines || []).map(l => ({ ...l, ways: l.ways.map(w => ways.get(w)?.p).filter(Boolean) }));
	for (const r of O.roads) r.refs = Array.from(r.refs); fs.writeFileSync(cache, v8.serialize(O)); return O;
}
