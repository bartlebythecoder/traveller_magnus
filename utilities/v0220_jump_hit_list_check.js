// v0.22.0 test-plan check: C.4.3 a Jump Map render leaves the live map label hit list alone (#13).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_jump_hit_list_check.js
const { run } = require('./v0220_harness.js');
const fs = require('fs'), path = require('path');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  for (const [lab, h, d, j] of [['d4', '18-J-1226', 4, 2], ['d8', '18-J-1226', 8, 2], ['d12', '17-P-3230', 12, 2]]) {
    const b64 = await ev(([h, d, j]) => { const r = JumpMap.render(h, { distance: d, jumpNum: j }); return r.canvas.toDataURL('image/png').split(',')[1]; }, [h, d, j]);
    fs.writeFileSync(path.join(require('./v0220_harness.js').OUT, `jmfix_${lab}.png`), Buffer.from(b64, 'base64'));
  }
  // C.4.3 label hit list unchanged by a Jump Map render
  const hits = await ev(() => { draw(); const a = getMapLabelHits().length; JumpMap.render('18-J-1226', { distance: 8, jumpNum: 2 }); const b = getMapLabelHits().length; return { before: a, after: b }; });
  rec('C.4.3 label hit list unchanged by Jump Map', hits.before === hits.after ? 'PASS' : 'FAIL', JSON.stringify(hits));
  rec('jm errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
