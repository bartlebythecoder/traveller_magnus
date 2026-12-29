// ---------------------------------------------------------------------------
// ORRERY OVERLAP CHECK (SystemViewer no-overlap layout, 2026-12-08)
//
// Sean: "We should never have systems that look like this. Those bodies are
// overlapping one another!" (Rybalka, an M3 V MgT2E bottom-up system). The
// orrery's log scale put orbits closer together than the bodies drawn on them
// (plus their moons and rings) are wide; every late M dwarf piled its worlds on
// each other and on the star.
//
// For every system checked, opens the live orrery and, at several dates, at
// zoom 1 and zoomed in, checks from what was actually drawn (debugDisc):
//   * no two world/moon discs overlap,
//   * no disc overlaps a star's disc, and no two stars' discs overlap,
//   * no disc sits on a belt's line.
// Worlds whose recorded orbits really cross another's (discs marked `crosses`) may pass
// over other worlds and belts, never a star (Sean, 2026-12-24); how often is reported.
// Maps: Sector 18 generated MgT2E bottom-up (seed TravellerMagnus) and the
// solo_6_2026_11_15.json save (several editions). Also no page or console errors.
//
// Run from the repo root:  node utilities/orrery_overlap_check.js
// Optional: --max N   (systems per map, default all)
// About three to four minutes.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const argMax = process.argv.indexOf('--max');
const MAX = argMax > 0 ? parseInt(process.argv[argMax + 1], 10) : Infinity;
const TOL = 0.25;   // px

// In the page: open each system, set dates/zooms, measure overlaps.
const SWEEP_SRC = `async (opts) => {
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const setDate = (y, d) => {
        const ins = [...document.querySelectorAll('#system-viewer-overlay input[type=number]')];
        ins[0].value = y; ins[0].dispatchEvent(new Event('change'));
        ins[1].value = d; ins[1].dispatchEvent(new Event('change'));
    };
    const canvas = () => document.querySelector('#system-viewer-overlay canvas');
    const measure = () => {
        const d = SystemViewer.debugDisc();
        const bad = [];
        let met = 0;
        const discs = d.discs;
        for (let i = 0; i < d.stars.length; i++) for (let j = i + 1; j < d.stars.length; j++) {
            const s = d.stars[i], t = d.stars[j];
            if (Math.hypot(s.cx - t.cx, s.cy - t.cy) < s.r + t.r - opts.tol) bad.push('star ' + s.name + ' / star ' + t.name);
        }
        for (let i = 0; i < discs.length; i++) {
            const a = discs[i];
            for (const s of d.stars)
                if (Math.hypot(a.cx - s.cx, a.cy - s.cy) < a.r + s.r - opts.tol) bad.push(a.name + ' on star ' + s.name);
            if (!a.crosses) for (const b of d.belts)
                if (Math.abs(Math.hypot(a.cx - b.cx, a.cy - b.cy) - b.r) < a.r - opts.tol) bad.push(a.name + ' on belt ' + b.name);
            for (let j = i + 1; j < discs.length; j++) {
                const c = discs[j];
                if (Math.hypot(a.cx - c.cx, a.cy - c.cy) < a.r + c.r - opts.tol) {
                    if (a.crosses || c.crosses) met++; else bad.push(a.name + ' / ' + c.name);
                }
            }
        }
        return { bad, met, n: discs.length, fit: d.bodyFit, zoom: d.zoom };
    };
    const out = [];
    let n = 0;
    for (const [hex, st] of hexStates) {
        if (n >= opts.max) break;
        if (!SystemViewer.normalizeSystem(st)) continue;
        n++;
        SystemViewer.open(hex);
        await frame();
        const rec = { hex, name: st.name || '', views: [] };
        for (const [y, dd] of opts.dates) {
            setDate(y, dd); await frame();
            const m = measure(); rec.views.push(Object.assign({ at: y + '/' + dd }, m));
        }
        // Zoomed in: wheel over the mainworld (or the centre) a few ticks.
        const d0 = SystemViewer.debugDisc();
        const t = d0.discs.find(x => x.type === 'Mainworld') || d0.discs[0];
        const rc = canvas().getBoundingClientRect();
        for (let k = 0; k < opts.zoomTicks; k++) {
            canvas().dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true,
                clientX: rc.left + (t ? t.cx : rc.width / 2), clientY: rc.top + (t ? t.cy : rc.height / 2) }));
            await frame();
            if (window.ApproachViewer && ApproachViewer.isOpen()) break;
        }
        if (!(window.ApproachViewer && ApproachViewer.isOpen())) {
            const m = measure(); rec.views.push(Object.assign({ at: 'zoomed' }, m));
        } else { ApproachViewer.close && ApproachViewer.close(); }
        SystemViewer.close();
        await frame();
        out.push(rec);
    }
    return out;
}`;

