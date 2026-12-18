// v0.22.0 test-plan check: B.4.2-B.4.5 map shortcuts do nothing while the World Hex Editor is open; painting saved/reopened.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_keyboard_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  const hid = '18-A-0108', body = 'Bo';
  await ev(() => {
    window.__W = {
      modal() { return document.getElementById('world-hex-editor-modal'); },
      badge() { const m = this.modal(); return m ? m.children[0].children[2].textContent : null; },
      canvas() { const a = this.modal().querySelectorAll('canvas'); return a[a.length - 1]; },
      btn(re) { return Array.from(this.modal().querySelectorAll('button:not([data-sym-key])')).find(b => re.test(b.textContent)); },
      winVis() {
        const v = id => { const e = document.getElementById(id); return e ? (e.classList.contains('visible') || e.classList.contains('open') || getComputedStyle(e).display !== 'none') : null; };
        return { route: v('route-window'), border: v('border-window'), region: v('region-window'), filter: v('filter-modal'), hexEd: v('hex-editor'), legend: window.mapLegendEnabled };
      },
    };
  });
  async function openFromDetails() {
    await ev(hid => {
      selectedHexes.clear(); selectedHexes.add(hid);
      openHexEditor(hid);
      openWorldImagePanel();
      document.getElementById('btn-edit-t5-grid').click();
    }, hid);
    await page.waitForTimeout(200);
  }
  async function paintCenter(sym) {
    await page.click(`#world-hex-editor-modal button[data-sym-key="${sym}"]`);
    const r = await ev(() => __W.canvas().getBoundingClientRect().toJSON());
    await page.mouse.click(r.left + r.width * 0.5, r.top + r.height * 0.5);
  }

  // B.4.2 Apply and reopen
  await openFromDetails();
  await paintCenter('volcano');
  const b1 = await ev(() => __W.badge());
  await ev(() => document.getElementById('btn-world-hex-apply').click());
  const stored = await ev(([h, b]) => JSON.stringify(TerrainEdits.load(h, b)), [hid, body]);
  await ev(() => { document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); openWorldImagePanel(); document.getElementById('btn-edit-t5-grid').click(); });
  const b2 = await ev(() => __W.badge());
  const banner = await ev(() => /stale|seed|look|field/i.test(__W.modal().textContent.replace(/Size.*$/, '')) ? __W.modal().children[1] && __W.modal().children[1].textContent : 'none');
  rec('B.4.2', b1 === b2 ? 'PASS' : 'FAIL', `painted ${b1}; reopened ${b2}; stored ${stored}`);
  await ev(() => __W.btn(/^Cancel$/).click());

  // B.4.3 map undo leaks
  await ev(() => { document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); closeHexEditor(); });
  const setup = await ev(() => {
    saveHistoryState('TEST marker change');
    const st = hexStates.get('18-A-0102'); st.__testMarker = 'changed'; hexStates.set('18-A-0102', st);
    return { undo: window.undoStack.length };
  });
  await openFromDetails();
  await paintCenter('crater');
  const pre = await ev(() => ({ undo: window.undoStack.length, marker: hexStates.get('18-A-0102').__testMarker, badge: __W.badge(), edits: JSON.stringify(TerrainEdits.load('18-A-0108', 'Bo')) }));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  const post = await ev(() => ({ undo: window.undoStack.length, redo: window.redoStack.length, marker: hexStates.get('18-A-0102').__testMarker, badge: __W.badge(), edits: JSON.stringify(TerrainEdits.load('18-A-0108', 'Bo')), toast: (document.querySelector('.toast, #toast, .toast-message') || {}).textContent }));
  rec('B.4.3', post.undo === pre.undo && post.marker === 'changed' ? 'PASS' : 'FAIL',
    `before: ${JSON.stringify(pre)} after Ctrl+Z in editor: ${JSON.stringify(post)}`);
  // B.4.3b: does map undo drop saved terrain edits? (edits applied earlier, snapshot older)
  rec('B.4.3b', post.edits === pre.edits ? 'PASS' : 'FAIL', `terrainEdits before=${pre.edits} after=${post.edits}`);
  await ev(() => { const m = __W.modal(); if (m) __W.btn(/^Cancel$/).click(); document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); });

  // B.4.4 other shortcuts behind modal
  await openFromDetails();
  const w0 = await ev(() => __W.winVis());
  const cvs = await ev(() => __W.canvas().getBoundingClientRect().toJSON());
  await page.mouse.move(cvs.left + 50, cvs.top + 50);
  for (const k of ['r', 'b', 'g', 'l', 'f']) { await page.keyboard.press(k); await page.waitForTimeout(100); }
  const w1 = await ev(() => __W.winVis());
  H.clearErrs();
  // Ctrl+S: runs T5 macro on selection — dismiss any confirm
  page.removeAllListeners('dialog');
  const dlg = [];
  page.on('dialog', d => { dlg.push(d.message().slice(0, 100)); d.dismiss(); });
  const sel = await ev(() => selectedHexes.size);
  await page.keyboard.press('Control+s');
  await page.waitForTimeout(500);
  rec('B.4.4', JSON.stringify(w0) === JSON.stringify(w1) && dlg.length === 0 ? 'PASS' : 'FAIL',
    `windows before ${JSON.stringify(w0)} after r,b,g,l,f ${JSON.stringify(w1)}; Ctrl+S with ${sel} selected -> dialogs: ${JSON.stringify(dlg)}`);
  page.removeAllListeners('dialog');
  page.on('dialog', d => d.accept());
  // restore windows state
  await ev(() => { for (const id of ['route-window', 'border-window', 'region-window']) { const e = document.getElementById(id); if (e && e.classList.contains('visible')) { const f = { 'route-window': window.closeRouteWindow, 'border-window': window.closeBorderWindow }[id]; if (f) f(); else e.classList.remove('visible'); } } if (typeof closeFilterModal === 'function') try { closeFilterModal(); } catch (e) {} });

  // B.4.5 Escape: what closes; selection kept?
  await ev(() => { const m = __W.modal(); if (m) __W.btn(/^Cancel$/).click(); document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); });
  await openFromDetails();
  const e0 = await ev(() => ({ editor: !!__W.modal(), image: !!document.getElementById('world-image-panel'), details: __W.winVis().hexEd, sel: selectedHexes.size }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const e1 = await ev(() => ({ editor: !!__W.modal(), image: !!document.getElementById('world-image-panel'), details: document.getElementById('hex-editor').classList.contains('visible'), sel: selectedHexes.size }));
  rec('B.4.5', e1.editor === false && e1.image === true && e1.details === e0.details && e1.sel === e0.sel ? 'PASS' : 'FAIL', `before ${JSON.stringify(e0)} after one Escape ${JSON.stringify(e1)}`);

  // B.4.6 Escape discards edits without prompt
  await ev(() => { document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); });
  await openFromDetails();
  const dl2 = [];
  page.removeAllListeners('dialog'); page.on('dialog', d => { dl2.push(d.message()); d.accept(); });
  await paintCenter('ocean');
  const bb = await ev(() => __W.badge());
  await page.keyboard.press('Escape');
  const after = await ev(() => ({ open: !!__W.modal(), stored: JSON.stringify(TerrainEdits.load('18-A-0108', 'Bo')) }));
  rec('B.4.6', 'INFO', `painted (${bb}), Escape -> editor open=${after.open}, prompts=${JSON.stringify(dl2)}, stored edits unchanged=${after.stored}`);
  page.removeAllListeners('dialog'); page.on('dialog', d => d.accept());

  // B.4.7 open/close 5x then check one Ctrl+Z only acts once
  for (let i = 0; i < 5; i++) { await ev(() => { document.querySelectorAll('#world-image-panel').forEach(p => p.remove()); openWorldImagePanel(); document.getElementById('btn-edit-t5-grid').click(); __W.btn(/^Cancel$/).click(); }); }
  await ev(() => { document.getElementById('btn-edit-t5-grid').click(); });
  await paintCenter('volcano');
  const cvs2 = await ev(() => __W.canvas().getBoundingClientRect().toJSON());
  await page.click('#world-hex-editor-modal button[data-sym-key="crater"]');
  await page.mouse.click(cvs2.left + cvs2.width * 0.3, cvs2.top + cvs2.height * 0.5);
  const x0 = await ev(() => __W.badge());
  await page.keyboard.press('Control+z');
  const x1 = await ev(() => __W.badge());
  rec('B.4.7', 'INFO', `2 strokes ${x0}; one Ctrl+Z -> ${x1}`);
  rec('B.4 errors', errs.length ? 'FAIL' : 'PASS', errs.join(' | '));
});
