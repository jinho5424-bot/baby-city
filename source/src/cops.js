// How strong the police are at each number of stars. Everything that has to do with the police reads its numbers here (main.js, squad.js, traffic.js).
// index 0 = one star
export const MAX_STARS = 6;
const T = {
	cars: [2, 4, 5, 6, 7, 7], carsPhone: [2, 3, 4, 5, 5, 4], // chasing at the same time
	gap: [9, 7.5, 6, 5, 4, 4],            // seconds between two cars
	drive: [30, 36, 42, 48, 54, 56],      // m/s on a straight street
	health: [130, 160, 200, 240, 280, 320], // an officer's, with the vest
	hit: [.3, .33, .37, .41, .45, .48],   // chance of a shot at close range
	dmg: [6, 7, 9, 10, 12, 14],
	wait: [1.8, 1.6, 1.4, 1.2, 1, .9],    // seconds between shots, and up to one more
	guns: [1, 2, 3, 4, 5, 5],             // officers who fire at the same time
	vest: [1, 1, 2, 3, 3, 3],             // the vest one can see (armor.js)
	heli: [0, 0, 1000, 1300, 1600, 1900], // the helicopter's health
};
// soft: story missions, which have to stay winnable; hard: the big missions from the broker (central bank, hideouts, army files)
export function cops(stars, phone = false, soft = false, hard = false) {
	const i = Math.min(MAX_STARS, Math.max(1, stars | 0)) - 1, k = soft ? .6 : 1;
	if (hard && !soft) return { cars: (phone ? T.carsPhone : T.cars)[i] + (phone ? 1 : 2), gap: T.gap[i] * .6, drive: T.drive[i], health: Math.round(T.health[i] * 1.4), vest: 3, hit: T.hit[i] + .08, dmg: T.dmg[i] * 1.35, wait: T.wait[i] * .75, guns: T.guns[i] + (phone ? 0 : 2), heli: Math.round(T.heli[i] * 1.4) };
	return { cars: (phone ? T.carsPhone : T.cars)[i], gap: T.gap[i], drive: T.drive[i], health: T.health[i], vest: T.vest[i], hit: T.hit[i], dmg: T.dmg[i] * k, wait: T.wait[i], guns: phone ? Math.min(4, T.guns[i]) : T.guns[i], heli: T.heli[i] };
}
