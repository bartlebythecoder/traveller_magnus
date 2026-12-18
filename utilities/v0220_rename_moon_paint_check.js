// v0.22.0 test-plan check: B.6.4 CT and T5 moon renames carry their painting.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_rename_moon_paint_check.js
const { run } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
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

  await ev(async src => { const f = eval(src); return await f(); }, GEN_SRC);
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
