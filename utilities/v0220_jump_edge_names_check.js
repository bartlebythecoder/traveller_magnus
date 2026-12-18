// v0.22.0 test-plan check: C.3.5 long edge-world names drawn whole, above the frame.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_jump_edge_names_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const expect = { '17-P-3230|12': ['Bloomingdale', 'Kidderminster'], '18-K-1926|6': ['Arico el Nuevo', 'Sao Joao del Rei', 'Oak Grove', 'Campomorone'], '18-I-0825|3': ['Murnau am Staffels'], '18-J-1226|4': [] };
  const r = await page.evaluate(expect => {
    const out = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    for (const k of Object.keys(expect)) {
      const [h, d] = k.split('|');
      const seq = [];
      CanvasRenderingContext2D.prototype.fillText = function (t) { seq.push({ t: String(t), f: this.font }); return orig.apply(this, arguments); };
      try { JumpMap.render(h, { distance: +d, jumpNum: 2 }); } finally { CanvasRenderingContext2D.prototype.fillText = orig; }
      let lastBadge = -1; seq.forEach((s, i) => { if (s.f.includes('11.5px') && /Share Tech Mono/.test(s.f) && /^(\d+|—)$/.test(s.t)) lastBadge = i; });
      const after = seq.slice(lastBadge + 1).filter(s => /12px \W?Inter/.test(s.f)).map(s => s.t);
      const counts = Object.fromEntries(expect[k].map(n => [n, seq.filter(s => s.t === n && /Inter/.test(s.f)).length]));
      out.push({ k, after, counts, missing: expect[k].filter(n => !after.includes(n)), extra: after.filter(n => !expect[k].includes(n)) });
    }
    return out;
  }, expect);
  for (const x of r) rec(`C.3.5b edge names whole, above the frame ${x.k}`, (!x.missing.length && !x.extra.length && Object.values(x.counts).every(c => c === 1)) ? 'PASS' : 'FAIL', JSON.stringify(x));
  rec('jm7 errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 200));
});
