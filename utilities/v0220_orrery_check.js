// v0.22.0 test-plan check: D.1-D.3 linear orrery zoom, follow and globe hand-off.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_orrery_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  const HEX = process.env.HEX || '18-J-1226';
  const dd = () => ev(() => SystemViewer.debugDisc());
  const radii = d => Object.fromEntries(d.discs.map(x => [x.name, +x.r.toFixed(2)]));
  async function openV(linear) {
    await ev(() => { if (ApproachViewer.isOpen && ApproachViewer.isOpen()) ApproachViewer.close(); if (SystemViewer.isOpen()) SystemViewer.close(); });
    await ev(h => SystemViewer.open(h), HEX); await page.waitForTimeout(500);
    if (linear) {
      await ev(() => { const sp = [...document.querySelectorAll('#system-viewer-overlay span')].find(e => e.textContent === 'Linear (true scale)');
        const cb = sp && sp.previousElementSibling; if (cb && !cb.checked) cb.click(); });
      await page.waitForTimeout(300);
    }
    return ev(() => { const r = document.querySelector('#system-viewer-overlay canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  }
  const wheel = async (n, dir = -100) => { for (let i = 0; i < n; i++) { await page.mouse.wheel(0, dir); await page.waitForTimeout(60); } };

  for (const linear of [true, false]) {
    const R = await openV(linear);
    const d0 = await dd();
    const lin = await ev(() => { const sp = [...document.querySelectorAll('#system-viewer-overlay span')].find(e => e.textContent === 'Linear (true scale)'); return sp && sp.previousElementSibling.checked; });
    let best = null;
    for (let gx = 0.1; gx < 0.95; gx += 0.05) for (let gy = 0.1; gy < 0.95; gy += 0.05) {
      const x = gx * d0.canvasW, y = gy * d0.canvasH;
      const m = Math.min(...d0.discs.map(b => Math.hypot(b.cx - x, b.cy - y) - b.r), ...d0.stars.map(b => Math.hypot(b.cx - x, b.cy - y) - b.r));
      const c = Math.hypot(x - d0.canvasW / 2, y - d0.canvasH / 2);
      if (m > 40 && (!best || c < best.c)) best = { x, y, c, m };
    }
    await page.mouse.move(R.x + best.x, R.y + best.y);
    const seq = [];
    for (let i = 0; i < 33; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(40); if (i % 8 === 7) { const d = await dd(); seq.push({ zoom: +d.zoom.toFixed(1), followed: d.followed, r: radii(d) }); } }
    const z = await dd();
    // compare radius of bodies present at start and later
    const base = radii(d0);
    const growth = seq.map(s => { const k = Object.keys(s.r).filter(n => base[n]); return { zoom: s.zoom, followed: s.followed, ratio: k.length ? +(k.reduce((a, n) => a + s.r[n] / base[n], 0) / k.length).toFixed(2) : 'none visible', n: k.length }; });
    rec(`D.1.${linear ? 1 : 2} zoom on empty space (linear=${linear})`, 'INFO', `checkboxes ${lin}; ${JSON.stringify(growth)}`);
  }

  // D.1.3 toggle at deep zoom
  {
    const R = await openV(true); await page.mouse.move(R.x + R.w / 2, R.y + R.h / 2); await wheel(20);
    const zA = (await dd()).zoom;
    await ev(() => { const sp = [...document.querySelectorAll('#system-viewer-overlay span')].find(e => e.textContent === 'Linear (true scale)'); sp.previousElementSibling.click(); });
    await page.waitForTimeout(200);
    const zB = (await dd()).zoom;
    rec('D.1.3 toggle resets zoom', zB === 1 ? 'PASS' : 'FAIL', `zoom ${zA.toFixed(1)} -> ${zB}`);
  }

  // D.2.1 / D.2.2 / D.2.3 / D.2.5 follow behaviour in linear mode
  {
    const R = await openV(true);
    await page.mouse.move(R.x + R.w / 2, R.y + R.h / 2); await wheel(28);   // ~50x on the star
    let d = await dd();
    const vis = d.discs.filter(x => x.cx > 20 && x.cx < d.canvasW - 20 && x.cy > 20 && x.cy < d.canvasH - 20 && x.type !== 'Moon');
    const t = vis[0]; const other = vis.find(x => x.name !== t.name && Math.hypot(x.cx - t.cx, x.cy - t.cy) > 30);
    const log = { zoomStart: +d.zoom.toFixed(1), target: t && t.name, rBefore: t && +t.r.toFixed(2) };
    if (!t) { rec('D.2', 'SKIP', 'no world visible at 50x ' + JSON.stringify(d.discs.map(x => x.name))); }
    else {
      await page.mouse.move(R.x + t.cx, R.y + t.cy);
      const rs = [];
      for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(120); const e = await dd(); rs.push([e.followed, +e.drawnR.toFixed(2), +e.zoom.toFixed(1)]); }
      log.followTicks = rs;
      const firstR = rs[0][1]; log.firstTickRatio = +(firstR / log.rBefore).toFixed(3);
      rec('D.2.1 follow starts without a jump', rs[0][0] === t.name && log.firstTickRatio < 1.2 ? 'PASS' : 'FAIL', JSON.stringify(log));
      // D.2.2 switch to another body while following
      const e = await dd();
      const o2 = e.discs.find(x => x.name !== t.name && x.type !== 'Moon' && x.cx > 10 && x.cx < e.canvasW - 10 && x.cy > 10 && x.cy < e.canvasH - 10);
      if (o2) {
        await page.mouse.move(R.x + o2.cx, R.y + o2.cy);
        await page.mouse.wheel(0, -100); await page.waitForTimeout(150);
        const f = await dd(); const now = f.discs.find(x => x.name === o2.name);
        rec('D.2.2 switch follow', 'INFO', `${o2.name} r before switch ${o2.r.toFixed(2)} -> after 1 tick ${now ? now.r.toFixed(2) : '?'}; followed=${f.followed}`);
      } else rec('D.2.2 switch follow', 'SKIP', 'no second body on screen while following');
      // grow more, then pan
      await wheel(6);
      const g = await dd();
      const rGrown = g.drawnR;
      const rAll = radii(g);
      await page.mouse.move(R.x + 40, R.y + R.h - 40); await page.mouse.down(); await page.mouse.move(R.x + 90, R.y + R.h - 60, { steps: 5 }); await page.mouse.up();
      await page.waitForTimeout(200);
      const p = await dd(); const after = radii(p);
      const common = Object.keys(rAll).filter(n => after[n]);
      const snap = common.map(n => `${n}: ${rAll[n]}->${after[n]}`).slice(0, 4);
      rec('D.2.3 pan while grown', 'INFO', `followed before=${g.followed} (r ${rGrown.toFixed(1)}, zoom ${g.zoom.toFixed(1)}) after pan followed=${p.followed}; ${snap.join('; ')}`);
      // D.2.5 follow again and scroll back out past start zoom
      const q = (await dd()).discs.find(x => x.name === t.name) || (await dd()).discs[0];
      await page.mouse.move(R.x + q.cx, R.y + q.cy); await wheel(8);
      const outSeq = [];
      for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(120); const e2 = await dd(); const me = e2.discs.find(x => x.name === t.name); outSeq.push([+e2.zoom.toFixed(1), e2.followed ? 'F' : '-', me ? +me.r.toFixed(2) : null]); }
      rec('D.2.5 scroll back out', 'INFO', JSON.stringify(outSeq));
    }
  }

  // D.3.1 globe hand-off from zoom 1 in linear and log
  for (const linear of [true, false]) {
    const R = await openV(linear);
    const d = await dd();
    const mw = d.discs.find(x => x.type === 'Mainworld' && x.rocky) || d.discs.find(x => x.rocky);
    if (!mw) { rec('D.3.1', 'SKIP', 'no rocky disc'); continue; }
    await page.mouse.move(R.x + mw.cx, R.y + mw.cy);
    let ticks = 0, opened = false, z = 0;
    for (; ticks < 120; ticks++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(70); if (await ev(() => ApproachViewer.isOpen())) { opened = true; break; } z = (await dd()).zoom; }
    rec(`D.3.1 globe from 1x (linear=${linear})`, opened ? 'PASS' : 'FAIL', `${mw.name}: opened=${opened} after ${ticks + 1} ticks (last zoom ${z.toFixed ? z.toFixed(0) : z})`);
    if (opened) {
      // D.3.3 scroll out of the globe
      for (let i = 0; i < 25 && await ev(() => ApproachViewer.isOpen()); i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(80); }
      const back = await ev(() => ({ globe: ApproachViewer.isOpen(), orrery: SystemViewer.isOpen() }));
      const e = await dd();
      rec(`D.3.3 back out of globe (linear=${linear})`, !back.globe && back.orrery ? 'PASS' : 'FAIL', `${JSON.stringify(back)} zoom ${e.zoom.toFixed(1)} followed ${e.followed}`);
    }
  }
  // D.3.2 deep linear zoom then follow an outer world
  {
    const R = await openV(true);
    await page.mouse.move(R.x + R.w / 2, R.y + R.h / 2); await wheel(50);  // ~1000x
    let d = await dd();
    const cand = d.discs.filter(x => x.rocky && x.cx > 0 && x.cx < d.canvasW && x.cy > 0 && x.cy < d.canvasH);
    if (!cand.length) rec('D.3.2', 'INFO', `no rocky world on screen at zoom ${d.zoom.toFixed(0)}; visible: ${d.discs.length}`);
    else {
      const t = cand[0]; await page.mouse.move(R.x + t.cx, R.y + t.cy);
      let ticks = 0, opened = false, last;
      for (; ticks < 60; ticks++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(70); if (await ev(() => ApproachViewer.isOpen())) { opened = true; break; } last = await dd(); }
      rec('D.3.2 follow at ~1000x', opened ? 'PASS' : 'FAIL', `${t.name} from zoom ${d.zoom.toFixed(0)}: opened=${opened} after ${ticks + 1} ticks; last zoom ${last && last.zoom.toFixed(0)} r ${last && last.drawnR.toFixed(1)}`);
    }
  }
  rec('D errors', errs.length ? 'FAIL' : 'PASS', errs.join(' | ').slice(0, 400));
});
