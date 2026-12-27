// What a season does to the look of the city: broad-leaved trees turn, lose their leaves and blossom, grass withers and comes back, days get
// longer and shorter. Like the snow (snowcover.js) it is worked into three.js's own shaders and shared by all materials through one array,
// so a change of season needs no new models and nothing has to be compiled again. Import this before any material is drawn.
// Materials take part through a define: SEASON_LEAF 1 = leaf cards, 2 = the dark body of a crown, 3 = a whole tree on a card;
// SEASON_GRASS 1 = lawn, 2 = painted ground, of which only the green parts are grass. Pines stay as they are.
import * as THREE from 'three';
import { SEASONS, seasonOf, today, yearPart } from './calendar.js';

export const LOOK = new Float32Array(4);  // bare 0..1, autumn colours 0..1, blossom 0..1, withered grass 0..1
export const FRESH = new Float32Array(2); // the light green of spring; the second is not used
const ramp = THREE.MathUtils.smoothstep;
export const lookAt = x => ({
	bare: x < 6 ? 1 - ramp(x, 2.3, 3.5) : ramp(x, 10.3, 11.2), autumn: x < 6 ? 0 : ramp(x, 8.6, 9.8), blossom: ramp(x, 2.6, 3) * (1 - ramp(x, 3.6, 4)),
	straw: x < 6 ? 1 - ramp(x, 2.1, 3.2) : ramp(x, 9.3, 11), fresh: ramp(x, 2.5, 3.3) * (1 - ramp(x, 4.2, 5.2)),
});

