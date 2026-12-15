// ---------------------------------------------------------------------------
// MgT2E EDIT SYSTEM STAR CHANGE CHECK (System Editor test plan B.2.1 and B.2.2, v0.21.1)
//
// Changes a primary star through the real Type / Subtype / Class dropdowns in Edit System,
// then Saves. After EVERY change, before Save, the primary's Derived Properties panel must
// already show the new star's mass, luminosity, diameter and temperature (B.2.2). After Save:
//   1. the primary is named for its new type ("F2 IV") with the new sType / subType / sClass;
//   2. its mass, luminosity, diameter and temperature equal
//      MgT2EStellarEngine.generateStarObject(type, subtype, class);
//   3. the system HZCO is the orbit of sqrt(that table luminosity + the luminosity of every
//      Companion of the primary), the generator's HZCO formula;
//   4. System Details' Stellar Config line and the primary's "Spectral:" entry in its star
//      tree read the new type (and its Stellar box, where the hex shows one).
//
// Scenarios (SCEN=a,b,... ; default all):
//   subtype  B.2.1: K8 V -> K2 V (old save: K5 V, it has no K8 V)
//   type     B.2.2: an M V primary, Type -> F (keeps its subtype)
//   class    B.2.2: an F/G/K0 V primary, Class -> IV (MgT2E's class IV table runs B0-K0)
//   all3     B.2.2: a K or M V primary, Type -> F, Subtype -> 2, Class -> IV, one after another
//   companion B.2.3: the first other star of an ordinary type and class V (any role: Companion,
//            Close, Near, Far), Type -> G, Subtype -> 2 (K2 if it is G2 V already). The same checks
//            apply to that star, and the primary and every other star must be unchanged.
//   exotic   B.2.7: that same companion, Type -> D, -> BD, -> K. After each change the
//            Subtype/Class dropdowns must be disabled exactly while the type is D or BD
//            (D fixes 0/D, BD 0/V); the end star is K0 V with K0 V table physics.
//   exoticD  D straight back to K: the Class D that D set goes back to V, so K0 V (Sean: "Yes,
//            reset to V", 2026-12-13; it saved "K0 D" before).
//   exoticP / exoticPD  the same two on the primary (an ordinary class V primary).
// Sources: fresh primaries from the real MgT2E macro, and the v0.13.3 save
// (sectors/solo_6_2026_05_31.json), which used only subtypes 0 and 5.
//
//   [SCEN=type,class] node utilities/star_change_check.js [N_FRESH=12] [N_OLD=8]
//
// Run from the repo root with the hex-map server up (python -m http.server 8765). ~1 min a
// scenario.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const OLD_SAVE = path.join(REPO, 'sectors', 'solo_6_2026_05_31.json');
const N_FRESH = parseInt(process.argv[2] || '12', 10);
const N_OLD = parseInt(process.argv[3] || '8', 10);

// pick(t, s, c, old): does a primary of this type qualify? steps: [dropdown label, value].
const SCENARIOS = {
    subtype: { pick: (t, s, c, old) => t === 'K' && s === (old ? 5 : 8) && c === 'V', steps: [['Subtype:', '2']] },
    type:    { pick: (t, s, c) => t === 'M' && c === 'V', steps: [['Type:', 'F']] },
    class:   { pick: (t, s, c) => c === 'V' && (t === 'F' || t === 'G' || (t === 'K' && s === 0)), steps: [['Class:', 'IV']] },
    all3:    { pick: (t, s, c) => (t === 'K' || t === 'M') && c === 'V', steps: [['Type:', 'F'], ['Subtype:', '2'], ['Class:', 'IV']] },
    // The star to change is found per hex (__compIdx); steps are set per star (compSteps).
    companion: { comp: true },
    // B.2.7: the same companion, Type -> D, -> BD, -> K. D and BD fix Subtype/Class (D: 0/D,
    // BD: 0/V) and disable both dropdowns; back at K both are enabled again, K0 V physics.
    exotic:  { comp: true, steps: [['Type:', 'D'], ['Type:', 'BD'], ['Type:', 'K']] },
    // Side path: D straight back to K (class stays whatever D left).
    exoticD: { comp: true, steps: [['Type:', 'D'], ['Type:', 'K']] },
    exoticP:  { pick: (t, s, c) => 'OBAFGKM'.includes(t) && c === 'V', steps: [['Type:', 'D'], ['Type:', 'BD'], ['Type:', 'K']] },
    exoticPD: { pick: (t, s, c) => 'OBAFGKM'.includes(t) && c === 'V', steps: [['Type:', 'D'], ['Type:', 'K']] },
};
// Self-contained: it is also sent into the page as source.
const compIdx = stars => stars.findIndex((x, i) => i > 0 && ['O', 'B', 'A', 'F', 'G', 'K', 'M'].includes(x.sType || x.type) && (x.sClass || x.size) === 'V');
const compSteps = c => [['Type:', (c.sType === 'G' && c.subType === 2) ? 'K' : 'G'], ['Subtype:', '2']];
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

