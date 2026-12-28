'use strict';
// Objects on orbits in the exports (v0.24.0 item 7): a Referee export draws and lists them, a
// players' export at any level is byte-identical to one of a map that has none.
// Real exports of three systems. Usage (from the repo root), both at once, each well under a minute:
//   node utilities/orbit_objects_export_check.js html | obs   [folder of older modules to compare with]
// With a folder, an export of the same map WITHOUT objects must match those older js files byte for byte.
const fs = require('fs'), path = require('path');
const { run, OUT } = require('./v0220_harness.js');
const FMT = process.argv[2] === 'obs' ? 'obs' : 'html', OLD = process.argv[3];
const NAME = 'Eye | [[Spy]] <b>*7*</b>', NOTE = 'SECRET-NOTE a|b\\c [[x]]';
run(async H => {
  const { page, rec, errs } = H;
  const ok = (id, c, d) => rec(`${FMT}: ${id}`, c ? 'PASS' : 'FAIL', typeof d === 'string' ? d : JSON.stringify(d === undefined ? '' : d).slice(0, 500));
  const setUp = async () => {
    await H.load('sectors/solo_6_2026_11_15.json');
    return page.evaluate(() => {
      window.downloadBlob = content => { window.__zip = content; };
      const sys = k => SystemViewer.normalizeSystem(hexStates.get(k)), named = w => w.name && w.name.trim() && w.au > 0 && w.type !== 'Empty';
      const isBelt = w => /belt/i.test(w.type || '');
      const all = [...hexStates.keys()].filter(k => k.startsWith('18-A-') && sys(k));
      const a = all.find(k => { const l = sys(k).worlds.filter(named); return l.some(isBelt) && l.filter(w => !isBelt(w)).length > 1; });
      const keep = [a, ...all.filter(k => k !== a).slice(0, 2)];
      [...hexStates.keys()].forEach(k => { if (!keep.includes(k)) hexStates.delete(k); });
      const l = sys(a).worlds.filter(named);
      return { a, world: l.find(w => !isBelt(w)).name, belt: l.find(isBelt).name };
    });
  };
  const doExport = (player, images) => page.evaluate(async ([fmt, player, images]) => {
    window.__zip = null;
    await (fmt === 'html' ? HtmlExporter : ObsidianExporter).startExport(18, 'A',
      { includeImages: false, playerVersion: player, systemImages: images, useSubfolders: true, onError: e => { throw e; } });
    for (let i = 0; i < 200 && !window.__zip; i++) await new Promise(r => setTimeout(r, 50));
    const u = window.__zip, v = new DataView(u.buffer), out = {}; let p = 0;
    while (v.getUint32(p, true) === 0x04034b50) {
      const n = v.getUint32(p + 18, true), nl = v.getUint16(p + 26, true), name = new TextDecoder().decode(u.subarray(p + 30, p + 30 + nl)), d = u.subarray(p + 30 + nl, p + 30 + nl + n);
      let h = 2166136261; for (const x of d) h = Math.imul(h ^ x, 16777619) >>> 0;
      out[name] = { h: h + ':' + n, text: /\.(md|html)$/.test(name) ? new TextDecoder().decode(d) : '' }; p += 30 + nl + n;
    }
    return out;
  }, [FMT, player, images]);
  const changed = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !a[k] || !b[k] || a[k].h !== b[k].h);

  let S = await setUp();
  const hex = S.a.slice(5), level = l => page.evaluate(([a, l]) => { hexStates.get(a).disclosure = l; }, [S.a, l]);
  const LEVELS = ['c', 'd', 'g'];
  const players = async () => { const o = {}; for (const l of LEVELS) { await level(l); o[l] = await doExport(true, 'both'); } await page.evaluate(a => { delete hexStates.get(a).disclosure; }, S.a); return o; };
  const bareGm = await doExport(false, 'both'), bareNone = await doExport(false, 'none'), barePl = await players();
  ok('exports hold pages and orrery images', Object.keys(bareGm).some(k => /Orrery\.png$/.test(k)) && Object.values(bareGm).some(f => f.text), Object.keys(bareGm).length + ' files');
  ok('no objects: no heading', !Object.values(bareGm).some(f => /Objects on/.test(f.text)), '');

  await page.evaluate(([S, NAME, NOTE]) => {
    OrbitObjects.save(S.a, S.world, { name: NAME, kind: 'station', pos: 'L5', note: NOTE });
    OrbitObjects.save(S.a, S.belt, { name: 'Beltrock', kind: 'asteroid', pos: 'angle', angle: 40 });
    hexStates.get(S.a).orbitObjects['Gone World'] = [{ id: 'x', name: 'Lostling', kind: 'ship', pos: 'L4' }];
  }, [S, NAME, NOTE]);
  const gm = await doExport(false, 'both'), none = await doExport(false, 'none'), pl = await players();

  const ch = changed(bareGm, gm), want = FMT === 'html' ? 2 : 4;   // the orrery, and the page(s): system, plus the two hosts in Obsidian
  ok("Referee: only this system's pages and orrery change", ch.length === want && ch.every(k => k.includes(`(${hex})`)) && ch.filter(k => /\.png$/.test(k)).every(k => /Orrery\.png$/.test(k)), ch);
  ok('Referee, no system images: the pages still list them', changed(bareNone, none).length === want - 1, changed(bareNone, none));
  const page0 = Object.keys(gm).filter(k => ch.includes(k) && gm[k].text), sysPage = gm[page0.find(k => !k.includes(' - '))].text;
  if (FMT === 'html') {
    const r = await page.evaluate(t => { const d = new DOMParser().parseFromString(t, 'text/html'), s = [...d.querySelectorAll('section')].find(x => x.querySelector('h2') && x.querySelector('h2').textContent === 'Objects on Orbits');
      return { rows: [...s.querySelectorAll('tbody tr')].map(r => [...r.cells].map(c => c.textContent)), links: [...s.querySelectorAll('a')].every(a => d.getElementById(a.getAttribute('href').slice(1))), nav: !!d.querySelector(`nav a[href="#${s.id}"]`),
        own: [...d.querySelectorAll('h3')].filter(h => h.textContent === 'Objects on This Orbit').length }; }, sysPage);
    const eye = r.rows.find(x => x[0] === NAME);
    ok('system section, free text escaped, links and contents work', r.rows.length === 2 && eye && eye[1] === 'Station' && /^L5/.test(eye[2]) && eye[3] === S.world && eye[4] === NOTE && r.links && r.nav, r);
    ok('each host section lists its own', r.own === 2, r.own);
  } else {
    const rows = t => t.split('\n').filter(l => /Beltrock|Eye/.test(l)), cells = l => l.split(/(?<!\\)\|/).length - 2;
    const r = rows(sysPage), eye = r.find(l => /Eye/.test(l));
    ok('system table: one row each, free text escaped, host linked', r.length === 2 && r.every(l => cells(l) === 5) && eye.includes('Eye \\| \\[\\[Spy\\]\\] \\<b\\>\\*7\\*') && eye.includes(`- ${S.world} (${hex})]]`), r);
    const own = page0.filter(k => k.includes(' - ')).map(k => rows(gm[k].text));
    ok('each host page lists its own', own.length === 2 && own.every(l => l.length === 1), own);
  }
  ok('an object whose world is gone is not listed', !Object.values(gm).some(f => f.text.includes('Lostling')), '');
  LEVELS.forEach(l => ok(`players' export at level ${l} is unchanged`, !changed(barePl[l], pl[l]).length && Object.keys(pl[l]).length > 3, changed(barePl[l], pl[l])));

  if (OLD) {
    const js = fs.readdirSync(OLD).filter(f => f.endsWith('.js'));
    for (const f of js) await page.route(`**/js/${f}*`, r => r.fulfill({ body: fs.readFileSync(path.join(OLD, f)), contentType: 'application/javascript; charset=utf-8' }));
    await page.reload({ waitUntil: 'networkidle' });
    S = await setUp();
    const wasOld = await page.evaluate(() => !ExportCore.orbitObjectBlocks);
    const o = await doExport(false, 'both'), p = await players();
    ok('without objects: same bytes as the older modules', wasOld && !changed(o, bareGm).length && LEVELS.every(l => !changed(p[l], barePl[l]).length), [wasOld, changed(o, bareGm)]);
  }
  const real = errs.filter(e => !/^DIALOG/.test(e));
  ok('no page errors', !real.length, real.join(' | ').slice(0, 300));
});
