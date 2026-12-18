// ============================================================================
// IO_MANAGER.JS - File Saving, Loading, and Sector Exports
// ============================================================================

// ============================================================================
// SAVE/LOAD MAP STATE
// ============================================================================

function downloadBatchLog(actionName, hexCount) {
    if (!window.batchLogData || window.batchLogData.length === 0) return;

    // Generate Timestamp YYYYMMDD_HHMMSS
    const now = new Date();
    const pad = (n) => n.toString().padStart(2, '0');
    const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

    const fileName = `${timestamp}_${actionName}_${hexCount}_Hexes.txt`;
    const content = window.batchLogData.join('\n');

    const ok = downloadBlob(content, fileName, 'text/plain;charset=utf-8');

    // Clear memory — but only once the download was actually handed off, so a
    // failure doesn't discard the only copy of the log with no way to re-export.
    if (ok) window.batchLogData = [];
}

// Save thresholds (in JSON string character count, which approximates UTF-8 bytes for ASCII JSON)
const SAVE_CHUNK_THRESHOLD = 250 * 1024 * 1024; // 250 MB — single file below this
const SAVE_CHUNK_SIZE      = 250 * 1024 * 1024; // 250 MB per chunk above threshold

/** Promise-based FileReader helper. */
function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload  = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsText(file);
    });
}

/**
 * Trigger a browser download for in-memory content. Single entry point for every
 * download in the app — keep it that way rather than re-inlining this pattern.
 *
 * Cleanup is deferred deliberately: revoking the blob URL (or detaching the
 * anchor) in the same tick as click() can abort the download before the browser
 * has finished reading the blob. This was reproduced as intermittent total
 * failure on a 170-byte CSV, and the risk scales with payload size — the chunked
 * save path below writes blobs of up to 250 MB.
 *
 * @param   {string|BufferSource} content   Blob body.
 * @param   {string}              filename  Suggested download name.
 * @param   {string}              [mimeType]
 * @returns {boolean} true if the download was handed off to the browser. Note
 *          this cannot confirm the file actually landed — the browser gives no
 *          such signal for anchor-triggered downloads.
 */
function downloadBlob(content, filename, mimeType = 'application/octet-stream') {
    let url = null;
    try {
        const blob = new Blob([content], { type: mimeType });
        url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href     = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();

        setTimeout(() => {
            if (a.parentNode) a.parentNode.removeChild(a);
            URL.revokeObjectURL(url);
        }, 1000);
        return true;
    } catch (err) {
        console.error(`[Download] Failed to trigger "${filename}":`, err);
        if (url) { try { URL.revokeObjectURL(url); } catch (_) {} }
        return false;
    }
}
window.downloadBlob = downloadBlob;

/** Trigger a single JSON blob download. */
function triggerDownload(content, filename) {
    return downloadBlob(content, filename, 'application/json');
}

function setupSaveLoad() {
    // -----------------------------------------------------------------------
    // SAVE
    // -----------------------------------------------------------------------
    document.getElementById('btn-save-map').addEventListener('click', async () => {
        if (typeof tSection === 'function') tSection("JSON Export: Map & Aesthetics");

        const aesthetics = {
            defaultColor: (typeof window.captureGlobalDefaults === 'function') ? window.captureGlobalDefaults() : '#ffffff',
            activeRules:  window.activeFilterRules || []
        };

        const settings = {
            borderFillEnabled:           window.borderFillEnabled           ?? false,
            borderNamesEnabled:          window.borderNamesEnabled          ?? false,
            regionNamesEnabled:          window.regionNamesEnabled          ?? false,
            // v0.18.3. Absent in older files, which load ON (Sean, 2026-11-14).
            ringedGasGiantSatellites:    window.ringedGasGiantSatellites    !== false,
            // v0.18.3 map legend. Absent in older files, which load OFF.
            mapLegendEnabled:            window.mapLegendEnabled            === true,
            rttShowIndustry:            window.rttShowIndustry             ?? false,
            borderMinSystems:            window.borderMinSystems            ?? 20,
            planetContinentalDefinition: window.planetContinentalDefinition ?? 0.55,
            planetCoastlineComplexity:   window.planetCoastlineComplexity   ?? 0.45,
            // Which terrain model this map's world images use -- one value for
            // every sector in the file, not per-sector. Absent in files written
            // before the flag existed, which load as 1.
            terrainFieldVersion:         window.terrainFieldVersion         ?? 1,
            // Whether T5 climate codes set a world image's temperature band
            // (v0.18.2, Tectonic only). Absent in older files, which load OFF.
            terrainClimateCodes:         window.terrainClimateCodes         ?? false,
            generationPopMax:            window.generationPopMax            ?? 20,
            generationPopMod:            window.generationPopMod            ?? 0,
            generationTlMax:             window.generationTlMax             ?? 20,
            generationTlMod:             window.generationTlMod             ?? 0,
            generationUseRealisticStellar: window.generationUseRealisticStellar ?? false,
            generationUseTlFloor:        window.generationUseTlFloor        ?? false,
            generationRttSettlement:     window.generationRttSettlement      ?? 2,
            generationRttTL:             window.generationRttTL             ?? 15,
            generationStarportMax:       window.generationStarportMax       || 'A',
            generationStarportMod:       window.generationStarportMod       ?? 0,
        };

        // Build hexStates as a plain object (current format, backward compatible)
        // stripHexViewState (core.js): a saved map must carry map data only. The
        // filter's per-hex verdict is derived from a form this file cannot contain,
        // so shipping it would hand whoever opens the file a filter they never set.
        const hexObj = {};
        hexStates.forEach((value, key) => { hexObj[key] = stripHexViewState(value); });

        const stateObj = {
            version:              APP_VERSION,
            gridWidth,
            gridHeight,
            routes:               window.sectorRoutes || [],
            routeDefinitions:     window.routeDefinitions || [],
            rules:                window.activeFilterRules || [], // legacy support
            aesthetics,
            settings,
            sectorNames:          window.sectorNames || {},
            // Always written, even empty, so a file says what it holds. Files
            // from before v0.18.1.4 lack it and load with none named.
            subsectorNames:       window.subsectorNames || {},
            // Custom place categories (v0.20.0). Always written, even empty;
            // files from before v0.20.0 lack it and load with none.
            placeCategories:      window.placeCategories || [],
            // The master seed this map's names and world images come from
            // (v0.20.0, WP11). Files from before v0.20.0 lack it and load
            // under whatever seed the browser has.
            masterSeed:           masterSeed,
            hexStates:            hexObj,
            borderDefinitions:       window.borderDefinitions || [],
            hexBorderAssignments:    Array.from((window.hexBorderAssignments || new Map()).entries()),
            borderPaths:             Array.from((window.borderPaths || new Map()).entries()),
            regionDefinitions:       window.regionDefinitions || [],
            regionPaths:             Array.from((window.regionPaths || new Map()).entries()),
        };

        // Toast before the blocking stringify so the UI doesn't appear frozen
        if (typeof showToast === 'function') showToast('Preparing save file…', 8000);

        // Yield to the browser to render the toast, then do the heavy work
        await new Promise(r => setTimeout(r, 100));

        try {
            // The file is JSON.stringify(stateObj), built in pieces. Stringifying
            // the whole map at once made one string the size of the map, and
            // browsers cap a string at ~512 MB, so a big map failed here before
            // the chunked path below could ever run. Each hex is stringified on
            // its own and the pieces go straight into a Blob, which has no such
            // cap. Object.entries walks keys in the order JSON.stringify does, and
            // a hex JSON cannot hold is left out as JSON.stringify leaves it out,
            // so the bytes are identical to the old single-string file.
            const HEX_SLOT = '\u0000hexStates\u0000';
            const shell = JSON.stringify({ ...stateObj, hexStates: HEX_SLOT });
            const [head, tail] = shell.split(JSON.stringify(HEX_SLOT));
            const parts = [head, '{'];
            let jsonLength = head.length + tail.length + 2;
            let first = true;
            for (const [id, st] of Object.entries(hexObj)) {
                const s = JSON.stringify(st);
                if (s === undefined) continue;
                const piece = (first ? '' : ',') + JSON.stringify(id) + ':' + s;
                parts.push(piece);
                jsonLength += piece.length;
                first = false;
            }
            parts.push('}', tail);

            if (jsonLength <= SAVE_CHUNK_THRESHOLD) {
                // ---- Single file (the common case) ----
                const fileBlob = new Blob(parts, { type: 'application/json' });
                if (window.showSaveFilePicker) {
                    const handle = await window.showSaveFilePicker({
                        suggestedName: 'traveller_map.json',
                        types: [{ description: 'JSON Files', accept: { 'application/json': ['.json'] } }],
                    });
                    const writable = await handle.createWritable();
                    await writable.write(fileBlob);
                    await writable.close();
                } else {
                    triggerDownload(fileBlob, 'traveller_map.json');
                }
                if (typeof showToast === 'function') showToast('Map saved successfully.', 3000);

            } else {
                // ---- Chunked save ----
                parts.length = 0;   // free the pieces; each part is rebuilt below
                const sizeMB     = Math.round(jsonLength / (1024 * 1024));
                const entries    = Array.from(hexStates.entries())
                                        .map(([id, st]) => [id, stripHexViewState(st)]);
                // Split by size, not by hex count: a generated system is ~200x
                // an empty hex, so equal counts could put most of the map in
                // one part and push that part past the string cap. A part
                // closes once it reaches SAVE_CHUNK_SIZE.
                const chunks = [];
                let current = [], currentLen = 0;
                for (const entry of entries) {
                    const len = JSON.stringify(entry).length + 1;
                    if (current.length > 0 && currentLen + len > SAVE_CHUNK_SIZE) {
                        chunks.push(current);
                        current = []; currentLen = 0;
                    }
                    current.push(entry);
                    currentLen += len;
                }
                if (current.length > 0 || chunks.length === 0) chunks.push(current);
                const numChunks  = chunks.length;

                const confirmed = confirm(
                    `Your map is approximately ${sizeMB} MB — too large for a single file.\n\n` +
                    `It will be saved in ${numChunks} parts. Keep all ${numChunks} files together;\n` +
                    `you must select all of them at once when loading.\n\n` +
                    `Your work is also auto-saved locally and won't be lost if you skip this.\n\n` +
                    `Continue?`
                );
                if (!confirmed) return;

                let sentParts = 0;
                const failedParts = [];

                for (let i = 0; i < numChunks; i++) {
                    const chunkEntries = chunks[i];
                    const chunkObj = {
                        version:    APP_VERSION,
                        saveType:   'chunked',
                        part:       i + 1,
                        totalParts: numChunks,
                        gridWidth,
                        gridHeight,
                        hexStates:  chunkEntries   // array of [hexId, state] pairs
                    };
                    // Everything except the hexes travels with Part 1 only - taken
                    // from stateObj itself, so Part 1 cannot fall behind the single
                    // file again. A hand-kept field list here silently dropped sector
                    // names and route slots from every chunked save (v0.18.1.4).
                    if (i === 0) {
                        const { hexStates: _hexes, ...mapLevel } = stateObj;
                        Object.assign(chunkObj, mapLevel);
                    }

                    const ok = triggerDownload(
                        JSON.stringify(chunkObj),
                        `traveller_map_Part${i + 1}of${numChunks}.json`
                    );
                    if (ok) sentParts++; else failedParts.push(i + 1);

                    // Brief pause so the browser doesn't suppress sequential downloads
                    if (i < numChunks - 1) await new Promise(r => setTimeout(r, 400));
                }

                // Report what actually happened. Every part is required to reload,
                // so a silently dropped chunk would otherwise surface only on a
                // failed load, long after the in-browser copy might be gone.
                if (failedParts.length > 0) {
                    console.error('[Save] Chunk write failed for parts:', failedParts);
                    alert(
                        `Save incomplete — ${failedParts.length} of ${numChunks} parts could not be written ` +
                        `(part${failedParts.length > 1 ? 's' : ''} ${failedParts.join(', ')}).\n\n` +
                        `All ${numChunks} parts are required to reload this map, so this save cannot be used ` +
                        `as-is. Please try saving again.`
                    );
                } else if (typeof showToast === 'function') {
                    showToast(
                        `Sent ${sentParts} parts to your browser. Confirm all ${sentParts} files are present ` +
                        `in your downloads — every part is required to reload this map.`,
                        8000
                    );
                }
            }
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.error("Save failed:", err);
                alert("Failed to save file. Check console for details.");
            }
        }
    });

    // -----------------------------------------------------------------------
    // LOAD
    // -----------------------------------------------------------------------
    document.getElementById('file-load-map').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files);
        e.target.value = ''; // reset so the same file can be reloaded
        if (files.length === 0) return;

        try {
            if (files.length === 1) {
                // --- Single file selected ---
                const text = await readFileAsText(files[0]);
                const data = JSON.parse(text);

                if (data.saveType === 'chunked' && data.totalParts > 1) {
                    alert(
                        `This is Part ${data.part} of ${data.totalParts} of a chunked save.\n\n` +
                        `Please select all ${data.totalParts} parts at once to load your map.`
                    );
                    return;
                }

                applyLoadedMapData(data);

            } else {
                // --- Multiple files selected — must be a chunked save ---
                const parts = [];
                for (const file of files) {
                    const text = await readFileAsText(file);
                    const data = JSON.parse(text);
                    if (!data.saveType || data.saveType !== 'chunked') {
                        alert('One or more selected files is not a chunked save part. Please select only the parts of a single chunked save.');
                        return;
                    }
                    parts.push(data);
                }

                // Sort by part number
                parts.sort((a, b) => a.part - b.part);

                const totalParts = parts[0].totalParts;

                // Validate correct number of parts
                if (parts.length !== totalParts) {
                    alert(`This save has ${totalParts} parts but ${parts.length} were selected. Please select all ${totalParts} parts together.`);
                    return;
                }

                // Validate no gaps (e.g. parts 1, 2, 4 with 3 missing)
                for (let i = 0; i < parts.length; i++) {
                    if (parts[i].part !== i + 1) {
                        alert(`Part ${i + 1} of ${totalParts} is missing. Please select all parts together.`);
                        return;
                    }
                }

                // Merge all hexStates chunks into a single object
                const mergedHexStates = {};
                for (const part of parts) {
                    if (Array.isArray(part.hexStates)) {
                        for (const [hexId, state] of part.hexStates) {
                            mergedHexStates[hexId] = state;
                        }
                    }
                }

                // Build a unified data object from EVERYTHING in Part 1 except the
                // chunk bookkeeping. A hand-kept field list here dropped borders and
                // regions that Part 1 did carry (v0.18.1.4). Whatever an older Part 1
                // lacks is left absent, and applyLoadedMapData defaults it exactly
                // as it does for a single file.
                const { saveType: _st, part: _p, totalParts: _tp, hexStates: _hs, ...mapLevel } = parts[0];
                const merged = {
                    ...mapLevel,
                    routes:     mapLevel.routes     || [],
                    rules:      mapLevel.rules      || [],
                    aesthetics: mapLevel.aesthetics || {},
                    settings:   mapLevel.settings   || {},
                    hexStates:  mergedHexStates
                };

                applyLoadedMapData(merged);
                if (typeof showToast === 'function') {
                    showToast(`Loaded ${parts.length}-part save successfully.`, 3000);
                }
            }
        } catch (err) {
            alert(`Error loading map file: ${err.message}`);
            console.error("Load error:", err);
        }
    });

    const btnSolo6 = document.getElementById('btn-load-solo6');
    if (btnSolo6) {
        btnSolo6.addEventListener('click', () => {
            if (!window.SOLO_6_DATA) {
                alert("Solo 6 sector data not found. Run convert_solo6.ps1 to generate js/solo_6_data.js.");
                return;
            }
            // Loading the preset replaces the whole map, exactly like Load Map JSON,
            // so it asks first in the same way Clear Canvas does.
            const confirmed = confirm(
                'Load Sector Solo 6 will replace your current map — all hex data, routes,\n' +
                'borders, and regions — with the Solo 6 sample sector.\n\n' +
                'Save your map first (Settings → Map Files → Save Map JSON) if you want to keep it.\n\n' +
                'Continue?'
            );
            if (!confirmed) return;
            applyLoadedMapData(window.SOLO_6_DATA);
        });
    }

    const btnClear = document.getElementById('btn-clear-canvas');
    if (btnClear) btnClear.addEventListener('click', clearCanvas);
}

