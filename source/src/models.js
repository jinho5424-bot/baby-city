// Procedural detailed models: cars, motorbike, humans, guns, street props, trees
import { devPaint, dress, DEV_KIT } from './devcar.js';
import { BOOM_MODELS } from './boommodels.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';
import { makeLight } from './light.js';
import { makeDirt } from './dirtbike.js';

const { Vector3, Euler, Matrix4, Quaternion } = THREE;

// ---------------------------------------------------------------- helpers
export function clean(g) {
	g = g.index ? g.toNonIndexed() : g;
	for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
	if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
	if (!g.attributes.normal) g.computeVertexNormals();
	g.morphAttributes = {};
	return g;
}
export function merge(list) { return mergeGeometries(list.map(clean), false); }

const _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _p = new Vector3();
export function xf(g, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
	g = g.clone();
	_q.setFromEuler(new Euler(...rot));
	_m.compose(_p.set(...pos), _q, _s.set(...(typeof scl === 'number' ? [scl, scl, scl] : scl)));
	g.applyMatrix4(_m);
	return g;
}

let share = null; // the shapes of the gun being built, from the last time one like it was built (nothing about them ever changes)
const shares = new Map();
class Parts {
	constructor() { this.m = {}; }
	add(key, geo, pos, rot, scl) { (this.m[key] ||= []).push(xf(geo, pos, rot, scl)); return this; }
	build() { const out = {}; for (const k in this.m) { const s = share, i = s ? s.n++ : 0; out[k] = s?.[i] || merge(this.m[k]); if (s) s[i] = out[k]; } return out; }
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rbox = (w, h, d, r = .03, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
const cyl = (rt, rb, h, s = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const sph = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);

export const shapes = { Parts, box, rbox, cyl };

// ---------------------------------------------------------------- shared materials
const M = {};
// the name on the money gun: our own lettering, round and bouncing, every letter in its own colour like a nursery mobile
function babyTag() {
	const k = document.createElement('canvas'); k.width = 512; k.height = 192; const g = k.getContext('2d'); g.fillStyle = '#fff3d8'; g.fillRect(0, 0, 512, 192);
	g.fillStyle = 'rgba(127,216,192,.45)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 83) % 512, (i * 47 + 12) % 192, 5 + i % 3 * 2, 0, 7); g.fill(); }
	g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const L = [...'응애(BaBy)'], W = [98, 98, 38, 68, 58, 68, 58, 38], C = ['#2b3a67', '#e8742f', '#7a5cc7', '#1f8f78', '#2b3a67', '#e8742f', '#7a5cc7', '#7a5cc7']; let x = 256 - W.reduce((a, b) => a + b) / 2;
	L.forEach((c, i) => { g.save(); g.translate(x + W[i] / 2, 98 + (i % 2 ? 8 : -6)); g.rotate((i % 2 ? 1 : -1) * .07); g.font = `800 ${i < 2 ? 104 : 96}px system-ui`; g.lineWidth = 16; g.strokeStyle = '#ffffff'; g.strokeText(c, 0, 0); g.lineWidth = 5; g.strokeStyle = C[i]; g.strokeText(c, 0, 0); g.fillStyle = C[i]; g.fillText(c, 0, 0); g.restore(); x += W[i]; });
	const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function cashEdge() { const k = document.createElement('canvas'); k.width = 64; k.height = 64; const g = k.getContext('2d'); g.fillStyle = '#cfe0c0'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(63,107,69,.5)'; for (let y = 1; y < 64; y += 3) g.fillRect(0, y, 64, 1.2); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function mats() {
	if (M.ready) return M;
	const scr = T.scratches();
	const fab = T.fabric();
	M.chrome = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: 1, roughness: .12 });
	M.alu = new THREE.MeshStandardMaterial({ color: 0xb8bbc0, metalness: 1, roughness: .3 });
	M.blackPlastic = new THREE.MeshStandardMaterial({ color: 0x111214, metalness: 0, roughness: .55, roughnessMap: scr });
	M.trim = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: .2, roughness: .4 });
	M.rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .92, normalMap: T.tread().normalMap, normalScale: new THREE.Vector2(.7, .7) });
	M.glass = new THREE.MeshPhysicalMaterial({ color: 0x070b0e, metalness: 0, roughness: .02, transparent: true, opacity: .62, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0, specularIntensity: 1 });
	M.headGlass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, metalness: .1, emissive: 0xfff3d6, emissiveIntensity: 0, clearcoat: 1 });
	M.tail = new THREE.MeshPhysicalMaterial({ color: 0x6a0608, roughness: .15, emissive: 0xff1a12, emissiveIntensity: .4, clearcoat: 1 });
	M.amber = new THREE.MeshPhysicalMaterial({ color: 0x8a4a05, roughness: .15, emissive: 0xff8a10, emissiveIntensity: .1, clearcoat: 1 });
	M.interior = new THREE.MeshStandardMaterial({ color: 0x24252a, roughness: .85, normalMap: fab.normalMap });
	M.seat = new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: .7, normalMap: fab.normalMap, normalScale: new THREE.Vector2(.6, .6) });
	M.disc = new THREE.MeshStandardMaterial({ color: 0x8e8e8e, metalness: 1, roughness: .45, roughnessMap: scr });
	M.caliper = new THREE.MeshStandardMaterial({ color: 0xb01818, roughness: .35, metalness: .3 });
	M.undercarriage = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: .9 });
	M.gunmetal = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: .85, roughness: .32, roughnessMap: scr });
	M.gunBlack = new THREE.MeshStandardMaterial({ color: 0x151618, metalness: .5, roughness: .45, roughnessMap: scr });
	M.polymer = new THREE.MeshStandardMaterial({ color: 0x1d1e20, metalness: 0, roughness: .75, normalMap: fab.normalMap, normalScale: new THREE.Vector2(.4, .4) });
	const w = T.wood();
	M.gunWood = new THREE.MeshPhysicalMaterial({ color: 0x8a5a35, map: w.map, normalMap: w.normalMap, roughness: .35, clearcoat: .7, clearcoatRoughness: .2 });
	M.brass = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 1, roughness: .25 });
	M.blade = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 1, roughness: .22, roughnessMap: scr });
	M.edge = new THREE.MeshStandardMaterial({ color: 0xeef1f4, metalness: 1, roughness: .08 });
	M.leather = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: .8, normalMap: fab.normalMap });
	M.olive = new THREE.MeshStandardMaterial({ color: 0x4a4d36, roughness: .7, normalMap: fab.normalMap, normalScale: new THREE.Vector2(.4, .4) });
	M.tan = new THREE.MeshStandardMaterial({ color: 0x9c8762, roughness: .7, normalMap: fab.normalMap, normalScale: new THREE.Vector2(.4, .4) });
	M.redPaint = new THREE.MeshStandardMaterial({ color: 0xa3180f, roughness: .45, metalness: .1 });
	M.lens = new THREE.MeshPhysicalMaterial({ color: 0x0a1a24, roughness: .02, metalness: .2, clearcoat: 1, envMapIntensity: 2 });
	M.lampHead = new THREE.MeshStandardMaterial({ color: 0xfff1cc, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: .2 });
	M.poleMetal = new THREE.MeshStandardMaterial({ color: 0x3b4044, metalness: .8, roughness: .45, roughnessMap: scr });
	M.plate = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .4, metalness: .3 });
	M.policeLightR = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1010, emissiveIntensity: 0 });
	M.policeLightB = new THREE.MeshStandardMaterial({ color: 0x000040, emissive: 0x1a40ff, emissiveIntensity: 0 });
	M.white = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, roughness: .3, metalness: .2, clearcoat: 1, clearcoatRoughness: .05 });
	M.bottle = new THREE.MeshPhysicalMaterial({ color: 0x3f6b2c, roughness: .08, transparent: true, opacity: .8, clearcoat: 1 });
	M.xmasGreen = new THREE.MeshPhysicalMaterial({ color: 0x0c5a2a, roughness: .3, clearcoat: .8 }); M.xmasRed = new THREE.MeshPhysicalMaterial({ color: 0xb3101a, roughness: .28, clearcoat: 1 });
	M.fur = new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 1 });
	{ const toy = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: .32, clearcoat: .7, ...o }); M.toyMint = toy(0x7fd8c0); M.toyCream = toy(0xfff3d8); M.toyLilac = toy(0xb9a2ea); M.toyClear = toy(0xeafcff, { roughness: .05, transparent: true, opacity: .26, depthWrite: false }); } // the money gun
	M.babyTag = new THREE.MeshPhysicalMaterial({ map: babyTag(), roughness: .4, clearcoat: .6 }); M.cashEdge = new THREE.MeshStandardMaterial({ map: cashEdge(), roughness: .85 });
	M.toyYellow = new THREE.MeshPhysicalMaterial({ color: 0xf2b90f, roughness: .3, clearcoat: .8 });
	M.neon = new THREE.MeshStandardMaterial({ color: 0x0a2a3a, emissive: 0x35c8ff, emissiveIntensity: 2.4 });
	M.ember = new THREE.MeshStandardMaterial({ color: 0x3a0f05, emissive: 0xff6a1e, emissiveIntensity: 3 });
	M.ready = true;
	return M;
}

const paintCache = new Map();
export function paint(hex) {
	if (!paintCache.has(hex)) {
		paintCache.set(hex, new THREE.MeshPhysicalMaterial({
			color: new THREE.Color(hex), metalness: .55, roughness: .32,
			clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.2,
		}));
	}
	return paintCache.get(hex);
}

// ---------------------------------------------------------------- vehicles
// retired: no longer sold, driven by anybody or parked anywhere; one that a player already owns stays in the garage and drives as before
// mass in kg; drive: driven wheels (F, R, A = all); off: how much better than others on grass and gravel (drive.js)
// plate: armoured cars. The share of any damage that gets through to the car, whatever caused it (plated() below); cabin: the share that reaches the people inside
export const VEHICLES = {
	// light: two small wheels without an engine or a number plate (light.js, riders.js)
	bicycle: { name: '자전거', price: 200, light: 'bicycle', L: 1.75, W: .6, H: 1.1, wb: 1.06, wr: .34, speed: 8.6, acc: 4.2, brake: 9, grip: 9, color: '#1f9d55', bike: true, mass: 90 },
	kick: { name: '전동킥보드', price: 600, light: 'kick', L: 1.2, W: .52, H: 1.2, wb: .91, wr: .125, speed: 12.5, acc: 5.5, brake: 10, grip: 9, color: '#1b1d22', bike: true, mass: 95 },
	hatch: { name: '도심형 해치백', price: 1400, real: 'hatch', wing: 'roof', L: 4.31, W: 1.79, H: 1.58, wb: 2.67, wr: 0.34, speed: 42, acc: 9.5, grip: 6, color: '#538b90', mass: 1250, drive: 'F' },
	pickup: { name: '1톤 트럭', price: 2400, real: 'pickup', wing: 'bed', L: 4.98, W: 1.71, H: 2.01, wb: 2.60, wr: 0.35, speed: 36, acc: 7.5, grip: 5, color: '#2f5f9e', mass: 1850, drive: 'R', off: 0.12 },
	bike: { name: '스트리트 바이크', price: 850, retired: true, real: 'street', L: 2.04, W: .8, H: 1.15, wb: 1.39, wr: .306, speed: 52, acc: 12, grip: 7, color: '#b86254', bike: true, mass: 270 },
	sedan: { name: '투어링 세단', price: 3200, real: 'sedan', wing: 'trunk', L: 4.60, W: 1.84, H: 1.46, wb: 2.70, wr: 0.33, speed: 48, acc: 10.5, grip: 6.5, color: '#d3d0bd', mass: 1480, drive: 'F' },
	police: { name: '경찰 순찰차', price: 0, real: 'patrol', wing: 'roof', L: 4.67, W: 1.90, H: 1.46, wb: 2.79, wr: 0.32, speed: 72, acc: 16, grip: 8.5, armorK: .4, color: '#f1f2f0', police: true, livery: { z: [-1.95, 1.75], y: [.4, 1.02] }, mass: 1780, drive: 'R' },
	suv: { model: 'hatch', name: '패밀리 SUV', price: 4800, real: 'suv', wing: 'roof', L: 4.53, W: 1.84, H: 1.63, wb: 2.67, wr: 0.36, speed: 45, acc: 9.5, grip: 6, color: '#5d6a73', mass: 1650, drive: 'A', off: 0.1 },
	van: { model: 'hatch', name: '화물 밴', price: 4200, real: 'van', wing: 'roof', L: 6.08, W: 2.02, H: 2.54, wb: 3.67, wr: 0.37, speed: 64.8, acc: 10, grip: 5, color: '#e6e7e4', mass: 2300, drive: 'R' },
	taxi: { model: 'sedan', name: '택시', price: 0, noSale: true, taxi: true, real: 'sedan', wing: 'trunk', L: 4.60, W: 1.84, H: 1.46, wb: 2.70, wr: 0.33, speed: 46, acc: 10, grip: 6.5, color: '#e0662a', mass: 1540, drive: 'F' },
	// everyday and sporty cars after real ones (tools/cars/cars.json says which); the makers' badges are off
	minivan: { model: 'hatch', name: '레트로 승합차', price: 2600, real: 'minivan', wing: 'roof', L: 4.32, W: 1.69, H: 1.84, wb: 2.24, wr: .345, speed: 38, acc: 8, grip: 5.2, color: '#c9ced2', mass: 1440, drive: 'R' },
	retro: { model: 'sedan', name: '80년대 쿠페', price: 3900, real: 'retro', wing: 'trunk', L: 4.32, W: 1.70, H: 1.27, wb: 2.45, wr: .307, speed: 50, acc: 10.5, grip: 6.6, color: '#b01e22', mass: 1050, drive: 'F' },
	outdoor: { model: 'hatch', name: '아웃도어 SUV', price: 6500, real: 'outdoor', wing: 'roof', L: 4.32, W: 1.78, H: 1.68, wb: 2.67, wr: .339, speed: 46, acc: 9.8, grip: 6.2, color: '#8a5a2b', mass: 1280, drive: 'A', off: .18 },
	citySuv: { model: 'hatch', name: '전기 콤팩트 SUV', price: 14000, real: 'citySuv', wing: 'roof', L: 4.24, W: 1.85, H: 1.58, wb: 2.65, wr: .36, speed: 50, acc: 14, grip: 7, color: '#d9c74a', mass: 1850, drive: 'A', off: .05 },
	coupeSuv: { model: 'hatch', name: '쿠페형 SUV', price: 24000, real: 'coupeSuv', wing: 'roof', L: 4.74, W: 1.88, H: 1.64, wb: 2.86, wr: .37, speed: 60, acc: 13, grip: 7.4, color: '#23406e', mass: 1735, drive: 'A', off: .08 },
	bigSuv: { model: 'hatch', name: '대형 7인승 SUV', price: 32000, real: 'bigSuv', wing: 'roof', L: 5.04, W: 1.97, H: 1.75, wb: 2.99, wr: .393, speed: 61, acc: 12.5, grip: 7.2, color: '#e9eaec', mass: 2070, drive: 'A', off: .1 },
	roadster: { model: 'sedan', name: '오픈카 로드스터', price: 52000, real: 'roadster', wing: 'trunk', L: 4.18, W: 1.85, H: 1.33, wb: 2.51, wr: .33, speed: 67, acc: 15, grip: 8.4, color: '#a8141c', mass: 1395, drive: 'A', snd: 'sport' },
	zcoupe: { model: 'sedan', name: '와인딩 쿠페', price: 62000, real: 'zcoupe', ownWing: true, wing: 'trunk', L: 4.35, W: 1.89, H: 1.34, wb: 2.66, wr: .372, speed: 69, acc: 15.5, grip: 8.6, color: '#c96a12', mass: 1450, drive: 'R', snd: 'sport' },
	legend: { model: 'sedan', name: '90년대 레전드 GT', price: 95000, real: 'legend', ownWing: true, wing: 'trunk', L: 4.52, W: 1.82, H: 1.33, wb: 2.62, wr: .33, speed: 74, acc: 17, grip: 9, color: '#4a4f57', mass: 1430, drive: 'A', snd: 'v6t' },
	gwagon: { model: 'hatch', name: '각진 럭셔리 SUV', price: 140000, real: 'gwagon', wing: 'roof', L: 4.70, W: 1.80, H: 1.95, wb: 2.85, wr: .388, speed: 60, acc: 14, grip: 7, color: '#0c0d0f', mass: 2455, drive: 'A', off: .24, snd: 'v8' },
	// 119: only come when something happened (rescue.js)
	ambulance: { model: 'hatch', name: '119 구급차', price: 0, noSale: true, ems: 'medic', real: 'ambulance', L: 6.35, W: 2.1, H: 2.43, wb: 3.77, wr: .355, speed: 40, acc: 8, grip: 6, color: '#f4f4f2', mass: 4600, drive: 'R' },
	firetruck: { model: 'hatch', name: '119 소방차', price: 0, noSale: true, ems: 'fire', real: 'firetruck', L: 7.86, W: 2.66, H: 3.56, wb: 4.65, wr: .531, speed: 32, acc: 6.5, grip: 5.5, color: '#b3161a', mass: 13500, drive: 'R' },
	// higher-end versions for sale (same bodies, tuned engines)
	rally: { model: 'hatch', name: '랠리 해치백', price: 30000, retired: true, real: 'rally', wing: 'roof', L: 4.66, W: 1.91, H: 1.57, wb: 3.02, wr: 0.38, speed: 58, acc: 14, grip: 8, color: '#1f4fa8', mass: 1300, drive: 'A', off: 0.2 },
	patrol: { model: 'police', name: '퇴역 순찰차 (불하)', price: 25000, retired: true, real: 'patrol', wing: 'roof', L: 4.67, W: 1.90, H: 1.46, wb: 2.79, wr: 0.32, speed: 50, acc: 11.5, grip: 7, color: '#141518', mass: 1780, drive: 'R' },
	sport: { model: 'sedan', name: '스포츠 세단 GT', price: 45000, real: 'sport', wing: 'trunk', L: 4.64, W: 2.04, H: 1.29, wb: 2.56, wr: 0.34, speed: 66, acc: 15, grip: 8, color: '#b3121a', mass: 1560, drive: 'R' },
	offroad: { model: 'pickup', name: '오프로드 트럭', price: 60000, retired: true, real: 'offroad', wing: 'bed', L: 5.52, W: 2.12, H: 1.92, wb: 3.45, wr: 0.44, speed: 50, acc: 11, grip: 7, color: '#2f3a2c', mass: 2400, drive: 'A', off: 0.22 },
	scooter: { model: 'bike', name: '스쿠터', price: 450, retired: true, real: 'scooter', L: 1.8, W: .86, H: 1.24, wb: 1.31, wr: .215, speed: 28, acc: 8, grip: 7, color: '#7fb8a8', bike: true, mass: 190 },
	cruiser: { model: 'bike', name: '클래식 크루저', price: 2600, retired: true, real: 'cruiser', L: 2.36, W: .78, H: 1.28, wb: 1.62, wr: .36, speed: 48, acc: 11, grip: 6.6, color: '#7a1420', bike: true, mass: 380 },
	superbike: { model: 'bike', name: '슈퍼바이크', price: 90000, real: 'superbike', L: 2.2, W: .86, H: 1.25, wb: 1.55, wr: .33, speed: 80, acc: 18, grip: 8.5, color: '#e8e8e8', bike: true, mass: 270 },
	hyper: { name: '하이퍼카 X1', real: 'zudlic', low: true, wing: 'trunk', price: 1200000, L: 4.80, W: 2.03, H: 1.05, wb: 2.65, wr: .357, speed: 95, acc: 24, grip: 10, color: '#ff6a00', mass: 1420, drive: 'R' },
	hyperEV: { model: 'hyper', name: '전기 하이퍼카 볼트', real: 'afsona', low: true, wing: 'trunk', price: 2000000, L: 4.90, W: 2.06, H: 1.16, wb: 2.93, wr: .37, speed: 100, acc: 32, grip: 10.5, color: '#d8dde4', mass: 1950, drive: 'A' },
	hyperTrack: { model: 'hyper', name: '센추리온 트랙 에디션', real: 'elec', low: true, ownWing: true, wing: 'trunk', price: 3500000, L: 4.67, W: 2.12, H: 1.24, wb: 2.88, wr: .352, speed: 112, acc: 29, grip: 12, color: '#101114', mass: 1250, drive: 'R' },
	// our own supercars (tools/cars/super). low: sits as low as the hypercars; front: share of the weight on the front axle; down: downforce; snd: engine recording; pops: flames when the gas closes
	haetae: { name: '해태', price: 1250000, real: 'haetae', low: true, wing: 'trunk', L: 4.72, W: 1.96, H: 1.27, wb: 2.84, wr: .36, speed: 91, acc: 21, grip: 9.2, color: '#73a295', mass: 1690, drive: 'R', front: .52, down: 4e-5, snd: 'v8' },
	yunseul: { name: '윤슬', price: 1700000, real: 'yunseul', low: true, wing: 'trunk', L: 4.45, W: 1.96, H: 1.17, wb: 2.62, wr: .35, speed: 97, acc: 25, grip: 10.8, color: '#1d6786', mass: 1290, drive: 'R', front: .43, down: 6e-5, snd: 'v8r' },
	kalsae: { name: '칼새', price: 2800000, real: 'kalsae', low: true, wing: 'trunk', L: 4.50, W: 2.00, H: 1.14, wb: 2.72, wr: .345, speed: 107, acc: 29, grip: 10.6, color: '#ad6535', mass: 1580, drive: 'A', front: .43, down: 8e-5, snd: 'v12', pops: 1 },
	solgae: { name: '솔개', price: 3400000, real: 'solgae', low: true, ownWing: true, wing: 'trunk', L: 4.94, W: 1.98, H: 1.11, wb: 2.90, wr: .35, speed: 103, acc: 28, grip: 13, color: '#dddedf', mass: 1080, drive: 'R', front: .45, down: 1.5e-4, brake: 27, snd: 'v6t', pops: 1 },
	mir: { name: '미르', price: 5000000, real: 'mir', low: true, wing: 'trunk', L: 4.88, W: 2.07, H: 1.22, wb: 2.82, wr: .365, speed: 121, acc: 27, grip: 10.4, color: '#4d1930', mass: 1990, drive: 'A', front: .46, down: 7e-5, brake: 24, snd: 'x16' },
	// the flying roadster (skycar.js): faster, quicker and better held than any other car. sky: thrusters and wheels that hold on to walls
	samjok: { model: 'hyper', name: '전기 로드스터 삼족오', price: 12000000, real: 'samjok', sky: true, low: true, wing: 'trunk', L: 4.62, W: 1.93, H: 1.18, wb: 2.92, wr: .335, speed: 150, acc: 48, grip: 15, brake: 34, nitro: 3, armorK: .5, boom: 2.5, color: '#a30f18', mass: 1900, drive: 'A', front: .48, down: 2e-4 },
	// armoured cars of our own: slow and heavy for their price, but hardly anything gets through
	hyeonmu: { name: '현무', price: 3000000, real: 'hyeonmu', wing: 'roof', plate: 1 / 80, cabin: 1 / 80, L: 5.36, W: 2.08, H: 1.94, wb: 3.24, wr: .425, speed: 66, acc: 13, grip: 7.6, brake: 19, color: '#1f3032', mass: 5200, drive: 'A', off: .15, snd: 'v8' },
	bulgasari: { name: '불가사리', price: 8000000, real: 'bulgasari', wing: 'roof', plate: 1 / 300, cabin: 1 / 300, L: 6.2, W: 2.36, H: 2.6, wb: 3.56, wr: .56, speed: 46, acc: 9.5, grip: 6.6, brake: 16, color: '#5a5240', mass: 14000, drive: 'A', off: .22 },
	// won, never sold: the rewards of the golden bottles and the achievements (trophies.js)
	goldGT: { model: 'sedan', name: '황금 GT', price: 0, noSale: true, real: 'sport', wing: 'trunk', L: 4.64, W: 2.04, H: 1.29, wb: 2.56, wr: 0.34, speed: 76, acc: 18, grip: 9, nitro: 2, color: '#d9a520', mass: 1540, drive: 'A' },
	dirt: { model: 'bike', name: '산악 오토바이', price: 0, noSale: true, retired: true, dirt: true, L: 2.14, W: .84, H: 1.24, wb: 1.49, wr: .34, speed: 34, acc: 15, grip: 8, susp: 3, color: '#1f7ae0', bike: true, mass: 190 }, // lent for the race on 응애산 (motocross.js)
	goldBike: { model: 'bike', name: '황금 슈퍼바이크', price: 0, noSale: true, real: 'superbike', L: 2.2, W: .86, H: 1.25, wb: 1.55, wr: .33, speed: 88, acc: 20, grip: 9, color: '#d9a520', bike: true, mass: 270 },
	mintHyper: { model: 'hyper', name: '민트 하이퍼카', real: 'imag', low: true, wing: 'trunk', price: 0, noSale: true, L: 4.70, W: 2.09, H: 1.12, wb: 2.67, wr: .352, speed: 108, acc: 32, grip: 12, color: '#3de0c0', mass: 1350, drive: 'A' },
	// developer only (devcar.js): never for sale, gone without the developer code
	devcar: { model: 'hyper', name: '응애카 제로', price: 0, noSale: true, dev: true, L: 4.6, W: 2.02, H: 1.13, wb: 2.75, wr: .35, speed: 416.8, acc: 240, brake: 400, grip: 40, nitro: 5, armorK: 0, color: '#1a0f3a', mass: 60000 },
	luxury: { model: 'sedan', name: '최고급 리무진 세단', price: 180000, real: 'luxury', wing: 'trunk', L: 4.69, W: 1.89, H: 1.43, wb: 2.95, wr: 0.37, speed: 62, acc: 12.5, grip: 7.5, color: '#0e0f12', mass: 2050, drive: 'R' },
};

