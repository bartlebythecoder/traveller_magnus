// =============================================================================
// CORE.JS - Application State & Coordinate Math
// =============================================================================

// -----------------------------------------------------------------------------
// Global Constants
// -----------------------------------------------------------------------------
const APP_VERSION = "v0.23.0";

// -----------------------------------------------------------------------------
// Anonymous usage counting (faq.md question 24; server side in worker/)
// -----------------------------------------------------------------------------
// Sends one fixed name per event (a page load, or the id of a generate menu item without
// "ctx-"). Nothing about the user or the map is sent. Only the GitHub Pages site sends:
// every other copy (localhost, file://, the dev server, Playwright, the Netlify test copy)
// sends nothing. Also skipped when the browser sends Do Not Track or Global Privacy Control.
// Fails silently (ad blockers, offline).
const USAGE_COUNTER_URL = "https://aasb-usage-counter.cincisean.workers.dev/hit";   // "" turns counting off
const USAGE_COUNTER_HOST = "bartlebythecoder.github.io";   // must match ALLOWED_ORIGINS in worker/

function countUsage(name) {
    try {
        if (!USAGE_COUNTER_URL || location.protocol !== 'https:') return;
        if (location.hostname !== USAGE_COUNTER_HOST) return;
        if (navigator.globalPrivacyControl === true) return;
        if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
        fetch(USAGE_COUNTER_URL + '?e=' + encodeURIComponent(name), {
            method: 'POST', mode: 'no-cors', keepalive: true,
            credentials: 'omit', referrerPolicy: 'no-referrer',
        }).catch(() => {});
    } catch (_) { /* counting must never affect the app */ }
}
window.addEventListener('load', () => countUsage('load'));

// -----------------------------------------------------------------------------
// Application State
// -----------------------------------------------------------------------------

// Camera state (Centered on Sector R by default for fresh instances)
cameraX = 8400 - (window.innerWidth / 2);
cameraY = 8660 - (window.innerHeight / 2);
zoom = 1.0;

/**
 * Re-centers the camera on the middle of the current grid at 1:1 zoom.
 * Call this whenever gridWidth or gridHeight changes (e.g. Universe importer).
 */
function centerCameraOnGrid() {
    const centerQ = Math.floor(gridWidth * 32 / 2);
    const centerR = Math.floor(gridHeight * 40 / 2);
    const size = baseHexSize;
    const widthStep = (3 / 2) * size;
    const heightStep = Math.sqrt(3) * size;
    const offset = (centerQ & 1) ? 0.5 : 0;
    const px = widthStep * centerQ;
    const py = heightStep * (centerR + offset);
    cameraX = px - window.innerWidth / 2;
    cameraY = py - window.innerHeight / 2;
    zoom = 1.0;
}

// Mouse tracking
currentMouseX = 0;
currentMouseY = 0;

// Alt+Drag Route Creation State
isAltDragging = false;
altDragStartId = null;
altDragType = 'Trade';
altDragRouteId = null;

// Key state tracking
keysDown = new Set();

// Selection state
selectedHexes = new Set();

// UI Display state
showSubsectorBorders = true;
devView = false;
hideNoPlanetSystems = true;
showSectorNames = false;
showSubsectorNames = false;
window.borderNamesEnabled = false;
window.regionNamesEnabled = false;
// Ringed gas giant icon for a mainworld that orbits a gas giant (v0.18.3).
// ON by default, for new maps and for saves made before the option existed.
window.ringedGasGiantSatellites = true;
// v0.18.3 map legend window (js/map_legend.js). Off unless turned on.
window.mapLegendEnabled = false;

// Sector name store — keyed by integer sector number
window.sectorNames = {};

// Subsector name store — keyed by the hexId prefix "<sectorNum>-<A-P>", e.g.
// "18-A". An unnamed subsector has no entry. Every way a map comes in (file,
// chunked file, autosave) goes through normalizeSubsectorNames below.
window.subsectorNames = {};

const SUBSECTOR_KEY_RE = /^(\d+)-([A-P])$/;

// Maps saved before v0.18.1.4 have no subsectorNames at all: absent, null and
// {} all mean "none named". A hand-edited or damaged file must not throw or
// put junk on the map, so anything that is not a plain object of
// "<num>-<A-P>" -> non-blank string is dropped, and the drop is logged.
// Keys are rewritten canonically ("0018-D" -> "18-D"): the renderer parses the
// number but the exporters look the key up as text, so both must agree.
function normalizeSubsectorNames(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const dropped = [];
    for (const [key, val] of Object.entries(raw)) {
        const name = typeof val === 'string' ? val.trim() : '';
        const m = SUBSECTOR_KEY_RE.exec(key);
        const num = m ? parseInt(m[1], 10) : 0;
        if (num >= 1 && name) out[`${num}-${m[2]}`] = name;
        else dropped.push(key);
    }
    if (dropped.length) console.warn(`[Subsector names] ${dropped.length} invalid entr${dropped.length === 1 ? 'y' : 'ies'} ignored:`, dropped);
    return out;
}

// Removes every subsector name belonging to one sector slot.
function clearSubsectorNamesForSector(sectorNum) {
    const prefix = sectorNum + '-';
    for (const key of Object.keys(window.subsectorNames || {})) {
        if (key.startsWith(prefix)) delete window.subsectorNames[key];
    }
}

// Custom place categories (World Places, v0.20.0) — a MAP-LEVEL list shared by
// every world on the map: [{ key: "c_…", label, icon, color }]. The core
// categories live in world_places.js and are never stored. Every way a map
// comes in (file, chunked file, autosave) goes through normalizePlaceCategories
// below. Imports that merge another file's hexes keep the current list; a
// merged place whose key is not in it shows as a generic marker.
window.placeCategories = [];

// Maps saved before v0.20.0 have no placeCategories: absent, null and junk all
// mean "no custom categories". An entry is kept only if it is an object whose
// key is a string starting "c_" (so it can never collide with a core key) and
// is not already taken; anything else is dropped and logged. Known fields are
// tidied; fields this version does not know are kept, so a later version's
// data survives a round trip through this one.
function normalizePlaceCategories(raw) {
    const out = [];
    if (!Array.isArray(raw)) return out;
    const seen = new Set();
    let dropped = 0;
    for (const e of raw) {
        const key = (e && typeof e === 'object' && !Array.isArray(e) && typeof e.key === 'string')
            ? e.key.trim() : '';
        if (!/^c_\S{1,62}$/.test(key) || seen.has(key)) { dropped++; continue; }
        seen.add(key);
        const c = Object.assign({}, e, { key });
        c.label = (typeof e.label === 'string' && e.label.trim()) ? e.label.trim().slice(0, 60) : key;
        if (typeof e.icon  === 'string' && e.icon)  c.icon  = e.icon.slice(0, 8);  else delete c.icon;
        if (typeof e.color === 'string' && e.color) c.color = e.color.slice(0, 32); else delete c.color;
        out.push(c);
    }
    if (dropped) console.warn(`[Place categories] ${dropped} invalid entr${dropped === 1 ? 'y' : 'ies'} ignored`);
    return out;
}

