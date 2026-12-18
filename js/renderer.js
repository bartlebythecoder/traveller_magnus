// =============================================================================
// RENDERER.JS - Canvas & Rendering Logic
// =============================================================================

let canvas;
let ctx;

// -----------------------------------------------------------------------------
// Player-map disclosure (Release 2, WP6)
// -----------------------------------------------------------------------------
// The subsector map is produced by captureSubsector() calling this same draw(),
// so without a gate here a players' export ships a picture of every UWP, trade
// code and starport class in the subsector — the one leak no text filter can
// touch, because it is pixels. See manifest 5.2.1 and fog_of_war_field_tags
// §9.3a, which specifies exactly what the map may show at each level:
//
//   (0) nothing        (a) star dot, travel-zone ring, allegiance colour
//   (c) + gas giant    (d) + system name
//   (g) + UWP, trade codes, starport class, naval/scout bases
//
// `_mapDisclosure` is null for every normal call, so the on-screen map and the
// referee export are completely unaffected — every gate short-circuits to true.
let _mapDisclosure = null;   // (hexId) => level string, or null for GM
let _jumpEdgeNames = null;   // Jump Map only: world names drawn after the clip (see draw())
let _jumpMapHook   = null;   // optional off-screen Jump Map render hook (null during normal draws)

function setMapDisclosure(fn) { _mapDisclosure = (typeof fn === 'function') ? fn : null; }
function setJumpMapHook(hook) { _jumpMapHook   = hook || null; }

// The CSS-pixel size of the view draw() is rendering, used to cull hexes and
// names outside it. The live map is the window. An off-screen capture
// (captureSubsector) is its own canvas, drawn at dpr 1, so its pixel size is
// its view: culling it by the window dropped worlds, routes and names from
// exported subsector maps whenever the window was smaller than the capture
// (a small window, or browser zoom above 100%). The Jump Map passes its own.
function _drawViewSize() {
    const offscreen = canvas && canvas.id !== 'map-canvas';
    return {
        w: (_jumpMapHook && _jumpMapHook.viewW) ? _jumpMapHook.viewW
         : offscreen ? canvas.width  : window.innerWidth,
        h: (_jumpMapHook && _jumpMapHook.viewH) ? _jumpMapHook.viewH
         : offscreen ? canvas.height : window.innerHeight,
    };
}

function _mapLevel(hexId) {
    return _mapDisclosure ? _mapDisclosure(hexId) : null;
}

// True on the GM path; otherwise only when the hex's level permits `required`.
function _mapShow(hexId, required) {
    if (!_mapDisclosure) return true;
    const lv = _mapDisclosure(hexId);
    return !!(window.DisclosureModel && window.DisclosureModel.atLeast(lv, required));
}

// -----------------------------------------------------------------------------
// Initialization Helper (Lazy Loading)
// -----------------------------------------------------------------------------
function initCanvas() {
    if (!canvas) {
        canvas = document.getElementById('map-canvas');
    }
    // Check if we need the context, regardless of when the canvas was found
    if (canvas && !ctx) {
        ctx = canvas.getContext('2d');
    }
    return canvas && ctx;
}
// -----------------------------------------------------------------------------
// Rendering Functions
// -----------------------------------------------------------------------------

function resize() {
    if (!initCanvas()) return;

    // Use the global width/height if they exist, otherwise window defaults
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;

    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Trigger initial draw after resize
    draw();
}

function getHexPath(x, y, size) {
    const path = new Path2D();
    for (let i = 0; i < 6; i++) {
        // Flat-topped hexagons start at 0 degrees instead of 30
        const angle_deg = 60 * i;
        const angle_rad = (Math.PI / 180) * angle_deg;
        const px = x + size * Math.cos(angle_rad);
        const py = y + size * Math.sin(angle_rad);
        if (i === 0) {
            path.moveTo(px, py);
        } else {
            path.lineTo(px, py);
        }
    }
    path.closePath();
    return path;
}

// ============================================================================
// MAP SYMBOLS — shared by draw() and the map legend (js/map_legend.js)
// Lifted out of draw() unchanged for v0.18.3 so the legend draws its swatches
// with the map's own code and can never drift from it. Each takes the context
// to draw on; `zoom` is the map zoom (the legend passes 1). Proved
// pixel-identical by utilities/map_symbols_pixels.js — rerun it after any change.
// ============================================================================

// Amber/Red travel zone halo around a world dot.
function drawTravelZoneHalo(ctx, cx, cy, dotRadius, zoneColor, zoom) {
    ctx.save();
    ctx.beginPath();
    // Slightly larger than the world dot
    const haloRadius = dotRadius + 5;
    ctx.arc(cx, cy, haloRadius, 0, 2 * Math.PI);

    // Faint fill (0.2 opacity)
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = zoneColor;
    ctx.fill();

    // Solid stroke (2-3px)
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = zoneColor;
    ctx.lineWidth = 2.5 / zoom;
    ctx.stroke();

    ctx.closePath();
    ctx.restore();
}

// A world icon in a filter rule's style. `colors` is the stacked rule colours
// (or null), `baseColor` the default world colour, `primary` the first colour.
// An unknown style draws nothing, as draw() always did.
function drawWorldIcon(ctx, cx, cy, dotRadius, iconStyle, colors, baseColor, primary, zoom) {
    if (iconStyle === 'Asteroid Belt') {
        const aPositions = [
            { dx: -8, dy: -2 }, { dx: 0, dy: -5 }, { dx: 8, dy: -2 },
            { dx: -5, dy: 5 }, { dx: 5, dy: 4 }
        ];
        aPositions.forEach((p, index) => {
            ctx.beginPath();
            ctx.arc(cx + p.dx, cy + p.dy, 2.5, 0, 2 * Math.PI);
            
            // Magic Multi-Color Cycling
            let rockColor = primary;
            if (colors && colors.length > 0) {
                rockColor = colors[index % colors.length]; 
            }
            
            ctx.fillStyle = rockColor;
            ctx.fill();
            ctx.closePath();
        });
    } else if (iconStyle === 'Rounded Rectangle') {
        // Geometry fix: Calculate dimensions so the furthest corners fit exactly
        // within the dotRadius circle that defines the Ring boundary.
        const rectWidth = dotRadius * 1.6;
        const rectHeight = dotRadius * 1.0;
        const rx = cx - rectWidth / 2;
        const ry = cy - rectHeight / 2;
        const cornerRadius = dotRadius * 0.3; // Proportionally adjusted

        ctx.save();
        ctx.beginPath();
        // Use modern roundRect if available, fallback to standard rect
        if (ctx.roundRect) {
            ctx.roundRect(rx, ry, rectWidth, rectHeight, cornerRadius);
        } else {
            ctx.rect(rx, ry, rectWidth, rectHeight);
        }
        ctx.clip(); // Mask the drawing area to the rounded shape

        if (colors && colors.length > 0) {
            const stripeWidth = rectWidth / colors.length;
            for (let i = 0; i < colors.length; i++) {
                ctx.fillStyle = colors[i];
                ctx.fillRect(rx + (i * stripeWidth), ry, stripeWidth + 1, rectHeight); // +1 prevents rendering gaps
            }
        } else {
            ctx.fillStyle = baseColor;
            ctx.fillRect(rx, ry, rectWidth, rectHeight);
        }
        ctx.restore();
    } else if (iconStyle === 'Square') {
        // Geometry: Side length = dotRadius * 1.414 (sqrt 2) to fit corners exactly inside the ring
        const side = dotRadius * 1.414;
        const rx = cx - side / 2;
        const ry = cy - side / 2;

        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, side, side);
        ctx.clip(); // Mask for stripes

        if (colors && colors.length > 0) {
            const stripeWidth = side / colors.length;
            for (let i = 0; i < colors.length; i++) {
                ctx.fillStyle = colors[i];
                ctx.fillRect(rx + (i * stripeWidth), ry, stripeWidth + 1, side);
            }
        } else {
            ctx.fillStyle = baseColor;
            ctx.fillRect(rx, ry, side, side);
        }
        ctx.restore();
    } else if (iconStyle === 'Diamond') {
        // Geometry: Four points touching the exact edge of the dotRadius ring
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy - dotRadius); // Top
        ctx.lineTo(cx + dotRadius, cy); // Right
        ctx.lineTo(cx, cy + dotRadius); // Bottom
        ctx.lineTo(cx - dotRadius, cy); // Left
        ctx.closePath();
        ctx.clip(); // Mask for stripes

        if (colors && colors.length > 0) {
            const bboxWidth = dotRadius * 2;
            const rx = cx - dotRadius;
            const ry = cy - dotRadius;
            const stripeWidth = bboxWidth / colors.length;
            for (let i = 0; i < colors.length; i++) {
                ctx.fillStyle = colors[i];
                ctx.fillRect(rx + (i * stripeWidth), ry, stripeWidth + 1, bboxWidth);
            }
        } else {
            ctx.fillStyle = baseColor;
            ctx.fill();
        }
        ctx.restore();
    } else if (iconStyle === 'Octagon') {
        // 8-point regular polygon inscribed in dotRadius
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI / 4) * i - Math.PI / 8;
            const px = cx + dotRadius * Math.cos(angle);
            const py = cy + dotRadius * Math.sin(angle);
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.clip();

        if (colors && colors.length > 0) {
            const bboxWidth = dotRadius * 2;
            const rx = cx - dotRadius;
            const ry = cy - dotRadius;
            const stripeWidth = bboxWidth / colors.length;
            for (let i = 0; i < colors.length; i++) {
                ctx.fillStyle = colors[i];
                ctx.fillRect(rx + (i * stripeWidth), ry, stripeWidth + 1, bboxWidth);
            }
        } else {
            ctx.fillStyle = baseColor;
            ctx.fill();
        }
        ctx.restore();
    } else if (iconStyle === 'Asteroid Grid') {
        // 3-4-3 Structured Hex Grid Pattern
        const gridPositions = [
            { dx: -5, dy: -4.5 }, { dx: 0, dy: -4.5 }, { dx: 5, dy: -4.5 },         // Top 3
            { dx: -7.5, dy: 0 }, { dx: -2.5, dy: 0 }, { dx: 2.5, dy: 0 }, { dx: 7.5, dy: 0 }, // Middle 4
            { dx: -5, dy: 4.5 }, { dx: 0, dy: 4.5 }, { dx: 5, dy: 4.5 }           // Bottom 3
        ];
        
        gridPositions.forEach((p, index) => {
            ctx.beginPath();
            ctx.arc(cx + p.dx, cy + p.dy, 1.8, 0, 2 * Math.PI);
            
            // Magic Multi-Color Cycling
            let dotColor = primary;
            if (colors && colors.length > 0) {
                dotColor = colors[index % colors.length]; 
            }
            
            ctx.fillStyle = dotColor;
            ctx.fill();
            ctx.closePath();
        });
    } else if (iconStyle === 'Classic') {
        if (colors && colors.length > 0) {
            const sliceAngle = (2 * Math.PI) / colors.length;
            for (let i = 0; i < colors.length; i++) {
                const startAngle = i * sliceAngle;
                const endAngle = (i + 1) * sliceAngle;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.arc(cx, cy, dotRadius, startAngle, endAngle);
                ctx.closePath();
                ctx.fillStyle = colors[i];
                ctx.fill();
            }
        } else {
            // No rules: Solid Dot
            ctx.beginPath();
            ctx.arc(cx, cy, dotRadius, 0, 2 * Math.PI);
            ctx.fillStyle = baseColor;
            ctx.fill();
            ctx.closePath();
        }
    } else if (iconStyle === 'Refined') {
        // Glow Sphere
        ctx.save();
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, dotRadius + 8);
        grad.addColorStop(0, primary);
        grad.addColorStop(0.3, primary);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, dotRadius + 8, 0, 2 * Math.PI);
        ctx.fill();
        // White core for systems
        ctx.beginPath();
        ctx.arc(cx, cy, dotRadius * 0.4, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff'; 
        ctx.fill();
        ctx.restore();
    } else if (iconStyle === 'Minimal') {
        // Crosshair
        ctx.save();
        ctx.strokeStyle = primary;
        ctx.lineWidth = 1.5 / zoom;
        ctx.beginPath();
        const l = dotRadius + 5;
        ctx.moveTo(cx - l, cy); ctx.lineTo(cx + l, cy);
        ctx.moveTo(cx, cy - l); ctx.lineTo(cx, cy + l);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, dotRadius * 0.5, 0, 2 * Math.PI);
        ctx.strokeStyle = primary;
        ctx.stroke();
        ctx.restore();
    }
}

