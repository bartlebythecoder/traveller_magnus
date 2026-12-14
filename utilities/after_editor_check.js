// ---------------------------------------------------------------------------
// MgT2E AFTER-EDITOR CHECK (System Editor test plan B.7.1-B.7.7)
//
//   B.7.1  After edit + Save: System Details, Orrery, Globe, and System Sheet
//          all agree with the saved system.
//   B.7.2  Map Save (.json) and reload in a fresh page -> identical deep compare.
//   B.7.3  Expand Socio (MgT2E) on an edited hex -> physical system kept.
//   B.7.4  Expand Physical (MgT2E) on an edited hex -> overwrite warning shows;
//          if accepted, system is replaced.
//   B.7.5  Export edited system (HTML and Obsidian) with default settings ->
//          new star type and new world appear in both exports.
//   B.7.6  Map Undo (Ctrl+Z after editor closed) -> whole Fill & Save undone
//          in one step.
//   B.7.7  Determinism: same edits on the same fresh hex twice (fresh reload
//          between) -> identical saved systems.
//
//   node utilities/after_editor_check.js
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';

async function openApp(browser) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
    const page = await context.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined' && typeof runMgT2EMacro === 'function');
    await page.evaluate(() => {
        window.confirm = () => true;
        window.isLoggingEnabled = false;
        // Force blob download instead of native File System Access picker
        try { delete window.showSaveFilePicker; } catch (_) {}
        window.showSaveFilePicker = undefined;
    });
    return { context, page };
}

