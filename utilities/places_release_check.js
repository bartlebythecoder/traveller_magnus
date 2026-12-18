// ---------------------------------------------------------------------------
// WORLD PLACES - RELEASE 1 VERIFICATION (v0.20.0, WP6)
//
// The end-to-end check of world_places_spec.md §11.2 WP6, in the running app:
//   1. Places are added, edited and deleted through the real UI on BOTH maps
//      (the regional map panel and the whole-world locator), with real mouse
//      clicks, plus one place per render-proof body and a custom category.
//   2. The 25-render proof: four flat projections and the hemispheres for five
//      bodies of different world types, plus each body's regional sheet, are
//      byte-identical before and after the places go on.
//   3. Exports: HTML and Obsidian, Referee and Players, for the subsectors that
//      hold the places. Since the v0.20.0 regional map rework every place gets
//      a regional sheet (GM-only ones at Referee only), so: nothing is removed;
//      the only members added are those sheets, exactly one per place the
//      export may show; the only members changed are pages and sheets (no
//      world image, system sheet or orrery moves); no old name of an edited or
//      deleted place and no custom category label appears anywhere; and no
//      GM-only place's name appears anywhere in a players' export.
//   4. `places` is not in HEX_VIEW_STATE_KEYS, and stripHexViewState keeps it.
//   5. Round trips: the single-file save, the IndexedDB autosave across a
//      reload, the saved file loaded in a fresh browser, and the chunked writer
//      and reader all give back exactly the places and pins that were made
//      (the baseline's six pins become places on load and stay in the file).
//   6. Old saves (solo_6_2026_11_15.json v0.18.3, solo_6_2026_05_31.json v0.13.3) load
//      with no errors and no places, accept a new place, and keep it through a
//      save and load.
//
// Run from the repo root, with the hex-map server up (python -m http.server 8765):
//   node utilities/places_release_check.js            (~10 min)
//   node utilities/places_release_check.js --keep sectors/places_release1_sample.json
// Loads sectors/regional_v2_baseline.json under its own master seed, with the
// clock frozen so an export's printed date cannot move its bytes.
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';
const MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const OLD = [
    ['solo_6_2026_11_15.json (v0.18.3)', path.join(REPO, 'sectors', 'solo_6_2026_11_15.json')],
    ['solo_6_2026_05_31.json (v0.13.3)', path.join(REPO, 'sectors', 'solo_6_2026_05_31.json')],
];
const SEED = 'RegionalBaseline';
const FIXED_TIME = new Date('2026-11-26T12:00:00Z');
const SUBS = [[1, 'A'], [1, 'B']];
const EXPORTS = [['html', 'gm'], ['html', 'player'], ['obsidian', 'gm'], ['obsidian', 'player']];
const CAT = { key: null, label: 'Glimmerwyrd Monolith', icon: '◆', color: '#c49a3a' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'places-wp6-'));
// --keep <file>: also copy the single-file save (the map with every WP6 place on
// it) to <file>. sectors/places_release1_sample.json was made this way, for
// ss6_navigator's WP10.
const KEEP = process.argv.includes('--keep') ? path.resolve(process.argv[process.argv.indexOf('--keep') + 1]) : null;

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

// Every name that must never reach an export: what is on the map at the end,
// plus every name a place had before it was renamed or deleted.
const everNamed = new Set([CAT.label]);

function fnv(bytes) {
    let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
    for (let i = 0; i < bytes.length; i++) {
        a ^= bytes[i]; a = Math.imul(a, 0x01000193);
        b ^= bytes[i]; b = Math.imul(b, 0x01000193) ^ (b >>> 13);
    }
    return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0') + ':' + bytes.length;
}
// The exporters write STORED (uncompressed) ZIPs, so local headers suffice.
function readZip(buf) {
    const out = new Map();
    let pos = 0;
    while (pos + 4 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
        const size = buf.readUInt32LE(pos + 18);
        const nameLen = buf.readUInt16LE(pos + 26), extraLen = buf.readUInt16LE(pos + 28);
        const name = buf.toString('utf8', pos + 30, pos + 30 + nameLen);
        const at = pos + 30 + nameLen + extraLen;
        out.set(name, buf.subarray(at, at + size));
        pos = at + size;
    }
    return out;
}
// Key-sorted JSON, so two equal objects compare equal whatever their key order.
function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v);
}
const placesOfFile = j => {
    const o = {};
    // A chunked part holds hexStates as [hexId, state] pairs (io_manager.js).
    const hs = Array.isArray(j.hexStates) ? j.hexStates : Object.entries(j.hexStates || {});
    for (const [h, s] of hs) if (s && s.places) o[h] = s.places;
    return o;
};
const pinsOfFile = j => {
    const o = {};
    for (const [h, s] of Object.entries(j.hexStates || {})) if (s && s.terrainPins) o[h] = s.terrainPins;
    return o;
};

