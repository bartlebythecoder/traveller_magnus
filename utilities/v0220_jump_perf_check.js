// v0.22.0 test-plan check: #10 jump search timing on a synthetic 400-sector map (INFO only).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_jump_perf_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  const r = await page.evaluate(() => {
    gridWidth = 20; gridHeight = 20; hexStates.clear();
    let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
    let n = 0;
    for (let q = 0; q < gridWidth * 32; q++) for (let r = 0; r < gridHeight * 40; r++) { const id = getHexId(q, r); if (!id) continue;
      if (rnd() < 0.4) { hexStates.set(id, { type: 'SYSTEM_PRESENT', mgt2eData: { name: 'W' + n, uwp: 'A788899-C' } }); n++; } }
    // origin in the middle, a cluster system cut off (surrounded by 12 empty hexes) to force a full search
    const oq = 320, or = 400, origin = getHexId(oq, or); hexStates.set(origin, { type: 'SYSTEM_PRESENT', mgt2eData: { name: 'Origin', uwp: 'A788899-C' } });
    const iso = getHexId(oq + 8, or); for (let dq = -6; dq <= 6; dq++) for (let dr = -6; dr <= 6; dr++) { const c = { q: oq + 8 + dq, r: or + dr }; const id = getHexId(c.q, c.r); if (id && getHexDistance(c.q, c.r, oq + 8, or) <= 6 && id !== iso) hexStates.delete(id); }
    hexStates.set(iso, { type: 'SYSTEM_PRESENT', mgt2eData: { name: 'Isolated', uwp: 'A788899-C' } });
    const out = { hexStates: hexStates.size, systems: n };
    for (const j of [1, 2, 4, 6, 12]) { const t0 = performance.now(); const d = JumpMap.computeJumpData(origin, 12, j); out['J' + j] = Math.round(performance.now() - t0) + 'ms reached ' + d.reachableCount; }
    const t1 = performance.now(); JumpMap.render(origin, { distance: 12, jumpNum: 12 }); out.render_J12 = Math.round(performance.now() - t1) + 'ms';
    return out; });
  rec('J perf 400 sectors', 'INFO', JSON.stringify(r));
});
