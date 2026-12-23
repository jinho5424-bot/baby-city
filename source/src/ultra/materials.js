// Ultra: how each kind of material treats light, beyond what roughness and metalness already say.
//  cloth    a soft sheen at grazing angles (velvet, linen, felt, carpet)  |  leather  a fainter sheen
//  coat     a clear varnish or glaze over the surface: a second, sharp reflection (varnished wood, lacquer, glazed tile, ceramic)
//  marble   light creeps past the shadow line, as in stone, wax and porcelain
//  thin     light shines through from behind: awnings, umbrellas, sheer curtains, lamp shades, leaf cards
//  glass    the glass grows more mirror-like and less see-through towards a slant (Fresnel)
// Materials are sorted by their name where one is known (roomkit.js names its own; models carry theirs), otherwise by how they are
// set up. People's skin, car paint, trees and buildings have their own treatment and are left alone. A few multiplications per light:
// cheap enough for phones.
import * as THREE from 'three';

const KIT = { cloth: 'cloth', blue: 'cloth', red: 'cloth', dye: 'cloth', felt: 'cloth', leather: 'leather', wood: 'coat', dark: 'coat', pale: 'coat', white: 'coat', gloss: 'coat', black: 'coat', tiles: 'coat', marble: 'marble', sheer: 'thin', glass: 'glass', water: 'glass' };
const NAMED = [
	[/leather|suede/i, 'leather'],
	[/fabric|textile|cloth|linen|velvet|wool|cotton|denim|felt|carpet|rug|curtain|cushion|pillow|towel|blanket|sofa|couch|upholster/i, 'cloth'],
	[/marble|wax|soap|candle|porcelain|jade|alabaster/i, 'marble'],
	[/varnish|lacquer|piano|polished|ceramic|enamel|glaze/i, 'coat'],
	[/glass|window|windshield|lens/i, 'glass'],
	[/awning|umbrella|parasol|curtain|lampshade|flag|banner|paper|tent|canvas|sail|^leaf$|^fir$|^oak$/i, 'thin'],
];
export function kindOf(m) {
	if (!m || !m.isMeshStandardMaterial || m.isShaderMaterial || m.userData.noMatFx) return null;
	if (Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') || Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey')) return null; // has its own shader work
	if (m.clearcoat >= .9 && !m.transparent) return null; // car paint (index.js)
	const kit = /^kit:(.+)$/.exec(m.name || '');
	if (kit) return KIT[kit[1]] || null;
	if (m.transparent && m.opacity < .95 && m.roughness <= .35) return 'glass';
	if (m.name) for (const [re, k] of NAMED) if (re.test(m.name)) return k === 'glass' && !m.transparent ? 'coat' : k === 'thin' && m.side !== THREE.DoubleSide ? null : k;
	if (m.side === THREE.DoubleSide && !m.transparent && m.metalness < .4 && m.alphaTest > 0) return 'thin'; // cut-out cards: leaves and the like
	return null;
}

const HOOK = body => /* glsl */`
#undef RE_Direct
void RE_Direct_Mat(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
	float nl = dot(geometryNormal, directLight.direction), nv = saturate(dot(geometryNormal, geometryViewDir));
	${body}
}
#define RE_Direct RE_Direct_Mat
`;
const LOBE = /* glsl */`
	vec3 ch = normalize(directLight.direction + geometryViewDir); float cnh = saturate(dot(geometryNormal, ch)), ca = .014, cd = ca * ca / (PI * pow(cnh * cnh * (ca * ca - 1.) + 1., 2.)), cF = .04 + .96 * pow(1. - saturate(dot(ch, geometryViewDir)), 5.);
	reflectedLight.directSpecular += saturate(nl) * directLight.color * min(cd, 60.) * cF * .25;`; // a second, sharp highlight off the clear layer
const BODY = {
	cloth: `reflectedLight.directSpecular += saturate(nl + .2) * directLight.color * material.diffuseColor * pow(1. - nv, 4.) * .55; // fibres standing up catch the light at the edge
		reflectedLight.directDiffuse += (saturate((nl + .25) / 1.25) - saturate(nl)) * directLight.color * BRDF_Lambert(material.diffuseColor) * .5;`,
	leather: `reflectedLight.directSpecular += saturate(nl) * directLight.color * material.diffuseColor * pow(1. - nv, 4.) * .2;`,
	coat: LOBE,
	marble: `reflectedLight.directDiffuse += (saturate((nl + .35) / 1.35) - saturate(nl)) * directLight.color * BRDF_Lambert(material.diffuseColor) * .65;` + LOBE,
	thin: `reflectedLight.directDiffuse += saturate(-nl) * directLight.color * BRDF_Lambert(material.diffuseColor) * THIN_T; // through the sheet from the other side`,
	glass: LOBE,
};
// the clear layer also mirrors its surroundings
const COAT_ENV = /* glsl */`
	#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	{ float cv = saturate(dot(normal, normalize(vViewPosition))); reflectedLight.indirectSpecular += getIBLRadiance(normalize(vViewPosition), normal, .1) * (.04 + .96 * pow(1. - cv, 5.)) * .9; }
	#endif`;

export const matFx = kind => s => {
	s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + (kind === 'thin' ? '#define THIN_T .4\n' : '') + HOOK(BODY[kind]));
	if (kind === 'coat' || kind === 'marble') s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + COAT_ENV);
	if (kind === 'glass') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
		{ float F = .04 + .96 * pow(1. - saturate(abs(dot(normalize(vViewPosition), normal))), 5.); gl_FragColor.a = mix(gl_FragColor.a, 1., F * .85); } // at a slant glass hides what is behind it`);
};

// look through what is in the scene for materials not yet given their behaviour
export function sweepMaterials(scene, patch, has, seen) { // seen: a WeakSet kept for as long as ultra stays on
	scene.traverse(o => {
		if (!o.isMesh || o.isSkinnedMesh || o.userData.skip) return;
		for (const m of [].concat(o.material)) {
			if (!m || seen.has(m) || has(m)) continue;
			seen.add(m); const k = kindOf(m); if (!k) continue;
			patch(m, 'mat-' + k, matFx(k));
		}
	});
}
