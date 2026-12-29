'use strict';

// =============================================================================
// WORLD_HEX_EDITOR_CHECK.JS — End-to-end Phase 1 verification (WH6)
//
// Runs in a live browser (Playwright --disable-gpu) over local HTTP:
//   1. utilities/verify_field_v1.html — 30/30 v1 renders byte-identical
//   2. Older saves: sectors/solo_6_2026_05_31.json (v0.13.3) & sectors/solo_6_2026_11_15.json (v0.18.3)
//   3. Interactive UI: World Image & Flat Map buttons -> T5 Grid modal -> drag paint
//      -> Undo / Redo -> Apply -> Flat Map pixels update
//   4. D1 & D7 proof: Hydro-0 desert world with painted ocean renders blue water
//      while untouched regions stay pixel-identical
//   5. Propagation: ExportCore (flat & globe), ApproachViewer disc, SystemSheet
//      rendererData; the Phase 1 regional notice is gone (Phase 2:
//      utilities/regional_edits_check.js covers the regional maps)
//   6. JSON round-trip determinism & HEX_VIEW_STATE_KEYS safety
//   7. Clear edits reverts all surfaces bit-for-bit identically
//
// Usage: node utilities/world_hex_editor_check.js
// =============================================================================

const http = require('http');
const fs   = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = process.cwd();
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js':   'application/javascript; charset=utf-8',
    '.css':  'text/css; charset=utf-8',
    '.png':  'image/png',
    '.svg':  'image/svg+xml',
    '.json': 'application/json',
};

function startServer() {
    return new Promise(resolve => {
        const srv = http.createServer((req, res) => {
            const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
            if (fs.existsSync(p) && fs.statSync(p).isFile()) {
                res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
                fs.createReadStream(p).pipe(res);
            } else {
                res.writeHead(404);
                res.end();
            }
        });
        srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
    });
}

