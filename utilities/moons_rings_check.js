// ---------------------------------------------------------------------------
// MgT2E MOONS & RINGS CHECK (System Editor test plan B.5.1-B.5.6)
//
//   B.5.1  +Moon x3 on a terrestrial world -> Preview -> Preview -> Save -> reopen:
//          3 moons kept in order, never destroyed, positions stay put between Previews.
//   B.5.2  +Moon on a small world until "Hill Sphere Crowded" shows -> kept on Save.
//   B.5.3  Edit a moon's Orbit (pd), Save -> clear it, Preview -> Preview ->
//          typed pd kept; cleared pd re-rolled once and then stays.
//   B.5.4  Delete a moon; delete the moon that is the mainworld -> gone, MW re-elected.
//   B.5.5  +Ring x2, delete one, Save, reopen, Save, reopen -> 1 ring remains,
//          no ring build-up over repeated Saves.
//   B.5.6  Moon seed UWP digits on a new moon -> seeded digits kept.
//
//   node utilities/moons_rings_check.js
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
        window.__openEditorFor = (hexId) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openEdit(hexId);
        };
        window.__allBodyRows = () => {
            const panel = document.getElementById('se-editor-panel');
            return [...panel.querySelectorAll('details[data-body-id]')];
        };
        window.__moonPdInputs = (bodyRow) => {
            return [...bodyRow.querySelectorAll('label')].filter(l => l.textContent.trim() === 'Orbit (⌀):').map(l => l.nextElementSibling);
        };
        window.__moonClearBtns = (bodyRow) => {
            return [...bodyRow.querySelectorAll('label')].filter(l => l.textContent.trim() === 'Orbit (⌀):').map(l => l.parentElement.querySelector('button'));
        };
        window.__moonDelBtns = (bodyRow) => {
            return [...bodyRow.querySelectorAll('button')].filter(b => b.getAttribute('title') === 'Delete moon');
        };
        window.__ringDelBtns = (bodyRow) => {
            return [...bodyRow.querySelectorAll('button')].filter(b => b.getAttribute('title') === 'Delete ring');
        };
    });
}

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
    const page = await openApp(browser);
    await installHelpers(page);

    // Build 48-hex fresh MgT2E pool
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

        let terrestrialHex = null, terrestrialBodyName = null;
        let smallHex = null, smallBodyName = null;
        let moonDeleteHex = null;
        let ringHex = null, ringBodyName = null;
        let seedHex = null, seedBodyName = null;

        for (const h of ids) {
            const sys = hexStates.get(h).mgtSystem;
            const ws = sys.worlds.filter(w => w.type !== 'Empty');
            if (!terrestrialHex) {
                const w = ws.find(x => x.type === 'Terrestrial Planet' && (!x.moons || x.moons.length === 0) && x.size >= 5);
                if (w) { terrestrialHex = h; terrestrialBodyName = w.name; continue; }
            }
            if (!smallHex) {
                const w = ws.find(x => x.type === 'Terrestrial Planet' && x.size <= 3 && (!x.moons || x.moons.length === 0));
                if (w) { smallHex = h; smallBodyName = w.name; continue; }
            }
            if (!moonDeleteHex) {
                const hasMoonHost = ws.some(x => x.moons && x.moons.length >= 2);
                if (hasMoonHost) { moonDeleteHex = h; continue; }
            }
            if (!ringHex) {
                const w = ws.find(x => x.type !== 'Planetoid Belt' && (!x.rings || x.rings.length === 0));
                if (w) { ringHex = h; ringBodyName = w.name; continue; }
            }
            if (!seedHex) {
                const w = ws.find(x => x.type === 'Terrestrial Planet' && (!x.moons || x.moons.length === 0));
                if (w) { seedHex = h; seedBodyName = w.name; continue; }
            }
        }
        return { terrestrialHex, terrestrialBodyName, smallHex, smallBodyName, moonDeleteHex, ringHex, ringBodyName, seedHex, seedBodyName };
    });

    console.log('Pool:', pool);
    let passed = 0, failed = 0;
    const assert = (cond, label, detail) => {
        if (cond) { passed++; console.log(`  PASS: ${label}${detail ? ' — ' + detail : ''}`); }
        else { failed++; console.error(`  FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
    };

    // ── B.5.1: +Moon x3 on terrestrial world, Preview x2, Save, reopen ───────
    console.log('\n[B.5.1] +Moon x3 on terrestrial world');
    {
        const res = await page.evaluate(({ h, name }) => {
            window.__openEditorFor(h);
            const findRow = () => window.__allBodyRows().find(r => r.querySelector('input[type="text"]')?.value === name);
            for (let i = 0; i < 3; i++) {
                const row = findRow();
                window.__btn('+Moon', row.querySelector(':scope > summary'));
            }
            window.__btn('Preview');
            const pds1 = window.__moonPdInputs(findRow()).map(inp => parseFloat(inp.value));
            window.__btn('Preview');
            const pds2 = window.__moonPdInputs(findRow()).map(inp => parseFloat(inp.value));
            window.__btn('Save');

            const savedW = hexStates.get(h).mgtSystem.worlds.find(w => w.name === name);
            const savedMoons = (savedW.moons || []).map(m => ({ name: m.name, pd: m.pd }));

            window.__openEditorFor(h);
            const reopenCount = window.__moonPdInputs(findRow()).length;
            window.__btn('Cancel');
            return { pds1, pds2, savedMoons, reopenCount };
        }, { h: pool.terrestrialHex, name: pool.terrestrialBodyName });

        assert(res.savedMoons.length === 3 && res.reopenCount === 3, 'B.5.1 three moons saved and kept on reopen', JSON.stringify(res.savedMoons));
        assert(JSON.stringify(res.pds1) === JSON.stringify(res.pds2), 'B.5.1 moon positions stay put between Previews', `${JSON.stringify(res.pds1)} vs ${JSON.stringify(res.pds2)}`);
    }

    // ── B.5.2: +Moon on small world until "Hill Sphere Crowded" ──────────────
    console.log('\n[B.5.2] +Moon on small world until Hill Sphere Crowded');
    {
        const res = await page.evaluate(({ h, name }) => {
            window.__openEditorFor(h);
            const findRow = () => window.__allBodyRows().find(r => r.querySelector('input[type="text"]')?.value === name);
            let sawCrowded = false;
            let added = 0;
            for (let i = 0; i < 20; i++) {
                const row = findRow();
                window.__btn('+Moon', row.querySelector(':scope > summary'));
                added++;
                const dlg = document.getElementById('se-warn-dialog');
                if (dlg && dlg.style.display !== 'none' && dlg.textContent.includes('Hill Sphere Crowded')) {
                    sawCrowded = true;
                    const ok = [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === 'OK' || b.textContent.trim() === 'Add Anyway');
                    if (ok) ok.click();
                    break;
                }
            }
            const beforeSaveCount = window.__moonPdInputs(findRow()).length;
            window.__btn('Save');
            const savedW = hexStates.get(h).mgtSystem.worlds.find(w => w.name === name);
            const savedCount = (savedW.moons || []).length;
            return { sawCrowded, added, beforeSaveCount, savedCount };
        }, { h: pool.smallHex, name: pool.smallBodyName });

        assert(res.sawCrowded, 'B.5.2 "Hill Sphere Crowded" dialog shows', `after ${res.added} moons`);
        assert(res.savedCount === res.beforeSaveCount && res.savedCount > 0, 'B.5.2 crowded moon is kept on Save', `${res.savedCount} === ${res.beforeSaveCount}`);
    }

    // ── B.5.3: Edit a moon's pd, Save; clear it, Preview, Preview ────────────
    console.log('\n[B.5.3] Edit moon pd, Save; clear it, Preview x2');
    {
        const res = await page.evaluate(({ h, name }) => {
            window.__openEditorFor(h);
            const findRow = () => window.__allBodyRows().find(r => r.querySelector('input[type="text"]')?.value === name);
            const moonRows = (r) => [...r.querySelectorAll('button[title="Delete moon"]')].map(b => b.closest('div'));
            const targetMoonName = moonRows(findRow())[0].querySelector('input[type="text"]').value;

            const pdInp = window.__moonPdInputs(findRow())[0];
            pdInp.value = '12.34';
            pdInp.dispatchEvent(new Event('change', { bubbles: true }));
            window.__btn('Save');

            const savedMoon = hexStates.get(h).mgtSystem.worlds.find(w => w.name === name).moons.find(m => m.name === targetMoonName);
            const savedPd = savedMoon ? savedMoon.pd : null;

            window.__openEditorFor(h);
            const findMoonIdx = () => moonRows(findRow()).findIndex(div => div.querySelector('input[type="text"]').value === targetMoonName);
            const clearBtn = window.__moonClearBtns(findRow())[findMoonIdx()];
            clearBtn.click();
            window.__btn('Preview');
            const pdAfterClear1 = parseFloat(window.__moonPdInputs(findRow())[findMoonIdx()].value);
            window.__btn('Preview');
            const pdAfterClear2 = parseFloat(window.__moonPdInputs(findRow())[findMoonIdx()].value);
            window.__btn('Save');
            return { targetMoonName, savedPd, pdAfterClear1, pdAfterClear2 };
        }, { h: pool.terrestrialHex, name: pool.terrestrialBodyName });

        assert(Math.abs(res.savedPd - 12.34) < 0.01, 'B.5.3 typed pd kept on Save', `${res.targetMoonName}: ${res.savedPd}`);
        assert(res.pdAfterClear1 !== 12.34 && res.pdAfterClear1 === res.pdAfterClear2, 'B.5.3 cleared pd re-rolled once and then stays', `${res.pdAfterClear1} === ${res.pdAfterClear2}`);
    }

    // ── B.5.4: Delete a moon; delete the moon that is the mainworld ──────────
    console.log('\n[B.5.4] Delete a moon & delete a moon mainworld');
    {
        const res = await page.evaluate((h) => {
            window.__openEditorFor(h);
            const rows = () => window.__allBodyRows();
            const hostRow = rows().find(r => window.__moonDelBtns(r).length >= 2);
            const hostName = hostRow.querySelector('input[type="text"]').value;
            const beforeCount = window.__moonDelBtns(hostRow).length;

            // Delete first moon
            window.__moonDelBtns(hostRow)[0].click();
            // Make second moon (now index 0) the mainworld via ☆MW
            const hostRow2 = rows().find(r => r.querySelector('input[type="text"]').value === hostName);
            const moonMwBtn = [...hostRow2.querySelectorAll('button')].find(b => b.getAttribute('title') === 'Set moon as mainworld');
            if (moonMwBtn) moonMwBtn.click();
            // Delete that mainworld moon
            const hostRow3 = rows().find(r => r.querySelector('input[type="text"]').value === hostName);
            const mwMoonDel = [...hostRow3.querySelectorAll('button')].filter(b => b.getAttribute('title') === 'Delete moon')[0];
            mwMoonDel.click();

            window.__btn('Save');
            const savedHost = hexStates.get(h).mgtSystem.worlds.find(w => w.name === hostName);
            const afterCount = (savedHost.moons || []).length;
            const flat = [];
            for (const w of hexStates.get(h).mgtSystem.worlds) {
                if (w.type === 'Empty') continue;
                flat.push(w);
                if (w.moons) flat.push(...w.moons);
            }
            const mws = flat.filter(b => b.isMainworld || b.type === 'Mainworld');
            return { beforeCount, afterCount, mwCount: mws.length, mwName: mws[0]?.name, hexName: hexStates.get(h).name };
        }, pool.moonDeleteHex);

        assert(res.afterCount === res.beforeCount - 2, 'B.5.4 both deleted moons gone after Save', `${res.beforeCount} -> ${res.afterCount}`);
        assert(res.mwCount === 1 && res.mwName === res.hexName, 'B.5.4 deleting mainworld moon re-elects mainworld', `${res.mwName} === ${res.hexName}`);
    }

    // ── B.5.5: +Ring x2, delete one, Save, reopen, Save, reopen ─────────────
    console.log('\n[B.5.5] +Ring x2, delete one, Save twice');
    {
        const res = await page.evaluate(({ h, name }) => {
            window.__openEditorFor(h);
            const findRow = () => window.__allBodyRows().find(r => r.querySelector('input[type="text"]')?.value === name);
            window.__btn('+Ring', findRow().querySelector(':scope > summary'));
            window.__btn('+Ring', findRow().querySelector(':scope > summary'));
            const twoCount = window.__ringDelBtns(findRow()).length;
            window.__ringDelBtns(findRow())[0].click();
            const oneCount = window.__ringDelBtns(findRow()).length;
            window.__btn('Save');
            const saved1 = (hexStates.get(h).mgtSystem.worlds.find(w => w.name === name).rings || []).length;

            window.__openEditorFor(h);
            const reopen1 = window.__ringDelBtns(findRow()).length;
            window.__btn('Save');
            const saved2 = (hexStates.get(h).mgtSystem.worlds.find(w => w.name === name).rings || []).length;

            window.__openEditorFor(h);
            const reopen2 = window.__ringDelBtns(findRow()).length;
            window.__btn('Cancel');
            return { twoCount, oneCount, saved1, reopen1, saved2, reopen2 };
        }, { h: pool.ringHex, name: pool.ringBodyName });

        assert(res.twoCount === 2 && res.oneCount === 1 && res.saved1 === 1 && res.reopen1 === 1 && res.saved2 === 1 && res.reopen2 === 1,
            'B.5.5 one ring remains with zero build-up over repeated Saves', JSON.stringify(res));
    }

    // ── B.5.6: Moon seed UWP digits on a new moon ────────────────────────────
    console.log('\n[B.5.6] Moon seed UWP digits');
    {
        const res = await page.evaluate(({ h, name }) => {
            window.__openEditorFor(h);
            const findRow = () => window.__allBodyRows().find(r => r.querySelector('input[type="text"]')?.value === name);
            window.__btn('+Moon', findRow().querySelector(':scope > summary'));
            const row = findRow();
            const setDigit = (lblText, val) => {
                const sp = [...row.querySelectorAll('span')].find(s => s.textContent.trim() === lblText && s.nextElementSibling?.tagName === 'INPUT');
                if (!sp) throw new Error('Missing moon seed label: ' + lblText);
                const inp = sp.nextElementSibling;
                inp.value = val;
                inp.dispatchEvent(new Event('change', { bubbles: true }));
            };
            setDigit('S', '2');
            setDigit('A', '3');
            setDigit('P', '4');
            window.__btn('Save');
            const savedW = hexStates.get(h).mgtSystem.worlds.find(w => w.name === name);
            const uwp = savedW.moons && savedW.moons[0] ? savedW.moons[0].uwp : null;
            return { uwp };
        }, { h: pool.seedHex, name: pool.seedBodyName });

        const uwp = res.uwp || '';
        assert(uwp[1] === '2' && uwp[2] === '3' && uwp[4] === '4', 'B.5.6 moon saved UWP keeps seeded S=2 A=3 P=4', uwp);
    }

    console.log(`\nSUMMARY: ${passed} passed, ${failed} failed, ${page.errors.length} page/console errors`);
    if (page.errors.length) console.error('Errors:', page.errors);
    await browser.close();
    process.exit(failed > 0 || page.errors.length > 0 ? 1 : 0);
})();
