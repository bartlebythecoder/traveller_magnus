// ---------------------------------------------------------------------------
// ORBITAL GLOBE CHECK (ApproachViewer, 2026-12-05)
//
// The globe between the orrery and the regional map, driven with real mouse
// input, plus the renderer function it draws with:
//   * PlanetRenderer.renderApproachView, untilted, equals renderApproachFrame
//     byte for byte (field versions 1-3, wet / dry / airless, whole and in
//     row bands); a 0.001 rad tilt must differ (the control).
//   * A tilted view shows the right ground: points of a view tilted to ±50°
//     match the same ground in an equatorial view; the mirrored latitude
//     does not.
//   * The viewer's click lat/lon is that same inverse mapping.
//   * Preview first, then the sharp view at full scale once the view rests.
//   * Scroll in caps without opening the regional map; a drag turns and
//     tilts (to the pole) and opens nothing; a click dives and opens the
//     regional map at the pressed point; Escape closes.
//
// Run from the repo root:  node utilities/approach_viewer_check.js
// Loads sectors/solo_6_2026_11_15.json (v0.18.3) and sectors/solo_6_2026_05_31.json
// (v0.13.3). About two minutes.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAPS = [
    { file: path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),            hex: '18-A-0103', renderer: true },
    { file: path.join(REPO, 'sectors', 'solo_6_2026_05_31.json'), hex: '18-B-1107' },
];

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

// The mainworld (or lunar mainworld) of a hex, normalised.
const FIND_MW = `(hex) => {
    const n = SystemViewer.normalizeSystem(hexStates.get(hex));
    const w = n.worlds.find(x => x.type === 'Mainworld') ||
              n.worlds.flatMap(x => x.moons || []).find(m => m.type === 'Mainworld');
    return { n, w };
}`;

