// ---------------------------------------------------------------------------
// REGIONAL BASELINE - the v0.19.0.2 (terrain field version 3) safety net.
//
// Version 2's regional output must never change once version 3 exists, the
// same rule as version 1 (manifest §0.0.A). This harness records everything a
// field change could move, from a real saved map loaded through the real
// Load button, so a later run can prove version 2 is byte-identical.
//
// Run from the repo root:
//   node utilities/regional_baseline.js --build sectors/regional_v2_baseline.json
//       Generates the map in the app (MgT2E bottom-up, subsectors A and B,
//       master seed "RegionalBaseline", Tectonic), adds the pins, and saves it
//       through the app's own Save button. Run ONCE, before any v3 code.
//   node utilities/regional_baseline.js --map sectors/regional_v2_baseline.json --out base.json
//       Loads the map and records hashes.
//   node utilities/regional_baseline.js --map sectors/regional_v2_baseline.json --compare base.json
//       Loads the map, re-records, and reports every difference. Exit 1 on any.
//   --field-version N   after loading, force window.terrainFieldVersion = N
//                       (for v3 runs; globes must still match the v2 baseline)
//   --only globes       compare only the globe/flat-map hashes
//
// WHAT IS RECORDED, per body (the panel's own inputs, read from the hex
// accordion's VIEW WORLD IMAGE button exactly as hex_editor.js builds them):
//   * the field context's CDF and sea level
//   * the five derived sites (findSites, full precision)
//   * the locator map (buildGlobalPreview 420x210)
//   * the globe (renderPlanetHemispheres) and the mercator flat map, as pixels
//   * survey sheets at derived sites 1 and 2: elevation, lake levels, flow and
//     the rendered plate's pixels, plus lake-cell and river counts
// and, for every PINNED site, the exporter's sheet (ExportCore.renderRegionalSheet,
// the path HTML/Obsidian export use) as PNG bytes, with the clock frozen so the
// sheet's printed date cannot move the hash.
//
// Launch with --disable-gpu: plate pixels include antialiased labels and river
// strokes, which GPU and software rasterisers draw differently (manifest
// "A Gate Can Fail for the Environment"). Same-machine baselines only.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');

const SEED = 'RegionalBaseline';
const SUBSECTORS = ['1-A', '1-B'];
const FIXED_TIME = new Date('2026-11-26T12:00:00Z');
const PIN_DATE = '2026-11-26';

// Pins, by hex + body NAME (body identity is the name). `site` = put the pin on
// that derived site (0-based); otherwise at lat/lon.
const PINS = [
    { hexId: '1-A-0105', body: 'Denjoy',        slot: 0, site: 0 },
    { hexId: '1-A-0105', body: 'Denjoy',        slot: 3, lat: 10,  lon: 20,  label: 'Denjoy Coast' },
    { hexId: '1-A-0802', body: 'Josev VI',      slot: 0, site: 0 },   // not a mainworld
    { hexId: '1-B-1101', body: 'Igdir B-I-a',   slot: 1, site: 1 },   // a moon
    // An ice world. Hydrographics 10 puts the whole world under its sea
    // level, so findSites returns none - pinned by coordinates instead.
    { hexId: '1-B-1102', body: 'Alibunar A-II', slot: 0, lat: 55,  lon: -30, label: 'Alibunar Shelf' },
    { hexId: '1-A-0305', body: 'Nyuzen',        slot: 2, lat: -35, lon: 140, label: 'Nyuzen South' },
];

function arg(name) {
    const i = process.argv.indexOf(name);
    return i >= 0 ? process.argv[i + 1] : null;
}

async function boot() {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files'] });
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true });
    await context.addInitScript(s => { localStorage.setItem('traveller_gen_seed', s); }, SEED);
    await context.clock.setFixedTime(FIXED_TIME);
    const page = await context.newPage();
    page._errors = [];
    page.on('pageerror', e => page._errors.push(String(e)));
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined'
                                  && typeof window.getHexId === 'function');
    return { browser, page };
}

