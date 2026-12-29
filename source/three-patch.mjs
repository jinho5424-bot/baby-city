// Small edits to three.js while bundling. Each one must match exactly once, so an update of three.js cannot silently undo them.
//
// Sun shadows: three.js reads the soft shadow of a pixel with 16 texture reads and compares them in the shader. Here the
// shadow map also gets a depth texture that the graphics chip compares and blends by itself, so 4 reads give the same
// 16-sample result (see softShadow in src/post.js). The packed colour version stays available as shadow.map.texture.
import fs from 'fs';

const EDITS = [
	["const shadowMap = ( light.shadow && light.shadow.map ) ? light.shadow.map.texture : null;",
		"const shadowMap = ( light.shadow && light.shadow.map ) ? ( light.shadow.map.depthTexture || light.shadow.map.texture ) : null;"],
	["shadow.map.texture.name = light.name + '.shadowMap';",
		`shadow.map.texture.name = light.name + '.shadowMap';
				if ( light.isDirectionalLight && this.type === PCFSoftShadowMap ) {
					const depth = shadow.map.depthTexture = new DepthTexture( _shadowMapSize.x, _shadowMapSize.y );
					depth.compareFunction = LessEqualCompare; depth.minFilter = depth.magFilter = LinearFilter;
				}`],
	["textures.setTexture2D( v[ i ] || emptyTexture, units[ i ] );",
		"textures.setTexture2D( v[ i ] || ( this.type === 0x8b62 ? emptyShadowTexture : emptyTexture ), units[ i ] );"],
	// Lamps, trees and cars drawn many at a time share one shape between many InstancedMeshes. three.js keeps what it told the graphics chip about
	// a shape only for the last mesh that used it, so every one of them was told again in every picture. Here each mesh keeps its own.
	["const state = getBindingState( geometry, program, material );", "const state = getBindingState( geometry, program, material, object );"],
	["function getBindingState( geometry, program, material ) {", "const MANY = Symbol();\n\tfunction getBindingState( geometry, program, material, object ) {"],
	["let state = stateMap[ wireframe ];",
		`if ( object !== undefined && object.isInstancedMesh === true && ! wireframe ) {
			const many = stateMap[ MANY ] ??= new WeakMap(); let own = many.get( object ); // goes with the shape, the program or the mesh, whichever is thrown away first
			if ( own === undefined ) {
				many.set( object, own = createBindingState( createVertexArrayObject() ) );
				const gone = () => { object.removeEventListener( 'dispose', gone ); if ( many.get( object ) === own ) { many.delete( object ); if ( currentState === own ) reset(); deleteVertexArrayObject( own.object ); } };
				object.addEventListener( 'dispose', gone );
			}
			return own;
		}
		let state = stateMap[ wireframe ];`],
	// a material thrown away while it is still being prepared (a room left at once) has no program any more
	["if ( program.isReady() ) {", "if ( ! program || program.isReady() ) {"],
];
export const threePatch = {
	name: 'three-patch',
	setup(build) {
		build.onLoad({ filter: /three[\\/]build[\\/]three\.module\.js$/ }, a => {
			let s = fs.readFileSync(a.path, 'utf8');
			for (const [from, to] of EDITS) {
				if (s.split(from).length !== 2) throw new Error('three-patch: three.js changed: ' + from);
				s = s.replace(from, () => to);
			}
			return { contents: s, loader: 'js' };
		});
	},
};
