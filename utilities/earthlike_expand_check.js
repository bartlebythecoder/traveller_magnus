// ---------------------------------------------------------------------------
// MgT2E EARTH-LIKE (Ea) EXPAND CHECK (Sean, 2026-12-10)
//
// A mainworld carrying the user-added trade code "Ea" is expanded as an Earth-like world:
// the expand dialog asks once per batch for a life profile (and what to do with Ea worlds
// whose UWP doesn't qualify for Garden), the mainworld is anchored at the primary's
// habitable-zone centre, and the typed profile is pinned on it as a manual field.
//
// Proves, through the real Expand MgT2E System dialog:
//   1. the Ea section appears only when a hex in the batch carries Ea;
//   2. a profile that isn't four hex digits is refused (the dialog stays open);
//   3. every Garden Ea mainworld gets the typed profile, marked manual, and keeps Ea even
//      under "Recalculate all codes"; the auditor doesn't fail on Ea;
//   4. Ea mainworlds sit in the Temperate band far more often than the same worlds without Ea;
//   5. a non-Garden Ea world with "Expand them normally" is not pinned but keeps Ea;
//   6. a lunar (Sa) Ea mainworld is pinned too;
//   7. the same expand twice gives the same system (determinism);
//   8. no page errors.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/earthlike_expand_check.js
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const N = 40;               // hexes per batch
const PROFILE = '9A8B';     // a test value, not a rules fact

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

async function openApp(browser) {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('dialog', d => { if (d.type() === 'alert') page.errors.push('ALERT: ' + d.message()); d.accept(); });
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.MgT2ESocioEngine && window.generateMgT2ESystemTopDown);
    return { ctx, page };
}

// Builds N mainworld-only hexes. opts: { ea, garden, moon }
async function seedHexes(page, opts) {
    return page.evaluate(({ N, opts }) => {
        hexStates.clear();
        const ids = [];
        for (let i = 0; i < N; i++) {
            const hexId = getHexId(i % 8, Math.floor(i / 8));
            reseedForHex(hexId);   // the same seeded mainworld every run
            const mw = MgT2ESocioEngine.generateMainworldUWP(hexId);
            if (opts.garden) { mw.size = 7; mw.atm = 6; mw.atmCode = 6; mw.hydro = 6; mw.hydroCode = 6; }
            else { mw.size = 4; mw.atm = 3; mw.atmCode = 3; mw.hydro = 1; mw.hydroCode = 1; }
            const codes = MgT2ESocioEngine.calculateMgT2ETradeCodes(mw).filter(c => c !== 'Sa');
            if (opts.moon) codes.push('Sa');
            if (opts.ea) codes.push('Ea');
            mw.tradeCodes = codes;
            mw.isMoon = false;
            hexStates.set(hexId, { type: 'SYSTEM_PRESENT', name: mw.name, mgt2eData: mw });
            ids.push(hexId);
        }
        return ids;
    }, { N, opts });
}

// Opens Expand MgT2E System for every seeded hex; returns the modal's state before answering.
async function openExpand(page) {
    await page.evaluate(() => {
        selectedHexes.clear();
        for (const id of hexStates.keys()) selectedHexes.add(id);
        document.getElementById('ctx-expand-physical-mgt2e').click();
    });
    await page.waitForSelector('#expand-tc-modal');
    return page.evaluate(() => ({ hasEa: !!document.getElementById('expand-ea-section') }));
}

async function answer(page, { mode = 'recalc', life = PROFILE, nonGarden = null } = {}) {
    await page.check(`input[name="expand-tc-mode"][value="${mode}"]`);
    if (await page.$('#expand-ea-life')) await page.fill('#expand-ea-life', life);
    if (nonGarden) await page.check(`input[name="expand-ea-nongarden"][value="${nonGarden}"]`);
    await page.click('#expand-tc-go');
}

async function waitExpanded(page) {
    await page.waitForFunction(() => [...hexStates.values()].every(s => s.mgtSystem), null, { timeout: 120000 });
}