/**
 * Wipes all map data and resets the canvas to the default 7×5 grid.
 * Clears IndexedDB so the next startup starts fresh.
 * Triggered by the Settings button or Ctrl+Delete.
 */
async function clearCanvas() {
    const confirmed = confirm(
        'Clear Canvas will erase all hex data, routes, borders, and auto-saved progress.\n\n' +
        'The canvas will reset to the default 7×5 grid.\n\n' +
        'This cannot be undone. Continue?'
    );
    if (!confirmed) return;

    // Leave the orrery/System Viewer (and anything stacked on top of it — Surface/Approach
    // Viewer) if open — otherwise its now-stale system (from a hex that no longer exists
    // post-wipe) stays on screen, making it look like Clear Canvas did nothing. Closed
    // innermost-first since each viewer's own close() may assume the one above it is gone.
    if (typeof ApproachViewer !== 'undefined' && ApproachViewer.isOpen()) ApproachViewer.close();
    if (typeof SystemViewer   !== 'undefined' && SystemViewer.isOpen())   SystemViewer.close();

    // Wipe IndexedDB so the next startup doesn't reload old data
    if (window.dbManager) await window.dbManager.clearDB();

    // Reset grid dimensions to default
    gridWidth  = 7;
    gridHeight = 5;

    // Clear all in-memory state
    hexStates.clear();
    window.sectorNames        = {};
    window.subsectorNames     = {};
    window.placeCategories    = [];
    window.sectorRoutes      = [];
    window.routeDefinitions  = (typeof getDefaultRouteDefinitions === 'function') ? getDefaultRouteDefinitions() : [];
    window.undoStack         = [];
    window.redoStack         = [];
    selectedHexes.clear();

    // Reset all border/region state to defaults
    window.hexBorderAssignments = new Map();
    window.borderPaths          = new Map();
    window.regionPaths          = new Map();
    window.borderDefinitions    = (typeof getDefaultBorderDefinitions === 'function') ? getDefaultBorderDefinitions() : [];
    window.regionDefinitions    = (typeof getDefaultRegionDefinitions === 'function') ? getDefaultRegionDefinitions() : [];
    if (typeof window.renderBorderWindow === 'function') window.renderBorderWindow();
    if (typeof window.renderRegionWindow === 'function') window.renderRegionWindow();
    if (typeof window.invalidateMapLabelCaches === 'function') window.invalidateMapLabelCaches();

    // Re-centre camera on the fresh 7×5 canvas
    centerCameraOnGrid();

    if (typeof draw === 'function') requestAnimationFrame(draw);
    if (typeof showToast === 'function') showToast('Canvas cleared. Ready for a new map.', 3000);
}

/**
 * Migrates a hexStates object and routes array from the legacy letter-based
 * sector ID scheme to the current numeric scheme.
 * Legacy scheme: A=1, B=2 ... Z=26, AA=27, BB=28 ... on a fixed 7×5 grid.
 * Returns { hexStates, routes } with numeric IDs.
 */
function migrateLegacyIds(legacyHexStates, legacyRoutes) {
    const migrateHexId = (hexId) => {
        if (!hexId) return hexId;
        const parts = hexId.split('-');
        if (parts.length < 3) return hexId;
        if (isNaN(parseInt(parts[0], 10))) {
            const sectorNum = legacySectorLetterToIndex(parts[0]) + 1;
            return `${sectorNum}-${parts[1]}-${parts[2]}`;
        }
        return hexId;
    };

    const migratedHexStates = {};
    for (const key in legacyHexStates) {
        migratedHexStates[migrateHexId(key)] = legacyHexStates[key];
    }

    const migratedRoutes = (legacyRoutes || []).map(route => ({
        ...route,
        startId: migrateHexId(route.startId),
        endId:   migrateHexId(route.endId)
    }));

    return { hexStates: migratedHexStates, routes: migratedRoutes };
}

/**
 * Migrates a segments array that predates routeDefinitions (v0.9.x and earlier).
 * - Xboat → routeId 1, Trade → routeId 2, Secondary → routeId 3
 * - Each unique Filter groupId → routeId 4, 5, ... with a definition built from the segment data
 * Returns { routeDefinitions, routes } with routeId stamped on every segment.
 */
function migrateToRouteDefinitions(segments) {
    const defs = (typeof getDefaultRouteDefinitions === 'function')
        ? getDefaultRouteDefinitions()
        : [
            { id: 1, name: "XBoat Route",     color: "#00ff00", shortcut: "g", visible: true, automationRef: null },
            { id: 2, name: "Trading Route",   color: "#ff0000", shortcut: "r", visible: true, automationRef: null },
            { id: 3, name: "Secondary Route", color: "#ffff00", shortcut: "y", visible: true, automationRef: null }
          ];

    const groupIdToRouteId = {};
    let nextId = 4;

    const migratedSegments = (segments || []).map(seg => {
        let routeId;
        if (seg.type === 'Xboat')     routeId = 1;
        else if (seg.type === 'Trade')     routeId = 2;
        else if (seg.type === 'Secondary') routeId = 3;
        else if (seg.type === 'Filter') {
            const gid = seg.groupId || '_ungrouped';
            if (groupIdToRouteId[gid] === undefined) {
                groupIdToRouteId[gid] = nextId;
                defs.push({
                    id: nextId,
                    name: seg.name || gid,
                    color: seg.color || '#ffffff',
                    shortcut: null,
                    visible: true,
                    automationRef: null,
                    groupId: gid
                });
                nextId++;
            }
            routeId = groupIdToRouteId[gid];
        } else {
            routeId = 1;
        }
        return { ...seg, routeId };
    });

    return { routeDefinitions: defs, routes: migratedSegments };
}

function applyLoadedSettings(settings) {
    const s = settings || {};

    // --- Display toggles ---
    const borderFillEnabled = s.borderFillEnabled ?? false;
    window.borderFillEnabled = borderFillEnabled;
    const borderFillEl = document.getElementById('toggle-border-fill');
    if (borderFillEl) borderFillEl.checked = borderFillEnabled;
    safeLocalStorageSet('traveller_border_fill', String(borderFillEnabled));

    const borderNamesEnabled = s.borderNamesEnabled ?? false;
    window.borderNamesEnabled = borderNamesEnabled;
    const borderNamesEl = document.getElementById('toggle-border-names');
    if (borderNamesEl) borderNamesEl.checked = borderNamesEnabled;
    safeLocalStorageSet('traveller_border_names', String(borderNamesEnabled));

    const regionNamesEnabled = s.regionNamesEnabled ?? false;
    window.regionNamesEnabled = regionNamesEnabled;
    const regionNamesEl = document.getElementById('toggle-region-names');
    if (regionNamesEl) regionNamesEl.checked = regionNamesEnabled;
    safeLocalStorageSet('traveller_region_names', String(regionNamesEnabled));

    // Missing key = ON, for saves made before v0.18.3 (Sean, 2026-11-14) --
    // unlike terrainClimateCodes below. Only an explicit saved false turns it off.
    const ringedGG = s.ringedGasGiantSatellites !== false;
    window.ringedGasGiantSatellites = ringedGG;
    const ringedGGEl = document.getElementById('toggle-ringed-gg');
    if (ringedGGEl) ringedGGEl.checked = ringedGG;
    safeLocalStorageSet('traveller_ringed_gg_satellites', String(ringedGG));

    // Map legend (v0.18.3): only an explicit saved true turns it on, so maps
    // saved before it existed open without one.
    if (typeof window.setMapLegendEnabled === 'function') {
        window.setMapLegendEnabled(s.mapLegendEnabled === true);
    } else {
        window.mapLegendEnabled = s.mapLegendEnabled === true;
    }

    const rttShowIndustry = s.rttShowIndustry ?? false;
    window.rttShowIndustry = rttShowIndustry;
    const rttIndustryEl = document.getElementById('toggle-rtt-industry');
    if (rttIndustryEl) rttIndustryEl.checked = rttShowIndustry;
    safeLocalStorageSet('traveller_rtt_show_industry', String(rttShowIndustry));

    const borderMinSystems = s.borderMinSystems ?? 20;
    window.borderMinSystems = borderMinSystems;
    const borderMinEl = document.getElementById('input-border-min-systems');
    if (borderMinEl) borderMinEl.value = borderMinSystems;
    safeLocalStorageSet('traveller_border_min_systems', String(borderMinSystems));

    // --- Planet rendering ---
    // No localStorage mirror for this one, unlike its neighbours: the terrain
    // model is a property of the MAP -- a single value governing every sector
    // in the file -- not a user preference, so a stale browser value must never
    // override what the loaded file says.
    //
    // THIS FALLBACK IS 1 AND MUST STAY 1, even though a new map now starts
    // on 3 (see TERRAIN_MODEL_DEFAULT in ui_menus.js). A file with no
    // terrainFieldVersion key was written before the flag existed, so its
    // worlds were drawn on the Classic field. World images are recomputed from
    // the seed rather than stored, so raising this to 2 would silently redraw
    // every world in every map saved before v0.18 -- the exact outcome the
    // version flag exists to prevent.
    window.terrainFieldVersion = s.terrainFieldVersion ?? 1;
    // Show the file's look on the World Look picker without the "look
    // changed" toast a change event would raise -- nothing changed, a file was
    // opened.
    if (typeof window.syncTerrainModelControl === 'function') {
        window.syncTerrainModelControl({ loaded: true });
    }

    // THIS FALLBACK IS false AND MUST STAY false, even though a new map starts
    // ON (CLIMATE_CODES_DEFAULT in ui_menus.js). A file with no
    // terrainClimateCodes key was drawn without climate codes; loading it as on
    // would silently redraw its T5 Fr/Tu/Co/Tr/Ho worlds (Sean, 2026-11-09).
    window.terrainClimateCodes = s.terrainClimateCodes === true;
    if (typeof window.syncClimateCodeControl === 'function') {
        window.syncClimateCodeControl();
    }

    const continentDef = s.planetContinentalDefinition ?? 0.55;
    window.planetContinentalDefinition = continentDef;
    const continentDefEl = document.getElementById('input-continent-def');
    if (continentDefEl) continentDefEl.value = continentDef;
    const continentDefVal = document.getElementById('continent-def-val');
    if (continentDefVal) continentDefVal.textContent = continentDef.toFixed(2);
    safeLocalStorageSet('traveller_planet_continent_def', String(continentDef));

    const coastlineComp = s.planetCoastlineComplexity ?? 0.45;
    window.planetCoastlineComplexity = coastlineComp;
    const coastlineCompEl = document.getElementById('input-coastline-comp');
    if (coastlineCompEl) coastlineCompEl.value = coastlineComp;
    const coastlineCompVal = document.getElementById('coastline-comp-val');
    if (coastlineCompVal) coastlineCompVal.textContent = coastlineComp.toFixed(2);
    safeLocalStorageSet('traveller_planet_coastline_comp', String(coastlineComp));

    // --- Generation settings ---
    const popMax = s.generationPopMax ?? 20;
    window.generationPopMax = popMax;
    const popMaxEl = document.getElementById('input-pop-max');
    if (popMaxEl) popMaxEl.value = popMax;
    safeLocalStorageSet('traveller_gen_pop_max', String(popMax));

    const popMod = s.generationPopMod ?? 0;
    window.generationPopMod = popMod;
    const popModEl = document.getElementById('input-pop-mod');
    if (popModEl) popModEl.value = popMod;
    safeLocalStorageSet('traveller_gen_pop_mod', String(popMod));

    const tlMax = s.generationTlMax ?? 20;
    window.generationTlMax = tlMax;
    const tlMaxEl = document.getElementById('input-tl-max');
    if (tlMaxEl) tlMaxEl.value = tlMax;
    safeLocalStorageSet('traveller_gen_tl_max', String(tlMax));

    const tlMod = s.generationTlMod ?? 0;
    window.generationTlMod = tlMod;
    const tlModEl = document.getElementById('input-tl-mod');
    if (tlModEl) tlModEl.value = tlMod;
    safeLocalStorageSet('traveller_gen_tl_mod', String(tlMod));

    const useRealisticStellar = s.generationUseRealisticStellar ?? false;
    window.generationUseRealisticStellar = useRealisticStellar;
    const realisticStellarEl = document.getElementById('input-use-realistic-stellar');
    if (realisticStellarEl) realisticStellarEl.checked = useRealisticStellar;
    safeLocalStorageSet('traveller_gen_use_realistic_stellar', String(useRealisticStellar));

    const useTlFloor = s.generationUseTlFloor ?? false;
    window.generationUseTlFloor = useTlFloor;
    const tlFloorEl = document.getElementById('input-use-tl-floor');
    if (tlFloorEl) tlFloorEl.checked = useTlFloor;
    safeLocalStorageSet('traveller_gen_use_tl_floor', String(useTlFloor));

    const rttSettlement = s.generationRttSettlement ?? 2;
    window.generationRttSettlement = rttSettlement;
    const rttSettlementEl = document.getElementById('input-rtt-settlement');
    if (rttSettlementEl) rttSettlementEl.value = rttSettlement;
    safeLocalStorageSet('traveller_gen_rtt_settlement', String(rttSettlement));

    const rttTL = s.generationRttTL ?? 15;
    window.generationRttTL = rttTL;
    const rttTlEl = document.getElementById('input-rtt-tl');
    if (rttTlEl) rttTlEl.value = rttTL;
    safeLocalStorageSet('traveller_gen_rtt_tl', String(rttTL));

    const starportMax = s.generationStarportMax || 'A';
    window.generationStarportMax = starportMax;
    const starportMaxEl = document.getElementById('input-starport-max');
    if (starportMaxEl) starportMaxEl.value = starportMax;
    safeLocalStorageSet('traveller_gen_starport_max', starportMax);

    const starportMod = s.generationStarportMod ?? 0;
    window.generationStarportMod = starportMod;
    const starportModEl = document.getElementById('input-starport-mod');
    if (starportModEl) starportModEl.value = starportMod;
    safeLocalStorageSet('traveller_gen_starport_mod', String(starportMod));
}

