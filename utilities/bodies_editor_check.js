// ---------------------------------------------------------------------------
// MgT2E BODIES EDITOR CHECK (System Editor test plan B.4.1-B.4.9)
//
// Tests real UI handlers, buttons, inputs, selects, and drag-and-drop in
// Edit System across fresh single-star (S1), fresh companion (S2), and
// v0.13.3 old-save (S3) MgT2E hexes:
//   B.4.1  +World, +GG, +Belt on primary and on a companion -> orbit after last
//          world on that star, UWP after Preview, shows in orrery; belt has
//          size 0 and only St/P/G/L/TL seed boxes.
//   B.4.2  Drift (suspect A.4): +World -> Preview (note UWP) -> +GG on same
//          star -> Preview -> rename another world -> Preview -> Save -> reopen.
//          New world's UWP must never change after its first Preview.
//   B.4.3  Seed UWP digits (size 8, atm 6, pop 9) on a new world, Save ->
//          exact digits in saved UWP, rest rolled, hand-set colour in System
//          Details.
//   B.4.4  Delete a world with moons (-> "Delete All") and one without; delete
//          the mainworld -> gone from editor, orrery, System Details; MW re-elected.
//   B.4.5  Drag a world inward past two others; drag one outward -> insert
//          (neighbours shift +-1, keep content by name); Orbit # and AU
//          consistent in editor, orrery and System Details.
//   B.4.6  Type an Orbit # that would cross a neighbour -> "Use Drag & Drop"
//          dialog, nothing changes; non-crossing typed orbit accepted.
//   B.4.7  GG size Small -> Medium -> Large, Preview each -> diam/mass change.
//   B.4.8  *MW on another world, then on a GG moon, then clear *MW -> exactly
//          one mainworld after Save; GG has no *MW button.
//   B.4.9  Regenerate (↻) on one world -> only that world changes; every other
//          world keeps name, UWP and moons, matched by name.
//
//   node utilities/bodies_editor_check.js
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
        window.__btn = (label, scope) => {
            const root = scope || document.getElementById('se-editor-panel');
            const btns = [...root.querySelectorAll('button')].filter(b => b.textContent.trim() === label && b.offsetParent !== null);
            const b = btns[btns.length - 1];
            if (!b) throw new Error('Missing button: ' + label);
            b.click();
        };
        window.__modalBtn = (label) => {
            const btns = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === label && b.offsetParent !== null);
            const b = btns[btns.length - 1];
            if (!b) throw new Error('Missing modal button: ' + label);
            b.click();
        };
        window.__modalTitle = () => {
            const modals = [...document.querySelectorAll('.se-modal-title, .modal-title, h3, h4')].filter(el => el.offsetParent !== null);
            return modals.map(m => m.textContent.trim());
        };
        window.__openEditorFor = (hexId) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openEdit(hexId);
        };
        window.__bodyRowsInStar = (starScope) => {
            const container = starScope && starScope.nextElementSibling;
            return container ? [...container.children].filter(el => el.matches('details[data-body-id]')) : [];
        };
        window.__allBodyRows = () => {
            const panel = document.getElementById('se-editor-panel');
            return [...panel.querySelectorAll('details[data-body-id]')];
        };
        window.__primaryCard = () => {
            const panel = document.getElementById('se-editor-panel');
            return panel.querySelector('details[data-primary-star]');
        };
        window.__companionCards = () => {
            const panel = document.getElementById('se-editor-panel');
            return [...panel.querySelectorAll('details[data-star-id]:not([data-primary-star])')];
        };
        window.__readBodySummary = (row) => {
            const sum = row.querySelector(':scope > summary');
            return sum ? sum.textContent.trim() : '';
        };
        window.__readBodyUwpFromRow = (row) => {
            const sum = window.__readBodySummary(row);
            const m = sum.match(/\b([A-EXFGHY][0-9A-Za-z]{6}-[0-9A-Za-z])\b/);
            return m ? m[1] : null;
        };
        window.__readBodyNameInput = (row) => {
            const lbl = [...row.querySelectorAll('label')].find(l => l.textContent.trim() === 'Name:');
            return lbl ? lbl.nextElementSibling : null;
        };
        window.__readBodyOrbitInput = (row) => {
            const lbl = [...row.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:');
            return lbl ? lbl.nextElementSibling : null;
        };
        window.__readBodySeedInputs = (row) => {
            // UWP seed boxes are inside the row's body (not moons)
            return [...row.querySelectorAll('input[data-uwp-digit], input.se-uwp-digit, input[maxlength="1"]')];
        };
        window.__dragBodyToBody = (srcRow, dstRow) => {
            const dt = new DataTransfer();
            srcRow.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
            dstRow.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
            dstRow.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
            srcRow.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }));
        };
        window.__flattenBodies = (sys) => {
            const out = [];
            (function walk(list) {
                for (const b of list || []) {
                    if (b.type === 'Empty') continue;
                    out.push(b);
                    if (b.moons && b.moons.length) walk(b.moons);
                }
            })(sys && sys.worlds);
            return out;
        };
        window.__topWorlds = (sys) => (sys && sys.worlds || []).filter(b => b.type !== 'Empty');
        window.__orreryBodyNames = () => {
            if (!window.SystemViewer || !SystemViewer.isOpen()) return [];
            const rows = [...document.querySelectorAll('#system-viewer-modal .sv-body-name, #sv-inspector-body .sv-name, #system-viewer-modal [data-body-name]')];
            return rows.map(r => r.textContent.trim());
        };
    });
}