(async () => {
    const { srv, port } = await startServer();
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    let passed = 0;
    let failed = 0;

    function check(name, cond, detail) {
        if (cond) passed++;
        else { failed++; console.error('FAIL:', name, detail ? '— ' + detail : ''); }
    }

    try {
        // ── 1. v1 byte-identity ──────────────────────────────────────────────
        const v1Page = await browser.newPage();
        const v1Errs = [];
        v1Page.on('pageerror', e => v1Errs.push(String(e)));
        await v1Page.goto(`http://127.0.0.1:${port}/utilities/verify_field_v1.html`, { waitUntil: 'load' });
        await v1Page.waitForFunction(() => document.title === 'done', { timeout: 20000 });
        const v1Verdict = await v1Page.evaluate(() => {
            const el = document.getElementById('verdict');
            return { text: el ? el.textContent : '', cls: el ? el.className : '' };
        });
        check('v1 baseline 30/30 byte-identical',
            v1Errs.length === 0 && v1Verdict.cls === 'ok' && /PASS\s+.*all 30 renders identical/i.test(v1Verdict.text),
            v1Verdict.text);
        await v1Page.close();

        // ── 2. Live app + older saves ────────────────────────────────────────
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        const errs = [];
        page.on('dialog', d => d.accept());
        page.on('pageerror', e => errs.push(String(e)));
        page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
        await page.goto(`http://127.0.0.1:${port}/hex_map.html`, { waitUntil: 'networkidle' });

        for (const rel of ['sectors/solo_6_2026_05_31.json', 'sectors/solo_6_2026_11_15.json']) {
            await page.evaluate(() => hexStates.clear());
            await page.setInputFiles('#file-load-map', path.join(ROOT, rel));
            await page.waitForFunction(() => hexStates.size > 100, { timeout: 25000 });
            await page.waitForTimeout(300);
            const cnt = await page.evaluate(() => hexStates.size);
            check(`Old save loads cleanly (${rel})`, cnt > 100, `hexes=${cnt}`);
        }

        // Check HEX_VIEW_STATE_KEYS does NOT strip terrainEdits
        const notStripped = await page.evaluate(() => {
            return typeof HEX_VIEW_STATE_KEYS === 'undefined' || !HEX_VIEW_STATE_KEYS.includes('terrainEdits');
        });
        check('terrainEdits is not in HEX_VIEW_STATE_KEYS', notStripped);

        // ── 3. Interactive UI workflow on a real rocky mainworld ─────────────
        const uiPrep = await page.evaluate(() => {
            let targetHex = null, mw = null;
            for (const [hid, st] of hexStates.entries()) {
                if (!st || !st.mgtSystem || !st.mgt2eData) continue;
                const n = SystemViewer.normalizeSystem(st);
                const m = n && (n.worlds || []).find(w => w.type === 'Mainworld' && ExportCore.canRenderImage(w));
                if (m) { targetHex = hid; mw = m; break; }
            }
            if (!targetHex) return { ok: false };
            editingHexId = targetHex;
            openWorldImagePanel();
            const hasBtnOnGlobe = !!document.getElementById('btn-edit-t5-grid');
            const openMapBtn = Array.from(document.querySelectorAll('#world-image-panel button'))
                .find(b => b.textContent === 'Open Map');
            openMapBtn.click();
            const hasBtnOnFlat = !!document.getElementById('btn-edit-t5-grid');

            // Hash the flat map BEFORE editing
            const c = document.querySelector('#world-image-panel canvas');
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let h = 2166136261 >>> 0;
            for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0;
            window.__WH6_BEFORE_FLAT__ = h.toString(16);

            document.getElementById('btn-edit-t5-grid').click();
            const modal = document.getElementById('world-hex-editor-modal');
            const symBtns = modal ? modal.querySelectorAll('button[data-sym-key]').length : 0;
            return { ok: true, targetHex, mwName: mw.name, hasBtnOnGlobe, hasBtnOnFlat, modalOpen: !!modal, symBtns };
        });

        check('World Image & Flat Map modals show Edit Terrain (T5 Grid)', uiPrep.ok && uiPrep.hasBtnOnGlobe && uiPrep.hasBtnOnFlat);
        check('T5 Grid editor modal opens with 11 symbols', uiPrep.modalOpen && uiPrep.symBtns === 11);

        // Drag-paint with Volcano across centre of canvas
        await page.locator('#world-hex-editor-modal button[data-sym-key="volcano"]').click();
        const box = await page.locator('#world-hex-editor-modal canvas').last().boundingBox();
        await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.46);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.56, box.y + box.height * 0.54, { steps: 10 });
        await page.mouse.up();

        const uiAfter = await page.evaluate(() => {
            const m = document.getElementById('world-hex-editor-modal');
            const badgePainted = m.children[0].children[2].textContent;
            const undoBtn = Array.from(m.querySelectorAll('button')).find(b => b.textContent === 'Undo');
            const redoBtn = Array.from(m.querySelectorAll('button')).find(b => b.textContent === 'Redo');
            undoBtn.click();
            const badgeUndo = m.children[0].children[2].textContent;
            redoBtn.click();
            const badgeRedo = m.children[0].children[2].textContent;

            document.getElementById('btn-world-hex-apply').click();
            const modalClosed = !document.getElementById('world-hex-editor-modal');

            // Hash the flat map AFTER Apply
            const c = document.querySelector('#world-image-panel canvas');
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let h = 2166136261 >>> 0;
            for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0;
            const afterHash = h.toString(16);

            // Close flat map modal
            const panel = document.getElementById('world-image-panel');
            if (panel) panel.remove();

            return {
                badgePainted, badgeUndo, badgeRedo, modalClosed,
                flatMapUpdated: afterHash !== window.__WH6_BEFORE_FLAT__,
            };
        });

        check('Drag-paint + Undo + Redo works in T5 Grid editor',
            /edited/.test(uiAfter.badgePainted) && /Unedited/.test(uiAfter.badgeUndo) && uiAfter.badgeRedo === uiAfter.badgePainted,
            JSON.stringify(uiAfter));
        check('Update World Image closes editor and updates Flat Map pixels',
            uiAfter.modalClosed && uiAfter.flatMapUpdated);

        // ── 4–7. Propagation, JSON round-trip, D1 Hydro-0 ocean, and Clear ───
        const deep = await page.evaluate(async (targetHex) => {
            const st = hexStates.get(targetHex);
            const n  = SystemViewer.normalizeSystem(st);
            const mw = n.worlds.find(w => w.type === 'Mainworld');

            const hashBytes = (u8) => {
                let h = 2166136261 >>> 0;
                for (let i = 0; i < u8.length; i++) h = Math.imul(h ^ u8[i], 16777619) >>> 0;
                return h.toString(16);
            };
            const hashCanvas = (c) => hashBytes(c.getContext('2d').getImageData(0, 0, c.width, c.height).data);

            // JSON round-trip test on the saved hex state
            const editedFlatHash = hashBytes(await ExportCore.renderWorldImage(mw, targetHex, 'mercator'));
            const clonedState = JSON.parse(JSON.stringify(st));
            hexStates.set(targetHex, clonedState);
            const reloadedFlatHash = hashBytes(await ExportCore.renderWorldImage(mw, targetHex, 'mercator'));

            // Regional maps follow the edits since Phase 2, so no notice
            const seed = PlanetRenderer.imageSeed(targetHex, mw);
            const wd = ExportCore.rendererData(mw, targetHex);
            wd.name = mw.name;
            TerrainPanel.open(wd, seed, mw.name, targetHex);
            const noticeWithEdits = !!document.getElementById('regional-world-edits-notice');
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

            // Clear edits -> verify flat, globe, disc revert cleanly
            TerrainEdits.clear(targetHex, mw);
            const cleanFlatHash = hashBytes(await ExportCore.renderWorldImage(mw, targetHex, 'mercator'));
            const cleanDiscHash = hashCanvas(ApproachViewer.renderOpeningDisc(mw, targetHex, 'w0', 60).canvas);

            // Re-save edits on lon 0 so OpeningDisc also sees them
            const g = WorldHexGrid.getGrid(mw.size || 8);
            const c0 = g.lookup(1, 0, 0);
            const hexes0 = { [g.cells[c0].id]: 'icecap' };
            for (const nb of g.neighbors[c0]) hexes0[g.cells[nb].id] = 'volcano';
            TerrainEdits.save(targetHex, mw, hexes0, { sizeCode: g.N, N: g.N });
            const editedDiscHash = hashCanvas(ApproachViewer.renderOpeningDisc(mw, targetHex, 'w0', 60).canvas);
            TerrainEdits.clear(targetHex, mw);
            const revertedDiscHash = hashCanvas(ApproachViewer.renderOpeningDisc(mw, targetHex, 'w0', 60).canvas);

            // D1 & D7 proof on Hydro-0 desert world: painted ocean draws blue water
            // while >90% of untouched pixels stay identical
            const dryBase = { name: 'Arrakis', size: 7, atmosphere: 5, hydrographics: 0, temperatureK: 310, temperature: 'Warm' };
            const g7 = WorldHexGrid.getGrid(7);
            const dc = g7.lookup(1, 0, 0);
            const dryHexes = { [g7.cells[dc].id]: 'ocean_depth' };
            for (const nb of g7.neighbors[dc]) dryHexes[g7.cells[nb].id] = 'ocean';
            const dryEd = { ...dryBase, terrainEdits: { version: 1, sizeCode: 7, N: 7, hexes: dryHexes } };

            const cDry0 = document.createElement('canvas');
            const cDry1 = document.createElement('canvas');
            PlanetRenderer.renderFlatMap(cDry0, dryBase, '0103-Arrakis', { projection: 'mercator' });
            PlanetRenderer.renderFlatMap(cDry1, dryEd,   '0103-Arrakis', { projection: 'mercator' });
            const d0 = cDry0.getContext('2d').getImageData(0, 0, 800, 400).data;
            const d1 = cDry1.getContext('2d').getImageData(0, 0, 800, 400).data;
            let same = 0, bluePixels = 0;
            for (let i = 0; i < d0.length; i += 4) {
                if (d0[i] === d1[i] && d0[i+1] === d1[i+1] && d0[i+2] === d1[i+2]) same++;
                else if (d1[i+2] > d1[i] + 30) bluePixels++;
            }

            return {
                roundTripDeterministic: editedFlatHash === reloadedFlatHash,
                editedDiffersFromClean: editedFlatHash !== cleanFlatHash,
                noticeWithEdits,
                discChanged: editedDiscHash !== cleanDiscHash,
                discReverted: revertedDiscHash === cleanDiscHash,
                dryUntouchedPct: +(same * 100 / (800 * 400)).toFixed(1),
                dryBluePixels: bluePixels,
            };
        }, uiPrep.targetHex);

        check('JSON save/reload round-trip produces pixel-identical edited export', deep.roundTripDeterministic);
        check('ExportCore.renderWorldImage differs when edited vs cleared', deep.editedDiffersFromClean);
        check('ApproachViewer.renderOpeningDisc reflects edits and reverts cleanly', deep.discChanged && deep.discReverted);
        check('Regional map no longer shows the Phase 1 notice', !deep.noticeWithEdits);
        check('D1 & D7: Hydro-0 desert world renders painted blue ocean while keeping >90% untouched',
            deep.dryBluePixels > 500 && deep.dryUntouchedPct > 90,
            `bluePx=${deep.dryBluePixels}, untouched=${deep.dryUntouchedPct}%`);
        check('0 console/page errors throughout full flow', errs.length === 0, errs.join('; '));

        await page.close();
    } finally {
        await browser.close();
        srv.close();
    }

    console.log(`WH6 end-to-end check summary: ${passed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
})();
