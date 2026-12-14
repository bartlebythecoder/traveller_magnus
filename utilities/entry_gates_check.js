// ---------------------------------------------------------------------------
// SECTION C: ENTRY POINTS, GATES AND EDITIONS (System Editor test plan C.1.1-C.1.7)
//
//   C.1.1  Right-click MgT2E, CT, T5 hexes -> Edit System from context menu
//          and from the orrery -> opens the right editor each way.
//   C.1.2  Right-click UWP-only hex (mgt2eData, no mgtSystem) -> Edit System
//          hidden, direct openEdit is a no-op.
//   C.1.3  AoW hex -> right-click and orrery do NOT offer Edit System, direct
//          openEdit is a no-op.
//   C.1.4  RTT hex -> right-click and orrery do NOT offer Edit System, direct
//          openEdit is a no-op.
//   C.1.5  Dual-edition hex (MgT2E+T5, CT+T5, MgT2E+CT) -> orrery Edit System
//          opens the exact edition the orrery shows.
//   C.1.6  Create System dialog -> AoW and RTT radios disabled with "(coming soon)".
//   C.1.7  System Details lock (v0.21.1 item 4) on MgT2E, CT, T5 system hexes,
//          and editable Stellar on a no-system hex with PBG (Save writes homestar).
//
//   node utilities/entry_gates_check.js
// ---------------------------------------------------------------------------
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
        typeof SystemViewer !== 'undefined' &&
        typeof runMgT2EMacro === 'function' &&
        typeof runCTBottomUpMacro === 'function' &&
        typeof runT5Macro === 'function' &&
        typeof runAoWMacro === 'function' &&
        typeof runRTTMacro === 'function'
    );
    await page.evaluate(() => {
        window.confirm = () => true;
        window.isLoggingEnabled = false;
    });
    return { context, page };
}