async function newPage(browser, errors) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.SystemViewer);
    return { context, page };
}

(async () => {
    const browser = await chromium.launch();
    const results = [];
    const opts = { max: MAX, tol: TOL, dates: [[0, 1], [0, 9], [0, 200], [3, 77]], zoomTicks: 14 };

    // 1. Generated: Sector 18, MgT2E bottom-up, default seed.
    {
        const errors = [];
        const { context, page } = await newPage(browser, errors);
        await page.evaluate(async () => {
            setRandomSeed('TravellerMagnus');
            selectedHexes.clear();
            for (let q = 0; q < gridWidth * 32; q++) for (let r = 0; r < gridHeight * 40; r++) {
                const id = getHexId(q, r); if (id && id.startsWith('18-')) selectedHexes.add(id);
            }
            await runMgT2EBottomUpMacro(false);
            const t0 = Date.now();
            while (![...hexStates.values()].some(s => s.mgtSystem) && Date.now() - t0 < 60000)
                await new Promise(r => setTimeout(r, 500));
            await new Promise(r => setTimeout(r, 3000));
        });
        const recs = await page.evaluate(`(${SWEEP_SRC})(${JSON.stringify(opts)})`);
        results.push({ map: 'Sector 18 MgT2E bottom-up', recs, errors });
        await context.close();
    }
    // 2. solo_6_2026_11_15.json (saved map, mixed editions).
    {
        const errors = [];
        const { context, page } = await newPage(browser, errors);
        await page.setInputFiles('#file-load-map', path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'));
        await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(1500);
        const recs = await page.evaluate(`(${SWEEP_SRC})(${JSON.stringify(Object.assign({}, opts, { max: Math.min(MAX, 300) }))})`);
        results.push({ map: 'solo_6_2026_11_15.json', recs, errors });
        await context.close();
    }
    await browser.close();

    let fail = false;
    for (const r of results) {
        const badRecs = r.recs.filter(x => x.views.some(v => v.bad.length));
        const views = r.recs.reduce((s, x) => s + x.views.length, 0);
        const minFit = Math.min(...r.recs.flatMap(x => x.views.map(v => v.fit)));
        const shrunk = r.recs.filter(x => x.views.some(v => v.fit < 1)).length;
        const ok = badRecs.length === 0 && r.recs.length > 0;
        if (!ok) fail = true;
        console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.map}: ${r.recs.length} systems, ${views} views, ` +
                    `${badRecs.length} with overlaps; bodies shrunk to fit in ${shrunk} (smallest ${minFit.toFixed(2)})`);
        console.log(`        views where crossing worlds met another: ${r.recs.reduce((s, x) => s + x.views.filter(v => v.met).length, 0)}`);
        badRecs.slice(0, 8).forEach(x => {
            const v = x.views.find(v => v.bad.length);
            console.log(`        ${x.hex} ${x.name} @${v.at} zoom ${v.zoom.toFixed(2)}: ${v.bad.length} — ${v.bad.slice(0, 4).join('; ')}`);
        });
        const errOk = r.errors.length === 0;
        if (!errOk) fail = true;
        console.log(`${errOk ? 'PASS' : 'FAIL'}  ${r.map}: no page or console errors` +
                    (errOk ? '' : ' — ' + r.errors.slice(0, 3).join(' | ')));
    }
    console.log(fail ? '\nFAILED' : '\nALL PASS');
    process.exit(fail ? 1 : 0);
})();