function applyLoadedMapData(parsedData) {
    // includeRouteDefinitions, because loading a map replaces window.routeDefinitions
    // wholesale from the file below. Without it Ctrl+Z restored the previous hexes
    // and segments but left the loaded file's route slots in place, so the segments
    // came back belonging to slots that were no longer theirs.
    saveHistoryState('Load Map JSON', { includeRouteDefinitions: true });
    hexStates.clear();

    // Outside the hexStates branch below: the flat legacy format carries no
    // names either, and must not inherit the previous map's.
    window.subsectorNames = normalizeSubsectorNames(parsedData.subsectorNames);
    // Same reasoning: a file without the list must not inherit the previous map's.
    window.placeCategories = normalizePlaceCategories(parsedData.placeCategories);
    // Unlike the two above, a file without a seed keeps the current one (WP11).
    applySavedMasterSeed(parsedData.masterSeed);

    if (parsedData.hexStates) {
        if (typeof tSection === 'function') tSection("JSON Import: Analyzing Map Manifest");

        // Restore grid dimensions, or detect legacy and migrate.
        if (parsedData.gridWidth && parsedData.gridHeight) {
            gridWidth  = parsedData.gridWidth;
            gridHeight = parsedData.gridHeight;
        } else {
            // Legacy file — no grid block means fixed 7×5 with letter-based IDs.
            gridWidth  = 7;
            gridHeight = 5;
            const firstKey = Object.keys(parsedData.hexStates)[0] || '';
            const firstPart = firstKey.split('-')[0] || '';
            if (isNaN(parseInt(firstPart, 10))) {
                if (typeof writeLogLine === 'function') writeLogLine('JSON Load: Legacy letter-based IDs detected — migrating to numeric scheme.');
                const migrated = migrateLegacyIds(parsedData.hexStates, parsedData.routes);
                parsedData = { ...parsedData, hexStates: migrated.hexStates, routes: migrated.routes };
                if (typeof writeLogLine === 'function') writeLogLine(`JSON Load: Migration complete — ${Object.keys(migrated.hexStates).length} hex(es) converted.`);
            }
        }

        for (const key in parsedData.hexStates) {
            hexStates.set(key, parsedData.hexStates[key]);
        }

        // Backfill beltCount/gasGiantCount for states saved before this feature existed
        if (typeof window.computeSystemCounts === 'function') {
            let backfillCount = 0;
            hexStates.forEach(state => {
                if (state.type === 'SYSTEM_PRESENT' && state.beltCount === undefined) {
                    window.computeSystemCounts(state);
                    backfillCount++;
                }
            });
            if (typeof writeLogLine === 'function' && backfillCount > 0) {
                writeLogLine(`JSON Load: Backfilled belt/GG counts for ${backfillCount} pre-update system(s).`);
            }
        }

        // Restore routes — migrate to routeDefinitions model if save predates v0.10.0
        if (parsedData.routeDefinitions && parsedData.routeDefinitions.length > 0) {
            window.routeDefinitions = parsedData.routeDefinitions;
            window.sectorRoutes     = parsedData.routes || [];
            if (typeof writeLogLine === 'function') writeLogLine(`JSON Load: Route definitions restored (${window.routeDefinitions.length} routes).`);
        } else {
            const migrated = migrateToRouteDefinitions(parsedData.routes || []);
            window.routeDefinitions = migrated.routeDefinitions;
            window.sectorRoutes     = migrated.routes;
            if (typeof writeLogLine === 'function') writeLogLine(`JSON Load: Legacy routes migrated — ${window.routeDefinitions.length} route definition(s) created.`);
        }

        window.sectorNames  = parsedData.sectorNames || {};

        // Restore border and region state
        window.borderDefinitions    = Array.isArray(parsedData.borderDefinitions) && parsedData.borderDefinitions.length > 0
            ? parsedData.borderDefinitions
            : (typeof getDefaultBorderDefinitions === 'function' ? getDefaultBorderDefinitions() : []);
        // Migrate old single-string allegiance to allegianceCodes array
        window.borderDefinitions.forEach(def => {
            if (def.allegiance && !def.allegianceCodes) def.allegianceCodes = [def.allegiance];
        });
        window.hexBorderAssignments = Array.isArray(parsedData.hexBorderAssignments)
            ? new Map(parsedData.hexBorderAssignments)
            : new Map();
        window.borderPaths          = Array.isArray(parsedData.borderPaths)
            ? new Map(parsedData.borderPaths)
            : new Map();

        // Restore region definitions, auto-creating slots for any cluster labels not yet in the list
        window.regionDefinitions = Array.isArray(parsedData.regionDefinitions) && parsedData.regionDefinitions.length > 0
            ? parsedData.regionDefinitions
            : (typeof getDefaultRegionDefinitions === 'function' ? getDefaultRegionDefinitions() : []);
        // Ensure minimum 10 slots
        while (window.regionDefinitions.length < 10) {
            const nextId = window.regionDefinitions.length + 1;
            const CYCLE = typeof REGION_COLOR_CYCLE !== 'undefined' ? REGION_COLOR_CYCLE : [];
            window.regionDefinitions.push({
                id: nextId, name: `Region ${nextId}`,
                color: CYCLE[(nextId - 1) % CYCLE.length] || '#888888', visible: true,
            });
        }
        // Auto-create slots for cluster labels not yet covered (legacy/imported data)
        const knownRegionNames = new Set(window.regionDefinitions.map(d => d.name));
        const usedClusterNames = new Set();
        hexStates.forEach(state => { if (state.cluster && state.cluster !== '----') usedClusterNames.add(state.cluster); });
        usedClusterNames.forEach(label => {
            if (knownRegionNames.has(label)) return;
            knownRegionNames.add(label);
            const CYCLE = typeof REGION_COLOR_CYCLE !== 'undefined' ? REGION_COLOR_CYCLE : [];
            // Claim a free default-named slot (no hex assignments)
            const free = window.regionDefinitions.find(d => /^Region \d+$/.test(d.name) && !usedClusterNames.has(d.name));
            if (free) {
                free.name = label;
            } else {
                const nextId = Math.max(...window.regionDefinitions.map(d => d.id)) + 1;
                window.regionDefinitions.push({ id: nextId, name: label, color: CYCLE[(nextId - 1) % CYCLE.length] || '#888888', visible: true });
            }
        });

        window.regionPaths          = Array.isArray(parsedData.regionPaths)
            ? new Map(parsedData.regionPaths)
            : new Map();

        if (typeof window.renderBorderWindow === 'function') window.renderBorderWindow();
        if (typeof window.renderRegionWindow === 'function') window.renderRegionWindow();
        if (typeof writeLogLine === 'function') writeLogLine(`JSON Load: Border definitions (${window.borderDefinitions.length}), border assignments (${window.hexBorderAssignments.size}), region definitions (${window.regionDefinitions.length}) restored.`);

        // Priority Rule Capture: Use aesthetics.activeRules if available, else fallback to legacy field
        window.activeFilterRules = parsedData.rules || [];
        if (parsedData.aesthetics && parsedData.aesthetics.activeRules) {
            window.activeFilterRules = parsedData.aesthetics.activeRules;
        }

        // Restore Global Default Appearance
        if (parsedData.aesthetics && parsedData.aesthetics.defaultColor) {
            const defaultColor = parsedData.aesthetics.defaultColor;
            const defaultInput = document.getElementById('default-dot-color');
            if (defaultInput) {
                defaultInput.value = defaultColor;
                if (typeof tResult === 'function') tResult("Restored Global Default Color", defaultColor);
            }
        }

        if (typeof tResult === 'function') {
            tResult("Hexes Loaded", hexStates.size);
            tResult("Routes Loaded", window.sectorRoutes.length);
            tResult("Rules Restored", window.activeFilterRules.length);
        }

        // Re-sync UI and redraw map based on loaded rules
        if (typeof window.renderRulesLedger === 'function') window.renderRulesLedger();
        if (typeof window.reapplyAllRules === 'function') window.reapplyAllRules();
        if (typeof window.applyActiveFilters === 'function') window.applyActiveFilters();
    } else {
        // Fallback for old format
        if (typeof writeLogLine === 'function') writeLogLine("Importing legacy map format (flat state)...");
        for (const key in parsedData) {
            hexStates.set(key, parsedData[key]);
        }

        // Backfill beltCount/gasGiantCount for states saved before this feature existed
        if (typeof window.computeSystemCounts === 'function') {
            let backfillCount = 0;
            hexStates.forEach(state => {
                if (state.type === 'SYSTEM_PRESENT' && state.beltCount === undefined) {
                    window.computeSystemCounts(state);
                    backfillCount++;
                }
            });
            if (typeof writeLogLine === 'function' && backfillCount > 0) {
                writeLogLine(`JSON Load (legacy): Backfilled belt/GG counts for ${backfillCount} pre-update system(s).`);
            }
        }
    }

    // Pins are retired (v0.20.0): an older file's pins become places here.
    // terrainPins itself is left on each hex state (CLAUDE.md rule 6). The
    // syncAllHexes() below writes the converted states to the autosave.
    if (window.WorldPlaces && typeof WorldPlaces.convertAllPins === 'function') {
        const conv = WorldPlaces.convertAllPins();
        if (conv.length && typeof writeLogLine === 'function') {
            writeLogLine(`JSON Load: Converted pinned sites to places in ${conv.length} hex(es).`);
        }
    }

    applyLoadedSettings(parsedData.settings);
    if (typeof window.invalidateMapLabelCaches === 'function') window.invalidateMapLabelCaches();

    selectedHexes.clear();
    document.getElementById('context-menu').classList.remove('visible');
    requestAnimationFrame(draw);

    if (typeof showToast === 'function') showToast("Map loaded successfully!", 2000);

    // Sync the freshly loaded state to IndexedDB, replacing whatever was there.
    if (window.dbManager) {
        window.dbManager.syncAllHexes();
        window.dbManager.saveRoutes();
        window.dbManager.saveGridDimensions();
        // Without these a refresh restored the PREVIOUS map's names (v0.18.1.4).
        window.dbManager.saveSectorNames();
        window.dbManager.saveSubsectorNames();
        window.dbManager.savePlaceCategories?.();
        window.dbManager.saveMasterSeed?.();
        window.dbManager.saveBorderDefinitions?.();
        window.dbManager.saveBorderAssignments?.();
        window.dbManager.saveBorderPaths?.();
        window.dbManager.saveRegionDefinitions?.();
        window.dbManager.saveRegionPaths?.();
    }
}

