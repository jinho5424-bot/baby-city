// Home interiors: one furnished room per house, built only while the player is inside, plus the furniture shop and placement mode.
import * as THREE from 'three';
import * as MD from './models.js';
import * as AS from './assets.js';
import { ZONE_X, world } from './world.js';
import { fishMesh } from './fishing.js';
import { mat, kit, box, slab, cyl, boxUV, need, have, tidy, curtain, openSurfaces } from './roomkit.js';
import { endless } from './purse.js';
import { createGunWall } from './gunwall.js';
import { PIECES, piece, pieceKit, ready, modelsOf } from './pieces.js';
import { shell, trim, lampsOf, fittings, fixtures, dressWindow, styleModels } from './interior.js';
const _std = {}, std = (k, o) => _std[k] ||= Object.assign(new THREE.MeshStandardMaterial(o()), { name: 'kit:' + k }); // one shared material per kind, as in roomkit.js (the picture frame used it without having it)
export { mat, kit, box, cyl, tileTex } from './roomkit.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const CX = ZONE_X + 1000; // rooms sit far out at sea, where nothing of the island is drawn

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
	rack: { name: '무기 진열장', price: 13000, w: 2.4, d: .42, h: 2.2, use: 'guns', d_: '유리 안에 가진 무기를 전부 전시', make: rack },
	armory: { name: '무기 벽', price: 0, w: 3.4, d: .44, h: 2.5, use: 'guns', d_: '공짜 · 가진 무기를 전부 걸고 골라 들기', make: armory },
	trophy: { name: '트로피 장식장', price: 3500, w: 1.1, d: .4, h: 1.9, use: 'trophy', d_: '격투장 우승 기록', make: trophies },
	bench: { name: '벤치프레스', price: 2200, w: 1.7, d: 1.5, h: .6, use: 'gym', d_: '근력 능력치 상승', make: () => { const k = kit().add('red', box(.32, .1, 1.2, .04), 0, .46, .1).add('metal', cyl(.014, .014, 1.7, 10), 0, 1.02, -.35, 0, 0, Math.PI / 2); for (const s of [-1, 1]) k.add('black', box(.06, 1.02, .06), s * .45, .51, -.42).add('black', cyl(.22, .22, .06, 24), s * .7, 1.02, -.35, 0, 0, Math.PI / 2).add('black', cyl(.17, .17, .05, 24), s * .77, 1.02, -.35, 0, 0, Math.PI / 2).add('black', box(.05, .42, .05), 0, .21, s * .45 + .1); return k.add('black', box(.95, .05, .06), 0, .06, -.42); } },
	piano: { name: '업라이트 피아노', price: 16000, w: 1.5, d: 1.1, h: 1.25, use: 'piano', d_: '연주하기', make: () => { const k = kit().add('black', box(1.5, 1.25, .34), 0, .63, -.36).add('black', box(1.5, .12, .34), 0, .68, -.06).add('white', box(1.36, .03, .15, .005), 0, .755, 0); for (let i = 0; i < 28; i++) if (![2, 6].includes(i % 7)) k.add('black', box(.022, .025, .09, .004), -.63 + i * .048, .775, -.03); return legs(k.add('dark', box(.7, .07, .32, .03), 0, .47, .36), 'black', 1.4, .7, .6).add('black', cyl(.02, .02, .45, 8), -.28, .22, .36).add('black', cyl(.02, .02, .45, 8), .28, .22, .36); } },
	pool: { name: '당구대', price: 8000, w: 2.5, d: 1.4, h: .85, make: () => { const k = legs(kit().add('dark', box(2.5, .16, 1.4), 0, .74, 0).add('felt', box(2.24, .02, 1.14, .004), 0, .825, 0), 'dark', 2.4, 1.3, .68, .07); for (const s of [-1, 1]) k.add('dark', box(2.5, .07, .12), 0, .85, s * .64).add('dark', box(.12, .07, 1.4), s * 1.19, .85, 0); const c = ['white', 'red', 'gold', 'blue', 'black', 'green']; for (let i = 0; i < 10; i++) k.add(c[i % 6], new THREE.SphereGeometry(.029, 10, 8), i ? .4 + (i % 4) * .055 : -.6, .864, i ? ((i * 7) % 5 - 2) * .05 : 0); return k; } },
	arcade: { name: '오락기', price: 6000, w: .8, d: .85, h: 1.8, use: 'arcade', d_: '볼링과 골프를 공짜로', make: () => kit().add('blue', box(.8, 1.8, .6), 0, .9, -.12).add('red', box(.74, .22, .04), 0, 1.66, .19).add('screen', box(.64, .5, .02, .005), 0, 1.3, .185, -.12).add('black', box(.76, .08, .36), 0, .95, .28, .15).add('gold', new THREE.SphereGeometry(.03, 10, 8), -.2, 1.08, .28).add('black', cyl(.008, .008, .1, 6), -.2, 1.02, .28).add('red', cyl(.025, .025, .03, 12), .08, 1, .27).add('green', cyl(.025, .025, .03, 12), .18, 1, .27) },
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
let guns = null; // gunwall.js: what hangs in both
function rack() {
	const g = kit().add('dark', box(2.4, 2.2, .06), 0, 1.1, -.17).add('dark', box(2.4, .5, .4), 0, .25, 0).add('dark', box(.06, 2.2, .3), -1.17, 1.1, -.05).add('dark', box(.06, 2.2, .3), 1.17, 1.1, -.05).add('dark', box(2.4, .06, .34), 0, 2.2, -.03).add('lamp', box(2.2, .02, .04, .005), 0, 2.16, .08).add('glass', new THREE.BoxGeometry(2.28, 1.62, .01), 0, 1.34, .16).build();
	guns?.hang('rack', g); return g;
}
// the gun wall that every home has: a slatted board, a counter with drawers under it, light from the top rail
function armory() {
	const k = kit().add('dark', box(3.4, 2.5, .03, .006), 0, 1.25, -.2).add('gloss:#a7a69c', slab(3.28, 1.72, .012), 0, 1.6, -.182); for (let y = .82; y < 2.42; y += .1) k.add('gloss:#5d5d57', slab(3.28, .007, .003), 0, y, -.1755);
	for (const s of [-1, 1]) k.add('dark', box(.05, 1.76, .16, .006), s * 1.675, 1.6, -.13).add('dark', box(.03, .68, .4, .005), s * 1.685, .36, 0); k.add('dark', box(3.4, .07, .26, .008), 0, 2.465, -.085).add('panel', slab(3.2, .008, .035), 0, 2.426, .01).add('black', slab(3.24, .012, .06), 0, 2.434, .01);
	k.add('wood', box(3.42, .035, .44, .008), 0, .715, 0).add('black', slab(3.3, .06, .34), 0, .03, -.02).add('dark', slab(3.34, .64, .36), 0, .38, -.02).add('rubber', slab(3.14, .004, .3), 0, .7345, .04);
	for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -1.245 + i * .83, y = .165 + j * .212; k.add('gloss:#2a2f33', box(.8, .196, .018, .004), x, y, .168).add('chrome', box(.2, .012, .012, .004), x, y + .035, .19); for (const s of [-1, 1]) k.add('chrome', cyl(.004, .004, .016, 6), x + s * .085, y + .035, .182, Math.PI / 2); if (j === 2) k.add('gold', cyl(.009, .009, .006, 12), x + .32, y + .04, .179, Math.PI / 2); }
	const g = k.build(); guns?.hang('armory', g); return g;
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
// walls with real window holes, so sunlight falls into the room
export function wallMesh(len, h, holes, m, th = .16) {
	const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, h); s.lineTo(-len / 2, h); s.closePath();
	for (const [x, y, w, hh] of holes) { const p = new THREE.Path(); p.moveTo(x - w / 2, y); p.lineTo(x - w / 2, y + hh); p.lineTo(x + w / 2, y + hh); p.lineTo(x + w / 2, y); p.closePath(); s.holes.push(p); }
	const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
	const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; // inner face at z = 0 when facing -z
}

