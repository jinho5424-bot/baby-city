// Home interiors: one furnished room per house, built only while the player is inside, plus the furniture shop and placement mode.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';
import * as MD from './models.js';
import * as AS from './assets.js';
import { ZONE_X, world } from './world.js';
import { fishMesh } from './fishing.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const CX = ZONE_X + 1000; // rooms sit far out at sea, where nothing of the island is drawn

// ---------------------------------------------------------------- shared materials (few, so a full room stays cheap)
const _m = {};
const std = (k, o) => _m[k] ||= new THREE.MeshStandardMaterial(o());
export const mat = {
	wood: () => std('wood', () => ({ color: 0xc9a27a, map: T.wood().map, normalMap: T.wood().normalMap, roughness: .5 })),
	dark: () => std('dark', () => ({ color: 0x6a4630, map: T.wood().map, normalMap: T.wood().normalMap, roughness: .4 })),
	white: () => std('white', () => ({ color: 0xeeece6, roughness: .35 })),
	ceil: () => std('ceil', () => ({ color: 0xe9e6de, roughness: 1 })),
	black: () => std('black', () => ({ color: 0x17181b, roughness: .35, metalness: .2 })),
	metal: () => std('metal', () => ({ color: 0xb4b9be, roughness: .3, metalness: .85 })),
	gold: () => std('gold', () => ({ color: 0xd9ab45, roughness: .25, metalness: .9 })),
	cloth: () => std('cloth', () => ({ color: 0xd9d4c8, roughness: .95, normalMap: T.fabric().normalMap })),
	blue: () => std('blue', () => ({ color: 0x34506b, roughness: .95, normalMap: T.fabric().normalMap })),
	red: () => std('red', () => ({ color: 0x8c2f2b, roughness: .9, normalMap: T.fabric().normalMap })),
	green: () => std('green', () => ({ color: 0x3f7a3d, roughness: .8 })),
	felt: () => std('felt', () => ({ color: 0x1d6b45, roughness: 1 })),
	lamp: () => std('lamp', () => ({ color: 0xfff0d0, emissive: 0xffd79a, emissiveIntensity: 1.6, roughness: .6 })),
	screen: () => std('screen', () => ({ color: 0x05070a, emissive: 0x2f6f9f, emissiveIntensity: .9, roughness: .15 })),
	glass: () => _m.glass ||= new THREE.MeshStandardMaterial({ color: 0xbfd8e2, roughness: .05, metalness: .1, transparent: true, opacity: .18, depthWrite: false }),
	water: () => _m.water ||= new THREE.MeshStandardMaterial({ color: 0x2f8fb8, emissive: 0x1c6f98, emissiveIntensity: .5, roughness: .1, transparent: true, opacity: .4, depthWrite: false }),
};
export const box = (w, h, d, r = .025) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
export function kit() { // collects parts, one merged mesh per material
	const by = {};
	const k = {
		add(m, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { (by[m] ||= []).push(MD.xf(geo, [x, y, z], [rx, ry, rz])); return k; },
		build() { const g = new THREE.Group(); for (const m in by) { const o = new THREE.Mesh(MD.merge(by[m]), mat[m]()); o.castShadow = !['glass', 'water', 'lamp'].includes(m); o.receiveShadow = true; g.add(o); } return g; },
	};
	return k;
}

// ---------------------------------------------------------------- furniture: footprint w × d, height h (metres). No h = walk over it.
const legs = (k, m, w, d, h, r = .03) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(m, cyl(r, r * .8, h, 8), x * (w / 2 - .07), h / 2, z * (d / 2 - .07)); return k; };
const sofa = (w, c) => { const k = kit().add(c, box(w, .28, .9, .07), 0, .28, 0).add(c, box(w, .5, .22, .08), 0, .62, -.36); for (const s of [-1, 1]) k.add(c, box(.18, .34, .9, .07), s * (w / 2 - .09), .5, 0); const n = Math.max(1, Math.round((w - .4) / .75)), cw = (w - .4) / n; for (let i = 0; i < n; i++) k.add('cloth', box(cw - .02, .14, .66, .06), -(w - .4) / 2 + cw * (i + .5), .48, .08); return legs(k, 'dark', w, .9, .14); };
const bed = (w, c, m) => { const k = kit().add(m, box(w + .1, .26, 2.08), 0, .2, 0).add(m, box(w + .1, .95, .09), 0, .55, -1.03).add('white', box(w, .24, 2, .08), 0, .43, 0).add(c, box(w + .04, .12, 1.35, .05), 0, .54, .33); const n = w > 1.3 ? 2 : 1; for (let i = 0; i < n; i++) k.add('white', box(Math.min(.62, w - .2), .13, .38, .06), n > 1 ? (i - .5) * w * .5 : 0, .6, -.72); return k; };
export const FURN = {
	bed: { name: '싱글 침대', price: 600, w: 1.1, d: 2.12, h: .7, use: 'sleep', d_: '자고 저장', make: () => bed(1, 'blue', 'wood') },
	kingbed: { name: '킹사이즈 침대', price: 4200, w: 2.1, d: 2.12, h: .7, use: 'sleep', d_: '자고 저장', make: () => bed(2, 'red', 'dark') },
	sofa: { name: '3인 소파', price: 1400, w: 2.2, d: .92, h: .8, use: 'rest', d_: '쉬면 피로 회복', make: () => sofa(2.2, 'blue') },
	chair: { name: '1인 소파', price: 700, w: 1, d: .92, h: .8, use: 'rest', d_: '쉬면 피로 회복', make: () => sofa(1, 'red') },
	table: { name: '식탁 세트', price: 900, w: 1.7, d: 1.7, h: .75, d_: '의자 4개', make: () => { const k = legs(kit().add('wood', box(1.4, .05, .85), 0, .74, 0), 'wood', 1.4, .85, .72); for (const x of [-.38, .38]) for (const s of [-1, 1]) { k.add('wood', box(.42, .04, .4), x, .45, s * .62).add('wood', box(.42, .45, .035), x, .72, s * .81); for (const a of [-.17, .17]) for (const b of [-.16, .16]) k.add('wood', cyl(.017, .015, .45, 6), x + a, .22, s * .62 + b); } return k; } },
	coffee: { name: '소파 테이블', price: 350, w: 1.1, d: .6, h: .42, make: () => legs(kit().add('dark', box(1.1, .05, .6), 0, .4, 0).add('dark', box(1, .03, .5), 0, .16, 0), 'black', 1.1, .6, .4) },
	tv: { name: '65인치 TV', price: 2600, w: 1.8, d: .45, h: 1.3, use: 'tv', d_: '켜고 끄기', make: () => kit().add('dark', box(1.8, .42, .45), 0, .23, 0).add('black', box(1.48, .86, .05, .012), 0, .94, 0).add('screen', box(1.42, .8, .012, .004), 0, .94, .024).add('black', box(.5, .06, .2), 0, .47, 0) },
	fridge: { name: '냉장고', price: 1900, w: .9, d: .75, h: 1.85, use: 'fridge', d_: '배고픔 +45', make: () => kit().add('metal', box(.9, 1.85, .72, .04), 0, .93, 0).add('black', box(.012, 1.75, .01, .003), 0, .95, .362).add('black', box(.02, .5, .04), -.06, 1.15, .385).add('black', box(.02, .5, .04), .06, 1.15, .385) },
	kitchen: { name: '주방 세트', price: 6500, w: 2.6, d: .68, h: .92, use: 'cook', d_: '요리하면 배고픔 가득', make: () => { const k = kit().add('white', box(2.6, .84, .62), 0, .44, 0).add('black', box(2.64, .05, .68), 0, .9, .01).add('white', box(2.6, .6, .34), 0, 1.85, -.15).add('metal', box(.6, .03, .4), -.75, .92, .02).add('black', cyl(.014, .014, .3, 8), -.75, 1.07, -.18).add('black', box(.56, .012, .48, .004), .55, .932, 0); for (const x of [.42, .68]) for (const z of [-.1, .12]) k.add('metal', new THREE.TorusGeometry(.075, .008, 6, 18), x, .94, z, Math.PI / 2); for (let i = 0; i < 4; i++) k.add('metal', box(.2, .015, .02), -.98 + i * .65, .74, .32).add('metal', box(.015, .16, .02), -.98 + i * .65, 1.66, .03); return k; } },
	desk: { name: '컴퓨터 책상', price: 3200, w: 1.5, d: 1.2, h: .76, use: 'pc', d_: '주식 거래', make: () => legs(kit().add('wood', box(1.5, .04, .7), 0, .74, -.25).add('black', box(.78, .44, .03, .01), 0, 1.09, -.42).add('screen', box(.74, .4, .01, .003), 0, 1.09, -.402).add('black', box(.2, .1, .14), 0, .8, -.44).add('black', box(.46, .02, .15), 0, .77, -.14).add('black', box(.2, .44, .44), .6, .98, -.3).add('red', box(.5, .08, .48, .04), 0, .48, .32).add('red', box(.46, .62, .08, .04), 0, .86, .54).add('black', cyl(.03, .03, .4, 8), 0, .25, .32).add('black', cyl(.26, .28, .05, 12), 0, .05, .32), 'black', 1.5, 1.2, .1) },
	shelf: { name: '책장', price: 550, w: 1.1, d: .34, h: 1.9, make: () => { const k = kit().add('dark', box(1.1, 1.9, .03), 0, .95, -.15); for (const s of [-1, 1]) k.add('dark', box(.035, 1.9, .32), s * .53, .95, 0); for (let i = 0; i < 6; i++) k.add('dark', box(1.06, .03, .32), 0, .06 + i * .365, 0); const c = ['red', 'blue', 'cloth', 'green', 'black']; for (let i = 0; i < 5; i++) { let x = -.48; while (x < .4 - (i % 2) * .22) { const w = .03 + ((x * 97 + i * 31) % 1 + 1) % 1 * .03, h = .22 + ((x * 53 + i * 17) % 1 + 1) % 1 * .08; k.add(c[Math.abs(Math.round(x * 41 + i)) % 5], box(w, h, .2, .004), x + w / 2, .08 + i * .365 + h / 2, .02); x += w + .004; } } return k; } },
	lamp: { name: '스탠드 조명', price: 160, w: .42, d: .42, h: 1.6, make: () => kit().add('black', cyl(.15, .16, .03, 20), 0, .015, 0).add('black', cyl(.012, .012, 1.4, 8), 0, .7, 0).add('lamp', cyl(.13, .2, .28, 20), 0, 1.5, 0) },
	plant: { name: '큰 화분', price: 90, w: .5, d: .5, h: 1.3, make: () => { const k = kit().add('white', cyl(.2, .15, .36, 18), 0, .18, 0).add('dark', cyl(.185, .185, .02, 16), 0, .35, 0); for (let i = 0; i < 13; i++) { const a = i * 2.4, t = .25 + (i % 4) * .17, l = .5 + (i % 3) * .16, g = new THREE.SphereGeometry(.5, 7, 5); g.scale(.13, l, .02); g.translate(0, l * .5, 0); k.add('green', g, Math.cos(a) * .03, .36, Math.sin(a) * .03, Math.sin(a) * t, -a, -Math.cos(a) * t); } return k; } },
	rug: { name: '러그', price: 320, w: 2.6, d: 1.8, make: () => kit().add('red', box(2.6, .015, 1.8, .006), 0, .01, 0).add('cloth', box(2.3, .017, 1.5, .006), 0, .011, 0).add('blue', box(2.1, .019, 1.3, .006), 0, .012, 0) },
	painting: { name: '그림 액자', price: 2400, w: 1.3, d: .06, wall: 1.55, d_: '벽에 걸려요', make: () => { const g = kit().add('gold', box(1.3, .9, .05), 0, 0, 0).build(); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.16, .76), std('art', () => ({ map: artTex(), roughness: .7 }))); p.position.z = .028; g.add(p); return g; } },
	aquarium: { name: '대형 수족관', price: 7500, w: 1.8, d: .6, h: 1.5, use: 'fish', d_: '낚은 물고기가 헤엄쳐요', make: aquarium },
	safe: { name: '금고', price: 9000, w: .8, d: .7, h: 1.1, use: 'safe', d_: '현금 보관 · 체포돼도 안전', make: () => kit().add('black', box(.8, 1.1, .66, .03), 0, .56, 0).add('metal', box(.68, .96, .03, .01), 0, .56, .33).add('gold', new THREE.TorusGeometry(.085, .014, 8, 24), .08, .6, .37).add('gold', cyl(.03, .03, .06, 12), .08, .6, .36, Math.PI / 2).add('black', cyl(.05, .05, .03, 16), -.17, .72, .355, Math.PI / 2) },
	rack: { name: '무기 진열장', price: 13000, w: 2.4, d: .42, h: 2.2, use: 'guns', d_: '가진 총을 전시하고 골라 들기', make: rack },
	trophy: { name: '트로피 장식장', price: 3500, w: 1.1, d: .4, h: 1.9, use: 'trophy', d_: '격투장 우승 기록', make: trophies },
	bench: { name: '벤치프레스', price: 2200, w: 1.7, d: 1.5, h: .6, use: 'gym', d_: '근력 능력치 상승', make: () => { const k = kit().add('red', box(.32, .1, 1.2, .04), 0, .46, .1).add('metal', cyl(.014, .014, 1.7, 10), 0, 1.02, -.35, 0, 0, Math.PI / 2); for (const s of [-1, 1]) k.add('black', box(.06, 1.02, .06), s * .45, .51, -.42).add('black', cyl(.22, .22, .06, 24), s * .7, 1.02, -.35, 0, 0, Math.PI / 2).add('black', cyl(.17, .17, .05, 24), s * .77, 1.02, -.35, 0, 0, Math.PI / 2).add('black', box(.05, .42, .05), 0, .21, s * .45 + .1); return k.add('black', box(.95, .05, .06), 0, .06, -.42); } },
	piano: { name: '업라이트 피아노', price: 16000, w: 1.5, d: 1.1, h: 1.25, use: 'piano', d_: '연주하기', make: () => { const k = kit().add('black', box(1.5, 1.25, .34), 0, .63, -.36).add('black', box(1.5, .12, .34), 0, .68, -.06).add('white', box(1.36, .03, .15, .005), 0, .755, 0); for (let i = 0; i < 28; i++) if (![2, 6].includes(i % 7)) k.add('black', box(.022, .025, .09, .004), -.63 + i * .048, .775, -.03); return legs(k.add('dark', box(.7, .07, .32, .03), 0, .47, .36), 'black', 1.4, .7, .6).add('black', cyl(.02, .02, .45, 8), -.28, .22, .36).add('black', cyl(.02, .02, .45, 8), .28, .22, .36); } },
	pool: { name: '당구대', price: 8000, w: 2.5, d: 1.4, h: .85, make: () => { const k = legs(kit().add('dark', box(2.5, .16, 1.4), 0, .74, 0).add('felt', box(2.24, .02, 1.14, .004), 0, .825, 0), 'dark', 2.4, 1.3, .68, .07); for (const s of [-1, 1]) k.add('dark', box(2.5, .07, .12), 0, .85, s * .64).add('dark', box(.12, .07, 1.4), s * 1.19, .85, 0); const c = ['white', 'red', 'gold', 'blue', 'black', 'green']; for (let i = 0; i < 10; i++) k.add(c[i % 6], new THREE.SphereGeometry(.029, 10, 8), i ? .4 + (i % 4) * .055 : -.6, .864, i ? ((i * 7) % 5 - 2) * .05 : 0); return k; } },
	arcade: { name: '오락기', price: 6000, w: .8, d: .85, h: 1.8, use: 'arcade', d_: '볼링과 골프를 공짜로', make: () => kit().add('blue', box(.8, 1.8, .6), 0, .9, -.12).add('red', box(.74, .22, .04), 0, 1.66, .19).add('screen', box(.64, .5, .02, .005), 0, 1.3, .185, -.12).add('black', box(.76, .08, .36), 0, .95, .28, .15).add('gold', new THREE.SphereGeometry(.03, 10, 8), -.2, 1.08, .28).add('black', cyl(.008, .008, .1, 6), -.2, 1.02, .28).add('red', cyl(.025, .025, .03, 12), .08, 1, .27).add('green', cyl(.025, .025, .03, 12), .18, 1, .27) },
	dogbed: { name: '강아지 집', price: 260, w: .9, d: .9, h: .9, use: 'dog', d_: '강아지 기분 +30', make: () => { const k = kit().add('wood', box(.85, .04, .85), 0, .03, 0).add('wood', box(.04, .55, .85), -.4, .3, 0).add('wood', box(.04, .55, .85), .4, .3, 0).add('wood', box(.85, .55, .04), 0, .3, -.4).add('wood', box(.2, .55, .04), -.32, .3, .4).add('wood', box(.2, .55, .04), .32, .3, .4); for (const s of [-1, 1]) k.add('red', box(.56, .04, .96), s * .24, .72, 0, 0, 0, -s * .62); return k.add('cloth', box(.7, .06, .7, .03), 0, .08, 0); } },
};
let _art = null;
function artTex() {
	if (_art) return _art; const c = document.createElement('canvas'); c.width = 256; c.height = 168; const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 168);
	s.addColorStop(0, '#24325c'); s.addColorStop(.45, '#d9785a'); s.addColorStop(.58, '#f3c27a'); s.addColorStop(.6, '#2c5a73'); s.addColorStop(1, '#12303f'); g.fillStyle = s; g.fillRect(0, 0, 256, 168);
	g.fillStyle = '#ffe3a8'; g.beginPath(); g.arc(170, 92, 15, 0, 7); g.fill(); g.fillStyle = '#ffdf9a88'; for (let i = 0; i < 26; i++) g.fillRect(150 + Math.sin(i * 5) * (8 + i * .5), 102 + i * 2.4, 16 + Math.cos(i * 3) * 9, 1.3);
	g.fillStyle = '#141c2c'; for (let i = 0; i < 15; i++) { const h = 14 + (i * 37 % 43); g.fillRect(i * 9, 100 - h, 8, h + 1); } _art = new THREE.CanvasTexture(c); _art.colorSpace = THREE.SRGBColorSpace; return _art;
}
function aquarium(S) {
	const g = kit().add('dark', box(1.8, .6, .6), 0, .3, 0).add('black', box(1.8, .06, .6), 0, 1.47, 0).add('cloth', box(1.72, .06, .52), 0, .64, 0).add('green', cyl(.012, .03, .45, 5), -.6, .88, -.1, .1).add('green', cyl(.012, .03, .35, 5), -.5, .82, .05, -.15).add('green', cyl(.012, .03, .5, 5), .62, .9, -.12, .1, 0, .1).add('metal', new THREE.DodecahedronGeometry(.11), .3, .7, -.05).add('water', new THREE.BoxGeometry(1.74, .78, .54), 0, 1.04, 0).add('glass', new THREE.BoxGeometry(1.79, .84, .59), 0, 1.04, 0).build();
	const ids = Object.keys(S.fishDex || {}).filter(i => i !== 'boot').slice(-7); g.userData.fish = (ids.length ? ids : ['mackerel']).map((id, i) => { const m = fishMesh(id); m.scale.setScalar(id === 'marlin' ? .2 : .25); m.userData.p = i * 1.7; m.userData.y = .8 + (i % 4) * .15; g.add(m); return m; });
	return g;
}
const showGuns = new Map(); // one display copy per weapon type, reused between visits
function rack(S) {
	const g = kit().add('dark', box(2.4, 2.2, .06), 0, 1.1, -.17).add('dark', box(2.4, .5, .4), 0, .25, 0).add('dark', box(.06, 2.2, .3), -1.17, 1.1, -.05).add('dark', box(.06, 2.2, .3), 1.17, 1.1, -.05).add('dark', box(2.4, .06, .34), 0, 2.2, -.03).add('lamp', box(2.2, .02, .04, .005), 0, 2.16, .08).add('glass', new THREE.BoxGeometry(2.28, 1.62, .01), 0, 1.34, .12).build();
	const own = MD.WEAPONS.map((w, i) => [w, i]).filter(([w, i]) => i && S.weapons[i]).slice(0, 14);
	own.forEach(([w], n) => { let m = showGuns.get(w.type); if (!m) { m = AS.registerGun(MD.makeGun(w.type), w.type); m.userData.shared = true; showGuns.set(w.type, m); } const mel = w.base === 'melee'; m.visible = true; m.position.set(-.58 + (n % 2) * 1.16 - (mel ? .25 : .1), .68 + Math.floor(n / 2) * .215, -.05); m.rotation.set(0, Math.PI / 2, 0); g.add(m); });
	return g;
}
function trophies(S) {
	const k = kit().add('dark', box(1.1, 1.9, .03), 0, .95, -.18); for (const s of [-1, 1]) k.add('dark', box(.04, 1.9, .38), s * .53, .95, 0); for (let i = 0; i < 4; i++) k.add('dark', box(1.06, .03, .38), 0, .06 + i * .6, 0);
	const n = Math.min(9, S.fight?.best || 0); for (let i = 0; i < n; i++) { const x = -.32 + (i % 3) * .32, y = .08 + (2 - Math.floor(i / 3)) * .6, m = i >= 5 ? 'gold' : i % 2 ? 'metal' : 'gold'; k.add('black', box(.13, .06, .13), x, y + .03, 0).add(m, cyl(.012, .03, .13, 10), x, y + .12, 0).add(m, cyl(.075, .03, .15, 18), x, y + .25, 0); for (const s of [-1, 1]) k.add(m, new THREE.TorusGeometry(.035, .008, 6, 14), x + s * .085, y + .26, 0); }
	return k.build();
}

