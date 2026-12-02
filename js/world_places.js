'use strict';

// =============================================================================
// WORLD_PLACES.JS — Named, categorised places on a world (v0.20.0, WP1)
//
// A PLACE is a named point of a given category (a starport, a city, a ruin, a
// peak) at a lat/lon on one body. Since the v0.20.0 regional map rework places
// also REPLACE pins (manifest §0.0.D): an older save's pins become places as
// it loads (convertPins below), the regional map moves between places, and
// every place gets a regional sheet in the exports. The old link from a place
// to a pin slot, `viewSlot`, was dropped (ruling 6); a stored one is simply an
// unknown field, kept on update like any other.
//
// MANUAL ONLY (spec D5). Nothing in this application creates or suggests a
// place. Every record here was put there by the user.
//
// NEVER A RENDERER INPUT. Nothing in TerrainField, TerrainFrame or
// PlanetRenderer may read places. World images are derived, not stored, so a
// renderer that read them would redraw every existing world (manifest §0.0.A).
// Markers are drawn by the panels on top of the finished image.
//
// IDENTITY — keyed by hexId + body NAME, through TerrainPins.bodyNameOf(), so a
// nameless body files under 'Unnamed' exactly as its pins do. orbitId is not
// unique and list indexes differ between engines; both have shipped bugs.
//
// STORAGE — on the hex state, so places travel in the saved .json and ride the
// autosave with no serialisation code (io_manager.js / db_manager.js persist
// hex states whole). Shape:
//   state.places = { "<body name>": [ {id, cat, name, lat, lon, ...}, ... ] }
// `places` must NEVER join HEX_VIEW_STATE_KEYS (core.js): it is a deliberate
// human choice, not derived view state, and that list is stripped at save.
//
// READING IS FORGIVING. Every field of a stored place is optional to a reader
// (old saves, hand-edited files, a future version's extra fields). A record
// with an unknown `cat` or no `name` still lists, and categoryOf() gives it a
// generic marker. Records that are not objects at all are skipped, never
// thrown on. Fields this version does not know are kept on update.
//
// Exposes: window.WorldPlaces
// =============================================================================

