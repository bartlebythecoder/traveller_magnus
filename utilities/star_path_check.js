'use strict';
// Checks js/star_path.js against a brute-force shortest path (points sampled round
// every circle, joined wherever the line between them is clear). About 20 s, no browser.
// Usage (from the repo root): node utilities/star_path_check.js
const { shortest } = require('../js/star_path.js');
let fails = 0;
const rec = (ok, id, d) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${d || ''}`); };
const H = Math.hypot;
let seed = 12345;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

// Brute force: slightly LONG (it can only use sampled points on circles grown to
// circumscribe the arc's chords), so exact <= brute <= exact * (1 + tolerance).
function brute(a, b, discs, N = 72) {
  const ds = discs.map(d => ({ x: d.x, y: d.y, r: Math.min(d.r, H(a.x - d.x, a.y - d.y), H(b.x - d.x, b.y - d.y)) }));
  const grow = 1 / Math.cos(Math.PI / N);
  const pts = [a, b];
  ds.forEach(d => { for (let k = 0; k < N; k++) { const t = 2 * Math.PI * k / N;
    pts.push({ x: d.x + d.r * grow * Math.cos(t), y: d.y + d.r * grow * Math.sin(t) }); } });
  const seg = (p, q, c) => { const dx = q.x - p.x, dy = q.y - p.y, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((c.x - p.x) * dx + (c.y - p.y) * dy) / l)) : 0; return H(p.x + t * dx - c.x, p.y + t * dy - c.y); };
  const clear = (p, q) => ds.every(d => seg(p, q, d) >= d.r * (1 - 1e-9));
  const best = pts.map(() => Infinity), done = pts.map(() => false); best[0] = 0;
  for (;;) {
    let c = -1; best.forEach((v, i) => { if (!done[i] && v < Infinity && (c < 0 || v < best[c])) c = i; });
    if (c < 0) return null; if (c === 1) return best[1]; done[c] = true;
    pts.forEach((p, i) => { if (!done[i]) { const L = best[c] + H(p.x - pts[c].x, p.y - pts[c].y); if (L < best[i] && clear(pts[c], p)) best[i] = L; } });
  }
}

// Known answers
let r = shortest({ x: -10, y: 0 }, { x: 10, y: 0 }, [{ x: 0, y: 5, r: 4 }]);
rec(r.dist === 20 && !r.via.length, 'clear line stays straight', r.dist);
r = shortest({ x: -10, y: 0 }, { x: 20, y: 0 }, [{ x: 0, y: 0, r: 5 }]);
const want = Math.sqrt(75) + Math.sqrt(375) + 5 * (Math.PI - Math.acos(.5) - Math.acos(.25));
rec(Math.abs(r.dist - want) < 1e-9 && r.via[0] === 0, 'one circle, dead centre, by hand', `${r.dist} vs ${want}`);
r = shortest({ x: -3, y: 0 }, { x: 20, y: 0 }, [{ x: 0, y: 0, r: 5 }]);
rec(r.dist > 23 && r.dist < 26, 'end point inside the circle still gets out', r.dist);

// Random fields of 1 to 3 circles, overlapping or not
let n = 0, bad = [], worst = 0, walled = 0, refined = 0;
for (let i = 0; i < 1500 && n < 200; i++) {
  const discs = Array.from({ length: 1 + i % 3 }, () => ({ x: rnd() * 40 - 20, y: rnd() * 30 - 15, r: 2 + rnd() * 12 }));
  const a = { x: -30 + rnd() * 25, y: rnd() * 20 - 10 }, b = { x: 30 - rnd() * 25, y: rnd() * 20 - 10 };
  const e = shortest(a, b, discs); if (e.dist === e.straight) continue; n++;
  const back = shortest(b, a, discs), br = brute(a, b, discs);
  if (e.dist == null || br == null) { walled++; if (e.dist == null && br != null) bad.push(['no path found', i]); continue; }
  let rel = br / e.dist - 1;
  if (rel > 0.005) { refined++; rel = Math.min(br, ...[360, 540, 720].map(N => brute(a, b, discs, N) ?? Infinity)) / e.dist - 1; }   // coarse sampling misses narrow gaps
  worst = Math.max(worst, rel);
  if (rel < -1e-9 || rel > 0.005 || Math.abs(back.dist - e.dist) > 1e-6) bad.push([i, e.dist, br, back.dist]);
}
rec(n >= 150 && !bad.length, `${n} blocked random cases match brute force, same both ways`, `brute at most ${(worst * 100).toFixed(2)}% longer; ${refined} resampled finer; walled in ${walled}; ${JSON.stringify(bad.slice(0, 4))}`);

// No jumps as a world sweeps past two overlapping circles
let prev = null, jump = 0;
for (let k = 0; k <= 20000; k++) {
  const t = 2 * Math.PI * k / 20000;
  const d = shortest({ x: -150, y: 0 }, { x: 240 * Math.cos(t), y: 240 * Math.sin(t) }, [{ x: 0, y: 0, r: 80 }, { x: 60, y: 20, r: 50 }]).dist;
  if (prev != null) jump = Math.max(jump, Math.abs(d - prev)); prev = d;
}
rec(jump < 2 * Math.PI * 240 / 20000 * 1.01, 'no jump as a world goes round', `largest step ${jump.toFixed(4)}, the world itself moves ${(2 * Math.PI * 240 / 20000).toFixed(4)}`);
process.exit(fails ? 1 : 0);