// In-page helpers, installed once per page.
async function installHelpers(page) {
    await page.evaluate(() => {
        window.__primaryPad = () => {
            const panel = document.getElementById('se-editor-panel');
            if (panel && window.__starId) return panel.querySelector(`details[data-star-id="${window.__starId}"]`);
            return panel && [...panel.querySelectorAll('details')].find(d => {
                const s = d.querySelector('summary span'); return s && s.textContent.startsWith('★ Primary:');
            });
        };
        // The tree element of the star at this index (matched by its label; first match).
        window.__findStar = (h, i) => {
            const st = hexStates.get(h).mgtSystem.stars[i];
            const want = `⊙ ${st.role}: ${st.sType}${st.subType}${st.sClass}`;
            const d = [...document.querySelectorAll('#se-editor-panel details[data-star-id]')].find(e => {
                // The summary's first span is the drag handle (≡); the label is a later one.
                return [...e.querySelectorAll(':scope > summary span')].some(sp => sp.textContent.startsWith(want));
            });
            window.__starId = d ? d.getAttribute('data-star-id') : null;
            return !!d;
        };
        window.__setPrimary = (label, value) => {
            const prim = window.__primaryPad();
            const lbl = prim && [...prim.querySelectorAll('label')].find(l => l.textContent === label);
            const sel = lbl && lbl.nextElementSibling;
            if (!sel || sel.tagName !== 'SELECT') return false;
            sel.value = value;
            sel.dispatchEvent(new Event('change'));
            return sel.value === value;
        };
        // The Derived Properties panel next to the primary, against the table values for the
        // star the editor holds now.
        window.__derivedVsTable = () => {
            const prim = window.__primaryPad();
            const grp = prim && prim.querySelector('details[data-derived-star-id]');
            if (!grp) return { missing: true };
            const id = grp.getAttribute('data-derived-star-id');
            const sel = l => { const x = [...prim.querySelectorAll('label')].find(e => e.textContent === l); return x && x.nextElementSibling.value; };
            const t = sel('Type:'), s = parseInt(sel('Subtype:'), 10), c = sel('Class:');
            const dis = l => { const x = [...prim.querySelectorAll('label')].find(e => e.textContent === l); return !!(x && x.nextElementSibling.disabled); };
            const disabled = [dis('Subtype:'), dis('Class:')];
            const exp = MgT2EStellarEngine.generateStarObject(t, s, c);
            const bad = [];
            ['mass', 'lum', 'diam', 'temp'].forEach(f => {
                const inp = grp.querySelector(`[data-se-key="${id}:${f}"]`);
                const shown = inp && inp.value !== '' ? Number(inp.value) : null;
                // The panel rounds as _DERIVED_STAR_FIELDS does: 4 decimals, temperature whole.
                const want = f === 'temp' ? Math.round(exp[f]) : +exp[f].toFixed(4);
                if (shown == null || Math.abs(shown - want) > 1e-9 * Math.max(1, Math.abs(want))) bad.push(`${f} ${shown} vs ${want}`);
            });
            return { star: `${t}${s} ${c}`, bad, disabled };
        };
    });
}

const CORE = ['name', 'sType', 'subType', 'sClass', 'mass', 'lum', 'diam', 'temp'];