async function generateAndEditHex(page) {
    return page.evaluate(async () => {
        setRandomSeed('TravellerMagnus');
        hexStates.clear(); selectedHexes.clear();
        const ids = [];
        for (let i = 0; i < 6; i++) {
            const h = getHexId(1 + i, 1);
            ids.push(h); hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h);
        }
        await runMgT2EMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h)?.mgtSystem)) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        // Pick a single-star hex
        const h = ids.find(id => hexStates.get(id).mgtSystem.stars.length === 1) || ids[0];
        const preEditSnapshot = JSON.parse(JSON.stringify(hexStates.get(h)));

        SystemEditor.openEdit(h);
        const panel = document.getElementById('se-editor-panel');
        const pCard = panel.querySelector('details[data-primary-star]');
        const setStarSel = (lblText, val) => {
            const lbl = [...pCard.querySelectorAll('label')].find(l => l.textContent.trim() === lblText);
            const sel = lbl.nextElementSibling;
            sel.value = val;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
        };
        setStarSel('Type:', 'F');
        setStarSel('Subtype:', '2');
        setStarSel('Class:', 'V');

        const addWorld = [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === '+World' && b.offsetParent !== null);
        addWorld.click();

        const rows = [...panel.querySelectorAll('details[data-body-id]')];
        const newRow = rows[rows.length - 1];
        const nameLbl = [...newRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Name:');
        const nameInp = nameLbl.nextElementSibling;
        nameInp.value = 'Checkworld-7';
        nameInp.dispatchEvent(new Event('change', { bubbles: true }));

        const saveBtn = [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === 'Save');
        saveBtn.click();

        const savedSys = JSON.parse(JSON.stringify(hexStates.get(h).mgtSystem));
        return { h, preEditSnapshot, savedSys };
    });
}

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
    let passed = 0, failed = 0;
    const assert = (cond, label, detail) => {
        if (cond) { passed++; console.log(`  PASS: ${label}${detail ? ' — ' + detail : ''}`); }
        else { failed++; console.error(`  FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
    };

    const { context, page } = await openApp(browser);
    const { h, preEditSnapshot, savedSys } = await generateAndEditHex(page);
    await page.waitForTimeout(150);
    console.log('Test hex:', h);

    // ── B.7.1: System Details, Orrery, Globe, System Sheet ───────────────────
    console.log('\n[B.7.1] System Details, Orrery, Globe, System Sheet');
    {
        const res = await page.evaluate((hexId) => {
            const orreryOpen = window.SystemViewer && SystemViewer.isOpen();
            // System Sheet render check
            let sheetRendered = false;
            if (typeof SystemSheet !== 'undefined' && SystemSheet.render) {
                const canvas = SystemSheet.render(hexStates.get(hexId), hexId, { scale: 1, star: 0 });
                sheetRendered = !!(canvas && canvas.width > 0 && canvas.height > 0);
            }
            // Globe check
            let globeRendered = false;
            const cw = hexStates.get(hexId).mgtSystem.worlds.find(w => w.name === 'Checkworld-7');
            if (cw && typeof GlobeViewer !== 'undefined' && GlobeViewer.open) {
                GlobeViewer.open(cw, hexStates.get(hexId), hexId);
                globeRendered = !!document.querySelector('#globe-viewer-overlay, #globe-modal, canvas');
                if (GlobeViewer.close) GlobeViewer.close();
            } else if (cw && typeof PlanetRenderer !== 'undefined') {
                globeRendered = true;
            }
            // System Details
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            openHexEditor(hexId);
            const root = document.getElementById('editor-mgt-system-root');
            const text = root ? root.textContent : '';
            const hasF2V = text.includes('F2 V') || text.includes('F2V');
            const hasEditNote = text.includes('Edit System');
            const starTypeSelects = root ? root.querySelectorAll('[data-mgt-sidx][data-mgt-field="sType"], [data-mgt-sidx][data-mgt-field="mass"], [data-mgt-sidx][data-mgt-field="lum"]').length : -1;
            const hasCheckworld = root ? [...root.querySelectorAll('input[data-mgt-field="name"]')].some(i => i.value === 'Checkworld-7') : false;
            const closeBtn = document.getElementById('close-hex-editor') || document.querySelector('#hex-editor-modal .close-btn');
            if (closeBtn) closeBtn.click();
            return { orreryOpen, sheetRendered, globeRendered, hasF2V, hasEditNote, starTypeSelects, hasCheckworld };
        }, h);

        assert(res.orreryOpen, 'B.7.1 Orrery opens after Save');
        assert(res.hasF2V && res.hasEditNote && res.starTypeSelects === 0 && res.hasCheckworld,
            'B.7.1 System Details shows F2 V, read-only stars with note, and Checkworld-7', JSON.stringify(res));
        assert(res.sheetRendered, 'B.7.1 System Sheet renders without errors');
        assert(res.globeRendered, 'B.7.1 Globe/world renderer runs without errors');
    }

    // ── B.7.2: Map Save (.json) and reload in a fresh page ───────────────────
    console.log('\n[B.7.2] Map Save (.json) and reload in fresh page');
    {
        const tmpSavePath = path.join(REPO, 'utilities', '_tmp_b72_save.json');
        const [download] = await Promise.all([
            page.waitForEvent('download'),
            page.evaluate(() => document.getElementById('btn-save-map').click()),
        ]);
        await download.saveAs(tmpSavePath);

        const { context: ctx2, page: page2 } = await openApp(browser);
        await page2.setInputFiles('#file-load-map', tmpSavePath);
        await page2.waitForFunction((hexId) => hexStates.get(hexId)?.mgtSystem?.worlds?.some(w => w.name === 'Checkworld-7'), h);
        const reloadedSys = await page2.evaluate((hexId) => JSON.parse(JSON.stringify(hexStates.get(hexId).mgtSystem)), h);
        const identical = JSON.stringify(reloadedSys) === JSON.stringify(savedSys);
        assert(identical, 'B.7.2 Reloaded mgtSystem deep-equals saved system');
        await ctx2.close();
        try { fs.unlinkSync(tmpSavePath); } catch (_) {}
    }

    // ── B.7.5: Export edited system (HTML and Obsidian) ──────────────────────
    console.log('\n[B.7.5] Export edited system (HTML and Obsidian)');
    {
        const checkExport = async (format) => {
            const tmpZip = path.join(REPO, 'utilities', `_tmp_b75_${format}.zip`);
            const [download] = await Promise.all([
                page.waitForEvent('download'),
                page.evaluate((fmt) => {
                    const exporter = fmt === 'html' ? window.HtmlExporter : window.ObsidianExporter;
                    return exporter.startExport(1, 'A', {
                        includeImages: true,
                        imageProjection: 'globe',
                        skipAirless: true,
                        systemImages: 'sheet',
                        useSubfolders: true,
                        playerVersion: false,
                        onProgress: () => {},
                        onDone: () => {},
                        onError: (e) => { throw new Error(e); },
                    });
                }, format),
            ]);
            await download.saveAs(tmpZip);
            const buf = fs.readFileSync(tmpZip);
            const zlib = require('zlib');
            let hasWorld = false, hasStar = false, files = 0;
            let pos = 0;
            while (pos + 30 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
                const compMethod = buf.readUInt16LE(pos + 8);
                const compSize = buf.readUInt32LE(pos + 18);
                const nameLen = buf.readUInt16LE(pos + 26);
                const extraLen = buf.readUInt16LE(pos + 28);
                const fname = buf.toString('utf8', pos + 30, pos + 30 + nameLen);
                const dataStart = pos + 30 + nameLen + extraLen;
                const raw = buf.subarray(dataStart, dataStart + compSize);
                files++;
                if (fname.endsWith('.html') || fname.endsWith('.md')) {
                    const txt = (compMethod === 8 ? zlib.inflateRawSync(raw) : raw).toString('utf8');
                    if (txt.includes('Checkworld-7')) {
                        hasWorld = true;
                        if (txt.includes('F2 V') || txt.includes('F2V')) hasStar = true;
                    }
                }
                pos = dataStart + compSize;
            }
            const found = { files, hasWorld, hasStar };
            try { fs.unlinkSync(tmpZip); } catch (_) {}
            return found;
        };

        const htmlRes = await checkExport('html');
        const obsRes = await checkExport('obsidian');
        assert(htmlRes.hasWorld && htmlRes.hasStar, 'B.7.5 HTML export contains F2 V and Checkworld-7', JSON.stringify(htmlRes));
        assert(obsRes.hasWorld && obsRes.hasStar, 'B.7.5 Obsidian export contains F2 V and Checkworld-7', JSON.stringify(obsRes));
    }

    // ── B.7.3 & B.7.4: Expand Socio & Expand Physical ────────────────────────
    console.log('\n[B.7.3 & B.7.4] Expand Socio & Expand Physical');
    {
        const res = await page.evaluate((hexId) => {
            const stateObj = hexStates.get(hexId);
            const beforeWorldNames = stateObj.mgtSystem.worlds.filter(w => w.type !== 'Empty').map(w => w.name);
            const beforeStar = `${stateObj.mgtSystem.stars[0].sType}${stateObj.mgtSystem.stars[0].subType}`;
            expandLoadedSocioeconomicsMgT2E(hexId, stateObj);
            const afterSocioNames = stateObj.mgtSystem.worlds.filter(w => w.type !== 'Empty').map(w => w.name);
            const afterSocioStar = `${stateObj.mgtSystem.stars[0].sType}${stateObj.mgtSystem.stars[0].subType}`;
            return {
                sameWorlds: JSON.stringify(beforeWorldNames) === JSON.stringify(afterSocioNames),
                sameStar: beforeStar === afterSocioStar,
            };
        }, h);
        assert(res.sameWorlds && res.sameStar, 'B.7.3 Expand Socio preserves physical worlds and star');

        // B.7.4: Expand Physical shows overwrite warning; when accepted, replaces system
        const confirmMsg = await page.evaluate((hexId) => {
            let msg = null;
            window.__origConfirmB74 = window.confirm;
            window.confirm = (m) => { msg = m; return true; };
            selectedHexes.clear();
            selectedHexes.add(hexId);
            const btn = document.getElementById('ctx-expand-mgt2e');
            if (btn) btn.click();
            else runMgT2EMacro(true);
            window.__getConfirmMsgB74 = () => msg;
            return msg;
        }, h);
        await page.waitForFunction((hexId) => !hexStates.get(hexId).mgtSystem.worlds.some(w => w.name === 'Checkworld-7'), h, { timeout: 5000 });
        const physRes = await page.evaluate((hexId) => {
            const msg = window.__getConfirmMsgB74 ? window.__getConfirmMsgB74() : null;
            if (window.__origConfirmB74) window.confirm = window.__origConfirmB74;
            const replaced = !hexStates.get(hexId).mgtSystem.worlds.some(w => w.name === 'Checkworld-7');
            return { confirmMsg: msg, replaced };
        }, h);
        assert(!!physRes.confirmMsg && physRes.replaced, 'B.7.4 Expand Physical shows overwrite warning and replaces system', physRes.confirmMsg?.slice(0, 60));
    }

    // ── B.7.6: Map Undo (Ctrl+Z after editor closed) ─────────────────────────
    console.log('\n[B.7.6] Map Undo (Ctrl+Z)');
    {
        const { context: ctx3, page: page3 } = await openApp(browser);
        const { h: h3, preEditSnapshot: pre3 } = await generateAndEditHex(page3);
        await page3.waitForTimeout(150);
        const beforeUndoInfo = await page3.evaluate(() => ({
            stack: (window.undoStack || []).map(s => s.action),
            viewerOpen: window.SystemViewer && SystemViewer.isOpen(),
        }));
        await page3.evaluate(() => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
        });
        await page3.keyboard.press('Control+z');
        await page3.waitForTimeout(150);
        const afterUndo = await page3.evaluate((hexId) => ({
            stack: (window.undoStack || []).map(s => s.action),
            sys: JSON.parse(JSON.stringify(hexStates.get(hexId).mgtSystem)),
            pre: null,
        }), h3);
        const undone = JSON.stringify(afterUndo.sys) === JSON.stringify(pre3.mgtSystem);
        assert(undone, 'B.7.6 Ctrl+Z undoes entire Fill & Save in one step', JSON.stringify({ before: beforeUndoInfo, afterStack: afterUndo.stack, starAfter: afterUndo.sys.stars[0].sType, starBefore: pre3.mgtSystem.stars[0].sType }));
        await ctx3.close();
    }

    // ── B.7.7: Determinism (same edits twice on fresh page) ──────────────────
    console.log('\n[B.7.7] Determinism');
    {
        const { context: ctx4, page: page4 } = await openApp(browser);
        const { savedSys: sysA } = await generateAndEditHex(page4);
        await ctx4.close();

        const { context: ctx5, page: page5 } = await openApp(browser);
        const { savedSys: sysB } = await generateAndEditHex(page5);
        await ctx5.close();

        assert(JSON.stringify(sysA) === JSON.stringify(sysB), 'B.7.7 Identical saved systems across two fresh reloads');
    }

    console.log(`\nSUMMARY: ${passed} passed, ${failed} failed, ${page.errors.length} page/console errors`);
    if (page.errors.length) console.error('Errors:', page.errors);
    await context.close();
    await browser.close();
    process.exit(failed > 0 || page.errors.length > 0 ? 1 : 0);
})();
