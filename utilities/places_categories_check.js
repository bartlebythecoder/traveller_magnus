// ---------------------------------------------------------------------------
// WORLD PLACES - CUSTOM CATEGORY MANAGER CHECK (v0.20.0, WP5)
//
// Drives the real regional map panel's "Custom categories…" manager and the
// place dialog's "…" button: add, rename, re-icon, recolour and delete a
// category; duplicate names refused; delete refused while places use it, with
// a count across the whole map; the key never changes on a rename; every edit
// written to the IndexedDB autosave (proved across a page reload); Escape
// closing only the manager; markers redrawn when a category changes; and
// places still never a renderer input.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/places_categories_check.js
// Loads sectors/regional_v2_baseline.json under its own master seed.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const SEED = 'RegionalBaseline';

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

const HELPERS = function installHelpers() {
    const pc = {};
    pc.bodyInputs = function (hexId) {
        openHexEditor(hexId);
        let cap = null;
        const orig = window.openFlatMapPanel;
        window.openFlatMapPanel = function (wd, seed) { cap = { worldData: wd, seed: seed }; };
        try {
            openWorldImagePanel();
            const panel = document.getElementById('world-image-panel');
            const open = panel && [...panel.querySelectorAll('button')].find(b => b.textContent === 'Open Map');
            if (!open) throw new Error('no Open Map button');
            open.click();
        } finally {
            window.openFlatMapPanel = orig;
            const left = document.getElementById('world-image-panel');
            if (left) left.remove();
            closeHexEditor();
        }
        if (!cap) throw new Error('Open Map did not reach openFlatMapPanel');
        return cap;
    };
    function fnv(bytes) {
        let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
        for (let i = 0; i < bytes.length; i++) {
            a ^= bytes[i]; a = Math.imul(a, 0x01000193);
            b ^= bytes[i]; b = Math.imul(b, 0x01000193) ^ (b >>> 13);
        }
        return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0') + ':' + bytes.length;
    }
    pc.hashCanvas = cv => fnv(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data);
    pc.rendererHashes = function (inp) {
        const o = {};
        const g = document.createElement('canvas'); g.width = 700; g.height = 300;
        PlanetRenderer.renderPlanetHemispheres(g, inp.worldData, inp.seed);
        o.globe = pc.hashCanvas(g);
        const f = document.createElement('canvas');
        PlanetRenderer.renderFlatMap(f, inp.worldData, inp.seed, { projection: 'mercator' });
        o.mercator = pc.hashCanvas(f);
        return o;
    };
    pc.panel = () => [...document.querySelectorAll('div')].find(d =>
        d.style.position === 'fixed' && d.style.zIndex === '10000');
    pc.dialog = () => [...document.querySelectorAll('div')].find(d => d.style.zIndex === '10002');
    pc.mgr = () => document.getElementById('place-category-manager');
    pc.btn = (root, text) => [...(root || document).querySelectorAll('button')].find(b => b.textContent === text);
    pc.mgrRows = () => [...pc.mgr().querySelectorAll('[data-key]')].map(r => ({
        key: r.dataset.key, icon: r.children[0].textContent.replace('︎', ''),
        color: r.children[0].style.color, label: r.children[1].textContent, use: r.children[2].textContent,
    }));
    pc.mgrMsg = () => {
        const d = [...pc.mgr().querySelectorAll('div')].find(d => d.style.minHeight === '12px');
        return d ? d.textContent : '';
    };
    // Fill the manager form and press its Add/Save button.
    pc.mgrSubmit = function (label, icon, color) {
        const m = pc.mgr();
        const name = m.querySelector('input[type=text]');
        const ic = m.querySelectorAll('input[type=text]')[1];
        const col = m.querySelector('input[type=color]');
        if (label != null) name.value = label;
        if (icon != null) ic.value = icon;
        if (color != null) col.value = color;
        (pc.btn(m, 'Add') || pc.btn(m, 'Save')).click();
    };
    pc.mgrRowBtn = (key, text) => pc.mgr().querySelector(`[data-key="${key}"]`)
        .querySelector(`button[title="${text}"]`).click();
    pc.idbCats = () => new Promise((res, rej) => {
        const rq = indexedDB.open('traveller_magnus');
        rq.onsuccess = () => {
            const db = rq.result;
            const g = db.transaction('appState').objectStore('appState').get('placeCategories');
            g.onsuccess = () => { res(g.result); db.close(); };
            g.onerror = () => rej(g.error);
        };
        rq.onerror = () => rej(rq.error);
    });
    window.__pc = pc;
};

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    const context = await browser.newContext({ viewport: { width: 1700, height: 1050 } });
    await context.addInitScript(s => { localStorage.setItem('traveller_gen_seed', s); }, SEED);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    let confirms = 0;
    page.on('dialog', d => {
        if (d.type() === 'confirm') confirms++;
        else errors.push('UNEXPECTED ' + d.type() + ': ' + d.message());
        d.accept();
    });
    const settle = () => page.waitForTimeout(400);

    try {
        await page.goto(APP_URL);
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.WorldPlaces);
        await page.evaluate(() => { hexStates.clear(); });
        await page.setInputFiles('#file-load-map', MAP);
        await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(1500);
        await page.evaluate(HELPERS);
        check('baseline map loads with no custom categories',
              await page.evaluate(() => Array.isArray(window.placeCategories) && !window.placeCategories.length));

        // Two mainworlds: the panel opens on the first; the second carries a
        // place so the usage count must span the whole map.
        const target = await page.evaluate(() => {
            const out = [];
            for (const [hexId, st] of hexStates) {
                if (isVacantHex(hexId)) continue;
                const n = SystemViewer.normalizeSystem(st);
                const mw = n && (n.worlds || []).find(w => w.type === 'Mainworld');
                if (mw && st.terrainPins && st.terrainPins[TerrainPins.bodyNameOf(mw.name)]) {
                    out.push({ hexId, name: TerrainPins.bodyNameOf(mw.name) });
                }
                if (out.length === 2) break;
            }
            return out;
        });
        check('found two pinned mainworlds', target.length === 2, target);
        const [T, T2] = target;
        // Since the v0.20.0 rework the file's pins arrive as places. This
        // check counts places from an empty start, so clear the converted ones
        // on both worlds (pinsConverted keeps them from coming back).
        await page.evaluate(ts => ts.forEach(t => {
            const st = hexStates.get(t.hexId);
            if (st.places) { delete st.places[t.name]; if (!Object.keys(st.places).length) delete st.places; }
        }), target);

        const before = await page.evaluate(t => {
            window.__inp = __pc.bodyInputs(t.hexId);
            return __pc.rendererHashes(__inp);
        }, T);
        async function openPanel() {
            await page.evaluate(t => TerrainPanel.open(__inp.worldData, __inp.seed, t.name, t.hexId), T);
            await page.waitForFunction(() => {
                const p = __pc.panel();
                if (!p) return false;
                const st = [...p.querySelectorAll('div')].find(d => /°,\s.*km\s+·/.test(d.textContent) && d.children.length === 0);
                return st && !/refining|Rendering/.test(st.textContent);
            }, null, { timeout: 120000 });
            await settle();
        }
        const canvasHash = () => page.evaluate(() => __pc.hashCanvas(__pc.panel().querySelector('canvas')));
        const cats = () => page.evaluate(() => window.placeCategories);
        const idb = () => page.evaluate(() => __pc.idbCats());

        await openPanel();
        const h0 = await canvasHash();

        // ── 1. The manager opens from the Places section, empty ──
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Custom categories…').click());
        check('manager opens from the Places section', await page.evaluate(() => !!__pc.mgr()));
        check('manager starts empty', await page.evaluate(() =>
            /No custom categories/.test(__pc.mgr().textContent) && !__pc.mgrRows().length));

        // ── 2. Add ──
        await page.evaluate(() => __pc.mgrSubmit('Ancient Monolith', '★', '#ff2200'));
        await settle();
        let c = await cats();
        check('Add creates c_ancient_monolith with label, icon and colour',
              c.length === 1 && c[0].key === 'c_ancient_monolith' && c[0].label === 'Ancient Monolith' &&
              c[0].icon === '★' && c[0].color === '#ff2200', c);
        check('Add is in the IndexedDB autosave', JSON.stringify(await idb()) === JSON.stringify(c), await idb());
        check('manager lists it as unused', await page.evaluate(() => {
            const r = __pc.mgrRows(); return r.length === 1 && r[0].label === 'Ancient Monolith' && r[0].use === 'unused';
        }));
        check('form resets after Add', await page.evaluate(() => __pc.mgr().querySelector('input[type=text]').value === ''));

        // ── 3. Refusals: empty, core name, duplicate (any case) ──
        await page.evaluate(() => __pc.mgrSubmit('   ', null, null));
        check('empty name refused', /needs a name/.test(await page.evaluate(() => __pc.mgrMsg())) && (await cats()).length === 1);
        await page.evaluate(() => __pc.mgrSubmit('starport', null, null));
        check('a built-in name refused', /built-in/.test(await page.evaluate(() => __pc.mgrMsg())) && (await cats()).length === 1);
        await page.evaluate(() => __pc.mgrSubmit('ANCIENT monolith', null, null));
        check('a duplicate name refused, ignoring case', /already a custom/.test(await page.evaluate(() => __pc.mgrMsg())) && (await cats()).length === 1);

        // A second with a symbol-only name gets a random key; a slug clash gets _2.
        await page.evaluate(() => __pc.mgrSubmit('Ancient-Monolith!', '●', '#00ff00'));
        await page.evaluate(() => __pc.mgrSubmit('☢☢', null, null));
        c = await cats();
        check('slug clash gets _2; symbol-only name gets a random c_ key',
              c.length === 3 && c[1].key === 'c_ancient_monolith_2' && /^c_[0-9a-f]{6}$/.test(c[2].key), c.map(x => x.key));

        // ── 4. Escape closes only the manager ──
        await page.keyboard.press('Escape');
        check('Escape closes the manager, panel stays',
              await page.evaluate(() => !__pc.mgr() && !!__pc.panel()));

        // ── 5. From the place dialog: "…" makes a category and selects it ──
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Add place').click());
        const centre = await page.evaluate(() => {
            const cv = __pc.panel().querySelector('canvas');
            const res = +__pc.panel().querySelector('select').value;
            const x = TerrainFrame.PAD_X + res / 2, y = TerrainFrame.PAD_Y + Math.round(res * 2 / 3) / 2;
            const b = cv.getBoundingClientRect();
            return { x: b.left + cv.clientLeft + x * cv.clientWidth / cv.width,
                     y: b.top + cv.clientTop + y * cv.clientHeight / cv.height };
        });
        await page.mouse.click(centre.x, centre.y);
        check('Add place click opens the dialog', await page.evaluate(() => !!__pc.dialog()));
        const dlgOpts = await page.evaluate(() => [...__pc.dialog().querySelector('select').options]
            .filter(o => o.parentElement.label === 'Custom').map(o => o.value));
        check('dialog lists the custom categories', dlgOpts.length === 3, dlgOpts);
        await page.evaluate(() => __pc.btn(__pc.dialog(), '…').click());
        check('dialog "…" opens the manager on top', await page.evaluate(() => !!__pc.mgr() && !!__pc.dialog()));
        await page.evaluate(() => __pc.mgrSubmit('Shrine', '⚑', '#3366ff'));
        await settle();
        check('new category is picked in the dialog at once',
              await page.evaluate(() => __pc.dialog().querySelector('select').value) === 'c_shrine');
        await page.keyboard.press('Escape');
        check('Escape closes the manager and leaves the place dialog',
              await page.evaluate(() => !__pc.mgr() && !!__pc.dialog()));
        await page.evaluate(() => { __pc.dialog().querySelector('input[type=text]').value = 'Hill Shrine'; });
        await page.evaluate(() => __pc.btn(__pc.dialog(), 'Save').click());
        await settle();
        let ps = await page.evaluate(t => WorldPlaces.list(t.hexId, t.name), T);
        check('place saved in the custom category', ps.length === 1 && ps[0].cat === 'c_shrine', ps);
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Adding — click the map').click());
        const hPlace = await canvasHash();
        check('its marker is drawn', hPlace !== h0);
        check('list row uses the category label as its icon colour',
              await page.evaluate(() => {
                  const b = [...__pc.panel().querySelectorAll('button')].find(b => b.title === 'Edit this place');
                  return b.parentElement.children[0].style.color;
              }) === 'rgb(51, 102, 255)');

        // ── 6. Rename + recolour: key fixed, markers and list follow ──
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Custom categories…').click());
        check('manager counts the place', await page.evaluate(() =>
            __pc.mgrRows().find(r => r.key === 'c_shrine').use === '1 place'));
        await page.evaluate(() => __pc.mgrRowBtn('c_shrine', 'Edit this category'));
        check('Edit fills the form', await page.evaluate(() =>
            __pc.mgr().querySelector('input[type=text]').value === 'Shrine' && !!__pc.btn(__pc.mgr(), 'Save')));
        await page.evaluate(() => __pc.mgrSubmit('Holy Shrine', '✪', '#ffcc00'));
        await settle();
        c = await cats();
        const sh = c.find(x => x.key === 'c_shrine');
        check('rename keeps the key, changes label, icon and colour',
              sh && sh.label === 'Holy Shrine' && sh.icon === '✪' && sh.color === '#ffcc00' && !c.some(x => x.key === 'c_holy_shrine'), c);
        check('edit is in the IndexedDB autosave', JSON.stringify(await idb()) === JSON.stringify(c));
        ps = await page.evaluate(t => WorldPlaces.list(t.hexId, t.name), T);
        check('the place still points at the same key', ps[0].cat === 'c_shrine');
        const hRecolour = await canvasHash();
        check('the marker redraws with the new look', hRecolour !== hPlace && hRecolour !== h0);
        check('renaming to its own name in another case is allowed', await page.evaluate(() => {
            __pc.mgrRowBtn('c_shrine', 'Edit this category');
            __pc.mgrSubmit('HOLY SHRINE', null, null);
            return window.placeCategories.find(x => x.key === 'c_shrine').label === 'HOLY SHRINE';
        }));

        // ── 7. Delete refused while in use, counted across the map ──
        await page.evaluate(t => WorldPlaces.add(t.hexId, 'Some Moon', { cat: 'c_shrine', name: 'Moon Shrine', lat: 1, lon: 2, gmOnly: true }), T2);
        await page.evaluate(() => { __pc.mgr().remove(); });   // reopen so the counts are fresh
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Custom categories…').click());
        check('count spans the map, GM-only included', await page.evaluate(() =>
            __pc.mgrRows().find(r => r.key === 'c_shrine').use === '2 places'));
        const nConf = confirms;
        await page.evaluate(() => __pc.mgrRowBtn('c_shrine', 'Delete this category'));
        const refusal = await page.evaluate(() => __pc.mgrMsg());
        check('delete of a used category refused with a count',
              /used by 2 places on 2 worlds/.test(refusal) && (await cats()).some(x => x.key === 'c_shrine') && confirms === nConf, refusal);
        const api = await page.evaluate(() => WorldPlaces.removeCategory('c_shrine'));
        check('the API refuses it too', !api.ok && api.usage.places === 2 && api.usage.worlds === 2, api);

        // ── 8. Delete an unused one: confirm, gone, autosaved ──
        await page.evaluate(() => __pc.mgrRowBtn('c_ancient_monolith_2', 'Delete this category'));
        await settle();
        c = await cats();
        check('unused category deleted after a confirm',
              confirms === nConf + 1 && !c.some(x => x.key === 'c_ancient_monolith_2') && c.length === 3, c.map(x => x.key));
        check('delete is in the IndexedDB autosave', JSON.stringify(await idb()) === JSON.stringify(c));

        // Once its places are gone, the used one can go too.
        await page.evaluate(([t, t2]) => {
            for (const [h, b] of [[t.hexId, t.name], [t2.hexId, 'Some Moon']]) {
                for (const p of WorldPlaces.list(h, b)) WorldPlaces.remove(h, b, p.id);
            }
        }, [T, T2]);
        check('with no places left it can be deleted', await page.evaluate(() => WorldPlaces.removeCategory('c_shrine').ok));
        await page.keyboard.press('Escape');

        // ── 9. Places are never a renderer input ──
        const after = await page.evaluate(() => __pc.rendererHashes(__inp));
        check('globe and flat map byte-identical after all the category edits',
              JSON.stringify(after) === JSON.stringify(before), { before, after });
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Close').click());

        // ── 10. The autosave survives a reload ──
        const keep = await cats();
        await page.reload();
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => window.hexStates && window.hexStates.size > 0 && window.WorldPlaces, null, { timeout: 60000 });
        await page.waitForTimeout(1500);
        const back = await cats();
        check('categories restored from the autosave after a reload',
              JSON.stringify(back) === JSON.stringify(keep) && back.length === 2, { keep, back });

        check('no page errors', !errors.length, errors);
    } catch (e) {
        check('harness ran to the end', false, e.stack);
    } finally {
        await browser.close();
    }
    let pass = 0;
    for (const r of results) {
        if (r.ok) pass++;
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}` + (r.ok ? '' : `\n      ${JSON.stringify(r.detail)}`.slice(0, 700)));
    }
    console.log(`\n${pass}/${results.length} passed`);
    process.exit(pass === results.length ? 0 : 1);
})();
