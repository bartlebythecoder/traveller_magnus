// v0.22.0 test-plan check: B.6.1/B.6.2 terrain painting kept out of map undo (ruling #6).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_undo_paint_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    window.__mw = h => hexStates.get(h).mgtSystem.mainworld.name;
    window.__has = h => !!TerrainEdits.load(h, __mw(h));
    window.__cnt = h => { const r = TerrainEdits.load(h, __mw(h)); return r ? Object.keys(r.hexes).length : 0; };
    window.__mapChange = (h, v) => { saveHistoryState('TEST marker ' + v); hexStates.get(h).testMarker = v; };
    window.__paint = (h, n) => { const N = WorldHexGrid.clampN(Number(hexStates.get(h).mgtSystem.mainworld.size) || 8); const g = WorldHexGrid.getGrid(N);
      const hx = {}; for (let i = 0; i < Math.min(n, g.cellCount); i++) hx[g.cells[i].id] = 'volcano'; return TerrainEdits.save(h, __mw(h), hx, { sizeCode: N, N }); };
  });
  const pool = await ev(() => [...hexStates].filter(([h, st]) => /^18-A-/.test(h) && st && st.mgtSystem && st.mgtSystem.mainworld && Number(st.mgtSystem.mainworld.size) >= 2 && ExportCore.canRenderImage(st.mgtSystem.mainworld)).map(([h]) => h).sort());
  console.log('pool', pool.slice(0, 8).join(' '));
  const undo = async () => { await page.mouse.click(700, 450); await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.waitForTimeout(250); };
  const redo = async () => { await page.mouse.click(700, 450); await page.keyboard.press('Escape'); await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(250); };
  const st = h => ev(h => ({ marker: hexStates.get(h).testMarker || null, edits: __cnt(h), type: hexStates.get(h).type, undo: undoStack.length, redo: redoStack.length }), h);

  // 1. map change, then paint through the real editor + Apply, then undo / redo
  const h1 = pool[0];
  await ev(h => __mapChange(h, 'A'), h1);
  await ev(h => { editingHexId = h; openWorldImagePanel(); document.getElementById('btn-edit-t5-grid').click(); }, h1); await page.waitForTimeout(400);
  const R = await ev(() => { const c = [...document.querySelectorAll('#world-hex-editor-modal canvas')].pop().getBoundingClientRect(); return { x: c.left + c.width / 2, y: c.top + c.height / 2 }; });
  await ev(() => { const b = [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => /Volcano/.test(x.textContent)); b.click(); });
  await page.mouse.move(R.x - 60, R.y); await page.mouse.down(); for (let i = 0; i < 12; i++) await page.mouse.move(R.x - 60 + i * 10, R.y, { steps: 2 }); await page.mouse.up();
  await ev(() => [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => /Update World Image/.test(x.textContent)).click()); await page.waitForTimeout(400);
  await ev(() => document.querySelectorAll('#world-image-panel').forEach(p => p.remove()));
  const s1a = await st(h1);
  await undo(); const s1b = await st(h1);
  await redo(); const s1c = await st(h1);
  rec('B.6.9 undo/redo after Apply (real editor)', s1a.edits > 0 && s1b.marker === null && s1b.edits === s1a.edits && s1c.marker === 'A' && s1c.edits === s1a.edits ? 'PASS' : 'FAIL',
    `applied ${JSON.stringify(s1a)}; Ctrl+Z ${JSON.stringify(s1b)}; redo ${JSON.stringify(s1c)}`);

  // 2. undo a map change, paint, redo: redo restores the change, keeps the new painting
  const h2 = pool[1];
  await ev(h => __mapChange(h, 'B'), h2); await undo();
  await ev(h => __paint(h, 9), h2); const s2a = await st(h2);
  await redo(); const s2b = await st(h2);
  rec('B.6.9c paint while a redo is pending', s2b.marker === 'B' && s2b.edits === 9 ? 'PASS' : 'FAIL', `${JSON.stringify(s2a)} -> redo ${JSON.stringify(s2b)}`);

  // 3. painted, map change, Reset All (clear), undo: painting must stay cleared
  const h3 = pool[2];
  await ev(h => __paint(h, 7), h3); await ev(h => __mapChange(h, 'C'), h3);
  await ev(h => TerrainEdits.clear(h, __mw(h)), h3); await undo(); const s3 = await st(h3);
  rec('B.6.9d cleared painting stays cleared after undo', s3.marker === null && s3.edits === 0 ? 'PASS' : 'FAIL', JSON.stringify(s3));

  // 4. painted, Set Empty, undo: hex and its painting come back; redo empties again
  const h4 = pool[3];
  await ev(h => __paint(h, 5), h4);
  await ev(h => { selectedHexes.clear(); selectedHexes.add(h); document.getElementById('ctx-manual-empty').click(); }, h4);
  const s4a = await ev(h => ({ type: hexStates.get(h) && hexStates.get(h).type, te: !!(hexStates.get(h) || {}).terrainEdits }), h4);
  await undo(); const s4b = await st(h4);
  await redo(); const s4c = await ev(h => ({ type: hexStates.get(h) && hexStates.get(h).type, te: !!(hexStates.get(h) || {}).terrainEdits }), h4);
  await undo(); const s4d = await st(h4);
  rec('B.6.9e Set Empty undo restores painting', s4b.edits === 5 && s4d.edits === 5 && s4c.type !== 'SYSTEM' ? 'PASS' : 'FAIL', `empty ${JSON.stringify(s4a)}; undo ${JSON.stringify(s4b)}; redo ${JSON.stringify(s4c)}; undo ${JSON.stringify(s4d)}`);

  // 5. painting after Set Empty is impossible; painting before a regenerate: undo of regenerate keeps latest painting
  const h5 = pool[4];
  await ev(h => __paint(h, 4), h5);
  await ev(async h => { selectedHexes.clear(); selectedHexes.add(h); await runMgT2EBottomUpMacro(true); await new Promise(r => setTimeout(r, 1200)); }, h5);
  await ev(h => { const st = hexStates.get(h); const n = st.mgtSystem.mainworld.name; }, h5);
  await undo(); const s5 = await st(h5);
  rec('B.6.9f undo regenerate restores system with painting', s5.edits === 4 ? 'PASS' : 'FAIL', JSON.stringify(s5));

  // 6. the snapshots in the stacks hold copies, not live references
  const shared = await ev(h => { const rec = TerrainEdits.load(h, __mw(h)); const s = undoStack.concat(redoStack).map(x => x.hexStates.find(e => e[0] === h)).filter(Boolean)[0]; return s && s[1].terrainEdits && s[1].terrainEdits[__mw(h)] === rec; }, h1);
  rec('B.6.9g snapshot copies are independent', shared === false || shared == null ? 'PASS' : 'FAIL', String(shared));
  rec('B.6.9 errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 300));
});
