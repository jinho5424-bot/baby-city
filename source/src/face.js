// A living face on the skinned bodies: blinking, eyes that wander, a mouth that moves with the voice, fear, anger, pain and death.
// Only the face bones, only on people close enough to see it. The body belongs to motion.js, which also turns the head.
import * as THREE from 'three';
import { hurting } from './motion.js';

const NAMES = { eyeL: 'LEye', eyeR: 'REye', topL: 'LEyeBlinkTop', topR: 'REyeBlinkTop', botL: 'LEyeBlinkBottom', botR: 'REyeBlinkBottom', jaw: 'MJaw', lip: 'MBottomLip', up: 'MUpperLip', corL: 'LMouthCorner', corR: 'RMouthCorner', inL: 'LInnerEyebrow', inR: 'RInnerEyebrow', midB: 'MMiddleEyebrow', outL: 'LOuterEyebrow', outR: 'ROuterEyebrow' };
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), rnd = (a, b) => a + Math.random() * (b - a);

export function makeFace(bones) {
	const B = {}; for (const k in NAMES) { const b = bones[NAMES[k]]; if (!b) return null; B[k] = { b, p: b.position.clone(), q: b.quaternion.clone(), ay: new THREE.Vector3(0, 1, 0).applyQuaternion(b.quaternion) }; }
	const gap = B.topL.p.distanceTo(B.botL.p); // how far a lid travels
	return { B, gap, t: 0, last: 0, blink: rnd(.5, 4), lid: 0, look: 0, gx: 0, gy: 0, tx: 0, ty: 0, open: 0, brow: 0, frown: 0, wide: 0, pain: 0, glad: 0, smile: rnd(-.0004, .0022), rest: false };
}
// down: metres along the bone's own down axis; turn: radians about x (nothing), y (sideways), z (up and down)
function put(o, down, side = 0, nod = 0) {
	o.b.position.copy(o.p).addScaledVector(o.ay, down);
	if (side || nod) o.b.quaternion.copy(o.q).multiply(_q.setFromEuler(_e.set(0, side, nod))); else o.b.quaternion.copy(o.q);
	o.b.updateMatrix();
}
function apply(F, lid, jaw) {
	const B = F.B, g = F.gap, L = Math.max(-.25, lid);
	for (const s of ['L', 'R']) {
		put(B['eye' + s], 0, F.gx, F.gy);
		put(B['top' + s], g * (L * .8 + F.gy * .7)); put(B['bot' + s], -g * (Math.max(0, L) * .22 - F.gy * .25));
		put(B['cor' + s], -F.smile - F.glad * .0032 + jaw * .012 + F.pain * .003 - F.pain * .004); put(B['in' + s], -F.brow * .005 + F.frown * .005); put(B['out' + s], -F.brow * .0025 + F.frown * .001);
	}
	put(B.midB, F.frown * .004 - F.brow * .003); put(B.up, -F.pain * .0025); put(B.lip, 0); put(B.jaw, 0, 0, jaw);
}
// s = the pose given to motion.js, m = its memory (h.userData.mo)
export function face(F, u, s = {}, now = performance.now() / 1000) {
	if (!u.lodD) { if (!F.rest) { F.rest = true; F.gx = F.gy = F.brow = F.frown = F.pain = F.glad = 0; apply(F, 0, 0); } return; }
	F.rest = false; const m = u.mo || {}, dt = Math.min(.1, now - F.last); if (dt <= 0) return; F.last = now; F.t += dt;
	const ease = (k, to, sp) => { F[k] += (to - F[k]) * Math.min(1, dt * sp); };
	if (s.dead && !hurting(m)) { // no longer staggering or writhing: the eyes stay half open and look at nothing, the jaw goes slack
		F.lid += (.45 - F.lid) * Math.min(1, dt * 3); F.open += (.07 - F.open) * Math.min(1, dt * 2); ease('gx', 0, 2); ease('gy', -.08, 2); ease('brow', 0, 3); ease('frown', 0, 3); ease('pain', 0, 2); ease('wide', 0, 3);
		apply(F, F.lid, F.open); return;
	}
	if (s.out && !m.up) { F.lid += (1 - F.lid) * Math.min(1, dt * 4); F.open += (.03 - F.open) * Math.min(1, dt * 3); for (const q of ['gx', 'gy', 'brow', 'frown', 'pain', 'wide', 'glad']) ease(q, 0, 3); apply(F, F.lid, F.open); return; } // asleep (sneak.js)
	const pain = m.pain || (s.fall > 0 ? .5 : 0), fear = Math.max(s.cower || 0, s.handsUp || 0, s.captive || 0, s.scared || 0), anger = Math.max(s.aim > .5 ? .7 : 0, s.guard ? .8 : 0, s.mad || 0, s.punch > 0 || s.punchL > 0 ? 1 : 0), talk = now < (u.talkT || 0) || s.phone > .75;
	// blinking: every few seconds, sometimes twice, more often when frightened
	const ti = m.ti || 0, dr = m.dr || 0, yawn = m.yawn || 0, slow = .16 * (1 + 2.4 * ti + dr); // short of sleep or drunk (motion.js: weary)
	F.blink -= dt; if (F.blink < -slow) F.blink = Math.random() < .15 ? .08 : rnd(1.6, 6) * (fear > .3 ? .5 : 1);
	const b = F.blink < 0 ? Math.sin(Math.min(1, -F.blink / slow) * Math.PI) : 0;
	// the eyes jump from one thing to the next and hold still in between
	F.look -= dt; if (F.look < 0) { F.look = rnd(.5, 2.8) * (fear > .3 ? .35 : 1); const c = Math.random() < .4 || s.aim > .5; F.tx = c ? rnd(-.03, .03) : rnd(-.38, .38); F.ty = c ? 0 : rnd(-.08, .16); }
	ease('gx', F.tx, 28); ease('gy', F.ty, 28);
	ease('glad', Math.max(s.glad || 0, dr * .6) * (1 - yawn), 4); ease('brow', Math.max(fear, yawn * .7, ti * .25), 6); ease('frown', Math.max(anger, pain * .9), 7); ease('pain', Math.max(pain, anger * .25), 9); ease('wide', fear, 6);
	const t = F.t, voice = talk ? Math.max(0, .55 + .45 * Math.sin(t * 13.1)) * (.45 + .55 * Math.abs(Math.sin(t * 4.3) * Math.sin(t * 2.17 + 1.2))) * (pain > .3 || fear > .5 ? .3 : .17) : 0;
	F.open += (Math.max(yawn * .36, dr * .03, voice, pain * .13, fear * .045, (m.puff || 0) * (.07 + .03 * Math.sin(t * 7))) - F.open) * Math.min(1, dt * 22);
	apply(F, Math.max(b, Math.min(.55, pain * .5 + anger * .16), Math.min(.95, ti * .4 + dr * .3 + (m.nod || 0) * .75), yawn * .92) - F.wide * .22 * (1 - b), F.open);
}
