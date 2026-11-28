// ---------------------------------------------------------------------------
// SITE FILTERS - v0.19.0.2 step 5 (ruling 3).
//
// findSites (terrain_field.js) scored relief and height and never looked at
// latitude or temperature, so a temperate world's first suggested sites often
// opened on solid snow or polar ice (SS6 Navigator's issue #5). Version 3
// rejects candidates poleward of the polar cap's start and above the snow
// line, then fills any shortfall from the unfiltered ranking.
//
// v3 also moved the base field (the step-3 seed fix), so v3's filtered sites
// are compared with v3's UNFILTERED sites, not v2's: that isolates the filter.
// Sites come exactly as terrain_panel.js asks for them. Each site's real sheet
// is rendered through TerrainFrame.renderSheet (the panel's pipeline, at the
// panel's "Fast" 720 px, hydrology as the panel sets it) on every wet
// temperate world (hydrographics 5+, 270-305 K, any surface type), and its
// terrain key gives the sheet's snow + polar-ice share.
//
// Checks:
//   * every v3 site that passes the filter is under 5% snow/ice on its sheet
//   * a wet temperate world with any passing candidate has a passing first site
//   * without the filter (the bug), some temperate first sites are over 5%
//   * every body gets as many sites as before (five where there is dry land)
//   * ruling 3a: a world short of passing sites with bare ground (snow line
//     above sea level) is filled least-snow first, so its sites carry less
//     snow than unfiltered; one with none (255 K or colder) keeps the
//     unfiltered sites exactly
//   * on v2, passing the world changes nothing
//
// Run from the repo root:  node utilities/field_sites_check.js
// Margin sweep (measurement only):  --margin 0.5,0.75,1
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { boot, HELPERS } = require('./regional_baseline.js');

const BASE_MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const BASE_HASHES = path.join(REPO, 'utilities', 'regional_v2_baseline_hashes.json');
const RES = 720;
const ICE_MAX = 0.05;
const argi = process.argv.indexOf('--margin');
const MARGINS = argi > 0 ? process.argv[argi + 1].split(',').map(Number) : [null];

const MEASURE = function ({ hexId, name, mw, fv, res, filtered, margin, render }) {
    const inp = window.__rb.bodyInputs(hexId, name, mw);
    window.terrainFieldVersion = fv;
    const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
    const world = { worldData: inp.worldData, planetReliefM: S.planetReliefM,
                    localReliefM: S.localReliefM };
    if (margin != null) world.snowMarginFrac = margin;
    const sites = filtered ? TerrainField.findSites(S.ctx, S.seaLevel, 5, world)
                           : TerrainField.findSites(S.ctx, S.seaLevel, 5);
    const pass = TerrainField.siteFilter(S.ctx, S.seaLevel, world);
    // Does any candidate at all pass? Same 3,000-point lattice findSites uses.
    let anyPass = false;
    if (pass) {
        const all = TerrainField.findSites(S.ctx, S.seaLevel, 3000);
        anyPass = all.some(s => pass(s.lat, s.lon, s.h));
    }
    const out = { sites: [], anyPass, bare: !!(pass && pass.snowEqM > 0),
                  K: inp.worldData.temperatureK, hyd: S.hydro, type: S.worldType };
    for (const s of sites) {
        const o = { lat: s.lat, lon: s.lon, pass: pass ? pass(s.lat, s.lon, s.h) : null, ice: null };
        if (render) {
            const W = res, H = Math.round(W * 2 / 3);
            const r = TerrainFrame.renderSheet({
                ctx: S.ctx, worldData: inp.worldData, worldType: S.worldType, atmCode: S.atmCode,
                seaLevel: S.seaLevel, planetRadiusKm: S.planetRadiusKm, planetReliefM: S.planetReliefM,
                latDeg: s.lat, lonDeg: s.lon, widthKm: S.widthKm, W, H,
                localReliefM: S.localReliefM, landformKm: S.landformKm, lightAltDeg: 35,
                hydrology: fv >= 2 && S.hydro >= 1, labels: false,
                masterSeed, hexId: inp.seed, bodyName: TerrainPins.bodyNameOf(inp.worldData.name),
            });
            o.ice = 0;
            for (const e of r.out.legend) if (e.id === 'snow' || e.id === 'polar') o.ice += e.share;
        }
        out.sites.push(o);
    }
    window.terrainFieldVersion = 2;
    return out;
};

const same = (a, b) => a.sites.length === b.sites.length &&
    a.sites.every((s, i) => s.lat === b.sites[i].lat && s.lon === b.sites[i].lon);

