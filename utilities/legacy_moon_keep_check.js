// ---------------------------------------------------------------------------
// OLD-SAVE MOONS KEPT AS SAVED (System Editor test plan B.1.1, v0.21.1 changelog item 31)
//
// Older saves (v0.13.3, v0.18.3) placed moons beyond the WBH Hill limit (317 moons on 150 bodies
// per save). The engine's Roche Shred pass destroyed them as soon as their host was edited
// (Sean: "Yes, keep as saved", 2026-12-13). Checks, with the real editor buttons:
//   A  +Ring on every moon host of the sample hexes, Save: no moon lost; no _savedHillPd saved
//      and no moon's saved distance (pd) changes (1.25 pd spacing: Sean "Yes, keep them")
//   B  the same again after that Save: still none lost or moved
//   C  18-A-0103 Stratton Saint Mar III moved inward (Orbit # - 0.5): its limit shrinks and the
//      rule applies again (moons lost, none left beyond the limit)
//   D  12 fresh macro hexes, +Ring on every moon host: none lost, moved or added, nothing leaked
//
//   node utilities/legacy_moon_keep_check.js [save.json=sectors/solo_6_2026_05_31.json] [N=40]
//
// Run from the repo root with the hex-map server up (python -m http.server 8765). About 3 min.
// DUMP=<file.json> writes the fresh hexes' bodies after the edits (for a fix on/off compare).
// ---------------------------------------------------------------------------
const fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..');
const SAVE = path.resolve(REPO, process.argv[2] || path.join('sectors', 'solo_6_2026_05_31.json'));
const N = parseInt(process.argv[3] || '40', 10);
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const HOSTREGEX = h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![-\\w])';

async function openApp(browser) {
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto('http://localhost:8765/hex_map.html');
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined' && typeof runMgT2EMacro === 'function');
    await page.evaluate(() => { window.isLoggingEnabled = false; });
    return page;
}
const btn = (page, label) => page.evaluate(l => [...document.querySelectorAll('#se-editor-panel button')].find(x => x.textContent.trim() === l).click(), label);
async function save(page) {
    await btn(page, 'Save');
    await page.waitForFunction(() => !document.getElementById('se-editor-panel'), null, { timeout: 15000 });
    await page.waitForTimeout(200);
}
const moonNames = (page, hex) => page.evaluate(h => { const out = []; hexStates.get(h).mgtSystem.worlds.forEach(w => (w.moons || []).forEach(m => out.push(m.name))); return out; }, hex);
// Each moon's saved distance (pd) by name.
const moonPds = (page, hex) => page.evaluate(h => { const out = {}; hexStates.get(h).mgtSystem.worlds.forEach(w => (w.moons || []).forEach(m => { out[m.name] = m.pd; })); return out; }, hex);

// +Ring on every moon host of the hex, then Save. Returns { lost[], clicks }.
async function ringAll(page, hex) {
    const before = await moonNames(page, hex);
    const pdBefore = await moonPds(page, hex);
    const hosts = await page.evaluate(h => {
        if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
        const hs = hexStates.get(h).mgtSystem.worlds.filter(w => w.moons && w.moons.length && w.type !== 'Belt' && w.type !== 'Planetoid Belt').map(w => w.name);
        SystemEditor.openEdit(h);
        return document.getElementById('se-editor-panel') ? hs : null;
    }, hex);
    if (!hosts) return { lost: ['NOT OPENED'], clicks: 0 };
    let clicks = 0;
    for (const host of hosts) {
        if (await page.evaluate(re => {
            const r = new RegExp(re);
            const sum = [...document.querySelectorAll('#se-editor-panel summary')].find(s => [...s.querySelectorAll('span')].some(x => r.test(x.textContent)) && [...s.querySelectorAll('button')].some(b => b.textContent.trim() === '+Ring'));
            if (!sum) return false;
            [...sum.querySelectorAll('button')].find(b => b.textContent.trim() === '+Ring').click();
            return true;
        }, HOSTREGEX(host))) clicks++;
        await page.waitForTimeout(120);
    }
    await save(page);
    const after = new Set(await moonNames(page, hex));
    const pdAfter = await moonPds(page, hex);
    const moved = before.filter(n => after.has(n) && Math.abs((pdAfter[n] ?? NaN) - (pdBefore[n] ?? NaN)) > 1e-9).map(n => `${n} ${pdBefore[n]} -> ${pdAfter[n]}`);
    const added = [...after].filter(n => !before.includes(n));
    return { lost: before.filter(n => !after.has(n)), added, moved, clicks, hosts: hosts.length };
}
const leaks = page => page.evaluate(() => { let n = 0; hexStates.forEach(s => { if (s && s.mgtSystem) JSON.stringify(s.mgtSystem, (k, v) => { if (k === '_savedHillPd') n++; return v; }); }); return n; });

