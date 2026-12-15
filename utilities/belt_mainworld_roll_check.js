// ---------------------------------------------------------------------------
// MgT2E BELT-MAINWORLD BELT ROLL CHECK (v0.21.1, Sean 2026-12-12)
//
// WBH (via Sean's WBH bot): a size-0 mainworld does not force the 8+ "planetoid belts
// present" roll; the other belts are rolled as normal and the mainworld's home belt is +1.
// The PBG's B digit leaves the home belt out. The engine used to force the roll for a
// size-0 mainworld, so every belt-mainworld system got at least one other belt.
//
// Generates fresh top-down MgT2E systems for every hex of one sector under several master
// seeds and writes, per hex: mainworld size, sys.planetoidBelts, the number of separate
// Planetoid Belt bodies, and a fingerprint of the whole system.
//
//   node utilities/belt_mainworld_roll_check.js <out.json>            (record a run)
//   node utilities/belt_mainworld_roll_check.js <out.json> <base.json> (record + compare)
//
// Compare mode checks that (1) some belt-mainworld systems now have 0 other belts,
// (2) no belt-mainworld system's count disagrees with its bodies, (3) every hex whose
// mainworld is not size 0 is byte-identical to the base run, and (4) a belt mainworld is a
// belt, not a terrestrial: every rolled terrestrial is placed (one more when it was moved to a moon, by the
// replacement rule) and W = GG + PB + TP + 1. Run from the repo root with
// the hex-map server up (python -m http.server 8765).
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const SEEDS = ['TravellerMagnus', 'BeltCheckA', 'BeltCheckB'];

(async () => {
    const [outFile, baseFile] = process.argv.slice(2);
    if (!outFile) { console.error('usage: node belt_mainworld_roll_check.js <out.json> [base.json]'); process.exit(2); }
    const browser = await chromium.launch();
    const page = await (await browser.newContext()).newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => window.generateMgT2ESystemTopDown && typeof reseedForHex === 'function');

    const rows = await page.evaluate((SEEDS) => {
        window.isLoggingEnabled = false;
        const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
        const fp = sys => {
            const seen = new WeakSet();
            return hash(JSON.stringify(sys, (k, v) => {
                if (typeof v === 'object' && v !== null) { if (seen.has(v)) return '[cycle]'; seen.add(v); }
                return v;
            }));
        };
        const out = [];
        for (const seed of SEEDS) {
            setRandomSeed(seed);
            for (let r = 0; r < 40; r++) for (let q = 0; q < 32; q++) {
                const hexId = getHexId(q, r);
                const sys = generateMgT2ESystemTopDown(hexId);
                const mw = sys.worlds.find(w => w.type === 'Mainworld') || sys.mainworld || null;
                const mwSize = sys.mainworld ? sys.mainworld.size : (mw ? mw.size : null);
                out.push({
                    key: seed + '|' + hexId,
                    mwSize,
                    planetoidBelts: sys.planetoidBelts,
                    beltBodies: sys.worlds.filter(w => w.type === 'Planetoid Belt').length,
                    totalWorlds: sys.totalWorlds,
                    gasGiants: sys.gasGiants,
                    terrestrialPlanets: sys.terrestrialPlanets,
                    mwIsMoon: !!(sys.mainworld && sys.mainworld.isMoon),   // moved to a moon: the replacement rule adds a terrestrial
                    terrBodies: sys.worlds.filter(w => w.type === 'Terrestrial Planet' && !w.anomalousType).length,   // anomalous worlds are typed Terrestrial too
                    fp: fp(sys)
                });
            }
        }
        return out;
    }, SEEDS);

    fs.writeFileSync(outFile, JSON.stringify(rows));
    const belt = rows.filter(x => x.mwSize === 0);
    const dist = {};
    belt.forEach(x => { dist[x.beltBodies] = (dist[x.beltBodies] || 0) + 1; });
    console.log(`hexes ${rows.length}; belt mainworlds ${belt.length}; other-belt bodies per belt-MW system ${JSON.stringify(dist)}`);
    console.log(`belt-MW systems with 0 other belts: ${belt.filter(x => x.beltBodies === 0).length}`);
    console.log(`belt-MW count/body mismatches: ${belt.filter(x => x.planetoidBelts !== x.beltBodies).length}`);
    const terrOff = belt.filter(x => x.terrBodies !== x.terrestrialPlanets + (x.mwIsMoon ? 1 : 0)).length;
    const wOff = belt.filter(x => x.totalWorlds !== x.gasGiants + x.planetoidBelts + x.terrestrialPlanets + 1).length;
    console.log(`belt-MW systems placing fewer/more terrestrials than rolled: ${terrOff}; W not = GG+PB+TP+1: ${wOff}`);
    console.log(`page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 3).join(' | ') : ''}`);

    if (baseFile) {
        const base = new Map(JSON.parse(fs.readFileSync(baseFile, 'utf8')).map(x => [x.key, x]));
        let same = 0, diff = 0, beltChanged = 0;
        const diffs = [];
        rows.forEach(x => {
            const b = base.get(x.key);
            if (x.mwSize === 0) { if (!b || b.fp !== x.fp) beltChanged++; return; }
            if (b && b.fp === x.fp) same++; else { diff++; diffs.push(x.key); }
        });
        console.log(`non-belt-MW hexes identical to base: ${same}/${same + diff}${diff ? ' DIFFER: ' + diffs.slice(0, 10).join(', ') : ''}`);
        console.log(`belt-MW systems changed: ${beltChanged}/${belt.length}`);
        const ok = diff === 0 && errors.length === 0
            && belt.filter(x => x.beltBodies === 0).length > 0
            && belt.filter(x => x.planetoidBelts !== x.beltBodies).length === 0
            && terrOff === 0 && wOff === 0;
        console.log(ok ? 'PASS' : 'FAIL');
        process.exitCode = ok ? 0 : 1;
    }
    await browser.close();
})();
