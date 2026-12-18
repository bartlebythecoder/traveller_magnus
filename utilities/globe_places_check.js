// ---------------------------------------------------------------------------
// GLOBE PLACES CHECK (ApproachViewer, 2026-12-06, globe next step 2)
//
// World Places on the orbital globe, driven with real mouse input:
//   * Markers: near-side places only; GM-only places hidden until the
//     header's "GM-only places" box is ticked; a marker sits where the
//     click mapping (latLonAt, proven against the renderer by
//     approach_viewer_check.js) reads the place's own lat/lon.
//   * A click on a marker (with 3 px of jitter) lands on the PLACE, not on
//     the pressed ground; the GM box is passed on to the regional map, and
//     a regional map opened any other way still starts with it off.
//   * The survey outline: its size is TerrainFrame.sheetSetup's width, and
//     it is drawn under the crosshair (red pixels appear with the cursor on
//     the globe and not without it).
//   * The cursor is a pointer over a marker, a crosshair elsewhere.
//   * RTT: a mainworld's places, filed under the SYSTEM name as the Hex
//     Editor files them, show on its globe, and its regional map opens
//     under that name; places filed only under the body's name still show.
//
// Shown to fail (2026-12-06): with the marker-click landing off, 4 checks
// (both maps' marker clicks); with the RTT system-name lookup off, 2.
//
// Run from the repo root:  node utilities/globe_places_check.js
// Loads sectors/solo_6_2026_11_15.json (v0.18.3) and sectors/solo_6_2026_05_31.json
// (v0.13.3). About a minute. Places are added in the test page only.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAPS = [
    { file: path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),            hex: '18-A-0103' },
    { file: path.join(REPO, 'sectors', 'solo_6_2026_05_31.json'), hex: '18-B-1107' },
];

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

const FIND_MW = `(hex) => {
    const n = SystemViewer.normalizeSystem(hexStates.get(hex));
    const w = n.worlds.find(x => x.type === 'Mainworld') ||
              n.worlds.flatMap(x => x.moons || []).find(m => m.type === 'Mainworld');
    return { n, w };
}`;

