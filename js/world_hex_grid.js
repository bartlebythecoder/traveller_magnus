'use strict';

// =============================================================================
// WORLD_HEX_GRID.JS — Pole-aligned 20-triangle icosahedral hex grid (Goldberg GP(N,0))
//
// Pure-math spherical hex grid for the Traveller T5 World Hex Editor.
// Zero DOM dependencies — direct blueprint for ss6_navigator's C# port (spec D2).
//
// Spec: directives/world_hex_editor_spec.md §4.1
//   - Regular icosahedron with V[0] at North Pole (0, +1, 0), V[11] at South Pole (0, -1, 0)
//   - Coordinate convention matches PlanetRenderer:
//       wx = cos(lat) * cos(lon), wy = sin(lat), wz = cos(lat) * sin(lon)
//   - N = clamp(sizeCode, 1, 16) hex steps per triangle edge (~1,000 km/hex)
//   - 10 * N^2 + 2 canonical cells: 12 vertex pentagons + (10 * N^2 - 10) hexagons
//   - O(1) sphere lookup: lookup(wx, wy, wz) -> canonical cell index
//   - Exact 2D unfolded 20-triangle Traveller net polygons for the editor canvas
//
// Exposes window.WorldHexGrid (and module.exports for Node verification checks).
// =============================================================================

