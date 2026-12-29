'use strict';
// The orrery's tilted view (js/system_viewer.js, v0.24.0): right-drag and the Tilt slider, where
// bodies land, what is drawn in front, hovering, zoom and follow, Flat, exports and the GIF.
// Under a minute. Usage (from the repo root): node utilities/orrery_tilt_check.js
const path = require('path');
const { run, OUT } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
run(async H => {
  const { page, rec, errs } = H;
  const ok = (id, pass, detail) => rec(id, pass ? 'PASS' : 'FAIL', typeof detail === 'string' ? detail : JSON.stringify(detail));
  await page.evaluate(() => {
    window.raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.box = () => document.getElementById('system-viewer-overlay');
    window.cv = () => box().querySelector('canvas');
    window.openPaused = async id => { SystemViewer.open(id); [...box().querySelectorAll('button')].find(x => x.textContent === '⏸').click(); await raf(); };
    window.setTilt = async v => { const s = document.getElementById('sv-tilt'); s.value = v; s.dispatchEvent(new Event('input')); await raf(); };
    window.withBodies = (prefix, n) => [...hexStates.keys()].filter(k => k.startsWith(prefix)).map(k => [k, SystemViewer.normalizeSystem(hexStates.get(k))])
      .filter(([, s]) => s && s.worlds.length > 3).sort((a, b) => b[1].worlds.length - a[1].worlds.length).slice(0, n).map(x => x[0]);
    window.menus = []; window.addEventListener('contextmenu', e => menus.push(e.defaultPrevented));
  });
  const dbg = () => page.evaluate(() => SystemViewer.debugDisc());
  const settle = () => page.evaluate(() => raf());

  // Every body lands where tilting its flat place puts it, and is drawn far to near.
  const sweep = (prefix, n) => page.evaluate(async ([prefix, n]) => {
    const o = { systems: 0, bodies: 0, stars: 0, passes: 0, bad: [] };
    for (const id of withBodies(prefix, n)) {
      await openPaused(id); o.systems++;
      // A leaning orbit's world (and its moons) go elsewhere: utilities/orrery_lean_check.js
      if (SystemViewer.debugDisc().orbits.some(q => q.lean)) { o.leaning = (o.leaning || 0) + 1; SystemViewer.close(); continue; }
      const f = SystemViewer.debugDisc(), X = f.canvasW / 2, Y = f.canvasH / 2;
      for (const deg of [30, 75, 90, 130, 180]) {
        await setTilt(deg);
        const t = SystemViewer.debugDisc(), k = Math.cos(t.tilt);
        if (Math.abs(t.tilt * 180 / Math.PI - deg) > (deg === 90 ? 0.31 : 1e-6)) o.bad.push([id, deg, 'tilt', t.tilt]);
        for (const kind of ['discs', 'stars']) for (const a of f[kind]) {
          o[kind === 'discs' ? 'bodies' : 'stars']++;
          const z = (a.cy - Y) * Math.sin(t.tilt);
          if (!t[kind].some(b => b.name === a.name && Math.abs(b.r - a.r) < 1e-6 && Math.abs(b.z - z) < 0.01 &&
              Math.hypot(b.cx - a.cx, b.cy - (Y + (a.cy - Y) * k)) < 0.01)) o.bad.push([id, deg, a.name, 'misplaced']);
        }
        if (t.discs.length !== f.discs.length) o.bad.push([id, 'body count']);
        const seq = t.drawOrder.filter(b => b.kind !== 'moon').map(b => b.z);
        if (seq.some((z, i) => i && z < seq[i - 1])) o.bad.push([id, deg, 'drawn out of order']);
        for (const d of t.discs) for (const s of t.stars) if (Math.hypot(d.cx - s.cx, d.cy - s.cy) < d.r + s.r) o.passes++;
      }
      SystemViewer.close();
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 5); return o;
  }, [prefix, n]);

  await H.load('sectors/solo_6_2026_05_31.json');
  let o = await sweep('', 8); ok('old save: places and order', o.systems > 5 && !o.badCount, o);
  await page.evaluate(() => hexStates.clear());
  await page.evaluate(`(${GEN_SRC})()`);
  const other = errs.filter(e => !/^DIALOG:This will completely overwrite/.test(e)); H.clearErrs(); errs.push(...other);
  for (const [sub, ed] of [['A', 'MgT2E'], ['B', 'CT'], ['C', 'T5'], ['D', 'RTT'], ['E', 'AoW']]) {
    o = await sweep(`18-${sub}-`, 6); ok(`${ed}: places and order`, o.systems > 3 && !o.badCount, o);
  }

  const id = await page.evaluate(() => withBodies('18-A-', 1)[0]);
  await page.evaluate(id => openPaused(id), id);
  const R = await page.evaluate(() => { const r = cv().getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const px = () => page.evaluate(() => cv().toDataURL());
  const drag = async (dx, dy, end) => {
    await page.mouse.move(R.x + 500, R.y + 400); await page.mouse.down({ button: 'right' });
    await page.mouse.move(R.x + 500 + dx, R.y + 400 + dy, { steps: 5 });
    if (end) await page.mouse.move(end[0], end[1]);
    await page.mouse.up({ button: 'right' }); await settle();
  };
  await page.waitForTimeout(1500);   // the worlds' faces come in one a frame
  const flat = await px();
  await drag(60, -150);
  let g = await dbg();
  ok('right-drag tilts and spins', Math.abs(g.tilt * 180 / Math.PI - 60) < 0.01 && Math.abs(g.spin * 180 / Math.PI + 24) < 0.01, { tilt: g.tilt, spin: g.spin });
  ok('slider follows the drag', await page.evaluate(() => document.getElementById('sv-tilt').value === '60'), '');
  await page.locator('#system-viewer-overlay').screenshot({ path: path.join(OUT, 'tilt_dark.png') });
  for (let i = 0; i < 2; i++) await drag(0, -380); g = await dbg(); ok('drags on to straight below, and stops', Math.abs(g.tilt - Math.PI) < 1e-6, String(g.tilt));
  await drag(0, 0, [R.x + 500, 10]);
  const menus = await page.evaluate(() => menus); ok('no browser menu', menus.length > 0 && menus.every(Boolean), menus);
  const held = await dbg(); await page.mouse.move(R.x + 700, R.y + 300); await settle(); g = await dbg();
  ok('tilt ends with the button', g.tilt === held.tilt && g.spin === held.spin && await page.evaluate(() => cv().style.cursor !== 'move'), '');
  await page.click('#sv-flat-btn'); await page.mouse.move(5, 5); await settle();
  ok('Flat gives back the same picture', (await px()) === flat, '');
  await page.evaluate(() => SystemViewer.close());

  // Hovering finds the body in front, and a belt or ring where its line is drawn
  for (const at of [75, 90, 125]) {
  const hov = await page.evaluate(async ([ids, at]) => {
    const o = { hovered: 0, covered: 0, bad: [] };
    for (const id of ids) {
      await openPaused(id); await setTilt(at);
      const g = SystemViewer.debugDisc(), r = cv().getBoundingClientRect();
      const all = g.discs.concat(g.stars.map(s => ({ ...s, star: 1 })));
      for (const d of all) {
        // mouse events carry whole pixels, so judge from the pixel really pointed at
        const X = Math.floor(r.left + d.cx), Y = Math.floor(r.top + d.cy), x = X - r.left, y = Y - r.top;
        if (Math.hypot(x - d.cx, y - d.cy) > d.r) continue;
        const over = all.filter(b => b !== d && Math.hypot(b.cx - x, b.cy - y) <= b.r);
        if (d.cx < 0 || d.cy < 0 || d.cx > r.width || d.cy > r.height || !d.name) continue;
        const front = over.concat(d).sort((a, b) => b.z - a.z)[0];
        if (over.length) o.covered++;
        cv().dispatchEvent(new MouseEvent('mousemove', { clientX: X, clientY: Y, bubbles: true }));
        const tip = [...box().children].find(e => e.style.position === 'fixed' && e.style.pointerEvents === 'none');
        o.hovered++;
        if (tip.style.display === 'none' || (front.name && !tip.textContent.includes(front.name))) o.bad.push([id, d.name, front.name, tip.textContent.slice(0, 40)]);
      }
      for (const b of g.belts.filter(b => b.r < 300)) {
        const y = b.cy - b.r * Math.cos(g.tilt);   // the far side of the belt, straight above or below its star
        if (all.some(d => Math.hypot(d.cx - b.cx, d.cy - y) < d.r + 16)) continue;
        cv().dispatchEvent(new MouseEvent('mousemove', { clientX: r.left + b.cx, clientY: r.top + y, bubbles: true }));
        o.belts = (o.belts || 0) + 1; if (cv().style.cursor !== 'pointer') o.bad.push([id, 'belt missed']);
      }
      SystemViewer.close();
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 5); return o;
  }, [await page.evaluate(() => withBodies('18-', 25)), at]);
  ok(`hover finds the front body at ${at}`, hov.hovered > 50 && hov.covered > 0 && (at === 90 || hov.belts > 0) && !hov.badCount, hov);
  }

  // Zoom keeps the point under the pointer; tilting keeps the middle of the screen
  await page.evaluate(id => openPaused(id), id); await page.evaluate(() => setTilt(50));
  const free = await page.evaluate(() => { const g = SystemViewer.debugDisc();
    for (let x = 200; x < 1200; x += 20) for (let y = 100; y < g.canvasH - 60; y += 20)
      if (g.discs.every(d => Math.hypot(d.cx - x, d.cy - y) > d.r + 40)) return [x, y]; });
  const orb = d => [d.offX, d.offY];
  const a0 = await dbg(); await page.mouse.move(R.x + free[0], R.y + free[1]);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -100); await settle();
  const a1 = await dbg(), z = a1.zoom / a0.zoom;
  const fix = (o, m, c) => m - c - (m - c - o) * z;
  const mx = Math.round(free[0]), my = Math.round(free[1]);
  ok('zoom centres on the pointer', z > 2 && Math.abs(a1.offX - fix(a0.offX, mx, a0.canvasW / 2)) < 1.5 * z && Math.abs(a1.offY - fix(a0.offY, my, a0.canvasH / 2)) < 1.5 * z, { z, a: orb(a1) });
  const mid = await page.evaluate(async () => { const back = d => -d.offY / Math.cos(d.tilt);
    const a = SystemViewer.debugDisc(); await setTilt(10); const b = SystemViewer.debugDisc(); return [a.offX - b.offX, back(a) - back(b)]; });
  ok('tilting keeps the middle in place', mid.every(v => Math.abs(v) < 0.01), mid);
  // Swinging right through edge-on and back: every body moves smoothly, even with the view panned off the plane
  const swing = await page.evaluate(async () => {
    const o = { step: 0, back: 0 }, cv0 = cv(), r = cv0.getBoundingClientRect();
    const pan = dy => { const at = (t, y, b) => (t === 'mousedown' ? cv0 : window).dispatchEvent(new MouseEvent(t, { clientX: r.left + 30, clientY: r.top + y, button: 0, buttons: b, bubbles: true }));
      at('mousedown', 300, 1); at('mousemove', 300 + dy, 1); at('mouseup', 300 + dy, 0); };
    document.getElementById('sv-flat-btn').click(); await raf();
    const places = () => SystemViewer.debugDisc().discs.map(d => [d.cx, d.cy]);
    const far = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
    await setTilt(89); const before = SystemViewer.debugDisc().offY; pan(120); await raf(); o.panned = SystemViewer.debugDisc().offY - before;
    let last = places();
    for (const list of [[...Array(92).keys()].map(i => 89 + i), [...Array(92).keys()].map(i => 180 - i)])
      for (const deg of list) { await setTilt(deg); const p = places(); o.step = Math.max(o.step, far(p, last)); last = p; }
    o.zoom = SystemViewer.debugDisc().zoom; o.finite = last.flat().every(isFinite);
    return o;
  });
  // A degree moves a point on the plane by about its distance from the middle / 57
  ok('no jump through edge-on', Math.abs(swing.panned - 120) < 1 && swing.finite && swing.step < 1400 * swing.zoom / 57 * 2, swing);
  await page.evaluate(() => SystemViewer.close());

  // From below, the half of a planet's rings that is nearer is the upper one
  const ringed = await page.evaluate(async () => {
    const real = CanvasRenderingContext2D.prototype.clip, arcs = []; const arc = CanvasRenderingContext2D.prototype.arc; let lastArc = null;
    CanvasRenderingContext2D.prototype.arc = function (...a) { lastArc = a; return arc.apply(this, a); };
    CanvasRenderingContext2D.prototype.clip = function (...a) { if (lastArc && Math.abs(lastArc[4] - lastArc[3] - Math.PI) < 1e-9) arcs.push(Math.sin((lastArc[3] + lastArc[4]) / 2)); return real.apply(this, a); };
    const o = { above: [], below: [] };
    for (const id of withBodies('18-', 12)) { if (SystemViewer.normalizeSystem(hexStates.get(id)).worlds.some(w => w.inclination > 0)) continue;
      await openPaused(id);
      for (const [k, deg] of [['above', 60], ['below', 120]]) { await setTilt(deg); arcs.length = 0; await raf(); o[k].push(...arcs); }
      SystemViewer.close(); }
    CanvasRenderingContext2D.prototype.clip = real; CanvasRenderingContext2D.prototype.arc = arc;
    return { above: o.above.length, below: o.below.length, ok: o.above.length > 5 && o.above.every(v => v > 0.99) && o.below.length > 5 && o.below.every(v => v < -0.99) };
  });
  ok('from below, lines pass in front of the upper half', ringed.ok, ringed);

  // Follow a world in to its globe while tilted
  for (const deg of [60, 130]) {
  await page.evaluate(id => openPaused(id), id); await page.evaluate(deg => setTilt(deg), deg);
  const w = await page.evaluate(() => { const g = SystemViewer.debugDisc();
    return g.discs.filter(d => d.rocky && d.type !== 'Moon' && g.discs.concat(g.stars).every(b => b === d || b.name === d.name || Math.hypot(b.cx - d.cx, b.cy - d.cy) > b.r + d.r + 4))[0]; });
  let ticks = 0, open = false; await page.mouse.move(R.x + w.cx, R.y + w.cy);
  for (; ticks < 70 && !open; ticks++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(25); open = await page.evaluate(() => ApproachViewer.isOpen()); }
  ok(`scrolls in to the globe while tilted ${deg}`, open, { world: w.name, ticks });
  await page.evaluate(() => { ApproachViewer.close(); SystemViewer.close(); });
  }

  // Exports: image unchanged by the live tilt; the GIF takes it. Frame time flat and tilted.
  const ex = await page.evaluate(async id => {
    const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    await openPaused(id); const st = hexStates.get(id);
    const s0 = await SystemViewer.renderSnapshot(st), g0 = await SystemViewer.renderGif({ width: 480, fps: 10, seconds: 0.3 });
    const ms = async () => { const q = []; for (let i = 0; i < 5; i++) { const t = performance.now(); await SystemViewer.renderGif({ width: 1280, fps: 25, seconds: 0.6 }); q.push(performance.now() - t); } return Math.min(...q) / 15; };
    const flat = await ms(); await setTilt(60); const tilted = await ms();
    const s1 = await SystemViewer.renderSnapshot(st), g1 = await SystemViewer.renderGif({ width: 480, fps: 10, seconds: 0.3 });
    const live = SystemViewer.debugDisc().tilt;
    SystemViewer.close(); await openPaused(id); const fresh = SystemViewer.debugDisc().tilt; SystemViewer.close();
    return { snap: same(s0, s1), gif: !same(g0.bytes, g1.bytes), live, fresh, flatMs: flat, tiltedMs: tilted };
  }, id);
  ok('exported image stays flat', ex.snap && ex.live > 1, ex);
  ok('GIF records the tilt', ex.gif, '');
  ok('opens flat', ex.fresh === 0, '');
  ok('no page errors', !errs.length, errs.join(' | ').slice(0, 400));
});
