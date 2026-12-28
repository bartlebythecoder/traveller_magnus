'use strict';
// Elliptical orbits in the orrery (js/system_viewer.js, v0.24.0). For MgT2E, AoW and both old
// saves: the Distances positions follow the recorded eccentricity, the Linear view draws exactly
// that shape, worlds keep Kepler's timing round it, and in the log view orbits cross exactly
// where the recorded ones do and worlds on orbits that don't cross never overlap. CT, T5 and RTT stay circular. About a minute.
// Usage (from the repo root): node utilities/orrery_ellipse_check.js [--systems N]   (default 40 each)
const { run, OUT } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
const at = process.argv.indexOf('--systems');
const N = at > 0 ? +process.argv[at + 1] : 40;
run(async H => {
  const { page, rec, errs } = H;
  const sweep = (prefix, n) => page.evaluate(async ([prefix, n]) => {
    const raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const o = { systems: 0, worlds: 0, ecc: 0, over02: 0, maxE: 0, shape: 0, timed: 0, views: 0, stretched: 0, whole: 0, visible: 0, crossers: 0, pairs: 0, crossPairs: 0, excused: 0, met: 0, halfSize: 0, bad: [] };
    const hexes = [...hexStates.keys()].filter(k => k.startsWith(prefix)).filter(k => {
      const s = SystemViewer.normalizeSystem(hexStates.get(k)); return s && s.worlds.some(w => w.au > 0);
    }).slice(0, n);
    for (const id of hexes) {
      SystemViewer.open(id); if (!SystemViewer.isOpen()) continue;
      const box = document.getElementById('system-viewer-overlay');
      [...box.querySelectorAll('button')].find(x => x.textContent === '⏸').click();
      const [Y, D] = box.querySelectorAll('input[type=number]');
      const date = async (y, d) => { Y.value = y; Y.dispatchEvent(new Event('change')); D.value = d; D.dispatchEvent(new Event('change')); await raf(); };
      const lin = [...box.querySelectorAll('input[type=checkbox]')].find(c => /Linear/.test(c.parentElement.textContent));
      o.systems++;
      const btn = document.getElementById('sv-dist-btn'), real = !btn.disabled;
      if (real) btn.click();
      const seen = new Map();
      for (const [y, d] of [[0, 1], [0, 40], [1, 200], [7, 77], [1105, 300]]) {
        await date(y, d);
        const g = SystemViewer.debugDisc(); o.views++;
        for (let i = 0; i < g.discs.length; i++) {
          const a = g.discs[i];
          for (const s of g.stars) if (Math.hypot(a.cx - s.cx, a.cy - s.cy) < a.r + s.r - 0.25) o.bad.push([id, y, a.name, 'on star']);
          if (!a.crosses) for (const b of g.belts) if (Math.abs(Math.hypot(a.cx - b.cx, a.cy - b.cy) - b.r) < a.r - 0.25) o.bad.push([id, y, a.name, 'on belt', b.name]);
          for (let j = i + 1; j < g.discs.length; j++) { const b = g.discs[j];
            if (Math.hypot(a.cx - b.cx, a.cy - b.cy) < a.r + b.r - 0.25) {
              if (a.crosses || b.crosses) o.met++; else o.bad.push([id, y, a.name, b.name, 'overlap']); } }
        }
        if (!real) continue;
        const p = SystemViewer.debugDistances();
        if (y === 0 && d === 1) {
          const es = p.worlds.map(w => w.ecc); o.worlds += es.length; o.ecc += es.filter(e => e > 0).length;
          o.over02 += es.filter(e => e > 0.2).length; o.maxE = Math.max(o.maxE, ...es);
          for (const q of g.orbits) {
            if (!q.crosses && q.e > q.trueE + 1e-9) o.bad.push([id, q.name, 'drawn more stretched than recorded']);
            if (q.crosses) o.crossers++;
            if (q.trueE > 0.1) { o.stretched++; if (q.e > q.trueE - 1e-6) o.whole++; if (q.r * q.e >= 10) o.visible++; }
          }
          // Drawn crossings against the recorded ones, for every pair with a crossing world
          const flips = (a, b, A, e) => (A(a) * (1 - a[e]) - A(b) * (1 - b[e])) * (A(a) * (1 + a[e]) - A(b) * (1 + b[e]));
          g.orbits.forEach((a, i) => g.orbits.slice(i + 1).forEach(b => {
            if (a.star !== b.star || !(a.crosses || b.crosses)) return;
            const real = flips(a, b, q => q.au, 'trueE'), drawn = flips(a, b, q => q.r, 'e');
            o.pairs++; if (real < 0) o.crossPairs++;
            if (Math.abs(real) <= 1e-9 || Math.sign(real) === Math.sign(drawn)) return;
            // Two limits on purpose: a world is never drawn on its star, and nearly round
            // orbits that cross (worlds sharing one orbit) are pushed apart instead.
            const atStar = [a, b].some(q => q.crosses && q.r * (1 - q.e) < 40);
            const pushed = [a, b].some(q => !q.crosses && g.orbits.some(p => p !== q && !p.crosses && p.star === q.star && flips(p, q, z => z.au, 'trueE') <= 0));
            if (atStar || pushed) { o.excused++; return; }
            o.bad.push([id, a.name, b.name, real < 0 ? 'should cross' : 'should not cross', a, b]);
          }));
          if (g.bodyFit < 0.51) o.halfSize++;
        }
        for (const w of p.worlds) {
          const s = p.stars[w.starIdx], r = Math.hypot(w.x - s.x, w.y - s.y) / (w.au * 149.59787);
          if (r < 1 - w.ecc - 1e-6 || r > 1 + w.ecc + 1e-6) o.bad.push([id, w.name, 'outside its orbit', r, w.ecc]);
          // Back from the position to the mean anomaly, for each side the orbit could point:
          // one of the two must fit the ellipse and advance evenly with time on every date.
          const t = y + (d - 1) / 365.25, ang = Math.atan2(w.y - s.y, w.x - s.x);
          const k = w.name + '|' + w.au, l = seen.get(k) || { name: w.name, e: w.ecc, pts: [] };
          l.pts.push([t, r, ang]); seen.set(k, l);
        }
      }
      const src = SystemViewer.normalizeSystem(hexStates.get(id)).worlds;
      for (const l of seen.values()) {
        const same = src.filter(w => w.name === l.name);
        if (!(l.e > 0) || same.length !== 1 || !(same[0].periodYears > 0)) continue;
        const e = l.e, P = same[0].periodYears, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
        const fits = [0, Math.PI].some(peri => {
          const M = l.pts.map(([t, r, a]) => { const nu = wrap(a - peri);
            if (Math.abs(r - (1 - e * e) / (1 + e * Math.cos(nu))) > 1e-6) return null;
            const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
            return E - e * Math.sin(E); });
          return M.every((m, i) => m != null && Math.abs(wrap(m - M[0] - 2 * Math.PI * (l.pts[i][0] - l.pts[0][0]) / P)) < 1e-3);
        });
        o.timed++; if (!fits) o.bad.push([id, l.name, 'not on its ellipse in time', e]);
      }
      if (real) {
        lin.checked = true; lin.dispatchEvent(new Event('change')); await raf();
        const g = SystemViewer.debugDisc(), p = SystemViewer.debugDistances();
        const cs = p.worlds.filter(w => w.starIdx === 0 && !w.isBelt).map(w => {
          const m = g.discs.filter(x => x.name === w.name && x.type !== 'Moon');
          return m.length === 1 && p.worlds.filter(x => x.name === w.name).length === 1
            ? { w, x: m[0].cx - g.canvasW / 2, y: m[0].cy - g.canvasH / 2 } : null; }).filter(Boolean);
        // one scale, px per Mkm, for every world
        const big = cs.slice().sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y))[0];
        if (big) { const k = Math.hypot(big.x, big.y) / Math.hypot(big.w.x, big.w.y);
          for (const c of cs) { o.shape++; if (Math.hypot(c.x - c.w.x * k, c.y - c.w.y * k) > 0.05) o.bad.push([id, c.w.name, 'linear place off']); }
          for (const c of cs) if (Math.hypot(c.x, c.y) > g.canvasH / 2) o.bad.push([id, c.w.name, 'off screen']); }
        lin.checked = false; lin.dispatchEvent(new Event('change'));
      }
      SystemViewer.close();
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 6);
    return o;
  }, [prefix, n]);

  for (const f of ['solo_6_2026_05_31.json', 'solo_6_2026_11_15.json']) {
    await H.load('sectors/' + f);
    const o = await sweep('', N);
    rec(`old save ${f}`, o.systems > 0 && !o.badCount ? 'PASS' : 'FAIL', JSON.stringify(o));
  }
  await page.evaluate(() => hexStates.clear());
  await page.evaluate(`(${GEN_SRC})()`);
  const other = errs.filter(e => !/^DIALOG:This will completely overwrite/.test(e)); H.clearErrs(); errs.push(...other);
  for (const [sub, ed, ell] of [['A', 'MgT2E', 1], ['E', 'AoW', 1], ['B', 'CT', 0], ['C', 'T5', 0], ['D', 'RTT', 0]]) {
    const o = await sweep(`18-${sub}-`, ell ? N : Math.min(N, 12));
    rec(ed, o.systems > 5 && !o.badCount && (ell ? o.ecc > 20 && o.timed > 20 && o.visible > 0 : o.ecc === 0) ? 'PASS' : 'FAIL', JSON.stringify(o));
  }
  rec('no page errors', errs.length ? 'FAIL' : 'PASS', errs.join(' | ').slice(0, 400));
});
