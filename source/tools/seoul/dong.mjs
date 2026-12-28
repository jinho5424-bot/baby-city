// Names of the neighbourhoods for the big map: node dong.mjs <Seoul.osm.pbf>   Map data (c) OpenStreetMap contributors, ODbL.
import fs from 'fs';
import { readPbf } from './pbf.mjs';
import { px, pz, inBox } from './geo.mjs';
const L = []; readPbf(process.argv[2], { node(id, la, lo, t) { if (!t || !/^(quarter|village)$/.test(t.place || '')) return; const n = (t['name:ko'] || t.name || '').trim(), x = Math.round(px(lo)), z = Math.round(pz(la)); if (/^[가-힣0-9·]{2,8}(동|가|리|로)$/.test(n) && inBox(x, z, -60) && !L.some(q => q[0] === n && Math.hypot(q[1] - x, q[2] - z) < 900)) L.push([n, x, z]); }, way() { }, relation() { } });
L.sort((a, b) => a[2] - b[2] || a[1] - b[1]); fs.writeFileSync(new URL('../../src/seouldong.json', import.meta.url), JSON.stringify(L)); console.log(L.length, 'names');
