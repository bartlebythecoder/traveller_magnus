'use strict';

// =============================================================================
// WORLD_HEX_CLASSIFY_CHECK.JS — WH2 verification (storage + World->T5 classifier)
//
// Runs in a live browser (Playwright --disable-gpu) against hex_map.html AND
// verifies utilities/verify_field_v1.html stays 30/30 byte-identical.
//
// Usage: node utilities/world_hex_classify_check.js
// =============================================================================

const http = require('http');
const fs   = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = process.cwd();
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js':   'application/javascript; charset=utf-8',
    '.css':  'text/css; charset=utf-8',
    '.png':  'image/png',
    '.svg':  'image/svg+xml',
    '.json': 'application/json',
};

function startServer() {
    return new Promise(resolve => {
        const srv = http.createServer((req, res) => {
            const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
            if (fs.existsSync(p) && fs.statSync(p).isFile()) {
                res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
                fs.createReadStream(p).pipe(res);
            } else {
                res.writeHead(404);
                res.end();
            }
        });
        srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
    });
}

(async () => {
    const { srv, port } = await startServer();
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    let failed = 0;
    let passed = 0;

    function check(name, cond, detail) {
        if (cond) passed++;
        else { failed++; console.error('FAIL:', name, detail ? '— ' + detail : ''); }
    }

    try {
        // ── 1. Verify v1 byte-identity (utilities/verify_field_v1.html) ──────
        const v1Page = await browser.newPage();
        const v1Errs = [];
        v1Page.on('pageerror', e => v1Errs.push(String(e)));
        await v1Page.goto(`http://127.0.0.1:${port}/utilities/verify_field_v1.html`, { waitUntil: 'load' });
        await v1Page.waitForFunction(() => document.title === 'done', { timeout: 20000 });
        const v1Verdict = await v1Page.evaluate(() => {
            const el = document.getElementById('verdict');
            return { text: el ? el.textContent : '', cls: el ? el.className : '' };
        });
        const v1Ok = v1Errs.length === 0 && v1Verdict.cls === 'ok' && /PASS\s+.*all 30 renders identical/i.test(v1Verdict.text);
        check('verify_field_v1.html 30/30 byte-identical', v1Ok, `${v1Verdict.text} ${v1Errs.join('; ')}`);
        console.log('  v1 baseline:', v1Verdict.text);
        await v1Page.close();

        // ── 2. Live hex_map.html WH2 classification & storage checks ─────────
        const page = await browser.newPage();
        const errs = [];
        page.on('pageerror', e => errs.push(String(e)));
        page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
        await page.goto(`http://127.0.0.1:${port}/hex_map.html`, { waitUntil: 'networkidle' });

        const report = await page.evaluate(() => {
            window.terrainFieldVersion = 4;
            window.terrainClimateCodes = true;

            const worlds = [
                {
                    label: 'Earth-like vegetated (Size 8, Atm 6, Hyd 7, Temp 288K)',
                    wd: { name: 'Terra', size: 8, atmosphere: 6, hydrographics: 7, temperatureK: 288, temperature: 'Temperate' },
                    seed: '0101-Terra',
                },
                {
                    label: 'Arid wet temperate (Size 6, Atm 1, Hyd 5, Temp 285K)',
                    wd: { name: 'DuneSea', size: 6, atmosphere: 1, hydrographics: 5, temperatureK: 285, temperature: 'Temperate' },
                    seed: '0102-DuneSea',
                },
                {
                    label: 'Desert world (Size 7, Atm 5, Hyd 0, Temp 310K)',
                    wd: { name: 'Arrakis', size: 7, atmosphere: 5, hydrographics: 0, temperatureK: 310, temperature: 'Warm' },
                    seed: '0103-Arrakis',
                },
                {
                    label: 'Ice world with air (Size 5, Atm 4, Hyd 8, Temp 200K)',
                    wd: { name: 'Hoth', size: 5, atmosphere: 4, hydrographics: 8, temperatureK: 200, temperature: 'Frozen' },
                    seed: '0104-Hoth',
                },
                {
                    label: 'Airless rock with craters (Size 4, Atm 0, Hyd 0, Temp 250K)',
                    wd: { name: 'Luna', size: 4, atmosphere: 0, hydrographics: 0, temperatureK: 250, temperature: 'Cold' },
                    seed: '0105-Luna',
                },
                {
                    label: 'Molten lava world (Size 6, Atm 5, Hyd F, Temp 1400K)',
                    wd: { name: 'Mustafar', size: 6, atmosphere: 5, hydrographics: 'F', temperatureK: 1400, temperature: 'Hot' },
                    seed: '0106-Mustafar',
                },
                {
                    label: 'Exotic wet world (Size 8, Atm A, Hyd 6, Temp 290K)',
                    wd: { name: 'Xeno', size: 8, atmosphere: 'A', hydrographics: 6, temperatureK: 290, temperature: 'Temperate' },
                    seed: '0107-Xeno',
                },
                {
                    label: 'Tidally locked Tz world (Size 7, Atm 6, Hyd 6, Tz)',
                    wd: { name: 'Lockworld', size: 7, atmosphere: 6, hydrographics: 6, temperatureK: 0, tradeCodes: ['Tz'] },
                    seed: '0108-Lockworld',
                },
            ];

            const clsResults = worlds.map(w => {
                const t0 = performance.now();
                const res = TerrainEdits.classifyWorld(w.wd, w.seed);
                const ms  = +(performance.now() - t0).toFixed(1);
                const counts = {};
                for (const s of res.baseline) counts[s] = (counts[s] || 0) + 1;
                const tzCounts = res.tzZones ? res.tzZones.reduce((acc, z) => { acc[z] = (acc[z] || 0) + 1; return acc; }, {}) : null;
                return { label: w.label, N: res.grid.N, cellCount: res.grid.cellCount, counts, tzCounts, ms };
            });

            // Storage round-trip test on a temporary hex state
            const testHex = '__WH2_TEST_HEX__';
            hexStates.set(testHex, { type: 'SYSTEM_PRESENT', name: 'TestSys' });
            const beforeLoad = TerrainEdits.load(testHex, { name: 'Terra' });
            const saved = TerrainEdits.save(testHex, { name: 'Terra' }, {
                '0:0,0': 'mountain',
                '0:1,0': 'ocean',
                '0:2,0': 'BOGUS_KEY', // should be stripped
            }, { sizeCode: 8 });
            const afterLoad = TerrainEdits.load(testHex, { name: 'Terra' });
            const resolved  = TerrainEdits.resolveGridSymbols(worlds[0].wd, worlds[0].seed, afterLoad);
            const staleSame = TerrainEdits.isStale(afterLoad);
            const staleDiff = TerrainEdits.isStale({ ...afterLoad, fieldVersion: 1 });
            TerrainEdits.clear(testHex, { name: 'Terra' });
            const afterClear = TerrainEdits.load(testHex, { name: 'Terra' });
            const stAfterClear = hexStates.get(testHex);
            const keyCleaned = !Object.prototype.hasOwnProperty.call(stAfterClear, 'terrainEdits');
            hexStates.delete(testHex);

            return {
                symbolCount: TerrainEdits.SYMBOLS.length,
                clsResults,
                storage: {
                    beforeLoadNull: beforeLoad === null,
                    savedCount: saved ? Object.keys(saved.hexes).length : -1,
                    bogusStripped: saved ? !saved.hexes['0:2,0'] : false,
                    loadedOk: afterLoad && afterLoad.hexes['0:0,0'] === 'mountain',
                    resolvedEditedCount: resolved.editedSet.size,
                    resolvedCell0: resolved.current[resolved.grid.idToIdx.get('0:0,0')],
                    staleSameNull: staleSame === null,
                    staleDiffFlagged: !!(staleDiff && staleDiff.fieldMismatch),
                    afterClearNull: afterClear === null,
                    keyCleaned,
                },
            };
        });

        check('0 console/page errors in hex_map.html', errs.length === 0, errs.join('; '));
        check('11 settled T5 symbols registered', report.symbolCount === 11, `got ${report.symbolCount}`);

        const byIdx = i => report.clsResults[i];
        // 0: Earth-like vegetated
        check('Earth-like has ocean + woods + icecap + mountain/rough',
            (byIdx(0).counts.ocean || 0) + (byIdx(0).counts.ocean_depth || 0) > 100 &&
            (byIdx(0).counts.woods || 0) > 20 &&
            (byIdx(0).counts.icecap || 0) > 0 &&
            ((byIdx(0).counts.mountain || 0) + (byIdx(0).counts.rough || 0)) > 10,
            JSON.stringify(byIdx(0).counts));
        // 1: Arid wet (non-vegetated) -> clear instead of woods
        check('Non-vegetated wet world classifies lowlands as clear (no woods)',
            (byIdx(1).counts.clear || 0) > 10 && !(byIdx(1).counts.woods),
            JSON.stringify(byIdx(1).counts));
        // 2: Desert world -> desert + rough/mountain, no ocean
        check('Desert world has desert and zero ocean',
            (byIdx(2).counts.desert || 0) > 50 && !(byIdx(2).counts.ocean),
            JSON.stringify(byIdx(2).counts));
        // 3: Ice world -> icecap dominant
        check('Ice world has icecap dominant',
            (byIdx(3).counts.icecap || 0) > 100,
            JSON.stringify(byIdx(3).counts));
        // 4: Airless rock -> craters detected
        check('Airless rock world detects craters',
            (byIdx(4).counts.crater || 0) > 5,
            JSON.stringify(byIdx(4).counts));
        // 5: Molten world -> volcanoes detected
        check('Molten world detects volcanoes',
            (byIdx(5).counts.volcano || 0) > 20,
            JSON.stringify(byIdx(5).counts));
        // 6: Exotic wet -> ocean + clear/rough/mountain
        check('Exotic wet world has ocean + land',
            ((byIdx(6).counts.ocean || 0) + (byIdx(6).counts.ocean_depth || 0)) > 100 &&
            ((byIdx(6).counts.clear || 0) + (byIdx(6).counts.rough || 0)) > 20,
            JSON.stringify(byIdx(6).counts));
        // 7: Tidally locked Tz -> tzZones has baked + twilight + frozen AND landforms underneath
        check('Tidally locked Tz has baked/twilight/frozen zones AND real landforms',
            byIdx(7).tzCounts && byIdx(7).tzCounts.baked > 50 && byIdx(7).tzCounts.frozen > 50 &&
            byIdx(7).tzCounts.twilight > 10 &&
            ((byIdx(7).counts.ocean || 0) + (byIdx(7).counts.ocean_depth || 0)) > 50,
            JSON.stringify({ counts: byIdx(7).counts, tz: byIdx(7).tzCounts }));

        // Storage checks
        const st = report.storage;
        check('Storage: absent before save', st.beforeLoadNull);
        check('Storage: valid keys saved & bogus key stripped', st.savedCount === 2 && st.bogusStripped);
        check('Storage: load + resolveGridSymbols overlays saved edits', st.loadedOk && st.resolvedEditedCount === 2 && st.resolvedCell0 === 'mountain');
        check('Storage: isStale null when matching, flagged on fieldVersion mismatch', st.staleSameNull && st.staleDiffFlagged);
        check('Storage: clear removes empty terrainEdits cleanly', st.afterClearNull && st.keyCleaned);

        for (const r of report.clsResults) {
            console.log(`  ${r.label} (N=${r.N}, ${r.cellCount} cells, ${r.ms} ms): ${JSON.stringify(r.counts)}`);
        }
        await page.close();
    } finally {
        await browser.close();
        srv.close();
    }

    console.log(`WH2 check summary: ${passed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
})();
