// ---------------------------------------------------------------------------
// MgT2E EDIT SYSTEM STAR NAME CHECK (System Editor test plan B.2.8, v0.21.1)
//
// A star's name is typed in System Details (the editor has no star name box). For each hex:
//   1. System Details: type a name into the star's name box (real UI change event), Save;
//      the saved star must carry it.
//   2. Edit System: change that star's Type through the real dropdown (M/K/G -> F, F -> G), Save.
//   3. The saved star: a real name ("Lusor", "Lusor B") is kept (_keepStarName); a name that is
//      only a spectral type ("G2 V") is rebuilt from the new type ("F2 V"). Type fields are the
//      new type either way, the Stellar Config line and the star tree's Spectral entry read the
//      type, and System Details' name box shows the saved name.
//   4. A second, zero-edit Edit System Save keeps the name.
//
// Scenarios (SCEN=a,b ; default all): real (primary "Lusor"), spectral (primary "G2 V"),
// companion (first other star "Lusor B"), dwarfD / dwarfBD / dwarfD0 / dwarfBD0 / dwarfW (the
// dwarf name formats "D D", "BD V", "D0 D", "BD0 V", "w D": rebuilt), shortReal ("Div": kept). Sources: fresh MgT2E macro hexes with a companion,
// and the v0.13.3 save (sectors/solo_6_2026_05_31.json).
//
//   [SCEN=real] node utilities/star_name_check.js [N_FRESH=8] [N_OLD=6]
//
// Run from the repo root with the hex-map server up (python -m http.server 8765). ~1 min a
// scenario.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const OLD_SAVE = path.join(REPO, 'sectors', 'solo_6_2026_05_31.json');
const N_FRESH = parseInt(process.argv[2] || '8', 10);
const N_OLD = parseInt(process.argv[3] || '6', 10);

const SCENARIOS = {
    real:      { idx: 0, name: 'Lusor', keep: true },
    spectral:  { idx: 0, name: 'G2 V', keep: false },
    companion: { idx: 1, name: 'Lusor B', keep: true },
    // Dwarf names are type labels too (Sean: "Yes, rebuild them", 2026-12-13): the generator's,
    // the editor's own and the old saves' formats. Typed on an ordinary star here; the rule reads
    // only the name. A short real name that looks close ("Div") is kept.
    dwarfD:   { idx: 0, name: 'D D', keep: false },
    dwarfBD:  { idx: 1, name: 'BD V', keep: false },
    dwarfD0:  { idx: 0, name: 'D0 D', keep: false },
    dwarfBD0: { idx: 1, name: 'BD0 V', keep: false },
    dwarfW:   { idx: 0, name: 'w D', keep: false },
    shortReal: { idx: 0, name: 'Div', keep: true },
};
const RUN = (process.env.SCEN || Object.keys(SCENARIOS).join(',')).split(',');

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
    await page.evaluate(() => { window.isLoggingEnabled = false; });
    return page;
}

const ORDINARY = ['O', 'B', 'A', 'F', 'G', 'K', 'M'];

