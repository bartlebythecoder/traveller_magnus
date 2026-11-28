// ---------------------------------------------------------------------------
// FIELD VERSION ON LOAD - v0.19.0.2 steps 2 and 6.
//
// Proves a loaded file keeps the terrain field version it was saved with, and
// that the Terrain Model radios (Tectonic / Classic; Classic keeps the old
// #input-classic-world-images id) show it. Until v0.19.0.2,
// syncTerrainModelControl() (ui_menus.js) rewrote the version from the box -
// `checked ? 1 : TERRAIN_MODEL_DEFAULT` - straight after io_manager read the
// file, so once new maps start on 3 every version-2 map would have been
// silently upgraded on load. The v3-keyed file below is the case that fails on
// that old code even while the default is still 2.
//
// Step 6 adds the Corrected regional terrain box (ticked = 3, unticked = 2,
// hidden on Classic), the new-map default of 3, Classic remembering the map's
// Tectonic version, and pins recording the field version they were made under.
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
    solo6:    path.join(REPO, 'sectors', 'solo_6.json'),
    v1:       fixture('v1.json',    d => { d.settings.terrainFieldVersion = 1; }),
    v3:       fixture('v3.json',    d => { d.settings.terrainFieldVersion = 3; }),
    nokey:    fixture('nokey.json', d => { delete d.settings.terrainFieldVersion; }),
};

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined');

    const results = [];
    const check = (label, ok, detail) => { results.push({ label, ok, detail }); };
    const state = () => page.evaluate(() => ({
        fv: window.terrainFieldVersion,
        classic: document.getElementById('input-classic-world-images').checked,
        corrected: document.getElementById('input-corrected-regional').checked,
        shown: document.getElementById('corrected-regional-row').style.display !== 'none',
        tectonic: document.getElementById('input-tectonic-world-images').checked,
    }));

    // A new map.
    let s = await state();
    check('new map starts on 3: Classic unticked, Corrected shown and ticked',
          s.fv === 3 && !s.classic && s.corrected && s.shown, s);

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
        // solo_6.json was re-saved at v0.18.3 and now carries its own key, so
        // it loads as whatever it says; the cut-down no-key fixture is the one
        // that covers files written before the flag existed.
        ['solo_6.json (as saved)',   F.solo6,
            JSON.parse(fs.readFileSync(F.solo6, 'utf8')).settings.terrainFieldVersion ?? 1],
        ['v3-keyed after a v1 load', F.v3,       3],
    ];
    for (const [label, file, want] of plan) {
        s = await load(file);
        check(`${label} loads as ${want}: Classic ${want < 2 ? 'ticked' : 'unticked'}, ` +
              `Corrected ${want < 2 ? 'hidden' : (want >= 3 ? 'ticked' : 'unticked')}`,
              s.fv === want && s.classic === (want < 2) && s.tectonic === (want >= 2)
              && s.shown === (want >= 2)
              && s.corrected === (want >= 3), s);
    }

    // The user's own toggles, and they are the only things that change it.
    const toasts = [];
    await page.exposeFunction('__toast', t => toasts.push(t));
    await page.evaluate(() => { const o = window.showToast;
        window.showToast = function (t) { window.__toast(String(t)); return o && o.apply(this, arguments); }; });
    // The boxes live in the closed Settings panel, so toggle them as a click would.
    // Classic is one of a radio pair since v0.19.0.2: "unticking" it means
    // choosing the Tectonic radio, and change fires on that one only.
    const toggle = (id, on) => page.evaluate(([id, on]) => {
        if (id === 'input-classic-world-images' && !on) id = 'input-tectonic-world-images', on = true;
        const c = document.getElementById(id);
        c.checked = on; c.dispatchEvent(new Event('change')); }, [id, on]);

    s = await load(F.baseline);
    toasts.length = 0;
    await toggle('input-classic-world-images', true);
    s = await state();
    check('choosing Classic sets 1, unselects Tectonic, hides Corrected, toasts',
          s.fv === 1 && s.classic && !s.tectonic && !s.shown
          && toasts.some(t => /changed to Classic/.test(t)), { s, toasts });
    toasts.length = 0;
    await toggle('input-classic-world-images', false);
    s = await state();
    check('choosing Tectonic on a v2 map goes back to 2, not 3, and toasts',
          s.fv === 2 && !s.classic && s.tectonic && !s.corrected
          && toasts.some(t => /changed to Tectonic/.test(t)), { s, toasts });
    toasts.length = 0;
    await toggle('input-tectonic-world-images', true);
    s = await state();
    check('re-choosing the model already in force changes nothing and does not toast',
          s.fv === 2 && toasts.length === 0, { s, toasts });
    toasts.length = 0;
    await toggle('input-corrected-regional', true);
    s = await state();
    check('ticking Corrected sets 3, with a toast', s.fv === 3 && s.corrected && toasts.some(t => /Corrected regional terrain on/.test(t)), { s, toasts });
    toasts.length = 0;
    await toggle('input-corrected-regional', false);
    s = await state();
    check('unticking Corrected sets 2, with a toast', s.fv === 2 && !s.corrected && toasts.some(t => /Corrected regional terrain off/.test(t)), { s, toasts });
    await toggle('input-corrected-regional', true);
    await toggle('input-classic-world-images', true);
    await toggle('input-classic-world-images', false);
    s = await state();
    check('Classic round trip on a v3 map comes back to 3', s.fv === 3 && s.corrected, s);
    // A v2 map first, so a Tectonic version carried over from it would show as 2.
    s = await load(F.baseline);
    s = await load(F.v1);
    await toggle('input-classic-world-images', false);
    s = await state();
    check('unticking Classic on a v1 file gives the new-map default 3', s.fv === 3 && s.corrected && s.shown, s);
    s = await load(F.v3);
    s = await load(F.baseline);
    check('loading never sets the version from the boxes (v3 then baseline -> 2)', s.fv === 2 && !s.corrected, s);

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

    // And the toggled value is what gets saved.
    await toggle('input-corrected-regional', true);
    await page.evaluate(() => { window.showSaveFilePicker = undefined; });
    const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 60000 }),
        page.evaluate(() => document.getElementById('btn-save-map').click()),
    ]);
    const saved = path.join(tmp, 'saved.json');
    await dl.saveAs(saved);
    const sv = JSON.parse(fs.readFileSync(saved, 'utf8')).settings.terrainFieldVersion;
    check('save after ticking Corrected writes 3', sv === 3, { saved: sv });
    s = await load(saved);
    check('that file loads back as 3', s.fv === 3 && s.corrected, s);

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