const HELPERS = function installHelpers() {
    const pc = {};
    pc.bodyInputs = function (hexId, name, isMainworld) {
        openHexEditor(hexId);
        if (editingHexId !== hexId) throw new Error('hex editor did not open ' + hexId);
        let cap = null;
        const orig = window.openFlatMapPanel;
        window.openFlatMapPanel = function (wd, seed) { cap = { worldData: wd, seed: seed }; };
        try {
            if (isMainworld) openWorldImagePanel();
            else {
                const btn = [...document.querySelectorAll('[data-action="open-ph"]')]
                    .find(b => (b.dataset.phName || '') === name);
                if (!btn) throw new Error('no VIEW WORLD IMAGE button for ' + hexId + ' ' + name);
                btn.click();
            }
            const panel = document.getElementById('world-image-panel');
            const open = panel && [...panel.querySelectorAll('button')].find(b => b.textContent === 'Open Map');
            if (!open) throw new Error('no Open Map button');
            open.click();
        } finally {
            window.openFlatMapPanel = orig;
            const left = document.getElementById('world-image-panel');
            if (left) left.remove();
            closeHexEditor();
        }
        if (!cap) throw new Error('Open Map did not reach openFlatMapPanel');
        return cap;
    };
    function fnv(bytes) {
        let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
        for (let i = 0; i < bytes.length; i++) {
            a ^= bytes[i]; a = Math.imul(a, 0x01000193);
            b ^= bytes[i]; b = Math.imul(b, 0x01000193) ^ (b >>> 13);
        }
        return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0') + ':' + bytes.length;
    }
    pc.hashCanvas = cv => fnv(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data);
    // Five bodies of different world types (the 25-render proof's shape).
    pc.proofBodies = function () {
        const seen = new Set(), out = [];
        for (const hexId of [...hexStates.keys()].sort()) {
            const st = hexStates.get(hexId);
            if (!st || st.type !== 'SYSTEM_PRESENT') continue;
            const n = SystemViewer.normalizeSystem(st);
            for (const w of (n && n.worlds) || []) for (const b of [w].concat(w.moons || [])) {
                if (!ExportCore.canRenderImage(b)) continue;
                const t = TerrainRender.worldTypeOf(ExportCore.rendererData(b));
                if (seen.has(t) || out.length >= 5) continue;
                seen.add(t);
                out.push({ hexId, name: b.name, mw: b.type === 'Mainworld', type: t });
            }
        }
        return out;
    };
    // 4 projections + hemispheres = 5 renders per body, plus the sheet the
    // exporters draw (TerrainFrame.renderSheet) at a fixed window.
    pc.renders = function (inp) {
        const o = {};
        for (const pr of ['sinusoidal', 'mercator', 'mollweide', 'diamond']) {
            const c = document.createElement('canvas');
            PlanetRenderer.renderFlatMap(c, inp.worldData, inp.seed, { projection: pr });
            o[pr] = pc.hashCanvas(c);
        }
        const h = document.createElement('canvas'); h.width = 700; h.height = 300;
        PlanetRenderer.renderPlanetHemispheres(h, inp.worldData, inp.seed);
        o.hemi = pc.hashCanvas(h);
        const S = TerrainFrame.sheetSetup(inp.worldData, inp.seed, masterSeed);
        const r = TerrainFrame.renderSheet({
            ctx: S.ctx, worldData: inp.worldData, worldType: S.worldType, atmCode: S.atmCode,
            seaLevel: S.seaLevel, planetRadiusKm: S.planetRadiusKm, planetReliefM: S.planetReliefM,
            latDeg: 10, lonDeg: 20, widthKm: S.widthKm, W: 480, H: 320,
            localReliefM: S.localReliefM, landformKm: S.landformKm, lightAltDeg: 38,
            hydrology: true, labels: true,
            masterSeed, hexId: inp.seed, bodyName: TerrainPins.bodyNameOf(inp.worldData.name),
        });
        o.sheet = pc.hashCanvas(r.plate);
        return o;
    };
    pc.allPlaces = () => {
        const o = {};
        for (const [h, s] of hexStates) if (s && s.places) o[h] = JSON.parse(JSON.stringify(s.places));
        return o;
    };
    pc.allPins = () => {
        const o = {};
        for (const [h, s] of hexStates) if (s && s.terrainPins) o[h] = JSON.parse(JSON.stringify(s.terrainPins));
        return o;
    };
    pc.panel = () => [...document.querySelectorAll('div')].find(d =>
        d.style.position === 'fixed' && d.style.zIndex === '10000');
    pc.locator = () => [...document.querySelectorAll('div')].find(d =>
        d.style.position === 'fixed' && d.style.zIndex === '10001');
    pc.dialog = () => [...document.querySelectorAll('div')].find(d => d.style.zIndex === '10002');
    pc.mini = () => pc.panel().querySelector('canvas[title="Open the full-world locator"]');
    pc.big = () => pc.locator().querySelector('canvas');
    pc.btn = (root, text) => [...(root || document).querySelectorAll('button')].find(b => b.textContent === text);
    pc.rowButton = (name, text) => {
        const row = [...pc.panel().querySelectorAll('button')].filter(b => b.textContent === '✎')
            .map(b => b.parentElement).find(r => r.children[1].textContent.replace(/^⚠ /, '').replace(/ \[GM\]$/, '') === name);
        return row && [...row.querySelectorAll('button')].find(b => b.textContent === text);
    };
    window.__pc = pc;
};

