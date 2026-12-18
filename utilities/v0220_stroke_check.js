// v0.22.0 test-plan check: B.2.3 fast drags paint every hex under the line; leaving the canvas breaks it (#4).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_stroke_check.js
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

  const cr = await ev(() => __W.canvas().getBoundingClientRect().toJSON());
  const P = (fx, fy) => [Math.round(cr.left + cr.width * fx), Math.round(cr.top + cr.height * fy)];
  const count = async () => { const t = await ev(() => __W.badge()); const m = /(\d+)/.exec(t || ''); return m ? Number(m[1]) : 0; };
  const undoAll = async () => { for (let i = 0; i < 6; i++) await ev(() => { const b = __W.btn(/^Undo$/); if (b && !b.disabled) b.click(); }); };
  async function drag(pts, steps) {
    await page.mouse.move(...pts[0]); await page.mouse.down();
    for (let i = 1; i < pts.length; i++) await page.mouse.move(...pts[i], { steps });
    await page.mouse.up();
  }
  await ev(() => { const b = __W.btn(/^1 Hex/); if (b) b.click(); });
  await page.click('#world-hex-editor-modal button[data-sym-key="crater"]');
  console.log('badge0', await ev(() => __W.badge()));
  for (const [lab, pts, brush] of [
      ['horizontal', [P(0.15, 0.5), P(0.85, 0.5)], '1'],
      ['diagonal', [P(0.15, 0.5), P(0.5, 0.3)], '1'], ['diagonal down', [P(0.85, 0.5), P(0.55, 0.75)], '1'],
      ['zigzag', [P(0.2, 0.4), P(0.5, 0.6), P(0.8, 0.4)], '1'],
      ['7-hex horizontal', [P(0.15, 0.5), P(0.85, 0.5)], '7']]) {
    await ev(b => { const x = __W.btn(b === '7' ? /^7-Hex/ : /^1 Hex/); if (x) x.click(); }, brush);
    const exact = await ev(([N, pts, brush]) => {
      const g = WorldHexGrid.getGrid(N);
      const c = __W.canvas(); const rc = c.getBoundingClientRect();
      const cssW = Math.max(300, Math.floor(c.parentElement.getBoundingClientRect().width));
      const cssH = Math.max(200, Math.floor(c.parentElement.getBoundingClientRect().height));
      const s = Math.min(Math.max(100, cssW - 48) / g.netWidth, Math.max(100, cssH - 40) / g.netHeight);
      const ox = (cssW - g.netWidth * s) / 2, oy = (cssH - g.netHeight * s) / 2;
      const toNet = p => [(Math.round(p[0]) - rc.left - ox) / s, (Math.round(p[1]) - rc.top - oy) / s];
      const set = new Set();
      for (let l = 1; l < pts.length; l++) { const a = toNet(pts[l - 1]), b = toNet(pts[l]); const st = g.hexRadius2D * 0.0005; const n = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]) / st);
        for (let i = 0; i <= n; i++) { const t = i / n; const k = g.hitTest2D(a[0] + (b[0]-a[0]) * t, a[1] + (b[1]-a[1]) * t); if (k >= 0) { set.add(k); if (brush === '7') g.neighbors[k].forEach(x => set.add(x)); } } }
      return set.size;
    }, [N, pts, brush]);
    await drag(pts, 1); const fast = await count();
    await ev(() => __W.btn(/^Undo$/).click()); const und = await count();
    await drag(pts, 300); const slow = await count();
    await undoAll();
    rec(`S ${lab} one move per leg = cells under the line`, (fast === exact && und === 0 && fast > 0) ? 'PASS' : 'FAIL', `one move/leg ${fast}, exact line ${exact}, slow 300-move drag ${slow} (info), after one undo ${und}`);
  }
  await ev(() => __W.btn(/^1 Hex/).click());
  // leave through the top, come back in through the left: no line across the corner
  const out1 = [cr.left + cr.width * 0.3, cr.top - 30], out2 = [cr.left - 30, cr.top + cr.height * 0.5];
  const a = P(0.3, 0.35), b = P(0.02, 0.5);
  const topPts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; topPts.push([a[0], a[1] + (out1[1] - a[1]) * t]); }
  const leftPts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; leftPts.push([out2[0] + (P(0.3, 0.5)[0] - out2[0]) * t, out2[1]]); }
  await ev(() => { window.__lv = []; const c = __W.canvas(); c.addEventListener('mouseleave', e => __lv.push('leave ' + e.clientX + ',' + e.clientY)); c.addEventListener('mouseenter', e => __lv.push('enter ' + e.clientX + ',' + e.clientY)); });
  await page.mouse.move(...topPts[0]); await page.mouse.down();
  for (const p of topPts) await page.mouse.move(...p);
  await page.mouse.move(cr.left - 30, cr.top - 30, { steps: 10 });
  await page.mouse.move(...out2, { steps: 10 });
  for (const p of leftPts) await page.mouse.move(...p);
  await page.mouse.up();
  const oneStroke = await count(); await undoAll();
  console.log('LV', JSON.stringify(await ev(() => __lv)), JSON.stringify(cr), JSON.stringify(topPts.slice(-3)), JSON.stringify(leftPts.slice(0,3)));
  await page.mouse.move(...topPts[0]); await page.mouse.down(); for (const p of topPts) await page.mouse.move(...p); await page.mouse.up();
  await page.mouse.move(...leftPts[leftPts.length - 1]); await page.mouse.down(); for (const p of leftPts.slice().reverse()) await page.mouse.move(...p); await page.mouse.up();
  const twoStrokes = await count(); await undoAll();
  rec('S leave/re-enter paints no corner line', oneStroke === twoStrokes ? 'PASS' : 'FAIL', `one stroke out and back ${oneStroke}, two strokes ${twoStrokes}`);
    // timing: a long fast sweep at the largest grid in this world
  const ms = await ev(() => { const t = performance.now(); return t; });
  await page.mouse.move(...P(0.05, 0.5)); await page.mouse.down();
  const tA = Date.now(); await page.mouse.move(...P(0.95, 0.5)); await page.mouse.move(...P(0.05, 0.52)); const tB = Date.now();
  await page.mouse.up(); await undoAll();
  rec('S full-width sweep time', 'INFO', `${tB - tA} ms for two full-width single-event moves`);
  rec('stroke errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
