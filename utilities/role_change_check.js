// ---------------------------------------------------------------------------
// MgT2E EDIT SYSTEM ROLE CHANGE CHECK (System Editor test plan B.2.6, v0.21.1)
//
// Changes an existing star's Role with its real Role select in Edit System, then Saves:
// Companion -> Close, Close -> Far, Far -> Companion, and Near or an older save's role
// ("Very Close", "Moderate", "Distant") -> Close. The star is the first one other than the
// primary that orbits the primary and has no companion of its own. Checks after Save:
//   1. it keeps its type and physics (sType, subType, sClass, mass, lum, diam, temp, name);
//   2. its role and separation are the new role, and its orbit is inside the generator's range
//      for it (mgt2e_stellar_engine.js: Companion 0.05-0.65, Close 0.5-5, Near 6-11,
//      Far 12-17);
//   3. it moved in the orrery: SystemViewer.normalizeSystem gives the AU of its new orbit;
//   4. nothing is left over from the old role: any orbitID equals orbitId, and any distAU,
//      orbitAU or au is null or the AU of the new orbit;
//   5. the system HZCO is the generator's formula for the new arrangement (the primary's
//      luminosity plus its Companions'; a move into or out of Companion changes it: Sean,
//      "Yes, recalculate", 2026-12-13); every other star is unchanged; no page errors.
//   DBG=1 prints each star's changed fields.
//
//   node utilities/role_change_check.js [N_FRESH=12] [N_OLD=8]
//
// Run from the repo root with the hex-map server up (python -m http.server 8765). ~1 min.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const OLD_SAVE = path.join(REPO, 'sectors', 'solo_6_2026_05_31.json');
const N_FRESH = parseInt(process.argv[2] || '12', 10);
const N_OLD = parseInt(process.argv[3] || '8', 10);
const NEXT = { Companion: 'Close', Close: 'Far', Far: 'Companion' };   // anything else -> Close
const RANGE = { Companion: [0.05, 0.65], Close: [0.5, 5], Near: [6, 11], Far: [12, 17] };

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

// Self-contained: also sent into the page as source.
const pickStar = stars => stars.findIndex((s, i) => i > 0 && (s.parentStarIdx ?? 0) === 0
    && !stars.some(c => c !== s && c.parentStarIdx === i && c.separation === 'Companion'));

