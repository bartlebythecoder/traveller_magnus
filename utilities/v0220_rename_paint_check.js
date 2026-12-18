// v0.22.0 test-plan check: B.6.4 renaming a body in Edit System carries its painting (ruling #7).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_rename_paint_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  const clickSE = label => ev(l => { const b = [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === l); if (!b) throw new Error('no ' + l); b.click(); }, label);
  const waitSEclosed = () => page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 20000 }).then(() => page.waitForTimeout(300));
  await ev(() => {
    window.__names = hid => { const n = SystemViewer.normalizeSystem(hexStates.get(hid)); const out = []; const go = l => (l || []).forEach(x => { if (x) { out.push(x.name); go(x.moons); } }); go(n && n.worlds); return out; };
    window.__body = (hid, name) => { const n = SystemViewer.normalizeSystem(hexStates.get(hid)); let w = null; const go = l => (l || []).forEach(x => { if (x && x.name === name) w = w || x; go(x && x.moons); }); go(n.worlds); return w; };
    window.__setEdit = (hid, name, sym, k) => { const w = __body(hid, name); const N = WorldHexGrid.clampN(Number(w && w.size) || 8); const g = WorldHexGrid.getGrid(N);
      const hexes = {}; for (let i = 0; i < Math.min(k || 10, g.cellCount); i++) hexes[g.cells[i].id] = sym || 'volcano'; return TerrainEdits.save(hid, name, hexes, { sizeCode: N, N }); };
    window.__sig = (hid, name) => { const r = TerrainEdits.load(hid, name); return r ? Object.values(r.hexes)[0] + ':' + Object.keys(r.hexes).length : null; };
    window.__keys = hid => Object.keys((hexStates.get(hid) || {}).terrainEdits || {}).sort();
    window.__renderable = hid => { const n = SystemViewer.normalizeSystem(hexStates.get(hid)); const out = []; const go = l => (l || []).forEach(x => { if (x) { if (x.name && ExportCore.canRenderImage(x)) out.push(x.name); go(x.moons); } }); go(n && n.worlds); return out; };
  });
  const openSE = async h => { await ev(h => { if (SystemViewer.isOpen()) SystemViewer.close(); SystemEditor.openEdit(h); }, h); await page.waitForTimeout(500); };
  const setName = (from, to) => ev(([from, to]) => { const inp = [...document.querySelectorAll('#se-editor-panel input[type=text]')].find(i => i.value === from); if (!inp) return false; inp.value = to; inp.dispatchEvent(new Event('change')); return true; }, [from, to]);
  const save = async () => { await page.waitForTimeout(300); await clickSE('Save'); await waitSEclosed(); await ev(() => SystemViewer.isOpen() && SystemViewer.close()); };

  // 1. mainworld rename (MgT2E)
  { const h = '18-A-0108';
    await ev(h => __setEdit(h, 'Bo', 'volcano', 10), h);
    await openSE(h); const ok = await setName('Bo', 'Bo Prime'); await save();
    const r = await ev(h => ({ keys: __keys(h), sig: __sig(h, 'Bo Prime'), hex: hexStates.get(h).name }), h);
    rec('R1 MgT2E mainworld rename', ok && r.sig === 'volcano:10' && r.keys.join() === 'Bo Prime' ? 'PASS' : 'FAIL', JSON.stringify(r));
    // map undo of the Save: old name, painting under the old name
    await page.mouse.click(700, 450); await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    const u = await ev(h => ({ keys: __keys(h), sigOld: __sig(h, 'Bo'), hasBo: __names(h).includes('Bo') }), h);
    rec('R6 map undo of rename Save', u.hasBo && u.sigOld === 'volcano:10' && u.keys.join() === 'Bo' ? 'PASS' : 'FAIL', JSON.stringify(u));
    await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(300);
    const rd = await ev(h => ({ keys: __keys(h), sig: __sig(h, 'Bo Prime') }), h);
    rec('R6b redo of rename Save', rd.sig === 'volcano:10' && rd.keys.join() === 'Bo Prime' ? 'PASS' : 'FAIL', JSON.stringify(rd));
  }
  // 2. moon rename (MgT2E) + 3. swap two worlds + 4. blank + 5. discard + 9. zero-edit
  const pick = await ev(() => { for (const [h, st] of hexStates) { if (!st || !st.mgtSystem || !SystemEditor.canEdit(h) || h === '18-A-0108') continue;
      const n = SystemViewer.normalizeSystem(st); let moon = null; const tops = (n.worlds || []).filter(w => w.name && ExportCore.canRenderImage(w) && !(w.type || '').match(/Mainworld/));
      (n.worlds || []).forEach(w => (w.moons || []).forEach(x => { if (!moon && x && x.name && ExportCore.canRenderImage(x) && Number(x.size) >= 2) moon = x.name; }));
      if (moon && tops.length >= 2) return { h, moon, a: tops[0].name, b: tops[1].name }; } });
  { const { h, moon, a, b } = pick;
    await ev(([h, moon, a, b]) => { __setEdit(h, moon, 'woods', 6); __setEdit(h, a, 'desert', 7); __setEdit(h, b, 'icecap', 8); }, [h, moon, a, b]);
    const before = await ev(h => JSON.stringify(hexStates.get(h).terrainEdits), h);
    // 9. zero-edit Save
    await openSE(h); await clickSE('Preview'); await save();
    const z = await ev(h => JSON.stringify(hexStates.get(h).terrainEdits), h);
    rec('R9 zero-edit Save leaves painting as is', z === before ? 'PASS' : 'FAIL', `${h}`);
    // 5. rename then Discard
    await openSE(h); await setName(a, a + ' X'); await page.waitForTimeout(200);
    await clickSE('Cancel'); await page.waitForTimeout(200);
    await ev(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Discard' && x.offsetParent); b && b.click(); }); await page.waitForTimeout(500);
    await ev(() => SystemViewer.isOpen() && SystemViewer.close());
    const d = await ev(h => JSON.stringify(hexStates.get(h).terrainEdits), h);
    rec('R5 rename then Discard moves nothing', d === before ? 'PASS' : 'FAIL', h);
    // 2 + 3 + 4 in one Save: moon renamed, a<->b swapped, nothing blank yet
    await openSE(h);
    const m1 = await setName(moon, moon + ' Renamed');
    const s1 = await setName(a, '__TMP__'); const s2 = await setName(b, a); const s3 = await setName('__TMP__', b);
    await save();
    const r = await ev(([h, moon, a, b]) => ({ keys: __keys(h), moon: __sig(h, moon + ' Renamed'), a: __sig(h, a), b: __sig(h, b), oldMoon: __sig(h, moon), names: __names(h).filter(n => [moon + ' Renamed', a, b].includes(n)) }), [h, moon, a, b]);
    rec('R2 moon rename', m1 && r.moon === 'woods:6' && r.oldMoon === null ? 'PASS' : 'FAIL', JSON.stringify(r));
    rec('R3 two worlds swap names', s1 && s2 && s3 && r.a === 'icecap:8' && r.b === 'desert:7' ? 'PASS' : 'FAIL', `${a} now ${r.a}, ${b} now ${r.b}`);
    // 4. blank name: nothing moves
    const before4 = await ev(h => JSON.stringify(hexStates.get(h).terrainEdits), h);
    await openSE(h); const bl = await setName(a, ''); await save();
    const r4 = await ev(([h, a]) => ({ same: JSON.stringify(hexStates.get(h).terrainEdits), has: __names(h).includes(a) }), [h, a]);
    rec('R4 blank name keeps painting', bl && r4.same === before4 && r4.has ? 'PASS' : 'FAIL', `name kept ${r4.has}`);
  }
  // 8. CT and T5 rename of a renderable world
  for (const [ed, key] of [['CT', 'ctSystem'], ['T5', 't5System']]) {
    const p = await ev(key => { for (const [h, st] of hexStates) { if (!st || !st[key] || !SystemEditor.canEdit(h)) continue; const r = __renderable(h); if (r.length) return { h, name: r[r.length - 1] }; } }, key);
    if (!p) { rec(`R8 ${ed} rename`, 'SKIP', 'no system'); continue; }
    await ev(([h, n]) => __setEdit(h, n, 'crater', 5), [p.h, p.name]);
    await openSE(p.h); const ok = await setName(p.name, p.name + ' Nova'); await save();
    const r = await ev(([h, n]) => ({ keys: __keys(h), sig: __sig(h, n + ' Nova'), exists: __names(h).includes(n + ' Nova') }), [p.h, p.name]);
    rec(`R8 ${ed} rename`, ok && r.exists && r.sig === 'crater:5' ? 'PASS' : 'FAIL', `${p.h} ${p.name}: ${JSON.stringify(r)}`);
  }
  rec('R errors', errs.filter(e => !/^DIALOG/.test(e)).length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 300));
});
