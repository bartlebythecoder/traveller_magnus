'use strict';
// Checks js/star_path.js against a brute-force shortest path (points sampled round
// every circle, joined wherever the line between them is clear). About 20 s, no browser.
// shortest3 (points in space round spheres) is checked against known answers and a string pulled tight.
// Usage (from the repo root): node utilities/star_path_check.js
const { shortest, shortest3 } = require('../js/star_path.js');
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

// In space. Turning a flat case any way round changes nothing, and one sphere is exactly the flat answer.
const turn = (p, [a, b, c]) => { let { x, y, z = 0 } = p;
  [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]; return { x, y, z, r: p.r }; };
let one = 0, off = 0;
for (let i = 0; i < 400; i++) {
  const a = { x: -30 + rnd() * 25, y: rnd() * 20 - 10 }, b = { x: 30 - rnd() * 25, y: rnd() * 20 - 10 }, d = { x: rnd() * 40 - 20, y: rnd() * 30 - 15, r: 2 + rnd() * 12 };
  const q = [rnd() * 6, rnd() * 6, rnd() * 6], e = shortest(a, b, [d]), g = shortest3(turn(a, q), turn(b, q), [turn(d, q)]);
  if (e.via.length) one++; off = Math.max(off, Math.abs(e.dist - g.dist)); if (e.via.length !== g.via.length) off = Infinity;
}
rec(one > 50 && off < 1e-6, `space: ${one} blocked one-sphere cases equal the flat answer`, `largest difference ${off}`);
// Several spheres: a string of points pulled tight outside them, from many starting sides.
const V = (p, q, f) => [0, 1, 2].map(i => f(p[i], q[i]));
function string3(a, b, balls) {
  const A = [a.x, a.y, a.z], B = [b.x, b.y, b.z], N = 32; let best = Infinity;
  const rs = balls.map(c => ({ c: [c.x, c.y, c.z], r: Math.min(c.r, H(a.x - c.x, a.y - c.y, a.z - c.z), H(b.x - c.x, b.y - c.y, b.z - c.z)) }));
  const ab = V(B, A, (p, q) => p - q), L = H(...ab);
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  let e2 = cross(ab, Math.abs(ab[2]) < L * 0.9 ? [0, 0, 1] : [1, 0, 0]); e2 = e2.map(v => v / H(...e2)); const e3 = cross(ab, e2).map(v => v / L);
  for (let k = 0; k < 8; k++) {
    const t = k * Math.PI / 4, side = e2.map((v, i) => v * Math.cos(t) + e3[i] * Math.sin(t));
    const P = Array.from({ length: N + 1 }, (_, i) => A.map((v, j) => v + ab[j] * i / N + side[j] * 40 * Math.sin(Math.PI * i / N)));
    for (let it = 0; it < 2500; it++) for (let i = 1; i < N; i++) {
      let p = V(P[i - 1], P[i + 1], (u, v) => (u + v) / 2);
      for (let z = 0; z < 3; z++) rs.forEach(s => { const d = V(p, s.c, (u, v) => u - v), l = H(...d); if (l < s.r) p = s.c.map((v, j) => v + d[j] * s.r / l); });
      P[i] = p;
    }
    let len = 0; for (let i = 0; i < N; i++) len += H(...V(P[i + 1], P[i], (u, v) => u - v)); best = Math.min(best, len);
  }
  return best;   // a little short: its chords cut the spheres' corners
}
let many = 0, longest = 0, shortBy = 0;
for (let i = 0; i < 600 && many < 40; i++) {
  const p = () => ({ x: rnd() * 40 - 20, y: rnd() * 40 - 20, z: 0, r: 3 + rnd() * 9 });
  const a = { x: -30, y: rnd() * 20 - 10, z: rnd() * 30 - 15 }, b = { x: 30, y: rnd() * 20 - 10, z: rnd() * 30 - 15 }, balls = [p(), p()];
  const g = shortest3(a, b, balls); if (g.via.length < 1) continue; many++;
  const rel = g.dist / string3(a, b, balls) - 1; longest = Math.max(longest, rel); shortBy = Math.min(shortBy, rel);
}
rec(many === 40 && longest < 0.02 && shortBy > -0.002, `space: ${many} blocked two-sphere cases against a pulled string`, `at most ${(longest * 100).toFixed(2)}% longer, ${(shortBy * 100).toFixed(2)}% shorter`);
process.exit(fails ? 1 : 0);