// Hex state (Map of hexId -> STATE)
hexStates = new Map();

// Route state (Global array of route segment objects)
window.sectorRoutes = [];
window.autoRouteCounter = 0; // Persistent sequential counter for Auto Route group names

// Route definitions (ordered list of named/coloured route lanes)
window.routeDefinitions = [];

/**
 * Returns the 9 default route definitions used on a fresh map.
 * Route IDs are fixed and never change; name/color/shortcut are user-editable.
 */
function getDefaultRouteDefinitions() {
    return [
        { id: 1, name: "XBoat Route",     color: "#016a01", shortcut: "1", visible: true, automationRef: null },
        { id: 2, name: "Trading Route",   color: "#ff0000", shortcut: "2", visible: true, automationRef: null },
        { id: 3, name: "Secondary Route", color: "#ffff00", shortcut: "3", visible: true, automationRef: null },
        { id: 4, name: "Route 4",         color: "#ff8800", shortcut: "4", visible: true, automationRef: null },
        { id: 5, name: "Route 5",         color: "#00ddff", shortcut: "5", visible: true, automationRef: null },
        { id: 6, name: "Route 6",         color: "#ff44aa", shortcut: "6", visible: true, automationRef: null },
        { id: 7, name: "Route 7",         color: "#aa66ff", shortcut: "7", visible: true, automationRef: null },
        { id: 8, name: "Route 8",         color: "#66aaff", shortcut: "8", visible: true, automationRef: null },
        { id: 9, name: "Route 9",         color: "#aaff44", shortcut: "9", visible: true, automationRef: null }
    ];
}

// System Naming State
namePool = [];
usedNames = new Set(); // Reset every load for machine-agnostic determinism

// Hex properties - Renderer needs this immediately
baseHexSize = 50;

// Filter bypass (Shift+F). Session-only and deliberately NOT part of hexStates:
// it is a way of looking at the map, not a property of it, so it must never be
// saved, undone, or restored with a sector. The filter itself keeps running —
// state.isHiddenByFilter stays truthful and route generation keeps honouring it
// — only the renderer looks the other way. See toggleFilterSuspension().
window.filterSuspended = false;

// Grid dimensions — default 7×5 (35 sectors).
// These are runtime variables; the Universe importer will change them.
gridWidth  = 7;
gridHeight = 5;

// Generation Trace State
const MAX_GEN_TRACES = 5;
let genTraces = [];
let currentTrace = null;
let genTraceCount = 0;
let activeTrace = null;

// Seeded Random Generation
let masterSeed = localStorage.getItem('traveller_gen_seed') || "TravellerMagnus";
let rng = mulberry32(hashString(masterSeed));

function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
        h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    }
    return h >>> 0;
}

function mulberry32(a) {
    return function () {
        let t = a += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
}

// Purges our own OTU TravellerMap cache keys from localStorage (`otu_cache_*`,
// `otu_meta_*`) so a 35-sector Imperium import cannot permanently saturate the
// browser's ~5 MB origin quota. When expiredOnly is true, only entries older
// than 24 h (or corrupt JSON) are removed; when false, all OTU cache entries
// are evicted to reclaim space on QuotaExceededError.
function purgeOtuLocalStorageCache(expiredOnly) {
    const TTL = 24 * 60 * 60 * 1000;
    let removed = 0;
    try {
        const toRemove = [];
        const now = Date.now();
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || (!k.startsWith('otu_cache_') && !k.startsWith('otu_meta_'))) continue;
            if (!expiredOnly) { toRemove.push(k); continue; }
            try {
                const entry = JSON.parse(localStorage.getItem(k));
                if (!entry || !entry.timestamp || (now - entry.timestamp > TTL)) toRemove.push(k);
            } catch (e) {
                toRemove.push(k);
            }
        }
        for (const k of toRemove) {
            localStorage.removeItem(k);
            removed++;
        }
    } catch (e) { /* storage blocked */ }
    return removed;
}

// Writes a preference to localStorage without ever aborting a map load or
// settings change if the browser's storage quota is full or storage is blocked.
function safeLocalStorageSet(key, value) {
    try {
        localStorage.setItem(key, value);
        return true;
    } catch (e) {
        if (purgeOtuLocalStorageCache(false) > 0) {
            try {
                localStorage.setItem(key, value);
                return true;
            } catch (e2) {
                console.warn(`[Storage] Could not save "${key}": ${e2.message}`);
                return false;
            }
        }
        console.warn(`[Storage] Could not save "${key}": ${e.message}`);
        return false;
    }
}

// Clean up any expired (>24 h) OTU cache entries on startup.
purgeOtuLocalStorageCache(true);

function setRandomSeed(seedString) {
    masterSeed = seedString || "TravellerMagnus";
    safeLocalStorageSet('traveller_gen_seed', masterSeed);
    rng = mulberry32(hashString(masterSeed));
    usedNames.clear(); // Important: reset used names on seed change
    console.log(`Master Seed set to: "${masterSeed}" (RNG and Names Reset)`);
    // The seed is map state too (v0.20.0, WP11): keep the autosave's copy current.
    if (window.dbManager && typeof window.dbManager.saveMasterSeed === 'function') {
        window.dbManager.saveMasterSeed();
    }
}

// The master seed a saved map was made under (v0.20.0, WP11). A file's seed
// replaces the browser's, so a map looks the same in any browser and SS6
// Navigator draws its places on the right ground. A file without one (every
// file before v0.20.0), or with an empty or non-string value, leaves the
// current seed alone, which is how every older file has always loaded.
// Returns true when the seed was changed.
function applySavedMasterSeed(value) {
    if (typeof value !== 'string' || value.length === 0) return false;
    if (value === masterSeed) return false;
    setRandomSeed(value);
    const seedInput = document.getElementById('input-seed');
    if (seedInput) seedInput.value = masterSeed;
    if (typeof writeLogLine === 'function') writeLogLine(`Map Load: master seed "${masterSeed}" taken from the file.`);
    return true;
}

function reseedForHex(hexId) {
    const hexSeed = hashString(masterSeed + "-" + (hexId || "0000"));
    rng = mulberry32(hexSeed);
}

function shouldGeneratePopulation(hexId) {
    const freq = (typeof window !== 'undefined' && window.generationPopCheckFrequency !== undefined)
        ? Number(window.generationPopCheckFrequency) : 100;
    if (freq >= 100) return true;
    if (freq <= 0) return false;
    const hash = hashString(masterSeed + '-popcheck-' + (hexId || ''));
    return (hash % 100) < freq;
}

