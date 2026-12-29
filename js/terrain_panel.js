'use strict';

// =============================================================================
// TERRAIN_PANEL.JS — Regional map panel for the main app (v0.18 spike)
//
// The entire in-app UI for regional surface maps lives here, so the hook into
// hex_editor.js is a single button. Nothing else in the shipped app changes.
//
// CONTINUITY: hex_editor passes PlanetRenderer.imageSeed(hexId, body) — a
// string like "1105-Kteiroa" — as the seed, and renderFlatMap feeds that string
// in as its hexId. This panel does exactly the same, so the base field here is
// bit-identical to the flat map the user just came from. It also honours the
// two live tuning globals (planetContinentalDefinition / planetCoastlineComplexity)
// for the same reason.
//
// Exposes: window.TerrainPanel  { open }
// =============================================================================

const TerrainPanel = (() => {

    const TEAL = '#66fcf1', TEAL_DIM = '#45a29e', INK = '#c5d4d3', DIM = '#8ab8b5';
    // Used only for a place whose terrain has been rebuilt under another master
    // seed or field version — deliberately not red: nothing is broken, the place is just describing
    // ground that no longer looks the way it did.
    const AMBER = '#e0b062';

    function el(tag, style, text) {
        const e = document.createElement(tag);
        if (style) Object.assign(e.style, style);
        if (text !== undefined) e.textContent = text;
        return e;
    }

    const btnStyle = {
        padding: '4px 10px', background: 'transparent',
        border: '1px solid ' + TEAL_DIM + '55', color: DIM, cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '11px', borderRadius: '2px',
    };

    function mkBtn(label, onClick, primary) {
        const b = el('button', btnStyle, label);
        if (primary) Object.assign(b.style, { border: '1px solid ' + TEAL, color: TEAL });
        b.addEventListener('click', onClick);
        return b;
    }

    function labelled(text, control) {
        const row = el('label', {
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: '8px', margin: '5px 0', fontSize: '11px', color: DIM,
        });
        row.appendChild(el('span', null, text));
        row.appendChild(control);
        return row;
    }

    const fmtLat = v => Math.abs(v).toFixed(2) + '°' + (v >= 0 ? 'N' : 'S');
    const fmtLon = v => Math.abs(v).toFixed(2) + '°' + (v >= 0 ? 'E' : 'W');

    // ── Custom place categories manager (World Places WP5) ──────────────────
    //
    // The map-level custom list (window.placeCategories): name, icon and
    // colour. The data rules — keys made once from the name and never changed,
    // labels unique, delete refused while places use it — live in
    // world_places.js; this is only the form. Every edit is saved to the
    // autosave there (dbManager.savePlaceCategories). onChange runs after
    // each edit so the caller can redraw markers and rebuild menus.
    //
    // Escape is caught on WINDOW in the capture phase, which runs before the
    // place dialog's and the locator's capturing listeners on document, so one
    // Escape closes only this, whatever it was opened on top of.
    const CAT_ICON_PRESETS = ['◆', '●', '■', '▲', '▼', '★', '✚', '✖', '⬟', '⬢', '♦', '☗', '⚑', '✪', '☢', '⌘'];
    const CAT_ICON_CSS = '"Segoe UI Symbol", "Noto Sans Symbols 2", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
    const catGlyph = icon => (icon || '●') + '︎';

    function openCategoryManager(onChange) {
        if (!window.WorldPlaces) return null;
        const sheet = el('div', {
            position: 'fixed', inset: '0', zIndex: '10003',
            background: 'rgba(2,6,10,0.7)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            fontFamily: '"Share Tech Mono", "Courier New", monospace',
        });
        sheet.id = 'place-category-manager';
        const box = el('div', {
            background: '#06090d', border: '1px solid ' + TEAL_DIM + '88',
            padding: '14px', width: '380px', display: 'flex', flexDirection: 'column',
            gap: '2px', color: INK,
        });
        const fieldStyle = {
            background: '#0b1017', color: INK, border: '1px solid ' + TEAL_DIM + '44',
            fontFamily: 'inherit', fontSize: '11px', boxSizing: 'border-box',
        };
        box.appendChild(el('div', { color: TEAL, fontSize: '12px', letterSpacing: '.08em',
                                    marginBottom: '4px' }, 'CUSTOM PLACE CATEGORIES'));
        box.appendChild(el('div', { fontSize: '9.5px', color: DIM, lineHeight: '1.35',
                                    marginBottom: '6px' },
            'Shared by every world on this map and saved with it. A category that places '
          + 'still use cannot be deleted.'));

        const listBox = el('div', { maxHeight: '220px', overflowY: 'auto', marginBottom: '6px',
                                    borderTop: '1px solid ' + TEAL_DIM + '33',
                                    borderBottom: '1px solid ' + TEAL_DIM + '33', padding: '2px 0' });
        const formHead = el('div', { color: DIM, fontSize: '10px', letterSpacing: '.08em',
                                     margin: '6px 0 2px' }, 'NEW CATEGORY');
        const inLabel = el('input', Object.assign({}, fieldStyle, { width: '200px' }));
        inLabel.type = 'text'; inLabel.maxLength = WorldPlaces.CAT_LABEL_MAX;
        inLabel.placeholder = 'Name, e.g. Ancient Monolith';
        const inIcon = el('input', Object.assign({}, fieldStyle, { width: '48px', textAlign: 'center',
                                                                    fontFamily: CAT_ICON_CSS, fontSize: '14px' }));
        inIcon.type = 'text'; inIcon.maxLength = WorldPlaces.CAT_ICON_MAX;
        const inColor = el('input', { width: '48px', height: '22px', padding: '0',
                                      border: '1px solid ' + TEAL_DIM + '44', background: '#0b1017' });
        inColor.type = 'color';
        const preview = el('span', { fontFamily: CAT_ICON_CSS, fontSize: '16px', width: '20px',
                                     textAlign: 'center' });
        const syncPreview = () => {
            preview.textContent = catGlyph(inIcon.value.trim() || WorldPlaces.CAT_DEFAULT_ICON);
            preview.style.color = inColor.value;
        };
        inIcon.addEventListener('input', syncPreview);
        inColor.addEventListener('input', syncPreview);

        const presets = el('div', { display: 'flex', flexWrap: 'wrap', gap: '2px', margin: '2px 0 4px' });
        CAT_ICON_PRESETS.forEach(ic => {
            const b = el('button', Object.assign({}, btnStyle, {
                padding: '0', width: '20px', height: '20px', fontFamily: CAT_ICON_CSS,
                fontSize: '12px', color: INK,
            }), catGlyph(ic));
            b.type = 'button'; b.title = 'Use ' + ic;
            b.dataset.icon = ic;
            b.addEventListener('click', () => { inIcon.value = ic; syncPreview(); });
            presets.appendChild(b);
        });

        const msg = el('div', { fontSize: '10px', color: AMBER, minHeight: '12px',
                                marginTop: '4px', lineHeight: '1.35' }, '');
        let editingKey = null;

        function resetForm() {
            editingKey = null;
            formHead.textContent = 'NEW CATEGORY';
            inLabel.value = '';
            inIcon.value = WorldPlaces.CAT_DEFAULT_ICON;
            inColor.value = WorldPlaces.CAT_DEFAULT_COLOR;
            saveBtn.textContent = 'Add';
            cancelEditBtn.style.display = 'none';
            syncPreview();
        }

        function changed() {
            refreshList();
            try { if (onChange) onChange(); } catch (e) { console.warn('[Place categories] onChange failed:', e); }
        }

        function refreshList() {
            listBox.innerHTML = '';
            const cats = WorldPlaces.customCategories()
                .sort((a, b) => String(a.label || a.key).localeCompare(String(b.label || b.key)));
            if (!cats.length) {
                listBox.appendChild(el('div', { fontSize: '10px', color: DIM, padding: '4px 0' },
                    'No custom categories on this map yet.'));
                return;
            }
            cats.forEach(c => {
                const cat = WorldPlaces.categoryOf(c.key);
                const use = WorldPlaces.usageCount(c.key);
                const r = el('div', { display: 'flex', alignItems: 'center', gap: '4px',
                                      margin: '3px 0', fontSize: '11px' });
                r.dataset.key = c.key;
                r.title = c.key;
                r.appendChild(el('span', { width: '18px', textAlign: 'center', color: cat.color,
                                           fontFamily: CAT_ICON_CSS, fontSize: '14px' }, catGlyph(cat.icon)));
                r.appendChild(el('span', { flex: '1', overflow: 'hidden', textOverflow: 'ellipsis',
                                           whiteSpace: 'nowrap' }, cat.label));
                r.appendChild(el('span', { fontSize: '9.5px', color: DIM },
                    use.places ? `${use.places} place${use.places === 1 ? '' : 's'}` : 'unused'));
                const mk = (label, title, fn) => {
                    const b = mkBtn(label, fn);
                    Object.assign(b.style, { padding: '1px 5px', fontSize: '10px' });
                    b.title = title;
                    return b;
                };
                r.appendChild(mk('✎', 'Edit this category', () => {
                    editingKey = c.key;
                    formHead.textContent = 'EDIT CATEGORY';
                    inLabel.value = cat.label;
                    inIcon.value = (typeof c.icon === 'string' && c.icon) ? c.icon : WorldPlaces.CAT_DEFAULT_ICON;
                    inColor.value = /^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : WorldPlaces.CAT_DEFAULT_COLOR;
                    saveBtn.textContent = 'Save';
                    cancelEditBtn.style.display = '';
                    msg.textContent = '';
                    syncPreview();
                    inLabel.focus();
                }));
                r.appendChild(mk('×', 'Delete this category', () => {
                    // Asked fresh each time: places may have changed since the
                    // list was drawn.
                    const now = WorldPlaces.usageCount(c.key);
                    if (now.places) {
                        const res = WorldPlaces.removeCategory(c.key);
                        msg.textContent = res.reason;
                        refreshList();
                        return;
                    }
                    if (!confirm(`Delete the category "${cat.label}"? This cannot be undone.`)) return;
                    const res = WorldPlaces.removeCategory(c.key);
                    msg.textContent = res.ok ? '' : res.reason;
                    if (res.ok && editingKey === c.key) resetForm();
                    changed();
                }));
                listBox.appendChild(r);
            });
        }

        function save() {
            const fields = { label: inLabel.value, icon: inIcon.value, color: inColor.value };
            const res = editingKey
                ? WorldPlaces.updateCategory(editingKey, fields)
                : WorldPlaces.addCategory(fields);
            if (!res.ok) { msg.textContent = res.reason; return; }
            msg.textContent = '';
            resetForm();
            changed();
            inLabel.focus();
        }

        const saveBtn = mkBtn('Add', save, true);
        const cancelEditBtn = mkBtn('Cancel edit', () => { msg.textContent = ''; resetForm(); });
        const doneBtn = mkBtn('Close', close);

        const iconRow = el('div', { display: 'flex', alignItems: 'center', gap: '6px' });
        iconRow.append(inIcon, inColor, preview);

        box.append(
            listBox,
            formHead,
            labelled('Name', inLabel),
            labelled('Icon / colour', iconRow),
            presets,
            msg,
        );
        const row = el('div', { display: 'flex', gap: '8px', marginTop: '8px' });
        Object.assign(doneBtn.style, { marginLeft: 'auto' });
        row.append(saveBtn, cancelEditBtn, doneBtn);
        box.appendChild(row);

        function close() {
            window.removeEventListener('keydown', onKey, true);
            sheet.remove();
        }
        function onKey(e) {
            if (e.key === 'Escape') {
                e.stopPropagation(); e.preventDefault();
                if (editingKey) { msg.textContent = ''; resetForm(); } else close();
            } else if (e.key === 'Enter' && e.target === inLabel) {
                e.preventDefault(); save();
            }
        }
        window.addEventListener('keydown', onKey, true);
        sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
        sheet.appendChild(box);
        document.body.appendChild(sheet);
        resetForm();
        refreshList();
        inLabel.focus();
        return { close };
    }

    // Overlays currently on screen. ApproachViewer opens this panel on top of
    // its globe and asks isOpen() so one Escape does not also close the globe.
    const _overlays = new Set();
    function isOpen() {
        for (const o of _overlays) { if (o.isConnected) return true; _overlays.delete(o); }
        return false;
    }

    // `opts.at` ({ lat, lon } in degrees) opens the survey window there instead
    // of on the first visible place — the orrery → globe → regional zoom
    // (2026-12-04) lands on the spot that was facing the viewer.
    function open(worldData, seed, titleText, hexLabel, opts) {
        if (!window.TerrainField || !window.TerrainRender ||
            !window.TerrainNames || !window.TerrainFrame) {
            alert('Regional map modules are not loaded.');
            return;
        }

        const ms = (typeof masterSeed !== 'undefined') ? masterSeed : 'default';
        // The sheet's frame follows White Background, read once at open() as
        // the orrery does, so one panel never mixes the two.
        const light = !!window.printMode;
        const sheetTheme = light ? TerrainFrame.THEME_LIGHT : TerrainFrame.THEME;
        const bodyName = TerrainPins.bodyNameOf(worldData.name);
        // Per-world parameters and the field context both come from
        // TerrainFrame.sheetSetup(), which the exporters call too — so an
        // exported sheet and this one cannot disagree about the same world.
        const S = TerrainFrame.sheetSetup(worldData, seed, ms);
        const planetRadiusKm  = S.planetRadiusKm;
        const hydro           = S.hydro;
        const seaLevel        = S.seaLevel;
        const PLANET_RELIEF_M = S.planetReliefM;
        const worldType       = S.worldType;
        const atmCode         = S.atmCode;
        const ctx             = S.ctx;
        const SUG = { steepness: S.steepness, landformKm: S.landformKm, widthKm: S.widthKm };

        // ── Shell ──
        const overlay = el('div', {
            position: 'fixed', inset: '0', zIndex: '10000',
            background: 'rgba(2,6,10,0.88)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            fontFamily: '"Share Tech Mono", "Courier New", monospace',
        });
        const panel = el('div', {
            background: '#06090d', border: '1px solid ' + TEAL_DIM + '66',
            padding: '14px', maxWidth: '96vw', maxHeight: '94vh',
            overflow: 'auto', display: 'flex', gap: '14px',
        });

        const left = el('div', { display: 'flex', flexDirection: 'column', gap: '8px' });
        const side = el('div', { width: '210px', flex: '0 0 210px' });

        const title = el('div', { color: TEAL, fontSize: '13px', letterSpacing: '.08em' },
                         (titleText || bodyName).toUpperCase());
        const canvas = el('canvas', {
            border: '1px solid ' + TEAL_DIM + '44', display: 'block',
            maxWidth: '78vw', maxHeight: '76vh', background: '#000',
        });
        const status = el('div', { fontSize: '10.5px', color: DIM, whiteSpace: 'pre-wrap' },
                          'Rendering…');

        // ── Controls ──
        // NOTE: min/max/step MUST be set before value. An input clamps `value`
        // against whatever range is in force at the time, and the default range
        // is 0-100 — so assigning value first silently pinned the relief slider
        // to 200 m while its label read 5200, producing flat grey maps.
        const rng = (val, min, max, step) => {
            const i = el('input');
            Object.assign(i, { type: 'range', min, max, step: step || 1 });
            i.value = val;                       // after min/max — see note above
            Object.assign(i.style, { width: '96px' });
            return i;
        };

        // The survey window is FIXED at the world's suggested width. Zoom was
        // removed (2026-09-13): it was slow, and because landform size is a
        // property of the planet rather than of the framing, magnifying the
        // window changed almost nothing visible. Panning stays — and stays
        // coherent — because the field is world-anchored: the plate under the
        // cursor is the same ground wherever you drag it to.
        const VIEW_WIDTH_KM = SUG.widthKm;
        const inRes     = el('select');
        [['720', 'Fast'], ['960', 'Balanced'], ['1400', 'Detailed']].forEach(([v, t]) => {
            const o = el('option', null, t); o.value = v;
            if (v === '960') o.selected = true;
            inRes.appendChild(o);
        });
        Object.assign(inRes.style, {
            background: '#0b1017', color: INK, border: '1px solid ' + TEAL_DIM + '44',
            fontFamily: 'inherit', fontSize: '11px',
        });
        // Landform size and steepness are per-world CONSTANTS, not controls.
        // Both are properties of the planet rather than of the framing (see
        // suggested() above — steepness follows the isostatic limit, i.e.
        // 1/radius), so exposing them only invited settings that contradicted
        // the world's own physics. Steepness is metres of relief per kilometre
        // of landform, which IS the terrain's mean gradient: measured mean
        // slope matches atan(steepness/1000) to within half a degree.
        const LANDFORM_KM = SUG.landformKm;
        const STEEPNESS   = SUG.steepness;
        const inLight    = rng(38, 5, 85);
        // Rivers AND LAKES both come out of the hydrology pass, which only runs
        // on terrain model 2 and only on a world with water to run. The box is
        // named for both because it governs both: a lake is a basin the same
        // pass decided holds standing water, so switching this off takes the
        // lakes away with the rivers. Where neither condition holds the
        // box was previously tickable and silently inert — it is now disabled
        // and says which of the two is missing. Read once at open, which is safe:
        // the panel is modal, so the terrain model cannot change underneath it.
        const inRivers   = el('input'); inRivers.type = 'checkbox';
        const riversWhy  = (window.terrainFieldVersion || 1) < 2
            ? 'Not available on the v1 Classic world look \u2014 upgrade it under Settings \u203a Visual Options \u203a World Image Generation \u203a World Look.'
            : (hydro < 1 ? 'This world has no surface water.' : '');
        inRivers.checked  = !riversWhy;
        inRivers.disabled = !!riversWhy;
        const inLabels   = el('input'); inLabels.type = 'checkbox'; inLabels.checked = true;
        const inFrame    = el('input'); inFrame.type = 'checkbox'; inFrame.checked = true;

        const ltVal = el('span', { color: TEAL, fontSize: '10px' }, inLight.value);

        // Relief is DERIVED: steepness x landform size, clamped to something
        // physically sane at the extremes of both per-world values.
        function reliefM() { return S.localReliefM; }
        function syncReadouts() {
            ltVal.textContent = inLight.value;
        }
        inLight.addEventListener('input', syncReadouts);
        syncReadouts();

        const wrap = (c, v) => { const d = el('div', { display: 'flex', gap: '5px',
            alignItems: 'center' }); d.append(c, v); return d; };

        // Built here rather than inline in side.append() so the disabled state
        // can be dressed before the row is placed.
        const riversRow  = labelled('Rivers & lakes', inRivers);
        const riversNote = el('div', {
            fontSize: '9.5px', color: DIM, opacity: '.8', lineHeight: '1.35',
            margin: '-3px 0 5px', display: riversWhy ? 'block' : 'none',
        }, riversWhy);
        if (riversWhy) {
            riversRow.style.opacity = '0.45';
            riversRow.style.cursor  = 'not-allowed';
            riversRow.title         = riversWhy;
            inRivers.style.cursor   = 'not-allowed';
        }

        const head = t => el('div', {
            color: TEAL, fontSize: '9.5px', letterSpacing: '.14em',
            margin: '12px 0 4px', borderBottom: '1px solid ' + TEAL_DIM + '33',
            paddingBottom: '3px',
        }, t.toUpperCase());

        // ── Places (World Places, v0.20.0) ──
        // Named points the user puts on the world (world_places.js). They are
        // drawn by THIS panel onto its own canvas after the sheet is painted —
        // never inside TerrainFrame.renderSheet()/compose(), which the exporters
        // share — so the HTML, Obsidian and sheet exports stay place-free by
        // construction (spec §8), while Download PNG, which saves this canvas,
        // includes them (spec §11.4).
        const placeHex = hexLabel || '0000';
        let placing = false;
        // Show GM-only places: off every time the panel opens and never saved,
        // so a map handed to players is safe unless it was just switched on.
        // `opts.gm` (the globe's own box, 2026-12-06) is the one exception:
        // a GM-only place landed on from the globe stays shown.
        const inGm = el('input'); inGm.type = 'checkbox'; inGm.checked = !!(opts && opts.gm);
        const addPlaceBtn = mkBtn('Add place', () => setPlacing(!placing));
        Object.assign(addPlaceBtn.style, { width: '100%', marginTop: '2px' });
        // Custom categories are map-level (WP5); a change can relabel,
        // recolour or re-icon markers on this world, so redraw everything.
        const catMgrBtn = mkBtn('Custom categories…', () => openCategoryManager(() => placesChanged()));
        Object.assign(catMgrBtn.style, { width: '100%', marginTop: '4px' });
        catMgrBtn.title = 'Add, rename, re-icon or delete this map\'s own place categories';
        const placeFilter = el('select');
        Object.assign(placeFilter.style, {
            background: '#0b1017', color: INK, border: '1px solid ' + TEAL_DIM + '44',
            fontFamily: 'inherit', fontSize: '11px', width: '100%', margin: '4px 0 2px',
        });
        const placeList = el('div', { maxHeight: '190px', overflowY: 'auto' });
        const placeNote = el('div', { fontSize: '9.5px', color: DIM, opacity: '.85',
                                      lineHeight: '1.35', marginTop: '3px' }, '');

        // Interactive locator. The globe that appears on the sheet is baked into
        // the composed image and cannot take clicks, so the panel keeps its own
        // live copy here.
        //
        // It is a PREVIEW, not a picker: at 200 px for 360 degrees one pixel is
        // 1.8 degrees, which on an Earth-sized world is about 200 km — the whole
        // survey window. Clicking it therefore opens the full-world locator
        // instead of moving the window directly. See openLocator().
        const mini = el('canvas', {
            width: '200px', height: '100px', display: 'block',
            border: '1px solid ' + TEAL_DIM + '44', cursor: 'zoom-in',
            marginTop: '2px',
        });
        mini.width = 400; mini.height = 200;      // backing store, 2x for sharpness
        mini.title = 'Open the full-world locator';
        const miniHint = el('div', { fontSize: '9.5px', color: DIM, marginTop: '3px',
                                     lineHeight: '1.35' },
                             'Click for the full-world map, or drag the survey map to pan.');

        side.append(
            head('View'),
            labelled('Resolution', inRes),
            labelled('Sun angle °', wrap(inLight, ltVal)),
            head('Sheet'),
            riversRow, riversNote,
            labelled('Feature labels', inLabels),
            labelled('Cartographic frame', inFrame),
            head('Location'),
            mini, miniHint,
            head('Places'),
            addPlaceBtn,
            catMgrBtn,
            labelled('Show GM-only places', inGm),
            placeFilter,
            placeList,
            placeNote,
        );

        // ── Globe inset ──
        const globe = document.createElement('canvas');
        let globePreview = null;

        // Equirectangular world image for a preview grid, cached ON the preview
        // object. previewColor() is a pure function of the height and a handful
        // of constants — ctx.oceanRng is a NUMBER, not a live generator — so the
        // same grid always paints the same pixels. Caching therefore cannot
        // drift, and it takes an 88,000-pixel colour loop off every sheet render.
        //
        // worldData is deliberately NOT passed to previewColor. This canvas is
        // what TerrainFrame.compose() bakes into the sheet as the globe inset,
        // so giving it the vegetated ramp would change every exported sheet.
        // A painted point on the inset or locator, coloured as the world image
        // colours it but over the preview's own tones. Null where unpainted.
        function paintedPreview(p, i, row, pType, polar, latAbs) {
            const lat = Math.PI / 2 - ((row + 0.5) / p.H) * Math.PI;
            const lon = (((i % p.W) + 0.5) / p.W) * 2 * Math.PI - Math.PI;
            const wx = Math.cos(lat) * Math.cos(lon), wy = Math.sin(lat), wz = Math.cos(lat) * Math.sin(lon);
            const h0 = TerrainField.remapHeight(TerrainField.baseHeight(ctx, wx, wy, wz), ctx.cdf);
            const tone = (h, _lat, _pal, _x, _z, noCap) => {
                const a = TerrainRender.previewColor(pType, h, seaLevel, atmCode, ctx.oceanRng, null, latAbs);
                const b = TerrainRender.previewColor(pType, h, seaLevel, atmCode, ctx.oceanRng, polar, latAbs);
                return [0, 1, 2].map(k => b[k] + (a[k] - b[k]) * noCap);
            };
            const e = TerrainEdits.evaluateAt(ctx.edits, wx, wy, wz, h0, lat, null,
                                              TerrainField.fbm3D, ctx.grid, tone);
            return e ? e.rgb : null;
        }

        function previewCanvas(p) {
            if (p._canvas) return p._canvas;
            const cv = document.createElement('canvas');
            cv.width = p.W; cv.height = p.H;
            const img = new ImageData(p.W, p.H);
            const polar = TerrainRender.polarOverlay(worldType, worldData);
            // A T5 Tz world shows its Baked / Twilight / Frozen sides here too,
            // so a place can be put down knowing which side it lands on. Same
            // equirectangular convention as TerrainField.buildGlobalPreview.
            const tzOn = !!(TerrainRender.tzSplit && TerrainRender.tzSplit(worldData));
            for (let i = 0; i < p.height.length; i++) {
                const row = Math.floor(i / p.W);
                const latAbs = Math.abs(90 - ((row + 0.5) / p.H) * 180);
                let pType = worldType;
                if (tzOn) {
                    const lat = Math.PI / 2 - ((row + 0.5) / p.H) * Math.PI;
                    const lon = (((i % p.W) + 0.5) / p.W) * 2 * Math.PI - Math.PI;
                    pType = TerrainRender.worldTypeAtPoint(worldData,
                        Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon));
                }
                let c = TerrainRender.previewColor(pType, p.height[i],
                                                   seaLevel, atmCode, ctx.oceanRng,
                                                   polar, latAbs);
                if (ctx.edits) c = paintedPreview(p, i, row, pType, polar, latAbs) || c;
                const q = i * 4;
                img.data[q] = c[0]; img.data[q + 1] = c[1]; img.data[q + 2] = c[2];
                img.data[q + 3] = 255;
            }
            cv.getContext('2d').putImageData(img, 0, 0);
            p._canvas = cv;
            return cv;
        }

        // Where the survey window lands on an equirectangular map, and how large
        // it reads there. Longitude compresses towards the poles, so the box
        // widens with latitude. Shared by the globe inset and the full-world
        // locator, so the two cannot disagree about where the window is; the
        // minimum sizes are a parameter because a legible floor on a 420 px
        // globe is an inflated box on a 1400 px map.
        function windowBox(latDeg, lonDeg, widthKm, W, H, minW, minH) {
            const latR = latDeg * Math.PI / 180;
            const halfW = (widthKm / 2) / planetRadiusKm;
            const halfH = (widthKm * (2 / 3) / 2) / planetRadiusKm;
            return {
                px: ((lonDeg * Math.PI / 180 + Math.PI) / (2 * Math.PI)) * W,
                py: ((Math.PI / 2 - latR) / Math.PI) * H,
                bw: Math.max(minW, (halfW * 2 / Math.max(0.02, Math.cos(latR)) / (2 * Math.PI)) * W),
                bh: Math.max(minH, (halfH * 2 / Math.PI) * H),
            };
        }

        function strokeWindow(g, b) {
            g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineWidth = 3.5;
            g.strokeRect(b.px - b.bw / 2, b.py - b.bh / 2, b.bw, b.bh);
            g.strokeStyle = '#ff4040'; g.lineWidth = 1.8;
            g.strokeRect(b.px - b.bw / 2, b.py - b.bh / 2, b.bw, b.bh);
        }

        function drawGlobe(latDeg, lonDeg, widthKm) {
            const GW = 420, GH = 210;
            if (!globePreview) globePreview = TerrainField.buildGlobalPreview(ctx, GW, GH, seaLevel);
            globe.width = GW; globe.height = GH;
            const g = globe.getContext('2d');
            // The preview is built at exactly GW x GH, so this 1:1 blit is the
            // same pixels the old putImageData wrote.
            g.drawImage(previewCanvas(globePreview), 0, 0);
            strokeWindow(g, windowBox(latDeg, lonDeg, widthKm, GW, GH, 7, 5));
            drawMini();
        }

        // The sidebar's live copy of the globe, with place markers. Markers go
        // HERE and on the locator only — never on `globe`, which compose()
        // bakes into the sheet the exporters share (spec §8).
        function drawMini() {
            if (!globe.width) return;
            const m = mini.getContext('2d');
            m.imageSmoothingEnabled = true;
            m.clearRect(0, 0, mini.width, mini.height);
            m.drawImage(globe, 0, 0, mini.width, mini.height);
            // At 1.8° a CSS pixel there is no room for names: a dot in the
            // category colour, ringed for a capital.
            for (const p of worldPlacePoints()) {
                const x = ((p.lon + 180) / 360) * mini.width;
                const y = ((90 - p.lat) / 180) * mini.height;
                if (p.place.capital) {
                    m.beginPath(); m.arc(x, y, 7, 0, Math.PI * 2);
                    m.strokeStyle = 'rgba(0,0,0,0.8)'; m.lineWidth = 3.5; m.stroke();
                    m.strokeStyle = p.cat.color; m.lineWidth = 1.5; m.stroke();
                }
                m.beginPath(); m.arc(x, y, 4, 0, Math.PI * 2);
                m.fillStyle = p.cat.color; m.fill();
                m.strokeStyle = 'rgba(0,0,0,0.85)'; m.lineWidth = 1.5; m.stroke();
            }        }

        // Visible places with a usable lat/lon, for the equirectangular maps
        // (mini globe and locator). Same GM filter as the survey map.
        function worldPlacePoints() {
            if (!window.WorldPlaces) return [];
            const out = [];
            for (const p of visiblePlaces()) {
                const la = +p.lat, lo = +p.lon;
                if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
                out.push({
                    place: p, cat: WorldPlaces.categoryOf(p.cat),
                    lat: Math.max(-90, Math.min(90, la)),
                    lon: ((lo + 540) % 360) - 180,
                });
            }
            return out;
        }

        // The centre of the survey window. Set at open() (the first visible
        // place, else 0/0) and by Go, the locator and a drag.
        let lat = 0, lon = 0;

        mini.addEventListener('click', () => openLocator());

        // ── Full-world locator ───────────────────────────────────────────────
        //
        // The same equirectangular map as the inset, opened at screen width so
        // a site can actually be aimed at. Click precision is a property of the
        // DISPLAY size, not of the backing grid, so the map opens immediately on
        // the 420x210 preview already in hand and sharpens behind the user —
        // the same "answer the mouse now, refine behind it" tiering the sheet
        // itself uses. A click picks and closes: one extra click, in exchange
        // for being able to see what is being picked.
        const LOCATOR_PREVIEW_W = 900;          // detail pass; 2:1, so 900 x 450
        let locatorPreview = null;
        // Repaints the open locator after a place or mode change; null while
        // it is closed.
        let locatorSync = null;
        // True while the place dialog is up, so the locator's Escape leaves
        // the locator alone.
        let placeDialogOpen = false;

        function openLocator() {
            // 2:1 map, bounded by both axes so it never overflows a short window.
            const W = Math.round(Math.min(1400, window.innerWidth * 0.92,
                                          window.innerHeight * 0.74 * 2));
            const H = Math.round(W / 2);
            const kmPerPx = (2 * Math.PI * planetRadiusKm) / W;

            const sheet = el('div', {
                position: 'fixed', inset: '0', zIndex: '10001',
                background: 'rgba(2,6,10,0.94)', display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                fontFamily: '"Share Tech Mono", "Courier New", monospace',
            });
            const box = el('div', {
                background: '#06090d', border: '1px solid ' + TEAL_DIM + '66',
                padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px',
            });
            const heading = el('div', {
                color: TEAL, fontSize: '12px', letterSpacing: '.08em',
                display: 'flex', justifyContent: 'space-between', gap: '16px',
            });
            const note = el('span', { color: TEAL_DIM, fontSize: '10.5px' }, '');
            const headText = el('span', null, '');
            heading.append(headText, note);

            const big = el('canvas', {
                display: 'block', cursor: 'crosshair', background: '#000',
                border: '1px solid ' + TEAL_DIM + '44',
                width: W + 'px', height: H + 'px',
            });
            big.width = W; big.height = H;

            const foot = el('div', {
                fontSize: '10.5px', color: DIM, display: 'flex',
                justifyContent: 'space-between', gap: '16px', alignItems: 'center',
            });
            const footL = el('span', null, '');
            const readout = el('span', { color: TEAL, minWidth: '190px', textAlign: 'right' }, '');
            foot.append(footL, readout);

            // Add place and Show GM-only places are the panel's own two
            // controls, mirrored here: one state, so turning either on in one
            // place turns it on in both (spec §11.2, WP3/WP4).
            const locAddBtn = mkBtn('Add place', () => setPlacing(!placing));
            const locGm = el('input'); locGm.type = 'checkbox';
            locGm.addEventListener('change', () => {
                inGm.checked = locGm.checked;
                placesChanged();
            });
            const locGmRow = labelled('Show GM-only places', locGm);
            Object.assign(locGmRow.style, { margin: '0' });

            // Placement here is rough by design (one pixel is kmPerPx of
            // ground); the regional map refines it.
            function syncMode() {
                headText.textContent = bodyName.toUpperCase()
                    + (placing ? ' — ADD A PLACE' : ' — SELECT SURVEY LOCATION');
                footL.textContent = (placing
                    ? 'Click to add a place (rough: refine it on the survey map)'
                    : 'Click to place the ' + Math.round(VIEW_WIDTH_KM) + ' km survey window')
                    + '  ·  ' + (kmPerPx < 10 ? kmPerPx.toFixed(1) : Math.round(kmPerPx)) + ' km/px';
                locAddBtn.textContent = placing ? 'Adding — click the map' : 'Add place';
                Object.assign(locAddBtn.style, placing
                    ? { border: '1px solid ' + TEAL, color: '#06090d', background: TEAL }
                    : { border: btnStyle.border, color: DIM, background: 'transparent' });
                locGm.checked = inGm.checked;
            }
            syncMode();

            // Everything except the crosshair is fixed for the life of this
            // modal — the window cannot move until a click closes it — so it is
            // composited once and the pointer only ever blits it back.
            let baseLayer = null;

            function buildBase() {
                baseLayer = document.createElement('canvas');
                baseLayer.width = W; baseLayer.height = H;
                const g = baseLayer.getContext('2d');
                g.imageSmoothingEnabled = true;
                g.drawImage(previewCanvas(locatorPreview || globePreview), 0, 0, W, H);

                g.lineWidth = 1;
                g.strokeStyle = 'rgba(255,255,255,0.12)';
                g.beginPath();
                for (let lo = -150; lo <= 150; lo += 30) {
                    const x = Math.round(((lo + 180) / 360) * W) + 0.5;
                    g.moveTo(x, 0); g.lineTo(x, H);
                }
                for (let la = -60; la <= 60; la += 30) {
                    const y = Math.round(((90 - la) / 180) * H) + 0.5;
                    g.moveTo(0, y); g.lineTo(W, y);
                }
                g.stroke();
                g.strokeStyle = 'rgba(255,255,255,0.26)';
                g.beginPath();
                g.moveTo(0, Math.round(H / 2) + 0.5); g.lineTo(W, Math.round(H / 2) + 0.5);
                g.moveTo(Math.round(W / 2) + 0.5, 0); g.lineTo(Math.round(W / 2) + 0.5, H);
                g.stroke();

                // Places: icon, capital ring and name, as on the survey map.
                // The map under them is always terrain, so the halo is dark
                // whatever White Background says.
                g.textBaseline = 'middle';
                for (const p of worldPlacePoints()) {
                    const x = ((p.lon + 180) / 360) * W;
                    const y = ((90 - p.lat) / 180) * H;
                    if (p.place.capital) {
                        g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2);
                        g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 4; g.stroke();
                        g.strokeStyle = p.cat.color; g.lineWidth = 1.5; g.stroke();
                    }
                    g.font = ICON_FONT; g.textAlign = 'center'; g.lineJoin = 'round';
                    g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = 3.5;
                    g.strokeText(glyph(p.cat.icon), x, y);
                    g.fillStyle = p.cat.color;
                    g.fillText(glyph(p.cat.icon), x, y);
                    const label = (p.place.name && String(p.place.name).trim()) || p.cat.label;
                    g.font = LABEL_FONT; g.lineWidth = 3;
                    g.strokeStyle = 'rgba(0,0,0,0.85)';
                    // A name that would run off the right edge goes on the left.
                    const tw = g.measureText(label).width;
                    const left = x + 12 + tw > W - 2;
                    g.textAlign = left ? 'right' : 'left';
                    const tx = left ? x - 12 : x + 12;
                    g.strokeText(label, tx, y);
                    g.fillStyle = '#f0f4f4';
                    g.fillText(label, tx, y);
                }
                g.textAlign = 'left';

                // The window itself is only a few pixels across at this scale —
                // a 125 km box on a 29 km/px map is 4 px — so on its own it
                // reads as another marker rather than as "you are here".
                // Ticks radiating from it make it unmistakable without
                // overstating how much ground it covers.
                const b = windowBox(lat, lon, VIEW_WIDTH_KM, W, H, 6, 4);
                const gapX = b.bw / 2 + 4, gapY = b.bh / 2 + 4, arm = 11;
                for (const pass of [['rgba(0,0,0,0.65)', 3.5], ['#ff4040', 1.6]]) {
                    g.strokeStyle = pass[0]; g.lineWidth = pass[1];
                    g.beginPath();
                    g.moveTo(b.px - gapX, b.py); g.lineTo(b.px - gapX - arm, b.py);
                    g.moveTo(b.px + gapX, b.py); g.lineTo(b.px + gapX + arm, b.py);
                    g.moveTo(b.px, b.py - gapY); g.lineTo(b.px, b.py - gapY - arm);
                    g.moveTo(b.px, b.py + gapY); g.lineTo(b.px, b.py + gapY + arm);
                    g.stroke();
                }
                strokeWindow(g, b);
            }

            let hover = null;

            function paint() {
                const g = big.getContext('2d');
                g.clearRect(0, 0, W, H);
                g.drawImage(baseLayer, 0, 0);
                if (!hover) return;
                g.strokeStyle = 'rgba(102,252,241,0.6)'; g.lineWidth = 1;
                g.beginPath();
                g.moveTo(hover.x + 0.5, 0); g.lineTo(hover.x + 0.5, H);
                g.moveTo(0, hover.y + 0.5); g.lineTo(W, hover.y + 0.5);
                g.stroke();
            }

            // offsetX/clientWidth measure the padding box, which EXCLUDES the
            // border. getBoundingClientRect() includes it, which put the picked
            // point about a degree off from where the cursor actually was.
            function at(ev) {
                const cw = big.clientWidth || 1, ch = big.clientHeight || 1;
                const fx = ev.offsetX / cw, fy = ev.offsetY / ch;
                return {
                    x: fx * W, y: fy * H,
                    lon: Math.max(-180, Math.min(180, fx * 360 - 180)),
                    lat: Math.max(-90, Math.min(90, 90 - fy * 180)),
                };
            }

            // The visible place nearest the pointer, within a few pixels, so
            // the readout can name it.
            function placeNear(x, y) {
                let best = null, bestD = 10 * 10;
                for (const p of worldPlacePoints()) {
                    const dx = ((p.lon + 180) / 360) * W - x, dy = ((90 - p.lat) / 180) * H - y;
                    const d = dx * dx + dy * dy;
                    if (d <= bestD) { bestD = d; best = p; }
                }
                return best;
            }

            big.addEventListener('pointermove', ev => {
                const p = at(ev);
                hover = { x: p.x, y: p.y };
                const near = placeNear(p.x, p.y);
                readout.textContent = (near
                    ? ((near.place.name && String(near.place.name).trim()) || near.cat.label) + '  ·  '
                    : '') + fmtLat(p.lat) + '  ' + fmtLon(p.lon);
                paint();
            });
            big.addEventListener('pointerleave', () => {
                hover = null; readout.textContent = ''; paint();
            });
            big.addEventListener('click', ev => {
                const p = at(ev);
                // Add place: the locator stays open behind the dialog, so
                // several rough places can go down in one visit.
                if (placing) {
                    openPlaceDialog({ lat: p.lat, lon: p.lon });
                    return;
                }
                close();
                render(p.lat, p.lon, VIEW_WIDTH_KM);
            });

            function close() {
                document.removeEventListener('keydown', onKey, true);
                sheet.remove();
                locatorSync = null;
            }
            function onKey(e) {
                if (e.key !== 'Escape') return;
                // The place dialog sits on top and has its own capturing
                // Escape handler; both are on document, so stopPropagation
                // there cannot stop this one. Leave the locator open.
                if (placeDialogOpen) return;
                // Captured and stopped so it closes the locator and not the
                // panel underneath it, nor anything listening on the map.
                e.stopPropagation(); e.preventDefault();
                close();
            }
            document.addEventListener('keydown', onKey, true);
            sheet.addEventListener('click', e => { if (e.target === sheet) close(); });

            const coordStyle = {
                background: '#0b1017', color: INK, border: '1px solid ' + TEAL_DIM + '44',
                fontFamily: 'inherit', fontSize: '11px', padding: '3px 5px',
                boxSizing: 'border-box',
            };
            const mkCoordInput = (val, min, max, width) => {
                const i = el('input', Object.assign({}, coordStyle, { width }));
                i.type = 'number'; i.step = 'any'; i.min = String(min); i.max = String(max);
                i.value = (+val).toFixed(2);
                return i;
            };
            const inLocLat = mkCoordInput(lat, -90, 90, '74px');
            const inLocLon = mkCoordInput(lon, -180, 180, '78px');
            inLocLat.title = 'Latitude in degrees north (-90 to 90)';
            inLocLon.title = 'Longitude in degrees east (-180 to 180)';
            const coordErr = el('span', { fontSize: '10px', color: AMBER, display: 'none' }, '');
            function goToCoords() {
                const la = parseFloat(inLocLat.value);
                const lo = parseFloat(inLocLon.value);
                if (!Number.isFinite(la) || !Number.isFinite(lo) ||
                    la < -90 || la > 90 || lo < -180 || lo > 180) {
                    coordErr.textContent = 'Lat -90..90, lon -180..180';
                    coordErr.style.display = '';
                    return;
                }
                coordErr.textContent = '';
                coordErr.style.display = 'none';
                close();
                render(la, lo, VIEW_WIDTH_KM);
            }
            [inLocLat, inLocLon].forEach(inp => {
                inp.addEventListener('input', () => {
                    if (coordErr.textContent) {
                        coordErr.textContent = '';
                        coordErr.style.display = 'none';
                    }
                });
                inp.addEventListener('keydown', e => {
                    if (e.key === 'Enter') { e.preventDefault(); goToCoords(); }
                });
            });
            const locGoBtn = mkBtn('Go', goToCoords, true);
            locGoBtn.title = 'Center the survey map on these coordinates';
            const coordGroup = el('div', {
                display: 'flex', alignItems: 'center', gap: '6px',
                marginLeft: 'auto', fontSize: '11px', color: DIM,
            });
            const mkCoordLbl = (text, inp) => {
                const l = el('label', { display: 'flex', alignItems: 'center', gap: '4px', margin: '0' });
                l.append(el('span', null, text), inp);
                return l;
            };
            coordGroup.append(
                mkCoordLbl('Lat °N', inLocLat),
                mkCoordLbl('Lon °E', inLocLon),
                locGoBtn,
                coordErr,
            );

            box.append(heading, big, foot, (() => {
                const row = el('div', { display: 'flex', gap: '12px', marginTop: '2px',
                                        alignItems: 'center', flexWrap: 'wrap' });
                // "Close", not "Cancel" (Sean, 2026-11-29): each place is
                // saved as its dialog closes, so there is nothing to undo.
                row.append(mkBtn('Close', close), locAddBtn, locGmRow, coordGroup);
                return row;
            })());
            sheet.appendChild(box);
            document.body.appendChild(sheet);

            // Called by setPlacing() and placesChanged() while this is open.
            locatorSync = () => { syncMode(); buildBase(); paint(); };

            buildBase(); paint();

            // Detail pass. Held in the panel's closure, so reopening the locator
            // on the same body is instant. It is assigned BEFORE the connection
            // check so closing the modal mid-build keeps the work rather than
            // throwing it away.
            if (!locatorPreview) {
                note.textContent = 'sharpening…';
                setTimeout(() => {
                    if (!sheet.isConnected) return;
                    locatorPreview = TerrainField.buildGlobalPreview(
                        ctx, LOCATOR_PREVIEW_W, LOCATOR_PREVIEW_W / 2, seaLevel);
                    if (!sheet.isConnected) return;
                    note.textContent = '';
                    buildBase(); paint();
                }, 30);
            }
        }

        // ── Render + gestures ────────────────────────────────────────────────
        //
        // Three tiers, so the map answers the mouse immediately and sharpens up
        // behind it:
        //
        //   1. DURING a drag — the already-rendered plate is translated with
        //      drawImage. Zero computation, 60fps. This is only honest because
        //      the terrain is world-anchored: the shifted plate is the same
        //      ground, not a different landscape.
        //   2. ON SETTLE — a quick low-resolution pass (~360px) lands in a
        //      fraction of the time and is sharp enough to read.
        //   3. THEN the full-resolution pass, with labels and the frame, which
        //      are wasted work on any intermediate view.
        //
        // A generation counter guards against a slow pass landing after the user
        // has already moved on.

        let gen = 0;
        let committed = null;          // last real render + the geometry it used
        // Pan-only preview transform over that plate. `s` is held at 1 and
        // nothing ever changes it; it is retained so the drawImage path and
        // viewToWindow keep their scale-aware form rather than growing a
        // second, subtly different set of coordinate maths.
        let view = { s: 1, ox: 0, oy: 0 };
        let settleTimer = null;
        // Where paintResult() drew the committed plate on the canvas, and the
        // sheet as painted before any place marker went on it.
        let drawRect = null;
        let cleanSheet = null;

        function mapRect() {
            if (!committed) return { x: 0, y: 0, w: canvas.width, h: canvas.height };
            return inFrame.checked
                ? { x: TerrainFrame.PAD_X, y: TerrainFrame.PAD_Y,
                    w: committed.plate.width, h: committed.plate.height }
                : { x: 0, y: 0, w: committed.plate.width, h: committed.plate.height };
        }

        // Repaint only the map area with the transformed plate, leaving the
        // sidebar and graticule gutters untouched.
        function paintPreview() {
            if (!committed) return;
            const r = mapRect();
            const g = canvas.getContext('2d');
            g.save();
            g.beginPath();
            g.rect(r.x, r.y, r.w, r.h);
            g.clip();
            g.fillStyle = sheetTheme.sheet;
            g.fillRect(r.x, r.y, r.w, r.h);
            g.translate(r.x, r.y);
            g.imageSmoothingEnabled = true;
            g.setTransform(view.s, 0, 0, view.s,
                           r.x + view.ox, r.y + view.oy);
            g.drawImage(committed.plate, 0, 0);
            g.restore();
            drawPlaces(g);          // the markers ride with the plate while dragging
        }

        // Turn the accumulated preview transform into a real window.
        function viewToWindow() {
            const c = committed;
            const widthKm = VIEW_WIDTH_KM;          // fixed — panning only
            // Plate pixel currently sitting at the centre of the map area.
            const px = (c.plate.width  / 2 - view.ox) / view.s;
            const py = (c.plate.height / 2 - view.oy) / view.s;
            const ll = TerrainField.projector(c.f).toLatLon(
                px * c.f.W / c.plate.width, py * c.f.H / c.plate.height);
            return {
                lat: Math.max(-90, Math.min(90, ll.latDeg)),
                lon: ((ll.lonDeg + 540) % 360) - 180,
                widthKm,
            };
        }

        // One real render. `quick` trades resolution for latency. The pipeline
        // itself lives in TerrainFrame.renderSheet() so the exporters draw the
        // identical sheet — see the note there.
        function renderPass(latD, lonD, widthKm, quick, myGen) {
            const W = quick ? 360 : +inRes.value;
            const H = Math.round(W * 2 / 3);
            const t0 = performance.now();

            const r = TerrainFrame.renderSheet({
                ctx, worldData, worldType, atmCode, seaLevel,
                planetRadiusKm, planetReliefM: PLANET_RELIEF_M,
                latDeg: latD, lonDeg: lonD, widthKm, W, H,
                localReliefM: reliefM(), landformKm: LANDFORM_KM,
                lightAltDeg: +inLight.value,
                hydrology: !quick && inRivers.checked &&
                           (window.terrainFieldVersion || 1) >= 2 && hydro >= 1,
                labels: !quick && inLabels.checked,
                masterSeed: ms, hexId: seed, bodyName,
                abort: () => myGen !== gen,
            });
            if (!r) return null;

            return { plate: r.plate, f: r.f, out: r.out,
                     lat: latD, lon: lonD, widthKm,
                     ms: performance.now() - t0, quick };
        }

        function paintResult(r) {
            drawGlobe(r.lat, r.lon, r.widthKm);
            if (inFrame.checked && !r.quick) {
                TerrainFrame.compose(canvas, {
                    mapCanvas: r.plate, field: r.f, legend: r.out.legend,
                    // The sheet's own type: on a T5 Tz world it depends on where the window is.
                    worldType: r.out.worldType || worldType, worldData: {
                        uwp: worldData.uwp || '',
                        diameterKm: planetRadiusKm * 2,
                        temperatureK: worldData.temperatureK,
                    },
                    title: bodyName,
                    subtitle: r.widthKm <= 60 ? 'Site Survey' : 'Regional Survey',
                    globeCanvas: globe,
                    office: (window.sectorName || 'Sector') + ' Survey Office',
                    surveyId: TerrainFrame.surveyId(hexLabel, bodyName, r.lat, r.lon, r.widthKm),
                    date: new Date().toISOString().slice(0, 10),
                    light,
                });
                // compose() draws the plate 1:1 at the padding offset.
                drawRect = { x: TerrainFrame.PAD_X, y: TerrainFrame.PAD_Y,
                             w: r.plate.width, h: r.plate.height };
            } else {
                // Quick pass (or frame off): keep the sheet's footprint so the
                // canvas does not jump size between tiers.
                const target = committed && inFrame.checked
                    ? { w: canvas.width, h: canvas.height }
                    : { w: r.plate.width, h: r.plate.height };
                if (!inFrame.checked) { canvas.width = target.w; canvas.height = target.h; }
                const g = canvas.getContext('2d');
                const rect = inFrame.checked
                    ? { x: TerrainFrame.PAD_X, y: TerrainFrame.PAD_Y,
                        w: canvas.width - TerrainFrame.PAD_X * 2 - TerrainFrame.SIDEBAR,
                        h: canvas.height - TerrainFrame.PAD_Y * 2 }
                    : { x: 0, y: 0, w: canvas.width, h: canvas.height };
                g.save();
                g.beginPath(); g.rect(rect.x, rect.y, rect.w, rect.h); g.clip();
                g.imageSmoothingEnabled = true;
                g.drawImage(r.plate, rect.x, rect.y, rect.w, rect.h);
                g.restore();
                drawRect = rect;
            }
            committed = r;
            view = { s: 1, ox: 0, oy: 0 };
            // Keep the sheet as painted, WITHOUT markers, so a place edit can
            // redraw the markers without re-rendering the terrain.
            if (!cleanSheet) cleanSheet = document.createElement('canvas');
            cleanSheet.width = canvas.width; cleanSheet.height = canvas.height;
            cleanSheet.getContext('2d').drawImage(canvas, 0, 0);
            drawPlaces(canvas.getContext('2d'));
            lat = r.lat; lon = r.lon;
            status.textContent =
                `${r.lat.toFixed(2)}°, ${r.lon.toFixed(2)}°  ·  ${Math.round(r.widthKm)} km  ·  ` +
                `${Math.round(r.f.metresPerPx)} m/px  ·  ${(r.ms / 1000).toFixed(2)} s` +
                (r.quick ? '  ·  refining…' : '');
        }

        // Full re-render at an explicit window (site buttons, sliders, minimap).
        function render(latD, lonD, widthKm) {
            const myGen = ++gen;
            const la = (latD !== undefined) ? latD : lat;
            const lo = (lonD !== undefined) ? lonD : lon;
            const wk = widthKm || VIEW_WIDTH_KM;
            status.textContent = 'Rendering…';
            setTimeout(() => {
                if (myGen !== gen) return;
                const r = renderPass(la, lo, wk, false, myGen);
                if (r && myGen === gen) paintResult(r);
            }, 20);
        }

        // Commit a gesture: quick pass now, full pass right behind it.
        function commitView() {
            if (!committed) return;
            const w = viewToWindow();
            const myGen = ++gen;
            setTimeout(() => {
                if (myGen !== gen) return;
                const q = renderPass(w.lat, w.lon, w.widthKm, true, myGen);
                if (q && myGen === gen) paintResult(q);
                setTimeout(() => {
                    if (myGen !== gen) return;
                    const f = renderPass(w.lat, w.lon, w.widthKm, false, myGen);
                    if (f && myGen === gen) paintResult(f);
                }, 15);
            }, 10);
        }

        function scheduleSettle(ms) {
            clearTimeout(settleTimer);
            settleTimer = setTimeout(commitView, ms === undefined ? 220 : ms);
        }

        // ── Places: drawing ──────────────────────────────────────────────────
        //
        // Field pixel -> canvas pixel. While a drag is in flight the plate sits
        // where paintPreview() put it (mapRect + the pan offset); once settled
        // it sits where paintResult() drew it. One mapping for both drawing and
        // clicking, so a marker is always where a click would put it.
        function plateMapping() {
            if (!committed || !drawRect) return null;
            const pw = committed.plate.width, ph = committed.plate.height;
            let x0, y0, kx, ky, clip;
            if (view.ox || view.oy || dragging) {
                clip = mapRect();
                x0 = clip.x + view.ox; y0 = clip.y + view.oy; kx = ky = view.s;
            } else {
                clip = drawRect;
                x0 = drawRect.x; y0 = drawRect.y;
                kx = drawRect.w / pw; ky = drawRect.h / ph;
            }
            const fx = pw / committed.f.W, fy = ph / committed.f.H;
            return {
                clip,
                toCanvas: (sx, sy) => ({ x: x0 + sx * fx * kx, y: y0 + sy * fy * ky }),
                toField:  (cx, cy) => ({ x: (cx - x0) / kx / fx, y: (cy - y0) / ky / fy }),
            };
        }

        // What the screen may show: GM-only places only while the box is on.
        function visiblePlaces() {
            const all = WorldPlaces.list(placeHex, bodyName);
            return inGm.checked ? all : all.filter(p => !p.gmOnly);
        }

        // A few symbols (the anchor among them) default to colour-emoji
        // presentation, which ignores fillStyle; U+FE0E asks for the text form.
        // Used by the locator's markers and the Places list.
        const glyph = icon => (icon || '●') + '︎';
        const ICON_FONT  = '15px "Segoe UI Symbol", "Noto Sans Symbols 2", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
        const LABEL_FONT = '11px "Share Tech Mono", "Courier New", monospace';

        // The marker drawing itself is WorldPlaces.drawSheetMarkers(), shared
        // with the exporters so an exported sheet shows the markers the user saw.
        function drawPlaces(g) {
            const m = plateMapping();
            if (!m || !window.WorldPlaces) return;
            const places = visiblePlaces();
            if (!places.length) return;
            WorldPlaces.drawSheetMarkers(g, places, {
                proj: TerrainField.projector(committed.f),
                toCanvas: m.toCanvas, clip: m.clip, light,
            });
        }

        // Markers changed but the terrain did not: put the clean sheet back and
        // draw them again. Mid-drag, the preview repaint does the same job.
        function redrawPlaces() {
            if (!committed) return;
            if (view.ox || view.oy || dragging) { paintPreview(); return; }
            if (!cleanSheet || cleanSheet.width !== canvas.width ||
                cleanSheet.height !== canvas.height) return;
            const g = canvas.getContext('2d');
            g.drawImage(cleanSheet, 0, 0);
            drawPlaces(g);
        }

        // Canvas pixel under the pointer. offsetX/clientWidth measure the
        // padding box, which excludes the border (see the locator's at()).
        function canvasPoint(ev) {
            return { x: ev.offsetX * canvas.width  / (canvas.clientWidth  || 1),
                     y: ev.offsetY * canvas.height / (canvas.clientHeight || 1) };
        }

        // The lat/lon under a canvas pixel, or null outside the map plate.
        function latLonAtCanvas(pt) {
            const m = plateMapping();
            if (!m) return null;
            const r = m.clip;
            if (pt.x < r.x || pt.y < r.y || pt.x > r.x + r.w || pt.y > r.y + r.h) return null;
            const fpt = m.toField(pt.x, pt.y);
            const ll = TerrainField.projector(committed.f).toLatLon(fpt.x, fpt.y);
            return { lat: Math.max(-90, Math.min(90, ll.latDeg)),
                     lon: ((ll.lonDeg + 540) % 360) - 180 };
        }

        function setPlacing(on) {
            placing = !!on;
            addPlaceBtn.textContent = placing ? 'Adding — click the map' : 'Add place';
            Object.assign(addPlaceBtn.style, placing
                ? { border: '1px solid ' + TEAL, color: '#06090d', background: TEAL }
                : { border: btnStyle.border, color: DIM, background: 'transparent' });
            canvas.style.cursor = placing ? 'crosshair' : 'grab';
            refreshPlaces();
            if (locatorSync) locatorSync();
        }

        // ── Places: sidebar list ─────────────────────────────────────────────

        const smallBtn = (label, title, onClick) => {
            const b = mkBtn(label, onClick);
            Object.assign(b.style, { padding: '1px 5px', fontSize: '10px' });
            b.title = title;
            return b;
        };

        function staleWhy(p, st) {
            const why = [];
            const fvNow = window.terrainFieldVersion || 1;
            if (st.staleSeed) {
                why.push('Placed under master seed "' + p.seed + '", but this world is now '
                       + 'generated from "' + ms + '".');
            }
            if (st.staleField) {
                // Named as the World Look picker names them (ui_menus.js).
                const lookName = v => (window.WorldLooks && window.WorldLooks.looks[v]
                                       && window.WorldLooks.looks[v].name) || ('v' + v);
                why.push('Placed on the ' + lookName(p.fieldVersion) + ' world look, but this map '
                       + 'now uses ' + lookName(fvNow) + '.');
            }
            return why.length ? why.join(' ') + ' The coordinates are intact; the terrain under '
                              + 'them has been rebuilt. Move it (Edit) or delete it.' : '';
        }

        function refreshPlaces() {
            const all = WorldPlaces.list(placeHex, bodyName);
            const shown = visiblePlaces();
            const hidden = all.length - shown.length;

            // Category filter: every category in use on this body.
            const keep = placeFilter.value;
            placeFilter.innerHTML = '';
            const optAll = el('option', null, shown.length ? `All categories (${shown.length})` : 'No places yet');
            optAll.value = '';
            placeFilter.appendChild(optAll);
            const used = new Map();
            shown.forEach(p => used.set(p.cat || '', (used.get(p.cat || '') || 0) + 1));
            [...used.keys()]
                .map(k => [k, WorldPlaces.categoryOf(k)])
                .sort((a, b) => a[1].label.localeCompare(b[1].label))
                .forEach(([k, c]) => {
                    const o = el('option', null, `${c.label}${c.unknown ? ' (unknown)' : ''} (${used.get(k)})`);
                    o.value = k;
                    placeFilter.appendChild(o);
                });
            placeFilter.value = used.has(keep) ? keep : '';
            placeFilter.style.display = shown.length ? 'block' : 'none';

            placeList.innerHTML = '';
            shown.filter(p => !placeFilter.value || (p.cat || '') === placeFilter.value)
                .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))
                .forEach(p => {
                    const cat = WorldPlaces.categoryOf(p.cat);
                    const st = WorldPlaces.staleness(p, ms, window.terrainFieldVersion || 1);
                    const r = el('div', {
                        display: 'flex', alignItems: 'center', gap: '3px', margin: '3px 0',
                        fontSize: '10px', color: st.stale ? AMBER : INK,
                    });
                    const why = staleWhy(p, st);
                    r.title = (why ? why + '\n' : '') + cat.label + '  ·  '
                            + fmtLat(+p.lat || 0) + ' ' + fmtLon(+p.lon || 0)
                            + (p.note ? '\n' + p.note : '');
                    r.appendChild(el('span', { width: '14px', textAlign: 'center', color: cat.color,
                        fontFamily: ICON_FONT.replace(/^\d+px /, '') }, glyph(cat.icon)));
                    r.appendChild(el('span', { flex: '1', overflow: 'hidden',
                        textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                        (st.stale ? '⚠ ' : '') + ((p.name && String(p.name).trim()) || cat.label)
                        + (p.gmOnly ? ' [GM]' : '')));
                    r.appendChild(smallBtn('Go', 'Center the map on this place',
                        () => render(+p.lat, +p.lon, VIEW_WIDTH_KM)));
                    r.appendChild(smallBtn('✎', 'Edit this place',
                        () => openPlaceDialog({ place: p })));
                    r.appendChild(smallBtn('×', 'Delete this place', () => {
                        const nm = (p.name && String(p.name).trim()) || cat.label;
                        if (!confirm(`Delete the place "${nm}"? This cannot be undone.`)) return;
                        const res = WorldPlaces.remove(placeHex, bodyName, p.id);
                        if (!res.ok) alert(res.reason);
                        placesChanged();
                    }));
                    placeList.appendChild(r);
                });

            placeNote.textContent = hidden
                ? `${hidden} GM-only place${hidden === 1 ? '' : 's'} hidden. Tick Show GM-only places to see ${hidden === 1 ? 'it' : 'them'}.`
                : (placing ? 'Click the map, or the full-world map above, to put a place there.' : '');
        }

        function placesChanged() {
            refreshPlaces();
            redrawPlaces();
            drawMini();
            if (locatorSync) locatorSync();
        }

        placeFilter.addEventListener('change', refreshPlaces);
        inGm.addEventListener('change', placesChanged);

        // ── Places: add / edit dialog ────────────────────────────────────────
        //
        // opts.place (an existing place) edits it; otherwise opts.lat/opts.lon
        // say where a new one goes.
        function openPlaceDialog(opts) {
            // Re-read the stored record: the list row's copy may predate a
            // change made since the list was drawn.
            const existing = opts.place
                ? (WorldPlaces.get(placeHex, bodyName, opts.place.id) || opts.place) : null;
            const sheet = el('div', {
                position: 'fixed', inset: '0', zIndex: '10002',
                background: 'rgba(2,6,10,0.7)', display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                fontFamily: '"Share Tech Mono", "Courier New", monospace',
            });
            const box = el('div', {
                background: '#06090d', border: '1px solid ' + TEAL_DIM + '88',
                padding: '14px', width: '330px', display: 'flex', flexDirection: 'column',
                gap: '2px', color: INK,
            });
            const fieldStyle = {
                background: '#0b1017', color: INK, border: '1px solid ' + TEAL_DIM + '44',
                fontFamily: 'inherit', fontSize: '11px', width: '190px', boxSizing: 'border-box',
            };
            box.appendChild(el('div', { color: TEAL, fontSize: '12px', letterSpacing: '.08em',
                                        marginBottom: '6px' },
                (existing ? 'EDIT PLACE' : 'NEW PLACE') + ' — ' + bodyName.toUpperCase()));

            // Category: core groups, then this map's custom categories. A place
            // whose category is unknown here keeps it, listed as unknown, so
            // opening and saving the dialog never silently recategorises it.
            const inCat = el('select', Object.assign({}, fieldStyle, { width: '164px' }));
            const startCat = existing ? (existing.cat || '') : 'starport';
            // Rebuilt after the category manager changes the custom list, so
            // a category made from here can be picked at once.
            function fillCats(want) {
                inCat.innerHTML = '';
                WorldPlaces.GROUPS.forEach(gr => {
                    const og = document.createElement('optgroup'); og.label = gr.label;
                    WorldPlaces.CORE_CATEGORIES.filter(c => c.group === gr.key).forEach(c => {
                        const o = el('option', null, c.label); o.value = c.key; og.appendChild(o);
                    });
                    inCat.appendChild(og);
                });
                const custom = WorldPlaces.customCategories()
                    .sort((a, b) => String(a.label || a.key).localeCompare(String(b.label || b.key)));
                if (custom.length) {
                    const og = document.createElement('optgroup'); og.label = 'Custom';
                    custom.forEach(c => {
                        const o = el('option', null, WorldPlaces.categoryOf(c.key).label);
                        o.value = c.key; og.appendChild(o);
                    });
                    inCat.appendChild(og);
                }
                // The place's own key is always offered, even when it is not
                // (or no longer) in the list, so saving never recategorises it.
                // A category deleted while the dialog was open falls back to it.
                if (![...inCat.options].some(o => o.value === startCat)) {
                    const o = el('option', null, (startCat || '(none)') + ' (unknown)');
                    o.value = startCat; inCat.appendChild(o);
                }
                inCat.value = [...inCat.options].some(o => o.value === want) ? want : startCat;
            }
            fillCats(startCat);
            const catMgr = mkBtn('…', () => {
                const before = new Set(WorldPlaces.customCategories().map(c => c.key));
                openCategoryManager(() => {
                    // A category just added here is the one to pick.
                    const added = WorldPlaces.customCategories().map(c => c.key).filter(k => !before.has(k));
                    added.forEach(k => before.add(k));
                    fillCats(added.length ? added[added.length - 1] : inCat.value);
                    syncCap();
                    placesChanged();
                });
            });
            Object.assign(catMgr.style, { padding: '1px 6px', fontSize: '10px' });
            catMgr.title = 'Custom categories…';
            const catRow = el('span', { display: 'flex', gap: '4px', alignItems: 'center' });
            catRow.append(inCat, catMgr);

            const inName = el('input', fieldStyle);
            inName.type = 'text'; inName.maxLength = WorldPlaces.NAME_MAX;
            inName.value = existing ? (existing.name || '') : '';
            inName.placeholder = 'Name';
            const inNote = el('textarea', Object.assign({}, fieldStyle, { height: '54px', resize: 'vertical' }));
            inNote.value = existing ? (existing.note || '') : '';
            const inCap = el('input'); inCap.type = 'checkbox';
            inCap.checked = !!(existing && existing.capital);
            const inGmOnly = el('input'); inGmOnly.type = 'checkbox';
            inGmOnly.checked = !!(existing && existing.gmOnly);
            const numIn = v => {
                const i = el('input', Object.assign({}, fieldStyle, { width: '90px' }));
                i.type = 'number'; i.step = '0.0001'; i.value = (+v).toFixed(4);
                return i;
            };
            const startLat = existing ? +existing.lat : +opts.lat;
            const startLon = existing ? +existing.lon : +opts.lon;
            const inLat = numIn(Number.isFinite(startLat) ? startLat : 0);
            const inLon = numIn(Number.isFinite(startLon) ? startLon : 0);
            inLat.min = '-90'; inLat.max = '90'; inLon.min = '-180'; inLon.max = '180';

            const capRow = labelled('Capital', inCap);
            const syncCap = () => {
                capRow.style.display = WorldPlaces.CAPITAL_CATS.includes(inCat.value) ? 'flex' : 'none';
            };
            inCat.addEventListener('change', syncCap);
            syncCap();

            const msg = el('div', { fontSize: '10px', color: AMBER, minHeight: '12px', marginTop: '4px' }, '');
            if (existing) {
                const why = staleWhy(existing, WorldPlaces.staleness(existing, ms, window.terrainFieldVersion || 1));
                if (why) msg.textContent = '⚠ ' + why;
            }

            box.append(
                labelled('Category', catRow),
                labelled('Name', inName),
                labelled('Note', inNote),
                capRow,
                labelled('GM only', inGmOnly),
                labelled('Latitude °N', inLat),
                labelled('Longitude °E', inLon),
                msg,
            );

            function close() {
                document.removeEventListener('keydown', onKey, true);
                sheet.remove();
                placeDialogOpen = false;
            }
            function onKey(e) {
                if (e.key === 'Escape') {
                    // Captured so it closes the dialog, not the panel under it.
                    e.stopPropagation(); e.preventDefault(); close();
                } else if (e.key === 'Enter' && e.target === inName) {
                    e.preventDefault(); save();
                }
            }

            function save() {
                const la = parseFloat(inLat.value), lo = parseFloat(inLon.value);
                if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -90 || la > 90) {
                    msg.textContent = 'Latitude must be -90 to 90, and longitude a number.';
                    return;
                }
                const fields = {
                    cat: inCat.value, name: inName.value, note: inNote.value,
                    capital: inCap.checked && WorldPlaces.CAPITAL_CATS.includes(inCat.value),
                    gmOnly: inGmOnly.checked,
                };
                let res;
                if (existing) {
                    // Only a real move re-anchors the place (fresh seed and
                    // field version). Saving a renamed stale place must not
                    // quietly clear its warning.
                    const r4 = v => +(+v).toFixed(4);
                    if (r4(la) !== r4(existing.lat) || r4(lo) !== r4(existing.lon)) {
                        fields.lat = la; fields.lon = lo;
                    }
                    res = WorldPlaces.update(placeHex, bodyName, existing.id, fields);
                } else {
                    res = WorldPlaces.add(placeHex, bodyName, Object.assign(fields, { lat: la, lon: lo }));
                }
                if (!res.ok) { msg.textContent = res.reason; return; }
                close();
                placesChanged();
                if (res.place && res.place.gmOnly && !inGm.checked) {
                    status.textContent = 'Saved. "' + ((res.place.name || '').trim() || 'Place')
                        + '" is GM-only and hidden — tick Show GM-only places to see it.';
                }
            }

            const row = el('div', { display: 'flex', gap: '8px', marginTop: '8px' });
            row.append(mkBtn('Save', save, true), mkBtn('Cancel', close));
            if (existing) {
                const del = mkBtn('Delete', () => {
                    const nm = (existing.name || '').trim() || WorldPlaces.categoryOf(existing.cat).label;
                    if (!confirm(`Delete the place "${nm}"? This cannot be undone.`)) return;
                    const res = WorldPlaces.remove(placeHex, bodyName, existing.id);
                    if (!res.ok) { msg.textContent = res.reason; return; }
                    close();
                    placesChanged();
                });
                Object.assign(del.style, { marginLeft: 'auto', color: '#ff7a6a',
                                           border: '1px solid #ff7a6a66' });
                row.appendChild(del);
            }
            box.appendChild(row);
            sheet.appendChild(box);
            sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
            document.addEventListener('keydown', onKey, true);
            document.body.appendChild(sheet);
            placeDialogOpen = true;
            inName.focus();
        }

        // ── Mouse ──
        // Drag pans. There is deliberately no wheel zoom — the window is fixed
        // at the world's own scale.

        function localPoint(ev) {
            const b = canvas.getBoundingClientRect();
            const sx = canvas.width / b.width, sy = canvas.height / b.height;
            const r = mapRect();
            return { x: (ev.clientX - b.left) * sx - r.x,
                     y: (ev.clientY - b.top) * sy - r.y, rect: r };
        }

        function insideMap(pt) {
            return pt.x >= 0 && pt.y >= 0 && pt.x <= pt.rect.w && pt.y <= pt.rect.h;
        }

        canvas.style.cursor = 'grab';

        let dragging = false, dragFrom = null;
        canvas.addEventListener('pointerdown', ev => {
            if (!committed) return;
            // Add place: a click puts a point here instead of starting a drag.
            if (placing) {
                const ll = latLonAtCanvas(canvasPoint(ev));
                if (ll) openPlaceDialog({ lat: ll.lat, lon: ll.lon });
                return;
            }
            const pt = localPoint(ev);
            if (!insideMap(pt)) return;
            dragging = true;
            dragFrom = { x: pt.x, y: pt.y, ox: view.ox, oy: view.oy };
            canvas.setPointerCapture(ev.pointerId);
            canvas.style.cursor = 'grabbing';
            clearTimeout(settleTimer);
        });
        canvas.addEventListener('pointermove', ev => {
            if (!dragging) return;
            const pt = localPoint(ev);
            view.ox = dragFrom.ox + (pt.x - dragFrom.x);
            view.oy = dragFrom.oy + (pt.y - dragFrom.y);
            paintPreview();
        });
        const endDrag = ev => {
            if (!dragging) return;
            dragging = false;
            canvas.style.cursor = 'grab';
            try { canvas.releasePointerCapture(ev.pointerId); } catch (e) {}
            scheduleSettle(0);
        };
        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);



        // ── Buttons ──
        const dlBtn = mkBtn('Download PNG', () => {
            const a = document.createElement('a');
            a.download = `${bodyName.replace(/\s+/g, '_')}_${lat.toFixed(1)}_${lon.toFixed(1)}.png`;
            a.href = canvas.toDataURL('image/png');
            a.click();
        });
        // No Render button (Sean, 2026-11-29): every control re-renders on
        // change, so it only ever redrew the view already on screen.
        const closeBtn = mkBtn('Close', () => overlay.remove());
        const btnRow = el('div', { display: 'flex', gap: '8px', marginTop: '10px' });
        btnRow.append(dlBtn, closeBtn);
        side.appendChild(btnRow);

        [inRes, inLight].forEach(i => i.addEventListener('change', () => render()));
        [inLabels, inFrame, inRivers].forEach(i => i.addEventListener('change', () => render()));

        // `opts.crumbs`: the zoom breadcrumb (… › World › Surface) when this
        // map was opened from a globe (2026-12-04).
        if (opts && opts.crumbs) left.append(opts.crumbs);
        left.append(title);
        left.append(canvas, status);
        panel.append(left, side);
        overlay.appendChild(panel);
        overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
        document.body.appendChild(overlay);
        _overlays.add(overlay);

        refreshPlaces();
        // Opens on the first VISIBLE place in saved order, else 0/0 (Sean,
        // 2026-11-29). Visible, so a GM-only place never decides the view
        // while it is hidden. A converted save's first place is its old first
        // pin, so an older world opens where it always did. A caller's
        // `opts.at` overrides both.
        const at = opts && opts.at;
        if (at && Number.isFinite(+at.lat) && Number.isFinite(+at.lon)) {
            lat = Math.max(-90, Math.min(90, +at.lat));
            lon = ((((+at.lon + 180) % 360) + 360) % 360) - 180;
        } else {
            const first = visiblePlaces().find(p => Number.isFinite(+p.lat) && Number.isFinite(+p.lon));
            if (first) { lat = +first.lat; lon = +first.lon; }
        }
        render();
        return { close: () => overlay.remove() };
    }

    return { open, isOpen };
})();

window.TerrainPanel = TerrainPanel;
