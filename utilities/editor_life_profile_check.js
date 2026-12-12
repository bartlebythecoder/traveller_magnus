// ---------------------------------------------------------------------------
// MgT2E SYSTEM EDITOR LIFE PROFILE CHECK (v0.21.0 Tier 3 finding, 2026-12-11)
//
// Proves that a System Editor Preview + Save keeps, on an MgT2E mainworld (a planet or a
// moon):
//   1. a hand-set life profile (typed, or pinned by an Earth-like expand): the value, and
//      its manual mark;
//   2. the user-added Earth-like code Ea, in the mainworld's codes and the hex's codes;
//   3. Sa in the hex's codes for a moon mainworld;
// and that a mainworld without Ea does not gain it.
// Three sets of 12 hexes: Ea expanded with 7B6C; plain with a hand-set 5A5A; plain + Sa.
//
// Run from the repo root:  node utilities/editor_life_profile_check.js
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', d => { if (d.type() === 'alert') errors.push('ALERT: ' + d.message()); d.accept(); });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof hexStates !== 'undefined' && typeof SystemEditor !== 'undefined' &&
        typeof MgT2ESocioEngine !== 'undefined');
    const closeViewer = () => page.evaluate(() => { try { if (SystemViewer.isOpen()) SystemViewer.close(); } catch (e) {} });

    let lunarSeen = 0;
    for (const variant of ['ea', 'plain', 'plainSa']) {
        await closeViewer();
        await page.evaluate(variant => {
            hexStates.clear();
            for (let i = 0; i < 12; i++) {
                const hexId = getHexId(i % 8, Math.floor(i / 8));
                reseedForHex(hexId);
                const mw = MgT2ESocioEngine.generateMainworldUWP(hexId);
                mw.size = 7; mw.atm = 6; mw.atmCode = 6; mw.hydro = 6; mw.hydroCode = 6;
                const c = MgT2ESocioEngine.calculateMgT2ETradeCodes(mw).filter(c => c !== 'Sa');
                if (variant === 'ea') c.push('Ea');
                if (variant === 'plainSa') c.push('Sa');
                mw.tradeCodes = c; mw.isMoon = false;
                hexStates.set(hexId, { type: 'SYSTEM_PRESENT', name: mw.name, mgt2eData: mw });
            }
            selectedHexes.clear();
            for (const h of hexStates.keys()) selectedHexes.add(h);
            document.getElementById('ctx-expand-physical-mgt2e').click();
        }, variant);
        await page.waitForSelector('#expand-tc-modal');
        await page.evaluate(mode => { document.querySelector('input[name="expand-tc-mode"][value="' + mode + '"]').checked = true; },
            variant === 'plainSa' ? 'add' : 'recalc');
        if (await page.$('#expand-ea-life:visible')) await page.fill('#expand-ea-life', '7B6C');
        await page.evaluate(() => document.getElementById('expand-tc-go').click());
        await page.waitForFunction(() => [...hexStates.values()].every(s => s.mgtSystem), null, { timeout: 120000 });
        await page.waitForTimeout(500);
        await closeViewer();
        const ids = await page.evaluate(() => [...hexStates.keys()]);
        const mwOf = () => page.evaluate(ids => ids.map(h => {
            const s = hexStates.get(h); let mw = null;
            const f = l => { for (const w of l || []) { if (w.type === 'Mainworld' || w.isLunarMainworld) { mw = w; return true; } if (w.moons && f(w.moons)) return true; } return false; };
            f(s.mgtSystem.worlds);
            return { h, lunar: !!(mw && (mw.isLunarMainworld || mw.isMoon)), codes: (mw.tradeCodes || []).slice().sort().join(','),
                life: mw.lifeProfile, manual: (mw._manualFields || []).includes('lifeProfile'),
                hex: (s.mgt2eData.tradeCodes || []).slice().sort().join(',') };
        }), ids);
        if (variant !== 'ea') {
            // a hand-set profile, to test the manual-field path without Ea
            await page.evaluate(ids => ids.forEach(h => {
                const s = hexStates.get(h); let mw = null;
                const f = l => { for (const w of l || []) { if (w.type === 'Mainworld' || w.isLunarMainworld) { mw = w; return true; } if (w.moons && f(w.moons)) return true; } return false; };
                f(s.mgtSystem.worlds);
                MgT2EWorldEngine.applyLifeProfile(mw, '5A5A');
                mw._manualFields = (mw._manualFields || []).concat('lifeProfile');
            }), ids);
        }
        const before = await mwOf();
        let opened = 0;
        for (const h of ids) {
            await closeViewer();
            await page.evaluate(h => SystemEditor.openEdit(h), h);
            await page.waitForTimeout(300);
            const prev = page.locator('button:visible:text-is("Preview")').first();
            if (await prev.count()) opened++;
            await prev.click(); await page.waitForTimeout(300);
            await page.locator('button:visible:text-is("Save")').first().click(); await page.waitForTimeout(500);
        }
        const after = await mwOf();
        check(`${variant}: the editor opened on all 12 hexes`, opened === 12, `${opened}/12`);
        const want = variant === 'ea' ? '7B6C' : '5A5A';
        const bad = (fn) => before.map((b, i) => fn(b, after[i]) ? null : `${b.h} ${JSON.stringify(b)} -> ${JSON.stringify(after[i])}`).filter(Boolean);
        let d;
        d = bad((b, a) => b.life === want && a.life === want && a.manual);
        check(`${variant}: profile ${want} kept and still manual`, !d.length, d.slice(0, 2).join(' | '));
        d = bad((b, a) => a.codes === b.codes);
        check(`${variant}: mainworld codes unchanged`, !d.length, d.slice(0, 2).join(' | '));
        d = bad((b, a) => a.hex === b.hex);
        check(`${variant}: hex codes unchanged`, !d.length, d.slice(0, 2).join(' | '));
        d = bad((b, a) => (variant === 'ea') === a.hex.split(',').includes('Ea'));
        check(`${variant}: Ea ${variant === 'ea' ? 'kept' : 'not added'}`, !d.length, d.slice(0, 2).join(' | '));
        d = bad((b, a) => !a.lunar || a.hex.split(',').includes('Sa'));
        check(`${variant}: moon mainworlds keep Sa in the hex codes`, !d.length, d.slice(0, 2).join(' | '));
        lunarSeen += after.filter(a => a.lunar).length;
    }
    check('moon mainworlds were in the sample', lunarSeen > 0, `${lunarSeen}`);
    check('no page errors', !errors.length, errors.slice(0, 3).join(' | '));

    let pass = 0;
    for (const r of results) { if (r.ok) pass++; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${r.detail ? '  (' + r.detail + ')' : ''}`); }
    console.log(`\n${pass}/${results.length} passed`);
    await browser.close();
    process.exit(pass === results.length ? 0 : 1);
})();