// what is left of a car's health when something wants to set it from was to now
// (the callers stop at 0, so how hard a last hit really was is not known: it counts as 40 at least)
export const plated = (V, was, now) => V?.plate && now < was ? Math.max(0, was - (now > 0 ? was - now : Math.max(40, was)) * V.plate) : now;

function wheelGeo(r, w) {
	const p = new Parts();
	// tire: lathe of rounded cross-section around Y, then laid on X axis
	const prof = [], rim = r * .64;
	const N = 10;
	prof.push(new THREE.Vector2(rim, -w / 2));
	for (let i = 0; i <= N; i++) {
		const a = -Math.PI / 2 + Math.PI * i / N;
		prof.push(new THREE.Vector2(r - w * .18 + Math.cos(a) * w * .18, Math.sin(a) * w / 2));
	}
	prof.push(new THREE.Vector2(rim, w / 2));
	const tire = new THREE.LatheGeometry(prof, 36);
	p.add('rubber', tire, [0, 0, 0], [0, 0, Math.PI / 2]);
	// rim barrel
	p.add('alu', cyl(rim, rim, w * .9, 28, true), [0, 0, 0], [0, 0, Math.PI / 2]);
	// rim face with 5 spokes
	p.add('alu', cyl(rim * .98, rim * .98, .02, 28), [w * .36, 0, 0], [0, 0, Math.PI / 2], [1, 1, 1]);
	for (let i = 0; i < 5; i++) {
		const a = i / 5 * Math.PI * 2;
		p.add('chrome', rbox(.035, rim * .9, .06, .012), [w * .42, Math.cos(a) * rim * .45, Math.sin(a) * rim * .45], [a, 0, 0]);
	}
	p.add('chrome', cyl(rim * .22, rim * .25, .05, 16), [w * .45, 0, 0], [0, 0, Math.PI / 2]);
	// lug nuts
	for (let i = 0; i < 5; i++) {
		const a = i / 5 * Math.PI * 2 + .6;
		p.add('chrome', cyl(.012, .012, .03, 6), [w * .47, Math.cos(a) * rim * .14, Math.sin(a) * rim * .14], [0, 0, Math.PI / 2]);
	}
	// inner dark disc so rim is not see-through
	p.add('undercarriage', cyl(rim * .97, rim * .97, .01, 24), [-w * .2, 0, 0], [0, 0, Math.PI / 2]);
	return p.build();
}

function brakeGeo(r) {
	const p = new Parts();
	p.add('disc', cyl(r * .5, r * .5, .025, 28), [0, 0, 0], [0, 0, Math.PI / 2]);
	p.add('caliper', rbox(.05, r * .35, r * .22, .015), [.02, r * .32, -r * .12], [.4, 0, 0]);
	return p.build();
}

// side profile (forward = +x in shape space) → extruded body
function extrudeProfile(pts, width, bevel = .05, arches = null) {
	const s = new THREE.Shape();
	s.moveTo(pts[0][0], pts[0][1]);
	for (let i = 1; i < pts.length; i++) {
		const q = pts[i];
		if (q === 'arches') {
			for (const [cx, rr, y] of arches) {
				s.lineTo(cx - rr, y);
				s.absarc(cx, y, rr, Math.PI, 0, true);
			}
			continue;
		}
		if (q.length === 4) s.quadraticCurveTo(q[0], q[1], q[2], q[3]);
		else s.lineTo(q[0], q[1]);
	}
	s.closePath();
	const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .8, bevelSegments: 4, curveSegments: 18 });
	g.translate(0, 0, -(width - bevel * 2) / 2);
	g.rotateY(-Math.PI / 2); // shape x → world z (forward)
	g.computeVertexNormals();
	return g;
}