async function changeAndCheck(page, hexIds, stepsFor) {
    const rows = [];
    for (const h of hexIds) {
        const ci = stepsFor.comp ? await page.evaluate(([h, f]) => eval(f)(hexStates.get(h).mgtSystem.stars), [h, compIdx.toString()]) : 0;
        const steps = stepsFor.comp && stepsFor.steps ? stepsFor.steps : stepsFor.comp ? compSteps(await page.evaluate(([h, i]) => hexStates.get(h).mgtSystem.stars[i], [h, ci])) : stepsFor;
        const opened = await page.evaluate(([h, ci, CORE]) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            const s = hexStates.get(h).mgtSystem;
            window.__before = { hz: s.hzco, star: s.stars[ci].name, ci,
                stars: s.stars.map(x => Object.fromEntries(CORE.map(k => [k, x[k]]))) };
            window.__starId = null;
            SystemEditor.openEdit(h);
            if (ci > 0 && !window.__findStar(h, ci)) return false;
            return !!document.getElementById('se-editor-panel');
        }, [h, ci, CORE]);
        if (!opened) { rows.push({ h, opened: false }); await page.evaluate(() => { const p = document.getElementById('se-editor-panel'); if (p) SystemEditor.close && SystemEditor.close(); }); continue; }
        const live = [];
        let set = true;
        for (const [label, value] of steps) {
            set = set && await page.evaluate(([l, v]) => window.__setPrimary(l, v), [label, value]);
            await page.waitForTimeout(300);
            live.push(await page.evaluate(() => window.__derivedVsTable()));
        }
        await page.evaluate(() => [...document.querySelectorAll('#se-editor-panel button')].find(b => b.textContent.trim() === 'Save').click());
        await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        const r = await page.evaluate(([h, CORE]) => {
            const sys = hexStates.get(h).mgtSystem;
            const ci = window.__before.ci;
            const p = sys.stars[ci];
            // Every other star, the primary included, must be as it was.
            const others = sys.stars.length !== window.__before.stars.length ? ['star count ' + window.__before.stars.length + ' -> ' + sys.stars.length]
                : sys.stars.flatMap((x, i) => i === ci ? [] : CORE.filter(k => JSON.stringify(x[k]) !== JSON.stringify(window.__before.stars[i][k])).map(k => `star ${i} ${k} ${JSON.stringify(window.__before.stars[i][k])} -> ${JSON.stringify(x[k])}`));
            // A field the old save never stored (the v0.13.3 save has no star temp) that Save fills
            // in is not a change, if it is the table value for that star.
            const filled = [];
            for (let k = others.length - 1; k >= 0; k--) {
                const m = others[k].match(/^star (\d+) (\w+) undefined -> (.*)$/);
                if (!m) continue;
                const st = sys.stars[+m[1]];
                const tab = MgT2EStellarEngine.generateStarObject(st.sType, st.subType, st.sClass)[m[2]];
                if (tab != null && Math.abs(Number(m[3]) - tab) <= 1e-9 * Math.max(1, Math.abs(tab))) filled.push(others.splice(k, 1)[0]);
            }
            const exp = MgT2EStellarEngine.generateStarObject(p.sType, p.subType, p.sClass);
            const near = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
            const comps = sys.stars.filter((s, i) => i > 0 && s.separation === 'Companion' && (s.parentStarIdx ?? 0) === 0);
            // From the table luminosity, not the stored one: a stale stored lum would match a stale HZCO.
            const tabLum = i => i === ci ? exp.lum : sys.stars[i].lum;
            const hzExp = MgT2EStellarEngine.convertAuToOrbit(Math.sqrt(tabLum(0) + comps.reduce((t, s) => t + (tabLum(sys.stars.indexOf(s)) || 0), 0)));
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            openHexEditor(h);
            const cfg = (document.getElementById('mgt-stellar-config-lines') || {}).textContent || '';
            // The star tree's "Spectral:" entries, one per star (hex_editor.js). Not in stars[] order:
            // a star's own companion is listed under it. So for another star: the entries must be
            // exactly the saved stars' names.
            const specAll = [...document.querySelectorAll('#editor-mgt-system-root span')].filter(e => e.textContent.startsWith('Spectral:')).map(e => e.textContent.replace('Spectral:', '').trim());
            const spectral = ci === 0 ? (specAll[0] || '')
                : (JSON.stringify([...specAll].sort()) === JSON.stringify(sys.stars.map(x => x.name).sort()) ? p.name : `entries ${specAll.join(', ')}`);
            const stellarBox = document.getElementById('edit-stellar').value;
            const cancel = [...document.querySelectorAll('#hex-editor button')].find(b => b.textContent.trim() === 'Cancel' && b.offsetParent);
            if (cancel) cancel.click();
            return {
                h, opened: true, from: window.__before.star, name: p.name, sType: p.sType, subType: p.subType, sClass: p.sClass,
                companions: comps.length, ci, role: p.role, others, filled, cfgAll: cfg,
                physics: ['mass', 'lum', 'diam', 'temp'].filter(k => !near(p[k], exp[k])).map(k => `${k} ${p[k]} vs ${exp[k]}`),
                hzBefore: window.__before.hz, hz: sys.hzco, hzExp,
                cfgFirst: cfg.trim().split(/\s*\n\s*/)[0], spectral, stellarBox,
            };
        }, [h, CORE]);
        r.set = set;
        r.live = live;
        r.steps = steps;
        rows.push(r);
    }
    return rows;
}

