// ---------------------------------------------------------------------------
// MgT2E EDIT SYSTEM DELETE-STAR CHECK (System Editor test plan B.2.5, v0.21.1)
//
// Deletes a star other than the primary with its real "Del★" button and the "Delete Star?"
// dialog, then Saves. Scenarios:
//   bodies  fresh: a star with worlds of its own (and no companion of its own)
//   sub     fresh: a star with a companion of its own (Close/Near/Far + sub-Companion)
//   mw      fresh: a star with a world that is not a gas giant; first that world is made the
//           mainworld with its own "☆MW" button and Saved, then the star is deleted
//           (generation never puts the mainworld on a secondary star: 0 in 2,560 hexes)
//   legacy  the v0.13.3 save (sectors/solo_6_2026_05_31.json): its companions have no orbitId
//           and its worlds no parentStarIdx, so they own no worlds
// Checks:
//   1. the dialog names the star's worlds: "and N orbiting bodies", N = its worlds plus its
//      companion's (Empty slots are not bodies), "(and its companion)" when it has one;
//   2. after Save the star and its companion are gone and every other star is as it was;
//      their worlds are gone and every other world is still there at the same AU (not Orbit #:
//      an old save keeps each world's AU in `orbitId`, which the editor converts to a real
//      Orbit # once the body is generated again; Sean, 2026-12-12, "convert it");
//   3. the mainworld: unchanged when it was elsewhere; when it was on the star, a new one is
//      elected from the surviving worlds and moons, and the hex name, mgt2eData.name and the
//      system's mainworld all carry its name;
//   4. no page or console errors (suspect A.7).
//
//   [SCEN=bodies,sub,mw,legacy] node utilities/delete_star_check.js [N=8]
//
// Run from the repo root with the hex-map server up (python -m http.server 8765). ~2 min.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const OLD_SAVE = path.join(REPO, 'sectors', 'solo_6_2026_05_31.json');
const N = parseInt(process.argv[2] || '8', 10);
const RUN = (process.env.SCEN || 'bodies,sub,mw,legacy').split(',');

async function openApp(browser) {
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined'
        && typeof runMgT2EMacro === 'function');
    await page.evaluate(() => {
        window.isLoggingEnabled = false;
        // The tree element of the star at index i, by its label (the summary's first span is the
        // ≡ drag handle; the label is a later one).
        window.__starEl = (h, i) => {
            const st = hexStates.get(h).mgtSystem.stars[i];
            const want = `⊙ ${st.role}: ${st.sType}${st.subType}${st.sClass}`;
            const all = [...document.querySelectorAll('#se-editor-panel details[data-star-id]')].filter(e =>
                [...e.querySelectorAll(':scope > summary span')].some(sp => sp.textContent.startsWith(want)));
            return all.length === 1 ? all[0] : null;   // ambiguous label: skip the hex
        };
        window.__save = () => [...document.querySelectorAll('#se-editor-panel button')].find(b => b.textContent.trim() === 'Save').click();
    });
    return page;
}

// Fresh hexes from the macro; pick(stars, worlds) returns the star index to delete or -1.
async function freshHexes(page, pickSrc) {
    return page.evaluate(async ({ N, pickSrc }) => {
        const pick = eval(pickSrc);
        const ids = [];
        for (const seed of ['TravellerMagnus', 'StarCheckA', 'StarCheckB']) {
            setRandomSeed(seed);
            for (let r = 0; r < 40 && ids.length < N; r++) for (let q = 0; q < 32 && ids.length < N; q++) {
                const h = getHexId(q, r);
                if (ids.some(x => x.h === h)) continue;
                const s = generateMgT2ESystemTopDown(h);
                if (pick(s.stars, s.worlds) > 0) ids.push({ seed, h });
            }
            if (ids.length >= N) break;
        }
        hexStates.clear();
        window.confirm = () => true;
        for (const seed of [...new Set(ids.map(x => x.seed))]) {
            setRandomSeed(seed);
            selectedHexes.clear();
            const hs = ids.filter(x => x.seed === seed).map(x => x.h);
            hs.forEach(h => { hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h); });
            await runMgT2EMacro(true);
            await new Promise(res => { const t = setInterval(() => { if (hs.every(h => hexStates.get(h) && hexStates.get(h).mgtSystem)) { clearInterval(t); res(); } }, 100); });
        }
        selectedHexes.clear();
        // Re-pick on the built systems (the macro adds socio, not stars or worlds).
        return ids.map(x => x.h).map(h => ({ h, i: pick(hexStates.get(h).mgtSystem.stars, hexStates.get(h).mgtSystem.worlds) })).filter(x => x.i > 0);
    }, { N, pickSrc });
}

