// ---------------------------------------------------------------------------
// MASTER SEED - SAVE / LOAD CHECK (v0.20.0, World Places WP11)
//
// Proves the top-level `masterSeed` field is written by every save (single
// file, chunked Part 1, IndexedDB autosave) and that loading a file with one
// replaces the browser's seed, while a file without one (or with junk in it)
// leaves the browser's seed alone, as every older file always has.
// Also proves the WP10 sample loads under its own seed, so none of its places
// shows stale ground in a browser whose seed is still the default.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/seed_save_check.js
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seed-'));
const F = {
    pins:   path.join(REPO, 'sectors', 'regional_v2_baseline.json'),   // v0.19.0.2
    solo6:  path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),                  // v0.18.3
    v0133:  path.join(REPO, 'sectors', 'solo_6_2026_05_31.json'),       // v0.13.3
    sample: path.join(REPO, 'sectors', 'places_release1_sample.json'),  // WP10's save
};
const base = JSON.parse(fs.readFileSync(F.pins, 'utf8'));
function fixture(name, mutate) {
    const d = JSON.parse(JSON.stringify(base));
    mutate(d);
    const f = path.join(tmp, name);
    fs.writeFileSync(f, JSON.stringify(d));
    return f;
}
F.withSeed = fixture('with_seed.json', d => { d.masterSeed = 'FileSeed'; });
F.numSeed  = fixture('num_seed.json',  d => { d.masterSeed = 5; });
F.emptySeed = fixture('empty_seed.json', d => { d.masterSeed = ''; });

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
    page.on('console', m => {
        if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text());
        // The autosave reader swallows its own throws into a warning, then starts fresh.
        if (m.type() === 'warning' && m.text().includes('[DB]')) page.errors.push('DB WARN: ' + m.text());
    });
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

// The seed as every reader sees it: the global, the settings box, localStorage.
const seedNow = page => page.evaluate(() => ({
    g: masterSeed,
    input: document.getElementById('input-seed').value,
    ls: localStorage.getItem('traveller_gen_seed'),
}));
const allAre = (s, v) => s.g === v && s.input === v && s.ls === v;

// The seed as the user sets it: typing in the settings box.
async function typeSeed(page, v) {
    await page.evaluate(v => {
        const el = document.getElementById('input-seed');
        el.value = v;
        el.dispatchEvent(new Event('input'));
    }, v);
}

