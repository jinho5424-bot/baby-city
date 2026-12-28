// The grounds and real names of the schools of Seoul: node schools.mjs <map folder> <schools.bin>
// The game keeps weapons, crime and missions off these grounds (src/schools.js): the names and those rules belong together.
import fs from 'fs';
import zlib from 'zlib';
import { load } from './read.mjs';
import { inBox } from './geo.mjs';
const [, , dir, out] = process.argv, O = load(dir);
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const size = p => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a / 2); };
const mid = p => { let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; } return [x / p.length * 2, z / p.length * 2]; };
const tidy = s => (s || '').replace(/\s*[([].*$/, '').replace(/^구\./, '').replace('대힉', '대학').replace(/초등교$/, '초등학교').replace(/미양중\.고등학교/, '미양중고등학교').replace(/\s+(초|중|고)등?학교$/, m => m.trim()).trim();
const REAL = /(초등학교|중학교|고등학교|대학교|대학|대학원|중고등학교|초중학교|초중고등학교|여중|여고|(?<!온라인|사이버)학교|캠퍼스)( .*(캠퍼스|대학|병설).*)?$|초, |중, /, NOT = /불교대학$|어학원|교회|성당|실버|노인|학원$|운동장|주차장|부지$|교육지원청|연구원|유치원|어린이집|학습관|학습센터|교육원|선수촌|아카데미|평생|소방학교|운전|댄스|요리|사이버|디지털|온라인|방송통신|원격|기숙사|동문|정문|후문|전문학교|실용|등산|목소리|꼼지락|꿈땅|유아학교|자연학교|숲문화|경찰학교|50플러스|50\+|문화예술정보|^구 |익스트림|지구촌/;
const good = s => s.length > 3 && s.length < 24 && /[가-힣]/.test(s) && REAL.test(s) && !NOT.test(s), kind = s => /초등|초중|초, /.test(s) ? 1 : /중학교|중고|여중|중, /.test(s) ? 2 : /고등|여고/.test(s) ? 3 : /대학|캠퍼스/.test(s) ? 4 : 0;
// Douglas-Peucker to a metre
const thin = p => { const n = p.length / 2, keep = new Uint8Array(n); const go = (a, b) => { let m = 0, k = -1; const ax = p[a * 2], az = p[a * 2 + 1], dx = p[b * 2] - ax, dz = p[b * 2 + 1] - az, l = Math.hypot(dx, dz); for (let i = a + 1; i < b; i++) { const ex = p[i * 2] - ax, ez = p[i * 2 + 1] - az, d = l ? Math.abs(ex * dz - ez * dx) / l : Math.hypot(ex, ez); if (d > m) { m = d; k = i; } } if (m > 1) { keep[k] = 1; go(a, k); go(k, b); } }; keep[0] = keep[n - 1] = 1; go(0, n - 1); const q = []; for (let i = 0; i < n; i++) if (keep[i]) q.push(Math.round(p[i * 2]), Math.round(p[i * 2 + 1])); if (q.length > 4 && q[0] === q[q.length - 2] && q[1] === q[q.length - 1]) q.length -= 2; return q; };
const P = O.pois.filter(p => /school|university|college/.test(p.k) && good(tidy(p.name))).map(p => ({ name: tidy(p.name), x: p.x, z: p.z })), L = [];
for (const a of O.areas) { if (!/^(school|university|college)$/.test(a.k)) continue; const r = a.rings.reduce((m, q) => size(q) > size(m) ? q : m), own = tidy(a.T['name:ko'] || a.T.name); if (/개포디지털혁신파크|연구원|소방학교|교육지원청|직업능력/.test(own) || size(r) < 300) continue;
	const [x, z] = mid(r); if (!inBox(x, z)) continue; const pts = P.filter(p => a.rings.some(q => inside(q, p.x, p.z))); for (const p of pts) p.used = true; const name = good(own) ? own : [...new Set(pts.map(p => p.name))].slice(0, 2).join(' · '); L.push({ name, k: name ? kind(name) : /univ|coll/.test(a.k) ? 4 : 0, x, z, rings: a.rings.filter(q => size(q) > 200).map(thin) }); }
// a building that is a school and stands on no ground of its own
for (const b of O.buildings) { const name = tidy(b.T.name); if (!good(name)) continue; const r = b.rings[0], [x, z] = mid(r); if (!inBox(x, z) || L.some(a => a.rings.some(q => inside(q, x, z))) || L.some(a => a.name === name && Math.hypot(a.x - x, a.z - z) < 500)) continue; L.push({ name, k: kind(name), x, z, rings: [thin(r)] }); }
// only a point: the game makes the ground from the school buildings that stand there
for (const p of P) if (!p.used && inBox(p.x, p.z) && !L.some(a => a.name === p.name && Math.hypot(a.x - p.x, a.z - p.z) < 600)) L.push({ name: p.name, k: kind(p.name), x: p.x, z: p.z, rings: [] });
L.sort((a, b) => Math.floor(a.z / 500) - Math.floor(b.z / 500) || a.x - b.x);
fs.writeFileSync(out, zlib.deflateRawSync(L.map(s => [s.name, s.k, Math.round(s.x), Math.round(s.z), ...s.rings.map(r => { let x = Math.round(s.x), z = Math.round(s.z); const o = []; for (let i = 0; i < r.length; i += 2) { o.push(r[i] - x, r[i + 1] - z); x = r[i]; z = r[i + 1]; } return o.join(' '); })].join('|')).join('\n') + '\n', { level: 9 }));
const N = ['?', '초', '중', '고', '대']; console.log(L.length, 'nameless', L.filter(s => !s.name).length, 'points', L.filter(s => !s.rings.length).length); for (let k = 0; k < 5; k++) { const q = L.filter(s => s.k === k && s.name); console.log(N[k], q.length, q.map(s => s.name).slice(0, k ? 25 : 90).join(' · ')); }