async function newApp(browser, { chunked = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1700, height: 1050 }, acceptDownloads: true });
    await ctx.addInitScript(s => { localStorage.setItem('traveller_gen_seed', s); }, SEED);
    await ctx.clock.setFixedTime(FIXED_TIME);
    if (chunked) {
        await ctx.route('**/js/io_manager.js', async route => {
            const res = await route.fetch();
            let body = await res.text();
            body = body.replace('const SAVE_CHUNK_THRESHOLD = 250 * 1024 * 1024;', 'const SAVE_CHUNK_THRESHOLD = 1;')
                       .replace('const SAVE_CHUNK_SIZE      = 250 * 1024 * 1024;', 'const SAVE_CHUNK_SIZE      = 200 * 1024;');
            if (!body.includes('SAVE_CHUNK_THRESHOLD = 1;')) throw new Error('chunk constant rewrite failed');
            await route.fulfill({ response: res, body });
        });
    }
    const page = await ctx.newPage();
    page.errors = [];
    page.confirms = 0;
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => {
        if (d.type() === 'alert') page.errors.push('ALERT: ' + d.message());
        if (d.type() === 'confirm') page.confirms++;
        d.accept();
    });
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() => typeof window.hexStates !== 'undefined' && window.WorldPlaces);
    await page.evaluate(() => { window.showSaveFilePicker = undefined; });
    await page.evaluate(HELPERS);
    return { ctx, page };
}

async function load(page, files) {
    await page.evaluate(() => { hexStates.clear(); });
    await page.setInputFiles('#file-load-map', files);
    await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 180000 });
    await page.waitForTimeout(1500);   // let the post-load IndexedDB sync land
}

async function saveSingle(page, tag) {
    const dl = page.waitForEvent('download', { timeout: 120000 });
    await page.evaluate(() => {
        if (window.__realDownloadBlob) window.downloadBlob = window.__realDownloadBlob;
        document.getElementById('btn-save-map').click();
    });
    const f = path.join(tmp, tag + '.json');
    await (await dl).saveAs(f);
    await page.evaluate(() => { if (window.__capDownloadBlob) window.downloadBlob = window.__capDownloadBlob; });
    return f;
}

async function saveChunked(page) {
    const files = [];
    page.on('download', d => { files.push(d.saveAs(path.join(tmp, d.suggestedFilename())).then(() => path.join(tmp, d.suggestedFilename()))); });
    await page.evaluate(() => document.getElementById('btn-save-map').click());
    await page.waitForFunction(() => /Sent \d+ parts|Save incomplete/.test(document.body.innerText), null, { timeout: 120000 })
        .catch(() => {});
    await page.waitForTimeout(3000);
    return Promise.all(files);
}

// Captures export ZIPs: the exporters hand their bytes to downloadBlob.
async function installCapture(page) {
    await page.evaluate(() => {
        window.__realDownloadBlob = window.downloadBlob;
        window.__capDownloadBlob = (content, filename) => {
            let bin = '';
            for (let i = 0; i < content.length; i += 0x8000)
                bin += String.fromCharCode.apply(null, content.subarray(i, i + 0x8000));
            window.__cap = { filename, b64: btoa(bin) };
        };
        window.downloadBlob = window.__capDownloadBlob;
    });
}

