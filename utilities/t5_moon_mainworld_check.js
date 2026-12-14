// ---------------------------------------------------------------------------
// T5 EDIT SYSTEM NEW MOON MAINWORLD CHECK (System Editor test plan E.8, v0.21.1; manifest open
// item 2's System Editor hand-check)
//
// On real, unstripped T5 systems whose mainworld is a planet, the user's own steps in Edit
// System: a planet's +Moon, then the new moon's ☆MW, then Save (every other case clicks Preview
// first). Then Edit System again and a plain Save. After each Save:
//   1. exactly one mainworld, the new moon, the last moon of the planet that got +Moon; the old
//      mainworld planet is no longer the mainworld;
//   2. Close or Far (isCloseSatellite a boolean), an orbit letter from that column of Chart 2C
//      (T5_Data.TIDAL_LOCK.CHART_2C), trade code Sa, and Lk exactly when Close (Sean's rulings of
//      2026-11-01: Sa on a satellite mainworld, Lk on every Close satellite);
//   3. the hex follows it: hex name = the moon's name (not empty), t5Data.uwp = its UWP,
//      t5Data's trade codes carry the same Sa / Lk;
//   4. System Details' accordion shows "Orbit: <word> (<its letter>)";
// and the second Save changes nothing: the moon's Close/Far, letter, codes, name and UWP, and
// every other satellite's Close/Far and letter. Across the sample, both Close and Far appear
// (2D, 7- Close).
//
//   node utilities/t5_moon_mainworld_check.js [N=16]
//
// Run from the repo root with the hex-map server up (python -m http.server 8765). ~1 min.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const N = parseInt(process.argv[2] || '16', 10);

