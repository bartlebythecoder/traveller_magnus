// ---------------------------------------------------------------------------
// RIVER CLIMB CHECK - v0.21.0 flowing rivers, step E2 (Sean, 2026-12-07).
//
// Measures how far rivers CLIMB on a regional sheet's kept heights (f.elev),
// and how far lakes stand above the land beside them. Field versions 1-3 keep
// the unfilled land with only a shallow cut along each river, so a river routed
// across a drained hollow starts on its floor and climbs out over its rim
// (manifest §0.0.D, "Flowing rivers"). Version 4 (E3-E4) must bring both
// numbers to zero; this is the baseline it is measured against.
//
// WHAT COUNTS AS A RIVER: exactly what TerrainRivers.linesFromField draws -
// cells at or above their water level (the sea, or a lake's own surface) with
// flow >= max(60, 0.6% of the sheet's cells), each head traced down `flowDown`
// until it reaches water or leaves the sheet, lines of fewer than 4 cells
// dropped. Heights are read cell by cell, before the line is smoothed.
//
// PER SHEET:
//   rivers       traced lines (one per head; a shared trunk is in every line
//                that runs down it, as on the map)
//   climbing     lines with any rise of more than TOL metres between steps
//   climbPerLine sum over lines of every rise on that line (trunks counted
//                once per line that uses them)
//   climbUnique  sum of every rise over the channel network, each step once
//   worstGorge   the deepest cut one line would need for its bed never to
//                rise: max over the line of (height - lowest height upstream)
//   channelKm    length of the channel network (each step once)
//   raisedLakes  lakes with a non-lake LAND neighbour lower than the lake's
//                surface by more than TOL, and the worst such excess
//   lakeKm2      area under lakes
//   closed       closed basins made outlets (field version 4; blank below it)
//
// SHEETS: the exporter's own (960 x 640, the sheet setup and seed
// ExportCore.renderRegionalSheet uses), built with TerrainField.buildRegional
// and the same options TerrainFrame.renderSheet passes; no plate is drawn.
//   --targets places    (default) every place on every body that has one
//   --targets baseline  regional_baseline.js's bodies (every wet temperate
//                       world plus two of every other type), derived sites 1-2
//   --targets sites     every renderable body, derived sites 1..--sites N
//                       (default 5); use with --hex
//   --hex ID            only bodies in this hex (repeatable)
//
// Run from the repo root (Playwright, --disable-gpu):
//   node utilities/river_climb_check.js [--map FILE] [--fv N] [--targets T]
//        [--hex ID] [--out FILE.json] [--expect-zero]
//   --map   default sectors/solo_6_2026_11_15.json
//   --fv    force window.terrainFieldVersion after loading (the harness rule)
//   --expect-zero  exit 1 unless every sheet has zero climb and no raised lake
//                  (the E4 gate; meaningless before version 4 exists)
//   --compare F    show each sheet's change against an earlier --out file
//                  (river km lost, climb, lakes), matched by hex, body, sheet
//   --self-test    no browser: hand-built fields prove the measure reads zero
//                  on a falling river and exactly a planted rise or raised lake
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');

// Heights are Float32 metres reaching five figures (step ~0.001 m there), so
// anything under a centimetre is rounding, not climb.
const TOL = 0.01;

function args() {
    const a = process.argv.slice(2), o = { hex: [] };
    for (let i = 0; i < a.length; i++) {
        const k = a[i];
        if (k === '--map') o.map = a[++i];
        else if (k === '--fv') o.fv = +a[++i];
        else if (k === '--targets') o.targets = a[++i];
        else if (k === '--hex') o.hex.push(a[++i]);
        else if (k === '--out') o.out = a[++i];
        else if (k === '--sites') o.sites = +a[++i];
        else if (k === '--compare') o.compare = a[++i];
        else if (k === '--expect-zero') o.expectZero = true;
        else throw new Error('unknown argument ' + k);
    }
    o.map = path.resolve(REPO, o.map || 'sectors/solo_6_2026_11_15.json');
    o.targets = o.targets || 'places';
    return o;
}

