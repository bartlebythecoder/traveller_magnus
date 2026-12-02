// ---------------------------------------------------------------------------
// PLACES IN EXPORTS (v0.20.0 regional map rework, step 3)
//
// Pins are retired and places replace them (manifest §0.0.D, rulings 3, 4, 5
// and 7). This check proves, on sectors/places_release1_sample.json (11
// places on 6 bodies, 2 GM-only, plus Denjoy's 2 pins converted on load):
//   * ExportCore.placeSheetsFor gives one sheet per place, in saved order,
//     named by the place (a converted pin keeps its old sheet name), GM-only
//     places only when gm is set, and repeated names get " (2)".
//   * A converted pin's bare sheet is byte-identical to the old pin's sheet,
//     so the terrain under every older export is unchanged.
//   * Markers: the sheet with places differs from the bare sheet, the change
//     sits at the sheet's own place (the plate centre), and a players' sheet
//     differs from the Referee one where a GM-only place sits inside it.
//   * Real exports through the dialog (HTML Referee, HTML Players, Obsidian
//     Players): every expected sheet is present, shown on a page, and is
//     exactly renderRegionalSheet with that export's places; no GM-only
//     place's sheet in a players' export.
//
// Run from the repo root:  node utilities/places_export_check.js   (~5 min)
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');
const MAP = path.join(REPO, 'sectors', 'places_release1_sample.json');
const DENJOY = '1-A-0105';

const results = [];
const check = (label, ok, detail) => results.push({ label, ok: !!ok, detail });

