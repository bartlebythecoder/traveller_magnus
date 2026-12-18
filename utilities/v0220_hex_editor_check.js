// v0.22.0 test-plan check: B.2.0-B.2.9 World Hex Editor painting, pick, undo, zoom.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_hex_editor_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  // Page helpers
  await page.evaluate(() => {
    window.__W = {
      pickMW(minSize) {
        for (const [hid, st] of hexStates.entries()) {
          if (!st || !st.mgtSystem || !st.mgt2eData) continue;
          const n = SystemViewer.normalizeSystem(st);
          const m = n && (n.worlds || []).find(w => w.type === 'Mainworld' && ExportCore.canRenderImage(w) && Number(w.size) >= minSize && Number(w.size) <= 10);
          if (m) return { hid, name: m.name, size: m.size };
        }
      },
      openEditor(hid) {
        editingHexId = hid;
        document.querySelectorAll('#world-image-panel,#world-hex-editor-modal').forEach(p => p.remove());
        openWorldImagePanel();
        document.getElementById('btn-edit-t5-grid').click();
      },
      modal() { return document.getElementById('world-hex-editor-modal'); },
      badge() { const m = this.modal(); return m ? m.children[0].children[2].textContent : null; },
      status() { const m = this.modal(); if (!m) return null; const f = m.lastElementChild; return f.firstElementChild.textContent; },
      btn(re) { return Array.from(this.modal().querySelectorAll('button:not([data-sym-key])')).find(b => re.test(b.textContent)); },
      canvas() { const a = this.modal().querySelectorAll('canvas'); return a[a.length-1]; },
      grid(N) { return WorldHexGrid.getGrid(N); },
      // screen coords of the k-th net polygon instance of cell idx, at zoom 1, pan 0
      cellXY(N, idx, k = 0) {
        const g = WorldHexGrid.getGrid(N);
        const c = this.canvas(); const r = c.getBoundingClientRect();
        const cssW = Math.max(300, Math.floor(c.parentElement.getBoundingClientRect().width));
        const cssH = Math.max(200, Math.floor(c.parentElement.getBoundingClientRect().height));
        const availW = Math.max(100, cssW - 48), availH = Math.max(100, cssH - 40);
        const s = Math.min(availW / g.netWidth, availH / g.netHeight);
        const ox = (cssW - g.netWidth * s) / 2, oy = (cssH - g.netHeight * s) / 2;
        const p = g.netPolys[g.cellToPolys[idx][k]];
        return { x: r.left + ox + p.cx * s, y: r.top + oy + p.cy * s, copies: g.cellToPolys[idx].length };
      },
      cellIdxFromStatus() { const m = /Hex (\S+)/.exec(this.status() || ''); return m ? m[1] : null; },
    };
  });
  const mw = await page.evaluate(() => __W.pickMW(7));
  console.log('target', JSON.stringify(mw));
  const N = Math.max(1, Math.min(16, Number(mw.size)));
  const ev = (f, a) => page.evaluate(f, a);
  await ev(h => __W.openEditor(h), mw.hid);
  await page.waitForTimeout(300);

  // pick interior cell, seam cell, pentagon
  const cells = await ev(N => {
    const g = WorldHexGrid.getGrid(N);
    let interior = -1, seam = -1, pent = -1;
    for (let i = 0; i < g.cellCount; i++) {
      const c = g.cells[i];
      const copies = g.cellToPolys[i].length;
      if (interior < 0 && copies === 1 && g.neighbors[i].length === 6 && Math.abs(c.lat) < 0.3) interior = i;
      if (seam < 0 && copies >= 2 && g.neighbors[i].length === 6) seam = i;
      if (pent < 0 && g.neighbors[i].length === 5 && c.lat > 1.5) pent = i;
    }
    return { interior, seam, pent, ids: [g.cells[interior].id, g.cells[seam].id, g.cells[pent].id] };
  }, N);
  console.log('cells', JSON.stringify(cells));

  // Hit accuracy check
  const xy = await ev(([N, i]) => __W.cellXY(N, i), [N, cells.interior]);
  await page.mouse.move(xy.x, xy.y);
  const hov = await ev(() => __W.cellIdxFromStatus());
  rec('B.2.0 hit mapping', hov === cells.ids[0] ? 'PASS' : 'FAIL', `expected ${cells.ids[0]} got ${hov}`);

  // B.2.1: each symbol single click on interior cell
  const syms = await ev(() => Array.from(__W.modal().querySelectorAll('button[data-sym-key]')).map(b => b.dataset.symKey));
  const r21 = [];
  for (const s of syms) {
    await page.click(`#world-hex-editor-modal button[data-sym-key="${s}"]`);
    await page.mouse.click(xy.x, xy.y);
    await page.mouse.move(xy.x + 1, xy.y);
    r21.push(s + '=>' + (await ev(() => __W.status())).split('·').slice(-1)[0].trim() + ' [' + (await ev(() => __W.badge())) + ']');
  }
  rec('B.2.1', 'INFO', r21.join(' ; '));
  // reset via undo all
  for (let i = 0; i < 15; i++) await ev(() => __W.btn(/^Undo$/).click());
  rec('B.2.1 undo-all', /Unedited/.test(await ev(() => __W.badge())) ? 'PASS' : 'FAIL', await ev(() => __W.badge()));

  // B.2.2: 7-hex brush: interior, seam, pentagon with a symbol absent from the world
  const absent = await ev(N => {
    const m = __W.modal();
    return null;
  }, N);
  await page.click('#world-hex-editor-modal button[data-sym-key="crater"]');
  const b7 = await ev(() => { const b = __W.btn(/^7-Hex/); if (b) b.click(); return b ? b.textContent + '|' + b.title : 'none'; });
  console.log('7-brush button', b7);
  const r22 = {};
  for (const [lab, idx] of [['interior', cells.interior], ['seam', cells.seam], ['pent', cells.pent]]) {
    const before = await ev(() => __W.badge());
    for (let k = 0; k < 3; k++) {
      const p = await ev(([N, i, k]) => { const g = WorldHexGrid.getGrid(N); return k < g.cellToPolys[i].length ? __W.cellXY(N, i, k) : null; }, [N, idx, k]);
      if (!p) break;
      await page.mouse.move(p.x, p.y);
      const st = await ev(() => __W.cellIdxFromStatus());
      r22[lab + '#' + k + 'hover'] = st;
    }
    const p0 = await ev(([N, i]) => __W.cellXY(N, i, 0), [N, idx]);
    await page.mouse.click(p0.x, p0.y);
    r22[lab] = before + ' -> ' + (await ev(() => __W.badge()));
  }
  rec('B.2.2', 'INFO', JSON.stringify(r22));
  for (let i = 0; i < 5; i++) await ev(() => __W.btn(/^Undo$/).click());

  // B.2.3: fast drag (2 steps) across many cells: count painted vs cells on the path
  await ev(() => { const b = __W.btn(/^1 Hex/); if (b) b.click(); });
  await page.click('#world-hex-editor-modal button[data-sym-key="crater"]');
  const cr = await ev(() => __W.canvas().getBoundingClientRect().toJSON());
  const y = cr.top + cr.height * 0.5;
  await page.mouse.move(cr.left + cr.width * 0.2, y);
  await page.mouse.down();
  await page.mouse.move(cr.left + cr.width * 0.8, y, { steps: 3 });
  await page.mouse.up();
  const fast = await ev(() => __W.badge());
  await ev(() => __W.btn(/^Undo$/).click());
  const afterOneUndo = await ev(() => __W.badge());
  await page.mouse.move(cr.left + cr.width * 0.2, y);
  await page.mouse.down();
  await page.mouse.move(cr.left + cr.width * 0.8, y, { steps: 200 });
  await page.mouse.up();
  const slow = await ev(() => __W.badge());
  await ev(() => __W.btn(/^Undo$/).click());
  rec('B.2.3', 'INFO', `fast drag (3 moves): ${fast}; slow drag (200 moves): ${slow}; one undo after fast -> ${afterOneUndo}`);

  // B.2.4: eyedropper then drag; right-click pick
  await page.click('#world-hex-editor-modal button[data-sym-key="volcano"]');
  const pickBtn = await ev(() => { const b = __W.btn(/^Eyedropper/); if (b) { b.click(); return b.textContent + '|' + b.title; } return 'none'; });
  const pA = await ev(([N, i]) => __W.cellXY(N, i), [N, cells.interior]);
  const symA = (await (async () => { await page.mouse.move(pA.x, pA.y); return ev(() => __W.status()); })());
  await page.mouse.down();
  await page.mouse.move(pA.x + 120, pA.y, { steps: 20 });
  await page.mouse.up();
  const afterPickDrag = await ev(() => __W.badge());
  const activeAfter = await ev(() => { const a = __W.modal().querySelector('button[data-sym-key][style*="66fcf1"]'); return Array.from(__W.modal().querySelectorAll('button[data-sym-key]')).map(b => b.dataset.symKey + ':' + b.style.borderColor).join(','); });
  rec('B.2.4 eyedropper+drag', /Unedited/.test(afterPickDrag) ? 'PASS' : 'FAIL', `pickBtn=${pickBtn}; cell=${symA}; badge after pick-drag: ${afterPickDrag}`);
  for (let i = 0; i < 3; i++) await ev(() => __W.btn(/^Undo$/).click());
  // right-click pick
  await page.click('#world-hex-editor-modal button[data-sym-key="volcano"]');
  let ctxMenuFired = false;
  await page.mouse.click(pA.x, pA.y, { button: 'right' });
  const rc = await ev(() => __W.status());
  rec('B.2.4 right-click', 'INFO', rc);

  // B.2.5: Fill All, paint, Reset All
  await page.click('#world-hex-editor-modal button[data-sym-key="desert"]');
  H.clearErrs();
  await ev(() => __W.btn(/fill all/i).click());
  const fillB = await ev(() => __W.badge());
  await page.click('#world-hex-editor-modal button[data-sym-key="ocean"]');
  await page.mouse.click(pA.x, pA.y);
  await ev(() => __W.btn(/reset/i).click());
  const resetB = await ev(() => __W.badge());
  await ev(() => __W.btn(/^Undo$/).click());
  const undoReset = await ev(() => __W.badge());
  await ev(() => __W.btn(/^Undo$/).click());
  await ev(() => __W.btn(/^Undo$/).click());
  const undoAll = await ev(() => __W.badge());
  rec('B.2.5/B.3.4', /Unedited/.test(resetB) && /Unedited/.test(undoAll) ? 'PASS' : 'FAIL', `fill: ${fillB}; reset: ${resetB}; undo reset: ${undoReset}; undo x2 more: ${undoAll}; dialogs: ${errs.join(' | ')}`);

  // B.2.6 / B.2.7: paint cell with its own symbol; paint and paint back
  // Move away and back: the mouse is already over pA from B.2.5, and a move to the same point
  // fires no mousemove, so the hover line would still show B.2.5's (since undone) Ocean.
  await page.mouse.move(pA.x + 60, pA.y + 60);
  await page.mouse.move(pA.x, pA.y);
  // The hover line is "Hex <id>  ·  <lat/lon>  ·  <code> <label>[  ·  ZONE][  [Edited]]":
  // two spaces each side of every "·", so match any run of whitespace.
  const own = /·\s+(\d+ [A-Za-z ]+?)(?=\s+·|\s+\[|$)/.exec(await ev(() => __W.status()));
  const ownKey = await ev(([N, id]) => { return null; }, [N, cells.ids[0]]);
  // use right-click to pick own symbol, then click
  await page.mouse.click(pA.x, pA.y, { button: 'right' });
  await page.mouse.click(pA.x, pA.y);
  const b26 = await ev(() => __W.badge());
  await page.click('#world-hex-editor-modal button[data-sym-key="volcano"]');
  await page.mouse.click(pA.x, pA.y);
  const b27a = await ev(() => __W.badge());
  // pick back original by undo? paint back requires symbol: we read the original from baseline via right-click before; use undo stack instead
  rec('B.2.6', /Unedited/.test(b26) ? 'PASS' : 'FAIL', `own-symbol click -> ${b26}`);
  // paint back: undo then redo then manually restore by picking from a neighbour isn't exact; do: record orig symbol key by status text code
  const origCode = own && own[1];
  const keyForCode = await ev(code => { const n = code ? parseInt(code, 10) : NaN; const s = Object.values(TerrainEdits.SYMBOL_BY_KEY).find(s => s.code === n); return s && s.key; }, origCode);
  if (keyForCode) {
    await page.click(`#world-hex-editor-modal button[data-sym-key="${keyForCode}"]`);
    await page.mouse.click(pA.x, pA.y);
  }
  const b27b = await ev(() => __W.badge());
  rec('B.2.7', keyForCode && /edited/.test(b27a) && !/Unedited/.test(b27a) && /Unedited/.test(b27b) ? 'PASS' : 'FAIL', `orig=${origCode}(${keyForCode}); after volcano: ${b27a}; after painting back: ${b27b}`);

  // B.2.8: zoom anchor and pan
  await page.mouse.move(pA.x, pA.y);
  const c0 = await ev(() => __W.cellIdxFromStatus());
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(30); }
  await page.mouse.move(pA.x + 1, pA.y); await page.mouse.move(pA.x, pA.y);
  const c1 = await ev(() => __W.cellIdxFromStatus());
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(20); }
  await page.mouse.move(pA.x + 1, pA.y); await page.mouse.move(pA.x, pA.y);
  const c2 = await ev(() => __W.cellIdxFromStatus());
  // paint at max zoom and confirm the painted cell is the hovered one
  await page.click('#world-hex-editor-modal button[data-sym-key="volcano"]');
  await page.mouse.click(pA.x, pA.y);
  const painted = await ev(() => __W.status());
  await ev(() => __W.btn(/^Undo$/).click());
  // pan with space+drag
  await page.keyboard.down('Space');
  await page.mouse.move(pA.x, pA.y); await page.mouse.down();
  await page.mouse.move(pA.x + 80, pA.y + 40, { steps: 8 }); await page.mouse.up();
  await page.keyboard.up('Space');
  await page.mouse.move(pA.x + 80, pA.y + 40);
  const c3 = await ev(() => __W.cellIdxFromStatus());
  const badgeAfterPan = await ev(() => __W.badge());
  rec('B.2.8', c0 === c1 && c1 === c2 && c2 === c3 && /Unedited/.test(badgeAfterPan) ? 'PASS' : 'FAIL', `cell at cursor: start ${c0}, zoom x6 ${c1}, max zoom ${c2}, painted '${painted}', after pan ${c3}, badge after pan ${badgeAfterPan}`);
  await ev(() => __W.btn(/%$/) && __W.btn(/%$/).click());

  // B.2.9: resize viewport, hit mapping again
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.waitForTimeout(300);
  const xy2 = await ev(([N, i]) => __W.cellXY(N, i), [N, cells.interior]);
  await page.mouse.move(xy2.x, xy2.y);
  const hov2 = await ev(() => __W.cellIdxFromStatus());
  rec('B.2.9', hov2 === cells.ids[0] ? 'PASS' : 'FAIL', `after resize expected ${cells.ids[0]} got ${hov2}`);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.waitForTimeout(300);
  const xy3 = await ev(([N, i]) => __W.cellXY(N, i), [N, cells.interior]);

  // B.3.1-3.3
  await page.click('#world-hex-editor-modal button[data-sym-key="volcano"]');
  const pts = [];
  for (let k = 0; k < 5; k++) pts.push(await ev(([N, i]) => __W.cellXY(N, i), [N, (cells.interior + 40 * k) % 600]));
  const badges = [];
  for (const p of pts) { await page.mouse.click(p.x, p.y); badges.push(await ev(() => __W.badge())); }
  const und = []; for (let k = 0; k < 5; k++) { await page.keyboard.press('Control+z'); und.push(await ev(() => __W.badge())); }
  const red = []; for (let k = 0; k < 3; k++) { await page.keyboard.press('Control+y'); red.push(await ev(() => __W.badge())); }
  await page.keyboard.press('Control+Shift+z'); red.push(await ev(() => __W.badge()));
  await page.keyboard.press('Control+Shift+Z'); red.push(await ev(() => __W.badge()));
  rec('B.3.1', 'INFO', `paint: ${badges.join(',')} | undo: ${und.join(',')} | redo y,y,y,shift-z,shift-Z: ${red.join(',')}`);
  await page.keyboard.press('Control+z');
  await page.mouse.click(pts[0].x, pts[0].y - 0); // new paint on an already-painted? choose a new cell
  const p9 = await ev(([N, i]) => __W.cellXY(N, i), [N, (cells.interior + 300) % 600]);
  await page.mouse.click(p9.x, p9.y);
  const bNew = await ev(() => __W.badge());
  await page.keyboard.press('Control+y');
  const bAfterRedo = await ev(() => __W.badge());
  rec('B.3.2', bNew === bAfterRedo ? 'PASS' : 'FAIL', `after new paint ${bNew}, ctrl+y -> ${bAfterRedo}`);
  // 61 strokes
  await ev(() => __W.btn(/reset/i).click());
  H.clearErrs();
  const g = await ev(N => WorldHexGrid.getGrid(N).cellCount, N);
  for (let k = 0; k < 62; k++) {
    const p = await ev(([N, i]) => __W.cellXY(N, i), [N, (k * 7 + 13) % g]);
    await page.click(`#world-hex-editor-modal button[data-sym-key="${k % 2 ? 'volcano' : 'crater'}"]`);
    await page.mouse.click(p.x, p.y);
  }
  const b62 = await ev(() => __W.badge());
  for (let k = 0; k < 70; k++) await ev(() => __W.btn(/^Undo$/).click());
  const bUndo70 = await ev(() => __W.badge());
  rec('B.3.3', errs.length ? 'FAIL' : 'PASS', `62 strokes -> ${b62}; 70 undos -> ${bUndo70} (expect ~2 left since stack keeps 60 + reset step lost); errs ${errs.join('|')}`);
  await ev(() => __W.btn(/reset/i).click());
  console.log('done B.2-B.3');
});
