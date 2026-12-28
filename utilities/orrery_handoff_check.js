// ---------------------------------------------------------------------------
// ORRERY HAND-OFF CHECK (SystemViewer + ApproachViewer, 2026-12-06, globe
// next step 3: seamless orrery hand-off)
//
// Scrolls into the mainworld with real wheel input and checks:
//   * The followed world stays a flat disc below DISC_SWITCH_R and becomes
//     the planet (ApproachViewer.renderOpeningDisc) from there: no picture is
//     rendered below the switch, one is from it, and the pixels show it (a
//     flat disc is one colour; the planet is not).
//   * Only the followed body is ever rendered.
//   * No per-frame re-render: a handful of renders over the whole zoom, and
//     none at all while the view rests.
//   * The last orrery frame matches the globe's first frame (the same
//     picture at the same size and place); a mirrored control must not.
//   * The exporters' orrery images (renderSnapshot) are byte-identical with
//     the planet showing in the live view and without it.
//   * No page or console errors.
// Both saves: solo_6_2026_11_15.json's 18-A-0103 is a lunar mainworld (the moon path),
// the v0.13.3 save's 18-B-1107 a planet.
//
// Run from the repo root:  node utilities/orrery_handoff_check.js
// About two minutes.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAPS = [
    { file: path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),            hex: '18-A-0103' },
    { file: path.join(REPO, 'sectors', 'solo_6_2026_05_31.json'), hex: '18-B-1107' },
];
const SNAPSHOTS = 40;    // drawn four times; each takes about 0.15 s since v0.24.0

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

// In the page: FNV-1a hashes of renderSnapshot for the first `max` system hexes.
const SNAP_SRC = `async (max) => {
    const out = {};
    let n = 0;
    for (const [hex, st] of hexStates) {
        if (n >= max) break;
        const bytes = await SystemViewer.renderSnapshot(st, 900, 500);
        if (!bytes) continue;
        let h = 2166136261;
        for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 16777619) >>> 0; }
        out[hex] = h;
        n++;
    }
    return out;
}`;

// In the page: RGB at points (u, v) of a disc on a canvas, u, v in [-1, 1].
const SAMPLE_SRC = `(sel, cx, cy, r, pts) => {
    const c = document.querySelector(sel);
    const k = c.width / c.clientWidth;
    const ctx = c.getContext('2d');
    return pts.map(([u, v]) => {
        const d = ctx.getImageData(Math.round((cx + u * r) * k), Math.round((cy + v * r) * k), 1, 1).data;
        return [d[0], d[1], d[2]];
    });
}`;