// Every export the dialog makes for SUBS, as { "fmt/ver/sec-sub": Map(name -> Buffer) }.
async function exportAll(page, wantDefaults) {
    const out = {};
    for (const [fmt, ver] of EXPORTS) for (const [sec, sub] of SUBS) {
        const res = await page.evaluate(async ({ fmt, ver, sec, sub }) => {
            window.__cap = null;
            document.getElementById('btn-export-obsidian').click();
            const f = document.getElementById('obs-format');
            f.value = fmt; f.dispatchEvent(new Event('change'));
            const defaults = {
                version: document.getElementById('obs-version').value,
                images: document.getElementById('obs-include-images').checked,
                skipAirless: document.getElementById('obs-skip-airless').checked,
                systemImages: document.getElementById('obs-system-images').value,
            };
            const v = document.getElementById('obs-version');
            v.value = ver; v.dispatchEvent(new Event('change'));
            const s = document.getElementById('obs-sector-select');
            s.value = String(sec); s.dispatchEvent(new Event('change'));
            const ss = document.getElementById('obs-subsector-select');
            ss.value = sub; ss.dispatchEvent(new Event('change'));
            const btn = document.getElementById('obs-export-btn');
            if (btn.disabled) return { err: 'export button disabled', defaults };
            btn.click();
            for (let i = 0; i < 1200 && !window.__cap; i++) await new Promise(r => setTimeout(r, 250));
            const txt = document.getElementById('obs-progress-text').textContent;
            document.getElementById('obsidian-export-modal').style.display = 'none';
            return { cap: window.__cap, txt, defaults };
        }, { fmt, ver, sec, sub });
        if (wantDefaults && fmt === 'html' && ver === 'gm' && sub === 'A')
            check('export dialog defaults: Referee, world images on, skip airless on, system sheet',
                  res.defaults.version === 'gm' && res.defaults.images && res.defaults.skipAirless
                  && res.defaults.systemImages === 'sheet', res.defaults);
        const key = `${fmt}/${ver}/${sec}-${sub}`;
        out[key] = res.cap ? readZip(Buffer.from(res.cap.b64, 'base64')) : null;
        if (!res.cap) out[key + ' error'] = res.err || res.txt;
    }
    return out;
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu'] });
    try {
        // ══ Main context: the baseline map with its pins ═════════════════════
        let { ctx, page } = await newApp(browser);
        await installCapture(page);
        await load(page, MAP);
        const pins0 = await page.evaluate(() => __pc.allPins());
        // Since the v0.20.0 rework the six pins become Point of Interest places
        // as the file loads; the pins stay on the hex state untouched.
        const converted0 = await page.evaluate(() => __pc.allPlaces());
        const convertedNames = new Set(Object.values(converted0).flatMap(b => Object.values(b).flat()).map(p => p.name));
        const convertedList = Object.values(converted0).flatMap(b => Object.values(b).flat());
        check('baseline loads with 5 pinned hexes, its 6 pins converted to poi places',
              Object.keys(pins0).length === 5 && convertedList.length === 6 && convertedList.every(p => p.cat === 'poi'),
              { pinned: Object.keys(pins0), converted: convertedList.map(p => [p.name, p.cat]) });

        // ── 4. HEX_VIEW_STATE_KEYS ──
        const vk = await page.evaluate(() => {
            const st = { type: 'SYSTEM_PRESENT', places: { X: [{ id: 'p1' }] }, isHiddenByFilter: true };
            const s = stripHexViewState(st);
            return { keys: HEX_VIEW_STATE_KEYS.slice(), kept: s.places === st.places, stripped: !('isHiddenByFilter' in s) };
        });
        check('places is not in HEX_VIEW_STATE_KEYS', !vk.keys.includes('places') && !vk.keys.includes('placeCategories'), vk.keys);
        check('stripHexViewState keeps places (and still strips isHiddenByFilter)', vk.kept && vk.stripped, vk);

        // ── Before: render proof bodies, renders, exports ──
        const proof = await page.evaluate(() => __pc.proofBodies());
        check('five render-proof bodies of different world types', proof.length === 5, proof);
        const rendersBefore = await page.evaluate(ps => ps.map(p => {
            const inp = __pc.bodyInputs(p.hexId, p.name, p.mw);
            p.key = TerrainPins.bodyNameOf(inp.worldData.name);
            return { p, h: __pc.renders(inp) };
        }), proof);
        console.log('renders before: done');
        const expBefore = await exportAll(page, true);
        const expErr = Object.keys(expBefore).filter(k => k.endsWith(' error') || !expBefore[k]);
        check(`all ${EXPORTS.length * SUBS.length} exports made before places`, !expErr.length,
              expErr.map(k => [k, expBefore[k]]));
        console.log('exports before: done');

        // ── 1a. The regional map, through the UI ──
        const target = await page.evaluate(() => {
            for (const [hexId, st] of hexStates) {
                if (!st || !st.terrainPins) continue;
                const n = SystemViewer.normalizeSystem(st);
                const mw = n && (n.worlds || []).find(w => w.type === 'Mainworld');
                if (mw && st.terrainPins[TerrainPins.bodyNameOf(mw.name)]) {
                    const inp = __pc.bodyInputs(hexId, mw.name, true);
                    window.__inp = inp;
                    return { hexId, name: TerrainPins.bodyNameOf(inp.worldData.name) };
                }
            }
            return null;
        });
        check('found a pinned mainworld for the UI steps', !!target, target);
        // The target's converted pins are already places; the UI counts below
        // are on top of them.
        const places = () => page.evaluate(t => WorldPlaces.list(t.hexId, t.name)
            .filter(p => !(t.converted || []).includes(p.id)), target);
        target.converted = await page.evaluate(t => WorldPlaces.list(t.hexId, t.name).map(p => p.id), target);
        check('the target mainworld starts with its converted pins as places', target.converted.length > 0, target);
        async function waitRendered() {
            await page.waitForFunction(() => {
                const p = __pc.panel();
                if (!p) return false;
                const st = [...p.querySelectorAll('div')].find(d => /°,\s.*km\s+·/.test(d.textContent) && d.children.length === 0);
                return st && !/refining|Rendering/.test(st.textContent);
            }, null, { timeout: 120000 });
            await page.waitForTimeout(300);
        }
        async function clientOfPlate(dx, dy) {
            return page.evaluate(([dx, dy]) => {
                const cv = __pc.panel().querySelector('canvas');
                const res = +__pc.panel().querySelector('select').value;
                const x = TerrainFrame.PAD_X + res / 2 + dx, y = TerrainFrame.PAD_Y + Math.round(res * 2 / 3) / 2 + dy;
                const b = cv.getBoundingClientRect();
                return { x: b.left + cv.clientLeft + x * cv.clientWidth / cv.width,
                         y: b.top + cv.clientTop + y * cv.clientHeight / cv.height };
            }, [dx, dy]);
        }
        async function fillAndSave({ cat, name, gm, cap }) {
            await page.waitForFunction(() => !!__pc.dialog());
            await page.evaluate(({ cat, name, gm, cap }) => {
                const dlg = __pc.dialog();
                if (cat != null) { const s = dlg.querySelector('select'); s.value = cat; s.dispatchEvent(new Event('change')); }
                if (name != null) dlg.querySelector('input[type=text]').value = name;
                const boxes = [...dlg.querySelectorAll('input[type=checkbox]')];
                if (cap != null) boxes[0].checked = cap;
                if (gm != null) boxes[1].checked = gm;
                __pc.btn(dlg, 'Save').click();
            }, { cat, name, gm, cap });
            if (name) everNamed.add(name);
        }

        // The custom category first, through the API (WP5's check drives its UI).
        const catRes = await page.evaluate(c => WorldPlaces.addCategory({ label: c.label, icon: c.icon, color: c.color }), CAT);
        CAT.key = catRes.category && catRes.category.key;
        check('custom category added', catRes.ok && /^c_/.test(CAT.key || ''), catRes);

        await page.evaluate(t => TerrainPanel.open(__inp.worldData, __inp.seed, t.name, t.hexId), target);
        await waitRendered();
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Add place').click());
        const addAt = async (dx, dy, f) => { const c = await clientOfPlate(dx, dy); await page.mouse.click(c.x, c.y); await fillAndSave(f); };
        await addAt(0, 0, { cat: 'starport', name: 'Zarquon Highport' });
        await addAt(90, 40, { cat: 'naval_base', name: 'Vexmoor Depot', gm: true });
        await addAt(-90, -40, { cat: 'ruin', name: 'Doomed Ruin of Ulthar' });
        await addAt(60, -50, { cat: 'city', name: 'Brindlemarch', cap: true });
        await addAt(-60, 50, { cat: CAT.key, name: 'The Quiet Spire' });
        let ps = await places();
        check('regional map: five places added by click', ps.length === 5, ps.map(p => p.name));
        // Edit: rename + recategorise through ✎, then delete through ×.
        await page.evaluate(() => __pc.rowButton('Zarquon Highport', '✎').click());
        await fillAndSave({ name: 'Zarquon Downport', cat: 'spaceport' });
        const nConf = page.confirms;
        await page.evaluate(() => __pc.rowButton('Doomed Ruin of Ulthar', '×').click());
        ps = await places();
        check('regional map: edit renamed and recategorised one place',
              ps.some(p => p.name === 'Zarquon Downport' && p.cat === 'spaceport') && !ps.some(p => p.name === 'Zarquon Highport'),
              ps.map(p => [p.name, p.cat]));
        check('regional map: delete (confirmed) removed one place',
              page.confirms === nConf + 1 && ps.length === 4 && !ps.some(p => /Ulthar/.test(p.name)), ps.map(p => p.name));
        check('regional map: capital kept on the city', ps.some(p => p.name === 'Brindlemarch' && p.capital));

        // ── 1b. The whole-world locator, through the UI ──
        const mini = await page.evaluate(() => { const b = __pc.mini().getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
        await page.mouse.click(mini.x, mini.y);
        await page.waitForFunction(() => __pc.locator() && !/sharpening/.test(__pc.locator().textContent), null, { timeout: 120000 });
        check('locator opens in Add place mode (shared toggle)', await page.evaluate(() => /ADD A PLACE/.test(__pc.locator().textContent)));
        const clientOfLL = (lat, lon) => page.evaluate(([lat, lon]) => {
            const cv = __pc.big(), b = cv.getBoundingClientRect();
            return { x: b.left + cv.clientLeft + ((lon + 180) / 360) * cv.clientWidth,
                     y: b.top + cv.clientTop + ((90 - lat) / 180) * cv.clientHeight };
        }, [lat, lon]);
        for (const [lat, lon, f] of [[-40, 150, { cat: 'outpost', name: 'Farside Quillon' }],
                                     [55, -120, { cat: 'peak', name: 'Mount Thessaly-Vorn' }],
                                     [-10, -30, { cat: 'cave', name: 'Hollow of Grimsby' }]]) {
            const c = await clientOfLL(lat, lon);
            await page.mouse.click(c.x, c.y);
            await fillAndSave(f);
        }
        check('locator: three places added by click, locator still open',
              (await places()).length === 7 && await page.evaluate(() => !!__pc.locator()));
        await page.keyboard.press('Escape');
        check('Escape closes the locator, panel stays', await page.evaluate(() => !__pc.locator() && !!__pc.panel()));
        await page.evaluate(() => __pc.rowButton('Mount Thessaly-Vorn', '✎').click());
        await fillAndSave({ name: 'Mount Thessaly-Varn', cat: 'volcano' });
        await page.evaluate(() => __pc.rowButton('Hollow of Grimsby', '×').click());
        ps = await places();
        check('locator places edited and deleted from the list',
              ps.length === 6 && ps.some(p => p.name === 'Mount Thessaly-Varn' && p.cat === 'volcano') &&
              !ps.some(p => /Grimsby|Thessaly-Vorn/.test(p.name)), ps.map(p => [p.name, p.cat]));
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Adding — click the map').click());
        await page.evaluate(() => __pc.btn(__pc.panel(), 'Close').click());

        // ── 1c. One place on every render-proof body (moons included) ──
        const proofAdds = await page.evaluate(([rb, ck]) => rb.map(({ p }, i) => {
            const r = WorldPlaces.add(p.hexId, p.key, { cat: i % 2 ? 'mine' : ck,
                name: 'Ptarmigan Station ' + 'ABCDE'[i], lat: 10 + i, lon: 20 - i, gmOnly: i === 4 });
            return r.ok;
        }), [rendersBefore, CAT.key]);
        ['A', 'B', 'C', 'D', 'E'].forEach(l => everNamed.add('Ptarmigan Station ' + l));
        check('a place on each of the five render-proof bodies', proofAdds.every(Boolean), proofAdds);
        const madePlaces = await page.evaluate(() => __pc.allPlaces());
        const madeCats = await page.evaluate(() => JSON.parse(JSON.stringify(window.placeCategories)));
        const finalNames = Object.values(madePlaces).flatMap(b => Object.values(b).flat()).map(p => p.name);
        check('every name on the map was typed by the UI (or is a converted pin\'s)',
              finalNames.every(n => everNamed.has(n) || convertedNames.has(n)), finalNames);

        // ── 2. The render proof ──
        const rendersAfter = await page.evaluate(rb => rb.map(({ p }) => __pc.renders(__pc.bodyInputs(p.hexId, p.name, p.mw))), rendersBefore);
        const diffs = [];
        rendersBefore.forEach((r, i) => { for (const k of Object.keys(r.h)) if (r.h[k] !== rendersAfter[i][k]) diffs.push(`${r.p.hexId} ${r.p.name} ${k}`); });
        const nRenders = rendersBefore.reduce((n, r) => n + Object.keys(r.h).length, 0);
        check(`render proof: ${nRenders} renders (25 world images + 5 sheets) byte-identical with places on`,
              nRenders === 30 && !diffs.length, diffs);
        console.log('render proof: done');

        // ── 3. Exports with places on the map ──
        const expAfter = await exportAll(page, false);
        // Names that must appear in NO export: every name a place had before it
        // was renamed or deleted, and the custom category's label (every place
        // here is named, so no sheet falls back to it).
        const gone = [...everNamed].filter(n => !finalNames.includes(n));
        // Names that must appear in no PLAYERS' export: GM-only places.
        const allMade = Object.values(madePlaces).flatMap(b => Object.values(b).flat());
        const gmNames = allMade.filter(p => p.gmOnly).map(p => p.name);
        // The sheets each export should hold: one per place the export may
        // show, on a body whose image it exports ("Skip airless" is on).
        const wantSheets = await page.evaluate(subs => {
            const out = { gm: [], player: [] };
            for (const [h, st] of hexStates) {
                if (!st || !st.places || !subs.some(([s, c]) => h.startsWith(`${s}-${c}-`))) continue;
                const n = SystemViewer.normalizeSystem(st);
                for (const w of (n && n.worlds) || []) for (const b of [w].concat(w.moons || [])) {
                    if (!ExportCore.canRenderImage(b) || ExportCore.isAirless(b)) continue;
                    for (const ver of ['gm', 'player']) {
                        // A players' export withholds images below (e).
                        if (ver === 'player' && !DisclosureModel.atLeast(DisclosureModel.get(h), 'e')) continue;
                        for (const sh of ExportCore.placeSheetsFor(h, b.name, ver === 'gm'))
                            out[ver].push({ h, label: sh.label.replace(/[/\\:*?"<>|]/g, '-') });
                    }
                }
            }
            return out;
        }, SUBS);
        const isSheetOf = (m, label) => /\.png$/i.test(m) && m.includes(' - ' + label + ' (');
        const allLabels = [...new Set([...wantSheets.gm, ...wantSheets.player].map(s => s.label))];
        const problems = [], nameHits = [], changedOther = [];
        let members = 0, textMembers = 0, added = 0, changedSheets = 0, changedPages = 0;
        for (const key of Object.keys(expBefore).filter(k => !k.endsWith(' error'))) {
            const a = expBefore[key], b = expAfter[key];
            if (!b) { problems.push(key + ': no export after'); continue; }
            const [, ver, ss] = key.split('/');
            const want = wantSheets[ver].filter(s => s.h.startsWith(ss + '-'));
            for (const m of a.keys()) if (!b.has(m)) problems.push(`${key} ${m}: removed`);
            for (const s of want) {
                const hit = [...b.keys()].filter(m => isSheetOf(m, s.label));
                if (hit.length !== 1) problems.push(`${key} "${s.label}": ${hit.length} sheets`);
            }
            for (const m of b.keys()) {
                members++;
                const sheet = allLabels.some(l => isSheetOf(m, l));
                if (!a.has(m)) {
                    added++;
                    if (!sheet || !want.some(s => isSheetOf(m, s.label))) problems.push(`${key} ${m}: added, not a sheet this export should hold`);
                } else if (fnv(a.get(m)) !== fnv(b.get(m))) {
                    if (sheet) changedSheets++;
                    else if (/\.(html|md)$/i.test(m)) changedPages++;
                    else changedOther.push(`${key} ${m}`);
                }
                const bad = ver === 'player' ? gone.concat(gmNames) : gone;
                for (const n of bad) if (m.includes(n) || m.includes(encodeURIComponent(n))) nameHits.push(`${key} member name ${m}: ${n}`);
                if (/\.(png|jpe?g|gif)$/i.test(m)) continue;
                textMembers++;
                const t = b.get(m).toString('utf8');
                for (const n of bad) if (t.includes(n)) nameHits.push(`${key} ${m}: ${n}`);
            }
        }
        check(`exports after: nothing removed, and exactly one sheet per place each export may show (${added} added over ${Object.keys(expAfter).length} ZIPs)`,
              members > 0 && added > 0 && !problems.length, problems.slice(0, 10));
        check(`exports after: only pages and sheets changed (${changedPages} pages, ${changedSheets} sheets); no world image, system sheet or orrery`,
              changedPages > 0 && !changedOther.length, changedOther.slice(0, 10));
        check(`exports after: no old or deleted place name or category label anywhere, and no GM-only place name in a players' export (${textMembers} text members)`,
              textMembers > 0 && gmNames.length === 2 && !nameHits.length, { gmNames, gone, hits: nameHits.slice(0, 10) });
        console.log('exports after: done');

        // ── 5a. Single-file save ──
        const single = await saveSingle(page, 'single');
        if (KEEP) { fs.copyFileSync(single, KEEP); console.log('kept the save as ' + KEEP); }
        const sj = JSON.parse(fs.readFileSync(single, 'utf8'));
        check('single file: places exactly as made', canon(placesOfFile(sj)) === canon(madePlaces));
        check('single file: pins exactly as loaded (kept untouched after conversion)', canon(pinsOfFile(sj)) === canon(pins0));
        check('single file: placeCategories as made', canon(sj.placeCategories) === canon(madeCats), sj.placeCategories);

        // ── 5b. IndexedDB autosave across a reload ──
        await page.reload();
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => window.hexStates && window.hexStates.size > 0 && window.WorldPlaces, null, { timeout: 60000 });
        await page.waitForTimeout(1500);
        await page.evaluate(HELPERS);
        let back = await page.evaluate(() => ({ p: __pc.allPlaces(), pins: __pc.allPins(), c: window.placeCategories }));
        check('autosave after reload: places, pins and categories exactly as made',
              canon(back.p) === canon(madePlaces) && canon(back.pins) === canon(pins0) && canon(back.c) === canon(madeCats));
        check('no page errors (main context)', !page.errors.length, page.errors.slice(0, 5));
        await ctx.close();

        // ── 5c. The saved file in a fresh browser ──
        ({ ctx, page } = await newApp(browser));
        await load(page, single);
        back = await page.evaluate(() => ({ p: __pc.allPlaces(), pins: __pc.allPins(), c: window.placeCategories }));
        check('saved file in a fresh browser: places, pins and categories exactly as made',
              canon(back.p) === canon(madePlaces) && canon(back.pins) === canon(pins0) && canon(back.c) === canon(madeCats));
        // An edit after loading still works and still persists.
        const edited = await page.evaluate(t => {
            const p = WorldPlaces.list(t.hexId, t.name).find(p => p.name === 'Brindlemarch');
            return WorldPlaces.update(t.hexId, t.name, p.id, { note: 'edited after load' }).ok;
        }, target);
        check('a loaded place can still be edited', edited);
        check('no page errors (fresh context)', !page.errors.length, page.errors.slice(0, 5));
        await ctx.close();

        // ── 5d. Chunked writer and reader ──
        ({ ctx, page } = await newApp(browser, { chunked: true }));
        await load(page, single);
        const parts = await saveChunked(page);
        const pj = parts.map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
        const chunkPlaces = Object.assign({}, ...pj.map(placesOfFile));
        check('chunked save: 2+ parts carrying exactly the places made',
              pj.length >= 2 && canon(chunkPlaces) === canon(madePlaces), parts.map(p => path.basename(p)));
        await page.evaluate(() => { window.placeCategories = []; });
        await load(page, parts);
        back = await page.evaluate(() => ({ p: __pc.allPlaces(), pins: __pc.allPins(), c: window.placeCategories }));
        check('chunked parts load back places, pins and categories exactly as made',
              canon(back.p) === canon(madePlaces) && canon(back.pins) === canon(pins0) && canon(back.c) === canon(madeCats));
        check('no page errors (chunked context)', !page.errors.length, page.errors.slice(0, 5));
        await ctx.close();

        // ── 6. Old saves ──
        for (const [label, file] of OLD) {
            ({ ctx, page } = await newApp(browser));
            await load(page, file);
            const s = await page.evaluate(() => ({ p: Object.keys(__pc.allPlaces()).length, pins: __pc.allPins(),
                                                    c: window.placeCategories, ver: APP_VERSION }));
            check(`${label}: loads with no places and no custom categories`, s.p === 0 && Array.isArray(s.c) && !s.c.length, s);
            const pinsOld = s.pins;
            const add = await page.evaluate(() => {
                for (const [h, st] of hexStates) {
                    if (!st || st.type !== 'SYSTEM_PRESENT') continue;
                    const n = SystemViewer.normalizeSystem(st);
                    const mw = n && (n.worlds || []).find(w => w.type === 'Mainworld');
                    if (!mw || !ExportCore.canRenderImage(mw)) continue;
                    const inp = __pc.bodyInputs(h, mw.name, true);
                    const name = TerrainPins.bodyNameOf(inp.worldData.name);
                    const r = WorldPlaces.add(h, name, { cat: 'town', name: 'Oldsave Crossing', lat: 5, lon: 5, capital: true });
                    return { h, name, ok: r.ok, reason: r.reason };
                }
                return null;
            });
            check(`${label}: accepts a new place`, add && add.ok, add);
            const f = await saveSingle(page, 'old_' + OLD.indexOf(OLD.find(o => o[1] === file)));
            await load(page, f);
            const r = await page.evaluate(a => ({ l: WorldPlaces.list(a.h, a.name), pins: __pc.allPins(),
                                                   n: Object.keys(__pc.allPlaces()).length }), add);
            check(`${label}: the place survives save and load, pins unchanged`,
                  r.n === 1 && r.l.length === 1 && r.l[0].name === 'Oldsave Crossing' && r.l[0].capital === true &&
                  canon(r.pins) === canon(pinsOld), r);
            check(`${label}: no page errors`, !page.errors.length, page.errors.slice(0, 5));
            await ctx.close();
        }
    } catch (e) {
        check('harness ran to the end', false, e.stack);
    } finally {
        await browser.close();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    let pass = 0;
    for (const r of results) {
        if (r.ok) pass++;
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}` + (r.ok ? '' : `\n      ${JSON.stringify(r.detail)}`.slice(0, 900)));
    }
    console.log(`\n${pass}/${results.length} passed`);
    process.exit(pass === results.length ? 0 : 1);
})();
