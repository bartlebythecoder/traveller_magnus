/**
 * PROJECT AS ABOVE, SO BELOW
 * Module: DB Manager
 * Description: IndexedDB persistence layer. Automatically mirrors hexStates,
 *   sectorRoutes, and grid dimensions to IndexedDB so work is preserved across
 *   browser sessions without requiring a manual JSON save.
 *
 *   The in-memory state (hexStates, sectorRoutes) is always authoritative.
 *   All DB writes are background fire-and-forget operations. If the DB is
 *   unavailable or throws, a console warning is emitted and the app continues.
 *
 * Sean Protocol: Zero RPG logic. Pure storage orchestration.
 */

(function () {
    'use strict';

    const DB_NAME       = 'traveller_magnus';
    const DB_VERSION    = 2;
    const STORE_HEX     = 'hexStates';
    const STORE_APP     = 'appState';
    const STORE_TSV     = 'tsvCache';

    let _db        = null;
    let _syncTimer = null;

    // -------------------------------------------------------------------------
    // Internal: open (or reuse) the database connection
    // -------------------------------------------------------------------------
    function _openDB() {
        return new Promise((resolve, reject) => {
            if (_db) { resolve(_db); return; }

            const req = indexedDB.open(DB_NAME, DB_VERSION);

            req.onupgradeneeded = (e) => {
                const database = e.target.result;
                if (!database.objectStoreNames.contains(STORE_HEX)) {
                    database.createObjectStore(STORE_HEX); // key = hexId string
                }
                if (!database.objectStoreNames.contains(STORE_APP)) {
                    database.createObjectStore(STORE_APP); // key = named string
                }
                if (!database.objectStoreNames.contains(STORE_TSV)) {
                    database.createObjectStore(STORE_TSV); // key = sector name string
                }
            };

            req.onsuccess = (e) => { _db = e.target.result; resolve(_db); };
            req.onerror   = (e) => reject(e.target.error);
        });
    }

    // -------------------------------------------------------------------------
    // Startup: load all persisted data into the in-memory state.
    // Called once on page load before the map becomes interactive.
    // Returns true if any hex data was found (used to trigger an initial draw).
    // -------------------------------------------------------------------------
    async function loadFromDB() {
        try {
            const db = await _openDB();

            // Load app state (gridWidth, gridHeight, routes)
            const appState = await new Promise((resolve) => {
                const tx     = db.transaction(STORE_APP, 'readonly');
                const store  = tx.objectStore(STORE_APP);
                const result = {};
                store.openCursor().onsuccess = (e) => {
                    const cur = e.target.result;
                    if (cur) { result[cur.key] = cur.value; cur.continue(); }
                    else resolve(result);
                };
            });

            if (typeof appState.gridWidth       === 'number') gridWidth             = appState.gridWidth;
            if (typeof appState.gridHeight      === 'number') gridHeight            = appState.gridHeight;
            if (Array.isArray(appState.routes))               window.sectorRoutes   = appState.routes;
            if (typeof appState.autoRouteCounter === 'number') window.autoRouteCounter = appState.autoRouteCounter;
            if (appState.sectorNames && typeof appState.sectorNames === 'object') {
                window.sectorNames = appState.sectorNames;
            }
            // Absent for anyone upgrading from before v0.18.1.4 -> none named.
            window.subsectorNames = normalizeSubsectorNames(appState.subsectorNames);
            // Absent for anyone upgrading from before v0.20.0 -> no custom categories.
            window.placeCategories = normalizePlaceCategories(appState.placeCategories);
            // Absent for anyone upgrading from before v0.20.0 -> keep the browser's seed.
            applySavedMasterSeed(appState.masterSeed);

            // Restore routeDefinitions, or migrate from legacy segments if missing
            if (Array.isArray(appState.routeDefinitions) && appState.routeDefinitions.length > 0) {
                window.routeDefinitions = appState.routeDefinitions;
            } else if (Array.isArray(appState.routes) && appState.routes.length > 0 && typeof migrateToRouteDefinitions === 'function') {
                const migrated = migrateToRouteDefinitions(appState.routes);
                window.routeDefinitions = migrated.routeDefinitions;
                window.sectorRoutes     = migrated.routes;
            } else {
                window.routeDefinitions = (typeof getDefaultRouteDefinitions === 'function') ? getDefaultRouteDefinitions() : [];
            }

            // Restore border state
            if (Array.isArray(appState.borderDefinitions) && appState.borderDefinitions.length > 0) {
                window.borderDefinitions = appState.borderDefinitions;
            }
            if (Array.isArray(appState.hexBorderAssignments)) {
                window.hexBorderAssignments = new Map(appState.hexBorderAssignments);
            }
            if (Array.isArray(appState.borderPaths)) {
                window.borderPaths = new Map(appState.borderPaths);
            }

            // Restore region state
            if (Array.isArray(appState.regionDefinitions) && appState.regionDefinitions.length > 0) {
                window.regionDefinitions = appState.regionDefinitions;
            }
            if (Array.isArray(appState.regionPaths)) {
                window.regionPaths = new Map(appState.regionPaths);
            }

            // Load hex states
            const hexCount = await new Promise((resolve) => {
                const tx    = db.transaction(STORE_HEX, 'readonly');
                const store = tx.objectStore(STORE_HEX);
                let   count = 0;
                hexStates.clear();
                store.openCursor().onsuccess = (e) => {
                    const cur = e.target.result;
                    if (cur) {
                        hexStates.set(cur.key, cur.value);
                        count++;
                        cur.continue();
                    } else {
                        resolve(count);
                    }
                };
            });

            if (hexCount > 0) {
                console.log(`[DB] Loaded ${hexCount} hex(es) from IndexedDB (gridWidth=${gridWidth}, gridHeight=${gridHeight}).`);
            }

            // Pins are retired (v0.20.0): an autosave from before then still
            // holds pins, which become places here, as in a file load. The
            // changed hexes are written back so the new place ids stay put
            // across reloads. terrainPins is left on each state (rule 6).
            if (window.WorldPlaces && typeof WorldPlaces.convertAllPins === 'function') {
                const conv = WorldPlaces.convertAllPins();
                if (conv.length) {
                    console.log(`[DB] Converted pinned sites to places in ${conv.length} hex(es).`);
                    saveHexes(conv);
                }
            }
            return hexCount > 0;

        } catch (err) {
            console.warn('[DB] loadFromDB failed — starting fresh:', err);
            return false;
        }
    }

    // -------------------------------------------------------------------------
    // Every write below goes through stripHexViewState() (core.js). Hex states are
    // persisted WHOLE, so any derived field on them is persisted too — which is how
    // state.isHiddenByFilter, recomputed from the filter form on every run, ended up
    // outliving the form itself and reopening the map filtered with empty fields.
    // The store holds map data; view state is recomputed, never restored.
    // -------------------------------------------------------------------------

    // -------------------------------------------------------------------------
    // Save all hexes belonging to one sector by numeric sector number.
    // Called after importT5Tab — efficient because it only touches one sector.
    // -------------------------------------------------------------------------
    async function saveHexesBySectorNum(sectorNum) {
        try {
            const prefix = sectorNum + '-';
            const db     = await _openDB();
            const tx     = db.transaction(STORE_HEX, 'readwrite');
            const store  = tx.objectStore(STORE_HEX);
            for (const [hexId, state] of hexStates) {
                if (hexId.startsWith(prefix)) store.put(stripHexViewState(state), hexId);
            }
        } catch (err) {
            console.warn('[DB] saveHexesBySectorNum failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Save a specific iterable of hexIds (Set or Array).
    // Used for targeted saves after manual edits or generation runs.
    // -------------------------------------------------------------------------
    async function saveHexes(hexIds) {
        if (!hexIds) return;
        try {
            const db    = await _openDB();
            const tx    = db.transaction(STORE_HEX, 'readwrite');
            const store = tx.objectStore(STORE_HEX);
            for (const hexId of hexIds) {
                const state = hexStates.get(hexId);
                if (state !== undefined) store.put(stripHexViewState(state), hexId);
            }
        } catch (err) {
            console.warn('[DB] saveHexes failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Full sync: replace every hex record with the current in-memory hexStates.
    // Used after JSON load, undo/redo, and Universe import.
    //
    // The clear and the writes share ONE transaction, so the sync is
    // all-or-nothing. They used to be two: a reload or close between them (the
    // browser drops an unfinished transaction) left the autosave EMPTY, and the
    // map came back with 0 hexes. Now an interrupted sync keeps the previous
    // autosave whole. Check: utilities/autosave_race_check.js.
    // -------------------------------------------------------------------------
    async function syncAllHexes() {
        try {
            const db    = await _openDB();
            const tx    = db.transaction(STORE_HEX, 'readwrite');
            const store = tx.objectStore(STORE_HEX);
            store.clear();
            for (const [hexId, state] of hexStates) {
                store.put(stripHexViewState(state), hexId);
            }
        } catch (err) {
            console.warn('[DB] syncAllHexes failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Debounced sync — safe to call from high-frequency hooks like
    // saveHistoryState. Waits 2 seconds of inactivity before writing, so a
    // bulk expansion run triggers one DB write rather than thousands.
    // -------------------------------------------------------------------------
    function scheduleSyncAll() {
        if (_syncTimer) clearTimeout(_syncTimer);
        _syncTimer = setTimeout(() => {
            _syncTimer = null;
            syncAllHexes();
            saveRoutes();
            saveRouteDefinitions();
            saveBorderDefinitions();
            saveBorderAssignments();
            saveBorderPaths();
            saveRegionDefinitions();
            saveRegionPaths();
        }, 2000);
    }

    // -------------------------------------------------------------------------
    // Persist routes array
    // -------------------------------------------------------------------------
    async function saveRoutes() {
        try {
            const db    = await _openDB();
            const tx    = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.sectorRoutes || [], 'routes');
        } catch (err) {
            console.warn('[DB] saveRoutes failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist route definitions
    // -------------------------------------------------------------------------
    async function saveRouteDefinitions() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.routeDefinitions || [], 'routeDefinitions');
        } catch (err) {
            console.warn('[DB] saveRouteDefinitions failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist grid dimensions
    // -------------------------------------------------------------------------
    async function saveGridDimensions() {
        try {
            const db    = await _openDB();
            const tx    = db.transaction(STORE_APP, 'readwrite');
            const store = tx.objectStore(STORE_APP);
            store.put(gridWidth,  'gridWidth');
            store.put(gridHeight, 'gridHeight');
        } catch (err) {
            console.warn('[DB] saveGridDimensions failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist the Auto Route sequential counter.
    // -------------------------------------------------------------------------
    async function saveAutoRouteCounter() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.autoRouteCounter || 0, 'autoRouteCounter');
        } catch (err) {
            console.warn('[DB] saveAutoRouteCounter failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Read one TSV cache entry by sector name. Returns { data, timestamp } or null.
    // -------------------------------------------------------------------------
    async function getTsvCache(name) {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_TSV, 'readonly');
            return await new Promise((resolve) => {
                const req = tx.objectStore(STORE_TSV).get(name);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror   = () => resolve(null);
            });
        } catch {
            return null;
        }
    }

    // -------------------------------------------------------------------------
    // Write one TSV cache entry. Fire-and-forget; logs on failure.
    // -------------------------------------------------------------------------
    async function putTsvCache(name, data) {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_TSV, 'readwrite');
            tx.objectStore(STORE_TSV).put({ data, timestamp: Date.now() }, name);
        } catch (err) {
            console.warn('[DB] putTsvCache failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist border definitions
    // -------------------------------------------------------------------------
    async function saveBorderDefinitions() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.borderDefinitions || [], 'borderDefinitions');
        } catch (err) {
            console.warn('[DB] saveBorderDefinitions failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist hex→border assignments (Map serialised as entries array)
    // -------------------------------------------------------------------------
    async function saveBorderAssignments() {
        try {
            const db      = await _openDB();
            const tx      = db.transaction(STORE_APP, 'readwrite');
            const entries = window.hexBorderAssignments ? [...window.hexBorderAssignments.entries()] : [];
            tx.objectStore(STORE_APP).put(entries, 'hexBorderAssignments');
        } catch (err) {
            console.warn('[DB] saveBorderAssignments failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist border polygon paths (Map serialised as entries array)
    // -------------------------------------------------------------------------
    async function saveBorderPaths() {
        try {
            const db      = await _openDB();
            const tx      = db.transaction(STORE_APP, 'readwrite');
            const entries = window.borderPaths ? [...window.borderPaths.entries()] : [];
            tx.objectStore(STORE_APP).put(entries, 'borderPaths');
        } catch (err) {
            console.warn('[DB] saveBorderPaths failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist region definitions
    // -------------------------------------------------------------------------
    async function saveRegionDefinitions() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.regionDefinitions || [], 'regionDefinitions');
        } catch (err) {
            console.warn('[DB] saveRegionDefinitions failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist region polygon paths (Map serialised as entries array)
    // -------------------------------------------------------------------------
    async function saveRegionPaths() {
        try {
            const db      = await _openDB();
            const tx      = db.transaction(STORE_APP, 'readwrite');
            const entries = window.regionPaths ? [...window.regionPaths.entries()] : [];
            tx.objectStore(STORE_APP).put(entries, 'regionPaths');
        } catch (err) {
            console.warn('[DB] saveRegionPaths failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist sector names (window.sectorNames keyed by integer slot number).
    // -------------------------------------------------------------------------
    async function saveSectorNames() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.sectorNames || {}, 'sectorNames');
        } catch (err) {
            console.warn('[DB] saveSectorNames failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist subsector names (window.subsectorNames keyed "<sectorNum>-<A-P>").
    // -------------------------------------------------------------------------
    async function saveSubsectorNames() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.subsectorNames || {}, 'subsectorNames');
        } catch (err) {
            console.warn('[DB] saveSubsectorNames failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist custom place categories (window.placeCategories, a map-level list).
    // -------------------------------------------------------------------------
    async function savePlaceCategories() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(window.placeCategories || [], 'placeCategories');
        } catch (err) {
            console.warn('[DB] savePlaceCategories failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Persist the master seed (v0.20.0, WP11). setRandomSeed() calls this.
    // -------------------------------------------------------------------------
    async function saveMasterSeed() {
        try {
            const db = await _openDB();
            const tx = db.transaction(STORE_APP, 'readwrite');
            tx.objectStore(STORE_APP).put(masterSeed, 'masterSeed');
        } catch (err) {
            console.warn('[DB] saveMasterSeed failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Wipe the entire database.
    // Called by Clear Canvas and before the bulk OTU imports (Universe /
    // Neighbourhood). The bulk imports pass keepTsvCache so the sector
    // download cache they are about to read from survives the wipe — clearing
    // it there meant every bulk import re-downloaded every sector.
    // -------------------------------------------------------------------------
    async function clearDB({ keepTsvCache = false } = {}) {
        try {
            const db = await _openDB();
            const stores = keepTsvCache ? [STORE_HEX, STORE_APP] : [STORE_HEX, STORE_APP, STORE_TSV];
            const tx = db.transaction(stores, 'readwrite');
            stores.forEach(name => tx.objectStore(name).clear());
        } catch (err) {
            console.warn('[DB] clearDB failed:', err);
        }
    }

    // -------------------------------------------------------------------------
    // Public API
    // -------------------------------------------------------------------------
    window.dbManager = {
        loadFromDB,
        saveHexesBySectorNum,
        saveHexes,
        syncAllHexes,
        scheduleSyncAll,
        saveRoutes,
        saveRouteDefinitions,
        saveGridDimensions,
        saveAutoRouteCounter,
        saveBorderDefinitions,
        saveBorderAssignments,
        saveBorderPaths,
        saveRegionDefinitions,
        saveRegionPaths,
        saveSectorNames,
        saveSubsectorNames,
        savePlaceCategories,
        saveMasterSeed,
        clearDB,
        getTsvCache,
        putTsvCache
    };

}());