// ============================================================================
// SECTOR EXPORT PICKER
// ============================================================================

function getAvailableSectors() {
    const sectors = new Map();
    hexStates.forEach((state, hexId) => {
        // HexId format: {SectorID}-{SubsectorID}-{Location}
        const parts = hexId.split('-');
        if (parts.length >= 1) {
            const sectorID = parts[0];
            const currentCount = sectors.get(sectorID) || 0;
            sectors.set(sectorID, currentCount + 1);
        }
    });

    const result = [];
    sectors.forEach((count, id) => {
        result.push({ id, name: `Sector ${id}`, count });
    });
    return result;
}

function setupSectorPicker() {
    const openBtn     = document.getElementById('btn-open-sector-export');
    const xmlBtn      = document.getElementById('btn-export-xml-metadata');
    const closeBtn    = document.getElementById('btn-close-sector-picker');
    const modal       = document.getElementById('sector-picker-modal');
    const listContainer = document.getElementById('sector-list');

    function openPicker(mode) {
        modal.dataset.exportMode = mode;
        const sectors = getAvailableSectors();
        listContainer.innerHTML = '';

        if (sectors.length === 0) {
            listContainer.innerHTML = '<p style="color: #666; grid-column: 1/-1;">No sectors discovered in memory. Populate some hexes first!</p>';
        } else {
            sectors.forEach(s => {
                const displayName = (window.sectorNames && window.sectorNames[parseInt(s.id)]) || s.name;
                const tile = document.createElement('div');
                tile.className = 'sector-tile';
                tile.innerHTML = `
                    <strong>${displayName}</strong>
                    <span>${s.count} Data Points</span>
                `;
                tile.onclick = () => {
                    if (modal.dataset.exportMode === 'xml') {
                        exportMetadataXml(s.id);
                    } else {
                        generateT5TabData(s.id);
                        exportMetadataXml(s.id);
                        showToast(`Exported ${displayName} Data and Routes`, 2000);
                    }
                    modal.style.display = 'none';
                };
                listContainer.appendChild(tile);
            });
        }
        modal.style.display = 'flex';
    }

    if (openBtn)  openBtn.addEventListener('click',  () => openPicker('full'));
    if (xmlBtn)   xmlBtn.addEventListener('click',   () => openPicker('xml'));
    if (closeBtn) closeBtn.addEventListener('click', () => { modal.style.display = 'none'; });
}

// ============================================================================
// WIKI EXPORT (Obsidian Markdown / HTML website)
// ============================================================================
// One modal serves both formats (D6 in directives/html_extract_manifest.md) —
// every option applies to both except the subfolder checkbox, and Release 2's
// fog-of-war controls will apply to both too. The element ids keep their historic
// `obs-` / `btn-export-obsidian` prefix so this stays a small diff; only the
// user-visible labels say "Wiki".

function setupObsidianExport() {
    const openBtn      = document.getElementById('btn-export-obsidian');
    const modal        = document.getElementById('obsidian-export-modal');
    const cancelBtn    = document.getElementById('obs-cancel-btn');
    const exportBtn    = document.getElementById('obs-export-btn');
    const formatSel    = document.getElementById('obs-format');
    const formatHint   = document.getElementById('obs-format-hint');
    const sectorSel    = document.getElementById('obs-sector-select');
    const subsectorSel = document.getElementById('obs-subsector-select');
    const incImages          = document.getElementById('obs-include-images');
    const projectionRow      = document.getElementById('obs-image-projection-row');
    const projectionSel      = document.getElementById('obs-image-projection');
    const skipAirlessRow     = document.getElementById('obs-skip-airless-row');
    const skipAirlessChk     = document.getElementById('obs-skip-airless');
    const systemImagesSel    = document.getElementById('obs-system-images');
    const versionSel    = document.getElementById('obs-version');
    const versionHint   = document.getElementById('obs-version-hint');
    const versionWarn   = document.getElementById('obs-version-warning');
    const useSubfoldersChk   = document.getElementById('obs-use-subfolders');
    const useSubfoldersRow   = document.getElementById('obs-use-subfolders-row');
    const progressRow     = document.getElementById('obs-progress-row');
    const progressBar  = document.getElementById('obs-progress-bar');
    const progressTxt  = document.getElementById('obs-progress-text');

    if (!openBtn) return;

    const _format = () => (formatSel && formatSel.value) || 'obsidian';

    // The subfolder choice is Obsidian-only. HTML must always use subfolders,
    // because its relative hrefs/srcs are computed against that folder layout —
    // see section 2.1 of the manifest. Hide the control rather than leaving a
    // checkbox that silently does nothing.
    function _applyFormat() {
        const html = _format() === 'html';
        if (useSubfoldersRow) useSubfoldersRow.style.display = html ? 'none' : 'flex';
        const player = _isPlayerVersion();
        if (exportBtn) exportBtn.textContent =
            (html ? 'Export HTML ZIP' : 'Export ZIP') + (player ? ' (Players)' : '');
        if (formatHint) {
            formatHint.textContent = html
                ? 'A browsable website — one page per system. Extract every subsector of a sector into the same folder.'
                : 'One Markdown file per star, world and moon, for an Obsidian vault.';
        }
    }

    // Release 2. The players' version applies to BOTH formats — the disclosure
    // filter lives in export_core, so the Obsidian wiki gets it for free.
    function _isPlayerVersion() {
        return !!(versionSel && versionSel.value === 'player');
    }

    function _applyVersion() {
        const player = _isPlayerVersion();
        if (versionWarn) versionWarn.style.display = player ? 'block' : 'none';
        if (versionHint) {
            versionHint.textContent = player
                ? 'Filtered to each system’s disclosure level (right-click → ASSIGN → Assign Player Disclosure). Referee notes are never included.'
                : 'The full export. Nothing is withheld.';
        }
        _applyFormat();   // the export button label depends on both
    }

    function _updateExportBtn() {
        const ready = !!(sectorSel.value && subsectorSel.value);
        if (exportBtn) exportBtn.disabled = !ready;
    }

    sectorSel.addEventListener('change', () => {
        const sectorNum = parseInt(sectorSel.value);
        subsectorSel.innerHTML = '<option value="">— choose subsector —</option>';
        subsectorSel.disabled  = true;

        if (!sectorNum) { _updateExportBtn(); return; }

        const subs = new Set();
        hexStates.forEach((state, hexId) => {
            const parts = hexId.split('-');
            if (parseInt(parts[0]) === sectorNum && state && state.type !== 'EMPTY') {
                subs.add(parts[1]);
            }
        });

        [...subs].sort().forEach(sub => {
            const opt = document.createElement('option');
            opt.value       = sub;
            opt.textContent = `Subsector ${sub}`;
            subsectorSel.appendChild(opt);
        });

        subsectorSel.disabled = subs.size === 0;
        _updateExportBtn();
    });

    subsectorSel.addEventListener('change', _updateExportBtn);
    if (formatSel)  formatSel.addEventListener('change', _applyFormat);
    if (versionSel) versionSel.addEventListener('change', _applyVersion);

    incImages.addEventListener('change', () => {
        if (skipAirlessRow) skipAirlessRow.style.display = incImages.checked ? 'flex' : 'none';
        if (projectionRow)  projectionRow.style.display  = incImages.checked ? 'block' : 'none';
    });

    openBtn.addEventListener('click', () => {
        const sectors = getAvailableSectors();
        sectorSel.innerHTML = '<option value="">— choose sector —</option>';
        sectors.forEach(s => {
            const opt       = document.createElement('option');
            opt.value       = s.id;
            const name      = (window.sectorNames && window.sectorNames[parseInt(s.id)]) || s.name;
            opt.textContent = `${name} (${s.count} data points)`;
            sectorSel.appendChild(opt);
        });

        subsectorSel.innerHTML    = '<option value="">— choose sector first —</option>';
        subsectorSel.disabled     = true;
        progressRow.style.display = 'none';
        progressBar.style.width   = '0%';
        progressTxt.textContent   = '';
        if (exportBtn) exportBtn.disabled    = true;
        if (cancelBtn) cancelBtn.textContent = 'Cancel';
        if (cancelBtn) cancelBtn.disabled    = false;
        _applyVersion();   // also calls _applyFormat()

        modal.style.display = 'flex';
    });

    cancelBtn.addEventListener('click', () => { modal.style.display = 'none'; });

    exportBtn.addEventListener('click', async () => {
        const sectorNum     = parseInt(sectorSel.value);
        const subsectorChar = subsectorSel.value;
        const includeImages       = !!(incImages       && incImages.checked);
        const imageProjection     = (projectionSel && projectionSel.value) || 'globe';
        const skipAirless         = includeImages && !!(skipAirlessChk  && skipAirlessChk.checked);
        // 'sheet' | 'orrery' | 'both' | 'none' — see ExportCore.renderSystemImages.
        const systemImages        = (systemImagesSel && systemImagesSel.value) || 'sheet';
        const useSubfolders       = !!(useSubfoldersChk && useSubfoldersChk.checked);
        const playerVersion       = _isPlayerVersion();

        exportBtn.disabled        = true;
        cancelBtn.disabled        = true;
        progressRow.style.display = 'block';
        progressBar.style.width   = '0%';
        progressTxt.textContent   = 'Starting export…';

        const html = _format() === 'html';
        const exporter = html ? window.HtmlExporter : window.ObsidianExporter;

        if (!exporter) {
            progressTxt.textContent = `Error: ${html ? 'HtmlExporter' : 'ObsidianExporter'} not loaded.`;
            cancelBtn.disabled = false;
            exportBtn.disabled = false;
            return;
        }

        try {
            await exporter.startExport(sectorNum, subsectorChar, {
                includeImages,
                imageProjection,
                skipAirless,
                systemImages,
                // HTML ignores this and always uses subfolders; passing true keeps the
                // option object identical between the two so a future third format,
                // and Release 2's disclosure options, only have to be added once.
                useSubfolders: html ? true : useSubfolders,
                // Release 2. Both exporters honour this; when false they take
                // the identity path and produce byte-identical GM output.
                playerVersion,
                onProgress: (done, total, msg) => {
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                    progressBar.style.width = `${pct}%`;
                    progressTxt.textContent = msg || `${done} / ${total}`;
                },
                onDone: (fileCount) => {
                    progressBar.style.width = '100%';
                    const base = html
                        ? `Done — ${fileCount} files. Extract into your sector folder.`
                        : `Done — ${fileCount} files exported.`;
                    // Say plainly which version was written. The two ZIPs are
                    // easy to mix up, and sharing the wrong one is unrecoverable.
                    progressTxt.textContent = playerVersion
                        ? `${base} PLAYERS' VERSION.`
                        : base;
                    cancelBtn.disabled      = false;
                    cancelBtn.textContent   = 'Close';
                },
                onError: (msg) => {
                    progressTxt.textContent = `Error: ${msg}`;
                    cancelBtn.disabled      = false;
                    exportBtn.disabled      = false;
                },
            });
        } catch (e) {
            progressTxt.textContent = `Error: ${e.message}`;
            cancelBtn.disabled      = false;
            exportBtn.disabled      = false;
        }
    });
}

/**
 * Converts a list of local XXYY hex codes (interior of a border/region) into one or more
 * MSEC-format perimeter waypoint strings suitable for TravellerMap <Border>/<Region> elements.
 * Returns an array — one string per connected component — so callers emit one element each.
 *
 * Algorithm: flood-fill to find connected components, then for each component trace the
 * clockwise boundary starting from the topmost (min-r) hex in the leftmost (min-q) column
 * using a right-hand-rule walk on the flat-top odd-column-offset hex grid.
 */
