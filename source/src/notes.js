// patch notes window (start screen + menu); entries come from source/notes/*.md at build time
const NOTES = PATCH_NOTES;
const SEEN_KEY = 'eungae-notes-seen';
const $ = id => document.getElementById(id);

// returning: this browser has played before, so an unread version means the game was updated
export function initNotes(gameVersion, returning) {
	const buttons = document.querySelectorAll('.notesBtn');
	let seen = null;
	try { seen = localStorage.getItem(SEEN_KEY); } catch { }

	const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
	function build() {
		for (const n of NOTES) {
			const box = el('section', 'note'), head = el('div', 'noteHead'), ul = el('ul');
			head.append(el('b', '', `v${n.v} 「${n.name}」`));
			if (`v${n.v} 「${n.name}」` === gameVersion) { box.classList.add('now'); head.append(el('span', 'noteNow', '지금 버전')); }
			head.append(el('time', '', n.date.replaceAll('-', '.')));
			for (const t of n.items) ul.append(el('li', '', t));
			box.append(head, ul); $('notesList').append(box);
		}
	}
	function open() {
		if (!$('notesList').childElementCount) build();
		$('notes').hidden = false; $('notesPanel').scrollTop = 0;
		try { localStorage.setItem(SEEN_KEY, gameVersion); } catch { }
	}
	const close = () => { $('notes').hidden = true; };
	buttons.forEach(b => { b.onclick = open; });
	$('notesX').onclick = $('notesClose').onclick = close;
	$('notes').onclick = e => { if (e.target === $('notes')) close(); };
	// the game's own key handling must not react while this window is on top of the menu
	addEventListener('keydown', e => {
		if ($('notes').hidden) return;
		e.stopImmediatePropagation();
		if (e.code === 'Escape') { e.preventDefault(); close(); }
	}, true);
	if (seen === gameVersion) return;
	if (returning) open(); // first launch after an update
	else try { localStorage.setItem(SEEN_KEY, gameVersion); } catch { } // new player: nothing is "new" yet
}