// ---------------------------------------------------------------- rooms
const SIZES = { base: [7, 6, 2.8, 14], h0: [6, 5.5, 2.7, 12], h1: [8, 7, 2.8, 18], h2: [9.5, 8, 3, 22], h3: [10.5, 9, 3, 26], h4: [12, 10, 3.2, 32], h5: [14, 11, 3.6, 38], h6: [18, 14, 4.2, 50] };
export const WALLS = [['화이트', '#efebe2', 0], ['베이지', '#d9c6a4', 300], ['세이지 그린', '#93a68c', 300], ['네이비', '#33435e', 500], ['버건디', '#6e2f33', 500], ['차콜', '#3c3f44', 800]];
export const FLOORS = [['원목 마루', 'wood', '#d2a878', 0], ['다크 월넛', 'wood', '#6d4a34', 900], ['흰 대리석', 'tile', '#ece9e4', 2500], ['검은 대리석', 'tile', '#25272b', 4000], ['회색 카펫', 'rug', '#8b8a88', 600]];
let _tile = null;
export function tileTex() { if (_tile) return _tile; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#b9bcc266'; for (let i = 0; i < 14; i++) { g.lineWidth = .6 + (i % 3); g.beginPath(); let x = (i * 83) % 256, y = 0; g.moveTo(x, y); while (y < 256) { x += Math.sin(i * 9 + y * .05) * 18; y += 22; g.lineTo(x, y); } g.stroke(); } g.strokeStyle = '#9a9a98'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); _tile = new THREE.CanvasTexture(c); _tile.wrapS = _tile.wrapT = THREE.RepeatWrapping; _tile.colorSpace = THREE.SRGBColorSpace; _tile.anisotropy = 4; return _tile; }
// walls with real window holes, so sunlight falls into the room
export function wallMesh(len, h, holes, m, th = .16) {
	const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, h); s.lineTo(-len / 2, h); s.closePath();
	for (const [x, y, w, hh] of holes) { const p = new THREE.Path(); p.moveTo(x - w / 2, y); p.lineTo(x - w / 2, y + hh); p.lineTo(x + w / 2, y + hh); p.lineTo(x + w / 2, y); p.closePath(); s.holes.push(p); }
	const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
	const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; // inner face at z = 0 when facing -z
}

