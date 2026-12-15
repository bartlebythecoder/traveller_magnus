// ---------------------------------------------------------------------------
// MgT2E ZERO-EDIT EDIT SYSTEM SAVE CHECK (System Editor test plan B.1.2, v0.21.1)
//
// Opening an MgT2E system in Edit System, clicking Preview and then Save with no edits must
// change nothing (manifest §0.2). With MODE=discard (B.1.3) it renames a world and then
// cancels with Discard instead, which must restore the hex exactly. For every hex: deep-copy the hex state, open the editor
// (SystemEditor.openEdit), click the real Preview and Save buttons, deep-diff the hex state
// before and after. Bodies and stars in lists are matched by name where they have one (a
// body is identified by its name, never its index or orbitId).
//
// Sources: N_FRESH fresh hexes built by the real MgT2E macro (runMgT2EMacro), and N_OLD
// MgT2E hexes from the v0.13.3 save (sectors/solo_6_2026_05_31.json).
//
//   node utilities/zero_edit_save_check.js [N_FRESH=20] [N_OLD=12]
//
// Prints the systems that changed and every field path that changed (list positions folded
// to [*]), with counts and examples. Exit code 0 when no system changed. Run from the repo
// root with the hex-map server up (python -m http.server 8765). About a minute.
// Set DUMP=<file.json> to write every hex's full diff list and a few before/after values.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const OLD_SAVE = path.join(REPO, 'sectors', 'solo_6_2026_05_31.json');
const N_FRESH = parseInt(process.argv[2] || '20', 10);
const N_OLD = parseInt(process.argv[3] || '12', 10);
// MODE=discard (test plan B.1.3): rename a world, then Cancel -> Discard instead of Preview + Save.
// MODE=preview-close (B.1.4): Preview with no edit, then Cancel -> Discard.
// MODE=rename-mw (B.1.6): rename the mainworld, Save, check hex name, mgt2eData, map label, System Details.
// MODE=rename-save: rename a world that isn't the mainworld and Save; only its name may change.
// MODE=save-twice (B.1.5): a first zero-edit Save, then the diffed one (a second Save must change nothing).
const MODE = process.env.MODE || 'save';

async function openApp(browser) {
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined'
        && typeof runMgT2EMacro === 'function');   // top-level consts are not on window
    await page.evaluate(() => { window.isLoggingEnabled = false; });
    return page;
}

