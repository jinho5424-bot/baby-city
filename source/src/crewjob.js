// Jobs played together with the online crew. Every client keeps its own city, police and vault, so nothing is simulated twice: the players of
// one job only tell each other what they reached (a step, an opened vault, the end) and how many stars they have.
//   taking a job from the broker, or breaking open a vault, asks the crew on the same server; whoever says yes plays the same job
//   whoever finishes first finishes it for all; everybody gets the full pay and BONUS more for each other player. Someone who dies or leaves drops out alone
//   stars: the highest number counts for everyone in it, and they go out only when nobody of them is seen any more
export const BONUS = .25, MOST = 4; // extra pay for each other player; players in one job
const ASK = 60, LATE = 240, WAIT = 120, BEAT = 5, GONE = 16; // seconds: a question stays, a running job can be joined, the longest wait for the others' police, sign of life, believed dead
const uid = () => Math.random().toString(36).slice(2, 10), num = (v, a, b) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : a, str = (v, n) => String(v ?? '').replace(/[<>&"'`]/g, '').slice(0, n); // names and places come from other players and end up on the screen

export function createCrewJob(c) {
	// c: { online, S, game, toast, chat(line), sfx(f), crew(remote), bankOf(title), titleOf(id), begin(spec), why(), finish(), fail(text), addWanted(n), openVault(bank), goTo(x, z), render() }
	const { online, S, game } = c;
	let J = null, asks = new Map(), quiet = false, lastW = 0, beat = 0, sig = '', heldAt = 0; // J: { jid, m: Map(id -> { name, t, w, ok }), k, b, at }
	const me = () => online.id, send = m => online.emit({ ...m, cid: S.crew.id }), mates = () => S.crew && online.on ? online.remotes().filter(c.crew) : [];
	const others = () => J ? J.m.size : 0, names = () => [...J.m.values()].map(q => q.name).join(', ');
	const add = (id, name) => { if (J && id !== me() && (J.m.has(id) || J.m.size < MOST - 1)) { const q = J.m.get(id) || { w: 0, ok: false }; q.name = str(name, 16); q.t = game.time; J.m.set(id, q); return true; } return false; };
	const fresh = (jid, k, b) => { J = { jid, k, b, m: new Map(), at: game.time }; sig = ''; heldAt = 0; lastW = 0; };

	// ---------------------------------------------------------------- asking and answering
	function offer(k, h, bank) {
		if (quiet || !mates().length) return; if (J) leave(true);
		fresh(uid(), k, bank?.title || null); send({ t: 'job', ...pub() }); c.toast(`🤝 크루원 ${mates().length}명에게 알렸어요 · 수락하면 같이 해요`); c.render();
		if (h) h.shared = J.jid;
	}
	const pub = () => ({ jid: J.jid, k: J.k, b: J.b });
	const started = h => offer(h.big ? 'big' : h.id, h, h.bank); // the broker gave a job
	const robbed = b => { if (game.heist?.bank === b || J && others()) return; offer('vault', null, b); }; // a vault without a job
	function asked(m) {
		const what = m.k === 'vault' ? `${str(m.b, 20)} 금고를 털고 있어요` : `「${c.titleOf(m.k)}」 의뢰를 받았어요`;
		asks.set(m.jid, { jid: m.jid, k: m.k, b: m.b ? str(m.b, 20) : null, by: str(m.n, 16), from: m.i, t: game.time, text: `🤝 ${str(m.n, 16)}님이 ${what}` }); c.chat(asks.get(m.jid).text + ' · 온라인 창에서도 참가할 수 있어요'); c.sfx(880); c.render();
	}
	const open = () => { for (const [k, a] of asks) if (game.time - a.t > LATE || game.time < a.t || !online.remotes().some(r => r.id === a.from)) asks.delete(k); return [...asks.values()]; };
	const question = () => J && others() ? null : open().find(a => !a.seen && game.time - a.t < ASK) || null;
	function answer(jid, yes) {
		const a = asks.get(jid); if (!a) return; a.seen = true; if (!yes) { c.render(); return; }
		const why = c.why(); if (why) { c.toast(why); a.seen = false; a.t -= ASK; c.render(); return; }
		const bank = a.b ? c.bankOf(a.b) : null; if (a.b && !bank) { c.toast('두 사람의 게임 버전이 달라요 · 새로고침해 주세요'); return; }
		if (J) leave(true); asks.delete(jid); fresh(jid, a.k, a.b); add(a.from, a.by); send({ t: 'jobin', jid });
		if (a.k === 'vault') { c.refill(bank); c.goTo(bank.door.x, bank.door.z); c.toast(`🤝 ${a.by}님을 도우러 가요 · ${a.b}을 지도에 표시했어요`); }
		else { quiet = true; try { const h = c.begin(a.k, bank); if (h) h.shared = jid; } finally { quiet = false; } }
		c.render();
	}
	function leave(silent) { if (!J) return; send({ t: 'jobout', jid: J.jid, car: !!game.heist?.carry }); const h = game.heist; if (h) { h.shared = null; h.follow = null; } J = null; if (!silent) c.toast('🤝 함께 하는 의뢰에서 나왔어요'); c.render(); }

	// ---------------------------------------------------------------- what the job itself reports (startHeist, updateHeist, endHeist, vault.js)
	const mine = h => J && h && h.shared === J.jid && others() > 0;
	const pay = h => mine(h) ? 1 + BONUS * others() : 1;
	function ended(h, ok, alone) { // alone: only this player is out
		if (quiet || !mine(h)) return; send({ t: 'jobend', jid: J.jid, ok: !!ok, alone: !!alone, car: !!h.carry }); if (alone) { J = null; c.render(); } else J.over = true;
	}
	function opened(b) { if (J && others() && J.b === b.title && !quiet) send({ t: 'jobopen', jid: J.jid, b: b.title }); }
	// a shared job moved on here: the others go on from there. Loads and stolen cars exist only in one city, so the rest follow the one who has it
	function report(h) {
		if (!h.step || h.follow) return; const s = h.step + '|' + Math.round(h.target.x) + '|' + Math.round(h.target.z); if (s === sig) return; sig = s;
		const own = h.step === 1 && (h.id === 'smuggle' || h.id === 'carjack'); h.carry = own; if (h.id === 'armored' || h.id === 'jewel' || h.step === 9 || own) send({ t: 'jobstep', jid: J.jid, s: h.step, x: Math.round(h.target.x), z: Math.round(h.target.z), own });
	}
	function step(m) {
		const h = game.heist; if (!mine(h) || h.carry) return; const s = num(m.s, 0, 9), who = str(m.n, 16); if (s <= h.step && !m.own) return;
		if (h.bank) return; // each player still wants to empty the vault: jobopen says what to do
		h.step = s; h.target = h.target.clone().set(num(m.x, -34000, 5000), 0, num(m.z, -33000, 13000)); h.follow = m.own ? m.i : null;
		h.goal = m.own ? `${who}님이 옮기고 있어요 · 경찰을 막고 표시된 곳까지 지켜 주세요` : s === 9 ? '아지트(보라색 표시)로 돌아오세요' : '흩어진 돈가방을 주우세요'; sig = h.step + '|' + Math.round(h.target.x) + '|' + Math.round(h.target.z);
		c.toast(m.own ? `🤝 ${who}님이 확보했어요 · 같이 지켜 주세요` : `🤝 ${who}님이 해냈어요 · 아지트로!`);
	}
	function unfollow(id) { const h = game.heist; if (h?.follow && h.follow === id) { const d = c.again(h); h.follow = null; h.step = 0; sig = ''; if (d) c.toast('🤝 옮기던 크루원이 빠졌어요 · 다시 확보하세요'); } }

	// ---------------------------------------------------------------- network
	function onEvent(m) {
		if (typeof m.t !== 'string' || !m.t.startsWith('job')) return false;
		const r = online.remotes().find(r => r.id === m.i); if (!S.crew || m.cid !== S.crew.id || !r || !c.crew(r)) return true;
		if (m.t === 'job') { if (typeof m.jid === 'string' && m.jid.length < 16 && (m.k === 'vault' || c.titleOf(m.k))) asked(m); return true; }
		if (!J || m.jid !== J.jid) return true;
		if (m.t === 'jobin') { if (add(m.i, m.n)) { c.toast(`🤝 ${str(m.n, 16)}님이 함께해요 · 보수 +${Math.round(BONUS * others() * 100)}%`); c.sfx(990); send({ t: 'jobhi', jid: J.jid, w: game.wanted }); sig = ''; if (game.heist?.carry) { sig = '-'; report(game.heist); } } else send({ t: 'jobfull', jid: J.jid, to: m.i }); c.render(); return true; }
		if (m.t === 'jobfull') { if (m.to === me()) { c.toast('🤝 이미 네 명이 하고 있어요'); J = null; if (game.heist) game.heist.shared = null; c.render(); } return true; }
		if (!add(m.i, m.n)) return true; const q = J.m.get(m.i);
		if (m.t === 'jobhi' || m.t === 'jobw') { if (m.w != null) { const had = q.w; q.w = num(m.w, 0, 6); q.ok = !!m.ok; if (q.w > had) raise(q.w, m.n); } }
		else if (m.t === 'jobstep') step(m);
		else if (m.t === 'jobopen') { const b = c.bankOf(str(m.b, 20)); if (b && b.title === J.b) { quiet = true; try { c.openVault(b); } finally { quiet = false; } const h = game.heist; if (h?.bank === b && !h.cracked) { h.open = true; h.goal = '금고가 열렸어요 · 들어가서 같이 챙기세요'; } c.toast(`🤝 ${str(m.n, 16)}님이 금고를 열었어요 · 내 몫도 챙기세요`); } }
		else if (m.t === 'jobend') { if (m.alone) { J.m.delete(m.i); c.chat(`🤝 ${str(m.n, 16)}님이 쓰러져서 빠졌어요`); unfollow(m.i); } else { const h = game.heist; J.over = true; if (h && h.shared === J.jid) { quiet = true; try { if (m.ok) { c.toast(`🤝 ${str(m.n, 16)}님 덕분에 모두 성공!`); c.finish(); } else c.fail('함께 하던 의뢰 실패'); } finally { quiet = false; } } } c.render(); }
		else if (m.t === 'jobout') { J.m.delete(m.i); c.chat(`🤝 ${str(m.n, 16)}님이 의뢰에서 나갔어요`); unfollow(m.i); c.render(); }
		return true;
	}

	// ---------------------------------------------------------------- stars
	function raise(w, who) { if (w <= game.wanted || w <= 0) return; const had = game.wanted; c.addWanted(w - game.wanted); if (game.wanted > had) c.toast(`${'★'.repeat(game.wanted)} ${str(who, 16)}님과 함께 쫓겨요`); }
	// the police here have lost the player: true = keep looking busy, somebody of the group is still chased
	function hold() {
		if (!J || !others()) return false; const now = game.time; if (!heldAt) { heldAt = now; tell(true); }
		const busy = [...J.m.values()].filter(q => q.w > 0 && !q.ok); if (!busy.length || now - heldAt > WAIT) { heldAt = 0; return false; } J.waits = busy[0].name; return true;
	}
	const tell = ok => { lastW = game.wanted; beat = BEAT; send({ t: 'jobw', jid: J.jid, w: game.wanted, ok: !!ok }); };
	function update(dt) {
		c.banner(question());
		for (const a of open()) if (!a.seen && game.time - a.t >= ASK) a.seen = true;
		if (!J) return; if (!online.on || !S.crew) { J = null; if (game.heist) game.heist.shared = game.heist.follow = null; return; }
		for (const [id, q] of J.m) if (game.time - q.t > GONE || !online.remotes().some(r => r.id === id)) { J.m.delete(id); c.chat(`🤝 ${q.name}님과 연결이 끊겼어요`); unfollow(id); c.render(); }
		const h = game.heist; if (mine(h)) { report(h); if (h.open && !h.cracked && game.inside?.of === h.bank) h.cracked = true; }
		if (!others()) { if (!h && game.time - J.at > LATE || J.over) J = null; return; }
		if (heldAt && (game.escape || 0) < .98) { heldAt = 0; tell(false); } // seen again
		if (game.wanted !== lastW) tell(false); else if ((beat -= dt) <= 0) tell(!!heldAt);
		if (!game.wanted && !(h && h.shared === J.jid) && ![...J.m.values()].some(q => q.w > 0) && game.time - J.at > 20 && (J.over || J.k !== 'vault' || game.time - J.at > LATE)) { J = null; c.render(); } // over, and nobody is chased any more
	}
	return {
		started, robbed, opened, ended, pay, onEvent, update, hold, answer, leave, question, asks: open, get job() { return J; }, get waiting() { return heldAt && J?.waits || ''; },
		line: () => J && others() ? `🤝 ${names()}님과 함께` : '', offline() { J = null; asks.clear(); if (game.heist) game.heist.shared = game.heist.follow = null; },
	};
}
