// ---------------------------------------------------------------------------
// FIELD VERSION 3 CHECK - v0.19.0.2 step 3: the regional field is the globe.
//
// On field version 3 the regional sheet's planetary height must EQUAL the
// world image's at every point, because both now call one shared function
// (TerrainTectonics.continentHeight) with the same seed. This compares
//   TerrainField.remapHeight(TerrainField.baseHeight(ctx, p), ctx.cdf)
// against PlanetRenderer.heightAt(seed, p) - the globe's own code - for the
// baseline map's 36 bodies at 500 points each, and the base height of real
// sheet windows pixel by pixel. Run on version 2 as well: there the two are
// EXPECTED to disagree (that is the bug), which is what proves this check
// can fail.
//
// Then the manifest's own example: Tutin (18-J-1624, sectors/solo_6_2026_11_15.json,
// master seed TravellerMagnus) at 0°N 4°E is sea on the globe (0.21; sea
// level 0.40) and land on the v2 sheet (0.67). On v3 it must be sea.
//
// Run from the repo root:  node utilities/field_v3_check.js
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { boot, HELPERS } = require('./regional_baseline.js');

const BASE_MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const BASE_HASHES = path.join(REPO, 'utilities', 'regional_v2_baseline_hashes.json');
const SOLO6 = path.join(REPO, 'sectors', 'solo_6_2026_11_15.json');

async function loadMap(page, file) {
    await page.evaluate(() => hexStates.clear());
    await page.setInputFiles('#file-load-map', file);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(1000);
}

// In-page: compare field vs globe for one body at one field version.
const COMPARE = function ({ hexId, name, mw, fv, nPts }) {
    const rb = window.__rb;
    const inp = rb.bodyInputs(hexId, name, mw);
    window.terrainFieldVersion = fv;
    const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
    if (S.ctx.fieldVersion !== fv) throw new Error('context built on ' + S.ctx.fieldVersion);
    const cache = {};
    const golden = Math.PI * (Math.sqrt(5) - 1);
    let maxDiff = 0, seaDisagree = 0;
    for (let i = 0; i < nPts; i++) {
        const cosT = 1 - (2 * (i + 0.5)) / nPts;
        const sinT = Math.sqrt(1 - cosT * cosT);
        const phi = golden * i;
        const wx = sinT * Math.cos(phi), wy = cosT, wz = sinT * Math.sin(phi);
        const a = TerrainField.remapHeight(TerrainField.baseHeight(S.ctx, wx, wy, wz), S.ctx.cdf);
        const b = PlanetRenderer.heightAt(inp.seed, wx, wy, wz, cache);
        const d = Math.abs(a - b);
        if (d > maxDiff) maxDiff = d;
        if ((a > S.seaLevel) !== (b > S.seaLevel)) seaDisagree++;
    }
    // A real sheet window at the first derived site: its per-pixel base height
    // (before any regional detail) against the globe at each pixel's lat/lon.
    let sheetMax = null, sheetPx = 0, sheetExact = 0;
    const site = TerrainField.findSites(S.ctx, S.seaLevel, 1, {
        worldData: inp.worldData, planetReliefM: S.planetReliefM, localReliefM: S.localReliefM })[0];
    if (site) {
        const f = TerrainField.buildRegional({
            ctx: S.ctx, latDeg: site.lat, lonDeg: site.lon, widthKm: S.widthKm,
            planetRadiusKm: S.planetRadiusKm, W: 60, H: 40,
            localReliefM: S.localReliefM, planetReliefM: S.planetReliefM,
            seaLevel: S.seaLevel, landformKm: S.landformKm,
            erosionIterations: 0, hydrology: false,
        });
        const proj = TerrainField.projector(f);
        sheetMax = 0;
        for (let y = 0; y < f.H; y += 3) for (let x = 0; x < f.W; x += 3) {
            const ll = proj.toLatLon(x + 0.5, y + 0.5);
            const la = ll.latDeg * Math.PI / 180, lo = ll.lonDeg * Math.PI / 180;
            const g = PlanetRenderer.heightAt(inp.seed,
                Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo), cache);
            // baseH is a Float32Array, so compare with the globe's value as
            // float32 too. Any remaining gap is the two projections' coordinate
            // round-trip (sheet pixel -> sphere vs projector lat/lon -> sphere).
            const d = Math.abs(f.baseH[y * f.W + x] - Math.fround(g));
            if (d > sheetMax) sheetMax = d;
            if (d === 0) sheetExact++;
            sheetPx++;
        }
    }
    return { maxDiff, seaDisagree, sheetMax, sheetPx, sheetExact, seaLevel: S.seaLevel };
};