async function changeAndCheck(page, hexIds) {
    const rows = [];
    for (const h of hexIds) {
        const pre = await page.evaluate(([h, pickSrc, NEXT]) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            const s = hexStates.get(h).mgtSystem;
            const i = eval(pickSrc)(s.stars);
            const st = s.stars[i];
            const from = st.role || st.separation;
            const to = NEXT[from] || 'Close';
            const core = x => JSON.stringify([x.name, x.sType, x.subType, x.sClass, x.mass, x.lum, x.diam, x.temp]);
            window.__b = { i, from, to, stars: s.stars.map(core), hadOrbit: st.orbitId != null, au: (() => {
                const n = SystemViewer.normalizeSystem(hexStates.get(h)); const ns = n && n.stars && n.stars[i];
                return ns ? (ns.orbitAU != null ? ns.orbitAU : SystemViewer.orbitToAU(ns.orbitId || 0.5)) : null; })() };
            SystemEditor.openEdit(h);
            const want = `⊙ ${st.role}: ${st.sType}${st.subType}${st.sClass}`;
            const els = [...document.querySelectorAll('#se-editor-panel details[data-star-id]')].filter(e =>
                [...e.querySelectorAll(':scope > summary span')].some(sp => sp.textContent.startsWith(want)));
            if (els.length !== 1) { SystemEditor.close(); return { found: false, i, from, to }; }
            const lbl = [...els[0].querySelectorAll('label')].find(l => l.textContent === 'Role:');
            const sel = lbl && lbl.nextElementSibling;
            sel.value = to;
            sel.dispatchEvent(new Event('change'));
            // A "No Clear Orbit" note may follow a Close/Far move; dismiss it and say so.
            const dlg = document.getElementById('se-warn-dialog');
            const warned = !!(dlg && dlg.style.display !== 'none');
            if (warned) dlg.querySelector('#se-warn-buttons button').click();
            return { found: true, i, from, to, set: sel.value === to, warned };
        }, [h, pickStar.toString(), NEXT]);
        if (!pre.found) { rows.push({ h, ...pre, ok: null }); continue; }
        await page.waitForTimeout(300);
        await page.evaluate(() => [...document.querySelectorAll('#se-editor-panel button')].find(b => b.textContent.trim() === 'Save').click());
        await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        const r = await page.evaluate(h => {
            const st = hexStates.get(h);
            const s = st.mgtSystem;
            const B = window.__b;
            const x = s.stars[B.i];
            // A star temp the old save never stored, filled by Save with the table value, is not a
            // change (as in B.2.3).
            const tabTemp = y => MgT2EStellarEngine.generateStarObject(y.sType, y.subType, y.sClass).temp;
            const core = (y, k) => JSON.stringify([y.name, y.sType, y.subType, y.sClass, y.mass, y.lum, y.diam,
                (JSON.parse(B.stars[k])[7] == null && y.temp != null && Math.abs(y.temp - tabTemp(y)) < 1e-9) ? null : y.temp]);
            const auNew = x.orbitId != null ? SystemViewer.orbitToAU(x.orbitId) : null;
            const n = SystemViewer.normalizeSystem(st);
            const ns = n && n.stars && n.stars[B.i];
            const orreryAu = ns ? (ns.orbitAU != null ? ns.orbitAU : SystemViewer.orbitToAU(ns.orbitId || 0.5)) : null;
            const near = (a, b) => a != null && b != null && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
            const leftovers = [];
            if (x.orbitID != null && x.orbitID !== x.orbitId) leftovers.push(`orbitID ${x.orbitID}`);
            ['distAU', 'orbitAU', 'au'].forEach(k => { if (x[k] != null && !near(x[k], auNew)) leftovers.push(`${k} ${x[k]}`); });
            const comps = s.stars.filter((y, k) => k > 0 && y.separation === 'Companion' && (y.parentStarIdx ?? 0) === 0);
            const hzExp = MgT2EStellarEngine.convertAuToOrbit(Math.sqrt(s.stars[0].lum + comps.reduce((t, y) => t + (y.lum || 0), 0)));
            const others = s.stars.map(core).filter((c, k) => k !== B.i && c !== B.stars[k]).length;
            const F = ['name', 'sType', 'subType', 'sClass', 'mass', 'lum', 'diam', 'temp'];
            const diff = (a, b) => { const A = JSON.parse(a), Bb = JSON.parse(b); return F.filter((k, j) => JSON.stringify(A[j]) !== JSON.stringify(Bb[j])).map(k => `${k} ${JSON.stringify(Bb[F.indexOf(k)])}->${JSON.stringify(A[F.indexOf(k)])}`); };
            window.__dbg = s.stars.map((y, k) => diff(core(y, k), B.stars[k]).join(';')).filter(Boolean);
            return {
                kept: core(x, B.i) === B.stars[B.i], hadOrbit: B.hadOrbit, role: x.role, sep: x.separation, orbitId: x.orbitId,
                auBefore: B.au, orreryAu, auNew, leftovers, hz: s.hzco, hzExp, others, count: s.stars.length === B.stars.length,
                parent: x.parentStarIdx, dbg: window.__dbg,
            };
        }, h);
        Object.assign(r, { h, i: pre.i, from: pre.from, to: pre.to, set: pre.set, warned: pre.warned });
        const near = (a, b) => a != null && b != null && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
        const rg = RANGE[r.to];
        r.inRange = r.orbitId != null && r.orbitId >= rg[0] - 1e-9 && r.orbitId <= rg[1] + 1e-9;
        r.ok = r.set && r.kept && r.role === r.to && r.sep === r.to && r.inRange && near(r.orreryAu, r.auNew)
            && (r.hadOrbit ? !near(r.orreryAu, r.auBefore) : r.orbitId != null) && !r.leftovers.length && near(r.hz, r.hzExp) && !r.others && r.count && (r.parent ?? 0) === 0;
        rows.push(r);
    }
    return rows;
}