async function nameAndCheck(page, hexIds, S) {
    const rows = [];
    for (const h of hexIds) {
        // 1. Name the star in System Details.
        const named = await page.evaluate(([h, S]) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            const st = hexStates.get(h).mgtSystem.stars[S.idx];
            window.__before = { name: st.name, sType: st.sType || st.type, subType: st.subType ?? st.decimal, sClass: st.sClass || st.size,
                others: hexStates.get(h).mgtSystem.stars.map(x => x.name) };
            openHexEditor(h);
            const inp = document.querySelector(`#editor-mgt-system-root input[data-mgt-field="name"][data-mgt-sidx="${S.idx}"]`);
            if (!inp) return 'no name box';
            inp.value = S.name;
            inp.dispatchEvent(new Event('change', { bubbles: true }));
            document.getElementById('btn-editor-save').click();
            return hexStates.get(h).mgtSystem.stars[S.idx].name;
        }, [h, S]);
        await page.waitForTimeout(300);

        // 2. Change its type in Edit System, Save.
        const newType = await page.evaluate(([h, S]) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            if (!panel) return null;
            const st = hexStates.get(h).mgtSystem.stars[S.idx];
            const pads = [...panel.querySelectorAll('details[data-star-id]')];
            // The primary's pad is the one whose label starts "★ Primary:"; a companion's carries
            // its role and type (its first span is the drag handle).
            const pad = S.idx === 0
                ? [...panel.querySelectorAll('details')].find(d => { const s = d.querySelector('summary span'); return s && s.textContent.startsWith('★ Primary:'); })
                : pads.find(d => [...d.querySelectorAll(':scope > summary span')].some(sp => sp.textContent.startsWith(`⊙ ${st.role}: ${st.sType}${st.subType}${st.sClass}`)));
            if (!pad) return null;
            const lbl = [...pad.querySelectorAll('label')].find(l => l.textContent === 'Type:');
            const sel = lbl && lbl.nextElementSibling;
            const t = (st.sType === 'F') ? 'G' : 'F';
            sel.value = t;
            sel.dispatchEvent(new Event('change'));
            return t;
        }, [h, S]);
        if (!newType) {
            rows.push({ h, ok: false, why: 'editor or star pad not found', named });
            await page.evaluate(() => { if (document.getElementById('se-editor-panel')) SystemEditor.close(); });
            continue;
        }
        await page.waitForTimeout(300);
        const clickSave = () => page.evaluate(() => [...document.querySelectorAll('#se-editor-panel button')].filter(b => b.textContent.trim() === 'Save').pop().click());
        await clickSave();
        await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
        await page.waitForTimeout(300);

        // 3. What was saved, and what System Details shows.
        const after = await page.evaluate(([h, S]) => {
            const sys = hexStates.get(h).mgtSystem;
            const st = sys.stars[S.idx];
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            openHexEditor(h);
            const box = document.querySelector(`#editor-mgt-system-root input[data-mgt-field="name"][data-mgt-sidx="${S.idx}"]`);
            const cfg = (document.getElementById('mgt-stellar-config-lines') || {}).textContent || '';
            const spec = [...document.querySelectorAll('#editor-mgt-system-root span')].filter(e => e.textContent.startsWith('Spectral:')).map(e => e.textContent.replace('Spectral:', '').trim());
            const cancel = [...document.querySelectorAll('#hex-editor button')].find(b => b.textContent.trim() === 'Cancel' && b.offsetParent);
            if (cancel) cancel.click();
            return { name: st.name, sType: st.sType, subType: st.subType, sClass: st.sClass, box: box ? box.value : null, cfg, spec,
                others: sys.stars.map(x => x.name) };
        }, [h, S]);

        // 4. A second, zero-edit Save.
        await page.evaluate(h => { if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close(); SystemEditor.openEdit(h); }, h);
        await page.waitForTimeout(300);
        await clickSave();
        await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        const second = await page.evaluate(([h, S]) => hexStates.get(h).mgtSystem.stars[S.idx].name, [h, S]);

        const typeName = `${after.sType}${after.subType} ${after.sClass}`;
        const want = S.keep ? S.name : typeName;
        const why = [];
        if (named !== S.name) why.push(`System Details name not saved (${JSON.stringify(named)})`);
        if (after.sType !== newType) why.push(`sType ${after.sType}, want ${newType}`);
        if (after.name !== want) why.push(`name ${JSON.stringify(after.name)}, want ${JSON.stringify(want)}`);
        if (after.box !== want) why.push(`System Details name box ${JSON.stringify(after.box)}`);
        if (!after.cfg.includes(typeName)) why.push(`Stellar Config "${after.cfg}" lacks ${typeName}`);
        if (!after.spec.includes(typeName)) why.push(`Spectral entries ${after.spec.join(', ')} lack ${typeName}`);
        if (after.cfg.includes(S.name) && S.keep) why.push(`Stellar Config shows the name`);
        if (second !== want) why.push(`second Save name ${JSON.stringify(second)}`);
        rows.push({ h, ok: !why.length, why, named, after, second, want, typeName });
    }
    return rows;
}

