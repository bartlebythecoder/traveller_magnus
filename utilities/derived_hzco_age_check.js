// ---------------------------------------------------------------------------
// MgT2E DERIVED PROPERTIES, HZCO & AGE CHECK (System Editor test plan B.3.1-B.3.8)
//
// Tests real UI handlers and buttons in Edit System across fresh single-star (S1),
// fresh companion (S2), and v0.13.3 old-save (S3) MgT2E hexes:
//   B.3.1  Type a primary Mass in Derived Properties (1.85), change Type, Save ->
//          Mass kept (is-manual in System Details), lum/diam/temp recalculated.
//   B.3.2  Clear hand-set Mass (both emptying box and clicking x), Preview, Save ->
//          Mass recalculated from type (1.85 -> table), hand-set colour gone.
//   B.3.3  Type HZCO 2.5, change primary Type, Save -> 2.5 kept. Reopen, change Type
//          without typing HZCO, Save -> HZCO recalculated.
//   B.3.4  M -> F primary change on 3 unedited fresh systems -> record HZCO,
//          mainworld orbit & tempBand before/after; pinned mainworld orbit stays put.
//   B.3.5  S2 with primary Companion -> trigger HZCO recalculation, verify 0.0000 gap
//          against sqrt(primary.lum + companions.lum).
//   B.3.6  M7 V -> A0 V Save -> record age before/after and A0 V lifespan (~1.39 Gyr).
//   B.3.7  Derived row edit straight to Save without Preview; separately type then
//          Cancel -> Discard restores byte-identical hex state.
//   B.3.8  Type Age 1.0, Save -> age 1.0 saved, System Details shows 1.00 Gyr, and
//          trace log (window.batchLogData) confirms worlds use it ("DM (Age 1-2): -8").
//
//   node utilities/derived_hzco_age_check.js
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const OLD_SAVE = 'sectors/solo_6_2026_05_31.json';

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