function computeMsecPath(localXxyyCodes, sectorNum) {
    if (!localXxyyCodes || localXxyyCodes.length === 0) return [];

    const sX = (sectorNum - 1) % gridWidth;
    const sY = Math.floor((sectorNum - 1) / gridWidth);

    function toGlobal(code) {
        const v = parseInt(code, 10);
        return { q: sX * 32 + Math.floor(v / 100) - 1, r: sY * 40 + (v % 100) - 1 };
    }
    function toXxyy(q, r) {
        const col = q - sX * 32 + 1;
        const row = r - sY * 40 + 1;
        return String(col).padStart(2, '0') + String(row).padStart(2, '0');
    }
    // 6 neighbours in directions 0-5 (flat-top, odd-column-shifted-down offset grid)
    // Clockwise visual order: N(4) → NE(5) → SE(0) → S(1) → SW(2) → NW(3)
    function nbrs(q, r) {
        const p = q & 1;
        return [
            [q + 1, r + (p ? 1 : 0)],   // 0 SE/E
            [q,     r + 1],              // 1 S
            [q - 1, r + (p ? 1 : 0)],   // 2 SW/W
            [q - 1, r + (p ? 0 : -1)],  // 3 NW
            [q,     r - 1],              // 4 N
            [q + 1, r + (p ? 0 : -1)],  // 5 NE
        ];
    }

    // Build global coord set (deduplicated)
    const coordSet = new Set();
    const allCoords = [];
    localXxyyCodes.forEach(code => {
        if (!code || code.length !== 4) return;
        const { q, r } = toGlobal(code);
        const key = `${q},${r}`;
        if (!coordSet.has(key)) { coordSet.add(key); allCoords.push({ q, r }); }
    });
    if (allCoords.length === 0) return [];

    // Flood-fill to find connected components
    const visited = new Set();
    const components = [];
    allCoords.forEach(({ q, r }) => {
        const key = `${q},${r}`;
        if (visited.has(key)) return;
        const comp = [];
        const queue = [{ q, r }];
        visited.add(key);
        while (queue.length > 0) {
            const cur = queue.shift();
            comp.push(cur);
            nbrs(cur.q, cur.r).forEach(([nq, nr]) => {
                const nk = `${nq},${nr}`;
                if (coordSet.has(nk) && !visited.has(nk)) { visited.add(nk); queue.push({ q: nq, r: nr }); }
            });
        }
        components.push(comp);
    });

    const results = [];
    components.forEach(comp => {
        if (comp.length === 1) {
            results.push(toXxyy(comp[0].q, comp[0].r));
            return;
        }

        const compSet = new Set(comp.map(h => `${h.q},${h.r}`));

        // Start: topmost hex in leftmost column (min q, then min r for that q)
        let startQ = Infinity, startR = Infinity;
        comp.forEach(({ q, r }) => {
            if (q < startQ || (q === startQ && r < startR)) { startQ = q; startR = r; }
        });

        // Clockwise boundary walk (right-hand rule)
        // fromDir = direction index pointing back toward where we "came from"
        const path = [];
        let curQ = startQ, curR = startR;
        let fromDir = 4; // initially came from N (empty space above the topmost hex)
        const maxSteps = comp.length * 6 + 6;

        for (let step = 0; step < maxSteps; step++) {
            path.push(toXxyy(curQ, curR));
            let moved = false;
            const neighbours = nbrs(curQ, curR);
            for (let i = 0; i < 6; i++) {
                const tryDir = (fromDir + 1 + i) % 6;
                const [nq, nr] = neighbours[tryDir];
                if (compSet.has(`${nq},${nr}`)) {
                    fromDir = (tryDir + 3) % 6; // reverse: direction from new hex back to current
                    curQ = nq; curR = nr;
                    moved = true;
                    break;
                }
            }
            if (!moved || (curQ === startQ && curR === startR)) break;
        }

        results.push(path.join(' '));
    });

    return results;
}

/**
 * Export routes, borders, and regions for a sector as a TravellerMap metadata XML file.
 * Routes with one end in an adjacent sector carry EndOffsetX/Y attributes.
 * Borders and regions re-use the original polygon paths stored during import when
 * available; falls back to computing MSEC perimeter paths from interior hex assignments.
 */
function exportMetadataXml(sectorID) {
    const sectorNum = parseInt(sectorID, 10);
    const sectorX   = (sectorNum - 1) % gridWidth;
    const sectorY   = Math.floor((sectorNum - 1) / gridWidth);
    const secPrefix = sectorNum + '-';

    // ── Routes ────────────────────────────────────────────────────────────────
    const routeLines = [];
    const defs   = window.routeDefinitions || [];
    const defMap = new Map(defs.map(d => [d.id, d]));

    (window.sectorRoutes || []).forEach(route => {
        const sParts    = route.startId.split('-');
        const eParts    = route.endId.split('-');
        const startSlot = parseInt(sParts[0], 10);
        const endSlot   = parseInt(eParts[0], 10);
        if (startSlot !== sectorNum && endSlot !== sectorNum) return;

        const startHex = sParts[sParts.length - 1];
        const endHex   = eParts[eParts.length - 1];
        const def      = defMap.get(route.routeId);
        const color    = def ? def.color : '#ffffff';

        let startOffsetAttr = '';
        let endOffsetAttr   = '';
        if (startSlot !== sectorNum) {
            const offX = ((startSlot - 1) % gridWidth) - sectorX;
            const offY = Math.floor((startSlot - 1) / gridWidth) - sectorY;
            if (offX !== 0) startOffsetAttr += ` StartOffsetX="${offX}"`;
            if (offY !== 0) startOffsetAttr += ` StartOffsetY="${offY}"`;
        }
        if (endSlot !== sectorNum) {
            const offX = ((endSlot - 1) % gridWidth) - sectorX;
            const offY = Math.floor((endSlot - 1) / gridWidth) - sectorY;
            if (offX !== 0) endOffsetAttr += ` EndOffsetX="${offX}"`;
            if (offY !== 0) endOffsetAttr += ` EndOffsetY="${offY}"`;
        }
        routeLines.push(`    <Route Start="${startHex}"${startOffsetAttr} End="${endHex}"${endOffsetAttr} Color="${color}" />`);
    });

    // ── Borders ───────────────────────────────────────────────────────────────
    const borderLines      = [];
    const storedBorderPaths = window.borderPaths || new Map();
    const borderDefs       = window.borderDefinitions || [];
    const hexBorders       = window.hexBorderAssignments || new Map();

    borderDefs.forEach(def => {
        const pathEntries = storedBorderPaths.get(def.id);
        if (pathEntries && pathEntries.length > 0) {
            pathEntries.forEach(({ rawPath, labelPos, allegianceCode: pathAllegCode }) => {
                const allegCode = pathAllegCode || (def.allegianceCodes && def.allegianceCodes[0]) || def.allegiance || '';
                const allegAttr = allegCode ? ` Allegiance="${allegCode}"` : '';
                const colorAttr = def.color ? ` Color="${def.color}"` : '';
                const labelAttr = def.name ? ` Label="${def.name}"` : '';
                const lpAttr    = labelPos ? ` LabelPosition="${labelPos}"` : '';
                borderLines.push(`    <Border${allegAttr}${colorAttr}${labelAttr}${lpAttr}>${rawPath}</Border>`);
            });
        } else {
            // Fallback: compute MSEC perimeter path from assigned interior hexes
            const hexCodes = [];
            hexBorders.forEach((borderId, hexId) => {
                if (borderId !== def.id) return;
                if (!hexId.startsWith(secPrefix)) return;
                hexCodes.push(hexId.split('-').pop());
            });
            if (hexCodes.length === 0) return;
            const allegCode = (def.allegianceCodes && def.allegianceCodes[0]) || def.allegiance || '';
            const allegAttr = allegCode ? ` Allegiance="${allegCode}"` : '';
            const colorAttr = def.color ? ` Color="${def.color}"` : '';
            const labelAttr = def.name ? ` Label="${def.name}"` : '';
            const msecPaths = computeMsecPath(hexCodes, sectorNum);
            msecPaths.forEach(path => {
                borderLines.push(`    <Border${allegAttr}${colorAttr}${labelAttr}>${path}</Border>`);
            });
        }
    });

    // ── Regions ───────────────────────────────────────────────────────────────
    const regionLines       = [];
    const storedRegionPaths = window.regionPaths || new Map();

    // Build label → slot colour map from regionDefinitions (authoritative source)
    const regionSlotColorMap = new Map();
    (window.regionDefinitions || []).forEach(def => {
        if (def.name && def.color) regionSlotColorMap.set(def.name, def.color);
    });

    // Group hex IDs by cluster label for this sector
    const labelToHexes = new Map();
    hexStates.forEach((state, hexId) => {
        if (!hexId.startsWith(secPrefix)) return;
        const label = state.cluster;
        if (!label || typeof label !== 'string' || !label.trim() || label === '----') return;
        if (!labelToHexes.has(label)) labelToHexes.set(label, []);
        labelToHexes.get(label).push(hexId);
    });

    labelToHexes.forEach((hexIds, label) => {
        const stored = storedRegionPaths.get(`${sectorNum}:${label}`);
        const color  = regionSlotColorMap.get(label) || '#888888';
        if (stored && stored.rawPath) {
            const labelAttr = ` Label="${label}"`;
            const colorAttr = ` Color="${stored.color || color}"`;
            const lpAttr    = stored.labelPos ? ` LabelPosition="${stored.labelPos}"` : '';
            regionLines.push(`    <Region${labelAttr}${colorAttr}${lpAttr}>${stored.rawPath}</Region>`);
        } else {
            // Fallback: compute MSEC perimeter path from interior hex assignments
            const hexCodes  = hexIds.map(hexId => hexId.split('-').pop());
            const msecPaths = computeMsecPath(hexCodes, sectorNum);
            msecPaths.forEach(path => {
                regionLines.push(`    <Region Label="${label}" Color="${color}">${path}</Region>`);
            });
        }
    });

    // ── Guard ─────────────────────────────────────────────────────────────────
    if (routeLines.length === 0 && borderLines.length === 0 && regionLines.length === 0) {
        showToast(`No routes, borders, or regions to export for Sector ${sectorID}.`, 2500);
        return;
    }

    // ── Build XML ─────────────────────────────────────────────────────────────
    const xmlLines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<Sector>',
        `  <Name>Sector ${sectorID}</Name>`,
    ];

    if (routeLines.length > 0) {
        xmlLines.push('  <Routes>');
        routeLines.forEach(l => xmlLines.push(l));
        xmlLines.push('  </Routes>');
    }
    if (borderLines.length > 0) {
        xmlLines.push('  <Borders>');
        borderLines.forEach(l => xmlLines.push(l));
        xmlLines.push('  </Borders>');
    }
    if (regionLines.length > 0) {
        xmlLines.push('  <Regions>');
        regionLines.forEach(l => xmlLines.push(l));
        xmlLines.push('  </Regions>');
    }

    xmlLines.push('</Sector>');

    const content = xmlLines.join('\n');
    downloadBlob(content, `Sector_${sectorID}_Metadata.xml`, 'text/xml;charset=utf-8');

    const parts = [];
    if (routeLines.length > 0) parts.push(`${routeLines.length} route(s)`);
    if (borderLines.length > 0) parts.push(`${borderLines.length} border(s)`);
    if (regionLines.length > 0) parts.push(`${regionLines.length} region(s)`);
    showToast(`Exported ${parts.join(', ')} for Sector ${sectorID}.`, 2500);
}

function _countRTTBelts(rttSystem) {
    if (!rttSystem || !rttSystem.stars) return 0;
    let count = 0;
    rttSystem.stars.forEach(s => {
        (s.planetarySystem && s.planetarySystem.orbits || []).forEach(o => {
            if (o.type === 'Asteroid Belt' || o.worldClass === 'Planetoid Belt') count++;
        });
    });
    return count;
}

function _countRTTGasGiants(rttSystem) {
    if (!rttSystem || !rttSystem.stars) return 0;
    let count = 0;
    rttSystem.stars.forEach(s => {
        (s.planetarySystem && s.planetarySystem.orbits || []).forEach(o => {
            if (o.worldClass === 'Jovian' || o.worldClass === 'Chthonian' || o.type === 'Jovian Planet' || o.type === 'Helian Planet') count++;
        });
    });
    return count;
}

function generateT5TabData(sectorID) {
    const header = "Hex\tName\tUWP\tBases\tRemarks\tZone\tPBG\tAllegiance\tStars\t{Ix}\t(Ex)\t[Cx]\tNobility\tW.\tNotes";
    let lines = [header];

    hexStates.forEach((state, hexId) => {
        if (hexId.startsWith(sectorID + "-")) {
            const data = state.t5Data || state.mgt2eData || state.ctData || state.rttData;
            if (!data) return;

            // Hex: Extract 0101 from A-B-0101
            const hexParts = hexId.split('-');
            const hexNum = hexParts[hexParts.length - 1];

            // Bases (T5 Mapping)
            let bases = "";
            if (data.navalBase) bases += "N";
            if (data.scoutBase) bases += "S";
            if (data.researchBase) bases += "R";
            if (data.tas) bases += "T";

            // PBG (Pop-Multiplier, Belts, Gas Giants)
            const p = data.popDigit !== undefined ? data.popDigit : (data.pop > 0 ? 5 : 0);
            const b = data.planetoidBelts !== undefined ? data.planetoidBelts
                    : (state.beltCount    !== undefined ? state.beltCount    : _countRTTBelts(state.rttSystem));
            const g = data.gasGiantsCount !== undefined ? data.gasGiantsCount
                    : (state.gasGiantCount !== undefined ? state.gasGiantCount : _countRTTGasGiants(state.rttSystem));
            const pbg = `${toEHex(p)}${toEHex(b)}${toEHex(g)}`;

            // Extensions (Importance, Economic, Cultural)
            // Tier 1: T5 worlds store a pre-computed t5Socio object.
            // Tier 2: Mongoose worlds store Im/ecoR/L/I/E on mgtSocio (= mgt2eData);
            //         Cx uses D/X/U/S from the Mongoose culturalProfile string.
            // Tier 3: CT/RTT worlds fall back to T5_Socio_Engine for a fresh calculation.
            let socio = state.t5Socio;

            if (!socio) {
                const mgt = state.mgtSocio;
                if (mgt && mgt.Im !== undefined) {
                    const Im   = mgt.Im;
                    const ecoR = mgt.ecoR ?? 0;
                    const ecoL = mgt.ecoL ?? 0;
                    const ecoI = mgt.ecoI ?? 0;
                    const ecoE = mgt.ecoE ?? 0;
                    const cp   = (mgt.culturalProfile || '').split('-')[0] || '0000';
                    socio = {
                        ixString: `{${Im >= 0 ? '+' : ''}${Im}}`,
                        exString: `(${toEHex(ecoR)}${toEHex(ecoL)}${toEHex(ecoI)}${ecoE >= 0 ? '+' : ''}${ecoE})`,
                        cxString: `[${cp.padEnd(4, '0').slice(0, 4)}]`
                    };
                }
            }

            if (!socio) {
                const t5Eng = window.T5_Socio_Engine;
                if (t5Eng && typeof t5Eng.generateT5Socioeconomics === 'function') {
                    socio = t5Eng.generateT5Socioeconomics(data);
                }
            }

            socio = socio || {};

            const ixVal = socio.ixString || (socio.Ix !== undefined ? `{ ${socio.Ix} }` : '{ 0 }');
            const exVal = socio.exString || "(000+0)";
            const cxVal = socio.cxString || "[0000]";

            // Stars String
            let stars = "-";
            if (state.t5Data && state.t5Data.stars && state.t5Data.stars.length > 0) {
                stars = state.t5Data.stars.map(s => s.name).join(' ');
            } else if (state.t5Data && state.t5Data.homestar && state.t5Data.homestar !== 'Unknown') {
                stars = state.t5Data.homestar;
            } else {
                const sys = state.t5System || state.mgtSystem || state.ctSystem || state.rttSystem || state.aowSystem;
                if (sys && sys.stars) {
                    stars = sys.stars.map(s => s.classification || s.name).join(' ');
                }
            }

            // World Count (W)
            let w = 1;
            if (state.t5System && state.t5System.totalWorlds) w = state.t5System.totalWorlds;
            else if (state.mgtSystem && state.mgtSystem.worlds) w = state.mgtSystem.worlds.length;
            else if (state.aowSystem && state.aowSystem.worlds) w = state.aowSystem.worlds.length;
            else if (state.ctSystem && state.ctSystem.orbits) {
                w = state.ctSystem.orbits.filter(o => o.contents).length;
                if (state.ctSystem.capturedPlanets) w += state.ctSystem.capturedPlanets.length;
            } else if (state.rttSystem && state.rttSystem.stars) {
                w = 0;
                state.rttSystem.stars.forEach(s => {
                    if (s.planetarySystem) w += s.planetarySystem.orbits.length;
                });
            }

            const row = [
                hexNum,
                data.name || "Unnamed",
                data.uwp || "???????-?",
                bases || "-",
                (data.tradeCodes || []).join(' ') || "-",
                (data.travelZone === "Amber" ? "A" : (data.travelZone === "Red" ? "R" : "-")),
                pbg,
                state.allegiance || data.allegiance || "Im",
                stars,
                ixVal,
                exVal,
                cxVal,
                state.t5Socio?.nobleCodes || state.t5Data?.nobleCodes || "-",
                w,
                state.notes || ""
            ];
            lines.push(row.join('\t'));
        }
    });

    const content = lines.join('\n');
    downloadBlob(content, `Sector_${sectorID}.tab`, 'text/tab-separated-values;charset=utf-8');
}