// Runs the zero-edit round trip on each hex and returns { hexId, stars, opened, diffs[] }.
async function roundTrip(page, hexIds) {
    const out = [];
    for (const hexId of hexIds) {
        const click = label => page.evaluate(l => {
            const b = [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === l);
            if (!b) throw new Error('no ' + l + ' button');
            b.click();
        }, label);
        if (MODE === 'save-twice') {
            // B.1.5: a first zero-edit Save (not diffed); the round trip below is the second.
            const ok = await page.evaluate(h => {
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                SystemEditor.openEdit(h);
                return !!document.getElementById('se-editor-panel');
            }, hexId);
            if (ok) {
                await click('Preview');
                await page.waitForTimeout(300);
                await click('Save');
                await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
                await page.waitForTimeout(300);
            }
        }
        const before = await page.evaluate(({ h, carry }) => {
            window.__rnCarry = carry; window.__rn = null;
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            const s = hexStates.get(h);
            window.__before = JSON.parse(JSON.stringify(s));
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            return { opened: !!panel, stars: (s.mgtSystem && s.mgtSystem.stars || []).length };
        }, { h: hexId, carry: MODE === 'rename-mw' || MODE === 'rename-save' });
        if (!before.opened) { out.push({ hexId, ...before, diffs: [] }); continue; }
        let extra = {};
        if (MODE === 'discard' || MODE === 'preview-close' || MODE === 'rename-save') {
            // B.1.3: rename the first named body that isn't the mainworld (its change handler
            // previews, which writes the renamed system into hexStates), then Cancel -> Discard.
            // B.1.4 (preview-close): no edit, just Preview, then Cancel -> Discard.
            if (MODE === 'preview-close') {
                await click('Preview');
                extra = { renamed: '(preview only)', previewWroteState: true };
            } else extra = await page.evaluate(h => {
                const mwName = (hexStates.get(h).mgtSystem.mainworld || {}).name;
                const inp = [...document.querySelectorAll('#se-editor-panel label')]
                    .filter(l => l.textContent === 'Name:').map(l => l.nextElementSibling)
                    .find(i => i && i.tagName === 'INPUT' && i.value && i.value !== mwName);
                if (!inp) return { renamed: null };
                const from = inp.value;
                window.__rn = { from, to: from + ' Renamed' };
                inp.value = from + ' Renamed';
                inp.dispatchEvent(new Event('change'));
                const inState = JSON.stringify(hexStates.get(h)).includes(from + ' Renamed');
                return { renamed: from, previewWroteState: inState };
            }, hexId);
            await page.waitForTimeout(300);
            if (MODE === 'rename-save') {
                await click('Save');
                await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
                await page.waitForTimeout(300);
                extra.kept = await page.evaluate(({ h, nm }) => JSON.stringify(hexStates.get(h).mgtSystem.worlds).includes(JSON.stringify(nm)), { h: hexId, nm: extra.renamed + ' Renamed' });
                extra.discardAsked = true; extra.viewerOpen = true;
            } else {
            await click('Cancel');
            await page.waitForTimeout(150);
            extra.discardAsked = await page.evaluate(() => {
                const dlg = document.getElementById('se-warn-dialog');
                const b = dlg && dlg.style.display !== 'none' && [...dlg.querySelectorAll('button')].find(x => x.textContent.trim() === 'Discard');
                if (b) b.click();
                return !!b;
            });
            await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
            await page.waitForTimeout(300);   // the viewer reopens 80 ms after a discard
            extra.viewerOpen = await page.evaluate(() => typeof SystemViewer !== 'undefined' && SystemViewer.isOpen());
            }
        } else if (MODE === 'rename-mw') {
            // B.1.6: rename the mainworld through its own name box (a body's Name box, or a moon
            // row's box for a moon mainworld), Save, then read every place the name shows.
            extra = await page.evaluate(h => {
                const old = hexStates.get(h).mgtSystem.mainworld.name;
                const inp = [...document.querySelectorAll('#se-editor-panel input[type=text]')].find(i => i.value === old);
                if (!inp) return { oldName: old, renamed: false };
                inp.value = old + ' Prime';
                inp.dispatchEvent(new Event('change'));
                window.__rn = { from: old, to: old + ' Prime' };
                return { oldName: old, newName: old + ' Prime', renamed: true, viaMoonRow: inp.placeholder === '★ Mainworld Moon' };
            }, hexId);
            await page.waitForTimeout(300);
            await click('Save');
            await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
            await page.waitForTimeout(300);
            Object.assign(extra, await page.evaluate(({ h, nm }) => {
                const s = hexStates.get(h);
                const ms = s.mgtSystem;
                let tree = null;
                const go = l => (l || []).forEach(w => { if (w && w.name === nm) tree = tree || w; go(w && w.moons); });
                go(ms.worlds);
                const label = (s.rttData || s.t5Data || s.mgt2eData || s.ctData || {}).name;   // renderer.js:813
                if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
                openHexEditor(h);
                const details = document.getElementById('edit-name').value;
                const accText = (document.getElementById('editor-mgt-system-root') || {}).textContent || '';
                const cancel = [...document.querySelectorAll('#hex-editor button')].find(b => b.textContent.trim() === 'Cancel' && b.offsetParent);
                if (cancel) cancel.click();
                return { got: { hexName: s.name, mgt2eData: s.mgt2eData && s.mgt2eData.name, sysMainworld: ms.mainworld && ms.mainworld.name,
                    treeIsMainworld: !!(tree && (tree.isMainworld || tree.type === 'Mainworld' || tree.isLunarMainworld)), mapLabel: label,
                    detailsName: details, accordionHasName: accText.includes(nm), isMoon: !!(tree && tree.isMoon) } };
            }, { h: hexId, nm: extra.newName }));
            const g = extra.got || {};
            extra.ok = extra.renamed && [g.hexName, g.mgt2eData, g.sysMainworld, g.mapLabel, g.detailsName].every(v => v === extra.newName)
                && g.treeIsMainworld;   // the accordions never print the mainworld's name (System Name box only): info only
        } else {
            await click('Preview');
            await page.waitForTimeout(300);
            await click('Save');
            await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
            await page.waitForTimeout(200);
        }
        const diffs = await page.evaluate(h => {
            const after = JSON.parse(JSON.stringify(hexStates.get(h)));
            const diffs = [];
            const keyOf = (x, i) => (x && typeof x === 'object' && typeof x.name === 'string' && x.name) ? x.name : '#' + i;
            const walk = (a, b, p) => {
                if (a === b) return;
                if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
                    if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9) return;
                    diffs.push({ path: p, from: a, to: b }); return;
                }
                if (Array.isArray(a) !== Array.isArray(b)) { diffs.push({ path: p, from: '[shape]', to: '[shape]' }); return; }
                if (Array.isArray(a)) {
                    // Nameless Empty orbit slots: counted, then set aside, so a dropped one doesn't
                    // shift every named body after it into a false difference.
                    const isGap = x => x && typeof x === 'object' && x.type === 'Empty' && !x.name;
                    const ga = a.filter(isGap).length, gb = b.filter(isGap).length;
                    if (ga || gb) {
                        if (ga !== gb) diffs.push({ path: p + '{Empty slots}', from: ga, to: gb });
                        a = a.filter(x => !isGap(x)); b = b.filter(x => !isGap(x));
                    }
                    const named = arr => arr.every(x => x && typeof x === 'object' && typeof x.name === 'string' && x.name)
                        && new Set(arr.map(x => x.name)).size === arr.length;
                    if (named(a) && named(b)) {
                        const mb = new Map(b.map(x => [x.name, x]));
                        a.forEach(x => { if (mb.has(x.name)) walk(x, mb.get(x.name), `${p}[${x.name}]`); else diffs.push({ path: `${p}[${x.name}]`, from: 'present', to: 'MISSING' }); });
                        const ma = new Set(a.map(x => x.name));
                        b.forEach(x => { if (!ma.has(x.name)) diffs.push({ path: `${p}[${x.name}]`, from: 'absent', to: 'ADDED' }); });
                        return;
                    }
                    if (a.length !== b.length) diffs.push({ path: p + '.length', from: a.length, to: b.length });
                    for (let i = 0; i < Math.min(a.length, b.length); i++) walk(a[i], b[i], `${p}[${keyOf(a[i], i)}]`);
                    return;
                }
                const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
                keys.forEach(k => {
                    if (!(k in b)) diffs.push({ path: `${p}.${k}`, from: JSON.stringify(a[k]).slice(0, 60), to: 'DROPPED' });
                    else if (!(k in a)) diffs.push({ path: `${p}.${k}`, from: 'absent', to: JSON.stringify(b[k]).slice(0, 60) });
                    else walk(a[k], b[k], `${p}.${k}`);
                });
            };
            // rename-mw: carry the rename into the before-copy (exact string values only), so the
            // renamed world is compared field by field rather than as one missing + one added.
            if (window.__rn && window.__rnCarry) {
                const fix = o => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { if (o[k] === window.__rn.from) o[k] = window.__rn.to; else fix(o[k]); } };
                fix(window.__before); window.__rn = null;
            }
            walk(window.__before, after, '');
            const find = (sys, nm) => { let hit = null; const go = l => (l || []).forEach(w => { if (w && w.name === nm && !hit) hit = w; go(w && w.moons); }); go(sys && sys.worlds); return hit; };
            const peek = s => { const ms = s.mgtSystem || {}; const mw = ms.mainworld || {}; const t = find(ms, mw.name) || {};
                return { hexUwp: s.mgt2eData && s.mgt2eData.uwp, sysMwUwp: mw.uwp, treeMwUwp: t.uwp, mwName: mw.name, mwIsTreeObj: !!(ms.mainworld && find(ms, mw.name) && JSON.stringify(t) === JSON.stringify(mw)), mwIsMoon: !!mw.isMoon, t5Uwp: s.t5Data && s.t5Data.uwp };
            };
            return { diffs, peekBefore: peek(window.__before), peekAfter: peek(after) };
        }, hexId);
        out.push({ hexId, ...before, ...extra, ...diffs });
    }
    return out;
}

