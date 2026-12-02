// ---------------------------------------------------------------------------
// RTT MAINWORLD PLACES IN EXPORTS (2026-11-29; places since the v0.20.0 rework)
//
// The hex editor opens a mainworld's images under the hex's map record name
// ((mgt2eData || t5Data || rttData || ctData).name). For RTT that is the
// SYSTEM name ("Bertelli") while the body is "Bertelli I", so an RTT
// mainworld's pins (and now its places) are filed under the system name and
// the exporters, which look up by body name, never found them.
// ExportCore._ownerOf() falls back to that name for the mainworld only.
//
// Pins are retired (v0.20.0 regional map rework): the exporters make one
// sheet per PLACE. Generates RTT, MgT2E, T5 and CT systems in subsector 1-A,
// adds a place to each edition's mainworld under the exact key the regional
// panel uses (the name is caught from the real mainworld image button's Open
// Map), adds one to an ordinary RTT body under its own name, then makes real
// HTML and Obsidian Referee exports and looks for every place's sheet. Also checks that the
// exported RTT sheet is rendered under the name the in-app sheet uses, since
// feature names are seeded from it.
//
// Run from the repo root:  node utilities/rtt_pin_export_check.js
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'file:///' + path.join(REPO, 'hex_map.html').split(path.sep).join('/');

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