const put = (L, kind, from, to) => { if (L[kind].split(from).length !== 2) throw new Error('seasons: three.js changed: ' + from); L[kind] = L[kind].replace(from, () => to); };
const PARS = /* glsl */`
#if defined(SEASON_LEAF) || defined(SEASON_GRASS)
uniform vec4 uSeason; uniform vec2 uFresh;
#endif
#ifdef SEASON_LEAF
varying float vTree; varying vec3 vLeafP;
float leafH(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
#endif
void main() {`;
// which leaves are still there, and their colour. Every tree has its own number (vTree): when it turns, which colour, whether it blossoms
const LEAF = colour => /* glsl */`
#ifdef SEASON_LEAF
{
	float cherry = step(vTree, .34), pink = cherry * uSeason.z, bare = uSeason.x * (1. - pink), twig = 0.;
	#if SEASON_LEAF == 2
	if (bare > .15 + .4 * vTree) discard;
	#elif SEASON_LEAF == 3
	float body = smoothstep(.0, .5, bare); if (body > 0. && vMapUv.y > .34 && leafH(vec3(floor(vMapUv * 46.), vTree * 40.)) < body * .5) diffuseColor.a = 0.;
	#else
	if (leafH(vec3(floor(vMapUv * 5.), vTree * 60.) + floor(vLeafP * 1.7) * 3.1) < bare * 1.02) { // the leaf is gone; fine twigs stay, drawn as a stem with side shoots
		vec2 w = vMapUv - .5; float wide = max(.009, fwidth(w.x) * .55), shoot = fract(w.y * 4.5 + vTree), d = min(abs(w.x + .03 * sin(w.y * 11.)), abs(abs(w.x) - shoot * .24) * .75 + shoot * .006);
		twig = 1.; diffuseColor.a = d < wide && dot(w, w) < .2 ? 1. : 0.;
		#ifdef FEW_TWIGS // the crowns of ultra have many more cards
		if (leafH(floor(vLeafP * 1.3) + vTree * 9.) > .42) diffuseColor.a = 0.;
		#endif
	}
	#endif
	${colour ? /* glsl */`
	float lum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), k = clamp(lum / .075, .25, 2.4), t = fract(vTree * 7.31), turned = smoothstep(vTree * .5, vTree * .5 + .5, uSeason.y);
	#if SEASON_LEAF == 3
	k = clamp(lum / .05, .4, 1.8); turned *= smoothstep(.0, .06, diffuseColor.g - diffuseColor.r); t = fract(t + .0);
	#endif
	vec3 fall = t < .36 ? vec3(.60, .36, .03) : t < .62 ? vec3(.50, .15, .02) : t < .85 ? vec3(.36, .045, .02) : vec3(.24, .13, .04);
	diffuseColor.rgb = mix(diffuseColor.rgb, lum * vec3(1.15, 1.13, .34), uFresh.x * .6 * (1. - turned));
	diffuseColor.rgb = mix(diffuseColor.rgb, fall * k, turned);
	#if SEASON_LEAF == 3
	diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.115, .088, .068) * k, body);
	#endif
	diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .52, .60) * min(1.15, .55 + .4 * k), pink);
	diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .062, .046), twig);` : ''}
}
#endif
#include <alphatest_fragment>`;
const GRASS = /* glsl */`
#ifdef SEASON_GRASS
{
	float gl = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), gk = 1.;
	#if SEASON_GRASS == 2 && defined(USE_COLOR)
	gk = smoothstep(1.05, 1.3, vColor.g / max(vColor.r, .001));
	#endif
	diffuseColor.rgb = mix(diffuseColor.rgb, gl * vec3(.95, 1.09, .30), uFresh.x * .45 * gk);
	diffuseColor.rgb = mix(diffuseColor.rgb, gl * vec3(1.95, 1.42, .80), uSeason.w * .85 * gk);
}
#endif`;
for (const [name, colour] of [['physical', true], ['depth', false]]) {
	const L = THREE.ShaderLib[name]; L.uniforms.uSeason = { value: LOOK }; L.uniforms.uFresh = { value: FRESH };
	put(L, 'vertexShader', 'void main() {', '#ifdef SEASON_LEAF\nvarying float vTree; varying vec3 vLeafP;\n#endif\nvoid main() {');
	put(L, 'vertexShader', '#include <begin_vertex>', /* glsl */`#include <begin_vertex>
	#ifdef SEASON_LEAF
	vLeafP = position; vTree = .5;
	#ifdef USE_INSTANCING
	{ vec2 q = fract(instanceMatrix[3].xz * vec2(.1031, .1130)); q += dot(q, q.yx + 33.33); vTree = fract((q.x + q.y) * q.x); }
	#endif
	#endif`);
	put(L, 'fragmentShader', 'void main() {', PARS); put(L, 'fragmentShader', '#include <alphatest_fragment>', LEAF(colour) + (colour ? GRASS : ''));
}
export const takesPart = (m, kind, n) => { (m.defines ||= {})['SEASON_' + kind] = n; return m; };
// shadows of leaves: without this a bare tree would still throw the shadow of a full crown
const depths = {};
export const leafDepth = m => { const n = m.defines?.SEASON_LEAF; return n ? depths[n] ||= takesPart(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'LEAF', n) : undefined; };

// c: { S, shared }. Online an admin can pick a season for everybody (shared.js), alone it is S.season; otherwise it follows the date
export function createSeasons(c) {
	const { S, shared } = c; let first = true;
	const picked = () => { const k = shared.on ? shared.season : S.season; return Object.hasOwn(SEASONS, k || '') ? k : null; };
	const at = () => { const k = picked(); return k ? SEASONS[k].x : yearPart(); }, id = () => picked() || seasonOf(today().m);
	return {
		id, picked, at, look: LOOK, get info() { return SEASONS[id()]; },
		pick(k) { if (!shared.on) S.season = k || undefined; else shared.setSeason(k || undefined); },
		// how much higher (summer) or lower (winter) the sun stands: longer and shorter days
		get tilt() { return .2 * Math.cos((at() - 5.7) / 12 * Math.PI * 2); },
		update(dt) { const q = lookAt(at()), f = first || !dt ? 1 : 1 - Math.exp(-dt / 1.5); first = false; [q.bare, q.autumn, q.blossom, q.straw].forEach((v, i) => { LOOK[i] += (v - LOOK[i]) * f; }); FRESH[0] += (q.fresh - FRESH[0]) * f; },
	};
}
