// ---------------------------------------------------------------------------
// WORLD PLACES - WORLD MAP AND WORLD IMAGE CHECK (v0.20.0, WP12)
//
// Places are drawn, view-only, on the world image (both hemispheres) and on
// the World Map's four projections. This check covers:
//   * PlanetRenderer.projectPoint against each renderer: an exact round trip
//     through the renderer's own per-pixel inverse, AND a land/sea test that
//     uses the renderer's real image and PlanetRenderer.heightAt (so a forward
//     map that merely agrees with a copied inverse cannot pass on its own).
//   * The panels, by real clicks: markers at each place on the globe and on
//     every projection, the GM-only toggle (off at open, hides on canvas,
//     notes the count), Download Map = the canvas on screen with and without
//     GM-only places, redraw after the regional map closes, a moon via the
//     body-row path, and an old save with no places (row hidden, no errors).
//   * Places are never a renderer input: renderer hashes identical with the
//     places present and with them removed.
//
// Run from the repo root:  node utilities/places_worldmap_check.js
// Loads sectors/places_release1_sample.json (its own masterSeed applies).
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const os = require('os');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAP = path.join(REPO, 'sectors', 'places_release1_sample.json');
const OLD = path.join(REPO, 'sectors', 'solo_6_2026_05_31.json');
const MW_HEX = '1-A-0105';      // Denjoy: 6 places, one GM-only, one capital, one custom
const MOON_HEX = '1-A-0103';    // Rutland A-IV-a (GM-only) is a moon
const MOON = 'Rutland A-IV-a';

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

const HELPERS = function installHelpers() {
    const pc = {};
    function fnv(bytes) {
        let a = 0x811c9dc5;
        for (let i = 0; i < bytes.length; i++) { a ^= bytes[i]; a = Math.imul(a, 0x01000193); }
        return (a >>> 0).toString(16) + ':' + bytes.length;
    }
    pc.hash = cv => fnv(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data);
    pc.panel = () => document.getElementById('world-image-panel');
    pc.canvas = () => pc.panel().querySelector('canvas');
    pc.showLabel = () => [...pc.panel().querySelectorAll('label')].find(l => l.textContent.trim() === 'Show places');
    pc.gmLabel = () => [...pc.panel().querySelectorAll('label')].find(l => /Show GM-only places/.test(l.textContent));
    pc.row = () => { const l = pc.gmLabel(); return l && l.parentElement; };
    // Inputs the panels render from, caught on the way to openFlatMapPanel.
    pc.mwInputs = function (hexId) {
        openHexEditor(hexId);
        let cap = null;
        const orig = window.openFlatMapPanel;
        window.openFlatMapPanel = function (wd, seed) { cap = { worldData: wd, seed }; };
        try {
            openWorldImagePanel();
            [...pc.panel().querySelectorAll('button')].find(b => b.textContent === 'Open Map').click();
        } finally {
            window.openFlatMapPanel = orig;
            const left = pc.panel(); if (left) left.remove();
            closeHexEditor();
        }
        return cap;
    };
    // Pixels changed by markers within r px of (x, y) on the panel canvas,
    // against a clean render of the same image placed at (ox, oy).
    pc.diffAt = function (clean, ox, oy, x, y, r) {
        const cv = pc.canvas();
        const a = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
        const b = clean.getContext('2d').getImageData(0, 0, clean.width, clean.height);
        let n = 0;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const px = Math.floor(x) + dx, py = Math.floor(y) + dy;
            const qx = px - ox, qy = py - oy;
            if (px < 0 || py < 0 || px >= cv.width || py >= cv.height) continue;
            if (qx < 0 || qy < 0 || qx >= clean.width || qy >= clean.height) continue;
            const i = (py * cv.width + px) * 4, j = (qy * clean.width + qx) * 4;
            if (Math.abs(a.data[i] - b.data[j]) + Math.abs(a.data[i + 1] - b.data[j + 1]) +
                Math.abs(a.data[i + 2] - b.data[j + 2]) > 30) n++;
        }
        return n;
    };
    // The panel canvas's pixels in a box, to compare before and after a toggle.
    pc.box = function (x, y, r) {
        const d = pc.canvas().getContext('2d').getImageData(Math.floor(x) - r, Math.floor(y) - r, 2 * r + 1, 2 * r + 1).data;
        return Array.from(d);
    };
    pc.boxDiff = (a, b) => {
        let n = 0;
        for (let i = 0; i < a.length; i += 4) {
            if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
        }
        return n;
    };
    pc.cleanGlobe = function (inp) {
        const g = document.createElement('canvas'); g.width = 580; g.height = 280;
        PlanetRenderer.renderPlanetHemispheres(g, inp.worldData, inp.seed);
        return g;
    };
    pc.cleanFlat = function (inp, proj) {
        const f = document.createElement('canvas');
        PlanetRenderer.renderFlatMap(f, inp.worldData, inp.seed, { projection: proj });
        return f;
    };
    window.__pc = pc;
};