async function dbSeed(page) {
    return page.evaluate(() => new Promise(res => {
        const rq = indexedDB.open('traveller_magnus');
        rq.onsuccess = () => {
            const db = rq.result;
            const g = db.transaction('appState', 'readonly').objectStore('appState').get('masterSeed');
            g.onsuccess = () => { res(g.result); db.close(); };
            g.onerror = () => { res('ERR'); db.close(); };
        };
        rq.onerror = () => res('NO DB');
    }));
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
        let { ctx, page } = await openApp(browser);

        // 1. A file without a seed keeps the browser's (v0.18.3 and v0.13.3 saves).
        await typeSeed(page, 'BrowserSeed');
        await load(page, F.solo6);
        let s = await seedNow(page);
        check('v0.18.3 solo_6 (no seed) keeps the browser seed', allAre(s, 'BrowserSeed'), s);
        await load(page, F.v0133);
        s = await seedNow(page);
        check('v0.13.3 save (no seed) keeps the browser seed', allAre(s, 'BrowserSeed'), s);

        // 2. A file with a seed replaces it everywhere.
        await load(page, F.withSeed);
        s = await seedNow(page);
        check('file seed replaces global, settings box and localStorage', allAre(s, 'FileSeed'), s);
        check('file seed reaches the autosave', (await dbSeed(page)) === 'FileSeed', await dbSeed(page));

        // 3. Junk seeds are ignored.
        await load(page, F.numSeed);
        s = await seedNow(page);
        check('numeric masterSeed is ignored', allAre(s, 'FileSeed'), s);
        await load(page, F.emptySeed);
        s = await seedNow(page);
        check('empty masterSeed is ignored', allAre(s, 'FileSeed'), s);

        // 4. Save writes the current seed at the top level.
        await typeSeed(page, 'Saved Seed 42');
        const single = await saveSingle(page);
        const sj = JSON.parse(fs.readFileSync(single, 'utf8'));
        check('single file carries masterSeed at the top level', sj.masterSeed === 'Saved Seed 42', sj.masterSeed);
        check('settings block holds no seed', !('masterSeed' in (sj.settings || {})));

        // 5. Autosave across a reload, with localStorage deliberately out of step.
        check('typed seed reaches the autosave', (await dbSeed(page)) === 'Saved Seed 42', await dbSeed(page));
        // No settling wait on purpose: this reload lands inside the debounced hex
        // sync that the last load scheduled, which emptied the autosave before
        // syncAllHexes became one transaction (see autosave_race_check.js).
        await page.evaluate(() => localStorage.setItem('traveller_gen_seed', 'Stale'));
        await page.reload();
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => window.hexStates && window.hexStates.size > 0 && window.WorldPlaces, null, { timeout: 60000 })
            .catch(async e => { throw new Error(e.message + ' | ' + JSON.stringify(await page.evaluate(() => ({ n: hexStates.size, seed: masterSeed }))) + ' | ' + page.errors.join(' / ')); });
        await page.waitForTimeout(1500);
        s = await seedNow(page);
        check('reload restores the map seed from the autosave', allAre(s, 'Saved Seed 42'), s);

        // 6. The saved file brings its seed back after the seed was changed.
        await typeSeed(page, 'Elsewhere');
        await load(page, single);
        s = await seedNow(page);
        check('saved single file restores its seed', allAre(s, 'Saved Seed 42'), s);
        check('no page errors (main context)', !page.errors.length, page.errors);
        await ctx.close();

        // 7. Chunked writer and reader.
        ({ ctx, page } = await openApp(browser, { chunked: true }));
        await load(page, single);
        const parts = await saveChunked(page);
        const pj = parts.map(f => JSON.parse(fs.readFileSync(f, 'utf8'))).sort((a, b) => a.part - b.part);
        check('chunked save wrote 2+ parts', pj.length >= 2 && pj[0].saveType === 'chunked', parts.map(p => path.basename(p)));
        check('Part 1 carries masterSeed', pj[0].masterSeed === 'Saved Seed 42', pj[0].masterSeed);
        check('later parts carry no seed', pj.slice(1).every(p => !('masterSeed' in p)));
        await typeSeed(page, 'Elsewhere');
        await load(page, parts);
        s = await seedNow(page);
        check('chunked parts restore the seed', allAre(s, 'Saved Seed 42'), s);
        check('no page errors (chunked context)', !page.errors.length, page.errors);
        await ctx.close();

        // 8. The WP10 sample, opened in a fresh browser on the default seed.
        ({ ctx, page } = await openApp(browser));
        const before = await seedNow(page);
        await load(page, F.sample);
        s = await seedNow(page);
        const fileSeed = JSON.parse(fs.readFileSync(F.sample, 'utf8')).masterSeed;
        check('sample file holds masterSeed RegionalBaseline', fileSeed === 'RegionalBaseline', fileSeed);
        check('fresh browser (' + before.g + ') takes the sample seed', allAre(s, 'RegionalBaseline'), s);
        const st = await page.evaluate(() => {
            let n = 0, stale = 0;
            for (const [h, state] of hexStates) {
                if (!state || !state.places) continue;
                for (const body of Object.keys(state.places)) {
                    for (const p of WorldPlaces.list(h, body)) {
                        n++;
                        const r = WorldPlaces.staleness(p);
                        if (r.stale) stale++;
                    }
                }
            }
            return { n, stale };
        });
        check('sample: 11 places, none on stale ground', st.n === 11 && st.stale === 0, st);
        check('no page errors (sample context)', !page.errors.length, page.errors);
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
