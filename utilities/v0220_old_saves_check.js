// v0.22.0 test-plan check: v0.13.3 and v0.18.3 saves load and open the World Hex Editor with no errors.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_old_saves_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  for (const f of ['sectors/solo_6_2026_05_31.json', 'sectors/solo_6_2026_11_15.json']) {
    await H.load(f);
    const r = await page.evaluate(() => { let n = 0; hexStates.forEach(st => { if (st && st.terrainEdits) n++; });
      editingHexId = '18-A-0202'; openWorldImagePanel(); document.getElementById('btn-edit-t5-grid').click();
      const ok = !!document.getElementById('world-hex-editor-modal');
      [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => x.textContent.trim() === 'Cancel').click();
      document.querySelectorAll('#world-image-panel').forEach(p => p.remove());
      return { hexes: hexStates.size, painted: n, editorOpened: ok }; });
    rec(`old save ${f}`, r.editorOpened ? 'PASS' : 'FAIL', JSON.stringify(r));
  }
  rec('old errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