/**
 * Show a visual sector-slot picker modal.
 * @param {string} fileName - Shown in the modal description.
 * @param {number} suggestedSlot - Pre-highlighted slot (1-based).
 * @param {function} onSelect - Called with the chosen slot number (integer).
 */
function openSectorSlotPicker(fileName, suggestedSlot, onSelect) {
    const modal   = document.getElementById('sector-slot-modal');
    const grid    = document.getElementById('sector-slot-grid');
    const descEl  = document.getElementById('sector-slot-modal-desc');
    if (!modal || !grid) return;

    if (descEl) descEl.textContent = fileName
        ? `Place "${fileName}" into a sector slot:`
        : 'Select a sector slot:';

    // Re-wire cancel/backdrop each open to avoid stale handlers
    const cancelBtn = document.getElementById('btn-sector-slot-cancel');
    if (cancelBtn) {
        const fresh = cancelBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(fresh, cancelBtn);
        fresh.addEventListener('click', () => { modal.style.display = 'none'; });
    }
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };

    // Build occupancy set
    const occupied = new Set();
    hexStates.forEach((state, hexId) => {
        if (state && state.type !== 'EMPTY') occupied.add(parseInt(hexId.split('-')[0], 10));
    });

    // Size cells so the entire grid fits the viewport with no scrollbar.
    // MODAL_PAD = 30px padding × 2 + 2px border × 2 = 64px
    const MODAL_PAD = 64;
    const GAP       = 5;
    const availW    = Math.floor(window.innerWidth * 0.94) - MODAL_PAD;
    const cellW     = Math.max(54, Math.min(90, Math.floor((availW - (gridWidth - 1) * GAP) / gridWidth)));
    const cellH     = Math.max(38, Math.floor(cellW * 0.62));
    const gridPxW   = gridWidth * cellW + (gridWidth - 1) * GAP;

    // Override both the CSS max-width and the default width so the content
    // is exactly wide enough for the grid — no horizontal scrollbar.
    const modalContent = modal.querySelector('.modal-content');
    if (modalContent) {
        modalContent.style.width    = (gridPxW + MODAL_PAD) + 'px';
        modalContent.style.maxWidth = 'none';
    }

    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${gridWidth}, ${cellW}px)`;
    grid.style.gap = `${GAP}px`;

    const total = gridWidth * gridHeight;
    for (let i = 1; i <= total; i++) {
        const isOccupied  = occupied.has(i);
        const isSuggested = i === suggestedSlot;
        const name        = window.sectorNames && window.sectorNames[i];
        const hasName     = !!name;

        const borderColor = isSuggested ? '#66fcf1' : isOccupied ? '#45a29e' : '#2a3a3a';
        const bgColor     = isSuggested ? '#0f2e2e' : isOccupied ? '#0e1e2e' : '#0a0f16';

        const btn = document.createElement('button');
        btn.title = name ? `Slot ${i}: ${name}` : `Slot ${i}${isOccupied ? ' (has data)' : ' (empty)'}`;
        btn.style.cssText = [
            `width:${cellW}px`, `min-height:${cellH}px`,
            'display:flex', 'flex-direction:column',
            'align-items:center', 'justify-content:center',
            'padding:3px 2px', 'border-radius:3px', 'cursor:pointer',
            'font-family:"Courier New",monospace',
            `border:2px solid ${borderColor}`,
            `background:${bgColor}`,
        ].join(';');

        const numSpan  = document.createElement('span');
        const nameSpan = document.createElement('span');

        if (hasName) {
            // Name is primary — slot number is small and secondary
            numSpan.style.cssText  = `color:${isSuggested ? '#45bdb5' : '#444'};font-size:0.55rem;line-height:1.2;`;
            numSpan.textContent    = i;
            nameSpan.style.cssText = `color:${isSuggested ? '#66fcf1' : isOccupied ? '#45a29e' : '#8a9a9a'};font-size:${cellW > 68 ? '0.62rem' : '0.53rem'};text-align:center;line-height:1.2;max-width:${cellW - 8}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:bold;`;
            nameSpan.textContent   = name;
            btn.appendChild(numSpan);
            btn.appendChild(nameSpan);
        } else {
            // No name — slot number centred and prominent
            numSpan.style.cssText = `color:${isSuggested ? '#66fcf1' : isOccupied ? '#45a29e' : '#555'};font-size:${cellW > 68 ? '0.72rem' : '0.62rem'};font-weight:bold;line-height:1.3;`;
            numSpan.textContent   = i;
            btn.appendChild(numSpan);
        }

        btn.addEventListener('mouseenter', () => { btn.style.background = '#1a3535'; btn.style.borderColor = '#66fcf1'; });
        btn.addEventListener('mouseleave', () => { btn.style.background = bgColor; btn.style.borderColor = borderColor; });
        btn.addEventListener('click', () => { modal.style.display = 'none'; onSelect(i); });

        grid.appendChild(btn);
    }

    modal.style.display = 'flex';
}

function setupSectorImporter() {
    const fileInput = document.getElementById('file-import-sector');
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const content   = event.target.result;
                const nameMatch = file.name.match(/Sector_([A-Z]{1,2}|\d+)/i);
                const suggested = nameMatch
                    ? sectorSlotToNumber(nameMatch[1])
                    : Math.ceil(gridWidth * gridHeight / 2);
                openSectorSlotPicker(file.name, suggested, (slotNum) => {
                    importT5Tab(content, file.name, String(slotNum));
                });
            };
            reader.readAsText(file);
        });
    }
}

function importT5Tab(fileContent, fileName, forcedSectorSlot = null, bulkMode = false) {
    if (!bulkMode) saveHistoryState('Import Sector');
    const lines = fileContent.split(/\r?\n/);
    if (lines.length < 2) return;

    const header = lines[0].split('\t');
    const getIndex = (label) => header.indexOf(label);

    const idxSector = getIndex('Sector');
    const idxSS = getIndex('SS');
    const idxHex = getIndex('Hex');
    const idxName = getIndex('Name');
    const idxUWP = getIndex('UWP');
    const idxBases = getIndex('Bases');
    const idxRemarks = getIndex('Remarks');
    const idxZone = getIndex('Zone');
    const idxPBG = getIndex('PBG');
    const idxStars = getIndex('Stars');
    const idxAlleg = getIndex('Allegiance');
    const idxIx = getIndex('{Ix}');
    const idxEx = getIndex('(Ex)');
    const idxCx = getIndex('[Cx]');
    const idxW = getIndex('W.') !== -1 ? getIndex('W.') : getIndex('W');
    const idxNotes = getIndex('Notes');

    if (idxHex === -1 || idxUWP === -1) {
        alert("Invalid file format. 'Hex' and 'UWP' columns (tab-separated) are required.");
        return;
    }

    let importCount = 0;
    let fallbackSectorSlot = "18";

    if (forcedSectorSlot) {
        fallbackSectorSlot = forcedSectorSlot.toUpperCase();
    }

    // Convert the slot label (letter or number string) to a numeric sector ID.
    const sectorNum = sectorSlotToNumber(fallbackSectorSlot);

    // Populate sector name if not already set.
    // Priority: (1) Sector column in TSV, (2) fileName stripped of extension.
    if (!window.sectorNames[sectorNum]) {
        let derivedName = '';
        if (idxSector !== -1) {
            for (let i = 1; i < lines.length; i++) {
                const v = (lines[i].split('\t')[idxSector] || '').trim();
                if (v) { derivedName = v; break; }
            }
        }
        if (!derivedName && fileName) {
            derivedName = fileName.replace(/\.[^.]+$/, '').trim();
        }
        if (derivedName) {
            window.sectorNames[sectorNum] = derivedName;
            if (window.dbManager) window.dbManager.saveSectorNames();
        }
    }

    const importedHexes = new Set();
    for (let i = 1; i < lines.length; i++) {
        const row = lines[i].split('\t');
        if (row.length < header.length) continue;

        let hexNum = row[idxHex]?.trim();
        if (hexNum?.length === 3) hexNum = '0' + hexNum;
        const uwp = row[idxUWP]?.trim();

        if (!hexNum || !uwp || hexNum.length !== 4 || uwp.length < 7) {
            continue;
        }

        const name = idxName !== -1 ? row[idxName].trim() : "Unnamed";
        const sectorID = sectorNum;
        let subChar = idxSS !== -1 ? row[idxSS].trim() : "";

        if (!subChar || subChar.length > 1) {
            const hexVal = parseInt(hexNum, 10);
            const lQ = Math.floor(hexVal / 100);
            const lR = hexVal % 100;
            const subX = Math.floor((lQ - 1) / 8);
            const subY = Math.floor((lR - 1) / 10);
            subChar = String.fromCharCode(65 + (subY * 4 + subX));
        }

        const hexId = `${sectorID}-${subChar}-${hexNum}`;

        const starport = uwp[0] || 'C';
        const size = fromEHex(uwp[1]);
        const atm = fromEHex(uwp[2]);
        const hydro = fromEHex(uwp[3]);
        const pop = fromEHex(uwp[4]);
        const gov = fromEHex(uwp[5]);
        const law = fromEHex(uwp[6]);
        const tl = fromEHex(uwp.split('-')[1]?.[0] || '7');

        const pbgStr = idxPBG !== -1 ? row[idxPBG].trim() : "000";
        const popMultiplier = fromEHex(pbgStr[0]);
        const belts = fromEHex(pbgStr[1]);

        function pbgChar(c) { return c !== undefined && c !== null; }
        const gG = pbgChar(pbgStr[2]) ? fromEHex(pbgStr[2]) : 0;

        const ixRaw = idxIx !== -1 ? row[idxIx].replace(/[{}]/g, '') : "0";
        const exRaw = idxEx !== -1 ? row[idxEx].replace(/[()]/g, '') : "000+0";
        const cxRaw = idxCx !== -1 ? row[idxCx].replace(/[\[\]]/g, '') : "0000";

        const Ix = parseInt(ixRaw, 10) || 0;
        const R = fromEHex(exRaw[0]);
        const L = fromEHex(exRaw[1]);
        const I_val = fromEHex(exRaw[2]);
        const E_val = parseInt(exRaw.substring(3), 10) || 0;

        const H = fromEHex(cxRaw[0]);
        const A = fromEHex(cxRaw[1]);
        const S = fromEHex(cxRaw[2]);
        const Sym = fromEHex(cxRaw[3]);

        const calcR = R === 0 ? 1 : R;
        const calcL = L === 0 ? 1 : L;
        const calcI = I_val === 0 ? 1 : I_val;
        const calcE = E_val === 0 ? 1 : E_val;
        const RU = Math.abs(calcR * calcL * calcI * calcE);

        const zoneRaw = (idxZone !== -1 ? row[idxZone] : "").trim().toUpperCase();
        const travelZone = zoneRaw === 'A' ? 'Amber' : (zoneRaw === 'R' ? 'Red' : 'Green');

        const t5Data = {
            name, uwp, starport, size, atm, hydro, pop, gov, law, tl,
            tradeCodes: idxRemarks !== -1 ? row[idxRemarks].split(/\s+/) : [],
            travelZone,
            popDigit: popMultiplier,
            planetoidBelts: belts,
            gasGiantsCount: gG,
            gasGiant: gG > 0,
            navalBase: idxBases !== -1 && row[idxBases].includes('N'),
            scoutBase: idxBases !== -1 && row[idxBases].includes('S'),
            worldCount: idxW !== -1 ? parseInt(row[idxW], 10) : undefined,
        };

        // Action 4.4: Gas Giant Trace Logging (Selection Process)
        if (t5Data.gasGiant && window.isLoggingEnabled) {
            let ggVariant = 'SOLID';
            let reason = 'Default (Solid)';
            
            // Mirrors renderer.js: an imported world records no parent, so an
            // Sa world here is never known to orbit a gas giant (Sean, 2026-11-14).
            if (window.ringedGasGiantSatellites !== false && mainworldOrbitsGasGiant(t5Data)) {
                ggVariant = 'RINGED';
                reason = "Sa mainworld orbiting a gas giant";
            } else if (t5Data.tradeCodes && t5Data.tradeCodes.includes('Sa')) {
                reason = "Sa mainworld, parent not a gas giant or not known";
            }
            
            writeLogLine(`[GAS GIANT LOG] Hex ${hexId}: Icon Variant = ${ggVariant} (${reason})`);
        }

        const t5Socio = {
            Ix, R, L, I: I_val, E: E_val, RU, H, A, S, Sym,
            importance: Ix,
            resourceUnits: RU,
            ecoResources: R,
            ecoLabor: L,
            ecoInfrastructure: I_val,
            ecoEfficiency: E_val,
            popMultiplier,
            belts,
            gasGiants: gG,
            worlds: idxW !== -1 ? parseInt(row[idxW], 10) : 1,
            ixString: (idxIx !== -1) ? row[idxIx] : `{${Ix >= 0 ? '+' : ''}${Ix}}`,
            exString: (idxEx !== -1) ? row[idxEx] : `(${toEHex(R)}${toEHex(L)}${toEHex(I_val)}${E_val >= 0 ? '+' : ''}${E_val})`,
            cxString: (idxCx !== -1) ? row[idxCx] : `[${toEHex(H)}${toEHex(A)}${toEHex(S)}${toEHex(Sym)}]`
        };

        let t5System = { totalWorlds: idxW !== -1 ? parseInt(row[idxW], 10) : 1 };
        if (idxStars !== -1 && row[idxStars] !== "-") {
            const rawStars = row[idxStars].trim();
            t5Data.homestar = rawStars;

            // Shared with generateT5System's own homestar parsing (js/t5_topdown_generator.js)
            // — see OW-N, directives/project_manifest.md. Previously this importer had its own
            // inferior copy that never decomposed spectral type (every star silently displayed
            // as generic "G V" downstream) and flatly labeled every secondary 'Companion' with
            // no orbit data. Falls back to the old naive behavior only if the generator module
            // somehow isn't loaded yet (shouldn't happen — script order in hex_map.html loads
            // t5_topdown_generator.js well before io_manager.js).
            const parsedStars = (typeof T5_TopDown_Generator !== 'undefined' && T5_TopDown_Generator.parseT5HomestarString)
                ? T5_TopDown_Generator.parseT5HomestarString(rawStars)
                : rawStars.split(/\s+/).map((sn, idx) => ({ name: sn, role: idx === 0 ? 'Primary' : 'Companion' }));
            // Use rawName (the untouched OTU token) as the stored name, not the reconstructed
            // `name` — the reconstruction formula has a known pre-existing quirk for D/BD stars
            // that js/add_otu_system_info.js's parseStarType() can't parse back correctly; the
            // literal imported token always round-trips.
            t5System.stars = parsedStars.map(s => Object.assign({}, s, { name: s.rawName || s.name, orbits: [] }));
            t5System.orbits = [];
        } else {
            t5Data.homestar = "";
            t5System.stars = [];
            t5System.orbits = [];
        }

        // Mirror t5_topdown_generator.js's own `sys.mainworld = {...mainworldBase, type:'Mainworld'}`
        // (generateT5System, ~line 359) so an imported system's t5System has the same shape the
        // generator produces for a normally-generated system. t5Data's field names already match what
        // the generator/editor expect — no renaming needed. Cloning tradeCodes (not referencing) keeps
        // this array independent of t5Data.tradeCodes; without it, the generator's unconditional
        // hz-climate trade-code push (t5_topdown_generator.js ~line 448-449) would mutate both in place.
        t5System.mainworld = {
            ...t5Data,
            tradeCodes: [...(t5Data.tradeCodes || [])],
            type: 'Mainworld',
            isMainworld: true,
            parentStarIdx: 0,
        };

        const stateObj = {
            type: 'SYSTEM_PRESENT',
            name: name,
            allegiance: idxAlleg !== -1 ? row[idxAlleg].trim() : "Im",
            notes: idxNotes !== -1 ? row[idxNotes].trim() : "",
            beltCount: belts,
            gasGiantCount: gG,
            t5Data,
            t5Socio,
            t5System
        };

        hexStates.set(hexId, stateObj);
        importedHexes.add(hexNum);
        importCount++;
    }

    let emptyCount = 0;
    for (let q = 1; q <= 32; q++) {
        for (let r = 1; r <= 40; r++) {
            const hexNum = q.toString().padStart(2, '0') + r.toString().padStart(2, '0');
            if (importedHexes.has(hexNum)) continue;

            const subX = Math.floor((q - 1) / 8);
            const subY = Math.floor((r - 1) / 10);
            const subChar = String.fromCharCode(65 + (subY * 4 + subX));
            const hexId = `${sectorNum}-${subChar}-${hexNum}`;

            hexStates.set(hexId, { type: 'EMPTY' });
            emptyCount++;
        }
    }

    selectedHexes.clear();

    if (!bulkMode) {
        showToast(`Successfully imported ${importCount} worlds into Sector ${sectorNum} (${fallbackSectorSlot})`);
        if (emptyCount > 0) showToast(`Initialized ${emptyCount} empty space hexes in sector bounds.`, 2000);

        if (window.TerrainEdits) TerrainEdits.pruneOrphans();   // regenerated: drop painting of worlds that are gone
        if (typeof window.reapplyAllRules === 'function') window.reapplyAllRules();
        if (typeof window.applyActiveFilters === 'function') window.applyActiveFilters();

        if (typeof draw === 'function') requestAnimationFrame(draw);

        if (window.dbManager) window.dbManager.saveHexesBySectorNum(sectorNum);
    }
}

// ============================================================================
// XML METADATA IMPORTER
// ============================================================================

// ── Hex coordinate helpers ────────────────────────────────────────────────────

function _hexCodeToSubChar(hexCode) {
    const hexVal = parseInt(hexCode, 10);
    const lQ     = Math.floor(hexVal / 100);
    const lR     = hexVal % 100;
    const subX   = Math.floor((lQ - 1) / 8);
    const subY   = Math.floor((lR - 1) / 10);
    return String.fromCharCode(65 + (subY * 4 + subX));
}

function _hexCodeToHexId(slotNum, hexCode) {
    return `${slotNum}-${_hexCodeToSubChar(hexCode)}-${hexCode}`;
}

/**
 * Extract the sector slot number and 4-digit hex code from a hexId.
 * Exposed on window for use by the forthcoming XML export feature.
 */
function hexIdToSectorAndCode(hexId) {
    const parts = hexId.split('-');
    return { slotNum: parseInt(parts[0], 10), hexCode: parts[parts.length - 1] };
}
window.hexIdToSectorAndCode = hexIdToSectorAndCode;

// ── Sector coord lookup ───────────────────────────────────────────────────────

function _buildSectorCoordLookup() {
    const lookup = new Map();
    const seen = new Set();
    hexStates.forEach((state, hexId) => {
        const slotNum = parseInt(hexId.split('-')[0], 10);
        if (seen.has(slotNum)) return;
        seen.add(slotNum);
        const sx = (slotNum - 1) % gridWidth;
        const sy = Math.floor((slotNum - 1) / gridWidth);
        lookup.set(`${sx},${sy}`, slotNum);
    });
    return lookup;
}

// ── XML parser ────────────────────────────────────────────────────────────────

/**
 * Parse a TravellerMap metadata XML string and return a Map of color groups.
 * Keys are normalised lowercase color strings, or '__default__' for routes
 * with no Color attribute.  Values are arrays of segment descriptor objects.
 */
function parseXmlRouteGroups(doc) {
    if (!doc) return null;

    const routeEls = doc.querySelectorAll('Route');
    const groups = new Map();

    routeEls.forEach(el => {
        const startCode = el.getAttribute('Start');
        const endCode   = el.getAttribute('End');
        if (!startCode || !endCode) return;

        const color    = (el.getAttribute('Color') || '').trim().toLowerCase();
        const colorKey = color || '__default__';

        const segment = {
            startCode,
            endCode,
            startOffsetX: parseInt(el.getAttribute('StartOffsetX') || '0', 10),
            startOffsetY: parseInt(el.getAttribute('StartOffsetY') || '0', 10),
            endOffsetX:   parseInt(el.getAttribute('EndOffsetX')   || '0', 10),
            endOffsetY:   parseInt(el.getAttribute('EndOffsetY')   || '0', 10)
        };

        if (!groups.has(colorKey)) groups.set(colorKey, []);
        groups.get(colorKey).push(segment);
    });

    return groups.size > 0 ? groups : null;
}

// ── Route applier ─────────────────────────────────────────────────────────────

function _applyXmlRoutesForGroup(segments, slotNum, sectorX, sectorY, targetRouteId, coordLookup, groupKey) {
    const typeMap = { 1: 'Xboat', 2: 'Trade', 3: 'Secondary' };
    const routeType = typeMap[targetRouteId] || 'Filter';
    const isFilter  = routeType === 'Filter';
    let added = 0, skipped = 0;

    segments.forEach(seg => {
        const { startCode, endCode, startOffsetX, startOffsetY, endOffsetX, endOffsetY } = seg;

        let startSlotNum = slotNum;
        if (startOffsetX !== 0 || startOffsetY !== 0) {
            const key      = `${sectorX + startOffsetX},${sectorY + startOffsetY}`;
            const resolved = coordLookup.get(key);
            if (resolved === undefined) {
                console.warn(`[XML Import] Cross-sector start (${key}) skipped — sector not loaded.`);
                skipped++;
                return;
            }
            startSlotNum = resolved;
        }

        let endSlotNum = slotNum;
        if (endOffsetX !== 0 || endOffsetY !== 0) {
            const key      = `${sectorX + endOffsetX},${sectorY + endOffsetY}`;
            const resolved = coordLookup.get(key);
            if (resolved === undefined) {
                console.warn(`[XML Import] Cross-sector end (${key}) skipped — sector not loaded.`);
                skipped++;
                return;
            }
            endSlotNum = resolved;
        }

        const startId = _hexCodeToHexId(startSlotNum, startCode);
        const endId   = _hexCodeToHexId(endSlotNum, endCode);

        const before = (window.sectorRoutes || []).length;
        if (isFilter) {
            addRoute(startId, endId, 'Filter', null, { routeId: targetRouteId, groupId: groupKey });
        } else {
            addRoute(startId, endId, routeType);
        }
        if ((window.sectorRoutes || []).length > before) added++;
    });

    if (added > 0 || skipped > 0) {
        console.log(`[XML Import] ${added} segment(s) added to Route #${targetRouteId}, ${skipped} skipped.`);
    }
    return added;
}

