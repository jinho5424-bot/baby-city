// Things on shelves, rails and tables: packaging, bottles, books, clothes, screens. All printed matter shares two drawn pictures
// (packs and displays), so a full shop is a handful of draws. Every name on a package is made up.
import * as THREE from 'three';
import { kit, addMat, box, slab, cyl, turned } from './roomkit.js';
import { canvasTexture } from './tex.js';

const FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const COLS = 8, ROWS = 4, C = 256;
// [kind, name, colour, second colour, small line]
const PACKS = [
	['bag', '바다칩', '#1f6fb5', '#ffd84a', '짭짤한 맛'], ['bag', '왕새우칩', '#d9412c', '#ffe9b0', '바삭바삭'], ['bag', '꿀감자', '#e0a21c', '#fff6d8', '허니버터'], ['bag', '옥수수콘', '#4c9a3a', '#fff07a', '고소한 맛'], ['bag', '초코볼', '#5a3320', '#f3c98a', '진한 초코'], ['bag', '매운짱', '#a3121f', '#ffcf3a', '불맛 스낵'], ['box', '아침구이', '#e87a1d', '#fff2cf', '현미 시리얼'], ['box', '딸기파이', '#e25a7a', '#fff', '12개입'],
	['cup', '매운라면', '#c3141b', '#ffe14a', '얼큰한 국물'], ['cup', '해물짬뽕', '#12486b', '#ff7a3a', '시원한 맛'], ['cup', '우동 한그릇', '#e8dfc8', '#7a3b1c', '가쓰오'], ['cup', '짜장볶이', '#2b2320', '#f0b23a', '볶음면'], ['carton', '응애우유', '#f6f8fb', '#2a6fc4', '1등급 원유'], ['carton', '바나나우유', '#ffe36a', '#4a8a2a', '달콤한'], ['carton', '제주감귤', '#ff9a2a', '#fff', '100% 주스'], ['carton', '두유한잔', '#efe6d2', '#6a4a2a', '검은콩'],
	['can', '톡톡사이다', '#1d8f4e', '#fff', '탄산'], ['can', '콜라한캔', '#b0121b', '#fff', '오리지널'], ['can', '아침커피', '#3a251a', '#e8c890', '라떼'], ['can', '번개에너지', '#141618', '#d8ff3a', '강한 하루'], ['label', '맑은샘물', '#cfe8f7', '#1b5fa8', '500ml'], ['label', '보리차', '#7a4a1e', '#ffe6b0', '구수한'], ['label', '이온워터', '#e9f3fb', '#1f7fd6', '수분 보충'], ['label', '복숭아티', '#f6b48a', '#a83a2a', '아이스티'],
	['tin', '참치살코기', '#d8a62a', '#12305a', '순살'], ['tin', '햄한캔', '#1f3f8a', '#ffd23a', '국산 돼지'], ['box', '감기뚝', '#f8fafb', '#d43a3a', '종합 감기약'], ['box', '두통제로', '#f4f8fa', '#2a7fc0', '10정'], ['box', '비타민톡', '#ff9f1a', '#fff', '하루 한 알'], ['box', '밴드', '#f2e2cc', '#c4513a', '30매'], ['tags', '', '', '', ''], ['spines', '', '', '', ''],
];
let small = false; export const setSmall = v => { small = v; };
const sheet = (w, h, draw) => { const k = small ? .5 : 1, c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); draw(g); const t = canvasTexture(c); t.anisotropy = 8; return t; };
const fit = (g, t, x, y, w, size, weight = 900) => { g.font = `${weight} ${size}px ${FONT}`; const m = g.measureText(t).width; if (m > w) g.font = `${weight} ${size * w / m}px ${FONT}`; g.fillText(t, x, y); };
function packSheet() {
	return sheet(COLS * C, ROWS * C, g => {
		g.textAlign = 'center'; g.textBaseline = 'middle';
		PACKS.forEach(([kind, name, a, b, line], i) => {
			g.save(); g.translate(i % COLS * C, Math.floor(i / COLS) * C); g.beginPath(); g.rect(0, 0, C, C); g.clip();
			if (kind === 'tags') { // shelf strip with price tags, eight rows of eight
				g.fillStyle = '#e9ebec'; g.fillRect(0, 0, C, C); for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { const x = q * 64 + 6, y = r * 64 + 8; g.fillStyle = (r + q) % 5 === 0 ? '#ffe24a' : '#fff'; g.fillRect(x, y, 52, 46); g.fillStyle = '#20262c'; g.font = `900 19px ${FONT}`; g.fillText(['1,500', '2,300', '990', '3,800', '1,200', '4,500'][(r * 4 + q) % 6], x + 26, y + 29); g.fillStyle = '#8a9096'; g.fillRect(x + 6, y + 8, 34, 4); g.fillRect(x + 6, y + 14, 22, 3); }
				g.restore(); return;
			}
			if (kind === 'spines') { // 16 book spines side by side
				const cs = ['#7a2a26', '#e8e0cf', '#23405e', '#2f5a3c', '#c98f2e', '#3a3340', '#d9d4c8', '#8f3f5c', '#1f1f22', '#5d7f95', '#b5522f', '#efe9da', '#44543a', '#6a5a8a', '#c9b37a', '#284a4a'], ts = ['도시의 밤', '역사', '바다', '요리', '여행', '철학', '소설집', '음악', '우주', '건축', '경제', '시집', '식물', '그림', '과학', '고전'];
				cs.forEach((c, q) => { const x = q * 16, dark = parseInt(c.slice(1, 3), 16) < 150; g.fillStyle = c; g.fillRect(x, 0, 16, C); g.fillStyle = '#0003'; g.fillRect(x, 0, 1.5, C); g.fillRect(x + 14.5, 0, 1.5, C); g.fillStyle = dark ? '#e6cf96' : '#3a3530'; if (q % 3) { g.fillRect(x + 2, 22, 12, 2); g.fillRect(x + 2, 214, 12, 2); } g.save(); g.translate(x + 8, 110); g.rotate(Math.PI / 2); g.font = `700 11px ${FONT}`; g.fillText(ts[q], 0, 0); g.restore(); g.fillRect(x + 5, 228, 6, 8); });
				g.restore(); return;
			}
			const gr = g.createLinearGradient(0, 0, C, C); gr.addColorStop(0, a); gr.addColorStop(1, a); g.fillStyle = gr; g.fillRect(0, 0, C, C);
			const H = i * 47 % 360; g.globalAlpha = .9;
			if (kind === 'bag') {
				g.fillStyle = b; g.globalAlpha = .28; for (let q = 0; q < 12; q++) { g.save(); g.translate(128, 150); g.rotate(q * Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(260, -26); g.lineTo(260, 26); g.fill(); g.restore(); } g.globalAlpha = 1;
				g.fillStyle = '#0002'; g.fillRect(0, 0, C, 16); g.fillRect(0, 240, C, 16); for (let x = 0; x < C; x += 6) { g.fillStyle = '#ffffff22'; g.fillRect(x, 0, 2, 16); g.fillRect(x, 240, 2, 16); }
				for (let q = 0; q < 7; q++) { g.fillStyle = q % 2 ? '#f0c060' : '#dca640'; g.beginPath(); g.ellipse(70 + q * 21, 190 + (q * 31 % 3) * 10, 24, 15, q, 0, 7); g.fill(); g.strokeStyle = '#a8701c66'; g.lineWidth = 2; g.stroke(); }
			} else if (kind === 'box') { g.fillStyle = b; g.beginPath(); g.ellipse(128, 206, 150, 62, -.12, 0, 7); g.fill(); g.fillStyle = a; g.globalAlpha = .55; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(50 + q * 40, 200 + (q % 2) * 18, 15, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#0001'; g.fillRect(0, 0, 10, C); }
			else if (kind === 'cup') { g.fillStyle = b; g.fillRect(0, 176, C, 14); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(128, 226, 82, 26, 0, 0, 7); g.fill(); g.strokeStyle = '#e8b83a'; g.lineWidth = 5; for (let q = 0; q < 5; q++) { g.beginPath(); g.ellipse(128, 226, 66 - q * 12, 18 - q * 3, q * .3, 0, 5); g.stroke(); } }
			else if (kind === 'carton') { g.fillStyle = b; g.beginPath(); g.moveTo(0, 170); g.bezierCurveTo(80, 130, 170, 220, C, 165); g.lineTo(C, C); g.lineTo(0, C); g.fill(); g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(190, 214, 26, 0, 7); g.fill(); }
			else if (kind === 'can' || kind === 'label') { g.fillStyle = b; g.globalAlpha = .85; g.beginPath(); g.moveTo(0, 200); for (let x = 0; x <= C; x += 8) g.lineTo(x, 196 + Math.sin(x / C * Math.PI * 4) * 14); g.lineTo(C, 222); for (let x = C; x >= 0; x -= 8) g.lineTo(x, 212 + Math.sin(x / C * Math.PI * 4) * 14); g.fill(); g.globalAlpha = 1; }
			else { g.fillStyle = b; g.fillRect(0, 170, C, 86); g.fillStyle = '#ffffff30'; g.fillRect(0, 0, C, 22); }
			g.globalAlpha = 1; g.fillStyle = b; const y = kind === 'bag' ? 90 : 96; g.shadowColor = '#0006'; g.shadowBlur = 5; fit(g, name, 128, y, 216, 66); g.shadowBlur = 0; g.fillStyle = b; g.globalAlpha = .85; fit(g, line, 128, y + 48, 150, 22, 700); g.globalAlpha = 1;
			if (kind !== 'can' && kind !== 'label') { g.fillStyle = '#fff'; g.fillRect(210, 222, 34, 22); g.fillStyle = '#111'; for (let q = 0; q < 10; q++) g.fillRect(213 + q * 3, 224, 1 + q % 2, 18); }
			g.restore();
		});
	});
}
addMat('pack', () => new THREE.MeshStandardMaterial({ map: packSheet(), roughness: .42 }));

// ---------------------------------------------------------------- displays that glow: 4 x 2 pictures of 256
export const SHOW = { sheet: 0, code: 1, web: 2, till: 3, game: 4, menu: 5, song: 6, pulse: 7 };
function showSheet() {
	return sheet(1024, 512, g => {
		const cell = (i, f) => { g.save(); g.translate(i % 4 * C, Math.floor(i / 4) * C); g.beginPath(); g.rect(0, 0, C, C); g.clip(); g.textAlign = 'left'; g.textBaseline = 'middle'; f(); g.restore(); };
		cell(0, () => { g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, C, C); g.fillStyle = '#1f7a4a'; g.fillRect(0, 0, C, 28); for (let r = 0; r < 14; r++) for (let q = 0; q < 6; q++) { g.strokeStyle = '#cdd3d8'; g.strokeRect(q * 43, 34 + r * 16, 43, 16); if ((r * 7 + q * 3) % 4) { g.fillStyle = q ? '#4a545c' : '#1c2a34'; g.fillRect(q * 43 + 6, 39 + r * 16, 14 + (r * 11 + q * 5) % 18, 5); } } g.fillStyle = '#3a7fd0'; for (let q = 0; q < 6; q++) g.fillRect(140 + q * 15, 210 - q * 9, 10, 30 + q * 9); });
		cell(1, () => { g.fillStyle = '#161a22'; g.fillRect(0, 0, C, C); g.fillStyle = '#20262f'; g.fillRect(0, 0, 52, C); const c = ['#7ab8ff', '#ffb870', '#9fe08a', '#d8a0ff', '#c8d0d8']; for (let r = 0; r < 24; r++) { let x = 62 + (r * 5 % 4) * 11; for (let q = 0; q < 1 + r * 3 % 4; q++) { const w = 14 + (r * 13 + q * 29) % 38; g.fillStyle = c[(r + q * 2) % 5]; g.fillRect(x, 8 + r * 10, w, 4); x += w + 6; } } });
		cell(2, () => { g.fillStyle = '#eef2f6'; g.fillRect(0, 0, C, C); g.fillStyle = '#2a4a7a'; g.fillRect(0, 0, C, 34); g.fillStyle = '#fff'; g.font = `800 17px ${FONT}`; g.fillText('응애포털', 12, 18); g.fillStyle = '#9fc3e6'; g.fillRect(12, 46, 150, 90); g.fillStyle = '#5a8f5a'; g.fillRect(12, 104, 150, 32); for (let r = 0; r < 6; r++) { g.fillStyle = '#5b6670'; g.fillRect(12, 150 + r * 16, 90 + r * 37 % 60, 6); g.fillStyle = '#fff'; g.fillRect(176, 46 + r * 33, 68, 26); } });
		cell(3, () => { g.fillStyle = '#101820'; g.fillRect(0, 0, C, C); g.fillStyle = '#e8eef2'; g.font = `800 22px ${FONT}`; g.fillText('합계', 16, 40); g.font = `900 40px ${FONT}`; g.fillStyle = '#5dff9a'; g.fillText('12,800', 90, 42); for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { g.fillStyle = q === 3 ? '#d8742a' : '#2c4256'; g.fillRect(12 + q * 60, 80 + r * 43, 54, 37); g.fillStyle = '#fff'; g.font = `800 17px ${FONT}`; g.fillText(['김밥', '커피', '빵', '카드', '우유', '라면', '물', '현금', '차', '과자', '잼', '할인', '7', '8', '9', '확인'][r * 4 + q], 22 + q * 60, 99 + r * 43); } });
		cell(4, () => { const s = g.createLinearGradient(0, 0, 0, C); s.addColorStop(0, '#1a0a4a'); s.addColorStop(.6, '#d0408a'); s.addColorStop(.61, '#10061e'); s.addColorStop(1, '#2a0a4a'); g.fillStyle = s; g.fillRect(0, 0, C, C); g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(128, 130, 44, 0, 7); g.fill(); g.strokeStyle = '#ff5ad8'; g.lineWidth = 2; for (let q = -8; q <= 8; q++) { g.beginPath(); g.moveTo(128, 154); g.lineTo(128 + q * 60, C); g.stroke(); } for (let q = 0; q < 6; q++) { const y = 156 + q * q * 4; g.beginPath(); g.moveTo(0, y); g.lineTo(C, y); g.stroke(); } g.fillStyle = '#fff'; g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.fillText('응애 레이서', 128, 48); g.font = `800 15px ${FONT}`; g.fillText('동전을 넣으세요', 128, 228); });
		cell(5, () => { g.fillStyle = '#1e1a17'; g.fillRect(0, 0, C, C); g.fillStyle = '#f0d9a8'; g.font = `900 26px ${FONT}`; g.fillText('오늘의 메뉴', 14, 30); const l = [['아메리카노', '4.0'], ['카페라떼', '4.8'], ['바닐라라떼', '5.2'], ['자몽에이드', '5.8'], ['크루아상', '4.5'], ['당근케이크', '6.5'], ['딸기케이크', '7.0']]; l.forEach(([a, b], i) => { g.font = `700 19px ${FONT}`; g.fillStyle = '#f7f1e6'; g.fillText(a, 16, 68 + i * 27); g.fillStyle = '#e8b45a'; g.fillText(b, 206, 68 + i * 27); }); });
		cell(6, () => { const s = g.createLinearGradient(0, 0, C, C); s.addColorStop(0, '#0a2a6a'); s.addColorStop(1, '#7a1a6a'); g.fillStyle = s; g.fillRect(0, 0, C, C); g.fillStyle = '#ffffff18'; for (let q = 0; q < 9; q++) { g.beginPath(); g.arc(q * 71 % C, q * 113 % C, 16 + q * 5, 0, 7); g.fill(); } g.textAlign = 'center'; g.font = `900 25px ${FONT}`; g.lineWidth = 5; g.strokeStyle = '#000a'; for (const [t, y, c] of [['밤바다 불빛 아래', 160, '#ffe24a'], ['너와 걷던 이 거리', 200, '#fff']]) { g.strokeText(t, 128, y); g.fillStyle = c; g.fillText(t, 128, y); } g.font = `800 18px ${FONT}`; g.fillText('♪ 부두의 노래', 128, 60); });
		cell(7, () => { g.fillStyle = '#05100c'; g.fillRect(0, 0, C, C); const w = (y, c, f) => { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); for (let x = 0; x < 180; x++) g.lineTo(x + 8, y - f(x)); g.stroke(); }; w(70, '#4aff7a', x => { const t = x % 45; return t > 18 && t < 21 ? 40 : t >= 21 && t < 24 ? -14 : Math.sin(t / 7) * 3; }); w(150, '#4ac8ff', x => Math.abs(Math.sin(x / 14)) * 24); w(220, '#ffe24a', x => Math.sin(x / 20) * 12); g.font = `900 36px ${FONT}`; for (const [t, y, c] of [['72', 60, '#4aff7a'], ['98', 140, '#4ac8ff'], ['16', 212, '#ffe24a']]) { g.fillStyle = c; g.fillText(t, 198, y); } });
	});
}
addMat('show', () => { const t = showSheet(); return new THREE.MeshStandardMaterial({ color: 0x050607, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1, roughness: .12 }); });
const remap = (g, u0, v0, u1, v1) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); return g; };
export const show = (w, h, i) => remap(new THREE.PlaneGeometry(w, h), (i % 4 + .01) / 4, 1 - (Math.floor(i / 4) + .99) / 2, (i % 4 + .99) / 4, 1 - (Math.floor(i / 4) + .01) / 2);
// one of the eight photographs, cut to the shape of the frame
export function photo(w, h, i) { const u = i % 4 / 4, v = 1 - (Math.floor(i / 4 % 2) + 1) / 2, a = w / h, k = Math.min(1, a / 1.6), q = Math.min(1, 1.6 / a); return remap(new THREE.PlaneGeometry(w, h), u + (.5 - k * .49) / 4, v + (.5 - q * .49) / 2, u + (.5 + k * .49) / 4, v + (.5 + q * .49) / 2); }

