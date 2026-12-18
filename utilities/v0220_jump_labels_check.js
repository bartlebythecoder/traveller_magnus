// v0.22.0 test-plan check: C.3.5 every text on a Jump Map is anchored inside the cluster (#12).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_jump_labels_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const r = await page.evaluate(() => {
    const out = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    for (const [h, d] of [['18-J-1226', 4], ['18-J-1226', 8], ['17-P-3230', 12], ['18-K-1926', 6], ['18-I-0825', 3]]) {
      let pts = [], ids = null;
      const data = JumpMap.computeJumpData(h, d, 2); ids = new Set(data.clusterHexes.map(x => x.hexId));
      CanvasRenderingContext2D.prototype.fillText = function (t, x, y) {
        if (this.canvas !== window.canvas && this.canvas.id !== 'map-canvas' && typeof cameraX !== 'undefined') {
          const m = this.getTransform(); if (Math.abs(m.a - zoom) < 1e-6 && Math.abs(m.e + cameraX * zoom) < 1e-3) {
            const w = this.measureText(t).width; pts.push({ t, x, y, w }); } }
        return orig.apply(this, arguments); };
      try { JumpMap.render(h, { distance: d, jumpNum: 2 }); } finally { CanvasRenderingContext2D.prototype.fillText = orig; }
      const inC = (x, y) => { const c = pixelToHex(x, y, baseHexSize); const id = c && getHexId(c.q, c.r); return !!id && ids.has(id); };
      const bad = [], over = [];
      for (const p of pts) {
        if (!inC(p.x, p.y)) bad.push(p.t);
        else if (!inC(p.x - p.w / 2, p.y) || !inC(p.x + p.w / 2, p.y)) over.push(p.t);
      }
      out.push({ h, d, texts: pts.length, outside: [...new Set(bad)].slice(0, 8), nOutside: bad.length, edgeOverhang: [...new Set(over)] });
    }
    return out;
  });
  for (const x of r) rec(`C.4.x labels inside cluster ${x.h} d${x.d}`, x.nOutside ? 'FAIL' : 'PASS', JSON.stringify(x));
  rec('jm3 errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
