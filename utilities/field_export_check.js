// ---------------------------------------------------------------------------
// FIELD VERSION EXPORT CHECK - v0.19.0.2 step 8.
//
// Tests the exporter by exporting. Loads sectors/regional_v2_baseline.json
// through the real Load input, then drives the real Export dialog (HTML
// Website, Referee, the dialog's own defaults otherwise) for subsectors 1-A and
// 1-B, which hold the baseline's six pins, and reads the pinned regional sheets
// out of the ZIP. Since the v0.20.0 regional map rework the pins become places
// on load and each exported sheet carries its place markers, so the terrain is
// proved on the BARE sheet and the export against the same sheet marked. Then:
//   1. v2 as loaded: every pinned site's bare sheet is byte-identical to the
//      one utilities/regional_v2_baseline_hashes.json recorded before any v3
//      code, and each exported sheet is exactly renderRegionalSheet with the
//      exporter's places (so all six differ from the bare baseline).
//   2. Upgraded to v3 on the World Look picker: all six sheets are exported, each
//      is exactly what ExportCore.renderRegionalSheet draws on v3 with its
//      places, and they are not the v2 sheets.
//   3. Saved through the Save button and loaded back: still v3, and the export
//      is byte-identical to step 2.
//   4. Forced back to v2 (WorldLooks.set): the export is byte-identical to step 1's
//      and the bare sheets to the baseline again.
//   5. A full-size older save with no terrainFieldVersion key (solo_6_2026_11_15.json with
//      the key removed, standing in for a pre-v0.18 save) loads as 1, the
//      picker on v1 with its upgrade line, with no page errors.
// Every exported page's <img> must resolve to a file in the ZIP.
//
// Run from the repo root:  node utilities/field_export_check.js   (~8 min)
// Uses regional_baseline.js's boot(): --disable-gpu and the clock frozen at the
// baseline's time, so a sheet's printed date cannot move its hash.
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { boot, HELPERS } = require('./regional_baseline.js');

const MAP = path.join(REPO, 'sectors', 'regional_v2_baseline.json');
const HASHES = JSON.parse(fs.readFileSync(path.join(REPO, 'utilities', 'regional_v2_baseline_hashes.json'), 'utf8'));
const SUBS = [[1, 'A'], [1, 'B']];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fvexport-'));

// Same 64-bit FNV pair as regional_baseline.js's in-page fnv(), so a ZIP
// member hashes to exactly what the baseline recorded.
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

const results = [];
const check = (label, ok, detail) => results.push({ label, ok, detail });