(async () => {
    const t0 = Date.now();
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
    const temperate = b => b.hyd >= 5 && b.K >= 270 && b.K <= 305;
    const run = (b, o) => page.evaluate(MEASURE, Object.assign(
        { hexId: b.hexId, name: b.name, mw: b.mw, res: RES, render: temperate(b) }, o));

    // Unchanging parts: v2 with and without the world, v3 unfiltered.
    const base = [];
    for (const b of bodies) {
        base.push({ b, key: b.hexId + ' ' + b.name,
            v2: await run(b, { fv: 2, filtered: true, render: false }),
            v2bare: await run(b, { fv: 2, filtered: false, render: false }),
            v3bare: await run(b, { fv: 3, filtered: false }) });
        process.stdout.write('.');
    }
    console.log('');
    const pct = v => v == null ? '-' : (100 * v).toFixed(0) + '%';
    const line = v => v.sites.map(s => `${s.lat.toFixed(0)}°:${pct(s.ice)}${s.pass === false ? '✗' : ''}`).join(' ');

    let allResults = [];
    for (const margin of MARGINS) {
        const R = [];
        for (const x of base) {
            R.push(Object.assign({}, x, { v3: await run(x.b, { fv: 3, filtered: true, margin }) }));
            process.stdout.write('.');
        }
        console.log(`\n=== margin ${margin == null ? 'default' : margin} ===`);
        const T = R.filter(r => temperate(r.b));
        let bareBad = 0, passIceMax = 0, passSites = 0, passBad = 0, noPassWorlds = [];
        for (const r of T) {
            console.log(`  ${r.key.padEnd(28)} ${r.v3.type.padEnd(11)} ${r.b.K.toFixed(0)} K` +
                        `${r.v3.anyPass ? '' : '  (no candidate passes)'}` +
                        `\n      unfiltered ${line(r.v3bare)}\n      filtered   ${line(r.v3)}`);
            if (r.v3bare.sites[0] && r.v3bare.sites[0].ice > ICE_MAX) bareBad++;
            if (!r.v3.anyPass) noPassWorlds.push(r.key);
            for (const s of r.v3.sites) if (s.pass) {
                passSites++;
                if (s.ice > passIceMax) passIceMax = s.ice;
                if (s.ice > ICE_MAX) passBad++;
            }
        }
        // Worlds that needed the least-snow fill: mean snow/ice of their five
        // sites, filtered against unfiltered.
        const F = T.filter(r => r.v3.bare && r.v3bare.sites.length > 0
                             && r.v3.sites.filter(s => s.pass).length < 5);
        const mean = list => list.reduce((a, s) => a + s.ice, 0) / Math.max(1, list.length);
        const fillWorlds = F.length;
        const fillIce = mean([].concat(...F.map(r => r.v3.sites)));
        const fillBareIce = mean([].concat(...F.map(r => r.v3bare.sites)));
        const nFive = T.filter(r => r.v3.sites.filter(s => s.pass).length === 5).length;
        console.log(`  ${T.length} wet temperate worlds; unfiltered first site over 5% snow/ice: ${bareBad}; ` +
                    `filtered: ${passSites} passing sites, ${passBad} over 5% (worst ${pct(passIceMax)}); ` +
                    `${nFive} worlds with five passing; ${noPassWorlds.length} with none`);
        const results = [
            [`passing sites are under 5% snow/ice on their sheets (${passSites} sites)`,
                passSites > 0 && passBad === 0],
            ['a temperate world with any passing candidate has a passing first site',
                T.every(r => !r.v3.anyPass || (r.v3.sites[0] && r.v3.sites[0].pass))],
            ['unfiltered: temperate first sites over 5% snow/ice exist (the bug)', bareBad > 0],
            ['every body keeps its site count (five where there is dry land)',
                R.every(r => r.v3.sites.length === r.v3bare.sites.length
                          && (r.v3bare.sites.length === 0 || r.v3bare.sites.length === 5))],
            // Ruling 3a: the snow line at sea level -> today's ranking.
            [`a world with no bare ground and no passing candidate keeps its unfiltered sites ` +
             `(${R.filter(r => !r.v3.anyPass && !r.v3.bare).length} bodies)`,
                R.some(r => !r.v3.anyPass && !r.v3.bare) &&
                R.filter(r => !r.v3.anyPass && !r.v3.bare).every(r => same(r.v3, r.v3bare))],
            // Ruling 3a: bare ground exists -> least snow first.
            [`a temperate world short of passing sites is filled with less snow than unfiltered ` +
             `(${fillWorlds} worlds: ${pct(fillIce)} vs ${pct(fillBareIce)} mean snow/ice)`,
                fillWorlds > 0 && fillIce < fillBareIce],
            // ...and per world, so an average cannot hide a world that fell back
            // to today's ranking: with bare ground but nothing passing, the
            // sites must move and carry no more snow than unfiltered.
            [`a temperate world with bare ground but no passing candidate moves to less snow ` +
             `(${F.filter(r => !r.v3.anyPass).length} worlds)`,
                F.some(r => !r.v3.anyPass) &&
                F.filter(r => !r.v3.anyPass).every(r => !same(r.v3, r.v3bare)
                    && mean(r.v3.sites) <= mean(r.v3bare.sites))],
            ['v2: passing the world changes no site', R.every(r => same(r.v2, r.v2bare))],
            ['v3: the filter changed some sites', R.some(r => !same(r.v3, r.v3bare))],
            ['no page errors', page._errors.length === 0],
        ];
        allResults = allResults.concat(results);
        for (const [l, ok] of results) console.log((ok ? 'PASS ' : 'FAIL ') + l);
    }
    await browser.close();
    const fails = allResults.filter(r => !r[1]).length;
    console.log(`${allResults.length - fails}/${allResults.length} passed (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