function clampUWP(val, min, max) {
    if (typeof val === 'string' && (val === 'S' || val === 'R' || val === 'GG')) return val;
    const v = Number(val);
    if (isNaN(v)) return min;
    return Math.max(min, Math.min(max, v));
}

// History state
window.undoStack = [];
window.redoStack = [];

/**
 * Deep copy of every hex state, as [hexId, state] pairs, for undo/redo snapshots.
 *
 * Gives the same result as JSON.parse(JSON.stringify(Array.from(hexStates.entries())))
 * but round-trips one hex at a time. The whole-map version built one string the size
 * of the map, and browsers cap a string at ~512 MB, so on a big map every generate
 * action threw before it started (a fully generated 128-sector Universe is ~690 MB).
 * A value JSON cannot hold (undefined) becomes null, exactly as it did inside the array.
 */
function cloneHexStateEntries() {
    const out = new Array(hexStates.size);
    let i = 0;
    hexStates.forEach((state, hexId) => {
        const s = JSON.stringify(state);
        out[i++] = [hexId, s === undefined ? null : JSON.parse(s)];
    });
    return out;
}

// Placed border/region name positions (v0.18.3), for undo. Regions are matched
// by name (hexes reference a region by name) and borders by id (hex assignments
// reference a border by id), the same keys the map itself uses.
function captureLabelPositions() {
    const copy = p => (p ? { hex: p.hex, dx: p.dx, dy: p.dy } : null);
    return {
        regions: (window.regionDefinitions || []).map(d => [d.name, copy(d.labelPos)]),
        borders: (window.borderDefinitions || []).map(d => [d.id, copy(d.labelPos)]),
    };
}

function restoreLabelPositions(snap) {
    if (!snap) return;
    const apply = (defs, pairs, key) => {
        const byKey = new Map(pairs);
        (defs || []).forEach(d => {
            if (!byKey.has(d[key])) return;
            const p = byKey.get(d[key]);
            if (p) d.labelPos = { hex: p.hex, dx: p.dx, dy: p.dy }; else delete d.labelPos;
        });
    };
    apply(window.regionDefinitions, snap.regions || [], 'name');
    apply(window.borderDefinitions, snap.borders || [], 'id');
    if (window.dbManager) {
        window.dbManager.saveRegionDefinitions?.();
        window.dbManager.saveBorderDefinitions?.();
    }
}

/**
 * @param {string} actionName - label shown by "Undid: …"
 * @param {Object} [opts]
 * @param {boolean} [opts.includeRouteDefinitions] - also snapshot
 *        window.routeDefinitions, for actions that add or remove route slots.
 * @param {boolean} [opts.includeLabelPositions] - also snapshot placed
 *        border/region name positions (a name move or reset).
 */
function saveHistoryState(actionName, opts = {}) {
    const stateSnapshot = {
        action: actionName,
        routes: JSON.parse(JSON.stringify(window.sectorRoutes || [])),
        hexStates: cloneHexStateEntries()
    };

    // Opt-in, not automatic. A route's name, colour, shortcut and visibility are
    // all edited without pushing a history entry of their own, so a snapshot
    // that always carried the definitions would let an undo of some unrelated
    // action — painting a hex, say — silently revert a rename made afterwards.
    // Only actions that add or remove slots record them, and undo restores them
    // only from a snapshot that has them.
    if (opts.includeRouteDefinitions) {
        stateSnapshot.routeDefinitions = JSON.parse(JSON.stringify(window.routeDefinitions || []));
    }
    // Placed border/region names (v0.18.3), opt-in for the same reason: only a
    // name move or reset records them, and only such a snapshot restores them.
    if (opts.includeLabelPositions) {
        stateSnapshot.labelPositions = captureLabelPositions();
    }
    // Every undoable action is about to change the map, and the border/region
    // name caches are keyed on counts that an assignment or rename can leave
    // unchanged. The mutation runs synchronously after this, before any draw.
    if (typeof window.invalidateMapLabelCaches === 'function') window.invalidateMapLabelCaches();
    // Cap undo history by grid size: 50 snapshots for the default 7×5 canvas,
    // 5 for larger canvases where each snapshot can be hundreds of MB.
    const undoLimit = (gridWidth * gridHeight) > 35 ? 5 : 50;
    window.undoStack.push(stateSnapshot);
    if (window.undoStack.length > undoLimit) window.undoStack.shift();
    window.redoStack = []; // Clear redo stack on new action

    // Schedule a debounced DB sync. Fires 2 seconds after the last action,
    // so bulk generation runs produce one write rather than thousands.
    if (window.dbManager) window.dbManager.scheduleSyncAll();
}

// -----------------------------------------------------------------------------
// Coordinate Math Functions
// -----------------------------------------------------------------------------

/**
 * Converts a legacy letter-based sector identifier to a zero-based index.
 * Supports the old doubled scheme (AA=26, BB=27 ... ZZ=51).
 * Used only during migration of pre-numeric JSON save files.
 */
function legacySectorLetterToIndex(letter) {
    if (!letter || letter.length === 0) return 0;
    if (letter.length === 1) return letter.toUpperCase().charCodeAt(0) - 65;
    // Old scheme: same letter doubled (AA, BB, CC...)
    return (letter.toUpperCase().charCodeAt(0) - 65) + 26;
}

/**
 * Converts a sector slot label (letter OR numeric string) to a sector number (1-based).
 * Letters use the legacy index mapping; numeric strings are parsed directly.
 */
function sectorSlotToNumber(slot) {
    if (!slot) return 1;
    const n = parseInt(slot, 10);
    if (!isNaN(n)) return n;
    return legacySectorLetterToIndex(slot) + 1;
}

function getHexId(q, r) {
    if (q < 0 || r < 0) return null;
    if (q >= gridWidth * 32 || r >= gridHeight * 40) return null;
    const sectorX  = Math.floor(q / 32);
    const sectorY  = Math.floor(r / 40);
    const sectorNum = sectorY * gridWidth + sectorX + 1;
    const subsectorX = Math.floor((q % 32) / 8);
    const subsectorY = Math.floor((r % 40) / 10);
    const subsectorChar = String.fromCharCode(65 + (subsectorY * 4 + subsectorX));
    const localQ = (q % 32) + 1;
    const localR = (r % 40) + 1;
    return `${sectorNum}-${subsectorChar}-${localQ.toString().padStart(2, '0')}${localR.toString().padStart(2, '0')}`;
}

function pixelToHex(x, y, size) {
    const q_frac = (2.0 / 3.0 * x) / size;
    const r_frac = (-1.0 / 3.0 * x + Math.sqrt(3) / 3.0 * y) / size;
    let q = Math.round(q_frac), r = Math.round(r_frac), s = Math.round(-q_frac - r_frac);
    const q_diff = Math.abs(q - q_frac), r_diff = Math.abs(r - r_frac), s_diff = Math.abs(s - (-q_frac - r_frac));
    if (q_diff > r_diff && q_diff > s_diff) q = -r - s; else if (r_diff > s_diff) r = -q - s;
    return { q: q, r: r + (q - (q & 1)) / 2 };
}

