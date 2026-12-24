// Iron Man - Full Nanotech Suite (PC + Mobile, superDev only)
import * as THREE from 'three';

const V3 = THREE.Vector3;
const rand = Math.random;

export function createIronMan(c) {
	const {
		S, scene, camera, keys, mouse, player, toast, groundY,
		shootRay, aimRay, blastFx, shake, tone, glow, spark,
		npcs = [], cars = [], killNPC, knock
	} = c;

	const on = () => !!(S.admin && S.superDev && S.devSuit === 'iron');
	const isTouch = () => !!(c.touch && c.touch());

	let flying = false;
	let energy = 100;
	let shieldHp = 0;
	let shieldType = null;
	let jarvisCooldown = 0;
	let scanTargets = [];
	let last = {};
	const cd = (name, t) => {
		const now = performance.now();
		if (now - (last[name] || 0) < t) return false;
		last[name] = now;
		return true;
	};

	function jarvis(msg, urgent = false) {
		if (!on()) return;
		const now = performance.now();
		if (now - jarvisCooldown < (urgent ? 800 : 2200)) return;
		jarvisCooldown = now;
		toast(urgent ? `⚠ 자비스: ${msg}` : `자비스: ${msg}`);
		tone(urgent ? 180 : 440, 0.11, 'sine', 0.05);
	}

	// ---------- 나노 드론 ----------
	const drones = [];
	let droneMode = 'ai';

	function spawnDrone() {
		if (!on() || drones.length >= 3) return;
		if (!S.infNano && energy < 12) {
			jarvis('에너지 부족으로 드론 소환 불가', true);
			return;
		}
		const p = player();
		const d = {
			pos: p.pos.clone().add(new V3((rand() - 0.5) * 3, 1.8, (rand() - 0.5) * 3)),
			vel: new V3(),
			hp: 180,
			target: null,
			cool: 0,
			mesh: null
		};
		const geo = new THREE.SphereGeometry(0.28, 10, 8);
		const mat = new THREE.MeshStandardMaterial({
			color: 0xa3180f, metalness: 0.85, roughness: 0.25,
			emissive: 0xffd700, emissiveIntensity: 0.6
		});
		d.mesh = new THREE.Mesh(geo, mat);
		d.mesh.castShadow = true;
		scene.add(d.mesh);
		drones.push(d);
		if (!S.infNano) energy = Math.max(0, energy - 12);
		toast(`나노 드론 소환 (${drones.length}/3)`);
		jarvis('드론 온라인');
	}

	function removeDrone(d) {
		if (d.mesh) {
			scene.remove(d.mesh);
			d.mesh.geometry.dispose();
			d.mesh.material.dispose();
		}
		const i = drones.indexOf(d);
		if (i >= 0) drones.splice(i, 1);
	}

	function droneTick(dt) {
		if (!on()) {
			while (drones.length) removeDrone(drones[0]);
			return;
		}
		const p = player();
		for (const d of [...drones]) {
			if (d.hp <= 0) {
				blastFx?.(d.pos, 3);
				removeDrone(d);
				continue;
			}
			if (droneMode === 'ai') {
				let best = null, bd = 28;
				for (const n of npcs) {
					if (n.dead) continue;
					const dist = n.pos.distanceTo(d.pos);
					if (dist < bd) { bd = dist; best = n; }
				}
				d.target = best;
			}
			const follow = p.pos.clone().add(new V3(
				Math.sin(performance.now() * 0.001 + drones.indexOf(d)) * 2.2,
				1.6 + Math.sin(performance.now() * 0.002) * 0.4,
				Math.cos(performance.now() * 0.001 + drones.indexOf(d)) * 2.2
			));
			if (d.target && droneMode === 'ai') {
				const to = d.target.pos.clone().setY(d.target.pos.y + 1.1);
				d.vel.lerp(to.clone().sub(d.pos).normalize().multiplyScalar(18), 1 - Math.exp(-4 * dt));
			} else {
				d.vel.lerp(follow.clone().sub(d.pos).multiplyScalar(3), 1 - Math.exp(-3 * dt));
			}
			d.pos.addScaledVector(d.vel, dt);
			d.mesh.position.copy(d.pos);
			d.cool -= dt;
			if (d.target && d.cool <= 0 && d.pos.distanceTo(d.target.pos) < 22) {
				d.cool = 0.45;
				glow(d.pos, 0x40a0ff);
				d.target.hp -= 28;
				if (d.target.hp <= 0) killNPC?.(d.target);
			}
		}
	}

	// ---------- 헬멧 HUD ----------
	let hud = null;
	function ensureHUD() {
		if (hud) return;
		hud = document.createElement('div');
		hud.id = 'ironHUD';
		hud.style.cssText = `
			position:fixed; left:12px; top:80px; z-index:30;
			color:#7ef; font-family:monospace; font-size:12px;
			text-shadow:0 0 6px #0af; pointer-events:none;
			line-height:1.45; max-width:260px;
		`;
		document.body.append(hud);
	}

	function updateScan() {
		if (!on()) { scanTargets = []; return; }
		const p = player();
		scanTargets = [];
		for (const n of npcs) {
			if (n.dead) continue;
			const dist = n.pos.distanceTo(p.pos);
			if (dist > 45) continue;
			scanTargets.push({
				hp: n.hp,
				max: n.maxHp || 100,
				dist: dist.toFixed(0),
				threat: n.hp > 150 ? '높음' : n.hp > 70 ? '보통' : '낮음'
			});
		}
	}

	function renderHUD() {
		ensureHUD();
		if (!on()) { hud.style.display = 'none'; return; }
		hud.style.display = 'block';
		let html = `<div style="opacity:.9">에너지 ${energy.toFixed(0)} | 방패 ${shieldHp.toFixed(0)}</div>`;
		html += `<div style="margin:4px 0 8px; opacity:.7">자비스 연결됨 · 드론 ${drones.length}/3 (${droneMode})</div>`;
		for (const t of scanTargets.slice(0, 6)) {
			const pct = Math.max(0, t.hp / t.max * 100);
			html += `
				<div style="margin-bottom:5px">
					적 · ${t.dist}m · 위협 ${t.threat}
					<div style="background:#133; height:4px; border-radius:2px; margin-top:2px">
						<div style="width:${pct}%; height:100%; background:#f44; border-radius:2px"></div>
					</div>
				</div>`;
		}
		hud.innerHTML = html;
	}

	// ---------- 모바일 UI ----------
	let ui = null;
	function ensureUI() {
		if (ui || !isTouch()) return;
		ui = document.createElement('div');
		ui.id = 'ironUI';
		ui.style.cssText = `
			position:fixed; right:10px; bottom:130px; z-index:25;
			display:flex; flex-direction:column; gap:6px; pointer-events:none;
			max-height:70vh; overflow-y:auto;
		`;
		const btns = [
			['비행', '#40a0ff', 'ironFly'],
			['하강', '#777', 'ironDown'],
			['유니빔', '#ffaa40', 'ironUni'],
			['로켓', '#ff4040', 'ironRocket'],
			['수리', '#40ffaa', 'ironRepair'],
			['실드', '#60c0ff', 'ironShield'],
			['나노방패', '#40ffcc', 'ironNanoShield'],
			['전방방패', '#80a0ff', 'ironFrontShield'],
			['블레이드', '#ff6060', 'ironBlade'],
			['레이저', '#ff8040', 'ironLaser'],
			['EMP', '#c040ff', 'ironEmp'],
			['스웜', '#ff60c0', 'ironSwarm'],
			['대시', '#40ff80', 'ironDash'],
			['텐드릴', '#a0ff40', 'ironTendril'],
			['궤도', '#ffd040', 'ironOrbital'],
			['폭발', '#ff2020', 'ironBoom'],
			['드론+', '#ffd700', 'ironDrone'],
			['AI/원격', '#ffffff', 'ironMode'],
		];
		for (const [label, color, key] of btns) {
			const b = document.createElement('button');
			b.textContent = label;
			b.style.cssText = `
				pointer-events:auto; min-width:54px; height:42px; border-radius:10px;
				border:1.5px solid ${color}; background:rgba(0,0,0,.6);
				color:#fff; font-size:11px; font-weight:700; touch-action:none;
			`;
			b.addEventListener('touchstart', e => {
				e.preventDefault();
				keys[key] = true;
				if (key === 'ironDrone') spawnDrone();
				if (key === 'ironMode') {
					droneMode = droneMode === 'ai' ? 'remote' : 'ai';
					jarvis(droneMode === 'ai' ? '드론 AI 모드' : '드론 원격조종 모드');
				}
				if (key === 'ironShield') activateShield('bubble');
				if (key === 'ironNanoShield') activateShield('nano');
				if (key === 'ironFrontShield') activateShield('front');
			}, { passive: false });
			b.addEventListener('touchend', e => { e.preventDefault(); keys[key] = false; });
			b.addEventListener('touchcancel', () => keys[key] = false);
			ui.append(b);
		}
		document.body.append(ui);
	}

	function updateUI() {
		if (ui) ui.style.display = on() ? 'flex' : 'none';
	}

	// ---------- 방패 ----------
	function activateShield(type) {
		if (!on()) return;
		if (!S.infIronEnergy && energy < 15) {
			jarvis('에너지 부족으로 실드 전개 불가', true);
			return;
		}
		if (type === 'bubble') {
			shieldType = 'bubble';
			shieldHp = 220;
			if (!S.infIronEnergy) energy -= 18;
			jarvis('전방위 에너지 실드 전개');
		} else if (type === 'nano') {
			shieldType = 'nano';
			shieldHp = 160;
			if (!S.infIronEnergy) energy -= 14;
			jarvis('나노 방패 활성화');
		} else if (type === 'front') {
			shieldType = 'front';
			shieldHp = 280;
			if (!S.infIronEnergy) energy -= 20;
			jarvis('전방 집중 방패 전개');
		}
	}

	// ---------- 비행 ----------
	function flyTick(dt) {
		if (!on()) { flying = false; return; }
		const p = player();
		if (p.dead || p.car) { flying = false; return; }

		const up = keys[' '] || keys.Space || keys.ironFly;
		const down = keys.Control || keys.ControlLeft || keys.ironDown;

		if (up) {
			flying = true;
			p.fly = true;
			p.onGround = false;
			p.vel.y = Math.min((p.vel.y || 0) + 58 * dt, 24);
			if (!S.infIronEnergy) energy = Math.max(0, energy - 5 * dt);
		}
		if (down && flying) p.vel.y = Math.max((p.vel.y || 0) - 42 * dt, -20);

		if (flying) {
			const yaw = p.camYaw || 0;
			const forward = new V3(-Math.sin(yaw), 0, -Math.cos(yaw));
			const right = new V3(Math.cos(yaw), 0, -Math.sin(yaw));
			const sp = 38;
			if (keys.w || keys.W) p.vel.addScaledVector(forward, sp * dt);
			if (keys.s || keys.S) p.vel.addScaledVector(forward, -sp * 0.7 * dt);
			if (keys.a || keys.A) p.vel.addScaledVector(right, -sp * 0.85 * dt);
			if (keys.d || keys.D) p.vel.addScaledVector(right, sp * 0.85 * dt);

			p.vel.x *= 1 - 1.5 * dt;
			p.vel.z *= 1 - 1.5 * dt;
			p.vel.y *= 1 - 0.5 * dt;
			p.pos.addScaledVector(p.vel, dt);

			const g = groundY(p.pos.x, p.pos.z);
			if (p.pos.y <= g + 0.12) {
				p.pos.y = g;
				p.vel.y = 0;
				flying = false;
				p.fly = false;
			}
		}
	}

	// ---------- 공통 범위 피해 ----------
	function aoe(pos, r, dmg, carDmg) {
		for (const n of npcs) {
			if (!n.dead && n.pos.distanceTo(pos) < r) {
				n.hp -= dmg;
				if (n.hp <= 0) killNPC?.(n);
			}
		}
		for (const car of cars) {
			if (car.pos.distanceTo(pos) < r + 2) {
				car.health = Math.max(0, car.health - (carDmg || dmg * 0.6));
				car.shotByPlayer = true;
			}
		}
	}

	// ---------- 공격들 ----------
	function repulsor() {
		if (!cd('rep', 160)) return;
		if (!S.infIronEnergy && energy < 2) return;
		const { o, d } = aimRay();
		const h = shootRay(o, d, 95);
		const at = o.clone().addScaledVector(d, Math.min(h.t, 95));
		glow(at, 0x40a0ff);
		spark?.(at, d.clone().multiplyScalar(-7), 0x60c8ff);
		tone(920, 0.06, 'square', 0.03);
		shake(0.09);
		if (h.kind === 'npc') {
			h.npc.hp -= 85;
			knock?.(h.npc, d, 5);
			if (h.npc.hp <= 0) killNPC?.(h.npc);
		} else if (h.kind === 'car' && h.car) {
			h.car.health = Math.max(0, h.car.health - 95);
			h.car.shotByPlayer = true;
		}
		if (!S.infIronEnergy) energy = Math.max(0, energy - 1.8);
	}

	function unibeam() {
		if (!(keys.r || keys.R || keys.ironUni) || !cd('uni', 1100)) return;
		if (!S.infIronEnergy && energy < 15) { jarvis('유니빔 에너지 부족', true); return; }
		const { o, d } = aimRay();
		const h = shootRay(o, d, 180);
		const at = o.clone().addScaledVector(d, Math.min(h.t, 180));
		blastFx?.(at, 22);
		glow(at, 0xffaa40);
		shake(0.65);
		tone(120, 0.4, 'sawtooth', 0.13);
		jarvis('유니빔 발사');
		aoe(at, 11, 320, 14);
		if (!S.infIronEnergy) energy = Math.max(0, energy - 15);
	}

	function rocket() {
		if (!(keys.g || keys.G || keys.ironRocket) || !cd('rocket', 1000)) return;
		if (!S.infIronEnergy && energy < 10) return;
		const { o, d } = aimRay();
		const h = shootRay(o, d, 240);
		const at = o.clone().addScaledVector(d, Math.min(h.t, 240));
		blastFx?.(at, 16);
		shake(0.4);
		tone(80, 0.2, 'sawtooth', 0.08);
		aoe(at, 9, 250, 10);
		if (!S.infIronEnergy) energy = Math.max(0, energy - 10);
	}

	function blade() {
		if (!(keys.ironBlade || keys.v || keys.V) || !cd('blade', 320)) return;
		const p = player();
		const f = new V3(-Math.sin(p.camYaw || 0), 0, -Math.cos(p.camYaw || 0));
		tone(1200, 0.08, 'sawtooth', 0.05);
		for (const n of npcs) {
			if (n.dead) continue;
			const dx = n.pos.x - p.pos.x, dz = n.pos.z - p.pos.z;
			const dist = Math.hypot(dx, dz);
			if (dist < 3.8 && (dx * f.x + dz * f.z) / (dist || 1) > 0.3) {
				n.hp -= 160;
				knock?.(n, f, 9);
				if (n.hp <= 0) killNPC?.(n);
				glow(n.pos, 0xff4040);
			}
		}
		if (!S.infIronEnergy) energy = Math.max(0, energy - 4);
	}

	function laser() {
		if (!(keys.ironLaser) || !cd('laser', 90)) return;
		const { o, d } = aimRay();
		const h = shootRay(o, d, 110);
		const at = o.clone().addScaledVector(d, Math.min(h.t, 110));
		glow(at, 0xff8040);
		if (h.kind === 'npc') {
			h.npc.hp -= 42;
			if (h.npc.hp <= 0) killNPC?.(h.npc);
		}
		if (!S.infIronEnergy) energy = Math.max(0, energy - 1.2);
	}

	function emp() {
		if (!(keys.ironEmp || keys.e || keys.E) || !cd('emp', 3500)) return;
		const p = player();
		blastFx?.(p.pos, 8);
		glow(p.pos, 0xc040ff);
		shake(0.35);
		tone(60, 0.3, 'square', 0.1);
		jarvis('EMP 펄스 발동');
		for (const car of cars) {
			if (car.pos.distanceTo(p.pos) < 22) {
				car.health = Math.max(0, car.health - 80);
				car.vel?.multiplyScalar?.(0.1);
			}
		}
		for (const n of npcs) {
			if (!n.dead && n.pos.distanceTo(p.pos) < 18) n.hp -= 60;
		}
		if (!S.infIronEnergy) energy = Math.max(0, energy - 14);
	}

	function swarm() {
		if (!(keys.ironSwarm) || !cd('swarm', 2800)) return;
		const { o, d } = aimRay();
		const at = o.clone().addScaledVector(d, 18);
		jarvis('마이크로 미사일 스웜');
		for (let i = 0; i < 8; i++) {
			setTimeout(() => {
				const off = new V3((rand() - 0.5) * 6, (rand() - 0.5) * 3, (rand() - 0.5) * 6);
				const t = at.clone().add(off);
				blastFx?.(t, 4);
				aoe(t, 4.5, 90, 5);
			}, i * 70);
		}
		if (!S.infIronEnergy) energy = Math.max(0, energy - 13);
	}

	function dash() {
		if (!(keys.ironDash) || !cd('dash', 1800)) return;
		const p = player();
		const f = new V3(-Math.sin(p.camYaw || 0), 0, -Math.cos(p.camYaw || 0));
		p.vel.addScaledVector(f, 42);
		p.pos.addScaledVector(f, 3);
		blastFx?.(p.pos, 6);
		shake(0.3);
		tone(200, 0.15, 'sawtooth', 0.08);
		aoe(p.pos, 5, 140, 6);
		if (!S.infIronEnergy) energy = Math.max(0, energy - 9);
	}

	function tendril() {
		if (!(keys.ironTendril) || !cd('tendril', 1600)) return;
		const { o, d } = aimRay();
		const h = shootRay(o, d, 25);
		if (h.kind === 'npc' && h.npc) {
			const n = h.npc;
			n.pos.lerp(player().pos.clone().add(d.clone().multiplyScalar(3)), 0.7);
			n.hp -= 70;
			glow(n.pos, 0xa0ff40);
			if (n.hp <= 0) killNPC?.(n);
			jarvis('나노 텐드릴 포획');
		}
		if (!S.infIronEnergy) energy = Math.max(0, energy - 7);
	}

	function orbital() {
		if (!(keys.ironOrbital) || !cd('orbital', 5000)) return;
		const { o, d } = aimRay();
		const h = shootRay(o, d, 200);
		const at = o.clone().addScaledVector(d, Math.min(h.t, 200));
		blastFx?.(at, 28);
		glow(at, 0xffd040);
		shake(0.8);
		tone(50, 0.5, 'sawtooth', 0.15);
		jarvis('궤도 타격 개시');
		aoe(at, 16, 450, 18);
		if (!S.infIronEnergy) energy = Math.max(0, energy - 22);
	}

	function boom() {
		if (!(keys.ironBoom) || !cd('boom', 4200)) return;
		const p = player();
		blastFx?.(p.pos, 18);
		glow(p.pos, 0xff2020);
		shake(0.7);
		tone(40, 0.4, 'sawtooth', 0.14);
		jarvis('나노 폭발');
		aoe(p.pos, 14, 380, 16);
		if (!S.infIronEnergy) energy = Math.max(0, energy - 20);
	}

	function nanoRepair() {
		if (!(keys.f || keys.F || keys.ironRepair)) return;
		if (!cd('repair', 280)) return;
		S.health = Math.min(100, (S.health || 100) + 8);
		S.energy = Math.min(100, (S.energy || 100) + 7);
		energy = Math.min(100, energy + 18);
		glow(player().pos.clone().setY(player().pos.y + 1.1), 0x40ffaa);
		tone(580, 0.08, 'sine', 0.04);
	}

	// ---------- 메인 ----------
	function tick(dt) {
		ensureUI();
		updateUI();
		if (!on()) {
			flying = false;
			while (drones.length) removeDrone(drones[0]);
			if (hud) hud.style.display = 'none';
			return;
		}

		if (S.infIronEnergy) energy = 100;
		else {
			const p = player();
			const bonus = (p.onGround && (p.vel?.length?.() || 0) < 1) ? 4 : 0;
			energy = Math.min(100, energy + (6.5 + bonus) * dt);
		}

		flyTick(dt);
		droneTick(dt);
		updateScan();
		renderHUD();

		if (mouse.left) repulsor();
		unibeam();
		rocket();
		blade();
		laser();
		emp();
		swarm();
		dash();
		tendril();
		orbital();
		boom();
		nanoRepair();

		if (keys.ironDrone && cd('droneSpawn', 800)) spawnDrone();
		if (keys.ironMode && cd('mode', 500)) {
			droneMode = droneMode === 'ai' ? 'remote' : 'ai';
			jarvis(droneMode === 'ai' ? '드론 AI 모드' : '드론 원격조종');
		}
		if (keys.ironShield) activateShield('bubble');
		if (keys.ironNanoShield) activateShield('nano');
		if (keys.ironFrontShield) activateShield('front');
	}

	function onMouseDown() {
		if (on() && mouse.left) repulsor();
	}

	return { tick, onMouseDown, spawnDrone };
}