const carCache = {};
// rounds the boxy extruded body: tucked shoulders, tumblehome on the glasshouse, and a curved plan view at the ends
function shapeBody(parts, { hl, belt, H, sill }) {
	const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
	for (const k in parts) {
		const pos = parts[k].attributes.position;
		for (let i = 0; i < pos.count; i++) {
			const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
			const shoulder = ss(belt - .32, belt, y) * .045, tumble = y > belt ? .15 * Math.min(1, (y - belt) / (H - belt)) : 0;
			const rocker = (1 - ss(sill, sill + .18, y)) * .03;
			const ends = ss(hl - .65, hl + .05, Math.abs(z)) * .085 * (1 - ss(belt, H, y) * .5);
			pos.setX(i, x * (1 - shoulder - tumble - rocker) * (1 - ends));
		}
		pos.needsUpdate = true; parts[k].computeBoundingSphere();
	}
}
function carParts(type) {
	if (carCache[type]) return carCache[type];
	const V = VEHICLES[type];
	const p = new Parts();
	const { L, W, H, wb, wr } = V;
	const hl = L / 2, zf = wb / 2, zr = -wb / 2, ay = wr + .02, ar = wr + .07;
	let lights = { head: [], tail: [] }, seat = [ -.38, .62, -.15 ], eye = [-.38, 1.12, -.1];

	if (V.bike) {
		// ---- motorbike ----
		const tube = (pts, r = .025, key = 'body') => p.add(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => new Vector3(...a))), 24, r, 8, false));
		tube([[0, .42, -.6], [0, .62, -.2], [0, .8, .3], [0, .95, .48]], .035);
		tube([[0, .42, -.6], [0, .4, 0], [0, .55, .45]], .03);
		tube([[.08, .55, -.25], [.08, .37, -.6]], .018, 'chrome');
		tube([[-.08, .55, -.25], [-.08, .37, -.6]], .018, 'chrome');
		// fork
		for (const x of [-.07, .07]) p.add('chrome', cyl(.022, .022, .72, 12), [x, .68, .6], [-.42, 0, 0]);
		p.add('alu', rbox(.22, .06, .08, .02), [0, .98, .46], [-.42, 0, 0]);
		// handlebar
		p.add('chrome', cyl(.014, .014, .7, 10), [0, 1.05, .42], [0, 0, Math.PI / 2]);
		for (const x of [-.33, .33]) p.add('rubber', cyl(.02, .02, .12, 10), [x, 1.05, .42], [0, 0, Math.PI / 2]);
		for (const x of [-.18, .18]) p.add('chrome', cyl(.006, .006, .2, 6), [x, 1.16, .4], [.3, 0, 0]);
		for (const x of [-.24, .24]) p.add('glass', sph(.04, 12, 8), [x, 1.26, .38], [0, 0, 0], [1, .7, .3]);
		// tank
		p.add('body', sph(.22, 24, 16), [0, .86, .18], [0, 0, 0], [.95, .62, 1.5]);
		p.add('chrome', cyl(.04, .04, .02, 16), [0, .99, .22]);
		// seat
		p.add('seat', rbox(.28, .09, .62, .04), [0, .84, -.32], [-.06, 0, 0]);
		// side covers & engine
		p.add('body', rbox(.06, .16, .3, .03), [.14, .66, -.32]);
		p.add('body', rbox(.06, .16, .3, .03), [-.14, .66, -.32]);
		p.add('alu', rbox(.26, .3, .36, .06), [0, .45, .05]);
		for (let i = 0; i < 5; i++) p.add('alu', box(.3, .012, .3), [0, .52 + i * .035, .1]);
		p.add('blackPlastic', rbox(.24, .14, .18, .04), [0, .32, -.08]);
		// exhaust
		p.add('chrome', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new Vector3(.08, .38, .18), new Vector3(.18, .3, -.05), new Vector3(.2, .38, -.5), new Vector3(.2, .46, -.8)]), 24, .035, 10), [0, 0, 0]);
		p.add('chrome', cyl(.05, .045, .32, 16), [.2, .47, -.78], [Math.PI / 2 - .2, 0, 0]);
		// headlight
		p.add('chrome', cyl(.1, .09, .1, 20), [0, .93, .64], [Math.PI / 2, 0, 0]);
		p.add('headGlass', cyl(.085, .085, .02, 20), [0, .93, .695], [Math.PI / 2, 0, 0]);
		lights.head.push([0, .93, .72]);
		// fenders
		p.add('body', new THREE.TorusGeometry(wr + .05, .07, 6, 20, Math.PI * .7), [0, wr, .72], [0, Math.PI / 2, Math.PI * .55], [1, 1, .6]);
		p.add('body', new THREE.TorusGeometry(wr + .05, .07, 6, 20, Math.PI * .6), [0, wr, -.71], [0, Math.PI / 2, Math.PI * .1], [1, 1, .6]);
		p.add('tail', rbox(.14, .05, .04, .015), [0, .82, -.98]);
		lights.tail.push([0, .82, -1]);
		// license plate
		p.add('plate', box(.18, .1, .01), [0, .62, -1.02], [.3, Math.PI, 0]);
		seat = [0, .9, -.3]; eye = [0, 1.62, -.12];
		const parts = p.build();
		return carCache[type] = { parts, wheel: wheelGeo(wr, .12), brake: brakeGeo(wr), wheels: [[0, wr, zf, 0], [0, wr, zr, 0]], lights, seat, eye, bike: true };
	}

	const pickup = type === 'pickup', hyper = type === 'hyper' || !!VEHICLES[type]?.low;
	const sill = hyper ? .2 : .26, belt = pickup ? 1.12 : hyper ? .76 : .92, hood = hyper ? .56 : belt - .07;
	const arches = [[zr, ar, sill], [zf, ar, sill]];
	// lower body (side profile)
	const prof = [
		[-hl, sill + .1],
		[-hl + .1, sill], 'arches', [hl - .12, sill],
		[hl, sill + .12, hl + .02, sill + .3], [hl, hood - .1, hl - .08, hood],
		[hl - .5, hood + .03],
		pickup ? [.3, belt] : [zf - .55, belt],
		[-hl + (pickup ? .05 : .15), belt + (pickup ? 0 : .03)],
		[-hl - .03, belt - .12, -hl, belt - .3],
		[-hl - .03, sill + .35],
	];
	p.add('body', extrudeProfile(prof, W, .06, arches));
	// wheel well liners
	for (const [cz] of arches) for (const sx of [-1, 1]) p.add('undercarriage', new THREE.CylinderGeometry(ar, ar, .3, 20, 1, true, 0, Math.PI), [sx * (W / 2 - .2), sill, cz], [0, 0, Math.PI / 2], [1, 1, -1]);
	// underbody
	p.add('undercarriage', box(W - .2, .08, L - .5), [0, sill + .02, 0]);

	// greenhouse (glass) + roof
	const cabW = W - .18;
	if (pickup) {
		const gx0 = -.9, gx1 = .35;
		p.add('glass', extrudeProfile([[gx0, belt], [gx1, belt], [gx1 - .32, H - .06], [gx0 + .02, H - .06]], cabW - .04, .03));
		p.add('body', extrudeProfile([[gx0 - .02, H - .07], [gx1 - .3, H - .07], [gx1 - .34, H], [gx0, H]], cabW + .02, .03));
		// B pillar + back of cab
		for (const sx of [-1, 1]) p.add('body', rbox(.05, H - belt, .1, .02), [sx * cabW / 2, (H + belt) / 2, gx0 + .02]);
		// bed
		const bz0 = -hl + .05, bz1 = gx0 - .08;
		p.add('undercarriage', box(W - .2, .04, bz1 - bz0), [0, belt - .35, (bz0 + bz1) / 2]);
		p.add('trim', box(W - .25, .02, bz1 - bz0 - .1), [0, belt - .32, (bz0 + bz1) / 2]);
		for (let i = 0; i < 6; i++) p.add('chrome', box(.03, .015, bz1 - bz0 - .1), [-W / 2 + .3 + i * (W - .6) / 5, belt - .305, (bz0 + bz1) / 2]);
		for (const sx of [-1, 1]) p.add('chrome', cyl(.02, .02, bz1 - bz0, 8), [sx * (W / 2 - .04), belt + .01, (bz0 + bz1) / 2], [Math.PI / 2, 0, 0]);
		p.add('chrome', box(W - .1, .14, .05), [0, sill + .2, -hl - .02]); // rear bumper
		eye = [-.4, 1.5, -.35]; seat = [-.4, .8, -.5];
	} else {
		const gx0 = type === 'hatch' ? -hl + .18 : hyper ? -hl + 1.35 : -hl + .6, gx1 = hyper ? zf - .05 : zf - .5;
		const rf0 = type === 'hatch' ? -hl + .3 : hyper ? -hl + 1.85 : -hl + 1.25, rf1 = hyper ? gx1 - 1.1 : gx1 - .78;
		p.add('glass', extrudeProfile([[gx0, belt + .02], [gx1, belt + .02], [rf1, H - .05], [rf0, H - .05]], cabW - .06, .03));
		p.add('body', extrudeProfile([[rf0 - .05, H - .06], [rf1 + .05, H - .06], [rf1 - .02, H], [rf0 + .02, H + .005]], cabW, .04));
		// pillars
		for (const sx of [-1, 1]) {
			const bz = (rf0 + rf1) / 2 - .1;
			p.add('body', rbox(.05, H - belt, .09, .02), [sx * (cabW / 2 - .02), (H + belt) / 2, bz]);
			// A pillar
			const ax = (gx1 + rf1) / 2, ang = Math.atan2(rf1 - gx1, H - belt);
			p.add('body', rbox(.05, Math.hypot(gx1 - rf1, H - belt), .07, .02), [sx * (cabW / 2 - .04), (H + belt) / 2, ax], [ang, 0, 0]);
			const cx = (gx0 + rf0) / 2, cang = Math.atan2(rf0 - gx0, H - belt);
			p.add('body', rbox(.05, Math.hypot(rf0 - gx0, H - belt), .1, .02), [sx * (cabW / 2 - .04), (H + belt) / 2, cx], [cang, 0, 0]);
		}
		if (type === 'hatch') p.add('blackPlastic', rbox(cabW - .2, .06, .2, .03), [0, H - .02, -hl + .3], [.2, 0, 0]); // spoiler
		if (hyper) {
			// mid-engine: rear deck with louvres, big wing, side intakes, diffuser, splitter
			p.add('body', extrudeProfile([[-hl + .05, belt - .02], [gx0 + .05, belt + .02], [gx0, belt + .2], [-hl + .2, belt + .08]], cabW - .1, .04));
			for (let i = 0; i < 6; i++) p.add('blackPlastic', box(cabW - .5, .012, .05), [0, belt + .1 + i * .015, -hl + .5 + i * .12], [-.15, 0, 0]);
			p.add('blackPlastic', rbox(W - .1, .03, .32, .02), [0, belt + .42, -hl + .25], [.08, 0, 0]);
			for (const sx of [-1, 1]) {
				p.add('blackPlastic', box(.03, .4, .16), [sx * (W / 2 - .35), belt + .22, -hl + .3]);
				p.add('blackPlastic', rbox(.05, .26, .7, .04), [sx * (W / 2 + .005), sill + .34, -.55], [0, 0, 0]); // side intake
				p.add('body', rbox(.04, .05, 1.2, .02), [sx * (W / 2 + .01), sill + .04, .1]); // side skirt
			}
			p.add('blackPlastic', box(W - .3, .04, .3), [0, sill - .04, hl - .2]); // splitter
			for (let i = 0; i < 5; i++) p.add('blackPlastic', box(.02, .16, .4), [-.6 + i * .3, sill + .02, -hl + .2]); // diffuser fins
			p.add('blackPlastic', rbox(.7, .1, .06, .03), [0, hood - .18, hl - .02]); // front intake
		}
		eye = [-.38, belt + .38, rf1 - .55]; seat = [-.38, .5, rf1 - .75];
		if (hyper) { eye = [-.38, belt + .3, rf1 - .25]; seat = [-.38, .3, rf1 - .45]; }
	}
	// headlights
	for (const sx of [-1, 1]) {
		p.add('chrome', rbox(.42, .14, .08, .04), [sx * (W / 2 - .33), hood - .12, hl - .06], [-.1, 0, 0]);
		p.add('headGlass', rbox(.4, .12, .06, .035), [sx * (W / 2 - .33), hood - .12, hl - .03], [-.1, 0, 0]);
		p.add('amber', rbox(.1, .05, .04, .015), [sx * (W / 2 - .1), hood - .14, hl - .04]);
		lights.head.push([sx * (W / 2 - .33), hood - .12, hl + .02]);
		p.add('tail', rbox(.36, .14, .05, .03), [sx * (W / 2 - .26), belt - .14, -hl - .02]);
		p.add('amber', rbox(.12, .06, .04, .015), [sx * (W / 2 - .5), belt - .23, -hl - .015]);
		lights.tail.push([sx * (W / 2 - .26), belt - .14, -hl - .05]);
		// mirrors
		const mz = pickup ? .25 : zf - .55;
		p.add('trim', rbox(.06, .05, .12, .02), [sx * (W / 2 + .02), belt + .06, mz]);
		p.add('body', rbox(.14, .11, .07, .03), [sx * (W / 2 + .1), belt + .1, mz - .02]);
		p.add('chrome', box(.12, .09, .005), [sx * (W / 2 + .1), belt + .1, mz - .057]);
		// door handles & seams
		const dz = pickup ? -.25 : 0;
		p.add('chrome', rbox(.03, .03, .16, .012), [sx * (W / 2 + .005), belt - .1, dz + .25]);
		if (!pickup && type !== 'hatch') p.add('chrome', rbox(.03, .03, .16, .012), [sx * (W / 2 + .005), belt - .1, dz - .8]);
		p.add('trim', box(.012, belt - sill - .12, .008), [sx * (W / 2 + .002), (belt + sill) / 2 + .02, dz + .55]);
		p.add('trim', box(.012, belt - sill - .12, .008), [sx * (W / 2 + .002), (belt + sill) / 2 + .02, dz - .5]);
		if (type === 'sedan' || type === 'police') p.add('trim', box(.012, belt - sill - .12, .008), [sx * (W / 2 + .002), (belt + sill) / 2 + .02, dz - 1.45]);
		// side skirt chrome strip
		p.add('chrome', box(.012, .025, wb - ar * 2.2), [sx * (W / 2 + .005), sill + .14, 0]);
	}
	// grille
	p.add('trim', rbox(W * .45, .2, .06, .03), [0, hood - .2, hl - .02]);
	for (let i = 0; i < 4; i++) p.add('chrome', box(W * .43, .012, .02), [0, hood - .28 + i * .05, hl + .01]);
	p.add('chrome', rbox(.18, .08, .02, .01), [0, hood - .2, hl + .025]); // emblem plate
	// bumpers
	p.add('blackPlastic', rbox(W - .1, .16, .14, .05), [0, sill + .14, hl - .02]);
	p.add('blackPlastic', rbox(W * .6, .05, .03, .015), [0, sill + .1, hl + .05]);
	if (!pickup) p.add('blackPlastic', rbox(W - .1, .16, .12, .05), [0, sill + .18, -hl + .02]);
	// exhaust
	p.add('chrome', cyl(.035, .035, .12, 12, true), [W / 2 - .45, sill + .02, -hl + .05], [Math.PI / 2, 0, 0]);
	// plates
	p.add('plate', box(.52, .12, .012), [0, sill + .3, hl + .055]);
	p.add('plate', box(.52, .12, .012), [0, belt - .38, -hl - .045], [0, Math.PI, 0]);
	// antenna
	p.add('trim', cyl(.004, .004, .45, 4), [.5, H + .1, -hl + .8], [-.25, 0, 0]);
	if (!hyper) {
		for (const sx of [-1, 1]) {
			// projector lenses + LED daytime strip inside the headlight
			for (const k of [-.09, .09]) { p.add('chrome', cyl(.045, .045, .03, 16), [sx * (W / 2 - .33) + k, hood - .12, hl - .01], [Math.PI / 2 - .1, 0, 0]); p.add('headGlass', sph(.036, 14, 10), [sx * (W / 2 - .33) + k, hood - .12, hl + .005], [0, 0, 0], [1, 1, .5]); }
			p.add('headGlass', rbox(.34, .018, .02, .008), [sx * (W / 2 - .33), hood - .055, hl + .002], [-.1, 0, 0]);
			// tail light inner reflectors
			for (const k of [-.1, 0, .1]) p.add('chrome', cyl(.028, .028, .01, 12), [sx * (W / 2 - .26) + k, belt - .14, -hl - .048], [Math.PI / 2, 0, 0]);
			// fog lights in the bumper
			p.add('trim', rbox(.16, .07, .04, .02), [sx * (W / 2 - .3), sill + .14, hl + .045]);
			p.add('headGlass', cyl(.026, .026, .01, 12), [sx * (W / 2 - .3), sill + .14, hl + .068], [Math.PI / 2, 0, 0]);
			// side repeater on the front wing
			p.add('amber', rbox(.012, .025, .07, .008), [sx * (W / 2 + .004), hood - .08, zf + .32]);
			// chrome belt line and black window seals
			if (!pickup) p.add('chrome', box(.014, .014, Math.max(.5, (zf - .55) - (-hl + .7))), [sx * (W / 2 - .03), belt + .03, ((zf - .55) + (-hl + .7)) / 2]);
			p.add('trim', box(.02, .03, pickup ? 1.2 : 2.2), [sx * (cabW / 2 - .02), belt + .02, pickup ? -.3 : ((zf - .5) + (-hl + .6)) / 2]);
		}
		// wipers, washer jets, scuttle panel
		const wz = zf - .5;
		p.add('trim', box(W - .3, .02, .12), [0, belt + .015, wz + .06]);
		for (const x of [-.35, .2]) p.add('trim', rbox(.62, .012, .02, .005), [x, belt + .045, wz + .02], [0, .25, -.06]);
		// twin exhaust + rear reflectors + number plate light
		p.add('chrome', cyl(.035, .035, .12, 12, true), [-(W / 2 - .45), sill + .02, -hl + .05], [Math.PI / 2, 0, 0]);
		for (const sx of [-1, 1]) p.add('tail', rbox(.12, .03, .02, .01), [sx * (W / 2 - .25), sill + .14, -hl - .045]);
		if (type === 'sedan' || type === 'police') p.add('body', rbox(cabW - .3, .02, .1, .01), [0, belt + .045, -hl + .12], [-.1, 0, 0]); // boot-lid lip
	}

	// interior: seats, dashboard, steering wheel
	const ez = eye[2];
	for (const sx of [-1, 1]) {
		p.add('seat', rbox(.5, .14, .5, .06), [sx * .38, .55, ez - .05]);
		p.add('seat', rbox(.48, .62, .13, .06), [sx * .38, .9, ez - .33], [-.18, 0, 0]);
		p.add('seat', rbox(.26, .16, .1, .05), [sx * .38, 1.27, ez - .38], [-.18, 0, 0]);
	}
	if (!pickup) p.add('seat', rbox(W - .4, .5, .14, .06), [0, .86, ez - 1.15], [-.2, 0, 0]);
	const dashZ = ez + .65;
	p.add('interior', rbox(W - .2, .22, .55, .08), [0, belt - .02, dashZ]);
	p.add('interior', rbox(W - .3, .4, .1, .04), [0, belt - .25, dashZ - .2]);
	p.add('trim', rbox(.38, .14, .03, .02), [-.38, belt + .06, dashZ - .26], [-.4, 0, 0]); // cluster
	p.add('chrome', new THREE.TorusGeometry(.065, .006, 8, 24), [-.47, belt + .06, dashZ - .282], [-.4, 0, 0]);
	p.add('chrome', new THREE.TorusGeometry(.065, .006, 8, 24), [-.29, belt + .06, dashZ - .282], [-.4, 0, 0]);
	p.add('trim', rbox(.28, .18, .04, .02), [.05, belt - .07, dashZ - .26], [-.25, 0, 0]); // infotainment
	p.add('interior', rbox(.22, .25, .9, .06), [0, .62, ez - .15]); // center console
	const steer = new Parts();
	steer.add('trim', new THREE.TorusGeometry(.19, .022, 10, 32), [0, 0, 0]);
	steer.add('trim', rbox(.1, .08, .04, .02), [0, 0, 0]);
	steer.add('trim', box(.36, .025, .02), [0, -.02, 0]);
	steer.add('trim', box(.025, .19, .02), [0, -.1, 0]);
	steer.add('chrome', cyl(.025, .025, .01, 12), [0, 0, -.025], [Math.PI / 2, 0, 0]);
	const parts = p.build();
	if (!hyper) shapeBody(parts, { hl, belt, H, sill });
	const result = {
		parts, wheel: wheelGeo(wr, type === 'pickup' ? .28 : .23), brake: brakeGeo(wr),
		wheels: [[-(W / 2 - .2), wr, zf, 1], [W / 2 - .2, wr, zf, 1], [-(W / 2 - .2), wr, zr, 0], [W / 2 - .2, wr, zr, 0]],
		lights, seat, eye, steer: steer.build(), steerPos: [-.38, belt + .02, ez + .42],
	};
	return carCache[type] = result;
}

let plateNo = 1000;
export const nextPlate = () => (12 + (plateNo % 87)) + '가 ' + (plateNo++);
export const kitFit = { fn: null }; // set by realcars.js: body kits measured for the real models
const carHeight = t => VEHICLES[t].H;
export function makeVehicle(type, color, opts = {}) {
	const m = mats();
	const V = VEHICLES[type];
	if (V.light) return makeLight(type, color); if (V.dirt) return makeDirt(type, color);
	type = V.model || type; // tuned variants reuse a base body
	const P = carParts(type);
	const g = new THREE.Group();
	const body = new THREE.Group(); g.add(body);
	const bodyMat = V.dev ? devPaint() : paint(color);
	const pick = k => k === 'body' ? bodyMat : m[k];
	// lights get per-car materials so brake/headlights can change independently
	const head = m.headGlass.clone(), tail = m.tail.clone();
	for (const k in P.parts) {
		let mat = k === 'headGlass' ? head : k === 'tail' ? tail : pick(k);
		if (k === 'plate') { mat = m.plate.clone(); mat.map = T.plateTexture((opts.police ? '경찰 ' : '') + (12 + (plateNo % 87)) + '가 ' + (plateNo++)); }
		const mesh = new THREE.Mesh(P.parts[k], mat);
		mesh.castShadow = k !== 'glass'; mesh.receiveShadow = true;
		if (k === 'body') g.userData.paintRef = mesh;
		body.add(mesh);
	}
	if (type === 'police') {
		// two-tone doors + lightbar + decals
		const doorMat = m.white;
		const { W, H } = V;
		for (const sx of [-1, 1]) {
			const panel = new THREE.Mesh(new RoundedBoxGeometry(.02, .42, 1.9, 2, .01), doorMat);
			panel.position.set(sx * (W / 2 + .012), .66, -.35); body.add(panel);
			const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .22), new THREE.MeshStandardMaterial({ map: T.signTexture('POLICE · 응애경찰', '#f2f2f0', '#173a8a', 512, 96), roughness: .4 }));
			decal.position.set(sx * (W / 2 + .025), .68, -.35); decal.rotation.y = sx * Math.PI / 2; body.add(decal);
		}
		const bar = new THREE.Group(); bar.userData.lightbar = true; bar.position.set(0, H + .06, -.35);
		bar.add(new THREE.Mesh(new RoundedBoxGeometry(1.2, .1, .3, 2, .04), m.trim));
		const r = new THREE.Mesh(new RoundedBoxGeometry(.5, .09, .26, 2, .04), m.policeLightR); r.position.x = -.3;
		const b = new THREE.Mesh(new RoundedBoxGeometry(.5, .09, .26, 2, .04), m.policeLightB); b.position.x = .3;
		bar.add(r, b); body.add(bar);
		g.userData.siren = { r: m.policeLightR, b: m.policeLightB };
	}
	if (V.ems) { // roof lights of its own: they keep turning after the police have left
		const bar = new THREE.Group(), r = m.policeLightR.clone(), b = m.policeLightB.clone(); bar.userData.lightbar = true; bar.position.set(0, carHeight(type) + .06, 0);
		for (const [q, x] of [[r, -.3], [b, .3]]) { const o = new THREE.Mesh(new RoundedBoxGeometry(.5, .09, .26, 2, .04), q); o.position.x = x; bar.add(o); }
		body.add(bar); g.userData.siren = { r, b };
	}
	if (P.steer) {
		const sw = new THREE.Group();
		for (const k in P.steer) sw.add(new THREE.Mesh(P.steer[k], m[k]));
		sw.position.set(...P.steerPos); sw.rotation.x = -.45;
		body.add(sw); g.userData.steerWheel = sw;
	}
	const wheels = [];
	for (const [x, y, z, front] of P.wheels) {
		const pivot = new THREE.Group(); pivot.position.set(x, y, z);
		const spin = new THREE.Group(); pivot.add(spin);
		const flip = x < 0 ? -1 : 1;
		for (const k in P.wheel) { const w = new THREE.Mesh(P.wheel[k], m[k]); w.castShadow = true; w.scale.x = flip; spin.add(w); }
		for (const k in P.brake) { const w = new THREE.Mesh(P.brake[k], m[k]); w.scale.x = flip; pivot.add(w); }
		g.add(pivot);
		wheels.push({ pivot, spin, front: !!front || P.bike && z > 0 });
	}
	g.userData = { ...g.userData, type, V, wheels, body, head, tail, seat: P.seat, eye: P.eye, lights: P.lights, bodyMat };
	if (V.dev) dress(g, buildKit(type, DEV_KIT, bodyMat));
	return g;
}

