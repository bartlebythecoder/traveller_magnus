// ---------------------------------------------------------------------------
// LOOK COMPARE - v0.21.0 flowing rivers, step E5 (Sean, 2026-12-07).
//
// Draws the same regional sheets on several world looks (default v3 and v4)
// through the exporter's own path (ExportCore.renderRegionalSheet) and writes
// them side by side for Sean's review: wet, dry and mountain worlds. Under each
// sheet: rivers, river km, lake km2, climb and raised lakes, measured on the
// same field by river_climb_check.js's measureField.
//
// Run from the repo root (Playwright, --disable-gpu), ~1 min per column:
//   node utilities/look_compare.js [--map FILE] [--looks 3,4] [--out DIR]
//        [--sheet "HEX|Body|N"]...   (site N of 1-5; repeatable)
//   --map    default sectors/regional_v2_baseline.json
//   --looks  the columns, left to right: a field version, or "4@200" for
//            version 4 with BREACH_DEPTH_M forced to 200 m. TUNING ONLY: the
//            harness swaps a patched TerrainField.buildRegional in for that
//            column and puts the real one back; the app is never changed.
//   --out    default tmp/look_compare (gitignored); writes PNGs + index.html
// With no --sheet: the default set below, plus "mountain": the map's body with
// hyd >= 3 and the tallest local relief that the set doesn't already hold.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const { measureField } = require('./river_climb_check.js');

const DEFAULT_SHEETS = [
    // wet: the largest lake losses on the baseline after E4
    ['1-B-1408', 'Mina VI', 1, 'wet (hyd 9)'],
    ['1-B-1207', 'Chongzuo', 2, 'wet (hyd 9)'],
    ['1-A-0105', 'Denjoy', 1, 'temperate (hyd 7)'],
    // dry: the largest river losses
    ['1-A-0102', 'Weber V', 2, 'dry (hyd 1)'],
    ['1-A-0103', 'Rutland', 1, 'dry-ish (hyd 5)'],
];

function args() {
    const a = process.argv.slice(2), o = { sheet: [] };
    for (let i = 0; i < a.length; i++) {
        const k = a[i];
        if (k === '--map') o.map = a[++i];
        else if (k === '--looks') o.looks = a[++i];
        else if (k === '--out') o.out = a[++i];
        else if (k === '--sheet') o.sheet.push(a[++i]);
        else throw new Error('unknown argument ' + k);
    }
    o.map = path.resolve(REPO, o.map || 'sectors/regional_v2_baseline.json');
    o.out = path.resolve(REPO, o.out || 'tmp/look_compare');
    o.cols = (o.looks || '3,4').split(',').map(s => {
        const [v, br] = s.trim().split('@');
        return { key: s.trim(), v: +v, breach: br != null ? +br : null };
    });
    return o;
}
const colName = c => 'v' + c.v + (c.breach != null ? ' breach ' + c.breach + ' m' : '');