// Runs in the page. Pure function of one regional field: the measure itself,
// kept separate so E3/E4 checks can reuse it unchanged.
function measureField(f, seaLevelM, TOL) {
    const W = f.W, H = f.H, N = W * H;
    const elev = f.elev, flow = f.flow, down = f.flowDown, lake = f.lakeLevel;
    const out = { rivers: 0, climbing: 0, climbPerLine: 0, climbUnique: 0, worstGorge: 0,
                  channelKm: 0, climbKm: 0, raisedLakes: 0, worstLakeExcess: 0, lakeKm2: 0 };
    if (!flow || !down) return out;
    const waterM = i => (lake && lake[i] > 0) ? lake[i] : seaLevelM;
    // TerrainRivers.linesFromField's own channel rule (no minShare override).
    const minFlow = Math.max(60, N * 0.006);
    const isCh = new Uint8Array(N), hasUp = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (elev[i] >= waterM(i) && flow[i] >= minFlow) isCh[i] = 1;
    for (let i = 0; i < N; i++) {
        if (!isCh[i]) continue;
        const d = down[i];
        if (d >= 0 && isCh[d]) hasUp[d] = 1;
    }
    const kmPerPx = f.metresPerPx / 1000;
    const stepKm = (a, b) => {
        const ax = a % W, bx = b % W;
        return (ax !== bx && ((a / W) | 0) !== ((b / W) | 0)) ? kmPerPx * Math.SQRT2 : kmPerPx;
    };
    // Unique channel steps: every channel cell whose downstream is land.
    for (let i = 0; i < N; i++) {
        if (!isCh[i]) continue;
        const d = down[i];
        if (d < 0 || elev[d] < waterM(d)) continue;
        out.channelKm += stepKm(i, d);
        const rise = elev[d] - elev[i];
        if (rise > TOL) { out.climbUnique += rise; out.climbKm += stepKm(i, d); }
    }
    // Lines, traced head to outlet exactly as the map traces them.
    for (let i = 0; i < N; i++) {
        if (!isCh[i] || hasUp[i]) continue;
        const cells = [];
        let cur = i, guard = 0;
        const onPath = new Set();
        while (cur >= 0 && guard++ < N) {
            if (onPath.has(cur)) break;
            onPath.add(cur);
            if (elev[cur] < waterM(cur)) break;
            cells.push(cur);
            cur = down[cur];
        }
        if (cells.length < 4) continue;
        out.rivers++;
        let climb = 0, lowest = elev[cells[0]], gorge = 0;
        for (let k = 1; k < cells.length; k++) {
            const h = elev[cells[k]];
            const rise = h - elev[cells[k - 1]];
            if (rise > TOL) climb += rise;
            if (h < lowest) lowest = h;
            if (h - lowest > gorge) gorge = h - lowest;
        }
        if (climb > 0) out.climbing++;
        out.climbPerLine += climb;
        if (gorge > out.worstGorge) out.worstGorge = gorge;
    }
    // Raised lakes: a lake whose surface stands above a land cell beside it.
    if (lake) {
        for (let i = 0; i < N; i++) if (lake[i] > 0) out.lakeKm2 += kmPerPx * kmPerPx;
        const id = new Int32Array(N).fill(-1), stack = [];
        for (let s = 0; s < N; s++) {
            if (!(lake[s] > 0) || id[s] >= 0) continue;
            let excess = 0;
            id[s] = s; stack.length = 0; stack.push(s);
            while (stack.length) {
                const i = stack.pop();
                const y = (i / W) | 0, x = i - y * W;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dy) continue;
                    const nx = x + dx, ny = y + dy;
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                    const j = ny * W + nx;
                    if (lake[j] > 0) { if (id[j] < 0) { id[j] = s; stack.push(j); } continue; }
                    if (elev[j] < seaLevelM) continue;          // sea beside a lake: not land
                    const e = lake[i] - elev[j];
                    if (e > excess) excess = e;
                }
            }
            if (excess > TOL) {
                out.raisedLakes++;
                if (excess > out.worstLakeExcess) out.worstLakeExcess = excess;
            }
        }
    }
    return out;
}

