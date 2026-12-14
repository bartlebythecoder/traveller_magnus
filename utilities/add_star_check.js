// ---------------------------------------------------------------------------
// MgT2E EDIT SYSTEM ADD-STAR CHECK (System Editor test plan B.2.4, v0.21.1)
//
// On each hex: Edit System, the primary's real "+Comp" and "+Secondary" buttons, then the new
// secondary's Role select set to Close, Near or Far (in turn, hex by hex), then Save. Checks:
//   1. before Save, both new stars' Derived Properties panels show M0 V's table values
//      (MgT2EStellarEngine.generateStarObject('M', 0, 'V'));
//   2. after Save there are two more stars: an M0 V Companion of the primary and an M0 V
//      secondary with the chosen role, each with finite physics equal to that table (none
//      blank or NaN);
//   3. each new star's orbit is inside the generator's range for its role
//      (mgt2e_stellar_engine.js: Companion 1D/10 + (2D-7)/100 = 0.05-0.65, Close 1D-1 (0 -> 0.5)
//      = 0.5-5, Near 1D+5 = 6-11, Far 1D+11 = 12-17);
//   4. the orrery (SystemViewer.normalizeSystem) places both at a finite AU > 0 that matches
//      their orbit, and opening the orrery throws nothing;
//   5. nothing overlaps: no world orbiting the primary sits at the new secondary's orbit
//      (within 0.01), and no two Close/Near/Far stars share a whole orbit number.
//   6. no world orbiting the primary is inside the new secondary's forbidden zone (its orbit
//      +/-1.0, wider by its MAO above 0.2, as allocateOrbits), unless the editor said "No Clear
//      Orbit" (every orbit of the role has a world in its zone). A generated system has none
//      (0 of 1,312 systems with a Close/Near/Far star, 3 seeds x 1,280 hexes). Sean, 2026-12-13:
//      "Find a clear orbit". Worlds must not move: every world's orbit is the same after Save.
//      Worlds inside a new Companion's orbit are normal (149 of 530 generated systems with one).
// Sources: fresh MgT2E macro hexes, and hexes from the v0.13.3 save
// (sectors/solo_6_2026_05_31.json).
//
//   node utilities/add_star_check.js [N_FRESH=12] [N_OLD=9]
//
// Run from the repo root with the hex-map server up (python -m http.server 8765). ~1 min.
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const OLD_SAVE = path.join(REPO, 'sectors', 'solo_6_2026_05_31.json');
const N_FRESH = parseInt(process.argv[2] || '12', 10);
const N_OLD = parseInt(process.argv[3] || '9', 10);
const ROLES = ['Close', 'Near', 'Far'];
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