function judge(rows, want) {
    const near = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
    rows.forEach(r => {
        if (!r.opened) { r.ok = false; return; }
        const w = want(r);
        r.want = w;
        // Subtype/Class disabled exactly while the type is D or BD (B.2.7).
        r.liveBad = r.live.filter(x => x.missing || x.bad.length
            || x.disabled.some(d => d !== /^(D|BD)\d/.test(x.star))).length;
        r.ok = r.set && r.name === w && r.physics.length === 0 && near(r.hz, r.hzExp) && r.liveBad === 0
            && (r.ci > 0 ? r.cfgAll.includes(w) && !r.others.length : r.cfgFirst.startsWith(w)) && r.spectral === w && (r.stellarBox === '' || r.stellarBox.startsWith(w));
    });
}

function report(label, rows) {
    const bad = rows.filter(r => !r.ok);
    console.log(`\n=== ${label}: ${rows.length} primaries (${rows.filter(r => r.companions).length} with a companion of the primary), `
        + `Stellar box shown on ${rows.filter(r => r.stellarBox).length}; correct on ${rows.length - bad.length}/${rows.length}`);
    rows.forEach(r => {
        if (!r.opened) { console.log(`  BAD ${r.h}: editor did not open`); return; }
        const live = r.live.map(x => x.missing ? 'no panel' : `${x.star}${x.disabled.some(Boolean) ? ` (sub/class disabled ${x.disabled.map(Number).join('/')})` : ''} ${x.bad.length ? x.bad.join('; ') : 'ok'}`).join(' | ');
        console.log(`  ${r.ok ? 'ok ' : 'BAD'} ${r.h}: ${r.ci > 0 ? `star ${r.ci} (${r.role}) ` : ''}${r.from} -> ${r.name} (want ${r.want})${r.set ? '' : ' DROPDOWN NOT SET'}, `
            + (r.ci > 0 ? `other stars ${r.others.length ? r.others.join('; ') : 'unchanged'}${r.filled.length ? ` (${r.filled.length} missing field${r.filled.length > 1 ? 's' : ''} filled with the table value)` : ''}, ` : '')
            + `panel before Save [${live}], saved physics ${r.physics.length ? r.physics.join('; ') : 'match'}, `
            + `HZCO ${r.hzBefore != null ? r.hzBefore.toFixed(3) : '?'} -> ${r.hz != null ? r.hz.toFixed(3) : '?'} (expected ${r.hzExp != null ? r.hzExp.toFixed(3) : '?'}), `
            + `Stellar Config "${r.ci > 0 ? r.cfgAll.trim() : r.cfgFirst}", Spectral "${r.spectral}"${r.stellarBox ? `, Stellar box "${r.stellarBox}"` : ''}`);
    });
    return bad.length;
}