const PICKS = {
    // A star with worlds and no companion of its own.
    bodies: (stars, worlds) => stars.findIndex((s, i) => i > 0 && (worlds || []).some(w => w.parentStarIdx === i && w.type !== 'Empty')
        && !stars.some(c => c.parentStarIdx === i && c.separation === 'Companion')),
    // A star with a companion of its own.
    sub: (stars) => stars.findIndex((s, i) => i > 0 && s.separation !== 'Companion' && stars.some(c => c.parentStarIdx === i && c.separation === 'Companion')),
    // A star with a world that is not a gas giant (to make it the mainworld).
    mw: (stars, worlds) => stars.findIndex((s, i) => i > 0 && (worlds || []).some(w => w.parentStarIdx === i && w.type !== 'Empty' && w.type !== 'Gas Giant' && w.name)),
};

async function deleteAndCheck(page, targets, scen) {
    const rows = [];
    for (const { h, i } of targets) {
        const row = { h, i, scen };
        // mw: make one of the star's worlds the mainworld first, and Save.
        if (scen === 'mw') {
            const pre = await page.evaluate(([h, i]) => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                const s = hexStates.get(h).mgtSystem;
                const w = s.worlds.find(x => x.parentStarIdx === i && x.type !== 'Empty' && x.type !== 'Gas Giant' && x.name);
                SystemEditor.openEdit(h);
                const el = [...document.querySelectorAll('#se-editor-panel details[data-body-id]')].find(d =>
                    (d.querySelector(':scope > summary') || {}).textContent.includes(w.name));
                const btn = el && [...el.querySelectorAll(':scope > summary button')].find(b => b.textContent.trim() === '☆MW');
                if (!btn) { return { set: false, world: w.name }; }
                btn.click();
                return { set: true, world: w.name };
            }, [h, i]);
            if (pre.set) {
                await page.waitForTimeout(300);
                await page.evaluate(() => window.__save());
                await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
                await page.waitForTimeout(300);
            } else {
                await page.evaluate(() => SystemEditor.close());
            }
            row.mwSet = pre.set && await page.evaluate(([h, n]) => hexStates.get(h).mgtSystem.mainworld && hexStates.get(h).mgtSystem.mainworld.name === n, [h, pre.world]);
            row.mwWorld = pre.world;
        }
        const del = await page.evaluate(([h, i]) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            const st = hexStates.get(h);
            const s = st.mgtSystem;
            const subs = s.stars.map((x, k) => k).filter(k => k > 0 && s.stars[k].parentStarIdx === i && s.stars[k].separation === 'Companion');
            const gone = new Set([i, ...subs]);
            const named = w => w.type !== 'Empty';
            window.__b = {
                stars: s.stars.map(x => JSON.stringify([x.name, x.sType, x.subType, x.sClass, x.mass, x.lum, x.role || x.separation])),
                gone: [...gone],
                goneWorlds: (s.worlds || []).filter(w => named(w) && gone.has(w.parentStarIdx)).map(w => w.name),
                keptWorlds: Object.fromEntries((s.worlds || []).filter(w => named(w) && w.name && !gone.has(w.parentStarIdx)).map(w => [w.name, w.au != null ? w.au : w.orbitId])),
                mw: s.mainworld && s.mainworld.name,
            };
            const expectBodies = (s.worlds || []).filter(w => named(w) && gone.has(w.parentStarIdx)).length;
            SystemEditor.openEdit(h);
            const el = window.__starEl(h, i);
            if (!el) { SystemEditor.close(); return { found: false }; }
            const btn = [...el.querySelectorAll(':scope > summary button')].find(b => b.textContent.trim() === 'Del★');
            btn.click();
            const msg = document.getElementById('se-warn-message').textContent;
            const yes = [...document.querySelectorAll('#se-warn-buttons button')].find(b => b.textContent === 'Delete Star');
            if (yes) yes.click();
            return { found: true, msg, expectBodies, subs: subs.length, clicked: !!yes };
        }, [h, i]);
        Object.assign(row, del);
        if (!del.found) { row.ok = null; rows.push(row); continue; }
        await page.waitForTimeout(300);
        await page.evaluate(() => window.__save());
        await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        Object.assign(row, await page.evaluate(h => {
            const st = hexStates.get(h);
            const s = st.mgtSystem;
            const B = window.__b;
            const keptStars = B.stars.filter((x, k) => !B.gone.includes(k));
            const after = s.stars.map(x => JSON.stringify([x.name, x.sType, x.subType, x.sClass, x.mass, x.lum, x.role || x.separation]));
            const names = new Set();
            (s.worlds || []).forEach(w => { if (w.name) names.add(w.name); (w.moons || []).forEach(m => m.name && names.add(m.name)); });
            const byName = Object.fromEntries((s.worlds || []).filter(w => w.name).map(w => [w.name, w.au != null ? w.au : w.orbitId]));
            const mwName = s.mainworld && s.mainworld.name;
            return {
                starsOk: JSON.stringify(after) === JSON.stringify(keptStars),
                starsInfo: `${B.stars.length} -> ${s.stars.length}`,
                goneStill: B.goneWorlds.filter(n => n && names.has(n)),
                keptMissing: Object.keys(B.keptWorlds).filter(n => !(n in byName)),
                keptMoved: Object.keys(B.keptWorlds).filter(n => n in byName && Math.abs(byName[n] - B.keptWorlds[n]) > 1e-9).map(n => `${n} ${B.keptWorlds[n]} -> ${byName[n]}`),
                goneCount: B.goneWorlds.length,
                mwBefore: B.mw, mwAfter: mwName,
                mwWasGone: B.goneWorlds.includes(B.mw),
                mwInSystem: !!mwName && names.has(mwName),
                hexName: st.name, dataName: st.mgt2eData && st.mgt2eData.name,
            };
        }, h));
        const wantMsg = (del.subs ? ' (and its companion)' : '') + (del.expectBodies ? ` and ${del.expectBodies} orbiting ${del.expectBodies !== 1 ? 'bodies' : 'body'}` : '');
        row.msgOk = del.msg === `This star${wantMsg} will be permanently removed.`;
        const mwOk = row.mwWasGone
            ? (row.mwAfter && row.mwAfter !== row.mwBefore && row.mwInSystem && row.hexName === row.mwAfter && row.dataName === row.mwAfter)
            : row.mwAfter === row.mwBefore;
        row.ok = del.clicked && row.msgOk && row.starsOk && !row.goneStill.length && !row.keptMissing.length && !row.keptMoved.length
            && mwOk && (scen !== 'mw' || (row.mwSet && row.mwWasGone));
        rows.push(row);
    }
    return rows;
}

