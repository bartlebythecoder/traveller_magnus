// ---------------------------------------------------------------------------
// LAKES HELD BY THEIR SHORES - v0.19.0.2 step 4.
//
// On field version 2, _hydrology() (terrain_field.js) sets each lake's level
// and THEN incises the land round it, so a lake can end up standing above its
// own rim (SS6 Navigator's issue #6). Version 3 re-levels each lake to its
// lowest rim cell afterwards. This builds real 960 x 640 sheets with hydrology
// - the panel's own size and parameters - at derived sites 1 and 2 of every
// wet body in the regional baseline, on versions 2 and 3, and measures:
//   * lake cells with a non-lake neighbour BELOW the lake surface (a sea
//     neighbour counts at sea level), and the worst excess in metres
//   * lake cover as a share of land
// Version 3 must have none, and must keep at least 80% of version 2's lake
// cover (it holds the shores rather than draining the lakes). Version 2 is
// expected to have some: that is the bug, and it proves the check can fail.
// Also run utilities/lake_calibration.html?fv=3 (the Earth 2% gate).
//
// Run from the repo root:  node utilities/field_lakes_check.js
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { boot, HELPERS } = require('./regional_baseline.js');

const BASE_MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const BASE_HASHES = path.join(REPO, 'utilities', 'regional_v2_baseline_hashes.json');

const MEASURE = function ({ hexId, name, mw, fv }) {
    const inp = window.__rb.bodyInputs(hexId, name, mw);
    window.terrainFieldVersion = fv;
    const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
    if (S.hydro < 1) return null;
    const out = [];
    for (const site of TerrainField.findSites(S.ctx, S.seaLevel, 2, {
            worldData: inp.worldData, planetReliefM: S.planetReliefM, localReliefM: S.localReliefM })) {
        const W = 960, H = 640;
        const f = TerrainField.buildRegional({
            ctx: S.ctx, latDeg: site.lat, lonDeg: site.lon, widthKm: S.widthKm,
            planetRadiusKm: S.planetRadiusKm, W, H,
            localReliefM: S.localReliefM, planetReliefM: S.planetReliefM,
            seaLevel: S.seaLevel, landformKm: S.landformKm,
            erosionIterations: Math.round(W * H * 0.18), hydrology: true,
        });
        const L = f.lakeLevel, E = f.elev, seaM = S.planetReliefM * S.seaLevel;
        let lakeCells = 0, landCells = 0, above = 0, worst = 0;
        const badLakes = new Set();
        for (let i = 0; i < W * H; i++) {
            if (E[i] >= seaM) landCells++;
            if (!(L[i] > 0)) continue;
            lakeCells++;
            const y = (i / W) | 0, x = i - y * W;
            let lo = Infinity;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                const j = ny * W + nx;
                if (L[j] > 0) continue;
                const rim = E[j] < seaM ? seaM : E[j];
                if (rim < lo) lo = rim;
            }
            if (lo < L[i]) {
                above++;
                if (L[i] - lo > worst) worst = L[i] - lo;
                badLakes.add(L[i]);        // one surface level per lake
            }
        }
        out.push({ lakeCells, landCells, above, worst, lakesAbove: badLakes.size });
    }
    window.terrainFieldVersion = 2;
    return out;
};

(async () => {
    const { browser, page } = await boot();
    await page.evaluate(HELPERS);
    await page.setInputFiles('#file-load-map', BASE_MAP);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    await page.waitForTimeout(1000);
    const keys = Object.keys(JSON.parse(fs.readFileSync(BASE_HASHES, 'utf8')).bodies);
    const bodies = await page.evaluate(keys => {
        const all = window.__rb.allBodies();
        return keys.map(k => all.find(b => (b.hexId + ' ' + b.name) === k));
    }, keys);

    const tot = { 2: { sheets: 0, lake: 0, land: 0, above: 0, worst: 0, lakesAbove: 0, sheetsBad: 0 },
                  3: { sheets: 0, lake: 0, land: 0, above: 0, worst: 0, lakesAbove: 0, sheetsBad: 0 } };
    for (const b of bodies) {
        for (const fv of [2, 3]) {
            const r = await page.evaluate(MEASURE, { hexId: b.hexId, name: b.name, mw: b.mw, fv });
            if (!r) continue;
            for (const s of r) {
                const t = tot[fv];
                t.sheets++; t.lake += s.lakeCells; t.land += s.landCells; t.above += s.above;
                t.lakesAbove += s.lakesAbove; if (s.above) t.sheetsBad++;
                if (s.worst > t.worst) t.worst = s.worst;
            }
        }
        process.stdout.write('.');
    }
    console.log('');
    for (const fv of [2, 3]) {
        const t = tot[fv];
        console.log(`  v${fv}: ${t.sheets} sheets; lakes ${(100 * t.lake / t.land).toFixed(2)}% of land; ` +
            `${t.lakesAbove} lakes on ${t.sheetsBad} sheets stand above their rim ` +
            `(${t.above} shore cells, worst ${t.worst.toFixed(1)} m)`);
    }
    const results = [
        ['v3: no lake stands above its rim', tot[3].above === 0],
        ['v2: lakes above their rim still exist (the bug v2 keeps)', tot[2].above > 0],
        // Holding the shores keeps the lakes (Sean, 2026-11-26). Lowering them
        // to the cut rim instead drained two thirds of lake area; this fails if
        // anything does that again.
        [`v3 keeps its lakes: cover at least 80% of v2's`,
            tot[3].lake / tot[3].land >= 0.8 * (tot[2].lake / tot[2].land)],
        ['no page errors', page._errors.length === 0],
    ];
    await browser.close();
    let fails = 0;
    for (const [l, ok] of results) { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + l); }
    console.log(`${results.length - fails}/${results.length} passed`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
