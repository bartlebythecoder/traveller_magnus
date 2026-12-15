// ---------------------------------------------------------------------------
// SECTION E: T5 PARTICULARS (System Editor test plan E.1-E.7; E.8 already passed)
//
//   E.1  Zero-edit Preview + Save on 5 fresh T5 systems -> nothing changes.
//   E.2  Star type change K5 V -> F2 V -> decimal 2, T5 luminosity & diameter,
//        hzOrbit recalculated (2 -> 4).
//   E.3  +Secondary (Companion role) -> placed by orbitAU (no numbered slot),
//        shows at right distance in orrery, T5 luminosity and diameter.
//   E.4  Moons: no diameter (pd) field; drag a moon to reorder, Save, reopen ->
//        new order kept (OW-47).
//   E.5  Orbit # input on T5 world is whole numbers only; typing 2.4 gives 2.
//   E.6  Clear the mainworld flag, Save -> mainworld elected before generation
//        (closest eligible to HZ orbit, no gas giant).
//   E.7  Create a blank T5 system -> star-only preview works; no "No system
//        was produced" dialog (OW-48/49).
//
//   node utilities/t5_editor_check.js
// ---------------------------------------------------------------------------
setTimeout(() => { console.error('HARD TIMEOUT'); process.exit(2); }, 60000);
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';

async function openApp(browser) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() =>
        typeof hexStates !== 'undefined' &&
        typeof SystemEditor !== 'undefined' &&
        typeof runT5Macro === 'function' &&
        typeof T5_Stellar_Engine !== 'undefined' &&
        typeof UniversalMath !== 'undefined'
    );
    await page.evaluate(() => {
        window.confirm = () => true;
        window.isLoggingEnabled = false;
    });
    return { context, page };
}