// Differences a Save is known to make (bookkeeping, rulings, stale-copy refresh); what is left
// is a change to the system tree itself. Used by the rename modes: a rename may change nothing else.
const KNOWN = /\._id$|_manualFields|keepDistAU|specKey|decimal|auditResult|^\.(aow|rtt|t5|ct|mgt)(System|Data|Physical|Socio)$|^\.rttData$|^\.mgtSystem\.(hexId|totalWorlds|terrestrialPlanets|hzco)$|^\.mgtSystem\.stars|^\.mgtSystem\.mainworld\.|^\.(mgt2eData|mgtSocio)\.|^\.name$|Empty slots/;
const treeChanges = r => r.diffs.filter(x => !KNOWN.test(x.path));

function report(label, rows) {
    const changed = rows.filter(r => r.diffs.length);
    const notOpened = rows.filter(r => !r.opened);
    console.log(`\n=== ${label}: ${rows.length} hexes, ${rows.filter(r => r.stars > 1).length} with companions; ` +
        `changed ${changed.length}; editor did not open on ${notOpened.length}${notOpened.length ? ' (' + notOpened.map(r => r.hexId).join(', ') + ')' : ''}`);
    const fields = new Map();
    rows.forEach(r => r.diffs.forEach(d => {
        const f = d.path.replace(/\[[^\]]*\]/g, '[*]');
        if (!fields.has(f)) fields.set(f, { hexes: new Set(), n: 0, ex: d, exHex: r.hexId });
        const e = fields.get(f); e.hexes.add(r.hexId); e.n++;
    }));
    [...fields.entries()].sort((a, b) => b[1].hexes.size - a[1].hexes.size).forEach(([f, e]) =>
        console.log(`  ${String(e.hexes.size).padStart(3)} hexes ${String(e.n).padStart(4)}x  ${f}   e.g. ${e.exHex} ${e.ex.path}: ${JSON.stringify(e.ex.from)} -> ${JSON.stringify(e.ex.to)}`));
    changed.forEach(r => console.log(`  ${r.hexId} (${r.stars} star${r.stars > 1 ? 's' : ''}): ${r.diffs.length} differences`));
    if (MODE === 'rename-mw') {
        const bad = rows.filter(r => !r.ok || treeChanges(r).length);
        console.log(`  rename-mw: tree changed beyond the rename on ${rows.filter(r => treeChanges(r).length).length}/${rows.length}`
            + rows.filter(r => treeChanges(r).length).slice(0, 3).map(r => ` | ${r.hexId} e.g. ${treeChanges(r)[0].path}`).join(''));
        console.log(`  rename-mw: renamed ${rows.filter(r => r.renamed).length}/${rows.length} (${rows.filter(r => r.got && r.got.isMoon).length} moon mainworlds, ${rows.filter(r => r.viaMoonRow).length} via a moon row); `
            + `new name everywhere on ${rows.filter(r => r.ok).length}/${rows.length}; clean on ${rows.length - bad.length}/${rows.length}`);
        bad.forEach(r => console.log(`    ${r.hexId} ${JSON.stringify(r.oldName)} -> ${JSON.stringify(r.newName)}: ${JSON.stringify(r.got)}`));
        return bad.length;
    }
    if (MODE === 'rename-save') {
        console.log(`  rename-save: renamed ${rows.filter(r => r.renamed).length}/${rows.length}, new name saved on ${rows.filter(r => r.kept).length}, `
            + `tree changed beyond the rename on ${rows.filter(r => treeChanges(r).length).length}`);
        return rows.filter(r => !r.renamed || !r.kept || treeChanges(r).length).length;
    }
    if (MODE === 'discard' || MODE === 'preview-close') {
        const bad = rows.filter(r => !r.renamed || !r.previewWroteState || !r.discardAsked || !r.viewerOpen);
        const edit = MODE === 'preview-close' ? `Preview with no edit ${rows.length}`
            : `renamed ${rows.filter(r => r.renamed).length}/${rows.length}, preview wrote the rename into the hex ${rows.filter(r => r.previewWroteState).length}`;
        console.log(`  ${MODE}: ${edit}, `
            + `"Discard Changes?" asked ${rows.filter(r => r.discardAsked).length}, orrery open after ${rows.filter(r => r.viewerOpen).length}`
            + (bad.length ? `; NOT CLEAN: ${bad.map(r => r.hexId).join(', ')}` : ''));
        return changed.length + bad.length;
    }
    return changed.length;
}