// Runs in the page: the sheets to measure, as { hexId, body, label, rd, seed, lat, lon }.
function pickSheets(opts) {
    const want = new Set(opts.hex || []);
    const bodies = [];
    for (const hexId of [...hexStates.keys()].sort()) {
        if (want.size && !want.has(hexId)) continue;
        const st = hexStates.get(hexId);
        if (!st || st.type !== 'SYSTEM_PRESENT') continue;
        const n = SystemViewer.normalizeSystem(st);
        if (!n) continue;
        (n.worlds || []).forEach((w, wi) => {
            [[w, 'w' + wi]].concat((w.moons || []).map((m, mi) => [m, 'w' + wi + '-m' + mi]))
                .forEach(([b, fb]) => {
                    if (!ExportCore.canRenderImage(b)) return;
                    const rd = ExportCore.rendererData(b);
                    bodies.push({ hexId, b, fb, rd, name: b.name,
                                  hyd: +rd.hydrographics, K: rd.temperatureK,
                                  type: TerrainRender.worldTypeOf(rd) });
                });
        });
    }
    const sheets = [];
    if (opts.targets === 'places') {
        for (const x of bodies) {
            for (const p of ExportCore.exportPlacesFor(x.hexId, x.name, true)) {
                sheets.push({ x, label: p.name || p.label || p.id || '?', lat: p.lat, lon: p.lon });
            }
        }
    } else if (opts.targets === 'sites') {
        for (const x of bodies) {
            const seed = PlanetRenderer.imageSeed(x.hexId, x.b, x.fb);
            const S = TerrainFrame.sheetSetup(x.rd, seed, masterSeed);
            const sites = TerrainField.findSites(S.ctx, S.seaLevel, 5, {
                worldData: x.rd, planetReliefM: S.planetReliefM, localReliefM: S.localReliefM });
            sites.slice(0, opts.sites || 5).forEach((s, k) => sheets.push({ x, label: 'site ' + (k + 1), lat: s.lat, lon: s.lon }));
        }
    } else {
        // regional_baseline.js's pick: wet temperate worlds, plus two of every other type.
        const pick = bodies.filter(b => b.hyd >= 5 && b.K >= 270 && b.K <= 305);
        const seen = {};
        for (const b of bodies) {
            if (pick.includes(b)) continue;
            seen[b.type] = (seen[b.type] || 0) + 1;
            if (seen[b.type] <= 2) pick.push(b);
        }
        for (const x of pick) {
            const seed = PlanetRenderer.imageSeed(x.hexId, x.b, x.fb);
            const S = TerrainFrame.sheetSetup(x.rd, seed, masterSeed);
            const sites = TerrainField.findSites(S.ctx, S.seaLevel, 5, {
                worldData: x.rd, planetReliefM: S.planetReliefM, localReliefM: S.localReliefM });
            sites.slice(0, 2).forEach((s, k) => sheets.push({ x, label: 'site ' + (k + 1), lat: s.lat, lon: s.lon }));
        }
    }
    return sheets;
}

// Hand-built fields with known answers. A 40 x 12 sheet whose middle row is
// one river running west to the sea at x = 0; every other cell drains into it.
function selfTest() {
    const W = 40, H = 12, N = W * H, sea = 0;
    const make = () => {
        const elev = new Float32Array(N), flow = new Float32Array(N), down = new Int32Array(N).fill(-1);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const i = y * W + x;
            elev[i] = x === 0 ? -10 : 100 + x * 10 + Math.abs(y - 6) * 50;   // falls west and toward row 6
            if (x > 0) down[i] = y === 6 ? i - 1 : (y < 6 ? i + W : i - W);
        }
        // Accumulate: every cell 1, routed down.
        flow.fill(1);
        const order = [...Array(N).keys()].sort((a, b) => elev[b] - elev[a]);
        for (const i of order) if (down[i] >= 0) flow[down[i]] += flow[i];
        return { W, H, elev, flow, flowDown: down, lakeLevel: new Float32Array(N), metresPerPx: 1000 };
    };
    const res = [];
    const ok = (label, pass, detail) => res.push({ label, pass, detail });
    let f = make(), m = measureField(f, sea, TOL);
    ok('a river that falls all the way reads zero climb and one line',
       m.rivers === 1 && m.climbing === 0 && m.climbUnique === 0 && m.worstGorge === 0 && m.raisedLakes === 0, m);
    f = make(); f.elev[6 * W + 20] = f.elev[6 * W + 21] + 5;      // a 5 m step up, heading downstream
    m = measureField(f, sea, TOL);
    ok('a planted 5 m rise reads 5 m of climb on one line, gorge 5 m',
       m.climbing === 1 && Math.abs(m.climbUnique - 5) < 1e-3 && Math.abs(m.climbPerLine - 5) < 1e-3
       && Math.abs(m.worstGorge - 5) < 1e-3, m);
    f = make(); f.elev[6 * W + 20] = f.elev[6 * W + 21] + 0.005;  // under the tolerance
    m = measureField(f, sea, TOL);
    ok('a 5 mm rise (float rounding) is not counted', m.climbing === 0 && m.climbUnique === 0, m);
    // A one-cell lake in a hollow off the river: its surface at the lowest
    // neighbour (so no shore is below it), then one shore cell dropped 10 m.
    f = make(); const L = 2 * W + 30;
    let level = Infinity;
    for (const d of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) level = Math.min(level, f.elev[L + d]);
    f.elev[L] = level - 5; f.lakeLevel[L] = level;
    m = measureField(f, sea, TOL);
    ok('a lake level with its lowest shore reads no raised lake', m.raisedLakes === 0, m);
    f.elev[L + 1] = level - 10;
    m = measureField(f, sea, TOL);
    ok('a lake 10 m above a land cell beside it reads one raised lake, 10 m',
       m.raisedLakes === 1 && Math.abs(m.worstLakeExcess - 10) < 1e-3, m);
    let fails = 0;
    for (const r of res) { if (!r.pass) fails++;
        console.log((r.pass ? 'PASS ' : 'FAIL ') + r.label + (r.pass ? '' : '  ' + JSON.stringify(r.detail))); }
    console.log(`${res.length - fails}/${res.length} passed`);
    return fails;
}

