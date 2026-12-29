// =============================================================================
// MGT2E_EDITOR_ADAPTER.JS — System Editor engine adapter for MgT2E
// Extracted verbatim from system_editor.js's _ENGINE_ADAPTERS.MgT2E (no logic
// changes) so CT-specific editor troubleshooting can no longer touch working
// MgT2E code by accident. Registers itself on window.SystemEditorAdapters.MgT2E;
// system_editor.js picks it up when it builds _ENGINE_ADAPTERS. Must load BEFORE
// system_editor.js (see hex_map.html script order).
//
// Shared helpers (uid/orbitIdToAU/canonType/ggTypeFrom/isMW/buildMoon/normTz/
// applyUwpSeed/clearSystemData) live in system_editor.js's closure and are only
// reachable via window.SystemEditorShared, set up by that file's own IIFE. The
// lazy SE() accessor below defers that lookup to call time (adapter methods
// only ever run long after both scripts have finished loading), so load order
// between the two files doesn't matter for these — only for the registration
// below, which system_editor.js reads synchronously while it builds
// _ENGINE_ADAPTERS.
//
// 2026-07-12: gained restoreManualFields()/backfillFromGenerated(), moved here (also verbatim)
// from system_editor.js's _restoreDisplayManualFields()/_preview() — those were the one part of
// the 2026-07-11 adapter-file split that hadn't actually moved yet (still per-engine
// if/else-if chains in system_editor.js). See _ENGINE_ADAPTERS' comment block there.
// =============================================================================

'use strict';

