// ---------------------------------------------------------------------------
// MgT2E TIDAL / SEISMIC FORMULA CHECK (Sean's rulings, 2026-12-10 — manifest §0.0.D)
//
// The WBH formulas (Surface Tidal Effects p. 107, Seismology pp. 125-126), as Sean ruled:
//   Star tide      = Star mass (solar) × Size / (32 × AU³)
//   Moon/planet    = Mass (Earths) × Size / (3.2 × Mkm³)
//   Residual       = floor(Size − Age + DMs)², under 1 → 0; DMs: moon +1, +1 per Size of each
//                    moon of Size 1+ (max +12), density > 1.0 +2, density < 0.5 −1
//   Tidal stress   = floor(Σ tides / 10), house-rule cap 1,000
//   Tidal heating  = 0 to 150 (house-rule cap)
//   Temperature    = ⁴√(T⁴ + stress⁴)
// Checks:
//   1. the WBH worked example: star tide 1.68 m, moon tide 7,225 m (size-7 world, K5 V at
//      0.45 AU, size-5 moon of 0.331 Earths at 46,449 km);
//   2. on 120 generated MgT2E systems, every body's tidal amplitude equals an independent
//      recalculation (with the WBH tidal-lock skips);
//   3. every body's seismic stress equals residual + tidal stress + tidal heating, recalculated
//      independently (exact match);
//   4. a body with a big close moon gets the per-Size DM (not +1 per moon);
//   5. no page errors.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/tidal_seismic_check.js     (~30 s)
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const SYSTEMS = 120;

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    const page = await (await browser.newContext()).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => window.generateMgT2ESystemTopDown && window.MgT2EMath);

    // 1. The WBH worked example.
    const ex = await page.evaluate(() => ({
        star: MgT2EMath.calculateStarTidalEffect ? MgT2EMath.calculateStarTidalEffect(0.7, 7, 0.45) : null,
        moon: MgT2EMath.calculateTidalEffect(0.331, 7, 0.046449)
    }));
    check(`WBH example star tide 1.68 m (got ${ex.star != null ? ex.star.toFixed(2) : 'none'})`, ex.star != null && Math.abs(ex.star - 1.68) < 0.01);
    check(`WBH example moon tide 7,225 m (got ${ex.moon.toFixed(1)})`, Math.abs(ex.moon - 7225.15) < 1);

    // 2-4. Generated systems against an independent recalculation.
    const out = await page.evaluate((SYSTEMS) => {
        const sizeVal = s => s === 'S' || s === 's' ? 0.375 : (s === 'R' || s === 'r' || s === 'GG') ? 0
            : typeof s === 'string' ? fromEHex(s) : (typeof s === 'number' ? s : 0);
        const moonSize = m => typeof m.size === 'number' ? m.size
            : (typeof m.size === 'string' && /^[0-9A-F]$/i.test(m.size) ? fromEHex(m.size) : 0);
        const starTide = (M, S, au) => au > 0 ? (M * S) / (32 * Math.pow(au, 3)) : 0;
        const bodyTide = (M, S, d) => d > 0 ? (M * S) / (3.2 * Math.pow(d, 3)) : 0;

        const expectAmp = (b, sys, parent, isMoon) => {
            const S = sizeVal(b.size), star = sys.stars[0];
            let t = 0;
            if (isMoon) {
                t += starTide(star.mass, S, b.au);
                if (!b.tidallyLocked) {
                    const pd = Math.max(10000, parent.diamKm || 0);
                    t += bodyTide(parent.mass, S, Math.max(0.001, b.pd * pd / 1e6));
                }
                const dist = b.pd * parent.diamKm / 1e6;
                (parent.moons || []).forEach(o => {
                    if (o === b || o.size === 0 || o.size === 'R') return;
                    const sep = Math.abs(dist - o.pd * parent.diamKm / 1e6);
                    if (sep > 0) t += bodyTide(o.mass, S, sep);
                });
            } else {
                if (!b.tidallyLocked || b.Selected_Case !== 'Case A') t += starTide(star.mass, S, b.au);
                if (!b.tidallyLocked || b.Selected_Case !== 'Case C') {
                    (b.moons || []).forEach(m => {
                        if (m.size === 0 || m.size === 'R') return;
                        const d = m.pd * b.diamKm / 1e6;
                        if (d > 0) t += bodyTide(m.mass, S, d);
                    });
                }
            }
            return parseFloat(t.toFixed(2));
        };
        const expectResidual = (b, sys, isMoon) => {
            let dm = isMoon ? 1 : 0;
            dm += Math.min(12, (b.moons || []).reduce((s, m) => s + (moonSize(m) >= 1 ? moonSize(m) : 0), 0));
            const dens = b.density || 1.0;
            if (dens > 1.0) dm += 2;
            if (dens < 0.5) dm -= 1;
            const sv = b.size === 'S' ? 0.375 : (typeof b.size === 'number' ? b.size : 0);
            const base = Math.floor(sv - Math.max(0.01, sys.age || 0.01) + dm);
            return base < 1 ? 0 : base * base;
        };
        // WBH Tidal Heating Factor, house-rule cap 150, values under 1 ignored
        const expectHeating = (b, sys, parent, isMoon) => {
            const sv = b.size === 'S' ? 0.375 : (typeof b.size === 'number' ? b.size : 0);
            const driver = isMoon ? (parent.mass || 220) : (sys.stars[0].mass || 1.0) * 333000;
            const denom = 3000 * Math.pow(Math.max(0.001, b.distMkm), 5) * Math.max(0.001, b.periodDays) * (b.massEarths || 0.0001);
            const v = (Math.pow(driver, 2) * Math.pow(sv, 5) * Math.pow(b.eccentricity || 0, 2)) / denom;
            return (v < 1 || isNaN(v)) ? 0 : Math.min(v, 150);
        };

        const ampBad = [], heatBad = [], perSize = [];
        let bodies = 0, starTidesSeen = 0;
        for (let i = 0; i < SYSTEMS; i++) {
            const hexId = getHexId(i % 32, Math.floor(i / 32));
            reseedForHex(hexId);
            const mw = MgT2ESocioEngine.generateMainworldUWP(hexId);
            const sys = generateMgT2ESystemTopDown(hexId, mw);
            const visit = (b, parent, isMoon) => {
                const skip = b.type === 'Empty' || b.type === 'Gas Giant' || b.type === 'Planetoid Belt' || b.size === 0 || b.size === 'R';
                if (!skip && b.totalTidalAmplitude != null) {
                    bodies++;
                    const amp = expectAmp(b, sys, parent, isMoon);
                    if (Math.abs(amp - b.totalTidalAmplitude) > Math.max(0.02, 1e-6 * amp)) {
                        ampBad.push(`${hexId} ${b.name}: ${b.totalTidalAmplitude} vs ${amp}`);
                    }
                    if (!isMoon && b.au > 0 && b.au < 0.1) starTidesSeen++;
                    const residual = expectResidual(b, sys, isMoon);
                    const stressTerm = Math.min(1000, Math.floor(b.totalTidalAmplitude / 10));
                    const heating = expectHeating(b, sys, parent, isMoon);
                    const want = Math.floor(residual + stressTerm + heating);
                    const ok = b.seismicStress === want;
                    if (!ok) {
                        heatBad.push(`${hexId} ${b.name}: stress ${b.seismicStress}, expected ${want} (residual ${residual} + tidal ${stressTerm} + heating ${heating.toFixed(2)})`);
                    }
                    const big = (b.moons || []).filter(m => moonSize(m) >= 2);
                    if (big.length === 1 && (b.moons || []).filter(m => moonSize(m) >= 1).length === 1 && perSize.length < 5) {
                        perSize.push({ id: `${hexId} ${b.name}`, ok });
                    }
                }
                (b.moons || []).forEach(m => visit(m, b, true));
            };
            sys.worlds.forEach(w => visit(w, null, false));
        }
        return { bodies, starTidesSeen, ampBad, heatBad, perSize };
    }, SYSTEMS);

    check(`Tidal amplitude matches the WBH recalculation on all ${out.bodies} bodies`, out.ampBad.length === 0, out.ampBad.slice(0, 4));
    check(`Bodies inside 0.1 AU are in the sample (${out.starTidesSeen}), so star tides are exercised`, out.starTidesSeen > 0);
    check('Seismic stress = residual + tidal stress + tidal heating, exactly, on every body', out.heatBad.length === 0, out.heatBad.slice(0, 4));
    check(`Worlds with one moon of Size 2+ use the per-Size DM (${out.perSize.length} found)`,
        out.perSize.length > 0 && out.perSize.every(p => p.ok), out.perSize.filter(p => !p.ok));
    check('No page errors', errors.length === 0, errors.slice(0, 4));

    await browser.close();
    let fails = 0;
    for (const r of results) {
        if (!r.ok) fails++;
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${!r.ok && r.detail ? '  ' + JSON.stringify(r.detail) : ''}`);
    }
    console.log(`\n${results.length - fails}/${results.length} passed`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