// A summary of every hex's mainworld after the expand.
async function summary(page) {
    return page.evaluate(() => {
        const out = [];
        for (const [id, s] of hexStates) {
            let mw = null;
            const find = l => { for (const w of l || []) { if (w.type === 'Mainworld' || w.isLunarMainworld) { mw = w; return true; } if (w.moons && find(w.moons)) return true; } return false; };
            find(s.mgtSystem.worlds);
            const audit = s.mgtSystem.auditResult;
            out.push({
                id, life: mw.lifeProfile, manual: Array.isArray(mw._manualFields) && mw._manualFields.includes('lifeProfile'),
                band: mw.tempBand, temp: mw.meanTempK, codes: (mw.tradeCodes || []).slice(), lunar: !!mw.isLunarMainworld,
                tcAuditFail: !!(audit && (audit.errors || []).some(e => /Trade Codes/.test(e.message))),
                sig: JSON.stringify([mw.orbitId, mw.lifeProfile, mw.meanTempK, s.mgtSystem.stars.map(x => x.sType + x.subType)])
            });
        }
        return out;
    });
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    const { page } = await openApp(browser);

    // 1. No Ea in the batch → no Ea section. Also the control run for the temperature comparison.
    await seedHexes(page, { ea: false, garden: true });
    let m = await openExpand(page);
    check('No Ea hex: dialog has no Ea section', !m.hasEa);
    await answer(page);
    await waitExpanded(page);
    const control = await summary(page);

    // 2. Ea batch: section shown, bad profile refused.
    await seedHexes(page, { ea: true, garden: true });
    m = await openExpand(page);
    check('Ea hex: dialog has the Ea section', m.hasEa);
    await page.check('input[name="expand-tc-mode"][value="recalc"]');
    await page.fill('#expand-ea-life', '9AZ');
    await page.click('#expand-tc-go');
    const stillOpen = await page.evaluate(() => !!document.getElementById('expand-tc-modal') &&
        document.getElementById('expand-ea-error').style.display !== 'none');
    check('Bad life profile "9AZ" refused (dialog stays open, error shown)', stillOpen);
    await answer(page);
    await waitExpanded(page);
    const ea = await summary(page);

    // 3. Pinned, manual, Ea kept under recalc, auditor quiet.
    const badLife = ea.filter(r => r.life !== PROFILE || !r.manual);
    check(`Every Ea mainworld has life ${PROFILE}, marked manual`, badLife.length === 0, badLife.slice(0, 3));
    check('Ea kept under "Recalculate all codes"', ea.every(r => r.codes.includes('Ea')));
    check('Auditor reports no trade-code failure for Ea', ea.every(r => !r.tcAuditFail), ea.filter(r => r.tcAuditFail).map(r => r.id));
    check('Control (no Ea) is not pinned', control.filter(r => r.life === PROFILE).length < N / 4);

    // 4. Steering: Temperate far more often with Ea.
    const temperate = rows => rows.filter(r => r.band === 'Temperate').length;
    const temps = rows => rows.map(r => Math.round(r.temp)).sort((a, b) => a - b);
    check(`Ea worlds Temperate ${temperate(ea)}/${N} vs ${temperate(control)}/${N} without Ea`,
        temperate(ea) >= Math.max(0.9 * N, temperate(control)));
    console.log('Ea mean temps (K):     ', temps(ea).join(' '));
    console.log('Control mean temps (K):', temps(control).join(' '));
    console.log('Ea non-Temperate:', ea.filter(r => r.band !== 'Temperate').map(r => `${r.id} ${r.band} ${Math.round(r.temp)}K`).join('; ') || 'none');

    // 7. Determinism: the same Ea expand again.
    await seedHexes(page, { ea: true, garden: true });
    await openExpand(page);
    await answer(page);
    await waitExpanded(page);
    const again = await summary(page);
    const diff = ea.filter((r, i) => r.sig !== again[i].sig);
    check('Same Ea expand twice gives the same systems', diff.length === 0, diff.slice(0, 2).map(r => r.id));

    // 5. Non-Garden Ea, "Expand them normally": not pinned, Ea kept, list shown.
    await seedHexes(page, { ea: true, garden: false });
    await openExpand(page);
    const listed = await page.evaluate(() => document.querySelectorAll('input[name="expand-ea-nongarden"]').length === 2);
    check('Non-Garden Ea hexes: the steer-or-skip choice is shown', listed);
    await answer(page, { nonGarden: 'skip' });
    await waitExpanded(page);
    const skip = await summary(page);
    check('Non-Garden Ea + skip: not pinned (no manual profile)', skip.every(r => !r.manual));
    check('Non-Garden Ea + skip: Ea kept', skip.every(r => r.codes.includes('Ea')));

    // 5b. Non-Garden Ea, "anyway": pinned.
    await seedHexes(page, { ea: true, garden: false });
    await openExpand(page);
    await answer(page, { nonGarden: 'anyway' });
    await waitExpanded(page);
    const anyway = await summary(page);
    check('Non-Garden Ea + anyway: pinned', anyway.every(r => r.life === PROFILE && r.manual));

    // 6. Lunar Ea mainworlds (Sa + Ea), keep-codes mode.
    await seedHexes(page, { ea: true, garden: true, moon: true });
    await openExpand(page);
    await answer(page, { mode: 'add' });
    await waitExpanded(page);
    const moon = await summary(page);
    const lunar = moon.filter(r => r.lunar);
    check(`Lunar Ea mainworlds pinned (${lunar.length} lunar of ${N})`, lunar.length > 0 && lunar.every(r => r.life === PROFILE && r.manual));

    // 8. No errors.
    check('No page errors', page.errors.length === 0, page.errors.slice(0, 5));

    await browser.close();
    let fails = 0;
    for (const r of results) {
        if (!r.ok) fails++;
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${!r.ok && r.detail ? '  ' + JSON.stringify(r.detail) : ''}`);
    }
    console.log(`\n${results.length - fails}/${results.length} passed`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
