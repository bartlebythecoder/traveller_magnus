// v0.22.0 test-plan check: E1-E5 Escape asks before discarding unapplied painting (B.6.8).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_escape_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  const h = '18-A-0108';
  await ev(() => { window.__conf = []; window.__ans = false; window.confirm = m => { __conf.push(m); return __ans; }; });
  const open = async () => { await ev(h => { document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); editingHexId = h; openWorldImagePanel(); document.getElementById('btn-edit-t5-grid').click(); __conf = []; }, h); await page.waitForTimeout(250);
    return ev(() => { const c = [...document.querySelectorAll('#world-hex-editor-modal canvas')].pop().getBoundingClientRect(); return { x: c.left + c.width / 2, y: c.top + c.height / 2 }; }); };
  const paint = async R => { await ev(() => [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => /Volcano/.test(x.textContent)).click()); await page.mouse.click(R.x, R.y); await page.mouse.click(R.x + 15, R.y + 5); };
  const esc = async ans => { await ev(a => { __ans = a; document.activeElement && document.activeElement.blur && document.activeElement.blur(); }, ans); await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
  const st = () => ev(h => ({ open: !!document.getElementById('world-hex-editor-modal'), asked: __conf.length, badge: (document.querySelector('#world-hex-editor-modal') || { textContent: '' }).textContent.match(/(\d+ hexes? edited|Unedited[^)]*\))/)?.[0] || null, saved: !!TerrainEdits.load(h, 'Bo') }), h);

  // E1 no painting
  await open(); await esc(false); const e1 = await st();
  rec('E1 Escape with nothing painted closes, no question', !e1.open && e1.asked === 0 ? 'PASS' : 'FAIL', JSON.stringify(e1));
  // E2 painted: No keeps editing, Yes discards
  let R = await open(); await paint(R); await esc(false); const e2a = await st();
  await esc(true); const e2b = await st();
  rec('E2 Escape with painting asks; No keeps it, Yes discards', e2a.open && e2a.asked === 1 && /\d+ hex/.test(e2a.badge || '') && !e2b.open && e2b.asked === 2 && !e2b.saved ? 'PASS' : 'FAIL', `No: ${JSON.stringify(e2a)}; Yes: ${JSON.stringify(e2b)}`);
  // E3 painted then undone in editor
  R = await open(); await paint(R); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await page.waitForTimeout(100); const e3u = await st(); await esc(false); const e3 = await st();
  rec('E3 paint then undo: Escape closes, no question', !e3.open && e3.asked === 0 ? 'PASS' : 'FAIL', `after undo ${JSON.stringify(e3u)}; ${JSON.stringify(e3)}`);
  // E4 saved painting, opened unchanged
  R = await open(); await paint(R); await ev(() => [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => /Update World Image/.test(x.textContent)).click()); await page.waitForTimeout(200);
  const savedRec = await ev(h => JSON.stringify(TerrainEdits.load(h, 'Bo').hexes), h);
  await open(); await esc(false); const e4 = await st(); const after4 = await ev(h => JSON.stringify(TerrainEdits.load(h, 'Bo').hexes), h);
  rec('E4 saved painting opened unchanged: Escape closes, no question', !e4.open && e4.asked === 0 && after4 === savedRec ? 'PASS' : 'FAIL', JSON.stringify(e4));
  // E4b saved painting, Reset All (unapplied removal) -> asks
  await open(); await ev(() => [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => x.textContent.trim() === 'Reset All').click()); await esc(false); const e4b = await st();
  await esc(true); const after4b = await ev(h => JSON.stringify(TerrainEdits.load(h, 'Bo').hexes), h);
  rec('E4b unapplied Reset All asks; Yes keeps the saved painting', e4b.open && e4b.asked === 1 && after4b === savedRec ? 'PASS' : 'FAIL', JSON.stringify(e4b));
  // E5 Cancel button with painting: no question (deliberate)
  R = await open(); await paint(R); await ev(() => [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => x.textContent.trim() === 'Cancel').click()); await page.waitForTimeout(100); const e5 = await st();
  rec('E5 Cancel button still closes without asking', !e5.open && e5.asked === 0 ? 'PASS' : 'FAIL', JSON.stringify(e5));
  // E6 System Details palette still open after Escape (B.4.5)
  const e6 = await ev(() => ({ details: document.getElementById('hex-editor') && document.getElementById('hex-editor').classList.contains('visible') }));
  rec('E6 map state after the Escapes', 'INFO', JSON.stringify(e6));
  rec('E errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