// A filter rule's ring around a world icon.
function drawWorldRing(ctx, cx, cy, dotRadius, ringColor) {
    ctx.save();
    ctx.beginPath();

    // Align the ring's center path EXACTLY with the dot's edge.
    ctx.arc(cx, cy, dotRadius, 0, 2 * Math.PI);

    ctx.strokeStyle = ringColor;

    // NEW LOGIC: Scale thickness proportionally to the dot size, 
    // rather than forcing a fixed screen thickness with '/ zoom'.
    // This ensures the ring shrinks perfectly alongside the planet.
    ctx.lineWidth = dotRadius * 0.3;

    ctx.stroke();
    ctx.closePath();
    ctx.restore();
}

// Gas giant symbol, plain or ringed, centred on (gx, gy).
function drawGasGiantSymbol(ctx, gx, gy, color, ringed, zoom) {
    const gr = GUI_CONFIG.GAS_GIANT.RADIUS;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();

    if (ringed) {
        // Ring (ellipse drawn as scaled arc)
        ctx.save();
        ctx.translate(gx, gy);
        ctx.scale(GUI_CONFIG.GAS_GIANT.RING_SCALE_X, GUI_CONFIG.GAS_GIANT.RING_SCALE_Y);
        ctx.beginPath();
        ctx.arc(0, 0, gr + 2, 0, 2 * Math.PI);
        ctx.strokeStyle = color;
        ctx.lineWidth = GUI_CONFIG.GAS_GIANT.RING_WIDTH / zoom;
        ctx.stroke();
        ctx.restore();
    }
}

