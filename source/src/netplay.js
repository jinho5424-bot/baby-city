// 온라인 플레이: 크루(팀), 크루 협동 미션, 플레이어 간 레이스. Built on online.js events.
// Every client runs its own city, so missions are synced as shared counters/checkpoints, not as shared NPCs.
import { nodesNear } from './land.js';
import { passed } from './devcar.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Math.random().toString(36).slice(2, 9);
const CREW_COL = '#5dff9a';
export const COOP = {
	gang: { name: '갱단 소탕', desc: '갱단 아지트(초록 표시)를 크루와 함께 쓸어버리세요 (적 10명)', reward: 50000, count: 10 },
	convoy: { name: '수송 작전', desc: '크루 중 누구든 체크포인트 4곳을 차례로 통과하면 성공', reward: 30000, count: 4 },
};
const RACE_PRIZE = [40000, 20000, 10000];

export function createNetPlay(c) {
	// c: { online, S, save, toast, chatLine, fmt, player(), npcs, V3, makeMarker, markers, setWaypoint, RX, RZ, CURB, groundY, npcGun, game, sfx(freq) }
	const { online, S, V3 } = c;
	const st = { coop: null, race: null, lobbies: new Map(), invite: null, banAsk: null };
	const myCrew = () => S.crew?.id || null;
	const sameCrew = r => !!myCrew() && r.s?.cw === myCrew();
	const crewMates = () => online.remotes().filter(sameCrew);
	const say = (t, ok) => { c.chatLine(t); if (ok) c.toast(t); };
	// markers: one for co-op, one for races
	let coopMk = null, raceMk = null;
	const mk = (which, col) => { const m = c.makeMarker(new V3(), col, which); m.group.visible = false; c.markers.push(m); return m; };
	const showMk = (m, x, z) => { m.group.position.set(x, c.groundY(x, z), z); m.group.visible = true; };

	// ---------------------------------------------------------------- crews
	function createCrew(name) {
		name = String(name || '').trim().slice(0, 10);
		if (!name) { c.toast('크루 이름을 입력하세요'); return; }
		S.crew = { id: uid(), name }; c.save();
		say(`👥 크루 [${name}]를 만들었습니다 · 접속자에게 초대를 보내세요`, true); render();
	}
	function leaveCrew() {
		if (!S.crew) return;
		online.emit({ t: 'cleave', cid: S.crew.id });
		say(`👥 크루 [${S.crew.name}]에서 나왔습니다`); S.crew = null; c.save();
		endCoop(false, null, true); render();
	}
	function invite(rid) {
		if (!S.crew) return;
		const r = online.remotes().find(r => r.id === rid); if (!r) return;
		online.emit({ t: 'cinv', to: rid, cid: S.crew.id, cname: S.crew.name });
		c.toast(`${r.name}님에게 크루 초대를 보냈습니다`);
	}
	function showInvite(m) {
		st.invite = m; delete $('netInvite').dataset.job;
		$('netInvite').hidden = false;
		$('netInviteText').textContent = `${m.n}님이 크루 [${m.cname}]에 초대했습니다 (K)`; render();
		c.sfx?.(990);
	}
	function answerInvite(yes) {
		const m = st.invite; st.invite = null; $('netInvite').hidden = true;
		if (!m || !yes) return;
		if (S.crew) online.emit({ t: 'cleave', cid: S.crew.id });
		S.crew = { id: m.cid, name: m.cname }; c.save();
		online.emit({ t: 'cjoin', cid: m.cid });
		say(`👥 크루 [${m.cname}]에 가입했습니다`, true); render();
	}

	// ---------------------------------------------------------------- co-op missions (crew)
	function startCoop(kind) {
		if (!S.crew) { c.toast('먼저 크루를 만들거나 가입하세요'); return; }
		if (st.coop) { c.toast('이미 협동 미션 중입니다'); return; }
		const p = c.player().pos, data = { kind, mid: uid(), cid: S.crew.id };
		if (kind === 'gang') { const n = farNode(p, 120, 260); data.x = n[0]; data.z = n[1]; }
		else { data.cps = routeNodes(p, COOP.convoy.count, 140); }
		online.emit({ t: 'coop', ...data });
		beginCoop(data, c.S.onlineName || online.name);
	}
	function beginCoop(d, by) {
		endCoop(false, null, true);
		const def = COOP[d.kind]; if (!def) return;
		st.coop = { ...d, n: 0 };
		if (!coopMk) coopMk = mk('coop', 0x5dff9a);
		if (d.kind === 'gang') {
			// borrow pedestrians from the pool and turn them into armed gang members holding the hideout
			const pool = c.npcs.filter(n => !n.dead && !n.coopGang && !n.gang && !n.mob && !n.cop).sort((a, b) => b.pos.distanceTo(c.player().pos) - a.pos.distanceTo(c.player().pos)).slice(0, def.count);
			st.coop.gang = pool.map((n, i) => {
				const a = i / def.count * Math.PI * 2, r = 4 + (i % 3) * 3;
				const spot = new V3(d.x + Math.cos(a) * r, 0, d.z + Math.sin(a) * r); spot.y = c.groundY(spot.x, spot.z);
				n.coopGang = d.mid; n.spot = spot; n.pos.copy(spot); n.armed = true; n.armHurt = false; n.hp = 140; n.flee = 0; n.down = false; n.legHits = 0; c.npcGun(n); n.gun.visible = true;
				return n;
			});
			showMk(coopMk, d.x, d.z); c.setWaypoint(d.x, d.z);
		} else { const [x, z] = d.cps[0]; showMk(coopMk, x, z); c.setWaypoint(x, z); }
		say(`🤝 협동 미션 시작: ${def.name} (${by}) · 보상 ${c.fmt(def.reward)}`, true);
		c.sfx?.(660); render();
	}
	function coopProgress(n) {
		const k = st.coop; if (!k) return;
		const def = COOP[k.kind];
		k.n = Math.max(k.n, n);
		if (k.kind === 'gang') {
			// keep the local copies in step with the shared kill count
			let alive = k.gang.filter(g => !g.dead);
			while (alive.length > def.count - k.n && alive.length) { const g = alive.pop(); g.coopGang = null; g.dead = true; g.deadT = 0; g.k = 0; }
		} else if (k.n < def.count) { const [x, z] = k.cps[k.n]; showMk(coopMk, x, z); c.setWaypoint(x, z); }
		c.toast(`🤝 ${def.name} ${Math.min(k.n, def.count)} / ${def.count}`);
		if (k.n >= def.count) endCoop(true);
		render();
	}
	function endCoop(ok, why, silent) {
		const k = st.coop; if (!k) return;
		st.coop = null;
		if (coopMk) coopMk.group.visible = false;
		for (const g of k.gang || []) { g.coopGang = null; g.spot = null; g.hostile = 0; }
		c.setWaypoint(null);
		if (ok) { const r = COOP[k.kind].reward; S.cash += r; c.save(); say(`🤝 협동 미션 성공! +${c.fmt(r)}`, true); c.sfx?.(1320); }
		else if (!silent) say(`🤝 협동 미션 종료${why ? ' · ' + why : ''}`);
		render();
	}
	function onGangKill(n) {
		const k = st.coop; if (!k || n.coopGang !== k.mid) return;
		n.coopGang = null;
		online.emit({ t: 'coopn', mid: k.mid, cid: k.cid, n: k.n + 1 });
		coopProgress(k.n + 1);
	}

	// ---------------------------------------------------------------- races (anyone online)
	function openRace() {
		if (st.race) { c.toast('이미 레이스에 참가 중입니다'); return; }
		const p = c.player().pos;
		const cps = routeNodes(p, 7, 110);
		const rid = uid();
		st.race = { rid, host: online.id, hostName: online.name, cps, state: 'lobby', racers: new Map([[online.id, { name: online.name, cp: 0, fin: 0 }]]), mine: { cp: 0, fin: 0 }, places: [] };
		online.emit({ t: 'ropen', rid, cps });
		say(`🏁 레이스를 열었습니다 · 차를 타고 출발선(노란 표시)에 모이면 "출발!"을 누르세요`, true);
		showRaceStart(); render();
	}
	function joinRace(rid) {
		const L = st.lobbies.get(rid); if (!L || st.race) return;
		st.race = { rid, host: L.host, hostName: L.hostName, cps: L.cps, state: 'lobby', racers: new Map([[L.host, { name: L.hostName, cp: 0, fin: 0 }], [online.id, { name: online.name, cp: 0, fin: 0 }]]), mine: { cp: 0, fin: 0 }, places: [] };
		online.emit({ t: 'rjoin', rid });
		say(`🏁 ${L.hostName}님의 레이스에 참가했습니다 · 출발선(노란 표시)으로 가세요`, true);
		showRaceStart(); render();
	}
	function showRaceStart() { if (!raceMk) raceMk = mk('race', 0xffd23a); const [x, z] = st.race.cps[0]; showMk(raceMk, x, z); c.setWaypoint(x, z); }
	function startRace() {
		const R = st.race; if (!R || R.host !== online.id || R.state !== 'lobby') return;
		online.emit({ t: 'rgo', rid: R.rid, racers: [...R.racers.keys()] });
		countdown();
	}
	function countdown() {
		const R = st.race; R.state = 'count'; R.goAt = performance.now() + 3000;
		say('🏁 3초 뒤 출발!', true); render();
	}
	function leaveRace(silent) {
		const R = st.race; if (!R) return;
		if (R.state !== 'done') online.emit({ t: 'rleave', rid: R.rid });
		st.race = null; if (raceMk) raceMk.group.visible = false; c.setWaypoint(null);
		if (!silent) say('🏁 레이스에서 나왔습니다');
		render();
	}
	function raceCp(R, cp) {
		const n = R.cps.length;
		if (cp >= n) {
			R.mine.fin = (performance.now() - R.startT) / 1000;
			const place = R.places.length + 1; R.places.push(online.name);
			online.emit({ t: 'rfin', rid: R.rid, time: R.mine.fin });
			const prize = RACE_PRIZE[place - 1] || 0;
			if (place === 1 && R.racers.size > 1) c.score('race');
			if (prize) { S.cash += prize; c.save(); }
			say(`🏁 ${place}등으로 완주! ${R.mine.fin.toFixed(1)}초${prize ? ' · 상금 ' + c.fmt(prize) : ''}`, true);
			c.sfx?.(1320);
			R.state = 'done'; raceMk.group.visible = false; c.setWaypoint(null);
			setTimeout(() => st.race === R && leaveRace(true), 15000);
		} else { const [x, z] = R.cps[cp]; showMk(raceMk, x, z); c.setWaypoint(x, z); c.sfx?.(880); }
		render();
	}

	// ---------------------------------------------------------------- network events
	function onEvent(m) {
		switch (m.t) {
			case 'cinv': if (m.to === online.id) showInvite(m); return true;
			case 'cjoin': if (m.cid === myCrew()) { say(`👥 ${m.n}님이 크루에 들어왔습니다`); render(); } return true;
			case 'cleave': if (m.cid === myCrew()) { say(`👥 ${m.n}님이 크루를 나갔습니다`); render(); } return true;
			case 'cchat': if (m.cid === myCrew()) c.chatLine(`[크루] ${m.n}: ${String(m.x).slice(0, 120)}`, true); return true;
			case 'coop': if (m.cid === myCrew()) beginCoop(m, m.n); return true;
			case 'coopn': if (m.cid === myCrew() && st.coop?.mid === m.mid) coopProgress(m.n); return true;
			case 'ropen': st.lobbies.set(m.rid, { rid: m.rid, host: m.i, hostName: m.n, cps: m.cps, t: performance.now() }); c.chatLine(`🏁 ${m.n}님이 레이스를 열었습니다 · K(모바일: 폰 > 온라인)에서 참가`); render(); return true;
			case 'rjoin': if (st.race?.rid === m.rid) { st.race.racers.set(m.i, { name: m.n, cp: 0, fin: 0 }); c.chatLine(`🏁 ${m.n}님이 레이스에 참가했습니다`); render(); } return true;
			case 'rleave': if (st.race?.rid === m.rid) { st.race.racers.delete(m.i); render(); } if (m.i === st.lobbies.get(m.rid)?.host) st.lobbies.delete(m.rid); return true;
			case 'rgo': st.lobbies.delete(m.rid); if (st.race?.rid === m.rid && st.race.state === 'lobby') countdown(); render(); return true;
			case 'rcp': if (st.race?.rid === m.rid) { const r = st.race.racers.get(m.i); if (r) r.cp = m.cp; } return true;
			case 'rfin': if (st.race?.rid === m.rid) { const r = st.race.racers.get(m.i); if (r) r.fin = m.time; st.race.places.push(m.n); c.chatLine(`🏁 ${m.n}님 ${st.race.places.length}등 완주 (${(+m.time).toFixed(1)}초)`); render(); } return true;
		}
		return false;
	}

	// ---------------------------------------------------------------- per-frame
	let rT = 0;
	function update(dt) {
		const p = c.player(); if (!p) return;
		const pos = p.car ? p.car.pos : p.pos;
		// gang hideout: members hold their spot and fight anyone who comes close
		const k = st.coop;
		if (k?.kind === 'gang') {
			for (const g of k.gang) {
				if (g.dead) { if (g.coopGang) onGangKill(g); continue; }
				if (g.pos.distanceTo(p.pos) < 40) g.hostile = 30; else { g.hostile = 0; g.pos.copy(g.spot); g.flee = 0; }
			}
		} else if (k?.kind === 'convoy' && k.n < k.cps.length) {
			const [x, z] = k.cps[k.n];
			if (Math.hypot(pos.x - x, pos.z - z) < 9) { online.emit({ t: 'coopn', mid: k.mid, cid: k.cid, n: k.n + 1 }); coopProgress(k.n + 1); }
		}
		const R = st.race;
		if (R) {
			if (R.state === 'count') {
				const left = Math.ceil((R.goAt - performance.now()) / 1000);
				if (left !== R.lastLeft) { R.lastLeft = left; if (left > 0) { c.toast(`🏁 ${left}`); c.sfx?.(520); } }
				if (performance.now() >= R.goAt) { R.state = 'run'; R.startT = performance.now(); R.mine.cp = 1; c.toast('🏁 출발!'); c.sfx?.(1040); raceCp(R, 1); }
			} else if (R.state === 'run') {
				const [x, z] = R.cps[R.mine.cp];
				const was = R.at || pos; R.at = { x: pos.x, z: pos.z };
				if (passed(was, pos, x, z, 11)) { R.mine.cp++; online.emit({ t: 'rcp', rid: R.rid, cp: R.mine.cp }); raceCp(R, R.mine.cp); }
			}
		}
		// drop stale lobbies (host left or 5 min old)
		if ((rT -= dt) <= 0) {
			rT = 2;
			const ids = new Set(online.remotes().map(r => r.id));
			for (const [rid, L] of st.lobbies) if (!ids.has(L.host) || performance.now() - L.t > 300000) st.lobbies.delete(rid);
			if (R && R.host !== online.id && R.state === 'lobby' && !ids.has(R.host)) { say('🏁 방장이 나가서 레이스가 취소됐습니다'); leaveRace(true); }
			if (!$('net').hidden) render();
		}
	}

	// ---------------------------------------------------------------- route helpers (road grid intersections)
	const nodeNear = p => c.nearestNode(p.x, p.z);
	function farNode(p, min, max) {
		const all = nodesNear(p.x, p.z, max).map(([i, j]) => [c.RX[i], c.RZ[j]]).filter(([x, z]) => { const d = Math.hypot(x - p.x, z - p.z); return d > min && d < max; });
		return all.length ? all[(Math.random() * all.length) | 0] : [c.RX[1], c.RZ[1]];
	}
	function routeNodes(p, n, minLeg) {
		let [i, j] = nodeNear(p); const out = [[c.RX[i], c.RZ[j]]];
		while (out.length < n) {
			// walk along the grid until at least minLeg away from the last checkpoint
			const [lx, lz] = out[out.length - 1];
			for (let s = 0; s < 40; s++) {
				const opts = c.neighbors(i, j);
				[i, j] = opts[(Math.random() * opts.length) | 0];
				if (Math.hypot(c.RX[i] - lx, c.RZ[j] - lz) >= minLeg) break;
			}
			out.push([c.RX[i], c.RZ[j]]);
		}
		return out;
	}

	// ---------------------------------------------------------------- panel UI
	const pal = r => { const u = online.pidOf(r), s = u ? c.pals()?.state(u) : 'blocked'; return s === 'on' ? '<small class="dim" style="flex:none">🤝 친구</small>' : s === 'out' ? '<small class="dim" style="flex:none">요청함</small>' : s === 'blocked' ? '' : `<button class="btn ghost sm" data-a="pal" data-id="${esc(u)}" data-n="${esc(r.name)}">${s === 'in' ? '친구 받기' : '+ 친구'}</button>`; };
	function render() {
		const box = $('netBody'); if (!box || $('net').hidden) return;
		const on = online.on, busy = online.status === 'connecting';
		const srv = '<h3>🌐 서버</h3><div class="srv">' + c.servers().map(q => `<button class="btn${q.here ? '' : ' ghost'}" data-a="srv" data-id="${q.v}" ${busy || q.here && on ? 'disabled' : ''}>${q.v}서버<small>${q.here ? (on ? `여기 · ${q.n}명` : busy ? '접속 중…' : '들어가기') : q.n ? `${q.n}명` : '비어 있어요'}</small></button>`).join('') + '</div><p class="dim">같은 서버에 있는 사람끼리만 만나요. 순위·시간·날씨는 세 서버가 같아요.</p>';
		if (!on) { box.innerHTML = srv + `<p>${busy ? '접속하는 중이에요…' : '지금은 오프라인이에요. 서버를 고르면 온라인으로 들어가고, 크루·협동 미션·레이스를 할 수 있어요.'}</p>`; return; }
		const rem = online.remotes(), mates = crewMates();
		let h = st.invite ? `<div class="row" style="background:#5dff9a22;border-radius:8px;padding:6px"><span>📨 ${esc(st.invite.n)}님의 크루 [${esc(st.invite.cname)}] 초대</span><span><button class="btn sm" data-a="invyes">수락</button> <button class="btn ghost sm" data-a="invno">거절</button></span></div>` : '';
		h += srv + '<h3>👥 크루</h3>';
		if (!S.crew) h += `<div class="row"><input id="netCrewName" maxlength="10" placeholder="크루 이름" autocomplete="off"><button class="btn ghost" data-a="mkcrew">크루 만들기</button></div><p class="dim">크루원은 이름표가 초록색, 서로 총에 안 맞고, 협동 미션을 같이 할 수 있어요.</p>`;
		else h += `<p><b style="color:${CREW_COL}">[${esc(S.crew.name)}]</b> · 접속 중인 크루원: ${mates.length ? mates.map(r => esc(r.name)).join(', ') : '없음'} <button class="btn ghost sm" data-a="leavecrew">나가기</button></p>`;
		h += '<div class="list">' + (rem.length ? rem.map(r => `<div class="row"><span>${esc(r.name)}${r.s?.cn ? ` <small style="color:${sameCrew(r) ? CREW_COL : '#9cf'}">[${esc(r.s.cn)}]</small>` : ''}</span>${S.crew && !sameCrew(r) ? `<button class="btn ghost sm" data-a="inv" data-id="${esc(r.id)}">초대</button>` : ''}${pal(r)}</div>`).join('') : '<p class="dim">다른 접속자가 없어요</p>') + '</div>';
		if (S.admin) {
			const bn = online.banned();
			h += '<h3>👑 접속자 관리 (관리자)</h3><div class="list">' + (rem.length ? rem.map(r => `<div class="row"><span>${esc(r.name)} <small class="dim">#${esc(r.id.slice(0, 4))}</small></span>${r.s?.ad && !online.canBan(r) ? '<small class="dim">관리자</small>' : !online.canBan(r) ? '<small class="dim">구버전 접속</small>' : st.banAsk === r.id ? `<span><button class="btn sm" style="background:#d33;color:#fff" data-a="banyes" data-id="${esc(r.id)}">정말 밴</button> <button class="btn ghost sm" data-a="banno">취소</button></span>` : `<button class="btn ghost sm" data-a="ban" data-id="${esc(r.id)}">🚫 밴</button>`}</div>`).join('') : '<p class="dim">다른 접속자가 없어요</p>') + '</div>';
			if (bn.length) h += '<p class="dim">밴 목록</p><div class="list">' + bn.map(b => `<div class="row"><span>🚫 ${esc(b.name)}</span><button class="btn ghost sm" data-a="unban" data-id="${esc(b.pid)}">해제</button></div>`).join('') + '</div>';
		}
		const jobs = c.jobs(); h += '<h3>🕵️ 의뢰 같이 하기 (크루)</h3>';
		if (jobs?.line()) h += `<div class="row"><span>${esc(jobs.line())}</span><button class="btn ghost sm" data-a="jobout">나가기</button></div>`;
		else { const L = jobs?.asks() || []; h += L.length ? L.map(a => `<div class="row"><span>${esc(a.text)}</span><button class="btn sm" data-a="jobin" data-id="${esc(a.jid)}">참가</button></div>`).join('') : '<p class="dim">뒷골목 브로커에게 의뢰를 받거나 은행 금고를 뚫으면 같은 서버의 크루원에게 알림이 가요. 같이 하면 한 명마다 보수가 25%씩 늘고, 별도 함께 받아요.</p>'; }
		h += '<h3>🤝 협동 미션 (크루)</h3>';
		if (st.coop) { const d = COOP[st.coop.kind]; h += `<p>${d.name} 진행 중 · ${Math.min(st.coop.n, d.count)} / ${d.count} <button class="btn ghost sm" data-a="endcoop">포기</button></p>`; }
		else for (const [k, d] of Object.entries(COOP)) h += `<div class="row"><span>${d.name} <small class="dim">${d.desc}</small></span><button class="btn ghost sm" data-a="coop" data-id="${k}" ${S.crew ? '' : 'disabled'}>${c.fmt(d.reward)}</button></div>`;
		h += '<h3>🏁 레이스</h3>';
		const R = st.race;
		if (R) {
			const rs = [...R.racers.values()];
			h += `<p>${esc(R.hostName)}님의 레이스 · ${R.state === 'lobby' ? '출발선에서 대기 중' : R.state === 'run' ? `체크포인트 ${Math.min(R.mine.cp, R.cps.length - 1)} / ${R.cps.length - 1}` : R.state === 'done' ? '완주!' : '카운트다운'} · 참가 ${rs.length}명</p>`;
			h += `<p class="dim">${rs.map(r => esc(r.name) + (r.fin ? ` ✅${(+r.fin).toFixed(1)}s` : '')).join(' · ')}</p>`;
			if (R.host === online.id && R.state === 'lobby') h += '<button class="btn" data-a="rgo">출발!</button> ';
			h += '<button class="btn ghost" data-a="rleave">레이스 나가기</button>';
		} else {
			h += `<p class="dim">상금: 1등 ${c.fmt(RACE_PRIZE[0])} · 2등 ${c.fmt(RACE_PRIZE[1])} · 3등 ${c.fmt(RACE_PRIZE[2])}</p>`;
			for (const L of st.lobbies.values()) h += `<div class="row"><span>${esc(L.hostName)}님의 레이스 (체크포인트 ${L.cps.length - 1}개)</span><button class="btn ghost sm" data-a="rjoin" data-id="${esc(L.rid)}">참가</button></div>`;
			h += '<button class="btn" data-a="ropen">레이스 열기</button>';
		}
		h += '<h3>🎮 온라인 모드</h3><div class="row"><span>현상금 사냥</span><span><button class="btn ghost sm" data-a="mode" data-id="bounty">🎯</button></span></div>';
		box.innerHTML = h;
		const ni = $('netCrewName'); if (ni) { ni.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') createCrew(ni.value); }); ni.addEventListener('keyup', e => e.stopPropagation()); }
	}
	$('netBody').addEventListener('click', e => {
		const b = e.target.closest('button[data-a]'); if (!b) return;
		const a = b.dataset.a, id = b.dataset.id;
		if (a === 'mode') { c.close(); c.openMode(id); return; }
		if (a === 'srv') c.goServer(+id);
		else if (a === 'pal') c.pals()?.ask(id, b.dataset.n);
		else if (a === 'mkcrew') createCrew($('netCrewName')?.value);
		else if (a === 'leavecrew') leaveCrew();
		else if (a === 'inv') invite(id);
		else if (a === 'invyes' || a === 'invno') answerInvite(a === 'invyes');
		else if (a === 'jobin') { c.jobs().answer(id, true); c.close(); }
		else if (a === 'jobout') c.jobs().leave();
		else if (a === 'coop') { startCoop(id); c.close(); }
		else if (a === 'endcoop') endCoop(false, '포기했습니다');
		else if (a === 'ropen') { openRace(); c.close(); }
		else if (a === 'rjoin') { joinRace(id); c.close(); }
		else if (a === 'rgo') { startRace(); c.close(); }
		else if (a === 'rleave') leaveRace();
		else if (a === 'ban' || a === 'banno') st.banAsk = a === 'ban' ? id : null;
		else if (a === 'banyes') { st.banAsk = null; const r = online.remotes().find(r => r.id === id); if (r && online.ban(r)) c.toast(`🚫 ${r.name}님을 밴했습니다`); }
		else if (a === 'unban') { if (online.unban(id)) c.toast('밴을 해제했습니다'); }
		render();
	});
	$('netInviteYes').onclick = () => c.jobAnswer(true) || answerInvite(true);
	$('netInviteNo').onclick = () => c.jobAnswer(false) || answerInvite(false);

	return {
		onEvent, update, render, onGangKill, sameCrew,
		// 'cr' is taken: it carries the aircraft a player flies
		stateExtra: () => S.crew ? { cw: S.crew.id, cn: S.crew.name } : null,
		tagStyle: r => ({ text: (r.s?.cn ? `[${r.s.cn}] ` : '') + r.name, color: sameCrew(r) ? CREW_COL : '#fff' }),
		crewChat: text => { text = String(text).trim().slice(0, 120); if (!text || !S.crew) return false; online.emit({ t: 'cchat', cid: S.crew.id, x: text }); c.chatLine(`[크루] ${online.name}: ${text}`, true); return true; },
		get state() { return st; }, startCoop, openRace, joinRace, startRace, createCrew, invite, answerInvite, leaveCrew,
		onOffline: () => { endCoop(false, null, true); leaveRace(true); st.lobbies.clear(); },
	};
}