async function addAndCheck(page, hexIds) {
    const rows = [];
    for (let n = 0; n < hexIds.length; n++) {
        const h = hexIds[n], role = ROLES[n % ROLES.length];
        const pre = await page.evaluate(([h, role]) => {
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
            const before = hexStates.get(h).mgtSystem.stars.length;
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            if (!panel) return { opened: false };
            const ids = () => [...panel.querySelectorAll('details[data-star-id]')].map(d => d.getAttribute('data-star-id'));
            const prim = () => panel.querySelector('details[data-primary-star]');
            const click = t => { const b = [...prim().querySelectorAll(':scope > summary button')].find(x => x.textContent.trim() === t); if (b) b.click(); return !!b; };
            const had = new Set(ids());
            const c1 = click('+Comp');
            const afterComp = ids().filter(i => !had.has(i));
            const c2 = click('+Secondary');
            const afterSec = ids().filter(i => !had.has(i) && !afterComp.includes(i));
            const secEl = afterSec[0] && panel.querySelector(`details[data-star-id="${afterSec[0]}"]`);
            const roleLbl = secEl && [...secEl.querySelectorAll('label')].find(l => l.textContent === 'Role:');
            const roleSel = roleLbl && roleLbl.nextElementSibling;
            const roleWas = roleSel && roleSel.value;
            if (roleSel && role !== roleSel.value) { roleSel.value = role; roleSel.dispatchEvent(new Event('change')); }
            // "No Clear Orbit": shown after the last placement only counts (the final role).
            const dlg = document.getElementById('se-warn-dialog');
            const warned = !!(dlg && dlg.style.display !== 'none' && document.getElementById('se-warn-title').textContent === 'No Clear Orbit');
            if (dlg && dlg.style.display !== 'none') { const ok = dlg.querySelector('#se-warn-buttons button'); if (ok) ok.click(); }
            window.__orbitsBefore = Object.fromEntries((hexStates.get(h).mgtSystem.worlds || []).filter(w => w.name).map(w => [w.name, w.orbitId]));
            return { opened: true, before, c1, c2, newIds: [...afterComp, ...afterSec], roleWas, warned };
        }, [h, role]);
        if (!pre.opened) { rows.push({ h, role, opened: false }); continue; }
        await page.waitForTimeout(300);
        // Before Save: each new star's Derived Properties panel, against M0 V's table values.
        const live = await page.evaluate(ids => {
            const exp = MgT2EStellarEngine.generateStarObject('M', 0, 'V');
            return ids.map(id => {
                const grp = document.querySelector(`#se-editor-panel details[data-derived-star-id="${id}"]`);
                if (!grp) return 'no panel';
                const bad = ['mass', 'lum', 'diam', 'temp'].filter(f => {
                    const inp = grp.querySelector(`[data-se-key="${id}:${f}"]`);
                    const shown = inp && inp.value !== '' ? Number(inp.value) : null;
                    const want = f === 'temp' ? Math.round(exp[f]) : +exp[f].toFixed(4);
                    return shown == null || Math.abs(shown - want) > 1e-9 * Math.max(1, want);
                });
                return bad.length ? 'blank/wrong ' + bad.join(',') : 'ok';
            });
        }, pre.newIds);
        await page.evaluate(() => [...document.querySelectorAll('#se-editor-panel button')].find(b => b.textContent.trim() === 'Save').click());
        await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        const r = await page.evaluate(([h, role, before]) => {
            const st = hexStates.get(h);
            const sys = st.mgtSystem;
            const exp = MgT2EStellarEngine.generateStarObject('M', 0, 'V');
            const fin = v => typeof v === 'number' && isFinite(v);
            // The two new stars are the last two (the editor appends; the save keeps the order).
            const added = sys.stars.slice(before);
            const pick = sep => added.find(s => (s.separation || s.role) === sep);
            const comp = pick('Companion'), sec = pick(role);
            const phys = s => !s ? ['missing'] : ['mass', 'lum', 'diam', 'temp'].filter(k => !fin(s[k]) || Math.abs(s[k] - exp[k]) > 1e-9 * Math.max(1, exp[k])).map(k => `${k} ${s[k]}`)
                .concat(s.name === 'M0 V' ? [] : [`name ${s.name}`]);
            // The orrery's own view of the system.
            const norm = SystemViewer.normalizeSystem(st);
            const nStars = norm && (norm.stars || []);
            const auOf = s => {
                const i = sys.stars.indexOf(s);
                const ns = nStars && nStars[i];
                if (!ns) return null;
                return ns.orbitAU != null ? ns.orbitAU : (ns.au != null ? ns.au : (ns.orbitId != null ? SystemViewer.orbitToAU(ns.orbitId) : null));
            };
            // Worlds orbiting the primary, and every star's slot.
            const primWorlds = (sys.worlds || []).filter(w => (w.parentStarIdx ?? 0) === 0 && w.orbitId != null && w.type !== 'Empty');
            const near = d => sec && sec.orbitId != null ? primWorlds.filter(w => Math.abs(w.orbitId - sec.orbitId) < d).map(w => `${w.name || w.type} @${w.orbitId.toFixed(2)}`) : [];
            const mao = sec ? (sec.mao != null ? sec.mao : MgT2EStellarEngine.getMAO(sec.sType, sec.subType, sec.sClass)) : 0;
            const slotClash = near(0.01), inZone = near(1.0 + (mao > 0.2 ? mao : 0) + 1e-9);
            // Worked out here from the saved worlds: the first orbit of the role's range whose
            // zone is clear, or null if none is (then the editor must have warned).
            const ROLE_ORBITS = { Close: [0.5, 1, 2, 3, 4, 5], Near: [6, 7, 8, 9, 10, 11], Far: [12, 13, 14, 15, 16, 17] };
            const half = 1.0 + (mao > 0.2 ? mao : 0);
            const firstClear = ROLE_ORBITS[role].find(o => primWorlds.every(w => w.orbitId < o - half || w.orbitId > o + half)) ?? null;
            const moved = (sys.worlds || []).filter(w => w.name && w.name in window.__orbitsBefore && w.orbitId !== window.__orbitsBefore[w.name]).map(w => `${w.name} ${window.__orbitsBefore[w.name]} -> ${w.orbitId}`);
            const gap = sec && sec.orbitId != null && primWorlds.length ? Math.min(...primWorlds.map(w => Math.abs(w.orbitId - sec.orbitId))) : null;
            const starSlots = sys.stars.filter(s => s.orbitId != null && s.separation !== 'Companion').map(s => Math.floor(s.orbitId));
            const starClash = starSlots.length !== new Set(starSlots).size;
            let orreryErr = null;
            try { SystemViewer.open(h); SystemViewer.close(); } catch (e) { orreryErr = String(e); }
            return {
                h, role, opened: true, count: `${before} -> ${sys.stars.length}`, countOk: sys.stars.length === before + 2,
                comp: comp ? { orbitId: comp.orbitId, parentStarIdx: comp.parentStarIdx, au: auOf(comp), auExp: SystemViewer.orbitToAU(comp.orbitId), phys: phys(comp) } : null,
                sec: sec ? { orbitId: sec.orbitId, parentStarIdx: sec.parentStarIdx, au: auOf(sec), auExp: SystemViewer.orbitToAU(sec.orbitId), phys: phys(sec) } : null,
                addedSeps: added.map(s => s.separation || s.role).join(','),
                slotClash, inZone, moved, firstClear, gap, starClash, orreryErr, worlds: primWorlds.length,
            };
        }, [h, role, pre.before]);
        r.clicked = pre.c1 && pre.c2;
        r.roleWas = pre.roleWas;
        r.warned = pre.warned;
        r.live = live;
        rows.push(r);
    }
    return rows;
}

