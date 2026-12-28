'use strict';
// Objects on orbits (js/orbit_objects.js and the orrery, v0.24.0 item 7). Four parts, each under a
// minute; run them at once.
//   place: the Objects window, where an object is drawn and measured, tooltips, hiding, exports
//   click: Place on map: a click snaps to an orbit and the object stands where it was clicked
//   mouse: what else the mouse and keys do while placing
//   life:  saving, old saves, renaming, deleting and regenerating the host, map undo
// Usage (from the repo root): node utilities/orrery_objects_check.js place | click | mouse | life
const path = require('path');
const { run, OUT } = require('./v0220_harness.js');
const { GEN_SRC } = require('./v0220_gen.js');
const half = process.argv[2] || 'place';
run(async H => {
  const { page, rec, errs } = H;
  const ev = (f, a) => page.evaluate(f, a);
  const ok = (id, c, d) => rec(id, c ? 'PASS' : 'FAIL', typeof d === 'string' ? d : JSON.stringify(d));
  await H.load('sectors/solo_6_2026_11_15.json');
  ok('old save has no objects', await ev(() => [...hexStates.values()].every(s => !s.orbitObjects)), '');
  await ev(`(${GEN_SRC})()`);
  await ev(() => {
    window.raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.box = () => document.getElementById('system-viewer-overlay');
    window.$ = id => document.getElementById(id);
    window.openPaused = async id => { if (SystemViewer.isOpen()) SystemViewer.close(); SystemViewer.open(id); [...box().querySelectorAll('button')].find(x => x.textContent === '⏸').click(); await raf(); };
    window.set = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event('change')); };
    window.add = async (name, host, pos, angle, kind) => { set('sv-obj-name', name); set('sv-obj-host', host); set('sv-obj-pos', pos); if (angle != null) set('sv-obj-angle', angle); if (kind) set('sv-obj-kind', kind); $('sv-obj-save').click(); await raf(); return $('sv-obj-error').style.display === 'none'; };
    window.when = async (y, d) => { const i = box().querySelectorAll('input[type=number]'); i[0].value = y; i[0].dispatchEvent(new Event('change')); i[1].value = d; i[1].dispatchEvent(new Event('change')); await raf(); await new Promise(r => setTimeout(r, 120)); };
    window.worlds = h => { const n = SystemViewer.normalizeSystem(hexStates.get(h)); return n ? n.worlds.filter(w => w.type !== 'Empty') : []; };
    window.unique = l => l.filter(w => w.name && l.filter(x => x.name === w.name).length === 1);
    window.ids = sub => [...hexStates.keys()].filter(k => k.startsWith(`18-${sub}-`) && worlds(k).length);
    window.where = h => { const o = {}; Object.entries((hexStates.get(h) || {}).orbitObjects || {}).forEach(([k, l]) => { o[k] = l.map(r => r.name).sort(); }); return JSON.stringify(o); };
  });

  if (half === 'place') {
    const res = await ev(async () => {
      const o = { systems: 0, objects: 0, belts: 0, ecc: 0, retro: 0, lean: 0, named: 0, unnamed: 0, bad: [] };
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      const hexes = ids('A').slice(0, 8).concat(ids('B').slice(0, 3), ids('C').slice(0, 3), ids('E').slice(0, 4));
      // Few systems roll them, so two worlds are made retrograde and inclined here
      const some = (h, f) => f(hexStates.get(h).mgtSystem.worlds.find(w => /Terr|Gas/.test(w.type)));
      some(hexes[0], w => { w.retrograde = true; }); some(hexes[1], w => { w.inclination = 40; });
      for (const h of hexes) {
        const need = (c, what, more) => { if (!c) o.bad.push([h, what, more]); };
        const ws = unique(worlds(h)).filter(w => w.au > 0); worlds(h).forEach(w => w.name ? o.named++ : o.unnamed++);
        if (!ws.length) continue;
        await openPaused(h); o.systems++;
        const system = JSON.stringify([hexStates.get(h).mgtSystem, hexStates.get(h).ctSystem, hexStates.get(h).t5System, hexStates.get(h).aowSystem]);
        const base = SystemViewer.debugDisc().orbits.map(q => [q.name, q.r]);
        $('sv-obj-btn').click(); $('sv-dist-btn').click();
        const plan = [];
        for (const w of ws) {
          const belt = [...$('sv-obj-host').options].find(x => x.value === w.name.trim()).textContent.endsWith('(belt)');
          for (const [pos, deg] of belt ? [['angle', 40]] : [['L4', 60], ['L5', -60], ['L3', 180], ['angle', 25]]) {
            const name = `${w.name}/${pos}`; need(await add(name, w.name.trim(), pos, pos === 'angle' ? deg : null), 'not added', name);
            plan.push({ name, w, deg, belt }); o.objects++;
          }
          if (belt) o.belts++; if (w.eccentricity > 0.05) o.ecc++; if (w.retrograde) o.retro++; if (w.inclination > 0) o.lean++;
        }
        need(JSON.stringify(SystemViewer.debugDisc().orbits.map(q => [q.name, q.r])) === JSON.stringify(base), 'rings moved');
        const beltAt = {};
        for (const [y, d] of [[0, 1], [3, 200], [1105, 77]]) {
          await when(y, d);
          const D = SystemViewer.debugDistances(), g = SystemViewer.debugDisc();
          for (const { name, w, deg, belt } of plan) {
            const p = D.worlds.find(x => x.name === name), q = D.worlds.find(x => !x.object && (x.name === w.name || x.name.startsWith(w.name + ' ('))), drawn = g.objects.find(x => x.name === name);
            need(p && drawn, 'missing', name); if (!p || !drawn) continue;
            const S = D.stars[p.starIdx], e = p.ecc, a = w.au * 149.59787;
            const mean = b => { const x = b.x - S.x, yy = b.y - S.y;   // from position alone
              return Math.atan2(yy, x); };
            const r = Math.hypot(p.x - S.x, p.y - S.y, p.z - S.z);
            need(r >= a * (1 - e) * 0.999999 && r <= a * (1 + e) * 1.000001, 'off the orbit', [name, r / a]);
            if (!(e > 0) && !p.lean && q && !q.isBelt) need(Math.abs(wrap(mean(p) - mean(q) - deg * Math.PI / 180 * (w.retrograde ? -1 : 1))) < 1e-6, 'angle from host', [name, y]);
            if (e > 0 && !p.lean && q) {   // equal times: mean anomalies, solved here from the true angles
              const M = (b, pa) => { const nu = Math.atan2(b.y - S.y, b.x - S.x) - pa, E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2)); return E - e * Math.sin(E); };
              const t = pa => Math.abs(wrap(M(p, pa) - M(q, pa) - deg * Math.PI / 180 * (w.retrograde ? -1 : 1)));
              need(Math.min(t(0), t(Math.PI)) < 1e-5, 'time from host', [name, y]);
            }
            if (belt) { const t = Math.atan2(p.y - S.y, p.x - S.x); if (y === 0) beltAt[name] = t; else if (y === 3) o.beltMoved = (o.beltMoved || 0) + (Math.abs(wrap(t - beltAt[name])) > 1e-6); }
            // Drawn in the direction it is measured in
            const s = g.stars.filter(x => x.name === S.name);
            if (s.length === 1 && !p.lean && D.stars.filter(x => x.name === S.name).length === 1) need(Math.abs(wrap(Math.atan2(drawn.cy - s[0].cy, drawn.cx - s[0].cx) - Math.atan2(p.y - S.y, p.x - S.x))) < 0.25 + e, 'drawn direction', name);
          }
        }
        // Measured from an object: L4 of a circular orbit is one orbit radius from its host
        const c = plan.find(x => x.deg === 60 && !(x.w.eccentricity > 0) && !(x.w.inclination > 0));
        if (c) { const sel = $('sv-dist-from'); sel.value = [...sel.options].find(x => x.textContent === '◇ ' + c.name).value; sel.dispatchEvent(new Event('change'));
          const D = SystemViewer.debugDistances(), row = D.rows.find(x => (x.to === c.w.name || x.to.startsWith(c.w.name + ' ('))); need(D.from === c.name && row && Math.abs(row.straight / (c.w.au * 149.59787) - 1) < 1e-9, 'L4 to host', [c.name, D.from, row]); o.l4 = (o.l4 || 0) + 1; }
        need(JSON.stringify([hexStates.get(h).mgtSystem, hexStates.get(h).ctSystem, hexStates.get(h).t5System, hexStates.get(h).aowSystem]) === system, 'system changed');
        // Hidden: gone from the picture and Distances, still saved
        $('sv-obj-show').click(); await raf(); need(!SystemViewer.debugDisc().objects.length && !SystemViewer.debugDistances().worlds.some(x => x.object), 'still shown'); $('sv-obj-show').click();
        SystemViewer.close();
      }
      o.badCount = o.bad.length; o.bad = o.bad.slice(0, 6); return o;
    });
    ok('objects ride their host\'s orbit', res.systems > 15 && res.objects > 100 && res.belts > 3 && res.ecc > 5 && res.beltMoved > 0 && res.l4 > 5 && !res.badCount, res);
    ok('a retrograde and an inclined host were covered', res.retro > 0 && res.lean > 0, [res.retro, res.lean]);

    // RTT: drawn, not measured
    const rtt = await ev(async () => { const h = ids('D').find(k => unique(worlds(k)).some(w => w.au > 0)); await openPaused(h); $('sv-obj-btn').click(); const w = unique(worlds(h))[0];
      await add('RTT rock', w.name.trim(), 'L4'); const n = SystemViewer.debugDisc().objects.length, off = $('sv-dist-btn').disabled; SystemViewer.close(); return [n, off]; });
    ok('RTT: drawn, Distances still off', rtt[0] === 1 && rtt[1], rtt);

    // Window rules, tooltip, tilt, exports
    const h = await ev(() => ids('A').find(k => { const l = unique(worlds(k)); return l.some(w => /Belt/.test(w.type)) && l.some(w => /Mainworld/.test(w.type)); }));
    await ev(async h => { delete hexStates.get(h).orbitObjects; await openPaused(h); $('sv-obj-btn').click(); }, h);
    const rules = await ev(async h => { const l = unique(worlds(h)), w = l.find(x => /Mainworld/.test(x.type)), b = l.find(x => /Belt/.test(x.type));
      const fresh = $('sv-obj-kind').value + $('sv-obj-pos').value, bare = await add('', w.name, 'L4'), zero = await add('Zero', w.name, 'angle', 360); const n = where(h);
      const good = await add('<b>Highport</b>', w.name, 'L4', null, 'station'); await add('Ceres Rock', b.name, 'angle', 100, 'asteroid'); await add('Relay', w.name, 'L5', null, 'satellite');
      return { fresh, bare, zero, n, good, where: where(h), l3OnBelt: (set('sv-obj-host', b.name), $('sv-obj-pos').options.length) }; }, h);
    ok('window refuses no name and 0°; belts take only an angle', rules.fresh === 'asteroidL4' && !rules.bare && !rules.zero && rules.n === '{}' && rules.good && rules.l3OnBelt === 1, rules);
    for (const tilt of [0, 60]) {
      const at = await ev(async t => { const s = $('sv-tilt'); s.value = t; s.dispatchEvent(new Event('input')); await raf(); const o = SystemViewer.debugDisc().objects.find(x => /Highport/.test(x.name)), r = box().querySelector('canvas').getBoundingClientRect(); return [r.left + o.cx, r.top + o.cy]; }, tilt);
      await page.mouse.move(at[0], at[1]); await page.waitForTimeout(150);
      const tip = await ev(() => [...box().children].map(c => c.style.pointerEvents === 'none' && c.style.display === 'block' ? c.textContent : '').join(''));
      ok(`tooltip at tilt ${tilt}`, tip.includes('<b>Highport</b>') && tip.includes('L4 (60° ahead)') && tip.includes('Station'), tip);
      await page.screenshot({ path: path.join(OUT, `objects_${tilt}.png`) });
    }
    const shot = await ev(async h => { const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]), st = hexStates.get(h), bare = JSON.parse(JSON.stringify(st)); delete bare.orbitObjects;
      const png = s => SystemViewer.renderSnapshot(s, 900, 500, { hexId: h }), gif = async () => (await SystemViewer.renderGif({ width: 480, seconds: 1, fps: 10 })).bytes;
      const withObj = await png(st); hexStates.set(h, bare); SystemViewer.refresh(h); const none = await png(bare); hexStates.set(h, st); SystemViewer.refresh(h); await raf();   // against an orrery holding none
      const image = same(withObj, none), a = await gif(); $('sv-obj-show').click(); await raf(); const b = await gif(); $('sv-obj-show').click(); await raf();
      return { image, gifShows: !same(a, b), back: SystemViewer.debugDisc().objects.length }; }, h);
    ok('an exported image shows none unless asked to; a GIF matches the screen', shot.image && shot.gifShows && shot.back === 3, shot);
    // D and typing: letters go into the name; Escape closes the window first
    await page.click('#sv-obj-name'); await page.keyboard.type('Dd rgb'); const typed = await ev(() => [$('sv-obj-name').value, !!$('sv-distances')]);
    await page.keyboard.press('Escape'); const esc = await ev(() => [!!$('sv-objects'), SystemViewer.isOpen()]);
    ok('typing and Escape', typed[0] === 'Dd rgb' && !typed[1] && !esc[0] && esc[1], [typed, esc]);
    // Edit moves it to another host; Delete removes it
    const edit = await ev(async h => { $('sv-obj-btn').click(); const row = t => [...$('sv-obj-list').children].find(r => r.textContent.includes(t)); const b = unique(worlds(h)).find(x => /Belt/.test(x.type));
      [...row('Relay').querySelectorAll('button')][0].click(); set('sv-obj-host', b.name); set('sv-obj-angle', -30); $('sv-obj-save').click(); const a = where(h);
      [...row('Ceres').querySelectorAll('button')][1].click(); await raf(); return [a, where(h), SystemViewer.debugDisc().objects.map(o => o.host + ':' + o.name), b.name]; }, h);
    ok('edit to another host, delete', JSON.parse(edit[0])[edit[3]].join() === 'Ceres Rock,Relay' && JSON.parse(edit[1])[edit[3]].join() === 'Relay' && edit[2].includes(edit[3] + ':Relay') && edit[2].length === 2, edit);
  } else if (half === 'click' || half === 'mouse') {
    const wait = () => page.waitForTimeout(60);
    const text = () => ev(() => [$('sv-obj-host').value, $('sv-obj-pos').value, $('sv-obj-angle').value, $('sv-obj-place').textContent]);
    // Screen points round a host's drawn orbit that the mouse can reach
    const spots = (name, n) => ev(([name, n]) => { const c = box().querySelector('canvas'), r = c.getBoundingClientRect(), o = SystemViewer.debugDisc().placing.find(q => q.name === name), out = [];
      for (let i = 0; o && i < n; i++) { const a = 0.3 + i * 2 * Math.PI / n, d = o.r * (o.e > 0 ? (1 - o.e * o.e) / (1 + o.e * Math.cos(a - o.peri)) : 1), x = Math.round(r.left + o.cx + d * Math.cos(a)), y = Math.round(r.top + o.cy + d * Math.sin(a)); if (document.elementFromPoint(x, y) === c) out.push([x, y]); }
      return out; }, [name, n]);
    const drawn = name => ev(n => { const r = box().querySelector('canvas').getBoundingClientRect(), o = SystemViewer.debugDisc().objects.find(x => x.name === n); return o && [r.left + o.cx, r.top + o.cy, o.host]; }, name);
    if (half === 'click') {
    const o = { systems: 0, placed: 0, ecc: 0, retro: 0, belts: 0, companion: 0, refused: 0, worst: 0, bad: [] };
    const jobs = await ev(() => { const l = [], hexes = ids('A').slice(0, 10).concat(ids('B').slice(0, 2), ids('C').slice(0, 2), ids('D').slice(0, 1), ids('E').slice(0, 5)); hexStates.get(hexes[0]).mgtSystem.worlds.filter(w => /Terr|Gas/.test(w.type)).forEach(w => { w.retrograde = true; });
      hexes.forEach((h, i) => l.push({ h, mode: ['', 'linear', 'simple'][i % 3], ws: unique(worlds(h)).filter(w => w.au > 0).slice(0, 5).map(w => ({ name: w.name, key: w.name.trim(), e: w.eccentricity || 0, retro: !!w.retrograde, belt: /Belt/.test(w.type), comp: w.orbitType === 'S-Type' && w.parentStarIdx > 0 })) })); return l; });
    const mode = (m, on) => ev(([m, on]) => { const l = [...box().querySelectorAll('label')].find(x => (m === 'linear' ? /Linear/ : /Simple/).test(x.textContent)), c = l && l.querySelector('input'); if (c && c.checked !== on) c.click(); return !!c; }, [m, on]);
    for (const { h, mode: m, ws } of jobs) {
      if (!ws.length) continue; o.systems++;
      await ev(async h => { delete hexStates.get(h).orbitObjects; await openPaused(h); $('sv-obj-btn').click(); }, h);
      await ev(() => window.when(3, 200)); if (m && !await mode(m, true)) o.bad.push([h, 'no switch', m]);
      for (const w of ws) {
        await ev(k => { set('sv-obj-host', k); $('sv-obj-name').value = 'Pin ' + k; $('sv-obj-place').click(); }, w.key); await wait();
        const pts = await spots(w.name, 7); let done = false;
        for (const [x, y] of pts) { await page.mouse.click(x, y); const t = await text(); if (t[3] === 'Cancel placing') { o.refused++; continue; }   // on top of its host
          if (t[0] !== w.key || t[1] !== 'angle') o.bad.push([h, w.name, 'form', t]); await ev(() => $('sv-obj-save').click()); await wait(); const d = await drawn('Pin ' + w.key), off = d ? Math.hypot(d[0] - x, d[1] - y) : 99;
          o.worst = Math.max(o.worst, off); if (off > 1.6 || d[2] !== w.name) o.bad.push([h, w.name, m, off, d]); done = true; break; }
        if (!done) { await ev(() => $('sv-obj-place').textContent === 'Cancel placing' && $('sv-obj-place').click()); continue; }
        o.placed++; if (w.e > 0.05 && m !== 'simple') o.ecc++; if (w.retro) o.retro++; if (w.belt) o.belts++; if (w.comp) o.companion++;
      }
      if (m) await mode(m, false); await ev(() => SystemViewer.close());
    }
    o.badCount = o.bad.length; o.bad = o.bad.slice(0, 5);
    ok('objects stand where they were clicked', o.placed > 40 && o.ecc > 5 && o.retro > 0 && o.belts > 2 && o.companion > 0 && !o.badCount, o);
    } else {
    const h = await ev(() => ids('A').find(k => { const l = unique(worlds(k)).filter(w => w.au > 0); return l.length >= 4 && l.some(w => /Mainworld/.test(w.type)); }));
    const [mw, other] = await ev(h => { const l = unique(worlds(h)).filter(w => w.au > 0 && !/Belt/.test(w.type)), m = l.find(w => /Mainworld/.test(w.type)); return [m.name, l.find(w => w !== m).name]; }, h);
    const state = () => ev(() => { const g = SystemViewer.debugDisc(); return { tilt: g.tilt, spin: g.spin, paused: g.paused, placing: !!g.placing, open: SystemViewer.isOpen(), panel: !!$('sv-objects'), zoom: g.zoom, x: g.offX, y: g.offY }; });
    const start = k => ev(k => { if (k) set('sv-obj-host', k); $('sv-obj-place').click(); }, k && k.trim());
    await ev(async h => { delete hexStates.get(h).orbitObjects; SystemViewer.open(h); await raf(); $('sv-obj-btn').click(); const s = $('sv-tilt'); s.value = 50; s.dispatchEvent(new Event('input')); }, h);
    const before = await state(); await start(mw); await wait(); const during = await state();
    // A right-drag leaves the view flat; far from every orbit a click does nothing; Escape stops placing only
    await page.mouse.move(700, 500); await page.mouse.down({ button: 'right' }); await page.mouse.move(760, 400); await page.mouse.up({ button: 'right' }); const right = await state();
    const far = await ev(() => { const c = box().querySelector('canvas'), r = c.getBoundingClientRect(), l = SystemViewer.debugDisc().placing; for (let y = r.bottom - 5; y > r.top; y -= 7) for (let x = r.right - 5; x > r.left; x -= 7) if (document.elementFromPoint(x, y) === c && l.every(o => Math.hypot(x - r.left - o.cx, y - r.top - o.cy) > o.r * (1 + o.e) + 40)) return [x, y]; });
    await page.mouse.click(...far); const farText = await text(); await page.keyboard.press('Escape'); await wait(); const after = await state();
    ok('flat and stopped while placing, both put back', before.tilt > 0.8 && !before.paused && during.placing && !during.tilt && during.paused && !right.tilt && Math.abs(after.tilt - before.tilt) < 1e-9 && !after.paused, [before, during, after]);
    ok('a click away from every orbit does nothing; Escape stops placing only', farText[3] === 'Cancel placing' && !after.placing && after.open && after.panel, [farText, after]);
    // On its host: refused, and its globe stays shut. A drag pans and places nothing.
    await ev(() => { box().querySelectorAll('button').forEach(b => { if (b.textContent === '⏸') b.click(); }); $('sv-flat-btn').click(); }); await start(mw); await wait();
    const disc = await ev(n => { const r = box().querySelector('canvas').getBoundingClientRect(), d = SystemViewer.debugDisc().discs.find(q => q.name === n); return [r.left + d.cx, r.top + d.cy]; }, mw);
    await page.mouse.click(...disc); await wait(); const onHost = await text(), globe = await ev(() => !!(window.GlobeViewer && GlobeViewer.isOpen && GlobeViewer.isOpen()) || !SystemViewer.debugDisc().placing);
    ok('on top of its host: refused, no globe', onHost[3] === 'Cancel placing' && !globe, onHost);
    const [px, py] = (await spots(mw, 9))[2]; await page.mouse.move(px, py); await page.mouse.down(); await page.mouse.move(px + 60, py + 20, { steps: 4 }); await page.mouse.up(); await wait(); const pan = await state();
    ok('a drag pans', pan.placing && Math.abs(pan.x - after.x) + Math.abs(pan.y - after.y) > 20, pan);
    // Zooming in over a world doesn't follow it, and the click is still exact
    await page.mouse.move(...(await spots(mw, 9))[3]); for (let i = 0; i < 14; i++) await page.mouse.wheel(0, -100); await wait(); await page.screenshot({ path: path.join(OUT, 'placing_zoomed.png') });
    const z = await state(), fol = await ev(() => SystemViewer.debugDisc().followed); for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 100); await wait(); const out = await state();
    ok('zooms in without following, never closes on zooming out', z.zoom > 5 && fol === null && z.placing && out.open && out.placing, [z.zoom, fol, out.zoom]);
    await page.keyboard.press('Escape'); await ev(() => { SystemViewer.close(); }); await ev(h => openPaused(h), h); await ev(() => $('sv-obj-btn').click());
    // A click on another orbit changes the host; editing an object by a click; no preview in an exported image
    await ev(() => { $('sv-obj-name').value = 'Mover'; }); await start(mw); await wait(); const q = (await spots(other, 9)); let hit = null; for (const s of q) { await page.mouse.click(...s); const t = await text(); if (t[3] !== 'Cancel placing') { hit = t; break; } }
    await ev(() => $('sv-obj-save').click()); const w1 = JSON.parse(await ev(h => where(h), h)); const rec0 = await ev(h => Object.values(hexStates.get(h).orbitObjects)[0][0], h);
    await ev(() => [...$('sv-obj-list').querySelectorAll('button')].find(b => b.textContent === 'Edit').click()); await start(); await wait();
    const s2 = await spots(other, 5); await page.mouse.move(...s2[3]); await wait(); await page.screenshot({ path: path.join(OUT, 'placing.png') });
    const same = await ev(async h => { const a = await SystemViewer.renderSnapshot(hexStates.get(h), 900, 500, { hexId: h }), still = !!SystemViewer.debugDisc().placing; $('sv-obj-place').click(); const b = await SystemViewer.renderSnapshot(hexStates.get(h), 900, 500, { hexId: h }); return still && a.length === b.length && a.every((v, i) => v === b[i]); }, h);
    ok('an exported image never holds the preview', same, '');
    await start(); await wait(); for (const s of s2.reverse()) { await page.mouse.click(...s); if ((await text())[3] !== 'Cancel placing') break; } await ev(() => $('sv-obj-save').click());
    const recs = await ev(h => Object.values(hexStates.get(h).orbitObjects).flat(), h);
    ok('another orbit takes the object; an edit moves the same one', hit && w1[other.trim()] == 'Mover' && recs.length === 1 && recs[0].id === rec0.id && recs[0].angle !== rec0.angle && Object.keys(recs[0]).sort().join() === 'angle,id,kind,name,pos', [hit, recs]);
    // Opening Edit System or the GIF window, and closing the panel, all stop it
    const stops = []; await start(); await wait(); await ev(() => $('sv-gif-btn').click()); stops.push((await state()).placing); await page.keyboard.press('Escape');
    await start(); await wait(); await ev(() => $('sv-obj-btn').click()); stops.push((await state()).placing); await ev(() => $('sv-obj-btn').click());
    await start(); await wait(); await ev(() => $('sv-edit-btn').click()); await page.waitForSelector('#se-editor-panel'); await wait(); stops.push((await state()).placing); await start(); stops.push((await state()).placing);
    ok('the GIF window, closing the panel and Edit System stop it', stops.length === 4 && !stops.some(Boolean), stops);
    }
  } else {
    const put = (h, host, name) => ev(([h, host, name]) => !!OrbitObjects.save(h, host, { name, kind: 'station', pos: 'L4' }), [h, host, name]);
    const at = h => ev(h => where(h), h);
    const key = async k => { await ev(() => SystemViewer.isOpen() && SystemViewer.close()); await page.mouse.click(700, 450); await page.keyboard.press('Escape'); await page.keyboard.press(k); await page.waitForTimeout(300); };
    const undo = () => key('Control+z'), redo = () => key('Control+Shift+z');
    // Save file round trip, and a file with odd records
    const h = await ev(() => ids('A').find(k => unique(worlds(k)).length >= 4)), [a, b, c] = await ev(h => unique(worlds(h)).filter(w => !/Mainworld/.test(w.type)).map(w => w.name), h);
    await put(h, a, 'One'); await put(h, b, 'Two');
    const trip = await ev(async h => { const before = where(h), file = JSON.parse(JSON.stringify({ hexStates: Object.fromEntries([[h, hexStates.get(h)]]) })); file.hexStates[h].orbitObjects['Gone World'] = [{ pos: 'future', extra: 1 }, null, 'x']; const st = file.hexStates[h];
      const keep = hexStates.get(h); hexStates.set(h, st); await openPaused(h); $('sv-obj-btn').click(); const text = $('sv-obj-list').textContent, n = SystemViewer.debugDisc().objects.length; SystemViewer.close(); const extra = hexStates.get(h).orbitObjects['Gone World'][0].extra; hexStates.set(h, keep); return { before, text, n, extra }; }, h);
    ok('odd records load', trip.n === 2 && trip.extra === 1 && /Not shown: no "Gone World"/.test(trip.text), trip);
    // Undo of another action keeps an object added after its snapshot
    await ev(() => saveHistoryState('Other action')); await put(h, c, 'Later'); await undo();
    ok('undo of another action keeps a new object', (await at(h)).includes('Later'), await at(h)); await redo();
    ok('and redo', (await at(h)).includes('Later'), await at(h)); await ev(() => { window.undoStack.length = 0; });

    // Edit System: swap two names, then delete a host
    const clickSE = l => ev(l => [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === l).click(), l);
    const openSE = async h => { await ev(h => { if (SystemViewer.isOpen()) SystemViewer.close(); SystemEditor.openEdit(h); }, h); await page.waitForSelector('#se-editor-panel'); await page.waitForTimeout(300); };
    const setName = (f, t) => ev(([f, t]) => { const i = [...document.querySelectorAll('#se-editor-panel input[type=text]')].find(i => i.value === f); if (!i) return false; i.value = t; i.dispatchEvent(new Event('change')); return true; }, [f, t]);
    const save = async () => { await clickSE('Save'); await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 20000 }); await page.waitForTimeout(300); };
    await openSE(h);
    const locked = await ev(async a => { $('sv-obj-btn').click(); const r = await add('Locked', a, 'L4'); return !r && /Close Edit System/.test($('sv-obj-error').textContent); }, a);
    ok('no object changes while Edit System is open', locked && !(await at(h)).includes('Locked'), '');
    await setName(a, 'TMP'); await setName(b, a); await setName('TMP', b); await setName(c, 'Renamed Rock'); await save();
    let w = JSON.parse(await at(h)); ok('swapped and renamed hosts keep their objects', w[b] == 'One' && w[a] == 'Two' && w['Renamed Rock'] == 'Later', w);
    await undo(); w = JSON.parse(await at(h)); ok('undo of that Save', w[a] == 'One' && w[b] == 'Two' && w[c] == 'Later', w);
    await openSE(h);
    const del = await ev(t => { let row = [...document.querySelectorAll('#se-editor-panel input[type=text]')].find(i => i.value === t); for (let i = 0; i < 7 && row; i++, row = row.parentElement) { const x = [...row.querySelectorAll('button')].find(b => /^(✕|×|🗑|Delete|−)$/.test(b.textContent.trim()) || /delete|remove/i.test(b.title || '')); if (x) { x.click(); return true; } } return false; }, a);
    await page.waitForTimeout(200); await ev(() => { const d = [...document.querySelectorAll('button')].find(x => x.offsetParent && /^(Delete All|Delete|Yes)$/.test(x.textContent.trim()) && !x.closest('#se-editor-panel') && !x.closest('#sv-objects')); if (d) d.click(); });
    await save(); w = JSON.parse(await at(h)); ok('deleting the host deletes its object only', del && !w[a] && w[b] == 'Two' && w[c] == 'Later', w);
    await undo(); w = JSON.parse(await at(h)); ok('undo brings it back', w[a] == 'One', w);

    // System Details: rename one body; and the system-name prefix rename
    const sd = await ev(([h, a]) => { const st = hexStates.get(h), body = st.mgtSystem.worlds.find(x => x.name === a); editingHexId = h; body.name = 'Typed Name'; OrbitObjects.bodyRenamed(h, st, a, 'Typed Name'); const one = where(h);
      OrbitObjects.bodyRenamed(h, st, 'Not A Host', 'Typed Name'); const stem = Object.keys(st.orbitObjects).find(k => / /.test(k)).split(' ')[0]; _propagateSystemName(st, stem, 'Zed'); return [one, where(h), worlds(h).map(x => x.name)]; }, [h, a]);
    ok('System Details renames', JSON.parse(sd[0])['Typed Name'] == 'One' && Object.keys(JSON.parse(sd[1])).every(k => sd[2].includes(k)) && sd[1].includes('Zed'), sd);

    // Regenerate: nothing pruned while systems stand; another edition drops them, undo restores
    const sweep = await ev(() => { let n = 0; for (const s of 'ABCDE') ids(s).slice(0, 25).forEach(h => unique(worlds(h)).filter(w => w.au > 0).forEach(w => { if (!OrbitObjects.list(hexStates.get(h)).some(o => o.host === w.name.trim())) { OrbitObjects.save(h, w.name, { name: 'S', kind: 'other', pos: 'L3' }); n++; } })); return [n, TerrainEdits.pruneOrphans()]; });
    ok('standing systems keep every object', sweep[0] > 200 && sweep[1] === 0, sweep);
    const g = await ev(() => ids('A')[5]), g0 = await at(g), other = await ev(() => ids('A')[6]), o0 = await at(other);
    const regen = fn => ev(async ([g, fn]) => { selectedHexes.clear(); selectedHexes.add(g); await window[fn](true); await new Promise(r => setTimeout(r, 1200)); }, [g, fn]);
    await regen('runCTBottomUpMacro'); const g1 = await at(g); await undo(); const g2 = await at(g);
    ok('regenerated as another edition: gone, others untouched, undo restores', g0 !== '{}' && g1 === '{}' && g2 === g0 && await at(other) === o0, [g0.length, g1, g2 === g0]);
    await regen('runMgT2EBottomUpMacro'); ok('same seed, same system: kept', await at(g) === g0, '');
  }
  const real = errs.filter(e => !/^DIALOG/.test(e));
  ok('no page errors', !real.length, real.join(' | ').slice(0, 400));
});
