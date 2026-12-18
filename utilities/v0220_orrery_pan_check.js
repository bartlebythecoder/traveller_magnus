// v0.22.0 test-plan check: D.2.3/D.2.5 linear orrery: a pan keeps grown sizes, scroll-out is smooth (#14).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_orrery_pan_check.js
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
  const R = await openV(true);
  await page.mouse.move(R.x + R.w / 2, R.y + R.h / 2); await wheel(28);
  let d = await dd();
  const vis = d.discs.filter(x => x.cx > 20 && x.cx < d.canvasW - 20 && x.cy > 20 && x.cy < d.canvasH - 20 && x.type !== 'Moon');
  const t = vis[0];
  const r0 = radii(d), z0 = d.zoom;
  await page.mouse.move(R.x + t.cx, R.y + t.cy);
  await wheel(5);
  rec("globe open?", "INFO", String(await ev(() => !!(window.ApproachViewer && ApproachViewer.isOpen && ApproachViewer.isOpen()))));
  const g = await dd(); const rg = radii(g);
  // pan
  await page.mouse.move(R.x + 40, R.y + R.h - 40); await page.mouse.down(); await page.mouse.move(R.x + 90, R.y + R.h - 60, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(200);
  const p = await dd(); const rp = radii(p);
  const common = Object.keys(rg).filter(n => rp[n] && r0[n]);
  const ratios = common.map(n => +(rp[n] / rg[n]).toFixed(3));
  const grownBy = common.map(n => +(rg[n] / r0[n]).toFixed(2));
  rec('D.2.3 pan while grown keeps sizes', (g.followed && !p.followed && common.length && ratios.every(x => Math.abs(x - 1) < 0.01) && grownBy.some(x => x > 1.5)) ? 'PASS' : 'FAIL',
      `followed ${g.followed} -> ${p.followed}; zoom ${z0.toFixed(1)} -> ${g.zoom.toFixed(1)}; grown by ${JSON.stringify(grownBy.slice(0,4))}; after pan / before pan ${JSON.stringify(ratios.slice(0,4))}`);
  // scroll back out (not following): sizes shrink a step at a time, back to the pre-follow size
  await page.mouse.move(R.x + R.w / 2, R.y + R.h / 2);
  const seq = []; let prev = p;
  let maxStep = 0;
  for (let i = 0; i < 20; i++) {
    await page.mouse.wheel(0, 100); await page.waitForTimeout(80);
    const e = await dd(); const re = radii(e), rpv = radii(prev);
    const k = Object.keys(re).filter(n => rpv[n] && r0[n]);
    for (const n of k) maxStep = Math.max(maxStep, rpv[n] / re[n]);
    seq.push([+e.zoom.toFixed(1), k.length ? +(re[k[0]] / r0[k[0]]).toFixed(2) : null]);
    prev = e;
    if (e.zoom <= z0 * 0.9) break;
  }
  const atStart = seq.find(x => Math.abs(x[0] - z0) < 0.2);
  rec('D.2.5 scroll out after pan: smooth, original size at the start zoom', (maxStep < 1.12 && atStart && atStart[1] === 1) ? 'PASS' : 'FAIL', `largest one-tick shrink ${maxStep.toFixed(3)} (one wheel tick of zoom is 1.15); zoom, size vs pre-follow: ${JSON.stringify(seq)}`);
  rec('dpan errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
