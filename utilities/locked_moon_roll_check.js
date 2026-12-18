// ---------------------------------------------------------------------------
// LOCKED-BODY-COUNT MOON ROLL CHECK (System Editor v0.21.1, changelog item 33)
//
// When MgT2E body count is locked (seedSys && !seedSys._allowAddBodies),
// generatePhysicals must skip the moon-quantity roll and extra-moon loop
// (skipNewMoons) rather than rolling phantom moons/rings and trimming them later.
//
// Checks (real UI + browser via http://localhost:8765/hex_map.html):
//   A  Fresh 1-A-0202 (TravellerMagnus, Daun III, +Ring, Save): 0 extra moons/rings
//      rolled inside generatePhysicals; Daun keeps 12.873 pd; 4 saved moons intact.
//   B  Fresh 1-A-0802 (Reykjavik A-VI, +Moon, Orbit pd = 2.47, Preview & Save):
//      stays at 2.47 pd (not pushed to 3.4167 pd by a phantom moon).
//   C  12 fresh hexes (TravellerMagnus): 0 extra moons & 0 extra rings added inside
//      generatePhysicals across all non-belt worlds.
//   D  Old saves (v0.13.3 solo_6_2026_05_31.json and v0.18.3 solo_6_2026_11_15.json, 40 hexes
//      each): 0 extra moons & 0 extra rings added inside generatePhysicals.
//   E  Unseeded generation (10 top-down + 10 bottom-up hexes) still rolls moons
//      normally, and _allowAddBodies: true still allows generatePhysicals to roll moons.
//
//   [FAST=1] node utilities/locked_moon_roll_check.js
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const FAST = process.env.FAST === '1';

