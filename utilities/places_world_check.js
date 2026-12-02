// ---------------------------------------------------------------------------
// WORLD PLACES - WHOLE-WORLD MAP CHECK (v0.20.0, WP4)
//
// Drives the regional map panel's mini globe and full-world locator with real
// mouse clicks: markers on both, Add place on the locator (the same toggle as
// the panel's), the shared Show GM-only places toggle, the hover readout,
// Escape with the place dialog open, and the click-to-move behaviour when Add
// place is off. Also proves the globe inset baked into the sheet carries no
// markers (only the sidebar's mini copy does), and that places are never a
// renderer input.
//
// Run from the repo root:  node utilities/places_world_check.js
// Loads sectors/regional_v2_baseline.json under its own master seed.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const SEED = 'RegionalBaseline';

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

const HELPERS = function installHelpers() {
    const pc = {};
    pc.bodyInputs = function (hexId, name) {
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
    pc.rendererHashes = function (inp, lat, lon) {
        const o = {};
        const g = document.createElement('canvas'); g.width = 700; g.height = 300;
        PlanetRenderer.renderPlanetHemispheres(g, inp.worldData, inp.seed);
        o.globe = pc.hashCanvas(g);
        const f = document.createElement('canvas');
        PlanetRenderer.renderFlatMap(f, inp.worldData, inp.seed, { projection: 'mercator' });
        o.mercator = pc.hashCanvas(f);
        const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
        const r = TerrainFrame.renderSheet({
            ctx: S.ctx, worldData: inp.worldData, worldType: S.worldType, atmCode: S.atmCode,
            seaLevel: S.seaLevel, planetRadiusKm: S.planetRadiusKm, planetReliefM: S.planetReliefM,
            latDeg: lat, lonDeg: lon, widthKm: S.widthKm, W: 480, H: 320,
            localReliefM: S.localReliefM, landformKm: S.landformKm, lightAltDeg: 38,
            hydrology: true, labels: true,
            masterSeed, hexId: inp.seed, bodyName: TerrainPins.bodyNameOf(inp.worldData.name),
        });
        o.sheet = pc.hashCanvas(r.plate);
        return o;
    };
    pc.panel = () => [...document.querySelectorAll('div')].find(d =>
        d.style.position === 'fixed' && d.style.zIndex === '10000');
    pc.locator = () => [...document.querySelectorAll('div')].find(d =>
        d.style.position === 'fixed' && d.style.zIndex === '10001');
    pc.dialog = () => [...document.querySelectorAll('div')].find(d => d.style.zIndex === '10002');
    pc.mini = () => __pc.panel().querySelector('canvas[title="Open the full-world locator"]');
    pc.big = () => __pc.locator().querySelector('canvas');
    pc.btn = (root, text) => [...(root || document).querySelectorAll('button')].find(b => b.textContent === text);
    pc.gmBox = root => [...root.querySelectorAll('label')]
        .find(l => /Show GM-only places/.test(l.textContent)).querySelector('input');
    window.__pc = pc;
};

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const context = await browser.newContext({ viewport: { width: 1700, height: 1050 } });
    await context.addInitScript(s => { localStorage.setItem('traveller_gen_seed', s); }, SEED);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());

    try {
        await page.goto(APP_URL);
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.WorldPlaces);
        await page.setInputFiles('#file-load-map', MAP);
        await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(1500);
        await page.evaluate(HELPERS);

        const target = await page.evaluate(() => {
            for (const [hexId, st] of hexStates) {
                if (!st || !st.terrainPins) continue;
                const n = SystemViewer.normalizeSystem(st);
                const mw = n && (n.worlds || []).find(w => w.type === 'Mainworld');
                if (mw && st.terrainPins[TerrainPins.bodyNameOf(mw.name)]) {
                    const pin = Object.values(st.terrainPins[TerrainPins.bodyNameOf(mw.name)])[0];
                    return { hexId, name: TerrainPins.bodyNameOf(mw.name), pin };
                }
            }
            return null;
        });
        check('found a pinned mainworld', !!target, target);
        // Since the v0.20.0 rework the file's pins arrive as places, and the
        // panel opens on the first visible place, else 0°/0°. This check was
        // written for an empty world, so it clears the converted places
        // (pinsConverted keeps them from coming back) and uses 0°/0°, where
        // the panel now opens, as its reference window.
        await page.evaluate(t => {
            const st = hexStates.get(t.hexId);
            if (st.places) { delete st.places[t.name]; if (!Object.keys(st.places).length) delete st.places; }
        }, target);
        target.pin = { lat: 0, lon: 0 };
        // Two spots well away from the pin's survey window, so the survey map
        // itself carries no marker and any change to the sheet is the inset.
        const wrap = v => ((v + 540) % 360) - 180;
        const A = { lat: +(-target.pin.lat * 0.5).toFixed(1), lon: +wrap(target.pin.lon + 180).toFixed(1) };
        const B = { lat: +(A.lat + 25).toFixed(1), lon: +wrap(target.pin.lon + 140).toFixed(1) };

        const before = await page.evaluate(t => {
            const inp = __pc.bodyInputs(t.hexId, t.name);
            window.__inp = inp;
            return __pc.rendererHashes(inp, t.pin.lat, t.pin.lon);
        }, target);

        async function waitRendered() {
            await page.waitForFunction(() => {
                const p = __pc.panel();
                if (!p) return false;
                const st = [...p.querySelectorAll('div')].find(d => /°,\s.*km\s+·/.test(d.textContent) && d.children.length === 0);
                return st && !/refining|Rendering/.test(st.textContent);
            }, null, { timeout: 120000 });
            await page.waitForTimeout(300);
        }
        const statusText = () => page.evaluate(() => [...__pc.panel().querySelectorAll('div')]
            .find(d => /°,\s.*km\s+·|Saved\./.test(d.textContent) && d.children.length === 0).textContent);
        const sheetHash = () => page.evaluate(() => __pc.hashCanvas(__pc.panel().querySelector('canvas')));
        const miniHash  = () => page.evaluate(() => __pc.hashCanvas(__pc.mini()));
        // Mouse off the map first, so the hover crosshair is not in the hash.
        const bigHash   = async () => { await page.mouse.move(2, 2); await page.waitForTimeout(50);
                                        return page.evaluate(() => __pc.hashCanvas(__pc.big())); };
        const locOpen   = () => page.evaluate(() => !!__pc.locator());
        const dlgOpen   = () => page.evaluate(() => !!__pc.dialog());
        const places    = () => page.evaluate(t => WorldPlaces.list(t.hexId, t.name), target);
        const rows = () => page.evaluate(() => [...__pc.panel().querySelectorAll('button')]
            .filter(b => b.textContent === '✎').map(b => b.parentElement.children[1].textContent));

        // Client point of a lat/lon on the locator (equirectangular, padding box).
        const clientOfLL = (lat, lon) => page.evaluate(([lat, lon]) => {
            const cv = __pc.big(), b = cv.getBoundingClientRect();
            return { x: b.left + cv.clientLeft + ((lon + 180) / 360) * cv.clientWidth,
                     y: b.top + cv.clientTop + ((90 - lat) / 180) * cv.clientHeight,
                     degPerPx: 360 / cv.clientWidth };
        }, [lat, lon]);
        async function openLocator() {
            const r = await page.evaluate(() => {
                const b = __pc.mini().getBoundingClientRect();
                return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
            });
            await page.mouse.click(r.x, r.y);
            // Wait for the detail pass so the base layer stops changing.
            await page.waitForFunction(() => __pc.locator() &&
                !/sharpening/.test(__pc.locator().textContent), null, { timeout: 120000 });
            await page.waitForTimeout(100);
        }
        async function fillAndSave({ name, gm, cat }) {
            await page.waitForFunction(() => !!__pc.dialog());
            const ll = await page.evaluate(({ name, gm, cat }) => {
                const dlg = __pc.dialog();
                if (cat) { const s = dlg.querySelector('select'); s.value = cat; s.dispatchEvent(new Event('change')); }
                dlg.querySelector('input[type=text]').value = name;
                const boxes = [...dlg.querySelectorAll('input[type=checkbox]')];
                if (gm != null) boxes[1].checked = gm;
                const nums = dlg.querySelectorAll('input[type=number]');
                const out = { lat: +nums[0].value, lon: +nums[1].value };
                __pc.btn(dlg, 'Save').click();
                return out;
            }, { name, gm, cat });
            return ll;
        }

        // ── 1. Panel at the pin, no places ──
        await page.evaluate(t => TerrainPanel.open(__inp.worldData, __inp.seed, t.name, t.hexId), target);
        await waitRendered();
        const sheet0 = await sheetHash();
        const mini0 = await miniHash();

        // ── 2. Locator opens from the mini globe; Add place is shared ──
        await openLocator();
        check('clicking the mini globe opens the locator', await locOpen());
        // Rework rulings 1, 8 and 9 (Sean, 2026-11-29).
        check('locator has Close and no Cancel', await page.evaluate(() =>
            !!__pc.btn(__pc.locator(), 'Close') && !__pc.btn(__pc.locator(), 'Cancel')));
        check('panel has no Render button and no Sites list', await page.evaluate(() =>
            !__pc.btn(__pc.panel(), 'Render') && !__pc.btn(__pc.panel(), 'Pin')
            && ![...__pc.panel().querySelectorAll('div')].some(d => d.children.length === 0 && d.textContent === 'SITES')));
        const big0 = await bigHash();
        await page.evaluate(() => __pc.btn(__pc.locator(), 'Add place').click());
        check('locator Add place turns the panel toggle on too', await page.evaluate(() =>
            !!__pc.btn(__pc.panel(), 'Adding — click the map') && !!__pc.btn(__pc.locator(), 'Adding — click the map')));
        check('locator heading says ADD A PLACE', await page.evaluate(() => /ADD A PLACE/.test(__pc.locator().textContent)));

        // ── 3. Real click places a point at the clicked lat/lon ──
        let c = await clientOfLL(A.lat, A.lon);
        await page.mouse.click(c.x, c.y);
        check('locator click in Add place mode opens the dialog', await dlgOpen());
        const dlgLL = await fillAndSave({ name: 'Farside Outpost', cat: 'outpost' });
        let ps = await places();
        const tol = c.degPerPx * 1.5;
        check(`dialog lat/lon is the clicked point (within ${tol.toFixed(2)}°)`,
              Math.abs(dlgLL.lat - A.lat) <= tol && Math.abs(wrap(dlgLL.lon - A.lon)) <= tol, { dlgLL, A });
        check('place saved', ps.length === 1 && ps[0].name === 'Farside Outpost', ps);
        check('locator stays open after saving', await locOpen() && !(await dlgOpen()));
        const big1 = await bigHash();
        check('marker drawn on the locator', big1 !== big0);
        check('marker drawn on the mini globe', await miniHash() !== mini0);
        check('panel list shows the new place', JSON.stringify(await rows()) === JSON.stringify(['Farside Outpost']), await rows());

        // ── 4. Hover readout names the place ──
        await page.mouse.move(c.x + 2, c.y + 1);
        check('hover readout names the place', await page.evaluate(() =>
            /Farside Outpost/.test(__pc.locator().textContent)));

        // ── 5. GM-only from the locator; the shared GM toggle ──
        c = await clientOfLL(B.lat, B.lon);
        await page.mouse.click(c.x, c.y);
        await fillAndSave({ name: 'Black Site', cat: 'military_base', gm: true });
        check('GM-only place saved', (await places()).length === 2);
        check('GM-only hidden on the locator', await bigHash() === big1);
        const mini1 = await miniHash();
        await page.evaluate(() => __pc.gmBox(__pc.locator()).click());
        await page.waitForTimeout(100);
        check('locator GM box ticks the panel GM box', await page.evaluate(() => __pc.gmBox(__pc.panel()).checked));
        check('GM shown: locator and mini change, list has 2 rows',
              await bigHash() !== big1 && await miniHash() !== mini1 && (await rows()).length === 2);
        await page.evaluate(() => __pc.gmBox(__pc.locator()).click());
        await page.waitForTimeout(100);
        check('GM hidden again: locator back to one marker', await bigHash() === big1 && await miniHash() === mini1);

        // ── 6. Escape with the dialog open closes only the dialog ──
        c = await clientOfLL(0, 0);
        await page.mouse.click(c.x, c.y);
        await page.waitForFunction(() => !!__pc.dialog());
        await page.keyboard.press('Escape');
        check('Escape closes the dialog, locator stays', !(await dlgOpen()) && await locOpen());
        check('cancelled dialog adds nothing', (await places()).length === 2);
        await page.keyboard.press('Escape');
        check('second Escape closes the locator, panel stays', !(await locOpen()) &&
              await page.evaluate(() => !!__pc.panel()));

        // ── 7. Add place off: a locator click moves the window and closes ──
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Adding — click the map').click());
        await openLocator();
        check('locator reopens in move mode', await page.evaluate(() =>
            !!__pc.btn(__pc.locator(), 'Add place') && /SELECT SURVEY LOCATION/.test(__pc.locator().textContent)));
        check('reopened locator still shows the marker', await bigHash() === big1);
        c = await clientOfLL(10, 20);
        await page.mouse.click(c.x, c.y);
        check('move click closes the locator without a dialog', !(await locOpen()) && !(await dlgOpen()));
        await page.waitForTimeout(200);
        await waitRendered();
        const st7 = await statusText();
        const [l7, o7] = st7.match(/-?[\d.]+/g).slice(0, 2).map(Number);
        check('survey window moved to the clicked point', Math.abs(l7 - 10) <= tol && Math.abs(o7 - 20) <= tol, st7);
        check('no new place from a move click', (await places()).length === 2);

        // ── 8. The sheet's globe inset never carries markers ──
        // Back at the pin, with both places far outside the window, the sheet
        // must equal the one drawn before any place existed: the inset comes
        // from `globe`, and only `mini` gets markers.
        await page.evaluate(() => __pc.gmBox(__pc.panel()).click());
        // The Sites list (and its Go) is gone since the v0.20.0 rework, so the
        // way back to exactly the reference point is a temporary place there:
        // its Go, then delete it, which redraws without it in the same window.
        await page.evaluate(t => {
            const tmp = WorldPlaces.add(t.hexId, t.name, { cat: 'poi', name: 'ZZ Return Point', lat: t.pin.lat, lon: t.pin.lon });
            window.__tmpPlace = tmp.place.id;
            const lab = [...__pc.panel().querySelectorAll('label')].find(l => /Show GM-only places/.test(l.textContent));
            lab.querySelector('input').dispatchEvent(new Event('change'));   // refresh the list
        }, target);
        await page.evaluate(() => {
            const row = [...__pc.panel().querySelectorAll('button')].filter(b => b.textContent === '✎')
                .map(b => b.parentElement).find(r => /ZZ Return Point/.test(r.textContent));
            [...row.querySelectorAll('button')].find(b => b.textContent === 'Go').click();
        });
        await page.waitForTimeout(200);
        await waitRendered();
        await page.evaluate(() => {
            const row = [...__pc.panel().querySelectorAll('button')].filter(b => b.textContent === '✎')
                .map(b => b.parentElement).find(r => /ZZ Return Point/.test(r.textContent));
            [...row.querySelectorAll('button')].find(b => b.textContent === '×').click();   // confirm auto-accepted
        });
        await page.waitForTimeout(200);
        check('temporary return point removed', (await places()).every(p => p.name !== 'ZZ Return Point'));
        check('sheet at the pin identical with places on the world (inset is marker-free)',
              await sheetHash() === sheet0);
        check('mini globe at the pin does show markers', await miniHash() !== mini0);

        // ── 9. Places are never a renderer input ──
        const after = await page.evaluate(t => __pc.rendererHashes(__inp, t.pin.lat, t.pin.lon), target);
        check('globe, flat map and export sheet byte-identical with places present',
              JSON.stringify(after) === JSON.stringify(before), { before, after });

        await page.evaluate(() => __pc.btn(__pc.panel(), 'Close').click());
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
