// Inside an academy: a desk to sign up at in the corridor at the back, class rooms towards the street, pupils at their desks and a teacher
// at the board. The walls are those of the schools (schoolrooms.js: schoolFloor); what one learns there is in lessons.js and services.js.
import { SUBJECT } from './lessons.js';
const ROOMS = { science: ['science', 'class', 'class'], coding: ['computer', 'computer', 'class'], art: ['art', 'art', 'art'], piano: ['piano', 'piano', 'piano'], dance: ['dance', 'dance', 'class'] };
export const LESSON = new Set(['schooldesk', 'labtable', 'gamedesk', 'easel']); // where one can sit in on a lesson
// ac: the subject; up: no street door on this floor, so the rooms take the whole front
export function academySpec(ac, up) {
	const t = ROOMS[ac] || ['class', 'class', 'class'], name = (SUBJECT[ac] || SUBJECT.math)[0].split(/[· ]/)[0];
	return { kind: 'academy', open: up, special: up ? { 0: 'class', 1: t[0], 3: t[1], 5: t[2] } : { 0: t[1], 1: t[0] }, names: i => `${name} ${i + 1}반` };
}
// a ground floor too narrow for a class room beside the way in from the door gets one open room instead
export const roomy = (w, up) => up || w > 10.6;
