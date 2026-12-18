// ---------------------------------------------------------------------------
// PINS BECOME PLACES - LOAD CONVERSION CHECK (v0.20.0 regional map rework)
//
// Manifest §0.0.D, rework rulings 5 and 6 (Sean, 2026-11-29): an older save's
// pins become places when the file loads. Each keeps its lat/lon and label
// ("Site N" when it had none), category `poi`, slot order, after any places
// the body already had. terrainPins stays on the hex state untouched, on load
// and on every later save. state.pinsConverted marks what was converted, so a
// converted place the user deletes is not re-created at the next load.
//
// Proves it through the real file loader (#file-load-map), the app's own Save
// Map, and the IndexedDB autosave across a page reload, plus both solo_6
// saves loading clean.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/pin_conversion_check.js
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pinconv-'));
const F = {
    pins:  path.join(REPO, 'sectors', 'regional_v2_baseline.json'),   // v0.19.0.2, 6 pins
    solo6: path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),                  // v0.18.3
    v0133: path.join(REPO, 'sectors', 'solo_6_2026_05_31.json'),       // v0.13.3
};
const base = JSON.parse(fs.readFileSync(F.pins, 'utf8'));

// Edge cases layered on the real pinned file:
//  * 1-A-0105 Denjoy slot 3 loses its label  -> "Site 4"
//  * 1-A-0105 Denjoy gains slot 4 with a string lat -> skipped (the exporter
//    never gave it a sheet either)
//  * 1-A-0305 Nyuzen already has a place     -> the pin is appended after it
//  * 1-B-1102 already marks slot 0 converted -> not re-created
//  * 1-A-0802 pin carries fieldVersion 2     -> carried over
const edge = JSON.parse(JSON.stringify(base));
const H = edge.hexStates;
H['1-A-0105'].terrainPins.Denjoy['3'].label = '';
H['1-A-0105'].terrainPins.Denjoy['4'] = { lat: '12', lon: 5, label: 'Bad', seed: 'RegionalBaseline' };
H['1-A-0305'].places = { Nyuzen: [{ id: 'pexist', cat: 'city', name: 'Old City', lat: 1, lon: 2 }] };
H['1-B-1102'].pinsConverted = { 'Alibunar A-II': [0] };
H['1-A-0802'].terrainPins['Josev VI']['0'].fieldVersion = 2;
F.edge = path.join(tmp, 'edge.json');
fs.writeFileSync(F.edge, JSON.stringify(edge));
const edgePins = JSON.stringify(Object.fromEntries(
    Object.entries(edge.hexStates).filter(([, s]) => s.terrainPins).map(([h, s]) => [h, s.terrainPins])));

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

async function openApp(ctx) {
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('dialog', d => { if (d.type() === 'alert') page.errors.push('ALERT: ' + d.message()); d.accept(); });
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.WorldPlaces);
    await page.evaluate(() => { window.showSaveFilePicker = undefined; });
    return page;
}

async function load(page, file) {
    await page.evaluate(() => { hexStates.clear(); });
    await page.setInputFiles('#file-load-map', file);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(1500);   // let the post-load IndexedDB sync land
}

async function saveSingle(page) {
    const dl = page.waitForEvent('download');
    await page.evaluate(() => document.getElementById('btn-save-map').click());
    const d = await dl;
    const f = path.join(tmp, 'save_' + Date.now() + '.json');
    await d.saveAs(f);
    return f;
}