// ── Auto route assigner ───────────────────────────────────────────────────────

function _autoAssignXmlRoutes(groups, slotNum) {
    // includeRouteDefinitions, because this function edits the definitions and
    // not just the segments: ensureFreeRouteSlot() creates slots, and each group
    // recolours and may rename the slot it lands in. Without it Ctrl+Z took the
    // segments back but left the created, recoloured and renamed slots behind.
    saveHistoryState('Import XML Metadata', { includeRouteDefinitions: true });
    const coordLookup = _buildSectorCoordLookup();
    const sectorX     = (slotNum - 1) % gridWidth;
    const sectorY     = Math.floor((slotNum - 1) / gridWidth);
    const ts          = Date.now();
    let totalAdded    = 0;
    let slotsUsed     = 0;

    for (const [colorKey, segments] of groups) {
        // Guarantee an empty slot exists before targeting one
        if (typeof window.ensureFreeRouteSlot === 'function') window.ensureFreeRouteSlot();

        // Recompute after potential slot creation
        const segCounts = new Map();
        (window.sectorRoutes || []).forEach(r => {
            if (r.routeId != null) segCounts.set(r.routeId, (segCounts.get(r.routeId) || 0) + 1);
        });
        const targetDef = (window.routeDefinitions || []).find(d => (segCounts.get(d.id) || 0) === 0);
        if (!targetDef) {
            console.warn(`[XML Import] No free route slot for "${colorKey}" — skipped.`);
            continue;
        }

        // Resolve hex color
        const isDefault = colorKey === '__default__';
        const isHex     = colorKey.startsWith('#');
        let hexColor    = '#00ff00';
        if (!isDefault) {
            hexColor = isHex
                ? colorKey
                : ((typeof BORDER_COLOR_MAP !== 'undefined' && BORDER_COLOR_MAP[colorKey]) || '#00ff00');
        }

        // Apply color; apply name only for human-readable named colors
        targetDef.color = hexColor;
        if (!isDefault && !isHex) {
            targetDef.name = colorKey.charAt(0).toUpperCase() + colorKey.slice(1);
        }

        const groupKey = `xml_import_${ts}_${colorKey}`;
        totalAdded += _applyXmlRoutesForGroup(segments, slotNum, sectorX, sectorY, targetDef.id, coordLookup, groupKey);
        slotsUsed++;
    }

    // Ensure one free slot remains after import
    if (typeof window.ensureFreeRouteSlot === 'function') {
        if (window.ensureFreeRouteSlot() && window.dbManager) window.dbManager.saveRouteDefinitions();
    }
    if (window.dbManager) {
        window.dbManager.saveRouteDefinitions();
        window.dbManager.saveRoutes();
    }
    requestAnimationFrame(draw);
    if (typeof window.renderRouteWindow === 'function') window.renderRouteWindow();
    showToast(`Imported ${totalAdded} route segment(s) across ${slotsUsed} slot(s) from XML.`, 3000);
}