function judge(rows) {
    const inRange = (o, sep) => o != null && o >= RANGE[sep][0] - 1e-9 && o <= RANGE[sep][1] + 1e-9;
    rows.forEach(r => {
        if (!r.opened) { r.ok = false; return; }
        const starOk = (s, sep) => s && !s.phys.length && inRange(s.orbitId, sep) && typeof s.au === 'number' && isFinite(s.au) && s.au > 0
            && Math.abs(s.au - s.auExp) < 1e-9;
        r.ok = r.clicked && r.countOk && r.live.every(x => x === 'ok') && starOk(r.comp, 'Companion') && starOk(r.sec, r.role)
            && r.comp.parentStarIdx === 0 && !r.slotClash.length && !r.starClash && !r.orreryErr
            && !r.moved.length && (!r.inZone.length || r.warned)
            && (r.firstClear != null ? (r.sec.orbitId === r.firstClear && !r.warned) : r.warned);
    });
}

function report(label, rows) {
    const bad = rows.filter(r => !r.ok);
    const z = rows.filter(r => r.inZone && r.inZone.length);
    console.log(`\n=== ${label}: ${rows.length} hexes; correct on ${rows.length - bad.length}/${rows.length}; `
        + `worlds in the new secondary's zone on ${z.length} (${z.map(r => r.role).join(', ')}), ${z.reduce((t, r) => t + r.inZone.length, 0)} worlds; `
        + `"No Clear Orbit" on ${rows.filter(r => r.warned).length}; secondaries at ${rows.filter(r => r.sec).map(r => `${r.role[0]}${r.sec.orbitId}`).join(' ')}`);
    const f = v => v == null ? '?' : (+v).toFixed(3);
    rows.forEach(r => {
        if (!r.opened) { console.log(`  BAD ${r.h}: editor did not open`); return; }
        const s = (x, n) => x ? `${n} orbit ${f(x.orbitId)} = ${f(x.au)} AU${x.phys.length ? ' PHYS ' + x.phys.join(';') : ''}` : `${n} MISSING`;
        console.log(`  ${r.ok ? 'ok ' : 'BAD'} ${r.h}: stars ${r.count} [${r.addedSeps}], panels before Save [${r.live.join(' | ')}], `
            + `${s(r.comp, 'Companion')} (parent ${r.comp && r.comp.parentStarIdx}), ${s(r.sec, r.role)} (Role was ${r.roleWas}), `
            + `${r.worlds} primary worlds, nearest ${f(r.gap)} orbits from the secondary${r.slotClash.length ? ', SLOT CLASH ' + r.slotClash.join(', ') : ''}`
            + `${r.inZone.length ? `, in its zone: ${r.inZone.join(', ')}` : ''}${r.warned ? ', "No Clear Orbit" shown' : ''}${r.firstClear == null ? ', no clear orbit exists' : ` (first clear ${r.firstClear})`}`
            + `${r.moved.length ? `, WORLDS MOVED ${r.moved.join('; ')}` : ''}`
            + `${r.starClash ? ', STAR SLOT CLASH' : ''}${r.orreryErr ? ', ORRERY ' + r.orreryErr : ''}${r.clicked ? '' : ', BUTTON NOT FOUND'}`);
    });
    return bad.length;
}

