// =============================================================================
// SYSTEM_VIEWER.JS  —  Orrery Overlay
// Triggered when user scrolls past max map zoom.
// Supports MgT2E, CT, and T5 systems via normalisation.
// Exposes window.SystemViewer  { open, close, isOpen, handleWheel }
//
// Zoom model: SEMANTIC ZOOM — orbital radii scale with _viewZoom. Stars stay
// constant in screen pixels. In the live viewer worlds, moons and rings grow
// with zoom past 1 (_bodyGrowth); off-screen snapshots (the exporters' orrery
// image) keep the fixed sizes.
// =============================================================================

'use strict';

const SystemViewer = (() => {

    // ── State ─────────────────────────────────────────────────────────────────
    let _lightMode = false;   // mirrors window.printMode at open() time

    let _overlay   = null;
    let _orrCanvas = null;
    let _orrCtx    = null;
    let _sys       = null;   // normalised system object
    let _hexId     = null;   // hex currently shown in the orrery
    let _tooltip   = null;
    let _hitBodies = [];

    // Objects the user placed on orbits (js/orbit_objects.js): Map world → [record].
    // Null in the exporters' image, which never shows them (Sean, 2026-12-27).
    let _objects     = null;
    let _hideObjects = false;
    let _placing     = null;   // while the user clicks an object's place, see _startPlacing
    let _orbitPicks  = [];     // the orbits drawn in the last frame that a click can snap to
    let _objPanel    = null;

    let _canvasW = 0;
    let _canvasH = 0;

    // Covers the worst realistic case: a tight companion pair (~0.05 AU) rendered
    // alongside a Far companion star (~300 AU) needs ~1900x to visually separate.
    const _MAX_ZOOM = 5000;

    // Dashed-stroke cost scales with circumference (canvas has to walk the whole path
    // to place each dash), so an orbit ring keeps costing more as _viewZoom grows —
    // unlike a plain stroke, which is cheap regardless of radius. At deep zoom a wide
    // companion's ring can reach into the hundreds of thousands of pixels, driving dash
    // segment counts high enough to freeze the render loop (confirmed empirically: a
    // 60-tick zoom-in froze the tab for 13+ minutes before this guard was added). Past
    // this radius the ring is also many multiples of any plausible viewport, so skipping
    // it costs nothing visually. ~80,000px keeps dash segments under ~50k/frame
    // ((2*pi*r)/10) — the ring stays visible at the pre-existing 200x zoom ceiling
    // (~57k px worst case), so this doesn't change behaviour below that; it only kicks
    // in at the deeper zoom this cap increase now allows.
    const _MAX_DASHED_RING_RADIUS = 80000;

    let _viewZoom = 1.0;
    let _viewOffX = 0;
    let _viewOffY = 0;

    let _dragging = false;
    let _dragLast = null;

    // Tilted view (2026-12-24): holding the right button leans and spins the orbit
    // plane. No perspective, so zoom, pan and follow (all in screen px) work on it
    // unchanged, and the orbit layout is the flat one. Bodies stay round and full
    // size. 0/0 is the flat view, drawn exactly as before. Display only, never saved.
    // 90 degrees is edge-on, and past it the orbits are seen from below, up to straight
    // below at 180. Exactly edge-on is stepped over: a plane with no height can't be drawn
    // on or pointed at.
    const _MAX_TILT = Math.PI;
    const _EDGE_ON  = 0.3 * Math.PI / 180;   // nearest the tilt comes to 90 degrees
    const _TILT_PER_PX = 0.4 * Math.PI / 180;
    let _tilt = 0;            // radians from straight down
    let _spin = 0;            // radians, clockwise on screen
    let _tilting = null;      // { x, y }: last pointer position of a right-drag
    let _swallowMenu = false; // a right-drag may end off the canvas: no browser menu there
    let _tiltSlider = null;
    let _bodyQueue = null;    // tilted: bodies waiting to be drawn, far to near
    let _starLines = null;    // tilted: star index → lines round it, redrawn where they pass in front

    let _linearScale = false;
    let _orbitOpacity = 0.25;

    let _hideMoons              = false;
    let _hideHZ                 = false;
    let _hideMainworldHighlight = false;

    // Simple orbits (Sean, 2026-12-24): every orbit drawn as a plain circle in one plane, so
    // none cross. Changes the drawing only: each body keeps its true direction from its star,
    // and Distances and the hover details keep the recorded orbit. Remembered in this
    // browser, never in the map file; GIFs and exported orrery images follow it.
    const _SIMPLE_KEY = 'traveller_orrery_simple_orbits';
    let _simpleOrbits = false;
    try { _simpleOrbits = localStorage.getItem(_SIMPLE_KEY) === '1'; } catch (e) { /* storage blocked */ }

    // Zooming into a world (Sean, 2026-12-05, after Navigator's system view):
    // worlds grow with zoom; the world zoomed toward is followed and glides to
    // the screen centre; once it reaches the globe's opening size the globe
    // opens. Display only.
    let _growBodies  = true;   // live viewer; render states without it draw fixed sizes
    let _follow      = null;   // { body, ax, ay, startZoom }: followed world/moon, screen anchor, and zoom when follow began
    // Linear scale: the zoom bodies grow from, set when following begins. It
    // outlives the follow (a pan, or the world orbiting out of view, ends the
    // follow but must not snap every body back to 1x); cleared once zoomed
    // back out to it (growth is 1 there anyway) and whenever the view resets.
    let _growBase    = null;
    let _globeArmed  = true;   // false after a size hand-off until the world is below that size again

    // Seamless hand-off (2026-12-06, globe next step 3): once the followed
    // rocky world has grown, it is drawn as the planet the globe opens on
    // (ApproachViewer.renderOpeningDisc) instead of a flat disc. Display only.
    let _planetDiscs = true;   // live viewer; render states without it keep flat discs
    let _discCache   = null;   // { body, hexId, r, canvas } | { body, hexId, failed }
    let _discRenders = 0;      // renderOpeningDisc calls, for the check
    const DISC_SWITCH_R  = 24;     // CSS px radius where the planet starts to show
    const DISC_SOLID_R   = 36;     // ...and from here it is wholly the planet
    const DISC_AHEAD     = 1.6;    // render this much bigger than drawn, to re-render rarely
    const DISC_PREVIEW_PX = 20000; // sphere pixels at most: the globe's own preview budget

    // Shaded looks (Sean, 2026-12-24: "B, real faces"): bodies wear their own faces,
    // lit by their star; belts are rocks; richer stars and sky. Display only.
    let _shaded     = true;    // live viewer; render states without it keep the plain look (players' exports below Full UWP)
    let _lookHex    = null;    // hex whose faces and sky to draw when it isn't _hexId (the exporters' image)
    let _faces      = new WeakMap();   // body → { r, canvas } (canvas null: a plain disc)
    let _faceBudget = Infinity;        // rocky faces that may still be rendered this frame
    let _faceRenders = 0;              // for the check
    let _sky        = null;    // { key, canvas }

    let _animFrameId   = null;
    let _lastFrameTime = 0;

    // In-game clock
    let _gameYear        = 0;
    let _gameDay         = 1;    // float, range [1, 366)
    let _speedDaysPerSec = 2;    // in-game days advancing per real second

    // DOM refs updated each frame
    let _yearInput = null;
    let _dayInput  = null;

    let _paused   = false;
    let _pauseBtn = null;

    const GOLDEN = 2.39996;   // golden angle (rad) for spiral angular spacing

    // ── Fallback orbit→AU table ───────────────────────────────────────────────
    const _FALLBACK_ORBIT_AU = [
        0, 0.2, 0.4, 0.7, 1.0, 1.6, 2.8, 5.2, 10.0, 20.0, 40.0, 77.0, 154.0, 308.0
    ];

    // ── Spectral type colours ─────────────────────────────────────────────────
    const _STAR_COLORS = {
        O: '#9bb0ff', B: '#aabfff', A: '#cad7ff',
        F: '#f8f7ff', G: '#fff4ea', K: '#ffd2a1',
        M: '#ffcc6f', D: '#dce0ff', BD: '#a56432'
    };
    // Darker, saturated equivalents for white-background mode (originals wash out).
    const _STAR_COLORS_LIGHT = {
        O: '#3a5cc2', B: '#5070cc', A: '#6080b8',
        F: '#b88a00', G: '#c86800', K: '#c04800',
        M: '#b82800', D: '#6070a0', BD: '#7a4010'
    };

    // ── Body sizes (stars fixed; worlds scaled by _bodyGrowth when drawn) ─────

    function _starBodyRadius(s) {
        const cls = s.sClass || 'V';
        if (cls === 'Ia' || cls === 'Ib') return 28;
        if (cls === 'II' || cls === 'III') return 22;
        if (cls === 'IV') return 16;
        if (s.sType === 'BD') return 6;
        if (s.sType === 'D')  return 5;
        if (s.sType === 'M')  return 8;
        if (s.sType === 'K')  return 10;
        return 14;
    }

    // How much worlds, moons and rings are scaled at the current zoom: 1 up to
    // zoom 1 (today's fixed sizes), then sub-linearly (zoom^0.65) so zooming in
    // expands the space between orbits faster than the planets grow, while worlds
    // and their moon systems still enlarge steadily toward the globe hand-off.
    // In linear (true scale) mode, zooming in to separate inner orbits from distant
    // outer bodies requires large zoom factors (20x-100x+); keep bodies at 1x while
    // browsing and only grow relative to _growBase (the zoom when following began).
    const _BODY_GROWTH_EXP = 0.65;
    function _bodyGrowth() {
        if (!_growBodies) return 1;
        if (_linearScale) {
            if (_growBase == null) return 1;
            const base = _growBase || 1;
            return Math.pow(Math.max(1, _viewZoom / base), _BODY_GROWTH_EXP);
        }
        return Math.pow(Math.max(1, _viewZoom), _BODY_GROWTH_EXP);
    }

    // ── No-overlap ring layout (2026-12-08, Sean: "We should never have systems
    // that look like this. Those bodies are overlapping one another!") ───────
    // The log scale puts orbits wherever log(1 + AU) says, but bodies are drawn at
    // fixed pixel sizes (plus their moons and rings), so tight systems — every
    // late M dwarf, whose whole system fits inside 0.03 AU — piled their worlds
    // on top of each other and on the star. Zooming never helped: orbits and
    // bodies grow by the same factor. Display only: AU, periods and the data are
    // untouched; only where each ring is DRAWN moves.
    //
    // In the log view each orbit is pushed out until it clears the one inside it
    // by both bodies' reach (disc, mainworld ring, moons, rings) plus a gap, and
    // the first clears the star. Rings that far apart can't overlap at any orbital
    // angle. If that layout would overflow the view, the bodies (not the star) are
    // scaled down by _bodyFit until it fits. Linear (true scale) is left alone.
    const _NO_OVERLAP  = true;
    const _LAYOUT_GAP  = 3;     // px between neighbouring bodies' outer edges (scaled with bodies)
    const _BELT_REACH  = 4;     // px either side of a belt's dashed line
    const _MIN_BODY_FIT = 0.5;  // never shrink bodies further than this (past it, the view overflows)
    const _STAR_CLEAR  = 1.5;   // keep clear of a star's disc and the bright core of its glow
    let _bodyFit = 1;           // set per frame by _drawOrrery; 1 = full size
    let _crossBodies = new Set();   // worlds drawn crossing other orbits, and their moons, for debugDisc
    let _drawnOrbits = [];      // { name, r, e, trueE } per world orbit, for debugDisc
    let _layoutFit = null;      // { sys, key, R, fit, cap, crossers }: _drawOrrery's solved layout, checked against sys and key on every use

    // Moon slots, outward: unscaled distance from the planet's centre and disc
    // radius. Neighbouring slots are 6 px apart, which only fits two 3 px moons;
    // a 5 px mainworld moon gets 2 px more on each side so it never touches them.
    // T5 moons sit by orbit letter (`ring`, _t5MoonRings); others by list order.
    function _moonSlots(w) {
        const baseR = _worldBodyRadius(w);
        const moons = (w.moons || []).filter(m => m.type !== 'Empty');
        const slotOf = (m, mi) => (m.ring != null ? m.ring : mi);
        const mwSlots = moons.filter(m => m.type === 'Mainworld' && m.size !== 'R')
                             .map((m) => slotOf(m, moons.indexOf(m)));
        return moons.map((m, mi) => {
            const slot = slotOf(m, mi);
            const isMW = m.type === 'Mainworld' && m.size !== 'R';
            const before = mwSlots.filter(s => s < slot).length;
            return {
                moon: m, mi,
                dist: baseR + 10 + slot * 6 + 4 * before + (isMW ? 2 : 0),
                r:    m.size === 'R' ? 0 : (isMW ? 5 : 3),
            };
        });
    }

    // How far from its centre a world's drawing reaches, in px, at body scale gs.
    function _worldReach(w, gs) {
        const baseR = _worldBodyRadius(w);
        let reach = baseR * gs + ((w.type === 'Mainworld' && !_hideMainworldHighlight) ? 6.5 : 0);
        if (!_hideMoons) {
            _moonSlots(w).forEach(s => {
                const extra = (s.moon.type === 'Mainworld' && !_hideMainworldHighlight) ? 4 : 0.5;
                reach = Math.max(reach, (s.dist + s.r) * gs + extra);
            });
            const nRings = (w.rings || []).length;
            if (nRings) reach = Math.max(reach, (baseR + 6 + (nRings - 1) * 5) * gs + 1);
        }
        return reach;
    }

    // items [{ key, nat, reach, e, peri }] in px. Each ring keeps its natural radius
    // unless that is too close to the one inside it. Returns the radii, the outer edge,
    // and [natural, drawn] pairs for mapping other radii (the HZ band).
    // An elliptical orbit (e > 0, semi-major axis = the ring radius, star at a focus)
    // is nearer the star on one side than the other, so the clearance is kept
    // direction by direction: `edge` is how far out the space is taken at each angle.
    // Reach is measured across the orbit line, which is slanted there by `cos`.
    const _EDGE_N = 72;
    function _orbitProfile(e, peri) {
        const f = new Float64Array(_EDGE_N).fill(1), cos = new Float64Array(_EDGE_N).fill(1);
        if (e > 0) for (let i = 0; i < _EDGE_N; i++) {
            const c = Math.cos(i * 2 * Math.PI / _EDGE_N - peri);
            f[i]   = (1 - e * e) / (1 + e * c);
            cos[i] = (1 + e * c) / Math.sqrt(1 + e * e + 2 * e * c);
        }
        return { f, cos };
    }
    // `outer` is the farthest reach from the star; `span` is the half-height a view
    // needs, when it is `wide` times as far across as it is high.
    function _pushRings(items, innerR, gap, wide = 1) {
        const sorted = items.slice().sort((a, b) => (a.nat - b.nat) || ((a.au ?? Infinity) - (b.au ?? Infinity)));   // stable: AU then list order on ties
        const radii = new Map();
        const pairs = [[0, 0]];
        const ecc   = new Map();   // key → eccentricity as drawn
        const edge  = new Float64Array(_EDGE_N).fill(innerR + gap);
        let outer = innerR, span = innerR;
        sorted.forEach(it => {
            const { f, cos } = _orbitProfile(it.e || 0, it.peri || 0);
            let r = it.nat;
            for (let i = 0; i < _EDGE_N; i++) r = Math.max(r, (edge[i] + it.reach / cos[i]) / f[i]);
            let far = 0;
            for (let i = 0; i < _EDGE_N; i++) {
                edge[i] = r * f[i] + (it.reach + gap) / cos[i];
                far     = Math.max(far, r * f[i] + it.reach / cos[i]);
            }
            radii.set(it.key, r);
            ecc.set(it.key, it.e || 0);
            pairs.push([it.nat, r]);
            it.far = far;
            outer  = Math.max(outer, far);
            if (it.e > 0) {
                for (let i = 0; i < _EDGE_N; i++) {
                    const a = i * 2 * Math.PI / _EDGE_N;
                    span = Math.max(span, r * f[i] * Math.abs(Math.sin(a)) + it.reach,
                                    (r * f[i] * Math.abs(Math.cos(a)) + it.reach) / wide);
                }
            } else span = Math.max(span, far);
        });
        return { radii, ecc, outer, span, pairs };
    }

    // Worlds whose recorded orbit really crosses another round the same star. Those are
    // drawn crossing (Sean, 2026-12-24) and take no part in the no-overlap pass, which is
    // about bodies drawn too big for their spacing. `orbits`: [{ body, au, e, star }] round
    // one star. All point the same way, so two of them cross exactly when their nearest and
    // farthest points come in opposite orders. The more stretched world of a pair is the one
    // that crosses. Nearly round orbits (under _CROSS_E) are pushed clear as before, or
    // worlds sharing an orbit would sit on each other; a companion star is never let through.
    const _CROSS_E = 0.1;
    function _findCrossers(orbits) {
        const out = new Set();
        const near = o => o.au * (1 - o.e), far = o => o.au * (1 + o.e);
        let left = orbits.slice();
        for (;;) {
            let worst = null;
            for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) {
                const a = left[i], b = left[j];
                if ((near(a) - near(b)) * (far(a) - far(b)) > 0) continue;
                [a, b].filter(o => !o.star && o.e >= _CROSS_E).forEach(o => { if (!worst || o.e > worst.e) worst = o; });
            }
            if (!worst) return out;
            out.add(worst.body);
            left = left.filter(o => o !== worst);
        }
    }

    // Places the crossing worlds among an existing layout: the nearest and farthest points
    // go where their true distances fall between the other orbits' nearest and farthest
    // points, so a drawn orbit crosses a neighbour exactly when the real one does.
    // items: [{ key, au, e, reach }]; `placed`: [{ au, trueE, r, e }] already laid out.
    function _placeCrossers(lay, items, placed, core, gap, fallbackR, wide) {
        const lg = au => Math.log(1 + Math.max(au, 0) / _NAV.logAu);
        const mapper = side => {
            const knots = [[0, core]];
            placed.map(p => [lg(p.au * (1 + side * p.trueE)), p.r * (1 + side * p.e)])
                  .sort((a, b) => a[0] - b[0])
                  .forEach(k => { const l = knots[knots.length - 1]; if (k[0] > l[0] && k[1] > l[1]) knots.push(k); });
            if (knots.length === 1) knots.push([lg(items[0].au), Math.max(fallbackR, core + gap)]);
            const [xl, yl] = knots[knots.length - 1];
            return x => {
                if (x >= xl) return yl + (x - xl) * (yl - core) / xl;
                const i = knots.findIndex(k => k[0] > x), [x0, y0] = knots[i - 1], [x1, y1] = knots[i];
                return y0 + (x - x0) / (x1 - x0) * (y1 - y0);
            };
        };
        const nearR = mapper(-1), farR = mapper(1);
        items.forEach(it => {
            const rp = Math.max(nearR(lg(it.au * (1 - it.e))), core + gap + it.reach);
            const ra = Math.max(farR(lg(it.au * (1 + it.e))), rp);
            lay.radii.set(it.key, (rp + ra) / 2);
            lay.ecc.set(it.key, (ra - rp) / (ra + rp));
            lay.outer = Math.max(lay.outer, ra + it.reach);
            lay.span  = Math.max(lay.span, Math.sqrt(rp * ra) + it.reach, (ra + it.reach) / wide);
        });
    }

    // Navigator's layout constants (ss6_navigator SystemViewStyle), as fractions of the
    // view radius: Navigator's outer orbit is 10 units, inner 2, min gap 0.55, etc.
    const _NAV = { inner: 0.2, minGap: 0.055, logAu: 0.1,
                   compInnerGap: 0.035, compGap: 0.03, compSpan: 0.09, compOutsideGap: 0.06 };

    // Navigator's SystemLayout.OrbitRadii: log(1 + AU / 0.1) normalised to the
    // outermost, spread from inner to outer, at least minGap apart, squeezed back
    // inside outer if the gaps pushed past it. sortedAu ascending; px in, px out.
    function _navOrbitRadii(sortedAu, inner, outer, minGap) {
        const n = sortedAu.length, radii = new Array(n).fill(0);
        if (!n) return radii;
        if (outer < inner) outer = inner;
        const a0 = _NAV.logAu;
        const maxLog = Math.log(1 + Math.max(sortedAu[n - 1], 1e-4) / a0);
        for (let i = 0; i < n; i++) {
            const t = maxLog > 0 ? Math.log(1 + Math.max(sortedAu[i], 0) / a0) / maxLog : 1;
            radii[i] = n === 1 ? (inner + outer) / 2 : inner + (outer - inner) * t;
        }
        if (n > 1) radii[0] = Math.min(radii[0], inner);
        radii[0] = Math.max(radii[0], inner);
        for (let i = 1; i < n; i++) radii[i] = Math.max(radii[i], radii[i - 1] + minGap);
        const last = radii[n - 1];
        if (last > outer && last > inner) {
            const k = (outer - inner) / (last - inner);
            for (let i = 0; i < n; i++) radii[i] = inner + (radii[i] - inner) * k;
        }
        return radii;
    }

    // Navigator's RadiusAmongWorlds: a companion's radius between its neighbours' by log AU.
    function _navAmongWorlds(au, wl, radii, inner) {
        if (!wl.length || au <= (wl[0].au || 0)) return inner;
        for (let i = 1; i < wl.length; i++) {
            const a1au = wl[i].au || 0;
            if (au > a1au) continue;
            const a0 = Math.log(1 + (wl[i - 1].au || 0)), a1 = Math.log(1 + a1au);
            const t = a1 > a0 ? (Math.log(1 + au) - a0) / (a1 - a0) : 0.5;
            return radii[i - 1] + (radii[i] - radii[i - 1]) * t;
        }
        return radii[radii.length - 1];
    }

    // A natural radius through the layout's (natural → drawn) pairs: linear
    // between them, a plain shift past the last.
    function _mapRadius(pairs, x) {
        for (let i = 1; i < pairs.length; i++) {
            const [n1, d1] = pairs[i];
            if (x <= n1) {
                const [n0, d0] = pairs[i - 1];
                return n1 > n0 ? d0 + (x - n0) / (n1 - n0) * (d1 - d0) : d1;
            }
        }
        const [nl, dl] = pairs[pairs.length - 1];
        return dl + (x - nl);
    }

    function _worldBodyRadius(w) {
        if (w.type === 'Gas Giant') {
            if (w.ggType === 'GL') return 14;
            if (w.ggType === 'GM') return 10;
            return 8;
        }
        if (w.type === 'Mainworld') return 8;
        if (w.worldType === 'Worldlet') return 3;
        return 5;
    }

    // ── Colour helpers ────────────────────────────────────────────────────────

    function _starColor(s) {
        const map = _lightMode ? _STAR_COLORS_LIGHT : _STAR_COLORS;
        return map[s.sType] || (_lightMode ? '#606060' : '#ffffff');
    }

    function _worldColor(w) {
        if (w.type === 'Gas Giant') {
            if (w.ggType === 'GL') return '#c8a97a';
            if (w.ggType === 'GM') return '#d4b98a';
            return '#e0cc9a';
        }
        if (w.type === 'Mainworld')      return '#4fc3a1';
        if (w.type === 'Planetoid Belt') return '#888888';
        return '#a0a0b0';
    }

    // ── Orbit / AU helpers ────────────────────────────────────────────────────

    function _orbitToAU(orbitId) {
        const tbl = (window.MgT2EData && window.MgT2EData.stellar && window.MgT2EData.stellar.orbitAu)
                    || _FALLBACK_ORBIT_AU;
        const idx  = Math.floor(orbitId);
        const frac = orbitId - idx;
        const max  = tbl.length - 1;
        const lo   = tbl[Math.min(idx, max)];
        const hi   = idx < max ? tbl[idx + 1] : lo;
        return lo + frac * (hi - lo);
    }

    // Returns the AU distance of a companion star, supporting normalised orbitAU
    // (set by CT/T5 normalisers) or falling back to _orbitToAU(s.orbitId).
    function _starCompanionAU(s) {
        return (s.orbitAU !== undefined && s.orbitAU !== null)
            ? s.orbitAU
            : _orbitToAU(s.orbitId || 0.5);
    }

    function _logR(au, maxAU, maxPx) {
        if (au <= 0 || maxAU <= 0 || maxPx <= 0) return 0;
        return maxPx * Math.log(1 + au) / Math.log(1 + maxAU);
    }

    function _scaleR(au, maxAU, maxPx) {
        return _linearScale
            ? (maxAU > 0 ? maxPx * (au / maxAU) : 0)
            : _logR(au, maxAU, maxPx);
    }

    // ── Deterministic epoch hash ──────────────────────────────────────────────
    // FNV-1a body + MurmurHash3 finalizer for full avalanche.
    // Without the finalizer, keys differing only in a trailing digit (e.g. ':0'
    // vs ':1') produce raw hash values that differ by only ~16 million, causing
    // all moons of a planet to cluster at nearly the same angle.
    function _hashEpoch(key) {
        let h = 2166136261;
        for (let i = 0; i < key.length; i++) {
            h ^= key.charCodeAt(i);
            h  = Math.imul(h, 16777619) >>> 0;
        }
        h ^= h >>> 16;
        h  = Math.imul(h, 0x85ebca6b) >>> 0;
        h ^= h >>> 13;
        h  = Math.imul(h, 0xc2b2ae35) >>> 0;
        h ^= h >>> 16;
        return (h / 0x100000000) * 2 * Math.PI;
    }

    // ── Physical period helpers ───────────────────────────────────────────────

    // Kepler's 3rd law: period in years for au (AU) around starMass (M☉).
    function _keplerYears(au, starMass) {
        if (au <= 0 || starMass <= 0) return 1;
        return Math.sqrt(Math.pow(au, 3) / starMass);
    }

    // Period in years for a normalised world object.
    function _worldPeriodYears(w, starMass) {
        if (w.periodYears && w.periodYears > 0) return w.periodYears;
        return _keplerYears(w.au || 1, starMass || 1);
    }

    // Where the orrery's date puts a star or world on its orbit. One definition,
    // shared by the drawing and the Distances window so they can never disagree.
    // `wIdx`: the world's index in the non-Empty world list.
    function _elapsedYears() {
        return _gameYear + (_gameDay - 1) / 365.25;
    }

    // ── Elliptical orbits (Sean, 2026-12-24) ─────────────────────────────────
    // MgT2E and AoW record an eccentricity for worlds and companion stars; the
    // other editions record none and keep circles. No edition records which way
    // an orbit points, so that is a display-only direction from the same kind of
    // hash as the starting angle: never printed or exported as data.

    // Belts are drawn as round bands. Capped below 1, where an orbit stops closing.
    function _eccOf(body) {
        const e = _isBeltBody(body) ? 0 : Number(body.eccentricity);
        return e > 0 ? Math.min(e, 0.95) : 0;
    }

    // The eccentricity to draw with; _eccOf is the recorded one.
    function _shownEcc(body) {
        return _simpleOrbits ? 0 : _eccOf(body);
    }

    // Direction of an orbit's nearest point to its star: left or right, the same for
    // everything round one star. Pointing the same way lets the ellipses nest, and lying
    // along the screen's long side gives them room; pointing each its own way left so
    // little that the log view had to round them nearly to circles.
    function _periAngle(body) {
        const star = body.orbitType === 'P-Type' ? 0 : (body.parentStarIdx ?? 0);
        return _hashEpoch(_hexId + ':peri:' + star) < Math.PI ? 0 : Math.PI;
    }

    // Distance from the star over the semi-major axis, at `nu` past the nearest point.
    function _ellipseF(e, nu) {
        return e > 0 ? (1 - e * e) / (1 + e * Math.cos(nu)) : 1;
    }

    // Kepler's equation: mean anomaly → true anomaly, so a world runs fastest
    // where it is nearest its star.
    function _trueAnomaly(M, e) {
        const m = Math.atan2(Math.sin(M), Math.cos(M));
        let E = e > 0.8 ? Math.PI * Math.sign(m) : m;
        for (let i = 0; i < 30; i++) {
            const d = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
            E -= d;
            if (Math.abs(d) < 1e-10) break;
        }
        return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
    }

    // `mean`: the angle a circular orbit would be at.
    function _orbitAngle(mean, e, peri) {
        return e > 0 ? peri + _trueAnomaly(mean - peri, e) : mean;
    }

    // ── Tilted view ───────────────────────────────────────────────────────────

    // Orbit-plane offset → screen offset, plus z: how much nearer the viewer it is.
    // `lean` (optional): the orbit's own lean out of the plane, see _worldLean.
    function _project(x, y, lean) {
        const p = _leanPoint(x, y, lean);
        const c = Math.cos(_spin), s = Math.sin(_spin), ct = Math.cos(_tilt), st = Math.sin(_tilt);
        const across = p.x * c - p.y * s, down = p.x * s + p.y * c;
        return { x: across, y: down * ct - p.h * st, z: down * st + p.h * ct };
    }

    // ── Leaning orbits (Sean, 2026-12-24) ─────────────────────────────────────
    // An MgT2E "Inclined" world records how far its orbit leans out of the plane the
    // others share. The rules don't say which way, so the app picks the line it leans
    // about (Sean's OK), fixed for each world like its starting angle. Belts stay flat.
    // Returns { inc, node } in radians, or null for an orbit in the plane.
    function _worldLean(w, wIdx) {
        const deg = _isBeltBody(w) ? 0 : Number(w.inclination);
        return deg > 0 ? { inc: deg * Math.PI / 180, node: _hashEpoch(_hexId + ':node:' + wIdx) } : null;
    }

    // The same for a secondary or companion star given an inclination by hand (Sean,
    // 2026-12-24; no edition rolls one). Whatever goes round that star is carried up and
    // down with it, and its worlds' orbits stay level with the main plane unless they
    // lean themselves: an inclination is always measured from that one plane.
    function _starLean(s, sIdx) {
        const deg = sIdx > 0 ? Number(s.inclination) : 0;
        return deg > 0 ? { inc: deg * Math.PI / 180, node: _hashEpoch(_hexId + ':starnode:' + sIdx) } : null;
    }

    // A point on a leaning orbit, given where it would be with the orbit laid flat.
    // `h` is its height above the plane.
    function _leanPoint(x, y, lean) {
        if (!lean) return { x, y, h: 0 };
        const c = Math.cos(lean.node), s = Math.sin(lean.node);
        const along = x * c + y * s, off = y * c - x * s, up = off * Math.sin(lean.inc), k = off * Math.cos(lean.inc);
        return { x: along * c - k * s, y: along * s + k * c, h: up };
    }

    // The lean as drawn. The view from straight above keeps every orbit laid flat, since
    // its no-overlap layout and true shapes depend on that; the lean comes in over the
    // first _LEAN_FULL of tilt and is exact from there on. The Distances window always
    // uses the true lean.
    const _LEAN_FULL = 20 * Math.PI / 180;
    function _drawnLean(lean) {   // from _worldLean or _starLean
        if (!lean || !_tilt || _simpleOrbits) return null;
        const t = Math.min(1, _tilt / _LEAN_FULL);
        return { inc: lean.inc * t * t * (3 - 2 * t), node: lean.node };
    }

    // How a leaning orbit's plane faces the viewer. `k`: its narrowest scale on screen.
    // `front`: the screen direction in which it comes toward the viewer.
    function _planeFacing(lean) {
        if (!lean) {   // seen from below, the far half is the lower one
            const c = Math.cos(_tilt);
            return { k: Math.abs(c), front: c < 0 ? -Math.PI / 2 : Math.PI / 2 };
        }
        const p = _project(1, 0, lean), q = _project(0, 1, lean);
        const det = p.x * q.y - p.y * q.x, sg = det < 0 ? -1 : 1;
        return { k: Math.abs(det), front: Math.atan2(sg * (p.x * q.z - q.x * p.z), sg * (p.z * q.y - q.z * p.y)) };
    }

    // Runs `draw` with (0, 0) at (cx, cy) and the orbit plane laid onto the screen.
    // A path built inside keeps its shape afterwards, so stroke it outside to keep
    // the line an even width.
    function _inPlane(ctx, cx, cy, draw, lean) {
        const p = _project(1, 0, lean), q = _project(0, 1, lean);
        ctx.save();
        ctx.transform(p.x, p.y, q.x, q.y, cx, cy);
        draw();
        ctx.restore();
    }

    // Changes the view about the middle of the screen, so what is there stays there.
    function _setView(tilt, spin) {
        const c = Math.cos(_spin), s = Math.sin(_spin);
        // The point on the orbit plane there. Near edge-on, a view panned off the plane has
        // that point far away, so it is held to `most` and the rest is height above the plane.
        const most = Math.max(_canvasW, _canvasH) * Math.max(1, _viewZoom);
        const across = -_viewOffX, ct = Math.cos(_tilt), st = Math.sin(_tilt);
        const flat = -_viewOffY / ct, down = Math.max(-most, Math.min(most, flat));
        const h = down === flat ? 0 : (down * ct + _viewOffY) / st;
        const x = across * c + down * s, y = down * c - across * s;
        _tilt = Math.max(0, Math.min(_MAX_TILT, tilt));
        const past = _tilt - Math.PI / 2;
        if (Math.abs(past) < _EDGE_ON) _tilt = Math.PI / 2 + (past < 0 ? -_EDGE_ON : _EDGE_ON);
        _spin = Math.atan2(Math.sin(spin), Math.cos(spin));
        const p = _project(x, y);
        _viewOffX = -p.x;
        _viewOffY = -(p.y - h * Math.sin(_tilt));
        if (_tiltSlider) _tiltSlider.value = String(Math.round(_tilt * 180 / Math.PI));
        _hideTooltip();
    }

    // Is the point in this body's padded hit area? A belt or ring is a band either side of its line, as wide on screen
    // whatever the tilt.
    function _inHitArea(b, mx, my) {
        const dx = mx - b.cx, dy = my - b.cy;
        const d  = Math.hypot(dx, dy);
        if (b.innerR === undefined) return d <= b.r;
        if (!_tilt) return d <= b.r && d >= b.innerR;
        const inPlane = Math.hypot(dx, dy / Math.cos(_tilt));
        if (!inPlane) return false;
        const mid = (b.r + b.innerR) / 2, half = (b.r - b.innerR) / 2;
        if (Math.abs(inPlane - mid) * d / inPlane <= half) return true;
        // Near edge-on the ring is almost a line: straight up or down to it is the short way
        return Math.abs(dx) <= mid && Math.abs(Math.abs(dy) - Math.sqrt(mid * mid - dx * dx) * Math.abs(Math.cos(_tilt))) <= half;
    }

    // Tilted, bodies pass in front of each other: the nearest one whose drawn disc
    // holds the point. Null in the flat view, which keeps its own picking.
    function _frontDiscAt(mx, my) {
        if (!_tilt) return null;
        for (let i = _hitBodies.length - 1; i >= 0; i--) {
            const b = _hitBodies[i];
            const r = b.kind === 'star' ? _starBodyRadius(b.body) : b.bodyR;
            if (r !== undefined && b.innerR === undefined && Math.hypot(mx - b.cx, my - b.cy) <= r) return b;
        }
        return null;
    }

    // Tilted, the near half of a line round a body passes in front of it: draws the line
    // again on that half of the body's disc only: the lower half, unless the line leans or is
    // seen from below (`front`, from _planeFacing).
    function _clipFrontHalf(ctx, cx, cy, r, draw, front = _planeFacing().front) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, front - Math.PI / 2, front + Math.PI / 2);
        ctx.clip();
        draw();
        ctx.restore();
    }

    // Draws a line round star `sIdx` now, and remembers it if, tilted, it is close
    // enough to pass in front of the star's disc.
    function _lineRoundStar(sIdx, nearest, draw, lean) {
        draw();
        if (!_starLines) return;
        const st = (_sys.stars || [])[sIdx];
        const { k, front } = _planeFacing(lean);
        if (!st || nearest * k > _starBodyRadius(st) + 4) return;
        if (!_starLines.has(sIdx)) _starLines.set(sIdx, []);
        _starLines.get(sIdx).push({ draw, front });
    }

    // Path of an orbit round (cx, cy): semi-major axis r, star at a focus.
    function _orbitPath(ctx, cx, cy, r, e, peri, lean) {
        if (_tilt || _spin) {
            ctx.beginPath();
            _inPlane(ctx, cx, cy, () => {
                if (!(e > 0)) ctx.arc(0, 0, r, 0, Math.PI * 2);
                else ctx.ellipse(-r * e * Math.cos(peri), -r * e * Math.sin(peri),
                                 r, r * Math.sqrt(1 - e * e), peri, 0, Math.PI * 2);
            }, lean);
            return;
        }
        ctx.beginPath();
        if (!(e > 0)) { ctx.arc(cx, cy, r, 0, Math.PI * 2); return; }
        ctx.ellipse(cx - r * e * Math.cos(peri), cy - r * e * Math.sin(peri),
                    r, r * Math.sqrt(1 - e * e), peri, 0, Math.PI * 2);
    }

    // `ahead` (optional): radians along the orbit in the direction of travel, for an
    // object sharing it. Counted in time, so it stays on the line of an ellipse.
    function _worldAngle(w, wIdx, starMass, elapsed_years, ahead = 0) {
        const period = _worldPeriodYears(w, starMass);
        const epoch  = _hashEpoch(_hexId + ':world:' + wIdx);
        const way    = w.retrograde ? -1 : 1;   // an MgT2E "Retrograde" world goes round backwards
        return _orbitAngle(epoch + way * ((2 * Math.PI / period) * elapsed_years + ahead), _eccOf(w), _periAngle(w));
    }

    // The other way round: the `ahead`, in radians from -PI to PI, that puts an object in
    // direction `angle` from the star.
    function _aheadAt(w, wIdx, starMass, elapsed_years, angle) {
        const e = _eccOf(w), peri = _periAngle(w), way = w.retrograde ? -1 : 1;
        const nu = angle - peri;
        const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
        const mean = peri + E - e * Math.sin(E);
        const now  = _hashEpoch(_hexId + ':world:' + wIdx) + way * (2 * Math.PI / _worldPeriodYears(w, starMass)) * elapsed_years;
        const d    = way * (mean - now);
        return Math.atan2(Math.sin(d), Math.cos(d));
    }

    function _starAngle(s, sIdx, elapsed_years) {
        const parentMass = ((_sys.stars || [])[s.parentStarIdx ?? 0] || {}).mass || 1;
        const period     = s.periodYears || _keplerYears(Math.max(_starCompanionAU(s), 0.05), parentMass);
        const epoch      = _hashEpoch(_hexId + ':star:' + sIdx);
        return _orbitAngle(epoch + (2 * Math.PI / period) * elapsed_years, _eccOf(s), _periAngle(s));
    }

    // Period in years for a moon.  Uses periodHrs if stored; otherwise derives
    // from pd (planetary diameters from parent centre) via Kepler in SI units.
    function _moonPeriodYears(m, parentWorld) {
        if (m.periodHrs && m.periodHrs > 0) return m.periodHrs / (365.25 * 24);
        const G            = 6.674e-11;
        const M_EARTH_KG   = 5.972e24;
        const parentMassKg = (parentWorld.mass || parentWorld.drawMass || 1) * M_EARTH_KG;   // drawMass: T5 size 0 (_normT5World)
        const parentDiamKm = parentWorld.diamKm || 12742;
        const pd           = m.pd || m.drawPd || 20;   // drawPd: T5's display-only stand-in (_t5MoonRings)
        const r_m          = pd * parentDiamKm * 1000;   // orbital radius metres
        const T_sec        = 2 * Math.PI * Math.sqrt(Math.pow(r_m, 3) / (G * parentMassKg));
        return T_sec / (365.25 * 24 * 3600);
    }

    // Push current _gameYear / _gameDay into the header inputs.
    // Skip an input while it has focus so the user can type or use the spinner without being overwritten.
    function _updateDateDisplay() {
        if (_yearInput && document.activeElement !== _yearInput) _yearInput.value = _gameYear;
        if (_dayInput  && document.activeElement !== _dayInput)  _dayInput.value  = Math.max(1, Math.floor(_gameDay));
    }

    // ── System normalisation ──────────────────────────────────────────────────
    // Each normaliser returns a common object:
    // {
    //   edition: string,
    //   age: number,
    //   hzAU: number,          ← HZ centre in AU (used directly, bypasses hzco)
    //   stars: [{
    //     name, sType, sClass, subType, mass, diam, temp, lum,
    //     role, separation, orbitId, orbitAU  ← orbitAU: AU from primary (companions)
    //   }],
    //   worlds: [{
    //     type, ggType, au, parentStarIdx, orbitType, eccentricity,
    //     mass, diamKm, gravity, meanTempK,
    //     moons: [{type, name, uwp, starport, tl, tradeCodes, travelZone,
    //              diamKm, mass, gravity, meanTempK, size, pd}],
    //     uwp, name, starport, tl, tradeCodes, travelZone, orbitId
    //   }]
    // }

    function _detectSystem(state) {
        if (state.aowSystem && state.aowSystem.stars && state.aowSystem.stars.length > 0)
            return { raw: state.aowSystem, edition: 'AoW' };
        if (state.mgtSystem && state.mgtSystem.stars && state.mgtSystem.stars.length > 0)
            return { raw: state.mgtSystem, edition: 'MgT2E' };
        if (state.ctSystem  && state.ctSystem.stars  && state.ctSystem.stars.length  > 0)
            return { raw: state.ctSystem,  edition: 'CT'    };
        if (state.t5System  && state.t5System.stars  && state.t5System.stars.length  > 0)
            return { raw: state.t5System,  edition: 'T5'    };
        if (state.rttSystem && state.rttSystem.stars && state.rttSystem.stars.length > 0)
            return { raw: state.rttSystem, edition: 'RTT'   };
        return null;
    }

    // MgT2E: normalise worlds to handle both current and older JSON save formats.
    // Older saves may be missing orbitType, parentStarIdx, and use type:'Planet'.
    function _normalizeMgT2E(sys) {
        const hzAU = _orbitToAU(sys.hzco || 3);
        const mw   = sys.mainworld;
        const mwId = mw && mw._id;
        const worlds = (sys.worlds || []).map(w => {
            const isMainworld = _isSameWorld(w, mw) || w.type === 'Mainworld';
            let type = isMainworld ? 'Mainworld' : w.type;
            if (type === 'Planet') type = 'Terrestrial Planet';
            // generateAtmospherics replaces moon objects (w.moons[j] = syncRes with type:'Satellite'),
            // detaching them from sys.mainworld. Re-identify lunar mainworlds by _id.
            const moons = (w.moons || []).map(m => {
                const moonIsMainworld = (mwId && m._id === mwId) || m.type === 'Mainworld';
                return moonIsMainworld ? Object.assign({}, m, { type: 'Mainworld' }) : m;
            });
            const out = Object.assign({}, w, {
                type,
                moons,
                orbitType:     w.orbitType     || 'S-Type',
                parentStarIdx: w.parentStarIdx ?? 0,
                travelZone:    w.travelZone    || w.travelCode || 'G',
            });
            // A star-locked world's twilight band for the world images (v0.21.0;
            // drawn at field version 4 only). Display only, never printed.
            const tzBand = (window.MgT2EMath && MgT2EMath.twilightBand)
                ? MgT2EMath.twilightBand(w, (sys.stars || [])[out.parentStarIdx] || (sys.stars || [])[0]) : null;
            if (tzBand) out.tzBand = tzBand;
            return out;
        });
        return Object.assign({}, sys, { edition: 'MgT2E', hzAU, worlds });
    }

    // Shared moon normaliser for CT and T5 (both use world.satellites[]).
    // `ctKelvin`: CT stores a moon's temperature as `temperature`, in Kelvin
    // (ct_physical_library.js getThermalStats). Scoped to CT by the caller so a
    // T5 field of the same name could never be misread as Kelvin.
    function _normMoon(m, mainworldRef, ctKelvin) {
        const isMainworld = _isSameWorld(m, mainworldRef);
        return {
            type:        isMainworld ? 'Mainworld' : (m.type || 'Satellite'),
            name:        m.name       || null,
            uwp:         m.uwp        || null,
            starport:    m.starport   || null,
            tl:          m.tl         ?? null,
            tradeCodes:  m.tradeCodes || [],
            travelZone:  m.travelZone || m.zone || 'G',
            diamKm:      m.diamKm     || null,
            mass:        m.mass       || null,
            gravity:     m.gravity    || null,
            meanTempK:   m.meanTempK  || (ctKelvin && typeof m.temperature === 'number' ? m.temperature : null),
            invented:    (ctKelvin && !m.travelZone && !m.zone) ? ['travelZone'] : [],
            size:        m.size       ?? null,
            pd:          m.pd         || null,
        };
    }

    // R4 (system sheet, ruled 2026-09-23): NO INVENTED VALUE IS PRINTED AS FACT.
    // Several normalisers default a missing field (`mass || 1`, `age || 0`) so
    // the orrery has a number to animate with. The VALUES stay - the orrery
    // needs them - but the field names that were defaulted are listed in
    // `invented`, so a reader that PRINTS numbers (the system sheet) can show a
    // dash instead. Measured: T5 stores no star mass, RTT no star mass/diam/lum,
    // CT and T5 no system age.
    function _inventedStarFields(s, lumKey) {
        const out = [];
        if (!s.mass)     out.push('mass');
        if (!s.diam)     out.push('diam');
        if (!s[lumKey])  out.push('lum');
        return out;
    }

    function _isSameWorld(a, b) {
        if (!a || !b) return false;
        if (a === b) return true;
        return a.uwp && b.uwp && a.uwp === b.uwp && a.name === b.name;
    }

    // ── CT normaliser ─────────────────────────────────────────────────────────

    function _normalizeCT(sys) {
        const mw = sys.mainworld;

        // Stars
        const stars = (sys.stars || []).map((s, i) => {
            // CT companion orbit may be 'Close', 'Far', or a number (native stochastic
            // generation) — but a System-Editor-authored/repositioned companion never carries
            // those fields at all, only `orbitId` (the shared drag-and-drop position key also
            // used for worlds). Without this fallback, a companion added or dragged in the
            // editor always rendered at the same hardcoded distance in the orrery no matter
            // where it was dropped, because none of the native-format checks ever matched.
            // Mirrors the equivalent read-side fallback in system_editor.js's
            // _buildWorkingCopyFromState (orbitAU derivation for CT/RTT stars).
            let orbitAU = null;
            let orbitStandIn = false;   // separation is a word or missing: orbitAU is only for drawing
            if (i > 0) {
                if (typeof s.orbit === 'number') orbitAU = _orbitToAU(s.orbit);
                else if (s.distAU)               orbitAU = s.distAU;
                else if (s.orbit === 'Close')     { orbitAU = 0.05; orbitStandIn = true; }
                else if (s.orbitAU != null)       orbitAU = s.orbitAU;
                else if (s.orbitId != null)       orbitAU = _orbitToAU(s.orbitId);
                else                            { orbitAU = 10; orbitStandIn = true; }
            }
            return {
                name:           s.name || `${s.type}${s.decimal ?? ''} ${s.size}`,
                sType:          s.type  || 'G',
                sClass:         s.size  || 'V',
                subType:        s.decimal ?? 5,
                mass:           s.mass        || 1,
                diam:           s.diam        || 1,
                temp:           null,
                lum:            s.luminosity  || 1,
                invented:       _inventedStarFields(s, 'luminosity'),
                role:           s.role || (i === 0 ? 'Primary' : 'Companion'),
                separation:     i > 0 ? (typeof s.orbit === 'string' ? s.orbit : null) : null,
                orbitId:        typeof s.orbit === 'number' ? s.orbit : null,
                orbitAU,
                orbitStandIn,
                parentStarIdx:  s.parentStarIdx ?? 0,
            };
        });

        // Worlds — flattened from sys.orbits[]. Read the body's own w.distAU (always freshly
        // recomputed from the current orbit every generation pass — ct_bottomup_generator.js's
        // internalPhysicalPass) rather than slot.distAU (a write-time-only echo of the seed
        // that's never refreshed after a Preview — see OW-25). Matches the pattern captured
        // planets already use correctly, two lines below.
        const worlds = [];
        (sys.orbits || []).forEach(slot => {
            const w = slot.contents;
            if (!w || w.type === 'Empty') return;
            worlds.push(_normCTWorld(w, w.distAU || 0, mw));
        });
        // Captured planets (anomalies)
        (sys.capturedPlanets || []).forEach(w => {
            if (w && w.type !== 'Empty') worlds.push(_normCTWorld(w, w.distAU || 0, mw));
        });

        // Far companions carry their own independent orbit sequence in nestedSystem (set by
        // ct_bottomup_generator.js's generateSystemOrbits or the System Editor's CT write()
        // adapter) — flatten those bodies too, tagged with the companion's own star index, so
        // the existing sub-orrery drawing code (_drawWorldSet's `w.parentStarIdx === sIdx`
        // filter, below) picks them up. Without this a Far companion's own bodies were
        // invisible in the orrery even after the System Editor/accordion could show them (OW-19).
        (sys.stars || []).forEach((s, i) => {
            if (i === 0 || !s.nestedSystem) return;
            (s.nestedSystem.orbits || []).forEach(slot => {
                const w = slot.contents;
                if (!w || w.type === 'Empty') return;
                worlds.push(_normCTWorld(w, w.distAU || 0, mw, i));
            });
            (s.nestedSystem.capturedPlanets || []).forEach(w => {
                if (w && w.type !== 'Empty') worlds.push(_normCTWorld(w, w.distAU || 0, mw, i));
            });
        });

        // HZ centre: prefer sys.hzco — the orbit number CT's generator actually resolved and
        // used for zone classification/placement (ct_bottomup_generator.js's
        // generateSystemOrbits), which respects any System Editor override. Falling back to a
        // live zoneHTable lookup here (as this code used to do unconditionally) meant an
        // edited system's HZ override never moved the ring, since this recomputed straight from
        // the primary's size/type every time regardless of what the generator/editor resolved.
        // sys.hzco is only ever absent (undefined, not null) for systems that predate this field
        // — chiefly Top-Down-generated ones (ct_topdown_generator.js doesn't set it) — so those
        // still fall back to the direct table lookup below.
        const primary = (sys.stars || [])[0];
        let hzAU = null;
        let hzKnownAbsent = false;
        if (sys.hzco !== undefined) {
            if (sys.hzco != null) hzAU = _orbitToAU(sys.hzco);
            // sys.hzco === null means the generator resolved no HZ (RAW ZONE_H_TABLE negative,
            // and no override forced one) — same "known absent" semantics as the table lookup
            // below, not a missing value to fall back from.
            else hzKnownAbsent = true;
        } else if (primary && typeof zoneHTable !== 'undefined' && zoneHTable[primary.size]) {
            const hzOrbitNum = zoneHTable[primary.size][`${primary.type}${primary.decimal}`];
            if (hzOrbitNum != null) {
                if (hzOrbitNum >= 0) hzAU = _orbitToAU(hzOrbitNum);
                // ZONE_H_TABLE uses negative values (e.g. M5/M9 under size 'V', most of 'VI'
                // and 'D') as a deliberate RAW signal that this star type has no classical
                // habitable zone at all — not a lookup failure. _orbitToAU(-1) previously read
                // past the start of the orbit-AU array (tbl[-1] === undefined), producing NaN,
                // which crashed _drawHZBand's ctx.createRadialGradient (non-finite radius) and
                // aborted the whole orrery render before stars/worlds were drawn. Leave hzAU
                // null here — no ring should be drawn, and the mainworld-distance fallback
                // below is skipped too, since falling back there would incorrectly imply a
                // habitable zone exists when RAW says it doesn't.
                else hzKnownAbsent = true;
            }
        }
        if (hzAU == null && !hzKnownAbsent) hzAU = (mw && mw.distAU) ? mw.distAU : 1.0;

        return { edition: 'CT', age: sys.age || 0, hzAU, stars, worlds,
                 invented: sys.age ? [] : ['age'] };
    }

    function _normCTWorld(w, au, mainworldRef, parentStarIdx) {
        const isMainworld = _isSameWorld(w, mainworldRef) || w.type === 'Mainworld';
        let type  = isMainworld ? 'Mainworld' : (w.type || 'Terrestrial Planet');
        let ggType = null;
        if (w.type === 'Gas Giant') {
            type   = 'Gas Giant';
            ggType = (w.size === 'S') ? 'GS' : 'GL';
        }
        return {
            type, ggType,
            au:            au || w.distAU || 0,
            parentStarIdx: parentStarIdx || 0,
            orbitType:     'S-Type',
            eccentricity:  0,
            mass:          w.mass     || null,
            diamKm:        w.diamKm   || null,
            gravity:       w.gravity  || null,
            // CT stores temperature as `temperature`, in Kelvin (ct_physical_library.js:66).
            // Sean ruled 2026-09-23 to wire it: the in-app body image button already fed
            // it to the renderer (hex_editor.js ~1145), so exports and the system sheet
            // drew CT worlds temperature-blind while the viewer did not. This CHANGES the
            // palette of ~69% of CT world images in exports - accepted, to make them agree.
            meanTempK:     w.meanTempK || (typeof w.temperature === 'number' ? w.temperature : null),
            // R4: CT gives every Gas Giant ("GC Baseline") and Planetoid Belt a
            // fixed 100 K (ct_physical_library.js) - a placeholder, not a
            // calculation. Sean ruled 2026-09-23: flag it, so the system sheet
            // prints a dash. A belt MAINWORLD is typed 'Mainworld' and gets a
            // real thermal calculation, so it is correctly not flagged.
            // R4: CT records no travel zone - the 'G' below is a fill-in, so it is
            // flagged and the system sheet prints a dash rather than "Green".
            invented:      ((!w.meanTempK && (w.type === 'Gas Giant' || w.type === 'Planetoid Belt'))
                               ? ['meanTempK'] : [])
                               .concat(w.travelZone || w.zone ? [] : ['travelZone']),
            // CT stores the orbital period as `orbitalPeriod`, in years (checked against
            // Kepler on ct_bu: 0.2 AU around 0.49 M☉ stores 0.128). Unread before
            // v0.18.1, so the system sheet's Year column was blank on every CT world.
            periodYears:   w.orbitalPeriod ?? null,
            moons:         (w.satellites || []).map(m => _normMoon(m, mainworldRef, true)),
            uwp:           w.uwp      || null,
            name:          w.name     || null,
            starport:      w.starport || null,
            tl:            w.tl       ?? null,
            tradeCodes:    w.tradeCodes || [],
            travelZone:    w.travelZone || w.zone || 'G',
            orbitId:       w.orbit    ?? null,
        };
    }

    // ── T5 normaliser ─────────────────────────────────────────────────────────

    function _normalizeT5(sys) {
        const mw = sys.mainworld;

        // Stars
        const stars = (sys.stars || []).map((s, i) => ({
            name:          s.name || `${s.type}${s.decimal ?? ''} ${s.size}`,
            sType:         s.type  || 'G',
            sClass:        s.size  || 'V',
            subType:       s.decimal ?? 5,
            mass:          s.mass        || 1,
            diam:          s.diam        || 1,
            temp:          null,
            lum:           s.luminosity  || 1,
            invented:      _inventedStarFields(s, 'luminosity'),
            role:          s.role || (i === 0 ? 'Primary' : 'Companion'),
            separation:    i > 0 ? (s.role || null) : null,
            orbitId:       s.orbitID     || null,
            orbitAU:       i > 0 ? (s.distAU || null) : null,
            parentStarIdx: s.parentStarIdx ?? 0,
        }));

        // Worlds — flat list (imported systems) or per-star orbit slots (generated).
        // Imported systems set sys.worlds; generated systems only have orbit slots.
        const worlds = [];
        if (sys.worlds && sys.worlds.length > 0) {
            sys.worlds.forEach(w => worlds.push(_normT5World(w, w.distAU || 0, w.parentStarIdx || 0, mw)));
        } else {
            (sys.stars || []).forEach((s, si) => {
                (s.orbits || []).forEach(slot => {
                    const w = slot.contents;
                    if (!w || w.type === 'Empty') return;
                    worlds.push(_normT5World(w, slot.distAU || 0, si, mw));
                });
            });
        }

        // HZ centre: prefer the star-physics-derived HZ orbit (getStarHZ in
        // t5_topdown_generator.js, fixed by the primary's spectral type/size — independent
        // of which body is flagged mainworld). Fall back to the mainworld's own distance
        // only for older saves generated before sys.hzOrbit was persisted.
        let hzAU = (sys.hzOrbit != null) ? _orbitToAU(sys.hzOrbit) : null;
        if (hzAU == null) hzAU = (mw && mw.distAU) ? mw.distAU : 1.0;

        return { edition: 'T5', age: sys.age || 0, hzAU, stars, worlds,
                 invented: sys.age ? [] : ['age'] };
    }

    // T5 satellite orbits are lettered tracks, Ay (innermost) to Zee (outermost), with Close
    // (A-M) inside Far (N-Z); T5 gives them no distance or period (Sean, 2026-11-02). Each moon
    // gets `ring`, its drawn slot: lettered moons by the rank of their letter (two moons on one
    // letter share a ring), half a ring of extra gap between the Close and Far groups, and moons
    // with no usable letter outside them in list order. `drawPd` is a display-only stand-in
    // planetary-diameter distance that only sets the orrery's animation speed (inner moons
    // faster) — it is NOT `pd`, so nothing prints it as a T5 value. The array order is kept.
    function _t5MoonRings(moons) {
        const letters = [...new Set(moons.map(m => m.satelliteOrbit && m.satelliteOrbit.letter).filter(Boolean))].sort();
        const hasClose = letters.some(l => l < 'N');
        const ringOf = {};
        letters.forEach((l, i) => { ringOf[l] = i + (hasClose && l >= 'N' ? 0.5 : 0); });
        let next = letters.length ? Math.max(...Object.values(ringOf)) + 1 : 0;
        moons.forEach(m => {
            const l = m.satelliteOrbit && m.satelliteOrbit.letter;
            m.ring = l ? ringOf[l] : next++;
            m.drawPd = 10 + m.ring * 5;
        });
        return moons;
    }

    function _normT5World(w, au, parentStarIdx, mainworldRef) {
        const isMainworld = _isSameWorld(w, mainworldRef) || w.type === 'Mainworld';
        let type  = 'Terrestrial Planet';
        let ggType = null;
        if (isMainworld) {
            type = 'Mainworld';
        } else if (w.type === 'Large Gas Giant') {
            type = 'Gas Giant'; ggType = 'GL';
        } else if (w.type === 'Small Gas Giant') {
            type = 'Gas Giant'; ggType = 'GS';
        } else if (w.type === 'Gas Giant') {
            type = 'Gas Giant'; ggType = w.ggType || 'GM';
        } else if (w.type === 'Ice Giant') {
            type = 'Gas Giant'; ggType = 'GS';
        } else if (w.type === 'Planetoid Belt') {
            type = 'Planetoid Belt';
        } else if (w.type === 'Ring') {
            type = 'Planetoid Belt';
        }
        return {
            type, ggType,
            worldType:     w.worldType || null,
            au:            au || w.distAU || 0,
            parentStarIdx,
            orbitType:     'S-Type',
            eccentricity:  0,
            // T5 RAW gives a Gas Giant a literal 'Variable (Giant)' string for `mass` (see
            // calculateT5PhysicalStats, t5_world_engine.js) instead of a number, alongside a
            // separate numeric `massEarths` (317.8, the same fixed value for every tier — T5
            // doesn't vary it by size) — every other T5 body type has a real numeric `mass`.
            // Passing the string straight through broke two things downstream: the tooltip's
            // `w.mass.toFixed(2)` threw a TypeError (aborting the tooltip entirely, so hovering a
            // Gas Giant showed nothing), and _moonPeriodYears' `mass * M_EARTH_KG` coerced the
            // string to NaN, sending every one of that Gas Giant's moons to a NaN screen position
            // (invisible and unhoverable) — see OW-56.
            //
            // A freshly-added Gas Giant (System Editor, before its first full physics resolution)
            // has neither `mass` nor `massEarths` set yet, so this used to fall through to
            // `_moonPeriodYears`' own `parentWorld.mass || 1` default — treating the not-yet-
            // resolved Gas Giant as a 1-Earth-mass body. Since orbital period scales as
            // 1/√mass, that made its moons visibly spin very fast in the live preview, then snap
            // to their correct, much slower speed the instant the Gas Giant's real ~318-Earth-mass
            // got resolved (Preview/Save) — jarring, even though the end state was always correct
            // (OW-60). Default an unresolved Gas Giant to the same 317.8 T5 already uses once
            // resolved, so there's nothing left to visibly snap to.
            mass:          (typeof w.mass === 'number' ? w.mass : w.massEarths) ?? (type === 'Gas Giant' ? 317.8 : null),
            // Same gap as the mass default above (OW-60), just never covered by that fix: a
            // freshly-added Gas Giant (System Editor, before its first full physics resolution)
            // has no diamKm yet either, so this fell through to _moonPeriodYears' own
            // `parentWorld.diamKm || 12742` default — Earth's diameter, roughly 15-20x smaller
            // than a real Gas Giant's (calculateT5PhysicalStats: diamKm = sizeVal * 10000,
            // ~210,000-310,000 km depending on size letter). Since orbital radius scales with
            // parent diameter and period scales as radius^1.5, that made an unresolved GG's
            // moons visibly whip around far too fast in the live preview, snapping to their
            // correct, much slower speed once Preview/Save resolved a real diamKm. 215000 matches
            // a brand-new '+GG' body's default tier (ggType 'GS'/Small — system_editor.js's
            // _addBody — sizes 'M'/'N', 210000/220000 km) so there's nothing to visibly snap to,
            // mirroring the mass default's own reasoning exactly.
            diamKm:        w.diamKm    || (type === 'Gas Giant' ? 215000 : null),
            // drawMass: display-only stand-in for _moonPeriodYears. A size-0 world has mass 0
            // (WORLD_DIMENSIONS has no size 0), which the `|| 1` default read as 1 Earth mass in a
            // 500 km body, so its moons spun ~100x too fast. Earth density from its diameter
            // instead; never `mass`, so the tooltip, System Sheet and exports print nothing invented.
            drawMass:      (w.mass === 0 && w.diamKm > 0) ? Math.pow(w.diamKm / 12742, 3) : null,
            gravity:       w.gravity   || null,
            meanTempK:     w.meanTempK || null,
            // satelliteOrbit: Chart 2C orbit { letter, name } (null when none, or not trusted)
            moons:         _t5MoonRings((w.satellites || []).map(m => Object.assign(_normMoon(m, mainworldRef), {
                satelliteOrbit: (typeof T5_World_Engine !== 'undefined' && T5_World_Engine.getT5SatelliteOrbit)
                    ? T5_World_Engine.getT5SatelliteOrbit(m) : null,
            }))),
            uwp:           w.uwp       || null,
            name:          w.name      || null,
            starport:      w.starport  || null,
            tl:            w.tl        ?? null,
            tradeCodes:    w.tradeCodes || [],
            travelZone:    w.travelZone || 'G',
            // T5 stores the orbit number on the body itself (100% of bodies in
            // t5_top_down); this was hardcoded null.
            orbitId:       w.orbitId ?? null,
        };
    }

    // ── RTT normaliser ────────────────────────────────────────────────────────
    // RTT stores worlds per-star under star.planetarySystem.orbits[].
    // No AU distances — synthesised from zone (Epistellar/Inner/Outer) + orbit index.

    // Approximate AU per zone index (0-based within zone)
    const _RTT_ZONE_AU = {
        Epistellar: { base: 0.10, step: 0.10 },
        Inner:      { base: 0.50, step: 0.70 },
        Outer:      { base: 5.00, step: 8.00 },
    };

    // Companion separation label → approximate AU
    const _RTT_COMPANION_AU = { Tight: 0.05, Close: 0.5, Moderate: 5, Distant: 60 };

    function _normalizeRTT(sys) {
        const stars = (sys.stars || []).map((s, i) => {
            // RTT uses type:'L' for brown dwarfs; luminosityClass:'D' for white dwarfs
            let sType  = s.type || 'G';
            if (sType === 'L')                sType = 'BD';
            else if (s.luminosityClass === 'D') sType = 'D';

            const sClass  = (s.luminosityClass === 've' || s.luminosityClass === 'Ve') ? 'V' : (s.luminosityClass || 'V');
            const orbitAU = i > 0 ? (_RTT_COMPANION_AU[s.orbitType] ?? 5) : null;

            return {
                name:          s.classification || `${s.type}-${s.luminosityClass}`,
                sType, sClass,
                subType:       5,
                mass:          s.mass || 1,
                diam:          s.diam || 1,
                temp:          null,
                lum:           s.lum  || 1,
                // orbitAU below comes from _RTT_COMPANION_AU - a separation WORD
                // turned into a number. Invented, like the zone AU of the worlds.
                invented:      _inventedStarFields(s, 'lum').concat(i > 0 ? ['orbitAU'] : []),
                role:          s.role || (i === 0 ? 'Primary' : 'Companion'),
                separation:    i > 0 ? (s.orbitType || null) : null,
                orbitId:       null,
                orbitAU,
                parentStarIdx: s.parentStarIdx ?? 0,
            };
        });

        const worlds = [];
        (sys.stars || []).forEach((s, si) => {
            if (!s.planetarySystem) return;
            const zoneCounts = {};
            const sorted = [...(s.planetarySystem.orbits || [])].sort((a, b) => (a.orbitNumber || 0) - (b.orbitNumber || 0));
            sorted.forEach(body => {
                const zone    = body.zone || 'Inner';
                const idx     = zoneCounts[zone] = (zoneCounts[zone] || 0);
                zoneCounts[zone]++;
                const z       = _RTT_ZONE_AU[zone] || _RTT_ZONE_AU.Inner;
                const au      = z.base + idx * z.step;
                worlds.push(_normRTTWorld(body, au, si));
            });
        });

        const mw   = worlds.find(w => w.type === 'Mainworld');
        const hzAU = mw ? mw.au : 1.0;
        // RTT is the ONLY engine whose world AU is synthesised (_RTT_ZONE_AU):
        // its raw orbits carry orbitNumber and zone and no distance at all.
        return { edition: 'RTT', age: sys.age || 0, hzAU, stars, worlds,
                 invented: (sys.age ? [] : ['age']).concat(['au']) };
    }

    function _normRTTWorld(body, au, parentStarIdx) {
        const isMainworld = body.isMainworld === true;
        let type   = 'Terrestrial Planet';
        let ggType = null;

        if (isMainworld) {
            type = 'Mainworld';
        } else if (body.type === 'Jovian Planet' || body.worldClass === 'Jovian' || body.worldClass === 'Chthonian') {
            type = 'Gas Giant'; ggType = 'GL';
        } else if (body.type === 'Helian Planet') {
            type = 'Gas Giant'; ggType = 'GS';
        } else if (body.type === 'Asteroid Belt') {
            type = 'Planetoid Belt';
        }

        // Build a compact UWP string if the body has social data. Moons carry
        // the same raw fields, so they get the same construction: before
        // 2026-09-23 moons were hardcoded `uwp: null`, and an RTT lunar
        // mainworld showed no UWP on the system sheet (Sean's ruling).
        const _eh = (v) => (typeof window.getEHexLetter === 'function') ? window.getEHexLetter(v || 0) : String(v || 0);
        const _rttUwp = (o) => {
            if (!(o.starport && o.population != null)) return null;
            const sz = (typeof o.size === 'number') ? _eh(o.size) : (o.size || '0');
            return `${o.starport}${sz}${_eh(o.atmosphere)}${_eh(o.hydrosphere)}` +
                   `${_eh(o.population)}${_eh(o.government)}${_eh(o.lawLevel)}-${_eh(o.tl)}`;
        };
        const uwp = _rttUwp(body);

        const moons = (body.satellites || []).map(m => ({
            type:       m.isMainworld ? 'Mainworld' : 'Satellite',
            name:       m.name       || null,
            uwp:        _rttUwp(m),
            starport:   m.starport   || null,
            tl:         m.tl         ?? null,
            tradeCodes: m.tradeCodes || [],
            // Same rule as RTT worlds below, which is the rule rtt_engine.js
            // applies to the mainworld. Hardcoded 'G' showed Red-zone lunar
            // mainworlds as Green in the orrery, the exports and the sheet.
            travelZone: (m.bases || []).includes('Z') ? 'Red' : 'G',
            // RTT stores `diameter`, not `diamKm`; the old read left every RTT
            // disc sized from nothing. diamKm kept first for any edited system.
            // NUMBERS ONLY: RTT Jovians store the string "Variable (Giant)"
            // here (924 bodies in rtt_bu), which made disc sizes NaN and
            // crashed the system sheet the first time it was wired.
            diamKm:     m.diamKm     || (typeof m.diameter === 'number' ? m.diameter : null),
            composition: m.composition || null,
            mass:       null,
            gravity:    m.gravity    || null,
            meanTempK:  m.meanTempK  || null,
            size:       (typeof m.size === 'number') ? m.size : null,
            pd:         null,
        }));

        return {
            type, ggType, au, parentStarIdx,
            orbitType:    'S-Type',
            eccentricity: 0,
            mass:         null,
            // RTT field is `diameter`; numbers only - Jovians store "Variable (Giant)".
            diamKm:       body.diamKm    || (typeof body.diameter === 'number' ? body.diameter : null),
            composition:  body.composition || null,
            gravity:      body.gravity   || null,
            meanTempK:    body.meanTempK || null,
            moons,
            uwp,
            name:         body.name      || null,
            starport:     body.starport  || null,
            tl:           body.tl        ?? null,
            tradeCodes:   body.tradeCodes || [],
            travelZone:   (body.bases || []).includes('Z') ? 'Red' : 'G',
            orbitId:      null,
        };
    }

    // ── AoW normaliser ────────────────────────────────────────────────────────

    function _normalizeAoW(sys) {
        const mw = sys.mainworld;

        // sys.hzco is never computed by the AoW generator (see OW-9 note above), so derive
        // the HZ ring directly from the primary's real solar luminosity — same inverse-square
        // approximation MgT2E uses for HZCO (HZ AU = sqrt(luminosity in L☉)), applied straight
        // in AU since AoW bodies already carry real orbitalRadius rather than an abstract orbit
        // number. Unlike RTT (which only tracks a luminosity *class* letter, not a numeric solar
        // luminosity), AoW's star-physics solver already produces `star.luminosity` for every
        // star, so this needs no new data — only falls back to the mainworld's own orbit if
        // luminosity is somehow missing (e.g. an unresolved/partial star).
        const primaryLum = (sys.stars && sys.stars[0]) ? sys.stars[0].luminosity : null;
        const mwAU = mw ? (mw.orbitalRadius ?? mw.orbitId ?? 1.0) : 1.0;
        const hzAU = (primaryLum != null && primaryLum > 0) ? Math.sqrt(primaryLum) : mwAU;

        // Companion orbit AU from sys.orbits[], sorted by R ascending
        const sortedOrbits = [...(sys.orbits || [])].sort((a, b) => a.R - b.R);

        // WHICH STAR EACH STAR AND EACH WORLD BELONGS TO (v0.18.1.3). AoW builds
        // planets on DISK NODES - one star, or a pair sharing a circumbinary
        // disk - and stamps the NODE index on each planet as `parentStarIdx`
        // (aow_world_engine.js populateAoWWorldsList). That index is not a star
        // index: in a Binary the A-B disk is node 2, so its planets were drawn
        // round star B, and in (A-B, C) star C's planets were drawn round B.
        // The node list is rebuilt here with the engine's own buildNodes, and
        // each node is filed under the FIRST star of its focal group, so an A-B
        // disk belongs to the primary exactly as an MgT2E P-Type orbit does.
        // Each star's own orbit is read from the hierarchy too: sorting
        // sys.orbits by R handed star B the inner B-C pair's orbit in
        // (A, B-C). Unknown hierarchy or no engine loaded: the old behaviour.
        const rawStars = sys.stars || [];
        const orbs = sys.orbits || [];
        const STAR_ORBITS = {
            'Binary':                [null, [orbs[0], 0]],
            'Trinary (A, B-C)':      [null, [orbs[1], 0], [orbs[0], 1]],
            'Trinary (A-B, C)':      [null, [orbs[0], 0], [orbs[1], 0]],
            'Quaternary (A-B, C-D)': [null, [orbs[0], 0], [orbs[2], 0], [orbs[1], 2]],
        }[sys.hierarchy] || null;
        let nodeStar = null;
        if (window.AoWWorldEngine && AoWWorldEngine.buildNodes) {
            try {
                nodeStar = AoWWorldEngine.buildNodes(sys).map(n => {
                    const first = rawStars.indexOf((n.focalStars || [])[0]);
                    return { star: first >= 0 ? first : 0,
                             pType: n.type === 'P' && first === 0 };
                });
            } catch (e) { nodeStar = null; }
        }

        const stars = rawStars.map((star, idx) => {
            let sType = 'G', subType = 5, sClass = 'V';
            const sc = star.spectralClassification || '';
            if (star.state === 'White Dwarf') {
                sType = 'D'; subType = 0; sClass = '';
            } else if (star.state === 'Brown Dwarf') {
                sType = 'BD'; subType = 0; sClass = '';
            } else {
                const m = sc.match(/^([OBAFGKM])(\d+)\s*(Ia|Ib|II|III|IV|V)$/i);
                if (m) { sType = m[1].toUpperCase(); subType = parseInt(m[2]); sClass = m[3]; }
            }
            const own = STAR_ORBITS && STAR_ORBITS[idx];
            const orbitAU = own ? (own[0] && own[0].R != null ? own[0].R : null)
                          : (idx > 0 && sortedOrbits[idx - 1]) ? sortedOrbits[idx - 1].R : null;
            return {
                role:          idx === 0 ? 'Primary' : 'Companion',
                parentStarIdx: own ? own[1] : 0,
                sType, subType, sClass,
                mass:          star.wdMass || star.initialMass || 1.0,
                lum:           star.luminosity ?? null,
                age:           sys.systemAge ?? null,
                orbitAU,
                eccentricity:  own ? ((own[0] && own[0].E) || 0)
                               : ((idx > 0 && sortedOrbits[idx - 1] && sortedOrbits[idx - 1].E) || 0),
                // Not `diam`: the System Sheet would start printing it.
                radiusAU:      star.radius ?? null,
                name:          (star.label ? `${star.label}: ` : '') + (sc || '?'),
            };
        });

        const worlds = (sys.worlds || []).map(w => {
            const isMainworld = w === mw || w.type === 'Mainworld';
            let type   = isMainworld ? 'Mainworld' : (w.type || 'Terrestrial Planet');
            let ggType = null;
            if (type === 'Gas Giant') {
                const em = w.mass || 0;
                ggType = em >= 200 ? 'GL' : em >= 50 ? 'GM' : 'GS';
            }

            const au      = w.orbitalRadius ?? w.orbitId ?? null;
            const diamKm  = (w.radius != null) ? Math.round(w.radius * 2) : null;

            // AoW `worldClass` (Step 26) fills the Composition column - the same
            // kind of label MgT2E puts there. Its class chain ends in a
            // fall-through 'Class 6 (Luna-type)', which lands on ~95% of gas
            // giants and belts; Sean ruled 2026-09-23 to show NO class for gas
            // giants and belts rather than print "Luna-type" on a gas giant.
            const _pt = String(w.planetType || '');
            const _aowClass = (type === 'Gas Giant' || type === 'Planetoid Belt'
                               || _pt.includes('Gas Giant') || _pt === 'Planetoid Belt')
                ? null : (w.worldClass ?? null);
            // AoW `orbitalPeriod` is in HOURS: Step 18 computes sqrt(a^3/M) x 8770.
            // Dividing by the engine's own 8770 gives standard years exactly.
            // (`localYear` is in LOCAL DAYS and is not a year length - do not use it.)
            const _aowYears = (typeof w.orbitalPeriod === 'number') ? w.orbitalPeriod / 8770 : null;

            const moons = (w.satellites || []).map(m => ({
                type:      m.type || 'Satellite',
                name:      m.name       ?? null,
                pd:        null,
                uwp:       m.uwp        ?? null,
                starport:  m.starport   ?? null,
                tl:        m.tl         ?? null,
                tradeCodes: m.tradeCodes || [],
                travelZone: m.travelZone || 'G',
                diamKm:    (m.radius != null) ? Math.round(m.radius * 2) : null,
                mass:      m.mass       ?? null,
                gravity:   m.gravity    ?? null,
                meanTempK: m.avgSurfaceTemp ?? null,
                composition: m.worldClass ?? null,   // see _aowClass below
                size:      m.size       ?? null,
            }));

            // The disk node: `diskNodeIdx` on systems generated since v0.18.1.3,
            // whose `parentStarIdx` is already a star; on older saves the node
            // index IS `parentStarIdx` - see nodeStar above.
            const node = nodeStar && nodeStar[w.diskNodeIdx ?? w.parentStarIdx ?? 0];
            const parentStarIdx = node ? node.star
                : Math.min(w.parentStarIdx ?? 0, Math.max(0, stars.length - 1));

            return {
                type, ggType,
                au, orbitId: au,
                parentStarIdx,
                orbitType:    node && node.pType ? 'P-Type' : 'S-Type',
                eccentricity: w.eccentricity ?? 0,
                diamKm,
                mass:         w.mass       ?? null,
                gravity:      w.gravity    ?? null,
                meanTempK:    w.avgSurfaceTemp ?? null,
                periodYears:  _aowYears,
                composition:  _aowClass,
                size:         w.size       ?? null,
                atm:          w.atmCode    ?? w.atm ?? null,
                hydro:        w.hydroCode  ?? w.hydro ?? null,
                uwp:          w.uwp        || '',
                name:         w.name       || '',
                starport:     w.starport   || '',
                tl:           w.tl         ?? null,
                tradeCodes:   w.tradeCodes || [],
                travelZone:   w.travelZone || 'G',
                moons,
            };
        });

        return { edition: 'AoW', age: sys.systemAge ?? null, hzAU, stars, worlds };
    }

    // ── Globe hand-off helpers (orrery → ApproachViewer, Sean 2026-12-04) ─────

    // A body the globe can draw: ExportCore.canRenderImage's test (a UWP, and
    // not a gas giant, belt or empty slot — the exporters' own gate, so the
    // orrery never offers a globe for a world that has no image), plus no
    // size-0 belt mainworld.
    function _isTerrestrial(w) {
        if (!w) return false;
        if (window.ExportCore && typeof ExportCore.canRenderImage === 'function') {
            if (!ExportCore.canRenderImage(w)) return false;
        } else {
            if (w.type === 'Gas Giant')      return false;
            if (w.type === 'Planetoid Belt') return false;
            if (w.type === 'Empty')          return false;
        }
        if (w.uwp && w.uwp[1] === '0')  return false;   // size-0 belt mainworld
        return true;
    }

    // The exporters' positional seed suffix for an unnamed body: `w<wi>` for a
    // world, `w<wi>-m<mi>` for a moon, indexed in the normalised lists the
    // orrery and the exporters share. Bodies are matched by identity.
    function _seedFallbackFor(body) {
        const worlds = (_sys && _sys.worlds) || [];
        for (let wi = 0; wi < worlds.length; wi++) {
            if (worlds[wi] === body) return `w${wi}`;
            const mi = (worlds[wi].moons || []).indexOf(body);
            if (mi >= 0) return `w${wi}-m${mi}`;
        }
        return undefined;
    }

    function _openGlobe(body) {
        if (!body || !window.ApproachViewer || !_hexId) return false;
        _hideTooltip();
        // Where this frame drew it, in page px: the globe starts its disc there.
        let from;
        const hit = _hitBodies.slice().reverse().find(b =>
            b.body === body && b.bodyR !== undefined && b.innerR === undefined);
        if (hit && _orrCanvas) {
            const cr = _orrCanvas.getBoundingClientRect();
            from = { x: cr.left + hit.cx, y: cr.top + hit.cy, r: hit.bodyR };
        }
        ApproachViewer.open({ world: body, sys: _sys, hexId: _hexId,
                              seedFallback: _seedFallbackFor(body), from });
        return true;
    }

    // ── Zooming into a world (Sean, 2026-12-05) ──────────────────────────────

    // The globe's disc radius when it opens (ApproachViewer._discRadius at
    // zoom 1): a world drawn this big hands off to the globe at the same size.
    function _globeOpenRadius() {
        return _canvasH * 0.12;
    }

    // A world or moon disc (not a ring or belt) under the point, any type. The
    // hit areas are padded, so a planet's overlaps its close moons: the body
    // whose drawn disc holds the point wins, else the nearest centre.
    function _findDiscUnderCursor(mx, my) {
        const front = _frontDiscAt(mx, my);
        if (front) return front.kind === 'star' || front.kind === 'object' ? null : front;
        let best = null, bestD = Infinity, bestInDisc = false;
        _hitBodies.forEach(b => {
            if (b.kind !== 'world' && b.kind !== 'moon') return;
            if (b.innerR !== undefined || b.bodyR === undefined) return;
            const d = Math.hypot(mx - b.cx, my - b.cy);
            if (d > b.r) return;
            const inDisc = d <= b.bodyR;
            if ((inDisc && !bestInDisc) || (inDisc === bestInDisc && d < bestD)) {
                best = b; bestD = d; bestInDisc = inDisc;
            }
        });
        return best;
    }

    // Where the followed body was drawn in the last frame.
    function _followHit() {
        if (!_follow) return null;
        for (let i = _hitBodies.length - 1; i >= 0; i--) {
            const b = _hitBodies[i];
            if (b.body === _follow.body && b.bodyR !== undefined && b.innerR === undefined) return b;
        }
        return null;
    }

    // Keep the followed body on its anchor (which eases toward the screen
    // centre) by moving the view. Returns true when the view moved.
    function _applyFollow(dtSec) {
        const hit = _followHit();
        if (!hit) { _follow = null; return false; }
        const k = 1 - Math.exp(-4 * Math.max(0, dtSec));
        _follow.ax += (_canvasW / 2 - _follow.ax) * k;
        _follow.ay += (_canvasH / 2 - _follow.ay) * k;
        const dx = _follow.ax - hit.cx, dy = _follow.ay - hit.cy;
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return false;
        _viewOffX += dx;
        _viewOffY += dy;
        return true;
    }

    // The followed world's planet picture for a disc drawn at radius r (CSS
    // px), or null to draw the flat disc. `alpha` fades the planet in from
    // DISC_SWITCH_R to DISC_SOLID_R; `fadeOut` runs from there to the globe's
    // opening size, for the mainworld ring and label the globe doesn't have.
    // The picture is rendered once into _discCache and drawn scaled; it is
    // rendered again only when the disc outgrows it, up to the globe's
    // preview budget (then the globe's first frame is the same picture).
    function _planetDiscFor(body, r) {
        if (!_planetDiscs || !_follow || body !== _follow.body || r < DISC_SWITCH_R) return null;
        if (!_isTerrestrial(body) || !window.ApproachViewer ||
            typeof ApproachViewer.renderOpeningDisc !== 'function') return null;
        const capR = Math.sqrt(DISC_PREVIEW_PX / Math.PI);
        const need = Math.min(capR, r * (window.devicePixelRatio || 1));
        let c = _discCache;
        if (!c || c.body !== body || c.hexId !== _hexId) c = null;
        if (c && c.failed) return null;
        if (!c || c.r < need * 0.999) {
            try {
                const out = ApproachViewer.renderOpeningDisc(body, _hexId, _seedFallbackFor(body),
                                                              Math.min(capR, need * DISC_AHEAD));
                _discRenders++;
                c = { body, hexId: _hexId, r: out.r, canvas: out.canvas };
            } catch (e) {
                console.warn('[SystemViewer] planet disc not drawn:', e);
                c = { body, hexId: _hexId, failed: true };
            }
            _discCache = c;
            if (c.failed) return null;
        }
        const clamp01 = v => Math.max(0, Math.min(1, v));
        return {
            cache:   c,
            alpha:   clamp01((r - DISC_SWITCH_R) / (DISC_SOLID_R - DISC_SWITCH_R)),
            fadeOut: clamp01((r - DISC_SOLID_R) / Math.max(1, _globeOpenRadius() - DISC_SOLID_R)),
        };
    }

    // ── Shaded looks ──────────────────────────────────────────────────────────

    function _seededRnd(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
        return () => {
            h = (h + 0x6D2B79F5) | 0;
            let t = Math.imul(h ^ (h >>> 15), 1 | h);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // Night side of a ball lit from the right, `phase` (0 to pi) round from the viewer:
    // black, clear where lit. One set serves every body, turned to face its star.
    const _SHADE_STEPS = 48, _SHADE_R = 48;
    const _shades = [];
    function _shadeFor(phase) {
        const i = Math.round(phase / Math.PI * _SHADE_STEPS);
        if (_shades[i]) return _shades[i];
        const size = 2 * _SHADE_R, c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d'), img = g.createImageData(size, size);
        const a = i / _SHADE_STEPS * Math.PI, lx = Math.sin(a), lz = Math.cos(a);
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
            let nx = (x + 0.5) / _SHADE_R - 1, ny = (y + 0.5) / _SHADE_R - 1;
            const q = Math.hypot(nx, ny);
            if (q > 1) nx /= q;   // carry the rim's shade outward; the body's own circle clips it
            const nz = Math.sqrt(Math.max(0, 1 - q * q));
            const t = Math.max(0, Math.min(1, (nx * lx + nz * lz + 0.25) / 0.95));
            img.data[(y * size + x) * 4 + 3] = 219 * (1 - t * t * (3 - 2 * t));
        }
        g.putImageData(img, 0, 0);
        return _shades[i] = c;
    }

    function _isGiant(body) {
        return body.type === 'Gas Giant' ||
            !!(window.SystemSheet && SystemSheet.isGasGiant && SystemSheet.isGasGiant(body));
    }

    // Banded giant in the System Sheet's colors for it. Bands bow the way its rings do.
    function _giantFace(body, R) {
        const seed = PlanetRenderer.imageSeed(_lookHex || _hexId, body, _seedFallbackFor(body));
        const pal  = (window.SystemSheet && SystemSheet.gasGiantColors) ? SystemSheet.gasGiantColors(seed)
                                                                      : ['#c9a87c', '#e6d3b0', '#9d7b52', '#f0e4cc'];
        const rnd = _seededRnd(seed + '|bands');
        const c = document.createElement('canvas');
        c.width = c.height = 2 * R;
        const g = c.getContext('2d');
        g.fillStyle = pal[0];
        g.fillRect(0, 0, 2 * R, 2 * R);
        for (let v = -1; v < 1.2;) {
            const h = 0.08 + rnd() * 0.22, w = Math.sqrt(Math.max(0, 1 - v * v));
            g.globalAlpha = 0.35 + rnd() * 0.45;
            g.strokeStyle = pal[1 + Math.floor(rnd() * 3)];
            g.lineWidth   = h * R;
            g.beginPath();
            g.ellipse(R, R * (1 + 0.92 * v), Math.max(1, 1.06 * w * R), 0.3 * w * R, 0, 0, Math.PI);
            g.stroke();
            v += h * 0.9;
        }
        return c;
    }

    // The body's face for a disc of radius r (`scale` device px to each), evenly lit, or null for a plain
    // disc. Rendered once and kept, again only when the disc outgrows it. Rocky faces
    // cost some milliseconds, so a frame makes no more than _faceBudget of them and the
    // rest wait, plain or at their smaller size.
    const _FACE_R = { rocky: [24, 79], giant: [64, 256] };   // 79: the globe's own preview budget
    function _faceFor(body, r, scale) {
        const giant = _isGiant(body);
        const have  = _faces.get(body);
        if (!giant && (!_isTerrestrial(body) || !window.ApproachViewer)) return null;
        const sizes = giant ? _FACE_R.giant : _FACE_R.rocky;
        const need  = r * scale;
        const want  = need > sizes[0] * 1.3 ? sizes[1] : sizes[0];
        if (have && have.r >= want) return have.canvas;
        if (!giant && _faceBudget <= 0) return have ? have.canvas : null;
        let canvas = null;
        try {
            if (giant) canvas = _giantFace(body, want);
            else {
                _faceBudget--;
                _faceRenders++;
                canvas = ApproachViewer.renderEvenDisc(body, _lookHex || _hexId, _seedFallbackFor(body), want).canvas;
            }
        } catch (e) {
            console.warn('[SystemViewer] world face not drawn:', e);
        }
        _faces.set(body, { r: canvas ? want : Infinity, canvas });
        return canvas;
    }

    // A body lit from `light` (toward its star: screen x and y, and z toward the viewer).
    // Small discs are shaded gently and brightened, or they vanish against the sky.
    function _drawShadedDisc(ctx, x, y, r, color, body, light) {
        const seen  = x + r > 0 && y + r > 0 && x - r < _canvasW && y - r < _canvasH;
        if (!seen) return;
        const face  = _faceFor(body, r, ctx.getTransform().a || 1);
        const grown = Math.max(0, Math.min(1, (r - 3) / 11));
        const rocky = face && !_isGiant(body);
        const d     = Math.hypot(light.x, light.y, light.z) || 1;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        if (!face) ctx.fill();
        ctx.clip();
        if (face) {
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(face, x - r, y - r, 2 * r, 2 * r);
            if (rocky) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 0.65 - 0.4 * grown;
                ctx.drawImage(face, x - r, y - r, 2 * r, 2 * r);
                ctx.globalCompositeOperation = 'source-over';
            }
        }
        ctx.globalAlpha = (_lightMode ? 0.35 : 0.5) + 0.45 * grown;
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(light.y, light.x));
        const k = r + 1;
        ctx.drawImage(_shadeFor(Math.acos(Math.max(-1, Math.min(1, light.z / d)))), -k, -k, 2 * k, 2 * k);
        ctx.restore();
    }

    // A belt as rocks along its ring, turned by `angle`. Only the stretch on screen is
    // drawn. Zooming in adds rocks between the ones already there, fading them in.
    const _ROCK_SHADES = [0, 1, 2, 3, 4, 5].map(i => 125 + i * 16);
    function _drawBeltRocks(ctx, cx, cy, r, angle, isMainworld, seed) {
        // Corners of the screen as seen from the star, in the orbit plane
        const c = Math.cos(_spin), s = Math.sin(_spin), k = Math.cos(_tilt), PAD = 8;
        const at = (X, Y) => { const a = X - cx, d = (Y - cy) / k; return [a * c + d * s, d * c - a * s]; };
        const corners = [at(-PAD, -PAD), at(_canvasW + PAD, -PAD), at(_canvasW + PAD, _canvasH + PAD), at(-PAD, _canvasH + PAD)];
        if (Math.max(...corners.map(p => Math.hypot(p[0], p[1]))) < r - PAD) return;
        let from = 0, span = 2 * Math.PI;
        if (cx < -PAD || cy < -PAD || cx > _canvasW + PAD || cy > _canvasH + PAD) {
            const mid  = at(_canvasW / 2, _canvasH / 2), m = Math.atan2(mid[1], mid[0]);
            const offs = corners.map(p => { const a = Math.atan2(p[1], p[0]) - m; return Math.atan2(Math.sin(a), Math.cos(a)); });
            from = m + Math.min(...offs);
            span = Math.max(...offs) - Math.min(...offs);
        }
        const BASE  = 64;
        const total = Math.min(3.2 * r, 1500 * 2 * Math.PI / span);
        const depth = Math.max(0, Math.log2(total / BASE));
        const hash0 = Math.floor(_seededRnd(seed)() * 4294967296);
        const grey  = v => _lightMode ? `rgb(${v - 60},${v - 70},${v - 80})` : `rgb(${v},${v - 10},${v - 24})`;
        const fills = _ROCK_SHADES.map(v => isMainworld ? (_lightMode ? '#1f8f78' : '#4fc3a1') : grey(v));
        ctx.save();
        // Level 0 has BASE rocks, level n adds BASE * 2^(n-1) more: twice as many in all
        for (let lv = 0; lv <= Math.ceil(depth); lv++) {
            const n = BASE * (lv ? Math.pow(2, lv - 1) : 1), cell = 2 * Math.PI / n;
            const fade = Math.min(1, depth - lv + 1);
            const i0 = Math.floor((from - angle) / cell) - 1;
            const i1 = span >= 2 * Math.PI ? i0 + n - 1 : Math.ceil((from + span - angle) / cell);
            for (let i = i0; i <= i1; i++) {
                let h = Math.imul(hash0 ^ (((i % n) + n) % n), 2654435761) ^ Math.imul(lv + 1, 40503);
                const next = () => {
                    h = Math.imul(h ^ (h >>> 15), 2246822519);
                    h = Math.imul(h ^ (h >>> 13), 3266489917);
                    h ^= h >>> 16;
                    return (h >>> 0) / 4294967296;
                };
                const a = angle + (i + next()) * cell, q = r + (next() + next() - 1) * _BELT_REACH;
                const x = q * Math.cos(a), y = q * Math.sin(a), g = next(), size = 0.7 + g * g * 1.7;
                ctx.globalAlpha = (0.35 + next() * 0.6) * fade;
                ctx.fillStyle   = fills[Math.floor(next() * fills.length)];
                ctx.fillRect(cx + x * c - y * s - size / 2, cy + (x * s + y * c) * k - size / 2, size, size);
            }
        }
        ctx.restore();
    }

    // A star's glow and disc, for _drawStar.
    function _drawBrightStar(ctx, cx, cy, r, color) {
        const ball = (R, stops) => {
            const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
            stops.forEach(([at, col]) => g.addColorStop(at, col));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, R, 0, Math.PI * 2);
            ctx.fill();
        };
        const near = color + (_lightMode ? '44' : '77'), far = color + (_lightMode ? '18' : '22');
        ctx.save();
        if (!_lightMode) ctx.globalCompositeOperation = 'lighter';
        ball(r * 5, [[0, near], [0.2, near], [0.45, far], [1, color + '00']]);
        ctx.globalCompositeOperation = 'source-over';
        ball(r * 1.25, [[0, color], [0.78, color], [1, color + '00']]);
        ball(r, _lightMode ? [[0, '#fff3d6'], [0.35, color], [1, color]]
                           : [[0, '#ffffff'], [0.45, '#ffffff'], [0.85, color], [1, color]]);
        ctx.restore();
    }

    // The sky: faint stars, thicker along a hazy band. Drawn once per system and size.
    function _drawSky(ctx, W, H) {
        const scale = ctx.getTransform().a || 1;
        const hex   = _lookHex || _hexId;
        const key   = [hex, W, H, scale].join('|');
        if (!_sky || _sky.key !== key) {
            const canvas = document.createElement('canvas');
            canvas.width  = Math.max(1, Math.round(W * scale));
            canvas.height = Math.max(1, Math.round(H * scale));
            const g = canvas.getContext('2d'), rnd = _seededRnd('sky' + hex);
            g.scale(scale, scale);
            const lean = rnd() * Math.PI, c = Math.cos(lean), s = Math.sin(lean), L = Math.hypot(W, H);
            const fit  = Math.min(1, L / 1600);   // a small picture gets a smaller sky, not a denser one
            const band = (u, v) => [W / 2 + u * c - v * s, H / 2 + u * s + v * c];
            // The haze is painted eight times too strong at quarter size, then laid down once
            // at an eighth: painted faintly, its many layers round off into stripes.
            const haze = document.createElement('canvas');
            haze.width  = Math.max(1, Math.ceil(W / 4));
            haze.height = Math.max(1, Math.ceil(H / 4));
            const hz = haze.getContext('2d');
            hz.scale(haze.width / W, haze.height / H);
            for (let i = 0; i < 46; i++) {
                const [x, y] = band((i / 45 - 0.5) * L, (rnd() + rnd() - 1) * 90 * fit), R = (90 + rnd() * 130) * fit;
                const blue = rnd() < 0.5, q = hz.createRadialGradient(x, y, 0, x, y, R);
                q.addColorStop(0, blue ? 'rgba(90,110,170,0.28)' : 'rgba(150,110,120,0.22)');
                q.addColorStop(1, blue ? 'rgba(90,110,170,0)' : 'rgba(150,110,120,0)');
                hz.fillStyle = q;
                hz.fillRect(x - R, y - R, 2 * R, 2 * R);
            }
            g.globalAlpha = 0.14;
            g.imageSmoothingQuality = 'high';
            g.drawImage(haze, 0, 0, W, H);
            const tints = ['#ffffff', '#cfdcff', '#ffe6c8', '#ffd0b0'];
            for (let i = 0; i < 1300 * fit * fit; i++) {
                const [x, y] = i % 2 ? band((rnd() - 0.5) * L, (rnd() + rnd() + rnd() - 1.5) * 170 * fit)
                                     : [rnd() * W, rnd() * H];
                const m = rnd();
                g.globalAlpha = 0.06 + m * m * m * 0.3;
                g.fillStyle   = tints[Math.floor(rnd() * tints.length)];
                g.beginPath();
                g.arc(x, y, 0.35 + m * m * m * m * 0.55, 0, Math.PI * 2);
                g.fill();
            }
            _sky = { key, canvas };
        }
        ctx.drawImage(_sky.canvas, 0, 0, W, H);
    }

    // A world or moon disc: shaded (above) or flat in `color`, or (pd from _planetDiscFor)
    // the planet cross-faded over it, with the globe's limb and terminator.
    function _drawBodyDisc(ctx, x, y, r, color, pd, body, light) {
        if (_shaded && (!pd || pd.alpha < 1)) _drawShadedDisc(ctx, x, y, r, color, body, light);
        else if (!pd || pd.alpha < 1) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        if (!pd) return;
        const c = pd.cache;
        const k = r / c.r;                  // CSS px per cached pixel
        const half = c.canvas.width / 2 * k;
        ctx.save();
        ctx.globalAlpha = pd.alpha;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'low';
        ctx.drawImage(c.canvas, x - half, y - half, half * 2, half * 2);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = pd.alpha;
        ApproachViewer.drawDiscOverlays(ctx, x, y, r);
        ctx.restore();
    }

    function _findTerrestrialUnderCursor(mx, my) {
        const front = _frontDiscAt(mx, my);
        if (front) return front.kind !== 'star' && front.kind !== 'object' && _isTerrestrial(front.body) ? front.body : null;
        for (let i = _hitBodies.length - 1; i >= 0; i--) {
            const b = _hitBodies[i];
            if (b.kind !== 'world' && b.kind !== 'moon') continue;
            if (!_isTerrestrial(b.body)) continue;
            const dx = mx - b.cx, dy = my - b.cy;
            if (Math.sqrt(dx * dx + dy * dy) <= b.r) return b.body;
        }
        return null;
    }

    // ── Breadcrumb trail (Sean, 2026-12-04) ──────────────────────────────────
    //
    // Sector › Subsector › System [› World [› Surface]], shown in the orrery,
    // globe and regional-map headers. Every crumb but the last zooms back out:
    // Sector / Subsector close every view and fit the hex map to that area;
    // System returns to the orrery; World returns to the globe. Display only.

    function _hexParts(hexId) {
        const m = /^(\d+)-([A-P])-(\d{4})$/.exec(hexId || '');
        return m ? { sector: parseInt(m[1], 10), sub: m[2], code: m[3] } : null;
    }

    // Fit the hex map's camera to one subsector (sub = 'A'..'P') or, with sub
    // null, to the whole sector — the same geometry captureSubsector uses.
    function _fitMapTo(sectorNum, sub) {
        if (typeof gridWidth === 'undefined' || typeof baseHexSize === 'undefined') return;
        const sectorX = (sectorNum - 1) % gridWidth;
        const sectorY = Math.floor((sectorNum - 1) / gridWidth);
        let q0 = sectorX * 32, r0 = sectorY * 40, qN = 32, rN = 40;
        if (sub) {
            const i = sub.charCodeAt(0) - 65;
            q0 += (i % 4) * 8;  r0 += Math.floor(i / 4) * 10;  qN = 8;  rN = 10;
        }
        const size = baseHexSize, wStep = 1.5 * size, hStep = Math.sqrt(3) * size;
        const margin = size * 1.5;
        const leftX  = wStep * q0 - margin;
        const rightX = wStep * (q0 + qN - 1) + margin;
        const topY   = hStep * r0 - margin;
        const botY   = hStep * (r0 + rN - 1 + 0.5) + margin;
        const W = window.innerWidth, H = window.innerHeight;
        const z = Math.min(W / (rightX - leftX), H / (botY - topY)) * 0.92;
        zoom    = z;
        cameraX = (leftX + rightX) / 2 - (W / 2) / z;
        cameraY = (topY + botY) / 2  - (H / 2) / z;
        if (typeof draw === 'function') requestAnimationFrame(draw);
    }

    function _backToMap(sectorNum, sub) {
        if (window.ApproachViewer && ApproachViewer.isOpen()) ApproachViewer.close();
        close();
        _fitMapTo(sectorNum, sub);
    }

    // level: 'system' (orrery), 'world' (globe) or 'surface' (regional map).
    // opts.worldName names the World crumb; opts.light picks the print palette.
    function breadcrumb(hexId, level, opts) {
        opts = opts || {};
        const light = !!opts.light;
        const C = light ? { link: '#0d6b64', cur: '#1a1a2e', sep: '#6b7280' }
                        : { link: '#66fcf1', cur: '#c5c6c7', sep: '#55686b' };
        const p = _hexParts(hexId);
        const st = (typeof hexStates !== 'undefined') ? hexStates.get(hexId) : null;
        let sysName = '';
        try { if (st && window.ExportCore) sysName = ExportCore.resolveSystemName(st, null, p && p.code); }
        catch (e) { /* fall back to the hex code */ }
        if (!sysName || sysName === 'Unnamed') sysName = p ? p.code : (hexId || '');
        // Keep the hex code on screen: the old title was "SYSTEM <hexId>".
        else if (p) sysName = `${sysName} (${p.code})`;

        const steps = [];
        if (p) {
            const secName = (window.sectorNames && window.sectorNames[p.sector]) || `Sector ${p.sector}`;
            const subName = (window.subsectorNames && window.subsectorNames[`${p.sector}-${p.sub}`])
                            || `Subsector ${p.sub}`;
            steps.push({ key: 'sector',    label: secName, go: () => _backToMap(p.sector, null) });
            steps.push({ key: 'subsector', label: subName, go: () => _backToMap(p.sector, p.sub) });
        }
        steps.push({ key: 'system', label: sysName,
                     go: () => { if (window.ApproachViewer) ApproachViewer.close(); } });
        if (level === 'world' || level === 'surface') {
            steps.push({ key: 'world', label: opts.worldName || 'World',
                         go: () => { if (window.ApproachViewer) ApproachViewer.closeRegional(); } });
        }
        if (level === 'surface') steps.push({ key: 'surface', label: 'Surface' });

        const wrap = document.createElement('span');
        wrap.className = 'zoom-breadcrumb';
        Object.assign(wrap.style, {
            display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px',
            fontSize: '13px', whiteSpace: 'nowrap',
        });
        steps.forEach((s, i) => {
            if (i) {
                const sep = document.createElement('span');
                sep.textContent = '›';
                sep.style.color = C.sep;
                wrap.appendChild(sep);
            }
            const last = i === steps.length - 1;
            const el = document.createElement(last ? 'span' : 'button');
            el.textContent = s.label;
            el.dataset.crumb = s.key;
            if (s.key === 'system' && hexId) el.title = hexId;
            Object.assign(el.style, {
                background: 'transparent', border: 'none', padding: '0',
                fontFamily: 'inherit', fontSize: 'inherit',
                color: last ? C.cur : C.link,
                fontWeight: last ? 'bold' : 'normal',
                cursor: last ? 'default' : 'pointer',
                textDecoration: 'none',
            });
            if (!last) {
                el.addEventListener('mouseenter', () => { el.style.textDecoration = 'underline'; });
                el.addEventListener('mouseleave', () => { el.style.textDecoration = 'none'; });
                el.addEventListener('click', e => { e.stopPropagation(); s.go(); });
            }
            wrap.appendChild(el);
        });
        return wrap;
    }

    // ── Centre-hex detection ──────────────────────────────────────────────────

    function _centerHexId() {
        const cx = cameraX + (window.innerWidth  / 2) / zoom;
        const cy = cameraY + (window.innerHeight / 2) / zoom;
        const coords = pixelToHex(cx, cy, baseHexSize);
        return getHexId(coords.q, coords.r);
    }

    // ── Public API ────────────────────────────────────────────────────────────

    function isOpen() { return _overlay !== null; }

    // Re-normalises the system data from hexStates without closing or resetting any
    // viewer state (zoom, pan, pause, hideMoons, speed, year, etc.).
    // Used by the System Editor's Preview so viewer settings survive each preview cycle.
    function refresh(hexId) {
        if (!_overlay || hexId !== _hexId) return;
        const state = (typeof hexStates !== 'undefined') ? hexStates.get(hexId) : null;
        if (!state) return;
        const found = _detectSystem(state);
        if (!found) return;
        if      (found.edition === 'AoW')   _sys = _normalizeAoW(found.raw);
        else if (found.edition === 'MgT2E') _sys = _normalizeMgT2E(found.raw);
        else if (found.edition === 'CT')    _sys = _normalizeCT(found.raw);
        else if (found.edition === 'T5')    _sys = _normalizeT5(found.raw);
        else                                _sys = _normalizeRTT(found.raw);
        _hitBodies = [];
        _faces     = new WeakMap();   // an edited moon can be the same object as before
        _loadObjects();
        if (_objPanel) _objPanel.render();
        if (_tooltip) _tooltip.style.display = 'none';
    }

    function open(explicitHexId) {
        const hexId = explicitHexId || _centerHexId();
        if (!hexId) return;
        const state = hexStates.get(hexId);
        if (!state) return;

        const found = _detectSystem(state);
        if (!found) return;  // no system expansion — silently do nothing

        let normalised;
        if      (found.edition === 'AoW')   normalised = _normalizeAoW(found.raw);
        else if (found.edition === 'MgT2E') normalised = _normalizeMgT2E(found.raw);
        else if (found.edition === 'CT')    normalised = _normalizeCT(found.raw);
        else if (found.edition === 'T5')    normalised = _normalizeT5(found.raw);
        else                                normalised = _normalizeRTT(found.raw);

        _sys         = normalised;
        _hexId       = hexId;
        _lightMode   = !!window.printMode;
        _viewZoom    = 1.0;
        _viewOffX    = 0;
        _viewOffY    = 0;
        _tilt        = 0;
        _spin        = 0;
        _tilting     = null;
        _swallowMenu = false;
        _follow      = null;
        _growBase    = null;
        _globeArmed  = true;
        _discCache   = null;
        _faces       = new WeakMap();
        _sky         = null;
        _gameYear    = (window.orreryDefaultYear !== undefined) ? window.orreryDefaultYear : 0;
        _gameDay     = (window.orreryDefaultDay  !== undefined) ? window.orreryDefaultDay  : 1;
        _paused      = false;
        _loadObjects();
        _buildOverlay(hexId);
        _startLoop();
    }

    function close() {
        if (!_overlay) return;
        _closeGifDialog();
        _closeDistances();
        if (_objPanel) _objPanel.close();
        _objects     = null;
        _hideObjects = false;
        window.removeEventListener('mousemove', _onWindowMouseMove);
        window.removeEventListener('mouseup',   _onWindowMouseUp);
        window.removeEventListener('contextmenu', _onContextMenu, true);
        cancelAnimationFrame(_animFrameId);
        _overlay.remove();
        _overlay     = null;
        _orrCanvas   = null;
        _orrCtx      = null;
        _sys         = null;
        _hexId       = null;
        _tooltip     = null;
        _hitBodies   = [];
        _canvasW     = 0;
        _canvasH     = 0;
        _viewZoom    = 1.0;
        _viewOffX    = 0;
        _viewOffY    = 0;
        _tilt        = 0;
        _spin        = 0;
        _tilting     = null;
        _swallowMenu = false;
        _follow      = null;
        _growBase    = null;
        _globeArmed  = true;
        _discCache   = null;
        _faces       = new WeakMap();
        _sky         = null;
        _dragging      = false;
        _dragLast      = null;
        _animFrameId   = null;
        _lastFrameTime = 0;
        _gameYear      = 0;
        _gameDay       = 1;
        _yearInput     = null;
        _dayInput      = null;
        _paused        = false;
        _pauseBtn      = null;
        _tiltSlider    = null;
        _hideMoons              = false;
        _hideHZ                 = false;
        _hideMainworldHighlight = false;
        if (typeof SystemEditor !== 'undefined') SystemEditor.close();
    }

    function handleWheel(direction) {
        if (direction < 0 && _viewZoom <= 0.5) close();
    }

    // ── Play / Pause ──────────────────────────────────────────────────────────

    function _togglePause() {
        _paused = !_paused;
        if (_pauseBtn) _pauseBtn.textContent = _paused ? '▶' : '⏸';
    }

    // ── DOM Construction ──────────────────────────────────────────────────────

    function _buildOverlay(hexId) {
        const sys      = _sys;
        const starLine = sys.stars.map(s => s.name).join(' / ');
        const age      = (sys.age || 0).toFixed(2);
        const edition  = sys.edition || '';

        // Palette: dark (default) or light (print mode)
        const P = _lightMode
            ? { bg: '#ffffff', border: '#45a29e88', text: '#1a1a2e', accent: '#0d6b64',
                sub: '#4a5568', hint: '#6b7280', badge: '#45a29e', badgeBorder: '#45a29eaa' }
            : { bg: '#000000', border: '#45a29e55', text: '#c5c6c7', accent: '#66fcf1',
                sub: '#8a8f94', hint: '#55686b', badge: '#45a29e', badgeBorder: '#45a29e55' };

        _overlay = document.createElement('div');
        _overlay.id = 'system-viewer-overlay';
        Object.assign(_overlay.style, {
            position: 'fixed', inset: '0', zIndex: '9000',
            background: P.bg,
            display: 'flex', flexDirection: 'column',
            fontFamily: '"Share Tech Mono", "Courier New", monospace',
            color: P.text, userSelect: 'none'
        });

        // Two rows (2026-12-06): what is shown on top, the controls below. In
        // one row the hint was squeezed into a column a few words wide, which
        // made the header ~330 px tall and the orrery that much shorter.
        const header = document.createElement('div');
        Object.assign(header.style, {
            display: 'flex', flexDirection: 'column', gap: '6px',
            padding: '8px 18px', flexShrink: '0',
            borderBottom: `1px solid ${P.border}`
        });
        const topRow = document.createElement('div');
        Object.assign(topRow.style, {
            display: 'flex', alignItems: 'center', gap: '14px', minWidth: '0'
        });
        const ctrlRow = document.createElement('div');
        Object.assign(ctrlRow.style, {
            display: 'flex', alignItems: 'center', flexWrap: 'wrap',
            columnGap: '14px', rowGap: '6px'
        });

        // Breadcrumb trail in place of the old "SYSTEM <hex>" title; the hex id
        // is the System crumb's tooltip.
        const title = breadcrumb(hexId, 'system', { light: _lightMode });
        Object.assign(title.style, { whiteSpace: 'nowrap', flexShrink: '0' });

        const editionBadge = document.createElement('span');
        Object.assign(editionBadge.style, {
            fontSize: '10px', color: P.badge,
            border: `1px solid ${P.badgeBorder}`, padding: '1px 6px',
            whiteSpace: 'nowrap', flexShrink: '0'
        });
        editionBadge.textContent = edition;

        // One line each; cut short with "…" (full text on hover) when narrow.
        const oneLine = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: '0' };

        const sub = document.createElement('span');
        Object.assign(sub.style, { fontSize: '12px', color: P.sub }, oneLine,
                      { flexShrink: '0', maxWidth: '40%' });   // only a long star line is cut
        sub.textContent = `${starLine}   ·   Age ${age} Gyr`;
        sub.title = sub.textContent;

        const hint = document.createElement('span');
        Object.assign(hint.style, {
            fontSize: '11px', color: P.hint,
            marginLeft: 'auto', flex: '0 1 auto', textAlign: 'right'
        }, oneLine);
        hint.textContent = 'Scroll over a world to zoom in on it  ·  Drag to pan  ·  Right-drag to tilt and spin  ·  Zoom close or click a world for its globe  ·  Scroll out at full view or ESC to return';
        hint.title = hint.textContent;

        // Year input
        const yearWrap = document.createElement('span');
        Object.assign(yearWrap.style, { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px' });
        const yearLbl = document.createElement('span');
        yearLbl.textContent = 'Year:';
        Object.assign(yearLbl.style, { color: P.sub, whiteSpace: 'nowrap' });
        _yearInput = document.createElement('input');
        _yearInput.type = 'number'; _yearInput.value = String(_gameYear); _yearInput.step = '1';
        Object.assign(_yearInput.style, {
            width: '64px', background: 'transparent', textAlign: 'center',
            border: `1px solid ${P.badge}`, color: P.accent,
            fontFamily: 'inherit', fontSize: '11px', padding: '1px 4px'
        });
        _yearInput.addEventListener('change', () => {
            _gameYear = parseInt(_yearInput.value) || 0;
            _yearInput.value = _gameYear;
        });
        yearWrap.append(yearLbl, _yearInput);

        // Day input
        const dayWrap = document.createElement('span');
        Object.assign(dayWrap.style, { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px' });
        const dayLbl = document.createElement('span');
        dayLbl.textContent = 'Day:';
        Object.assign(dayLbl.style, { color: P.sub, whiteSpace: 'nowrap' });
        _dayInput = document.createElement('input');
        _dayInput.type = 'number'; _dayInput.value = '1'; _dayInput.min = '1'; _dayInput.max = '365'; _dayInput.step = '1';
        Object.assign(_dayInput.style, {
            width: '52px', background: 'transparent', textAlign: 'center',
            border: `1px solid ${P.badge}`, color: P.accent,
            fontFamily: 'inherit', fontSize: '11px', padding: '1px 4px'
        });
        _dayInput.addEventListener('change', () => {
            const d = parseInt(_dayInput.value) || 1;
            _gameDay = Math.min(365, Math.max(1, d));
            _dayInput.value = Math.floor(_gameDay);
        });
        dayWrap.append(dayLbl, _dayInput);

        // Single speed slider — logarithmic scale 0.1–365 d/s
        // Slider pos 0–100 maps via: speed = 0.1 * 3650^(pos/100)
        const _sliderToSpeed = v => 0.1 * Math.pow(3650, v / 100);
        const _speedToSlider = s => Math.log(s / 0.1) / Math.log(3650) * 100;
        const _fmtSpeed = s => s < 1 ? s.toFixed(2) + 'd/s' : s < 10 ? s.toFixed(1) + 'd/s' : Math.round(s) + 'd/s';

        const speedWrap = document.createElement('span');
        Object.assign(speedWrap.style, { display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px' });
        const speedLbl = document.createElement('span');
        speedLbl.textContent = 'Speed:';
        Object.assign(speedLbl.style, { color: P.sub, whiteSpace: 'nowrap' });
        const speedSlider = document.createElement('input');
        speedSlider.type = 'range'; speedSlider.min = '0'; speedSlider.max = '100';
        speedSlider.step = '1'; speedSlider.value = String(Math.round(_speedToSlider(_speedDaysPerSec)));
        Object.assign(speedSlider.style, { width: '90px', cursor: 'pointer' });
        const speedVal = document.createElement('span');
        speedVal.textContent = _fmtSpeed(_speedDaysPerSec);
        Object.assign(speedVal.style, { color: P.accent, minWidth: '48px' });
        speedSlider.addEventListener('input', () => {
            _speedDaysPerSec = _sliderToSpeed(parseFloat(speedSlider.value));
            speedVal.textContent = _fmtSpeed(_speedDaysPerSec);
        });
        speedWrap.append(speedLbl, speedSlider, speedVal);

        // Linear scale toggle
        const linearWrap = document.createElement('label');
        Object.assign(linearWrap.style, {
            display: 'flex', alignItems: 'center', gap: '5px',
            fontSize: '11px', cursor: 'pointer', whiteSpace: 'nowrap'
        });
        const linearCheck = document.createElement('input');
        linearCheck.type    = 'checkbox';
        linearCheck.checked = _linearScale;
        Object.assign(linearCheck.style, { cursor: 'pointer' });
        const linearLbl = document.createElement('span');
        linearLbl.textContent = 'Linear (true scale)';
        Object.assign(linearLbl.style, { color: P.sub });
        linearCheck.addEventListener('change', () => {
            _linearScale = linearCheck.checked;
            _viewZoom = 1.0;
            _viewOffX = 0;
            _viewOffY = 0;
            _follow   = null;
            _growBase = null;
            _globeArmed = true;
        });
        linearWrap.append(linearCheck, linearLbl);

        const simpleWrap = document.createElement('label');
        Object.assign(simpleWrap.style, {
            display: 'flex', alignItems: 'center', gap: '5px',
            fontSize: '11px', cursor: 'pointer', whiteSpace: 'nowrap'
        });
        simpleWrap.title = 'Draw every orbit as a plain circle in one plane, so none cross. Remembered until you untick it; GIFs and exported orrery images follow it. The system itself is not changed.';
        const simpleChk = document.createElement('input');
        simpleChk.id      = 'sv-simple-orbits';
        simpleChk.type    = 'checkbox';
        simpleChk.checked = _simpleOrbits;
        Object.assign(simpleChk.style, { cursor: 'pointer' });
        const simpleLbl = document.createElement('span');
        simpleLbl.textContent = 'Simple orbits';
        Object.assign(simpleLbl.style, { color: P.sub });
        simpleChk.addEventListener('change', () => {
            _simpleOrbits = simpleChk.checked;
            try { localStorage.setItem(_SIMPLE_KEY, _simpleOrbits ? '1' : '0'); } catch (e) { /* storage blocked */ }
            if (_distPanel) { _distPanel.sys = null; _updateDistances(true); }   // its notes mention this
        });
        simpleWrap.append(simpleChk, simpleLbl);

        // Orbit lines slider
        const orbitWrap = document.createElement('span');
        Object.assign(orbitWrap.style, { display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px' });
        const orbitLbl = document.createElement('span');
        orbitLbl.textContent = 'Orbit Lines:';
        Object.assign(orbitLbl.style, { color: P.sub, whiteSpace: 'nowrap' });
        const orbitSlider = document.createElement('input');
        orbitSlider.type = 'range'; orbitSlider.min = '0'; orbitSlider.max = '1';
        orbitSlider.step = '0.05'; orbitSlider.value = String(_orbitOpacity);
        Object.assign(orbitSlider.style, { width: '70px', cursor: 'pointer' });
        orbitSlider.addEventListener('input', () => {
            _orbitOpacity = parseFloat(orbitSlider.value);
        });
        orbitWrap.append(orbitLbl, orbitSlider);

        // Tilt slider and Flat button (the same view as a right-drag, for trackpads)
        const tiltWrap = document.createElement('span');
        Object.assign(tiltWrap.style, { display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px' });
        const tiltLbl = document.createElement('span');
        tiltLbl.textContent = 'Tilt:';
        Object.assign(tiltLbl.style, { color: P.sub, whiteSpace: 'nowrap' });
        _tiltSlider = document.createElement('input');
        _tiltSlider.id = 'sv-tilt';
        _tiltSlider.type = 'range'; _tiltSlider.min = '0'; _tiltSlider.step = '1';
        _tiltSlider.max = String(Math.round(_MAX_TILT * 180 / Math.PI));
        _tiltSlider.value = String(Math.round(_tilt * 180 / Math.PI));
        _tiltSlider.title = 'Tilt the view: from above, through edge-on in the middle, to below (or hold the right mouse button and drag)';
        Object.assign(_tiltSlider.style, { width: '100px', cursor: 'pointer' });
        _tiltSlider.addEventListener('input', () => {
            _setView(parseFloat(_tiltSlider.value) * Math.PI / 180, _spin);
        });
        const flatBtn = document.createElement('button');
        flatBtn.id = 'sv-flat-btn';
        flatBtn.textContent = 'Flat';
        flatBtn.title = 'Back to the flat view from straight above';
        Object.assign(flatBtn.style, {
            background: 'transparent', border: `1px solid ${P.badge}`,
            color: P.accent, padding: '1px 7px', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '11px', whiteSpace: 'nowrap'
        });
        flatBtn.addEventListener('click', () => { _setView(0, 0); flatBtn.blur(); });
        tiltWrap.append(tiltLbl, _tiltSlider, flatBtn);

        const hideMoonsWrap = document.createElement('label');
        Object.assign(hideMoonsWrap.style, {
            display: 'flex', alignItems: 'center', gap: '5px',
            fontSize: '11px', cursor: 'pointer', whiteSpace: 'nowrap'
        });
        const hideMoonsChk = document.createElement('input');
        hideMoonsChk.type    = 'checkbox';
        hideMoonsChk.checked = _hideMoons;
        Object.assign(hideMoonsChk.style, { cursor: 'pointer' });
        const hideMoonsLbl = document.createElement('span');
        hideMoonsLbl.textContent = 'Hide Moons';
        Object.assign(hideMoonsLbl.style, { color: P.sub });
        hideMoonsChk.addEventListener('change', () => { _hideMoons = hideMoonsChk.checked; });
        hideMoonsWrap.append(hideMoonsChk, hideMoonsLbl);

        const hideHZWrap = document.createElement('label');
        Object.assign(hideHZWrap.style, {
            display: 'flex', alignItems: 'center', gap: '5px',
            fontSize: '11px', cursor: 'pointer', whiteSpace: 'nowrap'
        });
        const hideHZChk = document.createElement('input');
        hideHZChk.type    = 'checkbox';
        hideHZChk.checked = _hideHZ;
        Object.assign(hideHZChk.style, { cursor: 'pointer' });
        const hideHZLbl = document.createElement('span');
        hideHZLbl.textContent = 'Hide HZ';
        Object.assign(hideHZLbl.style, { color: P.sub });
        hideHZChk.addEventListener('change', () => { _hideHZ = hideHZChk.checked; });
        hideHZWrap.append(hideHZChk, hideHZLbl);

        const hideHighlightWrap = document.createElement('label');
        Object.assign(hideHighlightWrap.style, {
            display: 'flex', alignItems: 'center', gap: '5px',
            fontSize: '11px', cursor: 'pointer', whiteSpace: 'nowrap'
        });
        const hideHighlightChk = document.createElement('input');
        hideHighlightChk.type    = 'checkbox';
        hideHighlightChk.checked = _hideMainworldHighlight;
        Object.assign(hideHighlightChk.style, { cursor: 'pointer' });
        const hideHighlightLbl = document.createElement('span');
        hideHighlightLbl.textContent = 'Hide MW';
        Object.assign(hideHighlightLbl.style, { color: P.sub });
        hideHighlightChk.addEventListener('change', () => { _hideMainworldHighlight = hideHighlightChk.checked; });
        hideHighlightWrap.append(hideHighlightChk, hideHighlightLbl);

        _pauseBtn = document.createElement('button');
        _pauseBtn.textContent = '⏸';
        Object.assign(_pauseBtn.style, {
            background: 'transparent', border: `1px solid ${P.badge}`,
            color: P.accent, padding: '3px 10px', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '13px'
        });
        _pauseBtn.addEventListener('click', _togglePause);

        // RTT/AoW System Editor support is still preliminary and slated for an overhaul — T5
        // was closed out 2026-07-16 (OW-19/42/43/44/45/46/47) and is now exposed too.
        let editBtn = null;
        if (edition === 'MgT2E' || edition === 'CT' || edition === 'T5') {
            editBtn = document.createElement('button');
            editBtn.id = 'sv-edit-btn';
            editBtn.textContent = 'Edit System';
            Object.assign(editBtn.style, {
                background: 'transparent', border: `1px solid ${P.badge}`,
                color: P.accent, padding: '3px 10px', cursor: 'pointer',
                fontFamily: 'inherit', fontSize: '11px', whiteSpace: 'nowrap'
            });
            editBtn.addEventListener('click', () => {
                if (typeof SystemEditor !== 'undefined') SystemEditor.openEdit(_hexId);
            });
        }

        // System Sheet — renders the one-page reference sheet for this system
        // and shows it in a pop-up with a Download PNG button. Guarded on the
        // module being present so the viewer still works if js/system_sheet.js
        // is absent, exactly as the flat-map panel guards on window.TerrainPanel.
        let sheetBtn = null;
        if (window.SystemSheet) {
            sheetBtn = document.createElement('button');
            sheetBtn.id = 'sv-sheet-btn';
            sheetBtn.textContent = 'System Sheet';
            sheetBtn.title = 'Show a one-page reference sheet for this system (downloadable as a PNG)';
            Object.assign(sheetBtn.style, {
                background: 'transparent', border: `1px solid ${P.badge}`,
                color: P.accent, padding: '3px 10px', cursor: 'pointer',
                fontFamily: 'inherit', fontSize: '11px', whiteSpace: 'nowrap'
            });
            sheetBtn.addEventListener('click', async () => {
                const st = hexStates.get(_hexId);
                if (!st) return;
                const original = sheetBtn.textContent;
                sheetBtn.textContent = 'Charting…';
                sheetBtn.disabled = true;
                try {
                    // Yield one frame so "Charting…" paints before the
                    // synchronous render blocks the page.
                    await new Promise(r => requestAnimationFrame(() => r()));
                    SystemSheet.open(st, _hexId);
                } catch (err) {
                    console.error('[System Sheet] render failed:', err);
                    if (typeof showToast === 'function') showToast('The system sheet could not be drawn — see the console.', 4000);
                } finally {
                    sheetBtn.textContent = original;
                    sheetBtn.disabled = false;
                }
            });
        }

        // GIF — records the orrery as an animated GIF with the current view and
        // settings. Guarded like the sheet button on its module being loaded.
        let gifBtn = null;
        if (window.GifEncoder) {
            gifBtn = document.createElement('button');
            gifBtn.id = 'sv-gif-btn';
            gifBtn.textContent = 'GIF';
            gifBtn.title = 'Record the orrery as an animated GIF, using the current view and settings';
            Object.assign(gifBtn.style, {
                background: 'transparent', border: `1px solid ${P.badge}`,
                color: P.accent, padding: '3px 10px', cursor: 'pointer',
                fontFamily: 'inherit', fontSize: '11px', whiteSpace: 'nowrap'
            });
            gifBtn.addEventListener('click', _openGifDialog);
        }

        // Distances — live world-to-world distances (also the D key)
        const distBtn = document.createElement('button');
        distBtn.id = 'sv-dist-btn';
        distBtn.textContent = 'Distances';
        const canMeasure = _hasRealDistances(sys);
        distBtn.disabled = !canMeasure;
        distBtn.title = canMeasure
            ? 'Show the distances between worlds in Mkm on the current date (D)'
            : 'RTT systems record no orbital distances, so there is nothing to measure';
        Object.assign(distBtn.style, {
            background: 'transparent', border: `1px solid ${P.badge}`,
            color: P.accent, padding: '3px 10px', cursor: canMeasure ? 'pointer' : 'not-allowed',
            fontFamily: 'inherit', fontSize: '11px', whiteSpace: 'nowrap', opacity: canMeasure ? '1' : '0.45'
        });
        distBtn.addEventListener('click', () => { _toggleDistances(); distBtn.blur(); });

        // Objects on orbits — asteroids, stations and the like the user places
        const objBtn = document.createElement('button');
        objBtn.id = 'sv-obj-btn';
        objBtn.textContent = 'Objects';
        objBtn.title = 'Place an asteroid, station or other object on a world\'s or belt\'s orbit';
        objBtn.style.cssText = gifBtn ? gifBtn.style.cssText : distBtn.style.cssText;
        objBtn.addEventListener('click', () => { _toggleObjects(); objBtn.blur(); });

        const closeBtn = document.createElement('button');
        closeBtn.textContent = '✕';
        Object.assign(closeBtn.style, {
            background: 'transparent', border: `1px solid ${P.badge}`,
            color: P.accent, padding: '3px 10px', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '13px'
        });
        closeBtn.addEventListener('click', close);
        closeBtn.style.flexShrink = '0';

        topRow.append(title, editionBadge, sub, hint, closeBtn);
        ctrlRow.append(...[yearWrap, dayWrap, speedWrap, linearWrap, simpleWrap, orbitWrap, tiltWrap, hideMoonsWrap, hideHZWrap, hideHighlightWrap, _pauseBtn, distBtn, window.OrbitObjects ? objBtn : null, sheetBtn, gifBtn, editBtn].filter(Boolean));
        header.append(topRow, ctrlRow);
        _overlay.appendChild(header);

        _orrCanvas = document.createElement('canvas');
        Object.assign(_orrCanvas.style, { display: 'block', cursor: 'crosshair' });
        _overlay.appendChild(_orrCanvas);

        _tooltip = document.createElement('div');
        Object.assign(_tooltip.style, {
            position: 'fixed', display: 'none', pointerEvents: 'none',
            background: _lightMode ? 'rgba(255,255,255,0.97)' : 'rgba(10,14,20,0.95)',
            border: `1px solid ${P.badge}`,
            color: P.text,
            padding: '8px 12px', fontSize: '12px', lineHeight: '1.65',
            maxWidth: '280px', zIndex: '9100', fontFamily: 'inherit'
        });
        _overlay.appendChild(_tooltip);

        document.body.appendChild(_overlay);

        const headerH = header.getBoundingClientRect().height || 44;
        _canvasW = window.innerWidth;
        _canvasH = window.innerHeight - headerH;
        _orrCanvas.style.width  = _canvasW + 'px';
        _orrCanvas.style.height = _canvasH + 'px';

        const dpr = window.devicePixelRatio || 1;
        _orrCanvas.width  = Math.round(_canvasW * dpr);
        _orrCanvas.height = Math.round(_canvasH * dpr);
        _orrCtx = _orrCanvas.getContext('2d');
        _orrCtx.scale(dpr, dpr);

        _orrCanvas.addEventListener('wheel',      _onWheel,     { passive: false });
        _orrCanvas.addEventListener('mousedown',  _onMouseDown);
        _orrCanvas.addEventListener('mousemove',  _onMouseMove);
        _orrCanvas.addEventListener('mouseleave', () => { _hideTooltip(); if (_placing) _placing.mouse = null; });
        window.addEventListener('mousemove', _onWindowMouseMove);
        window.addEventListener('mouseup',   _onWindowMouseUp);
        window.addEventListener('contextmenu', _onContextMenu, true);
    }

    // ── Orrery Draw ───────────────────────────────────────────────────────────

    function _redraw() { /* animation loop redraws every frame */ }

    function _startLoop() {
        _lastFrameTime = performance.now();
        function tick(now) {
            if (!_paused) {
                const deltaDay = ((now - _lastFrameTime) / 1000) * _speedDaysPerSec;
                _gameDay += deltaDay;
                while (_gameDay > 365) { _gameDay -= 365; _gameYear++; }
                while (_gameDay < 1)   { _gameDay += 365; _gameYear--; }
                _updateDateDisplay();
            }
            const dtSec = (now - _lastFrameTime) / 1000;
            _lastFrameTime = now;
            _faceBudget = 1;
            _drawOrrery();
            // Following a world: re-anchor it and draw again, so it never lags a frame.
            if (_follow && !_dragging && _applyFollow(dtSec)) _drawOrrery();
            if (_placing) _drawPlacing();
            _updateDistances();
            _animFrameId = requestAnimationFrame(tick);
        }
        _animFrameId = requestAnimationFrame(tick);
    }

    function _drawOrrery() {
        if (!_orrCtx || !_canvasW || !_canvasH) return;
        const W   = _canvasW;
        const H   = _canvasH;
        const ctx = _orrCtx;

        ctx.clearRect(0, 0, W, H);
        _hitBodies = [];
        _drawnOrbits = [];
        if (_placing) _orbitPicks = [];
        // Tilted: lines first, then every body from far to near. Flat: drawn as they come.
        _bodyQueue = _tilt ? [] : null;
        _starLines = _tilt ? new Map() : null;

        const sys    = _sys;
        const stars  = sys.stars || [];
        const worlds = (sys.worlds || []).filter(w => w.type !== 'Empty');

        // Max AU in system → calibrate base log scale
        // (true scale fits the far end of an elliptical orbit; the log view's layout does its own fitting)
        let maxAU = 1;
        const farthest = (b, au) => _linearScale ? au * (1 + _shownEcc(b)) : au;
        worlds.forEach(w => { maxAU = Math.max(maxAU, farthest(w, w.au || 0)); });
        stars.slice(1).forEach(s => { maxAU = Math.max(maxAU, farthest(s, _starCompanionAU(s))); });
        maxAU = Math.max(maxAU * 1.18, 2);

        const margin     = 70;
        const baseMaxR   = Math.min(W, H) / 2 - margin;
        const scaledMaxR = baseMaxR * _viewZoom;

        const originX = W / 2 + _viewOffX;
        const originY = H / 2 + _viewOffY;

        // Primary worlds — defined early so the companion ring pre-computation can reference them
        const primaryWorlds = worlds.filter(w =>
            w.orbitType === 'P-Type' ||
            (w.orbitType === 'S-Type' && (w.parentStarIdx === 0 || w.parentStarIdx === undefined))
        );

        // Pre-compute companion orbit ring radii that honour the true AU order.
        // A close companion gets a minimum visibility bump, but that bump is capped so
        // its ring never visually crosses outside any body at a larger AU from the same parent.
        // Sub-companions (orbiting a secondary star, not the primary) keep a small fixed floor.
        const _COMP_MIN_PX  = 20;  // desired minimum ring radius for visibility
        const _COMP_ABS_MIN =  4;  // absolute floor — ring never drawn smaller than this
        const _COMP_GAP     =  3;  // pixel gap to maintain between adjacent rings
        const _compRingR    = new Map();
        stars.slice(1).forEach(s => {
            const pIdx   = s.parentStarIdx ?? 0;
            const compAU = _starCompanionAU(s);
            const natR   = _scaleR(compAU, maxAU, scaledMaxR);
            if (_linearScale || pIdx !== 0) {
                // Linear mode or sub-companion: simple floor, no ordering constraint needed
                _compRingR.set(s, _linearScale ? Math.max(30, natR) : Math.max(8, natR));
                return;
            }
            // Primary companion: find pixel radius of nearest outer body in primary orbit
            let outerMinR = Infinity;
            primaryWorlds.forEach(w => {
                if ((w.au || 0) > compAU)
                    outerMinR = Math.min(outerMinR, _scaleR(w.au || 0, maxAU, scaledMaxR));
            });
            stars.slice(1).forEach(t => {
                if (t !== s && (t.parentStarIdx ?? 0) === 0 && _starCompanionAU(t) > compAU)
                    outerMinR = Math.min(outerMinR, _scaleR(_starCompanionAU(t), maxAU, scaledMaxR));
            });
            let r = Math.max(natR, _COMP_MIN_PX);
            if (outerMinR !== Infinity && r >= outerMinR - _COMP_GAP)
                r = Math.max(natR, outerMinR - _COMP_GAP - 1);
            _compRingR.set(s, Math.max(r, _COMP_ABS_MIN));
        });

        // Orbit layout in the log view (2026-12-08, Sean: "Can we not replicate how
        // Navigator handles it?"). Navigator's SystemLayout (OrbitRadii / BuildHierarchy):
        // each star's own worlds are spread on their own log scale from 20% to 100% of
        // the view with a minimum gap, a companion among them takes the radius its AU
        // gives, one beyond them stacks outside — so a far companion no longer squeezes
        // the inner worlds against the star. Then the no-overlap pass (_pushRings) pushes
        // any ring whose bodies (with moons and rings) would touch its neighbour's, and
        // the whole layout (companions too) is scaled to fit the view, as Navigator fits its
        // content; bodies shrink (_bodyFit) only if the pushes alone overflow it. Zoom stays
        // geometric.
        // Elliptical orbits (2026-12-24): a world whose orbit really crosses another's is
        // drawn crossing it (_findCrossers, _placeCrossers). For the rest the layout keeps
        // the same clearance all the way round. If they still leave no room with bodies at
        // their smallest, how far an ellipse may sit off-centre (px, `cap`) is limited to
        // the most that fits, and orbits past it are rounded off. Linear is always true.
        _crossBodies = new Set();
        let primaryRadii = null;
        let primaryEcc   = null;
        const compEcc    = new Map();   // companion star → eccentricity as drawn
        const worldIdxMap = new Map(worlds.map((w, i) => [w, i]));   // stable index for the angle hashes
        let subRadii     = new Map();   // companion star → its layout (radii: Map world → drawn radius)
        let hzPairs      = null;
        _bodyFit = 1;
        if (_NO_OVERLAP && !_linearScale) {
            // Past zoom 1, lay out the system once at zoom 1 (baseMaxR, g = 1) and
            // scale all orbit radii linearly by _viewZoom. Because bodies grow
            // sub-linearly (_bodyGrowth = zoom^0.65), inter-orbit space opens up
            // immediately with zero chance of overlap and exact cursor-anchored zoom.
            const zoomScale = (_growBodies && _viewZoom > 1) ? _viewZoom : 1;
            const g         = zoomScale > 1 ? 1 : _bodyGrowth();
            const avail     = (_growBodies && _viewZoom < 1) ? baseMaxR * _viewZoom : baseMaxR;
            const byAu  = (a, b) => (a.au || 0) - (b.au || 0) || String(a.name || '').localeCompare(String(b.name || ''));
            const wide = Math.max(1, (W / 2 - margin) / baseMaxR);
            const setOf = sIdx => sIdx === 0 ? primaryWorlds
                : worlds.filter(w => w.orbitType === 'S-Type' && w.parentStarIdx === sIdx);
            const fitKey = [_hexId, avail, wide, g, _hideMoons, _hideMainworldHighlight, _simpleOrbits].join('|');
            const fresh  = !_layoutFit || _layoutFit.sys !== sys || _layoutFit.key !== fitKey;
            const crossers = fresh ? new Set() : _layoutFit.crossers;
            if (fresh) stars.forEach((_, sIdx) => {
                _findCrossers(setOf(sIdx).map(w => ({ body: w, au: w.au || 0, e: _shownEcc(w) })).concat(
                    stars.filter((c, ci) => ci !== 0 && ci !== sIdx && (c.parentStarIdx ?? 0) === sIdx)
                         .map(c => ({ body: c, star: true, au: _starCompanionAU(c), e: _shownEcc(c) }))
                )).forEach(w => crossers.add(w));
            });
            crossers.forEach(w => { _crossBodies.add(w); (w.moons || []).forEach(m => _crossBodies.add(m)); });
            const layoutAt = (R, fit, cap) => {
                const gs = g * fit, gap = _LAYOUT_GAP * fit;
                const subs = new Map();
                const around = (sIdx, depth) => {
                    const top  = sIdx === 0;
                    const st   = stars[sIdx] || {};
                    const own  = setOf(sIdx).slice().sort(byAu);
                    const wl   = own.filter(w => !crossers.has(w));
                    const core = _starBodyRadius(st) * _STAR_CLEAR;
                    const inner = top ? Math.max(_NAV.inner * R, core + gap) : core + _NAV.compInnerGap * R;
                    const outer = top ? Math.max(R, inner) : inner + Math.max(_NAV.compSpan, (wl.length - 1) * _NAV.compGap) * R;
                    const radii = _navOrbitRadii(wl.map(w => w.au || 0), inner, outer, (top ? _NAV.minGap : _NAV.compGap) * R);
                    const items = wl.map((w, i) => ({
                        key: w, world: true, au: w.au || 0, nat: radii[i],
                        e: Math.min(_shownEcc(w), cap / Math.max(radii[i], 1)), peri: _periAngle(w),
                        reach: _isBeltBody(w) ? _BELT_REACH : _worldReach(w, gs),
                    }));
                    const lastAu = wl.length ? (wl[wl.length - 1].au || 0) : 0;
                    let stackR = (wl.length ? radii[wl.length - 1] : core) + _NAV.compOutsideGap * R;
                    if (depth < 4) stars.map((c, ci) => ({ c, ci, au: _starCompanionAU(c) }))
                        .filter(x => x.ci !== 0 && x.ci !== sIdx && (x.c.parentStarIdx ?? 0) === sIdx)
                        .sort((a, b) => a.au - b.au)
                        .forEach(({ c, ci, au }) => {
                            const sub = around(ci, depth + 1);
                            if (sub.radii.size) subs.set(c, sub);
                            const reach = Math.max(_starBodyRadius(c) * _STAR_CLEAR, sub.radii.size ? sub.outer : 0);
                            let nat;
                            if (wl.length && au <= lastAu) nat = _navAmongWorlds(au, wl, radii, inner);
                            else { nat = stackR + reach; stackR = nat + reach + _NAV.compOutsideGap * R; }
                            items.push({ key: c, au, nat, reach,
                                         e: Math.min(_shownEcc(c), cap / Math.max(nat, 1)), peri: _periAngle(c) });
                        });
                    const lay = _pushRings(items, core, gap, wide);
                    lay.worldsOuter = 0;
                    items.forEach(it => {
                        if (it.world) lay.worldsOuter = Math.max(lay.worldsOuter, it.far);
                    });
                    const crossing = own.filter(w => crossers.has(w)).map(w => ({
                        key: w, au: w.au || 0, e: _shownEcc(w), reach: _worldReach(w, gs) }));
                    if (crossing.length) _placeCrossers(lay, crossing, items.map(it => ({
                        au: it.au, trueE: _shownEcc(it.key), r: lay.radii.get(it.key), e: it.e })),
                        core, gap, (inner + outer) / 2, wide);
                    if (top) {   // natural log radius → drawn, for the HZ band
                        lay.pairs = [[0, 0]].concat(items.map(it => [
                            it.world ? _scaleR(it.key.au || 0, maxAU, scaledMaxR) : _compRingR.get(it.key),
                            lay.radii.get(it.key)]).sort((a, b) => a[0] - b[0]));
                    }
                    return lay;
                };
                const lay = around(0, 0);
                lay.subs = subs;
                return lay;
            };
            // Fit the whole layout to the view (Navigator fits its content radius).
            const solve = cap => {
                let R = avail, lay = layoutAt(R, 1, cap);
                for (let k = 0; k < 6 && lay.span > avail * 1.001; k++) {
                    const prevOuter = lay.span;
                    R *= avail / lay.span;
                    lay = layoutAt(R, 1, cap);
                    if (lay.span >= prevOuter - 0.5) break;
                }
                let fit = 1;
                if (lay.span > avail * 1.001) {
                    let lo = _MIN_BODY_FIT, hi = 1;
                    for (let k = 0; k < 16; k++) {
                        const mid = (lo + hi) / 2;
                        if (layoutAt(R, mid, cap).span > avail) hi = mid; else lo = mid;
                    }
                    fit = lo;
                    lay = layoutAt(R, fit, cap);
                }
                return { R, fit, cap, span: lay.span };
            };
            // Solved once and kept until something it depends on changes: the
            // search for the cap is too much work for every frame.
            if (fresh) {
                const maxE = Math.max(0, ...worlds.map(_shownEcc), ...stars.slice(1).map(_shownEcc));
                let best = solve(Infinity);
                if (maxE > 0 && best.span > avail * 1.001) {
                    best = solve(0);
                    const limit = Math.max(avail * 1.001, best.span);   // never spill further than circles do
                    let lo = 0, hi = avail;
                    for (let k = 0; k < 10; k++) {
                        const mid = (lo + hi) / 2, got = solve(mid);
                        if (got.span > limit) hi = mid; else { lo = mid; best = got; }
                    }
                }
                _layoutFit = Object.assign(best, { sys, key: fitKey, crossers });
            }
            const fit = _layoutFit.fit;
            const lay = layoutAt(_layoutFit.R, fit, _layoutFit.cap);
            if (zoomScale > 1) {
                lay.radii.forEach((v, k) => lay.radii.set(k, v * zoomScale));
                lay.subs.forEach(sub => sub.radii.forEach((v, k) => sub.radii.set(k, v * zoomScale)));
                if (lay.pairs) lay.pairs = lay.pairs.map(([n, d]) => [n, d * zoomScale]);
            }
            _bodyFit     = fit;
            primaryRadii = lay.radii;
            primaryEcc   = lay.ecc;
            subRadii     = lay.subs;
            hzPairs      = lay.pairs;
            const all = [lay, ...lay.subs.values()];
            stars.slice(1).forEach(s => {
                const owner = all.find(l => l.radii.has(s));
                if (owner) { _compRingR.set(s, owner.radii.get(s)); compEcc.set(s, owner.ecc.get(s)); }
            });
        }
        const _compNatR = new Map(_compRingR);   // sub-systems are drawn by their own layout above


        // Companion star screen positions
        const companions = stars.slice(1);
        const starPos    = new Map();
        starPos.set(0, { cx: originX, cy: originY, cz: 0 });

        // Elapsed in-game years drives all orbital angles
        const elapsed_years = _elapsedYears();

        // Companion star positions — physical Kepler periods
        companions.forEach((s, i) => {
            const angle     = _starAngle(s, i + 1, elapsed_years);
            const dist      = _compRingR.get(s) *
                              _ellipseF(compEcc.get(s) ?? _shownEcc(s), angle - _periAngle(s));
            const parentPos = starPos.get(s.parentStarIdx ?? 0) || starPos.get(0);
            const p         = _project(dist * Math.cos(angle), dist * Math.sin(angle), _drawnLean(_starLean(s, i + 1)));
            starPos.set(i + 1, { cx: parentPos.cx + p.x, cy: parentPos.cy + p.y, cz: parentPos.cz + p.z });
        });

        if (!_lightMode) (_shaded ? _drawSky : _drawStarField)(ctx, W, H);

        // HZ band — hzAU is set by the normaliser for all editions
        const hzAU      = sys.hzAU !== undefined ? sys.hzAU : _orbitToAU(sys.hzco || 3);
        let   hzInnerPx = _scaleR(hzAU * 0.70, maxAU, scaledMaxR);
        let   hzOuterPx = _scaleR(hzAU * 1.55, maxAU, scaledMaxR);
        if (hzPairs) {   // keep the band where the laid-out worlds are
            hzInnerPx = _mapRadius(hzPairs, hzInnerPx);
            hzOuterPx = _mapRadius(hzPairs, hzOuterPx);
        }
        if (!_hideHZ) _drawHZBand(ctx, originX, originY, hzInnerPx, hzOuterPx);

        // Companion orbit rings + sub-orreries
        companions.forEach((s, i) => {
            const sIdx      = i + 1;
            const pos       = starPos.get(sIdx);
            const orbitR    = _compRingR.get(s);
            const parentPos = starPos.get(s.parentStarIdx ?? 0) || { cx: originX, cy: originY };

            if (_orbitOpacity > 0 && orbitR <= _MAX_DASHED_RING_RADIUS) {
                const orbitAlpha = _lightMode ? _orbitOpacity * 0.80 : _orbitOpacity * 0.55;
                const e = compEcc.get(s) ?? _shownEcc(s);
                const lean = _drawnLean(_starLean(s, sIdx));
                _lineRoundStar(s.parentStarIdx ?? 0, orbitR * (1 - e), () => {
                    _orbitPath(ctx, parentPos.cx, parentPos.cy, orbitR, e, _periAngle(s), lean);
                    ctx.strokeStyle = `rgba(69, 162, 158, ${orbitAlpha.toFixed(3)})`;
                    ctx.lineWidth   = 1 + _orbitOpacity * 1.5;
                    ctx.setLineDash([4, 6]);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }, lean);
            }

            const sWorlds = worlds.filter(
                w => w.orbitType === 'S-Type' && w.parentStarIdx === sIdx
            );
            if (sWorlds.length > 0) {
                const subMaxAU    = sWorlds.reduce((m, w) => Math.max(m, w.au || 0), 0.01) * 1.2;
                // From the natural ring radius, so pushing the companion out doesn't
                // also inflate its sub-system past the reach the layout allowed it.
                const subMaxR     = _compNatR.get(s) * 0.28;
                const compStarMass = ((stars[sIdx] || {}).mass) || 1;
                const sub = subRadii.get(s);
                _drawWorldSet(ctx, sWorlds, sIdx, pos, subMaxAU, subMaxR, elapsed_years, compStarMass, worldIdxMap,
                              sub ? sub.radii : null, sub ? sub.ecc : null);
            }
        });

        // Primary worlds
        if (primaryWorlds.length > 0) {
            const primaryStarMass = ((stars[0] || {}).mass) || 1;
            _drawWorldSet(ctx, primaryWorlds, 0, starPos.get(0), maxAU, scaledMaxR, elapsed_years, primaryStarMass, worldIdxMap,
                          primaryRadii, primaryEcc);
        }

        // Stars — topmost layer
        stars.forEach((s, i) => {
            const pos = starPos.get(i);
            _drawBody(pos.cz, () => {
                _drawStar(ctx, s, pos.cx, pos.cy, i);
                const lines = _starLines && _starLines.get(i);
                if (lines) lines.forEach(l => _clipFrontHalf(ctx, pos.cx, pos.cy, _starBodyRadius(s), l.draw, l.front));
                _hitBodies.push({
                    kind: 'star', body: s,
                    cx: pos.cx, cy: pos.cy, z: pos.cz,
                    r: _starBodyRadius(s) + 8
                });
            });
        });

        if (_bodyQueue) _bodyQueue.sort((a, b) => a.z - b.z).forEach(b => b.draw());
        _bodyQueue = null;
        _starLines = null;
    }

    // Draws a body now, or (tilted) queues it to be drawn in order of depth.
    function _drawBody(z, draw) {
        if (_bodyQueue) _bodyQueue.push({ z, draw }); else draw();
    }

    // ── World set ─────────────────────────────────────────────────────────────

    // A size-0 mainworld is an asteroid cluster — draw as a belt ring.
    function _isMainworldBelt(w) {
        if (w.type !== 'Mainworld') return false;
        if (w.size === 0) return true;
        if (w.uwp && w.uwp[1] === '0') return true;
        return false;
    }

    function _isBeltBody(w) {
        return w.type === 'Planetoid Belt' || _isMainworldBelt(w);
    }

    // `radii` (optional): Map world → drawn ring radius from the no-overlap
    // layout; without it each ring sits at its natural radius. `eccs` likewise:
    // Map world → eccentricity as drawn; without it, the true one.
    // `sIdx`, `pos`: the star they go round and where it is drawn.
    function _drawWorldSet(ctx, worldList, sIdx, pos, maxAU, maxPx, elapsed_years, starMass, worldIdxMap, radii, eccs) {
        const { cx, cy, cz } = pos;
        const eccR   = w => (eccs && eccs.has(w)) ? eccs.get(w) : _shownEcc(w);
        const ringR  = w => (radii && radii.has(w)) ? radii.get(w) : _scaleR(w.au || 0, maxAU, maxPx);
        const belts  = worldList.filter(_isBeltBody);
        const bodies = worldList.filter(w => !_isBeltBody(w));

        if (_placing) worldList.forEach(w => {
            const r = ringR(w);
            if (r >= 2) _orbitPicks.push({ world: w, wIdx: worldIdxMap.get(w) ?? 0, starMass, elapsed_years,
                                           cx, cy, r, e: eccR(w), peri: _periAngle(w) });
        });

        belts.forEach(w => {
            const r      = ringR(w);
            const isMW   = _isMainworldBelt(w);
            const wIdx   = worldIdxMap.get(w) ?? 0;
            const angle  = _worldAngle(w, wIdx, starMass, elapsed_years);
            _lineRoundStar(sIdx, r, () => _shaded
                ? _drawBeltRocks(ctx, cx, cy, r, angle, isMW && !_hideMainworldHighlight, _hexId + '|belt|' + (w.name || wIdx))
                : _drawBeltRing(ctx, cx, cy, r, isMW && !_hideMainworldHighlight, -(angle * r)));
            if (isMW && w.name && !_hideMainworldHighlight) {
                ctx.save();
                ctx.fillStyle = _lightMode ? '#0d6b64' : '#66fcf1';
                ctx.font      = '11px "Share Tech Mono", monospace';
                ctx.textAlign = 'center';
                ctx.fillText(w.name, cx, cy - r * Math.abs(Math.cos(_tilt)) - 8);
                ctx.restore();
            }
            _hitBodies.push({
                kind: isMW ? 'world' : 'belt',
                body: w, cx, cy, r: r + 7, innerR: r - 7
            });
        });

        if (_orbitOpacity > 0) bodies.forEach(w => {
            const r = ringR(w);
            if (r < 2) return;
            const worldAlpha = _lightMode ? _orbitOpacity * 0.65 : _orbitOpacity * 0.40;
            const lean = _drawnLean(_worldLean(w, worldIdxMap.get(w) ?? 0));
            _lineRoundStar(sIdx, r * (1 - eccR(w)), () => {
                _orbitPath(ctx, cx, cy, r, eccR(w), _periAngle(w), lean);
                ctx.strokeStyle = `rgba(69, 162, 158, ${worldAlpha.toFixed(3)})`;
                ctx.lineWidth   = 1 + _orbitOpacity * 1.5;
                ctx.stroke();
            }, lean);
        });

        bodies.forEach(w => {
            const wIdx   = worldIdxMap.get(w) ?? 0;
            const angle  = _worldAngle(w, wIdx, starMass, elapsed_years);
            _drawnOrbits.push({ name: w.name || '', r: ringR(w), e: eccR(w), trueE: _eccOf(w), au: w.au || 0,
                                star: w.orbitType === 'P-Type' ? 0 : (w.parentStarIdx ?? 0), crosses: _crossBodies.has(w),
                                angle, lean: _worldLean(w, wIdx), retrograde: !!w.retrograde });
            const r      = ringR(w) * _ellipseF(eccR(w), angle - _periAngle(w));
            const p      = _project(r * Math.cos(angle), r * Math.sin(angle), _drawnLean(_worldLean(w, wIdx)));
            const light  = { x: -p.x, y: -p.y, z: -p.z };   // toward its star; its moons share it
            _drawBody(cz + p.z, () => _drawWorld(ctx, w, cx + p.x, cy + p.y, elapsed_years, wIdx, cz + p.z, light));
        });

        if (_objects && !_hideObjects) worldList.forEach(w => (_objects.get(w) || []).forEach(rec => {
            const wIdx  = worldIdxMap.get(w) ?? 0;
            const angle = _worldAngle(w, wIdx, starMass, elapsed_years, OrbitObjects.offsetDeg(rec) * Math.PI / 180);
            const r     = ringR(w) * _ellipseF(eccR(w), angle - _periAngle(w));
            const p     = _project(r * Math.cos(angle), r * Math.sin(angle), _drawnLean(_worldLean(w, wIdx)));
            _drawBody(cz + p.z, () => _drawObject(ctx, rec, w, cx + p.x, cy + p.y, cz + p.z));
        }));
    }

    // ── Objects on orbits ─────────────────────────────────────────────────────

    // The bodies an object can share an orbit with, keyed by name; the first of a
    // name wins, as everywhere else a body is looked up by its name.
    function _objectHosts(sys = _sys) {
        const seen = new Map();
        ((sys && sys.worlds) || []).forEach(w => {
            if (w.type === 'Empty' || !(w.au > 0) || !w.name || !w.name.trim()) return;
            const key = OrbitObjects.keyOf(w.name);
            if (!seen.has(key)) seen.set(key, w);
        });
        return seen;
    }

    // Map world of `sys` → its records. The exporters list objects from this too, so
    // a page names exactly the objects its orrery image draws.
    function objectsByWorld(sys, state) {
        const out = new Map();
        if (!window.OrbitObjects || !state) return out;
        const hosts = _objectHosts(sys);
        OrbitObjects.list(state).forEach(({ host, rec }) => {
            const w = hosts.get(host);
            if (w) out.set(w, (out.get(w) || []).concat(rec));
        });
        return out;
    }

    function _loadObjects() {
        _objects = objectsByWorld(_sys, (typeof hexStates !== 'undefined') ? hexStates.get(_hexId) : null);
    }

    // A small marker in its own color, with its name beside it. Fixed shapes, not to scale.
    function _drawObject(ctx, rec, host, x, y, z) {
        const r    = Math.max(3.5, 4 * _bodyGrowth() * _bodyFit);
        const ink  = _lightMode ? '#b45309' : '#f0b45a';
        const poly = pts => { ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r)); ctx.closePath(); };
        ctx.save();
        ctx.fillStyle = ctx.strokeStyle = ink;
        ctx.lineWidth = 1.2;
        switch (OrbitObjects.kindOf(rec).key) {
            case 'asteroid':  poly([[-1, -0.2], [-0.4, -0.9], [0.5, -0.8], [1, 0], [0.5, 0.9], [-0.5, 0.7]]); ctx.fill(); break;
            case 'ship':      poly([[0, -1.1], [0.9, 0.9], [0, 0.4], [-0.9, 0.9]]); ctx.fill(); break;
            case 'station':   ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
                              ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, Math.PI * 2); ctx.fill(); break;
            case 'satellite': ctx.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.7);
                              ctx.strokeRect(x - r * 1.2, y - r * 0.4, r * 0.6, r * 0.8);
                              ctx.strokeRect(x + r * 0.6, y - r * 0.4, r * 0.6, r * 0.8); break;
            default:          poly([[0, -1], [1, 0], [0, 1], [-1, 0]]); ctx.fill();
        }
        if (rec.name) {
            ctx.font = '10px "Share Tech Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(rec.name, x + r * 1.3 + 4, y + 3);
        }
        ctx.restore();
        _hitBodies.push({ kind: 'object', body: rec, host, cx: x, cy: y, z, r: r + 5, bodyR: r });
    }

    // ── Placing an object with a click (Sean, 2026-12-28) ─────────────────────
    // The click snaps to an orbit and becomes an angle from its host, so nothing new is
    // saved. The view is laid flat (near edge-on, an orbit's front and back halves meet)
    // and the clock stopped until it is done. The preview is drawn by the live loop
    // only, never by _drawOrrery, so no GIF or exported image can hold it.
    const _PLACE_SNAP_PX = 12;   // how near an orbit a click must be
    const _PLACE_TIE_PX  = 3;    // orbits this close to equally near: the form's own choice wins

    // opts: { host(): the form's host key, onPick(hostKey, degrees), onEnd() }
    function _startPlacing(opts) {
        _endPlacing();
        const back = { tilt: _tilt, spin: _spin, paused: _paused };
        _setView(0, 0);
        if (!_paused) _togglePause();
        _follow = null;   // a followed world would drag the view, and the zoom, back to itself
        _tiltSlider.disabled = _pauseBtn.disabled = true;
        _placing = Object.assign({ back, mouse: null }, opts);
    }

    function _endPlacing() {
        if (!_placing) return;
        const { back, onEnd } = _placing;
        _placing = null;
        _orbitPicks = [];
        _tiltSlider.disabled = _pauseBtn.disabled = false;
        _setView(back.tilt, back.spin);
        if (_paused !== back.paused) _togglePause();
        onEnd();
    }

    // Nearest point of a drawn orbit to a point on screen.
    function _nearestOnOrbit(o, mx, my) {
        const at = a => {
            const r = o.r * _ellipseF(o.e, a - o.peri), x = o.cx + r * Math.cos(a), y = o.cy + r * Math.sin(a);
            return { angle: a, x, y, d: Math.hypot(mx - x, my - y) };
        };
        if (!(o.e > 0)) return at(Math.atan2(my - o.cy, mx - o.cx));
        const N = 360, step = 2 * Math.PI / N;
        let best = at(0);
        for (let i = 1; i < N; i++) { const p = at(i * step); if (p.d < best.d) best = p; }
        let lo = best.angle - step, hi = best.angle + step;
        for (let k = 0; k < 60; k++) {
            const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
            if (at(a).d < at(b).d) hi = b; else lo = a;
        }
        return at((lo + hi) / 2);
    }

    // What a click here would choose: { orbit, key, x, y, deg, onHost }, or null.
    function _placeAt(mx, my) {
        const hosts = _objectHosts(), want = _placing.host();
        const near = _orbitPicks.filter(o => hosts.get(OrbitObjects.keyOf(o.world.name)) === o.world)
            .map(o => Object.assign({ orbit: o, key: OrbitObjects.keyOf(o.world.name) }, _nearestOnOrbit(o, mx, my)))
            .filter(p => p.d <= _PLACE_SNAP_PX).sort((a, b) => a.d - b.d);
        if (!near.length) return null;
        const p = near.find(q => q.key === want && q.d <= near[0].d + _PLACE_TIE_PX) || near[0], o = p.orbit;
        const deg = _aheadAt(o.world, o.wIdx, o.starMass, o.elapsed_years, p.angle) * 180 / Math.PI;
        p.deg = Number(deg.toFixed(4));   // finer than shown: on a very stretched orbit 0.1° of time can be 10° of direction
        const disc = _hitBodies.find(b => b.body === o.world && b.bodyR !== undefined && b.innerR === undefined);
        p.onHost = !!disc && Math.hypot(p.x - disc.cx, p.y - disc.cy) <= disc.bodyR;
        return p;
    }

    function _drawPlacing() {
        if (document.getElementById('se-editor-panel')) { _endPlacing(); return; }   // objects can't change while it is open
        const ctx = _orrCtx, m = _placing.mouse, panning = _dragging && !_downAt;
        const p   = m && !panning ? _placeAt(m.x, m.y) : null;
        const o   = p ? p.orbit : _orbitPicks.find(q => OrbitObjects.keyOf(q.world.name) === _placing.host());
        const ink = _lightMode ? '#b45309' : '#f0b45a';
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle = ink;
        if (o) {
            ctx.globalAlpha = p ? 0.9 : 0.45;
            ctx.lineWidth = 1.5;
            _orbitPath(ctx, o.cx, o.cy, o.r, o.e, o.peri);
            ctx.stroke();
        }
        if (p) {
            ctx.globalAlpha = 1;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
            ctx.stroke();
            const text = p.onHost ? `On top of ${p.orbit.world.name}: zoom in, or type an angle`
                : `${p.orbit.world.name}: ${OrbitObjects.positionText({ pos: 'angle', angle: p.deg })}`;
            ctx.font = '12px "Share Tech Mono", monospace';
            const wide = ctx.measureText(text).width, x = Math.max(4, Math.min(_canvasW - wide - 8, p.x + 14)), y = Math.max(16, p.y - 12);
            ctx.fillStyle = _lightMode ? 'rgba(255,255,255,0.9)' : 'rgba(11,15,20,0.9)';
            ctx.fillRect(x - 4, y - 12, wide + 8, 17);
            ctx.fillStyle = ink;
            ctx.textAlign = 'left';
            ctx.fillText(text, x, y);
        }
        ctx.restore();
    }

    function _toggleObjects() {
        if (_objPanel) { _objPanel.close(); return; }
        if (!_overlay || !window.OrbitObjects) return;
        const changed = () => {
            _loadObjects();
            _hideTooltip();
            if (_distPanel) { _distPanel.sys = null; _updateDistances(true); }
        };
        _objPanel = OrbitObjects.openPanel({
            parent: _overlay, top: _overlay.firstChild.getBoundingClientRect().bottom + 12,
            hexId: _hexId, light: _lightMode, shown: !_hideObjects,
            hosts:    () => [..._objectHosts().values()].map(w => ({ name: w.name, belt: _isBeltBody(w) })),
            onShow:   on => { _hideObjects = !on; changed(); },
            onChange: changed,
            onClose:  () => { _endPlacing(); _objPanel = null; },
            startPlacing: _startPlacing,
            stopPlacing:  _endPlacing,
            // Edit System puts back or replaces the hex's state when it closes
            locked:   () => !!document.getElementById('se-editor-panel'),
        });
    }

    // ── Element drawing ───────────────────────────────────────────────────────

    function _drawStarField(ctx, W, H) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        let s = 0xdeadbeef;
        const _r = () => { s = (Math.imul(s ^ (s >>> 16), 0x45d9f3b) + 1) | 0; return (s >>> 0) / 0x100000000; };
        for (let i = 0; i < 280; i++) {
            const x = _r() * W;
            const y = _r() * H;
            const r = _r() < 0.18 ? 0.9 : 0.45;
            ctx.globalAlpha = 0.08 + _r() * 0.22;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    function _drawHZBand(ctx, cx, cy, innerR, outerR) {
        if (outerR <= innerR || innerR < 0) return;
        const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
        grad.addColorStop(0,    'rgba(80,200,100,0)');
        grad.addColorStop(0.25, 'rgba(80,200,100,0.07)');
        grad.addColorStop(0.75, 'rgba(80,200,100,0.07)');
        grad.addColorStop(1,    'rgba(80,200,100,0)');
        ctx.save();
        if (_tilt) {   // lay the band and its fade onto the orbit plane
            ctx.translate(cx, cy);
            ctx.scale(1, Math.cos(_tilt));
            ctx.translate(-cx, -cy);
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, 0, Math.PI * 2, false);
        ctx.arc(cx, cy, Math.max(0, innerR), 0, Math.PI * 2, true);
        ctx.fill();
        ctx.restore();
    }

    function _drawStar(ctx, s, cx, cy, idx) {
        const r     = _starBodyRadius(s);
        const color = _starColor(s);

        if (_shaded) _drawBrightStar(ctx, cx, cy, r, color);
        else _drawPlainStar(ctx, cx, cy, r, color);

        ctx.save();
        ctx.fillStyle = _lightMode ? '#1a1a2e' : '#c5c6c7';
        ctx.font      = '11px "Share Tech Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(s.name, cx, cy + r + 15);
        if (idx > 0 && s.separation) {
            ctx.fillStyle = _lightMode ? '#4a5568' : '#65706e';
            ctx.font      = '10px "Share Tech Mono", monospace';
            ctx.fillText(s.separation, cx, cy + r + 27);
        }
        ctx.restore();
    }

    function _drawPlainStar(ctx, cx, cy, r, color) {
        ctx.save();
        const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3);
        glow.addColorStop(0, color + (_lightMode ? '66' : 'aa'));
        glow.addColorStop(1, color + '00');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const disc = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r);
        disc.addColorStop(0,   '#ffffff');
        disc.addColorStop(0.4, color);
        disc.addColorStop(1,   color + 'bb');
        ctx.fillStyle = disc;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // A planetary ring — a thin static stroked circle, not an animated orbiting dot. Shared by
    // CT (a moon-slot whose size roll came up 'R', living inside w.moons[]/satellites[]) and
    // MgT2E (the same RAW rule, but stored separately on the planet as w.rings[] rather than
    // inside w.moons[] — see mgt2e_world_engine.js's moon-size-roll-of-'R' branches). Distinct
    // styling from _drawBeltRing's dashed belt line (solid, thinner, silvery) so the two read as
    // different things at a glance.
    function _drawStaticRing(ctx, px, py, dist) {
        _orbitPath(ctx, px, py, dist, 0, 0);
        ctx.strokeStyle = _lightMode ? '#8a8f9488' : '#c8ccd0aa';
        ctx.lineWidth   = 1;
        ctx.stroke();
    }

    function _drawWorld(ctx, w, px, py, elapsed_years, wIdx, pz, light) {
        const g     = _bodyGrowth() * _bodyFit;
        const baseR = _worldBodyRadius(w);
        const r     = baseR * g;
        const color = (_hideMainworldHighlight && w.type === 'Mainworld') ? '#a0a0b0' : _worldColor(w);
        const pd    = _planetDiscFor(w, r);
        const markA = pd ? 1 - pd.fadeOut : 1;   // mainworld ring + label fade before the globe

        if (w.type === 'Mainworld' && !_hideMainworldHighlight && markA > 0) {
            ctx.save();
            ctx.globalAlpha = markA;
            ctx.beginPath();
            ctx.arc(px, py, r + 5, 0, Math.PI * 2);
            ctx.strokeStyle = _lightMode ? '#0d6b64' : '#66fcf1';
            ctx.lineWidth   = 1.5;
            ctx.stroke();
            ctx.restore();
        }

        // Tilted: the planet's rings and the moons beyond it go under its disc, then the near
        // half of the rings and the nearer moons over it. Flat: disc, moons, rings.
        const ringsRound = [];
        const later      = [];   // tilted: [depth, draw] of each moon
        const drawRing   = dist => {
            if (_tilt) ringsRound.push(dist);
            _drawStaticRing(ctx, px, py, dist);
        };
        if (!_tilt) _drawBodyDisc(ctx, px, py, r, color, pd, w, light);

        // Slots from _moonSlots: by orbit letter for T5, list order otherwise,
        // spaced so neighbouring moon discs never touch.
        if (!_hideMoons) _moonSlots(w).forEach(({ moon: m, mi, dist }) => {
            const mDist = dist * g;

            // A Ring (CT: size === 'R', from either generation path — Bottom-Up also sets
            // type:'Ring' but Top-Down doesn't, so size is the one field both paths agree on)
            // is a band around the planet, not a discrete orbiting body — skip the per-frame
            // orbital angle entirely and draw a thin static circle instead.
            if (m.size === 'R') {
                drawRing(mDist);
                _hitBodies.push({ kind: 'moon', body: m, cx: px, cy: py, r: mDist + 3, innerR: mDist - 3 });
                return;
            }

            const period = _moonPeriodYears(m, w);
            const mAngle = _hashEpoch(_hexId + ':moon:' + wIdx + ':' + mi)
                         + (2 * Math.PI / period) * elapsed_years;
            const mp          = _project(mDist * Math.cos(mAngle), mDist * Math.sin(mAngle));
            const mx          = px + mp.x;
            const my          = py + mp.y;
            const isMainworld = m.type === 'Mainworld';
            const moonR       = (isMainworld ? 5 : 3) * g;
            const mpd         = _planetDiscFor(m, moonR);
            const mMarkA      = mpd ? 1 - mpd.fadeOut : 1;

            const drawMoon = () => {
                if (isMainworld && !_hideMainworldHighlight && mMarkA > 0) {
                    ctx.save();
                    ctx.globalAlpha = mMarkA;
                    ctx.beginPath();
                    ctx.arc(mx, my, moonR + 3, 0, Math.PI * 2);
                    ctx.strokeStyle = _lightMode ? '#0d6b64' : '#66fcf1';
                    ctx.lineWidth   = 1.2;
                    ctx.stroke();
                    ctx.restore();
                }

                _drawBodyDisc(ctx, mx, my, moonR,
                    (isMainworld && !_hideMainworldHighlight) ? '#4fc3a1' : '#6a7070', mpd, m, light);

                if (isMainworld && m.name && !_hideMainworldHighlight && mMarkA > 0) {
                    ctx.save();
                    ctx.globalAlpha = mMarkA;
                    ctx.fillStyle = _lightMode ? '#0d6b64' : '#66fcf1';
                    ctx.font      = '10px "Share Tech Mono", monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText(m.name, mx, my - moonR - 5);
                    ctx.restore();
                }

                _hitBodies.push({ kind: 'moon', body: m, cx: mx, cy: my, z: pz + mp.z, r: Math.max(moonR + 6, 9), bodyR: moonR });
            };
            if (_tilt) later.push([mp.z, drawMoon]); else drawMoon();
        });

        // MgT2E rings: RAW's "moon-size roll comes up Ring" outcome is stored on the planet
        // itself (w.rings[]), not inside w.moons[] the way CT's is — see mgt2e_world_engine.js's
        // moon-size-roll-of-'R' branches, which push({}) onto w.rings instead of w.moons. Not
        // interleaved with the moon index sequence above, so rings get their own close-in offset.
        const rings = w.rings || [];
        // Hit areas are pushed after the world's own (below): the hover test runs last-pushed
        // first, and the world's radius (r + 9) covers the first ring, so pushed before it a
        // ring could never be hovered. The planet disc itself (within r + 3) still hits the world.
        const ringHits = [];
        if (!_hideMoons) rings.forEach((rg, ri) => {
            const rDist = (baseR + 6 + ri * 5) * g;
            drawRing(rDist);
            ringHits.push({ kind: 'ring', body: rg, parent: w, ringIdx: ri, ringCount: rings.length, cx: px, cy: py, r: rDist + 3, innerR: rDist - 3 });
        });

        if (_tilt) {
            later.sort((a, b) => a[0] - b[0]);
            later.filter(m => m[0] < 0).forEach(m => m[1]());
            _drawBodyDisc(ctx, px, py, r, color, pd, w, light);
            if (ringsRound.length) _clipFrontHalf(ctx, px, py, r,
                () => ringsRound.forEach(d => _drawStaticRing(ctx, px, py, d)));
        }

        if (w.type === 'Mainworld' && w.name && !_hideMainworldHighlight && markA > 0) {
            ctx.save();
            ctx.globalAlpha = markA;
            ctx.fillStyle = _lightMode ? '#0d6b64' : '#66fcf1';
            ctx.font      = '11px "Share Tech Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(w.name, px, py - r - 8);
            ctx.restore();
        }

        _hitBodies.push({ kind: 'world', body: w, cx: px, cy: py, z: pz, r: Math.max(r + 9, 14), bodyR: r });
        ringHits.forEach(h => _hitBodies.push(h));
        if (_tilt) later.filter(m => m[0] >= 0).forEach(m => m[1]());
    }

    function _drawBeltRing(ctx, cx, cy, r, isMainworld = false, dashOffset = 0) {
        if (r < 2 || r > _MAX_DASHED_RING_RADIUS) return;
        ctx.save();
        _orbitPath(ctx, cx, cy, r, 0, 0);
        ctx.strokeStyle    = isMainworld ? '#4fc3a188' : '#88888855';
        ctx.lineWidth      = isMainworld ? 7 : 5;
        ctx.lineDashOffset = dashOffset;
        ctx.setLineDash([3, 7]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    // ── Wheel: semantic zoom toward mouse ─────────────────────────────────────

    function _onWheel(e) {
        e.preventDefault();
        e.stopPropagation();
        const direction = e.deltaY < 0 ? 1 : -1;
        const factor    = 1.15;
        const rect      = _orrCanvas.getBoundingClientRect();
        const cx        = _canvasW / 2;
        const cy        = _canvasH / 2;
        let   mx        = e.clientX - rect.left;
        let   my        = e.clientY - rect.top;

        // Scrolling in over a world or moon follows it: the zoom centres on it
        // from then on, wherever its orbit carries it (Navigator's zoom focus).
        // A different body is picked only if the cursor has moved since the
        // last scroll: the followed world glides away from a still cursor, and
        // its own moons passing under it must not take over.
        const aimed = !_follow || !_follow.cursor ||
            Math.hypot(mx - _follow.cursor.x, my - _follow.cursor.y) > CLICK_SLOP_PX;
        if (direction > 0 && aimed && !_placing) {
            const under = _findDiscUnderCursor(mx, my);
            if (under && (!_follow || under.body !== _follow.body)) {
                const startZoom = _follow ? _follow.startZoom : (_growBase != null ? _growBase : _viewZoom);
                _follow = { body: under.body, ax: under.cx, ay: under.cy, startZoom };
                if (_growBase == null) _growBase = startZoom;
            }
        }
        if (_follow) _follow.cursor = { x: mx, y: my };
        const followed = _followHit();
        if (!followed) _follow = null;

        // A rocky world drawn at the globe's own opening size (or at max zoom)
        // opens its globe. Zoom and pan are untouched, so scrolling out of the
        // globe returns to exactly this view; it opens again only once the
        // world has been zoomed back below that size.
        if (direction > 0 && followed && _isTerrestrial(followed.body) && _globeArmed &&
            (followed.bodyR >= _globeOpenRadius() || _viewZoom >= _MAX_ZOOM)) {
            if (_openGlobe(followed.body)) { _globeArmed = false; return; }
        }
        if (direction > 0 && !followed && !_placing && _viewZoom >= _MAX_ZOOM) {
            const body = _findTerrestrialUnderCursor(mx, my);
            if (body && _openGlobe(body)) return;
        }

        if (followed) {
            // Zoom about the followed body, where the last frame drew it.
            mx = followed.cx;
            my = followed.cy;
        }

        // Snap to the exact center when the cursor is within a tight tolerance. Mouse
        // coordinates are always whole pixels, but a canvas with an odd width/height has
        // a fractional center (e.g. 357.5) — that sub-pixel gap gets multiplied by `factor`
        // on every tick (offset ~= gap * (1 - factor^n)), so it compounds into a pan large
        // enough to fling the primary off-screen well before reaching deep zoom levels,
        // even though the cursor never actually moved off center.
        const SNAP_PX = 3;
        if (!followed) {
            if (Math.abs(mx - cx) <= SNAP_PX) mx = cx;
            if (Math.abs(my - cy) <= SNAP_PX) my = cy;
        }

        if (direction > 0) {
            const newZoom = Math.min(_viewZoom * factor, _MAX_ZOOM);
            const ratio   = newZoom / _viewZoom;
            _viewOffX = mx - cx - (mx - cx - _viewOffX) * ratio;
            _viewOffY = my - cy - (my - cy - _viewOffY) * ratio;
            _viewZoom = newZoom;
            _redraw();
        } else {
            const newZoom = _viewZoom / factor;
            if (newZoom < 0.5) {
                if (!_placing) close();
            } else {
                const growthBefore = _bodyGrowth();
                const ratio = newZoom / _viewZoom;
                _viewOffX = mx - cx - (mx - cx - _viewOffX) * ratio;
                _viewOffY = my - cy - (my - cy - _viewOffY) * ratio;
                _viewZoom = newZoom;
                // Below the opening size again: the next time it reaches it, the globe opens.
                if (!followed ||
                    followed.bodyR * _bodyGrowth() / growthBefore < _globeOpenRadius()) {
                    _globeArmed = true;
                }
                // Back out to the whole system (or back to where follow began in linear scale): stop following.
                if (_viewZoom <= 1 || (_linearScale && _follow && _viewZoom <= _follow.startZoom)) _follow = null;
                if (_growBase != null && _viewZoom <= _growBase) _growBase = null;
                _redraw();
            }
        }
    }

    // ── Drag-to-pan ───────────────────────────────────────────────────────────

    // A press that ends within CLICK_SLOP_PX of where it started, on a rocky
    // world, is a click: it opens that world's globe. Anything further is a pan.
    const CLICK_SLOP_PX = 4;
    let _downAt = null;

    // Right-drag: up leans the view over, left/right spins it (the near side follows
    // the pointer). A followed world stays followed.
    function _onContextMenu(e) {
        if (e.target !== _orrCanvas && !_tilting && !_swallowMenu) return;
        e.preventDefault();
        _swallowMenu = false;
    }

    function _onMouseDown(e) {
        _swallowMenu = false;
        if (e.button === 2 && _placing) return;   // the view stays flat
        if (e.button === 2 && !_dragging) {
            _tilting = { x: e.clientX, y: e.clientY };
            _swallowMenu = true;
            _hideTooltip();
            _orrCanvas.style.cursor = 'move';
            return;
        }
        if (e.button !== 0 || _tilting) return;
        _dragging = true;
        _dragLast = { x: e.clientX, y: e.clientY };
        _downAt   = { x: e.clientX, y: e.clientY };
        _orrCanvas.style.cursor = 'grabbing';
    }

    function _onWindowMouseMove(e) {
        if (_tilting) {
            if (!(e.buttons & 2)) { _endTilt(); return; }   // released outside the window
            _setView(_tilt - (e.clientY - _tilting.y) * _TILT_PER_PX,
                     _spin - (e.clientX - _tilting.x) * _TILT_PER_PX);
            _tilting = { x: e.clientX, y: e.clientY };
            return;
        }
        if (!_dragging) return;
        if (_downAt && Math.hypot(e.clientX - _downAt.x, e.clientY - _downAt.y) > CLICK_SLOP_PX) {
            _downAt = null;
            _follow = null;   // a pan lets go of the followed world
        }
        _viewOffX += e.clientX - _dragLast.x;
        _viewOffY += e.clientY - _dragLast.y;
        _dragLast  = { x: e.clientX, y: e.clientY };
        _hideTooltip();
        _redraw();
    }

    function _endTilt() {
        _tilting = null;
        if (_orrCanvas) _orrCanvas.style.cursor = 'crosshair';
    }

    function _onWindowMouseUp(e) {
        if (_tilting) { if (e.button === 2) _endTilt(); return; }
        if (!_dragging || (e && e.button === 2)) return;
        _dragging = false;
        if (_orrCanvas) _orrCanvas.style.cursor = 'crosshair';
        const down = _downAt;
        _downAt = null;
        if (!down || !_orrCanvas || !e) return;
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > CLICK_SLOP_PX) return;
        const rect = _orrCanvas.getBoundingClientRect();
        if (_placing) {
            const p = _placeAt(e.clientX - rect.left, e.clientY - rect.top), pick = _placing.onPick;
            if (p && !p.onHost) { _endPlacing(); pick(p.key, p.deg); }
            return;
        }
        _openGlobe(_findTerrestrialUnderCursor(e.clientX - rect.left, e.clientY - rect.top));
    }

    // ── Hover / tooltip ───────────────────────────────────────────────────────

    function _onMouseMove(e) {
        if (_dragging || _tilting) return;
        const rect = _orrCanvas.getBoundingClientRect();
        const mx   = e.clientX - rect.left;
        const my   = e.clientY - rect.top;
        if (_placing) { _placing.mouse = { x: mx, y: my }; _orrCanvas.style.cursor = 'crosshair'; return; }

        let hit = _frontDiscAt(mx, my);
        for (let i = _hitBodies.length - 1; i >= 0 && !hit; i--) {
            if (_inHitArea(_hitBodies[i], mx, my)) hit = _hitBodies[i];
        }

        if (hit) {
            _showTooltip(hit, e.clientX, e.clientY);
            _orrCanvas.style.cursor = 'pointer';
        } else {
            _hideTooltip();
            _orrCanvas.style.cursor = _dragging ? 'grabbing' : 'crosshair';
        }
    }

    // Gravity may be a STRING: RTT gas giants store "Variable (Giant)". It is
    // RAW data, so it prints as stored (Sean, 2026-09-23); calling .toFixed on
    // it threw and killed the tooltip on every RTT gas giant.
    function _fmtGravity(g) {
        return typeof g === 'number' ? `${g.toFixed(2)} G` : String(g);
    }

    function _showTooltip(hit, mx, my) {
        if (!_tooltip) return;
        const body    = hit.body;
        const TH      = _lightMode ? '#0d6b64' : '#66fcf1';   // tooltip heading colour
        const TSUB    = _lightMode ? '#4a5568' : '#8a8f94';   // tooltip secondary colour
        const TBORDER = _lightMode ? '#45a29eaa' : '#45a29e44';
        let html      = '';

        if (hit.kind === 'star') {
            const s = body;
            html += `<div style="color:${TH};margin-bottom:5px;border-bottom:1px solid ${TBORDER};padding-bottom:4px">`;
            html += `${s.name} <span style="color:${TSUB}">(${s.role || 'Primary'})</span></div>`;
            html += `<div>Type: ${s.sType}${s.subType ?? ''} ${s.sClass}</div>`;
            if (s.temp)       html += `<div>Temperature: ${Math.round(s.temp).toLocaleString()} K</div>`;
            if (s.mass)       html += `<div>Mass: ${s.mass.toFixed(3)} M☉</div>`;
            if (s.diam)       html += `<div>Diameter: ${s.diam.toFixed(3)} D☉</div>`;
            if (s.lum)        html += `<div>Luminosity: ${s.lum.toFixed(4)} L☉</div>`;
            if (s.separation) html += `<div>Separation: ${s.separation}</div>`;
            if (s.role !== 'Primary') {
                const compAU = _starCompanionAU(s);
                if (compAU)   html += `<div>Distance: ${compAU.toFixed(3)} AU</div>`;
                if (s.inclination > 0) html += `<div>Inclination: ${s.inclination}°</div>`;
            }

        } else if (hit.kind === 'world') {
            const w = body;
            const _displayType = w.ggType ? `${w.type} ${w.ggType}` : (w.worldType || w.type);
            const typeTag = w.name
                ? ` <span style="color:${TSUB}">(${_displayType})</span>`
                : '';
            html += `<div style="color:${TH};margin-bottom:5px;border-bottom:1px solid ${TBORDER};padding-bottom:4px">`;
            html += `${w.name || w.type}${typeTag}</div>`;
            if (w.orbitId != null) html += `<div>Orbit #: ${w.orbitId.toFixed ? w.orbitId.toFixed(2) : w.orbitId}</div>`;
            if (w.au)              html += `<div>Distance: ${w.au.toFixed(3)} AU</div>`;
            if (w.eccentricity)    html += `<div>Eccentricity: ${w.eccentricity.toFixed(3)}</div>`;
            if (w.inclination > 0) html += `<div>Inclination: ${w.inclination}°</div>`;
            if (w.retrograde)      html += `<div>Orbit: Retrograde</div>`;
            if (w.uwp)             html += `<div style="margin-top:4px">UWP: <strong>${w.uwp}</strong></div>`;
            if (w.starport)        html += `<div>Starport: ${w.starport}</div>`;
            if (w.tl != null)      html += `<div>TL: ${w.tl}</div>`;
            if (w.tradeCodes && w.tradeCodes.length)
                                   html += `<div>Codes: ${w.tradeCodes.join(' ')}</div>`;
            if (w.travelZone && w.travelZone !== 'G')
                                   html += `<div>Zone: ${w.travelZone}</div>`;
            if (w.diamKm)          html += `<div style="margin-top:4px">Diameter: ${w.diamKm.toLocaleString()} km</div>`;
            if (w.mass)            html += `<div>Mass: ${w.mass.toFixed(2)} M⊕</div>`;
            if (w.gravity)         html += `<div>Gravity: ${_fmtGravity(w.gravity)}</div>`;
            if (w.meanTempK)       html += `<div>Mean Temp: ${Math.round(w.meanTempK - 273.15)}°C</div>`;
            const moons = (w.moons || []).filter(m => m.type !== 'Empty');
            if (moons.length)      html += `<div style="margin-top:4px">Moons: ${moons.length}</div>`;
            if (w.rings && w.rings.length) html += `<div>Rings: ${w.rings.length}</div>`;

        } else if (hit.kind === 'object') {
            // Every object under the pointer: two can share a point. Names and notes are
            // typed by the user, so they are escaped.
            const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
            _hitBodies.filter(b => b.kind === 'object' && Math.hypot(b.cx - hit.cx, b.cy - hit.cy) < 4).forEach((b, i) => {
                const rec = b.body;
                html += `<div style="color:${TH};margin:${i ? '8px' : '0'} 0 5px;border-bottom:1px solid ${TBORDER};padding-bottom:4px">`;
                html += `${esc(rec.name || 'Unnamed object')} <span style="color:${TSUB}">(${OrbitObjects.kindOf(rec).label})</span></div>`;
                html += `<div>Shares the orbit of: ${esc(b.host.name)}</div>`;
                html += `<div>Position: ${OrbitObjects.positionText(rec)}</div>`;
                if (_hasRealDistances(_sys)) html += `<div>Distance: ${b.host.au.toFixed(3)} AU</div>`;
                if (rec.note) html += `<div style="margin-top:4px">${esc(rec.note)}</div>`;
            });

        } else if (hit.kind === 'ring') {
            // MgT2E ring (w.rings[]) — it had no tooltip at all before 2026-11-18.
            const p = hit.parent || {};
            const ringNo = hit.ringCount > 1 ? ` ${hit.ringIdx + 1} of ${hit.ringCount}` : '';
            html += `<div style="color:${TH};margin-bottom:5px;border-bottom:1px solid ${TBORDER};padding-bottom:4px">`;
            html += `Ring${ringNo} <span style="color:${TSUB}">(Ring System)</span></div>`;
            if (p.name || p.type)  html += `<div>Around: ${p.name || p.type}</div>`;

        } else if (hit.kind === 'moon') {
            const m           = body;
            const isMainworld = m.type === 'Mainworld';
            const label       = m.name || (isMainworld ? 'Mainworld (Moon)' : 'Moon');
            const typeLabel   = isMainworld ? 'Mainworld Satellite' : 'Satellite';
            html += `<div style="color:${TH};margin-bottom:5px;border-bottom:1px solid ${TBORDER};padding-bottom:4px">`;
            html += `${label} <span style="color:${TSUB}">(${typeLabel})</span></div>`;
            if (m.satelliteOrbit)  html += `<div>Orbit: ${m.satelliteOrbit.name} (${m.satelliteOrbit.letter})</div>`;
            if (m.pd != null)      html += `<div>Orbit: ${m.pd.toFixed(1)} PD from parent</div>`;
            if (m.uwp)             html += `<div style="margin-top:4px">UWP: <strong>${m.uwp}</strong></div>`;
            if (m.starport)        html += `<div>Starport: ${m.starport}</div>`;
            if (m.tl != null)      html += `<div>TL: ${m.tl}</div>`;
            if (m.tradeCodes && m.tradeCodes.length)
                                   html += `<div>Codes: ${m.tradeCodes.join(' ')}</div>`;
            if (m.travelZone && m.travelZone !== 'G')
                                   html += `<div>Zone: ${m.travelZone}</div>`;
            if (m.diamKm)          html += `<div style="margin-top:4px">Diameter: ${m.diamKm.toLocaleString()} km</div>`;
            if (m.mass)            html += `<div>Mass: ${m.mass.toFixed(2)} M⊕</div>`;
            if (m.gravity)         html += `<div>Gravity: ${_fmtGravity(m.gravity)}</div>`;
            if (m.meanTempK)       html += `<div>Mean Temp: ${Math.round(m.meanTempK - 273.15)}°C</div>`;
            if (m.size != null)    html += `<div>Size: ${m.size}</div>`;

        } else if (hit.kind === 'belt') {
            const beltName = body.name ? `${body.name} ` : '';
            html += `<div style="color:${TH};margin-bottom:5px;border-bottom:1px solid ${TBORDER};padding-bottom:4px">`;
            html += `${beltName}<span style="color:${TSUB}">(Planetoid Belt)</span></div>`;
            if (body.orbitId != null) html += `<div>Orbit #: ${body.orbitId.toFixed ? body.orbitId.toFixed(2) : body.orbitId}</div>`;
            if (body.au)              html += `<div>Distance: ${body.au.toFixed(3)} AU</div>`;
            if (body.uwp)             html += `<div style="margin-top:4px">UWP: <strong>${body.uwp}</strong></div>`;
            if (body.starport)        html += `<div>Spaceport: ${body.starport}</div>`;
            if (body.tl != null)      html += `<div>TL: ${body.tl}</div>`;
            if (body.tradeCodes && body.tradeCodes.length)
                                      html += `<div>Codes: ${body.tradeCodes.join(' ')}</div>`;
            if (body.travelZone && body.travelZone !== 'G')
                                      html += `<div>Zone: ${body.travelZone}</div>`;
            if (body.resourceRating != null) html += `<div style="margin-top:4px">Resource: ${body.resourceRating}</div>`;
        }

        _tooltip.innerHTML = html;
        _tooltip.style.display = 'block';

        const W = window.innerWidth, H = window.innerHeight;
        let tx = mx + 16, ty = my - 12;
        if (tx + 295 > W) tx = mx - 305;
        if (ty + 280 > H) ty = my - 290;
        _tooltip.style.left = Math.max(0, tx) + 'px';
        _tooltip.style.top  = Math.max(0, ty) + 'px';
    }

    function _hideTooltip() {
        if (_tooltip) _tooltip.style.display = 'none';
    }

    // ── Distances window ─────────────────────────────────────────────────────
    // World-to-world distances in Mkm at the orrery's date (Sean, 2026-12-22).
    // A path may not pass closer to a star than a set number of star diameters,
    // measured from its centre like the 100D limit: 1 to 100, default 10 (Sean's
    // ruling); a blocked path goes round by the shortest way (js/star_path.js).
    //
    // Positions come from TRUE AU, the true eccentricity and the same angles
    // _drawOrrery uses, never from screen positions: the log view squeezes
    // orbits, nudges them apart and can round off a very stretched one.

    const _MKM_PER_AU       = 149.597870;
    const _SUN_DIAM_MKM     = 1.392700;
    const _DIST_KEY         = 'traveller_orrery_star_clearance';
    const _DIST_DEFAULT     = 10;
    const _DIST_INTERVAL_MS = 100;   // ten readings a second is as fast as anyone can read

    let _distPanel = null;   // { box, body, foot, select, from, clearance, last, stamp } while open

    function _loadClearance() {
        let v = NaN;
        try { v = parseFloat(localStorage.getItem(_DIST_KEY)); } catch (e) { /* storage blocked */ }
        return v >= 1 && v <= 100 ? v : _DIST_DEFAULT;
    }

    // RTT records no orbital distance: the orrery's AU for it is invented for
    // drawing, and an invented value is never printed as fact (Sean, 2026-09-23).
    function _hasRealDistances(sys) {
        return !(sys && (sys.invented || []).includes('au'));
    }

    // Diameter in Mkm. A star with no recorded size gets the app's own estimate.
    function _starDiamMkm(s) {
        if (s.radiusAU > 0) return { mkm: 2 * s.radiusAU * _MKM_PER_AU, estimated: false };
        const known = s.diam > 0 && !(s.invented || []).includes('diam');
        const sol = known ? s.diam
            : UniversalMath.estimateStellarDiameter(s.sType, Number(s.subType) || 0, s.sClass || 'V');
        return { mkm: sol * _SUN_DIAM_MKM, estimated: !known };
    }

    // A companion whose separation is a word or missing is drawn at a stand-in distance.
    function _isStandInCompanion(s) {
        if (s.orbitAU != null) return !!s.orbitStandIn;
        return s.orbitId == null || (_sys && _sys.edition === 'T5');   // T5 orbit ids don't share the AU table
    }

    // Every star and listable world of _sys in Mkm at the current date.
    function _distPositions() {
        const elapsed = _elapsedYears();
        const starDefs = _sys.stars || [];
        const stars = [];
        starDefs.forEach((s, i) => {
            const pIdx = i > 0 ? (s.parentStarIdx ?? 0) : -1;
            const p = stars[pIdx] || { x: 0, y: 0, z: 0, standIns: [], leans: [] };   // same fallback as _drawOrrery
            const out = { star: s, x: 0, y: 0, z: 0, lean: _starLean(s, i), standIns: [], leans: [], diam: _starDiamMkm(s) };
            if (i > 0) {
                const ang = _starAngle(s, i, elapsed);
                const r = _starCompanionAU(s) * _MKM_PER_AU * _ellipseF(_eccOf(s), ang - _periAngle(s));
                const at = _leanPoint(r * Math.cos(ang), r * Math.sin(ang), out.lean);
                out.x = p.x + at.x;
                out.y = p.y + at.y;
                out.z = p.z + at.h;
                out.leans = p.leans.concat(out.lean ? [i] : []);
                out.standIns = p.standIns.concat(_isStandInCompanion(s) ? [i] : []);
            }
            stars.push(out);
        });

        const worlds = [];
        let belts = 0, unplaced = 0;
        (_sys.worlds || []).filter(w => w.type !== 'Empty').forEach((w, wIdx) => {
            const belt = w.type === 'Planetoid Belt';
            if (belt) belts++;
            const sIdx = w.orbitType === 'P-Type' ? 0 : (w.parentStarIdx ?? 0);
            const s = stars[sIdx];
            if (!(w.au > 0) || !s) { if (!belt) unplaced++; return; }
            const lean = _worldLean(w, wIdx);
            const at = ahead => {   // z: height above the main plane
                const ang = _worldAngle(w, wIdx, ((starDefs[sIdx] || {}).mass) || 1, elapsed, ahead);
                const r = w.au * _MKM_PER_AU * _ellipseF(_eccOf(w), ang - _periAngle(w));
                const p = _leanPoint(r * Math.cos(ang), r * Math.sin(ang), lean);
                return { x: s.x + p.x, y: s.y + p.y, z: s.z + p.h };
            };
            const share = { world: w, wIdx, starIdx: sIdx, standIns: s.standIns, leans: s.leans, lean };
            // Objects on this orbit, listed after it (the sort below keeps their order)
            const objs = ((!_hideObjects && _objects && _objects.get(w)) || []).map(rec => Object.assign({
                ref: rec, key: rec.id, object: true, isMain: false, isBelt: false, name: rec.name || 'Unnamed object'
            }, share, at(OrbitObjects.offsetDeg(rec) * Math.PI / 180)));
            if (belt) { worlds.push(...objs); return; }
            const mwMoon = (w.moons || []).find(m => m.type === 'Mainworld');
            worlds.push(Object.assign({
                ref: w, key: String(wIdx), object: false,
                isMain: w.type === 'Mainworld' || !!mwMoon,
                isBelt: _isMainworldBelt(w),
                name: (w.name || `${w.type} ${wIdx + 1}`) + (mwMoon && mwMoon.name ? ` (${mwMoon.name})` : '')
            }, share, at(0)), ...objs);
        });
        worlds.sort((a, b) => a.starIdx - b.starIdx || a.world.au - b.world.au);
        return { stars, worlds, belts, unplaced };
    }

    // One row per other world, in orbital order. `approx`: a belt mainworld has
    // no single position, a stand-in value (above) affects the figure, or an orbit
    // leans (the world's, or a star's that only one of the two goes round), in a
    // direction the system doesn't record (_worldLean, _starLean).
    function _distRows(pos, from, clearance) {
        const circles = pos.stars.map(s => ({ x: s.x, y: s.y, z: s.z, r: clearance * s.diam.mkm }));
        const differ = (a, b) => a.some(i => !b.includes(i)) || b.some(i => !a.includes(i));
        return pos.worlds.filter(w => w !== from).map(w => {
            const level = from.z === w.z && pos.stars.every(s => s.z === from.z);
            const p = (from.lean || w.lean || !level ? StarPath.shortest3 : StarPath.shortest)(from, w, circles);
            const lean = from.world !== w.world && (from.lean || w.lean);   // on one orbit its direction doesn't matter
            return {
                to: w, dist: p.dist, straight: p.straight, via: p.via,
                approx: from.isBelt || w.isBelt || !!lean ||
                    differ(from.standIns, w.standIns) || differ(from.leans, w.leans) ||
                    p.via.some(i => pos.stars[i].diam.estimated || differ(from.standIns, pos.stars[i].standIns) ||
                        differ(from.leans, pos.stars[i].leans))
            };
        });
    }

    function _fmtMkm(v) {
        const dp = v < 10 ? 2 : 1;
        return v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
    }

    function _distFrom(pos) {
        const d = _distPanel;
        // By object, then by name: the System Editor's preview rebuilds every world object.
        return pos.worlds.find(w => w.ref === d.from) ||
               pos.worlds.find(w => d.from && w.name === d.fromName) ||
               pos.worlds.find(w => w.isMain) || pos.worlds[0] || null;
    }

    function _updateDistances(force) {
        const d = _distPanel;
        if (!d || !_sys) return;
        const now = performance.now();
        if (!force && now - d.last < _DIST_INTERVAL_MS) return;
        const stamp = _elapsedYears();
        if (!force && d.stamp === stamp && d.sys === _sys) return;   // paused: nothing moved
        d.last = now;
        d.stamp = stamp;

        const pos = _distPositions();
        const from = _distFrom(pos);
        if (d.sys !== _sys) {
            d.sys = _sys;
            d.select.replaceChildren(...pos.worlds.map(w => {
                const o = document.createElement('option');
                o.value = w.key;
                o.textContent = (w.isMain ? '★ ' : w.object ? '◇ ' : '') + w.name;
                Object.assign(o.style, { background: d.P.bg, color: d.P.text });
                return o;
            }));
            const notes = [
                `As the worlds stand on this date; a destination keeps moving during a trip.`,
                `"Round" means the straight line passes too close to a star, so the shortest way round it is shown, with the extra Mkm after the +.`,
                `A moon is counted at its planet.`
            ];
            if (pos.worlds.some(w => w.object)) notes.push('◇ marks an object you placed on an orbit.');
            if (pos.worlds.some(w => w.isBelt)) notes.push('An asteroid belt mainworld is measured from one point that orbits within the belt.');
            const leaning = pos.stars.filter(s => s.lean).map(s => ({ name: s.star.name, world: s.star })).concat(pos.worlds.filter(w => w.lean && !w.object));
            if (leaning.length) notes.push(`${leaning.map(w => `${w.name} (${w.world.inclination}°)`).join(', ')} ${leaning.length > 1 ? 'have orbits' : 'has an orbit'} that leans out of the plane of the others. The system records the angle but not the direction, so the direction is the app's own.`);
            if (_simpleOrbits && (leaning.length || pos.stars.some((s, i) => i && _eccOf(s.star) > 0) || pos.worlds.some(w => _eccOf(w.world) > 0)))
                notes.push('Simple orbits is on: the picture shows plain circles, while these distances use the real orbits.');
            if (pos.belts) notes.push(`Not listed: ${pos.belts} planetoid belt${pos.belts > 1 ? 's' : ''}, which have no single position.`);
            if (pos.unplaced) notes.push(`Not listed: ${pos.unplaced} world${pos.unplaced > 1 ? 's' : ''} with no recorded distance from a star.`);
            d.notes = notes;
        }
        if (from) { d.from = from.ref; d.fromName = from.name; d.select.value = from.key; }

        const rows = from ? _distRows(pos, from, d.clearance) : [];
        d.rows = rows;
        // Reuse the row elements: only their text changes from one reading to the next.
        while (d.body.children.length > rows.length) d.body.lastChild.remove();
        while (d.body.children.length < rows.length) {
            const tr = document.createElement('tr');
            for (let i = 0; i < 3; i++) {
                const td = document.createElement('td');
                Object.assign(td.style, { padding: '2px 6px', whiteSpace: 'nowrap', borderTop: `1px solid ${d.P.line}` });
                if (i === 1) Object.assign(td.style, { textAlign: 'right', color: d.P.accent });
                if (i === 2) Object.assign(td.style, { overflow: 'hidden', textOverflow: 'ellipsis' });
                if (i === 0) Object.assign(td.style, { overflow: 'hidden', textOverflow: 'ellipsis' });
                tr.appendChild(td);
            }
            d.body.appendChild(tr);
        }
        const put = (td, text) => { if (td.textContent !== text) { td.textContent = text; td.title = text; } };
        rows.forEach((r, i) => {
            const [name, dist, route] = d.body.children[i].children;
            put(name, (r.to.isMain ? '★ ' : r.to.object ? '◇ ' : '') + r.to.name);
            put(dist, r.dist == null ? '—' : (r.approx ? '~' : '') + _fmtMkm(r.dist));
            const detour = r.via.length > 0;
            put(route, r.dist == null ? 'No clear path'
                : detour ? `Round ${r.via.map(s => pos.stars[s].star.name || `star ${s + 1}`).join(', ')} (+${_fmtMkm(r.dist - r.straight)})`
                : 'Direct');
            route.style.color = detour || r.dist == null ? d.P.warn : d.P.sub;
        });
        const foot = d.notes.concat(rows.some(r => r.approx)
            ? ['~ Approximate: it depends on a position or size the system does not record.'] : []);
        if (!rows.length) foot.unshift('This system has no two worlds to measure between.');
        const text = foot.join(' ');
        if (d.foot.textContent !== text) d.foot.textContent = text;
    }

    function _closeDistances() {
        if (!_distPanel) return;
        _distPanel.box.remove();
        _distPanel = null;
    }

    function _toggleDistances() {
        if (_distPanel) { _closeDistances(); return; }
        if (!_overlay || !_sys) return;
        if (!_hasRealDistances(_sys)) {
            if (typeof showToast === 'function') showToast('RTT systems record no orbital distances, so there is nothing to measure.', 4000);
            return;
        }
        const P = _lightMode
            ? { bg: '#ffffff', border: '#45a29e', line: '#45a29e44', text: '#1a1a2e', accent: '#0d6b64', sub: '#4a5568', warn: '#b45309' }
            : { bg: '#0b0f14', border: '#45a29e', line: '#45a29e33', text: '#c5c6c7', accent: '#66fcf1', sub: '#8a8f94', warn: '#f0b45a' };
        const el = (tag, text, style) => {
            const e = document.createElement(tag);
            if (text != null) e.textContent = text;
            if (style) Object.assign(e.style, style);
            return e;
        };
        const inputStyle = {
            background: P.bg, border: `1px solid ${P.border}`, color: P.accent,
            fontFamily: 'inherit', fontSize: '12px', padding: '2px 4px'
        };

        const box = el('div', null, {
            position: 'fixed', right: '16px', top: `${_overlay.firstChild.getBoundingClientRect().bottom + 12}px`,
            width: '430px', maxWidth: 'calc(100vw - 32px)', maxHeight: '70vh', zIndex: '9050',
            display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
            background: P.bg, color: P.text, border: `1px solid ${P.border}`,
            fontSize: '12px', lineHeight: '1.5'
        });
        box.id = 'sv-distances';

        const head = el('div', null, {
            display: 'flex', alignItems: 'center', padding: '6px 10px', cursor: 'move',
            borderBottom: `1px solid ${P.line}`, flexShrink: '0'
        });
        const x = el('button', '✕', {
            marginLeft: 'auto', background: 'transparent', border: 'none', color: P.accent,
            cursor: 'pointer', fontFamily: 'inherit', fontSize: '13px'
        });
        x.title = 'Close the Distances window';
        x.addEventListener('click', _closeDistances);
        head.append(el('strong', 'Distances (Mkm)', { color: P.accent }), x);
        head.addEventListener('mousedown', e => {
            if (e.target === x) return;
            e.preventDefault();
            const r = box.getBoundingClientRect();
            const dx = e.clientX - r.left, dy = e.clientY - r.top;
            const move = m => {
                box.style.right = 'auto';
                box.style.left = `${Math.max(0, Math.min(window.innerWidth - 60, m.clientX - dx))}px`;
                box.style.top  = `${Math.max(0, Math.min(window.innerHeight - 30, m.clientY - dy))}px`;
            };
            const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
            window.addEventListener('mousemove', move);
            window.addEventListener('mouseup', up);
        });

        const controls = el('div', null, {
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 14px', padding: '8px 10px', flexShrink: '0'
        });
        const select = el('select', null, Object.assign({}, inputStyle, { maxWidth: '190px' }));
        select.id = 'sv-dist-from';
        const fromLbl = el('label', 'From ', { color: P.sub });
        fromLbl.appendChild(select);
        const clear = el('input', null, Object.assign({}, inputStyle, { width: '52px' }));
        Object.assign(clear, { id: 'sv-dist-clearance', type: 'number', min: '1', max: '100', step: '1' });
        const clearLbl = el('label', 'Keep ', { color: P.sub });
        clearLbl.title = 'How close a path may pass to a star, in star diameters from its center (1 to 100)';
        clearLbl.append(clear, ' star diameters away');
        controls.append(fromLbl, clearLbl);

        const scroller = el('div', null, { overflowY: 'auto', padding: '0 4px', minHeight: '0' });
        const table = el('table', null, { width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' });
        const hrow = el('tr');
        [['To', '34%', 'left'], ['Distance', '25%', 'right'], ['Path', '41%', 'left']].forEach(([t, w, align]) =>
            hrow.appendChild(el('th', t, { width: w, textAlign: align, padding: '2px 6px', color: P.sub, fontWeight: 'normal' })));
        const thead = el('thead');
        thead.appendChild(hrow);
        const body = el('tbody');
        table.append(thead, body);
        scroller.appendChild(table);
        const foot = el('div', null, {
            padding: '6px 10px', color: P.sub, fontSize: '11px', borderTop: `1px solid ${P.line}`, flexShrink: '0'
        });
        const units = el('div', `Distances are in Mkm (millions of kilometers), measured center to center. 1\u00a0AU\u00a0=\u00a0${_MKM_PER_AU.toFixed(1)}\u00a0Mkm.`, {
            padding: '0 10px 8px', color: P.sub, fontSize: '11px', flexShrink: '0'
        });
        units.id = 'sv-dist-units';
        units.title = 'AU (astronomical unit): the average distance from the Earth to the Sun. The orrery\'s pop-up details give orbits in AU.';
        box.append(head, controls, units, scroller, foot);
        _overlay.appendChild(box);

        _distPanel = { box, body, foot, select, P, from: null, fromName: null, sys: null, notes: [],
                       rows: [], clearance: _loadClearance(), last: 0, stamp: null };
        clear.value = String(_distPanel.clearance);

        select.addEventListener('change', () => {
            const w = _distPositions().worlds.find(o => o.key === select.value);
            if (w) { _distPanel.from = w.ref; _distPanel.fromName = w.name; }
            _updateDistances(true);
        });
        const setClearance = v => {
            _distPanel.clearance = v;
            try { localStorage.setItem(_DIST_KEY, String(v)); } catch (e) { /* storage blocked */ }
            _updateDistances(true);
        };
        clear.addEventListener('input', () => {   // live while typing, once it is a legal number
            const v = parseFloat(clear.value);
            if (v >= 1 && v <= 100) setClearance(v);
        });
        clear.addEventListener('change', () => {
            const v = parseFloat(clear.value);
            setClearance(isNaN(v) ? _DIST_DEFAULT : Math.max(1, Math.min(100, v)));
            clear.value = String(_distPanel.clearance);
        });
        _updateDistances(true);
    }

    // D opens and closes the window while the orrery is the top view. Caught
    // before the map's own listeners, which would open Player Disclosure (D) or
    // a route type given the letter D behind the orrery.
    window.addEventListener('keydown', e => {
        if (!isOpen() || !e.key || e.key.toLowerCase() !== 'd' || e.ctrlKey || e.altKey || e.metaKey) return;
        const t = e.target;
        if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable ||
            (t.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes(t.type)))) return;
        if (_gifDialog || (window.SystemSheet && window.SystemSheet.isOpen()) ||
            (window.ApproachViewer && window.ApproachViewer.isOpen())) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) _toggleDistances();
    }, true);

    // For utilities/orrery_faces_check.js: the drawn body's face, once made.
    function debugFace(name) {
        const hit = _hitBodies.find(h => h.bodyR !== undefined && h.body.name === name);
        return (hit && _faces.get(hit.body)) || null;
    }

    // For the check: what the window shows, and the positions behind it.
    function debugDistances() {
        if (!_distPanel) return null;
        const pos = _distPositions();
        return {
            elapsed: _elapsedYears(), clearance: _distPanel.clearance, from: _distPanel.fromName,
            stars: pos.stars.map(s => ({ name: s.star.name, x: s.x, y: s.y, z: s.z, lean: s.lean, diamMkm: s.diam.mkm, estimated: s.diam.estimated, standIns: s.standIns })),
            worlds: pos.worlds.map(w => ({ name: w.name, x: w.x, y: w.y, z: w.z, lean: w.lean, au: w.world.au, ecc: _eccOf(w.world), starIdx: w.starIdx, isBelt: w.isBelt, object: w.object })),
            belts: pos.belts, unplaced: pos.unplaced,
            rows: _distPanel.rows.map(r => ({ to: r.to.name, dist: r.dist, straight: r.straight, via: r.via, approx: r.approx }))
        };
    }

    // ── ESC ───────────────────────────────────────────────────────────────────
    document.addEventListener('keydown', e => {
        // The GIF dialog sits on top of the orrery: Escape closes it (and
        // cancels any recording) without also closing the orrery.
        if (e.key === 'Escape' && _gifDialog) { _closeGifDialog(); return; }
        if (e.key === 'Escape' && _placing &&
            !(window.SystemSheet    && window.SystemSheet.isOpen()) &&
            !(window.ApproachViewer && window.ApproachViewer.isOpen())) { _endPlacing(); return; }
        if (e.key === 'Escape' && _objPanel && isOpen() &&
            !(window.SystemSheet    && window.SystemSheet.isOpen()) &&
            !(window.ApproachViewer && window.ApproachViewer.isOpen())) { _objPanel.close(); return; }
        if (e.key === 'Escape' && _distPanel && isOpen() &&
            !(window.SystemSheet    && window.SystemSheet.isOpen()) &&
            !(window.ApproachViewer && window.ApproachViewer.isOpen())) { _closeDistances(); return; }
        if (e.key === 'Escape' && isOpen() &&
            !(window.SystemSheet    && window.SystemSheet.isOpen()) &&
            !(window.ApproachViewer && window.ApproachViewer.isOpen())) close();
    });

    function normalizeSystem(state) {
        const found = _detectSystem(state);
        if (!found) return null;
        let n;
        if      (found.edition === 'AoW')   n = _normalizeAoW(found.raw);
        else if (found.edition === 'MgT2E') n = _normalizeMgT2E(found.raw);
        else if (found.edition === 'CT')    n = _normalizeCT(found.raw);
        else if (found.edition === 'T5')    n = _normalizeT5(found.raw);
        else                                n = _normalizeRTT(found.raw);
        _attachReported(n, found, state);
        return n;
    }

    // REPORTED BUT NOT CHARTED (system sheet R5, ruled 2026-09-23). A hex can
    // carry real stars and a full mainworld record with no orbits at all - every
    // hex of a TravellerMap import (Spinward Marches: 439/439). `worlds` stays
    // EMPTY, so the orrery and exporters see exactly what they always did; the
    // mainworld is offered separately as `reportedMainworld`, with NO distance
    // (it has none - never invent one), plus the counts the save reports.
    // Only CT and T5 world normalisers are wired here: they are the editions
    // whose raw `mainworld` is a UWP-bearing record. AoW's bodiless hexes carry
    // a barren-system stub with no UWP, and RTT's an X000000-0 placeholder -
    // neither is a reported world, and both are left alone.
    function _attachReported(n, found, state) {
        if (!n) return;
        const live = (n.worlds || []).some(w => w && w.type !== 'Empty');
        const rmw = found.raw && found.raw.mainworld;
        if (live || !rmw || !rmw.uwp) return;
        let w = null;
        if (found.edition === 'T5')      w = _normT5World(rmw, 0, 0, rmw);
        else if (found.edition === 'CT') w = _normCTWorld(rmw, 0, rmw, 0);
        if (!w) return;
        w.type = 'Mainworld';
        w.au = null;
        w.moons = [];
        n.reportedMainworld = w;
        n.reported = {
            belts:     state.beltCount     ?? rmw.planetoidBelts ?? null,
            gasGiants: state.gasGiantCount ?? rmw.gasGiantsCount ?? null,
            worlds:    rmw.worldCount      ?? found.raw.totalWorlds ?? null,
        };
    }

    // ── Snapshot auto-fit ────────────────────────────────────────────────────
    // Computes the viewZoom that makes the outermost body fill FILL_FRAC of the
    // available canvas radius, using the same log-scale formula as _drawOrrery.
    // Mirrors the maxAU logic in _drawOrrery exactly so the two stay in sync.
    function _autoFitZoom(normalised, width, height) {
        const FILL_FRAC = 0.85;
        const MARGIN    = 70;   // must match _drawOrrery's margin constant

        // Find the true outermost orbital distance across all worlds + companions
        let actualMaxAU = 0;
        (normalised.worlds || []).forEach(w => {
            if ((w.au || 0) > actualMaxAU) actualMaxAU = w.au;
        });
        (normalised.stars || []).slice(1).forEach(s => {
            const au = _starCompanionAU(s);
            if (au > actualMaxAU) actualMaxAU = au;
        });

        // Mirror _drawOrrery's floor: rawMaxAU is what _drawOrrery passes to _scaleR
        const rawMaxAU = Math.max(actualMaxAU * 1.18, 2);

        // log-scale: r = baseMaxR * zoom * log(1+au) / log(1+rawMaxAU)
        // Solve for zoom so the outermost body lands at FILL_FRAC * baseMaxR:
        //   zoom = FILL_FRAC * log(1+rawMaxAU) / log(1+actualMaxAU)
        const logActual = Math.log(1 + actualMaxAU);
        const logRaw    = Math.log(1 + rawMaxAU);
        const zoom      = logActual > 0 ? FILL_FRAC * logRaw / logActual : 1.0;

        return Math.max(0.5, Math.min(zoom, 20.0));
    }

    // ── Off-screen render state ──────────────────────────────────────────────
    // Every module-level variable _drawOrrery() reads or writes. An off-screen
    // render (the PNG snapshot, each GIF frame) installs its own values, draws,
    // and puts the live viewer's values back. Add to BOTH functions below if
    // _drawOrrery ever starts reading another module variable, or off-screen
    // renders will silently pick up the live viewer's value instead.
    function _captureRenderState() {
        return {
            orrCtx:                 _orrCtx,
            canvasW:                _canvasW,
            canvasH:                _canvasH,
            sys:                    _sys,
            hexId:                  _hexId,
            gameYear:               _gameYear,
            gameDay:                _gameDay,
            viewZoom:               _viewZoom,
            viewOffX:               _viewOffX,
            viewOffY:               _viewOffY,
            lightMode:              _lightMode,
            linearScale:            _linearScale,
            orbitOpacity:           _orbitOpacity,
            hitBodies:              _hitBodies,
            hideMoons:              _hideMoons,
            hideHZ:                 _hideHZ,
            hideMainworldHighlight: _hideMainworldHighlight,
            simpleOrbits:           _simpleOrbits,
            growBodies:             _growBodies,
            planetDiscs:            _planetDiscs,
            shaded:                 _shaded,
            lookHex:                _lookHex,
            faces:                  _faces,
            faceBudget:             _faceBudget,
            sky:                    _sky,
            tilt:                   _tilt,
            spin:                   _spin,
            objects:                _objects,
            hideObjects:            _hideObjects,
            placing:                _placing,
        };
    }

    function _installRenderState(s) {
        _orrCtx                 = s.orrCtx;
        _canvasW                = s.canvasW;
        _canvasH                = s.canvasH;
        _sys                    = s.sys;
        _hexId                  = s.hexId;
        _gameYear               = s.gameYear;
        _gameDay                = s.gameDay;
        _viewZoom               = s.viewZoom;
        _viewOffX               = s.viewOffX;
        _viewOffY               = s.viewOffY;
        _lightMode              = s.lightMode;
        _linearScale            = s.linearScale;
        _orbitOpacity           = s.orbitOpacity;
        _hitBodies              = s.hitBodies || [];
        _hideMoons              = s.hideMoons;
        _hideHZ                 = s.hideHZ;
        _hideMainworldHighlight = s.hideMainworldHighlight;
        _simpleOrbits           = !!s.simpleOrbits;
        // Absent (renderSnapshot's state, i.e. the exporters' orrery image) = fixed sizes.
        _growBodies             = !!s.growBodies;
        // Absent = flat discs only (the exporters' image). The GIF copies the
        // live state, so like growth it matches the screen.
        _planetDiscs            = !!s.planetDiscs;
        // Absent = the plain look. The GIF matches the screen; the exporters' image has its
        // own hex, faces and sky, all made at once.
        _shaded                 = !!s.shaded;
        _lookHex                = s.lookHex || null;
        _faces                  = s.faces || new WeakMap();
        _faceBudget             = s.faceBudget != null ? s.faceBudget : Infinity;
        _sky                    = s.sky || null;
        // Absent = the flat view (the exporters' image). The GIF matches the screen.
        _tilt                   = s.tilt || 0;
        _spin                   = s.spin || 0;
        // Absent = none: a players' exported image. A Referee's passes them; the GIF matches the screen.
        _objects                = s.objects || null;
        _hideObjects            = !!s.hideObjects;
        _placing                = s.placing || null;   // only the live view collects orbits to click
    }

    // Draws one frame with `state` installed and always restores the live
    // values, even if the draw throws. Synchronous by design: nothing else can
    // run between install and restore, so the live animation loop never sees
    // a half-swapped state.
    function _drawWith(state) {
        const saved = _captureRenderState();
        _installRenderState(state);
        try {
            _drawOrrery();
        } finally {
            state.sky = _sky;   // a GIF's next frame uses it again
            _installRenderState(saved);
        }
    }

    // ── Animated GIF export ──────────────────────────────────────────────────
    // Records the open orrery as an animated GIF using the viewer's CURRENT
    // view and settings (Sean, 2026-10-17): zoom and pan, speed, Hide Moons /
    // HZ / MW, linear scale, orbit-line opacity, light mode, and the date on
    // screen as the first frame. In-app only — the exporters still use the
    // static PNG from renderSnapshot.
    //
    // Body positions are a pure function of elapsed_years (see _drawOrrery),
    // so frame k is simply "draw at start + k steps"; nothing depends on wall
    // clock time, and the same settings always give the same GIF.

    const _GIF_WIDTHS      = [480, 640, 800, 1024, 1280];
    const _GIF_FPS         = [10, 15, 20, 25];
    const _GIF_MAX_SECONDS = 60;

    let _gifJob    = null;   // { cancelled } while a recording runs
    let _gifDialog = null;   // the GIF options dialog element, when open

    // Output sizes offered for the current window: never wider than the live
    // canvas, and tall enough that _drawOrrery's fixed 70px margin still
    // leaves room for the system.
    function _gifSizes() {
        const sizes = _GIF_WIDTHS
            .filter(w => w <= _canvasW)
            .map(w => ({ w, h: Math.round(w * _canvasH / _canvasW) }))
            .filter(s => Math.min(s.w, s.h) / 2 - 70 >= 40);
        if (!sizes.length) sizes.push({ w: Math.round(_canvasW), h: Math.round(_canvasH) });
        return sizes;
    }

    // The body whose orbit the "one orbit" preset loops on: the mainworld, or
    // for a lunar mainworld its parent planet, since that is the motion the
    // orrery shows around the star. Star mass is chosen exactly as
    // _drawOrrery chooses it, so the period matches what is drawn.
    // Returns { name, periodYears } or null.
    function _mainworldOrbit(sys) {
        if (!sys) return null;
        const worlds = (sys.worlds || []).filter(w => w.type !== 'Empty');
        let w = worlds.find(x => x.type === 'Mainworld');
        let name = w && w.name;
        if (!w) {
            w = worlds.find(x => (x.moons || []).some(m => m.type === 'Mainworld'));
            if (!w) return null;
            const moon = w.moons.find(m => m.type === 'Mainworld');
            name = (moon && moon.name) || w.name;
        }
        const stars = sys.stars || [];
        const sIdx  = (w.orbitType === 'S-Type' && w.parentStarIdx > 0) ? w.parentStarIdx : 0;
        const mass  = ((stars[sIdx] || {}).mass) || 1;
        const periodYears = _worldPeriodYears(w, mass);
        if (!(periodYears > 0) || !isFinite(periodYears)) return null;
        return { name: name || 'mainworld', periodYears };
    }

    // Frame plan for the dialog's choices. In orbit mode the step is adjusted
    // (by less than one frame's worth) so the last frame lands exactly one
    // period after the first, which is what makes the loop seamless.
    function _gifPlan(seconds, fps, orbitMode) {
        const delayCs     = Math.round(100 / fps);
        const daysPerFrame = _speedDaysPerSec * delayCs / 100;
        let frames = Math.max(2, Math.round(seconds * 100 / delayCs));
        let yearsPerFrame = daysPerFrame / 365.25;
        if (orbitMode) {
            const orbit = _mainworldOrbit(_sys);
            if (orbit) {
                const want = Math.round(orbit.periodYears / yearsPerFrame);
                frames = Math.max(2, Math.min(want, Math.round(_GIF_MAX_SECONDS * 100 / delayCs)));
                if (want === frames) yearsPerFrame = orbit.periodYears / frames;
            }
        }
        return { delayCs, frames, yearsPerFrame, daysPerFrame: yearsPerFrame * 365.25 };
    }

    // Renders the GIF. opts: { width, fps, seconds, orbit }.
    // onProgress(done, total) is called between batches. Resolves to
    // { bytes, width, height, frames } or null when cancelled.
    //
    // The live animation loop is stopped for the duration and restarted at
    // the end. Each frame is drawn through _drawWith, which installs and
    // restores state synchronously, but the recording itself yields between
    // batches so the progress bar can paint; stopping the loop means the
    // live view cannot advance (or be drawn) while that happens.
    async function renderGif(opts, onProgress) {
        if (!_overlay || !_sys) throw new Error('The orrery is not open.');
        if (_gifJob) throw new Error('A GIF is already being recorded.');
        if (typeof GifEncoder === 'undefined') throw new Error('js/gif_encoder.js is not loaded.');

        const job = { cancelled: false };
        _gifJob = job;
        cancelAnimationFrame(_animFrameId);
        _animFrameId = null;
        _faceBudget  = Infinity;   // every face from the first frame, not popping in

        try {
            const sizes = _gifSizes();
            const size  = sizes.find(s => s.w === opts.width) || sizes[sizes.length - 1];
            const outW  = size.w, outH = size.h;
            const plan  = _gifPlan(opts.seconds, opts.fps, !!opts.orbit);

            // Match the screen: same framing at a smaller size. Body sizes and
            // label text are fixed in pixels (semantic zoom), so rather than
            // shrinking the whole picture, the zoom is rescaled so the orbits
            // fill the same fraction of the frame as they do on screen.
            const s        = outW / _canvasW;
            const liveBase = Math.min(_canvasW, _canvasH) / 2 - 70;
            const outBase  = Math.min(outW, outH) / 2 - 70;

            const canvas  = document.createElement('canvas');
            canvas.width  = outW;
            canvas.height = outH;
            const ctx     = canvas.getContext('2d', { willReadFrequently: true });
            const bg      = _lightMode ? '#ffffff' : '#000000';

            const base = Object.assign(_captureRenderState(), {
                orrCtx:   ctx,
                canvasW:  outW,
                canvasH:  outH,
                viewZoom: _viewZoom * (liveBase * s) / outBase,
                viewOffX: _viewOffX * s,
                viewOffY: _viewOffY * s,
                gameYear: 0,
                hitBodies: [],
            });
            const startYears = _gameYear + (_gameDay - 1) / 365.25;

            // _drawOrrery computes elapsed_years = _gameYear + (_gameDay - 1) / 365.25,
            // so year 0 with a fractional day gives an exact elapsed time.
            function frame(k) {
                base.gameDay = 1 + (startYears + k * plan.yearsPerFrame) * 365.25;
                _drawWith(base);
                ctx.save();
                ctx.globalCompositeOperation = 'destination-over';
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, outW, outH);
                ctx.restore();
                return ctx.getImageData(0, 0, outW, outH).data;
            }

            // One palette for the whole animation, from evenly spaced sample frames.
            const SAMPLES = Math.min(8, plan.frames);
            const samples = [];
            for (let i = 0; i < SAMPLES; i++)
                samples.push(frame(Math.round(i * (plan.frames - 1) / Math.max(1, SAMPLES - 1))));
            const enc = GifEncoder.create(outW, outH, GifEncoder.buildPalette(samples), { loop: 0 });
            samples.length = 0;

            let lastYield = performance.now();
            for (let k = 0; k < plan.frames; k++) {
                if (job.cancelled) return null;
                enc.addFrame(frame(k), plan.delayCs);
                if (performance.now() - lastYield > 40) {
                    if (onProgress) onProgress(k + 1, plan.frames);
                    await new Promise(r => setTimeout(r, 0));
                    lastYield = performance.now();
                }
            }
            if (job.cancelled) return null;
            if (onProgress) onProgress(plan.frames, plan.frames);
            return { bytes: enc.finish(), width: outW, height: outH, frames: plan.frames };
        } finally {
            _gifJob = null;
            if (_overlay && _animFrameId === null) _startLoop();
        }
    }

    function _gifFilename() {
        const state = (typeof hexStates !== 'undefined') ? hexStates.get(_hexId) : null;
        let name = _hexId;
        if (state && window.SystemSheet && SystemSheet.resolveSystemName) {
            const orbit = _mainworldOrbit(_sys);
            name = SystemSheet.resolveSystemName(normalizeSystem(state), state,
                                                 orbit ? { name: orbit.name } : null, _hexId);
        }
        const safe = s => String(s).replace(/[^a-z0-9]+/gi, '_');
        return `${safe(name)}_${safe(_hexId)}_orrery.gif`;
    }

    function _closeGifDialog() {
        if (_gifJob) _gifJob.cancelled = true;
        if (_gifDialog) _gifDialog.remove();
        _gifDialog = null;
    }

    function _openGifDialog() {
        if (_gifDialog || !_overlay) return;
        _endPlacing();

        const P = _lightMode
            ? { bg: '#ffffff', border: '#45a29e', text: '#1a1a2e', accent: '#0d6b64', sub: '#4a5568', warn: '#b45309' }
            : { bg: '#0b0f14', border: '#45a29e', text: '#c5c6c7', accent: '#66fcf1', sub: '#8a8f94', warn: '#f0b45a' };

        const backdrop = document.createElement('div');
        backdrop.id = 'sv-gif-dialog';
        Object.assign(backdrop.style, {
            position: 'fixed', inset: '0', zIndex: '9200',
            background: 'rgba(0,0,0,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: '"Share Tech Mono", "Courier New", monospace'
        });
        const box = document.createElement('div');
        Object.assign(box.style, {
            background: P.bg, color: P.text, border: `1px solid ${P.border}`,
            padding: '16px 20px', width: '380px', maxWidth: 'calc(100vw - 32px)',
            fontSize: '12px', lineHeight: '1.6'
        });
        backdrop.appendChild(box);

        const el = (tag, text, style) => {
            const e = document.createElement(tag);
            if (text != null) e.textContent = text;
            if (style) Object.assign(e.style, style);
            return e;
        };
        const inputStyle = {
            background: 'transparent', border: `1px solid ${P.border}`, color: P.accent,
            fontFamily: 'inherit', fontSize: '12px', padding: '2px 4px'
        };
        const btnStyle = {
            background: 'transparent', border: `1px solid ${P.border}`, color: P.accent,
            padding: '3px 12px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '12px'
        };
        const row = (label, ...controls) => {
            const r = el('div', null, { display: 'flex', alignItems: 'center', gap: '8px', margin: '6px 0' });
            r.append(el('span', label, { color: P.sub, width: '90px', flexShrink: '0' }), ...controls);
            return r;
        };

        const title = el('div', 'Export Orrery GIF', { color: P.accent, fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' });

        const settingsLine = el('div', [
            `Speed ${_speedDaysPerSec < 10 ? _speedDaysPerSec.toFixed(1) : Math.round(_speedDaysPerSec)} d/s`,
            _hideMoons ? 'moons hidden' : 'moons shown',
            _hideHZ ? 'HZ hidden' : 'HZ shown',
            _linearScale ? 'linear scale' : 'log scale',
            ...(_simpleOrbits ? ['simple orbits'] : []),
        ].join(' · '), { color: P.sub, marginBottom: '8px' });
        const settingsHint = el('div', 'Uses the current view and settings. Change them in the orrery header first.',
            { color: P.sub, fontSize: '11px', marginBottom: '8px' });

        const secInput = el('input', null, Object.assign({ width: '60px' }, inputStyle));
        secInput.type = 'number'; secInput.min = '1'; secInput.max = String(_GIF_MAX_SECONDS);
        secInput.step = '0.5'; secInput.value = '6';

        const orbit = _mainworldOrbit(_sys);
        let orbitMode = false;
        const orbitBtn = el('button', orbit ? `One orbit of ${orbit.name}` : 'No mainworld orbit',
            Object.assign({}, btnStyle, { padding: '2px 8px', fontSize: '11px' }));
        orbitBtn.disabled = !orbit;
        if (!orbit) orbitBtn.style.opacity = '0.5';

        const fpsSel = el('select', null, inputStyle);
        _GIF_FPS.forEach(f => {
            const o = el('option', `${f} fps`); o.value = String(f);
            if (f === 15) o.selected = true;
            fpsSel.appendChild(o);
        });

        const sizes   = _gifSizes();
        const sizeSel = el('select', null, inputStyle);
        const defW    = (sizes.find(s => s.w === 800) || sizes[sizes.length - 1]).w;
        sizes.forEach(s => {
            const o = el('option', `${s.w} × ${s.h}`); o.value = String(s.w);
            if (s.w === defW) o.selected = true;
            sizeSel.appendChild(o);
        });

        const info = el('div', '', { color: P.sub, marginTop: '8px' });
        const warn = el('div', '', { color: P.warn, fontSize: '11px' });

        const barWrap = el('div', null, { height: '6px', border: `1px solid ${P.border}`, marginTop: '10px', display: 'none' });
        const bar     = el('div', null, { height: '100%', width: '0%', background: P.accent });
        barWrap.appendChild(bar);

        const recordBtn = el('button', 'Record', btnStyle);
        const cancelBtn = el('button', 'Cancel', btnStyle);
        const btnRow = el('div', null, { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' });
        btnRow.append(recordBtn, cancelBtn);

        function seconds() {
            const v = parseFloat(secInput.value);
            return Math.min(_GIF_MAX_SECONDS, Math.max(1, isFinite(v) ? v : 6));
        }

        function refreshInfo() {
            const fps  = parseInt(fpsSel.value, 10);
            const plan = _gifPlan(seconds(), fps, orbitMode);
            const secs = plan.frames * plan.delayCs / 100;
            const size = sizes.find(s => s.w === parseInt(sizeSel.value, 10)) || sizes[0];
            info.textContent = `${plan.frames} frames · ${secs.toFixed(1)} s · ${size.w} × ${size.h} · ${plan.daysPerFrame < 1 ? plan.daysPerFrame.toFixed(2) : plan.daysPerFrame.toFixed(1)} days per frame`;

            const notes = [];
            if (orbitMode && orbit) {
                const want = orbit.periodYears * 365.25 / _speedDaysPerSec;
                if (want > _GIF_MAX_SECONDS)
                    notes.push(`One orbit of ${orbit.name} takes ${Math.round(want)} s at this speed — capped at ${_GIF_MAX_SECONDS} s, so it will not loop cleanly. Raise the speed to fit a full orbit.`);
            }
            const hasMoons = (_sys.worlds || []).some(w => (w.moons || []).some(m => m.type !== 'Empty' && m.size !== 'R'));
            if (!_hideMoons && hasMoons && plan.daysPerFrame > 1)
                notes.push(`Each frame jumps ${plan.daysPerFrame.toFixed(1)} days, so fast moons will appear to hop about. Hide Moons or slow the speed for smoother moons.`);
            warn.textContent = notes.join(' ');
        }

        orbitBtn.addEventListener('click', () => {
            if (!orbit) return;
            orbitMode = true;
            const plan = _gifPlan(_GIF_MAX_SECONDS, parseInt(fpsSel.value, 10), true);
            secInput.value = String(Math.round(plan.frames * plan.delayCs) / 100);
            refreshInfo();
        });
        secInput.addEventListener('input', () => { orbitMode = false; refreshInfo(); });
        fpsSel.addEventListener('change', () => {
            if (orbitMode) {
                const plan = _gifPlan(_GIF_MAX_SECONDS, parseInt(fpsSel.value, 10), true);
                secInput.value = String(Math.round(plan.frames * plan.delayCs) / 100);
            }
            refreshInfo();
        });
        sizeSel.addEventListener('change', refreshInfo);

        // Escape is handled by the viewer's own Escape listener (see "ESC"),
        // which closes this dialog before it would close the orrery.
        cancelBtn.addEventListener('click', _closeGifDialog);
        backdrop.addEventListener('mousedown', e => { if (e.target === backdrop && !_gifJob) _closeGifDialog(); });

        recordBtn.addEventListener('click', async () => {
            [secInput, fpsSel, sizeSel, orbitBtn, recordBtn].forEach(c => { c.disabled = true; });
            recordBtn.textContent = 'Recording…';
            barWrap.style.display = 'block';
            try {
                const result = await renderGif({
                    width:   parseInt(sizeSel.value, 10),
                    fps:     parseInt(fpsSel.value, 10),
                    seconds: seconds(),
                    orbit:   orbitMode,
                }, (done, total) => {
                    bar.style.width = (100 * done / total).toFixed(1) + '%';
                    info.textContent = `Recording frame ${done} of ${total}…`;
                });
                if (!result) return;   // cancelled
                const name = _gifFilename();
                const ok = (typeof downloadBlob === 'function')
                    ? downloadBlob(result.bytes, name, 'image/gif') : false;
                if (typeof showToast === 'function') {
                    showToast(ok ? `Saved ${name} (${Math.round(result.bytes.length / 1024)} KB)`
                                 : 'The GIF could not be downloaded — see the console.', ok ? 3000 : 4000);
                }
                _closeGifDialog();
            } catch (err) {
                console.error('[Orrery GIF] recording failed:', err);
                if (typeof showToast === 'function') showToast('The GIF could not be recorded — see the console.', 4000);
                _closeGifDialog();
            }
        });

        box.append(title, settingsLine, settingsHint,
            row('Length (s)', secInput, orbitBtn),
            row('Frame rate', fpsSel),
            row('Size', sizeSel),
            info, warn, barWrap, btnRow);

        document.body.appendChild(backdrop);
        _gifDialog = backdrop;
        refreshInfo();
        recordBtn.focus();
    }

    // ── Snapshot export ───────────────────────────────────────────────────────
    // Renders one static orrery frame to an off-screen canvas and returns the
    // PNG bytes as a Uint8Array.  Safe to call while the live viewer is closed;
    // all module-level render state is saved and fully restored afterwards.
    // Returns null if the state has no detectable system.
    // `opts` (optional, Release 2 / WP5 slice 5d):
    //   level — a disclosure level ('a'..'g'). Absent/null = GM, unchanged.
    //
    // Deliberately ONE level rather than a pair of booleans. The per-entity
    // rules already live in ExportCore's display-name helpers (worlds and moons
    // at (g), stars at (d)), so passing the level makes the image use exactly
    // the labels the page uses. An earlier version passed a single
    // `genericNames` flag and drew "Star A" at (d)-(f) while the page said
    // "K0 V A" — not a leak, but the two disagreed. Found by looking at the
    // rendered PNG, not by any assertion.
    //
    // This exists because an orrery draws body names as PIXELS. No field filter,
    // parity check or DOM sweep can see them, so a players' export cannot simply
    // reuse the GM image — it has to be re-rendered. The DECISION about which
    // level warrants which labels stays in the exporter; this function only
    // obeys, the same split that puts hexPoly() in renderer.js (WP3).
    // Read-only view of the hand-off picture, for utilities/orrery_handoff_check.js.
    function debugDisc() {
        const hit = _followHit();
        return {
            renders:  _discRenders,
            followed: _follow ? (_follow.body.name || _follow.body.type || '') : null,
            drawnR:   hit ? hit.bodyR : 0,
            cx:       hit ? hit.cx : 0,
            cy:       hit ? hit.cy : 0,
            cacheR:   (_discCache && !_discCache.failed) ? _discCache.r : 0,
            failed:   !!(_discCache && _discCache.failed),
            switchR:  DISC_SWITCH_R, solidR: DISC_SOLID_R, globeR: _globeOpenRadius(),
            zoom:     _viewZoom, canvasW: _canvasW, canvasH: _canvasH,
            discs:    _hitBodies.filter(b => (b.kind === 'world' || b.kind === 'moon') &&
                                             b.bodyR !== undefined && b.innerR === undefined)
                                .map(b => ({ name: b.body.name || '', type: b.body.type || '',
                                             cx: b.cx, cy: b.cy, r: b.bodyR, z: b.z,
                                             crosses: _crossBodies.has(b.body),
                                             rocky: _isTerrestrial(b.body) })),
            objects:  _hitBodies.filter(b => b.kind === 'object')
                                .map(b => ({ name: b.body.name || '', host: b.host.name, cx: b.cx, cy: b.cy, z: b.z, r: b.bodyR })),
            // For utilities/orrery_overlap_check.js: star discs and belt lines.
            faceRenders: _faceRenders, sky: !!_sky,
            tilt:     _tilt, spin: _spin, offX: _viewOffX, offY: _viewOffY,
            drawOrder: _hitBodies.filter(b => b.z !== undefined).map(b => ({ kind: b.kind, z: b.z })),
            stars:    _hitBodies.filter(b => b.kind === 'star')
                                .map(b => ({ name: b.body.name || '', cx: b.cx, cy: b.cy, z: b.z,
                                             r: _starBodyRadius(b.body) })),
            belts:    _hitBodies.filter(b => b.kind === 'belt' || (b.kind === 'world' && b.innerR !== undefined))
                                .map(b => ({ name: b.body.name || '', cx: b.cx, cy: b.cy, r: b.r - 7 })),
            bodyFit:  _bodyFit,
            // For utilities/orrery_ellipse_check.js: each orbit as drawn.
            orbits:   _drawnOrbits,
            // For utilities/orrery_objects_check.js: the orbits a click can snap to.
            placing:  _placing && _orbitPicks.map(o => ({ name: o.world.name || '', cx: o.cx, cy: o.cy, r: o.r, e: o.e, peri: o.peri })),
            paused:   _paused,
        };
    }

    async function renderSnapshot(state, width, height, opts) {
        width  = width  || 900;
        height = height || 500;
        opts   = opts   || {};

        const found = _detectSystem(state);
        if (!found) return null;

        let normalised;
        if      (found.edition === 'AoW')   normalised = _normalizeAoW(found.raw);
        else if (found.edition === 'MgT2E') normalised = _normalizeMgT2E(found.raw);
        else if (found.edition === 'CT')    normalised = _normalizeCT(found.raw);
        else if (found.edition === 'T5')    normalised = _normalizeT5(found.raw);
        else                                normalised = _normalizeRTT(found.raw);

        const EC2 = (typeof ExportCore !== 'undefined') ? ExportCore : null;
        if (opts.level && EC2) {
            // Copy rather than mutate — `normalised` may share objects with the
            // live hexState, and this must never alter the GM's own data.
            // ExportCore is resolved at call time, not load time, so script
            // order does not matter.
            const stars = normalised.stars || [];
            const multi = stars.length > 1;
            normalised = Object.assign({}, normalised, {
                stars: stars.map((s, i) => Object.assign({}, s, {
                    name: EC2.starDisplayName(s, i, multi, opts.level),
                })),
                worlds: (normalised.worlds || []).map((w, i) => Object.assign({}, w, {
                    name: EC2.worldDisplayName(w, i, opts.level),
                    moons: (w.moons || []).map((m, j) => Object.assign({}, m, {
                        name: EC2.moonDisplayName(m, j, opts.level),
                    })),
                })),
            });
        }

        // Off-screen canvas, drawn with snapshot render state installed.
        // Follows the White Background setting, as the exported world images
        // and system sheets do.
        const light   = !!window.printMode;
        // The new look (Sean, 2026-12-24), except in a players' export below Full UWP:
        // a world's face shows its water, ice and air.
        const shaded  = !opts.level || !!(EC2 && window.DisclosureModel && window.DisclosureModel.atLeast(opts.level, 'g'));
        const canvas  = document.createElement('canvas');
        canvas.width  = width;
        canvas.height = height;
        const ctx     = canvas.getContext('2d');

        _drawWith({
            orrCtx:       ctx,
            canvasW:      width,
            canvasH:      height,
            sys:          normalised,
            hexId:        _hexId || 'snapshot',
            gameYear:     0,   // T=0 → deterministic epoch positions
            gameDay:      1,
            viewZoom:     _autoFitZoom(normalised, width, height),
            viewOffX:     0,
            viewOffY:     0,
            lightMode:    light,
            linearScale:  false,
            simpleOrbits: _simpleOrbits,
            shaded,
            lookHex:      opts.hexId || null,
            // Placed objects, only when asked for: a Referee export (Sean, 2026-12-27). They can be
            // secrets, so a players' export at any level has none.
            objects:      opts.objects && !opts.level ? objectsByWorld(normalised, state) : null,
            orbitOpacity: 0.3,    // light orbit rings add context without clutter
            hideMoons:    false,
            hideHZ:       false,
            // The mainworld highlight is identification, which is (g) — a coloured
            // body says "this is the one that matters" as loudly as a caption.
            hideMainworldHighlight: !!(opts.level && EC2 &&
                !(window.DisclosureModel && window.DisclosureModel.atLeast(opts.level, 'g'))),
        });

        // Light mode draws no star field, so the PNG would otherwise be dark ink
        // on transparency - unreadable on a dark page. The new look's sky and star
        // glow need their black behind them, or they smear on a light page. Only
        // the plain dark snapshot stays transparent, as it always has been.
        if (light || shaded) {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-over';
            ctx.fillStyle = light ? '#ffffff' : '#000000';
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
        }

        return new Promise(resolve => {
            canvas.toBlob(blob => {
                if (!blob) { resolve(null); return; }
                blob.arrayBuffer().then(buf => resolve(new Uint8Array(buf)));
            }, 'image/png');
        });
    }

    // orbitToAU is exported so the system sheet converts a companion star's
    // orbitId with THIS definition rather than a second copy -- it reads the
    // RAW table at MgT2EData.stellar.orbitAu, which is the authority.
    // NOTE the difference from the private _starCompanionAU above: that one
    // falls back to `s.orbitId || 0.5` for a star with no recorded orbit, which
    // is fine for laying out an orrery and NOT fine for a printed sheet, where
    // it would state an invented distance as fact. Callers that must not invent
    // are expected to check `orbitId != null` themselves first (loose, because
    // legacy saves omit the key entirely -- see project_manifest.md).
    return { open, close, isOpen, refresh, handleWheel, normalizeSystem, renderSnapshot, objectsByWorld,
             renderGif, orbitToAU: _orbitToAU, breadcrumb, debugDisc, debugFace, debugDistances };

})();

window.SystemViewer = SystemViewer;