// ---------------------------------------------------------------- body kits (정비소 차체 파츠)
// Built as a separate group on the car body so they can be swapped without rebuilding the car.
// Body-coloured pieces share the car's paint material, so repainting keeps them matched.
// each option: [name, price, perf] where perf = { speed, acc, grip, brake } as fractions (+.05 = +5%)
export const KIT = {
	spoiler: { name: '리어 스포일러', opts: [['순정', 0], ['덕테일 스포일러', 8000, { grip: .03 }], ['GT 윙', 40000, { grip: .08, brake: .04, speed: -.01 }], ['대형 레이싱 윙', 150000, { grip: .15, brake: .08, speed: -.02 }]] },
	lip: { name: '프론트 립', opts: [['순정', 0], ['카본 프론트 립', 10000, { grip: .02, speed: .01 }], ['레이싱 스플리터', 60000, { grip: .06, brake: .03 }]] },
	skirt: { name: '사이드 스커트', opts: [['순정', 0], ['사이드 스커트', 8000, { grip: .02 }], ['카본 블레이드 스커트', 45000, { grip: .04, speed: .02 }]] },
	hood: { name: '후드', opts: [['순정', 0], ['벤트 후드', 15000, { acc: .04 }], ['카본 후드', 70000, { acc: .08, speed: .02 }]], noHyper: true },
	wide: { name: '와이드 바디', opts: [['순정', 0], ['오버펜더 와이드 키트', 200000, { grip: .12, brake: .05, speed: -.02 }]] },
	diff: { name: '리어 디퓨저', opts: [['순정', 0], ['카본 디퓨저', 50000, { grip: .05, speed: .02 }]] },
	exhaust: { name: '머플러', opts: [['순정', 0], ['듀얼 티타늄 머플러', 20000, { acc: .05, speed: .02 }], ['쿼드 레이싱 머플러', 90000, { acc: .1, speed: .04 }]] },
	tint: { name: '틴팅', opts: [['순정', 0], ['라이트 틴팅', 1500], ['리무진 틴팅', 3000]] },
	glow: { name: '언더글로우 네온', opts: [['없음', 0], ['네온 블루', 5000], ['네온 핑크', 5000], ['네온 그린', 5000], ['네온 퍼플', 5000], ['네온 레드', 5000]] },
};
// summed performance of a kit
export function kitPerf(kit) {
	const r = { speed: 0, acc: 0, grip: 0, brake: 0 };
	for (const id in kit || {}) { const p = KIT[id]?.opts[kit[id]]?.[2]; if (p) for (const k in p) r[k] += p[k]; }
	return r;
}
export function perfText(p) {
	const L = { speed: '최고속도', acc: '가속', grip: '접지', brake: '제동' };
	return Object.entries(p || {}).filter(([, v]) => v).map(([k, v]) => `${L[k]} ${v > 0 ? '+' : ''}${Math.round(v * 100)}%`).join(' · ');
}
const GLOW_COL = [0, 0x2aa8ff, 0xff3ca0, 0x3dff6e, 0x9b4dff, 0xff2a2a];
let carbonMat, tiMat, glowTex;
function kitMats() {
	if (carbonMat) return;
	const c = document.createElement('canvas'); c.width = c.height = 64;
	const x = c.getContext('2d');
	x.fillStyle = '#0d0e10'; x.fillRect(0, 0, 64, 64);
	for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
		const g = x.createLinearGradient(i * 8, j * 8, i * 8 + 8, j * 8 + 8), on = (i + j) % 2;
		g.addColorStop(0, on ? '#2a2c31' : '#141518'); g.addColorStop(1, on ? '#141518' : '#2a2c31');
		x.fillStyle = g; x.fillRect(i * 8, j * 8, 8, 8);
	}
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace;
	carbonMat = new THREE.MeshPhysicalMaterial({ map: t, metalness: .3, roughness: .45, clearcoat: 1, clearcoatRoughness: .04 });
	tiMat = new THREE.MeshStandardMaterial({ color: 0x8f86b5, metalness: 1, roughness: .22 });
	const g = document.createElement('canvas'); g.width = g.height = 64;
	const y = g.getContext('2d'), rg = y.createRadialGradient(32, 32, 4, 32, 32, 32);
	rg.addColorStop(0, '#fff'); rg.addColorStop(.6, '#888'); rg.addColorStop(1, '#000');
	y.fillStyle = rg; y.fillRect(0, 0, 64, 64);
	glowTex = new THREE.CanvasTexture(g);
}
const kitCache = {};
// the parts of a kit that are carbon, titanium or black plastic, dyed: the weave stays. The weave's picture is nearly black, so the colour is raised to show
const dyed = new Map();
function dyedMats(c) {
	if (!dyed.has(c)) { const carbon = carbonMat.clone(), ti = tiMat.clone(), blackPlastic = mats().blackPlastic.clone(); carbon.color.set(c).multiplyScalar(38); ti.color.set(c); blackPlastic.color.set(c); dyed.set(c, { carbon, ti, blackPlastic }); }
	return dyed.get(c);
}
// one merged geometry per material for each (body, kit) combination
export function buildKit(type, kit, bodyMat, dye = null, V = VEHICLES[type]) { // V: the car itself, when type is only the body it borrows
	const base = V.model || type;
	if (V.bike || !kit) return null;
	kitMats();
	const fit = kitFit.fn?.(V), key = (fit ? 'real ' + V.real : base) + JSON.stringify(kit);
	const P = kitCache[key] ||= fit ? fit(V, kit) : kitParts(base, kit);
	const m = mats(), g = new THREE.Group(); g.name = 'kit';
	const pick = { body: bodyMat, carbon: carbonMat, ti: tiMat, blackPlastic: m.blackPlastic, chrome: m.chrome, undercarriage: m.undercarriage, ...(dye ? dyedMats(dye) : null) };
	for (const k in P) { const o = new THREE.Mesh(P[k], pick[k]); o.castShadow = true; o.receiveShadow = true; g.add(o); }
	if (kit.glow) {
		const { L, W } = V;
		const o = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, L * 1.15), new THREE.MeshBasicMaterial({ color: GLOW_COL[kit.glow], alphaMap: glowTex, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
		o.rotation.x = -Math.PI / 2; o.position.y = .03; o.renderOrder = 2; o.userData.noFar = true; g.add(o);
	}
	return g;
}
function kitParts(type, kit) {
	const V = VEHICLES[type], p = new Parts();
	const { L, W, H, wb, wr } = V, hl = L / 2, zf = wb / 2, zr = -wb / 2, ar = wr + .07;
	const hyper = type === 'hyper' || !!V.low, pickup = type === 'pickup', hatch = type === 'hatch';
	const sill = hyper ? .2 : .26, belt = pickup ? 1.12 : hyper ? .76 : .92, hood = belt - .07;
	const sideX = W / 2 * .965;
	const he = hyper ? hl - .28 : hl; // the real hypercar body is shorter than its stand-in
	// where a rear wing sits: [z, y]
	const deck = hyper ? [-hl + .32, .9] : hatch ? [-hl + .1, belt + .28] : pickup ? [-hl + .25, belt + .01] : [-hl + .22, belt + .03];
	const s = kit.spoiler | 0;
	if (s === 1) {
		if (hatch) p.add('body', rbox(W * .72, .045, .3, .02), [0, H - .01, -hl + .22], [.12, 0, 0]);
		else p.add('body', rbox(W * .74, .055, .16, .025), [0, deck[1] + .025, deck[0] - .03], [-.3, 0, 0]);
	} else if (s >= 2) {
		const big = s === 3, up = big ? .4 : .22, span = W * (big ? .98 : .86), [dz, dy] = deck;
		for (const sx of [-1, 1]) p.add('blackPlastic', rbox(.035, up, big ? .14 : .1, .01), [sx * W * .27, dy + up / 2, dz + .02], [-.15, 0, 0]);
		p.add('carbon', rbox(span, .035, big ? .32 : .26, .015), [0, dy + up + .02, dz - .04], [.1, 0, 0]);
		if (big) p.add('carbon', rbox(span, .025, .15, .01), [0, dy + up + .1, dz - .2], [.45, 0, 0]);
		for (const sx of [-1, 1]) p.add('carbon', rbox(.018, big ? .22 : .14, big ? .44 : .3, .006), [sx * span / 2, dy + up + .03, dz - .07]);
	}
	const lip = kit.lip | 0;
	if (lip) {
		const d = lip === 2 ? .2 : .12, w = W * (lip === 2 ? .9 : .82);
		p.add('carbon', rbox(w, .022, d + .1, .008), [0, sill + .01, he - .06], [-.04, 0, 0]);
		if (lip === 2) for (const sx of [-1, 1]) {
			p.add('carbon', rbox(.015, .09, .16, .005), [sx * w / 2, sill + .05, he], [0, 0, 0]);
			p.add('carbon', rbox(.22, .012, .09, .004), [sx * (W / 2 - .02), sill + .2, he - .04], [0, sx * -.5, sx * .25]); // canards
		}
	}
	const sk = kit.skirt | 0;
	if (sk) {
		const z0 = zr + ar + .04, z1 = zf - ar - .04;
		for (const sx of [-1, 1]) {
			p.add(sk === 2 ? 'carbon' : 'body', rbox(.06, .1, z1 - z0, .025), [sx * (sideX + .015), sill + .05, (z0 + z1) / 2]);
			if (sk === 2) p.add('carbon', rbox(.12, .014, z1 - z0, .005), [sx * (sideX + .05), sill + .005, (z0 + z1) / 2]);
		}
	}
	const hd = kit.hood | 0;
	if (hd && !hyper) {
		const zA = hl - .12, zB = pickup ? .4 : zf - .5, yA = hood + .005, yB = belt + .005;
		if (hd === 2) {
			const len = Math.hypot(zA - zB, yB - yA), ang = Math.atan2(yB - yA, zA - zB);
			p.add('carbon', rbox(W * .76, .014, len, .006), [0, (yA + yB) / 2 + .012, (zA + zB) / 2], [ang, 0, 0]);
		}
		const vz = zA - (zA - zB) * .45, vy = yA + (yB - yA) * .45 + .02;
		for (const sx of [-1, 1]) {
			p.add('blackPlastic', rbox(.32, .035, .34, .012), [sx * .3, vy, vz]);
			for (let i = 0; i < 5; i++) p.add('carbon', box(.3, .008, .022), [sx * .3, vy + .019, vz - .13 + i * .065], [.5, 0, 0]);
		}
		if (hd === 1) p.add('blackPlastic', rbox(.5, .05, .4, .02), [0, vy + .01, vz + .35], [-.06, 0, 0]); // scoop
	}
	if (kit.wide) {
		for (const cz of [zf, zr]) for (const sx of [-1, 1]) {
			p.add('body', new THREE.TorusGeometry(ar + .045, .075, 6, 18, Math.PI), [sx * (sideX + .02), sill + .005, cz], [0, Math.PI / 2, 0], [1, 1, .55]);
			p.add('blackPlastic', box(.012, .02, 2 * (ar + .045) + .1), [sx * (sideX + .06), sill - .02, cz]);
		}
	}
	if (kit.diff) {
		const w = W * .72, z = -he + .14;
		p.add('carbon', rbox(w, .025, .4, .008), [0, sill + .02, z], [-.22, 0, 0]);
		for (let i = 0; i < 5; i++) p.add('carbon', box(.012, .12, .36), [-w / 2 + w * (i + .5) / 5, sill + .06, z - .02]);
	}
	const ex = kit.exhaust | 0;
	if (ex) {
		const xs = ex === 2 ? [-.42, -.3, .3, .42] : [-.36, .36];
		for (const x of xs) {
			p.add('ti', cyl(.055, .05, .22, 16, true), [x * W / 1.86, sill + .1, -he - .02], [Math.PI / 2, 0, 0]);
			p.add('undercarriage', cyl(.045, .045, .01, 12), [x * W / 1.86, sill + .1, -he + .06], [Math.PI / 2, 0, 0]);
		}
	}
	return p.build();
}
// track width added by the wide-body kit (per side, metres)
export const WIDE_TRACK = .06;
// tinted copies of a glass material
const tintCache = new Map();
export function tinted(mat, lv, dye = null) { // dye: '#rrggbb' film instead of black
	if (!lv) return mat;
	const k = mat.uuid + lv + (dye || '');
	if (!tintCache.has(k)) { const t = mat.clone(); t.color = new THREE.Color(dye || (lv === 2 ? 0x010101 : 0x030405)); t.opacity = lv === 2 ? .93 : .8; t.transparent = true; tintCache.set(k, t); }
	return tintCache.get(k);
}

// ---------------------------------------------------------------- weapons
// type = model id, base = how it behaves (fist | melee | pistol | smg | shotgun | rifle | sniper)
// The first four keep their slots so old saves still line up.
// Guns are big purchases; a full ammo refill costs a small share of the gun's price (delivery is double).
export const ammoPrice = w => Math.round(w.price * .02);
export const WEAPONS = [
	{ name: '맨손', type: 'fist', base: 'fist', cap: 0, reserve: 0, rate: .45, dmg: 22, range: 1.6, price: 0 },
	{ name: '피스톨', type: 'pistol', base: 'pistol', cap: 12, reserve: 72, rate: .22, dmg: 34, range: 80, spread: .012, price: 15000, recoil: .05 },
	{ name: 'SMG', type: 'smg', base: 'smg', cap: 30, reserve: 150, rate: .075, dmg: 20, range: 60, spread: .03, price: 60000, auto: true, recoil: .025 },
	{ name: '펌프 샷건', type: 'shotgun', base: 'shotgun', cap: 6, reserve: 30, rate: .8, dmg: 16, pellets: 8, range: 30, spread: .09, price: 38000, recoil: .14, reloadT: 2.4 },
	// handguns
	{ name: '리볼버', type: 'revolver', base: 'pistol', cap: 6, reserve: 36, rate: .45, dmg: 58, range: 90, spread: .01, price: 30000, recoil: .11, reloadT: 2.4 },
	{ name: '매그넘 권총', type: 'heavy', base: 'pistol', cap: 7, reserve: 35, rate: .38, dmg: 64, range: 95, spread: .011, price: 50000, recoil: .13 },
	{ name: '기관권총', type: 'mp', base: 'pistol', cap: 20, reserve: 120, rate: .055, dmg: 15, range: 45, spread: .05, price: 45000, auto: true, recoil: .03 },
	// long guns
	{ name: '더블배럴 샷건', type: 'dbshotgun', base: 'shotgun', cap: 2, reserve: 24, rate: .2, dmg: 18, pellets: 10, range: 25, spread: .1, price: 28000, recoil: .18, reloadT: 2.2 },
	{ name: '자동 샷건', type: 'autoshotgun', base: 'shotgun', cap: 8, reserve: 40, rate: .26, dmg: 14, pellets: 8, range: 30, spread: .085, price: 130000, recoil: .12, reloadT: 2.2 },
	{ name: '돌격소총', type: 'rifle', base: 'rifle', cap: 30, reserve: 180, rate: .086, dmg: 30, range: 130, spread: .016, price: 120000, auto: true, recoil: .03, zoom: .8 },
	{ name: '자동소총 (목재)', type: 'ak', base: 'rifle', cap: 30, reserve: 150, rate: .1, dmg: 35, range: 120, spread: .022, price: 95000, auto: true, recoil: .042 },
	{ name: '지정사수소총', type: 'dmr', base: 'rifle', cap: 10, reserve: 60, rate: .3, dmg: 72, range: 170, spread: .006, price: 160000, recoil: .07, zoom: .45, scope: true },
	{ name: '저격소총', type: 'sniper', base: 'sniper', cap: 5, reserve: 30, rate: 1.3, dmg: 160, range: 260, spread: .002, price: 220000, recoil: .2, zoom: .25, scope: true, reloadT: 2.8 },
	{ name: '경기관총', type: 'lmg', base: 'rifle', cap: 100, reserve: 200, rate: .075, dmg: 28, range: 120, spread: .035, price: 300000, auto: true, recoil: .035, reloadT: 4.2 },
	// melee
	{ name: '나이프', type: 'knife', base: 'melee', cap: 0, reserve: 0, rate: .38, dmg: 45, range: 1.6, price: 150, blade: true },
	{ name: '마체테', type: 'machete', base: 'melee', cap: 0, reserve: 0, rate: .6, dmg: 68, range: 2.0, price: 300, blade: true },
	{ name: '야구방망이', type: 'bat', base: 'melee', cap: 0, reserve: 0, rate: .7, dmg: 52, range: 2.1, price: 200 },
	{ name: '쇠파이프', type: 'pipe', base: 'melee', cap: 0, reserve: 0, rate: .66, dmg: 46, range: 2.0, price: 80 },
	{ name: '소방 도끼', type: 'axe', base: 'melee', cap: 0, reserve: 0, rate: .9, dmg: 88, range: 2.0, price: 450, blade: true },
	{ name: '일본도', type: 'katana', base: 'melee', cap: 0, reserve: 0, rate: .55, dmg: 78, range: 2.3, price: 1400, blade: true },
	// explosives (explosives.js flies and blows them up): dmg = in the middle of the blast, blast = its radius in metres
	{ name: '수류탄', type: 'grenade', base: 'throw', proj: 'grenade', cap: 1, reserve: 5, rate: .5, reloadT: .7, dmg: 170, blast: 8, range: 45, price: 18000, desc: '던지고 3초 뒤에 터져요 · 벽에 튕겨요' },
	{ name: '화염병', type: 'molotov', base: 'throw', proj: 'molotov', cap: 1, reserve: 5, rate: .5, reloadT: .7, dmg: 30, blast: 4, range: 40, price: 12000, desc: '깨진 자리에 9초 동안 불이 나요' },
	{ name: '리모컨 폭탄', type: 'c4', base: 'throw', proj: 'c4', cap: 1, reserve: 5, rate: .5, reloadT: .6, dmg: 260, blast: 10, range: 18, price: 45000, desc: '벽·바닥·차에 붙어요 · G키(기폭 버튼)로 한꺼번에 폭파' },
	{ name: '지뢰', type: 'mine', base: 'throw', proj: 'mine', cap: 1, reserve: 5, rate: .6, reloadT: .8, dmg: 230, blast: 7, range: 2, price: 35000, desc: '발밑에 설치 · 사람이나 차가 지나가면 터져요 (나와 크루는 안전)' },
	{ name: '유탄발사기', type: 'launcher40', base: 'launcher', proj: 'shell40', cap: 6, reserve: 18, rate: .5, reloadT: 3.2, dmg: 140, blast: 7, range: 150, price: 280000, recoil: .12, desc: '6연발 · 닿으면 바로 터져요' },
	{ name: '로켓 발사기', type: 'rocket', base: 'launcher', proj: 'rocket', cap: 1, reserve: 6, rate: .8, reloadT: 2.6, dmg: 320, blast: 12, range: 400, price: 450000, recoil: .2, zoom: .7, desc: '차와 헬기를 한 방에 · 똑바로 멀리 날아가요' },
	// developer-only items (devitems.js); they never show up in shops
	{ name: '핵 발사기', type: 'nuke', base: 'launcher', proj: 'nuke', cap: 10, reserve: 90, rate: .3, auto: true, reloadT: 1, dmg: 90000, blast: 600, range: 1000, price: 0, recoil: .08, dev: true, desc: '반경 600m가 통째로 날아가요. 누르고 있으면 계속 나가요' },
	{ name: '번개총', type: 'zap', base: 'beam', beam: 'zap', cap: 0, reserve: 0, rate: .22, auto: true, dmg: 130, range: 120, price: 0, dev: true, desc: '번개가 주변으로 옮겨붙어요' },
	{ name: '중력총', type: 'gravity', base: 'beam', beam: 'gravity', cap: 0, reserve: 0, rate: .1, auto: true, dmg: 0, range: 70, price: 0, dev: true, desc: '누르고 있으면 차나 사람을 들고, 놓으면 던져요' },
	{ name: '왕뿅망치', type: 'toyhammer', base: 'melee', cap: 0, reserve: 0, rate: .55, dmg: 400, range: 3.4, price: 0, dev: true, smash: true, desc: '맞으면 하늘로 날아가요' },
	{ name: '위성 레이저', type: 'orbital', base: 'beam', beam: 'orbital', cap: 0, reserve: 0, rate: .08, auto: true, dmg: 900, range: 1200, price: 0, dev: true, desc: '누르고 있으면 조준한 곳에 하늘에서 광선이 내려와요' },
	{ name: '블랙홀 발사기', type: 'blackhole', base: 'launcher', proj: 'hole', cap: 3, reserve: 60, rate: .8, reloadT: 2, dmg: 4000, blast: 55, range: 400, price: 0, recoil: .25, dev: true, desc: '주변을 전부 빨아들인 뒤 터져요' },
	// limited editions: won in an event (xmas.js), never sold or handed out by a code; they stay in the save. New weapons go below: saves go by the place in this list
	{ name: '선물 대포', type: 'gift', base: 'launcher', proj: 'gift', cap: 12, reserve: 60, rate: .32, auto: true, reloadT: 1.7, dmg: 190, blast: 8, range: 220, price: 0, recoil: .1, limited: true, desc: '한정판 · 선물 상자가 날아가 폭죽과 함께 터져요' },
	{ name: '눈덩이', type: 'snowball', base: 'throw', proj: 'snow', cap: 1, reserve: 99, rate: .3, auto: true, reloadT: .3, dmg: 0, blast: 0, range: 45, price: 0, limited: true, season: true, desc: '맞으면 시민들이 눈싸움을 받아 줘요' },
	// not a weapon at all: throws the player's own money (gestures.js). cash: sold at the convenience store, needs no ammunition, frightens nobody
	{ name: '응애(BaBy) 머니건', type: 'moneygun', base: 'pistol', cash: true, cap: 0, reserve: 0, rate: .05, auto: true, dmg: 0, range: 45, price: 30000, desc: '누르고 있으면 내 돈이 45m까지 날아가요 · R로 세기 바꾸기' },
];
// one hand holds it: no left hand on the barrel
export const oneHanded = base => base === 'pistol' || base === 'melee' || base === 'throw';
const bar = (p, mat, r, len, z, y = 0, x = 0, seg = 16) => p.add(mat, cyl(r, r, len, seg), [x, y, z], [Math.PI / 2, 0, 0]);
function magTube(p, z, y) { p.on('mag', [0, .0, z], q => q.add('gunmetal', rbox(.026, .2, .045, .006), [0, y, z], [.18, 0, 0])); }
const pistolMag = (p, z, w = .022, l = .11, tilt = .25) => p.on('mag', [0, -.04, z], q => { q.add('gunmetal', rbox(w, l, .034, .004), [0, -.04, z], [tilt, 0, 0]); q.add('brass', cyl(.0045, .0045, .02, 8), [0, -.04 + l * .5, z + l * .12], [Math.PI / 2, 0, 0]); q.add('gunBlack', rbox(w + .006, .012, .044, .004), [0, -.04 - l * .5, z - l * .12], [tilt, 0, 0]); }, true);
function pistolGrip(p, mat = 'polymer', z = -.05, y = -.06) {
	p.add(mat, rbox(.034, .12, .05, .01), [0, y, z], [-.25, 0, 0]);
	p.add('gunBlack', new THREE.TorusGeometry(.02, .004, 6, 16, Math.PI), [0, y + .055, z + .065], [0, Math.PI / 2, Math.PI]);
	p.add('gunBlack', box(.004, .018, .004), [0, y + .05, z + .058], [.3, 0, 0]);
}
function rail(p, z0, z1, y) { const n = Math.round((z1 - z0) / .021); p.add('gunBlack', box(.028, .012, z1 - z0), [0, y, (z0 + z1) / 2]); for (let i = 0; i < n; i++) p.add('gunmetal', box(.032, .007, .008), [0, y + .009, z0 + i * .021]); }
function scope(p, z, y, len = .3, r = .022) {
	bar(p, 'gunBlack', r, len, z, y);
	p.add('gunBlack', cyl(r * 1.45, r, .07, 18), [0, y, z + len / 2 + .02], [Math.PI / 2, 0, 0]);
	p.add('gunBlack', cyl(r, r * 1.3, .06, 18), [0, y, z - len / 2 - .02], [-Math.PI / 2, 0, 0]);
	p.add('lens', cyl(r * 1.35, r * 1.35, .004, 18), [0, y, z + len / 2 + .056], [Math.PI / 2, 0, 0]);
	p.add('gunBlack', cyl(.012, .012, .03, 10), [0, y + r + .012, z]);
	p.add('gunBlack', cyl(.012, .012, .03, 10), [r + .012, y, z], [0, 0, Math.PI / 2]);
	for (const dz of [-.08, .08]) p.add('gunBlack', box(.024, .03, .02), [0, y - r - .012, z + dz]);
}
function bladeShape(pts) {
	const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
	const g = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0015, bevelSegments: 1 });
	g.translate(0, 0, -.002); g.rotateY(-Math.PI / 2); // shape x -> +z (forward), shape y -> +y
	return g;
}