// ── --build ─────────────────────────────────────────────────────────────────
async function build(outFile) {
    const { browser, page } = await boot();
    await page.evaluate(HELPERS);
    const info = await page.evaluate(async (subs) => {
        selectedHexes.clear();
        for (let q = 0; q < 32; q++) for (let r = 0; r < 40; r++) {
            const id = getHexId(q, r);
            if (id && subs.some(s => id.startsWith(s + '-'))) selectedHexes.add(id);
        }
        const n = selectedHexes.size;
        await runMgT2EBottomUpMacro(false);
        // The macro generates in a setTimeout; wait until the system count settles.
        const count = () => [...hexStates.values()].filter(s => s && s.mgtSystem).length;
        let last = -1;
        for (let i = 0; i < 60; i++) {
            await new Promise(r => setTimeout(r, 500));
            const c = count();
            if (c > 0 && c === last) break;
            last = c;
        }
        return { selected: n, systems: count(), seed: masterSeed, fv: window.terrainFieldVersion };
    }, SUBSECTORS);
    if (info.fv !== 2) throw new Error('expected a new map on field version 2, got ' + info.fv);
    console.log('generated', JSON.stringify(info));

    const pinRes = await page.evaluate(({ pins, date }) => {
        const out = [];
        for (const p of pins) {
            const st = hexStates.get(p.hexId);
            const n = st && SystemViewer.normalizeSystem(st);
            // Confirm the body exists by name before pinning it.
            let body = null;
            (n && n.worlds || []).forEach(w => [w].concat(w.moons || [])
                .forEach(b => { if (b.name === p.body) body = b; }));
            if (!body) { out.push({ ...p, ok: false, reason: 'body not found' }); continue; }
            // Sites come from the panel's own inputs - see bodyInputs() below.
            const inp = window.__rb.bodyInputs(p.hexId, p.body, body.type === 'Mainworld');
            let lat = p.lat, lon = p.lon;
            if (p.site != null) {
                const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
                const s = TerrainField.findSites(S.ctx, S.seaLevel, 5, {
                    worldData: inp.worldData, planetReliefM: S.planetReliefM,
                    localReliefM: S.localReliefM })[p.site];
                if (!s) throw new Error('no derived site ' + p.site + ' on ' + p.hexId + ' ' + p.body
                                        + ' ' + JSON.stringify(inp.worldData) + ' sea ' + S.seaLevel);
                lat = s.lat; lon = s.lon;
            }
            // Keyed exactly as terrain_panel.js keys it: by the panel's own body name.
            const key = TerrainPins.bodyKey(masterSeed, p.hexId, TerrainPins.bodyNameOf(inp.worldData.name));
            const S2 = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
            const r = TerrainPins.setPin(key, p.slot, {
                lat, lon, widthKm: S2.widthKm,
                label: p.label || (p.body + ' ' + (p.slot + 1)), pinnedAt: date,
            });
            out.push({ hexId: p.hexId, body: p.body, slot: p.slot, ok: r.ok, reason: r.reason });
        }
        return out;
    }, { pins: PINS, date: PIN_DATE });
    console.log('pins', JSON.stringify(pinRes));
    if (pinRes.some(p => !p.ok)) throw new Error('a pin failed');

    // Save through the app's own Save button. Without showSaveFilePicker the
    // app falls back to a download, which Playwright can capture.
    await page.evaluate(() => { delete window.showSaveFilePicker; window.showSaveFilePicker = undefined; });
    const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 60000 }),
        page.evaluate(() => document.getElementById('btn-save-map').click()),
    ]);
    await dl.saveAs(outFile);
    console.log('saved', outFile, fs.statSync(outFile).size, 'bytes');
    if (page._errors.length) console.log('PAGE ERRORS', page._errors.slice(0, 5));
    await browser.close();
}

