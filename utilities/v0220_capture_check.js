// v0.22.0 test-plan check: E.5.2 subsector captures identical across window size and browser zoom (#5).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_capture_check.js
const { run } = require('./v0220_harness.js');
const fs = require('fs'); const path = require('path');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  const cdp = await page.context().newCDPSession(page);
  const tag = process.env.TAG || 'x';
  const res = {};
  for (const [lab, w, h, dpr] of [['1400x900', 1400, 900, 1], ['2000x1300', 2000, 1300, 1], ['800x600', 800, 600, 1], ['500x400', 500, 400, 1], ['zoom200', 700, 450, 2], ['zoom50', 2800, 1800, 0.5]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false }); await page.waitForTimeout(300);
    // live camera far away from the subsector, to prove the capture ignores it
    await ev(() => { cameraX = 50000; cameraY = 30000; zoom = 0.4; draw(); });
    res[lab] = await ev(async () => {
      const out = {};
      for (const [s, c, W, Hh] of [[18, 'J', 900, 1000], [18, 'A', 1800, 2000], [17, 'P', 900, 1000]]) {
        const p = await captureSubsector(s, c, W, Hh); let x = 0; for (let i = 0; i < p.length; i++) x = (x * 31 + p[i]) >>> 0; out[`${s}${c}`] = x + ':' + p.length; if (s === 18 && c === 'J') window.__cap = p; }
      const jm = JumpMap.render('18-J-1226', { distance: 4, jumpNum: 2 }); const d = jm.canvas.getContext('2d').getImageData(0, 0, jm.canvas.width, jm.canvas.height).data; let t = 0; for (let i = 0; i < d.length; i += 3) t = (t * 31 + d[i]) >>> 0; out.jm = t;
      return out; });
    if (lab === '500x400') { const b64 = await ev(() => { let bin = ''; const p = window.__cap; for (let i = 0; i < p.length; i += 0x8000) bin += String.fromCharCode.apply(null, p.subarray(i, i + 0x8000)); return btoa(bin); }); fs.writeFileSync(path.join(require('./v0220_harness.js').OUT, `cap_500_${tag}.png`), Buffer.from(b64, 'base64')); }
  }
  const keys = ['18J', '18A', '17P', 'jm'];
  for (const k of keys) { const vals = new Set(Object.values(res).map(r => r[k])); rec(`E.5.2 ${k} identical across window/zoom`, vals.size === 1 ? 'PASS' : 'FAIL', `${vals.size} distinct: ${JSON.stringify(Object.fromEntries(Object.entries(res).map(([a, r]) => [a, r[k]])))}`); }
  // live map still culls by the window: count drawn hexes is not observable; check draw() still fills the window and live edges ok
  const live = await ev(() => { const c = document.getElementById('map-canvas'); return { buf: c.width + 'x' + c.height, need: Math.round(innerWidth * devicePixelRatio) + 'x' + Math.round(innerHeight * devicePixelRatio) }; });
  rec('E.5.2 live canvas', live.buf === live.need ? 'PASS' : 'FAIL', JSON.stringify(live));
  rec('E6 errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
