// ---------------------------------------------------------------------------
// MgT2E CREATE SYSTEM (BLANK) CHECK (System Editor test plan B.6.1-B.6.4)
//
//   B.6.1  openCreate -> defaults to G2 V every time (even after cancelling a
//          non-default pick); Open Editor -> one auto-preview, orrery opens.
//   B.6.2  Save with no bodies and "Allow engine to add additional bodies"
//          unticked -> system stays blank (0 worlds), travel zone Green.
//   B.6.3  Create K5 V, add 2 worlds + 1 GG, Save, reopen, zero-edit Save ->
//          everything kept, zero-edit Save changes nothing.
//   B.6.4  Create with D primary and with BD primary -> opens, previews, saves
//          without errors; white/brown dwarf physics.
//
//   node utilities/create_blank_check.js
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
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined');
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
        window.__primaryCard = () => document.querySelector('#se-editor-panel details[data-primary-star]');
        window.__setAllowAddBodies = (checked) => {
            const lbl = [...document.querySelectorAll('#se-editor-panel label')].find(l => l.textContent.includes('Allow engine to add additional bodies'));
            if (!lbl) throw new Error('Missing Allow engine checkbox');
            const cb = lbl.querySelector('input[type="checkbox"]') || lbl.previousElementSibling;
            if (cb.checked !== checked) cb.click();
        };
        window.__selectEngine = (eng) => {
            const rad = document.querySelector(`#se-engine-dialog input[type="radio"][value="${eng}"]`);
            if (rad) { rad.checked = true; rad.dispatchEvent(new Event('change', { bubbles: true })); }
        };
    });
}

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
    const page = await openApp(browser);
    await installHelpers(page);

    const emptyHexes = ['1-A-0101', '1-A-0102', '1-A-0103', '1-A-0104'];
    await page.evaluate((hs) => {
        hexStates.clear();
        hs.forEach(h => hexStates.set(h, { type: 'EMPTY' }));
    }, emptyHexes);

    let passed = 0, failed = 0;
    const assert = (cond, label, detail) => {
        if (cond) { passed++; console.log(`  PASS: ${label}${detail ? ' — ' + detail : ''}`); }
        else { failed++; console.error(`  FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
    };

    // ── B.6.1 & B.6.2: Default G2 V, auto-preview + orrery, blank Save ───────
    console.log('\n[B.6.1 & B.6.2] Default G2 V & Blank Save');
    {
        const h = emptyHexes[0];
        const res = await page.evaluate((hexId) => {
            SystemEditor.openCreate(hexId);
            const t1 = document.getElementById('se-primary-type').value;
            const s1 = document.getElementById('se-primary-subtype').value;
            const c1 = document.getElementById('se-primary-class').value;
            // Change to K, cancel, reopen -> must reset to G2 V
            document.getElementById('se-primary-type').value = 'K';
            document.getElementById('btn-se-engine-cancel').click();
            SystemEditor.openCreate(hexId);
            const t2 = document.getElementById('se-primary-type').value;
            const s2 = document.getElementById('se-primary-subtype').value;
            const c2 = document.getElementById('se-primary-class').value;

            window.__selectEngine('MgT2E');
            document.getElementById('btn-se-engine-confirm').click();
            const editorOpen = !!document.getElementById('se-editor-panel');
            const orreryOpen = window.SystemViewer && SystemViewer.isOpen();

            // B.6.2: untick allow additional bodies, Save
            window.__setAllowAddBodies(false);
            window.__btn('Save');
            const hs = hexStates.get(hexId);
            const worlds = (hs.mgtSystem?.worlds || []).filter(w => w.type !== 'Empty');
            const zone = hs.mgt2eData?.travelZone || hs.mgtSystem?.travelZone || hs.travelZone || 'Green (no mainworld)';
            return { d1: `${t1}${s1} ${c1}`, d2: `${t2}${s2} ${c2}`, editorOpen, orreryOpen, worldCount: worlds.length, zone, starName: hs.mgtSystem?.stars?.[0]?.name };
        }, h);

        assert(res.d1 === 'G2 V' && res.d2 === 'G2 V', 'B.6.1 Create dialog defaults to G2 V every time', `${res.d1} / ${res.d2}`);
        assert(res.editorOpen && res.orreryOpen, 'B.6.1 Open Editor runs auto-preview and opens orrery');
        assert(res.worldCount === 0, 'B.6.2 Blank Save keeps 0 worlds', `worlds=${res.worldCount}`);
        assert(res.zone === 'Green' || res.zone === 'Green (no mainworld)', 'B.6.2 Travel zone is Green', res.zone);
    }

    // ── B.6.3: K5 V + 2 worlds + GG, Save, reopen, zero-edit Save ────────────
    console.log('\n[B.6.3] Create K5 V + 2 worlds + GG, zero-edit Save');
    {
        const h = emptyHexes[1];
        const res = await page.evaluate((hexId) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openCreate(hexId);
            window.__selectEngine('MgT2E');
            const pt = document.getElementById('se-primary-type');
            pt.value = 'K'; pt.dispatchEvent(new Event('change', { bubbles: true }));
            const ps = document.getElementById('se-primary-subtype');
            ps.value = '5'; ps.dispatchEvent(new Event('change', { bubbles: true }));
            document.getElementById('btn-se-engine-confirm').click();

            window.__btn('+World', window.__primaryCard());
            window.__btn('+World', window.__primaryCard());
            window.__btn('+GG', window.__primaryCard());
            window.__btn('Save');

            const snap1 = JSON.parse(JSON.stringify(hexStates.get(hexId).mgtSystem));

            // Reopen and zero-edit Save
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openEdit(hexId);
            window.__btn('Save');

            const snap2 = JSON.parse(JSON.stringify(hexStates.get(hexId).mgtSystem));
            const w1 = snap1.worlds.filter(w => w.type !== 'Empty').map(w => ({ name: w.name, type: w.type, uwp: w.uwp, orbitId: w.orbitId }));
            const w2 = snap2.worlds.filter(w => w.type !== 'Empty').map(w => ({ name: w.name, type: w.type, uwp: w.uwp, orbitId: w.orbitId }));
            return {
                starType: `${snap1.stars[0].sType}${snap1.stars[0].subType} ${snap1.stars[0].sClass}`,
                count1: w1.length,
                count2: w2.length,
                sameBodies: JSON.stringify(w1) === JSON.stringify(w2),
                sameStars: snap1.stars[0].mass === snap2.stars[0].mass && snap1.stars[0].lum === snap2.stars[0].lum,
            };
        }, h);

        assert(res.starType === 'K5 V' && res.count1 === 3, 'B.6.3 Created K5 V with 3 bodies', `${res.starType}, ${res.count1} bodies`);
        assert(res.sameBodies && res.sameStars && res.count2 === 3, 'B.6.3 zero-edit Save changes nothing', `sameBodies=${res.sameBodies}, sameStars=${res.sameStars}`);
    }

    // ── B.6.4: Create with D primary and BD primary ──────────────────────────
    console.log('\n[B.6.4] Create with D primary and BD primary');
    {
        const runExotic = async (hexId, sType) => page.evaluate(({ hexId, sType }) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openCreate(hexId);
            window.__selectEngine('MgT2E');
            const pt = document.getElementById('se-primary-type');
            pt.value = sType; pt.dispatchEvent(new Event('change', { bubbles: true }));
            document.getElementById('btn-se-engine-confirm').click();
            window.__btn('Preview');
            window.__btn('Save');
            const st = hexStates.get(hexId).mgtSystem.stars[0];
            return { sType: st.sType, sClass: st.sClass, mass: st.mass, lum: st.lum, diam: st.diam, temp: st.temp };
        }, { hexId, sType });

        const dRes = await runExotic(emptyHexes[2], 'D');
        const bdRes = await runExotic(emptyHexes[3], 'BD');
        assert(dRes.sType === 'D' && dRes.sClass === 'D' && dRes.mass > 0 && dRes.temp >= 4000, 'B.6.4 D primary has white dwarf physics', JSON.stringify(dRes));
        assert(bdRes.sType === 'BD' && bdRes.mass > 0 && bdRes.mass < 0.1 && bdRes.temp < 3000, 'B.6.4 BD primary has brown dwarf physics', JSON.stringify(bdRes));
    }

    console.log(`\nSUMMARY: ${passed} passed, ${failed} failed, ${page.errors.length} page/console errors`);
    if (page.errors.length) console.error('Errors:', page.errors);
    await browser.close();
    process.exit(failed > 0 || page.errors.length > 0 ? 1 : 0);
})();