async function rendererChecks(page) {
    // Identity with renderApproachFrame, and the tilt control.
    const ident = await page.evaluate(() => {
        const picks = []; const seen = new Set();
        for (const [hex, st] of hexStates) {
            if (!st || !st.type || st.type === 'EMPTY') continue;
            const n = SystemViewer.normalizeSystem(st); if (!n) continue;
            for (const w of n.worlds.concat(n.worlds.flatMap(x => x.moons || []))) {
                if (!ExportCore.canRenderImage(w) || (w.uwp || '')[1] === '0') continue;
                const u = w.uwp || '';
                const k = u[2] === '0' ? 'airless' : u[3] >= '4' ? 'wet' : 'dry';
                if (seen.has(k)) continue; seen.add(k); picks.push({ hex, w, k });
            }
            if (seen.size >= 3) break;
        }
        const saved = window.terrainFieldVersion;
        let cases = 0, bad = [], control = Infinity;
        for (const fv of [1, 2, 3]) for (const pk of picks) for (const fi of [0, 7, 13]) {
            window.terrainFieldVersion = fv;
            const seed = PlanetRenderer.imageSeed(pk.hex, pk.w, undefined), wd = ExportCore.rendererData(pk.w);
            const L = fi * Math.PI * 2 / 24;
            const c = document.createElement('canvas'); c.width = c.height = 300;
            PlanetRenderer.renderApproachFrame(c, wd, seed, L);
            const a = c.getContext('2d').getImageData(0, 0, 300, 300).data;
            const whole = new ImageData(300, 300), bands = new ImageData(300, 300), tilt = new ImageData(300, 300);
            PlanetRenderer.renderApproachView(whole, wd, seed, { cx: 150, cy: 150, r: 146, lon: L, lat: 0 });
            PlanetRenderer.renderApproachView(bands, wd, seed, { cx: 150, cy: 150, r: 146, lon: L, lat: 0, rowEnd: 97 });
            PlanetRenderer.renderApproachView(bands, wd, seed, { cx: 150, cy: 150, r: 146, lon: L, lat: 0, rowStart: 97 });
            PlanetRenderer.renderApproachView(tilt, wd, seed, { cx: 150, cy: 150, r: 146, lon: L, lat: 0.001 });
            let d1 = 0, d2 = 0, d3 = 0;
            for (let i = 0; i < a.length; i++) {
                if (a[i] !== whole.data[i]) d1++;
                if (a[i] !== bands.data[i]) d2++;
                if (a[i] !== tilt.data[i])  d3++;
            }
            cases++;
            if (d1 || d2) bad.push(`fv${fv} ${pk.k} f${fi}: ${d1}/${d2}`);
            control = Math.min(control, d3);
        }
        window.terrainFieldVersion = saved;
        return { cases, bad, control, kinds: picks.map(p => p.k) };
    });
    check(`renderApproachView at lat 0 equals renderApproachFrame byte for byte (${ident.cases} cases: ${ident.kinds})`,
          ident.cases >= 18 && ident.bad.length === 0, ident.bad);
    check(`control: a 0.001 rad tilt changes every case (fewest bytes changed ${ident.control})`,
          ident.control > 0, ident);

    // Tilt direction: ground seen in a tilted view matches the same ground
    // in an equatorial view centred on its longitude; the mirror does not.
    // Compares chroma (colour share), which limb darkening leaves alone.
    const dir = await page.evaluate(hex => {
        let best = null;
        for (const [h, st] of hexStates) {          // a wet world: varied colours
            if (!st || !st.type || st.type === 'EMPTY') continue;
            const n = SystemViewer.normalizeSystem(st); if (!n) continue;
            const w = n.worlds.find(x => x.type === 'Mainworld' && (x.uwp || '')[3] >= '4' && (x.uwp || '')[2] >= '4');
            if (w) { best = { h, w }; break; }
        }
        const seed = PlanetRenderer.imageSeed(best.h, best.w, undefined), wd = ExportCore.rendererData(best.w);
        const S = 300, R = 146, C = 150;
        const render = (lat, lon) => { const id = new ImageData(S, S);
            PlanetRenderer.renderApproachView(id, wd, seed, { cx: C, cy: C, r: R, lon, lat }); return id.data; };
        const chroma = (d, x, y) => { const i = (y * S + x) * 4, s = d[i] + d[i + 1] + d[i + 2] + 1;
            return [d[i] / s, d[i + 1] / s, d[i + 2] / s]; };
        const out = {};
        for (const latDeg of [50, -50]) {
            const LA = latDeg * Math.PI / 180, LO = 0.7;
            const A = render(LA, LO);
            let right = 0, mirror = 0, n = 0;
            for (let ny = -0.5; ny <= 0.5; ny += 0.1) for (let nx = -0.5; nx <= 0.5; nx += 0.1) {
                const nz = Math.sqrt(1 - nx * nx - ny * ny);
                const mX = nz * Math.cos(LA) + ny * Math.sin(LA);
                const wy = -ny * Math.cos(LA) + nz * Math.sin(LA);
                const wx = mX * Math.cos(LO) - nx * Math.sin(LO);
                const wz = nx * Math.cos(LO) + mX * Math.sin(LO);
                const lat = Math.asin(wy), lon = Math.atan2(wz, wx);
                if (Math.abs(lat) > 1.2) continue;
                // In the equatorial view centred on `lon` the point is at
                // nx = 0, ny = -sin(lat) (north up); the mirror at +sin(lat).
                const B = render(0, lon);
                const a = chroma(A, Math.round(C + nx * R), Math.round(C + ny * R));
                const b = chroma(B, C, Math.round(C - Math.sin(lat) * R));
                const m = chroma(B, C, Math.round(C + Math.sin(lat) * R));
                right  += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
                mirror += Math.abs(a[0] - m[0]) + Math.abs(a[1] - m[1]) + Math.abs(a[2] - m[2]);
                n++;
            }
            out[latDeg] = { right: +right.toFixed(3), mirror: +mirror.toFixed(3), n };
        }
        return { world: best.h, out };
    });
    for (const k of Object.keys(dir.out)) {
        const o = dir.out[k];
        check(`a view tilted to ${k}° shows the right ground (${dir.world}: match ${o.right} vs mirror ${o.mirror}, ${o.n} points)`,
              o.n > 50 && o.right < o.mirror * 0.4, o);
    }

    // Lighting: with the viewer's screen-fixed sun, the visible disc is
    // mostly day side in every orientation. A pixel counts as day if it is
    // brighter under the sun than under the sun reversed. Control: the
    // world-fixed default light must leave some orientations mostly night.
    const lit = await page.evaluate(() => {
        let best = null;
        for (const [h, st] of hexStates) {
            if (!st || !st.type || st.type === 'EMPTY') continue;
            const n = SystemViewer.normalizeSystem(st); if (!n) continue;
            const w = n.worlds.find(x => x.type === 'Mainworld' && (x.uwp || '')[3] >= '4' && (x.uwp || '')[2] >= '4');
            if (w) { best = { h, w }; break; }
        }
        const seed = PlanetRenderer.imageSeed(best.h, best.w, undefined), wd = ExportCore.rendererData(best.w);
        const E = ApproachViewer.debugState().eyeLight;
        const lRaw = [-0.665, 0.342, -0.665], ll = Math.hypot(...lRaw), WORLD = lRaw.map(v => v / ll);
        const eyeToWorld = (e, LA, LO) => {
            const mX = e[2] * Math.cos(LA) + e[1] * Math.sin(LA);
            const wy = -e[1] * Math.cos(LA) + e[2] * Math.sin(LA);
            return [mX * Math.cos(LO) - e[0] * Math.sin(LO), wy, e[0] * Math.cos(LO) + mX * Math.sin(LO)];
        };
        const S = 120, C = 60, R = 58;
        const lum = (d, i) => d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29;
        const dayFrac = (LA, LO, L) => {
            const a = new ImageData(S, S), b = new ImageData(S, S);
            PlanetRenderer.renderApproachView(a, wd, seed, { cx: C, cy: C, r: R, lon: LO, lat: LA, lightDir: L });
            PlanetRenderer.renderApproachView(b, wd, seed, { cx: C, cy: C, r: R, lon: LO, lat: LA, lightDir: L.map(v => -v) });
            let day = 0, all = 0;
            for (let i = 0; i < a.data.length; i += 4) {
                if (!a.data[i + 3]) continue;
                all++; if (lum(a.data, i) > lum(b.data, i)) day++;
            }
            return day / all;
        };
        let viewMin = 1, worldMin = 1;
        for (const latD of [-80, -30, 0, 30, 80]) for (const lonD of [0, 90, 180, 270]) {
            const LA = latD * Math.PI / 180, LO = lonD * Math.PI / 180;
            viewMin  = Math.min(viewMin,  dayFrac(LA, LO, eyeToWorld(E, LA, LO)));
            worldMin = Math.min(worldMin, dayFrac(LA, LO, WORLD));
        }
        return { world: best.h, viewMin: +viewMin.toFixed(3), worldMin: +worldMin.toFixed(3) };
    });
    check(`the screen-fixed sun lights most of the disc in all 20 orientations (least ${lit.viewMin} day, ${lit.world})`,
          lit.viewMin >= 0.75, lit);
    check(`control: the world-fixed light leaves some orientation mostly dark (least ${lit.worldMin} day)`,
          lit.worldMin < 0.5, lit);
}