async function installHelpers(page) {
    await page.evaluate(() => {
        window.__btn = (label) => {
            const btns = [...document.querySelectorAll('#se-editor-panel button')].filter(b => b.textContent.trim() === label && b.offsetParent);
            const b = btns[btns.length - 1];
            if (!b) throw new Error('Missing button: ' + label);
            b.click();
        };
        window.__primaryPad = () => {
            const panel = document.getElementById('se-editor-panel');
            return panel && panel.querySelector('details[data-primary-star]');
        };
        window.__setStarSelect = (starDet, label, value) => {
            const lbl = [...starDet.querySelectorAll('label')].find(l => l.textContent === label);
            const sel = lbl && lbl.nextElementSibling;
            if (!sel || sel.tagName !== 'SELECT') throw new Error('Missing select: ' + label);
            sel.value = value;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
        };
        window.__derivedInput = (scopeEl, labelText) => {
            const lbl = [...scopeEl.querySelectorAll('label')].find(l => l.textContent === labelText);
            return lbl ? lbl.nextElementSibling : null;
        };
        window.__derivedClearBtn = (scopeEl, labelText) => {
            const lbl = [...scopeEl.querySelectorAll('label')].find(l => l.textContent === labelText);
            return lbl ? lbl.parentElement.querySelector('button') : null;
        };
        window.__readSystemDetailsPrimaryMass = (hexId) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            openHexEditor(hexId);
            const root = document.getElementById('editor-mgt-system-root');
            const firstStar = root && root.querySelector('.system-tree > details');
            const massSpan = firstStar && [...firstStar.querySelectorAll('.system-stats > span')].find(s => s.textContent.startsWith('Mass (M☉):'));
            const strong = massSpan && massSpan.querySelector('strong');
            const ageSpan = root && [...root.querySelectorAll('.system-stats > span')].find(s => s.textContent.startsWith('Age:'));
            const ageText = ageSpan ? ageSpan.textContent.trim() : null;
            const res = strong ? { text: strong.textContent.trim(), isManual: strong.classList.contains('is-manual'), ageText } : null;
            closeHexEditor();
            return res;
        };
        window.__findTreeMW = (sys) => {
            let hit = null;
            const walk = (list) => (list || []).forEach(b => {
                if (b && (b.type === 'Mainworld' || b.isMainworld || b.isLunarMainworld)) hit = b;
                if (b && b.moons) walk(b.moons);
            });
            walk(sys && sys.worlds);
            return hit || (sys && sys.mainworld);
        };
        window.__saveAndWait = async () => {
            window.__btn('Save');
            await new Promise(r => { const t = setInterval(() => { if (!document.getElementById('se-editor-panel')) { clearInterval(t); r(); } }, 40); });
        };
        window.__discard = async () => {
            window.__btn('Cancel');
            await new Promise(r => setTimeout(r, 80));
            const dlg = document.getElementById('se-warn-dialog');
            if (dlg && dlg.style.display !== 'none') {
                const db = [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === 'Discard');
                if (db) db.click();
            }
            await new Promise(r => { const t = setInterval(() => { if (!document.getElementById('se-editor-panel')) { clearInterval(t); r(); } }, 40); });
        };
    });
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    let fails = 0;
    const say = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };

    const page = await openApp(browser);
    await installHelpers(page);

    // Build a 48-hex fresh MgT2E pool so every test picks unedited hexes
    const pool = await page.evaluate(async () => {
        setRandomSeed('TravellerMagnus');
        hexStates.clear(); selectedHexes.clear();
        const ids = [];
        for (let i = 0; i < 48; i++) {
            const h = getHexId(1 + (i % 8) * 2, 1 + Math.floor(i / 8) * 2);
            ids.push(h); hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h);
        }
        await runMgT2EMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h)?.mgtSystem)) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        const s1 = ids.filter(h => hexStates.get(h).mgtSystem.stars.length === 1);
        const s2Comp = ids.filter(h => hexStates.get(h).mgtSystem.stars.some((s, i) => i > 0 && s.role === 'Companion' && (s.parentStarIdx ?? 0) === 0));
        const mPrim = ids.filter(h => {
            const st = hexStates.get(h).mgtSystem.stars[0];
            return st.sType === 'M' && st.sClass === 'V';
        });
        const m7Prim = ids.filter(h => {
            const p = hexStates.get(h).mgtSystem.stars[0];
            return p.sType === 'M' && p.subType === 7 && p.sClass === 'V';
        });
        const bioHex = ids.find(h => hexStates.get(h).mgtSystem.worlds.some(w => w.biomass >= 1 && w.type !== 'Empty' && w.type !== 'Planetoid Belt'));
        return { s1, s2Comp, mPrim, m7Prim, bioHex };
    });

    const usedHexes = new Set();
    const pickUnused = (arr, n = 1) => {
        const out = [];
        for (const h of arr) {
            if (!usedHexes.has(h)) { usedHexes.add(h); out.push(h); if (out.length === n) break; }
        }
        return out;
    };

    const pageOld = await openApp(browser);
    await installHelpers(pageOld);
    const oldPool = await pageOld.evaluate(async (rel) => {
        const data = await (await fetch('/' + rel)).json();
        applyLoadedMapData(data);
        const all = [...hexStates.keys()].filter(h => {
            const s = hexStates.get(h);
            return s && s.mgtSystem && SystemEditor.canEdit(h) && s.mgtSystem.stars.length > 1 && ['O','B','A','F','G','K','M'].includes(s.mgtSystem.stars[0].sType);
        }).sort();
        return all.slice(0, 4);
    }, OLD_SAVE);

    // -----------------------------------------------------------------------
    // B.3.1: Type primary Mass (1.85), change Type, Save (S1, S2, S3)
    // -----------------------------------------------------------------------
    const b31S1 = pickUnused(pool.s1, 1)[0];
    const b31S2 = pickUnused(pool.s2Comp, 1)[0];
    const b31S3 = oldPool[0];
    {
        const cases = [
            { label: 'S1', p: page, h: b31S1, newType: 'F' },
            { label: 'S2', p: page, h: b31S2, newType: 'G' },
            { label: 'S3', p: pageOld, h: b31S3, newType: 'F' },
        ];
        for (const c of cases) {
            const r = await c.p.evaluate(async ({ h, newType }) => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                SystemEditor.openEdit(h);
                const prim = window.__primaryPad();
                const derived = prim.querySelector('details[data-derived-star-id]');
                derived.open = true;
                const massInp = window.__derivedInput(derived, 'Mass:');
                massInp.value = '1.85';
                massInp.dispatchEvent(new Event('change', { bubbles: true }));
                await new Promise(r => setTimeout(r, 60));
                window.__setStarSelect(window.__primaryPad(), 'Type:', newType);
                await new Promise(r => setTimeout(r, 60));
                await window.__saveAndWait();
                const st = hexStates.get(h).mgtSystem.stars[0];
                const tbl = MgT2EStellarEngine.generateStarObject(st.sType, st.subType, st.sClass, 'Ref');
                const detMass = window.__readSystemDetailsPrimaryMass(h);
                return {
                    h, mass: st.mass, tblMass: tbl.mass, mf: st._manualFields || [],
                    lumOk: Math.abs(st.lum - tbl.lum) < 1e-6,
                    diamOk: Math.abs(st.diam - tbl.diam) < 1e-6,
                    tempOk: Math.abs(st.temp - tbl.temp) < 1e-6,
                    detMass, sName: `${st.sType}${st.subType} ${st.sClass}`
                };
            }, { h: c.h, newType: c.newType });
            say(r.mass === 1.85 && Math.abs(r.mass - r.tblMass) > 0.1 && r.mf.includes('mass') && r.lumOk && r.diamOk && r.tempOk && r.detMass && r.detMass.isManual && r.detMass.text === '1.85',
                `B.3.1 (${c.label} ${r.h} -> ${r.sName}): mass=${r.mass} (tbl=${r.tblMass}), mf=${JSON.stringify(r.mf)}, lum/diam/temp=${r.lumOk}/${r.diamOk}/${r.tempOk}, SystemDetails=${JSON.stringify(r.detMass)}`);
        }
    }

    // -----------------------------------------------------------------------
    // B.3.2: Clear hand-set Mass (both empty box and x button), Preview, Save
    // -----------------------------------------------------------------------
    {
        const cases = [
            { label: 'empty-box S1', p: page, h: b31S1, method: 'empty' },
            { label: 'x-btn S2', p: page, h: b31S2, method: 'clearBtn' },
        ];
        for (const c of cases) {
            const r = await c.p.evaluate(async ({ h, method }) => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                const massBefore = hexStates.get(h).mgtSystem.stars[0].mass;
                SystemEditor.openEdit(h);
                const prim = window.__primaryPad();
                const derived = prim.querySelector('details[data-derived-star-id]');
                derived.open = true;
                if (method === 'empty') {
                    const inp = window.__derivedInput(derived, 'Mass:');
                    inp.value = '';
                    inp.dispatchEvent(new Event('change', { bubbles: true }));
                } else {
                    window.__derivedClearBtn(derived, 'Mass:').click();
                }
                window.__btn('Preview');
                await new Promise(r => setTimeout(r, 60));
                const panelMassAfterPreview = window.__derivedInput(window.__primaryPad().querySelector('details[data-derived-star-id]'), 'Mass:').value;
                await window.__saveAndWait();
                const st = hexStates.get(h).mgtSystem.stars[0];
                const tbl = MgT2EStellarEngine.generateStarObject(st.sType, st.subType, st.sClass, 'Ref');
                const detMass = window.__readSystemDetailsPrimaryMass(h);
                return {
                    h, massBefore, mass: st.mass, tblMass: tbl.mass, mf: st._manualFields || [],
                    panelMassAfterPreview, detMass
                };
            }, { h: c.h, method: c.method });
            say(r.massBefore === 1.85 && Math.abs(r.mass - r.tblMass) < 1e-6 && Math.abs(r.mass - 1.85) > 0.1 && !r.mf.includes('mass') && r.detMass && !r.detMass.isManual,
                `B.3.2 (${c.label} ${r.h}): ${r.massBefore} -> ${r.mass} (table=${r.tblMass}), panelPreview=${r.panelMassAfterPreview}, mf=${JSON.stringify(r.mf)}, SystemDetails=${JSON.stringify(r.detMass)}`);
        }
    }

    // -----------------------------------------------------------------------
    // B.3.3: Type HZCO 2.5 -> change Type -> Save (kept); Reopen -> change Type -> Save (recalculated)
    // -----------------------------------------------------------------------
    {
        const cases = [
            { label: 'S1', p: page, h: pickUnused(pool.s1, 1)[0] },
            { label: 'S2', p: page, h: pickUnused(pool.s2Comp, 1)[0] },
            { label: 'S3', p: pageOld, h: oldPool[1] },
        ];
        for (const c of cases) {
            const r = await c.p.evaluate(async (h) => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                SystemEditor.openEdit(h);
                const panel = document.getElementById('se-editor-panel');
                const hzInp = window.__derivedInput(panel, 'HZCO:');
                hzInp.value = '2.5';
                hzInp.dispatchEvent(new Event('change', { bubbles: true }));
                await new Promise(r => setTimeout(r, 60));
                const nextT = hexStates.get(h).mgtSystem.stars[0].sType === 'F' ? 'K' : 'F';
                window.__setStarSelect(window.__primaryPad(), 'Type:', nextT);
                await new Promise(r => setTimeout(r, 60));
                await window.__saveAndWait();
                const afterFirst = hexStates.get(h).mgtSystem.hzco;

                SystemEditor.openEdit(h);
                const nextT2 = nextT === 'F' ? 'G' : 'F';
                window.__setStarSelect(window.__primaryPad(), 'Type:', nextT2);
                await new Promise(r => setTimeout(r, 60));
                await window.__saveAndWait();
                const sys2 = hexStates.get(h).mgtSystem;
                const compLum = sys2.stars.slice(1).filter(s => s.role === 'Companion' && (s.parentStarIdx ?? 0) === 0).reduce((a, s) => a + (s.lum || 0), 0);
                const expected2 = MgT2EStellarEngine.convertAuToOrbit(Math.sqrt(sys2.stars[0].lum + compLum));
                return { h, afterFirst, afterSecond: sys2.hzco, expected2 };
            }, c.h);
            say(Math.abs(r.afterFirst - 2.5) < 1e-6 && Math.abs(r.afterSecond - r.expected2) < 1e-6 && Math.abs(r.afterSecond - 2.5) > 0.01,
                `B.3.3 (${c.label} ${r.h}): first=${r.afterFirst}, second=${r.afterSecond.toFixed(4)} (expected=${r.expected2.toFixed(4)})`);
        }
    }

    // -----------------------------------------------------------------------
    // B.3.4: M -> F primary change on 3 unedited fresh systems (observe HZCO, MW orbit & tempBand)
    // -----------------------------------------------------------------------
    {
        const mHexes = pickUnused(pool.mPrim, 3);
        for (const h of mHexes) {
            const r = await page.evaluate(async (hx) => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                const sys0 = hexStates.get(hx).mgtSystem;
                const mw0 = window.__findTreeMW(sys0);
                const before = { hzco: Number(sys0.hzco.toFixed(3)), mwOrbit: Number(mw0.orbitId.toFixed(3)), band: mw0.tempBand, tempK: Math.round(mw0.meanTempK || 0), star: `${sys0.stars[0].sType}${sys0.stars[0].subType} ${sys0.stars[0].sClass}` };
                SystemEditor.openEdit(hx);
                window.__setStarSelect(window.__primaryPad(), 'Type:', 'F');
                await new Promise(r => setTimeout(r, 60));
                await window.__saveAndWait();
                const sys1 = hexStates.get(hx).mgtSystem;
                const mw1 = window.__findTreeMW(sys1);
                const after = { hzco: Number(sys1.hzco.toFixed(3)), mwOrbit: Number(mw1.orbitId.toFixed(3)), band: mw1.tempBand, tempK: Math.round(mw1.meanTempK || 0), star: `${sys1.stars[0].sType}${sys1.stars[0].subType} ${sys1.stars[0].sClass}` };
                return { hx, before, after };
            }, h);
            say(r.before.star.startsWith('M') && r.after.star.startsWith('F') && r.after.hzco > r.before.hzco && Math.abs(r.after.mwOrbit - r.before.mwOrbit) < 1e-6,
                `B.3.4 (${r.hx} ${r.before.star}->${r.after.star}): HZCO ${r.before.hzco}->${r.after.hzco}, MW orbit ${r.before.mwOrbit}->${r.after.mwOrbit} (pinned), band ${r.before.band}(${r.before.tempK}K)->${r.after.band}(${r.after.tempK}K)`);
        }
    }

    // -----------------------------------------------------------------------
    // B.3.5: S2 with primary Companion -> compare recalculated HZCO vs generation formula
    // -----------------------------------------------------------------------
    {
        const compHexes = pickUnused(pool.s2Comp, 3);
        for (const h of compHexes) {
            const r = await page.evaluate(async (hx) => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                const oldT = hexStates.get(hx).mgtSystem.stars[0].sType;
                const newT = oldT === 'G' ? 'K' : 'G';
                SystemEditor.openEdit(hx);
                window.__setStarSelect(window.__primaryPad(), 'Type:', newT);
                await new Promise(r => setTimeout(r, 60));
                await window.__saveAndWait();
                const sys = hexStates.get(hx).mgtSystem;
                const pLum = sys.stars[0].lum;
                const cLum = sys.stars.slice(1).filter(s => s.role === 'Companion' && (s.parentStarIdx ?? 0) === 0).reduce((a, s) => a + (s.lum || 0), 0);
                const genHzco = MgT2EStellarEngine.convertAuToOrbit(Math.sqrt(pLum + cLum));
                const primaryOnlyHzco = MgT2EStellarEngine.convertAuToOrbit(Math.sqrt(pLum));
                return { hx, editorHzco: sys.hzco, genHzco, primaryOnlyHzco, gap: Math.abs(sys.hzco - genHzco) };
            }, h);
            say(r.gap < 1e-6 && Math.abs(r.genHzco - r.primaryOnlyHzco) > 0.001,
                `B.3.5 (${r.hx}): editorHzco=${r.editorHzco.toFixed(4)}, genHzco=${r.genHzco.toFixed(4)}, primaryOnly=${r.primaryOnlyHzco.toFixed(4)}, gap=${r.gap.toFixed(6)}`);
        }
    }

    // -----------------------------------------------------------------------
    // B.3.6: Age after M7 V -> A0 V Save
    // -----------------------------------------------------------------------
    {
        const targets = pickUnused(pool.m7Prim, 2);
        for (const h of targets) {
            const r = await page.evaluate(async (hx) => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                const ageBefore = hexStates.get(hx).mgtSystem.age;
                SystemEditor.openEdit(hx);
                window.__setStarSelect(window.__primaryPad(), 'Type:', 'A');
                await new Promise(r => setTimeout(r, 60));
                window.__setStarSelect(window.__primaryPad(), 'Subtype:', '0');
                await new Promise(r => setTimeout(r, 60));
                await window.__saveAndWait();
                const sys = hexStates.get(hx).mgtSystem;
                const a0Span = MgT2EStellarEngine.generateStarObject('A', 0, 'V', 'Ref');
                const maxLife = 10 / Math.pow(a0Span.mass, 2.5);
                return { hx, ageBefore, ageAfter: sys.age, maxLife: Number(maxLife.toFixed(3)), star: `${sys.stars[0].sType}${sys.stars[0].subType} ${sys.stars[0].sClass}` };
            }, h);
            say(r.ageAfter > 0 && r.ageAfter <= r.maxLife,
                `B.3.6 (${r.hx} M7 V->${r.star}): age ${r.ageBefore} -> ${r.ageAfter} Gyr (A0 V lifespan=${r.maxLife} Gyr)`);
        }
    }

    // -----------------------------------------------------------------------
    // B.3.7: Derived row edit -> Save without Preview; separately type -> Cancel -> Discard
    // -----------------------------------------------------------------------
    {
        const h = pickUnused(pool.s1, 1)[0];
        const r = await page.evaluate(async (hx) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openEdit(hx);
            const derived = window.__primaryPad().querySelector('details[data-derived-star-id]');
            derived.open = true;
            const massInp = window.__derivedInput(derived, 'Mass:');
            massInp.value = '1.25';
            massInp.dispatchEvent(new Event('change', { bubbles: true }));
            // Click Save immediately before setTimeout(_preview, 0)
            window.__btn('Save');
            await new Promise(r => { const t = setInterval(() => { if (!document.getElementById('se-editor-panel')) { clearInterval(t); r(); } }, 20); });
            const savedMass = hexStates.get(hx).mgtSystem.stars[0].mass;

            const snapBefore = JSON.stringify(hexStates.get(hx));
            SystemEditor.openEdit(hx);
            const derived2 = window.__primaryPad().querySelector('details[data-derived-star-id]');
            derived2.open = true;
            const massInp2 = window.__derivedInput(derived2, 'Mass:');
            massInp2.value = '1.99';
            massInp2.dispatchEvent(new Event('change', { bubbles: true }));
            await new Promise(r => setTimeout(r, 80));
            const midEditMass = hexStates.get(hx).mgtSystem.stars[0].mass;
            await window.__discard();
            const snapAfter = JSON.stringify(hexStates.get(hx));
            return { savedMass, midEditMass, restoredIdentical: snapBefore === snapAfter };
        }, h);
        say(r.savedMass === 1.25 && r.midEditMass === 1.99 && r.restoredIdentical,
            `B.3.7 (${h}): saveNoPreview=${r.savedMass}, midEdit=${r.midEditMass}, discardRestored=${r.restoredIdentical}`);
    }

    // -----------------------------------------------------------------------
    // B.3.8: Age box = 1.0, Save -> age 1.0 saved, System Details 1.00 Gyr,
    //        and trace log (window.batchLogData) confirms worlds use it
    // -----------------------------------------------------------------------
    {
        const h = usedHexes.has(pool.bioHex) ? pickUnused(pool.s1, 1)[0] : (usedHexes.add(pool.bioHex), pool.bioHex);
        const r = await page.evaluate(async (hx) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openEdit(hx);
            const panel = document.getElementById('se-editor-panel');
            const ageInp = window.__derivedInput(panel, 'Age:');
            ageInp.value = '1.0';
            ageInp.dispatchEvent(new Event('change', { bubbles: true }));
            await new Promise(r => setTimeout(r, 60));

            window.batchLogData = [];
            window.isLoggingEnabled = true;
            await window.__saveAndWait();
            window.isLoggingEnabled = false;

            const savedAge = hexStates.get(hx).mgtSystem.age;
            const det = window.__readSystemDetailsPrimaryMass(hx);
            const age12Logs = window.batchLogData.filter(l => l.includes('DM (Age 1-2): -8'));
            return { hx, savedAge, ageText: det && det.ageText, age12Count: age12Logs.length, sample: age12Logs.slice(0, 2) };
        }, h);
        say(r.savedAge === 1.0 && r.ageText === 'Age: 1.00 Gyr' && r.age12Count > 0,
            `B.3.8 (${r.hx}): savedAge=${r.savedAge}, SystemDetails="${r.ageText}", batchLogData 'DM (Age 1-2): -8' hits=${r.age12Count}`);
    }

    say(page.errors.length === 0 && pageOld.errors.length === 0,
        `errors: fresh=${page.errors.length}, old=${pageOld.errors.length}`);

    await browser.close();
    console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
    process.exit(fails ? 1 : 0);
})();