(async () => {
    const { browser, page } = await boot();
    await page.evaluate(HELPERS);
    // Capture the export ZIP. The Save button downloads through downloadBlob
    // too, so a save restores the original (window.__realDownloadBlob) first.
    await page.evaluate(() => {
        window.__realDownloadBlob = window.downloadBlob;
        window.downloadBlob = (content, filename) => {
            let bin = '';
            for (let i = 0; i < content.length; i += 0x8000)
                bin += String.fromCharCode.apply(null, content.subarray(i, i + 0x8000));
            window.__cap = { filename, b64: btoa(bin) };
        };
    });

    async function load(file) {
        await page.evaluate(() => hexStates.clear());
        await page.setInputFiles('#file-load-map', file);
        await page.waitForFunction(() => hexStates.size > 0, null, { timeout: 120000 });
        await page.waitForTimeout(1500);
    }
    // The World Look picker (v0.21.0) replaced the Tectonic/Classic radios
    // and the Corrected box; each look is a field version.
    const state = () => page.evaluate(() => ({
        fv: window.terrainFieldVersion,
        look: document.getElementById('input-world-look').value,
        upgrade: document.getElementById('world-look-upgrade').style.display !== 'none',
    }));
    // Change the look as the user would: through the picker's own setter,
    // accepting the "every world redraws" question an upgrade asks. A step
    // DOWN to a look the loaded file doesn't use isn't offered in the
    // picker, so this is also how the check forces v2 on a map loaded as v3.
    // The question is answered by boot()'s own accept-all dialog handler
    // (regional_baseline.js); a second handler here accepted the same dialog
    // twice and crashed the run.
    const setLook = async v => {
        await page.evaluate(v => WorldLooks.set(v), v);
    };

    // The pins' sheet labels, read the way the exporter names its files.
    const pinLabels = () => page.evaluate(() => {
        const out = [];
        for (const [hexId, st] of [...hexStates.entries()].sort()) {
            if (!st || !st.terrainPins) continue;
            for (const body of Object.keys(st.terrainPins))
                for (const p of ExportCore.pinnedSitesFor(hexId, body))
                    out.push({ hexId, body, slot: p.slot, label: ExportCore.sheetLabel(p) });
        }
        return out;
    });

    // What renderRegionalSheet draws now, per pin, by the baseline's keys.
    // marked = false: the BARE sheet at the pin (no markers), which is what the
    // baseline recorded, so it proves the terrain itself has not moved.
    // marked = true: exactly what the exporter draws since the v0.20.0 rework:
    // the pin's converted place (same name, same lat/lon) as the window's
    // centre, with every place the Referee export may show drawn on it.
    const directHashes = marked => page.evaluate(async marked => {
        const rb = window.__rb, out = {};
        for (const [hexId, st] of [...hexStates.entries()].sort()) {
            if (!st || !st.terrainPins) continue;
            const n = SystemViewer.normalizeSystem(st);
            const worlds = (n && n.worlds) || [];
            for (let wi = 0; wi < worlds.length; wi++) {
                const w = worlds[wi];
                const bodies = [[w, `w${wi}`]].concat((w.moons || []).map((m, mi) => [m, `w${wi}-m${mi}`]));
                for (const [b, fb] of bodies)
                    for (const pin of ExportCore.pinnedSitesFor(hexId, b.name)) {
                        const key = `${hexId} ${b.name} #${pin.slot}`;
                        if (!marked) {
                            out[key] = rb.hashBytes(await ExportCore.renderRegionalSheet(b, hexId, b.name, pin, fb));
                            continue;
                        }
                        const sh = ExportCore.placeSheetsFor(hexId, b.name, true)
                            .find(x => x.label === ExportCore.sheetLabel(pin));
                        out[key] = sh
                            ? rb.hashBytes(await ExportCore.renderRegionalSheet(b, hexId, b.name, sh.place, fb, { places: sh.places }))
                            : 'NO CONVERTED PLACE';
                    }
            }
        }
        return out;
    }, marked);

    // One export through the real dialog. Returns { hashes: {pinKey: hash}, problems }.
    async function exportAll(tag, labels) {
        const hashes = {}, problems = [];
        for (const [sec, sub] of SUBS) {
            const res = await page.evaluate(async ({ sec, sub }) => {
                window.__cap = null;
                document.getElementById('btn-export-obsidian').click();
                const fmt = document.getElementById('obs-format');
                fmt.value = 'html'; fmt.dispatchEvent(new Event('change'));
                const defaults = {
                    version: document.getElementById('obs-version').value,
                    images: document.getElementById('obs-include-images').checked,
                    skipAirless: document.getElementById('obs-skip-airless').checked,
                    systemImages: document.getElementById('obs-system-images').value,
                };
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
            }, { sec, sub });
            if (tag === 'v2 as loaded' && sub === 'A')
                check('export dialog defaults: Referee, world images on, skip airless on, system sheet',
                      res.defaults.version === 'gm' && res.defaults.images && res.defaults.skipAirless
                      && res.defaults.systemImages === 'sheet', res.defaults);
            if (!res.cap) { problems.push(`${sec}-${sub}: no ZIP (${res.err || res.txt})`); continue; }
            const zip = readZip(Buffer.from(res.cap.b64, 'base64'));
            const names = [...zip.keys()];
            // Every <img> on every page resolves to a ZIP member.
            for (const n of names.filter(n => /\.html$/i.test(n))) {
                const dir = path.posix.dirname(n);
                for (const m of zip.get(n).toString('utf8').matchAll(/<img src="([^"]+)"/g)) {
                    const t = path.posix.normalize(dir + '/' + decodeURIComponent(m[1]));
                    if (!zip.has(t)) problems.push(`${n} -> ${m[1]} missing`);
                }
            }
            const pages = names.filter(n => /\.html$/i.test(n)).map(n => zip.get(n).toString('utf8')).join('\n');
            for (const p of labels.filter(l => l.hexId.startsWith(`${sec}-${sub}-`))) {
                const files = names.filter(n => /\/images\//.test(n) && n.endsWith('.png')
                                              && path.posix.basename(n).includes(` - ${p.label} (`));
                const key = `${p.hexId} ${p.body} #${p.slot}`;
                if (files.length !== 1) { problems.push(`${key}: ${files.length} sheet files`); continue; }
                const base = path.posix.basename(files[0]);
                if (!pages.includes(base) && !pages.includes(encodeURIComponent(base)))
                    problems.push(`${key}: ${base} not shown on any page`);
                hashes[key] = fnv(zip.get(files[0]));
            }
        }
        return { hashes, problems };
    }

    const sameAs = (a, b) => {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        return [...keys].filter(k => a[k] !== b[k]);
    };
    const baseline = Object.fromEntries(Object.entries(HASHES.pinned).map(([k, v]) => [k, v.png]));

    // ── 1. v2 as loaded ─────────────────────────────────────────────────────
    await load(MAP);
    let s = await state();
    check('baseline loads as 2: picker on v2 with the upgrade line', s.fv === 2 && s.look === '2' && s.upgrade, s);
    const labels = await pinLabels();
    check('six pins on the baseline map', labels.length === 6, labels.map(l => l.label));
    let e = await exportAll('v2 as loaded', labels);
    check('v2 export: all six sheets exported and shown on a page', e.problems.length === 0
          && Object.keys(e.hashes).length === 6, e.problems);
    // Since the v0.20.0 rework the exported sheet carries place markers, so
    // the baseline is compared with the BARE sheet, and the export with the
    // same sheet marked as the exporter marks it.
    let d = sameAs(baseline, await directHashes(false));
    check('v2: every pinned site\'s bare sheet byte-identical to the pre-v3 baseline', d.length === 0, d);
    const direct2 = await directHashes(true);
    d = sameAs(direct2, e.hashes);
    check('v2 export: each sheet is exactly renderRegionalSheet with its places on v2', d.length === 0, d);
    const marked = Object.keys(e.hashes).filter(k => e.hashes[k] !== baseline[k]);
    check(`v2 export: every sheet carries its place markers (${marked.length} of 6 differ from the bare baseline)`,
          marked.length === 6, Object.keys(e.hashes).filter(k => !marked.includes(k)));
    const v2Export = e.hashes;
    console.log('step 1 done');

    // ── 2. Upgraded to v3 ───────────────────────────────────────────────────
    await setLook(3);
    s = await state();
    // v3 is older than the current look (4 since v0.21.0 E5), so the upgrade
    // line still shows; it would be hidden only if v3 were current.
    const cur = await page.evaluate(() => WorldLooks.current);
    check('upgrading to v3 sets 3', s.fv === 3 && s.look === '3' && s.upgrade === (3 < cur), Object.assign({ cur }, s));
    const direct3 = await directHashes(true);
    e = await exportAll('v3', labels);
    check('v3 export: all six sheets exported and shown on a page', e.problems.length === 0
          && Object.keys(e.hashes).length === 6, e.problems);
    d = sameAs(direct3, e.hashes);
    check('v3 export: each sheet is exactly renderRegionalSheet with its places on v3', d.length === 0, d);
    const changed = Object.keys(e.hashes).filter(k => e.hashes[k] !== v2Export[k]);
    check(`v3 export: sheets differ from v2 (${changed.length} of 6 changed)`, changed.length === 6,
          Object.keys(e.hashes).filter(k => !changed.includes(k)));
    const v3Export = e.hashes;
    console.log('step 2 done');

    // ── 3. Save on v3, load back ────────────────────────────────────────────
    await page.evaluate(() => {
        window.showSaveFilePicker = undefined;
        window.__stubDownloadBlob = window.downloadBlob;
        window.downloadBlob = window.__realDownloadBlob;
    });
    const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 60000 }),
        page.evaluate(() => document.getElementById('btn-save-map').click()),
    ]);
    const saved = path.join(tmp, 'saved_v3.json');
    await dl.saveAs(saved);
    await page.evaluate(() => { window.downloadBlob = window.__stubDownloadBlob; });
    await load(saved);
    s = await state();
    check('the saved v3 map loads back as 3', s.fv === 3 && s.look === '3', s);
    e = await exportAll('v3 reloaded', labels);
    d = sameAs(v3Export, e.hashes);
    check('v3 reloaded export: byte-identical to the v3 export before saving',
          e.problems.length === 0 && d.length === 0, { problems: e.problems, d });
    console.log('step 3 done');

    // ── 4. Forced back to v2 ────────────────────────────────────────────────
    await setLook(2);
    s = await state();
    check('forcing v2 sets 2', s.fv === 2 && s.look === '2', s);
    e = await exportAll('v2 again', labels);
    d = sameAs(v2Export, e.hashes);
    check('v2 again: every sheet byte-identical to the step 1 v2 export',
          e.problems.length === 0 && d.length === 0, { problems: e.problems, d });
    d = sameAs(baseline, await directHashes(false));
    check('v2 again: every bare sheet byte-identical to the baseline', d.length === 0, d);
    console.log('step 4 done');

    // ── 5. A full-size save with no field-version key ───────────────────────
    const solo = JSON.parse(fs.readFileSync(path.join(REPO, 'sectors', 'solo_6_2026_11_15.json'), 'utf8'));
    delete solo.settings.terrainFieldVersion;
    const nokey = path.join(tmp, 'solo_6_nokey.json');
    fs.writeFileSync(nokey, JSON.stringify(solo));
    const before = page._errors.length;
    await load(nokey);
    s = await state();
    check('solo_6_2026_11_15.json without terrainFieldVersion loads as 1: picker on v1 with the upgrade line',
          s.fv === 1 && s.look === '1' && s.upgrade, s);
    check('solo_6_2026_11_15.json without the key loads with no page errors', page._errors.length === before,
          page._errors.slice(before, before + 3));

    check('no page errors', page._errors.length === 0, page._errors.slice(0, 3));
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });

    let fails = 0;
    for (const r of results) {
        if (!r.ok) fails++;
        console.log((r.ok ? 'PASS ' : 'FAIL ') + r.label + (r.ok ? '' : '  ' + JSON.stringify(r.detail)));
    }
    console.log(`${results.length - fails}/${results.length} passed`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