(function () {
    function SE() { return window.SystemEditorShared; }

    // A saved UWP string, digit by digit: starport, size, atm, hydro, pop, gov, law, "-", TL.
    // Size is matched loosely (it is taken from the body's own size field, never from here).
    const _UWP_STRING_RE = /^([A-HXY])(.)([0-9A-HJ-NP-Z])([0-9A-HJ-NP-Z])([0-9A-HJ-NP-Z])([0-9A-HJ-NP-Z])([0-9A-HJ-NP-Z])-([0-9A-HJ-NP-Z])$/;
    function _eHexDigit(c) {
        return (c >= '0' && c <= '9') ? Number(c) : 10 + 'ABCDEFGHJKLMNPQRSTUVWXYZ'.indexOf(c);
    }

    function _mgt2eUwpLockFor(body) {
        if (!body.uwp || !body._raw) return { fields: {}, mf: [] };
        // Bodies saved by older versions (the v0.13.3 and v0.18.3 test saves: every non-mainworld
        // "Planet" and most moons) hold their UWP only as the string, with no atmCode/pop/gov/...
        // fields. Without them nothing below locked, so any Edit System Save re-rolled those digits
        // (test plan B.1.1, v0.21.1). Read each missing digit from the saved string; a field that
        // is present always wins, so a body generated since then is unaffected. The string read is
        // the saved body's own (_raw.uwp): ↻ strips _raw down to the hand-set fields, so there is
        // none and only those lock, and the body still re-rolls (test plan A.2).
        const m = (typeof body._raw.uwp === 'string') ? _UWP_STRING_RE.exec(body._raw.uwp.trim()) : null;
        const raw = m ? Object.assign({
            starport: m[1],
            atmCode:  _eHexDigit(m[3]),
            hydroCode: _eHexDigit(m[4]),
            pop: _eHexDigit(m[5]),
            gov: _eHexDigit(m[6]),
            law: _eHexDigit(m[7]),
            tl:  _eHexDigit(m[8]),
        }, Object.fromEntries(Object.entries(body._raw).filter(([, v]) => v !== undefined)))
            : body._raw;
        const fields = {};
        const mf = [];
        // Phase 1 physicals — size kept when !== undefined; no _manualFields needed
        if (raw.size !== undefined) fields.size = raw.size;
        // Phase 2 atm — engine checks _manualFields.includes('atmCode')
        // Hex editor saves 'atm'; engine field is 'atmCode' — prefer edited value.
        const atmVal = raw.atm !== undefined ? raw.atm : raw.atmCode;
        if (atmVal !== undefined) { fields.atmCode = atmVal; mf.push('atmCode'); }
        // Phase 2 hydro — engine checks _manualFields.includes('hydroCode')
        const hydroVal = raw.hydro !== undefined ? raw.hydro : raw.hydroCode;
        if (hydroVal !== undefined) { fields.hydroCode = hydroVal; mf.push('hydroCode'); }
        // Phase 5 socio — generateMainworldUWP inherits via hasSocials field check;
        // generateSubordinateSocial uses _manualFields, so add to mf for both paths.
        if (raw.pop      !== undefined) { fields.pop      = raw.pop;     mf.push('pop'); }
        if (raw.popCode  !== undefined) { fields.popCode  = raw.popCode; }
        if (raw.gov      !== undefined) { fields.gov      = raw.gov;     mf.push('gov'); }
        if (raw.govCode  !== undefined) { fields.govCode  = raw.govCode; }
        if (raw.law      !== undefined) { fields.law      = raw.law;     mf.push('law'); }
        if (raw.tl       !== undefined) { fields.tl       = raw.tl;      mf.push('tl'); }
        if (raw.starport !== undefined) { fields.starport = raw.starport; mf.push('starport'); }
        return { fields, mf };
    }

    // Fields seeded from _raw for all body types so generators skip re-rolling them.
    // Guards already exist in calculateTerrestrialPhysical for density/diamKm/mass/gravity.
    // 'size' is included so moons without a UWP (which bypass _mgt2eUwpLockFor) still have
    // their size seeded — the generatePhysicals guard checks body.size === undefined.
    // meanTempK/highTempK/lowTempK are intentionally excluded: the generator's geothermal
    // pass (line ~2376 in mgt2e_world_engine.js) uses w.meanTempK as the *solar-only* base
    // and adds inherentK on top. If we seed meanTempK with the final post-geothermal value
    // from _raw, the geothermal heat is applied twice. Let the generator re-derive all three
    // from the seeded albedo, greenhouseFactor, and eccentricity instead.
    const _MGT2E_PHYS_FIELDS = [
        'size',
        'siderealHours', 'axialTilt', 'tidallyLocked', 'solarDayHours',
        'eccentricity',
        'albedo', 'greenhouseFactor',
        'density', 'diamKm', 'mass', 'gravity', 'composition',
    ];
    function _mgt2ePhysSeed(raw) {
        const fields = {}; const mf = [];
        // Excludes null, not just undefined: a Planetoid Belt (or size-0/Ring body) has
        // siderealHours/solarDayHours/axialTilt deliberately nulled by generateRotationalDynamics
        // (mgt2e_world_engine.js — rotation doesn't apply to those types). Locking a null in as
        // "manual" survives a later type/size change away from Belt, so the next Preview's
        // isManual() check skips recomputing it and leaves the real value null — crashing the
        // first .toFixed() call on it (e.g. Solar Day (Hours) logging).
        _MGT2E_PHYS_FIELDS.forEach(f => { if (raw[f] !== undefined && raw[f] !== null) { fields[f] = raw[f]; mf.push(f); } });
        return { fields, mf };
    }

    // Extended Socioeconomics (Ix, RU, GWP, WTN, IR, DR, and all profile strings) is
    // expensive to hand-tune and fully re-rolled by mgt2e_socio_engine.js on every
    // generation pass. An unrelated System Editor edit (moving an orbit, adding a gas
    // giant) would otherwise regenerate the whole system and silently reroll all of it.
    // Snapshot the mainworld's already-generated values here so the socio engine can
    // carry them forward unchanged; the user can still force a fresh roll at any time
    // via the existing right-click "Generate Socioeconomic" menu action, which operates
    // directly on stateObj.mgtSystem and never sees this snapshot.
    const _MGT2E_EXT_SOCIO_FIELDS = [
        'pValue', 'totalWorldPop', 'pcr', 'urbanPercent', 'totalUrbanPop',
        'majorCities', 'totalMajorCityPop', 'govProfile', 'factions', 'factionsData',
        'lawProfile', 'techProfile', 'culturalProfile', 'culturalQuirks',
        'economicProfile', 'starportProfile', 'militaryProfile', 'judicialSystemProfile',
        'Im', 'ecoR', 'ecoL', 'ecoI', 'ecoE', 'RU', 'pcGWP', 'WTN', 'IR', 'DR',
        'resourceRating',
    ];

    // A body's AU for the seed. An old-save body whose Orbit # is still the one readBodies
    // converted from its saved AU keeps that AU exactly (no float drift through the table);
    // once the Orbit # is changed, the AU follows it as for any other body.
    function _mgt2eBodyAu(b) {
        if (b._legacyOrbitId != null && b.orbitId === b._legacyOrbitId && b._legacyAu != null) {
            return b._legacyAu;
        }
        return b.orbitId != null ? (SE().orbitIdToAU(b.orbitId) ?? b.au ?? 1.0) : (b.au ?? 1.0);
    }

    function _mgt2eExtSocioSeedFor(raw) {
        if (!raw || raw.RU === undefined) return null;
        const snap = {};
        _MGT2E_EXT_SOCIO_FIELDS.forEach(f => { if (raw[f] !== undefined) snap[f] = raw[f]; });
        return snap;
    }

    // A hand-set life profile (typed in the hex editor, or pinned by an Earth-like expand) is a
    // manual field: generateBiospherics makes every roll, then puts the seeded profile back
    // (runBody in mgt2e_world_engine.js). It only can when the seed carries the value, so it is
    // copied from _raw whenever the body's own _manualFields lists it. A rolled profile is not
    // seeded: it is re-rolled, as before.
    function _mgt2eLifeSeed(raw, manualFields) {
        if (!raw || !Array.isArray(manualFields) || !manualFields.includes('lifeProfile')) return {};
        if (typeof raw.lifeProfile !== 'string' || !/^[0-9A-F]{4}$/i.test(raw.lifeProfile)) return {};
        return { lifeProfile: raw.lifeProfile };
    }

    window.SystemEditorAdapters = window.SystemEditorAdapters || {};
    window.SystemEditorAdapters.MgT2E = {
        detect(stateObj) {
            if (stateObj.mgtSystem && stateObj.mgtSystem.stars && stateObj.mgtSystem.stars.length > 0) {
                return { raw: stateObj.mgtSystem, engine: 'MgT2E' };
            }
            return null;
        },

        readBodies(raw, starIdByIdx) {
            const bodies = [];
            const mwRef = raw.mainworld;
            (raw.worlds || []).forEach(w => {
                if (!w || w.type === 'Empty') return;
                const isMainworld = SE().isMW(w, mwRef) || w.type === 'Mainworld';
                const rawType     = isMainworld ? 'World' : (w.type || '');
                const canon       = isMainworld ? 'World' : SE().canonType(rawType);
                const au          = w.au ?? w.orbitalRadius ?? w.distAU ?? (w.orbitId != null ? SE().orbitIdToAU(w.orbitId) : null);
                // Older saves (v0.13.3 and v0.18.3 alike) store the body's AU in `orbitId`
                // (`orbitId === au` on every body). Read as an Orbit #, every world moved on
                // any Save (Sean, 2026-12-12: convert it). Turn that AU into a real Orbit #;
                // `_legacyAu`/`_legacyOrbitId` let write() keep the saved AU exactly while the
                // Orbit # is left as converted. A fresh body with orbitId === au is a fixed
                // point of the table, so converting it gives back the same number.
                let orbitId       = w.orbitId ?? w.orbit ?? null;
                let legacyOrbit   = null;
                if (w.orbitId != null && w.au != null && w.orbitId === w.au && w.au > 0 &&
                    typeof MgT2EStellarEngine !== 'undefined' && MgT2EStellarEngine.convertAuToOrbit) {
                    orbitId     = MgT2EStellarEngine.convertAuToOrbit(w.au);
                    legacyOrbit = orbitId;
                }
                // The host's Hill limit as saved (its saved AU, eccentricity, mass, diameter and
                // the saved primary), with the engine's own formula. Each saved moon carries it
                // into the seed, and the engine keeps a saved moon while the host's limit has not
                // shrunk below it: older saves placed moons beyond the limit, and any edit to the
                // host shredded them (test plan B.1.1; Sean: "Yes, keep as saved", 2026-12-13).
                // Worked out from the saved map on every open, so nothing new is saved.
                const savedPrimary = (raw.stars || [])[0];
                const savedHill = (w.mass > 0 && w.diamKm > 0 && w.au > 0 && savedPrimary && savedPrimary.mass > 0
                    && typeof MgT2EMath !== 'undefined')
                    ? MgT2EMath.calculateHillSphereLimit(w.au, w.eccentricity, w.mass, savedPrimary.mass, w.diamKm)
                    : null;
                bodies.push({
                    _id: SE().uid('body'), type: canon,
                    ggType:        canon === 'Gas Giant' ? (w.ggType || SE().ggTypeFrom(rawType)) : null,
                    name: w.name || '', uwp: w.uwp || null, au,
                    orbitId,
                    _legacyOrbitId: legacyOrbit,
                    _legacyAu:      legacyOrbit != null ? w.au : null,
                    travelZone:    w.travelZone || w.travelCode || 'G',
                    parentStarId:  starIdByIdx(w.parentStarIdx ?? 0),
                    isMainworld,
                    // A lunar mainworld's moon carries `type: 'Mainworld'` (stamped by
                    // Bottom-Up Phase 3's mainworld election / Top-Down's fixed anchor) but
                    // never its own `isMainworld` boolean — that flag is only ever set here,
                    // from mwRef/type, mirroring the top-level `isMainworld` check above and
                    // T5's equivalent fix (CT had the same gap, fixed 2026-07-07 as OW-12).
                    // Without this, no body shows the ★ highlight, wc.mainworldRef never
                    // resolves, and the next Preview/Save re-elects an entirely new mainworld.
                    moons:         (w.moons || w.satellites || []).map(m => {
                        const moon = SE().buildMoon(
                            Object.assign({}, m, { isMainworld: !!(m.isMainworld || m.type === 'Mainworld' || SE().isMW(m, mwRef)) })
                        );
                        if (savedHill != null && m.pd != null) moon._savedHillPd = savedHill;
                        return moon;
                    }),
                    // Rings live on the planet (w.rings[]), not among its moons. Copied, so
                    // +Ring / ✕ in the editor never touch the saved map until Save.
                    rings:         (w.rings || []).map(r => Object.assign({}, r)),
                    _manualFields: w._manualFields ? [...w._manualFields] : [],
                    _raw: w,
                });
            });
            return bodies;
        },

        // Returns the MgT2E-specific seedSys fields to merge onto the common seed skeleton
        // (stars/_mainworldRef/_allowAddBodies/age/hzco) that _buildSeedSys already built.
        write(wc, starIdxById) {
            const worlds = wc.bodies.map(b => {
                const parentStarIdx = starIdxById[b.parentStarId] ?? 0;
                const engType = b.isMainworld   ? 'Mainworld'
                    : b.type === 'Gas Giant'    ? 'Gas Giant'
                    : b.type === 'Belt'         ? 'Planetoid Belt'
                    : 'Terrestrial Planet';
                // A body added this session keeps uwp null in the working copy (so its seed boxes
                // stay), but after its first Preview its _raw is a generated body
                // (backfillFromGenerated): lock its UWP fields from _raw.uwp as for a saved body.
                const lockSrc = (!b.uwp && b._raw && b._raw.type !== undefined && b._raw.uwp)
                    ? Object.assign({}, b, { uwp: b._raw.uwp }) : b;
                const { fields: uwpLock, mf: extraMF } = _mgt2eUwpLockFor(lockSrc);
                // Gas Giants: seed physical properties so sizeGasGiantBody preserves
                // diameter/mass and the Hill Sphere stays stable across Preview.
                const ggRaw = (b.type === 'Gas Giant' && b._raw) ? b._raw : null;
                const ggPhysFields = ggRaw ? {
                    ...(ggRaw.diamTerra !== undefined && { diamTerra: ggRaw.diamTerra }),
                    ...(ggRaw.diamKm    !== undefined && { diamKm:    ggRaw.diamKm    }),
                    ...(ggRaw.mass      !== undefined && { mass:      ggRaw.mass      }),
                    ...(ggRaw.gravity   !== undefined && { gravity:   ggRaw.gravity   }),
                    ...(ggRaw.density   !== undefined && { density:   ggRaw.density   }),
                } : {};
                const ggPhysMF = ggRaw
                    ? ['diamTerra', 'mass', 'gravity', 'density'].filter(f => ggRaw[f] != null)
                    : [];
                // All bodies: seed rotation/thermal so generateRotationalDynamics skips re-rolls.
                const { fields: rotFields, mf: rotMF } = _mgt2ePhysSeed(b._raw || {});
                return SE().applyUwpSeed({
                    _id:           b._id,
                    type:          engType,
                    ggType:        b.ggType  || null,
                    name:          b.name    || '',
                    uwp:           b.uwp     || null,
                    ...uwpLock,
                    ...rotFields,
                    ...ggPhysFields,
                    ..._mgt2eLifeSeed(b._raw, b._manualFields),
                    orbitId:       b.orbitId != null ? b.orbitId : null,
                    au:            _mgt2eBodyAu(b),
                    orbitalRadius: _mgt2eBodyAu(b),
                    parentStarIdx,
                    travelZone:    SE().normTz(b.travelZone),
                    // An "Inclined" or "Retrograde" world keeps its unusual orbit (only written
                    // when it has one): the orrery draws it and measures distances from it.
                    ...(b._raw && b._raw.inclination > 0 && { inclination: b._raw.inclination }),
                    ...(b._raw && b._raw.retrograde && { retrograde: true }),
                    _extSocioFrozen: _mgt2eExtSocioSeedFor(b._raw),
                    // Carried forward verbatim from the last generation, the same way moons
                    // are (below) — without this, mgt2e_world_engine.js's `w.rings = w.rings ||
                    // []` (run at the start of every satellite pass) always saw an undefined
                    // seed field and silently wiped an already-generated ring back to empty on
                    // every single Preview/Fill & Save, even with zero user edits.
                    // Since 2026-11-18 the working copy's own `rings` (editable with +Ring / ✕)
                    // is the source; `_raw.rings` is the fallback for a body that has none.
                    // Fresh copies, so the engine's push() never lands in the saved map's array.
                    // A belt never has rings (the engine skips belts in the satellite pass).
                    rings: engType === 'Planetoid Belt' ? [] :
                        (Array.isArray(b.rings) ? b.rings : ((b._raw && b._raw.rings) || []))
                        .map(r => Object.assign({}, r)),
                    moons: (b.moons || []).map(m => {
                        const { fields: mUwpLock, mf: mExtraMF } = _mgt2eUwpLockFor(m);
                        const { fields: mRotFields, mf: mRotMF } = _mgt2ePhysSeed(m._raw || {});
                        return SE().applyUwpSeed({
                            _id:          m._id,
                            type:         m.isMainworld ? 'Mainworld' : 'Satellite',
                            name:         m.name || '',
                            uwp:          m.uwp  || null,
                            ...mUwpLock,
                            ...mRotFields,
                            ..._mgt2eLifeSeed(m._raw, m._manualFields),
                            isMainworld:  !!m.isMainworld,
                            // Only written when true, so untouched moons save exactly as before.
                            ...(m.editorAdded && { editorAdded: true }),
                            // A moon read from the saved map: the host's limit as saved (readBodies).
                            ...(m._savedHillPd != null && { _savedHillPd: m._savedHillPd }),
                            pd:           m.pd,
                            pos:          m.pos,
                            eccentricity: m.eccentricity,
                            retrograde:   m.retrograde,
                            _extSocioFrozen: _mgt2eExtSocioSeedFor(m._raw),
                            _manualFields: [...(m._manualFields || []), ...mExtraMF, ...mRotMF],
                        }, m._uwpSeed);
                    }),
                    _manualFields: [...(b._manualFields || []), ...extraMF, ...rotMF, ...ggPhysMF],
                }, b._uwpSeed);
            });
            return { worlds };
        },

        run(hexId, seedSys, stateObj) {
            let newSys = null;
            // The user-added Earth-like code (Ea) is not a rules code, so a regeneration would
            // drop it. Keep it when the mainworld had it, the way an expand does; this opens the
            // Ea session in keep-the-code-only form (no orbit steering, no profile pinning: a
            // pinned profile is kept as a manual field, above).
            const keepEa = typeof beginExpandEarthlike === 'function';
            if (keepEa) beginExpandEarthlike(null, stateObj.mgt2eData, false);
            try {
                if (typeof MgT2EBottomUpGenerator !== 'undefined') {
                    newSys = MgT2EBottomUpGenerator.generateSystem(hexId, seedSys);
                }
            } finally {
                if (keepEa && typeof endExpandEarthlike === 'function') endExpandEarthlike();
            }
            if (newSys) {
                SE().clearSystemData(stateObj);
                stateObj.mgtSystem = newSys;
                stateObj.mgt2eData = newSys.mainworld || null;
                stateObj.mgtSocio  = newSys.mainworld || null;
            }
            return newSys;
        },

        // Restores true (user-edited-only) _manualFields on the generated output. uwpLockFor()/
        // physSeed()/ggPhysFields (write() above) deliberately mark every field present in a
        // body's/moon's _raw as "manually locked" so the generator won't re-roll values that are
        // only being preserved from a prior save — necessary for stability. But that same
        // _manualFields array is also what the accordion reads to highlight a field as
        // user-edited (isManual(), core.js:478). Left uncorrected, every pre-existing world's
        // fields would show as manually edited the moment the System Editor regenerates the
        // system at all, even if the user only touched one unrelated body. The working copy's
        // own _manualFields (built up only by explicit UI edits — star overrides, UWP seed
        // digits, moon pd edits, drag-reorder, etc.) is the source of truth for display purposes,
        // so copy it onto the generated output.
        restoreManualFields(wc, newSys) {
            if (!newSys.worlds) return;
            wc.bodies.forEach(wcBody => {
                const genBody = newSys.worlds.find(w => w._id === wcBody._id);
                if (!genBody) return;
                genBody._manualFields = wcBody._manualFields ? [...wcBody._manualFields] : [];
                (wcBody.moons || []).forEach(wcMoon => {
                    const genMoon = (genBody.moons || []).find(m => m._id === wcMoon._id);
                    if (genMoon) genMoon._manualFields = wcMoon._manualFields ? [...wcMoon._manualFields] : [];
                });
            });
        },

        // Backfill ONLY hillSpanPd (Hill Sphere limit, in planetary diameters) so _addMoon can
        // pick a safe orbital slot for new moons. Deliberately narrow: physSeed()/ggPhysFields
        // (write() above) treat ANY field present in a body's _raw as manually locked and stamp
        // it into _manualFields — which is also what the accordion reads to paint a field
        // yellow/italic (isManual(), core.js:478). Backfilling the full physical-field set here
        // previously caused every world's fields to show as "manually edited". hillSpanPd itself
        // isn't consumed by any of those lock helpers, so storing it is inert with respect to
        // _manualFields/highlighting.
        //
        // Also backfills moon orbital data (pd/pos/eccentricity/retrograde) so repeated Previews
        // don't keep re-rolling positions, and re-sorts each body's moon list to match the
        // engine's final (orbital-distance-sorted) order — otherwise the editor's own list
        // silently drifts out of sync with the order shown in the accordion after Save.
        backfillFromGenerated(wc, newSys) {
            if (!newSys.worlds) return;
            wc.bodies.forEach(wcBody => {
                const genBody = newSys.worlds.find(w => w._id === wcBody._id);
                if (!genBody) return;
                // A body added this session (+World/+GG/+Belt: _addBody gives it no UWP and a
                // _raw with no generated type) is seeded with nothing, so every Preview rolled
                // it fresh, and any edit that changed how many dice the generator rolls (a +GG,
                // say) gave it a new UWP before Save (test plan A.4, fixed v0.21.1). After its
                // first Preview, take its whole generated body as its _raw, so from then on
                // write() seeds and locks it like a body read from a saved map (its UWP fields
                // through _raw.uwp, see write()). wcBody.uwp stays null on purpose: it is what
                // keeps the "Seed UWP digits" boxes showing, and typing a seed digit drops this
                // _raw again so the body re-rolls once around the digit (system_editor.js).
                // Display highlighting is unaffected: restoreManualFields re-stamps the body's
                // own _manualFields after every generation, as it does for loaded bodies.
                if (!wcBody._raw || wcBody._raw.type === undefined) {
                    wcBody._raw = JSON.parse(JSON.stringify(genBody));
                }
                if (genBody.hillSpanPd !== undefined) {
                    wcBody._raw = wcBody._raw || {};
                    wcBody._raw.hillSpanPd = genBody.hillSpanPd;
                }
                if (!genBody.moons || !wcBody.moons.length) return;
                wcBody.moons.forEach(wcMoon => {
                    const genMoon = genBody.moons.find(m => m._id === wcMoon._id);
                    if (!genMoon) return;
                    if (genMoon.pd           !== undefined) wcMoon.pd           = genMoon.pd;
                    if (genMoon.pos          !== undefined) wcMoon.pos          = genMoon.pos;
                    if (genMoon.eccentricity !== undefined) wcMoon.eccentricity = genMoon.eccentricity;
                    if (genMoon.retrograde   !== undefined) wcMoon.retrograde   = genMoon.retrograde;
                });
                wcBody.moons.sort((a, b) => (a.pd ?? Infinity) - (b.pd ?? Infinity));
            });
        },
    };
})();
