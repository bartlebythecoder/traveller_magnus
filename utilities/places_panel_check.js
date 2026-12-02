// ---------------------------------------------------------------------------
// WORLD PLACES - REGIONAL MAP PANEL CHECK (v0.20.0, WP3; WP6 extends it)
//
// Drives the real regional map panel (TerrainPanel) with real mouse clicks:
// Add place, the dialog, markers on the canvas, the Show GM-only places
// toggle, the sidebar list (Go / Edit / Delete / filter / stale warning) and
// Download PNG. Also proves places are never a renderer input: the globe, the
// flat map and the sheet that the exporters render are byte-identical with and
// without places on the world.
//
// Run from the repo root:  node utilities/places_panel_check.js
// Loads sectors/regional_v2_baseline.json under its own master seed.
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const SEED = 'RegionalBaseline';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'places-panel-'));

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

const HELPERS = function installHelpers() {
    const pc = {};
    // The panel's real inputs, captured from the app's own Open Map path
    // (the same technique as utilities/regional_baseline.js).
    pc.bodyInputs = function (hexId, name, isMainworld) {
        openHexEditor(hexId);
        let cap = null;
        const orig = window.openFlatMapPanel;
        window.openFlatMapPanel = function (wd, seed) { cap = { worldData: wd, seed: seed }; };
        try {
            if (isMainworld) openWorldImagePanel();
            else {
                const btn = [...document.querySelectorAll('[data-action="open-ph"]')]
                    .find(b => (b.dataset.phName || '') === name);
                if (!btn) throw new Error('no VIEW WORLD IMAGE button for ' + name);
                btn.click();
            }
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
    // Everything a renderer makes of this body: globe, flat map, and the sheet
    // the exporters draw through TerrainFrame.renderSheet at a fixed window.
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
    // The panel's DOM, found by text, so the harness needs no test hooks.
    pc.panel = () => [...document.querySelectorAll('div')].find(d =>
        d.style.position === 'fixed' && d.style.zIndex === '10000');
    pc.btn = (root, text) => [...(root || document).querySelectorAll('button')].find(b => b.textContent === text);
    window.__pc = pc;
};

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const context = await browser.newContext({ viewport: { width: 1700, height: 1050 }, acceptDownloads: true });
    await context.addInitScript(s => { localStorage.setItem('traveller_gen_seed', s); }, SEED);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    let confirms = 0;
    page.on('dialog', d => { if (d.type() === 'confirm') confirms++; d.accept(); });

    try {
        await page.goto(APP_URL);
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.WorldPlaces);
        await page.setInputFiles('#file-load-map', MAP);
        await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(1500);
        await page.evaluate(HELPERS);

        // A pinned mainworld, so the panel opens on a known window.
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

        const before = await page.evaluate(t => {
            const inp = __pc.bodyInputs(t.hexId, t.name, true);
            window.__inp = inp;
            return __pc.rendererHashes(inp, t.pin.lat, t.pin.lon);
        }, target);

        async function openPanel() {
            await page.evaluate(t => TerrainPanel.open(__inp.worldData, __inp.seed, t.name, t.hexId), target);
            await waitRendered();
        }
        async function waitRendered() {
            await page.waitForFunction(() => {
                const p = __pc.panel();
                if (!p) return false;
                const st = [...p.querySelectorAll('div')].find(d => /°,\s.*km\s+·/.test(d.textContent) && d.children.length === 0);
                return st && !/refining|Rendering/.test(st.textContent);
            }, null, { timeout: 120000 });
            await page.waitForTimeout(300);
        }
        const canvasHash = () => page.evaluate(() => __pc.hashCanvas(__pc.panel().querySelector('canvas')));
        const statusText = () => page.evaluate(() => {
            const p = __pc.panel();
            return [...p.querySelectorAll('div')].find(d => /°,\s.*km\s+·|Saved\./.test(d.textContent) && d.children.length === 0).textContent;
        });
        // Client coordinates of a canvas pixel (the canvas is CSS-scaled).
        async function clientOf(cx, cy) {
            return page.evaluate(([cx, cy]) => {
                const cv = __pc.panel().querySelector('canvas');
                const b = cv.getBoundingClientRect();
                return { x: b.left + cv.clientLeft + cx * cv.clientWidth / cv.width,
                         y: b.top + cv.clientTop + cy * cv.clientHeight / cv.height };
            }, [cx, cy]);
        }
        // Centre of the map plate in canvas pixels (frame on: PAD_X/PAD_Y + plate/2).
        const plateCentre = () => page.evaluate(() => {
            const cv = __pc.panel().querySelector('canvas');
            const pw = cv.width - TerrainFrame.PAD_X * 2 - TerrainFrame.SIDEBAR;
            const res = +__pc.panel().querySelector('select').value;
            return { x: TerrainFrame.PAD_X + res / 2, y: TerrainFrame.PAD_Y + Math.round(res * 2 / 3) / 2, pw };
        });
        const places = () => page.evaluate(t => WorldPlaces.list(t.hexId, t.name), target);
        const rows = () => page.evaluate(() => {
            const p = __pc.panel();
            const edit = [...p.querySelectorAll('button')].filter(b => b.textContent === '✎');
            return edit.map(b => b.parentElement.children[1].textContent);
        });
        async function fillDialog({ cat, name, gm, cap, lat }) {
            await page.waitForFunction(() => [...document.querySelectorAll('div')].some(d => d.style.zIndex === '10002'));
            await page.evaluate(({ cat, name, gm, cap, lat }) => {
                const dlg = [...document.querySelectorAll('div')].find(d => d.style.zIndex === '10002');
                const sel = dlg.querySelector('select');
                if (cat != null) { sel.value = cat; sel.dispatchEvent(new Event('change')); }
                const txt = dlg.querySelector('input[type=text]');
                if (name != null) txt.value = name;
                const boxes = [...dlg.querySelectorAll('input[type=checkbox]')];   // capital, GM only
                if (cap != null) boxes[0].checked = cap;
                if (gm != null) boxes[1].checked = gm;
                if (lat != null) dlg.querySelectorAll('input[type=number]')[0].value = String(lat);
            }, { cat, name, gm, cap, lat });
        }
        const clickDialog = text => page.evaluate(text => {
            const dlg = [...document.querySelectorAll('div')].find(d => d.style.zIndex === '10002');
            __pc.btn(dlg, text).click();
        }, text);
        const dialogOpen = () => page.evaluate(() => [...document.querySelectorAll('div')].some(d => d.style.zIndex === '10002'));

        // ── 1. Open the panel at the pin; nothing placed yet ──
        await openPanel();
        const h0 = await canvasHash();
        const st1 = await statusText();
        check('panel opens with an empty places list', (await rows()).length === 0);

        // ── 2. Add place: real click at the plate centre ──
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Add place').click());
        const centre = await plateCentre();
        let c = await clientOf(centre.x, centre.y);
        await page.mouse.click(c.x, c.y);
        check('click in Add place mode opens the dialog', await dialogOpen());
        await fillDialog({ cat: 'starport', name: 'Kessa Highport', cap: true });
        await clickDialog('Save');
        let ps = await places();
        const [cLat, cLon] = st1.match(/-?[\d.]+/g).slice(0, 2).map(Number);
        check('place saved at the clicked point (the window centre, within 0.02°)',
              ps.length === 1 && Math.abs(ps[0].lat - cLat) < 0.02 &&
              Math.abs((((ps[0].lon - cLon) + 540) % 360) - 180) < 0.02, { ps, st1 });
        check('capital ignored on a starport', ps.length === 1 && !ps[0].capital, ps[0]);
        const h1 = await canvasHash();
        check('marker drawn on the canvas', h1 !== h0);
        check('Add place stays on after a placement', await page.evaluate(() =>
            !!__pc.btn(__pc.panel(), 'Adding — click the map')));

        // ── 3. A GM-only place: hidden while the toggle is off ──
        c = await clientOf(centre.x + 120, centre.y + 60);
        await page.mouse.click(c.x, c.y);
        await fillDialog({ cat: 'naval_base', name: 'Hidden Depot', gm: true });
        await clickDialog('Save');
        check('GM-only place saved', (await places()).length === 2);
        check('GM-only hidden: canvas unchanged', await canvasHash() === h1);
        check('GM-only hidden: list shows 1 row', (await rows()).length === 1, await rows());
        check('status says the GM-only place is hidden', /GM-only and hidden/.test(await statusText()));
        const gmBox = await page.evaluate(() => {
            const lab = [...__pc.panel().querySelectorAll('label')].find(l => /Show GM-only places/.test(l.textContent));
            lab.querySelector('input').click();
            return lab.querySelector('input').checked;
        });
        await page.waitForTimeout(100);
        const h2 = await canvasHash();
        check('toggle on: GM-only marker drawn, 2 rows', gmBox && h2 !== h1 && (await rows()).length === 2);

        // ── 4. Download PNG matches the screen ──
        const pngWith = path.join(tmp, 'with.png');
        let dl = page.waitForEvent('download');
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Download PNG').click());
        await (await dl).saveAs(pngWith);
        const screenPng = await page.evaluate(() => __pc.panel().querySelector('canvas').toDataURL('image/png'));
        check('Download PNG is exactly the canvas on screen (places included)',
              fs.readFileSync(pngWith).equals(Buffer.from(screenPng.split(',')[1], 'base64')));
        await page.evaluate(() => {
            const lab = [...__pc.panel().querySelectorAll('label')].find(l => /Show GM-only places/.test(l.textContent));
            lab.querySelector('input').click();
        });
        await page.waitForTimeout(100);
        check('toggle off again restores the one-marker canvas', await canvasHash() === h1);

        // ── 5. Edit: rename a stale place keeps it stale; moving it clears it ──
        await page.evaluate(t => {
            const st = hexStates.get(t.hexId);
            st.places[t.name].find(p => p.name === 'Kessa Highport').seed = 'SomeOtherSeed';
        }, target);
        await page.evaluate(() => {
            const b = [...__pc.panel().querySelectorAll('button')].find(b => b.textContent === '✎');
            b.click();
        });
        const staleMsg = await page.evaluate(() => {
            const dlg = [...document.querySelectorAll('div')].find(d => d.style.zIndex === '10002');
            return dlg.textContent;
        });
        check('edit dialog shows the stale-ground warning', /SomeOtherSeed/.test(staleMsg));
        await fillDialog({ name: 'Kessa Downport' });
        await clickDialog('Save');
        ps = await places();
        const kd = ps.find(p => p.name === 'Kessa Downport');
        check('rename saved and does NOT re-anchor (still stale)', kd && kd.seed === 'SomeOtherSeed', kd);
        check('stale row is flagged in the list', (await rows()).some(t => t.startsWith('⚠ Kessa Downport')), await rows());
        await page.evaluate(() => {
            const b = [...__pc.panel().querySelectorAll('button')].find(b => b.textContent === '✎');
            b.click();
        });
        const newLat = +(kd.lat + 0.2).toFixed(4);
        await fillDialog({ lat: newLat });
        await clickDialog('Save');
        ps = await places();
        const moved = ps.find(p => p.name === 'Kessa Downport');
        check('moving re-anchors (seed refreshed, warning gone)',
              moved.lat === newLat && moved.seed === SEED && !(await rows()).some(t => t.startsWith('⚠')), moved);

        // ── 6. Escape closes the dialog, not the panel ──
        await page.evaluate(() => {
            const b = [...__pc.panel().querySelectorAll('button')].find(b => b.textContent === '✎');
            b.click();
        });
        await page.keyboard.press('Escape');
        check('Escape closes the dialog and leaves the panel', !(await dialogOpen()) && await page.evaluate(() => !!__pc.panel()));

        // ── 7. Filter ──
        await page.evaluate(() => {
            const lab = [...__pc.panel().querySelectorAll('label')].find(l => /Show GM-only places/.test(l.textContent));
            lab.querySelector('input').click();
        });
        const filt = await page.evaluate(() => {
            const sel = [...__pc.panel().querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'naval_base'));
            const opts = [...sel.options].map(o => o.textContent);
            sel.value = 'naval_base'; sel.dispatchEvent(new Event('change'));
            return opts;
        });
        check('filter lists the categories in use', filt.length === 3 && filt[0] === 'All categories (2)', filt);
        check('filter to Naval Base shows only the depot', JSON.stringify(await rows()) === JSON.stringify(['Hidden Depot [GM]']), await rows());

        // ── 8. Go centres the map on the place ──
        await page.evaluate(() => {
            const b = [...__pc.panel().querySelectorAll('button')].find(b => b.textContent === 'Go' && b.title === 'Centre the map on this place');
            b.click();
        });
        await page.waitForTimeout(200);
        await waitRendered();
        const depot = (await places()).find(p => p.name === 'Hidden Depot');
        const st8 = await statusText();
        check('Go recentres on the place', st8.startsWith(depot.lat.toFixed(2) + '°'), { st8, depot });

        // ── 9. A drag pans with markers and throws nothing ──
        c = await clientOf(centre.x, centre.y);
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Adding — click the map').click());
        await page.mouse.move(c.x, c.y); await page.mouse.down();
        await page.mouse.move(c.x + 80, c.y + 30, { steps: 5 }); await page.mouse.up();
        await page.waitForTimeout(300);
        await waitRendered();
        check('dragging with places on the map raises no errors', !errors.length, errors);

        // ── 10. Places are never a renderer input ──
        const after = await page.evaluate(t => __pc.rendererHashes(__inp, t.pin.lat, t.pin.lon), target);
        check('globe, flat map and export sheet byte-identical with places present',
              JSON.stringify(after) === JSON.stringify(before), { before, after });

        // ── 11. Delete both; back at the pin the canvas matches the empty one ──
        const nConf = confirms;
        for (let i = 0; i < 2; i++) {
            await page.evaluate(() => {
                const sel = [...__pc.panel().querySelectorAll('select')].find(s => s.options[0] && /^All categories|^No places/.test(s.options[0].textContent));
                if (sel) { sel.value = ''; sel.dispatchEvent(new Event('change')); }
                const b = [...__pc.panel().querySelectorAll('button')].find(b => b.textContent === '×' && b.title === 'Delete this place');
                b.click();
            });
        }
        check('delete asks to confirm, and removes', confirms === nConf + 2 && (await places()).length === 0);
        check('empty places field removed from the hex state',
              await page.evaluate(t => !('places' in hexStates.get(t.hexId)), target));
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Close').click());

        // ── 12. Reopen: the GM toggle is off again ──
        await page.evaluate(t => WorldPlaces.add(t.hexId, t.name,
            { cat: 'city', name: 'Secret City', gmOnly: true, lat: t.pin.lat, lon: t.pin.lon }), target);
        await openPanel();
        const gmAgain = await page.evaluate(() => [...__pc.panel().querySelectorAll('label')]
            .find(l => /Show GM-only places/.test(l.textContent)).querySelector('input').checked);
        check('reopened panel: Show GM-only places is off', gmAgain === false);
        check('reopened panel: GM-only place not drawn', await canvasHash() === h0);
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