export function createHome(ctx) {
	const { S, game, toast, fmt, save, pressed } = ctx;
	S.homes ||= {}; S.safe ||= 0;
	let room = null, ghost = null, glassMat = null, tvOn = true, useT = 0;
	const data = id => S.homes[id] ||= { wall: 0, floor: 0, items: [{ t: 'bed', x: -1.9, z: 1.6, r: 0 }, { t: 'lamp', x: -.9, z: 2.3, r: 0 }] };
	function enter(id, name, back) {
		const [w, d, h, cap] = SIZES[id] || SIZES.base, D = data(id);
		for (const it of D.items) if (FURN[it.t] && !FURN[it.t].wall) { const [fw, fd] = foot(it); it.x = clamp(it.x, -w / 2 + fw / 2 + .02, w / 2 - fw / 2 - .02); it.z = clamp(it.z, -d / 2 + fd / 2 + .02, d / 2 - fd / 2 - .02); }
		room = { id, name, w, d, h, cap, D, objs: [] };
		build(); ctx.openZone({ kind: 'home', name, back, group: room.group, solids: room.solids, h, spawn: new V3(CX + room.door, 0, -d / 2 + 1.9), yaw: 0, light: { y: h - .95, i: 8 + w * d * .14, color: 0xffe2bd, dist: 30 }, env: .42, hemi: .55, sun: true });
		if (!S.homeTip) { S.homeTip = 1; toast('🏠 내 집! R로 가구를 사서 꾸미고, 가구 앞에서 F로 사용해요'); }
	}
	const foot = it => { const f = FURN[it.t]; return it.r % 2 ? [f.d, f.w] : [f.w, f.d]; };
	const put = (o, it) => { o.position.set(CX + it.x, FURN[it.t].wall || 0, it.z); o.rotation.y = it.r * Math.PI / 2; };
	const make = t => { const m = FURN[t].make(S); return m.build ? m.build() : m; };
	function build() {
		const { w, d, h, D } = room, g = room.group = new THREE.Group();
		const wall = new THREE.MeshStandardMaterial({ color: WALLS[D.wall][1], normalMap: T.fabric().normalMap, normalScale: new THREE.Vector2(.35, .35), roughness: .92 });
		const F = FLOORS[D.floor], fm = new THREE.MeshStandardMaterial({ color: F[2], roughness: F[1] === 'tile' ? .12 : F[1] === 'rug' ? 1 : .42, map: F[1] === 'tile' ? tileTex() : F[1] === 'wood' ? T.wood().map : null, normalMap: F[1] === 'wood' ? T.wood().normalMap : F[1] === 'rug' ? T.fabric().normalMap : null });
		room.own = [wall, fm];
		const fg = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.2, uv.getY(i) * d / 1.2);
		const fl = new THREE.Mesh(fg, fm); fl.position.x = CX; fl.receiveShadow = true; g.add(fl);
		const ceil = new THREE.Mesh(new THREE.BoxGeometry(w + .4, .12, d + .4), mat.ceil()); ceil.position.set(CX, h + .06, 0); ceil.castShadow = true; g.add(ceil);
		const nS = Math.max(1, Math.round(w / 3.4)), ws = [], wh = Math.min(1.9, h - 1.1); for (let i = 0; i < nS; i++) ws.push([(i + .5) / nS * w - w / 2, .75, Math.min(1.9, w / nS - .8), wh]);
		const side = d > 6 ? [[d * .22, .85, 1.5, wh - .15]] : [];
		const add = (len, holes, x, z, ry) => { const m = wallMesh(len, h, holes, wall); m.position.set(CX + x, 0, z); m.rotation.y = ry; g.add(m); return m; };
		add(w, ws, 0, d / 2, 0); add(w, [], 0, -d / 2, Math.PI); add(d, side.map(([x, ...r]) => [-x, ...r]), w / 2, 0, Math.PI / 2); add(d, side, -w / 2, 0, -Math.PI / 2);
		glassMat ||= new THREE.MeshBasicMaterial({ color: 0xffffff }); const k = kit(), panes = [];
		const win = (x, y, z, ww, hh, ry) => { const gl = MD.xf(new THREE.PlaneGeometry(ww, hh), [x, y + hh / 2, z], [0, ry + Math.PI, 0]); panes.push(gl); const M = (a, b, W, H) => k.add('white', box(W, H, .07, .01), x + Math.cos(ry) * a, y + hh / 2 + b, z - Math.sin(ry) * a, 0, ry); M(0, hh / 2, ww, .06); M(0, -hh / 2, ww + .12, .07); M(-ww / 2, 0, .06, hh); M(ww / 2, 0, .06, hh); M(0, 0, .04, hh); };
		for (const [x, y, ww, hh] of ws) { win(x, y, d / 2 + .1, ww, hh, 0); for (const s of [-1, 1]) for (let q = 0; q < 4; q++) k.add('cloth', cyl(.045, .05, hh + .45, 8), x + s * (ww / 2 + .02 + q * .075), y + hh / 2 - .08, d / 2 - .09 - (q % 2) * .03); k.add('black', cyl(.014, .014, ww + .9, 8), x, y + hh + .16, d / 2 - .1, 0, 0, Math.PI / 2); }
		for (const [z, y, ww, hh] of side) { win(w / 2 + .1, y, z, ww, hh, Math.PI / 2); win(-w / 2 - .1, y, z, ww, hh, -Math.PI / 2); }
		// door, skirting boards, ceiling lamp
		room.door = clamp(w * .28, 1, w / 2 - 1); const dz = -d / 2;
		k.add('dark', box(.96, 2.1, .06), room.door, 1.05, dz + .02).add('white', box(.08, 2.18, .1), room.door - .53, 1.09, dz + .03).add('white', box(.08, 2.18, .1), room.door + .53, 1.09, dz + .03).add('white', box(1.14, .08, .1), room.door, 2.18, dz + .03).add('gold', new THREE.SphereGeometry(.035, 12, 8), room.door - .38, 1.02, dz + .09);
		k.add('white', box(w, .1, .025, .005), 0, .05, d / 2 - .012).add('white', box(.025, .1, d, .005), w / 2 - .012, .05, 0).add('white', box(.025, .1, d, .005), -w / 2 + .012, .05, 0);
		for (const x of w > 11 ? [-w / 4, w / 4] : [0]) k.add('lamp', cyl(.26, .26, .07, 28), x, h - .05, 0).add('metal', cyl(.28, .28, .03, 28), x, h - .015, 0);
		const pm = new THREE.Mesh(MD.merge(panes), glassMat); pm.position.x = CX; g.add(pm);
		const fx = k.build(); fx.position.x = CX; g.add(fx);
		room.shell = [[CX - w / 2 - .5, -d / 2 - .5, CX + w / 2 + .5, -d / 2], [CX - w / 2 - .5, d / 2, CX + w / 2 + .5, d / 2 + .5], [CX - w / 2 - .5, -d / 2, CX - w / 2, d / 2], [CX + w / 2, -d / 2, CX + w / 2 + .5, d / 2]].map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, h: 9, kind: 'building' }));
		if (w >= 12) { // half wall that splits large homes into two areas
			const L = d * .42, x = -w * .14, pw = wallMesh(L, h, [], wall); pw.position.set(CX + x, 0, d / 2 - L / 2); pw.rotation.y = Math.PI / 2; g.add(pw); room.shell.push({ x0: CX + x - .01, z0: d / 2 - L, x1: CX + x + .17, z1: d / 2, h: 9, kind: 'building' }); room.part = room.shell.at(-1);
		} else room.part = null;
		room.solids = []; room.objs = [];
		for (const it of D.items) if (FURN[it.t]) { const o = make(it.t); put(o, it); g.add(o); room.objs.push({ it, o }); }
		solids();
	}
	const rect = it => { const [fw, fd] = foot(it); return { x0: CX + it.x - fw / 2, z0: it.z - fd / 2, x1: CX + it.x + fw / 2, z1: it.z + fd / 2 }; };
	function solids() { room.solids.length = 0; room.solids.push(...room.shell); for (const { it } of room.objs) { const f = FURN[it.t]; if (f.h) room.solids.push({ ...rect(it), h: f.h, kind: 'prop' }); } }
	const free = o => { if (o.userData.shared) return; o.geometry?.dispose(); o.children.forEach(free); };
	function dispose() { cancel(); if (!room) return; free(room.group); for (const m of room.own) m.dispose(); room = null; }
	function rebuild() { const g = room.group; g.parent?.remove(g); free(g); for (const m of room.own) m.dispose(); const sol = room.solids; build(); sol.length = 0; sol.push(...room.solids); room.solids = sol; ctx.scene.add(room.group); game.inside.group = room.group; }

	// ------------------------------------------------ placement mode
	function hold(t, from = null) {
		cancel(); const o = from ? from.o : make(t); ghost = { t, o, r: from ? from.it.r : 0, from, ok: false, it: null };
		ghost.box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(FURN[t].w, FURN[t].h || .9, FURN[t].d)), new THREE.LineBasicMaterial({ color: 0x5dff9a })); ghost.box.position.y = FURN[t].wall ? 0 : (FURN[t].h || .1) / 2; o.add(ghost.box);
		room.group.add(o); ctx.bar([['f', '놓기'], ['r', '돌리기'], ['x', from ? '팔기 (반값)' : '취소']]);
	}
	function cancel() { // puts a moved piece back where it was
		if (!ghost) return; const g = ghost; ghost = null; room.group.remove(g.o); g.o.remove(g.box); ctx.bar(null);
		if (g.from) { put(g.from.o, g.from.it); room.objs.push(g.from); room.group.add(g.from.o); solids(); } else S.cash += FURN[g.t].price;
	}
	function updateGhost() {
		const p = ctx.player(), f = FURN[ghost.t], { w, d } = room, a = p.camYaw;
		if (pressed.has('r')) { ghost.r = (ghost.r + 1) % 4; ctx.tone(500, .04, 'square', .04); }
		const it = { t: ghost.t, r: ghost.r }, reach = .8 + Math.max(f.w, f.d) / 2;
		let x = p.pos.x - CX + Math.sin(a) * reach, z = p.pos.z + Math.cos(a) * reach;
		if (f.wall) { // hangs on whichever wall the player looks at
			const q = [[w / 2 - x, 3], [x + w / 2, 1], [d / 2 - z, 2], [z + d / 2, 0]], dir = Math.abs(Math.sin(a)) > Math.abs(Math.cos(a)) ? (Math.sin(a) > 0 ? 0 : 1) : Math.cos(a) > 0 ? 2 : 3; it.r = q[dir][1];
			if (dir < 2) { x = dir ? -w / 2 + .035 : w / 2 - .035; z = clamp(p.pos.z, -d / 2 + .75, d / 2 - .75); } else { z = dir === 2 ? d / 2 - .035 : -d / 2 + .035; x = clamp(p.pos.x - CX, -w / 2 + .75, w / 2 - .75); }
			it.x = Math.round(x * 100) / 100; it.z = Math.round(z * 100) / 100;
		} else { const [fw, fd] = foot(it); it.x = clamp(Math.round(x * 10) / 10, -w / 2 + fw / 2 + .02, w / 2 - fw / 2 - .02); it.z = clamp(Math.round(z * 10) / 10, -d / 2 + fd / 2 + .02, d / 2 - fd / 2 - .02); }
		const R = rect(it), hit = (b, m = 0) => R.x0 < b.x1 + m && R.x1 > b.x0 - m && R.z0 < b.z1 + m && R.z1 > b.z0 - m;
		const flat = q => !!FURN[q.t].wall === !!f.wall && !!FURN[q.t].h === !!f.h;
		ghost.ok = !room.objs.some(q => flat(q.it) && hit(rect(q.it), -.01)) && !(room.part && hit(room.part)) && !(f.h && (hit({ x0: p.pos.x, x1: p.pos.x, z0: p.pos.z, z1: p.pos.z }, .3) || hit({ x0: CX + room.door - .6, x1: CX + room.door + .6, z0: -d / 2, z1: -d / 2 + 1.1 })));
		ghost.it = it; put(ghost.o, it); ghost.box.material.color.set(ghost.ok ? 0x5dff9a : 0xff4a3a);
		if (pressed.has('x')) {
			const g = ghost; if (!g.from) { cancel(); toast('취소했어요 · 돈을 돌려받았습니다'); return ''; }
			ghost = null; room.group.remove(g.o); ctx.bar(null); const v = Math.round(f.price / 2); S.cash += v; room.D.items.splice(room.D.items.indexOf(g.from.it), 1); toast(`${f.name} 판매 · +${fmt(v)}`); save(); return '';
		}
		if (pressed.has('f')) {
			if (!ghost.ok) { toast('여기에는 놓을 수 없어요'); return ''; }
			const g = ghost; ghost = null; g.o.remove(g.box); ctx.bar(null);
			if (g.from) { Object.assign(g.from.it, it); room.objs.push(g.from); }
			else { room.D.items.push(it); room.objs.push({ it, o: g.o }); }
			solids(); ctx.thud(.3); toast(`${f.name} 배치 완료`); save(); return '';
		}
		return `${f.name}${ghost.ok ? '' : ' · 자리가 부족해요'} · 걸어 다니며 위치를 정하세요`;
	}
	// ------------------------------------------------ inside
	const USE = { sleep: '잠자기·저장', rest: '앉아서 쉬기', tv: 'TV 켜기·끄기', fridge: '간식 꺼내 먹기', cook: '요리해 먹기', pc: '주식 거래', fish: '물고기 구경', safe: '금고 열기', guns: '무기 고르기', trophy: '기록 보기', gym: '운동하기', piano: '연주하기', arcade: '게임하기', dog: '강아지 쉬게 하기' };
	const wait = (k, sec, msg) => { const t = (game.homeCd ||= {}); if (t[k] > game.time) { toast(msg); return false; } t[k] = game.time + sec; return true; };
	function use(k, o) {
		if (k === 'sleep') ctx.sleep();
		else if (k === 'rest') { if (wait('rest', 60, '방금 쉬었어요')) { S.energy = Math.min(100, (S.energy ?? 100) + 25); S.health = Math.min(100, S.health + 15); toast('🛋️ 푹 쉬었어요 · 피로 회복 +25'); } }
		else if (k === 'tv') { tvOn = !tvOn; ctx.tone(tvOn ? 700 : 300, .08, 'sine', .06); }
		else if (k === 'fridge') { if (wait('fridge', 90, '냉장고를 다시 채우는 중이에요')) { S.hunger = Math.min(100, (S.hunger ?? 100) + 45); toast('🥪 배고픔 +45'); } }
		else if (k === 'cook') { if (wait('cook', 120, '설거지부터 하고요')) { S.hunger = 100; S.health = Math.min(100, S.health + 30); toast('🍳 든든하게 먹었어요 · 배고픔 가득'); } }
		else if (k === 'pc') ctx.openApp('stock');
		else if (k === 'fish') { const n = Object.keys(S.fishDex || {}).filter(i => i !== 'boot').length; toast(n ? `🐠 지금까지 ${n}종을 낚았어요` : '🐠 낚시를 하면 잡은 물고기가 여기서 헤엄쳐요'); }
		else if (k === 'safe') ctx.openShop('safe'); else if (k === 'guns') ctx.openShop('gunrack'); else if (k === 'arcade') ctx.openShop('homearcade');
		else if (k === 'trophy') { const f = S.fight || {}; toast(`🏆 격투장 ${f.w || 0}승 ${f.l || 0}패 · 이긴 상대 ${f.best || 0}/6`); }
		else if (k === 'gym') { if ((S.energy ?? 100) < 10) toast('너무 피곤해서 못 하겠어요'); else if (wait('gym', 8, '숨 좀 고르고요')) { S.energy -= 7; ctx.skillUp('strength', .7); ctx.thud(.4); toast('🏋️ 하나 더! · 근력 상승'); } }
		else if (k === 'piano') { if (useT > game.time) return; useT = game.time + 5; const N = [262, 330, 392, 523, 494, 392, 440, 349, 330, 294, 330, 262]; N.forEach((f, i) => setTimeout(() => { ctx.tone(f, .7, 'triangle', .1); if (i % 4 === 0) ctx.tone(f / 2, 1.2, 'sine', .08); }, i * 330)); }
		else if (k === 'dog') { const r = ctx.pets.rec(); if (!r) toast('펫샵에서 강아지를 데려오면 여기서 쉬어요'); else if (wait('dog', 60, '방금 쉬었어요')) { r.mood = Math.min(100, r.mood + 30); toast(`🐶 ${r.name}이(가) 편하게 쉬었어요 · 기분 +30`); } }
	}
	function nearest() {
		const p = ctx.player(), a = p.camYaw; let best = null, bs = 1e9;
		for (const q of room.objs) { const R = rect(q.it), cx = clamp(p.pos.x, R.x0, R.x1), cz = clamp(p.pos.z, R.z0, R.z1), dd = Math.hypot(cx - p.pos.x, cz - p.pos.z); if (dd > 1.25) continue; const mx = CX + q.it.x - p.pos.x, mz = q.it.z - p.pos.z, ml = Math.hypot(mx, mz) || 1, dot = (mx * Math.sin(a) + mz * Math.cos(a)) / ml; if (dot < .1 && dd > .05) continue; const s = dd * 1.2 - dot * 1.2 + (FURN[q.it.t].h ? 0 : .8); if (s < bs) { bs = s; best = q; } }
		return best;
	}
	function interact(dt) {
		const p = ctx.player(), n = ctx.night();
		glassMat.color.setRGB(.95 * (1 - n) + .02, .97 * (1 - n) + .035, 1 * (1 - n) + .08); mat.screen().emissiveIntensity = tvOn ? .9 + Math.sin(game.time * 7) * .12 + Math.sin(game.time * 2.3) * .15 : 0;
		for (const q of room.objs) if (q.o.userData.fish) for (const m of q.o.userData.fish) { const t = game.time * .35 + m.userData.p; m.position.set(Math.sin(t) * .66, m.userData.y + Math.sin(t * 2.7) * .04, Math.sin(t * 1.7) * .13); m.rotation.y = (Math.cos(t) > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(game.time * 6 + m.userData.p) * .12; }
		if (ghost) return updateGhost();
		if (Math.hypot(p.pos.x - CX - room.door, p.pos.z + room.d / 2) < 1.2) { if (pressed.has('f')) { ctx.leave(); return ''; } const up = room.id === 'base' && world.buildings.find(b => b.type === 'myhome')?.roof; if (up && pressed.has('r')) { ctx.leave(up); return ''; } return `<kbd>F</kbd> 밖으로 나가기${up ? ' · <kbd>R</kbd> 지붕으로 올라가기' : ''}`; }
		const q = nearest();
		if (q) {
			const f = FURN[q.it.t]; if (pressed.has('f') && f.use) { use(f.use, q); return ''; }
			if (pressed.has('r')) { room.objs.splice(room.objs.indexOf(q), 1); room.group.remove(q.o); solids(); hold(q.it.t, q); return ''; }
			return `${f.use ? `<kbd>F</kbd> ${USE[f.use]} · ` : `${f.name} · `}<kbd>R</kbd> 옮기기`;
		}
		if (pressed.has('r')) { ctx.openShop('furniture'); return ''; }
		return '<kbd>R</kbd> 집 꾸미기';
	}
	function shop(kind, list) {
		if (kind === 'furniture') {
			ctx.title(`🛋️ ${room.name} 꾸미기`, `가구 ${room.D.items.length}/${room.cap}개. 사면 바로 손에 들려요. 걸어 다니며 자리를 정하고 놓으세요.`);
			for (const t in FURN) { const f = FURN[t]; ctx.item(list, '#c9a27a', f.name, f.d_ || '장식', f.price, room.D.items.length < room.cap, () => { ctx.closeShop(); hold(t); }); }
			ctx.head(list, '벽 색'); WALLS.forEach(([n, c, pr], i) => ctx.item(list, c, n + (room.D.wall === i ? ' · 지금' : ''), '', pr, room.D.wall !== i, () => { room.D.wall = i; rebuild(); ctx.reopen('furniture'); }));
			ctx.head(list, '바닥'); FLOORS.forEach(([n, , c, pr], i) => ctx.item(list, c, n + (room.D.floor === i ? ' · 지금' : ''), '', pr, room.D.floor !== i, () => { room.D.floor = i; rebuild(); ctx.reopen('furniture'); }));
			return true;
		}
		if (kind === 'safe') {
			ctx.title('🔒 금고', `금고 ${fmt(S.safe)} · 현금 ${fmt(S.cash)}. 금고 돈은 체포돼도 그대로예요. 내 집 금고는 모두 이어져 있어요.`);
			const mv = v => { v = Math.floor(v); S.cash -= v; S.safe += v; ctx.tone(v > 0 ? 500 : 800, .1, 'square', .05); ctx.reopen('safe'); };
			for (const [n, v] of [['$1,000 넣기', 1000], ['$10,000 넣기', 10000], ['$100,000 넣기', 100000], ['현금 전부 넣기', S.cash]]) ctx.item(list, '#3ad07a', n, '', null, v >= 1 && S.cash >= v, () => mv(v));
			for (const [n, v] of [['$1,000 꺼내기', 1000], ['$10,000 꺼내기', 10000], ['$100,000 꺼내기', 100000], ['전부 꺼내기', S.safe]]) ctx.item(list, '#e7ca79', n, '', null, v >= 1 && S.safe >= v, () => mv(-v));
			return true;
		}
		if (kind === 'gunrack') { ctx.title('🔫 무기 진열장', '고르면 바로 손에 들어요.'); MD.WEAPONS.forEach((w, i) => { if (S.weapons[i]) ctx.item(list, '#2a2c30', w.name, w.cap ? `탄약 ${S.ammo[i].mag} / ${S.ammo[i].res}` : i ? '근접무기' : '', null, ctx.player().weapon !== i, () => { ctx.selectWeapon(i); ctx.closeShop(); }); }); return true; }
		if (kind === 'homearcade') { ctx.title('🕹️ 우리 집 오락기', '집에서는 공짜예요. 상금은 그대로 받아요.'); for (const [k, n] of [['bowl', '🎳 볼링 (3프레임)'], ['golf', '⛳ 스크린 골프 (3홀)']]) ctx.item(list, '#ff7ac8', n, '', null, true, () => ctx.openMini(k)); return true; }
		return false;
	}
	return { enter, use, interact, shop, dispose, cancel, hold, get ghost() { return ghost; }, get room() { return room; } };
}