// Luminance spread inside the middle of a disc: ~0 for a flat disc.
const SPREAD_SRC = `(sel, cx, cy, r) => {
    const c = document.querySelector(sel);
    const k = c.width / c.clientWidth;
    const h = Math.max(1, Math.floor(r * 0.45 * k));
    const d = c.getContext('2d').getImageData(Math.round(cx * k) - h, Math.round(cy * k) - h, 2 * h, 2 * h).data;
    let s = 0, s2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
        const y = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
        s += y; s2 += y * y; n++;
    }
    const m = s / n;
    return Math.sqrt(Math.max(0, s2 / n - m * m));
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
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.SystemViewer);
    await page.setInputFiles('#file-load-map', map.file);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    await page.waitForTimeout(1500);

    await page.evaluate(() => {
        window.__discNames = [];
        const orig = ApproachViewer.renderOpeningDisc;
        ApproachViewer.renderOpeningDisc = function (world) {
            window.__discNames.push(world.name || world.type || '');
            return orig.apply(this, arguments);
        };
        window.__opens = [];
        const origOpen = ApproachViewer.open;
        ApproachViewer.open = function (args) {
            const r = origOpen.apply(this, arguments);
            window.__opens.push({ from: args.from || null, arriving: ApproachViewer.debugState().arriving });
            return r;
        };
    });

    await page.evaluate(hex => SystemViewer.open(hex), map.hex);
    await page.waitForTimeout(600);

    // Exporters' images with the live view at zoom 1 (no planet disc).
    const before = await page.evaluate(`(${SNAP_SRC})(${SNAPSHOTS})`);

    const rect = await page.evaluate(() => {
        const r = document.querySelector('#system-viewer-overlay canvas').getBoundingClientRect();
        return { x: r.left, y: r.top };
    });
    let dd = await page.evaluate(() => SystemViewer.debugDisc());
    const mw = dd.discs.find(d => d.type === 'Mainworld' && d.rocky);
    check(`${tag}: a rocky mainworld disc is on screen`, !!mw, dd.discs);
    if (!mw) { await context.close(); return; }

    await page.mouse.move(rect.x + mw.cx, rect.y + mw.cy);
    const ORR = '#system-viewer-overlay canvas';
    const PTS = [];
    for (let i = 0; i < 80; i++) {
        const a = i * 2.39996, rr = 0.8 * Math.sqrt((i + 0.5) / 80);
        PTS.push([rr * Math.cos(a), rr * Math.sin(a)]);
    }
    const ticks = [];
    let lastOrr = null, flatSpread = null, planetSpread = null, restOk = null;
    for (let t = 0; t < 60; t++) {
        await page.mouse.wheel(0, -100);
        await page.waitForTimeout(90);
        if (await page.evaluate(() => ApproachViewer.isOpen())) { ticks.push({ globe: true }); break; }
        dd = await page.evaluate(() => SystemViewer.debugDisc());
        ticks.push({ r: dd.drawnR, renders: dd.renders, cacheR: dd.cacheR, followed: dd.followed });
        if (!dd.followed) continue;
        // Let the follow settle, then sample where the body is now.
        await page.waitForTimeout(60);
        dd = await page.evaluate(() => SystemViewer.debugDisc());
        const spread = await page.evaluate(`(${SPREAD_SRC})(${JSON.stringify(ORR)}, ${dd.cx}, ${dd.cy}, ${dd.drawnR})`);
        if (dd.drawnR < dd.switchR && dd.drawnR >= 8) flatSpread = { r: dd.drawnR, spread };
        if (dd.drawnR >= 50 && planetSpread === null) planetSpread = { r: dd.drawnR, spread };
        if (dd.drawnR >= 50 && restOk === null) {
            const n0 = dd.renders;
            await page.waitForTimeout(1200);
            const n1 = (await page.evaluate(() => SystemViewer.debugDisc())).renders;
            restOk = { n0, n1 };
        }
        lastOrr = { r: dd.drawnR, cx: dd.cx, cy: dd.cy,
                    px: await page.evaluate(`(${SAMPLE_SRC})(${JSON.stringify(ORR)}, ${dd.cx}, ${dd.cy}, ${dd.drawnR}, ${JSON.stringify(PTS)})`) };
    }
    const globeOpened = ticks.length && ticks[ticks.length - 1].globe;
    check(`${tag}: scrolling in opens the globe (${ticks.length} ticks)`, globeOpened, ticks.slice(-3));

    const below = ticks.filter(t => !t.globe && t.r > 0 && t.r < 24);
    const above = ticks.filter(t => !t.globe && t.r >= 24);
    check(`${tag}: no picture rendered below the switch (${below.length} ticks)`,
          below.length > 0 && below.every(t => t.renders === 0), below);
    check(`${tag}: the picture is rendered from the switch on`,
          above.length > 0 && above.every(t => t.renders >= 1 && t.cacheR > 0), above);
    // Since v0.24.0 the small disc is shaded by its star and wears its own face, not one flat color.
    check(`${tag}: a shaded disc below the switch (spread ${flatSpread && flatSpread.spread.toFixed(2)})`,
          flatSpread && flatSpread.spread >= 3, flatSpread);
    check(`${tag}: the planet shows on the grown disc (spread ${planetSpread && planetSpread.spread.toFixed(2)})`,
          planetSpread && planetSpread.spread > 6, planetSpread);

    const names = await page.evaluate(() => window.__discNames);
    check(`${tag}: only the followed body is rendered (${names.length} renders)`,
          names.length > 0 && names.every(n => n === names[0]), names);
    check(`${tag}: a handful of renders over the whole zoom, not one per frame (${names.length})`,
          names.length >= 1 && names.length <= 6, names.length);
    check(`${tag}: nothing re-renders while the view rests`,
          restOk && restOk.n0 === restOk.n1, restOk);

    // The globe starts its disc where the orrery last drew the world (page px)
    // and glides to its own place and size.
    if (globeOpened && lastOrr) {
        const opens = await page.evaluate(() => window.__opens);
        const o = opens[opens.length - 1] || {};
        const f = o.from;
        const ox = rect.x + lastOrr.cx, oy = rect.y + lastOrr.cy;
        check(`${tag}: the globe starts at the orrery's disc (${f ? `${f.x.toFixed(0)},${f.y.toFixed(0)} r ${f.r.toFixed(0)}` : 'none'} vs ${ox.toFixed(0)},${oy.toFixed(0)} r ${lastOrr.r.toFixed(0)}..${(lastOrr.r * 1.15).toFixed(0)})`,
              f && o.arriving && Math.hypot(f.x - ox, f.y - oy) < 3 &&
              f.r >= lastOrr.r - 0.5 && f.r <= lastOrr.r * 1.15 + 0.5, o);
        await page.waitForTimeout(500);
        const g0 = await page.evaluate(() => ApproachViewer.debugState());
        check(`${tag}: the glide-in has finished after 0.5 s`, !g0.arriving, g0.arriving);
    }

    // The globe's picture (once arrived) against the orrery's last frame.
    if (globeOpened && lastOrr) {
        const g = await page.evaluate(() => ApproachViewer.debugState());
        const GLOBE = '#approach-viewer-overlay canvas';
        const gpx  = await page.evaluate(`(${SAMPLE_SRC})(${JSON.stringify(GLOBE)}, ${g.canvasW / 2}, ${g.canvasH / 2}, ${g.discR}, ${JSON.stringify(PTS)})`);
        const mpx  = await page.evaluate(`(${SAMPLE_SRC})(${JSON.stringify(GLOBE)}, ${g.canvasW / 2}, ${g.canvasH / 2}, ${g.discR}, ${JSON.stringify(PTS.map(([u, v]) => [-u, -v]))})`);
        const diff = (a, b) => a.reduce((s, p, i) => s + Math.abs(p[0] - b[i][0]) + Math.abs(p[1] - b[i][1]) + Math.abs(p[2] - b[i][2]), 0) / (3 * a.length);
        const same = diff(lastOrr.px, gpx), ctrl = diff(lastOrr.px, mpx);
        check(`${tag}: the orrery's last frame matches the globe's first (mean ${same.toFixed(1)} vs mirrored ${ctrl.toFixed(1)}; r ${lastOrr.r.toFixed(0)} → ${g.discR.toFixed(0)})`,
              same < 18 && same < ctrl * 0.6, { same, ctrl });
        await page.evaluate(() => ApproachViewer.close());
        await page.waitForTimeout(300);
    }

    // Exporters' images with the planet showing in the live view.
    dd = await page.evaluate(() => SystemViewer.debugDisc());
    check(`${tag}: back from the globe the orrery still shows the planet`,
          dd.followed && dd.cacheR > 0 && dd.drawnR >= dd.switchR, dd);
    const after = await page.evaluate(`(${SNAP_SRC})(${SNAPSHOTS})`);
    const keys = Object.keys(before);
    const changed = keys.filter(k => before[k] !== after[k]);
    check(`${tag}: ${keys.length} exporter orrery images identical with the planet showing`,
          keys.length > 0 && changed.length === 0 && Object.keys(after).length === keys.length, changed);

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