const SIGHT = { pistol: .066, smg: .1, shotgun: .052, revolver: .07, heavy: .08, mp: .07, dbshotgun: .062, autoshotgun: .115, rifle: .105, ak: .097, lmg: .105, dmr: .135, sniper: .125 };
// measured on the downloaded models (tools/guns): muzzle, the line of sight, what a sight stands on (rail), the underside for a foregrip [y, z], where a
// magazine ends [y, z, tilt], and what the moving parts turn round. scope: this one always carries a telescope
export const REAL = {
	rifle: { muzzle: [0, .062, .63], sight: .13, rail: .096, under: [.034, .3], ext: [-.142, .14, -.26] },
	ak: { muzzle: [0, .042, .615], sight: .091, rail: .087, under: [.02, .3], ext: [-.165, .205, -.6], pivot: { mag: [0, .01, .17] } },
	smg: { muzzle: [0, .058, .352], sight: .117, rail: .102, under: [.03, .23], ext: [-.145, .15, -.42] },
	mp: { muzzle: [0, .048, .205], sight: .088, rail: .088, under: [.03, .12], ext: [-.1, .085, -.6] },
	heavy: { muzzle: [0, .031, .167], sight: .048, rail: .042, under: [-.01, .12], ext: [-.12, -.06, .27] },
	revolver: { muzzle: [0, .051, .12], sight: .067, rail: .064, under: [0, .07] },
	lmg: { muzzle: [0, .082, .752], sight: .143, rail: .115, under: [-.006, .32], ext: [-.13, .115, 0], pivot: { cover: [0, .1, .16] } },
	dmr: { muzzle: [0, .058, .77], sight: .142, rail: .142, under: [.008, .33], ext: [-.128, .15, -.14], scope: [.02, .142, .3, .02] },
	shotgun: { muzzle: [0, .025, .684], sight: .046, rail: .04, under: [-.03, .37] },
	dbshotgun: { muzzle: [0, .03, .512], sight: .056, rail: .047, under: [-.03, .36], pivot: { barrels: [0, -.015, .21] } },
	autoshotgun: { muzzle: [0, .051, .6], sight: .078, rail: .072, under: [-.016, .46], ext: [-.106, .19, -.3] },
	rocket: { muzzle: [0, .068, .5], sight: .15 },
};
export function gunScope(type) { const a = REAL[type]?.scope; if (!a) return null; const q = new Parts(), m = mats(), G = new THREE.Group(); scope(q, ...a); const geos = q.build(); for (const k in geos) G.add(new THREE.Mesh(geos[k], m[k])); return G; }
// moving: magazine, slide, bolt, pump, cylinder ... become groups of their own (userData.parts), which gunplay.js moves.
// Guns nobody reloads on screen leave it out and stay one piece.
export function makeGun(type, moving = false) { const key = type + moving, was = share; if (!shares.has(key)) shares.set(key, []); share = shares.get(key); share.n = 0; try { return buildGun(type, moving); } finally { share = was; } }
function buildGun(type, moving) {
	const m = mats();
	const p = new Parts(), loose = {};
	// a part that can move, turning round pivot; hidden: sits inside the gun and only shows once it is out
	p.on = (name, pivot, fn, hidden = false) => { if (!moving) { if (!hidden) fn(p); return; } const L = loose[name] ||= { q: new Parts(), pivot, hidden }; fn(L.q); };
	let muzzle = [0, 0, 0];
	if (type === 'pistol') {
		p.on('slide', [0, .045, .03], p => {
		p.add('gunmetal', rbox(.032, .036, .19, .006), [0, .045, .03]);            // slide
		for (let i = 0; i < 7; i++) p.add('gunBlack', box(.034, .028, .004), [0, .045, -.045 + i * .008]); // serrations
		p.add('gunBlack', box(.008, .006, .012), [0, .066, .115]);                  // front sight
		p.add('gunBlack', box(.026, .008, .012), [0, .067, -.055]);                  // rear sight
		});
		p.add('gunBlack', cyl(.009, .009, .02, 12), [0, .048, .13], [Math.PI / 2, 0, 0]); // barrel
		p.add('polymer', rbox(.03, .03, .15, .006), [0, .015, .035]);               // frame
		p.add('polymer', rbox(.03, .11, .05, .01), [0, -.03, -.025], [-.25, 0, 0]);   // grip
		for (let i = 0; i < 6; i++) p.add('gunBlack', box(.032, .004, .04), [0, -.08 + i * .014, -.035 - i * .003], [-.25, 0, 0]);
		p.add('polymer', new THREE.TorusGeometry(.018, .004, 6, 16, Math.PI), [0, -.002, .02], [0, Math.PI / 2, Math.PI]);
		p.add('gunBlack', box(.004, .018, .004), [0, -.004, .012], [.3, 0, 0]);    // trigger
		pistolMag(p, -.03);
		muzzle = [0, .048, .145];
	} else if (type === 'smg') {
		p.add('gunmetal', rbox(.045, .06, .3, .008), [0, .03, 0]);
		p.add('gunBlack', box(.03, .02, .26), [0, .07, 0]);                         // rail
		for (let i = 0; i < 12; i++) p.add('gunmetal', box(.034, .008, .008), [0, .082, -.12 + i * .021]);
		p.add('gunBlack', rbox(.03, .045, .03, .006), [0, .1, -.08]);                // rear sight
		p.add('gunBlack', rbox(.02, .04, .02, .005), [0, .1, .11]);                  // front sight
		p.add('gunmetal', cyl(.022, .022, .16, 16), [0, .03, .22], [Math.PI / 2, 0, 0]); // shroud
		for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.add('gunBlack', cyl(.006, .006, .01, 8), [s * .022, .03, .17 + i * .025], [0, 0, Math.PI / 2]);
		p.add('gunBlack', cyl(.012, .012, .05, 12), [0, .03, .32], [Math.PI / 2, 0, 0]);
		p.add('polymer', rbox(.035, .12, .05, .01), [0, -.06, -.05], [-.25, 0, 0]);   // grip
		p.on('mag', [0, -.01, .07], p => p.add('gunmetal', rbox(.025, .2, .04, .006), [0, -.1, .07], [.12, 0, 0]));   // magazine
		p.add('polymer', rbox(.03, .08, .035, .01), [0, -.04, .17]);                 // foregrip
		p.add('polymer', new THREE.TorusGeometry(.022, .005, 6, 16, Math.PI), [0, -.005, .015], [0, Math.PI / 2, Math.PI]);
		// folding wire stock
		p.add('gunBlack', cyl(.006, .006, .22, 8), [.02, .03, -.26], [Math.PI / 2, 0, 0]);
		p.add('gunBlack', cyl(.006, .006, .22, 8), [-.02, .03, -.26], [Math.PI / 2, 0, 0]);
		p.add('polymer', rbox(.05, .1, .025, .008), [0, .0, -.37]);
		p.on('bolt', [.025, .05, -.02], p => p.add('gunBlack', box(.016, .014, .018), [.029, .05, .02]));                  // charging handle
		muzzle = [0, .03, .35];
	} else if (type === 'shotgun') {
		p.add('gunmetal', cyl(.014, .014, .62, 16), [0, .045, .32], [Math.PI / 2, 0, 0]); // barrel
		p.add('gunmetal', cyl(.016, .016, .5, 16), [0, .012, .27], [Math.PI / 2, 0, 0]);  // tube mag
		p.on('pump', [0, .02, .26], p => {
		p.add('gunWood', rbox(.05, .05, .22, .015), [0, .02, .26]);                  // pump
		for (let i = 0; i < 8; i++) p.add('gunBlack', box(.054, .004, .012), [0, .02, .17 + i * .025]);
		});
		p.add('gunmetal', rbox(.048, .07, .22, .01), [0, .03, -.02]);                // receiver
		p.add('brass', rbox(.002, .02, .05, .002), [.025, .04, .0]);                // ejection port detail
		p.add('chrome', sph(.006), [0, .052, .63]);                                   // bead sight
		p.add('gunWood', extrudeStock(), [0, 0, 0]);
		p.add('gunBlack', new THREE.TorusGeometry(.02, .004, 6, 16, Math.PI), [0, -.012, -.02], [0, Math.PI / 2, Math.PI]);
		p.add('gunBlack', rbox(.052, .09, .02, .006), [0, -.01, -.42]);             // recoil pad
		muzzle = [0, .045, .64];
	} else if (type === 'revolver') {
		bar(p, 'chrome', .011, .17, .13, .05, 0, 14);                                   // barrel
		p.add('chrome', box(.012, .014, .17), [0, .064, .13]);                         // rib
		p.on('cyl', [0, .035, .02], p => {
		p.add('chrome', cyl(.026, .026, .045, 24), [0, .035, .02], [Math.PI / 2, 0, 0]); // cylinder
		for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.add('gunBlack', cyl(.004, .004, .046, 8), [Math.cos(a) * .026, .035 + Math.sin(a) * .026, .02], [Math.PI / 2, 0, 0]); p.add('gunBlack', cyl(.0062, .0062, .0465, 10), [Math.cos(a + .52) * .016, .035 + Math.sin(a + .52) * .016, .02], [Math.PI / 2, 0, 0]); p.add('brass', cyl(.0055, .0055, .002, 10), [Math.cos(a + .52) * .016, .035 + Math.sin(a + .52) * .016, -.0035], [Math.PI / 2, 0, 0]); }
		});
		p.add('chrome', rbox(.03, .06, .07, .008), [0, .035, -.025]);                  // frame
		p.add('chrome', box(.008, .014, .02), [0, .072, -.05], [-.5, 0, 0]);            // hammer
		p.add('chrome', box(.006, .01, .01), [0, .074, .21]);                           // front sight
		p.add('gunWood', rbox(.034, .12, .046, .014), [0, -.03, -.06], [-.35, 0, 0]);
		p.add('gunBlack', new THREE.TorusGeometry(.017, .004, 6, 16, Math.PI), [0, .0, .0], [0, Math.PI / 2, Math.PI]);
		p.add('gunBlack', box(.004, .018, .004), [0, .002, -.004], [.3, 0, 0]);
		muzzle = [0, .05, .22];
	} else if (type === 'heavy') {
		p.on('slide', [0, .05, .05], p => {
		p.add('alu', rbox(.04, .045, .26, .006), [0, .05, .05]);                       // big slide
		for (let i = 0; i < 6; i++) p.add('gunBlack', box(.042, .036, .004), [0, .05, -.06 + i * .009]);
		for (let i = 0; i < 3; i++) p.add('gunBlack', box(.042, .01, .03), [0, .05, .12 + i * .04]); // flutes
		p.add('gunBlack', box(.008, .008, .012), [0, .077, .17]);
		p.add('gunBlack', box(.03, .01, .014), [0, .078, -.06]);
		});
		bar(p, 'gunmetal', .012, .12, .12, .05); pistolMag(p, -.045, .026, .13, -.22);
		p.add('alu', rbox(.036, .03, .17, .006), [0, .015, .03]);
		p.add('polymer', rbox(.036, .13, .055, .012), [0, -.04, -.04], [-.22, 0, 0]);
		p.add('gunBlack', new THREE.TorusGeometry(.02, .004, 6, 16, Math.PI), [0, -.002, .02], [0, Math.PI / 2, Math.PI]);
		p.add('gunBlack', box(.004, .018, .004), [0, -.004, .012], [.3, 0, 0]);
		muzzle = [0, .05, .19];
	} else if (type === 'mp') {
		p.on('slide', [0, .045, .04], p => {
		p.add('gunBlack', rbox(.036, .045, .2, .006), [0, .045, .04]);
		for (let i = 0; i < 5; i++) p.add('gunmetal', box(.038, .03, .004), [0, .045, -.04 + i * .008]);
		});
		bar(p, 'gunmetal', .014, .07, .17, .045);                                       // compensator
		p.add('polymer', rbox(.034, .03, .16, .006), [0, .012, .03]);
		p.add('polymer', rbox(.032, .11, .05, .01), [0, -.035, -.03], [-.2, 0, 0]);
		p.on('mag', [0, -.04, -.04], p => p.add('gunmetal', rbox(.026, .14, .036, .006), [0, -.11, -.045], [-.2, 0, 0])); // long magazine
		p.add('polymer', rbox(.03, .06, .025, .008), [0, -.02, .1]);                   // fold-down grip
		p.add('gunBlack', new THREE.TorusGeometry(.02, .004, 6, 16, Math.PI), [0, -.002, .02], [0, Math.PI / 2, Math.PI]);
		muzzle = [0, .045, .21];
	} else if (type === 'dbshotgun') {
		p.on('barrels', [0, .012, .05], p => {
		for (const x of [-.013, .013]) bar(p, 'gunmetal', .013, .66, .32, .045, x);
		p.add('gunmetal', box(.012, .006, .62), [0, .06, .32]);                         // rib
		p.add('gunmetal', rbox(.05, .06, .12, .01), [0, .035, -.03]);                  // action
		p.add('gunWood', rbox(.05, .035, .26, .012), [0, .022, .2]);                   // forend
		for (const x of [-.013, .013]) p.add('gunBlack', cyl(.0105, .0105, .002, 16), [x, .045, -.0108], [Math.PI / 2, 0, 0]); // open ends
		});
		p.add('gunWood', extrudeStock(), [0, 0, 0]);
		p.add('chrome', box(.006, .012, .03), [0, .075, -.06], [-.4, 0, 0]);            // top lever
		p.add('gunBlack', new THREE.TorusGeometry(.02, .004, 6, 16, Math.PI), [0, -.008, -.03], [0, Math.PI / 2, Math.PI]);
		muzzle = [0, .045, .66];
	} else if (type === 'autoshotgun') {
		bar(p, 'gunBlack', .015, .5, .3, .05);
		bar(p, 'gunBlack', .018, .4, .25, .016);
		p.add('gunBlack', rbox(.052, .08, .3, .01), [0, .035, -.02]);
		rail(p, -.15, .12, .085);
		p.add('gunBlack', rbox(.03, .05, .03, .006), [0, .11, .05]);                  // red dot
		p.add('lens', box(.022, .022, .003), [0, .115, .067]);
		p.add('polymer', rbox(.056, .06, .22, .012), [0, .03, .25]);
		pistolGrip(p, 'polymer', -.07, -.045);
		p.add('polymer', rbox(.045, .09, .26, .015), [0, .01, -.3]);                   // stock
		p.add('rubber', rbox(.05, .1, .02, .006), [0, .0, -.44]);
		p.on('bolt', [-.026, .05, .0], p => p.add('gunmetal', box(.018, .012, .016), [-.032, .05, .03]));
		muzzle = [0, .05, .56];
	} else if (type === 'rifle' || type === 'lmg' || type === 'dmr') {
		const lmg = type === 'lmg', dmr = type === 'dmr';
		const body = dmr ? 'tan' : 'gunBlack';
		p.add(body, rbox(.05, .07, .32, .008), [0, .035, 0]);                         // receiver
		rail(p, -.15, dmr ? .14 : .3, .078);
		p.add(dmr ? 'tan' : 'polymer', rbox(.06, .065, .3, .015), [0, .035, .3]);      // handguard
		for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) p.add('gunBlack', box(.004, .02, .025), [sx * .031, .035, .19 + i * .045]);
		bar(p, 'gunBlack', lmg ? .016 : .011, lmg ? .34 : dmr ? .42 : .24, lmg ? .6 : dmr ? .64 : .55, .04);
		p.add('gunBlack', cyl(.016, .016, .05, 6), [0, .04, lmg ? .78 : dmr ? .86 : .69], [Math.PI / 2, 0, 0]); // flash hider
		pistolGrip(p, 'polymer', -.07, -.035);
		p.add(dmr ? 'tan' : 'polymer', rbox(.046, .1, .24, .015), [0, .02, -.3]);      // stock
		p.add('rubber', rbox(.048, .11, .02, .006), [0, .02, -.43]);
		bar(p, 'gunBlack', .014, .18, -.18, .045);                                     // buffer tube
		if (lmg) {
			p.on('mag', [0, -.01, .04], p => {
				p.add('olive', rbox(.12, .1, .1, .02), [.02, -.06, .04]);                  // ammo box
				for (let i = 0; i < 6; i++) p.add('brass', cyl(.005, .005, .055, 8), [.062 - Math.max(0, i - 3) * .012, -.005 + Math.min(i, 3) * .018 + Math.max(0, i - 3) * .006, .05], [Math.PI / 2, 0, 0]); // belt
			});
			p.on('cover', [0, .085, .12], p => p.add('gunBlack', rbox(.06, .03, .2, .01), [0, .095, .02]));                // feed cover
			for (const sx of [-1, 1]) p.add('gunBlack', cyl(.006, .006, .22, 8), [sx * .05, -.06, .65], [-.3 * sx, 0, sx * .35]); // bipod
			p.add('gunBlack', cyl(.012, .012, .1, 10), [0, .085, .3], [0, 0, Math.PI / 2]); // carry handle
		} else magTube(p, .07, -.07);
		if (dmr) scope(p, .0, .135, .32, .022);
		else { p.add('gunBlack', rbox(.03, .045, .04, .006), [0, .105, -.1]); p.add('gunBlack', rbox(.02, .05, .02, .005), [0, .105, .4]); }
		p.on('bolt', [-.028, .05, -.03], p => p.add('gunBlack', box(.016, .014, .02), [-.032, .05, -.02]));
		muzzle = [0, .04, lmg ? .81 : dmr ? .89 : .72];
	} else if (type === 'ak') {
		p.add('gunmetal', rbox(.05, .07, .36, .008), [0, .035, .0]);
		p.add('gunmetal', box(.046, .012, .3), [0, .076, .0]);                         // dust cover
		p.add('gunWood', rbox(.058, .06, .22, .014), [0, .03, .28]);                  // lower handguard
		p.add('gunWood', rbox(.04, .03, .16, .01), [0, .075, .26]);                   // upper handguard
		bar(p, 'gunmetal', .011, .26, .52, .04);
		bar(p, 'gunmetal', .013, .22, .38, .075);                                       // gas tube
		p.add('gunBlack', rbox(.02, .05, .02, .004), [0, .095, .6]);                  // front sight
		p.add('gunBlack', cyl(.015, .015, .05, 8), [0, .04, .66], [Math.PI / 2, 0, 0]);
		p.on('mag', [0, -.0, .08], p => { for (let i = 0; i < 6; i++) p.add('gunmetal', rbox(.027, .046, .05, .005), [0, -.012 - i * .034, .068 + i * i * .0042], [-.06 - i * .085, 0, 0]); }); // curved mag
		p.add('gunWood', rbox(.034, .11, .045, .01), [0, -.05, -.11], [-.3, 0, 0]);
		p.add('gunBlack', new THREE.TorusGeometry(.02, .004, 6, 16, Math.PI), [0, -.005, -.07], [0, Math.PI / 2, Math.PI]);
		p.add('gunWood', extrudeStock(), [0, -.01, .03]);
		p.on('bolt', [-.03, .05, .06], p => p.add('gunmetal', box(.02, .012, .02), [-.034, .055, .06]));
		muzzle = [0, .04, .69];
	} else if (type === 'sniper') {
		bar(p, 'gunBlack', .013, .62, .5, .05);
		p.add('gunBlack', cyl(.02, .02, .07, 12), [0, .05, .83], [Math.PI / 2, 0, 0]); // muzzle brake
		p.add('gunmetal', rbox(.05, .06, .3, .01), [0, .05, .0]);                    // action
		p.on('bolt', [0, .06, -.05], p => { p.add('chrome', cyl(.006, .006, .05, 8), [-.045, .045, -.05], [0, 0, 2.2]); p.add('chrome', sph(.011), [-.066, .03, -.05]); p.add('chrome', cyl(.011, .011, .1, 12), [0, .06, -.02], [Math.PI / 2, 0, 0]); }); // bolt
		p.add('olive', rbox(.07, .08, .5, .02), [0, .01, .18]);                       // stock fore
		p.add('olive', rbox(.06, .13, .3, .02), [0, -.01, -.3]);                       // butt
		p.add('olive', rbox(.04, .12, .06, .012), [0, -.06, -.12], [-.3, 0, 0]);       // grip
		p.add('rubber', rbox(.062, .14, .02, .006), [0, -.01, -.46]);
		p.add('gunBlack', new THREE.TorusGeometry(.02, .004, 6, 16, Math.PI), [0, -.035, -.06], [0, Math.PI / 2, Math.PI]);
		magTube(p, .02, -.05);
		scope(p, -.02, .125, .36, .025);
		for (const sx of [-1, 1]) p.add('gunBlack', cyl(.006, .006, .2, 8), [sx * .04, -.07, .48], [-.3 * sx, 0, sx * .35]);
		muzzle = [0, .05, .87];
	} else if (type === 'knife') {
		p.add('blade', bladeShape([[0, .0], [.14, .004], [.17, .02], [.13, .03], [0, .026]]), [0, -.012, .045]);
		p.add('edge', box(.0015, .003, .13), [0, -.011, .11]);
		p.add('gunBlack', box(.03, .012, .012), [0, .0, .04]);                          // guard
		p.add('polymer', rbox(.024, .03, .11, .01), [0, .0, -.02]);
		muzzle = [0, 0, .2];
	} else if (type === 'machete') {
		p.add('blade', bladeShape([[0, -.012], [.36, -.022], [.45, .0], [.44, .04], [.3, .03], [0, .022]]), [0, -.006, .05]);
		p.add('edge', box(.0015, .003, .4), [0, -.022, .26]);
		p.add('leather', rbox(.028, .034, .13, .012), [0, .0, -.02]);
		for (let i = 0; i < 3; i++) p.add('brass', cyl(.004, .004, .03, 8), [0, .0, -.06 + i * .04], [0, 0, Math.PI / 2]);
		muzzle = [0, 0, .5];
	} else if (type === 'bat') {
		p.add('gunWood', cyl(.034, .014, .62, 18), [0, 0, .26], [Math.PI / 2, 0, 0]);
		p.add('gunWood', sph(.034), [0, 0, .57]);
		p.add('rubber', cyl(.016, .016, .14, 12), [0, 0, -.06], [Math.PI / 2, 0, 0]);  // grip tape
		p.add('gunWood', cyl(.024, .024, .014, 14), [0, 0, -.135], [Math.PI / 2, 0, 0]); // knob
		muzzle = [0, 0, .6];
	} else if (type === 'pipe') {
		bar(p, 'poleMetal', .016, .7, .25, 0, 0, 12);
		p.add('poleMetal', cyl(.022, .022, .05, 12), [0, 0, .58], [Math.PI / 2, 0, 0]); // coupling
		p.add('rubber', cyl(.019, .019, .1, 12), [0, 0, -.05], [Math.PI / 2, 0, 0]);
		muzzle = [0, 0, .6];
	} else if (type === 'axe') {
		p.add('gunWood', cyl(.017, .02, .72, 12), [0, 0, .24], [Math.PI / 2, 0, 0]);
		p.add('redPaint', rbox(.03, .07, .06, .008), [0, .0, .56]);
		p.add('redPaint', bladeShape([[0, -.03], [.0, .03], [.16, .09], [.18, .0], [.16, -.09]]).rotateX(-Math.PI / 2), [0, .02, .56]);
		p.add('edge', box(.004, .17, .006), [0, .2, .56]);
		p.add('redPaint', bladeShape([[0, -.02], [0, .02], [.1, .006], [.1, -.006]]).rotateX(Math.PI / 2), [0, -.02, .56]); // pick
		muzzle = [0, 0, .6];
	} else if (type === 'katana') {
		p.add('edge', bladeShape([[0, -.014], [.64, -.012], [.7, .0], [.66, .012], [0, .014]]), [0, .0, .09]);
		p.add('gunBlack', cyl(.038, .038, .008, 10), [0, 0, .085], [Math.PI / 2, 0, 0]); // tsuba
		p.add('brass', cyl(.016, .016, .025, 10), [0, 0, .1], [Math.PI / 2, 0, 0]);
		p.add('leather', rbox(.03, .036, .24, .012), [0, 0, -.04]);
		for (let i = 0; i < 7; i++) p.add('trim', box(.034, .04, .006), [0, 0, -.14 + i * .03], [0, 0, .7]);
		muzzle = [0, 0, .8];
	} else if (BOOM_MODELS[type]) {
		muzzle = BOOM_MODELS[type](p, { plane: (w, h) => new THREE.PlaneGeometry(w, h), box, rbox, cyl, sph, bar, pistolGrip, ring: (r, t) => new THREE.TorusGeometry(r, t, 8, 20) });
	} else {
		return null;
	}
	const real = REAL[type]; if (real) muzzle = real.muzzle;
	const geos = p.build();
	const g = new THREE.Group();
	for (const k in geos) { const mesh = new THREE.Mesh(geos[k], m[k]); mesh.castShadow = true; g.add(mesh); }
	const mz = new THREE.Object3D(); mz.position.set(...muzzle); g.add(mz);
	g.userData.muzzle = mz;
	if (moving) {
		const parts = g.userData.parts = {};
		for (const name in loose) {
			const { q, pivot, hidden } = loose[name], G = parts[name] = new THREE.Group(), geos = q.build(); G.position.set(...pivot); G.userData = { home: G.position.clone(), hidden };
			for (const k in geos) { geos[k].translate(-pivot[0], -pivot[1], -pivot[2]); const mesh = new THREE.Mesh(geos[k], m[k]); mesh.castShadow = true; G.add(mesh); }
			G.visible = !hidden; g.add(G);
		}
	}
	g.userData.sight = real?.sight ?? SIGHT[type] ?? .07;
	if (SIGHT[type] != null) g.userData.att = gunAttachments(g, muzzle, real?.rail ?? SIGHT[type], m, real);
	const mag = g.userData.parts?.mag; if (mag && g.userData.att && !mag.userData.hidden) { const e = g.userData.att.ext; mag.add(e); e.position.copy(mag.position).negate(); } // the longer magazine comes out as well
	return g;
}
// weapon parts (hidden until bought): suppressor, extended mag, foregrip, laser, 4x scope, red dot
function gunAttachments(g, muzzle, sight, m, real) {
	const [, my, mzz] = muzzle, long = mzz > .3, out = {};
	const grp = (k, build) => { const q = new Parts(); build(q); const geos = q.build(), G = new THREE.Group(); for (const key in geos) G.add(new THREE.Mesh(geos[key], m[key])); G.visible = false; g.add(G); out[k] = G; };
	grp('sup', q => { const L = long ? .2 : .14, r = long ? .019 : .016; q.add('gunBlack', cyl(r, r, L, 18), [0, my, mzz + L / 2], [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) q.add('gunmetal', cyl(r + .001, r + .001, .004, 18), [0, my, mzz + .02 + i * L * .4], [Math.PI / 2, 0, 0]); });
	grp('ext', q => { if (real) { if (!real.ext) return; const [y, z0, t] = real.ext, w = long ? .06 : .035; q.add('gunBlack', rbox(.025, w, .05, .006), [0, y - w * .3, z0], [t, 0, 0]); q.add('polymer', rbox(.029, .013, .056, .004), [0, y - w * .8 * Math.cos(t), z0 - w * .8 * Math.sin(t)], [t, 0, 0]); return; } const z = long ? mzz * .18 : .0; q.add('gunBlack', rbox(.026, long ? .09 : .06, .05, .006), [0, long ? -.17 : -.13, z - .01], [long ? .25 : -.25, 0, 0]); q.add('polymer', rbox(.03, .014, .056, .004), [0, long ? -.215 : -.165, z - .02], [long ? .25 : -.25, 0, 0]); });
	grp('grip', q => { const [y, z] = real?.under || [my - .032, long ? mzz * .55 : mzz * .7]; q.add('polymer', rbox(.026, .07, .03, .01), [0, y - .038, z]); q.add('gunBlack', box(.02, .01, .04), [0, y, z]); });
	grp('laser', q => { const z = long ? mzz * .62 : mzz * .72; q.add('polymer', rbox(.022, .024, .05, .006), [.026, my - .005, z]); q.add('redPaint', cyl(.005, .005, .004, 10), [.026, my - .005, z + .027], [Math.PI / 2, 0, 0]); });
	grp('scope', q => { const z = long ? mzz * .3 : .02, y = sight + .028; q.add('gunBlack', cyl(.016, .016, .2, 20), [0, y, z], [Math.PI / 2, 0, 0]); q.add('gunBlack', cyl(.021, .017, .05, 20), [0, y, z + .11], [Math.PI / 2, 0, 0]); q.add('gunBlack', cyl(.019, .016, .04, 20), [0, y, z - .1], [Math.PI / 2, 0, 0]); q.add('lens', cyl(.019, .019, .002, 20), [0, y, z + .136], [Math.PI / 2, 0, 0]); q.add('gunmetal', box(.012, .024, .02), [0, y - .02, z + .05]); q.add('gunmetal', box(.012, .024, .02), [0, y - .02, z - .05]); });
	grp('red', q => { const z = long ? mzz * .22 : -.02, y = sight + .016; q.add('gunBlack', rbox(.026, .03, .04, .006), [0, y, z]); q.add('lens', box(.02, .02, .002), [0, y + .004, z + .019]); });
	return out;
}

function extrudeStock() {
	const s = new THREE.Shape();
	s.moveTo(-.12, .05); s.lineTo(-.42, .03); s.lineTo(-.42, -.06); s.quadraticCurveTo(-.25, -.03, -.16, -.04); s.lineTo(-.12, -.07); s.lineTo(-.08, -.03); s.lineTo(-.1, .05);
	const g = new THREE.ExtrudeGeometry(s, { depth: .036, bevelEnabled: true, bevelThickness: .008, bevelSize: .006, bevelSegments: 3, curveSegments: 10 });
	g.translate(0, 0, -.018); g.rotateY(-Math.PI / 2);
	return g;
}

// ---------------------------------------------------------------- humans
const skinCache = new Map(), lipCache = new Map();
function lipMat(hex) { if (!lipCache.has(hex)) lipCache.set(hex, new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(.72).lerp(new THREE.Color(0x9a4a48), .35), roughness: .35 })); return lipCache.get(hex); }
function skinMat(hex) {
	if (!skinCache.has(hex)) skinCache.set(hex, new THREE.MeshPhysicalMaterial({ color: hex, roughness: .55, sheen: .4, sheenColor: new THREE.Color(0xff9a80), sheenRoughness: .6 }));
	return skinCache.get(hex);
}
const clothCache = new Map();
function clothMat(hex, rough = .85) {
	const k = hex + rough;
	if (!clothCache.has(k)) clothCache.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: rough, normalMap: T.fabric().normalMap, normalScale: new THREE.Vector2(.8, .8) }));
	return clothCache.get(k);
}
const hairMatC = new Map();
function hairMat(hex) {
	if (!hairMatC.has(hex)) hairMatC.set(hex, new THREE.MeshPhysicalMaterial({ color: hex, roughness: .45, sheen: 1, sheenColor: new THREE.Color(hex).offsetHSL(0, 0, .25), sheenRoughness: .3, side: THREE.DoubleSide }));
	return hairMatC.get(hex);
}

