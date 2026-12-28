'use strict';

// =============================================================================
// APPROACH_VIEWER.JS — Orbital Approach
// Sits between the orrery and the regional map: the target world as a globe
// the user turns, tilts and zooms. Drag to orbit (any latitude, poles too);
// scroll to zoom; scroll out below the starting size returns to the orrery.
// Opened by SystemViewer (scroll in past max zoom, or click, on a rocky world).
// Clicking a spot on the globe opens TerrainPanel at that lat/lon (Sean,
// 2026-12-05; it used to open by itself when scrolling in filled the screen).
// The globe stays open underneath, so closing the regional map returns to it.
//
// Drawing (Sean, 2026-12-05, "Step 2"): no pre-rendered frames. Each view is
// drawn live by PlanetRenderer.renderApproachView at its exact lat/lon — a
// quick low-res preview while the view moves, then, once it rests, a sharp
// one at screen resolution in row slices over several animation frames
// (half resolution first, then full). Any movement drops the sharp work. The
// globe does not turn on its own (Sean, 2026-12-05: auto-rotation dropped).
// The sun is fixed to the screen, not the world (EYE_LIGHT), so the ground
// in view is always lit.
// Exposes window.ApproachViewer  { open, close, isOpen, ... }
// =============================================================================

const ApproachViewer = (() => {

    // ── State ─────────────────────────────────────────────────────────────────
    let _overlay   = null;
    let _canvas    = null;
    let _ctx       = null;
    let _world     = null;
    let _sys       = null;
    let _hexId     = null;
    let _worldData = null;
    let _seed      = null;   // PlanetRenderer.imageSeed — the per-body key
    let _canvasW   = 0;
    let _canvasH   = 0;
    let _dpr       = 1;

    const ZOOM_FACTOR   = 1.30;
    const BASE_DISC     = 0.12;           // disc radius at zoom 1, × canvas height
    const MAX_DISC_FRAC = 0.92;           // largest disc radius, × canvas height
    const CLICK_SLOP_PX = 4;              // press + release this close = a click
    const LAND_MS       = 380;            // dive animation before the regional map
    const PREVIEW_PX    = 20000;          // sphere pixels in a moving preview (~40 ms)
    const IDLE_MS       = 220;            // rest before the sharp view starts
    const SLICE_MS      = 24;             // sharp-view work per animation frame
    const MAX_SCALE     = 2;              // sharp view cap, device pixels per CSS px

    // The sun, fixed to the SCREEN rather than the world (Sean, 2026-12-05):
    // up and to the left, mostly behind the viewer, so whatever ground is in
    // view is lit and the night side shows only as a crescent at the lower
    // right — matching the terminator shading drawn over the disc. Screen
    // axes: x right, y down, z toward the viewer.
    const EYE_LIGHT = (() => {
        const v = [-0.45, -0.35, 0.82];
        const l = Math.hypot(v[0], v[1], v[2]);
        return v.map(c => c / l);
    })();

    // The view: the screen centre faces (_viewLat, _viewLon), radians.
    let _approachZoom = 1.0;
    let _viewLon      = 0;
    let _viewLat      = 0;

    // Layers drawn on the disc, each { canvas, rx, ry, rw, rh, key }: the
    // canvas covers the CSS-pixel rect (rx, ry, rw, rh) of the screen.
    let _preview   = null;   // low-res, redrawn whenever the view changes
    let _base      = null;   // the best finished sharp pass for this view
    let _job       = null;   // the sharp pass being drawn, slice by slice
    let _viewKey   = '';     // the view the layers belong to
    let _changedAt = 0;      // when the view last changed (performance.now)
    let _previewMs = 0;      // how long the last preview took

    let _stars       = [];
    let _dragging    = false;
    let _dragLast    = null;
    let _pressAt     = null;  // where the left button went down, for click vs drag
    let _hover       = null;  // cursor position over the canvas, for the reticle
    let _landing     = null;  // { t0, x, y, at } while the dive plays
    let _arrive      = null;  // { t0, x, y, r } while the disc glides in from the orrery's
    const ARRIVE_MS  = 350;
    let _startTime   = 0;
    let _animFrameId = null;

    // Places (World Places) on the globe (2026-12-06, next step 2). GM-only
    // places are hidden unless the header box is ticked: off every time the
    // globe opens and never saved, as on the regional map.
    let _showGm      = false;
    let _gmBox       = null;
    let _showPlaces  = true;    // the "Places" box: on at every open, never saved
    let _placesBox   = null;
    // The regional map's survey window for this world: its width (km) and
    // the world's radius (km), from TerrainFrame.sheetSetup — the panel's
    // own source — so the outline is the area the map will really cover.
    let _surveyKm    = 0;
    let _radiusKm    = 0;
    let _placeName   = '';               // see _placeOwnerName
    const MARKER_HIT_PX = 13;            // a press this close to a marker picks it

    // ── World data extraction ─────────────────────────────────────────────────

    // ExportCore.rendererData is the one adapter shared with the world images,
    // the System Sheet and the regional sheets, so all four draw the same
    // planet (§0.0.B). The local fallback only runs if export_core is absent.
    function _worldDataFromNormalised(world, hexId) {
        if (window.ExportCore && typeof ExportCore.rendererData === 'function') {
            return ExportCore.rendererData(world, hexId);
        }
        const uwp = world.uwp || '';
        return {
            atmosphere:    uwp[2] || '0',
            hydrographics: uwp[3] || '0',
            population:    uwp[4] || '0',
            temperature:   world.temperature || '',
            temperatureK:  world.meanTempK   || 0,
            // T5 climate codes stand in for a missing temperature (v0.18.2).
            tradeCodes:    world.tradeCodes  || [],
            size:          (parseInt(uwp[1], 16) || 0),
            terrainEdits:  (hexId && window.TerrainEdits) ? TerrainEdits.load(hexId, world) : null,
        };
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    function _wrapAz(az) {
        const TWO_PI = Math.PI * 2;
        return ((az % TWO_PI) + TWO_PI) % TWO_PI;
    }

    // ── Star field ────────────────────────────────────────────────────────────

    function _buildStarField(rng) {
        const stars = [];
        for (let i = 0; i < 220; i++) {
            stars.push({
                x:         rng() * 2 - 1,    // normalised [-1, 1] across canvas
                y:         rng() * 2 - 1,
                r:         0.4 + rng() * 0.9,
                baseAlpha: 0.15 + rng() * 0.65,
                freq:      0.20 + rng() * 1.20,
                phase:     rng() * Math.PI * 2,
            });
        }
        return stars;
    }

    // ── Screen geometry ───────────────────────────────────────────────────────

    function _discRadius() {
        return _canvasH * BASE_DISC * _approachZoom;
    }

    function _discCenter() {
        return { x: _canvasW / 2, y: _canvasH / 2 };
    }

    // The part of the screen the disc covers (CSS px, whole pixels), or null.
    function _visibleRect() {
        const r  = _discRadius();
        const dc = _discCenter();
        const x0 = Math.max(0, Math.floor(dc.x - r)), x1 = Math.min(_canvasW, Math.ceil(dc.x + r));
        const y0 = Math.max(0, Math.floor(dc.y - r)), y1 = Math.min(_canvasH, Math.ceil(dc.y + r));
        if (x1 <= x0 || y1 <= y0) return null;
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }

    // The lat/lon (degrees) of the ground drawn at screen point (x, y), or
    // null off the sphere. The inverse of renderApproachView's own mapping:
    // pitch by the view latitude in the meridian plane (screen up = north),
    // then yaw by the view longitude; lon = atan2(wz, wx), lat = asin(wy)
    // (the convention every PlanetRenderer projection and the terrain field
    // share).
    function _latLonAt(x, y) {
        if (!_canvasH) return null;
        const r  = _discRadius();
        const dc = _discCenter();
        const nx = (x - dc.x) / r;
        const ny = (y - dc.y) / r;
        const d2 = nx * nx + ny * ny;
        if (d2 >= 1) return null;
        const nz = Math.sqrt(1 - d2);
        const cLA = Math.cos(_viewLat), sLA = Math.sin(_viewLat);
        const cLO = Math.cos(_viewLon), sLO = Math.sin(_viewLon);
        const mX = nz * cLA + ny * sLA;
        const wy = -ny * cLA + nz * sLA;
        const wx = mX * cLO - nx * sLO;
        const wz = nx * cLO + mX * sLO;
        const lat = Math.asin(Math.max(-1, Math.min(1, wy))) * 180 / Math.PI;
        let   lon = Math.atan2(wz, wx) * 180 / Math.PI;
        lon = ((((lon + 180) % 360) + 360) % 360) - 180;
        return { lat, lon };
    }

    // The forward of _latLonAt: where the ground at (latDeg, lonDeg) is drawn
    // on screen, with nz > 0 on the near side. Undo the yaw, then the pitch.
    function _screenOf(latDeg, lonDeg) {
        const la = latDeg * Math.PI / 180, lo = lonDeg * Math.PI / 180;
        const cl = Math.cos(la);
        const wx = cl * Math.cos(lo), wy = Math.sin(la), wz = cl * Math.sin(lo);
        const cLA = Math.cos(_viewLat), sLA = Math.sin(_viewLat);
        const cLO = Math.cos(_viewLon), sLO = Math.sin(_viewLon);
        const mX = wx * cLO + wz * sLO;
        const nx = wz * cLO - wx * sLO;
        const nz = mX * cLA + wy * sLA;
        const ny = mX * sLA - wy * cLA;
        const r  = _discRadius();
        const dc = _discCenter();
        return { x: dc.x + nx * r, y: dc.y + ny * r, nz };
    }

    // A screen-space direction (x right, y down, z toward the viewer) in
    // world space for the current view: the same rotation renderApproachView
    // applies to each sphere point.
    function _eyeToWorld(e) {
        return _eyeToWorldAt(e, _viewLat, _viewLon);
    }

    function _eyeToWorldAt(e, lat, lon) {
        const cLA = Math.cos(lat), sLA = Math.sin(lat);
        const cLO = Math.cos(lon), sLO = Math.sin(lon);
        const mX = e[2] * cLA + e[1] * sLA;
        const wy = -e[1] * cLA + e[2] * sLA;
        return [mX * cLO - e[0] * sLO, wy, e[0] * cLO + mX * sLO];
    }

    // ── The orrery's hand-off picture (2026-12-06, globe next step 3) ────────
    //
    // The globe's opening view (lat/lon 0/0, the screen-fixed EYE_LIGHT) of a
    // world, drawn into a canvas of its own with the sphere's radius
    // `radiusPx` device pixels, centred. The orrery draws its followed world
    // with this once it has grown, so the disc is already the planet the
    // globe opens on. Same seed and renderer data as open(), so the pictures
    // agree. Returns { canvas, r } (r = the sphere's radius in its pixels).
    function renderOpeningDisc(world, hexId, seedFallback, radiusPx) {
        return _renderDisc(world, hexId, seedFallback, radiusPx, EYE_LIGHT);
    }

    // The same face lit evenly from the viewer's side, for the orrery to shade by
    // where the world's star is.
    function renderEvenDisc(world, hexId, seedFallback, radiusPx) {
        return _renderDisc(world, hexId, seedFallback, radiusPx, [0, 0, 1]);
    }

    function _renderDisc(world, hexId, seedFallback, radiusPx, eyeLight) {
        const r    = Math.max(2, radiusPx);
        const size = 2 * Math.ceil(r);
        const img  = new ImageData(size, size);
        PlanetRenderer.renderApproachView(img, _worldDataFromNormalised(world, hexId),
            PlanetRenderer.imageSeed(hexId, world, seedFallback),
            { cx: size / 2, cy: size / 2, r, lon: 0, lat: 0,
              lightDir: _eyeToWorldAt(eyeLight, 0, 0) });
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        canvas.getContext('2d').putImageData(img, 0, 0);
        return { canvas, r };
    }

    // The atmosphere limb ring and terminator shading the globe draws over
    // its disc (centre x, y, radius r, in the ctx's own units). Shared with
    // the orrery so its planet disc looks the same at the switch.
    function drawDiscOverlays(ctx, x, y, r) {
        // Atmosphere limb ring
        const limb = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.18);
        limb.addColorStop(0,   'rgba(0,0,0,0)');
        limb.addColorStop(0.4, 'rgba(100,160,255,0.30)');
        limb.addColorStop(1,   'rgba(0,0,0,0)');
        ctx.fillStyle = limb;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.18, 0, Math.PI * 2);
        ctx.fill();

        // Terminator — consistent with the top-left light the renderer bakes in
        const tOX = r * 0.18;
        const tOY = r * 0.10;
        const term = ctx.createRadialGradient(
            x - tOX, y - tOY, r * 0.50,
            x - tOX, y - tOY, r * 1.08
        );
        term.addColorStop(0, 'rgba(0,0,0,0)');
        term.addColorStop(1, 'rgba(0,0,0,0.58)');
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = term;
        ctx.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
        ctx.restore();
    }

    // ── Rendering the disc ────────────────────────────────────────────────────

    function _currentKey() {
        return [_viewLon, _viewLat, _approachZoom, _canvasW, _canvasH].join('|');
    }

    // Draws the visible part of the sphere at `scale` device pixels per CSS
    // pixel into a new layer. Rows [0, rowsDone) are filled when it returns;
    // `rowsTo` limits how far this call goes (whole layer by default).
    function _newLayer(scale) {
        const rect = _visibleRect();
        if (!rect) return null;
        const w = Math.max(1, Math.ceil(rect.w * scale));
        const h = Math.max(1, Math.ceil(rect.h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const dc = _discCenter();
        return {
            canvas, ctx: canvas.getContext('2d'),
            rx: rect.x, ry: rect.y, rw: rect.w, rh: rect.h, w, h, scale,
            view: { cx: (dc.x - rect.x) * scale, cy: (dc.y - rect.y) * scale,
                    r: _discRadius() * scale, lon: _viewLon, lat: _viewLat,
                    lightDir: _eyeToWorld(EYE_LIGHT) },
            rowsDone: 0, key: _viewKey,
        };
    }

    // Renders the next `rows` rows into a band of their own and puts just
    // that band: putting a screen-sized buffer for every slice costs more
    // than the slice itself.
    function _renderRows(layer, rows) {
        const from = layer.rowsDone;
        const to   = Math.min(layer.h, from + rows);
        const band = new ImageData(layer.w, to - from);
        PlanetRenderer.renderApproachView(band, _worldData, _seed,
            Object.assign({}, layer.view, { cy: layer.view.cy - from }));
        layer.ctx.putImageData(band, 0, from);
        layer.rowsDone = to;
    }

    // Sphere pixels on screen (CSS px): the disc, cut to the screen.
    function _visibleSpherePx() {
        const rect = _visibleRect();
        if (!rect) return 0;
        const r = _discRadius();
        return Math.min(rect.w * rect.h, Math.PI * r * r);
    }

    function _fullScale() {
        return Math.min(_dpr, MAX_SCALE);
    }

    // A quick low-res view at the current orientation, whole, at once.
    function _renderPreview() {
        const px    = _visibleSpherePx();
        const scale = Math.min(_fullScale(), Math.sqrt(PREVIEW_PX / Math.max(1, px)));
        const t0    = performance.now();
        const layer = _newLayer(scale);
        if (layer) _renderRows(layer, layer.h);
        _previewMs = performance.now() - t0;
        _preview   = layer;
    }

    // Called every animation frame: keeps the preview on the current view
    // and, once the view has rested, advances the sharp passes a slice at a
    // time (half resolution, then full), within SLICE_MS.
    function _updateLayers(now) {
        const key = _currentKey();
        if (key !== _viewKey) {
            _viewKey   = key;
            _changedAt = now;
            _base = null;
            _job  = null;
            _renderPreview();
            return;
        }
        if (_dragging || _landing || now - _changedAt < IDLE_MS) return;
        const full = _fullScale();
        if (_preview && _preview.scale >= full) return;       // already sharp
        if (!_job) {
            const done = _base ? _base.scale : (_preview ? _preview.scale : 0);
            if (done >= full) return;
            const next = done < full / 2 ? full / 2 : full;
            _job = _newLayer(next);
            if (!_job) return;
            _job.rowsPer = 4;
        }
        // One band per animation frame, sized from the last one to take
        // about SLICE_MS.
        const rows = _job.rowsPer;
        const t0   = performance.now();
        _renderRows(_job, rows);
        const took = performance.now() - t0;
        // At most doubling: rows off the sphere cost nothing, so a cheap band
        // must not size the next (possibly full) one.
        if (took > 0) _job.rowsPer = Math.max(1, Math.min(rows * 2, 512,
            Math.round(rows * SLICE_MS / took)));
        if (_job.rowsDone >= _job.h) {
            _base = _job;
            _job  = null;
        }
    }

    // ── Draw ──────────────────────────────────────────────────────────────────

    function _drawStars(elapsed, fade = 1) {
        const ctx = _ctx;
        ctx.fillStyle = '#ffffff';
        for (const s of _stars) {
            const sx = s.x * _canvasW * 0.5 + _canvasW * 0.5;
            const sy = s.y * _canvasH * 0.5 + _canvasH * 0.5;
            const tw = 0.7 + 0.3 * Math.sin(s.freq * elapsed + s.phase);
            ctx.globalAlpha = s.baseAlpha * tw * fade;
            ctx.beginPath();
            ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function _drawLayer(layer) {
        if (!layer || layer.key !== _viewKey) return;
        _ctx.drawImage(layer.canvas, 0, 0, layer.w, layer.h, layer.rx, layer.ry, layer.rw, layer.rh);
    }

    function _drawPlanet(dc) {
        const ctx = _ctx;
        const r   = _discRadius();

        ctx.save();
        ctx.beginPath();
        ctx.arc(dc.x, dc.y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'low';
        // Preview underneath (only until a sharp pass covers it: stretching
        // it to full screen every frame is costly); the finished sharp pass;
        // the pass being drawn on top (its unfinished rows are transparent).
        if (!(_base && _base.key === _viewKey)) _drawLayer(_preview);
        _drawLayer(_base);
        _drawLayer(_job);
        ctx.restore();

        drawDiscOverlays(ctx, dc.x, dc.y, r);
    }

    // ── Places ────────────────────────────────────────────────────────────────

    // The name the world's places are filed under, which is also the name
    // the regional map is opened under (TerrainPanel files places by
    // worldData.name and seeds its feature names from it). For a mainworld
    // that is the hex record's name, as the Hex Editor's mainworld image
    // opens it: for RTT the record is the SYSTEM ("Bertelli") while the body
    // is "Bertelli I" (see ExportCore._ownerOf). If only the body's own name
    // holds places, it is kept, so none are lost. Elsewhere the two agree.
    function _placeOwnerName(world, hexId) {
        const own = (world && world.name) || '';
        if (!world || world.type !== 'Mainworld') return own;
        let rec = '';
        try {
            const st  = hexStates.get(hexId);
            const src = st && (st.mgt2eData || st.t5Data || st.rttData || st.ctData);
            rec = (src && typeof src.name === 'string') ? src.name : '';
        } catch (e) { return own; }
        if (!rec || rec === own || !window.WorldPlaces) return rec || own;
        if (WorldPlaces.list(hexId, own).length && !WorldPlaces.list(hexId, rec).length) return own;
        return rec;
    }

    // The world's places the globe may show, keyed exactly as the regional
    // map this globe opens keys them. Numeric lat/lon only.
    function _visiblePlaces() {
        if (!window.WorldPlaces || !_world || !_showPlaces) return [];
        let all;
        try { all = WorldPlaces.list(_hexId, _placeName); } catch (e) { return []; }
        return all.filter(p => (_showGm || !p.gmOnly) &&
            Number.isFinite(+p.lat) && Number.isFinite(+p.lon));
    }

    // Near-side places with their screen positions, nearest the viewer last
    // so they draw on top. `nz` near the limb fades a marker out.
    function _placePoints() {
        const out = [];
        for (const p of _visiblePlaces()) {
            const s = _screenOf(+p.lat, +p.lon);
            if (s.nz <= 0.02) continue;
            out.push({ place: p, x: s.x, y: s.y, nz: s.nz });
        }
        return out.sort((a, b) => a.nz - b.nz);
    }

    // The marker under screen point (x, y), or null: the nearest within
    // MARKER_HIT_PX of its icon.
    function _markerAt(x, y) {
        let best = null, bestD = MARKER_HIT_PX;
        for (const m of _placePoints()) {
            const d = Math.hypot(m.x - x, m.y - y);
            if (d <= bestD) { best = m; bestD = d; }
        }
        return best;
    }

    // The regional sheet's marker look (WorldPlaces.drawSheetMarkers): the
    // category icon in its colour, a ring for a capital, the name (else the
    // category label) beside it. Drawn here in CSS pixels, since that
    // function resets the transform to the canvas's own device pixels.
    const _glyph = icon => (icon || '●') + '︎';
    function _drawPlaces(points, hot) {
        if (!points.length) return;
        const ctx = _ctx;
        ctx.save();
        ctx.textBaseline = 'middle';
        ctx.lineJoin     = 'round';
        for (const m of points) {
            const cat = WorldPlaces.categoryOf(m.place.cat);
            ctx.globalAlpha = Math.min(1, m.nz / 0.25);
            if (m.place.capital) {
                ctx.beginPath(); ctx.arc(m.x, m.y, 11, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 4; ctx.stroke();
                ctx.strokeStyle = cat.color;          ctx.lineWidth = 1.8; ctx.stroke();
            }
            ctx.font = '16px "Segoe UI Symbol", "Noto Sans Symbols 2", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
            ctx.textAlign   = 'center';
            ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 3.5;
            ctx.strokeText(_glyph(cat.icon), m.x, m.y);
            ctx.fillStyle = cat.color;
            ctx.fillText(_glyph(cat.icon), m.x, m.y);
            const label = ((m.place.name && String(m.place.name).trim()) || cat.label) +
                          (m.place.gmOnly ? ' [GM]' : '');
            ctx.font = (hot && hot.place === m.place ? 'bold ' : '') +
                       '12px "Share Tech Mono", "Courier New", monospace';
            const tw   = ctx.measureText(label).width;
            const left = m.x + 13 + tw > _canvasW - 4;
            ctx.textAlign = left ? 'right' : 'left';
            const tx = left ? m.x - 13 : m.x + 13;
            ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
            ctx.strokeText(label, tx, m.y);
            ctx.fillStyle = hot && hot.place === m.place ? '#66fcf1' : '#f0f4f4';
            ctx.fillText(label, tx, m.y);
        }
        ctx.restore();
    }

    // The survey window the regional map opens on, centred on (lat, lon):
    // its border, in the map's own azimuthal-equidistant frame (width ×
    // two-thirds, as TerrainPanel renders it), traced onto the globe. A box
    // under OUTLINE_MIN_PX across is scaled up about its centre so it can be
    // seen at all; the label gives its true width.
    const OUTLINE_MIN_PX = 10;
    function _drawSurveyOutline(at) {
        if (!_surveyKm || !_radiusKm || !window.TerrainField || !TerrainField.projector) return;
        const proj = TerrainField.projector({
            lat0Deg: at.lat, lon0Deg: at.lon,
            halfWidthRad:  (_surveyKm / 2) / _radiusKm,
            halfHeightRad: (_surveyKm * (2 / 3) / 2) / _radiusKm,
            W: 1, H: 1,
        });
        const N = 12, pts = [];
        const edge = (x0, y0, x1, y1) => {
            for (let i = 0; i < N; i++) {
                const t  = i / N;
                const ll = proj.toLatLon(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
                pts.push(_screenOf(ll.latDeg, ll.lonDeg));
            }
        };
        edge(0, 0, 1, 0); edge(1, 0, 1, 1); edge(1, 1, 0, 1); edge(0, 1, 0, 0);
        if (pts.some(p => p.nz <= 0)) return;     // runs over the limb: skip
        const c = _screenOf(at.lat, at.lon);
        let span = 0;
        for (const p of pts) span = Math.max(span, Math.abs(p.x - c.x) * 2);
        const k = span > 0 && span < OUTLINE_MIN_PX ? OUTLINE_MIN_PX / span : 1;
        const ctx = _ctx;
        ctx.beginPath();
        pts.forEach((p, i) => {
            const x = c.x + (p.x - c.x) * k, y = c.y + (p.y - c.y) * k;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.closePath();
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 3.5; ctx.stroke();
        ctx.strokeStyle = '#ff4040';          ctx.lineWidth = 1.6; ctx.stroke();
    }

    // A crosshair and the lat/lon under the cursor: the spot a click lands on,
    // with the outline of the area the regional map will cover. Over a place
    // marker, the outline and readout move to the place: a click lands there.
    function _drawReticle(hot) {
        if (!_hover || _dragging || _landing) return;
        if (hot) {
            _canvas.style.cursor = 'pointer';
            const at = { lat: +hot.place.lat, lon: +hot.place.lon };
            _drawSurveyOutline(at);
            _drawReadout(hot.x, hot.y, at);
            return;
        }
        const at = _latLonAt(_hover.x, _hover.y);
        _canvas.style.cursor = at ? 'crosshair' : 'grab';
        if (!at) return;
        _drawSurveyOutline(at);
        const ctx = _ctx, x = _hover.x, y = _hover.y;
        ctx.strokeStyle = 'rgba(102,252,241,0.85)';
        ctx.lineWidth   = 1;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.moveTo(x - 16, y); ctx.lineTo(x - 5, y);
        ctx.moveTo(x + 5,  y); ctx.lineTo(x + 16, y);
        ctx.moveTo(x, y - 16); ctx.lineTo(x, y - 5);
        ctx.moveTo(x, y + 5);  ctx.lineTo(x, y + 16);
        ctx.stroke();
        _drawReadout(x, y, at);
    }

    // The lat/lon (and the survey width) beside screen point (x, y).
    function _drawReadout(x, y, at) {
        const ctx = _ctx;
        const label = `${Math.abs(at.lat).toFixed(1)}°${at.lat >= 0 ? 'N' : 'S'}  ` +
                      `${Math.abs(at.lon).toFixed(1)}°${at.lon >= 0 ? 'E' : 'W'}` +
                      (_surveyKm ? `  ·  ${Math.round(_surveyKm).toLocaleString()} km` : '');
        ctx.font         = '11px "Share Tech Mono", monospace';
        ctx.textAlign    = 'left';
        ctx.textBaseline = 'alphabetic';
        const tw = ctx.measureText(label).width;
        const lx = Math.min(x + 14, _canvasW - tw - 10);
        const ly = y > 30 ? y - 14 : y + 28;
        ctx.fillStyle = 'rgba(0,0,8,0.70)';
        ctx.fillRect(lx - 4, ly - 12, tw + 8, 16);
        ctx.fillStyle = '#66fcf1';
        ctx.fillText(label, lx, ly);
    }

    function _drawFrame(elapsed) {
        if (!_ctx || !_canvasW || !_canvasH) return;

        if (!_landing) _updateLayers(performance.now());

        const ctx = _ctx;
        ctx.clearRect(0, 0, _canvasW, _canvasH);
        ctx.fillStyle = '#000008';
        ctx.fillRect(0, 0, _canvasW, _canvasH);

        // The dive: the view swells about the clicked spot and fades out,
        // then the regional map opens there.
        let p = 0;
        if (_landing) {
            p = Math.min(1, (performance.now() - _landing.t0) / LAND_MS);
            const s = 1 + 5 * p * p;
            ctx.save();
            ctx.translate(_landing.x, _landing.y);
            ctx.scale(s, s);
            ctx.translate(-_landing.x, -_landing.y);
        }

        // The arrival from the orrery: the disc starts exactly where and as
        // big as the orrery drew it (its canvas is laid out differently) and
        // glides to its own place and size; the stars fade in.
        let a = 1;
        if (_arrive) {
            a = Math.min(1, (performance.now() - _arrive.t0) / ARRIVE_MS);
            if (a >= 1) _arrive = null;
        }
        if (_arrive) {
            const e  = 1 - Math.pow(1 - a, 3);
            const dc = _discCenter();
            const R  = _discRadius();
            const s  = (_arrive.r + (R - _arrive.r) * e) / R;
            const cx = _arrive.x + (dc.x - _arrive.x) * e;
            const cy = _arrive.y + (dc.y - _arrive.y) * e;
            _drawStars(elapsed, e);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(s, s);
            ctx.translate(-dc.x, -dc.y);
            _drawPlanet(dc);
            ctx.restore();
            return;
        }

        _drawStars(elapsed);
        _drawPlanet(_discCenter());

        if (_landing) {
            ctx.restore();
            ctx.fillStyle = `rgba(0,0,8,${p.toFixed(3)})`;
            ctx.fillRect(0, 0, _canvasW, _canvasH);
            if (p >= 1) {
                const at = _landing.at;
                _landing = null;
                _openRegional(at);
            }
            return;
        }

        const points = _placePoints();
        let hot = null;
        if (_hover && !_dragging) {
            let bestD = MARKER_HIT_PX;
            for (const m of points) {
                const d = Math.hypot(m.x - _hover.x, m.y - _hover.y);
                if (d <= bestD) { hot = m; bestD = d; }
            }
        }
        _drawReticle(hot);
        _drawPlaces(points, hot);
    }

    function _startLoop() {
        function tick() {
            const elapsed = _startTime > 0 ? (performance.now() - _startTime) / 1000 : 0;
            _drawFrame(elapsed);
            _animFrameId = requestAnimationFrame(tick);
        }
        _animFrameId = requestAnimationFrame(tick);
    }

    // ── DOM construction ──────────────────────────────────────────────────────

    function _buildOverlay() {
        const P = {
            bg: '#000000', border: '#45a29e55', text: '#c5c6c7', accent: '#66fcf1',
            sub: '#8a8f94', hint: '#55686b', badge: '#45a29e', badgeBorder: '#45a29e55',
        };

        _overlay = document.createElement('div');
        _overlay.id = 'approach-viewer-overlay';
        Object.assign(_overlay.style, {
            position: 'fixed', inset: '0', zIndex: '9200',
            background: P.bg,
            display: 'flex', flexDirection: 'column',
            fontFamily: '"Share Tech Mono", "Courier New", monospace',
            color: P.text, userSelect: 'none',
        });

        const header = document.createElement('div');
        Object.assign(header.style, {
            display: 'flex', alignItems: 'center', gap: '14px',
            padding: '8px 18px', flexShrink: '0',
            borderBottom: `1px solid ${P.border}`,
        });

        // Breadcrumb trail: Sector › Subsector › System › World (2026-12-04).
        let title;
        if (window.SystemViewer && SystemViewer.breadcrumb) {
            title = SystemViewer.breadcrumb(_hexId, 'world', { worldName: _worldLabel() });
        } else {
            title = document.createElement('span');
            Object.assign(title.style, { color: P.accent, fontSize: '15px', fontWeight: 'bold' });
            title.textContent = `APPROACH  ${_hexId}`;
        }

        const nameLabel = document.createElement('span');
        Object.assign(nameLabel.style, { fontSize: '12px', color: P.sub });
        nameLabel.textContent = _world.type || '';

        const uwpLabel = document.createElement('span');
        Object.assign(uwpLabel.style, { fontSize: '11px', color: P.hint });
        uwpLabel.textContent = _world.uwp || '';

        const hint = document.createElement('span');
        Object.assign(hint.style, {
            fontSize: '11px', color: P.hint, marginLeft: 'auto', marginRight: '12px',
        });
        hint.textContent = 'Drag to orbit  ·  Scroll to zoom  ·  Click to land  ·  ESC to return';

        // Show places (Sean, 2026-12-06, as on the world image): on every time
        // the globe opens, never saved; unticked hides every marker. The
        // outline and readout stay: they show where a click will land.
        const placesLabel = document.createElement('label');
        Object.assign(placesLabel.style, {
            fontSize: '11px', color: P.sub, display: 'flex', alignItems: 'center',
            gap: '5px', cursor: 'pointer', marginLeft: 'auto',
        });
        _placesBox = document.createElement('input');
        _placesBox.type    = 'checkbox';
        _placesBox.checked = _showPlaces;
        placesLabel.title = 'Show this world\'s places on the globe';
        placesLabel.append(_placesBox, document.createTextNode('Places'));

        // Show GM-only places: off every time the globe opens, never saved.
        // Greyed out (and keeping its tick) while places are hidden.
        const gmLabel = document.createElement('label');
        Object.assign(gmLabel.style, {
            fontSize: '11px', color: P.sub, display: 'flex', alignItems: 'center',
            gap: '5px', cursor: 'pointer',
        });
        _gmBox = document.createElement('input');
        _gmBox.type    = 'checkbox';
        _gmBox.checked = _showGm;
        _gmBox.addEventListener('change', () => { _showGm = _gmBox.checked; _gmBox.blur(); });
        gmLabel.title = 'Show places marked GM-only';
        gmLabel.append(_gmBox, document.createTextNode('GM-only places'));
        hint.style.marginLeft = '12px';

        const syncGm = () => {
            _gmBox.disabled        = !_showPlaces;
            gmLabel.style.opacity  = _showPlaces ? '1' : '0.4';
            gmLabel.style.cursor   = _showPlaces ? 'pointer' : 'default';
        };
        _placesBox.addEventListener('change', () => {
            _showPlaces = _placesBox.checked;
            _placesBox.blur();
            syncGm();
        });
        syncGm();

        const closeBtn = document.createElement('button');
        closeBtn.textContent = '✕';
        Object.assign(closeBtn.style, {
            background: 'transparent', border: `1px solid ${P.badge}`,
            color: P.accent, padding: '3px 10px', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '13px',
        });
        closeBtn.addEventListener('click', close);

        // One line each (2026-12-06): in a narrow window the UWP, the GM box
        // and the hint used to wrap into columns and make the header tall.
        // Only the hint gives way, cut short with "…" (full text on hover).
        for (const el of [title, nameLabel, uwpLabel, placesLabel, gmLabel, closeBtn]) {
            Object.assign(el.style, { whiteSpace: 'nowrap', flexShrink: '0' });
        }
        Object.assign(hint.style, { whiteSpace: 'nowrap', overflow: 'hidden',
                                    textOverflow: 'ellipsis', minWidth: '0', flex: '1 1 0',
                                    textAlign: 'right' });
        hint.title = hint.textContent;
        // Very narrow windows: a second line rather than running off the edge.
        Object.assign(header.style, { flexWrap: 'wrap', rowGap: '6px' });

        header.append(title, nameLabel, uwpLabel, placesLabel, gmLabel, hint, closeBtn);
        _overlay.appendChild(header);

        _canvas = document.createElement('canvas');
        Object.assign(_canvas.style, { display: 'block', cursor: 'grab' });
        _overlay.appendChild(_canvas);

        document.body.appendChild(_overlay);

        const headerH = header.getBoundingClientRect().height || 44;
        _canvasW = window.innerWidth;
        _canvasH = window.innerHeight - headerH;

        _dpr = window.devicePixelRatio || 1;
        _canvas.width  = Math.round(_canvasW * _dpr);
        _canvas.height = Math.round(_canvasH * _dpr);
        _canvas.style.width  = _canvasW + 'px';
        _canvas.style.height = _canvasH + 'px';
        _ctx = _canvas.getContext('2d');
        _ctx.scale(_dpr, _dpr);

        _canvas.addEventListener('mousedown', _onMouseDown);
        _canvas.addEventListener('mousemove', _onCanvasMouseMove);
        _canvas.addEventListener('mouseleave', () => { _hover = null; });
        _canvas.addEventListener('wheel',     _onWheel, { passive: false });
        window.addEventListener('mousemove',  _onWindowMouseMove);
        window.addEventListener('mouseup',    _onWindowMouseUp);
    }

    // ── Input ─────────────────────────────────────────────────────────────────

    function _canvasPoint(e) {
        const rect = _canvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    // A press starts a drag, but nothing turns until the mouse has moved past
    // CLICK_SLOP_PX: a press and release inside that is a click on the ground.
    function _onMouseDown(e) {
        if (e.button !== 0 || _landing) return;
        _arrive   = null;
        _dragging = true;
        _pressAt  = { x: e.clientX, y: e.clientY, moved: false };
        _dragLast = { x: e.clientX, y: e.clientY };
    }

    function _onCanvasMouseMove(e) {
        _hover = _canvasPoint(e);
    }

    // Dragging turns the globe under the mouse: one disc radius of movement
    // is one radian, so the ground at the centre follows the cursor. Up and
    // down tilt it, as far as either pole.
    function _onWindowMouseMove(e) {
        if (!_dragging) return;
        if (!_pressAt.moved) {
            if (Math.hypot(e.clientX - _pressAt.x, e.clientY - _pressAt.y) <= CLICK_SLOP_PX) return;
            _pressAt.moved = true;
            if (_canvas) _canvas.style.cursor = 'grabbing';
        }
        const dx = e.clientX - _dragLast.x;
        const dy = e.clientY - _dragLast.y;
        const r  = _discRadius();
        _viewLon = _wrapAz(_viewLon - dx / r);
        _viewLat = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, _viewLat + dy / r));
        _dragLast = { x: e.clientX, y: e.clientY };
    }

    function _onWindowMouseUp(e) {
        if (!_dragging) return;
        _dragging = false;
        const press = _pressAt;
        const click = press && !press.moved;
        _pressAt = null;
        if (_canvas) _canvas.style.cursor = 'grab';
        if (click && _canvas && e && e.target === _canvas) {
            // Land where the button went down: that is where the user aimed.
            // On a place marker, land on the place itself.
            const pt   = _canvasPoint({ clientX: press.x, clientY: press.y });
            const mark = _markerAt(pt.x, pt.y);
            if (mark) {
                _landing = { t0: performance.now(), x: mark.x, y: mark.y,
                             at: { lat: +mark.place.lat, lon: +mark.place.lon } };
                return;
            }
            const at = _latLonAt(pt.x, pt.y);
            if (at) _landing = { t0: performance.now(), x: pt.x, y: pt.y, at };
        }
    }

    // Scrolling in stops once the disc fills the screen; it no longer opens
    // the regional map by itself (Sean, 2026-12-05) — a click does.
    function _onWheel(e) {
        e.preventDefault();
        e.stopPropagation();
        if (_landing) return;
        _arrive = null;
        const direction = e.deltaY < 0 ? 1 : -1;

        if (direction > 0) {
            const maxZoom = MAX_DISC_FRAC / BASE_DISC;
            _approachZoom = Math.min(maxZoom, _approachZoom * ZOOM_FACTOR);
        } else {
            _approachZoom /= ZOOM_FACTOR;
            if (_approachZoom < 1.0) close();
        }
    }

    // The lat/lon (degrees) of the ground under the screen centre.
    function facingLatLon() {
        if (!_overlay || !_canvasH) return null;
        return _latLonAt(_canvasW / 2, _canvasH / 2);
    }

    function _worldLabel() {
        return ((_world && _world.name) || '').trim() || (_world && _world.type) || 'World';
    }

    // The regional map opened from this globe, as TerrainPanel.open returns it.
    let _regional = null;

    function _openRegional(at) {
        if (!window.TerrainPanel) return;
        if (!at) at = facingLatLon();
        if (!at) return;
        const wd   = Object.assign({}, _worldData, { name: _placeName });
        const title = _worldLabel() + '  ·  ' + _hexId;
        const crumbs = (window.SystemViewer && SystemViewer.breadcrumb)
            ? SystemViewer.breadcrumb(_hexId, 'surface', { worldName: _worldLabel() }) : null;
        // `gm` carries the GM-only box over, so a GM-only place landed on
        // from its marker is shown on the map it opens.
        _regional = TerrainPanel.open(wd, _seed, title, _hexId, { at, crumbs, gm: _showGm }) || null;
    }

    // Closes the regional map opened from this globe, leaving the globe up.
    function closeRegional() {
        if (_regional && _regional.close) _regional.close();
        _regional = null;
    }

    document.addEventListener('keydown', e => {
        // The regional map opens on top of the globe and handles its own
        // dialogs; one Escape there must not also close the globe beneath.
        if (e.key === 'Escape' && isOpen() &&
            !(window.TerrainPanel && TerrainPanel.isOpen && TerrainPanel.isOpen())) close();
    });

    // ── Public API ─────────────────────────────────────────────────────────────

    function isOpen() { return _overlay !== null; }

    function _resetView() {
        _approachZoom = 1.0;
        _viewLon      = 0;
        _viewLat      = 0;
        _preview      = null;
        _base         = null;
        _job          = null;
        _viewKey      = '';
        _changedAt    = 0;
        _hover        = null;
        _landing      = null;
        _arrive       = null;
        _pressAt      = null;
        _dragging     = false;
        _dragLast     = null;
    }

    // `seedFallback` is the positional suffix the exporters use for an unnamed
    // body (`w<wi>` / `w<wi>-m<mi>`), so the globe matches its exported image.
    // `from` ({ x, y, r }, page CSS px) is where the orrery drew the world:
    // the disc starts there and glides to its own place and size.
    function open({ world, sys, hexId, seedFallback, from }) {
        if (isOpen()) close();

        _world        = world;
        _sys          = sys;
        _hexId        = hexId;
        _worldData    = _worldDataFromNormalised(world, hexId);
        _seed         = PlanetRenderer.imageSeed(hexId, world, seedFallback);
        _resetView();
        _showGm       = false;
        _showPlaces   = true;
        _placeName    = _placeOwnerName(world, hexId);
        _surveyKm     = 0;
        _radiusKm     = 0;
        try {
            // Only the sizes are wanted; sheetSetup also builds the field
            // context, which the regional map rebuilds for itself.
            const ms = (typeof masterSeed !== 'undefined') ? masterSeed : 'default';
            const S  = TerrainFrame.sheetSetup(_worldData, _seed, ms);
            _surveyKm = S.widthKm;
            _radiusKm = S.planetRadiusKm;
        } catch (e) { /* no outline without the terrain modules */ }

        _stars = _buildStarField(mulberry32(hashString(hexId + '-av-stars')));

        _buildOverlay();
        if (from && from.r > 0 && Number.isFinite(from.x) && Number.isFinite(from.y)) {
            const cr = _canvas.getBoundingClientRect();
            _arrive = { t0: performance.now(), x: from.x - cr.left, y: from.y - cr.top, r: from.r };
        }
        _startTime = performance.now();
        _startLoop();
    }

    function close() {
        closeRegional();
        if (!_overlay) return;
        cancelAnimationFrame(_animFrameId);
        window.removeEventListener('mousemove', _onWindowMouseMove);
        window.removeEventListener('mouseup',   _onWindowMouseUp);
        _overlay.remove();
        _overlay      = null;
        _canvas       = null;
        _ctx          = null;
        _world        = null;
        _sys          = null;
        _hexId        = null;
        _worldData    = null;
        _seed         = null;
        _stars        = [];
        _gmBox        = null;
        _showGm       = false;
        _placesBox    = null;
        _showPlaces   = true;
        _placeName    = '';
        _startTime    = 0;
        _animFrameId  = null;
        _resetView();
    }

    // Read-only snapshot for utilities/approach_viewer_check.js.
    function debugState() {
        return { zoom: _approachZoom, lat: _viewLat, lon: _viewLon, landing: !!_landing,
                 arriving: !!_arrive,
                 discR: _discRadius(), canvasW: _canvasW, canvasH: _canvasH,
                 previewScale: _preview ? _preview.scale : 0, previewMs: _previewMs,
                 sharpScale: _base ? _base.scale : 0, fullScale: _fullScale(),
                 lightDir: _preview ? _preview.view.lightDir : null, eyeLight: EYE_LIGHT,
                 jobRows: _job ? _job.rowsDone + '/' + _job.h : null,
                 showGm: _showGm, showPlaces: _showPlaces,
                 gmDisabled: _gmBox ? _gmBox.disabled : null, surveyKm: _surveyKm, radiusKm: _radiusKm,
                 cursor: _canvas ? _canvas.style.cursor : null,
                 markers: _overlay ? _placePoints().map(m => ({ id: m.place.id, x: m.x, y: m.y,
                                                               nz: m.nz })) : [] };
    }

    return { open, close, closeRegional, isOpen, facingLatLon, debugState,
             renderOpeningDisc, renderEvenDisc, drawDiscOverlays,
             latLonAt: (x, y) => _latLonAt(x, y), screenOf: (la, lo) => _screenOf(la, lo) };

})();

window.ApproachViewer = ApproachViewer;