// ---------------------------------------------------------------- packages
const cellUV = i => [i % COLS / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS, 1 / COLS, 1 / ROWS];
const faces = (g, i, per) => { // front and back show the picture, the other sides its left edge
	const [u, v, a, b] = cellUV(i), uv = g.attributes.uv, N = g.attributes.normal; for (let k = 0; k < uv.count; k++) { const f = Math.abs(N.getZ(k)) > .5; uv.setXY(k, u + a * (f ? .01 + .98 * uv.getX(k) : .03), v + b * (.02 + .96 * (Math.abs(N.getY(k)) > .5 ? .95 : uv.getY(k)))); } return g;
};
const SIZE = { bag: [.17, .23, .07], box: [.16, .22, .06], cup: [.052, .09], carton: [.075, .2, .075], can: [.033, .12], label: [.033, .21], tin: [.042, .06] };
function pack(i) { // adds one package standing at the origin
	const kind = PACKS[i][0], k = kit(), [w, h, d] = SIZE[kind], [u, v, a, b] = cellUV(i);
	const wrap = (g, turns = 2) => { const uv = g.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, u + a * (.01 + .98 * Math.abs(uv.getX(q) * turns % 2 > 1 ? 2 - uv.getX(q) * turns % 2 : uv.getX(q) * turns % 2)), v + b * (.02 + .96 * uv.getY(q))); return g; };
	const tube = (r1, r2, h2, s = 10) => wrap(new THREE.CylinderGeometry(r1, r2, h2, s, 1, true));
	if (kind === 'bag') { const g = new THREE.BoxGeometry(w, h, d, 3, 5, 1), P = g.attributes.position; for (let q = 0; q < P.count; q++) { const y = P.getY(q) / h * 2, x = P.getX(q) / w * 2; P.setZ(q, P.getZ(q) * Math.sqrt(Math.max(.004, 1 - Math.pow(Math.abs(y), 3))) * (1 - .55 * x * x)); P.setX(q, P.getX(q) * (1 - .05 * (1 - y * y))); } const o = faces(g, i); o.computeVertexNormals(); k.add('pack', o, 0, h / 2, 0); }
	else if (kind === 'box') k.add('pack', faces(slab(w, h, d), i), 0, h / 2, 0);
	else if (kind === 'carton') { k.add('pack', faces(slab(w, h * .78, d), i), 0, h * .39, 0); const g = new THREE.CylinderGeometry(d * .06, d * .707, h * .2, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 1, 1); k.add('gloss:' + PACKS[i][2], g, 0, h * .88, 0).add('gloss:#ffffff', slab(w, .02, .008), 0, h * .985, 0); }
	else if (kind === 'cup') k.add('pack', tube(w, w * .74, h, 12), 0, h / 2, 0).add('gloss:' + PACKS[i][3], cyl(w * 1.04, w * 1.04, .004, 12), 0, h, 0);
	else if (kind === 'can') k.add('pack', tube(w, w, h * .9), 0, h * .5, 0).add('metal', turned([[w, h * .95], [w * .82, h], [w * .8, h * .985], [0, h * .985]], 10)).add('metal', cyl(w, w * .84, h * .05, 10), 0, h * .025, 0);
	else if (kind === 'tin') k.add('pack', tube(w, w, h * .9), 0, h * .5, 0).add('metal', cyl(w * 1.02, w * 1.02, h * .06, 10), 0, h * .97, 0);
	else { const c = PACKS[i][2]; k.add('pack', tube(w * 1.01, w * 1.01, h * .34), 0, h * .46, 0).add('gloss:' + c, turned([[w * .94, 0], [w, .02], [w, h * .62], [w * .9, h * .7], [w * .42, h * .86], [w * .42, h * .92]], 10)).add('gloss:' + PACKS[i][3], cyl(w * .5, w * .5, h * .08, 8), 0, h * .95, 0); }
	return k;
}
const made = {}; const one = i => made[i] ||= pack(i);
export const AISLES = { snack: [0, 1, 2, 3, 4, 5], meal: [8, 9, 10, 11, 24, 25], home: [6, 7, 24, 25, 28, 6], drink: [16, 17, 18, 19, 20, 21, 22, 23], dairy: [12, 13, 14, 15], drug: [26, 27, 28, 29] };
// a row of packages along x, starting at the left; each kind gets a few places next to each other
export function row(k, list, width, y, z, seed = 0, deep = 1, ry = 0) {
	let x = -width / 2, n = seed;
	while (true) {
		const i = list[n++ % list.length], [w, , d] = SIZE[PACKS[i][0]], step = (d ? w : w * 2) + .012, dz = (d || w * 2) + .01, many = Math.max(2, Math.round(.34 / step)); if (x + step > width / 2) break;
		for (let q = 0; q < many && x + step <= width / 2 + .001; q++, x += step) for (let r = 0; r < ((n * 7 + q * 5 + seed) % 11 ? deep : Math.max(1, deep - 1)); r++) { const c = Math.cos(ry), s = Math.sin(ry), lx = x + step / 2, lz = z - r * dz * 1; k.put(one(i), lx * c + lz * s, y, -lx * s + lz * c, ry + ((q * 13 + n) % 5 - 2) * .02); }
		x += .015;
	}
	return k;
}
// the same row seen from far away: only the fronts
export function rowFar(k, list, width, y, z, seed = 0, ry = 0) {
	let x = -width / 2, n = seed; const c = Math.cos(ry), s = Math.sin(ry);
	while (true) { const i = list[n++ % list.length], [w, h, d] = SIZE[PACKS[i][0]], step = (d ? w : w * 2) + .012, many = Math.min(Math.max(2, Math.round(.34 / step)), Math.floor((width / 2 - x) / step)); if (many < 1) break; for (let q = 0; q < many; q++, x += step) { const lx = x + step / 2; k.add('pack', faces(new THREE.PlaneGeometry(step - .012, h), i), lx * c + z * s, y + h / 2, -lx * s + z * c, 0, ry); } x += .015; }
	return k;
}
export const strip = (w, i = 0) => { const [u, v, a, b] = cellUV(30), g = slab(w, .045, .012); const uv = g.attributes.uv, N = g.attributes.normal, n = Math.min(4, w / .3) / 4; for (let q = 0; q < uv.count; q++) { const f = Math.abs(N.getZ(q)) > .5; uv.setXY(q, u + a * (f ? uv.getX(q) * n : .01), v + b * (f ? (i % 4 + .08 + uv.getY(q) * .84) / 4 : .01)); } return g; };