function getHexCoords(hexId) {
    if (!hexId) return null;
    const parts = hexId.split('-');
    if (parts.length < 3) return null;
    const sectorNum = parseInt(parts[0], 10);
    if (isNaN(sectorNum) || sectorNum < 1) return null;
    const sectorX = (sectorNum - 1) % gridWidth;
    const sectorY = Math.floor((sectorNum - 1) / gridWidth);
    const localQ = parseInt(parts[2].substring(0, 2)) - 1;
    const localR = parseInt(parts[2].substring(2, 4)) - 1;
    return { q: sectorX * 32 + localQ, r: sectorY * 40 + localR };
}

// ── Hex vacancy ─────────────────────────────────────────────────────────────
// "Blank" is three different things in hexStates, and code that checks only one
// of them silently disagrees with what the map shows:
//   • no entry at all — a hex nothing has ever touched. The renderer already
//     treats a missing entry as 'BLANK' (see renderer.js).
//   • { type: 'BLANK' } — materialized when a vacant hex is tagged with a
//     region, allegiance, or disclosure level.
//   • { type: 'EMPTY' } — explicitly marked empty by hand, by a generation pass
//     that rolled no system, or by the TSV importer back-filling a sector.
// All three are vacant space. Route code must treat them alike; checking only
// one made whether a feature worked depend on how the sector happened to be
// built (an imported sector gets EMPTY everywhere, a hand-drawn one does not).
//
// Returns false for a malformed id or anything off the grid, so this doubles as
// a validator for typed input.
function isVacantHex(hexId) {
    if (!hexId) return false;
    const coords = getHexCoords(hexId);
    if (!coords || !Number.isFinite(coords.q) || !Number.isFinite(coords.r)) return false;
    // getHexCoords is lenient about malformed ids; the round trip is the guard.
    if (getHexId(coords.q, coords.r) !== hexId) return false;
    const state = hexStates.get(hexId);
    return !state || state.type === 'BLANK' || state.type === 'EMPTY';
}

// ---------------------------------------------------------------------------
// Ringed gas giant icon (v0.18.3, Sean 2026-11-14; manifest §0.0.D)
// ---------------------------------------------------------------------------
// The map rings its gas giant icon only for a mainworld with Sa whose parent
// IS a gas giant. An Sa mainworld around anything else, or whose parent is not
// recorded (TravellerMap imports, Hex Editor worlds, mainworld-only hexes),
// gets the normal icon.
//
// Each edition names the parent differently: CT/MgT2E 'Gas Giant', T5
// 'Large Gas Giant' / 'Small Gas Giant', RTT worldClass 'Jovian'.
const _GG_PARENT_RE = /gas giant|ice giant|jovian|^[sl]?gg$/i;

function _isGasGiantBody(b) {
    if (!b || typeof b !== 'object') return false;
    // RTT: the world CLASS decides, and only 'Jovian' counts (Sean, 2026-11-14).
    // A Chthonian is in the Jovian group with type 'Jovian Planet', but its
    // atmosphere is stripped, so it is not a gas giant -- matching RTT's own
    // gasGiant flag (rtt_engine.js extractRTTMainworld).
    if (typeof b.worldClass === 'string' && b.worldClass) return b.worldClass === 'Jovian';
    return [b.type, b.worldType].some(t => typeof t === 'string' && _GG_PARENT_RE.test(t));
}

// Finds the body that holds `mw` in its satellites/moons list, walking the
// system object generically (the shapes differ per edition). The mainworld is
// matched by object identity first, then by NAME (orbitId is not unique, and a
// loaded save breaks identity), then by a moon flagged as the mainworld: RTT's
// map copy (extractRTTMainworld) is a new object named after the SYSTEM, while
// the real moon in rttSystem carries isMainworld.
function _findMainworldParent(system, mw) {
    if (!system || typeof system !== 'object' || !mw) return null;
    const seen = new Set();
    const stack = [system];
    let byName = null;
    let byFlag = null;
    while (stack.length) {
        const node = stack.pop();
        if (!node || typeof node !== 'object' || seen.has(node)) continue;
        seen.add(node);
        for (const key of ['satellites', 'moons']) {
            const list = node[key];
            if (!Array.isArray(list)) continue;
            for (const m of list) {
                if (m === mw) return node;
                if (!byName && m && mw.name != null && m.name === mw.name) byName = node;
                if (!byFlag && m && m.isMainworld === true) byFlag = node;
            }
        }
        for (const k in node) {
            const v = node[k];
            if (v && typeof v === 'object') stack.push(v);
        }
    }
    return byName || byFlag;
}

// Cache keyed on the mainworld object, because the renderer asks every frame.
// Each entry also remembers its inputs (system object, parent names), so a
// world that is still being built -- the generation-time log lines call this
// before parentType is set -- can never pin a stale answer.
const _ringedGGCache = new WeakMap();

// True only when the mainworld has Sa AND its parent is a gas giant.
// `stateObj` is optional (generation-time callers have only the world).
function mainworldOrbitsGasGiant(mw, stateObj) {
    if (!mw || !Array.isArray(mw.tradeCodes) || !mw.tradeCodes.includes('Sa')) return false;
    const system = stateObj
        ? (stateObj.rttSystem || stateObj.t5System || stateObj.mgtSystem ||
           stateObj.ctSystem || stateObj.aowSystem || null)
        : null;
    const cached = _ringedGGCache.get(mw);
    if (cached && cached.system === system && cached.parentType === mw.parentType &&
        cached.parentBody === mw.parentBody) {
        return cached.result;
    }

    let result = null;
    // 1. The system structure is the truth, when the hex has one.
    if (system) {
        const parent = _findMainworldParent(system, mw);
        if (parent) result = _isGasGiantBody(parent);
    }
    // 2. Otherwise the parent name the engine recorded on the world.
    if (result === null) {
        const named = [mw.parentType, mw.parentBody].filter(t => typeof t === 'string');
        result = named.length > 0 && named.some(t => _GG_PARENT_RE.test(t));
    }
    // 3. No parent known at all: normal icon (false).
    _ringedGGCache.set(mw, { system, parentType: mw.parentType, parentBody: mw.parentBody, result });
    return result;
}
window.mainworldOrbitsGasGiant = mainworldOrbitsGasGiant;

// Keys on a hex state that are DERIVED VIEW STATE, not map data.
//
// state.isHiddenByFilter is recomputed from the filter form every time
// applyActiveFilters() runs and is meaningless without it. It was nonetheless
// being written to IndexedDB and into saved .json files, because both persist
// hex states whole — so a filter outlived the fields that produced it and the
// map reopened filtered with an empty form (see input_init.js startup).
//
// Startup now recomputes, which fixes the symptom; stripping here stops the
// pollution at source, so a saved map file carries map data only and cannot
// hand someone else a filter they never set.
//
// Returns the ORIGINAL object when there is nothing to strip, so the common
// case allocates nothing.
const HEX_VIEW_STATE_KEYS = ['isHiddenByFilter'];

