'use strict';

// =============================================================================
// REGIONAL_EDITS_CHECK.JS — regional maps follow the T5 hex painting (Phase 2)
//
// Spec: directives/world_hex_editor_spec.md §7.1. Runs the live app in Chromium:
//   1. Heights: a painted regional map's planetary height equals the world
//      image's own at the same point, on versions 3 and 4.
//   2. Water: sea and land on a regional map agree with the PIXELS of the world
//      image (Hydrographics 7, A, a Hydrographics 0 desert, an ice world).
//   3. Every symbol draws its own surface; painted land is land on Hydrographics A.
//   4. A desert's painted sea floods no unpainted ground and brings no rivers.
//   5. A painted world's untouched ground is unchanged, and removing the
//      painting brings the old regional map back exactly.
//   6. The panel, its inset, the feature names and the exported sheet follow.
//
// Unpainted worlds against older code: utilities/regional_baseline.js.
// Usage: node utilities/regional_edits_check.js   (under a minute)
// =============================================================================

const http = require('http');
const fs   = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
               '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };

// Runs in the page: shared helpers for every part.
function helpers() {
    const T = { std7: [6, 7, 290], std10: [6, 10, 290], desert: [5, 0, 310], ice7: [0, 7, 150] };
    const G = WorldHexGrid.getGrid(8);
    const ms = (typeof masterSeed !== 'undefined') ? masterSeed : 'default';
    const centre = G.lookup(Math.cos(.17) * Math.cos(.35), Math.sin(.17), Math.cos(.17) * Math.sin(.35));
    const c0 = G.cells[centre];
    const H = {
        G, ms, centre,
        lat: Math.asin(c0.wy) * 180 / Math.PI, lon: Math.atan2(c0.wz, c0.wx) * 180 / Math.PI,
        patch(middle, ring) {
            const hx = { [c0.id]: middle };
            G.neighbors[centre].forEach((k, i) => { hx[G.cells[k].id] = ring ? ring(i) : middle; });
            return hx;
        },
        world(n, hexes) {
            const [a, h, k] = T[n];
            return { name: n, size: 8, atmosphere: a, hydrographics: h, temperatureK: k,
                     temperature: PlanetRenderer.tempBandFromKelvin(k), uwp: 'A8' + a + h.toString(16) + '000-0',
                     terrainEdits: hexes ? { version: 1, N: 8, sizeCode: 8, hexes } : null };
        },
        sheet(wd, lat, lon, widthKm, W) {
            const S = TerrainFrame.sheetSetup(wd, '0101-' + wd.name, ms);
            const r = TerrainFrame.renderSheet({
                ctx: S.ctx, worldData: wd, worldType: S.worldType, atmCode: S.atmCode, seaLevel: S.seaLevel,
                planetRadiusKm: S.planetRadiusKm, planetReliefM: S.planetReliefM, latDeg: lat, lonDeg: lon,
                widthKm: widthKm || S.widthKm, W, H: Math.round(W * 2 / 3), localReliefM: S.localReliefM,
                landformKm: S.landformKm, lightAltDeg: 38, hydrology: S.hydro >= 1, labels: false,
                masterSeed: ms, hexId: '0101', bodyName: wd.name });
            r.S = S; return r;
        },
        px: r => r.plate.getContext('2d').getImageData(0, 0, r.plate.width, r.plate.height).data,
        // Sea only. Inland lakes are the regional map's own (the world image
        // has none), except that a dry world's painted sea is held as one.
        isWater(r, i) {
            const f = r.f, sea = r.S.planetReliefM * r.S.seaLevel;
            return f.elev[i] < sea || !!(f.paint && f.paint.wet[i] && f.elev[i] < f.paint.seaM);
        },
    };
    window.__H = H;
}

