// The time of day in Seoul as it is right now: the clock, where the sun and the moon stand over the city, and how full the streets are at this hour.
import { SEASONS, today } from './calendar.js';
const LAT = 37.5665 * Math.PI / 180, LON = 126.978, DAY = 864e5, KST = 9 * 36e5, D = Math.PI / 180, { sin, cos } = Math;

export const seoulMinutes = ms => (ms + KST) / 6e4; // since 1 January 1970 in Seoul, a Thursday
export const weekday = min => (Math.floor(min / 1440) + 4) % 7; // 0 = Sunday
// the moment that belongs to the clock of the game: today at that time, or a day of the season somebody picked
export function moment(clock, season) {
	const q = today(); let n = q.n; if (season) { const first = Date.UTC(q.y, 0, 1) / DAY; n = first + Math.round(SEASONS[season].x / 12 * 365.25); } return n * DAY + clock * 6e4 - KST;
}
// a place in the sky seen from Seoul, from right ascension and declination: x east, y up, -z north
function seen(ra, dec, d, out) {
	const H = (280.46062 + 360.98564737 * d + LON) * D - ra, up = sin(LAT) * sin(dec) + cos(LAT) * cos(dec) * cos(H);
	return out.set(-cos(dec) * sin(H), up, -(cos(LAT) * sin(dec) - sin(LAT) * cos(dec) * cos(H)));
}
const equator = (lon, lat, d) => { const e = (23.4393 - 3.563e-7 * d) * D; return [Math.atan2(sin(lon) * cos(e) - Math.tan(lat) * sin(e), cos(lon)), Math.asin(sin(lat) * cos(e) + cos(lat) * sin(e) * sin(lon))]; };
const since = ms => (ms - Date.UTC(2000, 0, 1, 12)) / DAY; // days since the start of 2000, noon
// the short formulas of the Astronomical Almanac: the sun to about 0.01°, the moon to about 0.3° (without its parallax, up to 1°)
export function sunAt(ms, out) { const d = since(ms), g = (357.529 + .98560028 * d) * D, l = (280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g)) * D; return seen(...equator(l, 0, d), d, out); }
export function moonAt(ms, out) {
	const d = since(ms), L = 218.316 + 13.176396 * d, M = (134.963 + 13.064993 * d) * D, F = (93.272 + 13.22935 * d) * D, E = (297.85 + 12.190749 * d) * D, S = (357.529 + .98560028 * d) * D;
	const l = (L + 6.289 * sin(M) - 1.274 * sin(M - 2 * E) + .658 * sin(2 * E) + .214 * sin(2 * M) - .186 * sin(S)) * D, b = 5.128 * sin(F) * D; return seen(...equator(l, b, d), d, out);
}

// how full the streets are, 1 = the busiest hour. Rounded shapes of a weekday in a big city, not counts
const CARS = [.5, .38, .3, .27, .32, .5, .75, .95, 1, .95, .9, .9, .9, .92, .95, .97, 1, 1, 1, .95, .85, .8, .75, .62];
const PEOPLE = [.32, .22, .15, .11, .11, .17, .36, .72, .95, .78, .72, .82, 1, .95, .85, .85, .9, .97, 1, 1, .92, .82, .68, .48];
function share(T, clock, wd) { const h = clock / 60, i = Math.floor(h) % 24, f = h - Math.floor(h), v = T[i] + (T[(i + 1) % 24] - T[i]) * f; return (wd === 0 || wd === 6) && h >= 5 && h < 10 ? v * .7 : v; }
export const carsOut = (clock, wd) => share(CARS, clock, wd), peopleOut = (clock, wd) => share(PEOPLE, clock, wd);
export const nightBuses = clock => clock < 240; // midnight to four: only the buses with an N
