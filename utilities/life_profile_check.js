// ---------------------------------------------------------------------------
// MgT2E HAND-SET LIFE PROFILE CHECK (Navigator Generator Issue #9, 2026-11-29)
//
// Proves that typing a life profile into the MgT2E system tree:
//   1. writes the four numbers (biomass, biocomplexity, biodiversity,
//      compatibility) as well as the string, and marks the string manual;
//   2. refuses input that is not four hex digits (the field reverts);
//   3. survives regeneration (generateBiospherics), including on a body whose
//      early-return path writes "0000", without changing any roll: resource
//      rating and habitability stay what the rolls gave (Sean: derived stats are
//      display-only) and the RNG stream for the rest of the hex is unchanged;
//   4. survives a save and reload;
// and that the v0.13.3 and v0.18.3 saves still load without errors.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/life_profile_check.js
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'life-'));
const F = {
    solo6: path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'),                  // v0.18.3
    v0133: path.join(REPO, 'sectors', 'solo_6_2026_05_31.json'),       // v0.13.3
};

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

async function openApp(browser) {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('dialog', d => { if (d.type() === 'alert') page.errors.push('ALERT: ' + d.message()); d.accept(); });
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.MgT2EWorldEngine);
    await page.evaluate(() => { window.showSaveFilePicker = undefined; });
    return { ctx, page };
}

async function load(page, file) {
    await page.evaluate(() => { hexStates.clear(); });
    await page.setInputFiles('#file-load-map', file);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(1500);
}

