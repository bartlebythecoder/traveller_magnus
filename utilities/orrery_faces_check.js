'use strict';
// The orrery's shaded looks (js/system_viewer.js, v0.24.0): each world lit from its star and wearing
// its own face, giants in the System Sheet's colors, at most one face made per frame, frame time,
// the GIF, and the exported image (plain below Full UWP). About a minute.
// Usage (from the repo root): node utilities/orrery_faces_check.js
const path = require('path');
const { run, OUT } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
run(async H => {
  const { page, rec, errs } = H;
  const ok = (id, pass, detail) => rec(id, pass ? 'PASS' : 'FAIL', typeof detail === 'string' ? detail : JSON.stringify(detail));
  await page.evaluate(() => {
    window.frames = n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f(); });
    window.box = () => document.getElementById('system-viewer-overlay');
    window.cv = () => box().querySelector('canvas');
    window.openPaused = id => { SystemViewer.open(id); [...box().querySelectorAll('button')].find(x => x.textContent === '⏸').click(); };
    window.setTilt = v => { const s = document.getElementById('sv-tilt'); s.value = v; s.dispatchEvent(new Event('input')); };
    window.busiest = (prefix, n) => [...hexStates.keys()].filter(k => k.startsWith(prefix)).map(k => [k, SystemViewer.normalizeSystem(hexStates.get(k))])
      .filter(([, s]) => s && s.worlds.length > 2).sort((a, b) => b[1].worlds.length - a[1].worlds.length).slice(0, n).map(x => x[0]);
  });
  // Mean brightness of the half of each disc toward its star, and of the half away from it
  const sweep = (prefix, n) => page.evaluate(async ([prefix, n]) => {
    const o = { systems: 0, bodies: 0, faced: 0, plain: 0, darkest: 999, wrong: [], missing: [] };
    for (const id of busiest(prefix, n)) {
      openPaused(id); o.systems++;
      const hide = [...box().querySelectorAll('input[type=checkbox]')].filter(c => /Hide (HZ|Moons)/.test(c.parentElement.textContent));
      hide.forEach(c => { c.checked = true; c.dispatchEvent(new Event('change')); });
      await frames(40);
      const g = SystemViewer.debugDisc(), k = cv().width / g.canvasW;
      const img = cv().getContext('2d').getImageData(0, 0, cv().width, cv().height), sys = SystemViewer.normalizeSystem(hexStates.get(id));
      for (const d of g.discs) {
        const w = sys.worlds.filter(w => w.name === d.name); if (w.length !== 1 || !d.name) continue;
        const st = g.stars.find(s => s.name === (sys.stars[w[0].orbitType === 'P-Type' ? 0 : w[0].parentStarIdx || 0] || {}).name);
        if (!st || Math.hypot(d.cx - st.cx, d.cy - st.cy) < st.r * 5 + d.r) continue;   // the star's glow lights the sky there
        const f = SystemViewer.debugFace(d.name);
        if (d.rocky || d.type === 'Gas Giant') { if (f && f.canvas) o.faced++; else o.missing.push([id, d.name]); } else o.plain++;
        const L = Math.hypot(st.cx - d.cx, st.cy - d.cy), ux = (st.cx - d.cx) / L, uy = (st.cy - d.cy) / L;
        let near = 0, far = 0, nn = 0, nf = 0;
        for (let y = -d.r; y <= d.r; y += 0.5) for (let x = -d.r; x <= d.r; x += 0.5) {
          if (Math.hypot(x, y) > d.r - 0.7) continue;
          const i = (Math.floor((d.cy + y) * k) * img.width + Math.floor((d.cx + x) * k)) * 4, v = img.data[i] + img.data[i + 1] + img.data[i + 2], t = x * ux + y * uy;
          if (t > 0.3) { near += v; nn++; } else if (t < -0.3) { far += v; nf++; }
        }
        if (!nn || !nf) continue;
        o.bodies++; near /= nn * 3; far /= nf * 3; o.darkest = Math.min(o.darkest, Math.round(near));
        if (near <= far) o.wrong.push([id, d.name, d.type, +d.r.toFixed(1), Math.round(near), Math.round(far)]);
      }
      SystemViewer.close();
    }
    o.wrongCount = o.wrong.length; o.wrong = o.wrong.slice(0, 6); o.missingCount = o.missing.length; o.missing = o.missing.slice(0, 4);
    return o;
  }, [prefix, n]);
  // A dark patch of a world's own map can fall on its lit side, so a few may look reversed
  const good = o => o.systems > 3 && o.bodies > 10 && o.wrongCount <= o.bodies * 0.1 && !o.missingCount && o.darkest > 25;

  await H.load('sectors/solo_6_2026_05_31.json');
  let o = await sweep('', 6); ok('old save: lit from the star, faces on', good(o), o);
  await page.evaluate(() => hexStates.clear());
  await page.evaluate(`(${GEN_SRC})()`);
  const other = errs.filter(e => !/^DIALOG:This will completely overwrite/.test(e)); H.clearErrs(); errs.push(...other);
  for (const [sub, ed] of [['A', 'MgT2E'], ['B', 'CT'], ['C', 'T5'], ['D', 'RTT'], ['E', 'AoW']]) { o = await sweep(`18-${sub}-`, 6); ok(`${ed}: lit from the star, faces on`, good(o), o); }

  const r = await page.evaluate(async () => {
    const out = {}, same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    const ids = busiest('18-A-', 40);
    // Giants wear the sheet's colors
    out.giants = 0; out.offColor = 0; out.palettes = new Set();
    for (const id of ids) {
      openPaused(id); await frames(2);
      SystemViewer.normalizeSystem(hexStates.get(id)).worlds.forEach(w => {
        if (w.type !== 'Gas Giant' || !w.name) return; const f = SystemViewer.debugFace(w.name); if (!f) return;
        const px = f.canvas.getContext('2d').getImageData(0, f.canvas.height - 1, 1, 1).data;   // the corner is bare base color
        const own = SystemSheet.gasGiantColors(PlanetRenderer.imageSeed(id, w))[0], best = '#' + [0, 1, 2].map(i => px[i].toString(16).padStart(2, '0')).join('');
        out.giants++; out.palettes.add(own); if (own !== best) out.offColor++; });
      SystemViewer.close();
    }
    out.palettes = out.palettes.size;
    // One face a frame at most
    const id = ids[0]; let last = SystemViewer.debugDisc().faceRenders, start = last; out.maxPerFrame = 0;
    SystemViewer.open(id); [...box().querySelectorAll('button')].find(x => x.textContent === '⏸').click();
    for (let i = 0; i < 80; i++) { await frames(1); const n = SystemViewer.debugDisc().faceRenders; out.maxPerFrame = Math.max(out.maxPerFrame, n - last); last = n; }
    out.faces = last - start; await frames(30); out.settled = SystemViewer.debugDisc().faceRenders === last;
    // Exported image: every face at once, in the hex's own look whether or not the orrery is open;
    // plain, with no face made, in a players' export below Full UWP. A GIF started at once has them all from its first frame
    const st = hexStates.get(id), n0 = SystemViewer.debugDisc().faceRenders; out.leaks = []; out.levels = {};
    const snap = (level, hexId) => SystemViewer.renderSnapshot(st, 900, 500, { level, hexId }), made = () => SystemViewer.debugDisc().faceRenders;
    for (const lv of ['d', 'e', 'f']) { out.levels[lv] = (await snap(lv, id)).length; if (made() !== n0) out.leaks.push(lv); }
    const real = ApproachViewer.renderEvenDisc, hexes = new Set(); ApproachViewer.renderEvenDisc = function (b, h) { hexes.add(h); return real.apply(this, arguments); };
    SystemViewer.close(); const t0 = performance.now(), gm = await snap(null, id); out.snapMs = Math.round(performance.now() - t0); out.levels.gm = gm.length; out.snapFaces = made() - n0;
    const again = await snap(null, id); out.g = same(gm, await snap('g', id)); out.snapSame = same(gm, again); out.snapHex = [...hexes].join() === id;
    ApproachViewer.renderEvenDisc = real; openPaused(id);
    const gif = () => SystemViewer.renderGif({ width: 640, fps: 10, seconds: 0.3 }); const g1 = await gif(); SystemViewer.close();
    openPaused(id); const g2 = await gif(); out.gifSame = same(g1.bytes, g2.bytes); SystemViewer.close();
    return out;
  });
  ok('giants match the System Sheet', r.giants > 20 && !r.offColor && r.palettes > 2, r);
  ok('at most one world face a frame, each made once', r.faces > 5 && r.maxPerFrame === 1 && r.settled, '');
  ok('exported image has every face, in its own hex', r.snapFaces > 5 && r.snapSame && r.snapHex && r.g, '');
  ok('players\' export below Full UWP stays plain', !r.leaks.length, '');
  ok('GIF has every face from the first frame', r.gifSame, '');

  // Frame time, whole system and zoomed in on belts and worlds
  const t = {}; const id = await page.evaluate(() => busiest('18-A-', 60).sort((a, b) => { const n = i => SystemViewer.normalizeSystem(hexStates.get(i)).worlds.filter(w => w.type === 'Planetoid Belt').length; return n(b) - n(a); })[0]);
  await page.evaluate(id => openPaused(id), id); await page.evaluate(() => frames(60));
  const time = () => page.evaluate(async () => { const q = []; const c = cv().getContext('2d'); await frames(5);
    // the drawing work inside each animation frame, flushed by reading a pixel back
    const raf = window.requestAnimationFrame; let ms = [];
    window.requestAnimationFrame = f => raf(ts => { const a = performance.now(); f(ts); c.getImageData(0, 0, 1, 1); ms.push(performance.now() - a); });
    await new Promise(r => setTimeout(r, 900)); window.requestAnimationFrame = raf; ms = ms.slice(3).sort((a, b) => a - b); return +ms[ms.length >> 1].toFixed(1); });
  t.whole = await time(); await page.evaluate(() => setTilt(60)); t.tilted = await time();
  await page.locator('#system-viewer-overlay').screenshot({ path: path.join(OUT, 'faces_tilted.png') });
  const R = await page.evaluate(() => { const r = cv().getBoundingClientRect(), b = SystemViewer.debugDisc().belts.sort((a, b) => b.r - a.r)[0]; return [r.left + b.cx + b.r, r.top + b.cy]; });
  await page.mouse.move(R[0], R[1]);
  for (const z of [3, 6, 12, 24]) { for (let i = 0; i < z; i++) await page.mouse.wheel(0, -100); await page.waitForTimeout(120); t['belt+' + z] = await time();
    if (z === 12) await page.locator('#system-viewer-overlay').screenshot({ path: path.join(OUT, 'faces_belt.png') }); }
  ok('a frame takes under 16 ms', Object.values(t).every(v => v < 16), t);
  await page.evaluate(() => SystemViewer.close());
  ok('no page errors', !errs.length, errs.join(' | ').slice(0, 400));
});
