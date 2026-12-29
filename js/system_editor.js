// =============================================================================
// SYSTEM_EDITOR.JS — Full System Editor
// Allows users to create star systems from scratch or structurally edit
// existing generated systems. Renders as a side panel over the System Viewer.
// =============================================================================

'use strict';

const SystemEditor = (() => {

    // ── Private state ─────────────────────────────────────────────────────────

    let _workingCopy        = null;
    let _originalCopy       = null;
    let _undoStack          = [];     // states before each edit, newest last
    let _redoStack          = [];     // states undone, newest last
    let _editorPanel        = null;
    let _pendingCreateHexId = null;
    let _dragBodyId         = null;
    let _dragStarId         = null;
    let _dragCompanionId    = null;   // _id of the companion star being dragged
    let _dragMoonId         = null;   // _id of the moon being dragged (T5 manual reorder — OW-47)
    let _dragMoonParentId   = null;   // _id of that moon's parent body
    let _previewOriginalState = null; // { hexId, existed, state } — snapshot before first Preview

    const HISTORY_CAP = 50;

    // ── Star spectral-type dropdown options ───────────────────────────────────

    const _STAR_TYPE_CHOICES = [
        { value: 'O',  label: 'O — Blue' },
        { value: 'B',  label: 'B — Blue-White' },
        { value: 'A',  label: 'A — White' },
        { value: 'F',  label: 'F — Yellow-White' },
        { value: 'G',  label: 'G — Yellow' },
        { value: 'K',  label: 'K — Orange' },
        { value: 'M',  label: 'M — Red' },
        { value: 'D',  label: 'D — White Dwarf' },
        { value: 'BD', label: 'BD — Brown Dwarf' },
    ];
    const _STAR_SUBTYPE_CHOICES = [0,1,2,3,4,5,6,7,8,9].map(n => ({ value: n, label: String(n) }));
    const _STAR_CLASS_CHOICES = [
        { value: 'Ia',  label: 'Ia — Supergiant' },
        { value: 'Ib',  label: 'Ib — Supergiant (dim)' },
        { value: 'II',  label: 'II — Bright Giant' },
        { value: 'III', label: 'III — Giant' },
        { value: 'IV',  label: 'IV — Subgiant' },
        { value: 'V',   label: 'V — Main Sequence' },
        { value: 'VI',  label: 'VI — Subdwarf' },
        { value: 'D',   label: 'D — White Dwarf' },
    ];

    // Default orbitAU seed for a newly added companion star, by separation/role. Shared by
    // _addStar() (new companion's initial orbitId) and the companion "Role" dropdown's change
    // handler (re-seeds orbitId when role changes and the user hasn't manually set one) — was
    // previously two identical object literals.
    const _ORBIT_AU_BY_SEPARATION = { Companion: 0.15, Close: 0.5, Near: 6.0, Far: 12.0 };

    // T5-only: a Companion star has no numbered orbit slot (see T5_COMPANION_AU in
    // t5_stellar_engine.js/t5_topdown_generator.js) — orbitAU is set directly instead of going
    // through _ORBIT_AU_BY_SEPARATION + orbitId like every other engine's separation labels.
    const _T5_COMPANION_AU = 0.05;

    // Returns the RAW-fixed spectral-class/subtype pairing for the two exotic star types (D —
    // White Dwarf is always class D, subtype 0; BD — Brown Dwarf is always class V, subtype 0),
    // or null for a normal spectral type. Shared by the primary star, companion star, and
    // create-dialog Type dropdowns — previously three separate copies of the same two `if`s
    // (one working copy fields, one raw <select> elements), which risked drifting out of sync
    // if the rule ever changed in only one place.
    function _exoticStarDefaults(sType) {
        if (sType === 'D')  return { sClass: 'D', subType: 0 };
        if (sType === 'BD') return { sClass: 'V', subType: 0 };
        return null;
    }

    // The Class a star should have after its Type changes from prevType to sType. Leaving D for a
    // normal type kept the Class D that D had set, so D → K saved "K0 D" (K0 V physics, as there
    // is no class D table; test plan B.2.7, 20/20). Such a star goes back to V (Sean: "Yes, reset
    // to V", 2026-12-13). A Class D picked by hand on a normal type is left alone.
    function _classAfterTypeChange(prevType, sType, sClass) {
        const exo = _exoticStarDefaults(sType);
        if (exo) return exo.sClass;
        if (prevType === 'D' && sClass === 'D') return 'V';
        return sClass;
    }

    // Star fields shown in each star's "Derived Properties" group: [field, rowLabel, unit,
    // formatter]. Drives _buildDerivedGroup() below — was previously five near-identical copies
    // of the same push-history/set/toggle-manual-field block, differing only in these four values.
    const _fmt4 = v => v != null ? parseFloat(v.toFixed(4)) : null;
    const _DERIVED_STAR_FIELDS = [
        ['mass', 'Mass:', 'M☉', _fmt4],
        ['lum',  'Lum:',  'L☉', _fmt4],
        ['diam', 'Diam:', 'D☉', _fmt4],
        ['temp', 'Temp:', 'K',  v => v != null ? Math.round(v) : null],
        ['mao',  'MAO:',  'orb', _fmt4],
    ];

    // A star's Type, Subtype or Class changed: its derived physics belonged to the old type.
    // Null means "derive from the type" (_resolveStarPhysics), so clear every derived field the
    // user did not set by hand. Without this a K8 V changed to K2 V kept K8's mass and temperature.
    function _clearDerivedStarPhysics(star) {
        const manual = star._manualFields || [];
        _DERIVED_STAR_FIELDS.forEach(([field]) => {
            if (!manual.includes(field)) star[field] = null;
        });
        // The system's HZCO came from the old star too. A non-null seed HZCO reads as a pinned
        // override, so a stale one kept the old habitable zone (an M7 V changed to F7 V kept
        // HZCO 0.08). Blank it so each engine derives it again, unless the user typed one in
        // this editing session (_hzcoTyped, set by the HZCO row; working copy only, never saved).
        if (_workingCopy && !_workingCopy._hzcoTyped) _workingCopy.hzco = null;
        // MgT2E system age comes from the primary too (Sean, 2026-12-12): a primary change rolls
        // a new one (_resolveStarPhysics), unless the user typed an age this session (_ageTyped,
        // set by the Age row; working copy only, never saved). A companion leaves age alone.
        if (_workingCopy && _workingCopy.engine === 'MgT2E' && star === _workingCopy.stars[0] &&
            !_workingCopy._ageTyped) {
            _workingCopy.age = null;
            _workingCopy._ageReroll = true;
        }
    }

    // ── ID generator ──────────────────────────────────────────────────────────

    let _nextId = 0;
    function _uid(prefix) { return `${prefix}-${++_nextId}`; }

    // ── Orbit → AU helper ─────────────────────────────────────────────────────
    // Mirrors the viewer's _orbitToAU using MgT2EData (shared by all engines).

    function _orbitIdToAU(orbitId) {
        if (orbitId == null) return null;

        // CT models orbits as discrete integer slots (0="Orbit 0"=0.2 AU, 1=0.4 AU, ...) via its
        // own ORBIT_AU table, not MgT2E's continuous per-orbit AU curve — falling through to
        // MgT2E's table below (as this used to do unconditionally) coincidentally matches at low
        // orbit numbers but isn't CT's real data, and silently breaks for a non-integer orbitId:
        // ct_bottomup_generator.js's own array lookup on such a value returns undefined (not an
        // interpolated AU), which was corrupting the body's real distAU and, downstream, the
        // hex info panel's by-distance sort order (see js/ct_bottomup_generator.js's
        // orbitalAU[Math.floor(...)] fix). Floor here too so the editor's own live "→ AU"
        // preview and drag-reorder sort agree with what the generator will actually produce.
        if (_workingCopy && _workingCopy.engine === 'CT') {
            const ctTbl = (typeof ORBIT_AU !== 'undefined') ? ORBIT_AU
                : (typeof CT_CONSTANTS !== 'undefined' ? CT_CONSTANTS.ORBIT_AU : null);
            if (!ctTbl) return null;
            const idx = Math.max(0, Math.min(Math.floor(orbitId), ctTbl.length - 1));
            return ctTbl[idx];
        }

        // T5's ORBIT_AU table starts at Orbit 0 = 0.2 AU, not 0 AU like MgT2E's — falling
        // through to the MgT2E table below (as this used to do unconditionally) silently used
        // 0 AU for T5's Orbit 0, corrupting any AU comparison that involves it (e.g.
        // _wouldReorder wrongly thinking a body moving to Orbit 0 crosses a companion sitting a
        // little inside true Orbit 0, because the comparison range started at 0 AU instead of
        // 0.2 AU). Mirrors t5_topdown_generator.js's own _initStars interpolation exactly, so
        // this editor-side preview always agrees with what the generator actually produces.
        if (_workingCopy && _workingCopy.engine === 'T5') {
            const t5Tbl = (typeof T5_Data !== 'undefined' && T5_Data.ORBIT_AU) ? T5_Data.ORBIT_AU
                : (typeof window !== 'undefined' && window.T5_Data ? window.T5_Data.ORBIT_AU : null);
            if (!t5Tbl) return null;
            const idx  = Math.max(0, Math.floor(orbitId));
            const frac = orbitId - idx;
            const lo   = t5Tbl[Math.min(idx, t5Tbl.length - 1)] || 0;
            const hi   = idx < t5Tbl.length - 1 ? t5Tbl[idx + 1] : lo;
            return lo + frac * (hi - lo);
        }

        const tbl = (window.MgT2EData && window.MgT2EData.stellar && window.MgT2EData.stellar.orbitAu) || null;
        if (!tbl) return null;
        const idx = Math.floor(orbitId);
        const frac = orbitId - idx;
        const lo = tbl[Math.min(idx, tbl.length - 1)];
        const hi = tbl[Math.min(idx + 1, tbl.length - 1)];
        return lo + frac * (hi - lo);
    }

    // ── Engine detection ──────────────────────────────────────────────────────

    function _detectEngine(stateObj) {
        if (!stateObj) return null;
        const aowDetected = _ENGINE_ADAPTERS.AoW.detect(stateObj);
        if (aowDetected) return aowDetected;
        const mgt2eDetected = _ENGINE_ADAPTERS.MgT2E.detect(stateObj);
        if (mgt2eDetected) return mgt2eDetected;
        const ctDetected = _ENGINE_ADAPTERS.CT.detect(stateObj);
        if (ctDetected) return ctDetected;
        const t5Detected = _ENGINE_ADAPTERS.T5.detect(stateObj);
        if (t5Detected) return t5Detected;
        const rttDetected = _ENGINE_ADAPTERS.RTT.detect(stateObj);
        if (rttDetected) return rttDetected;
        return null;
    }

    // ── Type helpers ──────────────────────────────────────────────────────────

    function _canonType(rawType) {
        if (!rawType) return 'World';
        const t = String(rawType).toLowerCase();
        if (t.includes('gas giant') || t.includes('jovian') || t.includes('helian') || t.includes('ice giant'))
            return 'Gas Giant';
        if (t.includes('belt') || t.includes('asteroid') || t.includes('planetoid') || t.includes('ring'))
            return 'Belt';
        return 'World';
    }

    function _ggTypeFrom(rawType) {
        const t = String(rawType || '').toLowerCase();
        if (t.includes('large') || t.includes('jovian'))                         return 'GL';
        if (t.includes('small') || t.includes('helian') || t.includes('ice'))   return 'GS';
        return 'GM';
    }

    function _isMW(w, mwRef) {
        if (!mwRef || !w) return false;
        if (w === mwRef)  return true;
        return mwRef.uwp && w.uwp && mwRef.uwp === w.uwp && mwRef.name === w.name;
    }

    // ── Manual-field helpers ──────────────────────────────────────────────────
    // markManual/clearManual (core.js) are the real, already-established mechanism generators
    // check via isManual() — see directives/project_manifest.md Phase 3 "Key Discovery". This
    // module used to push/filter _manualFields inline at every call site instead of using them
    // (a gap the manifest's Algorithms 1 and 3 each separately had to note as a correction).
    // _setManualField is the one new piece: a thin wrapper for fields with a "clear back to
    // auto" UI affordance (derived star props, UWP seed digits, moon pd), which need to mark
    // *or* clear depending on whether the field currently holds a value.
    function _setManualField(obj, field, present) {
        if (present) markManual(obj, field);
        else clearManual(obj, field);
    }

    // ── Moon builder ──────────────────────────────────────────────────────────

    function _buildMoon(m) {
        return {
            _id:           _uid('moon'),
            type:          m.isMainworld ? 'Mainworld' : (m.type || 'Satellite'),
            name:          m.name || '',
            uwp:           m.uwp  || null,
            isMainworld:   !!m.isMainworld,
            travelZone:    m.travelZone || m.zone || 'G',
            pd:            m.pd,
            pos:           m.pos,
            eccentricity:  m.eccentricity,
            retrograde:    m.retrograde,
            // Added in the System Editor (see _addMoon). Older saves have no flag = false.
            editorAdded:   !!m.editorAdded,
            _manualFields: m._manualFields ? [...m._manualFields] : [],
            _uwpSeed:      null,
            _raw:          m,
        };
    }

    // ── Shared helpers exposed to external per-engine adapter files ────────────
    // Adapter files (js/mgt2e_editor_adapter.js, future js/ct_editor_adapter.js, etc.)
    // load as separate <script> tags and can't reach this IIFE's closures directly.
    // _clearSystemData is a hoisted function declaration defined later in this file,
    // so referencing it here (before its textual definition) is safe.
    window.SystemEditorShared = {
        uid:             _uid,
        orbitIdToAU:     _orbitIdToAU,
        canonType:       _canonType,
        ggTypeFrom:      _ggTypeFrom,
        isMW:            _isMW,
        buildMoon:       _buildMoon,
        normTz:          _normTz,
        applyUwpSeed:    _applyUwpSeed,
        clearSystemData: _clearSystemData,
    };

    // ── Per-engine adapters ───────────────────────────────────────────────────
    // Each engine's own file (js/<engine>_editor_adapter.js, loaded before this one — see
    // hex_map.html) registers an adapter object on window.SystemEditorAdapters.<Engine> so
    // engine-shape knowledge never lives as an `if/else if engine === '...'` branch in this
    // file. Four methods are required, two are optional:
    //   detect(stateObj)                  -> { raw, engine } | null
    //   readBodies(raw, starIdByIdx)      -> bodies[]  (working-copy body list)
    //   write(wc, starIdxById, engStars)  -> partial seedSys fields to merge in (e.g. { worlds })
    //   run(hexId, seedSys, stateObj)     -> newSys | null  (calls the real generator, writes stateObj)
    //   restoreManualFields(wc, newSys)   -> optional; re-stamps display-only _manualFields onto
    //                                        newSys's generated bodies/moons (see
    //                                        _restoreDisplayManualFields below)
    //   backfillFromGenerated(wc, newSys) -> optional; copies generator-derived body/moon fields
    //                                        (hillSpanPd, moon pd/pos/etc.) back onto the working
    //                                        copy after a Preview (see _preview below)
    // Not every adapter defines the two optional methods (AoW/T5/RTT don't yet, matching their
    // preliminary editor-support status — see directives/project_manifest.md Section 5's
    // T5/RTT/AoW overhaul banner) — both call sites below check for the method before calling it.

    const _ENGINE_ADAPTERS = {
        // Extracted to js/mgt2e_editor_adapter.js (loaded before this file — see
        // hex_map.html), registering itself on window.SystemEditorAdapters.MgT2E.
        MgT2E: window.SystemEditorAdapters.MgT2E,

        // Extracted to js/ct_editor_adapter.js (loaded before this file — see
        // hex_map.html), registering itself on window.SystemEditorAdapters.CT.
        CT: window.SystemEditorAdapters.CT,

        // Extracted to js/t5_editor_adapter.js (loaded before this file — see
        // hex_map.html), registering itself on window.SystemEditorAdapters.T5.
        T5: window.SystemEditorAdapters.T5,

        // Extracted to js/rtt_editor_adapter.js (loaded before this file — see
        // hex_map.html), registering itself on window.SystemEditorAdapters.RTT.
        RTT: window.SystemEditorAdapters.RTT,

        // Extracted to js/aow_editor_adapter.js (loaded before this file — see
        // hex_map.html), registering itself on window.SystemEditorAdapters.AoW.
        AoW: window.SystemEditorAdapters.AoW,
    };

    // ── Build working copy from engine state ──────────────────────────────────

    function _buildWorkingCopyFromState(stateObj, hexId) {
        const found = _detectEngine(stateObj);
        if (!found) return null;
        const { raw, engine } = found;

        const stars = (raw.stars || []).map((s, i) => {
            let orbitAU = null;
            if (i > 0) {
                // s.orbitID (capital ID) is T5's own native companion-orbit field (see OW-46) —
                // distinct from s.orbitId (System Editor/seed convention). Without this fallback,
                // reopening a natively-generated T5 system reads every companion's orbit as null,
                // which sorts it to Infinity in the merged body/companion list (see OW-46-class
                // bug found 2026-07-17: new worlds sorted before companions regardless of AU).
                const slotNum = s.orbitId ?? s.orbitID ?? (typeof s.orbit === 'number' ? s.orbit : null);
                orbitAU = s.distAU ?? s.orbitAU
                    ?? (slotNum != null ? _orbitIdToAU(slotNum) : null)
                    ?? (engine === 'CT'
                        ? (s.orbit === 'Close' ? 0.05 : 10)
                        : null)
                    ?? (engine === 'RTT'
                        ? ({ Tight: 0.05, Close: 0.5, Moderate: 5, Distant: 60 }[s.orbitType] ?? 5)
                        : null);
            }
            return {
                _id:           _uid('star'),
                role:          s.role || (i === 0 ? 'Primary' : 'Companion'),
                sType:         s.type  || s.sType  || 'G',
                subType:       s.decimal != null ? s.decimal : (s.subType != null ? s.subType : 5),
                sClass:        s.size   || s.sClass || 'V',
                name:          s.name  || '',
                orbitId:       i === 0 ? null : (s.orbitId ?? s.orbitID ?? (typeof s.orbit === 'number' ? s.orbit : null)),
                orbitAU,
                parentStarId:  null,
                mass:          s.mass  ?? null,
                // CT's native star format calls this field `luminosity`, not `lum` (MgT2E's
                // convention, which this generic working-copy shape otherwise follows) — fall
                // back to it so opening Edit on a CT system doesn't show a blank Lum field for
                // perfectly valid data (see the write-side counterpart in _buildSeedSys below).
                lum:           s.lum   ?? s.luminosity ?? null,
                diam:          s.diam  ?? null,
                temp:          s.temp  ?? null,
                mao:           s.mao   ?? null,
                _manualFields: s._manualFields ? [...s._manualFields] : [],
                _raw:          s,
            };
        });

        // Back-fill parentStarId from the raw engine's parentStarIdx field.
        // Primary (index 0) stays null; every other star links to its host star's _id.
        stars.forEach((s, i) => {
            if (i === 0) return;
            const rawIdx = (s._raw && s._raw.parentStarIdx != null) ? s._raw.parentStarIdx : 0;
            s.parentStarId = (stars[rawIdx] || stars[0])._id;
        });

        const _starIdByIdx = (idx) => (stars[idx] || stars[0] || {})._id || null;
        const adapter = _ENGINE_ADAPTERS[engine];
        let bodies = [];

        if (adapter) {
            bodies = adapter.readBodies(raw, _starIdByIdx);
        }

        // Identify mainworldRef from isMainworld flags on bodies and moons
        let mainworldRef = null;
        for (const b of bodies) {
            if (b.isMainworld) { mainworldRef = b._id; break; }
            const mwMoon = (b.moons || []).find(m => m.isMainworld);
            if (mwMoon) { mainworldRef = mwMoon._id; break; }
        }
        // T5 stores its horizon value under `hzOrbit`, not the generic `hzco` every other
        // engine uses (t5_topdown_generator.js's own sys.hzOrbit, also what system_viewer.js's
        // T5 normalizer reads to draw the orrery ring) — fall back to it so reopening a T5
        // system doesn't show a permanently blank/auto HZCO box despite a real resolved value.
        return { hexId, engine, allowAddBodies: false, mainworldRef, stars, bodies,
                 age: raw.age ?? null, hzco: (raw.hzco ?? raw.hzOrbit) ?? null };
    }

    // True for a star name worth keeping: not empty, not just a spectral type ("G2 V", "M9 D",
    // "BD", "D"), not a bare role word. See _buildSeedSys.
    function _keepStarName(name) {
        const n = String(name || '').trim();
        if (!n) return false;
        if (/^(Primary|Secondary|Tertiary|Quaternary|Companion|Close|Near|Far)$/i.test(n)) return false;
        // White and brown dwarfs too, in every format they are named: the generator's "D D" /
        // "BD V" / "BD VI", the editor's own "D0 D" / "BD0 V", and older saves' "w D". These were
        // kept as real names, so a dwarf changed to K stayed "D0 D" (test plan B.2.8, 9/9; Sean:
        // "Yes, rebuild them", 2026-12-13). D/BD need a space before the class, so short real
        // names ("Div", "Dav") are still kept.
        if (/^(BD|D[A-Z]?|w\s+D|(BD|D)(\d+|\d*\s+(Ia|Ib|III|II|IV|VII|VI|V|D))|[OBAFGKMLTY]\d*(\.\d+)?\s*(Ia|Ib|III|II|IV|VII|VI|V|D)?)$/i.test(n)) return false;
        return true;
    }

    // True when a working-copy star still has the type, subtype and class it was opened with
    // (read the way _buildWorkingCopyFromState reads them). A star added in the editor has none.
    function _starTypeAsSaved(s) {
        const r = s._raw;
        if (!r || !(r.type || r.sType)) return false;
        const sub = r.decimal != null ? r.decimal : (r.subType != null ? r.subType : 5);
        return s.sType === (r.type || r.sType) && s.subType === sub && s.sClass === (r.size || r.sClass || 'V');
    }

    function _buildBlankWorkingCopy(hexId, engine, starSpec) {
        const sp     = starSpec || {};
        const sType  = sp.sType  || 'G';
        const subType = sp.subType != null ? sp.subType : 2;
        const sClass = sp.sClass || 'V';
        return {
            hexId, engine, allowAddBodies: false, mainworldRef: null,
            age: null, hzco: null,
            stars: [{
                _id: _uid('star'), role: 'Primary',
                sType, subType, sClass,
                name: `${sType}${subType}${sClass}`,
                orbitAU: null, parentStarId: null,
                mass: null, lum: null, diam: null, temp: null, mao: null,
                _manualFields: [], _raw: {},
            }],
            bodies: [],
        };
    }

    // ── History ───────────────────────────────────────────────────────────────

    // Called just BEFORE each edit, so it saves the state the edit is about to change.
    // Two stacks, not one list with an index: the old single list never held the state after
    // the last edit, so one Ctrl+Z undid two edits and Ctrl+Y never reached the last one
    // (test plan A.1, fixed v0.21.1).
    function _pushHistory() {
        _undoStack.push(JSON.parse(JSON.stringify(_workingCopy)));
        if (_undoStack.length > HISTORY_CAP) _undoStack.shift();
        _redoStack = [];
    }

    function _undo() {
        if (_undoStack.length === 0) return;
        _redoStack.push(JSON.parse(JSON.stringify(_workingCopy)));
        _workingCopy = _undoStack.pop();
        _renderAndPreview();
    }

    function _redo() {
        if (_redoStack.length === 0) return;
        _undoStack.push(JSON.parse(JSON.stringify(_workingCopy)));
        _workingCopy = _redoStack.pop();
        _renderAndPreview();
    }

    function _isDirty() {
        return JSON.stringify(_workingCopy) !== JSON.stringify(_originalCopy);
    }

    // ── Warn dialog helper ────────────────────────────────────────────────────

    function _showWarn(title, message, buttons) {
        const dlg = document.getElementById('se-warn-dialog');
        if (!dlg) return;
        dlg.style.zIndex = '9200';
        document.getElementById('se-warn-title').textContent   = title;
        document.getElementById('se-warn-message').textContent = message;
        const btnArea = document.getElementById('se-warn-buttons');
        btnArea.innerHTML = '';
        buttons.forEach(({ label, cls, onClick }) => {
            const btn = document.createElement('button');
            btn.textContent = label;
            btn.className   = cls || '';
            Object.assign(btn.style, {
                flex: '1', padding: '10px', borderRadius: '4px',
                border: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem',
            });
            btn.addEventListener('click', () => { dlg.style.display = 'none'; onClick(); });
            btnArea.appendChild(btn);
        });
        dlg.style.display = 'flex';
    }

    // ── Button factory ────────────────────────────────────────────────────────

    function _btn(label, title, onClick, highlight) {
        const b = document.createElement('button');
        b.textContent = label;
        b.title       = title;
        Object.assign(b.style, {
            background: 'transparent',
            border:     `1px solid ${highlight ? '#ffa500' : '#45a29e66'}`,
            color:      highlight ? '#ffa500' : '#8a8f94',
            padding:    '1px 5px', borderRadius: '3px',
            cursor: 'pointer', fontSize: '10px', fontFamily: 'inherit',
            flexShrink: '0', whiteSpace: 'nowrap',
        });
        b.addEventListener('click', e => { e.stopPropagation(); onClick(); });
        return b;
    }

    // ── Structural operations ─────────────────────────────────────────────────

    // "Append at the end" means "after the last WORLD" — stars (Close/Near/Far/Companion) are a
    // separate track and are deliberately ignored for this: a companion/secondary star sitting
    // at a numerically high orbit must not push a new world past it (Sean, 2026-07-23 — worlds
    // and stars don't compete for "how far out", a new world always goes right after the last
    // world regardless of where any star sits).
    //
    // A CT Captured Planet is a different case (RAW anomaly, always orbitId === null, real AU
    // can be far beyond every slot-numbered body — see OW-20) and stays covered: without
    // comparing AU among bodies, a plain `max(orbitId) + 1` could return a slot whose AU falls
    // *short* of an already-farther-out captured planet, silently inserting the new body in the
    // middle of the list instead of at the true end (OW-21).
    function _nextOrbitId(parentStarId) {
        const siblingBodies = _workingCopy.bodies.filter(b => b.parentStarId === parentStarId);
        const siblingStars  = _workingCopy.stars.filter(s => s.parentStarId === parentStarId);

        const maxBodyAU = Math.max(
            0,
            ...siblingBodies.map(b => _orbitIdToAU(b.orbitId) ?? b.au ?? b.orbitAU ?? 0)
        );

        // First body on a star: CT and T5 both start their orbit-number table at Orbit 0 = 0.2
        // AU (a real, occupiable slot — see _orbitIdToAU above), unlike MgT2E/RTT/AoW's table,
        // which starts at Orbit 0 = 0 AU (literally on the star, unusable for a world). Defaulting
        // to Orbit 1 here for every engine used to skip CT/T5's own valid innermost slot for no
        // reason.
        const isDiscrete = (_workingCopy.engine === 'CT' || _workingCopy.engine === 'T5');
        const firstBodyOrbit = isDiscrete ? 0 : 1;
        let candidate = siblingBodies.length > 0
            ? (isDiscrete
                ? Math.floor(Math.max(...siblingBodies.map(b => b.orbitId || 0))) + 1
                : Math.max(...siblingBodies.map(b => b.orbitId || 0)) + 1)
            : firstBodyOrbit;

        // Bump the candidate slot until its AU actually exceeds every sibling WORLD's (captured
        // planets included). Guarded to avoid looping forever if a CT orbit table clamps to a
        // fixed max AU short of an extreme captured-planet distance.
        let guard = 0;
        while (maxBodyAU > 0 && (_orbitIdToAU(candidate) ?? Infinity) <= maxBodyAU && guard++ < 100) {
            candidate++;
        }

        // Not an AU/ordering decision — just avoid two different objects (a world and a
        // companion/secondary star) both claiming the exact same numbered orbit slot, which
        // would render at the identical AU and visually overlap.
        const starSlots = new Set(siblingStars.map(s => Math.round(s.orbitId ?? -1)));
        guard = 0;
        while (starSlots.has(candidate) && guard++ < 100) {
            candidate++;
        }

        return candidate;
    }

    // MgT2E: a Close/Near/Far star keeps worlds out of its forbidden zone, its orbit ±1.0, wider
    // by its MAO above 0.2 (allocateOrbits, WBH). Generation never puts a world there (0 of 1,312
    // generated systems with such a star), but a star added here went to a fixed orbit and left
    // worlds inside it: 15 of 30 test hexes, 67 worlds (test plan B.2.4; Sean: "Find a clear
    // orbit", 2026-12-13). So a new or re-roled star takes the first whole orbit of its role's
    // generated range (Close 1D-1 with 0 → 0.5, Near 1D+5, Far 1D+11) whose zone holds no world
    // orbiting the same star. Worlds never move. With no clear orbit it keeps the fixed one and
    // the user is told. Returns false then.
    const _ROLE_ORBITS = { Close: [0.5, 1, 2, 3, 4, 5], Near: [6, 7, 8, 9, 10, 11], Far: [12, 13, 14, 15, 16, 17] };
    function _placeStarClear(star) {
        const choices = _ROLE_ORBITS[star.role];
        if (!_workingCopy || _workingCopy.engine !== 'MgT2E' || !choices) return true;
        const eng = (typeof MgT2EStellarEngine !== 'undefined') ? MgT2EStellarEngine : null;
        const mao = star.mao != null ? star.mao
            : (eng && typeof eng.getMAO === 'function' ? eng.getMAO(star.sType, star.subType, star.sClass) : 0);
        const half = 1.0 + (mao > 0.2 ? mao : 0);
        const worldOrbits = _workingCopy.bodies
            .filter(b => b.parentStarId === star.parentStarId && b.orbitId != null)
            .map(b => b.orbitId);
        const clear = choices.find(o => worldOrbits.every(w => w < o - half || w > o + half));
        if (clear != null) { star.orbitId = clear; return true; }
        star.orbitId = _ORBIT_AU_BY_SEPARATION[star.role];
        return false;
    }

    function _warnNoClearOrbit(star) {
        _showWarn('No Clear Orbit',
            `Every ${star.role} orbit around this star has a world within its forbidden zone ` +
            `(the star's orbit ±1). This star is at Orbit ${star.orbitId}; move it with Orbit # ` +
            'or drag and drop, or move the worlds.',
            [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
    }

    function _addStar(separation, parentStarId) {
        separation   = separation   || 'Companion';
        parentStarId = parentStarId || (_workingCopy.stars[0] || {})._id;

        // AoW design decision 3 (directives/project_manifest.md OW-9): restrict the shape at
        // build time to the 5 hierarchies aow_seed_bridge.js's mapHierarchy() actually supports
        // (Singleton/Binary/Trinary×2/Quaternary — always paired, max 4 stars), rather than
        // silently building something it can't represent. 1-3 stars are always representable
        // regardless of which existing star a new companion attaches to (both Trinary shapes are
        // covered); only the 4th star is constrained — it must pair with the most recently added
        // companion to form the Quaternary's second binary pair.
        if (_workingCopy.engine === 'AoW') {
            const companions = _workingCopy.stars.filter(s => s.role !== 'Primary');
            if (_workingCopy.stars.length >= 4) {
                _showWarn('Maximum Stars Reached',
                    'AoW supports at most 4 stars, always in paired arrangements (a Quaternary system) — ' +
                    'real multi-star systems beyond this are generally unstable. Remove a companion before adding another.',
                    [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
                return;
            }
            if (companions.length === 2 && parentStarId !== companions[1]._id) {
                _showWarn('Unsupported Star Arrangement',
                    'A 4th star in an AoW system must pair with the most recently added companion, forming a ' +
                    'second binary pair — use that companion\'s own "+Comp" button to add it.',
                    [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
                return;
            }
        }

        _pushHistory();
        // T5 companions aren't a numbered orbit slot at all (see T5_COMPANION_AU in
        // t5_stellar_engine.js/t5_topdown_generator.js — T5's ORBIT_AU table has no entry below
        // Orbit 0's 0.2 AU, so any numbered-slot value for a companion pushes outward instead of
        // inward) — seed orbitAU directly instead of orbitId for this one case.
        const isT5Companion = _workingCopy.engine === 'T5' && separation === 'Companion';
        _workingCopy.stars.push({
            _id: _uid('star'), role: separation,
            sType: 'M', subType: 0, sClass: 'V', name: 'M0V',
            orbitId: isT5Companion ? null : (_ORBIT_AU_BY_SEPARATION[separation] ?? 12.0),
            orbitAU: isT5Companion ? _T5_COMPANION_AU : null, parentStarId,
            mass: null, lum: null, diam: null, temp: null, mao: null,
            _manualFields: [], _raw: {},
        });
        const added = _workingCopy.stars[_workingCopy.stars.length - 1];
        const placed = _placeStarClear(added);
        _renderAndPreview();
        if (!placed) _warnNoClearOrbit(added);
    }

    function _addBody(parentStarId, bodyType) {
        _pushHistory();
        _workingCopy.bodies.push({
            _id: _uid('body'), type: bodyType,
            ggType:        bodyType === 'Gas Giant' ? 'GS' : null,
            name: '', uwp: null, au: null,
            orbitId:       _nextOrbitId(parentStarId),
            travelZone:    'G', parentStarId, isMainworld: false,
            moons: [], _manualFields: ['type'], _uwpSeed: null,
            _raw: _freshBodyRaw(bodyType),
        });
        _renderAndPreview();
    }

    // The _raw a body starts with before its first roll: a belt's fixed constants, else nothing.
    // A Planetoid Belt's size/gravity/temperature are fixed constants of the type (RAW), not
    // rolled or user-entered — seeded the same way automatic skeleton placement already does
    // (ct_bottomup_generator.js) so the accordion reflects the right values immediately instead
    // of waiting on a Preview round-trip through the generator.
    function _freshBodyRaw(bodyType) {
        return bodyType === 'Belt' ? { size: 0, gravity: 0, temperature: 100 } : {};
    }

    function _addMoon(parentBodyId) {
        const parent = _workingCopy.bodies.find(b => b._id === parentBodyId);
        if (!parent) return;
        _pushHistory();

        // Assign the new moon a pd (orbital distance, in planetary diameters) immediately
        // rather than leaving it undefined — an undefined pd invites the engine to free-roll
        // a position anywhere in the Hill Sphere on the next Preview, which can land it ahead
        // of existing moons. A locked, deliberately-larger slot keeps "add moon" behaving like
        // "add body" (always appended at the far end) and the engine already treats any
        // defined pd as locked (mgt2e_world_engine.js: `if (w.moons[mn].pd !== undefined)`).
        const SLOT_SPACING = 5; // simple fixed step, in planetary diameters
        const existingPds = (parent.moons || []).map(m => m.pd).filter(v => v != null);
        const lastPd = existingPds.length > 0 ? Math.max(...existingPds) : 0;
        let nextPd = lastPd + SLOT_SPACING;
        // hillSpanPd is MgT2E-only (other engines never set it, so this is a no-op for them).
        const hillLimit = parent._raw && parent._raw.hillSpanPd;
        // A slot past the Hill Sphere limit used to be kept as-is and the moon was then
        // destroyed on Save (Roche Shred). Place it inside instead, halfway between the
        // outermost moon and the limit. With no room for that (under 2.5 pd left), it goes
        // just outside the outermost moon (1.25 pd, the engine's minimum spacing), or at
        // 0.9 × the limit (min 1 pd, clear of the surface) when there are no moons; it is
        // protected, so it is kept either way. Never placed inward of an existing moon, which
        // would reorder the moons. Sean, 2026-11-18.
        let willCrowdHill = false;
        if (hillLimit != null && nextPd > hillLimit) {
            if (hillLimit - lastPd >= 2.5) {
                nextPd = (lastPd + hillLimit) / 2;
            } else {
                nextPd = lastPd > 0 ? lastPd + 1.25 : Math.max(1, hillLimit * 0.9);
                willCrowdHill = true;
            }
        }

        parent.moons.push({
            _id: _uid('moon'), type: 'Satellite',
            name: '', uwp: null, isMainworld: false,
            travelZone: 'G', _uwpSeed: null, _raw: {},
            // Added by the user here, not rolled: MgT2E never destroys it for lack of Hill
            // Sphere room (mgt2e_world_engine.js) and never trims it in favour of a rolled
            // moon (seed_restoration.js). Saved with the moon; absent in older saves = not
            // protected, as before. Sean, 2026-11-18.
            editorAdded: true,
            // hillLimit unknown (parent never previewed yet) — fall back to undefined and let
            // the engine roll a position once, same as before this fix.
            // Not added to _manualFields: locking only requires pd !== undefined (see engine
            // check above) — _manualFields is reserved for fields the user deliberately typed,
            // since it also drives the accordion's "manually edited" highlight.
            pd: hillLimit != null ? nextPd : undefined,
            _manualFields: [],
        });
        _renderAndPreview();
        // Force the parent body open so the new moon is immediately visible
        const bodyEl = _editorPanel && _editorPanel.querySelector(`details[data-body-id="${parentBodyId}"]`);
        if (bodyEl) bodyEl.open = true;

        if (willCrowdHill) {
            _showWarn('Hill Sphere Crowded',
                `This world has little room for another moon: its Hill Sphere ends at ` +
                `${hillLimit.toFixed(1)} pd, so the new moon has been placed at ${nextPd.toFixed(1)} pd. ` +
                `It will be kept when you save, and you can change its orbit (⌀) value.`,
                [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
        }
    }

    function _deleteBody(bodyId) {
        const body = _workingCopy.bodies.find(b => b._id === bodyId);
        if (!body) return;
        const moonCount = (body.moons || []).length;
        const doDelete = () => {
            _pushHistory();
            _workingCopy.bodies = _workingCopy.bodies.filter(b => b._id !== bodyId);
            const mwGone = _workingCopy.mainworldRef === bodyId ||
                (body.moons || []).some(m => m._id === _workingCopy.mainworldRef);
            if (mwGone) _workingCopy.mainworldRef = null;
            _renderAndPreview();
        };
        if (moonCount > 0) {
            _showWarn('Delete Body?',
                `This body has ${moonCount} moon${moonCount !== 1 ? 's' : ''} that will also be deleted.`,
                [
                    { label: 'Delete All', cls: 'btn-cancel', onClick: doDelete },
                    { label: 'Keep',       cls: 'btn-save',   onClick: () => {} },
                ]
            );
        } else {
            doDelete();
        }
    }

    // MgT2E rings (w.rings[]). A ring added here carries editorAdded: the engine never wipes
    // it for lack of Hill Sphere room (mgt2e_world_engine.js), the same protection as an
    // added moon (Sean, 2026-11-18). Rings have no names or ids, so they are addressed by
    // index; the seeded ring cap (seed_restoration.js) keeps exactly the rings listed here.
    function _addRing(parentBodyId) {
        const parent = _workingCopy.bodies.find(b => b._id === parentBodyId);
        if (!parent) return;
        _pushHistory();
        parent.rings = parent.rings || [];
        parent.rings.push({ editorAdded: true });
        _renderAndPreview();
        const bodyEl = _editorPanel && _editorPanel.querySelector(`details[data-body-id="${parentBodyId}"]`);
        if (bodyEl) bodyEl.open = true;
    }

    function _deleteRing(parentBodyId, ringIdx) {
        const parent = _workingCopy.bodies.find(b => b._id === parentBodyId);
        if (!parent || !parent.rings || ringIdx < 0 || ringIdx >= parent.rings.length) return;
        _pushHistory();
        parent.rings.splice(ringIdx, 1);
        _renderAndPreview();
    }

    function _deleteMoon(parentBodyId, moonId) {
        const parent = _workingCopy.bodies.find(b => b._id === parentBodyId);
        if (!parent) return;
        const moon = parent.moons.find(m => m._id === moonId);
        _pushHistory();
        parent.moons = parent.moons.filter(m => m._id !== moonId);
        if (moon && moon.isMainworld) _workingCopy.mainworldRef = null;
        _renderAndPreview();
    }

    function _deleteStar(starId) {
        if (_workingCopy.stars.length <= 1) {
            _showWarn('Cannot Delete', 'A system must have at least one star.',
                [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]
            );
            return;
        }
        // Collect the target star plus any sub-companions that orbit it
        const subStarIds    = _workingCopy.stars.filter(s => s.parentStarId === starId).map(s => s._id);
        const allDeleteIds  = new Set([starId, ...subStarIds]);
        const starBodies    = _workingCopy.bodies.filter(b => allDeleteIds.has(b.parentStarId));
        const bodyCount     = starBodies.length;
        const mwBodyIds     = new Set(starBodies.map(b => b._id));
        const mwGone        = mwBodyIds.has(_workingCopy.mainworldRef) ||
            starBodies.some(b => b.moons.some(m => m._id === _workingCopy.mainworldRef));
        const doDelete = () => {
            _pushHistory();
            _workingCopy.stars  = _workingCopy.stars.filter(s => !allDeleteIds.has(s._id));
            _workingCopy.bodies = _workingCopy.bodies.filter(b => !allDeleteIds.has(b.parentStarId));
            if (mwGone) _workingCopy.mainworldRef = null;
            _renderAndPreview();
        };
        const subStarText  = subStarIds.length > 0 ? ` (and its companion)` : '';
        const bodyText     = bodyCount > 0
            ? ` and ${bodyCount} orbiting ${bodyCount !== 1 ? 'bodies' : 'body'}` : '';
        _showWarn('Delete Star?',
            `This star${subStarText}${bodyText} will be permanently removed.`,
            [
                { label: 'Delete Star', cls: 'btn-cancel', onClick: doDelete },
                { label: 'Cancel',      cls: 'btn-save',   onClick: () => {} },
            ]
        );
    }

    function _restoreBeltType(b) {
        // At import, mainworld bodies have type forced to 'World' regardless of physical type.
        // Size 0 uniquely identifies an asteroid belt — restore the canonical type so
        // _buildSeedSys sends 'Planetoid Belt' to the generator instead of 'Terrestrial Planet'.
        const rawSize = b._raw && b._raw.size;
        if (rawSize === 0 || rawSize === '0') b.type = 'Belt';
    }

    function _setMainworld(bodyId, isMoon, parentBodyId) {
        _pushHistory();
        _workingCopy.bodies.forEach(b => {
            if (b.isMainworld) _restoreBeltType(b);
            b.isMainworld = false;
            (b.moons || []).forEach(m => { m.isMainworld = false; });
        });
        if (isMoon) {
            const parent = _workingCopy.bodies.find(b => b._id === parentBodyId);
            if (parent) {
                const moon = parent.moons.find(m => m._id === bodyId);
                if (moon) {
                    moon.isMainworld = true;
                    markManual(moon, 'isMainworld');
                }
            }
        } else {
            const body = _workingCopy.bodies.find(b => b._id === bodyId);
            if (body) {
                body.isMainworld = true;
                markManual(body, 'isMainworld');
            }
        }
        _workingCopy.mainworldRef = bodyId;
        _renderAndPreview();
    }

    function _clearMainworld(bodyId, isMoon, parentBodyId) {
        _pushHistory();
        if (isMoon) {
            const parent = _workingCopy.bodies.find(b => b._id === parentBodyId);
            if (parent) {
                const moon = parent.moons.find(m => m._id === bodyId);
                if (moon) moon.isMainworld = false;
            }
        } else {
            const body = _workingCopy.bodies.find(b => b._id === bodyId);
            if (body) { body.isMainworld = false; _restoreBeltType(body); }
        }
        _workingCopy.mainworldRef = null;
        _renderAndPreview();
    }

    function _regenerateBody(bodyId) {
        const engine = _workingCopy.engine;
        if (engine !== 'MgT2E') {
            _showWarn('Unsupported Engine',
                'Regeneration is only available for MgT2E systems.',
                [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
            return;
        }

        const hexId   = _workingCopy.hexId;
        const liveTarget = _workingCopy.bodies.find(b => b._id === bodyId);
        if (!liveTarget) return;

        // The seed is built from a copy whose target body has lost its rolled values. Built
        // from the working copy as is, the adapter seeds the target with its current UWP and
        // locks every rolled field in its _raw (_mgt2eUwpLockFor / _mgt2ePhysSeed), so the
        // generator handed it back unchanged and ↻ did nothing (test plan A.2, fixed v0.21.1).
        // Hand-set values stay: _raw keeps only the fields the body's own _manualFields names,
        // and typed UWP digits (_uwpSeed) are applied by the adapter as usual.
        const wcForSeed = JSON.parse(JSON.stringify(_workingCopy));
        const seedTarget = wcForSeed.bodies.find(b => b._id === bodyId);
        const keptRaw = {};
        (seedTarget._manualFields || []).forEach(f => {
            if (seedTarget._raw && seedTarget._raw[f] !== undefined) keptRaw[f] = seedTarget._raw[f];
        });
        seedTarget._raw = keptRaw;
        // A UWP is needed only for _mgt2eUwpLockFor to lock the hand-set UWP fields kept above.
        if (Object.keys(keptRaw).length === 0) seedTarget.uwp = null;

        const seedSys = _buildSeedSys(wcForSeed);
        _resolveStarPhysics(seedSys, engine);

        const worlds    = seedSys.worlds || [];
        const targetIdx = worlds.findIndex(w => w._id === bodyId);
        if (targetIdx === -1) return;

        // Snapshot all non-target bodies' content for post-generation restoration.
        // The generators always re-roll every body, so we pin the others manually.
        const snapshots = worlds.map((w, i) => {
            if (i === targetIdx) return null;
            return {
                uwp:        w.uwp        ?? null,
                name:       w.name       || '',
                travelZone: w.travelZone || 'G',
                ggType:     w.ggType     || null,
                moons:      w.moons      ? JSON.parse(JSON.stringify(w.moons)) : [],
            };
        });

        _pushHistory();

        if (!_previewOriginalState) {
            const orig = (typeof hexStates !== 'undefined') ? hexStates.get(hexId) : undefined;
            _previewOriginalState = {
                hexId,
                existed: orig !== undefined,
                state:   orig ? JSON.parse(JSON.stringify(orig)) : null,
            };
        }

        let stateObj = (typeof hexStates !== 'undefined' && hexStates.get(hexId))
            ? hexStates.get(hexId)
            : { hexId, type: 'SYSTEM_PRESENT' };

        // The system as it stands, to put the other bodies back from after the run (below).
        const prevMw    = stateObj.mgtSystem && stateObj.mgtSystem.mainworld;
        const prevMwKey = prevMw ? { id: prevMw._id || null, name: prevMw.name || '' } : null;
        const prevSys   = stateObj.mgtSystem ? JSON.parse(JSON.stringify(stateObj.mgtSystem)) : null;

        // A fresh roll for each click. The generator reseeds the dice from the hex
        // (reseedForHex), so even an unseeded target came out the same on every click. For this
        // one run only, a reseed of this hex uses a seed salted with the body and a per-body
        // click count. The count lives on the working copy (never saved), so the same clicks
        // give the same results, and an undone ↻ clicked again gives the same body back.
        liveTarget._regenCount = (liveTarget._regenCount || 0) + 1;
        const regenSalt = `${hexId}-regen-${bodyId}-${liveTarget._regenCount}`;
        const realReseed = window.reseedForHex;
        window.reseedForHex = (id) => {
            if (id === hexId) rng = mulberry32(hashString(masterSeed + '-' + regenSalt));
            else realReseed(id);
        };

        let newSys = null;
        try {
            newSys = _runGenerator(hexId, engine, seedSys, stateObj, _workingCopy);
        } catch (err) {
            console.error('[SystemEditor] Regenerate failed:', err);
            _showWarn('Regenerate Error',
                `The generator encountered an error:\n${err.message}`,
                [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
            return;
        } finally {
            window.reseedForHex = realReseed;
        }
        if (!newSys) return;

        // ↻ never goes through _restoreUnchangedBodies, so the carried system-level values
        // (_CARRIED_SYS_FIELDS) are put back here, on the same condition: stars, age and HZCO
        // unchanged since the last generation (or since opening).
        if (_lastGen && _lastGen.sys === _genSignature(_buildSeedSys(_workingCopy)).sys) {
            _applyCarriedSysFields(_lastGen.sysFields, newSys);
        }

        // Put every other body back exactly as it was before the click, matched by identity
        // (_id, else a unique name), never by list position (test plan A.2, fixed v0.21.1). The
        // seed locks their UWPs, but the engine re-rolls some values on every run whatever the
        // seed says (a belt's or size-0 body's albedo, and so its temperature; a life profile
        // nobody set by hand). The salted dice above would change those, so a whole copy of
        // each body from before the click replaces the generated one. stateObj.mgtSystem ===
        // newSys (same ref), so this patches the stored system too.
        const newWorlds  = newSys.worlds || [];
        const prevWorlds = prevSys ? (prevSys.worlds || []) : [];
        const findPrev = (sw) => {
            if (sw._id) { const byId = prevWorlds.find(p => p._id === sw._id); if (byId) return byId; }
            if (sw.name) { const byName = prevWorlds.filter(p => p.name === sw.name); if (byName.length === 1) return byName[0]; }
            return null;
        };
        worlds.forEach((sw, i) => {
            if (i === targetIdx) return;
            const ni = newWorlds.findIndex(w => w._id === sw._id);
            if (ni === -1) return;
            const prev = findPrev(sw);
            if (prev) {
                const copy = JSON.parse(JSON.stringify(prev));
                copy._id = sw._id;
                // A system not yet previewed carries no editor ids: give its moons the seed's,
                // by name, so the working copy can still find them.
                (copy.moons || []).forEach(m => {
                    if (m._id) return;
                    const sm = (sw.moons || []).find(x => x.name && x.name === m.name);
                    if (sm) m._id = sm._id;
                });
                newWorlds[ni] = copy;
                return;
            }
            // No earlier copy of this body (e.g. a create flow before its first Preview): keep
            // its content from the seed snapshot, found by identity.
            const snap = snapshots[i], nw = newWorlds[ni];
            if (snap.uwp  != null)               nw.uwp        = snap.uwp;
            if (snap.name)                       nw.name       = snap.name;
            if (snap.travelZone)                 nw.travelZone = snap.travelZone;
            if (snap.ggType)                     nw.ggType     = snap.ggType;
            if (snap.moons && snap.moons.length) nw.moons      = snap.moons;
        });

        // The mainworld record must point into the tree again after the copies replaced the
        // generated bodies, unless the mainworld is the regenerated body or one of its moons.
        const newTargetWorld = newWorlds.find(w => w._id === bodyId) || null;
        const mwInTarget = !!(newSys.mainworld && newTargetWorld &&
            (newSys.mainworld === newTargetWorld || (newTargetWorld.moons || []).includes(newSys.mainworld)));
        if (!mwInTarget && prevMwKey) _relinkMgT2EMainworld(newSys, stateObj, prevMwKey);
        _restoreDisplayManualFields(engine, newSys);

        // Backfill the freshly-generated target body into the working copy: its UWP and its
        // whole _raw, so the next Preview or Save seeds the new body, not the old one.
        if (newTargetWorld) {
            liveTarget.uwp  = newTargetWorld.uwp || null;
            liveTarget._raw = JSON.parse(JSON.stringify(newTargetWorld));
            if (newTargetWorld.ggType) liveTarget.ggType = newTargetWorld.ggType;
        }

        // Preserve mainworld name, finalize, and commit to hexStates — shared with
        // _generateAndCommit (see _finalizeCommittedState, below the adapter-dispatch
        // helpers, and OW-40 in directives/project_manifest.md).
        _finalizeCommittedState(hexId, stateObj);

        if (typeof SystemViewer !== 'undefined' && SystemViewer.isOpen()) {
            SystemViewer.refresh(hexId);
        }
        _captureLastGen(newSys);
        _renderEditorTree();
    }

    // Points an MgT2E system's mainworld record (newSys.mainworld, stateObj.mgt2eData/mgtSocio,
    // which the adapter's run() sets to one object) at the body or moon in newSys.worlds that
    // matches key: by _id when the key has one, else by name on a Mainworld-typed node. Needed
    // after whole bodies in the tree are swapped for copies (↻ and _restoreUnchangedBodies).
    function _relinkMgT2EMainworld(newSys, stateObj, key) {
        let found = null;
        for (const w of (newSys.worlds || [])) {
            for (const n of [w, ...(w.moons || [])]) {
                const hit = key.id ? n._id === key.id
                    : (n.name === key.name && (n.type === 'Mainworld' || n.isMainworld));
                if (hit) { found = n; break; }
            }
            if (found) break;
        }
        if (found) {
            newSys.mainworld   = found;
            stateObj.mgt2eData = found;
            stateObj.mgtSocio  = found;
        }
    }

    // ── Untouched bodies hold still between Previews (MgT2E) ──────────────────────────────
    // The generator restarts its dice from the hex on every run, and the seed locks only the UWP
    // and a short list of physical fields. So any edit that changes how many dice are rolled (a
    // +GG, +Moon, a deleted body, a GG size change) re-rolled every other body's unlocked details
    // (gases, pressure, hydro %, tectonics, life profile, resources…): one +GG changed 117 of 126
    // bodies and moons in six systems, and three mainworlds' life profiles (test plan, after
    // A.4; Sean: "Yes, fix the drift", 2026-12-12). After each generation the editor now keeps
    // what each body's seed looked like and what came out (_lastGen); on the next generation a
    // body whose seed is unchanged, while the stars, age and HZCO are unchanged too, gets its
    // previous generated body back whole, moons included. Working copy session only: cleared
    // on open and close, never saved.
    let _lastGen = null;

    // What generation is given: the system part (stars, age, HZCO, flags) and each body's seed
    // entry by _id, as JSON. Built from _buildSeedSys before _resolveStarPhysics fills it in.
    // _mainworldRef is left out of the system part: which body is the mainworld already shows
    // in that body's own seed (its type), and _restoreUnchangedBodies never swaps a body that
    // gains or loses the mainworld, so a mainworld change regenerates just those bodies.
    function _genSignature(seedSys) {
        const sysPart = Object.assign({}, seedSys);
        delete sysPart.worlds;
        delete sysPart._mainworldRef;
        const bodies = new Map();
        const names  = new Map();   // the working copy's names, for _restoreUnchangedBodies
        (seedSys.worlds || []).forEach(w => {
            if (!w._id) return;
            bodies.set(w._id, JSON.stringify(_unnamed(w)));
            names.set(w._id, { name: w.name, moons: (w.moons || []).map(m => m ? { _id: m._id, name: m.name } : null) });
        });
        return { sys: JSON.stringify(sysPart), bodies, names };
    }

    // A body's seed without its own name or its moons' names. A rename alone is not a change
    // that regenerates a body: it re-rolled the renamed world (pressure, gases, temperatures,
    // life profile, bases, taints), and renaming a moon re-rolled its host and every sibling
    // moon (test plan B.1.6; Sean: "Yes, keep as saved", 2026-12-13). _restoreUnchangedBodies
    // puts the new names back on the kept copy.
    function _unnamed(w) {
        const c = Object.assign({}, w);
        delete c.name;
        if (Array.isArray(w.moons)) c.moons = w.moons.map(m => {
            if (!m || typeof m !== 'object') return m;
            const mc = Object.assign({}, m);
            delete mc.name;
            return mc;
        });
        return c;
    }

    function _mwHostId(newSys) {
        const mw = newSys && newSys.mainworld;
        if (!mw) return null;
        const host = (newSys.worlds || []).find(w => w === mw || (w.moons || []).includes(mw));
        return host ? host._id || null : null;
    }

    // Called once a generation's backfills are done, so the signature is the one the next
    // Preview will build from an unchanged working copy.
    function _captureLastGen(newSys) {
        if (!_workingCopy || _workingCopy.engine !== 'MgT2E' || !newSys || !newSys.worlds) {
            _lastGen = null;
            return;
        }
        const sig = _genSignature(_buildSeedSys(_workingCopy));
        const bodies = new Map();
        newSys.worlds.forEach(w => { if (w._id) bodies.set(w._id, JSON.parse(JSON.stringify(w))); });
        _lastGen = {
            sys: sig.sys, bodySigs: sig.bodies, bodies,
            sysFields: _pickCarriedSysFields(newSys),
            mwId: newSys.mainworld ? newSys.mainworld._id || null : null,
            mwHost: _mwHostId(newSys),
        };
    }

    // System-level values only Orbital Allocation (allocateOrbits) sets, which the editor's
    // seeded generation skips: a zero-edit Save reset baselineOrbit to 0 (12/12 fresh hexes),
    // dropped baselineNumber (12/12) and emptied forbiddenZones (7/12). Nothing reads them after
    // generation, but a zero-edit Save must change nothing (test plan B.1.1 finding 3; Sean:
    // "Yes, carry them", 2026-12-12). They travel with _lastGen and are put back whenever the
    // stars, age and HZCO are unchanged; after a star change they describe the wrong stars, so
    // they go. A key the saved system never had (older saves) stays absent.
    const _CARRIED_SYS_FIELDS = ['baselineOrbit', 'baselineNumber', 'forbiddenZones'];

    function _pickCarriedSysFields(sys) {
        const out = {};
        if (!sys) return out;
        _CARRIED_SYS_FIELDS.forEach(k => {
            if (sys[k] !== undefined) out[k] = JSON.parse(JSON.stringify(sys[k]));
        });
        return out;
    }

    function _applyCarriedSysFields(fields, newSys) {
        if (!fields || !newSys) return;
        _CARRIED_SYS_FIELDS.forEach(k => {
            if (k in fields) newSys[k] = JSON.parse(JSON.stringify(fields[k]));
            else delete newSys[k];
        });
    }

    // Opening a saved system: the saved bodies become the "previous generation", so the first
    // Preview or Save keeps every body whose seed is unchanged exactly as saved, moons included.
    // Before, the first generation had nothing to restore from and re-rolled every body's
    // unlocked details: a zero-edit Save changed 290/290 bodies and moons on 12 fresh hexes
    // (surface distribution, hydro %, temps, pressure, gases, life profile, rings) and the
    // mainworld's bases on 9 (test plan B.1.1 finding 2; Sean: "Yes, keep as saved",
    // 2026-12-12). Each copy takes its working-copy body's _id (and its moons' _ids, by
    // position, as readBodies builds them), so the restore and the mainworld re-link match.
    // A legacy body (orbitId holding its AU) left untouched keeps that saved orbitId.
    function _primeLastGenFromSaved(wc) {
        _lastGen = null;
        if (!wc || wc.engine !== 'MgT2E') return;
        const savedState = (typeof hexStates !== 'undefined') ? hexStates.get(wc.hexId) : null;
        const savedSys   = savedState && savedState.mgtSystem;
        if (!savedSys) return;
        const bodies = new Map();
        let mwId = null, mwHost = null;
        (wc.bodies || []).forEach(b => {
            const raw = b._raw;
            if (!b._id || !raw || raw.type === undefined) return;
            const copy = JSON.parse(JSON.stringify(raw));
            copy._id = b._id;
            const wcMoons = b.moons || [];
            (copy.moons || []).forEach((m, i) => { if (wcMoons[i] && wcMoons[i]._id) m._id = wcMoons[i]._id; });
            bodies.set(b._id, copy);
            if (b.isMainworld) { mwId = b._id; mwHost = b._id; }
            const mwMoon = wcMoons.find(m => m.isMainworld);
            if (mwMoon) { mwId = mwMoon._id || null; mwHost = b._id; }
        });
        const sig = _genSignature(_buildSeedSys(wc));
        _lastGen = { sys: sig.sys, bodySigs: sig.bodies, bodies,
                     sysFields: _pickCarriedSysFields(savedSys), mwId, mwHost };
    }

    // Older saves (v0.13.3 and v0.18.3: 1,306 bodies each) name a terrestrial body 'Planet'
    // where generation writes 'Terrestrial Planet'. Same body type, so a restored legacy body
    // (which keeps its saved type) still counts as unchanged.
    function _genTypeKey(t) {
        return t === 'Planet' ? 'Terrestrial Planet' : t;
    }

    // Swaps each unchanged body in newSys back to its previous generated copy. A body is left as
    // generated when its seed changed, when its generated type changed, or when it gains or loses
    // the mainworld (an engine election must stand).
    function _restoreUnchangedBodies(curSig, newSys, stateObj) {
        if (!_lastGen || !curSig || curSig.sys !== _lastGen.sys || !newSys) return;
        _applyCarriedSysFields(_lastGen.sysFields, newSys);
        if (!newSys.worlds) return;
        const newMwHost = _mwHostId(newSys);
        const newMwId   = newSys.mainworld ? newSys.mainworld._id || null : null;
        let swappedMwHost = false;
        newSys.worlds.forEach((w, i) => {
            const id = w._id;
            if (!id || !_lastGen.bodies.has(id)) return;
            if (curSig.bodies.get(id) !== _lastGen.bodySigs.get(id)) return;
            const prev = _lastGen.bodies.get(id);
            if (_genTypeKey(prev.type) !== _genTypeKey(w.type)) return;
            const hadMw = _lastGen.mwHost === id, hasMw = newMwHost === id;
            if (hadMw !== hasMw) return;
            if (hasMw && newMwId !== _lastGen.mwId) return;
            const kept = JSON.parse(JSON.stringify(prev));
            // Names are left out of the signature (_unnamed), so a renamed body or moon is kept:
            // it takes its name from the working copy (what was typed, or the saved name), never
            // from the new generation, which re-letters moons by position (a saved "A-V-f" in
            // fifth place came back "A-V-e"). A blank name keeps the kept copy's. Moons by _id,
            // as _primeLastGenFromSaved and readBodies number them, else by position.
            const wcNames = curSig.names && curSig.names.get(id);
            if (wcNames) {
                if (wcNames.name) kept.name = wcNames.name;
                (kept.moons || []).forEach((m, mi) => {
                    if (!m) return;
                    const n = (m._id && wcNames.moons.find(x => x && x._id === m._id)) || wcNames.moons[mi];
                    if (n && n.name) m.name = n.name;
                });
            }
            newSys.worlds[i] = kept;
            if (hasMw) swappedMwHost = true;
        });
        if (swappedMwHost && newMwId) _relinkMgT2EMainworld(newSys, stateObj, { id: newMwId, name: '' });
    }

    // Insert draggedObj at targetOrbitId, shifting all items between old and new position by ±1.
    // Works on the combined pool of bodies + non-primary companion stars.
    function _insertAtOrbit(draggedObj, targetOrbitId) {
        const oldOrbit = draggedObj.orbitId;
        if (oldOrbit == null || targetOrbitId == null) return;
        // Normal CT/T5 slotted bodies must stay on integer orbit slots even if dropped onto a
        // fractional CT captured planet.
        if ((_workingCopy.engine === 'CT' && !draggedObj.isCaptured) || _workingCopy.engine === 'T5') {
            targetOrbitId = Math.floor(targetOrbitId);
        }
        if (oldOrbit === targetOrbitId) return;

        // Scoped to draggedObj's own parentStarId — a Far companion runs its own independent
        // orbit-number sequence (0..N, same range as the primary's), so without this filter,
        // dragging a primary-star body could silently shift an unrelated companion-star body's
        // orbitId whenever the two happened to share a numeric orbit value by coincidence, even
        // though the two are never shown in the same drop zone and the user never touched it.
        const nonPrimaryStars = _workingCopy.stars.slice(1);
        const pool = [
            ..._workingCopy.bodies,
            ...nonPrimaryStars,
        ].filter(obj => obj !== draggedObj && obj.orbitId != null && obj.parentStarId === draggedObj.parentStarId);

        if (_workingCopy.engine === 'MgT2E') {
            // MgT2E uses continuous fractional orbits rather than integer slots, so shifting
            // neighbours by +-1 leaps past other worlds or goes negative. Reassign the sorted
            // sequence's existing orbitId slots across the reordered items instead.
            const ordered = [draggedObj, ...pool].sort((a, b) => a.orbitId - b.orbitId);
            const slots = ordered.map(o => o.orbitId);
            const fromIdx = ordered.indexOf(draggedObj);
            const toIdx = ordered.findIndex(o => o !== draggedObj && o.orbitId === targetOrbitId);
            if (fromIdx === -1 || toIdx === -1) return;
            _pushHistory();
            ordered.splice(fromIdx, 1);
            ordered.splice(toIdx, 0, draggedObj);
            ordered.forEach((obj, i) => {
                if (obj.orbitId !== slots[i]) {
                    obj.orbitId = slots[i];
                    markManual(obj, 'orbitId');
                }
            });
            _renderAndPreview();
            return;
        }

        _pushHistory();

        if (targetOrbitId < oldOrbit) {
            // Moving inward: items in [targetOrbitId, oldOrbit - 1] shift out by +1
            pool.forEach(obj => {
                if (obj.orbitId >= targetOrbitId && obj.orbitId < oldOrbit) {
                    obj.orbitId += 1;
                    markManual(obj, 'orbitId');
                }
            });
        } else {
            // Moving outward: items in [oldOrbit + 1, targetOrbitId] shift in by -1
            pool.forEach(obj => {
                if (obj.orbitId > oldOrbit && obj.orbitId <= targetOrbitId) {
                    obj.orbitId -= 1;
                    markManual(obj, 'orbitId');
                }
            });
        }

        draggedObj.orbitId = targetOrbitId;
        markManual(draggedObj, 'orbitId');
        _renderAndPreview();
    }

    // Moves a moon to a new position within its parent's moon list (T5 manual reorder — OW-47).
    // T5 has no physical orbital-distance concept for moons (confirmed via Requirements Agent
    // ruling, directives/project_manifest.md) — only an ordinal sequence, which for a moon list
    // is simply its position in `parentBody.moons`. So reordering is a plain array splice, no
    // AU/orbitId bookkeeping and no _wouldReorder-style guard needed (unlike body/companion
    // orbit moves, there's no competing AU-derived invariant to protect), and no manual-field
    // marking either — T5's generator never reorders `satellites[]` on its own the way it
    // recalculates `orbitId`, so there's nothing here that generation could silently undo.
    function _reorderMoon(parentBody, fromIndex, toIndex) {
        if (fromIndex === toIndex) return;
        const moons = parentBody.moons;
        if (!moons || fromIndex < 0 || fromIndex >= moons.length || toIndex < 0 || toIndex >= moons.length) return;
        _pushHistory();
        const [moved] = moons.splice(fromIndex, 1);
        moons.splice(toIndex, 0, moved);
        _renderAndPreview();
    }

    // Returns true if changing item's orbitId to newOrbitId would cross a neighbor in its merged list.
    function _wouldReorder(item, isStar, newOrbitId) {
        if (newOrbitId == null) return false;
        const oldAU = _orbitIdToAU(item.orbitId) ?? item.au ?? item.orbitAU;
        const newAU = _orbitIdToAU(newOrbitId);
        if (oldAU == null || newAU == null || oldAU === newAU) return false;

        const lo = Math.min(oldAU, newAU);
        const hi = Math.max(oldAU, newAU);

        let neighbors;
        if (isStar) {
            // Companion star: neighbors are primary bodies + other companion stars
            const primaryId = (_workingCopy.stars[0] || {})._id;
            const primaryBodies = _workingCopy.bodies.filter(b => b.parentStarId === primaryId && b !== item);
            const otherComps = _workingCopy.stars.slice(1).filter(s => s !== item);
            neighbors = [...primaryBodies, ...otherComps];
        } else {
            // Body: neighbors are siblings under same star; if under primary, also include companions
            const siblings = _workingCopy.bodies.filter(b => b.parentStarId === item.parentStarId && b !== item);
            const primaryId = (_workingCopy.stars[0] || {})._id;
            const comps = item.parentStarId === primaryId
                ? _workingCopy.stars.slice(1)
                : [];
            neighbors = [...siblings, ...comps];
        }

        return neighbors.some(n => {
            const au = _orbitIdToAU(n.orbitId) ?? n.au ?? n.orbitAU;
            return au != null && au > lo && au < hi;
        });
    }

    // ── Render editor tree ────────────────────────────────────────────────────

    function _renderAndPreview() { _renderEditorTree(); _preview(); }

    function _renderEditorTree() {
        if (!_editorPanel || !_workingCopy) return;
        const treeEl = _editorPanel.querySelector('#se-body-tree');
        if (!treeEl) return;

        // Preserve open/closed state of body and star <details> elements before re-render
        const openBodyIds = new Set();
        treeEl.querySelectorAll('details[data-body-id]').forEach(el => {
            if (el.open) openBodyIds.add(el.getAttribute('data-body-id'));
        });
        const openStarIds = new Set();
        treeEl.querySelectorAll('details[data-star-id]').forEach(el => {
            if (el.open) openStarIds.add(el.getAttribute('data-star-id'));
        });
        const primaryStarOpen = !!(treeEl.querySelector('details[data-primary-star]') || {}).open;
        // A star's "Derived Properties" group too — without this, every edit in it closed it
        // (user report, 2026-11-19).
        const openDerivedStarIds = new Set();
        treeEl.querySelectorAll('details[data-derived-star-id]').forEach(el => {
            if (el.open) openDerivedStarIds.add(el.getAttribute('data-derived-star-id'));
        });
        // And the field the user had moved to, so typing can go on after the rebuild.
        const _ae = document.activeElement;
        const focusKey = (_ae && treeEl.contains(_ae)) ? _ae.getAttribute('data-se-key') : null;
        treeEl.innerHTML = '';

        const P = {
            border: '#45a29e55', text: '#c5c6c7', accent: '#66fcf1',
            sub: '#8a8f94', mw: '#ffa500', star: '#ffe082', dim: '#555e66',
        };

        // Group bodies by parent star, sorted by orbit
        const _sortAU = obj => _orbitIdToAU(obj.orbitId) ?? obj.au ?? obj.orbitAU ?? Infinity;
        const bodiesByStarId = {};
        [..._workingCopy.bodies].sort((a, b) =>
            _sortAU(a) - _sortAU(b)
        ).forEach(b => {
            const key = b.parentStarId || '_none';
            (bodiesByStarId[key] = bodiesByStarId[key] || []).push(b);
        });

        // ── Helper: labelled input row for star spectral type fields
        function _starInputRow(labelText, value, opts, onChange) {
            const row = document.createElement('div');
            Object.assign(row.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
            const lbl = document.createElement('label');
            lbl.textContent = labelText;
            Object.assign(lbl.style, { color: P.sub, minWidth: '54px' });
            const inp = document.createElement('input');
            inp.type = opts.type || 'text';
            inp.value = value != null ? value : '';
            if (opts.maxLength) inp.maxLength = opts.maxLength;
            if (opts.min != null) inp.min = String(opts.min);
            if (opts.max != null) inp.max = String(opts.max);
            if (opts.step != null) inp.step = String(opts.step);
            inp.placeholder = opts.placeholder || '';
            Object.assign(inp.style, {
                width: opts.width || '60px', background: 'transparent', border: `1px solid ${P.border}`,
                color: P.accent, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
            });
            inp.addEventListener('change', () => onChange(inp.value));
            row.append(lbl, inp);
            return row;
        }

        // ── Helper: labelled dropdown row for star spectral fields
        function _starSelectRow(labelText, currentValue, choices, disabled, onChange) {
            const row = document.createElement('div');
            Object.assign(row.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
            const lbl = document.createElement('label');
            lbl.textContent = labelText;
            Object.assign(lbl.style, { color: P.sub, minWidth: '54px' });
            const sel = document.createElement('select');
            Object.assign(sel.style, {
                background: '#0d1117', border: `1px solid ${P.border}`,
                color: disabled ? P.dim : P.accent,
                fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
                opacity: disabled ? '0.55' : '1', cursor: disabled ? 'not-allowed' : 'default',
            });
            sel.disabled = disabled;
            choices.forEach(c => {
                const opt = document.createElement('option');
                opt.value = String(c.value);
                opt.textContent = c.label;
                if (String(c.value) === String(currentValue)) opt.selected = true;
                sel.appendChild(opt);
            });
            sel.addEventListener('change', () => onChange(sel.value));
            row.append(lbl, sel);
            return row;
        }

        // ── Helper: numeric input row for derived stellar properties (null = auto-derive)
        function _derivedRow(labelText, value, unit, onSet, key) {
            const row = document.createElement('div');
            Object.assign(row.style, { display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px', fontSize: '11px' });
            const lbl = document.createElement('label');
            lbl.textContent = labelText;
            Object.assign(lbl.style, { color: P.sub, minWidth: '42px', flexShrink: '0' });

            const inp = document.createElement('input');
            inp.type = 'number'; inp.step = 'any';
            inp.value = value != null ? String(+value.toFixed(5)) : '';
            inp.placeholder = 'auto';
            if (key) inp.setAttribute('data-se-key', key);
            Object.assign(inp.style, {
                width: '78px', background: 'transparent',
                border: `1px solid ${P.border}`,
                color: value != null ? P.accent : P.dim,
                fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
            });
            inp.addEventListener('change', () => {
                const v = inp.value.trim();
                if (v === '') {
                    inp.style.color = P.dim;
                    onSet(null);
                    // No auto-preview — user is clearing fields for batch re-derivation;
                    // they'll click Preview when ready.
                } else {
                    const n = parseFloat(v);
                    if (!isNaN(n)) {
                        inp.style.color = P.accent;
                        onSet(n);
                        // Deferred: 'change' fires as focus leaves this box, before the click or
                        // Tab lands in the next one. Previewing now rebuilds the tree under that
                        // click, so focus was lost. After a tick, the rebuild sees the new focus
                        // and restores it (focusKey in _renderEditorTree).
                        setTimeout(_preview, 0);
                    }
                }
            });

            const unitSpan = document.createElement('span');
            unitSpan.textContent = unit;
            Object.assign(unitSpan.style, { color: P.dim, fontSize: '10px', minWidth: '22px' });

            const clearBtn = document.createElement('button');
            clearBtn.textContent = '×';
            clearBtn.title = 'Clear — engine auto-derives on next update';
            // Out of the Tab order, so Tab goes field to field (emptying a field clears it too).
            clearBtn.tabIndex = -1;
            Object.assign(clearBtn.style, {
                background: 'none', border: 'none', color: P.dim,
                cursor: 'pointer', fontSize: '13px', padding: '0 2px', lineHeight: '1',
            });
            clearBtn.addEventListener('click', () => {
                inp.value = ''; inp.style.color = P.dim;
                onSet(null);
                // No auto-preview — user may clear more fields before previewing.
            });

            row.append(lbl, inp, unitSpan, clearBtn);
            return row;
        }

        // ── Helper: builds one row of single-character UWP seed-digit input boxes for a
        // not-yet-generated body or moon (target._uwpSeed), filtered to `seedKeys`. Shared by
        // the body detail pad and the moon list below it — was previously two copies differing
        // only in the target object, its seedKeys list, and a slightly smaller font/padding for
        // moon cells (passed here via `cellOpts`).
        function _buildUwpSeedRow(target, seedKeys, cellOpts) {
            if (!target._uwpSeed) target._uwpSeed = { st:null, s:null, a:null, h:null, p:null, g:null, l:null, tl:null };
            const opts = cellOpts || {};
            const fontSize = opts.fontSize || '11px';
            const padding  = opts.padding  || '2px 0';

            const row = document.createElement('div');
            Object.assign(row.style, { display: 'flex', gap: '5px', alignItems: 'flex-end' });
            seedKeys.forEach(([key, lbl]) => {
                const cell = document.createElement('div');
                Object.assign(cell.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1px' });
                const cellLbl = document.createElement('span');
                cellLbl.textContent = lbl;
                Object.assign(cellLbl.style, { fontSize: '9px', color: P.dim });
                const inp = document.createElement('input');
                inp.type = 'text'; inp.maxLength = 1;
                inp.value = target._uwpSeed[key] || '';
                Object.assign(inp.style, {
                    width: '20px', textAlign: 'center', background: 'transparent',
                    border: `1px solid ${target._uwpSeed[key] ? P.accent : P.border}`,
                    color: target._uwpSeed[key] ? P.accent : P.dim,
                    fontFamily: 'inherit', fontSize, padding,
                });
                inp.addEventListener('input', () => {
                    const v = _uwpSeedFilter(key, inp.value);
                    if (inp.value !== v) inp.value = v;
                    inp.style.color = v ? P.accent : P.dim;
                    inp.style.borderColor = v ? P.accent : P.border;
                });
                inp.addEventListener('change', () => {
                    const v = _uwpSeedFilter(key, inp.value);
                    inp.value = v;
                    _pushHistory();
                    target._uwpSeed[key] = v || null;
                    const fieldName = _UWP_SEED_FIELD_MAP[key];
                    if (fieldName) _setManualField(target, fieldName, !!v);
                    // MgT2E keeps a new body's first roll in _raw so it holds still between
                    // Previews (backfillFromGenerated, test plan A.4). A seed digit is a request
                    // to roll it around that digit (hydro follows atm, and so on), so drop that
                    // roll: the next Preview rolls this body afresh with the seed and keeps that.
                    if (_workingCopy.engine === 'MgT2E' && !target.uwp &&
                        _workingCopy.bodies.includes(target)) {
                        target._raw = _freshBodyRaw(target.type);
                    }
                });
                cell.append(cellLbl, inp);
                row.appendChild(cell);
            });
            return row;
        }

        // ── Helper: builds the collapsible Derived Properties group for a star
        function _buildDerivedGroup(star) {
            const grp = document.createElement('details');
            Object.assign(grp.style, { marginTop: '4px', fontSize: '11px' });
            grp.setAttribute('data-derived-star-id', star._id);
            if (openDerivedStarIds.has(star._id)) grp.open = true;
            const sum = document.createElement('summary');
            sum.textContent = 'Derived Properties';
            Object.assign(sum.style, { cursor: 'pointer', color: P.sub, userSelect: 'none', padding: '1px 0' });
            grp.appendChild(sum);

            const pad = document.createElement('div');
            Object.assign(pad.style, { paddingLeft: '4px', paddingTop: '2px' });

            _DERIVED_STAR_FIELDS.forEach(([field, label, unit, fmt]) => {
                pad.appendChild(_derivedRow(label, fmt(star[field]), unit, val => {
                    _pushHistory(); star[field] = val;
                    _setManualField(star, field, val != null);
                }, `${star._id}:${field}`));
            });

            grp.appendChild(pad);
            return grp;
        }

        // ── Build a body <details> element (shared by primary and companion sections)
        function _buildBodyEl(body) {
            const bodyEl = document.createElement('details');
            Object.assign(bodyEl.style, {
                marginTop: '2px', border: `1px solid ${P.border}`, borderRadius: '3px',
            });
            bodyEl.setAttribute('data-body-id', body._id);
            bodyEl.draggable = true;

            bodyEl.addEventListener('dragstart', e => {
                _dragBodyId = body._id;
                _dragStarId = body.parentStarId;
                e.dataTransfer.effectAllowed = 'move';
                setTimeout(() => { bodyEl.style.opacity = '0.4'; }, 0);
            });
            bodyEl.addEventListener('dragend', () => {
                bodyEl.style.opacity = '1';
                _dragBodyId = null; _dragStarId = null;
                treeEl.querySelectorAll('[data-body-id]').forEach(el => { el.style.borderColor = P.border; });
            });
            bodyEl.addEventListener('dragover', e => {
                if (_dragCompanionId) {
                    // Companion being dragged over a primary-level body
                    if (body.parentStarId !== (_workingCopy.stars[0] || {})._id) return;
                    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
                    bodyEl.style.borderColor = P.accent;
                    return;
                }
                if (!_dragBodyId || _dragBodyId === body._id) return;
                if (body.parentStarId !== _dragStarId) { e.dataTransfer.dropEffect = 'none'; return; }
                e.preventDefault(); e.dataTransfer.dropEffect = 'move';
                bodyEl.style.borderColor = P.accent;
            });
            bodyEl.addEventListener('dragleave', () => { bodyEl.style.borderColor = P.border; });
            bodyEl.addEventListener('drop', e => {
                e.preventDefault();
                bodyEl.style.borderColor = P.border;
                if (_dragCompanionId) {
                    // Drop companion onto this body — insert companion at body's orbit
                    const comp = _workingCopy.stars.find(s => s._id === _dragCompanionId);
                    if (comp && body.parentStarId === (_workingCopy.stars[0] || {})._id) {
                        _insertAtOrbit(comp, body.orbitId);
                    }
                    return;
                }
                if (_dragBodyId && _dragBodyId !== body._id && body.parentStarId === _dragStarId) {
                    const dragBody = _workingCopy.bodies.find(b => b._id === _dragBodyId);
                    if (dragBody) _insertAtOrbit(dragBody, body.orbitId);
                }
            });

            // Summary row
            const typeLabel = body.type === 'Gas Giant'
                ? `Gas Giant (${body.ggType || '?'})`
                : (body.isMainworld ? 'Mainworld' : body.type);
            const orbitStr = body.orbitId != null ? ` ·${parseFloat(body.orbitId.toFixed(3))}` :
                             body.au != null ? ` ·${Number(body.au).toFixed(1)}AU` : '';
            const nameStr = body.name ? ` "${body.name}"` : '';
            const uwpStr  = body.uwp  ? ` ${body.uwp}` : '';

            const summary = document.createElement('summary');
            Object.assign(summary.style, {
                display: 'flex', alignItems: 'center', gap: '5px',
                padding: '3px 5px', cursor: 'pointer',
                color: body.isMainworld ? P.mw : P.text,
                listStyle: 'none', fontSize: '11px', userSelect: 'none',
            });

            const dragHandle = document.createElement('span');
            dragHandle.textContent = '≡';
            Object.assign(dragHandle.style, { color: P.dim, cursor: 'grab', marginRight: '2px', fontSize: '12px' });

            const summaryLabel = document.createElement('span');
            summaryLabel.textContent = `${body.isMainworld ? '★ ' : ''}${typeLabel}${nameStr}${uwpStr}${orbitStr}`;
            summaryLabel.style.flex = '1';

            summary.appendChild(dragHandle);
            summary.appendChild(summaryLabel);

            const isMW = body.isMainworld;
            if (body.type !== 'Gas Giant') {
                summary.appendChild(_btn(
                    isMW ? '★MW' : '☆MW',
                    isMW ? 'Remove mainworld flag' : 'Set as mainworld',
                    () => isMW ? _clearMainworld(body._id, false, null) : _setMainworld(body._id, false, null),
                    isMW
                ));
            }
            if (body.type !== 'Belt') {
                summary.appendChild(_btn('+Moon', 'Add moon', () => _addMoon(body._id)));
            }
            // MgT2E keeps rings on the planet (w.rings[]), so only it gets +Ring; CT rings are
            // size-R moons typed into a moon's Size box instead.
            if (body.type !== 'Belt' && _workingCopy.engine === 'MgT2E') {
                summary.appendChild(_btn('+Ring', 'Add ring', () => _addRing(body._id)));
            }
            summary.appendChild(_btn('↻', 'Regenerate this body', () => _regenerateBody(body._id)));
            summary.appendChild(_btn('✕', 'Delete body', () => _deleteBody(body._id)));
            bodyEl.appendChild(summary);

            // Detail pad
            const detailPad = document.createElement('div');
            Object.assign(detailPad.style, { padding: '4px 8px 4px 12px' });

            // Name input
            const nameRow = document.createElement('div');
            Object.assign(nameRow.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
            const nameLbl = document.createElement('label');
            nameLbl.textContent = 'Name:';
            Object.assign(nameLbl.style, { color: P.sub, minWidth: '38px' });
            const nameInput = document.createElement('input');
            nameInput.type = 'text'; nameInput.value = body.name || '';
            Object.assign(nameInput.style, {
                flex: '1', background: 'transparent', border: `1px solid ${P.border}`,
                color: P.accent, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
            });
            nameInput.addEventListener('change', () => {
                _pushHistory(); body.name = nameInput.value;
                summaryLabel.textContent = `${body.isMainworld ? '★ ' : ''}${typeLabel}${body.name ? ` "${body.name}"` : ''}${uwpStr}${orbitStr}`;
                // Every other field's change handler calls this to regenerate+commit the working
                // copy into hexStates (_preview → _generateAndCommit → _finalizeCommittedState,
                // which is what actually copies a mainworld's name onto stateObj.name) — this one
                // didn't, so a renamed mainworld's new name never reached hexStates.name (what
                // exportSystemJson/the hex accordion actually read) until some other field
                // happened to be edited afterward, or Preview/Fill & Save was clicked separately.
                _renderAndPreview();
            });
            nameRow.append(nameLbl, nameInput);
            detailPad.appendChild(nameRow);

            // Orbit # input
            const orbitRow = document.createElement('div');
            Object.assign(orbitRow.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
            const orbitLbl = document.createElement('label');
            orbitLbl.textContent = 'Orbit #:';
            Object.assign(orbitLbl.style, { color: P.sub, minWidth: '38px' });
            const isCtOrbitSlot = _workingCopy.engine === 'CT';
            // CT and T5 both place slotted bodies into a fixed 20-slot integer array (star.orbits[0..19]
            // in t5_topdown_generator.js's _initStars, matching CT's own ORBIT_AU array lookup).
            // CT captured planets (body.isCaptured) and MgT2E bodies allow fractional orbits.
            const isDiscreteOrbitSlot = (isCtOrbitSlot && !body.isCaptured) || _workingCopy.engine === 'T5';

            const orbitInput = document.createElement('input');
            orbitInput.type = 'number'; orbitInput.value = body.orbitId != null ? parseFloat(body.orbitId.toFixed(3)) : '';
            orbitInput.min = '0';
            orbitInput.step = isDiscreteOrbitSlot ? '1' : '0.001';
            orbitInput.placeholder = 'auto';
            Object.assign(orbitInput.style, {
                width: '60px', background: 'transparent', border: `1px solid ${P.border}`,
                color: P.accent, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
            });
            orbitInput.addEventListener('change', () => {
                let newOrbitId = orbitInput.value !== '' ? parseFloat(orbitInput.value) : null;
                if (isDiscreteOrbitSlot && newOrbitId != null) newOrbitId = Math.round(newOrbitId);
                if (_wouldReorder(body, false, newOrbitId)) {
                    orbitInput.value = body.orbitId != null ? parseFloat(body.orbitId.toFixed(3)) : '';
                    _showWarn('Use Drag & Drop',
                        'Reorder orbital bodies by dragging and dropping.',
                        [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
                    return;
                }
                _pushHistory();
                body.orbitId = newOrbitId;
                markManual(body, 'orbitId');
                _renderAndPreview();
            });
            const orbitAuSpan = document.createElement('span');
            const _bodyAu = _orbitIdToAU(body.orbitId);
            const _capSuffix = (isCtOrbitSlot && body.isCaptured) ? ' (captured)' : '';
            orbitAuSpan.textContent = (_bodyAu != null ? `→ ${_bodyAu.toFixed(2)} AU` : '') + _capSuffix;
            Object.assign(orbitAuSpan.style, { color: P.dim, fontSize: '11px' });
            orbitRow.append(orbitLbl, orbitInput, orbitAuSpan);
            detailPad.appendChild(orbitRow);

            // Gas Giant size (CT only — RAW Book 3/6 has just two tiers, no Medium: a 1D roll
            // of 1-3 is Large, 4-6 is Small, rules/ct_data.js CT_BODY_SIZES.GG). Never had a UI
            // control before — ggType was fixed at creation ('+GG' always defaults to Small) or
            // read from a previously-generated body (readOrbitSlots in ct_editor_adapter.js,
            // fixed 2026-07-12 to compare against 'Small' instead of 'S' — see OW-23; the old
            // comparison never matched, so an existing Small Gas Giant was always silently
            // misread as Large, and re-saving without touching it would have flipped it).
            if (body.type === 'Gas Giant' && _workingCopy.engine === 'CT') {
                const ggRow = document.createElement('div');
                Object.assign(ggRow.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
                const ggLbl = document.createElement('label');
                ggLbl.textContent = 'Size:';
                Object.assign(ggLbl.style, { color: P.sub, minWidth: '38px' });
                const ggSel = document.createElement('select');
                Object.assign(ggSel.style, {
                    background: '#0d1117', border: `1px solid ${P.border}`,
                    color: P.accent, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
                });
                [['GL', 'Large'], ['GS', 'Small']].forEach(([val, label]) => {
                    const opt = document.createElement('option');
                    opt.value = val; opt.textContent = label;
                    if ((body.ggType || 'GL') === val) opt.selected = true;
                    ggSel.appendChild(opt);
                });
                ggSel.addEventListener('change', () => {
                    _pushHistory();
                    body.ggType = ggSel.value;
                    // Gas Giant mass/gravity are hardcoded-by-size constants at CT skeleton
                    // placement (ct_world_engine.js: 2.5G/300 Earth masses Large, 0.8G/50
                    // Small) — not derived from a formula — so update them to match the new
                    // size here, rather than leaving the old size's values locked in via
                    // _ctUwpLockFor's unconditional GG mass/gravity/diamKm preservation.
                    body._raw = body._raw || {};
                    body._raw.gravity = ggSel.value === 'GS' ? 0.8 : 2.5;
                    body._raw.mass    = ggSel.value === 'GS' ? 50  : 300;
                    // Diameter is randomly rolled per-size (ct_physical_library.js /
                    // ct_bottomup_generator.js both only roll when `!body.diamKm`) — clear the
                    // old one so the next Preview rolls a fresh, size-appropriate diameter
                    // instead of carrying forward a value scaled for the previous size.
                    delete body._raw.diamKm;
                    _renderAndPreview();
                });
                ggRow.append(ggLbl, ggSel);
                detailPad.appendChild(ggRow);
            }

            // Gas Giant size (MgT2E — three tiers per rules/mgt2e_data.js
            // satellites.significantMoonQuantity: SGG/MGG/LGG, unlike CT's two. Never had a UI
            // control before — ggType was fixed at creation ('+GG' always defaults to 'GS') or
            // read from a previously-generated body. Unlike CT (hardcoded-by-size constants),
            // MgT2E's sizeGasGiantBody (mgt2e_world_engine.js) dice-rolls diamTerra/mass/gravity/
            // density per size, guarded by isManual() — so instead of hardcoding new values here,
            // clear the old size's physical fields from _raw so the next Preview rolls fresh,
            // size-appropriate ones instead of carrying forward values scaled for the old size.
            if (body.type === 'Gas Giant' && _workingCopy.engine === 'MgT2E') {
                const ggRow = document.createElement('div');
                Object.assign(ggRow.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
                const ggLbl = document.createElement('label');
                ggLbl.textContent = 'Size:';
                Object.assign(ggLbl.style, { color: P.sub, minWidth: '38px' });
                const ggSel = document.createElement('select');
                Object.assign(ggSel.style, {
                    background: '#0d1117', border: `1px solid ${P.border}`,
                    color: P.accent, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
                });
                [['GS', 'Small'], ['GM', 'Medium'], ['GL', 'Large']].forEach(([val, label]) => {
                    const opt = document.createElement('option');
                    opt.value = val; opt.textContent = label;
                    if ((body.ggType || 'GS') === val) opt.selected = true;
                    ggSel.appendChild(opt);
                });
                ggSel.addEventListener('change', () => {
                    _pushHistory();
                    body.ggType = ggSel.value;
                    body._raw = body._raw || {};
                    delete body._raw.diamTerra;
                    delete body._raw.diamKm;
                    delete body._raw.diameterStr;
                    delete body._raw.mass;
                    delete body._raw.gravity;
                    delete body._raw.density;
                    delete body._raw.composition;
                    delete body._raw.uwpGG;
                    _renderAndPreview();
                });
                ggRow.append(ggLbl, ggSel);
                detailPad.appendChild(ggRow);
            }

            // Gas Giant size (T5 — two tiers, no Medium, per t5_topdown_generator.js's
            // generateGasGiantStats: a 2D6 roll of 2-3 is Small (size letter M/N), 4-12 is Large
            // (size letter P-X) — same two-tier shape as CT, different roll table. Never had a UI
            // control before — ggType was fixed at creation ('+GG' always defaults to 'GS') or
            // read from a previously-generated body (t5_editor_adapter.js's readBodies, via the
            // shared ggTypeFrom helper). `_t5BodySeed` (t5_editor_adapter.js) already turns
            // ggType back into the `'Small Gas Giant'`/`'Large Gas Giant'` type string T5's
            // generator expects — the round-trip already worked, only the control was missing.
            // `_t5UwpLockFor` carries `_raw.size` forward unconditionally once a body has a uwp
            // (so a re-save doesn't reroll an already-generated GG's size letter) — without
            // clearing it here, changing tiers via this dropdown would keep the OLD tier's size
            // letter (e.g. a Small's 'M'/'N' surviving into a Large body), which
            // calculateT5PhysicalStats (t5_world_engine.js) would then read via fromEHex() as a
            // wildly wrong diameter for the new tier. diamKm isn't manual-locked by
            // _t5UwpLockFor, so it re-derives from the fresh size letter on the next Preview
            // without needing to be cleared explicitly, but it's cleared anyway for consistency
            // with CT/MgT2E's own reset list above and defensiveness against future lock changes.
            if (body.type === 'Gas Giant' && _workingCopy.engine === 'T5') {
                const ggRow = document.createElement('div');
                Object.assign(ggRow.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
                const ggLbl = document.createElement('label');
                ggLbl.textContent = 'Size:';
                Object.assign(ggLbl.style, { color: P.sub, minWidth: '38px' });
                const ggSel = document.createElement('select');
                Object.assign(ggSel.style, {
                    background: '#0d1117', border: `1px solid ${P.border}`,
                    color: P.accent, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
                });
                [['GL', 'Large'], ['GS', 'Small']].forEach(([val, label]) => {
                    const opt = document.createElement('option');
                    opt.value = val; opt.textContent = label;
                    if ((body.ggType || 'GS') === val) opt.selected = true;
                    ggSel.appendChild(opt);
                });
                ggSel.addEventListener('change', () => {
                    _pushHistory();
                    body.ggType = ggSel.value;
                    body._raw = body._raw || {};
                    delete body._raw.size;
                    delete body._raw.diamKm;
                    delete body._raw.gravity;
                    delete body._raw.mass;
                    delete body._raw.massEarths;
                    delete body._raw.density;
                    _renderAndPreview();
                });
                ggRow.append(ggLbl, ggSel);
                detailPad.appendChild(ggRow);
            }

            if (body.uwp) {
                const uwpRow = document.createElement('div');
                Object.assign(uwpRow.style, { fontSize: '11px', color: P.sub, marginBottom: '2px' });
                uwpRow.textContent = `UWP: ${body.uwp}`;
                detailPad.appendChild(uwpRow);
            }

            // UWP seed boxes — only for newly added terrestrial/mainworld bodies (no generated UWP yet).
            // CT, MgT2E, and T5 Planetoid Belts are also allowed in (starport/pop/gov/law/tl only —
            // see seedKeys below): unlike a Gas Giant, a belt's population isn't forced to 0 in any
            // of the three (CT: rules/ct_data.js's FORCED_ZERO_POP.TYPES omits 'Planetoid Belt';
            // MgT2E: generateSubordinateSocial/mgt2e_socio_engine.js has no belt-type exclusion for
            // pop/gov/law/starport/tl either; T5: generateT5SubordinateUWP/t5_topdown_generator.js
            // only forces size/atm/hydro to 0 for type==='Belt', pop/starport/gov/law/tl all roll
            // normally), matching all three editions' allowance for belt outposts/colonies — so its
            // social digits are meaningful to seed in all three.
            const isEditableBelt = body.type === 'Belt' &&
                (_workingCopy.engine === 'CT' || _workingCopy.engine === 'MgT2E' || _workingCopy.engine === 'T5');
            if (!body.uwp && body.type !== 'Gas Giant' && (body.type !== 'Belt' || isEditableBelt)) {
                const seedSection = document.createElement('div');
                Object.assign(seedSection.style, { marginTop: '4px', marginBottom: '3px' });
                const seedLabel = document.createElement('div');
                seedLabel.textContent = 'Seed UWP digits (optional):';
                Object.assign(seedLabel.style, { fontSize: '10px', color: P.dim, marginBottom: '2px' });
                seedSection.appendChild(seedLabel);
                // A belt's size/atm/hydro are RAW-fixed constants (always 0), not user choices —
                // omit those three digit boxes so they can't be typo'd into a non-zero override.
                const seedKeys = isEditableBelt
                    ? [['st','St'],['p','P'],['g','G'],['l','L'],['tl','TL']]
                    : [['st','St'],['s','S'],['a','A'],['h','H'],['p','P'],['g','G'],['l','L'],['tl','TL']];
                seedSection.appendChild(_buildUwpSeedRow(body, seedKeys));
                detailPad.appendChild(seedSection);
            }
            if (body.travelZone && body.travelZone !== 'G') {
                const zoneRow = document.createElement('div');
                Object.assign(zoneRow.style, {
                    fontSize: '11px', marginBottom: '2px',
                    color: body.travelZone === 'Red' ? '#ff6b6b' : '#ffa500',
                });
                zoneRow.textContent = `Zone: ${body.travelZone}`;
                detailPad.appendChild(zoneRow);
            }

            // Moons
            if (body.moons && body.moons.length > 0) {
                const moonHeader = document.createElement('div');
                Object.assign(moonHeader.style, {
                    fontSize: '10px', color: P.sub, marginTop: '4px', marginBottom: '2px',
                    textTransform: 'uppercase', letterSpacing: '0.5px',
                });
                moonHeader.textContent = `Moons (${body.moons.length})`;
                detailPad.appendChild(moonHeader);

                const moonContainer = document.createElement('div');
                Object.assign(moonContainer.style, {
                    borderLeft: `1px solid ${P.border}`, marginLeft: '8px', paddingLeft: '8px', marginTop: '2px',
                });
                const isT5 = _workingCopy.engine === 'T5';
                body.moons.forEach((moon, moonIdx) => {
                    const moonRow = document.createElement('div');
                    Object.assign(moonRow.style, { display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px', fontSize: '11px' });

                    // T5 has no physical orbital-distance concept for moons — only an ordinal
                    // sequence (Requirements Agent ruling, OW-47). Give T5 moons a drag handle
                    // to manually reorder within `body.moons` instead of the pd number field
                    // shown below for every other engine.
                    if (isT5) {
                        const dragHandle = document.createElement('span');
                        dragHandle.textContent = '≡';
                        dragHandle.title = 'Drag to reorder';
                        Object.assign(dragHandle.style, { color: P.dim, cursor: 'grab', fontSize: '12px', flexShrink: '0' });
                        moonRow.appendChild(dragHandle);
                        moonRow.draggable = true;
                        moonRow.addEventListener('dragstart', e => {
                            _dragMoonId = moon._id;
                            _dragMoonParentId = body._id;
                            e.dataTransfer.effectAllowed = 'move';
                            setTimeout(() => { moonRow.style.opacity = '0.4'; }, 0);
                        });
                        moonRow.addEventListener('dragend', () => {
                            moonRow.style.opacity = '1';
                            _dragMoonId = null; _dragMoonParentId = null;
                            moonContainer.querySelectorAll(':scope > div').forEach(el => { el.style.borderColor = ''; });
                        });
                        moonRow.addEventListener('dragover', e => {
                            if (!_dragMoonId || _dragMoonId === moon._id || _dragMoonParentId !== body._id) return;
                            e.preventDefault(); e.dataTransfer.dropEffect = 'move';
                            moonRow.style.border = `1px solid ${P.accent}`;
                        });
                        moonRow.addEventListener('dragleave', () => { moonRow.style.border = ''; });
                        moonRow.addEventListener('drop', e => {
                            e.preventDefault();
                            moonRow.style.border = '';
                            if (!_dragMoonId || _dragMoonParentId !== body._id) return;
                            const fromIdx = body.moons.findIndex(m => m._id === _dragMoonId);
                            if (fromIdx === -1) return;
                            _reorderMoon(body, fromIdx, moonIdx);
                        });
                    }

                    const moonNameInput = document.createElement('input');
                    moonNameInput.type = 'text'; moonNameInput.value = moon.name || '';
                    moonNameInput.placeholder = moon.isMainworld ? '★ Mainworld Moon' : 'Moon name…';
                    Object.assign(moonNameInput.style, {
                        flex: '1', background: 'transparent', border: `1px solid ${P.border}`,
                        color: moon.isMainworld ? P.mw : P.sub, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
                    });
                    // Same gap as the body-level Name input above — a renamed mainworld moon's
                    // new name never reached hexStates.name without this.
                    moonNameInput.addEventListener('change', () => { _pushHistory(); moon.name = moonNameInput.value; _renderAndPreview(); });
                    const isMoonMW = moon.isMainworld;
                    moonRow.appendChild(moonNameInput);
                    moonRow.appendChild(_btn(
                        isMoonMW ? '★MW' : '☆MW',
                        isMoonMW ? 'Remove mainworld flag' : 'Set moon as mainworld',
                        () => isMoonMW ? _clearMainworld(moon._id, true, body._id) : _setMainworld(moon._id, true, body._id),
                        isMoonMW
                    ));
                    moonRow.appendChild(_btn('✕', 'Delete moon', () => _deleteMoon(body._id, moon._id)));
                    moonContainer.appendChild(moonRow);

                    // Orbit distance (pd) — directly editable, same pattern as the star
                    // Derived Properties fields. Clearing hands the moon back to the engine
                    // to roll a fresh position on the next Preview. Not shown for T5 — T5 has
                    // no physical orbital-distance concept for moons (OW-47); reordering above
                    // is the only relevant "position" a T5 moon has.
                    if (!isT5) moonContainer.appendChild(_derivedRow(
                        'Orbit (⌀):',
                        moon.pd != null ? Math.round(moon.pd * 100) / 100 : null,
                        'pd',
                        val => {
                            _pushHistory();
                            // Must assign `undefined`, not `null` — mgt2e_world_engine.js checks
                            // `pd !== undefined` to decide whether to re-roll a position; `null`
                            // would incorrectly be treated as "already positioned at null".
                            moon.pd = (val == null) ? undefined : val;
                            _setManualField(moon, 'pd', val != null);
                        }
                    ));

                    // UWP seed boxes for newly added moons (no generated UWP yet)
                    if (!moon.uwp) {
                        const moonSeedKeys = [['st','St'],['s','S'],['a','A'],['h','H'],['p','P'],['g','G'],['l','L'],['tl','TL']];
                        const moonSeedRow = _buildUwpSeedRow(moon, moonSeedKeys, { fontSize: '10px', padding: '1px 0' });
                        Object.assign(moonSeedRow.style, { marginBottom: '4px', marginLeft: '2px' });
                        moonContainer.appendChild(moonSeedRow);
                    }
                });
                detailPad.appendChild(moonContainer);
            }

            // Rings (MgT2E) — listed after the moons; each can be deleted.
            if (_workingCopy.engine === 'MgT2E' && body.type !== 'Belt' && body.rings && body.rings.length > 0) {
                const ringHeader = document.createElement('div');
                Object.assign(ringHeader.style, {
                    fontSize: '10px', color: P.sub, marginTop: '4px', marginBottom: '2px',
                    textTransform: 'uppercase', letterSpacing: '0.5px',
                });
                ringHeader.textContent = `Rings (${body.rings.length})`;
                detailPad.appendChild(ringHeader);

                const ringContainer = document.createElement('div');
                Object.assign(ringContainer.style, {
                    borderLeft: `1px solid ${P.border}`, marginLeft: '8px', paddingLeft: '8px', marginTop: '2px',
                });
                body.rings.forEach((ring, ringIdx) => {
                    const ringRow = document.createElement('div');
                    Object.assign(ringRow.style, { display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px', fontSize: '11px' });
                    const ringLbl = document.createElement('span');
                    ringLbl.textContent = `Ring ${ringIdx + 1}${ring.editorAdded ? ' (added)' : ''}`;
                    Object.assign(ringLbl.style, { flex: '1', color: P.sub });
                    ringRow.appendChild(ringLbl);
                    ringRow.appendChild(_btn('✕', 'Delete ring', () => _deleteRing(body._id, ringIdx)));
                    ringContainer.appendChild(ringRow);
                });
                detailPad.appendChild(ringContainer);
            }

            bodyEl.appendChild(detailPad);
            if (openBodyIds.has(body._id)) bodyEl.open = true;
            return bodyEl;
        }

        // ── Build a companion block (expandable <details> header + nested body container)
        function _buildCompanionBlock(star) {
            const block = document.createElement('div');
            Object.assign(block.style, { marginTop: '2px' });

            // Companion header as <details> — expand to edit spectral type and orbit
            const compDetails = document.createElement('details');
            Object.assign(compDetails.style, { border: `1px solid ${P.border}`, borderRadius: '3px' });
            compDetails.setAttribute('data-star-id', star._id);
            compDetails.draggable = true;
            if (openStarIds.has(star._id)) compDetails.open = true;

            const compSummary = document.createElement('summary');
            Object.assign(compSummary.style, {
                display: 'flex', alignItems: 'center', gap: '5px',
                padding: '4px 6px', cursor: 'pointer',
                background: '#0d1117', listStyle: 'none', userSelect: 'none',
            });

            const compDragHandle = document.createElement('span');
            compDragHandle.textContent = '≡';
            compDragHandle.title = 'Drag to reorder in orbit list — bodies follow';
            Object.assign(compDragHandle.style, { color: P.dim, cursor: 'grab', fontSize: '12px', flexShrink: '0' });
            compSummary.appendChild(compDragHandle);

            const compOrbitStr = () => star.orbitId != null ? ` ·${parseFloat(star.orbitId.toFixed(3))}` :
                                       // toFixed(2) — a T5 companion's fixed 0.05 AU rounds to "0.1" at
                                       // 1 decimal place, disagreeing with the detail row's more precise display.
                                       star.orbitAU != null ? ` ·${Number(star.orbitAU).toFixed(2)}AU` : '';
            const compLabel = document.createElement('span');
            compLabel.textContent = `⊙ ${star.role}: ${star.sType}${star.subType}${star.sClass}${compOrbitStr()}`;
            Object.assign(compLabel.style, { color: P.star, fontWeight: 'bold', fontSize: '12px', flex: '1' });
            compSummary.appendChild(compLabel);

            // CT: only a Far companion has its own orbit sequence (CT_COMPANION_ORBIT_TABLE) —
            // a Close companion occupies a single slot inside the primary's own sequence and
            // structurally can't have orbiting bodies of its own (see OW-18/OW-19). Hide the
            // add-body buttons for a Close CT companion rather than let the user create bodies
            // that have nowhere valid to round-trip through.
            if (_workingCopy.engine !== 'CT' || star.role === 'Far') {
                compSummary.appendChild(_btn('+World', 'Add terrestrial world', () => _addBody(star._id, 'World')));
                compSummary.appendChild(_btn('+GG',    'Add gas giant',         () => _addBody(star._id, 'Gas Giant')));
                compSummary.appendChild(_btn('+Belt',  'Add planetoid belt',    () => _addBody(star._id, 'Belt')));
            }
            if (star.role !== 'Companion' && _workingCopy.engine !== 'CT') {
                compSummary.appendChild(_btn('+Comp', 'Add companion star to this secondary', () => _addStar('Companion', star._id)));
            }
            compSummary.appendChild(_btn('Del★',   'Delete this star',      () => _deleteStar(star._id)));
            compDetails.appendChild(compSummary);

            // Companion drag events (on the <details> element)
            compDetails.addEventListener('dragstart', e => {
                _dragCompanionId = star._id;
                e.dataTransfer.effectAllowed = 'move';
                setTimeout(() => { compDetails.style.opacity = '0.4'; }, 0);
            });
            compDetails.addEventListener('dragend', () => {
                compDetails.style.opacity = '1';
                _dragCompanionId = null;
                treeEl.querySelectorAll('[data-star-id]').forEach(el => { el.style.outline = 'none'; });
                treeEl.querySelectorAll('[data-body-id]').forEach(el => { el.style.borderColor = P.border; });
            });
            compDetails.addEventListener('dragover', e => {
                if (!_dragCompanionId || _dragCompanionId === star._id) return;
                e.preventDefault(); e.dataTransfer.dropEffect = 'move';
                compDetails.style.outline = `1px solid ${P.accent}`;
            });
            compDetails.addEventListener('dragleave', () => { compDetails.style.outline = 'none'; });
            compDetails.addEventListener('drop', e => {
                e.preventDefault();
                compDetails.style.outline = 'none';
                if (_dragCompanionId && _dragCompanionId !== star._id) {
                    const draggedComp = _workingCopy.stars.find(s => s._id === _dragCompanionId);
                    if (draggedComp) _insertAtOrbit(draggedComp, star.orbitId);
                }
            });

            // Companion edit inputs (visible when <details> is expanded)
            const compDetailPad = document.createElement('div');
            Object.assign(compDetailPad.style, { padding: '4px 8px 6px 12px' });

            const updateCompLabel = () => { compLabel.textContent = `⊙ ${star.role}: ${star.sType}${star.subType}${star.sClass}${compOrbitStr()}`; };

            const _compIsExotic = (star.sType === 'D' || star.sType === 'BD');
            compDetailPad.appendChild(_starSelectRow('Type:', star.sType, _STAR_TYPE_CHOICES, false, val => {
                _pushHistory();
                star.sClass = _classAfterTypeChange(star.sType, val, star.sClass);
                star.sType = val;
                const exo = _exoticStarDefaults(val);
                if (exo) star.subType = exo.subType;
                markManual(star, 'sType');
                _clearDerivedStarPhysics(star);
                _renderAndPreview();
            }));
            compDetailPad.appendChild(_starSelectRow('Subtype:', star.subType, _STAR_SUBTYPE_CHOICES, _compIsExotic, val => {
                _pushHistory(); star.subType = parseInt(val);
                markManual(star, 'subType');
                _clearDerivedStarPhysics(star);
                _renderAndPreview();
            }));
            compDetailPad.appendChild(_starSelectRow('Class:', star.sClass, _STAR_CLASS_CHOICES, _compIsExotic, val => {
                _pushHistory(); star.sClass = val;
                markManual(star, 'sClass');
                _clearDerivedStarPhysics(star);
                _renderAndPreview();
            }));

            // Role / separation selector. CT has no "Companion" or "Near" separation category —
            // CT_COMPANION_ORBIT_TABLE (rules/ct_data.js) only ever produces Close, a rolled
            // numeric orbit slot, or Far — so those two options are hidden for CT to stop a
            // manually-added star (via +Secondary) from being set to a role CT rules don't
            // recognize, which was silently possible even after +Comp itself was removed (OW-17).
            const _isCT          = _workingCopy.engine === 'CT';
            const _roleChoices   = _isCT ? ['Close', 'Far'] : ['Companion', 'Close', 'Near', 'Far'];
            const sepRow = document.createElement('div');
            Object.assign(sepRow.style, { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', fontSize: '11px' });
            const sepLbl = document.createElement('label');
            sepLbl.textContent = 'Role:';
            Object.assign(sepLbl.style, { color: P.sub, minWidth: '54px' });
            const sepSel = document.createElement('select');
            Object.assign(sepSel.style, {
                background: '#0d1117', border: `1px solid ${P.border}`,
                color: P.accent, fontFamily: 'inherit', fontSize: '11px', padding: '2px 4px',
            });
            _roleChoices.forEach(opt => {
                const o = document.createElement('option');
                o.value = opt; o.textContent = opt;
                if ((star.role || (_isCT ? 'Far' : 'Companion')) === opt) o.selected = true;
                sepSel.appendChild(o);
            });
            sepSel.addEventListener('change', () => {
                _pushHistory();
                star.role = sepSel.value;
                // The HZCO counts the primary's Companions' luminosity, so a star moving into or
                // out of Companion changes it; the old value stayed (6/6 such changes, e.g. 2.311
                // kept where generation gives 2.814; test plan B.2.6; Sean: "Yes, recalculate",
                // 2026-12-13). Blank it so it is derived again, as a type change does, unless
                // the user typed one this session. Other role changes derive the same value.
                if (!_workingCopy._hzcoTyped) _workingCopy.hzco = null;
                let placed = true;
                if (!star._manualFields.includes('orbitId')) {
                    if (_workingCopy.engine === 'T5' && sepSel.value === 'Companion') {
                        // No numbered orbit slot for a T5 companion — see _T5_COMPANION_AU above.
                        star.orbitId = null;
                        star.orbitAU = _T5_COMPANION_AU;
                    } else {
                        star.orbitId = _ORBIT_AU_BY_SEPARATION[sepSel.value] ?? star.orbitId;
                        star.orbitAU = null;
                        placed = _placeStarClear(star);
                    }
                }
                updateCompLabel();
                _renderAndPreview();
                if (!placed) _warnNoClearOrbit(star);
            });
            sepRow.append(sepLbl, sepSel);
            compDetailPad.appendChild(sepRow);

            const compOrbitRow = _starInputRow('Orbit #:', star.orbitId != null ? parseFloat(star.orbitId.toFixed(3)) : null, { type: 'number', min: '0', step: '0.5', width: '60px', placeholder: 'auto' }, val => {
                const newOrbitId = val !== '' ? parseFloat(val) : null;
                if (_wouldReorder(star, true, newOrbitId)) {
                    _showWarn('Use Drag & Drop',
                        'Reorder orbital bodies by dragging and dropping.',
                        [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
                    return;
                }
                _pushHistory();
                star.orbitId = newOrbitId;
                markManual(star, 'orbitId');
                _renderAndPreview();
            });
            const compOrbitAuSpan = document.createElement('span');
            // Companion with no numbered orbit slot (T5 — see T5_COMPANION_AU in
            // t5_stellar_engine.js/t5_topdown_generator.js): fall back to the fixed orbitAU set
            // at generation/creation time instead of showing nothing.
            const _compAu = _orbitIdToAU(star.orbitId) ?? star.orbitAU;
            compOrbitAuSpan.textContent = _compAu != null ? `→ ${_compAu.toFixed(2)} AU` : '';
            Object.assign(compOrbitAuSpan.style, { color: P.dim, fontSize: '11px' });
            compOrbitRow.appendChild(compOrbitAuSpan);
            compDetailPad.appendChild(compOrbitRow);
            compDetailPad.appendChild(_buildDerivedGroup(star));
            compDetails.appendChild(compDetailPad);
            block.appendChild(compDetails);

            // Companion body container (lighter connector, one indent deeper)
            // Interleave bodies and any sub-companions (stars that orbit this star), sorted by AU
            const compBodies    = bodiesByStarId[star._id] || [];
            const compSubStars  = _workingCopy.stars.filter(s => s.parentStarId === star._id);
            const compMerged    = [
                ...compBodies.map(b   => ({ kind: 'body',      item: b, sortKey: _sortAU(b) })),
                ...compSubStars.map(s => ({ kind: 'companion', item: s, sortKey: _sortAU(s) })),
            ].sort((a, b) => a.sortKey - b.sortKey);

            const compBodyContainer = document.createElement('div');
            Object.assign(compBodyContainer.style, {
                borderLeft: `1px solid ${P.border}`,
                marginLeft: '14px', paddingLeft: '6px',
                marginTop: '2px', marginBottom: '4px',
            });
            if (compMerged.length === 0) {
                const empty = document.createElement('div');
                Object.assign(empty.style, { padding: '3px 4px', color: P.dim, fontSize: '11px', fontStyle: 'italic' });
                empty.textContent = 'No bodies in orbit';
                compBodyContainer.appendChild(empty);
            } else {
                compMerged.forEach(({ kind, item }) => {
                    if (kind === 'companion') {
                        compBodyContainer.appendChild(_buildCompanionBlock(item));
                    } else {
                        compBodyContainer.appendChild(_buildBodyEl(item));
                    }
                });
            }
            block.appendChild(compBodyContainer);
            return block;
        }

        // ── System-level properties (age, hzco) — shown above the star tree
        const sysPropsEl = document.createElement('div');
        Object.assign(sysPropsEl.style, {
            padding: '4px 6px 6px', marginBottom: '6px',
            borderBottom: `1px solid ${P.border}`,
        });
        const sysPropTitle = document.createElement('div');
        sysPropTitle.textContent = 'System Properties';
        Object.assign(sysPropTitle.style, { color: P.sub, fontSize: '10px', marginBottom: '4px', letterSpacing: '0.04em' });
        sysPropsEl.appendChild(sysPropTitle);

        const fmt4sys = v => v != null ? parseFloat(v.toFixed(4)) : null;
        sysPropsEl.appendChild(_derivedRow('Age:', _workingCopy.age != null ? parseFloat(_workingCopy.age.toFixed(2)) : null, 'Gyr', val => {
            _pushHistory(); _workingCopy.age = val;
            _workingCopy._ageTyped = val != null;
        }));
        // CT has no continuous HZCO formula — its "HZ Orbit" is the single RAW-table orbit
        // number classified 'H' (ZONE_H_TABLE), so label it distinctly from MgT2E/T5/RTT/AoW's
        // HZCO (sqrt(lum)-derived orbit position). Same field/editing mechanics either way:
        // blank = engine auto-derives, typed value = pinned override (see ct_bottomup_generator.js
        // generateSystemOrbits's hzOverride param).
        const hzLabel = _workingCopy.engine === 'CT' ? 'HZ Orbit:' : 'HZCO:';
        sysPropsEl.appendChild(_derivedRow(hzLabel, fmt4sys(_workingCopy.hzco), 'orb', val => {
            _pushHistory(); _workingCopy.hzco = val;
            _workingCopy._hzcoTyped = val != null;
        }));
        treeEl.appendChild(sysPropsEl);

        // ── Render primary star + merged orbit list
        const primaryStar = _workingCopy.stars[0];
        const companions  = _workingCopy.stars.filter(s => s.parentStarId === primaryStar._id);

        const primaryEl = document.createElement('div');
        Object.assign(primaryEl.style, { marginBottom: '6px' });

        // Primary star header as <details> — expand to edit spectral type
        const primaryDetails = document.createElement('details');
        Object.assign(primaryDetails.style, {
            border: `1px solid ${P.border}`, borderRadius: '3px', marginBottom: '2px',
        });
        primaryDetails.setAttribute('data-primary-star', '');
        if (primaryStarOpen) primaryDetails.open = true;

        const primarySummary = document.createElement('summary');
        Object.assign(primarySummary.style, {
            display: 'flex', alignItems: 'center', gap: '5px',
            padding: '4px 6px', cursor: 'pointer',
            background: '#0d1117', listStyle: 'none', userSelect: 'none',
        });
        const primaryLabel = document.createElement('span');
        primaryLabel.textContent = `★ Primary: ${primaryStar.sType}${primaryStar.subType}${primaryStar.sClass}`;
        Object.assign(primaryLabel.style, { color: P.star, fontWeight: 'bold', fontSize: '12px', flex: '1' });
        primarySummary.appendChild(primaryLabel);
        primarySummary.appendChild(_btn('+World', 'Add terrestrial world', () => _addBody(primaryStar._id, 'World')));
        primarySummary.appendChild(_btn('+GG',    'Add gas giant',         () => _addBody(primaryStar._id, 'Gas Giant')));
        primarySummary.appendChild(_btn('+Belt',  'Add planetoid belt',    () => _addBody(primaryStar._id, 'Belt')));
        // CT has no discretionary "Companion" placement — real CT companions only arise from
        // the Binary/Trinary Nature roll at generation time, placed via CT_COMPANION_ORBIT_TABLE
        // (Close / a rolled numeric orbit slot / Far), not a freeform orbitId. Offering +Comp
        // for CT wrote a companion the CT engine's own orbit-ordering logic couldn't interpret,
        // producing mismatched ordering across the Edit panel, orrery, and accordion.
        if (_workingCopy.engine !== 'CT') {
            primarySummary.appendChild(_btn('+Comp', 'Add companion star to primary', () => _addStar('Companion', primaryStar._id)));
        }
        primarySummary.appendChild(_btn('+Secondary', 'Add secondary star (Close/Near/Far)', () => _addStar('Far', primaryStar._id)));
        primaryDetails.appendChild(primarySummary);

        // Primary star edit inputs (visible when <details> is expanded)
        const primaryDetailPad = document.createElement('div');
        Object.assign(primaryDetailPad.style, { padding: '4px 8px 6px 12px' });
        const _primaryIsExotic = (primaryStar.sType === 'D' || primaryStar.sType === 'BD');
        primaryDetailPad.appendChild(_starSelectRow('Type:', primaryStar.sType, _STAR_TYPE_CHOICES, false, val => {
            _pushHistory();
            primaryStar.sClass = _classAfterTypeChange(primaryStar.sType, val, primaryStar.sClass);
            primaryStar.sType = val;
            const exo = _exoticStarDefaults(val);
            if (exo) primaryStar.subType = exo.subType;
            markManual(primaryStar, 'sType');
            _clearDerivedStarPhysics(primaryStar);
            _renderAndPreview();
        }));
        primaryDetailPad.appendChild(_starSelectRow('Subtype:', primaryStar.subType, _STAR_SUBTYPE_CHOICES, _primaryIsExotic, val => {
            _pushHistory(); primaryStar.subType = parseInt(val);
            markManual(primaryStar, 'subType');
            _clearDerivedStarPhysics(primaryStar);
            _renderAndPreview();
        }));
        primaryDetailPad.appendChild(_starSelectRow('Class:', primaryStar.sClass, _STAR_CLASS_CHOICES, _primaryIsExotic, val => {
            _pushHistory(); primaryStar.sClass = val;
            markManual(primaryStar, 'sClass');
            _clearDerivedStarPhysics(primaryStar);
            _renderAndPreview();
        }));
        primaryDetailPad.appendChild(_buildDerivedGroup(primaryStar));
        primaryDetails.appendChild(primaryDetailPad);
        primaryEl.appendChild(primaryDetails);

        // Merged list: primary bodies + companions sorted by AU (ascending)
        const primaryBodies = bodiesByStarId[primaryStar._id] || [];
        const mergedItems = [
            ...primaryBodies.map(b => ({ kind: 'body',      item: b, sortKey: _sortAU(b) })),
            ...companions.map(s    => ({ kind: 'companion', item: s, sortKey: _sortAU(s) })),
        ].sort((a, b) => a.sortKey - b.sortKey);

        const primaryBodyContainer = document.createElement('div');
        Object.assign(primaryBodyContainer.style, {
            borderLeft: `2px solid ${P.border}`,
            marginLeft: '14px', paddingLeft: '6px',
            marginTop: '2px', marginBottom: '4px',
        });

        if (mergedItems.length === 0) {
            const empty = document.createElement('div');
            Object.assign(empty.style, { padding: '3px 4px', color: P.dim, fontSize: '11px', fontStyle: 'italic' });
            empty.textContent = 'No bodies in orbit';
            primaryBodyContainer.appendChild(empty);
        }

        mergedItems.forEach(({ kind, item }) => {
            if (kind === 'companion') {
                primaryBodyContainer.appendChild(_buildCompanionBlock(item));
            } else {
                primaryBodyContainer.appendChild(_buildBodyEl(item));
            }
        });

        primaryEl.appendChild(primaryBodyContainer);
        treeEl.appendChild(primaryEl);

        if (focusKey) {
            const back = treeEl.querySelector(`[data-se-key="${CSS.escape(focusKey)}"]`);
            if (back) back.focus();
        }
    }

    // ── Build editor panel ────────────────────────────────────────────────────

    function _buildPanel() {
        if (_editorPanel) { _editorPanel.remove(); _editorPanel = null; }

        // Sit below the System Viewer header — getBoundingClientRect forces a layout reflow
        // so the canvas top is accurate even before a paint frame.
        const _svCanvas  = document.querySelector('#system-viewer-overlay canvas');
        const _topOffset = _svCanvas ? Math.round(_svCanvas.getBoundingClientRect().top) : 0;

        _editorPanel = document.createElement('div');
        _editorPanel.id = 'se-editor-panel';
        Object.assign(_editorPanel.style, {
            position: 'fixed', top: `${_topOffset}px`, right: '0',
            width: '340px', height: `calc(100% - ${_topOffset}px)`,
            background: '#0a0e14f2', borderLeft: '1px solid #45a29e66',
            display: 'flex', flexDirection: 'column',
            zIndex: '9100',
            fontFamily: '"Share Tech Mono", "Courier New", monospace',
            fontSize: '12px', color: '#c5c6c7', boxSizing: 'border-box',
        });

        // Header
        const header = document.createElement('div');
        Object.assign(header.style, {
            padding: '8px 10px', borderBottom: '1px solid #45a29e55', flexShrink: '0',
        });
        const titleLine = document.createElement('div');
        titleLine.textContent = 'SYSTEM EDITOR';
        Object.assign(titleLine.style, {
            color: '#66fcf1', fontWeight: 'bold', fontSize: '13px', marginBottom: '2px',
        });
        const subLine = document.createElement('div');
        subLine.textContent = `${_workingCopy.hexId}  ·  ${_workingCopy.engine}`;
        Object.assign(subLine.style, { color: '#8a8f94', fontSize: '11px' });
        header.append(titleLine, subLine);
        _editorPanel.appendChild(header);

        // Tree
        const treeEl = document.createElement('div');
        treeEl.id = 'se-body-tree';
        Object.assign(treeEl.style, { flex: '1', overflowY: 'auto', padding: '8px' });
        _editorPanel.appendChild(treeEl);

        // Footer
        const footer = document.createElement('div');
        Object.assign(footer.style, {
            padding: '8px 10px', borderTop: '1px solid #45a29e55',
            display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: '0',
        });

        // "Allow engine to add bodies" checkbox
        const addBodiesWrap = document.createElement('label');
        Object.assign(addBodiesWrap.style, {
            display: 'flex', alignItems: 'center', gap: '6px',
            fontSize: '11px', color: '#8a8f94', cursor: 'pointer',
        });
        const addBodiesChk = document.createElement('input');
        addBodiesChk.type    = 'checkbox';
        addBodiesChk.checked = !!(_workingCopy.allowAddBodies);
        Object.assign(addBodiesChk.style, { cursor: 'pointer' });
        addBodiesChk.addEventListener('change', () => {
            _workingCopy.allowAddBodies = addBodiesChk.checked;
        });
        const addBodiesLbl = document.createElement('span');
        addBodiesLbl.textContent = 'Allow engine to add additional bodies';
        addBodiesWrap.append(addBodiesChk, addBodiesLbl);
        footer.appendChild(addBodiesWrap);

        // Buttons row
        const btnRow = document.createElement('div');
        Object.assign(btnRow.style, { display: 'flex', gap: '8px' });
        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = 'Cancel';
        cancelBtn.className   = 'btn-cancel';
        Object.assign(cancelBtn.style, {
            flex: '1', padding: '8px', borderRadius: '4px', border: 'none',
            cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem',
        });
        cancelBtn.addEventListener('click', close);
        btnRow.appendChild(cancelBtn);

        const previewBtn = document.createElement('button');
        previewBtn.textContent = 'Preview';
        previewBtn.className   = 'btn-cancel';
        Object.assign(previewBtn.style, {
            flex: '1', padding: '8px', borderRadius: '4px', border: 'none',
            cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem',
        });
        previewBtn.addEventListener('click', _preview);
        btnRow.appendChild(previewBtn);

        const fillSaveBtn = document.createElement('button');
        fillSaveBtn.textContent = 'Save';
        fillSaveBtn.className   = 'btn-save';
        Object.assign(fillSaveBtn.style, {
            flex: '2', padding: '8px', borderRadius: '4px', border: 'none',
            cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem',
            background: '#45a29e', color: '#0a0e14',
        });
        fillSaveBtn.addEventListener('click', _fillAndSave);
        btnRow.appendChild(fillSaveBtn);

        footer.appendChild(btnRow);

        _editorPanel.appendChild(footer);
        document.body.appendChild(_editorPanel);
        _renderEditorTree();
    }

    // ── Keyboard handler ──────────────────────────────────────────────────────

    function _onKeyDown(e) {
        const isUndo = (e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey;
        const isRedo = (e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey));
        if (isUndo) { e.preventDefault(); e.stopPropagation(); _undo(); }
        if (isRedo) { e.preventDefault(); e.stopPropagation(); _redo(); }
    }

    // ── Fill & Save ───────────────────────────────────────────────────────────

    // For a fresh blank creation (no user-supplied bodies), force the mainworld
    // travel zone to Green regardless of what the generator computed from its
    // randomly-seeded UWP. Called after every generator run when working copy
    // has no bodies.
    function _forceGreenTravelZone(stateObj) {
        const dataKeys   = ['mgt2eData', 't5Data', 'ctData', 'rttData'];
        const systemKeys = ['mgtSystem', 't5System', 'ctSystem', 'rttSystem'];
        dataKeys.forEach(k => { if (stateObj[k]) stateObj[k].travelZone = 'Green'; });
        systemKeys.forEach(k => {
            const sys = stateObj[k];
            if (sys && Array.isArray(sys.worlds)) {
                const mw = sys.worlds.find(w => w.isMainworld);
                if (mw) mw.travelZone = 'Green';
            }
        });
    }

    // Maps a UWP seed digit key to the field name it represents. Shared between _applyUwpSeed
    // (applied to the transient seed body sent to the generator) and the UWP seed box UI
    // handlers (which mark the same field manual on the persistent working-copy body/moon, so
    // _restoreDisplayManualFields can later report it back to the accordion as user-edited).
    const _UWP_SEED_FIELD_MAP = { st: 'starport', s: 'size', a: 'atmCode', h: 'hydroCode', p: 'pop', g: 'gov', l: 'law', tl: 'tl' };

    // Filters a single typed character to the set a UWP seed digit box accepts for `key`.
    // Every digit is a hex nibble (0-9A-F) except starport (a full letter A-Z) and — CT only —
    // the size digit, which also accepts Book 6's satellite size codes 'S' (Small) and 'R'
    // (Ring). Both mean size 0 but are distinct labels the engine carries through everywhere it
    // reads `.size` (ct_bottomup_generator.js's LGG/SGG/Terrestrial satellite size rolls;
    // ct_physical_library.js/ct_world_engine.js already treat size==='S'/'R' as size-0-equivalent
    // wherever they read it — real dice rolls produce these values today). Without this, typing
    // S or R into the Size box was silently stripped, and even if it got through,
    // _applyUwpSeed's generic parseInt(ch, 16) would have discarded it anyway (OW-22). Gated to
    // CT specifically — other engines don't use this convention for a manually-typed seed digit.
    function _uwpSeedFilter(key, raw) {
        const up = (raw || '').toUpperCase();
        if (key === 'st') return up.replace(/[^A-Z]/g, '');
        if (key === 's' && _workingCopy && _workingCopy.engine === 'CT') return up.replace(/[^0-9A-FSR]/g, '');
        return up.replace(/[^0-9A-F]/g, '');
    }

    // Applies user-entered UWP seed digits to a seed body object in-place.
    // Sets numeric properties and records locked fields in _manualFields.
    // Returns the mutated seedBody for chaining.
    function _applyUwpSeed(seedBody, uwpSeed) {
        if (!uwpSeed) return seedBody;
        const mf = seedBody._manualFields = seedBody._manualFields || [];
        // Starport is a letter (A–X), not a hex digit — handle separately
        if (uwpSeed.st) {
            const sp = uwpSeed.st.toUpperCase();
            if (/^[A-Z]$/.test(sp)) {
                seedBody.starport = sp;
                if (!mf.includes('starport')) mf.push('starport');
            }
        }
        // Size ('s') is handled ahead of the generic hex-digit loop below: CT's satellite size
        // can be the non-hex codes 'S' (Small) or 'R' (Ring) — both size-0-equivalent, see
        // _uwpSeedFilter's comment — which the UI already restricts to CT working copies, so a
        // pass-through here is inert for other engines (their input boxes never produce it).
        if (uwpSeed.s === 'S' || uwpSeed.s === 'R') {
            seedBody.size = uwpSeed.s;
            if (!mf.includes('size')) mf.push('size');
        }

        const pairs = [
            ['s', 'size'], ['a', 'atmCode'], ['h', 'hydroCode'],
            ['p', 'pop'],  ['g', 'gov'],     ['l', 'law'], ['tl', 'tl'],
        ];
        pairs.forEach(([key, prop]) => {
            if (key === 's' && (uwpSeed.s === 'S' || uwpSeed.s === 'R')) return; // handled above
            const ch = uwpSeed[key];
            if (!ch) return;
            const val = parseInt(ch, 16);
            if (isNaN(val)) return;
            seedBody[prop] = val;
            if (prop === 'atmCode')   seedBody.atm   = val;
            if (prop === 'hydroCode') seedBody.hydro = val;
            if (!mf.includes(prop)) mf.push(prop);
        });
        return seedBody;
    }

    // Pre-pass: derives missing stellar physics on a seedSys (in-place) before
    // calling the generator.  Deterministic — table lookups only, no dice.
    function _resolveStarPhysics(seedSys, engine) {
        if (!seedSys || !seedSys.stars || !seedSys.stars.length) return;

        // Null age → 5 Gyr default (reasonable for inhabited systems), except an MgT2E age due a
        // re-roll after a primary type change, which is filled at the end of this function.
        if (seedSys.age == null && !(engine === 'MgT2E' && _workingCopy && _workingCopy._ageReroll)) {
            seedSys.age = 5.0;
        }

        // CT gets its own branch: it has its own RAW Book 6 tables (STAR_MASS/LUM in
        // rules/ct_data.js), not MgT2E's continuous stat tables. This used to fall through to
        // the MgT2E branch below unconditionally (no engine gate), so every manually-created
        // CT star's mass/luminosity/diameter came from MgT2E's tables instead of CT's own —
        // e.g. an F7V primary got MgT2E's continuous mass (1.22 Sol) instead of CT RAW's
        // table-snapped value (1.3 Sol, via the F5 anchor — see CT_StellarEngine's
        // _nearestTableKey). Silently wrong, and invisible in the UI since both look plausible.
        if (engine === 'CT') {
            const ctEng = (typeof CT_StellarEngine !== 'undefined') ? CT_StellarEngine : null;
            if (!ctEng) return;

            const resolveOneCT = star => {
                const sType   = star.sType   || star.type   || 'G';
                const subType = star.decimal ?? star.subType ?? 5;
                const sClass  = star.size    || star.sClass  || 'V';
                const specKey = `${sType}${subType}`;

                if (star.mass == null) star.mass = ctEng.starMass(sClass, specKey);
                if (star.lum  == null) star.lum  = ctEng.starLuminosity(sClass, specKey);
                if (star.diam == null) star.diam = ctEng.stellarDiam(sType, subType, sClass);
                // This runs after _buildSeedSys, which only had a chance to mirror the
                // pre-resolution (often still-null) `lum` into `luminosity` — resync here so
                // CT's own code (which reads `luminosity`, never `lum`) sees the resolved value.
                star.luminosity = star.lum;
                // star.temp is deliberately left null for CT: no CT generator code path
                // (ct_physical_library.js etc.) ever reads a star's surface temperature —
                // world thermal stats derive from luminosity directly — so there's no CT
                // RAW value to resolve it to, and borrowing MgT2E's formula would just
                // relabel that same cross-engine bug under a different field.
            };

            for (const star of seedSys.stars) {
                resolveOneCT(star);
                // A Far companion's nestedSystem.stars[0] is a separate shallow-copied object
                // (CT.write(), system_editor.js — copied to break circularity, not the same
                // reference as `star`), snapshotted before this function runs. Resolve it too,
                // rather than leaving it permanently null — otherwise a manually-added
                // companion's own bodies would derive physics (mass-dependent thermal/orbital
                // calcs) against an unresolved star (OW-19).
                if (star.nestedSystem && Array.isArray(star.nestedSystem.stars)) {
                    star.nestedSystem.stars.forEach(resolveOneCT);
                }
            }
            return;
        }

        const eng = (typeof MgT2EStellarEngine !== 'undefined') ? MgT2EStellarEngine : null;
        if (!eng || typeof eng.generateStarObject !== 'function') return;

        const resolveOne = star => {
            const sType   = star.sType   || star.type   || 'G';
            const subType = star.decimal ?? star.subType ?? 5;
            const sClass  = star.size    || star.sClass  || 'V';

            // T5: luminosity and diameter come from T5's own generator formulas (Sean,
            // 2026-12-12), so an edited or added star matches a generated one. Luminosity is
            // display-only; diameter sets 100D jump masking. Mass and temperature have no T5
            // source and still come from MgT2E's tables below.
            if (engine === 'T5') {
                const t5 = (typeof T5_Stellar_Engine !== 'undefined') ? T5_Stellar_Engine : null;
                if (star.lum == null && t5 && typeof t5.estimateT5Luminosity === 'function') {
                    star.lum = t5.estimateT5Luminosity(sType);
                }
                if (star.diam == null && typeof UniversalMath !== 'undefined' &&
                    typeof UniversalMath.estimateStellarDiameter === 'function') {
                    star.diam = UniversalMath.estimateStellarDiameter(sType, subType, sClass);
                }
            }

            const needsPhysics = star.mass == null || star.lum == null ||
                                 star.diam == null || star.temp == null;
            if (needsPhysics) {
                const d = eng.generateStarObject(sType, subType, sClass, 'Resolve');
                if (star.mass == null) star.mass = d.mass;
                if (star.lum  == null) star.lum  = d.lum;
                if (star.diam == null) star.diam  = d.diam;
                if (star.temp == null) star.temp  = d.temp;
            }

            if (star.mao == null && typeof eng.getMAO === 'function') {
                star.mao = eng.getMAO(sType, subType, sClass);
            }

            // _buildSeedSys mirrors the pre-resolution (often still-null) `lum` into
            // `luminosity` for CT's benefit (CT's own code reads `luminosity`, never `lum` —
            // see the CT branch above), assumed harmless for other engines since none of their
            // *generators* read it. T5's pre-existing, unconditional logT5BodyBiography
            // diagnostic (t5_stellar_engine.js) is the exception — it reads `body.luminosity`
            // on every single generation pass with no isLoggingEnabled gate, so a stale null
            // here crashed every T5 Preview/Fill & Save on a freshly-created system (found
            // 2026-07-16 while root-causing OW-19). Resync here too, same as CT, rather than
            // patch the T5-specific symptom.
            star.luminosity = star.lum;
        };

        for (const star of seedSys.stars) {
            resolveOne(star);
            // CT: a Far companion's nestedSystem.stars[0] is a separate shallow-copied object
            // (CT.write(), system_editor.js — copied to break circularity, not the same
            // reference as `star`), snapshotted before this function runs. Resolve it too,
            // rather than leaving it permanently null — otherwise a manually-added companion's
            // own bodies would derive physics (mass-dependent thermal/orbital calcs) against an
            // unresolved star (OW-19).
            if (star.nestedSystem && Array.isArray(star.nestedSystem.stars)) {
                star.nestedSystem.stars.forEach(resolveOne);
            }
        }

        // Derive hzco from primary luminosity when not set. MgT2E-only: this is the MgT2E
        // Book 1.3 HZCO formula (sqrt(lum) AU -> orbit number), not a universal constant. CT
        // derives its own HZ orbit from the RAW ZONE_H_TABLE lookup inside generateSystemOrbits
        // (ct_bottomup_generator.js) — letting this formula fill seedSys.hzco first would look
        // like a deliberate user override and short-circuit that lookup.
        if (engine === 'MgT2E' && seedSys.hzco == null) {
            const primary = seedSys.stars[0];
            if (primary && primary.lum != null && typeof eng.convertAuToOrbit === 'function') {
                // A Companion of the primary adds its light, as in generation
                // (mgt2e_stellar_engine.js, "HZCO Recalculated (Circumbinary)"). Without it the
                // editor's HZCO fell up to 0.95 orbit short (test plan A.8).
                const comp = seedSys.stars.find((s, i) => i > 0 && s.role === 'Companion' &&
                    s.parentStarIdx === 0 && s.lum != null);
                const lum = primary.lum + (comp ? comp.lum : 0);
                seedSys.hzco = eng.convertAuToOrbit(Math.sqrt(lum));
            }
        }

        // MgT2E: the primary's type changed (_clearDerivedStarPhysics set _ageReroll), so roll a
        // new age for the new primary with the generator's own age code (Sean, 2026-12-12: an
        // M7 V changed to A0 V kept 4.9 Gyr, past A0 V's 1.39 Gyr lifespan). Rolled on dice
        // salted with the hex, then the global rng is put back, so nothing else moves and the
        // same change on the same hex gives the same age.
        if (engine === 'MgT2E' && seedSys.age == null && _workingCopy && _workingCopy._ageReroll &&
            typeof eng.rollSystemAge === 'function' && seedSys.stars[0] && seedSys.stars[0].mass != null) {
            const savedRng = rng;
            rng = mulberry32(hashString(masterSeed + '-' + _workingCopy.hexId + '-editor-age'));
            try { seedSys.age = eng.rollSystemAge(seedSys.stars[0]); }
            finally { rng = savedRng; }
            _workingCopy.age = seedSys.age;
            _workingCopy._ageReroll = false;
        }
        if (seedSys.age == null) seedSys.age = 5.0;
    }

    // Normalises a working-copy travelZone value ('G' short-code) to the full-word
    // format expected by all generators and the renderer ('Green').
    function _normTz(tz) {
        if (!tz || tz === 'G') return 'Green';
        return tz;
    }

    // Converts the working-copy's normalized format to the engine's native seedSys object.
    function _buildSeedSys(workingCopy) {
        const wc = workingCopy;
        const engine = wc.engine;

        // Map star _id → array index for parentStarIdx derivation
        const starIdxById = {};
        wc.stars.forEach((s, i) => { starIdxById[s._id] = i; });

        // Common star format: spread _raw to preserve all engine-computed fields,
        // then apply editor overrides.  Derived properties (mass/lum/diam/temp/mao)
        // are taken from the working copy — null means "derive in _resolveStarPhysics".
        const engStars = wc.stars.map(s => ({
            ...(s._raw || {}),
            _id:          s._id,
            type:         s.sType || 'G',
            sType:        s.sType || 'G',
            decimal:      s.subType != null ? s.subType : 5,
            // MgT2E (and the Hex Editor's Spectral line) read `subType`, not `decimal`. Without
            // it the `...(s._raw)` spread above kept the generated subtype, so a K8 V changed to
            // K2 V saved as name "K2 V" but spectral K8 V.
            subType:      s.subType != null ? s.subType : 5,
            size:         s.sClass || 'V',
            sClass:       s.sClass || 'V',
            role:         s.role || 'Primary',
            // A star keeps a real name (Sean, 2026-11-16 — e.g. a published system's "Lusor").
            // A name that is only a spectral type ("G2 V", as generators name stars) or a bare
            // role word is rebuilt from the type, so changing the type still renames it.
            // A star whose type is as saved keeps its saved name whatever it is, so a Save with no
            // star change renames nothing (the dwarf formats below rebuilt "w D" to "D0 D" on
            // 10/10 zero-edit Saves otherwise).
            name:         (_keepStarName(s.name) || (s.name && _starTypeAsSaved(s)))
                ? s.name
                : `${s.sType || 'G'}${s.subType != null ? s.subType : '5'} ${s.sClass || 'V'}`,
            // T5: a companion keeps its stored distance while its orbit is unchanged (Darida's
            // published 5,000 AU, not orbit 16's table 4,900). _initStars honours this flag;
            // moving the star to another orbit drops it and the table distance applies.
            keepDistAU:   !!(s._raw && s._raw.distAU != null && s.orbitId != null &&
                             (s._raw.orbitID ?? s._raw.orbitId) === s.orbitId &&
                             s.orbitAU === s._raw.distAU),
            // CT's own convention (ct_stellar_engine.js's _specKey) is type+decimal only, e.g.
            // "G5" — no luminosity class suffix. ZONE_H_TABLE/ZONE_TABLES key on that exact
            // format; appending sClass here (e.g. "G5V") never matches, silently breaking zone
            // classification (getZoneForOrbit/zoneHTable) for any star that passes through here.
            specKey:      `${s.sType || 'G'}${s.subType != null ? s.subType : 5}`,
            orbitId:      s.orbitId != null ? s.orbitId : undefined,
            // T5's own generator prefers `orbitID` (capital ID) over `orbitId` when both are
            // present (OW-46's fallback, t5_topdown_generator.js's _initStars) — without setting
            // it explicitly here too, the `...(s._raw || {})` spread above leaks a *stale*
            // `orbitID` through untouched whenever a star's _raw came from a previous native
            // generation (e.g. this star was a real, numbered-orbit Close star before the user
            // switched its Role to Companion). _initStars would then see that stale numbered
            // orbit, treat the star as NOT a companion, and silently ignore both `orbitId: null`
            // and the `distAU` override below. Mirroring the same value under both field names
            // guarantees they can never disagree.
            orbitID:      s.orbitId != null ? s.orbitId : undefined,
            // T5-only field, read by t5_topdown_generator.js's _initStars for a companion star
            // (orbitId/orbitID both null — no numbered orbit slot). Without this, the
            // `...(s._raw || {})` spread above silently leaks a stale distAU from this star's
            // *previous* role/orbit (e.g. a Close star's real generated AU) through unchanged
            // when the user switches its Role to Companion — the working copy's own orbitAU is
            // already correct at that point (set by the Role dropdown / _addStar), it just never
            // reached the seed. Harmless for engines other than T5, and for T5 stars that keep a
            // numbered orbit — _initStars always recomputes distAU from orbitId in that case,
            // overwriting this.
            distAU:       s.orbitAU,
            parentStarIdx: s.parentStarId != null ? (starIdxById[s.parentStarId] ?? 0) : 0,
            separation:   s.role === 'Primary' ? null : (s.role || 'Companion'),
            _manualFields: s._manualFields ? [...s._manualFields] : [],
            // Explicitly override derived physics so _raw values don't shadow user-cleared fields
            mass: s.mass,
            lum:  s.lum,
            // CT's own code (ct_physical_library.js's getThermalStats call, etc.) reads
            // `star.luminosity`, never `star.lum` — without this a manually-created/edited CT
            // star's luminosity was invisible to CT's own generator despite being correctly
            // resolved into `lum` above, leaving every body's thermal calc reading
            // `undefined` (NaN temperature). Harmless no-op for other engines, which don't look
            // for this field.
            luminosity: s.lum,
            diam: s.diam,
            temp: s.temp,
            mao:  s.mao,
        }));

        const seed = {
            stars:           engStars,
            _mainworldRef:   wc.mainworldRef || null,
            _allowAddBodies: !!wc.allowAddBodies,
            age:  wc.age  ?? null,
            hzco: wc.hzco ?? null,
        };

        const adapter = _ENGINE_ADAPTERS[engine];
        if (adapter) {
            // engStars passed through so an adapter can attach data directly onto a specific
            // seeded star object (e.g. CT's write() attaching a Far companion's own nestedSystem
            // orbit list) — write() previously only returned top-level seed fields, with no way
            // to reach into an individual star's own seed object.
            Object.assign(seed, adapter.write(wc, starIdxById, engStars));
        }

        return seed;
    }

    // Wipes all existing engine data from stateObj so only the new engine's data remains.
    function _clearSystemData(stateObj) {
        stateObj.ctData     = null; stateObj.ctSystem    = null;
        stateObj.mgt2eData  = null; stateObj.mgtSystem   = null;
        stateObj.t5Data     = null; stateObj.t5System    = null;
        stateObj.aowSystem  = null;
        stateObj.rttSystem  = null; stateObj.rttData     = null;
        stateObj.ctPhysical = null; stateObj.mgtPhysical = null; stateObj.t5Physical = null;
        stateObj.mgtSocio   = null; stateObj.t5Socio     = null;
    }

    // Runs the appropriate generator for the given engine and writes results into stateObj.
    // Returns newSys on success, null if generator not found. Throws on engine error.
    function _runGenerator(hexId, engine, seedSys, stateObj, workingCopy) {
        const adapter = _ENGINE_ADAPTERS[engine];
        if (adapter) return adapter.run(hexId, seedSys, stateObj);
        return null;
    }

    // Restores the pre-preview hexStates snapshot, redraws, and refreshes the viewer.
    // Takes the snapshot as an argument: the Discard handler closes the editor first (which
    // clears _previewOriginalState) and passes the snapshot it saved.
    function _restorePreview(snapshot) {
        if (!snapshot) return;
        const { hexId, existed, state } = snapshot;
        _previewOriginalState = null;
        if (typeof hexStates !== 'undefined') {
            if (!existed) {
                hexStates.delete(hexId);
            } else {
                hexStates.set(hexId, JSON.parse(JSON.stringify(state)));
            }
        }
        if (typeof requestAnimationFrame === 'function' && typeof draw === 'function') {
            requestAnimationFrame(draw);
        }
        if (typeof SystemViewer !== 'undefined' && SystemViewer.isOpen()) {
            SystemViewer.close();
            setTimeout(() => { if (typeof SystemViewer !== 'undefined') SystemViewer.open(hexId); }, 80);
        }
    }

    // Restores true (user-edited-only) _manualFields on the generated output. _uwpLockFor()/
    // _physSeed()/ggPhysFields (used in _buildSeedSys) deliberately mark every field present
    // in a body's/moon's _raw as "manually locked" so the generator won't re-roll values that
    // are only being preserved from a prior save — necessary for stability. But that same
    // _manualFields array is also what the accordion reads to highlight a field as user-edited
    // (isManual(), core.js:478). Left uncorrected, every pre-existing world's fields would show
    // as manually edited the moment the System Editor regenerates the system at all, even if
    // the user only touched one unrelated body. The working copy's own _manualFields (built up
    // only by explicit UI edits — star overrides, UWP seed digits, moon pd edits, drag-reorder,
    // etc.) is the source of truth for display purposes, so copy it onto the generated output.
    // Per-engine shape (where bodies/moons live in newSys, what moons are keyed) is owned by
    // each engine's own adapter now — see js/<engine>_editor_adapter.js's restoreManualFields().
    // Not every adapter defines one (AoW doesn't yet; this was a no-op for AoW before this
    // split too), so the dispatch is a straight optional-method call, same pattern as
    // _runGenerator's adapter.run() dispatch below.
    function _restoreDisplayManualFields(engine, newSys) {
        if (!newSys) return;
        const adapter = _ENGINE_ADAPTERS[engine];
        if (adapter && typeof adapter.restoreManualFields === 'function') {
            adapter.restoreManualFields(_workingCopy, newSys);
        }
    }

    // Shared commit path for _preview() and _fillAndSave(): builds a seedSys from the working
    // copy, runs the engine generator, and writes the result into hexStates. This is everything
    // the two callers had in common (OW-5) — the two remaining differences are deliberately left
    // to the caller rather than folded in here: (1) the pre-generation snapshot side effect
    // (_preview takes a _previewOriginalState snapshot; _fillAndSave calls the global
    // saveHistoryState() undo instead) and (2) what happens to the editor/viewer after a
    // successful commit (_preview refreshes in place and keeps editing; _fillAndSave closes the
    // editor). Folding either of those in here would risk a duplicate undo snapshot on every
    // Preview click, or a missing one on Fill & Save.
    // Returns { hexId, stateObj, newSys } on success, or null if generation failed (a warning
    // dialog has already been shown to the user in that case).
    // Preserves the working copy's mainworld name onto stateObj (and its per-engine *Data name
    // mirrors), or assigns a fresh generated name if there's no mainworld yet — then finalizes
    // stateObj as a committed system (type, computed counts) and writes it to hexStates.
    // Shared tail of _generateAndCommit() and _regenerateBody() — was previously two identical
    // ~20-line copies (see OW-40, directives/project_manifest.md). Does not touch the viewer/
    // accordion refresh or editor-tree re-render — those differ between the two callers (e.g.
    // only _generateAndCommit's caller-side flow refreshes the accordion; _regenerateBody
    // instead re-renders the editor tree directly) and are left to each caller.
    function _finalizeCommittedState(hexId, stateObj) {
        let mwBody = _workingCopy.bodies.find(b => b._id === _workingCopy.mainworldRef)
            || _workingCopy.bodies.find(b => b.isMainworld);
        if (!mwBody) {
            // Mainworld may be a moon (lunar mainworld, e.g. T5's isLunarMainworld) rather than a
            // top-level body — the search above only ever checked top-level bodies, so a lunar
            // mainworld's real current name was silently never found here. stateObj.name then
            // fell through to the `else if` below, which no-ops once stateObj.name is already
            // set (from an earlier save) — freezing the exported/displayed system name at
            // whatever it was before the mainworld became/was renamed as a moon, instead of
            // tracking the current mainworld. Mirrors the same nested-moon lookup
            // _buildWorkingCopyFromState already does when reading a system in.
            for (const b of _workingCopy.bodies) {
                const mwMoon = (b.moons || []).find(m => m._id === _workingCopy.mainworldRef || m.isMainworld);
                if (mwMoon) { mwBody = mwMoon; break; }
            }
        }
        let mwName = mwBody && mwBody.name ? mwBody.name : null;
        if (!mwName) {
            // No mainworld in the working copy (its star was deleted, or ★MW was cleared), or
            // one with no name yet (a world just added in Create System): the hex takes the
            // name of the generated system's mainworld. Otherwise the hex kept the name of a
            // world that no longer exists or is no longer the mainworld, or took a fresh name
            // from the list while the generator named the world something else.
            const gen = _detectEngine(stateObj);
            const genMw = gen && gen.raw && gen.raw.mainworld;
            if (genMw && genMw.name) mwName = genMw.name;
        }
        if (mwName) {
            stateObj.name = mwName;
            if (stateObj.mgt2eData) stateObj.mgt2eData.name = mwName;
            if (stateObj.ctData)    stateObj.ctData.name    = mwName;
            if (stateObj.t5Data)    stateObj.t5Data.name    = mwName;
            if (stateObj.rttData)   stateObj.rttData.name   = mwName;
        } else if (!stateObj.name && typeof getNextSystemName === 'function') {
            stateObj.name = getNextSystemName(hexId);
        }

        stateObj.type = 'SYSTEM_PRESENT';
        if (typeof computeSystemCounts === 'function') computeSystemCounts(stateObj);
        if (typeof hexStates !== 'undefined') hexStates.set(hexId, stateObj);
        if (typeof requestAnimationFrame === 'function' && typeof draw === 'function') {
            requestAnimationFrame(draw);
        }
    }

    function _generateAndCommit(errorLabel) {
        const hexId   = _workingCopy.hexId;
        const engine  = _workingCopy.engine;
        const seedSys = _buildSeedSys(_workingCopy);
        // Taken before _resolveStarPhysics fills the seed in, to compare with _lastGen's.
        const curSig  = engine === 'MgT2E' ? _genSignature(seedSys) : null;
        _resolveStarPhysics(seedSys, engine);

        // Use current hexStates entry as the write target (overwritten by _runGenerator).
        const stateObj = (typeof hexStates !== 'undefined' && hexStates.get(hexId))
            ? hexStates.get(hexId)
            : { hexId, type: 'SYSTEM_PRESENT' };

        let newSys = null;
        try {
            newSys = _runGenerator(hexId, engine, seedSys, stateObj, _workingCopy);
        } catch (err) {
            console.error(`[SystemEditor] ${errorLabel} failed:`, err);
            console.error('[SystemEditor] Stack trace:', err.stack);
            _showWarn(`${errorLabel} Error`,
                `The generator encountered an error:\n${err.message}`,
                [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
            return null;
        }

        if (!newSys) {
            _showWarn(`${errorLabel} Failed`,
                'No system was produced. Check the browser console for details.',
                [{ label: 'OK', cls: 'btn-save', onClick: () => {} }]);
            return null;
        }

        if (curSig) _restoreUnchangedBodies(curSig, newSys, stateObj);
        _restoreDisplayManualFields(engine, newSys);

        // Fresh blank creation: override generator's travel zone with Green
        if (_workingCopy.bodies.length === 0) _forceGreenTravelZone(stateObj);

        _finalizeCommittedState(hexId, stateObj);

        if (typeof populateEditorAccordions === 'function' &&
            typeof editingHexId !== 'undefined' && editingHexId === hexId) {
            populateEditorAccordions(stateObj);
        }

        return { hexId, stateObj, newSys };
    }

    function _preview() {
        if (!_workingCopy) return;
        const hexId  = _workingCopy.hexId;
        const engine = _workingCopy.engine;

        // On first preview only: snapshot the original state so Cancel can restore it.
        if (!_previewOriginalState) {
            const orig = (typeof hexStates !== 'undefined') ? hexStates.get(hexId) : undefined;
            _previewOriginalState = {
                hexId,
                existed: orig !== undefined,
                state:   orig ? JSON.parse(JSON.stringify(orig)) : null,
            };
        }

        const result = _generateAndCommit('Preview');
        if (!result) return;
        const { newSys } = result;

        if (typeof SystemViewer !== 'undefined') {
            if (SystemViewer.isOpen()) SystemViewer.refresh(hexId);
            else SystemViewer.open(hexId);
        }

        // Backfill derived properties into working copy for fields that were null (auto-derived).
        // This lets the user see what the engine computed and optionally lock the values.
        if (newSys && newSys.stars) {
            newSys.stars.forEach((genStar, i) => {
                const wcStar = _workingCopy.stars[i];
                if (!wcStar) return;
                if (wcStar.mass == null && genStar.mass != null) wcStar.mass = genStar.mass;
                if (wcStar.lum  == null && genStar.lum  != null) wcStar.lum  = genStar.lum;
                if (wcStar.diam == null && genStar.diam != null) wcStar.diam = genStar.diam;
                if (wcStar.temp == null && genStar.temp != null) wcStar.temp = genStar.temp;
                if (wcStar.mao  == null && genStar.mao  != null) wcStar.mao  = genStar.mao;
            });
            if (_workingCopy.age  == null && newSys.age  != null) _workingCopy.age  = newSys.age;
            // newSys.hzco covers CT/MgT2E/RTT/AoW; T5's generator output names the same value
            // hzOrbit instead (see the read-side fallback in _buildWorkingCopyFromState above).
            const _genHzco = newSys.hzco ?? newSys.hzOrbit;
            if (_workingCopy.hzco == null && _genHzco != null) _workingCopy.hzco = _genHzco;

            // Body/moon backfill (hillSpanPd, moon pd/pos/eccentricity/retrograde, moon-list
            // resort to match the generator's own order) is per-engine shape, same as
            // restoreManualFields above — owned by each adapter's backfillFromGenerated(). Not
            // every adapter defines one (T5/RTT/AoW don't yet; this was a no-op for them before
            // this split too).
            const adapter = _ENGINE_ADAPTERS[engine];
            if (adapter && typeof adapter.backfillFromGenerated === 'function') {
                adapter.backfillFromGenerated(_workingCopy, newSys);
            }

            _captureLastGen(newSys);
            _renderEditorTree();
        }

    }

    // Completes Fill & Save after any audit warning has been resolved: closes the editor and
    // reopens the System Viewer on the freshly-committed system. Split out from _fillAndSave()
    // so the audit warn-and-proceed dialog (OW-3) can defer this tail without re-running
    // generation if the user picks "Proceed Anyway".
    function _finishFillAndSave(hexId) {
        // Clear preview snapshot and close editor before refreshing the viewer,
        // so the re-entrant SystemEditor.close() call from SystemViewer.close() is a no-op.
        _previewOriginalState = null;
        _forceClose();

        // Refresh System Viewer to show new data
        if (typeof SystemViewer !== 'undefined' && SystemViewer.isOpen()) {
            SystemViewer.close();
            setTimeout(() => { if (typeof SystemViewer !== 'undefined') SystemViewer.open(hexId); }, 80);
        }
    }

    // Painted terrain (state.terrainEdits) is stored under the body's name, so a
    // rename in this editor left it under the old name, where no world could
    // find it. Sean, 2026-12-15: the painting moves with the world. Bodies and
    // moons are matched by _id between the copy taken when the editor opened
    // and the working copy being saved. Renames are applied together, so two
    // worlds swapping names swap their painting. A blank new name keeps the
    // saved name, so nothing moves; a target that is not a body of the saved
    // system, or that already holds another world's painting, is left alone.
    function _moveTerrainEditsOnRename(hexId) {
        if (!_originalCopy || !_workingCopy || typeof hexStates === 'undefined') return;
        const st = hexStates.get(hexId);
        if (!st || !st.terrainEdits || typeof st.terrainEdits !== 'object') return;
        const keyOf = n => (window.TerrainEdits && typeof TerrainEdits.bodyNameOf === 'function')
            ? TerrainEdits.bodyNameOf(n) : String(n || '').trim();
        const namesById = wc => {
            const m = new Map();
            (wc.bodies || []).forEach(b => {
                if (b && b._id != null) m.set(b._id, b.name);
                (b && b.moons || []).forEach(x => { if (x && x._id != null) m.set(x._id, x.name); });
            });
            return m;
        };
        const before = namesById(_originalCopy);
        const after  = namesById(_workingCopy);
        const moves  = new Map();   // old key -> new key
        before.forEach((oldName, id) => {
            const newName = after.get(id);
            if (!oldName || !newName || !String(newName).trim()) return;
            const from = keyOf(oldName), to = keyOf(newName);
            if (from !== to && Object.prototype.hasOwnProperty.call(st.terrainEdits, from)) moves.set(from, to);
        });
        if (moves.size === 0) return;

        // Only move onto a body the saved system really has.
        let saved = null;
        try {
            const n = (typeof SystemViewer !== 'undefined') ? SystemViewer.normalizeSystem(st) : null;
            if (n) {
                saved = new Set();
                const walk = l => (l || []).forEach(w => { if (w) { saved.add(keyOf(w.name)); walk(w.moons); } });
                walk(n.worlds);
            }
        } catch (e) { saved = null; }

        const old = st.terrainEdits;
        const has = k => Object.prototype.hasOwnProperty.call(old, k);
        // A move is kept when its target is a saved body and is free: nobody's
        // painting is there, or the painting there is itself moving away.
        // Dropping one move can block another, so settle until nothing changes.
        const accepted = new Map([...moves].filter(([, to]) => !saved || saved.has(to)));
        for (let changed = true; changed; ) {
            changed = false;
            for (const [from, to] of accepted) {
                if (has(to) && !accepted.has(to)) { accepted.delete(from); changed = true; }
            }
        }
        if (accepted.size === 0) return;
        const out = {};
        Object.keys(old).forEach(k => { if (!accepted.has(k)) out[k] = old[k]; });
        accepted.forEach((to, from) => { out[to] = old[from]; });
        const movedFrom = new Set(accepted.keys());
        st.terrainEdits = out;
        if (typeof writeLogLine === 'function' && window.isLoggingEnabled) {
            movedFrom.forEach(from => writeLogLine(`Terrain edits moved: "${from}" -> "${moves.get(from)}"`));
        }
        try { if (window.dbManager && typeof window.dbManager.saveHexes === 'function') window.dbManager.saveHexes([hexId]); } catch (e) { /* best effort */ }
    }

    // Objects on orbits (js/orbit_objects.js) follow a renamed host the same way.
    function _moveOrbitObjectsOnRename(hexId) {
        if (!_originalCopy || !_workingCopy || !window.OrbitObjects) return;
        const renames = new Map();
        (_originalCopy.bodies || []).forEach(b => {
            const now = (_workingCopy.bodies || []).find(x => x && b && x._id === b._id);
            if (now && b.name && now.name && now.name.trim() && now.name !== b.name) renames.set(b.name, now.name);
        });
        OrbitObjects.renameHosts(hexId, hexStates.get(hexId), renames);
    }

    function _fillAndSave() {
        if (!_workingCopy) return;
        const hexId = _workingCopy.hexId;

        // Save global undo snapshot of the pre-editor state before committing.
        // Any Preview during this session already wrote into hexStates, so put
        // _previewOriginalState back first so map Ctrl+Z restores the system as
        // it was before Edit/Create System opened.
        if (typeof saveHistoryState === 'function') {
            if (_previewOriginalState && typeof hexStates !== 'undefined') {
                const { hexId: origHexId, existed, state } = _previewOriginalState;
                if (!existed) hexStates.delete(origHexId);
                else hexStates.set(origHexId, JSON.parse(JSON.stringify(state)));
            }
            saveHistoryState('Fill & Save System');
        }

        const result = _generateAndCommit('Fill & Save');
        if (!result) return;
        _moveTerrainEditsOnRename(hexId);
        _moveOrbitObjectsOnRename(hexId);
        if (window.TerrainEdits) TerrainEdits.pruneOrphans({ existenceOnly: true });   // worlds deleted: drop their painting and objects

        // AoW age-conflict gate (design decision 2, see directives/project_manifest.md OW-9):
        // aow_seed_bridge.js's reconcileSystemAge sets sys.ageConflict when manually-chosen
        // spectral types across stars imply system-age windows with no overlap — the system was
        // still generated (using a best-effort compromise age), so this is a warn-and-proceed.
        // Unrelated to the UWP Auditor, which no longer shows a popup here at all (Sean-
        // requested removal) — each engine's own auditor still logs failures to the console and
        // window.auditBacklog at generation time.
        const ageConflict = result.newSys && result.newSys.ageConflict;
        if (ageConflict) {
            const starList = (ageConflict.stars || [])
                .map(s => `${s.label}: valid age ${s.minAge.toFixed(2)}-${s.maxAge.toFixed(2)} Gyr`)
                .join('; ');
            _showWarn('Star Ages Conflict',
                `These stars' chosen spectral types imply system ages that don't overlap (${starList}). ` +
                `The system was generated using a best-effort compromise age. You can proceed anyway, ` +
                `or go back and adjust one of the stars' spectral types.`,
                [
                    { label: 'Proceed Anyway', cls: 'btn-cancel', onClick: () => _finishFillAndSave(hexId) },
                    { label: 'Go Back & Fix',  cls: 'btn-save',   onClick: () => {} },
                ]
            );
            return;
        }

        _finishFillAndSave(hexId);
    }

    // ── Open/close ────────────────────────────────────────────────────────────

    function _openWithWorkingCopy(wc) {
        if (_workingCopy) return;
        _workingCopy  = wc;
        _originalCopy = JSON.parse(JSON.stringify(wc));
        _undoStack    = [];
        _redoStack    = [];
        _primeLastGenFromSaved(wc);
        if (typeof SystemViewer !== 'undefined' && !SystemViewer.isOpen()) {
            SystemViewer.open(wc.hexId);
        }
        _buildPanel();
        window.addEventListener('keydown', _onKeyDown, true);
        // For a create flow, hexStates has no entry yet so the viewer open above was a no-op.
        // Auto-preview now to generate a starter system and open the viewer.
        //
        // T5's own blank-create case (zero bodies, no mainworld yet) used to fail here outright
        // (OW-48, 2026-07-16 — T5.run() had no way to represent "star only, no mainworld" and
        // returned null, showing a confusing "No system was produced" dialog and leaving
        // SystemViewer closed). Fixed at the source (OW-49): T5.run() now builds a star-only
        // preview via T5_TopDown_Generator.buildT5StarOnlyPreview() whenever there's no
        // mainworld yet, so this auto-preview succeeds for T5 too, exactly like MgT2E/CT.
        if (typeof SystemViewer !== 'undefined' && !SystemViewer.isOpen()) {
            _preview();
        }
    }

    function _forceClose() {
        window.removeEventListener('keydown', _onKeyDown, true);
        if (_editorPanel) { _editorPanel.remove(); _editorPanel = null; }
        _workingCopy = null; _originalCopy = null;
        _undoStack = []; _redoStack = []; _lastGen = null;
        _pendingCreateHexId = null;
        _dragBodyId = null; _dragStarId = null; _dragCompanionId = null;
        _previewOriginalState = null;
    }

    function openCreate(hexId) {
        if (_workingCopy) return;
        _pendingCreateHexId = hexId;
        // Reset primary star selects to G2V defaults each time the dialog opens
        const pType    = document.getElementById('se-primary-type');
        const pSubtype = document.getElementById('se-primary-subtype');
        const pClass   = document.getElementById('se-primary-class');
        if (pType)    { pType.value    = 'G'; pType.dataset.prevType = 'G'; pType.disabled    = false; pType.style.opacity    = '1'; }
        if (pSubtype) { pSubtype.value = '2'; pSubtype.disabled = false; pSubtype.style.opacity = '1'; }
        if (pClass)   { pClass.value   = 'V'; pClass.disabled   = false; pClass.style.opacity   = '1'; }
        const dlg = document.getElementById('se-engine-dialog');
        if (dlg) dlg.style.display = 'flex';
    }

    // Editions the editor is offered for. RTT and AoW support is preliminary and stays off
    // (manifest §0.2), matching the orrery's Edit System button (system_viewer.js).
    const _EDITABLE_ENGINES = ['MgT2E', 'CT', 'T5'];

    // True when openEdit(hexId) would open an editor: the hex holds a full system the editor
    // reads, of an edition it is offered for. The right-click menu shows Edit System only then
    // (canvas_input.js). Its old gate was any mgt2eData/ctData/t5Data, which showed the item on
    // a UWP-only hex, where clicking it did nothing, and on an AoW hex (the AoW macro writes its
    // mainworld into mgt2eData), where it opened the AoW editor (test plan A.5, fixed v0.21.1).
    function canEdit(hexId) {
        const stateObj = (typeof hexStates !== 'undefined') ? hexStates.get(hexId) : null;
        if (!stateObj) return false;
        const found = _detectEngine(stateObj);
        return !!(found && _EDITABLE_ENGINES.includes(found.engine));
    }

    function openEdit(hexId) {
        if (_workingCopy) return;
        if (!canEdit(hexId)) return;
        const stateObj = (typeof hexStates !== 'undefined') ? hexStates.get(hexId) : null;
        if (!stateObj) return;
        const wc = _buildWorkingCopyFromState(stateObj, hexId);
        if (!wc) return;
        _openWithWorkingCopy(wc);
    }

    function close() {
        if (_isDirty() || _previewOriginalState) {
            _showWarn('Discard Changes?',
                'You have unsaved changes. Discard them and close the editor?',
                [
                    // Close first, then restore. _restorePreview closes the System Viewer, which
                    // calls SystemEditor.close() again; with the editor still open and dirty that
                    // showed "Discard Changes?" a second time (2026-11-19). Same order as
                    // _finishFillAndSave.
                    { label: 'Discard',      cls: 'btn-cancel', onClick: () => {
                        const snapshot = _previewOriginalState;
                        _forceClose();
                        _restorePreview(snapshot);
                    } },
                    { label: 'Keep Editing', cls: 'btn-save',   onClick: () => {} },
                ]
            );
        } else {
            _forceClose();
        }
    }

    // ── DOM wiring ────────────────────────────────────────────────────────────

    document.addEventListener('DOMContentLoaded', () => {
        const ctxCreate = document.getElementById('ctx-create-system');
        const ctxEdit   = document.getElementById('ctx-edit-system');
        if (ctxCreate) ctxCreate.addEventListener('click', () => {
            const hexId = (typeof selectedHexes !== 'undefined' && selectedHexes.size === 1)
                ? [...selectedHexes][0] : null;
            if (hexId) openCreate(hexId);
        });
        if (ctxEdit) ctxEdit.addEventListener('click', () => {
            const hexId = (typeof selectedHexes !== 'undefined' && selectedHexes.size === 1)
                ? [...selectedHexes][0] : null;
            if (hexId) openEdit(hexId);
        });

        const engineDlg     = document.getElementById('se-engine-dialog');
        const engineCancel  = document.getElementById('btn-se-engine-cancel');
        const engineConfirm = document.getElementById('btn-se-engine-confirm');
        const dlgTypeSel    = document.getElementById('se-primary-type');
        const dlgSubtypeSel = document.getElementById('se-primary-subtype');
        const dlgClassSel   = document.getElementById('se-primary-class');

        // D/BD auto-set in the creation dialog
        if (dlgTypeSel) {
            // The type before this change (reset to G by openCreate, which sets no change event).
            dlgTypeSel.dataset.prevType = dlgTypeSel.value;
            dlgTypeSel.addEventListener('change', () => {
                const v = dlgTypeSel.value;
                const exo = _exoticStarDefaults(v);
                const exotic = !!exo;
                if (dlgClassSel) dlgClassSel.value = _classAfterTypeChange(dlgTypeSel.dataset.prevType, v, dlgClassSel.value);
                dlgTypeSel.dataset.prevType = v;
                if (exo) dlgSubtypeSel.value = String(exo.subType);
                if (dlgSubtypeSel) { dlgSubtypeSel.disabled = exotic; dlgSubtypeSel.style.opacity = exotic ? '0.55' : '1'; }
                if (dlgClassSel)   { dlgClassSel.disabled   = exotic; dlgClassSel.style.opacity   = exotic ? '0.55' : '1'; }
            });
        }

        if (engineCancel) engineCancel.addEventListener('click', () => {
            if (engineDlg) engineDlg.style.display = 'none';
            _pendingCreateHexId = null;
        });
        if (engineConfirm) engineConfirm.addEventListener('click', () => {
            const chosen = document.querySelector('input[name="se-engine-choice"]:checked');
            const engine = chosen ? chosen.value : 'MgT2E';
            const starSpec = {
                sType:   dlgTypeSel    ? dlgTypeSel.value                : 'G',
                subType: dlgSubtypeSel ? parseInt(dlgSubtypeSel.value)   : 2,
                sClass:  dlgClassSel   ? dlgClassSel.value               : 'V',
            };
            if (engineDlg) engineDlg.style.display = 'none';
            if (_pendingCreateHexId) {
                const hexId = _pendingCreateHexId;
                _pendingCreateHexId = null;
                _openWithWorkingCopy(_buildBlankWorkingCopy(hexId, engine, starSpec));
            }
        });
    });

    return { openCreate, openEdit, canEdit, close };

})();
