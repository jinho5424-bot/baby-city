// Off-duty life: home interiors, fight club, fishing and the farm. This file finds their places in town, opens and closes
// the indoor rooms, and routes prompts, shops and phone pages; each feature lives in its own module.
import * as THREE from 'three';
import * as T from './tex.js';
import { world, groundY, buildGrid, solidsNear } from './world.js';
import { createHome, kit } from './home.js';
import { createFight } from './fight.js';
import { createFishing } from './fishing.js';
import { createFarm } from './farm.js';
import { createBuildings } from './buildings.js';
import { createMetro } from './metro.js';
import { createDoors } from './doors.js';
import { createVault } from './vault.js';
import { createRobbery } from './robbery.js';
import { createWorkout } from './workout.js';
import { reflections, setSmall } from './roomkit.js';
import { setSmall as setSmallGoods } from './goods.js';

const V3 = THREE.Vector3;

export function createLiving(base) {
	const { scene, camera, S, $, game, toast, fmt, save, pressed } = base;
	const ctx = Object.create(base, Object.getOwnPropertyDescriptors({
		title(t, s) { $('shopTitle').textContent = t; $('shopSub').textContent = s; },
		head(list, t) { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = t; list.append(h); },
		// price null = no price shown; the price is paid here before fn runs
		item(list, sw, title, small, price, ok, fn, label) {
			const b = document.createElement('button'); b.className = 'item';
			b.innerHTML = `<span class="sw" style="background:${sw}"></span><span class="d"><strong>${title}</strong><small>${small || ''}</small></span><em>${label ?? (price == null ? '' : price ? fmt(price) : '무료')}</em>`;
			b.disabled = !ok || (price || 0) > S.cash;
			b.onclick = () => { if ((price || 0) > S.cash) return; S.cash -= price || 0; fn(); save(); }; list.append(b); return b;
		},
		bar, openZone, leave, goTo(k) { const s = spots[k]; base.setWaypoint(null); base.setWaypoint(s.x, s.z); base.closePhone(); toast(`🧭 ${s.name}까지 길을 표시했어요`); },
	}));
	const spots = {}; setSmall(base.isMobile); setSmallGoods(base.isMobile);
	const fishing = createFishing(ctx); ctx.pier = fishing.pier; const vault = ctx.vault = createVault(ctx), robbery = ctx.robbery = createRobbery(ctx), workout = ctx.workout = createWorkout(ctx); ctx.floor = () => bldg.room;
	const home = createHome(ctx), fight = createFight(ctx), bldg = createBuildings(ctx, home), metro = createMetro(ctx);
	const doors = ctx.doors = createDoors(ctx, bldg, { home: home.street, openZone, letGo, mirror: K => reflections(base.renderer, K) });
	let farm = null; // made with the other places in town
	const rooms = { home, fight, bldg, metro }, room = () => rooms[game.inside.kind];

	// ------------------------------------------------ places in town
	function placeSpots(taken) {
		const start = { x: 38, z: 65 };
		const pick = kinds => { // nearest free stretch of pavement in front of a fitting lot
			const c = [];
			for (const L of world.lots) if (kinds.includes(L.special)) for (let x = L.x0 + 4; x <= L.x1 - 4; x += 4) {
				const z = L.z1 + 1.5; if (taken.some(q => Math.hypot(q.x - x, q.z - z) < 9)) continue;
				if (solidsNear(x, z, 3).some(s => x > s.x0 - 1.1 && x < s.x1 + 1.1 && z > s.z0 - .9 && z < s.z1 + .9)) continue;
				c.push([Math.hypot(x - start.x, z - start.z), x, z]);
			}
			c.sort((a, b) => a[0] - b[0]); const q = c[0] || [0, start.x, start.z]; const s = { x: q[1], z: q[2] }; taken.push(s); return s;
		};
		spots.fight = { ...pick(['harbor', 'industrial', 'port', 'commercial']), name: '지하 격투장', col: '#ff5a5a', hex: 0xff3a3a, bg: '#1a0a0a', fg: '#ff5040' };
		const [px, pz] = fishing.pier(); spots.fish = { x: px - 3.2, z: pz - 2, name: '부두 낚시점', col: '#5ad0ff', hex: 0x5ad0ff, bg: '#123a4c', fg: '#e8f8ff' };
		for (const k in spots) {
			const s = spots[k], y = groundY(s.x, s.z), g = new THREE.Group(), q = kit();
			if (k === 'fish') { // a small wooden hut
				q.add('wood', new THREE.BoxGeometry(3, 2.3, .08), 0, 1.15, -2.6).add('wood', new THREE.BoxGeometry(.08, 2.3, 1.6), -1.46, 1.15, -1.8).add('wood', new THREE.BoxGeometry(.08, 2.3, 1.6), 1.46, 1.15, -1.8).add('dark', new THREE.BoxGeometry(3, .95, .3), 0, .48, -1.1).add('blue', new THREE.BoxGeometry(3.5, .08, 2.4), 0, 2.42, -1.75, .1).add('white', new THREE.BoxGeometry(.7, .28, .4), -.8, 1.1, -1.1).add('red', new THREE.BoxGeometry(.72, .06, .42), -.8, 1.26, -1.1);
				for (let i = 0; i < 4; i++) q.add('dark', new THREE.CylinderGeometry(.008, .016, 2.1, 5), .5 + i * .22, 1.1, -2.45, .1);
				world.solids.push({ x0: s.x - 1.5, x1: s.x + 1.5, z0: s.z - 2.65, z1: s.z - .95, h: 2.4, kind: 'prop' });
			} else q.add('black', new THREE.BoxGeometry(.07, 2.5, .07), -1.5, 1.25, -.75).add('black', new THREE.BoxGeometry(.07, 2.5, .07), .1, 1.25, -.75);
			const fx = q.build(); g.add(fx);
			const tx = T.signTexture(s.name, s.bg, s.fg), sm = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .45, roughness: .5 }), sg = new THREE.Mesh(new THREE.BoxGeometry(k === 'fish' ? 2.8 : 1.8, k === 'fish' ? .6 : .45, .08), sm);
			sg.position.set(k === 'fish' ? 0 : -.7, k === 'fish' ? 2.75 : 2.35, k === 'fish' ? -.75 : -.75); g.add(sg);
			g.position.set(s.x, y, s.z); g.updateMatrixWorld(true); scene.add(g); s.group = g; base.addMarker(new V3(s.x, y, s.z), s.hex, k);
		}
		buildGrid(); try { farm = createFarm(ctx); } catch (e) { console.error('farm', e); }
	}

	// ------------------------------------------------ indoor rooms
	// walked: the player came in on foot through the open door and stands where he stands (doors.js)
	function openZone(z, walked = false) {
		if (!walked) { if (z.kind === 'bldg') doors.forget(); else doors.drop(); }
		const p = base.player(); z.back = Object.assign(z.back.clone(), { exit: z.back.exit }); game.inside = z; world.zone = { solids: z.solids, h: z.h, group: z.group }; scene.add(z.group); z.mix = walked ? 0 : 1; mirror = z.mirror || null;
		base.hideCity(); base.setFar(70);
		if (!walked) { p.pos.copy(z.spawn); p.vel.set(0, 0, 0); p.onGround = true; p.yaw = p.camYaw = z.yaw; p.camPitch = -.08; base.snap(); base.mouse.right = false; }
		toast(z.name);
	}
	// the player is about to walk out through the open door: the room stays, back in its building
	function letGo() { const z = game.inside; if (mirror) z.mirror = mirror; outdoors(); scene.remove(z.group); game.inside = null; world.zone = null; base.setFar(4000); return z; }
	// the same for everybody who stands in this room, so that they see each other (online.js). The ring is each player's own fight
	const keyOf = (kind, at, n) => `${kind}${Math.round(at.x)},${Math.round(at.z)}:${n}`;
	function roomKey() { const z = game.inside; return z && z.kind !== 'fight' ? keyOf(z.kind, z.back, z.kind === 'bldg' ? bldg.room?.n || 1 : 0) : ''; }
	// where the player is in a room: [key, x, y, z] as in the room's own place, also while it stands open to the street (doors.js)
	function inRoom() { const p = base.player().pos, k = roomKey(), q = k ? p : doors.inner(p); return q && [k || openKey(), q.x, q.y, q.z]; }
	const openKey = () => { const b = doors.cur.b, q = b.door; return b.type === 'myhome' ? keyOf('home', { x: q.x, z: q.z + .6 }, 0) : keyOf('bldg', q, 1); }; // the same for the room whose door is open
	// where to draw somebody who is at v in that room: [place, how far to turn him, which way it is worked out]; null when one cannot look in
	function seen(key, v) { if (key === roomKey()) return [v, 0, 1]; const c = !game.inside && doors.cur; return c && c.open > 0 && key === openKey() ? [doors.outer(v), c.F.a, 2] : null; }
	function leave(roof = null) { // back to the street, or up to a roof exit { x, y, z, yaw }
		workout.end(); const z = game.inside; if (!z) return; const p = base.player(), out = !roof && z.back.exit;
		doors.forget(); room().dispose(); outdoors(); scene.remove(z.group); game.inside = null; world.zone = null; base.setFar(4000);
		if (roof || out) p.pos.copy(roof || out); else p.pos.set(z.back.x, groundY(z.back.x, z.back.z), z.back.z);
		p.vel.set(0, 0, 0); p.onGround = true; p.yaw = p.camYaw = roof || out ? (roof || out).yaw : z.backYaw || 0; base.snap(); save();
	}
	// Rooms that say how they look (z.look) get their own reflections, and shadows drawn from close by. The one sun does the work of
	// the ceiling lamps, from straight above; adding real lights would recompile every shader
	let mirror = null, sky = null, near = 0, ground = null; const cam = base.sun.shadow.camera, far = cam.right;
	const frustum = r => { if (near === r) return; near = r; const q = r || far; cam.left = cam.bottom = -q; cam.right = cam.top = q; cam.updateProjectionMatrix(); base.renderer.shadowMap.needsUpdate = true; };
	function outdoors() { frustum(0); if (ground) base.hemi.groundColor.copy(ground); if (sky) scene.environment = sky; sky = null; if (mirror !== game.inside?.mirror) mirror?.dispose(); mirror = null; } // the city as it was, for leaving or for the view from a window
	ctx.outdoors = outdoors;
	function light(L) {
		const z = game.inside, n = base.night(); if (!z) return; const K = z.look;
		if (z.mix < 1 || doors.leaving()) z.mix = Math.max(0, Math.min(1, z.mix + Math.min(.1, game.time - (z.mixT ?? game.time)) * (doors.leaving() ? -3 : 1.8))); z.mixT = game.time; const m = z.mix, was = m < 1 && [L.hemi.intensity, L.hemi.color.clone(), L.renderer.toneMappingExposure]; // the eyes get used to the light on the way in and out
		if (K) {
			if (L.scene.environment !== mirror?.texture) { sky = L.scene.environment; mirror ||= z.mirror || reflections(L.renderer, K); L.scene.environment = mirror.texture; }
			frustum(Math.hypot(K.w, K.d) / 2 + .6);
			if (z.sun) { L.sun.position.sub(L.sun.target.position); L.sun.target.position.set(z.cx, 0, 0); L.sun.position.add(L.sun.target.position); } // stands still while the player walks about
			else { L.sun.target.position.set(z.cx, 0, 0); L.sun.position.set(z.cx + 7, 40, -5); L.sun.color.set(K.warm); L.sun.intensity = K.key; }
		} else if (!z.sun) L.sun.intensity = 0;
		if (z.sun) L.sun.intensity *= .8;
		L.scene.environmentIntensity = z.env * (z.sun ? 1 - n * (K ? .2 : .55) : 1); L.hemi.intensity = z.hemi * (z.sun ? 1 - n * (K ? .1 : .3) : 1); L.hemi.color.set(z.sun ? 0xfff0de : K ? K.warm : 0xcbb8a4); L.renderer.toneMappingExposure = 1.05; ground ||= base.hemi.groundColor.clone(); base.hemi.groundColor.set(K ? 0xd6cdc0 : ground);
		if (was) { const g = base.hemi.groundColor, r = L.renderer; L.sun.intensity *= m; L.hemi.intensity = was[0] + (L.hemi.intensity - was[0]) * m; L.hemi.color.lerpColors(was[1], L.hemi.color, m); g.lerpColors(ground, g, m); r.toneMappingExposure = was[2] + (r.toneMappingExposure - was[2]) * m; }
		for (const l of L.lamps) l.intensity = 0;
		if (!L.fx.intensity) { L.fx.position.set(z.kind === 'bldg' ? z.cx : z.spawn.x - (z.kind === 'fight' ? 4 : home.room?.door || 0), z.light.y, z.light.z || 0); L.fx.color.set(z.light.color); L.fx.intensity = z.light.i; L.fx.distance = z.light.dist; }
	}

	// ------------------------------------------------ on-screen buttons (furniture placement)
	let barEl = null;
	function bar(list) {
		if (!barEl) { barEl = document.createElement('div'); barEl.id = 'livBar'; barEl.className = 'glass'; document.body.append(barEl); }
		barEl.hidden = !list; barEl.replaceChildren(); if (!list) return;
		for (const [k, t] of list) { const b = document.createElement('button'); b.innerHTML = base.label(`${t} <kbd>${k.toUpperCase()}</kbd>`); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pressed.add(k); }); barEl.append(b); }
	}

	// ------------------------------------------------ prompts
	let ready = null;
	function homePrompt(near) {
		const h = near(world.pois.home) ? { id: 'base', name: '우리 집', x: world.pois.home.x, z: world.pois.home.z } : base.houses().find(h => !h.estate && near(h)); if (!h) return '';
		if (ready !== h.id) { ready = h.id; home.prefetch(h.id); }
		if (pressed.has('r')) { base.sleep(); return ''; }
		const own = h.id === 'base' && world.buildings.find(b => b.type === 'myhome'); if (own && doors.wide(own)) return '';
		if (pressed.has('f')) { if (own && doors.ask(own)) return ''; home.enter(h.id, h.name, new V3(h.x, 0, h.z + .6)); return ''; }
		return `<kbd>F</kbd> ${h.name} 들어가기 · <kbd>R</kbd> 휴식·저장`;
	}
	function prompt(near) {
		const P = [['fight', '<kbd>F</kbd> 지하 격투장 들어가기'], ['fish', '<kbd>F</kbd> 부두 낚시점 · 낚싯대·물고기 팔기']];
		for (const [k, t] of P) if (near(spots[k], 2.8)) {
			if (pressed.has('f')) { if (k === 'fight') { if (game.wanted) toast('수배 중에는 들여보내 주지 않아요'); else fight.enter(new V3(spots.fight.x, 0, spots.fight.z + .8)); } else base.openShop('fishshop'); }
			return t;
		}
		return farm?.prompt(near) || metro.prompt() || fishing.prompt();
	}
	const interact = dt => workout.prompt() ?? room().interact(dt);
	function shop(kind, list) {
		if (kind === 'fishshop') { fishing.shop(list); base.dive().shop(list, ctx.item, ctx.head, () => ctx.reopen('fishshop')); return true; }
		if (farm?.shop(kind, list)) return true;
		return game.inside ? room().shop(kind, list) : false;
	}
	let tick = 0;
	function update(dt) {
		vault.update(dt); robbery.update(dt); doors.update(dt); farm?.live();
		if (!game.inside && (tick = (tick + 1) % 30) === 0) for (const k in spots) spots[k].group.visible = Math.hypot(spots[k].x - camera.position.x, spots[k].z - camera.position.z) < 160;
	}
	return {
		placeSpots, spots, homePrompt, prompt, enterPrompt: bldg.enterPrompt, roofPrompt: bldg.roofPrompt, interact, shop, update, leave, roomKey, inRoom, seen, light, home, fight, fishing, bldg, metro, vault, robbery, workout, get farm() { return farm; },
		doors, forceOut() { doors.drop(); fishing.stop(); farm?.stop(); if (game.inside) leave(); },
		places: () => [...Object.values(spots).map((s, i) => ({ x: s.x, z: s.z, col: s.col, label: s.name, k: ['fight', 'fish'][i] })), ...(farm ? [{ x: farm.spot.x, z: farm.spot.z, col: farm.spot.col, label: farm.spot.name, k: 'farm' }] : [])],
	};
}