(async () => {
    const browser = await chromium.launch();
    let total = 0;

    // Fresh hexes, built by the real MgT2E macro.
    const page = await openApp(browser);
    const fresh = await page.evaluate(async N => {
        setRandomSeed('TravellerMagnus');
        hexStates.clear(); selectedHexes.clear();
        const ids = [];
        for (let i = 0; i < N; i++) { const h = getHexId(1 + (i % 5) * 3, 1 + Math.floor(i / 5) * 4); ids.push(h); hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h); }
        window.confirm = () => true;
        await runMgT2EMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h) && hexStates.get(h).mgtSystem)) { clearInterval(t); r(); } }, 100); });
        selectedHexes.clear();
        return ids;
    }, N_FRESH);
    const freshRows = await roundTrip(page, fresh);
    total += report('Fresh (MgT2E macro)', freshRows);
    const freshErrors = page.errors.slice();
    await page.context().close();

    // Hexes from the v0.13.3 save: every MgT2E system, the ones with companions first, spread out.
    const page2 = await openApp(browser);
    await page2.setInputFiles('#file-load-map', OLD_SAVE);
    await page2.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page2.waitForTimeout(4000);
    const old = await page2.evaluate(N => {
        const all = [...hexStates.keys()].filter(h => { const s = hexStates.get(h); return s && s.mgtSystem && SystemEditor.canEdit(h); }).sort();
        const multi = all.filter(h => hexStates.get(h).mgtSystem.stars.length > 1);
        const single = all.filter(h => hexStates.get(h).mgtSystem.stars.length <= 1);
        const pick = (arr, n) => Array.from({ length: Math.min(n, arr.length) }, (_, i) => arr[Math.floor(i * arr.length / Math.min(n, arr.length))]);
        return [...pick(multi, Math.ceil(N / 2)), ...pick(single, Math.floor(N / 2))];
    }, N_OLD);
    const oldRows = await roundTrip(page2, old);
    total += report('v0.13.3 save', oldRows);
    if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify({ fresh: freshRows, old: oldRows }));
    const errors = [...freshErrors, ...page2.errors];
    console.log(`\npage/console errors: ${errors.length}${errors.length ? '\n  ' + [...new Set(errors)].slice(0, 8).join('\n  ') : ''}`);
    console.log(total === 0 && errors.length === 0 ? 'PASS' : `CHANGED: ${total} systems`);
    process.exitCode = total === 0 && errors.length === 0 ? 0 : 1;
    await browser.close();
})();