// ---------------------------------------------------------------- books
export function books(k, width, y, z, seed = 0, fill = 1) {
	const [u, v, a, b] = cellUV(31); let x = -width / 2, n = seed * 7 + 3;
	while (x < -width / 2 + width * fill) {
		n = (n * 1103 + 12345) % 65521; const w = .022 + n % 23 / 1000, h = .2 + n % 7 * .012, d = .15 + n % 3 * .012; if (x + w > width / 2) break;
		const g = slab(w, h, d), uv = g.attributes.uv, N = g.attributes.normal, s = n % 16, lean = n % 29 === 0 ? .14 : 0;
		for (let q = 0; q < uv.count; q++) uv.setXY(q, u + a * (Math.abs(N.getZ(q)) > .5 ? (s + uv.getX(q)) / 16 : (s + .5) / 16), v + b * (Math.abs(N.getZ(q)) > .5 ? uv.getY(q) : .03));
		k.add('pack', g, x + w / 2 + lean * .1, y + h / 2, z + .09 - d / 2, 0, 0, -lean); x += w + (lean ? .03 : .0015);
	}
	return k;
}
export function lying(k, x, y, z, n, seed = 0, ry = 0) { const [u, v, a, b] = cellUV(31); for (let i = 0; i < n; i++) { const g = slab(.15 + (i + seed) % 3 * .015, .026, .21), uv = g.attributes.uv, s = (seed * 5 + i * 3) % 16; for (let q = 0; q < uv.count; q++) uv.setXY(q, u + a * (s + .5) / 16, v + b * .03); k.add('pack', g, x, y + .014 + i * .027, z, 0, ry + (i * 37 % 7 - 3) * .06); } return k; }