// a large flat that is sold furnished: a bedroom behind the half wall, a kitchen at the back, the living room in front of the big windows
export function fitted(w, d) {
	const x = -w * .14, L = [['kingbed', -w / 2 + 1.35, d * .3, 1], ['lamp', -w / 2 + .5, d * .3 - 1.5, 0], ['painting', -w / 2 + .06, d * -.02, 1], ['rug', x - 2.1, d * .3, 1], ['tv', x + .5, d * .28, 1], ['rug', x + 3.2, d * .28, 1], ['coffee', x + 3, d * .28, 1], ['sofa', x + 5, d * .28, 3], ['chair', x + 3, d * .28 - 2.2, 0], ['plant', w / 2 - .5, d / 2 - .8, 0], ['plant', x + .5, d / 2 - .8, 0], ['piano', w / 2 - 1.5, d * .24, 3], ['kitchen', -w * .3, -d / 2 + .5, 0], ['fridge', -w * .3 - 2, -d / 2 + .55, 0], ['table', -w * .27, -d * .2, 0], ['shelf', w * .06, -d / 2 + .3, 0], ['painting', w * .14, -d / 2 + .06, 0], ['aquarium', w / 2 - .5, -d * .1, 3], ['pool', w * .04, -d * .15, 0], ['safe', -w / 2 + .6, -d * .12, 1], ['sofa', x + 2.9, d * .28 + 2.3, 2]];
	return L.map(([t, x, z, r]) => ({ t, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r }));
}