const WorldHexGrid = (() => {

    const MIN_N = 1;
    const MAX_N = 16;
    const SQRT3 = Math.sqrt(3);
    const H_TRI = SQRT3 / 2;

    // ── Fixed icosahedron geometry (12 vertices, 20 faces) ───────────────────

    const _VERTS = (() => {
        const v = new Array(12);
        const sinLat = 1 / Math.sqrt(5);
        const cosLat = 2 / Math.sqrt(5);
        const step   = (2 * Math.PI) / 5;

        v[0] = [0, 1, 0]; // North Pole
        for (let k = 0; k < 5; k++) {
            const lonN = -Math.PI + k * step;
            v[1 + k] = [cosLat * Math.cos(lonN), sinLat, cosLat * Math.sin(lonN)];
        }
        for (let k = 0; k < 5; k++) {
            const lonS = -Math.PI + (k + 0.5) * step;
            v[6 + k] = [cosLat * Math.cos(lonS), -sinLat, cosLat * Math.sin(lonS)];
        }
        v[11] = [0, -1, 0]; // South Pole
        return v;
    })();

    // 20 faces in canonical Traveller net order:
    //   0..4   North Polar (apex North Pole, base on Northern ring)
    //   5..9   Equatorial Downward (base on Northern ring, apex on Southern ring)
    //   10..14 Equatorial Upward (apex on Northern ring, base on Southern ring)
    //   15..19 South Polar (base on Southern ring, apex South Pole)
    // Each entry: { verts: [vA, vB, vC], p2: [[ax,ay], [bx,by], [cx,cy]] }
    const _FACES = (() => {
        const faces = new Array(20);
        for (let k = 0; k < 5; k++) {
            const k1 = (k + 1) % 5;
            // Band 0: North Polar (pointing UP)
            faces[k] = {
                verts: [0, 1 + k, 1 + k1],
                p2: [[k + 0.5, 0], [k, H_TRI], [k + 1, H_TRI]],
            };
            // Band 1: Equatorial Downward (pointing DOWN)
            faces[5 + k] = {
                verts: [6 + k, 1 + k, 1 + k1],
                p2: [[k + 0.5, 2 * H_TRI], [k, H_TRI], [k + 1, H_TRI]],
            };
            // Band 2: Equatorial Upward (pointing UP)
            faces[10 + k] = {
                verts: [1 + k1, 6 + k, 6 + k1],
                p2: [[k + 1, H_TRI], [k + 0.5, 2 * H_TRI], [k + 1.5, 2 * H_TRI]],
            };
            // Band 3: South Polar (pointing DOWN)
            faces[15 + k] = {
                verts: [11, 6 + k, 6 + k1],
                p2: [[k + 1, 3 * H_TRI], [k + 0.5, 2 * H_TRI], [k + 1.5, 2 * H_TRI]],
            };
        }
        return faces;
    })();

    // Precompute per-face outward normals, plane distances, and barycentric dual bases.
    const _FACE_GEOM = _FACES.map(face => {
        const A = _VERTS[face.verts[0]];
        const B = _VERTS[face.verts[1]];
        const C = _VERTS[face.verts[2]];

        const eBx = B[0] - A[0], eBy = B[1] - A[1], eBz = B[2] - A[2];
        const eCx = C[0] - A[0], eCy = C[1] - A[1], eCz = C[2] - A[2];

        let nx = eBy * eCz - eBz * eCy;
        let ny = eBz * eCx - eBx * eCz;
        let nz = eBx * eCy - eBy * eCx;
        const nLen = Math.hypot(nx, ny, nz);
        nx /= nLen; ny /= nLen; nz /= nLen;
        // Ensure outward normal (pointing away from origin)
        if (nx * A[0] + ny * A[1] + nz * A[2] < 0) {
            nx = -nx; ny = -ny; nz = -nz;
        }
        const dist = nx * A[0] + ny * A[1] + nz * A[2];

        const d00 = eBx * eBx + eBy * eBy + eBz * eBz;
        const d01 = eBx * eCx + eBy * eCy + eBz * eCz;
        const d11 = eCx * eCx + eCy * eCy + eCz * eCz;
        const invDen = 1 / (d00 * d11 - d01 * d01);

        const e1x = (d11 * eBx - d01 * eCx) * invDen;
        const e1y = (d11 * eBy - d01 * eCy) * invDen;
        const e1z = (d11 * eBz - d01 * eCz) * invDen;

        const e2x = (d00 * eCx - d01 * eBx) * invDen;
        const e2y = (d00 * eCy - d01 * eBy) * invDen;
        const e2z = (d00 * eCz - d01 * eBz) * invDen;

        return {
            ax: A[0], ay: A[1], az: A[2],
            nx, ny, nz, dist,
            e1x, e1y, e1z,
            e2x, e2y, e2z,
        };
    });

    // ── Helpers ───────────────────────────────────────────────────────────────

    function clampN(sizeCode) {
        const n = Math.round(Number(sizeCode) || 0);
        return Math.max(MIN_N, Math.min(MAX_N, n));
    }

    // Exact topological key for grid vertex (i, j) on face f with subdivision N.
    // Guarantees zero floating-point ambiguity across shared edges & corners.
    function _topoKey(f, i, j, N) {
        const verts = _FACES[f].verts;
        if (i === 0 && j === 0) return 'V:' + verts[0];
        if (i === N && j === 0) return 'V:' + verts[1];
        if (i === 0 && j === N) return 'V:' + verts[2];

        let v1 = -1, v2 = -1, t = 0;
        if (j === 0) {
            v1 = verts[0]; v2 = verts[1]; t = i;
        } else if (i === 0) {
            v1 = verts[0]; v2 = verts[2]; t = j;
        } else if (i + j === N) {
            v1 = verts[1]; v2 = verts[2]; t = j;
        }
        if (v1 >= 0) {
            return (v1 < v2)
                ? ('E:' + v1 + '-' + v2 + ':' + t)
                : ('E:' + v2 + '-' + v1 + ':' + (N - t));
        }
        return 'I:' + f + ':' + i + ',' + j;
    }

    // 2D point key for merging nodes shared across interior unfolded triangle edges
    // while keeping cut outer seams as distinct 2D polygons pointing to the same cell.
    function _pt2Key(x, y) {
        return Math.round(x * 10000) + ',' + Math.round(y * 10000);
    }

    function _pointInPoly(px, py, poly) {
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const xi = poly[i][0], yi = poly[i][1];
            const xj = poly[j][0], yj = poly[j][1];
            if (((yi > py) !== (yj > py)) &&
                (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }
        return inside;
    }

    // ── Grid builder & cache ─────────────────────────────────────────────────

    const _cache = new Map();

    function _buildGrid(N) {
        const stride   = N + 1;
        const cells    = [];
        const idToIdx  = new Map();
        const topoToId = new Map();
        const faceGrid = new Array(20);

        // 1. Create canonical cells (10 * N^2 + 2) and per-face lookup tables.
        for (let f = 0; f < 20; f++) {
            const fg = new Int32Array(stride * stride);
            fg.fill(-1);
            faceGrid[f] = fg;

            const fv = _FACES[f].verts;
            const A = _VERTS[fv[0]], B = _VERTS[fv[1]], C = _VERTS[fv[2]];

            for (let i = 0; i <= N; i++) {
                for (let j = 0; j <= N - i; j++) {
                    const key = _topoKey(f, i, j, N);
                    let idx = topoToId.get(key);
                    if (idx === undefined) {
                        const a = (N - i - j) / N;
                        const b = i / N;
                        const c = j / N;
                        let wx = a * A[0] + b * B[0] + c * C[0];
                        let wy = a * A[1] + b * B[1] + c * C[1];
                        let wz = a * A[2] + b * B[2] + c * C[2];
                        const len = Math.hypot(wx, wy, wz);
                        wx /= len; wy /= len; wz /= len;

                        const lat = Math.asin(Math.max(-1, Math.min(1, wy)));
                        const lon = Math.atan2(wz, wx);
                        const id  = f + ':' + i + ',' + j;

                        idx = cells.length;
                        cells.push({
                            idx,
                            id,
                            wx, wy, wz,
                            lat, lon,
                            isPentagon: key.charCodeAt(0) === 86, // 'V'
                        });
                        topoToId.set(key, idx);
                        idToIdx.set(id, idx);
                    }
                    fg[i * stride + j] = idx;
                }
            }
        }

        const cellCount = cells.length;

        // 2. Build spherical neighbour graph across all sub-triangles.
        const nbrSets = new Array(cellCount);
        for (let c = 0; c < cellCount; c++) nbrSets[c] = new Set();

        const addEdge = (u, v) => {
            if (u !== v) {
                nbrSets[u].add(v);
                nbrSets[v].add(u);
            }
        };

        for (let f = 0; f < 20; f++) {
            const fg = faceGrid[f];
            for (let i = 0; i < N; i++) {
                for (let j = 0; j < N - i; j++) {
                    const c00 = fg[i * stride + j];
                    const c10 = fg[(i + 1) * stride + j];
                    const c01 = fg[i * stride + (j + 1)];
                    addEdge(c00, c10);
                    addEdge(c10, c01);
                    addEdge(c01, c00);
                    if (i + j < N - 1) {
                        const c11 = fg[(i + 1) * stride + (j + 1)];
                        addEdge(c10, c11);
                        addEdge(c11, c01);
                    }
                }
            }
        }

        // Sort each cell's neighbours in consistent CCW order around its outward normal.
        const neighbors = new Array(cellCount);
        let angularSum = 0, angularCount = 0;
        for (let c = 0; c < cellCount; c++) {
            const cell = cells[c];
            const px = cell.wx, py = cell.wy, pz = cell.wz;
            // Tangent basis (t1, t2) orthogonal to P
            let rx = 0, ry = 1, rz = 0;
            if (Math.abs(py) > 0.9) { rx = 1; ry = 0; rz = 0; }
            let t1x = ry * pz - rz * py;
            let t1y = rz * px - rx * pz;
            let t1z = rx * py - ry * px;
            const t1Len = Math.hypot(t1x, t1y, t1z);
            t1x /= t1Len; t1y /= t1Len; t1z /= t1Len;
            const t2x = py * t1z - pz * t1y;
            const t2y = pz * t1x - px * t1z;
            const t2z = px * t1y - py * t1x;

            const arr = Array.from(nbrSets[c]);
            arr.sort((aIdx, bIdx) => {
                const na = cells[aIdx], nb = cells[bIdx];
                const aa = Math.atan2(
                    (na.wx - px) * t2x + (na.wy - py) * t2y + (na.wz - pz) * t2z,
                    (na.wx - px) * t1x + (na.wy - py) * t1y + (na.wz - pz) * t1z
                );
                const ab = Math.atan2(
                    (nb.wx - px) * t2x + (nb.wy - py) * t2y + (nb.wz - pz) * t2z,
                    (nb.wx - px) * t1x + (nb.wy - py) * t1y + (nb.wz - pz) * t1z
                );
                return aa - ab;
            });
            neighbors[c] = arr;

            for (let k = 0; k < arr.length; k++) {
                const nb = cells[arr[k]];
                const d  = Math.max(-1, Math.min(1, px * nb.wx + py * nb.wy + pz * nb.wz));
                angularSum += Math.acos(d);
                angularCount++;
            }
        }

        // Mean centre-to-centre angular spacing (radians) & effective cell radius.
        const meanSpacingRad    = angularCount > 0 ? (angularSum / angularCount) : 1;
        const cellAngularRadius = meanSpacingRad * 0.55;

        // 3. Build 2D unfolded net polygons (gap-free, exact triangle clipping at cuts).
        // Group incident 2D sub-triangles around each unique 2D node (x2, y2).
        const nodeMap = new Map(); // pt2Key -> { x, y, cellIdx, sectors: [...] }

        const getNode = (x, y, cellIdx) => {
            const k = _pt2Key(x, y);
            let node = nodeMap.get(k);
            if (!node) {
                node = { x, y, cellIdx, sectors: [] };
                nodeMap.set(k, node);
            }
            return node;
        };

        const addSubTri = (p0, c0, p1, c1, p2, c2) => {
            const cx = (p0[0] + p1[0] + p2[0]) / 3;
            const cy = (p0[1] + p1[1] + p2[1]) / 3;
            const pts = [p0, p1, p2];
            const cis = [c0, c1, c2];
            for (let s = 0; s < 3; s++) {
                const v  = pts[s];
                const q1 = pts[(s + 1) % 3];
                const q2 = pts[(s + 2) % 3];
                const node = getNode(v[0], v[1], cis[s]);
                const a1 = Math.atan2(q1[1] - v[1], q1[0] - v[0]);
                const a2 = Math.atan2(q2[1] - v[1], q2[0] - v[0]);
                let diff = a2 - a1;
                while (diff <= -Math.PI) diff += 2 * Math.PI;
                while (diff >   Math.PI) diff -= 2 * Math.PI;
                // Order the two edge rays of this 60-deg sector CCW (start -> end).
                const startPt = diff >= 0 ? q1 : q2;
                const endPt   = diff >= 0 ? q2 : q1;
                const startA  = diff >= 0 ? a1 : a2;
                const endA    = diff >= 0 ? a2 : a1;
                const midA    = Math.atan2(cy - v[1], cx - v[0]);
                node.sectors.push({
                    startA, endA, midA,
                    midStart: [(v[0] + startPt[0]) * 0.5, (v[1] + startPt[1]) * 0.5],
                    centroid: [cx, cy],
                    midEnd:   [(v[0] + endPt[0]) * 0.5,   (v[1] + endPt[1]) * 0.5],
                });
            }
        };

        for (let f = 0; f < 20; f++) {
            const fg = faceGrid[f];
            const [A2, B2, C2] = _FACES[f].p2;
            const pt2 = (i, j) => {
                const a = (N - i - j) / N, b = i / N, c = j / N;
                return [a * A2[0] + b * B2[0] + c * C2[0], a * A2[1] + b * B2[1] + c * C2[1]];
            };
            for (let i = 0; i < N; i++) {
                for (let j = 0; j < N - i; j++) {
                    const p00 = pt2(i, j),     c00 = fg[i * stride + j];
                    const p10 = pt2(i + 1, j), c10 = fg[(i + 1) * stride + j];
                    const p01 = pt2(i, j + 1), c01 = fg[i * stride + (j + 1)];
                    addSubTri(p00, c00, p10, c10, p01, c01);
                    if (i + j < N - 1) {
                        const p11 = pt2(i + 1, j + 1), c11 = fg[(i + 1) * stride + (j + 1)];
                        addSubTri(p10, c10, p11, c11, p01, c01);
                    }
                }
            }
        }

        // Assemble final 2D polygons (one per 2D node; seam cells have 2+ polygons).
        const netPolys = [];
        const cellToPolys = new Array(cellCount);
        for (let c = 0; c < cellCount; c++) cellToPolys[c] = [];

        const EPS_ANG = 0.05;
        const normAng = a => {
            let x = a % (2 * Math.PI);
            if (x < 0) x += 2 * Math.PI;
            return x;
        };

        for (const node of nodeMap.values()) {
            const secs = node.sectors;
            secs.sort((a, b) => a.midA - b.midA);

            // Detect whether sectors form a closed 360-deg fan (6 sectors) or an open arc at a net cut.
            let isClosed = (secs.length === 6);
            if (!isClosed && secs.length > 1) {
                // Find the angular gap > 65 deg so the open fan starts right after the gap.
                let gapIdx = -1, maxGap = 0;
                for (let s = 0; s < secs.length; s++) {
                    const cur  = secs[s];
                    const next = secs[(s + 1) % secs.length];
                    let g = normAng(next.startA - cur.endA);
                    if (g > maxGap) { maxGap = g; gapIdx = (s + 1) % secs.length; }
                }
                if (maxGap < EPS_ANG) {
                    isClosed = true;
                } else if (gapIdx > 0) {
                    secs.push(...secs.splice(0, gapIdx));
                }
            }

            const poly = [];
            if (isClosed) {
                for (let s = 0; s < secs.length; s++) poly.push(secs[s].centroid);
            } else {
                poly.push([node.x, node.y]);
                poly.push(secs[0].midStart);
                for (let s = 0; s < secs.length; s++) poly.push(secs[s].centroid);
                poly.push(secs[secs.length - 1].midEnd);
            }

            // Bounding box & icon centre. For closed hexes use node (x, y); for open
            // perimeter/notch polygons use the average of the m equal-area sector kites
            // (always strictly inside the polygon, even on the 8 concave 300-deg notches).
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (let p = 0; p < poly.length; p++) {
                const vx = poly[p][0], vy = poly[p][1];
                if (vx < minX) minX = vx;
                if (vx > maxX) maxX = vx;
                if (vy < minY) minY = vy;
                if (vy > maxY) maxY = vy;
            }
            let cx = node.x, cy = node.y;
            if (!isClosed) {
                let sx = 0, sy = 0;
                for (let s = 0; s < secs.length; s++) {
                    const sec = secs[s];
                    sx += (node.x + sec.midStart[0] + sec.centroid[0] + sec.midEnd[0]) * 0.25;
                    sy += (node.y + sec.midStart[1] + sec.centroid[1] + sec.midEnd[1]) * 0.25;
                }
                cx = sx / secs.length;
                cy = sy / secs.length;
            }

            const polyRec = {
                cellIdx: node.cellIdx,
                poly,
                cx,
                cy,
                isFull: isClosed,
                minX, minY, maxX, maxY,
            };
            const pIdx = netPolys.length;
            netPolys.push(polyRec);
            cellToPolys[node.cellIdx].push(pIdx);
        }

        // 4. Fast O(1) sphere lookup: (wx, wy, wz) -> canonical cell index.
        function lookup(wx, wy, wz) {
            let bestF = 0, bestDot = -2;
            for (let f = 0; f < 20; f++) {
                const g = _FACE_GEOM[f];
                const d = wx * g.nx + wy * g.ny + wz * g.nz;
                if (d > bestDot) { bestDot = d; bestF = f; }
            }
            const g  = _FACE_GEOM[bestF];
            const t  = g.dist / bestDot;
            const rx = t * wx - g.ax;
            const ry = t * wy - g.ay;
            const rz = t * wz - g.az;

            const fb = rx * g.e1x + ry * g.e1y + rz * g.e1z;
            const fc = rx * g.e2x + ry * g.e2y + rz * g.e2z;
            const fa = 1 - fb - fc;

            const sa = fa * N, sb = fb * N, sc = fc * N;
            let ra = Math.round(sa);
            let rb = Math.round(sb);
            let rc = Math.round(sc);
            const da = Math.abs(ra - sa);
            const db = Math.abs(rb - sb);
            const dc = Math.abs(rc - sc);

            if (da > db && da > dc) {
                ra = N - rb - rc;
            } else if (db > dc) {
                rb = N - ra - rc;
            } else {
                rc = N - ra - rb;
            }

            // Clamp safely into [0, N] with rb + rc <= N (guards edge float fuzz).
            if (rb < 0) rb = 0;
            if (rc < 0) rc = 0;
            if (rb > N) rb = N;
            if (rc > N) rc = N;
            if (rb + rc > N) {
                if (rb >= rc) rb = N - rc; else rc = N - rb;
            }

            return faceGrid[bestF][rb * stride + rc];
        }

        // 5. Hit-test a 2D point in net coordinates (x in [0, 5.5], y in [0, 3*H_TRI]).
        function hitTest2D(x2, y2) {
            for (let p = 0; p < netPolys.length; p++) {
                const pr = netPolys[p];
                if (x2 < pr.minX || x2 > pr.maxX || y2 < pr.minY || y2 > pr.maxY) continue;
                if (_pointInPoly(x2, y2, pr.poly)) return pr.cellIdx;
            }
            return -1;
        }

        return {
            N,
            cells,
            cellCount,
            idToIdx,
            neighbors,
            faceGrid,
            netPolys,
            cellToPolys,
            netWidth:  5.5,
            netHeight: 3 * H_TRI,
            hexRadius2D: 1 / (N * SQRT3),
            meanSpacingRad,
            cellAngularRadius,
            faces2D: _FACES.map(f => f.p2),
            lookup,
            hitTest2D,
        };
    }

    function getGrid(sizeOrN) {
        const N = clampN(sizeOrN);
        let grid = _cache.get(N);
        if (!grid) {
            grid = _buildGrid(N);
            _cache.set(N, grid);
        }
        return grid;
    }

    const api = {
        MIN_N,
        MAX_N,
        clampN,
        getGrid,
        VERTICES: _VERTS,
        FACES:    _FACES,
    };

    if (typeof window !== 'undefined') {
        window.WorldHexGrid = api;
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    return api;
})();