function readZip(buf) {
    const out = new Map(); let pos = 0;
    while (pos + 4 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
        const size = buf.readUInt32LE(pos + 18), nl = buf.readUInt16LE(pos + 26), el = buf.readUInt16LE(pos + 28);
        const name = buf.toString('utf8', pos + 30, pos + 30 + nl); const at = pos + 30 + nl + el;
        out.set(name, buf.subarray(at, at + size)); pos = at + size;
    }
    return out;
}
function fnv(bytes) {
    let a = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) { a ^= bytes[i]; a = Math.imul(a, 0x01000193); }
    return (a >>> 0).toString(16) + ':' + bytes.length;
}

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files', '--js-flags=--max-old-space-size=4096'] });
    const context = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
    await context.addInitScript(() => {
        // Freeze the clock so a sheet's printed date cannot move its bytes.
        const T = new Date('2026-11-30T12:00:00Z').getTime();
        const RealDate = Date;
        // eslint-disable-next-line no-global-assign
        Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());

    try {
        await page.goto(APP_URL);
        await page.click('#btn-launch-app');
        await page.waitForFunction(() => window.hexStates && window.WorldPlaces && window.ExportCore);
        await page.setInputFiles('#file-load-map', MAP);
        await page.waitForFunction(() => window.hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(3000);       // past the 2 s debounced autosave sync

        await page.evaluate(() => {
            window.__b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
            // Every body with places, with the record the exporters pass and
            // its image-fallback key, in the exporters' own order.
            window.__bodies = () => {
                const out = [];
                for (const [h, st] of [...hexStates.entries()].sort()) {
                    if (!st || !st.places || !h.startsWith('1-A-')) continue;   // the subsector exported
                    const n = SystemViewer.normalizeSystem(st);
                    (n.worlds || []).forEach((w, wi) => {
                        out.push({ h, b: w, fb: `w${wi}` });
                        (w.moons || []).forEach((m, mi) => out.push({ h, b: m, fb: `w${wi}-m${mi}` }));
                    });
                }
                return out.filter(x => ExportCore.exportPlacesFor(x.h, x.b.name, true).length);
            };
        });

        // ── 1. placeSheetsFor ───────────────────────────────────────────────
        const sheets = await page.evaluate(h => {
            const st = hexStates.get(h);
            const pins = st.terrainPins && st.terrainPins.Denjoy;
            return {
                gm: ExportCore.placeSheetsFor(h, 'Denjoy', true).map(s => s.label),
                pl: ExportCore.placeSheetsFor(h, 'Denjoy', false).map(s => s.label),
                saved: WorldPlaces.list(h, 'Denjoy').map(p => p.name),
                pinLabels: ExportCore.pinnedSitesFor(h, 'Denjoy').map(ExportCore.sheetLabel),
                gmOnly: WorldPlaces.list(h, 'Denjoy').filter(p => p.gmOnly).map(p => p.name),
                pinCount: pins ? Object.keys(pins).length : 0,
            };
        }, DENJOY);
        check('Denjoy: one sheet per place (6 + 2 converted pins) at Referee, in saved order',
            sheets.gm.length === 8 && JSON.stringify(sheets.gm) === JSON.stringify(sheets.saved), sheets);
        check('Denjoy: converted pins keep the names their sheets had',
            sheets.pinCount === 2 && sheets.pinLabels.every(l => sheets.gm.includes(l)), sheets);
        check('Denjoy: players get every place but the GM-only one',
            sheets.gmOnly.length === 1 && sheets.pl.length === 7 && !sheets.pl.includes(sheets.gmOnly[0]), sheets);

        const dup = await page.evaluate(h => {
            const ids = [];
            for (const f of [{ cat: 'mine' }, { cat: 'mine', name: 'mine' }, { cat: 'mine', name: 'Mine (2)' }, { cat: 'city', name: 'A/B' }, { cat: 'city', name: 'A-B' }]) {
                ids.push(WorldPlaces.add(h, 'Denjoy', Object.assign({ lat: 1, lon: 1 }, f)).place.id);
            }
            const labels = ExportCore.placeSheetsFor(h, 'Denjoy', true).map(s => s.label).slice(-5);
            for (const id of ids) WorldPlaces.remove(h, 'Denjoy', id);
            return labels;
        }, DENJOY);
        check('repeated names get " (2)", " (3)": unnamed uses the category, case and sanitising ignored',
            JSON.stringify(dup) === JSON.stringify(['Mine', 'mine (2)', 'Mine (2) (2)', 'A/B', 'A-B (2)']), dup);

        // ── 2. Bare sheets and markers ──────────────────────────────────────
        const px = await page.evaluate(async h => {
            const st = hexStates.get(h);
            const n = SystemViewer.normalizeSystem(st);
            const wi = n.worlds.findIndex(w => w.name === 'Denjoy');
            const w = n.worlds[wi], fb = `w${wi}`;
            const decode = async u8 => {
                const bm = await createImageBitmap(new Blob([u8], { type: 'image/png' }));
                const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
                const g = c.getContext('2d'); g.drawImage(bm, 0, 0);
                return g.getImageData(0, 0, c.width, c.height);
            };
            const diff = (a, b, x0, y0, x1, y1) => {
                let k = 0;
                for (let y = Math.max(0, y0); y < Math.min(a.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(a.width, x1); x++) {
                    const i = (y * a.width + x) * 4;
                    if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 30) k++;
                }
                return k;
            };
            // Converted pins: bare sheet at the place == the old pin's sheet.
            const pins = ExportCore.pinnedSitesFor(h, 'Denjoy');
            const places = WorldPlaces.list(h, 'Denjoy');
            const sameBare = [];
            for (const pin of pins) {
                const pl = places.find(p => p.name === ExportCore.sheetLabel(pin));
                const a = await ExportCore.renderRegionalSheet(w, h, 'Denjoy', pin, fb);
                const b = await ExportCore.renderRegionalSheet(w, h, 'Denjoy', pl, fb);
                sameBare.push(!!a && !!b && __b64(a) === __b64(b));
            }
            // Markers on Zarquon Downport's sheet.
            const zq = places.find(p => p.name === 'Zarquon Downport');
            const gmList = ExportCore.exportPlacesFor(h, 'Denjoy', true);
            const plList = ExportCore.exportPlacesFor(h, 'Denjoy', false);
            const bare = await decode(await ExportCore.renderRegionalSheet(w, h, 'Denjoy', zq, fb));
            const own = await decode(await ExportCore.renderRegionalSheet(w, h, 'Denjoy', zq, fb, { places: [zq] }));
            const gmS = await decode(await ExportCore.renderRegionalSheet(w, h, 'Denjoy', zq, fb, { places: gmList }));
            const plS = await decode(await ExportCore.renderRegionalSheet(w, h, 'Denjoy', zq, fb, { places: plList }));
            const W = 960, H = 640;     // the plate renderRegionalSheet asks for
            const cx = TerrainFrame.PAD_X + W / 2, cy = TerrainFrame.PAD_Y + H / 2;
            return {
                sameBare,
                ownTotal: diff(own, bare, 0, 0, own.width, own.height),
                ownAtCentre: diff(own, bare, cx - 14, cy - 14, cx + 14, cy + 14),
                ownOutsidePlate: diff(own, bare, 0, 0, TerrainFrame.PAD_X, own.height)
                    + diff(own, bare, TerrainFrame.PAD_X + W, 0, own.width, own.height),
                gmVsPlayers: diff(gmS, plS, 0, 0, gmS.width, gmS.height),
                gmVsOwn: diff(gmS, own, 0, 0, gmS.width, gmS.height),
            };
        }, DENJOY);
        check('a converted pin\'s bare sheet is byte-identical to the old pin\'s sheet',
            px.sameBare.length === 2 && px.sameBare.every(Boolean), px.sameBare);
        check('the sheet\'s own marker is drawn at the plate centre, and nothing outside the plate',
            px.ownAtCentre > 20 && px.ownOutsidePlate === 0 && px.ownTotal >= px.ownAtCentre, px);
        check('other places inside the window are drawn too', px.gmVsOwn > 20, px);
        check('a GM-only place inside the window is drawn only on the Referee sheet', px.gmVsPlayers > 20, px);

        // ── 3. Real exports ─────────────────────────────────────────────────
        // Only the hexes with places stay in 1-A, so each export renders a few
        // dozen images rather than the whole subsector's (~10 min otherwise).
        const kept = await page.evaluate(() => {
            window.downloadBlob = c => { window.__cap = __b64(c); };
            for (const h of [...hexStates.keys()]) {
                const st = hexStates.get(h);
                if (h.startsWith('1-A-') && !(st && st.places)) hexStates.delete(h);
            }
            return [...hexStates.keys()].filter(h => h.startsWith('1-A-'));
        });
        console.log('exporting 1-A with only', kept.join(', '));
        // Expected sheets per export, and their bytes as renderRegionalSheet draws them.
        const expected = async gm => page.evaluate(async gm => {
            const skip = true;      // "Skip airless worlds" is ticked by default
            const out = [];
            for (const x of __bodies()) {
                if (!ExportCore.canRenderImage(x.b) || (skip && ExportCore.isAirless(x.b))) continue;
                for (const sh of ExportCore.placeSheetsFor(x.h, x.b.name, gm)) {
                    const u8 = await ExportCore.renderRegionalSheet(x.b, x.h, x.b.name, sh.place, x.fb, { places: sh.places });
                    out.push({ h: x.h, body: x.b.name, label: sh.label, gmOnly: !!sh.place.gmOnly, b64: __b64(u8) });
                }
            }
            return out;
        }, gm);
        const allPlaces = await page.evaluate(() => {
            const out = [];
            for (const x of __bodies()) for (const p of WorldPlaces.list(x.h, x.b.name)) {
                out.push({ body: x.b.name, name: p.name, gmOnly: !!p.gmOnly,
                           img: ExportCore.canRenderImage(x.b) && !ExportCore.isAirless(x.b) });
            }
            return out;
        });
        const expGm = await expected(true), expPl = await expected(false);
        check('the sample has sheets to export at both levels, and GM-only ones only at Referee',
            expGm.length >= 9 && expGm.some(e => e.gmOnly) && !expPl.some(e => e.gmOnly)
            && expPl.length === expGm.length - expGm.filter(e => e.gmOnly).length,
            { gm: expGm.length, pl: expPl.length, places: allPlaces });

        let first = true;
        for (const [fmt, ver, exp] of [['html', 'gm', expGm], ['html', 'player', expPl], ['obsidian', 'player', expPl]]) {
            const res = await page.evaluate(async ({ fmt, ver }) => {
                window.__cap = null;
                document.getElementById('btn-export-obsidian').click();
                const f = document.getElementById('obs-format'); f.value = fmt; f.dispatchEvent(new Event('change'));
                const defaults = {
                    version: document.getElementById('obs-version').value,
                    images: document.getElementById('obs-include-images').checked,
                    skipAirless: document.getElementById('obs-skip-airless').checked,
                };
                const v = document.getElementById('obs-version'); v.value = ver; v.dispatchEvent(new Event('change'));
                const s = document.getElementById('obs-sector-select'); s.value = '1'; s.dispatchEvent(new Event('change'));
                const ss = document.getElementById('obs-subsector-select'); ss.value = 'A'; ss.dispatchEvent(new Event('change'));
                document.getElementById('obs-export-btn').click();
                for (let i = 0; i < 2400 && !window.__cap; i++) await new Promise(r => setTimeout(r, 250));
                const txt = document.getElementById('obs-progress-text').textContent;
                document.getElementById('obsidian-export-modal').style.display = 'none';
                return { b64: window.__cap, txt, defaults };
            }, { fmt, ver });
            const tag = `${fmt} ${ver === 'gm' ? 'Referee' : 'Players'}`;
            // The dialog keeps the last version chosen, so its defaults are
            // only the defaults the first time it opens.
            check(`${tag}: export made` + (first ? ' (dialog defaults: Referee, images on, skip airless on)' : ''),
                !!res.b64 && (!first || (res.defaults.version === 'gm' && res.defaults.images && res.defaults.skipAirless)),
                { txt: res.txt, defaults: res.defaults });
            first = false;
            if (!res.b64) continue;
            const zip = readZip(Buffer.from(res.b64, 'base64'));
            const names = [...zip.keys()];
            const pages = names.filter(n => /\.(html|md)$/i.test(n)).map(n => zip.get(n).toString('utf8')).join('\n');
            const problems = [];
            const sheetFiles = new Set();
            for (const e of exp) {
                const hit = names.filter(n => /\.png$/i.test(n) && n.includes(' - ' + e.label.replace(/[/\\:*?"<>|]/g, '-') + ' ('));
                if (hit.length !== 1) { problems.push(`${e.body} "${e.label}": ${hit.length} files`); continue; }
                sheetFiles.add(hit[0]);
                const base = hit[0].split('/').pop();
                if (!pages.includes(base) && !pages.includes(encodeURIComponent(base)) && !pages.includes(encodeURI(base)))
                    problems.push(`${base} not shown on any page`);
                if (fnv(zip.get(hit[0])) !== fnv(Buffer.from(e.b64, 'base64')))
                    problems.push(`${base} is not renderRegionalSheet with this export's places`);
            }
            check(`${tag}: every expected sheet is there once, shown on a page, with this export's markers`,
                problems.length === 0 && sheetFiles.size === exp.length, problems);
            const leaked = allPlaces.filter(p => p.gmOnly && p.name && names.some(n => n.includes(' - ' + p.name + ' (')));
            if (ver === 'gm') check(`${tag}: GM-only places have their sheets`, leaked.length === allPlaces.filter(p => p.gmOnly && p.img).length, leaked);
            else check(`${tag}: no GM-only place has a sheet, and none is named on a page`,
                leaked.length === 0 && !allPlaces.some(p => p.gmOnly && pages.includes(p.name)), leaked);
        }

        check('no page or console errors', errors.length === 0, errors.slice(0, 5));
    } catch (e) {
        check('harness ran to the end', false, String(e && e.stack || e));
    } finally {
        await browser.close();
    }
    const pass = results.filter(r => r.ok).length;
    for (const r of results) {
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}` + (r.ok ? '' : `\n      ${JSON.stringify(r.detail)}`.slice(0, 1200)));
    }
    console.log(`\n${pass}/${results.length} passed`);
    process.exit(pass === results.length ? 0 : 1);
})();
