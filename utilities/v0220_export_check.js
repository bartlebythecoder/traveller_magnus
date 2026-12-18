// v0.22.0 test-plan check: E.5 real HTML and Obsidian exports byte-identical across window sizes (several minutes).
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_export_check.js
const { run } = require('./v0220_harness.js');
const crypto = require('crypto');
function readZip(buf) {
  const out = new Map(); let pos = 0;
  while (pos + 4 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
    const size = buf.readUInt32LE(pos + 18), nl = buf.readUInt16LE(pos + 26), xl = buf.readUInt16LE(pos + 28);
    const name = buf.toString('utf8', pos + 30, pos + 30 + nl); const at = pos + 30 + nl + xl;
    out.set(name, buf.subarray(at, at + size)); pos = at + size;
  }
  return out;
}
const md5 = b => crypto.createHash('md5').update(b).digest('hex').slice(0, 10);
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    window.downloadBlob = (content, filename) => {
      let bin = ''; for (let i = 0; i < content.length; i += 0x8000) bin += String.fromCharCode.apply(null, content.subarray(i, i + 0x8000));
      window.__cap = { filename, b64: btoa(bin) };
    };
    window.__hash = u8 => { let h = 2166136261 >>> 0; for (let i = 0; i < u8.length; i++) h = Math.imul(h ^ u8[i], 16777619) >>> 0; return h.toString(16); };
    window.__hc = c => __hash(c.getContext('2d').getImageData(0, 0, c.width, c.height).data);
  });
  async function doExport(fmt, version, sysImg) {
    const t0 = Date.now();
    const r = await ev(async ([fmt, version, sysImg]) => {
      window.__cap = null;
      document.getElementById('btn-export-obsidian').click();
      const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change')); };
      set('obs-format', fmt);
      const defaults = { version: document.getElementById('obs-version').value, images: document.getElementById('obs-include-images').checked,
        skipAirless: document.getElementById('obs-skip-airless').checked, systemImages: document.getElementById('obs-system-images').value };
      set('obs-version', version); set('obs-system-images', sysImg);
      set('obs-sector-select', '18'); set('obs-subsector-select', 'A');
      document.getElementById('obs-export-btn').click();
      for (let i = 0; i < 2400 && !window.__cap; i++) await new Promise(r => setTimeout(r, 250));
      document.getElementById('obsidian-export-modal').style.display = 'none';
      return { cap: window.__cap, defaults, txt: document.getElementById('obs-progress-text').textContent };
    }, [fmt, version, sysImg]);
    if (!r.cap) throw new Error('no zip ' + r.txt);
    const z = readZip(Buffer.from(r.cap.b64, 'base64'));
    const m = {}; for (const [k, v] of z) m[k] = md5(v);
    console.log(`   export ${fmt}/${version}/${sysImg}: ${z.size} files in ${Math.round((Date.now() - t0) / 1000)}s; defaults ${JSON.stringify(r.defaults)}`);
    return m;
  }
  const diff = (a, b) => {
    const ch = [], add = [], rem = [];
    for (const k of Object.keys(b)) { if (!(k in a)) add.push(k); else if (a[k] !== b[k]) ch.push(k); }
    for (const k of Object.keys(a)) if (!(k in b)) rem.push(k);
    return { ch, add, rem };
  };

  const cdp = await page.context().newCDPSession(page);
  const sizes = [['1600x1200', 1600, 1200, 1], ['800x600', 800, 600, 1], ['zoom200', 800, 600, 2]];
  const got = {};
  for (const [lab, w, h, d] of sizes) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: d, mobile: false }); await page.waitForTimeout(300);
    got[lab] = { html: await doExport('html', 'gm', 'sheet'), obs: await doExport('obsidian', 'player', 'sheet') };
  }
  for (const fmt of ['html', 'obs']) {
    const base = got['1600x1200'][fmt];
    const maps = Object.keys(base).filter(k => /\.png$/i.test(k) && !/ - /.test(k));
    for (const lab of ['800x600', 'zoom200']) {
      const d = diff(base, got[lab][fmt]);
      rec(`E.5.2 ${fmt} export ${lab} vs 1600x1200`, d.ch.length + d.add.length + d.rem.length === 0 ? 'PASS' : 'FAIL', `${Object.keys(base).length} files; changed ${JSON.stringify(d.ch).slice(0, 300)} added ${d.add.length} removed ${d.rem.length}; map-like files: ${maps.slice(0, 4).join(', ')}`);
    }
  }
  rec('E7 errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