// Scout base: filled triangle centred on (tx, ty).
function drawScoutBaseSymbol(ctx, tx, ty, color) {
    const ts = GUI_CONFIG.BASE_ICONS.RADIUS;
    ctx.beginPath();
    ctx.moveTo(tx, ty - ts);
    ctx.lineTo(tx + ts, ty + ts * 0.6);
    ctx.lineTo(tx - ts, ty + ts * 0.6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
}

// Naval base: 6-point star centred on (sx, sy).
function drawNavalBaseSymbol(ctx, sx, sy, color) {
    const sr = GUI_CONFIG.BASE_ICONS.RADIUS;
    const sir = sr * 0.45;
    const pts = 6;
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
        const angle = (Math.PI / pts) * i - Math.PI / 2;
        const r = i % 2 === 0 ? sr : sir;
        const px = sx + Math.cos(angle) * r;
        const py = sy + Math.sin(angle) * r;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
}

function draw() {
    // 1. Structural Safety Check
    if (!initCanvas()) return;

    // 1b. Live-canvas DPR self-heal: if browser zoom (Ctrl+wheel / Ctrl+-) changed
    //     devicePixelRatio or viewport size without firing resize, resync the
    //     backing buffer right here. Off-screen captures (captureSubsector / JumpMap)
    //     keep their own pixel dimensions and dpr = 1.
    const isLiveCanvas = (canvas && canvas.id === 'map-canvas');
    const dpr = isLiveCanvas ? (window.devicePixelRatio || 1) : 1;
    if (isLiveCanvas) {
        const needW = Math.max(1, Math.round(window.innerWidth  * dpr));
        const needH = Math.max(1, Math.round(window.innerHeight * dpr));
        if (canvas.width !== needW || canvas.height !== needH) {
            canvas.width  = needW;
            canvas.height = needH;
        }
    }

    // 2. Clear and fill the FULL physical backing buffer in identity coordinates.
    //    Running clearRect/fillRect under ctx.scale(dpr, dpr) with canvas.width/height
    //    missed the right and bottom strips whenever browser zoom was < 100% (dpr < 1),
    //    causing previous frames to smear permanently along those edges.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 3. Fill the background color
    ctx.fillStyle = window.printMode ? '#ffffff' : '#0b0c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Restore exact DPR transform for CSS-pixel rendering (never compounds)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.save();

    // 4. Apply Camera Transformations
    // NOTE: We use width/height from the window directly for the viewport calculation
    ctx.scale(zoom, zoom);
    ctx.translate(-cameraX, -cameraY);
    if (_jumpMapHook && _jumpMapHook.clipPath) {
        ctx.clip(_jumpMapHook.clipPath);
    }
    // The Jump Map passes its own list and draws them itself, above its frame.
    _jumpEdgeNames = _jumpMapHook ? (Array.isArray(_jumpMapHook.edgeNames) ? _jumpMapHook.edgeNames : []) : null;

    // 5. Grid Styling
    ctx.strokeStyle = window.printMode ? '#cccccc' : '#1f2833';
    ctx.lineWidth = 1 / zoom;

    const size = baseHexSize;
    const widthStep = (3 / 2) * size;
    const heightStep = Math.sqrt(3) * size;

    // 6. Calculate visible bounds
    const { w: _viewW, h: _viewH } = _drawViewSize();
    const viewLeft = cameraX;
    const viewRight = cameraX + _viewW / zoom;
    const viewTop = cameraY;
    const viewBottom = cameraY + _viewH / zoom;

    const qMin = Math.floor(viewLeft / widthStep) - 2;
    const qMax = Math.ceil(viewRight / widthStep) + 2;
    const rMin = Math.floor(viewTop / heightStep) - 2;
    const rMax = Math.ceil(viewBottom / heightStep) + 2;

    // (Moved to layered pass below)

    const MAX_GLOBAL_Q = gridWidth  * 32 - 1;
    const MAX_GLOBAL_R = gridHeight * 40 - 1;

    // LOD: Computed once per frame — gates grid lines, text, and icons below zoom threshold.
    const showText = zoom >= 0.3;
    const showDots = zoom >= 0.07;

    // Build border territory fill lookup once per frame (hexId -> color, when fill is enabled)
    const visibleBorderFillMap = new Map();
    if (window.borderFillEnabled &&
        window.borderDefinitions && window.borderDefinitions.length > 0 &&
        window.hexBorderAssignments && window.hexBorderAssignments.size > 0) {
        const borderColorById = new Map();
        window.borderDefinitions
            .filter(d => d.visible !== false && d.color)
            .forEach(d => borderColorById.set(d.id, d.color));
        window.hexBorderAssignments.forEach((borderId, hexId) => {
            const color = borderColorById.get(borderId);
            if (color) visibleBorderFillMap.set(hexId, color);
        });
    }

    // Build region color lookup once per frame (hexId -> color for visible regions)
    const visibleRegionMap = new Map();
    if (window.regionDefinitions && window.regionDefinitions.length > 0) {
        const regionByName = new Map(
            window.regionDefinitions.filter(d => d.visible !== false).map(d => [d.name, d.color])
        );
        hexStates.forEach((state, hexId) => {
            if (state.cluster && state.cluster !== '----') {
                const color = regionByName.get(state.cluster);
                if (color) visibleRegionMap.set(hexId, color);
            }
        });
    }

    // =========================================================================
    // PASS 1: DRAW THE GRID & HEX BACKGROUNDS
    // =========================================================================
    ctx.beginPath();
    for (let q = Math.max(0, qMin); q <= Math.min(MAX_GLOBAL_Q, qMax); q++) {
        for (let r = Math.max(0, rMin); r <= Math.min(MAX_GLOBAL_R, rMax); r++) {
            const offset = (q & 1) ? 0.5 : 0;
            let cx = widthStep * q;
            let cy = heightStep * (r + offset);

            const hexId = getHexId(q, r);
            if (!hexId) continue;

            const stateObj = hexStates.get(hexId);

            // LOD: At low zoom, skip hexes that need neither a background fill nor a selection
            // highlight — avoids getHexPath() and all stroke calls for the vast majority of hexes.
            const isSelected = (_jumpMapHook && _jumpMapHook.hideSelection) ? false : selectedHexes.has(hexId);
            const hasBgFill = window.hexBgFillVisible !== false &&
                (visibleBorderFillMap.has(hexId) || (stateObj && (stateObj.manualBgColor || (stateObj.custom_ui && stateObj.custom_ui.bgFillColor) || visibleRegionMap.has(hexId))));
            if (!showText && !isSelected && !hasBgFill) continue;

            const path = getHexPath(cx, cy, size);

            // 0a. Border Territory Fill (when enabled in Settings)
            if (window.hexBgFillVisible !== false) {
                const fillColor = visibleBorderFillMap.get(hexId);
                if (fillColor) {
                    ctx.save();
                    ctx.globalAlpha = 0.2;
                    ctx.fillStyle = fillColor;
                    ctx.fill(path);
                    ctx.restore();
                }
            }

            // 0b. Manual Background Fill (assigned via context menu)
            if (window.hexBgFillVisible !== false && stateObj && stateObj.manualBgColor) {
                ctx.save();
                ctx.globalAlpha = 0.3;
                ctx.fillStyle = stateObj.manualBgColor;
                ctx.fill(path);
                ctx.restore();
            }

            // 0c. Region Fill (from Region Manager slot assignments)
            if (window.hexBgFillVisible !== false) {
                const regionColor = visibleRegionMap.get(hexId);
                if (regionColor) {
                    ctx.save();
                    ctx.globalAlpha = 0.3;
                    ctx.fillStyle = regionColor;
                    ctx.fill(path);
                    ctx.restore();
                }
            }

            // 0d. Filter Rule Background Fill (Political Mapping)
            if (window.hexBgFillVisible !== false && stateObj && stateObj.custom_ui && stateObj.custom_ui.bgFillColor) {
                ctx.save();
                ctx.globalAlpha = 0.3;
                ctx.fillStyle = stateObj.custom_ui.bgFillColor;
                ctx.fill(path);
                ctx.restore();
            }

            // 1. Selection Fill
            if (isSelected) {
                ctx.fillStyle = 'rgba(255, 69, 0, 0.3)';
                ctx.fill(path);
                ctx.strokeStyle = '#ff4500';
                ctx.lineWidth = 2 / zoom;
                ctx.stroke(path);
            } else if (showText) {
                // 2. Standard Grid Line — hidden below zoom threshold
                ctx.strokeStyle = '#1f2833';
                ctx.lineWidth = 1 / zoom;
                ctx.stroke(path);
            }
        }
    }

    if (_jumpMapHook && typeof _jumpMapHook.afterGrid === 'function') {
        _jumpMapHook.afterGrid(ctx);
    }

    // =========================================================================
    // LAYER 2: INTERSTELLAR ROUTES (Sean Protocol: Visibility Decoupled)
    // Filter routes drawn first (underneath); manual routes drawn on top.
    // Side-by-side offset applied at zoom >= 0.3 when routes share a segment.
    // =========================================================================
    if (window.sectorRoutes && window.sectorRoutes.length > 0) {
        if (typeof tSection === 'function') tSection("Render Sector Routes");

        ctx.save();
        ctx.lineWidth = 2 / zoom;
        const gap = 20;

        // Build definition map and per-route visibility helper
        const defs       = window.routeDefinitions || [];
        const defMap     = new Map(defs.map(d => [d.id, d]));
        const showFilter = document.getElementById('filter-route-filter')?.checked ?? true;

        function isRouteVisible(r) {
            if (r.routeId != null) {
                const def = defMap.get(r.routeId);
                if (def) return def.visible !== false;
            }
            if (r.type === 'Filter') return showFilter;
            return true; // Legacy routes without routeId always shown
        }

        // Pre-build segment usage map for side-by-side offset computation.
        // Only visible routes are included so offsets reflect what the user sees.
        const segmentUsage = new Map();
        window.sectorRoutes.forEach(r => {
            if (!isRouteVisible(r)) return;
            const key = `${r.startId}|${r.endId}`;
            if (!segmentUsage.has(key)) segmentUsage.set(key, []);
            segmentUsage.get(key).push(r);
        });

        // Corridor usage: groups routes by departure hex + angle bucket (12 buckets = 15° each).
        // Catches partial-overlap cases where two routes share a hex and direction but differ in endpoint.
        const CORRIDOR_BUCKETS = 12;
        const corridorUsage = new Map();
        window.sectorRoutes.forEach(r => {
            if (!isRouteVisible(r)) return;
            const sc = getHexCoords(r.startId);
            const ec = getHexCoords(r.endId);
            if (!sc || !ec) return;
            const sp = getHexPixel(sc.q, sc.r);
            const ep = getHexPixel(ec.q, ec.r);
            let angle = Math.atan2(ep.y - sp.y, ep.x - sp.x);
            if (angle < 0) angle += Math.PI;
            const bucket = Math.floor(angle / Math.PI * CORRIDOR_BUCKETS) % CORRIDOR_BUCKETS;
            for (const hexId of [r.startId, r.endId]) {
                const key = `${hexId}|${bucket}`;
                if (!corridorUsage.has(key)) corridorUsage.set(key, []);
                const arr = corridorUsage.get(key);
                if (!arr.includes(r)) arr.push(r);
            }
        });

        // Draw one route segment with perpendicular offset for side-by-side.
        function drawRouteSegment(route) {
            const startCoords = getHexCoords(route.startId);
            const endCoords   = getHexCoords(route.endId);
            if (!startCoords || !endCoords) return;

            const sPx  = getHexPixel(startCoords.q, startCoords.r);
            const ePx  = getHexPixel(endCoords.q,   endCoords.r);
            const dx   = ePx.x - sPx.x;
            const dy   = ePx.y - sPx.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist <= gap * 2) return;

            const ux = dx / dist;
            const uy = dy / dist;
            let ox = 0;
            let oy = 0;

            if (zoom >= 0.3) {
                let group = segmentUsage.get(`${route.startId}|${route.endId}`) || [];
                if (group.length <= 1) {
                    // Fall back to corridor group for partial-overlap detection
                    let angle = Math.atan2(dy, dx);
                    if (angle < 0) angle += Math.PI;
                    const bucket = Math.floor(angle / Math.PI * CORRIDOR_BUCKETS) % CORRIDOR_BUCKETS;
                    for (const hexId of [route.startId, route.endId]) {
                        const cGroup = corridorUsage.get(`${hexId}|${bucket}`) || [];
                        if (cGroup.length > group.length) group = cGroup;
                    }
                }
                const count = group.length;
                if (count > 1) {
                    const idx    = group.indexOf(route);
                    const offset = (idx - (count - 1) / 2) * 5;
                    ox = -uy * offset;
                    oy =  ux * offset;
                }
            }

            ctx.moveTo(sPx.x + ux * gap + ox, sPx.y + uy * gap + oy);
            ctx.lineTo(ePx.x - ux * gap + ox, ePx.y - uy * gap + oy);
        }

        // --- Filter/Auto routes first (underneath definition-based routes) ---
        if (showFilter) {
            const filterRoutes = window.sectorRoutes.filter(r => r.type === 'Filter' && isRouteVisible(r));
            if (filterRoutes.length > 0) {
                // Use definition color when available; fall back to per-route color
                const byColor = new Map();
                filterRoutes.forEach(r => {
                    const def = r.routeId != null ? defMap.get(r.routeId) : null;
                    const c = def ? def.color : (r.color || '#ffffff');
                    if (!byColor.has(c)) byColor.set(c, []);
                    byColor.get(c).push(r);
                });
                byColor.forEach((routes, color) => {
                    ctx.strokeStyle = color;
                    ctx.beginPath();
                    routes.forEach(r => drawRouteSegment(r));
                    ctx.stroke();
                });
                if (typeof writeLogLine === 'function') writeLogLine(`Rendered ${filterRoutes.length} Auto Route segment(s).`);
            }
        }

        // --- Definition-based routes on top (in definition order, color from definition) ---
        defs.forEach(def => {
            if (def.visible === false) return;
            const defRoutes = window.sectorRoutes.filter(r => r.routeId === def.id && r.type !== 'Filter');
            if (defRoutes.length === 0) return;
            ctx.strokeStyle = def.color;
            ctx.beginPath();
            defRoutes.forEach(r => drawRouteSegment(r));
            ctx.stroke();
            if (typeof writeLogLine === 'function') writeLogLine(`Rendered ${defRoutes.length} "${def.name}" route(s).`);
        });

        // --- Legacy fallback: routes with no routeId and non-Filter type ---
        const legacyRoutes = window.sectorRoutes.filter(r => r.routeId == null && r.type !== 'Filter');
        if (legacyRoutes.length > 0) {
            const typeColors = { Xboat: '#00ff00', Trade: '#ff0000', Secondary: '#ffff00' };
            const byType = new Map();
            legacyRoutes.forEach(r => {
                const t = r.type || 'unknown';
                if (!byType.has(t)) byType.set(t, []);
                byType.get(t).push(r);
            });
            byType.forEach((routes, type) => {
                ctx.strokeStyle = typeColors[type] || '#ffffff';
                ctx.beginPath();
                routes.forEach(r => drawRouteSegment(r));
                ctx.stroke();
            });
        }

        // --- "Stopped short here" markers ---------------------------------
        // A route that ran out of reachable worlds ends at an ordinary-looking
        // hex. Without a mark, "this is where I was going" and "this is as far
        // as it could get" are indistinguishable on the map — which is exactly
        // the thing the user opened the map to find out.
        //
        // Drawn as a dashed open ring in the route's own colour: dashed reads as
        // unfinished and survives any palette the user picks, where a fixed
        // warning colour would collide with their own route colours. Drawn last
        // so it sits above every route line.
        if (typeof getRouteShortfall === 'function' && zoom >= 0.25) {
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.lineWidth = 2;
            defs.forEach(def => {
                if (def.visible === false) return;
                const sf = getRouteShortfall(def.id);
                if (!sf) return;
                const coords = getHexCoords(sf.reachedId);
                if (!coords) return;
                const px = getHexPixel(coords.q, coords.r);
                ctx.strokeStyle = def.color || '#ffffff';
                ctx.beginPath();
                ctx.arc(px.x, px.y, gap * 0.85, 0, 2 * Math.PI);
                ctx.stroke();
            });
            ctx.restore();
        }

        ctx.restore();
    }

    // Alt+Drag Route Preview
    if (isAltDragging && altDragStartId) {
        const startCoords = getHexCoords(altDragStartId);
        if (startCoords) {
            const sPx = getHexPixel(startCoords.q, startCoords.r);
            const worldMouse = { x: cameraX + currentMouseX / zoom, y: cameraY + currentMouseY / zoom };

            let previewColor = 'rgba(128, 128, 128, 0.5)';
            const previewDef = (window.routeDefinitions || []).find(d => d.id === altDragRouteId);
            if (previewDef && previewDef.color) {
                const hex = previewDef.color.replace('#', '');
                const rCh = parseInt(hex.substring(0, 2), 16);
                const gCh = parseInt(hex.substring(2, 4), 16);
                const bCh = parseInt(hex.substring(4, 6), 16);
                previewColor = `rgba(${rCh}, ${gCh}, ${bCh}, 0.5)`;
            }

            ctx.save();
            ctx.strokeStyle = previewColor;
            ctx.setLineDash([10, 5]); // Dashed line for preview
            ctx.lineWidth = 2 / zoom;
            ctx.beginPath();
            ctx.moveTo(sPx.x, sPx.y);
            ctx.lineTo(worldMouse.x, worldMouse.y);
            ctx.stroke();
            ctx.restore();
        }
    }

    // =========================================================================
    // PASS 1.5: BORDER GROUPS
    // =========================================================================
    drawBorderGroups();

    // PASS 1.6: SUBSECTOR NAMES — under the worlds, so hex text stays on top when zoomed in
    if (showSubsectorNames) drawSubsectorNames(viewLeft, viewRight, viewTop, viewBottom);

    // PASS 2: DRAW WORLD CONTENT (Icons, Labels, Symbols)
    // =========================================================================
    
    // Sean Protocol: Optimization: Detect and Log Typography Pass Init once per draw cycle
    const hasTypoRules = window.activeFilterRules && window.activeFilterRules.some(r => r.isItalic || r.isUnderline);
    if (hasTypoRules && typeof writeLogLine === 'function') {
        writeLogLine("Typography Styling Bridge: Initializing Italics/Underline checks in render pass.");
    }

    // Sean Protocol: Capture Global Default Style once per frame to minimize spam
    const currentGlobalDefaultColor = (typeof window.captureGlobalDefaults === 'function') ?
        window.captureGlobalDefaults() : '#ffffff';

    for (let q = Math.max(0, qMin); q <= Math.min(MAX_GLOBAL_Q, qMax); q++) {
        for (let r = Math.max(0, rMin); r <= Math.min(MAX_GLOBAL_R, rMax); r++) {
            const offset = (q & 1) ? 0.5 : 0;
            let cx = widthStep * q;
            let cy = heightStep * (r + offset);

            const hexId = getHexId(q, r);
            if (!hexId) continue;
            if (!showDots) continue;
            // Jump Map: only the cluster's worlds. A world just outside it
            // otherwise left a clipped sliver of its name inside the edge.
            if (_jumpMapHook && _jumpMapHook.clusterHexes && !_jumpMapHook.clusterHexes.has(hexId)) continue;

            const isSelected = (_jumpMapHook && _jumpMapHook.hideSelection) ? false : selectedHexes.has(hexId);
            let stateObj = hexStates.get(hexId);
            if (typeof stateObj === 'string') {
                stateObj = { type: stateObj };
                hexStates.set(hexId, stateObj);
            }
            const stateType = stateObj ? stateObj.type : 'BLANK';
            // Shift+F bypasses the filter for viewing only — the flag itself is
            // left alone so everything that reads it (route generation, the
            // Route Manager's match count) keeps seeing the real filter.
            const isHidden = window.filterSuspended
                ? false
                : (stateObj ? stateObj.isHiddenByFilter : false);

            if (stateType === 'SYSTEM_PRESENT' && !isHidden) {
                const data = stateObj.rttData || stateObj.t5Data || stateObj.mgt2eData || stateObj.ctData;

                // Sean Protocol: Check if this "System Present" hex actually has no planets
                // and skip if the filter is active.
                // RTT: sets isStellarOnly on rttData when no bodies are generated.
                // AoW: hide if no mainworld was elected; gas-giant-only systems render as a blank dot.
                // Level (0): this system is not disclosed to players at all.
                // Nothing is drawn — no dot, no ring, no label. WP6.
                if (_mapDisclosure && _mapLevel(hexId) === '0') continue;

                if (hideNoPlanetSystems) {
                    const aowStellarOnly = stateObj.aowSystem &&
                        !stateObj.aowSystem.mainworld;
                    if ((data && data.isStellarOnly) || aowStellarOnly) continue;
                }

                if (!devView) {
                    // =============================================
                    // PRESENTATION VIEW
                    // =============================================
                    const baseWorldRadius = 10;
                    const minWorldRadius = 1.5 / zoom;
                    const dotRadius = Math.max(minWorldRadius, baseWorldRadius);

                    // --- Travel Zone Halo (Amber/Red) ---
                    if (showText && data && data.travelZone && data.travelZone !== 'Green' && data.travelZone !== 'G') {
                        const zoneColor = data.travelZone === 'Red' ? '#FF0000' : '#FFBF00';
                        drawTravelZoneHalo(ctx, cx, cy, dotRadius, zoneColor, zoom);
                    }

                    const pTextColor = isSelected ? '#ffb399' : (window.printMode ? '#000000' : '#ffffff');
                    const pFontSmall = 10;  // world-space px (coordinate, UWP)
                    const pFontName = 12;  // world-space px (system name)
                    const pFontPort = 18;  // world-space px (starport letter)

                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'top';
                    ctx.fillStyle = pTextColor;

                    // 1. Hex coordinate — top of hex
                    if (showText) {
                        ctx.font = `${pFontSmall}px 'Inter', sans-serif`;
                        ctx.fillText(hexId, cx, cy - (size * 0.75));
                    }

                    if (data) {
                        // 2. Starport letter — above world dot
                        if (showText && data.starport && _mapShow(hexId, 'g')) {
                            ctx.font = `bold ${pFontPort}px 'Inter', sans-serif`;
                            ctx.fillStyle = pTextColor;
                            ctx.textBaseline = 'bottom';
                            ctx.fillText(data.starport, cx, cy - dotRadius - 2);
                            ctx.textBaseline = 'top';
                        }                        
                        
                        // 3. World dot (or asteroid cluster) with Custom UI Support
                        const custom = stateObj.custom_ui || {};
                        const colors = custom.appliedColors && custom.appliedColors.length > 0 ? custom.appliedColors : null;
                        
                        // Sean Protocol: Dynamically use the captured Global Default as baseline dot color
                        const baseColor = isSelected ? '#ffb399' : currentGlobalDefaultColor;
                        const primary = colors ? colors[0] : baseColor;
                        const iconStyle = custom.iconStyle || 'Classic';

                        if (!showText) {
                            // LOD: Simple dot using filter color — skip complex icon rendering.
                            ctx.beginPath();
                            ctx.arc(cx, cy, dotRadius, 0, 2 * Math.PI);
                            ctx.fillStyle = primary;
                            ctx.fill();
                            ctx.closePath();
                        } else {
                            drawWorldIcon(ctx, cx, cy, dotRadius, iconStyle, colors, baseColor, primary, zoom);
                        }

                        // --- Draw the Ring (Applies to any shape) ---
                        if (showText && custom.ringColor) {
                            drawWorldRing(ctx, cx, cy, dotRadius, custom.ringColor);
                        }

                        // 4. UWP string — just below dot. (g), WP6.
                        if (showText && data.uwp && _mapShow(hexId, 'g')) {
                            ctx.font = `${pFontSmall}px 'Inter', sans-serif`;
                            ctx.fillStyle = pTextColor;
                            ctx.textBaseline = 'top';
                            const displayUwp4 = (window.rttShowIndustry && stateObj.rttData && data.industry != null)
                                ? data.uwp.slice(0, -1) + data.industry
                                : data.uwp;
                            ctx.fillText(displayUwp4, cx, cy + dotRadius + 3);
                        }

                        // 5. System name — bottom of hex (Sean Protocol: Typography Suite)
                        // (d), WP6 — a named dot tells a player the system has
                        // been surveyed, which is exactly what (d) grants.
                        if (data.name && _mapShow(hexId, 'd')) {
                            const custom = stateObj.custom_ui || {};
                            let displayName = data.name;

                            if (custom.textCase === 'ALL CAPS') {
                                displayName = data.name.toUpperCase();
                            } else if (custom.textCase === 'lowercase') {
                                displayName = data.name.toLowerCase();
                            }

                            // Sean Protocol: Apply Italics
                            const fontStyle = custom.isItalic ? "italic " : "";
                            ctx.font = `${fontStyle}${pFontName}px 'Inter', sans-serif`;
                            ctx.fillStyle = pTextColor;
                            ctx.textBaseline = 'bottom';
                            
                            const textY = cy + (size * 0.75);
                            // Jump Map: a long name on the cluster's edge would be cut
                            // off by the clip ("Kidderminst"), so it is drawn after the
                            // clip is lifted, overhanging the edge (Sean, 2026-12-15).
                            let jmDefer = false;
                            if (showText && _jumpEdgeNames && typeof _jumpMapHook.containsWorldPoint === 'function') {
                                const hw = ctx.measureText(displayName).width / 2;
                                const inside = _jumpMapHook.containsWorldPoint;
                                const yTop = textY - pFontName;
                                if (!inside(cx - hw, yTop) || !inside(cx + hw, yTop) ||
                                    !inside(cx - hw, textY) || !inside(cx + hw, textY)) {
                                    _jumpEdgeNames.push({ text: displayName, x: cx, y: textY, font: ctx.font,
                                                          color: pTextColor, underline: !!custom.isUnderline });
                                    jmDefer = true;
                                }
                            }
                            if (showText && !jmDefer) {
                                ctx.fillText(displayName, cx, textY);

                                // Sean Protocol: Manual Underline (Canvas doesn't support text-decoration native)
                                if (custom.isUnderline) {
                                    const textWidth = ctx.measureText(displayName).width;
                                    const lineY = textY + 2; // Positioned 2px below baseline
                                    ctx.save();
                                    ctx.strokeStyle = pTextColor;
                                    ctx.lineWidth = 1 / zoom;
                                    ctx.beginPath();
                                    // X-Coordinates are relative to centered text (cx)
                                    ctx.moveTo(cx - textWidth / 2, lineY);
                                    ctx.lineTo(cx + textWidth / 2, lineY);
                                    ctx.stroke();
                                    ctx.restore();
                                }
                            }
                            
                            ctx.textBaseline = 'top';
                        }

                        // ---- Symbols (relative to dot center) (Sean Protocol: GUI Optimization) ----
                        // Drawn whether or not the world has a name, each behind its
                        // own disclosure gate: gas giant (c), bases (g). They used to
                        // sit inside the name block above by accident (v0.18.3 fix), so
                        // an unnamed world (blank-named TravellerMap imports, names
                        // cleared in the Hex Editor) lost them, and a players' export at
                        // level (c) never showed the gas giant it grants.
                        const symOffset = dotRadius + GUI_CONFIG.OFFSETS.SYM_GAP;

                        // 6. Gas Giant — Optimized Positioning & Variant Selection
                        if (showText && data.gasGiant && _mapShow(hexId, 'c')) {
                            const gx = cx + symOffset + GUI_CONFIG.GAS_GIANT.X_OFFSET;
                            const gy = cy + GUI_CONFIG.GAS_GIANT.Y_OFFSET;
                            
                            // Variant Selection Logic (Sean Protocol: Data-Driven)
                            let ggVariant = 'SOLID';
                            
                            // Ringed only when the option is on AND the mainworld has Sa
                            // around a gas giant (Sean, 2026-11-14; core.js helper). Sa
                            // around anything else, or with no known parent, stays solid.
                            if (window.ringedGasGiantSatellites !== false &&
                                mainworldOrbitsGasGiant(data, stateObj)) {
                                ggVariant = 'RINGED';
                            }

                            drawGasGiantSymbol(ctx, gx, gy, pTextColor, ggVariant === 'RINGED', zoom);
                        }

                        // 7. Scout Base — filled triangle BOTTOM-LEFT of dot
                        if (showText && data.scoutBase && _mapShow(hexId, 'g')) {
                            const tx = cx - symOffset + GUI_CONFIG.OFFSETS.BASE_X_ADJ;
                            const ty = cy + symOffset * GUI_CONFIG.OFFSETS.SCOUT_Y_FACTOR;
                            drawScoutBaseSymbol(ctx, tx, ty, pTextColor);
                        }

                        // 8. Naval Base — 6-point star TOP-LEFT of dot
                        if (showText && data.navalBase && _mapShow(hexId, 'g')) {
                            const sx = cx - symOffset + GUI_CONFIG.OFFSETS.BASE_X_ADJ;
                            const sy = cy - symOffset * GUI_CONFIG.OFFSETS.NAVAL_Y_FACTOR;
                            drawNavalBaseSymbol(ctx, sx, sy, pTextColor);
                        }
                    } else {
                        // No data yet — use global baseline dot color
                        ctx.beginPath();
                        const dotRadius2 = Math.max(1.5 / zoom, 10);
                        ctx.arc(cx, cy, dotRadius2, 0, 2 * Math.PI);
                        ctx.fillStyle = currentGlobalDefaultColor;
                        ctx.fill();
                        ctx.closePath();
                    }

                } else {
                    // =============================================
                    // DEVELOPMENT VIEW (existing behaviour)
                    // =============================================
                    ctx.beginPath();
                    const baseWorldRadius = 10;
                    const minWorldRadius = 1.5 / zoom;
                    const dotRadius = Math.max(minWorldRadius, baseWorldRadius);

                    // --- Travel Zone Halo (Amber/Red) ---
                    if (data && data.travelZone && data.travelZone !== 'Green' && data.travelZone !== 'G') {
                        const zoneColor = data.travelZone === 'Red' ? '#FF0000' : '#FFBF00';
                        drawTravelZoneHalo(ctx, cx, cy, dotRadius, zoneColor, zoom);
                    }
                    ctx.arc(cx, cy, dotRadius, 0, 2 * Math.PI);
                    ctx.fillStyle = window.printMode ? '#000000' : '#ffffff';
                    ctx.fill();
                    ctx.closePath();

                    if (zoom > 0.4) {
                        ctx.textAlign = 'center';
                        const fontSize = 10 / zoom;
                        ctx.font = `${fontSize}px 'Inter', sans-serif`;
                        ctx.fillStyle = isSelected ? '#ffb399' : (window.printMode ? '#000000' : '#ffffff');
                        ctx.textBaseline = 'top';

                        let label = hexId;

                        // DEVELOPMENT VIEW. Gated too — devView is a user toggle
                        // and captureSubsector inherits whatever it is set to, so
                        // leaving this branch open would make the leak depend on a
                        // checkbox rather than on the disclosure level. WP6.
                        if (data && data.uwp && _mapShow(hexId, 'g')) {
                            let tcs = data.tradeCodes ? data.tradeCodes.join(" ") : "";
                            if (tcs.length > 0) tcs = " " + tcs;

                            const topLabel = (data.name && _mapShow(hexId, 'd'))
                                ? `${data.name} (${hexId})` : hexId;
                            const displayUwp910 = (window.rttShowIndustry && stateObj.rttData && data.industry != null)
                                ? data.uwp.slice(0, -1) + data.industry
                                : data.uwp;
                            ctx.fillText(topLabel, cx, cy - (size * 0.75));
                            ctx.fillText(displayUwp910 + tcs, cx, cy - (size * 0.75) + fontSize * 1.2);

                            if (stateObj.t5Socio) {
                                let sStrings = stateObj.t5Socio.displayStrings || [stateObj.t5Socio.displayString];
                                for (let si = 0; si < sStrings.length; si++) {
                                    ctx.fillText(sStrings[si], cx, cy - (size * 0.75) + fontSize * (2.4 + si * 1.2));
                                }
                            } else if (stateObj.mgtSocio) {
                                let sStrings = stateObj.mgtSocio.displayStrings || [stateObj.mgtSocio.displayString];
                                for (let si = 0; si < sStrings.length; si++) {
                                    ctx.fillText(sStrings[si], cx, cy - (size * 0.75) + fontSize * (2.4 + si * 1.2));
                                }
                            }
                        } else if (data) {
                            // Starport class is (g); below it fall back to the
                            // bare hex label rather than bracketing the class.
                            ctx.fillText(
                                (data.starport && _mapShow(hexId, 'g'))
                                    ? `${label} [${data.starport}]` : label,
                                cx, cy - (size * 0.75));
                        } else {
                            ctx.fillText(label, cx, cy - (size * 0.75));
                        }
                    }
                }
            } else if (stateType === 'BLANK' && !isHidden) {
                // Text in center
                if (zoom > 0.4) {
                    ctx.textAlign = 'center';
                    const fontSize = 10 / zoom;
                    ctx.font = `${fontSize}px 'Inter', sans-serif`;
                    ctx.fillStyle = isSelected ? '#ff4500' : '#45a29e';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(hexId, cx, cy);
                }
            } else if (stateType === 'EMPTY') {
                // Empty hexes have no coordinates or contents shown
            }
        }
    }

    // Draw Sector & Subsector Borders
    if (showSubsectorBorders) {
        const totalWidth  = (gridWidth  * 32 - 1) * widthStep  + size;
        const totalHeight = (gridHeight * 40 - 1) * heightStep + (heightStep / 2) + size;

        // Subsector borders (thinner, darker)
        ctx.beginPath();
        for (let i = 1; i <= gridWidth * 4 - 1; i++) {
            const x = (i * 8 - 0.5) * widthStep;
            ctx.moveTo(x, -heightStep);
            ctx.lineTo(x, totalHeight);
        }
        for (let j = 1; j <= gridHeight * 4 - 1; j++) {
            const y = (j * 10 - 0.5) * heightStep;
            ctx.moveTo(-size, y);
            ctx.lineTo(totalWidth, y);
        }
        ctx.strokeStyle = window.printMode ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1 / zoom;
        ctx.stroke();

        // Sector borders (thicker, brighter)
        ctx.beginPath();
        for (let i = 4; i <= (gridWidth - 1) * 4; i += 4) {
            const x = (i * 8 - 0.5) * widthStep;
            ctx.moveTo(x, -heightStep);
            ctx.lineTo(x, totalHeight);
        }
        for (let j = 4; j <= (gridHeight - 1) * 4; j += 4) {
            const y = (j * 10 - 0.5) * heightStep;
            ctx.moveTo(-size, y);
            ctx.lineTo(totalWidth, y);
        }
        ctx.strokeStyle = window.printMode ? 'rgba(0, 0, 0, 0.55)' : 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 3 / zoom;
        ctx.stroke();

        // Sector names — only when zoomed out past the hex-text threshold
        if (showSectorNames && !showText) {
            const fontSize = 32 * widthStep * 0.13;
            ctx.font = `bold italic ${fontSize}px 'Courier New', Courier, monospace`;
            ctx.fillStyle = window.printMode ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.60)';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            for (let sY = 0; sY < gridHeight; sY++) {
                for (let sX = 0; sX < gridWidth; sX++) {
                    const sectorNum = sY * gridWidth + sX + 1;
                    const label = (window.sectorNames && window.sectorNames[sectorNum])
                        ? window.sectorNames[sectorNum]
                        : `Sector ${sectorNum}`;
                    const cx = (sX * 32 + 16) * widthStep;
                    const cy = (sY * 40 + 20) * heightStep;
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.rotate(-Math.PI / 6); // 30° — bottom-left to top-right
                    ctx.fillText(label, 0, 0);
                    ctx.restore();
                }
            }
        }
    }

    // =========================================================================
    // FINAL PASS: BORDER NAMES + REGION NAMES (drawn last so they sit above all other content)
    // =========================================================================
    if (_labelCaptureSub === null && !_jumpMapHook) _mapLabelHits.length = 0;   // rebuilt by the two calls below
    drawBorderNames();
    drawRegionNames();

    ctx.restore();

    // Jump Map: edge world names set aside above, drawn unclipped (unless the
    // hook took them to draw itself).
    if (_jumpEdgeNames && _jumpEdgeNames.length && !(_jumpMapHook && Array.isArray(_jumpMapHook.edgeNames))) {
        ctx.save();
        ctx.scale(zoom, zoom);
        ctx.translate(-cameraX, -cameraY);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        for (const n of _jumpEdgeNames) {
            ctx.font = n.font;
            ctx.fillStyle = n.color;
            ctx.fillText(n.text, n.x, n.y);
            if (n.underline) {
                const w = ctx.measureText(n.text).width;
                ctx.strokeStyle = n.color;
                ctx.lineWidth = 1 / zoom;
                ctx.beginPath();
                ctx.moveTo(n.x - w / 2, n.y + 2);
                ctx.lineTo(n.x + w / 2, n.y + 2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }
    _jumpEdgeNames = null;

    // Map legend (v0.18.3): a cheap signature check that schedules a rescan
    // only when something the legend depends on has changed. Never scans here.
    if (!_jumpMapHook && window.mapLegendEnabled === true && typeof window.mapLegendAfterDraw === 'function') {
        window.mapLegendAfterDraw();
    }
}

// ============================================================================
// SUBSECTOR NAMES
// Drawn like the sector names — bold italic, 30° bottom-left to top-right,
// centred, sized to the map rather than the screen — one per named subsector. Shown from zoom 0.12 (below that a name is a smudge)
// to 1.0, so they carry on where the sector names stop at 0.3. Drawn before the
// worlds and fainter once hex text appears at 0.3, so they read as a watermark.
// They run parallel to the sector name, so the two never cross: the nearest
// subsector centres (G and J) sit 225 px off the sector name's line.
// A name too long for its subsector's diagonal shrinks to half size, then
// is cut with an ellipsis.
// ============================================================================

function drawSubsectorNames(viewLeft, viewRight, viewTop, viewBottom) {
    if (!window.subsectorNames || zoom < 0.12 || zoom >= 1.0) return;

    const size       = baseHexSize;
    const widthStep  = (3 / 2) * size;
    const heightStep = Math.sqrt(3) * size;
    const subW = 8 * widthStep, subH = 10 * heightStep;
    const angle = Math.PI / 6;
    // The 30° line through a subsector's centre leaves it after this many px each side
    const maxW = 2 * Math.min((subW / 2) / Math.cos(angle), (subH / 2) / Math.sin(angle)) * 0.9;
    const fontPx = 8 * widthStep * 0.2;    // the sector name's 32 * widthStep * 0.13 scaled to a subsector, then enlarged
    const minPx = fontPx / 2;
    const font = px => `bold italic ${px}px 'Courier New', Courier, monospace`;
    const watermark = zoom >= 0.3;

    ctx.save();
    ctx.fillStyle = window.printMode
        ? (watermark ? 'rgba(0,0,0,0.25)' : 'rgba(0,0,0,0.45)')
        : (watermark ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.60)');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [key, name] of Object.entries(window.subsectorNames)) {
        if (!name) continue;
        const [sNumStr, sub] = key.split('-');
        const sNum = parseInt(sNumStr, 10);
        const subIdx = sub ? sub.charCodeAt(0) - 65 : -1;
        if (!(sNum >= 1 && sNum <= gridWidth * gridHeight) || subIdx < 0 || subIdx > 15) continue;
        const sX = (sNum - 1) % gridWidth, sY = Math.floor((sNum - 1) / gridWidth);
        const left = ((sX * 4 + subIdx % 4) * 8 - 0.5) * widthStep;
        const top  = ((sY * 4 + Math.floor(subIdx / 4)) * 10 - 0.5) * heightStep;
        if (left > viewRight || left + subW < viewLeft || top > viewBottom || top + subH < viewTop) continue;
        ctx.font = font(fontPx);
        let text = name;
        const w = ctx.measureText(text).width;
        if (w > maxW) {
            ctx.font = font(Math.max(minPx, fontPx * maxW / w));
            while (text.length > 1 && ctx.measureText(text).width > maxW) text = text.slice(0, -2) + '…';
        }
        ctx.save();
        ctx.translate(left + subW / 2, top + subH / 2);
        ctx.rotate(-angle);
        ctx.fillText(text, 0, 0);
        ctx.restore();
    }
    ctx.restore();
}

// ============================================================================
// BORDER GROUP RENDERING
// Draws inset perimeter lines around groups of hexes sharing a border ID.
// Called from draw() as Pass 1.5 — after routes, before world content.
// ============================================================================

function drawBorderGroups() {
    if (!window.borderDefinitions || window.borderDefinitions.length === 0) return;
    const hasAssignments = window.hexBorderAssignments && window.hexBorderAssignments.size > 0;
    if (!hasAssignments) return;

    const size        = baseHexSize;
    const INSET       = size * 0.1;
    const widthStep   = (3 / 2) * size;
    const heightStep  = Math.sqrt(3) * size;

    // Neighbor offset for each of the 6 sides, indexed by [sideIndex][qParity].
    // Derived from flat-top odd-q offset coordinate math (qParity 0=even, 1=odd).
    const NEIGHBOR = [
        [[1,  0], [1,  1]],  // side 0
        [[0,  1], [0,  1]],  // side 1
        [[-1, 0], [-1, 1]],  // side 2
        [[-1,-1], [-1, 0]],  // side 3
        [[0, -1], [0, -1]],  // side 4
        [[1, -1], [1,  0]],  // side 5
    ];

    function hexVertices(q, r) {
        const parity = q & 1;
        const cx = widthStep * q;
        const cy = heightStep * (r + (parity ? 0.5 : 0));
        const v = [];
        for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 180) * (60 * i);
            v.push({ x: cx + size * Math.cos(a), y: cy + size * Math.sin(a) });
        }
        return v;
    }

    // ── Hex-assignment borders ─────────────────────────────────────────────
    if (hasAssignments) {
        const groups = new Map();
        window.hexBorderAssignments.forEach((borderId, hexId) => {
            if (!groups.has(borderId)) groups.set(borderId, new Set());
            groups.get(borderId).add(hexId);
        });

        window.borderDefinitions.forEach(def => {
            if (def.visible === false) return;
            const hexSet = groups.get(def.id);
            if (!hexSet || hexSet.size === 0) return;

            // Step 1: collect perimeter edges { v1, v2, normal }
            const edges = [];

            hexSet.forEach(hexId => {
                const coords = getHexCoords(hexId);
                if (!coords) return;
                const { q, r } = coords;
                const parity = q & 1;
                const cx = widthStep * q;
                const cy = heightStep * (r + (parity ? 0.5 : 0));
                const verts = hexVertices(q, r);

                for (let side = 0; side < 6; side++) {
                    const [dq, dr] = NEIGHBOR[side][parity];
                    const nId = getHexId(q + dq, r + dr);
                    if (nId && hexSet.has(nId)) continue;

                    const v1 = verts[side];
                    const v2 = verts[(side + 1) % 6];
                    const mx = (v1.x + v2.x) / 2;
                    const my = (v1.y + v2.y) / 2;
                    const dx = cx - mx, dy = cy - my;
                    const len = Math.sqrt(dx * dx + dy * dy);
                    edges.push({ v1, v2, normal: { x: dx / len, y: dy / len } });
                }
            });

            if (edges.length === 0) return;

            // Step 2: build adjacency map — v1 of each edge → edge index
            function vKey(v) { return `${Math.round(v.x)},${Math.round(v.y)}`; }
            const byStart = new Map();
            edges.forEach((e, i) => byStart.set(vKey(e.v1), i));

            // Step 3: trace connected loops
            const visited = new Set();
            const loops   = [];

            edges.forEach((_, startIdx) => {
                if (visited.has(startIdx)) return;
                const loop = [];
                let idx = startIdx;
                while (idx !== undefined && !visited.has(idx)) {
                    visited.add(idx);
                    const e = edges[idx];
                    loop.push({ vertex: e.v1, normal: e.normal });
                    idx = byStart.get(vKey(e.v2));
                }
                if (loop.length > 0) loops.push(loop);
            });

            // Step 4: draw with miter-corrected inset corners
            ctx.save();
            ctx.strokeStyle = def.color;
            ctx.lineWidth   = 2.5 / zoom;
            ctx.lineJoin    = 'round';
            ctx.lineCap     = 'round';

            loops.forEach(loop => {
                if (loop.length < 2) return;
                ctx.beginPath();
                const n = loop.length;
                for (let i = 0; i < n; i++) {
                    const { vertex: V, normal: nOut } = loop[i];
                    const nIn  = loop[(i + n - 1) % n].normal;
                    const dot   = nIn.x * nOut.x + nIn.y * nOut.y;
                    const denom = 1 + dot;
                    let ix, iy;
                    if (Math.abs(denom) < 1e-6) {
                        ix = V.x + INSET * nOut.x;
                        iy = V.y + INSET * nOut.y;
                    } else {
                        ix = V.x + INSET * (nIn.x + nOut.x) / denom;
                        iy = V.y + INSET * (nIn.y + nOut.y) / denom;
                    }
                    if (i === 0) ctx.moveTo(ix, iy);
                    else         ctx.lineTo(ix, iy);
                }
                ctx.closePath();
                ctx.stroke();
            });

            ctx.restore();
        });
    }

}

