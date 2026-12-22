// Against spawn killing: a short shield after standing up again, and waking up away from whoever is waiting.
// The victim's own browser decides (as with all damage between players), so the shield also holds against older clients.
import * as THREE from 'three';

export const GUARD = { spawn: 8, joinGap: 60, clear: 70 }; // seconds, seconds, metres

export function createSpawnGuard(c) {
	// c: { scene, el, enemies() -> positions, onDrop() }
	let until = 0, joinedAt = -Infinity, shown = '';
	const now = () => performance.now() / 1000; // real time: opening a menu must not freeze the shield
	const left = () => Math.max(0, until - now());
	const give = (sec = GUARD.spawn) => { until = Math.max(until, now() + sec); };

	// first choice when nobody is near it, otherwise the free spot closest to it, otherwise the one farthest from everybody
	function pickSpot(first, others) {
		const foes = c.enemies(), room = s => Math.min(Infinity, ...foes.map(p => Math.hypot(p.x - s[0], p.z - s[1])));
		if (room(first) >= GUARD.clear) return first;
		const far = s => Math.hypot(s[0] - first[0], s[1] - first[1]), free = others.filter(s => room(s) >= GUARD.clear);
		if (free.length) return free.reduce((b, s) => far(s) < far(b) ? s : b);
		return [first, ...others].reduce((b, s) => room(s) > room(b) ? s : b);
	}

	// ---------------------------------------------------------------- the visible bubble
	let geo = null, mat = null;
	const bubbles = new Map(); // player id -> mesh
	function bubble(id, pos, V) { // V: car size, or nothing for somebody on foot
		let m = bubbles.get(id);
		if (!m) {
			geo ||= new THREE.SphereGeometry(1, 24, 16);
			mat ||= new THREE.ShaderMaterial({
				transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
				vertexShader: 'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);f=1.-abs(dot(n,normalize(p.xyz)));gl_Position=projectionMatrix*p;}',
				fragmentShader: 'varying float f;void main(){gl_FragColor=vec4(vec3(.25,.7,1.)*(.08+.9*f*f*f),1.);}',
			});
			m = new THREE.Mesh(geo, mat); m.renderOrder = 9; c.scene.add(m); bubbles.set(id, m);
		}
		if (V) { const r = V.L / 2 + .5; m.scale.set(r, V.H * .85 + .4, r); m.position.set(pos.x, pos.y + V.H / 2, pos.z); }
		else { m.scale.set(.85, 1.15, .85); m.position.set(pos.x, pos.y + .95, pos.z); }
		m.seen = true;
	}

	return {
		give, pickSpot, left,
		get on() { return left() > 0; },
		// going online counts as a spawn too, but dropping out and back in must not hand out shields
		joined() { if (now() - joinedAt > GUARD.joinGap) give(); joinedAt = now(); },
		// attacking gives the shield up
		drop() { if (left() > 0) { until = 0; c.onDrop(); } },
		// me: { pos, V, show } or null; others: [{ id, pos, V }] with a shield
		update(me, others) {
			const l = left(), text = me && l > 0 ? `🛡 부활 보호 ${Math.ceil(l)}초 · 공격하면 풀려요` : '';
			if (text !== shown) { shown = text; c.el.hidden = !text; c.el.textContent = text; }
			for (const m of bubbles.values()) m.seen = false;
			if (text && me.show) bubble('me', me.pos, me.V);
			for (const o of others) bubble(o.id, o.pos, o.V);
			for (const [id, m] of bubbles) if (!m.seen) { c.scene.remove(m); bubbles.delete(id); }
		},
	};
}