const PARTS = {
    // 1 and 2
    async match(page, check) {
        const res = await page.evaluate(() => {
            const H = __H, out = [];
            for (const n of ['std7', 'std10', 'desert', 'ice7']) {
                for (const fv of (n === 'std7' ? [3, 4] : [4])) {
                    window.terrainFieldVersion = fv;
                    const wd = H.world(n, H.patch('ocean', i => i < 3 ? 'woods' : (i < 5 ? 'clear' : 'ocean')));
                    const r = H.sheet(wd, H.lat, H.lon, 4000, 150);
                    const samp = PlanetRenderer.buildFieldSampler(wd, '0101-' + n);
                    const E = TerrainEdits.prepareRenderContext(wd.terrainEdits, wd, samp.palette);
                    const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 600;
                    PlanetRenderer.renderFlatMap(cv, wd, '0101-' + n, { projection: 'mercator' });
                    const img = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
                    const proj = TerrainField.projector(r.f);
                    let shoal = 0, shoalOff = 0, maxDh = 0, painted = 0, agree = 0, tested = 0, wet = 0;
                    for (let y = 1; y < r.f.H; y += 2) for (let x = 1; x < r.f.W; x += 2) {
                        const i = y * r.f.W + x;
                        const ll = proj.toLatLon(x + .5, y + .5), la = ll.latDeg * Math.PI / 180, lo = ll.lonDeg * Math.PI / 180;
                        const wx = Math.cos(la) * Math.cos(lo), wy = Math.sin(la), wz = Math.cos(la) * Math.sin(lo);
                        const h0 = samp.heightAt(wx, wy, wz);
                        const g = TerrainEdits.guideAt(E, wx, wy, wz, h0, TerrainField.fbm3D, r.S.ctx.grid);
                        // A dry world's shore is banked on purpose: heights are compared elsewhere.
                        if (n !== 'desert' && n !== 'ice7') maxDh = Math.max(maxDh, Math.abs((g ? g.hN : h0) - r.f.baseH[i]));
                        if (!g || g.editBlend < 0.6) continue;
                        painted++;
                        const p = PlanetRenderer.projectPoint('mercator', ll.latDeg, ll.lonDeg, cv.width, cv.height);
                        const q = ((p.y | 0) * cv.width + (p.x | 0)) * 4;
                        const blue = img[q + 2] > img[q] + 25 && img[q + 2] > img[q + 1] + 10;
                        const w = H.isWater(r, i);
                        // The world image fades its last 8% of depth from blue
                        // to beach, so its colour cannot say which side it is.
                        const hh = g.hN, sea = E.seaLevel;
                        if (hh >= sea * 0.92 && hh < sea && E.hasNativeWater) { shoal++; if (w !== blue) shoalOff++; continue; }
                        tested++; if (w) wet++; if (w === blue) agree++;
                    }
                    out.push({ n, fv, maxDh, painted, shoal, shoalOff, tested, share: agree / tested, wet: wet / tested });
                }
            }
            return out;
        });
        for (const o of res) {
            if (o.n.startsWith('std')) check(`${o.n} v${o.fv}: regional height = world image height`, o.maxDh < 0.002, 'max diff ' + o.maxDh);
            check(`${o.n} v${o.fv}: land and sea agree with the world image's pixels`,
                o.tested > 200 && o.wet > 0.1 && o.wet < 0.9 && o.share > 0.9,
                `agree ${(o.share * 100).toFixed(1)}%, wet ${(o.wet * 100).toFixed(0)}%, ${o.tested} points; shoals ${o.shoalOff}/${o.shoal} differ`);
        }
    },

    // 3
    async symbols(page, check) {
        const res = await page.evaluate(() => {
            const H = __H; window.terrainFieldVersion = 4;
            const out = {};
            for (const n of ['std7', 'std10', 'desert']) {
                out[n] = {};
                for (const s of [null, ...TerrainEdits.SYMBOLS.map(x => x.key)]) {
                    const r = H.sheet(H.world(n, s ? H.patch(s) : null), H.lat, H.lon, 0, 150), d = H.px(r);
                    let a = 0, b = 0, c = 0, wet = 0, m = 0, v = 0; const N = d.length / 4;
                    for (let i = 0; i < N; i++) { a += d[i * 4]; b += d[i * 4 + 1]; c += d[i * 4 + 2]; if (H.isWater(r, i)) wet++; m += r.f.elev[i]; }
                    m /= N; for (let i = 0; i < N; i++) v += (r.f.elev[i] - m) ** 2;
                    out[n][s || 'none'] = { rgb: [a / N, b / N, c / N], wet: wet / N, sd: Math.sqrt(v / N), top: (r.out.legend[0] || {}).label };
                }
            }
            return out;
        });
        for (const n in res) {
            const R = res[n], land = ['clear', 'woods', 'rough', 'mountain', 'desert', 'icecap', 'volcano'];
            const dry = land.filter(s => R[s].wet > 0.15);
            check(`${n}: painted land is land`, !dry.length, dry.map(s => s + ' ' + R[s].wet.toFixed(2)).join());
            check(`${n}: painted ocean is water`, R.ocean.wet > 0.97 && R.ocean_depth.wet > 0.97, `${R.ocean.wet} ${R.ocean_depth.wet}`);
            check(`${n}: woods green, icecap pale, desert tan`,
                R.woods.rgb[1] > R.woods.rgb[0] + 15 && R.woods.top === 'Woodland' && R.icecap.top === 'Ice Cap' &&
                Math.min(...R.icecap.rgb) > 150 && R.desert.top === 'Desert', JSON.stringify([R.woods, R.icecap, R.desert]));
            check(`${n}: mountains more rugged than clear`, R.mountain.sd > 1.8 * R.clear.sd, `${R.mountain.sd | 0} m vs ${R.clear.sd | 0} m`);
        }
    },

    // 4 and 5
    async dry(page, check) {
        const o = await page.evaluate(() => {
            const H = __H; window.terrainFieldVersion = 4;
            const plain = H.sheet(H.world('desert', null), H.lat, H.lon, 5000, 180);
            const wd = H.world('desert', H.patch('ocean'));
            const r = H.sheet(wd, H.lat, H.lon, 5000, 180);
            let flooded = 0, water = 0, untouched = 0, moved = 0;
            for (let i = 0; i < r.f.elev.length; i++) {
                const w = H.isWater(r, i), k = r.f.paint.frac[i * r.f.paint.stride];
                if (w) water++;
                if (k > 0) continue;
                untouched++;
                if (w && !H.isWater(plain, i)) flooded++;
                if (r.f.baseH[i] !== plain.f.baseH[i]) moved++;
            }
            // Far side of the planet: a window with no painting in it.
            const a = H.sheet(wd, -H.lat, H.lon + 180, 0, 150), b = H.sheet(H.world('desert', null), -H.lat, H.lon + 180, 0, 150);
            const same = (x, y) => { const p = H.px(x), q = H.px(y); for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false; return true; };
            const farSame = same(a, b);
            const cleared = same(H.sheet(H.world('desert', {}), H.lat, H.lon, 5000, 180), plain);
            const paintedDiffers = !same(r, plain);
            return { flooded, water, untouched, moved, rivers: !!r.f.flow, farSame, cleared, paintedDiffers };
        });
        check('desert: painted sea is there', o.water > 300 && o.paintedDiffers, JSON.stringify(o));
        check('desert: no unpainted ground flooded or moved', o.untouched > 1000 && o.flooded === 0 && o.moved === 0, JSON.stringify(o));
        check('desert: no rivers on Hydrographics 0 (Sean, 2026-12-28)', !o.rivers);
        check('a window with no painting in it is byte-identical', o.farSame);
        check('removing the painting restores the map exactly', o.cleared);
    },

    // 6
    async app(page, check) {
        const o = await page.evaluate(async () => {
            const H = __H; window.terrainFieldVersion = 4;
            const hash = a => { let h = 2166136261; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 16777619) >>> 0; return h; };
            const rec = { name: 'Paintest', uwp: 'A867000-0', size: 8, type: 'Terrestrial Planet', meanTempK: 290 };
            hexStates.set('0101', { type: 'SYSTEM_PRESENT', name: 'Paintest' });
            const pin = { lat: H.lat, lon: H.lon };
            const exp = async () => { const b = await ExportCore.renderRegionalSheet(rec, '0101', 'Paintest', pin); return b ? hash(b) : null; };
            const names = () => { const rd = ExportCore.rendererData(rec, '0101');
                const S = TerrainFrame.sheetSetup(rd, 's', H.ms);
                return TerrainNames.findFeatures(S.ctx, { worldType: S.worldType, seaLevel: S.seaLevel, planetRadiusKm: 6400,
                    masterSeed: H.ms, hexId: 's', bodyName: 'x' }).map(f => f.label).join('|'); };
            const inset = () => { const rd = ExportCore.rendererData(rec, '0101'); rd.name = 'Paintest';
                TerrainPanel.open(rd, PlanetRenderer.imageSeed('0101', rec), 'Paintest', '0101', { at: pin });
                const notice = !!document.getElementById('regional-world-edits-notice');
                const all = [...document.querySelectorAll('canvas')].filter(c => c.width === 420 && c.height === 210 || c.width === 210);
                return { notice, n: all.length }; };
            const e0 = await exp(), n0 = names();
            const hx = {}; for (const c of H.G.cells) if (c.wx > 0.2) hx[c.id] = 'ocean';
            TerrainEdits.save('0101', 'Paintest', hx, { sizeCode: 8, N: 8 });
            const e1 = await exp(), n1 = names(), panel = inset();
            const S = TerrainFrame.sheetSetup(ExportCore.rendererData(rec, '0101'), PlanetRenderer.imageSeed('0101', rec), H.ms);
            const p = TerrainField.buildGlobalPreview(S.ctx, 180, 90, S.seaLevel).height;
            let sea = 0, tot = 0;
            for (let y = 20; y < 70; y++) for (let x = 75; x < 105; x++) { tot++; if (p[y * 180 + x] < S.seaLevel) sea++; }
            TerrainEdits.clear('0101', 'Paintest');
            const e2 = await exp();
            return { e0, e1, e2, namesMoved: n0 !== n1, panel, insetSea: sea / tot };
        });
        check('exported sheet follows the painting', o.e0 && o.e1 && o.e0 !== o.e1, JSON.stringify(o));
        check('exported sheet reverts when the painting is cleared', o.e0 === o.e2);
        check('feature names follow the painting', o.namesMoved);
        check('inset shows the painted ocean', o.insetSea > 0.97, 'sea ' + o.insetSea);
        check('"not yet applied" notice is gone', !o.panel.notice);
    },
};

