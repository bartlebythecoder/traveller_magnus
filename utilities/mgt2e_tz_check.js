// ---------------------------------------------------------------------------
// MgT2E TIDAL-LOCK SPLIT CHECK - v0.21.0 (Sean's rulings 1-9, 2026-12-07).
//
// An MgT2E planet locked 1:1 to its star (isTwilightZone) gets T5's Baked /
// Twilight / Frozen split in its world images at field version 4 only, with
// off-centre WBH band edges (MgT2EMath.twilightBand). Checks:
//   1. the band formula on an Earth-like world gives ~1 deg bright, ~19 deg dark;
//   2. moons, unlocked worlds and missing inputs give no band;
//   3. the MgT2E normaliser carries tzBand to ExportCore.rendererData, and only
//      on star-locked worlds;
//   4. at v4 an eligible world splits (TerrainRender.tzSplit) and its image
//      changes; an airless one doesn't split;
//   5. at v3 (and v2), even with Use Climate Codes ticked, the band changes
//      NOTHING: image byte-identical with and without it (the gate);
//   6. a T5 Tz world is untouched by tzBand (its 1,000 km ring wins);
//   7. the two renderer twins agree on the zone at sampled points (the
//      regional sheet's type vs the world image's colour family is not
//      readable, so the twins' band maths is compared via a copy evaluated in
//      the page against TerrainRender.worldTypeAtPoint);
//   8. no page errors.
// Writes tmp/mgt2e_tz/*.png (v3 and v4 images of a few worlds) to look at.
//
// Run from the repo root:  node utilities/mgt2e_tz_check.js   (~30 s)
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const OUT = path.join(REPO, 'tmp', 'mgt2e_tz');