function stripHexViewState(state) {
    if (!state || typeof state !== 'object') return state;
    let copy = null;
    for (const key of HEX_VIEW_STATE_KEYS) {
        if (key in state) {
            if (!copy) copy = { ...state };
            delete copy[key];
        }
    }
    return copy || state;
}

function getHexDistance(q1, r1, q2, r2) {
    const x1 = q1;
    const z1 = r1 - (q1 - (q1 & 1)) / 2;
    const y1 = -x1 - z1;
    const x2 = q2;
    const z2 = r2 - (q2 - (q2 & 1)) / 2;
    const y2 = -x2 - z2;
    return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2));
}

function getHexPixel(q, r) {
    const size = baseHexSize;
    const widthStep = (3 / 2) * size;
    const heightStep = Math.sqrt(3) * size;
    const offset = (q & 1) ? 0.5 : 0;
    return { x: widthStep * q, y: heightStep * (r + offset) };
}

function getMouseWorldCoords(e) {
    return { x: cameraX + e.clientX / zoom, y: cameraY + e.clientY / zoom };
}

// ============================================================================
// AUDITED UTILITIES & LOGGING (FINAL VERSION)
// ============================================================================

// --- Core Math & Dice ---
async function ensureNamesLoaded() { return true; }
function roll1D() { return Math.floor(rng() * 6) + 1; }
function roll2D() { return roll1D() + roll1D(); }
function rollFlux() { return roll1D() - roll1D(); }
function rollD3() { return Math.floor(rng() * 3) + 1; }
function rollND(n) {
    let total = 0;
    for (let i = 0; i < n; i++) total += roll1D();
    return total;
}

function roll3D() {
    return roll1D() + roll1D() + roll1D();
}

function roll4D() {
    return rollND(4);
}

// --- Traveller Extended Hexadecimal (eHex: skips I and O) ---
const EHEX_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function toEHex(val) {
    if (val === undefined || val === null) return '0';
    if (typeof val === 'string' && (val === 'S' || val === 'R' || val === 'GG')) return val;
    const v = Math.floor(Number(val));
    if (isNaN(v) || v < 0) return '0';
    if (v < 10) return v.toString();
    return EHEX_CHARS[v - 10] || 'Z';
}

function fromEHex(char) {
    if (char === undefined || char === null || char === '') return 0;
    const c = String(char).trim().toUpperCase();
    if (c === 'R') return 0.1;  // CT Ring — sub-integer, distinct from 0 for filter purposes
    if (c === 'S') return 0.5;  // CT Small moon — sub-integer, distinct from 0 for filter purposes
    const ch = c.charAt(0);
    if (ch >= '0' && ch <= '9') return parseInt(ch, 10);
    const idx = EHEX_CHARS.indexOf(ch);
    return idx >= 0 ? idx + 10 : 0;
}

// =====================================================================
// BATCH LOGGING ARCHITECTURE
// =====================================================================

// --- Batch Logging State ---
window.isLoggingEnabled = false;
window.batchLogData = [];
window.logIndentLevel = 0;
let pendingRoll = null; // Deferred roll for math display

function logIndentIn() { window.logIndentLevel++; }
function logIndentOut() { window.logIndentLevel = Math.max(0, window.logIndentLevel - 1); }

function _writeRawLogLine(text) {
    if (!window.isLoggingEnabled) return;
    const indent = "    ".repeat(window.logIndentLevel);
    window.batchLogData.push(indent + text);
}

function flushPendingRoll() {
    if (!pendingRoll) return;
    const p = pendingRoll;
    pendingRoll = null; // Clear to prevent recursion

    if (!window.isLoggingEnabled) return;

    const totalDM = p.dms.reduce((acc, d) => acc + d.val, 0);
    const final = p.val + totalDM;

    if (totalDM !== 0) {
        const sign = totalDM >= 0 ? '+' : '-';
        _writeRawLogLine(`${p.label}: Rolled ${p.type} for ${p.val} ${sign} ${Math.abs(totalDM)} = ${final}`);
    } else {
        _writeRawLogLine(`${p.label}: Rolled ${p.type} for ${p.val}`);
    }

    p.dms.forEach(d => {
        _writeRawLogLine(`  DM (${d.label}): ${d.val >= 0 ? '+' : ''}${d.val}`);
    });
}

function writeLogLine(text) {
    flushPendingRoll();
    if (!window.isLoggingEnabled) return;
    _writeRawLogLine(text);
}

function startTrace(hexId, ruleset, name = null) {
    if (!window.isLoggingEnabled) return;
    writeLogLine(`========================================================`);
    writeLogLine(`SYSTEM: ${hexId}${name ? ' - ' + name : ''} (${ruleset})`);
    writeLogLine(`Master Seed: ${masterSeed} | Hex Hash: ${hashString(masterSeed + "-" + hexId)}`);
    writeLogLine(`========================================================`);
}

function tSection(title) { writeLogLine(`\n--- ${title.toUpperCase()} ---`); }
function tResult(label, value) { writeLogLine(`${label}: ${value}`); }

function tDM(label, value) {
    if (pendingRoll) {
        pendingRoll.dms.push({ label, val: value });
    } else {
        if (window.isLoggingEnabled) _writeRawLogLine(`  DM (${label}): ${value >= 0 ? '+' : ''}${value}`);
    }
}

function tSkip(reason) { writeLogLine(`  Skipped: ${reason}`); }
function tTrade(code, reason) { writeLogLine(`  Trade Code [${code}]: ${reason}`); }

function tRoll1D(label) {
    const roll = roll1D();
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: '1D' };
    return roll;
}

function tRoll2D(label) {
    const roll = roll2D();
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: '2D6' };
    return roll;
}

function tRoll1D3(label) {
    const roll = rollD3();
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: '1D3' };
    return roll;
}

function tRoll2D3(label) {
    const roll = rollD3() + rollD3();
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: '2D3' };
    return roll;
}

function tRoll3D(label) {
    const roll = rollND(3);
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: '3D6' };
    return roll;
}

function tRoll4D(label) {
    const roll = rollND(4);
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: '4D6' };
    return roll;
}

function tRollFlux(label) {
    const roll = rollFlux();
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: 'Flux' };
    return roll;
}

function tRollND(n, label) {
    const roll = rollND(n);
    flushPendingRoll();
    pendingRoll = { label, val: roll, dms: [], type: `${n}D` };
    return roll;
}

function tClamp(label, rolled, clamped) {
    if (window.isLoggingEnabled) writeLogLine(`  ${label} Rolled: ${rolled} -> Clamped to ${clamped}`);
}

