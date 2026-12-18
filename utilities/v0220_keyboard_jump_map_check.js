// v0.22.0 test-plan check: map shortcuts do nothing while the Jump Map is open.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_keyboard_jump_map_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  const hid = '18-A-0108';
  const vis = () => ev(() => { const v = id => { const e = document.getElementById(id); return e ? e.classList.contains('visible') : null; };
    return { route: v('route-window'), border: v('border-window'), region: v('region-window'), filter: v('filter-modal'), legend: window.mapLegendEnabled === true, filterSusp: !!window.filterSuspended }; });
  const openEd = () => ev(hid => { selectedHexes.clear(); selectedHexes.add(hid); openHexEditor(hid);
      document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); openWorldImagePanel(); document.getElementById('btn-edit-t5-grid').click(); }, hid);
  await openEd();
  const cv = await ev(() => { const a = document.querySelectorAll('#world-hex-editor-modal canvas'); return a[a.length-1].getBoundingClientRect().toJSON(); });
  await page.mouse.click(cv.left + 30, cv.top + 30);  // focus stage area
  const res = {};
  for (const k of ['r', 'b', 'g', 'l', 'f', 'Shift+F']) {
    const a = await vis(); await page.keyboard.press(k); await page.waitForTimeout(150); const b = await vis();
    const ch = Object.keys(a).filter(x => a[x] !== b[x]).map(x => `${x}:${a[x]}->${b[x]}`);
    res[k] = ch.length ? ch.join(',') : 'no change';
  }
  rec('B.4.4 letters', Object.values(res).every(v => v === 'no change') ? 'PASS' : 'FAIL', JSON.stringify(res));
  // Ctrl+S
  const dl = []; page.removeAllListeners('dialog'); page.on('dialog', d => { dl.push(d.message().slice(0, 90)); d.dismiss(); });
  const u0 = await ev(() => window.undoStack.length);
  await page.keyboard.press('Control+s'); await page.waitForTimeout(3000);
  const u1 = await ev(() => window.undoStack.length);
  rec('B.4.4 Ctrl+S', dl.length === 0 && u0 === u1 ? 'PASS' : 'FAIL', `dialogs ${JSON.stringify(dl)}; map undo stack ${u0}->${u1}`);
  page.removeAllListeners('dialog'); page.on('dialog', d => d.accept());
  // Space
  const sp0 = await vis(); await page.keyboard.press('Space'); const sp1 = await vis();
  rec('B.4.4 Space', JSON.stringify(sp0) === JSON.stringify(sp1) ? 'PASS' : 'FAIL', '');
  // B.4.7
  await ev(() => { const m = document.getElementById('world-hex-editor-modal'); if (m) Array.from(m.querySelectorAll('button')).find(b => b.textContent === 'Cancel').click(); });
  for (let i = 0; i < 5; i++) await ev(() => { document.getElementById('btn-edit-t5-grid').click(); Array.from(document.querySelectorAll('#world-hex-editor-modal button')).find(b => b.textContent === 'Cancel').click(); });
  await ev(() => document.getElementById('btn-edit-t5-grid').click());
  const cv2 = await ev(() => { const a = document.querySelectorAll('#world-hex-editor-modal canvas'); return a[a.length-1].getBoundingClientRect().toJSON(); });
  await page.click('#world-hex-editor-modal button[data-sym-key="crater"]');
  await page.mouse.click(cv2.left + cv2.width * 0.5, cv2.top + cv2.height * 0.5);
  await page.mouse.click(cv2.left + cv2.width * 0.3, cv2.top + cv2.height * 0.5);
  const badge = () => ev(() => document.getElementById('world-hex-editor-modal').children[0].children[2].textContent);
  const x0 = await badge(); await page.keyboard.press('Control+z'); const x1 = await badge();
  rec('B.4.7', x0 === '2 hexes edited' && x1 === '1 hex edited' ? 'PASS' : 'FAIL', `after 5 open/close: 2 strokes ${x0}; one Ctrl+Z -> ${x1}`);
  rec('B.4b errors', errs.length ? 'FAIL' : 'PASS', errs.join(' | '));
});
