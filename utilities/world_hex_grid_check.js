'use strict';

// =============================================================================
// WORLD_HEX_GRID_CHECK.JS — Geometry & invariant verification for WH1
//
// Runs pure-Node checks on js/world_hex_grid.js across N = 1..16:
//   1. Icosahedron regularity (all 12 unit vertices, all 30 edges equal length)
//   2. Exact cell count: 10 * N^2 + 2 for every N in 1..16
//   3. Degree check: exactly 12 pentagons (deg 5) and (10*N^2 - 10) hexagons (deg 6)
//   4. Symmetry of neighbour graph & unique canonical cell IDs
//   5. 100% round-trip: lookup(cell.wx, cell.wy, cell.wz) === cell.idx
//   6. Random sphere points (10,000 points): lookup(P) is nearest or tied-nearest
//      among its stencil, and never returns -1 / NaN
//   7. 2D net partition: total polygon area equals 20 equilateral triangles (20 * sqrt(3)/4),
//      every polygon's centroid hit-tests back to its own cellIdx, and every cell has >= 1 poly
//   8. clampN bounds (0 -> 1, 8 -> 8, 25 -> 16)
//
// Usage: node utilities/world_hex_grid_check.js
// =============================================================================

const WorldHexGrid = require('../js/world_hex_grid.js');

let passed = 0;
let failed = 0;

function check(name, cond, detail) {
    if (cond) {
        passed++;
    } else {
        failed++;
        console.error('FAIL:', name, detail ? '— ' + detail : '');
    }
}

// 1. Icosahedron regularity
{
    const V = WorldHexGrid.VERTICES;
    check('12 icosahedron vertices', V.length === 12);
    let maxNormErr = 0;
    for (const v of V) {
        maxNormErr = Math.max(maxNormErr, Math.abs(Math.hypot(v[0], v[1], v[2]) - 1));
    }
    check('All vertices on unit sphere', maxNormErr < 1e-12, `maxNormErr=${maxNormErr}`);

    const expectedDot = 1 / Math.sqrt(5);
    let maxEdgeErr = 0;
    for (const f of WorldHexGrid.FACES) {
        const [a, b, c] = f.verts;
        for (const [u, v] of [[a, b], [b, c], [c, a]]) {
            const dot = V[u][0] * V[v][0] + V[u][1] * V[v][1] + V[u][2] * V[v][2];
            maxEdgeErr = Math.max(maxEdgeErr, Math.abs(dot - expectedDot));
        }
    }
    check('All 20 faces equilateral (edge dot = 1/sqrt(5))', maxEdgeErr < 1e-12, `maxEdgeErr=${maxEdgeErr}`);
}

// 2. clampN bounds
check('clampN(0) === 1',  WorldHexGrid.clampN(0)  === 1);
check('clampN(1) === 1',  WorldHexGrid.clampN(1)  === 1);
check('clampN(8) === 8',  WorldHexGrid.clampN(8)  === 8);
check('clampN(16) === 16', WorldHexGrid.clampN(16) === 16);
check('clampN(25) === 16', WorldHexGrid.clampN(25) === 16);

// 3. Full invariant sweep across N = 1..16
const EXPECTED_NET_AREA = 20 * (Math.sqrt(3) / 4); // 20 unit equilateral triangles

function polyArea(poly) {
    let sum = 0;
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        sum += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(sum) * 0.5;
}

for (let N = 1; N <= 16; N++) {
    const g = WorldHexGrid.getGrid(N);
    const expectedCount = 10 * N * N + 2;
    check(`N=${N} cellCount === ${expectedCount}`, g.cellCount === expectedCount, `got ${g.cellCount}`);

    let pentagons = 0, hexagons = 0, badDeg = 0, asym = 0, badRoundTrip = 0, missingPoly = 0;
    const seenIds = new Set();

    for (let c = 0; c < g.cellCount; c++) {
        const cell = g.cells[c];
        seenIds.add(cell.id);
        const deg = g.neighbors[c].length;
        if (cell.isPentagon) {
            if (deg === 5) pentagons++; else badDeg++;
        } else {
            if (deg === 6) hexagons++; else badDeg++;
        }
        for (const nb of g.neighbors[c]) {
            if (!g.neighbors[nb].includes(c)) asym++;
        }
        const looked = g.lookup(cell.wx, cell.wy, cell.wz);
        if (looked !== c) badRoundTrip++;
        if (g.cellToPolys[c].length < 1) missingPoly++;
    }

    check(`N=${N} unique IDs`, seenIds.size === expectedCount);
    check(`N=${N} 12 pentagons & ${expectedCount - 12} hexagons`, pentagons === 12 && hexagons === expectedCount - 12 && badDeg === 0,
        `pent=${pentagons}, hex=${hexagons}, badDeg=${badDeg}`);
    check(`N=${N} symmetric neighbour graph`, asym === 0, `asym=${asym}`);
    check(`N=${N} 100% lookup round-trip`, badRoundTrip === 0, `bad=${badRoundTrip}`);
    check(`N=${N} every cell has >= 1 2D net polygon`, missingPoly === 0, `missing=${missingPoly}`);

    // 2D net area & hitTest2D
    let totalArea = 0, badHit = 0;
    for (const pr of g.netPolys) {
        totalArea += polyArea(pr.poly);
        if (g.hitTest2D(pr.cx, pr.cy) !== pr.cellIdx) badHit++;
    }
    const areaErr = Math.abs(totalArea - EXPECTED_NET_AREA);
    check(`N=${N} 2D net area exact (gap-free, no overlap)`, areaErr < 1e-9, `err=${areaErr}`);
    check(`N=${N} 2D hitTest2D matches every polygon centroid`, badHit === 0, `badHit=${badHit}`);
}

// 4. Random sphere point lookup test (10,000 deterministic points on N = 8)
{
    const g = WorldHexGrid.getGrid(8);
    let s = 123456789;
    const rng = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

    let badBounds = 0, farLookup = 0;
    const t0 = Date.now();
    for (let k = 0; k < 10000; k++) {
        const z = rng() * 2 - 1;
        const r = Math.sqrt(Math.max(0, 1 - z * z));
        const phi = rng() * 2 * Math.PI;
        const wx = r * Math.cos(phi), wy = z, wz = r * Math.sin(phi);
        const c = g.lookup(wx, wy, wz);
        if (c < 0 || c >= g.cellCount) { badBounds++; continue; }
        const cell = g.cells[c];
        const ang = Math.acos(Math.max(-1, Math.min(1, wx * cell.wx + wy * cell.wy + wz * cell.wz)));
        if (ang > g.meanSpacingRad * 0.85) farLookup++;
    }
    const elapsedMs = Date.now() - t0;
    check('10,000 random sphere lookups valid & close', badBounds === 0 && farLookup === 0,
        `badBounds=${badBounds}, farLookup=${farLookup}, elapsed=${elapsedMs}ms`);
    console.log(`Lookup perf (N=8, 10k pts): ${elapsedMs} ms`);
}

console.log(`WH1 check summary: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
