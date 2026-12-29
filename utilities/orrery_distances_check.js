'use strict';
// The orrery's Distances window (js/system_viewer.js): every rule set, both old saves,
// D and Escape, the star-diameter setting, live and paused. About a minute.
// Usage (from the repo root): node utilities/orrery_distances_check.js
const { run, OUT } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
run(async H => {
  const { page, rec, errs } = H;
  const ev = (f, a) => page.evaluate(f, a);
  const ok = (c, id, d) => rec(id, c ? 'PASS' : 'FAIL', d);
  // Opens every hex given, window open, and checks each reading in the page.
  const sweep = hexes => ev(async hexes => {
    const o = { systems: 0, rows: 0, round: 0, approx: 0, unplaced: 0, estimated: 0, noPath: 0, angle: 0, moons: 0, bad: [] };
    for (const id of hexes) {
      if (SystemViewer.isOpen()) SystemViewer.close();
      SystemViewer.open(id);
      if (!SystemViewer.isOpen()) continue;
      const btn = document.getElementById('sv-dist-btn');
      if (btn.disabled) { o.bad.push([id, 'button off']); continue; }
      btn.click();
      await new Promise(r => requestAnimationFrame(r));
      const c = document.getElementById('sv-dist-clearance');
      c.value = '100'; c.dispatchEvent(new Event('input'));
      const wide = SystemViewer.debugDistances();
      c.value = '10'; c.dispatchEvent(new Event('input'));
      const d = SystemViewer.debugDistances();
      o.systems++; o.unplaced += d.unplaced; o.estimated += d.stars.filter(s => s.estimated).length;
      const from = d.worlds.find(w => w.name === d.from);
      d.rows.forEach((r, i) => {
        o.rows++; if (r.via.length) o.round++; if (r.approx) o.approx++;
        if (r.dist == null || wide.rows[i].dist == null) { o.noPath++; return; }
        if (!isFinite(r.dist) || r.dist < r.straight - 1e-6 || wide.rows[i].dist < r.dist - 1e-6) o.bad.push([id, r]);
      });
      if (document.querySelectorAll('#sv-distances tbody tr').length !== d.rows.length) o.bad.push([id, 'row count']);
      // Same angle as the drawing: single-star systems, about the canvas centre
      if (d.stars.length === 1) {
        await new Promise(r => requestAnimationFrame(r));
        const g = SystemViewer.debugDisc(), now = SystemViewer.debugDistances();
        now.worlds.filter(w => !w.isBelt && !w.lean).forEach(w => {
          const same = g.discs.filter(x => x.name === w.name && x.type !== 'Moon');
          if (same.length !== 1 || now.worlds.filter(x => x.name === w.name).length !== 1) return;
          const dx = same[0].cx - g.canvasW / 2, dy = same[0].cy - g.canvasH / 2;
          let e = Math.atan2(dy, dx) - Math.atan2(w.y, w.x); e = Math.abs(Math.atan2(Math.sin(e), Math.cos(e)));
          o.angle++; if (e > 0.02) o.bad.push([id, w.name, 'angle off', e]);
        });
      }
    }
    if (SystemViewer.isOpen()) SystemViewer.close();
    return o;
  }, hexes);
  const list = (prefix, n) => ev(([p, n]) => [...hexStates.keys()].filter(k => k.startsWith(p) &&
    SystemViewer.normalizeSystem(hexStates.get(k)) && SystemViewer.normalizeSystem(hexStates.get(k)).worlds.length).slice(0, n), [prefix, n]);

  for (const f of ['solo_6_2026_05_31.json', 'solo_6_2026_11_15.json']) {
    await H.load('sectors/' + f);
    const o = await sweep(await list('', 60));
    ok(o.systems > 20 && o.rows > 100 && !o.bad.length, `old save ${f}`, JSON.stringify(o).slice(0, 500));
  }
  await ev(() => hexStates.clear());
  console.log(JSON.stringify(await ev(`(${GEN_SRC})()`)));
  { const other = errs.filter(e => !/^DIALOG:This will completely overwrite/.test(e)); H.clearErrs(); errs.push(...other); }   // the macros' own prompts
  for (const [sub, ed] of [['A', 'MgT2E'], ['B', 'CT'], ['C', 'T5'], ['E', 'AoW']]) {
    const o = await sweep(await list(`18-${sub}-`, 40));
    ok(o.systems > 10 && o.rows > 20 && !o.bad.length, `${ed} sweep`, JSON.stringify(o).slice(0, 500));
  }

  // RTT: off
  const rtt = (await list('18-D-', 1))[0];
  await ev(h => SystemViewer.open(h), rtt);
  await page.keyboard.press('d');
  ok(await ev(() => document.getElementById('sv-dist-btn').disabled && !document.getElementById('sv-distances') && !DisclosureGrid.isOpen()), 'RTT: button off, D opens nothing', rtt);
  await ev(() => SystemViewer.close());

  // Keys, live, paused, setting, on the busiest MgT2E system
  const hex = await ev(() => [...hexStates.keys()].filter(k => k.startsWith('18-A-') && hexStates.get(k).mgtSystem)
    .sort((a, b) => hexStates.get(b).mgtSystem.worlds.length - hexStates.get(a).mgtSystem.worlds.length)[0]);
  await ev(h => SystemViewer.open(h), hex);
  await page.keyboard.press('d');
  const open = () => ev(() => !!document.getElementById('sv-distances'));
  ok(await open() && !(await ev(() => DisclosureGrid.isOpen())), 'D opens the window, not Player Disclosure', hex);
  const texts = () => ev(() => [...document.querySelectorAll('#sv-distances tbody td:nth-child(2)')].map(t => t.textContent).join('|'));
  let a = await texts(); await page.waitForTimeout(900); let b = await texts();
  ok(a !== b, 'numbers change while running');
  await ev(() => [...document.querySelectorAll('#system-viewer-overlay button')].find(x => x.textContent === '⏸').click());
  await page.waitForTimeout(250); a = await texts(); await page.waitForTimeout(500); b = await texts();
  ok(a === b, 'numbers hold while paused');
  await ev(() => { const y = document.querySelector('#system-viewer-overlay input[type=number]'); y.value = '1105'; y.dispatchEvent(new Event('change')); });
  await page.waitForTimeout(250); ok(await texts() !== b, 'typing a date while paused updates them');
  await page.screenshot({ path: OUT + '/distances_dark.png' });
  await page.fill('#sv-dist-clearance', '100'); a = await ev(() => SystemViewer.debugDistances());
  await page.screenshot({ path: OUT + '/distances_100.png' });
  await page.fill('#sv-dist-clearance', '500'); await page.keyboard.press('Tab');
  ok(a.clearance === 100 && await page.inputValue('#sv-dist-clearance') === '100', '500 is held to 100');
  await page.fill('#sv-dist-clearance', '25');
  await page.selectOption('#sv-dist-from', { index: 2 });
  const from = await ev(() => SystemViewer.debugDistances().from);
  const back = await ev(() => { const d = SystemViewer.debugDistances(); return d.rows.length === d.worlds.length - 1 && !d.rows.some(r => r.to === d.from); });
  ok(back, 'From can be changed', from);
  await ev(() => document.activeElement.blur());
  await page.keyboard.press('Escape');
  ok(!(await open()) && await ev(() => SystemViewer.isOpen()), 'Escape closes the window first, orrery stays');
  await page.keyboard.press('d');
  ok(await page.inputValue('#sv-dist-clearance') === '25', 'setting is remembered');
  await page.keyboard.press('d'); ok(!(await open()), 'D closes it');
  await page.keyboard.press('Escape');
  ok(!(await ev(() => SystemViewer.isOpen())), 'Escape then closes the orrery');
  await page.keyboard.press('d');
  ok(await ev(() => DisclosureGrid.isOpen()), 'on the map D still opens Player Disclosure');
  await ev(() => { DisclosureGrid.close(); window.printMode = true; });
  await ev(h => SystemViewer.open(h), hex); await page.keyboard.press('d'); await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '/distances_light.png' });
  await ev(() => SystemViewer.close());
  ok(!(await open()), 'closing the orrery closes it');
  ok(!errs.length, 'no page errors', errs.join(' | ').slice(0, 400));
});