(async () => {
    const srv = http.createServer((req, res) => {
        const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
        if (fs.existsSync(p) && fs.statSync(p).isFile()) {
            res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
            fs.createReadStream(p).pipe(res);
        } else { res.writeHead(404); res.end(); }
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    let passed = 0, failed = 0;
    const check = (name, ok, detail) => {
        if (ok) { passed++; console.log('  pass', name, /agree/.test(name) ? '- ' + detail : ''); }
        else { failed++; console.log('  FAIL', name, detail ? '- ' + detail : ''); }
    };
    // One browser per part, so they run side by side.
    await Promise.all(Object.entries(PARTS).map(async ([part, fn]) => {
        const browser = await chromium.launch({ args: ['--disable-gpu'] });
        const t0 = Date.now();
        try {
            const page = await browser.newPage();
            const errs = [];
            page.on('pageerror', e => errs.push(String(e)));
            await page.goto(`http://127.0.0.1:${srv.address().port}/hex_map.html`, { waitUntil: 'load' });
            await page.evaluate(helpers);
            const loaded = Date.now() - t0;
            await fn(page, check);
            check(`${part}: no page errors`, errs.length === 0, errs.join('; '));
            console.log(`  (${part}: load ${loaded} ms, total ${Date.now() - t0} ms)`);
        } catch (e) { check(`${part} ran`, false, String(e)); }
        finally { await browser.close(); }
    }));
    srv.close();
    console.log(`${failed ? 'FAIL' : 'PASS'}: ${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
})();
