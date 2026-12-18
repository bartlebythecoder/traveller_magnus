// v0.22.0 test-plan check: B.6.5 regenerating deletes painting of worlds that are gone (ruling #8).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_prune_paint_check.js
const { run } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  await ev(async src => { const f = eval(src); return await f(); }, GEN_SRC);
  await ev(() => {
    window.__bodies = hid => { const n = SystemViewer.normalizeSystem(hexStates.get(hid)); const out = []; const go = l => (l || []).forEach(x => { if (x) { if (x.name && ExportCore.canRenderImage(x)) out.push(x); go(x.moons); } }); go(n && n.worlds); return out; };
    window.__paintName = (hid, name, size) => { const N = WorldHexGrid.clampN(Number(size) || 8); const g = WorldHexGrid.getGrid(N); const hx = {}; for (let i = 0; i < Math.min(3, g.cellCount); i++) hx[g.cells[i].id] = 'crater'; return TerrainEdits.save(hid, name, hx, { sizeCode: N, N }); };
    window.__count = () => { let n = 0; hexStates.forEach(st => { if (st && st.terrainEdits) n += Object.keys(st.terrainEdits).length; }); return n; };
    window.__keys = hid => Object.keys((hexStates.get(hid) || {}).terrainEdits || {}).sort();
  });
  // S1: every renderable body of every system in sector 18 subsectors A-E and solo_6 sector 17 sample
  const s1 = await ev(() => { let painted = 0; const byEd = {};
    hexStates.forEach((st, h) => { if (!st || !/^1[78]-/.test(h)) return; const b = __bodies(h); b.forEach(w => { if (__paintName(h, w.name, w.size)) { painted++; const ed = st.mgtSystem ? 'MgT2E' : st.ctSystem ? 'CT' : st.t5System ? 'T5' : st.rttSystem ? 'RTT' : st.aowSystem ? 'AoW' : 'other'; byEd[ed] = (byEd[ed] || 0) + 1; } }); });
    const before = __count(); const removed = TerrainEdits.pruneOrphans(); return { painted, byEd, before, removed, after: __count() }; });
  rec('P1 sweep deletes nothing on unchanged systems (normalised names)', s1.removed === 0 && s1.painted > 500 ? 'PASS' : 'FAIL', JSON.stringify(s1));
  // S2: real panel path (World Image panel -> Edit Terrain -> paint -> Update) incl. UWP-only hexes
  const sample = await ev(() => { const by = {}; hexStates.forEach((st, h) => { if (!st) return;
      const ed = st.mgtSystem ? 'MgT2E' : st.ctSystem ? 'CT' : st.t5System ? 'T5' : st.rttSystem ? 'RTT' : (st.mgt2eData || st.ctData || st.t5Data) ? 'UWP-only' : null;
      if (!ed) return; (by[ed] = by[ed] || []); if (by[ed].length < 4) by[ed].push(h); }); return by; });
  const panel = [];
  for (const [ed, hexes] of Object.entries(sample)) for (const h of hexes) {
    const opened = await ev(h => { document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); editingHexId = h; try { openWorldImagePanel(); } catch (e) { return 'throw ' + e.message; } const b = document.getElementById('btn-edit-t5-grid'); if (!b) return 'nobtn'; b.click(); return !!document.getElementById('world-hex-editor-modal'); }, h);
    if (opened !== true) { panel.push(`${ed} ${h}: ${opened}`); continue; }
    await page.waitForTimeout(150);
    const R = await ev(() => { const c = [...document.querySelectorAll('#world-hex-editor-modal canvas')].pop().getBoundingClientRect(); return { x: c.left + c.width / 2, y: c.top + c.height / 2 }; });
    await ev(() => [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => /Volcano/.test(x.textContent)).click());
    await page.mouse.click(R.x, R.y);
    await ev(() => [...document.querySelectorAll('#world-hex-editor-modal button')].find(x => /Update World Image/.test(x.textContent)).click()); await page.waitForTimeout(150);
    await ev(() => document.querySelectorAll('#world-image-panel').forEach(p => p.remove()));
    const keys = await ev(h => Object.entries((hexStates.get(h) || {}).terrainEdits || {}).filter(([, r]) => Object.values(r.hexes).includes('volcano')).map(([k]) => k), h);
    panel.push(`${ed} ${h}: ${keys.join('/') || 'NONE'}`);
  }
  const s2 = await ev(() => { const before = __count(); const removed = TerrainEdits.pruneOrphans(); return { before, removed }; });
  rec('P2 sweep keeps painting applied through the panels', s2.removed === 0 ? 'PASS' : 'FAIL', `${JSON.stringify(s2)}; ${panel.join('; ')}`);
  // P3 regenerate MgT2E BU over a painted MgT2E hex -> painting deleted; undo -> back; redo -> gone; other hexes untouched
  const undo = async () => { await page.mouse.click(700, 450); await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.waitForTimeout(300); };
  const redo = async () => { await page.mouse.click(700, 450); await page.keyboard.press('Escape'); await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(300); };
  const regen = (h, fn) => ev(async ([h, fn]) => { selectedHexes.clear(); selectedHexes.add(h); await window[fn](true); await new Promise(r => setTimeout(r, 1500)); }, [h, fn]);
  const painted = await ev(() => [...hexStates].filter(([h, st]) => /^18-A-/.test(h) && st && st.mgtSystem && st.terrainEdits && Object.keys(st.terrainEdits).length >= 3).map(([h]) => h).sort());
  console.log('painted MgT2E hexes', painted.length);
  const cases = [['P3 regenerate MgT2E, same seed', painted[0], 'runMgT2EBottomUpMacro', null, 'same'],
                 ['P3b regenerate MgT2E, other seed', painted[1], 'runMgT2EBottomUpMacro', 'OtherSeed', 'regen'],
                 ['P4 switch to CT', painted[2], 'runCTBottomUpMacro', null, 'switch'],
                 ['P4b switch to T5', painted[3], 'runT5Macro', null, 'switch']];
  for (const [lab, h, fn, seed, kind] of cases) {
    const totalBefore = await ev(() => __count());
    const k0 = await ev(h => __keys(h), h);
    const sig0 = await ev(h => Object.fromEntries(__bodies(h).map(b => [b.name, (b.uwp || '').slice(1, 4)])), h);
    if (seed) await ev(s => setRandomSeed(s), seed);
    await regen(h, fn);
    if (seed) await ev(() => setRandomSeed('TravellerMagnus'));
    const k1 = await ev(h => ({ keys: __keys(h), names: __bodies(h).map(b => b.name) }), h);
    const sig1 = await ev(h => Object.fromEntries(__bodies(h).map(b => [b.name, (b.uwp || '').slice(1, 4)])), h);
    const sameNamed = k0.filter(k => k1.names.includes(k));
    const totalAfter = await ev(() => __count());
    await undo(); const k2 = await ev(h => __keys(h), h);
    await redo(); const k3 = await ev(h => __keys(h), h);
    // expected: a key survives only if same name and same S/A/H digits and (kind !== 'switch')
    const expect = k0.filter(k => kind !== 'switch' && k in sig1 && sig0[k] === sig1[k]);
    const ok = k0.length > 0 && JSON.stringify(k1.keys) === JSON.stringify(expect.sort()) && totalAfter === totalBefore - (k0.length - k1.keys.length) && k2.join() === k0.join() && k3.join() === k1.keys.join();
    rec(lab, ok ? 'PASS' : 'FAIL', `${h}: before ${k0.length}; reused names ${sameNamed.length}; kept ${k1.keys.length} (expected ${expect.length}); map total ${totalBefore}->${totalAfter}; undo ${k2.length}; redo ${k3.length}`);
  }
  // P5 expand MgT2E socioeconomics on a painted hex -> painting kept
  { const h = '18-A-0109'; const k0 = await ev(h => __keys(h), h);
    const r = await ev(async h => { selectedHexes.clear(); selectedHexes.add(h); const b = document.getElementById('ctx-expand-mgt2e-socio') || document.querySelector('[id*=expand][id*=mgt2e][id*=socio]'); if (!b) return 'nobtn'; b.click(); await new Promise(r => setTimeout(r, 1500)); const d = [...document.querySelectorAll('button')].find(x => x.offsetParent && /^(Keep|Recalc|OK|Continue|Expand)/i.test(x.textContent.trim())); if (d) { d.click(); await new Promise(r => setTimeout(r, 1500)); } return 'ok'; }, h);
    const k1 = await ev(h => __keys(h), h);
    rec('P5 expand socio keeps painting', r === 'ok' && k1.join() === k0.join() && k0.length > 0 ? 'PASS' : (r !== 'ok' ? 'SKIP' : 'FAIL'), `${r}; ${k0.length} -> ${k1.length}`);
  }
  // P6 Edit System: delete a painted world -> its painting deleted; undo -> back
  { const h = '18-A-0110';
    const target = await ev(h => { const b = __bodies(h).filter(x => !/Mainworld/.test(x.type || '') && !(x.isMoon)); return b.length ? b[b.length - 1].name : null; }, h);
    const k0 = await ev(h => __keys(h), h);
    await ev(h => { if (SystemViewer.isOpen()) SystemViewer.close(); SystemEditor.openEdit(h); }, h); await page.waitForTimeout(500);
    const del = await ev(t => { const inp = [...document.querySelectorAll('#se-editor-panel input[type=text]')].find(i => i.value === t); if (!inp) return 'noinput'; let row = inp.parentElement; for (let i = 0; i < 6 && row; i++) { const x = [...row.querySelectorAll('button')].find(b => /^(✕|×|🗑|Delete|−)$/.test(b.textContent.trim()) || /delete|remove/i.test(b.title || '')); if (x) { x.click(); return 'clicked'; } row = row.parentElement; } return 'nobtn'; }, target);
    await page.waitForTimeout(300);
    await ev(() => { const d = [...document.querySelectorAll('button')].find(x => x.offsetParent && /^(Delete All|Delete|Yes)$/.test(x.textContent.trim()) && !x.closest('#se-editor-panel .se-body-row')); d && d.click(); }); await page.waitForTimeout(300);
    await ev(() => [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Save').click());
    await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 20000 }); await page.waitForTimeout(300);
    await ev(() => SystemViewer.isOpen() && SystemViewer.close());
    const k1 = await ev(h => ({ keys: __keys(h), names: __bodies(h).map(b => b.name) }), h);
    await undo(); const k2 = await ev(h => __keys(h), h);
    rec('P6 Edit System delete world drops its painting', del === 'clicked' && !k1.keys.includes(target) && !k1.names.includes(target) && k1.keys.length === k0.length - 1 && k2.join() === k0.join() ? 'PASS' : 'FAIL', `${target}: ${del}; ${k0.length} -> ${k1.keys.length}; still a body: ${k1.names.includes(target)}; undo ${k2.length}`);
  }
  rec('P errors', errs.filter(e => !/^DIALOG/.test(e)).length ? 'FAIL' : 'PASS', errs.filter(e => !/^DIALOG/.test(e)).join('|').slice(0, 300));
});