// ---------------------------------------------------------------- clothes: a cut-out with folds. dir 0 = seen from the front, 1 = edge on (on a rail)
const CUT = {
	tee: [[.08, .72], [.2, .67], [.33, .48], [.25, .43], [.19, .52], [.2, 0]], shirt: [[.07, .76], [.19, .7], [.27, .3], [.28, .1], [.21, .1], [.19, .5], [.2, -.04]], coat: [[.07, .78], [.21, .72], [.29, .3], [.3, .06], [.22, .06], [.2, .45], [.25, -.4]],
	dress: [[.06, .74], [.16, .7], [.2, .58], [.13, .3], [.26, -.36]], pants: [[.17, .7], [.19, .3], [.18, -.3], [.03, -.3], [.02, .42]],
};
const cuts = {};
function garment(type) {
	if (cuts[type]) return cuts[type]; const p = CUT[type], s = new THREE.Shape(); s.moveTo(0, type === 'pants' ? .7 : p[0][1] - .05); for (const [x, y] of p) s.lineTo(x, y); if (type === 'pants') s.lineTo(-.02, .42); for (const [x, y] of [...p].reverse()) s.lineTo(-x, y); s.closePath();
	const g = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelThickness: .018, bevelSize: .014, bevelSegments: 2, curveSegments: 1, steps: 1 }).translate(0, 0, -.01);
	const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, P.getZ(i) * (1 + Math.max(0, .5 - y) * .4) + Math.sin(x * 38 + y * 4) * .012 * Math.min(1, Math.max(0, .75 - y))); } g.computeVertexNormals(); return cuts[type] = g;
}
export const WEAR = ['#26303c', '#e9e4da', '#8a3a34', '#5c6a4a', '#c9a878', '#3c5878', '#b9bcc0', '#1c1c1f', '#d8b8b0', '#6a4a3a', '#7f93a5', '#e2c65a'];
export function hang(k, type, col, x, y, z, ry = 0) {
	const s = Math.sin(ry), c = Math.cos(ry); k.add('dye:' + col, garment(type).clone(), x, y - .82, z, 0, ry); // y: the rail
	return k.add('metal', new THREE.TorusGeometry(.02, .0022, 4, 8, 4.4), x, y, z, 0, ry + Math.PI / 2 * 0).add('dark', slab(.32, .012, .012), x, y - .07, z, 0, ry);
}
export function folded(k, col, x, y, z, n = 4, w = .26) { for (let i = 0; i < n; i++) k.add('dye:' + (Array.isArray(col) ? col[i % col.length] : col), box(w, .032, .3, .014), x + (i % 2 - .5) * .006, y + .018 + i * .033, z); return k; }