async function openApp(browser) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined' && typeof runMgT2EMacro === 'function');
    await page.evaluate(() => { window.confirm = () => true; window.isLoggingEnabled = false; });
    return page;
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    let fails = 0;
    const say = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };

    // ---- A, B, C, E on fresh hexes ----
    {
        const page = await openApp(browser);

        // A: Fresh 1-A-0202 Daun III +Ring, Save
        const resA = await page.evaluate(async () => {
            setRandomSeed('TravellerMagnus');
            hexStates.clear(); selectedHexes.clear();
            const h = getHexId(1, 1);
            hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h);
            await runMgT2EMacro(true);
            await new Promise(r => { const t = setInterval(() => { if (hexStates.get(h)?.mgtSystem) { clearInterval(t); r(); } }, 50); });
            selectedHexes.clear();

            const origPhys = MgT2EWorldEngine.generatePhysicals;
            let extraMoons = 0, extraRings = 0, daunMoonsInPhys = null;
            MgT2EWorldEngine.generatePhysicals = function(sys, mw, opts) {
                const bM = sys.worlds.map(w => (w.moons || []).length);
                const bR = sys.worlds.map(w => (w.rings || []).length);
                const r = origPhys.call(this, sys, mw, opts);
                sys.worlds.forEach((w, i) => {
                    if (w.type === 'Empty' || w.type === 'Planetoid Belt') return;
                    const dm = (w.moons || []).length - bM[i];
                    const dr = (w.rings || []).length - bR[i];
                    if (dm > 0) extraMoons += dm;
                    if (dr > 0) extraRings += dr;
                });
                const d3 = sys.worlds.find(w => w.name === 'Daun III');
                if (d3) daunMoonsInPhys = d3.moons.map(m => ({ name: m.name || '', _id: m._id || null, pd: m.pd }));
                return r;
            };

            SystemEditor.openEdit(h);
            const sum = [...document.querySelectorAll('#se-editor-panel summary')].find(s =>
                [...s.querySelectorAll('span')].some(x => /Daun III(?![-\w])/.test(x.textContent)) &&
                [...s.querySelectorAll('button')].some(b => b.textContent.trim() === '+Ring')
            );
            [...sum.querySelectorAll('button')].find(b => b.textContent.trim() === '+Ring').click();
            [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Save').click();
            await new Promise(r => { const t = setInterval(() => { if (!document.getElementById('se-editor-panel')) { clearInterval(t); r(); } }, 50); });
            MgT2EWorldEngine.generatePhysicals = origPhys;

            const d3After = hexStates.get(h).mgtSystem.worlds.find(w => w.name === 'Daun III');
            const daun = d3After.moons.find(m => m.name === 'Daun');
            return {
                h,
                extraMoons,
                extraRings,
                daunMoonsInPhysLen: daunMoonsInPhys ? daunMoonsInPhys.length : -1,
                savedMoonsLen: d3After.moons.length,
                daunPd: daun ? Number(daun.pd.toFixed(4)) : null,
                ringsLen: d3After.rings.length,
            };
        });
        say(resA.extraMoons === 0 && resA.extraRings === 0 && resA.daunMoonsInPhysLen === 4 && resA.savedMoonsLen === 4 && Math.abs(resA.daunPd - 12.873) < 0.001 && resA.ringsLen === 1,
            `A  1-A-0202 Daun III +Ring Save: extraMoons=${resA.extraMoons}, extraRings=${resA.extraRings}, inPhys=${resA.daunMoonsInPhysLen}, saved=${resA.savedMoonsLen}, Daun pd=${resA.daunPd}, rings=${resA.ringsLen}`);

        // B: Fresh 1-A-0802 Reykjavik A-VI +Moon at pd=2.47, Preview & Save
        const resB = await page.evaluate(async () => {
            setRandomSeed('TravellerMagnus');
            hexStates.clear(); selectedHexes.clear();
            const ids = [];
            for (let i = 0; i < 12; i++) {
                const h = getHexId(1 + (i % 4) * 3, 1 + Math.floor(i / 4) * 4);
                ids.push(h); hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h);
            }
            await runMgT2EMacro(true);
            await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h)?.mgtSystem)) { clearInterval(t); r(); } }, 50); });
            selectedHexes.clear();

            const h = '1-A-0802';
            SystemEditor.openEdit(h);
            const findDet = () => [...document.querySelectorAll('#se-editor-panel details')].find(d => {
                const s = d.querySelector('summary');
                return s && /Reykjavik A-VI(?![-\w])/.test(s.textContent) && [...s.querySelectorAll('button')].some(b => b.textContent.trim() === '+Moon');
            });
            let det = findDet(); det.open = true;
            [...det.querySelector('summary').querySelectorAll('button')].find(b => b.textContent.trim() === '+Moon').click();
            det = findDet(); det.open = true;
            const pdInputs = [...det.querySelectorAll('input')].filter(inp => inp.previousElementSibling && inp.previousElementSibling.textContent.includes('⌀'));
            const lastPd = pdInputs[pdInputs.length - 1];
            lastPd.value = '2.47';
            lastPd.dispatchEvent(new Event('change', { bubbles: true }));
            [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Preview').click();
            const previewPd = hexStates.get(h).mgtSystem.worlds.find(w => w.name === 'Reykjavik A-VI').moons.find(m => m.editorAdded).pd;
            [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Save').click();
            await new Promise(r => { const t = setInterval(() => { if (!document.getElementById('se-editor-panel')) { clearInterval(t); r(); } }, 50); });
            const savedMoons = hexStates.get(h).mgtSystem.worlds.find(w => w.name === 'Reykjavik A-VI').moons;
            const savedEd = savedMoons.find(m => m.editorAdded);
            return { previewPd: Number(previewPd.toFixed(4)), savedPd: savedEd ? Number(savedEd.pd.toFixed(4)) : null, totalMoons: savedMoons.length, ids };
        });
        say(resB.previewPd === 2.47 && resB.savedPd === 2.47 && resB.totalMoons === 1,
            `B  1-A-0802 Reykjavik A-VI +Moon pd=2.47: preview=${resB.previewPd}, saved=${resB.savedPd}, totalMoons=${resB.totalMoons}`);

        // C: 12 fresh hexes (skip 1-A-0202 and 1-A-0802 already edited or rebuild cleanly)
        const resC = await page.evaluate(async () => {
            setRandomSeed('TravellerMagnus');
            hexStates.clear(); selectedHexes.clear();
            const ids = [];
            for (let i = 0; i < 12; i++) {
                const h = getHexId(1 + (i % 4) * 3, 1 + Math.floor(i / 4) * 4);
                ids.push(h); hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h);
            }
            await runMgT2EMacro(true);
            await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h)?.mgtSystem)) { clearInterval(t); r(); } }, 50); });
            selectedHexes.clear();

            const origPhys = MgT2EWorldEngine.generatePhysicals;
            let worlds = 0, extraMoons = 0, extraRings = 0, captured = false;
            MgT2EWorldEngine.generatePhysicals = function(sys, mw, opts) {
                const bM = sys.worlds.map(w => (w.moons || []).length);
                const bR = sys.worlds.map(w => (w.rings || []).length);
                const r = origPhys.call(this, sys, mw, opts);
                if (!captured) {
                    captured = true;
                    sys.worlds.forEach((w, i) => {
                        if (w.type === 'Empty' || w.type === 'Planetoid Belt') return;
                        worlds++;
                        if ((w.moons || []).length > bM[i]) extraMoons += (w.moons.length - bM[i]);
                        if ((w.rings || []).length > bR[i]) extraRings += (w.rings.length - bR[i]);
                    });
                }
                return r;
            };
            for (const h of ids) {
                captured = false;
                SystemEditor.openEdit(h);
                [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Preview').click();
                [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Cancel').click();
                const db = [...document.querySelectorAll('#se-warn-dialog button')].find(b => b.textContent.trim() === 'Discard');
                if (db) db.click();
            }
            MgT2EWorldEngine.generatePhysicals = origPhys;
            return { worlds, extraMoons, extraRings };
        });
        say(resC.worlds >= 90 && resC.extraMoons === 0 && resC.extraRings === 0,
            `C  12 fresh hexes (${resC.worlds} non-belt worlds): extraMoons=${resC.extraMoons}, extraRings=${resC.extraRings}`);

        // E: Unseeded generation and _allowAddBodies: true still roll moons normally
        const resE = await page.evaluate(() => {
            setRandomSeed('TravellerMagnus');
            let tdMoons = 0, buMoons = 0;
            for (let i = 0; i < 10; i++) {
                const h = getHexId(2 + i, 2);
                const td = generateMgT2ESystemTopDown(h);
                tdMoons += td.worlds.reduce((a, w) => a + (w.moons || []).length, 0);
                const bu = MgT2EBottomUpGenerator.generateSystem(h);
                buMoons += bu.worlds.reduce((a, w) => a + (w.moons || []).length, 0);
            }
            // Seeded with _allowAddBodies: true
            let optsSeen = [];
            const origPhys = MgT2EWorldEngine.generatePhysicals;
            MgT2EWorldEngine.generatePhysicals = function(sys, mw, opts) {
                optsSeen.push(opts ? { ...opts } : null);
                return origPhys.call(this, sys, mw, opts);
            };
            const allowSys = MgT2EBottomUpGenerator.generateSystem(getHexId(2, 2), {
                stars: [{ sType: 'G', subType: 2, sClass: 'V', mass: 1, lum: 1, diam: 1, temp: 5800 }],
                worlds: [],
                _allowAddBodies: true
            });
            MgT2EWorldEngine.generatePhysicals = origPhys;
            const allowMoons = allowSys.worlds.reduce((a, w) => a + (w.moons || []).length, 0);
            return { tdMoons, buMoons, allowMoons, skipFlag: !!(optsSeen[0] && optsSeen[0].skipNewMoons) };
        });
        say(resE.tdMoons > 0 && resE.buMoons > 0 && resE.skipFlag === false,
            `E  unseeded & _allowAddBodies=true: tdMoons=${resE.tdMoons}, buMoons=${resE.buMoons}, allowMoons=${resE.allowMoons}, skipNewMoons=${resE.skipFlag}`);
        say(page.errors.length === 0, `fresh page errors: ${page.errors.length}`);
        await page.context().close();
    }

    // ---- D: Old saves (v0.13.3 and v0.18.3, 40 hexes each) ----
    if (!FAST) {
        for (const saveRel of ['sectors/solo_6_2026_05_31.json', 'sectors/solo_6_2026_11_15.json']) {
            const page = await openApp(browser);
            const resD = await page.evaluate(async (rel) => {
                const data = await (await fetch('/' + rel)).json();
                applyLoadedMapData(data);
                const all = [...hexStates.keys()].filter(h => { const s = hexStates.get(h); return s && s.mgtSystem && SystemEditor.canEdit(h); }).sort();
                const pick = Array.from({ length: 40 }, (_, i) => all[Math.floor(i * all.length / 40)]);
                const origPhys = MgT2EWorldEngine.generatePhysicals;
                let worlds = 0, extraMoons = 0, extraRings = 0, captured = false;
                MgT2EWorldEngine.generatePhysicals = function(sys, mw, opts) {
                    const bM = sys.worlds.map(w => (w.moons || []).length);
                    const bR = sys.worlds.map(w => (w.rings || []).length);
                    const r = origPhys.call(this, sys, mw, opts);
                    if (!captured) {
                        captured = true;
                        sys.worlds.forEach((w, i) => {
                            if (w.type === 'Empty' || w.type === 'Planetoid Belt') return;
                            worlds++;
                            if ((w.moons || []).length > bM[i]) extraMoons += (w.moons.length - bM[i]);
                            if ((w.rings || []).length > bR[i]) extraRings += (w.rings.length - bR[i]);
                        });
                    }
                    return r;
                };
                for (const h of pick) {
                    captured = false;
                    SystemEditor.openEdit(h);
                    [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Preview').click();
                    [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === 'Cancel').click();
                    const db = [...document.querySelectorAll('#se-warn-dialog button')].find(b => b.textContent.trim() === 'Discard');
                    if (db) db.click();
                }
                MgT2EWorldEngine.generatePhysicals = origPhys;
                return { worlds, extraMoons, extraRings };
            }, saveRel);
            say(resD.worlds >= 250 && resD.extraMoons === 0 && resD.extraRings === 0 && page.errors.length === 0,
                `D  ${saveRel} (40 hexes, ${resD.worlds} non-belt worlds): extraMoons=${resD.extraMoons}, extraRings=${resD.extraRings}, errors=${page.errors.length}`);
            await page.context().close();
        }
    }

    await browser.close();
    console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
    process.exit(fails ? 1 : 0);
})();