const HG = {};
function humanGeos() {
	if (HG.ready) return HG;
	const M = (list) => merge(list.map(([g, pos, rot, scl]) => xf(g, pos, rot, scl)));
	const caps = (r, l, cs = 8, rs = 20) => new THREE.CapsuleGeometry(r, l, cs, rs);
	const ell = (rx, ry, rz, w = 20, h = 14) => { const g = sph(1, w, h); g.scale(rx, ry, rz); return g; };
	// ---- torso (shirt): ribcage, pecs, shoulder blades, collar, placket, buttons, chest pocket
	const torso = caps(.17, .32); torso.scale(1.05, 1, .62);
	const chest = caps(.16, .12); chest.rotateZ(Math.PI / 2); chest.scale(1.2, 1, .72);
	HG.torso = M([
		[torso, [0, .2, 0]], [chest, [0, .36, 0]],
		[ell(.075, .06, .04), [-.075, .36, .085]], [ell(.075, .06, .04), [.075, .36, .085]],           // pecs
		[ell(.07, .09, .035), [-.08, .34, -.085]], [ell(.07, .09, .035), [.08, .34, -.085]],          // shoulder blades
		[ell(.085, .05, .07), [-.17, .44, 0]], [ell(.085, .05, .07), [.17, .44, 0]],                  // shoulders
		[new THREE.TorusGeometry(.075, .02, 8, 24), [0, .52, 0], [Math.PI / 2 + .25, 0, 0]],            // collar
		[box(.03, .3, .012), [0, .3, .108]],                                                           // placket
		...[0, 1, 2, 3, 4].map(i => [cyl(.007, .007, .006, 10), [0, .43 - i * .065, .116], [Math.PI / 2, 0, 0]]),
		[box(.07, .075, .008), [.075, .38, .118]], [box(.074, .014, .01), [.075, .415, .12]],            // pocket + flap
	]);
	// ---- hips (pants): pelvis, glutes, fly, back pockets
	const hips = caps(.15, .12); hips.rotateZ(Math.PI / 2); hips.scale(1, 1, .72);
	HG.hips = M([[hips, [0, 0, 0]], [ell(.085, .09, .06), [-.07, -.04, -.075]], [ell(.085, .09, .06), [.07, -.04, -.075]], [box(.012, .1, .01), [0, -.02, .108]], [box(.06, .065, .008), [-.07, -.0, -.115], [-.25, 0, 0]], [box(.06, .065, .008), [.07, -.0, -.115], [-.25, 0, 0]]]);
	HG.belt = cyl(.165, .165, .04, 24, true); HG.belt.scale(1.1, 1, .74);
	HG.buckle = rbox(.05, .035, .01, .004);
	// ---- neck (skin) with trapezius and adam's apple
	HG.neck = M([[cyl(.05, .058, .12, 16), [0, .04, 0]], [ell(.09, .035, .05), [0, -.01, -.02]], [ell(.012, .016, .012), [0, .05, .045]]]);
	// ---- head (skin): skull, jaw, cheekbones, chin, nose, nostrils, ears, eyelids, lips
	const skull = sph(.112, 36, 26); skull.scale(.92, 1.12, 1);
	const ear = (s) => [[ell(.012, .03, .022), [s * .104, 0, 0]], [new THREE.TorusGeometry(.02, .006, 6, 14, Math.PI * 1.4), [s * .108, .002, 0], [0, s * Math.PI / 2, 0]]];
	HG.head = M([
		[skull, [0, 0, 0]], [ell(.086, .062, .09, 24, 14), [0, -.05, .015]], [ell(.03, .026, .026), [0, -.088, .072]],        // jaw, chin
		[ell(.028, .02, .022), [-.055, -.012, .078]], [ell(.028, .02, .022), [.055, -.012, .078]],                             // cheekbones
		[box(.018, .05, .03), [0, .005, .1], [-.25, 0, 0]], [ell(.02, .016, .02), [0, -.022, .118]],                          // nose bridge + tip
		[ell(.011, .009, .011), [-.013, -.028, .11]], [ell(.011, .009, .011), [.013, -.028, .11]],                             // nostrils
		...ear(-1), ...ear(1),
		[ell(.021, .006, .01), [-.038, .039, .097]], [ell(.021, .006, .01), [.038, .039, .097]],                                 // upper lids
		[ell(.042, .02, .03), [0, .062, .085]],                                                                                 // brow ridge
	]);
	HG.eyes = M([[sph(.016, 14, 10), [-.038, .02, .093]], [sph(.016, 14, 10), [.038, .02, .093]]]);
	HG.iris = M([[cyl(.008, .008, .003, 14), [-.038, .02, .1095], [Math.PI / 2, 0, 0]], [cyl(.008, .008, .003, 14), [.038, .02, .1095], [Math.PI / 2, 0, 0]]]);
	HG.brows = M([[rbox(.042, .009, .012, .003), [-.04, .052, .102], [0, 0, .1]], [rbox(.042, .009, .012, .003), [.04, .052, .102], [0, 0, -.1]]]);
	HG.lips = M([[ell(.026, .007, .012), [0, -.05, .1]], [ell(.024, .008, .011), [0, -.062, .098]]]);
	HG.hairTop = new THREE.SphereGeometry(.122, 28, 16, 0, Math.PI * 2, 0, Math.PI * .55).rotateX(-.16); // stops above the ears: the face and its outline stay open HG.hairTop.scale(.95, 1.12, 1.05);
	// long hair: a curtain falling behind the head to the shoulders, broken into locks, with a strand on each side framing the face.
	// (it used to be one capsule round the back of the head and the neck, which from a distance read as a head scarf)
	const curtain = new THREE.CylinderGeometry(.12, .14, .36, 26, 1, true, Math.PI * .55, Math.PI * .9); curtain.scale(1, 1, .92);
	HG.hairLong = M([
		[curtain, [0, -.13, -.01]],
		...[-3, -2, -1, 0, 1, 2, 3].map(i => { const a = Math.PI + i * .3, r = .13; return [caps(.017, .22 + (i & 1) * .05, 4, 8), [Math.sin(a) * r, -.17 - (i & 1) * .025, Math.cos(a) * r * .9], [.08 * Math.cos(a), 0, -.08 * Math.sin(a)]]; }),
		[ell(.124, .1, .108), [0, .0, -.035]], [ell(.11, .06, .1), [0, -.07, -.03]],
		[ell(.026, .13, .02), [-.09, -.13, .035], [0, 0, .07]], [ell(.026, .13, .02), [.09, -.13, .035], [0, 0, -.07]],
	]);
	// ---- arms: deltoid/bicep bulge, sleeve hem, tapered forearm, detailed hand with fingers
	const ua = caps(.05, .22); ua.translate(0, -.15, 0);
	HG.upperArm = M([[ua], [ell(.058, .075, .055), [0, -.06, 0]], [ell(.045, .06, .045), [0, -.16, .015]], [new THREE.TorusGeometry(.053, .008, 6, 18), [0, -.2, 0], [Math.PI / 2, 0, 0]]]);
	const fa = new THREE.CylinderGeometry(.046, .034, .24, 16); fa.translate(0, -.12, 0);
	HG.foreArm = M([[fa], [sph(.046, 14, 10), [0, 0, 0]], [ell(.05, .07, .045), [0, -.06, .005]], [sph(.034, 12, 8), [0, -.24, 0]]]);
	const fingers = [];
	for (let f = 0; f < 4; f++) {
		const x = -.024 + f * .016, len = [.022, .026, .024, .019][f];
		for (let k = 0; k < 3; k++) fingers.push([caps(.0075, len * (1 - k * .2), 3, 8), [x, -.105 - k * len * 1.05, .002]]);
		fingers.push([sph(.009, 8, 6), [x, -.098, .006]]); // knuckle
	}
	HG.hand = M([[new RoundedBoxGeometry(.065, .09, .03, 2, .012), [0, -.05, 0]], ...fingers]);
	HG.thumb = M([[caps(.01, .025, 3, 8), [0, 0, 0]], [caps(.009, .02, 3, 8), [0, -.03, .008], [.3, 0, 0]]]);
	// ---- legs: thigh with quad and knee, shin with calf, cuffs
	const th = caps(.075, .34); th.translate(0, -.22, 0);
	HG.thigh = M([[th], [ell(.075, .14, .065), [0, -.2, .02]], [ell(.05, .04, .04), [0, -.42, .045]]]);
	const sh = caps(.058, .34); sh.translate(0, -.21, 0);
	HG.shin = M([[sh], [ell(.06, .11, .06), [0, -.12, -.025]], [new THREE.TorusGeometry(.062, .01, 6, 18), [0, -.4, 0], [Math.PI / 2, 0, 0]]]);
	// ---- shoes: upper, toe cap, heel counter, tongue, laces
	HG.shoe = M([[new RoundedBoxGeometry(.1, .08, .26, 2, .035), [0, -.03, .05]], [ell(.05, .035, .05), [0, -.035, .16]], [rbox(.095, .06, .05, .015), [0, -.03, -.065]], [rbox(.05, .03, .09, .01), [0, .015, .09], [-.3, 0, 0]], ...[0, 1, 2, 3].map(i => [box(.055, .006, .006), [0, .02 - i * .008, .06 + i * .022], [-.3, 0, 0]])]);
	HG.sole = M([[box(.105, .02, .265), [0, -.07, .05]], [box(.1, .028, .06), [0, -.064, -.06]]]);
	HG.collar = new THREE.TorusGeometry(.075, .018, 6, 16); HG.collar.rotateX(Math.PI / 2);
	HG.cap = new THREE.SphereGeometry(.125, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5); HG.cap.scale(.98, .8, 1.05);
	HG.brim = cyl(.12, .12, .012, 24); HG.brim.scale(.8, 1, 1.1);
	HG.ready = true;
	return HG;
}

