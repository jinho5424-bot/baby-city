// Reads notes/<version>.md (one file per release, so parallel releases never conflict), newest first.
// File format: "# release name", then the date (YYYY-MM-DD), then "- " lines written for players in Korean.
import fs from 'fs';

export function readNotes(dir = 'notes') {
	return fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
		const v = f.slice(0, -3), lines = fs.readFileSync(`${dir}/${f}`, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
		const name = lines[0]?.match(/^# (.+)/)?.[1], date = lines[1], items = lines.slice(2).map(l => l.match(/^- (.+)/)?.[1]);
		if (!/^\d+\.\d+\.\d+$/.test(v) || !name || !/^\d{4}-\d\d-\d\d$/.test(date) || !items.length || items.includes(undefined))
			throw new Error(`notes/${f}: expected "# name", a YYYY-MM-DD date, then one "- change" per line`);
		return { v, name, date, items };
	}).sort((a, b) => {
		const x = a.v.split('.').map(Number), y = b.v.split('.').map(Number);
		return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
	});
}

// every release must come with a patch note whose version and name match GAME_VERSION
export function checkNotes(notes, gameVersion) {
	if (notes.some(n => `v${n.v} 「${n.name}」` === gameVersion)) return;
	const v = gameVersion.match(/^v(\S+)/)?.[1];
	throw new Error(`No patch note for ${gameVersion}. Write source/notes/${v}.md with the same version and name.`);
}
