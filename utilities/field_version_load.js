// ---------------------------------------------------------------------------
// FIELD VERSION ON LOAD - v0.19.0.2 steps 2 and 6, reworked for the v0.21.0
// World Look picker (E1, Sean 2026-12-07).
//
// Proves a loaded file keeps the terrain field version it was saved with, and
// that the World Look picker (#input-world-look; each look IS a field
// version) shows it. Until v0.19.0.2 the control rewrote the version straight
// after io_manager read the file, so every version-2 map would have been
// silently upgraded on load; the v3-keyed file below is that case.
//
// E1 rules checked here: the current look (C, 4 since E5) is always offered;
// an older look only when the loaded file uses it (Sean's Q2), and it stays
// offered for the session so an upgrade can be undone; moving UP asks first
// and does nothing if refused; moving back down doesn't ask; the Use Climate
// Codes row is shown on v2/v3 only (v1 never has climate codes, v4 always
// does), and on v4 the renderers treat climate codes as on with the box off.
// Pins still record the field version they were made under.
//
// Run from the repo root:  node utilities/field_version_load.js
// Loads through the real Load input (#file-load-map). Fixtures are written to a
// temp folder and cut down from sectors/regional_v2_baseline.json.
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fvload-'));
const base = JSON.parse(fs.readFileSync(path.join(REPO, 'sectors', 'regional_v2_baseline.json'), 'utf8'));
function fixture(name, mutate) {
    const d = JSON.parse(JSON.stringify(base));
    const keep = Object.keys(d.hexStates).slice(0, 12);
    d.hexStates = Object.fromEntries(keep.map(k => [k, d.hexStates[k]]));
    mutate(d);
    const f = path.join(tmp, name);
    fs.writeFileSync(f, JSON.stringify(d));
    return f;
}
const F = {
    baseline: path.join(REPO, 'sectors', 'regional_v2_baseline.json'),
    solo6:    path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),
    v1:       fixture('v1.json',    d => { d.settings.terrainFieldVersion = 1; }),
    v3:       fixture('v3.json',    d => { d.settings.terrainFieldVersion = 3; }),
    v4:       fixture('v4.json',    d => { d.settings.terrainFieldVersion = 4; }),
    nokey:    fixture('nokey.json', d => { delete d.settings.terrainFieldVersion; }),
};

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    // The upgrade question: answered by `dialogAnswer`, and counted.
    let dialogAnswer = true, dialogs = 0;
    page.on('dialog', d => { dialogs++; return dialogAnswer ? d.accept() : d.dismiss(); });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined');

    const results = [];
    const check = (label, ok, detail) => { results.push({ label, ok, detail }); };
    const state = () => page.evaluate(() => {
        const sel = document.getElementById('input-world-look');
        return {
            fv: window.terrainFieldVersion,
            look: sel.value,
            offered: [...sel.options].map(o => o.value).join(','),
            disabled: sel.disabled,
            upgrade: document.getElementById('world-look-upgrade').style.display !== 'none',
            climateRow: document.getElementById('climate-code-row').style.display !== 'none',
        };
    });
    // The current look, from the page itself.
    const C = await page.evaluate(() => window.WorldLooks.current);
    check('the current look is v4', C === 4, { C });
    // What the picker should offer: the current look, plus the file's own.
    const offeredFor = v => v === C ? String(C) : C + ',' + v;
    const climateRowFor = v => v >= 2 && v < 4;

    // A new map.
    let s = await state();
    check(`new map starts on ${C}: only v${C} offered (picker disabled), no upgrade line, climate row hidden`,
          s.fv === C && s.look === String(C) && s.offered === String(C) && s.disabled && !s.upgrade && !s.climateRow, s);

    async function load(file) {
        await page.evaluate(() => { window.__loadedMarker = window.hexStates.size; hexStates.clear(); });
        await page.setInputFiles('#file-load-map', file);
        await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(800);
        return state();
    }

    // Order matters: each load follows one that left a DIFFERENT version
    // behind, so a value carried over from the previous map would show.
    const plan = [
        ['baseline (v2)',            F.baseline, 2],
        ['no key (cut-down)',        F.nokey,    1],
        ['v3-keyed',                 F.v3,       3],
        ['v1-keyed',                 F.v1,       1],
        ['baseline (v2) again',      F.baseline, 2],
        // solo_6_2026_11_15.json was re-saved at v0.18.3 and now carries its own key, so
        // it loads as whatever it says; the cut-down no-key fixture is the one
        // that covers files written before the flag existed.
        ['solo_6_2026_11_15.json (as saved)',   F.solo6,
            JSON.parse(fs.readFileSync(F.solo6, 'utf8')).settings.terrainFieldVersion ?? 1],
        ['v3-keyed after a v1 load', F.v3,       3],
        ['v4-keyed',                 F.v4,       4],
        ['v2 after a v4 load',       F.baseline, 2],
    ];
    for (const [label, file, want] of plan) {
        s = await load(file);
        check(`${label} loads as ${want}: offers ${offeredFor(want)}, upgrade line ${want < C ? 'shown' : 'hidden'}, ` +
              `climate row ${climateRowFor(want) ? 'shown' : 'hidden'}`,
              s.fv === want && s.look === String(want) && s.offered === offeredFor(want)
              && s.upgrade === (want < C) && s.climateRow === climateRowFor(want), s);
    }

    // The user's own changes, and they are the only things that change it.
    const toasts = [];
    await page.exposeFunction('__toast', t => toasts.push(t));
    await page.evaluate(() => { const o = window.showToast;
        window.showToast = function (t) { window.__toast(String(t)); return o && o.apply(this, arguments); }; });
    // The picker lives in the closed Settings panel, so change it as a user would.
    const pick = v => page.evaluate(v => {
        const c = document.getElementById('input-world-look');
        c.value = String(v); c.dispatchEvent(new Event('change')); }, v);
    const clickUpgrade = () => page.evaluate(() => document.getElementById('btn-world-look-upgrade').click());

    s = await load(F.baseline);
    toasts.length = 0; dialogs = 0; dialogAnswer = false;
    await pick(C);
    s = await state();
    check('refusing the upgrade question leaves the v2 map on 2, picker on v2, no toast',
          s.fv === 2 && s.look === '2' && dialogs === 1 && toasts.length === 0, { s, dialogs, toasts });
    toasts.length = 0; dialogs = 0; dialogAnswer = true;
    await pick(C);
    s = await state();
    check(`accepting it sets ${C}, hides the upgrade line and climate row, still offers v2, toasts`,
          s.fv === C && dialogs === 1 && !s.upgrade && !s.climateRow && s.offered === C + ',2'
          && toasts.some(t => new RegExp('World look changed to v' + C).test(t)), { s, dialogs, toasts });
    toasts.length = 0; dialogs = 0;
    await pick(2);
    s = await state();
    check('going back down to the file\'s v2 asks nothing, sets 2, shows the climate row again and toasts',
          s.fv === 2 && dialogs === 0 && s.upgrade && s.climateRow && toasts.some(t => /changed to v2/.test(t)), { s, dialogs, toasts });
    toasts.length = 0; dialogs = 0;
    await pick(2);
    s = await state();
    check('re-choosing the look already in force changes nothing, asks nothing, no toast',
          s.fv === 2 && dialogs === 0 && toasts.length === 0, { s, dialogs, toasts });

    s = await load(F.v1);
    dialogs = 0;
    await clickUpgrade();
    s = await state();
    check(`Upgrade on a v1 file asks, sets ${C}, keeps the climate row hidden and still offers v1`,
          s.fv === C && dialogs === 1 && !s.climateRow && s.offered === C + ',1', { s, dialogs });
    s = await load(F.baseline);
    s = await load(F.v3);
    check(`a v3 file after a v2 one offers v${C} and v3 only (the previous file\'s look is forgotten)`,
          s.fv === 3 && s.offered === C + ',3', s);

    // Climate codes: always on from v4, whatever the box says; v2/v3 follow
    // the box. A T5 Tz world with air and no temperature splits only when on.
    const tz = await page.evaluate(() => {
        const w = { tradeCodes: ['Tz'], atmosphere: '6', hydrographics: '5', size: '7' };
        const keep = [window.terrainFieldVersion, window.terrainClimateCodes];
        const on = (fv, box) => { window.terrainFieldVersion = fv; window.terrainClimateCodes = box;
                                  return !!TerrainRender.tzSplit(w); };
        const r = { v4off: on(4, false), v4on: on(4, true), v3off: on(3, false), v3on: on(3, true),
                    v1on: on(1, true) };
        [window.terrainFieldVersion, window.terrainClimateCodes] = keep;
        return r;
    });
    check('climate codes: on at v4 with the box off; v3 follows the box; never at v1',
          tz.v4off && tz.v4on && !tz.v3off && tz.v3on && !tz.v1on, tz);
    s = await load(F.baseline);
    check('loading never sets the version from the picker (v3 then baseline -> 2)', s.fv === 2 && s.look === '2', s);


    // Pins: a new pin records the version; a mismatch is stale; an old pin never is.
    const pins = await page.evaluate(() => {
        const key = TerrainPins.bodyKey(masterSeed, '__fvtest', 'Body');
        window.terrainFieldVersion = 3;
        TerrainPins.setPin(key, 0, { lat: 1, lon: 2, widthKm: 125, label: 'a' });
        const rec = TerrainPins.load(key)['0'];
        const map = { '0': rec, '1': { lat: 3, lon: 4, widthKm: 125, label: 'old', seed: masterSeed } };
        const m3 = TerrainPins.mergeSites([], map, 2, masterSeed, 3);
        const m2 = TerrainPins.mergeSites([], map, 2, masterSeed, 2);
        const none = TerrainPins.mergeSites([], map, 2, masterSeed);
        TerrainPins.clearAll(key);
        window.terrainFieldVersion = 2;
        return { recFv: rec.fieldVersion, m3: m3.map(x => x.staleField), m2: m2.map(x => x.staleField),
                 none: none.map(x => x.staleField) };
    });
    check('a new pin records the field version it was made under', pins.recFv === 3, pins);
    check('a pin is stale only under a different version; a pin with none never is',
          pins.m3[0] === false && pins.m2[0] === true && pins.m3[1] === false && pins.m2[1] === false
          && pins.none.every(x => x === false), pins);
    // The baseline's six pins predate the field: none may show stale on any version.
    const basePins = await page.evaluate(() => {
        let n = 0, stale = 0;
        for (const st of hexStates.values()) {
            const tp = st && st.terrainPins;
            if (!tp) continue;
            for (const body of Object.keys(tp)) for (const v of [2, 3]) {
                for (const s of TerrainPins.mergeSites([], tp[body], 5, masterSeed, v)) {
                    if (s.pinned) { n++; if (s.staleField) stale++; }
                }
            }
        }
        return { n, stale };
    });
    check(`baseline pins (no recorded version) are never stale (${basePins.n} checks)`,
          basePins.n > 0 && basePins.stale === 0, basePins);

    // And the chosen look is what gets saved.
    await pick(C);
    await page.evaluate(() => { window.showSaveFilePicker = undefined; });
    const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 60000 }),
        page.evaluate(() => document.getElementById('btn-save-map').click()),
    ]);
    const saved = path.join(tmp, 'saved.json');
    await dl.saveAs(saved);
    const sv = JSON.parse(fs.readFileSync(saved, 'utf8')).settings.terrainFieldVersion;
    check(`save after upgrading writes ${C}`, sv === C, { saved: sv });
    s = await load(saved);
    check(`that file loads back as ${C}`, s.fv === C && s.look === String(C), s);

    check('no page errors', errors.length === 0, errors.slice(0, 3));
    await browser.close();

    let fails = 0;
    for (const r of results) {
        if (!r.ok) fails++;
        console.log((r.ok ? 'PASS ' : 'FAIL ') + r.label + (r.ok ? '' : '  ' + JSON.stringify(r.detail)));
    }
    console.log(`${results.length - fails}/${results.length} passed`);
    fs.rmSync(tmp, { recursive: true, force: true });
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