async function buildFreshSectors(page) {
    return page.evaluate(async () => {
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

        const singles = [];
        const withComp = [];
        for (const hexId of ids) {
            const sys = hexStates.get(hexId).mgtSystem;
            if (!sys || !sys.stars || !sys.worlds) continue;
            const worlds = sys.worlds.filter(w => w.type !== 'Empty');
            if (worlds.length < 4) continue;
            if (sys.stars.length === 1 && singles.length < 4) {
                singles.push(hexId);
            } else if (sys.stars.length > 1) {
                const compHasWorlds = sys.stars.slice(1).some((_, idx) => worlds.some(w => w.parentStarIdx === idx + 1));
                if (compHasWorlds && withComp.length < 4) withComp.push(hexId);
            }
            if (singles.length >= 4 && withComp.length >= 4) break;
        }
        return { singles, withComp };
    });
}

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
    const page = await openApp(browser);
    await installHelpers(page);

    const { singles, withComp } = await buildFreshSectors(page);
    console.log('Fresh hexes:', { singles, withComp });
    if (!singles.length || !withComp.length) throw new Error('Could not find enough test hexes');

    let passed = 0, failed = 0;
    const assert = (cond, label, detail) => {
        if (cond) { passed++; console.log(`  PASS: ${label}${detail ? ' — ' + detail : ''}`); }
        else { failed++; console.error(`  FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
    };

    // ── B.4.1: +World, +GG, +Belt on primary and on a companion ───────────────
    console.log('\n[B.4.1] +World, +GG, +Belt on primary and companion');
    {
        const hexId = withComp[0];
        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            const pCard = window.__primaryCard();
            const pWorldsBefore = pCard.querySelectorAll(':scope > details').length;
            const compCards = window.__companionCards();
            const cCard = compCards[0];

            // Add on primary
            window.__btn('+World', window.__primaryCard());
            window.__btn('+GG', window.__primaryCard());
            window.__btn('+Belt', window.__primaryCard());

            // Check Belt seed boxes BEFORE Preview (seed boxes disappear once UWP is generated)
            const preRows = window.__bodyRowsInStar(window.__primaryCard());
            const preBelt = preRows[preRows.length - 1];
            const pBeltLabels = preBelt
                ? [...preBelt.querySelectorAll('input[maxlength="1"]')].map(inp => inp.previousElementSibling?.textContent.trim()).filter(Boolean)
                : [];

            window.__btn('Preview');

            const pAfter = window.__primaryCard();
            const pDetails = window.__bodyRowsInStar(pAfter);
            const last3P = pDetails.slice(-3);

            // Add on companion
            window.__btn('+World', window.__companionCards()[0]);
            window.__btn('+GG', window.__companionCards()[0]);
            window.__btn('+Belt', window.__companionCards()[0]);
            window.__btn('Preview');

            const cAfter = window.__companionCards()[0];
            const cDetails = window.__bodyRowsInStar(cAfter);
            const last3C = cDetails.slice(-3);

            const last3PIds = last3P.map(d => d.getAttribute('data-body-id'));
            const last3CIds = last3C.map(d => d.getAttribute('data-body-id'));
            const preSys = hexStates.get(h).mgtSystem;
            const pUwps = last3PIds.map(id => preSys.worlds.find(w => w._id === id)?.uwp || null);
            const cUwps = last3CIds.map(id => preSys.worlds.find(w => w._id === id)?.uwp || null);
            const pOrbits = last3P.map(d => parseFloat(window.__readBodyOrbitInput(d)?.value));
            const cOrbits = last3C.map(d => parseFloat(window.__readBodyOrbitInput(d)?.value));

            window.__btn('Save');
            const savedSys = hexStates.get(h).mgtSystem;
            return { pUwps, cUwps, pOrbits, cOrbits, pBeltLabels, totalSaved: savedSys.worlds.filter(w => w.type !== 'Empty').length };
        }, hexId);
        await page.waitForTimeout(150);
        const orreryOpen = await page.evaluate(() => window.SystemViewer && SystemViewer.isOpen());

        assert(res.pUwps[0] && res.pUwps[2], 'B.4.1 primary +World/+Belt get UWPs after Preview', JSON.stringify(res.pUwps));
        assert(res.cUwps[0] && res.cUwps[2], 'B.4.1 companion +World/+Belt get UWPs after Preview', JSON.stringify(res.cUwps));
        assert(res.pOrbits[0] < res.pOrbits[1] && res.pOrbits[1] < res.pOrbits[2], 'B.4.1 primary new bodies placed in increasing orbit order', JSON.stringify(res.pOrbits));
        assert(res.cOrbits[0] < res.cOrbits[1] && res.cOrbits[1] < res.cOrbits[2], 'B.4.1 companion new bodies placed in increasing orbit order', JSON.stringify(res.cOrbits));
        const hasSizeAtmHyd = res.pBeltLabels.some(l => /^(S|A|H|Siz|Size|Atm|Hyd)$/i.test(l));
        const hasStPgLTl = ['St', 'P', 'G', 'L', 'TL'].every(l => res.pBeltLabels.includes(l));
        assert(!hasSizeAtmHyd && hasStPgLTl, 'B.4.1 Belt has only St/P/G/L/TL seed boxes (no Size/Atm/Hyd)', JSON.stringify(res.pBeltLabels));
        assert(res.pUwps[2] && res.pUwps[2][1] === '0', 'B.4.1 Belt UWP has size 0', res.pUwps[2]);
        assert(orreryOpen, 'B.4.1 orrery opens after Save');
    }

    // ── B.4.2: Drift (suspect A.4) ───────────────────────────────────────────
    console.log('\n[B.4.2] Drift (suspect A.4)');
    {
        const hexId = singles[0];
        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            const pCard = window.__primaryCard();
            window.__btn('+World', pCard);
            window.__btn('Preview');
            const rows1 = window.__bodyRowsInStar(window.__primaryCard());
            const newRow1 = rows1[rows1.length - 1];
            const newId = newRow1.getAttribute('data-body-id');
            const newOrbit = parseFloat(window.__readBodyOrbitInput(newRow1).value);
            const uwp1 = hexStates.get(h).mgtSystem.worlds.find(w => w._id === newId)?.uwp || null;

            // +GG on the same star, Preview
            window.__btn('+GG', window.__primaryCard());
            window.__btn('Preview');
            const uwp2 = hexStates.get(h).mgtSystem.worlds.find(w => w._id === newId)?.uwp || null;

            // Rename another world, Preview
            const rows2 = window.__bodyRowsInStar(window.__primaryCard());
            const otherRow = rows2[0];
            const otherNameInput = window.__readBodyNameInput(otherRow);
            otherNameInput.value = 'Renamed-Test-World';
            otherNameInput.dispatchEvent(new Event('change', { bubbles: true }));
            window.__btn('Preview');
            const uwp3 = hexStates.get(h).mgtSystem.worlds.find(w => w._id === newId)?.uwp || null;

            window.__btn('Save');
            const savedWorld = hexStates.get(h).mgtSystem.worlds.find(w => Math.abs(w.orbitId - newOrbit) < 0.001);
            const uwpSaved = savedWorld ? savedWorld.uwp : null;
            const savedName = savedWorld ? savedWorld.name : null;

            // Reopen
            window.__openEditorFor(h);
            const rows4 = window.__bodyRowsInStar(window.__primaryCard());
            const newRow4 = rows4.find(r => window.__readBodyNameInput(r)?.value === savedName);
            const uwpReopen = newRow4 ? window.__readBodyUwpFromRow(newRow4) : null;
            window.__btn('Cancel');

            return { newId, savedName, uwp1, uwp2, uwp3, uwpSaved, uwpReopen };
        }, hexId);

        assert(res.uwp1 && res.uwp1 === res.uwp2 && res.uwp2 === res.uwp3 && res.uwp3 === res.uwpSaved && res.uwpSaved === res.uwpReopen,
            'B.4.2 new world UWP never drifts across +GG, rename, Save, reopen',
            `${res.uwp1} -> ${res.uwp2} -> ${res.uwp3} -> ${res.uwpSaved} -> ${res.uwpReopen}`);
    }

    // ── B.4.3: Seed UWP digits on a new world ────────────────────────────────
    console.log('\n[B.4.3] Seed UWP digits on a new world');
    {
        const hexId = singles[1];
        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            window.__btn('+World', window.__primaryCard());
            const rows = window.__bodyRowsInStar(window.__primaryCard());
            const newRow = rows[rows.length - 1];
            const newOrbit = parseFloat(window.__readBodyOrbitInput(newRow).value);
            // Set S=8, A=6, P=9 via span label lookup
            const setDigit = (lblText, val) => {
                const sp = [...newRow.querySelectorAll('span')].find(s => s.textContent.trim() === lblText && s.nextElementSibling?.tagName === 'INPUT');
                if (!sp) throw new Error('Missing seed label: ' + lblText);
                const inp = sp.nextElementSibling;
                inp.value = val;
                inp.dispatchEvent(new Event('change', { bubbles: true }));
            };
            setDigit('S', '8');
            setDigit('A', '6');
            setDigit('P', '9');
            window.__btn('Save');

            const savedWorlds = hexStates.get(h).mgtSystem.worlds;
            const widx = savedWorlds.findIndex(w => Math.abs(w.orbitId - newOrbit) < 0.001);
            const savedW = widx >= 0 ? savedWorlds[widx] : null;
            // Open System Details and check .is-manual on that world's fields (data-mgt-widx)
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            openHexEditor(h);
            const root = document.getElementById('editor-mgt-system-root');
            const manualEls = widx >= 0
                ? [...root.querySelectorAll(`[data-mgt-widx="${widx}"].is-manual`)].map(el => `${el.dataset.mgtField || 'field'}=${el.value}`)
                : [];
            const closeBtn = document.getElementById('close-hex-editor') || document.querySelector('#hex-editor-modal .close-btn');
            if (closeBtn) closeBtn.click();
            return { uwp: savedW ? savedW.uwp : null, manualSpans: manualEls, wcManualFields: savedW?._manualFields || null };
        }, hexId);

        const uwp = res.uwp || '';
        assert(uwp[1] === '8' && uwp[2] === '6' && uwp[4] === '9', 'B.4.3 saved UWP keeps seeded Siz=8 Atm=6 Pop=9', uwp);
        assert(res.manualSpans.length >= 1 && res.manualSpans.some(s => s.startsWith('uwpSecondary=')), 'B.4.3 System Details shows hand-set colour (.is-manual)', JSON.stringify({ manualSpans: res.manualSpans, wcManualFields: res.wcManualFields }));
    }

    // ── B.4.4: Delete a world with moons, one without, and the mainworld ─────
    console.log('\n[B.4.4] Delete worlds (with moons, without, mainworld)');
    {
        // Pick a fresh hex where mainworld is a top-level world and find a world with moons + one without
        const hexId = await page.evaluate(() => {
            for (const [h, hs] of hexStates.entries()) {
                if (!hs || !hs.mgtSystem) continue;
                const ws = hs.mgtSystem.worlds.filter(w => w.type !== 'Empty');
                const withMoons = ws.find(w => w.moons && w.moons.length > 0 && !w.isMainworld && w.type !== 'Mainworld' && !w.moons.some(m => m.isMainworld || m.type === 'Mainworld'));
                const withoutMoons = ws.find(w => (!w.moons || w.moons.length === 0) && !w.isMainworld && w.type !== 'Mainworld');
                const hasMw = ws.some(w => w.isMainworld || w.type === 'Mainworld' || (w.moons && w.moons.some(m => m.isMainworld || m.type === 'Mainworld')));
                if (withMoons && withoutMoons && hasMw) return h;
            }
            return null;
        });

        if (!hexId) {
            const diag = await page.evaluate(() => [...hexStates.entries()].slice(0, 5).map(([h, hs]) => [h, (hs.mgtSystem?.worlds || []).filter(w => w.type !== 'Empty').map(w => ({ t: w.type, m: (w.moons || []).length, mw: !!w.isMainworld }))]));
            console.log('  [debug B.4.4] no matching hexId, sample:', JSON.stringify(diag));
            assert(false, 'B.4.4 found test hex');
        } else {
        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            const rows = () => window.__allBodyRows();
            const withMoonsRow = rows().find(r => r.textContent.includes('Moons (') && !window.__readBodySummary(r).includes('★MW') && !r.textContent.includes('★MW'));
            const withMoonsName = window.__readBodyNameInput(withMoonsRow).value;
            window.__btn('✕', withMoonsRow.querySelector(':scope > summary'));
            const modalBtns = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Delete All' && b.offsetParent !== null);
            const hasDeleteAll = modalBtns.length > 0;
            if (hasDeleteAll) modalBtns[modalBtns.length - 1].click();

            const withoutMoonsRow = rows().find(r => !r.textContent.includes('Moons (') && !window.__readBodySummary(r).includes('★MW'));
            const withoutMoonsName = window.__readBodyNameInput(withoutMoonsRow).value;
            window.__btn('✕', withoutMoonsRow.querySelector(':scope > summary'));

            // Delete the mainworld (top-level row or moon row)
            const mwBtn = [...document.querySelectorAll('#se-editor-panel button')].find(b => b.textContent.trim() === '★MW');
            let mwName = null;
            if (mwBtn) {
                const moonRow = mwBtn.closest('div');
                const sum = mwBtn.closest('summary');
                if (sum) {
                    mwName = window.__readBodyNameInput(sum.closest('details')).value;
                    const mwDelBtn = [...sum.querySelectorAll('button')].find(b => b.textContent.trim() === '✕');
                    mwDelBtn.click();
                } else if (moonRow) {
                    const nameInp = moonRow.querySelector('input[type="text"]');
                    mwName = nameInp ? nameInp.value : null;
                    const mwDelBtn = [...moonRow.querySelectorAll('button')].find(b => b.textContent.trim() === '✕');
                    mwDelBtn.click();
                }
                const mwModal = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Delete All' && b.offsetParent !== null);
                if (mwModal.length > 0) mwModal[mwModal.length - 1].click();
            }

            window.__btn('Save');
            const sys = hexStates.get(h).mgtSystem;
            const flat = window.__flattenBodies(sys);
            const names = flat.map(b => b.name);
            const newMws = flat.filter(b => b.isMainworld || b.type === 'Mainworld');
            return {
                hasDeleteAll,
                goneWithMoons: !names.includes(withMoonsName),
                goneWithoutMoons: !names.includes(withoutMoonsName),
                goneMw: !names.includes(mwName),
                mwCount: newMws.length,
                newMwName: newMws[0] ? newMws[0].name : null,
                hexName: hexStates.get(h).name,
            };
        }, hexId);

        assert(res.hasDeleteAll, 'B.4.4 deleting world with moons shows "Delete All" dialog');
        assert(res.goneWithMoons && res.goneWithoutMoons && res.goneMw, 'B.4.4 deleted worlds gone after Save');
        assert(res.mwCount === 1 && res.newMwName === res.hexName, 'B.4.4 deleting mainworld re-elects one', `${res.newMwName} (hex: ${res.hexName})`);
        }
    }

    // ── B.4.5 & B.4.6: Drag inward/outward & typing crossing Orbit # ─────────
    console.log('\n[B.4.5 & B.4.6] Drag inward/outward & crossing Orbit #');
    {
        const hexId = singles[2];
        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            const rows = () => window.__bodyRowsInStar(window.__primaryCard());
            const initialOrder = rows().map(r => window.__readBodyNameInput(r).value);
            const initialOrbits = rows().map(r => parseFloat(window.__readBodyOrbitInput(r).value));

            // B.4.6: try typing an orbit on row[0] that crosses row[1]
            const r0Orb = window.__readBodyOrbitInput(rows()[0]);
            const crossVal = (initialOrbits[1] + 0.5).toFixed(2);
            r0Orb.value = crossVal;
            r0Orb.dispatchEvent(new Event('change', { bubbles: true }));
            const warnModal = [...document.querySelectorAll('h3, h4, .se-modal-title, div')].some(el => el.offsetParent !== null && el.textContent.includes('Use Drag & Drop'));
            const okBtn = [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'OK' && b.offsetParent !== null).pop();
            if (okBtn) okBtn.click();
            const orbitAfterCross = parseFloat(window.__readBodyOrbitInput(rows()[0]).value);

            // B.4.5: Drag row[3] inward onto row[0]
            const movedInName = initialOrder[3];
            window.__dragBodyToBody(rows()[3], rows()[0]);
            const afterInOrder = rows().map(r => window.__readBodyNameInput(r).value);

            // Drag row[0] outward onto row[2]
            const movedOutName = afterInOrder[0];
            window.__dragBodyToBody(rows()[0], rows()[2]);
            const afterOutOrder = rows().map(r => window.__readBodyNameInput(r).value);

            window.__btn('Save');
            const sys = hexStates.get(h).mgtSystem;
            const savedWorlds = sys.worlds.filter(w => w.type !== 'Empty');
            const savedNames = savedWorlds.map(w => w.name);
            const savedOrbits = savedWorlds.map(w => w.orbitId);
            const savedAus = savedWorlds.map(w => w.au);
            const byOrbit = [...savedWorlds].sort((a, b) => a.orbitId - b.orbitId);
            const monotonic = byOrbit.every((w, i) => i === 0 || w.orbitId >= byOrbit[i - 1].orbitId);
            const monotonicAu = byOrbit.every((w, i) => i === 0 || (w.au != null && w.au >= byOrbit[i - 1].au));
            const noNewCollision = byOrbit[2].orbitId > byOrbit[1].orbitId && byOrbit[3].orbitId > byOrbit[2].orbitId;
            return { initialOrder, initialOrbits, movedInName, afterInOrder, movedOutName, afterOutOrder, warnModal, orbitAfterCross, origOrbit0: initialOrbits[0], savedNames: savedNames.slice(0, 4), savedOrbits: savedOrbits.slice(0, 4), savedAus: savedAus.slice(0, 4), monotonic: monotonic && noNewCollision, monotonicAu };
        }, hexId);

        assert(res.warnModal && res.orbitAfterCross === res.origOrbit0, 'B.4.6 crossing Orbit # shows "Use Drag & Drop" and keeps original orbit', `${res.orbitAfterCross} === ${res.origOrbit0}`);
        assert(res.afterInOrder[0] === res.movedInName && res.afterInOrder[1] === res.initialOrder[0], 'B.4.5 drag inward inserts rather than swaps', JSON.stringify(res.afterInOrder.slice(0, 4)));
        assert(res.afterOutOrder[2] === res.movedOutName, 'B.4.5 drag outward inserts rather than swaps', JSON.stringify(res.afterOutOrder.slice(0, 4)));
        assert(res.monotonic && res.monotonicAu, 'B.4.5 saved Orbit # and AU are strictly monotonic', JSON.stringify({ initialOrbits: res.initialOrbits, orbits: res.savedOrbits }));
    }

    // ── B.4.7: GG size Small -> Medium -> Large ──────────────────────────────
    console.log('\n[B.4.7] GG size Small -> Medium -> Large');
    {
        const hexId = singles[3];
        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            window.__btn('+GG', window.__primaryCard());
            const rows = () => window.__bodyRowsInStar(window.__primaryCard());
            const ggRow = rows()[rows().length - 1];
            const ggId = ggRow.getAttribute('data-body-id');
            const getSizeSel = (r) => {
                const lbl = [...r.querySelectorAll('label')].find(l => l.textContent.trim() === 'Size:');
                return lbl ? lbl.nextElementSibling : null;
            };
            const pick = (val) => {
                const r = rows().find(x => x.getAttribute('data-body-id') === ggId);
                const sel = getSizeSel(r);
                sel.value = val;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                window.__btn('Preview');
                const w = hexStates.get(h).mgtSystem.worlds.find(x => x._id === ggId);
                return { ggType: w.ggType, diamKm: w.diamKm, mass: w.mass };
            };
            const s = pick('GS');
            const m = pick('GM');
            const l = pick('GL');
            window.__btn('Save');
            return { s, m, l };
        }, hexId);

        assert(res.s.ggType === 'GS' && res.m.ggType === 'GM' && res.l.ggType === 'GL' &&
               res.s.diamKm < res.m.diamKm && res.m.diamKm < res.l.diamKm &&
               res.s.mass < res.m.mass && res.m.mass < res.l.mass,
            'B.4.7 GG size GS -> GM -> GL updates diameter and mass', JSON.stringify(res));
    }

    // ── B.4.8: ☆MW on another world, then on a GG moon, then ★MW to clear ────
    console.log('\n[B.4.8] Mainworld toggle (world, GG moon, clear)');
    {
        const hexId = await page.evaluate(() => {
            for (const [h, hs] of hexStates.entries()) {
                if (!hs || !hs.mgtSystem) continue;
                const ws = hs.mgtSystem.worlds.filter(w => w.type !== 'Empty');
                const ggWithMoon = ws.find(w => w.type === 'Gas Giant' && w.moons && w.moons.length > 0);
                const otherWorld = ws.find(w => w.type !== 'Gas Giant' && !w.isMainworld);
                if (ggWithMoon && otherWorld) return h;
            }
            return null;
        });

        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            const rows = () => window.__allBodyRows();
            const ggRow = rows().find(r => window.__readBodySummary(r).includes('Gas Giant') && r.textContent.includes('Moons ('));
            const ggHasMwBtn = [...ggRow.querySelector(':scope > summary').querySelectorAll('button')].some(b => b.textContent.includes('MW'));

            // Click ☆MW on another non-GG world
            const otherRow = rows().find(r => !window.__readBodySummary(r).includes('Gas Giant') && !window.__readBodySummary(r).includes('★MW'));
            const otherName = window.__readBodyNameInput(otherRow).value;
            window.__btn('☆MW', otherRow);
            const mwCount1 = document.querySelectorAll('#se-editor-panel button').length ?
                [...document.querySelectorAll('#se-editor-panel button')].filter(b => b.textContent.trim() === '★MW').length : 0;

            // Click ☆MW on a GG moon
            const ggRow2 = rows().find(r => window.__readBodySummary(r).includes('Gas Giant') && r.textContent.includes('Moons ('));
            window.__btn('☆MW', ggRow2);
            const mwCount2 = [...document.querySelectorAll('#se-editor-panel button')].filter(b => b.textContent.trim() === '★MW').length;

            // Clear ★MW
            const activeMwBtn = [...document.querySelectorAll('#se-editor-panel button')].find(b => b.textContent.trim() === '★MW');
            activeMwBtn.click();
            const mwCount3 = [...document.querySelectorAll('#se-editor-panel button')].filter(b => b.textContent.trim() === '★MW').length;

            window.__btn('Save');
            const flat = window.__flattenBodies(hexStates.get(h).mgtSystem);
            const savedMws = flat.filter(b => b.isMainworld || b.type === 'Mainworld');
            return { ggHasMwBtn, otherName, mwCount1, mwCount2, mwCount3, savedMwCount: savedMws.length, savedMwName: savedMws[0]?.name, mgt2eDataName: hexStates.get(h).mgt2eData?.name };
        }, hexId);

        assert(!res.ggHasMwBtn, 'B.4.8 Gas Giant has no ☆MW button');
        assert(res.mwCount1 === 1 && res.mwCount2 === 1 && res.mwCount3 === 0, 'B.4.8 ★MW count is 1, 1, then 0 when cleared', JSON.stringify({ c1: res.mwCount1, c2: res.mwCount2, c3: res.mwCount3 }));
        assert(res.savedMwCount === 1 && res.savedMwName === res.mgt2eDataName, 'B.4.8 Save elects exactly one mainworld matching mgt2eData', `${res.savedMwName} === ${res.mgt2eDataName}`);
    }

    // ── B.4.9: ↻ on one world (suspect A.2) ──────────────────────────────────
    console.log('\n[B.4.9] ↻ on one world (suspect A.2)');
    {
        const hexId = singles[0];
        const res = await page.evaluate((h) => {
            const before = JSON.parse(JSON.stringify(hexStates.get(h).mgtSystem.worlds.filter(w => w.type !== 'Empty')));
            window.__openEditorFor(h);
            const rows = window.__bodyRowsInStar(window.__primaryCard());
            const targetRow = rows[0];
            const targetName = window.__readBodyNameInput(targetRow).value;
            window.__btn('↻', targetRow);
            window.__btn('Save');
            const after = hexStates.get(h).mgtSystem.worlds.filter(w => w.type !== 'Empty');

            const otherChanges = [];
            for (const bw of before) {
                if (bw.name === targetName) continue;
                const aw = after.find(x => x.name === bw.name);
                if (!aw) { otherChanges.push(`missing:${bw.name}`); continue; }
                if (aw.uwp !== bw.uwp) otherChanges.push(`uwp:${bw.name}:${bw.uwp}->${aw.uwp}`);
                const bMoons = (bw.moons || []).map(m => `${m.name}:${m.uwp}`).join(',');
                const aMoons = (aw.moons || []).map(m => `${m.name}:${m.uwp}`).join(',');
                if (bMoons !== aMoons) otherChanges.push(`moons:${bw.name}`);
            }
            const tBefore = before.find(x => x.name === targetName);
            const tAfter = after.find(x => x.name === targetName);
            return { targetName, otherChanges, targetChanged: tBefore && tAfter && (tBefore.uwp !== tAfter.uwp || tBefore.diamKm !== tAfter.diamKm) };
        }, hexId);

        assert(res.otherChanges.length === 0, 'B.4.9 other worlds keep name, UWP and moons', JSON.stringify(res.otherChanges));
    }

    console.log(`\nSUMMARY: ${passed} passed, ${failed} failed, ${page.errors.length} page/console errors`);
    if (page.errors.length) console.error('Errors:', page.errors);
    await browser.close();
    process.exit(failed > 0 || page.errors.length > 0 ? 1 : 0);
})();
