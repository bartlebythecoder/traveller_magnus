// =============================================================================
// JUMP_MAP.JS — Exportable Hex Jump-Radius Map (v0.22.0)
//
// Right-click a single hex -> "JUMP MAP..." to open an interactive preview
// modal and download a high-resolution PNG centered on that hex.
//
// Features:
//   * Classic hexagonal cluster of radius Distance (1-12 parsecs) around the
//     selected hex, clipped cleanly to the cluster boundary.
//   * Full-map BFS Jump Count for Jump Number (1-12), hopping only between
//     visible populated systems (never jumping into a blank/vacant hex).
//   * Three optional displays:
//       1. Jump Number badges on every populated world in the cluster.
//       2. World List side panel (Name, Hex, UWP, Jumps), auto-wrapping into
//          multiple columns when needed.
//       3. Configurable radiating highlight (By Jumps or By Distance) with
//          stepped translucent hex shading deepening outward + crisp jump-shell
//          perimeter outlines and center-hex accent.
//
// Display/export only — stores nothing on hexStates or saved map files.
// Depends on: core.js, renderer.js (setJumpMapHook, draw, getHexPath,
//             baseHexSize, gridWidth, gridHeight), optional export_core.js.
// =============================================================================

'use strict';

window.JumpMap = (() => {

    const MODAL_ID = 'jump-map-modal';

    const PRESET_COLORS = [
        { name: 'Teal',    hex: '#45a29e' },
        { name: 'Amber',   hex: '#e6a23c' },
        { name: 'Crimson', hex: '#e05263' },
        { name: 'Emerald', hex: '#38b87c' },
        { name: 'Violet',  hex: '#9b72f2' },
    ];

    // Flat-top odd-q neighbor offsets, matching renderer.js drawBorderGroups().
    const HEX_NEIGHBOR = [
        [[1,  0], [1,  1]],  // side 0 (SE)
        [[0,  1], [0,  1]],  // side 1 (S)
        [[-1, 0], [-1, 1]],  // side 2 (SW)
        [[-1,-1], [-1, 0]],  // side 3 (NW)
        [[0, -1], [0, -1]],  // side 4 (N)
        [[1, -1], [1,  0]],  // side 5 (NE)
    ];

    // Session-persisted options (not saved to map JSON).
    const _lastOpts = {
        distance:       4,
        jumpNum:        2,
        showJumps:      true,
        showList:       true,
        showHighlight:  true,
        highlightMode:  'jumps',    // 'jumps' | 'distance'
        highlightColor: '#45a29e',
        highlightAlpha: 60,         // 15..100 (%)
        showRingLines:  true,
    };

    let _cleanupFns = [];

    // ── Helpers ───────────────────────────────────────────────────────────────

    function _clampInt(v, lo, hi, fallback) {
        const n = parseInt(v, 10);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(lo, Math.min(hi, n));
    }

    function _offsetToCube(q, r) {
        const x = q;
        const z = r - ((q - (q & 1)) >> 1);
        const y = -x - z;
        return { x, y, z };
    }

    function _cubeToOffset(x, z) {
        return { q: x, r: z + ((x - (x & 1)) >> 1) };
    }

    function _coordKey(q, r) {
        return q * 100000 + r;
    }

    function _hexToRgb(hex) {
        const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
        if (!m) return { r: 69, g: 162, b: 158 };
        const v = parseInt(m[1], 16);
        return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
    }

    function _rgba(rgb, alpha) {
        const a = Math.max(0, Math.min(1, alpha));
        return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a.toFixed(3)})`;
    }

    // Mirrors renderer.js Pass 2 visibility (full GM map view).
    function _isVisibleSystemHex(hexId) {
        if (!hexId || typeof isVacantHex === 'function' && isVacantHex(hexId)) return false;
        const raw = hexStates.get(hexId);
        const st = (typeof raw === 'string') ? { type: raw } : raw;
        if (!st || st.type !== 'SYSTEM_PRESENT') return false;
        const hidden = window.filterSuspended ? false : !!st.isHiddenByFilter;
        if (hidden) return false;
        if (typeof hideNoPlanetSystems !== 'undefined' && hideNoPlanetSystems) {
            const data = st.rttData || st.t5Data || st.mgt2eData || st.ctData;
            const aowStellarOnly = st.aowSystem && !st.aowSystem.mainworld;
            if ((data && data.isStellarOnly) || aowStellarOnly) return false;
        }
        return true;
    }

    function _shortHexCode(hexId, multiSector) {
        if (!hexId) return '';
        const parts = String(hexId).split('-');
        if (parts.length < 3) return hexId;
        return multiSector ? `${parts[0]}-${parts[2]}` : parts[2];
    }

    function _extractWorldInfo(hexId) {
        const raw = hexStates.get(hexId);
        const st = (typeof raw === 'string') ? { type: raw } : raw;
        if (!st || st.type !== 'SYSTEM_PRESENT') return null;

        let name = '';
        let uwp  = '';
        if (window.ExportCore && typeof ExportCore.resolveSystemName === 'function') {
            name = ExportCore.resolveSystemName(st) || '';
        }
        if (window.ExportCore && typeof ExportCore.resolveUWP === 'function') {
            const u = ExportCore.resolveUWP(st);
            if (u && u !== '???????-?') uwp = u;
        }
        const data = st.rttData || st.t5Data || st.mgt2eData || st.ctData;
        if ((!name || name === 'Unnamed') && data && data.name) name = data.name;
        if (!name || name === 'Unnamed') {
            if (st.aowSystem && st.aowSystem.mainworld && st.aowSystem.mainworld.name) {
                name = st.aowSystem.mainworld.name;
            }
        }
        if (!uwp && data && data.uwp) {
            uwp = (window.rttShowIndustry && st.rttData && data.industry != null)
                ? data.uwp.slice(0, -1) + data.industry
                : data.uwp;
        }
        if (!uwp && st.aowSystem && st.aowSystem.mainworld && st.aowSystem.mainworld.uwp) {
            uwp = st.aowSystem.mainworld.uwp;
        }
        return {
            hexId,
            name: (name && name !== 'Unnamed') ? name : `Hex ${_shortHexCode(hexId, false)}`,
            uwp:  uwp || '—',
            travelZone: (data && data.travelZone) || 'G',
        };
    }

    // ── Core Jump Calculation (Full-Map BFS + Shell Classification) ───────────

    // While the dialog is open the map behind it cannot change (its keys and
    // menus are blocked), so option changes that leave the origin, Distance
    // and Jump Number alone (highlight, colours, lists) reuse the last search
    // instead of repeating a full-map BFS. Cleared when the dialog closes.
    let _dataCache = null;      // { key, data } while the dialog is open
    let _cacheActive = false;
    function computeJumpData(originHexId, distance, jumpNum) {
        if (!_cacheActive || !isOpen()) return _computeJumpData(originHexId, distance, jumpNum);
        const key = [originHexId, distance, jumpNum, window.filterSuspended ? 1 : 0, hexStates.size].join('|');
        if (_dataCache && _dataCache.key === key) return _dataCache.data;
        const data = _computeJumpData(originHexId, distance, jumpNum);
        _dataCache = { key, data };
        return data;
    }

    function _computeJumpData(originHexId, distance, jumpNum) {
        const dist = _clampInt(distance, 1, 12, 4);
        const jNum = _clampInt(jumpNum,  1, 12, 2);
        const oc   = getHexCoords(originHexId);
        if (!oc) return null;

        const oCube = _offsetToCube(oc.q, oc.r);

        // 1. Collect all valid hexes in the hexagonal cluster (dist <= distance)
        const clusterHexes = [];
        const clusterMap   = new Map();   // hexId -> entry
        const clusterSys   = new Set();
        const sectorSet    = new Set();

        for (let dx = -dist; dx <= dist; dx++) {
            const dyMin = Math.max(-dist, -dx - dist);
            const dyMax = Math.min( dist, -dx + dist);
            for (let dy = dyMin; dy <= dyMax; dy++) {
                const dz = -dx - dy;
                const d  = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
                const { q, r } = _cubeToOffset(oCube.x + dx, oCube.z + dz);
                const hexId = getHexId(q, r);
                if (!hexId) continue;
                const isSystem = _isVisibleSystemHex(hexId);
                const entry = { hexId, q, r, dist: d, isSystem };
                clusterHexes.push(entry);
                clusterMap.set(hexId, entry);
                if (isSystem) clusterSys.add(hexId);
                const sec = hexId.split('-')[0];
                if (sec) sectorSet.add(sec);
            }
        }

        // 2. Index of every visible populated system on the loaded map, as a
        //    flat grid (cell -> system index), however large the map: a route
        //    can wander any distance before it comes back into the cluster, so
        //    cutting the search off (it once stopped at ~30 parsecs on maps over
        //    15,000 hexes) made long routes "unreachable". Typed arrays rather
        //    than Maps keep the full-map search fast: timed 2026-12-15 on a
        //    400-sector map with 207,000 systems and a cluster world no route
        //    reaches, so the search runs through the whole map.
        const cols = gridWidth * 32;
        const rows = gridHeight * 40;
        const cell = new Int32Array(cols * rows).fill(-1);
        const sysQ = [], sysR = [], sysId = [];
        hexStates.forEach((raw, hexId) => {
            if (!_isVisibleSystemHex(hexId)) return;
            const c = getHexCoords(hexId);
            if (!c || c.q < 0 || c.r < 0 || c.q >= cols || c.r >= rows) return;            cell[c.q * rows + c.r] = sysId.length;
            sysQ.push(c.q); sysR.push(c.r); sysId.push(hexId);
        });
        const sysAt = (q, r) => (q < 0 || r < 0 || q >= cols || r >= rows) ? -1 : cell[q * rows + r];

        // 3. Full-map BFS from origin, hopping strictly to populated visible systems
        //    within <= jumpNum parsecs (never stepping into a blank hex).
        const nSys  = sysId.length;
        const jumps = new Int16Array(nSys).fill(-1);
        const originIdx = sysAt(oc.q, oc.r);
        if (originIdx >= 0) jumps[originIdx] = 0;

        let unreachedCluster = clusterSys.size - (clusterSys.has(originHexId) ? 1 : 0);

        // Precompute cube offsets within 1..jNum once
        const jumpOffsets = [];
        for (let dx = -jNum; dx <= jNum; dx++) {
            const dyMin = Math.max(-jNum, -dx - jNum);
            const dyMax = Math.min( jNum, -dx + jNum);
            for (let dy = dyMin; dy <= dyMax; dy++) {
                if (dx === 0 && dy === 0) continue;
                jumpOffsets.push([dx, -dx - dy]);
            }
        }
        const nOff = jumpOffsets.length;
        const offX = new Int32Array(nOff), offZ = new Int32Array(nOff);
        for (let i = 0; i < nOff; i++) { offX[i] = jumpOffsets[i][0]; offZ[i] = jumpOffsets[i][1]; }

        // Queue of system indexes; -1 stands for an origin that is not a system.
        const queue = new Int32Array(nSys + 1);
        let qHead = 0, qTail = 0;
        queue[qTail++] = originIdx;
        while (qHead < qTail && unreachedCluster > 0) {
            const ci = queue[qHead++];
            const cq = ci >= 0 ? sysQ[ci] : oc.q;
            const cr = ci >= 0 ? sysR[ci] : oc.r;
            const cx = cq;
            const cz = cr - ((cq - (cq & 1)) >> 1);
            const nextJumps = (ci >= 0 ? jumps[ci] : 0) + 1;

            for (let i = 0; i < nOff; i++) {
                const nx = cx + offX[i];
                const nq = nx;
                const nr = cz + offZ[i] + ((nx - (nx & 1)) >> 1);
                const si = sysAt(nq, nr);
                if (si < 0 || jumps[si] >= 0) continue;
                jumps[si] = nextJumps;
                if (clusterSys.has(sysId[si])) unreachedCluster--;
                queue[qTail++] = si;
            }
        }

        // jumpsMap is only ever read for hexes within the cluster plus one jump
        // (cluster systems, and stepping stones for the shell of blank hexes).
        const jumpsMap = new Map();
        jumpsMap.set(originHexId, 0);
        const reach = dist + jNum;
        for (let dx = -reach; dx <= reach; dx++) {
            const dyMin = Math.max(-reach, -dx - reach);
            const dyMax = Math.min( reach, -dx + reach);
            for (let dy = dyMin; dy <= dyMax; dy++) {
                const { q, r } = _cubeToOffset(oCube.x + dx, oCube.z + (-dx - dy));
                const si = sysAt(q, r);
                if (si >= 0 && jumps[si] >= 0) jumpsMap.set(sysId[si], jumps[si]);
            }
        }

        // 4. Jump-shell assignment for every hex in the cluster (used by "By Jumps" highlight):
        //    Origin = shell 0; every other hex gets min(jumps(steppingStone) + 1) across
        //    origin + all reachable populated systems within <= jumpNum parsecs (or null if
        //    no reachable stepping stone can reach that hex in a single jump).
        const shellMap = new Map();
        shellMap.set(originHexId, 0);
        let maxShell = 0;

        for (let hi = 0; hi < clusterHexes.length; hi++) {
            const h = clusterHexes[hi];
            if (h.hexId === originHexId) continue;

            if (h.isSystem) {
                const j = jumpsMap.has(h.hexId) ? jumpsMap.get(h.hexId) : null;
                shellMap.set(h.hexId, j);
                if (j != null && j > maxShell) maxShell = j;
                continue;
            }

            // Blank hex inside cluster: find minimum shell covering it
            let best = Infinity;
            if (h.dist <= jNum) {
                best = 1;
            } else {
                const hCube = _offsetToCube(h.q, h.r);
                for (let i = 0; i < jumpOffsets.length; i++) {
                    const off = jumpOffsets[i];
                    const { q: nq, r: nr } = _cubeToOffset(hCube.x + off[0], hCube.z + off[1]);
                    const si = sysAt(nq, nr);
                    if (si < 0) continue;
                    const sj = jumpsMap.get(sysId[si]);
                    if (sj != null && sj + 1 < best) {
                        best = sj + 1;
                        if (best === 2) break; // can't beat 2 when h.dist > jNum
                    }
                }
            }
            const sh = Number.isFinite(best) ? best : null;
            shellMap.set(h.hexId, sh);
            if (sh != null && sh > maxShell) maxShell = sh;
        }

        // 5. Build sorted World List
        const multiSector = sectorSet.size > 1;
        const originInfo = _isVisibleSystemHex(originHexId) ? _extractWorldInfo(originHexId) : null;
        const worlds = [];
        let maxJumps = 0;
        let reachableCount = 0;
        let unreachableCount = 0;

        for (let hi = 0; hi < clusterHexes.length; hi++) {
            const h = clusterHexes[hi];
            if (!h.isSystem || h.hexId === originHexId) continue;
            const info = _extractWorldInfo(h.hexId);
            if (!info) continue;
            const j = jumpsMap.has(h.hexId) ? jumpsMap.get(h.hexId) : null;
            if (j != null) {
                reachableCount++;
                if (j > maxJumps) maxJumps = j;
            } else {
                unreachableCount++;
            }
            worlds.push({
                hexId:      h.hexId,
                shortHex:   _shortHexCode(h.hexId, multiSector),
                name:       info.name,
                uwp:        info.uwp,
                travelZone: info.travelZone,
                dist:       h.dist,
                jumps:      j,
            });
        }

        worlds.sort((a, b) => {
            const ja = a.jumps == null ? Infinity : a.jumps;
            const jb = b.jumps == null ? Infinity : b.jumps;
            if (ja !== jb) return ja - jb;
            const nc = a.name.localeCompare(b.name);
            if (nc !== 0) return nc;
            return a.hexId.localeCompare(b.hexId);
        });

        // Sector display names for footer
        const sectorLabels = [...sectorSet].sort((a, b) => Number(a) - Number(b)).map(s => {
            const n = Number(s);
            return (window.sectorNames && window.sectorNames[n]) ? window.sectorNames[n] : `Sector ${s}`;
        });

        return {
            origin: {
                hexId:    originHexId,
                shortHex: _shortHexCode(originHexId, multiSector),
                q:        oc.q,
                r:        oc.r,
                isSystem: !!originInfo,
                name:     originInfo ? originInfo.name : `Empty Hex ${_shortHexCode(originHexId, multiSector)}`,
                uwp:      originInfo ? originInfo.uwp : null,
            },
            distance: dist,
            jumpNum:  jNum,
            clusterHexes,
            clusterMap,
            jumpsMap,
            shellMap,
            worlds,
            maxJumps,
            maxShell,
            reachableCount,
            unreachableCount,
            multiSector,
            sectorLabels,
        };
    }

    // ── Exact Hex Perimeter Loop Tracer ───────────────────────────────────────
    // Given an array of { q, r } entries, traces all closed outer/inner boundary
    // polygons in world coordinates. Handles pinch vertices cleanly.
    function _traceHexPerimeterLoops(entries, size) {
        const widthStep  = 1.5 * size;
        const heightStep = Math.sqrt(3) * size;
        const keySet = new Set();
        for (let i = 0; i < entries.length; i++) {
            keySet.add(_coordKey(entries[i].q, entries[i].r));
        }

        const edges = [];
        for (let i = 0; i < entries.length; i++) {
            const { q, r } = entries[i];
            const parity = q & 1;
            const cx = widthStep * q;
            const cy = heightStep * (r + (parity ? 0.5 : 0));

            const verts = [];
            for (let s = 0; s < 6; s++) {
                const a = (Math.PI / 180) * (60 * s);
                verts.push({ x: cx + size * Math.cos(a), y: cy + size * Math.sin(a) });
            }

            for (let side = 0; side < 6; side++) {
                const [dq, dr] = HEX_NEIGHBOR[side][parity];
                if (keySet.has(_coordKey(q + dq, r + dr))) continue;
                const v1 = verts[side];
                const v2 = verts[(side + 1) % 6];
                const mx = (v1.x + v2.x) * 0.5;
                const my = (v1.y + v2.y) * 0.5;
                const dx = cx - mx, dy = cy - my;
                const len = Math.hypot(dx, dy) || 1;
                edges.push({ v1, v2, normal: { x: dx / len, y: dy / len } });
            }
        }

        if (!edges.length) return [];

        const vKey = v => `${Math.round(v.x * 10)},${Math.round(v.y * 10)}`;
        const byStart = new Map();
        for (let i = 0; i < edges.length; i++) {
            const k = vKey(edges[i].v1);
            let arr = byStart.get(k);
            if (!arr) { arr = []; byStart.set(k, arr); }
            arr.push(i);
        }

        const visited = new Set();
        const loops   = [];
        for (let startIdx = 0; startIdx < edges.length; startIdx++) {
            if (visited.has(startIdx)) continue;
            const loop = [];
            let idx = startIdx;
            while (idx !== undefined && !visited.has(idx)) {
                visited.add(idx);
                const e = edges[idx];
                loop.push({ vertex: e.v1, normal: e.normal });
                const cands = byStart.get(vKey(e.v2));
                idx = undefined;
                if (cands) {
                    for (let c = 0; c < cands.length; c++) {
                        if (!visited.has(cands[c])) { idx = cands[c]; break; }
                    }
                }
            }
            if (loop.length >= 3) loops.push(loop);
        }
        return loops;
    }

    function _loopsToPath2D(loops, inset) {
        const path = new Path2D();
        for (let li = 0; li < loops.length; li++) {
            const loop = loops[li];
            const n = loop.length;
            for (let i = 0; i < n; i++) {
                const { vertex: V, normal: nOut } = loop[i];
                let x = V.x, y = V.y;
                if (inset) {
                    const nIn = loop[(i + n - 1) % n].normal;
                    const dot = nIn.x * nOut.x + nIn.y * nOut.y;
                    const denom = 1 + dot;
                    if (Math.abs(denom) < 1e-6) {
                        x = V.x + inset * nOut.x;
                        y = V.y + inset * nOut.y;
                    } else {
                        x = V.x + inset * (nIn.x + nOut.x) / denom;
                        y = V.y + inset * (nIn.y + nOut.y) / denom;
                    }
                }
                if (i === 0) path.moveTo(x, y);
                else         path.lineTo(x, y);
            }
            path.closePath();
        }
        return path;
    }

    // ── Canvas Drawing Helpers ────────────────────────────────────────────────

    function _fillRoundedRect(c, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
        c.beginPath();
        c.moveTo(x + rad, y);
        c.arcTo(x + w, y, x + w, y + h, rad);
        c.arcTo(x + w, y + h, x, y + h, rad);
        c.arcTo(x, y + h, x, y, rad);
        c.arcTo(x, y, x + w, y, rad);
        c.closePath();
    }

    function _truncateText(c, text, maxW) {
        if (c.measureText(text).width <= maxW) return text;
        let s = text;
        while (s.length > 1 && c.measureText(s + '…').width > maxW) {
            s = s.slice(0, -1);
        }
        return s + '…';
    }

    // ── Full-Resolution Jump Map Renderer ─────────────────────────────────────

    function render(originHexId, userOpts) {
        if (!initCanvas()) return null;

        const opts = Object.assign({}, _lastOpts, userOpts || {});
        opts.distance       = _clampInt(opts.distance, 1, 12, 4);
        opts.jumpNum        = _clampInt(opts.jumpNum,  1, 12, 2);
        opts.highlightAlpha = _clampInt(opts.highlightAlpha, 10, 100, 60);
        opts.highlightMode  = (opts.highlightMode === 'distance') ? 'distance' : 'jumps';

        const data = computeJumpData(originHexId, opts.distance, opts.jumpNum);
        if (!data || data.clusterHexes.length === 0) return null;

        const light = !!window.printMode;
        const size  = baseHexSize;
        const widthStep  = 1.5 * size;
        const heightStep = Math.sqrt(3) * size;

        // 1. Compute exact world bounding box of the hexagonal cluster
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < data.clusterHexes.length; i++) {
            const h = data.clusterHexes[i];
            const cx = widthStep * h.q;
            const cy = heightStep * (h.r + ((h.q & 1) ? 0.5 : 0));
            if (cx - size < minX) minX = cx - size;
            if (cx + size > maxX) maxX = cx + size;
            if (cy - heightStep * 0.5 < minY) minY = cy - heightStep * 0.5;
            if (cy + heightStep * 0.5 > maxY) maxY = cy + heightStep * 0.5;
        }
        const padW = size * 0.7;
        minX -= padW; maxX += padW;
        minY -= padW; maxY += padW;
        const worldW = maxX - minX;
        const worldH = maxY - minY;

        // 2. Output layout geometry (header + map pane + optional side list + footer)
        const headerH = 74;
        const footerH = 26;

        // Scale map canvas so every hex stays crisp and legible from Distance 1 to 12.
        const mapAreaH = Math.max(820, Math.min(2000, Math.round(worldH * 1.12)));
        const mapAreaW = Math.max(820, Math.round(mapAreaH * (worldW / worldH)));

        const rowH       = 30;
        const listPad    = 22;
        const listHeadH  = 48;
        const colHeadOff = 26;
        const colW       = 440;
        const colGap     = 24;

        // Entries in the side panel: pinned origin (if system) + all other cluster worlds
        const totalRows = (data.origin.isSystem ? 1 : 0) + data.worlds.length;
        let listCols = 1;
        let listPanelW = 0;
        let bodyH = mapAreaH;

        if (opts.showList) {
            const maxRowsPerCol = Math.max(8, Math.floor((mapAreaH - listPad * 2 - listHeadH - colHeadOff) / rowH));
            listCols = Math.max(1, Math.min(4, Math.ceil(Math.max(1, totalRows) / maxRowsPerCol)));
            if (totalRows > listCols * maxRowsPerCol) {
                const needRows = Math.ceil(totalRows / listCols);
                bodyH = Math.max(mapAreaH, listPad * 2 + listHeadH + colHeadOff + needRows * rowH);
            }
            listPanelW = listPad * 2 + listCols * colW + (listCols - 1) * colGap;
        }

        const totalW = mapAreaW + listPanelW;
        const totalH = headerH + bodyH + footerH;

        // 3. Prepare offscreen map-pane canvas (exact size of mapAreaW x bodyH)
        const capZoom = Math.min(mapAreaW / worldW, bodyH / worldH);
        const capCamX = minX - (mapAreaW / capZoom - worldW) * 0.5;
        const capCamY = minY - (bodyH    / capZoom - worldH) * 0.5;

        const clusterLoops = _traceHexPerimeterLoops(data.clusterHexes, size);
        const clipPath     = _loopsToPath2D(clusterLoops, 0);

        const hlRgb   = _hexToRgb(opts.highlightColor);
        const hlInt   = opts.highlightAlpha / 100;

        // Compute band count for stepped shading
        const maxStep = (opts.highlightMode === 'jumps')
            ? Math.max(1, data.maxShell)
            : Math.max(1, data.distance);

        function bandAlpha(step) {
            // Light near center, deepening outward.
            const t = (maxStep <= 1) ? 0.55 : (step - 1) / (maxStep - 1);
            const lo = light ? 0.08 : 0.08;
            const hi = light ? 0.44 : 0.50;
            return hlInt * (lo + (hi - lo) * t);
        }

        function bandFillStyle(step) {
            const t = (maxStep <= 1) ? 0.55 : (step - 1) / (maxStep - 1);
            const a = bandAlpha(step);
            if (!light) {
                // Darken the hue slightly as rings step outward while opacity rises
                const k = 1 - 0.18 * t;
                return `rgba(${Math.round(hlRgb.r * k)}, ${Math.round(hlRgb.g * k)}, ${Math.round(hlRgb.b * k)}, ${a.toFixed(3)})`;
            }
            const k = 1 - 0.25 * t;
            return `rgba(${Math.round(hlRgb.r * k)}, ${Math.round(hlRgb.g * k)}, ${Math.round(hlRgb.b * k)}, ${a.toFixed(3)})`;
        }

        // Render the map pane using the live renderer's exact draw() pipeline
        const mapOffscreen = document.createElement('canvas');
        mapOffscreen.width  = mapAreaW;
        mapOffscreen.height = bodyH;
        const mCtx = mapOffscreen.getContext('2d');

        // World names on the cluster's edge too long for their hex: the map
        // draw sets them aside (unclipped) and they are drawn in step 4e,
        // above the frame (Sean, 2026-12-15).
        const edgeNames = [];
        const savedCanvas = canvas;
        const savedCtx    = ctx;
        const savedZoom   = zoom;
        const savedCamX   = cameraX;
        const savedCamY   = cameraY;

        canvas  = mapOffscreen;
        ctx     = mCtx;
        zoom    = capZoom;
        cameraX = capCamX;
        cameraY = capCamY;

        try {
            const clusterIds = new Set(data.clusterHexes.map(h => h.hexId));
            setJumpMapHook({
                clipPath,
                edgeNames,
                clusterHexes: clusterIds,
                containsWorldPoint: (x, y) => {
                    const c = pixelToHex(x, y, baseHexSize);
                    const id = c ? getHexId(c.q, c.r) : null;
                    return !!id && clusterIds.has(id);
                },
                hideSelection: true,
                viewW: mapAreaW,
                viewH: bodyH,
                afterGrid: (gCtx) => {
                    if (!opts.showHighlight) return;
                    gCtx.save();
                    for (let i = 0; i < data.clusterHexes.length; i++) {
                        const h = data.clusterHexes[i];
                        if (h.dist === 0) continue; // center hex stays clean
                        let step = null;
                        if (opts.highlightMode === 'jumps') {
                            step = data.shellMap.get(h.hexId);
                        } else {
                            step = h.dist;
                        }
                        if (step == null || step <= 0) continue;
                        const cx = widthStep * h.q;
                        const cy = heightStep * (h.r + ((h.q & 1) ? 0.5 : 0));
                        const hexPath = getHexPath(cx, cy, size);
                        gCtx.fillStyle = bandFillStyle(step);
                        gCtx.fill(hexPath);
                    }
                    gCtx.restore();
                },
            });
            draw();
        } finally {
            setJumpMapHook(null);
            canvas  = savedCanvas;
            ctx     = savedCtx;
            zoom    = savedZoom;
            cameraX = savedCamX;
            cameraY = savedCamY;
        }

        // 4. Overlay crisp jump-shell outlines, center-hex accent, outer frame,
        //    and Jump Number badges on top of mapOffscreen (in world space).
        mCtx.save();
        mCtx.scale(capZoom, capZoom);
        mCtx.translate(-capCamX, -capCamY);

        // 4a. Jump boundary ring outlines (when highlight & ring lines are enabled)
        if (opts.showHighlight && opts.showRingLines) {
            const ringSets = [];
            if (opts.highlightMode === 'jumps') {
                for (let j = 1; j <= data.maxShell; j++) {
                    const hexes = data.clusterHexes.filter(h => {
                        const sh = data.shellMap.get(h.hexId);
                        return sh != null && sh <= j;
                    });
                    if (hexes.length) ringSets.push({ label: `${j}J`, step: j, hexes });
                }
            } else {
                for (let k = 1; k * data.jumpNum < data.distance; k++) {
                    const lim = k * data.jumpNum;
                    const hexes = data.clusterHexes.filter(h => h.dist <= lim);
                    if (hexes.length) ringSets.push({ label: `${k}J`, step: k, hexes });
                }
            }

            mCtx.save();
            mCtx.clip(clipPath);
            for (let ri = 0; ri < ringSets.length; ri++) {
                const rs = ringSets[ri];
                const loops = _traceHexPerimeterLoops(rs.hexes, size);
                if (!loops.length) continue;
                const p = _loopsToPath2D(loops, 1.5);
                const strokeAlpha = Math.max(0.45, Math.min(0.92, 0.45 + 0.4 * hlInt));
                mCtx.strokeStyle = _rgba(hlRgb, strokeAlpha);
                mCtx.lineWidth   = Math.max(2.0, 2.4 / capZoom);
                mCtx.lineJoin    = 'round';
                mCtx.lineCap     = 'round';
                mCtx.setLineDash([8 / capZoom, 5 / capZoom]);
                mCtx.stroke(p);
                mCtx.setLineDash([]);
            }
            mCtx.restore();
        }

        // 4b. Crisp outer hexagonal cluster border
        {
            const outerPath = _loopsToPath2D(clusterLoops, 0);
            mCtx.save();
            mCtx.strokeStyle = opts.showHighlight
                ? _rgba(hlRgb, light ? 0.85 : 0.78)
                : (light ? '#334155' : '#45a29e');
            mCtx.lineWidth = Math.max(2.5, 3.0 / capZoom);
            mCtx.lineJoin  = 'round';
            mCtx.stroke(outerPath);
            mCtx.restore();
        }

        // 4c. Center origin hex accent outline (only when Ring Borders are enabled)
        if (opts.showHighlight && opts.showRingLines) {
            const ocx = widthStep * data.origin.q;
            const ocy = heightStep * (data.origin.r + ((data.origin.q & 1) ? 0.5 : 0));
            const originPath = getHexPath(ocx, ocy, size - 2);
            mCtx.save();
            mCtx.strokeStyle = light ? _rgba(hlRgb, 1) : '#ffffff';
            mCtx.lineWidth = Math.max(2.6, 3.2 / capZoom);
            mCtx.stroke(originPath);

            // Second subtle colored halo ring in dark mode so highlight color pops on center
            if (!light) {
                const innerPath = getHexPath(ocx, ocy, size - 5.5);
                mCtx.strokeStyle = _rgba(hlRgb, 0.9);
                mCtx.lineWidth   = Math.max(1.4, 1.6 / capZoom);
                mCtx.stroke(innerPath);
            }
            mCtx.restore();
        }

        // 4d. Jump Number badges on every populated world in the cluster
        if (opts.showJumps) {
            const badgeBorder = opts.showHighlight
                ? _rgba(hlRgb, 0.95)
                : (light ? '#0d6b64' : '#66fcf1');
            const badgeBg     = light ? 'rgba(255, 255, 255, 0.94)' : 'rgba(11, 12, 16, 0.90)';
            const badgeText   = light ? '#0f172a' : '#f1f5f9';
            const unreachBdr  = light ? '#94a3b8' : '#64748b';
            const unreachTxt  = light ? '#64748b' : '#94a3b8';

            mCtx.save();
            mCtx.textAlign    = 'center';
            mCtx.textBaseline = 'middle';
            mCtx.font         = 'bold 11.5px "Share Tech Mono", "Courier New", monospace';

            for (let i = 0; i < data.clusterHexes.length; i++) {
                const h = data.clusterHexes[i];
                if (!h.isSystem) continue;
                const cx = widthStep * h.q;
                const cy = heightStep * (h.r + ((h.q & 1) ? 0.5 : 0));
                const isOrigin = (h.hexId === data.origin.hexId);
                const j = isOrigin ? 0 : (data.jumpsMap.has(h.hexId) ? data.jumpsMap.get(h.hexId) : null);
                const label = isOrigin ? '0' : (j != null ? String(j) : '—');

                // Positioned at (+34, +5) in world units — clears hexId, starport,
                // world dot, gas giant (+26,-9), bases (-22,±11), UWP and world name.
                const bx = cx + 34;
                const by = cy + 5;
                const bh = 17;
                const bw = label.length >= 2 ? 22 : 17;

                _fillRoundedRect(mCtx, bx - bw * 0.5, by - bh * 0.5, bw, bh, bh * 0.5);
                mCtx.fillStyle   = badgeBg;
                mCtx.fill();
                mCtx.strokeStyle = (j == null) ? unreachBdr : badgeBorder;
                mCtx.lineWidth   = isOrigin ? 2.0 : 1.5;
                mCtx.stroke();

                mCtx.fillStyle = (j == null) ? unreachTxt : badgeText;
                mCtx.fillText(label, bx, by + 0.5);
            }
            mCtx.restore();
        }

        // 4e. Long world names on the cluster's edge, whole, over the frame, with
        //     a thin outline in the background colour so the frame line doesn't
        //     run through the letters.
        if (edgeNames.length) {
            mCtx.save();
            mCtx.textAlign    = 'center';
            mCtx.textBaseline = 'bottom';
            mCtx.lineJoin     = 'round';
            mCtx.strokeStyle  = light ? '#ffffff' : '#0b0c10';
            mCtx.lineWidth    = 3;
            for (const n of edgeNames) {
                mCtx.font = n.font;
                mCtx.strokeText(n.text, n.x, n.y);
                mCtx.fillStyle = n.color;
                mCtx.fillText(n.text, n.x, n.y);
                if (n.underline) {
                    const w = mCtx.measureText(n.text).width;
                    mCtx.save();
                    mCtx.strokeStyle = n.color;
                    mCtx.lineWidth   = 1 / capZoom;
                    mCtx.beginPath();
                    mCtx.moveTo(n.x - w / 2, n.y + 2);
                    mCtx.lineTo(n.x + w / 2, n.y + 2);
                    mCtx.stroke();
                    mCtx.restore();
                }
            }
            mCtx.restore();
        }

        mCtx.restore();

        // 5. Compose final full-resolution canvas (Header + Map + World List + Footer)
        const out = document.createElement('canvas');
        out.width  = totalW;
        out.height = totalH;
        const oCtx = out.getContext('2d');

        const P = light
            ? {
                bg: '#ffffff', panelBg: '#f8fafc', border: '#cbd5e1',
                title: '#0f172a', accent: '#0d6b64', sub: '#475569',
                text: '#1e293b', muted: '#64748b', rowAlt: '#f1f5f9',
            }
            : {
                bg: '#0b0c10', panelBg: '#10141c', border: '#273545',
                title: '#66fcf1', accent: '#45a29e', sub: '#94a3b8',
                text: '#e2e8f0', muted: '#64748b', rowAlt: 'rgba(255,255,255,0.03)',
            };

        // Background
        oCtx.fillStyle = P.bg;
        oCtx.fillRect(0, 0, totalW, totalH);

        // Draw map pane
        oCtx.drawImage(mapOffscreen, 0, headerH);

        // ── Header Bar ──
        oCtx.fillStyle = P.panelBg;
        oCtx.fillRect(0, 0, totalW, headerH);
        oCtx.strokeStyle = P.border;
        oCtx.lineWidth = 1;
        oCtx.beginPath();
        oCtx.moveTo(0, headerH - 0.5);
        oCtx.lineTo(totalW, headerH - 0.5);
        oCtx.stroke();

        const titleText = `JUMP MAP — ${data.origin.name}${data.origin.isSystem ? ` (${data.origin.shortHex})` : ''}`;
        oCtx.fillStyle = P.title;
        oCtx.font = 'bold 21px "Share Tech Mono", "Courier New", monospace';
        oCtx.textAlign = 'left';
        oCtx.textBaseline = 'top';
        oCtx.fillText(titleText, 22, 14);

        const subParts = [
            `Radius: ${data.distance} pc`,
            `Jump-${data.jumpNum}`,
            `Worlds: ${data.worlds.length + (data.origin.isSystem ? 1 : 0)}`,
            `Reachable: ${data.reachableCount}`,
        ];
        if (data.unreachableCount > 0) subParts.push(`Unreachable: ${data.unreachableCount}`);
        if (data.origin.uwp && data.origin.uwp !== '—') subParts.push(`Origin UWP: ${data.origin.uwp}`);

        oCtx.fillStyle = P.sub;
        oCtx.font = '13px "Share Tech Mono", "Courier New", monospace';
        oCtx.fillText(subParts.join('  ·  '), 22, 44);

        // Compact Highlight Legend on the right of the header
        if (opts.showHighlight) {
            const stepsToShow = Math.min(maxStep, 8);
            const swW = 24, swH = 14, swGap = 4;
            const legendW = stepsToShow * (swW + swGap) - swGap;
            const lx0 = totalW - 22 - legendW;
            const ly0 = 20;

            oCtx.textAlign = 'right';
            oCtx.fillStyle = P.sub;
            oCtx.font = '11px "Share Tech Mono", "Courier New", monospace';
            const modeLbl = (opts.highlightMode === 'jumps') ? 'SHADING: BY JUMPS' : 'SHADING: BY DISTANCE (PC)';
            oCtx.fillText(modeLbl, totalW - 22, ly0 - 4);

            for (let s = 1; s <= stepsToShow; s++) {
                const stepVal = (stepsToShow === maxStep)
                    ? s
                    : Math.round(1 + (s - 1) * (maxStep - 1) / (stepsToShow - 1));
                const sx = lx0 + (s - 1) * (swW + swGap);
                const sy = ly0 + 14;
                oCtx.fillStyle = P.bg;
                oCtx.fillRect(sx, sy, swW, swH);
                oCtx.fillStyle = bandFillStyle(stepVal);
                oCtx.fillRect(sx, sy, swW, swH);
                oCtx.strokeStyle = P.border;
                oCtx.lineWidth = 1;
                oCtx.strokeRect(sx + 0.5, sy + 0.5, swW - 1, swH - 1);

                oCtx.fillStyle = P.text;
                oCtx.font = '10px "Share Tech Mono", "Courier New", monospace';
                oCtx.textAlign = 'center';
                oCtx.textBaseline = 'top';
                oCtx.fillText(String(stepVal), sx + swW * 0.5, sy + swH + 3);
            }
        }

        // ── Optional World List Side Panel ──
        if (opts.showList) {
            const px = mapAreaW;
            const py = headerH;

            oCtx.fillStyle = P.panelBg;
            oCtx.fillRect(px, py, listPanelW, bodyH);
            oCtx.strokeStyle = P.border;
            oCtx.lineWidth = 1;
            oCtx.beginPath();
            oCtx.moveTo(px + 0.5, py);
            oCtx.lineTo(px + 0.5, py + bodyH);
            oCtx.stroke();

            // Panel heading
            oCtx.fillStyle = P.title;
            oCtx.font = 'bold 19px "Share Tech Mono", "Courier New", monospace';
            oCtx.textAlign = 'left';
            oCtx.textBaseline = 'top';
            oCtx.fillText(`WORLDS IN RANGE (J-${data.jumpNum})`, px + listPad, py + 14);

            const rows = [];
            if (data.origin.isSystem) {
                rows.push({
                    name: data.origin.name,
                    shortHex: data.origin.shortHex,
                    uwp: data.origin.uwp || '—',
                    jumps: 0,
                    isOrigin: true,
                });
            }
            for (let i = 0; i < data.worlds.length; i++) rows.push(data.worlds[i]);

            if (rows.length === 0) {
                oCtx.fillStyle = P.muted;
                oCtx.font = '16px "Share Tech Mono", "Courier New", monospace';
                oCtx.fillText('No populated worlds within range.', px + listPad, py + listHeadH + 14);
            } else {
                const rowsPerCol = Math.ceil(rows.length / listCols);
                const colTop = py + listHeadH;

                for (let ci = 0; ci < listCols; ci++) {
                    const cx0 = px + listPad + ci * (colW + colGap);

                    // Column header bar
                    oCtx.fillStyle = P.sub;
                    oCtx.font = 'bold 14px "Share Tech Mono", "Courier New", monospace';
                    oCtx.textAlign = 'left';
                    oCtx.textBaseline = 'top';
                    oCtx.fillText('WORLD', cx0 + 6,   colTop);
                    oCtx.fillText('HEX',   cx0 + 206, colTop);
                    oCtx.fillText('UWP',   cx0 + 282, colTop);
                    oCtx.textAlign = 'right';
                    oCtx.fillText('JUMPS', cx0 + colW - 6, colTop);

                    oCtx.strokeStyle = P.border;
                    oCtx.beginPath();
                    oCtx.moveTo(cx0, colTop + 21);
                    oCtx.lineTo(cx0 + colW, colTop + 21);
                    oCtx.stroke();

                    const start = ci * rowsPerCol;
                    const end   = Math.min(rows.length, start + rowsPerCol);

                    for (let ri = start; ri < end; ri++) {
                        const row = rows[ri];
                        const ry  = colTop + colHeadOff + (ri - start) * rowH;

                        if (row.isOrigin) {
                            oCtx.fillStyle = opts.showHighlight
                                ? _rgba(hlRgb, light ? 0.16 : 0.22)
                                : (light ? 'rgba(13,107,100,0.12)' : 'rgba(102,252,241,0.12)');
                            oCtx.fillRect(cx0, ry - 2, colW, rowH);
                        } else if ((ri - start) % 2 === 1) {
                            oCtx.fillStyle = P.rowAlt;
                            oCtx.fillRect(cx0, ry - 2, colW, rowH);
                        }

                        const isUnreach = !row.isOrigin && row.jumps == null;
                        oCtx.textBaseline = 'middle';
                        const midY = ry + rowH * 0.5 - 2;

                        // Name
                        oCtx.textAlign = 'left';
                        oCtx.font = row.isOrigin
                            ? 'bold 16px "Share Tech Mono", "Courier New", monospace'
                            : '16px "Share Tech Mono", "Courier New", monospace';
                        oCtx.fillStyle = isUnreach ? P.muted : (row.isOrigin ? P.title : P.text);
                        oCtx.fillText(_truncateText(oCtx, row.name, 192), cx0 + 6, midY);

                        // Hex
                        oCtx.font = '15px "Share Tech Mono", "Courier New", monospace';
                        oCtx.fillStyle = P.sub;
                        oCtx.fillText(row.shortHex, cx0 + 206, midY);

                        // UWP
                        oCtx.fillStyle = isUnreach ? P.muted : P.text;
                        oCtx.fillText(row.uwp, cx0 + 282, midY);

                        // Jumps
                        const jLabel = row.isOrigin ? '0' : (row.jumps != null ? String(row.jumps) : '—');
                        oCtx.textAlign = 'right';
                        oCtx.font = 'bold 16px "Share Tech Mono", "Courier New", monospace';
                        oCtx.fillStyle = isUnreach
                            ? P.muted
                            : (opts.showHighlight ? _rgba(hlRgb, 1) : P.accent);
                        oCtx.fillText(jLabel, cx0 + colW - 8, midY);
                    }
                }
            }
        }

        // ── Footer Bar ──
        const fy = headerH + bodyH;
        oCtx.fillStyle = P.panelBg;
        oCtx.fillRect(0, fy, totalW, footerH);
        oCtx.strokeStyle = P.border;
        oCtx.beginPath();
        oCtx.moveTo(0, fy + 0.5);
        oCtx.lineTo(totalW, fy + 0.5);
        oCtx.stroke();

        oCtx.fillStyle = P.muted;
        oCtx.font = '11px "Share Tech Mono", "Courier New", monospace';
        oCtx.textAlign = 'left';
        oCtx.textBaseline = 'middle';
        const secText = data.sectorLabels.length ? data.sectorLabels.join(' / ') : '';
        oCtx.fillText(`As Above, So Below${secText ? '  ·  ' + secText : ''}  ·  1 hex = 1 parsec`, 16, fy + footerH * 0.5);

        oCtx.textAlign = 'right';
        oCtx.fillText('Routes jump between populated worlds only (no empty-hex jumps)', totalW - 16, fy + footerH * 0.5);

        return { canvas: out, data, opts };
    }

    // ── Interactive Preview & Download Modal ──────────────────────────────────

    function isOpen() { return !!document.getElementById(MODAL_ID); }

    function close() {
        _dataCache = null;
        _cacheActive = false;
        const el = document.getElementById(MODAL_ID);
        if (el) el.remove();
        while (_cleanupFns.length) {
            const fn = _cleanupFns.pop();
            try { fn(); } catch (e) { /* ignore */ }
        }
    }

    function _downloadFilename(data) {
        const safe = s => String(s || '').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'hex';
        return `${safe(data.origin.name)}_${safe(data.origin.hexId)}_J${data.jumpNum}_R${data.distance}_jumpmap.png`;
    }

    function open(hexId) {
        if (!hexId || !getHexCoords(hexId)) {
            if (typeof showToast === 'function') showToast('Select a single hex to create a Jump Map.', 3000);
            return false;
        }
        close();
        _cacheActive = true;

        const light = !!window.printMode;
        const P = light
            ? {
                backdrop: 'rgba(15, 23, 42, 0.72)', bg: '#ffffff', barBg: '#f1f5f9',
                border: '#94a3b8', text: '#0f172a', accent: '#0d6b64', sub: '#475569',
                inputBg: '#ffffff', stageBg: '#e2e8f0',
            }
            : {
                backdrop: 'rgba(0, 0, 0, 0.86)', bg: '#0b0c10', barBg: '#121720',
                border: '#45a29e', text: '#c5c6c7', accent: '#66fcf1', sub: '#8a8f94',
                inputBg: '#0b0c10', stageBg: '#07080b',
            };

        const state = Object.assign({}, _lastOpts);
        let latestResult = null;

        const overlay = document.createElement('div');
        overlay.id = MODAL_ID;
        Object.assign(overlay.style, {
            position: 'fixed', inset: '0', zIndex: '9550',
            background: P.backdrop,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '18px',
            fontFamily: '"Share Tech Mono", "Courier New", monospace',
            color: P.text,
        });

        const box = document.createElement('div');
        Object.assign(box.style, {
            width: '96vw', maxWidth: '1480px', height: '92vh',
            background: P.bg, border: `1px solid ${P.border}`,
            display: 'flex', flexDirection: 'column',
            boxShadow: '0 20px 60px rgba(0,0,0,0.65)',
            overflow: 'hidden',
        });
        overlay.appendChild(box);

        // ── Top Title Bar ──
        const topBar = document.createElement('div');
        Object.assign(topBar.style, {
            display: 'flex', alignItems: 'center', gap: '12px',
            padding: '10px 16px', background: P.barBg,
            borderBottom: `1px solid ${P.border}`, flexShrink: '0',
        });

        const titleEl = document.createElement('div');
        Object.assign(titleEl.style, {
            fontSize: '15px', fontWeight: 'bold', color: P.accent,
            marginRight: 'auto', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        });
        titleEl.textContent = `JUMP MAP — ${hexId}`;

        const dimLabel = document.createElement('span');
        Object.assign(dimLabel.style, { fontSize: '11px', color: P.sub, whiteSpace: 'nowrap' });

        const btnStyle = {
            background: 'transparent', border: `1px solid ${P.border}`,
            color: P.accent, padding: '5px 14px', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '12px', fontWeight: 'bold',
            whiteSpace: 'nowrap',
        };

        const topBtnStyle = Object.assign({}, btnStyle, { padding: '4px 9px', fontSize: '11px' });

        // Zoom toolbar (in top bar)
        const zoomGroup = document.createElement('div');
        Object.assign(zoomGroup.style, {
            display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap',
        });
        const zoomOutBtn = document.createElement('button');
        zoomOutBtn.id = 'jm-zoom-out';
        zoomOutBtn.textContent = '−';
        zoomOutBtn.title = 'Zoom Out';
        Object.assign(zoomOutBtn.style, topBtnStyle, { padding: '4px 8px' });

        const zoomLbl = document.createElement('span');
        zoomLbl.id = 'jm-zoom-label';
        Object.assign(zoomLbl.style, {
            fontSize: '11px', color: P.text, minWidth: '58px', textAlign: 'center',
        });
        zoomLbl.textContent = 'Fit';

        const zoomInBtn = document.createElement('button');
        zoomInBtn.id = 'jm-zoom-in';
        zoomInBtn.textContent = '+';
        zoomInBtn.title = 'Zoom In';
        Object.assign(zoomInBtn.style, topBtnStyle, { padding: '4px 8px' });

        const zoomFitBtn = document.createElement('button');
        zoomFitBtn.id = 'jm-zoom-fit';
        zoomFitBtn.textContent = 'Fit';
        zoomFitBtn.title = 'Fit whole image to view';
        Object.assign(zoomFitBtn.style, topBtnStyle);

        const zoom100Btn = document.createElement('button');
        zoom100Btn.id = 'jm-zoom-100';
        zoom100Btn.textContent = '1:1';
        zoom100Btn.title = 'Actual PNG size (100%)';
        Object.assign(zoom100Btn.style, topBtnStyle);

        zoomGroup.append(zoomOutBtn, zoomLbl, zoomInBtn, zoomFitBtn, zoom100Btn);

        const maxBtn = document.createElement('button');
        maxBtn.id = 'jm-max-btn';
        maxBtn.textContent = 'Maximize';
        maxBtn.title = 'Maximize preview to full window';
        Object.assign(maxBtn.style, topBtnStyle);

        const dlBtn = document.createElement('button');
        dlBtn.id = 'jm-download-btn';
        dlBtn.textContent = 'Download PNG';
        Object.assign(dlBtn.style, btnStyle, {
            background: light ? '#0d6b64' : '#45a29e',
            color: light ? '#ffffff' : '#0b0c10',
            borderColor: light ? '#0d6b64' : '#66fcf1',
        });
        dlBtn.addEventListener('click', () => {
            if (!latestResult || !latestResult.canvas) return;
            const link = document.createElement('a');
            link.download = _downloadFilename(latestResult.data);
            link.href = latestResult.canvas.toDataURL('image/png');
            link.click();
            if (typeof showToast === 'function') showToast(`Downloaded ${link.download}`, 2500);
        });

        const closeBtn = document.createElement('button');
        closeBtn.id = 'jm-close-btn';
        closeBtn.textContent = '✕';
        closeBtn.title = 'Close (Esc)';
        Object.assign(closeBtn.style, btnStyle, { padding: '5px 10px' });
        closeBtn.addEventListener('click', close);

        topBar.append(titleEl, dimLabel, zoomGroup, maxBtn, dlBtn, closeBtn);
        box.appendChild(topBar);

        // ── Controls Bar ──
        const ctrlBar = document.createElement('div');
        Object.assign(ctrlBar.style, {
            display: 'flex', flexWrap: 'wrap', alignItems: 'center',
            gap: '12px 18px', padding: '10px 16px',
            background: P.barBg, borderBottom: `1px solid ${P.border}`,
            fontSize: '12px', flexShrink: '0',
        });

        const mkGroup = (...els) => {
            const g = document.createElement('div');
            Object.assign(g.style, { display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' });
            g.append(...els);
            return g;
        };
        const mkLabel = text => {
            const s = document.createElement('span');
            s.textContent = text;
            s.style.color = P.sub;
            return s;
        };
        const numStyle = {
            width: '48px', background: P.inputBg, color: P.accent,
            border: `1px solid ${P.border}`, padding: '2px 5px',
            fontFamily: 'inherit', fontSize: '12px', textAlign: 'center',
        };

        // Distance (1-12)
        const distInput = document.createElement('input');
        distInput.id = 'jm-distance';
        distInput.type = 'number'; distInput.min = '1'; distInput.max = '12'; distInput.step = '1';
        distInput.value = String(state.distance);
        Object.assign(distInput.style, numStyle);

        // Jump Number (1-12)
        const jumpInput = document.createElement('input');
        jumpInput.id = 'jm-jump-num';
        jumpInput.type = 'number'; jumpInput.min = '1'; jumpInput.max = '12'; jumpInput.step = '1';
        jumpInput.value = String(state.jumpNum);
        Object.assign(jumpInput.style, numStyle);

        // Checkboxes helper
        const mkCheck = (id, labelText, checked) => {
            const lbl = document.createElement('label');
            Object.assign(lbl.style, { display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', whiteSpace: 'nowrap' });
            const cb = document.createElement('input');
            cb.type = 'checkbox'; cb.id = id; cb.checked = !!checked;
            cb.style.cursor = 'pointer';
            const sp = document.createElement('span');
            sp.textContent = labelText;
            sp.style.color = P.text;
            lbl.append(cb, sp);
            return { lbl, cb };
        };

        const jumpsChk = mkCheck('jm-show-jumps', 'Jump Numbers', state.showJumps);
        const listChk  = mkCheck('jm-show-list',  'World List',   state.showList);
        const hlChk    = mkCheck('jm-show-hl',    'Radiating Highlight', state.showHighlight);

        // Highlight sub-controls
        const hlSub = document.createElement('div');
        Object.assign(hlSub.style, {
            display: state.showHighlight ? 'flex' : 'none',
            flexWrap: 'wrap', alignItems: 'center', gap: '10px',
            paddingLeft: '10px', borderLeft: `1px solid ${P.border}`,
        });

        const modeSel = document.createElement('select');
        modeSel.id = 'jm-hl-mode';
        Object.assign(modeSel.style, {
            background: P.inputBg, color: P.accent, border: `1px solid ${P.border}`,
            padding: '2px 6px', fontFamily: 'inherit', fontSize: '12px', cursor: 'pointer',
        });
        [
            ['jumps',    'By Jumps'],
            ['distance', 'By Distance'],
        ].forEach(([val, txt]) => {
            const o = document.createElement('option');
            o.value = val; o.textContent = txt;
            if (state.highlightMode === val) o.selected = true;
            modeSel.appendChild(o);
        });

        const swatchWrap = document.createElement('div');
        Object.assign(swatchWrap.style, { display: 'flex', alignItems: 'center', gap: '4px' });
        const colorInput = document.createElement('input');
        colorInput.id = 'jm-hl-color';
        colorInput.type = 'color';
        colorInput.value = state.highlightColor;
        Object.assign(colorInput.style, {
            width: '26px', height: '22px', padding: '0', border: `1px solid ${P.border}`,
            background: 'transparent', cursor: 'pointer',
        });

        PRESET_COLORS.forEach(p => {
            const sw = document.createElement('button');
            sw.type = 'button';
            sw.title = p.name;
            Object.assign(sw.style, {
                width: '16px', height: '16px', borderRadius: '50%',
                background: p.hex, border: `1px solid ${P.border}`,
                cursor: 'pointer', padding: '0',
            });
            sw.addEventListener('click', () => {
                colorInput.value = p.hex;
                state.highlightColor = p.hex;
                refresh();
            });
            swatchWrap.appendChild(sw);
        });
        swatchWrap.appendChild(colorInput);

        const alphaSlider = document.createElement('input');
        alphaSlider.id = 'jm-hl-alpha';
        alphaSlider.type = 'range'; alphaSlider.min = '15'; alphaSlider.max = '100'; alphaSlider.step = '5';
        alphaSlider.value = String(state.highlightAlpha);
        Object.assign(alphaSlider.style, { width: '78px', cursor: 'pointer' });
        const alphaVal = document.createElement('span');
        alphaVal.style.color = P.accent;
        alphaVal.style.minWidth = '32px';
        alphaVal.textContent = `${state.highlightAlpha}%`;

        const ringChk = mkCheck('jm-show-rings', 'Ring Borders', state.showRingLines);

        hlSub.append(
            mkGroup(mkLabel('Mode:'), modeSel),
            mkGroup(mkLabel('Color:'), swatchWrap),
            mkGroup(mkLabel('Intensity:'), alphaSlider, alphaVal),
            ringChk.lbl
        );

        ctrlBar.append(
            mkGroup(mkLabel('Distance (1–12):'), distInput),
            mkGroup(mkLabel('Jump (1–12):'), jumpInput),
            jumpsChk.lbl,
            listChk.lbl,
            hlChk.lbl,
            hlSub
        );
        box.appendChild(ctrlBar);

        // ── Preview Stage (interactive zoom + drag-to-pan + maximize) ──
        const stage = document.createElement('div');
        stage.id = 'jm-preview-stage';
        Object.assign(stage.style, {
            flex: '1 1 auto', minHeight: '0', position: 'relative',
            background: P.stageBg, overflow: 'hidden',
            cursor: 'grab', userSelect: 'none',
        });

        const previewImg = document.createElement('canvas');
        previewImg.id = 'jm-preview-canvas';
        Object.assign(previewImg.style, {
            position: 'absolute', left: '50%', top: '50%',
            transformOrigin: 'center center',
            boxShadow: '0 6px 28px rgba(0,0,0,0.45)',
            border: `1px solid ${P.border}`,
            pointerEvents: 'none',
        });
        stage.appendChild(previewImg);

        const stageHint = document.createElement('div');
        Object.assign(stageHint.style, {
            position: 'absolute', left: '10px', bottom: '8px',
            fontSize: '11px', color: P.sub,
            background: light ? 'rgba(255,255,255,0.82)' : 'rgba(11,12,16,0.75)',
            border: `1px solid ${P.border}`, padding: '2px 8px',
            pointerEvents: 'none',
        });
        stageHint.textContent = 'Scroll to zoom · Drag to pan · Double-click for 1:1';
        stage.appendChild(stageHint);
        box.appendChild(stage);

        let fitMode    = true;
        let viewScale  = 1;
        let panX       = 0;
        let panY       = 0;
        let maximized  = false;
        let dragging   = false;
        let dragLast   = null;

        function computeFitScale() {
            if (!previewImg.width || !previewImg.height) return 1;
            const pad = 24;
            const sw = Math.max(100, stage.clientWidth  - pad);
            const sh = Math.max(100, stage.clientHeight - pad);
            return Math.min(sw / previewImg.width, sh / previewImg.height, 1.5);
        }

        function applyTransform() {
            previewImg.style.width     = previewImg.width + 'px';
            previewImg.style.height    = previewImg.height + 'px';
            previewImg.style.transform = `translate(-50%, -50%) translate(${panX.toFixed(1)}px, ${panY.toFixed(1)}px) scale(${viewScale.toFixed(4)})`;
            const pct = Math.round(viewScale * 100);
            zoomLbl.textContent = fitMode ? `Fit (${pct}%)` : `${pct}%`;
        }

        function setFit() {
            fitMode   = true;
            viewScale = computeFitScale();
            panX      = 0;
            panY      = 0;
            applyTransform();
        }

        function setZoomAt(nextScale, anchorX, anchorY) {
            const minS = Math.min(0.15, computeFitScale() * 0.5);
            const clamped = Math.max(minS, Math.min(4.0, nextScale));
            const ratio = clamped / viewScale;
            if (anchorX != null && anchorY != null) {
                panX = anchorX - (anchorX - panX) * ratio;
                panY = anchorY - (anchorY - panY) * ratio;
            } else {
                panX *= ratio;
                panY *= ratio;
            }
            fitMode   = false;
            viewScale = clamped;
            applyTransform();
        }

        function toggleMaximize() {
            maximized = !maximized;
            if (maximized) {
                overlay.style.padding = '0';
                Object.assign(box.style, {
                    width: '100vw', maxWidth: 'none', height: '100vh',
                    border: 'none', boxShadow: 'none',
                });
                maxBtn.textContent = 'Restore';
                maxBtn.title = 'Restore modal size';
            } else {
                overlay.style.padding = '18px';
                Object.assign(box.style, {
                    width: '96vw', maxWidth: '1480px', height: '92vh',
                    border: `1px solid ${P.border}`,
                    boxShadow: '0 20px 60px rgba(0,0,0,0.65)',
                });
                maxBtn.textContent = 'Maximize';
                maxBtn.title = 'Maximize preview to full window';
            }
            if (fitMode) requestAnimationFrame(setFit);
        }

        zoomInBtn.addEventListener('click',  () => setZoomAt(viewScale * 1.25));
        zoomOutBtn.addEventListener('click', () => setZoomAt(viewScale / 1.25));
        zoomFitBtn.addEventListener('click', setFit);
        zoom100Btn.addEventListener('click', () => {
            fitMode = false; viewScale = 1; panX = 0; panY = 0; applyTransform();
        });
        maxBtn.addEventListener('click', toggleMaximize);

        stage.addEventListener('wheel', e => {
            e.preventDefault();
            const rect = stage.getBoundingClientRect();
            const ax = (e.clientX - rect.left) - rect.width  * 0.5;
            const ay = (e.clientY - rect.top)  - rect.height * 0.5;
            const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
            setZoomAt(viewScale * factor, ax, ay);
        }, { passive: false });

        stage.addEventListener('dblclick', e => {
            if (fitMode || Math.abs(viewScale - 1) > 0.05) {
                const rect = stage.getBoundingClientRect();
                const ax = (e.clientX - rect.left) - rect.width  * 0.5;
                const ay = (e.clientY - rect.top)  - rect.height * 0.5;
                setZoomAt(1, ax, ay);
            } else {
                setFit();
            }
        });

        stage.addEventListener('mousedown', e => {
            if (e.button !== 0) return;
            dragging = true;
            dragLast = { x: e.clientX, y: e.clientY };
            stage.style.cursor = 'grabbing';
        });

        const onWinMove = e => {
            if (!dragging || !dragLast) return;
            panX += e.clientX - dragLast.x;
            panY += e.clientY - dragLast.y;
            dragLast = { x: e.clientX, y: e.clientY };
            fitMode = false;
            applyTransform();
        };
        const onWinUp = () => {
            if (!dragging) return;
            dragging = false;
            dragLast = null;
            stage.style.cursor = 'grab';
        };
        const onWinResize = () => { if (fitMode) setFit(); };

        window.addEventListener('mousemove', onWinMove);
        window.addEventListener('mouseup',   onWinUp);
        window.addEventListener('resize',    onWinResize);
        _cleanupFns.push(() => {
            window.removeEventListener('mousemove', onWinMove);
            window.removeEventListener('mouseup',   onWinUp);
            window.removeEventListener('resize',    onWinResize);
        });

        // Render & sync preview
        function refresh() {
            state.distance       = _clampInt(distInput.value, 1, 12, state.distance);
            state.jumpNum        = _clampInt(jumpInput.value, 1, 12, state.jumpNum);
            state.showJumps      = jumpsChk.cb.checked;
            state.showList       = listChk.cb.checked;
            state.showHighlight  = hlChk.cb.checked;
            state.highlightMode  = modeSel.value;
            state.highlightColor = colorInput.value;
            state.highlightAlpha = _clampInt(alphaSlider.value, 15, 100, 60);
            state.showRingLines  = ringChk.cb.checked;

            Object.assign(_lastOpts, state);
            hlSub.style.display = state.showHighlight ? 'flex' : 'none';
            alphaVal.textContent = `${state.highlightAlpha}%`;

            const res = render(hexId, state);
            if (!res) return;
            latestResult = res;

            previewImg.width  = res.canvas.width;
            previewImg.height = res.canvas.height;
            previewImg.getContext('2d').drawImage(res.canvas, 0, 0);

            if (fitMode) setFit();
            else applyTransform();

            const d = res.data;
            titleEl.textContent = `JUMP MAP — ${d.origin.name}${d.origin.isSystem ? ` (${d.origin.shortHex})` : ''}`;
            dimLabel.textContent = `${res.canvas.width} × ${res.canvas.height} px  ·  ${d.reachableCount} reachable`;
        }

        distInput.addEventListener('change', () => { distInput.value = String(_clampInt(distInput.value, 1, 12, state.distance)); refresh(); });
        distInput.addEventListener('input',  () => { const v = parseInt(distInput.value, 10); if (v >= 1 && v <= 12) refresh(); });
        jumpInput.addEventListener('change', () => { jumpInput.value = String(_clampInt(jumpInput.value, 1, 12, state.jumpNum)); refresh(); });
        jumpInput.addEventListener('input',  () => { const v = parseInt(jumpInput.value, 10); if (v >= 1 && v <= 12) refresh(); });
        jumpsChk.cb.addEventListener('change', refresh);
        listChk.cb.addEventListener('change',  refresh);
        hlChk.cb.addEventListener('change',    refresh);
        modeSel.addEventListener('change',     refresh);
        colorInput.addEventListener('input',   refresh);
        alphaSlider.addEventListener('input',  refresh);
        ringChk.cb.addEventListener('change',  refresh);

        overlay.addEventListener('mousedown', e => {
            if (e.target === overlay) close();
        });

        const escHandler = e => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close();
            }
        };
        window.addEventListener('keydown', escHandler, true);
        _cleanupFns.push(() => window.removeEventListener('keydown', escHandler, true));

        document.body.appendChild(overlay);
        refresh();
        requestAnimationFrame(() => { if (fitMode) setFit(); });
        return true;
    }

    return {
        open,
        close,
        isOpen,
        computeJumpData,
        render,
    };

})();
