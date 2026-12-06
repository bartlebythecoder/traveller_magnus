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
// Exposes window.ApproachViewer  { open, close, isOpen, handleWheel, ... }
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
    let _startTime   = 0;
    let _animFrameId = null;

    // ── World data extraction ─────────────────────────────────────────────────

    // ExportCore.rendererData is the one adapter shared with the world images,
    // the System Sheet and the regional sheets, so all four draw the same
    // planet (§0.0.B). The local fallback only runs if export_core is absent.
    function _worldDataFromNormalised(world) {
        if (window.ExportCore && typeof ExportCore.rendererData === 'function') {
            return ExportCore.rendererData(world);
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

    // A screen-space direction (x right, y down, z toward the viewer) in
    // world space for the current view: the same rotation renderApproachView
    // applies to each sphere point.
    function _eyeToWorld(e) {
        const cLA = Math.cos(_viewLat), sLA = Math.sin(_viewLat);
        const cLO = Math.cos(_viewLon), sLO = Math.sin(_viewLon);
        const mX = e[2] * cLA + e[1] * sLA;
        const wy = -e[1] * cLA + e[2] * sLA;
        return [mX * cLO - e[0] * sLO, wy, e[0] * cLO + mX * sLO];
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

    function _drawStars(elapsed) {
        const ctx = _ctx;
        ctx.fillStyle = '#ffffff';
        for (const s of _stars) {
            const sx = s.x * _canvasW * 0.5 + _canvasW * 0.5;
            const sy = s.y * _canvasH * 0.5 + _canvasH * 0.5;
            const tw = 0.7 + 0.3 * Math.sin(s.freq * elapsed + s.phase);
            ctx.globalAlpha = s.baseAlpha * tw;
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

        // Atmosphere limb ring
        const limb = ctx.createRadialGradient(dc.x, dc.y, r * 0.85, dc.x, dc.y, r * 1.18);
        limb.addColorStop(0,   'rgba(0,0,0,0)');
        limb.addColorStop(0.4, 'rgba(100,160,255,0.30)');
        limb.addColorStop(1,   'rgba(0,0,0,0)');
        ctx.fillStyle = limb;
        ctx.beginPath();
        ctx.arc(dc.x, dc.y, r * 1.18, 0, Math.PI * 2);
        ctx.fill();

        // Terminator — consistent with the top-left light the renderer bakes in
        const tOX = r * 0.18;
        const tOY = r * 0.10;
        const term = ctx.createRadialGradient(
            dc.x - tOX, dc.y - tOY, r * 0.50,
            dc.x - tOX, dc.y - tOY, r * 1.08
        );
        term.addColorStop(0, 'rgba(0,0,0,0)');
        term.addColorStop(1, 'rgba(0,0,0,0.58)');
        ctx.save();
        ctx.beginPath();
        ctx.arc(dc.x, dc.y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = term;
        ctx.fillRect(dc.x - r * 1.2, dc.y - r * 1.2, r * 2.4, r * 2.4);
        ctx.restore();
    }

    // A crosshair and the lat/lon under the cursor: the spot a click lands on.
    function _drawReticle() {
        if (!_hover || _dragging || _landing) return;
        const at = _latLonAt(_hover.x, _hover.y);
        _canvas.style.cursor = at ? 'crosshair' : 'grab';
        if (!at) return;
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
        const label = `${Math.abs(at.lat).toFixed(1)}°${at.lat >= 0 ? 'N' : 'S'}  ` +
                      `${Math.abs(at.lon).toFixed(1)}°${at.lon >= 0 ? 'E' : 'W'}`;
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

        _drawReticle();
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

        const closeBtn = document.createElement('button');
        closeBtn.textContent = '✕';
        Object.assign(closeBtn.style, {
            background: 'transparent', border: `1px solid ${P.badge}`,
            color: P.accent, padding: '3px 10px', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '13px',
        });
        closeBtn.addEventListener('click', close);

        header.append(title, nameLabel, uwpLabel, hint, closeBtn);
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
            const pt = _canvasPoint({ clientX: press.x, clientY: press.y });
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
        const wd   = Object.assign({}, _worldData, { name: _world.name || '' });
        const title = _worldLabel() + '  ·  ' + _hexId;
        const crumbs = (window.SystemViewer && SystemViewer.breadcrumb)
            ? SystemViewer.breadcrumb(_hexId, 'surface', { worldName: _worldLabel() }) : null;
        _regional = TerrainPanel.open(wd, _seed, title, _hexId, { at, crumbs }) || null;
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

    function handleWheel(direction) { if (direction < 0 && _approachZoom <= 1.0) close(); }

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
        _pressAt      = null;
        _dragging     = false;
        _dragLast     = null;
    }

    // `seedFallback` is the positional suffix the exporters use for an unnamed
    // body (`w<wi>` / `w<wi>-m<mi>`), so the globe matches its exported image.
    function open({ world, sys, hexId, seedFallback }) {
        if (isOpen()) close();

        _world        = world;
        _sys          = sys;
        _hexId        = hexId;
        _worldData    = _worldDataFromNormalised(world);
        _seed         = PlanetRenderer.imageSeed(hexId, world, seedFallback);
        _resetView();

        _stars = _buildStarField(mulberry32(hashString(hexId + '-av-stars')));

        _buildOverlay();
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
        _startTime    = 0;
        _animFrameId  = null;
        _resetView();
    }

    // Read-only snapshot for utilities/approach_viewer_check.js.
    function debugState() {
        return { zoom: _approachZoom, lat: _viewLat, lon: _viewLon, landing: !!_landing,
                 discR: _discRadius(), canvasW: _canvasW, canvasH: _canvasH,
                 previewScale: _preview ? _preview.scale : 0, previewMs: _previewMs,
                 sharpScale: _base ? _base.scale : 0, fullScale: _fullScale(),
                 lightDir: _preview ? _preview.view.lightDir : null, eyeLight: EYE_LIGHT,
                 jobRows: _job ? _job.rowsDone + '/' + _job.h : null };
    }

    return { open, close, closeRegional, isOpen, handleWheel, facingLatLon, debugState,
             latLonAt: (x, y) => _latLonAt(x, y) };

})();

window.ApproachViewer = ApproachViewer;