function report(label, rows) {
    const done = rows.filter(r => r.ok !== null);
    const bad = done.filter(r => !r.ok);
    console.log(`\n=== ${label}: ${done.length} role changes (${rows.length - done.length} skipped: label not unique); correct on ${done.length - bad.length}/${done.length}`);
    const f = v => v == null ? '?' : (+v).toFixed(3);
    rows.forEach(r => {
        if (r.ok === null) { console.log(`  --  ${r.h}: skipped`); return; }
        console.log(`  ${r.ok ? 'ok ' : 'BAD'} ${r.h}: star ${r.i} ${r.from} -> ${r.role}/${r.sep}${r.set ? '' : ' NOT SET'}, `
            + `${r.kept ? 'type and physics kept' : 'TYPE/PHYSICS CHANGED'}, orbit ${f(r.orbitId)}${r.inRange ? '' : ' OUT OF RANGE'}${r.warned ? ' (No Clear Orbit)' : ''}, `
            + `orrery ${f(r.auBefore)} -> ${f(r.orreryAu)} AU (new orbit ${f(r.auNew)})`
            + `${r.leftovers.length ? ', LEFTOVER ' + r.leftovers.join(', ') : ''}, HZCO ${f(r.hz)} (expected ${f(r.hzExp)})`
            + `${r.others ? `, ${r.others} OTHER STARS CHANGED` : ''}${process.env.DBG ? ' ' + JSON.stringify(r.dbg) : ''}`);
    });
    return bad.length + (done.length ? 0 : 1);
}

(async () => {
    const browser = await chromium.launch();
    let bad = 0;
    const errors = [];

    const page = await openApp(browser);
    const fresh = await page.evaluate(async ({ N, pickSrc }) => {
        const pick = eval(pickSrc);
        const ids = [];
        const seen = {};
        // Spread over the starting roles: Companion, Close, Near, Far in turn.
        for (const seed of ['TravellerMagnus', 'StarCheckA', 'StarCheckB']) {
            setRandomSeed(seed);
            for (let r = 0; r < 40 && ids.length < N; r++) for (let q = 0; q < 32 && ids.length < N; q++) {
                const h = getHexId(q, r);
                if (ids.some(x => x.h === h)) continue;
                const st = generateMgT2ESystemTopDown(h).stars;
                const i = pick(st);
                if (i <= 0) continue;
                const role = st[i].role;
                if ((seen[role] || 0) >= Math.ceil(N / 4)) continue;
                seen[role] = (seen[role] || 0) + 1;
                ids.push({ seed, h });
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
        return ids.map(x => x.h);
    }, { N: N_FRESH, pickSrc: pickStar.toString() });
    bad += report('Fresh (MgT2E macro)', await changeAndCheck(page, fresh));
    errors.push(...page.errors);
    await page.context().close();

    const page2 = await openApp(browser);
    await page2.setInputFiles('#file-load-map', OLD_SAVE);
    await page2.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page2.waitForTimeout(4000);
    const old = await page2.evaluate(({ N, pickSrc }) => [...hexStates.keys()].sort().filter(h => {
        const s = hexStates.get(h); return s && s.mgtSystem && s.mgtSystem.stars && eval(pickSrc)(s.mgtSystem.stars) > 0 && SystemEditor.canEdit(h);
    }).slice(0, N), { N: N_OLD, pickSrc: pickStar.toString() });
    bad += report('v0.13.3 save', await changeAndCheck(page2, old));
    errors.push(...page2.errors);
    await page2.context().close();

    console.log(`\npage/console errors: ${errors.length}${errors.length ? '\n  ' + [...new Set(errors)].slice(0, 8).join('\n  ') : ''}`);
    const ok = bad === 0 && errors.length === 0;
    console.log(ok ? 'PASS' : 'FAIL');
    process.exitCode = ok ? 0 : 1;
    await browser.close();
})();