(async () => {
    const { browser, page } = await boot();
    await page.evaluate(HELPERS);
    const results = [];
    const check = (label, ok, detail) => results.push({ label, ok, detail });

    // ── The baseline map's 36 bodies ──
    await loadMap(page, BASE_MAP);
    const keys = Object.keys(JSON.parse(fs.readFileSync(BASE_HASHES, 'utf8')).bodies);
    const bodies = await page.evaluate(keys => {
        const all = window.__rb.allBodies();
        return keys.map(k => all.find(b => (b.hexId + ' ' + b.name) === k));
    }, keys);
    const per = { 2: [], 3: [] };
    for (const b of bodies) {
        for (const fv of [2, 3]) {
            const r = await page.evaluate(COMPARE, { hexId: b.hexId, name: b.name, mw: b.mw, fv, nPts: 500 });
            per[fv].push({ body: b.hexId + ' ' + b.name, ...r });
        }
        process.stdout.write('.');
    }
    console.log('');
    const v3bad = per[3].filter(r => r.maxDiff !== 0);
    check('v3: field equals globe EXACTLY, 36 bodies x 500 points', v3bad.length === 0, v3bad.slice(0, 3));
    // Sheet pixels: within float32 rounding of the coordinate round-trip.
    const SHEET_TOL = 1e-6;
    const v3sheet = per[3].filter(r => r.sheetMax != null && r.sheetMax > SHEET_TOL);
    const px = per[3].reduce((n, r) => n + r.sheetPx, 0), ex = per[3].reduce((n, r) => n + r.sheetExact, 0);
    const worst = Math.max(...per[3].map(r => r.sheetMax || 0));
    check(`v3: sheet base height matches globe per pixel (${ex}/${px} exact, worst ${worst.toExponential(1)})`,
          v3sheet.length === 0, v3sheet.slice(0, 3));
    const v2sheet = per[2].filter(r => r.sheetMax != null && r.sheetMax > SHEET_TOL).length;
    check('v2: sheet base height still differs from globe', v2sheet > 0, { v2sheet });
    const v3sea = per[3].reduce((n, r) => n + r.seaDisagree, 0);
    check('v3: no land/sea disagreement anywhere', v3sea === 0, { v3sea });
    const v2diff = per[2].filter(r => r.maxDiff > 0).length;
    const v2sea = per[2].reduce((n, r) => n + r.seaDisagree, 0);
    check('v2: field still differs from globe (the bug v2 must keep)', v2diff === bodies.length,
          { bodiesDiffering: v2diff, of: bodies.length });
    console.log(`  v2: ${v2sea} of ${bodies.length * 500} points land on one and sea on the other` +
                `; worst height gap ${Math.max(...per[2].map(r => r.maxDiff)).toFixed(3)}`);

    // ── Tutin, the manifest's example ──
    await page.evaluate(() => { masterSeed = 'TravellerMagnus'; });
    await loadMap(page, SOLO6);
    const tutin = await page.evaluate(() => {
        const hexId = '18-J-1624';
        const st = hexStates.get(hexId);
        const n = st && SystemViewer.normalizeSystem(st);
        let body = null;
        (n && n.worlds || []).forEach(w => [w].concat(w.moons || [])
            .forEach(b => { if (b.name === 'Tutin') body = b; }));
        if (!body) return { error: 'Tutin not found' };
        const inp = window.__rb.bodyInputs(hexId, 'Tutin', body.type === 'Mainworld');
        const la = 0, lo = 4 * Math.PI / 180;
        const p = [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)];
        const out = { seed: masterSeed, continental: window.planetContinentalDefinition };
        for (const fv of [2, 3]) {
            window.terrainFieldVersion = fv;
            const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
            out['sheet' + fv] = TerrainField.remapHeight(TerrainField.baseHeight(S.ctx, p[0], p[1], p[2]), S.ctx.cdf);
            out['globe' + fv] = PlanetRenderer.heightAt(inp.seed, p[0], p[1], p[2]);
            out.seaLevel = S.seaLevel;
        }
        window.terrainFieldVersion = 2;
        return out;
    });
    console.log('  Tutin 0N 4E', JSON.stringify(tutin));
    check('Tutin reproduces the bug on v2 (sheet land, globe sea)',
          !tutin.error && tutin.sheet2 > tutin.seaLevel && tutin.globe2 < tutin.seaLevel, tutin);
    check('Tutin on v3: sheet equals globe, and is sea',
          !tutin.error && tutin.sheet3 === tutin.globe3 && tutin.sheet3 < tutin.seaLevel, tutin);
    check('globe at Tutin is the same on v2 and v3', !tutin.error && tutin.globe2 === tutin.globe3, tutin);

    check('no page errors', page._errors.length === 0, page._errors.slice(0, 3));
    await browser.close();
    let fails = 0;
    for (const r of results) {
        if (!r.ok) fails++;
        console.log((r.ok ? 'PASS ' : 'FAIL ') + r.label + (r.ok ? '' : '  ' + JSON.stringify(r.detail)));
    }
    console.log(`${results.length - fails}/${results.length} passed`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
