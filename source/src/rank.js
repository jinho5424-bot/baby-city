// 리더보드. There is no server: every browser keeps its own record as one retained, encrypted message on <room>/r/<browser id>,
// so the table also lists people who are not playing now. Everyone keeps a copy and puts back entries the public broker forgot.
// The numbers are what each player's own browser says. Admins, who can give themselves anything, are on no board: nobody's table lists them,
// and what they send carries no numbers, so an older version that is still open has nothing to rank either. Their own counts stay in their save.
const KEY = 'eungaecity_rank', MAX = 200, KEEP = 90 * 864e5, EVERY = 15e3, PID = /^[a-z0-9]{8,32}$/;
const num = v => Number.isFinite(+v) ? Math.min(1e13, Math.max(0, Math.floor(+v))) : 0;

// c: { online, S, fmt, worth() total wealth, open(), close(), save() }
export function createRank(c) {
	const { online, S, fmt } = c, st = S.score ||= {};
	for (const k of ['npc', 'pvp', 'pd', 'race']) st[k] ||= 0;
	const n0 = n => n.toLocaleString('en-US');
	const TABS = [
		{ k: 'w', name: '💰 돈', sub: '현금, 저축, 주식, 차, 집, 사업체, 비행기를 모두 더한 재산이에요.', show: r => fmt(r.w), small: r => `현금 ${fmt(r.m)}` },
		{ k: 'pk', name: '⚔️ 플레이어 킬', sub: '온라인에서 다른 플레이어를 쓰러뜨린 수예요.', show: r => n0(r.pk) + '킬', small: r => n0(r.pd) + '데스' },
		{ k: 'nk', name: '🔫 NPC 킬', sub: '시민, 갱단, 경찰을 쓰러뜨린 수예요.', show: r => n0(r.nk) + '킬' },
		{ k: 'b', name: '🎯 현상금', sub: '수배범을 잡은 수예요.', show: r => n0(r.b) + '명' },
		{ k: 'rc', name: '🏁 레이스', sub: '둘 이상 달린 레이스에서 1등한 수예요.', show: r => n0(r.rc) + '승' },
	];
	const FIELDS = ['w', 'm', 'pk', 'pd', 'nk', 'b', 'rc'];

	const all = new Map(); // browser id -> record
	let served = new Map(), tab = 'w', lastSent = '', sentAt = -1e9, drawn = '';
	const clean = m => { const r = { n: String(m.n || '???').slice(0, 12), t: +m.t, ad: m.ad ? 1 : 0 }; for (const k of FIELDS) r[k] = num(m[k]); return r; };
	const fits = (u, m) => PID.test(u) && m && Number.isFinite(m.t) && m.t < Date.now() + 864e5 && m.t > Date.now() - KEEP;
	try { for (const [u, m] of Object.entries(JSON.parse(localStorage.getItem(KEY)) || {})) if (fits(u, m)) all.set(u, clean(m)); } catch { }
	const store = () => {
		if (all.size > MAX) for (const [u] of [...all].sort((a, b) => a[1].t - b[1].t).slice(0, all.size - MAX)) all.delete(u);
		try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(all))); } catch { }
	};
	const mine = () => clean({ n: online.name || S.onlineName || '나', w: c.worth(), m: c.cash(), pk: st.pvp, pd: st.pd, nk: st.npc, b: S.bountyWins, rc: st.race, ad: S.admin, t: Date.now() });

	function publish() {
		if (!online.on) return;
		const m = mine(); if (m.ad) for (const k of FIELDS) m[k] = 0;
		const { t, ...rest } = m, now = JSON.stringify(rest);
		if (now === lastSent || performance.now() - sentAt < EVERY) return;
		lastSent = now; sentAt = performance.now();
		m.t = Math.max(t, (all.get(online.pid)?.t || 0) + 1);
		all.set(online.pid, m); store(); online.putRank(online.pid, m);
	}
	function onRank(u, m) {
		if (!fits(u, m)) return;
		served.set(u, m.t);
		if (u === online.pid || all.get(u)?.t >= m.t) return;
		all.set(u, clean(m)); storeSoon ||= setTimeout(() => { storeSoon = 0; store(); }, 2000);
	}
	let storeSoon = 0, backT = 0;
	function onStatus(s) {
		clearTimeout(backT); if (s !== 'on') return;
		lastSent = ''; sentAt = -1e9; publish();
		// a random wait, so that not everyone answers at once
		backT = setTimeout(() => { for (const [u, m] of all) if (u !== online.pid && !((served.get(u) || 0) >= m.t)) online.putRank(u, m); }, 5000 + Math.random() * 5000);
	}

	// ---------------------------------------------------------------- window
	const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
	const $ = id => document.getElementById(id);
	function table() {
		const T = TABS.find(t => t.k === tab), here = new Set(online.on ? online.remotes().map(r => online.pidOf(r)) : []);
		const boss = new Set(online.on ? online.remotes().filter(r => r.s?.ad).map(r => online.pidOf(r)) : []); // admin now, whatever his last record says
		const rows = [...all].filter(([u, r]) => u !== online.pid && !r.ad && !boss.has(u) && !online.isBanned(u)).map(([u, r]) => ({ ...r, on: here.has(u) }));
		const me = { ...mine(), me: true, on: online.on };
		if (!me.ad) rows.push(me); rows.sort((a, b) => b[T.k] - a[T.k] || a.t - b.t);
		let place = 0; rows.forEach((r, i) => { if (!i || r[T.k] < rows[i - 1][T.k]) place = i + 1; r.p = place; }); // equal scores share a place
		return { T, rows, me };
	}
	const row = (T, r) => {
		const d = el('div', 'rkRow' + (r.me ? ' rkMine' : '') + (r.p < 4 && r[T.k] ? ' rkTop' : '')), who = el('span', 'rkWho'), val = el('span', 'rkVal');
		who.append(el('i', r.on ? 'on' : ''), el('b', '', r.n)); if (r.me) who.append(el('small', '', '나'));
		val.append(el('b', '', T.show(r))); const s = T.small?.(r); if (s) val.append(el('small', '', s));
		d.append(el('span', 'rkNo', r[T.k] ? ['🥇', '🥈', '🥉'][r.p - 1] || r.p : '-'), who, val); return d;
	};
	function draw(fresh) {
		if ($('rank').hidden) return;
		const { T, rows, me } = table(), sig = tab + online.on + JSON.stringify(rows.map(({ t, ...r }) => r));
		if (!fresh && sig === drawn) return; drawn = sig;
		$('rkTabs').replaceChildren(...TABS.map(t => { const b = el('button', t.k === tab ? 'on' : '', t.name); b.onclick = () => { tab = t.k; draw(true); $('rkList').scrollTop = 0; }; return b; }));
		$('rkSub').textContent = T.sub + (online.on ? '' : ' 지금은 오프라인이라 마지막으로 받은 기록이에요.');
		$('rkList').replaceChildren(...rows.slice(0, 100).map(r => row(T, r)));
		$('rkMe').replaceChildren(me.ad ? el('p', '', '관리자는 리더보드에 나오지 않아요.') : row(T, me));
	}
	setInterval(() => { publish(); draw(); }, 1000);

	return {
		onRank, onStatus,
		open() { c.open(); $('rank').hidden = false; draw(true); $('rkList').scrollTop = 0; },
		close() { $('rank').hidden = true; c.close(); },
		add(k, n = 1) { st[k] += n; },
		get table() { return table(); },
		get off() { return [...all].filter(([u, r]) => r.ad && u !== online.pid).map(([u, r]) => ({ pid: u, name: r.n })); }, // on no board
	};
}
