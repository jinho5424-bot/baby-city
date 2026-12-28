// The three flying suits. All of them run on astrape.js; what sets them apart is this table. 아스트라페 is the super developer's and the only one
// with the assistant, auto mode, free hunt and the killing mode. y: its colour (nanoglsl.js yel(): 0 violet, 1 the killing mode, 2 ice blue, 3 sea green)
import { ID, NAME, CORE } from './nanosuit.js';
export const STATIC = 'static', CLOUD = 'cloud', PRICE = 5e8;
const OFF = new Set(['auto', 'kill', 'hunt', 'mode']), UPPER = { off: OFF, lite: true };
// dmg damage, area how far it reaches, cost and cool: dearer and slower, acc and top (m/s) for flight, soak what of a hit still comes through, boom how much worse an explosion is than any other hit, pvp against other players (and at most cap a hit)
// war, for the army and the raid bosses, which are balanced for 아스트라페 (1): take, how much of the extra they hit a suit with; give, how much of the army's armour against suits counts; help, how much of the boss help for people without one
export const TIERS = {
	[ID]: { id: ID, name: NAME, core: CORE, y: 0, lite: false, off: new Set(), dmg: 1, area: 1, cost: 1, cool: 1, regen: 1, top: 1400, acc: 1, cruise: 48, shield: 1, boom: 3, soak: .12, soakP: .4, pvp: 1, cap: 1e9, drones: 5, leap: 9, back: 1, heal: 1, slow: 1, pace: 1.6, blink: 140, ult: '뇌전 붕괴', war: { take: 1, give: 1, help: 0 } },
	[CLOUD]: { ...UPPER, id: CLOUD, name: '뇌운', core: '구름 코어', y: 3, dmg: .4, area: .75, cost: 1.4, cool: 1.4, regen: .8, top: 420, acc: .5, cruise: 36, shield: .5, boom: 2.5, soak: .35, soakP: .65, pvp: .5, cap: 90, drones: 3, leap: 2, back: .5, heal: .6, slow: .6, pace: 1.4, blink: 80, ult: '뇌운 강하', war: { take: .25, give: .7, help: .05 }, note: '관리자만 입어요. 정전기보다 훨씬 세요 · 폭발에 약해요' },
	[STATIC]: { ...UPPER, id: STATIC, name: '정전기', core: '건전지 코어', y: 2, dmg: .1, area: .5, cost: 2, cool: 2.2, regen: .6, top: 130, acc: .22, cruise: 22, shield: .2, boom: 2.5, soak: .7, soakP: .9, pvp: .25, cap: 40, drones: 1, leap: 1, back: .25, heal: .3, slow: .4, pace: 1.2, blink: 36, ult: '대방전', war: { take: .06, give: .3, help: .15 }, price: PRICE, note: '누구나 살 수 있는 비행 슈트예요 · 폭발에 약해요' },
};
export const isSuit = k => !!k && Object.hasOwn(TIERS, k);
