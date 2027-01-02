// 응애마을 REALISTIC — main game
import { cops, MAX_STARS } from './cops.js';
import { createArmy } from './army.js';
import { createPadEditor } from './padedit.js';
import { keymap, keyOf, createKeyPanel } from './keymap.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import cityHdr from '@pmndrs/assets/hdri/city.exr.js'; // Poly Haven city HDRI, CC0
import { Water } from 'three/examples/jsm/objects/Water.js';
import { WebGLPathTracer } from 'three-gpu-pathtracer';
import * as T from './tex.js';
import * as MD from './models.js';
import * as LOD from './perf.js';
import * as STILL from './still.js';
import * as MO from './motion.js';
import * as SW from './swim.js';
import { createDive, tip as bodyTip, SPOTS } from './dive.js';
import { createCover, remote as coverRemote, remoteRoll } from './cover.js';
import { createStreet, remoteStreet } from './street.js';
import { obstacle, climbStep } from './climb.js';
import * as SP from './space.js';
import * as RD from './ragdoll.js';
import { createBoarding } from './boarding.js';
import { createCarpool, seatsOf } from './carpool.js';
import * as DOORS from './cardoors.js';
import { createArms } from './arms.js';
import { createSound } from './sound.js';
import * as AS from './assets.js';
import { setPhone } from './realair.js';
import * as SWAY from './sway.js';
import { dressBase } from './warbase.js';
import * as RC from './realcars.js';
import * as AR from './armor.js';
import { createCraft, makeCraft, CRAFT, craftSpots } from './craft.js';
import { makeChute } from './eject.js';
import { hangarShop } from './hangar.js';
import { createLife, addTattoos } from './life.js';
import { createFitting } from './fitting.js';
import { createCarShop } from './carshop.js';
import * as CU from './custom.js';
import { makeHelmet } from './dirtbike.js';
import { createBody } from './body.js';
import * as ST from './styles.js';
import { createBusiness } from './business.js';
import { createCityView } from './cityview.js';
import { createLiving } from './living.js';
import { createOutings } from './outings.js';
import { createFun } from './fun.js';
import { createTrips } from './trips.js';
import { createStory } from './story.js';
import { createTrophies } from './trophies.js';
import { vaultOf } from './vault.js';
import { createDaily, did, hear as hearDaily } from './daily.js';
import { createEarn } from './earn.js';
import { createGamepad } from './gamepad.js';
import { createAdmin } from './admin.js';
import { LAMPS, createHeadlights } from './headlights.js';
import { createOnline, BROKERS, SERVERS } from './online.js';
import { createFriends } from './friends.js';
import { createPhoneHome } from './phonehome.js';
import { door } from './door.js';
import { createNetPlay } from './netplay.js';
import { createCrewJob } from './crewjob.js';
import { createModes } from './modes.js';
import { createSpawnGuard } from './spawnguard.js';
import { createAI } from './ai.js';
import { createRiders } from './riders.js';
import { createCrowd } from './crowd.js';
import * as MIX from './carmix.js';
import { createFlow } from './flow.js';
import { createBuses } from './citybus.js';
import { createTrains } from './trains.js';
import { createRescue } from './rescue.js';
import { createWild } from './wild.js';
import { createNames } from './names.js';
import { createRank } from './rank.js';
import * as HB from './hitbox.js';
import * as HS from './shapes.js';
import { rayWalls, rayGround, rayBox, world, buildWorld, buildGrid, addToGrid, removeFromGrid, solidsNear, groundY, floorY, collideRoof, raySolids, districtName, RX, RZ, ROAD, WALK, CURB, TOWN, NODES, EDGES, neighbors, nearestNode, nearestLine, walkable, shoreDist, surf, SURF, MAP, STATIONS, districtAt, laneFor, isHighway, streetsAt, cityNode, south } from './world.js';
import { NODES0, CITYNODES, nodesNear, edgesNear, joinSeoul } from './land.js';
import { layOut, createHalls } from './seoulhalls.js';
import { stowable, pictures, thrifty } from './stow.js';
import { createStations, stationHelp, layStation } from './seoulstations.js';
import { exitsNear, linesAt } from './metronet.js';
import * as EST from './estates.js';
import { createSchoolRules, touches } from './schools.js';
import { createCampus, createRaids } from './campus.js';
import { createEyes } from './eyes.js';
import { createAnimals } from './animals.js';
import { habitat, spotsFor } from './habitat.js';
import { createTheft } from './theft.js';
import { createConcert } from './concert.js';
import { createBosingak } from './bosingak.js';
import { GARAGE, DEALER, FUEL } from './fronts.js';
import * as SE from './seoulland.js';
import * as MN from './metronet.js';
import { createSeoul } from './seoulview.js';
import { HIGHWAYS, desert, coast, cityAt, BLOCKS } from './land2.js';
import { createContinent } from './continent.js';
import { createMaps } from './maps.js';
import { find as findPlaces } from './find.js';
import { createRoute } from './route.js';
import { createPlaces, drawPlaces } from './places.js';
import { createStickup } from './stickup.js';
import { STEPS, stepOf, shown, legend, local } from './mapsteps.js';
import { initNotes } from './notes.js';
import { createOcclusion } from './occlude.js';
import { createUltra } from './ultra/index.js';
import { createCabin } from './cabin.js';
import { createPipes } from './pipes.js';
import * as TU from './tuning.js';
import * as CL from './carlooks.js';
import { patchSky, updateSky as updateSkyFx, moonPhase } from './skyfx.js';
import { account } from './account.js';
import { initOffline, assetUrl } from './offline.js';
import { fastAO, finalGrade, createFpsMeter, soundBloom } from './post.js';
import { createImpact } from './impact.js';
import * as GP from './gunplay.js';
import { createGunFx, createBullets } from './gunfx.js';
import { createBoomFx } from './boomfx.js';
import { createBoom, loadFilm } from './fireball.js';
import { createTreads } from './treads.js';
import { SNOW } from './snowcover.js';
import { makeArm, placeArm, showHeld, GRIP } from './viewarms.js';
import * as FA from './fparms.js';
import { createShared, serverTime, PACE } from './shared.js';
import { createWeather, WX } from './weather.js';
import { createSeoul as createSeoulNow } from './seoul.js';
import { createSeasons } from './seasons.js';
import { createYearly } from './yearly.js';
import { today, dateText, dateShort, running } from './calendar.js';
import { seoulMinutes, sunAt, moonAt, moment, carsOut, peopleOut } from './daytime.js';
import { createDisasters } from './disasters.js';
import { createExplosives } from './explosives.js';
import { createDevItems } from './devitems.js';
import { createAstrape } from './astrape.js';
import { NAME as SUIT, ID as SUIT_ID, GRAIN } from './nanosuit.js';
import { TIERS as SUIT_T, STATIC as SUIT_BUY, CLOUD as SUIT_ADM } from './suits.js';
import { createUpkeep } from './upkeep.js';
import { createBlackbox, letGo } from './blackbox.js';
import { createDevCar } from './devcar.js';
import { createSkyCar, netPose } from './skycar.js';
import { whichCode, DEV_ID, SUPER_ID } from './codes.js';
import * as DV from './drive.js';
import * as WH from './wheelie.js';
import { patchAt, relief, baseY } from './land.js';
import * as LP from './leap.js';
import { createSpeedFx } from './speedfx.js';
import { createCombo } from './combo.js';
import { createSpikes } from './spikes.js';
import { createGestures } from './gestures.js';
import { createTalk } from './talk.js';
import { createSneak, SIGHT } from './sneak.js';
import { createSocial } from './social.js';
import { createCarCtl } from './carctl.js';
import { createDeck } from './deck.js';
import { createCarFeat } from './carfeat.js';
import { createTow } from './tow.js';
import { createTouchUI } from './touchui.js';
import { createPurse, ENDLESS, deathLoss } from './purse.js';

const $ = id => document.getElementById(id);
const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const rand = Math.random;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const fmt = n => n >= ENDLESS ? '$∞' : '$' + Math.floor(n).toLocaleString('en-US');

// ================================================================ save / settings
const SAVE_KEY = 'eungae-realistic-v4';
const S = {
	cash: 3800, health: 100, clock: 555, day: 4,
	weapons: MD.WEAPONS.map((w, i) => i === 0), ammo: MD.WEAPONS.map(w => ({ mag: w.cap, res: w.reserve })),
	cars: [], houses: [], tutorialDone: false,
	quality: 'high', sens: 1, fov: 72, view: 'third', timeSpeed: 1, devWater: true,
};
let hadSave = false; // has this browser played before?
function load() {
	try { const j = localStorage.getItem(SAVE_KEY); hadSave = !!j; Object.assign(S, JSON.parse(j || '{}')); } catch { }
	S.clock = seoulMinutes(Date.now()) % 1440; S.day = today().w; S.timeSpeed = 1; S.season = undefined; S.disasters = 'on'; S.devWx = S.devFreeze = false; // always time, season and weather of Seoul; what an admin changed alone is over
	// older saves have fewer weapon slots
	MD.WEAPONS.forEach((w, i) => { if (S.weapons[i] === undefined) S.weapons[i] = !!(w.dev && S.superDev); if (!S.ammo[i]) S.ammo[i] = { mag: w.cap, res: w.reserve }; });
	AR.migrate(S);
	if (S.admin && S.adminId !== DEV_ID) S.admin = false; // the developer code has changed since
	if (S.superDev && (S.superId !== SUPER_ID || !SUPER_ID)) S.superDev = false; // so has the super developer code
	stripDev(); if ('infIronEnergy' in S) { S.infSuitEnergy ??= S.infIronEnergy; delete S.infIronEnergy; } // saved under an earlier name
}
// developer-only weapons go away together with developer mode
// what the developer code alone does not give; screens and patch notes stay silent about it
function superDev() { return !!(S.admin && S.superDev); }
function isGod() { return !!(superDev() && S.god); }
function stripDev() { MD.WEAPONS.forEach((w, i) => { if (w.dev && !superDev()) S.weapons[i] = false; }); if (!superDev()) { S.devJet = S.god = S.endless = false; if (S.devSuit !== SUIT_BUY && !(S.devSuit === SUIT_ADM && S.admin)) S.devSuit = null; } }
function save() { if (account.frozen) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...purse.save(), health: Math.max(30, S.health) })); } catch { } }
load();
const purse = createPurse(S, () => !!(S.endless && superDev())); // admin screen > 돈
// v2.23.0 took buttons off the top row: a saved layout keeps what was moved elsewhere, the rest of the row closes up again
for (const L of Object.values(S.padLayout || {})) if (L.escape && !L.moreBtn) L.moreBtn = L.escape; // ⋯ stands where the player had put 메뉴
if (!S.topRow) { S.topRow = 1; for (const L of Object.values(S.padLayout || {})) for (const id of ['v', 't', 'escape', 'z', 'm', 'p', 'k', 'chatBtn', 'netBtn', 'slowBtn', 'fsBtn']) if (L[id] && (!document.querySelector(`#pad [data-key="${id}"]`) || L[id][2] === 0 && L[id][3] < 70)) delete L[id]; }
// shown small in the bottom-right corner; bump with every release and add source/notes/<version>.md (the build fails without it)
const GAME_VERSION = 'v4.77.0 「산악 오토바이」';
$('ver').textContent = GAME_VERSION;
initNotes(GAME_VERSION, hadSave);
initOffline(account.ready);
// home-screen web apps (iOS) keep serving a cached copy: check the live version on launch and whenever the app comes back
function checkUpdate() {
	if (!/^https?:/.test(location.protocol)) return;
	fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => { if (r.ok) serverTime(r.headers.get('date')); return r.ok ? r.json() : null; }).then(j => {
		if (!j?.version || j.version === GAME_VERSION) return;
		const b = $('updBtn'), auto = !updTimer && mayAutoUpdate(j.version);
		b.hidden = false;
		if (updTimer) return;
		b.textContent = `새 버전 ${j.version} · ${auto ? '저장하고 곧 업데이트해요' : '눌러서 업데이트'}`;
		if (auto) updTimer = setTimeout(() => { noteAutoUpdate(j.version); updateNow(); }, game.started ? 5000 : 500);
	}).catch(() => { });
}
// Everyone moves to a new version at once. If the reload still brings the old page (a stale cache), try again later, three times at most.
let updTimer = 0;
const UPD_KEY = 'eungae-auto-update', UPD_TRIES = 3, UPD_WAIT = 2 * 60e3;
const updState = () => { try { return JSON.parse(sessionStorage.getItem(UPD_KEY)) || {}; } catch { return {}; } };
function mayAutoUpdate(v) {
	try { sessionStorage.setItem(UPD_KEY + '-test', '1'); } catch { return false; } // no memory of earlier tries could mean endless reloads
	const s = updState();
	return s.v !== v || (s.n < UPD_TRIES && Date.now() - s.at > UPD_WAIT);
}
function noteAutoUpdate(v) { const s = updState(); sessionStorage.setItem(UPD_KEY, JSON.stringify({ v, n: s.v === v ? s.n + 1 : 1, at: Date.now() })); }
function updateNow() {
	save();
	const q = new URLSearchParams(location.search); q.set('v', Date.now());
	location.replace(location.pathname + '?' + q);
}
$('updBtn').onclick = updateNow;
checkUpdate(); setInterval(checkUpdate, 30e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });

// ================================================================ renderer & scene
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
T.setAniso(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(S.fov, innerWidth / innerHeight, .08, 4000);
camera.updateMatrixWorld = function (f) { if (arguments.length) THREE.PerspectiveCamera.prototype.updateMatrixWorld.call(this, f); else this.updateWorldMatrix(false, false); }; // who only asks where the camera is does not move the arms and guns hanging on it
scene.fog = new THREE.FogExp2(0xbfd1e5, .0009);

// ---- sky, sun, environment
const sky = new Sky(); sky.scale.setScalar(3500); sky.userData.skip = true; sky.renderOrder = 1; // after the city: only the visible part of the sky is computed
scene.add(sky);
const skyU = sky.material.uniforms;
// heavy weather: a lid of dark, slowly drifting cloud (ultra has its own sky)
const skyDark = { value: 0 }, skyMove = { value: 0 }; Object.assign(skyU, { uDark: skyDark, uMove: skyMove });
sky.material.fragmentShader = `uniform float uDark, uMove;
	float ch(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
	float cn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1., 0.)), f.x), mix(ch(i + vec2(0., 1.)), ch(i + 1.), f.x), f.y); }
	` + sky.material.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', `if (uDark > .01) {
		vec3 cd = normalize(vWorldPosition - cameraPosition); vec2 cp = cd.xz / (max(cd.y, 0.) + .16) * 1.6 + uMove; float n = cn(cp) * .5 + cn(cp * 2.3 + uMove) * .3 + cn(cp * 5.1 + 7.) * .2;
		float lum = dot(retColor, vec3(.3, .5, .2)); retColor = mix(retColor, vec3(.80, .86, .92) * min(lum, .85) * mix(.62, .16 + .5 * n, smoothstep(-.02, .22, cd.y)), uDark);
	}
	gl_FragColor = vec4( retColor, 1.0 );`);
skyU.turbidity.value = 5; skyU.rayleigh.value = 1.4; skyU.mieCoefficient.value = .004; skyU.mieDirectionalG.value = .82;
const skyFx = patchSky(sky.material, 4); // clouds, tonight's moon and twinkling stars below ultra (skyfx.js, v2.37)
let moonNow = moonPhase(), moonT = 0;
const skyScene = new THREE.Scene(); const sky2 = new Sky(); sky2.material = sky.material; sky2.scale.setScalar(1000); skyScene.add(sky2);
const pmrem = new THREE.PMREMGenerator(renderer);
// reflections: real photographed city (CC0 HDRI) below the horizon, live procedural sky above
const cityEnv = { day: { value: 1 } };
new EXRLoader().load(cityHdr, tex => {
	tex.mapping = THREE.EquirectangularReflectionMapping;
	const mat = new THREE.ShaderMaterial({
		side: THREE.BackSide, transparent: true, depthWrite: false,
		uniforms: { map: { value: tex }, day: cityEnv.day },
		vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
		fragmentShader: 'uniform sampler2D map; uniform float day; varying vec3 vD; void main(){ vec3 d = normalize(vD); vec2 uv = vec2(atan(d.z, d.x) * .1591549 + .5, asin(clamp(d.y,-1.,1.)) * .3183099 + .5); vec3 c = texture2D(map, uv).rgb; float a = 1. - smoothstep(.02, .22, d.y); gl_FragColor = vec4(c * mix(.05, 1.1, day), a); }',
	});
	const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat); m.renderOrder = 1; skyScene.add(m);
	envTimer = -1; lastEnvSun.set(0, -2, 0); // regenerate now
});
let envRT = null, lastEnvSun = new V3(0, -2, 0), envTimer = 0;

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
const SH = 70;
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 400 });
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x3a3428, .25); scene.add(hemi);
const sunDir = new V3();
const night = { value: 0, glow: { value: 0 } }; // glow: how bright the windows are, 0 in a power cut

// stars
{
	const g = new THREE.BufferGeometry(), N = 2500, p = new Float32Array(N * 3);
	for (let i = 0; i < N; i++) { const v = new V3().randomDirection(); v.y = Math.abs(v.y) + .05; v.normalize().multiplyScalar(3000); p.set([v.x, v.y, v.z], i * 3); }
	g.setAttribute('position', new THREE.BufferAttribute(p, 3));
	var stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
	if (skyFx) stars.material.visible = false; // the sky shader draws them now, behind its clouds
	stars.userData.skip = true; scene.add(stars);
}

// water
let water = null, waterSimple = null, waterOn = false;
// real reflections only near the shore; inland the sea is a distant strip, so the plain material does
function updateWaterMode() {
	if (!world.island || !water) return;
	if (dive.under || ultra?.sea) { water.visible = waterSimple.visible = false; return; }
	const c = camera.position, sx = Math.round(c.x / 600) * 600, sz = Math.round(c.z / 600) * 600; if (sx !== water.position.x || sz !== water.position.z) for (const w of [water, waterSimple]) { w.position.x = sx; w.position.z = sz; w.updateMatrixWorld(); } // the sea goes along in steps that fit its pattern
	const real = waterOn && shoreDist(c.x, c.z) < (water.visible ? 90 : 70);
	water.visible = real; waterSimple.visible = !real;
}
// The sheet of water runs on below the land. Seoul's tunnels lie deeper than it, so there it is left out wherever no river is near
const wetMap = { value: new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat) }, wetBox = { value: new THREE.Vector4(1e9, 1e9, 1e9 + 1, 1e9 + 1) }; wetMap.value.needsUpdate = true;
const WET_HEAD = 'uniform sampler2D uWetMap; uniform vec4 uWetBox;\n', wetTest = p => `{ vec2 q = (${p} - uWetBox.xy) / (uWetBox.zw - uWetBox.xy); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && texture2D(uWetMap, q).r < .02) discard; }`;
function mapRivers() {
	if (!SE.S.ready) return; const n = 1024, a = new Uint8Array(n * n), dx = (SE.S.x1 - SE.S.x0) / n, dz = (SE.S.z1 - SE.S.z0) / n;
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = SE.S.x0 + (i + .5) * dx, z = SE.S.z0 + (j + .5) * dz; if (Math.min(SE.terrain(x, z), SE.terrain(x + dx / 2, z), SE.terrain(x, z + dz / 2), SE.terrain(x - dx / 2, z), SE.terrain(x, z - dz / 2)) < -.13) a[j * n + i] = 255; }
	const t = new THREE.DataTexture(a, n, n, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; wetMap.value.dispose(); wetMap.value = t; wetBox.value.set(SE.S.x0, SE.S.z0, SE.S.x1, SE.S.z1);
}
function makeWater() {
	const geo = new THREE.PlaneGeometry(9000, 9000, 60, 60); // in pieces: with two giant triangles its depth was off by a foot near the camera
	water = new Water(geo, { textureWidth: 512, textureHeight: 512, waterNormals: T.waterNormals(), sunDirection: new V3(), sunColor: 0xffffff, waterColor: 0x0b3442, distortionScale: 2.2, fog: true, alpha: 1 });
	water.rotation.x = -Math.PI / 2; water.position.set(1500, -.45, 900);
	water.material.uniforms.size.value = 6; Object.assign(water.material.uniforms, { uWetMap: wetMap, uWetBox: wetBox }); water.material.fragmentShader = WET_HEAD + water.material.fragmentShader.replace('void main() {', 'void main() {\n' + wetTest('worldPosition.xz'));
	water.userData.water = true;
	scene.add(water);
	// the mirror image is a second drawing of the city: every other frame is enough, without people and distant cars
	const mirror = water.onBeforeRender; let tick = 0;
	water.onBeforeRender = (r, s, c) => {
		if (photo.active || tick++ % 2) return;
		const hid = [];
		const hide = o => { if (o.visible) { o.visible = false; hid.push(o); } };
		for (const n of npcs) hide(n.model);
		for (const k of cars) if (k.camD > 60) hide(k.obj);
		// the mirror looks up from below the water: ground is only its unseen underside, and props far away are under one pixel
		const at = c.position;
		for (const o of scene.children) {
			if (!o.visible || !(o.userData.chunk || o.userData.static)) continue;
			const b = occlusion.boxOf(o); if (!b) continue;
			if (b.max.y < .4) { hide(o); continue; }
			if (o.isInstancedMesh && b.distanceToPoint(at) > (o.userData.reach ??= LOD.biggest(o) * 300)) hide(o);
		}
		mirror(r, s, c);
		for (const o of hid) o.visible = true;
	};
	waterSimple = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0x0b3442, roughness: .06, metalness: 0, clearcoat: 1, normalMap: T.waterNormals(), normalScale: new THREE.Vector2(.3, .3) }));
	waterSimple.material.normalMap.repeat.set(450, 450);
	waterSimple.material.onBeforeCompile = s => { Object.assign(s.uniforms, { uWetMap: wetMap, uWetBox: wetBox }); s.vertexShader = 'varying vec2 vSeaXZ;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n	vSeaXZ = (modelMatrix * vec4(transformed, 1.)).xz;'); s.fragmentShader = 'varying vec2 vSeaXZ; ' + WET_HEAD + s.fragmentShader.replace('void main() {', 'void main() {\n' + wetTest('vSeaXZ')); };
	waterSimple.rotation.x = -Math.PI / 2; waterSimple.position.copy(water.position); waterSimple.userData.water = true;
	scene.add(waterSimple);
	water.renderOrder = waterSimple.renderOrder = .7; // under everything: after the city and its ground
}
makeWater();
const waterFx = SW.createWaterFx(scene);
let dive = { on: false, under: false, hidden: false, frame() { }, can: () => false }; // the real one further down (dive.js)

// lamp light pool (nearest street lamps get real lights at night)
const lampLights = [];
for (let i = 0; i < 10; i++) { const l = new THREE.PointLight(0xffc886, 0, 26, 1.6); scene.add(l); lampLights.push(l); }
// Every light in the scene costs every pixel, so muzzle flash / explosion / siren share ONE real light
// (the others are just data holders) and street lamps exist only at night.
const fxLight = new THREE.PointLight(0xffc070, 0, 14, 2); scene.add(fxLight);
const flashLight = new THREE.PointLight(0xffc070, 0, 14, 2);
const boomLight = new THREE.PointLight(0xff8a3a, 0, 45, 2);
const sirenLight = new THREE.PointLight(0xff2020, 0, 30, 2), nosLight = new THREE.PointLight(0xff9a4a, 0, 12, 2);
function resolveFxLight() {
	const src = boomLight.intensity > 0 ? boomLight : flashLight.intensity > 0 ? flashLight : nosLight.intensity > 0 ? nosLight : sirenLight.intensity > 0 ? sirenLight : null;
	if (!src) { fxLight.intensity = 0; return; }
	fxLight.position.copy(src.position); fxLight.color.copy(src.color); fxLight.intensity = src.intensity; fxLight.distance = src.distance;
}
let nightLightsOn = null;
const headL = new THREE.SpotLight(0xfff1d8, 0, 70, .45, .6, 1.4); headL.castShadow = false;
const headT = new THREE.Object3D(); scene.add(headL, headT); headL.target = headT;
const headlights = createHeadlights({ light: headL, target: headT, night, camera });

// ================================================================ post processing
let composer, renderPass, gtao, bloom, grade, smaa;
const QUALITY = {
	min: { pr: .7, shadow: 0, ao: false, bloom: false, water: false, smaa: false, lamps: 2 },
	low: { pr: .75, shadow: 1024, ao: false, bloom: false, water: false, smaa: false, lamps: 4 },
	medium: { pr: 1, shadow: 2048, ao: false, bloom: true, water: true, smaa: true, lamps: 6 },
	high: { pr: Math.min(devicePixelRatio, 1.5), shadow: 3072, ao: true, bloom: true, water: true, smaa: true, lamps: 8 },
	ultra: { pr: Math.min(devicePixelRatio, 2), shadow: 4096, ao: true, bloom: true, water: true, smaa: true, lamps: 10, soft: true },
};
const isLow = () => S.quality === 'low' || S.quality === 'min';
// drawing buffer pixels per CSS pixel before dynamic resolution
const basePR = () => { const p = (QUALITY[S.quality] || QUALITY.low).pr; return isMobile ? (S.quality === 'low' ? 1 : Math.min(p, 2)) : p; };
let ultra = null; // see ultra/index.js
function setupPost() {
	if (!QUALITY[S.quality]) S.quality = 'low';
	const q = { ...QUALITY[S.quality] };
	if (isMobile) { q.shadow = Math.min(q.shadow, 2048); q.water = false; q.soft = false; }
	renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
	q.pr = basePR() * DR.scale;
	renderer.setPixelRatio(q.pr);
	renderer.setSize(innerWidth, innerHeight, false);
	viewW = viewH = 0;
	if (composer) { for (const p of composer.passes) p.dispose(); composer.dispose(); } // the composer leaves the pictures of its passes behind
	ultra ||= createUltra({ renderer, scene, camera, sun, hemi, sky, sky2, skyScene, stars, lampLights, headL, headT, fxLight, boom: boomKit, isMobile, world, cars, npcs, game, player: () => player, waterNormals: T.waterNormals(), renewEnv() { envTimer = -1; lastEnvSun.set(0, -2, 0); } });
	ultra.setMode(S.quality === 'ultra');
	const [uGrab, uLight] = ultra.on ? ultra.passes() : [];
	const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
	if (q.ao) { rt.depthTexture = new THREE.DepthTexture(1, 1); rt.depthTexture.type = THREE.UnsignedIntType; }
	composer = new EffectComposer(renderer, rt);
	composer.setPixelRatio(q.pr);
	composer.setSize(innerWidth, innerHeight);
	renderPass = new RenderPass(scene, camera);
	composer.addPass(renderPass);
	if (uGrab) composer.addPass(uGrab);
	if (q.ao) {
		gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
		gtao.output = GTAOPass.OUTPUT.Default;
		gtao.blendIntensity = .9;
		gtao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: S.quality === 'ultra' ? 16 : 10, distanceFallOff: 1, screenSpaceRadius: false });
		gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: isMobile ? 8 : 16 });
		if (isMobile) gtao.updateGtaoMaterial({ samples: 8 });
		// ambient occlusion reads the depth of the picture that was just drawn instead of drawing the whole city a second time
		fastAO(gtao, S.quality === 'ultra' ? 1 : .75); // full size on ultra: a smaller shade bled light round every outline (v2.29.0)
		composer.addPass(gtao);
	} else gtao = null;
	if (uLight) composer.addPass(uLight);
	if (q.bloom) { bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), ultra.on ? .30 : .22, ultra.on ? .75 : .55, ultra.on ? 1 : .95); composer.addPass(soundBloom(bloom)); } else bloom = null;
	grade = new ShaderPass(ultra.on ? ultra.grade() : finalGrade(isMobile || isLow())); composer.addPass(grade); // tone mapping + grade
	// phones have tiny dense pixels: SMAA buys little there, skip it
	if (q.smaa && !isMobile) { smaa = new SMAAPass(innerWidth * q.pr, innerHeight * q.pr); composer.addPass(smaa); } else smaa = null;
	// shadows
	sun.castShadow = q.shadow > 0;
	sun.shadow.mapSize.set(q.shadow || 512, q.shadow || 512);
	sun.shadow.radius = q.soft ? 3 : 1.5;
	sun.shadow.map?.dispose(); sun.shadow.map = null; renderer.shadowMap.needsUpdate = true;
	if (water) {
		waterOn = q.water; water.visible = false; waterSimple.visible = true;
	}
	nightLightsOn = null; // re-evaluated in updateLampLights
}
// Keep the drawing buffer and camera aspect in sync with the canvas' real on-screen size.
// iOS Safari fires 'resize' before innerWidth/innerHeight are updated on rotation, which left the
// picture squashed; so we measure the canvas itself and re-check every frame.
let viewW = 0, viewH = 0, vpW = 0, vpH = 0;
// The real visible area. 100vh on iOS Safari is the *large* viewport (behind the toolbar), which made the
// CSS-rotated game too long and cut off its right edge; innerWidth/innerHeight is what is actually visible.
function syncViewport() {
	const w = Math.round(innerWidth), h = Math.round(innerHeight);
	if (!w || !h) return false;
	if (w === vpW && h === vpH) return false;
	vpW = w; vpH = h;
	const st = document.documentElement.style; st.setProperty('--vpw', w + 'px'); st.setProperty('--vph', h + 'px');
	return true;
}
function fitView(force = false) {
	syncViewport();
	const w = Math.round(canvas.clientWidth || innerWidth), h = Math.round(canvas.clientHeight || innerHeight);
	if (!w || !h || (!force && w === viewW && h === viewH)) return;
	viewW = w; viewH = h;
	camera.aspect = w / h; camera.updateProjectionMatrix();
	renderer.setSize(w, h, false);
	composer?.setSize(w, h);
	gtao?.setSize(w, h);
	if (photo.active) photo.tracer?.reset();
}
addEventListener('resize', () => fitView());
// mobile screen orientation: chosen in settings; if the phone is held the other way (e.g. rotation lock),
// the whole game view is rotated with CSS and touch input is rotated back
let touchRot = 0;
function applyOrient() {
	if (!isTouch) return;
	const devPortrait = innerHeight > innerWidth, want = isMobile && door.open && account.open ? S.orient || 'landscape' : 'auto'; // the password is typed upright; never turn a laptop's picture sideways
	const rot = want === 'landscape' && devPortrait ? 90 : want === 'portrait' && !devPortrait ? -90 : 0;
	if (rot === touchRot && document.body.dataset.o === want) return;
	touchRot = rot; document.body.dataset.o = want;
	const b = document.body.classList;
	b.toggle('rot90', rot === 90); b.toggle('rotm90', rot === -90);
	b.toggle('pui', want === 'portrait' || (want === 'auto' && devPortrait));
	fitView(true);
}
const tdelta = (dx, dy) => touchRot === 90 ? [dy, -dx] : touchRot === -90 ? [-dy, dx] : [dx, dy];
addEventListener('orientationchange', () => { for (const t of [50, 250, 600, 1000]) setTimeout(() => fitView(), t); });
visualViewport?.addEventListener('resize', () => fitView());

// ================================================================ audio
// Recordings play through sound.js; the synthesised effects below only cover the moment before a recording has loaded, and UI beeps.
const audio = { ctx: null };
function audioInit() {
	if (audio.ctx) return;
	if (!window.AudioContext) window.AudioContext = window.webkitAudioContext;
	try {
		const ctx = audio.ctx = new AudioContext();
		audio.master = ctx.createGain(); audio.master.gain.value = .5; audio.master.connect(ctx.destination);
		const len = ctx.sampleRate * 1.5, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
		for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
		audio.noise = buf;
		// engine
		const o = ctx.createOscillator(); o.type = 'sawtooth'; const o2 = ctx.createOscillator(); o2.type = 'square';
		const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
		const g = ctx.createGain(); g.gain.value = 0;
		o.connect(f); o2.connect(f); f.connect(g); g.connect(audio.master); o.start(); o2.start();
		audio.engine = { o, o2, f, g };
		// siren
		const so = ctx.createOscillator(); so.type = 'triangle'; const sg = ctx.createGain(); sg.gain.value = 0; so.connect(sg); sg.connect(audio.master); so.start();
		audio.siren = { o: so, g: sg };
		snd.init();
	} catch { }
}
let sirenCar = null; // the closest police car with its siren on
const sexes = new WeakMap(); // a person's voice matches the body they first showed
function sexOfPerson(n) {
	if (sexes.has(n)) return sexes.get(n);
	const i = n.model?.userData.rig?.idx; if (i == null) return (n.avSeed | 0) % 2 ? 'm' : 'f';
	const x = AS.PEOPLE_LABELS[i < 0 ? -1 - i : i].startsWith('여자') ? 'f' : 'm'; sexes.set(n, x); return x;
}
const cabin = createCabin({ get isMobile() { return isMobile; } }); // wipers, raindrops on the windscreen, the lit dashboard and stitched seats (v2.36)
const pipes = createPipes({ scene, get camera() { return camera; }, get tex() { return flashTex; }, get snd() { return snd; }, cars: () => cars, player: () => player, remotes: () => online?.on ? online.remotes().map(r => r.car) : [],
	lit: (p, k) => { if (p) { nosLight.position.copy(p); nosLight.intensity = 26 * k * (.8 + rand() * .4); } else nosLight.intensity = 0; },
	few: 'ontouchstart' in window, ground: (x, z) => SW.offshore(x, z) > 0 ? Math.max(SW.WATER_Y, groundY(x, z)) : groundY(x, z),
	gas: (p, v, k) => puffs()?.puff(p, v, { size: .75 + k * .5, from: .22, life: .55 + rand() * .45, rise: .3, drag: 2.8, film: [25 + rand() * 5, 35], col: 0xe4eef8, a: .3 + k * .16, in: .03, out: .1, turn: rand() * 6.28, spin: rand() - .5 }) }); // flames from the tailpipes
// ---------------------------------------------------------------- what speed feels like (speedfx.js), the combo (combo.js), spike strips (spikes.js)
const speedFx = createSpeedFx({ S, camera, audio, host: $('hud'), ignite: () => { sfxNoise(.5, 'lowpass', 900, .6, .4); sfxTone(70, .3, 'sawtooth', .1); snd.pop(null, 1); } });
const cine = (kind, t) => { if (player?.dead || slow.on || cover?.focusing || astra?.active() || uiOpen || modes?.live) return; if (speedFx.cine(kind, t)) sfxTone(kind === 'crash' ? 90 : 150, .5, 'sine', .1); };
const combo = createCombo({ S, host: $('hud'), fmt, car: () => player?.car, time: () => game.time, whoosh: (s, p) => speedFx.whoosh(s, p), tick: n => sfxTone(520 * 2 ** (Math.min(n, 14) / 12), .09, 'triangle', .1),
	lost: () => sfxTone(140, .35, 'sawtooth', .07), pay: (v, n) => { S.cash += v; did('combo', n); sfxTone(1040, .1, 'sine', .08); sfxTone(1560, .16, 'sine', .07); }, jumped: (t, m) => { did('jump', 1); if (m > (S.leapBest || 0)) { S.leapBest = m; if (m > 40) toast(`🏆 점프 신기록 · ${m}m`); } } });
const spikes = createSpikes({ scene, ground: groundY, hit: c => { for (let i = 0; i < 3; i++) setTimeout(() => sfxNoise(.5, 'bandpass', 700 - i * 120, .8, .16), i * 70); game.shake = Math.max(game.shake || 0, .7); c.vel.multiplyScalar(.8); toast('💥 스파이크를 밟았어요 · 타이어가 터져서 잠시 느려져요'); combo.lose(); }, jumped: () => combo.extra(400, '스파이크 뛰어넘기!') });
// jump ramps on open ground with room to land: [x, z, direction, length, width, height]
LP.buildRamps([[420, 480, 6], [400, 1840, 6], [760, 1230, 4], [2260, 20, 0], [-18156, -11950, 5], [-6073, -12240, 1], [-10428, -12370, 7], [-6238, -10900, 0]].map(([x, z, q]) => [x, z, q * Math.PI / 4, 14, 6.4, 2.6]), { scene, relief, base: (x, z) => SE.onLevel(1e4, () => baseY(x, z)) });
const slow = { on: false, gauge: 8 };
const snd = createSound({
	air: c => ctl.air(c),
	audio, S, camera, get cars() { return cars; }, get npcs() { return npcs; }, get game() { return game; }, get isMobile() { return isMobile; }, player: () => player, night: () => night.value, rain: () => weather.kind.rain, storm: () => disasters.sound(),
	blocked: () => blockedNow,
	siren: () => sirenCar, hosing: () => rescue.hosing(),
	remotes: () => online?.on ? online.remotes() : [],
	sexOf: n => sexOfPerson(n),
	ground: groundKind,
	sea: (x, z) => shore(x, z),
	wall: (o, d, m) => game.inside || o.x > 5000 ? m : raySolids(o, d, m), // how far sound travels from o along d before a building stops it
});
function groundKind(x, z) {
		if (SP.inSpace(x)) return 'grass'; if (SE.inSeoul(x, z) && !(disasters.water > -.3)) { if (weather.st.snow > .4) return 'gravel'; const q = SE.at(x, z); if (q.road || q.walk || q.up) return 'hard'; const c = SE.coverAt(x, z); return c === 5 || c === 8 ? 'gravel' : c >= 3 && c <= 6 || c === 10 ? 'grass' : 'hard'; }
		if (disasters.water > -.3 && disasters.depth({ x, y: groundY(x, z), z }) > .06) return 'water';
		if (weather.st.snow > .4) return 'gravel';
		const s = surf(x, z); if (s === SURF.ROAD || s === SURF.WALK || s === SURF.BRIDGE || s === SURF.PIER) return 'hard';
		if (south(x, z) && s === SURF.PATCH) return desert(x, z) > .5 || coast(x, z) < 46 ? 'gravel' : 'grass'; if (south(x, z) && !cityAt(x, z)) return 'hard';
		if (s === SURF.LOW) return 'gravel'; if (s === SURF.PATCH) return 'grass';
		const D = districtAt(x, z); if (D) return SOFT.has(D[0]) ? 'grass' : 'hard';
		const b = world.bounds; if (!south(x, z) && (x < b.X0 || x > b.X1 || z < b.Z0 || z > b.Z1)) return shore(x, z) > .85 ? 'gravel' : 'grass';
		const L = world.lots.find(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1);
		return ({ park: 'grass', woods: 'grass', farm: 'grass', pitch: 'grass', homes: 'grass', home: 'grass', beach: 'gravel' })[L?.special] || 'hard';
}
// what the tyres stand on: mu = grip, soft = how much it holds a car back, rough = bumps in metres, y = height of the drawn surface (for tyre marks)
const TARMAC = { mu: 1, soft: 0, rough: .004, y: (x, z) => groundY(x, z) + .03 }, TRACK = { ...TARMAC, rough: .002, y: () => CURB + .085 }, HILLROAD = { ...TARMAC, y: (x, z) => groundY(x, z) + .125 };
const GRASS = { mu: .66, soft: 1.3, rough: .022, y: groundY }, GRAVEL = { mu: .6, soft: 2, rough: .017, y: groundY }, DIRT = { mu: 1, soft: .3, rough: .013, y: groundY };
function carSurface(x, z) {
	const s = surf(x, z); if (!SP.inSpace(x) && (s === SURF.ROAD || s === SURF.WALK || s === SURF.BRIDGE || s === SURF.PIER)) return TARMAC;
	if (s === SURF.PATCH) { if (SE.inSeoul(x, z)) { const k = groundKind(x, z); return k === 'grass' ? GRASS : k === 'gravel' ? GRAVEL : TARMAC; } if (south(x, z)) return desert(x, z) > .5 ? GRAVEL : GRASS; const p = patchAt(x, z); if (p?.id === 'mount' && trips?.moto.dirt(x, z)) return DIRT; return p?.path && p.near(x, z)[0] < 4.8 ? HILLROAD : GRASS; }
	if (world.circuit && districtAt(x, z)?.[0] === 'circuit') { if (world.circuit.path.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 49)) return TRACK; return GRASS; }
	const k = groundKind(x, z); return k === 'grass' || k === 'water' ? GRASS : k === 'gravel' ? GRAVEL : TARMAC;
}
const SOFT = new Set(['mountain', 'lakepark', 'drill', 'army', 'warbase', 'paddy', 'farmland', 'village', 'golf', 'wind', 'ranch', 'forest', 'rock', 'island', 'central', 'airport']); // districts one walks on grass or earth
// 0 in town, 1 at the water's edge and beyond
function shore(x, z) {
	return world.island && !SP.inSpace(x) ? clamp(1 - (shoreDist(x, z) - 26) / 90, 0, 1) : 0;
}
// pos: where the shot was fired when it was not the player
function sfxShot(kind, distGain = 1, type = kind, quiet = false, pos = null) {
	if (snd.shot(type, distGain, quiet, pos)) return;
	const ctx = audio.ctx; if (!ctx) return;
	const t = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = audio.noise;
	const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(kind === 'shotgun' ? 2200 : 3500, t); f.frequency.exponentialRampToValueAtTime(300, t + .25);
	const g = ctx.createGain(); const v = (kind === 'shotgun' || kind === 'sniper' ? .9 : kind === 'smg' ? .45 : kind === 'rifle' ? .7 : .6) * distGain;
	g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + (kind === 'shotgun' ? .5 : kind === 'sniper' ? .9 : kind === 'rifle' ? .38 : .28));
	src.connect(f); f.connect(g); g.connect(audio.master); src.start(t, rand()); src.stop(t + .6);
	const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + .12);
	const og = ctx.createGain(); og.gain.setValueAtTime(v * .8, t); og.gain.exponentialRampToValueAtTime(.001, t + .15);
	o.connect(og); og.connect(audio.master); o.start(t); o.stop(t + .2);
}
function sfxTone(freq, dur = .12, type = 'sine', vol = .15) {
	const ctx = audio.ctx; if (!ctx) return;
	const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
	o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
	o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + dur + .02);
}
function sfxBoom(vol = 1, pos = null) {
	if (snd.boom(vol, pos)) return;
	const ctx = audio.ctx; if (!ctx) return;
	const t = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = audio.noise;
	const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.2);
	const g = ctx.createGain(); g.gain.setValueAtTime(vol * 1.2, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6);
	src.connect(f); f.connect(g); g.connect(audio.master); src.start(t, rand() * .2); src.stop(t + 1.7);
	const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine';
	o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + .8);
	og.gain.setValueAtTime(vol * .9, t); og.gain.exponentialRampToValueAtTime(.001, t + .9);
	o.connect(og); og.connect(audio.master); o.start(t); o.stop(t + 1);
}
function sfxSplash(vol = .5, soft = false) {
	if (snd.foley(soft ? 'swim' : 'splash', soft ? .25 + vol * 2 : Math.min(1, .35 + vol))) return;
	const ctx = audio.ctx; if (!ctx) return;
	const t = ctx.currentTime, d = soft ? .45 : .9, src = ctx.createBufferSource(); src.buffer = audio.noise;
	const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .6; f.frequency.setValueAtTime(soft ? 900 : 2200, t); f.frequency.exponentialRampToValueAtTime(soft ? 420 : 380, t + d);
	const g = ctx.createGain(); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + (soft ? .12 : .02)); g.gain.exponentialRampToValueAtTime(.001, t + d);
	src.connect(f); f.connect(g); g.connect(audio.master); src.start(t, rand()); src.stop(t + d + .05);
}
function sfxThud(vol = .4) {
	if (snd.thud(vol)) return;
	const ctx = audio.ctx; if (!ctx) return;
	const t = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = audio.noise;
	const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
	const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
	src.connect(f); f.connect(g); g.connect(audio.master); src.start(t, rand()); src.stop(t + .35);
}

function sfxNoise(vol, type, f0, q, dur) {
	const ctx = audio.ctx; if (!ctx) return;
	const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = audio.noise;
	f.type = type; f.frequency.value = f0; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
	src.connect(f); f.connect(g); g.connect(audio.master); src.start(t, rand()); src.stop(t + dur + .02);
}
function sfxGlass(v = .6) { sfxNoise(v * .5, 'highpass', 3800, .7, .35); for (let i = 0; i < 4; i++) sfxTone(2400 + rand() * 3800, .12 + rand() * .25, 'sine', v * .06); }
function sfxMetal(v = .5) { sfxNoise(v * .7, 'bandpass', 700 + rand() * 500, 2.5, .22); sfxTone(180 + rand() * 90, .25, 'triangle', v * .16); sfxTone(610 + rand() * 260, .18, 'sine', v * .07); }

// ================================================================ input
const keys = new Set(), pressed = new Set();
const mouse = { dx: 0, dy: 0, left: false, right: false, clicked: false, locked: false, lastMove: 0, noLock: false, drag: false };
let uiOpen = null; // 'pause'|'shop'|'map'|null
// The player's own key layout (keymap.js): everything below and in the other files asks for the usual keys, whatever is pressed for them.
const heldKeys = new Map(); // key that is down -> what it meant when it went down
function pressKey(p) { // true: it means something
	const k = heldKeys.get(p) ?? keymap.to(p); if (k == null) return null; heldKeys.set(p, k);
	if (k === '!left' || k === '!right') { if (!keys.has(k)) { keys.add(k); if (game.started && !uiOpen && !photo.active && !isTouch) { if (k === '!left') mouse.left = mouse.clicked = true; else mouse.right = true; } } return k; }
	if (!keys.has(k)) pressed.add(k); keys.add(k); return k;
}
function releaseKey(p) { const k = heldKeys.get(p) ?? keymap.to(p); heldKeys.delete(p); if (k == null) return; keys.delete(k); if (k === '!left') mouse.left = false; else if (k === '!right') mouse.right = false; }
// Mouse lock. While playing, the cursor belongs to the game; only ESC (or opening a window) frees it.
// Browsers refuse a lock request that has no recent click or key press behind it (the town takes seconds to build after
// "start"), and for about a second after ESC. A refusal is therefore normal: retry while the click still counts, then wait
// for the next click or movement key (#lockHint says so). Only a browser that refuses clicks too, and never locked once,
// gets the "hold a mouse button and drag to look" fallback, and every click there tries the lock again.
const plock = { ever: false, tries: 0, badClicks: 0, timer: 0, lostT: -1e9, escT: -1e9, prev: 0, prevT: 0, frameMs: 16 };
const wantsLock = () => !isTouch && game.started && !uiOpen && !photo.active && !blockedNow && !mouse.pad;
function lockPointer() {
	plock.tries = 0;
	requestLock();
}
function requestLock() {
	clearTimeout(plock.timer); plock.timer = 0;
	if (isTouch) { mouse.noLock = false; return; }
	if (!canvas.requestPointerLock) { mouse.noLock = true; return; }
	if (document.pointerLockElement === canvas) return;
	// a window was closed with ESC: a lock taken while that key is still down is dropped at once, which would open the menu
	if (keys.has('escape') && performance.now() - plock.escT < 1000) { plock.timer = setTimeout(() => { plock.timer = 0; if (wantsLock()) requestLock(); }, 60); return; }
	try { canvas.requestPointerLock()?.catch?.(lockRefused); } catch { lockRefused(); }
}
function lockRefused() { // can be called twice for one refusal (promise and event)
	if (plock.timer || mouse.locked || mouse.noLock || !wantsLock()) return;
	if (navigator.userActivation && !navigator.userActivation.isActive) return; // needs a new click or key press
	if (++plock.tries <= 5) { plock.timer = setTimeout(() => { plock.timer = 0; if (wantsLock()) requestLock(); }, 350); return; }
	if (!plock.ever && ++plock.badClicks >= 2) { mouse.noLock = true; toast('마우스를 누른 채 끌어서 둘러보세요'); }
}
setInterval(() => { $('lockHint').hidden = !wantsLock() || mouse.locked || mouse.noLock || !!plock.timer; }, 250);
// Some browsers report a single huge jump while the mouse is locked, which would throw the view around.
function mouseSpike(e) {
	const now = performance.now(), m = Math.hypot(e.movementX, e.movementY), prev = now - plock.prevT < 120 ? plock.prev : 0;
	plock.prev = m; plock.prevT = now;
	return m > clamp(plock.frameMs * 12, 250, 700) && m > prev * 5;
}
addEventListener('keydown', e => {
	if (e.isComposing && e.keyCode === 229 && !e.code) return;
	const p = keyOf(e), typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);
	if (game.started && (['tab', ' ', 'arrowup', 'arrowdown'].includes(p) || !uiOpen && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && keymap.taken(p))) e.preventDefault();
	const k = pressKey(p); if (!k) return;
	if (k === 'escape') { if (!e.repeat) { plock.escT = performance.now(); onEscape(); } }
	else if (!e.repeat && !mouse.locked && !mouse.noLock && /^([wasd ]|arrow.+)$/.test(k) && wantsLock()) lockPointer();
});
addEventListener('keyup', e => {
	const k = keyOf(e);
	releaseKey(k);
	// macOS swallows keyup for other keys while Cmd is held, so they would stay "stuck"
	if (k === 'meta') { keys.clear(); heldKeys.clear(); }
});
addEventListener('blur', () => { keys.clear(); heldKeys.clear(); mouse.left = mouse.right = mouse.drag = false; });
canvas.addEventListener('mousedown', e => {
	audioInit();
	if (!game.started || uiOpen) return;
	if (photo.active) { photo.drag = true; return; }
	if (isTouch) return;
	if (e.button === 1 || e.button > 2) { if (keymap.taken('mouse' + e.button)) { e.preventDefault(); pressKey('mouse' + e.button); } return; }
	if (!mouse.locked && !mouse.noLock) { lockPointer(); return; }
	if (mouse.noLock) {
		lockPointer();
		// fallback without pointer lock: drag to look, a click without dragging fires once (on mouseup)
		mouse.drag = true; mouse.dragDist = 0;
		if (e.button === 2) mouse.right = true;
		return;
	}
	if (e.button === 0) { mouse.left = true; mouse.clicked = true; }
	if (e.button === 2) mouse.right = true;
});
addEventListener('mouseup', e => {
	if (heldKeys.has('mouse' + e.button)) { e.preventDefault(); releaseKey('mouse' + e.button); return; }
	if (mouse.noLock && mouse.drag && e.button === 0 && mouse.dragDist < 6 && game.started && !uiOpen) mouse.clicked = true;
	if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; photo.drag = false; mouse.drag = false;
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
	if (mouse.locked && !isTouch && mouseSpike(e)) return;
	if (mouse.locked || photo.drag || (mouse.noLock && mouse.drag && game.started && !uiOpen)) { mouse.dx += e.movementX; mouse.dy += e.movementY; mouse.lastMove = performance.now(); if (mouse.drag) mouse.dragDist = (mouse.dragDist || 0) + Math.abs(e.movementX) + Math.abs(e.movementY); }
});
canvas.addEventListener('wheel', e => { if (photo.active) { photoSpeed(-Math.sign(e.deltaY)); return; } if (game.started && !uiOpen) { const dir = Math.sign(e.deltaY); if (arms.open) arms.step(dir); else cycleWeapon(dir); } }, { passive: true });
document.addEventListener('pointerlockerror', lockRefused);
document.addEventListener('pointerlockchange', () => {
	if (isTouch) { if (document.pointerLockElement) document.exitPointerLock(); return; }
	mouse.locked = document.pointerLockElement === canvas;
	mouse.dx = mouse.dy = 0;
	if (mouse.locked) {
		mouse.noLock = mouse.drag = false; plock.ever = true; plock.badClicks = 0;
		if (!wantsLock()) document.exitPointerLock(); // a window opened before the lock arrived (phone -> map)
		return;
	}
	mouse.left = mouse.right = false; plock.lostT = performance.now();
	if (wantsLock() && !game.fading) openPause();
});
function onEscape() {
	if (!game.started) return;
	if (photo.active) { exitPhoto(); return; }
	if (uiOpen === 'shop') { if (!carShop?.back()) closeShop(); return; }
	if (uiOpen === 'mini') { fun.closeMini(); return; }
	if (uiOpen === 'phone') { closePhone(); return; }
	if (uiOpen === 'map') { closeBigMap(); return; }
	if (uiOpen === 'net') { closeNet(); return; }
	if (uiOpen === 'rank') { rank.close(); return; }
	if (uiOpen === 'admin') { admin.close(); return; }
	if (uiOpen === 'padedit') { padEditor.close(false); return; }
	if (uiOpen === 'keys') { keyPanel.close(); return; }
	if (uiOpen === 'pause') { if (performance.now() - plock.lostT > 300) closePause(); return; } // the ESC that freed the mouse may arrive as a key too
	openPause();
}

// ================================================================ game state
const game = { started: false, time: 0, paused: false, fading: false, wanted: 0, heat: 0, lastSeen: 0, escape: 0, crimeFlash: 0, job: null, dead: false, hurt: 0, msgT: 0, hitMark: 0 };
const cars = [], npcs = [], effects = [], decals = []; let marks = null; // tyre marks
let flow = null, crowd = null; const crowdList = []; // the traffic and the walking crowd further off (flow.js, crowd.js)
const DENSITY = () => ({ min: .5, low: .65, medium: .8, high: 1, ultra: 1.15 })[S.quality] || 1; // how full the streets are, by graphics setting
const AIVOICE = { fn: (n, kind) => snd.voice(n, kind) }; // (person, kind) => plays a spoken line
let player, tutCar = null;
const tut = { on: false, i: 0, look: 0, walk: 0, run: 0, jumps: 0, views: 0, hits: 0, photo: false, t: 0 };

// ================================================================ world build (deferred until start so the intro paints first)
// realistic people/weapons/props are downloaded on demand; low-end machines keep the light procedural models
const useRealModels = () => (S.real || 'auto') === 'on' || ((S.real || 'auto') === 'auto' && !isLow());
// low quality (what phones start with): real people all the same, a few at a time and with small pictures, but no real weapons, props and walls
const litePeople = () => !useRealModels() && (S.real || 'auto') === 'auto' && S.quality === 'low' && !S.plainPeople, realPeople = () => useRealModels() || litePeople();
let fun = null; // minigames + big heist (fun.js)
let story = null; // story missions (story.js)
let trophies = null; // achievements and golden bottles (trophies.js)
let daily = null; // three missions a day (daily.js)
let earn = null; // learning to earn money, and what to do next (earn.js)
let continent = null; // the land in the south (continent.js)
let stations = null; // the subway stations below it (seoulstations.js)
let halls = null; // the big buildings in it that one can walk into (seoulhalls.js)
let seoul = null; // the real Seoul in the north (seoulview.js)
let yearly = null; // festivals (yearly.js)
let bosing = null; // the bell of Jonggak (bosingak.js)
let trips = null; // things to do in the new districts (trips.js)
let living = null; // home interiors, fight club, fishing, the farm (living.js)
let carShop = null; // the cards and the 3D page of the car shop (carshop.js)
let fitting = null; // the clothing shop's preview and character looks (fitting.js)
let life = null; // clothes, barber/tattoo, stocks (life.js)
let biz = null; // shops and companies to own (business.js)
let gfx = null, bullets = null; // smoke, cases, streaks; bullets on their way (gunfx.js)
let boomfx = null; // flying chunks and scorch marks (boomfx.js)
let treads = null; // splashes, water columns, spray from wheels, footprints (treads.js)
let fxi = null; // dents, breakable things, recoil, hit feedback (impact.js)
let hangarAt = null; // aircraft opened in the hangar shop
let craft = null; // boats, yacht, helicopter, plane (craft.js)
async function buildEverything() {
	const rest = isMobile ? () => new Promise(r => setTimeout(r, 25)) : undefined; renderer.resetState(); thrifty(isMobile, renderer.getContext()); renderer.resetState();
	SE.io.url = assetUrl; try { await SE.loadSeoul(); joinSeoul(); layOut(); mapRivers(); } catch (e) { console.error('seoul', e); } // without it the old map still works
	await buildWorld(scene, { night, light: isMobile || isLow(), rest }); await rest?.();
	// real cars draw less than the old stand-ins, so every quality level gets them
	RC.state.on = S.real !== 'off'; RC.state.light = isMobile || isLow(); setPhone(RC.state.light);
	if (useRealModels()) {
		AS.start({ aniso: Math.min(isMobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy()), player: S.avatar ?? 0, light: isMobile, people: isMobile ? [8, 6, 4][blackbox.safe] : S.quality === 'medium' ? 14 : 24 });
		const put = (all = true) => { chunkObjs = null; if (all) { continent?.redo(); seoul?.redo(); } HS.refresh(); }; if (isMobile) AS.swapProps(scene, world, () => player?.pos, put); else AS.swapProps(scene, world).then(() => put());
		AS.swapTextures(world);
	} else if (litePeople()) AS.start({ aniso: 2, player: S.avatar ?? 0, light: true, lite: true, people: isMobile ? 6 : 10 });
	HS.attach(world, scene);
	marks = DV.createMarks(scene, isMobile ? 300 : 900);
	buildGrid(); continent = startContinent(); seoul = startSeoul(); if (seoul) halls = createHalls({ scene, world, M: world.materials, isMobile, addToGrid, removeFromGrid, player: () => player || { pos: new V3(9e3, 0, 0) }, night, npcs, camera, spawnCar: hallCar, inside: () => game.inside?.back, guard: (h, at) => ai?.squad.guard(h, at) });
	if (halls) halls.stations = stations = createStations({ halls, S, game, toast, fmt, save, npcs, addToGrid, removeFromGrid, root: seoul.root, pressed, exitsNear, player: () => player, Human, isMobile, tone: sfxTone, real: realPeople, snap: () => { camState.snap = true; }, still: () => { render(0); return renderer.domElement; }, settle: n => placeNPC(n, player.pos) });
	if (seoul && halls) guarded('trains', () => { trains = createTrains({ scene, S, game, isMobile, player: () => player, camState, cars, toast, fmt, save, tone: sfxTone, pressed, night, Human, real: realPeople, hurt: d => hurtPlayer(d), wreck: (c, vx, vz) => { c.vel.set(vx, vz); if (!c.wrecked) explodeCar(c); } }); });
	gfx = createGunFx({ scene, camera, night, groundY, floorY, mobile: isMobile, sound: (key, p, vol) => snd.gun(key, p, vol) });
	const _bl = { dir: new V3(), col: new THREE.Color(), amb: new THREE.Color(), night: 0 };
	const airLight = () => { const n = night.value; _bl.night = n; _bl.dir.copy(sun.position).sub(sun.target.position).normalize(); _bl.col.copy(sun.color).multiplyScalar(clamp(sun.intensity / 3.2, 0, 1.25) * (1 - n * .9)); _bl.amb.setRGB(.62 - .575 * n, .64 - .57 * n, .68 - .56 * n); return _bl; };
	plainPuffs = createBoom({ ...boomKit, light: isMobile, fxLight, sky: { sun, fog: () => scene.fog } }); scene.add(plainPuffs.mesh);
	if (!isMobile) loadFilm(renderer, false);
	boomfx = createBoomFx({ dug: (x, z) => relief.at(x, z) < -.08, scene, camera, mobile: isMobile, groundY: (x, z) => x > 5000 ? -1e3 : SW.offshore(x, z) > 0 ? SW.WATER_Y : groundY(x, z), smoke: (p, col, s, l) => smoke(p, col, s, l), flame: (p, s, l, v) => fireBlob(p, s, l, v), wind: () => { try { return weather.st.wind; } catch { return null; } },
		light: airLight, wet: (x, z) => x < 5000 && SW.offshore(x, z) > 0, sink: (x, y, z) => { if (x > 5000 || !(SW.offshore(x, z) > 0)) return false; treads.step(x, SW.WATER_Y - .2, z, 0, 1, 4, null); return true; } });
	treads = createTreads({ scene, mobile: isMobile, light: airLight, water: waterAt, puddle: puddleHere, ground: softGround,
		street: (x, z) => { const s = surf(x, z); return (s === SURF.ROAD || s === SURF.WALK) && surf(x + .75, z + .75) === s && surf(x - .75, z - .75) === s && surf(x + .75, z - .75) === s && surf(x - .75, z + .75) === s ? groundY(x, z) + .015 : null; } });
	waterFx.use(treads);
	bullets = createBullets({ ray: shootRay, streak: (a, b) => gfx.streak(a, b), hit: bulletHit });
	const forTiles = () => world.tileHooks.push((q, on) => { if (!on) { fxi.ruin.forget(q); fxi.br.leave(q); } else for (const m of q.on.meshes) if (m.userData.propKey) fxi.br.adopt(m, q); });
	fxi = createImpact({ scene, camera, mobile: isMobile, cars, player: () => player, remotes: () => online.on ? online.remotes() : [], smoke, $, sfx: { at: snd.at, thud: sfxThud, glass: sfxGlass, metal: sfxMetal, tick: k => sfxTone(k === 'kill' ? 520 : k === 'head' ? 1500 : 1050, k === 'kill' ? .09 : .03, 'triangle', k === 'kill' ? .12 : .07), shake: v => { game.shake = Math.max(game.shake || 0, v); } }, ruin: {
		inside: () => game.inside?.back || null, crush: b => crush(b),
		rumble: (p, v) => { if (!audio.ctx) return; v *= clamp(1.1 - camera.position.distanceTo(p) / 420, 0, 1); if (v < .03) return; sfxNoise(.5 * v, 'lowpass', 190, .7, 3.4); sfxNoise(.32 * v, 'bandpass', 620, .8, 2.2); sfxThud(v); setTimeout(() => sfxNoise(.4 * v, 'lowpass', 420, .6, 2.6), 700); },
	} }); forTiles();
	craft = createCraft({
		scene, camera, get S() { return S; }, game, player: () => player, keys, pressed, touchState, get isTouch() { return isTouch; }, wheelSteer, toast, fmt, save, camState,
		shake: v => { game.shake = Math.max(game.shake || 0, v); },
		hurt: n => { if (!isGod()) S.health = Math.max(1, S.health - n); },
		placePlayer: q => { player.pos.set(q.x, groundY(q.x, q.z), q.z); player.vel?.set(0, 0, 0); },
		setSpeedInfo: h => { game.objOverride = h; },
		peace: noFight, safeAt: p => !!(schools?.safe(p) || concert?.safe(p)), provoke: noWay, mouse, blast, gunRay, boomFx: blastFx, hurtAir: d => hurtPlayer(d), tone: sfxTone, boom: sfxBoom, thud: sfxThud, foley: snd.foley, smoke, flame: fireBlob, smokeTex, flashTex, day: () => 1 - night.value,
		remotes: () => online.on ? online.remotes() : [], myId: () => online.id, emit: m => online.emit(m),
		attack: () => guard.drop(), nuke: p => dev.nuke(p, MD.WEAPONS.find(w => w.type === 'nuke')),
		openHangar: t => { hangarAt = t || null; openShop('air'); },
		// what a guided missile may chase
		targets: () => [
			...(game.heli ? [{ pos: game.heli.pos, foe: true, air: true, gone: () => !game.heli }] : []),
			...online.remotes().filter(r => !r.s?.d && !friendly(r)).map(r => ({ pos: r.pos, id: r.id, foe: true, air: !!r.air, gone: () => !!r.s?.d })),
			...cars.filter(c => !c.wrecked && !c.owned && c !== player.car).map(c => ({ pos: c.pos, foe: c.police, gone: () => c.wrecked })),
			...(army?.foes || []).map(f => ({ pos: f.pos, foe: true, air: f.unit.kind !== 'tank', gone: () => f.dead })),
		],
		hitTest: (q, r) => army?.foes.some(f => f.pos.distanceTo(q) < r + f.r) || (game.heli && game.heli.pos.distanceTo(q) < r + 2) || online.remotes().some(o => !o.s?.d && !friendly(o) && o.pos.distanceTo(q) < r + (o.air ? 4 : 0)) || npcs.some(n => !n.dead && n.pos.distanceTo(q) < r) || cars.some(o => !o.wrecked && o !== player.car && o.pos.distanceTo(q) < r + 1),
	});
	craft.init();
	fun = createFun({
		S, $, fmt, toast, save, game, player: () => player, nearestNode, neighbors, nodeXZ, setWaypoint, farSpot, bank: () => banks().find(b => b.title === '응애 중앙은행') || banks()[0], startHeist, closeShop, closePhone,
		beep: f => sfxTone(f, .12, 'sine', .08), hits: () => tut.hits, rot: () => touchRot, crimePoi: () => world.pois.crime,
		setUi: v => { uiOpen = v; if (v) document.exitPointerLock?.(); else lockPointer(); },
	});
	carShop = createCarShop({ S, $, fmt, save, renderer, isOpen: () => uiOpen === 'shop', buy: buyCar, turn: tdelta, inUse: real => cars.some(q => q.V.real === real) });
	fitting = createFitting({ S, $, save, shaped: s => body.shaped(s), grown: () => body.on && (Math.abs(body.f) > .05 || body.m > .05), toast, renderer, scene, player: () => player, isOpen: () => uiOpen === 'shop', has: k => !trophies || trophies.has(k), how: k => trophies.how(k), suits: () => astra ? suitList() : [], wearSuit: k => astra.toggle(k), buySuit: k => suitBuy(k), money: v => fmt(v) });
	life = createLife({ S, $, fmt, toast, save, applyLook, fitting: () => useRealModels() ? fitting : null, phonePage, phoneBtn, reopen: k => { const st = $('shopList').scrollTop; openShop(k); $('shopList').scrollTop = st; } });
	drawStaticMap();
	// markers
	setupUnderworld();
	living = createLiving({ season: () => seasons.id(), carCare, shopOpen: () => uiOpen === 'shop', canSurrender: () => !game.heist && !game.story && !trips?.hot, surrender: () => { callOff(); toast('벌금을 내고 수배가 풀렸어요'); }, alarm: () => schools?.angry > 0, moreDoors: (p, r) => p.x < 5000 ? seoul?.doorsNear(p, r) : null,
		cityView: createCityView({ scene, renderer, sun, lamps: lampLights, night, cars, light: isMobile || isLow() }),
		renderer, sun, hemi, scene, camera, S, $, game, npcs, keys, pressed, mouse, touchState, toast, fmt, save, Human, phonePage, phoneBtn, setWaypoint, sleep, drink: n => street.drink(n), sober: n => street.sober(n), openShop, closeShop, closePhone, skill, skillUp, body, eat, gestHands: h => MO.gestHands(h), buffM, selectWeapon, arms: list => arms.screen(list, 'rack'), guns: () => arms,
		boom: boomCtx, addWanted, hideout: () => world.pois.crime, opened: b => { if (game.heist?.bank === b) game.heist.cracked = true; crewJob.opened(b); }, robbed: b => crewJob.robbed(b), suitOn: () => !!astra?.active(), noise: () => ai.lastNoise(), moving: () => walking(), armed: () => mouse.right && player.aim > .5 && !['fist', 'melee', 'throw'].includes(weapon().base) && !weapon().season && !weapon().cash, robWhy: () => game.story ? '스토리 미션을 먼저 끝내세요' : modes.live || modes.noCrime() || trips?.xmas.racing || trips?.boss.on ? '지금은 금고를 털 수 없어요' : '',
		get isTouch() { return isTouch; }, get biz() { return biz; }, isMobile, player: () => player, night: () => night.value, real: realPeople, tone: sfxTone, thud: sfxThud, swing: snd.swing, blood: bloodPuff,
		reopen: k => { const st = $('shopList').scrollTop; openShop(k); $('shopList').scrollTop = st; },
		label: h => hint(h), amountBox, inMoney: n => money(n), openApp: id => { openPhone(); phoneApp(id); }, openMini: k => fun.openMini(k), snap: () => { camState.snap = true; },
		showAvatar: () => { AS.wantAvatarIdx(player.model, S.avatar ?? 0); player.model.visible = true; },
		dive: () => dive, houses: () => HOUSES.filter(h => S.houses?.includes(h.id)),
		addMarker: (pos, col, k) => markers.push(makeMarker(pos, col, k)),
		recull: () => { cullChunks.n = -1; }, camPos: () => camState.pos, remotes: () => online.on ? online.remotes() : [], net: () => online, pals: () => pals,
		setFar: f => { camera.far = f; camera.updateProjectionMatrix(); },
		hideCity: () => { for (const n of npcs) { n.model.visible = false; AS.wantAvatar(n.model, false); } for (const c of cars) c.obj.visible = false; },
		touchLabels: l => { $('fireBtn').textContent = l?.fire || '사격'; $('aimBtn').textContent = l?.aim || '조준'; if (!l) $('aimBtn').classList.remove('lit'); },
	});
	const doorsteps = [...Object.values(world.pois).filter(q => q && q.x != null), ...world.stores, ...HOUSES, ...GARAGES];
	living.placeSpots(doorsteps);
	biz = createBusiness({
		scene, camera, S, $, game, cars, npcs, npcGun, pressed, toast, fmt, save, phonePage, phoneBtn, openShop, closeShop, closePhone, setWaypoint, startGig, randStop, passenger: gigPassenger, tone: sfxTone,
		player: () => player, quiet: () => modes.live, leave: () => living.leave(), reopen: k => { const st = $('shopList').scrollTop; openShop(k); $('shopList').scrollTop = st; },
		repaint: (c, col) => { const from = c.paintMat || c.obj.userData.bodyMat, to = MD.paint(col); c.obj.traverse(o => { if (o.isMesh && o.material === from) o.material = to; }); c.paintMat = c.obj.userData.bodyMat = to; c.color = col; },
		companyTaxi: col => { const a = player.camYaw, r = new V3(-Math.cos(a), 0, Math.sin(a)), c = new Car('taxi', col, player.pos.x + r.x * 4 + Math.sin(a) * 3, player.pos.z + r.z * 4 + Math.cos(a) * 3, a, {}); c.fleet = col; c.hand = true; c.oneOff = true; return c; },
	});
	biz.place(doorsteps);
	trips = createTrips({
		farm: () => living?.farm,
		waterFx, splash: sfxSplash, skill, hat: col => CU.hat(player.model, col && !astra?.active() ? col : null, AS, makeHelmet),
		wet: () => wetGrip(),
		scene, camera, S, game, player: () => player, keys, pressed, mouse, touchState, isTouch: () => isTouch, view: () => S.view, toast, fmt, save, setWaypoint, phonePage, phoneBtn, closePhone, openPhone, setUi: v => { uiOpen = v; if (v) { keys.clear(); mouse.left = mouse.right = false; document.exitPointerLock?.(); } else lockPointer(); }, blocked: blockedWhy, crime: n => addWanted(n), hideout: id => modes.locals.hideout(id), raidHideout: (id, more) => modes.locals.raidAt(id, more), copsNear: r => copsNear(r), calm: () => callOff(), VEHICLES: MD.VEHICLES, travel: (q, title, text, then) => carryTo(q, title, text, then), crimePoi: () => world.pois.crime, dealerGone: id => modes.locals.dealerGone(id),
		cars, Car, board: c => boardCar(c), spawnTraffic, online, army: () => modes.locals.army, alarm: g => modes.locals.alarm(g), eject: () => craft.eject, raySolids, aimRay, tracer, night: () => night.value,
		tone: sfxTone, thud: sfxThud, sfx: f => sfxTone(f, .16, 'sine', .1), shotSound: at => sfxShot('pistol', .35, 'pistol', true, at), snap: () => { camState.snap = true; }, shake: v => { game.shake = Math.max(game.shake || 0, v); },
		marker: (x, y, z, col) => { const m = makeMarker(new V3(x, y, z), col, 'trip'); markers.push(m); return m; }, ui: () => uiOpen, chat: t => chatLine(t),
		npcs, ai: () => ai, light: isMobile || isLow(), leave: () => exitCar(true), wear: (on, id = 'santa') => { S.eventSuit = on ? id : null; fitting?.refresh(); save(); toast(on ? id !== 'santa' ? `🛡 ${CU.SUITS.find(q => q[0] === id)?.[1]} · 입었어요` : '🎅 산타 레이서 슈트를 입었어요' : '슈트를 벗었어요'); }, hold: type => selectWeapon(MD.WEAPONS.findIndex(w => w.type === type)),
		boom: boomCtx, hurt: hurtPlayer, knock: t => knockPlayer(t), suit: () => ({ on: !!astra?.active(), kill: !!astra?.killing, ...astra?.tier?.war }), tell: (k, l) => { if (superDev()) astra?.aide.say(k, l, { p: 3, gap: 9 }); }, noise: (v, type, f, dur, q) => audio.ctx && sfxNoise(v, type, f, q, dur), fxBoom: (p, r) => guarded('blastFx', () => blastFx(p, r)), paper: { burst: (...a) => trips?.xmas.paper.burst(...a) }, scare: (p, r) => scare(p, r, 'blast'),
		cloud: p => dev.cloud(p), aimMap: o => aimMap(o), deskWhy: () => !player || player.dead ? '지금은 쏠 수 없어요' : tut.on ? '튜토리얼을 먼저 끝내세요' : game.ride || game.drone || game.seat ? '내린 뒤에 쏘세요' : game.story ? '스토리 미션을 먼저 끝내세요' : modes.live ? '하던 모드를 먼저 끝내세요' : '', // the orbital cannon (cannon.js)
		reward: () => { const i = MD.WEAPONS.findIndex(w => w.type === 'gift'), w = MD.WEAPONS[i]; S.weapons[i] = true; S.ammo[i] = { mag: w.cap, res: w.reserve }; S.eventSuit = 'santa'; fitting?.refresh(); },
	});
	setupGangs();
	const giveCar = t => { S.cars.push(t); spawnOwned(t, S.cars.length - 1, true); setTimeout(() => toast(`🚗 ${MD.VEHICLES[t].name} 도착 · 폰 > 내 차에서 부르세요`), 5200); return MD.VEHICLES[t].name; };
	trophies = createTrophies({ S, $, game, fmt, toast, save, scene, player: () => player, groundY, tone: sfxTone, setWaypoint, closePhone, phonePage, phoneBtn, giveCar, worth: worthNow, unlocked: () => fitting?.refresh(), sparkle: p => { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 3; spark(p.clone(), new V3(Math.cos(a) * v, 2 + Math.random() * 3.5, Math.sin(a) * v), 0xffc83a); } } });
	daily = createDaily({ S, game, fmt, toast, save, player: () => player, setWaypoint, closePhone, phonePage, phoneBtn, open: id => phoneApp(id), places: () => places.all(), tell: (...a) => trophies.tell(...a),
		spots: k => k === 'gang' ? gangAreas.filter(t => !story?.beat(t.id)).map(t => ({ x: (t.x0 + t.x1) / 2, z: (t.z0 + t.z1) / 2, label: t.name + ' 동네' })) : k === 'bank' ? banks().map(b => ({ x: b.door.x, z: b.door.z, label: b.title })) : [k === 'arcade' ? { ...world.pois.arcade, label: '오락실' } : { ...world.pois.rangeLine, label: '사격장' }].filter(q => q.x != null),
		busy: () => !!(uiOpen || tut.on || earn?.on || game.story || game.wanted || game.heist || game.ride || game.inside || player?.dead || modes.live || trips?.busy), hello: t => isTouch ? askBar(t, '보기', () => { openPhone(); phoneApp('daily'); }) : trophies.tell('📅', '오늘의 임무 3개', `${t.split(' · ')[1]} · 폰 > 돈벌이 > 매일 임무`),
	});
	earn = createEarn({
		S, $, game, fmt, toast, save, player: () => player, tone: sfxTone, setWaypoint, closePhone, phonePage, phoneBtn, open: id => phoneApp(id), places: () => places.all(), fences: () => theft?.icons() || [], ownedCars: () => ownedCars(), groundY, dailyLeft: () => daily?.left || 0,
		marker: () => { const m = makeMarker(new V3(), 0x4ad0ff, 'tut'); markers.push(m); return m; }, tell: (...a) => trophies.tell(...a), ask: askBar, touch: () => isTouch && !mouse.pad, pad: () => !!mouse.pad, key: k => gamepad.name(k), say: t => isTouch || mouse.pad ? t : keymap.say(t, 'foot'), ui: () => uiOpen || (photo.active ? 'photo' : null),
		first: () => tut.on, away: () => !!(modes.live || trips?.busy || SP.inSpace(player.pos.x)),
		busy: () => !!(uiOpen || tut.on || game.story || game.wanted || game.heist || game.gig || game.job || game.ride || game.inside || player?.dead || modes.live || trips?.busy || !$('askBar').hidden),
	});
	yearly = createYearly({
		S, scene, camera, game, seasons, light: isMobile || isLow(), night: () => night.value, toast, tell: (...a) => trophies.tell(...a), tone: sfxTone, boom: v => sfxBoom(v), fmt, save, phonePage, phoneBtn, open: id => phoneApp(id), bell: () => bosing?.info(), guide: b => { closePhone(); if (!(S.waypoint && Math.hypot(S.waypoint.x - b.x, S.waypoint.z - b.z) < 25)) setWaypoint(b.x, b.z); toast('🔔 지도에 보신각을 표시했어요'); }, bring: toBell,
		busy: () => !!(uiOpen || tut.on || game.story || game.wanted || game.heist || game.ride || player?.dead || modes.live || trips?.busy),
	});
	story = createStory({
		S, $, game, fmt, toast, save, V3, player: () => player, npcs, cars, Car, npcGun, reset: n => ai.reset(n), groundY, walkable, solidsNear, ROAD, setWaypoint, addWanted, nearestNode, neighbors, nodeXZ, blast,
		addMarker: col => { const m = makeMarker(new V3(), col, 'story'); m.group.visible = false; markers.push(m); return m; }, tag: (k, q) => names.show(k, q),
		blocked: blockedWhy, touch: () => isTouch, ask: askBar, tone: sfxTone, phonePage, phoneBtn, closePhone, exitCar: () => exitCar(true),
		carName: t => MD.VEHICLES[t].name, gunName: t => MD.WEAPONS.find(w => w.type === t).name,
		giveCar,
		giveGun: t => { const i = MD.WEAPONS.findIndex(w => w.type === t), w = MD.WEAPONS[i]; S.weapons[i] = true; S.ammo[i] = { mag: weaponCap(i), res: w.reserve }; return w.name; },
		armUp: () => { // a mission with a fight starts with a gun in hand and full magazines
			const gun = i => S.weapons[i] && MD.WEAPONS[i].cap && !MD.WEAPONS[i].proj && !MD.WEAPONS[i].dev, fresh = !MD.WEAPONS.some((w, i) => gun(i)); if (fresh) S.weapons[1] = true;
			MD.WEAPONS.forEach((w, i) => { if (gun(i)) S.ammo[i] = { mag: weaponCap(i), res: Math.max(S.ammo[i].res, w.reserve) }; });
			if (isMelee(weapon()) && !player.car) selectWeapon(arms.list().find(gun) ?? 0); toast(fresh ? '🔫 덕배가 피스톨을 줬어요' : '🔫 덕배가 탄약을 채워 줬어요');
		},
	});
	for (const st of world.stores) markers.push(makeMarker(st, 0x3ad07a, 'store'));
	for (const [k, label, col] of [['crime', '불법 의뢰', 0xd23cff], ['realty', '부동산', 0x9fd7ff], ['dealer', '차량 구매', 0xe7ca79], ['gunshop', '총기 상점', 0xe7ca79], ['work', '배달 일', 0x7fe0a0], ['home', '집 · 저장', 0x9fd7ff], ['garage', '차량 수리', 0xe7ca79], ['hospital', '병원', 0xff8a8a]]) {
		if (world.pois[k]) markers.push(makeMarker(world.pois[k], col, k));
	}
	jobMarker = makeMarker(new V3(), 0xff9a3a, 'job'); jobMarker.group.visible = false; markers.push(jobMarker);
	tutMarker = makeMarker(new V3(), 0x4ad0ff, 'tut'); tutMarker.group.visible = false; markers.push(tutMarker);
}

// ---------------------------------------------------------------- markers (light beams)
const markers = []; let jobMarker, tutMarker;
function makeMarker(pos, color, kind) {
	const group = new THREE.Group();
	const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, forceSinglePass: true });
	const beam = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 40, 24, 1, true), beamMat); beam.position.y = 20;
	const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, .05, 8, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = Math.PI / 2; ring.position.y = .25;
	group.add(beam, ring); group.position.copy(pos); group.userData.skip = true;
	scene.add(group);
	return { group, beamMat, ring, kind, pos: group.position };
}

// ================================================================ vehicles
class Car {
	constructor(type, color, x, z, a, opts = {}) {
		this.type = type; this.V = MD.VEHICLES[type]; this.color = color;
		this.obj = MD.makeVehicle(type, color, { police: type === 'police' });
		AS.registerCar(this.obj);
		LOD.lazyModel(this.obj); LOD.lazy(this.obj.userData.body); for (const w of this.obj.userData.wheels) LOD.lazy(w.pivot);
		scene.add(this.obj);
		this.pos = new V3(x, 0, z); this.a = a; this.vel = new THREE.Vector2(); this.vf = 0; this.steer = 0; this.steerA = 0;
		this.throttle = 0; this.brake = false; this.hand = false;
		this.damage = 0; this.health = 100; this.owned = !!opts.owned; this.ai = opts.ai || null; this.police = type === 'police';
		this.driver = opts.driver ?? (this.ai ? 'npc' : null);
		this.roll = 0; this.pitch = 0; this.lastVf = 0; this.stuck = 0; this.honk = 0;
		this.radius = this.V.light ? .38 : Math.max(this.V.W, 1) / 2 + .15;
		this.occ = [];
		if (this.driver === 'npc') this.addOccupants();
		cars.push(this);
		this.sync();
	}
	// driver + passengers (1-4 people; police always two officers)
	addOccupants() {
		const u = this.obj.userData, base = this.V.model || this.type, bike = this.V.bike;
		const r = rand(), n = this.police || this.V.ems ? 2 : bike ? (r < .85 ? 1 : 2) : base === 'pickup' ? (r < .6 ? 1 : r < .9 ? 2 : 3) : r < .5 ? 1 : r < .78 ? 2 : r < .9 ? 3 : 4;
		const [sx, sy, sz] = u.seat;
		const seats = bike ? [[0, sy - .38, sz + .05], [0, sy - .3, sz - .42]] : base === 'pickup' ? [[sx, sy - .05, sz], [-sx, sy - .05, sz], [0, sy - .05, sz]] : [[sx, sy - .05, sz], [-sx, sy - .05, sz], ...(this.V.low ? [] : [[sx, sy, sz - .95], [-sx, sy, sz - .95]])];
		for (let i = 0; i < n && i < seats.length; i++) {
			const look = this.V.ems ? EMS_LOOK[this.V.ems]() : this.police ? { skin: MD.SKINS[(rand() * 5) | 0], hair: MD.HAIRS[0], shirt: '#1c2a44', pants: '#1a1d24' } : NPC_LOOKS();
			const o = MD.makeOccupant(look); o.position.set(...seats[i]);
			if (i > 0 && !bike) o.rotation.y = (rand() - .5) * .3; // passengers glance around
			u.body.add(o); this.occ.push(o);
		}
	}
	// every way to hurt a car goes through here, so armour holds against all of them; a wreck is set to 0 as it is
	get health() { return this.hp_; }
	set health(v) { this.hp_ = this.wrecked ? v : MD.plated(this.V, this.hp_, v); }
	clearOcc() { for (const o of this.occ) o.parent?.remove(o); this.occ = []; }
	get fwd() { return new THREE.Vector2(Math.sin(this.a), Math.cos(this.a)); }
	circles() {
		const f = this.fwd, o = this.V.L / 2 - this.radius;
		if (this.V.bike) return [[this.pos.x, this.pos.z]];
		return [[this.pos.x + f.x * o, this.pos.z + f.y * o], [this.pos.x - f.x * o, this.pos.z - f.y * o]];
	}
	// the player's own hands on the wheel: tyres, weight and springs (drive.js)
	handled(dt) {
		const V = this.V, nl = nosOf(V) || 1, bad = this.health <= 0 ? .2 : 1, sf = carSurface(this.pos.x, this.pos.z), wet = this.wet || 1;
		if (this.aloft) { LP.glide(this, dt, nosPush(this)); return; }
		(V.bike ? DV.stepBike : DV.stepCar)(this, dt, { surface: sf, wet, hold: (this.skillGrip || 1) * (this.flat > 0 ? .62 : 1), maxS: V.speed * bad * (this.nosOn ? 1.1 + nl * .03 : 1) * (this.flat > 0 ? .5 : 1), boost: this.nosOn ? 1.25 + nl * .1 : 1 });
		nosShove(this, dt);
		this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt; this.lastVf = this.vf; this.rough = sf.rough;
		marks.lay(this, sf.y, sf.mu < 1 ? 0 : this.slideNow * (wet < 1 ? .35 : 1), !(this.hand || this.spinNow > 0 || this.drift) || this.brk > .5, V.W * .11);
	}
	update(dt) {
		if (this.V.sky && skyCar.step(this, dt)) return; // in the air or on a wall (skycar.js)
		if (this.V.bike) { const e = WH.step(this, dt); if (e && this === player?.car) wheelieDone(e); }
		if (this.V.light && !this.driver && !this.wh && this.vel.lengthSq() < 1e-4 && this.pos.y - groundY(this.pos.x, this.pos.z) < .01) { this.vf = this.roll = this.pitch = 0; this.sync(dt); return; } // parked on its stand
		this.real = this === player?.car && !!this.gear && !this.ap && !this.taxi && !this.V.light && !this.V.dev && S.driveFeel !== 'easy';
		if (this.real) this.handled(dt); else if (this.V.dev && this === player?.car && this.gear && !this.ap) devCar.drive(this, dt); else this.simple(dt);
		const V = this.V, vf = this.vf, d = this.camD ?? 1e9, close = d < (isMobile ? 25 : 45);
		if (d < 220 || this === player?.car) DV.suspend(this, dt, this.axS, this.latA, !this.air && (close || this === player?.car) ? groundY : null, Math.abs(vf) > .5 && close ? this.rough ?? .004 : 0);
		fxi?.car(this, dt); // breakable things give way before the car is stopped
		if (!(this === player?.car && ghost())) this.collideWorld();
		const gy = groundY(this.pos.x, this.pos.z), off = gy > .01 || this.aloft && this.pos.y > SW.WATER_Y + .3 ? -9 : SW.offshore(this.pos.x, this.pos.z, this.pos.y), s = surf(this.pos.x, this.pos.z), hill = off < -6 && (SE.inSeoul(this.pos.x, this.pos.z) || s === SURF.PATCH || s === SURF.BRIDGE || south(this.pos.x, this.pos.z) || relief.touches(this.pos.x - 3, this.pos.z - 3, this.pos.x + 3, this.pos.z + 3));
		if (V.dev && devCar.lift(this, Math.max(gy, off >= -6 ? SW.WATER_Y : gy), dt)) { this.tilt = lerp(this.tilt || 0, 0, 1 - Math.exp(-6 * dt)); this.sync(dt); return; }
		if (off >= -6) { if (V.dev || seaWalk() && (this === player?.car ? this.dry = true : this.dry)) glideCar(this, dt); else sinkCar(this, dt); if (this.lift) { this.lift.vy = 0; this.aloft = this.air = false; } } else if (leaps(this)) leapCar(this, gy, dt, hill ? 30 : 15); else { this.aloft = false; this.pos.y = lerp(this.pos.y, this.air && !V.dev ? Math.max(gy, roofUnder(this)) : gy, 1 - Math.exp(-(V.dev ? 90 : hill ? 30 : 15) * dt)); }
		if (this.aloft) LP.nose(this, dt); else if (hill || this.tilt) { // lean with the hill, roll down it
			const w = this.fwd, L = this.V.wb / 2 + .2, dy = hill ? groundY(this.pos.x + w.x * L, this.pos.z + w.y * L) - groundY(this.pos.x - w.x * L, this.pos.z - w.y * L) : 0, k = clamp(Math.atan2(dy, 2 * L), -.7, .7);
			this.tilt = lerp(this.tilt || 0, k, 1 - Math.exp(-12 * dt)); if (Math.abs(this.tilt) < .002 && !hill) this.tilt = 0;
			if (Math.abs(this.tilt) > .03 && !this.parked && !(this.hand && Math.abs(vf) < 3) && this.driver) { const g = 7 * Math.sin(this.tilt) * dt; this.vel.x -= w.x * g; this.vel.y -= w.y * g; }
		}
		if (!V.dev) disasters.car(this, dt);
		if (close && treads && !this.air && !this.fly && !game.inside && Math.abs(vf) > 4 && rand() < dt * (this === player?.car ? 30 : 14)) guarded('spray', () => carSpray(this, vf));
		this.sync(dt);
	}
	// everybody else: the computer's drivers, the autopilot, e-scooters and bicycles, and the player with "easy" driving
	simple(dt) {
		if (this.aloft) { LP.glide(this, dt, nosPush(this)); return; }
		const V = this.V, f = this.fwd, r = new THREE.Vector2(-f.y, f.x);
		let vf = this.vel.dot(f), vr = this.vel.dot(r); const brake = (V.brake || 20) * (this.wet || 1);
		const nl = nosOf(this.V) || 1, nos = (this.nosOn ? 1.25 + nl * .1 : 1) * (V.turbo ? DV.spool(this, dt, vf, V.speed) : 1);
		const maxS = V.speed * (this.health <= 0 ? .2 : 1) * (this.nosOn ? 1.1 + nl * .03 : 1) * (this.sprint ? 1.4 : 1) * (this.flat > 0 ? .5 : 1);
		const th = this.throttle;
		if (this.gear && !this.ap) {
			// player car with a gear selector: throttle drives in the selected direction, brake only brakes
			const br = this.brakeIn || 0;
			if (this.gear === 'D' && th > 0) { if (vf < -.5) vf += 15 * th * dt; else if (vf < maxS) vf += V.acc * nos * th * dt * (1 - Math.max(0, vf) / maxS * .65) * (this.drift ? .8 : 1); }
			else if (this.gear === 'R' && th > 0) { if (vf > -12) vf -= (vf > 0 ? Math.max(V.acc * .55, 15) : V.acc * .55) * th * dt; }
			else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.8 * dt); // coasting / engine braking
			if (br > 0) {
				vf -= Math.sign(vf) * Math.min(Math.abs(vf), brake * br * dt);
				if (V.airbrake && vf > 25) vf -= vf * .12 * V.airbrake * dt;
				if (V.chute && vf > 42) vf -= vf * .9 * dt;
			}
			if (this.gear === 'P') vf -= Math.sign(vf) * Math.min(Math.abs(vf), 12 * dt);
		} else {
			if (th > 0) { if (vf < -.5) vf += 22 * dt * th; else if (vf < maxS) vf += V.acc * nos * th * dt * (1 - Math.max(0, vf) / maxS * .65); }
			else if (th < 0) { if (vf > .5) { vf += brake * dt * th; if (V.airbrake && vf > 25) vf -= vf * .12 * V.airbrake * dt; if (V.chute && vf > 42) vf -= vf * .9 * dt; } else if (vf > -10) vf += V.acc * .6 * th * dt; }
			else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.8 * dt);
		}
		// handbrake locks the rear wheels: scrubs speed (less when already sliding)
		if (this.hand) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (this.drift ? 3.5 : 7) * dt);
		// aero drag tuned per car so the spec top speed is actually reachable (drive force at maxS ≈ drag)
		vf -= vf * Math.abs(vf) * (V.acc * .3 / (maxS * maxS)) * dt;
		// drift: handbrake (or power-oversteer) breaks the rear loose; the body rotates faster than the velocity,
		// lateral grip drops, throttle holds the angle and counter-steer catches it
		const spd = Math.hypot(vf, vr), slip = Math.atan2(vr, Math.max(Math.abs(vf), .1));
		if (!V.bike && !this.drift && spd > 8 && (this.hand && Math.abs(this.steer) > .2 || (this.gear === 'D' && th > .9 && Math.abs(this.steer) > .8 && spd > 14 && V.acc > 18))) this.drift = 1;
		if (this.drift && ((!this.hand && Math.abs(slip) < .06 && this.driftT > .4) || spd < 4)) { this.drift = 0; this.driftT = 0; }
		if (this.drift) this.driftT = (this.driftT || 0) + dt;
		// grip
		const grip = (this.skillGrip || 1) * (this.wet || 1) * V.grip * (V.dry || 1) * (this.drift ? (this.hand ? .14 : .3 - Math.min(.15, th * .15)) : 1) * (Math.abs(vf) > 25 ? .8 : 1);
		vr *= Math.exp(-grip * dt);
		// steering (more lock while drifting so you can counter-steer)
		const mine = this === player?.car && !this.ap && !this.taxi, target = this.steer * (V.bike ? .5 : .6) / (1 + Math.abs(vf) * (this.drift ? .012 : .035)); // the player's own car answers faster than traffic does
		this.steerA = lerp(this.steerA, target, 1 - Math.exp(-(mine ? 18 : 10) * dt));
		let yawRate = vf * Math.tan(this.steerA) / V.wb;
		if (this.drift) {
			yawRate *= 1.25;
			yawRate += this.steer * (this.hand ? 1.1 : .7 * th) * Math.min(1, spd / 15); // rear stepping out
			yawRate -= slip * .9 * Math.min(1, spd / 10) * (1 - Math.abs(this.steer) * .5); // self-straightening
			// keep momentum: when the nose turns, part of the speed stays sideways
			vr += yawRate * vf * .35 * dt;
		}
		this.a -= yawRate * dt;
		this.slip = slip;
		const nf = this.fwd, nr = new THREE.Vector2(-nf.y, nf.x);
		this.vel.set(nf.x * vf + nr.x * vr, nf.y * vf + nr.y * vr); this.vf = vf; nosShove(this, dt); vf = this.vf;
		this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt;
		// what the springs feel (drive.js)
		this.axS = (vf - this.lastVf) / Math.max(dt, 1e-3); this.lastVf = vf; this.latA = yawRate * vf; this.yawV = 0; this.skid = this.gearN = undefined; this.rough = undefined;
		this.vf = vf;
	}
	collideWorld() {
		let hit = 0, hx = 0, hz = 0, hn = 0, nx = 0, nz = 0; // speed, middle of the touching points, direction the metal is pushed
		const R = Math.hypot(this.V.L, this.V.W) / 2 + .2, low = this.pos.y + .25, high = this.pos.y + this.V.H, mine = this === player?.car;
		const list = solidsNear(this.pos.x, this.pos.z, R); if (mine && !this.ap && this.V.L > 2) for (const s of HS.softNear(this.pos.x, this.pos.z, R)) if (s.big) list.push(s);
		let A = null;
		const push = (B, at, s) => { // s.mv: the wall is a bus and moves itself
			const mx = s.mv?.x || 0, mz = s.mv?.z || 0, o = HB.overlap(A, B, this.vel.x - mx, this.vel.y - mz); if (!o) return; const { d, nx: ux, nz: uz } = o, v = -((this.vel.x - mx) * ux + (this.vel.y - mz) * uz), c = at(B, ux, uz); if (v > 0) s.hit?.(v, this, -ux, -uz);
			hx += c.x; hz += c.z; hn++; this.pos.x += ux * d; this.pos.z += uz * d; A = HS.carPoly(this);
			if (v > 0) { if (v > hit) { hit = v; nx = ux; nz = uz; } this.vel.x += ux * v * 1.25; this.vel.y += uz * v * 1.25; if (this.real) DV.knock(this, c.x, c.z, ux, uz, v * 1.25); }
		}, at = (B, x, z) => HB.contact(A, B, x, z);
		for (const s of list) {
			if (s.h < .5 && s.kind !== 'prop' && s.kind !== 'soft') continue;
			const x = this.pos.x, z = this.pos.z; if (x < (s.bx0 ?? s.x0) - R || x > (s.bx1 ?? s.x1) + R || z < (s.bz0 ?? s.z0) - R || z > (s.bz1 ?? s.z1) + R) continue;
			A ||= HS.carPoly(this); const P = HS.partsOf(s, mine);
			if (s.ram && ploughs(this)) { // a bus
				if (P && P.some(k => HB.overlap(A, k.p, this.vel.x, this.vel.y))) { const v = s.ram(this); if (v > 4) { this.vel.multiplyScalar(.9); jolt(this, v, { x: x + this.fwd.x * this.V.L / 2, z: z + this.fwd.y * this.V.L / 2 }, -this.fwd.x, -this.fwd.y); } } continue;
			}
			if (this.air && !P && this.pos.y > s.h + CURB - .35) continue; // flying over it, or parked on its roof
			const B = P ? P.filter(k => k.y1 > low + .1 && k.y0 < high).map(k => k.p) : [HB.boxPoly(s.x0, s.z0, s.x1, s.z1)];
			if (fxi && B.some(b => HB.overlap(A, b, this.vel.x, this.vel.y)) && fxi.ram(this, s)) continue; // it broke
			for (const b of B) push(b, at, s);
		}
		if (hit > 4) {
			const at = { x: hx / hn, z: hz / hn }; this.crash(hit, at, { x: nx, z: nz }, Math.min(1.6, .8 + hn * .25));
			if (hit > 7 && fxi) fxi.br.smashPanes(new V3(at.x, this.pos.y + 1.4, at.z), 2, new V3(nx * 2, 1, nz * 2), 3);
		}
	}
	// at, dir: where on the ground plan it was hit and which way the metal is pushed; without them the car only loses health
	crash(v, at, dir, wide) {
		if (this.wrecked) return;
		if (this.V.dev) { if (this === player.car) { game.shake = Math.min(.6, v / 40); sfxThud(Math.min(.7, v / 40)); } return; } // nothing dents it
		if (this.V.light) { riders.hit(this, v, null, dir ? { x: -dir.x * v * .6, y: -dir.z * v * .6 } : { x: this.vel.x, y: this.vel.y }); return; }
		this.hitT = 2; if (at && fxi) fxi.crash(this, v, at, dir, wide);
		this.health = Math.max(ploughs(this) ? Math.min(this.health, 15) : 0, this.health - v * 2.4 * (this.V.armorK || 1)); // 미친운전 doesn't end in a wall
		this.damage = 100 - this.health;
		rescue.crashed(this, v);
		if (this === player.car) { if (v > 5) combo.lose(); if (v > 17) cine('crash'); game.shake = Math.min(1, v / 20); if (!snd.crash(v)) sfxThud(Math.min(1, v / 18)); }
		else snd.crash(v, this.pos);
		if (v > 8) for (let i = 0; i < 6; i++) spark(this.pos.clone().add(new V3(rand() - .5, .6, rand() - .5)), new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(4), 0xffc070);
	}
	sync(dt = 0) {
		const o = this.obj, u = o.userData;
		o.position.copy(this.pos); o.rotation.set(-(this.tilt || 0), this.a, 0, 'YXZ'); if (this.wh) WH.raise(o, this.a, this.wh, this.tilt || 0);
		if (this.sky) skyCar.pose(this, o, dt);
		u.body.rotation.set(this.pitch, 0, this.roll); if (!this.V.bike) u.body.position.y = (this.sus?.y || 0) - (u.low || 0);
		if (this.V.bike) { u.body.rotation.z = this.roll; for (const w of u.wheels) w.pivot.parent === o && (w.pivot.rotation.z = this.roll); }
		u.move?.(this, dt);
		for (const w of u.wheels) {
			w.spin.rotation.x += this.vf / this.V.wr * dt;
			if (w.front) w.pivot.rotation.y = -this.steerA;
		}
		if (u.steerWheel) u.steerWheel.rotation.z = this.steerA * 5;
		const n = night.value;
		const lamp = headlights.state(this, this === player?.car);
		u.head.emissiveIntensity = this.lightsOut ? 0 : Math.max(LAMPS[lamp].glass, (this.police || this.V.ems) && this.siren ? 6 : 0);
		if (this === player?.car || this.lamp != null || this.flashT !== undefined) headlights.dazzle(this, lamp); // not the traffic
		u.tail.emissiveIntensity = (this.throttle < 0 && this.vf > .3) || this.brakeIn > 0 || this.hand ? 5 : lamp ? 1.6 : .3;
		if (u.siren) {
			const on = this.siren && Math.floor(game.time * 6) % 2;
			u.siren.r.emissiveIntensity = this.siren ? (on ? 12 : .5) : 0;
			u.siren.b.emissiveIntensity = this.siren ? (on ? .5 : 12) : 0;
		}
		const d = this.camD = u.camD = this.pos.distanceTo(camera.position);
		o.visible = d < (isLow() ? 120 : S.quality === "medium" ? 160 : 220) * DETAIL[DR.level];
		if (o.visible) LOD.carLod(o, !this.wrecked && this !== player?.car && d > (u.isFar ? 1 : 1.12) * (isMobile || isLow() ? 26 : 42));
		if (this.occ.length) { const ov = d < (isMobile ? 55 : 90); if (this.occ[0].visible !== ov) for (const p of this.occ) p.visible = ov; }
	}
	remove() { if (this === player?.car) exitCar(true); scene.remove(this.obj); const i = cars.indexOf(this); if (i >= 0) cars.splice(i, 1); }
}

// ---------------------------------------------------------------- cars in the air (leap.js) and nitro
const leaps = c => !c.V.dev && !c.taxi && (c.aloft || c === player?.car || c.police && c.ai?.mode === 'chase' || c.ai?.mode === 'racer');
// the roof a flying car is about to come down on, or the one it stands on
function roofUnder(c) { let y = -1e9; if (c.aloft || c.air) for (const s of solidsNear(c.pos.x, c.pos.z, .1)) { const t = s.h + CURB; if (s.kind === 'building' && !s.gable && t > y && c.pos.y > t - .6 && c.pos.x > s.x0 && c.pos.x < s.x1 && c.pos.z > s.z0 && c.pos.z < s.z1) y = t; } return y; }
function leapCar(c, gy, dt, pull) {
	const mine = c === player?.car, r = LP.onRamp(c.pos.x, c.pos.z);
	if (r && !c.aloft && gy - c.pos.y > .5 && c.vel.x * r.S + c.vel.y * r.C < 0) { // into the high end of a ramp, or its side: that is a wall
		const v = c.vel.length(); c.pos.x -= c.vel.x * dt * 1.5; c.pos.z -= c.vel.y * dt * 1.5; c.vel.multiplyScalar(-.2); c.vf *= -.2; if (v > 4) c.crash(v * .8, { x: c.pos.x + c.fwd.x * c.V.L / 2, z: c.pos.z + c.fwd.y * c.V.L / 2 }, { x: -c.fwd.x, z: -c.fwd.y }); return;
	}
	const roof = roofUnder(c), floor = Math.max(gy, roof), up = c.aloft, land = LP.step(c, dt, floor, groundY, pull); c.air = c.aloft || roof > gy + .6;
	if (mine && c.aloft && !c.lift.told && c.lift.t > .1) { c.lift.told = true; const t = LP.ahead(c, groundY); c.lift.t0 = t; speedFx.leap(t); if (t > 1.5) cine('jump', t); }
	if (!land) return;
	if (c.sus) { c.sus.vy -= Math.min(3.2, land.hit * .3); c.sus.vp += clamp(c.tilt || 0, -.3, .3) * 2; }
	c.vel.multiplyScalar(1 - Math.min(.22, Math.max(0, land.hit - 4) * .014)); if (c.V.light && land.hit > 13) { riders.hit(c, land.hit, null, { x: c.vel.x, y: c.vel.y }); return; }
	const d = c.pos.distanceTo(camera.position), k = clamp(land.hit / 12, 0, 1); if (d > 90) return;
	if (land.hit > 2) {
		if (mine) { game.shake = Math.max(game.shake || 0, .15 + k * .75); speedFx.thump(k); } sfxThud(clamp(k * 1.1, .12, 1) * clamp(1 - d / 90, 0, 1));
		for (let i = 0, n = 3 + k * 9 | 0; i < n; i++) { const a = rand() * 6.28, w = c.V.W * .6; smoke(c.pos.clone().add(new V3(Math.cos(a) * w, .15, Math.sin(a) * w * 1.6)), carSurface(c.pos.x, c.pos.z).mu < 1 ? 0xa08a66 : 0xb9b4aa, .9 + k * 1.3, 1 + k); }
		if (land.hit > 7) for (let i = 0; i < 10; i++) spark(c.pos.clone().add(new V3((rand() - .5) * c.V.W, .12, (rand() - .5) * c.V.L)), new V3(c.vel.x * .6 + (rand() - .5) * 5, rand() * 2.5, c.vel.y * .6 + (rand() - .5) * 5), 0xffc070);
	}
	if (land.hit > 15 && !c.V.light) { c.health = Math.max(mine ? 5 : 0, c.health - (land.hit - 15) * 1.6 * (c.V.armorK || 1)); c.damage = 100 - c.health; } // the springs take a drop of ten metres
	if (mine && land.t > .45) combo?.jump(land);
}
// every car with an engine has a little nitro; the one from the workshop burns longer and pushes harder
const nosOf = V => V.nitro || (V.light || V.dev ? 0 : .5);
const nosPush = c => !c.nosOn || c.V.dev || Math.abs(c.vf) > c.V.speed * (1.1 + nosOf(c.V) * .03) ? 0 : (2.6 + nosOf(c.V) * 1.3) * (1 + 2.4 * Math.max(0, 1 - (c.nosT || 0) / .5)); // hardest in the first half second
function nosShove(c, dt) { if (!c.nosOn) { c.nosT = 0; return; } const p = nosPush(c) * dt, f = c.fwd; c.nosT = (c.nosT || 0) + dt; c.vel.x += f.x * p; c.vel.y += f.y * p; c.vf += p; }

// road-graph AI
const nodeXZ = (i, j) => new THREE.Vector2(RX[i], RZ[j]);
// traffic lives in a ring round the player; whoever falls behind comes back in on another street
const RING = 300;
let buses = null; // the city buses in Seoul (citybus.js)
const busHits = { // what a bus does to whoever it touches
	player(sp, vx, vz) {
		const p = player; if (ghost() || game.seat || game.inside || p.fall > 0 || game.time - (p.lastHit || 0) < .8) return; p.lastHit = game.time;
		MO.bodyHit(p, null, new V3(vx, 0, vz), Math.min(14, sp)); if (sp > 5) { knockPlayer(2.6); if (p.fall > 0) p.toss = { x: vx * .9, z: vz * .9 }; } hurtPlayer(sp * 2.6); p.vel.set(vx * .8, 3.2, vz * .8); p.onGround = false; sfxThud(.9); game.shake = Math.min(.8, sp / 14);
	},
	person(n, sp, vx, vz) { if (n.hitT && game.time - n.hitT < .9) return; n.hitT = game.time; n.hp -= sp * 6; sfxThud(.6); n.fallDir = 1; MO.bodyHit(n, null, new V3(vx, 0, vz), Math.min(14, sp)); if (n.hp <= 0) killNPC(n, false); else n.fall = 2.6; },
	rammed(b, c, v) { if (c === player.car && v > 8 && c.vel.length() > b.v && game.time - (b.told ?? -9) > 2 && !trips?.rally.on) { b.told = game.time; crime(.6); } },
};
let trains = null; // the high-speed trains (trains.js)
function signalGreen(axis, ahead = 0) { // ahead: what it will show in so many seconds
	const t = (game.time + ahead) % 26;
	if (axis === 'x') return t < 11 ? 'g' : t < 13 ? 'y' : 'r';
	return t >= 13 && t < 24 ? 'g' : t >= 24 ? 'y' : 'r';
}
function updateSignals() {
	if (!world.signals) return;
	for (const axis of ['x', 'z']) {
		const s = signalGreen(axis), m = world.signals[axis];
		m[0].emissiveIntensity = s === 'r' ? 8 : .05; m[1].emissiveIntensity = s === 'y' ? 8 : .05; m[2].emissiveIntensity = s === 'g' ? 8 : .05;
	}
}
function spawnSeoul(car, far, P) { // on one of the streets round about, mostly the bigger ones
	const all = edgesNear(P.x, P.z, RING).filter(e => e.k !== undefined && !(SE.E.f[e.k] & SE.F.TUNNEL)), big = all.filter(e => SE.E.c[e.k] < 6), L = big.length > 4 ? [...big, ...big, ...big, ...all.slice(0, big.length)] : all; if (!L.length) return false;
	for (let tries = 0; tries < 60; tries++) {
		const e = L[(rand() * L.length) | 0], flip = rand() < .5 && !(SE.E.f[e.k] & SE.F.ONE), a = flip ? e.b : e.a, b = flip ? e.a : e.b, w = SE.wayPoints(a, b); if (w.e !== e.k || w.len < 8) continue; const lane = laneFor(a, b, rand), far0 = w.len * (.15 + rand() * .7), q = SE.along(w, far0), side = SE.shift(w.e, far0, lane), x = q.x - q.dz * side, z = q.z + q.dx * side, dx = q.dx, dz = q.dz, y = q.y, away = Math.hypot(x - P.x, z - P.z);
		if (away > RING + 60 && tries < 55 || far && away < 70 || cars.some(c => c !== car && Math.hypot(c.pos.x - x, c.pos.z - z) < 10) || trips?.boss.closed(x, z)) continue;
		car.pos.set(x, y, z); car.a = Math.atan2(dx, dz); car.vel.set(dx * 7, dz * 7); car.ai = { from: a, to: b, mode: 'traffic', lane, on: a }; car.health = 100; car.stuck = 0; fxi?.fix(car); return true;
	}
	return false;
}
// a place on the pavement near here, for somebody on foot
function footNear(x, z, r = 40) {
	const L = [...SE.edgesNear(x, z, r)].filter(e => SE.E.c[e] > 1 && SE.E.c[e] < 7 && !(SE.E.f[e] & (SE.F.TUNNEL | SE.F.RAISED))); if (!L.length) return r < 1500 ? footNear(x, z, r * 3) : new V3(x, groundY(x, z), z); let b = null, bd = 1e9; for (const e of L) { const w = SE.rightWay(e), q = SE.project(w, x, z); if (q.d < bd) { bd = q.d; b = [w, q.s, q.side < 0 ? -1 : 1, e]; } }
	const q = SE.along(b[0], b[1]), o = SE.walkOff(b[3]) * b[2], X = q.x - q.dz * o, Z = q.z + q.dx * o; return new V3(X, SE.groundAt(X, Z, q.y), Z);
}
function spawnTraffic(car, far = true) {
	if (player && SE.inSeoul(player.pos.x, player.pos.z)) return spawnSeoul(car, far, player.pos);
	const P = player?.pos, reach = e => !P || Math.hypot(clamp(P.x, e.x0, e.x1) - P.x, clamp(P.z, e.z0, e.z1) - P.z) < RING, E = EDGES.filter(reach), pool = E.length ? E : EDGES;
	for (let tries = 0; tries < 60; tries++) {
		const e = pool[(rand() * pool.length) | 0], flip = rand() < .5, [i, j] = flip ? e.b : e.a, [ni, nj] = flip ? e.a : e.b;
		const A = nodeXZ(i, j), Bn = nodeXZ(ni, nj), d = Bn.clone().sub(A).normalize(), r = new THREE.Vector2(-d.y, d.x);
		const t = 14 + rand() * (A.distanceTo(Bn) - 28), lane = laneFor([i, j], [ni, nj], rand);
		const p = A.clone().addScaledVector(d, t).addScaledVector(r, lane);
		const away = P ? Math.hypot(p.x - P.x, p.y - P.z) : 200; if (away > RING + 60 && tries < 55 || far && away < 70) continue;
		if (cars.some(c => c !== car && Math.hypot(c.pos.x - p.x, c.pos.z - p.y) < 10) || trips?.xmas.closed(p.x, p.y) || trips?.boss.closed(p.x, p.y)) continue;
		car.pos.set(p.x, groundY(p.x, p.y), p.y); car.a = Math.atan2(d.x, d.y); car.vel.set(d.x * 8, d.y * 8);
		car.ai = { from: [i, j], to: [ni, nj], mode: 'traffic', lane, on: [i, j] }; car.ai.on = car.ai.from; car.health = 100; car.stuck = 0; fxi?.fix(car);
		return true;
	}
	return false;
}
// Cars that were only here for one thing (road blocks, called taxis, heist vans, wrecked delivery trucks) leave once nobody can see them,
// and a stolen car left far behind goes back into the traffic, so the streets neither fill up nor run empty.
function tidyCars() {
	for (const c of [...cars]) {
		if (c === player.car || c.owned || c.forSale || c.modeCar || c.wrecked || c.rescue || c.scene || (c.V.light && !c.oneOff) || c === game.heist?.car || c === game.heist?.van || c === game.gig?.wreck || c === game.fuelRun?.car || c === game.fuelRun?.truck || c === events.cur?.c || c.story) continue;
		if (Math.min(c.pos.distanceTo(player.pos), c.pos.distanceTo(camera.position)) < 170) continue;
		if (c.oneOff || c.block) c.remove();
		else if (c.stolen && c.police) c.remove();
		else if (c.stolen) { theft.fresh(c); c.stolen = false; if (game.lastCar === c) game.lastCar = null; if (spawnTraffic(c, true)) { c.driver = 'npc'; c.hand = false; c.fuel = undefined; c.clearOcc(); c.addOccupants(); } }
	}
}
const aiDrive = (c, dt) => ai.traffic.drive(c, dt); // traffic.js
// 미친운전 goes through traffic: the other car is thrown aside, its own hardly slows down and is never wrecked by it
const ploughs = c => c === player?.car && c.ap?.mode === 'wild' && !c.ap.law;
function plough(c, o, v, at, nx, nz) { // n: from c to o
	const f = c.fwd, side = Math.sign((o.pos.x - c.pos.x) * -f.y + (o.pos.z - c.pos.z) * f.x) || 1, w = Math.min(18, v * .4) * side;
	o.vel.x -= f.y * w; o.vel.y += f.x * w; o.a -= side * Math.min(.5, v * .012);
	o.crash(Math.min(30, v * .7), at, { x: nx, z: nz });
	jolt(c, v, at, -nx, -nz);
}
function jolt(c, v, at, nx, nz) { // what the driver of 미친운전 notices of it. n: the way the metal is pushed
	c.hitT = 2; fxi?.crash(c, Math.min(9, v * .25), at, { x: nx, z: nz }); c.health = Math.max(Math.min(c.health, 25), c.health - v * .12 * (c.V.armorK || 1)); c.damage = 100 - c.health;
	game.shake = Math.max(game.shake || 0, Math.min(.35, v / 90)); if (!snd.crash(v * .6)) sfxThud(Math.min(1, v / 25));
	for (let i = 0; i < 6; i++) spark(new V3(at.x, c.pos.y + .6, at.z), new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(5), 0xffc070);
}
function carCollisions() {
	for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
		const A = cars[a], Bc = cars[b]; if (A.fly || Bc.fly) continue;
		const far = (A.V.L + Bc.V.L) / 2 + 1; if (Math.abs(A.pos.x - Bc.pos.x) > far || Math.abs(A.pos.z - Bc.pos.z) > far || Math.abs(A.pos.y - Bc.pos.y) > 2) continue;
		{
			const same = Math.hypot(A.pos.x - Bc.pos.x, A.pos.z - Bc.pos.z) < 1e-3; if (same) A.pos.x -= .05; // two cars on the very same spot part sideways
			const pa = HS.carPoly(A), pb = HS.carPoly(Bc), hit = HB.overlap(pa, pb, A.vel.x - Bc.vel.x, A.vel.y - Bc.vel.y);
			if (hit) {
				const ma = DV.massOf(A.V), mb = DV.massOf(Bc.V), pA = ploughs(A), pB = ploughs(Bc), sa = pA ? 0 : pB ? 1 : mb / (ma + mb), sb = 1 - sa, nx = -hit.nx, nz = -hit.nz, touch = HB.contact(pa, pb, -nx, -nz); // n points from A to B
				A.pos.x -= nx * hit.d * sa; A.pos.z -= nz * hit.d * sa; Bc.pos.x += nx * hit.d * sb; Bc.pos.z += nz * hit.d * sb; // the lighter one gives way
				const rv = (Bc.vel.x - A.vel.x) * nx + (Bc.vel.y - A.vel.y) * nz;
				if (rv < 0) {
					const la = !!A.V.light, lb = !!Bc.V.light, ja = -rv * (pA ? .04 : la === lb ? 1.3 * sa : la ? 1.2 : .05), jb = -rv * (pB ? .04 : la === lb ? 1.3 * sb : lb ? 1.2 : .05); // a bicycle hardly slows a car
					A.vel.x -= nx * ja; A.vel.y -= nz * ja; Bc.vel.x += nx * jb; Bc.vel.y += nz * jb;
					if (A.real) DV.knock(A, touch.x, touch.z, -nx, -nz, ja); if (Bc.real) DV.knock(Bc, touch.x, touch.z, nx, nz, jb);
					if (la || lb) {
						if (la) riders.hit(A, -rv, Bc, { x: -nx * -rv, y: -nz * -rv }); if (lb) riders.hit(Bc, -rv, A, { x: nx * -rv, y: nz * -rv });
						if (la !== lb && -rv > 6 && !pA && !pB) (la ? Bc : A).crash(-rv * .2, touch, la ? { x: nx, z: nz } : { x: -nx, z: -nz });
					} else if (-rv > 4) {
						const at = touch;
						if (pA) plough(A, Bc, -rv, at, nx, nz); else if (pB) plough(Bc, A, -rv, at, -nx, -nz);
						else { A.crash(-rv * .7, at, { x: -nx, z: -nz }); Bc.crash(-rv * .7, at, { x: nx, z: nz }); }
						if ((A === player.car && Bc.police) || (Bc === player.car && A.police)) addWanted(0, 'ram');
						else if ((A === player.car || Bc === player.car) && -rv > 8 && !trips?.rally.on) crime(.6);
					}
				}
			}
		}
	}
}

// ================================================================ humans (player & NPC)
const LOOK_PLAYER = { skin: MD.SKINS[1], hair: MD.HAIRS[0], shirt: '#34565a', pants: '#253139', jacket: '#e3ad64', shoes: '#2b2421' };
const playerLook = () => { const L = { ...LOOK_PLAYER, ...(S.look || {}) }; if (L.jacket === null) delete L.jacket; return L; };
// rebuild the player's body with the current outfit / hair / tattoos (clothing shop, barber)
function applyLook() {
	if (!player) return;
	const old = player.model; AS.releaseAvatar(old);
	const m = MD.makeHuman(playerLook());
	m.position.copy(old.position); m.rotation.copy(old.rotation); m.visible = old.visible;
	for (const t in player.guns || {}) m.userData.handR.add(player.guns[t]);
	addTattoos(THREE, m, S.tattoos);
	scene.remove(old); scene.add(m); player.model = m; player.pose?.();
}
class Human {
	constructor(look, x, z) {
		this.model = MD.makeHuman(look); scene.add(this.model);
		this.pos = new V3(x, groundY(x, z), z); this.vel = new V3(); this.yaw = 0; this.walkT = 0; this.k = 0; this.run = 0; this.onGround = true;
		this.shoved = 0; this.hp = 100; this.dead = false; this.deadT = 0; this.fall = 0; this.aim = 0; this.punch = 0;
	}
	collide(r = .32) {
		const me = this === player;
		for (const s of solidsNear(this.pos.x, this.pos.z, 2.5)) {
			const P = HS.partsOf(s, me); if (P) { HB.pushOut(P, this.pos, r); continue; }
			if (this.pos.y > s.h + CURB - .35) continue;
			const cx = clamp(this.pos.x, s.x0, s.x1), cz = clamp(this.pos.z, s.z0, s.z1);
			const dx = this.pos.x - cx, dz = this.pos.z - cz, d = Math.hypot(dx, dz);
			if (d < r) {
				if (d < 1e-5) { // inside: push out shortest
					const dl = this.pos.x - s.x0, dr = s.x1 - this.pos.x, du = this.pos.z - s.z0, dd = s.z1 - this.pos.z, m = Math.min(dl, dr, du, dd);
					if (m === dl) this.pos.x = s.x0 - r; else if (m === dr) this.pos.x = s.x1 + r; else if (m === du) this.pos.z = s.z0 - r; else this.pos.z = s.z1 + r;
				} else { this.pos.x = cx + dx / d * r; this.pos.z = cz + dz / d * r; }
			}
		}
		if (me) for (const s of HS.softNear(this.pos.x, this.pos.z, r)) { const P = HS.partsOf(s); if (P) HB.pushOut(P, this.pos, r); }
	}
	pose(extra = {}) {
		this.model.position.copy(this.pos);
		this.model.rotation.set(0, this.yaw, 0);
		if (this.shot) { this.shot = false; MO.shot(this); }
		if (this.gun?.visible) { extra.gun = this.gunType || 'pistol'; if (this.gunType) { extra.twoHand = true; extra.fore = GP.foreEnd(this.gunType); } }
		const near = this === player || this.onStage || this.model.userData.avOn || this.air || this.pos.distanceToSquared(camera.position) < 900;
		if (near && AS.motion(this.model, { k: this.k, run: this.run, aim: this.aim, punch: this.punch, punchL: this.punchL, guard: this.guard, lean: this.lean, air: !this.onGround, dead: this.dead, quick: this === player /* the picture goes black soon: no staggering before the fall */, fall: this.fall, fallDir: this.fallDir, down: this.down, limp: this.legHits > 0, bind: this.tied ? 1 : 0, out: this.ko ? 1 : 0, crouch: this.crouch, handsUp: this.handsUp, yield: this.dead || this.down || this.fall > 0 ? 0 : this.yield || this.tied, scared: this !== player && this.yield, clasp: this.clasp, captive: this.captive && !this.tied ? 1 : 0, cower: this.cower, phone: this.phone, brolly: this.brolly, talk: this.talk, mad: this.mad, glad: this.glad, dance: this.dance, gest: MO.gestNow(this.gest, game.time), hands: Array.isArray(this.hands) ? this.hands : undefined /* the player's .hands is the gun timeline (gunplay.js), not a place to hold on to */, swim: this.swim, near: this === player || this.pos.distanceToSquared(camera.position) < 100, ...extra }, this)) return;
		if (this.dead || this.fall > 0) {
			const f = this.dead ? Math.min(1, this.deadT * 2.5) : Math.sin(Math.min(1, this.fall) * Math.PI);
			this.model.rotation.x = -f * Math.PI / 2 * (this.fallDir || 1);
			this.model.position.y += f * .15;
		}
		MD.poseHuman(this.model, { t: this.walkT, k: this.k, run: this.run, aim: extra.aim ?? this.aim, pitch: extra.pitch, twoHand: extra.twoHand, yield: extra.yield ?? (this.dead ? 0 : this.yield || this.tied), bind: this.tied ? 1 : 0, punch: this.punch, punchL: this.punchL, guard: this.guard, lean: this.lean, air: !this.onGround, sit: extra.sit, kay: extra.kay, crouch: this.crouch, handsUp: this.handsUp, clasp: this.clasp, captive: this.captive && !this.tied ? 1 : 0, cower: this.cower, phone: this.phone, brolly: this.brolly });
		if (this.model.userData.rig) AS.syncAvatar(this.model);
	}
}

// 119 crews as seen from afar or through the windscreen
const EMS_LOOK = {
	medic: () => ({ skin: MD.SKINS[(rand() * 3) | 0], hair: MD.HAIRS[0], shirt: '#d9512c', pants: '#c8492a', shoes: '#141416' }),
	fire: () => ({ skin: MD.SKINS[(rand() * 3) | 0], hair: MD.HAIRS[0], shirt: '#a5743c', pants: '#96682f', shoes: '#141416', hat: 'cap', hatColor: '#d8d8d4' }),
};
// NPC pool walking the sidewalk lattice
// what a street really wears: mostly black, white, grey, navy and beige, with a strong colour now and then
// what people wear on an American city street: black, white and heather grey tees and hoodies, navy, olive, khaki and camel,
// denim from washed-out light to raw indigo, athleisure in muted colours, office shirts in white and pale blue, a few bright ones
const WEAR = ['#16171a', '#1d1e22', '#f1f0ec', '#e7e5df', '#8e9093', '#a7a8aa', '#5f6164', '#1f2a44', '#24324f', '#3e4f3a', '#5b6347', '#c4b090', '#a8875c', '#7a5b3c', '#dfe6ee', '#b9cbe0', '#7d97b8', '#6b2a2e', '#8f3b2f', '#c9a227', '#2f6f6a', '#d9c6b4', '#b5b8a1', '#43484f', '#5c3d52', ...MD.SHIRTS],
	LEGS = ['#3b5675', '#4f6c8f', '#6f8daf', '#233249', '#1a2433', '#16171a', '#26282c', '#3a3c40', '#7c7f84', '#c2ae8c', '#a6936f', '#4c5240', '#5d4a3a', '#e6e2d8', ...MD.PANTS];
const sex = woman => ({ woman, longHair: woman, town: true }); // town: dressed by styles.js
const NPC_LOOKS = () => ({ skin: MD.SKINS[(rand() * 5) | 0], hair: MD.HAIRS[(rand() * rand() * 5) | 0], shirt: WEAR[(rand() * WEAR.length) | 0], pants: LEGS[(rand() * LEGS.length) | 0], ...sex(rand() > .5), hat: rand() > .85 ? 'cap' : null, hatColor: ['#7d2626', '#1f2a44', '#17181b', '#e4e0d4', '#4a5238'][(rand() * 5) | 0], short: rand() > .5 });
const CIV_AMMO = 3;
function placeNPC(n, near) {
	n.rest = false;
	if (SP.inSpace((near || player?.pos)?.x)) near = { x: 354, z: 226 }; // nobody lives out there: into the town
	if (n.bike) riders.release(n);
	const S0 = near || player?.pos, inS = !!S0 && SE.inSeoul(S0.x, S0.z); let q0 = null; n.hall = null; n.hw = null;
	if (inS && halls) { const U = SE.below(S0.x, S0.z, S0.y ?? 1e4), h = U || SE.hallAt(S0.x, S0.z, 45), full = h && npcs.reduce((a, o) => a + (o.hall?.h === h && !o.dead ? 1 : 0), 0), cap = Math.min(h?.cap || 99, isMobile ? 16 : 46); if (h && !h.open && full < cap && (U || rand() < (halls.now === h ? .8 : .4))) for (let t = 0; t < 12; t++) { const q = halls.nav.random(h); if (!q) break; if (player && halls.now && Math.hypot(q.x - player.pos.x, q.z - player.pos.z) < 26 && Math.abs(q.y - player.pos.y) < 3 && t < 10) continue; q0 = { ...q, sw: null, h }; break; } }
	if (inS && !q0 && rand() < .22) { const q = SE.waiting(S0.x, S0.z, near ? 35 : 20, near ? 150 : 210, rand); if (q && !npcs.some(o => o !== n && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < .7)) q0 = { ...q, sw: { wait: true, yaw: q.yaw } }; }
	if (inS && !q0) for (let t = 0; t < 30 && !q0; t++) { const q = SE.pavement(S0.x + (rand() - .5) * 200, S0.z + (rand() - .5) * 200, 60, rand); if (!q) continue; const w = SE.rightWay(q.e), a = SE.along(w, q.t), o = SE.walkOff(q.e) * q.s, x = a.x - a.dz * o, z = a.z + a.dx * o, d = Math.hypot(x - S0.x, z - S0.z); if (t < 24 && (d > (near ? 150 : 210) || near && d < 35) || !walkable(x, z)) continue; q0 = { x, z, y: SE.groundAt(x, z, a.y), sw: { e: q.e, w, s: q.s, t: q.t, d: rand() < .5 ? 1 : -1 } }; }
	if (inS && !q0) { const f = footNear(S0.x + 60, S0.z); q0 = { x: f.x, y: f.y, z: f.z, sw: null }; }
	for (let t = 0; t < 30; t++) {
		const horiz = rand() > .5; if (q0) { n.pos.set(q0.x, q0.y, q0.z); n.horiz = true; n.line = q0.z; n.dir = 1; n.sw = null; } else {
		const near0 = near || player?.pos || { x: 354, z: 226 }, { LX, LZ } = streetsAt(near0.x, near0.z), L = horiz ? LZ : LX, at = near || player?.pos || { x: 354, z: 226 }, v = horiz ? at.z : at.x; let line = L[(rand() * L.length) | 0];
		for (let q = 0; q < 12 && Math.abs(line - v) > (near ? 130 : 190); q++) line = L[(rand() * L.length) | 0];
		const c = (horiz ? at.x : at.z) + (rand() - .5) * (near ? 260 : 380), x = horiz ? c : line, z = horiz ? line : c;
		if (t < 29 && (!walkable(x, z) || surf(x, z) !== SURF.WALK) || t === 29 && !walkable(x, z)) { if (t === 29) { const N = cityNode(at.x, at.z); n.pos.set(RX[N[0]] + ROAD + 1.6, CURB, RZ[N[1]] + ROAD + 1.6); n.horiz = true; n.line = RZ[N[1]] + ROAD + 1.6; n.dir = 1; } else continue; } else
		{ if (near && t < 29 && Math.hypot(x - near.x, z - near.z) < 35) continue; n.pos.set(x, CURB, z); n.horiz = horiz; n.dir = rand() > .5 ? 1 : -1; n.line = line; } }
		n.speed = .55 + rand() * .3; n.ammo = CIV_AMMO; n.dead = false; n.hp = 100; n.flee = 0; n.fall = 0; n.deadT = 0;
		n.down = false; n.aid = 0; n.legHits = 0; n.armHurt = false; n.hostile = 0; n.armed = rand() < .22; if (n.gun) n.gun.visible = false;
		if (gangAreas.length) gangify(n);
		n.model.visible = true; n.model.rotation.x = 0; ai?.reset(n); if (q0) { n.sw = q0.sw; if (q0.h) n.hall = { h: q0.h }; }
		return;
	}
}
// where a bullet hit a person: head / torso / arm / leg (from the hit point in the person's local frame)
function hitZone(n, p) {
	const y = (p.y - n.pos.y) / (n.tall || 1), dx = p.x - n.pos.x, dz = p.z - n.pos.z;
	const lx = dx * Math.cos(n.yaw) - dz * Math.sin(n.yaw);
	if (n.down) return y > .35 ? 'torso' : 'leg';
	if (y > 1.45) return 'head';
	if (y < .95) return 'leg';
	if (Math.abs(lx) > .19) return 'arm';
	return 'torso';
}
const spareGuns = []; // making a gun takes a moment: a citizen gets one that is ready, or one that somebody has put away
function npcGun(n) {
	if (n.gun) { n.gun.visible = true; return; }
	const gt = n.gunType || 'pistol', put = !n.gunType && !spareGuns.length && npcs.find(q => q !== n && !q.cop && q.gun?.userData.civ && !q.gun.visible && !q.gunType && !(q.hostile > 0)); if (put) { spareGuns.push(put.gun); put.gun = null; }
	n.gun = !n.gunType && spareGuns.pop() || AS.registerGun(MD.makeGun(gt), gt); n.gun.userData.civ = !n.gunType; n.gun.visible = true; n.model.userData.handR.add(n.gun); n.gun.position.set(0, -.08, .02); n.gun.rotation.set(Math.PI / 2, 0, 0);
}
// ordinary citizens are hopeless in a gunfight: wild shots, tiny damage, three bullets, and the recoil can knock them over.
// gang members and robbers keep the full stats (squad.js).
// armed citizens defend themselves when someone shoots right next to them: stop, face the player, fire. Hurt or at a distance they would rather run
function civFight(n, dt) {
	n.hostile -= dt;
	const to = new V3(player.pos.x - n.pos.x, 0, player.pos.z - n.pos.z), d = to.length();
	if (d > 22 || player.dead || game.truce /* a hostage in the way, or he gives himself up */ || n.hp < 60 || n.hostile <= 0) { n.hostile = 0; if (n.gun) n.gun.visible = false; n.aim = 0; if (!player.dead) { const m = ai.mind(n); m.tx = player.pos.x; m.tz = player.pos.z; m.ran = true; n.flee = Math.max(n.flee, 7); } return false; }
	npcGun(n);
	n.yaw = n.yaw + wrapA(Math.atan2(to.x, to.z) - n.yaw) * Math.min(1, dt * 10);
	n.k = 0; n.run = 0; n.aim = 1;
	n.shootT = (n.shootT ?? .8 + rand()) - dt;
	if (n.shootT <= 0) {
		n.shootT = 1.1 + rand() * 1.2;
		const hit = rand() < (d < 12 ? .1 : .05), wild = hit ? .8 : 5;
		const from = n.pos.clone().add(new V3(0, 1.4, 0)), tgt = player.pos.clone().add(new V3((rand() - .5) * wild, 1 + rand() * (wild === 5 ? 2.5 : .6), (rand() - .5) * wild));
		const dir = tgt.clone().sub(from).normalize();
		if (raySolids(from, dir, d) >= d - 1) {
			n.shot = true;
			tracer(from, tgt); muzzleFlash(from.clone().addScaledVector(dir, .5), dir);
			sfxShot('pistol', clamp(1 - d / 60, .2, 1), 'pistol', false, from);
			if (hit) hurtPlayer(1 + rand(), false, n.pos); // citizens never cause arm/leg injuries
			if (rand() < .3) { n.fall = 2.2; n.fallDir = -1; }
			if (--n.ammo <= 0) { n.armed = false; n.hostile = 0; n.aim = 0; n.gun.visible = false; n.flee = 8; return false; } // out of bullets: run
		}
	}
	return true;
}
function updateNPC(n, dt) {
	if (n.bed) return; // on a stretcher: placed after the crew has moved it
	if (n.mob) { ai.feelMob(n); modes.mobTick(n, dt); n.hpSeen = n.hp; return; } // wanted criminals, soldiers, islanders (mobs.js)
	if (n.bike && riders.body(n)) return; // riding an e-scooter or a bicycle (riders.js)
	if (n.fly) { n.k = 0; n.pose(); n.model.rotation.x = n.tilt || 0; return; } // devitems.js moves it
	if (n.rest) { // at home at this hour
		if (n.rank > peopleOut(S.clock, S.day)) { if (Math.abs(n.pos.x - player.pos.x) < 300 && !SP.inSpace(player.pos.x)) n.pos.x = player.pos.x + 600; n.model.visible = false; return; } placeNPC(n, player.pos);
	}
	ai.feel(n);
	if (n.dead) {
		n.deadT += dt; n.k = 0; n.crouch = n.handsUp = n.cower = n.phone = n.yield = 0;
		{ const q = n.deadT < 12 ? MO.suffering(n) : 0; if (q && game.time > (n.groanT || 0)) { n.groanT = game.time + 1.3 + rand() * 1.5; ai.groan(n); } if (n.inPain && !q) ai.groan(n, true); n.inPain = !!q; }
		if (!n.cop && !n.held && n.deadT > 40 && n.pos.distanceTo(camera.position) > 50) placeNPC(n, player.pos);
		n.pose(); return;
	}
	if (n.fall > 0) { n.fall -= dt; n.pose(); return; }
	if (n.down) { // shot in the legs: on the ground, can only crawl away slowly
		n.k = 0; n.fall = 0; n.deadT = .4; if (n.model.visible) { n.pose(); if (!MO.lying(n)) { n.model.rotation.x = -Math.PI / 2 * .95; n.model.position.y += .15; } }
		if (!n.cop && !n.held && !SP.inSpace(player.pos.x) && n.pos.distanceTo(player.pos) > 180) { placeNPC(n, player.pos); return; } // an ambulance has been by
		if (!(n.aid > 0) && !n.medic && !n.ko) { if (n.horiz) n.pos.x += n.dir * .25 * dt; else n.pos.z += n.dir * .25 * dt; }
		return;
	}
	// the unseen crowd far away moves in bigger, rarer steps
	const air = n.air && social.filming ? n.air : 0, dc = air ? Math.min(n.pos.distanceTo(camera.position), n.pos.distanceTo(social.eye)) : n.pos.distanceTo(camera.position), skip = ai.stride(n, dc);
	n.lag = (n.lag || 0) + dt; n.tick = (n.tick ?? (rand() * 8) | 0) + 1;
	if (n.tick % skip) return;
	const lag = Math.min(n.lag, .25); n.lag = 0;
	if (!n.snow || !trips?.xmas.npc(n, lag)) ai.live(n, lag); // snowball fights: xmascity.js
	if (!n.cop && !SP.inSpace(player.pos.x) && n.pos.distanceTo(player.pos) > 180) { if (n.rank > peopleOut(S.clock, S.day) && !n.held) { n.rest = true; n.model.visible = false; return; } placeNPC(n, player.pos); }
	const busy = n.cop || n.hostile > 0, vis = dc < (busy ? 90 : isMobile ? 45 : 75) && (n.near || busy || air);
	n.model.visible = vis;
	AS.wantAvatar(n.model, vis && dc < avDist() && (air ? air > 1 : n.avOk || n.cop), n.avSeed, n.cop ? n.cop.team || AS.POLICE : null);
	if (!vis && n.umbrella) n.umbrella.visible = false;
	if (!vis) return;
	humanLod(n.model, dc);
	// far ones animate at half / third rate; people behind the camera only slide along
	const every = busy || dc < 14 || air ? 1 : camFwd.x * (n.pos.x - camera.position.x) + camFwd.z * (n.pos.z - camera.position.z) < -4 ? 0 : dc < 28 ? 2 : 3;
	n.lod = (n.lod || 0) + 1;
	if (every && n.lod % every === 0) n.pose(); else n.model.position.copy(n.pos);
	if (n.brolly || n.umbrella?.visible) brolly(n, n.brolly && dc < (isMobile ? 40 : 70));
}
// human LOD: tiny face/detail parts only up close, shadows only within mid range
const camFwd = new V3();
const avDist = () => isMobile ? 24 : 45; // realistic avatars within this range, low-poly stand-ins beyond
// an open umbrella in the hand that holds things: kept upright whatever the hand does, the canopy over the head
let BROLLY = null; const _bq = new THREE.Quaternion(), _bq2 = new THREE.Quaternion(), _bup = new THREE.Euler();
function brolly(n, on) {
	let u = n.umbrella;
	if (!on) { if (u) u.visible = false; return; }
	if (!u) {
		BROLLY ||= { cap: new THREE.ConeGeometry(.56, .24, 16, 1, true), rib: new THREE.CylinderGeometry(.006, .006, .9, 5), hook: new THREE.TorusGeometry(.035, .007, 5, 10, Math.PI), metal: new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: .6, roughness: .35 }),
			cloth: ['#111317', '#1c2638', '#3a1d22', '#22302a', '#5a5f66', '#1b1b1b', '#6b1f2a'].map(c => Object.assign(new THREE.MeshStandardMaterial({ color: c, roughness: .55, side: THREE.DoubleSide }), { name: 'kit:cloth' })) };
		const B = BROLLY; u = n.umbrella = new THREE.Group(); u.name = 'umbrella';
		const cap = new THREE.Mesh(B.cap, B.cloth[(n.avSeed || 0) % B.cloth.length]); cap.position.y = .96; cap.castShadow = true;
		const pole = new THREE.Mesh(B.rib, B.metal); pole.position.y = .48; const hook = new THREE.Mesh(B.hook, B.metal); hook.position.set(.035, -.01, 0); hook.rotation.z = Math.PI;
		u.add(cap, pole, hook); n.model.userData.handR.add(u); u.position.set(0, -.04, .02);
	}
	u.visible = true;
	// upright in the world, turned with the body: undo the hand's own turn
	u.parent.updateWorldMatrix(true, false); u.parent.getWorldQuaternion(_bq).invert(); _bq2.setFromEuler(_bup.set(0, n.yaw, 0)); u.quaternion.copy(_bq).multiply(_bq2);
}
function humanLod(m, d) {
	const u = m.userData, near = isMobile || isLow() ? 9 : 15, wd = d < near * .7 ? 1 : 0, ws = d < (isMobile ? 18 : 30) ? 1 : 0;
	if (u.avOn) { u.lodD = wd; AS.avatarShadow(m, !!ws); if (m !== player?.model) { const f = (isMobile || isLow() ? 6 : S.quality === 'ultra' ? 16 : 12) * (u.fine ? 1.2 : 1); u.fine = d < f; AS.detail(m, u.fine); } return; }
	if (u.lodD !== wd) { u.lodD = wd; if (u.show !== 'far') for (const o of u.det) o.visible = !!wd; }
	LOD.showHuman(m, d < (u.show === 'far' ? near : near * 1.15) ? 'near' : 'far');
	if (u.farMesh) u.farMesh.castShadow = !!ws;
	if (u.lodS !== ws) { u.lodS = ws; for (const o of u.all) o.castShadow = !!ws; for (const o of u.det) o.castShadow = false; }
}
function scare(p, r = 30, kind = 'gun') { if (r > 12) animals?.hear(p, r, kind); if (kind !== 'horn' && r > 12) eyes.heard(p, r); ai.noise(p, r, kind); if (kind !== 'horn') ai.traffic.scare(p, r * .8); } // everybody in earshot decides for himself (ai.js)

// ================================================================ player
function startPlace() { // where the game begins: at home, or at a station in Seoul. The first lesson takes place in the old town
	if (S.startAt === 'home' && !$('tutOn').checked) { const h = wakePlace(); return new V3(h.x, h.y ?? groundY(h.x, h.z), h.z); }
	const s = seoul && !$('tutOn').checked && S.startAt !== 'home' && SE.PLACES.stations.find(q => q.name === S.startAt), e = s && MN.exitsNear(s.x, s.z, 260)[0], p = e ? new V3(e.x + e.dx * 5, 0, e.z + e.dz * 5) : s && footNear(s.x, s.z);
	return p ? new V3(p.x, groundY(p.x, p.z), p.z) : new V3(38, CURB, 65.2);
}
function makePlayer() {
	const pos = startPlace();
	player = new Human(playerLook(), pos.x, pos.z); addTattoos(THREE, player.model, S.tattoos);
	player.yaw = Math.PI / 2; player.car = null; player.weapon = 0; player.fireT = 0; player.reload = 0; player.camYaw = Math.PI / 2; player.camPitch = -.12;
	const gm = {}; for (const t of GUN_MODELS) { gm[t] = AS.registerGun(MD.makeGun(t, true), t); gm[t].visible = false; LOD.lazy(gm[t]); player.model.userData.handR.add(gm[t]); gm[t].position.set(0, -.08, .02); gm[t].rotation.set(Math.PI / 2, 0, 0); }
	player.guns = gm;
	// first-person view model: arms + guns
	const vm = LOD.lazy(new THREE.Group()); camera.add(vm); scene.add(camera);
	const sleeve = new THREE.MeshStandardMaterial({ color: LOOK_PLAYER.shirt, roughness: .85, normalMap: T.fabric().normalMap });
	const skin = new THREE.MeshPhysicalMaterial({ color: LOOK_PLAYER.skin, roughness: .55, sheen: .4, sheenColor: new THREE.Color(0xff9a80) });
	const vmGuns = {};
	for (const t of GUN_MODELS) { const g = LOD.lazy(AS.registerGun(MD.makeGun(t, true), t)); g.visible = false; vm.add(g); vmGuns[t] = g; g.traverse(o => o.castShadow = false); }
	const armR = makeArm(true, skin, sleeve), armL = makeArm(false, skin, sleeve); vm.add(armR, armL); for (const k in armL.userData.held) vm.add(armL.userData.held[k]);
	player.hands = GP.hands();
	player.vm = { group: vm, guns: vmGuns, armR, armL, kick: 0, bob: 0 };
	vm.visible = false;
}
const GUN_MODELS = [...new Set(MD.WEAPONS.filter(w => w.type !== 'fist').map(w => w.type))];
// ---------------------------------------------------------------- car tuning (owned cars, at the 정비소 or from the phone): parts, numbers and the screen are in tuning.js
const PAINTS = [['#b3121a', '레이싱 레드'], ['#0e0f12', '미드나잇 블랙'], ['#e8e8e8', '펄 화이트'], ['#1f4fa8', '랠리 블루'], ['#ffb000', '선셋 옐로'], ['#2f6b3a', '브리티시 그린'], ['#7a2fd0', '네온 퍼플'], ['#ff6a00', '하이퍼 오렌지'], ['#9aa3ad', '건메탈 실버'], ['#e83e8c', '핫 핑크']];
function applyTune(c) {
	if (c.ownIdx == null) return;
	const mods = S.carMods?.[c.ownIdx];
	c.V = TU.tunedV(c.type, mods);
	const put = () => { CL.dress(c.obj, c.V, mods); c.paintMat = c.obj.userData.bodyMat; }; put();
	c.obj.userData.onReal = put; // the detailed model comes later than the stand-in
}
function tuneShop(list) {
	const c = player.car;
	if (!c || c.ownIdx == null) return closeShop();
	TU.tuneScreen({
		list, S, car: c, fmt, toast, save, title: (t, sub) => { $('shopTitle').textContent = t; $('shopSub').textContent = sub; }, click: f => sfxTone(f, .12, 'sawtooth', .06), apply: () => applyTune(c),
		refresh: top => { const y = top ? 0 : $('shopList').scrollTop; openShop('tune'); $('shopList').scrollTop = y; },
		repair: l => { if (c.health < 100 || fxi.isWorn(c)) { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:#7fe0a0"></span><span class="d"><strong>수리</strong><small>차체 ${Math.round(c.health)}%</small></span><em>${fmt(upkeep.repair(c, 150))}</em>`; b.disabled = S.cash < upkeep.repair(c, 150); b.onclick = () => { S.cash -= upkeep.repair(c, 150); c.health = 100; c.damage = 0; fxi.fix(c); toast('수리 완료'); save(); openShop('tune'); }; l.append(b); } },
		paints: PAINTS, repainted: () => { if (game.wanted && game.wanted <= 3) { game.wanted = 0; game.heat = 0; return true; } }, side: v => { $('shop').classList.toggle('tnSide', v); orbit.idle = 0; },
	});
}
// while the looks are chosen the car stands next to the list: the camera goes round it, a drag turns it
const orbit = { yaw: Math.PI * .82, high: .28, drag: null, idle: 0 };
function orbitCar(dt) {
	const c = player.car; if (!c || !$('shop').classList.contains('tnSide')) return; if (orbit.drag == null && (orbit.idle += dt) > 1.5) orbit.yaw += dt * .22;
	const a = c.a + orbit.yaw, piv = c.pos.clone().add(new V3(0, .75, 0)), dir = new V3(Math.sin(a) * Math.cos(orbit.high), Math.sin(orbit.high), Math.cos(a) * Math.cos(orbit.high)), far = c.V.L * 1.45, d = raySolids(piv, dir, far);
	camera.position.copy(piv).addScaledVector(dir, Math.max(c.V.L * .62, Math.min(far, d - .25))); const w = innerWidth > innerHeight ? .5 : 0, h = Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(piv);
	camera.lookAt(piv.add(new V3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(h * camera.aspect * w)).add(new V3(0, w ? 0 : -h * .5, 0))); player.vm.group.visible = false; camState.pos.copy(camera.position); camState.snap = true; // the car sits in the free half of the screen
}
{ const el = $('shop'), on = e => e.target === el && el.classList.contains('tnSide');
	el.addEventListener('pointerdown', e => { if (on(e)) orbit.drag = [e.clientX, e.clientY]; });
	addEventListener('pointermove', e => { if (!orbit.drag) return; orbit.yaw -= (e.clientX - orbit.drag[0]) * .009; orbit.high = clamp(orbit.high + (e.clientY - orbit.drag[1]) * .005, .04, 1.1); orbit.drag = [e.clientX, e.clientY]; orbit.idle = 0; });
	for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { orbit.drag = null; }); }


// ---------------------------------------------------------------- legal jobs (phone 일자리 app)
// pay is generous on purpose (Mason: earning money should be easy): a shift takes 2 to 4 real minutes and brings in
// roughly $12,000 to $25,000. Hourly pay runs on game time (1 real minute = 1 game hour) and stops at SHIFT_MAX,
// so the money comes from doing the stops and not from leaving a shift running.
const SHIFT_MAX = 6 * 60;
const GIG_TYPES = [
	{ id: 'taxi', title: '택시 기사', rate: 2000, car: true, desc: '손님을 태워 목적지까지 · 1분에 $2,000 + 팁 $8,000~15,000', stops: () => { const a = randStop(80), b = randStop(200, a); return [{ ...a, label: '손님 태우기', wait: 2, onDone: () => gigPassenger(true) }, { ...b, label: '손님 내려주기', wait: 1.5, onDone: () => gigPassenger(false), bonus: 8000 + Math.round(rand() * 70) * 100 }]; } },
	{ id: 'parcel', title: '택배 기사', rate: 2000, car: true, desc: '택배 4곳 배송 · 1분에 $2,000 + 건당 $4,000', stops: () => Array.from({ length: 4 }, () => ({ ...randStop(60), label: '택배 배송', wait: 1.5, bonus: 4000 })) },
	{ id: 'mechanic', title: '출장 정비사', rate: 2200, car: false, desc: '고장 난 차를 찾아가 수리 · 1분에 $2,200 + 건당 $9,000', stops: () => [{ ...randStop(80), label: '고장 차량 수리 (옆에 서 있기)', wait: 6, bonus: 9000, onArrive: s => gigBreakdown(s) }] },
	{ id: 'patrol', title: '경찰 순찰', rate: 2400, car: true, desc: '순찰 지점 3곳 확인 · 1분에 $2,400 + 지점당 $5,000', stops: () => Array.from({ length: 3 }, () => ({ ...randStop(120), label: '순찰 지점 확인', wait: 3, bonus: 5000 })), need: () => !game.wanted },
	{ id: 'fire', title: '소방관 출동', rate: 2400, car: false, desc: '화재 현장 진압 (가까이 머물기) · 1분에 $2,400 + $11,000', stops: () => [{ ...randStop(120), label: '화재 진압', wait: 8, bonus: 11000, onArrive: s => { s.fire = true; } }] },
	{ id: 'ems', title: '구급대원', rate: 2600, car: true, desc: '환자 이송 (현장 → 병원) · 1분에 $2,600 + $15,000', stops: () => [{ ...randStop(100), label: '환자 태우기', wait: 3, onDone: () => gigPassenger(true) }, { ...hospitalNear(), label: '병원 이송', wait: 2, bonus: 15000, onDone: () => gigPassenger(false) }] },
];
// in Seoul: the pavement in front of a place with a name, not far from here
function seoulStop(ref, min, max, fit) {
	const all = places.all().filter(q => !q.zone && (fit ? fit.test(q.label) : !/학교|유치원|어린이집|군부대|보스|역$/.test(q.label)) && SE.inSeoul(q.x, q.z));
	for (let k = 0; k < 6; k++, max *= 2) {
		const L = all.filter(q => { const r = Math.hypot(q.x - ref.x, q.z - ref.z); return r > min && r < max; }); if (fit) L.sort((a, b) => Math.hypot(a.x - ref.x, a.z - ref.z) - Math.hypot(b.x - ref.x, b.z - ref.z));
		for (let i = 0; i < 12 && L.length; i++) { const q = L.splice(fit ? 0 : rand() * L.length | 0, 1)[0], f = footNear(q.x, q.z), r = Math.hypot(f.x - ref.x, f.z - ref.z); if (r > min * .7 && Math.hypot(f.x - q.x, f.z - q.z) < 90) return { x: f.x, z: f.z, name: q.label }; }
	}
	return null;
}
const workInSeoul = p => !!seoul && SE.inSeoul(p.x, p.z), underfoot = q => workInSeoul(q) ? groundY(q.x, q.z) : CURB;
const hospitalNear = () => workInSeoul(player.pos) && seoulStop(player.pos, 60, 1500, /병원|의료원/) || { x: world.pois.hospital.x, z: world.pois.hospital.z, name: '병원' };
function randStop(min = 80, avoid) {
	const ref = avoid || player.pos;
	if (workInSeoul(ref)) { const s = seoulStop(ref, min, min + 500); if (s) return s; }
	const opts = world.deliveries.filter(d => !schools?.safe(d) && Math.hypot(d.x - ref.x, d.z - ref.z) > min && Math.hypot(d.x - ref.x, d.z - ref.z) < min + 500);
	const d = opts[(rand() * opts.length) | 0] || world.deliveries[(rand() * world.deliveries.length) | 0];
	return { x: d.x, z: d.z, name: d.name };
}
let gigMarker = null;
function startGig(id) {
	if (game.story) { toast('스토리 미션을 먼저 끝내세요'); return; }
	const T = id.stops ? id : GIG_TYPES.find(g => g.id === id); // or a job made up by business.js
	if (T.car && !player.car) { toast('차를 타고 있어야 시작할 수 있어요'); return; }
	if (T.need && !T.need()) { toast('지금은 할 수 없습니다'); return; }
	if (!gigMarker) { gigMarker = makeMarker(new V3(), 0x4adfff, 'gig'); markers.push(gigMarker); }
	game.gig = { T, stops: T.stops(), i: 0, min: 0, hold: 0, earned: 0 };
	gigNext(); toast(`${T.title} 근무 시작`);
}
function gigNext() {
	const g = game.gig, st = g.stops[g.i];
	gigMarker.group.position.set(st.x, underfoot(st), st.z); gigMarker.group.visible = true; st.arrived = false;
}
const gigMinutes = g => Math.max(1, g.min); // minutes really worked: sleeping or waking up in hospital does not count
function endGig(ok) {
	const g = game.gig; if (!g) return;
	gigMarker.group.visible = false; gigPassenger(false);
	if (g.wreck) { g.wreck.remove(); g.wreck = null; }
	if (ok) {
		const wage = Math.round(g.T.rate * Math.min(SHIFT_MAX, gigMinutes(g)) / 60) + g.earned;
		S.cash += wage; S.jobEarned = (S.jobEarned || 0) + wage; did('gig:' + g.T.id); g.T.done?.();
		toast(`${g.T.title} 완료 · ${fmt(wage)} 입금 (근무 ${Math.round(gigMinutes(g))}분)`); sfxTone(880, .15, 'sine', .1);
	} else toast(`${g.T.title} 근무 취소`);
	game.gig = null; save();
}
function gigPassenger(on) {
	const c = player.car;
	if (on && c && !c.gigPax) { const o = MD.makeOccupant(NPC_LOOKS()); const [sx, sy, sz] = c.obj.userData.seat; o.position.set(-sx, sy, sz - .95); c.obj.userData.body.add(o); c.gigPax = o; DOORS.swing(c.obj.userData, DOORS.doorOf(c.obj.userData, [-sx, sy, sz - .95])); }
	if (!on) for (const k of cars) if (k.gigPax) { DOORS.swing(k.obj.userData, DOORS.doorOf(k.obj.userData, k.gigPax.position.toArray())); k.gigPax.parent?.remove(k.gigPax); k.gigPax = null; }
}
function gigBreakdown(st) {
	const types = ['hatch', 'sedan', 'suv'], t = types[(rand() * 3) | 0];
	const c = new Car(t, MD.SHIRTS[(rand() * 7) | 0], st.x + 3, st.z, Math.PI / 2, {}); c.health = 30; c.hand = true; game.gig.wreck = c;
}
function updateGig(dt) {
	const g = game.gig; if (!g) return '';
	const st = g.stops[g.i], p = player.car ? player.car.pos : player.pos;
	const d = Math.hypot(st.x - p.x, st.z - p.z);
	if (d < 60 && !st.arrived) { st.arrived = true; st.onArrive?.(st); }
	if (st.fire && rand() < dt * 10) fireBlob(new V3(st.x + (rand() - .5) * 3, .6 + rand(), st.z + (rand() - .5) * 3), 1 + rand() * 1.5, .6, new V3(0, 2, 0));
	const slow = !player.car || Math.abs(player.car.vf) < 2;
	if (d < 9 && slow) {
		g.hold += dt;
		if (g.hold >= st.wait) {
			g.hold = 0; st.onDone?.(); g.earned += st.bonus || 0;
			if (st.bonus) toast(`${st.label} 완료 +${fmt(st.bonus)}`);
			if (++g.i >= g.stops.length) { endGig(true); return ''; }
			gigNext();
		}
		return `${st.label} 중… ${Math.min(100, Math.round(g.hold / st.wait * 100))}%`;
	}
	g.hold = 0;
	return '';
}

// ---------------------------------------------------------------- taxi you can ride (phone)
function callTaxi() {
	if (!S.waypoint) { toast('지도에서 목적지를 먼저 찍으세요'); return; }
	if (game.taxiCar?.taxi && game.taxiCar !== player.car) game.taxiCar.remove(); // the one called before drives off
	const a = player.camYaw, r = new V3(-Math.cos(a), 0, Math.sin(a));
	const c = new Car('taxi', MD.VEHICLES.taxi.color, player.pos.x + r.x * 4 + Math.sin(a) * 4, player.pos.z + r.z * 4 + Math.cos(a) * 4, a, {});
	c.taxi = true; c.driver = 'npc'; c.addOccupants(); while (c.occ.length > 1) c.occ.pop().removeFromParent();
	c.hand = true; c.oneOff = true; game.taxiCar = c;
	toast('택시가 도착했습니다 · 탑승(F)하면 목적지로 출발');
}
function taxiRide(dt) {
	const c = player.car; if (!c?.taxi) return false;
	if (!c.ap) {
		const n0 = nearestNode(c.pos.x, c.pos.z), f = c.fwd;
		const nb = neighbors(...n0).reduce((b, o) => { const v = nodeXZ(...o).sub(nodeXZ(...n0)).normalize(), vb = nodeXZ(...b).sub(nodeXZ(...n0)).normalize(); return v.dot(f) > vb.dot(f) ? o : b; });
		c.ap = { mode: 'auto', from: n0, to: nb, speed: 20 }; c.fare0 = c.fare0 || c.pos.clone(); c.dist = 0;
	}
	if (c.lastP) c.dist += c.lastP.distanceTo(c.pos); c.lastP = c.pos.clone();
	c.ai = c.ap; aiDrive(c, dt); c.ai = null; c.hand = false;
	player.pos.copy(c.pos);
	const done = !S.waypoint || Math.hypot(S.waypoint.x - c.pos.x, S.waypoint.z - c.pos.z) < 30;
	if (done || pressed.has('f')) {
		const pay = biz.owns('taxi') ? 0 : Math.max(3, Math.round(3 + c.dist / 1609 * 2.5));
		S.cash -= Math.min(S.cash, pay); toast(`${pay ? `택시 요금 ${fmt(pay)} 결제` : '우리 회사 택시 · 요금 무료'}${done ? ' · 도착' : ''}`);
		if (done) setWaypoint(null);
		c.ap = null; c.lastP = null; pressed.delete('f'); c.vel.set(0, 0); c.vf = 0; exitCar(true);
		c.ai = { mode: 'traffic', from: nearestNode(c.pos.x, c.pos.z), to: neighbors(...nearestNode(c.pos.x, c.pos.z))[0] }; c.driver = 'npc'; c.taxi = false; game.taxiCar = null; // drives away, tidyCars() takes it out of sight
		return true;
	}
	return true;
}

// ---------------------------------------------------------------- messages & bank (offline now; online thread plugs in via window.EUNGAE_NET)
// online players come from window.eungaeOnline (online thread); everything below also works offline
const net = () => { const o = window.eungaeOnline; return o?.on ? o : null; };
const CONTACTS = [
	{ id: 'mom', name: '엄마', replies: ['밥은 먹고 다니니?', '돈 아껴 써라~', '사고 치지 말고!', '언제 집에 오니?'] },
	{ id: 'broker', name: '뒷골목 브로커', replies: ['항구로 와. 일거리 있다.', '전화로 그런 얘기 하지 마.', '이번 건은 20만 달러짜리야.'] },
	{ id: 'mech', name: '정비소 사장', replies: ['차 가져와, 싸게 해줄게.', '니트로 달면 진짜 날아간다.', '방탄은 비싸도 값어치 해.'] },
	{ id: 'boss', name: '일자리 센터', replies: ['폰 돈벌이에 있는 일자리에서 근무를 시작하면 돼요.', '구급대원 급여가 제일 좋아요.', '오늘도 수고했어요!'] },
];
S.chats ||= {};
function chatPush(id, from, text, mid) { (S.chats[id] ||= []).push([from, text, S.clock, mid]); if (S.chats[id].length > 60) S.chats[id].shift(); }
let sendingChat = false; // our own line comes back through the same event as everyone else's
function chatSend(id, text) {
	text = text.trim().slice(0, 200); if (!text) return;
	const f = id.startsWith('f:') ? pals.say(id.slice(2), text) : null; // a friend, there or not
	if (f !== null) { if (f > 0) chatPush(id, 'me', text, f); else chatPush(id, '시스템', f ? '친구가 아직 못 받은 메시지가 많아요. 친구가 들어오면 다시 보내 주세요' : '친구에게만 보낼 수 있어요'); phoneTalk(id); save(); return; }
	chatPush(id, 'me', text);
	const N = net();
	if (id === 'room' || id === 'crew') {
		sendingChat = true; try { if (!N) chatPush(id, '시스템', '온라인에 접속해야 보낼 수 있어요 (폰 > 온라인)'); else if (id === 'crew') netplay.crewChat(text); else N.chat(text); } finally { sendingChat = false; }
	} else if (id.startsWith('p:')) { if (N) N.dm(id.slice(2), text); else chatPush(id, '시스템', '상대가 접속 중이 아닙니다'); }
	else { const C = CONTACTS.find(c => c.id === id); if (C) setTimeout(() => { chatPush(id, C.name, C.replies[(rand() * C.replies.length) | 0]); if (!phoneTalk(id)) toast(`💬 ${C.name}: 새 메시지`); }, 900 + rand() * 1500); }
	phoneTalk(id); save();
}
let phoneChatOpen = null, chatQuick = false;
const unread = {}; // conversation id -> messages from other players not looked at yet
const unreadSum = ids => ids.reduce((n, id) => n + (unread[id] || 0), 0);
function showUnread() { const n = unreadSum(Object.keys(unread)), b = $('phNew'); b.hidden = !n; b.textContent = n > 9 ? '9+' : n; }
// redraws the messages of the open conversation and leaves the half-typed message alone; false when another one is on screen
function phoneTalk(id) {
	const log = uiOpen === 'phone' && phoneChatOpen === id && $('phScreen').querySelector('.phChat'); if (!log) return false;
	const list = (S.chats[id] || []).map(([from, text, , mid]) => { const b = document.createElement('div'); b.className = from === 'me' ? 'me' : 'them'; b.textContent = text; if (mid && pals.late(id.slice(2), mid)) b.className += ' late'; return b; });
	log.replaceChildren(...(isTouch ? list.reverse() : list)); log.scrollTop = isTouch ? 0 : 1e6;
	return true;
}
function hookPhoneOnline() {
	const o = window.eungaeOnline, got = id => { if (!phoneTalk(id)) { unread[id] = (unread[id] || 0) + 1; showUnread(); } };
	o.subscribe('dm', (from, text) => { chatPush('p:' + from, from, text); got('p:' + from); save(); });
	o.subscribe('chat', line => { if (sendingChat) return; line = String(line); const id = line.startsWith('[크루] ') ? 'crew' : 'room'; chatPush(id, '', id === 'crew' ? line.slice(5) : line); if (line.startsWith(o.name + ': ')) phoneTalk(id); else got(id); });
	o.subscribe('pay', (amt, from, _id, memo) => { chatPush('p:' + from, from, `[송금] ${fmt(amt)}${memo ? ' · ' + memo : ''}`); save(); });
}
function phoneChat(id) {
	const C = CONTACTS.find(c => c.id === id), name = C ? C.name : id === 'room' ? '💬 전체 채팅' : id === 'crew' ? `👥 크루 ${S.crew?.name || ''}` : id.startsWith('f:') ? `🤝 ${pals.name(id.slice(2))}` : id.slice(2);
	const sc = phonePage(name, id.startsWith('f:') ? '⏳는 친구가 아직 못 받은 메시지예요. 친구가 게임에 들어오면 전달돼요.' : ''); sc.classList.add('phTalk');
	phoneChatOpen = id; delete unread[id]; showUnread();
	sc.querySelector('.phBack').textContent = '‹ 대화 목록'; sc.querySelector('.phBack').onclick = () => phoneApp('msg');
	const log = document.createElement('div'); log.className = 'phChat'; sc.append(log);
	const f = document.createElement('form'); f.className = 'phInput';
	const inp = document.createElement('input'); inp.placeholder = '메시지 입력'; inp.maxLength = id === 'room' || id === 'crew' ? 120 : 200; inp.enterKeyHint = 'send'; inp.autocomplete = 'off';
	const btn = document.createElement('button'); btn.textContent = '보내기';
	f.append(inp, btn); sc.append(f);
	f.onsubmit = e => { e.preventDefault(); const t = inp.value; inp.value = ''; chatSend(id, t); if (chatQuick) closePhone(); };
	inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !e.isComposing) closePhone(); }); inp.addEventListener('keyup', e => e.stopPropagation());
	phoneTalk(id);
	if (!isTouch) inp.focus();
}
// Enter on a keyboard: straight to the chat, and back to the game once the message is sent
function quickChat() { openPhone(); phoneChat('room'); chatQuick = true; }

// ---------------------------------------------------------------- smartphone (T / 폰 button)
const canFull = () => isTouch && !document.fullscreenElement && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen); // never on iPhones
const unAim = () => { for (const id of ['aimBtn', 'flySight']) $(id)?.classList.remove('lit'); };
function openPhone() { keys.clear(); mouse.left = mouse.right = false; unAim(); uiOpen = 'phone'; document.exitPointerLock?.(); $('phone').hidden = false; phoneHome(); }
function closePhone() { phoneChatOpen = null; chatQuick = false; document.activeElement?.blur?.(); $('phone').hidden = true; uiOpen = null; lockPointer(); }
function phoneClock() { const h = Math.floor(S.clock / 60), m = Math.floor(S.clock % 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
let phoneFrom = null; // the group the open page belongs to: its way back leads there
const phoneTiles = createPhoneHome({
	screen: () => { phoneChatOpen = null; chatQuick = false; const sc = $('phScreen'); sc.replaceChildren(); sc.scrollTop = 0; return sc; }, page: t => { phoneFrom = null; return phonePage(t); }, open: id => phoneApp(id), toast,
	has: id => id === 'full' ? canFull() : id === 'xmas' ? !!(trips?.xmas.on || trips?.xmas.won) : true, name: () => '비행 슈트', busy: () => !!(game.ride || game.fishing || game.farming),
	unread: id => id === 'pal' ? unreadSum(['req']) : id === 'msg' ? unreadSum(Object.keys(unread).filter(k => k !== 'req')) : id === 'daily' ? daily?.unread || 0 : id === 'earn' ? earn?.unread || 0 : id === 'cal' ? yearly?.unread || 0 : id === 'bill' ? upkeep.due : 0, clock: phoneClock, date: () => `${seasons.info.icon} ${dateText()}${seoulNow.on ? ` · 서울 ${seoulNow.temp()}` : ''}`, line: () => fmt(S.cash) + (daily ? ' · ' + daily.line : ''), live: () => { const a = !game.inside && social.now(); return a ? { text: a.title, open: () => { phoneFrom = phoneTiles.groupOf('ongal'); social.watch(a); } } : null; },
});
function phoneHome() {
	phoneFrom = null; $('phTime').textContent = `${phoneClock()} · ${dateShort()} ${seasons.info.icon}`; $('phNet').textContent = online.on ? `🌐 ${online.server}서버 · ${online.players().length + 1}명` : '응애폰';
	phoneTiles.home();
}
function bodyPage(sc) { // 폰 > 능력치: what the body has become, and where to change it
	const h = document.createElement('h3'), p = document.createElement('div'); h.textContent = '내 몸'; p.className = 'phBank'; sc.append(h);
	p.innerHTML = `<div>몸 상태<b>${body.on ? body.word() : '그대로 두기'}</b></div><div>체중<b>${body.kg().toFixed(1)}kg</b></div><div>근육<b>${Math.round(body.m * 100)} / 100</b></div>${body.protein > 0 ? `<div>단백질 효과<b>${Math.ceil(body.protein / 60)}분</b></div>` : ''}`; sc.append(p);
	const q = document.createElement('p'); q.textContent = '배부른데 더 먹거나 기름진 걸 먹으면 살쪄요. 덤벨과 샌드백은 근육, 러닝머신과 달리기는 살 빼기예요. 운동 전에 단백질을 먹으면 근육이 1.5배로 붙어요.'; sc.append(q);
	phoneBtn(sc, '🏋️ 가까운 헬스장 가기', '지도에 길을 표시해요', null, true, () => { const at = game.inside?.back || player.pos, L = places.all().filter(g => !g.zone && /헬스장|헬스$|피트니스|짐$|GYM/i.test(g.label)); let b = null, d = 1e9; for (const g of L) { const e = Math.hypot(g.x - at.x, g.z - at.z); if (e < d) { d = e; b = g; } } if (!b) { toast('지도에서 헬스장을 찾지 못했어요'); return; } setWaypoint(null); setWaypoint(b.x, b.z); closePhone(); toast(`🧭 ${b.label}까지 길을 표시했어요 (${d < 1000 ? Math.round(d) + 'm' : (d / 1000).toFixed(1) + 'km'})`); });
	phoneBtn(sc, body.on ? '몸이 변하게 하기: 켬' : '몸이 변하게 하기: 끔', body.on ? '끄면 옷가게에서 정한 체형 그대로예요' : '켜면 먹고 운동한 만큼 몸이 달라져요', null, true, () => { body.on = !body.on; phoneApp('skills'); }).querySelector('em').textContent = body.on ? '끄기' : '켜기';
}
function phonePage(title, sub) {
	phoneChatOpen = null; chatQuick = false;
	const sc = $('phScreen'); sc.replaceChildren(); sc.className = 'phPage';
	const back = document.createElement('button'); back.className = 'phBack'; const from = phoneFrom; back.textContent = `‹ ${from ? from.name : '홈'}`; back.onclick = from ? () => phoneTiles.group(from.id) : phoneHome; sc.append(back);
	const h = document.createElement('h3'); h.textContent = title; sc.append(h);
	if (sub) { const p = document.createElement('p'); p.textContent = sub; sc.append(p); }
	return sc;
}
function phoneBtn(sc, label, small, price, ok, act) {
	const b = document.createElement('button'); b.className = 'item';
	b.innerHTML = '<span class="d"><strong></strong><small></small></span><em></em>'; // text only: labels can hold names and messages typed by other players
	b.querySelector('strong').textContent = label; b.querySelector('small').textContent = small || ''; b.querySelector('em').textContent = price == null ? '' : price ? fmt(price) : '무료';
	b.disabled = !ok || (price && S.cash < price);
	b.onclick = () => { if (price && S.cash < price) return; if (price) S.cash -= price; act(); save(); };
	sc.append(b); return b;
}
const weaponCap = i => (S.att?.[i] || []).includes('ext') ? Math.round(MD.WEAPONS[i].cap * 1.5) : MD.WEAPONS[i].cap;
// what the player's things would cost new
const assets = () => ({
	carVal: S.cars.reduce((a, t) => a + (MD.VEHICLES[t]?.price || 0), 0),
	homeVal: HOUSES.filter(h => S.houses?.includes(h.id)).reduce((a, h) => a + h.price, 0) + GARAGES.filter(g => S.garages?.includes(g.id)).reduce((a, g) => a + g.price, 0),
	airVal: Object.keys(S.crafts || {}).reduce((a, t) => a + (S.crafts[t] && CRAFT[t]?.price || 0), 0),
});
const worthNow = () => { const a = assets(); return purse.own() + (S.savings || 0) + a.carVal + a.homeVal + a.airVal + (life?.worth() || 0) + (biz?.worth() || 0); };
const ownedCars = () => cars.filter(c => c.ownIdx != null && !c.forSale);
const upkeep = createUpkeep({
	S, fmt, toast, save, phonePage, phoneBtn, assets, ownedCars: () => ownedCars(), bizCost: () => biz?.plain() || 0, flying: () => !!astra?.flying, tone: (...a) => sfxTone(...a), tell: (...a) => trophies ? trophies.tell(...a) : toast(a[1]),
	ready: () => game.started && S.tutorialDone && !player?.dead && !game.story && !game.heist && !modes.live,
});
// Take a car off the owned list. carMods and carFuel are keyed by the index in S.cars, so every later car's entries move down with it.
function unregisterCar(c) {
	const i = c.ownIdx; if (i == null) return;
	if (player.car === c) exitCar(true);
	S.cars.splice(i, 1);
	for (const key of ['carMods', 'carFuel']) {
		const next = {};
		for (const [k, v] of Object.entries(S[key] || {})) if (+k !== i) next[+k > i ? k - 1 : k] = v;
		S[key] = next;
	}
	for (const o of cars) if (o.ownIdx > i) o.ownIdx--;
	c.ownIdx = null; c.owned = false;
	if (game.lastCar === c) game.lastCar = null;
	c.remove(); save();
}
function lastCar() { return player.car || ownedCars().find(c => c === game.lastCar) || null; }
// called cars park around you broadside, with the driver's door right at you: left, in front, right, in turn (clockwise).
// A spot that another car or a wall already takes is skipped; if all three are taken the next ring out is used,
// so two cars never land on one spot and none sticks out of a building in a photo.
function valetSpot(c) {
	const p = player.pos, y = player.camYaw, f = [Math.sin(y), Math.cos(y)], r = [-Math.cos(y), Math.sin(y)];
	const W = c.V.W || 2, L = c.V.L || 4, st = c.obj?.userData?.seat || [.35, .6, 0];
	const sd = c.obj?.userData?.doorSide || Math.sign(st[0]) || 1, dz = (st[2] || 0) + .12; // driver's door side (car's own x) and where along the car it is
	const v = game.valet; if (!v || Math.hypot(p.x - v.x, p.z - v.z) > 15) game.valet = { x: p.x, z: p.z, next: 0 };
	const box = (x, z, a, w, l) => ({ x, z, a, w: w / 2, l: l / 2 });
	const axes = B => [[Math.cos(B.a), -Math.sin(B.a)], [Math.sin(B.a), Math.cos(B.a)]]; // the car's own x and forward
	const hits = (A, B) => { // two turned boxes touch (separating axes)
		const ax = [...axes(A), ...axes(B)], dx = B.x - A.x, dz = B.z - A.z;
		for (const [ux, uz] of ax) {
			const ra = (B2 => { const [X, F] = axes(B2); return B2.w * Math.abs(X[0] * ux + X[1] * uz) + B2.l * Math.abs(F[0] * ux + F[1] * uz); });
			if (Math.abs(dx * ux + dz * uz) > ra(A) + ra(B)) return false;
		}
		return true;
	};
	const walled = B => { // any part of the car inside a wall, tree or post
		const [X, F] = axes(B), list = solidsNear(B.x, B.z, B.l + 1);
		for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
			const x = B.x + F[0] * B.l * i / 2 + X[0] * B.w * j, z = B.z + F[1] * B.l * i / 2 + X[1] * B.w * j;
			if (list.some(s => s.h > .4 && p.y < s.h + CURB - .35 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)) return true;
		}
		return false;
	};
	const free = B => !walled(B) && !cars.some(o => o !== c && o.pos && Math.abs(o.pos.y - p.y) < 4 && Math.hypot(o.pos.x - B.x, o.pos.z - B.z) < B.l + (o.V?.L || 4) && hits(B, box(o.pos.x, o.pos.z, o.a, (o.V?.W || 2) + .5, (o.V?.L || 4) + .5)));
	for (let ring = 0; ring < 4; ring++) {
		const gf = 1.6 + ring * 2.8, gs = 1 + ring * 2.8; // gap to the car's side: in front, beside
		for (let t = 0; t < 3; t++) {
			const k = (game.valet.next + t) % 3, n = k === 1 ? f : k === 0 ? [-r[0], -r[1]] : r, gap = k === 1 ? gf : gs; // n: from you out to the car
			const a = Math.atan2(n[1] * sd, -n[0] * sd), F = [Math.sin(a), Math.cos(a)]; // turned so the driver's side faces you
			let u = k === 1 ? 0 : -.6 * (F[0] * f[0] + F[1] * f[1]); // the door right in front of you, or just behind your shoulder
			let cx = p.x + n[0] * (gap + W / 2) + F[0] * (u - dz), cz = p.z + n[1] * (gap + W / 2) + F[1] * (u - dz);
			if (k !== 1) { const over = (cx - p.x) * f[0] + (cz - p.z) * f[1] + L / 2 - (gf - .4); if (over > 0) { cx -= f[0] * over; cz -= f[1] * over; } } // keep clear of the one in front
			const B = box(cx, cz, a, W, L);
			if (free(B)) { game.valet.next = (k + 1) % 3; return [cx, cz, a]; }
		}
	}
	return [p.x + r[0] * 4 + f[0] * 3, p.z + r[1] * 4 + f[1] * 3, y];
}
function bringCar(c) {
	const [x, z, a] = valetSpot(c);
	c.pos.set(x, 0, z); c.a = a; c.vel.set(0, 0); c.vf = 0;
	c.wrecked = false; c.health = 100; c.damage = 0; c.burn = 0; c.obj.traverse(o => { if (o.userData.origMat) { o.material = o.userData.origMat; delete o.userData.origMat; } }); fxi.fix(c);
	c.sync();
}
// the flying suits this player may know of: the one that is for sale, an admin's own, the super developer's
const suitList = () => [SUIT_BUY, S.admin && SUIT_ADM, superDev() && SUIT_ID].filter(Boolean).map(k => ({ ...SUIT_T[k], have: astra.has(k), on: S.devSuit === k && astra.has(k) }));
function suitBuy(k) { const T = SUIT_T[k]; if (k !== SUIT_BUY || S.suitStatic) return false; if (S.cash < T.price) { toast(`돈이 모자라요 · ${fmt(T.price - S.cash)} 더 필요해요`); return false; } S.cash -= T.price; S.suitStatic = true; S.suitPick = k; save(); toast(`⚡ ${T.name}을 샀어요 · ${isTouch ? '오른쪽 위 ⚡ 변신 버튼' : 'U 키'}으로 입어요`.replace('키으로', '키로')); return true; }
function suitApp() {
	const L = suitList(), T = L.find(q => q.on), sc = phonePage(T ? `⚡ ${T.name} (베타)` : '⚡ 비행 슈트 (베타)', `에너지는 비행과 번개에, ${GRAIN}는 방패·드론·칼날·수리에 써요. 둘 다 저절로 차요.`);
	for (const q of L) phoneBtn(sc, q.have ? `${q.name} ${q.on ? '벗기' : '입기'}` : `${q.name} 사기 · ${fmt(q.price)}`, q.have ? (isTouch ? '점 세 개 버튼 안의 변신으로도 입고 벗어요' : 'U 키로도 입고 벗어요') : q.note, null, q.have || S.cash >= q.price, () => { if (q.have) { astra.toggle(q.id); closePhone(); } else if (suitBuy(q.id)) suitApp(); });
	if (!L.some(q => q.have)) return; const top = T || L.find(q => q.have), off = top.off;
	if (superDev() && !top.lite) { const sw = (k, t, n, f) => phoneBtn(sc, `${t}: ${S[k] !== false ? '켜짐' : '꺼짐'}`, n, null, true, () => { S[k] = S[k] === false; f?.(); suitApp(); }); sw('aide', astra.aide.name, '슈트를 벗어도 옆에서 알려 주는 인공지능 비서예요', () => astra.aide.hush()); if (S.aide !== false) { sw('aideVoice', '음성', '끄면 자막만 나와요', () => astra.aide.hush()); sw('aideAim', '자동 조준', '위험한 적을 스스로 골라 겨눠요'); sw('aideSlow', '자동 시간 감속', '위험한 순간에 시간을 늦춰요'); sw('aideDodge', '자동 회피', '총알과 달려드는 차를 대신 피해요'); } }
	const row = (k, t, n) => { const b = phoneBtn(sc, t, n, null, true, () => { }); b.querySelector('em').textContent = k; b.style.pointerEvents = 'none'; }; if (!isTouch) { row('SPACE', '날기 · 상승', '땅에서 누르면 떠올라요'); row('C', '하강 · 착륙', ''); row('SHIFT', '가속', '누르고 있으면 계속 빨라져요'); row('S', '급정지', ''); }
	for (const id in astra.SKILLS) { if (off.has(id)) continue; const [, k, t, m, e, g, cd] = astra.SKILLS[id], cs = v => Math.round(v * top.cost * 10) / 10, cl = Math.round(cd * top.cool * 10) / 10; row(isTouch ? m : k, t, [e && `에너지 ${cs(e)}`, g && `입자 ${Math.round(g * Math.min(1.4, top.cost) * 10) / 10}`, cl >= 1 && `${cl}초마다`].filter(Boolean).join(' · ')); }
	if (superDev() && !top.lite) { row('⚡', `만뢰 개방 · 궁극기 ${astra.OPEN}%`, `쿨타임과 소모가 사라지고 스킬이 바뀌어요. ${astra.SHUT}% 아래로 내려가면 닫혀요`); for (const id in astra.NAMES) row(isTouch ? astra.SKILLS[id][3] : astra.SKILLS[id][1], astra.NAMES[id][0], `${astra.SKILLS[id][2]} 대신`); }
}
// a box to type an amount of money in. acts: [label, most it may be, act(n)], the first one is what Enter does; hint(n) is the line below
const inWords = n => n < 10000 ? '' : [[1e8, '억'], [1e4, '만'], [1, '']].map(([u, nm], i) => { const v = Math.floor(n / u) % (i ? 1e4 : 1e9); return v ? v.toLocaleString('en-US') + nm : ''; }).filter(Boolean).join(' ') + ' 달러';
const money = n => fmt(n) + (n < 10000 ? '' : ` (${inWords(n)})`);
function amountBox(sc, { label, top, acts, hint }) {
	const f = document.createElement('form'), inp = document.createElement('input'), line = document.createElement('p'); f.className = 'phInput'; line.className = 'phHint';
	const amount = () => Number(inp.value.replace(/\D/g, '')), btns = [];
	const draw = () => { const n = amount(), h = hint(n); acts.forEach(([, max], i) => { btns[i].disabled = !n || n > max(); }); line.textContent = h.text; line.classList.toggle('bad', !!h.bad); };
	const run = i => { const n = amount(); if (!n || n > acts[i][1]()) return draw(); acts[i][2](n); };
	inp.inputMode = 'numeric'; inp.enterKeyHint = 'send'; inp.autocomplete = 'off'; inp.placeholder = `${label} ($)`; inp.setAttribute('aria-label', label);
	inp.oninput = () => {
		const after = inp.value.slice(inp.selectionStart).replace(/\D/g, '').length; // digits right of the caret, which stays put while commas come and go
		const d = inp.value.replace(/\D/g, '').slice(0, 12); inp.value = d ? Number(d).toLocaleString('en-US') : '';
		let at = inp.value.length; for (let k = after; k > 0 && at > 0; at--) if (inp.value[at - 1] !== ',') k--;
		inp.setSelectionRange(at, at); draw();
	};
	inp.onfocus = () => { if (isTouch) sc.scrollTop += (top || f).getBoundingClientRect().top - sc.getBoundingClientRect().top - 10; }; // clear of the on-screen keyboard
	inp.addEventListener('keydown', e => {
		const esc = e.key === 'Escape' && !e.isComposing; if (esc && uiOpen === 'shop') { inp.blur(); return; } // onEscape closes the shop window
		e.stopPropagation(); if (esc) closePhone();
	});
	inp.addEventListener('keyup', e => e.stopPropagation());
	f.append(inp);
	acts.forEach(([name], i) => { const b = document.createElement('button'); b.textContent = name; b.type = i ? 'button' : 'submit'; if (i) b.onclick = () => run(i); btns.push(b); f.append(b); });
	f.onsubmit = e => { e.preventDefault(); run(0); };
	sc.append(f, line); draw(); return draw;
}
function bankSave(sc) {
	const p = document.createElement('p'); p.textContent = `저축 계좌 ${fmt(S.savings)} · 연 4.5% (이자는 날마다)`; sc.append(p);
	const move = (n, text) => { S.cash -= n; S.savings += n; save(); toast(text); phoneApp('bank'); }; // n < 0: out of the savings
	amountBox(sc, {
		label: '저축 금액',
		acts: [['넣기', () => S.cash, n => move(n, `저축에 ${fmt(n)} 넣었어요`)], ['찾기', () => S.savings, n => move(-n, `저축에서 ${fmt(n)} 찾았어요`)]],
		hint: n => {
			if (!n) return { text: '넣거나 찾을 금액을 써 주세요' };
			const put = n <= S.cash, get = n <= S.savings;
			return put || get ? { text: `${money(n)} ${put && get ? '넣기 · 찾기' : put ? '넣기' : '찾기'}` } : { bad: true, text: `현금 ${fmt(S.cash)}, 저축 ${fmt(S.savings)}보다 많아요` };
		},
	});
	phoneBtn(sc, '저축 전액 찾기', '', null, S.savings > 0, () => { S.cash += S.savings; S.savings = 0; phoneApp('bank'); });
}
// sending money: pick who, type the amount
let sendTo = ''; // who was picked last
function bankSend(sc) {
	const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
	const N = net(), who = [...(N?.players() || []).map(n => ['p:' + n, n]), ['mom', '엄마']];
	if (!who.some(w => w[0] === sendTo)) sendTo = who[0][0];
	sc.append(el('h3', '', '송금'));
	if (who.length === 1) sc.append(el('p', '', N ? '같은 방에 다른 플레이어가 없습니다.' : '폰 > 온라인에서 접속하면 다른 플레이어에게 송금할 수 있어요.'));
	const row = el('div', 'phWho'), name = () => who.find(w => w[0] === sendTo)[1], dear = () => name() + (sendTo === 'mom' ? '' : '님');
	const mark = () => { for (const b of row.children) { const on = b.dataset.id === sendTo; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } };
	sc.append(row);
	const draw = amountBox(sc, {
		label: '보낼 금액', top: row,
		acts: [['송금', () => S.cash, n => {
			if (sendTo === 'mom') { S.cash -= n; chatPush('mom', 'me', `[송금] ${fmt(n)}`); chatPush('mom', '엄마', '고맙다 우리 아들~ 아껴 써!'); }
			else if (net()?.send(name(), n, '응애은행 송금')) chatPush(sendTo, 'me', `[송금] ${fmt(n)}`);
			else { toast(`송금 실패 · ${dear()}이 나갔거나 연결이 끊겼어요`); return; }
			save(); toast(`${dear()}에게 ${fmt(n)} 송금 완료`); phoneApp('bank');
		}]],
		hint: n => n > S.cash ? { bad: true, text: `현금이 부족해요 · 가진 현금 ${fmt(S.cash)}` } : { text: n ? `${dear()}에게 ${money(n)} 보내기` : `${dear()}에게 보낼 금액을 써 주세요` },
	});
	for (const [id, nm] of who) { const b = el('button', '', nm); b.type = 'button'; b.dataset.id = id; b.onclick = () => { sendTo = id; mark(); draw(); }; row.append(b); }
	mark();
}
function phoneApp(id) {
	phoneFrom = phoneTiles.groupOf(id) || null;
	if (modes.app(id)) return;
	if (id === 'rank') { $('phone').hidden = true; rank.open(); return; }
	if (id === 'chat') { if (online.on) phoneChat('room'); else phoneApp('msg'); return; }
	if (id === 'net') { closePhone(); openNet(); return; }
	if (id === 'pal') { pals.app(); return; }
	if (id === 'gest') { gestures.app(); return; }
	if (id === 'ongal') { social.app(); return; }
	if (id === 'slow') { closePhone(); pressed.add('z'); return; }
	if (id === 'full') { closePhone(); goFullscreen(); return; }
	if (id === 'biz') { biz?.app(); return; }
	if (id === 'bill') { upkeep.app(); return; }
	if (['ins', 'valet'].includes(id) && upkeep.blocked()) { toast('밀린 돈을 먼저 내 주세요'); upkeep.app(); return; }
	if (id === 'story') { story?.app(); return; }
	if (id === 'trophy') { trophies?.app(); return; }
	if (id === 'earn') { earn?.app(); return; }
	if (id === 'daily') { daily?.app(); earn?.page(id); return; }
	if (id === 'cal') { yearly?.app(); return; }
	if (id === 'tow') { if (game.inside) toast('밖에 나가서 쓸 수 있어요'); else tow.app(); return; }
	if (id === 'hunt') { (animals ||= startAnimals()).app(); return; }
	if (id === 'pad') { gamepad.app(); return; }
	if (id === 'suit') { suitApp(); return; }
	if (life?.app(id) || trips?.app(id)) return;
	if (game.inside && ['ins', 'valet', 'auto', 'drone', 'taxi', 'race', 'jobs', 'cam'].includes(id)) { toast('밖에 나가서 쓸 수 있어요'); return; }
	if (id === 'race') { closePhone(); fun.startRace(); return; }
	if (id === 'ins') {
		const sc = phonePage('응애 손해보험', '어디서든 출동합니다. 정비소까지 갈 필요 없어요.');
		const c = lastCar();
		phoneBtn(sc, '긴급 출동 수리', c ? `${c.V.name} · 차체 ${Math.round(c.health)}%` : '타고 있거나 최근 탄 차가 없습니다', upkeep.repair(c, 500), c && (c.health < 100 || fxi.isWorn(c)) && !c.wrecked, () => { c.health = 100; c.damage = 0; fxi.fix(c); toast('보험 출동 · 수리 완료'); phoneApp('ins'); });
		phoneBtn(sc, '폐차 복구 + 배달', '부서지거나 불탄 내 차를 내 옆으로. 차값에 따른 수리비는 고지서로 나와요', 3000, ownedCars().some(c => c.wrecked) && !player.car, () => { const w = ownedCars().find(c => c.wrecked); bringCar(w); toast(`${w.V.name} 복구해서 가져왔습니다`); phoneApp('ins'); }); // the phone stays open to call more
		phoneBtn(sc, '주유 배달 트럭 부르기', c ? (game.fuelRun ? '트럭이 오고 있어요' : `${c.V.name} · 연료 ${Math.round(carFuel(c))}L · 트럭이 와서 가득 채워요 · 도착 시 ${fmt(deliveryPrice(c))}`) : '타고 있거나 최근 탄 차가 없습니다', null, !!c && !game.fuelRun && S.cash >= deliveryPrice(c), () => { if (callFuelDelivery(c)) phoneApp('ins'); });
		phoneBtn(sc, '견인 (막힌 차 빼기)', '타고 있는 차를 근처 도로 위로 옮깁니다', 200, !!player.car, () => { const c = player.car, [i, j] = nearestNode(c.pos.x, c.pos.z), N = nodeXZ(i, j); c.pos.set(N.x + 8, 0, N.y + 2.5); c.a = Math.PI / 2; c.vel.set(0, 0); c.sync(); toast('견인 완료'); closePhone(); });
	} else if (id === 'valet') {
		const sc = phonePage('차 호출', player.car ? '차에서 내린 뒤 호출하세요.' : '내 차를 지금 있는 곳으로 가져다 드립니다.');
		const own = ownedCars();
		if (!own.length) { const p = document.createElement('p'); p.textContent = '보유한 차가 없습니다. 자동차 매장에서 사 보세요.'; sc.append(p); }
		for (const c of own) phoneBtn(sc, c.V.name, c.wrecked ? '파손됨 (보험에서 복구)' : `${Math.round(c.pos.distanceTo(player.pos))}m 떨어져 있음`, 300, !player.car && !c.wrecked, () => { bringCar(c); toast(`${c.V.name} 도착!`); phoneApp('valet'); }); // the phone stays open to call the next one
	} else if (id === 'tune') { // the mechanic comes to the car
		const c = player.car, own = c?.ownIdx != null, still = c && Math.abs(c.vf) < 1.5, ok = own && still && !game.wanted && !c.wrecked;
		if (ok) { closePhone(); openShop('tune'); return; }
		const sc = phonePage('튜닝', !own ? '튜닝할 내 차에 타고 다시 열어 주세요.' : !still ? '차를 세우면 어디서든 튜닝할 수 있어요.' : game.wanted ? '수배 중에는 정비사가 오지 않아요. 정비소로 직접 가면 돼요.' : '부서진 차예요. 보험에서 먼저 복구해 주세요.');
		phoneBtn(sc, '정비소로 길 안내', '정비소에서는 언제든 튜닝할 수 있어요', 0, true, () => { closePhone(); setWaypoint(world.pois.garage.x, world.pois.garage.z); toast('정비소를 목적지로 찍었어요'); });
	} else if (id === 'mycar') {
		const own = ownedCars().sort((a, b) => a.ownIdx - b.ownIdx);
		const sc = phonePage('내 차 관리', own.length ? '두 번 누르면 등록이 해제됩니다. 차와 튜닝이 사라지고 환불은 없어요.' : '등록된 차가 없습니다.');
		for (const c of own) {
			const tuned = TU.isTuned(S.carMods?.[c.ownIdx]);
			const info = `${c === player.car ? '지금 타고 있는 차' : `${Math.round(c.pos.distanceTo(player.pos))}m 떨어져 있음`}${tuned ? ' · 튜닝됨' : ''}${c.wrecked ? ' · 파손됨' : ''}`;
			let armed = false;
			const b = phoneBtn(sc, c.V.name, info, null, true, () => {
				if (!armed) { armed = true; b.querySelector('em').textContent = '한 번 더!'; b.querySelector('small').textContent = '한 번 더 누르면 등록해제'; return; }
				unregisterCar(c); toast(`${c.V.name} 등록해제 완료`); phoneApp('mycar');
			});
			b.querySelector('em').textContent = '등록해제';
		}
	} else if (id === 'auto') {
		const sc = phonePage('자율주행', '차를 탄 상태에서 켜세요. 지도에 목적지를 찍으면 그곳까지 갑니다. 핸들·페달을 조작하면 꺼져요. 미친운전은 신호를 무시하고 차의 최대속도로 달려요.');
		const c = player.car;
		phoneBtn(sc, c?.ap ? '자율주행 끄기' : '자율주행 켜기', c ? (S.waypoint ? '목적지까지 운전' : '목적지 없음 · 도로를 따라 주행') : '차에 타야 합니다', 0, !!c, () => { if (c.ap) { c.ap = null; toast('자율주행 해제'); } else startAutopilot(); closePhone(); });
		if (c?.ap?.mode !== 'wild' || c.ap.law) phoneBtn(sc, '🔥 미친운전 켜기', c ? `차의 최대속도 ${Math.round(c.V.speed * 3.6)}km/h로 질주${c.V.nitro ? ' · 부스터' : ''} · 사람도 차도 신호도 무시` : '차에 타야 합니다', 0, !!c && !c.taxi, () => { startAutopilot(true); closePhone(); });
		for (const [v, nm] of [[11, '안전 운전 (40km/h)'], [16, '보통 (58km/h)'], [24, '빠르게 (86km/h)'], ['max', `🚀 최고속력${c ? ` (${Math.round(c.V.speed * 3.6)}km/h${c.V.nitro ? ' + 부스터' : ''})` : ''}`]].reverse()) phoneBtn(sc, nm + ((S.apPace || 'max') === v ? ' ✓' : ''), v === 'max' ? '신호를 지키며 최고속력 · 니트로가 있으면 자동 사용' : '자율주행 속도', 0, true, () => { S.apPace = v; if (c?.ap && !c.taxi && !(c.ap.mode === 'wild' && !c.ap.law)) startAutopilot(); phoneApp('auto'); });
		phoneBtn(sc, '지도 열고 목적지 찍기', '', 0, true, () => { closePhone(); uiOpen = 'map'; $('bigmap').hidden = false; drawBigMap(); });
	} else if (id === 'drone') {
		const sc = phonePage('정찰 드론', '90초 동안 하늘에서 주변을 살펴봅니다. 반경 300m.');
		phoneBtn(sc, '드론 띄우기', '이동: 조이스틱/WASD · 상승: 점프 · 하강: 조준/C · 복귀: 탑승/F', 0, true, () => { closePhone(); startDrone(); });
	} else if (id === 'taxi') {
		const free = biz.owns('taxi'), sc = phonePage('응애 택시', free ? '사장님은 무료예요.' : '기본요금 $3 + 마일당 $2.50 (미국 시세).');
		const d = S.waypoint ? Math.hypot(S.waypoint.x - player.pos.x, S.waypoint.z - player.pos.z) : 0, est = Math.round(3 + d * 1.3 / 1609 * 2.5);
		phoneBtn(sc, S.waypoint ? `택시 부르기 · 타고 가기 (${free ? '무료' : `약 ${fmt(est)}`})` : '목적지를 먼저 지도에서 찍으세요', game.wanted ? '수배 중에는 택시가 오지 않습니다' : '택시가 와서 목적지까지 운전합니다 · 도중에 F로 하차', null, !!S.waypoint && !veh() && !game.wanted, () => { callTaxi(); closePhone(); });
		phoneBtn(sc, S.waypoint ? '빠른 이동 (바로 도착)' : '빠른 이동', '시간을 건너뛰고 목적지에 내립니다', S.waypoint ? free ? 0 : est + 5 : null, !!S.waypoint && !veh() && !game.wanted && !story?.limited, () => {
			const [i, j] = nearestNode(S.waypoint.x, S.waypoint.z), N = nodeXZ(i, j);
			if (SE.isK([i, j])) player.pos.copy(footNear(S.waypoint.x, S.waypoint.z)); else player.pos.set(N.x + ROAD + 2.2, CURB, N.y + ROAD + 2.2); camState.snap = true; setWaypoint(null); toast('택시로 도착했습니다'); closePhone();
		});
		phoneBtn(sc, '지도 열기', '', 0, true, () => { closePhone(); uiOpen = 'map'; $('bigmap').hidden = false; drawBigMap(); });
		phoneBtn(sc, '택시 기사로 일하기', '폰 > 돈벌이 > 일자리', 0, true, () => phoneApp('jobs'));
	} else if (id === 'lawyer') {
		const fee = game.wanted * 5000;
		const sc = phonePage('김변호사', game.wanted ? `수배 ${'★'.repeat(game.wanted)} · 연줄을 써서 수배를 풀어 드립니다.` : '지금은 수배가 없습니다.');
		phoneBtn(sc, '수배 해제', '경찰이 추격을 멈추고 돌아갑니다', fee || null, !!game.wanted && !game.heist && !trips?.hot, () => { callOff(); toast('수배 해제 · 변호사 처리 완료'); phoneApp('lawyer'); });
	} else if (id === 'ammo') {
		const sc = phonePage('탄약 배달', '가진 총 탄약을 가득 채워 드립니다 (배달비 포함 2배 가격).');
		MD.WEAPONS.forEach((w, i) => { if (!S.weapons[i] || !w.cap || w.dev || w.season) return; const pr = Math.round(w.price * .3); phoneBtn(sc, w.name + (arms.stowed(i) ? ' · 트렁크' : ''), `${S.ammo[i].mag} / ${S.ammo[i].res}`, pr, true, () => { S.ammo[i] = { mag: weaponCap(i), res: w.reserve }; toast(`${w.name} 탄약 배달 완료`); phoneApp('ammo'); }); });
	} else if (id === 'jobs') {
		const sc = phonePage('일자리', `한 번 근무에 보통 $12,000~25,000. 급여는 1분마다, 최대 6분치까지. 누적 근로소득 ${fmt(S.jobEarned || 0)}`);
		if (game.gig) phoneBtn(sc, `근무 중: ${game.gig.T.title}`, `${game.gig.i + 1}/${game.gig.stops.length} 단계 · 근무 취소하려면 누르세요`, 0, true, () => { endGig(false); phoneApp('jobs'); });
		phoneBtn(sc, '🍱 시장 배달', game.job ? '배달 중 · 주황색 표시로 가세요' : '걸어서도 할 수 있어요 · 가까운 곳 $5,000, 먼 곳 $15,000까지', null, !game.job && !game.gig, () => { closePhone(); startJob(); }).querySelector('em').textContent = '시작';
		if (!player.car && !game.gig) phoneBtn(sc, S.cars.length ? '🚗 내 차 부르기' : '🚗 차가 없어요? 사러 가기', S.cars.length ? '🚗 표시가 있는 일은 차에 타면 열려요' : `자동차는 ${fmt(MD.VEHICLES.hatch.price)}부터 · 가까운 매장까지 길을 표시해요`, null, true, () => S.cars.length ? phoneApp('valet') : earn.toDealer());
		for (const T of GIG_TYPES) phoneBtn(sc, T.title + (T.car ? ' 🚗' : ''), T.desc + (T.car && !player.car ? ' · 차 필요' : ''), null, !game.gig && (!T.car || !!player.car), () => { startGig(T.id); closePhone(); }).querySelector('em').textContent = '시작';
	} else if (id === 'bank') {
		const sc = phonePage('응애은행', '');
		S.savings ||= 0;
		const { carVal, homeVal } = assets();
		const p = document.createElement('div'); p.className = 'phBank';
		p.innerHTML = `<div>현금<b>${fmt(S.cash)}</b></div><div>차량 ${S.cars.length}대<b>${fmt(carVal)}</b></div><div>부동산<b>${fmt(homeVal)}</b></div><div>총 자산<b>${fmt(S.cash + S.savings + carVal + homeVal)}</b></div>`;
		sc.append(p);
		bankSave(sc);
		bankSend(sc);
	} else if (id === 'skills') {
		const sc = phonePage('능력치', '하면 할수록 늘어요. 달리기 → 체력, 운전 → 운전, 명중 → 사격, 근접 공격 → 근력');
		const p = document.createElement('div'); p.className = 'phBank';
		p.innerHTML = Object.entries(SKILLS).map(([k, nm]) => `<div>${nm}<b>${Math.floor(S.skills?.[k] || 0)} / 100</b></div>`).join('') + `<div>배고픔<b>${Math.round(S.hunger ?? 100)}</b></div><div>피로<b>${Math.round(S.energy ?? 100)}</b></div>${street.drunk ? `<div>취기<b>${Math.round(street.drunk * 100)}</b></div>` : ''}`;
		sc.append(p); bodyPage(sc);
	} else if (id === 'msg') {
		const sc = phonePage('메시지', '');
		const N = net(), list = [...pals.friends().map(f => ['f:' + f.u, `🤝 ${f.n}${f.v ? ' 🟢' : ''}`]), ...(N ? [['room', '💬 전체 채팅'], ...(S.crew ? [['crew', `👥 크루 ${S.crew.name}`]] : [])] : []), ...(N?.players() || []).map(n => ['p:' + n, '🌐 ' + n]), ...CONTACTS.map(c => [c.id, c.name])];
		if (!N) { const q = document.createElement('p'); q.textContent = '폰 > 온라인에서 접속하면 다른 플레이어와 대화할 수 있어요.'; sc.append(q); }
		for (const [cid, nm] of list) { const last = (S.chats[cid] || []).slice(-1)[0]; phoneBtn(sc, nm + (unread[cid] ? ` 🔴 ${unread[cid]}` : ''), last ? last[1] : '대화 시작하기', null, true, () => phoneChat(cid)); }
		const h = document.createElement('h3'); h.textContent = '알림'; sc.append(h);
		for (const [t, m] of msgLog.slice(0, 15)) { const p = document.createElement('div'); p.className = 'phMsg'; p.innerHTML = `<small>${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}</small> `; p.append(m); sc.append(p); }
	} else if (id === 'cam') { closePhone(); enterPhoto(); }
	else if (id === 'set') { closePhone(); openPause(); }
	else if (id === 'keys') { closePhone(); openKeys(); }
	else if (id === 'lay') { closePhone(); openLayout(); }
}

// ---------------------------------------------------------------- gun parts (attachments)
const ATTS = [
	{ id: 'sup', name: '소음기', price: 1200, desc: '총소리가 작아져 주변이 덜 놀라고 신고가 줄어듭니다', ok: w => ['pistol', 'smg', 'rifle', 'sniper'].includes(w.base) && w.type !== 'revolver' },
	{ id: 'ext', name: '확장 탄창', price: 900, desc: '장탄수 1.5배', ok: w => w.cap > 2 && w.base !== 'sniper' && w.type !== 'revolver' },
	{ id: 'grip', name: '수직 손잡이', price: 800, desc: '반동 40% 감소, 집탄 향상', ok: w => w.base !== 'pistol' || w.type === 'mp' },
	{ id: 'laser', name: '레이저 사이트', price: 600, desc: '탄 퍼짐 20% 감소', ok: w => true },
	{ id: 'red', name: '도트 사이트', price: 500, desc: '조준 확대·정확도 향상', ok: w => !w.scope },
	{ id: 'scope', name: '4배율 조준경', price: 1500, desc: '정밀 조준경 (우클릭/조준 시 확대)', ok: w => !w.scope && ['rifle', 'smg'].includes(w.base) },
];
const wCache = new Map();
const arms = createArms({
	all: () => !!(S.armsAll && superDev()), S, $, save, toast, game, scene, renderer, camera, mouse, keys, pressed, cars, registerGun: (g, t) => AS.registerGun(g, t), player: () => player, weapon: i => weapon(i), select: i => selectWeapon(i), isTouch: () => isTouch, turn: (x, y) => tdelta(x, y), tone: (...a) => sfxTone(...a), door: shut => snd.door?.(shut), vibrate: ms => { if (isTouch) navigator.vibrate?.(ms); },
	pad: { get on() { return gamepad.on; }, get look() { return gamepad.look; } }, open: k => openShop(k), kind: () => shopKind, isOpen: k => k ? uiOpen === 'shop' && shopKind === k : !!uiOpen, close: () => closeShop(), aim: (p, d, far) => raySolids(p, d, far), lamps: lampLights, night: () => night.value,
});
var astra; // the flying suit (astrape.js), made below once everything it talks to exists; while it fights, the guns stay in the holster
function weapon(i = astra?.active() ? 0 : player.weapon) {
	const base = MD.WEAPONS[i], a = S.att?.[i];
	if (!a || !a.length) return base;
	const key = i + ':' + a.join(',');
	if (wCache.has(key)) return wCache.get(key);
	const w = { ...base };
	if (a.includes('sup')) { w.quiet = true; w.dmg *= .95; }
	if (a.includes('ext')) w.cap = Math.round(base.cap * 1.5);
	if (a.includes('grip')) { w.recoil *= .6; w.spread *= .85; }
	if (a.includes('laser')) w.spread *= .8;
	if (a.includes('red')) { w.zoom = w.zoom || .72; w.spread *= .9; }
	if (a.includes('scope')) { w.scope = true; w.zoom = .45; }
	wCache.set(key, w); return w;
}
function refreshAtts() {
	for (const set of [player.guns, player.vm?.guns]) if (set) for (const t in set) {
		const att = set[t]?.userData.att; if (!att) continue;
		const i = MD.WEAPONS.findIndex(w => w.type === t), a = S.att?.[i] || [];
		for (const k in att) att[k].visible = a.includes(k);
	}
}
const isMelee = w => w.base === 'fist' || w.base === 'melee';
const handEmpty = () => weapon().base === 'throw' && S.ammo[player.weapon].mag <= 0; // the grenade has just left the hand
for (const A of ATTS) { const ok = A.ok; A.ok = w => !w.proj && !w.beam && !w.cash && ok(w); } // no scopes on grenades
const cycleWeapon = dir => arms.cycle(dir);
function selectWeapon(i) {
	if (i && schools?.peace()) { schools.provoke(); return; }
	if (i && concert?.peace()) { concert.refuse(); return; }
	if (!S.weapons[i] || MD.WEAPONS[i].dev && !superDev() || !arms.inHand(i) || stickup?.on && !stickup.oneHand(i)) return;
	dev.letGo(0);
	player.weapon = i; player.reload = 0;
	sfxTone(600, .05, 'square', .05);
}

// up onto the pier: the arms pull, then the legs follow
function haulOut(p, dt) {
	const h = p.haul; h.t += dt / .95; const a = clamp(h.t / .62, 0, 1), b = clamp((h.t - .45) / .55, 0, 1), s = v => v * v * (3 - 2 * v);
	p.pos.set(lerp(h.x0, h.x1, s(b)), lerp(h.y0, h.y1, s(a)), lerp(h.z0, h.z1, s(b))); p.yaw += wrapA(Math.atan2(h.x1 - h.x0, h.z1 - h.z0) - p.yaw) * Math.min(1, dt * 14);
	p.swim = false; p.vel.set(0, 0, 0); p.k = p.run = p.aim = 0; p.onGround = true; pressed.delete(' ');
	p.crouch = Math.sin(clamp(h.t, 0, 1) * Math.PI) * .9; p.pose({ haul: 1 - b, haulY: h.y1 }); p.model.userData.head.visible = S.view !== 'first'; p.model.visible = true;
	if (h.t >= 1) { p.haul = null; p.crouch = 0; }
}
// over a low wall or up onto a box (climb.js)
function climbing(p, dt) {
	const h = p.climb, a = climbStep(h, p.pos, dt), dir = Math.atan2(h.dx, h.dz); p.yaw += wrapA(dir - p.yaw) * Math.min(1, dt * 16); pressed.delete(' ');
	p.k = p.run = p.aim = 0; p.onGround = true; p.crouch = a.crouch; for (const t in p.guns) p.guns[t].visible = false;
	p.pose({ haul: a.grip, haulY: h.top, haulZ: a.ahead, over: h.over ? a.grip : 0 }); p.model.userData.head.visible = S.view !== 'first'; p.model.visible = true;
	if (!a.done) return;
	p.climb = null; p.crouch = 0; const v = h.over ? Math.min(h.v, 5) : Math.min(h.v, 1); p.vel.set(h.dx * v, 0, h.dz * v); // carries on running
}
// rings and drops around anyone moving in the water
function ripples(p, dt, wade) {
	if (!p.swim && !(wade > .02)) return;
	const v = Math.hypot(p.vel.x, p.vel.z); p.ripT = (p.ripT ?? 0) - dt * (.6 + v * .7); if (p.ripT > 0) return; p.ripT = .75;
	const k = clamp(v / 2.7, 0, 1); waterFx.stroke(p.pos.x + Math.sin(p.yaw) * .35 * k, p.pos.z + Math.cos(p.yaw) * .35 * k, k); if (v > .6 && p === player) sfxSplash(.05 + k * .1, true);
}
function updatePlayerFoot(dt) {
	if (player.fall > 0) { const p = player; p.fall -= dt; p.vel.set(0, 0, 0); const T = p.toss; if (T) { // thrown by a bus: slides on, and is pushed along in front of it, never under it
		p.pos.x += T.x * dt; p.pos.z += T.z * dt; const k = Math.exp(-3 * dt); T.x *= k; T.z *= k; if (!ghost()) p.collide(); const y = Math.max(seaFloor(p.pos.x, p.pos.z, p.pos.y), carFloor(p.pos.x, p.pos.z, p.pos.y)); if (Math.abs(p.pos.y - y) < 1) p.pos.y = y; else if (p.pos.y > y) { p.fall = 0; p.toss = null; p.top = p.pos.y; p.vel.set(T.x, 0, T.z); p.onGround = false; return; } /* over an edge: falls */ if (p.fall <= 0) p.toss = null; } p.k = p.run = p.aim = p.punch = 0; p.onGround = true; pressed.delete(' '); p.pose(); p.model.userData.head.visible = S.view !== 'first'; AS.wantAvatarIdx(p.model, S.avatar ?? 0); p.model.visible = true; return; }
	if (game.hiding || game.fishing || game.farming) { player.vel?.set(0, 0, 0); return; }
	const p = player;
	if (pool.check()) { updateWeapon(dt, false, true); return; } // a passenger can shoot out of the window, like the driver
	if (stickup.still() || sneak.still()) { for (const t in p.guns) p.guns[t].visible = false; p.pose(sneak.hands()); p.model.userData.head.visible = S.view !== 'first'; AS.wantAvatarIdx(p.model, S.avatar ?? 0); p.model.visible = true; return; } // on the knees before the police, or both hands full (sneak.js)
	if (street.hold(dt, (isTouch || touchState.stickId === 'pad') && touchState.stickId !== null ? Math.hypot(touchState.mx, touchState.my) > .3 : ['w', 'a', 's', 'd'].some(k => keys.has(k)))) return; // resting, or over a bonnet (street.js)
	if (outings.update(dt) || trips?.hold(dt) || boarding.update(dt) || theft.hold(dt) || living?.workout.hold(dt) || animals?.hold(dt) || living?.robbery.hold(dt) || ctl.hold(dt)) return;
	if (astra.foot(dt)) return;
	const stickOn = (isTouch || touchState.stickId === 'pad') && touchState.stickId !== null;
	const fwdIn = stickOn ? -touchState.my : (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0), strafe = stickOn ? touchState.mx : (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
	const stickMag = stickOn ? Math.min(1, Math.hypot(touchState.mx, touchState.my)) : 1;
	let running = stickOn ? (runByStick() && touchState.stickId !== 'pad' ? stickMag > .92 : keys.has('shift')) : keys.has('shift') && fwdIn >= 0;
	const fy = p.camYaw;
	const f = new V3(Math.sin(fy), 0, Math.cos(fy)), r = new V3(-Math.cos(fy), 0, Math.sin(fy));
	const wish = f.multiplyScalar(fwdIn).add(r.multiplyScalar(strafe));
	if (living && !wish.lengthSq()) { const a = living.doors.step(p); if (a) wish.copy(a); } street.walk(wish); p.wx = wish.x; p.wz = wish.z;
	const go = boarding.steer(dt, wish.lengthSq() > .09 || pressed.has(' ')); if (go) { wish.set(go.x, 0, go.z); running = go.run; } else if (sneak.low) running = false; // round the car to the door
	const fpGun = S.view === 'first' && !isMelee(weapon()), aiming = !go && (stickup.on || mouse.right || fpGun && !cover.on || cover.hot) && !p.dead && !p.swim;
	game.legHurtT = Math.max(0, (game.legHurtT || 0) - dt); game.armHurtT = Math.max(0, (game.armHurtT || 0) - dt);
	const speed = (running && !aiming && !game.legHurtT ? 6.2 : aiming ? 2.2 : 2.6) * buffM('spd') * (game.legHurtT ? .55 : 1) * (S.admin && S.devRun ? 3 : 1) * needSpeed() * (running ? 1 + skill('stamina') * .15 : 1) * (running && astra.active() ? 1.5 : 1) * (stickup.on ? .6 : 1) * (sneak.low ? aiming ? .6 : .56 : 1);
	if (running && (keys.has('w') || touchState.stickId != null)) skillUp('stamina', dt * .03);
	if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(stickOn && !running && !go ? Math.max(.35, stickMag) : 1);
	if (p.haul) { haulOut(p, dt); return; }
	const cv = cover.step(p, dt, wish, { aim: aiming && !(fpGun && !mouse.right && !cover.hot), look: p.camYaw }); // along the wall, out of it, or rolling (cover.js)
	if (p.climb) { climbing(p, dt); return; }
	if (dive.on && dive.step(p, dt, { fwd: fwdIn, side: strafe, run: running })) { // below the surface (dive.js)
		pressed.delete(' '); for (const t in p.guns) p.guns[t].visible = false; p.pose({ fp: S.view === 'first', pitch: 0 }); bodyTip(p.model, dive.tilt); p.model.userData.head.visible = S.view !== 'first'; AS.wantAvatarIdx(p.model, S.avatar ?? 0); p.model.visible = true; return;
	}
	const wade = Math.max(SW.wading(p.pos), disasters.wade(p.pos)), pace = p.swim ? (running ? 2.7 * (1 + skill('stamina') * .2) : 1.35) * (S.admin && S.devRun ? 3 : 1) : speed * (1 - .6 * wade);
	const jetOn = S.admin && S.devJet && !p.onGround, accel = p.swim ? 2.6 : p.onGround ? 14 : jetOn ? 5 : 3;
	const thirdOnFoot = p.onGround && !p.swim && !aiming && S.view !== 'first' && !game.fight;
	if (thirdOnFoot && wish.lengthSq() > .01) wish.multiplyScalar(lerp(1, Math.max(.12, Math.cos(wrapA(Math.atan2(wish.x, wish.z) - p.yaw))), clamp(Math.hypot(p.vel.x, p.vel.z) / 3, 0, 1))); // turning round takes the speed off first
	if (cv) { p.vel.x = cv.vx; p.vel.z = cv.vz; }
	else { // weight: a body needs a few steps to get going and to stop
		let dx = (wish.x * pace * (jetOn ? 3 : 1) - p.vel.x) * (1 - Math.exp(-accel * dt)), dz = (wish.z * pace * (jetOn ? 3 : 1) - p.vel.z) * (1 - Math.exp(-accel * dt));
		const l = Math.hypot(dx, dz), stop = dx * p.vel.x + dz * p.vel.z < 0, max = (S.admin && S.devRun ? 5 : 1) * (stop ? 19 : 14) * dt; if (p.onGround && !p.swim && l > max) { dx *= max / l; dz *= max / l; }
		p.vel.x += dx; p.vel.z += dz;
	}
	if (pressed.has(' ') && p.swim && S.admin && S.devJet) { p.swim = p.onGround = false; p.pos.y += .4; p.vel.y = 6; } // the jetpack lifts out of the water
	else if (pressed.has(' ') && p.swim) { const l = SW.ledge(p); if (l) { p.haul = { ...l, y0: p.pos.y, t: 0 }; waterFx.splash(p.pos.x, p.pos.z, .3); } }
	else if (pressed.has(' ') && p.onGround && !p.swim && !aiming && !ghost() && !trains?.on && !astra.active() && street.jump(p, wish.x, wish.z, Math.hypot(p.vel.x, p.vel.z))) { pressed.delete(' '); tut.jumps++; }
	else if (pressed.has(' ') && p.onGround && !ghost() && !trains?.on && !(S.admin && (S.devJump || S.devJet)) && !(wade > .3) && !game.fight && !game.legHurtT && (p.climb = obstacle(p.pos, wish.lengthSq() > .01 ? Math.atan2(wish.x, wish.z) : p.yaw, Math.hypot(p.vel.x, p.vel.z)))) { p.climb.v = Math.hypot(p.vel.x, p.vel.z); tut.jumps++; }
	else if (pressed.has(' ') && p.onGround) { p.vel.y = (S.admin && S.devJump ? 16 : 5.2) * (1 - .5 * wade); p.onGround = false; tut.jumps++; }
	if (!p.swim) { p.vel.y -= 16 * dt; dev.jet(p, dt); }
	const prevY = p.pos.y;
	p.pos.addScaledVector(p.vel, dt);
	const floor = Math.max(seaFloor(p.pos.x, p.pos.z, prevY), carFloor(p.pos.x, p.pos.z, prevY)); // ground, low props, roofs, the pier, the sea bed
	const fall = p.vel.y, wet = p.swim, swims = seaWalk() ? p.swim = false : SW.float(p, dt, game.time);
	if (swims && !wet) { if (fall < -2) { waterFx.splash(p.pos.x, p.pos.z, Math.min(1, -fall / 12)); sfxSplash(Math.min(1, .3 - fall / 14)); } if (!game.swamHint) { game.swamHint = true; toast(isTouch ? '스틱으로 헤엄쳐요 · 달리기로 더 빨리 · 부두 옆에서 점프로 올라가기' : 'W·A·S·D로 헤엄쳐요 · SHIFT 빠르게 · 부두 옆에서 SPACE로 올라가기'); } }
	const onSea = floor === SW.WATER_Y && p.pos.y <= floor + .01 && seaWalk();
	ripples(p, dt, onSea && Math.hypot(p.vel.x, p.vel.z) > .3 ? .1 : wade);
	p.top = p.onGround || wet ? prevY : Math.max(p.top ?? prevY, prevY); // the highest point since the feet left the ground
	if (p.pos.y <= floor) { p.pos.y = floor; p.vel.y = 0; p.onGround = true; if (!swims && fall < -9) landHard(p, Math.min(fall * fall / 32, p.top - floor), fall); }
	else if (!swims && p.pos.y - floor > .3) p.onGround = false;
	if (!ghost() && !trains?.on) { if (!p.swim && !game.fight) bumpPeople(dt); p.collide(); collideRoof(p.pos, .32); } // in a train only its own walls count
	// push from cars & get hit
	if (!ghost() && !trains?.on) for (const c of cars) {
		if (p.pos.y > c.pos.y + 2.6 || p.pos.y < c.pos.y - 1.8 || c.fly || Math.abs(p.pos.x - c.pos.x) > c.V.L || Math.abs(p.pos.z - c.pos.z) > c.V.L) continue; // up on a roof, or the car is in the air
		{
			const e = HB.edgeDist(HS.carPoly(c), p.pos.x, p.pos.z); if (e.d < .3 && p.pos.y > c.pos.y + .3 && p.pos.y >= c.pos.y + HS.carTop(c, p.pos.x - e.nx * Math.max(0, e.d + .02), p.pos.z - e.nz * Math.max(0, e.d + .02)) - .35) continue; // on the bonnet or the roof
			if (e.d < .3) {
				p.pos.x += e.nx * (.3 - e.d); p.pos.z += e.nz * (.3 - e.d);
				const sp = c.vel.length();
				if (sp > 4 && game.time - (p.lastHit || 0) > .6) { p.lastHit = game.time; MO.bodyHit(p, null, new V3(c.vel.x, 0, c.vel.y), Math.min(14, sp)); if (sp > (c.V.light ? 4.5 : 6)) knockPlayer(2.4); hurtPlayer(sp * (c.V.light ? 1 : 2.4)); if (c.V.light && c.riders) riders.unseat(c, { x: c.vel.x * .7, y: c.vel.y * .7 }, sp); p.vel.set(c.vel.x * .6, 3, c.vel.y * .6); p.onGround = false; sfxThud(.8); }
			}
		}
	}
	const moving = Math.hypot(p.vel.x, p.vel.z);
	p.k = lerp(p.k, Math.min(1, moving / 2.4), 1 - Math.exp(-10 * dt));
	p.run = lerp(p.run, moving > 4 ? 1 : 0, 1 - Math.exp(-6 * dt));
	p.walkT += dt * moving * 2.9;
	if (game.fight && game.faceYaw != null) p.yaw += wrapA(game.faceYaw - p.yaw) * Math.min(1, dt * 14);
	else if (cover.rolling) p.yaw = cover.rollYaw;
	else if (cover.yaw != null && !(S.view !== 'first' && p.raise > .5)) p.yaw += wrapA(cover.yaw - p.yaw) * Math.min(1, dt * 12);
	else if (aiming || S.view === 'first' || p.raise > .5) p.yaw = p.camYaw;
	else if (astra.facing) p.yaw += wrapA(p.camYaw - p.yaw) * Math.min(1, dt * 16);
	else if (wish.lengthSq() > .001 || moving > .8) { const e = wrapA((wish.lengthSq() > .001 ? Math.atan2(wish.x, wish.z) : Math.atan2(p.vel.x, p.vel.z)) - p.yaw), max = lerp(11, 7.5, clamp(moving / 6, 0, 1)) * dt; p.yaw += clamp(e * Math.min(1, dt * 11), -max, max); }
	cover.body(p, dt); p.aim = lerp(p.aim, aiming && !isMelee(weapon()) && !cover.rolling && (!cover.on || cover.out) ? 1 : 0, 1 - Math.exp(-14 * dt));
	p.raise = lerp(p.raise || 0, p.hands.cyc < 1.1 && !p.hands.R && p.hands.type ? 1 : 0, 1 - Math.exp(-(p.hands.cyc < 1.1 ? 30 : 9) * dt)); // whoever shoots from the hip still brings the gun up
	p.punch = Math.max(0, p.punch - dt * 2.5);
	// tutorial counters
	if (moving > .5) tut.walk += moving * dt;
	if (moving > 4.5) tut.run += dt;
	// weapons
	if (p.swim) p.reload = 0; else updateWeapon(dt, aiming); // both hands are busy
	if (S.view !== 'first' && GP.spec(weapon().type)) { const w = weapon(), h = p.hands; GP.move(p.guns[w.type], w.type, h.o, { kick: h.kick, spin: h.spin, empty: S.ammo[p.weapon].mag <= 0, plain: !p.model.userData.rig }); }
	for (const t in p.guns) p.guns[t].visible = weapon().type === t && S.view !== 'first' && !handEmpty() && !p.swim && !gestures?.busy;
	{ const w = weapon(), fp = S.view === 'first', melee = isMelee(w); p.pose({ aim: Math.max(p.aim, p.raise), pitch: p.camPitch, twoHand: !MD.oneHanded(w.base), gun: melee || fp || p.swim || gestures?.busy || w.base === 'throw' ? null : w.base, melee: w.base === 'melee' && !p.swim, blade: w.blade, fp, reload: p.reload, rl: melee || w.base === 'throw' || !GP.spec(w.type) ? undefined : p.hands.o, fore: GP.foreEnd(w.type), limp: game.legHurtT > 0, look: fp || cover.rolling ? undefined : p.camYaw, low: cover.hidden ? 1 : 0, ...street.pose(), ...astra.pose() }); cover.tumble(p.model); }
	p.model.userData.head.visible = S.view !== 'first';
	{ // in first person with a gun out the view model has its own arms: the body's arms would only show up in the picture as a second pair
		const u = p.model.userData, w = weapon(), off = S.view === 'first' && !veh() && w.base !== 'fist' && !photo.active && !p.dead;
		u.armsOff = off; if (u.shL && u.shR && off !== !!u.armsHid) { if (off) { u.armsHid = [u.shL.visible, u.shR.visible]; u.shL.visible = u.shR.visible = false; } else { [u.shL.visible, u.shR.visible] = u.armsHid; u.armsHid = null; } }
	}
	AS.wantAvatarIdx(p.model, S.avatar ?? 0);
	AR.showVest(p.model, S.armor > 0 && !astra.want() ? S.vest : 0);
	p.model.visible = !(cover.rolling && S.view === 'first'); // from inside, the turning body would only cover the picture
}

// people are solid: shoulders that touch push both bodies apart, and every new contact is handed to motion.js as a bump
// b: { side: which part of that person was touched (L, R, front, back), point, dir: the way he is pushed, force: closing speed in m/s, other, me: true for the one who ran into it }
const FALL_FORCE = 4.6; // a sprint into somebody's shoulder; a walk is 2.6 at most
function bumped(who, b) {
	b.npc = npcs.includes(who); if (MO.bump(who, b)) return;
	const falls = !b.me && who.fall !== undefined && b.force > FALL_FORCE; MO.bodyHit(who, b.point, b.dir, falls ? Math.min(6, b.force * .8) : clamp(b.force * (b.me ? .35 : .8), .6, 3));
	if (falls && b.npc) who.fall = Math.max(who.fall, 2.4);
}
function bumpPeople(dt) {
	const p = player, A = { x: 0, z: 0, yaw: p.yaw, w: HB.shoulders(p.model) };
	const meet = (n, yaw, free) => {
		const dx = n.pos.x - p.pos.x, dz = n.pos.z - p.pos.z; if (dx * dx + dz * dz > 9) { n.seen = null; return; }
		const v = n.seen ||= { x: n.pos.x, z: n.pos.z, vx: 0, vz: 0, touch: -9, bump: -9 }, k = 1 - Math.exp(-12 * dt); // how fast this person is moving, whoever moves him
		v.vx += (clamp((n.pos.x - v.x) / dt, -9, 9) - v.vx) * k; v.vz += (clamp((n.pos.z - v.z) / dt, -9, 9) - v.vz) * k; v.x = n.pos.x; v.z = n.pos.z;
		if (Math.abs(n.pos.y - p.pos.y) > 1.4) return;
		A.x = p.pos.x; A.z = p.pos.z; const c = HB.touching(A, { x: n.pos.x, z: n.pos.z, yaw, w: HB.shoulders(n.model) }); if (!c) return;
		const force = (p.vel.x - v.vx) * c.nx + (p.vel.z - v.vz) * c.nz, mine = p.vel.x * c.nx + p.vel.z * c.nz, first = game.time - v.touch > .3 && game.time - v.bump > .7; v.touch = game.time;
		const give = !free ? 0 : force > FALL_FORCE || cover.on ? 1 : .6; // the lighter the touch, the more both give way
		p.pos.x -= c.nx * c.d * (1 - give); p.pos.z -= c.nz * c.d * (1 - give);
		if (give) { n.pos.x += c.nx * c.d * give; n.pos.z += c.nz * c.d * give; n.collide?.(); v.x = n.pos.x; v.z = n.pos.z; }
		if (!first || force < .8) return;
		v.bump = game.time; if (mine > 0) { const l = mine * (force > FALL_FORCE ? .3 : .45); p.vel.x -= c.nx * l; p.vel.z -= c.nz * l; }
		const point = new V3(c.x, p.pos.y + 1.36, c.z), dir = new V3(c.nx, 0, c.nz), ran = mine >= force / 2;
		bumped(n, { side: HB.sideOf(c.sb, c.fb), point, dir, force, other: p, me: !ran }); bumped(p, { side: HB.sideOf(c.sa, c.fa), point, dir: dir.clone().negate(), force, other: n, me: ran });
		sfxThud(clamp(force / 9, .12, .7)); if (n.mind && force > 2 && rand() < .75) ai.say(n, force > FALL_FORCE ? 'hurt' : 'swear');
	};
	for (const n of npcs) if (!n.dead && !n.down && !(n.fall > 0) && !n.bike && !n.fly && !n.captive && n.model.visible) meet(n, n.yaw, true);
	if (online.on) for (const r of online.remotes()) if (!r.car && !r.air && !r.s?.rd && !r.s?.d && !r.hid && !(r.fall > 0)) meet(r, r.yaw, false); // the other player's own game moves him
}
// off the feet: no control until the body has rolled up again (seconds)
function knockPlayer(t) { if (!player.swim && !player.dead && !veh() && !guard.on && !game.inside && !isGod() && !astra?.active()) player.fall = Math.max(player.fall, t); }
// a drop of h metres: fine up to 3.5 m (a storey), then 9 health for every metre more; full health is gone at about 14.5 m
function landHard(p, h, vy) {
	if (h < 3.5 || p.dead || guard.on || ghost() || seaWalk() || S.admin && (S.devJump || S.devJet) || astra.active() || disasters.spinning() || isGod()) return; // the tornado does its own damage
	const wade = Math.max(SW.wading(p.pos), disasters.wade(p.pos)), d = (4 + (h - 3.5) * 9) * (1 - .5 * Math.min(1, wade));
	sfxThud(clamp(h / 9, .4, 1)); game.shake = Math.max(game.shake || 0, clamp(h / 12, .25, 1));
	if (d > 25) MO.bodyHit(p, null, new V3(p.vel.x, vy * .3, p.vel.z), Math.min(14, -vy * .5));
	hurtPlayer(d, false, null, false, true); if (p.dead) return;
	if (d > 25) { p.vel.set(0, 0, 0); knockPlayer(2.6); game.legHurtT = Math.max(game.legHurtT || 0, 10); toast('높은 곳에서 떨어져 다리를 다쳤습니다 · 절뚝거립니다'); }
}
function hurtPlayer(d, shot = false, from = null, boom = false, fell = false) { // boom: an explosion, fell: from a height or out of a moving car (then the words for it), where a vest is no help
	if ((shot || from) && schools?.peace() && !schools.firing) return; // no shots, blows or blasts at a school
	if ((shot || from) && concert?.peace()) return;
	if ((shot || from) && dive.hidden) return; // the water stops it
	if (trips?.cannon.on) return; // the film of the orbital cannon has the camera: nothing happens to the one who fired it
	if (player.dead || guard.on || S.admin && player.car?.V.dev) return;
	if (astra.active()) { d = astra.absorb(d, from, boom); if (!(d > 0)) return; shot = false; } // shields, plates; a shot no longer reaches a limb
	if (isGod()) return;
	{ const V = veh()?.V; if (V?.cabin && !pool.open) { d *= V.cabin; shot = false; } } // behind armour and thick glass
	if (game.ride && craft.damage(d)) { game.hurt = Math.min(1, game.hurt + d / 200); return; }
	if (from) fxi?.feedback.from(from);
	if (shot && from && !veh() && !game.netHit && cover.saves(from)) return; // the wall or the roll took it. A hit by another player was decided on that player's screen
	if (shot && !veh()) { const a = rand() * 6.28, dir = from ? player.pos.clone().sub(from) : new V3(Math.sin(a), 0, Math.cos(a)), l = dir.length() || 1, y = player.pos.y + .7 + rand() * .75; MO.bodyHit(player, new V3(player.pos.x + dir.z / l * (rand() - .5) * .4, y, player.pos.z - dir.x / l * (rand() - .5) * .4), dir, 2.2); }
	if (shot && !AR.blocksLimb(S, rand())) { const r = rand(); if (r < .2) { game.armHurtT = 5; toast('팔에 맞았습니다 · 잠시 총을 못 씁니다'); } else if (r < .4) { game.legHurtT = 14; toast('다리에 맞았습니다 · 절뚝거립니다'); } }
	d *= buffM('tough');
	const hit = fell ? { d } : AR.soak(S, d); d = hit.d;
	if (hit.broke) { toast('방탄복이 부서졌습니다 · 편의점에서 수리하세요'); sfxThud(.8); }
	S.health = Math.max(0, S.health - d);
	game.hurt = Math.min(1, game.hurt + d / 40);
	if (S.health <= 0) die(fell ? fell === true ? '높은 곳에서 떨어졌습니다' : fell : '의식을 잃었습니다', wakeText());
}

// ---------------------------------------------------------------- entering / leaving cars
function nearestCar(max = 3.6) {
	let best = null, bd = max;
	for (const c of cars) { if (c.pos.y < -1) continue; /* on the sea bed */ const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z) - c.V.W / 2; if (d < bd) { bd = d; best = c; } }
	return best;
}
const outings = createOutings({ S, game, player: () => player, pressed, toast, fmt, save, snap: () => { camState.snap = true; }, tone: sfxTone });
// riding along in another player's car; veh(): what the player sits in, whoever drives
const pool = createCarpool({
	online: () => online, player: () => player, game, S, MO, AS, boarding: { get busy() { return boarding.busy; }, enter: (...a) => boarding.enter(...a), leave: (...a) => boarding.leave(...a), cancel: () => boarding.cancel(), ride: (...a) => boarding.ride(...a) }, pressed, toast, knock: t => knockPlayer(t), hurt: d => hurtPlayer(d), tone: f => sfxTone(f, .1, 'triangle', .06),
	snap: () => { camState.snap = true; camState.carYawOff = 0; player.vm.group.visible = false; },
	put: (c, side, z) => {
		const s = c.V.bike ? 1.1 : c.V.W / 2 + .7, n = Math.sin(c.a), k = Math.cos(c.a); z = Math.max(-c.V.L * .4, z);
		player.pos.set(c.pos.x + side * s * k + z * n, Math.max(seaFloor(c.pos.x, c.pos.z, c.pos.y), SW.WATER_Y - 1.4), c.pos.z - side * s * n + z * k); if (!ghost()) player.collide(); player.vel.set(0, 0, 0);
	},
});
const veh = () => player.car || pool.cab;
const boarding = createBoarding({ player: () => player, S, MO, AS, V3, groundY, board: c => boardCar(c), evict: (c, at) => evict(c, at), clear: boardClear });
// room for somebody's feet at x, z; but: the car he walks round
function boardClear(x, z, y, but) {
	const q = { pos: new V3(x, y, z) }; Human.prototype.collide.call(q, .28); if (Math.hypot(q.pos.x - x, q.pos.z - z) > .05) return false;
	return !cars.some(c => c !== but && !c.fly && Math.abs(c.pos.x - x) < 6 && Math.abs(c.pos.z - z) < 6 && Math.abs(c.pos.y - y) < 2 && HB.edgeDist(HS.carPoly(c), x, z).d < .28);
}
// F at a car: walk to the door and get in; straight behind the wheel when the body can't be shown doing it
function enterCar(c, now = false) {
	if (boarding.walking) { boarding.cancel(); if (!now) return; } // F again: changed his mind
	if (player.car || boarding.busy) return; const cab = c.taxi && seatsOf(c.type, c)[2]; // into a cab one gets behind the driver
	if (now || !boarding.enter(c, cab ? { seat: cab.at, nearest: true, done: () => boardCar(c) } : null)) boardCar(c);
}
// down the beach and into the sea: water stops the car, it goes under and whoever drives floats out
// developer powers: the sea carries them and the car they drove, walls let them through
const seaWalk = () => !!(S.admin && S.devWater), ghost = () => !!(S.admin && S.devGhost && !game.inside);
const carFloor = (x, z, prevY) => { // bonnets, roofs and truck beds
	let y = -1e3; if (prevY > .5 && !game.inside && !ghost()) for (const c of cars) { if (c.fly || c.V.bike || Math.abs(x - c.pos.x) > 4 || Math.abs(z - c.pos.z) > 4) continue; const t = HS.carTop(c, x, z); if (t > 0 && prevY >= c.pos.y + t - .35 && c.pos.y + t > y) y = c.pos.y + t; }
	return y;
};
const seaFloor = (x, z, prevY) => { const y = SW.footY(x, z, prevY); return seaWalk() && SW.offshore(x, z, prevY) > 0 ? Math.max(y, SW.WATER_Y) : y; };
function glideCar(c, dt) {
	const v = Math.abs(c.vf), y = Math.max(SW.bedY(c.pos.x, c.pos.z, c.pos.y), SW.WATER_Y); c.inSea = false;
	c.pos.y = lerp(c.pos.y, y, 1 - Math.exp(-12 * dt));
	if (y > SW.WATER_Y || v < 3 || rand() > dt * 12) return;
	const l = c.V.L * .4; waterFx.stroke(c.pos.x - Math.sin(c.a) * l, c.pos.z - Math.cos(c.a) * l, Math.min(1, v / 14));
}
function sinkCar(c, dt) {
	const bed = SW.bedY(c.pos.x, c.pos.z), deep = SW.WATER_Y - c.pos.y, v = Math.abs(c.vf);
	c.pos.y = Math.max(bed, lerp(c.pos.y, bed, 1 - Math.exp(-(deep > .4 ? 1.1 : 9) * dt)));
	const n = Math.sin(c.a), m = Math.cos(c.a), l = c.V.L * .4; c.pitch = lerp(c.pitch, clamp(Math.atan2(SW.bedY(c.pos.x - n * l, c.pos.z - m * l) - SW.bedY(c.pos.x + n * l, c.pos.z + m * l), 2 * l), -.4, .4), 1 - Math.exp(-6 * dt));
	if (deep < .15) return;
	c.vel.multiplyScalar(Math.exp(-(deep > .7 ? 3.2 : 1.1) * dt)); c.vf = c.vel.x * n + c.vel.y * m;
	if (v > 4 && rand() < dt * 14) waterFx.splash(c.pos.x + n * l, c.pos.z + m * l, Math.min(1, v / 22));
	if (!c.inSea && v > 5) { c.inSea = true; sfxSplash(.9); }
	if (deep > 1 && c === player.car && !seaWalk()) { exitCar(true); player.pos.y = SW.WATER_Y - 1.4; toast('차가 물에 빠졌어요 · 헤엄쳐서 나오세요'); }
}
// carjack: the driver is dragged out onto the street, gets up and runs
function evict(c, at) {
	if (c.riders?.length) { riders.unseat(c, { x: Math.cos(c.a) * -2.5, y: Math.sin(c.a) * 2.5 }, 4); addWanted(1, 'theft'); toast(`${c.V.name}를 빼앗았습니다`); }
	c.fallen = false;
	if (c.ai && c.driver === 'npc') {
		const n = !c.parked && npcs.find(n => !n.mob && !n.cop && !n.held && !n.bed && (n.dead || n.pos.distanceTo(player.pos) > 120));
		if (n) {
			placeNPC(n); n.armed = false; n.pos.set(c.pos.x + 2, CURB, c.pos.z); n.flee = 8; n.model.visible = true;
			if (at) { const o = at.clone().sub(c.pos).setY(0).normalize(); n.pos.set(at.x + o.x * .5 - Math.sin(c.a) * .8, at.y, at.z + o.z * .5 - Math.cos(c.a) * .8); n.fall = 2.4; n.yaw = c.a; n.near = n.avOk = true; MO.reset(n); MO.bodyHit(n, null, o, 3); }
		}
		c.clearOcc(); // everyone bails out
		if (!c.owned) { c.stolen = true; addWanted(c.police ? 2 : 1, 'theft'); }
		toast(c.police ? '경찰차를 탈취했습니다!' : '차량을 탈취했습니다');
		c.ai = null; c.driver = null; c.siren = false;
	}
}
function boardCar(c) {
	evict(c);
	if (c.forSale && !c.owned) { c.forSale = false; c.stolen = true; addWanted(1, 'theft'); toast('전시 차량을 훔쳤습니다'); }
	c.parked = c.crewless = false; c.crew = null; c.warm = !!c.idling || c.driver === 'npc'; // the engine is running already
	c.ai = null; c.driver = 'player'; c.siren = false; game.lastCar = c; c.gear = 'D';
	player.car = c; c.loose = false; player.model.visible = false; boarding.cancel();
	player.vm.group.visible = false;
	if (!snd.has('car')) sfxTone(220, .1, 'triangle', .06);
}
function exitCar(force = false) {
	const c = player.car; if (!c) return;
	c.sprint = false; if (force && c.V.light) pool.spill('fall');
	const sp = bailSpeed(c), bail = !force && sp > 0; // out of the moving car: it hurts
	if (!force && bail && c.V.sky && skyCar.state(c) !== 'road') { toast('땅에 내려온 뒤 내리세요'); return; }
	if (!force && (c.V.sky || c.V.dev || !bail) && c.air && c.pos.y > devCar.floorAt(c.pos.x, c.pos.z, c.pos.y) + 1) { toast('땅이나 지붕에 내려앉은 뒤 내리세요'); return; }
	const f = c.fwd, r = new THREE.Vector2(-f.y, f.x);
	let side = c.V.bike ? -1.2 : -(c.V.W / 2 + .7) * (c.obj.userData.doorSide || 1); // out of the driver's own door
	if (c.taxi) { side = c.V.W / 2 + .7; DOORS.swing(c.obj.userData, 'BR'); } // a passenger, out on the pavement's side
	if (c.V.sky) { const at = k => devCar.floorAt(c.pos.x + r.x * k, c.pos.z + r.y * k, c.pos.y + .5); if (at(side) < c.pos.y - 1.5 && at(-side) > c.pos.y - 1.5) side = -side; } // parked at the edge of a roof: not over the edge
	player.pos.set(c.pos.x + r.x * side, Math.max(seaFloor(c.pos.x, c.pos.z, c.pos.y), SW.WATER_Y - 1.4), c.pos.z + r.y * side);
	if (!ghost()) player.collide();
	player.vel.set(0, 0, 0);
	c.driver = null; c.throttle = 0; c.hand = true; c.steer = 0; c.ap = null;
	player.car = null; player.model.visible = true; player.yaw = c.a; player.camYaw = c.a; camState.carYawOff = 0; camState.snap = force;
	ctl.leave(c, bail || force);
	if (bail) bailOut(c, sp, r.multiplyScalar(Math.sign(side))); else if (!force) boarding.leave(c);
}
// m/s at which getting out is a jump; 0 = slow enough to step out
function bailSpeed(c) { const v = Math.max(Math.abs(c.vf), c.vel.length()); return v > 6 && !c.taxi ? v : 0; }
const bailHurt = v => 6 + (v - 6) * 2.3; // 40 km/h: 18, 60: 31, 100: 56, 150: 88; full health is gone at about 170
// r: away from the car. The player rolls along the road, the car goes on without a driver
function bailOut(c, sp, r) {
	const p = player, d = bailHurt(sp), k = Math.min(1, 20 / sp) * .85, vx = c.vel.x * k + r.x * 2.6, vz = c.vel.y * k + r.y * 2.6;
	c.brakeIn = 0; c.nosOn = false; c.sprint = false; if (c.V.light) c.fallen = true; else if (!c.V.bike) { c.loose = true; c.hand = false; }
	if (!c.V.bike) DOORS.swing(c.obj.userData, DOORS.doorOf(c.obj.userData, c.obj.userData.seat || [.35, .6, 0]));
	p.pos.y = Math.max(p.pos.y, c.pos.y); p.top = p.pos.y; p.lastHit = game.time; p.vel.set(vx, 1.5, vz); p.onGround = false; p.yaw = Math.atan2(vx, vz); // his own car does not hit him on the way out
	if (guard.on || isGod() || astra.active() || p.swim) return;
	MO.bodyHit(p, null, new V3(vx, 0, vz), Math.min(14, 3 + sp * .4)); knockPlayer(2.6); if (p.fall > 0) p.toss = { x: vx, z: vz };
	sfxThud(clamp(sp / 25, .5, 1)); game.shake = Math.max(game.shake || 0, clamp(sp / 35, .25, .9));
	hurtPlayer(d, false, null, false, '달리는 차에서 뛰어내렸습니다'); if (p.dead) return;
	if (d > 25) game.legHurtT = Math.max(game.legHurtT || 0, 10);
	toast(`달리는 ${c.V.bike || c.V.light ? '탈것' : '차'}에서 뛰어내려 다쳤습니다${d > 25 ? ' · 절뚝거립니다' : ''}`);
}

function startAutopilot(flatOut = false) {
	const c = player.car; if (!c) return; if (theft.cold(c)) { toast('시동부터 걸어야 해요'); return; }
	if (c.V.sky && skyCar.state(c) !== 'road') { toast('땅에 내려온 뒤에 켜세요'); return; }
	if (SP.inSpace(c.pos.x)) { toast('여기는 길이 없어서 자율주행을 쓸 수 없어요'); return; }
	if (c.V.light) { toast('자동차와 오토바이만 자율주행이 됩니다'); return; }
	c.nosOn = false;
	const max = !flatOut && (S.apPace || 'max') === 'max';
	if (flatOut || max) {
		c.ap = { mode: 'wild', law: max }; c.gear = 'D';
		toast(max ? S.waypoint ? '🚀 자율주행 시작 · 최고속력으로 목적지까지 (조작하면 해제)' : '🚀 자율주행 시작 · 최고속력으로 도로를 달립니다 (조작하면 해제)' : S.waypoint ? '🔥 미친운전 시작 · 꽉 잡으세요! (조작하면 해제)' : '🔥 미친운전 시작 · 목적지 없이 도시를 질주합니다 (조작하면 해제)');
		return;
	}
	const n0 = nearestNode(c.pos.x, c.pos.z), f = c.fwd;
	const nb = neighbors(...n0).reduce((b, o) => { const v = nodeXZ(...o).sub(nodeXZ(...n0)).normalize(), vb = nodeXZ(...b).sub(nodeXZ(...n0)).normalize(); return v.dot(f) > vb.dot(f) ? o : b; });
	c.ap = { mode: 'auto', from: n0, to: nb, speed: S.apPace }; c.gear = 'D';
	toast(S.waypoint ? '자율주행 시작 · 목적지로 이동합니다 (조작하면 해제)' : '자율주행 시작 · 도로를 따라 주행합니다 (지도에서 목적지를 찍으면 그리로 가요)');
}
function wheelieDone({ hit, m, t }) {
	if (hit > .8) { sfxThud(Math.min(.35, hit * .09)); game.shake = Math.max(game.shake || 0, Math.min(.25, hit * .06)); }
	if (t < 1.2) return;
	const bonus = Math.min(2000, Math.round(m * 5)), best = m > (S.wheelieBest || 0) + .5; if (best) S.wheelieBest = Math.round(m); S.cash += bonus;
	toast(`윌리 ${Math.round(m)}m · ${t.toFixed(1)}초${best ? ' · 🏆 신기록' : ''} · 보너스 ${fmt(bonus)}`);
}
function updatePlayerCar(dt) {
	const c = player.car, pd = gamepad.drive; c.pull = false; // pd: the analogue stick and triggers of a gamepad
	if (theft.cold(c)) { c.ap = null; c.nosOn = false; c.throttle = c.steer = 0; c.brakeIn = 0; c.hand = true; player.pos.copy(c.pos); return; } // the engine has not been started yet (theft.js)
	if (taxiRide(dt)) return;
	deck.keys(); feat.before(c, dt); const still = ctl.drive(c, dt); // windows, signals, ignition (carctl.js); true: the engine is off
	if (pressed.has('y') || pressed.has('radio')) radioNext();
	if (pressed.has('b')) { headlights.next(c); if (c.V.bike) toast(LAMPS[c.lamp].name); sfxTone(c.lamp ? 1500 : 1100, .03, 'square', .05); }
	if (pressed.has('h')) { if (c.V.dev) devCar.wave(c); else if (c.V.light) ringBell(); else if (!snd.horn()) { sfxTone(330, .35, 'square', .12); sfxTone(415, .35, 'square', .1); } scare(c.pos, 15, 'horn'); }
	if (c.ap) {
		const manual = ['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].some(k => keys.has(k)) || (isTouch && wheel.id !== null && Math.abs(wheelSteer()) > .12) || pd && (Math.abs(pd.st) > .2 || pd.gas > .1 || pd.brk > .1);
		if (manual) { c.ap = null; c.nosOn = false; toast('자율주행 해제'); }
		else if (c.ap.mode === 'wild') {
			c.wet = DV.wetFor(c.V, wetGrip()); c.hand = false; c.brakeIn = 0;
			wild.drive(c, dt); burnFuel(c, dt);
			if (c.nosOn) camState.shake = Math.max(camState.shake || 0, .25);
			if (Math.abs(c.vf) > 14 && Math.abs(c.vf * c.steerA) > 2.6 && rand() < dt * 30) smoke(c.pos.clone().add(new V3(-Math.sin(c.a) * c.V.L * .4, .3, -Math.cos(c.a) * c.V.L * .4)), 0xdddddd, 1.4, 1.2); // tyres
			player.pos.copy(c.pos);
			runOverPeople(c, dt);
			if (c.fuel <= 0) { c.ap = null; c.nosOn = false; return; }
			if (c.ap.done) { const law = c.ap.law; c.ap = null; c.throttle = 0; c.hand = true; setWaypoint(null); toast(`목적지 도착 · ${law ? '자율주행' : '미친운전'} 종료`); }
			return;
		}
		else {
			c.ai = c.ap; aiDrive(c, dt); c.ai = null; c.hand = false; burnFuel(c, dt);
			if (c.fuel <= 0) c.ap = null;
			else if (S.waypoint && Math.hypot(S.waypoint.x - c.pos.x, S.waypoint.z - c.pos.z) < 30) { c.ap = null; c.throttle = 0; c.hand = true; setWaypoint(null); toast('목적지 도착 · 자율주행 종료'); }
			player.pos.copy(c.pos);
			return;
		}
	}
	let gas = keys.has('w') || keys.has('arrowup') ? 1 : 0, brk = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
	c.gear ||= 'D';
	if (pd) { // with a gamepad the gears change by themselves: the brake held at a standstill backs up, the accelerator goes forward again
		const g = pd.gas, b = pd.brk, slow = Math.abs(c.vf) < 1;
		if (!c.V.light) {
			if (c.gear !== 'D' && g > .1 && (slow || c.gear !== 'R')) c.gear = 'D';
			c.padBack = c.gear === 'D' && b > .1 && g < .1 && slow ? (c.padBack || 0) + dt : 0; if (c.padBack > .22) { c.gear = 'R'; c.padBack = 0; }
		}
		if (c.gear === 'R' && !c.V.light) { gas = Math.max(gas, b); brk = Math.max(brk, g); } else { gas = Math.max(gas, g); brk = Math.max(brk, b); }
	}
	// gear change only with the brake held and (almost) stopped, like a real automatic
	const want = pressed.has('g_p') ? 'P' : pressed.has('g_r') ? 'R' : pressed.has('g_n') ? 'N' : pressed.has('g_d') ? 'D' : null;
	const order = ['P', 'R', 'N', 'D'], gi = order.indexOf(c.gear);
	const step_ = pressed.has('q') ? -1 : pressed.has('e') ? 1 : 0;
	const tgt = c.V.light ? null : want || (step_ ? order[clamp(gi + step_, 0, 3)] : null);
	if (tgt && tgt !== c.gear) {
		if (Math.abs(c.vf) > 1.5 && tgt === 'P') toast('완전히 멈춘 뒤 바꾸세요');
		else { c.gear = tgt; sfxTone(200, .05, 'square', .04); }
	}
	if (gas && (c.gear === 'P' || c.gear === 'N') && !c.gearHint) { c.gearHint = 3; toast(`지금 기어 ${c.gear} · ${isTouch ? '기어 버튼' : 'E 키'}을 눌러 주행`); }
	c.gearHint = Math.max(0, (c.gearHint || 0) - dt);
	if (still) { if (gas && c.gear !== 'P' && c.gear !== 'N') ctl.gas(c); gas = 0; }
	[gas, brk] = feat.pedals(c, gas, brk, dt); // cruise control and its like (carfeat.js)
	c.throttle = gas; c.brakeIn = brk;
	if (c.V.light) { // no gears: the brake, and once you stand, pushing it backwards with your feet
		c.gear = brk && c.vf < .4 ? 'R' : 'D'; if (c.gear === 'R') { c.brakeIn = 0; c.throttle = c.vf > -1.5 ? .5 : 0; }
		c.sprint = c.V.light === 'bicycle' && gas > 0 && (keys.has('shift') || keys.has('n'));
	}
	burnFuel(c, dt);
	if (Math.abs(c.vf) > 15) skillUp('driving', dt * Math.abs(c.vf) * .0006);
	c.skillGrip = 1 + skill('driving') * .12;
	document.querySelectorAll('#gears button').forEach(b => b.classList.toggle('on', b.dataset.key === 'g_' + c.gear.toLowerCase()));
	// drift smoke + score
	if (c.drift && Math.abs(c.vf) > 6) {
		if (rand() < dt * 30) { const back = c.pos.clone().add(new V3(-Math.sin(c.a) * c.V.L * .4, .3, -Math.cos(c.a) * c.V.L * .4)); smoke(back, CL.smokeOf(c), 1.4, 1.6); }
		game.driftPts = (game.driftPts || 0) + Math.abs(c.slip || 0) * Math.min(60, Math.abs(c.vf)) * dt * 10;
	} else if (c.slideNow > .55 && c.real && !c.V.bike) { if (rand() < dt * 14) smoke(c.pos.clone().add(new V3(-Math.sin(c.a) * c.V.L * .35, .25, -Math.cos(c.a) * c.V.L * .35)), CL.smokeOf(c), .9, 1); }
	else if (c.real && c.rough > .01 && Math.abs(c.vf) > 9 && rand() < dt * 10) smoke(c.pos.clone().add(new V3(-Math.sin(c.a) * c.V.L * .45, .25, -Math.cos(c.a) * c.V.L * .45)), 0xa08a66, 1.3, 1.3); // dust
	if (!c.drift && game.driftPts > 0) {
		if (game.driftPts > 60) { const bonus = Math.round(game.driftPts); did('drift', bonus); combo.drift(bonus); }
		game.driftPts = 0;
	}
	if (isTouch) wheelUpdate(dt);
	const st = clamp((keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + (isTouch ? wheelSteer() : 0) + (pd ? pd.st : 0) + (Math.abs(c.vf) > 3 ? street.steer() : 0), -1, 1) * WH.steering(c);
	c.steer = lerp(c.steer, st, 1 - Math.exp(-(isTouch && S.steerMode !== 'arrows' ? 24 : 16) * dt));
	tow.steer(c, st); // backing up with a trailer
	c.hand = keys.has(c.V.dev || c.V.sky ? 'x' : ' ') || c.gear === 'P'; // cars that fly do so with the space bar
	if (c.V.bike) {
		// on a phone both thumbs are busy, so there the button switches it on and off; the brake ends it too
		if (!isTouch || pd || brk || c.vf < 1 && !gas) c.wheelieOn = false; else if (pressed.has('c')) c.wheelieOn = !c.wheelieOn;
		c.pull = isTouch && !pd ? c.wheelieOn : keys.has('c');
		if (!S.wheelieHint && c.vf > 4) { S.wheelieHint = 1; toast(isTouch ? '윌리 버튼을 누르면 앞바퀴를 들어요 (다시 누르면 내려요)' : 'C 키를 꾹 누르면 앞바퀴를 들어요 (윌리)'); }
	}
	c.wet = DV.wetFor(c.V, wetGrip());
	// nitro: tank refills over ~12 s, burns in ~3 s
	if (nosOf(c.V)) {
		const was = c.nosOn; c.nos = Math.min(1, (c.nos ?? 1) + dt / 12);
		c.nosOn = (keys.has('shift') || keys.has('n')) && c.throttle > 0 && c.gear === 'D' && !(c.fuel <= 0) && c.nos > (was ? 0 : .12);
		if (c.nosOn) { c.nos = Math.max(0, c.nos - dt / (2.5 + nosOf(c.V) * .7)); if (!was) speedFx.ignite(); }
		if (!S.nosHint && c.vf > 12) { S.nosHint = 1; toast(isTouch ? '엑셀을 밟은 채 니트로 버튼을 누르면 확 튀어 나가요' : gamepad.drive ? '엑셀을 밟은 채 니트로를 켜면 확 튀어 나가요' : '엑셀을 밟은 채 SHIFT를 누르면 니트로가 터져요'); }
	} else c.nosOn = false;
	if (c.flat > 0) { c.flat -= dt; if (Math.abs(c.vf) > 4 && rand() < dt * 22) spark(c.pos.clone().add(new V3((rand() - .5) * c.V.W, .08, (rand() - .5) * c.V.wb)), new V3(-c.vel.x * .15 + (rand() - .5) * 3, 1 + rand() * 2, -c.vel.y * .15 + (rand() - .5) * 3), 0xffc070); if (c.flat <= 0) toast('타이어가 다시 부풀었어요'); }
	$('nosBtn') && ($('nosBtn').hidden = !nosOf(c.V) && c.V.light !== 'bicycle');
	if (c.blow) { const k = c.blow; c.blow = 0; blowOff(k); }
	player.pos.copy(c.pos);
	// drive-by: any gun can be fired out of the window towards the crosshair
	if (mouse.left && !isMelee(weapon())) ctl.shooting(c);
	updateWeapon(dt, false, true);
	runOverPeople(c, dt);
	if (game.time % .1 < dt) tut.drive = (tut.drive || 0) + 1;
}
function blowOff(k) { // the turbo lets its air go when the driver lifts off: a hiss, and a flutter from a big one
	sfxNoise(.1 + .12 * k, 'highpass', 2600, .7, .28); if (k > .6) for (let i = 1; i < 6; i++) setTimeout(() => sfxNoise(.13 * k * (1 - i * .13), 'bandpass', 1900 - i * 130, 2.5, .05), 60 + i * 52);
}
function ringBell(pos = null) { if (snd.bell(pos)) return; if (pos && pos.distanceTo(camera.position) > 40) return; for (const f of [2350, 3140]) sfxTone(f, .5, 'sine', .04); }
function runOverPeople(c, dt) {
	const sp = c.vel.length(), light = !!c.V.light; let poly = null;
	if (sp > 3) for (const n of npcs) {
		if (n.dead || n.bike || n.hitT && game.time - n.hitT < .9) continue; // on a bike: riders.js
		if (Math.abs(n.pos.x - c.pos.x) > 6 || Math.abs(n.pos.z - c.pos.z) > 6 || Math.abs(n.pos.y - c.pos.y) > 1.8) continue;
		{
			if (HB.edgeDist(poly ||= HS.carPoly(c), n.pos.x, n.pos.z).d < .3) {
				if (light) { n.hitT = game.time; c.vel.multiplyScalar(.45); }
				n.hp -= sp * (light ? 1.6 : 6); sfxThud(.7);
				n.fallDir = 1;
				MO.bodyHit(n, null, new V3(c.vel.x, 0, c.vel.y), Math.min(16, sp));
				if (n.hp <= 0) killNPC(n); else n.fall = 2.6;
				crime(light ? .5 : 1.2); if (!light || sp > 7) bloodPuff(n.pos.clone().setY(1), 6);
			}
		}
	}
	if (online.on && sp > 3) runOverPlayers(c, sp, dt);
}

// run over other online players on foot: the driver decides the hit (as with shots) and the victim applies the damage
function runOverPlayers(c, sp, dt) {
	const f = c.fwd, reach = sp * dt; // reach: ground covered this frame, so fast cars don't skip over anyone
	for (const r of online.remotes()) {
		if (r.car || r.s?.c || r.s?.rd || r.s?.d || r.hid || friendly(r) || game.time - (r.runOverT ?? -9) < 1.2) continue;
		const dx = r.pos.x - c.pos.x, dz = r.pos.z - c.pos.z;
		if (Math.abs(r.pos.y - c.pos.y) > 1.8) continue;
		const along = (dx * f.x + dz * f.y) * (c.vf < 0 ? -1 : 1), side = Math.abs(dx * f.y - dz * f.x);
		if (side > c.V.W / 2 + .35 || along > c.V.L / 2 + .35 || along < -c.V.L / 2 - .35 - reach) continue;
		r.runOverT = game.time; guard.drop();
		online.runOver(r, sp * (c.V.light ? 1.6 : 6), c.vel);
		if (shielded(r)) { shieldHit(r.pos.clone().setY(r.pos.y + 1)); continue; }
		sfxThud(.7); bloodPuff(r.pos.clone().setY(r.pos.y + 1), 6); game.hitMark = .15; MO.bodyHit(r, null, new V3(c.vel.x, 0, c.vel.y), Math.min(14, sp));
	}
}

// ================================================================ weapons & combat
const camRay = { o: new V3(), d: new V3() };
function aimRay() {
	camera.getWorldPosition(camRay.o);
	camera.getWorldDirection(camRay.d);
	return camRay;
}
function updateWeapon(dt, aiming, inCar = false) {
	const p = player; let w = weapon(), am = S.ammo[p.weapon];
	if (!game.inside) HS.prepare(p.pos.x, p.pos.z, isMelee(w) ? 30 : 130); // the city round here, ready for exact hits
	p.fireT -= dt;
	if (!inCar && astra.active()) return; // its keys are its own (astrape.js)
	if (game.fight) return; // the fight club handles punches itself
	if (schools?.peace()) { if (mouse.clicked) schools.trigger(); else if ((pressed.has('q') || pressed.has('e')) && !inCar || pressed.has('tab') || pressed.has('g')) schools.provoke(); return; }
	if (concert?.peace()) { if (mouse.clicked && matchMedia('(pointer: fine)').matches === false) concert.refuse(); else if (pressed.has('q') || pressed.has('e') || pressed.has('tab') || pressed.has('g')) concert.refuse(); return; }
	handleGun(dt, w, am);
	if (arms.tick(inCar)) return; // the wheel is open
	{ const L = arms.places(); for (let n = 1; n <= 10; n++) if (pressed.has(String(n % 10)) && L[n - 1] != null) selectWeapon(L[n - 1]); }
	w = weapon(); am = S.ammo[p.weapon]; // switched and fired in the same frame: the new weapon fires
	if (game.inside && !campus?.inside && !raids?.inside) return; // no shooting at home or underground
	if (game.inside && (w.proj || w.beam)) { if (mouse.clicked) toast('실내에서는 폭발물을 쓸 수 없어요'); return; }
	if (pressed.has('r') && w.cap && am.mag < w.cap && am.res > 0 && !(p.reload > 0)) startReload(w, am);
	if (pressed.has('r') && w.cash) gestures.power();
	if (pressed.has('g')) bombs.detonate();
	if (inCar && (isMelee(weapon()) || w.beam)) return; // no punching out of the window
	const trigger = w.auto ? mouse.left : mouse.clicked;
	if (trigger && p.reload > 0 && am.mag > 0 && p.hands.R) { GP.hurry(p.hands.R); if (p.hands.R.cut) p.hands.then = true; } // loading shell by shell: stop there and shoot
	const late = p.hands.then && !(p.reload > 0); if (late) p.hands.then = false;
	if (!(trigger || late) || p.fireT > 0 || p.reload > 0 || !(mouse.locked || mouse.noLock || mouse.pad)) return;
	if (!inCar && !isMelee(w) && cover.hold()) { if (!cover.rolling) p.hands.then = true; return; } // first out from behind the wall, then the shot
	if (isMelee(w)) { p.fireT = w.rate; p.punch = 1; guard.drop(); melee(w); return; }
	if (w.cash) { p.fireT = w.rate; if (gestures.shoot(muzzleWorld(w), aimRay().d)) { if (p.hands.cyc > .4) GP.fired(p.hands, w.type); p.vm.kick = .22; } return; } // the money gun
	if (w.beam) { p.fireT = w.rate; dev.use(w); return; }
	if (game.armHurtT > 0) { p.fireT = .3; return; }
	if (am.mag <= 0) { if (am.res > 0) startReload(w, am); else { toast(w.base === 'throw' ? `${w.name}을(를) 다 썼습니다 · 총포사에서 구매` : '탄약이 없습니다 · 사격장에서 구매'); if (!snd.dry()) sfxTone(120, .05, 'square', .05); } p.fireT = .3; return; }
	if (!(S.admin && S.infAmmo)) am.mag--; p.fireT = w.rate; guard.drop();
	fire(w, aiming); if (game.inside) raids?.shot(); if (gamepad.on) gamepad.rumble(Math.min(.9, .12 + (w.recoil || .03) * 5), .35, w.auto ? 50 : 90);
	if (w.proj && am.mag <= 0 && am.res > 0) { if (w.base === 'throw') p.reload = w.reloadT; else p.hands.auto = .45; } // the next one comes to hand by itself
}
// ---- reloading and working the action (timelines in gunplay.js)
function startReload(w, am) {
	const p = player; if (w.base === 'throw' || !GP.spec(w.type)) { p.reload = w.reloadT || 1.3; return; }
	throwCase(w, true); p.hands.then = false; p.hands.auto = 0; p.hands.R = GP.begin(w.type, am.mag, w.cap, am.res); p.reload = p.hands.R.len;
}
function handleGun(dt, w, am) {
	const p = player, h = p.hands, load = n => { const take = Math.min(w.cap - am.mag, am.res, n); if (take > 0) { am.mag += take; am.res -= take; } };
	if (w.base === 'throw' || !GP.spec(w.type)) { h.R = null; h.type = ''; if (p.reload > 0 && (p.reload -= dt) <= 0) load(99); return; }
	if (!(p.reload > 0)) h.R = null; // put away, or both hands were needed
	GP.handle(h, w.type, dt, (name, n) => {
		if (name === 'load') load(n); else if (name === 'magdrop') dropMag(w); else if (name === 'dump') { for (let i = 0; i < Math.min(w.cap, h.R.spent); i++) throwCase(w, true, .35); }
		else if (!snd.gun(name) && (name === 'magin' || name === 'shell')) sfxTone(300, .06, 'square', .04);
	});
	p.reload = h.R ? Math.max(.001, h.R.len - h.R.t) : 0; if (!h.ejected && h.cyc >= (w.base === 'sniper' ? .5 : .3)) throwCase(w);
	if (h.type && !h.R && h.auto > 0 && (h.auto -= dt) <= 0 && am.mag <= 0 && am.res > 0) startReload(w, am);
	gfx.linger(w.type, dt, () => veh() || S.view === 'first' && !p.vm.group.visible ? null : muzzleWorld(w));
}
const heldGun = w => S.view === 'first' ? player.vm.guns[w.type] : player.guns[w.type];
const _gx = new V3(), _gy = new V3(), _gz = new V3(), _gp = new V3();
// a spent case leaves the ejection port to the gun's right. late: one that has been waiting for the pump or bolt; soft: it only falls out
function throwCase(w, late = false, soft = 1) {
	const p = player, h = p.hands, G = GP.spec(w.type); if (!G?.port) return; const dump = soft < 1; if (!dump) { if (late && h.ejected) return; h.ejected = true; }
	const v = veh() ? new V3(veh().vel.x, 0, veh().vel.y) : p.vel;
	if (veh()) { const d = aimRay().d; _gx.set(-d.z, 0, d.x).normalize(); _gp.copy(muzzleWorld(w)).addScaledVector(d, -.35); gfx.eject(G, _gp, _gx, _gy.set(0, 1, 0), _gz.copy(d).negate(), v); return; }
	const g = heldGun(w); g.updateWorldMatrix(true, false); g.matrixWorld.extractBasis(_gx, _gy, _gz); _gx.normalize().negate(); _gy.normalize(); _gz.normalize().negate();
	_gp.set(...G.port); if (dump) _gp.add(new V3((rand() - .5) * .03, (rand() - .5) * .02, -.02)); g.localToWorld(_gp);
	if (dump) gfx.eject(G, _gp, _gx.multiplyScalar(rand() - .5), _gy.set(0, .3, 0), _gz, v, p.pos.y, .5 + rand() * .5); else gfx.eject(G, _gp, _gx, _gy, _gz, v, p.pos.y);
}
function dropMag(w) {
	const p = player, m = !veh() && heldGun(w)?.userData.parts?.mag; if (!m) return;
	m.updateWorldMatrix(true, false); gfx.dropMag(m.localToWorld(_gp.set(0, -.08, 0)).clone(), w.type === 'mp' ? [.026, .17, .036] : [.024, .115, .036], p.vel, p.pos.y);
}
function muzzleWorld(w = weapon()) {
	if (veh()) { const c = veh(), d = aimRay().d, flat = new V3(d.x, 0, d.z).normalize(); return c.pos.clone().add(new V3(0, (c.V.H || 1.4) * .85, 0)).addScaledVector(flat, (c.V.W || 1.8) * .55); }
	const g = S.view === 'first' ? player.vm.guns[w.type] : player.guns[w.type];
	g.updateWorldMatrix(true, true);
	return g.userData.muzzle.getWorldPosition(new V3());
}
function fire(w, aiming) {
	if (w.proj) { bombs.launch(w); if (w.base === 'launcher') { const { d } = aimRay(); GP.fired(player.hands, w.type); muzzleFlash(muzzleWorld(), d, 'launcher', false, w.type); player.vm.kick = 1; fxi.recoil.fire(w, aiming); scare(player.pos, 40); } return; }
	const { o, d } = aimRay();
	const mz = muzzleWorld(w);
	const pellets = w.pellets || 1;
	const skip = S.view === 'first' || veh() ? 0 : Math.max(0, player.pos.clone().setY(player.pos.y + 1.4).sub(o).dot(d) - .1); // the camera is behind: a lamp post or a person between it and the player is not in the way
	const G = GP.spec(w.type), climb = GP.climb(w.type), from = o.clone().addScaledVector(d, skip), range = w.range + 20 - skip, dmg = w.dmg * buffM('dmg');
	for (let k = 0; k < pellets; k++) {
		const spread = w.spread * cover.steady * (aiming ? .45 : 1) * (player.k > .5 ? 1.6 : 1) * buffM('acc') * street.shaky * (1 - skill('shooting') * .35);
		const dir = d.clone().add(new V3((rand() - .5) * spread, (rand() - .5) * spread, (rand() - .5) * spread)).normalize();
		if (k === 0 && online.on) { const h = shootRay(from, dir, range); online.shot(mz, from.clone().addScaledVector(dir, h.t), w.base); } // the others see the line at once
		bullets.fire(from, dir, mz, range, G, climb, { dmg });
	}
	GP.fired(player.hands, w.type); if (G.act || w.type === 'revolver' || w.type === 'dbshotgun') { if (!G.act) player.hands.ejected = true; else if (G.act === 'pump') snd.gun('pump', null, .9, .14); else { snd.gun('boltback', null, .9, .2); snd.gun('boltfwd', null, .9, .56); } } else throwCase(w, false);
	muzzleFlash(mz, d, w.type, w.quiet, w.type);
	sfxShot(w.base, w.quiet ? .28 : 1, w.type, w.quiet);
	player.vm.kick = 1; MO.shot(player, clamp(w.recoil * 12, .35, 2));
	cover.shot(); fxi.recoil.fire(cover.focusing ? { ...w, recoil: w.recoil * .45 } : w, aiming);
	// gunfire scares people and raises heat
	scare(player.pos, w.quiet ? 10 : 40);
	const witnesses = npcs.some(n => !n.dead && n.pos.distanceTo(player.pos) < (w.quiet ? 9 : 30));
	const inRange = world.lots.some(L => L.special === 'range' && player.pos.x > L.x0 - 3 && player.pos.x < L.x1 + 3 && player.pos.z > L.z0 - 3 && player.pos.z < L.z1 + 3);
	if (!inRange && witnesses) crime(.25);
}
function bulletHit(h, dir, b) { impact(h, dir, b.dmg, true); if (h.npc || h.car || h.target) game.hitMark = .15; }
// what a bullet meets first. Everything is hit where it is drawn: limbs, bodywork, railings, signs, branches
function shootRay(o, d, maxD) {
	const room = game.inside || o.x > 5000, walls = room || SE.inSeoul(o.x, o.z) ? raySolids(o, d, maxD) : rayGround(o, d, rayWalls(o, d, maxD)); let best = { t: walls, kind: 'world' };
	if (!room) {
		const s = HS.rayDrawn(o, d, best.t + .02); if (s && s.t < best.t + .02) { const q = s.key && fxi?.br.place(s.key, s.m, s.o || 0, s.i); best = q ? { t: s.t, kind: 'prop', prop: q, normal: s.n } : { t: s.t, kind: 'world', normal: s.n }; }
		for (const m of world.regions?.movers || []) if (m.obj?.visible && Math.hypot(m.x - o.x, m.z - o.z) < 160) { const h = HS.rayObject(m.obj, o, d, best.t); if (h) best = { t: h.t, kind: 'world', normal: h.n }; } // rides, turbines
		for (const u of craft?.standing() || []) if (u.pos.distanceToSquared(o) < 4e4) { const h = HS.rayObject(u.obj, o, d, best.t); if (h) best = { t: h.t, kind: 'world', normal: h.n, unit: u }; }
	}
	const fat = isTouch ? .05 : .012;
	for (const n of npcs) {
		if (n.dead && (n.deadT > 5 || MO.lying(n)) || n.captive || !n.model.visible) continue; // still on his feet while dying
		const h = HB.rayHuman(n.model, n.pos, o, d, best.t, n.tall || 1, fat);
		if (h) best = { t: h.t, kind: 'npc', npc: n, zone: h.zone };
	}
	for (const c of cars) {
		if (c === player.car || c.V.light && c.driver) continue; // shots at someone on a bike hit the person
		const t = HS.rayCar(c.V, c.obj.userData, c.pos, c.a, o, d, best.t);
		if (t < best.t) best = { t, kind: 'car', car: c };
	}
	const rh = online.on && online.rayHit(o, d, best.t, fat);
	if (rh) best = { t: rh.t, kind: 'remote', remote: rh.remote, car: null, rcar: rh.car, head: rh.head };
	for (const tg of world.targets) {
		if (tg.reset > 0) continue;
		const t = rayBox(o, d, tg.x - .3, tg.y - .45, tg.z - .05, tg.x + .3, tg.y + .45, tg.z + .05);
		if (t < best.t) best = { t, kind: 'target', target: tg };
	}
	if (game.heli) { const h = HS.rayObject(game.heli.m, o, d, best.t); if (h) best = { t: h.t, kind: 'heli' }; }
	for (const L of [trips?.boss, army, campus, raids]) { const h = L?.ray(o, d, best.t); if (h) best = { t: h.t, kind: 'npc', npc: h.foe }; } // the raid boss and its guards (boss.js), the army (army.js)
	{ const h = room ? living?.robbery.ray(o, d, best.t) : eyes.ray(o, d, best.t); if (h) best = { t: h.t, kind: 'cctv', cctv: h.cam }; const q = !room && animals?.ray(o, d, best.t); if (q) best = { t: q.t, kind: 'beast', beast: q }; }
	best.point = o.clone().addScaledVector(d, best.t); best.from = o;
	return best;
}
// a bullet nearly always kills anyone but the players, whatever gun it came from
const LETHAL = { head: .99, torso: .94, arm: .06, leg: .12 };
function impact(h, dir, dmg, byPlayer = false) {
	const sure = byPlayer ? cover.weak(h) : 1; if (sure > 1) dmg *= sure; // a weak point in focus (cover.js)
	if (h.point && schools?.safe(h.point)) { if (byPlayer) schools.provoke(); return; } // a shot from outside does nothing at a school
	if (h.point && concert?.safe(h.point)) return; // nor at the concert hall
	if (h.kind === 'world' && h.point && waterShot(h.point, dir)) return; // the water stops it
	if (h.kind === 'heli') { if (game.heli) { game.heli.hp -= dmg; spark(h.point, dir.clone().multiplyScalar(-3), 0xffd080); sfxThud?.(.3); } return; }
	if (h.kind === 'beast') { if (!h.beast.bug) bloodPuff(h.point, 3); if (byPlayer) { const dead = animals.shot(h.beast, dir, dmg); game.hitMark = .15; skillUp('shooting', .15); fxi.feedback.hit(dead ? 'kill' : h.beast.zone === 'head' ? 'head' : 'body'); } return; }
	if (h.kind === 'cctv') { if (h.cctv.shop) living.robbery.broke(); else if (byPlayer) eyes.hit(h.cctv); else spark(h.point, dir.clone().multiplyScalar(-3), 0xffd080); return; }
	if (h.kind === 'npc' && h.npc) skillUp('shooting', .15);
	if (h.npc?.foe) { hitFoe(h.npc, dmg); spark(h.point, dir.clone().multiplyScalar(-4), 0xffd080); return; }
	if (h.kind === 'prop') { fxi.br.shot(h.prop, h.point, dir, dmg); return; }
	if (h.kind === 'npc') {
		const n = h.npc;
		const zone = h.zone || hitZone(n, h.point);
		if (n.dead) { bloodPuff(h.point, 5); MO.bodyHit(n, h.point, dir, clamp(dmg / 14, 1.6, 4)); return; } // finishes someone who is still staggering
		const wanted = n.mob?.T.pad || n.boss || n.vest && zone !== 'head', limb = zone === 'arm' || zone === 'leg', spare = byPlayer && limb && !wanted && !n.mob && (!n.down || game.time - (n.limbT ?? -9) < .6), fatal = !wanted && !spare && (sure > 1 || rand() < LETHAL[zone]); // spare: a shot in the arm or the leg brings somebody down, it does not kill // a wanted criminal can be taken alive, so he keeps his health bar
		if (fatal) n.hp = Math.min(0, n.hp - dmg); else { n.hp -= dmg * ({ head: 3, torso: 1, arm: .6, leg: .7 })[zone]; if (!wanted && !n.mob) n.hp = Math.max(n.hp, zone === 'torso' || zone === 'head' ? 5 : spare ? 12 : n.hp); if (spare && !n.down) n.limbT = game.time; }
		n.wound = { zone, point: h.point.clone(), dir: dir.clone(), dmg, fatal: n.hp <= 0, t: game.time };
		bloodPuff(h.point, 5); MO.bodyHit(n, h.point, dir, clamp(dmg / 14, 1.6, 4));
		if (n.hp <= 0) { n.fallDir = dir.x * Math.sin(n.yaw) + dir.z * Math.cos(n.yaw) > 0 ? -1 : 1; killNPC(n); }
		else {
			if (n.boss) { n.hostile = 30; if (byPlayer) fxi.feedback.hit(zone === 'head' ? 'head' : 'body'); return; } // a gang boss (story.js) stays on his feet to the end
			if (zone === 'leg') { n.legHits = (n.legHits || 0) + 1; if (spare || n.legHits >= 2 || dmg >= 40 || rand() < .5) { n.down = true; n.fall = 0; } }
			if ((zone === 'torso' || zone === 'head') && !n.mob && !n.vest) { n.down = true; n.fall = 0; } // the rare survivor can only crawl
			if (zone === 'arm') { n.armHurt = true; if (n.armed) { n.armed = false; n.hostile = 0; if (n.gun) n.gun.visible = false; } }
			if (n.armed && !n.armHurt) n.hostile = 25; else n.flee = 8;
			if (spare && zone === 'arm' && !n.down && !n.cop) { n.fall = Math.max(n.fall || 0, 1.9); n.fallDir = dir.x * Math.sin(n.yaw) + dir.z * Math.cos(n.yaw) > 0 ? -1 : 1; sneak.beat(n); } // down, then up onto the knees
		}
		if (byPlayer) { fxi.feedback.hit(n.dead ? 'kill' : zone === 'head' ? 'head' : 'body'); if (n.dead && sure > 1) cover.reward(.8); }
		crime(1);
	} else if (h.kind === 'car') {
		const c = h.car;
		h.point = fxi.shotCar(c, h.from || h.point, dir, dmg) || h.point; if (byPlayer) fxi.feedback.hit('car');
		c.health = Math.max(0, c.health - dmg * .9 * (c.V.armorK || 1)); c.shotByPlayer = true;
		for (let i = 0; i < 4; i++) spark(h.point, dir.clone().multiplyScalar(-2).add(new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(3)), 0xffd080);
		if (c.police) addWanted(0, 'shoot-police'); else crime(.4);
	} else if (h.kind === 'remote') {
		if (friendly(h.remote)) return; // no friendly fire inside a crew
		online.hit(h.remote, dmg * (h.head ? 2.5 : 1), h.rcar);
		if (shielded(h.remote)) { shieldHit(h.point); return; }
		if (h.rcar) for (let i = 0; i < 4; i++) spark(h.point, dir.clone().multiplyScalar(-2).add(new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(3)), 0xffd080);
		else { bloodPuff(h.point, 5); MO.bodyHit(h.remote, h.point, dir, 2.4); }
		if (h.rcar) fxi.shotCar(h.rcar.obj ? h.rcar : h.remote.car, h.from, dir, dmg);
		game.hitMark = .15; if (byPlayer) fxi.feedback.hit(h.head ? 'head' : h.rcar ? 'car' : 'body');
	} else if (h.kind === 'target') {
		if (byPlayer) fxi.feedback.hit('body');
		const tg = h.target;
		tg.hp--; tut.hits++;
		for (let i = 0; i < 5; i++) spark(h.point, new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(2), 0xe8e0c8);
		if (tg.hp <= 0) { tg.reset = 4; setTarget(tg, false); }
		bulletHole(h.point, new V3(0, 0, 1));
	} else {
		// world: sparks, dust & bullet hole. Normal from the hit axis.
		const n = h.normal || estimateNormal(h.point, dir);
		if (fxi.shotWorld(h.point, n, dir, dmg)) return;
		for (let i = 0; i < 5; i++) spark(h.point.clone().addScaledVector(n, .02), n.clone().multiplyScalar(2).add(new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(2)), 0xffc070);
		dust(h.point.clone().addScaledVector(n, .05), n);
		bulletHole(h.point.clone().addScaledVector(n, .01), n);
	}
}
function estimateNormal(p, dir) {
	if (p.y < .2) return new V3(0, 1, 0);
	for (const s of solidsNear(p.x, p.z, 1)) {
		if (p.x < s.x0 - .05 || p.x > s.x1 + .05 || p.z < s.z0 - .05 || p.z > s.z1 + .05) continue;
		const ds = [[Math.abs(p.x - s.x0), -1, 0], [Math.abs(p.x - s.x1), 1, 0], [Math.abs(p.z - s.z0), 0, -1], [Math.abs(p.z - s.z1), 0, 1], [Math.abs(p.y - s.h - CURB), 9, 9]];
		ds.sort((a, b) => a[0] - b[0]);
		if (ds[0][1] === 9) return new V3(0, 1, 0);
		return new V3(ds[0][1], 0, ds[0][2]);
	}
	return dir.clone().negate();
}
function setTarget(tg, up) {
	const ims = world.instanced.target; if (!ims) return;
	const m = new THREE.Matrix4().compose(new V3(tg.x, CURB, tg.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(up ? 0 : -Math.PI / 2 + .1, 0, 0)), new V3(1, 1, 1));
	for (const im of ims) { im.setMatrixAt(tg.idx, m); im.instanceMatrix.needsUpdate = true; }
}
function melee(w = MD.WEAPONS[0]) {
	const yaw = S.view === 'first' ? player.camYaw : player.yaw;
	const f = new V3(Math.sin(yaw), 0, Math.cos(yaw));
	if (w.smash) { dev.smash(w, f); return; }
	if (!snd.swing(w.blade)) sfxTone(w.base === 'fist' ? 160 : 110, .06, 'triangle', .08);
	for (const n of npcs) {
		if (n.dead || n.captive) continue;
		const d = n.pos.clone().sub(player.pos); d.y = 0;
		if (d.length() < w.range && d.normalize().dot(f) > .5) {
			n.hp -= w.dmg * buffM('dmg') * (1 + skill('strength') * .6) * body.power(); skillUp('strength', .6); sfxThud(.6); n.fall = 2.4; n.fallDir = 1; n.yaw = yaw + Math.PI; MO.bodyHit(n, n.pos.clone().add(new V3(0, w.blade ? 1.2 : 1.5, 0)), f, w.base === 'melee' ? 3.6 : 3);
			if (w.blade) bloodPuff(n.pos.clone().add(new V3(0, 1.2, 0)), 6);
			if (n.hp <= 0) killNPC(n); else n.flee = 8;
			if (!(w.base === 'fist' && talk?.fair(n))) crime(.8); return; // he started swinging first (talk.js)
		}
	}
	if (online.on) { const rh = online.rayHit(player.pos.clone().add(new V3(0, 1.2, 0)).addScaledVector(f, -.3), f, w.range + .4, .25); if (rh && !rh.car && !friendly(rh.remote)) { online.hit(rh.remote, w.dmg * buffM('dmg')); if (shielded(rh.remote)) { shieldHit(rh.remote.pos.clone().setY(rh.remote.pos.y + 1.2)); return; } sfxThud(.6); game.hitMark = .15; return; } }
	if (w.base === 'melee') { const q = player.pos.clone().addScaledVector(f, 1).setY(player.pos.y + .6), b = fxi.br.propAt(q, .5); if (b) { fxi.br.shot(b, q, f, w.dmg * .8); return; } if (fxi.br.smashPanes(q.setY(player.pos.y + 1.4), .9, new V3(), 1)) return; }
	// hitting a car dents it
	if (w.base === 'melee') for (const c of cars) {
		if (c === player.car || c.wrecked) continue;
		const d = new V3(c.pos.x - player.pos.x, 0, c.pos.z - player.pos.z);
		if (d.length() < w.range + c.V.W / 2 && d.normalize().dot(f) > .5) { c.health = Math.max(0, c.health - w.dmg * .15); sfxThud(.5); fxi.bat(c, player.pos, f, w.dmg); for (let i = 0; i < 3; i++) spark(player.pos.clone().add(new V3(0, 1, 0)).addScaledVector(f, 1), new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(2), 0xffd080); return; }
	}
}
// the last of several enemies falls: a moment of slow motion
const isFoe = n => !!(n.mob && !n.mob.calm || n.hostile > 0 || n.cop && !n.cop.ems && game.wanted || n.gang && n.armed), felled = [];
function lastFoe(n) {
	if (!isFoe(n)) return; felled.push(game.time); while (felled.length && game.time - felled[0] > 40) felled.shift();
	if (felled.length >= 3 && !npcs.some(o => o !== n && !o.dead && !o.down && isFoe(o) && o.pos.distanceTo(player.pos) < 80)) { felled.length = 0; cine('last'); }
}
function killNPC(n, mine = true) { // mine: the player did it
	if (schools?.safe(n.pos) || concert?.safe(n.pos)) { n.hp = 100; n.dead = false; n.fall = Math.min(n.fall || 0, 1); return; }
	n.dead = true; n.deadT = 0; n.k = 0;
	bloodPool(n); if (mine) lastFoe(n);
	if (n.mob || !mine) return;
	rank.add('npc');
	gangKill(n);
	if (!n.coopGang && !game.noBlame) crime(1.5, n);
}

// ---------------------------------------------------------------- explosives (explosives.js) and developer items (devitems.js)
const bombSfx = { gift: () => { sfxThud(.7); sfxTone(1318, .16, 'sine', .09); sfxTone(1760, .24, 'sine', .07); }, shell40: () => { sfxThud(.9); sfxTone(150, .14, 'triangle', .12); }, rocket: () => { sfxShot('shotgun', .8, 'dbshotgun'); sfxTone(90, .5, 'sawtooth', .06); }, nuke: () => { sfxShot('shotgun', .9, 'dbshotgun'); sfxTone(60, .9, 'sawtooth', .09); }, hole: () => { sfxTone(420, .5, 'sine', .1); sfxTone(55, .8, 'sawtooth', .09); } };
const boomCtx = {
	peace: noFight, safeAt: p => !!(schools?.safe(p) || concert?.safe(p)), provoke: noWay, S, scene, camera, cars, npcs, game, keys, mouse, player: () => player, weapon: () => weapon(), get online() { return online; }, shootRay, normalAt: estimateNormal, groundY, floorY, blast, blastFx, hurtPlayer, killNPC, crime, aimRay, muzzle: muzzleWorld, toast, spark,
	foes: () => foesNow(), hitFoe: (f, d) => hitFoe(f, d), // the raid boss, its weak points and guards, and the army
	wall: (o, d, max) => raySolids(o, d, max), friendly: r => friendly(r), attack: () => guard.drop(), touch: () => isTouch, blood: bloodPuff,
	flame: fireBlob, smoke, tone: sfxTone, thud: sfxThud, boom: sfxBoom, glass: p => sfxGlass(clamp(1 - p.distanceTo(camera.position) / 60, 0, .8)), shot: k => bombSfx[k]?.(), nuke: (p, w) => dev.nuke(p, w), hole: (p, w) => dev.hole(p, w), paper: (...a) => trips?.xmas.paper.burst(...a), snow: (p, ghost) => trips?.xmas.snow(p, ghost), wreck: (o, quiet) => { if (o.wrecked) return; guarded('explodeCar', () => explodeCar(o, quiet)); o.wrecked = true; }, breakAt: (p, r) => { fxi.blast(p, r); if (r >= 60) fxi.ruin.wave(p, r * 3.6); }, wave: (p, r) => fxi.ruin.wave(p, r),
	shake: v => { game.shake = Math.max(game.shake || 0, v); },
	hold: (p, v) => puffs().puff(p, v, { size: 1, from: 1, life: Infinity, drag: 0, rise: 0, col: 0x4a4038 }), // a puff that devitems.js moves itself
	knock: (n, dir, power, t = 2.6) => { MO.bodyHit(n, null, dir, power); if (n.hp > 0) n.fall = Math.max(n.fall, t); }, knockMe: (dir, power) => { MO.bodyHit(player, null, dir, power); knockPlayer(2.6); },
	glow: (p, col = 0xff8a3a, k = 120) => { if (game.boomT > .1) return; boomLight.color.set(col); boomLight.position.set(p.x, p.y + 1.2, p.z); boomLight.intensity = k * (.8 + rand() * .4); game.glowT = .08; },
};
const bombs = createExplosives(boomCtx), dev = createDevItems(boomCtx);
const skyCar = createSkyCar({
	S, game, keys, pressed, camera, player: () => player, touch: () => isTouch, floorAt: (x, z, y) => floorY(x, z, y + .3), groundY, offshore: (x, z, y) => SW.offshore(x, z, y), WATER_Y: SW.WATER_Y,
	raySolids: (o, d, m) => ghost() ? m : raySolids(o, d, m), spark, tone: sfxTone, noise: (...a) => audio.ctx && sfxNoise(...a), thud: sfxThud, shake: v => { game.shake = Math.max(game.shake || 0, v); }, toast, save,
	crash: (q, v, at, dir) => q.crash(v, at, dir),
});
const devCar = createDevCar(Object.create(boomCtx, Object.getOwnPropertyDescriptors({
	floorAt: (x, z, y) => SW.offshore(x, z, y) >= -6 ? Math.max(SW.footY(x, z, y + .3), SW.WATER_Y) : floorY(x, z, y + .3),
	toss: (o, car, v) => dev.toss(o, car, v), drop: () => guard.drop(), fix: c => { if (fxi?.isWorn(c)) fxi.fix(c); },
	mark: q => { const sf = carSurface(q.pos.x, q.pos.z); marks.lay(q, sf.y, sf.mu < 1 ? 0 : 1, false, q.V.W * .11); },
	makeCar: (x, z, a) => new Car('devcar', MD.VEHICLES.devcar.color, x, z, a, { owned: true }),
})));

// animals in the streets, the parks and the wild, and hunting (animals.js)
let animals = null;
const startAnimals = () => createAnimals({
	scene, S, game, mobile: isMobile, low: isLow, camera, player: () => player, ride: () => veh() || game.ride || null, cars, npcs, night: () => night.value, wet: () => streetWet, toast, fmt, save, tone: sfxTone, thud: sfxThud, audio: () => audio, blood: bloodPuff, phonePage, phoneBtn, closePhone, setWaypoint,
	furry: () => !isLow() && DR.level < 2, // the hair that stands off
	ground: (x, z, y) => { const o = SW.offshore(x, z); if (o > -6) return Math.max(SW.bedY(x, z), SW.WATER_Y - .1); SE.level.y = y ?? 0; return groundY(x, z); }, sneak: () => !!sneak?.low, water: () => SW.WATER_Y, dry: (x, z) => SW.offshore(x, z) < -1.2, land: habitat, solids: (x, z, r) => solidsNear(x, z, r),
	hurt: (d, shot, from) => hurtPlayer(d, shot, from), knock: t => knockPlayer(t), crash: (k, v, at) => k.crash(v, at), 
	quiet: () => modes?.live || game.story || noFight() ? 'peace' : true, spots: (k, at) => spotsFor(k, player.pos, at), shopAt: () => world.pois.gunshop,
});
// ---------------------------------------------------------------- wanted system
// six stars: the army (army.js). Its units stand in the same list for the weapons as the raid boss
let army = null;
const foesNow = () => { const a = trips?.boss.foes || [], b = army?.foes || []; return !b.length ? a : a.length ? a.concat(b) : b; };
const hitFoe = (f, d) => f.unit ? army.hurt(f, d) : trips.boss.hurt(f, d);
const armyKit = () => army ||= createArmy({
	troops: (n, hard) => ai.squad.troops(n, hard),
	peace: () => noFight() || game.truce, scene, game, cars, camera, phone: isMobile, player: () => player, tracer, toast, smoke, flame: fireBlob, spark, crime: v => crime(v, SEEN), hurt: hurtPlayer, knock: t => knockPlayer(t), scare: (p, r) => scare(p, r, 'blast'), boom: (p, r) => guarded('blastFx', () => blastFx(p, r)),
	suit: () => ({ on: !!astra?.active(), kill: !!astra?.killing, ...astra?.tier?.war }), noise: (v, type, f0, dur, q) => audio.ctx && sfxNoise(v, type, f0, q, dur), tone: sfxTone, blocked: () => !!trips?.boss.on || S.admin && S.noWanted,
	shot: (kind, v, pos) => { if (v < .03) return; if (kind === 'tank') { sfxBoom(v * .7, pos.clone()); sfxTone(62, .5, 'sine', v * .3); } else if (kind === 'rocket') audio.ctx && sfxNoise(v * .3, 'bandpass', 700, .6, .8); else sfxShot('rifle', v * (kind === 'cannon' ? .8 : .6), 'rifle', false, pos.clone()); },
});
const updateArmy = dt => { let seen = false; if (army || game.wanted >= 6) guarded('army', () => { seen = armyKit().update(dt, game.wanted); }); return seen; };
// The first star comes at once; every star after it takes twenty times as much as it once did. So what counts towards the next star, and what cools off again, is a twentieth from then on.
// Only stars that a job, a mission or an alarm sets come straight away (addWanted without a reason).
const RISE = 20, rise = v => game.wanted ? v / RISE : v;
// who: the victim or the place, if that is not where the player is; SEEN: nobody has to have seen it (an alarm, a guard, the army)
const SEEN = { seen: true };
function crime(amount, who) {
	if (modes.noCrime() || story?.quiet() || trips?.xmas.racing || trips?.boss.on || trips?.crew.quiet) return; // the road is closed for the Christmas race; nobody calls the police on somebody who fights the boss
	ai.near(player.pos.x, player.pos.z, 14, n => { if (n.armed && !n.armHurt && !n.down && !n.cop && !n.mob && n.hp >= 60) n.hostile = Math.max(n.hostile || 0, 14); });
	const saw = who === SEEN ? { me: true } : eyes ? eyes.deed(amount, who?.pos || who) : { me: true }; if (saw) count(amount, saw); // eyes.js: a report may follow
}
// the same without a sound: nobody nearby draws a gun, only whoever really sees it matters (sneak.js)
function hush(amount, who) {
	if (modes.noCrime() || story?.quiet() || trips?.xmas.racing || trips?.boss.on || trips?.crew.quiet) return;
	const saw = eyes.deed(amount, who?.pos); if (saw) count(amount, saw);
}
// a deed that the police know of. me: somebody saw who it was, so the search is on again
function count(amount, saw) {
	game.heat += rise(amount);
	game.crimeFlash = 1;
	if (saw.me) { game.lastSeen = game.time; game.unseen = 0; }
	if (game.heat >= 1 && game.wanted === 0) addWanted(1);
	else if (game.heat >= 3 + game.wanted * 3 && game.wanted < topStars()) addWanted(1);
}
function callOff() { game.wanted = 0; game.heat = 0; eyes?.clear(); for (const c of [...cars]) if (c.police && c !== player.car) { c.ai && (c.ai.mode = 'idle'); c.siren = false; } }
const topStars = () => game.story ? 5 : MAX_STARS; // no army in the middle of a story mission
let called = null; // the report that is getting through right now (eyes.js)
function addWanted(n, why) {
	if (S.admin && S.noWanted || modes.noCrime() || trips?.xmas.racing || trips?.boss.on || trips?.crew.quiet) return;
	if (why === 'theft' && n < 2) { const saw = eyes ? eyes.deed(3 * n) : { me: true }; if (saw) count(3 * n, saw); return; } // a stolen car: only if somebody saw it (a police car: its own crew did)
	if (why) eyes?.sighted(); else if (!called) eyes?.knowAll(); // officers saw it themselves; an alarm tells them who to look for
	if (why) { game.heat += rise(why === 'ram' || why === 'shoot-police' ? .7 : 3 * n); n = !game.wanted || game.heat >= 3 + game.wanted * 3 ? 1 : 0; } // a stolen car or a downed helicopter once was a whole star, 3 heat
	const before = game.wanted;
	game.wanted = clamp(game.wanted + n, 0, Math.max(before, topStars()));
	if (!why && game.wanted > before) game.heat = Math.max(game.heat, game.wanted * 3); // an alarm's stars: the next one is as far away as after any other
	// someone has to call it in and a unit has to drive over: no instant police
	if (!before && game.wanted) game.dispatchAt = game.time + (bigJobOn() ? 4 + rand() * 4 : game.heist || game.story ? 30 + rand() * 20 : 12 + rand() * 8);
	if (game.wanted > before) { game.crimeFlash = 1.5; game.escape = 0; toast('수배 ' + '★'.repeat(game.wanted) + (called ? called.by === 'cam' ? ' · CCTV를 보고 신고했어요' : ' · 목격자가 신고했어요' : '')); }
	game.lastSeen = game.time; game.unseen = 0;
}
// seconds out of sight until the whole search is called off: every star goes at once. Story missions wait on it, so there it is a quarter.
const eyes = createEyes({
	game, npcs, cars, scene, mobile: isMobile, player: () => player, ride: () => veh() || game.ride || null, ai: () => ai, night: () => night.value, poles: () => world.signalPoles, fallen: (x, z) => !!fxi?.br.fallen(x, z), toast, spark, tone: (f, d, v) => sfxTone(f, d, 'sine', v),
	low: () => sneak?.low ? SIGHT : 1, suit: () => !!astra?.active(), armed: () => !['fist', 'melee'].includes(weapon().base) && !weapon().season && player.aim > .5, off: () => !!(S.admin && S.noWanted),
	paint: v => String((v.ownIdx != null && S.carMods?.[v.ownIdx]?.color) || (typeof v.color === 'number' ? '#' + v.color.toString(16).padStart(6, '0') : v.color) || ''),
	look: lookNow, star: r => { called = r; game.heat = Math.max(1, game.heat); try { addWanted(1); game.scene = { x: r.x, z: r.z }; } finally { called = null; } },
});
const walking = () => ['w', 'a', 's', 'd'].some(k => keys.has(k)) || touchState.stickId !== null && Math.hypot(touchState.mx, touchState.my) > .3; // a hand is on the keys or the stick
// locked cars, the dial, the fence (theft.js)
const theft = createTheft({
	S, $, game, world, scene, cars, Car, camera, phone: isMobile, CURB, vehicles: MD.VEHICLES, pressed, toast, fmt, save, player: () => player, real: () => realPeople(), lod: humanLod, setWaypoint: (...a) => setWaypoint(...a), openShop: k => openShop(k), enter: k => enterCar(k), exit: () => exitCar(), get boarding() { return boarding; },
	palette: ['#d9dadb', '#f2f2f0', '#1d1f22', '#363e42', '#8f9498', '#496f8c', '#23324a', '#8a1c1c', '#516956', '#b9a98a'], newHuman: look => { const n = new Human(look, 0, 0); LOD.lazyModel(n.model); return n; },
	tone: sfxTone, thud: sfxThud, sparks: k => { const f = k.fwd, u = k.obj.userData.seat || [.35, .6, 0], at = new V3(k.pos.x + f.y * u[0] + f.x * .45, k.pos.y + .85, k.pos.z - f.x * u[0] + f.y * .45); for (let i = 0; i < 7; i++) spark(at.clone(), new V3((rand() - .5) * 2, rand() * 1.6, (rand() - .5) * 2), 0x9fd0ff); },
	broke: k => { if (!fxi?.shatter(k, (k.obj.userData.seat?.[0] ?? .3) > 0 ? 'left' : 'right')) sfxGlass(.7); },
	place: (k, x, y, z, a) => { SE.level.y = y; k.pos.set(x, y, z); k.a = a; k.vel.set(0, 0); k.vf = 0; k.sync(); myLevel(); },
	driveOff: k => { const at = nearestNode(k.pos.x, k.pos.z), nb = neighbors(...at); if (!nb.length) return; k.ai = { mode: 'traffic', from: at, to: nb[(rand() * nb.length) | 0] }; k.driver = 'npc'; k.hand = false; k.fuel = undefined; k.clearOcc(); k.addOccupants(); },
	solids: solidsNear, grid: [addToGrid, removeFromGrid], ghosts: () => flow?.ghosts() || [], stolen: () => addWanted(1, 'theft'), noise: (p, r) => eyes.heard(p, r), crime: v => crime(v), report: () => addWanted(Math.max(0, 2 - game.wanted)),
	free: () => !game.story && !game.heist && !game.gig && !modes.live && !modes.noCrime() && !trips?.xmas.racing && !trips?.boss.on, kept: k => !!(k.modeCar || k.scene || k.rescue || k === events.cur?.c), quiet: () => !!game.inside || SP.inSpace(player.pos.x) || !!SE.under.h || !!trains?.on,
	moving: () => walking(),
	title: (a, b) => { $('shopTitle').textContent = a; $('shopSub').textContent = b; }, item: (list, sw, title, small, price, ok, fn) => { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:${sw}"></span><span class="d"><strong>${title}</strong><small>${small}</small></span><em>${typeof price === 'number' ? fmt(price) : price}</em>`; b.disabled = !ok; b.onclick = fn; list.append(b); },
});
// what somebody would tell the police about the player's clothes (eyes.js differs())
function lookNow() {
	if (useRealModels()) { const L = S.looks?.[S.avatar ?? 0] || {}, C = L.c || {}, W = L.w || {}, id = k => [].concat(W[k] || '')[0] || ''; return { body: 'r' + (S.avatar ?? 0), top: C.top || '', bottom: C.bottom || '', hair: C.hair || '', long: false, hat: id('hat'), face: id('glasses') + id('chin'), suit: S.eventSuit || S.admin && S.superDev && S.devSuit || '' }; }
	const L = playerLook(); return { body: 'p', top: L.jacket || L.shirt || '', bottom: L.pants || '', hair: L.hair || '', long: !!L.longHair, hat: L.hat ? L.hat + (L.hatColor || '') : '', face: '', suit: S.eventSuit || '' };
}
const LOSE = 20, loseTime = () => (7 + game.wanted * 3) * LOSE * (game.story ? .25 : 1) * (game.hiding ? .35 : 1) / (1 + (craft?.stealth || 0) * .6);
const bigJobOn = () => !!(game.heist?.big || trips?.hot); // a big mission: the police come at once and hit harder
const force = () => cops(game.wanted, isMobile, !!game.story, bigJobOn());
function updatePolice(dt) {
	const F = game.force = force(), want = game.wanted ? army?.level ? Math.min(2, F.cars) : F.cars : 0; // the army needs the room
	for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.crewless && c.ai && c.pos.distanceTo(player.pos) > 60 && c.pos.distanceTo(camera.position) > 60) c.remove(); else if (c.police && game.wanted && (c.block || c.ai?.mode === 'chase') && !c.parked && c !== player.car && c.pos.distanceTo(player.pos) > (c.block ? 220 : 480) && c.pos.distanceTo(camera.position) > 200) c.remove(); } // empty police cars left behind, and those that are out of the hunt
	const police = cars.filter(c => c.police && c.ai?.mode === 'chase' && !c.wrecked);
	if (police.length < want && game.time > (game.dispatchAt || 0) && (game.time - (game.lastCop || 0)) > F.gap && cars.filter(c => c.police).length < want + 8) {
		game.lastCop = game.time;
		// units drive in from far away
		const cand = [], from = game.trail && Math.hypot(game.trail.x - player.pos.x, game.trail.z - player.pos.z) < 260 ? game.trail : player.pos; // round the place they are sent to
		for (const max of [220, 420]) if (!cand.length) for (const [i, j] of nodesNear(from.x, from.z, max)) { const d = Math.hypot(RX[i] - from.x, RZ[j] - from.z); if (d > 120 && d < max && (from === player.pos || Math.hypot(RX[i] - player.pos.x, RZ[j] - player.pos.z) > 110)) cand.push([i, j]); } // out in the country the streets lie farther apart
		if (cand.length) {
			const [i, j] = cand[(rand() * cand.length) | 0];
			const c = new Car('police', MD.VEHICLES.police.color, RX[i], RZ[j], 0, { ai: { mode: 'chase', node: [i, j] }, driver: 'npc' });
			c.a = Math.atan2(from.x - c.pos.x, from.z - c.pos.z);
			c.siren = true;
		}
	}
	const armed = updateArmy(dt), masked = game.masked = eyes.masked(dt); // masked: whoever sees the player does not know that this is the one
	if (!game.wanted) {
		if (game.heli) updateHeli(dt);
		for (const c of police) { if (c.pos.distanceTo(camera.position) > 90) c.remove(); else { c.ai.mode = 'idle'; c.siren = false; c.throttle = 0; c.hand = true; } }
		for (const c of cars) if (c.police && c.ai?.mode === 'idle' && !c.wrecked && !c.parked && c.occ.length && !c.block) { const at = nearestNode(c.pos.x, c.pos.z), nb = neighbors(...at); c.ai = { mode: 'traffic', from: at, to: nb[(rand() * nb.length) | 0], beat: true }; } // everybody is back in: drive off
		for (const c of cars.filter(c => c.police && (c.ai?.mode === 'idle' || c.ai?.beat))) if (c.pos.distanceTo(camera.position) > 90) c.remove();
		game.escape = game.unseen = 0; game.trail = game.lastAt = game.scene = null;
		return;
	}
	for (const c of cars) if (c.police && c.ai?.beat) c.ai = { mode: 'chase' }; // a unit still nearby turns round
	// visibility & escape
	let seen = !masked && ai.squad.seesPlayer(), nearest = Infinity;
	for (const c of cars) if (c.police && c.block && !c.wrecked && !c.parked && c.ai?.mode === 'idle' && c.pos.distanceTo(player.pos) < 60) ai.squad.getOut(c); // road block: the crew waits behind the car
	for (const c of police) {
		const d = c.pos.distanceTo(player.pos); nearest = Math.min(nearest, d);
		if (d < 55 * (sneak.low ? SIGHT : 1) && !c.parked) {
			if ((c.eyeT = (c.eyeT || 0) - dt) <= 0) { c.eyeT = .2; c.eye = ai.sees(c.pos.x, c.pos.y + 1.3, c.pos.z, player.pos.x, player.pos.y + 1.3, player.pos.z); }
			if (c.eye && !masked) seen = true;
		}
		if (ai.squad.patrol(c, d, c.eye && !masked && d < 55) || masked) continue; // the officers are out of the car (squad.js)
		// officers shoot at a player on foot
		if (!player.dead && !schools?.peace() && !game.truce && !game.ride && c.occ.length && (player.car ? game.wanted >= 3 && d < 32 : game.wanted >= 2 && d < 30 && Math.abs(c.vf) < 3)) { // out of the window, too, while the player drives
			c.shootT = (c.shootT || 1 + rand()) - dt;
			if (c.shootT <= 0) {
				c.shootT = F.wait + rand() * 1.2 + (player.car ? .8 : 0);
				const from = c.pos.clone().add(new V3(0, 1.4, 0));
				tracer(from, player.pos.clone().add(new V3((rand() - .5) * .8, 1.2 + rand() * .4, (rand() - .5) * .8)));
				muzzleFlash(from, player.pos.clone().sub(from).normalize());
				sfxShot('pistol', clamp(1 - d / 60, .2, 1), 'pistol', false, from);
				if (rand() < F.hit * (d < 14 ? 1 : .7)) { if (player.car) player.car.health = Math.max(0, player.car.health - F.dmg * .28 * (player.car.V.armorK || 1)); hurtPlayer(F.dmg * (player.car ? .35 : 1), !player.car, c.pos); }
			}
		}
	}
	if (updateHeli(dt) || armed) seen = true;
	if (!masked) updateRoadblocks();
	if (game.hiding || game.letGo || dive.hidden) seen = false;
	if (seen) { game.lastSeen = game.time; game.scene = null; eyes.sighted(); }
	// police are still on the way: you can't lose a tail that hasn't arrived yet. A glimpse only sets the count back a little, it does not start it over
	const need = loseTime(), coming = game.time < (game.dispatchAt || 0) + 15;
	game.unseen = coming ? 0 : clamp((game.unseen || 0) + (seen ? -dt * 3 : masked ? dt * eyes.FAST : dt), 0, need);
	game.escape = game.unseen / need; game.sighted = seen;
	// out of sight for a while: they comb the streets round the last place anyone saw the player, wider and wider, instead of knowing where the player is
	// a star that somebody phoned in sends them to where it happened, not to where the player is by now
	const at = player.pos, there = coming && game.scene;
	if (seen || coming && !there && !masked) { game.lastAt = { x: at.x, z: at.z }; game.trail = null; }
	else {
		if (there && !game.sceneOn) game.trail = null; game.lastAt = there ? { x: there.x, z: there.z } : game.lastAt || { x: at.x, z: at.z };
		if ((there || masked || game.time - game.lastSeen > 12) && (!game.trail || game.time > game.trail.t)) { const a = rand() * 6.28, R = (30 + Math.min(150, game.unseen * .9)) * (.5 + rand() * .5) * (there ? .15 : 1); game.trail = { x: game.lastAt.x + Math.cos(a) * R, z: game.lastAt.z + Math.sin(a) * R, t: game.time + 11 }; }
		const cam = !masked && !coming && !game.hiding && eyes.spotted(dt); if (cam) { game.lastAt = { x: at.x, z: at.z }; game.trail = { x: at.x, z: at.z, t: game.time + 14 }; toast('📹 CCTV에 잡혔어요 · 경찰이 이쪽으로 와요'); }
	}
	game.sceneOn = !!there;
	if (game.escape >= 1 && !crewJob.hold()) { did('escape', game.wanted); game.wanted = game.heat = game.unseen = game.escape = 0; game.lastSeen = game.time; toast('수배가 전부 해제되었습니다'); }
	game.heat = Math.max(0, game.heat - rise(dt * .02));
}

// ================================================================ effects
function spark(p, v, color) { fxi?.fx.spark(p, v, color); }
function bloodPuff(p, n) { fxi?.fx.blood(p, n); }
const smokeTex = T.glowSprite();
function dust(p, n) {
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x9a948a, transparent: true, opacity: .5, depthWrite: false }));
	s.position.copy(p); s.scale.setScalar(.3); scene.add(s);
	effects.push({ obj: s, vel: n.clone().multiplyScalar(.6), life: .8, max: .8, grow: 1.6, kind: 'smoke' });
}
// fireballs, flames and smoke (fireball.js): one set of puffs for ordinary graphics, another inside ultra
const boomKit = { ground: (x, z) => x > 5000 ? -1e3 : SW.offshore(x, z) > 0 ? SW.WATER_Y : groundY(x, z), offshore: (x, z) => SW.offshore(x, z) > 0 };
let plainPuffs = null;
const puffs = () => ultra?.fire || plainPuffs;
// a blast lights up the street, then flickers down from white to deep orange. The flash itself comes only once when many follow each other
const boomHot = new THREE.Color(0xffdcae), boomDim = new THREE.Color(0xff5a1c);
function boomGlow(p, r) {
	game.boomFlash = game.time - (game.boomAt ?? -9) < .6 ? 0 : 1; game.boomAt = game.time;
	boomLight.position.set(p.x, p.y + 1.5 + r * .3, p.z); boomLight.distance = 30 + r * 5; game.boomMax = game.boomT = .8 + Math.min(r, 20) * .06; game.boomK = 700 + Math.min(r, 20) * 90;
	boomLight.color.copy(boomHot); boomLight.intensity = game.boomK * (1 + game.boomFlash);
}
function smoke(p, col = 0x333333, size = 1, life = 2) {
	puffs()?.smoke(p, col, size, life);
}
const flashTex = T.flashSprite(), _zero = new V3(), FLASH = { shotgun: 1.7, dbshotgun: 2, autoshotgun: 1.6, sniper: 1.9, dmr: 1.6, rifle: 1.35, ak: 1.5, lmg: 1.4, revolver: 1.3, heavy: 1.4, launcher: 1.6 };
// quiet: with a suppressor there is hardly a flash; who: see gunfx.js, only for the player's own gun
function muzzleFlash(p, d, type = 'pistol', quiet = false, who = null) {
	gfx.shot(p, d, type, quiet, who);
	if (!who && type !== 'shotgun' && type !== 'sniper' && p.distanceToSquared(camera.position) < 900) gfx.eject(GP.spec(type) || GP.spec('pistol'), _gp.copy(p).addScaledVector(d, -.3), _gx.set(-d.z, 0, d.x).normalize(), _gy.set(0, 1, 0), _gz.copy(d).negate(), _zero);
	if (quiet) return;
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, color: 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
	s.position.copy(p).addScaledVector(d, .08); s.scale.setScalar((.35 + rand() * .2) * (FLASH[type] || 1)); s.material.rotation = rand() * 6;
	scene.add(s);
	effects.push({ obj: s, vel: new V3(), life: .05, kind: 'flash' });
	flashLight.position.copy(p); flashLight.intensity = 30; game.flashT = .05;
}
// ---------------------------------------------------------------- car explosions
function fireBlob(p, size, life, vel, col = 0xff8a30, soft = false) { // soft: a round glow instead of a jagged flash
	puffs()?.flame(p, size, life, vel);
}
function charCar(c) {
	// charred body (keep the originals so it can be repaired / respawned)
	c.obj.traverse(o => {
		if (!o.isMesh || o.userData.origMat) return;
		o.userData.origMat = o.material;
		const char = m => { m = m.clone(); if (m.color) m.color.multiplyScalar(.1); if (m.emissive) m.emissive.set(0); if ('emissiveIntensity' in m) m.emissiveIntensity = 0; if ('roughness' in m) m.roughness = .95; if ('metalness' in m) m.metalness = .2; if ('clearcoat' in m) m.clearcoat = 0; if ('sheen' in m) m.sheen = 0; if ('envMapIntensity' in m) m.envMapIntensity = .15; if ('specularIntensity' in m) m.specularIntensity = .15; if (m.map && m.color) m.color.setScalar(.08); return m; };
		o.material = Array.isArray(o.material) ? o.material.map(char) : char(o.material);
	});
}
function explodeCar(c, quiet = false) { // quiet: one of very many at once, without its own fireball, noise and chain reaction
	if (c.wrecked) return;
	scare(c.pos, 60, 'blast');
	c.wrecked = true; c.health = 0; c.burn = 14; c.wreckT = 0; c.clearOcc();
	const p = c.pos.clone().add(new V3(0, .9, 0)), L = c.V.L || 4;
	fxi.explode(c);
	// fireball, debris, smoke
	if (!quiet) { puffs().boom(p, clamp(L * 1.15, 4, 7.5));
	boomfx.bits(p, 5, isMobile ? 3 : 6);
	for (let i = 0; i < 40; i++) spark(p, new V3(rand() - .5, .3 + rand(), rand() - .5).multiplyScalar(10 + rand() * 10), i % 2 ? 0xffc070 : 0xffd080);
	boomGlow(p, 5); }
	charCar(c);
	c.throttle = 0; c.hand = true; c.siren = false; c.steer = 0;
	if (c.ai) c.ai.mode = 'idle';
	c.vel.multiplyScalar(.3);
	if (quiet) { if (c.shotByPlayer) crime(2, c); return; }
	// blast: player, pedestrians, other cars (they can chain-explode)
	const dP = Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z);
	const mine = c.shotByPlayer || c === player.car;
	if (player.car === c) { pool.spill('boom'); exitCar(true); player.vel.set((rand() - .5) * 6, 6, (rand() - .5) * 6); hurtPlayer(55); }
	else if (!player.car && dP < 9) { MO.bodyHit(player, null, player.pos.clone().sub(c.pos), 12 * (1 - dP / 10)); if (dP < 7) knockPlayer(2.6); hurtPlayer(80 * (1 - dP / 9), false, null, true); }
	for (const n of npcs) {
		if (n.dead) continue;
		const d = Math.hypot(n.pos.x - c.pos.x, n.pos.z - c.pos.z);
		if (d < 8) { n.hp -= 140 * (1 - d / 8); MO.bodyHit(n, null, n.pos.clone().sub(c.pos), 12 * (1 - d / 9)); if (n.hp > 0) n.fall = Math.max(n.fall, 2.8); if (n.hp <= 0) { n.fallDir = 1; killNPC(n, mine); } else n.flee = 8; }
		else if (d < 40) n.flee = 8;
	}
	for (const o of cars) {
		if (o === c || o.wrecked || ploughs(o)) continue; // 미친운전 is gone before the car it hit blows up
		const d = Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
		if (d < 7) { o.health = Math.max(0, o.health - 75 * (1 - d / 7)); const k = (7 - d) * 1.5 / Math.max(d, .5) * (o.V.plate ? .2 : 1); o.vel.x += (o.pos.x - c.pos.x) * k; o.vel.y += (o.pos.z - c.pos.z) * k; if (mine && o.health <= 0) o.shotByPlayer = true; }
	}
	game.shake = Math.max(game.shake || 0, clamp(1.3 - dP / 35, 0, 1));
	sfxBoom(clamp(1 - dP / 150, .12, 1), p);
	if (c.shotByPlayer || c === player.car) { if (c.police) addWanted(1, 'shoot-police'); else if (!c.owned) crime(2, c); }
}
// ---------------------------------------------------------------- water and soft ground (treads.js)
const rainNow = () => (WX[S.weather]?.rain || 0) > 0 && !game.inside && !halls?.now;
// below ultra the streets get wet and dry the same way ultra's do (ultra/index.js), so puddles stand in the same places
let streetWet = 0;
function updateStreetWet(dt) {
	if (ultra?.on) { treads.puddles(null); return; }
	const rain = Math.min(1.3, WX[S.weather]?.rain || 0), base = lerp(.06, .3, night.value) * (1 - (weather.st.snow || 0));
	streetWet = rain ? Math.min(1, streetWet + dt / 25) : streetWet > base ? Math.max(base, streetWet - dt / 240) : Math.min(base, streetWet + dt / 60);
	treads.puddles(game.inside || SP.inSpace(camera.position.x) || SNOW[0] > .2 ? null : camera.position, streetWet, rain, scene.fog?.color);
}
// the surface of the water a point stands in (sea, lake, flood), or null
function waterAt(x, z, y) {
	if (game.inside || x > 5000) return null;
	const fl = disasters.water; if (fl > -.3 && y < fl && disasters.depth({ x, y, z }) > .03) return fl;
	return y < SW.WATER_Y + .03 && SW.offshore(x, z, y) > 0 ? SW.WATER_Y : null;
}
// standing water on streets and pavements: the puddles ultra draws, or the whole wet street while it rains
function puddleHere(x, z) {
	if (game.inside || x > 5000 || SNOW[0] > .2) return 0;
	const s = surf(x, z); if (s !== SURF.ROAD && s !== SURF.WALK && s !== SURF.BRIDGE) return 0;
	const w = ultra?.on ? ultra.U.uWet.value : streetWet; return w > .05 ? treads.puddleAt(x, z, w) : 0;
}
// what a foot sinks into
function softGround(x, z) {
	if (game.inside || SP.inSpace(x) || x > 5000 || halls?.now) return 'hard';
	const s = surf(x, z); if (s === SURF.PIER || s === SURF.BRIDGE) return 'hard';
	if (SNOW[0] > .35 && (s !== SURF.ROAD || SNOW[0] > .65)) return 'snow';
	const k = groundKind(x, z); if (k === 'gravel') return 'sand';
	return k === 'grass' && rainNow() ? 'soil' : 'hard'; // grass only keeps a print when it is muddy
}
// the player's own steps when the body's feet are not drawn this moment (first person, far camera): splashes and prints still come
function playerSteps(dt) {
	const p = player; if (!treads || !p || p.car || p.swim || game.ride || game.inside || !p.onGround || p.dead) return;
	const v = Math.hypot(p.vel.x, p.vel.z); if (v < .4) { p.stepD = 0; return; }
	if (game.time - (p.hookT ?? -9) < 1.2) return; // the body's feet are reporting their own steps
	p.stepD = (p.stepD || 0) + v * dt; if (p.stepD < .55 + v * .12) return; p.stepD = 0; p.stepSide = -(p.stepSide || 1);
	const yaw = Math.atan2(p.vel.x, p.vel.z), x = p.pos.x + Math.cos(yaw) * .11 * p.stepSide, z = p.pos.z - Math.sin(yaw) * .11 * p.stepSide, y = SW.footY(x, z, p.pos.y + .3);
	if (p.pos.y - y < .4) treads.step(x, y, z, yaw, p.stepSide, v, p.model.userData);
}
// wheels through water: spray thrown back and out, more the deeper and faster
function carSpray(c, vf) {
	const f = c.fwd, dir = Math.sign(vf), o = c.V.L * .36, x = c.pos.x - f.x * o * dir, z = c.pos.z - f.y * o * dir;
	let y = groundY(x, z), deep = false, amt = 1; const fl = disasters.water;
	if (fl > -.3 && disasters.depth({ x, y, z }) > .04) { y = fl; deep = true; }
	else if (puddleHere(x, z) > .35) amt = 1; else if (rainNow() && carSurface(x, z) === TARMAC) amt = .35; else return;
	const w = (c.V.W || 1.8) * .42; treads.wheels(x, y, z, f.x * dir, f.y * dir, f.y * w, -f.x * w, Math.abs(vf), deep, amt);
}
// a bullet that ends in the water: a jet, a crown and rings where it went in
function waterShot(p, d) {
	if (!treads || game.inside || p.x > 5000 || Math.abs(d.y) < .02) return false;
	const fl = disasters.water, top = fl > -.3 && disasters.depth({ x: p.x, y: Math.min(p.y, fl) - .01, z: p.z }) > .03 ? fl : SW.WATER_Y;
	if (p.y > top + .5) return false;
	const t = (top - p.y) / d.y, x = p.x + d.x * t, z = p.z + d.z * t; // back (or on) to where it went through the surface
	if (top === SW.WATER_Y ? !(SW.offshore(x, z) > 0) : waterAt(x, z, top - .05) == null) return false;
	treads.bullet(x, top, z, d); if (camera.position.distanceToSquared(_wp.set(x, top, z)) < 3600) sfxSplash(.12, true);
	return true;
}
const _wp = new V3();
// a house comes down on whoever is in it, on it or right beside it
function crush(b) {
	const under = (p, m = 0) => p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m && p.y < b.h + 3;
	for (const n of npcs) if (!n.dead && !n.boss && under(n.pos)) { n.hp = 0; n.fallDir = 1; killNPC(n, false); }
	for (const o of cars) if (!o.wrecked && !o.V.dev && !o.fly && under(o.pos, -.5)) { o.health = Math.max(0, o.health - (o.V.plate ? 5 : 70)); if (o !== player.car) o.shotByPlayer = false; }
	if (!game.inside && !game.ride && under(player.pos)) { hurtPlayer(player.pos.y > 2.4 ? 25 : 55); if (!player.car) knockPlayer(2.6); }
}
// what an explosion looks and sounds like, also for the ones other players cause
function blastFx(p, r) {
	fxi.blast(p, r);
	puffs().boom(p, r * .7);
	boomfx.bits(p, r);
	for (let i = 0; i < 30; i++) spark(p, new V3(rand() - .5, .3 + rand(), rand() - .5).multiplyScalar(10 + rand() * 14), i % 2 ? 0xffc070 : 0xffd080);
	boomGlow(p, r * .7);
	game.shake = Math.max(game.shake || 0, clamp(1.3 - camera.position.distanceTo(p) / 60, 0, 1));
	sfxBoom(clamp(1 - camera.position.distanceTo(p) / 200, .15, 1), p);
}
// explosion at any point: fireball, damage to people and cars nearby (bombs, missiles)
function blast(p, r = 10, power = 150, mine = false) {
	if (schools?.safe(p)) { if (mine) schools.provoke(); return; }
	if (concert?.safe(p)) return;
	guarded('treads', () => { const w = waterAt(p.x, p.z, Math.min(p.y, SW.WATER_Y) - .01); if (w != null && p.y < w + r * .35 && p.y > w - r * .6) treads.boom(p.x, w, p.z, r); }); // at or just under the water: a column of it
	guarded('blastFx', () => blastFx(p, r)); // a picture that fails must not stop the damage
	living?.vault.blast(p, r, power); living?.robbery.blast(p, r, power);
	let hit = false;
	for (const n of npcs) {
		if (n.dead) continue;
		const d = n.pos.distanceTo(p);
		if (d < r) { n.hp -= power * (1 - d / r); hit = true; MO.bodyHit(n, null, n.pos.clone().sub(p), 12 * (1 - d / (r + 1))); if (n.hp > 0) n.fall = Math.max(n.fall, 2.8); if (n.hp <= 0) { n.fallDir = 1; killNPC(n, mine); } else n.flee = 8; }
		else if (d < r * 4) n.flee = 8;
	}
	for (const o of cars) {
		if (o.wrecked || o === player.car) continue;
		const d = o.pos.distanceTo(p);
		if (d < r) { o.health = Math.max(0, o.health - power * (o.V.boom || 1) * (1 - d / r)); o.shotByPlayer = true; hit = true; const k = (r - d) * 1.2 / Math.max(d, .5) * (o.V.plate ? .2 : 1); o.vel.x += (o.pos.x - p.x) * k; o.vel.y += (o.pos.z - p.z) * k; }
	}
	for (const f of foesNow()) { const d = Math.max(0, f.pos.distanceTo(p) - f.r); if (d < r) hitFoe(f, power * (1 - d / r)); }
	animals?.blast(p, r, power);
	const dP = player.pos.distanceTo(p);
	if (!game.ride && !player.car && dP < r * .7) { MO.bodyHit(player, null, player.pos.clone().sub(p), 12 * (1 - dP / r)); knockPlayer(2.6); }
	if (!game.ride && dP < r * .8) hurtPlayer(power * .6 * (1 - dP / (r * .8)), false, null, true);
	{ const o = player.car; if (o?.V.boom && !o.wrecked && dP < r) o.health = Math.max(0, o.health - power * o.V.boom * (1 - dP / r)); } // V.boom: a car that is weak against explosions, also with its driver in it
	if (game.heli && game.heli.pos.distanceTo(p) < r) { game.heli.hp -= power * (1 - game.heli.pos.distanceTo(p) / r); hit = true; }
	if (mine && online.on) { // bombs and missiles of the player's own aircraft also reach other players
		online.emit({ t: 'boom', p: [p.x, p.y, p.z].map(v => Math.round(v * 10) / 10), r: Math.round(r) });
		for (const o of online.remotes()) { const d = o.pos.distanceTo(p) - (o.air ? 3 : 0); if (d < r && !o.s?.d && !friendly(o)) { online.hit(o, power * .6 * (1 - Math.max(0, d) / r), !!o.car, true); if (shielded(o)) shieldHit(o.pos); else game.hitMark = .2; } }
	}
	scare(p, r * 5, 'blast');
	if (hit) crime(1.5, p);
}
// a straight bullet from any point (aircraft cannon)
function gunRay(o, d, dmg = 40, range = 500) {
	if (schools?.peace()) { schools.provoke(); return; }
	if (concert?.peace()) { concert.refuse(); return; }
	const h = shootRay(o, d, range), end = o.clone().addScaledVector(d, Math.min(h.t, range));
	tracer(o, end);
	if (h.t < range) impact(h, d, dmg);
	scare(o, 60);
}
function updateWreck(c, dt) {
	if (Math.floor(c.wreckT) !== Math.floor(c.wreckT += dt)) charCar(c); // its detailed model may have arrived after the blast
	if (c.burn > 0) {
		c.burn -= dt;
		const near = c.pos.distanceTo(camera.position) < 150;
		if (near && rand() < dt * 16) fireBlob(c.pos.clone().add(new V3((rand() - .5) * (c.V.L || 4) * .5, .8 + rand() * .5, (rand() - .5) * 1.2)), .8 + rand() * 1.2, .5 + rand() * .4, new V3(0, 1.5 + rand(), 0));
		if (near && rand() < dt * 5) smoke(c.pos.clone().add(new V3(0, 1.6, 0)), 0x1b1917, 2.5, 4);
	}
	// once the player is far away, clear the wreck: traffic respawns elsewhere, parked/owned cars come back repaired
	if (c.wreckT > 40 && !c.scene && c.pos.distanceTo(player.pos) > 90 && c !== player.car) {
		if (c.police || c.oneOff || c.V.ems) { c.remove(); return; }
		c.obj.traverse(o => { if (o.userData.origMat) { o.material = o.userData.origMat; delete o.userData.origMat; } });
		fxi.fix(c); c.wrecked = false; c.health = 100; c.damage = 0; c.shotByPlayer = false; c.vel.set(0, 0);
		if (c.ai) { spawnTraffic(c, true); c.driver = 'npc'; c.clearOcc(); c.addOccupants(); }
	}
}
function tracer(a, b) { gfx.streak(a, b, .008, .06); }
function bulletHole(p, n) { fxi?.fx.holes.add(p, n, .1); }
const bloodMat = new THREE.MeshStandardMaterial({ color: 0x3a0504, roughness: .25, transparent: true, opacity: .9, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
// blood spreads slowly from under the chest once the body has come to rest
const bleeding = [];
function updateBlood(dt) {
	for (let i = bleeding.length - 1; i >= 0; i--) {
		const b = bleeding[i]; b.t += dt;
		if (!b.on) {
			if (!b.n.dead) { bleeding.splice(i, 1); continue; }
			const c = MO.restsAt(b.n) || (b.t > 3.5 && [b.n.pos.x, 0, b.n.pos.z]); if (!c) continue;
			if (SW.offshore(c[0], c[2]) > 0) { bleeding.splice(i, 1); continue; } // washed away
			b.on = true; b.t = 0; b.m.visible = true; b.m.position.set(c[0], groundY(c[0], c[2]) + .02, c[2]); b.m.rotation.z = rand() * 6;
		}
		const k = Math.min(1, b.t / 9); b.m.scale.setScalar(.12 + .88 * Math.sqrt(k)); if (k >= 1) bleeding.splice(i, 1);
	}
}
function bloodPool(n) {
	const m = new THREE.Mesh(new THREE.CircleGeometry(.6 + rand() * .3, 20), bloodMat);
	m.rotation.x = -Math.PI / 2; m.visible = false; m.userData.skip = true;
	scene.add(m); decals.push(m); bleeding.push({ m, n, t: 0, on: false });
	if (decals.length > 120) scene.remove(decals.shift());
}
function updateEffects(dt) {
	for (let i = effects.length - 1; i >= 0; i--) {
		const e = effects[i];
		e.life -= dt;
		if (e.life <= 0) { scene.remove(e.obj); e.obj.material.dispose?.(); effects.splice(i, 1); continue; }
		e.vel.y -= (e.g || 0) * dt;
		e.obj.position.addScaledVector(e.vel, dt);
		if (e.kind === 'fire') { const k = 1 - e.life / e.max; e.obj.scale.setScalar(e.size * (.6 + k * .8)); e.obj.material.opacity = 1 - k; }
		if (e.kind === 'smoke') { const k = 1 - e.life / e.max; e.obj.scale.setScalar(.3 + k * e.grow * 2); e.obj.material.opacity = (1 - k) * .45; }
	}
	if (game.flashT > 0) { game.flashT -= dt; if (game.flashT <= 0) flashLight.intensity = 0; }
	if (game.glowT > 0 && !(game.boomT > 0) && (game.glowT -= dt) <= 0) boomLight.intensity = 0;
	if (game.boomT > 0) {
		game.boomT = Math.max(0, game.boomT - dt); const k = game.boomT / game.boomMax;
		boomLight.color.lerpColors(boomDim, boomHot, k ** 3); boomLight.intensity = (k * k * (.75 + .25 * Math.sin(game.time * 43) * Math.sin(game.time * 29)) + (k > .9 ? game.boomFlash : 0)) * game.boomK;
		if (!game.boomT) boomLight.distance = 45;
	}
	resolveFxLight();
	bullets.update(dt); gfx.update(dt); plainPuffs.update(dt, camera); boomfx.update(dt); treads.update(dt); guarded('puddles', () => updateStreetWet(dt)); fxi.late(dt);
}

// ================================================================ camera
const camState = { pos: new V3(), carYawOff: 0, shake: 0 };
// ---------------------------------------------------------------- phone drone
function startDrone() {
	if (game.drone) return;
	const p = player.car ? player.car.pos : player.pos;
	game.drone = { pos: new V3(p.x, p.y + 3, p.z), yaw: player.car ? player.car.a : player.camYaw, pitch: -.5, bat: 90, home: p.clone() };
	if (player.car) { player.car.throttle = 0; player.car.hand = true; player.car.ap = null; }
	toast('드론 비행 · 이동: 조이스틱/WASD · 상승: 점프 · 하강: 조준/C · 복귀: 탑승/F');
}
function endDrone() { if (!game.drone) return; game.drone = null; camState.snap = true; toast('드론 복귀'); }
function updateDrone(dt) {
	if (game.drone.race) { trips.fpv.fly(dt); showPrompt(game.drone ? '<kbd>F</kbd> 그만두기 · <kbd>R</kbd> 되돌리기' : ''); return; } // a race (fpv.js)
	const d = game.drone, sens = .0022 * S.sens;
	if (mouse.locked || mouse.noLock || mouse.pad) { d.yaw -= mouse.dx * sens; d.pitch = clamp(d.pitch - mouse.dy * sens, -1.4, .6); }
	mouse.dx = mouse.dy = 0;
	let mx = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), mz = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
	if (touchState.stickId != null) { mx = touchState.mx; mz = -touchState.my; }
	const up = (keys.has(' ') ? 1 : 0) - (keys.has('c') || mouse.right || keys.has('aim') ? 1 : 0);
	const sp = d.dev ? (keys.has('shift') ? 90 : 35) : 18, f = new V3(Math.sin(d.yaw), 0, Math.cos(d.yaw)), r = new V3(-Math.cos(d.yaw), 0, Math.sin(d.yaw));
	d.pos.addScaledVector(f, mz * sp * dt).addScaledVector(r, mx * sp * dt); d.pos.y += up * 10 * dt;
	d.pos.y = clamp(d.pos.y, groundY(d.pos.x, d.pos.z) + (d.dev ? .3 : 1.5), d.dev ? 900 : Math.max(160, groundY(d.pos.x, d.pos.z) + 160));
	const off = new V3(d.pos.x - d.home.x, 0, d.pos.z - d.home.z);
	if (!d.dev && off.length() > 300) { off.setLength(300); d.pos.x = d.home.x + off.x; d.pos.z = d.home.z + off.z; }
	if (!d.dev) d.bat -= dt;
	if (d.bat <= 0 || pressed.has('f') || pressed.has('t')) {
		pressed.delete('t'); pressed.delete('f');
		if (d.dev && !player.car) { player.pos.set(d.pos.x, groundY(d.pos.x, d.pos.z) + .1, d.pos.z); player.vel?.set(0, 0, 0); toast('자유 비행 종료 · 그 자리로 이동'); }
		endDrone(); return;
	}
	camera.position.copy(d.pos);
	camera.quaternion.setFromEuler(new THREE.Euler(d.pitch, d.yaw + Math.PI, 0, 'YXZ'));
	if (d.dev) { game.objOverride = `<b>자유 비행 (개발자)</b>F로 그 위치에 내리기 · 고도 ${Math.round(d.pos.y)}m`; return; }
	game.objOverride = `<b>드론</b>배터리 ${Math.ceil(d.bat)}초 · 고도 ${Math.round(d.pos.y)}m · 거리 ${Math.round(off.length())}m`;
}
function updateCamera(dt) {
	const p = player;
	if (game.drone) return;
	if (game.ride) {
		if ((mouse.locked || mouse.noLock || mouse.pad) && !photo.active) camState.carYawOff -= mouse.dx * .0022 * S.sens;
		mouse.dx = mouse.dy = 0;
		if (performance.now() - mouse.lastMove > 1500) camState.carYawOff *= Math.exp(-2 * dt);
		craft.camera(dt, camState.carYawOff, camState.snap); camState.snap = false; return;
	}
	const sens = .0022 * S.sens * (p.aim > .5 ? (mouse.right && weapon().zoom ? weapon().zoom * .8 : .6) : 1);
	if ((mouse.locked || mouse.noLock || mouse.pad) && !photo.active) {
		if (veh() && S.view === 'third') camState.carYawOff -= mouse.dx * sens;
		else if (veh()) { const m = p.car ? 1.9 : 2.8; camState.carYawOff = clamp(camState.carYawOff - mouse.dx * sens, -m, m); } // a passenger can turn right round
		else p.camYaw -= mouse.dx * sens;
		p.camPitch = clamp(p.camPitch - mouse.dy * sens, -1.35, 1.35);
		tut.look += Math.abs(mouse.dx * sens) + Math.abs(mouse.dy * sens);
	}
	mouse.dx = mouse.dy = 0;
	const shake = (game.shake || 0);
	game.shake = Math.max(0, shake - dt * 2);
	const sh = new V3((rand() - .5), (rand() - .5), (rand() - .5)).multiplyScalar(shake * .15);
	if (veh() && !speedFx.off) sh.add(speedFx.jolt);
	const cam0 = veh() && !veh().V.dev, targetFov = S.fov * (p.aim > .5 && !p.car ? (mouse.right && weapon().zoom && !p.hands?.R ? weapon().zoom * (S.view === 'first' ? 1 : 1.6) : .78) : 1) * (cam0 ? speedFx.off ? 1 : speedFx.fov() : veh() ? 1 + Math.min(.4, Math.abs(veh().vf) / 600) : astra.flying ? 1 + Math.min(.2, astra.speed / 430) + Math.min(.16, astra.speed / 9000) : 1);
	camera.fov = lerp(camera.fov, Math.min(118, targetFov), 1 - Math.exp(-10 * dt)); camera.updateProjectionMatrix();

	if (veh()) {
		const c = veh(), u = c.obj.userData;
		if (performance.now() - mouse.lastMove > 1500 && S.view === 'third') { camState.carYawOff *= Math.exp(-2 * dt); p.camPitch = lerp(p.camPitch, -.18, 1 - Math.exp(-2 * dt)); }
		if (p.car === c && skyCar.wants(c)) { skyCar.look(c, dt, camState, p.camPitch, S.view, sh); return; }
		if (S.view === 'first') {
			c.obj.updateWorldMatrix(true, true);
			const eye = new V3(...(p.car ? u.eye : pool.eye())).applyMatrix4(u.body.matrixWorld);
			camera.position.copy(eye).add(sh);
			const yaw = c.a + camState.carYawOff, pitch = clamp(p.camPitch, -.6, .5) - (c.pitch || 0) * .6 + (c.wh || 0) * .5;
			camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw + Math.PI, -(c.roll || 0) * (c.V.light ? 1 : c.V.bike ? .7 : .5), 'YXZ'));
			c.obj.visible = true;
		} else {
			camState.slide = lerp(camState.slide || 0, (c.real || c.V.dev) && c.vf > 3 ? clamp(c.slip, -.9, .9) * .55 : 0, 1 - Math.exp(-4 * dt)); // in a slide one looks where the car is going, not where it points
			const yaw = c.a - camState.slide + camState.carYawOff + speedFx.turn() + (c.vf < -1 ? Math.PI : 0);
			const dist = c.V.bike ? 4.4 : c.V.L > 5.8 ? 8.6 : (c.V.model || c.type) === 'pickup' ? 7.6 : 6.6, far = tow.back(c), height = (c.V.bike ? 1.7 : c.V.H > 2.2 ? 2.7 : 2.1) + far * .09 - (c.V.dev ? 0 : speedFx.low()), lag = c.V.dev ? null : speedFx.lag(c.vel.length());
			const pitch = clamp(p.camPitch, -.8, .6);
			const piv = c.pos.clone().add(new V3(0, height * .7, 0));
			const back = new V3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + .25, -Math.cos(yaw) * Math.cos(pitch)).normalize();
			let want = piv.clone().addScaledVector(back, dist + far);
			const d = ghost() ? dist + far : raySolids(piv, back, dist + far);
			if (d < dist + far) want = piv.clone().addScaledVector(back, Math.max(1.2, d - .3));
			if (c.V.dev && !camState.snap) { const v = Math.hypot(c.vel.x, c.vel.y), k = Math.max(0, 1 - 40 / Math.max(v, 1)) * dt; camState.pos.x += c.vel.x * k; camState.pos.z += c.vel.y * k; } // else it would be left far behind
			if (lag !== null && !camState.snap && c.vel.length() > 9) { const v = c.vel.length(), k = Math.max(0, 1 - lag * 9 / v) * dt; camState.pos.x += c.vel.x * k; camState.pos.z += c.vel.y * k; if (c.aloft) camState.pos.y += c.lift.vy * .6 * dt; } // at speed it would fall far behind, and what is far away seems slow
			if (camState.snap && camState.pos.distanceTo(want) > 30) camState.pos.copy(want); // a long way off: no flight across the empty sea
			camState.pos.lerp(want, 1 - Math.exp(-(camState.snap ? 100 : 9) * dt)); camState.snap = false;
			camera.position.copy(camState.pos).add(sh);
			camera.lookAt(piv.clone().add(new V3(0, .4, 0))); if (!c.V.dev) camera.rotateZ(speedFx.roll(c));
		}
		return;
	}
	const yaw = p.camYaw + (S.view === 'third' ? talk.turn(dt) : 0), pitch = p.camPitch;
	const look = new V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
	if (S.view === 'first' && game.seat?.on && game.seat.r.eye) { // at the window of the airliner: the picture leans with it
		const { r, st } = game.seat; camera.position.copy(r.eye(st)); camera.up.copy(r.up(st)); camera.lookAt(camera.position.clone().add(look)); camera.up.set(0, 1, 0); camState.pos.copy(camera.position);
	} else if (S.view === 'first' && astra.flying) { // from inside the helmet, wherever the body lies
		camera.position.copy(p.pos).add(sh); camera.position.y += 1.5; camera.lookAt(camera.position.clone().add(look)); camState.pos.copy(camera.position);
	} else if (S.view === 'first') {
		p.model.updateWorldMatrix(true, true);
		const ey = MO.eyes(p.model), eye = ey === undefined ? new V3().setFromMatrixPosition(p.model.userData.head.matrixWorld).add(new V3(0, .06, 0)) : p.pos.clone().add(new V3(0, p.fall > 0 || p.dead || boarding.busy ? ey : 1.66 + clamp(ey - 1.64, -.7, .1) * .35, 0)); if (sneak.k && ey !== undefined && !(p.fall > 0 || p.dead)) eye.y = p.pos.y + lerp(eye.y - p.pos.y, Math.max(.9, ey), sneak.k); eye.addScaledVector(new V3(Math.sin(yaw), 0, Math.cos(yaw)), .12);
		if (p.swim) { const a = MO.headAhead(p.model); eye.x += Math.sin(p.yaw) * a; eye.z += Math.cos(p.yaw) * a; }
		if (!sneak.k) eye.y -= cover.dip * .8; if (street.on && ey !== undefined) eye.y = p.pos.y + Math.max(.7, ey); camera.position.copy(eye).add(sh);
		camera.lookAt(eye.clone().add(look)); if (cover.lean || street.roll) camera.rotateZ(cover.lean + street.roll * 1.3);
		camState.pos.copy(camera.position);
	} else {
		const aim = p.aim;
		const piv = p.pos.clone().add(new V3(0, 1.55 - Math.max(.5 * sneak.k, cover.dip) - (camState.dip = lerp(camState.dip || 0, street.dip, 1 - Math.exp(-7 * dt))), 0));
		const right = new V3(-Math.cos(yaw), 0, Math.sin(yaw));
		const chute = craft?.eject.open, shoulder = game.fight ? 1 : chute || living?.workout.on || game.seat?.r.mid ? 0 : lerp(.45, .7, aim), dist = game.fight ? 3 : chute ? 12 : game.seat?.on ? game.seat.r.cam || 5 : game.fair ? game.fair.cam : living?.workout.on ? living.workout.now.K.cam : lerp(3.4, 2.1, aim); // far enough back to see the parachute
		if (chute) piv.y += 2.4; if (living?.workout.on) piv.y -= [.75, .35, .3][living.workout.now.k]; if (game.seat?.on) piv.y += game.seat.r.rise || 0; const fast = astra.flying ? astra.speed : 0, far = astra.flying ? 1.2 + Math.min(1.8, fast * .022) + Math.min(2.4, fast * .002) : gestures?.wide || 0; camState.far = lerp(camState.far || 0, far, 1 - Math.exp(-3 * dt));
		const pivS = piv.clone().addScaledVector(right, shoulder * cover.shoulder);
		const back = look.clone().negate();
		const reach = dist + camState.far, d = trains?.on ? trains.ray(pivS, back, reach) : living?.workout.on ? living.workout.clear(pivS, back, reach) + .25 : game.seat?.on || ghost() ? reach + .25 : raySolids(pivS, back, reach);
		const want = pivS.clone().addScaledVector(back, Math.max(.4, Math.min(reach, d - .25))); if (fast > 15) camState.pos.addScaledVector(p.vel, dt * (astra?.pace() || 1) * (fast > 90 ? 1 - .15 * 90 / fast : .85)); // else it would trail behind
		if (camState.snap && camState.pos.distanceTo(want) > 30) camState.pos.copy(want); // a long way off: no flight across the empty sea
		camState.pos.lerp(want, 1 - Math.exp(-(camState.snap ? 100 : 25) * dt)); camState.snap = false;
		camera.position.copy(camState.pos).add(sh);
		camera.lookAt(camState.pos.clone().add(look)); if (street.roll) camera.rotateZ(street.roll);
	}
}
function updateViewModel(dt) {
	const vm = player.vm, w = weapon();
	const show = S.view === 'first' && !veh() && w.base !== 'fist' && !photo.active && !player.dead && !player.swim;
	vm.group.visible = show;
	if (!show) return;
	for (const t in vm.guns) vm.guns[t].visible = t === w.type && !handEmpty();
	const H = player.hands, o = H.o, act = !!GP.spec(w.type);
	const ads = mouse.right && !isMelee(w) && !(act && o.reload) ? 1 : 0;
	vm.ads = lerp(vm.ads || 0, ads, 1 - Math.exp(-14 * dt));
	vm.kick = Math.max(0, vm.kick - dt * 9);
	const bob = player.k * (player.run > .5 ? 1.8 : 1);
	vm.bob += dt * (6 + player.run * 4) * Math.min(1, player.k + .05);
	const bx = Math.sin(vm.bob) * .012 * bob * (1 - vm.ads * .8), by = Math.abs(Math.cos(vm.bob)) * .01 * bob * (1 - vm.ads * .8);
	const g = vm.guns[w.type];
	const sightY = g.userData.sight;
	const hip = new V3(.17, -.17, -.42), adsPos = new V3(0, -sightY, -.32);
	const pos = hip.lerp(adsPos, vm.ads), kick = vm.kick * vm.kick * (3 - 2 * vm.kick) * fxi.recoil.k; // heavy guns jump further
	const low = act ? 0 : player.reload > 0 ? 1 : 0, q = act ? 1 - vm.ads * .75 : 0; // aiming down the sights the action is worked with less movement
	vm.group.position.set(pos.x + bx + o.x * q, pos.y + by - low * .12 + o.y * q, pos.z + kick * .05 + o.z * q);
	vm.group.rotation.set(kick * .1 * (1 - vm.ads * .6) + low * .5 + o.pitch * q, Math.PI + o.yaw * q - kick * fxi.recoil.side * .018, kick * fxi.recoil.side * .05 + o.roll * q);
	g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
	const two = !MD.oneHanded(w.base), throwing = w.base === 'throw';
	if (w.base === 'melee') {
		// held blade-up, swung down-and-across on attack
		const sw = Math.sin(player.punch * Math.PI);
		vm.group.position.set(.24 + bx - sw * .16, -.3 + by + sw * .06, -.42);
		vm.group.rotation.set(1.05 - sw * 1.7, Math.PI + .35 + sw * .45, .25 - sw * .5);
	}
	if (w.base === 'throw') { const sw = Math.sin(player.punch * Math.PI); vm.group.position.set(.2 + bx - sw * .08, -.2 + by + sw * .14, -.4 - sw * .2); vm.group.rotation.set(.15 - sw * .8, Math.PI, 0); }
	// ---- hands: the right one on the grip, or at the bolt; the left one wherever the timeline has it
	vm.group.updateMatrix(); const inv = _vi.copy(vm.group.matrix).invert(), eR = _e1.set(.3, -.42, .1).applyMatrix4(inv), eL = _e2.set(-.2, -.46, .02).applyMatrix4(inv);
	const G = GP.spec(w.type), gr = throwing ? _hr.set(0, -.01, 0) : w.base === 'melee' ? _hr.set(0, 0, -.02) : _hr.set(0, -.045, w.type === 'pistol' ? -.045 : -.05);
	if (o.right > 0 && G?.bolt) { const bz = G.bolt[2] - o.slide * G.stroke, up = o.boltUp; gr.lerp(_e3.set(G.bolt[0] - .005, G.bolt[1] + up * .045, bz), o.right); }
	if (o.right > 0 && g.userData.knob) { gr.copy(_hr2.set(0, -.045, -.05)).lerp(_e3.copy(g.userData.knob).add(_e4.set(-.004, o.boltUp * .04, -o.slide * G.stroke)), o.right); }
	// the arms of the player's own body when it is loaded (same sleeves and skin as in third person), else the drawn ones
	let A = null; if (!vm.armsErr) try { A = FA.armsFor(player.model.userData.rig); if (A) FA.place(A.r, [gr.x, gr.y, gr.z], w.base === 'melee' ? _qm : GRIP.right, _e5.set(.19, -.25, .12).applyMatrix4(inv), eR, 1, FP_ALIGN); } catch (e) { A = null; vm.armsErr = true; console.error('fp arms', e); } // a broken body falls back to the drawn arms for good
	if (vm.fpA !== A) { vm.fpA?.group.removeFromParent(); vm.fpA = A; if (A) vm.group.add(A.group); }
	const qR = w.base === 'melee' ? _qm : GRIP.right, sL = _e6.set(-.19, -.25, .12).applyMatrix4(inv);
	vm.armR.visible = !A; if (!A) placeArm(vm.armR, [gr.x, gr.y, gr.z], qR, eR);
	vm.armL.visible = act && !A; if (A) A.l.root.visible = act; for (const k in vm.armL.userData.held) vm.armL.userData.held[k].visible = false;
	if (act) {
		const qL = two ? GRIP.fore : o.reload ? _qh.copy(GRIP.cup).slerp(GRIP.fore, Math.min(1, o.busy)) : GRIP.cup;
		if (A) FA.place(A.l, [o.hx, o.hy, o.hz], qL, sL, eL, two ? 1 : o.reload ? .7 : .8); else placeArm(vm.armL, [o.hx, o.hy, o.hz], qL, eL);
		const it = vm.armL.userData.held[o.held]; if (it) { it.visible = true; it.position.set(o.hx, o.hy, o.hz); }
		GP.move(g, w.type, o, { kick: H.kick, spin: H.spin, empty: S.ammo[player.weapon].mag <= 0 });
	}
}
const FP_ALIGN = { align: .26 }; // the gun hand's forearm runs in line with the hand, 15° below it, instead of bending the wrist up to 50-80° (fparms.js)
const _vi = new THREE.Matrix4(), _e1 = new V3(), _e2 = new V3(), _e5 = new V3(), _e6 = new V3(), _e3 = new V3(), _e4 = new V3(), _hr2 = new V3(), _hr = new V3(), _qh = new THREE.Quaternion(), _qm = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.5));

// ================================================================ interactions, jobs, shops
// the car somebody came with, for the counters of garages and filling stations (services.js)
function refuel(c, cost) { S.cash -= cost; c.fuel = tankSize(c); c.dryWarn = c.lowWarn = false; if (c.ownIdx != null) (S.carFuel ||= {})[c.ownIdx] = c.fuel; }
function carCare(what) {
	const c = game.lastCar, at = game.inside?.back || player.pos, ok = c && cars.includes(c) && !c.wrecked && !c.V.light && Math.hypot(c.pos.x - at.x, c.pos.z - at.z) < 60;
	if (what === 'worn') return !!ok && (c.health < 100 || fxi.isWorn(c)); if (what === 'price') { const need = ok ? tankSize(c) - carFuel(c) : 0; return need > .5 ? Math.ceil(need * FUEL_PRICE) : 0; }
	if (ok && what === 'fix') { c.health = 100; c.damage = 0; fxi.fix(c); } if (ok && what === 'fuel') refuel(c, 0);
}
function interactions(dt) {
	let prompt = '', cp;
	const p = player, kerb = p.car && !p.car.V.light && Math.abs(p.car.vf) < 2 && SE.inSeoul(p.car.pos.x, p.car.pos.z) ? seoul?.driveIn(p.car.pos, 14) : null; // a garage, a filling station or a car dealer of Seoul next to the car
	const near = (poi, r = 3.2) => poi && Math.hypot(poi.x - p.pos.x, poi.z - p.pos.z) < r;
	if (p.car) {
		const tp = theft.seat(p.car, dt); if (!p.car) { showPrompt(''); return; }
		if (tp) prompt = tp.text || '';
		else if (p.car.V.light) prompt = '';
		else if ((near(world.pois.garage, 9) || kerb?.s === GARAGE) && p.car.ownIdx != null) { prompt = `<kbd>R</kbd> 정비소 · 개조·도색·수리 · <kbd>F</kbd> 하차`; if (pressed.has('r')) openShop('tune'); }
		else if ((near(world.pois.garage, 9) || kerb?.s === GARAGE) && (p.car.health < 100 || fxi.isWorn(p.car))) { prompt = `<kbd>R</kbd> 차량 수리 $150 (개조는 내 차만) · <kbd>F</kbd> 하차`; if (pressed.has('r')) { if (S.cash >= 150) { S.cash -= 150; p.car.health = 100; p.car.damage = 0; fxi.fix(p.car); toast('수리 완료'); } else toast('현금이 부족합니다'); } }
		else if (kerb?.s === GARAGE) prompt = '정비소 · 고칠 곳이 없어요 (개조는 내 차만) · <kbd>F</kbd> 하차';
		else if (kerb?.s === DEALER) { prompt = '<kbd>R</kbd> 응애 모터스 · 차량 구매 · <kbd>F</kbd> 하차'; if (pressed.has('r')) openShop('cars'); }
		else if ((cp = tow.seat())) prompt = cp;
		else prompt = trips?.prompt() || '';
		if (tp?.out || pressed.has('f') && !tp?.f) exitCar();
	} else if (pool.cab) prompt = pool.prompt();
	else {
		const c = nearestCar();
		if (street.on) { showPrompt(street.holdPrompt()); return; } if (game.seat) { showPrompt(outings.prompt()); return; } if (trains?.on) { showPrompt(trains.prompt()); return; }
		if (game.fair) { showPrompt(trips.prompt()); return; }
		if (theft.busy) { showPrompt(theft.working()); return; } if (ctl.shove) { showPrompt(ctl.prompt()); return; }
		if (game.hiding) { prompt = updateHiding(dt); }
		else if (trips?.kayak.beside()) prompt = trips.kayak.prompt();
		else if (dive.can(p)) prompt = dive.prompt(p);
		else if ((cp = stickup.prompt())) { showPrompt(cp + sneak.also()); return; }
		else if (!modes.live && (cp = sneak.prompt())) { showPrompt(cp); return; }
		else if (!modes.live && (cp = talk.prompt()) != null) prompt = cp; // in the middle of a conversation
		else if (p.pos.y > groundY(p.pos.x, p.pos.z) + 2.4) prompt = living.roofPrompt(); // on a roof: nothing on the street is in reach
		else if (game.wanted && hideSpots().some(hs => near(hs, 4))) { prompt = '<kbd>F</kbd> 은신처에 숨기 (경찰 눈을 피해 수배 빨리 풀기)'; if (pressed.has('f')) { if (cars.some(k => k.police && k.pos.distanceTo(player.pos) < 25) || (game.heli && game.heli.pos.distanceTo(player.pos) < 60)) toast('경찰이 너무 가까워요'); else { game.hiding = true; toast('은신처에 숨었습니다'); } } }
		else if (!modes.live && (cp = social.prompt()) != null) prompt = cp; // in front of a live stream
		else if (!modes.live && (cp = theft.prompt())) prompt = cp;
		else if (!modes.live && (cp = biz.prompt(near))) prompt = cp;
		else if (!modes.live && (cp = buses?.prompt(p))) prompt = cp;
		else if (near(world.pois.dealer)) { prompt = '<kbd>F</kbd> HARBOR MOTORS · 차량 구매'; if (pressed.has('f')) openShop('cars'); }
		else if (near(world.pois.gunshop)) { prompt = '<kbd>F</kbd> 총포사 · 무기·탄약·파츠'; if (pressed.has('f')) openShop('guns'); }
		else if (near(world.pois.work)) { prompt = game.heist ? '불법 의뢰를 먼저 끝내세요' : game.job ? '배달 중 · 주황색 표시로 이동' : '<kbd>F</kbd> 배달 일 받기'; if (pressed.has('f') && !game.job && !game.heist) startJob(); }
		else if (living && !modes.live && (cp = living.homePrompt(near))) prompt = cp;
		else if (near(world.pois.crime)) { prompt = game.heist ? `진행 중 · ${game.heist.title}` : game.job ? '배달을 먼저 끝내세요' : '<kbd>F</kbd> 뒷골목 브로커 · 불법 의뢰'; if (pressed.has('f') && !game.heist && !game.job) openShop('crime'); }
		else if (world.stores.some(st => near(st))) { prompt = '<kbd>F</kbd> 편의점 · 응애24'; if (pressed.has('f')) openShop('store'); }
		else if (near(world.pois.rangeLine, 4) && !game.rangeCh) { prompt = `<kbd>R</kbd> 사격 챌린지 30초 (최고 ${S.rangeBest || 0}발)`; if (pressed.has('r')) fun.startRange(); }
		else if (near(world.pois.arcade)) { prompt = '<kbd>F</kbd> 오락실 · 볼링 & 스크린 골프'; if (pressed.has('f')) openShop('arcade'); }
		else if (world.clothesShops.some(q => near(q))) { prompt = '<kbd>F</kbd> 옷가게 · 캐릭터·옷 바꾸기'; if (pressed.has('f')) openShop('clothes'); }
		else if (near(world.pois.barber)) { prompt = '<kbd>F</kbd> 바버샵 · 미용실 & 타투'; if (pressed.has('f')) openShop('barber'); }
		else if (near(world.pois.realty)) { prompt = '<kbd>F</kbd> 하버 부동산 · 집·차고 구매'; if (pressed.has('f')) openShop('homes'); }
		else if (trips && !modes.live && (cp = trips.prompt())) prompt = cp;
		else if ((cp = tow.foot())) prompt = cp;
		else if (craft && (cp = craft.prompt())) prompt = cp;
		else if (living && !modes.live && (cp = outings.prompt() || living.prompt(near))) prompt = cp;
		else if (!c && (cp = schools.prompt() || campus?.prompt())) prompt = cp;
		else if (stations && !c && (cp = stations.prompt())) prompt = cp;
		else if (!modes.live && !c && (cp = concert.prompt())) prompt = cp;
		else if (!modes.live && !c && (cp = bosing.prompt())) prompt = cp;
		else if (halls && !modes.live && !c && (cp = halls.prompt(p))) { prompt = `<kbd>F</kbd> ${cp.kind === 'estate' ? cp.label + (S.houses?.includes('e_' + cp.id) ? ' · 내 집으로 올라가기' : ' · 입주 상담 받기') : cp.label}`; if (pressed.has('f')) { if (cp.kind === 'lift') { const [x, z] = SE.fromHall(cp.h, cp.to[0], cp.to[2]); p.pos.set(x, cp.h.y + cp.to[1], z); p.vel?.set(0, 0, 0); sfxTone(990, .25, 'sine', .08); setTimeout(() => sfxTone(780, .35, 'sine', .08), 260); } else if (cp.kind === 'estate') { const q = EST.estate(cp.id); if (S.houses?.includes('e_' + q.id)) EST.open(living.home, q); else openShop('estate:' + q.id); } else if (cp.kind === 'hangar') { hangarAt = null; openShop('air'); } else if (cp.kind === 'locker') { sfxTone(420, .1, 'square', .04); toast(['비어 있는 보관함이에요', '우산이 하나 들어 있어요. 누가 두고 갔나 봐요', '잠겨 있어요'][(rand() * 3) | 0]); } else if (cp.kind === 'map') { uiOpen = 'map'; document.exitPointerLock?.(); $('bigmap').hidden = false; drawBigMap(); } else openShop(cp.kind === 'clothes' ? 'clothes' : cp.kind === 'store' ? 'store' : 'hall:' + cp.kind); } }
		else if (!modes.live && (cp = animals?.prompt(pressed))) prompt = cp;
		else if (cp = pool.prompt()) prompt = cp;
		else if (c && !modes.live && !boarding.walking && (cp = talk.offer(c)) != null) prompt = cp; // looking at somebody, not at the car
		else if (c && c.wrecked) prompt = `${c.V.name} · 완전히 부서졌습니다`;
		else if (c && theft.mine(c)) prompt = theft.foot(c);
		else if (c) {
			prompt = boarding.walking ? '문으로 가는 중 · <kbd>F</kbd> 그만두기' : `<kbd>F</kbd> ${c.police ? '경찰차 탈취' : c.owned || !c.driver ? '탑승' : c.V.light ? '빼앗기' : '차량 탈취'} · ${c.V.name}${c.shared && !c.driver ? ' (공유 · 무료)' : ''}`;
			if (arms.near(c) && !boarding.busy) { prompt += ' · <kbd>R</kbd> 트렁크 열기'; if (pressed.has('r')) { player.reload = 0; arms.lift(c); return; } }
			prompt += ctl.hint();
			if (pressed.has('f')) enterCar(c);
		}
		if (game.inside || game.fishing || game.farming) return; // just walked through a door, cast a line or took up the hoe
		if (!p.car && !uiOpen && !game.hiding && !modes.live) prompt = living.enterPrompt(prompt);
		if (!prompt && !c && !uiOpen && !modes.live && !talk.on && (cp = talk.offer()) != null) prompt = cp;
		if (!prompt && !c && !p.car && !uiOpen && !modes.live) prompt = animals?.bugs.prompt(pressed) || prompt;
		if (game.inside) return;
	}
	// job delivery
	if (game.job) {
		const t = game.job.target;
		const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z);
		if (d < (p.car ? 6 : 3)) {
			const pay = game.job.pay;
			S.cash += pay; did('deliver'); toast(`배달 완료! +${fmt(pay)}`); sfxTone(880, .15, 'sine', .12); sfxTone(1320, .2, 'sine', .1);
			game.job = null; jobMarker.group.visible = false; save();
		}
	}
	if (game.heist) { const hp = updateHeist(dt); if (hp) prompt = hp; }
	if (game.gig) { const gp = updateGig(dt); if (gp) prompt = gp; }
	{ const ep = updateEvents(dt); if (ep) prompt = ep; }
	if (game.storyTxt) prompt = game.storyTxt;
	prompt ||= biz.hint();
	if (!p.car) prompt ||= stickup.hint() || (pool.cab ? '' : cover.hint() || street.prompt(dt));
	// gas station: refuel while stopped under the canopy
	if (p.car && !p.car.V.light && Math.abs(p.car.vf) < 1) for (const g of kerb?.s === FUEL ? [kerb] : gasStations()) if (Math.hypot(g.x - p.car.pos.x, g.z - p.car.pos.z) < 14) {
		const c = p.car, need = tankSize(c) - carFuel(c), cost = Math.ceil(need * FUEL_PRICE);
		if (need > .5) { prompt = `<kbd>R</kbd> 주유 ${need.toFixed(0)}L · ${fmt(cost)}`; if (pressed.has('r')) { if (S.cash >= cost) { refuel(c, cost); toast(`주유 완료 · ${fmt(cost)}`); sfxTone(500, .2, 'sine', .06); } else toast('현금이 부족합니다'); } }
		else prompt = '연료 가득';
		break;
	}
	if (game.modePrompt) prompt = game.modePrompt;
	showPrompt(prompt);
}
// the word on the button for what the hint offers: its verb (앉기, 종 치기, 타기), else just 이용하기
function actWord(prompt) {
	const m = /<kbd>F<\/kbd>\s*([^·<(]+)/.exec(prompt || ''); if (!m) return '탑승'; const t = m[1].replace(/\$[\d,.]+|[^가-힣 ]/g, ' ').trim(), w = t.split(/\s+/), v = w.at(-1); if (/탑승|운전|탈취/.test(t)) return '탑승';
	return !/.기$/.test(v) || /권총|비행기$|무기$/.test(v) ? '이용하기' : w.length > 1 && (w.at(-2) + v).length < 6 && !/타기$/.test(v) ? `${w.at(-2)} ${v}` : v;
}
function showPrompt(prompt) {
	showPrompt.asked = !!prompt && /<kbd>F<\/kbd>/.test(prompt);
	const el = $('prompt');
	if (prompt) { STILL.html(el, hint(prompt)); el.hidden = isTouch && !mouse.pad && (!!game.fair || !!game.drone?.race); } else el.hidden = true; // at the fair the button alone says it, the middle of a phone's screen is for aiming
	// phones: an R-action in the prompt (정비소, 수리 ...) gets its own big on-screen button, also while driving
	const fb = showPrompt.f ||= document.querySelector('#pad [data-key="f"]'), fl = /<kbd>F<\/kbd>[^·]*(들어가기|나가기|올라가기|내려가기|체포|일으키기|내리기|그만하기|그만두기|스카이다이빙|범퍼카|사격장|농구|망치|잠입|금고 뚫기|밭 갈기|씨 뿌리기|물 주기|잡초 뽑기|수확하기|밭 열기|농장 가게|문 따기|신호 복사|암호 풀기|전선 잇기)/.exec(prompt || '');
	const m0 = showPrompt.asked, ft = !fl ? actWord(prompt) : { 들어가기: '입장', 나가기: '나가기', 올라가기: '올라가기', 내려가기: '내려가기', 체포: '체포', 일으키기: '일으키기', 내리기: '내리기', 그만하기: '그만', 그만두기: '그만', '금고 뚫기': '뚫기', 스카이다이빙: '뛰어내리기', '밭 갈기': '밭 갈기', '씨 뿌리기': '씨 뿌리기', '물 주기': '물 주기', '잡초 뽑기': '잡초 뽑기', 수확하기: '수확', '밭 열기': '밭 열기', '농장 가게': '가게', '문 따기': '문 따기', '신호 복사': '신호 복사', '암호 풀기': '암호 풀기', '전선 잇기': '잇기' }[fl[1]] || '시작'; const fw = !m0 && game.ride ? '내리기' : !fl && player.car ? bailSpeed(player.car) ? '뛰어내리기' : '내리기' : ft; if (fb && fb.textContent !== fw) fb.textContent = fw;
	const ab = $('actBtn');
	if (ab) {
		const m = prompt && prompt.match(/<kbd>R<\/kbd>\s*([^·<]+)/);
		ab.hidden = !m; if (m) ab.textContent = m[1].split('(')[0].trim();
	}
}
function startJob() {
	if (game.story) { toast('스토리 미션을 먼저 끝내세요'); return; }
	const short = earn?.short, near = (a, b) => world.deliveries.filter(d => { const r = Math.hypot(d.x - player.pos.x, d.z - player.pos.z); return r > a && r < b; }); // a learner's first ones are a short walk
	const options = workInSeoul(player.pos) ? [seoulStop(player.pos, 70, short ? 260 : 700)].filter(Boolean) : short && near(60, 260).length ? near(60, 260) : near(90, 900);
	const t = options[(rand() * options.length) | 0]; if (!t) { toast('여기는 배달할 곳이 없어요. 시내로 가서 다시 해 보세요'); return; }
	const dist = Math.hypot(t.x - player.pos.x, t.z - player.pos.z);
	game.job = { target: t, pay: Math.round((4000 + dist * 12) / 100) * 100 };
	jobMarker.group.position.set(t.x, underfoot(t), t.z); jobMarker.group.visible = true;
	toast(`${t.name}(으)로 배달 · 보수 ${fmt(game.job.pay)}`);
}
// ================================================================ convenience stores & buffs
const STORE_ITEMS = [
	{ name: '삼각김밥', price: 5, d: '체력 +25 · 배고픔 +30', use: () => { heal(25); eat(30); } },
	{ name: '컵라면', price: 8, d: '체력 +40 · 배고픔 +45', use: () => { heal(40); eat(45, 1); } },
	{ name: '도시락', price: 12, d: '배고픔 가득', use: () => eat(100) },
	{ name: '아메리카노', price: 4, d: '피로 회복 +40', use: () => { S.energy = Math.min(100, (S.energy ?? 100) + 40); } },
	{ name: '캔맥주', price: 4, d: '취기 +15 · 배고픔 +5', use: () => { if (street.drink(.15) === false) return false; eat(5, 1); } },
	{ name: '소주', price: 3, d: '취기 +30 · 마시면 비틀거려요', use: () => street.drink(.3) },
	{ name: '숙취해소제', price: 8, d: '취기 -50', use: () => street.sober(.5) },
	{ name: '핫바', price: 6, d: '공격력 +25% · 90초', use: () => { buff('dmg', 1.25, 90); eat(10, .8); } },
	{ name: '단백질 바', price: 15, d: '공격력 +50% · 60초 · 운동 효과 1.5배', use: () => { buff('dmg', 1.5, 60); eat(10, 0, true); } },
	{ name: '에너지 드링크', price: 12, d: '이동 속도 +35% · 90초 · 피로 +20', use: () => { buff('spd', 1.35, 90); S.energy = Math.min(100, (S.energy ?? 100) + 20); } },
	{ name: '아이스 커피', price: 7, d: '사격 정확도 2배 · 120초', use: () => buff('acc', .5, 120) },
	{ name: '진통제', price: 40, d: '받는 피해 -30% · 60초', use: () => buff('tough', .7, 60) },
	{ name: '구급상자', price: 60, d: '체력 완전 회복', use: () => heal(100) },
];
const BUFF_NAME = { dmg: '공격력', spd: '속도', acc: '정확도', tough: '맷집' };
function heal(n) { S.health = Math.min(100, S.health + n); }
function eat(n, rich, protein) { body.eat(n, rich, protein); }
const body = createBody({ S, game, toast: t => toast(t), changed: () => fitting?.refresh(), woman: () => /^여자/.test(AS.PEOPLE_LABELS[S.avatar ?? 0] || '') }); // weight and muscles (body.js)
function buff(k, m, sec) { game.buffs ||= {}; const b = game.buffs[k]; game.buffs[k] = { m: b && b.t > game.time ? (k === 'acc' || k === 'tough' ? Math.min(b.m, m) : Math.max(b.m, m)) : m, t: game.time + sec }; }
function buffM(k) { const b = game.buffs?.[k]; return b && b.t > game.time ? b.m : 1; }
function buffText() {
	const out = [];
	for (const k in game.buffs || {}) { const b = game.buffs[k]; if (b.t > game.time) out.push(`${BUFF_NAME[k]} ${k === 'acc' || k === 'tough' ? '' : '+' + Math.round((b.m - 1) * 100) + '% '}${Math.ceil(b.t - game.time)}초`); }
	return out.join(' · ');
}
function storeShop(list) {
	$('shopTitle').textContent = '응애24 편의점'; $('shopSub').textContent = '먹으면 바로 효과가 납니다. 방탄복은 비쌀수록 튼튼하고, 부서져도 수리할 수 있어요.';
	{ const i = MD.WEAPONS.findIndex(w => w.cash), w = MD.WEAPONS[i], own = S.weapons[i], b = document.createElement('button'); b.className = 'item'; // the money gun
	  b.innerHTML = `<span class="sw" style="background:#7fd8c0"></span><span class="d"><strong>🍼 ${w.name}${own ? ' · 가지고 있어요' : ''}</strong><small>${w.desc}</small></span><em>${own ? '손에 들기' : fmt(w.price)}</em>`; b.disabled = !own && S.cash < w.price;
	  b.onclick = () => { if (!S.weapons[i]) { if (S.cash < w.price) return; S.cash -= w.price; S.weapons[i] = true; toast(`🍼 ${w.name} 장착! 누르고 있으면 돈이 날아가요`); sfxTone(660, .08, 'sine', .08); sfxTone(990, .14, 'sine', .08); save(); } selectWeapon(i); reopenStore(); }; list.append(b); }
	for (const it of STORE_ITEMS) {
		const b = document.createElement('button'); b.className = 'item';
		b.innerHTML = `<span class="sw" style="background:#3ad07a"></span><span class="d"><strong>${it.name}</strong><small>${it.d}</small></span><em>${fmt(it.price)}</em>`;
		b.disabled = S.cash < it.price;
		b.onclick = () => { if (S.cash < it.price) return; if (it.use() === false) return; S.cash -= it.price; toast(`${it.name} · ${it.d}`); sfxTone(660, .08, 'sine', .08); save(); reopenStore(); };
		list.append(b);
	}
	vestShelf(list);
}
const reopenStore = () => { const st = $('shopList').scrollTop; openShop('store'); $('shopList').scrollTop = st; };
function vestShelf(list) {
	const row = (color, title, d, price, off, act) => {
		const b = document.createElement('button'); b.className = 'item';
		b.innerHTML = `<span class="sw" style="background:${color}"></span><span class="d"><strong>${title}</strong><small>${d}</small></span><em>${price}</em>`;
		b.disabled = off; b.onclick = () => { act(); save(); reopenStore(); }; list.append(b);
	};
	for (let lv = 1; lv < AR.VESTS.length; lv++) {
		const v = AR.VESTS[lv], title = `🦺 Lv.${lv} ${v.name}`;
		if (!AR.owns(S, lv)) {
			row(v.color, title, AR.vestText(v), fmt(v.price), S.cash < v.price, () => { if (S.cash < v.price) return; S.cash -= v.price; AR.buy(S, lv); toast(`Lv.${lv} ${v.name} 착용 · 피해 ${Math.round(v.absorb * 100)}% 흡수`); sfxTone(520, .15, 'triangle', .1); });
			continue;
		}
		const worn = S.vest === lv, left = Math.ceil(AR.left(S, lv)), cost = AR.repairCost(S, lv);
		row(v.color, title + (worn ? ' · 착용 중' : ''), `${AR.vestText(v)}<br>남은 내구도 ${left} / ${v.max}`, worn ? '벗기' : '입기', false, () => { AR.wear(S, worn ? 0 : lv); toast(worn ? '방탄복을 벗었습니다' : `Lv.${lv} ${v.name} 착용`); sfxTone(440, .1, 'triangle', .08); });
		if (cost > 0) row(v.color, `🔧 Lv.${lv} 수리`, `${v.name} 내구도를 가득 채웁니다`, fmt(cost), S.cash < cost, () => { if (S.cash < cost) return; S.cash -= cost; AR.repair(S, lv); toast(`${v.name} 수리 완료`); sfxTone(620, .12, 'triangle', .1); });
	}
}

// ================================================================ underworld jobs & real estate
// Illegal side jobs pay $160,000 to $220,000 but bring the police. Houses can be bought at the realtor.
const HOUSES = [], GARAGES = [];
function setupUnderworld() {
	const harbor = world.lots.find(L => L.special === 'harbor');
	if (harbor) world.pois.crime = new V3(harbor.x1 - 4, 0, harbor.z1 + 1.6);
	const homes = world.lots.filter(L => L.special === 'homes');
	const mk = world.lots.find(L => L.special === 'market') || homes[0];
	if (mk) world.pois.realty = new V3(mk.x0 + 4, 0, mk.z1 + 1.6);
	const names = ['언덕 위 원룸', '골목 2층 주택', '공원 앞 타운하우스', '항구 전망 주택', '정원 딸린 단독주택', '시내 펜트하우스', '대저택'];
	const prices = [40000, 90000, 160000, 260000, 420000, 750000, 1500000];
	homes.slice(0, names.length).forEach((L, i) => HOUSES.push({ id: 'h' + i, name: names[i], price: prices[i], x: (L.x0 + L.x1) / 2, z: L.z1 + 1.5 }));
	// garages for sale: owned cars are kept parked at the curb in front of your newest garage
	const gl = world.lots.filter(L => ['industrial', 'port', 'apartments', 'commercial', 'downtown'].includes(L.special));
	const gn = [['골목 차고 (2대)', 60000, 2], ['항만 창고 차고 (4대)', 150000, 4], ['시내 지하 주차장 (6대)', 320000, 6], ['고급 쇼룸 차고 (10대)', 900000, 10]];
	gn.forEach(([name, price, slots], i) => { const L = gl[Math.floor((i + .5) * gl.length / gn.length)]; if (L) GARAGES.push({ id: 'g' + i, name, price, slots, x: L.x0 + 5, z: L.z1 + 1.5, L }); });
	if (SE.S.ready) for (const q of EST.ESTATES) { const s = EST.spotOf(q); if (s) HOUSES.push({ id: 'e_' + q.id, name: q.name, price: q.price, x: s.x, y: s.y, z: s.z, estate: q }); }
	for (const gr of GARAGES) { const m = makeMarker(new V3(gr.x, 0, gr.z), 0xffd23a, 'garage'); m.group.visible = !!S.garages?.includes(gr.id); gr.marker = m; markers.push(m); }
	for (const h of HOUSES) { const m = makeMarker(new V3(h.x, h.y || 0, h.z), 0x9fd7ff, 'house'); m.group.visible = !!S.houses?.includes(h.id); h.marker = m; markers.push(m); }
}
function buyHouse(h, again) { if (S.houses.includes(h.id) || S.cash < h.price) return; S.cash -= h.price; S.houses.push(h.id); h.marker.group.visible = true; toast(`${h.name} 구매 완료!`); sfxTone(880, .15, 'sine', .1); save(); openShop(again); }
// the desk in the lobby of an expensive house
function estateShop(q, list) {
	S.houses ||= []; const h = HOUSES.find(o => o.estate === q), own = S.houses.includes(h.id), [w, d, high] = q.size, row = (t, s, e, off, go) => { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:#e9c877"></span><span class="d"><strong>${t}</strong><small>${s}</small></span><em>${e}</em>`; b.disabled = off; b.onclick = go; list.append(b); };
	$('shopTitle').textContent = '🏰 ' + q.name; $('shopSub').textContent = `${q.say}. ${Math.round(w * d / 3.3)}평, 천장 높이 ${high}m, 통창. 가구가 다 들어 있고 마음대로 바꿀 수 있어요.`;
	if (own) row('내 집으로 올라가기', '전용 엘리베이터', '', false, () => { closeShop(); EST.open(living.home, q); }); else row('이 집 사기', S.cash < h.price ? '돈이 모자라요' : '바로 입주할 수 있어요', fmt(h.price), S.cash < h.price, () => buyHouse(h, 'estate:' + q.id));
}
function homesShop(list) {
	$('shopTitle').textContent = '하버 부동산'; $('shopSub').textContent = '집에 들어가서 가구로 꾸밀 수 있어요. 차고를 사면 산 차가 그 앞에 주차됩니다. 지도에 모두 표시됩니다.';
	S.houses ||= [];
	for (const h of HOUSES) {
		const own = S.houses.includes(h.id);
		const b = document.createElement('button'); b.className = 'item';
		b.innerHTML = `<span class="sw" style="background:#9fd7ff"></span><span class="d"><strong>${h.name}${own ? ' · 보유 중' : ''}</strong><small>${h.estate ? h.estate.say : own ? '지도에서 하늘색 점을 찾아가세요' : '들어가서 꾸미기 · 휴식·저장'}</small></span><em>${own ? '—' : fmt(h.price)}</em>`;
		b.disabled = own || S.cash < h.price;
		b.onclick = () => buyHouse(h, 'homes');
		list.append(b);
	}
	S.garages ||= [];
	for (const gr of GARAGES) {
		const own = S.garages.includes(gr.id);
		const b = document.createElement('button'); b.className = 'item';
		b.innerHTML = `<span class="sw" style="background:#ffd23a"></span><span class="d"><strong>${gr.name}${own ? ' · 보유 중' : ''}</strong><small>${own ? '산 차들이 이 차고 앞에 주차됩니다' : '차고 · 산 차를 여기 보관'}</small></span><em>${own ? '—' : fmt(gr.price)}</em>`;
		b.disabled = own || S.cash < gr.price;
		b.onclick = () => { if (own || S.cash < gr.price) return; S.cash -= gr.price; S.garages.push(gr.id); gr.marker.group.visible = true; toast(`${gr.name} 구매 완료! 앞으로 산 차는 여기 주차됩니다`); sfxTone(880, .15, 'sine', .1); save(); openShop('homes'); };
		list.append(b);
	}
}
const CRIMES = [
	{ id: 'bank', title: '은행 금고 털기', pay: 240000, desc: '브로커가 고른 은행에 들어가 금고를 뚫고 아지트로 돌아오세요. 금고에서 챙긴 돈과 금괴도 모두 내 것. 수배 4성.', stars: 4 },
	{ id: 'jewel', title: '보석상 털기', pay: 200000, desc: '보석상에서 10초 동안 진열장을 털고 아지트로 돌아오세요. 수배 3성.', stars: 3 },
	{ id: 'smuggle', title: '밀수품 운반', pay: 140000, desc: '항구 창고의 밀수품을 차에 싣고 제한 시간 안에 접선 장소로 옮기세요. 도중에 수배 2성.', stars: 2 },
	{ id: 'carjack', title: '고급차 탈취 납품', pay: 90000, desc: '아무 차나 훔쳐서 부서지지 않게 지정된 창고까지 몰고 가세요. 수배 1성.', stars: 1 },
	{ id: 'armored', title: '현금 수송차 습격', pay: 280000, desc: '현금 수송차를 박살내고(폭파) 흩어진 돈가방을 주워 아지트로 돌아오세요. 수배 4성.', stars: 4 },
];
// jobs from the broker done one after the other without failing one: each pays a tenth more, up to half
const nerve = () => 1 + .1 * Math.min(5, S.nerve || 0);
function crimeShop(list) {
	$('shopTitle').textContent = '뒷골목 브로커'; $('shopSub').textContent = '한 번에 큰돈. 대신 경찰이 쫓아옵니다. 별이 많은 의뢰일수록 많이 줘요. 실패 없이 이어서 성공하면 10%씩, 최대 50% 더 받아요.' + (S.nerve ? ` 지금 ${S.nerve}번 연속 · +${Math.round((nerve() - 1) * 100)}%` : '');
	const head = t => { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = t; list.append(h); };
	const big = (title, desc, pay, go, off) => { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:#ff4a3a"></span><span class="d"><strong>${title}</strong><small>${desc}</small></span><em>${pay ? fmt(pay) : ''}</em>`; b.disabled = !!off; b.onclick = go; list.append(b); };
	head('💀 대형 미션 · 매우 어려움 · 준비 없이 바로 시작');
	{ const j = fun.bigJob(); big('💼 ' + j.title, j.desc, j.pay, () => { closeShop(); startHeist(j); }); }
	for (const j of trips.contracts()) big(j.title, j.desc, j.pay, () => { closeShop(); j.go(); }, j.off);
	head('일반 의뢰');
	for (const c of CRIMES) {
		const b = document.createElement('button'); b.className = 'item';
		b.innerHTML = `<span class="sw" style="background:#d23cff"></span><span class="d"><strong>${c.title}</strong><small>${c.desc}</small></span><em>${fmt(c.pay)}</em>`;
		b.onclick = () => { closeShop(); startHeist(c); };
		list.append(b);
	}
}
function farSpot(min = 110) {
	const opts = world.deliveries.filter(d => !schools?.safe(d) && Math.hypot(d.x - player.pos.x, d.z - player.pos.z) > min && Math.hypot(d.x - player.pos.x, d.z - player.pos.z) < 1100 && Math.hypot(d.x - world.pois.crime.x, d.z - world.pois.crime.z) > 60);
	return opts[(rand() * opts.length) | 0] || world.deliveries[0];
}
const banks = () => world.buildings.filter(b => b.name === '은행');
function startHeist(c) {
	if (game.story) { toast('스토리 미션을 먼저 끝내세요'); return; }
	const h = game.heist = { ...c, step: 0, t: 0, hold: 0 };
	if (c.id === 'bank') { // a real bank and its vault (vault.js), not the nearest ones first
		const far = b => Math.hypot(b.door.x - player.pos.x, b.door.z - player.pos.z), L = banks().filter(b => far(b) > 110); h.bank = c.bank || L[(rand() * L.length) | 0] || banks()[0];
		living.vault.refill(h.bank); h.target = h.bank.door.clone(); h.goal = `${h.bank.title}에 들어가 금고를 뚫으세요`; setWaypoint(null);
	} else if (c.id === 'jewel') { const b = world.buildings.find(b => b.name === '보석상'), s = b ? { x: b.door.x, z: b.door.z, name: districtName(b.door.x, b.door.z) } : farSpot(); h.target = new V3(s.x, 0, s.z); h.goal = `${s.name}의 보석상으로 가세요`; h.holdNeed = 10; setWaypoint(null); }
	else if (c.id === 'smuggle') { const s = world.pois.crime; h.target = new V3(s.x - 12, 0, s.z - 6); h.goal = '항구 창고에서 밀수품을 실으세요 (차를 타고 가세요)'; }
	else if (c.id === 'carjack') { h.goal = '차를 한 대 훔치세요'; h.target = new V3(world.pois.crime.x, 0, world.pois.crime.z); }
	else if (c.id === 'armored') {
		const s = farSpot(80); h.goal = '현금 수송차(지도 보라색 점)를 파괴하세요';
		const v = h.van = new Car('van', '#4a5a4a', s.x, s.z, 0, { ai: { mode: 'traffic' } }); spawnTraffic(v, false); v.health = 100; v.oneOff = true;
		h.target = v.pos;
	}
	jobMarker.group.visible = true; jobMarker.group.position.set(h.target.x, CURB, h.target.z);
	toast(`의뢰 수락 · ${c.title}`); crewJob.started(h); return h;
}
function endHeist(ok, msg, alone) { // alone: this player is out, the crew mates go on
	const h = game.heist; if (!h) return;
	const pay = Math.round(h.pay * crewJob.pay(h) * nerve()); S.nerve = ok ? (S.nerve || 0) + 1 : 0; crewJob.ended(h, ok, alone);
	if (ok) { S.cash += pay; did('heist'); toast(`${h.title} 성공! +${fmt(pay)} · ${S.nerve}번 연속`); sfxTone(880, .15, 'sine', .12); sfxTone(1320, .25, 'sine', .1); save(); }
	else toast(msg || '의뢰 실패');
	game.heist = null; jobMarker.group.visible = false;
}
// police, soldiers or tanks still on the player's heels: nobody hands anything over like that in a big mission
const COP_FREE = 60;
function copsNear(r) {
	const q = player.car ? player.car.pos : player.pos, by = o => Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < r;
	return !!game.wanted && (cars.some(c => c.police && c !== player.car && !c.wrecked && !c.parked && c.occ.length && by(c)) || npcs.some(n => n.cop && !n.cop.ems && !n.dead && !n.down && by(n)) || !!army?.units.some(u => u.kind === 'tank' && u.st === 'live' && by(u)));
}
function updateHeist(dt) {
	const h = game.heist, p = player; h.t += dt; if (h.follow) { jobMarker.group.position.set(h.target.x, CURB, h.target.z); return ''; } // a crew mate has the load
	const dist = Math.hypot(h.target.x - p.pos.x, h.target.z - p.pos.z);
	const goHome = () => { h.step = 9; h.target = new V3(world.pois.crime.x, 0, world.pois.crime.z); h.goal = '아지트(보라색 표시)로 돌아오세요'; };
	if (h.step === 9) { if (dist < (p.car ? 6 : 3)) { if (h.big && copsNear(COP_FREE)) return '🚨 추격이 바로 뒤에 있어요 · 따돌리거나 쓰러뜨린 뒤 들어오세요'; endHeist(true); } }
	else if (h.bank) { if (h.cracked) { addWanted(Math.max(0, (h.big ? MAX_STARS : h.stars) - game.wanted)); toast(h.big ? `${h.bank.title} 금고를 열었습니다 · 군대가 와요!` : `${h.bank.title} 금고를 열었습니다 · 도망치세요!`); goHome(); if (h.big) h.goal = `${COP_FREE}m 안의 추격을 모두 떼어내고 아지트로 돌아오세요`; } }
	else if (h.id === 'jewel') {
		if (dist < 4 && !p.car) {
			if (h.hold === 0) { addWanted(Math.max(0, h.stars - game.wanted)); scare(p.pos, 50); toast('경보가 울렸습니다!'); h.goal = '금고를 터는 중… 자리를 지키세요'; }
			h.hold += dt;
			if (rand() < dt * 3) sfxTone(1400, .08, 'square', .04);
			if (h.hold >= h.holdNeed) { toast(`+${fmt(h.pay)} 확보 · 도망치세요!`); goHome(); }
			else return `터는 중 ${Math.floor(h.hold / h.holdNeed * 100)}%`;
		}
	} else if (h.id === 'smuggle') {
		if (h.step === 0 && dist < 6 && p.car) { h.step = 1; h.deadline = h.t + 150; const s = farSpot(); h.target = new V3(s.x, 0, s.z); h.goal = `${s.name}의 접선 장소로 운반하세요`; toast('밀수품 적재 · 150초 안에 운반'); }
		else if (h.step === 1) {
			if (h.t > h.deadline) { endHeist(false, '시간 초과 · 의뢰 실패'); return; }
			if (!h.alerted && h.t > h.deadline - 110) { h.alerted = true; addWanted(Math.max(0, h.stars - game.wanted)); toast('누군가 신고했습니다'); }
			if (dist < 6 && p.car) { endHeist(true); return; }
			return `남은 시간 ${Math.ceil(h.deadline - h.t)}초`;
		}
	} else if (h.id === 'carjack') {
		if (h.step === 0 && p.car && !p.car.owned) { h.step = 1; h.car = p.car; const s = farSpot(); h.target = new V3(s.x, 0, s.z); h.goal = `${s.name}의 창고로 몰고 가세요 (차 상태 유지)`; if (!game.wanted) addWanted(1); }
		else if (h.step === 1) {
			if (h.car.wrecked) { endHeist(false, '차가 부서졌습니다 · 의뢰 실패'); return; }
			if (dist < 7 && p.car === h.car) { exitCar(true); h.car.owned = false; h.car.driver = null; endHeist(true); return; }
		}
	} else if (h.id === 'armored') {
		if (h.step === 0 && h.van.wrecked) { h.step = 1; h.target = h.van.pos.clone(); h.goal = '흩어진 돈가방을 주우세요'; addWanted(Math.max(0, h.stars - game.wanted)); }
		else if (h.step === 1 && dist < 3.5 && !p.car) { toast('돈가방 확보 · 도망치세요!'); goHome(); }
	}
	jobMarker.group.position.set(h.target.x, CURB, h.target.z);
	return '';
}
function sleep() {
	const h = S.clock / 60;
	if (h >= 19 || h < 5 || (S.energy ?? 100) < 40) { S.energy = 100; S.drunk = 0; S.hunger = Math.max(30, (S.hunger ?? 100) - 20); toast('푹 쉬었습니다 · 피로 회복'); } else toast('저장했습니다');
	S.health = 100; save();
}
// the food counters and tills of the big buildings
const HALL_MENU = {
	flower: ['💐 꽃집', '향기부터 맡아 보세요.', [['장미 한 송이', '피로 회복 +8', 3, () => { S.energy = Math.min(100, (S.energy ?? 100) + 8); }], ['꽃다발', '피로 회복 +25', 18, () => { S.energy = Math.min(100, (S.energy ?? 100) + 25); }]]],
	book: ['📚 서점', '천천히 골라 보세요.', [['만화책 읽기', '피로 회복 +20', 4, () => { S.energy = Math.min(100, (S.energy ?? 100) + 20); }], ['책 읽으며 커피 한 잔', '피로 회복 +30', 6, () => { S.energy = Math.min(100, (S.energy ?? 100) + 30); }]]],
	tv: ['📺 전자 매장', '새 물건이 많아요.', [['무선 이어폰', '음악 듣고 피로 회복 +25', 30, () => { S.energy = Math.min(100, (S.energy ?? 100) + 25); }], ['전기밥솥 밥 한 공기', '배고픔 +35', 4, () => eat(35)]]],
	vend: ['🥤 음료 자판기', '버튼을 누르면 바로 나와요.', [['캔 커피', '피로 회복 +30', 2, () => { S.energy = Math.min(100, (S.energy ?? 100) + 30); }], ['생수', '체력 +10', 1, () => { S.health = Math.min(100, S.health + 10); }], ['초코바', '배고픔 +20', 2, () => eat(20, 1)]]],
	food: ['🍽️ 푸드코트', '주문하면 바로 먹어요.', [['돈가스 정식', '배고픔 가득', 11, () => eat(100, .6)], ['매운 떡볶이와 튀김', '배고픔 +60', 7, () => eat(60, 1)], ['피자 한 조각과 콜라', '배고픔 +45', 5, () => eat(45, 1)], ['시원한 커피', '피로 회복 +40', 4, () => { S.energy = Math.min(100, (S.energy ?? 100) + 40); }]]],
	pay: ['🛒 계산대', '담은 물건을 계산해요.', [['대용량 과자 상자', '배고픔 가득', 14, () => eat(100, 1.3)], ['에너지 음료 한 박스', '피로 회복 가득', 16, () => { S.energy = 100; }], ['구급상자', '체력 +60', 30, () => { S.health = Math.min(100, S.health + 60); }], ['통닭 한 마리', '배고픔 +70 · 피로 +10', 9, () => { eat(70, 1.2); S.energy = Math.min(100, (S.energy ?? 100) + 10); }]]],
};
function hallShop(kind, list) {
	const M = HALL_MENU[kind] || HALL_MENU.food; $('shopTitle').textContent = M[0]; $('shopSub').textContent = M[1];
	for (const [t, d, price, fn] of M[2]) { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:#e7ca79"></span><span class="d"><strong>${t}</strong><small>${d}</small></span><em>${fmt(price)}</em>`; b.disabled = S.cash < price; b.onclick = () => { if (S.cash < price) return; S.cash -= price; fn(); toast(`${t} · ${d}`); save(); openShop('hall:' + kind); }; list.append(b); }
}
// the counters of Seoul share the shops of the old town, so their title is the name on the sign outside
const SIGNED = { store: '🛒', barber: '💈', homes: '🏠', arcade: '🎮', guns: '🔫', cars: '🚗' };
function openShop(kind) { shopScreen(kind); const n = SIGNED[kind] && living?.bldg.signName(); if (n) $('shopTitle').textContent = `${SIGNED[kind]} ${n}`; }
let shopKind = '';
function shopScreen(kind) {
	shopKind = kind;
	uiOpen = 'shop'; document.exitPointerLock?.();
	$('shop').hidden = false;
	const list = $('shopList'); list.replaceChildren(); if (kind !== 'tune') $('shop').classList.remove('tnSide');
	if (living?.shop(kind, list)) return;
	if (kind === 'air') { hangarShop({ $, list, S, fmt, toast, save, craft, type: hangarAt, go: t => { hangarAt = t; openShop('air'); }, chime: () => sfxTone(620, .12, 'sawtooth', .05) }); return; }
	if (kind.startsWith('estate:')) { estateShop(EST.estate(kind.slice(7)), list); return; }
	if (kind === 'hall:ticket') { $('shopTitle').textContent = '🚇 ' + (stations.cur ? stationHelp.name(stations.cur.st) : '지하철'); $('shopSub').textContent = '타는 곳과 나가는 곳'; for (const [t, d, col] of stationHelp.list(stations.cur)) { const b = document.createElement('div'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:${col}"></span><span class="d"><strong>${t}</strong><small>${d}</small></span>`; list.append(b); } return; }
	if (kind.startsWith('hall:concert')) { concert.shop(kind.slice(5), list, () => openShop(kind)); return; }
	if (kind.startsWith('hall:')) { hallShop(kind.slice(5), list); return; }
	if (kind === 'crime') { crimeShop(list); return; }
	if (kind === 'store') { storeShop(list); return; }
	if (kind === 'fence') { theft.shop(list); return; }
	if (kind === 'homes') { homesShop(list); biz.section(list); return; }
	if (kind.startsWith('biz:')) { biz.shop(kind.slice(4), list); return; }
	if (kind === 'clothes') { life.clothesShop(list); return; }
	if (kind === 'arcade') {
		$('shopTitle').textContent = '오락실 · 볼링장 & 스크린 골프'; $('shopSub').textContent = '한 판에 $20. 잘하면 상금이 나와요.';
		for (const [k, nm, d] of [['bowl', '🎳 볼링 (3프레임)', `최고 ${S.bowlBest || 0}점`], ['golf', '⛳ 스크린 골프 (3홀)', S.golfBest ? `최고 ${S.golfBest}타` : '기록 없음']]) {
			const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:#ff7ac8"></span><span class="d"><strong>${nm}</strong><small>${d}</small></span><em>${fmt(20)}</em>`;
			b.disabled = S.cash < 20; b.onclick = () => { if (S.cash < 20) return; S.cash -= 20; fun.openMini(k); }; list.append(b);
		}
		return;
	}
	if (kind === 'barber') { life.barberShop(list); return; }
	if (kind === 'tune') { tuneShop(list); return; }
	if (kind === 'trunk' || kind === 'stash') { shopKind = kind; arms.screen(list, kind === 'trunk' ? 'trunk' : 'shop'); return; }
	if (kind === 'cars') {
		carShop.open(list, SE.inSeoul(shopper().x, shopper().z) ? '구매한 차량은 매장 앞 길가에 세워 드려요. 멀리 있을 땐 휴대폰으로 부를 수 있어요.' : '구매한 차량은 매장 주차장에 출고되고, 다음 접속 때도 그 자리에 있습니다.');
	} else {
		$('shopTitle').textContent = '총포사 · 사격장'; $('shopSub').textContent = '무기는 여섯 자루까지 들고, 넘치면 내 차 트렁크로 가요. 무기 버튼(TAB)을 꾹 누르면 원에서 골라요. 사격장 안에서 쏘는 건 범죄가 아닙니다.';
		animals?.shop(list, () => openShop('guns'));
		if (arms.count) { const b = document.createElement('button'); b.className = 'item'; b.innerHTML = `<span class="sw" style="background:#9fd7c9"></span><span class="d"><strong>들고 다닐 무기 바꾸기</strong><small>트렁크에 있는 ${arms.count}자루를 여기서도 꺼낼 수 있어요</small></span><em>열기</em>`; b.onclick = () => openShop('stash'); list.append(b); }
		MD.WEAPONS.forEach((w, i) => {
			if (!i || w.dev || w.limited && !S.weapons[i] || w.season || w.cash) return;
			if (w.proj && !w.limited && !MD.WEAPONS[i - 1].proj) { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = '💣 폭발물'; list.append(h); }
			const owned = S.weapons[i], mel = w.base === 'melee';
			if (owned && mel) return; // nothing to refill
			const free = tut.on && steps[tut.i]?.id === 'buy' && i === 1;
			const price = free ? 0 : owned ? Math.round(w.price * .15) : w.price;
			const b = document.createElement('button'); b.className = 'item';
			b.innerHTML = `<span class="sw" style="background:#2a2c30"></span><span class="d"><strong>${w.name}${owned ? ' · 탄약 보충' : ''}</strong><small>${mel ? '근접무기 · 피해 ' + w.dmg + (w.blade ? ' · 날붙이' : ' · 둔기') : owned ? (w.base === 'throw' ? `${w.cap + w.reserve}개로 채우기` : '탄창 ' + weaponCap(i) + '발 · 예비탄 ' + w.reserve + '발') : w.proj ? `${w.desc} · 폭발 반경 ${w.blast}m` : '피해 ' + w.dmg + (w.pellets ? '×' + w.pellets : '') + ' · ' + (w.auto ? '자동 ' : '') + Math.round(60 / w.rate) + 'RPM · 사거리 ' + w.range + 'm' + (w.scope ? ' · 조준경' : '')}</small></span><em>${free ? '무료' : fmt(price)}</em>`;
			b.disabled = S.cash < price;
			b.onclick = () => { if (S.cash < price) return; S.cash -= price; S.weapons[i] = true; S.ammo[i] = { mag: weaponCap(i), res: w.reserve }; toast(owned ? '탄약 보충 완료' : arms.stowed(i) ? `${w.name} 구매 · 다 들고 있어서 트렁크에 넣었어요` : `${w.name} 구매 · 무기 버튼으로 꺼내세요`); sfxTone(700, .1, 'square', .06); save(); openShop('guns'); };
			list.append(b);
		});
		// gun parts for owned guns
		S.att ||= {};
		const hd = document.createElement('div'); hd.className = 'shopHead'; hd.textContent = '총기 파츠 · 가진 총에 장착'; list.append(hd);
		let any = false;
		MD.WEAPONS.forEach((w, i) => {
			if (!S.weapons[i] || !w.cap) return;
			for (const A of ATTS) {
				if (!A.ok(w)) continue;
				const have = (S.att[i] || []).includes(A.id); any = true;
				const b = document.createElement('button'); b.className = 'item';
				b.innerHTML = `<span class="sw" style="background:#4a4f55"></span><span class="d"><strong>${w.name} · ${A.name}${have ? ' · 장착됨' : ''}</strong><small>${A.desc}</small></span><em>${have ? '—' : fmt(A.price)}</em>`;
				b.disabled = have || S.cash < A.price;
				b.onclick = () => { if (have || S.cash < A.price) return; S.cash -= A.price; (S.att[i] ||= []).push(A.id); refreshAtts(); toast(`${w.name}에 ${A.name} 장착`); sfxTone(900, .08, 'square', .05); save(); openShop('guns'); };
				list.append(b);
			}
		});
		if (!any) { const p = document.createElement('div'); p.className = 'shopHead'; p.style.opacity = .7; p.textContent = '총을 먼저 사면 파츠를 달 수 있습니다'; list.append(p); }
	}
}
function buyCar(type) {
	const V = MD.VEHICLES[type], at = shopper(), seoul = SE.inSeoul(at.x, at.z); if (S.cash < V.price) return;
	S.cash -= V.price; S.cars.push(type); const c = spawnOwned(type, S.cars.length - 1, true); if (seoul) parkAt(c, at);
	toast(`${V.name} 구매! ${seoul ? '매장 앞 길가' : GARAGES.some(g => S.garages?.includes(g.id)) ? '내 차고 앞' : '매장 주차장'}에서 F로 탑승`); save(); closeShop();
}
function closeShop() { $('shop').hidden = true; $('shop').classList.remove('tnSide'); uiOpen = null; lockPointer(); }
const shopper = () => game.inside?.back || player.pos; // where the buyer is in the city
// in Seoul a new car waits at the kerb in front of the shop
function parkAt(c, at) {
	let e = -1, bd = 80; SE.stretches(at.x, at.z, (i, d) => { const q = SE.P.e[i]; if (SE.E.c[q] > 1 && SE.E.c[q] < 8 && !(SE.E.f[q] & SE.F.TUNNEL) && !SE.lifted(i) && d < bd) { bd = d; e = q; } }); if (e < 0) return;
	const w = SE.rightWay(e), s0 = SE.project(w, at.x, at.z).s, o0 = Math.max(0, SE.E.hw[e] - 1.25), one = SE.E.f[e] & SE.F.ONE; let first = null;
	for (const v of [0, 7, -7, 14, -14, 21, -21, 28, -28, 40, -40]) {
		const s = s0 + v; if (s < 3 || s > SE.E.len[e] - 3) continue; const p = SE.along(w, s), left = !one && (at.x - p.x) * -p.dz + (at.z - p.z) * p.dx < 0, k = left ? -1 : 1, x = p.x - p.dz * o0 * k, z = p.z + p.dx * o0 * k, q = [x, z, Math.atan2(p.dx * k, p.dz * k)]; first ||= q;
		if (cars.some(u => u !== c && Math.hypot(u.pos.x - x, u.pos.z - z) < 5.5)) continue; first = q; break;
	}
	if (!first) return; c.pos.set(first[0], SE.groundAt(first[0], first[1], 1e4), first[1]); c.a = first[2]; c.vel.set(0, 0); c.vf = 0; c.sync();
}
function spawnOwned(type, idx, announce) {
	const gr = [...GARAGES].reverse().find(g => S.garages?.includes(g.id)), V = MD.VEHICLES[type], L = world.pois.dealerLot, spots = [];
	if (gr) for (let k = 0; k < 6; k++) spots.push([gr.x + 2 + k * 5.6, gr.z + 1.6, Math.PI / 2]); // parallel-parked along the curb in front of the garage
	for (let k = 0; k < 14; k++) spots.push([L.x + (k % 7) * 2.8 - .6, L.z + (k > 6 ? 6 : 0), Math.PI]);
	// both full: the nearest open ground around the first spot
	for (let q = 7; q < 60; q += 3.5) for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, [x, z] = spots[0]; spots.push([x + Math.cos(a) * q, z + Math.sin(a) * q, spots[0][2]]); }
	const open = ([x, z, a]) => { const w = a === Math.PI ? V.W : V.L, l = a === Math.PI ? V.L : V.W; return !cars.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < (a === Math.PI && Math.abs(o.pos.x - x) > 2.5 ? 2.5 : 5)) && !solidsNear(x, z, 5).some(s => s.x0 < x + w / 2 && s.x1 > x - w / 2 && s.z0 < z + l / 2 && s.z1 > z - l / 2); };
	const [x, z, a] = spots.find(open) || spots[idx % 6], c = new Car(type, V.color, x, z, a, { owned: true });
	c.ownIdx = idx; applyTune(c);
	c.hand = true;
	return c;
}

// ================================================================ death / respawn
const guard = createSpawnGuard({
	scene, el: $('shield'),
	enemies: () => online.remotes().filter(r => !r.s?.d && !friendly(r)).map(r => r.pos),
	onDrop: () => toast('🛡 공격해서 부활 보호가 풀렸습니다'),
});
const streetCorners = () => player && SE.inSeoul(player.pos.x, player.pos.z) ? nodesNear(player.pos.x, player.pos.z, 400).slice(0, 60).map(([i, j]) => { const f = footNear(RX[i], RZ[j]); return [f.x, f.z]; }) : player && south(player.pos.x, player.pos.z) ? BLOCKS.filter(b => b.city).map(b => [b.x0 - 1.5, b.z0 - 1.5]) : TOWN_CORNERS.map(([i, j]) => [RX[i] + ROAD + 2.2, RZ[j] + ROAD + 2.2]);
const shielded = r => r.s?.sp === 1;
// the shot is still sent (the other side decides), but it must not look like a hit
function shieldHit(p) {
	for (let i = 0; i < 4; i++) spark(p, new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(3), 0x7fc8ff);
	sfxTone(1500, .05, 'sine', .04);
	if (game.time - (game.shieldMsgT ?? -9) > 3) { game.shieldMsgT = game.time; toast('🛡 방금 부활한 플레이어는 다치지 않아요'); }
}
function updateGuard() {
	if (game.wokeHome && !game.inside && !player.dead) { game.wokeHome = false; if (online.on) guard.give(); } // nobody is shot on his own doorstep
	const c = player.car;
	guard.update(player.dead ? null : { pos: c ? c.pos : player.pos, V: c?.V, show: S.view !== 'first' && !game.inside && !game.ride },
		online.remotes().filter(r => shielded(r) && !r.s.d).map(r => ({ id: r.id, pos: r.pos, V: r.car?.V })));
}
// ---- waking up at home: the home picked in the menu, otherwise the one bought last, otherwise 우리 집, which everybody has
const BASE_HOME = () => ({ id: 'base', name: '우리 집', x: world.pois.home.x, z: world.pois.home.z });
const ownHomes = () => [BASE_HOME(), ...(S.houses || []).map(id => HOUSES.find(h => h.id === id)).filter(Boolean)];
function wakePlace() { const L = ownHomes(); return L.find(h => h.id === S.wakeAt) || L.at(-1); }
// to another part of Seoul behind a dark screen, once that place stands (chase.js); then: called on the spot, before the screen opens
async function carryTo(q, title, text, then) {
	for (let i = 0; i < 40 && (player.dead || game.fading); i++) await new Promise(r => setTimeout(r, 200));
	game.fading = true; $('fadeTitle').textContent = title; $('fadeSub').textContent = text; $('fade').classList.add('on'); await new Promise(r => setTimeout(r, 450));
	try {
		const u = game.ride; if (u) { craft.leave(true); craft.respawn(u.type); } craft?.eject.end(); endDrone(); if (player.car) exitCar(true); outings.off(); living?.forceOut(); trains?.leave?.();
		const put = () => { player.pos.set(q.x, q.y + .05, q.z); player.vel.set(0, 0, 0); player.yaw = player.camYaw = q.a || 0; player.fall = 0; SE.level.y = q.y + 1; camState.snap = true; };
		put(); if (seoul && SE.inSeoul(q.x, q.z)) await Promise.race([seoul.ready(q.x, q.z, 200), new Promise(r => setTimeout(r, 6000))]); put(); then?.(); if (online.on) guard.give();
	} catch (e) { console.error('carryTo', e); } $('fade').classList.remove('on'); game.fading = false;
}
function wakeHome() {
	const h = wakePlace(); player.pos.set(h.x, h.y ?? groundY(h.x, h.z), h.z); player.vel.set(0, 0, 0);
	try { if (h.estate) EST.open(living.home, h.estate); else living.home.enter(h.id, h.name, new V3(h.x, 0, h.z + .6)); game.wokeHome = true; } catch (e) { console.error('home', e); if (game.inside) living.forceOut(); } // at the front door, then
}
// in the middle of a raid or a job with others one stands up close by, or it would be over
const wakeNear = () => !!(trips?.busy || trips?.boss.on || modes.live);
const wakeText = () => wakeNear() ? '근처에서 다시 일어납니다' : tut.on ? '시작한 곳에서 다시 일어납니다' : `${wakePlace().name}에서 깨어납니다`;
function fillHomes() { const L = ownHomes(), e = $('homeSel'); e.replaceChildren(new Option(`가장 최근에 산 집 (${L.at(-1).name})`, ''), ...L.map(h => new Option(h.name, h.id))); e.value = L.some(h => h.id === S.wakeAt) ? S.wakeAt : ''; }
$('homeSel').onchange = e => { S.wakeAt = e.target.value; save(); };
function die(title, sub, arrested = false) {
	if (player.dead) return;
	const by = online.on && game.pvp && game.time - game.pvp.t < 4 ? game.pvp : null, looter = by && online.remotes().some(r => r.id === by.id);
	const loss = deathLoss(S, looter ? 'player' : S.health <= 0 ? 'other' : 'reset'); // starting over from the menu is free, unless it is to get away from a player
	if (by) { rank.add('pd'); online.killed(by.id, by.name, looter ? loss : 0); modes.onKilledBy(by.id); }
	if (loss) { S.cash -= loss; save(); } // at once, so that closing the page does not save the money
	game.pvp = null;
	if (game.heist) endHeist(false, '의뢰 실패 · 쓰러졌습니다', true);
	living?.vault.lose(); living?.robbery.lose(); theft.lose();
	game.armHurtT = game.legHurtT = 0;
	player.dead = true; game.fading = true;
	if (player.car) { const c = player.car; player.car = null; c.driver = null; c.ap = null; c.nosOn = false; c.throttle = 0; c.hand = true; player.model.visible = true; }
	endDrone();
	const fee = arrested ? Math.min(S.cash, 500 + game.wanted * 200) : 0;
	$('fadeTitle').textContent = title; $('fadeSub').textContent = loss ? looter ? `${by.name}님이 현금 ${fmt(loss)}을 가져갔습니다` : `${sub} · 현금 -${fmt(loss)}` : fee ? `${sub} · -${fmt(fee)}` : sub;
	player.fallDir = 1; player.deadT = 0;
	setTimeout(() => $('fade').classList.add('on'), 1300); // after the fall
	setTimeout(async () => {
		S.cash -= fee; S.health = 100; game.wanted = 0; game.heat = 0; game.bust = 0;
		for (const c of [...cars]) if (c.police) c.remove();
		living?.forceOut();
		if (tut.on) player.pos.set(38, CURB, 65.2); // next to the practice car
		else if (!wakeNear()) {
			const h = wakePlace(); if (seoul && SE.inSeoul(h.x, h.z)) await Promise.race([seoul.ready(h.x, h.z, 200), new Promise(r => setTimeout(r, 8000))]).catch(() => { });
			wakeHome(); if (online.on) guard.give();
		} else {
			const sh = SE.inSeoul(player.pos.x, player.pos.z) ? footNear(player.pos.x + 90, player.pos.z + 60) : null, h = sh || (south(player.pos.x, player.pos.z) ? streetCorners().map(([x, z]) => ({ x, z })).reduce((b, q) => Math.hypot(q.x - player.pos.x, q.z - player.pos.z) < Math.hypot(b.x - player.pos.x, b.z - player.pos.z) ? q : b) : world.pois.hospital);
			const first = [h.x, h.z + (sh ? 0 : 1.5)], at = online.on ? guard.pickSpot(first, streetCorners()) : first;
			player.pos.set(at[0], at === first ? sh ? sh.y : CURB : groundY(...at), at[1]);
			if (online.on) { guard.give(); if (at !== first) toast('🛡 근처에 다른 플레이어가 있어서 떨어진 곳에서 깨어났습니다'); }
		}
		player.vel.set(0, 0, 0); player.dead = false; player.model.rotation.x = 0;
		if (!game.inside) player.camYaw = 0; camState.snap = true;
		save();
		$('fade').classList.remove('on'); game.fading = false;
	}, 3600);
}

// ================================================================ sky / time of day
// interest: once a day by the calendar, also for the days one was away
function interest() {
	const n = today().n, days = clamp(n - (S.paidDay ?? n), 0, 60); if (S.paidDay === n) return; S.paidDay = n;
	if (days > 0 && S.savings > 0) { const i = Math.round(S.savings * .045 / 365 * days * 100) / 100; S.savings += i; toast(`저축 이자 ${fmt(i)} 입금`); }
}
let clockShift = 0; // minutes from the time in Seoul, when somebody who plays alone moves the clock; forgotten when the game is closed
let shared = null; // the time and weather everybody online has in common (shared.js)
const soloMinutes = () => seoulMinutes(shared ? shared.now() * 1000 : Date.now());
const gameSpeed = () => shared?.on ? shared.speed() : S.admin ? S.timeSpeed ?? 1 : 1;
let wxNow = null;
function updateSky(dt) {
	const min = dt * gameSpeed(); // pay, prices, hunger and jobs go by a minute per second, whatever the clock does
	if (shared?.on) { S.clock = shared.clock(); S.day = shared.day(); clockShift = 0; } // everybody has the same time
	else { const v = gameSpeed(); if (!S.admin) clockShift = 0; if (v !== 1) clockShift += dt * ((PACE[v] ?? 0) - PACE[1]); S.clock = ((soloMinutes() + clockShift) % 1440 + 1440) % 1440; S.day = today().w; }
	interest();
	if (game.gig) game.gig.min += min;
	seasons.update(dt); const when = moment(S.clock, seasons.picked()); sunAt(when, sunDir); // where the sun really stands over Seoul
	skyU.sunPosition.value.copy(sunDir);
	const el = sunDir.y;
	night.value = 1 - THREE.MathUtils.smoothstep(el, -.12, .03);
	const day = 1 - night.value;
	// key light: sun by day, moon by night
	const moonDir = moonAt(when, new V3()), moonUp = clamp(moonDir.y * 5, 0, 1), dim = moonDir.clone(); dim.y = Math.max(dim.y, .3); dim.normalize(); // dim: a little light from above in a night without a moon
	const ld = el > -.02 ? sunDir : dim;
	const warm = clamp(el * 3, 0, 1);
	sun.color.setRGB(1, lerp(.62, .96, warm), lerp(.38, .9, warm));
	const wx = wxNow = weather.update(dt); SWAY.air.wind.set(.85, 0, .5).multiplyScalar(1.8 + 9 * (wx.wind || 0)); // hair and clothes (sway.js)
	if (player) disasters.update(dt);
	if ((moonT -= dt) < 0) { moonT = 60; moonNow = moonPhase(); } // the real moon of today: brighter nights at full moon
	sun.intensity = (el > -.02 ? 3.6 * clamp(el * 6, 0, 1) : .35 * (.5 + .5 * moonNow.k * moonUp)) * wx.sun ;
	if (el <= -.02) sun.color.setRGB(.55, .65, 1);
	// shadow frustum follows the camera target, snapped to texels to avoid shimmering
	const focus = player ? (player.car ? player.car.pos : player.pos) : new V3();
	const tex = SH * 2 / sun.shadow.mapSize.x;
	const fx = Math.round(focus.x / tex) * tex, fz = Math.round(focus.z / tex) * tex;
	const fy = game.ride || focus.y < 4 ? 0 : Math.round(focus.y); // on a roof the shadows follow the player up
	sun.target.position.set(fx, fy, fz);
	sun.position.set(fx, fy, fz).addScaledVector(ld, 200);
	const dusk = THREE.MathUtils.smoothstep(el, -.13, -.02) * (1 - THREE.MathUtils.smoothstep(el, 0, .14)), blue = night.value * (1 - dusk); // the sky goes on shining for half an hour without the sun
	hemi.intensity = .12 + night.value * .35 + dusk * 1.5;
	hemi.color.setRGB(lerp(.7, .2, blue), lerp(.8, .26, blue), lerp(1, .5, blue));
	scene.environmentIntensity = lerp(1, .12, night.value) * (1 - .4 * wx.dark); skyDark.value = wx.dark * .95; skyMove.value += dt * (.004 + .03 * wx.wind);
	renderer.toneMappingExposure = lerp(.95, 1.35, night.value);
	// fog colour follows sky
	const fogDay = new THREE.Color(0xb4c8dc), fogDusk = new THREE.Color(0xd8a27a), fogNight = new THREE.Color(0x0a0f1a);
	const fc = fogDay.clone().lerp(fogDusk, clamp(1 - Math.abs(el - .03) * 9, 0, 1) * .7).lerp(fogNight, night.value);
	fc.lerp(new THREE.Color(0x8a939c).multiplyScalar((day * .9 + .1) * (1 - .45 * wx.dark)), wx.grey);
	scene.fog.color.copy(fc);
	wx.thin = 1 / (1 + clamp((camera.position.y - 60) / 160, 0, 1.4)); // the haze lies on the ground: from high up one sees further
	scene.fog.density = .0009 * wx.fog * wx.thin;
	skyU.turbidity.value = 5 + wx.grey * 12; skyU.rayleigh.value = 1.4 * (1 - wx.grey * .6);
	hemi.intensity += weather.st.flash * 6 * (1 - (halls?.mix || 0)); halls?.light({ sun, hemi, scene, renderer });
	stars.material.opacity = clamp(night.value * 1.2 - .2, 0, 1);
	stars.position.copy(camera.position);
	if (skyFx) updateSkyFx(skyFx, { sun: sunDir, moon: moonDir, night: night.value, cover: wx.cover ?? .3, grey: wx.grey, wind: wx.wind || 0, dt, fog: scene.fog.color, quality: isLow() ? 3 : S.quality === 'medium' ? 4 : 5, phase: moonNow });
	sky.position.copy(camera.position);
	if (water) {
		water.material.uniforms.sunDirection.value.copy(ld);
		water.material.uniforms.sunColor.value.copy(sun.color).multiplyScalar(day * .9 + .1);
		water.material.uniforms.time.value += dt * .5;
		water.material.uniforms.waterColor.value.setRGB(lerp(.04, .01, night.value), lerp(.2, .04, night.value), lerp(.26, .07, night.value));
	}
	ultra?.update(dt, { S, sunDir, moonDir, moon: moonNow, ld, night: night.value, wx, flash: weather.st.flash, bolt: weather.st.bolt || 0, drops: weather.st.drops, wind: weather.st.wind, snow: weather.st.snow, power: disasters.power, inside: !!game.inside || !!halls?.now || dive.under, aim: mouse.right && !player?.car && !uiOpen, space: SP.inSpace(camera.position.x) });
	if (dive.under) dive.light({ el, dir: sunDir, grey: wx.grey, sun, hemi });
	guarded('cabin', () => cabin.update(dt, { cars, player, camera, rain: game.inside || halls?.now ? 0 : weather.kind.rain || 0, night: night.value, fog: scene.fog.color, time: game.time, rpm: snd.rpm(), gear: snd.gear(), station: snd.station(), clock: phoneClock(), fuel: player?.car && !player.car.V.light ? carFuel(player.car) / tankSize(player.car) : 1 }));
	if (gtao) gtao.blendIntensity = dive.under ? 0 : ultra?.on && ultra.bounce ? .55 : .9; // under water everything far away would get a shade of its own
	// environment map regeneration when the sun moved noticeably
	envTimer -= dt;
	if (!envRT || (envTimer < 0 && sunDir.distanceTo(lastEnvSun) > .045)) {
		envTimer = 2;
		lastEnvSun.copy(sunDir);
		const old = envRT;
		cityEnv.day.value = 1 - night.value;
		const lid = skyDark.value; skyDark.value = 0; envRT = pmrem.fromScene(skyScene, 0, .1, 2000); skyDark.value = lid; // the light is dimmed by environmentIntensity instead
		scene.environment = envRT.texture;
		old?.dispose();
	}
	// street lamps & signs
	night.glow.value = night.value * disasters.power;
	world.lampMat.emissiveIntensity = night.value * 25 * disasters.power;
	for (const m of world.signMats || []) m.emissiveIntensity = .15 + night.value * 1.6 * disasters.power;
	updateLampLights();
}
const _lampSort = [];
let lampTimer = 0;
function updateLampLights() {
	const n = night.value; world.power = disasters.power;
	if ((lampTimer -= 1) < 0) {
		lampTimer = 15;
		const cp = camera.position;
		_lampSort.length = 0;
		for (const l of world.lamps) if (!l.off) _lampSort.push([l.distanceToSquared(cp), l]);
		_lampSort.sort((a, b) => a[0] - b[0]);
		lampLights.forEach((L, i) => { if (_lampSort[i]) L.position.copy(_lampSort[i][1]).add(new V3(0, -.3, 0)); });
	}
	lampLights.forEach(L => L.intensity = n * (ultra?.on ? 62 : 90) * disasters.power);
	const on = n > .08;
	if (on !== nightLightsOn) { // toggled only at dusk / dawn (each toggle recompiles shaders once)
		nightLightsOn = on;
		const cap = Math.min((QUALITY[S.quality] || QUALITY.low).lamps, isMobile ? 3 : 99);
		lampLights.forEach((l, i) => l.visible = on && i < cap);
		headL.visible = on;
	}
}

// ================================================================ minimap
const maps = createMaps(() => isMobile); // maps.js
maps.redraw = () => { maps.stale(); if (uiOpen === 'map') drawBigMap(); };
const drawStaticMap = () => maps.build();
// every place worth finding, with map colour and label
function mapPlaces() {
	const P = world.pois, out = [];
	const add = (v, col, label, k) => v && out.push({ x: v.x, z: v.z, col, label, k });
	add(P.dealer, '#ffd23a', '자동차 매장', 'car');
	add(P.gunshop, '#ff7a3a', '총포사·사격장', 'gun');
	add(P.realty, '#9fd7ff', '부동산', 'realty');
	add(P.crime, '#d23cff', '뒷골목 브로커', 'crime');
	add(P.work, '#7fe0a0', '배달 일', 'work');
	add(P.hospital, '#ff8a8a', '병원', 'hosp');
	add(P.garage, '#e7ca79', '정비소', 'fix');
	add(P.barber, '#e7a0d0', '바버샵 · 미용실·타투', 'barber');
	for (const q of world.clothesShops) add(q, '#e7a0d0', '옷가게 · 캐릭터 변경', 'barber');
	add(P.home, '#9fd7ff', '내 집 (기본)', 'home');
	for (const [n, at] of SPOTS) { const [x, z] = at(); add({ x, z }, '#5ad0ff', n, 'dive'); }
	for (const st of world.stores) add(st, '#3ad07a', '응애24', 'store');
	for (const g of gasStations()) add(g, '#ff5a5a', '주유소 OIL 24', 'gas');
	if (world.island) { const cs = craftSpots(); add(cs.speedboat.board, '#5ad0ff', '마리나 · 보트·요트', 'boat'); add(cs.heli.board, '#5ad0ff', '헬기장', 'heli'); add(cs.plane.board, '#5ad0ff', '비행장 · 경비행기', 'plane'); add(world.airbase.shop, '#ff5a5a', '공군기지 · 전투기·폭격기', 'air'); }
	for (const h of HOUSES) if (S.houses?.includes(h.id)) add(h, '#9fd7ff', h.name, 'home');
	for (const q of living?.places() || []) out.push(q);
	for (const q of biz?.places() || []) out.push(q);
	for (const m of world.landmarks) add(m, '#ffe08a', m.name, 'mark'); for (const m of STATIONS) add(m, '#4ac07a', m.name + '역', 'metro');
	for (const gr of GARAGES) add(gr, S.garages?.includes(gr.id) ? '#ffd23a' : '#8a8a8a', S.garages?.includes(gr.id) ? gr.name + ' (보유)' : gr.name, 'garage');
	return out;
}
const places = createPlaces(mapPlaces); // every building and area, for the big map
// the way there, along the streets: to the chosen place, or else to where the job in hand is
const nav = createRoute((x, z) => solidsNear(x, z, .5).some(s => s.kind === 'building' && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1));
const navGoal = () => S.waypoint || game.heist?.target || game.gig?.stops[game.gig.i] || game.job?.target || null;
const navWay = p => nav.update(p, navGoal(), !!game.ride || astra.active() && player.pos.y > groundY(player.pos.x, player.pos.z) + 6);
// map destination (waypoint): tap/click the big map to set, tap it again to clear
let wpMarker = null;
function setWaypoint(x, z) {
	if (S.waypoint && x != null && Math.hypot(S.waypoint.x - x, S.waypoint.z - z) < 25) x = null;
	S.waypoint = x == null ? null : { x, z };
	if (!wpMarker) { wpMarker = makeMarker(new V3(), 0xff4fd8, 'wp'); markers.push(wpMarker); }
	wpMarker.group.visible = !!S.waypoint;
	if (S.waypoint) { wpMarker.pos?.set?.(x, 0, z); wpMarker.group.position.set(x, groundY(x, z), z); }
}
const mm = $('minimap'), mg = mm.getContext('2d');
function drawMinimap() {
	const W = 400, Hh = 400, q0 = mm.width / 400, s = 2.2; // px per metre on minimap canvas
	const p = player.car ? player.car.pos : game.inside ? game.inside.back : player.pos;
	const rot = (veh() ? veh().a + camState.carYawOff : player.camYaw) - Math.PI;
	mg.save(); mg.setTransform(q0, 0, 0, q0, 0, 0); // drawn finer when the player has made the map bigger
	mg.clearRect(0, 0, W, Hh);
	mg.beginPath(); mg.arc(W / 2, Hh / 2, W / 2, 0, 7); mg.clip();
	mg.fillStyle = SP.inSpace(p.x) ? '#4a6b3e' : '#1d5466'; mg.fillRect(0, 0, W, Hh);
	mg.translate(W / 2, Hh / 2); mg.rotate(rot);
	mg.scale(s, s); maps.mini(mg, p.x, p.z);
	mg.setTransform(q0, 0, 0, q0, 0, 0);
	const toMap = (x, z) => { const dx = (x - p.x) * s, dz = (z - p.z) * s; const c = Math.cos(rot), sn = Math.sin(rot); return [W / 2 + dx * c - dz * sn, Hh / 2 + dx * sn + dz * c]; };
	const icon = (x, z, col, r = 7, edge = true, e) => {
		let [mx, my] = toMap(x, z);
		const dx = mx - W / 2, dy = my - Hh / 2, d = Math.hypot(dx, dy), R = W / 2 - 12;
		if (d > R) { if (!edge) return; mx = W / 2 + dx / d * R; my = Hh / 2 + dy / d * R; }
		const o = STILL.dot(col, r, q0, e); mg.drawImage(o.c, mx - o.h, my - o.h, o.h * 2, o.h * 2);
	};
	const way = navWay(p); nav.draw(mg, way, toMap, 11);
	{ const all = places.all(), m = drawMinimap; if (m.all !== all || Math.abs(p.x - m.x) > 15 || Math.abs(p.z - m.z) > 15) { m.all = all; m.x = p.x; m.z = p.z; m.near = all.filter(q => !q.zone && q.tier <= 3 && Math.abs(q.x - p.x) <= 110 && Math.abs(q.z - p.z) <= 110); } }
	for (const q of drawMinimap.near) { // shops as points, what people look for often with its picture
		if (Math.abs(q.x - p.x) > 95 || Math.abs(q.z - p.z) > 95) continue; const big = q.tier < 3; icon(q.x, q.z, q.col, big ? 13 : 5, false, big ? q.e : '');
	}
	if (S.waypoint) icon(S.waypoint.x, S.waypoint.z, '#ff4fd8', 10, !way?.road.length); // the line shows the way, so no point at the edge
	if (game.gig) { const st = game.gig.stops[game.gig.i]; icon(st.x, st.z, '#4adfff', 9); }
	for (const ev of [eventPos(), biz.alarm()]) if (ev) icon(ev.x, ev.z, ev.col, 8); { const q = theft.mini(); if (q) icon(q.x, q.z, '#e0b85a', 12, true, '💰'); }
	if (game.heli) icon(game.heli.pos.x, game.heli.pos.z, '#ffffff', 7);
	for (const c of cars) if (c.rescue) icon(c.pos.x, c.pos.z, Math.floor(game.time * 3) % 2 ? '#ff5a30' : '#ffffff', 6);
	for (const c of cars) if (c.police && c.ai?.mode === 'chase') icon(c.pos.x, c.pos.z, Math.floor(game.time * 4) % 2 ? '#ff3030' : '#3060ff', 6);
	for (const f of army?.foes || []) icon(f.pos.x, f.pos.z, '#ff9a1a', f.unit.kind === 'tank' ? 8 : 6);
	eyes.map(mg, toMap, icon);
	if (game.job) icon(game.job.target.x, game.job.target.z, '#ff9a3a', 9);
	if (game.heist) icon(game.heist.target.x, game.heist.target.z, '#d23cff', 9);
	if (tutMarker?.group.visible) icon(tutMarker.pos.x, tutMarker.pos.z, '#4ad0ff', 9);
	for (const q of [...modes.icons(), ...trips.icons(), ...story.icons(), ...trophies.icons(), ...(daily?.icons() || []), ...disasters.icons()]) { if (q.area) { const [ax, ay] = toMap(q.x, q.z); mg.fillStyle = q.col + '40'; mg.strokeStyle = q.col; mg.lineWidth = 3; mg.beginPath(); mg.arc(ax, ay, q.area * s, 0, 7); mg.fill(); mg.stroke(); } icon(q.x, q.z, q.col, q.r, !q.near); }
	if (online.on) for (const r of online.remotes()) { if (trips.crew.chase.hidden(r)) continue; const q = r.inn ? r.tgt : r.pos; icon(q.x, q.z, trips.crew.chase.tint(r) || (netplay.sameCrew(r) ? '#5dff9a' : '#38e8ff'), 6); }
	// player arrow
	mg.save(); mg.translate(W / 2, Hh / 2);
	const pa = veh() ? veh().a : player.yaw;
	mg.rotate(rot + Math.PI - pa);
	mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 3;
	mg.beginPath(); mg.moveTo(0, -14); mg.lineTo(10, 10); mg.lineTo(0, 5); mg.lineTo(-10, 10); mg.closePath(); mg.stroke(); mg.fill();
	mg.restore();
	mg.restore();
	mg.setTransform(q0, 0, 0, q0, 0, 0);
	// north marker
	const [nx, ny] = (() => { const c = Math.cos(rot), sn = Math.sin(rot); return [W / 2 + (0 * c - -1 * sn) * (W / 2 - 16), Hh / 2 + (0 * sn + -1 * c) * (W / 2 - 16)]; })();
	mg.fillStyle = '#e7ca79'; mg.font = '800 22px system-ui'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText('N', nx, ny);
	if (S.waypoint && Math.hypot(S.waypoint.x - p.x, S.waypoint.z - p.z) < 14 && !game.race && !game.story) { setWaypoint(null); toast('목적지 도착'); } // in a race the next checkpoint follows
	else if (way) {
		const say = d => (d > 999 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm'), put = (t, x, y, size, col) => { mg.font = `800 ${size}px system-ui`; mg.lineWidth = 6; mg.strokeStyle = '#000c'; mg.strokeText(t, x, y); mg.fillStyle = col; mg.fillText(t, x, y); };
		put(say(way.left), W / 2, Hh - 36, 28, '#ff8ae6');
		if (way.turn) { // the next corner: which way, and how far
			const x = W / 2 - 34, y = 62, d = way.turn.right ? 1 : -1; mg.lineJoin = mg.lineCap = 'round';
			for (const [c, l] of [['#000c', 13], ['#fff', 6]]) { mg.strokeStyle = c; mg.lineWidth = l; mg.beginPath(); mg.moveTo(x - 9 * d, y + 15); mg.lineTo(x - 9 * d, y - 5); mg.lineTo(x + 11 * d, y - 5); mg.moveTo(x + 3 * d, y - 14); mg.lineTo(x + 12 * d, y - 5); mg.lineTo(x + 3 * d, y + 4); mg.stroke(); }
			put(say(Math.max(10, Math.round(way.turn.d / 10) * 10)), W / 2 + 24, y, 28, '#fff');
		}
	}
}
var campus, raids, concert, schools;
function noFight() { return !!(schools?.peace() || concert?.peace()); } // a school or the concert hall: no weapon works
function noWay() { if (schools?.peace()) schools.provoke(); else if (concert?.peace()) concert.refuse(); else if (!concert?.near()) schools?.provoke(); } // the rules at schools (schools.js), made below
let bigMapView = null;
function drawBigMap() {
	const c = $('bigmapCanvas'), g = c.getContext('2d');
	const cw = Math.max(320, Math.round(c.parentElement.clientWidth * .96)), chh = Math.max(240, Math.round(c.parentElement.clientHeight * .86));
	const dpr = Math.min(3, devicePixelRatio || 1);
	c.style.width = cw + 'px'; c.style.height = chh + 'px'; c.width = cw * dpr; c.height = chh * dpr;
	g.setTransform(dpr, 0, 0, dpr, 0, 0);
	g.fillStyle = '#1d5466'; g.fillRect(0, 0, cw, chh);
	const p = player.car ? player.car.pos : game.ride ? game.ride.pos : game.inside ? game.inside.back : player.pos;
	if (!bigMapView) maps.focus(p.x, p.z, .9);
	maps.size(cw, chh); if (!bigMapView) maps.focus(p.x, p.z, .9); maps.big(g); bigMapView = maps.view;
	const toM = maps.toM, k = maps.view.k, step = stepOf(k);
	const txt = (t, x, y, col = '#fff', size = 12, w = 800, align = 'left') => { g.font = `${w} ${size}px system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
	const way = navWay(p); nav.draw(g, way, toM, clamp(k * 6, 4, 8));
	// what matters now comes first and keeps its name, then the city: see places.js
	const items = [], icon = (x, z, col, label, r = 7) => items.push({ x, z, col, label, r, top: true });
	if (mapPick) { items.push({ x: mapPick.x, z: mapPick.z, col: '#ffffff', label: mapPick.label, e: mapPick.e, r: 13, top: true }); }
	if (mapAim?.at) { const [ax, ay] = toM(...mapAim.at); for (const [r, f, s] of [[mapAim.r, '#ff7a1a38', '#ffb02a'], [mapAim.r * .5, '#ff5a1a30', '#ff8a2a80'], [mapAim.core, '#fff2c0a0', '#fff']]) { g.fillStyle = f; g.strokeStyle = s; g.lineWidth = 2; g.beginPath(); g.arc(ax, ay, r * k, 0, 7); g.fill(); g.stroke(); } for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(ax + x * 6, ay + y * 6); g.lineTo(ax + x * 22, ay + y * 22); g.stroke(); } }
	if (S.waypoint) icon(S.waypoint.x, S.waypoint.z, '#ff4fd8', '목적지', 8);
	if (game.gig) { const st = game.gig.stops[game.gig.i]; icon(st.x, st.z, '#4adfff', game.gig.T.title, 8); }
	for (const q of [...modes.icons(), ...trips.icons(), ...story.icons(), ...theft.icons(), ...trophies.icons(), ...(daily?.icons() || []), ...disasters.icons()]) { if (q.area) { const [ax, ay] = toM(q.x, q.z); g.fillStyle = q.col + '40'; g.beginPath(); g.arc(ax, ay, q.area * k, 0, 7); g.fill(); } icon(q.x, q.z, q.col, q.label, q.r); }
	if (game.heist) icon(game.heist.target.x, game.heist.target.z, '#d23cff', '의뢰 목표');
	{ const q = biz.alarm(); if (q) icon(q.x, q.z, q.col, '🚨 강도', 8); }
	if (game.job) icon(game.job.target.x, game.job.target.z, '#ff9a3a', '배달지');
	if (online.on) for (const r of online.remotes()) { if (trips.crew.chase.hidden(r)) continue; const q = r.inn ? r.tgt : r.pos; icon(q.x, q.z, trips.crew.chase.tint(r) || (netplay.sameCrew(r) ? '#5dff9a' : '#38e8ff'), r.name); }
	drawPlaces(g, [...items, ...places.all().filter(q => shown(q, step)), ...local(...maps.from(0, 0), ...maps.from(cw, chh), k)].filter(q => !q.zone || !q.plain || step > 3).sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || a.tier - b.tier || (b.zone && b.z > 2010 ? 1 : 0) - (a.zone && a.z > 2010 ? 1 : 0)), toM, k, cw, chh);
	{ // player arrow, north-up
		const [mx, my] = toM(p.x, p.z), a = veh() ? veh().a : player.yaw;
		g.save(); g.translate(mx, my); g.rotate(Math.PI - a);
		g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2.5;
		g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.stroke(); g.fill(); g.restore();
	}
	// legend
	const leg = legend(k), [midX, midZ] = maps.from(cw / 2, chh / 2);
	{ // which part of town the middle of the map lies in, and what this step of zooming tells
		const t = step ? SE.inSeoul(midX, midZ) ? SE.guAt(midX, midZ) : districtName(midX, midZ) || '바다' : '전체 지도', u = `${step + 1}/${STEPS.length} ${STEPS[step].name} · ${STEPS[step].say}`; g.font = '800 15px system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif'; const a = g.measureText(t).width; g.font = '700 11px system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif'; const b = g.measureText(u).width, y = chh - 21;
		g.fillStyle = 'rgba(10,18,17,.86)'; g.beginPath(); g.roundRect?.(cw / 2 - (a + b + 34) / 2, y - 14, a + b + 34, 28, 14); g.fill(); txt(t, cw / 2 - (a + b + 34) / 2 + 12, y, '#8fe3ff', 15); txt(u, cw / 2 - (a + b + 34) / 2 + 22 + a, y, '#fff', 11, 700);
	}
	if (mouse.pad) { // a gamepad marks the middle of the map
		g.strokeStyle = '#000'; g.lineWidth = 5; for (let i = 0; i < 2; i++) { g.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cw / 2 + x * 6, chh / 2 + y * 6); g.lineTo(cw / 2 + x * 18, chh / 2 + y * 18); } g.stroke(); g.strokeStyle = '#ff4fd8'; g.lineWidth = 2.5; }
		txt(`${gamepad.name('A')} 목적지 · ${gamepad.name('R2')}/${gamepad.name('L2')} 확대·축소 · ${gamepad.name('B')} 닫기`, 16, chh - 48, '#fff', 12, 800);
	}
	if (cw < 700) return; // no room on a phone
	const lw = 150, lh = 16 * leg.length + 30;
	g.fillStyle = 'rgba(10,18,17,.82)'; g.beginPath(); g.roundRect?.(8, 8, lw, lh, 8); g.fill();
	txt('확대하면 더 자세히 나와요', 16, 20, '#e7ca79', 10, 800);
	leg.forEach(([col, t], i) => { const y = 38 + i * 16; g.fillStyle = col; g.beginPath(); g.arc(20, y, 5, 0, 7); g.fill(); txt(t, 31, y, '#fff', 11, 700); });
}

// ================================================================ HUD
let toastT = 0;
const hint = html => mouse.pad ? gamepad.label(html) : keymap.kbd(html); // <kbd>F</kbd> in a hint -> the button of the gamepad, or the player's own key
const msgLog = [];
function toast(msg) { if (!isTouch && !mouse.pad) msg = keymap.say(msg); msgLog.unshift([S.clock, msg]); msgLog.length = Math.min(msgLog.length, 40); const t = $('toast'); t.textContent = msg; t.classList.add('show'); toastT = 3; }
function updateHUD(dt) {
	toastT -= dt; if (toastT <= 0 && $('toast').classList.contains('show')) $('toast').classList.remove('show');
	const h = Math.floor(S.clock / 60), m = Math.floor(S.clock % 60);
	$('clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · ${['일', '월', '화', '수', '목', '금', '토'][today().w]}요일`;
	$('cash').textContent = fmt(S.cash);
	const w = weapon(), am = S.ammo[player.weapon];
	$('wname').textContent = player.car ? player.car.V.name : w.name;
	$('ammo').textContent = player.car ? `차체 ${Math.round(player.car.health)}%` : w.cap ? (player.reload > 0 ? (GP.spec(w.type)?.kind === 'shells' ? `재장전 ${am.mag}` : '재장전…') : `${am.mag} / ${am.res}`) : w.cash ? gestures.powerText() : '—';
	if (astra.active()) { $('wname').textContent = astra.tier.name; $('ammo').textContent = `에너지 ${Math.round(astra.state.energy)}`; }
	$('hp').style.width = S.health + '%'; $('hpv').textContent = Math.round(S.health);
	$('armorBox').hidden = !S.vest;
	if (S.vest) { const v = AR.VESTS[S.vest]; $('armorName').textContent = `방탄복 Lv.${S.vest}`; $('armorV').textContent = S.armor > 0 ? `${Math.ceil(S.armor)} / ${v.max}` : '파손'; $('armorBar').style.width = S.armor / v.max * 100 + '%'; }
	if ($('needs')) $('needs').textContent = `🍙 ${Math.round(S.hunger ?? 100)} · ⚡ ${Math.round(S.energy ?? 100)}${street.drunk ? ` · 🍺 ${Math.round(street.drunk * 100)}` : ''} · ${WX[S.weather || 'clear'].name}${seoulNow.on ? ' ' + seoulNow.temp() : ''}`;
	$('hp').style.background = S.health < 30 ? 'linear-gradient(90deg,#d0533f,#e88a5a)' : '';
	game.crimeFlash = Math.max(0, game.crimeFlash - dt);
	$('stars').textContent = '★'.repeat(game.wanted) + '☆'.repeat(Math.max(0, MAX_STARS - game.wanted));
	$('stars').classList.toggle('flash', game.crimeFlash > 0 && Math.floor(game.time * 6) % 2 === 0);
	const calls = !game.wanted && eyes.pending, mmss = t => `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
	document.querySelector('.stats').classList.toggle('calm', !game.wanted && !calls);
	$('wantedText').textContent = calls ? `${calls.men ? `📞 목격자 ${calls.men}명 · 신고까지` : '📹 CCTV 확인 중 ·'} ${calls.left}초` : !game.wanted ? '수배 없음' : game.masked ? eyes.doubt > .12 ? '경찰이 의심하고 있어요!' : `못 알아보는 중 · 해제까지 ${mmss(Math.ceil((loseTime() - game.unseen) / eyes.FAST))}` : !game.sighted && game.unseen > 2 ? `시야에서 벗어남 · 해제까지 ${mmss(Math.ceil(loseTime() - game.unseen))}` : `경찰 수배 ${game.wanted}단계`;
	$('escapeBar').hidden = !game.wanted && !calls; $('escape').style.width = (calls ? calls.part : game.masked && eyes.doubt > .12 ? eyes.doubt : game.escape) * 100 + '%'; $('escape').style.background = calls || game.masked && eyes.doubt > .12 ? '#ff9a3a' : '#9fd7c9';
	$('loc').textContent = game.inside ? game.inside.name : districtName(player.pos.x, player.pos.z);
	$('speedo').hidden = !veh(); if (veh()) { const k = String(headlights.state(veh(), true)); if ($('lampBtn').dataset.lamp !== k) $('lampBtn').dataset.lamp = k; } $('controls').hidden = !!veh() || !!game.ride || tut.on || !!game.inside;
	if (player.car) { // figures, three thin bars, and the lamps of deck.js
		const c = player.car, bar = (id, v) => { const e = $(id), on = v != null; if (e.hidden === on) e.hidden = !on; const k = on ? Math.round(v * 100) / 100 : 0; if (on && e.f !== k) { e.f = k; e.style.setProperty('--f', k); } }, set = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, tank = c.V.light ? null : clamp(carFuel(c) / tankSize(c), 0, 1), nos = nosOf(c.V) ? c.nos ?? 1 : null;
		set('kmh', String(Math.round(Math.abs(c.vf) * 3.6))); set('gearHud', c.ap || c.taxi ? 'A' : c.gear || 'D'); bar('spFuel', tank); $('spFuel').classList.toggle('low', tank != null && tank < .12); bar('spNos', nos); bar('spPsi', c.V.turbo ? c.psi || 0 : null); if (isTouch && nos != null) { const k = Math.round(nos * 50) * 2 + '%'; if ($('nosBtn').ring !== k) $('nosBtn').style.setProperty('--cd', $('nosBtn').ring = k); }
		if (!isTouch) set('carname', c.V.name + (c.V.light === 'bicycle' ? ' · SHIFT 전력 질주' : '') + (c.V.sky ? ` · 날기 ${skyCar.flies() ? '켬' : '끔'} [I] · 벽 ${skyCar.sticks() ? '켬' : '끔'} [O]` : '') + (snd.station() ? ` · ♪ ${snd.station()}` : ''));
	}
	const scoped = S.view === 'first' && mouse.right && weapon().scope && !veh() && !game.ride && !player.hands?.R;
	if (pool.cab) { $('kmh').textContent = Math.round(Math.abs(pool.cab.vf) * 3.6); $('gearHud').textContent = '👥'; $('carname').textContent = `${pool.cab.V.name} · 운전 ${pool.host?.name || ''}`; }
	const showCross = (veh() ? !isMelee(weapon()) : true) && (S.view === 'third' || isMelee(weapon()) || !mouse.right || !!veh());
	$('cross').hidden = astra.active() ? false : game.fair ? !game.fair.cross : !showCross || !!game.ride || (S.view === 'first' && isMelee(weapon()));
	$('dot').hidden = astra.active() || !(S.view === 'first' && isMelee(weapon()));
	$('scopeOv').hidden = !scoped; player.vm.group.visible &&= !scoped;
	game.hitMark = Math.max(0, game.hitMark - dt);
	$('cross').classList.toggle('hit', game.hitMark > 0);
	const spread = (weapon().spread || 0) * (player.aim > .5 ? .45 : 1) * (player.k > .5 ? 1.6 : 1);
	$('cross').style.transform = `scale(${1 + spread * 12})`;
	game.hurt = Math.max(0, game.hurt - dt * .6);
	grade && (grade.uniforms.hurt.value = Math.max(game.hurt * .7, S.health < 25 ? .35 + Math.sin(game.time * 5) * .1 : 0));
	let obj;
	if (game.heist) obj = `<b>${game.heist.title}</b>${game.heist.goal} · 보수 ${fmt(Math.round(game.heist.pay * crewJob.pay(game.heist) * nerve()))}${crewJob.line() ? ' · ' + crewJob.line() : ''}`;
	else if (!game.inside && S.gold) obj = living.vault.hud();
	else if (!game.wanted && !calls && !game.job && theft.hud()) obj = theft.hud();
	else if (game.job) obj = `<b>배달 업무</b>${game.job.target.name}까지 이동하세요 · 보수 ${fmt(game.job.pay)}`;
	else if (game.wanted && crewJob.waiting) obj = `<b>경찰 추격</b>나는 따돌렸어요. ${crewJob.waiting}님도 따돌리면 별이 함께 사라져요.`;
	else if (game.wanted >= 6) obj = `<b>🪖 군대 출동${army?.level ? ` · ${army.level + 1}단계` : ''}</b>전투기 ${army?.downs || 0}대 격추${army?.next ? ` · ${army.next}대면 군대가 더 세져요` : ' · 군대 총출동'}. 빨간 조준선이 보이면 비키고, 건물 뒤로 숨으세요.`;
	else if (calls) obj = `<b>신고하는 중</b>머리 위에 표시가 뜬 사람이 전화를 끝내면 수배가 붙어요. 겨누면 겁을 먹고 그만둬요. CCTV는 쏘면 부서져요.`;
	else if (game.wanted) obj = `<b>경찰 추격</b>${eyes.wantedFor() ? `경찰이 아는 것: ${eyes.wantedFor()}. ` : ''}${game.masked ? '지금 모습은 경찰이 몰라요. 가까이 가거나 총을 겨누면 들켜요.' : '눈을 피한 뒤 옷이나 차를 바꾸면 못 알아봐요. 미니맵의 깜박이는 점이 경찰입니다.'}`;
	else if (earn?.line) obj = earn.line;
	else obj = `<b>자유 탐험</b>J 키나 폰의 📖 스토리에서 ${story?.finished ? '미션을 다시 하거나' : '미션을 이어서 하거나'}, 시장에서 배달 일을 받아 보세요.`;
	if (game.inside) obj = game.inside.kind === 'home' ? `<b>${game.inside.name}</b>R로 가구를 사서 꾸미세요. 가구 앞에서 F로 사용, R로 옮기기.` : game.inside.kind === 'bldg' ? `<b>${game.inside.name}</b>안쪽 계단과 엘리베이터로 다른 층과 옥상에 갈 수 있어요.` : '<b>지하 격투장</b>베팅 책상에서 상대를 고르고 철창 안에서 싸우세요.';
	if (game.inside) obj = living.vault.hud() || obj; if (!game.wanted || game.inside) obj = living.robbery.hud() || obj;
	if (game.gig) { const st = game.gig.stops[game.gig.i]; obj = `<b>${game.gig.T.title}</b>${st.label}${st.name ? ' · ' + st.name : ''} (${game.gig.i + 1}/${game.gig.stops.length}) · 파란 표시`; }
	if (player.car?.taxi) obj = `<b>택시 이동 중</b>요금 약 ${fmt(Math.max(3, Math.round(3 + (player.car.dist || 0) / 1609 * 2.5)))} · F로 하차`;
	if (game.funTxt) obj = `<b>도전</b>${game.funTxt}`;
	if (game.story) obj = `<b>📖 ${story.title}</b>${story.line()}`;
	if (game.drone || game.ride) obj = game.objOverride || obj;
	const bt = buffText(); if (bt) obj += `<br><small style="color:#9fe0b0">${bt}</small>`;
	STILL.html($('objective'), isTouch || mouse.pad ? gamepad.label(obj) : keymap.say(hint(obj))); document.body.classList.toggle('trip', !!trips?.busy || !!game.story);
}

// ================================================================ pause menu & settings
function openPause() {
	uiOpen = 'pause'; $('pause').hidden = false; fillHomes(); document.exitPointerLock?.();
	showTimeRows(); $('ridersSel').value = S.riders || 'normal'; $('qPause').value = S.quality; $('realPause').value = S.real || 'auto'; $('viewSel').value = S.view; $('sens').value = S.sens; $('fov').value = S.fov; $('volSfx').value = S.volSfx ?? 1; $('volMusic').value = S.volMusic ?? 1; $('flyInv').value = S.flyInvert ? 'on' : 'off'; $('runMode').value = S.runMode || 'auto'; $('wheelSens').value = S.wheelSens || 2.4; $('wheelSensV').textContent = (S.wheelSens || 2.4).toFixed(1); $('orientSel').value = S.orient || 'landscape'; $('autoResSel').value = S.autoRes === false ? 'off' : 'on';
	$('fpsSel').value = S.showFps ? 'on' : 'off';
	$('uRTSel').value = S.uRT === false ? 'off' : 'on'; $('uShaftSel').value = S.uShaft === false ? 'off' : 'on'; $('uLensSel').value = S.uLens === false ? 'off' : 'on'; $('uGISel').value = S.uGI === false ? 'off' : 'on'; showUltraRows();
	updateAdminBadge();
}
function showUltraRows() { // switches for the heavy ultra effects; automatic resolution never touches ultra on a computer
	document.querySelectorAll('.ultraRow').forEach(r => r.hidden = !ultra?.on); if (!ultra?.rays) $('uRTRow').hidden = $('uGIRow').hidden = true; $('autoResRow').hidden = S.quality === 'ultra' && !isMobile;
}
function closePause() { $('pause').hidden = true; uiOpen = null; lockPointer(); save(); }
$('resume').onclick = closePause;
// ---------------------------------------------------------------- reward codes / admin panel
const CODES = {
	'방독면': () => {
		if ((S.usedCodes ||= []).includes('방독면')) return '이미 받은 코드예요';
		S.usedCodes.push('방독면');
		S.weapons = MD.WEAPONS.map((w, i) => w.limited ? !!S.weapons[i] : !w.dev || superDev()); S.ammo = MD.WEAPONS.map(w => ({ mag: w.cap, res: w.reserve })); S.cash += 100000;
		save(); return '🎁 방독면 보상! 모든 총기 + $100,000';
	},
};
// the developer code is not readable here on purpose: codes.js
function becomeAdmin() {
	if (S.admin) return '이미 관리자예요';
	Object.assign(S, { admin: true, adminId: DEV_ID, infAmmo: true, noWanted: true }); maxSkills();
	save(); return '👑 관리자가 되었어요! 능력치 최대 · 아래 관리자 화면에서 조정하세요';
}
function becomeSuper() {
	if (superDev()) return '이미 켜져 있어요';
	const was = S.admin; Object.assign(S, { admin: true, adminId: DEV_ID, superDev: true, superId: SUPER_ID, god: true }); if (!was) { Object.assign(S, { infAmmo: true, noWanted: true }); maxSkills(); }
	MD.WEAPONS.forEach((w, i) => { if (w.dev) { S.weapons[i] = true; S.ammo[i] = { mag: w.cap, res: w.reserve }; } });
	save(); return '🛠 개발자 전용 무기·옷·차가 켜졌어요! 관리자 화면에서 쓸 수 있어요';
}
function plainAgain() { if (!online.plain || !S.admin || superDev()) return; admin.close(); S.admin = S.superDev = false; save(); updateAdminBadge(); }
function updateAdminBadge() { if (account.open) door.keep(superDev() ? 'super' : S.admin ? 'dev' : null); fitting?.refresh(); $('adminBadge').hidden = $('admBtn').hidden = $('adminOpen').hidden = !S.admin; stripDev(); if (player && !S.weapons[player.weapon]) selectWeapon(0); }
$('adminOpen').onclick = () => { closePause(); admin.open(); };
$('codeGo').onclick = async () => {
	const go = $('codeGo'), text = $('codeIn').value; if (go.disabled || !text.trim()) return;
	const f = CODES[text.replace(/\s+/g, '').toLowerCase()]; let msg = f?.();
	if (!f) {
		go.disabled = true; $('codeMsg').textContent = '확인 중…';
		const k = await whichCode(text).catch(e => console.warn(e)); go.disabled = false;
		msg = k === 'dev' ? online.plain && !superDev() ? '' : becomeAdmin() : k === 'super' ? becomeSuper() : k === 'link' ? '연결에 문제가 없어요' : '';
	}
	$('codeMsg').textContent = msg || '잘못된 코드예요'; $('codeIn').value = ''; $('codeIn').blur();
	if (msg) { toast(msg); updateAdminBadge(); }
};
$('codeIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('codeGo').click(); });
$('codeIn').addEventListener('keyup', e => e.stopPropagation());

// ================================================================ weather and disasters
let sosT = 0;
function sosAlert(title, text) { // like the emergency messages phones get
	$('sosTitle').textContent = title; $('sosText').textContent = text; $('sos').classList.add('show'); clearTimeout(sosT); sosT = setTimeout(() => $('sos').classList.remove('show'), 9000);
	msgLog.unshift([S.clock, `🚨 ${title} · ${text}`]); msgLog.length = Math.min(msgLog.length, 40);
	if (!snd.alarm()) for (let i = 0; i < 6; i++) setTimeout(() => sfxTone(i % 2 ? 960 : 770, .3, 'square', .05), i * 320);
}
function holdWeather(on) { const e = weather.st.ev, p = here(); shared.hold(on, { k: S.weather, e: weather.st.e, id: e?.seed ?? 1, x: Math.round(e?.x ?? p.x), z: Math.round(e?.z ?? p.z) }); }
function setWeather(k) { weather.set(k); } // weather and disasters are made further down, next to the characters' brains
const wetGrip = () => weather.grip(); // how well tyres hold on the road right now

// ================================================================ fuel & gas stations
const TANK_BASE = { bike: 15, superbike: 18, goldBike: 18, mintHyper: 80, scooter: 7, cruiser: 19, hyper: 80, hyperEV: 90, hyperTrack: 75, haetae: 90, yunseul: 70, kalsae: 85, solgae: 75, mir: 100, hyeonmu: 140, bulgasari: 260, samjok: 320, devcar: 80, pickup: 90, offroad: 110, police: 70, bigSuv: 85, coupeSuv: 67, gwagon: 96, zcoupe: 76 };
function tankSize(c) { if (c.V.light) return 1; const lv = S.carMods?.[c.ownIdx]?.tank || 0; return (TANK_BASE[c.type] || 55) * (1 + lv); }
function carFuel(c) { if (c.V.light) return c.fuel = 1; if (c.fuel == null) c.fuel = c.ownIdx != null && S.carFuel?.[c.ownIdx] != null ? S.carFuel[c.ownIdx] : tankSize(c) * (.5 + rand() * .5); return c.fuel; }
function burnFuel(c, dt) {
	if (c.V.light || c.V.dev) return;
	carFuel(c);
	// game-scaled: about 2.5 L per km, more for fast cars and hard throttle
	const use = Math.abs(c.vf) * dt / 1000 * 2.5 * (c.V.speed / 50) * (.4 + .6 * c.throttle) * (c.nosOn ? 2 : 1) + (c.throttle > 0 ? dt * .004 : 0);
	c.fuel = Math.max(0, c.fuel - use);
	if (c.ownIdx != null) { (S.carFuel ||= {})[c.ownIdx] = c.fuel; }
	if (c.fuel <= 0) { c.throttle = 0; if (!c.dryWarn) { c.dryWarn = true; toast('연료가 떨어졌습니다'); if (c === player.car) offerFuelDelivery(c); } }
	else if (c.fuel / tankSize(c) < .12 && !c.lowWarn) { c.lowWarn = true; toast('연료 부족 · 지도의 주유소(OIL 24)를 찾으세요'); }
}
// small yes/no bar (works on touch: plain buttons)
function askBar(text, yes, onYes) {
	$('askText').textContent = text; $('askYes').textContent = yes; $('askBar').hidden = false;
	const close = () => { $('askBar').hidden = true; $('askYes').onclick = $('askNo').onclick = null; };
	$('askYes').onclick = () => { close(); onYes(); }; $('askNo').onclick = close;
	clearTimeout(askBar.t); askBar.t = setTimeout(close, 15000);
}
// fuel delivery: a tanker pickup drives to the car through the streets and fills it, at a steep price
const DELIVERY_FEE = 900, DELIVERY_FUEL_X = 3;
const deliveryPrice = c => Math.round(DELIVERY_FEE + (tankSize(c) - carFuel(c)) * FUEL_PRICE * DELIVERY_FUEL_X);
function offerFuelDelivery(c) {
	if (game.fuelRun) return;
	askBar(`⛽ 연료가 떨어졌어요. 주유 배달을 부를까요? (${fmt(deliveryPrice(c))})`, '부르기', () => callFuelDelivery(c));
}
function callFuelDelivery(c) {
	if (!c) { toast('타고 있거나 최근 탄 차가 없습니다'); return false; }
	if (game.fuelRun) { toast('주유 배달 트럭이 이미 오고 있어요'); return false; }
	const price = deliveryPrice(c);
	if (S.cash < price) { toast(`현금이 부족합니다 · 배달비 ${fmt(price)}`); return false; }
	// start on a street 90-170 m away so it visibly drives in
	let best = null; const near = SE.inSeoul(c.pos.x, c.pos.z) ? nodesNear(c.pos.x, c.pos.z, 400) : NODES;
	for (let k = 0; k < 400 && near.length && !best; k++) {
		const [i, j] = near[(rand() * near.length) | 0], N = nodeXZ(i, j), d = Math.hypot(N.x - c.pos.x, N.y - c.pos.z);
		if (d > 90 && d < 170 + k * 2 && !cars.some(o => Math.hypot(o.pos.x - N.x, o.pos.z - N.y) < 10)) best = [i, j, N];
	}
	if (!best) { const [i, j] = nearestNode(c.pos.x + 120, c.pos.z); best = [i, j, nodeXZ(i, j)]; }
	const [i, j, N] = best;
	const truck = new Car('van', '#e0761e', N.x, N.y, Math.atan2(c.pos.x - N.x, c.pos.z - N.y), { ai: { mode: 'deliver', dest: c, node: [i, j] } });
	truck.fuelTruck = truck.oneOff = true; truck.driver = 'npc';
	game.fuelRun = { truck, car: c, t: 0, fillT: 0, price };
	toast(`⛽ 주유 배달 트럭 출발 · 약 ${Math.round(Math.hypot(N.x - c.pos.x, N.y - c.pos.z))}m · 도착하면 ${fmt(price)}`);
	return true;
}
function updateFuelRun(dt) {
	const r = game.fuelRun; if (!r) return;
	const { truck, car } = r; r.t += dt;
	if (r.leaving) { if (!cars.includes(truck) || truck.pos.distanceTo(player.pos) > 160 || r.t > 60) { truck.remove(); game.fuelRun = null; } return; }
	if (!cars.includes(truck) || truck.wrecked || truck.health <= 0 || !cars.includes(car)) { game.fuelRun = null; toast('주유 배달이 취소됐어요'); return; }
	const d = Math.hypot(truck.pos.x - car.pos.x, truck.pos.z - car.pos.z);
	// stuck far away for too long: the driver finds a closer street
	if (r.t > 75 && d > 40) { const a = car.a + Math.PI, x = car.pos.x + Math.sin(a) * 22, z = car.pos.z + Math.cos(a) * 22; truck.pos.set(x, 0, z); truck.vel.set(0, 0); truck.vf = 0; truck.a = car.a; r.t = 40; }
	if (d < 16 && Math.abs(truck.vf) < 1.5) {
		if (!r.fillT) toast('⛽ 배달 트럭 도착 · 주유 중…');
		r.fillT += dt;
		if (r.fillT > 3) {
			const pay = Math.min(S.cash, deliveryPrice(car));
			S.cash -= pay; car.fuel = tankSize(car); car.dryWarn = car.lowWarn = false; if (car.ownIdx != null) (S.carFuel ||= {})[car.ownIdx] = car.fuel;
			toast(`⛽ 가득 주유 완료 · ${fmt(pay)}`); sfxTone(500, .2, 'sine', .06); save();
			const [i, j] = nearestNode(truck.pos.x, truck.pos.z), nb = neighbors(i, j);
			truck.ai = { from: [i, j], to: nb[(rand() * nb.length) | 0], mode: 'traffic' }; r.leaving = true; r.t = 0;
		}
	} else r.fillT = 0;
}
function gasStations() { return world.lots.filter(L => L.special === 'gas').map(L => ({ x: L.x0 + 15, z: L.z0 + 20 })); }
const FUEL_PRICE = 1.05; // $ per litre (~$4/gal)

// ================================================================ hunger & fatigue
function updateNeeds(dt) {
	const gm = dt * (gameSpeed() || 1); // game minutes
	S.hunger = clamp((S.hunger ?? 100) - gm * 100 / 720, 0, 100);   // empty after 12 game hours
	S.energy = clamp((S.energy ?? 100) - gm * 100 / 1200, 0, 100);  // tired after 20 game hours
	if (S.hunger <= 0 && !isGod()) S.health = Math.max(1, S.health - dt * .4);
	body.update(dt, !veh() && player.run > .5 && player.onGround); street.update(dt, !veh() && player.run > .5 && player.onGround && !player.swim);
	if (S.hunger < 20 && !game.hungerWarn) { game.hungerWarn = true; toast('배고파요 · 편의점에서 뭐라도 먹으세요'); }
	if (S.hunger > 30) game.hungerWarn = false;
	if (S.energy < 15 && !game.sleepWarn) { game.sleepWarn = true; toast('너무 피곤해요 · 집에서 자거나 커피를 드세요'); }
	if (S.energy > 25) game.sleepWarn = false;
	if (grade && S.energy < 15) grade.uniforms.hurt.value = Math.max(grade.uniforms.hurt.value, .12 + Math.sin(game.time * 1.3) * .06);
}
const needSpeed = () => body.speed() * (S.hunger < 10 ? .8 : 1) * street.slow();

// ================================================================ car radio (recorded music, streamed by sound.js)
function radioNext() {
	const nm = snd.radioNext();
	toast(nm ? `📻 ${nm}` : '📻 라디오 끔');
}

// ================================================================ random street events
const events = { t: 90, cur: null };
function startEvent(want) {
	if (schools?.near(player.pos)) return; // nothing bad happens at a school
	const free = npcs.filter(n => !n.safe && !n.dead && !n.cop && !n.mob && !n.hostile && n.pos.distanceTo(player.pos) > 25 && n.pos.distanceTo(player.pos) < 70);
	if (!free.length) return;
	let kind = want || ['snatch', 'crash', 'robbery', 'help'][(rand() * 4) | 0], n = free[(rand() * free.length) | 0];
	if (kind === 'robbery') { const a = free.find(q => q.armed); if (a) n = a; else kind = 'snatch'; }
	if (kind === 'snatch') { n.flee = 30; n.thief = true; events.cur = { kind, n, t: 45 }; toast('🚨 날치기! 가방을 훔쳐 달아나는 사람을 붙잡으세요 (빨간 점)'); }
	else if (kind === 'robbery') { n.hostile = 40; n.robber = true; events.cur = { kind, n, t: 50 }; toast('🚨 강도 발생! 무장 강도를 제압하세요 (빨간 점)'); }
	else if (kind === 'crash') {
		const [i, j] = nearestNode(player.pos.x + (rand() - .5) * 120, player.pos.z + (rand() - .5) * 120), N = nodeXZ(i, j);
		const c = cars.find(c => c.ai && !c.police && !c.modeCar && !c.oneOff && !c.V.light && !c.wrecked && c.pos.distanceTo(player.pos) > 60);
		if (!c) return;
		c.ai = { mode: 'idle' }; c.pos.set(N.x + 7, 0, N.y + 2.5); c.a = rand() * 6; c.health = 25; c.sync(); smoke(c.pos.clone().add(new V3(0, 1.2, 0)), 0x777777, 2, 4);
		events.cur = { kind, c, x: c.pos.x, z: c.pos.z, t: 90, hold: 0 }; toast('🚑 교통사고 발생! 현장에 가서 부상자를 도와주세요 (주황 점)'); rescue.adopt(c, 30);
	} else { events.cur = { kind, n, t: 60, hold: 0 }; n.flee = 0; n.waitHelp = true; toast('🙋 도움 요청! 길 잃은 시민에게 가서 말을 걸어 주세요 (주황 점)'); }
}
function endEvent(ok, msg, pay = 0) {
	const e = events.cur; if (!e) return;
	if (e.c?.ai && !e.c.wrecked && !e.c.scene) { // towed away: back on the road somewhere else
		if (!spawnTraffic(e.c, true)) e.c.ai = { mode: 'traffic', from: nearestNode(e.c.pos.x, e.c.pos.z), to: neighbors(...nearestNode(e.c.pos.x, e.c.pos.z))[0] };
		e.c.health = 100; fxi.fix(e.c);
	}
	if (e.n) { e.n.thief = e.n.robber = e.n.waitHelp = false; }
	if (ok) { S.cash += pay; toast(`${msg} · 보상 ${fmt(pay)}`); sfxTone(880, .15, 'sine', .1); } else if (msg) toast(msg);
	events.cur = null; events.t = 120 + rand() * 180;
}
function updateEvents(dt) {
	if (window.eungaeOnline?.on && false) return;
	const e = events.cur;
	if (!e) { if (!game.heist && !game.wanted && !game.story && !trips?.xmas.racing && (events.t -= dt * seoulNow.busy()) <= 0) startEvent(); return ''; }
	e.t -= dt;
	if (e.kind === 'snatch') {
		if (e.n.dead || e.n.down || e.n.tied || e.n.pos.distanceTo(player.pos) < 1.6) return endEvent(true, '가방을 되찾았습니다', 5000 + ((rand() * 30) | 0) * 100), '';
		if (e.t <= 0 || e.n.pos.distanceTo(player.pos) > 140) endEvent(false, '도둑을 놓쳤습니다');
	} else if (e.kind === 'robbery') {
		if (e.n.dead || e.n.armHurt || e.n.down || e.n.tied) return endEvent(true, '강도를 제압했습니다', 10000 + ((rand() * 50) | 0) * 100), '';
		if (e.t <= 0) endEvent(false, '강도가 달아났습니다');
	} else {
		const tx = e.kind === 'crash' ? e.x : e.n.pos.x, tz = e.kind === 'crash' ? e.z : e.n.pos.z;
		if (e.kind === 'help' && e.n.dead) return endEvent(false, '도움 요청이 끝났습니다'), '';
		const d = Math.hypot(tx - player.pos.x, tz - player.pos.z);
		if (d < 4 && !player.car) {
			e.hold += dt; const need = e.kind === 'crash' ? 5 : 2;
			if (e.hold >= need) return endEvent(true, e.kind === 'crash' ? '부상자를 구조했습니다' : '길을 안내해 줬습니다', e.kind === 'crash' ? 8000 : 4000), '';
			return `${e.kind === 'crash' ? '응급 처치' : '길 안내'} 중… ${Math.round(e.hold / need * 100)}%`;
		}
		e.hold = 0;
		if (e.t <= 0) endEvent(false, e.kind === 'crash' ? '구급차가 먼저 도착했습니다' : '시민이 떠났습니다');
	}
	return '';
}
function eventPos() { const e = events.cur; if (!e) return null; return e.kind === 'crash' ? { x: e.x, z: e.z, col: '#ff9a3a' } : { x: e.n.pos.x, z: e.n.pos.z, col: e.kind === 'help' ? '#ff9a3a' : '#ff3030' }; }


// ================================================================ police helicopter, roadblocks, hiding
function makeHeli() {
	const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x1b2433, metalness: .5, roughness: .35 }), white = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: .3, roughness: .4 }), glass = new THREE.MeshPhysicalMaterial({ color: 0x223344, roughness: .05, metalness: .2, transparent: true, opacity: .7 });
	const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 2.2, 6, 14), dark); body.rotation.x = Math.PI / 2; g.add(body);
	const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(1.12, 1.2, 4, 14, 1), white); stripe.rotation.x = Math.PI / 2; stripe.scale.set(1, 1, .4); stripe.position.y = -.35; g.add(stripe);
	const nose = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass); nose.rotation.x = Math.PI / 2; nose.position.z = 1.5; g.add(nose);
	const boom = new THREE.Mesh(new THREE.CylinderGeometry(.18, .32, 4.8, 10), dark); boom.rotation.x = Math.PI / 2; boom.position.set(0, .3, -3.8); g.add(boom);
	const fin = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.2, .7), dark); fin.position.set(0, .8, -6); g.add(fin);
	for (const sx of [-1, 1]) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3.4, 8), white); sk.rotation.x = Math.PI / 2; sk.position.set(sx * .9, -1.45, .2); g.add(sk); for (const z of [-.6, .9]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .5, 6), white); st.position.set(sx * .8, -1.2, z); g.add(st); } }
	const rotor = new THREE.Group(); rotor.position.y = 1.35; g.add(rotor);
	for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.28, .04, 5.2), dark); b.position.z = 2.6; const arm = new THREE.Group(); arm.rotation.y = i * Math.PI / 2; arm.add(b); rotor.add(arm); }
	const tr = new THREE.Group(); tr.position.set(.15, .8, -6.1); g.add(tr); for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.3, .12), dark); b.rotation.x = i * Math.PI / 2; tr.add(b); }
	const beam = new THREE.Mesh(new THREE.ConeGeometry(6, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4d0, transparent: true, opacity: .1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, forceSinglePass: true }));
	beam.geometry.translate(0, -20, 0); beam.position.set(0, -1, 1.2); g.add(beam);
	g.traverse(o => { if (o.isMesh && o !== beam) o.castShadow = true; });
	g.userData = { rotor, tr, beam }; scene.add(g); return g;
}
function updateHeli(dt) {
	const h = game.heli, want = game.wanted >= 3 && game.time > (game.dispatchAt || 0) + 10;
	if (!h) {
		if (want && game.time > (game.heliNext || 0)) {
			const a = rand() * 6.28, m = makeHeli();
			game.heli = { m, pos: new V3(player.pos.x + Math.cos(a) * 260, 60, player.pos.z + Math.sin(a) * 260), hp: force().heli || 1000, ang: a, shootT: 3, leave: false };
			toast('🚁 경찰 헬기가 따라붙었습니다 · 지붕 밑으로 숨거나 격추하세요');
		}
		return false;
	}
	const m = h.m, u = m.userData;
	if (h.fly && h.hp > 0) { u.rotor.rotation.y += dt * 9; u.beam.visible = false; m.position.copy(h.pos); m.rotation.set(Math.sin(game.time * 3) * .14, m.rotation.y + dt * .6, Math.sin(game.time * 2.3) * .2); return false; } // in the suit's chain, or thrown
	u.rotor.rotation.y += dt * 40; u.tr.rotation.x += dt * 60;
	u.beam.visible = night.value > .3;
	if (!want) h.leave = true;
	const tgt = h.leave ? new V3(h.pos.x + (h.pos.x - player.pos.x), 80, h.pos.z + (h.pos.z - player.pos.z)) : (() => { h.ang += dt * .35; const at = game.trail || player.pos; const pc = !game.trail && player.car, k = pc ? 1.1 : 0, gy = Math.max(0, groundY(at.x, at.z)); return new V3(at.x + Math.cos(h.ang) * 30 + (pc ? pc.vel.x * k : 0), gy + (pc && pc.vel.length() > 25 ? 24 : 34), at.z + Math.sin(h.ang) * 30 + (pc ? pc.vel.y * k : 0)); })(); // it flies ahead of a fast car
	const d = tgt.clone().sub(h.pos), dl = d.length();
	h.pos.addScaledVector(d.normalize(), Math.min(dl, (player.car && !h.leave ? 38 + Math.min(34, player.car.vel.length() * .6) : 38) * dt));
	m.position.copy(h.pos);
	const look = player.pos.clone().sub(h.pos); m.rotation.set(-.08, Math.atan2(look.x, look.z), Math.sin(game.time) * .05);
	{ // the searchlight holds on to whoever it is after
		const aim = game.trail || player.pos; h.spot ||= new V3(aim.x, 0, aim.z); h.spot.lerp(new V3(aim.x, 0, aim.z), 1 - Math.exp(-3.5 * dt)); h.spot.y = groundY(h.spot.x, h.spot.z);
		if (!u.pool) { u.pool = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: smokeTex, color: 0xfff2cc, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 })); u.pool.rotation.x = -Math.PI / 2; u.pool.userData.skip = true; scene.add(u.pool); }
		u.pool.visible = u.beam.visible && !h.leave; u.pool.position.copy(h.spot).setY(h.spot.y + .2); u.pool.scale.setScalar(9);
		if (u.beam.visible) { m.updateMatrixWorld(); const to = m.worldToLocal(h.spot.clone()).sub(u.beam.position), l = to.length(); u.beam.scale.set(1, l / 40, 1); u.beam.quaternion.setFromUnitVectors(new V3(0, -1, 0), to.divideScalar(l)); }
	}
	if (h.leave && h.pos.distanceTo(player.pos) > 300) { if (u.pool) scene.remove(u.pool); scene.remove(m); h.dead = true; game.heli = null; return false; }
	// can it see you? (a roof between you and it hides you)
	const toP = player.pos.clone().add(new V3(0, 1, 0)).sub(h.pos), dist = toP.length();
	const seen = !h.leave && dist < 120 && raySolids(h.pos, toP.normalize(), dist) >= dist - 1.5 && !game.hiding && !dive.hidden && !game.masked;
	if (seen && game.wanted >= 3 && !player.dead && !schools?.peace() && !game.truce && (h.shootT -= dt) <= 0) {
		h.shot = ((h.shot || 0) + 1) % 4; h.shootT = h.shot ? .22 : 1.6 + rand() * 1.2; const F = force(); // four rounds, then a pause
		tracer(h.pos.clone().add(new V3(0, -1, 0)), player.pos.clone().add(new V3((rand() - .5) * 1.5, 1, (rand() - .5) * 1.5)));
		sfxShot('rifle', .5, 'rifle', false, h.pos); if (rand() < .3) hurtPlayer(F.dmg * .7, true, h.pos);
	}
	if (h.hp <= 0) {
		for (let i = 0; i < 14; i++) fireBlob(h.pos.clone().add(new V3((rand() - .5) * 3, (rand() - .5) * 2, (rand() - .5) * 3)), 3 + rand() * 3, .8, new V3((rand() - .5) * 4, 2, (rand() - .5) * 4), 0xff8a2a);
		sfxBoom(1); if (u.pool) scene.remove(u.pool); scene.remove(m); h.dead = true; game.heli = null; game.heliNext = game.time + 35; addWanted(1, 'heli'); toast('🚁 헬기 격추!'); return false;
	}
	return seen;
}
// a strip of spikes across the street somebody is driving along, far enough ahead to be seen: jump over it, or go round it
function laySpikes(far) {
	const c = player.car; if (!c || c.vel.length() < 12) return false; const v = c.vel.length(), dx = c.vel.x / v, dz = c.vel.y / v;
	for (const d of [far, far * .8]) {
		const x = c.pos.x + dx * d, z = c.pos.z + dz * d; if (surf(x, z) !== SURF.ROAD || LP.onRamp(x, z, 6)) continue; let half = 0; const on = (s, w) => surf(x - dz * s * w, z + dx * s * w) === SURF.ROAD, y0 = groundY(x, z);
		let a = 0, b = 0; while (a < 9 && on(1, a + .5)) a += .5; while (b < 9 && on(-1, b + .5)) b += .5; half = (a + b) / 2; if (half < 2 || half > 8.9 || Math.abs(groundY(x - dz * a, z + dx * a) - y0) > 1) continue; const m = (a - b) / 2;
		spikes.lay(x - dz * m, z + dx * m, dx, dz, half * .82); return true;
	}
	return false;
}
function updateRoadblocks() {
	if (game.wanted >= 4 && player.car && !game.story && game.time > (game.spikeNext || 0) && game.time > (game.dispatchAt || 0) + 15) { if (laySpikes(clamp(player.car.vel.length() * 2.6, 60, 130))) { game.spikeNext = game.time + 40 - game.wanted * 3; toast('⚠️ 전방에 스파이크! 피하거나 뛰어넘으세요'); } else game.spikeNext = game.time + 2; }
	if (game.wanted < 3 || game.time < (game.blockNext || 0) || game.time < (game.dispatchAt || 0) + 20) return;
	game.blockNext = game.time + 45 - game.wanted * 4;
	const v = player.car ? player.car.fwd : new THREE.Vector2(Math.sin(player.yaw), Math.cos(player.yaw));
	const ax = player.pos.x + v.x * 110, az = player.pos.z + v.y * 110;
	const [i, j] = nearestNode(ax, az), N = nodeXZ(i, j);
	if (Math.hypot(N.x - player.pos.x, N.y - player.pos.z) < 50) return;
	const up = cars.filter(c => c.block); if (up.length >= (isMobile ? 4 : 6) || up.some(c => Math.hypot(c.pos.x - N.x, c.pos.z - N.y) < 25)) return; // already blocked, or enough of them around
	const horiz = Math.abs(v.x) > Math.abs(v.y);
	for (const k of [-1, 1]) { const c = new Car('police', MD.VEHICLES.police.color, N.x + (horiz ? 0 : k * 2.6), N.y + (horiz ? k * 2.6 : 0), horiz ? 0 : Math.PI / 2, { ai: { mode: 'idle' }, driver: 'npc' }); c.siren = true; c.block = true; }
	{ const dx = horiz ? Math.sign(v.x) : 0, dz = horiz ? 0 : Math.sign(v.y); if (!game.story && surf(N.x - dx * 16, N.y - dz * 16) === SURF.ROAD) spikes.lay(N.x - dx * 16, N.y - dz * 16, dx, dz, 3.4); }
	toast('🚧 전방에 경찰 바리케이드!');
}
// hiding spots: your own houses/garages and the default home. F to hide while police can't see you.
function hideSpots() { return [world.pois.home, ...HOUSES.filter(h => S.houses?.includes(h.id)), ...GARAGES.filter(g => S.garages?.includes(g.id))].filter(Boolean); }
function updateHiding(dt) {
	if (!game.hiding) return '';
	player.model.visible = false; player.vel?.set(0, 0, 0);
	if (pressed.has('f') || !game.wanted) { game.hiding = false; player.model.visible = true; pressed.delete('f'); toast(game.wanted ? '은신처에서 나왔습니다' : '수배가 풀렸습니다 · 은신처에서 나왔습니다'); }
	return `은신 중 · 수배 해제 ${Math.round((game.escape || 0) * 100)}% · <kbd>F</kbd> 나가기`;
}

// ================================================================ gangs
// each gang hangs around its own part of town. Nothing to capture: beating a member just pays GANG_CASH.
const GANG_CASH = 2000;
const GANGS = [
	{ id: 'scorp', name: '붉은 전갈파', box: [.05, .62, .35, .95] },
	{ id: 'wolf', name: '푸른 늑대파', box: [.62, .58, .95, .95] },
	{ id: 'crow', name: '검은 까마귀파', box: [.68, .05, .95, .38] },
];
let gangAreas = [];
function setupGangs() {
	const I = { GX0: TOWN.RX[0] - 20, GX1: TOWN.RX.at(-1) + 20, GZ0: TOWN.RZ[0] - 20, GZ1: TOWN.RZ.at(-1) + 20 }, W = I.GX1 - I.GX0, H = I.GZ1 - I.GZ0;
	gangAreas = GANGS.map(g => { const [a, b, c, d] = g.box; return { ...g, x0: I.GX0 + W * a, x1: I.GX0 + W * c, z0: I.GZ0 + H * b, z1: I.GZ0 + H * d }; });
	delete S.turfs; delete S.turfKills; // left over from saves made when areas could be captured
	for (const n of npcs) if (!n.dead) gangify(n);
}
const gangAt = (x, z) => gangAreas.find(t => x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1);
function gangify(n) {
	if (n.cop) return;
	const t = gangAt(n.pos.x, n.pos.z);
	n.gang = t && rand() < .35 ? t.id : null;
	if (n.gang) n.armed = true;
}
function updateGangs() {
	const t = gangAt(player.pos.x, player.pos.z);
	if (t?.id !== game.gangArea) {
		game.gangArea = t?.id;
		if (t) toast(story?.beat(t.id) ? `🤝 ${t.name} 동네 · 이제 내 편이에요` : `⚠️ ${t.name}가 자주 나타나는 동네예요`);
	}
	if (!t || story?.beat(t.id)) return; // they gave up in the story
	// gang members get aggressive when you walk around armed near them
	const armedOut = !player.car && weapon().base !== 'fist' && !weapon().cash;
	for (const n of npcs) if (n.gang === t.id && !n.dead && !n.hostile && n.pos.distanceTo(player.pos) < (armedOut ? 18 : 8)) n.hostile = 25;
}
function gangKill(n) {
	const t = n.gang && gangAreas.find(q => q.id === n.gang); if (!t) return;
	for (const m of npcs) if (m.gang === t.id && !m.dead && m.pos.distanceTo(n.pos) < 40) m.hostile = 30;
	S.cash += GANG_CASH; did('gang'); toast(`${t.name} 조직원 처치 +${fmt(GANG_CASH)}`);
	save();
}

// ================================================================ skills (grow by doing)
const SKILLS = { stamina: '체력', driving: '운전', shooting: '사격', strength: '근력' };
const SKILL_RATE = 6; // v1.9: stats level up about 6x faster than before
function maxSkills() { S.skills = Object.fromEntries(Object.keys(SKILLS).map(k => [k, 100])); }
function skillUp(k, amt) {
	S.skills ||= { stamina: 0, driving: 0, shooting: 0, strength: 0 };
	const before = Math.floor(S.skills[k] / 10);
	S.skills[k] = Math.min(100, S.skills[k] + amt * SKILL_RATE);
	if (Math.floor(S.skills[k] / 10) > before) toast(`💪 ${SKILLS[k]} 능력치 상승 · ${Math.floor(S.skills[k])}/100`);
}
const skill = k => (S.skills?.[k] || 0) / 100;

// ---------------------------------------------------------------- developer tools (admin only)
// ---- 개발자 공간 (space.js): in with the car if there is one, back to where they came from
let spaceBack = null, wasInSpace = false;
const here = () => player.car ? player.car.pos : player.pos;
function moveTo(x, y, z) { devTeleport(x, z, true); here().y = y; camState.pos.set(x, y + 3, z); camera.position.copy(camState.pos); }
function enterSpace() {
	if (player.dead) { toast('부활한 뒤에 이동할 수 있어요'); return; }
	if (SP.inSpace(here().x)) return;
	if (modes.live || game.fight) { toast('하던 게임을 끝낸 뒤에 갈 수 있어요'); return; }
	living?.forceOut(); const p = here(); spaceBack = [p.x, p.y, p.z]; if (player.car) player.car.ap = null;
	moveTo(SP.MIDDLE[0], 0, SP.MIDDLE[1]); toast('🌌 개발자 공간 · 어디로 가도 땅이 끝없이 이어져요');
}
function leaveSpace() {
	if (!SP.inSpace(here().x) || player.dead) return;
	const h = world.pois.home, [x, y, z] = spaceBack || [h.x, CURB, h.z + 1.5]; moveTo(x, y, z); toast('마을로 돌아왔어요');
}
// what was left behind out there goes home, or away if it belongs to nobody
function clearSpace(keep) {
	for (const c of [...cars]) if (SP.inSpace(c.pos.x) && c !== player.car && !keep?.(c.pos)) { const own = c.ownIdx != null && !c.forSale, t = c.type, i = c.ownIdx; c.remove(); if (own) { const n = spawnOwned(t, i); if (game.lastCar === c) game.lastCar = n; } else if (game.lastCar === c) game.lastCar = null; }
	for (const n of npcs) if (SP.inSpace(n.pos.x) && !n.mob && !n.cop && !keep?.(n.pos)) placeNPC(n, null);
	for (const t in craft.units) { const u = craft.units[t]; if (u && u !== game.ride && SP.inSpace(u.pos.x) && !keep?.(u.pos)) craft.respawn(t); }
}
function spaceTick() {
	const p = here(), on = SP.inSpace(p.x);
	if (on && !S.admin && !player.dead) { if (game.ride) craft.leave(true); leaveSpace(); return; }
	if (!on) { if (wasInSpace) { wasInSpace = false; clearSpace(); } return; }
	wasInSpace = true; game.wanted = game.heat = 0; army?.clear(); // nobody to call the police
	const d = SP.wrapBy(p); if (!d) return;
	const near = q => SP.inSpace(q.x) && Math.hypot(q.x - p.x, q.z - p.z) < 1500; clearSpace(near);
	const all = new Set([player.pos, camState.pos, camera.position]); // some of these are one and the same vector
	for (const c of cars) if (near(c.pos)) all.add(c.pos); for (const n of npcs) if (near(n.pos)) all.add(n.pos);
	for (const t in craft.units) { const u = craft.units[t]; if (u && near(u.pos)) all.add(u.pos); }
	for (const b of bombs.flying) all.add(b.p); for (const b of bombs.charges) if (near(b.p)) all.add(b.p);
	for (const e of effects) if (e.obj && near(e.obj.position)) all.add(e.obj.position);
	for (const q of all) { q.x += d.x; q.z += d.z; }
	for (const c of cars) if (all.has(c.pos)) c.sync(0);
	craft.shift(d); render.f = DR.level ? 2 : 1; // shadows at once, too
}
// to the spot in the middle of the view
function blink() {
	if (player.dead || game.inside || game.ride || game.drone) { toast('지금은 쓸 수 없어요'); return; }
	const d = camera.getWorldDirection(new V3()), o = camera.position.clone(), far = 1200, t = raySolids(o, d, far), q = o.clone().addScaledVector(d, t >= far ? 150 : Math.max(0, t - .8));
	moveTo(q.x, seaFloor(q.x, q.z, t >= far ? 0 : q.y + .5), q.z);
}
function devTeleport(x, z, quiet) {
	living?.forceOut();
	const y = groundY(x, z) + .1;
	if (player.car) { const c = player.car; c.pos.set(x, 0, z); c.vel.set(0, 0); c.vf = 0; c.sync(); }
	else { player.pos.set(x, y, z); player.vel?.set(0, 0, 0); }
	camState.snap = true; if (!quiet) toast(`순간이동 (${Math.round(x)}, ${Math.round(z)})`);
}
let devHud = null;
function devOverlay() {
	if (!(S.admin && S.devFps)) { if (devHud) devHud.hidden = true; return; }
	if (!devHud) { devHud = document.createElement('div'); devHud.style.cssText = 'position:fixed;left:8px;bottom:40%;z-index:25;font:600 11px ui-monospace,monospace;color:#9fffa0;background:#000a;padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre'; document.body.append(devHud); }
	devHud.hidden = false;
	const now = performance.now(); devOverlay.f = (devOverlay.f || 0) + 1;
	if (now - (devOverlay.t || 0) > 500) {
		const fps = devOverlay.f * 1000 / (now - (devOverlay.t || now - 500)); devOverlay.f = 0; devOverlay.t = now;
		const i = renderer.info, p = player.car ? player.car.pos : player.pos;
		devHud.textContent = `FPS ${fps.toFixed(0)} · 해상도 ${(DR.scale * 100) | 0}%\n드로우콜 ${i.render.calls} · 삼각형 ${(i.render.triangles / 1e6).toFixed(2)}M\n위치 ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}\n차량 ${cars.length} · 시민 ${npcs.filter(n => !n.dead).length}/${npcs.length}\n시각 ${phoneClock()} · 게임속도 x${S.devSpeed || 1}`;
	}
}
const admin = createAdmin({
	riders: () => riders, devCar, rescue: () => rescue, boss: () => trips?.boss, rank: () => rank, seasons: () => seasons, fireworks: () => { if (yearly) yearly.party = 60; },
	get shared() { return shared; }, setClock, holdWeather,
	S, $, game, toast, save, fmt, AR, cars, npcs, CURB, WX, HOUSES, GARAGES, CRIMES, GIG_TYPES, TUNE: TU.TUNE, PAINTS, ATTS, SKILLS, WEAPONS: MD.WEAPONS, VEHICLES: MD.VEHICLES, KIT: MD.KIT, Car,
	get craft() { return craft; }, get living() { return living; }, get life() { return life; }, get biz() { return biz; }, get modes() { return modes; }, get online() { return online; },
	player: () => player, clock: phoneClock, setUi: v => { uiOpen = v; if (v) { keys.clear(); mouse.left = mouse.right = false; document.exitPointerLock?.(); } else lockPointer(); }, uiFree: () => !uiOpen && !photo.active,
	maxSkills, applyLook, applyTune, tankSize, spawnOwned, ownedCars, bringCar, enterCar, exitCar, selectWeapon, weaponCap, die, blast, scare, placeNPC, spawnTraffic, startDrone, endDrone, mapPlaces, setWaypoint, setWeather, startEvent, endEvent, startHeist, startGig, startJob, startTutorial, openShop,
	fixCar: c => { c.health = 100; c.damage = 0; fxi?.fix(c); },
	refreshAtts: () => { wCache.clear(); refreshAtts(); }, redrawSky: () => updateSky(0), teleport: devTeleport, enterSpace, leaveSpace, blink, inSpace: () => SP.inSpace(here().x), onOff: updateAdminBadge, saved: () => purse.save(), openNet: () => openNet(),
	phone: id => { openPhone(); phoneApp(id); }, openMap: () => { uiOpen = 'map'; $('bigmap').hidden = false; drawBigMap(); document.exitPointerLock?.(); },
	cancelJobs: () => { endHeist(false, '의뢰를 취소했습니다', true); endGig(false); endEvent(false, ''); if (game.job) { game.job = null; jobMarker.group.visible = false; } toast('하던 일을 모두 취소했습니다'); },
});
updateAdminBadge();
$('qPause').onchange = e => { S.quality = e.target.value; DR.scale = 1; DR.level = 0; DR.wait = 4; DR.hold = 0; setupPost(); showUltraRows(); try { ultra?.warm(); } catch (e) { console.warn(e); } save(); };
$('uRTSel').onchange = e => { S.uRT = e.target.value === 'on'; save(); };
$('uGISel').onchange = e => { S.uGI = e.target.value === 'on'; save(); };
$('uLensSel').onchange = e => { S.uLens = e.target.value === 'on'; save(); };
$('uShaftSel').onchange = e => { S.uShaft = e.target.value === 'on'; save(); };
$('disSel').onchange = e => { if (!S.admin) return; if (!shared.on) S.disasters = e.target.value; else shared.setQuiet(e.target.value === 'off'); save(); };
$('seasonSel').onchange = e => { if (S.admin) seasons.pick(e.target.value); save(); };
// time and disasters in the pause menu: online they are everybody's, so only an admin can touch them
function showTimeRows() {
	const on = !!shared?.on; for (const k of ['tod', 'timeSpeed', 'disSel', 'seasonSel']) $(k).disabled = !S.admin;
	$('tod').value = Math.floor(S.clock); $('timeSpeed').value = gameSpeed(); $('disSel').value = on ? shared.quiet ? 'off' : 'on' : S.disasters || 'on'; $('todNote').hidden = false; $('seasonSel').value = seasons.picked() || '';
	$('todNote').textContent = !S.admin ? '시간, 날씨, 계절, 재난은 지금 서울과 같아요. 관리자만 바꿀 수 있어요.' : on ? '바꾸면 한 시간 동안 모두에게 바뀌고, 그 뒤에는 서울로 돌아가요.' : '바꾼 것은 게임을 다시 켜면 서울로 돌아가요.';
}
$('ridersSel').onchange = e => { S.riders = e.target.value; save(); };
$('realPause').onchange = e => { S.real = e.target.value; save(); toast('다음에 게임을 시작할 때 적용됩니다'); };
$('viewSel').onchange = e => { S.view = e.target.value; };
$('sens').oninput = e => S.sens = +e.target.value;
$('flyInv').onchange = e => { S.flyInvert = e.target.value === 'on'; save(); };
$('fov').oninput = e => { S.fov = +e.target.value; };
$('volSfx').oninput = e => { S.volSfx = +e.target.value; snd.volume(); };
$('volMusic').oninput = e => { S.volMusic = +e.target.value; snd.volume(); };
$('tod').oninput = e => setClock(+e.target.value);
function setClock(v) { if (!S.admin) return; if (!shared.on) clockShift = v - soloMinutes() % 1440; else if (!shared.setTime(v)) return; S.clock = v; }
$('timeSpeed').onchange = e => { if (!S.admin) return; if (!shared.on) S.timeSpeed = +e.target.value; else shared.setSpeed(+e.target.value); };
$('orientSel').onchange = e => { S.orient = e.target.value; $('orientIntro').value = S.orient; applyOrient(); lockOrient(); save(); };
$('autoResSel').onchange = e => { S.autoRes = e.target.value === 'on'; if (!S.autoRes) { DR.level = 0; if (DR.scale !== 1) { DR.scale = 1; setupPost(); } } save(); };
$('wheelSens').oninput = e => { S.wheelSens = +e.target.value; $('wheelSensV').textContent = S.wheelSens.toFixed(1); save(); };
function applySteerMode() {
	const v = S.steerMode === 'arrows' ? 'arrows' : 'wheel';
	document.body.classList.toggle('arrows', v === 'arrows'); $('steerSel').value = v; wheel.ang = 0; wheel.id = null;
}
$('speedSel').onchange = e => { S.speedFx = e.target.value; save(); }; $('speedSel').value = S.speedFx || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'soft' : 'on');
$('filmSel').onchange = e => { S.film = e.target.value; save(); }; $('filmSel').value = S.film || 'on';
$('driveSel').onchange = e => { S.driveFeel = e.target.value; save(); };
$('driveSel').value = S.driveFeel === 'easy' ? 'easy' : 'real';
$('steerSel').onchange = e => { S.steerMode = e.target.value; applySteerMode(); if (tut.on) stepText(); save(); };
$('runMode').onchange = e => { S.runMode = e.target.value; save(); };
$('saveNow').onclick = () => { save(); toast('저장했습니다'); };
$('respawn').onclick = () => { closePause(); if (player && !player.dead) die('재설정', wakeText()); };
$('tutRestart').onclick = () => { startTutorial(); closePause(); };
$('shopClose').onclick = closeShop; $('phoneX').onclick = closePhone; $('phone').addEventListener('click', e => { if (e.target.id === 'phone') closePhone(); }); $('shopX').onclick = closeShop;
function closeBigMap() { if (uiOpen === 'map') { mapAim = null; $('mapFind').hidden = false; $('mapGo').textContent = '길 안내'; endFind(); pickPlace(null); bigMapView = null; mapDrag.on.clear(); $('bigmap').hidden = true; uiOpen = null; lockPointer(); } }
// wheel, + and - buttons and two fingers zoom; dragging moves the map
const mapDrag = { on: new Map(), moved: false };
{
	const c = $('bigmapCanvas'), at = e => { const r = c.getBoundingClientRect(); let u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height; if (touchRot === 90) [u, v] = [v, 1 - u]; else if (touchRot === -90) [u, v] = [1 - v, u]; return [u * parseFloat(c.style.width), v * parseFloat(c.style.height)]; };
	let asked = false; const redraw = () => { if (asked) return; asked = true; requestAnimationFrame(() => { asked = false; if (uiOpen === 'map') drawBigMap(); }); };
	c.style.touchAction = 'none';
	c.addEventListener('wheel', e => { e.preventDefault(); maps.zoom(Math.exp(-clamp(e.deltaY, -120, 120) * .003), ...at(e)); redraw(); }, { passive: false });
	c.addEventListener('pointerdown', e => { if (!mapDrag.on.size) mapDrag.moved = false; mapDrag.on.set(e.pointerId, at(e)); c.setPointerCapture?.(e.pointerId); });
	c.addEventListener('pointermove', e => {
		const o = mapDrag.on.get(e.pointerId); if (!o) return; const n = at(e), all = [...mapDrag.on.entries()], other = all.find(q => q[0] !== e.pointerId);
		if (other) { const b = other[1], d0 = Math.hypot(o[0] - b[0], o[1] - b[1]), d1 = Math.hypot(n[0] - b[0], n[1] - b[1]); mapDrag.moved = true; if (d0 > 8) maps.zoom(d1 / d0, (n[0] + b[0]) / 2, (n[1] + b[1]) / 2); maps.pan((n[0] - o[0]) / 2, (n[1] - o[1]) / 2); }
		else { if (!mapDrag.moved && Math.hypot(n[0] - o[0], n[1] - o[1]) < 6) return; mapDrag.moved = true; maps.pan(n[0] - o[0], n[1] - o[1]); }
		mapDrag.on.set(e.pointerId, n); redraw();
	});
	for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, e => mapDrag.on.delete(e.pointerId));
	$('mapIn').onclick = e => { e.stopPropagation(); maps.zoom(1.6); redraw(); }; $('mapOut').onclick = e => { e.stopPropagation(); maps.zoom(1 / 1.6); redraw(); };
}
$('bigmap').addEventListener('click', e => {
	if (uiOpen !== 'map') return;
	const c = $('bigmapCanvas');
	if (e.target === c && bigMapView) {
		const r = c.getBoundingClientRect();
		// the page may be rotated 90° on phones; map the tap back into canvas space
		let u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
		if (touchRot === 90) [u, v] = [v, 1 - u]; else if (touchRot === -90) [u, v] = [1 - v, u];
		if (mapDrag.moved) return; const cw = parseFloat(c.style.width), chh = parseFloat(c.style.height), [x, z] = maps.from(u * cw, v * chh);
		if (!$('mapHits').hidden) { endFind(true); return; } // a tap beside the answers only puts them away
		if (mapAim) { aimAt(x, z); return; }
		if (S.admin && S.devTp) { devTeleport(x, z); closeBigMap(); return; }
		setWaypoint(x, z); toast(S.waypoint ? '목적지를 찍었어요 · 분홍 선을 따라가세요' : '목적지를 지웠습니다'); drawBigMap(); return;
	}
	closeBigMap();
});
// aiming on the big map (cannon.js): o = { r, core, hint, label(x, z), go, sure, yes, ok(x, z), fire(x, z) }. A tap marks the spot, the button asks once more, then it is fired
let mapAim = null;
function aimMap(o) { keys.clear(); mouse.left = mouse.right = false; unAim(); uiOpen = 'map'; bigMapView = null; $('bigmap').hidden = false; document.exitPointerLock?.(); $('mapFind').hidden = true; mapAim = { ...o, at: null, sure: 0 }; mapAim.ask = o.sure; aimText(); drawBigMap(); maps.focus(1480, 900, 0); drawBigMap(); }
function aimText() { const a = mapAim; $('mapPick').hidden = false; $('mapPickT').textContent = !a.at ? a.hint : a.sure ? a.ask : a.label(...a.at); $('mapGo').hidden = !a.at; $('mapGo').textContent = a.sure ? a.yes : a.go; }
function aimAt(x, z) { if (!mapAim.ok(x, z)) return; mapAim.at = [x, z]; mapAim.sure = 0; aimText(); drawBigMap(); }
function aimGo() { const a = mapAim; if (!a?.at) return; if (!a.sure) { a.sure = performance.now(); aimText(); return; } if (performance.now() - a.sure < 350) return; closeBigMap(); a.fire(...a.at); } // a double tap is no answer
// search on the big map: find.js finds, this shows. The box and the answers are at the top, above an on-screen keyboard
let mapPick = null;
const farText = d => (d > 999 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm'), mapSelf = () => player.car ? player.car.pos : game.ride ? game.ride.pos : game.inside ? game.inside.back : player.pos;
function endFind(keep) { $('mapHits').hidden = true; $('mapFind').classList.remove('on'); if (!keep) $('mapQ').value = ''; $('mapQx').hidden = !$('mapQ').value; $('mapQ').blur(); }
function pickPlace(o) { // shows a place on the map and offers the way there
	mapPick = o?.q || null; $('mapPick').hidden = !o; if (!o) return; const p = mapSelf(); $('mapPickT').textContent = `${o.q.e} ${o.note || o.q.label} · ${farText(Math.hypot(o.q.x - p.x, o.q.z - p.z))}`;
	endFind(true); maps.focus(o.q.x, o.q.z, o.q.size ? .03 : o.q.from === 3 && o.q.zone ? .3 : Math.max(maps.view.k, o.q.zone ? 1 : 1.6)); drawBigMap();
}
function showFind() {
	const L = $('mapHits'), t = $('mapQ').value; $('mapQx').hidden = !t; if (!t.trim()) { L.hidden = true; return; }
	const p = mapSelf(), R = findPlaces(t, places.all(), p.x, p.z); L.replaceChildren(); L.hidden = false; $('mapFind').classList.add('on'); L.scrollTop = 0; fitFind();
	if (!R.length) { const e = document.createElement('p'); e.textContent = '비슷한 곳을 못 찾았어요. 다른 말로 써 보세요.'; L.append(e); }
	for (const o of R) {
		const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('b'), s = document.createElement('small'), d = document.createElement('em'), area = o.q.area.split('/')[0];
		b.type = 'button'; i.textContent = o.q.e; n.textContent = o.note || o.q.label; s.textContent = o.note ? `${o.q.label} 건물${area ? ' · ' + area : ''}` : o.q.zone ? '지역' : area; d.textContent = farText(o.d); if (s.textContent) n.append(s); b.append(i, n, d); b.onclick = () => pickPlace(o); L.append(b);
	}
}
function fitFind() { // keeps box and answers clear of the on-screen keyboard, also when the page is turned by 90 degrees (the keyboard then stands at its side)
	const f = $('mapFind'), v = visualViewport, L = $('mapHits'); if (!v) return; f.style.width = f.style.left = f.style.right = f.style.transform = L.style.maxHeight = ''; if (document.activeElement !== $('mapQ')) return;
	if (!touchRot) { L.style.maxHeight = Math.max(92, v.offsetTop + v.height - L.getBoundingClientRect().top - 8) + 'px'; return; }
	const free = v.height - 24; f.style.transform = 'none'; f.style.width = Math.min(720, Math.max(220, free)) + 'px'; f.style[touchRot === 90 ? 'left' : 'right'] = '12px'; f.style[touchRot === 90 ? 'right' : 'left'] = 'auto';
}
{
	const q = $('mapQ'); for (const id of ['mapFind', 'mapPick']) $(id).addEventListener('click', e => e.stopPropagation()); for (const t of ['pointerdown', 'touchstart', 'wheel']) $('mapFind').addEventListener(t, e => e.stopPropagation(), { passive: true });
	q.addEventListener('input', showFind); q.addEventListener('focus', () => { if (q.value) showFind(); setTimeout(fitFind, 350); }); q.addEventListener('blur', () => setTimeout(fitFind, 50)); visualViewport?.addEventListener('resize', fitFind);
	q.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !e.isComposing) { if (q.value) endFind(); else closeBigMap(); } }); q.addEventListener('keyup', e => e.stopPropagation());
	$('mapForm').onsubmit = e => { e.preventDefault(); showFind(); $('mapHits').querySelector('button')?.click(); };
	$('mapQx').onclick = () => { endFind(); pickPlace(null); if (!isTouch) q.focus(); }; $('mapPickX').onclick = () => { if (mapAim) { closeBigMap(); return; } pickPlace(null); drawBigMap(); };
	$('mapGo').onclick = () => { // sets the way and shows all of it
		if (mapAim) { aimGo(); return; }
		const g = mapPick; if (!g) return; setWaypoint(null); setWaypoint(g.x, g.z); pickPlace(null); toast(`${g.label}까지 분홍 선을 따라가세요`); const p = mapSelf(), v = maps.view;
		maps.focus((p.x + g.x) / 2, (p.z + g.z) / 2, Math.min(1.6, .7 * Math.min(v.w / (Math.abs(p.x - g.x) + 60), v.h / (Math.abs(p.z - g.z) + 60)))); drawBigMap();
	};
}
// the small map is the button for the big one: a tap, not a drag that began there
{
	const el = $('mapTap'), open = () => { if (game.started && !uiOpen && !photo.active) { audioInit(); pressed.add('m'); } }; let tap = null;
	el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); const t = e.changedTouches[0]; tap ||= [t.identifier, t.clientX, t.clientY]; }, { passive: false });
	el.addEventListener('touchend', e => { e.preventDefault(); const t = tap && [...e.changedTouches].find(t => t.identifier === tap[0]); if (!t) return; if (Math.hypot(t.clientX - tap[1], t.clientY - tap[2]) < 24) { navigator.vibrate?.(8); open(); } tap = null; }, { passive: false });
	el.addEventListener('touchcancel', () => { tap = null; });
	el.addEventListener('click', open);
}
let wiped = false; // the save was deleted: don't write it again on the way out
$('resetSave').onclick = () => { if (confirm('저장 데이터를 지우고 처음부터 시작할까요?')) { wiped = true; localStorage.removeItem(SAVE_KEY); account.sync().finally(() => location.reload()); } };

// ================================================================ tutorial
const steps = [
	{ id: 'look', t: '주변 둘러보기', d: '화면을 한 번 클릭해 마우스를 잠근 뒤, 마우스를 움직여 주변을 둘러보세요.', k: ['클릭', '마우스'], ok: () => tut.look > 2.5 },
	{ id: 'walk', t: '걷기', d: 'W A S D 로 걸어 보세요. 카메라가 보는 방향이 앞입니다.', k: ['W', 'A', 'S', 'D'], ok: () => tut.walk > 6 },
	{ id: 'run', t: '달리기', d: 'SHIFT 를 누른 채로 이동하면 달립니다.', k: ['SHIFT'], ok: () => tut.run > 1.5 },
	{ id: 'jump', t: '점프', d: 'SPACE 로 점프하세요. 낮은 상자나 벤치 위로 올라갈 수도 있습니다.', k: ['SPACE'], ok: () => tut.jumps > 0 },
	{ id: 'view', t: '1인칭 · 3인칭 전환', d: 'V 를 눌러 1인칭과 3인칭을 바꿔 보세요. 운전할 때도 똑같이 됩니다. (두 번 누르기)', k: ['V'], ok: () => tut.views >= 2 },
	{ id: 'car', t: '차량 탑승', d: '파란 표시가 있는 연습용 해치백까지 걸어가 F 로 타세요.', k: ['F'], marker: () => tutCar?.pos, ok: () => player.car === tutCar },
	{ id: 'drive', t: '운전하기', d: 'W 가속 · S 브레이크와 후진 · A D 조향 · SPACE 핸드브레이크. 파란 표시가 있는 사격장 앞까지 운전하세요. 신호등도 실제로 작동합니다.', k: ['W', 'S', 'A', 'D', 'SPACE'], marker: () => world.pois.tutDrive, ok: () => player.car && player.car.pos.distanceTo(world.pois.tutDrive) < 10 },
	{ id: 'exit', t: '하차', d: '멈춘 뒤 F 로 내리세요.', k: ['F'], ok: () => !player.car },
	{ id: 'buy', t: '무기 받기', d: 'HARBOR RANGE 입구(파란 표시)에서 F 를 누르고 피스톨을 받으세요. 튜토리얼 중엔 무료입니다.', k: ['F'], marker: () => world.pois.gunshop, ok: () => S.weapons[1] && uiOpen !== 'shop' },
	{ id: 'shoot', t: '사격 연습', d: '사격선(파란 표시)으로 가서 2 키로 피스톨을 꺼내고, 우클릭으로 조준해 좌클릭으로 표적을 3번 맞히세요.', k: ['2', '우클릭', '좌클릭', 'R'], marker: () => world.pois.rangeLine, ok: () => tut.hits >= 3 },
	{ id: 'photo', t: '레이트레이싱 포토 모드', d: 'P 를 누르면 게임이 멈추고 화면의 버튼이 모두 사라집니다. WASD·E/Q 로 드론처럼 날며 마우스를 끌어 구도를 잡고, F 로 사진, R 로 동영상을 찍어요. T 를 누르면 패스 트레이싱(빛을 실제로 추적하는 레이트레이싱)으로 그립니다. 다시 P 를 누르면 끝납니다.', k: ['P'], ok: () => tut.photo && !photo.active },
	{ id: 'end', t: '튜토리얼 완료!', d: 'M 은 큰 지도, ESC 는 메뉴와 그래픽 설정입니다. 완료 보상을 받고 나면 돈 버는 법을 하나씩 배워요.', k: ['M', 'ESC'], ok: () => tut.t > 7 },
];
function startTutorial() {
	story?.stop(); if (game.inside || SE.inSeoul(player.pos.x, player.pos.z)) devTeleport(38, 65.2, true); // it takes place in the old town
	tut.on = true; tut.i = 0; Object.assign(tut, { look: 0, walk: 0, run: 0, jumps: 0, views: 0, hits: 0, photo: false, t: 0 });
	if (!tutCar || !cars.includes(tutCar)) {
		tutCar = new Car('hatch', '#3d7ea6', 0, 0, 0, { owned: true });
	}
	// park the practice car at the kerb next to the player
	tutCar.pos.set(player.pos.x + 7, 0, RZ[1] - 2.6); tutCar.a = Math.PI / 2; tutCar.vel.set(0, 0); tutCar.health = 100; tutCar.sync();
	$('tut').hidden = false;
	showStep();
}
function showStep() {
	const s = steps[tut.i];
	$('tutStep').textContent = `튜토리얼 ${tut.i + 1} / ${steps.length}`; $('tutSkip').textContent = '건너뛰기'; $('tut').classList.remove('mini');
	stepText();
	$('tutProg').style.width = (tut.i / steps.length * 100) + '%';
	tut.t = 0;
}
function stepText() {
	const s = steps[tut.i]; if (!s) return;
	if (mouse.pad) { const [d, ...k] = PAD_TEXT[s.id] || [s.d]; $('tutTitle').textContent = s.t; $('tutText').textContent = d; $('tutKeys').innerHTML = k.map(q => `<kbd>${gamepad.name(q)}</kbd>`).join(' '); return; }
	$('tutTitle').textContent = s.t; $('tutText').textContent = isTouch ? TOUCH_TEXT[s.id] || s.d : keymap.say(s.d, s.id === 'drive' ? 'drive' : 'foot');
	$('tutKeys').innerHTML = isTouch ? '' : s.k.map(k => `<kbd>${keymap.word(k, s.id === 'drive' ? 'drive' : 'foot')}</kbd>`).join(' ');
}
const TUT_PAY = 1500000;
function updateTutorial(dt) {
	if (!tut.on) { tutMarker && (tutMarker.group.visible = false); return; }
	const s = steps[tut.i]; tut.t += dt;
	const mp = s.marker?.();
	if (mp) { tutMarker.group.visible = true; tutMarker.pos.set(mp.x, mp.y ?? 0, mp.z); } else tutMarker.group.visible = false;
	if (s.ok()) {
		sfxTone(990, .12, 'sine', .1);
		tut.i++;
		if (tut.i >= steps.length) {
			tut.on = false; $('tut').hidden = true; tutMarker.group.visible = false;
			const first = !S.tutBonus; // paid once per save, also to those who skipped it at first
			S.tutorialDone = S.tutBonus = true; if (first) S.cash += TUT_PAY; save();
			toast(first ? `튜토리얼 완료 보상 +${fmt(TUT_PAY)} 🎉` : '튜토리얼 완료! 보상은 처음 한 번만 받아요 🎉');
			sfxTone(660, .2); sfxTone(990, .3); earn?.fresh();
			return;
		}
		showStep();
	}
}
$('tutSkip').onclick = () => { if (!tut.on) { earn?.stop(); canvas.focus(); return; } tut.on = false; $('tut').hidden = true; S.tutorialDone = true; save(); earn?.fresh(); canvas.focus(); };

// ================================================================ path-traced photo mode
const photo = { active: false, tracer: null, ptScene: null, samples: 0, drag: false, saved: null, fly: null };
// drone camera: fly freely while the picture is traced. Moving restarts the picture (a coarse preview shows meanwhile),
// stopping lets it sharpen again. The traced scene holds only what is near the camera, so after flying further it is
// gathered again around the new spot once the drone has stopped.
const PFLY = { range: 300, lift: 150, near: .5, rebuild: 45, still: .4, speeds: [2, 4, 8, 14, 24, 40] };
const ptouch = { id: null, sx: 0, sy: 0, x: 0, y: 0, up: false, dn: false, fast: false, ready: false };
// Photo mode opens at once with the normal picture and every on-screen control out of the way, so the screen is only the
// town. Path tracing is an optional switch inside it. Photos and videos are taken from the 3D picture alone, so no
// buttons, names or timers ever end up in them.
async function enterPhoto() {
	if (photo.active) return;
	photo.active = true; tut.photo = true; photo.trace = false;
	$('photoBar').hidden = false; $('hud').hidden = true; document.body.classList.add('photoMode');
	document.exitPointerLock?.();
	const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
	photo.fly = { yaw: e.y, pitch: e.x, turned: false, vel: new V3(), idle: 0, base: camera.quaternion.clone(), pos: camera.position.clone(), start: camera.position.clone(), center: camera.position.clone(), rebuild: 0, speed: photo.fly?.speed ?? 2 };
	// the player steps out of the picture (with what they hold, their shadow and reflections), and so does what the
	// game draws only for playing: the gun held in first person and the markers
	photo.hid = [];
	const hide = o => { if (o?.visible) { o.visible = false; photo.hid.push(o); } };
	hide(player?.model); hide(player?.vm?.group); for (const m of markers) hide(m.group);
	renderer.shadowMap.needsUpdate = true;
	$('photoTrace').classList.remove('lit'); $('photoProg').hidden = $('photoQ').hidden = true;
	showPhotoPad(); photoUI(true, 3.5);
	photoSay(isTouch ? '화면을 한 번 탭하면 버튼이 나오고, 가만히 두면 사라져요' : 'H 버튼 숨기기 · F 사진 · R 녹화 · T 패스 트레이싱 · 화면을 클릭하면 버튼이 다시 나와요', 4);
}
// path tracing on or off inside photo mode
async function setTrace(on) {
	if (!photo.active || on === photo.trace) return;
	if (on && game.inside) { photoSay('패스 트레이싱은 밖에서만 쓸 수 있어요'); return; }
	photo.trace = on; $('photoTrace').classList.toggle('lit', on); $('photoProg').hidden = $('photoQ').hidden = !on;
	if (!on) { photo.ptScene = null; photo.tracer?.reset(); return; }
	for (const n of npcs) if (n.model.userData.show === 'far') LOD.showHuman(n.model, 'near'); // the ray tracer can't read skinned meshes
	$('photoInfo').textContent = '패스 트레이싱 준비 중… (몇 초 걸립니다)';
	await new Promise(r => setTimeout(r, 50));
	if (!photo.trace) return;
	try {
		if (!photo.tracer) {
			photo.tracer = new WebGLPathTracer(renderer);
			photo.tracer.filterGlossyFactor = .5;
			photo.tracer.dynamicLowRes = true;
			photo.tracer.minSamples = 1;
			photo.tracer.fadeDuration = 150;
			photo.tracer.renderDelay = 60;
			denoiseInto(photo.tracer);
		}
		photoQuality();
		photo.ptScene = buildPTScene();
		photo.tracer.setScene(photo.ptScene, camera);
		photo.fly.center.copy(camera.position);
	} catch (e) {
		console.error(e);
		photo.ptScene = null; photo.trace = false; $('photoTrace').classList.remove('lit'); $('photoProg').hidden = $('photoQ').hidden = true;
		photoSay('이 기기에서는 패스 트레이싱을 시작하지 못했어요');
	}
}
function buildPTScene() {
	const pt = new THREE.Scene();
	const cp = camera.position;
	const lift = clamp(cp.y - Math.max(0, groundY(cp.x, cp.z)), 0, PFLY.lift), R = 170 + lift, RI = 90 + lift; // seen from up high, the ground below is further away
	const sphere = new THREE.Sphere();
	const matFor = (m) => {
		if (Array.isArray(m)) return m.map(matFor);
		if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return m;
		if (m.isMeshBasicMaterial) return new THREE.MeshStandardMaterial({ color: m.color, emissive: m.color, emissiveIntensity: 1, map: m.map, transparent: m.transparent, opacity: m.opacity });
		return new THREE.MeshStandardMaterial({ color: 0x888888 });
	};
	const add = (geo, mat, matrix) => { const m = new THREE.Mesh(RC.floats(geo), matFor(mat)); m.matrixAutoUpdate = false; m.matrix.copy(matrix); pt.add(m); };
	scene.updateMatrixWorld(true);
	scene.traverseVisible(o => {
		if (o.userData.skip || o.userData.water || o.isSprite || o.isPoints || o.isLine) return;
		if (!o.isMesh || o.isSkinnedMesh) return;
		let p = o; while (p) { if (p.userData.skip) return; p = p.parent; }
		if (o.material.blending === THREE.AdditiveBlending) return;
		if (o.isInstancedMesh) {
			if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
			const im = new THREE.Matrix4(), wm = new THREE.Matrix4();
			for (let i = 0; i < o.count; i++) {
				o.getMatrixAt(i, im);
				wm.multiplyMatrices(o.matrixWorld, im);
				sphere.copy(o.geometry.boundingSphere).applyMatrix4(wm);
				if (sphere.center.distanceTo(cp) - sphere.radius > RI) continue;
				let mat = o.material;
				if (o.instanceColor && !o.userData.streamed && night.value > .3) {
					const c = new THREE.Color().fromArray(o.instanceColor.array, i * 3);
					if (c.r > .01) mat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: c, emissiveIntensity: 2 });
				}
				add(o.geometry, mat, wm);
			}
			return;
		}
		if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
		sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
		if (sphere.center.distanceTo(cp) - sphere.radius > R) return;
		add(o.geometry, o.material, o.matrixWorld);
	});
	// sea as a smooth dielectric
	const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 3000), new THREE.MeshPhysicalMaterial({ color: 0x0a3a48, roughness: .04, metalness: 0, ior: 1.33 }));
	sea.rotation.x = -Math.PI / 2; sea.position.copy(water.position); pt.add(sea);
	// lights
	const s = new THREE.DirectionalLight(sun.color, sun.intensity);
	s.position.copy(sun.position); s.target.position.copy(sun.target.position);
	pt.add(s, s.target);
	if (night.value > .2) for (const L of lampLights) if (L.visible && L.intensity > 0) { const l = new THREE.PointLight(L.color, L.intensity, L.distance, L.decay); l.position.copy(L.position); pt.add(l); }
	if (headL.visible && headL.intensity > 0) { const l = headL.clone(); const t = new THREE.Object3D(); t.position.copy(headT.position); l.target = t; pt.add(l, t); }
	// environment: equirect render of the current sky
	const cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
	const cc = new THREE.CubeCamera(1, 3000, cubeRT);
	sky2.scale.setScalar(1000);
	cc.update(renderer, skyScene);
	pt.environment = cubeRT.texture; pt.background = cubeRT.texture;
	pt.environmentIntensity = scene.environmentIntensity;
	pt.backgroundIntensity = scene.environmentIntensity;
	return pt;
}
function exitPhoto() {
	if (!photo.active) return;
	photo.active = false;
	if (rec.mr) recStop();
	$('photoBar').hidden = true; $('hud').hidden = false; document.body.classList.remove('photoMode', 'photoClean');
	for (const o of photo.hid || []) o.visible = true; photo.hid = null;
	photo.trace = false;
	if (photo.fly) { camera.position.copy(photo.fly.pos); camera.quaternion.copy(photo.fly.base); camera.updateMatrixWorld(); photo.fly.vel.set(0, 0, 0); }
	photo.ptScene = null;
	showPhotoPad();
	photo.tracer?.reset();
	lockPointer();
}
// ---------------------------------------------------------------- photo speed
// 빠르게 (default): fewer bounces, a lighter picture size and a stronger clean-up, done at a few dozen samples.
// 고품질: the old settings (6 bounces, full size), done at several hundred samples.
// Both trace as many samples per frame as the graphics chip keeps up with, instead of a quarter sample per frame.
const pq = () => S.photoHQ ? { bounces: 6, trans: 10, scale: 1, target: isMobile ? 256 : 512 } : { bounces: isMobile ? 3 : 4, trans: 4, scale: isMobile ? .6 : .85, target: isMobile ? 32 : 64 };
const pspf = { n: 1, slow: 0, fast: 0, last: 0 }; // samples per frame, raised while frames stay quick
function photoQuality() {
	const pt = photo.tracer; if (!pt) return;
	const q = pq();
	pt.tiles.set(1, 1); pt.bounces = q.bounces; pt.transmissiveBounces = q.trans;
	pt.renderScale = Math.min(1, q.scale / renderer.getPixelRatio());
	pt.pausePathTracing = false; pt.reset();
	pspf.n = 1; pspf.slow = pspf.fast = 0;
	$('photoQ').textContent = S.photoHQ ? '💎 고품질' : '⚡ 빠르게';
}
$('photoQ').onclick = () => { S.photoHQ = !S.photoHQ; save(); photoQuality(); photoSay(S.photoHQ ? '고품질: 오래 걸리지만 가장 깨끗해요' : '빠르게: 금방 깨끗한 사진이 나와요'); };
// Edge-aware clean-up of the traced picture before it is shown: neighbours that look alike are averaged, edges are
// kept. It is strong at the first samples and fades out as the picture fills in, so the end result keeps its detail.
const DENOISE = new THREE.ShaderMaterial({
	uniforms: { map: { value: null }, sigma: { value: 1 }, thr: { value: .1 } },
	depthTest: false, depthWrite: false, blending: THREE.NoBlending,
	vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
	fragmentShader: `
		uniform sampler2D map; uniform float sigma, thr; varying vec2 vUv;
		vec3 tm(vec3 c) { c = max(c, 0.0); return c / (1.0 + c); }
		void main() {
			ivec2 sz = textureSize(map, 0), p = clamp(ivec2(vUv * vec2(sz)), ivec2(0), sz - 1);
			vec4 c0 = texelFetch(map, p, 0);
			if (sigma < .35) { gl_FragColor = c0; return; }
			vec3 g = vec3(0.0); // guide: the 3x3 average, so one bright speck in the middle doesn't decide alone
			for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) g += tm(texelFetch(map, clamp(p + ivec2(x, y), ivec2(0), sz - 1), 0).rgb);
			g /= 9.0;
			int R = int(min(ceil(2.0 * sigma), 6.0));
			float is2 = .5 / (sigma * sigma), it2 = .5 / (thr * thr), rr = float(R * R) + .5;
			vec3 acc = vec3(0.0); float z = 0.0;
			for (int y = -6; y <= 6; y++) for (int x = -6; x <= 6; x++) {
				float d2 = float(x * x + y * y);
				if (d2 > rr) continue;
				vec3 s = texelFetch(map, clamp(p + ivec2(x, y), ivec2(0), sz - 1), 0).rgb;
				vec3 dc = tm(s) - g;
				float w = exp(-d2 * is2 - dot(dc, dc) * it2);
				acc += w * min(max(s, 0.0), vec3(24.0)); z += w;
			}
			gl_FragColor = vec4(acc / max(z, 1e-5), c0.a);
		}`,
});
function denoiseInto(pt) {
	const q = pt._quad, draw = q.render.bind(q), fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), DENOISE), fcam = new THREE.Camera(), rts = new Map();
	fsq.frustumCulled = false;
	q.render = r => {
		const src = q.material.map;
		if (!src || S.photoDenoise === false) return draw(r);
		const low = src === pt._lowResPathTracer.target.texture, n = low ? 1 : Math.max(1, pt.samples);
		DENOISE.uniforms.sigma.value = 5 / Math.sqrt(n) * (S.photoHQ ? .8 : 1);
		DENOISE.uniforms.thr.value = .3 / Math.sqrt(n) + .015;
		if (DENOISE.uniforms.sigma.value < .35) return draw(r);
		const w = src.image.width, h = src.image.height;
		let rt = rts.get(low);
		if (!rt || rt.width !== w || rt.height !== h) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rts.set(low, rt); }
		DENOISE.uniforms.map.value = src;
		const prev = r.getRenderTarget(), ac = r.autoClear;
		r.setRenderTarget(rt); r.autoClear = false; r.render(fsq, fcam); r.setRenderTarget(prev); r.autoClear = ac;
		q.material.map = rt.texture; draw(r); q.material.map = src;
	};
}
// several samples a frame while frames stay quick, fewer when they slow down (keeps the screen and phone responsive)
function photoSamples(dt) {
	const pt = photo.tracer, aim = isMobile ? 1 / 30 : 1 / 50;
	if (pt.samples >= pq().target) { pt.pausePathTracing = true; pt.renderSample(); return; }
	pt.pausePathTracing = false;
	if (dt > aim * 1.35) { pspf.fast = 0; if (++pspf.slow > 2) { pspf.n = Math.max(1, pspf.n - 1); pspf.slow = 0; } }
	else if (dt < aim) { pspf.slow = 0; if (++pspf.fast > 4) { pspf.n = Math.min(isMobile ? 6 : 16, pspf.n + 1); pspf.fast = 0; } }
	const moving = photo.fly?.vel.lengthSq() > 0 || photo.fly?.idle === 0;
	const n = moving ? 1 : pspf.n;
	pt.renderToCanvas = false;
	for (let i = 1; i < n && pt.samples < pq().target; i++) pt.renderSample();
	pt.renderToCanvas = true;
	pt.renderSample();
}
const photoBoost = () => keys.has('shift') || ptouch.fast ? 3 : 1;
function flyPhoto(dt) {
	const f = photo.fly, pt = photo.tracer;
	let moved = false;
	if (mouse.dx || mouse.dy) {
		f.yaw -= mouse.dx * .003; f.pitch = clamp(f.pitch - mouse.dy * .003, -1.5, 1.5);
		mouse.dx = mouse.dy = 0; f.turned = moved = true;
	}
	let mx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
	let mz = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
	if (ptouch.id !== null) { mx = ptouch.x; mz = -ptouch.y; } else if (touchState.stickId === 'pad') { mx = touchState.mx; mz = -touchState.my; }
	const my = (keys.has('e') || keys.has(' ') || ptouch.up ? 1 : 0) - (keys.has('q') || keys.has('c') || ptouch.dn ? 1 : 0);
	const sp = PFLY.speeds[f.speed] * photoBoost();
	// forward and sideways stay level like a real drone; up and down are separate
	const want = new V3(-Math.sin(f.yaw) * mz + Math.cos(f.yaw) * mx, my * .7, -Math.cos(f.yaw) * mz - Math.sin(f.yaw) * mx);
	if (want.lengthSq() > 1) want.normalize();
	want.multiplyScalar(sp);
	f.vel.lerp(want, 1 - Math.exp(-dt * 5)); // eases in and out instead of jumping
	if (!mx && !mz && !my && f.vel.lengthSq() < .0004) f.vel.set(0, 0, 0);
	if (f.vel.lengthSq() > 0) {
		const c = camera.position;
		c.addScaledVector(f.vel, dt);
		const off = new V3(c.x - f.start.x, 0, c.z - f.start.z);
		if (off.length() > PFLY.range) { off.setLength(PFLY.range); c.x = f.start.x + off.x; c.z = f.start.z + off.z; }
		const g = Math.max(0, groundY(c.x, c.z));
		c.y = clamp(c.y, g + PFLY.near, g + PFLY.lift);
		moved = true;
	}
	if (moved) {
		if (f.turned) camera.quaternion.setFromEuler(new THREE.Euler(f.pitch, f.yaw, 0, 'YXZ'));
		camera.updateMatrixWorld();
		if (photo.ptScene) pt.updateCamera();
		f.idle = 0;
	} else f.idle += dt;
	// flew away from the gathered scene and stopped: gather it again here (takes a moment, so the text shows first)
	if (f.rebuild === 1) {
		f.rebuild = 0;
		try { photo.ptScene = buildPTScene(); pt.setScene(photo.ptScene, camera); f.center.copy(camera.position); }
		catch (e) { console.error(e); }
		return;
	}
	if (photo.ptScene && f.idle > PFLY.still && !pt.isCompiling && camera.position.distanceTo(f.center) > PFLY.rebuild) {
		f.rebuild = 1; $('photoInfo').textContent = '이 자리 장면 다시 준비 중…';
	}
}
function renderPhoto(dt = 1 / 60) {
	if (photo.fly) { flyPhoto(dt); if (photo.fly.rebuild) return; }
	const pt = photo.tracer, f = photo.fly, alt = f ? Math.round(camera.position.y - Math.max(0, groundY(camera.position.x, camera.position.z))) : 0;
	const how = mouse.pad ? `${gamepad.name('LS')} 이동 · ${gamepad.name('R2')}/${gamepad.name('L2')} 상승·하강 · ${gamepad.name('A')} 사진 · ${gamepad.name('X')} 녹화 · ${gamepad.name('B')} 종료` : isTouch ? '조이스틱 이동 · 화면 드래그 시점' : keymap.say('WASD 이동 · E/Q 상승·하강 · Shift 빠르게 · 휠 속도 · 드래그 시점');
	let info;
	if (photo.trace && pt && photo.ptScene) {
		photoSamples(dt);
		const tgt = pq().target, done = pt.samples >= tgt && !pt.isCompiling;
		$('photoProg').firstChild.style.width = `${Math.min(100, pt.samples / tgt * 100).toFixed(1)}%`; $('photoProg').classList.toggle('done', done);
		info = pt.isCompiling ? '셰이더 컴파일 중…' : f && f.vel.lengthSq() > 0 ? `드론 이동 중 · 고도 ${alt}m · ${Math.round(f.vel.length())}m/s` : done ? `패스 트레이싱 완성 ✓ · 고도 ${alt}m` : `패스 트레이싱 ${Math.floor(pt.samples / tgt * 100)}% (샘플 ${Math.floor(pt.samples)}/${tgt}) · 고도 ${alt}m`;
	} else if (photo.trace) {
		info = null; // still getting ready: the text says so
	} else {
		// the normal picture, drawn from the drone; time stands still
		sky.position.copy(camera.position);
		guarded('photo', () => render(dt));
		info = f && f.vel.lengthSq() > 0 ? `드론 이동 중 · 고도 ${alt}m · ${Math.round(f.vel.length())}m/s` : `고도 ${alt}m · 속도 ${PFLY.speeds[f?.speed ?? 2]}m/s · ${how}`;
	}
	if (photo.say > 0) photo.say -= dt; else if (info) $('photoInfo').textContent = info;
	if (photo.ui > 0 && (photo.ui -= dt) <= 0 && !photoBusy()) photoUI(false);
	if (photo.wantShot) { photo.wantShot = false; takeShot(); }
	if (rec.mr) $('recTime').textContent = `● REC ${fmtRec((performance.now() - rec.t0) / 1000)}`;
}
// ---------------------------------------------------------------- clean screen
// The buttons show for a few seconds after entering or touching them, then step aside. A short tap or click on the
// picture (not a drag) brings them back; H does the same on a keyboard.
const photoBusy = () => ptouch.id !== null || ptouch.up || ptouch.dn;
function photoUI(show, secs = 4) {
	document.body.classList.toggle('photoClean', !show);
	photo.ui = show ? secs : 0;
}
function photoSay(msg, secs = 2.5) { $('photoInfo').textContent = msg; photo.say = secs; photoUI(true, Math.max(secs, 4)); }
const ptap = { x: 0, y: 0, t: 0, on: false };
canvas.addEventListener('pointerdown', e => { if (!photo.active) return; ptap.on = true; ptap.x = e.clientX; ptap.y = e.clientY; ptap.t = performance.now(); });
canvas.addEventListener('pointerup', e => {
	if (!photo.active || !ptap.on) return; ptap.on = false;
	if (Math.hypot(e.clientX - ptap.x, e.clientY - ptap.y) < 10 && performance.now() - ptap.t < 350) photoUI(document.body.classList.contains('photoClean'));
});
for (const id of ['photoBar', 'photoPad']) for (const ev of ['pointerdown', 'touchstart']) $(id).addEventListener(ev, () => { if (photo.active) photoUI(true); }, { passive: true });
function photoKeys() {
	if (pressed.has('h')) photoUI(document.body.classList.contains('photoClean'));
	if (pressed.has('f')) photo.wantShot = true;
	if (pressed.has('r')) recToggle();
	if (pressed.has('t')) setTrace(!photo.trace);
}
// ---------------------------------------------------------------- photos and videos
const fmtRec = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
// phones get the share sheet (사진에 저장 on iPhone); computers, or a phone that refuses, get a download
async function keepFile(blob, name) {
	const file = new File([blob], name, { type: blob.type });
	if (isTouch && navigator.canShare?.({ files: [file] })) {
		try { await navigator.share({ files: [file] }); return true; }
		catch (e) { if (e.name === 'AbortError') return true; if (e.name === 'NotAllowedError') { offerKeep(blob, name); return false; } }
	}
	const url = URL.createObjectURL(blob), a = document.createElement('a');
	a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 60000);
	return true;
}
// the browser wanted a fresh tap before sharing: a button that does it on the next tap
function offerKeep(blob, name) {
	const b = $('photoKeep'); b.hidden = false; b.textContent = blob.type.startsWith('video') ? '🎬 영상 저장' : '📷 사진 저장';
	photoUI(true, 15);
	b.onclick = () => { b.hidden = true; keepFile(blob, name); };
}
function takeShot() {
	const flash = $('shotFlash'); flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
	navigator.vibrate?.(12);
	const name = `eungae-${photo.trace ? 'pathtraced' : 'photo'}-${stamp()}.png`;
	canvas.toBlob(b => { if (b) keepFile(b, name); else photoSay('사진을 만들지 못했어요'); }, 'image/png'); // copies the picture just drawn
	photoSay('📷 찰칵! 사진을 저장해요', 2);
}
$('photoSave').onclick = () => photo.wantShot = true;
const rec = { mr: null, parts: [], t0: 0, type: '' };
function recType() {
	if (!window.MediaRecorder) return null;
	for (const t of ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported?.(t)) return t;
	return '';
}
function recToggle() { if (rec.mr) recStop(); else recStart(); }
function recStart() {
	const type = recType();
	if (type === null || !canvas.captureStream) { photoSay('이 브라우저는 화면 녹화를 지원하지 않아요'); return; }
	try {
		const stream = canvas.captureStream(30);
		const mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: isMobile ? 8e6 : 14e6 });
		rec.parts = []; rec.type = mr.mimeType || type || 'video/webm';
		mr.ondataavailable = e => { if (e.data?.size) rec.parts.push(e.data); };
		mr.onstop = () => {
			stream.getTracks().forEach(t => t.stop());
			const blob = new Blob(rec.parts, { type: rec.type.split(';')[0] }); rec.parts = [];
			if (!blob.size) { photoSay('녹화된 영상이 없어요'); return; }
			keepFile(blob, `eungae-video-${stamp()}.${/mp4/.test(rec.type) ? 'mp4' : 'webm'}`);
		};
		mr.start(1000);
		rec.mr = mr; rec.t0 = performance.now();
		$('recTime').hidden = false; $('photoRec').classList.add('lit'); $('photoRec').textContent = '⏹ 녹화 끝';
		photoUI(false); // clean screen while recording; the timer isn't part of the video
	} catch (e) { console.error(e); rec.mr = null; photoSay('녹화를 시작하지 못했어요'); }
}
function recStop() {
	const mr = rec.mr; rec.mr = null;
	$('recTime').hidden = true; $('photoRec').classList.remove('lit'); $('photoRec').textContent = '⏺ 녹화';
	try { mr?.stop(); } catch (e) { console.error(e); }
	photoSay('🎬 녹화 끝, 영상을 저장해요');
}
$('photoRec').onclick = recToggle;
$('photoTrace').onclick = () => setTrace(!photo.trace);
$('photoHide').onclick = () => photoUI(false);
function photoSpeed(dir) {
	const f = photo.fly; if (!f) return;
	f.speed = clamp(f.speed + dir, 0, PFLY.speeds.length - 1);
	photoSay(`드론 속도 ${PFLY.speeds[f.speed]}m/s`, 1.5);
}
// on-screen drone controls for phones: stick to fly, buttons to rise and sink, a toggle for speed
function showPhotoPad() {
	const on = photo.active && isTouch && !mouse.pad;
	$('photoPad').hidden = !on;
	if (!on) { ptouch.id = null; ptouch.x = ptouch.y = 0; ptouch.up = ptouch.dn = false; $('pNub').style.transform = ''; $('pUp').classList.remove('on'); $('pDn').classList.remove('on'); return; }
	if (ptouch.ready) return;
	ptouch.ready = true;
	const stick = $('pStick'), nub = $('pNub'), R = 60;
	const findT = (e, id) => { for (const t of e.changedTouches) if (t.identifier === id) return t; return null; };
	const put = t => {
		let [x, y] = tdelta(t.clientX - ptouch.sx, t.clientY - ptouch.sy); x /= R; y /= R;
		const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
		if (m < .12) { x = 0; y = 0; }
		ptouch.x = x; ptouch.y = y; nub.style.transform = `translate(${x * R}px, ${y * R}px)`;
	};
	stick.addEventListener('touchstart', e => {
		e.preventDefault(); e.stopPropagation();
		if (ptouch.id !== null) return;
		const t = e.changedTouches[0], r = stick.getBoundingClientRect(); ptouch.id = t.identifier;
		ptouch.sx = r.left + r.width / 2; ptouch.sy = r.top + r.height / 2; put(t);
	}, { passive: false });
	addEventListener('touchmove', e => { const t = ptouch.id !== null && findT(e, ptouch.id); if (t) put(t); }, { passive: false });
	const end = e => { if (ptouch.id !== null && findT(e, ptouch.id)) { ptouch.id = null; ptouch.x = ptouch.y = 0; nub.style.transform = ''; } };
	addEventListener('touchend', end); addEventListener('touchcancel', end);
	for (const [id, k] of [['pUp', 'up'], ['pDn', 'dn']]) {
		const b = $(id); let tid = null;
		b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (tid !== null) return; tid = e.changedTouches[0].identifier; ptouch[k] = true; b.classList.add('on'); navigator.vibrate?.(6); }, { passive: false });
		const up = e => { if (tid === null || !findT(e, tid)) return; tid = null; ptouch[k] = false; b.classList.remove('on'); };
		b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
	}
	$('pFast').addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); ptouch.fast = !ptouch.fast; $('pFast').classList.toggle('lit', ptouch.fast); navigator.vibrate?.(8); }, { passive: false });
}
$('photoExit').onclick = exitPhoto;

// ================================================================ main loop
let last = performance.now(), acc = 0;
// dynamic resolution: fewer pixels when frames take too long, more again when there is headroom. When fewer pixels
// do not help (the device is short on geometry or CPU, or iOS low-power mode holds 30 fps) the sharpness is given
// back and the amount of detail is reduced instead.
const DR = { scale: 1, level: 0, buf: [], good: 0, wait: 4, before: 0, useless: 0, hold: 0, need: 8, raised: false };
const DETAIL = [1, .75, .55]; // share of people / view distance per detail level
function setScale(v) {
	DR.scale = v; if (isMobile) S.phoneScale = { q: S.quality, v }; // kept with the next save
	const pr = basePR() * v;
	renderer.setPixelRatio(pr); composer.setPixelRatio(pr); fitView(true);
}
function dynRes(raw) {
	if (raw > 250) return; // tab switch / hitch
	DR.buf.push(raw);
	if (DR.buf.length < 45) return;
	const ms = DR.buf.sort((a, b) => a - b)[27]; DR.buf = []; // 60th percentile: single hitches don't count
	if (DR.wait > 0) { DR.wait--; return; }
	const min = isMobile ? .6 : .55;
	if (DR.before) { // did the last reduction pay off?
		DR.useless = ms > DR.before * .94 ? DR.useless + 1 : 0; DR.before = 0;
		if (DR.useless >= 2) { DR.useless = 0; DR.hold = DR.level < 2 ? 40 : 400; if (DR.level < 2) DR.level++; setScale(Math.max(DR.scale, .85)); DR.wait = 2; return; }
	}
	if (DR.hold > 0) DR.hold--;
	if (ms > 18.5) {
		DR.good = 0;
		if (DR.raised) { DR.raised = false; DR.need = Math.min(128, DR.need * 2); } // the last step up was too much: wait longer next time
		if (DR.hold > 0) return;
		if (DR.scale > min + .01) { DR.before = ms; setScale(Math.max(min, DR.scale * (ms > 26 ? .8 : .9))); DR.wait = 1; }
		else if (DR.level < 2) { DR.level++; DR.wait = 2; }
	} else if (++DR.good >= DR.need && DR.scale < 1) { DR.good = 0; DR.raised = true; setScale(Math.min(1, DR.scale * 1.1)); DR.wait = 1; }
}
const fpsMeter = createFpsMeter(renderer, $('fps'));
$('fpsSel').onchange = e => { S.showFps = e.target.value === 'on'; fpsMeter.set(S.showFps); save(); };
if (S.showFps) fpsMeter.set(true);
function frame(now) {
	requestAnimationFrame(frame);
	const raw = now - last;
	fpsMeter.begin();
	drawFrame(now, raw);
	fpsMeter.end($('qPause').querySelector(`[value=${S.quality}]`)?.textContent.split(' ')[0]);
}
const myLevel = () => { if (player) SE.level.y = (player.car || player).pos.y; }; // Seoul has streets above streets: whoever asks for the height of the ground means the one the player is on
function drawFrame(now, raw) {
	myLevel();
	const dt = clamp(raw / 1000, 0, .05); last = now;
	plock.frameMs = raw;
	syncViewport(); applyOrient(); guarded('gamepad', () => gamepad.poll(dt));
	if (!game.started || online.blocked) return;
	online.update(dt); updateGuard();
	if (!uiOpen && !player.dead) netplay.update(dt); guarded('crewJob', () => crewJob.update(dt)); guarded('together', () => trips?.crew.frame(dt));
	// a running mode does not stop while the phone, map or online panel is open
	const live = modes.live && (uiOpen === 'phone' || uiOpen === 'map' || uiOpen === 'net' || uiOpen === 'admin' || uiOpen === 'rank') || uiOpen === 'phone' && (!!phoneChatOpen && online.on || social.on); // nor does the town while chatting online, or while its people are watched in 「옹알」
	if ((!uiOpen || live) && !photo.active) game.modePrompt = modes.update(dt);
	if (S.autoRes !== false && (S.quality !== 'ultra' || isMobile)) dynRes(raw); // ultra keeps full sharpness
	fitView();
	if (photo.active) { names.place(false); snd.update(dt, true); updateTouchUI(); if (pressed.has('p')) exitPhoto(); else photoKeys(); pressed.clear(); mouse.clicked = false; renderPhoto(dt); return; }
	if (!uiOpen || live) { if (live) { pressed.clear(); mouse.left = mouse.clicked = false; } step(live ? dt : slowMo(dt)); if (live) $('prompt').hidden = true; } else updateTouchUI();
	snd.update(dt, !!uiOpen && !live);
	pressed.clear(); mouse.clicked = false;
	devOverlay();
	showSelfName(); names.place(true); cover.draw(raw > 250 ? 0 : raw / 1000, renderer.domElement.clientWidth, renderer.domElement.clientHeight);
	CU.put(player.model, fitting.text(), superDev(), now / 1000, AS); carShop.draw(now / 1000); guarded('arms', () => arms.frame(dt)); if (uiOpen === 'shop') { fitting.draw(now / 1000); orbitCar(dt); if (arms.car) { arms.look(); player.vm.group.visible = false; camState.pos.copy(camera.position); camState.snap = true; } }
	CL.time.value = uiOpen === 'shop' ? now / 1000 % 1000 : game.time % 1000; CL.dusk.value = night.value;
	guarded('astrapeView', () => astra.frame(uiOpen && !live ? 0 : dt, !!uiOpen));
	render(dt);
}
// Turning the street lamps on or off changes every material's shader. Both variants are compiled in the background,
// so neither the first seconds nor dusk and dawn freeze the picture.
// phones: a few shaders at a time, waiting for each lot
async function warmSlowly(list, rt, vis) {
	const back = () => { renderer.setRenderTarget(rt); for (const [l, v] of vis) l.visible = v; }, lit = vis.map(([l]) => l.visible); back();
	for (let i = 0; i < list.length; i += 12) {
		const part = list.slice(i, i + 12).filter(o => o.parent), had = renderer.info.programs.length;
		rt = renderer.getRenderTarget(); vis.forEach((v, k) => { v[1] = v[0].visible; v[0].visible = lit[k]; }); renderer.setRenderTarget(composer.renderTarget1);
		try { renderer.compile({ traverse: f => part.forEach(f), traverseVisible() { } }, camera, scene); } finally { back(); }
		const fresh = renderer.info.programs.slice(had); // nothing new: go straight on
		if (fresh.length) await new Promise(res => { const t0 = performance.now(), poll = () => performance.now() - t0 > 1500 || fresh.every(p => !p.program || p.isReady()) ? res() : setTimeout(poll, 16); poll(); });
	}
	ultra?.warm();
}
function warmShaders() {
	const reps = new Map();
	scene.traverse(o => {
		if (!(o.isMesh || o.isPoints || o.isSprite) || !o.material) return;
		for (const m of [].concat(o.material)) { const k = m.uuid + !!o.isInstancedMesh + !!o.instanceColor + !!o.isSkinnedMesh + !!o.receiveShadow + !!o.geometry?.attributes?.color; if (!reps.has(k)) reps.set(k, o); }
	});
	const list = [...new Set(reps.values())], proxy = { traverse: f => list.forEach(f), traverseVisible() { } };
	const vis = [...lampLights, headL].map(l => [l, l.visible]), rt = renderer.getRenderTarget();
	const cap = Math.min(QUALITY[S.quality].lamps, isMobile ? 3 : 99);
	renderer.setRenderTarget(composer.renderTarget1);
	for (const on of isMobile ? [night.value > .08] : [night.value > .08, night.value <= .08]) { // phones: the other half of the day is built when it comes, all at once takes too much memory
		lampLights.forEach((l, i) => l.visible = on && i < cap); headL.visible = on;
		if (!isMobile) renderer.compile(proxy, camera, scene); // the driver compiles in the background
	}
	if (isMobile) return warmSlowly(list, rt, vis);
	ultra?.warm();
	renderer.setRenderTarget(rt);
	for (const [l, v] of vis) l.visible = v;
	// (compileAsync throws when a material is thrown away meanwhile, so the waiting is done here)
	const waiting = [...renderer.info.programs];
	return new Promise(res => { const poll = () => waiting.every(p => !p.program || p.isReady()) ? res() : setTimeout(poll, 30); poll(); });
}
// slow motion (Z / 슬로우 in the phone): world runs at 30% for up to 8 s, gauge refills; offline only
function slowMo(dt) {
	const calm = cover.tick(dt); if (pressed.has('z') && cover.toggle()) pressed.delete('z'); // focus while aiming (cover.js)
	if (arms.open && !window.eungaeOnline?.on) dt *= .3; // time to choose
	if (astra?.active()) { slow.on = false; return dt * astra.slowTo() * (S.admin ? (S.devSpeed || 1) : 1); } // the suit has its own
	if (pressed.has('z')) {
		if (window.eungaeOnline?.on) toast('슬로우는 오프라인에서만 쓸 수 있어요');
		else if (!slow.on && slow.gauge < 1) toast('슬로우 게이지 충전 중');
		else { slow.on = !slow.on; toast(slow.on ? '슬로우 모션' : '슬로우 해제'); sfxTone(slow.on ? 180 : 360, .2, 'sine', .08); }
	}
	if (slow.on && (window.eungaeOnline?.on || player?.dead)) slow.on = false;
	if (slow.on) { slow.gauge -= dt; if (slow.gauge <= 0) { slow.on = false; toast('슬로우 해제'); } }
	else slow.gauge = Math.min(8, slow.gauge + dt * .5);
	if (grade) grade.uniforms.hurt.value = Math.max(grade.uniforms.hurt.value, slow.on ? .18 : 0);
	const dev = S.admin ? (S.devSpeed || 1) : 1;
	if (S.admin && S.devSlowInf && slow.on) slow.gauge = 8;
	return (slow.on ? dt * .3 : dt) * calm * dev * speedFx.time(dt, !!window.eungaeOnline?.on);
}
// a part of the game that throws is skipped for this frame only; unguarded, the same error would come back every frame and
// stop the rest of the frame, which looks like a frozen game
const failed = {};
function guarded(name, f) { try { f(); } catch (e) { if ((failed[name] = (failed[name] || 0) + 1) <= 3) console.error(name, e); } }
function step(dt) {
	game.carBooms = 0; game.time += dt; guarded('motion', () => { MO.tick(dt); SWAY.air.indoors = !!game.inside; SWAY.tick(dt); }); waterFx.update(dt); guarded('steps', () => playerSteps(dt)); guarded('blood', () => updateBlood(dt));
	if (S.admin) { if (S.infHunger) S.hunger = 100; if (S.infEnergy) S.energy = 100; const pc = player?.car; if (pc) { if (S.infFuel) { pc.fuel = tankSize(pc); pc.dryWarn = pc.lowWarn = false; } if (S.infNitro && pc.V.nitro) pc.nos = 1; } }
	if (S.admin && S.infArmor && S.vest) AR.repair(S, S.vest);
	if (S.admin && S.infCraft && game.ride) { const u = game.ride; u.boost = 1; if (u.D.shot) { u.ammo = u.D.shot[0]; u.plate = u.D.plate; u.flares = u.D.flares?.[0]; } }
	if (S.admin) { if (isGod()) { S.health = 100; if (player?.car) { player.car.health = 100; player.car.damage = 0; } } if (S.noWanted) { game.wanted = 0; game.heat = 0; } }
	if (pressed.has('v')) { S.view = S.view === 'first' ? 'third' : 'first'; tut.views++; camState.snap = true; toast(S.view === 'first' ? '1인칭 시점' : '3인칭 시점'); }
	guarded('stickup', () => stickup.input(dt)); guarded('gestures', () => gestures.input(dt)); guarded('sneak', () => sneak.input(dt));
	if (pressed.has('p')) { enterPhoto(); return; }
	if (pressed.has('k') && !(astra?.active() && !astra.tier.lite)) { openNet(); return; } // K is the killing mode of the suit
	if (pressed.has('l')) { rank.open(); return; }
	if (pressed.has('j') && !game.fight && !player.dead && !game.ride && !game.drone) { openPhone(); phoneApp('story'); return; }
	if (pressed.has('m')) { uiOpen = 'map'; $('bigmap').hidden = false; drawBigMap(); document.exitPointerLock?.(); return; }
	guarded('doors', () => living?.doors.frameStart()); // into a room or out of it, before anything looks at where the player is
	if (!game.inside) spaceTick(); // before the sky, which follows the camera
	updateSky(dt);
	updateSignals();
	updateNeeds(dt);
	updateFuelRun(dt);
	guarded('yearly', () => yearly?.update(dt));
	guarded('cannon', () => trips?.cannon.update(dt));
	game.funTxt = fun?.update(dt) || trips?.update(dt) || '';
	life?.update(dt * gameSpeed()); biz?.update(dt, dt * gameSpeed()); guarded('upkeep', () => upkeep.update(dt * gameSpeed())); game.storyTxt = ''; guarded('story', () => { game.storyTxt = story?.update(dt, dt * gameSpeed()) || ''; }); guarded('trophies', () => trophies?.update(dt, game.time)); guarded('daily', () => daily?.update(dt));
	if (game.ride && player.dead) craft.leave(true);
	if (player.dead && craft?.eject.on) craft.eject.end();
	if (craft && !game.ride) craft.update(dt);
	dressBase(game.ride ? game.ride.pos : player.pos);
	if (game.inside) { if (dive.on || dive.under) dive.frame(dt); stepInside(dt); return; }
	if (gangAreas.length) updateGangs();
	if (!player.dead) {
		if (game.drone) { updateDrone(dt); if (player.car) { player.car.throttle = 0; player.car.hand = true; } }
		else if (game.ride) { const fp = game.fishing ? '' : living.fishing.prompt(); if (game.fishing) living.fishing.update(dt); craft.update(dt); showPrompt(game.ride && !game.fishing ? tow.afloat() || fp : ''); }
		else if (craft?.eject.on) { craft.eject.step(dt); showPrompt(craft.eject.open ? '낙하산 · 이동 키로 내릴 곳을 고르세요' : '<kbd>SPACE</kbd> 낙하산 펴기'); }
		else {
			if (player.car) updatePlayerCar(dt); else updatePlayerFoot(dt * astra.pace());
			if (game.fishing) { living.fishing.update(dt); showPrompt(''); } else if (game.farming) { living.farm.update(dt); showPrompt(''); } else interactions(dt);
			if (game.inside) { updateCamera(dt); updateHUD(dt); return; } // walked through a door this frame
		}
		if (pressed.has('t') && !game.drone) openPhone();
	} else { player.deadT += dt; player.k = 0; player.pose(); }
	for (const c of cars) {
		if (c.fly) continue; // devitems.js moves it
		SE.level.y = c.pos.y; // each on its own level: over the bridge or under it
		if (c.ai) {
			guarded('carAI', () => { if (c.ai.mode === 'rider') riders.drive(c, dt); else if (c.ai.mode === 'racer') c.ai.drive(dt); else if (c.ai.mode === 'idle') { c.throttle = 0; c.hand = true; } else aiDrive(c, dt); });
		} else if (c !== player.car && !ctl.pushing(c)) { c.throttle = 0; c.steer = 0; if (c.loose && (c.driver || c.wrecked || c.vel.length() < 3)) c.loose = false; c.hand = !c.loose; if (c.loose) runOverPeople(c, dt); } // loose: its driver jumped out, it rolls on
		if (c.pos.distanceTo(player.pos) < 300 || c === player.car || c.ai?.mode === 'racer') { if (c.V.dev) { c.health = 100; for (let n = devCar.steps(c, dt), i = 0; i < n; i++) { c.update(dt / n); if (n > 2 && c === player.car && !c.air) runOverPeople(c, dt / n); } } else c.update(dt); } else if (!SP.inSpace(player.pos.x) && c.ai?.mode === 'traffic' && !c.police && c !== game.heist?.van && !c.owned && !c.story && c.pos.distanceTo(player.pos) > RING + 130 && rand() < dt) spawnTraffic(c, true);
		else c.obj.visible = false; // too far to be updated, so nothing would ever hide it
		if (c.V.light) { if (c.health <= 0) { c.health = 100; if (c === player.car) riders.hit(c, 9, c, { x: c.vel.x, y: c.vel.y }); else if (c.riders) riders.unseat(c, { x: c.vel.x, y: c.vel.y }, 6); c.fallen = c !== player.car; } continue; } // nothing on it can explode
		if (c.health <= 0 && !c.wrecked) { if (c.racing) c.health = 20; else if ((game.carBooms || 0) < 2) { game.carBooms = (game.carBooms || 0) + 1; guarded('explodeCar', () => explodeCar(c)); c.wrecked = true; } } // nobody's car blows up in the middle of a race; a big blast sets the cars off two a frame, not all in one
		if (c.wrecked) { updateWreck(c, dt); continue; }
		if (c.health < 35 && rand() < dt * 6) smoke(c.pos.clone().add(new V3(0, 1, 0).addScaledVector(new V3(Math.sin(c.a), 0, Math.cos(c.a)), c.V.L * .35)), c.health < 10 ? 0x111111 : 0x777777, 1.2, 2.5);
	}
	myLevel(); carCollisions(); riders.update();
	if ((game.tidyT = (game.tidyT || 0) + 1) % 90 === 0) tidyCars();
	DOORS.update(dt); guarded('carCtl', () => ctl.update(dt)); guarded('carFeat', () => { feat.update(dt); deck.update(dt); }); guarded('tow', () => tow.update(dt));
	if (player.car && !game.ride) boarding.drive(player.car, S.view !== 'first' && !player.car.wrecked && !player.car.taxi);
	if (player.car) pool.seatMine(); // after the car has moved
	guarded('bombs', () => bombs.update(dt)); guarded('dev', () => dev.update(dt)); guarded('devCar', () => devCar.update(dt)); guarded('boss', () => trips?.boss.update(dt)); guarded('astrape', () => astra.tick(dt));
	guarded('fxi', () => fxi.update(dt));
	// only the closest pedestrians are drawn (the rest keep walking unseen) so a 10x crowd stays smooth
	if ((game.npcTick = (game.npcTick || 0) + 1) % 12 === 1) {
		const cp = camera.position, cap = (isMobile || isLow() ? 28 : 64) * DETAIL[DR.level] * (S.quality === 'min' ? .6 : 1), avCap = (isMobile ? 8 : S.quality === 'medium' ? 14 : 24) * DETAIL[DR.level];
		const order = npcs.map(n => [n, (n.pos.x - cp.x) ** 2 + (n.pos.z - cp.z) ** 2]).sort((a, b) => a[1] - b[1]);
		order.forEach(([n], i) => { n.near = i < cap; n.avOk = i < avCap; });
	}
	camera.getWorldDirection(camFwd);
	ai.frame(dt);
	for (const n of [...npcs]) { SE.level.y = n.pos.y; guarded('npc', () => updateNPC(n, dt)); } myLevel();
	guarded('buses', () => (buses ||= createBuses({ scene, isMobile, cars, signalGreen, addToGrid, removeFromGrid, S, game, pressed, toast, fmt, save, night, camera, npcs, hit: busHits, off: () => outings.off(false), wall: () => trips?.boss.on ? trips.boss.spot() : null })).update(dt, player, !!game.inside || SP.inSpace(player.pos.x)));
	guarded('trains', () => trains?.update(dt, !!game.inside || SP.inSpace(player.pos.x)));
	guarded('flow', () => flow?.update(dt, night.value, !!game.inside || SP.inSpace(player.pos.x))); myLevel();
	guarded('crowd', () => { // everybody walking about who is not drawn one by one: the simple figures of crowd.js
		if (!crowd) return; crowdList.length = 0; const cp = camera.position, far = (isMobile ? 200 : 300) ** 2, off = !!game.inside || SP.inSpace(player.pos.x);
		crowd.mesh.visible = !off; if (off) return;
		for (const n of npcs) if (!n.model.visible && !n.dead && !n.down && !n.fly && !n.bike && !n.held && !n.bed && n.model.parent === scene && (n.pos.x - cp.x) ** 2 + (n.pos.z - cp.z) ** 2 < far) crowdList.push(n);
		crowd.update(crowdList, game.time);
	});
	living.update(dt); continent?.update(player.pos); guarded('seoul', () => seoul?.update(player.pos, dt)); guarded('halls', () => { if (!halls) return; stations?.update(dt); halls.update(dt, performance.timeOrigin / 1000 % 86400 + performance.now() / 1000); if (halls.now) weather.hideAir(); }); world.regions.update(performance.timeOrigin / 1000 % 86400 + performance.now() / 1000, dt, camera.position);
	guarded('schools', () => { schools.tick(dt); raids?.tick(dt); if (campus) campus.tick(dt); else openCampus(); }); guarded('concert', () => concert.update(dt)); guarded('bosingak', () => bosing.update(dt)); guarded('talk', () => talk.update(dt)); guarded('social', () => social.update(dt)); guarded('sneak', () => sneak.update(dt)); guarded('eyes', () => eyes.update(dt, camera, false)); guarded('animals', () => (animals ||= startAnimals()).update(dt, SP.inSpace(player.pos.x) || !!stations?.here())); myLevel(); guarded('theft', () => { theft.update(dt); myLevel(); }); updatePolice(dt); guarded('rescue', () => { rescue.update(dt); for (const n of npcs) if (n.bed) rescue.onBed(n); });
	for (const tg of world.targets) if (tg.reset > 0) { tg.reset -= dt; if (tg.reset <= 0) { tg.hp = 3; setTarget(tg, true); } }
	guarded('pipes', () => pipes.update(dt)); // once the cars have moved: the flames stay at the pipes
	guarded('effects', () => updateEffects(dt));
	fxi.recoil.update(dt);
	guarded('speed', () => { const c = player.car; speedFx.update(dt, veh(), !!game.inside); if (c && !player.dead) combo.passes(c, cars); combo.update(dt, player.dead ? null : c); spikes.update(dt, c); LP.showRamps(camera.position, (VIEW_DIST[S.quality] || 400) * 1.2); });
	if (!pool.cab) { updateCamera(dt); guarded('dive', () => dive.frame(dt)); disasters.camera(); trips?.cannon.look(); } // else once the driver has moved: online.moved
	if (!veh() && !game.ride && !game.drone) fxi.recoil.camera();
	updateViewModel(dt);
	updateTutorial(dt);
	updateHUD(dt);
	updateTouchUI();
	if ((game.mmT = (game.mmT || 0) + 1) % 2 === 0) drawMinimap();
	if (Math.floor(game.time / 30) !== Math.floor((game.time - dt) / 30)) save();
	const pc = player.car;
	headlights.shine(veh());
	// nearest police siren light
	const cop = cars.filter(c => c.siren).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
	if (cop) { sirenLight.position.copy(cop.pos).add(new V3(0, 2, 0)); sirenLight.color.set(Math.floor(game.time * 6) % 2 ? 0xff2020 : 0x2040ff); sirenLight.intensity = 60; } else sirenLight.intensity = 0;
	sirenCar = cars.filter(c => c.siren && !c.hush).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0] || null; // parked at an accident: lights only
	// audio
	if (audio.engine) {
		const e = audio.engine, ctx = audio.ctx;
		const sp = pc ? Math.abs(pc.vf) : 0, rpm = pc ? 45 + (sp % 14) * 6 + sp * 1.2 : 40;
		e.o.frequency.setTargetAtTime(rpm, ctx.currentTime, .05); e.o2.frequency.setTargetAtTime(rpm * .5, ctx.currentTime, .05);
		e.f.frequency.setTargetAtTime(300 + (pc ? pc.throttle * 600 + sp * 20 : 0), ctx.currentTime, .05);
		e.g.gain.setTargetAtTime(pc && !snd.has('car') ? .05 + Math.abs(pc.throttle) * .05 : 0, ctx.currentTime, .1);
		const fl = craft?.sound() || astra.sound() || (game.seat?.on && game.seat.r.air ? { rpm: 70, cut: 420, gain: .07 } : pc ? null : trains?.sound()); if (fl && !snd.flying()) { e.o.frequency.setTargetAtTime(fl.rpm, ctx.currentTime, .08); e.o2.frequency.setTargetAtTime(fl.rpm * .5, ctx.currentTime, .08); e.f.frequency.setTargetAtTime(fl.cut, ctx.currentTime, .08); e.g.gain.setTargetAtTime(fl.gain, ctx.currentTime, .1); }
		const d = sirenCar ? sirenCar.pos.distanceTo(player.pos) : 999;
		audio.siren.g.gain.setTargetAtTime(sirenCar && !snd.has('siren') ? clamp(1 - d / 120, 0, 1) * .06 : 0, ctx.currentTime, .1);
		audio.siren.o.frequency.setTargetAtTime(Math.floor(game.time * 1.5) % 2 ? 960 : 720, ctx.currentTime, .02);
	}
	for (const m of markers) {
		const d = m.pos.distanceTo(camera.position);
		m.beamMat.opacity = clamp((d - 4) / 30, 0, 1) * .28;
		m.ring.visible = d < 500; // a speck under its beam beyond that
		m.ring.rotation.z += dt; m.ring.scale.setScalar(1 + Math.sin(game.time * 3) * .08);
	}
}
// inside a home or the fight club: the city stands still and is not drawn
let roomAsks = '';
function stepInside(dt) {
	if (!player.dead) updatePlayerFoot(dt * astra.pace()); else { player.deadT += dt; player.k = 0; player.pose(); }
	{ const was = living.home?.ghost, now = living.interact(dt); if (astra.active() && !game.fight) { if (was) ['r', 'x'].forEach(k => pressed.delete(k)); for (const m of (roomAsks + (now || '')).matchAll(/<kbd>([A-Z])<\/kbd>/g)) pressed.delete(m[1].toLowerCase()); } roomAsks = now || ''; showPrompt(now); } // a key the room asks for is not also a skill of the suit
	if (!game.inside) return; // left through the door
	body.update(dt, false);
	if (pressed.has('t') && !game.fight) openPhone();
	living.update(dt); guarded('social', () => social.update(dt)); guarded('concert', () => concert.update(dt, true)); guarded('bosingak', () => bosing.update(dt, true)); guarded('schools', () => { schools.tick(dt); raids?.tick(dt); if (campus) campus.tick(dt); else openCampus(); }); guarded('boss', () => trips?.boss.update(dt)); guarded('astrape', () => astra.tick(dt));
	updateEffects(dt);
	weather.hideAir();
	living.light({ sun, hemi, scene, renderer, lamps: lampLights, fx: fxLight });
	headL.intensity = 0;
	updateCamera(dt); updateViewModel(dt); updateHUD(dt); updateTouchUI();
	if ((game.mmT = (game.mmT || 0) + 1) % 2 === 0) drawMinimap();
	if (Math.floor(game.time / 30) !== Math.floor((game.time - dt) / 30)) save();
	if (audio.engine) { audio.engine.g.gain.setTargetAtTime(0, audio.ctx.currentTime, .1); audio.siren.g.gain.setTargetAtTime(0, audio.ctx.currentTime, .1); }
}
// distance culling for the big island: static chunks (120 m) beyond the view range are skipped
let chunkObjs = null;
const occlusion = createOcclusion(renderer, world.walls);
// the country in the south comes and goes piece by piece
const startContinent = () => createContinent({ scene, world, kit: world.kit, isMobile, addToGrid, removeFromGrid, viewR: () => clamp((VIEW_DIST[S.quality] || 400) / 430, .55, 1.25),
	changed(list, added) { if (added) for (const o of list) LOD.freeze(o); if (!chunkObjs) return; if (added) { for (const o of list) if (o.userData.chunk) chunkObjs.push(o); } else { const gone = new Set(list); chunkObjs = chunkObjs.filter(o => !gone.has(o)); } } });

// cars in the car parks below ground: real ones, to be driven away. They go when nobody is near, unless somebody took them
const HALL_CARS = ['sedan', 'suv', 'hatch', 'van', 'sedan', 'suv', 'sports', 'taxi'];
const hallCar = (x, y, z, a, i) => { if (i >= (isMobile ? 3 : 8)) return null; const t = MD.VEHICLES[HALL_CARS[i % 8]] ? HALL_CARS[i % 8] : 'sedan', c = new Car(t, MD.SHIRTS[(i * 3 + 1) % MD.SHIRTS.length], x, z, a, {}); c.pos.y = y + .05; c.parked = true; c.block = true; return theft.lock(c); };
hallCar.drop = c => { if (c !== player?.car && !c.owned && !c.stolen && cars.includes(c)) c.remove(); };
const startSeoul = () => !SE.S.ready ? null : createSeoul({ scene, world, kit: world.kit, isMobile, addToGrid, removeFromGrid, viewR: () => clamp((VIEW_DIST[S.quality] || 400) / 430, .55, 1.25), night, signalGreen,
	changed(list, added) { if (added) for (const o of list) if (o.userData.chunk) LOD.freeze(o); if (!chunkObjs) return; if (added) { for (const o of list) if (o.userData.chunk) chunkObjs.push(o); } else { const gone = new Set(list); chunkObjs = chunkObjs.filter(o => !gone.has(o)); } } });

const VIEW_DIST = { min: 170, low: 260, medium: 380, high: 520, ultra: 700 };
// closer than this nothing is drawn. As far out as the view allows, so distant ground and sea stay apart
function setNear() {
	const c = camera.position, up = c.y - Math.max(0, groundY(c.x, c.z)), n = photo.active || game.inside ? .08 : (game.ride || astra.flying && up > 25 || game.seat?.on && game.seat.r.air) && S.view === 'third' ? clamp(up * .03, .3, 3) : S.view === 'third' && !player.car ? .2 : game.drone ? .3 : .08;
	if (Math.abs(camera.near - n) > n * .15) { camera.near = n; camera.updateProjectionMatrix(); }
}
let town = null;
function cullChunks() {
	pictures(camera.position, isMobile ? t => letGo([t]) : null); town?.update();
	const down = !!stations?.here(); if (down !== cullChunks.down) { cullChunks.down = down; cullChunks.n = -1; }
	if (!chunkObjs) { chunkObjs = [];  scene.traverse(o => { if (o.userData.chunk) chunkObjs.push(o); }); for (const o of chunkObjs) LOD.freeze(o); town = stowable(chunkObjs.filter(o => o.userData.static && o.isMesh && !o.isInstancedMesh && !o.userData.lod && !o.userData.proxy && o.geometry.attributes.position?.array)); }
	else if (Math.hypot(camera.position.x - (cullChunks.x || 0), camera.position.z - (cullChunks.z || 0)) > 150) cullChunks.n = 0; // a jump across the map: do not show a frame without the town
	else if ((cullChunks.n = (cullChunks.n || 0) + 1) % (astra?.flying && astra.speed > 200 ? 2 : 6) && !photo.active) return;
	// from the air the whole town has to be there, with the same detail up close as from the street
	const high = (!!game.ride || astra.flying || !!game.seat?.on || !!craft?.eject.on || !!trips?.cannon.on) && camera.position.y > 22, R = Math.max((VIEW_DIST[S.quality] || 400) * DETAIL[DR.level], high ? (isLow() ? 520 : 640) : 0) + 85, far = isMobile || isLow() ? 1 : 2, cx = camera.position.x, cz = camera.position.z;
	cullChunks.x = cx; cullChunks.z = cz;
	cullChunks.reach = R - 40; // the list is a few frames old when moving fast
	const sunk = !!stations?.here(); for (const o of chunkObjs) { if (sunk) { o.visible = false; continue; } /* nothing of the city is seen from the subway */ const c = o.userData.chunk; const d = Math.hypot(c.x - cx, c.z - cz), L = o.userData.lod; if (o.userData.proxy) { o.visible = !photo.active && d >= R && !SP.inSpace(cx); continue; } o.visible = photo.active || d < R || !!o.userData.keep;
		// phones: a block left far behind gives its graphics memory back (it is sent again when it comes into view)
		if (isMobile && !L && !o.isInstancedMesh && !o.userData.keep) { if (o.visible) o.userData.sent = true; else if (o.userData.sent && d > R + 120) { o.userData.sent = false; o.geometry.dispose(); } }
		if (L) { const e = d - 85; if (L.hide && e > L.hide * far * .5) o.visible = false; const g = (L.y0 == null ? e : Math.max(e, L.y0 - camera.position.y, camera.position.y - L.y1)) > L.at * far ? L.far : L.near; if (o.geometry !== g) o.geometry = g; } }
}
// people and cars behind buildings; the boxes are generous so that raised arms, guns and open doors stay inside
function movingThings(test) {
	for (const n of npcs) if (n.model.visible && !n.dead && !n.down) test(n.model, n.pos.x, n.pos.y + 1, n.pos.z, 2.2);
	for (const c of cars) if (c.obj.visible) test(c.obj, c.pos.x, c.pos.y + 1, c.pos.z, 6);
}
function render(dt) {
	setNear();
	cullChunks(); if (!game.inside) SP.showGround(scene, camera);
	occlusion.show();
	if (!game.inside) world.clutter?.update(camera, photo.active);
	updateWaterMode();
	// positions first (once for all passes): hidden things still cast shadows from where they are now
	scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; if (ultra?.on) ultra.track();
	guarded('socialView', () => social.draw(dt)); // a stream on the phone: before the occlusion below leaves out what only this camera cannot see
	if (!game.inside && !photo.active) occlusion.update(camera, chunkObjs, movingThings, cullChunks.reach);
	// shadows are redrawn every other frame (every third when the device struggles); the sun moves slowly
	renderer.shadowMap.autoUpdate = false; if ((render.f = (render.f || 0) + 1) % (DR.level ? 3 : 2) === 0) renderer.shadowMap.needsUpdate = true;
	grade.uniforms.time.value = game.time; grade.uniforms.toneMappingExposure.value = renderer.toneMappingExposure; grade.uniforms.px?.value.set(1 / renderer.domElement.width, 1 / renderer.domElement.height);
	renderer.info.autoReset = false; renderer.info.reset();
	const away = stations?.here() ? [...cars.map(c => c.obj), ...npcs.filter(n => !SE.below(n.pos.x, n.pos.z, n.pos.y)).map(n => n.model)].filter(o => o.visible) : null; if (away) for (const o of away) o.visible = false; // who is up in the street
	guarded('rush', () => speedFx.draw(grade.uniforms, dt, player && !game.inside && !photo.active ? veh() : null, !!ultra?.on, { night: night.value, el: sunDir.y, grey: game.inside || halls?.now ? 0 : wxNow?.grey ?? 0, bloom }));
	composer.render(dt);
	if (away) for (const o of away) o.visible = true;
	scene.matrixWorldAutoUpdate = true;
}


// ================================================================ touch / mobile controls
const forcedInput = /[?&]touch=[01]/.test(location.search); // ?touch=1 / ?touch=0 pins the control mode
// phone or tablet: decides graphics and crowd budgets, never changes while playing
const isMobile = /[?&]touch=1/.test(location.search) || (!forcedInput && 'ontouchstart' in window && matchMedia('(pointer: coarse)').matches);
// on-screen controls in use: follows the last input, so touchscreen laptops (Chromebooks) can switch at any time
let isTouch = isMobile;
// running: the stick pushed all the way, unless the player asked for a button. In the suit 가속 is a button of its own, unless they asked for the stick
const runByStick = () => S.runMode === 'auto' || !S.runMode && !astra?.active();
const touchState = { stickId: null, lookId: null, sx: 0, sy: 0, lx: 0, ly: 0, mx: 0, my: 0 };
// on-screen steering wheel: turned with one finger around its centre, up to ±540°, springs back to centre
const wheel = { id: null, ang: 0, last: 0, cx: 0, cy: 0, shown: null };
const WHEEL_MAX = 540;
const wheelSteer = () => clamp(wheel.ang / WHEEL_MAX * (S.wheelSens || 2.4), -1, 1);
function wheelUpdate(dt) {
	if (wheel.id === null && wheel.ang) { wheel.ang *= Math.exp(-dt * 10); wheel.ang -= Math.sign(wheel.ang) * Math.min(Math.abs(wheel.ang), 240 * dt); if (Math.abs(wheel.ang) < .5) wheel.ang = 0; }
	const el = $('wheel'); if (el && wheel.shown !== wheel.ang) { el.style.transform = `rotate(${wheel.ang.toFixed(1)}deg)`; wheel.shown = wheel.ang; }
}
const TOUCH_TEXT = {
	look: '화면 오른쪽을 손가락으로 드래그해 주변을 둘러보세요.',
	walk: '왼쪽 아래 조이스틱으로 걸어 보세요.',
	get run() { return runByStick() ? '조이스틱을 끝까지 밀면 달립니다.' : '달리기 버튼을 켜고 움직이면 달립니다.'; },
	jump: '점프 버튼을 눌러 보세요.',
	view: '지도 옆의 점 세 개(더 보기) 버튼을 열고 시점을 눌러 보세요. 두 번 하면 1인칭과 3인칭을 오가요.',
	car: '파란 표시가 있는 연습용 해치백까지 걸어가 탑승 버튼을 누르세요.',
	get drive() { return (S.steerMode === 'arrows' ? '◀ ▶ 버튼으로' : '왼쪽 핸들을 돌려') + ' 방향을 바꾸고, 엑셀·브레이크 페달로 달리고 멈춥니다. 조향 방식은 메뉴에서 바꿀 수 있습니다. 파란 표시가 있는 사격장 앞까지 운전하세요.'; },
	exit: '멈춘 뒤 탑승 버튼으로 내리세요.',
	buy: 'HARBOR RANGE 입구(파란 표시)에서 탑승 버튼(상호작용)을 눌러 피스톨을 받으세요. 튜토리얼 중엔 무료입니다.',
	shoot: '사격선(파란 표시)으로 가서 권총 그림 버튼으로 피스톨을 꺼내고, 동그란 조준 버튼을 켠 뒤 총알 버튼으로 표적을 3번 맞히세요.',
	photo: '폰을 열고 도구에서 카메라를 누르면 게임이 멈추고 버튼이 모두 사라집니다. 화면을 한 번 탭하면 버튼이 나와요. 조이스틱과 상승·하강 버튼으로 드론처럼 날고, 화면을 끌어 구도를 잡은 뒤 사진이나 녹화를 누르세요. 다 보면 종료를 누르세요.',
	end: '왼쪽 위 지도를 누르면 큰 지도가 열리고, 점 세 개 버튼 안의 메뉴에 그래픽 설정이 있습니다. 다음은 돈 버는 법을 하나씩 배워요.',
};
const PAD_TEXT = { // the lessons for a gamepad: text, then the buttons (gamepad.js)
	look: ['오른쪽 스틱을 움직여 주변을 둘러보세요.', 'RS'], walk: ['왼쪽 스틱으로 걸어 보세요.', 'LS'], run: ['걸으면서 왼쪽 스틱을 꾹 누르면 달려요. 멈추면 저절로 꺼져요.', 'L3'], jump: ['점프해 보세요. 낮은 상자나 벤치 위로 올라갈 수도 있어요.', 'A'],
	view: ['오른쪽 스틱을 두 번 눌러 1인칭과 3인칭을 바꿔 보세요.', 'R3'], car: ['파란 표시가 있는 연습용 해치백까지 걸어가 타세요.', 'Y'], drive: ['왼쪽 스틱으로 방향을 바꾸고, 오른쪽 트리거로 가속, 왼쪽 트리거로 멈춰요. 멈춘 채로 왼쪽 트리거를 계속 누르면 후진해요. 파란 표시가 있는 사격장 앞까지 운전하세요.', 'LS', 'R2', 'L2'],
	exit: ['멈춘 뒤 내리세요.', 'Y'], buy: ['HARBOR RANGE 입구(파란 표시)에서 버튼을 누르고 피스톨을 받으세요. 튜토리얼 중엔 무료예요.', 'Y'], shoot: ['사격선(파란 표시)으로 가서 피스톨을 꺼내고, 왼쪽 트리거로 조준해 오른쪽 트리거로 표적을 3번 맞히세요.', 'R1', 'L2', 'R2', 'X'],
	photo: ['휴대폰을 열고 도구에서 카메라를 고르세요. 왼쪽 스틱으로 날고 오른쪽 스틱으로 구도를 잡아 사진을 찍고, 종료 버튼으로 나오세요.', 'UP', 'A', 'B'], end: ['지도와 메뉴도 패드로 열 수 있어요. 버튼은 폰 > 설정 > 게임패드에서 언제든 볼 수 있어요.', 'RIGHT', 'MENU'],
};
dive = createDive({
	S, game, scene, camera, $, keys, pressed, mouse, player: () => player, touch: () => isTouch, few: isMobile, normals: T.waterNormals(), sand: T.sand().map, fx: waterFx, toast, fmt, save, audio,
	tone: sfxTone, splash: sfxSplash, noise: sfxNoise, hurt: (d, why) => hurtPlayer(d, false, null, false, why), skill, fast: () => S.admin && S.devRun ? 3 : 1, god: () => isGod() || guard.on, height: () => renderer.domElement.height,
	suited: () => !!astra?.active() || !!(S.admin && S.devWater), busy: () => !!uiOpen || photo.active, snap: () => { camState.snap = true; }, hideAir: () => weather.hideAir(),
});
const gamepad = createGamepad({
	diving: () => dive.on, ctl: { open: () => ctl.open, toggle: () => ctl.toggle() }, focus: () => cover.canFocus,
	S, $, game, toast, save, keys, pressed, mouse, touchState, suit: () => astra.active(), player: () => player, ui: () => uiOpen, rot: () => touchRot, audio: audioInit, escape: onEscape, photo: () => photo.active, photoSpeed, phonePage, phoneBtn, tick: () => sfxTone(620, .025, 'square', .025),
	map: { pan: (x, y) => maps.pan(x, y), zoom: f => maps.zoom(f), draw: () => drawBigMap(), mark: () => { const { x, z } = maps.view; if (mapAim) { if (mapAim.at && Math.hypot(mapAim.at[0] - x, mapAim.at[1] - z) < 1) aimGo(); else aimAt(x, z); return; } if (S.admin && S.devTp) { devTeleport(x, z); closeBigMap(); return; } setWaypoint(x, z); toast(S.waypoint ? '목적지를 찍었어요 · 분홍 선을 따라가세요' : '목적지를 지웠습니다'); drawBigMap(); } },
	changed: pad => { if (pad && isTouch) { wheel.ang = 0; mouse.right = false; unAim(); } if (!game.started) return; if (tut.on) stepText(); if (photo.active) showPhotoPad(); updateTouchUI(); if (uiOpen === 'map') drawBigMap(); },
});
function setTouchMode(on) {
	if (forcedInput || on === isTouch || uiOpen === 'padedit') return;
	isTouch = on;
	document.body.classList.toggle('touch', on);
	mouse.left = mouse.right = mouse.drag = photo.drag = false; unAim();
	if (on) {
		applyOrient();
		if (game.started) setupTouch();
		document.exitPointerLock?.();
	} else {
		mouse.locked = false; mouse.noLock = !canvas.requestPointerLock;
		wheel.ang = 0; $('pad').hidden = true; $('tut').classList.remove('mini');
		if (touchRot) { touchRot = 0; document.body.classList.remove('rot90', 'rotm90'); }
		document.body.classList.remove('pui'); delete document.body.dataset.o;
	}
	if (photo.active) showPhotoPad();
	fitView(true);
	if (!game.started) return;
	if (tut.on) stepText();
	toast(on ? '📱 모바일 모드' : '🖥️ PC 모드 · 화면을 클릭하면 마우스로 둘러봅니다');
}
// finger on the screen = mobile mode, mouse click or movement keys = PC mode
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouchMode(true); else if (e.pointerType === 'mouse') setTouchMode(false); }, true);
addEventListener('touchstart', () => setTouchMode(true), { capture: true, passive: true });
addEventListener('keydown', e => {
	if (!isTouch || e.repeat || e.isComposing || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
	if (touchState.stickId !== null || touchState.lookId !== null || wheel.id !== null) return; // a finger is still steering
	if (/^([wasd]|arrow.+)$/.test(keymap.to(keyOf(e)))) setTouchMode(false);
}, true);
let touchReady = false;
function setupTouch() {
	document.body.classList.add('touch');
	mouse.locked = true;
	const pad = $('pad'); pad.hidden = false;
	if (touchReady) return; // listeners are attached only once
	touchReady = true;
	const stick = $('stick'), nub = $('nub');
	const R = 60;
	let run = false;
	// analog joystick for walking (driving uses the pedal / steering buttons)
	const setMove = (x, y) => {
		touchState.mx = x; touchState.my = y;
		if (run && (x || y) && !player?.car && !game.ride) keys.add('shift'); else keys.delete('shift');
		nub.style.transform = `translate(${x * R}px, ${y * R}px)`;
	};
	const moveStick = t => {
		let [x, y] = tdelta(t.clientX - touchState.sx, t.clientY - touchState.sy); x /= R; y /= R;
		const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
		if (m < .12) { x = 0; y = 0; }
		setMove(x, y);
	};
	const findT = (e, id) => { for (const t of e.changedTouches) if (t.identifier === id) return t; return null; };
	const runBtn = $('runBtn');
	runBtn.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); run = !run; runBtn.classList.toggle('lit', run); navigator.vibrate?.(8); setMove(touchState.mx, touchState.my); }, { passive: false });
	stick.addEventListener('touchstart', e => {
		e.preventDefault(); audioInit();
		if (touchState.stickId !== null) return;
		const t = e.changedTouches[0]; touchState.stickId = t.identifier;
		const r = stick.getBoundingClientRect(); touchState.sx = r.left + r.width / 2; touchState.sy = r.top + r.height / 2; moveStick(t);
	}, { passive: false });
	// look: drag anywhere on the game view (not on buttons)
	canvas.addEventListener('touchstart', e => {
		e.preventDefault(); audioInit();
		if (touchState.lookId !== null) return;
		const t = e.changedTouches[0]; touchState.lookId = t.identifier; touchState.lx = t.clientX; touchState.ly = t.clientY;
	}, { passive: false });
	// move/end are tracked on window so a finger that slides off its start element keeps working
	addEventListener('touchmove', e => {
		let t = touchState.stickId !== null && findT(e, touchState.stickId);
		if (t) moveStick(t);
		t = touchState.lookId !== null && findT(e, touchState.lookId);
		if (t) {
			const k = photo.active ? 1 : S.touchSens || 1.6;
			const [ddx, ddy] = tdelta(t.clientX - touchState.lx, t.clientY - touchState.ly);
			mouse.dx += ddx * k; mouse.dy += ddy * k;
			touchState.lx = t.clientX; touchState.ly = t.clientY; mouse.lastMove = performance.now();
		}
		if (game.started && !uiOpen) e.preventDefault();
	}, { passive: false });
	const endTouch = e => {
		if (touchState.stickId !== null && findT(e, touchState.stickId)) { touchState.stickId = null; setMove(0, 0); }
		if (touchState.lookId !== null && findT(e, touchState.lookId)) touchState.lookId = null;
	};
	addEventListener('touchend', endTouch); addEventListener('touchcancel', endTouch);
	// buttons
	for (const b of pad.querySelectorAll('button[data-key]')) {
		const k = b.dataset.key;
		let tid = null;
		const down = e => {
			e.preventDefault(); e.stopPropagation(); audioInit();
			if (tid !== null) return; tid = e.changedTouches[0].identifier;
			b.classList.add('on'); navigator.vibrate?.(8);
			if (k === 'fire') { mouse.left = true; mouse.clicked = true; return; }
			if (k === 'aim') { mouse.right = !mouse.right; b.classList.toggle('lit', mouse.right); return; }
			if (k === 'escape') { onEscape(); return; }
			if (!keys.has(k)) pressed.add(k); keys.add(k);
		};
		const up = e => {
			if (tid === null || !findT(e, tid)) return; e.preventDefault(); tid = null;
			b.classList.remove('on'); if (k === 'fire') mouse.left = false; else if (k !== 'aim') keys.delete(k);
		};
		b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
	}
	$('ctlBtn').addEventListener('touchstart', e => { e.preventDefault(); navigator.vibrate?.(8); ctl.toggle(); }, { passive: false }); // windows, signals, ignition
	// steering wheel
	const wheelEl = $('wheel');
	wheelEl?.addEventListener('touchstart', e => {
		e.preventDefault(); e.stopPropagation(); audioInit();
		if (wheel.id !== null) return;
		const t = e.changedTouches[0], r = wheelEl.getBoundingClientRect(); wheel.id = t.identifier;
		wheel.cx = r.left + r.width / 2; wheel.cy = r.top + r.height / 2; wheel.last = Math.atan2(t.clientY - wheel.cy, t.clientX - wheel.cx);
		wheelEl.classList.add('held'); navigator.vibrate?.(6); wheel.hub = Math.hypot(t.clientX - wheel.cx, t.clientY - wheel.cy) < r.width * .19 ? { x: t.clientX, y: t.clientY, t: performance.now() } : null;
	}, { passive: false });
	addEventListener('touchmove', e => {
		if (wheel.id === null) return; const t = findT(e, wheel.id); if (!t) return;
		const dx = t.clientX - wheel.cx, dy = t.clientY - wheel.cy, a = Math.atan2(dy, dx);
		let d = a - wheel.last; d = Math.atan2(Math.sin(d), Math.cos(d)); wheel.last = a;
		if (Math.hypot(dx, dy) < 14) return; // too close to the hub to read an angle
		wheel.ang = clamp(wheel.ang + d * 180 / Math.PI, -WHEEL_MAX, WHEEL_MAX);
	}, { passive: false });
	const wheelEnd = e => { const t = wheel.id !== null && findT(e, wheel.id); if (t) { const h = wheel.hub; if (h && e.type === 'touchend' && performance.now() - h.t < 350 && Math.hypot(t.clientX - h.x, t.clientY - h.y) < 12) pressed.add('h'); wheel.id = null; wheelEl?.classList.remove('held'); } }; // the middle of the wheel is the horn
	addEventListener('touchend', wheelEnd); addEventListener('touchcancel', wheelEnd);
	// tap the tutorial card to fold/unfold it
	$('tut').addEventListener('touchstart', e => { if (e.target.closest('button')) return; $('tut').classList.toggle('mini'); });
	document.addEventListener('gesturestart', e => e.preventDefault());
}
// Android Chrome etc.; iPhone browsers don't allow it, use Add to Home Screen instead
function goFullscreen() {
	const de = document.documentElement;
	try { const r = (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' }); r?.then?.(() => S.orient !== 'auto' && screen.orientation?.lock?.(S.orient || 'landscape').catch(() => { })).catch(() => { }); } catch { }
}
// player-made control layout (menu > 버튼 위치 바꾸기)
const padEditor = createPadEditor({
	$, rot: () => touchRot, getLayout: () => S.padLayout, setLayout: l => { S.padLayout = l; save(); }, suit: () => astra.any(), touch: () => isTouch, admin: () => !!S.admin,
	onScale: s => { const px = mm.clientWidth * s * Math.min(devicePixelRatio || 1, isMobile ? 2 : 3), n = px > 660 ? 800 : px > 440 ? 600 : 400; if (mm.width !== n) { mm.width = mm.height = n; if (game.started && player) drawMinimap(); } },
	onClose: saved => { uiOpen = null; updateTouchUI(); lockPointer(); toast(saved ? '화면 배치를 저장했습니다' : '화면 배치를 바꾸지 않았습니다'); },
});
const touchUI = createTouchUI({ $, vibrate: () => navigator.vibrate?.(8), at: id => padEditor.at(id), gear: k => { pressed.add(k); } });
// what the buttons need to know to be there or not (touchui.js)
function padState() {
	const p = player, car = !game.drone && p?.car || null, u = game.ride, D = u && CRAFT[u.type], suited = astra.active(); if (!p) return;
	const w = weapon(), am = S.ammo[p.weapon], melee = isMelee(w), inFight = !!game.fight || !!game.drone; const owned = arms.list().length;
	$('runBtn').hidden = runByStick();
	cover.look(1 / 60);
	touchUI.update({ cover: cover.canCover, covered: cover.on, focus: cover.canFocus && (mouse.right || cover.focusing), focusing: cover.focusing,
		car, deck: !!car && ctl.plain(car), ride: u ? D.kind : '', air: !!u?.air, suited, fight: inFight, melee: !u && (melee || inFight), cash: !!w.cash && !u && !inFight && !suited, gun: !melee && !inFight && !suited && !living?.workout.on && !trips?.kayak.on && !(car && w.beam) && (!p.swim || !!car || !!u), mag: am?.mag, res: am?.res, cap: w.cap, reloading: p.reload > 0, owned,
		ult: suited && astra.cd('ult') <= 0, threat: !!u && craft.threat, armed: !!D && (!!D.gun || D.weapon === 'bomb'), gym: !!living?.workout.on || !!trips?.kayak.on, swim: !u && !car && p.swim, deep: !u && dive.can(p), asked: !!showPrompt.asked, stuck: !!game.drone, racer: !!game.drone?.race, key: `${!!car}${u?.type}${suited}${!!uiOpen}`,
	});
}
const openLayout = at => { touchUI.close(); keys.clear(); uiOpen = 'padedit'; document.exitPointerLock?.(); padEditor.open(at); };
$('padEditBtn').onclick = () => { $('pause').hidden = true; openLayout(); };
// the player's own keys (menu > 키 배치)
keymap.init({
	S, mode: () => game.drone || game.ride ? 'fly' : player?.car ? 'drive' : astra?.active() ? 'suit' : 'foot',
	extra: () => { const T = SUIT_T[superDev() ? SUIT_ID : SUIT_BUY]; return Object.entries(astra.SKILLS).filter(([id, k]) => k[0] && !T.off.has(id)).map(([, k]) => [k[0], k[2]]); },
	shows: (k, r) => k === '`' ? !!S.admin : k === 'u' && !r[2].includes('drive') ? astra.any() : true,
});
function keyHints() { // the lists of keys on the screen and in the menu, and the keys named on buttons
	for (const e of document.querySelectorAll('#controls kbd,#pause .ctrl-grid kbd,#suitKeys kbd')) { e.dataset.k ??= e.textContent; e.textContent = keymap.word(e.dataset.k, e.closest('#suitKeys') ? 'suit' : e.closest('[data-m]')?.dataset.m || 'foot'); }
	for (const e of [$('adminBadge'), ...document.querySelectorAll('#photoBar button,.keyHint,#net h2 small')]) { const t = e.dataset.k ??= /\[(.)\]/.exec(e.textContent)?.[1] || ''; if (t) e.textContent = e.textContent.replace(/\[[^\]]+\]/, `[${keymap.word(t, 'foot')}]`); }
	if (tut.on) stepText();
}
const keyPanel = createKeyPanel({
	$, S, save, touch: () => isTouch, changed: () => { heldKeys.clear(); keys.clear(); keyHints(); }, suit: () => astra.any(), size: (id, v) => padEditor.hudSize(id, v), layout: openLayout,
	close: () => { uiOpen = null; lockPointer(); save(); },
});
const openKeys = () => { keys.clear(); uiOpen = 'keys'; document.exitPointerLock?.(); keyPanel.open(); };
$('keysBtn').onclick = () => { $('pause').hidden = true; openKeys(); }; $('padKeysBtn').onclick = () => { padEditor.close(true); openKeys(); };
keyHints();
// the suit's own buttons (.sk in the template): shown while it can fight, the round ones fill up again as a skill comes back
let skBtns = null, suitMore = false;
// ⚡ at the top right: puts the flying suit on and off, for whoever has one, wherever the U key would
function suitButton() {
	const b = $('suitBtn'), mine = [SUIT_BUY, SUIT_ADM, SUIT_ID].some(k => astra.has(k)), on = mine && isSuitOn();
	b.classList.toggle('none', !mine); b.hidden = !mine || !player || player.dead || !!player.car || !!game.ride || !!game.fight; b.classList.toggle('lit', on);
	const t = on ? '벗기' : '변신'; if (b.textContent !== t) b.textContent = t;
}
const isSuitOn = () => [SUIT_BUY, SUIT_ADM, SUIT_ID].includes(S.devSuit) && astra.has(S.devSuit);
function suitPad(pad) {
	const on = astra.active(); if (pad.classList.contains('suited') !== on) { pad.classList.toggle('suited', on); suitPad.o = null; $('aimBtn').textContent = on ? astra.SKILLS.ray[3] : '조준'; $('runBtn').textContent = on ? '가속' : '달리기'; if (!on) { suitMore = false; pad.classList.remove('more'); if (mouse.right) { mouse.right = false; unAim(); } } }
	if (!on) return; pad.classList.toggle('lite', astra.tier.lite); if (pressed.has('sk_more')) { suitMore = !suitMore; pad.classList.toggle('more', suitMore); $('skMore').textContent = suitMore ? '닫기' : '스킬'; } if (pressed.has('sk_voice')) { S.aideVoice = S.aideVoice === false; if (!S.aideVoice) astra.aide.hush(); toast(`${astra.aide.name} 음성 ${S.aideVoice ? '켜짐' : '꺼짐 · 자막만 나와요'}`); save(); }
	{ const h = astra.holding, k = astra.killing, o = astra.over; if (suitPad.o !== o) { suitPad.o = o; suitPad.h = null; pad.classList.toggle('surge', o); $('aimBtn').textContent = astra.label('ray'); for (const b of pad.querySelectorAll('[data-sk]')) { const id = b.dataset.sk; if (!astra.NAMES[id]) continue; b.base ??= b.innerHTML; b.innerHTML = o ? astra.label(id).replace(' ', '<br>') : b.base; } } if (suitPad.h !== h) { suitPad.h = h; $('skChain').textContent = h ? '던지기' : astra.label('chain'); } if (suitPad.k !== k) { suitPad.k = k; pad.classList.toggle('killing', k); } const m = ['호위', '원격', '호위'][astra.mode]; if (suitPad.m !== m) { suitPad.m = m; $('skMode').innerHTML = `드론<br>${m}`; } $('skVoice').classList.toggle('lit', S.aideVoice !== false); }
	for (const [b, id] of skBtns ||= [...pad.querySelectorAll('[data-sk]')].map(b => [b, b.dataset.sk])) {
		const p = Math.round(astra.cd(id) * 50) * 2, t = p ? astra.badge(id) : ''; if (b.cdP !== p) { b.cdP = p; b.style.setProperty('--cd', p + '%'); } if (b.cdT !== t) { b.cdT = t; b.dataset.left = t; } b.classList.toggle('poor', !astra.can(id)); b.classList.toggle('lit', astra.lit(id));
	}
}
function updateTouchUI() {
	if (!isTouch) return;
	if (uiOpen === 'padedit') { padEditor.update(); return; }
	const pad = $('pad');
	const rk = game.ride?.D.kind;
	pad.classList.toggle('driving', (!!player?.car || !!rk) && !game.drone);
	pad.classList.toggle('riding', !!rk || !!player?.car?.V.light); pad.classList.toggle('flying', rk === 'heli' || rk === 'plane');
	const flying = rk === 'heli' || rk === 'plane';
	if (rk && pad.dataset.rk !== game.ride.type) {
		const ty = pad.dataset.rk = game.ride.type;
		$('flyUp').hidden = $('flyDn').hidden = rk === 'plane'; // a plane is steered with the stick alone
		$('flyFlare').hidden = !CRAFT[ty].plate; $('flySight').hidden = CRAFT[ty].weapon !== 'bomb'; $('flyCarpet').hidden = CRAFT[ty].weapon !== 'bomb' && !CRAFT[ty].nuke; $('flyCarpet').textContent = CRAFT[ty].nuke ? '핵폭탄' : '융단폭격'; $('flyFire').hidden = CRAFT[ty].weapon !== 'jet'; $('flyFire').textContent = rk === 'heli' ? '로켓' : '미사일';
	}
	if (flying) $('nosBtn').hidden = false; else if (!player?.car) $('nosBtn').hidden = true;
	const fireTxt = astra.active() ? astra.label('shot') : rk && CRAFT[game.ride.type].weapon === 'bomb' ? '폭탄' : { hoop: '던지기', tower: '내리치기' }[game.fair?.id] || (player?.swim ? '하강' : '사격'); if ($('fireBtn').textContent !== fireTxt) $('fireBtn').textContent = fireTxt;
	{ const t = flying ? '부스트' : player?.car?.V.light ? '전력 질주' : '니트로'; if ($('nosBtn').textContent !== t) $('nosBtn').textContent = t; }
	if (!rk && pad.dataset.rk) { pad.dataset.rk = ''; if ($('flySight').classList.contains('lit')) { $('flySight').classList.remove('lit'); mouse.right = false; } }
	{ const sky = !!player?.car?.V.sky; $('wheelieBtn').hidden = !!rk || !player?.car?.V.bike && !sky; const t = sky ? '회전' : '윌리'; if ($('wheelieBtn').textContent !== t) $('wheelieBtn').textContent = t; } $('wheelieBtn').classList.toggle('lit', !!player?.car?.pull);
	$('lampBtn').hidden = !!rk; // aircraft and boats have none
	$('ctlBtn').hidden = !!rk || !ctl.plain(player?.car); $('ctlBtn').classList.toggle('lit', deck.open);
	if (rk && isTouch) wheelUpdate(1 / 60);
	suitPad(pad); suitButton(); $('detBtn').hidden = !bombs.armed; $('giveBtn').hidden = !stickup.canGive; $('lowBtn').hidden = $('whisBtn').hidden = !sneak.low; $('lowTray').classList.toggle('lit', sneak.low); { const fly = !!game.drone; if (suitPad.fly !== fly) { suitPad.fly = fly; $('aimBtn').textContent = fly ? '하강' : '조준'; } const t = astra.active() || dive.on || fly ? '상승' : stickup.grip ? '꽉 잡기' : S.admin && S.devJet ? '점프·비행' : cover.canRoll && (mouse.right || cover.on) ? '구르기' : '점프'; if ($('jetBtn').textContent !== t) $('jetBtn').textContent = t; }
	{ const d = !!player?.car?.V.dev, y = !!player?.car?.V.sky, fl = y && skyCar.flies(), k = d ? 'dev' : y ? fl ? 'sky' : 'hop' : ''; for (const [id, on, t] of [['skyFlyBtn', fl, '날기'], ['skyStickBtn', y && skyCar.sticks(), '벽 붙기']]) { const b = $(id); b.hidden = !y || !!rk; if (b.dataset.on !== (on ? '1' : '0')) { b.dataset.on = on ? '1' : '0'; b.innerHTML = `${t}<br>${on ? '켬' : '끔'}`; } } if ($('hornBtn').dataset.dev !== k) { $('hornBtn').dataset.dev = k; $('hornBtn').textContent = d ? '충격파' : '경적'; $('handBtn').innerHTML = k === 'hop' ? '점프' : k ? '비행' : '핸드<br>브레이크'; $('sideBtn').innerHTML = fl ? '하강' : '사이드<br>브레이크'; $('sideBtn').hidden = !k; } }
	pad.hidden = !!uiOpen || photo.active || !game.started || !!mouse.pad;
	padState(); padEditor.update();
	if (player && !game.fight && isMelee(weapon()) && mouse.right && !game.ride && !astra.active()) { mouse.right = false; unAim(); }
}
// ================================================================ start
{ const t = setInterval(() => { if (!door.open) return; clearInterval(t); SE.io.url = assetUrl; SE.early(); }, 500); }
function startGame() {
	if (!door.open) return;
	audioInit();
	if (isTouch && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !navigator.standalone) goFullscreen();
	else if (isTouch) lockOrient();
	S.quality = $('qIntro').value; S.real = $('realIntro').value; S.startAt = $('whereIntro').value;
	if (blackbox?.low && !S.plainPeople) S.plainPeople = 1; // the game broke off on this phone although it was at its lightest: back to the simple figures
	S.onlineName = $('introName').value.trim().slice(0, 12) || S.onlineName;
	S.onlineMode = $('modeIntro').value; $('modeSel').value = S.onlineMode;
	$('loading').textContent = '마을을 짓는 중… (텍스처와 모델을 생성합니다)';
	$('start').disabled = true;
	let onScreen = null; if (isMobile) AS.queueLoads(new Promise(r => { onScreen = r; }));
	if (isMobile && S.autoRes !== false) DR.scale = S.quality === S.phoneScale?.q ? clamp(S.phoneScale.v, .6, 1) : S.quality === 'ultra' ? .8 : 1; // the sharpness this phone settled at last time
	setTimeout(async () => {
		await LOD.ready;
		await buildEverything();
		if (isMobile) for (const m of world.bigPictures) letGo([m]); // sign pages, 16 MB each
		setupPost(); if (isMobile) await new Promise(r => setTimeout(r, 25));
		makePlayer(); refreshAtts(); if (SE.inSeoul(player.pos.x, player.pos.z)) await Promise.race([seoul.ready(player.pos.x, player.pos.z, 300), new Promise(r => setTimeout(r, 15000))]);
		// tutorial drive target on the road in front of the range
		world.pois.tutDrive = new V3(world.pois.gunshop.x, 0, RZ[2] + 2.5);
		// traffic + parked cars at the dealer
		const palette = ['#ae4f43', '#496f8c', '#d3b46c', '#dad3bd', '#516956', '#6e576e', '#363e42', '#1d1f22', '#f2f2f0', '#8a1c1c'];
		const nTraffic = isMobile ? 14 : 26, nPeople = Math.round((isMobile ? [300, 150, 80][blackbox.safe] : 640) * DENSITY());
		const nearTypes = MIX.near(nTraffic, t => MD.VEHICLES[t], !isMobile && !isLow()); // carmix.js: what drives around town
		for (let i = 0; i < nTraffic; i++) { const t = nearTypes[i % nearTypes.length], c = new Car(t, t === 'taxi' ? MD.VEHICLES.taxi.color : palette[(rand() * palette.length) | 0], 0, 0, 0, { ai: { mode: 'traffic' } }); spawnTraffic(c, true); }
		// ten times the traffic: the rest drive as a flow further off and swap with real cars near the player (flow.js)
		try {
			const flowN = Math.round((isMobile ? 140 : 260) * DENSITY()) - nTraffic;
			flow = createFlow({ scene, cars, Car, player: () => player, camera, signalGreen, rand, types: MIX.flow(flowN, t => MD.VEHICLES[t], !isMobile && !isLow()), drawMax: isMobile ? 45 : 160, palette, vehicles: MD.VEHICLES, total: flowN, share: () => carsOut(S.clock, S.day), buses: () => buses?.cars() || [],
				sample: t => { const o = MD.makeVehicle(t, MD.VEHICLES[t].color); AS.registerCar(o); return o; },
				realCap: Math.round((isMobile ? 24 : 44) * Math.min(1, DENSITY())), rIn: isMobile ? 85 : 115, rFar: isMobile ? 240 : 340, onReal: c => { fxi?.fix(c); theft.fresh(c); } });
		} catch (e) { console.error('flow', e); flow = null; }
		try { crowd = createCrowd(scene, nPeople); } catch (e) { console.error('crowd', e); crowd = null; }
		const L = world.pois.dealerLot;
		MIX.LOT.forEach((t, i) => { const c = new Car(t, MD.VEHICLES[t].color, L.x + 22 + i * 2.8 + 1.4, L.z, Math.PI, {}); c.hand = true; c.forSale = true; theft.lock(c); });
		S.cars.forEach((t, i) => MD.VEHICLES[t] && spawnOwned(t, i)); // a car type from another version must not stop the game from starting
		if (S.waypoint) { const { x, z } = S.waypoint; S.waypoint = null; setWaypoint(x, z); }
		const addPerson = i => { const late = (i * .618) % 1 > peopleOut(S.clock, S.day); const n = new Human(NPC_LOOKS(), 0, 0); n.avSeed = i * 7 + 3; n.model.scale.setScalar(ST.sizeOf(n.avSeed)); LOD.lazyModel(n.model); n.model.traverse(o => { if (o.geometry && o.geometry.parameters?.radius < .03) o.visible = false; }); n.rank = (i * .618) % 1; placeNPC(n); if (late) { n.rest = true; n.pos.x += 600; n.model.visible = false; } npcs.push(n); };
		let have = isMobile ? 40 : nPeople; for (let i = 0; i < have; i++) addPerson(i);
		riders.start();
		// set initial camera
		camState.snap = true;
		updateSky(0);
		await Promise.race([warmShaders(), new Promise(r => setTimeout(r, isMobile ? 12000 : 6000))]).catch(e => console.warn('shader warm-up', e));
		setTimeout(warmShaders, 20000); // again once the downloaded models are in
		for (let i = 0; i < 2; i++) spareGuns.push(AS.registerGun(MD.makeGun('pistol'), 'pistol'));
		if (S.startAt === 'home' && !$('tutOn').checked) wakeHome();
		$('intro').hidden = true; $('hud').hidden = false;
		game.started = true; blackbox?.start();
		if (isMobile) { // the rest of the people and the downloaded models follow once the first pictures are drawn
			setTimeout(onScreen, 1500); setTimeout(() => loadFilm(renderer, true), 1000);
			const more = setInterval(() => { if (have >= nPeople) clearInterval(more); else addPerson(have++); }, 60);
		}
		canvas.focus();
		lockPointer();
		if (isTouch) setupTouch();
		if ($('tutOn').checked) startTutorial(); else if (!hadSave) earn?.fresh();
		if (S.onlineMode !== 'offline' && !/[?&]offline=1/.test(location.search)) goOnline();
		toast('응애마을에 오신 걸 환영합니다');
	}, 30);
}
applySteerMode();
$('orientIntro').value = S.orient || 'landscape';
$('orientIntro').onchange = e => { S.orient = e.target.value; $('orientSel').value = S.orient; applyOrient(); save(); };
function lockOrient() { if (S.orient && S.orient !== 'auto') screen.orientation?.lock?.(S.orient).catch(() => { }); else screen.orientation?.unlock?.(); }
$('start').onclick = startGame;
const blackbox = isMobile ? createBlackbox({
	version: GAME_VERSION.split(' ')[0], renderer, canvas, box: $('crashNote'), save, quality: () => S.quality + (DR.scale < 1 ? ' ' + DR.scale.toFixed(2) : ''),
	state: () => [uiOpen || (player.car ? player.car.V.name : player.dead ? '쓰러짐' : '걷는 중'), Math.round(player.pos.x) + ',' + Math.round(player.pos.z), S.weather || 'clear', game.inside ? '실내' : '', online.on ? '온라인' : '오프라인'].filter(Boolean).join(' · '),
	busy: () => { try { let av = 0, near = 0; for (const n of npcs) if (n.model.visible) { near++; if (n.model.userData.avOn) av++; } return [`사람 ${npcs.length}/${near}/${av}`, `차 ${cars.length}`, online.on && `친구 ${online.remotes().length}`, player?.weapon && MD.WEAPONS[player.weapon].name, astra?.active() && '슈트', gestures.cash?.on && `지폐 ${gestures.cash.count}`, trips?.boss.on && '보스', game.wanted && `별 ${game.wanted}`].filter(Boolean).join(' · '); } catch { return ''; } },
	choose(q) { S.quality = $('qIntro').value = q; save(); },
}) : null; // see blackbox.js
if (isTouch) document.body.classList.add('touch');
if (isMobile && !localStorage.getItem(SAVE_KEY)) S.quality = 'low';
// Retina Macs render a lot of pixels; start them one step lower (still changeable on the start screen / menu)
else if (!localStorage.getItem(SAVE_KEY) && /Mac/.test(navigator.platform || navigator.userAgent) && devicePixelRatio > 1 && S.quality === 'high') S.quality = 'medium';
if (blackbox?.quality && blackbox.quality !== S.quality) { S.lowered = { from: S.lowered && S.lowered.to === S.quality ? S.lowered.from : S.quality, to: blackbox.quality }; S.quality = blackbox.quality; } // it kept closing: one step down for now
else if (S.lowered && blackbox && !blackbox.safe && !blackbox.broke) { if (S.quality === S.lowered.to) S.quality = S.lowered.from; S.lowered = null; } // it holds again: what the player had chosen, unless they picked another one since
$('qIntro').value = S.quality; $('realIntro').value = S.real || 'auto'; if (!S.homeSpawn) { S.homeSpawn = 1; S.startAt = 'home'; } $('whereIntro').value = S.startAt || 'home'; // v4.37.0: everybody starts at home, unless another place is picked again
$('tutOn').checked = !S.tutorialDone;
requestAnimationFrame(frame);

// ================================================================ online (rooms through a public MQTT broker)
const onlineBus = { chat: [], dm: [], pay: [], status: [] };
const fire_ = (k, ...a) => { for (const f of onlineBus[k]) try { f(...a); } catch (e) { console.warn(e); } };
const chatLines = [];
function chatLine(text, isChat) {
	chatLines.push({ text, t: performance.now() }); if (chatLines.length > 7) chatLines.shift();
	drawChat(); if (isChat) { sfxTone(880, .05, 'sine', .04); fire_('chat', text); }
}
function drawChat() {
	const box = $('chatLog'); if (!box) return;
	const now = performance.now();
	box.replaceChildren(...chatLines.filter(l => now - l.t < 12000).map(l => { const d = document.createElement('div'); d.textContent = l.text; return d; }));
}
setInterval(drawChat, 1000);
const r1 = v => Math.round(v * 10) / 10;
// another player's gun: the same reload and pump movements, heard from where they stand
function handleRemote(r, gun, type, reloading, dt) {
	if (!gun || !GP.spec(type)) return null; const h = r.hands ||= GP.hands(); if (h.type !== type) GP.handle(h, type, 0);
	if (reloading && !h.R && !h.done) h.R = GP.begin(type, 1, 7, 6); if (!reloading) { h.R = null; h.done = false; } if (r.flash) GP.fired(h, type);
	if (GP.handle(h, type, dt, name => { if (!['load', 'magdrop', 'dump'].includes(name)) snd.gun(name, r.pos, .8); })) h.done = true;
	GP.move(gun, type, h.o, { kick: h.kick, spin: h.spin, plain: !r.model.userData.rig }); return h.o;
}
const suitRoom = () => game.inside.kind === 'home' || !!campus?.inside || !!raids?.inside;
astra = createAstrape(Object.create(boomCtx, Object.getOwnPropertyDescriptors({
	lane: () => snd.lane(),
	AS, pressed, mobile: isMobile, el: $('hud'), save, body: p => { AS.wantAvatarIdx(p.model, S.avatar ?? 0); AR.showVest(p.model, 0); }, bounds: { x0: MAP.x0 - 3200, x1: MAP.x1 + 3200, z0: MAP.z0 - 3200, z1: MAP.z1 + 3200 },
	carry: (o, car, at) => dev.carry(o, car, at), free_: (o, v) => dev.free(o, v),
	airs: () => { const L = craft ? craft.standing() : []; if (game.heli) L.push(game.heli); return L; }, airWreck: u => craft.wreck(u), snap: () => { camState.snap = true; }, wet: (x, z) => rainNow() || [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].some(q => SW.offshore(x + q[0], z + q[1], 0) > 0), airDown: u => craft.setDown(u),
	info: r => { // what another player's game says about him; older versions send no money
		const m = r.s || {}, v = Array.isArray(m.iv) ? m.iv.map(Number) : null, ok = (i, hi) => v && Number.isFinite(v[i]) ? clamp(v[i], 0, hi) : null, w = MD.WEAPONS.find(q => q.type === m.w), T = r.car ? r.car.V?.name : r.air ? '항공기' : null;
		return { money: ok(0, 1e13), armor: ok(1, 9999) ?? (m.av ? `Lv.${m.av | 0}` : 0), armorMax: ok(2, 9999), wanted: ok(3, 6), weapon: w?.name || '맨손', car: T, speed: r.vel.length(), state: m.sp ? '지금은 무적' : m.sw ? '수영 중' : m.ad ? '관리자' : '' };
	},
	// rooms: the suit works at home and wherever guns do (campus.js), not in places for children
	room: () => { const R = game.inside && suitRoom() ? living.bldg.room : null; return [...(game.inside?.kind === 'bldg' && R?.people || []), ...(raids?.foes || []), ...(campus?.foes || [])].filter(n => !n.out && !n.gone && !!game.inside === n.pos.x > 5000); },
	loud: () => { if (game.inside) raids?.shot(); }, peace: () => noFight() || !!game.inside && !suitRoom(),
	provoke: () => { if (noFight()) noWay(); else if (game.time - (game.suitNo ?? -9) > 2.5) { game.suitNo = game.time; toast('여기서는 슈트 무기를 쓸 수 없어요'); } },
	groundY: (x, z) => x > 5000 && game.inside ? 0 : groundY(x, z), breakAt: (p, r) => { if (!game.inside) boomCtx.breakAt(p, r); },
	free: () => !veh() && !game.ride && (!game.inside || /^(home|bldg)$/.test(game.inside.kind)) && !game.fight && !game.seat && !game.fair && !game.hiding && !game.fishing && !game.farming && !game.drone && !craft?.eject.on && !boarding.busy && !modes.live && !SP.inSpace(player.pos.x) && !(player.fall > 0),
	move: () => { const st = (isTouch || touchState.stickId === 'pad') && touchState.stickId !== null; return { f: st ? -touchState.my : (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0), s: st ? touchState.mx : (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), run: keys.has('shift') || st && runByStick() && touchState.stickId !== 'pad' && Math.hypot(touchState.mx, touchState.my) > .92 }; },
	floorAt: (x, z, y) => Math.max(SW.offshore(x, z, y) >= -6 ? Math.max(seaFloor(x, z, y), SW.WATER_Y) : seaFloor(x, z, y), carFloor(x, z, y)), roof: collideRoof, prepare: p => HS.prepare(p.pos.x, p.pos.z, 130),
	impact: (h, d, dmg) => impact(h, d, dmg, true), hitFx: k => fxi.feedback.hit(k), scare: (p, r) => scare(p, r, 'blast'), noise: (v, type, f, dur, q) => audio.ctx && sfxNoise(v, type, f, q, dur), thunder: () => snd.thunder(), rain: () => rainNow() ? 1 : 0, night: () => night.value, attack: fired => { if (fired) guard.drop(); },
})));
const online = createOnline({
	suitPose: (r, m) => astra.remotePose(r, m), suit: (r, dt, d) => guarded('suitOther', () => astra.remote(r, dt, d)), suitGone: r => astra.gone(r),
	lamp: c => headlights.state(c), dazzle: (c, k) => headlights.dazzle(c, k),
	handle: handleRemote,
	cabOf: id => pool.cabOf(id), sit: (r, cab) => cab !== player.car && pool.sit(r.model, cab, pool.typeOf(r.s.rd[0], cab), r.s.rd[1]), aboard: r => !!pool.cab && pool.host === r, mate: r => pool.mate(r), carrying: () => pool.carrying(), exposed: r => pool.exposed(r),
	moved: dt => { if (pool.cab && pool.follow()) { updateCamera(dt); disasters.camera(); } },
	scene, camera, makeCraft, ride: (k, h) => boarding.ride(k, h), avDist: () => realPeople() ? avDist() : 0, makeChute, airTick: (r, dt) => craft?.remote(r, dt), airGone: o => craft?.dropFx(o),
	seen: (key, v) => living?.seen(key, v) || null, gest: (r, m) => gestures.remote(r, m), carCtl: (car, c) => ctl.remote(car, c), gunpoint: (r, m, dt) => { const a = stickup.remote(r, m, dt), b = ctl.pushPose(m) || sneak.remote(m); return a && b ? { ...b, ...a } : a || b; }, coverPose: (r, m, dt) => { const a = coverRemote(r, m, dt), b = remoteStreet(r, m); return a && b ? { ...a, ...b } : a || b; }, coverRoll: remoteRoll, farmPose: (r, m) => living?.farm?.pose(r, m), gymPose: (r, m) => living?.workout.remote(r, m) || trips?.kayak.remote(r, m), gymDone: r => living?.workout.after(r), gymGone: r => { living?.workout.gone(r); trips?.kayak.gone(r); },
	getLocal: () => { const p = player, c = p?.car, rk = !c && p && living?.inRoom(); const q = c ? c.pos : game.inside ? game.inside.back : game.seat?.on && game.seat.r.air ? new V3(game.seat.r.x, CURB, game.seat.r.z) : p?.pos; return p ? { p: [q.x, q.y, q.z], yaw: p.yaw, k: p.k, run: p.run, aim: Math.max(p.aim, p.raise || 0), ground: p.onGround && !p.climb, weapon: living?.workout.on || street.on ? 'fist' : weapon().type, weaponBase: living?.workout.on || street.on ? 'fist' : weapon().base, pitch: p.camPitch, dead: p.dead, health: S.health, x: { rm: rk ? [rk[0], ...rk.slice(1).map(v => Math.round(v * 100) / 100)] : undefined, ry: rk && !game.inside ? Math.round((p.yaw - living.doors.cur.F.a) * 100) / 100 : undefined, av: S.armor > 0 ? S.vest : 0, bd: S.avatar ?? 0, lk: fitting?.net(), as: astra?.net(), iv: [Math.round(purse.own()), Math.round(S.vest ? S.armor : 0), S.vest ? AR.VESTS[S.vest].max : 0, game.wanted | 0], pn: p.punch > .05 ? r1(p.punch) : undefined, rl: p.reload > 0 ? 1 : undefined, fl: p.fall > 0 ? r1(p.fall) : undefined, ...netplay.stateExtra(), ...modes.stateExtra(), ...stickup.net(), ...cover.net(), ...street.net(), ...sneak.net(), ps: ctl.pushNet(), tr: tow.net(), ge: gestures.net(), fm: living?.farm?.net(), gy: living?.workout.net(), ky: trips?.kayak.net(), rd: pool.state(), sp: guard.on && !p.dead ? 1 : undefined, sw: p.swim && !p.dead ? 1 : undefined, dv: dive.on && !p.dead ? Math.round(dive.tilt * 50) / 50 || .01 : undefined, cr: airState(), ch: craft?.eject.open ? 1 : undefined }, car: c ? { ctl: ctl.net(c), lamp: c.lightsOut ? 0 : c.lamp, pedal: c.V.light && c.throttle > 0, type: c.type, color: S.carMods?.[c.ownIdx]?.color || c.color, tu: c.ownIdx != null ? CL.pack(S.carMods?.[c.ownIdx]) : undefined, a: c.a, vf: c.vf, steer: c.steerA, siren: c.siren, wh: c.wh, q: netPose(c) } : null } : { p: [0, 0, 0] }; },
	onHit: (dmg, from, inCar, fromId, push, boom) => {
		if (player.dead || game.inside || guard.on) return;
		if (push) { // run over by another player's car; the driver may not have seen us get into a car or hide yet
			if (veh() || game.ride || game.hiding) return;
			game.pvp = { id: fromId, name: from, t: game.time };
			player.vel.set(clamp(push[0] * .6, -25, 25), 3, clamp(push[1] * .6, -25, 25)); player.onGround = false; { const d = new V3(push[0], 0, push[1]); MO.bodyHit(player, null, d, Math.min(14, d.length())); knockPlayer(2.4); } sfxThud(.8);
			bloodPuff(player.pos.clone().add(new V3(0, 1, 0)), 6); hurtPlayer(dmg);
			return;
		}
		if (pool.cab && !pool.open) return; // the bodywork takes it, and the driver's game counts that
		game.pvp = { id: fromId, name: from, t: game.time };
		if (inCar && player.car && !player.car.V.light) { const c = player.car; c.health = Math.max(0, c.health - dmg * .9 * (c.V.armorK || 1) * (boom && c.V.boom || 1)); }
		else if (game.ride) hurtPlayer(dmg); else { game.netHit = true; try { hurtPlayer(dmg, true, online.remotes().find(r => r.id === fromId)?.pos, boom); } finally { game.netHit = false; } bloodPuff(player.pos.clone().add(new V3(0, 1.3, 0)), 4); }
	},
	onChat: chatLine,
	onDM: (from, text, fromId) => { chatLine(`✉️ ${from}: ${text}`); fire_('dm', from, text, fromId); },
	onPay: (amt, from, fromId, memo) => { if (!amt) return; S.cash += amt; save(); chatLine(`💸 ${from}님이 ${fmt(amt)}을 보냈습니다${memo ? ' · ' + memo : ''}`); toast(`💸 ${from}님에게서 ${fmt(amt)} 입금`); sfxTone(1320, .12, 'sine', .08); fire_('pay', amt, from, fromId, memo); },
	onWorld: m => shared.receive(m), onRank: (u, m) => rank.onRank(u, m), onPlayerKill: (loot, from) => { rank.add('pvp'); if (loot) { S.cash += loot; toast(`💰 ${from}님에게서 ${fmt(loot)}을 빼앗았습니다`); sfxTone(1320, .12, 'sine', .08); } save(); },
	onStatus: () => { shared?.onStatus(online.status); showTimeRows(); updateOnlineUI(); fire_('status', online.status); },
	isAdmin: () => !!S.admin,
	isTop: () => superDev(), onBlocked: () => { plainAgain(); drawBlocked(); }, onCrowd: () => { drawServers(); pals?.look(); }, onMail: (u, m) => pals?.receive(u, m), muted: u => pals?.muted(u), version: GAME_VERSION.split(' ')[0],
	onNetError: text => { chatLine('🌐 네트워크 오류 · ' + text); toast('⚠️ 네트워크 오류'); },
	showName: r => { const t = trips?.crew.chase.tag(r), s = t || modes.tag(r) || netplay.tagStyle(r); names.show(r.id, { text: s.text, color: s.color, x: r.pos.x, y: r.pos.y + r.tagY, z: r.pos.z, range: t?.range || (r.air ? 600 : 260) }); },
	onEvent: m => airEvent(m) || bosing?.note(m) || pool.onEvent(m) || bombs.onEvent(m) || dev.onEvent(m) || devCar.onEvent(m) || astra.onEvent(m) || trips?.cannon.onEvent(m) || crewJob.onEvent(m) || trips?.crew.onEvent(m) || living?.farm?.onEvent(m) || netplay.onEvent(m) || modes.onEvent(m), onGame: (g, m) => g === 'boss' ? trips?.boss.onNet(m) : modes.onGame(g, m),
	shotFx: (a, b, base, d) => { if (d > 220) return; tracer(a, b); muzzleFlash(a, b.clone().sub(a).normalize()); sfxShot(base === 'fist' || base === 'melee' ? 'pistol' : base, clamp(1 - d / 150, .08, .8), base === 'fist' || base === 'melee' ? 'pistol' : base, false, a); },
});
function airEvent(m) {
	if (m.t === 'msl' || m.t === 'flare') { craft?.remoteEvent(m); return true; }
	if (m.t === 'sonic') { const q = Array.isArray(m.p) ? m.p.map(Number) : [], d = q.length === 3 ? camera.position.distanceTo(new V3(...q)) : 1e9; if (d < 900) sfxBoom(clamp(1 - d / 900, .1, .7)); return true; }
	if (m.t !== 'boom') return false;
	const q = Array.isArray(m.p) ? m.p.map(Number) : []; if (q.length === 3 && q.every(Number.isFinite)) { const p = new V3(...q); if (p.distanceTo(camera.position) < 900) blastFx(p, clamp(+m.r || 10, 4, 45)); }
	return true;
}
var gestures = createGestures({ // making it rain, the finger and the rest
	S, $, game, scene, MO, save, toast, fmt, isMobile, player: () => player, ai: () => ai, keymap, pressed, mouse, groundY, level: y => { SE.level.y = y; }, raySolids, phonePage, phoneBtn, closePhone, touch: () => isTouch, touched: () => updateTouchUI(),
	snap: () => { camState.snap = true; }, peace: () => !!schools?.peace(), online: () => online, clap: () => sfxNoise(.12, 'bandpass', 1500, 1.2, .05), noise: sfxNoise, roar: (v, l) => snd.roar?.(v, l), camera, npcs, placeNPC, low: p => !!SE.roofed(p.x, p.y + 1, p.z), foot: () => veh() ? veh().pos : player.pos,
	free: () => !player.dead && !player.car && !game.ride && !game.drone && !game.fight && !game.fishing && !game.farming && !game.hiding && !theft.busy && !game.seat && !pool.cab && !player.swim && !(player.fall > 0) && !player.climb && !astra.active() && !craft?.eject.on && !boarding.busy && !uiOpen && !stickup.busy,
});
// threats, hostages, giving oneself up
var cover = createCover({
	S, game, $, camera, cars, npcs, pressed, mouse, keys, player: () => player, weapon: () => weapon(), melee: isMelee, touch: () => isTouch, ray: raySolids, online: () => !!window.eungaeOnline?.on, suit: () => astra.active(),
	stand: () => { sneak.low = false; }, crouching: () => sneak.low, toast, tone: sfxTone, noise: sfxNoise, thud: sfxThud, spark, dust, vibrate: ms => { if (isTouch) navigator.vibrate?.(ms); if (gamepad.on) gamepad.rumble(.25, .15, ms * 4); }, vig: v => { if (grade) grade.uniforms.vig.value = .32 + v * .55; },
	free: () => !player.dead && !player.car && !(player.fall > 0) && !player.haul && !player.climb && !game.ride && !game.drone && !game.fight && !game.fishing && !game.farming && !game.hiding && !game.seat && !game.fair && !pool.cab && !astra.active() && !craft?.eject.on && !boarding.busy && !boarding.walking && !stickup.on && !sneak.busy && !player.yield && !theft.busy && !living?.workout.on && !dive.on && !ghost() && !trains?.on && !modes.live,
});
var street = createStreet({ // leaning, sitting, over the bonnet, tired and drunk
	S, game, cars, player: () => player, pressed, mouse, sneak: () => sneak, cover: () => cover, ray: raySolids, floorY: (x, z, y) => floorY(x, z, y), room: () => !!game.inside || !!living?.inRoom(), toast, noise: sfxNoise, thud: sfxThud, vibrate: ms => { if (isTouch) navigator.vibrate?.(ms); if (gamepad.on) gamepad.rumble(.25, .15, ms * 4); },
	free: () => !player.dead && !player.car && !(player.fall > 0) && !player.haul && !player.climb && !game.ride && !game.drone && !game.fight && !game.fishing && !game.farming && !game.hiding && !game.seat && !game.fair && !game.fading && !pool.cab && !astra.active() && !craft?.eject.on && !boarding.busy && !boarding.walking && !stickup.on && !sneak.busy && !player.yield && !theft.busy && !living?.workout.on && !dive.on && !ghost() && !trains?.on && !modes.live && !cover.rolling && !ctl.shove && !trips?.kayak.on,
	show: p => { p.model.userData.head.visible = S.view !== 'first'; AS.wantAvatarIdx(p.model, S.avatar ?? 0); AR.showVest(p.model, S.armor > 0 ? S.vest : 0); p.model.visible = true; },
	trip: () => { if (player.swim || guard.on || isGod()) return; MO.bodyHit(player, null, new V3(player.vel.x, 0, player.vel.z), 4); knockPlayer(1.8); sfxThud(.5); }, honk: k => { if (!snd.horn(.7, k.pos)) sfxTone(330, .25, 'square', .04); },
});
var stickup = createStickup({
	S, game, npcs, cars, keys, pressed, mouse, touchState, camera, guns: MD.WEAPONS, inHand: i => arms.inHand(i), player: () => player, ai: () => ai, weapon: () => weapon(), selectWeapon, npcGun, crime, seen: () => eyes.sighted(), SEEN, toast, tone: sfxTone,
	snap: () => { camState.snap = true; }, peace: noFight, attack: () => guard.drop(), noise: (p, r) => scare(p, r, 'crash'),
	free: () => !player.dead && !player.car && !game.ride && !game.drone && !game.fight && !game.fishing && !game.farming && !game.hiding && !game.seat && !game.inside && !game.fair && !game.fading && !pool.cab && !player.swim && !player.haul && !player.climb && !astra.active() && !craft?.eject.on && !boarding.busy && !uiOpen && !modes.live && !tut.on && !trains?.on && !trips?.boss.on,
	no: () => game.story ? '스토리 미션 중에는 항복할 수 없어요' : trips?.hot ? '함께 하는 작업 중에는 항복할 수 없어요' : '',
	book: (fine, done) => bookIn(fine, done),
	newHuman: seed => { const n = new Human({ ...NPC_LOOKS(), ...sex(seed % 2 > 0) }, 0, 0); n.avSeed = seed; n.model.scale.setScalar(ST.sizeOf(seed)); LOD.lazyModel(n.model); return n; },
	wear: (n, seed, d) => { AS.wantAvatar(n.model, d < avDist(), seed, null); humanLod(n.model, d); }, undress: n => { AS.wantAvatar(n.model, false); n.model.removeFromParent(); },
});
// where the police let him go again: the nearest station of Seoul, or null if there is none in reach
function policeStation() {
	const p = player.pos, inS = SE.inSeoul(p.x, p.z); let best = null, bd = 6000;
	for (const q of places.all()) { if (q.zone || !/경찰서|파출소|지구대/.test(q.label) || SE.inSeoul(q.x, q.z) !== inS) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
	const h = world.pois.home; return best || (inS || Math.hypot(h.x - p.x, h.z - p.z) > 6000 ? null : { x: h.x, z: h.z, home: true }); // the old town has none: let go at one's own door
}
// led away: a dark screen, then in front of the station with the fine paid and the stars gone
function bookIn(fine, done) {
	const at = policeStation(), fee = Math.min(Math.max(0, S.cash), fine); game.fading = true;
	$('fadeTitle').textContent = '체포'; $('fadeSub').textContent = `${at?.label ? at.label + '에서 ' : '경찰 '}조사를 받고 풀려납니다${fee ? ` · 벌금 -${fmt(fee)}` : ''}`; $('fade').classList.add('on');
	setTimeout(async () => {
		try {
			S.cash -= fee; if (game.heist) endHeist(false, '의뢰 실패 · 경찰에 항복했습니다', true); living?.vault.lose(); living?.robbery.lose(); callOff(); game.bust = 0;
			for (const c of [...cars]) if (c.police && c !== player.car) c.remove(); for (const n of [...npcs]) if (n.cop && !n.cop.ems && !n.cop.guard) ai.squad.recycle(n);
			if (at) {
				if (SE.inSeoul(at.x, at.z)) { if (seoul) await Promise.race([seoul.ready(at.x, at.z, 200), new Promise(r => setTimeout(r, 8000))]).catch(() => { }); const f = footNear(at.x, at.z); player.pos.copy(f); }
				else { player.pos.set(at.x, groundY(at.x, at.z + 1.5), at.z + 1.5); player.collide(); }
			}
			player.vel.set(0, 0, 0); if (online.on) guard.give(); save();
		} catch (e) { console.error('bookIn', e); }
		done(); camState.snap = true; $('fade').classList.remove('on'); game.fading = false; toast('풀려났어요 · 수배가 모두 풀렸어요');
	}, 2400);
}

var talk = createTalk({ // greeting people, picking a quarrel, calming them down
	S, game, player: () => player, ai: () => ai, pressed, first: () => S.view === 'first', armed: () => !['fist', 'melee'].includes(weapon().base) && !weapon().season && !weapon().cash, aiming: () => player.aim > .3, rOff: () => !['fist', 'melee'].includes(weapon().base) || !!gestures.open,
	can: () => !player.dead && !player.car && !game.ride && !game.drone && !game.fight && !game.fishing && !game.farming && !game.hiding && !game.seat && !game.fair && !game.inside && !pool.cab && !player.swim && !player.climb && !astra?.active() && !craft?.eject.on && !boarding.busy && !modes.live && !trips?.boss.on && !stickup.busy && !theft.busy && !game.fading,
	peace: noFight, show: (k, q) => names.show(k, q), hurt: (d, from) => hurtPlayer(d, false, from), thud: sfxThud, swing: () => snd.swing(false), rain: () => weather.kind.rain || 0, snow: () => !!weather.kind.snow, hour: () => S.clock / 60 % 24, known: () => game.wanted > 0 && !game.masked, male: n => sexOfPerson(n) === 'm',
});
// windows, turn signals, the ignition, pushing a car by hand
var deck = createDeck({ $, pressed, car: () => { const c = player?.car; return c && ctl.plain(c) && !c.taxi && !player.dead ? c : null; }, pad: () => !!mouse.pad, hide: () => !!uiOpen || photo.active || !game.started, tone: sfxTone });
var ctl = createCarCtl({
	deck, S, game, $, keys, pressed, touchState, cars, toast, player: () => player, remotes: () => online.on ? online.remotes() : [], night: () => night.value, isTouch: () => isTouch, small: isMobile, glowTex: smokeTex,
	tone: sfxTone, noise: (v, type, f, q, dur) => sfxNoise(v, type, f, q, dur), start: c => snd.crank?.(c), smoke, sink: c => SW.offshore(c.pos.x, c.pos.z, c.pos.y) >= 0, floor: (X, Z, y) => seaFloor(X, Z, y), power: () => (1 + skill('strength') * .3) * body.power(), skillUp, snap: () => { camState.snap = true; },
	show: () => { AS.wantAvatarIdx(player.model, S.avatar ?? 0); player.model.userData.head.visible = true; player.model.visible = true; },
	busy: on => player.dead || player.fall > 0 || !!player.car || !!game.ride || !!game.drone || !!game.fight || !!game.inside || !!game.seat || !!game.hiding || !!uiOpen || !!pool.cab || astra.active() || boarding.walking || boarding.busy || !on && (mouse.right || sneak.low || cover.on || !!player.haul || !!player.climb || game.legHurtT > 0 || !!trips?.boss.on || !!trains?.on || theft.busy),
});
// what a driver can set in a car besides driving it: wipers, cruise control and the rest, and the lamps in the speedometer
var feat = createCarFeat({
	S, game, deck, ctl, pressed, keys, cars, toast, save, player: () => player, isTouch: () => isTouch, night: () => night.value, weather: () => weather.kind, lights: headlights, tone: sfxTone, noise: (v, type, f, q, dur) => sfxNoise(v, type, f, q, dur), fuel: c => carFuel(c) / tankSize(c), V3, smoke,
	radio: radioNext, station: () => snd.station(), press: k => pressed.add(k), escape: () => onEscape(), admin: () => S.admin && $('admBtn').click(), weapons: () => arms.list().length, sky: skyCar, scare: p => scare(p, 15, 'horn'), ghosts: () => flow?.ghosts() || [], buses: () => buses?.cars() || [], remotes: () => online.on ? online.remotes() : [],
});
// the boat trailer
var tow = createTow({
	S, scene, camera, cars, game, world, pressed, toast, save, level: SE.level, player: () => player, craft: () => craft, remotes: () => online.on ? online.remotes() : [], night: () => night.value, beat: () => game.time * 1.45 % 1 < .52, ghost: () => ghost(),
	metal: (v, p) => { const d = camera.position.distanceTo(p); if (d < 60) sfxMetal(v * (1 - d / 60)); }, noise: sfxNoise, splash: (x, z, k) => waterFx.splash(x, z, k), shake: v => { camState.shake = Math.max(camState.shake || 0, v); }, key: k => isTouch ? '하차 버튼으로' : `${keymap.name(k, 'car')}로`,
	page: (t, n) => phonePage(t, n), btn: phoneBtn, close: () => closePhone(), goTo: (x, z) => { setWaypoint(null); setWaypoint(x, z); }, boatPrice: CRAFT.speedboat.price, street: (x, z) => { const n = nearestNode(x, z), q = n && nodeXZ(...n); return q ? { x: q.x, z: q.y } : null; },
	spot: () => { const [x, z, a] = valetSpot({ V: { W: 2.3, L: 7.4 } }), c = player.car; return c ? [c.pos.x - Math.sin(c.a) * (c.V.L / 2 + 6), c.pos.z - Math.cos(c.a) * (c.V.L / 2 + 6), c.a] : [x, z, a]; },
});
// crouching, a quiet arm round the neck, whistling, tying hands
var sneak = createSneak({
	wall: () => cover.canCover, rolls: () => mouse.right && cover.canRoll,
	S, game, npcs, keys, pressed, mouse, get touch() { return () => isTouch; }, player: () => player, ai: () => ai, armed: () => !isMelee(weapon()) && !weapon().season && !weapon().cash, busy: () => stickup.busy, peace: noFight, toast, tone: sfxTone, whistle: sfxWhistle, snap: () => { camState.snap = true; }, attack: () => guard.drop(), bombs: () => bombs.armed, keyName: k => keymap.name(k, 'foot'), say: (k, q) => names.show(k, q), talking: n => talk.on?.n === n,
	body: () => !player.dead && !player.car && !game.ride && !game.drone && !game.fight && !game.fishing && !game.farming && !game.hiding && !game.seat && !game.fair && !game.inside && !game.fading && !pool.cab && !player.swim && !player.haul && !player.climb && !(player.fall > 0) && !astra.active() && !craft?.eject.on && !boarding.busy && !boarding.walking && !trains?.on && !trips?.boss.on && !dive.on && !theft.busy,
	free: () => !uiOpen && !arms.open && !gestures.open && !talk.on, deed: hush,
});
// two notes through the teeth: a slide up, then one up and down again
function sfxWhistle() {
	const x = audio.ctx; if (!x) return; const t = x.currentTime, o = x.createOscillator(), g = x.createGain(), v = x.createOscillator(), w = x.createGain(); o.type = 'sine'; v.frequency.value = 6.5; w.gain.value = 14; v.connect(w); w.connect(o.frequency);
	const F = o.frequency, G = g.gain; F.setValueAtTime(1180, t); F.exponentialRampToValueAtTime(2050, t + .2); F.setValueAtTime(1350, t + .3); F.exponentialRampToValueAtTime(2250, t + .46); F.exponentialRampToValueAtTime(1250, t + .74);
	G.setValueAtTime(.0001, t); G.exponentialRampToValueAtTime(.13, t + .04); G.setValueAtTime(.13, t + .18); G.exponentialRampToValueAtTime(.0001, t + .25); G.setValueAtTime(.0001, t + .29); G.exponentialRampToValueAtTime(.14, t + .34); G.setValueAtTime(.14, t + .6); G.exponentialRampToValueAtTime(.0001, t + .76);
	o.connect(g); g.connect(audio.master); o.start(t); v.start(t); o.stop(t + .8); v.stop(t + .8); sfxNoise(.02, 'bandpass', 2100, 5, .7);
}
// the social network on the phone and what is streamed there (social.js)
var social = createSocial({
	S, game, scene, renderer, camera, npcs, isMobile, player: () => player, ai: () => ai, pressed, groundY, level: y => { SE.level.y = y; }, raySolids, solidsNear, placeNPC, toast, fmt, save, tone: sfxTone, thud: sfxThud, show: (k, q) => names.show(k, q),
	street: n => { if (n.sw?.w) { if (SE.E.walk[n.sw.e] < 1.8 || n.sw.t < 15 || n.sw.t > SE.E.len[n.sw.e] - 15) return null; /* no pavement, or a crossing */ const q = SE.along(n.sw.w, n.sw.t); return [q.dx, q.dz]; } return n.horiz ? [1, 0] : [0, 1]; }, lamps: lampLights, posts: () => world.lamps, night: () => night.value, cars, page: t => phonePage(t), close: () => closePhone(), showing: () => uiOpen === 'phone', goTo: (x, z) => { setWaypoint(null); setWaypoint(x, z); }, hear: hearDaily,
	can: () => !blockedWhy() && !game.inside && !events.cur && !modes.live && !trips?.boss.on && !noFight() && !SP.inSpace(player.pos.x) && !astra?.flying && !player.swim && !schools?.near(player.pos) && !stations?.here() && !(weather.kind.rain > .5) && !weather.st.ev && !stickup.busy,
	facts: () => { const k = weather.kind, h = S.clock / 60 % 24; return { rain: k.rain > 0, snow: !!k.snow, fog: S.weather === 'fog', clear: S.weather === 'clear' && h > 7 && h < 18, night: h >= 23 || h < 4, morning: h >= 5 && h < 9, evening: h >= 17 && h < 20, winter: seasons.id() === 'winter', fest: running()[0]?.f.name }; },
	places: () => places.all(), area: (x, z) => SE.inSeoul(x, z) ? SE.guAt(x, z) : districtName(x, z), event: () => events.cur, wrecks: () => rescue.scenes.filter(s => !s.over).map(s => ({ x: s.x, z: s.z, y: groundY(s.x, s.z) })),
	gesture: id => gestures.start(id), throwing: () => { const q = gestures.net(); return !!q && (q[0] === 0 || q[0] === 20); }, toss: (who, n, level) => gestures.toss(who, n, level), cash: () => gestures.cash, buffer: () => composer.renderTarget2, blocks: () => chunkObjs,
	ride: () => astra?.flying ? 'sky' : player.car && player.car.V.price >= 1e6 && Math.abs(player.car.vf) > 6 ? 'car' : null, view: { first: () => S.view === 'first', third: on => { S.view = on ? 'third' : 'first'; camState.snap = true; } },
});
const airState = () => { const u = game.ride; return u && u.D.kind !== 'boat' ? [u.type, +u.pitch.toFixed(2), +u.roll.toFixed(2), S.craftMods?.[u.type]?.color || '', +(u.thr || 0).toFixed(1), ...craft.state] : undefined; };
const rank = createRank({
	online, S, fmt, worth: worthNow, cash: purse.own,
	open: () => { uiOpen = 'rank'; document.exitPointerLock?.(); keys.clear(); mouse.left = mouse.right = false; unAim(); }, close: () => { if (uiOpen === 'rank') uiOpen = null; lockPointer(); },
});
$('rkX').onclick = () => rank.close();
$('rankBtn').onclick = () => { $('pause').hidden = true; save(); rank.open(); }; // not closePause(): it would lock the mouse again
onlineBus.status.push(s => rank.onStatus(s));
const names = createNames($('names'), canvas, camera, raySolids);
function showSelfName() { // not while aiming: the name would sit next to the crosshair
	if (online.on && S.view === 'third' && !player.dead && !veh() && !game.ride && !game.drone && !game.hiding && player.aim < .3) names.show('me', { text: online.name, color: '#ffe08a', x: player.pos.x, y: player.pos.y + 2, z: player.pos.z, range: 30 });
}
const netplay = createNetPlay({
	score: k => rank.add(k),
	online, S, save, toast, chatLine, fmt, V3, player: () => player, npcs, makeMarker, markers, setWaypoint, RX, RZ, NODES, neighbors, nearestNode, CURB, groundY, npcGun, game,
	sfx: f => sfxTone(f, .1, 'sine', .07), close: () => closeNet(), openMode: id => { openPhone(); phoneApp(id); }, servers: serverList, goServer, pals: () => pals,
	jobs: () => crewJob, jobAnswer: yes => { const el = $('netInvite'), id = el.dataset.job; if (!id) return false; delete el.dataset.job; el.hidden = true; crewJob.answer(id, yes); return true; },
});
var crewJob = createCrewJob({ // jobs and stars shared with the crew
	online, S, game, toast, chat: chatLine, sfx: f => sfxTone(f, .12, 'sine', .08), crew: r => netplay.sameCrew(r), addWanted: n => addWanted(n), goTo: (x, z) => { setWaypoint(null); setWaypoint(x, z); }, render: () => netplay.render(),
	bankOf: t => world.buildings.find(b => b.title === t && vaultOf(b)), titleOf: k => k === 'big' ? '응애 중앙은행 대작전' : CRIMES.find(q => q.id === k)?.title, openVault: b => living.vault.openFor(b), refill: b => living.vault.refill(b),
	begin: (k, bank) => startHeist(k === 'big' ? { ...fun.bigJob(), bank, guest: true } : { ...CRIMES.find(q => q.id === k), bank, guest: true }), finish: () => endHeist(true), fail: t => endHeist(false, t),
	why: () => player.dead ? '지금은 할 수 없어요' : game.story ? '스토리 미션을 먼저 끝내세요' : game.heist || game.job || game.gig || game.race ? '하던 일을 먼저 끝내세요' : modes.live || trips?.busy ? '하던 모드를 먼저 끝내세요' : '',
	again: h => { if (h.id === 'smuggle') { const s = world.pois.crime; h.target = new V3(s.x - 12, 0, s.z - 6); h.goal = '항구 창고에서 밀수품을 실으세요 (차를 타고 가세요)'; return true; } if (h.id === 'carjack') { h.goal = '차를 한 대 훔치세요'; return true; } },
	banner: a => { const el = $('netInvite'); if (netplay.state.invite) return; if (a) { if (el.dataset.job !== a.jid) { el.dataset.job = a.jid; $('netInviteText').textContent = `${a.text} · 같이 할까요? (K)`; el.hidden = false; } } else if (el.dataset.job) { delete el.dataset.job; el.hidden = true; } },
});
onlineBus.status.push(st => { if (st !== 'on') { netplay.onOffline(); crewJob.offline(); pool.drop(); } modes.onStatus(st); });
var pals = createFriends({
	online, page: phonePage, btn: phoneBtn, toast, sfx: f => sfxTone(f, .12, 'sine', .06), goServer: v => { if (goServer(v)) closePhone(); }, goOnline: () => goServer(myServer()), version: GAME_VERSION.split(' ')[0],
	way: r => { const p = player?.car || player, b = !player?.car && game.inside?.back; if (!p || r.inn) return 0; const q = b || p.pos; return Math.hypot(r.pos.x - q.x, r.pos.z - q.z); }, guide: r => { if (!r) return; setWaypoint(r.tgt.x, r.tgt.z); closePhone(); toast(`📍 ${r.name}님이 있는 곳을 지도에 표시했어요`); },
	onPage: () => uiOpen === 'phone' && $('phScreen').classList.contains('phPal') ? $('phScreen') : null, onWait: n => { if (n) unread.req = n; else delete unread.req; showUnread(); },
	chat: {
		got: (u, texts) => { const id = 'f:' + u, n = pals.name(u); for (const t of texts) chatPush(id, n, t); save(); if (!phoneTalk(id)) { unread[id] = (unread[id] || 0) + texts.length; showUnread(); } for (const t of texts.slice(-3)) chatLine(`🤝 ${n}: ${t}`); sfxTone(880, .05, 'sine', .04); if (texts.length > 1) toast(`💬 ${n}님이 남긴 메시지 ${texts.length}개`); },
		sent: u => phoneTalk('f:' + u), gone: u => { delete unread['f:' + u]; showUnread(); }, open: u => phoneChat('f:' + u), unread: u => unread['f:' + u] || 0,
	},
});
onlineBus.status.push(st => pals.onStatus(st));
let wasOn = false;
onlineBus.status.push(st => { if (st === 'on' && !wasOn) guard.joined(); wasOn = st === 'on'; });
const friendly = r => netplay.sameCrew(r) || pool.mate(r) || !!trips?.crew.chase.mate(r); // no friendly fire inside a crew, a car or a game of cops and robbers
// crop of the city map around a point, for the phone; extra(g) can draw on top with g.to(x, z) in pixels and g.k pixels per metre
function drawMapCrop(cv, x, z, radius, extra) {
	const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = Math.min(W, H) / 2 / radius, to = (a, b) => [W / 2 + (a - x) * k, H / 2 + (b - z) * k];
	g.fillStyle = '#1d5466'; g.fillRect(0, 0, W, H);
	g.save(); g.setTransform(k, 0, 0, k, W / 2 - x * k, H / 2 - z * k); maps.sharp(g, x - W / 2 / k, z - H / 2 / k, x + W / 2 / k, z + H / 2 / k); g.restore();
	extra?.({ ctx: g, to, k });
	const p = player.car || player, [px, py] = to(p.pos.x, p.pos.z);
	g.save(); g.translate(px, py); g.rotate(Math.PI - (player.car ? player.car.a : player.yaw)); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3;
	g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
}
function blockedWhy() { // things that would clash with a mode that moves you and empties the streets
	if (!player || player.dead) return '지금은 할 수 없습니다';
	if (tut.on) return '튜토리얼을 먼저 끝내세요';
	if (game.ride || game.drone) return '내린 뒤에 시작하세요';
	if (player.car?.taxi) return '택시에서 내린 뒤 시작하세요';
	if (game.heist || game.job || game.gig || game.race || game.rangeCh || game.seat || trips?.busy) return '하던 일을 먼저 끝내세요';
	if (game.story) return '스토리 미션을 먼저 끝내세요';
	if (netplay.state.coop || netplay.state.race) return '협동 미션이나 레이스를 먼저 끝내세요';
	if (game.hiding || game.wanted) return '수배부터 푸세요';
	return '';
}
shared = createShared({ S, WX, online, isAdmin: () => !!S.admin, at: () => here() });
const seasons = createSeasons({ S, shared });
const seoulNow = createSeoulNow({ now: shared.now });
const weather = createWeather({
	S, scene, camera, toast, snd, boom: v => sfxBoom(v), player: () => player, isMobile, low: isLow, ultra: () => !!ultra?.on, photo, night: () => night.value, alert: sosAlert,
	shared, seoul: seoulNow, calm: () => tut.on, inside: () => !!game.inside || !!halls?.now, away: () => SP.inSpace(camera.position.x),
	spot: k => { const [i, j] = TOWN_NODES[Math.floor(k * TOWN_NODES.length)]; return { x: RX[i], z: RZ[j] }; }, // online disasters start where most people are
});
const TOWN_CORNERS = NODES0.concat(CITYNODES.filter(([i, j]) => !HIGHWAYS.some(([h, line]) => line === (h ? RZ[j] : RX[i]))));
const TOWN_NODES = NODES.filter(([i, j]) => RX[i] < 700 && RZ[j] > 60 && RZ[j] < 1000);
const disasters = createDisasters({
	S, game, scene, camera, W: weather, normals: T.waterNormals(), ultraOn: () => !!ultra?.on, player: () => player, cars, npcs, fxi: () => fxi, snd, thud: sfxThud, smoke, hurt: hurtPlayer, knock: knockPlayer, bodyHit: MO.bodyHit, killNPC, scare,
	waterFx, splash: sfxSplash, toast, inside: () => !!game.inside, away: () => SP.inSpace(camera.position.x), isMobile, night: () => night.value,
});
world.holy = touches;
const schoolCtx = {
	game, npcs, S, scene, player: () => player, toast, tone: sfxTone, addWanted, stretches: SE.stretches, groundY, walkable: (x, z) => { const k = x > 5000 ? -1 : surf(x, z); return k !== SURF.WATER && k !== SURF.PIER && !solidsNear(x, z, .5).some(s => !s.off && x > s.x0 - .4 && x < s.x1 + .4 && z > s.z0 - .4 && z < s.z1 + .4); }, // a school yard is neither street nor pavement
	
	place: () => { if (game.inside && player.pos.x > 5000) { const b = game.inside.back; return b && { x: b.x, z: b.z, up: 0 }; } const o = game.ride || player.car || player, q = o.pos; return SE.inSeoul(q.x, q.z) && !SE.below(q.x, q.z, q.y) ? { x: q.x, z: q.z, up: q.y - SE.terrain(q.x, q.z) } : null; },
	crimeOff: () => modes.noCrime() || !!trips?.boss.on || !!trips?.crew.quiet || S.admin && S.noWanted, quiet: () => bombs.quiet?.(),
	npcGun, pressed, go: (...a) => ai.go(...a), sees: (a, b) => { const o = a.clone().setY(a.y + 1.45), d = b.clone().setY(b.y + 1.2).sub(o), l = d.length(); return raySolids(o, d.normalize(), l) > l - .6; },
	shoot: (n, dmg) => { const p = player, from = n.pos.clone().setY(n.pos.y + 1.4), to = p.pos.clone().add(new V3((rand() - .5) * .5, 1.1 + rand() * .4, (rand() - .5) * .5)), d = to.clone().sub(from).normalize(); n.shot = true; tracer(from, to); muzzleFlash(from.clone().addScaledVector(d, .5), d); sfxShot('pistol', 1, 'pistol', false, from); if (!dmg) return; if (p.car) p.car.health = Math.max(0, p.car.health - 8); hurtPlayer(p.car ? dmg / 2 : dmg, !p.car, n.pos); if (dmg > 30 && !p.car && !game.ride && !p.dead) { MO.bodyHit(p, null, d.clone(), 8); knockPlayer(2.6); } },
	tackle: (n, d) => { sfxThud(.7); MO.bodyHit(player, null, d, 7); knockPlayer(2.2); hurtPlayer(6, false, n.pos); },
	arrest: name => { toast('🚔 경찰에게 붙잡혔습니다'); die('체포', `${name} 무단침입`, true); },
	newHuman: look => { const n = new Human(look, 0, 0); LOD.lazyModel(n.model); return n; },
};
schools = createSchoolRules(schoolCtx);
const fightCtx = { ...schoolCtx, crime: v => crime(v, SEEN), rayHuman: (n, o, d, t) => HB.rayHuman(n.model, n.pos, o, d, t, 1, isTouch ? .05 : .012), revive: n => MO.reset(n), dress: n => { if (realPeople()) AS.wantAvatar(n.model, true, 0, AS.POLICE); }, room: () => game.inside && player.pos.x > 5000 ? living.bldg.room || {} : null, raised: () => player.weapon > 0 && !player.car && !game.ride && Math.max(player.aim, player.raise || 0) > .5 };
raids = createRaids(fightCtx);
concert = createConcert({ // the concert hall in Olympic Park
	scene, renderer, camera, S, game, npcs, snd, pressed, toast, tone: sfxTone, fmt, save, isMobile, low: isLow, halls: () => halls, player: () => player, real: realPeople, lod: humanLod, suns: [sun, hemi], black: () => world.materials.dark || world.materials.metal,
	newHuman: look => { const n = new Human(look, 0, 0); LOD.lazyModel(n.model); return n; }, title: (a, b) => { $('shopTitle').textContent = a; $('shopSub').textContent = b; },
});
bosing = createBosingak({ // the bell pavilion and its New Year
	scene, camera, S, game, world, snd, pressed, toast, fmt, save, isMobile, low: isLow, audio: () => audio, player: () => player, night: () => night.value, real: realPeople, lod: humanLod, halls: () => halls, addToGrid, removeFromGrid,
	taken: (x, z) => solidsNear(x, z, .6).some(q => !q.off && q.h > .4 && x > q.x0 - .4 && x < q.x1 + .4 && z > q.z0 - .4 && z < q.z1 + .4), emit: m => { if (online.on) online.emit(m); }, party: v => { if (yearly) yearly.party = v; }, openFood: () => openShop('hall:food'),
	newHuman: look => { const n = new Human(look, 0, 0); LOD.lazyModel(n.model); return n; },
});
// from the phone to the square in front of the bell, while the festival is on
let onWay = false; async function toBell() {
	const b = bosing.info(); if (!b?.live || onWay) return; closePhone(); if (player.dead || game.ride || game.drone || game.wanted || game.heist || game.story || game.fight || modes.live || trips?.busy || tut.on || SP.inSpace(player.pos.x)) { toast('지금은 갈 수 없어요. 하던 일을 끝내고 다시 눌러 주세요'); return; }
	if (player.car) exitCar(true); onWay = true; toast('🔔 보신각으로 가는 중이에요'); try { await Promise.race([seoul.ready(b.x, b.z, 200), new Promise(r => setTimeout(r, 8000))]); } catch { } onWay = false; if (player.dead || game.ride || player.car || game.wanted) return; devTeleport(b.x + (rand() - .5) * 3, b.z + (rand() - .5) * 3, true); player.yaw = Math.atan2(bosing.hall.x - b.x, bosing.hall.z - b.z);
}
function openCampus() { const b = world.buildings.find(q => q.name === '응애 고등학교'); if (b) { b.school = { k: 3, gym: 0, empty: true }; b.plan = null; campus = createCampus({ ...fightCtx, b }); } }
const ai = createAI({ low: () => cover.hidden,
	get halls() { return halls; }, get stations() { return stations; }, get town() { return town; },
	AS, makeChute, armyForce: () => army ? army.strength(true) : 1, walkable,
	rain: () => weather.kind.rain || 0,
	provoked: (n, l, why) => talk?.provoked(n, l, why), peace: noFight, game, npcs, cars, camera, scene, S, MD, isMobile, player: () => player, captive: (n, dt) => n.captive.move ? n.captive.move(n, dt) : stickup.captive(n, dt), standoff: (...a) => stickup.standoff(...a), threatened: n => { if (!noFight()) crime(.25, n); }, gunOut: () => !['fist', 'melee'].includes(weapon().base) && !weapon().season && !weapon().cash, firstPerson: () => S.view === 'first',
	get rescue() { return rescue; }, ghosts: () => flow?.ghosts() || [], buses: () => { const t = tow.obstacles(); return t.length ? [...buses?.cars() || [], ...t] : buses?.cars() || []; }, nearestNode, neighbors, nodeXZ, signalGreen, spawnTraffic, placeNPC, civFight, addWanted, npcGun, tracer, muzzleFlash, sfxShot, hurtPlayer, groundY, voice: AIVOICE,
	horn: v => { if (snd.horn(v)) return; sfxTone(330, .3, 'square', .05 * v); sfxTone(415, .3, 'square', .045 * v); },
	newHuman: look => { const n = new Human(look, 0, 0); LOD.lazyModel(n.model); return n; },
});
const rescue = createRescue({ disaster: () => weather.st.ev?.k, seoul: seoulNow,
	game, cars, npcs, scene, camera, S, MO, AS, MD, rand, clamp, wrapA, isMobile, Car, player: () => player, ai: () => ai, placeNPC, humanLod, smoke, fireBlob, toast, glow: () => smokeTex,
	newHuman: look => { const n = new Human(look, 0, 0); LOD.lazyModel(n.model); return n; }, inSpace: x => SP.inSpace(x), offshore: (x, z) => SW.offshore(x, z), hospital: () => world.pois.hospital, busy: () => !!(game.heist || game.story || events.cur || tut.on || game.race || trips?.busy),
});
const riders = createRiders({
	cars, npcs, game, S, Car, player: () => player, rand, camera, V3, isMobile, quiet: () => !!game.inside, neighbors, placeNPC, killNPC, crime, solidsNear, groundY, MO, AS, humanLod, avDist,
	poseRider: (k, h, slot) => boarding.ride(k, h, slot), ai: () => ai, bell: ringBell, horn: (v, pos) => { if (!snd.horn(v, pos)) sfxTone(330, .3, 'square', .02); }, toast, fmt, bloodPuff, thud: sfxThud, exitCar, knock: knockPlayer, hurt: hurtPlayer,
	poi: () => [world.pois.home, world.pois.work, world.pois.dealer, world.pois.gunshop, world.pois.realty, world.pois.arcade, world.pois.hospital, ...world.clothesShops, ...world.stores],
});
const wild = createWild({ signal: signalGreen, cars, npcs, S, game, rand, remotes: () => online.on ? online.remotes() : [], horn: () => { if (!snd.horn()) { sfxTone(330, .35, 'square', .12); sfxTone(415, .35, 'square', .1); } scare(player.pos, 15, 'horn'); } });
const modes = createModes({
	online, S, save, toast, chatLine, fmt, V3, MD, AS, player: () => player, npcs, cars, camera, scene, game, pressed, ...TOWN, ROAD, isMobile, lite: isLow,
	groundY, raySolids, nearestNode, neighbors, nodeXZ, districtName, setWaypoint, killNPC, npcGun, humanLod, avDist, tracer, muzzleFlash, sfxShot, sfxThud, hurtPlayer,
	Car, closePhone: () => { if (uiOpen === 'phone') closePhone(); }, page: phonePage, btn: phoneBtn, drawMap: drawMapCrop, nameTag: online.nameTag,
	sameCrew: r => netplay.sameCrew(r),
	sfxDrum: (v, low) => { sfxTone(low ? 70 : 105, .16, 'sine', v); },
	sfx: f => sfxTone(f, .14, 'sine', .08),
	newHuman: look => { const n = new Human(look, 0, 0); LOD.lazyModel(n.model); return n; },
});
function openNet() { uiOpen = 'net'; $('net').hidden = false; document.exitPointerLock?.(); keys.clear(); netplay.render(); }
function closeNet() { $('net').hidden = true; if (uiOpen === 'net') uiOpen = null; lockPointer(); }
$('netX').onclick = () => closeNet();
function updateOnlineUI() {
	const st = online.status, on = online.on;
	const label = { off: '오프라인', connecting: '접속 중…', on: `접속됨 · ${online.server}서버 ${online.players().length + 1}명`, fail: '네트워크 오류 (인터넷 확인 후 다시 시도)', lost: '네트워크 오류 · 다시 접속 중…' }[st] || st;
	if ($('onStatus')) $('onStatus').textContent = label;
	if ($('onList')) $('onList').textContent = on ? '접속자: ' + [online.name + ' (나)', ...online.players()].join(', ') : '';
	const b = $('onBadge'); if (b) { b.hidden = !on; b.textContent = `🌐 ${online.name} · ${online.server}서버 ${online.players().length + 1}명`; }
	drawServers();
}
addEventListener('keydown', e => { if (keymap.is(e, 'enter') && game.started && !uiOpen && !photo.active && online.on && !player.dead && !game.drone && !game.fight && !/INPUT|TEXTAREA|BUTTON|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); quickChat(); } });
// one world for everyone, with three servers to choose from: auto-connect to the chosen one at game start, no room code
const WORLD_ROOM = 'world';
let onlineWant = false, onlineRetry = 0;
const autoName = () => '응애' + String(1000 + Math.floor(rand() * 9000));
// Not approved yet: keep playing offline and ask the owner; the game switches to online when the answer comes.
function goOnline() {
	S.onlineName = (S.onlineName || '').trim().slice(0, 12) || autoName(); save();
	onlineWant = true; $('onName').value = S.onlineName;
	return online.connect(S.onlineName, WORLD_ROOM, myServer());
}
function myServer() { const v = S.onlineServer | 0; return v >= 1 && v <= SERVERS ? v : 1; }
function serverList() { return Array.from({ length: SERVERS }, (_, i) => ({ v: i + 1, n: online.count(i + 1), here: i + 1 === myServer() })); }
function drawServers() { // the lists on the start screen and in the menu; an open list is left alone
	for (const id of ['srvIntro', 'srvSel']) {
		const e = $(id); if (document.activeElement === e && e.options.length) continue;
		const L = serverList().map(q => `${q.v}서버${q.n ? ` · ${q.n}명` : ''}`);
		if (e.options.length !== L.length) e.replaceChildren(...L.map((_, i) => new Option('', i + 1)));
		L.forEach((t, i) => { if (e.options[i].text !== t) e.options[i].text = t; }); e.value = myServer();
	}
}
// true when the player is on that server or on the way there
function goServer(v) {
	const why = modes.live || netplay.state.coop || netplay.state.race ? '협동 미션이나 온라인 게임을 먼저 끝내세요' : ''; v = clamp(v | 0, 1, SERVERS);
	if (game.started && online.on && online.server === v) return true;
	if (why && online.on) { toast(why); drawServers(); return false; }
	S.onlineServer = v; save(); drawServers(); if (!game.started) return true;
	S.onlineMode = $('modeSel').value = 'online'; toast(`🌐 ${v}서버로 들어가는 중…`); goOnline(); return true;
}
// A banned browser gets a full-screen network error instead of the game, offline too. It must not hint at a ban.
let blockedNow = false;
function drawBlocked() {
	const b = online.blocked; if (b === blockedNow) return;
	blockedNow = b; $('netErr').hidden = !b;
	if (b) { save(); keys.clear(); document.exitPointerLock?.(); document.activeElement?.blur?.(); audio.ctx?.suspend(); }
	else { audio.ctx?.resume(); if (onlineWant && !online.on) goOnline(); }
}
async function recheckBan() { if (!online.on && online.status !== 'connecting') await online.recheck(WORLD_ROOM); drawBlocked(); drawServers(); }
$('netErrGo').onclick = async () => {
	const b = $('netErrGo'); b.disabled = true; b.textContent = '연결 중…';
	await Promise.all([recheckBan(), new Promise(r => setTimeout(r, 1500))]);
	b.disabled = false; b.textContent = '다시 시도';
};
// the same answer for a wrong code as for a failed connection, so nothing here tells why the screen is up
$('netErrForm').onsubmit = async e => {
	e.preventDefault(); const i = $('netErrCode'), b = $('netErrSend'), m = $('netErrMsg'); if (b.disabled || !i.value.trim()) return;
	b.disabled = true; m.textContent = '연결 중…';
	const k = await whichCode(i.value).catch(err => console.warn(err));
	if (k === 'link') await online.relink(WORLD_ROOM);
	b.disabled = false; i.value = ''; m.textContent = k === 'link' ? '' : '연결하지 못했어요. 코드를 확인해 주세요.'; drawBlocked();
};
addEventListener('keydown', e => { if (blockedNow) e.stopImmediatePropagation(); }, true);
setInterval(() => { if (blockedNow) recheckBan(); }, 60e3);
setInterval(() => { if (!blockedNow) recheckBan(); }, 5 * 60e3);
door.ready.then(() => { applyOrient(); drawBlocked(); recheckBan(); });
account.ready.then(() => { applyOrient(); const k = door.code || account.code; if (k === 'super') becomeSuper(); else if (k === 'dev') becomeAdmin(); updateAdminBadge(); plainAgain(); drawBlocked(); }); // the code belongs to the save that signing in brought
onlineBus.status.push(st => {
	if (onlineWant && (st === 'lost' || st === 'fail')) { clearTimeout(onlineRetry); onlineRetry = setTimeout(() => { if (onlineWant && !online.on && !online.blocked && online.status !== 'connecting') goOnline(); }, 5000); }
});
for (const id of ['onName', 'introName']) { $(id).addEventListener('keydown', e => e.stopPropagation()); $(id).addEventListener('keyup', e => e.stopPropagation()); }
$('onName').value = $('introName').value = S.onlineName || '';
$('onName').addEventListener('change', () => { const n = $('onName').value.trim().slice(0, 12); if (!n || n === S.onlineName) return; S.onlineName = n; save(); if (online.on) goOnline(); });
$('modeIntro').value = $('modeSel').value = S.onlineMode === 'offline' ? 'offline' : 'online';
$('srvSel').onchange = $('srvIntro').onchange = e => { const v = +e.target.value; e.target.blur(); if (game.started && S.onlineMode === 'offline') { S.onlineServer = v; save(); } else goServer(v); }; // offline it is only the choice for next time
$('modeIntro').onchange = () => { $('srvIntroRow').hidden = $('modeIntro').value === 'offline'; }; $('modeIntro').onchange();
$('modeSel').onchange = () => {
	S.onlineMode = $('modeSel').value; save();
	if (S.onlineMode === 'offline') { onlineWant = false; clearTimeout(onlineRetry); online.leave(); }
	else if (game.started && !online.on) { S.onlineName = $('onName').value; goOnline(); }
};
addEventListener('pagehide', () => { if (game.started && !wiped) save(); if (online.on) online.leave(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.started && !wiped) save(); }); // phones often close a page without another word
account.start({ save: () => { if (game.started && !wiped) save(); }, stop: () => { uiOpen = 'moved'; keys.clear(); onlineWant = false; clearTimeout(onlineRetry); online.leave(); }, toast }); // after the two savers above
updateOnlineUI();
// public hooks for other in-game systems (phone messages / bank): window.eungaeOnline
window.eungaeOnline = {
	get on() { return online.on; }, get name() { return online.name; }, get room() { return online.room; },
	players: () => online.players(),
	chat: t => online.chat(t),
	dm: (to, t) => online.dm(to, t),
	send: (to, amt, memo) => { amt = Math.floor(+amt); if (!(amt > 0) || amt > S.cash || !online.on) return false; if (!online.pay(to, amt, memo)) return false; S.cash -= amt; save(); chatLine(`💸 ${to}님에게 ${fmt(amt)} 송금했습니다`); return true; },
	connect: (name, room) => { if (name) S.onlineName = name; return room ? online.connect(S.onlineName, room) : goOnline(); },
	leave: () => { onlineWant = false; online.leave(); },
	on_: (evt, fn) => { onlineBus[evt]?.push(fn); },
};
window.eungaeOnline.subscribe = window.eungaeOnline.on_;
hookPhoneOnline();

// debug/testing hooks
if (isMobile) RD.setCap(3); // bodies falling at the same time
// feet of someone whose body is on the surface (a developer, here or on another screen) stay up there too; motion.js asks from .3 above
MO.init({ step: (h, x, z, yaw, side, v) => { if (!treads) return; if (h === player?.model) player.hookT = game.time; const y = SW.footY(x, z, h.position.y + .3); if (h.position.y - y < .4) guarded('treads', () => treads.step(x, y, z, yaw, side, v, h.userData)); }, ground: (x, z, y) => { const g = Math.max(SW.footY(x, z, y), y > .5 ? carFloor(x, z, y) : -9); return g < SW.WATER_Y && y > SW.WATER_Y + .25 && SW.offshore(x, z, y) > 0 ? SW.WATER_Y : g; }, rest: SW.restY, wet: SW.inWater, solids: (x, z, r) => solidsNear(x, z, r + 1).flatMap(s => HS.partsOf(s) || s), cars: (x, z) => { const l = []; for (const c of cars) if (!c.V.bike && Math.abs(c.pos.x - x) < 5 && Math.abs(c.pos.z - z) < 5) l.push({ x: c.pos.x, y: c.pos.y, z: c.pos.z, c: Math.cos(c.a), s: Math.sin(c.a), w: c.V.W / 2, l: c.V.L / 2, h: c.V.H * .62 }); return l; } });
window.__game = { street, get dive() { return dive; }, SW, gestures, eyes, talk, social, sneak, theft, stickup, crime, addWanted, DOORS, seatsOf, get concert() { return concert; }, get bosing() { return bosing; }, get yearly() { return yearly; }, createConcert, get campus() { return campus; }, get buses() { return buses; }, get flow() { return flow; }, get raids() { return raids; }, get schools() { return schools; }, get earn() { return earn; }, get town() { return town; }, MN, seoulNow, solidsNear, get sky() { return [sky, stars]; }, puffs, seasons, get yearly() { return yearly; }, get army() { return army; }, get astra() { return astra; }, get shared() { return shared; }, headlights, headL, rescue, get gfx() { return gfx; }, get bullets() { return bullets; }, GP, weather, disasters, pool, DV, carSurface, setWeather, get biz() { return biz; }, HS, HB, occlusion, riders, boarding, bombs, dev, devCar, selectWeapon, whichCode, MO, snd, ai, AIVOICE, get living() { return living; }, craft: () => craft, touchState, get fxi() { return fxi; }, blast, explodeCar, fire, melee, spawnTraffic, modes, die, guard, hurtPlayer, phoneApp, openPhone, impact, AS, LOD, DR, warmShaders, shootRay, aimRay, S, game, startAutopilot, setWaypoint, Car, player: () => player, cars, npcs, camera, scene, renderer, world, enterPhoto, exitPhoto, photo, step, render: () => render(0), online, netplay, setupPost, startTutorial, tut, steps, keys, pressed, mouse, openShop, spawnOwned, enterCar, exitCar, rank, gangAreas: () => gangAreas, gangKill, placeNPC, RXZ: [RX, RZ] };
Object.defineProperty(window.__game, 'carShop', { get: () => carShop }); Object.defineProperty(window.__game, 'cullChunks', { get: () => cullChunks });
window.__game.ultra = () => ultra;
Object.defineProperty(window.__game, 'halls', { get: () => halls }); Object.defineProperty(window.__game, 'stations', { get: () => stations }); Object.defineProperty(window.__game, 'continent', { get: () => continent }); Object.defineProperty(window.__game, 'seoul', { get: () => seoul }); window.__game.SE = SE; Object.defineProperty(window.__game, 'trains', { get: () => trains }); window.__game.layStation = layStation; window.__game.lines = linesAt; window.__craftSpots = craftSpots; window.__life = () => life; window.__living = () => living; window.__fun = () => fun; window.__trips = () => trips;
