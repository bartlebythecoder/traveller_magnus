'use strict';
// The orrery's Simple orbits switch (js/system_viewer.js, v0.24.0): every orbit a plain circle in
// one plane, laid out as if the system recorded no ellipse or incline; nothing overlaps; Distances
// and the system untouched; remembered; exported images and GIFs follow it. About a minute.
// Usage (from the repo root): node utilities/orrery_simple_check.js
const path = require('path');
const { run, OUT } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
run(async H => {
  const { page, rec, errs } = H;
  const helpers = () => page.evaluate(() => {
    window.raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.box = () => document.getElementById('system-viewer-overlay');
    window.openPaused = async id => { SystemViewer.open(id); [...box().querySelectorAll('button')].find(x => x.textContent === '⏸').click(); await raf(); };
    window.simple = async on => { const c = document.getElementById('sv-simple-orbits'); if (c.checked !== on) c.click(); await raf(); };
    window.tilt = async v => { const s = document.getElementById('sv-tilt'); s.value = v; s.dispatchEvent(new Event('input')); await raf(); };
    window.year = async v => { const y = box().querySelector('input[type=number]'); y.value = v; y.dispatchEvent(new Event('change')); await raf(); };
    window.shape = g => JSON.stringify([g.discs, g.stars, g.belts].map(l => l.map(b => [b.name, b.cx, b.cy, b.r])));
  });
  const sweep = (prefix, n, lean) => page.evaluate(async ([prefix, n, lean]) => {
    const o = { systems: 0, eccentric: 0, leaning: 0, wereCrossing: 0, dirs: 0, bad: [] };
    const orbital = st => { const s = SystemViewer.normalizeSystem(st); return s ? s.stars.slice(1).concat(s.worlds).filter(b => b.eccentricity > 0 || b.inclination > 0) : []; };
    const ids = [...hexStates.keys()].filter(k => k.startsWith(prefix) && orbital(hexStates.get(k)).length).slice(0, n);
    for (const id of ids) {
      const need = (ok, what, more) => { if (!ok) o.bad.push([id, what, more]); };
      const st = hexStates.get(id), key = st.aowSystem ? 'aowSystem' : 'mgtSystem';
      if (lean) { const w = st[key].worlds.find(w => /Terr|Gas/.test(w.type)); if (w) w.inclination = 40; if (st[key].stars[1]) st[key].stars[1].inclination = 30; }
      const data = JSON.stringify(st), all = orbital(st); o.systems++;
      o.eccentric += all.filter(b => b.eccentricity > 0).length; o.leaning += all.filter(b => b.inclination > 0).length;
      await openPaused(id); document.getElementById('sv-dist-btn').click(); await raf();
      const rows = () => JSON.stringify(SystemViewer.debugDistances().rows), note = () => /Simple orbits is on/.test(document.getElementById('sv-distances').textContent);
      const before = SystemViewer.debugDisc(), d0 = rows(); o.wereCrossing += before.orbits.filter(q => q.crosses).length;
      need(!note(), 'note while off');
      await simple(true);
      const d = SystemViewer.debugDistances(); need(rows() === d0, 'Distances changed'); need(note(), 'no note');
      const g = SystemViewer.debugDisc();
      need(g.orbits.every(q => q.e === 0 && !q.crosses), 'an orbit not a plain circle');
      // Each world stands in its true direction from its star
      d.worlds.forEach(w => { const b = g.discs.filter(x => x.name === w.name && x.type !== 'Moon'), S = d.stars[w.starIdx], s = g.stars.filter(x => x.name === S.name);
        if (b.length !== 1 || s.length !== 1 || w.isBelt || w.lean) return;
        const t = Math.atan2(b[0].cy - s[0].cy, b[0].cx - s[0].cx) - Math.atan2(w.y - S.y, w.x - S.x); o.dirs++; need(Math.abs(Math.sin(t)) < 1e-4 && Math.cos(t) > 0, 'direction of ' + w.name, t); });
      for (const y of [0, 3, 77, 1105]) {
        await year(y); const q = SystemViewer.debugDisc();
        q.discs.forEach((a, i) => { q.discs.slice(i + 1).concat(q.stars).forEach(b => { if (Math.hypot(a.cx - b.cx, a.cy - b.cy) < a.r + b.r - 0.25) need(false, 'overlap', [y, a.name, b.name]); }); });
      }
      await year(0);
      // Tilted, everything lies in the one plane
      await tilt(60); const T = SystemViewer.debugDisc(), k = Math.tan(Math.PI / 3), zero = T.stars[0];
      T.stars.concat(T.discs).forEach(b => need(Math.abs((b.z - zero.z) - (b.cy - zero.cy) * k) < 0.01, 'out of the plane: ' + b.name)); await tilt(0);
      const lin = [...box().querySelectorAll('input[type=checkbox]')].find(c => /Linear/.test(c.parentElement.textContent));
      lin.click(); await raf(); need(SystemViewer.debugDisc().orbits.every(q => q.e === 0), 'Linear not circles'); lin.click(); await raf();
      await simple(false);
      need(shape(SystemViewer.debugDisc()) === shape(before), 'not the same once unticked'); need(!note(), 'note stays'); need(rows() === d0, 'Distances changed for good');
      SystemViewer.close(); need(JSON.stringify(st) === data, 'the system changed');
      // Rings exactly where a system with no ellipse or incline recorded has them (the view before v0.24.0)
      const bare = JSON.parse(data); /* E: an AoW companion star's */ (function strip(x) { if (x && typeof x === 'object') { delete x.eccentricity; delete x.inclination; delete x.E; Object.values(x).forEach(strip); } })(bare);
      hexStates.set(id, bare); await openPaused(id); const old = SystemViewer.debugDisc(); SystemViewer.close(); hexStates.set(id, st);
      const rings = v => JSON.stringify([v.orbits.map(q => [q.name, q.r]), v.discs.map(b => [b.name, b.r]), v.belts.map(b => b.r), v.bodyFit]);
      need(old.orbits.every(q => q.e === 0) && rings(old) === rings(g), 'rings not as without ellipses');
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 5); return o;
  }, [prefix, n, lean]);
  const judge = (name, o, min) => rec(name, o.systems >= min && o.eccentric > 10 && o.dirs > 10 && !o.badCount ? 'PASS' : 'FAIL', JSON.stringify(o));

  await H.load('sectors/solo_6_2026_11_15.json'); await helpers();
  judge('old save', await sweep('', 12, true), 10);
  await page.evaluate(() => hexStates.clear());
  await page.evaluate(`(${GEN_SRC})()`);
  const other = errs.filter(e => !/^DIALOG:This will completely overwrite/.test(e)); H.clearErrs(); errs.push(...other);
  let o = await sweep('18-A-', 25, true); judge('MgT2E, some worlds and stars inclined', o, 15);
  rec('some of those orbits crossed before', o.wereCrossing > 0 && o.leaning > 10 ? 'PASS' : 'FAIL', JSON.stringify([o.wereCrossing, o.leaning]));
  judge('AoW', await sweep('18-E-', 12, false), 6);

  // Editions with circles only: the switch changes nothing
  o = await page.evaluate(async () => { const o = { n: 0, bad: [] };
    for (const sub of ['B', 'C', 'D']) for (const id of [...hexStates.keys()].filter(k => k.startsWith(`18-${sub}-`) && SystemViewer.normalizeSystem(hexStates.get(k))).slice(0, 5)) {
      await openPaused(id); const a = shape(SystemViewer.debugDisc()); await simple(true); if (shape(SystemViewer.debugDisc()) !== a) o.bad.push(id); await simple(false); SystemViewer.close(); o.n++; }
    return o; });
  rec('CT, T5 and RTT are unchanged', o.n > 10 && !o.bad.length ? 'PASS' : 'FAIL', JSON.stringify(o));

  // Exported image and GIF follow it
  const pick = await page.evaluate(() => [...hexStates.keys()].find(k => k.startsWith('18-A-') && ((SystemViewer.normalizeSystem(hexStates.get(k)) || {}).worlds || []).some(w => w.type !== 'Planetoid Belt' && w.eccentricity > 0.3)));
  o = await page.evaluate(async id => {
    const st = hexStates.get(id), same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    const both = async () => { const s = await SystemViewer.renderSnapshot(st, 900, 500, { hexId: id }); return [s, (await SystemViewer.renderGif({ width: 480, seconds: 1, fps: 10 })).bytes]; };
    await openPaused(id); const a = await both(); await simple(true); const b = await both(); await simple(false); const c = await both(); SystemViewer.close();
    const shut = () => SystemViewer.renderSnapshot(st, 900, 500, { hexId: id }), off = await shut();   // as the exporters run, viewer closed
    await openPaused(id); await simple(true); SystemViewer.close(); const on = await shut();
    return { imageChanges: !same(a[0], b[0]), gifChanges: !same(a[1], b[1]), imageBack: same(a[0], c[0]), gifBack: same(a[1], c[1]), viewerClosed: !same(on, off) };
  }, pick);
  rec('exported image and GIF follow it', Object.values(o).every(Boolean) ? 'PASS' : 'FAIL', JSON.stringify(o));

  // Pictures, then: remembered over a reload, and so is unticking it
  await page.evaluate(async id => { await openPaused(id); }, pick); await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, 'simple_on.png') });
  await page.evaluate(() => simple(false)); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, 'simple_off.png') });
  await page.evaluate(async () => { await simple(true); SystemViewer.close(); });
  const kept = [];
  for (const next of [false, null]) {
    await page.reload({ waitUntil: 'networkidle' }); await H.load('sectors/solo_6_2026_11_15.json'); await helpers();
    kept.push(await page.evaluate(async next => { const id = [...hexStates.keys()].find(k => hexStates.get(k).mgtSystem); await openPaused(id); const v = document.getElementById('sv-simple-orbits').checked; if (next !== null) await simple(next); SystemViewer.close(); return v; }, next));
  }
  rec('remembered over a reload, both ways', kept.join() === 'true,false' ? 'PASS' : 'FAIL', kept.join());
  rec('no page errors', errs.length ? 'FAIL' : 'PASS', errs.join(' | ').slice(0, 400));
});