(async () => {
    const o = args();
    fs.mkdirSync(o.out, { recursive: true });
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined');
    await page.setInputFiles('#file-load-map', o.map);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
    await page.waitForTimeout(1500);
    await page.evaluate(src => { window.__measureField = (0, eval)('(' + src + ')'); }, measureField.toString());

    // Tuning columns: a patched copy of terrain_field.js per breach depth.
    const tfSrc = fs.readFileSync(path.join(REPO, 'js', 'terrain_field.js'), 'utf8');
    for (const c of o.cols) {
        if (c.breach == null) continue;
        const re = /const BREACH_DEPTH_M = \d+;/;
        if (!re.test(tfSrc)) throw new Error('BREACH_DEPTH_M not found in terrain_field.js');
        const src = tfSrc.replace('const TerrainField = (() => {', 'window.__TFB' + c.breach + ' = (() => {')
            .replace('window.TerrainField = TerrainField;', '')
            .replace(re, 'const BREACH_DEPTH_M = ' + c.breach + ';');
        await page.evaluate(s => { (0, eval)(s); }, src);
    }

    const want = o.sheet.length
        ? o.sheet.map(s => { const [h, b, n] = s.split('|'); return [h, b, +n || 1, '']; })
        : DEFAULT_SHEETS;

    const rows = await page.evaluate(async ({ want, cols, auto }) => {
        const realBuild = TerrainField.buildRegional;
        // Every renderable body on the map, by hex + name.
        const bodies = [];
        for (const hexId of [...hexStates.keys()].sort()) {
            const st = hexStates.get(hexId);
            if (!st || st.type !== 'SYSTEM_PRESENT') continue;
            const n = SystemViewer.normalizeSystem(st);
            if (!n) continue;
            (n.worlds || []).forEach((w, wi) => {
                [[w, 'w' + wi]].concat((w.moons || []).map((m, mi) => [m, 'w' + wi + '-m' + mi]))
                    .forEach(([b, fb]) => { if (ExportCore.canRenderImage(b)) bodies.push({ hexId, b, fb }); });
            });
        }
        const list = want.map(([h, name, n, why]) => ({ h, name, n, why }));
        if (auto) {
            // Mountain: the wet-enough body with the tallest local relief.
            let best = null;
            for (const x of bodies) {
                const rd = ExportCore.rendererData(x.b);
                if (!(+rd.hydrographics >= 3)) continue;
                if (list.some(q => q.h === x.hexId && q.name === x.b.name)) continue;
                const S = TerrainFrame.sheetSetup(rd, PlanetRenderer.imageSeed(x.hexId, x.b, x.fb), masterSeed);
                if (!best || S.localReliefM > best.r) best = { x, r: S.localReliefM, hyd: +rd.hydrographics };
            }
            if (best) list.push({ h: best.x.hexId, name: best.x.b.name, n: 1,
                                  why: 'mountain (relief ' + Math.round(best.r) + ' m, hyd ' + best.hyd + ')' });
        }
        const out = [];
        for (const it of list) {
            const x = bodies.find(q => q.hexId === it.h && q.b.name === it.name);
            if (!x) { out.push({ ...it, missing: true }); continue; }
            const rd = ExportCore.rendererData(x.b);
            const seed = PlanetRenderer.imageSeed(x.hexId, x.b, x.fb);
            const row = { ...it, hyd: +rd.hydrographics, img: {}, m: {} };
            for (const c of cols) {
                window.terrainFieldVersion = c.v;
                TerrainField.buildRegional = c.breach != null ? window['__TFB' + c.breach].buildRegional : realBuild;
                try {
                    const S = TerrainFrame.sheetSetup(rd, seed, masterSeed);
                    const site = TerrainField.findSites(S.ctx, S.seaLevel, 5, {
                        worldData: rd, planetReliefM: S.planetReliefM, localReliefM: S.localReliefM })[it.n - 1];
                    if (!site) continue;
                    const pin = { lat: site.lat, lon: site.lon, label: 'site ' + it.n };
                    const bytes = await ExportCore.renderRegionalSheet(x.b, x.hexId, x.b.name, pin, x.fb);
                    let s = '';
                    for (let i = 0; i < bytes.length; i += 0x8000) {
                        s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
                    }
                    row.img[c.key] = btoa(s);
                    // The measure, on the same field the sheet was drawn from.
                    const f = TerrainField.buildRegional({ ctx: S.ctx, latDeg: site.lat, lonDeg: site.lon,
                        widthKm: S.widthKm, planetRadiusKm: S.planetRadiusKm, W: 960, H: 640,
                        localReliefM: S.localReliefM, planetReliefM: S.planetReliefM, seaLevel: S.seaLevel,
                        landformKm: S.landformKm, erosionIterations: Math.round(960 * 640 * 0.18),
                        hydrology: S.hydro >= 1 });
                    row.m[c.key] = window.__measureField(f, S.planetReliefM * S.seaLevel, 0.01);
                } finally {
                    TerrainField.buildRegional = realBuild;
                }
            }
            out.push(row);
        }
        return out;
    }, { want, cols: o.cols, auto: !o.sheet.length });

    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fmt = n => n == null ? '' : Math.round(n).toLocaleString('en-GB');
    const cw = Math.floor(96 / o.cols.length);
    let html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>World look: ${esc(o.cols.map(colName).join(' | '))}</title>
<style>body{font:14px system-ui,sans-serif;margin:16px;background:#111;color:#ddd}
h2{margin:28px 0 6px;font-size:16px}.pair{display:flex;gap:8px}
figure{margin:0}figure img{width:${cw}vw;border:1px solid #333}
figcaption{font-size:12px;color:#aaa;margin-top:4px}</style></head><body>
<h1>World look, left to right: ${esc(o.cols.map(colName).join(' | '))}</h1>
<p>${esc(path.basename(o.map))}; regional sheets drawn by the exporter's own path. Climb = metres rivers rise on their way down (unique steps).</p>`;
    for (const r of rows) {
        if (r.missing) { html += `<h2>${esc(r.h)} ${esc(r.name)}: not found</h2>`; continue; }
        html += `<h2>${esc(r.h)} ${esc(r.name)}, site ${r.n} &mdash; ${esc(r.why || 'hyd ' + r.hyd)}</h2><div class="pair">`;
        for (const c of o.cols) {
            if (!r.img[c.key]) continue;
            const file = (r.h + ' ' + r.name + ' site ' + r.n + ' ' + colName(c) + '.png').replace(/[^\w .@-]/g, '_');
            fs.writeFileSync(path.join(o.out, file), Buffer.from(r.img[c.key], 'base64'));
            const m = r.m[c.key] || {};
            html += `<figure><img src="${encodeURI(file)}"><figcaption>${esc(colName(c))}: ${fmt(m.rivers)} rivers, ` +
                `${fmt(m.channelKm)} river km, ${fmt(m.lakeKm2)} km&sup2; lakes, climb ${fmt(m.climbUnique)} m, ` +
                `raised lakes ${fmt(m.raisedLakes)}</figcaption></figure>`;
        }
        html += '</div>';
    }
    html += '</body></html>';
    fs.writeFileSync(path.join(o.out, 'index.html'), html);
    for (const r of rows) {
        if (r.missing) { console.log('MISSING ' + r.h + ' ' + r.name); continue; }
        console.log(`${r.h} ${r.name} site ${r.n}: ` + o.cols.map(c => {
            const m = r.m[c.key] || {};
            return `${colName(c)}: ${fmt(m.channelKm)} km, ${fmt(m.lakeKm2)} km2, climb ${fmt(m.climbUnique)}`;
        }).join(' | '));
    }
    console.log('wrote ' + path.join(o.out, 'index.html') + '; page errors ' + errors.length);
    if (errors.length) console.log(errors.slice(0, 3).join('\n'));
    await browser.close();
    process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
