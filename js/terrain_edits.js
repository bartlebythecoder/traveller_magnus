'use strict';

// =============================================================================
// TERRAIN_EDITS.JS — T5 World Hex Edit Layer (storage, catalogue, classifier)
//
// Spec: directives/world_hex_editor_spec.md
//   - 11 settled Phase 1 T5 terrain symbols (D5, §2.1)
//   - Optional per-body storage on state.terrainEdits["<body name>"] (D4, §5)
//   - Never added to HEX_VIEW_STATE_KEYS; older saves without it load cleanly
//   - World -> T5 classifier sampling PlanetRenderer.buildFieldSampler (WH2)
//   - T5 -> World smooth guidance engine added in WH4
//
// Exposes window.TerrainEdits (and module.exports for Node checks).
// =============================================================================

const TerrainEdits = (() => {

    const EDIT_SCHEMA_VERSION = 1;

    // ── Canonical Phase 1 T5 Symbol Catalogue (11 symbols, settled 2026-12-14) ──
    // Never rename keys once shipped; saved .json files store these keys in `hexes`.
    const SYMBOLS = [
        {
            key: 'ocean_depth', code: 71, label: 'Ocean Depth', group: 'Water',
            fill: '#143878', stroke: '#8bc4ff',
            // Guidance profile (used in WH4). `rugged` scales a regional map's own
            // local relief (Phase 2); the world image never reads it.
            isWater: true, relHeight: 0.18, detailAmp: 0.04, rugged: 1,
        },
        {
            key: 'ocean', code: 31, label: 'Ocean', group: 'Water',
            fill: '#2c6fb8', stroke: '#cde8ff',
            isWater: true, relHeight: 0.68, detailAmp: 0.05, rugged: 1,
        },
        {
            key: 'islands', code: 32, label: 'Islands', group: 'Water',
            fill: '#4da3c4', stroke: '#fff3d1',
            isWater: false, isIslands: true, relHeight: 0.0, detailAmp: 0.18, rugged: 1,
        },
        {
            key: 'clear', code: 11, label: 'Clear', group: 'Land',
            fill: '#c2b280', stroke: '#3a3220',
            isWater: false, relHeight: 0.18, detailAmp: 0.06, rugged: 0.45,
        },
        {
            key: 'woods', code: 14, label: 'Woods', group: 'Land',
            fill: '#5c8a47', stroke: '#192b12',
            isWater: false, biome: 'woods', relHeight: 0.24, detailAmp: 0.07, rugged: 0.6,
        },
        {
            key: 'rough', code: 13, label: 'Rough', group: 'Land',
            fill: '#9c8663', stroke: '#2c2317',
            isWater: false, relHeight: 0.54, detailAmp: 0.12, rugged: 1.25,
        },
        {
            key: 'mountain', code: 21, label: 'Mountain', group: 'Land',
            fill: '#7d7876', stroke: '#f0f4fa',
            isWater: false, relHeight: 0.88, detailAmp: 0.14, rugged: 1.7,
        },
        {
            key: 'desert', code: 22, label: 'Desert', group: 'Climate',
            fill: '#d6ae62', stroke: '#5a4014',
            isWater: false, biome: 'desert', relHeight: 0.25, detailAmp: 0.06, rugged: 0.55,
        },
        {
            key: 'icecap', code: 36, label: 'Icecap', group: 'Climate',
            fill: '#d6e3f5', stroke: '#355070',
            isWater: false, biome: 'icecap', relHeight: 0.30, detailAmp: 0.05, rugged: 0.5,
        },
        {
            key: 'crater', code: 74, label: 'Crater', group: 'Special',
            fill: '#6c6866', stroke: '#e8e2dc',
            isWater: false, biome: 'crater', relHeight: 0.35, detailAmp: 0.08, rugged: 0.9,
        },
        {
            key: 'volcano', code: 81, label: 'Volcano', group: 'Special',
            fill: '#4a2620', stroke: '#ff7b29',
            isWater: false, biome: 'volcano', relHeight: 0.86, detailAmp: 0.10, rugged: 1.2,
        },
    ];

    const SYMBOL_BY_KEY = Object.create(null);
    const SYMBOL_INDEX  = Object.create(null);
    SYMBOLS.forEach((s, idx) => {
        s.idx = idx;
        SYMBOL_BY_KEY[s.key] = s;
        SYMBOL_INDEX[s.key]  = idx;
    });

    // ── Storage helpers (state.terrainEdits["<body name>"]) ──────────────────

    function bodyNameOf(bodyOrName) {
        const raw = (typeof bodyOrName === 'string')
            ? bodyOrName
            : (bodyOrName && typeof bodyOrName.name === 'string' ? bodyOrName.name : '');
        if (window.TerrainPins && typeof TerrainPins.bodyNameOf === 'function') {
            return TerrainPins.bodyNameOf(raw);
        }
        return raw.trim() || 'Unnamed';
    }

    function _hexState(hexId) {
        try {
            return (typeof hexStates !== 'undefined' && hexStates &&
                    typeof hexStates.get === 'function')
                ? (hexStates.get(hexId) || null)
                : null;
        } catch (e) { return null; }
    }

    function _persist(hexId) {
        try {
            if (window.dbManager && typeof window.dbManager.saveHexes === 'function') {
                window.dbManager.saveHexes([hexId]);
            }
        } catch (e) { /* best effort */ }
    }

    function _currentSeedStr() {
        try {
            return (typeof masterSeed !== 'undefined' && masterSeed != null)
                ? String(masterSeed) : 'default';
        } catch (e) { return 'default'; }
    }

    function _currentFieldVersion() {
        return (typeof window !== 'undefined' && typeof window.terrainFieldVersion === 'number')
            ? window.terrainFieldVersion : 1;
    }

    function load(hexId, bodyOrName) {
        const st = _hexState(hexId);
        if (!st || !st.terrainEdits || typeof st.terrainEdits !== 'object') return null;
        const name = bodyNameOf(bodyOrName);
        const rec = st.terrainEdits[name];
        if (!rec || typeof rec !== 'object' || !rec.hexes || typeof rec.hexes !== 'object') return null;
        if (Object.keys(rec.hexes).length === 0) return null;
        return rec;
    }

    function hasEdits(hexId, bodyOrName) {
        return load(hexId, bodyOrName) !== null;
    }

    function save(hexId, bodyOrName, hexesObj, meta) {
        const st = _hexState(hexId);
        if (!st) return null;
        const name = bodyNameOf(bodyOrName);

        // Copy only valid symbol keys so corrupt/unknown keys never pollute saves.
        const cleanHexes = {};
        let count = 0;
        if (hexesObj && typeof hexesObj === 'object') {
            for (const [cellId, symKey] of Object.entries(hexesObj)) {
                if (SYMBOL_BY_KEY[symKey]) {
                    cleanHexes[cellId] = symKey;
                    count++;
                }
            }
        }

        if (count === 0) {
            clear(hexId, name);
            return null;
        }

        if (!st.terrainEdits || typeof st.terrainEdits !== 'object') {
            st.terrainEdits = {};
        }
        const sizeCode = (meta && typeof meta.sizeCode === 'number') ? meta.sizeCode : 8;
        const N = (meta && typeof meta.N === 'number')
            ? meta.N
            : (window.WorldHexGrid ? WorldHexGrid.clampN(sizeCode) : Math.max(1, Math.min(16, sizeCode || 8)));

        const rec = {
            version:      EDIT_SCHEMA_VERSION,
            sizeCode,
            N,
            seed:         (meta && meta.seed != null) ? String(meta.seed) : _currentSeedStr(),
            fieldVersion: (meta && typeof meta.fieldVersion === 'number') ? meta.fieldVersion : _currentFieldVersion(),
            hexes:        cleanHexes,
            updatedAt:    new Date().toISOString().slice(0, 10),
        };
        st.terrainEdits[name] = rec;
        _carryIntoHistory(hexId, name, rec);
        _persist(hexId);
        return rec;
    }

    // Painting is not part of map undo (Sean, 2026-12-15). Map undo/redo
    // restores whole hex-state snapshots, so a snapshot taken before this
    // change would bring back the old edits (or none). Writing the change into
    // this hex's copy in every undo and redo snapshot means no undo or redo
    // ever changes painting, while undoing an action that removed the hex's
    // system (Set Empty, regenerate) still restores it with its painting.
    // A snapshot where the hex is missing or vacant has no world to paint.
    function _carryIntoHistory(hexId, name, rec) {
        const stacks = [window.undoStack, window.redoStack];
        for (const stack of stacks) {
            if (!Array.isArray(stack)) continue;
            for (const snap of stack) {
                if (!snap || !Array.isArray(snap.hexStates)) continue;
                const entry = snap.hexStates.find(e => e && e[0] === hexId);
                const s = entry && entry[1];
                if (!s || typeof s !== 'object' || s.type === 'BLANK' || s.type === 'EMPTY') continue;
                if (rec) {
                    if (!s.terrainEdits || typeof s.terrainEdits !== 'object') s.terrainEdits = {};
                    s.terrainEdits[name] = JSON.parse(JSON.stringify(rec));
                } else if (s.terrainEdits && typeof s.terrainEdits === 'object') {
                    delete s.terrainEdits[name];
                    if (Object.keys(s.terrainEdits).length === 0) delete s.terrainEdits;
                }
            }
        }
    }

    // Sean, 2026-12-15: when a system is regenerated, its old painting is
    // deleted, so a new world can never pick up an old world's painting.
    // Called after generation and import paths (never on load), and after an
    // Edit System Save with { existenceOnly: true }.
    //
    // A painting is kept only when its world is still there:
    //   - a body of that name is in the hex's current system (by normalised
    //     name, the name every view looks edits up by; the mainworld records'
    //     and the hex's own names count too, as a margin), and
    //   - unless existenceOnly, it is the SAME world as before the action: the
    //     top undo snapshot (every generation path saves one first) had a body
    //     of that name in the same edition with the same size, atmosphere and
    //     hydrographics. Regenerating names worlds by the same scheme
    //     ("Hex II"), so a name alone can't tell a new world from an old one.
    //     Expand Socioeconomics, and the mainworld Expand System keeps, pass.
    // A hex whose system cannot be read is left alone. Undo snapshots are not
    // touched, so undoing the action brings the old painting back. Edit System
    // tracks worlds by _id itself (renames move painting there), so it only
    // needs the existence test. Returns the number of records deleted.
    // Objects on a world's orbit (js/orbit_objects.js) go by the same rules
    // (Sean, 2026-12-27).
    const _BY_BODY = ['terrainEdits', 'orbitObjects'];
    function _worldsByName(sys) {
        const m = new Map();
        const walk = l => (l || []).forEach(w => { if (w) { const k = bodyNameOf(w.name); if (!m.has(k)) m.set(k, w); walk(w.moons); } });
        walk(sys && sys.worlds);
        return m;
    }
    function _physSig(w) {
        if (typeof w.uwp === 'string' && w.uwp.length >= 4) return w.uwp.slice(1, 4);
        return [w.size, w.atm, w.hydro].join(',');
    }
    function _normalize(st) {
        try {
            return (window.SystemViewer && typeof SystemViewer.normalizeSystem === 'function')
                ? SystemViewer.normalizeSystem(st) : null;
        } catch (e) { return null; }
    }
    function pruneOrphans(opts) {
        const existenceOnly = !!(opts && opts.existenceOnly);
        if (typeof hexStates === 'undefined' || !hexStates || typeof hexStates.forEach !== 'function') return 0;
        const painted = [];
        hexStates.forEach((st, hexId) => {
            if (st && _BY_BODY.some(f => st[f] && typeof st[f] === 'object')) painted.push(hexId);
        });
        if (painted.length === 0) return 0;

        // The state each painted hex had before the action, from the top undo snapshot.
        const before = new Map();
        if (!existenceOnly && Array.isArray(window.undoStack) && window.undoStack.length) {
            const snap = window.undoStack[window.undoStack.length - 1];
            const want = new Set(painted);
            if (snap && Array.isArray(snap.hexStates)) {
                for (const e of snap.hexStates) { if (e && want.has(e[0])) before.set(e[0], e[1]); }
            }
        }

        const changed = [];
        let removed = 0;
        painted.forEach(hexId => {
            const st = hexStates.get(hexId);
            let drop;
            if (st.type === 'BLANK' || st.type === 'EMPTY') {
                drop = () => true;                         // no world left to paint
            } else {
                const sys = _normalize(st);
                if (!sys || !Array.isArray(sys.worlds)) return;   // unreadable: keep everything
                const now = _worldsByName(sys);
                const keep = new Set(now.keys());
                ['mgt2eData', 'ctData', 't5Data', 'rttData'].forEach(k => {
                    if (st[k] && typeof st[k].name === 'string' && st[k].name.trim()) keep.add(bodyNameOf(st[k].name));
                });
                if (typeof st.name === 'string' && st.name.trim()) keep.add(bodyNameOf(st.name));
                const prevState = before.get(hexId);
                const prev = (prevState && prevState !== st) ? _normalize(prevState) : null;
                const then = prev ? _worldsByName(prev) : null;
                drop = k => {
                    if (!keep.has(k)) return true;
                    if (!then) return false;
                    const a = then.get(k), b = now.get(k);
                    if (!a || !b) return false;            // nothing to compare: keep
                    return prev.edition !== sys.edition || _physSig(a) !== _physSig(b);
                };
            }
            let n = 0;
            _BY_BODY.forEach(f => {
                if (!st[f] || typeof st[f] !== 'object') return;
                let gone = 0;
                Object.keys(st[f]).forEach(k => { if (drop(k)) { delete st[f][k]; gone++; } });
                if (gone && Object.keys(st[f]).length === 0) delete st[f];
                n += gone;
            });
            if (n === 0) return;
            removed += n;
            changed.push(hexId);
            if (typeof writeLogLine === 'function' && window.isLoggingEnabled) {
                writeLogLine(`Terrain edits and orbit objects: ${n} record(s) on ${hexId} deleted, their world is gone or regenerated`);
            }
        });
        if (changed.length) {
            try {
                if (window.dbManager && typeof window.dbManager.saveHexes === 'function') window.dbManager.saveHexes(changed);
            } catch (e) { /* best effort */ }
        }
        return removed;
    }

    function clear(hexId, bodyOrName) {
        const st = _hexState(hexId);
        if (!st || !st.terrainEdits || typeof st.terrainEdits !== 'object') return false;
        const name = bodyNameOf(bodyOrName);
        if (!Object.prototype.hasOwnProperty.call(st.terrainEdits, name)) return false;
        delete st.terrainEdits[name];
        if (Object.keys(st.terrainEdits).length === 0) {
            delete st.terrainEdits;
        }
        _carryIntoHistory(hexId, name, null);
        _persist(hexId);
        return true;
    }

    function isStale(editRec) {
        if (!editRec || typeof editRec !== 'object') return null;
        const curSeed = _currentSeedStr();
        const curFV   = _currentFieldVersion();
        const seedMismatch  = editRec.seed != null && String(editRec.seed) !== curSeed;
        const fieldMismatch = editRec.fieldVersion != null && editRec.fieldVersion !== curFV;
        if (!seedMismatch && !fieldMismatch) return null;
        return { seedMismatch, fieldMismatch, savedSeed: editRec.seed, savedFieldVersion: editRec.fieldVersion };
    }

    // ── World -> T5 Classifier (WH2) ─────────────────────────────────────────
    // Samples PlanetRenderer.buildFieldSampler across a 7-point (6 for pentagons)
    // spherical stencil per canonical cell so the starting T5 grid faithfully
    // portrays what the world image renders today.
    function classifyWorld(worldData, seed, options) {
        if (!window.WorldHexGrid || !window.PlanetRenderer ||
            typeof PlanetRenderer.buildFieldSampler !== 'function') {
            throw new Error('TerrainEdits.classifyWorld requires WorldHexGrid and PlanetRenderer.buildFieldSampler');
        }

        const sampler = PlanetRenderer.buildFieldSampler(worldData, seed);
        const flags   = sampler.flags;
        const pal     = sampler.palette;
        const N       = (options && typeof options.N === 'number')
            ? WorldHexGrid.clampN(options.N)
            : WorldHexGrid.clampN(flags.size || worldData.size || 1);
        const grid    = WorldHexGrid.getGrid(N);

        const baseline = new Array(grid.cellCount);
        const tzZones  = pal.tz ? new Array(grid.cellCount) : null;
        const sea      = pal.seaLevel;
        const landSpan = Math.max(0.05, 1 - sea);

        for (let c = 0; c < grid.cellCount; c++) {
            const cell = grid.cells[c];
            const nbrs = grid.neighbors[c];

            // Build stencil: cell centre + midpoints halfway toward each neighbour.
            const sampleCount = 1 + nbrs.length;
            let sumH = 0, minH = 2, maxH = -1;
            let landHits = 0;
            let sumPolar = 0;
            let maxCrater = 0;

            for (let k = 0; k < sampleCount; k++) {
                let wx, wy, wz;
                if (k === 0) {
                    wx = cell.wx; wy = cell.wy; wz = cell.wz;
                } else {
                    const nb = grid.cells[nbrs[k - 1]];
                    wx = cell.wx + (nb.wx - cell.wx) * 0.45;
                    wy = cell.wy + (nb.wy - cell.wy) * 0.45;
                    wz = cell.wz + (nb.wz - cell.wz) * 0.45;
                    const invL = 1 / Math.hypot(wx, wy, wz);
                    wx *= invL; wy *= invL; wz *= invL;
                }

                const h = sampler.heightAt(wx, wy, wz);
                sumH += h;
                if (h < minH) minH = h;
                if (h > maxH) maxH = h;
                if (h >= sea) landHits++;

                const lat = Math.asin(Math.max(-1, Math.min(1, wy)));
                sumPolar += sampler.polarBlendAt(lat);

                if (pal.isAirless) {
                    const cr = sampler.craterHitAt(wx, wy, wz);
                    if (cr > maxCrater) maxCrater = cr;
                }
            }

            const meanH     = sumH / sampleCount;
            const landFrac  = landHits / sampleCount;
            const meanPolar = sumPolar / sampleCount;

            // Tidally locked visual zone overlay (D5 — never replaces landform).
            if (tzZones) {
                const w = sampler.tzWeightsAt(cell.wx, cell.wz);
                if (w && w.baked >= 0.5)       tzZones[c] = 'baked';
                else if (w && w.frozen >= 0.5) tzZones[c] = 'frozen';
                else                           tzZones[c] = 'twilight';
            }

            // Deterministic classification into the 11 Phase 1 T5 symbols.
            let sym = 'clear';

            if (pal.isAirless && maxCrater >= 0.45) {
                sym = 'crater';
            } else if (flags.isIce) {
                sym = (meanH >= 0.80) ? 'mountain' : (meanH >= 0.55 ? 'rough' : 'icecap');
            } else if (meanPolar >= 0.55) {
                sym = 'icecap';
            } else if (flags.isMolten) {
                if (minH < 0.24 || meanH < 0.30) sym = 'volcano';
                else if (meanH >= 0.78)          sym = 'mountain';
                else if (meanH >= 0.48)          sym = 'rough';
                else                             sym = 'clear';
            } else if (flags.hasLiquidOcean) {
                if (landFrac <= 0.15) {
                    sym = (meanH < sea * 0.45) ? 'ocean_depth' : 'ocean';
                } else if (landFrac < 0.65) {
                    sym = 'islands';
                } else {
                    const tLand = (meanH - sea) / landSpan;
                    const tMax  = (maxH - sea) / landSpan;
                    if (tLand >= 0.72 || tMax >= 0.88)      sym = 'mountain';
                    else if (tLand >= 0.38)                 sym = 'rough';
                    else if (flags.isVegetated)             sym = 'woods';
                    else                                    sym = 'clear';
                }
            } else {
                // Dry / rock / desert / cold-desert / exotic-dry worlds (no liquid ocean)
                if (meanH >= 0.76 || maxH >= 0.90)          sym = 'mountain';
                else if (meanH >= 0.46)                     sym = 'rough';
                else if (flags.isDesert || flags.isColdDesert) sym = 'desert';
                else                                        sym = 'clear';
            }

            baseline[c] = sym;
        }

        return { grid, baseline, tzZones, sampler };
    }

    // Builds both the procedural baseline and the current symbol array (with any
    // saved overrides from editRecord overlaid on top).
    function resolveGridSymbols(worldData, seed, editRecord) {
        const opts = (editRecord && typeof editRecord.N === 'number') ? { N: editRecord.N } : undefined;
        const cls  = classifyWorld(worldData, seed, opts);
        const current   = cls.baseline.slice();
        const editedSet = new Set();

        if (editRecord && editRecord.hexes && typeof editRecord.hexes === 'object') {
            for (const [cellId, symKey] of Object.entries(editRecord.hexes)) {
                if (!SYMBOL_BY_KEY[symKey]) continue;
                const idx = cls.grid.idToIdx.get(cellId);
                if (idx !== undefined) {
                    current[idx] = symKey;
                    editedSet.add(idx);
                }
            }
        }

        return {
            grid:      cls.grid,
            baseline:  cls.baseline,
            current,
            editedSet,
            tzZones:   cls.tzZones,
            stale:     isStale(editRecord),
            sampler:   cls.sampler,
        };
    }

    // ── T5 -> World Smooth Guidance Engine (WH4) ─────────────────────────────
    // Turns sparse user hex edits into organic coastlines, mountain ridges, and
    // biome regions using 3D seeded domain warping + smooth C1 kernel blending,
    // while leaving untouched areas pixel-identical (D7) and allowing painted
    // water/land to override Hydrographics (D1).

    const _BLUE_WATER_STOPS = [
        { t: 0.00, c: [ 10,  30, 100] },
        { t: 0.35, c: [ 20,  68, 152] },
        { t: 0.70, c: [ 48, 118, 188] },
        { t: 0.92, c: [ 85, 158, 212] },
        { t: 1.00, c: [115, 178, 224] },
    ];
    const _DESERT_RAMP = [
        { t: 0.0, c: [142, 112,  60] },
        { t: 0.2, c: [178, 146,  82] },
        { t: 0.4, c: [202, 165,  88] },
        { t: 0.6, c: [182, 138,  68] },
        { t: 0.8, c: [142, 106,  55] },
        { t: 1.0, c: [112,  82,  46] },
    ];
    const _ICE_RAMP = [
        { t: 0.0, c: [148, 174, 212] },
        { t: 0.4, c: [182, 202, 230] },
        { t: 0.7, c: [208, 220, 238] },
        { t: 1.0, c: [236, 242, 252] },
    ];
    const _WOODS_RAMP = [
        { t: 0.00, c: [194, 172, 112] }, // beach
        { t: 0.08, c: [118, 142,  76] }, // coastal green
        { t: 0.30, c: [ 72, 110,  50] }, // dense woodland
        { t: 0.58, c: [ 86, 114,  62] }, // upland forest
        { t: 0.76, c: [110, 112,  92] }, // treeline
        { t: 0.88, c: [112, 108, 106] }, // rock
        { t: 1.00, c: [222, 228, 240] }, // snow peaks
    ];
    const _CLEAR_LAND_RAMP = [
        { t: 0.00, c: [194, 172, 112] }, // beach
        { t: 0.10, c: [176, 152,  98] }, // lowland
        { t: 0.35, c: [154, 134,  88] }, // plains
        { t: 0.60, c: [134, 116,  88] }, // upland
        { t: 0.78, c: [118, 108,  98] }, // highland
        { t: 0.88, c: [112, 108, 106] }, // mountain rock
        { t: 1.00, c: [222, 228, 240] }, // snow peaks
    ];

    function _sampleRamp(t, stops) {
        const tc = t < 0 ? 0 : (t > 1 ? 1 : t);
        for (let i = 1; i < stops.length; i++) {
            if (tc <= stops[i].t) {
                const s0 = stops[i - 1], s1 = stops[i];
                const f  = (tc - s0.t) / Math.max(1e-6, s1.t - s0.t);
                return [
                    s0.c[0] + (s1.c[0] - s0.c[0]) * f,
                    s0.c[1] + (s1.c[1] - s0.c[1]) * f,
                    s0.c[2] + (s1.c[2] - s0.c[2]) * f,
                ];
            }
        }
        const last = stops[stops.length - 1].c;
        return [last[0], last[1], last[2]];
    }

    function _lerp3(a, b, t) {
        return [
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t,
            a[2] + (b[2] - a[2]) * t,
        ];
    }

    // Build a fast per-render context from saved editRecord. Returns null when
    // there are no active edits (so unedited worlds skip the branch completely).
    function prepareRenderContext(editRec, worldData, palette) {
        if (!editRec || !editRec.hexes || typeof editRec.hexes !== 'object') return null;
        if (!window.WorldHexGrid) return null;

        const sizeVal = (editRec.N != null) ? editRec.N
            : ((editRec.sizeCode != null) ? editRec.sizeCode : (worldData && worldData.size ? worldData.size : 8));
        const grid = WorldHexGrid.getGrid(sizeVal);
        const cellSym  = new Int8Array(grid.cellCount);
        cellSym.fill(-1);

        let editCount = 0;
        for (const [cellId, symKey] of Object.entries(editRec.hexes)) {
            const sIdx = SYMBOL_INDEX[symKey];
            if (sIdx === undefined) continue;
            const cIdx = grid.idToIdx.get(cellId);
            if (cIdx !== undefined) {
                cellSym[cIdx] = sIdx;
                editCount++;
            }
        }
        if (editCount === 0) return null;

        // Mark edited cells + 1-ring + 2-ring neighbours for zero-noise early-out
        // on untouched regions of the planet (D7).
        const near1 = new Uint8Array(grid.cellCount);
        for (let c = 0; c < grid.cellCount; c++) {
            if (cellSym[c] >= 0) {
                near1[c] = 1;
                const nbrs = grid.neighbors[c];
                for (let k = 0; k < nbrs.length; k++) near1[nbrs[k]] = 1;
            }
        }
        const near2 = new Uint8Array(grid.cellCount);
        for (let c = 0; c < grid.cellCount; c++) {
            if (near1[c]) {
                near2[c] = 1;
                const nbrs = grid.neighbors[c];
                for (let k = 0; k < nbrs.length; k++) near2[nbrs[k]] = 1;
            }
        }

        const hydro = worldData ? (typeof worldData.hydrographics === 'number'
            ? worldData.hydrographics : parseInt(worldData.hydrographics, 16) || 0) : 0;
        const atm = worldData ? (typeof worldData.atmosphere === 'number'
            ? worldData.atmosphere : parseInt(worldData.atmosphere, 16) || 0) : 0;
        const hasNativeWater = palette.hasSpecular || (atm >= 10 && atm <= 12 && hydro > 0 && hydro < 15);
        const seaLevel = hasNativeWater ? palette.seaLevel : Math.max(palette.seaLevel, 0.42);

        // Hydrographics A (and Fluid Oceans F): sea level is 1.0, the top of the
        // height scale, so there is no room above it for painted land. Give it
        // the headroom a Hydrographics 9 world has, above 1.0, with the detail
        // halved so lowland does not dip back under. Every other world keeps
        // exactly the numbers it always had.
        const full = seaLevel > 0.95;

        return {
            grid,
            cellSym,
            near2,
            seaLevel,
            hasNativeWater,
            full,
            landSpan:    full ? 0.10 : Math.max(0.05, 1 - seaLevel),
            hMax:        full ? seaLevel + 0.10 : 0.999,
            landDetail:  full ? 0.5 : 1,
            landPalette: null,   // set by PlanetRenderer on a full-ocean world
            warpFreq:    Math.max(3.5, grid.N * 0.85),
            detailFreq:  Math.max(6.0, grid.N * 1.45),
            warpRadius:  grid.cellAngularRadius * 0.42,
            blendRadius: grid.cellAngularRadius * 1.55,
            cellRadius:  grid.cellAngularRadius,
        };
    }

    // The painted HEIGHT, and how much of each painted surface applies, at
    // unit-sphere point (wx, wy, wz). The ONE definition: evaluateAt() colours
    // the world image from it and TerrainField builds regional maps from it, so
    // the two cannot disagree. Returns null if untouched. The object returned is
    // reused by the next call: read it before calling again.
    const _G = {};
    function guideAt(editCtx, wx, wy, wz, h0, fbm3D, heightGrid) {
        const grid = editCtx.grid;
        const rawC = grid.lookup(wx, wy, wz);
        if (!editCtx.near2[rawC]) return null;

        // 1. Seeded 3D domain warp for organic coastlines & biome transitions.
        const wf = editCtx.warpFreq;
        const wr = editCtx.warpRadius * 2.35;
        const dx = fbm3D(heightGrid, wx * wf + 3.1, wy * wf + 7.4, wz * wf + 1.9, 3, 0.50) - 0.5;
        const dy = fbm3D(heightGrid, wx * wf + 8.7, wy * wf + 2.3, wz * wf + 6.1, 3, 0.50) - 0.5;
        const dz = fbm3D(heightGrid, wx * wf + 4.9, wy * wf + 5.8, wz * wf + 9.3, 3, 0.50) - 0.5;
        let px = wx + dx * wr, py = wy + dy * wr, pz = wz + dz * wr;
        const pLen = Math.hypot(px, py, pz);
        px /= pLen; py /= pLen; pz /= pLen;

        // 2. Smooth C1 stencil blending across c0 + its 5/6 spherical neighbours.
        const c0   = grid.lookup(px, py, pz);
        const nbrs = grid.neighbors[c0];
        const cellSym = editCtx.cellSym;
        const bRad = editCtx.blendRadius;
        const sea  = editCtx.seaLevel;
        const landSpan = editCtx.landSpan;
        const landDet  = editCtx.landDetail;

        let wTotal = 0, wEdit = 0;
        let hTargetSum = 0, dAmpSum = 0;
        let wWater = 0, wIslands = 0, wClear = 0, wWoods = 0, wDesert = 0, wIce = 0;
        let wMtnRough = 0, wNonIce = 0, wMtn = 0, ruggedSum = 0;
        let craterMod = 0, craterHMod = 0;
        let volcanoBlend = 0, volcanoHMod = 0, volcanoLava = 0;

        const nCount = 1 + nbrs.length;
        for (let i = 0; i < nCount; i++) {
            const cIdx = (i === 0) ? c0 : nbrs[i - 1];
            const cell = grid.cells[cIdx];
            const dot  = Math.max(-1, Math.min(1, px * cell.wx + py * cell.wy + pz * cell.wz));
            const ang  = Math.acos(dot);
            if (ang >= bRad) continue;
            const u = 1 - ang / bRad;
            const w = u * u * (3 - 2 * u);
            wTotal += w;

            const sIdx = cellSym[cIdx];
            if (sIdx < 0) continue;

            const sym = SYMBOLS[sIdx];
            wEdit += w;

            let th;
            if (sym.isWater) {
                th = sea * sym.relHeight;
                wWater += w;
                wNonIce += w;
            } else if (sym.isIslands) {
                th = sea - 0.012;
                wIslands += w;
                wNonIce += w;
            } else {
                th = sea + landSpan * sym.relHeight;
                if (sym.key === 'icecap') {
                    wIce += w;
                } else {
                    wNonIce += w;
                }
                if (sym.key === 'woods')  wWoods  += w;
                if (sym.key === 'desert') wDesert += w;
                if (sym.key === 'clear')  wClear  += w;
                if (sym.key === 'mountain' || sym.key === 'rough') wMtnRough += w;
                if (sym.key === 'mountain') wMtn += w;

                // Unwarped radial features for Crater & Volcano so rings & cones look crisp
                if (sym.key === 'crater') {
                    const uDot = Math.max(-1, Math.min(1, wx * cell.wx + wy * cell.wy + wz * cell.wz));
                    const uAng = Math.acos(uDot);
                    const nr   = uAng / (editCtx.cellRadius * 0.90);
                    if (nr < 1.25) {
                        if (nr < 0.72) {
                            const bowl = 1 - (nr / 0.72) * (nr / 0.72);
                            craterHMod -= 0.14 * bowl;
                            craterMod   = Math.min(craterMod, -0.22 * (0.6 + 0.4 * bowl));
                        } else if (nr < 1.00) {
                            const rim = Math.sin(((nr - 0.72) / 0.28) * Math.PI);
                            craterHMod += 0.12 * rim;
                            craterMod   = Math.max(craterMod, 0.20 * rim);
                        } else {
                            const ej = 1 - (nr - 1.00) / 0.25;
                            craterMod = Math.max(craterMod, 0.07 * ej);
                        }
                    }
                } else if (sym.key === 'volcano') {
                    const uDot = Math.max(-1, Math.min(1, wx * cell.wx + wy * cell.wy + wz * cell.wz));
                    const uAng = Math.acos(uDot);
                    const nr   = uAng / (editCtx.cellRadius * 0.95);
                    if (nr < 1.15) {
                        const cone = Math.max(0, 1 - nr / 1.15);
                        volcanoBlend = Math.max(volcanoBlend, cone * cone);
                        if (nr < 0.20) {
                            volcanoHMod += 0.12;
                            volcanoLava  = Math.max(volcanoLava, 1 - nr / 0.20);
                        } else {
                            volcanoHMod += 0.18 * cone;
                        }
                    }
                }
            }

            hTargetSum += w * th;
            dAmpSum    += w * (sym.isWater || sym.isIslands ? sym.detailAmp : sym.detailAmp * landDet);
            ruggedSum  += w * sym.rugged;
        }

        if (wEdit <= 1e-4 || wTotal <= 1e-6) return null;

        const editBlend = wEdit / wTotal;
        const invWEdit  = 1 / wEdit;
        const hBase     = hTargetSum * invWEdit;
        const dAmp      = dAmpSum * invWEdit;

        // 3. Seeded multi-octave relief & ridged detail inside edited hexes.
        const df     = editCtx.detailFreq;
        const rawDet = fbm3D(heightGrid, wx * df + 1.3, wy * df + 4.7, wz * df + 2.9, 4, 0.48) - 0.5;
        const ridge  = 1 - Math.abs(rawDet * 2); // [0, 1] sharp mountain ridges

        const mtnFrac    = wMtnRough * invWEdit;
        const islandFrac = wIslands * invWEdit;
        let detOffset    = rawDet * dAmp * 1.4;
        if (mtnFrac > 0)    detOffset += (ridge - 0.42) * dAmp * 1.35 * mtnFrac;
        if (islandFrac > 0) {
            const islDet = fbm3D(heightGrid, wx * wf * 1.1 + 5.2, wy * wf * 1.1 + 1.8, wz * wf * 1.1 + 7.6, 3, 0.48) - 0.5;
            detOffset += islDet * 0.34 * islandFrac;
        }

        const hGuided = Math.max(0.001, Math.min(editCtx.hMax,
            hBase + detOffset + (craterHMod + volcanoHMod) * landDet));

        _G.hN         = h0 + (hGuided - h0) * editBlend;
        _G.editBlend  = editBlend;
        _G.waterFrac  = wWater * invWEdit;
        _G.islandFrac = islandFrac;
        _G.woodsFrac  = wWoods * invWEdit;
        _G.desertFrac = wDesert * invWEdit;
        _G.iceFrac    = wIce * invWEdit;
        _G.clearFrac  = wClear * invWEdit;
        _G.nonIceFrac = wNonIce * invWEdit;
        _G.mtnFrac    = mtnFrac;                  // Mountain + Rough
        _G.peakFrac   = wMtn * invWEdit;          // Mountain alone
        _G.rugged     = ruggedSum * invWEdit;     // regional maps only
        _G.craterMod    = craterMod;
        _G.volcanoBlend = volcanoBlend;
        _G.volcanoLava  = volcanoLava;
        return _G;
    }

    // Is a painted point open water? Shared by both map scales.
    function _isWaterAt(editCtx, g) {
        return (g.hN < editCtx.seaLevel) && (g.iceFrac * g.editBlend < 0.5) &&
            (editCtx.hasNativeWater || (g.waterFrac + g.islandFrac) * g.editBlend > 0.25);
    }

    // Evaluate smooth edited height + surface/biome RGB at unit-sphere point (wx, wy, wz).
    // Returns null if untouched (pixel falls through to original PlanetRenderer output).
    function evaluateAt(editCtx, wx, wy, wz, h0, lat, palette, fbm3D, heightGrid, baseColorFn) {
        const g = guideAt(editCtx, wx, wy, wz, h0, fbm3D, heightGrid);
        if (!g) return null;
        const sea = editCtx.seaLevel, landSpan = editCtx.landSpan;
        const { editBlend, waterFrac, islandFrac, woodsFrac, desertFrac, iceFrac,
                clearFrac, nonIceFrac, mtnFrac, craterMod, volcanoBlend, volcanoLava } = g;
        const hFinal = g.hN;

        // 4. Surface & biome colouring (D1 & D10: painted features always render visibly).
        // Base colour from the world's own palette (suppressing automatic polar cap
        // where user explicitly painted non-ice terrain). A full-ocean world's own
        // palette has no land in it, so land there takes the Hydrographics 9 one.
        const lp = (editCtx.landPalette && hFinal >= sea) ? editCtx.landPalette : null;
        let rgb = lp
            ? baseColorFn(lp.seaLevel + (hFinal - sea), lat, lp, wx, wz, editBlend * nonIceFrac)
            : baseColorFn(hFinal, lat, palette, wx, wz, editBlend * nonIceFrac);

        // If user painted water/islands on a dry/rock/ice/molten world (no native ocean),
        // render rich blue water below seaLevel so D1 ("painted water beats Hydro 0") works!
        if (!editCtx.hasNativeWater && (waterFrac > 0 || islandFrac > 0) && hFinal < sea) {
            const wCol = _sampleRamp(hFinal / Math.max(0.05, sea), _BLUE_WATER_STOPS);
            const wfB  = Math.min(1, editBlend * (waterFrac + islandFrac));
            rgb = _lerp3(rgb, wCol, wfB);
        }

        // If user painted land (clear/rough/mountain) onto a dry/rock/ice/molten world,
        // give clear/rough/mountain clean topographic land tones above seaLevel.
        const tLand = Math.max(0, Math.min(1, (hFinal - sea) / landSpan));
        if (!editCtx.hasNativeWater && (clearFrac > 0 || mtnFrac > 0) && hFinal >= sea &&
            desertFrac < 0.5 && iceFrac < 0.5 && volcanoBlend < 0.3) {
            const cCol = _sampleRamp(tLand, _CLEAR_LAND_RAMP);
            rgb = _lerp3(rgb, cCol, Math.min(1, editBlend * (clearFrac + mtnFrac) * 0.85));
        }

        // Explicit biome overrides on land (or anywhere painted)
        if (woodsFrac > 0 && hFinal >= sea) {
            const wCol = _sampleRamp(tLand, _WOODS_RAMP);
            rgb = _lerp3(rgb, wCol, Math.min(1, editBlend * woodsFrac));
        }
        if (desertFrac > 0 && hFinal >= sea) {
            const dCol = _sampleRamp(tLand, _DESERT_RAMP);
            rgb = _lerp3(rgb, dCol, Math.min(1, editBlend * desertFrac));
        }
        if (iceFrac > 0) {
            const iCol = _sampleRamp(hFinal, _ICE_RAMP);
            rgb = _lerp3(rgb, iCol, Math.min(1, editBlend * iceFrac));
        }
        if (volcanoBlend > 0) {
            const basalt = [44, 34, 32];
            rgb = _lerp3(rgb, basalt, Math.min(0.88, editBlend * volcanoBlend * 0.9));
            if (volcanoLava > 0) {
                const lava = [248, 118, 22];
                rgb = _lerp3(rgb, lava, Math.min(1, editBlend * volcanoLava * 0.95));
            }
        }
        if (craterMod !== 0) {
            const sc = 1 + craterMod * editBlend;
            rgb = [
                Math.max(0, Math.min(255, rgb[0] * sc)),
                Math.max(0, Math.min(255, rgb[1] * sc)),
                Math.max(0, Math.min(255, rgb[2] * sc)),
            ];
        }

        const isWater = _isWaterAt(editCtx, g);

        return {
            hN: hFinal,
            rgb: [
                Math.max(0, Math.min(255, rgb[0] | 0)),
                Math.max(0, Math.min(255, rgb[1] | 0)),
                Math.max(0, Math.min(255, rgb[2] | 0)),
            ],
            isWater,
        };
    }

    const api = {
        EDIT_SCHEMA_VERSION,
        SYMBOLS,
        SYMBOL_BY_KEY,
        SYMBOL_INDEX,
        bodyNameOf,
        load,
        save,
        clear,
        pruneOrphans,
        hasEdits,
        isStale,
        classifyWorld,
        resolveGridSymbols,
        prepareRenderContext,
        guideAt,
        isWaterAt: _isWaterAt,
        evaluateAt,
    };

    if (typeof window !== 'undefined') {
        window.TerrainEdits = api;
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    return api;
})();