// ============================================================================
// BORDER NAME RENDERING
// Draws each border's name at the centroid of its hex group, scaled by size.
// Called from draw() after drawBorderGroups().
// ============================================================================

let _bnCacheSize = -1;
const _bnCacheMap = new Map(); // borderId → { cx, cy, hexCount, minX, maxX, minY, maxY }

// Called after sortAndTrimBorderDefinitions remaps IDs so the stale cache is discarded.
window.invalidateBorderNamesCache = function () { _bnCacheSize = -1; };

function _rebuildBorderNamesCache() {
    _bnCacheMap.clear();
    if (!window.hexBorderAssignments || !window.borderDefinitions) return;

    const size       = baseHexSize;
    const widthStep  = (3 / 2) * size;
    const heightStep = Math.sqrt(3) * size;

    const groups = new Map(); // borderId → { sumX, sumY, count, minX, maxX, minY, maxY }
    window.hexBorderAssignments.forEach((borderId, hexId) => {
        const coords = getHexCoords(hexId);
        if (!coords) return;
        const { q, r } = coords;
        const parity = q & 1;
        const cx = widthStep * q;
        const cy = heightStep * (r + (parity ? 0.5 : 0));
        if (!groups.has(borderId)) groups.set(borderId, { sumX: 0, sumY: 0, count: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
        const g = groups.get(borderId);
        g.sumX += cx;
        g.sumY += cy;
        g.count++;
        if (cx < g.minX) g.minX = cx;
        if (cx > g.maxX) g.maxX = cx;
        if (cy < g.minY) g.minY = cy;
        if (cy > g.maxY) g.maxY = cy;
    });

    groups.forEach(({ sumX, sumY, count, minX, maxX, minY, maxY }, borderId) => {
        _bnCacheMap.set(borderId, { cx: sumX / count, cy: sumY / count, hexCount: count, minX, maxX, minY, maxY });
    });
    _bnCacheSize = window.hexBorderAssignments.size;
}

// Jump Map: a border/region name is drawn where it normally sits if that fits
// wholly inside the cluster; otherwise at the middle of its hexes inside the
// cluster, if that fits; otherwise not at all (it would be cut off).
function _jumpMapNameInfos(keyOfHex) {
    const out = new Map();
    const size = baseHexSize, widthStep = 1.5 * size, heightStep = Math.sqrt(3) * size;
    _jumpMapHook.clusterHexes.forEach(hexId => {
        const k = keyOfHex(hexId);
        if (k == null) return;
        const c = getHexCoords(hexId);
        if (!c) return;
        const cx = widthStep * c.q, cy = heightStep * (c.r + ((c.q & 1) ? 0.5 : 0));
        let g = out.get(k);
        if (!g) { g = { sumX: 0, sumY: 0, hexCount: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }; out.set(k, g); }
        g.sumX += cx; g.sumY += cy; g.hexCount++;
        if (cx < g.minX) g.minX = cx; if (cx > g.maxX) g.maxX = cx;
        if (cy < g.minY) g.minY = cy; if (cy > g.maxY) g.maxY = cy;
    });
    out.forEach(g => { g.cx = g.sumX / g.hexCount; g.cy = g.sumY / g.hexCount; });
    return out;
}

function drawBorderNames() {
    if (!window.borderNamesEnabled) return;
    if (!window.borderDefinitions || window.borderDefinitions.length === 0) return;
    if (!window.hexBorderAssignments || window.hexBorderAssignments.size === 0) return;

    if (window.hexBorderAssignments.size !== _bnCacheSize) _rebuildBorderNamesCache();

    // Viewport in world coordinates
    const _vs        = _drawViewSize();
    const viewLeft   = cameraX;
    const viewRight  = cameraX + _vs.w / zoom;
    const viewTop    = cameraY;
    const viewBottom = cameraY + _vs.h / zoom;

    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin     = 'round';
    ctx.miterLimit   = 2;

    const jmInfos = (_jumpMapHook && _jumpMapHook.clusterHexes)
        ? _jumpMapNameInfos(id => window.hexBorderAssignments.get(id)) : null;
    window.borderDefinitions.forEach(def => {
        if (def.visible === false) return;
        const info = _bnCacheMap.get(def.id);
        if (!info || info.hexCount === 0) return;
        if (_drawNameLabel('border', def, info, viewLeft, viewRight, viewTop, viewBottom)) return;
        // Jump Map: where it normally sits is outside the cluster, so try the
        // middle of its hexes inside the cluster.
        const jm = jmInfos && jmInfos.get(def.id);
        if (jm) _drawNameLabel('border', def, jm, viewLeft, viewRight, viewTop, viewBottom, true);
    });

    ctx.restore();
}

// ============================================================================
// PLACEABLE NAMES (v0.18.3) — one drawer for border and region names
// ============================================================================
// A name the user has moved (Alt + drag, canvas_input.js) carries
//   def.labelPos = { hex, dx, dy }
// on its border/region definition: the hex its centre sits over and the offset
// from that hex's centre, in world units. Saved with the map because the
// definitions are. Absent or unusable → automatic placement, exactly as before
// (older saves; CLAUDE.md rule 6).
//
// Automatic: the centroid of the hexes, clamped into the part of the area on
// screen, so it slides as you pan and every subsector export the area touches
// gets a copy. Placed: drawn where it was put, and in a subsector export only on
// the map of the subsector it sits in (Sean, 2026-11-14).

let _labelCaptureSub = null;   // 'S-L-' hexId prefix while captureSubsector draws
const _mapLabelHits  = [];     // live map only: [{ kind, def, x, y, w, h, cx, cy }]
window.getMapLabelHits = function () { return _mapLabelHits; };

// Assigning, clearing or renaming changes which hexes a name covers without
// changing the hex count the caches are keyed on, so mutators call this.
window.invalidateMapLabelCaches = function () { _bnCacheSize = -1; _rnCacheSize = -1; };

function getPlacedLabelCentre(def) {
    const p = def && def.labelPos;
    if (!p || typeof p.hex !== 'string' || !Number.isFinite(p.dx) || !Number.isFinite(p.dy)) return null;
    const c = getHexCoords(p.hex);
    if (!c) return null;
    const px = getHexPixel(c.q, c.r);
    return { x: px.x + p.dx, y: px.y + p.dy, hex: p.hex };
}
window.getPlacedLabelCentre = getPlacedLabelCentre;

// Returns true when the name was drawn.
function _drawNameLabel(kind, def, info, viewLeft, viewRight, viewTop, viewBottom, autoOnly) {
    const size         = baseHexSize;
    const MIN_LABEL_PX = 10;
    const MAX_LABEL_PX = 22;
    const placed = autoOnly ? null : getPlacedLabelCentre(def);

    if (placed) {
        // Exports: once, on its own subsector's map.
        if (_labelCaptureSub !== null && !placed.hex.startsWith(_labelCaptureSub)) return;
    } else {
        // Skip if the area's bounding box doesn't intersect the viewport at all
        if (info.maxX < viewLeft  || info.minX > viewRight ||
            info.maxY < viewTop   || info.minY > viewBottom) return;
    }

    const worldFontSize  = 0.4 * size * Math.sqrt(info.hexCount);
    const screenFontSize = worldFontSize * zoom;
    if (screenFontSize < MIN_LABEL_PX) return;

    const displayWorldFont = Math.min(worldFontSize, MAX_LABEL_PX / zoom);

    let labelX, labelY;
    if (placed) {
        labelX = placed.x;
        labelY = placed.y;
    } else {
        // Clamp centroid to the raw intersection of the area's AABB and viewport.
        // No padding — padding in world-space blows up at low zoom.
        const clampL = Math.max(info.minX, viewLeft);
        const clampR = Math.min(info.maxX, viewRight);
        const clampT = Math.max(info.minY, viewTop);
        const clampB = Math.min(info.maxY, viewBottom);
        if (clampL >= clampR || clampT >= clampB) return; // degenerate intersection

        labelX = Math.max(clampL, Math.min(clampR, info.cx));
        labelY = Math.max(clampT, Math.min(clampB, info.cy));
    }

    ctx.font = `bold ${displayWorldFont}px 'Courier New', Courier, monospace`;

    const label      = def.name.toUpperCase();
    const textWidth  = ctx.measureText(label).width;
    const hPad       = displayWorldFont * 0.35;
    const vPad       = displayWorldFont * 0.20;
    const bgX        = labelX - textWidth / 2 - hPad;
    const bgY        = labelY - displayWorldFont / 2 - vPad;
    const bgW        = textWidth + hPad * 2;
    const bgH        = displayWorldFont + vPad * 2;
    const radius     = displayWorldFont * 0.25;

    // Jump Map: a name that doesn't fit wholly inside the cluster would be cut
    // off at its edge ("UPPER" of UPPER CIRCUIT), so it is left out.
    if (_jumpMapHook && typeof _jumpMapHook.containsWorldPoint === 'function') {
        const inside = _jumpMapHook.containsWorldPoint;
        const xs = [bgX, bgX + bgW / 2, bgX + bgW], ys = [bgY, bgY + bgH];
        for (const x of xs) for (const y of ys) { if (!inside(x, y)) return false; }
    }

    // Subtle dark pill behind the text
    ctx.globalAlpha = 0.50;
    ctx.fillStyle   = '#000000';
    ctx.beginPath();
    ctx.roundRect(bgX, bgY, bgW, bgH, radius);
    ctx.fill();

    // Dark outline then colored fill
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth   = 3 / zoom;
    ctx.strokeText(label, labelX, labelY);

    ctx.globalAlpha = 0.95;
    ctx.fillStyle   = def.color;
    ctx.fillText(label, labelX, labelY);

    ctx.globalAlpha = 1.0;

    // Where the user can grab it (world units), live map only.
    if (_labelCaptureSub === null && !_jumpMapHook) {
        _mapLabelHits.push({ kind, def, x: bgX, y: bgY, w: bgW, h: bgH, cx: labelX, cy: labelY });
    }
    return true;
}

// ============================================================================
// REGION NAME RENDERING
// Draws each region's name at the centroid of its hex group, scaled by size.
// Called from draw() after drawBorderNames().
// ============================================================================

let _rnCacheSize = -1;
const _rnCacheMap = new Map(); // regionName → { cx, cy, hexCount, minX, maxX, minY, maxY }

function _rebuildRegionNamesCache() {
    _rnCacheMap.clear();
    const size       = baseHexSize;
    const widthStep  = (3 / 2) * size;
    const heightStep = Math.sqrt(3) * size;

    const groups = new Map(); // regionName → { sumX, sumY, count, minX, maxX, minY, maxY }
    hexStates.forEach((state, hexId) => {
        if (!state.cluster || state.cluster === '----') return;
        const coords = getHexCoords(hexId);
        if (!coords) return;
        const { q, r } = coords;
        const parity = q & 1;
        const cx = widthStep * q;
        const cy = heightStep * (r + (parity ? 0.5 : 0));
        if (!groups.has(state.cluster)) groups.set(state.cluster, { sumX: 0, sumY: 0, count: 0, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
        const g = groups.get(state.cluster);
        g.sumX += cx;
        g.sumY += cy;
        g.count++;
        if (cx < g.minX) g.minX = cx;
        if (cx > g.maxX) g.maxX = cx;
        if (cy < g.minY) g.minY = cy;
        if (cy > g.maxY) g.maxY = cy;
    });

    groups.forEach(({ sumX, sumY, count, minX, maxX, minY, maxY }, name) => {
        _rnCacheMap.set(name, { cx: sumX / count, cy: sumY / count, hexCount: count, minX, maxX, minY, maxY });
    });
    _rnCacheSize = hexStates.size;
}

function drawRegionNames() {
    if (!window.regionNamesEnabled) return;
    if (!window.regionDefinitions || window.regionDefinitions.length === 0) return;
    if (!hexStates || hexStates.size === 0) return;

    if (hexStates.size !== _rnCacheSize) _rebuildRegionNamesCache();

    const _vs        = _drawViewSize();
    const viewLeft   = cameraX;
    const viewRight  = cameraX + _vs.w / zoom;
    const viewTop    = cameraY;
    const viewBottom = cameraY + _vs.h / zoom;

    ctx.save();
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin     = 'round';
    ctx.miterLimit   = 2;

    const jmInfos = (_jumpMapHook && _jumpMapHook.clusterHexes)
        ? _jumpMapNameInfos(id => { const st = hexStates.get(id); return (st && st.cluster && st.cluster !== '----') ? st.cluster : null; }) : null;
    window.regionDefinitions.forEach(def => {
        if (def.visible === false) return;
        const info = _rnCacheMap.get(def.name);
        if (!info || info.hexCount === 0) return;
        if (_drawNameLabel('region', def, info, viewLeft, viewRight, viewTop, viewBottom)) return;
        const jm = jmInfos && jmInfos.get(def.name);
        if (jm) _drawNameLabel('region', def, jm, viewLeft, viewRight, viewTop, viewBottom, true);
    });

    ctx.restore();
}

// ============================================================================
// SUBSECTOR CAPTURE
// Renders the given subsector to an off-screen canvas and returns PNG bytes.
// Called by ObsidianExporter to embed a map image in the subsector index page.
// ============================================================================

// opts.withTransform — resolve `{ png, transform, hexPoly }` instead of bare PNG bytes,
// so a caller can lay a clickable overlay over the captured image (WP3 of the HTML
// export; see directives/html_extract_manifest.md 3.3). `hexPoly(q, r)` deliberately
// lives here rather than in the exporter: it reuses this file's own hex geometry, so
// the overlay cannot drift away from what was actually drawn.
async function captureSubsector(sectorNum, subsectorChar, outputWidth, outputHeight, opts) {
    outputWidth  = outputWidth  || 900;
    outputHeight = outputHeight || 1000;

    if (!initCanvas()) return null;   // ensure live globals are initialised

    // ── Compute subsector hex-grid bounds ─────────────────────────────────────
    const subIdx  = subsectorChar.charCodeAt(0) - 65;   // 0-15 (A-P)
    const subX    = subIdx % 4;
    const subY    = Math.floor(subIdx / 4);
    const sectorX = (sectorNum - 1) % gridWidth;
    const sectorY = Math.floor((sectorNum - 1) / gridWidth);

    const q0 = sectorX * 32 + subX * 8;
    const q1 = q0 + 7;
    const r0 = sectorY * 40 + subY * 10;
    const r1 = r0 + 9;

    // ── Compute world-pixel bounding box with a hex-radius margin ─────────────
    const size       = baseHexSize;
    const widthStep  = 1.5 * size;
    const heightStep = Math.sqrt(3) * size;
    const margin     = size * 1.5;

    const leftX   = widthStep * q0  - margin;
    const rightX  = widthStep * q1  + margin;
    const topY    = heightStep * r0 - margin;
    const bottomY = heightStep * (r1 + 0.5) + margin;
    const worldW  = rightX - leftX;
    const worldH  = bottomY - topY;

    // ── Zoom to fit the subsector, centred in the output canvas ───────────────
    const FILL_FRAC = 0.92;
    const capZoom   = Math.min(outputWidth / worldW, outputHeight / worldH) * FILL_FRAC;
    const capCamX   = leftX - (outputWidth  / capZoom - worldW) / 2;
    const capCamY   = topY  - (outputHeight / capZoom - worldH) / 2;

    // ── Save live renderer state ───────────────────────────────────────────────
    const savedCanvas = canvas;
    const savedCtx    = ctx;
    const savedZoom   = zoom;
    const savedCamX   = cameraX;
    const savedCamY   = cameraY;

    // ── Swap in off-screen canvas ──────────────────────────────────────────────
    const offscreen    = document.createElement('canvas');
    offscreen.width    = outputWidth;
    offscreen.height   = outputHeight;

    canvas  = offscreen;
    ctx     = offscreen.getContext('2d');
    zoom    = capZoom;
    cameraX = capCamX;
    cameraY = capCamY;

    // ── Render one frame ───────────────────────────────────────────────────────
    // WP6: opts.disclosure is (hexId) => level. Installed only for this frame
    // and restored in a finally, so a throw mid-draw can never leave the live
    // on-screen map fogged.
    const savedDisclosure = _mapDisclosure;
    try {
        setMapDisclosure(opts && opts.disclosure);
        // A placed border/region name prints only on its own subsector's map.
        _labelCaptureSub = `${sectorNum}-${subsectorChar}-`;
        draw();
    } finally {
        _mapDisclosure = savedDisclosure;
        _labelCaptureSub = null;
    }

    // ── Restore live renderer state ────────────────────────────────────────────
    canvas  = savedCanvas;
    ctx     = savedCtx;
    zoom    = savedZoom;
    cameraX = savedCamX;
    cameraY = savedCamY;

    // ── Return PNG bytes ───────────────────────────────────────────────────────
    return new Promise(resolve => {
        offscreen.toBlob(blob => {
            if (!blob) { resolve(null); return; }
            blob.arrayBuffer().then(buf => {
                const png = new Uint8Array(buf);
                if (!opts || !opts.withTransform) { resolve(png); return; }

                // World -> captured-image pixel space. Mirrors the draw() transform
                // applied above: ctx.scale(capZoom) then ctx.translate(-capCam).
                const toPx = (wx, wy) => [
                    (wx - capCamX) * capZoom,
                    (wy - capCamY) * capZoom,
                ];

                // Same centre and vertex math as the grid loop and getHexPath().
                const hexPoly = (q, r) => {
                    const cx = widthStep * q;
                    const cy = heightStep * (r + ((q & 1) ? 0.5 : 0));
                    const pts = [];
                    for (let i = 0; i < 6; i++) {
                        const a = (Math.PI / 180) * (60 * i);
                        const [px, py] = toPx(cx + size * Math.cos(a), cy + size * Math.sin(a));
                        pts.push([px, py]);
                    }
                    return pts;
                };

                resolve({
                    png,
                    transform: { zoom: capZoom, camX: capCamX, camY: capCamY, size,
                                 q0, q1, r0, r1, width: outputWidth, height: outputHeight },
                    hexPoly,
                });
            });
        }, 'image/png');
    });
}

// Listen for window resizing automatically
window.addEventListener('resize', resize);

// Chrome will not let a page block Ctrl+MouseWheel browser zoom via preventDefault
// (it's an intentional accessibility protection), so a scroll gesture that also
// carries a Ctrl modifier can change the page's zoom level out from under us. That
// desyncs the canvas's backing-buffer size from window.devicePixelRatio and produces
// corrupted, screen-position-fixed rendering until something forces a resize. There's
// no native 'devicepixelratiochange' event, so we re-arm a matchMedia listener each
// time it fires — the standard pattern for watching devicePixelRatio.
function _watchDevicePixelRatio() {
    const onChange = () => {
        resize();
        _watchDevicePixelRatio();
    };
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', onChange, { once: true });
}
_watchDevicePixelRatio();