// ---------------------------------------------------------------------------
// FIELD IDENTITY CHECK - v0.21.0 flowing rivers, E3-E5 (Sean, 2026-12-07).
//
// A released world look must never change (CLAUDE.md, terrain_spec.md §3), so
// every v4 change to js/terrain_field.js must leave field versions 2 and 3
// byte-identical. This builds the same regional fields with an OLDER copy of
// terrain_field.js and the current one, and compares elev / flow / flowDown /
// lakeLevel byte for byte (hashed). Version 1 runs no hydrology. Quick (~1 min),
// so it is the everyday guard; regional_baseline.js remains the full release
// check (long, ask Sean first).
//
// Run from the repo root (Playwright, --disable-gpu):
//   node utilities/field_identity_check.js OLD_TERRAIN_FIELD.js [SHEETS] [VERSIONS]
//   OLD_TERRAIN_FIELD.js  the reference copy, e.g. the last committed one
//                         (Sean: git show HEAD:js/terrain_field.js > tmp/terrain_field.ref.js)
//                         or tmp/terrain_field.pre_v4_reference.js (kept 2026-12-07:
//                         the file just before E4, already proven identical to the
//                         original for versions 2 and 3)
//   SHEETS     how many wet sheets per version (default 10)
//   VERSIONS   comma list (default 2,3)
// Also fails if the current code reports closedBasins on a version below 4.
// Proven to fail 2026-12-07 with the v4 gate lowered to >= 3.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const OLD = process.argv[2] ? path.resolve(process.argv[2]) : null;
const NS = +(process.argv[3] || 10);
const VERSIONS = (process.argv[4] || '2,3').split(',').map(Number);
if (!OLD || !fs.existsSync(OLD)) {
    console.error('usage: node utilities/field_identity_check.js OLD_TERRAIN_FIELD.js [SHEETS] [VERSIONS]');
    process.exit(2);
}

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
    const oldSrc = fs.readFileSync(OLD, 'utf8')
        .replace('const TerrainField = (() => {', 'window.OldTerrainField = (() => {')
        .replace('window.TerrainField = TerrainField;', '');
    await page.evaluate(src => { (0, eval)(src); }, oldSrc);

    const res = await page.evaluate(({ NS, VERSIONS }) => {
        function fnv(arr) {
            if (!arr) return 'null';
            const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
            let a = 0x811c9dc5, b = 0x9e3779b9;
            for (let i = 0; i < u.length; i++) { a ^= u[i]; a = Math.imul(a, 16777619); b = Math.imul(b ^ u[i], 2246822519) ^ (b >>> 15); }
            return (a >>> 0).toString(16) + (b >>> 0).toString(16) + ':' + u.length;
        }
        // Wet bodies (hydrographics >= 1), first site of each, the first NS of them.
        const sheets = [];
        for (const hexId of [...hexStates.keys()].sort()) {
            const st = hexStates.get(hexId);
            if (!st || st.type !== 'SYSTEM_PRESENT') continue;
            const n = SystemViewer.normalizeSystem(st);
            if (!n) continue;
            (n.worlds || []).forEach((w, wi) => [[w, 'w' + wi]].concat((w.moons || []).map((m, mi) => [m, 'w' + wi + '-m' + mi]))
                .forEach(([b, fb]) => {
                    if (sheets.length >= NS || !ExportCore.canRenderImage(b)) return;
                    const rd = ExportCore.rendererData(b);
                    if (!(+rd.hydrographics >= 1)) return;
                    sheets.push({ hexId, name: b.name, rd, seed: PlanetRenderer.imageSeed(hexId, b, fb) });
                }));
        }
        const out = [];
        for (const fv of VERSIONS) {
            window.terrainFieldVersion = fv;
            for (const s of sheets) {
                const S = TerrainFrame.sheetSetup(s.rd, s.seed, masterSeed);
                const site = TerrainField.findSites(S.ctx, S.seaLevel, 1, { worldData: s.rd,
                    planetReliefM: S.planetReliefM, localReliefM: S.localReliefM })[0] || { lat: 0, lon: 0 };
                const o = { ctx: S.ctx, latDeg: site.lat, lonDeg: site.lon, widthKm: S.widthKm,
                    planetRadiusKm: S.planetRadiusKm, W: 960, H: 640, localReliefM: S.localReliefM,
                    planetReliefM: S.planetReliefM, seaLevel: S.seaLevel, landformKm: S.landformKm,
                    erosionIterations: Math.round(960 * 640 * 0.18), hydrology: true };
                const a = OldTerrainField.buildRegional(o), b = TerrainField.buildRegional(o);
                const diff = ['elev', 'flow', 'flowDown', 'lakeLevel'].filter(k => fnv(a[k]) !== fnv(b[k]));
                out.push({ fv, sheet: s.hexId + ' ' + s.name, diff, closed: b.closedBasins });
            }
        }
        return out;
    }, { NS, VERSIONS });

    let bad = 0;
    for (const r of res) {
        const ok = r.diff.length === 0 && (r.fv >= 4 || r.closed == null);
        if (!ok) bad++;
        console.log((ok ? 'SAME ' : 'DIFF ') + 'v' + r.fv + ' ' + r.sheet + (ok ? '' : ' ' + JSON.stringify(r)));
    }
    console.log(`${res.length - bad}/${res.length} identical; page errors ${errors.length}`);
    if (errors.length) console.log(errors.slice(0, 3).join('\n'));
    await browser.close();
    process.exit(bad || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