// The new star's name from the old one and the steps.
function wantName(r, steps) {
    let t = r.from.match(/^[A-Z]+/)[0], s = (r.from.match(/\d/) || ['0'])[0], c = r.from.split(' ')[1];
    // A Type of D or BD fixes Subtype and Class (_exoticStarDefaults: D 0/D, BD 0/V); leaving D
    // for a normal type turns its Class D back to V.
    steps.forEach(([l, v]) => {
        if (l === 'Type:') {
            if (v === 'D') { s = '0'; c = 'D'; } else if (v === 'BD') { s = '0'; c = 'V'; } else if (t === 'D' && c === 'D') c = 'V';
            t = v;
        }
        else if (l === 'Subtype:') s = v; else c = v;
    });
    return `${t}${s} ${c}`;
}

(async () => {
    const browser = await chromium.launch();
    let bad = 0, empty = 0;
    const errors = [];

    for (const scen of RUN) {
        const S = SCENARIOS[scen];
        if (!S) throw new Error('unknown scenario ' + scen);

        const page = await openApp(browser);
        await installHelpers(page);
        const fresh = await page.evaluate(async ({ N, pick, cpick }) => {
            const f = pick && eval(pick), cf = eval(cpick);
            const ids = [];
            for (const seed of ['TravellerMagnus', 'StarCheckA', 'StarCheckB', 'StarCheckC']) {
                setRandomSeed(seed);
                for (let r = 0; r < 40 && ids.length < N; r++) for (let q = 0; q < 32 && ids.length < N; q++) {
                    const h = getHexId(q, r);
                    if (ids.some(x => x.h === h)) continue;
                    const st = generateMgT2ESystemTopDown(h).stars;
                    const p = st[0];
                    if (f ? f(p.sType, p.subType, p.sClass, false) : cf(st) > 0) ids.push({ seed, h });
                }
                if (ids.length >= N) break;
            }
            // Build them the macro's way, one seed at a time (the seed is global).
            hexStates.clear();
            window.confirm = () => true;
            const out = [];
            for (const seed of [...new Set(ids.map(x => x.seed))]) {
                setRandomSeed(seed);
                selectedHexes.clear();
                const hs = ids.filter(x => x.seed === seed).map(x => x.h);
                hs.forEach(h => { hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h); });
                await runMgT2EMacro(true);
                await new Promise(res => { const t = setInterval(() => { if (hs.every(h => hexStates.get(h) && hexStates.get(h).mgtSystem)) { clearInterval(t); res(); } }, 100); });
                out.push(...hs);
            }
            selectedHexes.clear();
            return out;
        }, { N: N_FRESH, pick: S.pick ? S.pick.toString() : null, cpick: compIdx.toString() });
        const fr = await changeAndCheck(page, fresh, S.comp ? S : S.steps);
        judge(fr, r => wantName(r, r.steps));
        bad += report(`${scen} / fresh (MgT2E macro)`, fr);
        if (!fresh.length) empty++;
        errors.push(...page.errors);
        await page.context().close();

        const page2 = await openApp(browser);
        await installHelpers(page2);
        await page2.setInputFiles('#file-load-map', OLD_SAVE);
        await page2.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
        await page2.waitForTimeout(4000);
        const old = await page2.evaluate(({ N, pick, cpick }) => {
            const f = pick && eval(pick), cf = eval(cpick);
            return [...hexStates.keys()].sort().filter(h => {
                const s = hexStates.get(h); const p = s && s.mgtSystem && s.mgtSystem.stars && s.mgtSystem.stars[0];
                return p && SystemEditor.canEdit(h) && (f ? f(p.sType || p.type, p.subType ?? p.decimal, p.sClass || p.size, true) : cf(s.mgtSystem.stars) > 0);
            }).slice(0, N);
        }, { N: N_OLD, pick: S.pick ? S.pick.toString() : null, cpick: compIdx.toString() });
        const ol = await changeAndCheck(page2, old, S.comp ? S : S.steps);
        judge(ol, r => wantName(r, r.steps));
        bad += report(`${scen} / v0.13.3 save`, ol);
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
