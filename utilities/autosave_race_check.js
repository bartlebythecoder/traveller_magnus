// ---------------------------------------------------------------------------
// AUTOSAVE RACE CHECK (v0.20.0)
//
// dbManager.syncAllHexes() replaces every stored hex. It used to clear the
// store in one transaction and write the hexes in a second, so a page reload
// or close between the two left the autosave EMPTY (the map came back with 0
// hexes). It must be all-or-nothing: an interrupted sync keeps the previous
// autosave whole.
//
// The interruption is made deterministic by aborting the sync's transaction
// at its first hex write, which is exactly what the browser does to an
// unfinished transaction when the page goes away. A real reload straight
// after a sync is also run.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/autosave_race_check.js
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const F = {
    base:  path.join(REPO, 'sectors', 'regional_v2_baseline.json'),
    solo6: path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),
};

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

async function launch(page) {
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.dbManager);
}

async function load(page, file) {
    await page.evaluate(() => { hexStates.clear(); });
    await page.setInputFiles('#file-load-map', file);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(4000);   // the immediate sync and the 2 s debounced one both land
}

// What the hex store holds right now: the record count and a fingerprint of the keys.
const stored = page => page.evaluate(() => new Promise(res => {
    const rq = indexedDB.open('traveller_magnus');
    rq.onsuccess = () => {
        const db = rq.result;
        const k = db.transaction('hexStates', 'readonly').objectStore('hexStates').getAllKeys();
        k.onsuccess = () => { res({ n: k.result.length, first: k.result.slice(0, 3).join(',') }); db.close(); };
    };
}));

// Abort the next hex-store transaction at its first write.
const armAbort = page => page.evaluate(() => {
    const orig = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...a) {
        if (this.name === 'hexStates') {
            IDBObjectStore.prototype.put = orig;
            try { this.transaction.abort(); } catch (_) {}
            window.__aborted = true;
        }
        return orig.apply(this, a);
    };
});

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
        const page = await ctx.newPage();
        page.errors = [];
        page.on('pageerror', e => page.errors.push(String(e)));
        page.on('dialog', d => d.accept());
        await page.goto(APP_URL);
        await launch(page);

        // 1. Baseline map stored whole.
        await load(page, F.base);
        const a = await stored(page);
        const aMem = await page.evaluate(() => hexStates.size);
        check('baseline map autosaved whole', a.n === aMem && a.n > 0, { a, aMem });

        // 2. A sync interrupted at its first write keeps the previous autosave.
        await armAbort(page);
        await page.evaluate(() => window.dbManager.syncAllHexes());
        await page.waitForTimeout(1000);
        const b = await stored(page);
        check('the abort really fired', await page.evaluate(() => window.__aborted === true));
        check('interrupted sync keeps the previous autosave', b.n === a.n && b.first === a.first, { before: a, after: b });

        // 3. Interrupt a sync carrying a DIFFERENT (smaller) map: the stored map stays whole.
        await page.evaluate(() => {
            const keep = [...hexStates].slice(0, 10);
            hexStates.clear();
            for (const [k, v] of keep) hexStates.set(k, v);
        });
        await armAbort(page);
        await page.evaluate(() => window.dbManager.syncAllHexes());
        await page.waitForTimeout(1000);
        const c = await stored(page);
        check('interrupted map-switch sync keeps the old map whole', c.n === a.n && c.first === a.first, { c, base: a });

        // 4. An uninterrupted sync still replaces the store exactly.
        await page.evaluate(() => window.dbManager.syncAllHexes());
        await page.waitForTimeout(1000);
        const e = await stored(page);
        check('normal sync replaces the store with the 10-hex map', e.n === 10, e);

        // 5. Smoke test (timing-dependent): a real reload straight after a sync starts.
        await load(page, F.base);
        await page.evaluate(() => { window.dbManager.syncAllHexes(); location.reload(); });
        await page.waitForLoadState('load');
        await launch(page);
        await page.waitForTimeout(3000);
        const d = await page.evaluate(() => hexStates.size);
        check('reload during a sync restores a whole map', d === a.n || d === 10, { restored: d, base: a.n });
        check('no page errors', !page.errors.length, page.errors);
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