// ── In-page helpers, installed before build and record ──────────────────────
const HELPERS = function installHelpers() {
    const rb = {};
    // The regional panel's real inputs. Drives the app's own UI - the body's
    // VIEW WORLD IMAGE button in the hex accordion (or, for the mainworld,
    // openWorldImagePanel, which has its own builder), then the image panel's
    // Open Map button - and captures the (worldData, seed) that
    // openFlatMapPanel would hand to TerrainPanel.open. Nothing is re-derived
    // here, so the baseline cannot disagree with what a user's panel sees.
    rb.bodyInputs = function (hexId, name, isMainworld) {
        openHexEditor(hexId);
        if (editingHexId !== hexId) throw new Error('hex editor did not open ' + hexId);
        let cap = null;
        const orig = window.openFlatMapPanel;
        window.openFlatMapPanel = function (wd, seed) { cap = { worldData: wd, seed: seed }; };
        try {
            if (isMainworld) {
                openWorldImagePanel();
            } else {
                const btn = [...document.querySelectorAll('[data-action="open-ph"]')]
                    .find(b => (b.dataset.phName || '') === name);
                if (!btn) throw new Error('no VIEW WORLD IMAGE button for ' + hexId + ' ' + name);
                btn.click();
            }
            const panel = document.getElementById('world-image-panel');
            const open = panel && [...panel.querySelectorAll('button')].find(b => b.textContent === 'Open Map');
            if (!open) throw new Error('no Open Map button for ' + hexId + ' ' + name);
            open.click();
        } finally {
            window.openFlatMapPanel = orig;
            const left = document.getElementById('world-image-panel');
            if (left) left.remove();
            closeHexEditor();
        }
        if (!cap) throw new Error('Open Map did not reach openFlatMapPanel for ' + hexId + ' ' + name);
        if (isMainworld ? false : (cap.worldData.name !== name))
            throw new Error('captured the wrong body: ' + cap.worldData.name + ' for ' + name);
        return cap;
    };
    rb.allBodies = function () {
        const out = [];
        const ids = [...hexStates.keys()].sort();
        for (const hexId of ids) {
            const st = hexStates.get(hexId);
            if (!st || st.type !== 'SYSTEM_PRESENT') continue;
            const n = SystemViewer.normalizeSystem(st);
            if (!n) continue;
            (n.worlds || []).forEach(w => {
                [w].concat(w.moons || []).forEach(b => {
                    if (!ExportCore.canRenderImage(b)) return;
                    const rd = ExportCore.rendererData(b);
                    out.push({ hexId, name: b.name, mw: b.type === 'Mainworld',
                               hyd: +rd.hydrographics, K: rd.temperatureK,
                               type: TerrainRender.worldTypeOf(rd) });
                });
            });
        }
        return out;
    };
    function fnv(bytes) {
        // Two independent FNV-1a 32-bit lanes -> 64 bits of hash. Synchronous
        // and good enough to detect any byte change.
        let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
        for (let i = 0; i < bytes.length; i++) {
            a ^= bytes[i]; a = Math.imul(a, 0x01000193);
            b ^= bytes[i]; b = Math.imul(b, 0x01000193) ^ (b >>> 13);
        }
        return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0') + ':' + bytes.length;
    }
    rb.hashArr = function (arr) {
        if (!arr) return null;
        return fnv(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
    };
    rb.hashCanvas = function (cv) {
        return fnv(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data);
    };
    rb.hashBytes = function (u8) { return u8 ? fnv(u8) : null; };
    window.__rb = rb;
};

// ── record ──────────────────────────────────────────────────────────────────
async function record(mapFile, forceFv, only, fixedTargets) {
    const { browser, page } = await boot();
    await page.evaluate(HELPERS);
    // Load through the real Load button's file input.
    await page.setInputFiles('#file-load-map', mapFile);
    await page.waitForFunction(() => [...hexStates.values()].some(s => s && s.mgtSystem), null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const loadedFv = await page.evaluate(() => window.terrainFieldVersion);
    if (forceFv != null) await page.evaluate(v => { window.terrainFieldVersion = v; }, forceFv);

    const meta = await page.evaluate(() => ({
        seed: masterSeed, fv: window.terrainFieldVersion, app: APP_VERSION,
        continental: window.planetContinentalDefinition, coast: window.planetCoastlineComplexity,
        bodies: window.__rb.allBodies().length,
    }));
    meta.loadedFv = loadedFv;
    console.log('loaded', JSON.stringify(meta));

    // Which bodies: every wet temperate world (hydro >= 5, 270-305 K), plus the
    // first two of every other world type, so the site filters' "frozen worlds
    // keep today's picks" and the dry/airless paths are all covered.
    // A --compare run measures the BASELINE's bodies, never a fresh pick: the
    // world-type split depends on the field version, so re-picking on v1 or v3
    // would quietly compare a different set.
    const targets = await page.evaluate((fixed) => {
        const all = window.__rb.allBodies();
        if (fixed) {
            return fixed.map(k => {
                const b = all.find(x => (x.hexId + ' ' + x.name) === k);
                if (!b) throw new Error('baseline body missing from the map: ' + k);
                return b;
            });
        }
        const pick = all.filter(b => b.hyd >= 5 && b.K >= 270 && b.K <= 305);
        const seen = {};
        for (const b of all) {
            if (pick.includes(b)) continue;
            seen[b.type] = (seen[b.type] || 0) + 1;
            if (seen[b.type] <= 2) pick.push(b);
        }
        return pick;
    }, fixedTargets || null);
    console.log('bodies', targets.length);

    const result = { meta, bodies: {}, pinned: {} };
    for (const t of targets) {
        const r = await page.evaluate(({ t, only }) => {
            const rb = window.__rb;
            const inp = rb.bodyInputs(t.hexId, t.name, t.mw);
            const ms = masterSeed;
            const o = { type: t.type };
            // Globes and flat maps: must be identical on v2 and v3.
            const g = document.createElement('canvas'); g.width = 700; g.height = 300;
            PlanetRenderer.renderPlanetHemispheres(g, inp.worldData, inp.seed);
            o.globe = rb.hashCanvas(g);
            const f = document.createElement('canvas');
            PlanetRenderer.renderFlatMap(f, inp.worldData, inp.seed, { projection: 'mercator' });
            o.mercator = rb.hashCanvas(f);
            if (only === 'globes') return o;

            const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, ms);
            o.seaLevel = S.seaLevel;
            o.cdf = rb.hashArr(S.ctx.cdf instanceof Float32Array || S.ctx.cdf instanceof Float64Array
                               ? S.ctx.cdf : Float64Array.from(S.ctx.cdf));
            // The world goes in exactly as terrain_panel.js passes it, so a v3
            // run records the filtered sites the panel shows.
            o.sites = TerrainField.findSites(S.ctx, S.seaLevel, 5, {
                    worldData: inp.worldData, planetReliefM: S.planetReliefM,
                    localReliefM: S.localReliefM })
                .map(s => ({ lat: s.lat, lon: s.lon, h: s.h, relief: s.relief }));
            o.locator = rb.hashArr(TerrainField.buildGlobalPreview(S.ctx, 420, 210).height);
            const hydroOn = (window.terrainFieldVersion || 1) >= 2 && S.hydro >= 1;
            o.sheets = o.sites.slice(0, 2).map(s => {
                const W = 960, H = 640;
                const r = TerrainFrame.renderSheet({
                    ctx: S.ctx, worldData: inp.worldData, worldType: S.worldType, atmCode: S.atmCode,
                    seaLevel: S.seaLevel, planetRadiusKm: S.planetRadiusKm, planetReliefM: S.planetReliefM,
                    latDeg: s.lat, lonDeg: s.lon, widthKm: S.widthKm, W, H,
                    localReliefM: S.localReliefM, landformKm: S.landformKm, lightAltDeg: 38,
                    hydrology: hydroOn, labels: true,
                    masterSeed: ms, hexId: inp.seed, bodyName: TerrainPins.bodyNameOf(inp.worldData.name),
                });
                let lakeCells = 0;
                if (r.f.lakeLevel) for (let i = 0; i < r.f.lakeLevel.length; i++) if (r.f.lakeLevel[i] > 0) lakeCells++;
                return {
                    elev: rb.hashArr(r.f.elev), lake: rb.hashArr(r.f.lakeLevel),
                    flow: rb.hashArr(r.f.flow), plate: rb.hashCanvas(r.plate),
                    lakeCells, maxFlow: r.f.maxFlow,
                };
            });
            return o;
        }, { t, only });
        result.bodies[t.hexId + ' ' + t.name] = r;
        process.stdout.write('.');
    }
    console.log('');

    if (only !== 'globes') {
        // Pinned sheets, through the exporter's own path and world records.
        result.pinned = await page.evaluate(async () => {
            const rb = window.__rb, out = {};
            for (const [hexId, st] of [...hexStates.entries()].sort()) {
                if (!st || !st.terrainPins) continue;
                const n = SystemViewer.normalizeSystem(st);
                const worlds = (n && n.worlds) || [];
                for (let wi = 0; wi < worlds.length; wi++) {
                    const w = worlds[wi];
                    const bodies = [[w, `w${wi}`]].concat((w.moons || []).map((m, mi) => [m, `w${wi}-m${mi}`]));
                    for (const [b, fb] of bodies) {
                        for (const pin of ExportCore.pinnedSitesFor(hexId, b.name)) {
                            const bytes = await ExportCore.renderRegionalSheet(b, hexId, b.name, pin, fb);
                            out[`${hexId} ${b.name} #${pin.slot}`] = {
                                lat: pin.lat, lon: pin.lon, label: pin.label, png: rb.hashBytes(bytes),
                            };
                        }
                    }
                }
            }
            return out;
        });
        console.log('pinned sheets', Object.keys(result.pinned).length);
    }
    result.errors = page._errors.slice();
    if (page._errors.length) console.log('PAGE ERRORS', page._errors.slice(0, 5));
    await browser.close();
    return result;
}

function diff(a, b, p, out) {
    if (typeof a !== typeof b || (a === null) !== (b === null)) { out.push(`${p}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`); return; }
    if (a && typeof a === 'object') {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const k of keys) {
            if (!(k in a)) out.push(`${p}.${k}: (absent) -> present`);
            else if (!(k in b)) out.push(`${p}.${k}: present -> (absent)`);
            else diff(a[k], b[k], p + '.' + k, out);
        }
    } else if (a !== b) out.push(`${p}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
}

module.exports = { boot, HELPERS, SEED };
if (require.main === module) (async () => {
    const buildOut = arg('--build');
    if (buildOut) {
        if (fs.existsSync(buildOut)) {
            console.error(buildOut + ' exists; refusing to overwrite the baseline map.');
            process.exit(2);
        }
        await build(buildOut);
        return;
    }
    const map = arg('--map');
    if (!map) { console.log('usage: see the header of this file'); process.exit(2); }
    const fv = arg('--field-version') != null ? +arg('--field-version') : null;
    const only = arg('--only');
    const cmpFile = arg('--compare');
    const fixed = cmpFile ? Object.keys(JSON.parse(fs.readFileSync(cmpFile, 'utf8')).bodies) : null;
    const res = await record(map, fv, only, fixed);
    const outFile = arg('--out');
    const cmp = arg('--compare');
    if (outFile) {
        fs.writeFileSync(outFile, JSON.stringify(res, null, 1).replace(/\n/g, '\r\n'));
        console.log('wrote', outFile);
    }
    if (cmp) {
        const base = JSON.parse(fs.readFileSync(cmp, 'utf8'));
        const out = [];
        if (only === 'globes') {
            for (const k of Object.keys(base.bodies)) {
                const a = base.bodies[k], b = res.bodies[k] || {};
                diff({ globe: a.globe, mercator: a.mercator }, { globe: b.globe, mercator: b.mercator }, k, out);
            }
        } else {
            diff(base.bodies, res.bodies, 'bodies', out);
            diff(base.pinned, res.pinned, 'pinned', out);
        }
        if (res.errors.length) out.push('page errors: ' + res.errors.join(' | '));
        console.log(out.length ? 'DIFFERENCES ' + out.length : 'IDENTICAL to ' + cmp);
        out.slice(0, 60).forEach(l => console.log('  ' + l));
        process.exit(out.length ? 1 : 0);
    }
})().catch(e => { console.error(e); process.exit(1); });
