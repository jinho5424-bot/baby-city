// Makes src/skyline.json: the boxes that stand in for far cities. Run it in the page of a started game (Playwright: ev = page.evaluate) after changing blocks.js or the seeds in land2.js.
import fs from 'fs';
export default async ({ ev, log }) => {
  const r = await ev(async () => { const g = __game, c = g.continent, P = g.player(), out = {}, skins = [], times = []; const M = g.world.materials;
    for (const q of c.items) if (q.kind === 'block') { const b = q.block, t = performance.now(); if (q.on) { P.pos.set(300, 0, 300); c.update(P.pos); }
      q.build(q); times.push([Math.round(performance.now() - t), b.kind, b.city || b.pad?.id]); const L = q.on.lists.get(g.world.solids) || [], R = [];
      for (const s of L) { if (s.kind !== 'building' || s.noProxy || s.h - (b.y || 0) < 4 || s.x1 - s.x0 < 3 || s.z1 - s.z0 < 3) continue; const sk = s.skin || 'office'; let i = skins.indexOf(sk); if (i < 0) i = skins.push(sk) - 1; const e = [s.x0 - b.x0, s.z0 - b.z0, s.x1 - s.x0, s.z1 - s.z0, s.h + (s.gable ? s.gable.rise * .5 : 0)].map(v => Math.round(v * 2)); e.push(i); if (s.tint != null) e.push(typeof s.tint === 'number' ? s.tint : new g.player.constructor() && s.tint); R.push(e); }
      out[b.id] = R; c.redo(); }
    times.sort((a, b) => b[0] - a[0]); return { sky: { skins, blocks: out }, times: times.slice(0, 12), missing: skins.filter(s => !M[s]) }; });
  fs.writeFileSync('/tmp/skyline.json', JSON.stringify(r.sky)); log(JSON.stringify(r.times), r.missing, Object.values(r.sky.blocks).flat().length, JSON.stringify(r.sky).length, JSON.stringify(Object.values(r.sky.blocks).slice(0, 3)).slice(0, 400));
};