async function saveSingle(page) {
    const dl = page.waitForEvent('download');
    await page.evaluate(() => document.getElementById('btn-save-map').click());
    const d = await dl;
    const f = path.join(tmp, 'single_' + Date.now() + '.json');
    await d.saveAs(f);
    return f;
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    try {
        let { ctx, page } = await openApp(browser);
        await load(page, F.solo6);

        // Pick a hex whose MgT2E tree shows a top-level life profile input.
        const pick = await page.evaluate(() => {
            for (const [hexId, s] of hexStates) {
                if (!s || !s.mgtSystem || !s.mgtSystem.worlds) continue;
                openHexEditor(hexId);
                const root = document.getElementById('editor-mgt-system-root');
                const inp = [...root.querySelectorAll('input[data-mgt-field="lifeProfile"]')]
                    .find(i => i.dataset.mgtSubarray === undefined);
                if (inp) return { hexId, widx: parseInt(inp.dataset.mgtWidx, 10),
                                  before: inp.value, name: s.mgtSystem.worlds[inp.dataset.mgtWidx].name };
                if (typeof closeHexEditor === 'function') closeHexEditor();
            }
            return null;
        });
        check('found an MgT2E hex with a life profile input', pick, JSON.stringify(pick));
        if (!pick) throw new Error('no MgT2E hex');

        const setLife = (value) => page.evaluate(({ widx, value }) => {
            const root = document.getElementById('editor-mgt-system-root');
            const inp = [...root.querySelectorAll(`input[data-mgt-field="lifeProfile"][data-mgt-widx="${widx}"]`)]
                .find(i => i.dataset.mgtSubarray === undefined);
            inp.value = value;
            inp.dispatchEvent(new Event('change', { bubbles: true }));
            const w = hexStates.get(editingHexId).mgtSystem.worlds[widx];
            return { input: inp.value, lp: w.lifeProfile,
                     nums: [w.biomass, w.biocomplexity, w.biodiversity, w.compatibility],
                     manual: isManual(w, 'lifeProfile') };
        }, { widx: pick.widx, value });

        // 1. Valid input writes the string and the four numbers.
        let r = await setLife('57a4 ');
        check('edit writes string (upper-cased)', r.lp === '57A4' && r.input === '57A4', JSON.stringify(r));
        check('edit writes the four numbers', JSON.stringify(r.nums) === '[5,7,10,4]', JSON.stringify(r.nums));
        check('edit marks lifeProfile manual', r.manual, '');

        // 2. Bad input is refused and the field reverts.
        for (const bad of ['57A', '57A4B', '57G4', '']) {
            r = await setLife(bad);
            check(`refuses "${bad}"`, r.lp === '57A4' && r.input === '57A4' &&
                  JSON.stringify(r.nums) === '[5,7,10,4]', JSON.stringify(r));
        }

        // 3. Regeneration: run generateBiospherics on clones with the same seed,
        //    once without any manual life and once with two manual profiles
        //    (the picked world, and a gas giant / belt whose early return writes "0000").
        const regen = await page.evaluate(({ hexId, widx }) => {
            const s = hexStates.get(hexId);
            const strip = (sys) => {
                const walk = (l) => (l || []).forEach(b => {
                    if (Array.isArray(b._manualFields)) b._manualFields = b._manualFields.filter(f => f !== 'lifeProfile');
                    walk(b.moons);
                });
                walk(sys.worlds);
                return sys;
            };
            const base = strip(JSON.parse(JSON.stringify(s.mgtSystem)));
            const edited = JSON.parse(JSON.stringify(base));
            const ggIdx = edited.worlds.findIndex(w => w.type === 'Gas Giant' || w.type === 'Planetoid Belt');
            MgT2EWorldEngine.applyLifeProfile(edited.worlds[widx], '57A4'); markManual(edited.worlds[widx], 'lifeProfile');
            if (ggIdx >= 0) { MgT2EWorldEngine.applyLifeProfile(edited.worlds[ggIdx], '2111'); markManual(edited.worlds[ggIdx], 'lifeProfile'); }
            const run = (sys) => {
                reseedForHex(hexId);
                MgT2EWorldEngine.generateBiospherics(sys, {});
                return { worlds: sys.worlds.map(w => ({ lp: w.lifeProfile, rr: w.resourceRating, hab: w.habitability,
                            nums: [w.biomass, w.biocomplexity, w.biodiversity, w.compatibility] })),
                         after: rng() };
            };
            const a = run(base), b = run(edited);
            return { a, b, widx, ggIdx };
        }, pick);
        const W = regen.b.worlds[regen.widx], A = regen.a.worlds[regen.widx];
        check('regen keeps hand-set profile', W.lp === '57A4' && JSON.stringify(W.nums) === '[5,7,10,4]', JSON.stringify(W));
        check('regen: resource rating/habitability from rolls (display-only)', W.rr === A.rr && W.hab === A.hab,
              `edited rr ${W.rr} hab ${W.hab} / plain rr ${A.rr} hab ${A.hab}`);
        if (regen.ggIdx >= 0) {
            const G = regen.b.worlds[regen.ggIdx];
            check('regen keeps hand-set profile on an early-return body', G.lp === '2111' &&
                  JSON.stringify(G.nums) === '[2,1,1,1]', JSON.stringify(G));
        } else {
            check('regen early-return body (none in this hex)', true, 'skipped');
        }
        check('regen: RNG stream unchanged', regen.a.after === regen.b.after, `${regen.a.after} vs ${regen.b.after}`);
        const othersSame = regen.a.worlds.every((w, i) => i === regen.widx || i === regen.ggIdx ||
            JSON.stringify(w) === JSON.stringify(regen.b.worlds[i]));
        check('regen: other bodies unchanged', othersSame, '');

        // 4. Save and reload.
        const saved = await saveSingle(page);
        await ctx.close();
        ({ ctx, page } = await openApp(browser));
        await load(page, saved);
        r = await page.evaluate(({ hexId, widx }) => {
            const w = hexStates.get(hexId).mgtSystem.worlds[widx];
            return { lp: w.lifeProfile, nums: [w.biomass, w.biocomplexity, w.biodiversity, w.compatibility],
                     manual: isManual(w, 'lifeProfile') };
        }, pick);
        check('save/reload keeps profile, numbers and manual flag',
              r.lp === '57A4' && JSON.stringify(r.nums) === '[5,7,10,4]' && r.manual, JSON.stringify(r));
        check('no page errors (solo_6 run)', page.errors.length === 0, page.errors.join(' | '));
        await ctx.close();

        // 5. The v0.13.3 save still loads and opens an MgT2E hex cleanly.
        ({ ctx, page } = await openApp(browser));
        await load(page, F.v0133);
        const opened = await page.evaluate(() => {
            let n = 0;
            for (const [hexId, s] of hexStates) {
                if (!s || !s.mgtSystem) continue;
                openHexEditor(hexId); n++;
                if (n >= 5) break;
            }
            return n;
        });
        check('v0.13.3 save loads; MgT2E hexes open', opened > 0 && page.errors.length === 0,
              `opened ${opened}; ${page.errors.join(' | ')}`);
        await ctx.close();
    } catch (e) {
        check('harness', false, String(e && e.stack || e));
    } finally {
        await browser.close();
    }
    let fail = 0;
    for (const r of results) { if (!r.ok) fail++; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${r.detail && !r.ok ? '  — ' + r.detail : ''}`); }
    console.log(fail ? `\n${fail} FAILED` : `\nALL ${results.length} PASSED`);
    process.exit(fail ? 1 : 0);
})();