async function installHelpers(page) {
    await page.evaluate(() => {
        window.__btn = (label, scope) => {
            const root = scope || document.getElementById('se-editor-panel');
            const btns = [...root.querySelectorAll('button')].filter(b => b.textContent.trim() === label && b.offsetParent !== null);
            const b = btns[btns.length - 1];
            if (!b) throw new Error('Missing button: ' + label);
            b.click();
            return b;
        };
        window.__closeEditor = () => {
            if (document.getElementById('se-editor-panel')) {
                SystemEditor.close();
                const dlg = document.getElementById('se-warn-dialog');
                if (dlg && dlg.style.display !== 'none') {
                    const disc = [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === 'Discard');
                    if (disc) disc.click();
                }
            }
            const engDlg = document.getElementById('se-engine-dialog');
            if (engDlg && engDlg.style.display !== 'none') {
                const cancel = document.getElementById('btn-se-engine-cancel');
                if (cancel) cancel.click();
            }
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
        };
        window.__t5Snapshot = (sys) => ({
            hzOrbit: sys.hzOrbit,
            stars: (sys.stars || []).map((st, si) => ({
                name: st.name, role: st.role, type: st.type, decimal: st.decimal, size: st.size,
                luminosity: st.luminosity, diam: st.diam,
                orbitID: si === 0 ? null : (st.orbitID ?? null),
                distAU: si === 0 ? null : (st.distAU ?? null),
                orbitAU: si === 0 ? null : (st.orbitAU ?? null),
                orbits: (st.orbits || []).filter(o => o.contents && o.contents.type !== 'Empty').map(o => ({
                    orbit: o.orbit,
                    type: o.contents.type,
                    worldType: o.contents.worldType,
                    name: o.contents.name,
                    uwp: o.contents.uwp || null,
                    size: o.contents.size,
                    isMainworld: !!(o.contents.isMainworld || o.contents.type === 'Mainworld'),
                    satellites: (o.contents.satellites || []).map(m => ({
                        name: m.name, type: m.type, worldType: m.worldType,
                        uwp: m.uwp || null, size: m.size,
                        orbitLetter: m.orbitLetter || null,
                        isCloseSatellite: m.isCloseSatellite ?? null,
                        isMainworld: !!(m.isMainworld || m.type === 'Mainworld')
                    }))
                }))
            }))
        });
    });
}

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
    const { page } = await openApp(browser);
    await installHelpers(page);

    let passed = 0, failed = 0;
    const assert = (cond, label, detail) => {
        if (cond) { passed++; console.log(`  PASS: ${label}${detail ? ' — ' + detail : ''}`); }
        else { failed++; console.error(`  FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
    };

    const pool = await page.evaluate(async () => {
        setRandomSeed('TravellerMagnus');
        hexStates.clear();
        selectedHexes.clear();
        const ids = [];
        for (let r = 1; r <= 3; r++) {
            for (let c = 1; c <= 8; c++) {
                const h = getHexId(c, r);
                ids.push(h);
                hexStates.set(h, { type: 'SYSTEM_PRESENT' });
                selectedHexes.add(h);
            }
        }
        await runT5Macro(true);
        await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h)?.t5System)) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        const hasMultiMoons = (s) => (s.stars || []).some(st =>
            (st.orbits || []).some(o => o.contents && (o.contents.satellites || []).length >= 2)
        );
        const hasMultipleBodies = (s) => ((s.stars?.[0]?.orbits || []).filter(o => o.contents && o.contents.type !== 'Empty').length >= 3);

        const emptyHex = getHexId(1, 5);
        hexStates.set(emptyHex, { type: 'EMPTY' });

        return {
            first5: ids.slice(0, 5),
            starHex: ids[5],
            compHex: ids.find((h, i) => i >= 5 && (hexStates.get(h).t5System?.stars?.length || 0) === 1) || ids[6],
            moonHex: ids.find((h, i) => i >= 5 && hasMultiMoons(hexStates.get(h).t5System)) || ids[7],
            orbitHex: ids.find((h, i) => i >= 8 && hasMultipleBodies(hexStates.get(h).t5System)) || ids[8],
            mwHex: ids.find((h, i) => i >= 10 && hasMultipleBodies(hexStates.get(h).t5System)) || ids[10],
            emptyHex
        };
    });

    console.log('T5 pool:', pool);

    // ── E.1: Zero-edit Preview + Save on 5 fresh T5 systems ──────────────────
    console.log('\n[E.1] Zero-edit Preview + Save on 5 fresh T5 systems');
    {
        const diffs = await page.evaluate((hs) => {
            const out = [];
            for (const h of hs) {
                window.__closeEditor();
                const before = window.__t5Snapshot(hexStates.get(h).t5System);
                SystemEditor.openEdit(h);
                window.__btn('Preview');
                window.__btn('Save');
                const after = window.__t5Snapshot(hexStates.get(h).t5System);
                if (JSON.stringify(before) !== JSON.stringify(after)) {
                    const d = [];
                    if (before.hzOrbit !== after.hzOrbit) d.push(`hzOrbit: ${before.hzOrbit} -> ${after.hzOrbit}`);
                    for (let si = 0; si < Math.max(before.stars.length, after.stars.length); si++) {
                        const bs = before.stars[si], as = after.stars[si];
                        if (JSON.stringify(bs) !== JSON.stringify(as)) {
                            for (const k of ['name', 'role', 'type', 'decimal', 'size', 'luminosity', 'diam', 'orbitID', 'distAU', 'orbitAU']) {
                                if (JSON.stringify(bs?.[k]) !== JSON.stringify(as?.[k])) {
                                    d.push(`star[${si}].${k}: ${JSON.stringify(bs?.[k])} -> ${JSON.stringify(as?.[k])}`);
                                }
                            }
                            if (JSON.stringify(bs?.orbits) !== JSON.stringify(as?.orbits)) {
                                const bo = bs?.orbits || [], ao = as?.orbits || [];
                                if (bo.length !== ao.length) d.push(`star[${si}].orbits.length: ${bo.length} -> ${ao.length}`);
                                for (let oi = 0; oi < Math.min(bo.length, ao.length); oi++) {
                                    if (JSON.stringify(bo[oi]) !== JSON.stringify(ao[oi])) {
                                        for (const ok of Object.keys(bo[oi])) {
                                            if (JSON.stringify(bo[oi][ok]) !== JSON.stringify(ao[oi][ok])) {
                                                d.push(`star[${si}].orbit[${oi}](${bo[oi].name || bo[oi].type}).${ok}: ${JSON.stringify(bo[oi][ok])} -> ${JSON.stringify(ao[oi][ok])}`);
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    out.push({ hex: h, diffs: d });
                }
            }
            return out;
        }, pool.first5);

        assert(diffs.length === 0, 'E.1 Zero-edit Preview + Save changes nothing on 5 fresh T5 systems',
            diffs.length ? JSON.stringify(diffs, null, 2) : '5/5 identical');
    }

    // ── E.2: Star type change K5 V -> F2 V ───────────────────────────────────
    console.log('\n[E.2] Star type change K5 V -> F2 V');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const pCard = panel.querySelector('details[data-primary-star]');
            const setSel = (lblText, val) => {
                const lbl = [...pCard.querySelectorAll('label')].find(l => l.textContent.trim() === lblText);
                const sel = lbl.nextElementSibling;
                sel.value = val;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
            };
            setSel('Type:', 'K'); setSel('Subtype:', '5'); setSel('Class:', 'V');
            window.__btn('Preview');
            const hzK5 = hexStates.get(h).t5System.hzOrbit;

            setSel('Type:', 'F'); setSel('Subtype:', '2'); setSel('Class:', 'V');
            window.__btn('Save');
            const sys = hexStates.get(h).t5System;
            const st = sys.stars[0];
            const expLum = T5_Stellar_Engine.estimateT5Luminosity('F');
            const expDiam = UniversalMath.estimateStellarDiameter('F', 2, 'V');
            return {
                hzK5, hzF2: sys.hzOrbit,
                star: { name: st.name, type: st.type, decimal: st.decimal, size: st.size, luminosity: st.luminosity, diam: st.diam },
                expLum, expDiam
            };
        }, pool.starHex);

        const ok = res.star.type === 'F' && res.star.decimal === 2 && res.star.size === 'V' &&
                   Math.abs(res.star.luminosity - res.expLum) < 1e-6 &&
                   Math.abs(res.star.diam - res.expDiam) < 1e-6 &&
                   res.hzK5 === 2 && res.hzF2 === 4;
        assert(ok, 'E.2 K5 V -> F2 V sets decimal=2, T5 lum & diam, hzOrbit 2 -> 4', JSON.stringify(res));
    }

    // ── E.3: +Secondary (Companion role) ─────────────────────────────────────
    console.log('\n[E.3] +Secondary (Companion role)');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            window.__btn('+Secondary');
            const comps = [...panel.querySelectorAll('details[data-star-id]')];
            const lastComp = comps[comps.length - 1];
            lastComp.open = true;
            const roleSel = [...lastComp.querySelectorAll('select')].find(s => s.previousElementSibling?.textContent.trim() === 'Role:');
            roleSel.value = 'Companion';
            roleSel.dispatchEvent(new Event('change', { bubbles: true }));
            window.__btn('Save');

            const sys = hexStates.get(h).t5System;
            const comp = sys.stars.find((s, i) => i > 0 && s.role === 'Companion') || sys.stars[sys.stars.length - 1];
            const expLum = T5_Stellar_Engine.estimateT5Luminosity(comp.type);
            const expDiam = UniversalMath.estimateStellarDiameter(comp.type, comp.decimal, comp.size);
            SystemViewer.open(h);
            const orreryOpen = SystemViewer.isOpen();
            window.__closeEditor();
            return {
                comp: { role: comp.role, type: comp.type, decimal: comp.decimal, size: comp.size, orbitID: comp.orbitID, orbitAU: comp.orbitAU, distAU: comp.distAU, luminosity: comp.luminosity, diam: comp.diam },
                expLum, expDiam, orreryOpen
            };
        }, pool.compHex);

        const c = res.comp;
        const hasAU = (c.orbitAU != null && c.orbitAU > 0) || (c.distAU != null && c.distAU > 0);
        const noSlot = c.orbitID == null;
        const ok = c.role === 'Companion' && hasAU && noSlot &&
                   Math.abs(c.luminosity - res.expLum) < 1e-6 &&
                   Math.abs(c.diam - res.expDiam) < 1e-6 && res.orreryOpen;
        assert(ok, 'E.3 +Secondary (Companion) placed by orbitAU (no slot), T5 lum & diam, opens in orrery', JSON.stringify(res));
    }

    // ── E.4: Moons: no pd field; drag moon to reorder, Save, reopen ──────────
    console.log('\n[E.4] Moons: no pd field; drag to reorder, Save, reopen');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            // Ensure host has at least 2 moons
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            let hostRow = [...panel.querySelectorAll('details[data-body-id]')].find(r =>
                r.textContent.includes('Moons (') && !r.textContent.includes('Moons (1)')
            );
            if (!hostRow) {
                hostRow = [...panel.querySelectorAll('details[data-body-id]')].find(r =>
                    [...r.querySelectorAll('button')].some(b => b.textContent.trim() === '+Moon')
                );
                const id = hostRow.dataset.bodyId;
                for (let k = 0; k < 2; k++) {
                    const r = panel.querySelector(`details[data-body-id="${id}"]`);
                    [...r.querySelectorAll('button')].find(b => b.textContent.trim() === '+Moon').click();
                }
                window.__btn('Preview');
                hostRow = panel.querySelector(`details[data-body-id="${id}"]`);
            }
            const hostId = hostRow.dataset.bodyId;
            hostRow.open = true;
            // Verify no ⌀ (pd) field on moons
            const hasPdLabel = [...hostRow.querySelectorAll('span, label')].some(el => el.textContent.includes('⌀'));
            // Find draggable moon rows inside hostRow
            const moonRows = [...hostRow.querySelectorAll('div[draggable="true"]')];
            const namesBefore = moonRows.map(r => r.querySelector('input[type="text"]')?.value || r.textContent.trim().slice(0, 30));
            const orbInp = [...hostRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
            const hostOrb = parseInt(orbInp.value, 10);

            // Drag moon 0 onto moon 1
            const dt = new DataTransfer();
            moonRows[0].dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
            moonRows[1].dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
            moonRows[1].dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
            moonRows[0].dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
            window.__btn('Save');

            const hostAfterSave = hexStates.get(h).t5System.stars[0].orbits.find(o => o.orbit === hostOrb)?.contents;
            const savedNames = (hostAfterSave?.satellites || []).map(m => m.name || m.uwp || m.type);

            // Reopen and verify order
            SystemEditor.openEdit(h);
            const panel2 = document.getElementById('se-editor-panel');
            const hostRow2 = [...panel2.querySelectorAll('details[data-body-id]')].find(r => {
                const oi = [...r.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
                return oi && parseInt(oi.value, 10) === hostOrb;
            });
            hostRow2.open = true;
            const reopenedNames = [...hostRow2.querySelectorAll('div[draggable="true"]')].map(r => r.querySelector('input[type="text"]')?.value || r.textContent.trim().slice(0, 30));
            window.__closeEditor();

            return { hasPdLabel, moonCount: moonRows.length, namesBefore, savedNames, reopenedNames };
        }, pool.moonHex);

        const swapped = res.namesBefore.length >= 2 &&
                        res.reopenedNames[0] === res.namesBefore[1] &&
                        res.reopenedNames[1] === res.namesBefore[0];
        assert(!res.hasPdLabel && swapped,
            'E.4 T5 moons have no pd field; drag reorder kept across Save and reopen', JSON.stringify(res));
    }

    // ── E.5: Orbit # on T5 world is whole numbers only; typing 2.4 gives 2 ───
    console.log('\n[E.5] T5 Orbit # whole numbers only (2.4 -> 2)');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            // Pick a body whose Orbit # can be changed to 2 without crossing, or pick the body already at orbit 2 / add a body
            const rows = [...panel.querySelectorAll('details[data-body-id]')];
            // Find body with orbit <= 2 or add a new world at the end and type (lastOrb + 0.4)
            let targetRow = rows.find(r => {
                const oi = [...r.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
                return oi && parseInt(oi.value, 10) === 2;
            });
            let typedVal = '2.4', expVal = 2;
            if (!targetRow) {
                targetRow = rows[rows.length - 1];
                const oi = [...targetRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
                expVal = parseInt(oi.value, 10) + 1;
                typedVal = `${expVal}.4`;
            }
            const id = targetRow.dataset.bodyId;
            const oi = [...targetRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
            const stepAttr = oi.step;
            oi.value = typedVal;
            oi.dispatchEvent(new Event('change', { bubbles: true }));
            const rowAfter = panel.querySelector(`details[data-body-id="${id}"]`);
            const oiAfter = [...rowAfter.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
            const valAfter = parseFloat(oiAfter.value);
            window.__btn('Save');
            const savedSlot = hexStates.get(h).t5System.stars[0].orbits.find(o => o.orbit === expVal && o.contents && o.contents.type !== 'Empty');
            return { stepAttr, typedVal, expVal, valAfter, savedPresent: !!savedSlot };
        }, pool.orbitHex);

        assert(res.stepAttr === '1' && res.valAfter === res.expVal && res.savedPresent,
            'E.5 T5 Orbit # is whole numbers only (step=1, .4 rounds down, body kept on Save)', JSON.stringify(res));
    }

    // ── E.6: Clear the mainworld flag, Save -> elected closest eligible to HZ ─
    console.log('\n[E.6] Clear mainworld flag, Save -> closest eligible to HZ elected (no GG)');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const mwBtn = [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === '★MW' && b.offsetParent !== null);
            if (!mwBtn) return { foundMwBtn: false };
            mwBtn.click();
            window.__btn('Save');
            const sys = hexStates.get(h).t5System;
            const hz = sys.hzOrbit;
            const mw = sys.mainworld;
            // Find mw's orbit
            let mwOrbit = null;
            for (const st of sys.stars) {
                for (const o of (st.orbits || [])) {
                    if (!o.contents) continue;
                    if (o.contents === mw || o.contents.type === 'Mainworld' || o.contents.isMainworld) mwOrbit = o.orbit;
                    for (const m of (o.contents.satellites || [])) {
                        if (m === mw || m.type === 'Mainworld' || m.isMainworld) mwOrbit = o.orbit;
                    }
                }
            }
            // Compute min distance to HZ among eligible (non-GG worlds and all moons)
            let minDist = Infinity;
            for (const st of sys.stars) {
                for (const o of (st.orbits || [])) {
                    if (!o.contents || o.contents.type === 'Empty') continue;
                    const isGG = /Gas Giant/i.test(o.contents.type) || /Gas Giant/i.test(o.contents.worldType || '');
                    if (!isGG) minDist = Math.min(minDist, Math.abs(o.orbit - hz));
                    if ((o.contents.satellites || []).length > 0) minDist = Math.min(minDist, Math.abs(o.orbit - hz));
                }
            }
            const mwIsGG = mw && (/Gas Giant/i.test(mw.type) || /Gas Giant/i.test(mw.worldType || ''));
            return {
                foundMwBtn: true, hz, mwName: mw?.name, mwType: mw?.type, mwWorldType: mw?.worldType,
                mwOrbit, mwDist: mwOrbit != null ? Math.abs(mwOrbit - hz) : null, minDist, mwIsGG
            };
        }, pool.mwHex);

        assert(res.foundMwBtn && res.mwOrbit != null && !res.mwIsGG && res.mwDist === res.minDist,
            'E.6 Clearing mainworld elects closest eligible non-GG body to HZ orbit', JSON.stringify(res));
    }

    // ── E.7: Create a blank T5 system ────────────────────────────────────────
    console.log('\n[E.7] Create a blank T5 system');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openCreate(h);
            const rad = document.querySelector('#se-engine-dialog input[type="radio"][value="T5"]');
            rad.checked = true; rad.dispatchEvent(new Event('change', { bubbles: true }));
            document.getElementById('btn-se-engine-confirm').click();
            const dlg = document.getElementById('se-warn-dialog');
            const warnVisible = !!(dlg && dlg.style.display !== 'none');
            const warnText = warnVisible ? dlg.innerText.trim() : null;
            const editorOpen = !!document.getElementById('se-editor-panel');
            const orreryOpen = window.SystemViewer && SystemViewer.isOpen();
            // Untick allow additional bodies and Save
            const lbl = [...document.querySelectorAll('#se-editor-panel label')].find(l => l.textContent.includes('Allow engine to add additional bodies'));
            const cb = lbl ? (lbl.querySelector('input[type="checkbox"]') || lbl.previousElementSibling) : null;
            if (cb && cb.checked) cb.click();
            window.__btn('Save');
            const dlgAfterSave = document.getElementById('se-warn-dialog');
            const saveWarnText = (dlgAfterSave && dlgAfterSave.style.display !== 'none') ? dlgAfterSave.innerText.trim() : null;
            const sys = hexStates.get(h).t5System;
            return { editorOpen, orreryOpen, warnText, saveWarnText, starsCount: sys?.stars?.length || 0 };
        }, pool.emptyHex);

        assert(res.editorOpen && res.orreryOpen && !res.warnText && !res.saveWarnText && res.starsCount === 1,
            'E.7 Blank T5 system previews and saves with 1 star and no "No system was produced" dialog', JSON.stringify(res));
    }

    assert(page.errors.length === 0, 'Zero page/console errors', page.errors.join(' | '));
    console.log(`\nSummary: ${passed} passed, ${failed} failed`);
    await browser.close();
    process.exit(failed > 0 ? 1 : 0);
})();