// seated car occupant: cheap merged body (one mesh per material) for drivers/passengers in traffic
let OCC = null;
function occGeos() {
	if (OCC) return OCC;
	const P = (geo, pos = [0, 0, 0], rot, scl) => { const g = geo.clone(); const m = new THREE.Matrix4().compose(new Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new Vector3(...(scl || [1, 1, 1]))); g.applyMatrix4(m); return g; };
	const M = a => mergeGeometries(a.map(g => g.index ? g.toNonIndexed() : g).map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
	const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
	const shirt = M([
		P(cap(.17, .34), [0, .42, -.02], [-.08, 0, 0], [1.05, 1, .72]), // torso
		P(cap(.055, .22), [.22, .4, .07], [-1.1, 0, .12]), P(cap(.055, .22), [-.22, .4, .07], [-1.1, 0, -.12]), // upper arms
		P(cap(.045, .2), [.17, .33, .28], [-1.35, 0, .5]), P(cap(.045, .2), [-.17, .33, .28], [-1.35, 0, -.5]), // forearms to wheel
	]);
	const pants = M([P(cap(.08, .34), [.1, .12, .2], [-1.45, 0, 0]), P(cap(.08, .34), [-.1, .12, .2], [-1.45, 0, 0]), P(cap(.12, .14), [0, .14, -.04], [0, 0, Math.PI / 2], [1, 1, .9])]);
	const skin = M([P(new THREE.SphereGeometry(.105, 16, 12), [0, .8, .0], 0, [.9, 1.12, 1]), P(cap(.045, .06), [0, .69, -.01]), P(new THREE.SphereGeometry(.045, 8, 6), [.13, .3, .4]), P(new THREE.SphereGeometry(.045, 8, 6), [-.13, .3, .4])]);
	const hair = M([P(new THREE.SphereGeometry(.112, 16, 10, 0, Math.PI * 2, 0, Math.PI * .55), [0, .82, -.012], [-.35, 0, 0], [.93, 1.1, 1.04])]);
	return OCC = { shirt, pants, skin, hair };
}
// where the driver's figure goes on a vehicle
export const riderAt = ({ seat: [x, y, z] }, V) => V.bike ? [0, y - .38, z + .05] : [x, y - .05, z];
export function makeOccupant(look = {}) {
	const G = occGeos(), g = new THREE.Group();
	for (const [k, mat] of [['shirt', clothMat(look.shirt || SHIRTS[0])], ['pants', clothMat(look.pants || PANTS[0], .9)], ['skin', skinMat(look.skin || SKINS[1])], ['hair', hairMat(look.hair || HAIRS[0])]]) {
		const m = new THREE.Mesh(G[k], mat); m.castShadow = false; g.add(m);
	}
	g.userData.occ = true;
	return g;
}

export const SKINS = ['#f1c6a4', '#dba985', '#b98058', '#8e5a43', '#684638'];
export const HAIRS = ['#2e2019', '#55352c', '#92513a', '#b88b4d', '#c6c5c3']; // the darkest is a deep brown, not blue-black
export const SHIRTS = ['#31596b', '#bf653f', '#283542', '#637b47', '#a54948', '#644c82', '#d7c9b1'];
export const PANTS = ['#252c39', '#414e60', '#514c46', '#273c32', '#666563'];

const shoeMats = {}; let eyes = null; // the same for everybody
export function makeHuman(look = {}) {
	const G = humanGeos(), m = mats();
	const skin = skinMat(look.skin || SKINS[1]);
	const shirt = clothMat(look.shirt || SHIRTS[0]);
	const pants = clothMat(look.pants || PANTS[0], .9);
	const shoes = shoeMats[look.shoes || '#2b2421'] ||= new THREE.MeshPhysicalMaterial({ color: look.shoes || '#2b2421', roughness: .35, clearcoat: .6 });
	const hair = hairMat(look.hair || HAIRS[0]);
	eyes ||= [new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: .1 }), new THREE.MeshPhysicalMaterial({ color: 0x1e1410, roughness: .05, clearcoat: 1 })];
	const [eyeW, eyeD] = eyes;
	let mk = (geo, mat, parent, pos = [0, 0, 0], rot, scl) => {
		const o = new THREE.Mesh(geo, mat); o.position.set(...pos); if (rot) o.rotation.set(...rot); if (scl) o.scale.set(...scl);
		o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
	};
	const root = new THREE.Group(), det = [], all = [];
	const mk0 = mk, mkD = (...a) => { const o = mk0(...a); det.push(o); return o; };
	mk = (...a) => { const o = mk0(...a); all.push(o); return o; };
	const hips = new THREE.Group(); hips.position.y = .98; root.add(hips);
	mk(G.hips, pants, hips, [0, 0, 0]);
	mkD(G.belt, m.trim, hips, [0, .07, 0]);
	mkD(G.buckle, m.chrome, hips, [0, .07, .115]);
	const spine = new THREE.Group(); spine.position.y = .08; hips.add(spine);
	const torso = mk(G.torso, shirt, spine);
	if (look.jacket) mk(G.collar, clothMat(look.jacket), spine, [0, .52, 0]);
	const neck = new THREE.Group(); neck.position.y = .52; spine.add(neck);
	mk(G.neck, skin, neck, [0, 0, 0]);
	const head = new THREE.Group(); head.position.y = .17; neck.add(head);
	mk(G.head, skin, head);
	mkD(G.eyes, eyeW, head);
	mkD(G.iris, eyeD, head);
	mkD(G.brows, hair, head);
	mkD(G.lips, lipMat(look.skin || SKINS[1]), head);
	if (look.hat === 'cap') { mk(G.cap, clothMat(look.hatColor || '#b03030'), head, [0, .03, 0]); mk(G.brim, clothMat(look.hatColor || '#b03030'), head, [0, .035, .09], [-.12, 0, 0]); }
	else mk(G.hairTop, hair, head, [0, .02, -.018], [-.5, 0, 0]);
	if (look.longHair) mk(G.hairLong, hair, head, [0, -.08, -.06]);
	const limbs = {};
	for (const s of [-1, 1]) {
		const side = s < 0 ? 'L' : 'R';
		const sh = new THREE.Group(); sh.position.set(s * .22, .44, 0); spine.add(sh);
		mk(G.upperArm, shirt, sh, [0, 0, 0]);
		const el = new THREE.Group(); el.position.y = -.3; sh.add(el);
		mk(G.foreArm, look.short ? skin : shirt, el);
		const hand = new THREE.Group(); hand.position.y = -.28; el.add(hand);
		mk(G.hand, skin, hand);
		mkD(G.thumb, skin, hand, [s * -.035, -.035, .02], [.4, 0, s * .4]);
		const hp = new THREE.Group(); hp.position.set(s * .095, -.05, 0); hips.add(hp);
		mk(G.thigh, pants, hp);
		const kn = new THREE.Group(); kn.position.y = -.44; hp.add(kn);
		mk(G.shin, pants, kn);
		const ft = new THREE.Group(); ft.position.y = -.43; kn.add(ft);
		mk(G.shoe, shoes, ft); mkD(G.sole, m.rubber, ft);
		limbs['sh' + side] = sh; limbs['el' + side] = el; limbs['hand' + side] = hand;
		limbs['hip' + side] = hp; limbs['knee' + side] = kn; limbs['foot' + side] = ft;
	}
	root.userData = { look, torso, hips, spine, neck, head, ...limbs, det, all, lodD: 1, lodS: 1 };
	return root;
}