// The light the viewer passes keeps the same angle to the view centre and
// to screen-up whatever the view: it is fixed to the screen.
async function lightIsScreenFixed(page) {
    return page.evaluate(() => {
        const d = ApproachViewer.debugState();
        if (!d.lightDir) return { ok: false, why: 'no light' };
        const LA = d.lat, LO = d.lon;
        const centre = [Math.cos(LA) * Math.cos(LO), Math.sin(LA), Math.cos(LA) * Math.sin(LO)];
        const up     = [-Math.sin(LA) * Math.cos(LO), Math.cos(LA), -Math.sin(LA) * Math.sin(LO)];
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const L = d.lightDir, E = d.eyeLight;
        const ok = Math.abs(dot(L, L) - 1) < 1e-9 && Math.abs(dot(L, centre) - E[2]) < 1e-9 &&
                   Math.abs(dot(L, up) + E[1]) < 1e-9;
        return { ok, lat: LA, lon: LO, toCentre: dot(L, centre), toUp: dot(L, up) };
    });
}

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

    if (map.renderer) await rendererChecks(page);

    // Capture where the regional map is asked to open.
    await page.evaluate(() => {
        window.__regional = [];
        const orig = TerrainPanel.open;
        TerrainPanel.open = function (wd, seed, title, hex, opts) {
            window.__regional.push(opts && opts.at ? { lat: opts.at.lat, lon: opts.at.lon } : null);
            return orig.apply(this, arguments);
        };
    });

    // Open: the preview comes first, the sharp view follows at rest.
    const openInfo = await page.evaluate(async ([hex, findSrc]) => {
        const { n, w } = (new Function('return ' + findSrc))()(hex);
        const t0 = performance.now();
        ApproachViewer.open({ world: w, sys: n, hexId: hex });
        while (ApproachViewer.debugState().previewScale === 0) await new Promise(r => setTimeout(r, 10));
        const first = performance.now() - t0;
        const st0 = ApproachViewer.debugState();
        while (ApproachViewer.debugState().sharpScale < ApproachViewer.debugState().fullScale &&
               ApproachViewer.debugState().previewScale < ApproachViewer.debugState().fullScale &&
               performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 25));
        const st1 = ApproachViewer.debugState();
        return { first, previewMs: st0.previewMs, previewScale: st0.previewScale,
                 sharp: performance.now() - t0, sharpScale: Math.max(st1.sharpScale, st1.previewScale),
                 fullScale: st1.fullScale };
    }, [map.hex, FIND_MW]);
    check(`${tag}: the planet shows after ${openInfo.first.toFixed(0)} ms (preview ${openInfo.previewMs.toFixed(0)} ms at scale ${openInfo.previewScale.toFixed(2)})`,
          openInfo.first < 1000, openInfo);
    check(`${tag}: the sharp view reaches full scale after ${openInfo.sharp.toFixed(0)} ms`,
          openInfo.sharpScale >= openInfo.fullScale, openInfo);

    const lightOpen = await lightIsScreenFixed(page);
    check(`${tag}: on opening, the sun is fixed to the screen`, lightOpen.ok, lightOpen);

    const rect = await page.evaluate(() => {
        const r = document.querySelector('#approach-viewer-overlay canvas').getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    const cx = Math.round(rect.x + rect.w / 2), cy = Math.round(rect.y + rect.h / 2);

    // Scroll in far past the old hand-off: zoom caps, no regional map.
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(30); }
    await page.waitForTimeout(300);
    let st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: scrolling in caps the disc at ${(st.discR / st.canvasH).toFixed(2)} × height`,
          Math.abs(st.discR / st.canvasH - 0.92) < 0.001, st);
    check(`${tag}: scrolling in does not open the regional map`,
          (await page.evaluate(() => window.__regional.length)) === 0);

    // Sharp at full zoom, in slices.
    const sharpZoom = await page.evaluate(async () => {
        const t0 = performance.now();
        let half = null;
        while (ApproachViewer.debugState().sharpScale < ApproachViewer.debugState().fullScale &&
               performance.now() - t0 < 30000) {
            if (half === null && ApproachViewer.debugState().sharpScale > 0) half = performance.now() - t0;
            await new Promise(r => setTimeout(r, 25));
        }
        return { ms: performance.now() - t0, half, st: ApproachViewer.debugState() };
    });
    check(`${tag}: at full zoom the half-resolution pass lands after ${sharpZoom.half && sharpZoom.half.toFixed(0)} ms ` +
          `and the sharp view finishes after ${sharpZoom.ms.toFixed(0)} ms`,
          sharpZoom.st.sharpScale >= sharpZoom.st.fullScale, sharpZoom);

    // A drag (past the slop) turns the globe and opens nothing.
    const lonBefore = st.lon;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 60, cy, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: a drag turns the globe`, Math.abs(st.lon - lonBefore) > 0.01, { lonBefore, lon: st.lon });
    const lightTurn = await lightIsScreenFixed(page);
    check(`${tag}: after turning, the sun is still fixed to the screen`, lightTurn.ok, lightTurn);
    check(`${tag}: a drag does not open the regional map`,
          (await page.evaluate(() => window.__regional.length)) === 0);

    // A click with 3 px of jitter lands on the pressed ground.
    const px = cx + 120, py = cy - 80;
    await page.mouse.move(px, py);
    const expect = await page.evaluate(([x, y]) => ApproachViewer.latLonAt(x, y), [px - rect.x, py - rect.y]);
    await page.mouse.down();
    await page.mouse.move(px + 3, py, { steps: 2 });
    await page.mouse.up();
    st = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: the click starts the dive`, st.landing);
    await page.waitForTimeout(800);
    const got = await page.evaluate(() => window.__regional[0]);
    const panelOpen = await page.evaluate(() => TerrainPanel.isOpen && TerrainPanel.isOpen());
    check(`${tag}: the regional map opens after the dive`, panelOpen && got, got);
    check(`${tag}: it opens at the pressed lat/lon (${expect && expect.lat.toFixed(2)}, ${expect && expect.lon.toFixed(2)})`,
          got && expect && Math.abs(got.lat - expect.lat) < 1e-9 && Math.abs(got.lon - expect.lon) < 1e-9,
          { expect, got });

    await page.evaluate(() => ApproachViewer.closeRegional());
    check(`${tag}: closing the regional map leaves the globe`,
          await page.evaluate(() => ApproachViewer.isOpen()));

    // Tilt: drag down far enough to reach the north pole; then up to the south.
    // Each stroke is press, move, release; the pointer goes back unpressed
    // (a press and release in place would be a click, and land).
    const stroke = async (y0, y1) => {
        await page.mouse.move(cx, y0);
        await page.mouse.down();
        await page.mouse.move(cx, y1, { steps: 10 });
        await page.mouse.up();
    };
    for (let k = 0; k < 3; k++) await stroke(rect.y + 20, rect.y + rect.h - 20);
    await page.waitForTimeout(100);
    check(`${tag}: tilting opens nothing`, (await page.evaluate(() => window.__regional.length)) === 1);
    const north = await page.evaluate(() => ApproachViewer.facingLatLon());
    check(`${tag}: dragging down tilts the north pole to the centre (lat ${north && north.lat.toFixed(2)})`,
          north && north.lat > 89.9, north);
    const lightN = await lightIsScreenFixed(page);
    check(`${tag}: over the north pole, the sun is still fixed to the screen`, lightN.ok, lightN);
    // The viewer's lat/lon at the centre is the view latitude itself.
    const vs = await page.evaluate(() => ApproachViewer.debugState());
    check(`${tag}: the centre lat/lon is the view's own`, Math.abs(north.lat - vs.lat * 180 / Math.PI) < 1e-9, { north, vs });
    for (let k = 0; k < 6; k++) await stroke(rect.y + rect.h - 20, rect.y + 20);
    await page.waitForTimeout(100);
    const south = await page.evaluate(() => ApproachViewer.facingLatLon());
    check(`${tag}: dragging up tilts the south pole to the centre (lat ${south && south.lat.toFixed(2)})`,
          south && south.lat < -89.9, south);
    const lightS = await lightIsScreenFixed(page);
    check(`${tag}: over the south pole, the sun is still fixed to the screen`, lightS.ok, lightS);

    // While moving, no sharp work runs: a drag in progress keeps the preview.
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 40, cy + 10, { steps: 4 });
    await page.waitForTimeout(400);
    st = await page.evaluate(() => ApproachViewer.debugState());
    await page.mouse.up();
    check(`${tag}: no sharp pass runs while dragging`, st.sharpScale === 0 && st.jobRows === null, st);

    await page.keyboard.press('Escape');
    check(`${tag}: Escape closes the globe`, !(await page.evaluate(() => ApproachViewer.isOpen())));

    check(`${tag}: no page or console errors`, errors.length === 0, errors);
    await context.close();
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    try {
        for (const m of MAPS) await runMap(browser, m);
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