const PAGES = ['문어는 심장이 세 개예요', '꿀은 상하지 않아요', '바나나는 식물학에서 베리로 봐요', '한글은 1446년에 반포됐어요', '금성의 하루는 금성의 1년보다 길어요', '기린의 목뼈는 사람처럼 일곱 개예요', '한강은 서울을 동서로 가로질러요'];
export function createHome(ctx) {
	const { S, game, toast, fmt, save, pressed } = ctx;
	S.homes ||= {}; S.safe ||= 0; guns = createGunWall({ S, guns: () => ctx.guns(), fetch: AS.fetchGuns, phone: AS.phone });
	const armed = () => room.D.items.some(it => FURN[it.t].use === 'guns'), counted = () => room.D.items.filter(it => FURN[it.t].price).length; // the gun wall is free and takes no place in the count
	let room = null, ghost = null, glassMat = null, tvOn = true, useT = 0;
	const data = id => S.homes[id] ||= { wall: 0, floor: 0, items: [{ t: 'bed', x: -1.9, z: 1.6, r: 0 }, { t: 'lamp', x: -.9, z: 2.3, r: 0 }] };
	function enter(id, name, back) { ctx.doors?.drop(); const it = make(id, name, back, id === 'base' && world.buildings.find(b => b.type === 'myhome') || null); let q; do q = it.next(); while (!q.done); ctx.openZone(q.value); }
	// the room in steps, so that it can be put up while the player walks towards the door (doors.js). of: the building it stands in
	function* make(id, name, back, of = null, ahead = false) {
		if (back.fit && !S.homes[id]) S.homes[id] = { wall: 0, floor: 2, items: fitted(...back.fit) }; const [w, d, h, cap] = back.size || SIZES[id] || SIZES.base, D = data(id), high = !!back.view; back = Object.assign(new V3(back.x, 0, back.z), high && { exit: back.exit, view: back.view });
		D.items = D.items.filter(it => FURN[it.t]); // furniture that is no longer sold
		for (const it of D.items) if (!FURN[it.t].wall) { const [fw, fd] = foot(it); it.x = clamp(it.x, -w / 2 + fw / 2 + .02, w / 2 - fw / 2 - .02); it.z = clamp(it.z, -d / 2 + fd / 2 + .02, d / 2 - fd / 2 - .02); }
		if (!D.wall0 && !D.items.some(it => FURN[it.t].use === 'guns')) { const at = freeWall(D, w, d); if (at) { D.items.push(at); D.wall0 = 1; } }
		room = { id, name, w, d, h, cap, D, high, objs: [], back, stale: true };
		yield* put_(ahead); return { kind: 'home', of, ox: room.door, name, back, backYaw: 0, group: room.group, solids: room.solids, h, spawn: new V3(CX + room.door, 0, -d / 2 + 1.9), yaw: 0, cx: CX, light: { y: h - .95, i: .01, color: 0xffe2bd, dist: 30 }, env: 1, hemi: .9, sun: true, look: room.look };
	}
	// where a gun wall fits in a furnished room: beside the door, else on a side wall next to the window; first a place one can stand in front of
	function freeWall(D, w, d) {
		const f = FURN.armory, door = clamp(w * .28, 1, w / 2 - 1), W = f.w / 2 + .02, T = f.d / 2 + .02, busy = D.items.filter(it => FURN[it.t].h || FURN[it.t].wall).map(it => { const [a, b] = foot(it); return [it.x - a / 2, it.z - b / 2, it.x + a / 2, it.z + b / 2]; }); if (w >= 12) busy.push([-w * .14, d / 2 - d * .42, -w * .14 + .16, d / 2]);
		const spots = []; for (let x = door - 1 - W; x >= -w / 2 + W; x -= .1) spots.push([x, -d / 2 + T, 0]); for (let x = door + 1 + W; x <= w / 2 - W; x += .1) spots.push([x, -d / 2 + T, 0]);
		const z1 = d > 6 ? d * .22 - 1.05 : d / 2 - .4; for (let z = z1 - W; z >= -d / 2 + W; z -= .1) { spots.push([w / 2 - T, z, 3]); if (Math.abs(z) > W + .5) spots.push([-w / 2 + T, z, 1]); } if (d > 6) for (let z = d / 2 - .4 - W; z >= d * .22 + 1.05 + W; z -= .1) spots.push([w / 2 - T, z, 3], [-w / 2 + T, z, 1]);
		for (const room_ of [.75, .3, 0]) for (const [x, z, r] of spots) { const a = r ? T : W, b = r ? W : T, q = [x - a, z - b, x + a, z + b]; if (r === 0) q[3] += room_; else if (r === 3) q[0] -= room_; else q[2] += room_; if (!busy.some(o => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1])) return { t: 'armory', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r }; }
		return null;
	}
	const foot = it => { const f = FURN[it.t]; return it.r % 2 ? [f.d, f.w] : [f.w, f.d]; };
	const put = (o, it) => { o.position.set(CX + it.x, FURN[it.t].wall || 0, it.z); o.rotation.y = it.r * Math.PI / 2; };
	const pieceOf = t => piece(t, FURN[t].make, S);
	// a piece whose models are still on the way shows its plain version and is replaced when they arrive
	function real(q, t) { // q: { o } as in room.objs or the ghost
		if (ready(t)) return; const mine = room; need(modelsOf([t])).then(() => {
			if (room !== mine || !ready(t) || !(room.objs.includes(q) || ghost === q || ghost?.from === q)) return;
			const old = q.o, o = q.o = pieceOf(t); o.position.copy(old.position); o.rotation.copy(old.rotation); for (const c of [...old.children]) if (c.isLineSegments) o.add(c); if (ghost?.from === q) ghost.o = o; if (old.parent) { old.parent.add(o); old.parent.remove(old); } free(old); solids();
		});
	}
	function build() { for (const _ of put_(false)); }
	function* put_(ahead) {
		const { w, d, h, D } = room, g = room.group = new THREE.Group();
		openSurfaces(); if (ahead) { const L = [...modelsOf(D.items.map(i => i.t))]; if (L.length) { need(L); for (const t = performance.now(); !have(L) && performance.now() - t < 2500;) yield 'wait'; } }
		const F = FLOORS[D.floor], wallC = WALLS[D.wall][1], R = room.R = { ceil: 'plain', curtain: ['#c8b79c', '#8d9a8a', '#d8cdb8', '#c9b48e', '#d9c3b4', '#a9adb2'][D.wall], hang: w >= 9, chandelier: w >= 14 };
		const nS = Math.max(1, Math.round(w / 3.4)), ws = [], wh = Math.min(1.9, h - 1.1); for (let i = 0; i < nS; i++) ws.push(room.high ? [(i + .5) / nS * w - w / 2, .14, w / nS - .5, h - .75] : [(i + .5) / nS * w - w / 2, .75, Math.min(1.9, w / nS - .8), wh]);
		const side = d > 6 ? [[d * .22, .85, 1.5, wh - .15]] : [], left = side, right = side.map(([x, ...r]) => [-x, ...r]);
		// the walls themselves: they keep the sun out except through the windows. What one sees is the shell just inside
		const add = (len, holes, x, z, ry) => { const m = wallMesh(len, h, holes, mat.white()); m.position.set(CX + x * 1.0005, 0, z * 1.0005); m.rotation.y = ry; g.add(m); return m; };
		add(w, ws, 0, d / 2, 0); { const dx = clamp(w * .28, 1, w / 2 - 1), q = room.id === 'base' ? .85 : 0; if (!q) add(w, [], 0, -d / 2, Math.PI); else { add(w / 2 + dx - q, [], (dx - q - w / 2) / 2, -d / 2, Math.PI); add(w / 2 - dx - q, [], (dx + q + w / 2) / 2, -d / 2, Math.PI); const m = wallMesh(q * 2, h - 2.34, [], mat.white()); m.position.set(CX + dx, 2.34, -d / 2 * 1.0005); m.rotation.y = Math.PI; g.add(m); } } add(d, right, w / 2, 0, Math.PI / 2); add(d, left, -w / 2, 0, -Math.PI / 2);
		const roof = new THREE.Mesh(new THREE.BoxGeometry(w + .4, .12, d + .4), mat.ceil()); roof.position.set(CX, h + .07, 0); roof.castShadow = true; g.add(roof);
		glassMat ||= new THREE.MeshBasicMaterial({ color: 0xffffff }); const k = kit(), panes = [], views = [];
		const win = (to, x, y, z, ww, hh, ry) => { const c = Math.cos(ry), s = Math.sin(ry); to.push(MD.xf(new THREE.PlaneGeometry(ww, hh), [x, y + hh / 2, z], [0, ry + Math.PI, 0])); const M = (a, b, W, H, D = .07) => k.add('white', box(W, H, D, .008), x + c * a, y + hh / 2 + b, z - s * a, 0, ry); M(0, hh / 2 - .03, ww, .06); M(0, -hh / 2 + .03, ww, .06); M(-ww / 2 + .03, 0, .06, hh); M(ww / 2 - .03, 0, .06, hh); M(0, 0, .05, hh); k.add('marble', box(ww + .14, .03, .25, .006), x - s * .105, y - .012, z - c * .105, 0, ry).add('chrome', box(.02, .12, .03, .006), x + c * .05 - s * .05, y + hh / 2, z - s * .05 - c * .05, 0, ry); };
		ws.forEach(([x, y, ww, hh], i) => { win(views, x, y, d / 2 + .11, ww, hh, 0); dressWindow(k, R, x, y + hh / 2, ww, hh, d / 2, i, Math.PI); });
		for (const [z, y, ww, hh] of side) for (const s of [-1, 1]) { // net curtains at the side
			win(panes, s * (w / 2 + .11), y, z, ww, hh, s * Math.PI / 2); k.put(kit().add('sheer', curtain(ww + .2, y - .3, y + hh + .12, z)).add('black', cyl(.01, .01, ww + .4, 8), 0, y + hh + .14, 0, 0, 0, Math.PI / 2), s * (w / 2 - .17), 0, z, -s * Math.PI / 2);
		}
		yield; // front door. The one of 우리 집 opens onto the street (doors.js): as wide as it is outside, and a group of its own
		const door = room.door = clamp(w * .28, 1, w / 2 - 1), dz = -d / 2, wide = room.id === 'base', DW = wide ? 1.56 : .96, DH = wide ? 2.26 : 2.1, X = DW / 2 + .055, kd = wide ? kit() : k, up = DH - 2.1, half = DW / 2;
		kd.add('dark', box(DW, DH, .06, .008), door, DH / 2, dz + .02); k.add('white', box(.09, DH + .09, .1, .008), door - X, (DH + .09) / 2, dz + .03).add('white', box(.09, DH + .09, .1, .008), door + X, (DH + .09) / 2, dz + .03).add('white', box(DW + .2, .09, .1, .008), door, DH + .1, dz + .03);
		for (const o of wide ? [-DW / 4, DW / 4] : [0]) { const W = wide ? DW / 2 - .16 : .66; for (const [y, H] of [[.62, .8], [1.6 + up / 2, .72 + up]]) for (const [a, b, w_, V] of [[0, H / 2, W, .02], [0, -H / 2, W, .02], [-W / 2, 0, .02, H], [W / 2, 0, .02, H]]) kd.add('wood', box(w_, V, .014, .005), door + o + a, y + b, dz + .055); }
		kd.add('black', box(.07, .3, .035, .01), door - half + .09, 1.1, dz + .065).add('screen', slab(.045, .1, .002), door - half + .09, 1.17, dz + .084).add('chrome', box(.14, .022, .02, .006), door - half + .15, 1.0, dz + .1).add('chrome', cyl(.012, .012, .05, 10), door - half + .09, 1.0, dz + .085, Math.PI / 2).add('chrome', cyl(.012, .012, .012, 12), door, 1.5, dz + .056, Math.PI / 2);
		k.add('rubber', box(.8, .012, .5, .005), door, .007, dz + .4).add('dye:#7a6a58', slab(.72, .004, .42), door, .015, dz + .4);
		room.shut = null; if (wide) { kd.add('black', slab(1.66, 2.32, .02), door, 1.16, dz - .02); const q = room.shut = kd.build(); q.position.x = CX; g.add(q); }
		const face = (l, m) => { if (!l.length) return; const o = new THREE.Mesh(MD.merge(l), m); o.position.x = CX; g.add(o); }; face(panes, glassMat); face(views, ctx.cityView.back);
		room.shell = [[CX - w / 2 - .5, -d / 2 - .5, CX + w / 2 + .5, -d / 2], [CX - w / 2 - .5, d / 2, CX + w / 2 + .5, d / 2 + .5], [CX - w / 2 - .5, -d / 2, CX - w / 2, d / 2], [CX + w / 2, -d / 2, CX + w / 2 + .5, d / 2]].map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, h: 9, kind: 'building' }));
		const extra = []; if (w >= 12) { // half wall that splits large homes into two areas
			const L = d * .42, x = -w * .14, G = boxUV(new THREE.BoxGeometry(.16, h, L, 1, Math.ceil(h / .35), Math.ceil(L / .5)), 1.2); extra.push(MD.xf(G, [x + .08, h / 2, d / 2 - L / 2], [0, 0, 0])); k.add('white', box(.184, .1, L + .012, .004), x + .08, .05, d / 2 - L / 2); room.shell.push({ x0: CX + x - .01, z0: d / 2 - L, x1: CX + x + .17, z1: d / 2, h: 9, kind: 'building' }); room.part = room.shell.at(-1);
		} else room.part = null;
		const lamps = lampsOf(R, w, d, h), glow = [...ws.map(([x, y, ww, hh]) => [x, y + hh * .7, d / 2 - .15, ww * .5]), ...side.flatMap(([z, y, ww, hh]) => [-1, 1].map(s => [s * (w / 2 - .15), y + hh * .7, z, ww * .4]))];
		yield;
		room.solids = []; room.objs = [];
		for (const it of D.items) { const o = pieceOf(it.t); put(o, it); g.add(o); const q = { it, o }; room.objs.push(q); real(q, it.t); yield; }
		yield* guns.steps();
		const flat = ahead ? (fill(), room.solids.map(s => ({ ...s, x0: s.x0 - CX, x1: s.x1 - CX }))) : [];
		const sh = shell(g, { slowly: ahead, cx: CX, w, d, h, R, wall: wallC, floor: F[1], floorColor: F[1] === 'wood' ? D.floor ? 0x8a6a56 : 0xffffff : F[1] === 'rug' ? 0xb4b2ae : F[2], solids: flat, lamps, extra, bounce: S.quality === 'ultra', holes: [ws, wide ? [[-door, 0, 1.66, 2.32]] : [], left, right], glow }); if (ahead) yield* sh.steps();
		room.own = sh.own; room.relight = sh.relight; trim(k, R, w, d, h, wide ? { door: .83, at: door } : {});
		room.look = { w, d, h, door: [.83, 2.32], floor: F[2], wall: wallC, lamps, lampSize: [.45, .45], glow: 7, warm: 0xffe6c4, windows: [...ws.map(([x, y, ww, hh]) => [x, y + hh / 2, d / 2 - .05, ww, hh]), ...side.flatMap(([z, y, ww, hh]) => [-1, 1].map(s => [s * (w / 2 - .05), y + hh / 2, z, ww, hh, 1]))] };
		const top = () => { if (room.top) { g.remove(room.top); free(room.top); } const f = kit(); fittings(f, R, w, d, h, lamps); fixtures(f, R, w, d, h, { home: wide ? door - .3 : door }); room.top = f.build(); room.top.position.x = CX; room.top.children.forEach(o => { o.castShadow = false; }); g.add(room.top); };
		room.top = null; top(); const lack = styleModels(R), mine = g; if (!have(lack)) need(lack).then(() => { if (room?.group === mine) top(); });
		const fx = k.build(); fx.position.x = CX; g.add(fx);
		yield; if (!ahead) solids(); else fill();
	}
	const rect = it => { const [fw, fd] = foot(it); return { x0: CX + it.x - fw / 2, z0: it.z - fd / 2, x1: CX + it.x + fw / 2, z1: it.z + fd / 2 }; };
	const _at = new THREE.Matrix4(), shapes = new Map(); // what one bumps into: the drawn outline of the piece
	function solids() { fill(); room.relight(room.solids.map(s => ({ ...s, x0: s.x0 - CX, x1: s.x1 - CX }))); }
	function fill() {
		room.solids.length = 0; room.solids.push(...room.shell);
		for (const { it } of room.objs) { const f = FURN[it.t]; if (!f.h) continue; const s = { ...rect(it), h: f.h, kind: 'prop' }; if (PIECES[it.t] && ready(it.t)) { if (!shapes.has(it.t)) shapes.set(it.t, pieceKit(it.t, S)); s.geos = () => shapes.get(it.t).shapes(_at.makeRotationY(it.r * Math.PI / 2).setPosition(CX + it.x, 0, it.z).clone()); } room.solids.push(s); }
	}
	const free = o => { if (o.userData.shared) return; if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); o.children.forEach(free); };
	function dispose() { cancel(); if (!room) return; guns.rest(); free(room.group); for (const m of room.own) m.dispose(); room = null; shapes.clear(); mat.tv().emissiveIntensity = 1.1; mat.screen().emissiveIntensity = .9; tidy(); }
	function rebuild() { const g = room.group; g.parent?.remove(g); free(g); for (const m of room.own) m.dispose(); const sol = room.solids; build(); sol.length = 0; sol.push(...room.solids); room.solids = sol; ctx.scene.add(room.group); game.inside.group = world.zone.group = room.group; game.inside.look = room.look; ctx.outdoors(); }

	// ------------------------------------------------ placement mode
	function hold(t, from = null) {
		cancel(); const o = from ? from.o : pieceOf(t); ghost = { t, o, r: from ? from.it.r : 0, from, ok: false, it: null }; real(from || ghost, t);
		ghost.box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(FURN[t].w, FURN[t].h || .9, FURN[t].d)), new THREE.LineBasicMaterial({ color: 0x5dff9a })); ghost.box.position.y = FURN[t].wall ? 0 : (FURN[t].h || .1) / 2; o.add(ghost.box);
		room.group.add(o); ctx.bar([['f', '놓기'], ['r', '돌리기'], ['x', from ? FURN[t].price ? '팔기 (반값)' : '치우기' : '취소']]);
	}
	function cancel() { // puts a moved piece back where it was
		if (!ghost) return; const g = ghost; ghost = null; room.group.remove(g.o); g.o.remove(g.box); ctx.bar(null);
		if (g.from) { put(g.from.o, g.from.it); room.objs.push(g.from); room.group.add(g.from.o); solids(); } else if (!endless(S)) S.cash += FURN[g.t].price;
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
		ghost.ok = !room.objs.some(q => flat(q.it) && hit(rect(q.it), -.01)) && !(room.part && hit(room.part)) && !(f.h && (hit({ x0: p.pos.x, x1: p.pos.x, z0: p.pos.z, z1: p.pos.z }, .3) || hit({ x0: CX + room.door - .85, x1: CX + room.door + .85, z0: -d / 2, z1: -d / 2 + 1.1 })));
		ghost.it = it; put(ghost.o, it); ghost.box.material.color.set(ghost.ok ? 0x5dff9a : 0xff4a3a);
		if (pressed.has('x')) {
			const g = ghost; if (!g.from) { cancel(); toast('취소했어요 · 돈을 돌려받았습니다'); return ''; }
			ghost = null; room.group.remove(g.o); ctx.bar(null); const v = Math.round(f.price / 2); S.cash += v; room.D.items.splice(room.D.items.indexOf(g.from.it), 1); toast(v ? `${f.name} 판매 · +${fmt(v)}` : `${f.name}을 치웠어요 · 집 꾸미기에서 언제든 공짜로 다시 놓을 수 있어요`); save(); return '';
		}
		if (pressed.has('f')) {
			if (!ghost.ok) { toast('여기에는 놓을 수 없어요'); return ''; }
			const g = ghost; ghost = null; g.o.remove(g.box); ctx.bar(null);
			if (g.from) { Object.assign(g.from.it, it); room.objs.push(g.from); }
			else { room.D.items.push(it); const q = { it, o: g.o }; room.objs.push(q); real(q, it.t); }
			solids(); ctx.thud(.3); toast(`${f.name} 배치 완료`); save(); return '';
		}
		return `${f.name}${ghost.ok ? '' : ' · 자리가 부족해요'} · 걸어 다니며 위치를 정하세요`;
	}
	// ------------------------------------------------ inside
	const USE = { sleep: '잠자기·저장', rest: '앉아서 쉬기', tv: 'TV 켜기·끄기', fridge: '간식 꺼내 먹기', cook: '요리해 먹기', pc: '주식 거래', fish: '물고기 구경', safe: '금고 열기', guns: '무기 고르기', trophy: '기록 보기', gym: '운동하기', piano: '연주하기', arcade: '게임하기' };
	const wait = (k, sec, msg) => { const t = (game.homeCd ||= {}); if (t[k] > game.time) { toast(msg); return false; } t[k] = game.time + sec; return true; };
	function use(k, o) {
		if (k === 'sleep') ctx.sleep();
		else if (k === 'rest') { if (wait('rest', 60, '방금 쉬었어요')) { S.energy = Math.min(100, (S.energy ?? 100) + 25); S.health = Math.min(100, S.health + 15); toast('🛋️ 푹 쉬었어요 · 피로 회복 +25'); } }
		else if (k === 'nap') { if (wait('nap', 90, '방금 누웠다 일어났어요')) { S.energy = Math.min(100, (S.energy ?? 100) + 35); S.health = Math.min(100, S.health + 20); toast('🛏️ 잠깐 누웠어요 · 피로 회복 +35'); } }
		else if (k === 'read') { if (wait('read', 6, '한 장만 더 읽고요')) { ctx.tone(1400, .04, 'triangle', .03); toast('📖 ' + PAGES[Math.random() * PAGES.length | 0]); } }
		else if (k === 'play') ctx.openShop('arcade'); else if (k === 'barber' || k === 'clothes' || k === 'medical' || k === 'food') ctx.openShop(k);
		else if (k === 'vend') { if (S.cash < 2) toast('잔돈이 모자라요'); else if (wait('vend', 3, '음료가 나오는 중이에요')) { S.cash -= 2; S.energy = Math.min(100, (S.energy ?? 100) + 12); ctx.thud(.3); toast('🥤 덜컹! 시원한 음료가 나왔어요 · 피로 회복 +12'); } }
		else if (k === 'water') { if (wait('water', 20, '이미 배가 출렁거려요')) { S.energy = Math.min(100, (S.energy ?? 100) + 5); ctx.tone(500, .12, 'sine', .04); toast('💧 물 한 컵 · 피로 회복 +5'); } }
		else if (k === 'flush') { if (wait('flush', 5, '물이 차는 중이에요')) { ctx.tone(180, .9, 'sawtooth', .02); toast('🚽 콰르르'); } }
		else if (k === 'billiards') { if (wait('billiards', 3, '공을 다시 놓는 중이에요')) { ctx.tone(1500, .04, 'square', .05); const n = Math.random() * 4 | 0; toast(['🎱 아깝다! 살짝 빗나갔어요', '🎱 한 개 넣었어요', '🎱 연달아 두 개!', '🎱 쓰리쿠션 성공!'][n]); } }
		else if (k === 'copy') { if (wait('copy', 4, '종이가 나오는 중이에요')) { ctx.tone(240, .5, 'sawtooth', .02); toast(Math.random() < .2 ? '🖨️ 종이가 걸렸어요' : '🖨️ 복사 한 장'); } }
		else if (k === 'draw') { if (wait('draw', 4, '펜이 말랐어요')) toast(['🖍️ 졸라맨을 그렸어요', '🖍️ "응애 다녀감"', '🖍️ 회의 끝! 이라고 적었어요'][Math.random() * 3 | 0]); }
		else if (k === 'lab') { if (wait('lab', 5, '비커를 씻는 중이에요')) { ctx.tone(700, .2, 'sine', .04); toast(Math.random() < .25 ? '🧪 펑! 연기가 났어요' : '🧪 색이 예쁘게 변했어요'); } }
		else if (k === 'mail') { if (wait('mail', 60, '새 우편물이 없어요')) toast(['📬 전단지만 가득해요', '📬 관리비 고지서가 있어요', '📬 비어 있어요'][Math.random() * 3 | 0]); }
		else if (k === 'lost') { if (wait('lost', 600, '오늘은 더 찾아갈 물건이 없어요')) { const n = 5 + (Math.random() * 40 | 0); S.cash += n; toast(`👛 잃어버린 지갑을 찾았어요 · ${ctx.fmt(n)}`); } }
		else if (k === 'tv') { tvOn = !tvOn; ctx.tone(tvOn ? 700 : 300, .08, 'sine', .06); }
		else if (k === 'fridge') { if (wait('fridge', 90, '냉장고를 다시 채우는 중이에요')) { S.hunger = Math.min(100, (S.hunger ?? 100) + 45); toast('🥪 배고픔 +45'); } }
		else if (k === 'cook') { if (wait('cook', 120, '설거지부터 하고요')) { S.hunger = 100; S.health = Math.min(100, S.health + 30); toast('🍳 든든하게 먹었어요 · 배고픔 가득'); } }
		else if (k === 'pc') ctx.openApp('stock');
		else if (k === 'fish') { const n = Object.keys(S.fishDex || {}).filter(i => i !== 'boot').length; toast(n ? `🐠 지금까지 ${n}종을 낚았어요` : '🐠 낚시를 하면 잡은 물고기가 여기서 헤엄쳐요'); }
		else if (k === 'safe') ctx.openShop('safe'); else if (k === 'guns') ctx.openShop('gunrack'); else if (k === 'arcade') ctx.openShop('homearcade');
		else if (k === 'trophy') { const f = S.fight || {}; toast(`🏆 격투장 ${f.w || 0}승 ${f.l || 0}패 · 이긴 상대 ${f.best || 0}/6`); }
		else if (k === 'gym') { if ((S.energy ?? 100) < 10) toast('너무 피곤해서 못 하겠어요'); else if (wait('gym', 8, '숨 좀 고르고요')) { S.energy -= 7; ctx.skillUp('strength', .7); ctx.thud(.4); toast('🏋️ 하나 더! · 근력 상승'); } }
		else if (k === 'piano') { if (useT > game.time) return; useT = game.time + 5; const N = [262, 330, 392, 523, 494, 392, 440, 349, 330, 294, 330, 262]; N.forEach((f, i) => setTimeout(() => { ctx.tone(f, .7, 'triangle', .1); if (i % 4 === 0) ctx.tone(f / 2, 1.2, 'sine', .08); }, i * 330)); }
	}
	function nearest() {
		const p = ctx.player(), a = p.camYaw; let best = null, bs = 1e9;
		for (const q of room.objs) { const R = rect(q.it), cx = clamp(p.pos.x, R.x0, R.x1), cz = clamp(p.pos.z, R.z0, R.z1), dd = Math.hypot(cx - p.pos.x, cz - p.pos.z); if (dd > 1.25) continue; const mx = CX + q.it.x - p.pos.x, mz = q.it.z - p.pos.z, ml = Math.hypot(mx, mz) || 1, dot = (mx * Math.sin(a) + mz * Math.cos(a)) / ml; if (dot < .1 && dd > .05) continue; const s = dd * 1.2 - dot * 1.2 + (FURN[q.it.t].h ? 0 : .8); if (s < bs) { bs = s; best = q; } }
		return best;
	}
	function look() { // the street, seen from the windows
		const n = ctx.night(), me = ctx.player().model, was = me.visible; room.stale = false; room.seenAt = n; glassMat.color.setRGB(.95 * (1 - n) + .02, .97 * (1 - n) + .035, 1 * (1 - n) + .08);
		me.visible = false; const q = room.back.view; if (q) ctx.cityView.shoot(q.x, q.y, q.z, q.yaw); else ctx.cityView.shoot(room.back.x, { h3: 9, h5: 42, h6: 7 }[room.id] || 4.5, room.back.z + 1.5, 0); me.visible = was;
	}
	// 우리 집, as doors.js wants it: the same handles that buildings.js has
	const street = { make: (b, n, at, ahead) => make('base', '우리 집', new V3(b.door.x, 0, b.door.z + .6), b, ahead), look, dispose, pose() { }, enter: b => enter('base', '우리 집', new V3(b.door.x, 0, b.door.z + .6)), get room() { return room; }, busy: () => !!ghost };
	function interact(dt) {
		const p = ctx.player(), n = ctx.night();
		if (!S.homeTip) { S.homeTip = 1; toast('🏠 내 집! R로 가구를 사서 꾸미고, 가구 앞에서 F로 사용해요'); }
		mat.tv().emissiveIntensity = tvOn ? 1.1 + Math.sin(game.time * 7) * .07 + Math.sin(game.time * 2.3) * .09 : 0;
		if (room.stale || Math.abs(n - room.seenAt) > .12) { ctx.outdoors(); look(); } // the street from upstairs
		for (const q of room.objs) if (q.o.userData.fish) for (const m of q.o.userData.fish) { const t = game.time * .35 + m.userData.p; m.position.set(Math.sin(t) * .66, m.userData.y + Math.sin(t * 2.7) * .04, Math.sin(t * 1.7) * .13); m.rotation.y = (Math.cos(t) > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.sin(game.time * 6 + m.userData.p) * .12; }
		guns.tick(); if (ghost) return updateGhost();
		if (Math.hypot(p.pos.x - CX - room.door, p.pos.z + room.d / 2) < 1.2) { if (pressed.has('f')) { if (!ctx.doors.askOut()) ctx.leave(); return ''; } const up = room.id === 'base' && world.buildings.find(b => b.type === 'myhome')?.roof; if (up && pressed.has('r')) { ctx.leave(up); return ''; } return `<kbd>F</kbd> 밖으로 나가기${up ? ' · <kbd>R</kbd> 지붕으로 올라가기' : ''}`; }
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
			ctx.title(`🛋️ ${room.name} 꾸미기`, `가구 ${counted()}/${room.cap}개. 사면 바로 손에 들려요. 걸어 다니며 자리를 정하고 놓으세요.`);
			if (!armed()) ctx.item(list, '#9fd7c9', '내 무기 고르기', '집에 둔 무기를 꺼내고 바꿔요', '', true, () => ctx.openShop('gunrack'));
			for (const t in FURN) { const f = FURN[t]; if (t === 'armory' && room.D.items.some(it => it.t === t)) continue; ctx.item(list, '#c9a27a', f.name, f.d_ || '장식', f.price, !f.price || counted() < room.cap, () => { ctx.closeShop(); hold(t); }); }
			ctx.head(list, '벽 색'); WALLS.forEach(([n, c, pr], i) => ctx.item(list, c, n + (room.D.wall === i ? ' · 지금' : ''), '', pr, room.D.wall !== i, () => { room.D.wall = i; rebuild(); ctx.reopen('furniture'); }));
			ctx.head(list, '바닥'); FLOORS.forEach(([n, , c, pr], i) => ctx.item(list, c, n + (room.D.floor === i ? ' · 지금' : ''), '', pr, room.D.floor !== i, () => { room.D.floor = i; rebuild(); ctx.reopen('furniture'); }));
			return true;
		}
		if (kind === 'safe') {
			ctx.title('🔒 금고', `금고 ${fmt(S.safe)} · 현금 ${fmt(S.cash)}. 금고 돈은 체포돼도 그대로예요. 내 집 금고는 모두 이어져 있어요.`);
			const mv = v => { v = Math.trunc(v); S.cash -= v; S.safe += v; save(); ctx.tone(v > 0 ? 500 : 800, .1, 'square', .05); toast(v > 0 ? `금고에 ${fmt(v)} 넣었어요` : `금고에서 ${fmt(-v)} 꺼냈어요`); ctx.reopen('safe'); };
			ctx.amountBox(list, {
				label: '금액', acts: [['넣기', () => S.cash, n => mv(n)], ['꺼내기', () => S.safe, n => mv(-n)]],
				hint: n => {
					if (!n) return { text: '넣거나 꺼낼 금액을 숫자로 써 주세요' };
					const put = n <= S.cash, get = n <= S.safe;
					return put || get ? { text: `${ctx.inMoney(n)} ${put && get ? '넣기 · 꺼내기' : put ? '넣기' : '꺼내기'}` } : { bad: true, text: `현금 ${fmt(S.cash)}, 금고 ${fmt(S.safe)}보다 많아요` };
				},
			});
			ctx.item(list, '#3ad07a', '현금 전부 넣기', '', null, !endless(S) && S.cash >= 1, () => mv(S.cash));
			ctx.item(list, '#e7ca79', '전부 꺼내기', '', null, S.safe >= 1, () => mv(-S.safe));
			return true;
		}
		if (kind === 'gunrack') { guns.fresh(); ctx.arms(list); return true; } // arms.js: what is carried and what is not
		if (kind === 'homearcade') { ctx.title('🕹️ 우리 집 오락기', '집에서는 공짜예요. 상금은 그대로 받아요.'); for (const [k, n] of [['bowl', '🎳 볼링 (3프레임)'], ['golf', '⛳ 스크린 골프 (3홀)']]) ctx.item(list, '#ff7ac8', n, '', null, true, () => ctx.openMini(k)); return true; }
		return false;
	}
	const prefetch = id => { openSurfaces(); need(modelsOf(data(id).items.map(i => i.t))); };
	return { enter, street, prefetch, use, interact, shop, dispose, cancel, hold, get ghost() { return ghost; }, get room() { return room; } };
}
