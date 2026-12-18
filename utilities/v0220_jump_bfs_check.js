// v0.22.0 test-plan check: C.2.1-C.2.10 jump counts vs an independent BFS; C.2.9 long detour on a >15,000-hex map (#10).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_jump_bfs_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    // Independent oracle: plain BFS over visible systems using core getHexDistance.
    window.__oracle = (origin, dist, j) => {
      const vis = id => { const st = hexStates.get(id); if (!st || st.type !== 'SYSTEM_PRESENT') return false; if (!window.filterSuspended && st.isHiddenByFilter) return false;
        if (hideNoPlanetSystems) { const d = st.rttData || st.t5Data || st.mgt2eData || st.ctData; if ((d && d.isStellarOnly) || (st.aowSystem && !st.aowSystem.mainworld)) return false; } return true; };
      const sys = []; for (const id of hexStates.keys()) if (vis(id)) { const c = getHexCoords(id); sys.push({ id, q: c.q, r: c.r }); }
      const o = getHexCoords(origin);
      const jumps = new Map([[origin, 0]]); const q = [{ q: o.q, r: o.r, j: 0 }];
      while (q.length) { const cur = q.shift();
        for (const s of sys) { if (jumps.has(s.id)) continue; if (getHexDistance(cur.q, cur.r, s.q, s.r) <= j) { jumps.set(s.id, cur.j + 1); q.push({ q: s.q, r: s.r, j: cur.j + 1 }); } } }
      const inCluster = sys.filter(s => getHexDistance(o.q, o.r, s.q, s.r) <= dist && s.id !== origin);
      return { list: inCluster.map(s => [s.id, jumps.has(s.id) ? jumps.get(s.id) : null]).sort(), jumps, sys, o };
    };
  });
  // C.2.1-2.5: compare against oracle for many origins
  const cmp = await ev(() => {
    const ids = [...hexStates.keys()];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out = { runs: 0, mismatch: [], clusterSize: [] , ms: [] };
    const combos = [[4, 2], [6, 1], [12, 3], [3, 4], [8, 2], [12, 1], [5, 6]];
    for (let k = 0; k < 28; k++) {
      const origin = ids[Math.floor(rnd() * ids.length)]; const [d, j] = combos[k % combos.length];
      const t0 = performance.now(); const data = JumpMap.computeJumpData(origin, d, j); out.ms.push(Math.round(performance.now() - t0));
      const orc = __oracle(origin, d, j);
      const mine = data.worlds.map(w => [w.hexId, w.jumps]).sort();
      const a = JSON.stringify(mine), b = JSON.stringify(orc.list);
      out.runs++;
      if (a !== b) out.mismatch.push({ origin, d, j, got: mine.length, exp: orc.list.length, firstDiff: mine.find((x, i) => JSON.stringify(x) !== JSON.stringify(orc.list[i])) });
      // cluster count vs hexagon formula (inside map)
      const full = 3 * d * (d + 1) + 1; out.clusterSize.push(data.clusterHexes.length === full ? 'full' : `${data.clusterHexes.length}/${full}@${origin}`);
      // distance per hex vs getHexDistance
      for (const h of data.clusterHexes) { const c = getHexCoords(h.hexId); if (getHexDistance(orc.o.q, orc.o.r, c.q, c.r) !== h.dist) { out.mismatch.push({ distBad: h.hexId, origin }); break; } }
    }
    out.partial = out.clusterSize.filter(x => x !== 'full');
    delete out.clusterSize;
    return out;
  });
  rec('C.2.1-2.5 vs oracle', cmp.mismatch.length ? 'FAIL' : 'PASS', JSON.stringify(cmp).slice(0, 900));

  // C.2.10 shells for blank hexes: brute force
  const sh = await ev(() => {
    const origin = '18-J-1226'; const d = 6, j = 2;
    const data = JumpMap.computeJumpData(origin, d, j); const orc = __oracle(origin, d, j);
    let bad = [];
    for (const h of data.clusterHexes) { if (h.isSystem || h.hexId === origin) continue;
      const c = getHexCoords(h.hexId); let best = Infinity;
      if (getHexDistance(orc.o.q, orc.o.r, c.q, c.r) <= j) best = 1;
      for (const s of orc.sys) { const sj = orc.jumps.get(s.id); if (sj == null) continue; if (getHexDistance(s.q, s.r, c.q, c.r) <= j && sj + 1 < best) best = sj + 1; }
      const exp = Number.isFinite(best) ? best : null; const got = data.shellMap.get(h.hexId);
      if (exp !== got) bad.push([h.hexId, got, exp]); }
    return { n: data.clusterHexes.length, bad: bad.slice(0, 6), nbad: bad.length };
  });
  rec('C.2.10 blank-hex shells', sh.nbad ? 'FAIL' : 'PASS', JSON.stringify(sh));

  // C.2.6 filter hides a stepping stone / C.2.7 stellar-only
  const fl = await ev(() => {
    // find origin + target where target reachable in >=2 jumps, and hide the first stone
    const ids = [...hexStates.keys()].filter(id => hexStates.get(id).type === 'SYSTEM_PRESENT');
    for (const origin of ids) {
      const data = JumpMap.computeJumpData(origin, 6, 1);
      const t = data.worlds.find(w => w.jumps === 2); if (!t) continue;
      const stones = data.worlds.filter(w => w.jumps === 1);
      stones.forEach(s => hexStates.get(s.hexId).isHiddenByFilter = true);
      const d2 = JumpMap.computeJumpData(origin, 6, 1);
      const t2 = d2.worlds.find(w => w.hexId === t.hexId);
      window.filterSuspended = true; const d3 = JumpMap.computeJumpData(origin, 6, 1); window.filterSuspended = false;
      stones.forEach(s => delete hexStates.get(s.hexId).isHiddenByFilter);
      return { origin, target: t.hexId, before: t.jumps, stonesHidden: stones.length, afterFilter: t2 ? t2.jumps : 'not listed', worldsBefore: data.worlds.length, worldsAfter: d2.worlds.length, suspended: (d3.worlds.find(w => w.hexId === t.hexId) || {}).jumps };
    }
  });
  rec('C.2.6 filter vs stones', 'INFO', JSON.stringify(fl));
  const so = await ev(() => {
    let n = 0, ex = null;
    for (const [id, st] of hexStates) { if (st.type !== 'SYSTEM_PRESENT') continue; const d = st.rttData || st.t5Data || st.mgt2eData || st.ctData; if (d && d.isStellarOnly) { n++; ex = ex || id; } }
    if (!ex) return { stellarOnly: 0 };
    const a = JumpMap.computeJumpData(ex, 3, 2); hideNoPlanetSystems = false; const b = JumpMap.computeJumpData(ex, 3, 2); hideNoPlanetSystems = true;
    return { stellarOnly: n, ex, originIsSystemWhenHidden: a.origin.isSystem, originTitle: a.origin.name, worldsHidden: a.worlds.length, worldsShown: b.worlds.length };
  });
  rec('C.2.7 stellar-only', 'INFO', JSON.stringify(so));

  // C.2.8 edges
  const ed = await ev(() => {
    const out = {};
    for (const [lab, q, r] of [['corner', 0, 0], ['right edge', gridWidth * 32 - 1, 20], ['bottom', 50, gridHeight * 40 - 1]]) {
      const id = getHexId(q, r); try { const d = JumpMap.computeJumpData(id, 5, 2); out[lab] = id + ' cluster ' + d.clusterHexes.length; } catch (e) { out[lab] = 'THROW ' + e; }
    }
    out.grid = gridWidth + 'x' + gridHeight; out.loadedSectors = [...new Set([...hexStates.keys()].map(k => k.split('-')[0]))].join(',');
    return out;
  });
  rec('C.2.8 edges', /THROW/.test(JSON.stringify(ed)) ? 'FAIL' : 'PASS', JSON.stringify(ed));

  // C.2.9 >15,000-hex cap: synthetic detour corridor
  const cap = await ev(() => {
    const save = new Map(hexStates); hexStates.clear();
    const toId = (x, z) => { const q = x, r = z + ((x - (x & 1)) >> 1); return getHexId(q, r); };
    const oq = 60, orr = 60; const ox = oq, oz = orr - ((oq - (oq & 1)) >> 1);
    const put = (x, z, name) => { const id = toId(x, z); hexStates.set(id, { type: 'SYSTEM_PRESENT', mgt2eData: { name, uwp: 'A000000-0' } }); return id; };
    const origin = put(ox, oz, 'Origin');
    // target 4 parsecs away along +z axis
    const target = put(ox, oz + 4, 'Target');
    // detour chain: go out along -x (left) 40 hexes in steps of 2, then across, then back
    let x = ox, z = oz, n = 0;
    for (let i = 0; i < 20; i++) { x -= 2; z += 1; put(x, z, 'c' + n++); }   // drift (dist grows)
    for (let i = 0; i < 2; i++) { z += 2; put(x, z, 'c' + n++); }
    for (let i = 0; i < 20; i++) { x += 2; z -= 1; put(x, z, 'c' + n++); }
    const r1 = JumpMap.computeJumpData(origin, 5, 2);
    const t1 = r1.worlds.find(w => w.hexId === target);
    // pad to >15000 entries with EMPTY hexes far away
    let k = 0; for (let q = 120; q < 224 && hexStates.size <= 15050; q++) for (let r = 0; r < 160 && hexStates.size <= 15050; r++) { const id = getHexId(q, r); if (id && !hexStates.has(id)) hexStates.set(id, { type: 'EMPTY' }); }
    const r2 = JumpMap.computeJumpData(origin, 5, 2);
    const t2 = r2.worlds.find(w => w.hexId === target);
    const maxOut = Math.max(...[...hexStates.keys()].filter(id => hexStates.get(id).type === 'SYSTEM_PRESENT').map(id => { const c = getHexCoords(id), o = getHexCoords(origin); return getHexDistance(o.q, o.r, c.q, c.r); }));
    hexStates.clear(); save.forEach((v, k) => hexStates.set(k, v));
    return { chain: n, farthestStone: maxOut, size2: 15050, smallMap: t1 ? t1.jumps : 'unreachable', bigMap: t2 ? t2.jumps : 'unreachable' };
  });
  rec('C.2.9 15k cap', cap.smallMap === cap.bigMap ? 'PASS' : 'FAIL', JSON.stringify(cap));
  rec('C.2 errors', errs.length ? 'FAIL' : 'PASS', errs.join(' | ').slice(0, 300));
});
