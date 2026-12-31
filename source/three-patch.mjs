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
	// The game puts up thousands of plain boxes when it starts. One made the long way serves as the pattern for all the others
	["buildPlane( 'z', 'y', 'x', - 1, - 1, depth, height, width, depthSegments, heightSegments, 0 ); // px",
		`if ( widthSegments === 1 && heightSegments === 1 && depthSegments === 1 && width > 0 && height > 0 && depth > 0 ) {
			if ( BOX1 === undefined ) { BOX1 = null; const { index, attributes: a } = new BoxGeometry(); BOX1 = [ index.array, a.position.array, a.normal.array, a.uv.array ]; }
			if ( BOX1 !== null ) {
				const p = new Float32Array( BOX1[ 1 ] ); for ( let i = 0; i < 72; i += 3 ) { p[ i ] *= width; p[ i + 1 ] *= height; p[ i + 2 ] *= depth; }
				this.setIndex( new BufferAttribute( new Uint16Array( BOX1[ 0 ] ), 1 ) ); this.setAttribute( 'position', new BufferAttribute( p, 3 ) ); this.setAttribute( 'normal', new BufferAttribute( new Float32Array( BOX1[ 2 ] ), 3 ) ); this.setAttribute( 'uv', new BufferAttribute( new Float32Array( BOX1[ 3 ] ), 2 ) );
				for ( let k = 0; k < 6; k ++ ) this.addGroup( k * 6, 6, k );
				return;
			}
		}
		buildPlane( 'z', 'y', 'x', - 1, - 1, depth, height, width, depthSegments, heightSegments, 0 ); // px`],
	["class BoxGeometry extends BufferGeometry {", "let BOX1;\nclass BoxGeometry extends BufferGeometry {"],
	// On phones a shape that has reached the graphics chip need not lie in the page's memory as well (lean() in src/stow.js). Whoever
	// still asks for its numbers gets them back from the chip, and they are fetched before the chip lets go of them.
	["gl.bufferData( bufferType, array, usage );\n\n\t\tattribute.onUploadCallback();", "gl.bufferData( bufferType, array, usage );\n\n\t\tattribute.onUploadCallback();\n\t\tif ( attribute.lean !== undefined ) attribute.lean( gl, buffer );"],
	["const data = buffers.get( attribute );\n\n\t\tif ( data ) {\n\n\t\t\tgl.deleteBuffer( data.buffer );", "const data = buffers.get( attribute );\n\n\t\tif ( data ) {\n\n\t\t\tif ( attribute.lean !== undefined ) attribute.array;\n\t\t\tgl.deleteBuffer( data.buffer );"],
	// roughly how much lies on the graphics chip, for the note a phone keeps (src/blackbox.js)
	["size: size\n\t\t};", "size: ( CHIP.shapes += size, size )\n\t\t};"],
	["gl.deleteBuffer( data.buffer );", "gl.deleteBuffer( data.buffer ); CHIP.shapes -= data.size;"],
	["function WebGLAttributes( gl ) {", "const CHIP = globalThis.eungaeChip = { shapes: 0, pictures: 0 };\nfunction WebGLAttributes( gl ) {"],
	["const forceUpload = initTexture( textureProperties, texture );\n\t\tconst source = texture.source;\n\n\t\tstate.bindTexture( textureType,", "const forceUpload = initTexture( textureProperties, texture );\n\t\tconst source = texture.source;\n\t\tif ( forceUpload && textureProperties.__webglTexture ) { const i = source.data, n = ( i?.width || 0 ) * ( i?.height || 0 ) * ( texture.type === FloatType ? 16 : 4 ) * ( texture.generateMipmaps ? 1.33 : 1 ); CHIP.pictures += n - ( textureProperties.__webglTexture.bytes || 0 ); textureProperties.__webglTexture.bytes = n; }\n\n\t\tstate.bindTexture( textureType,"],
	["_gl.deleteTexture( textureProperties.__webglTexture );\n\n\t\tconst source = texture.source;", "CHIP.pictures -= textureProperties.__webglTexture.bytes || 0; _gl.deleteTexture( textureProperties.__webglTexture );\n\n\t\tconst source = texture.source;"],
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
