// The hangar at the air base: buy military aircraft, then upgrade and paint them.
import { MILITARY, PAINTS, upgradesFor, upgradePrice, tuned } from './military.js';

const PAINT_PRICE = 20000;
export function hangarShop({ $, list, S, fmt, toast, save, craft, type, go, chime }) {
	const panel = $('shop').firstElementChild, keep = panel.dataset.air === (type || '') ? panel.scrollTop : 0; panel.dataset.air = type || '';
	const head = t => { const d = document.createElement('div'); d.className = 'shopHead'; d.textContent = t; list.append(d); };
	const row = (sw, name, small, price, ok, act) => {
		const b = document.createElement('button'); b.className = 'item';
		b.innerHTML = `<span class="sw" style="background:${sw}"></span><span class="d"><strong>${name}</strong><small>${small}</small></span><em>${price}</em>`;
		b.disabled = !ok; b.onclick = act; list.append(b); return b;
	};
	const speed = D => Math.round(D.max * 3.6).toLocaleString(), arms = D => D.weapon === 'bomb' ? `폭탄 ${D.shot[0]}발` : `기관포 ${Math.round(D.gun[0])} · ${D.kind === 'heli' ? '로켓' : '미사일'} ${D.shot[0]}발`;
	const has = t => craft.owned(t), own = has(type), mods = t => S.craftMods?.[t] || {};

	if (!type) {
		$('shopTitle').textContent = '공군기지 · 격납고'; $('shopSub').textContent = '전투기, 공격기, 공격헬기, 폭격기를 사고 업그레이드할 수 있어요.';
		for (const role of ['전투기', '공격기', '공격헬기', '폭격기']) {
			head(role);
			for (const t in MILITARY) if (MILITARY[t].role === role) {
				const D = tuned(t, mods(t)), lv = upgradesFor(t).reduce((n, U) => n + (mods(t)[U.id] | 0), 0);
				row(mods(t).color || '#6d757c', D.name + (has(t) ? ` · 보유${lv ? ` (업그레이드 ${lv})` : ''}` : ''), `${D.d_}<br>최고 ${speed(D)} km/h · 내구도 ${D.plate} · ${arms(D)}`, has(t) ? '업그레이드 ›' : fmt(D.price), true, () => go(t));
			}
		}
	} else {
		const m = mods(type), D = tuned(type, m);
		$('shopTitle').textContent = `${D.name} · ${fmt(D.price)}`;
		$('shopSub').textContent = `최고 ${speed(D)} km/h · 부스트 ${Math.round(D.boost * 3.6).toLocaleString()} km/h · 내구도 ${D.plate} · ${arms(D)} · 폭발 피해 ${Math.round(D.shot[3])}`;
		row('#2a3338', '‹ 다른 기체 보기', '격납고 목록으로', '', true, () => go(null));
		if (!own) row('#ff5a5a', `${D.name} 구매`, S.cash < D.price ? `${fmt(D.price - S.cash)} 더 필요해요` : D.d_, fmt(D.price), S.cash >= D.price, () => {
			if (S.cash < D.price || has(type)) return;
			S.cash -= D.price; (S.crafts ||= {})[type] = 1; save(); chime(); toast(`🎉 ${D.name} 구매 완료! 활주로 옆에서 F로 타세요`); go(type);
		});
		head(own ? '업그레이드' : '업그레이드 · 기체를 산 뒤에 달 수 있어요');
		for (const U of upgradesFor(type)) {
			const cur = m[U.id] | 0, max = cur >= U.n, price = max ? 0 : upgradePrice(type, U, cur + 1), name = D.weapon === 'bomb' && U.b || U.name;
			row(max ? '#e7ca79' : cur ? '#4f8a63' : '#4a4f55', `${name} · ${cur}/${U.n}단계${max ? ' (최고)' : ''}`, `단계마다 ${U.d_.replace('단계마다 ', '')}`, max ? '—' : fmt(price), own && !max && S.cash >= price, () => {
				if (S.cash < price) return;
				S.cash -= price; ((S.craftMods ||= {})[type] ||= {})[U.id] = cur + 1; craft.retune(type); save(); chime(); toast(`${name} ${cur + 1}단계 장착`); go(type);
			});
		}
		head(`도색 · ${fmt(PAINT_PRICE)}`);
		for (const [col, nm] of PAINTS) {
			const on = (m.color || '') === col, price = col ? PAINT_PRICE : 0;
			row(col || '#656c73', nm + (on ? ' · 현재' : ''), '전체 도색', price ? fmt(price) : '무료', own && !on && S.cash >= price, () => { S.cash -= price; const k = (S.craftMods ||= {})[type] ||= {}; if (col) k.color = col; else delete k.color; craft.retune(type, true); save(); chime(); toast(`${nm} 도색 완료`); go(type); });
		}
	}
	panel.scrollTop = keep;
}