function report(label, rows) {
    const done = rows.filter(r => r.ok !== null);
    const bad = done.filter(r => !r.ok);
    console.log(`\n=== ${label}: ${done.length} stars deleted (${rows.length - done.length} skipped: label not unique); correct on ${done.length - bad.length}/${done.length}`);
    rows.forEach(r => {
        if (r.ok === null) { console.log(`  --  ${r.h}: star ${r.i} skipped (label not unique)`); return; }
        console.log(`  ${r.ok ? 'ok ' : 'BAD'} ${r.h}: star ${r.i}, dialog "${r.msg}"${r.msgOk ? '' : ` (WANTED ${r.expectBodies} bodies, ${r.subs} companion)`}, `
            + `stars ${r.starsInfo}${r.starsOk ? '' : ' OTHER STARS CHANGED'}, ${r.goneCount} worlds gone`
            + `${r.goneStill.length ? ', STILL THERE ' + r.goneStill.join(', ') : ''}${r.keptMissing.length ? ', LOST ' + r.keptMissing.join(', ') : ''}`
            + `${r.keptMoved.length ? ', MOVED ' + r.keptMoved.join(', ') : ''}, `
            + (r.scen === 'mw' ? `mainworld set to ${r.mwWorld} ${r.mwSet ? 'ok' : 'FAILED'}, ` : '')
            + `mainworld ${r.mwBefore} -> ${r.mwAfter}${r.mwWasGone ? ` (re-elected; hex name ${r.hexName}, mgt2eData ${r.dataName}, in system ${r.mwInSystem})` : ''}`);
    });
    return bad.length + (done.length ? 0 : 1);
}

(async () => {
    const browser = await chromium.launch();
    let bad = 0;
    const errors = [];
    for (const scen of RUN) {
        const page = await openApp(browser);
        let targets;
        if (scen === 'legacy') {
            await page.setInputFiles('#file-load-map', OLD_SAVE);
            await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
            await page.waitForTimeout(4000);
            targets = await page.evaluate(N => [...hexStates.keys()].sort().filter(h => {
                const s = hexStates.get(h); return s && s.mgtSystem && s.mgtSystem.stars && s.mgtSystem.stars.length > 1 && SystemEditor.canEdit(h);
            }).slice(0, N).map(h => ({ h, i: hexStates.get(h).mgtSystem.stars.length - 1 })), N);
        } else {
            targets = await freshHexes(page, PICKS[scen].toString());
        }
        bad += report(scen, await deleteAndCheck(page, targets, scen));
        errors.push(...page.errors);
        await page.context().close();
    }
    console.log(`\npage/console errors: ${errors.length}${errors.length ? '\n  ' + [...new Set(errors)].slice(0, 8).join('\n  ') : ''}`);
    const ok = bad === 0 && errors.length === 0;
    console.log(ok ? 'PASS' : 'FAIL');
    process.exitCode = ok ? 0 : 1;
    await browser.close();
})();
