// ---------------------------------------------------------------------------
// RIVER ENDS CHECK - v0.21.0 flowing rivers, E5 (Sean, 2026-12-07).
//
// Where does each sheet's water end up? For a set of regional sheets on field
// version 4, follows every land cell's flowDown path to its end and reports the
// share of land (and the drawn-river km) that drains to:
//   sea          a sea cell on the sheet
//   edge         off the sheet's frame
//   closed lake  a lake with no outlet (a closed basin's lake, v4)
//   dry basin    a closed basin with no lake (a salt flat, v4)
// plus lake km2 and the closed-basin count. Used to judge v4's drainage against
// Earth's (humid land drains to the sea; closed basins are mostly arid).
// Measured 2026-12-07 (manifest §0.0.D, "Where v4 rivers end" and "gaps scaled
// by hydrographics").
//
// Run from the repo root (Playwright, --disable-gpu), ~1-2 min:
//   node utilities/river_ends_check.js [NAME=VALUE]
//   NAME=VALUE  TUNING ONLY: forces one `const NAME = number;` in a patched copy
//               of js/terrain_field.js (e.g. BREACH_DEPTH_M=400) and swaps its
//               buildRegional in for the run; the app is never changed.
// Sheets: sites 1-2 of the bodies in LIST on sectors/regional_v2_baseline.json.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const OVERRIDE = process.argv[2] || null;

const LIST = [
    ['1-B-1408', 'Mina VI'], ['1-B-1207', 'Chongzuo'], ['1-B-1202', 'Grenville'],   // hyd 9
    ['1-A-0105', 'Denjoy'], ['1-B-1009', 'Tinley Park'], ['1-A-0406', 'Henrietta A-VI'],   // hyd 7
    ['1-A-0103', 'Rutland'],   // hyd 5
    ['1-A-0102', 'Weber V'],   // hyd 1
];

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', d => d.accept());
    await page.goto('file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/'));
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined');
    await page.setInputFiles('#file-load-map', path.join(REPO, 'sectors', 'regional_v2_baseline.json'));
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    await page.waitForTimeout(1500);

    if (OVERRIDE) {
        const [name, value] = OVERRIDE.split('=');
        const re = new RegExp('const ' + name + ' = [0-9.]+;');
        let src = fs.readFileSync(path.join(REPO, 'js', 'terrain_field.js'), 'utf8');
        if (!re.test(src)) throw new Error(name + ' not found in terrain_field.js');
        src = src.replace('const TerrainField = (() => {', 'window.__TFK = (() => {')
                 .replace('window.TerrainField = TerrainField;', '')
                 .replace(re, 'const ' + name + ' = ' + value + ';');
        await page.evaluate(s => { (0, eval)(s); TerrainField.buildRegional = window.__TFK.buildRegional; }, src);
    }

    const res = await page.evaluate(LIST => {
        window.terrainFieldVersion = 4;
        const out = [];
        for (const [HEX, NAME] of LIST) {
            const n = SystemViewer.normalizeSystem(hexStates.get(HEX));
            let body = null, fb = null;
            (n.worlds || []).forEach((w, wi) => { if (w.name === NAME) { body = w; fb = 'w' + wi; } });
            if (!body) { out.push({ sheet: HEX + ' ' + NAME, missing: true }); continue; }
            const rd = ExportCore.rendererData(body);
            const S = TerrainFrame.sheetSetup(rd, PlanetRenderer.imageSeed(HEX, body, fb), masterSeed);
            const sites = TerrainField.findSites(S.ctx, S.seaLevel, 2, {
                worldData: rd, planetReliefM: S.planetReliefM, localReliefM: S.localReliefM });
            for (const site of sites) {
                const f = TerrainField.buildRegional({ ctx: S.ctx, latDeg: site.lat, lonDeg: site.lon,
                    widthKm: S.widthKm, planetRadiusKm: S.planetRadiusKm, W: 960, H: 640,
                    localReliefM: S.localReliefM, planetReliefM: S.planetReliefM, seaLevel: S.seaLevel,
                    landformKm: S.landformKm, erosionIterations: Math.round(960 * 640 * 0.18), hydrology: true });
                const W = f.W, H = f.H, N = W * H, sea = S.planetReliefM * S.seaLevel;
                const el = f.elev, fl = f.flow, dn = f.flowDown, lk = f.lakeLevel;
                if (!fl || !dn) continue;
                const minFlow = Math.max(60, N * 0.006);   // TerrainRivers.linesFromField's rule
                // Final fate of every cell: 0 sea, 1 edge, 2 closed lake, 3 dry basin.
                const fate = new Int8Array(N).fill(-1);
                for (let s = 0; s < N; s++) {
                    if (fate[s] >= 0) continue;
                    const st = [];
                    let c = s, g = 0;
                    while (c >= 0 && fate[c] < 0 && g++ < N) {
                        st.push(c);
                        if (el[c] < sea) { fate[c] = 0; break; }
                        const d = dn[c];
                        if (d < 0) {
                            const y = (c / W) | 0, x = c - y * W;
                            fate[c] = (x === 0 || y === 0 || x === W - 1 || y === H - 1) ? 1 : (lk && lk[c] > 0 ? 2 : 3);
                            break;
                        }
                        c = d;
                    }
                    const last = st[st.length - 1];
                    const v = fate[last] >= 0 ? fate[last] : (c >= 0 && fate[c] >= 0 ? fate[c] : 1);
                    for (const i of st) fate[i] = v;
                }
                const km = [0, 0, 0, 0], kmPx = f.metresPerPx / 1000;
                for (let i = 0; i < N; i++) {
                    const water = el[i] < sea || (lk && lk[i] > 0 && el[i] < lk[i]);
                    if (water || fl[i] < minFlow) continue;
                    km[fate[i]] += kmPx;
                }
                let lakeKm2 = 0, land = 0;
                const area = [0, 0, 0, 0];
                for (let i = 0; i < N; i++) {
                    if (lk && lk[i] > 0) lakeKm2 += kmPx * kmPx;
                    if (el[i] < sea) continue;
                    land++; area[fate[i]]++;
                }
                out.push({ sheet: HEX + ' ' + NAME, hyd: +rd.hydrographics, closed: f.closedBasins,
                           km: km.map(Math.round), pct: area.map(a => Math.round(100 * a / Math.max(1, land))),
                           lake: Math.round(lakeKm2) });
            }
        }
        return out;
    }, LIST);

    console.log((OVERRIDE ? 'override ' + OVERRIDE + '\n' : '') +
        'sheet                         hyd closed | river km to: sea  edge  lake  dry | land to: sea% edge% lake% dry% | lakes km2');
    for (const r of res) {
        if (r.missing) { console.log(r.sheet + ': not found'); continue; }
        console.log(r.sheet.padEnd(28), String(r.hyd).padStart(4), String(r.closed).padStart(6), '|',
            r.km.map(x => String(x).padStart(5)).join(' '), '|',
            r.pct.map(x => String(x).padStart(4)).join(' '), '|', String(r.lake).padStart(6));
    }
    console.log('page errors ' + errors.length);
    if (errors.length) console.log(errors.slice(0, 3).join('\n'));
    await browser.close();
    process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