const WorldPlaces = (() => {

    const NAME_MAX = 60;
    const NOTE_MAX = 2000;

    // ── Core categories (spec §5, approved by Sean 2026-11-28) ───────────────
    // Keys are FIXED once released: a key may be added, never renamed or
    // repurposed (CLAUDE.md rule 6). Icons and colours are display only.
    // Custom categories (WP5) use keys starting `c_`, so they can never collide
    // with a core key added later.
    const GROUPS = [
        { key: 'settlement',   label: 'Settlement'   },
        { key: 'installation', label: 'Installation' },
        { key: 'natural',      label: 'Natural'      },
        { key: 'other',        label: 'Other'        },
    ];

    const CORE = [
        // Settlement
        { key: 'starport',         label: 'Starport',         icon: '✦', color: '#ffd24a', group: 'settlement'   },
        { key: 'spaceport',        label: 'Spaceport',        icon: '✧', color: '#ffb347', group: 'settlement'   },
        { key: 'city',             label: 'City',             icon: '■', color: '#f2f2f2', group: 'settlement'   },
        { key: 'town',             label: 'Town',             icon: '▪', color: '#d0d0d0', group: 'settlement'   },
        { key: 'outpost',          label: 'Outpost',          icon: '▴', color: '#b8c4cc', group: 'settlement'   },
        // Installation
        { key: 'naval_base',       label: 'Naval Base',       icon: '⚓', color: '#6fa8ff', group: 'installation' },
        { key: 'scout_base',       label: 'Scout Base',       icon: '▲', color: '#7fe0a0', group: 'installation' },
        { key: 'military_base',    label: 'Military Base',    icon: '⚔', color: '#ff7a6a', group: 'installation' },
        { key: 'research_station', label: 'Research Station', icon: '⚗', color: '#c99cff', group: 'installation' },
        { key: 'mine',             label: 'Mine',             icon: '⚒', color: '#c8a070', group: 'installation' },
        { key: 'ruin',             label: 'Ruin',             icon: '⌂', color: '#a89a80', group: 'installation' },
        // Natural
        { key: 'peak',             label: 'Peak',             icon: '△', color: '#e8e0d0', group: 'natural'      },
        { key: 'spring',           label: 'Spring',           icon: '○', color: '#6ad0ff', group: 'natural'      },
        { key: 'waterfall',        label: 'Waterfall',        icon: '≈', color: '#4fb8ff', group: 'natural'      },
        { key: 'crater',           label: 'Crater',           icon: '◎', color: '#b0a090', group: 'natural'      },
        { key: 'volcano',          label: 'Volcano',          icon: '▲', color: '#ff6a3a', group: 'natural'      },
        { key: 'cave',             label: 'Cave',             icon: '◒', color: '#9a8a7a', group: 'natural'      },
        // Other
        { key: 'landmark',         label: 'Landmark',         icon: '★', color: '#ffe680', group: 'other'        },
        { key: 'poi',              label: 'Point of Interest', icon: '◆', color: '#ff9ad0', group: 'other'       },
    ];
    const _coreByKey = new Map(CORE.map(c => [c.key, c]));

    // `capital` is a flag on a city or town, not a category (spec §5).
    const CAPITAL_CATS = new Set(['city', 'town']);

    const FALLBACK = Object.freeze({
        key: '', label: 'Place', icon: '●', color: '#cccccc',
        group: 'other', core: false, custom: false, unknown: true,
    });

    // ── Category lookup ──────────────────────────────────────────────────────

    function isCoreKey(key) { return _coreByKey.has(key); }

    // The map-level custom list arrives with WP2 as the global
    // `placeCategories`. Read defensively: absent, null or junk means none.
    function _customList(custom) {
        const list = Array.isArray(custom) ? custom
                   : (Array.isArray(window.placeCategories) ? window.placeCategories : []);
        return list;
    }

    // Core, then custom, then a generic fallback. Never throws: an unknown key,
    // a missing key or a malformed custom entry all land on the fallback, which
    // carries the key it was asked for so the caller can still show it.
    function categoryOf(key, custom) {
        try {
            const k = (typeof key === 'string') ? key : '';
            const c = _coreByKey.get(k);
            if (c) return Object.assign({}, c, { core: true, custom: false, unknown: false });
            if (k) {
                for (const e of _customList(custom)) {
                    if (e && typeof e === 'object' && e.key === k) {
                        return {
                            key:   k,
                            label: (typeof e.label === 'string' && e.label.trim()) ? e.label.trim() : k,
                            icon:  (typeof e.icon  === 'string' && e.icon)  ? e.icon  : FALLBACK.icon,
                            color: (typeof e.color === 'string' && e.color) ? e.color : FALLBACK.color,
                            group: 'custom', core: false, custom: true, unknown: false,
                        };
                    }
                }
            }
            return Object.assign({}, FALLBACK, { key: k });
        } catch (e) {
            return Object.assign({}, FALLBACK);
        }
    }

    // ── Storage ──────────────────────────────────────────────────────────────

    function _hexState(hexId) {
        try {
            return (typeof hexStates !== 'undefined' && hexStates &&
                    typeof hexStates.get === 'function')
                ? (hexStates.get(hexId) || null)
                : null;
        } catch (e) { return null; }
    }

    function _bodyName(body) {
        return (window.TerrainPins && typeof TerrainPins.bodyNameOf === 'function')
            ? TerrainPins.bodyNameOf(body)
            : ((typeof body === 'string' ? body.trim() : '') || 'Unnamed');
    }

    // The stored array for one body, or null. Never creates anything.
    function _rawList(st, bodyName) {
        const all = st && st.places;
        if (!all || typeof all !== 'object' || Array.isArray(all)) return null;
        const v = all[bodyName];
        return Array.isArray(v) ? v : null;
    }

    // Same trade as a pin (terrain_pins.js _persist): no undo snapshot, because
    // saveStateForUndo() deep-clones every hex state, so the edit schedules its
    // own IndexedDB write instead. An undo of some LATER action restores a
    // snapshot from before the edit and drops it, as for every snapshot-less
    // edit in this application.
    function _persist(hexId) {
        try {
            if (window.dbManager && typeof window.dbManager.saveHexes === 'function') {
                window.dbManager.saveHexes([hexId]);
            }
        } catch (e) { /* best effort */ }
    }

    // Writes the body's list back, tidying empty containers so a hex that
    // never had places and one whose places were all deleted save the same.
    function _writeList(hexId, st, bodyName, list) {
        if (list.length) {
            if (!st.places || typeof st.places !== 'object' || Array.isArray(st.places)) st.places = {};
            st.places[bodyName] = list;
        } else if (st.places && typeof st.places === 'object') {
            delete st.places[bodyName];
            if (!Object.keys(st.places).length) delete st.places;
        }
        _persist(hexId);
    }

    // ── Field cleaning ───────────────────────────────────────────────────────

    function _num4(v) { return +(+v).toFixed(4); }

    function _cleanLat(v) {
        const n = +v;
        if (!Number.isFinite(n)) return null;
        return _num4(Math.max(-90, Math.min(90, n)));
    }

    // Into (-180, 180], the range TerrainField's projector gives (atan2).
    function _cleanLon(v) {
        let n = +v;
        if (!Number.isFinite(n)) return null;
        n = ((n % 360) + 360) % 360;          // [0, 360)
        if (n > 180) n -= 360;                 // (-180, 180]
        return _num4(n);
    }

    function _cleanText(v, max) {
        return (v == null ? '' : String(v)).trim().slice(0, max);
    }

    function _cleanCat(v) {
        const k = (typeof v === 'string') ? v.trim() : '';
        return k || 'poi';
    }

    function _cleanSlot(v) {
        const n = +v;
        return (v !== '' && v != null && Number.isInteger(n) && n >= 0) ? n : null;
    }

    // A short random id, unique within the body. Uses Math.random, NEVER the
    // seeded `rng` in core.js: drawing from that would shift every system
    // generated after the edit. Ids are never reused — a deleted place's id is
    // not in the list any more, but a fresh one is 6 random hex digits, so a
    // collision with a remembered old id is vanishingly unlikely.
    function _newId(list) {
        const used = new Set(list.map(p => p && p.id));
        for (let i = 0; i < 1000; i++) {
            const id = 'p' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
            if (!used.has(id)) return id;
        }
        return 'p' + Date.now().toString(16);
    }

    function _currentSeed() {
        return (typeof masterSeed !== 'undefined' && masterSeed) || '';
    }
    function _currentFieldVersion() {
        return window.terrainFieldVersion || 1;
    }

    function _copy(p) { return Object.assign({}, p); }

    // ── Public API ───────────────────────────────────────────────────────────

    // Every place on a body, as copies (editing one does not change the map;
    // use update()). Non-object records are skipped. Always an array.
    function list(hexId, body) {
        const raw = _rawList(_hexState(hexId), _bodyName(body));
        if (!raw) return [];
        return raw.filter(p => p && typeof p === 'object' && !Array.isArray(p)).map(_copy);
    }

    // One place by id, as a copy, or null.
    function get(hexId, body, id) {
        if (id == null) return null;
        return list(hexId, body).find(p => p.id === id) || null;
    }

    // Every body on the hex that has places: { "<body name>": count }.
    function bodiesWithPlaces(hexId) {
        const st = _hexState(hexId);
        const out = {};
        if (!st || !st.places || typeof st.places !== 'object' || Array.isArray(st.places)) return out;
        for (const name of Object.keys(st.places)) {
            const n = list(hexId, name).length;
            if (n) out[name] = n;
        }
        return out;
    }

    // Returns { ok, place, reason }. lat and lon are required; everything else
    // is optional. The place records the seed and field version it was placed
    // under, as a pin does, so staleness() can flag it later.
    function add(hexId, body, fields) {
        const st = _hexState(hexId);
        if (!st) return { ok: false, reason: 'No system in this hex to add a place to.' };
        const f = fields || {};
        const lat = _cleanLat(f.lat), lon = _cleanLon(f.lon);
        if (lat == null || lon == null) return { ok: false, reason: 'A place needs a latitude and longitude.' };

        const bodyName = _bodyName(body);
        const existing = _rawList(st, bodyName) || [];
        const cat = _cleanCat(f.cat);
        const place = {
            id:   _newId(existing),
            cat,
            name: _cleanText(f.name, NAME_MAX),
            lat, lon,
        };
        const note = _cleanText(f.note, NOTE_MAX);
        if (note) place.note = note;
        if (f.capital && CAPITAL_CATS.has(cat)) place.capital = true;
        if (f.gmOnly) place.gmOnly = true;
        place.seed         = f.seed || _currentSeed();
        place.fieldVersion = f.fieldVersion || _currentFieldVersion();
        place.createdAt    = f.createdAt || new Date().toISOString().slice(0, 10);

        _writeList(hexId, st, bodyName, existing.concat([place]));
        return { ok: true, place: _copy(place) };
    }

    // Returns { ok, place, reason }. Only the fields named in `patch` change;
    // fields this version does not know are kept. Moving a place (a new lat or
    // lon) re-anchors it on today's ground, so its seed and field version are
    // refreshed and any stale flag clears.
    function update(hexId, body, id, patch) {
        const st = _hexState(hexId);
        const bodyName = _bodyName(body);
        const raw = _rawList(st, bodyName);
        const idx = raw ? raw.findIndex(p => p && typeof p === 'object' && p.id === id) : -1;
        if (idx < 0) return { ok: false, reason: 'That place no longer exists.' };
        const p = Object.assign({}, raw[idx]);
        const q = patch || {};
        const has = k => Object.prototype.hasOwnProperty.call(q, k);

        if (has('lat') || has('lon')) {
            const lat = has('lat') ? _cleanLat(q.lat) : _cleanLat(p.lat);
            const lon = has('lon') ? _cleanLon(q.lon) : _cleanLon(p.lon);
            if (lat == null || lon == null) return { ok: false, reason: 'A place needs a latitude and longitude.' };
            p.lat = lat; p.lon = lon;
            p.seed = _currentSeed();
            p.fieldVersion = _currentFieldVersion();
        }
        if (has('cat'))  p.cat  = _cleanCat(q.cat);
        if (has('name')) p.name = _cleanText(q.name, NAME_MAX);
        if (has('note')) {
            const note = _cleanText(q.note, NOTE_MAX);
            if (note) p.note = note; else delete p.note;
        }
        if (has('gmOnly')) { if (q.gmOnly) p.gmOnly = true; else delete p.gmOnly; }
        if (has('capital')) { if (q.capital) p.capital = true; else delete p.capital; }
        // Capital belongs only to a city or town, whichever field changed.
        if (p.capital && !CAPITAL_CATS.has(p.cat)) delete p.capital;

        const next = raw.slice();
        next[idx] = p;
        _writeList(hexId, st, bodyName, next);
        return { ok: true, place: _copy(p) };
    }

    // Returns { ok, reason }. A converted pin's place stays deleted: the
    // hex state's pinsConverted marker, not the place, records the conversion.
    function remove(hexId, body, id) {
        const st = _hexState(hexId);
        const bodyName = _bodyName(body);
        const raw = _rawList(st, bodyName);
        if (!raw) return { ok: false, reason: 'That place no longer exists.' };
        const next = raw.filter(p => !(p && typeof p === 'object' && p.id === id));
        if (next.length === raw.length) return { ok: false, reason: 'That place no longer exists.' };
        _writeList(hexId, st, bodyName, next);
        return { ok: true };
    }

    // The same test TerrainPins.mergeSites() makes for a pin: a place recorded
    // under a different master seed or terrain field version now sits on
    // different ground. Flagged, never hidden. A place with no recorded seed or
    // version has unknown provenance and is never flagged. Both current values
    // default to the live ones.
    function staleness(place, currentSeed, currentFieldVersion) {
        const p = place || {};
        const seedNow = (currentSeed !== undefined) ? currentSeed : _currentSeed();
        const fvNow   = (currentFieldVersion !== undefined) ? currentFieldVersion : _currentFieldVersion();
        const staleSeed  = !!(seedNow && p.seed && p.seed !== seedNow);
        const staleField = !!(fvNow && p.fieldVersion != null && p.fieldVersion !== fvNow);
        return { stale: staleSeed || staleField, staleSeed, staleField };
    }

    // ── Custom categories (WP5) ──────────────────────────────────────────────
    //
    // A MAP-LEVEL list, window.placeCategories (core.js), shared by every world
    // on the map: [{ key: "c_…", label, icon, color }]. The key is made once,
    // from the label, and NEVER changes afterwards: places store the key, so
    // renaming a category relabels its places instead of orphaning them.
    // Every edit goes back through normalizePlaceCategories() and is written
    // straight to the autosave with dbManager.savePlaceCategories(); the .json
    // picks it up at the next Save Map. No undo snapshot, as for places.

    const CAT_LABEL_MAX = 60;
    const CAT_ICON_MAX  = 8;       // UTF-16 units, the same cap normalize applies
    const CAT_DEFAULT_ICON  = '◆';
    const CAT_DEFAULT_COLOR = '#c49a3a';

    function customCategories() {
        return _customList().filter(e => e && typeof e === 'object' && typeof e.key === 'string')
                            .map(_copy);
    }

    // How many places on the whole map use a category key, and on how many
    // worlds. Counts every hex and every body, GM-only places included.
    function usageCount(key) {
        let places = 0, worlds = 0;
        if (typeof key !== 'string' || !key) return { places, worlds };
        try {
            if (typeof hexStates === 'undefined' || !hexStates || typeof hexStates.forEach !== 'function') {
                return { places, worlds };
            }
            hexStates.forEach(st => {
                const all = st && st.places;
                if (!all || typeof all !== 'object' || Array.isArray(all)) return;
                for (const body of Object.keys(all)) {
                    const arr = all[body];
                    if (!Array.isArray(arr)) continue;
                    const n = arr.filter(p => p && typeof p === 'object' && p.cat === key).length;
                    if (n) { places += n; worlds++; }
                }
            });
        } catch (e) { /* a count is advisory; never throw */ }
        return { places, worlds };
    }

    function _cleanCatLabel(v) { return _cleanText(v, CAT_LABEL_MAX).replace(/\s+/g, ' '); }
    function _cleanCatIcon(v) {
        const s = (v == null ? '' : String(v)).trim();
        // Cut on a code-point boundary so a surrogate pair is never halved.
        let out = '';
        for (const ch of s) { if ((out + ch).length > CAT_ICON_MAX) break; out += ch; }
        return out || CAT_DEFAULT_ICON;
    }
    function _cleanCatColor(v) {
        const s = (typeof v === 'string') ? v.trim() : '';
        if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
        if (/^#[0-9a-f]{3}$/i.test(s)) return ('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase();
        return null;
    }

    // A label must be non-empty and must not repeat another category's label
    // (core or custom, ignoring case), so the category menu is never ambiguous.
    function _labelProblem(label, exceptKey) {
        if (!label) return 'A category needs a name.';
        const lc = label.toLowerCase();
        if (CORE.some(c => c.label.toLowerCase() === lc)) {
            return `"${label}" is already a built-in category.`;
        }
        if (customCategories().some(c => c.key !== exceptKey && String(c.label || '').toLowerCase() === lc)) {
            return `There is already a custom category called "${label}".`;
        }
        return '';
    }

    // c_ + a slug of the label, made unique in the list. A label with no
    // usable letters (all symbols, say) gets a random key instead. Math.random,
    // never the seeded rng, for the same reason as place ids.
    function _newCatKey(label) {
        const used = new Set(customCategories().map(c => c.key));
        const slug = String(label || '').toLowerCase().normalize('NFKD')
            .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
        if (slug) {
            const base = 'c_' + slug;
            if (!used.has(base)) return base;
            for (let i = 2; i < 1000; i++) if (!used.has(base + '_' + i)) return base + '_' + i;
        }
        for (let i = 0; i < 1000; i++) {
            const k = 'c_' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
            if (!used.has(k)) return k;
        }
        return 'c_' + Date.now().toString(16);
    }

    function _commitCategories(list) {
        window.placeCategories = (typeof normalizePlaceCategories === 'function')
            ? normalizePlaceCategories(list) : list;
        try {
            if (window.dbManager && typeof window.dbManager.savePlaceCategories === 'function') {
                window.dbManager.savePlaceCategories();
            }
        } catch (e) { /* best effort */ }
    }

    // Returns { ok, category, reason }.
    function addCategory(fields) {
        const f = fields || {};
        const label = _cleanCatLabel(f.label);
        const why = _labelProblem(label, null);
        if (why) return { ok: false, reason: why };
        const cat = {
            key:   _newCatKey(label),
            label,
            icon:  _cleanCatIcon(f.icon),
            color: _cleanCatColor(f.color) || CAT_DEFAULT_COLOR,
        };
        _commitCategories(customCategories().concat([cat]));
        return { ok: true, category: _copy(cat) };
    }

    // Returns { ok, category, reason }. Label, icon and colour may change; the
    // key never does. Fields this version does not know are kept.
    function updateCategory(key, patch) {
        const list = customCategories();
        const idx = list.findIndex(c => c.key === key);
        if (idx < 0) return { ok: false, reason: 'That category no longer exists.' };
        const q = patch || {};
        const has = k => Object.prototype.hasOwnProperty.call(q, k);
        const c = Object.assign({}, list[idx]);
        if (has('label')) {
            const label = _cleanCatLabel(q.label);
            const why = _labelProblem(label, key);
            if (why) return { ok: false, reason: why };
            c.label = label;
        }
        if (has('icon'))  c.icon  = _cleanCatIcon(q.icon);
        if (has('color')) {
            const col = _cleanCatColor(q.color);
            if (!col) return { ok: false, reason: 'The colour must be a hex value such as #c49a3a.' };
            c.color = col;
        }
        list[idx] = c;
        _commitCategories(list);
        return { ok: true, category: _copy(c) };
    }

    // Returns { ok, reason, usage }. Refused while any place on the map uses
    // the category, with the count, so nothing is ever orphaned on purpose.
    function removeCategory(key) {
        const list = customCategories();
        const c = list.find(e => e.key === key);
        if (!c) return { ok: false, reason: 'That category no longer exists.' };
        const usage = usageCount(key);
        if (usage.places) {
            return {
                ok: false, usage,
                reason: `"${c.label || key}" is used by ${usage.places} place${usage.places === 1 ? '' : 's'}`
                      + ` on ${usage.worlds} world${usage.worlds === 1 ? '' : 's'}. `
                      + 'Move those places to another category or delete them first.',
            };
        }
        _commitCategories(list.filter(e => e.key !== key));
        return { ok: true, usage };
    }

    // ── Pins become places (v0.20.0 regional map rework, Sean 2026-11-29) ───
    //
    // Pins are retired; places replace them (manifest §0.0.D, rulings 5 and
    // 6). An older save's pins are turned into places as the file loads:
    //   * each keeps its lat/lon, and its label as the name, or "Site N"
    //     (slot + 1) when it had none — the name the export already used
    //     (ExportCore.sheetLabel), so the exported sheets keep their names;
    //   * category `poi` (Sean, 2026-11-29);
    //   * the pin's seed and field version are carried over only if it had
    //     them, so a pin that was stale stays flagged, and one with unknown
    //     provenance stays unflagged, exactly as mergeSites() treated it;
    //   * slot order is kept, after any places the body already had.
    // state.terrainPins is NEVER touched (CLAUDE.md rule 6): it stays on the
    // hex state, on load and on every later save.
    //
    // THE MARKER. state.pinsConverted = { "<body name>": [slot, ...] } records
    // each pin that has been converted. It lives on the hex state, not on the
    // place, so a converted place the user deletes is NOT re-created at the
    // next load. Like places, it must never join HEX_VIEW_STATE_KEYS.
    //
    // Same body key as the pin. That keeps an RTT mainworld's pins, filed
    // under the system name, under the name the panel files its places by.
    //
    // Returns the number of places made. Never throws on junk.
    function convertPins(st) {
        if (!st || typeof st !== 'object') return 0;
        const pins = st.terrainPins;
        if (!pins || typeof pins !== 'object' || Array.isArray(pins)) return 0;
        let made = 0;
        for (const bodyName of Object.keys(pins)) {
            const slots = pins[bodyName];
            if (!slots || typeof slots !== 'object' || Array.isArray(slots)) continue;
            const doneRaw = st.pinsConverted && typeof st.pinsConverted === 'object'
                         && !Array.isArray(st.pinsConverted) ? st.pinsConverted[bodyName] : null;
            const done = new Set(Array.isArray(doneRaw) ? doneRaw.map(Number) : []);
            const order = Object.keys(slots)
                .map(k => _cleanSlot(k)).filter(s => s != null)
                .sort((a, b) => a - b);
            const fresh = [];
            for (const slot of order) {
                if (done.has(slot)) continue;
                const pin = slots[String(slot)];
                if (!pin || typeof pin !== 'object') continue;
                // The exporter skipped a pin without numeric coordinates
                // (pinnedSitesFor), so it never had a sheet; skip it here too.
                if (typeof pin.lat !== 'number' || typeof pin.lon !== 'number') continue;
                const lat = _cleanLat(pin.lat), lon = _cleanLon(pin.lon);
                if (lat == null || lon == null) continue;
                const existing = (_rawList(st, bodyName) || []).concat(fresh);
                const place = {
                    id:   _newId(existing),
                    cat:  'poi',
                    name: _cleanText(pin.label, NAME_MAX) || ('Site ' + (slot + 1)),
                    lat, lon,
                };
                if (typeof pin.seed === 'string' && pin.seed) place.seed = pin.seed;
                if (pin.fieldVersion != null) place.fieldVersion = pin.fieldVersion;
                place.createdAt = (typeof pin.pinnedAt === 'string' && pin.pinnedAt)
                    ? pin.pinnedAt : new Date().toISOString().slice(0, 10);
                fresh.push(place);
                done.add(slot);
            }
            if (!fresh.length) continue;
            if (!st.places || typeof st.places !== 'object' || Array.isArray(st.places)) st.places = {};
            st.places[bodyName] = (_rawList(st, bodyName) || []).concat(fresh);
            if (!st.pinsConverted || typeof st.pinsConverted !== 'object' || Array.isArray(st.pinsConverted)) {
                st.pinsConverted = {};
            }
            st.pinsConverted[bodyName] = Array.from(done).sort((a, b) => a - b);
            made += fresh.length;
        }
        return made;
    }

    // ── Markers on a regional sheet (v0.20.0 regional map rework) ────────────
    //
    // ONE drawing of a place marker on a regional sheet, shared by the panel
    // (terrain_panel.js drawPlaces) and the exporters (ExportCore
    // renderRegionalSheet, ruling 7), so an exported sheet shows its markers
    // exactly as the screen did. Drawn on top of a finished sheet, never inside
    // the renderer.
    //   g        2D context to draw on
    //   places   the places to draw (the caller has already applied the GM filter)
    //   o.proj     TerrainField.projector(field): toScreen(lat, lon) -> field px
    //   o.toCanvas (fieldX, fieldY) -> canvas px
    //   o.clip     { x, y, w, h }: the map plate on the canvas; nothing is drawn outside it
    //   o.light    White Background (printMode)
    // Returns how many markers fell inside the plate.
    const MARKER_ICON_FONT  = '20px "Segoe UI Symbol", "Noto Sans Symbols 2", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
    const MARKER_LABEL_FONT = 'bold 15px "Share Tech Mono", "Courier New", monospace';
    // A few symbols (the anchor among them) default to colour-emoji
    // presentation, which ignores fillStyle; U+FE0E asks for the text form.
    const _glyph = icon => (icon || '●') + '︎';

    function drawSheetMarkers(g, places, o) {
        if (!g || !Array.isArray(places) || !places.length || !o || !o.proj || !o.toCanvas || !o.clip) return 0;
        const clip = o.clip, light = !!o.light;
        const halo = light ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.85)';
        const ink  = light ? '#111' : '#f0f4f4';
        let n = 0;
        g.save();
        g.beginPath(); g.rect(clip.x, clip.y, clip.w, clip.h); g.clip();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.textBaseline = 'middle';
        for (const p of places) {
            if (!p || typeof p !== 'object') continue;
            const lat = +p.lat, lon = +p.lon;
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
            const s = o.proj.toScreen(lat, lon);
            if (!s.front) continue;
            const c = o.toCanvas(s.x, s.y);
            if (c.x < clip.x - 40 || c.y < clip.y - 40 ||
                c.x > clip.x + clip.w + 40 || c.y > clip.y + clip.h + 40) continue;
            if (c.x >= clip.x && c.y >= clip.y && c.x <= clip.x + clip.w && c.y <= clip.y + clip.h) n++;
            const cat = categoryOf(p.cat);
            if (p.capital) {
                g.beginPath(); g.arc(c.x, c.y, 13, 0, Math.PI * 2);
                g.strokeStyle = halo; g.lineWidth = 4.5; g.stroke();
                g.strokeStyle = cat.color; g.lineWidth = 2; g.stroke();
            }
            g.font = MARKER_ICON_FONT; g.textAlign = 'center';
            g.lineJoin = 'round';
            g.strokeStyle = light ? 'rgba(0,0,0,0.8)' : 'rgba(0,0,0,0.9)';
            g.lineWidth = 4;
            g.strokeText(_glyph(cat.icon), c.x, c.y);
            g.fillStyle = cat.color;
            g.fillText(_glyph(cat.icon), c.x, c.y);
            const label = (p.name && String(p.name).trim()) || cat.label;
            g.font = MARKER_LABEL_FONT;
            const tw = g.measureText(label).width;
            const flipLeft = c.x + 15 + tw > clip.x + clip.w - 4;
            g.textAlign = flipLeft ? 'right' : 'left';
            const tx = flipLeft ? c.x - 15 : c.x + 15;
            g.strokeStyle = halo; g.lineWidth = 3.5;
            g.strokeText(label, tx, c.y);
            g.fillStyle = ink;
            g.fillText(label, tx, c.y);
        }
        g.restore();
        return n;
    }

    // Converts every hex in hexStates. Returns the ids of the hexes changed,
    // so a loader can write just those back to the autosave.
    function convertAllPins() {
        const changed = [];
        try {
            if (typeof hexStates === 'undefined' || !hexStates || !hexStates.forEach) return changed;
            hexStates.forEach((st, hexId) => { if (convertPins(st)) changed.push(hexId); });
        } catch (e) { console.warn('[places] pin conversion failed:', e); }
        return changed;
    }

    return {
        CORE_CATEGORIES: CORE.map(c => Object.freeze(Object.assign({}, c))),
        GROUPS: GROUPS.map(g => Object.freeze(Object.assign({}, g))),
        CAPITAL_CATS: Array.from(CAPITAL_CATS),
        NAME_MAX, CAT_LABEL_MAX, CAT_ICON_MAX, CAT_DEFAULT_ICON, CAT_DEFAULT_COLOR,
        isCoreKey, categoryOf,
        list, get, bodiesWithPlaces, add, update, remove,
        staleness, convertPins, convertAllPins, drawSheetMarkers,
        customCategories, usageCount, addCategory, updateCategory, removeCategory,
    };
})();

window.WorldPlaces = WorldPlaces;