// Run only from the command line; `require` just gets the measure.
if (require.main === module && process.argv.includes('--self-test')) process.exit(selfTest() ? 1 : 0);
else if (require.main === module) (async () => {
    const o = args();
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined');
    await page.setInputFiles('#file-load-map', o.map);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(1500);
    const loadedFv = await page.evaluate(() => window.terrainFieldVersion);
    if (o.fv != null) await page.evaluate(v => { window.terrainFieldVersion = v; }, o.fv);
    const fv = await page.evaluate(() => window.terrainFieldVersion);

    await page.evaluate(([m, p]) => {
        window.__measureField = eval('(' + m + ')');
        window.__pickSheets = eval('(' + p + ')');
    }, [measureField.toString(), pickSheets.toString()]);
    const n = await page.evaluate(opts => { window.__sheets = window.__pickSheets(opts); return window.__sheets.length; },
                                  { targets: o.targets, hex: o.hex, sites: o.sites });
    console.log(`map ${path.basename(o.map)}  loaded v${loadedFv}  measuring v${fv}  ${o.targets}: ${n} sheets`);

    const rows = [];
    const t0 = Date.now();
    for (let k = 0; k < n; k++) {
        const r = await page.evaluate(([k, TOL]) => {
            const s = window.__sheets[k], x = s.x;
            const seed = PlanetRenderer.imageSeed(x.hexId, x.b, x.fb);
            const S = TerrainFrame.sheetSetup(x.rd, seed, masterSeed);
            const W = 960, H = 640;
            // A T5 Tz sheet on the Baked or Frozen side draws no rivers
            // (TerrainFrame.renderSheet turns hydrology off there).
            let hydro = (window.terrainFieldVersion || 1) >= 2 && S.hydro >= 1;
            const tzType = TerrainRender.worldTypeAt ? TerrainRender.worldTypeAt(x.rd, s.lat, s.lon) : S.worldType;
            if (tzType !== S.worldType && TerrainRender.tzSplit(x.rd)) hydro = false;
            const base = { hexId: x.hexId, body: x.name, label: s.label, hyd: x.hyd, type: S.worldType, hydro };
            if (!hydro) return base;
            const t = performance.now();
            const f = TerrainField.buildRegional({
                ctx: S.ctx, latDeg: s.lat, lonDeg: s.lon, widthKm: S.widthKm,
                planetRadiusKm: S.planetRadiusKm, W, H,
                localReliefM: S.localReliefM, planetReliefM: S.planetReliefM,
                seaLevel: S.seaLevel, landformKm: S.landformKm,
                erosionIterations: Math.round(W * H * 0.18), hydrology: true,
            });
            const m = window.__measureField(f, S.planetReliefM * S.seaLevel, TOL);
            return Object.assign(base, m, { closed: f.closedBasins, ms: Math.round(performance.now() - t) });
        }, [k, TOL]);
        rows.push(r);
        process.stdout.write(r.hydro ? (r.climbing ? '+' : '.') : '-');
    }
    console.log(`  (${Math.round((Date.now() - t0) / 1000)} s)`);

    const fmt = (v, d = 0) => (v == null ? '' : v.toFixed(d));
    const meas = rows.filter(r => r.hydro);
    console.log('\nhex        body                      sheet                  hyd rivers climb  climb(m)/line  unique(m)  gorge(m)  chan km  climb km  raised lakes (worst m)  lake km2 closed    ms');
    for (const r of meas) {
        console.log(`${r.hexId.padEnd(10)} ${String(r.body).slice(0, 25).padEnd(25)} ${String(r.label).slice(0, 22).padEnd(22)} ` +
            `${String(r.hyd).padStart(3)} ${String(r.rivers).padStart(6)} ${String(r.climbing).padStart(5)} ` +
            `${fmt(r.climbPerLine).padStart(14)} ${fmt(r.climbUnique).padStart(10)} ${fmt(r.worstGorge).padStart(9)} ` +
            `${fmt(r.channelKm, 1).padStart(8)} ${fmt(r.climbKm, 1).padStart(9)} ` +
            `${(r.raisedLakes + ' (' + fmt(r.worstLakeExcess) + ')').padStart(22)} ${fmt(r.lakeKm2, 1).padStart(9)} ` +
            `${(r.closed == null ? '' : String(r.closed)).padStart(6)} ${String(r.ms).padStart(5)}`);
    }
    const sum = k => meas.reduce((a, r) => a + r[k], 0);
    const tot = {
        sheets: rows.length, measured: meas.length, noHydrology: rows.length - meas.length,
        sheetsWithClimb: meas.filter(r => r.climbing > 0).length,
        rivers: sum('rivers'), climbing: sum('climbing'),
        climbPerLineM: Math.round(sum('climbPerLine')), climbUniqueM: Math.round(sum('climbUnique')),
        worstGorgeM: Math.round(Math.max(0, ...meas.map(r => r.worstGorge))),
        channelKm: Math.round(sum('channelKm')), climbKm: Math.round(sum('climbKm')),
        sheetsWithRaisedLakes: meas.filter(r => r.raisedLakes > 0).length,
        raisedLakes: sum('raisedLakes'),
        worstLakeExcessM: Math.round(Math.max(0, ...meas.map(r => r.worstLakeExcess))),
        lakeKm2: Math.round(sum('lakeKm2')),
        closedBasins: sum('closed'),
        meanFieldMs: meas.length ? Math.round(sum('ms') / meas.length) : 0,
    };
    console.log('\nTOTAL ' + JSON.stringify(tot));
    if (o.compare) {
        const prev = JSON.parse(fs.readFileSync(path.resolve(REPO, o.compare), 'utf8'));
        const key = r => r.hexId + '|' + r.body + '|' + r.label;
        const old = new Map(prev.sheets.filter(r => r.hydro).map(r => [key(r), r]));
        const pct = (a, b) => b ? (100 * (a - b) / b).toFixed(0) + '%' : '';
        console.log(`\nAGAINST ${path.basename(o.compare)} (v${prev.fv}): river km, climb (unique m), lakes km2`);
        let kmA = 0, kmB = 0, cA = 0, cB = 0, lA = 0, lB = 0, tA = 0, tB = 0, n = 0;
        for (const r of meas) {
            const p = old.get(key(r)); if (!p) continue;
            n++; kmA += p.channelKm; kmB += r.channelKm; cA += p.climbUnique; cB += r.climbUnique;
            lA += p.lakeKm2 || 0; lB += r.lakeKm2; tA += p.ms; tB += r.ms;
            console.log(`${r.hexId.padEnd(10)} ${String(r.body).slice(0, 22).padEnd(22)} ${String(r.label).slice(0, 7).padEnd(7)} hyd ${String(r.hyd).padStart(2)} ` +
                `km ${fmt(p.channelKm).padStart(5)} -> ${fmt(r.channelKm).padStart(5)} (${pct(r.channelKm, p.channelKm).padStart(5)})  ` +
                `climb ${fmt(p.climbUnique).padStart(7)} -> ${fmt(r.climbUnique).padStart(6)}  ` +
                `lakes ${fmt(p.lakeKm2 || 0, 1).padStart(6)} -> ${fmt(r.lakeKm2, 1).padStart(6)}  closed ${r.closed}`);
        }
        console.log(`ALL ${n} sheets: river km ${Math.round(kmA)} -> ${Math.round(kmB)} (${pct(kmB, kmA)}), ` +
            `climb ${Math.round(cA)} -> ${Math.round(cB)} m (${pct(cB, cA)}), lakes ${lA.toFixed(1)} -> ${lB.toFixed(1)} km2 (${pct(lB, lA)}), ` +
            `field time ${Math.round(tA / n)} -> ${Math.round(tB / n)} ms (${pct(tB, tA)})`);
    }
    if (errors.length) console.log('PAGE ERRORS', errors.slice(0, 3));
    if (o.out) fs.writeFileSync(path.resolve(REPO, o.out), JSON.stringify({ map: path.basename(o.map), loadedFv, fv,
        targets: o.targets, total: tot, sheets: rows }, null, 1));
    await browser.close();

    let fail = errors.length > 0;
    if (o.expectZero) {
        const bad = meas.filter(r => r.climbing > 0 || r.raisedLakes > 0);
        console.log(bad.length ? `FAIL ${bad.length} sheet(s) with climb or raised lakes` : 'PASS no climb, no raised lakes');
        if (bad.length) fail = true;
    }
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

module.exports = { measureField, TOL };