async function runMap(browser, map) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    const tag = path.basename(map.file) + ' ' + map.hex;

    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.ApproachViewer);
    await page.setInputFiles('#file-load-map', map.file);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    await page.waitForTimeout(1500);

    // Replace the world's places with four known ones: A near side, B near
    // side GM-only, C far side, D near side and a capital.
    const ids = await page.evaluate(([hex, findSrc]) => {
        const { w } = (new Function('return ' + findSrc))()(hex);
        for (const p of WorldPlaces.list(hex, w.name || '')) WorldPlaces.remove(hex, w.name || '', p.id);
        const add = f => WorldPlaces.add(hex, w.name || '', f).place.id;
        return {
            A: add({ lat: 10,  lon: 20,  cat: 'poi', name: 'Alpha' }),
            B: add({ lat: -12, lon: -18, cat: 'poi', name: 'Bravo', gmOnly: true }),
            C: add({ lat: 5,   lon: 175, cat: 'poi', name: 'Charlie' }),
            D: add({ lat: -30, lon: 30,  cat: 'city', name: 'Delta', capital: true }),
        };
    }, [map.hex, FIND_MW]);

    await page.evaluate(() => {
        window.__regional = [];
        const orig = TerrainPanel.open;
        TerrainPanel.open = function (wd, seed, title, hex, opts) {
            window.__regional.push(opts ? { at: opts.at, gm: opts.gm } : null);
            return orig.apply(this, arguments);
        };
    });

    await page.evaluate(([hex, findSrc]) => {
        const { n, w } = (new Function('return ' + findSrc))()(hex);
        ApproachViewer.open({ world: w, sys: n, hexId: hex });
    }, [map.hex, FIND_MW]);
    await page.waitForTimeout(400);

    let st = await page.evaluate(() => ApproachViewer.debugState());
    const shown = st.markers.map(m => m.id).sort();
    check(`${tag}: markers show the near-side, non-GM places only (${shown.length})`,
          JSON.stringify(shown) === JSON.stringify([ids.A, ids.D].sort()), { shown, ids });

    // Survey width = the regional map's own.
    const want = await page.evaluate(([hex, findSrc]) => {
        const { w } = (new Function('return ' + findSrc))()(hex);
        const S = TerrainFrame.sheetSetup(ExportCore.rendererData(w),
            PlanetRenderer.imageSeed(hex, w), masterSeed);
        return { widthKm: S.widthKm, radiusKm: S.planetRadiusKm };
    }, [map.hex, FIND_MW]);
    check(`${tag}: the outline is the regional map's ${Math.round(want.widthKm)} km window`,
          st.surveyKm === want.widthKm && st.radiusKm === want.radiusKm, { st, want });

    // Each marker sits where the click mapping reads its place's lat/lon.
    const round = await page.evaluate(([idA, idD]) => {
        const st = ApproachViewer.debugState(), out = [];
        for (const m of st.markers) {
            const ll = ApproachViewer.latLonAt(m.x, m.y);
            out.push({ id: m.id, ll });
        }
        // And over 300 random view-independent points, forward then inverse.
        let worst = 0;
        for (let i = 0; i < 300; i++) {
            const la = Math.asin(Math.random() * 2 - 1) * 180 / Math.PI;
            const lo = Math.random() * 360 - 180;
            const s = ApproachViewer.screenOf(la, lo);
            if (s.nz < 0.05) continue;
            const ll = ApproachViewer.latLonAt(s.x, s.y);
            const dLon = Math.abs(((ll.lon - lo + 540) % 360) - 180);
            worst = Math.max(worst, Math.abs(ll.lat - la), dLon * Math.cos(la * Math.PI / 180));
        }
        return { out, worst };
    }, [ids.A, ids.D]);
    const expectLL = { [ids.A]: [10, 20], [ids.D]: [-30, 30] };
    const markerOk = round.out.every(o => o.ll && Math.abs(o.ll.lat - expectLL[o.id][0]) < 1e-6 &&
                                           Math.abs(o.ll.lon - expectLL[o.id][1]) < 1e-6);
    check(`${tag}: each marker sits on its place's lat/lon`, markerOk, round.out);
    check(`${tag}: screen position and click lat/lon are exact inverses (worst ${round.worst.toExponential(1)}°)`,
          round.worst < 1e-6, round.worst);

    const rect = await page.evaluate(() => {
        const r = document.querySelector('#approach-viewer-overlay canvas').getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
    });

    // The GM box shows B; unticking hides it again.
    const gmBox = page.locator('#approach-viewer-overlay label', { hasText: 'GM-only places' }).locator('input');
    const placesBox = page.locator('#approach-viewer-overlay label', { hasText: /^Places$/ }).locator('input');
    check(`${tag}: the GM-only box starts unticked`, !(await gmBox.isChecked()));
    await gmBox.check();
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: ticking it shows the GM-only place`, st.markers.some(m => m.id === ids.B), st.markers);
    await gmBox.uncheck();
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: unticking hides it again`, !st.markers.some(m => m.id === ids.B), st.markers);

    // The Places box (2026-12-06): ticked at open; unticked hides every
    // marker and greys out the GM box, which keeps its tick for later.
    check(`${tag}: the Places box starts ticked, GM box usable`,
          (await placesBox.isChecked()) && st.showPlaces && st.gmDisabled === false, st);
    const mAon = st.markers.find(m => m.id === ids.A);
    await gmBox.check();
    await placesBox.uncheck();
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: unticking Places hides every marker, GM-only too`, st.markers.length === 0, st.markers);
    check(`${tag}: ... and greys out the GM box, keeping its tick`,
          st.gmDisabled === true && (await gmBox.isChecked()), st);
    // A press where A's marker was lands on the ground, not on A.
    // Whole page pixels, as a real mouse gives, so the expected lat/lon is exact.
    const hx = Math.round(rect.x + mAon.x + 4), hy = Math.round(rect.y + mAon.y + 3);
    await page.mouse.move(hx, hy);
    await page.waitForTimeout(120);
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: with places hidden the cursor over A's spot is a crosshair`, st.cursor === 'crosshair', st.cursor);
    const hidPress = await page.evaluate(([x, y]) => ApproachViewer.latLonAt(x, y), [hx - rect.x, hy - rect.y]);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(800);
    const hidReg = await page.evaluate(() => window.__regional[window.__regional.length - 1]);
    check(`${tag}: ... and a click there lands on the pressed ground, not on the hidden place`,
          hidReg && hidReg.at && hidPress && Math.abs(hidReg.at.lat - hidPress.lat) < 1e-9 &&
          Math.abs(hidReg.at.lon - hidPress.lon) < 1e-9 && !(hidReg.at.lat === 10 && hidReg.at.lon === 20),
          { hidReg, hidPress });
    await page.evaluate(() => ApproachViewer.closeRegional());
    await placesBox.check();
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: ticking Places again brings them back, with the remembered GM-only place`,
          st.markers.some(m => m.id === ids.A) && st.markers.some(m => m.id === ids.B) && st.gmDisabled === false,
          st.markers);
    await gmBox.uncheck();
    st = await page.evaluate(() => ApproachViewer.debugState());

    // Cursor: pointer on a marker, crosshair on bare ground.
    const mA = st.markers.find(m => m.id === ids.A);
    await page.mouse.move(rect.x + mA.x + 4, rect.y + mA.y + 3);
    await page.waitForTimeout(120);
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: over a marker the cursor is a pointer`, st.cursor === 'pointer', st.cursor);
    await page.mouse.move(rect.x + rect.w / 2 - 40, rect.y + rect.h / 2 + 40);
    await page.waitForTimeout(120);
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: on bare ground it is a crosshair`, st.cursor === 'crosshair', st.cursor);

    // Outline drawn: at full zoom, red pixels near the cursor with it on the
    // globe, none (or far fewer) with it off the canvas.
    const cx = Math.round(rect.x + rect.w / 2), cy = Math.round(rect.y + rect.h / 2);
    await placesBox.uncheck();          // the outline stays with places hidden
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(30); }
    const redNear = async () => page.evaluate(([x, y]) => {
        const c = document.querySelector('#approach-viewer-overlay canvas');
        const d = window.devicePixelRatio || 1, R = 40;
        const img = c.getContext('2d').getImageData(Math.round((x - R) * d), Math.round((y - R) * d),
                                                    Math.round(2 * R * d), Math.round(2 * R * d)).data;
        let n = 0;
        for (let i = 0; i < img.length; i += 4)
            if (img[i] > 200 && img[i + 1] < 110 && img[i + 2] < 110) n++;
        return n;
    }, [cx - rect.x + 60, cy - rect.y + 50]);
    await page.mouse.move(cx + 60, cy + 50);
    await page.waitForTimeout(200);
    const withCursor = await redNear();
    await page.mouse.move(rect.x + 5, rect.y - 20);        // off the canvas (header)
    await page.waitForTimeout(200);
    const without = await redNear();
    check(`${tag}: the survey outline is drawn under the crosshair, places hidden (${withCursor} red px, ${without} without)`,
          withCursor > without + 20, { withCursor, without });
    await placesBox.check();

    // Click on A with 3 px of jitter: lands on A's lat/lon, gm false. At full
    // zoom A may be off screen, so zoom back out (8 of the 12 ticks) first.
    st = await page.evaluate(() => ApproachViewer.debugState());
    const mA2 = st.markers.find(m => m.id === ids.A);
    const onDisc = mA2 && mA2.x > 30 && mA2.x < rect.w - 30 && mA2.y > 30 && mA2.y < rect.h - 30;
    if (!onDisc) {
        await page.mouse.move(cx, cy);
        for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(30); }
        st = await page.evaluate(() => ApproachViewer.debugState());
    }
    const mA3 = st.markers.find(m => m.id === ids.A);
    const pressX = rect.x + mA3.x + 5, pressY = rect.y + mA3.y - 4;
    const pressLL = await page.evaluate(([x, y]) => ApproachViewer.latLonAt(x, y), [pressX - rect.x, pressY - rect.y]);
    await page.mouse.move(pressX, pressY);
    await page.mouse.down();
    await page.mouse.move(pressX + 3, pressY, { steps: 2 });
    await page.mouse.up();
    await page.waitForTimeout(800);
    let reg = await page.evaluate(() => window.__regional[window.__regional.length - 1]);
    check(`${tag}: a click on a marker lands on the place (10, 20), not the pressed ground ` +
          `(${pressLL && pressLL.lat.toFixed(2)}, ${pressLL && pressLL.lon.toFixed(2)})`,
          reg && reg.at && reg.at.lat === 10 && reg.at.lon === 20, reg);
    check(`${tag}: with the GM box off the regional map gets gm: false`, reg && reg.gm === false, reg);
    const panelGm = async () => page.evaluate(() => {
        const lab = [...document.querySelectorAll('label')].find(l => l.textContent === 'Show GM-only places');
        return lab ? lab.querySelector('input').checked : null;
    });
    check(`${tag}: ... and its GM-only box is unticked`, (await panelGm()) === false);
    await page.evaluate(() => ApproachViewer.closeRegional());

    // GM on: click B, the regional map opens with its GM box ticked.
    await gmBox.check();
    st = await page.evaluate(() => ApproachViewer.debugState());
    const mB = st.markers.find(m => m.id === ids.B);
    await page.mouse.move(rect.x + mB.x, rect.y + mB.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(800);
    reg = await page.evaluate(() => window.__regional[window.__regional.length - 1]);
    check(`${tag}: a GM-only marker lands on its place (-12, -18) with gm: true`,
          reg && reg.at && reg.at.lat === -12 && reg.at.lon === -18 && reg.gm === true, reg);
    check(`${tag}: ... and the regional map's GM-only box is ticked`, (await panelGm()) === true);
    await page.evaluate(() => ApproachViewer.closeRegional());

    // A regional map opened without opts (the World Map's button) starts off.
    await page.evaluate(([hex, findSrc]) => {
        const { w } = (new Function('return ' + findSrc))()(hex);
        window.__plain = TerrainPanel.open(Object.assign(ExportCore.rendererData(w), { name: w.name || '' }),
            PlanetRenderer.imageSeed(hex, w), 'T', hex);
    }, [map.hex, FIND_MW]);
    await page.waitForTimeout(300);
    check(`${tag}: a regional map opened without the globe starts with GM-only off`, (await panelGm()) === false);
    await page.evaluate(() => window.__plain && window.__plain.close());

    // Reopening the globe resets the GM box and the Places box.
    await placesBox.uncheck();
    await page.keyboard.press('Escape');
    await page.evaluate(([hex, findSrc]) => {
        const { n, w } = (new Function('return ' + findSrc))()(hex);
        ApproachViewer.open({ world: w, sys: n, hexId: hex });
    }, [map.hex, FIND_MW]);
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: reopening the globe starts with Places ticked`,
          st.showPlaces && (await placesBox.isChecked()), st);
    check(`${tag}: reopening the globe starts with GM-only places hidden`,
          !st.showGm && !st.markers.some(m => m.id === ids.B) && !(await gmBox.isChecked()), st);
    await page.keyboard.press('Escape');
    check(`${tag}: Escape closes the globe`, !(await page.evaluate(() => ApproachViewer.isOpen())));

    check(`${tag}: no page or console errors`, errors.length === 0, errors);
    await context.close();
}

// RTT: a mainworld's places are filed under the hex record's name (the
// SYSTEM, "Bertelli") while the body is "Bertelli I". The globe must show
// them, open its regional map under that name, keep places filed only under
// the body's own name, and use an ordinary body's own name.
async function runRtt(browser) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => window.hexStates && window.WorldPlaces && window.ApproachViewer);
    await page.waitForTimeout(1000);
    await page.evaluate(() => {
        selectedHexes.clear();
        for (let q = 0; q < 3; q++) for (let r = 0; r < 10; r++) {
            const h = getHexId(q, r);
            hexStates.set(h, { type: 'SYSTEM_PRESENT' });
            selectedHexes.add(h);
        }
        window.runRTTMacro(true);
    });
    await page.waitForTimeout(5000);

    const res = await page.evaluate(() => {
        window.__regional = [];
        const orig = TerrainPanel.open;
        TerrainPanel.open = function (wd) { window.__regional.push(wd && wd.name); return { close() {} }; };
        let pick = null;
        for (const [h, st] of hexStates) {
            if (!st || !st.rttData || isVacantHex(h)) continue;
            const n = SystemViewer.normalizeSystem(st);
            const all = n.worlds.concat(n.worlds.flatMap(x => x.moons || []));
            const mw = all.find(w => w.type === 'Mainworld');
            const other = all.find(w => w.type !== 'Mainworld' && ExportCore.canRenderImage(w) &&
                                        (w.uwp || '')[1] !== '0' && w.name);
            if (mw && other && ExportCore.canRenderImage(mw) && (mw.uwp || '')[1] !== '0' &&
                mw.name !== st.rttData.name) { pick = { h, n, mw, other, rec: st.rttData.name }; break; }
        }
        if (!pick) return null;
        const { h, n, mw, other, rec } = pick;
        const out = { hex: h, body: mw.name, rec };
        const shown = () => ApproachViewer.debugState().markers.length;
        // 1. Filed under the system name (as the Hex Editor files them).
        WorldPlaces.add(h, rec, { lat: 5, lon: 5, cat: 'poi', name: 'Sys' });
        ApproachViewer.open({ world: mw, sys: n, hexId: h });
        out.sysShown = shown();
        ApproachViewer.close();
        // 2. Only under the body's own name: kept.
        for (const p of WorldPlaces.list(h, rec)) WorldPlaces.remove(h, rec, p.id);
        WorldPlaces.add(h, mw.name, { lat: 5, lon: 5, cat: 'poi', name: 'Own' });
        ApproachViewer.open({ world: mw, sys: n, hexId: h });
        out.ownShown = shown();
        ApproachViewer.close();
        for (const p of WorldPlaces.list(h, mw.name)) WorldPlaces.remove(h, mw.name, p.id);
        // 3. An ordinary body: its own name.
        WorldPlaces.add(h, other.name, { lat: 5, lon: 5, cat: 'poi', name: 'Other' });
        ApproachViewer.open({ world: other, sys: n, hexId: h });
        out.otherShown = shown();
        ApproachViewer.close();
        TerrainPanel.open = orig;
        out.otherName = other.name;
        return out;
    });
    if (!res) { check('RTT: found a mainworld whose body name differs from the system name', false); await context.close(); return; }
    check(`RTT ${res.hex}: a mainworld place filed under the system name "${res.rec}" shows on "${res.body}"'s globe`,
          res.sysShown === 1, res);
    check(`RTT ${res.hex}: a place filed only under the body's own name still shows`, res.ownShown === 1, res);
    check(`RTT ${res.hex}: an ordinary body "${res.otherName}" shows its own places`, res.otherShown === 1, res);

    // The regional map opened from the mainworld's globe uses the system name.
    await page.evaluate(([h]) => {
        const st = hexStates.get(h);
        const n = SystemViewer.normalizeSystem(st);
        const mw = n.worlds.concat(n.worlds.flatMap(x => x.moons || [])).find(w => w.type === 'Mainworld');
        window.__names = [];
        TerrainPanel.__orig = TerrainPanel.open;
        TerrainPanel.open = function (wd) { window.__names.push(wd && wd.name); return { close() {} }; };
        ApproachViewer.open({ world: mw, sys: n, hexId: h });
    }, [res.hex]);
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
        const c = document.querySelector('#approach-viewer-overlay canvas').getBoundingClientRect();
        return { x: c.left + c.width / 2, y: c.top + c.height / 2 };
    });
    await page.mouse.move(r.x, r.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(800);
    const names = await page.evaluate(() => { TerrainPanel.open = TerrainPanel.__orig; return window.__names; });
    check(`RTT ${res.hex}: its regional map opens under the system name "${res.rec}"`,
          names.length === 1 && names[0] === res.rec, names);
    await page.keyboard.press('Escape');
    check('RTT: no page or console errors', errors.length === 0, errors);
    await context.close();
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    try {
        for (const m of MAPS) await runMap(browser, m);
        await runRtt(browser);
    } catch (e) {
        check('run completed', false, String(e && e.stack || e));
    } finally {
        await browser.close();
    }
    let fail = 0;
    for (const r of results) {
        if (!r.ok) fail++;
        console.log((r.ok ? 'PASS ' : 'FAIL ') + r.label + (r.ok ? '' : '  ' + JSON.stringify(r.detail)));
    }
    console.log(`\n${results.length - fail}/${results.length} passed`);
    process.exit(fail ? 1 : 0);
})();