function tOverride(label, original, newValue, reason) {
    if (window.isLoggingEnabled) writeLogLine(`  ${label} Override: ${original} -> ${newValue} (${reason})`);
}

function endTrace() {
    if (window.isLoggingEnabled) {
        flushPendingRoll();
        writeLogLine(`\n`);
    }
}

// =====================================================================
// MANUAL OVERRIDE HELPERS
// =====================================================================

/**
 * Marks a field on a body/star object as manually set by the user.
 * Engines check this before writing to a field during re-expansion.
 * @param {Object} obj - The body or star object.
 * @param {string} field - The field name to mark as manual.
 */
function markManual(obj, field) {
    if (!obj) return;
    if (!Array.isArray(obj._manualFields)) obj._manualFields = [];
    if (!obj._manualFields.includes(field)) obj._manualFields.push(field);
}

/**
 * Returns true if a field on a body/star object has been manually set.
 * @param {Object} obj - The body or star object.
 * @param {string} field - The field name to check.
 * @returns {boolean}
 */
function isManual(obj, field) {
    if (!obj || !Array.isArray(obj._manualFields)) return false;
    return obj._manualFields.includes(field);
}

/**
 * Clears the manual flag for a specific field, or all fields if none specified.
 * @param {Object} obj - The body or star object.
 * @param {string} [field] - The field to clear. Omit to clear all manual flags.
 */
function clearManual(obj, field) {
    if (!obj || !Array.isArray(obj._manualFields)) return;
    if (field === undefined) {
        obj._manualFields = [];
    } else {
        obj._manualFields = obj._manualFields.filter(f => f !== field);
    }
}

// =====================================================================
// EXPAND TRADE-CODE MODES (rulings, Sean, 2026-11-19 — manifest §0.0.D)
// =====================================================================
// Every Expand System (CT, MgT2E, T5) asks how to treat the mainworld's trade codes:
//   'add'    — keep every existing code; obey the placement codes it has (Sa, and in T5 Lk,
//              Tz and the climate codes); placement codes it lacks are rolled and added.
//   'exact'  — keep the codes exactly; placement must fit them (no Sa → never a moon).
//   'recalc' — today's behaviour: every code rebuilt from the UWP and the new placement.
// The expand handler opens a session per hex around the engine call; the engines read it
// through the functions below. No session (or 'recalc') means every engine behaves as before,
// so full Generate System runs and the System Editor are untouched.

let _expandTradeCodeSession = null;

/** Trade codes as an array: saves and imports carry either an array or a space-separated string. */
function normalizeTradeCodeList(codes) {
    if (Array.isArray(codes)) return codes.filter(c => typeof c === 'string' && c.trim()).map(c => c.trim());
    if (typeof codes === 'string') return codes.split(/[\s,]+/).filter(Boolean);
    return null;
}

/**
 * Opens a trade-code session for one hex's expand. A mainworld with no trade-code list at all
 * has nothing to keep, so it falls back to 'recalc' (as before).
 * @returns {string} the mode actually in force for this hex.
 */
function beginExpandTradeCodes(mode, baseData) {
    _expandTradeCodeSession = null;
    if (mode !== 'add' && mode !== 'exact') return 'recalc';
    const original = normalizeTradeCodeList(baseData ? baseData.tradeCodes : null);
    if (!original) return 'recalc';
    _expandTradeCodeSession = { mode, original };
    return mode;
}

function endExpandTradeCodes() { _expandTradeCodeSession = null; }

/** 'add' or 'exact' while an expand keeps codes; null when codes are recalculated (or no expand). */
function expandTradeCodeMode() { return _expandTradeCodeSession ? _expandTradeCodeSession.mode : null; }

/** Does the mainworld being expanded carry this code (as it was before the expand)? */
function expandOriginalHas(code) {
    return !!_expandTradeCodeSession && _expandTradeCodeSession.original.includes(code);
}

/**
 * The mainworld's final trade codes for an expand.
 * @param {string[]} calculated - what the engine worked out (UWP + placement).
 * @param {string[][]} placementGroups - the edition's placement codes, grouped so only one
 *        group member is added ('add' mode adds a group's codes only when the world had none).
 */
function resolveExpandTradeCodes(calculated, placementGroups) {
    const calc = normalizeTradeCodeList(calculated) || [];
    if (!_expandTradeCodeSession) return calc;
    const codes = _expandTradeCodeSession.original.slice();
    if (_expandTradeCodeSession.mode === 'exact') return codes;
    (placementGroups || []).forEach(group => {
        if (group.some(c => codes.includes(c))) return;
        calc.filter(c => group.includes(c)).forEach(c => { if (!codes.includes(c)) codes.push(c); });
    });
    return codes;
}

// =====================================================================
// EARTH-LIKE EXPAND, the "Ea" code (Sean, 2026-12-10, MgT2E only)
// =====================================================================
// A mainworld whose trade codes include the user-added "Ea" is expanded as an Earth-like
// world: its orbit is steered to the primary's habitable-zone centre and its life profile is
// pinned to the one the user types in the expand dialog (one answer per batch). Every roll is
// still made; the profile is set afterwards as a manual field, the same way a hand-typed
// profile is (derived stats stay display-only, Sean 2026-11-29). "Ea" is not a rules code: it
// is kept in the codes whatever the trade-code mode, and nothing in rules/ defines it.
// answers: { lifeProfile: 'XXXX', nonGarden: 'anyway' | 'skip' }.

const EARTHLIKE_CODE = 'Ea';
let _expandEarthlikeSession = null;

/** Does this mainworld record carry the user-added Ea code? */
function hasEarthlikeCode(baseData) {
    const codes = normalizeTradeCodeList(baseData ? baseData.tradeCodes : null);
    return !!codes && codes.includes(EARTHLIKE_CODE);
}

/**
 * Opens the Ea session for one hex's expand. isGarden says whether the UWP qualifies for Ga;
 * a non-Garden world is steered and pinned only when the user chose 'anyway'.
 * @returns {boolean} true when this hex is expanded as Earth-like.
 */
function beginExpandEarthlike(answers, baseData, isGarden) {
    _expandEarthlikeSession = null;
    if (!hasEarthlikeCode(baseData)) return false;
    const active = !!answers && typeof answers.lifeProfile === 'string' &&
        (isGarden || answers.nonGarden === 'anyway');
    _expandEarthlikeSession = { keepCode: true, active, lifeProfile: active ? answers.lifeProfile : null };
    return active;
}

function endExpandEarthlike() { _expandEarthlikeSession = null; }

/** The Ea answers in force for the hex being expanded, or null. */
function expandEarthlike() {
    return (_expandEarthlikeSession && _expandEarthlikeSession.active) ? _expandEarthlikeSession : null;
}