// The renderers' per-pixel inverses, copied from planet_renderer.js, for the
// exact round trip. The land/sea test below does not depend on this copy.
const INVERSE = function installInverse() {
    const P = Math.PI;
    window.__inv = {
        globe(px, py, W, H) {
            const diskR = (H - 20) / 2, cy = H / 2;
            for (const [cx, lo] of [[8 + diskR, -P / 2], [8 + diskR * 3 + 18, P / 2]]) {
                const nx = (px - cx) / diskR, ny = (py - cy) / diskR, d2 = nx * nx + ny * ny;
                if (d2 >= 1) continue;
                const nz = Math.sqrt(1 - d2);
                const wx = nz * Math.cos(lo) - nx * Math.sin(lo), wy = -ny, wz = nx * Math.cos(lo) + nz * Math.sin(lo);
                return { lat: Math.asin(wy), lon: Math.atan2(wz, wx) };
            }
            return null;
        },
        mercator(px, py, W, H) {
            const yM = P * (1 - 2 * py / H);
            return { lat: 2 * Math.atan(Math.exp(yM)) - P / 2, lon: (px / W) * 2 * P - P };
        },
        mollweide(px, py, W, H) {
            const R = H / (2 * Math.SQRT2), xMax = 2 * Math.SQRT2 * R, yMax = Math.SQRT2 * R;
            const dy = H / 2 - py, dx = px - W / 2;
            const th = Math.asin(Math.max(-1, Math.min(1, dy / yMax)));
            const lat = Math.asin(Math.max(-1, Math.min(1, (2 * th + Math.sin(2 * th)) / P)));
            return { lat, lon: P * dx / (xMax * Math.cos(th)) };
        },
        diamond(px, py, W, H) {
            const N = 5, hw = W / (2 * N), lobeLon = 2 * P / N;
            const bandTop = Math.round(H / 3), bandBot = H - bandTop, cutLat = P / 2 - P / 3;
            if (py < bandTop) {
                const lat = P / 2 - (py / bandTop) * (P / 2 - cutLat);
                const li = Math.round(px / (W / N));
                return { lat, lon: -P + li * lobeLon + ((px - li * W / N) / hw) * (lobeLon / 2) };
            }
            if (py >= bandBot) {
                const lat = -cutLat - ((py - bandBot) / (H - bandBot)) * (P / 2 - cutLat);
                const li = Math.min(N - 1, Math.floor(px / (W / N)));
                return { lat, lon: -P + (li + 0.5) * lobeLon + ((px - (li + 0.5) * W / N) / hw) * (lobeLon / 2) };
            }
            return { lat: cutLat - ((py - bandTop) / (bandBot - bandTop)) * 2 * cutLat, lon: -P + (px / W) * 2 * P };
        },
        sinusoidal(px, py, W, H) {
            const nL = 5, lobeW = W / nL, lobeLon = 2 * P / nL;
            const lat = P / 2 - (py / H) * P;
            const li = Math.min(nL - 1, Math.floor(px / lobeW));
            return { lat, lon: -P + (li + 0.5) * lobeLon + ((px - (li + 0.5) * lobeW) / lobeW) * lobeLon / Math.cos(lat) };
        },
    };
};

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const context = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    const PROJS = ['sinusoidal', 'mercator', 'mollweide', 'diamond'];

    try {
        await page.goto(APP_URL);
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.WorldPlaces);
        await page.setInputFiles('#file-load-map', MAP);
        await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(1500);
        await page.evaluate(HELPERS);
        await page.evaluate(INVERSE);

        const inp = await page.evaluate(h => { window.__inp = __pc.mwInputs(h); return { name: __inp.worldData.name, seed: __inp.seed }; }, MW_HEX);
        const places = await page.evaluate(([h, n]) => WorldPlaces.list(h, n), [MW_HEX, inp.name]);
        // 6 saved places, plus the sample's 2 pins, which become places on
        // load since the v0.20.0 rework (Denjoy 1, Denjoy Coast; both open).
        check('the sample mainworld has its 6 places + 2 converted pins under the panel\'s name',
              places.length === 8 && places.filter(p => p.name === 'Denjoy 1' || p.name === 'Denjoy Coast').length === 2,
              { inp, n: places.length });
        const openPlaces = places.filter(p => !p.gmOnly);
        check('one of them is GM-only', places.filter(p => p.gmOnly).length === 1 && openPlaces.length === 7);
        // The sample's GM-only place sits within 0.3° of three open ones, so its
        // icon is drawn under theirs and a pixel test cannot see it. A second,
        // isolated GM-only probe is used for the toggle (removed in section 6).
        const probe = await page.evaluate(([h, n]) => WorldPlaces.add(h, n,
            { cat: 'naval_base', name: 'WP12 GM Probe', lat: 12.5, lon: -45.5, gmOnly: true }), [MW_HEX, inp.name]);
        const gmPlace = probe.place;
        check('the isolated GM-only probe was added', probe.ok, probe);

        // ── 1. projectPoint: exact round trip through each renderer's inverse ──
        const rt = await page.evaluate(() => {
            const out = {};
            const dims = { globe: [562, 284], sinusoidal: [800, 400], mercator: [800, 400], mollweide: [800, 400], diamond: [800, 400] };
            let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
            for (const proj of Object.keys(dims)) {
                const [W, H] = dims[proj];
                let worst = 0, shown = 0, n = 0;
                for (let k = 0; k < 4000; k++) {
                    const lat = (rnd() * 2 - 1) * 89, lon = (rnd() * 2 - 1) * 180;
                    const p = PlanetRenderer.projectPoint(proj, lat, lon, W, H);
                    n++;
                    if (!p) continue;
                    shown++;
                    const back = __inv[proj](p.x, p.y, W, H);
                    if (!back) { worst = Infinity; continue; }
                    const dLat = Math.abs(back.lat * 180 / Math.PI - lat);
                    let dLon = Math.abs(back.lon * 180 / Math.PI - lon); dLon = Math.min(dLon, 360 - dLon);
                    // Longitude error measured along the ground.
                    const err = Math.max(dLat, dLon * Math.cos(lat * Math.PI / 180));
                    worst = Math.max(worst, err);
                }
                out[proj] = { worst, shown, n };
            }
            return out;
        });
        for (const [proj, r] of Object.entries(rt)) {
            check(`projectPoint ${proj}: round trip through the renderer's inverse within 1e-6°`, r.worst < 1e-6, r);
        }
        check('globe and sinusoidal show every point; mercator/diamond hide only a little',
            rt.globe.shown === rt.globe.n && rt.sinusoidal.shown === rt.sinusoidal.n &&
            rt.mollweide.shown === rt.mollweide.n && rt.mercator.shown > rt.mercator.n * 0.95 &&
            rt.diamond.shown > rt.diamond.n * 0.6, rt);

        // ── 2. projectPoint against the real image: land vs sea ──
        const ls = await page.evaluate(() => {
            const wd = __inp.worldData, seed = __inp.seed;
            const cache = {};
            const pts = [];
            let s = 777; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
            while (pts.length < 400) {
                const lat = (rnd() * 2 - 1) * 50, lon = (rnd() * 2 - 1) * 180;
                const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
                const h = PlanetRenderer.heightAt(seed, Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo), cache);
                if (h < 0.08) pts.push({ lat, lon, sea: true });
                else if (h > 0.92) pts.push({ lat, lon, sea: false });
            }
            const out = {};
            for (const proj of ['globe', 'sinusoidal', 'mercator', 'mollweide', 'diamond']) {
                const cv = proj === 'globe' ? __pc.cleanGlobe(__inp) : __pc.cleanFlat(__inp, proj);
                const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
                const blueness = p => {
                    const q = PlanetRenderer.projectPoint(proj, p.lat, p.lon, cv.width, cv.height);
                    if (!q) return null;
                    const i = (Math.floor(q.y + 0.5) * cv.width + Math.floor(q.x + 0.5)) * 4;
                    return d[i + 2] - (d[i] + d[i + 1]) / 2;
                };
                const sea = [], land = [];
                for (const p of pts) { const b = blueness(p); if (b == null) continue; (p.sea ? sea : land).push(b); }
                const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
                const cut = (mean(sea) + mean(land)) / 2;
                const right = sea.filter(b => b > cut).length + land.filter(b => b <= cut).length;
                out[proj] = { sea: sea.length, land: land.length, seaBlue: +mean(sea).toFixed(1),
                              landBlue: +mean(land).toFixed(1), acc: +(right / (sea.length + land.length)).toFixed(3) };
            }
            return out;
        });
        for (const [proj, r] of Object.entries(ls)) {
            check(`projectPoint ${proj}: deep sea lands on sea and high ground on land in the real image (≥97%)`,
                r.sea > 20 && r.land > 20 && r.seaBlue > r.landBlue + 20 && r.acc >= 0.97, r);
        }

        // Renderer hashes with the places present, for section 6.
        const hashesWith = await page.evaluate(() => {
            const o = { globe: __pc.hash(__pc.cleanGlobe(__inp)) };
            for (const p of ['sinusoidal', 'mercator', 'mollweide', 'diamond']) o[p] = __pc.hash(__pc.cleanFlat(__inp, p));
            return o;
        });

        // ── 3. The mainworld's world image (globe) ──
        await page.evaluate(h => { openHexEditor(h); openWorldImagePanel(); }, MW_HEX);
        const g1 = await page.evaluate(([gm, open]) => {
            const clean = __pc.cleanGlobe(__inp);
            const cv = __pc.canvas();
            const at = p => PlanetRenderer.projectPoint('globe', p.lat, p.lon, cv.width, cv.height);
            const lab = __pc.gmLabel();
            const showLab = __pc.showLabel();
            return {
                rowShown: __pc.row().style.display !== 'none',
                showShown: !!showLab && showLab.style.display !== 'none',
                showOn: !!showLab && showLab.querySelector('input').checked,
                gmShown: lab.style.display !== 'none',
                gmOff: !lab.querySelector('input').checked,
                gmEnabled: !lab.querySelector('input').disabled,
                note: __pc.row().textContent,
                open: open.map(p => { const q = at(p); return __pc.diffAt(clean, 0, 0, q.x + 0.5, q.y + 0.5, 2); }),
                q: at(gm),
            };
        }, [gmPlace, openPlaces]);
        check('globe: the places row, Show places (on) and GM toggle (off) show at open',
              g1.rowShown && g1.showShown && g1.showOn && g1.gmShown && g1.gmOff && g1.gmEnabled, g1);
        check('globe: the note counts the hidden GM-only place', /2 GM-only places hidden/.test(g1.note), g1.note);
        check('globe: a marker at every open place', g1.open.every(n => n >= 4), g1.open);
        // The GM-only place sits within 0.3° of three open ones, so "no marker
        // there" cannot be tested against a clean render; the toggle can.
        const gmOffBox = await page.evaluate(q => __pc.box(q.x + 0.5, q.y + 0.5, 3), g1.q);
        await page.click('#world-image-panel label:has-text("Show GM-only places")');
        const g2 = await page.evaluate(([q, before]) => ({
            changed: __pc.boxDiff(before, __pc.box(q.x + 0.5, q.y + 0.5, 3)), note: __pc.row().textContent,
        }), [g1.q, gmOffBox]);
        check('globe: turning the toggle on (a real click) draws the GM-only place', g2.changed >= 4 && !/hidden/.test(g2.note), g2);
        await page.click('#world-image-panel label:has-text("Show GM-only places")');
        const g3 = await page.evaluate(([q, before]) => __pc.boxDiff(before, __pc.box(q.x + 0.5, q.y + 0.5, 3)), [g1.q, gmOffBox]);
        check('globe: turning it off again restores the canvas exactly', g3 === 0, g3);
        // Untick Show places on the globe: all markers disappear, GM toggle disables,
        // and Open Map still opens with Show places reset to on.
        await page.click('#world-image-panel label:has-text("Show places")');
        const gShowOff = await page.evaluate(() => ({
            sameAsClean: __pc.hash(__pc.canvas()) === __pc.hash(__pc.cleanGlobe(__inp)),
            gmDisabled: __pc.gmLabel().querySelector('input').disabled,
            note: __pc.row().querySelector('span').textContent,
        }));
        check('globe: unticking Show places clears all markers and disables GM toggle',
              gShowOff.sameAsClean && gShowOff.gmDisabled && gShowOff.note === '', gShowOff);
        const SHOTS = process.env.WP12_SHOTS;
        if (SHOTS) await page.locator('#world-image-panel canvas').screenshot({ path: path.join(SHOTS, 'wp12_globe.png') });

        // ── 4. The World Map, every projection, by real clicks ──
        await page.click('#world-image-panel button:has-text("Open Map")');
        const openState = await page.evaluate(() => ({
            showOn: __pc.showLabel().querySelector('input').checked,
            gmOff: !__pc.gmLabel().querySelector('input').checked,
            gmEnabled: !__pc.gmLabel().querySelector('input').disabled,
        }));
        check('World Map: Show places resets on and GM toggle resets off when the map opens',
              openState.showOn && openState.gmOff && openState.gmEnabled, openState);
        for (const proj of PROJS) {
            const label = proj[0].toUpperCase() + proj.slice(1);
            if (proj !== 'sinusoidal') await page.click(`#world-image-panel button:has-text("${label}")`);
            const r = await page.evaluate(([proj, gm, open]) => {
                const clean = __pc.cleanFlat(__inp, proj);
                const cv = __pc.canvas();
                const oy = cv.height - 400;
                const at = p => PlanetRenderer.projectPoint(proj, p.lat, p.lon, 800, 400);
                const m = p => { const q = at(p); return q ? __pc.diffAt(clean, 0, oy, q.x + 0.5, q.y + 0.5 + oy, 2) : null; };
                const q = at(gm);
                return { open: open.map(m), q: q && { x: q.x + 0.5, y: q.y + 0.5 + oy }, note: __pc.row().textContent };
            }, [proj, gmPlace, openPlaces]);
            check(`World Map ${proj}: a marker at every open place it shows`,
                r.open.every(n => n == null || n >= 4) && r.open.filter(n => n != null).length >= 2, r);
            if (r.q) {
                const before = await page.evaluate(q => __pc.box(q.x, q.y, 3), r.q);
                await page.click('#world-image-panel label:has-text("Show GM-only places")');
                const on = await page.evaluate(([q, b]) => __pc.boxDiff(b, __pc.box(q.x, q.y, 3)), [r.q, before]);
                await page.click('#world-image-panel label:has-text("Show GM-only places")');
                const off = await page.evaluate(([q, b]) => __pc.boxDiff(b, __pc.box(q.x, q.y, 3)), [r.q, before]);
                check(`World Map ${proj}: the GM-only place is drawn only while the toggle is on`, on >= 4 && off === 0, { on, off });
            }
            if (SHOTS) await page.locator('#world-image-panel canvas').screenshot({ path: path.join(SHOTS, 'wp12_' + proj + '.png') });
            const offMap = r.open.filter(n => n == null).length;
            check(`World Map ${proj}: the note counts places outside the projection (${offMap})`,
                offMap ? new RegExp(offMap + ' places? outside this projection').test(r.note) : !/outside/.test(r.note), r.note);
        }

        // ── 5. Download Map = the canvas on screen ──
        async function download() {
            const [dl] = await Promise.all([
                page.waitForEvent('download'),
                page.click('#world-image-panel button:has-text("Download Map")'),
            ]);
            const file = path.join(os.tmpdir(), 'wp12_' + Date.now() + '.jpg');
            await dl.saveAs(file);
            const bytes = fs.readFileSync(file).toString('base64');
            fs.unlinkSync(file);
            const screen = await page.evaluate(() => __pc.canvas().toDataURL('image/jpeg', 0.95).split(',')[1]);
            const clean = await page.evaluate(() => {
                const f = __pc.cleanFlat(__inp, 'diamond');
                const cv = __pc.canvas();
                const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
                const g = c.getContext('2d');
                g.drawImage(cv, 0, 0);                 // header strip as on screen
                g.clearRect(0, cv.height - 400, 800, 400);
                g.drawImage(f, 0, cv.height - 400);    // the map with no markers
                return c.toDataURL('image/jpeg', 0.95).split(',')[1];
            });
            return { same: bytes === screen, differsFromClean: bytes !== clean };
        }
        const d1 = await download();
        check('Download Map (GM off) is exactly the canvas on screen, markers included', d1.same && d1.differsFromClean, d1);
        await page.click('#world-image-panel label:has-text("Show GM-only places")');
        const gmNow = await page.evaluate(gm => {
            const clean = __pc.cleanFlat(__inp, 'diamond');
            const cv = __pc.canvas(), oy = cv.height - 400;
            const q = PlanetRenderer.projectPoint('diamond', gm.lat, gm.lon, 800, 400);
            return q ? __pc.diffAt(clean, 0, oy, q.x + 0.5, q.y + 0.5 + oy, 2) : -1;
        }, gmPlace);
        const d2 = await download();
        check('Download Map (GM on) is the canvas on screen with the GM-only place', d2.same && (gmNow >= 4 || gmNow === -1), { d2, gmNow });
        // Unticking Show places (even while GM-only is ticked) clears all places
        // on screen and in Download Map, and disables the GM-only checkbox.
        await page.click('#world-image-panel label:has-text("Show places")');
        const d3 = await download();
        const showOffMap = await page.evaluate(() => ({
            gmDisabled: __pc.gmLabel().querySelector('input').disabled,
            note: __pc.row().querySelector('span').textContent,
        }));
        check('Download Map (Show places off) is clean with no places, and disables GM toggle',
              d3.same && !d3.differsFromClean && showOffMap.gmDisabled && showOffMap.note === '', { d3, showOffMap });
        // Switching projection while Show places is off keeps places hidden.
        await page.click('#world-image-panel button:has-text("Mercator")');
        const mercClean = await page.evaluate(() => {
            const f = __pc.cleanFlat(__inp, 'mercator');
            const cv = __pc.canvas(), oy = cv.height - 400;
            const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
            const g = c.getContext('2d');
            g.drawImage(cv, 0, 0);
            g.clearRect(0, oy, 800, 400);
            g.drawImage(f, 0, oy);
            return __pc.hash(cv) === __pc.hash(c);
        });
        check('World Map: switching projection while Show places is off keeps markers hidden', mercClean);
        // Switch back to Diamond and re-tick Show places for section 6.
        await page.click('#world-image-panel button:has-text("Diamond")');
        await page.click('#world-image-panel label:has-text("Show places")');
        const restored = await page.evaluate(() => !__pc.gmLabel().querySelector('input').disabled);
        check('World Map: re-ticking Show places re-enables the GM toggle', restored);

        // ── 6. Redraw after the regional map closes ──
        await page.click('#world-image-panel button:has-text("Regional Maps")');
        await page.waitForTimeout(500);
        const NEW = { lat: 5.5, lon: 33.3 };
        const added = await page.evaluate(([h, n, p]) => WorldPlaces.add(h, n, { cat: 'ruin', name: 'WP12 Test Ruin', lat: p.lat, lon: p.lon }), [MW_HEX, inp.name, NEW]);
        const beforeClose = await page.evaluate(p => {
            const clean = __pc.cleanFlat(__inp, 'diamond');
            const cv = __pc.canvas(), oy = cv.height - 400;
            const q = PlanetRenderer.projectPoint('diamond', p.lat, p.lon, 800, 400);
            return __pc.diffAt(clean, 0, oy, q.x + 0.5, q.y + 0.5 + oy, 2);
        }, NEW);
        // Close the regional panel the way a user does: its own Close button.
        await page.evaluate(() => {
            const ov = [...document.querySelectorAll('div')].find(d => d.style.position === 'fixed' && d.style.zIndex === '10000');
            [...ov.querySelectorAll('button')].find(b => b.textContent === 'Close').click();
        });
        await page.waitForTimeout(100);
        const afterClose = await page.evaluate(p => {
            const clean = __pc.cleanFlat(__inp, 'diamond');
            const cv = __pc.canvas(), oy = cv.height - 400;
            const q = PlanetRenderer.projectPoint('diamond', p.lat, p.lon, 800, 400);
            return __pc.diffAt(clean, 0, oy, q.x + 0.5, q.y + 0.5 + oy, 2);
        }, NEW);
        check('a place added while the regional map is open appears on the World Map when it closes',
            added.ok && beforeClose === 0 && afterClose >= 4, { added: added.ok, beforeClose, afterClose });
        await page.evaluate(([h, n, id]) => WorldPlaces.remove(h, n, id), [MW_HEX, inp.name, added.place.id]);
        await page.evaluate(([h, n, id]) => WorldPlaces.remove(h, n, id), [MW_HEX, inp.name, gmPlace.id]);
        await page.evaluate(() => { __pc.panel().remove(); closeHexEditor(); });

        // ── 7. Places are never a renderer input ──
        const hashesWithout = await page.evaluate(h => {
            const st = hexStates.get(h);
            const saved = st.places; delete st.places;
            const o = { globe: __pc.hash(__pc.cleanGlobe(__inp)) };
            for (const p of ['sinusoidal', 'mercator', 'mollweide', 'diamond']) o[p] = __pc.hash(__pc.cleanFlat(__inp, p));
            st.places = saved;
            return o;
        }, MW_HEX);
        check('renderer output identical with and without the places (all 5 views)',
            JSON.stringify(hashesWith) === JSON.stringify(hashesWithout), { hashesWith, hashesWithout });

        // ── 8. A moon via the body-row path ──
        const moon = await page.evaluate(([h, name]) => {
            openHexEditor(h);
            const n = SystemViewer.normalizeSystem(hexStates.get(h));
            const all = [...(n.worlds || [])];
            for (const w of n.worlds || []) for (const m of (w.moons || w.satellites || [])) all.push(m);
            const body = all.find(w => w.name === name);
            if (!body) return { found: false };
            const wd = { name: body.name, atmosphere: body.atm ?? body.atmCode ?? 0, hydrographics: body.hydro ?? body.hydroCode ?? 0,
                         temperature: '', size: body.size ?? 0, uwp: body.uwp || '', tradeCodes: [] };
            openBodyImagePanel(wd, name);
            const lab = __pc.gmLabel();
            const res = { found: true, rowShown: !!lab && __pc.row().style.display !== 'none',
                          gmShown: !!lab && lab.style.display !== 'none', note: __pc.row() && __pc.row().textContent };
            __pc.panel().remove(); closeHexEditor();
            return res;
        }, [MOON_HEX, MOON]);
        check('a GM-only moon: body-row panel shows the row and the toggle, place hidden',
            moon.found && moon.rowShown && moon.gmShown && /1 GM-only place hidden/.test(moon.note), moon);

        // ── 9. An old save with no places ──
        await page.setInputFiles('#file-load-map', OLD);
        await page.waitForTimeout(4000);
        const old = await page.evaluate(() => {
            for (const [h, st] of hexStates) {
                if (isVacantHex(h)) continue;
                try {
                    openHexEditor(h); openWorldImagePanel();
                    const p = __pc.panel();
                    if (!p) { closeHexEditor(); continue; }
                    const lab = __pc.gmLabel();
                    const r = { hex: h, rowHidden: lab.parentElement.style.display === 'none' };
                    [...p.querySelectorAll('button')].find(b => b.textContent === 'Open Map').click();
                    r.mapRowHidden = __pc.gmLabel().parentElement.style.display === 'none';
                    __pc.panel().remove(); closeHexEditor();
                    return r;
                } catch (e) { return { error: String(e) }; }
            }
            return null;
        });
        check('v0.13.3 save: world image and World Map open with the places row hidden',
            old && old.rowHidden && old.mapRowHidden, old);

        check('no page or console errors', errors.length === 0, errors.slice(0, 5));
    } catch (e) {
        check('harness ran to the end', false, String(e && e.stack || e));
    } finally {
        await browser.close();
    }
    const pass = results.filter(r => r.ok).length;
    for (const r of results) {
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}` + (r.ok ? '' : `\n      ${JSON.stringify(r.detail)}`.slice(0, 700)));
    }
    console.log(`\n${pass}/${results.length} passed`);
    process.exit(pass === results.length ? 0 : 1);
})();
