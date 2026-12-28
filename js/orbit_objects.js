'use strict';

// =============================================================================
// ORBIT_OBJECTS.JS — objects the user places on a world's or belt's orbit
// (Sean, 2026-12-27; manifest §0.0.D open item 22)
//
// An asteroid, station or satellite that rides on an existing body's orbit: it
// keeps that orbit's pace, so it never drifts from its host. The orrery and its
// Distances window (js/system_viewer.js) work out where it is; this file holds
// the saved records and the Objects window.
//
// STORAGE — on the hex state, so it saves with the map and an older file simply
// has none:
//   state.orbitObjects = { "<host name>": [ {id, name, kind, pos, angle, note} ] }
//   pos: 'L4' | 'L5' | 'L3' | 'angle' (then `angle`, degrees ahead of the host).
// Never one of the system's `worlds`: an extra world gets a starting angle and a
// drawn ring of its own. Never in HEX_VIEW_STATE_KEYS (core.js).
//
// Reading is forgiving: an unknown kind or position still loads, and a field this
// version doesn't know is kept. Hosts are found by NAME, the same as places and
// painted terrain. When a host is gone its objects go too (Sean, 2026-12-27):
// TerrainEdits.pruneOrphans() does both.
// =============================================================================

const OrbitObjects = (() => {

    // Never rename keys once shipped; saved files store them.
    const KINDS = [
        { key: 'asteroid',  label: 'Asteroid' },
        { key: 'station',   label: 'Station' },
        { key: 'satellite', label: 'Satellite' },
        { key: 'ship',      label: 'Ship' },
        { key: 'other',     label: 'Other' },
    ];
    const POSITIONS = [
        { key: 'L4',    label: 'L4 (60° ahead)',   deg: 60 },
        { key: 'L5',    label: 'L5 (60° behind)',  deg: -60 },
        { key: 'L3',    label: 'L3 (opposite)',    deg: 180 },
        { key: 'angle', label: 'Another angle' },
    ];
    const MAX_NAME = 60, MAX_NOTE = 300;

    const kindOf = rec => KINDS.find(k => k.key === rec.kind) || KINDS[KINDS.length - 1];
    const keyOf  = name => (typeof name === 'string' ? name.trim() : '') || 'Unnamed';
    const isMap  = v => !!v && typeof v === 'object' && !Array.isArray(v);

    const _newId = () => 'o' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

    // Degrees ahead of the host, in the direction the host travels.
    function offsetDeg(rec) {
        const p = POSITIONS.find(q => q.key === rec.pos);
        if (p && p.deg != null) return p.deg;
        const a = Number(rec.angle);
        return isFinite(a) ? a : 0;
    }

    function positionText(rec) {
        const p = POSITIONS.find(q => q.key === rec.pos);
        if (p && p.deg != null) return p.label;
        const a = Math.round(offsetDeg(rec) * 100) / 100;   // a clicked angle is stored finer than this
        return a < 0 ? `${-a}° behind` : `${a}° ahead`;
    }

    // Every readable object of a hex state: [{ host, rec }].
    function list(state) {
        const out = [];
        if (!state || !isMap(state.orbitObjects)) return out;
        Object.keys(state.orbitObjects).forEach(host => {
            const l = state.orbitObjects[host];
            if (Array.isArray(l)) l.forEach(rec => {
                if (!isMap(rec)) return;
                if (rec.id == null) rec.id = _newId();
                out.push({ host, rec });
            });
        });
        return out;
    }

    function _take(state, id) {
        if (!isMap(state.orbitObjects)) return;
        Object.keys(state.orbitObjects).forEach(host => {
            const l = state.orbitObjects[host];
            if (!Array.isArray(l) || !l.some(r => r && r.id === id)) return;
            const left = l.filter(r => !r || r.id !== id);
            if (left.length) state.orbitObjects[host] = left; else delete state.orbitObjects[host];
        });
        if (!Object.keys(state.orbitObjects).length) delete state.orbitObjects;
    }

    function _put(state, host, rec) {
        _take(state, rec.id);
        if (!isMap(state.orbitObjects)) state.orbitObjects = {};
        const l = state.orbitObjects[host];
        state.orbitObjects[host] = (Array.isArray(l) ? l : []).concat(rec);
    }

    function _persist(hexId) {
        try {
            if (window.dbManager && typeof window.dbManager.saveHexes === 'function') window.dbManager.saveHexes([hexId]);
        } catch (e) { /* best effort */ }
    }

    // An edit takes no undo snapshot, so an undo of some other action would drop
    // it. As for painted terrain, it is written into the hex's copy in every
    // snapshot instead, where that copy holds the host.
    function _carry(hexId, host, rec, id) {
        [window.undoStack, window.redoStack].forEach(stack => (Array.isArray(stack) ? stack : []).forEach(snap => {
            const e = snap && Array.isArray(snap.hexStates) && snap.hexStates.find(x => x && x[0] === hexId);
            const st = e && e[1];
            if (!st || typeof st !== 'object') return;
            if (!rec) { _take(st, id); return; }
            if (_hasWorld(st, host)) _put(st, host, JSON.parse(JSON.stringify(rec)));
        }));
    }

    function _hasWorld(state, host) {
        try {
            const n = SystemViewer.normalizeSystem(state);
            return !!n && (n.worlds || []).some(w => w && w.type !== 'Empty' && keyOf(w.name) === host);
        } catch (e) { return false; }
    }

    // Adds `rec`, or replaces the one with its id (whichever host it was on).
    function save(hexId, hostName, rec) {
        const st = hexStates.get(hexId);
        if (!st) return null;
        const host = keyOf(hostName);
        const old  = rec.id ? (list(st).find(o => o.rec.id === rec.id) || {}).rec : null;
        const out  = Object.assign({}, old, rec, {
            id: rec.id || _newId(),
        });
        if (out.pos !== 'angle') delete out.angle;
        if (!out.note) delete out.note;
        _put(st, host, out);
        _carry(hexId, host, out);
        _persist(hexId);
        return out;
    }

    function remove(hexId, id) {
        const st = hexStates.get(hexId);
        if (!st) return;
        _take(st, id);
        _carry(hexId, null, null, id);
        _persist(hexId);
    }

    // Objects follow a renamed host. `renames`: Map old name → new name, applied
    // together so two worlds can swap names.
    function renameHosts(hexId, state, renames) {
        if (!state || !isMap(state.orbitObjects) || !renames.size) return;
        const to = new Map([...renames].map(([a, b]) => [keyOf(a), keyOf(b)]));
        const out = {};
        Object.keys(state.orbitObjects).forEach(host => {
            const k = to.has(host) ? to.get(host) : host, l = state.orbitObjects[host];
            out[k] = Array.isArray(out[k]) && Array.isArray(l) ? out[k].concat(l) : l;
        });
        state.orbitObjects = out;
        _persist(hexId);
    }

    // After one body was renamed in System Details. A renamed moon can share the
    // host's old name, so nothing moves while a world still has it.
    function bodyRenamed(hexId, state, oldName, newName) {
        if (!state || !isMap(state.orbitObjects) || keyOf(oldName) === keyOf(newName)) return;
        if (_hasWorld(state, keyOf(oldName))) return;
        renameHosts(hexId, state, new Map([[oldName, newName]]));
    }

    // ── The Objects window ───────────────────────────────────────────────────

    // opts: { parent, top, hexId, light, hosts(): [{ name, belt }], shown, onShow(on),
    //         onChange(), onClose(), locked(), startPlacing({ host(), onPick(host, deg), onEnd() }),
    //         stopPlacing() }. Returns { box, render, close }.
    function openPanel(opts) {
        const P = opts.light
            ? { bg: '#ffffff', border: '#45a29e', line: '#45a29e44', text: '#1a1a2e', accent: '#0d6b64', sub: '#4a5568', warn: '#b45309' }
            : { bg: '#0b0f14', border: '#45a29e', line: '#45a29e33', text: '#c5c6c7', accent: '#66fcf1', sub: '#8a8f94', warn: '#f0b45a' };
        const el = (tag, text, style, props) => {
            const e = document.createElement(tag);
            if (text != null) e.textContent = text;
            Object.assign(e.style, style || {});
            return Object.assign(e, props || {});
        };
        const input = { background: P.bg, border: `1px solid ${P.border}`, color: P.accent, fontFamily: 'inherit',
                        fontSize: '12px', padding: '2px 4px', boxSizing: 'border-box' };
        const button = (text, title, fn) => {
            const b = el('button', text, { background: 'transparent', border: `1px solid ${P.border}`, color: P.accent,
                padding: '2px 8px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '11px' }, { title });
            b.addEventListener('click', fn);
            return b;
        };

        const box = el('div', null, {
            position: 'fixed', left: '16px', top: `${opts.top}px`, width: '360px', maxWidth: 'calc(100vw - 32px)',
            maxHeight: '75vh', zIndex: '9050', display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
            background: P.bg, color: P.text, border: `1px solid ${P.border}`, fontSize: '12px', lineHeight: '1.5'
        }, { id: 'sv-objects' });

        const close = () => { box.remove(); opts.onClose(); };
        const head = el('div', null, { display: 'flex', alignItems: 'center', padding: '6px 10px', cursor: 'move',
                                       borderBottom: `1px solid ${P.line}`, flexShrink: '0' });
        const x = button('✕', 'Close the Objects window', close);
        Object.assign(x.style, { marginLeft: 'auto', border: 'none', fontSize: '13px' });
        head.append(el('strong', 'Objects on orbits', { color: P.accent }), x);
        head.addEventListener('mousedown', e => {
            if (e.target === x) return;
            e.preventDefault();
            const r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
            const move = m => {
                box.style.left = `${Math.max(0, Math.min(window.innerWidth - 60, m.clientX - dx))}px`;
                box.style.top  = `${Math.max(0, Math.min(window.innerHeight - 30, m.clientY - dy))}px`;
            };
            const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
            window.addEventListener('mousemove', move);
            window.addEventListener('mouseup', up);
        });

        const scroller = el('div', null, { overflowY: 'auto', padding: '8px 10px', minHeight: '0' });
        const showLbl = el('label', null, { display: 'flex', alignItems: 'center', gap: '5px', color: P.sub, cursor: 'pointer' },
                           { title: 'Untick to hide every object from the orrery, its GIFs and Distances' });
        const show = el('input', null, null, { type: 'checkbox', id: 'sv-obj-show', checked: opts.shown });
        show.addEventListener('change', () => opts.onShow(show.checked));
        showLbl.append(show, 'Show objects');
        const rows = el('div', null, { margin: '6px 0' }, { id: 'sv-obj-list' });

        // The add/edit form
        let editing = null;   // id of the object being edited
        const form = el('form', null, { display: 'grid', gridTemplateColumns: '74px 1fr', gap: '5px 8px', alignItems: 'center',
                                        borderTop: `1px solid ${P.line}`, paddingTop: '8px' });
        const title = el('strong', '', { gridColumn: '1 / 3', color: P.accent });
        const field = (label, ctl) => {
            Object.assign(ctl.style, input, { width: '100%' });
            const l = el('label', label, { color: P.sub }, { htmlFor: ctl.id });
            form.append(l, ctl);
            return l;
        };
        const options = (sel, l) => sel.replaceChildren(...l.map(o =>
            el('option', o.label, { background: P.bg, color: P.text }, { value: o.key })));
        const name = el('input', null, null, { id: 'sv-obj-name', type: 'text', maxLength: MAX_NAME, autocomplete: 'off' });
        const kind = el('select', null, null, { id: 'sv-obj-kind' });
        const host = el('select', null, null, { id: 'sv-obj-host' });
        const pos  = el('select', null, null, { id: 'sv-obj-pos' });
        const ang  = el('input', null, null, { id: 'sv-obj-angle', type: 'number', step: 'any' });
        const note = el('input', null, null, { id: 'sv-obj-note', type: 'text', maxLength: MAX_NOTE, autocomplete: 'off' });
        form.appendChild(title);
        field('Name', name);
        field('Kind', kind);
        field('Orbit of', host);
        field('Position', pos);
        const angLbl = field('Degrees', ang);
        ang.title = 'Degrees ahead along the orbit; a minus number is behind';
        const placeBtn = button('Place on map', 'Click a spot on an orbit in the orrery instead of choosing an angle', () => {
            if (placing) { opts.stopPlacing(); return; }
            if (locked()) return;
            err.style.display = 'none';
            opts.startPlacing({
                host:   () => host.value,
                onPick: (key, deg) => { host.value = key; syncPosition('angle'); ang.value = String(deg); (name.value.trim() ? saveBtn : name).focus(); },
                onEnd:  () => setPlacing(false),
            });
            setPlacing(true);
        });
        placeBtn.type = 'button';
        placeBtn.id = 'sv-obj-place';
        const placeHint = el('div', 'Click on or near an orbit. Scroll to zoom in for a finer angle, drag to move, Escape to cancel.',
            { gridColumn: '1 / 3', color: P.sub, display: 'none' }, { id: 'sv-obj-place-hint' });
        form.append(el('span'), placeBtn, placeHint);
        let placing = false;
        function setPlacing(on) {
            placing = on;
            placeBtn.textContent = on ? 'Cancel placing' : 'Place on map';
            placeHint.style.display = on ? '' : 'none';
        }
        field('Note', note);
        const err = el('div', '', { gridColumn: '1 / 3', color: P.warn, display: 'none' }, { id: 'sv-obj-error' });
        const btns = el('div', null, { gridColumn: '1 / 3', display: 'flex', gap: '8px' });
        const saveBtn = button('Add', 'Save this object with the map', () => {});
        saveBtn.type = 'submit';
        saveBtn.id = 'sv-obj-save';
        const cancelBtn = button('Cancel', 'Stop editing this object', () => fill(null));
        cancelBtn.type = 'button';
        btns.append(saveBtn, cancelBtn);
        form.append(err, btns);
        options(kind, KINDS);

        const beltHost = () => (opts.hosts().find(h => keyOf(h.name) === host.value) || {}).belt;
        // A belt has no one body to be ahead of, so only an angle round it means anything.
        function syncPosition(want) {
            const belt = beltHost();
            options(pos, belt ? [{ key: 'angle', label: 'Angle round the belt' }] : POSITIONS);
            pos.value = !belt && POSITIONS.some(p => p.key === want) ? want : (belt ? 'angle' : 'L4');
            syncAngle();
        }
        function syncAngle() {
            ang.style.display = angLbl.style.display = pos.value === 'angle' ? '' : 'none';
        }
        host.addEventListener('change', () => syncPosition(pos.value));
        pos.addEventListener('change', syncAngle);

        function fill(item) {
            opts.stopPlacing();
            const rec = item ? item.rec : {};
            const hosts = opts.hosts();
            editing = item ? rec.id : null;
            title.textContent = item ? 'Edit object' : 'Add an object';
            saveBtn.textContent = item ? 'Save changes' : 'Add';
            cancelBtn.style.display = item ? '' : 'none';
            err.style.display = 'none';
            options(host, hosts.map(h => ({ key: keyOf(h.name), label: h.name + (h.belt ? ' (belt)' : '') })));
            name.value = rec.name || '';
            kind.value = (item ? kindOf(rec) : KINDS[0]).key;
            note.value = rec.note || '';
            if (item && hosts.some(h => keyOf(h.name) === item.host)) host.value = item.host;
            ang.value = rec.pos === 'angle' ? String(offsetDeg(rec)) : '90';
            syncPosition(rec.pos || 'L4');
            [name, kind, host, pos, ang, note, placeBtn, saveBtn].forEach(c => { c.disabled = !hosts.length; });
            if (!hosts.length) fail('This system has no named world or belt to share an orbit with.');
        }
        function locked() {
            if (!opts.locked()) return false;
            fail('Close Edit System first, then change objects.');
            return true;
        }
        function fail(text) { err.textContent = text; err.style.display = ''; }

        form.addEventListener('submit', e => {
            e.preventDefault();
            if (locked()) return;
            const nm = name.value.trim();
            if (!nm) { fail('Give the object a name.'); name.focus(); return; }
            const rec = { name: nm, kind: kind.value, pos: pos.value, note: note.value.trim() };
            if (editing) rec.id = editing;
            if (rec.pos === 'angle') {
                const a = parseFloat(ang.value);
                if (!isFinite(a)) { fail('Give the angle in degrees.'); ang.focus(); return; }
                rec.angle = a % 360;
                if (!rec.angle && !beltHost()) { fail('At 0° the object would be inside its host. Choose another angle.'); ang.focus(); return; }
            }
            if (!save(opts.hexId, host.value, rec)) { fail('This hex no longer holds a system.'); return; }
            opts.onChange();
            render();
        });

        function render() {
            const items = list(hexStates.get(opts.hexId));
            const names = new Set(opts.hosts().map(h => keyOf(h.name)));
            rows.replaceChildren(...items.map(it => {
                const row = el('div', null, { display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 0', borderTop: `1px solid ${P.line}` });
                const lost = !names.has(it.host);
                const text = el('div', null, { flex: '1', minWidth: '0', overflowWrap: 'anywhere' });
                text.append(el('div', it.rec.name || 'Unnamed object'),
                    el('div', lost ? `Not shown: no "${it.host}" in this system` : `${kindOf(it.rec).label} · ${positionText(it.rec)} · ${it.host}`,
                       { color: lost ? P.warn : P.sub, fontSize: '11px' }));
                row.append(text, button('Edit', 'Change this object', () => fill(it)),
                    button('Delete', 'Delete this object from the map', () => { if (locked()) return; remove(opts.hexId, it.rec.id); opts.onChange(); render(); }));
                return row;
            }));
            if (!items.length) rows.appendChild(el('div', 'None yet. An object shares a world\'s or belt\'s orbit and keeps its pace.', { color: P.sub }));
            fill(null);
        }

        scroller.append(showLbl, rows, form);
        box.append(head, scroller);
        opts.parent.appendChild(box);
        render();
        return { box, render, close };
    }

    return { KINDS, POSITIONS, keyOf, kindOf, offsetDeg, positionText, list, save, remove,
             renameHosts, bodyRenamed, openPanel };
})();

window.OrbitObjects = OrbitObjects;