/** True while expanding a mainworld that had Ea, so the code survives a recalculation. */
function expandKeepsEarthlikeCode() {
    return !!_expandEarthlikeSession && _expandEarthlikeSession.keepCode;
}

/**
 * Counts all manually-overridden bodies/stars across a CT system.
 * Used by the re-expansion warning dialog.
 * @param {Object} ctSystem - The sys object from stateObj.ctSystem.
 * @returns {number} Total count of stars/bodies with at least one manual field.
 */
function countManualCTBodies(ctSystem) {
    let count = 0;
    if (!ctSystem) return 0;
    (ctSystem.stars || []).forEach(star => {
        if (Array.isArray(star._manualFields) && star._manualFields.length > 0) count++;
    });
    (ctSystem.orbits || []).forEach(slot => {
        const body = slot.contents;
        if (!body) return;
        if (Array.isArray(body._manualFields) && body._manualFields.length > 0) count++;
        (body.satellites || []).forEach(sat => {
            if (Array.isArray(sat._manualFields) && sat._manualFields.length > 0) count++;
        });
    });
    (ctSystem.capturedPlanets || []).forEach(cp => {
        if (Array.isArray(cp._manualFields) && cp._manualFields.length > 0) count++;
    });
    return count;
}

/**
 * Counts all manually-overridden bodies across a T5 system.
 * Used by the re-expansion warning dialog.
 * @param {Object} t5System - The sys object from stateObj.t5System.
 * @returns {number} Total count of bodies with at least one manual field.
 */
function countT5ManualBodies(t5System) {
    let count = 0;
    if (!t5System || !t5System.stars) return 0;
    t5System.stars.forEach(star => {
        if (Array.isArray(star._manualFields) && star._manualFields.length > 0) count++;
        if (!star.orbits) return;
        star.orbits.forEach(o => {
            const body = o.contents;
            if (!body || body.type === 'Empty') return;
            if (Array.isArray(body._manualFields) && body._manualFields.length > 0) count++;
            (body.satellites || []).forEach(sat => {
                if (Array.isArray(sat._manualFields) && sat._manualFields.length > 0) count++;
            });
        });
    });
    return count;
}

/**
 * Counts all manually-overridden bodies across an RTT system.
 * Used by the re-expansion warning dialog.
 * @param {Object} rttSystem - The sys object from stateObj.rttSystem.
 * @returns {number} Total count of bodies with at least one manual field.
 */
function countManualBodies(rttSystem) {
    let count = 0;
    if (!rttSystem || !rttSystem.stars) return 0;
    rttSystem.stars.forEach(star => {
        if (!star.planetarySystem) return;
        star.planetarySystem.orbits.forEach(body => {
            if (Array.isArray(body._manualFields) && body._manualFields.length > 0) count++;
            (body.satellites || []).forEach(sat => {
                if (Array.isArray(sat._manualFields) && sat._manualFields.length > 0) count++;
            });
        });
    });
    return count;
}

/**
 * Counts all manually-overridden bodies across a MgT2E system.
 * Used by the re-expansion warning dialog.
 * @param {Object} mgtSystem - The sys object from stateObj.mgtSystem.
 * @returns {number} Total count of bodies with at least one manual field.
 */
function countManualMgt2eBodies(mgtSystem) {
    let count = 0;
    if (!mgtSystem) return 0;
    (mgtSystem.stars || []).forEach(star => {
        if (Array.isArray(star._manualFields) && star._manualFields.length > 0) count++;
    });
    (mgtSystem.worlds || []).forEach(world => {
        if (Array.isArray(world._manualFields) && world._manualFields.length > 0) count++;
        (world.moons || []).forEach(m => {
            if (Array.isArray(m._manualFields) && m._manualFields.length > 0) count++;
        });
        (world.significantBodies || []).forEach(sb => {
            if (Array.isArray(sb._manualFields) && sb._manualFields.length > 0) count++;
        });
    });
    return count;
}

// =====================================================================
// NAME GENERATION UTILITIES
// =====================================================================

/**
 * Grabs a name from the pool.
 * If hexId is provided, it uses a deterministic hash to pick the name,
 * ensuring the same hex always gets the same name for a given Master Seed.
 */
function getNextSystemName(hexId) {
    if (namePool.length === 0) return "Unnamed System";

    let index;
    if (hexId) {
        // Deterministic pick based on location - absolute determinism
        const nameSeed = hashString(masterSeed + "-" + hexId + "-name");
        index = nameSeed % namePool.length;
        const name = namePool[index];
        usedNames.add(name);
        if (window.isLoggingEnabled) {
            writeLogLine(`System Name Selected: ${name}`);
        }
        return name;
    } else {
        // Fallback to current RNG stream
        index = Math.floor(rng() * namePool.length);
        const name = namePool[index];
        // DO NOT splice here; it breaks determinism based on generation order across the session
        usedNames.add(name);
        if (window.isLoggingEnabled) {
            writeLogLine(`System Name Selected: ${name}`);
        }
        return name;
    }
}

/**
 * Assigns systematic orbital names to all bodies in a fully-generated MgT2E system.
 * Must be called after all generation phases are complete (world tree fully assembled).
 * - Mainworld keeps the plain system name.
 * - Other primary bodies (sorted by orbitId): "SystemName I", "SystemName II", …
 * - Moons of primaries: "SystemName I-a", "SystemName I-b", …
 * - Moons of the mainworld (rare): "SystemName-a", "SystemName-b", …
 */
function _toRoman(n) {
    const vals = [1000,900,500,400,100,90,50,40,10,9,5,4,1];
    const syms = ['M','CM','D','CD','C','XC','L','XL','X','IX','V','IV','I'];
    let r = '';
    for (let i = 0; i < vals.length; i++) {
        while (n >= vals[i]) { r += syms[i]; n -= vals[i]; }
    }
    return r;
}

function _assignMoonNames(moons, parentName) {
    if (!moons || moons.length === 0) return;
    // A letter already used by a named moon is skipped, so a moon added in the System
    // Editor inward of a named one can't take its name (names identify bodies — see
    // CLAUDE.md Known Traps). With no names yet (a fresh generation) this is the same
    // a, b, c… by position as before. Existing names are never changed.
    const used = new Set(moons.map(m => m.name).filter(Boolean));
    let idx = 0;
    moons.forEach(m => {
        if (m.isLunarMainworld || m.type === 'Mainworld' || m.isMainworld) return;
        if (!m.name) {
            let name = `${parentName}-${String.fromCharCode(97 + idx)}`;
            while (used.has(name)) { idx++; name = `${parentName}-${String.fromCharCode(97 + idx)}`; }
            m.name = name;
            used.add(name);
        }
        idx++;
    });
}