(async () => {
    const browser = await chromium.launch();
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined' && typeof T5_World_Engine !== 'undefined');
    await page.evaluate(() => { window.isLoggingEnabled = false; });

    // Fresh T5 systems with a planet mainworld, built the plan's way.
    const hexes = await page.evaluate(N => {
        const out = [];
        for (let q = 1; q <= 32 && out.length < N; q++) for (let r = 1; r <= 40 && out.length < N; r++) {
            const h = String(q).padStart(2, '0') + String(r).padStart(2, '0');
            reseedForHex(h);
            const sys = System_Driver.generateSystem({ edition: 'T5', mode: 'top-down', mainworldUWP: T5_World_Engine.generateT5Mainworld(h), hexId: h });
            if (!sys || !sys.mainworld || sys.mainworld.isMoon) continue;
            const st = { type: 'SYSTEM_PRESENT', t5System: sys, t5Data: sys.mainworld, name: sys.mainworld.name };
            st.t5Socio = T5_Socio_Engine.generateT5Socioeconomics(sys.mainworld, h);
            hexStates.set(h, st);
            out.push(h);
        }
        return out;
    }, N);

    // The saved state of the hex: the mainworld and every satellite.
    const snap = h => page.evaluate(h => {
        const st = hexStates.get(h), sys = st.t5System;
        const sats = [], mws = [];
        sys.stars.forEach((s, si) => (s.orbits || []).forEach(o => {
            const c = o.contents; if (!c) return;
            if (c === sys.mainworld || c.type === 'Mainworld') mws.push({ kind: 'planet', name: c.name });
            (c.satellites || []).forEach((m, i) => {
                const isMw = m === sys.mainworld || m.type === 'Mainworld';
                sats.push({ key: `${si}/${o.orbit}/${i}`, parent: c.name, last: i === c.satellites.length - 1, name: m.name, isMw,
                    close: m.isCloseSatellite, letter: m.orbitLetter, uwp: m.uwp, codes: (m.tradeCodes || []).filter(x => x === 'Sa' || x === 'Lk') });
                if (isMw) mws.push({ kind: 'moon', name: m.name });
            });
        }));
        return { sats, mws, hexName: st.name, t5Uwp: st.t5Data && st.t5Data.uwp,
                 t5Codes: (st.t5Data && st.t5Data.tradeCodes || []).filter(x => x === 'Sa' || x === 'Lk') };
    }, h);
    // System Details' orbit lines ("Orbit: Dee (D)").
    const accordion = h => page.evaluate(h => {
        if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
        openHexEditor(h);
        const lines = document.body.textContent.match(/Orbit: [A-Za-z]+ \([A-Z]\)/g) || [];
        closeHexEditor();
        return lines;
    }, h);
    const editorSave = async () => {
        await page.evaluate(() => [...document.querySelectorAll('#se-editor-panel button')].filter(b => b.textContent.trim() === 'Save' && b.offsetParent).pop().click());
        await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
    };

    const C = await page.evaluate(() => T5_Data.TIDAL_LOCK.CHART_2C.ORBITS);
    const inCol = (close, letter) => Object.values(close ? C.CLOSE : C.FAR).some(r => r.letter === letter);
    const rows = [];
    let k = 0;
    for (const h of hexes) {
        const preview = k % 2 === 1;
        // +Moon on a planet that isn't the mainworld (a different one each case where there are
        // several), then ☆MW on the new moon (the last ☆MW inside that planet's row).
        const step = await page.evaluate(([h, k, preview]) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            if (!panel) return { err: 'editor did not open' };
            const bodies = [...panel.querySelectorAll('details[data-body-id]')].filter(d =>
                [...d.querySelectorAll(':scope > summary button')].some(b => b.title === 'Add moon')
                && ![...d.querySelectorAll(':scope > summary button')].some(b => b.title === 'Remove mainworld flag'));
            if (!bodies.length) return { err: 'no planet to add a moon to' };
            const body = bodies[k % bodies.length], id = body.getAttribute('data-body-id');
            const nameBox = body.querySelector('input[type="text"]'); // the planet's Name box comes before its moons
            const parentName = nameBox ? nameBox.value : null;
            const mwBtns = () => [...panel.querySelectorAll(`details[data-body-id="${id}"] button`)].filter(b => b.title === 'Set moon as mainworld');
            const before = mwBtns().length;
            [...body.querySelectorAll(':scope > summary button')].find(b => b.title === 'Add moon').click();
            const after = mwBtns();
            if (after.length !== before + 1) return { err: `☆MW buttons ${before} -> ${after.length}` };
            after[after.length - 1].click();
            if (preview) [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === 'Preview').click();
            return { parentName, moonsBefore: before };
        }, [h, k, preview]);
        k++;
        if (step.err) {
            rows.push({ h, ok: false, why: [step.err] });
            await page.evaluate(() => { if (document.getElementById('se-editor-panel')) SystemEditor.close(); });
            continue;
        }
        await page.waitForTimeout(300);
        await editorSave();
        const s1 = await snap(h);
        const acc = await accordion(h);
        await page.evaluate(h => { if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close(); SystemEditor.openEdit(h); }, h);
        await page.waitForTimeout(300);
        await editorSave();
        const s2 = await snap(h);

        const why = [];
        const mw = s1.sats.find(s => s.isMw);
        if (s1.mws.length !== 1 || !mw) why.push(`mainworlds ${JSON.stringify(s1.mws)}`);
        else {
            if (mw.parent !== step.parentName || !mw.last) why.push(`mainworld ${mw.name} on ${mw.parent} (last moon: ${mw.last}), want the new last moon of ${step.parentName}`);
            if (typeof mw.close !== 'boolean') why.push(`isCloseSatellite ${mw.close}`);
            else if (!inCol(mw.close, mw.letter)) why.push(`letter ${mw.letter} not in the ${mw.close ? 'Close' : 'Far'} column`);
            if (!mw.codes.includes('Sa')) why.push('no Sa');
            if (mw.codes.includes('Lk') !== (mw.close === true)) why.push(`Lk ${mw.codes.includes('Lk')} but Close ${mw.close}`);
            if (!mw.name || s1.hexName !== mw.name) why.push(`hex name ${JSON.stringify(s1.hexName)}, moon ${JSON.stringify(mw.name)}`);
            if (s1.t5Uwp !== mw.uwp) why.push(`t5Data.uwp ${s1.t5Uwp}, moon ${mw.uwp}`);
            if (JSON.stringify([...s1.t5Codes].sort()) !== JSON.stringify([...mw.codes].sort())) why.push(`t5Data codes ${s1.t5Codes} vs moon ${mw.codes}`);
            if (!acc.some(l => l.endsWith(`(${mw.letter})`))) why.push(`System Details has no "Orbit: … (${mw.letter})" line`);
        }
        const key = s => JSON.stringify(s.sats.map(x => [x.key, x.isMw, x.close, x.letter, x.isMw ? [x.codes, x.name, x.uwp] : null]));
        if (key(s1) !== key(s2) || s1.hexName !== s2.hexName) why.push('second Save changed the satellites or hex name');
        rows.push({ h, ok: !why.length, why, preview, mw, parent: step.parentName, sats: s1.sats.length });
    }

    console.log(`=== E.8: ${rows.length} T5 systems, +Moon -> ☆MW -> Save, then a plain second Save`);
    rows.forEach(r => console.log(`  ${r.ok ? 'ok ' : 'BAD'} ${r.h}${r.preview ? ' (Preview first)' : ''}: `
        + (r.mw ? `${r.mw.name} on ${r.parent}, ${r.mw.close ? 'Close' : 'Far'} ${r.mw.letter}, ${r.mw.codes.join('+')}, ${r.mw.uwp}; ${r.sats} satellites` : '')
        + (r.ok ? '' : `\n      ${r.why.join('; ')}`)));
    const good = rows.filter(r => r.ok), close = good.filter(r => r.mw.close).length;
    console.log(`Close ${close}/${good.length}`);
    console.log(`page/console errors: ${errors.length}${errors.length ? '\n  ' + [...new Set(errors)].slice(0, 6).join('\n  ') : ''}`);
    const ok = rows.length >= N && good.length === rows.length && close > 0 && close < good.length && !errors.length;
    console.log(ok ? 'PASS' : 'FAIL');
    process.exitCode = ok ? 0 : 1;
    await browser.close();
})();