// ── Setup ─────────────────────────────────────────────────────────────────────

function setupXmlMetadataImporter() {
    const btn       = document.getElementById('btn-import-xml-metadata');
    const fileInput = document.getElementById('file-import-xml-metadata');

    if (!btn || !fileInput) return;

    btn.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;

        const suggested = Math.ceil(gridWidth * gridHeight / 2);
        openSectorSlotPicker(file.name, suggested, (slotNum) => {

        readFileAsText(file).then(xmlText => {
            let parsedDoc;
            // Strip <DataFile .../> before parsing — its Author attribute sometimes
            // contains unescaped double quotes (e.g. Jason "Flynn" Kemp) which
            // cause a hard parse error before the parser reaches <Borders>/<Routes>.
            const cleanXml = xmlText.replace(/\s*<DataFile\b[^>]*\/>/g, '');
            try { parsedDoc = new DOMParser().parseFromString(cleanXml, 'application/xml'); } catch (e) { /* ignore */ }

            // Border import — runs regardless of whether routes are present
            if (typeof window.importBordersFromXml === 'function') {
                const bordersEl = parsedDoc && parsedDoc.querySelector('Borders');
                if (bordersEl) {
                    const borderResult = window.importBordersFromXml(bordersEl, slotNum);
                    if (borderResult.assigned.length > 0 || borderResult.skipped.length > 0) {
                        const assignedMsg = borderResult.assigned.length > 0
                            ? `${borderResult.assigned.length} border(s) imported.`
                            : '';
                        const skippedMsg = borderResult.skipped.length > 0
                            ? ` ${borderResult.skipped.length} skipped (no free slots): ${borderResult.skipped.map(s => s.label).join(', ')}`
                            : '';
                        showToast((assignedMsg + skippedMsg).trim(), 4000);
                        if (window.dbManager) {
                            window.dbManager.saveBorderDefinitions?.();
                        }
                        requestAnimationFrame(draw);
                    }
                }
            }

            // Region import — runs whenever <Regions> is present in the XML
            if (typeof window.importRegionsFromXml === 'function') {
                const regionsEl = parsedDoc && parsedDoc.querySelector('Regions');
                if (regionsEl) {
                    const regionResult = window.importRegionsFromXml(regionsEl, slotNum);
                    if (regionResult.assigned.length > 0) {
                        showToast(`${regionResult.assigned.length} region(s) imported: ${regionResult.assigned.map(r => r.label).join(', ')}`, 4000);
                        requestAnimationFrame(draw);
                    }
                }
            }

            if (typeof window.sortAndTrimBorderDefinitions === 'function') window.sortAndTrimBorderDefinitions();
            if (typeof window.renderBorderWindow === 'function') window.renderBorderWindow();
            requestAnimationFrame(draw);

            const groups = parseXmlRouteGroups(parsedDoc);
            if (groups) _autoAssignXmlRoutes(groups, slotNum);
        }).catch(err => {
            showToast('Error reading XML file.', 3000);
            console.error('[XML Import]', err);
        });

        }); // openSectorSlotPicker callback
    });
}

// ============================================================================
// TRAVELLER WORLDS SYSTEM IMPORT UI
// ============================================================================

function setupTWImport() {
    let _hexId  = null;
    let _jsonObj = null;

    function openModal() {
        document.getElementById('context-menu').classList.remove('visible');
        _hexId = [...selectedHexes][0];
        if (!_hexId) { showToast('No hex selected.', 2000); return; }

        document.getElementById('tw-import-hexid').textContent = _hexId;
        document.getElementById('tw-import-file').value = '';
        _jsonObj = null;

        document.getElementById('tw-import-modal').style.display = 'flex';
    }

    function doImport() {
        try {
            saveHistoryState('Import TW System');
            TravellerWorldsImporter.importSystem(_jsonObj, _hexId, 'T5');
            document.getElementById('tw-import-modal').style.display = 'none';
            if (window.TerrainEdits) TerrainEdits.pruneOrphans();   // regenerated: drop painting of worlds that are gone
            if (typeof window.reapplyAllRules === 'function') window.reapplyAllRules();
            if (typeof window.applyActiveFilters === 'function') window.applyActiveFilters();
            if (window.dbManager) window.dbManager.saveHexes([_hexId]);
            requestAnimationFrame(draw);
            showToast(`System imported into hex ${_hexId}.`, 3000);
        } catch (err) {
            showToast(`Import failed: ${err.message}`, 5000);
            console.error('[TW Import]', err);
        }
    }

    function hasExistingSystem(hexId) {
        const s = hexStates.get(hexId);
        if (!s) return false;
        return !!(s.t5System || s.mgtSystem || s.t5Data || s.mgt2eData || s.type === 'SYSTEM_PRESENT');
    }

    document.getElementById('ctx-import-tw-system').addEventListener('click', openModal);

    document.getElementById('tw-import-file').addEventListener('change', function () {
        const file = this.files[0];
        if (!file) { _jsonObj = null; return; }
        readFileAsText(file).then(text => {
            try {
                _jsonObj = JSON.parse(text);
            } catch (e) {
                showToast('Invalid JSON — could not parse file.', 3000);
                _jsonObj = null;
            }
        });
    });

    document.getElementById('btn-tw-import-apply').addEventListener('click', () => {
        if (!_jsonObj) { showToast('Please select a JSON file.', 2500); return; }
        if (hasExistingSystem(_hexId)) {
            document.getElementById('tw-import-confirm-hexid').textContent = _hexId;
            document.getElementById('tw-import-confirm-modal').style.display = 'flex';
            return;
        }
        doImport();
    });

    document.getElementById('btn-tw-import-cancel').addEventListener('click', () => {
        document.getElementById('tw-import-modal').style.display = 'none';
    });

    document.getElementById('btn-tw-import-confirm-yes').addEventListener('click', () => {
        document.getElementById('tw-import-confirm-modal').style.display = 'none';
        doImport();
    });

    document.getElementById('btn-tw-import-confirm-no').addEventListener('click', () => {
        document.getElementById('tw-import-confirm-modal').style.display = 'none';
    });
}

// ============================================================================
// SYSTEM EXPORT / IMPORT
// ============================================================================

/**
 * Recursively rewrite hexId and parentId references inside a cloned state
 * object after a system is transplanted to a new hex.
 *
 * - Properties named `hexId` whose value is exactly `oldId` are replaced.
 * - Properties named `parentId` whose value starts with `oldId + '-'` have
 *   the prefix replaced (preserving the orbit-type suffix, e.g. '-GG-2.5').
 */
function _rewriteHexIdRefs(obj, oldId, newId) {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
        for (const item of obj) _rewriteHexIdRefs(item, oldId, newId);
        return;
    }
    for (const key of Object.keys(obj)) {
        const val = obj[key];
        if (typeof val === 'string') {
            if (key === 'hexId' && val === oldId) {
                obj[key] = newId;
            } else if (key === 'parentId' && val.startsWith(oldId + '-')) {
                obj[key] = newId + val.slice(oldId.length);
            }
        } else if (val && typeof val === 'object') {
            _rewriteHexIdRefs(val, oldId, newId);
        }
    }
}

/**
 * Export the system in the given hex as a downloadable JSON file.
 * Only SYSTEM_PRESENT hexes can be exported.
 */
function exportSystemJson(hexId) {
    const state = hexStates.get(hexId);
    if (!state || state.type !== 'SYSTEM_PRESENT') {
        if (typeof showToast === 'function') showToast('No system in this hex to export.', 2500);
        return;
    }
    const systemName = state.name || hexId;
    const envelope = {
        exportType: 'asab-system',
        version:    APP_VERSION,
        sourceHexId: hexId,
        state:      state
    };
    const safeName = systemName.replace(/[^a-z0-9_\-]/gi, '_');
    const safeHexId = String(hexId).replace(/[^a-z0-9_\-]/gi, '_');
    triggerDownload(JSON.stringify(envelope, null, 2), `${safeHexId}_${safeName}_system.json`);
    if (typeof showToast === 'function') showToast(`System "${systemName}" exported.`, 2500);
}
window.exportSystemJson = exportSystemJson;

/**
 * Import a previously exported system JSON object into the target hex.
 * Throws on validation failure so callers can surface the error.
 *
 * Post-import side-effects (redraw, DB save, filter reapply) are handled
 * here so all UI entry points get them for free.
 */
function importSystemJson(jsonObj, targetHexId) {
    if (!jsonObj || jsonObj.exportType !== 'asab-system' || !jsonObj.state) {
        throw new Error('Not a valid system export file (missing exportType or state).');
    }
    if (!targetHexId) {
        throw new Error('No target hex specified.');
    }

    const sourceHexId = jsonObj.sourceHexId || null;

    // Deep-clone so the original jsonObj is never mutated
    const newState = JSON.parse(JSON.stringify(jsonObj.state));

    // Rewrite all hexId / parentId references embedded in the state tree
    if (sourceHexId && sourceHexId !== targetHexId) {
        _rewriteHexIdRefs(newState, sourceHexId, targetHexId);
    }

    // Backfill belt/GG counts if the state predates that feature
    if (typeof computeSystemCounts === 'function' && newState.beltCount === undefined) {
        computeSystemCounts(newState);
    }

    hexStates.set(targetHexId, newState);

    if (window.TerrainEdits) TerrainEdits.pruneOrphans();   // regenerated: drop painting of worlds that are gone
    if (typeof reapplyAllRules === 'function')   reapplyAllRules();
    if (typeof applyActiveFilters === 'function') applyActiveFilters();
    if (window.dbManager) window.dbManager.saveHexes([targetHexId]);
    requestAnimationFrame(draw);
}
window.importSystemJson = importSystemJson;

// ============================================================================
// ASAB IMPORT / EXPORT SETUP
// ============================================================================

function setupAsabImportExport() {
    let _hexId  = null;
    let _jsonObj = null;

    function openImportModal() {
        document.getElementById('context-menu').classList.remove('visible');
        _hexId = [...selectedHexes][0];
        if (!_hexId) { showToast('No hex selected.', 2000); return; }
        document.getElementById('asab-import-hexid').textContent = _hexId;
        document.getElementById('asab-import-file').value = '';
        _jsonObj = null;
        document.getElementById('asab-import-modal').style.display = 'flex';
    }

    function doImport() {
        try {
            saveHistoryState('Import ASAB System');
            importSystemJson(_jsonObj, _hexId);
            document.getElementById('asab-import-modal').style.display = 'none';
            showToast(`System imported into hex ${_hexId}.`, 3000);
        } catch (err) {
            showToast(`Import failed: ${err.message}`, 5000);
            console.error('[ASAB Import]', err);
        }
    }

    function hasExistingSystem(hexId) {
        const s = hexStates.get(hexId);
        return !!(s && (s.t5System || s.mgtSystem || s.t5Data || s.mgt2eData || s.ctData || s.rttData || s.aowSystem));
    }

    // Export
    document.getElementById('ctx-export-asab-system').addEventListener('click', () => {
        document.getElementById('context-menu').classList.remove('visible');
        const hexId = [...selectedHexes][0];
        if (!hexId) { showToast('No hex selected.', 2000); return; }
        exportSystemJson(hexId);
    });

    // Import — open modal
    document.getElementById('ctx-import-asab-system').addEventListener('click', openImportModal);

    // File selected
    document.getElementById('asab-import-file').addEventListener('change', function () {
        const file = this.files[0];
        if (!file) { _jsonObj = null; return; }
        readFileAsText(file).then(text => {
            try {
                _jsonObj = JSON.parse(text);
            } catch (e) {
                showToast('Invalid JSON — could not parse file.', 3000);
                _jsonObj = null;
            }
        });
    });

    // Apply button
    document.getElementById('btn-asab-import-apply').addEventListener('click', () => {
        if (!_jsonObj) { showToast('Please select a JSON file.', 2500); return; }
        if (hasExistingSystem(_hexId)) {
            document.getElementById('asab-import-confirm-hexid').textContent = _hexId;
            document.getElementById('asab-import-confirm-modal').style.display = 'flex';
            return;
        }
        doImport();
    });

    // Cancel
    document.getElementById('btn-asab-import-cancel').addEventListener('click', () => {
        document.getElementById('asab-import-modal').style.display = 'none';
    });

    // Overwrite confirmed
    document.getElementById('btn-asab-import-confirm-yes').addEventListener('click', () => {
        document.getElementById('asab-import-confirm-modal').style.display = 'none';
        doImport();
    });

    // Overwrite cancelled
    document.getElementById('btn-asab-import-confirm-no').addEventListener('click', () => {
        document.getElementById('asab-import-confirm-modal').style.display = 'none';
    });
}