function applyMgT2EOrbitalNames(sys) {
    const _mw = (sys.mainworld) ||
                sys.worlds.find(w => w.type === 'Mainworld' || w.isLunarMainworld) ||
                sys.worlds[0];

    if (_mw && !_mw.name) {
        _mw.name = (typeof getNextSystemName === 'function') ? getNextSystemName(sys.hexId) : 'Unnamed';
    }
    const _sysName = (_mw && _mw.name) ||
                     ((typeof getNextSystemName === 'function') ? getNextSystemName(sys.hexId) : 'Unknown');

    const isMultiStar = sys.stars && sys.stars.length > 1;

    // Group non-mainworld bodies by parentStarIdx for multi-star prefix support
    const starGroups = {};
    sys.worlds
        .filter(w => w.type !== 'Empty' && w.type !== 'Mainworld' && !w.isLunarMainworld)
        .forEach(w => {
            const idx = (w.parentStarIdx !== undefined) ? w.parentStarIdx : 0;
            if (!starGroups[idx]) starGroups[idx] = [];
            starGroups[idx].push(w);
        });

    Object.keys(starGroups).sort((a, b) => Number(a) - Number(b)).forEach(idxStr => {
        const idx = Number(idxStr);
        const namePrefix = isMultiStar
            ? `${_sysName} ${String.fromCharCode(65 + idx)}-`
            : `${_sysName} `;

        const group = starGroups[idx].sort((a, b) => (a.orbitId || 0) - (b.orbitId || 0));
        let _ordinal = 1;
        group.forEach(w => {
            const _roman = _toRoman(_ordinal++);
            if (!w.name) w.name = `${namePrefix}${_roman}`;
            _assignMoonNames(w.moons, `${namePrefix}${_roman}`);
        });
    });

    _assignMoonNames(_mw && _mw.moons, _sysName);
    sys.name = _sysName;
}

function applyCTOrbitalNames(sys) {
    if (!sys || !sys.orbits) return;

    let _mw = null;
    for (const slot of sys.orbits) {
        if (slot.contents && slot.contents.type === 'Mainworld') { _mw = slot.contents; break; }
    }
    if (!_mw && sys.capturedPlanets) {
        _mw = sys.capturedPlanets.find(p => p.type === 'Mainworld') || null;
    }

    const _sysName = (_mw && _mw.name) ||
                     sys.name ||
                     ((typeof getNextSystemName === 'function') ? getNextSystemName(sys.hexId || '') : 'Unknown');
    if (_mw && !_mw.name) _mw.name = _sysName;

    // CT has a flat orbit pool with no per-star attribution — use a single ordinal sequence.
    // Captured Planets (RAW Book 6 anomalies that sit outside the normal discrete orbit-slot
    // sequence, sys.capturedPlanets — see ct_bottomup_generator.js) are merged in here, sorted
    // by real distance (distAU) rather than orbit-slot number so they interleave at their true
    // position — same order hex_editor.js's accordion already renders them in. Without this, a
    // captured planet's `.name` was never set at all; the accordion's input `placeholder`
    // (computed from that same ordinal position) made it merely *look* named, while the real
    // field stayed permanently blank — visible the moment System Editor read `w.name` directly.
    const orbitBodies = sys.orbits
        .filter(slot => slot.contents && slot.contents.type !== 'Empty' && slot.contents.type !== 'Mainworld')
        .map(slot => ({ body: slot.contents, sortAU: slot.contents.distAU ?? slot.orbit ?? 0 }));
    const capturedBodies = (sys.capturedPlanets || [])
        .filter(p => p.type !== 'Mainworld')
        .map(p => ({ body: p, sortAU: p.distAU ?? p.orbit ?? 0 }));
    const bodies = [...orbitBodies, ...capturedBodies]
        .sort((a, b) => a.sortAU - b.sortAU)
        .map(e => e.body);

    let _ordinal = 1;
    bodies.forEach(w => {
        const _roman = _toRoman(_ordinal++);
        if (!w.name) w.name = `${_sysName} ${_roman}`;
        if (w.satellites && w.satellites.length > 0) {
            // Sort by pd (periapsis distance) to match hex_editor display order
            const sortedSats = [...w.satellites].sort((a, b) => (a.pd || 0) - (b.pd || 0));
            _assignMoonNames(sortedSats, `${_sysName} ${_roman}`);
        }
    });

    _assignMoonNames(_mw && _mw.satellites, _sysName);
    sys.name = _sysName;
}

function applyT5OrbitalNames(sys) {
    if (!sys || !sys.stars) return;

    const _mw = sys.mainworld;
    const _hexId = (_mw && _mw.hexId) || sys.hexId || '';
    if (_mw && !_mw.name) {
        _mw.name = (typeof getNextSystemName === 'function') ? getNextSystemName(_hexId) : 'Unnamed';
    }
    const _sysName = (_mw && _mw.name) ||
                     ((typeof getNextSystemName === 'function') ? getNextSystemName(_hexId) : 'Unknown');

    const isMultiStar = sys.stars.length > 1;

    sys.stars.forEach((star, starIdx) => {
        if (!star.orbits) return;
        const namePrefix = isMultiStar
            ? `${_sysName} ${String.fromCharCode(65 + starIdx)}-`
            : `${_sysName} `;

        const bodies = star.orbits
            .filter(slot => slot.contents && slot.contents !== _mw)
            .sort((a, b) => (a.orbit || 0) - (b.orbit || 0))
            .map(slot => slot.contents);

        let _ordinal = 1;
        bodies.forEach(w => {
            const _roman = _toRoman(_ordinal++);
            if (!w.name) w.name = `${namePrefix}${_roman}`;
            _assignMoonNames(w.satellites, `${namePrefix}${_roman}`);
        });
    });

    _assignMoonNames(_mw && _mw.satellites, _sysName);
    sys.name = _sysName;
}

function applyRTTOrbitalNames(sys) {
    if (!sys || !sys.stars) return;

    const _sysName = sys.name ||
                     ((typeof getNextSystemName === 'function') ? getNextSystemName(sys.hexId || '') : 'Unknown');
    sys.name = _sysName;

    const isMultiStar = sys.stars.length > 1;

    sys.stars.forEach((star, starIdx) => {
        if (!star.planetarySystem || !star.planetarySystem.orbits) return;
        const namePrefix = isMultiStar
            ? `${_sysName} ${String.fromCharCode(65 + starIdx)}-`
            : `${_sysName} `;

        const allOrbits = [...star.planetarySystem.orbits]
            .sort((a, b) => (a.orbitNumber || 0) - (b.orbitNumber || 0));

        let _ordinal = 1;
        allOrbits.forEach(b => {
            if (b.isMainworld) {
                _assignMoonNames(b.satellites, _sysName);
                return;
            }
            const _roman = _toRoman(_ordinal++);
            if (!isManual(b, 'name')) b.name = `${namePrefix}${_roman}`;
            _assignMoonNames(b.satellites, `${namePrefix}${_roman}`);
        });
    });
}

// calculateT5Ix(), generateXboatRoutes(), and addRoute() live in js/routes.js