(async () => {
    const browser = await chromium.launch({ args: ['--disable-gpu', '--allow-file-access-from-files', '--js-flags=--max-old-space-size=4096'] });
    const context = await browser.newContext();
    await context.addInitScript(() => {
        localStorage.setItem('traveller_gen_seed', 'RttPinCheck');
        // Freeze the clock so a sheet's printed date cannot move its bytes.
        const T = new Date('2026-11-29T12:00:00Z').getTime();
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
        await page.waitForTimeout(1000);

        // RTT gets most of the subsector so a lunar mainworld is likely.
        for (const [fn, q0, q1, rows] of [['runRTTMacro', 0, 3, 10], ['runMgT2EMacro', 3, 4, 6], ['runT5Macro', 4, 5, 6], ['runCTNewMacro', 5, 6, 6]]) {
            await page.evaluate(([fn, q0, q1, rows]) => {
                selectedHexes.clear();
                for (let q = q0; q < q1; q++) for (let r = 0; r < rows; r++) {
                    const h = getHexId(q, r);
                    hexStates.set(h, { type: 'SYSTEM_PRESENT' });
                    selectedHexes.add(h);
                }
                window[fn](true);
            }, [fn, q0, q1, rows]);
            await page.waitForTimeout(5000);
        }

        // Places on mainworlds exactly as the regional panel files them: under
        // bodyNameOf(worldData.name), where worldData is what the mainworld
        // button hands to Open Map.
        const pinned = await page.evaluate(() => {
            const want = { rtt: 1, rttMoon: 1, mgt2e: 1, t5: 1, ct: 1 };
            const out = {};
            for (const [h, st] of hexStates) {
                if (!st || isVacantHex(h) || !h.startsWith('1-A-')) continue;
                const ed = st.mgt2eData ? 'mgt2e' : st.t5Data ? 't5' : st.rttData ? 'rtt' : st.ctData ? 'ct' : null;
                if (!ed) continue;
                const n = SystemViewer.normalizeSystem(st);
                let mw = null, lunar = false;
                for (const w of (n && n.worlds) || []) {
                    if (w.type === 'Mainworld') { mw = w; break; }
                    const m = (w.moons || []).find(x => x.type === 'Mainworld');
                    if (m) { mw = m; lunar = true; break; }
                }
                // "Skip airless worlds" is on by default and drops an airless
                // body's image and its sheets, so only bodies with air count.
                if (!mw || !ExportCore.canRenderImage(mw) || ExportCore.isAirless(mw)) continue;
                const slot = ed === 'rtt' && lunar ? 'rttMoon' : ed;
                if (!want[slot] || out[slot]) continue;
                openHexEditor(h);
                let cap = null; const orig = window.openFlatMapPanel;
                window.openFlatMapPanel = wd => { cap = wd; };
                try {
                    openWorldImagePanel();
                    const p = document.getElementById('world-image-panel');
                    if (p) [...p.querySelectorAll('button')].find(b => b.textContent === 'Open Map').click();
                } finally {
                    window.openFlatMapPanel = orig;
                    const left = document.getElementById('world-image-panel'); if (left) left.remove();
                    closeHexEditor();
                }
                if (!cap) continue;
                const panelName = TerrainPins.bodyNameOf(cap.name);
                const label = 'Place ' + slot;
                const r = WorldPlaces.add(h, panelName, { lat: 8, lon: 25, cat: 'poi', name: label });
                out[slot] = { h, ed, lunar, panelName, bodyName: mw.name, label, ok: r.ok };
            }
            // One ordinary RTT body, its place under its own name (unchanged path).
            const rh = out.rtt && out.rtt.h;
            if (rh) {
                const n = SystemViewer.normalizeSystem(hexStates.get(rh));
                const bodies = [];
                for (const w of n.worlds || []) { bodies.push(w); for (const m of w.moons || []) bodies.push(m); }
                const other = bodies.find(w => w.type !== 'Mainworld' && w.name && ExportCore.canRenderImage(w) && !ExportCore.isAirless(w));
                if (other) {
                    const r = WorldPlaces.add(rh, TerrainPins.bodyNameOf(other.name), { lat: -12, lon: 60, cat: 'poi', name: 'Place rttOther' });
                    out.rttOther = { h: rh, ed: 'rtt', panelName: other.name, bodyName: other.name, label: 'Place rttOther', ok: r.ok };
                }
            }
            return out;
        });
        check('an RTT mainworld\'s place was filed under the panel\'s (system) name, which differs from its body name',
            pinned.rtt && pinned.rtt.ok && pinned.rtt.panelName !== pinned.rtt.bodyName, pinned.rtt);
        for (const k of ['mgt2e', 't5', 'ct']) {
            check(`a ${k} mainworld has a place (its panel name is its body name)`,
                pinned[k] && pinned[k].ok && pinned[k].panelName === pinned[k].bodyName, pinned[k]);
        }
        check('an ordinary RTT body has a place under its own name', pinned.rttOther && pinned.rttOther.ok, pinned.rttOther);
        if (!pinned.rttMoon) console.log('note: no RTT lunar mainworld with an image in this subsector; that case is not exercised');
        else check('an RTT lunar mainworld\'s place was filed under the system name', pinned.rttMoon.ok && pinned.rttMoon.panelName !== pinned.rttMoon.bodyName, pinned.rttMoon);

        // ExportCore sees every place, under the body name the exporters pass.
        const sees = await page.evaluate(p => {
            const o = {};
            for (const [k, v] of Object.entries(p)) o[k] = ExportCore.placeSheetsFor(v.h, v.bodyName, true).map(s => s.label);
            return o;
        }, pinned);
        for (const [k, v] of Object.entries(pinned)) {
            check(`placeSheetsFor(${k}) finds its place by body name`, sees[k].length === 1 && sees[k][0] === v.label, sees[k]);
        }

        // The exported RTT sheet is rendered under the in-app name: feature
        // names are seeded from it, so this is what keeps the sheet the same.
        const sheetName = await page.evaluate(async v => {
            const st = hexStates.get(v.h);
            const n = SystemViewer.normalizeSystem(st);
            const w = (n.worlds || []).find(x => x.name === v.bodyName);
            if (!w) return { skipped: 'the RTT mainworld picked is a moon' };
            const pin = ExportCore.placeSheetsFor(v.h, v.bodyName, true)[0].place;
            const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
            const viaBody = b64(await ExportCore.renderRegionalSheet(w, v.h, v.bodyName, pin, 'w0'));
            // With the places (and any pins) moved off, nothing resolves: the explicit names render as given.
            const saved = st.places, savedPins = st.terrainPins; st.places = {}; st.terrainPins = {};
            const asPanel = b64(await ExportCore.renderRegionalSheet(w, v.h, v.panelName, pin, 'w0'));
            const asBody = b64(await ExportCore.renderRegionalSheet(w, v.h, v.bodyName, pin, 'w0'));
            st.places = saved; st.terrainPins = savedPins;
            return { sameAsPanel: viaBody === asPanel, differsFromBody: viaBody !== asBody };
        }, pinned.rtt);
        check('the exported RTT sheet is rendered under the in-app name (and the name changes the sheet)',
            sheetName.sameAsPanel && sheetName.differsFromBody, sheetName);

        // Real exports.
        await page.evaluate(() => {
            window.downloadBlob = (c) => {
                let s = ''; for (let i = 0; i < c.length; i += 0x8000) s += String.fromCharCode.apply(null, c.subarray(i, i + 0x8000));
                window.__cap = btoa(s);
            };
        });
        for (const fmt of ['html', 'obsidian']) {
            const res = await page.evaluate(async fmt => {
                window.__cap = null;
                document.getElementById('btn-export-obsidian').click();
                const f = document.getElementById('obs-format'); f.value = fmt; f.dispatchEvent(new Event('change'));
                const defaults = {
                    version: document.getElementById('obs-version').value,
                    images: document.getElementById('obs-include-images').checked,
                    skipAirless: document.getElementById('obs-skip-airless').checked,
                };
                const v = document.getElementById('obs-version'); v.value = 'gm'; v.dispatchEvent(new Event('change'));
                const s = document.getElementById('obs-sector-select'); s.value = '1'; s.dispatchEvent(new Event('change'));
                const ss = document.getElementById('obs-subsector-select'); ss.value = 'A'; ss.dispatchEvent(new Event('change'));
                document.getElementById('obs-export-btn').click();
                for (let i = 0; i < 2400 && !window.__cap; i++) await new Promise(r => setTimeout(r, 250));
                const txt = document.getElementById('obs-progress-text').textContent;
                document.getElementById('obsidian-export-modal').style.display = 'none';
                return { b64: window.__cap, txt, defaults };
            }, fmt);
            check(`${fmt} export made (defaults: Referee, images on, skip airless on)`,
                !!res.b64 && res.defaults.version === 'gm' && res.defaults.images && res.defaults.skipAirless,
                { txt: res.txt, defaults: res.defaults });
            if (!res.b64) continue;
            const zip = readZip(Buffer.from(res.b64, 'base64'));
            const names = [...zip.keys()];
            for (const [k, v] of Object.entries(pinned)) {
                const hit = names.filter(n => /\.png$/i.test(n) && n.includes(' - ' + v.label + ' ('));
                check(`${fmt}: the ${k} place "${v.label}" has its regional sheet in the export`, hit.length === 1, hit.length ? hit : names.filter(n => n.includes(v.h.split('-')[2])).slice(0, 6));
            }
        }

        check('no page or console errors', errors.length === 0, errors.slice(0, 5));
    } catch (e) {
        check('harness ran to the end', false, String(e && e.stack || e));
    } finally {
        await browser.close();
    }
    const pass = results.filter(r => r.ok).length;
    for (const r of results) {
        console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}` + (r.ok ? '' : `\n      ${JSON.stringify(r.detail)}`.slice(0, 900)));
    }
    console.log(`\n${pass}/${results.length} passed`);
    process.exit(pass === results.length ? 0 : 1);
})();