(async () => {
    const browser = await chromium.launch();
    let fails = 0;
    const say = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };

    // ---- Old save ----
    const page = await openApp(browser);
    await page.setInputFiles('#file-load-map', SAVE);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(4000);
    const hexes = await page.evaluate(N => {
        const all = [...hexStates.keys()].filter(h => { const s = hexStates.get(h); return s && s.mgtSystem && SystemEditor.canEdit(h); }).sort();
        const multi = all.filter(h => hexStates.get(h).mgtSystem.stars.length > 1), single = all.filter(h => hexStates.get(h).mgtSystem.stars.length <= 1);
        const pick = (a, n) => Array.from({ length: Math.min(n, a.length) }, (_, i) => a[Math.floor(i * a.length / Math.min(n, a.length))]);
        return [...new Set([...pick(multi, Math.ceil(N / 2)), ...pick(single, Math.floor(N / 2)), '18-A-0103', '18-A-0207', '18-A-0301'])];
    }, N);
    // A: first edit on every host
    let lostA = [], movedA = [], clicksA = 0;
    for (const h of hexes) { const r = await ringAll(page, h); clicksA += r.clicks; r.lost.forEach(n => lostA.push(h + ' ' + n)); r.moved.forEach(n => movedA.push(h + ' ' + n)); r.added.forEach(n => movedA.push(h + ' ADDED ' + n)); }
    say(lostA.length === 0, `A  +Ring on ${clicksA} moon hosts in ${hexes.length} old-save hexes, Save: moons lost ${lostA.length}${lostA.length ? ' e.g. ' + lostA.slice(0, 4).join('; ') : ''}`);
    say(await leaks(page) === 0, `A  no _savedHillPd in any saved system (found ${await leaks(page)})`);
    // B: a second edit + Save after the first Save (durable: nothing new is saved)
    say(movedA.length === 0, `A  moons whose saved distance (pd) changed, or added: ${movedA.length}${movedA.length ? ' e.g. ' + movedA.slice(0, 4).join('; ') : ''}`);
    let lostB = [], movedB = [];
    for (const h of hexes) { const r = await ringAll(page, h); r.lost.forEach(n => lostB.push(h + ' ' + n)); r.moved.forEach(n => movedB.push(h + ' ' + n)); }
    say(lostB.length === 0, `B  second +Ring round + Save on the same hexes: moons lost ${lostB.length}${lostB.length ? ' e.g. ' + lostB.slice(0, 4).join('; ') : ''}`);
    say(movedB.length === 0, `B  moons whose distance changed in the second round: ${movedB.length}${movedB.length ? ' e.g. ' + movedB.slice(0, 4).join('; ') : ''}`);
    // C: move Stratton Saint Mar III inward (Orbit # - 2): its Hill limit shrinks, so the rule applies again
    const c = await page.evaluate(() => {
        const h = '18-A-0103', host = 'Stratton Saint Mar III';
        if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
        const w = hexStates.get(h).mgtSystem.worlds.find(x => x.name === host);
        const before = { n: w.moons.length, hill: w.hillSpanPd, au: w.au, orbit: w.orbitId };
        SystemEditor.openEdit(h);
        const det = [...document.querySelectorAll('#se-editor-panel details')].find(d => { const s = d.querySelector('summary'); return s && /Stratton Saint Mar III(?![-\w])/.test(s.textContent) && [...s.querySelectorAll('button')].some(b => b.textContent.trim() === '+Ring'); });
        if (!det) return { err: 'no host panel' };
        det.open = true;
        const inp = [...det.querySelectorAll('label')].find(l => l.textContent === 'Orbit #:').parentElement.querySelector('input');
        before.input = inp.value;
        inp.value = String(Math.max(0.5, parseFloat(inp.value) - 0.5));
        inp.dispatchEvent(new Event('change'));
        return before;
    });
    await page.waitForTimeout(400);
    await save(page);
    const cAfter = await page.evaluate(() => { const w = hexStates.get('18-A-0103').mgtSystem.worlds.find(x => x.name === 'Stratton Saint Mar III'); return { n: w.moons.length, hill: w.hillSpanPd, au: w.au, beyond: w.moons.filter(m => m.type !== 'Mainworld' && m.pd > w.hillSpanPd).map(m => m.name + '@' + m.pd.toFixed(1)) }; });
    say(!c.err && cAfter.au < c.au && cAfter.hill < 78 && cAfter.n < c.n && cAfter.beyond.length === 0,
        `C  host moved inward (Orbit # ${c.input} -> lower, AU ${c.au} -> ${cAfter.au}): limit 78 -> ${cAfter.hill}, moons ${c.n} -> ${cAfter.n}, unprotected moons left beyond the limit: ${cAfter.beyond.length}${c.err ? ' ERR ' + c.err : ''}`);
    say(page.errors.length === 0, `old save: page/console errors ${page.errors.length}${page.errors.length ? ' ' + page.errors.slice(0, 3).join(' | ') : ''}`);
    await page.context().close();

    // ---- D: fresh hexes (macro), +Ring on every host: dump moons for a fix on/off compare ----
    const p2 = await openApp(browser);
    const fresh = await p2.evaluate(async () => {
        setRandomSeed('TravellerMagnus'); hexStates.clear(); selectedHexes.clear();
        const ids = []; for (let i = 0; i < 12; i++) { const h = getHexId(1 + (i % 4) * 3, 1 + Math.floor(i / 4) * 4); ids.push(h); hexStates.set(h, { type: 'SYSTEM_PRESENT' }); selectedHexes.add(h); }
        window.confirm = () => true; await runMgT2EMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h) && hexStates.get(h).mgtSystem)) { clearInterval(t); r(); } }, 100); });
        selectedHexes.clear(); return ids;
    });
    let lostD = 0, clicksD = 0, movedD = [];
    for (const h of fresh) { const r = await ringAll(p2, h); lostD += r.lost.length; clicksD += r.clicks; r.moved.forEach(n => movedD.push(h + ' ' + n)); r.added.forEach(n => movedD.push(h + ' ADDED ' + n)); }
    const freshDump = await p2.evaluate(ids => ids.map(h => hexStates.get(h).mgtSystem.worlds.map(w => ({ n: w.name, moons: w.moons || [], rings: (w.rings || []).length }))), fresh);
    say(lostD === 0, `D  +Ring on ${clicksD} moon hosts in 12 fresh hexes: moons lost ${lostD}`);
    // Generation rolls extra moons for an edited host and drops them before Save; the 1.25 pd
    // spacing used to push saved moons off those (Daun III-a 4.45 -> 4.88).
    say(movedD.length === 0, `D  fresh moons moved or added: ${movedD.length}${movedD.length ? ' e.g. ' + movedD.slice(0, 4).join('; ') : ''}`);
    say(await leaks(p2) === 0, `D  no _savedHillPd in fresh saved systems`);
    say(p2.errors.length === 0, `fresh: page/console errors ${p2.errors.length}`);
    if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(freshDump));
    console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
    await browser.close();
})();
