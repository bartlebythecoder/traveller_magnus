// ---------------------------------------------------------------------------
// WORLD PLACES - SAVE / LOAD CHECK (v0.20.0, WP2; WP6 extends it)
//
// Proves `state.places` (hex level) and `placeCategories` (map level) survive
// every way a map leaves and comes back: the single-file save, the chunked
// save, and the IndexedDB autosave across a reload. Also proves old saves load
// with no custom categories, a file without the list does not inherit the
// previous map's, junk in the list is dropped, and Clear Canvas empties it.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/places_save_check.js
// The chunked save is forced by rewriting io_manager.js's two size constants
// as the page fetches it, so the real writer and reader run on a small map.
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'places-'));
const F = {
    pins:  path.join(REPO, 'sectors', 'regional_v2_baseline.json'),   // v0.19.0.2, has pins
    solo6: path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),                  // v0.18.3
    v0133: path.join(REPO, 'sectors', 'solo_6_2026_05_31.json'),       // v0.13.3
};
const base = JSON.parse(fs.readFileSync(F.pins, 'utf8'));
function fixture(name, mutate) {
    const d = JSON.parse(JSON.stringify(base));
    mutate(d);
    const f = path.join(tmp, name);
    fs.writeFileSync(f, JSON.stringify(d));
    return f;
}
F.junk = fixture('junk.json', d => {
    d.placeCategories = [
        { key: 'c_mono', label: '  Ancient Monolith ', icon: '◆', color: '#c49a3a', future: 7 },
        { key: 'c_mono', label: 'duplicate' },
        { key: 'starport', label: 'no c_ prefix' },
        null, 5, 'str', [1], { label: 'no key' }, { key: 'c_bare' },
    ];
});
F.garbage = fixture('garbage.json', d => { d.placeCategories = { not: 'an array' }; });

const CATS = [{ key: 'c_mono', label: 'Ancient Monolith', icon: '◆', color: '#c49a3a' }];

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

async function openApp(browser, { chunked = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
    if (chunked) {
        await ctx.route('**/js/io_manager.js', async route => {
            const res = await route.fetch();
            let body = await res.text();
            body = body.replace('const SAVE_CHUNK_THRESHOLD = 250 * 1024 * 1024;', 'const SAVE_CHUNK_THRESHOLD = 1;')
                       .replace('const SAVE_CHUNK_SIZE      = 250 * 1024 * 1024;', 'const SAVE_CHUNK_SIZE      = 200 * 1024;');
            if (!body.includes('SAVE_CHUNK_THRESHOLD = 1;')) throw new Error('chunk constant rewrite failed');
            await route.fulfill({ response: res, body });
        });
    }
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('dialog', d => {
        if (d.type() === 'alert') page.errors.push('ALERT: ' + d.message());
        d.accept();
    });
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.WorldPlaces);
    await page.evaluate(() => { window.showSaveFilePicker = undefined; });
    return { ctx, page };
}

async function load(page, files) {
    await page.evaluate(() => { hexStates.clear(); });
    await page.setInputFiles('#file-load-map', files);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(1500);   // let the post-load IndexedDB sync land
}

// Adds a custom category and one place on the first two system hexes.
async function addPlaces(page) {
    return page.evaluate((cats) => {
        window.placeCategories = cats.map(c => Object.assign({}, c));
        dbManager.savePlaceCategories();
        const hexes = [...hexStates.keys()].filter(id => !isVacantHex(id)).slice(0, 2);
        const made = hexes.map((h, i) => WorldPlaces.add(h, i ? 'Second Body' : 'Kessa',
            { cat: i ? 'c_mono' : 'starport', name: i ? 'The Monolith' : 'Kessa Highport', lat: 12.5 + i, lon: -88.1 }));
        return { hexes, ok: made.every(m => m.ok), ids: made.map(m => m.place && m.place.id) };
    }, CATS);
}

async function readBack(page, hexes) {
    return page.evaluate((hexes) => ({
        cats: window.placeCategories,
        a: WorldPlaces.list(hexes[0], 'Kessa'),
        b: WorldPlaces.list(hexes[1], 'Second Body'),
        catLabel: WorldPlaces.categoryOf('c_mono').label,
        pinsHexes: [...hexStates.values()].filter(s => s && s.terrainPins).length,
    }), hexes);
}

function samePlaces(r, made) {
    return r.a.length === 1 && r.b.length === 1 &&
           r.a[0].id === made.ids[0] && r.b[0].id === made.ids[1] &&
           r.a[0].name === 'Kessa Highport' && r.b[0].cat === 'c_mono' && r.b[0].lat === 13.5 &&
           JSON.stringify(r.cats) === JSON.stringify(CATS) && r.catLabel === 'Ancient Monolith';
}

async function saveSingle(page) {
    const dl = page.waitForEvent('download');
    await page.evaluate(() => document.getElementById('btn-save-map').click());
    const d = await dl;
    const f = path.join(tmp, 'single_' + Date.now() + '.json');
    await d.saveAs(f);
    return f;
}