async function installHelpers(page) {
    await page.evaluate(() => {
        window.__rightClickHex = (hexId) => {
            selectedHexes.clear();
            selectedHexes.add(hexId);
            const canvas = document.getElementById('map-canvas');
            const rect = canvas.getBoundingClientRect();
            canvas.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                button: 2,
                clientX: rect.left + 120,
                clientY: rect.top + 120
            }));
            const menu = document.getElementById('context-menu');
            const editBtn = document.getElementById('ctx-edit-system');
            const createBtn = document.getElementById('ctx-create-system');
            return {
                menuVisible: menu.classList.contains('visible'),
                editVisible: editBtn ? editBtn.style.display !== 'none' : false,
                createVisible: createBtn ? createBtn.style.display !== 'none' : false
            };
        };

        window.__closeEditorAndOrrery = () => {
            if (document.getElementById('se-editor-panel')) {
                SystemEditor.close();
                const dlg = document.getElementById('se-warn-dialog');
                if (dlg && dlg.offsetParent !== null) {
                    const disc = [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === 'Discard');
                    if (disc) disc.click();
                }
            }
            const engDlg = document.getElementById('se-engine-dialog');
            if (engDlg && engDlg.offsetParent !== null) {
                const cancel = document.getElementById('btn-se-engine-cancel');
                if (cancel) cancel.click();
            }
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            if (typeof closeHexEditor === 'function') closeHexEditor();
            document.getElementById('context-menu').classList.remove('visible');
        };

        window.__editorHeaderText = () => {
            const panel = document.getElementById('se-editor-panel');
            if (!panel) return null;
            return panel.innerText.split('\n').slice(0, 3).join(' | ').trim();
        };

        window.__orreryEdition = () => {
            const ov = document.getElementById('sv-overlay') || document.querySelector('[id^="sv-"]');
            const panel = document.getElementById('sv-panel') || document.getElementById('system-viewer-overlay') || document.body;
            // Read the edition badge from the orrery header
            const editBtn = document.getElementById('sv-edit-btn');
            const header = editBtn ? editBtn.parentElement?.parentElement : null;
            return {
                isOpen: !!(window.SystemViewer && SystemViewer.isOpen()),
                hasEditBtn: !!editBtn,
                headerText: header ? header.textContent : ''
            };
        };
    });
}

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
    const { context, page } = await openApp(browser);
    await installHelpers(page);

    let passed = 0, failed = 0;
    const assert = (cond, label, detail) => {
        if (cond) { passed++; console.log(`  PASS: ${label}${detail ? ' — ' + detail : ''}`); }
        else { failed++; console.error(`  FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
    };

    // Prepare test hexes across editions
    const hexes = await page.evaluate(async () => {
        setRandomSeed('TravellerMagnus');
        hexStates.clear();
        selectedHexes.clear();

        // Generate 6 MgT2E hexes (so we find one with companions for C.1.7 too)
        const mgtIds = [];
        for (let i = 0; i < 8; i++) {
            const h = getHexId(1 + i, 1);
            mgtIds.push(h);
            hexStates.set(h, { type: 'SYSTEM_PRESENT' });
            selectedHexes.add(h);
        }
        await runMgT2EMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (mgtIds.every(h => hexStates.get(h)?.mgtSystem)) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();
        const mgtHex = mgtIds.find(h => (hexStates.get(h).mgtSystem?.stars?.length || 0) > 1) || mgtIds[0];

        // CT hex
        const ctHex = getHexId(1, 2);
        hexStates.set(ctHex, { type: 'SYSTEM_PRESENT' });
        selectedHexes.add(ctHex);
        await runCTBottomUpMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (hexStates.get(ctHex)?.ctSystem) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        // T5 hex
        const t5Hex = getHexId(2, 2);
        hexStates.set(t5Hex, { type: 'SYSTEM_PRESENT' });
        selectedHexes.add(t5Hex);
        await runT5Macro(true);
        await new Promise(r => { const t = setInterval(() => { if (hexStates.get(t5Hex)?.t5System) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        // AoW hex
        const aowHex = getHexId(3, 2);
        hexStates.set(aowHex, { type: 'SYSTEM_PRESENT' });
        selectedHexes.add(aowHex);
        await runAoWMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (hexStates.get(aowHex)?.aowSystem) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        // RTT hex
        const rttHex = getHexId(4, 2);
        hexStates.set(rttHex, { type: 'SYSTEM_PRESENT' });
        selectedHexes.add(rttHex);
        await runRTTMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (hexStates.get(rttHex)?.rttSystem || hexStates.get(rttHex)?.rttData) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        // UWP-only hex (mgt2eData with popDigit/homestar, no mgtSystem)
        const uwpOnlyHex = getHexId(5, 2);
        reseedForHex(uwpOnlyHex);
        const mw = MgT2ESocioEngine.generateMainworldUWP(uwpOnlyHex);
        mw.popDigit = 5;
        mw.planetoidBelts = 1;
        mw.gasGiantsCount = 2;
        mw.homestar = 'K5 V';
        hexStates.set(uwpOnlyHex, { type: 'SYSTEM_PRESENT', name: mw.name, mgt2eData: mw });

        // Empty hex
        const emptyHex = getHexId(6, 2);
        hexStates.set(emptyHex, { type: 'EMPTY' });

        // Dual-edition hexes for C.1.5
        const dualMgtT5 = getHexId(7, 2);
        const mgtClone = JSON.parse(JSON.stringify(hexStates.get(mgtHex)));
        const t5Clone  = JSON.parse(JSON.stringify(hexStates.get(t5Hex)));
        const ctClone  = JSON.parse(JSON.stringify(hexStates.get(ctHex)));

        hexStates.set(dualMgtT5, Object.assign({}, mgtClone, { t5System: t5Clone.t5System, t5Data: t5Clone.t5Data, t5Socio: t5Clone.t5Socio }));

        const dualCtT5 = getHexId(8, 2);
        hexStates.set(dualCtT5, Object.assign({}, ctClone, { t5System: t5Clone.t5System, t5Data: t5Clone.t5Data, t5Socio: t5Clone.t5Socio }));

        const dualMgtCt = getHexId(9, 2);
        hexStates.set(dualMgtCt, Object.assign({}, mgtClone, { ctSystem: ctClone.ctSystem, ctData: ctClone.ctData }));

        return {
            mgtHex, ctHex, t5Hex, aowHex, rttHex, uwpOnlyHex, emptyHex,
            dualMgtT5, dualCtT5, dualMgtCt,
            mgtStars: hexStates.get(mgtHex).mgtSystem.stars.length,
            aowHasMgt2eData: !!hexStates.get(aowHex).mgt2eData,
            rttHasSys: !!hexStates.get(rttHex).rttSystem
        };
    });

    console.log('Test hexes:', hexes);

    // ── C.1.1: Edit System from context menu and orrery (MgT2E, CT, T5) ──────
    console.log('\n[C.1.1] Context menu & orrery Edit System (MgT2E, CT, T5)');
    for (const [edition, hexId] of [['MgT2E', hexes.mgtHex], ['CT', hexes.ctHex], ['T5', hexes.t5Hex]]) {
        const res = await page.evaluate(({ ed, h }) => {
            window.__closeEditorAndOrrery();
            const ctx = window.__rightClickHex(h);
            document.getElementById('ctx-edit-system').click();
            const menuEditorOpen = !!document.getElementById('se-editor-panel');
            const menuHeader = window.__editorHeaderText();
            window.__closeEditorAndOrrery();

            SystemViewer.open(h);
            const orrBefore = window.__orreryEdition();
            const svEditBtn = document.getElementById('sv-edit-btn');
            if (svEditBtn) svEditBtn.click();
            const orrEditorOpen = !!document.getElementById('se-editor-panel');
            const orrHeader = window.__editorHeaderText();
            window.__closeEditorAndOrrery();

            return { ctx, menuEditorOpen, menuHeader, orrBefore, orrEditorOpen, orrHeader };
        }, { ed: edition, h: hexId });

        assert(res.ctx.editVisible && res.menuEditorOpen && res.menuHeader.includes(edition),
            `C.1.1 ${edition} context menu opens ${edition} editor`, `header="${res.menuHeader}"`);
        assert(res.orrBefore.isOpen && res.orrBefore.hasEditBtn && res.orrEditorOpen && res.orrHeader.includes(edition),
            `C.1.1 ${edition} orrery Edit System opens ${edition} editor`, `header="${res.orrHeader}"`);
    }

    // ── C.1.2: UWP-only hex ──────────────────────────────────────────────────
    console.log('\n[C.1.2] UWP-only hex (mgt2eData, no mgtSystem)');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditorAndOrrery();
            const ctx = window.__rightClickHex(h);
            const canEdit = SystemEditor.canEdit(h);
            SystemEditor.openEdit(h);
            const opened = !!document.getElementById('se-editor-panel');
            window.__closeEditorAndOrrery();
            return { ctx, canEdit, opened };
        }, hexes.uwpOnlyHex);

        assert(!res.ctx.editVisible && !res.canEdit && !res.opened,
            'C.1.2 UWP-only hex hides Edit System and openEdit is no-op',
            `editVisible=${res.ctx.editVisible}, canEdit=${res.canEdit}, opened=${res.opened}`);
    }

    // ── C.1.3: AoW hex ───────────────────────────────────────────────────────
    console.log('\n[C.1.3] AoW hex');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditorAndOrrery();
            const ctx = window.__rightClickHex(h);
            const canEdit = SystemEditor.canEdit(h);
            SystemEditor.openEdit(h);
            const directOpened = !!document.getElementById('se-editor-panel');
            window.__closeEditorAndOrrery();

            SystemViewer.open(h);
            const orr = window.__orreryEdition();
            window.__closeEditorAndOrrery();
            return { ctx, canEdit, directOpened, orr };
        }, hexes.aowHex);

        assert(!res.ctx.editVisible && !res.canEdit && !res.directOpened,
            'C.1.3 AoW hex hides Edit System in menu and blocks openEdit',
            `editVisible=${res.ctx.editVisible}, canEdit=${res.canEdit}, directOpened=${res.directOpened}`);
        assert(res.orr.isOpen && !res.orr.hasEditBtn,
            'C.1.3 AoW orrery does not offer Edit System',
            `orreryOpen=${res.orr.isOpen}, hasEditBtn=${res.orr.hasEditBtn}`);
    }

    // ── C.1.4: RTT hex ───────────────────────────────────────────────────────
    console.log('\n[C.1.4] RTT hex');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditorAndOrrery();
            const ctx = window.__rightClickHex(h);
            const canEdit = SystemEditor.canEdit(h);
            SystemEditor.openEdit(h);
            const directOpened = !!document.getElementById('se-editor-panel');
            window.__closeEditorAndOrrery();

            SystemViewer.open(h);
            const orr = window.__orreryEdition();
            window.__closeEditorAndOrrery();
            return { ctx, canEdit, directOpened, orr };
        }, hexes.rttHex);

        assert(!res.ctx.editVisible && !res.canEdit && !res.directOpened,
            'C.1.4 RTT hex hides Edit System in menu and blocks openEdit',
            `editVisible=${res.ctx.editVisible}, canEdit=${res.canEdit}, directOpened=${res.directOpened}`);
        assert(res.orr.isOpen && !res.orr.hasEditBtn,
            'C.1.4 RTT orrery does not offer Edit System',
            `orreryOpen=${res.orr.isOpen}, hasEditBtn=${res.orr.hasEditBtn}`);
    }

    // ── C.1.5: Dual-edition hexes ────────────────────────────────────────────
    console.log('\n[C.1.5] Dual-edition hexes (MgT2E+T5, CT+T5, MgT2E+CT)');
    for (const [label, hexId, expectedEd] of [
        ['MgT2E+T5', hexes.dualMgtT5, 'MgT2E'],
        ['CT+T5',    hexes.dualCtT5,  'CT'],
        ['MgT2E+CT', hexes.dualMgtCt, 'MgT2E']
    ]) {
        const res = await page.evaluate((h) => {
            window.__closeEditorAndOrrery();
            SystemViewer.open(h);
            const orr = window.__orreryEdition();
            const svEditBtn = document.getElementById('sv-edit-btn');
            if (svEditBtn) svEditBtn.click();
            const editorHeader = window.__editorHeaderText();
            window.__closeEditorAndOrrery();
            return { orr, editorHeader };
        }, hexId);

        assert(res.orr.isOpen && res.orr.hasEditBtn && res.orr.headerText.includes(expectedEd) && res.editorHeader && res.editorHeader.includes(expectedEd),
            `C.1.5 ${label} orrery and editor agree on ${expectedEd}`,
            `orrery="${res.orr.headerText.slice(0, 60).trim()}", editor="${res.editorHeader}"`);
    }

    // ── C.1.6: Create System dialog ──────────────────────────────────────────
    console.log('\n[C.1.6] Create System dialog (AoW & RTT disabled with coming soon)');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditorAndOrrery();
            const ctx = window.__rightClickHex(h);
            document.getElementById('ctx-create-system').click();
            const dlg = document.getElementById('se-engine-dialog');
            const radios = [...dlg.querySelectorAll('input[type="radio"][name="se-engine-choice"]')].map(r => ({
                value: r.value,
                disabled: r.disabled,
                label: r.closest('label') ? r.closest('label').textContent.trim() : ''
            }));
            window.__closeEditorAndOrrery();
            return { ctx, radios };
        }, hexes.emptyHex);

        const byVal = Object.fromEntries(res.radios.map(r => [r.value, r]));
        assert(res.ctx.createVisible && !res.ctx.editVisible,
            'C.1.6 Empty hex shows Create System and hides Edit System');
        assert(byVal.AoW?.disabled && /coming soon/i.test(byVal.AoW?.label) &&
               byVal.RTT?.disabled && /coming soon/i.test(byVal.RTT?.label),
            'C.1.6 AoW and RTT radios disabled with "(coming soon)"',
            `AoW="${byVal.AoW?.label}" (dis=${byVal.AoW?.disabled}), RTT="${byVal.RTT?.label}" (dis=${byVal.RTT?.disabled})`);
        assert(!byVal.MgT2E?.disabled && !byVal.CT?.disabled && !byVal.T5?.disabled,
            'C.1.6 MgT2E, CT, T5 radios are enabled');
    }

    // ── C.1.7: System Details lock (MgT2E, CT, T5, and no-system with PBG) ──
    console.log('\n[C.1.7] System Details star lock & no-system PBG Stellar edit');
    {
        // Give MgT2E and CT hexes popDigit too so Quick Stats (#edit-stellar) is shown and tested
        const res = await page.evaluate(({ mgtHex, ctHex, t5Hex, uwpOnlyHex }) => {
            window.__closeEditorAndOrrery();

            // Helper to inspect star inputs inside a container
            const starInputsInfo = (rootId) => {
                const root = document.getElementById(rootId);
                if (!root) return { exists: false };
                const note = root.querySelector('.star-edit-note');
                // Look at star inputs only (before any world list / inside star section)
                const allInputs = [...root.querySelectorAll('input, select')];
                return {
                    exists: true,
                    hasNote: !!note,
                    noteText: note ? note.textContent.trim() : '',
                    inputs: allInputs.map(el => ({
                        tag: el.tagName,
                        cls: el.className,
                        field: el.dataset?.field || el.getAttribute('data-field') || el.id || '',
                        val: el.value
                    }))
                };
            };

            // 1. MgT2E system hex (add popDigit to test Quick Stats Stellar lock too)
            const mgtState = hexStates.get(mgtHex);
            const origMgtPop = mgtState.mgt2eData.popDigit;
            mgtState.mgt2eData.popDigit = 5;
            openHexEditor(mgtHex);
            const mgtRoot = document.getElementById('editor-mgt-system-root');
            const mgtNote = mgtRoot.querySelector('.star-edit-note');
            const mgtStarInputs = [...mgtRoot.querySelectorAll('input[data-mgt-sidx], select[data-mgt-sidx]')].map(el => ({
                field: el.dataset.mgtField || el.className,
                val: el.value
            }));
            const mgtStellarReadOnly = document.getElementById('edit-stellar').readOnly;
            const mgtStellarVal = document.getElementById('edit-stellar').value;
            const mgtStellarNoteVis = document.getElementById('edit-stellar-note')?.style.display !== 'none';
            closeHexEditor();
            mgtState.mgt2eData.popDigit = origMgtPop;

            // 2. CT system hex
            const ctState = hexStates.get(ctHex);
            const origCtPop = ctState.ctData?.popDigit;
            if (ctState.ctData) ctState.ctData.popDigit = 4;
            openHexEditor(ctHex);
            const ctRoot = document.getElementById('editor-ct-system-root');
            const ctNote = ctRoot.querySelector('.star-edit-note');
            // Check inputs inside star summaries and star stat blocks (direct children of star .system-node)
            const ctStarInputs = [...ctRoot.querySelectorAll('input[data-ct-sidx], select[data-ct-sidx]')].map(el => ({
                field: el.dataset.ctField || el.className,
                val: el.value
            }));
            const ctStellarReadOnly = document.getElementById('edit-stellar').readOnly;
            const ctStellarVal = document.getElementById('edit-stellar').value;
            const ctStellarNoteVis = document.getElementById('edit-stellar-note')?.style.display !== 'none';
            closeHexEditor();
            if (ctState.ctData) ctState.ctData.popDigit = origCtPop;

            // 3. T5 system hex
            openHexEditor(t5Hex);
            const t5Root = document.getElementById('editor-t5-system-root');
            const t5Note = t5Root ? t5Root.querySelector('.star-edit-note') : null;
            const t5StarInputs = t5Root ? [...t5Root.querySelectorAll('[data-t5-isstar="1"]')].map(el => ({
                field: el.dataset.t5Field,
                val: el.value
            })) : [];
            const t5StellarReadOnly = document.getElementById('edit-stellar').readOnly;
            const t5StellarVal = document.getElementById('edit-stellar').value;
            const t5StellarNoteVis = document.getElementById('edit-stellar-note')?.style.display !== 'none';
            const t5QuickStatsVis = document.getElementById('editor-t5-quick-stats').style.display !== 'none';
            closeHexEditor();

            // 4. No-system hex with PBG (uwpOnlyHex)
            openHexEditor(uwpOnlyHex);
            const noSysQuickStatsVis = document.getElementById('editor-t5-quick-stats').style.display !== 'none';
            const noSysStellarEl = document.getElementById('edit-stellar');
            const noSysStellarReadOnly = noSysStellarEl.readOnly;
            const noSysStellarNoteVis = document.getElementById('edit-stellar-note')?.style.display !== 'none';
            noSysStellarEl.value = 'G2 V M5 V';
            noSysStellarEl.dispatchEvent(new Event('input', { bubbles: true }));
            noSysStellarEl.dispatchEvent(new Event('change', { bubbles: true }));
            document.getElementById('btn-editor-save').click();
            const savedHomestar = hexStates.get(uwpOnlyHex).mgt2eData.homestar;

            return {
                mgt: { hasNote: !!mgtNote, noteText: mgtNote?.textContent.trim(), starInputs: mgtStarInputs, mgtStellarReadOnly, mgtStellarVal, mgtStellarNoteVis },
                ct:  { hasNote: !!ctNote,  noteText: ctNote?.textContent.trim(),  starInputs: ctStarInputs,  ctStellarReadOnly,  ctStellarVal,  ctStellarNoteVis },
                t5:  { hasNote: !!t5Note,  noteText: t5Note?.textContent.trim(),  starInputs: t5StarInputs,  t5QuickStatsVis, t5StellarReadOnly, t5StellarVal, t5StellarNoteVis },
                noSys: { noSysQuickStatsVis, noSysStellarReadOnly, noSysStellarNoteVis, savedHomestar }
            };
        }, { mgtHex: hexes.mgtHex, ctHex: hexes.ctHex, t5Hex: hexes.t5Hex, uwpOnlyHex: hexes.uwpOnlyHex });

        // Check MgT2E: note present, only name & ecc inputs on stars (no mass/lum/mao), Stellar readOnly + note
        const mgtAllowedFields = new Set(['name', 'ecc', 'eccentricity']);
        const mgtBadStarInputs = res.mgt.starInputs.filter(i => !mgtAllowedFields.has(i.field));
        assert(res.mgt.hasNote && res.mgt.starInputs.length > 0 && mgtBadStarInputs.length === 0 && res.mgt.mgtStellarReadOnly && res.mgt.mgtStellarNoteVis,
            'C.1.7 MgT2E System Details locks stars (only name/Ecc editable) and Stellar box',
            `starInputs=${res.mgt.starInputs.map(i => i.field).join(',')}, stellar="${res.mgt.mgtStellarVal}", badInputs=${JSON.stringify(mgtBadStarInputs)}`);

        assert(res.ct.hasNote && res.ct.starInputs.length === 0 && res.ct.ctStellarReadOnly && res.ct.ctStellarNoteVis,
            'C.1.7 CT System Details locks stars and Stellar box',
            `note="${res.ct.noteText?.slice(0, 40)}", stellar="${res.ct.ctStellarVal}", starInputs=${res.ct.starInputs.length}`);

        assert(res.t5.hasNote && res.t5.starInputs.length === 0 && res.t5.t5QuickStatsVis && res.t5.t5StellarReadOnly && res.t5.t5StellarNoteVis && res.t5.t5StellarVal.length > 0,
            'C.1.7 T5 System Details locks stars (no Type/Decimal/Class inputs) and Stellar box with note',
            `hasNote=${res.t5.hasNote}, starInputs=${JSON.stringify(res.t5.starInputs)}, stellar="${res.t5.t5StellarVal}"`);

        assert(res.noSys.noSysQuickStatsVis && !res.noSys.noSysStellarReadOnly && !res.noSys.noSysStellarNoteVis && res.noSys.savedHomestar === 'G2 V M5 V',
            'C.1.7 No-system PBG hex keeps Stellar editable and Save writes homestar',
            `savedHomestar="${res.noSys.savedHomestar}"`);
    }

    assert(page.errors.length === 0, 'Zero page/console errors', page.errors.join(' | '));
    console.log(`\nSummary: ${passed} passed, ${failed} failed`);
    await browser.close();
    process.exit(failed > 0 ? 1 : 0);
})();