function report(label, rows) {
    const bad = rows.filter(r => !r.ok);
    console.log(`\n=== ${label}: correct on ${rows.length - bad.length}/${rows.length}`);
    rows.forEach(r => {
        if (!r.after) { console.log(`  BAD ${r.h}: ${r.why}`); return; }
        console.log(`  ${r.ok ? 'ok ' : 'BAD'} ${r.h}: named ${JSON.stringify(r.named)} -> type ${r.typeName}, saved name ${JSON.stringify(r.after.name)} (want ${JSON.stringify(r.want)}), `
            + `name box ${JSON.stringify(r.after.box)}, second Save ${JSON.stringify(r.second)}, Stellar Config "${r.after.cfg.trim()}", stars ${r.after.others.join(' / ')}`
            + (r.ok ? '' : `\n      ${r.why.join('; ')}`));
    });
    return bad.length;
}

(async () => {
    const browser = await chromium.launch();
    let bad = 0, empty = 0;
    const errors = [];
    for (const scen of RUN) {
        const S = SCENARIOS[scen];
        if (!S) throw new Error('unknown scenario ' + scen);

        const page = await openApp(browser);
        const fresh = await page.evaluate(async ({ N, S, ORD }) => {
            const ok = st => st.length > S.idx && ORD.includes(st[S.idx].sType) && st[S.idx].sClass === 'V';
            const ids = [];
            setRandomSeed('StarNameCheck');
            for (let r = 0; r < 40 && ids.length < N; r++) for (let q = 0; q < 32 && ids.length < N; q++) {
                const h = getHexId(q, r);
                const st = generateMgT2ESystemTopDown(h).stars;
                // Primary scenarios also want a companion present, so the other stars are seen.
                if (ok(st) && st.length > 1) ids.push(h);
            }
            hexStates.clear();
            window.confirm = () => true;
            setRandomSeed('StarNameCheck');
            selectedHexes.clear();
            ids.forEach(h => { hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h); });
            await runMgT2EMacro(true);
            await new Promise(res => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h) && hexStates.get(h).mgtSystem)) { clearInterval(t); res(); } }, 100); });
            selectedHexes.clear();
            return ids;
        }, { N: N_FRESH, S, ORD: ORDINARY });
        bad += report(`${scen} / fresh (MgT2E macro)`, await nameAndCheck(page, fresh, S));
        if (!fresh.length) empty++;
        errors.push(...page.errors);
        await page.context().close();

        const page2 = await openApp(browser);
        await page2.setInputFiles('#file-load-map', OLD_SAVE);
        await page2.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
        await page2.waitForTimeout(4000);
        const old = await page2.evaluate(({ N, S, ORD }) => [...hexStates.keys()].sort().filter(h => {
            const s = hexStates.get(h); const st = s && s.mgtSystem && s.mgtSystem.stars;
            return st && st.length > 1 && st.length > S.idx && SystemEditor.canEdit(h)
                && ORD.includes(st[S.idx].sType || st[S.idx].type) && (st[S.idx].sClass || st[S.idx].size) === 'V';
        }).slice(0, N), { N: N_OLD, S, ORD: ORDINARY });
        bad += report(`${scen} / v0.13.3 save`, await nameAndCheck(page2, old, S));
        if (!old.length) empty++;
        errors.push(...page2.errors);
        await page2.context().close();
    }
    console.log(`\npage/console errors: ${errors.length}${errors.length ? '\n  ' + [...new Set(errors)].slice(0, 8).join('\n  ') : ''}`);
    const ok = bad === 0 && errors.length === 0 && empty === 0;
    console.log(ok ? 'PASS' : 'FAIL');
    process.exitCode = ok ? 0 : 1;
    await browser.close();
})();