async function saveChunked(page) {
    const files = [];
    page.on('download', async d => {
        const f = path.join(tmp, d.suggestedFilename());
        files.push(d.saveAs(f).then(() => f));
    });
    await page.evaluate(() => document.getElementById('btn-save-map').click());
    await page.waitForFunction(() => /Sent \d+ parts|Save incomplete/.test(document.body.innerText), null, { timeout: 120000 })
        .catch(() => {});
    await page.waitForTimeout(3000);
    return Promise.all(files);
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    try {
        // 1. A save with pins (v0.19.0.2): loads with no custom categories, pins kept.
        let { ctx, page } = await openApp(browser);
        await page.evaluate(() => indexedDB.databases && 0);
        await load(page, F.pins);
        let s = await page.evaluate(() => ({ cats: window.placeCategories,
            pins: [...hexStates.values()].filter(v => v && v.terrainPins).length }));
        check('pinned v0.19 save: placeCategories [] and 5 pinned hexes', Array.isArray(s.cats) && !s.cats.length && s.pins === 5, s);

        // 2. Add, save single file, inspect the bytes.
        const made = await addPlaces(page);
        check('places added on two hexes', made.ok && made.hexes.length === 2, made);
        const single = await saveSingle(page);
        const sj = JSON.parse(fs.readFileSync(single, 'utf8'));
        check('single file carries placeCategories', JSON.stringify(sj.placeCategories) === JSON.stringify(CATS), sj.placeCategories);
        check('single file carries places on the hex',
              sj.hexStates[made.hexes[0]].places && sj.hexStates[made.hexes[0]].places.Kessa.length === 1);
        check('single file still carries the pins',
              Object.values(sj.hexStates).filter(v => v && v.terrainPins).length === 5);

        // 3. Autosave: reload the page, IndexedDB restores both.
        await page.reload();
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => window.hexStates && window.hexStates.size > 0 && window.WorldPlaces, null, { timeout: 60000 });
        await page.waitForTimeout(1500);
        let r = await readBack(page, made.hexes);
        check('autosave restores places + categories after reload', samePlaces(r, made), r);

        // 4. A file without the list must not inherit the previous map's.
        await load(page, F.solo6);
        s = await page.evaluate(() => window.placeCategories);
        check('v0.18.3 solo_6 after a map with categories: list is []', Array.isArray(s) && !s.length, s);
        const solo = await addPlaces(page);
        check('solo_6 accepts a new place', solo.ok, solo);

        // 5. Junk is dropped, unknown fields kept; non-array becomes [].
        await load(page, F.junk);
        s = await page.evaluate(() => window.placeCategories);
        check('junk list normalised to c_mono + c_bare',
              s.length === 2 && s[0].key === 'c_mono' && s[0].label === 'Ancient Monolith' && s[0].future === 7 &&
              s[1].key === 'c_bare' && s[1].label === 'c_bare' && !('icon' in s[1]), s);
        await load(page, F.garbage);
        s = await page.evaluate(() => window.placeCategories);
        check('non-array placeCategories loads as []', Array.isArray(s) && !s.length, s);

        // 6. The saved single file loads in a fresh browser.
        await load(page, single);
        r = await readBack(page, made.hexes);
        check('saved single file loads back places + categories', samePlaces(r, made), r);

        // 7. Clear Canvas empties the list.
        await page.evaluate(() => clearCanvas());
        await page.waitForTimeout(1000);
        s = await page.evaluate(() => window.placeCategories);
        check('Clear Canvas empties placeCategories', Array.isArray(s) && !s.length, s);
        check('no page errors (main context)', !page.errors.length, page.errors);
        await ctx.close();

        // 8. Chunked writer and reader.
        ({ ctx, page } = await openApp(browser, { chunked: true }));
        await load(page, single);
        const parts = await saveChunked(page);
        const pj = parts.map(f => JSON.parse(fs.readFileSync(f, 'utf8'))).sort((a, b) => a.part - b.part);
        check('chunked save wrote 2+ parts', pj.length >= 2 && pj[0].saveType === 'chunked', parts.map(p => path.basename(p)));
        check('Part 1 carries placeCategories', JSON.stringify(pj[0].placeCategories) === JSON.stringify(CATS), pj[0].placeCategories);
        check('later parts carry no map-level list', pj.slice(1).every(p => !('placeCategories' in p)));
        await page.evaluate(() => { window.placeCategories = []; });
        await load(page, parts);
        r = await readBack(page, made.hexes);
        check('chunked parts load back places + categories', samePlaces(r, made), r);
        check('no page errors (chunked context)', !page.errors.length, page.errors);
        await ctx.close();

        // 9. The genuine v0.13.3 save.
        ({ ctx, page } = await openApp(browser));
        await load(page, F.v0133);
        s = await page.evaluate(() => window.placeCategories);
        check('v0.13.3 save: placeCategories []', Array.isArray(s) && !s.length, s);
        const old = await addPlaces(page);
        check('v0.13.3 save accepts a new place', old.ok, old);
        const oldSaved = JSON.parse(fs.readFileSync(await saveSingle(page), 'utf8'));
        check('v0.13.3 save re-saves with places + categories',
              JSON.stringify(oldSaved.placeCategories) === JSON.stringify(CATS) &&
              oldSaved.hexStates[old.hexes[0]].places.Kessa.length === 1);
        check('no page errors (v0.13.3 context)', !page.errors.length, page.errors);
        await ctx.close();
    } catch (e) {
        check('harness ran to the end', false, e.stack);
    } finally {
        await browser.close();
    }
    let pass = 0;
    for (const r of results) {
        if (r.ok) pass++;
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}` + (r.ok ? '' : `\n      ${JSON.stringify(r.detail)}`.slice(0, 600)));
    }
    console.log(`\n${pass}/${results.length} passed`);
    process.exit(pass === results.length ? 0 : 1);
})();