// pose: t walk phase, k walk amount 0..1, run 0..1, aim 0..1, sit
export function poseHuman(h, s) {
	const u = h.userData; if (s.kay) s = { ...s, sit: true, aim: 0 }; u.ps = s; // in a kayak (kayak.js)
	const t = s.t || 0, k = s.k || 0, run = s.run || 0;
	const sw = Math.sin(t) * k * (.55 + run * .35), sw2 = Math.cos(t);
	u.hips.position.y = .98 - (s.sit ? .4 : 0) + Math.abs(Math.cos(t)) * .035 * k * (1 + run);
	u.hips.rotation.set(0, sw * .12, 0);
	u.spine.rotation.set(run * .18 * k + (s.lean || 0), -sw * .2, 0);
	if (s.sit) {
		for (const S of ['L', 'R']) {
			u['hip' + S].rotation.set(-1.45, 0, 0); u['knee' + S].rotation.set(1.4, 0, 0); u['foot' + S].rotation.set(0, 0, 0);
		}
		u.shL.rotation.set(-1.0, 0, .1); u.elL.rotation.set(-.4, 0, 0);
		u.shR.rotation.set(-1.0, 0, -.1); u.elR.rotation.set(-.4, 0, 0);
		u.head.rotation.set(0, 0, 0);
		return;
	}
	u.hipL.rotation.set(-sw, 0, 0); u.hipR.rotation.set(sw, 0, 0);
	u.kneeL.rotation.set(Math.max(0, -Math.sin(t + .9)) * k * (1 + run * .6), 0, 0);
	u.kneeR.rotation.set(Math.max(0, Math.sin(t + .9)) * k * (1 + run * .6), 0, 0);
	u.footL.rotation.set(sw * .3, 0, 0); u.footR.rotation.set(-sw * .3, 0, 0);
	if (s.air) { u.hipL.rotation.x = -.6; u.kneeL.rotation.x = 1.1; u.hipR.rotation.x = .25; u.kneeR.rotation.x = .5; }
	// arms
	u.shL.rotation.set(sw * 1.1, 0, .08); u.elL.rotation.set(-.25 - run * .9 * k, 0, 0);
	u.shR.rotation.set(-sw * 1.1, 0, -.08); u.elR.rotation.set(-.25 - run * .9 * k, 0, 0);
	const aim = s.aim || 0;
	if (aim > 0) {
		const pitch = s.pitch || 0;
		const tw = s.twoHand ? 1 : 0;
		u.shR.rotation.x = THREE.MathUtils.lerp(u.shR.rotation.x, -Math.PI / 2 - pitch, aim);
		u.shR.rotation.z = THREE.MathUtils.lerp(u.shR.rotation.z, .15, aim);
		u.elR.rotation.x = THREE.MathUtils.lerp(u.elR.rotation.x, -.05, aim);
		u.shL.rotation.x = THREE.MathUtils.lerp(u.shL.rotation.x, -Math.PI / 2 - pitch + .1, aim * (.4 + tw * .6));
		u.shL.rotation.z = THREE.MathUtils.lerp(u.shL.rotation.z, -.55, aim * (.4 + tw * .6));
		u.elL.rotation.x = THREE.MathUtils.lerp(u.elL.rotation.x, -.35, aim);
		u.spine.rotation.y += aim * .12;
	}
	if (s.yield) { // on the knees, hands behind the head
		u.hips.position.y = .54; u.spine.rotation.set(.1, 0, 0);
		for (const [S, k] of [['L', 1], ['R', -1]]) { u['hip' + S].rotation.set(-.08, 0, 0); u['knee' + S].rotation.set(1.62, 0, 0); u['foot' + S].rotation.set(.5, 0, 0); u['sh' + S].rotation.set(-2.5, 0, k * .75); u['el' + S].rotation.set(-1.9, 0, 0); }
	}
	if (s.bind) { u.spine.rotation.set(.2, 0, 0); for (const [S, k] of [['L', 1], ['R', -1]]) { u['sh' + S].rotation.set(.62, 0, k * -.12); u['el' + S].rotation.set(-.35, 0, k * -.55); } } // hands tied behind the back
	if (s.crouch > 0) { // behind cover: low, one foot in front
		const q = s.crouch, L = THREE.MathUtils.lerp;
		u.hips.position.y = L(u.hips.position.y, .56, q); u.spine.rotation.x += .3 * q;
		u.hipL.rotation.x = L(u.hipL.rotation.x, -1.5, q); u.kneeL.rotation.x = L(u.kneeL.rotation.x, 1.75, q);
		u.hipR.rotation.x = L(u.hipR.rotation.x, -.35, q); u.kneeR.rotation.x = L(u.kneeR.rotation.x, 1.75, q); u.footR.rotation.x = L(u.footR.rotation.x, .5, q);
	}
	if (s.handsUp > 0) for (const [S, k] of [['L', 1], ['R', -1]]) { u['sh' + S].rotation.set(-2.7, 0, k * .35); u['el' + S].rotation.set(-.35, 0, 0); }
	if (s.clasp) { u.shL.rotation.set(-1.5, 0, -.62); u.elL.rotation.set(-.85, 0, 0); u.shR.rotation.z = -.1; } // the left arm round a hostage (stickup.js)
	if (s.captive) for (const [S, k] of [['L', 1], ['R', -1]]) { u['sh' + S].rotation.set(-.85, 0, k * -.12); u['el' + S].rotation.set(-1.95, 0, 0); } // and the hostage's hands on it
	if (s.cower > 0) { // on the knees, head down, arms over it
		u.hips.position.y = .5; u.spine.rotation.set(.85, 0, 0);
		for (const [S, k] of [['L', 1], ['R', -1]]) { u['hip' + S].rotation.set(-.55, 0, 0); u['knee' + S].rotation.set(2.05, 0, 0); u['foot' + S].rotation.set(.5, 0, 0); u['sh' + S].rotation.set(-2.7, 0, k * .6); u['el' + S].rotation.set(-2.1, 0, 0); }
	}
	if (s.phone > .7) { u.shR.rotation.set(-.75, 0, -.3); u.elR.rotation.set(-2.25, 0, 0); } // at the ear
	else if (s.phone > 0) { u.shR.rotation.set(-1.15, 0, .15); u.elR.rotation.set(-.75, 0, 0); } // held up to film
	else if (s.brolly) { u.shR.rotation.set(-.55, 0, -.2); u.elR.rotation.set(-1.35, 0, 0); } // an umbrella held up in front
	if (s.guard > 0) { // fists up in front of the face
		const g = s.guard, L = THREE.MathUtils.lerp;
		for (const [S, m] of [['L', 1], ['R', -1]]) { const a = u['sh' + S].rotation, e = u['el' + S].rotation; a.x = L(a.x, -.95 - g * .25, Math.min(1, g * 2)); a.z = L(a.z, m * -.22, Math.min(1, g * 2)); e.x = L(e.x, -1.75 - g * .35, Math.min(1, g * 2)); }
	}
	if (s.punchL > 0) { const p = Math.sin(s.punchL * Math.PI); u.shL.rotation.x = -1.5 * p - .2; u.elL.rotation.x = -1.4 * (1 - p); }
	if (s.punch > 0) { const p = Math.sin(s.punch * Math.PI); u.shR.rotation.x = -1.5 * p - .2; u.elR.rotation.x = -1.4 * (1 - p); }
	u.head.rotation.set((s.pitch || 0) * .5 * aim, 0, 0);
}

// ---------------------------------------------------------------- props (geometry sets for instancing)
export function treeGeo(kind = 0) {
	// deciduous: trunk + branches + leaf cards
	const p = new Parts();
	const trunkH = 2.6 + kind * .4;
	p.add('bark', cyl(.13, .2, trunkH, 10), [0, trunkH / 2, 0]);
	const crown = [];
	for (let i = 0; i < 6; i++) {
		const a = i / 6 * Math.PI * 2 + T.rnd(), l = 1.2 + T.rnd() * .8;
		const geo = cyl(.04, .09, l, 6); geo.translate(0, l / 2, 0);
		p.add('bark', geo, [0, trunkH - .4 + T.rnd() * .5, 0], [Math.cos(a) * .8, 0, Math.sin(a) * .8]);
		crown.push([Math.sin(a) * .9, trunkH + .5 + T.rnd() * .8, Math.cos(a) * .9]);
	}
	crown.push([0, trunkH + 1.6, 0]);
	const leafQuad = new THREE.PlaneGeometry(1.5, 1.5);
	for (let i = 0; i < 70; i++) {
		const c = crown[i % crown.length];
		const r = 1.3 + T.rnd() * .6;
		const th = T.rnd() * Math.PI * 2, ph = Math.acos(T.rnd() * 2 - 1);
		const pos = [c[0] + Math.sin(ph) * Math.cos(th) * r * .8, c[1] + Math.cos(ph) * r * .6, c[2] + Math.sin(ph) * Math.sin(th) * r * .8];
		const q = xf(leafQuad, pos, [T.rnd() * 3, T.rnd() * 3, T.rnd() * 3], .9 + T.rnd() * .7);
		// bend normals outward for soft, volumetric shading
		const n = q.attributes.normal, P = q.attributes.position;
		for (let j = 0; j < n.count; j++) {
			const dx = P.getX(j), dy = P.getY(j) - trunkH - .9, dz = P.getZ(j), l = Math.hypot(dx, dy, dz) || 1;
			n.setXYZ(j, dx / l, dy / l, dz / l);
		}
		(p.m.leaves ||= []).push(q);
	}
	// inner volume blob
	const blob = new THREE.IcosahedronGeometry(1.6, 2); blob.scale(1, .8, 1);
	p.add('leafBlob', blob, [0, trunkH + 1.1, 0]);
	return p.build();
}

export function pineGeo() {
	const p = new Parts();
	p.add('bark', cyl(.1, .22, 5, 8), [0, 2.5, 0]);
	const leafQuad = new THREE.PlaneGeometry(1.2, 1.2);
	for (let i = 0; i < 6; i++) {
		const y = 1.6 + i * .85, r = 2.1 - i * .32;
		p.add('pineNeedle', new THREE.ConeGeometry(r, 1.5, 12, 1, true), [0, y + .5, 0]);
		for (let k = 0; k < 8; k++) {
			const a = k / 8 * Math.PI * 2 + i;
			(p.m.leaves ||= []).push(xf(leafQuad, [Math.cos(a) * r * .7, y + .2, Math.sin(a) * r * .7], [-.9, a, 0], .8 + T.rnd() * .4));
		}
	}
	return p.build();
}

export function lampGeo() {
	const p = new Parts();
	p.add('poleMetal', cyl(.07, .1, 6.2, 12), [0, 3.1, 0]);
	p.add('poleMetal', cyl(.16, .2, .5, 12), [0, .25, 0]);
	p.add('poleMetal', cyl(.045, .045, 1.6, 8), [0, 6.05, .7], [Math.PI / 2 - .12, 0, 0]);
	p.add('poleMetal', rbox(.36, .12, .6, .04), [0, 6.05, 1.45]);
	p.add('lampHead', box(.28, .02, .5), [0, 5.985, 1.45]);
	return p.build();
}

export function trafficLightGeo() {
	const p = new Parts();
	p.add('poleMetal', cyl(.08, .1, 5.4, 12), [0, 2.7, 0]);
	p.add('poleMetal', cyl(.06, .06, 4.2, 8), [0, 5.2, 2.1], [Math.PI / 2, 0, 0]);
	p.add('trim', rbox(.3, 1.0, .36, .05), [0, 4.8, 3.9]);
	p.add('trafficPlate', box(.02, 1.2, .56), [-.16, 4.8, 3.9]);
	for (let i = 0; i < 3; i++) p.add('trim', cyl(.13, .13, .18, 12, true), [.2, 5.12 - i * .32, 3.9], [0, 0, Math.PI / 2]);
	return p.build();
}

export function benchGeo() {
	const p = new Parts();
	for (let i = 0; i < 4; i++) p.add('woodProp', rbox(1.8, .04, .1, .015), [0, .45, -.15 + i * .11]);
	for (let i = 0; i < 3; i++) p.add('woodProp', rbox(1.8, .1, .03, .012), [0, .62 + i * .12, -.24], [-.15, 0, 0]);
	for (const x of [-.75, .75]) { p.add('poleMetal', rbox(.06, .44, .5, .01), [x, .22, 0]); p.add('poleMetal', rbox(.05, .5, .05, .01), [x, .75, -.25], [-.15, 0, 0]); }
	return p.build();
}

export function hydrantGeo() {
	const p = new Parts();
	p.add('hydrant', cyl(.14, .16, .6, 16), [0, .3, 0]);
	p.add('hydrant', sph(.15, 16, 10), [0, .62, 0], [0, 0, 0], [1, .7, 1]);
	p.add('hydrant', cyl(.05, .05, .4, 10), [0, .45, 0], [0, 0, Math.PI / 2]);
	p.add('chrome', cyl(.04, .04, .06, 6), [0, .74, 0]);
	p.add('hydrant', cyl(.2, .2, .05, 16), [0, .03, 0]);
	return p.build();
}

export function binGeo() {
	const p = new Parts();
	p.add('binBody', cyl(.3, .26, .95, 20, true), [0, .475, 0]);
	p.add('binBody', cyl(.26, .26, .02, 20), [0, .01, 0]);
	p.add('poleMetal', new THREE.TorusGeometry(.3, .02, 6, 24), [0, .95, 0], [Math.PI / 2, 0, 0]);
	return p.build();
}

export function crateGeo() {
	const p = new Parts();
	p.add('woodProp', rbox(1.1, 1.1, 1.1, .02), [0, .55, 0]);
	for (const y of [.08, 1.02]) for (const s of [-1, 1]) {
		p.add('woodDark', box(1.14, .12, .06), [0, y, s * .54]);
		p.add('woodDark', box(.06, .12, 1.14), [s * .54, y, 0]);
	}
	return p.build();
}

export function umbrellaGeo() {
	const p = new Parts();
	p.add('chrome', cyl(.025, .025, 2.4, 8), [0, 1.2, 0]);
	p.add('umbrella', new THREE.ConeGeometry(1.4, .5, 16, 1, true), [0, 2.4, 0]);
	return p.build();
}

export function targetGeo() {
	const p = new Parts();
	p.add('woodProp', box(.06, 1.2, .06), [-.35, .6, 0]); p.add('woodProp', box(.06, 1.2, .06), [.35, .6, 0]);
	p.add('target', box(.6, .9, .02), [0, 1.35, 0]);
	return p.build();
}
