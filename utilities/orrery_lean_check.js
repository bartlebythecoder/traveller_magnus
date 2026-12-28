'use strict';
// MgT2E "Inclined" and "Retrograde" worlds in the orrery and its Distances window (v0.24.0):
// the angle, the picture against the measured place, the flat view, the direction of travel,
// Edit System keeping them; and secondary stars given an inclination by hand. About a minute and a half. Usage (from the repo root): node utilities/orrery_lean_check.js
const path = require('path');
const { run, OUT } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  const ev = (f, a) => page.evaluate(f, a);
  const ok = (id, pass, d) => rec(id, pass ? 'PASS' : 'FAIL', typeof d === 'string' ? d : JSON.stringify(d));
  await ev(async () => {
    window.raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.box = () => document.getElementById('system-viewer-overlay');
    window.openPaused = async id => { SystemViewer.open(id); [...box().querySelectorAll('button')].find(x => x.textContent === '⏸').click(); await raf(); };
    window.setTilt = async v => { const s = document.getElementById('sv-tilt'); s.value = v; s.dispatchEvent(new Event('input')); await raf(); };
    window.setYear = async v => { const y = box().querySelector('input[type=number]'); y.value = v; y.dispatchEvent(new Event('change')); await raf(); };
    window.odd = f => [...hexStates.keys()].filter(k => ((hexStates.get(k).mgtSystem || {}).worlds || []).some(f));
    setRandomSeed('TravellerMagnus'); selectedHexes.clear();
    for (let q = 0; q < gridWidth * 32; q++) for (let r = 0; r < gridHeight * 40; r++) {
      const id = getHexId(q, r); if (id && /^18-[A-H]-/.test(id)) selectedHexes.add(id); }
    await runMgT2EBottomUpMacro(false); await new Promise(r => setTimeout(r, 2500)); selectedHexes.clear();
  });
  const other = errs.filter(e => !/^DIALOG:This will completely overwrite/.test(e)); H.clearErrs(); errs.push(...other);
  const ids = await ev(() => ({ lean: odd(w => w.inclination > 0), back: odd(w => w.retrograde) }));
  ok('generated maps hold both kinds', ids.lean.length > 2 && ids.back.length > 2, { inclined: ids.lean.length, retrograde: ids.back.length });

  // Distances: each world's place through a run of dates, worked out here from the record alone
  let o = await ev(async ids => {
    const o = { worlds: 0, rows: 0, round: 0, angles: [], bad: [] };
    for (const id of ids) {
      await openPaused(id); document.getElementById('sv-dist-btn').click();
      const rec = {};
      for (let y = 0; y < 14; y++) {
        await setYear(1100 + y * 37); await new Promise(r => setTimeout(r, 110)); await raf();
        const d = SystemViewer.debugDistances();
        const from = d.worlds.find(w => w.name === d.from);
        d.worlds.forEach(w => { const s = d.stars[w.starIdx]; (rec[w.name] = rec[w.name] || { w, p: [] }).p.push([w.x - s.x, w.y - s.y, w.z]); });
        d.rows.forEach(r => { const t = d.worlds.find(w => w.name === r.to); if (!t || d.worlds.filter(w => w.name === r.to).length > 1) return;
          o.rows++; if (r.via.length) o.round++;
          if (Math.abs(r.straight - Math.hypot(t.x - from.x, t.y - from.y, t.z - from.z)) > 1e-6 || !(r.dist >= r.straight - 1e-6)) o.bad.push([id, r.to, 'distance']);
          if ((from.lean || t.lean) && !r.approx) o.bad.push([id, r.to, 'no ~']); });
      }
      const src = hexStates.get(id).mgtSystem.worlds;
      Object.entries(rec).forEach(([name, { w, p }]) => {
        const s = src.filter(x => x.name === name); if (s.length !== 1) return;
        const deg = s[0].inclination || 0;
        if (!deg) { if (p.some(q => q[2] !== 0)) o.bad.push([id, name, 'off the plane']); return; }
        o.worlds++;
        // The orbit's plane, from the pair of places most nearly at right angles
        let n = null, m = 0;
        p.forEach(a => p.forEach(b => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c); if (l > m) { m = l; n = c.map(v => v / l); } }));
        const got = Math.acos(Math.abs(n[2])) * 180 / Math.PI; o.angles.push([deg, +got.toFixed(4)]);
        const R = w.au * 149.59787, off = Math.max(...p.map(q => Math.abs(q[0] * n[0] + q[1] * n[1] + q[2] * n[2]))) / R;
        if (Math.abs(got - deg) > 0.01 || off > 1e-6) o.bad.push([id, name, 'angle', deg, got, off]);
        if (p.some(q => { const r = Math.hypot(...q) / R; return r < 1 - w.ecc - 1e-6 || r > 1 + w.ecc + 1e-6; })) o.bad.push([id, name, 'distance from star']);
      });
      if (!/leans out of the plane/.test(document.getElementById('sv-distances').textContent)) o.bad.push([id, 'no note']);
      SystemViewer.close();
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 5); return o;
  }, ids.lean.slice(0, 10));
  ok('Distances: true angle, distance and ~', o.worlds > 2 && o.rows > 100 && !o.badCount, o);

  // The picture: tilted, a world is drawn in the direction its measured place projects to
  o = await ev(async ids => {
    const o = { leaning: 0, others: 0, jump: 0, bad: [] };
    for (const id of ids) {
      await openPaused(id); document.getElementById('sv-dist-btn').click(); await raf();
      const d = SystemViewer.debugDistances(); let last = null;
      for (const deg of [20, 45, 75, 120, 180]) {
        await setTilt(deg); const g = SystemViewer.debugDisc(), T = deg * Math.PI / 180;
        d.worlds.forEach(w => {
          const s = g.stars.find(x => x.name === d.stars[w.starIdx].name), b = g.discs.filter(x => x.name === w.name && x.type !== 'Moon');
          if (!s || b.length !== 1 || w.isBelt || d.stars.filter(x => x.name === s.name).length > 1) return;
          const S = d.stars[w.starIdx], x = w.x - S.x, y = w.y - S.y, h = w.z, l = Math.hypot(x, y, h);
          const want = [x, y * Math.cos(T) - h * Math.sin(T), y * Math.sin(T) + h * Math.cos(T)].map(v => v / l);
          const got = [b[0].cx - s.cx, b[0].cy - s.cy, b[0].z - s.z], r = Math.hypot(...got);
          o[w.lean ? 'leaning' : 'others']++;
          if (want.some((v, i) => Math.abs(v - got[i] / r) > 1e-3)) o.bad.push([id, deg, w.name, want, got.map(v => v / r)]);
        });
        const seq = g.drawOrder.filter(b => b.kind !== 'moon').map(b => b.z);
        if (seq.some((z, i) => i && z < seq[i - 1])) o.bad.push([id, deg, 'drawn out of order']);
      }
      // No jump leaving the flat view: compare each world a degree at a time
      for (let deg = 0; deg <= 20; deg++) { await setTilt(deg); const g = SystemViewer.debugDisc();
        if (last) g.discs.forEach((b, i) => { const q = last.discs[i]; if (q.name === b.name && b.type !== 'Moon') o.jump = Math.max(o.jump, Math.hypot(b.cx - q.cx, b.cy - q.cy)); });
        last = g; }
      SystemViewer.close();
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 3); return o;
  }, ids.lean.slice(0, 10));
  ok('tilted picture matches the measured places', o.leaning > 5 && o.others > 20 && !o.badCount, o);
  ok('no jump as the tilt begins', o.jump > 0 && o.jump < 60, String(o.jump));

  // The orbit line really passes under its world: with bodies' own line drawn alone, it is on the path
  o = await ev(async ids => {
    const o = { tried: 0, bad: [] };
    const cv = CanvasRenderingContext2D.prototype, real = cv.stroke;
    for (const id of ids) {
      await openPaused(id); await setTilt(60);
      const g0 = SystemViewer.debugDisc(), names = g0.orbits.filter(q => q.lean).map(q => q.name);
      const pts = g0.discs.filter(b => names.includes(b.name) && b.type !== 'Moon'); const hit = pts.map(() => false);
      cv.stroke = function (...a) { if (!a.length) { const w = this.lineWidth, dpr = this.getTransform().a; this.lineWidth = 3;
        pts.forEach((p, i) => { if (this.isPointInStroke(p.cx * dpr, p.cy * dpr)) hit[i] = true; }); this.lineWidth = w; } return real.apply(this, a); };
      await raf(); cv.stroke = real;
      hit.forEach((h, i) => { o.tried++; if (!h) o.bad.push([id, pts[i].name]); });
      SystemViewer.close();
    }
    return o;
  }, ids.lean.slice(0, 10));
  ok('each leaning world sits on its drawn orbit', o.tried > 2 && !o.bad.length, o);

  // Flat view and exported image: the same with the inclination taken away; Distances not
  o = await ev(async ids => {
    const o = { n: 0, bad: [] };
    for (const id of ids) {
      const st = hexStates.get(id), ws = st.mgtSystem.worlds.filter(w => w.inclination > 0), keep = ws.map(w => w.inclination);
      const look = async () => { const s = await SystemViewer.renderSnapshot(st); await openPaused(id); document.getElementById('sv-dist-btn').click(); await raf();
        const g = JSON.stringify(SystemViewer.debugDisc().discs.map(b => [b.name, b.cx, b.cy, b.r])), d = SystemViewer.debugDistances().rows.map(r => r.dist).join(); SystemViewer.close(); return { s, g, d }; };
      const a = await look(); ws.forEach(w => { w.inclination = null; }); const b = await look(); ws.forEach((w, i) => { w.inclination = keep[i]; });
      o.n++; if (a.g !== b.g) o.bad.push([id, 'flat view moved']);
      if (a.s.length !== b.s.length || a.s.some((v, i) => v !== b.s[i])) o.bad.push([id, 'image changed']);
      if (a.d === b.d) o.bad.push([id, 'distances did not change']);
    }
    return o;
  }, ids.lean.slice(0, 5)).catch(e => ({ n: 0, bad: [String(e)] }));
  ok('flat view and exported image are unchanged by a lean', o.n > 2 && !o.bad.length, o);

  // Retrograde worlds go the other way, everyone else as before
  o = await ev(async ids => {
    const o = { back: 0, on: 0, bad: [] };
    for (const id of ids) {
      await openPaused(id);
      const day = box().querySelectorAll('input[type=number]')[1], at = async v => { day.value = v; day.dispatchEvent(new Event('change')); await raf(); return SystemViewer.debugDisc().orbits; };
      const a = await at(1), b = await at(2);
      a.forEach((q, i) => { let t = b[i].angle - q.angle; t = Math.atan2(Math.sin(t), Math.cos(t));
        if (q.au < 0.3) return;   // may go more than half way round in a day
        o[q.retrograde ? 'back' : 'on']++; if (!t || (t < 0) !== q.retrograde) o.bad.push([id, q.name, t]); });
      SystemViewer.close();
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 5); return o;
  }, ids.back.slice(0, 12));
  ok('retrograde worlds go backwards', o.back > 2 && o.on > 20 && !o.badCount, o);

  // Edit System: rename the world, move it a little, save, still leaning / backwards
  for (const [kind, id] of [['inclination', ids.lean[0]], ['retrograde', ids.back[0]]]) {
    o = await ev(async ([kind, id]) => {
      const w = hexStates.get(id).mgtSystem.worlds.find(w => w[kind]), was = w[kind], old = w.name;
      SystemEditor.openEdit(id); await raf();
      const panel = document.getElementById('se-editor-panel');
      const inp = [...panel.querySelectorAll('input')].find(i => i.value === old);
      if (!inp) return { id, old, error: 'no name box' };
      const name = 'Kept ' + kind; inp.value = name; ['input', 'change'].forEach(t => inp.dispatchEvent(new Event(t, { bubbles: true })));
      // Nudge its Orbit # too: a body left alone is put back whole, so only a changed one is tested
      let row = [...panel.querySelectorAll('input')].find(i => i.value === name), orb = null;
      while (row && !orb && row !== panel) { row = row.parentElement; const l = [...row.querySelectorAll('*')].find(e => !e.children.length && e.textContent.trim() === 'Orbit #:'); if (l) orb = l.parentElement.querySelector('input[type=number]'); }
      if (!orb) return { id, error: 'no Orbit # box' };
      const orbit = +orb.value + 0.01; orb.value = orbit; ['input', 'change'].forEach(t => orb.dispatchEvent(new Event(t, { bubbles: true }))); await raf();
      [...document.querySelectorAll('#se-editor-panel button')].find(b => b.textContent.trim() === 'Save').click();
      await new Promise(r => setTimeout(r, 1500));
      const now = hexStates.get(id).mgtSystem.worlds, n = now.find(w => w.name === name);
      if (SystemViewer.isOpen()) SystemViewer.close();
      return { id, was, now: n && n[kind], orbit, saved: n && n.orbitId, remade: now[0] !== w, count: now.filter(w => w[kind]).length };
    }, [kind, id]);
    ok(`Edit System keeps ${kind}`, o.was != null && o.now === o.was && Math.abs(o.saved - o.orbit) < 1e-6, o);
  }

  // System Details: the Inclination box, on an ordinary world of a system that has none
  const field = await ev(async () => {
    const o = { bad: [] }, need = (ok, what) => { if (!ok) o.bad.push(what); };
    const id = [...hexStates.keys()].find(k => { const m = hexStates.get(k).mgtSystem; return m && m.worlds.length > 5 && m.worlds.some(w => w.type === 'Planetoid Belt') && !m.worlds.some(w => w.anomalousType) && m.worlds.some(w => w.type === 'Gas Giant'); });
    const worlds = () => hexStates.get(id).mgtSystem.worlds, before = JSON.stringify(worlds());
    o.id = id;
    openHexEditor(id); await raf();
    const boxes = () => [...document.querySelectorAll('#editor-mgt-system-root [data-mgt-field=inclination]')];
    const type = (b, v) => { b.value = v; b.dispatchEvent(new Event('change', { bubbles: true })); };
    need(JSON.stringify(worlds()) === before, 'opening changed the system');
    need(boxes().length === worlds().filter(w => w.type !== 'Planetoid Belt' && !(w.type === 'Mainworld' && w.size === 0)).length, 'a box per world, none for belts');
    need(boxes().every(b => b.value === '0'), 'shows 0 where none is recorded');
    const idx = worlds().findIndex(w => w.type === 'Terrestrial Planet'), box1 = boxes().find(b => +b.dataset.mgtWidx === idx), w = () => worlds()[idx];
    type(box1, 'abc'); need(w().inclination == null && box1.value === '0', 'nonsense refused');
    type(box1, '200'); need(w().inclination === 90 && box1.value === '90', '200 held to 90');
    type(box1, '-5'); need(w().inclination === 0, '-5 held to 0');
    type(box1, '45'); need(w().inclination === 45 && w()._manualFields.includes('inclination') && box1.classList.contains('is-manual'), '45 kept and marked as hand-set');
    openHexEditor(id); await raf();
    need(boxes().find(b => +b.dataset.mgtWidx === idx).value === '45', 'shows 45 when opened again');
    const lean = async () => { await openPaused(id); await setTilt(60); document.getElementById('sv-dist-btn').click(); await raf();
      const q = SystemViewer.debugDisc().orbits.filter(x => x.lean), d = SystemViewer.debugDistances().worlds.filter(x => x.lean); SystemViewer.close();
      return [q, d].map(l => l.map(x => [x.name, Math.round(x.lean.inc * 180 / Math.PI)]).join()).join('|'); };
    o.name = w().name;
    need(await lean() === `${o.name},45|${o.name},45`, 'orrery and Distances lean by 45');
    const file = JSON.parse(JSON.stringify([...hexStates].filter(([k]) => k === id)));
    SystemEditor.openEdit(id); await raf();
    const panel = document.getElementById('se-editor-panel'); let row = [...panel.querySelectorAll('input')].find(i => i.value === o.name), orb = null;
    while (row && !orb && row !== panel) { row = row.parentElement; const l = [...row.querySelectorAll('*')].find(e => !e.children.length && e.textContent.trim() === 'Orbit #:'); if (l) orb = l.parentElement.querySelector('input[type=number]'); }
    type(orb, +orb.value + 0.01); await raf();
    [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === 'Save').click(); await new Promise(r => setTimeout(r, 1500));
    if (SystemViewer.isOpen()) SystemViewer.close();
    const kept = worlds().find(x => x.name === o.name);
    need(kept && kept.inclination === 45 && (kept._manualFields || []).includes('inclination'), 'Edit System keeps it, still marked');
    hexStates.set(id, file[0][1]); need(await lean() === `${o.name},45|${o.name},45`, 'the same after saving and loading');
    openHexEditor(id); await raf(); type(boxes().find(b => +b.dataset.mgtWidx === idx), '0');
    need(await lean() === '|', '0 lays it flat again');
    return o;
  });
  ok('System Details: the Inclination box', field.bad.length === 0, field);

  // Stars: the Inclination box on a secondary star that has worlds and, for one system, its own companion
  const starIds = await ev(() => {
    const has = (m, i) => m.worlds.filter(w => w.orbitType === 'S-Type' && w.parentStarIdx === i && w.type !== 'Planetoid Belt').length > 1 && m.worlds.filter(w => (w.parentStarIdx || 0) === 0 && w.type !== 'Planetoid Belt').length > 1;
    const pick = f => [...hexStates.keys()].map(k => { const m = hexStates.get(k).mgtSystem; if (!m || m.worlds.some(w => w.inclination) || new Set(m.stars.map(s => s.name)).size < m.stars.length) return null;
      const i = m.stars.findIndex((s, i) => i > 0 && s.separation !== 'Companion' && has(m, i) && f(m, i)); return i > 0 ? [k, i] : null; }).filter(Boolean);
    return pick((m, i) => m.stars.some(s => s.parentStarIdx === i && s.separation === 'Companion')).slice(0, 2).concat(pick((m, i) => m.stars.length === 2).slice(0, 2));
  });
  o = await ev(async ids => {
    const o = { n: ids.length, bad: [], angles: [], across: 0, same: 0, drawn: 0, onLine: 0 };
    const type = (b, v) => { b.value = v; b.dispatchEvent(new Event('change', { bubbles: true })); };
    for (const [id, si] of ids) {
      const need = (ok, what) => { if (!ok) o.bad.push([id, what]); };
      const st = () => hexStates.get(id), star = () => st().mgtSystem.stars[si];
      const boxes = () => [...document.querySelectorAll('#editor-mgt-system-root [data-mgt-field=inclination][data-mgt-sidx]')];
      const flat = async () => { const s = await SystemViewer.renderSnapshot(st()); await openPaused(id); const g = SystemViewer.debugDisc(); SystemViewer.close(); return [s, JSON.stringify([g.discs, g.stars].map(l => l.map(b => [b.name, b.cx, b.cy, b.r])))]; };
      const was = await flat(), before = JSON.stringify(st().mgtSystem);
      openHexEditor(id); await raf();
      need(JSON.stringify(st().mgtSystem) === before, 'opening changed the system');
      need(boxes().map(b => +b.dataset.mgtSidx).sort().join() === st().mgtSystem.stars.map((s, i) => i).slice(1).join(), 'a box per star but the primary');
      const b = boxes().find(b => +b.dataset.mgtSidx === si); need(b.value === '0', 'shows 0');
      type(b, 'abc'); need(star().inclination == null && b.value === '0', 'nonsense refused');
      type(b, '200'); need(star().inclination === 90 && b.value === '90', '200 held to 90');
      type(b, '40'); need(star().inclination === 40 && star()._manualFields.includes('inclination'), '40 kept, marked');
      const now = await flat();
      need(now[1] === was[1], 'flat view moved');
      need(now[0].length === was[0].length && now[0].every((v, i) => v === was[0][i]), 'exported image changed');

      await openPaused(id); document.getElementById('sv-dist-btn').click();
      need(/leans out of the plane/.test(document.getElementById('sv-distances').textContent), 'no note');
      // Which worlds go round the leaning star, directly or not
      const under = i => { const s = st().mgtSystem.stars; for (; i > 0; i = s[i].parentStarIdx || 0) if (i === si) return true; return false; };
      const P = [];
      for (let y = 0; y < 14; y++) {
        await setYear(1100 + y * 3701); await new Promise(r => setTimeout(r, 110)); await raf();
        const d = SystemViewer.debugDistances(), S = d.stars[si]; P.push([S.x, S.y, S.z]);
        d.stars.forEach((s, i) => need(s.z === (under(i) ? S.z : 0), 'star height ' + i));
        d.worlds.forEach(w => need(w.z === (under(w.starIdx) ? S.z : 0), 'height of ' + w.name));
        const from = d.worlds.find(w => w.name === d.from);
        d.rows.forEach(r => { const t = d.worlds.filter(w => w.name === r.to); if (t.length !== 1) return;
          need(Math.abs(r.straight - Math.hypot(t[0].x - from.x, t[0].y - from.y, t[0].z - from.z)) < 1e-6, 'distance to ' + r.to);
          const across = under(from.starIdx) !== under(t[0].starIdx); o[across ? 'across' : 'same']++;
          if (across) need(r.approx, 'no ~ to ' + r.to);
          else if (!r.via.length && !from.isBelt && !t[0].isBelt) need(!r.approx, 'needless ~ to ' + r.to); });
      }
      let n = null, m = 0; P.forEach(a => P.forEach(b => { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c); if (l > m) { m = l; n = c.map(v => v / l); } }));
      const got = Math.acos(Math.abs(n[2])) * 180 / Math.PI; o.angles.push(+got.toFixed(4)); need(Math.abs(got - 40) < 0.01, 'angle ' + got);

      // The picture: each star and world in the direction of its measured place from the star it goes round
      const d = SystemViewer.debugDistances(), raw = st().mgtSystem.stars;
      for (const deg of [20, 60, 130]) {
        await setTilt(deg); const g = SystemViewer.debugDisc(), T = deg * Math.PI / 180;
        const same = (a, b, A, B, what) => { const x = b.x - a.x, y = b.y - a.y, h = b.z - a.z, l = Math.hypot(x, y, h), v = [B.cx - A.cx, B.cy - A.cy, B.z - A.z], r = Math.hypot(...v);
          o.drawn++; need([x, y * Math.cos(T) - h * Math.sin(T), y * Math.sin(T) + h * Math.cos(T)].every((q, i) => Math.abs(q / l - v[i] / r) < 1e-3), `${what} drawn off at ${deg}`); };
        const gs = d.stars.map(s => g.stars.find(x => x.name === s.name));
        d.stars.forEach((s, i) => { if (i) same(d.stars[raw[i].parentStarIdx || 0], s, gs[raw[i].parentStarIdx || 0], gs[i], s.name); });
        d.worlds.forEach(w => { const q = g.discs.filter(x => x.name === w.name && x.type !== 'Moon'); if (q.length === 1 && !w.isBelt) same(d.stars[w.starIdx], w, gs[w.starIdx], q[0], w.name); });
      }
      // Its dashed orbit line passes under it (dashes off for the test)
      await setTilt(60); const at = SystemViewer.debugDisc().stars.find(x => x.name === star().name), cv = CanvasRenderingContext2D.prototype, real = cv.stroke; let hit = false;
      cv.stroke = function (...a) { if (!a.length && this.getLineDash().length) { const w = this.lineWidth, k = this.getLineDash(), dpr = this.getTransform().a; this.setLineDash([]); this.lineWidth = 3;
        if (this.isPointInStroke(at.cx * dpr, at.cy * dpr)) hit = true; this.setLineDash(k); this.lineWidth = w; } return real.apply(this, a); };
      await raf(); cv.stroke = real; need(hit, 'not on its orbit line'); if (hit) o.onLine++;
      SystemViewer.close();

      // Edit System: a new subtype for that star, and a world moved a little; the angle stays
      const file = JSON.parse(JSON.stringify([id, st()])), name = star().name;
      SystemEditor.openEdit(id); await raf();
      const panel = document.getElementById('se-editor-panel'), lab = [...panel.querySelectorAll('*')].filter(e => !e.children.length && e.textContent.trim() === 'Orbit #:').map(e => e.parentElement.querySelector('input[type=number]')).filter(Boolean);
      need(lab.length > 1, 'no Orbit # boxes'); lab.forEach(i => { if (i.value) type(i, +i.value + 0.01); }); await raf();
      [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === 'Save').click(); await new Promise(r => setTimeout(r, 1500));
      if (SystemViewer.isOpen()) SystemViewer.close();
      const kept = st().mgtSystem.stars.filter(s => s.inclination);
      need(JSON.stringify(st().mgtSystem) !== JSON.stringify(file[1].mgtSystem), 'Edit System saved nothing');
      need(kept.length === 1 && kept[0].inclination === 40 && kept[0]._manualFields.includes('inclination') && kept[0].name === name, 'Edit System keeps it');
      hexStates.set(...file); openHexEditor(id); await raf();
      const again = boxes().find(b => +b.dataset.mgtSidx === si); need(again.value === '40', 'shows 40 after saving and loading'); type(again, '0');
      await openPaused(id); await setTilt(60); document.getElementById('sv-dist-btn').click(); await raf();
      need(SystemViewer.debugDistances().stars.every(s => s.z === 0 && !s.lean), '0 lays it flat again'); SystemViewer.close();
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 6); return o;
  }, starIds);
  ok('stars: box, distances, picture, flat view, Edit System', o.n > 2 && o.across > 50 && o.same > 50 && o.drawn > 40 && o.onLine === o.n && !o.badCount, o);
  if (starIds.length) {
    await ev(async ([id, si]) => { hexStates.get(id).mgtSystem.stars[si].inclination = 40; await openPaused(id); await setTilt(70); }, starIds[0]);
    await page.waitForTimeout(1500); await page.screenshot({ path: path.join(OUT, 'lean_star.png') });
    await ev(() => SystemViewer.close());
  }

  const pic = ids.lean[ids.lean.length - 1];
  await ev(async id => { await openPaused(id); await setTilt(65);
    const l = [...box().querySelectorAll('input[type=range]')].find(i => /Orbit Lines/.test(i.parentElement.textContent)); l.value = l.max; l.dispatchEvent(new Event('input')); }, pic);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, 'lean.png') });
  await ev(() => SystemViewer.close());
  ok('no page errors', !errs.length, errs.join(' | ').slice(0, 400));
});
