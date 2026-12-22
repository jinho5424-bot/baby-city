import * as esbuild from 'esbuild';
import fs from 'fs';
import { threePatch } from './three-patch.mjs';
import { createHash } from 'crypto';
import { readNotes, checkNotes } from './notes.mjs';
const ver = fs.readFileSync('src/main.js', 'utf8').match(/const GAME_VERSION = '([^']+)'/)[1];
const notes = readNotes();
checkNotes(notes, ver);
// every asset with a hash of its content, for the saved offline copy (src/offline.js)
const files = {};
for (const f of fs.readdirSync('../assets', { recursive: true }).map(f => 'assets/' + f.replaceAll('\\', '/')).sort()) {
	if (f.endsWith('.md') || !fs.statSync('../' + f).isFile()) continue;
	const b = fs.readFileSync('../' + f);
	files[f] = [createHash('sha256').update(b).digest('hex').slice(0, 10), b.length];
}
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, plugins: [threePatch], format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none', define: { ASSET_FILES: JSON.stringify(files), PATCH_NOTES: JSON.stringify(notes) } });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = fs.readFileSync('src/template.html', 'utf8').replace('/*BUNDLE*/', () => js);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
fs.writeFileSync('dist/version.json', JSON.stringify({ version: ver }) + '\n');
fs.copyFileSync('src/sw.js', 'dist/sw.js');
console.log('ok', (html.length / 1024).toFixed(0) + 'KB');
