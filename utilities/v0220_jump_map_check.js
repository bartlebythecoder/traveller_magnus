// v0.22.0 test-plan check: C.1-C.5 Jump Map menu, render, options and keys.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_jump_map_check.js
const { run } = require('./v0220_harness.js');
const fs = require('fs'); const path = require('path');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => { window.__hash = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261 >>> 0; for (let i = 0; i < d.length; i += 7) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h.toString(16) + ':' + c.width + 'x' + c.height; }; });
  const hexXY = id => ev(id => { const c = getHexCoords(id); const ws = 1.5 * baseHexSize, hs = Math.sqrt(3) * baseHexSize;
    cameraX = ws * c.q - window.innerWidth / 2 / zoom; cameraY = hs * (c.r + ((c.q & 1) ? 0.5 : 0)) - window.innerHeight / 2 / zoom; draw();
    return { x: window.innerWidth / 2, y: window.innerHeight / 2 }; }, id);
  const menuVis = () => ev(() => { const m = document.getElementById('context-menu'); const b = document.getElementById('ctx-jump-map');
    return { menu: m.classList.contains('visible') || getComputedStyle(m).display !== 'none', jm: b.style.display, sel: selectedHexes.size }; });
  const origin = '18-J-1226';

  // C.1.1 context menu visibility
  const res11 = {};
  await ev(() => { selectedHexes.clear(); draw(); });
  let p = await hexXY(origin);
  await page.mouse.click(p.x, p.y, { button: 'right' }); res11.zeroSelectedRightClick = await menuVis();
  await page.keyboard.press('Escape');
  await ev(o => { selectedHexes.clear(); selectedHexes.add(o); draw(); }, origin);
  await page.mouse.click(p.x, p.y, { button: 'right' }); res11.oneSelected = await menuVis();
  const hit = await ev(() => { const b = document.getElementById('ctx-jump-map').getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e && e.id; });
  res11.hitTest = hit;
  await page.keyboard.press('Escape');
  await ev(o => { selectedHexes.clear(); selectedHexes.add(o); selectedHexes.add('18-J-1227'); draw(); }, origin);
  await page.mouse.click(p.x, p.y, { button: 'right' }); res11.twoSelected = await menuVis();
  await page.keyboard.press('Escape');
  rec('C.1.1 menu', res11.oneSelected.jm === 'block' && res11.twoSelected.jm === 'none' && hit === 'ctx-jump-map' ? 'PASS' : 'FAIL', JSON.stringify(res11));

  // open via the real menu item
  await ev(o => { selectedHexes.clear(); selectedHexes.add(o); draw(); }, origin);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await page.click('#ctx-jump-map');
  await page.waitForTimeout(500);
  const opened = await ev(() => ({ open: JumpMap.isOpen(), title: document.getElementById('jump-map-modal').textContent.slice(0, 120) }));
  rec('C.1.1 opens from menu', opened.open ? 'PASS' : 'FAIL', JSON.stringify(opened));

  // C.1.3 field clamps (through the real inputs)
  const f13 = {};
  for (const v of ['0', '13', '', '2.7', '-5', '1e1', '12']) {
    await page.fill('#jm-distance', v); await page.dispatchEvent('#jm-distance', 'change'); await page.waitForTimeout(150);
    f13['dist=' + JSON.stringify(v)] = await ev(() => document.getElementById('jm-distance').value + ' | ' + document.querySelector('#jump-map-modal').innerText.match(/\d+ × \d+ px[^\n]*/)?.[0]);
  }
  await page.fill('#jm-distance', '4'); await page.dispatchEvent('#jm-distance', 'change');
  for (const v of ['0', '13', '']) {
    await page.fill('#jm-jump-num', v); await page.dispatchEvent('#jm-jump-num', 'change'); await page.waitForTimeout(150);
    f13['jump=' + JSON.stringify(v)] = await ev(() => document.getElementById('jm-jump-num').value);
  }
  await page.fill('#jm-jump-num', '2'); await page.dispatchEvent('#jm-jump-num', 'change');
  rec('C.1.3 clamps', 'INFO', JSON.stringify(f13));

  // C.1.4 every option changes the preview; options remembered
  const prev = () => ev(() => { const c = [...document.querySelectorAll('#jump-map-modal canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; return __hash(c); });
  const r14 = {}; let h0 = await prev();
  for (const id of ['jm-show-jumps', 'jm-show-list', 'jm-show-hl']) { await page.click('#' + id); await page.waitForTimeout(150); const h = await prev(); r14[id] = h !== h0; h0 = h; await page.click('#' + id); await page.waitForTimeout(150); h0 = await prev(); }
  await page.selectOption('#jm-hl-mode', 'distance'); await page.waitForTimeout(150); r14.mode = (await prev()) !== h0; h0 = await prev();
  await ev(() => { const c = document.getElementById('jm-hl-color'); c.value = '#ff0000'; c.dispatchEvent(new Event('input')); }); await page.waitForTimeout(150); r14.color = (await prev()) !== h0; h0 = await prev();
  const swatches = await ev(() => [...document.querySelectorAll('#jump-map-modal button[title]')].map(b => b.title).filter(t => /Teal|Amber|Crimson|Emerald|Violet/.test(t)));
  await ev(() => [...document.querySelectorAll('#jump-map-modal button[title="Amber"]')][0].click()); await page.waitForTimeout(150); r14.swatch = (await prev()) !== h0; h0 = await prev();
  const slider = await ev(() => { const s = [...document.querySelectorAll('#jump-map-modal input[type=range]')][0]; s.value = s.min; s.dispatchEvent(new Event('input')); return s.min + '-' + s.max; });
  await page.waitForTimeout(150); r14.alpha = (await prev()) !== h0; h0 = await prev();
  const ring = await ev(() => { const c = [...document.querySelectorAll('#jump-map-modal input[type=checkbox]')].find(x => !['jm-show-jumps', 'jm-show-list', 'jm-show-hl'].includes(x.id)); if (c) { c.click(); return c.id; } });
  await page.waitForTimeout(150); r14.ring = (await prev()) !== h0;
  rec('C.1.4 options', Object.values(r14).every(Boolean) ? 'PASS' : 'FAIL', `${JSON.stringify(r14)} swatches ${swatches} slider ${slider} ring ${ring}`);
  // remembered on reopen
  await ev(() => JumpMap.close());
  await ev(o => JumpMap.open(o), origin); await page.waitForTimeout(300);
  const remembered = await ev(() => ({ mode: document.getElementById('jm-hl-mode').value, color: document.getElementById('jm-hl-color').value }));
  rec('C.1.4 remembered', remembered.mode === 'distance' ? 'PASS' : 'FAIL', JSON.stringify(remembered));
  // reset defaults for later tests
  await page.selectOption('#jm-hl-mode', 'jumps');
  await ev(() => { const c = [...document.querySelectorAll('#jump-map-modal input[type=checkbox]')].find(x => !['jm-show-jumps', 'jm-show-list', 'jm-show-hl'].includes(x.id)); if (c && !c.checked) c.click(); const s = [...document.querySelectorAll('#jump-map-modal input[type=range]')][0]; s.value = 60; s.dispatchEvent(new Event('input')); document.querySelector('#jump-map-modal button[title="Teal"]').click(); });

  // C.1.5 preview controls
  H.clearErrs();
  const btns = await ev(() => [...document.querySelectorAll('#jump-map-modal button')].map(b => b.textContent.trim() || b.title).filter(Boolean));
  const stage = await ev(() => { const c = [...document.querySelectorAll('#jump-map-modal canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; return c.parentElement.getBoundingClientRect().toJSON(); });
  await page.mouse.move(stage.left + stage.width / 2, stage.top + stage.height / 2);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -120);
  await page.mouse.down(); await page.mouse.move(stage.left + stage.width / 2 + 100, stage.top + stage.height / 2 + 50, { steps: 5 }); await page.mouse.up();
  await page.mouse.dblclick(stage.left + stage.width / 2, stage.top + stage.height / 2);
  for (const b of btns.filter(t => /fit|100|max|restore|\+|−|-/i.test(t))) await ev(t => { const x = [...document.querySelectorAll('#jump-map-modal button')].find(b => (b.textContent.trim() || b.title) === t); if (x && !/download/i.test(t)) x.click(); }, b);
  rec('C.1.5 preview controls', errs.length ? 'FAIL' : 'PASS', `buttons ${JSON.stringify(btns)}; errs ${errs.join('|')}`);

  // C.1.6 close paths + selection survives Escape
  const sel0 = await ev(() => selectedHexes.size);
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  const c1 = await ev(() => ({ open: JumpMap.isOpen(), sel: selectedHexes.size }));
  await ev(o => JumpMap.open(o), origin); await page.waitForTimeout(200);
  await page.mouse.click(5, 5); const c2 = await ev(() => JumpMap.isOpen());
  await ev(o => JumpMap.open(o), origin); await page.waitForTimeout(200);
  const closeBtn = await ev(() => { const b = [...document.querySelectorAll('#jump-map-modal button')].find(x => /close|✕|×/i.test(x.textContent.trim() + x.title)); if (b) { b.click(); return b.textContent.trim() || b.title; } return null; });
  const c3 = await ev(() => JumpMap.isOpen());
  for (let i = 0; i < 5; i++) { await ev(o => JumpMap.open(o), origin); await ev(() => JumpMap.close()); }
  rec('C.1.6 close', !c1.open && c1.sel === sel0 && !c2 && !c3 ? 'PASS' : 'FAIL', `Escape -> open=${c1.open} sel ${sel0}->${c1.sel}; overlay click -> ${c2}; close button '${closeBtn}' -> ${c3}`);

  // C.4.1/4.4/4.5 side effects of open/refresh/download
  const s0 = await ev(() => ({ zoom, cameraX, cameraY, sel: [...selectedHexes].join(','), undo: undoStack.length, hs: JSON.stringify([...hexStates.entries()]).length, canvasId: canvas.id, cw: canvas.width }));
  await ev(o => JumpMap.open(o), origin); await page.waitForTimeout(300);
  await page.fill('#jm-distance', '9'); await page.dispatchEvent('#jm-distance', 'change'); await page.waitForTimeout(300);
  const [dl] = await Promise.all([page.waitForEvent('download'), ev(() => [...document.querySelectorAll('#jump-map-modal button')].find(b => /download/i.test(b.textContent)).click())]);
  const fn = dl.suggestedFilename(); const dp = path.join(require('./v0220_harness.js').OUT, 'jm_' + fn); await dl.saveAs(dp);
  const png = fs.readFileSync(dp); const pw = png.readUInt32BE(16), ph = png.readUInt32BE(20);
  const dimLabel = await ev(() => document.querySelector('#jump-map-modal').innerText.match(/(\d+) × (\d+) px/));
  await ev(() => JumpMap.close());
  const s1 = await ev(() => ({ zoom, cameraX, cameraY, sel: [...selectedHexes].join(','), undo: undoStack.length, hs: JSON.stringify([...hexStates.entries()]).length, canvasId: canvas.id, cw: canvas.width }));
  rec('C.4.1/4.4/4.5 side effects', JSON.stringify(s0) === JSON.stringify(s1) ? 'PASS' : 'FAIL', `before ${JSON.stringify(s0)} after ${JSON.stringify(s1)}`);
  rec('C.3.8 download', pw === +dimLabel[1] && ph === +dimLabel[2] ? 'PASS' : 'FAIL', `file ${fn}; png ${pw}x${ph}; label ${dimLabel[0]}`);

  // C.3.1 / C.3.2 sizes & list columns; C.3.6 selection; C.3.7 printMode
  const sizes = await ev(o => {
    const out = {};
    for (const d of [1, 4, 8, 12]) { const r = JumpMap.render(o, { distance: d, jumpNum: 2 }); out['d' + d] = r.canvas.width + 'x' + r.canvas.height + ' worlds ' + r.data.worlds.length; }
    selectedHexes.clear(); const a = __hash(JumpMap.render(o, { distance: 4 }).canvas);
    selectedHexes.add(o); selectedHexes.add('18-J-1227'); const b = __hash(JumpMap.render(o, { distance: 4 }).canvas);
    out.selectionIgnored = a === b;
    window.printMode = true; const lc = JumpMap.render(o, { distance: 4 }).canvas; const px = lc.getContext('2d').getImageData(5, 120, 1, 1).data; out.printModeBgPx = [...px].join(','); window.printMode = false;
    const dc = JumpMap.render(o, { distance: 4 }).canvas; out.darkBgPx = [...dc.getContext('2d').getImageData(5, 120, 1, 1).data].join(',');
    return out;
  }, origin);
  rec('C.3.1/3.6/3.7', sizes.selectionIgnored ? 'PASS' : 'FAIL', JSON.stringify(sizes));

  // C.3.2 long names, many worlds; save images for visual inspection
  const lists = await ev(o => {
    const st = hexStates.get('18-J-1227') || hexStates.get('18-J-1225');
    const out = {};
    const id = hexStates.get('18-J-1227') ? '18-J-1227' : '18-J-1225';
    const d = st.mgt2eData || st.t5Data; const old = d && d.name; if (d) d.name = 'Supercalifragilistic Extremely Long World Name Of Doom';
    const r = JumpMap.render(o, { distance: 12, jumpNum: 1, showList: true });
    out.d12 = r.canvas.width + 'x' + r.canvas.height + ' worlds ' + r.data.worlds.length;
    window.__img12 = r.canvas.toDataURL('image/png');
    if (d) d.name = old;
    const r4 = JumpMap.render(o, { distance: 4, jumpNum: 2, showList: true, highlightMode: 'jumps', showHighlight: true });
    window.__img4 = r4.canvas.toDataURL('image/png');
    return out;
  }, origin);
  for (const k of ['__img12', '__img4']) { const u = await ev(k => window[k], k); fs.writeFileSync(path.join(require('./v0220_harness.js').OUT, k.slice(2) + '.png'), Buffer.from(u.split(',')[1], 'base64')); }
  rec('C.3.2 list', 'INFO', JSON.stringify(lists) + ' (images img12.png, img4.png saved for inspection)');

  // C.3.3 multi-sector origin near a sector border
  const ms = await ev(() => { const d = JumpMap.computeJumpData('18-A-0105', 4, 2); return { multi: d.multiSector, labels: d.sectorLabels, sample: d.worlds.slice(0, 3).map(w => w.shortHex) }; });
  rec('C.3.3 multi-sector', ms.multi && ms.sample.every(s => /-/.test(s)) ? 'PASS' : 'FAIL', JSON.stringify(ms));

  // C.3.4 unnamed world fallback; file name with odd characters
  const un = await ev(() => { const id = '18-J-1226'; const st = hexStates.get(id); const d = st.mgt2eData; const keep = JSON.stringify([d.name, st.name, st.t5Data && st.t5Data.name]);
    d.name = 'Unnamed'; if (st.t5Data) st.t5Data.name = 'Unnamed'; const nm0 = st.name; st.name = undefined;
    const data = JumpMap.computeJumpData(id, 2, 2); const res = data.origin.name;
    const k = JSON.parse(keep); d.name = k[0]; st.name = nm0; if (st.t5Data) st.t5Data.name = k[2];
    return res; });
  rec('C.3.4 unnamed', 'INFO', 'origin shows as: ' + un);

  // C.4.2 error mid-render restores live state
  const r42 = await ev(o => {
    const keep = window.getHexPath; let threw = null;
    window.getHexPath = function () { throw new Error('boom'); };
    try { JumpMap.render(o, { distance: 3 }); } catch (e) { threw = String(e); }
    window.getHexPath = keep;
    let drawOk = true; try { draw(); } catch (e) { drawOk = String(e); }
    return { threw, canvasId: canvas.id, zoomIsFinite: isFinite(zoom), drawOk };
  }, origin);
  rec('C.4.2 error mid-render', r42.canvasId === 'map-canvas' && r42.drawOk === true ? 'PASS' : 'FAIL', JSON.stringify(r42));

  // C.4.3 label hits still work: count _mapLabelHits after a render + normal draw
  const r43 = await ev(o => { draw(); const a = (typeof _mapLabelHits !== 'undefined') ? _mapLabelHits.length : 'n/a'; JumpMap.render(o, { distance: 4 }); const b = (typeof _mapLabelHits !== 'undefined') ? _mapLabelHits.length : 'n/a'; draw(); const c = (typeof _mapLabelHits !== 'undefined') ? _mapLabelHits.length : 'n/a'; return { a, b, c }; }, origin);
  rec('C.4.3 label hits', r43.a === r43.c ? 'PASS' : 'FAIL', JSON.stringify(r43));

  // C.5 keyboard with dialog open
  await ev(o => JumpMap.open(o), origin); await page.waitForTimeout(300);
  const vis = () => ev(() => { const v = id => { const e = document.getElementById(id); return e ? e.classList.contains('visible') : null; }; return JSON.stringify({ r: v('route-window'), b: v('border-window'), g: v('region-window'), f: v('filter-modal'), l: window.mapLegendEnabled === true, undo: undoStack.length, open: JumpMap.isOpen() }); });
  const v0 = await vis();
  await page.click('#jm-distance'); await page.keyboard.type('r'); await page.keyboard.press('Enter');
  const v1 = await vis();
  const st2 = await ev(() => { const c = [...document.querySelectorAll('#jump-map-modal canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; return c.getBoundingClientRect().toJSON(); });
  await page.mouse.click(st2.left + 20, st2.top + 20);
  await ev(() => saveHistoryState('TEST jm undo'));
  const v1b = await vis();
  for (const k of ['r', 'b', 'g', 'l', 'f', 'Control+z']) { await page.keyboard.press(k); await page.waitForTimeout(100); }
  const v2 = await vis();
  rec('C.5.1/5.2 typing in fields', v0 === v1 ? 'PASS' : 'FAIL', `${v0} -> ${v1}`);
  rec('C.5.3 keys on stage', v1b === v2 ? 'PASS' : 'FAIL', `${v1b} -> ${v2}`);
  rec('C errors', errs.length ? 'FAIL' : 'PASS', errs.join(' | ').slice(0, 400));
});
