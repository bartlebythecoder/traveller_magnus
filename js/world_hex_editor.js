'use strict';

// =============================================================================
// WORLD_HEX_EDITOR.JS — Interactive T5 20-Triangle World Hex Grid Editor (WH3)
//
// Spec: directives/world_hex_editor_spec.md (§4.3, D5–D10)
//   - Opens from World Image & Flat Map modals via WorldHexEditor.open(opts)
//   - Renders the classic 20-triangle icosahedral net with crisp vector-drawn
//     T5 terrain symbols (all 11 settled Phase 1 symbols)
//   - Click / drag paint, 1-hex & 7-hex cluster brush, Eyedropper (+ right-click),
//     Fill All, in-session Undo / Redo (Ctrl+Z / Ctrl+Y), Reset All, Zoom / Pan,
//     seam-coupled hover & paint, tidally locked zone overlay, staleness banner
//   - Saves sparse edits to state.terrainEdits["<body name>"] on Apply
//
// Exposes window.WorldHexEditor = { open, drawSymbolIcon }
// =============================================================================

const WorldHexEditor = (() => {

    // ── Vector T5 Terrain Icon Renderer ──────────────────────────────────────
    // Crisp Canvas 2D line motifs modelled on the official T5 chart.
    // Reused both on the 20-triangle map and inside palette toolbar buttons.
    function drawSymbolIcon(ctx, symKey, cx, cy, r, strokeColor) {
        if (!symKey || symKey === 'clear') return; // 11 Clear is intentionally blank

        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = strokeColor || '#ffffff';
        ctx.fillStyle   = strokeColor || '#ffffff';
        ctx.lineCap     = 'round';
        ctx.lineJoin    = 'round';
        const lw = Math.max(1.0, r * 0.16);
        ctx.lineWidth = lw;

        switch (symKey) {
            case 'ocean': {
                // 31 Ocean: single scalloped wave line
                const w = r * 0.95;
                const y = r * 0.08;
                const a = r * 0.24;
                ctx.beginPath();
                ctx.moveTo(-w, y - a * 0.4);
                ctx.quadraticCurveTo(-w * 0.66, y + a, -w * 0.33, y - a * 0.3);
                ctx.quadraticCurveTo(0,         y + a,  w * 0.33, y - a * 0.3);
                ctx.quadraticCurveTo(w * 0.66,  y + a,  w,        y - a * 0.4);
                ctx.stroke();
                break;
            }
            case 'ocean_depth': {
                // 71 Ocean Depth: double stacked scalloped wave lines
                const w = r * 0.92;
                const a = r * 0.20;
                for (const dy of [-r * 0.24, r * 0.26]) {
                    ctx.beginPath();
                    ctx.moveTo(-w, dy - a * 0.4);
                    ctx.quadraticCurveTo(-w * 0.66, dy + a, -w * 0.33, dy - a * 0.3);
                    ctx.quadraticCurveTo(0,         dy + a,  w * 0.33, dy - a * 0.3);
                    ctx.quadraticCurveTo(w * 0.66,  dy + a,  w,        dy - a * 0.4);
                    ctx.stroke();
                }
                break;
            }
            case 'islands': {
                // 32 Islands: central oval island flanked by two dots
                ctx.beginPath();
                ctx.ellipse(0, 0, r * 0.44, r * 0.28, -0.15, 0, Math.PI * 2);
                ctx.stroke();
                const dr = Math.max(1.0, r * 0.11);
                ctx.beginPath();
                ctx.arc(-r * 0.78,  r * 0.06, dr, 0, Math.PI * 2);
                ctx.arc( r * 0.78, -r * 0.06, dr, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'rough': {
                // 13 Rough: twin stepped crag/mesa lines
                const s = r * 0.85;
                ctx.beginPath();
                ctx.moveTo(-s,        -r * 0.12);
                ctx.lineTo(-s * 0.55, -r * 0.22);
                ctx.lineTo(-s * 0.55,  r * 0.25);
                ctx.lineTo(-s * 0.12,  r * 0.22);
                ctx.moveTo( s * 0.10, -r * 0.15);
                ctx.lineTo( s * 0.55, -r * 0.25);
                ctx.lineTo( s * 0.55,  r * 0.22);
                ctx.lineTo( s,         r * 0.20);
                ctx.stroke();
                break;
            }
            case 'woods': {
                // 14 Woods: stylized tree canopy + vertical trunk
                ctx.beginPath();
                ctx.moveTo(0, r * 0.62);
                ctx.lineTo(0, r * 0.08);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0,        -r * 0.22, r * 0.28, Math.PI * 0.85, Math.PI * 2.15);
                ctx.arc( r * 0.25, r * 0.00, r * 0.22, -Math.PI * 0.4, Math.PI * 0.75);
                ctx.arc(-r * 0.25, r * 0.00, r * 0.22,  Math.PI * 0.25, Math.PI * 1.4);
                ctx.stroke();
                break;
            }
            case 'mountain': {
                // 21 Mountain: double jagged mountain peaks
                ctx.beginPath();
                ctx.moveTo(-r * 0.85,  r * 0.45);
                ctx.lineTo(-r * 0.22, -r * 0.42);
                ctx.lineTo( r * 0.06,  r * 0.08);
                ctx.lineTo( r * 0.36, -r * 0.52);
                ctx.lineTo( r * 0.82,  r * 0.45);
                ctx.stroke();
                break;
            }
            case 'desert': {
                // 22 Desert: bold horizontal bar
                ctx.lineWidth = Math.max(1.4, r * 0.22);
                ctx.beginPath();
                ctx.moveTo(-r * 0.78, 0);
                ctx.lineTo( r * 0.78, 0);
                ctx.stroke();
                break;
            }
            case 'icecap': {
                // 36 Icecap: horizontal ice bar with 3 dots underneath
                ctx.lineWidth = Math.max(1.4, r * 0.20);
                ctx.beginPath();
                ctx.moveTo(-r * 0.80, -r * 0.16);
                ctx.lineTo( r * 0.80, -r * 0.16);
                ctx.stroke();
                const dr = Math.max(1.0, r * 0.12);
                for (const dx of [-r * 0.52, 0, r * 0.52]) {
                    ctx.beginPath();
                    ctx.arc(dx, r * 0.28, dr, 0, Math.PI * 2);
                    ctx.fill();
                }
                break;
            }
            case 'crater': {
                // 74 Crater: oval ring with centre dot
                ctx.beginPath();
                ctx.ellipse(0, 0, r * 0.72, r * 0.42, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, Math.max(1.0, r * 0.13), 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'volcano': {
                // 81 Volcano: tall steep open-topped cone
                ctx.beginPath();
                ctx.moveTo(-r * 0.62,  r * 0.52);
                ctx.lineTo(-r * 0.18, -r * 0.52);
                ctx.moveTo( r * 0.18, -r * 0.52);
                ctx.lineTo( r * 0.62,  r * 0.52);
                ctx.stroke();
                // Subtle caldera rim dip
                ctx.beginPath();
                ctx.moveTo(-r * 0.18, -r * 0.52);
                ctx.quadraticCurveTo(0, -r * 0.34, r * 0.18, -r * 0.52);
                ctx.stroke();
                break;
            }
        }
        ctx.restore();
    }

    function _fmtLatLon(latRad, lonRad) {
        const latD = latRad * 180 / Math.PI;
        const lonD = lonRad * 180 / Math.PI;
        return Math.abs(latD).toFixed(1) + '\u00b0' + (latD >= 0 ? 'N' : 'S') + ', ' +
               Math.abs(lonD).toFixed(1) + '\u00b0' + (lonD >= 0 ? 'E' : 'W');
    }

    // ── Main Editor Modal ────────────────────────────────────────────────────

    function open(opts) {
        if (!window.WorldHexGrid || !window.TerrainEdits || !window.PlanetRenderer) return;
        const { hexId, worldData, seed, titleText, onApply } = opts;
        const bodyName = opts.bodyName || TerrainEdits.bodyNameOf(worldData);

        const existing = document.getElementById('world-hex-editor-modal');
        if (existing) existing.remove();

        const savedRec = TerrainEdits.load(hexId, bodyName);
        const resolved = TerrainEdits.resolveGridSymbols(worldData, seed, savedRec);
        const { grid, baseline, tzZones, stale, sampler } = resolved;
        const current = resolved.current.slice();
        const opened  = resolved.current.slice();   // the grid as it opened, for the Escape check

        // True when the grid differs from how it opened, i.e. there is
        // painting that Update World Image has not applied. Painting a hex and
        // undoing it leaves nothing to lose.
        function hasUnappliedPaint() {
            for (let c = 0; c < grid.cellCount; c++) {
                if (current[c] !== opened[c]) return true;
            }
            return false;
        }

        // Editor state
        let activeSym   = 'mountain';
        let brushMode   = '1';        // '1' | '7' | 'pick'
        let showZones   = !!tzZones;
        let hoveredCell = -1;
        let isPainting  = false;
        let isPanning   = false;
        let spaceDown   = false;
        let panStart    = null;
        let strokeSnap  = null;       // snapshot before drag stroke for single-step undo

        // Camera (net coordinates -> canvas CSS px)
        let zoom = 1.0;
        let panX = 0;
        let panY = 0;

        // Undo / redo stacks (each entry = Map<cellIdx, { prev, next }>)
        const undoStack = [];
        const redoStack = [];
        const MAX_UNDO  = 60;

        function countEdited() {
            let n = 0;
            for (let c = 0; c < grid.cellCount; c++) {
                if (current[c] !== baseline[c]) n++;
            }
            return n;
        }

        function buildSparseHexes() {
            const out = {};
            for (let c = 0; c < grid.cellCount; c++) {
                if (current[c] !== baseline[c]) {
                    out[grid.cells[c].id] = current[c];
                }
            }
            return out;
        }

        // ── DOM construction ─────────────────────────────────────────────────
        const modal = document.createElement('div');
        modal.id = 'world-hex-editor-modal';
        Object.assign(modal.style, {
            position: 'fixed', inset: '0', zIndex: '9600',
            background: 'rgba(6,10,16,0.96)',
            display: 'flex', flexDirection: 'column',
            fontFamily: '"Share Tech Mono","Courier New",monospace',
            color: '#c8d8e0', userSelect: 'none',
        });

        // Header bar
        const header = document.createElement('div');
        Object.assign(header.style, {
            display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap',
            padding: '10px 16px', background: '#0c131e',
            borderBottom: '1px solid #2b454c',
        });

        const titleEl = document.createElement('div');
        titleEl.textContent = (titleText || bodyName) + '  \u2014  T5 World Grid Editor';
        Object.assign(titleEl.style, { color: '#66fcf1', fontSize: '13px', letterSpacing: '0.04em' });

        const metaEl = document.createElement('div');
        metaEl.textContent = `Size ${sampler.flags.size}  \u00b7  N=${grid.N} (${grid.cellCount} hexes)`;
        Object.assign(metaEl.style, { color: '#7fa6ad', fontSize: '11px' });

        const editBadge = document.createElement('div');
        Object.assign(editBadge.style, {
            fontSize: '11px', padding: '2px 8px', borderRadius: '2px',
            border: '1px solid #35585c', color: '#9ee8e2', marginLeft: 'auto',
        });

        function updateEditBadge() {
            const n = countEdited();
            editBadge.textContent = n === 0 ? 'Unedited (procedural)' : `${n} hex${n === 1 ? '' : 'es'} edited`;
            editBadge.style.borderColor = n > 0 ? '#66fcf1' : '#35585c';
            undoBtn.disabled = undoStack.length === 0;
            redoBtn.disabled = redoStack.length === 0;
            undoBtn.style.opacity = undoBtn.disabled ? '0.4' : '1';
            redoBtn.style.opacity = redoBtn.disabled ? '0.4' : '1';
        }

        header.append(titleEl, metaEl, editBadge);
        modal.appendChild(header);

        // Staleness banner (if seed or fieldVersion changed since edits were saved)
        if (stale) {
            const banner = document.createElement('div');
            const reasons = [];
            if (stale.seedMismatch)  reasons.push('master seed changed');
            if (stale.fieldMismatch) reasons.push(`World Look changed (v${stale.savedFieldVersion} \u2192 v${sampler.flags.fieldVersion})`);
            banner.textContent = `\u26a0 Saved terrain edits were authored before ${reasons.join(' and ')}. Your saved hexes are kept; click Update World Image to re-stamp them.`;
            Object.assign(banner.style, {
                padding: '6px 16px', background: '#2e2412', color: '#f2c97d',
                borderBottom: '1px solid #6b5324', fontSize: '11px',
            });
            modal.appendChild(banner);
        }

        // Toolbar (palette + tools)
        const toolbar = document.createElement('div');
        Object.assign(toolbar.style, {
            display: 'flex', flexDirection: 'column', gap: '6px',
            padding: '8px 16px', background: '#0e1724',
            borderBottom: '1px solid #22383e',
        });

        // Row 1: 11 T5 symbol buttons
        const palRow = document.createElement('div');
        Object.assign(palRow.style, {
            display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center',
        });

        const symBtns = {};
        function syncPaletteButtons() {
            for (const sym of TerrainEdits.SYMBOLS) {
                const btn = symBtns[sym.key];
                const isAct = (brushMode !== 'pick' && activeSym === sym.key);
                btn.style.borderColor = isAct ? '#66fcf1' : '#2d474d';
                btn.style.background  = isAct ? '#173038' : '#0b121c';
                btn.style.color       = isAct ? '#ffffff' : '#a8c2c7';
            }
        }

        for (const sym of TerrainEdits.SYMBOLS) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.symKey = sym.key;
            btn.title = `${sym.code} ${sym.label} (${sym.group})`;
            Object.assign(btn.style, {
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '3px 8px 3px 5px', borderRadius: '3px',
                border: '1px solid #2d474d', background: '#0b121c',
                color: '#a8c2c7', cursor: 'pointer', fontFamily: 'inherit', fontSize: '11px',
            });

            // Mini vector icon badge
            const badge = document.createElement('canvas');
            badge.width = 24; badge.height = 18;
            const bCtx = badge.getContext('2d');
            bCtx.fillStyle = sym.fill;
            bCtx.fillRect(0, 0, 24, 18);
            bCtx.strokeStyle = 'rgba(0,0,0,0.45)';
            bCtx.strokeRect(0.5, 0.5, 23, 17);
            drawSymbolIcon(bCtx, sym.key, 12, 9, 7.5, sym.stroke);

            const lbl = document.createElement('span');
            lbl.textContent = `${sym.code} ${sym.label}`;
            btn.append(badge, lbl);

            btn.addEventListener('click', () => {
                activeSym = sym.key;
                if (brushMode === 'pick') brushMode = '1';
                syncPaletteButtons();
                syncToolButtons();
            });
            symBtns[sym.key] = btn;
            palRow.appendChild(btn);
        }
        toolbar.appendChild(palRow);

        // Row 2: Tools (brush, eyedropper, Fill All, Undo, Redo, Reset, Zoom, Tz zones)
        const toolRow = document.createElement('div');
        Object.assign(toolRow.style, {
            display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center',
        });

        const mkToolBtn = (label, title) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = label;
            if (title) b.title = title;
            Object.assign(b.style, {
                padding: '3px 9px', borderRadius: '2px',
                border: '1px solid #2d474d', background: '#0b121c',
                color: '#a8c2c7', cursor: 'pointer', fontFamily: 'inherit', fontSize: '11px',
            });
            return b;
        };

        const brush1Btn = mkToolBtn('1 Hex', 'Paint a single hex');
        const brush7Btn = mkToolBtn('7-Hex Brush', 'Paint target hex and its immediate neighbours');
        const pickBtn   = mkToolBtn('Eyedropper', 'Pick symbol from a hex (or right-click any hex)');
        const fillBtn   = mkToolBtn('Fill All', 'Fill the entire planet with the active symbol');
        const undoBtn   = mkToolBtn('Undo', 'Undo last edit (Ctrl+Z)');
        const redoBtn   = mkToolBtn('Redo', 'Redo (Ctrl+Y)');
        const resetBtn  = mkToolBtn('Reset All', 'Revert all hexes to the procedural world');
        const zoomOutBtn = mkToolBtn('\u2212', 'Zoom out');
        const zoom100Btn = mkToolBtn('100%', 'Reset zoom & pan');
        const zoomInBtn  = mkToolBtn('+', 'Zoom in');

        function syncToolButtons() {
            const setAct = (btn, on) => {
                btn.style.borderColor = on ? '#66fcf1' : '#2d474d';
                btn.style.background  = on ? '#173038' : '#0b121c';
                btn.style.color       = on ? '#66fcf1' : '#a8c2c7';
            };
            setAct(brush1Btn, brushMode === '1');
            setAct(brush7Btn, brushMode === '7');
            setAct(pickBtn,   brushMode === 'pick');
            zoom100Btn.textContent = Math.round(zoom * 100) + '%';
        }

        brush1Btn.addEventListener('click', () => { brushMode = '1'; syncToolButtons(); syncPaletteButtons(); });
        brush7Btn.addEventListener('click', () => { brushMode = '7'; syncToolButtons(); syncPaletteButtons(); });
        pickBtn.addEventListener('click',   () => { brushMode = 'pick'; syncToolButtons(); syncPaletteButtons(); });

        function pushUndo(diffMap) {
            if (!diffMap || diffMap.size === 0) return;
            undoStack.push(diffMap);
            if (undoStack.length > MAX_UNDO) undoStack.shift();
            redoStack.length = 0;
            updateEditBadge();
        }

        function doUndo() {
            const diff = undoStack.pop();
            if (!diff) return;
            for (const [c, rec] of diff.entries()) current[c] = rec.prev;
            redoStack.push(diff);
            updateEditBadge();
            draw();
        }

        function doRedo() {
            const diff = redoStack.pop();
            if (!diff) return;
            for (const [c, rec] of diff.entries()) current[c] = rec.next;
            undoStack.push(diff);
            updateEditBadge();
            draw();
        }

        undoBtn.addEventListener('click', doUndo);
        redoBtn.addEventListener('click', doRedo);

        fillBtn.addEventListener('click', () => {
            const sym = TerrainEdits.SYMBOL_BY_KEY[activeSym];
            if (!sym) return;
            if (!window.confirm(`Fill all ${grid.cellCount} hexes with "${sym.code} ${sym.label}"? (You can Undo this before applying.)`)) return;
            const diff = new Map();
            for (let c = 0; c < grid.cellCount; c++) {
                if (current[c] !== activeSym) {
                    diff.set(c, { prev: current[c], next: activeSym });
                    current[c] = activeSym;
                }
            }
            pushUndo(diff);
            draw();
        });

        resetBtn.addEventListener('click', () => {
            if (countEdited() === 0) return;
            const diff = new Map();
            for (let c = 0; c < grid.cellCount; c++) {
                if (current[c] !== baseline[c]) {
                    diff.set(c, { prev: current[c], next: baseline[c] });
                    current[c] = baseline[c];
                }
            }
            pushUndo(diff);
            draw();
        });

        const sep = () => {
            const s = document.createElement('span');
            Object.assign(s.style, { width: '1px', height: '16px', background: '#263d44', margin: '0 2px' });
            return s;
        };

        toolRow.append(brush1Btn, brush7Btn, pickBtn, sep(), fillBtn, resetBtn, sep(), undoBtn, redoBtn, sep(), zoomOutBtn, zoom100Btn, zoomInBtn);

        // Optional tidally locked zone overlay toggle
        if (tzZones) {
            const tzLabel = document.createElement('label');
            Object.assign(tzLabel.style, {
                display: 'inline-flex', alignItems: 'center', gap: '5px',
                fontSize: '11px', color: '#b8d0d6', marginLeft: '10px', cursor: 'pointer',
            });
            const tzChk = document.createElement('input');
            tzChk.type = 'checkbox';
            tzChk.checked = showZones;
            tzChk.addEventListener('change', () => { showZones = tzChk.checked; draw(); });
            tzLabel.append(tzChk, document.createTextNode('Show Baked / Twilight / Frozen Zones'));
            toolRow.appendChild(tzLabel);
        }

        toolbar.appendChild(toolRow);
        modal.appendChild(toolbar);

        // Canvas viewport container
        const stage = document.createElement('div');
        Object.assign(stage.style, {
            flex: '1 1 auto', position: 'relative', overflow: 'hidden',
            background: '#070c14', cursor: 'crosshair',
        });
        const canvas = document.createElement('canvas');
        Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
        stage.appendChild(canvas);
        modal.appendChild(stage);

        // Footer bar (hover status + Cancel / Apply)
        const footer = document.createElement('div');
        Object.assign(footer.style, {
            display: 'flex', alignItems: 'center', gap: '10px',
            padding: '10px 16px', background: '#0c131e',
            borderTop: '1px solid #2b454c',
        });

        const statusEl = document.createElement('div');
        statusEl.textContent = 'Click or drag to paint \u00b7 Right-click to pick symbol \u00b7 Scroll to zoom \u00b7 Middle-drag or Space+drag to pan';
        Object.assign(statusEl.style, { fontSize: '11px', color: '#8ab0b8', flex: '1 1 auto' });

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Cancel';
        Object.assign(cancelBtn.style, {
            padding: '6px 18px', background: 'transparent',
            border: '1px solid #45a29e', color: '#9ec5c8',
            cursor: 'pointer', fontFamily: 'inherit', fontSize: '12px',
        });

        const applyBtn = document.createElement('button');
        applyBtn.type = 'button';
        applyBtn.id = 'btn-world-hex-apply';
        applyBtn.textContent = 'Update World Image';
        Object.assign(applyBtn.style, {
            padding: '6px 20px', background: '#123e42',
            border: '1px solid #66fcf1', color: '#66fcf1',
            cursor: 'pointer', fontFamily: 'inherit', fontSize: '12px', fontWeight: 'bold',
        });

        footer.append(statusEl, cancelBtn, applyBtn);
        modal.appendChild(footer);

        // ── Coordinate transforms & rendering ────────────────────────────────
        let cssW = 800, cssH = 450, dpr = 1;

        function computeLayout() {
            const padX = 24, padY = 20;
            const availW = Math.max(100, cssW - padX * 2);
            const availH = Math.max(100, cssH - padY * 2);
            const baseScale = Math.min(availW / grid.netWidth, availH / grid.netHeight);
            const scale = baseScale * zoom;
            const originX = (cssW - grid.netWidth * scale) * 0.5 + panX;
            const originY = (cssH - grid.netHeight * scale) * 0.5 + panY;
            return { scale, originX, originY };
        }

        function screenToNet(sx, sy) {
            const { scale, originX, originY } = computeLayout();
            return [(sx - originX) / scale, (sy - originY) / scale];
        }

        function resizeCanvas() {
            const rect = stage.getBoundingClientRect();
            cssW = Math.max(300, Math.floor(rect.width));
            cssH = Math.max(200, Math.floor(rect.height));
            dpr  = Math.min(2, window.devicePixelRatio || 1);
            canvas.width  = Math.round(cssW * dpr);
            canvas.height = Math.round(cssH * dpr);
            draw();
        }

        function draw() {
            const ctx = canvas.getContext('2d');
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.fillStyle = '#070c14';
            ctx.fillRect(0, 0, cssW, cssH);

            const { scale, originX, originY } = computeLayout();
            const hexR = grid.hexRadius2D * scale;

            // 1. Fill & stroke every 2D net polygon
            for (let p = 0; p < grid.netPolys.length; p++) {
                const pr  = grid.netPolys[p];
                const sym = TerrainEdits.SYMBOL_BY_KEY[current[pr.cellIdx]] || TerrainEdits.SYMBOLS[3];
                const poly = pr.poly;

                ctx.beginPath();
                ctx.moveTo(originX + poly[0][0] * scale, originY + poly[0][1] * scale);
                for (let k = 1; k < poly.length; k++) {
                    ctx.lineTo(originX + poly[k][0] * scale, originY + poly[k][1] * scale);
                }
                ctx.closePath();

                ctx.fillStyle = sym.fill;
                ctx.fill();

                // Tidally locked zone tint overlay (non-destructive)
                if (showZones && tzZones) {
                    const z = tzZones[pr.cellIdx];
                    if (z === 'baked') {
                        ctx.fillStyle = 'rgba(255, 130, 30, 0.24)';
                        ctx.fill();
                    } else if (z === 'frozen') {
                        ctx.fillStyle = 'rgba(130, 195, 255, 0.26)';
                        ctx.fill();
                    }
                }

                // Hex border
                ctx.strokeStyle = 'rgba(0,0,0,0.34)';
                ctx.lineWidth   = Math.max(0.5, Math.min(1.2, hexR * 0.045));
                ctx.stroke();

                // Subtle cyan inner highlight on user-edited cells
                if (current[pr.cellIdx] !== baseline[pr.cellIdx]) {
                    ctx.strokeStyle = 'rgba(102,252,241,0.55)';
                    ctx.lineWidth   = Math.max(1.0, Math.min(2.0, hexR * 0.09));
                    ctx.stroke();
                }

                // Vector T5 symbol icon (draw when hex is big enough to read cleanly)
                if (hexR >= 5.5) {
                    const iconR = pr.isFull ? hexR * 0.56 : hexR * 0.40;
                    drawSymbolIcon(ctx, sym.key, originX + pr.cx * scale, originY + pr.cy * scale, iconR, sym.stroke);
                }
            }

            // 2. Crisp 20-triangle net boundaries
            ctx.strokeStyle = 'rgba(220,240,248,0.42)';
            ctx.lineWidth   = 1.1;
            for (let f = 0; f < grid.faces2D.length; f++) {
                const tri = grid.faces2D[f];
                ctx.beginPath();
                ctx.moveTo(originX + tri[0][0] * scale, originY + tri[0][1] * scale);
                ctx.lineTo(originX + tri[1][0] * scale, originY + tri[1][1] * scale);
                ctx.lineTo(originX + tri[2][0] * scale, originY + tri[2][1] * scale);
                ctx.closePath();
                ctx.stroke();
            }

            // 3. Hover highlight (all copies of hoveredCell across seams + 7-hex preview)
            if (hoveredCell >= 0) {
                const targets = (brushMode === '7')
                    ? [hoveredCell, ...grid.neighbors[hoveredCell]]
                    : [hoveredCell];
                ctx.strokeStyle = '#66fcf1';
                ctx.lineWidth   = 2.0;
                for (let t = 0; t < targets.length; t++) {
                    const polyIdxs = grid.cellToPolys[targets[t]];
                    for (let j = 0; j < polyIdxs.length; j++) {
                        const poly = grid.netPolys[polyIdxs[j]].poly;
                        ctx.beginPath();
                        ctx.moveTo(originX + poly[0][0] * scale, originY + poly[0][1] * scale);
                        for (let k = 1; k < poly.length; k++) {
                            ctx.lineTo(originX + poly[k][0] * scale, originY + poly[k][1] * scale);
                        }
                        ctx.closePath();
                        ctx.stroke();
                    }
                }
            }

            ctx.restore();
        }

        // ── Painting & interaction ───────────────────────────────────────────
        function paintCell(cellIdx, noDraw) {
            if (cellIdx < 0) return false;
            if (brushMode === 'pick') {
                activeSym = current[cellIdx];
                brushMode = '1';
                syncPaletteButtons();
                syncToolButtons();
                return;
            }
            const targets = (brushMode === '7')
                ? [cellIdx, ...grid.neighbors[cellIdx]]
                : [cellIdx];
            let changed = false;
            for (let i = 0; i < targets.length; i++) {
                const c = targets[i];
                if (current[c] !== activeSym) {
                    if (strokeSnap && !strokeSnap.has(c)) {
                        strokeSnap.set(c, { prev: current[c], next: activeSym });
                    } else if (strokeSnap) {
                        strokeSnap.get(c).next = activeSym;
                    }
                    current[c] = activeSym;
                    changed = true;
                }
            }
            if (changed && !noDraw) {
                updateEditBadge();
                draw();
            }
            return changed;
        }

        // A fast drag moves several cells between two mousemove events, so
        // the stroke is painted along the whole segment from the last point,
        // not just at each event's cell (a quick sweep used to leave gaps).
        // Sampled at a tenth of a cell's radius in net space, so a cell whose
        // corner the line only clips is still caught; samples that fall in
        // the gaps of the unfolded net hit no cell and are skipped.
        let strokeLast = null;   // [nx, ny] of the previous stroke point
        function paintSegment(x0, y0, x1, y1) {
            const step = grid.hexRadius2D * 0.1;
            const n = Math.min(20000, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
            let changed = false, prev = -2;
            for (let i = 1; i <= n; i++) {
                const t = i / n;
                const c = grid.hitTest2D(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
                if (c < 0 || c === prev) continue;
                prev = c;
                if (paintCell(c, true)) changed = true;
            }
            if (changed) {
                updateEditBadge();
                draw();
            }
        }

        function updateStatusForCell(cellIdx) {
            if (cellIdx < 0) {
                statusEl.textContent = 'Click or drag to paint \u00b7 Right-click to pick symbol \u00b7 Scroll to zoom \u00b7 Middle-drag or Space+drag to pan';
                return;
            }
            const cell = grid.cells[cellIdx];
            const sym  = TerrainEdits.SYMBOL_BY_KEY[current[cellIdx]];
            const ed   = current[cellIdx] !== baseline[cellIdx] ? '  [Edited]' : '';
            const tz   = (tzZones && tzZones[cellIdx]) ? `  \u00b7  ${tzZones[cellIdx].toUpperCase()}` : '';
            statusEl.textContent = `Hex ${cell.id}  \u00b7  ${_fmtLatLon(cell.lat, cell.lon)}  \u00b7  ${sym ? sym.code + ' ' + sym.label : current[cellIdx]}${tz}${ed}`;
        }

        function getCanvasCoords(e) {
            const r = canvas.getBoundingClientRect();
            return [e.clientX - r.left, e.clientY - r.top];
        }

        canvas.addEventListener('contextmenu', e => {
            e.preventDefault();
            const [sx, sy] = getCanvasCoords(e);
            const [nx, ny] = screenToNet(sx, sy);
            const c = grid.hitTest2D(nx, ny);
            if (c >= 0) {
                activeSym = current[c];
                if (brushMode === 'pick') brushMode = '1';
                syncPaletteButtons();
                syncToolButtons();
                updateStatusForCell(c);
            }
        });

        canvas.addEventListener('mousedown', e => {
            if (e.button === 1 || (e.button === 0 && spaceDown)) {
                isPanning = true;
                panStart = { x: e.clientX - panX, y: e.clientY - panY };
                stage.style.cursor = 'grabbing';
                e.preventDefault();
                return;
            }
            if (e.button !== 0) return;
            const [sx, sy] = getCanvasCoords(e);
            const [nx, ny] = screenToNet(sx, sy);
            const c = grid.hitTest2D(nx, ny);
            if (c >= 0 && brushMode === 'pick') {
                // The eyedropper picks and switches back to the brush; it must
                // not start a stroke, or dragging on paints the picked symbol.
                paintCell(c);
                updateStatusForCell(c);
                return;
            }
            if (c >= 0) {
                isPainting = true;
                strokeSnap = new Map();
                strokeLast = [nx, ny];
                paintCell(c);
                updateStatusForCell(c);
            }
        });

        canvas.addEventListener('mousemove', e => {
            if (isPanning && panStart) {
                panX = e.clientX - panStart.x;
                panY = e.clientY - panStart.y;
                draw();
                return;
            }
            const [sx, sy] = getCanvasCoords(e);
            const [nx, ny] = screenToNet(sx, sy);
            const c = grid.hitTest2D(nx, ny);
            if (isPainting) {
                if (strokeLast) paintSegment(strokeLast[0], strokeLast[1], nx, ny);
                else if (c >= 0) paintCell(c);
                strokeLast = [nx, ny];
            }
            if (c !== hoveredCell) {
                hoveredCell = c;
                updateStatusForCell(c);
                draw();
            }
        });

        // Leaving the canvas breaks the stroke's line: re-entering elsewhere
        // must not paint a straight line across where the pointer never was.
        canvas.addEventListener('mouseleave', () => { strokeLast = null; });

        function finishStroke() {
            if (isPainting && strokeSnap) {
                // Drop no-op entries where prev === next
                for (const [k, v] of strokeSnap.entries()) {
                    if (v.prev === v.next) strokeSnap.delete(k);
                }
                pushUndo(strokeSnap);
            }
            isPainting = false;
            strokeSnap = null;
            strokeLast = null;
            if (isPanning) {
                isPanning = false;
                panStart  = null;
                stage.style.cursor = spaceDown ? 'grab' : 'crosshair';
            }
        }

        const onWinMouseUp = () => finishStroke();
        const onWinResize  = () => resizeCanvas();
        const onKeyDown = e => {
            if (e.code === 'Space' && !spaceDown) {
                spaceDown = true;
                if (!isPanning) stage.style.cursor = 'grab';
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) doRedo(); else doUndo();
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                doRedo();
            } else if (e.key === 'Escape') {
                // Sean, 2026-12-15: Escape asks before throwing away painting
                // that has not been applied. Cancel stays a deliberate discard.
                if (hasUnappliedPaint() &&
                    !window.confirm('Discard your terrain painting? It has not been applied to the world image.')) {
                    return;
                }
                closeModal();
            }
        };
        const onKeyUp = e => {
            if (e.code === 'Space') {
                spaceDown = false;
                if (!isPanning) stage.style.cursor = 'crosshair';
            }
        };

        canvas.addEventListener('wheel', e => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.18 : (1 / 1.18);
            const nextZoom = Math.max(0.75, Math.min(6.0, zoom * factor));
            if (nextZoom === zoom) return;
            const [sx, sy] = getCanvasCoords(e);
            const { scale: oldS, originX: oldOX, originY: oldOY } = computeLayout();
            const nx = (sx - oldOX) / oldS;
            const ny = (sy - oldOY) / oldS;
            zoom = nextZoom;
            const { scale: newS, originX: newOX, originY: newOY } = computeLayout();
            panX += sx - (newOX + nx * newS);
            panY += sy - (newOY + ny * newS);
            syncToolButtons();
            draw();
        }, { passive: false });

        zoomInBtn.addEventListener('click', () => {
            zoom = Math.min(6.0, zoom * 1.25);
            syncToolButtons(); draw();
        });
        zoomOutBtn.addEventListener('click', () => {
            zoom = Math.max(0.75, zoom / 1.25);
            syncToolButtons(); draw();
        });
        zoom100Btn.addEventListener('click', () => {
            zoom = 1.0; panX = 0; panY = 0;
            syncToolButtons(); draw();
        });

        function closeModal() {
            window.removeEventListener('mouseup', onWinMouseUp);
            window.removeEventListener('resize',  onWinResize);
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup',   onKeyUp);
            modal.remove();
        }

        cancelBtn.addEventListener('click', closeModal);
        applyBtn.addEventListener('click', () => {
            const sparse = buildSparseHexes();
            if (Object.keys(sparse).length === 0) {
                TerrainEdits.clear(hexId, bodyName);
            } else {
                TerrainEdits.save(hexId, bodyName, sparse, {
                    sizeCode: sampler.flags.size,
                    N:        grid.N,
                    fieldVersion: sampler.flags.fieldVersion,
                });
            }
            closeModal();
            if (typeof onApply === 'function') onApply();
        });

        window.addEventListener('mouseup', onWinMouseUp);
        window.addEventListener('resize',  onWinResize);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup',   onKeyUp);

        document.body.appendChild(modal);
        syncPaletteButtons();
        syncToolButtons();
        updateEditBadge();
        resizeCanvas();
    }

    const api = { open, drawSymbolIcon };
    if (typeof window !== 'undefined') window.WorldHexEditor = api;
    return api;
})();