const snapshot = page => page.evaluate(() => {
    const out = { places: {}, pins: {}, conv: {} };
    hexStates.forEach((s, h) => {
        if (s && s.places) out.places[h] = s.places;
        if (s && s.terrainPins) out.pins[h] = s.terrainPins;
        if (s && s.pinsConverted) out.conv[h] = s.pinsConverted;
    });
    return out;
});

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
    let page = await openApp(ctx);

    // ── 1. File load converts ──
    await load(page, F.edge);
    let s = await snapshot(page);
    const den = (s.places['1-A-0105'] || {}).Denjoy || [];
    check('Denjoy: 2 places from slots 0 and 3, the bad pin skipped', den.length === 2, JSON.stringify(den));
    check('Denjoy slot 0 keeps its label, lat/lon, seed, date; cat poi',
        den[0] && den[0].name === 'Denjoy 1' && den[0].cat === 'poi' && den[0].lat === -70.4472
        && den[0].lon === 119.8833 && den[0].seed === 'RegionalBaseline' && den[0].createdAt === '2026-11-26'
        && den[0].fieldVersion === undefined, JSON.stringify(den[0]));
    check('Unlabelled slot 3 is named "Site 4"', den[1] && den[1].name === 'Site 4', den[1] && den[1].name);
    check('Converted places have distinct ids', den[0] && den[1] && den[0].id && den[0].id !== den[1].id);
    const nyu = (s.places['1-A-0305'] || {}).Nyuzen || [];
    check('Nyuzen: existing place first, pin appended', nyu.length === 2 && nyu[0].id === 'pexist'
        && nyu[1].name === 'Nyuzen South', JSON.stringify(nyu.map(p => p.name)));
    check('Alibunar: slot already marked converted is not re-created', !s.places['1-B-1102'],
        JSON.stringify(s.places['1-B-1102']));
    const jos = ((s.places['1-A-0802'] || {})['Josev VI'] || [])[0];
    check('Josev VI: fieldVersion carried over', jos && jos.fieldVersion === 2, JSON.stringify(jos));
    check('Igdir B-I-a moon pin converted', (((s.places['1-B-1101'] || {})['Igdir B-I-a']) || []).length === 1);
    check('terrainPins untouched after load', JSON.stringify(s.pins) === edgePins);
    check('pinsConverted marks Denjoy [0,3]', JSON.stringify((s.conv['1-A-0105'] || {}).Denjoy) === '[0,3]',
        JSON.stringify(s.conv['1-A-0105']));
    const firstIds = JSON.stringify(s.places);

    // ── 2. Save keeps terrainPins, places and the marker ──
    const saved1 = await saveSingle(page);
    const d1 = JSON.parse(fs.readFileSync(saved1, 'utf8'));
    const savedPins = JSON.stringify(Object.fromEntries(
        Object.entries(d1.hexStates).filter(([, st]) => st.terrainPins).map(([h, st]) => [h, st.terrainPins])));
    check('Saved file: terrainPins identical to the original', savedPins === edgePins);
    check('Saved file: places and pinsConverted written',
        d1.hexStates['1-A-0105'].places && d1.hexStates['1-A-0105'].pinsConverted);

    // ── 3. Reloading the saved file does not duplicate ──
    await load(page, saved1);
    s = await snapshot(page);
    check('Reload of the saved file: same places, no duplicates', JSON.stringify(s.places) === firstIds);

    // ── 4. A deleted converted place stays deleted ──
    const delOk = await page.evaluate(() => {
        const p = WorldPlaces.list('1-A-0105', 'Denjoy')[0];
        return WorldPlaces.remove('1-A-0105', 'Denjoy', p.id).ok;
    });
    const saved2 = await saveSingle(page);
    await load(page, saved2);
    s = await snapshot(page);
    const den2 = (s.places['1-A-0105'] || {}).Denjoy || [];
    check('Deleted converted place is not re-created on reload', delOk && den2.length === 1
        && den2[0].name === 'Site 4', JSON.stringify(den2.map(p => p.name)));
    check('...and its pin is still on the hex state', JSON.stringify(s.pins['1-A-0105']) ===
        JSON.stringify(edge.hexStates['1-A-0105'].terrainPins));
    // Every place deleted: the marker must still stop a re-creation.
    await page.evaluate(() => {
        for (const p of WorldPlaces.list('1-A-0105', 'Denjoy')) WorldPlaces.remove('1-A-0105', 'Denjoy', p.id);
    });
    const saved3 = await saveSingle(page);
    await load(page, saved3);
    s = await snapshot(page);
    check('All converted places deleted: none come back', !s.places['1-A-0105'], JSON.stringify(s.places['1-A-0105']));

    // ── 5. Autosave across a reload keeps ids ──
    await load(page, F.edge);
    s = await snapshot(page);
    const beforeReload = JSON.stringify(s.places);
    await page.waitForTimeout(3000);   // past the 2 s debounced autosave sync a load schedules
    await page.close();
    page = await openApp(ctx);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    s = await snapshot(page);
    check('Autosave reload: identical places (same ids)', JSON.stringify(s.places) === beforeReload);

    // ── 6. A pre-v0.20.0 autosave (pins, no places) converts, and stays put ──
    await page.evaluate(async () => {
        hexStates.forEach(st => { delete st.places; delete st.pinsConverted; });
        await dbManager.syncAllHexes();
    });
    await page.waitForTimeout(3000);   // past the 2 s debounced autosave sync a load schedules
    await page.close();
    page = await openApp(ctx);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    s = await snapshot(page);
    const auto1 = JSON.stringify(s.places);
    check('Old autosave: pins converted on startup',
        ((s.places['1-A-0105'] || {}).Denjoy || []).length === 2 && JSON.stringify(s.pins) === edgePins, auto1.slice(0, 200));
    await page.waitForTimeout(3000);   // past the 2 s debounced autosave sync a load schedules
    await page.close();
    page = await openApp(ctx);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    s = await snapshot(page);
    check('Old autosave: second startup keeps the same ids', JSON.stringify(s.places) === auto1);

    // ── 7. Older saves load clean ──
    for (const [nm, f] of [['solo_6_2026_11_15.json (v0.18.3)', F.solo6], ['solo_6_2026_05_31.json (v0.13.3)', F.v0133]]) {
        page.errors.length = 0;
        await load(page, f);
        const n = await page.evaluate(() => hexStates.size);
        check(`${nm} loads with no errors`, n > 0 && !page.errors.length, page.errors.join(' | '));
    }

    // ── 8. The regional map opens on the first visible place, else 0°/0° ──
    // (Sean, 2026-11-29.) A converted save's first place is its old first
    // pin, so Denjoy opens where it always did.
    await load(page, F.edge);
    await page.evaluate(() => {
        window.__openDenjoy = function () {
            openHexEditor('1-A-0105');
            let cap = null;
            const orig = window.openFlatMapPanel;
            window.openFlatMapPanel = (wd, seed) => { cap = { wd, seed }; };
            try {
                openWorldImagePanel();
                const p = document.getElementById('world-image-panel');
                [...p.querySelectorAll('button')].find(b => b.textContent === 'Open Map').click();
            } finally {
                window.openFlatMapPanel = orig;
                const p = document.getElementById('world-image-panel'); if (p) p.remove();
                closeHexEditor();
            }
            TerrainPanel.open(cap.wd, cap.seed, 'Denjoy', '1-A-0105');
        };
        window.__panel = () => [...document.querySelectorAll('div')].find(d =>
            d.style.position === 'fixed' && d.style.zIndex === '10000');
    });
    async function openAt() {
        await page.evaluate(() => __openDenjoy());
        const st = await page.waitForFunction(() => {
            const p = __panel(); if (!p) return null;
            const d = [...p.querySelectorAll('div')].find(d => /°,\s.*km\s+·/.test(d.textContent) && d.children.length === 0);
            return d && !/refining|Rendering/.test(d.textContent) ? d.textContent : null;
        }, null, { timeout: 120000 });
        const text = await st.jsonValue();
        await page.evaluate(() => [...__panel().querySelectorAll('button')].find(b => b.textContent === 'Close').click());
        return text;
    }
    let at = await openAt();
    check('Regional map opens on the first converted pin (-70.45°, 119.88°)', at.startsWith('-70.45°, 119.88°'), at);
    await page.evaluate(() => {
        const p = WorldPlaces.list('1-A-0105', 'Denjoy')[0];
        WorldPlaces.update('1-A-0105', 'Denjoy', p.id, { gmOnly: true });
    });
    at = await openAt();
    check('A hidden GM-only first place is skipped (opens on Site 4, 10°, 20°)', at.startsWith('10.00°, 20.00°'), at);
    await page.evaluate(() => {
        for (const p of WorldPlaces.list('1-A-0105', 'Denjoy')) WorldPlaces.remove('1-A-0105', 'Denjoy', p.id);
    });
    at = await openAt();
    check('No places: opens at 0°, 0°', /^-?0\.00°, -?0\.00°/.test(at), at);

    check('No page errors overall', !page.errors.length, page.errors.join(' | '));
    await browser.close();

    let fail = 0;
    for (const r of results) {
        if (!r.ok) fail++;
        console.log((r.ok ? 'PASS ' : 'FAIL ') + r.label + (!r.ok && r.detail ? '\n     ' + r.detail : ''));
    }
    console.log(`\n${results.length - fail}/${results.length} passed`);
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
