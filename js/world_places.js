'use strict';

// =============================================================================
// WORLD_PLACES.JS — Named, categorised places on a world (v0.20.0, WP1)
//
// A PLACE is a named point of a given category (a starport, a city, a ruin, a
// peak) at a lat/lon on one body. It is NOT a view: the framed regional maps in
// terrain_pins.js are views, and the two are kept apart on purpose (spec D1,
// directives/world_places_spec.md). A view may later be opened AT a place via
// the optional `viewSlot`, but neither needs the other, and deleting one never
// touches the other.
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
        const slot = _cleanSlot(f.viewSlot);
        if (slot != null) place.viewSlot = slot;
        place.seed         = f.seed || _currentSeed();
        place.fieldVersion = f.fieldVersion || _currentFieldVersion();
        place.createdAt    = f.createdAt || new Date().toISOString().slice(0, 10);

        _writeList(hexId, st, bodyName, existing.concat([place]));
        return { ok: true, place: _copy(place) };
    }

    // Returns { ok, place, reason }. Only the fields named in `patch` change;
    // fields this version does not know are kept. Moving a place (a new lat or
    // lon) re-anchors it on today's ground, so its seed and field version are
    // refreshed and any stale flag clears. A `viewSlot` of null unlinks it.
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
        if (has('viewSlot')) {
            const slot = _cleanSlot(q.viewSlot);
            if (slot != null) p.viewSlot = slot; else delete p.viewSlot;
        }
        // Capital belongs only to a city or town, whichever field changed.
        if (p.capital && !CAPITAL_CATS.has(p.cat)) delete p.capital;

        const next = raw.slice();
        next[idx] = p;
        _writeList(hexId, st, bodyName, next);
        return { ok: true, place: _copy(p) };
    }

    // Returns { ok, reason }. Leaves any view the place was linked to alone.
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

    // Unlinks every place on a body from a view slot, for when that view is
    // cleared. The places themselves stay (spec §2).
    function unlinkView(hexId, body, slot) {
        const s = _cleanSlot(slot);
        if (s == null) return 0;
        let n = 0;
        for (const p of list(hexId, body)) {
            if (p.viewSlot === s) { update(hexId, body, p.id, { viewSlot: null }); n++; }
        }
        return n;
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

    return {
        CORE_CATEGORIES: CORE.map(c => Object.freeze(Object.assign({}, c))),
        GROUPS: GROUPS.map(g => Object.freeze(Object.assign({}, g))),
        CAPITAL_CATS: Array.from(CAPITAL_CATS),
        NAME_MAX, CAT_LABEL_MAX, CAT_ICON_MAX, CAT_DEFAULT_ICON, CAT_DEFAULT_COLOR,
        isCoreKey, categoryOf,
        list, get, bodiesWithPlaces, add, update, remove, unlinkView,
        staleness,
        customCategories, usageCount, addCategory, updateCategory, removeCategory,
    };
})();

window.WorldPlaces = WorldPlaces;