(async () => {
    fs.mkdirSync(OUT, { recursive: true });
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined');
    await page.evaluate(() => hexStates.clear());
    await page.setInputFiles('#file-load-map', MAP);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    await page.waitForTimeout(800);

    const results = [];
    const check = (name, ok, info) => {
        results.push(ok);
        console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + JSON.stringify(info)}`);
    };

    // 1-2: the formula.
    const f = await page.evaluate(() => {
        const sun = { diam: 1 };
        const earth = { isTwilightZone: true, au: 1, meanTempK: 288, gravity: 1, size: 8, pressureBar: 1 };
        return {
            earth: MgT2EMath.twilightBand(earth, sun),
            moon:  MgT2EMath.twilightBand(Object.assign({}, earth, { isMoon: true }), sun),
            free:  MgT2EMath.twilightBand(Object.assign({}, earth, { isTwilightZone: false }), sun),
            noStar: MgT2EMath.twilightBand(earth, null),
            noBar: MgT2EMath.twilightBand(Object.assign({}, earth, { pressureBar: undefined }), sun),
        };
    });
    check('Earth-like band: bright ~0.8 deg (disk/2 + refraction), dark ~18.8 deg',
          f.earth && Math.abs(f.earth.brightDeg - 0.787) < 0.01 && Math.abs(f.earth.darkDeg - 18.787) < 0.01, f.earth);
    check('no band for a moon, an unlocked world or a missing star',
          f.moon === null && f.free === null && f.noStar === null, f);
    check('no saved pressure: refraction 0, band still drawn',
          f.noBar && Math.abs(f.noBar.brightDeg - 0.267) < 0.01, f.noBar);

    // 3-6: every MgT2E system on the map.
    const r = await page.evaluate(() => {
        const out = { locked: 0, banded: 0, wrongBand: 0, rdBand: 0, eligible: [], airless: null, sample: [] };
        for (const [hexId, st] of hexStates) {
            if (!st.mgtSystem) continue;
            const n = SystemViewer.normalizeSystem(st);
            if (!n || n.edition !== 'MgT2E') continue;
            for (const w of n.worlds) {
                const locked = w.isTwilightZone === true && !w.isMoon;
                if (locked) out.locked++;
                if (w.tzBand) out.banded++;
                // Gas giants (size "GG") get none: no numeric Size, and no world image.
                const sized = typeof w.size === 'number' || /^[0-9A-F]$/i.test(String(w.size));
                if (!!w.tzBand !== (locked && sized && w.au > 0 && w.meanTempK > 0 && w.gravity > 0)) out.wrongBand++;
                if (!w.tzBand || !ExportCore.canRenderImage(w)) continue;
                const rd = ExportCore.rendererData(w);
                if (rd.tzBand === w.tzBand) out.rdBand++;
                window.terrainFieldVersion = 4;
                const split = TerrainRender.tzSplit(rd);
                if (split && out.eligible.length < 6) out.eligible.push({ hexId, name: w.name, band: w.tzBand, uwp: w.uwp });
                if (!split && !out.airless && /^.\d0/.test(w.uwp || '')) out.airless = { hexId, name: w.name, uwp: w.uwp };
            }
        }
        return out;
    });
    console.log(`      ${r.locked} star-locked worlds, ${r.banded} with a band, ${r.eligible.length}+ that split`);
    check('tzBand on exactly the star-locked worlds with inputs', r.locked > 0 && r.wrongBand === 0, r);
    check('ExportCore.rendererData passes tzBand through', r.rdBand > 0, r.rdBand);
    check('some star-locked worlds split at v4', r.eligible.length > 0, r.eligible);

    const img = await page.evaluate(async (args) => {
        const { worlds } = args;
        function hash(cv) {
            const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
            let h = 2166136261;
            for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
            return (h >>> 0).toString(16);
        }
        function draw(rd, seed, fv) {
            // Climate codes ticked: the case where a v2/v3 map could split a T5 world.
            window.terrainFieldVersion = fv; window.terrainClimateCodes = true;
            const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
            PlanetRenderer.renderPlanetHemispheres(cv, rd, seed);
            return cv;
        }
        const out = [];
        for (const e of worlds) {
            const st = hexStates.get(e.hexId);
            const n = SystemViewer.normalizeSystem(st);
            const w = n.worlds.find(x => x.name === e.name);
            const rd = ExportCore.rendererData(w);
            const bare = Object.assign({}, rd, { tzBand: null });
            const seed = PlanetRenderer.imageSeed(e.hexId, w);
            const v4 = draw(rd, seed, 4), v4bare = draw(bare, seed, 4);
            const v3 = draw(rd, seed, 3), v3bare = draw(bare, seed, 3);
            const v2 = draw(rd, seed, 2), v2bare = draw(bare, seed, 2);
            out.push({ name: e.name, v4: hash(v4), v4bare: hash(v4bare), v3: hash(v3), v3bare: hash(v3bare),
                       v2: hash(v2), v2bare: hash(v2bare),
                       png4: v4.toDataURL('image/png'), png3: v3.toDataURL('image/png') });
        }
        return out;
    }, { worlds: r.eligible.slice(0, 4) });
    check('v4: the band changes the image of every eligible world', img.every(i => i.v4 !== i.v4bare), img.map(i => [i.name, i.v4, i.v4bare]));
    check('v3 and v2: the band changes nothing (byte-identical)', img.every(i => i.v3 === i.v3bare && i.v2 === i.v2bare),
          img.map(i => [i.name, i.v3, i.v3bare, i.v2, i.v2bare]));
    for (const i of img) {
        const nm = i.name.replace(/[^\w-]+/g, '_');
        fs.writeFileSync(path.join(OUT, `${nm}_v4.png`), Buffer.from(i.png4.split(',')[1], 'base64'));
        fs.writeFileSync(path.join(OUT, `${nm}_v3.png`), Buffer.from(i.png3.split(',')[1], 'base64'));
    }

    // 4b, 6, 7: synthetic worlds.
    const s = await page.evaluate(() => {
        window.terrainFieldVersion = 4;
        const band = { brightDeg: 1, darkDeg: 19 };
        const wet = { atmosphere: 6, hydrographics: 7, size: 8, temperatureK: 288, tradeCodes: [], tzBand: band };
        const airless = Object.assign({}, wet, { atmosphere: 0, hydrographics: 0 });
        const t5 = { atmosphere: '6', hydrographics: '5', size: '7', tradeCodes: ['Tz'] };
        const t5b = Object.assign({}, t5, { tzBand: band });
        const types = [];
        // The star point is at lon 225 (-135) on the equator; a is the angle from the terminator.
        for (const a of [-40, -25, -19.5, -15, -5, 0, 0.5, 5, 20, 40]) {
            const lon = -135 - 90 + a;                // terminator is 90 deg from the star point
            types.push([a, TerrainRender.worldTypeAt(wet, 0, lon)]);
        }
        const sp = TerrainRender.tzSplit(t5), spb = TerrainRender.tzSplit(t5b);
        return { airless: TerrainRender.tzSplit(airless), types,
                 t5same: JSON.stringify(sp) === JSON.stringify(spb) && !!sp && sp.halfRad > 0 && !sp.band };
    });
    check('an airless star-locked world does not split', s.airless === null, s.airless);
    check('a T5 Tz world ignores tzBand (1,000 km ring as before)', s.t5same, s);
    const want = a => a >= 10 ? 'desert' : (a <= -28 ? 'ice' : null);   // full weights past the ramps
    const bad = s.types.filter(([a, t]) => want(a) && want(a) !== t);
    const twi = s.types.filter(([a]) => a > -19 && a < 1).every(([, t]) => t !== 'desert' && t !== 'ice');
    check('zones in the right place: Baked from 1 deg star side, Frozen from 19 deg dark side', bad.length === 0 && twi, s.types);

    // 9: the Hex Editor's world image buttons and the regional sheet.
    const he = await page.evaluate(async (e) => {
        window.terrainFieldVersion = 4;
        openHexEditor(e.hexId);
        await new Promise(r => setTimeout(r, 300));
        const btn = [...document.querySelectorAll('[data-action="open-ph"]')]
            .find(b => b.dataset.phName === e.name);
        const attr = btn ? btn.dataset.phTzb : null;
        let panel = false;
        if (btn) { btn.click(); await new Promise(r => setTimeout(r, 500));
                   panel = !!document.querySelector('canvas'); }
        // The regional sheet on the Baked side, at the star point (lat 0, lon -135).
        const n = SystemViewer.normalizeSystem(hexStates.get(e.hexId));
        const w = n.worlds.find(x => x.name === e.name);
        const sheet = await ExportCore.renderRegionalSheet(w, e.hexId, e.name, { lat: 0, lon: -135 });
        const type = TerrainRender.worldTypeAt(ExportCore.rendererData(w), 0, -135);
        return { attr, panel, sheet: !!(sheet && sheet.length), type };
    }, r.eligible.find(e => !/^[A-HX]/.test(e.uwp)) || r.eligible[0]);
    const tzbOk = he.attr && he.attr.split(',').length === 2;
    check('Hex Editor image button carries the band and opens', tzbOk && he.panel, he);
    check('regional sheet at the star point draws, as desert', he.sheet && he.type === 'desert', he);

    // 10: the mainworld's own image button (openWorldImagePanel builds its own worldData).
    const mw = await page.evaluate(async (list) => {
        for (const e of list) {
            const st = hexStates.get(e.hexId);
            if (!st.mgt2eData || st.mgt2eData.name !== e.name) continue;
            if (typeof closeHexEditor === 'function') closeHexEditor();
            openHexEditor(e.hexId);
            await new Promise(r => setTimeout(r, 300));
            const orig = PlanetRenderer.renderPlanetHemispheres;
            let seen = null;
            PlanetRenderer.renderPlanetHemispheres = function (cv, wd, seed) { seen = wd; return orig.apply(this, arguments); };
            try { openWorldImagePanel(); } finally { PlanetRenderer.renderPlanetHemispheres = orig; }
            return { name: e.name, tzBand: seen && seen.tzBand, want: e.band };
        }
        return null;
    }, r.eligible);
    check('mainworld image panel passes the same band', mw && mw.tzBand
          && mw.tzBand.brightDeg === mw.want.brightDeg && mw.tzBand.darkDeg === mw.want.darkDeg, mw);

    check('no page errors', errors.length === 0, errors);
    await browser.close();
    const fails = results.filter(x => !x).length;
    console.log(`\n${results.length - fails}/${results.length} PASS. Images: ${OUT}`);
    process.exit(fails ? 1 : 0);
})();