(async () => {
    const browser = await chromium.launch();
    let bad = 0;
    const errors = [];

    const page = await openApp(browser);
    const fresh = await page.evaluate(async N => {
        hexStates.clear();
        window.confirm = () => true;
        setRandomSeed('TravellerMagnus');
        const hs = [];
        for (let r = 0; r < 40 && hs.length < N; r++) for (let q = 0; q < 32 && hs.length < N; q += 3) hs.push(getHexId(q, r));
        selectedHexes.clear();
        hs.forEach(h => { hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h); });
        await runMgT2EMacro(true);
        await new Promise(res => { const t = setInterval(() => { if (hs.every(h => hexStates.get(h) && hexStates.get(h).mgtSystem)) { clearInterval(t); res(); } }, 100); });
        selectedHexes.clear();
        return hs.filter(h => SystemEditor.canEdit(h));
    }, N_FRESH);
    const fr = await addAndCheck(page, fresh);
    judge(fr);
    bad += report('Fresh (MgT2E macro)', fr);
    errors.push(...page.errors);
    await page.context().close();

    const page2 = await openApp(browser);
    await page2.setInputFiles('#file-load-map', OLD_SAVE);
    await page2.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page2.waitForTimeout(4000);
    const old = await page2.evaluate(N => {
        const all = [...hexStates.keys()].sort().filter(h => { const s = hexStates.get(h); return s && s.mgtSystem && SystemEditor.canEdit(h); });
        const step = Math.max(1, Math.floor(all.length / N));
        return all.filter((h, i) => i % step === 0).slice(0, N);
    }, N_OLD);
    const ol = await addAndCheck(page2, old);
    judge(ol);
    bad += report('v0.13.3 save', ol);
    errors.push(...page2.errors);
    await page2.context().close();

    console.log(`\npage/console errors: ${errors.length}${errors.length ? '\n  ' + [...new Set(errors)].slice(0, 8).join('\n  ') : ''}`);
    const ok = bad === 0 && errors.length === 0 && fresh.length > 0 && old.length > 0;
    console.log(ok ? 'PASS' : 'FAIL');
    process.exitCode = ok ? 0 : 1;
    await browser.close();
})();
