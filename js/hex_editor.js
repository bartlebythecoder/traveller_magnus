// ============================================================================
// HEX_EDITOR.JS - World Details & Accordion UI Logic
// ============================================================================

// ============================================================================
// JOURNEY TIMES UI HELPER
// ============================================================================

/**
 * Shared helper to safely extract star diameter from varied engine storage locations.
 * Falls back to 0 if no diameter information is found.
 */
function getSafeStarDiameter(starObj) {
    if (!starObj) return 0;
    // Account for potential variations in how it's stored across different engines
    return starObj.diam || starObj.diameter || starObj.stellarDiameter || starObj.starDiam || 0;
}

/**
 * Builds the HTML block for Journey Times, factoring in Stellar Masking if eligible.
 */
function buildJourneyTimesUI(world, star, isMaskingPreference = null, overrideAU = null) {
    if (!world || !star) return '';
    // Skip bodies that don't have standard jump calculations (Empty remains skipped)
    if (world.type === 'Empty') return '';
    if (world.size === undefined || world.size === 'R' || world.size === 'S') return '';

    // Check the state of the global masking checkbox, with optional override
    let isMaskingActive = false;
    if (isMaskingPreference !== null && isMaskingPreference !== undefined) {
        isMaskingActive = !!isMaskingPreference;
    } else {
        const maskCheckbox = document.body.querySelector('#edit-stellar-mask');
        isMaskingActive = maskCheckbox ? maskCheckbox.checked : false;
    }

    let eligible = false;
    const starDiam = getSafeStarDiameter(star);

    // Check for masking eligibility using whichever property is available (au or distAU), with optional override for moons
    const effectiveAU = (overrideAU !== null) ? overrideAU : ((world.au !== undefined) ? world.au : (world.distAU !== undefined ? world.distAU : 0));

    // Extract high-precision diameter if it exists
    const worldDiam = (world.diamKm !== undefined) ? world.diamKm : null;

    // We now pass world.size and optional worldDiam to ensure precision
    if (starDiam > 0 && effectiveAU > 0 && world.size !== undefined) {
        eligible = UniversalMath.isMaskingEligible(starDiam, effectiveAU, world.size, worldDiam);
    }

    let times;
    if (eligible && isMaskingActive) {
        times = UniversalMath.calculateMaskedJourneyTimes(world.size, starDiam, effectiveAU, worldDiam);
    } else {
        times = UniversalMath.calculateBaseJourneyTimes(world.size, worldDiam);
    }

    return formatJourneyTimesHTML(times, eligible, isMaskingActive);
}

/**
 * Simplified helper for engines that don't support masking (like RTT)
 */
function buildBaseJourneyTimesUI(size, forcedDiamKm = null) {
    if (size === undefined || size === 'R' || size === 'S') return '';
    const times = UniversalMath.calculateBaseJourneyTimes(size, forcedDiamKm);
    return formatJourneyTimesHTML(times, false, false);
}

/**
 * Shared formatting for journey time blocks
 */
function formatJourneyTimesHTML(times, eligible, isMaskingActive) {
    let html = `<div class="system-stats-full" style="background: rgba(102, 252, 241, 0.05); padding: 6px; border: 1px solid rgba(69, 162, 158, 0.4); border-radius: 4px; margin-top: 4px;">`;

    let titleStr = `100D Jump Travel Times`;
    if (eligible) {
        titleStr += isMaskingActive ? ` <span style="color:#ffa500; font-size: 0.9em;">(Stellar Masked)</span>` : ` <span style="color:#a0a8b0; font-size: 0.9em;">(Masking Available)</span>`;
    }

    html += `<div style="color: #66fcf1; font-weight: bold; font-size: 0.85em; margin-bottom: 4px; border-bottom: 1px dotted rgba(102, 252, 241, 0.3); padding-bottom: 2px;">${titleStr}</div>`;
    html += `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; font-size: 0.8em;">`;
    html += `<span>1G: <strong style="color: #fff;">${times[0]}h</strong></span><span>2G: <strong style="color: #fff;">${times[1]}h</strong></span><span>3G: <strong style="color: #fff;">${times[2]}h</strong></span>`;
    html += `<span>4G: <strong style="color: #fff;">${times[3]}h</strong></span><span>5G: <strong style="color: #fff;">${times[4]}h</strong></span><span>6G: <strong style="color: #fff;">${times[5]}h</strong></span>`;
    html += `</div></div>`;

    return html;
}

// ============================================================================
// HEX EDITOR MAIN FUNCTIONS
// ============================================================================

// Which hexes World Details can open. Also gates the right-click menu's
// WORLD DETAILS entry (canvas_input.js), so the entry never shows for a hex
// this function would refuse.
function canOpenHexEditor(stateObj) {
    return !!(stateObj && stateObj.type === 'SYSTEM_PRESENT' &&
        (stateObj.ctData || stateObj.mgt2eData || stateObj.t5Data || stateObj.rttData));
}

// Trade codes are the user's to edit: World Details never recalculates them, it only says so when
// the UWP digits change and the codes don't (Sean, 2026-12-27). The starport affects no code.
const _TRADE_CODE_DIGITS = ['size', 'atm', 'hydro', 'pop', 'gov', 'law', 'tl'];
let _tradeCodeBase = null;   // { digits, codes } as opened, or as last saved with nothing to warn about

function _tradeCodeFields() {
    return {
        digits: _TRADE_CODE_DIGITS.map(f => parseInt(document.getElementById('edit-' + f).value, 10) || 0).join(),
        codes: document.getElementById('edit-trade-codes').value.split(/[\s,]+/).filter(Boolean).join(' ')
    };
}

function _syncTradeCodeWarning() {
    const now = _tradeCodeFields();
    const warn = !!_tradeCodeBase && now.digits !== _tradeCodeBase.digits && now.codes === _tradeCodeBase.codes;
    document.getElementById('edit-trade-codes-warning').style.display = warn ? 'block' : 'none';
    return warn;
}

function _resetTradeCodeWarning() {
    _tradeCodeBase = _tradeCodeFields();
    _syncTradeCodeWarning();
}

function openHexEditor(hexId, e = null) {
    const stateObj = hexStates.get(hexId);
    if (!canOpenHexEditor(stateObj)) {
        return;
    }

    const hexEditor = document.getElementById('hex-editor');

    // Position the editor near the mouse click if an event is provided
    if (e && e.clientX !== undefined && e.clientY !== undefined) {
        setTimeout(() => {
            // Ensure visible before measuring
            hexEditor.classList.add('visible');

            const rect = hexEditor.getBoundingClientRect();
            const editorWidth = rect.width;
            const editorHeight = rect.height;
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;
            const padding = 15;

            let x = e.clientX + 30; // 30px offset to the right
            let y = e.clientY - (editorHeight / 2); // Center vertically on the click

            // Clamping logic: ensure it stays within viewport
            if (x + editorWidth > viewportWidth) {
                x = viewportWidth - editorWidth - padding;
            }
            if (y + editorHeight > viewportHeight) {
                y = viewportHeight - editorHeight - padding;
            }

            // Safeguards: ensure it doesn't clip off the top or left
            x = Math.max(padding, x);
            y = Math.max(padding, y);
            
            hexEditor.style.left = `${x}px`;
            hexEditor.style.right = 'auto'; // Clear any right alignment
            hexEditor.style.top = `${y}px`;
            
            // Clean up temp visibility styles
            hexEditor.style.visibility = '';
            hexEditor.style.display = '';
        }, 50);
    }

    editingHexId = hexId;
    const data = stateObj.rttData || stateObj.t5Data || stateObj.mgt2eData || stateObj.ctData;

    // Check multiple potential locations for the name
    const systemName = data.name || stateObj.name || "";

    const nameStr = systemName ? `${systemName} [${hexId}]` : `${hexId} Details`;
    document.getElementById('hex-editor-title').innerText = nameStr;
    document.getElementById('edit-name').value = systemName;
    document.getElementById('edit-starport').value = data.starport;
    document.getElementById('edit-size').value = data.size;
    document.getElementById('edit-atm').value = data.atm;
    document.getElementById('edit-hydro').value = data.hydro;
    document.getElementById('edit-pop').value = data.pop;
    document.getElementById('edit-gov').value = data.gov;
    document.getElementById('edit-law').value = data.law;
    document.getElementById('edit-tl').value = data.tl;

    const b = data.bases || [];
    document.getElementById('edit-naval').checked = data.navalBase || b.includes('N') || false;
    document.getElementById('edit-scout').checked = data.scoutBase || b.includes('S') || false;
    document.getElementById('edit-military').checked = data.militaryBase || false; // RTT uses M for Merchant
    document.getElementById('edit-corsair').checked = data.corsairBase || b.includes('P') || false;
    document.getElementById('edit-research').checked = data.researchBase || b.includes('R') || false;
    document.getElementById('edit-tas').checked = data.tas || b.includes('T') || false;
    document.getElementById('edit-waystation').checked = data.wayStation || b.includes('W') || false;
    document.getElementById('edit-gov-estate').checked = data.govEstate || b.includes('G') || false;
    document.getElementById('edit-embassy').checked = data.embassy || b.includes('F') || false;
    document.getElementById('edit-moot').checked = data.moot || b.includes('Moot') || false;
    document.getElementById('edit-merchant').checked = data.merchantBase || b.includes('M') || false;
    document.getElementById('edit-shipyard').checked = data.shipyard || b.includes('Y') || false;
    document.getElementById('edit-megacorp').checked = data.megaCorp || b.includes('MegaCorp HQ') || false;
    document.getElementById('edit-scout-hostel').checked = data.scoutHostel || b.includes('Scout Hostel') || false;
    document.getElementById('edit-psionics').checked = data.psionics || b.includes('Z') || false;
    document.getElementById('edit-sacred').checked = data.sacredSite || b.includes('K') || false;
    document.getElementById('edit-enclave').checked = data.enclave || b.includes('V') || false;
    document.getElementById('edit-ancients').checked = data.ancients || b.includes('Q') || false;
    document.getElementById('edit-gas').checked = data.gasGiant || false;

    document.getElementById('edit-trade-codes').value = data.tradeCodes ? data.tradeCodes.join(' ') : '';
    _resetTradeCodeWarning();
    document.getElementById('edit-travel-zone').value = data.travelZone || 'Green';
    const allegVal = data.allegiance || stateObj.allegiance || '----';
    document.getElementById('edit-allegiance').value = (allegVal === '----') ? '' : allegVal;
    if (typeof window.populateRegionDropdown === 'function') {
        window.populateRegionDropdown(stateObj.cluster || '----');
    }
    document.getElementById('edit-notes').value = data.notes || stateObj.notes || '';

    // Show the world-image button only for worlds with a physical surface (size > 0).
    const globeBar = document.getElementById('hex-editor-globe-bar');
    if (globeBar) globeBar.style.display = (data.size && data.size != 0) ? 'block' : 'none';

    // Dynamic UI Toggles based on active generation engine
    const isAoW   = !!stateObj.aowSystem;
    const isRTT   = !!stateObj.rttData;
    const isMgT2E = !!stateObj.mgt2eData && !isAoW;   // AoW bridges through mgt2eData but is not MgT2E
    const isT5    = !!stateObj.t5Data;
    const isCT    = !!stateObj.ctData;

    let systemRequiresMaskingToggle = false;

    if (stateObj.mgtSystem) {
        const sys = stateObj.mgtSystem;
        sys.worlds.forEach(w => {
            const star = sys.stars[w.parentStarIdx || 0];
            const starDiam = getSafeStarDiameter(star);
            if (UniversalMath.isMaskingEligible(starDiam, w.au, w.size)) systemRequiresMaskingToggle = true;

            const subBodies = (w.moons || []).concat(w.significantBodies || []);
            subBodies.forEach(m => {
                if (UniversalMath.isMaskingEligible(starDiam, m.au, m.size)) systemRequiresMaskingToggle = true;
            });
        });
    } else if (stateObj.ctSystem) {
        const sys = stateObj.ctSystem;
        const star = sys.stars[0];
        const starDiam = getSafeStarDiameter(star);
        let scanBodies = [];
        sys.orbits.forEach(o => { if (o.contents) scanBodies.push(o.contents); });
        if (sys.capturedPlanets) sys.capturedPlanets.forEach(p => scanBodies.push(p));
        scanBodies.forEach(w => {
            if (UniversalMath.isMaskingEligible(starDiam, w.distAU, w.size)) systemRequiresMaskingToggle = true;
            if (w.satellites) {
                w.satellites.forEach(m => {
                    if (UniversalMath.isMaskingEligible(starDiam, m.distAU, m.size)) systemRequiresMaskingToggle = true;
                });
            }
        });
    } else if (stateObj.t5System) {
        const sys = stateObj.t5System;
        if (sys.stars) {
            sys.stars.forEach(s => {
                const starDiam = getSafeStarDiameter(s);
                if (s.orbits) {
                    s.orbits.forEach(o => {
                        let w = o.contents;
                        if (w && UniversalMath.isMaskingEligible(starDiam, w.distAU, w.size)) systemRequiresMaskingToggle = true;
                        if (w && w.satellites) {
                            w.satellites.forEach(sat => {
                                if (UniversalMath.isMaskingEligible(starDiam, sat.distAU, sat.size)) systemRequiresMaskingToggle = true;
                            });
                        }
                    });
                }
            });
        }
    }

    const maskContainer = document.getElementById('masking-toggle-container');
    if (maskContainer) maskContainer.style.display = 'none';

    // Note: Journey Times rendering moved to populateEditorAccordions to support dynamic updates via Masking toggle.
    if (document.getElementById('main-journey-row')) {
        document.getElementById('main-journey-row').style.display = 'none';
    }

    document.getElementById('edit-military').parentElement.style.display = (isMgT2E || isT5) ? 'flex' : 'none';
    document.getElementById('edit-corsair').parentElement.style.display = (isMgT2E || isT5 || isRTT) ? 'flex' : 'none';

    ['edit-research', 'edit-tas', 'edit-waystation'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.parentElement.style.display = (isT5 || isRTT) ? 'flex' : 'none';
    });

    const rttOnlyBases = [
        'edit-gov-estate', 'edit-embassy', 'edit-moot', 'edit-merchant',
        'edit-shipyard', 'edit-megacorp', 'edit-scout-hostel',
        'edit-psionics', 'edit-sacred', 'edit-enclave', 'edit-ancients'
    ];
    rttOnlyBases.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.parentElement.style.display = isRTT ? 'flex' : 'none';
    });

    // Reset accordions
    const accordionControls = [
        { btn: 'acc-btn-t5-socio', container: 'editor-socio-t5-container' },
        { btn: 'acc-btn-mgt-socio', container: 'editor-socio-mgt-container' },
        { btn: 'acc-btn-mgt-system', container: 'editor-mgt-system-root' },
        { btn: 'acc-btn-ct-system', container: 'editor-ct-system-root' },
        { btn: 'acc-btn-t5-system', container: 'editor-t5-system-root' },
        { btn: 'acc-btn-rtt-system', container: 'editor-rtt-system-root' },
        { btn: 'acc-btn-aow-system', container: 'editor-aow-system-root' }
    ];

    accordionControls.forEach(ctrl => {
        const btn = document.getElementById(ctrl.btn);
        const cont = document.getElementById(ctrl.container);
        if (btn) {
            btn.style.display = 'none';
            btn.classList.remove('active');
        }
        if (cont) cont.style.display = 'none';
    });

    const mgtStellarCfgDiv = document.getElementById('mgt-stellar-config');
    if (mgtStellarCfgDiv) mgtStellarCfgDiv.style.display = 'none';

    populateEditorAccordions(stateObj);

    // T5 Quick Stats
    const t5QuickStatsDiv = document.getElementById('editor-t5-quick-stats');
    const pbgInput = document.getElementById('edit-pbg');
    const stellarInput = document.getElementById('edit-stellar');

    const stellarNote = document.getElementById('edit-stellar-note');

    t5QuickStatsDiv.style.display = 'none';
    pbgInput.value = '';
    stellarInput.value = '';
    stellarInput.readOnly = false;
    if (stellarNote) stellarNote.style.display = 'none';

    if (data && data.popDigit !== undefined) {
        let belts = data.planetoidBelts !== undefined ? data.planetoidBelts : 0;
        let gasGiants = data.gasGiantsCount !== undefined ? data.gasGiantsCount : 0;
        pbgInput.value = `${toEHex(data.popDigit)}${toEHex(belts)}${toEHex(gasGiants)}`;
        stellarInput.value = data.homestar || (data.stars && data.stars[0] ? data.stars[0].name : '');

        // Stellar is the star list Expand builds a new system from. Once the hex has a system it
        // changed nothing visible, and a later Expand Physical replaced the system (Edit System
        // work included). So show the system's real stars, read-only; saving leaves the stored
        // homestar untouched (Sean, 2026-12-12). RTT/AoW-only hexes keep it editable.
        const _edSys = _editableSystemOf(stateObj);
        if (_edSys && Array.isArray(_edSys.stars) && _edSys.stars.length > 0) {
            stellarInput.value = _edSys.stars.map(s => {
                const t = s.sType || s.type || '';
                const sub = s.subType ?? s.decimal;
                const cls = s.sClass || s.size || '';
                if (t === 'BD') return 'BD';
                if (t === 'D' || cls === 'D') return t === 'D' ? 'D' : `${t}${sub ?? ''} D`;
                return `${t}${sub ?? ''} ${cls}`.trim();
            }).join(' ');
            stellarInput.readOnly = true;
            if (stellarNote) stellarNote.style.display = 'block';
        }

        t5QuickStatsDiv.style.display = 'grid';
    }

    document.getElementById('hex-editor').classList.add('visible');
}

// One-line pointer shown above a system's star list in System Details: stars are changed in
// Edit System, which recalculates what depends on them (Sean, 2026-12-12).
function _starEditNote(text) {
    return `<div class="star-edit-note" style="font-size: 0.8em; color: #c5c6c7; opacity: 0.8; margin: 4px 0 6px;">${text}</div>`;
}

// The hex's Edit-System system, if it has one (RTT and AoW have no Edit System yet).
function _editableSystemOf(stateObj) {
    return stateObj ? (stateObj.t5System || stateObj.mgtSystem || stateObj.ctSystem || null) : null;
}

function populateEditorAccordions(stateObj) {
    // Note: Mainworld Journey Times row removed from top display as per user request to reduce clutter.
    // Jump times are now only displayed within the expanded system tree accordions.

    // 2. MgT2E Socioeconomics
    if (stateObj.mgtSocio && stateObj.mgtSocio.pValue !== undefined) {
        document.getElementById('acc-btn-mgt-socio').style.display = 'flex';
        const ms = stateObj.mgtSocio;
        const fields = {
            'edit-mgt-pvalue': ms.pValue,
            'edit-mgt-totalpop': ms.totalWorldPop ? ms.totalWorldPop.toLocaleString() : '0',
            'edit-mgt-pcr': ms.pcr,
            'edit-mgt-urban': ms.urbanPercent + '%',
            'edit-mgt-totalurban': ms.totalUrbanPop ? ms.totalUrbanPop.toLocaleString() : '0',
            'edit-mgt-mcities': ms.majorCities,
            'edit-mgt-totalmcpop': ms.totalMajorCityPop ? ms.totalMajorCityPop.toLocaleString() : '0',
            'edit-mgt-gov-profile': ms.govProfile,
            'edit-mgt-fac': ms.factions,
            'edit-mgt-judicial-profile': ms.judicialSystemProfile,
            'edit-mgt-law-profile': ms.lawProfile,
            'edit-mgt-tech-profile': ms.techProfile,
            'edit-mgt-cul-profile': ms.culturalProfile,
            'edit-mgt-im': ms.Im,
            'edit-mgt-eco-profile': ms.economicProfile,
            'edit-mgt-ru': ms.RU,
            'edit-mgt-gwp': ms.pcGWP,
            'edit-mgt-wtn': ms.WTN,
            'edit-mgt-ir': ms.IR,
            'edit-mgt-dr': ms.DR,
            'edit-mgt-starport-profile': ms.starportProfile,
            'edit-mgt-mil-profile': ms.militaryProfile
        };

        for (const [id, val] of Object.entries(fields)) {
            const el = document.getElementById(id);
            if (el) {
                if ("value" in el) el.value = val;
                else el.innerText = val;
            }
        }

        // Mapping Cultural Quirks (Narrative)
        const quirksContainer = document.getElementById('edit-mgt-quirks');
        if (quirksContainer) {
            const dataQuirks = stateObj.mgt2eData?.culturalQuirks || [];
            if (dataQuirks.length > 0) {
                quirksContainer.innerHTML = dataQuirks.join(', ');
                quirksContainer.parentElement.style.display = 'flex'; // Use flex to match CSS
            } else {
                quirksContainer.innerHTML = 'None';
                quirksContainer.parentElement.style.display = 'none'; // Hide row if empty
            }
        }
    }

    // T5 Socioeconomics
    if (stateObj.t5Socio) {
        document.getElementById('acc-btn-t5-socio').style.display = 'flex';
        const ts = stateObj.t5Socio;
        const fields = {
            'edit-popm': ts.popMultiplier,
            'edit-belts': ts.belts,
            'edit-gas-giants': ts.gasGiants,
            'edit-worlds': ts.worlds,
            'edit-ix': ts.Importance || ts.Ix,
            'edit-ru': ts.ResourceUnits || ts.RU,
            'edit-r': ts.ecoResources || ts.R,
            'edit-l': ts.ecoLabor || ts.L,
            'edit-i': ts.ecoInfrastructure || ts.I,
            'edit-e': ts.ecoEfficiency || ts.E,
            'edit-h': ts.H,
            'edit-a': ts.A,
            'edit-s': ts.S,
            'edit-sym': ts.Sym
        };
        for (const [id, val] of Object.entries(fields)) {
            const el = document.getElementById(id);
            if (el) {
                if ("value" in el) el.value = val;
                else el.innerText = val;
            }
        }
    }

    // MgT2E Star System Tree
    if (stateObj.mgtSystem) {
        document.getElementById('acc-btn-mgt-system').style.display = 'flex';

        // Stellar Configuration display
        const _stellarCfgDiv = document.getElementById('mgt-stellar-config');
        const _stellarCfgLines = document.getElementById('mgt-stellar-config-lines');
        if (_stellarCfgDiv && _stellarCfgLines && stateObj.mgtSystem.stars && stateObj.mgtSystem.stars.length > 0) {
            const _stars = stateObj.mgtSystem.stars;
            const _starLabel = s => {
                const spec = `${s.sType || ''}${s.subType !== undefined ? s.subType : ''}${s.sClass ? ' ' + s.sClass : ''}`.trim();
                return spec || s.name || '?';
            };
            const _lines = _stars
                .filter(s => s.separation !== 'Companion')
                .map(star => {
                    const idx = _stars.indexOf(star);
                    const companions = _stars.filter(c => c.separation === 'Companion' && c.parentStarIdx === idx);
                    const compPart = companions.length > 0 ? ` (+${companions.map(c => _starLabel(c)).join(', +')})` : '';
                    const rolePart = star.role === 'Primary' ? '' : ` — ${star.role}`;
                    return `<div>${_starLabel(star)}${compPart}${rolePart}</div>`;
                });
            _stellarCfgLines.innerHTML = _lines.join('');
            _stellarCfgDiv.style.display = 'block';
        }

        const root = document.getElementById('editor-mgt-system-root');
        if (root) {
            root.innerHTML = '';
            const sys = stateObj.mgtSystem;

            // ---- Input helpers (MgT2E) ----
            const _mgtMc = (obj, field) =>
                (typeof isManual === 'function' && isManual(obj, field)) ? ' is-manual' : '';
            const _UWP_MANUAL_FIELDS = ['uwpSecondary', 'starport', 'size', 'atmCode', 'hydroCode', 'pop', 'gov', 'law', 'techLevel'];
            const _mgtUwpMc = (obj) =>
                (typeof isManual === 'function' && _UWP_MANUAL_FIELDS.some(f => isManual(obj, f))) ? ' is-manual' : '';
            function _mgtStarNum(star, field, sidx, min, max) {
                const raw = (star[field] !== undefined && star[field] !== null) ? star[field] : '';
                const val = (raw !== '' && isFinite(raw)) ? Number(parseFloat(raw).toFixed(2)) : raw;
                return `<input type="number" class="rtt-field-input${_mgtMc(star, field)}" data-mgt-field="${field}" data-mgt-sidx="${sidx}" value="${val}" min="${min}" max="${max}" step="any">`;
            }
            // A star's type and physics are shown, not edited, here: typing over them changed the
            // number but recalculated nothing (HZCO, world temperatures). Edit System changes a
            // star and everything that depends on it (Sean, 2026-12-12). Keeps the hand-set colour.
            function _mgtStarLocked(star, field, decimals = 2) {
                const raw = star[field];
                const val = (raw != null && isFinite(raw)) ? Number(parseFloat(raw).toFixed(decimals)) : (raw ?? '—');
                return `<strong class="${_mgtMc(star, field).trim()}">${val}</strong>`;
            }
            function _mgtStarText(star, field, sidx) {
                const val = (star[field] !== undefined && star[field] !== null) ? String(star[field]).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input${_mgtMc(star, field)}" data-mgt-field="${field}" data-mgt-sidx="${sidx}" value="${val}">`;
            }
            function _mgtNum(obj, field, widx, min, max, decimals = 2) {
                const raw = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : '';
                const val = (raw !== '' && isFinite(raw)) ? Number(parseFloat(raw).toFixed(decimals)) : raw;
                return `<input type="number" class="rtt-field-input${_mgtMc(obj, field)}" data-mgt-field="${field}" data-mgt-widx="${widx}" value="${val}" min="${min}" max="${max}" step="any">`;
            }
            function _mgtText(obj, field, widx) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? String(obj[field]).replace(/"/g, '&quot;') : '';
                const mc = field === 'uwpSecondary' ? _mgtUwpMc(obj) : _mgtMc(obj, field);
                return `<input type="text" class="rtt-field-input${mc}" data-mgt-field="${field}" data-mgt-widx="${widx}" value="${val}">`;
            }
            function _mgtTempC(obj, field, widx) {
                const rawK = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : 273;
                return `<input type="number" class="rtt-field-input${_mgtMc(obj, field)}" data-mgt-field="${field}" data-mgt-widx="${widx}" data-mgt-iskelvin="1" value="${(rawK - 273).toFixed(0)}" step="1">`;
            }
            function _mgtMoonNum(m, field, widx, subarray, midx, min, max, decimals = 2) {
                const raw = (m[field] !== undefined && m[field] !== null) ? m[field] : '';
                const val = (raw !== '' && isFinite(raw)) ? Number(parseFloat(raw).toFixed(decimals)) : raw;
                return `<input type="number" class="rtt-field-input${_mgtMc(m, field)}" data-mgt-field="${field}" data-mgt-widx="${widx}" data-mgt-subarray="${subarray}" data-mgt-midx="${midx}" value="${val}" min="${min}" max="${max}" step="any">`;
            }
            function _mgtKm(obj, field, widx) {
                const raw = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : '';
                const val = (raw !== '' && isFinite(raw)) ? Math.round(raw).toLocaleString('en-US') : raw;
                return `<input type="text" class="rtt-field-input${_mgtMc(obj, field)}" data-mgt-field="${field}" data-mgt-widx="${widx}" data-mgt-fmt="comma-int" value="${val}">`;
            }
            function _mgtMoonKm(m, field, widx, subarray, midx) {
                const raw = (m[field] !== undefined && m[field] !== null) ? m[field] : '';
                const val = (raw !== '' && isFinite(raw)) ? Math.round(raw).toLocaleString('en-US') : raw;
                return `<input type="text" class="rtt-field-input${_mgtMc(m, field)}" data-mgt-field="${field}" data-mgt-widx="${widx}" data-mgt-subarray="${subarray}" data-mgt-midx="${midx}" data-mgt-fmt="comma-int" value="${val}">`;
            }
            function _mgtMoonText(m, field, widx, subarray, midx) {
                const val = (m[field] !== undefined && m[field] !== null) ? String(m[field]).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input${_mgtMc(m, field)}" data-mgt-field="${field}" data-mgt-widx="${widx}" data-mgt-subarray="${subarray}" data-mgt-midx="${midx}" value="${val}">`;
            }
            function _mgtMoonTempC(m, field, widx, subarray, midx) {
                const rawK = (m[field] !== undefined && m[field] !== null) ? m[field] : 273;
                return `<input type="number" class="rtt-field-input${_mgtMc(m, field)}" data-mgt-field="${field}" data-mgt-widx="${widx}" data-mgt-subarray="${subarray}" data-mgt-midx="${midx}" data-mgt-iskelvin="1" value="${(rawK - 273).toFixed(0)}" step="1">`;
            }
            function _mgtTaints(obj, widx) {
                const arr = Array.isArray(obj.taints) ? obj.taints : (obj.taints ? [obj.taints] : []);
                if (arr.length === 0) return `<strong>—</strong>`;
                return arr.map(t => `<span class="gas-chip">${t}</span>`).join('');
            }
            function _mgtMoonTaints(m, widx, subarray, midx) {
                const arr = Array.isArray(m.taints) ? m.taints : (m.taints ? [m.taints] : []);
                if (arr.length === 0) return `<strong>—</strong>`;
                return arr.map(t => `<span class="gas-chip">${t}</span>`).join('');
            }

            // ---- Masking eligibility check ----
            let systemIsMaskingEligible = false;
            sys.worlds.forEach(w => {
                const star = sys.stars[w.parentStarIdx || 0];
                const starDiam = getSafeStarDiameter(star);
                const effectiveAU = (w.au !== undefined) ? w.au : (w.distAU !== undefined ? w.distAU : 0);
                if (starDiam > 0 && effectiveAU > 0 && w.size !== undefined) {
                    if (UniversalMath.isMaskingEligible(starDiam, effectiveAU, w.size)) systemIsMaskingEligible = true;
                }
                if (w.satellites && !systemIsMaskingEligible) {
                    w.satellites.forEach(m => {
                        const effectiveMoonAU = (m.au !== undefined) ? m.au : (m.distAU !== undefined ? m.distAU : 0);
                        if (starDiam > 0 && effectiveMoonAU > 0 && m.size !== undefined) {
                            if (UniversalMath.isMaskingEligible(starDiam, effectiveMoonAU, m.size)) systemIsMaskingEligible = true;
                        }
                    });
                }
            });

            const isChecked = stateObj.isStellarMaskingActive ? 'checked' : '';
            let html = ``;

            if (systemIsMaskingEligible) {
                html += `<div style="margin-bottom: 15px; display: flex; align-items: center; justify-content: center; background: rgba(255, 165, 0, 0.1); border: 1px solid #ffa500; border-radius: 4px; padding: 8px;">
                    <label for="edit-stellar-mask" style="color: #ffa500; font-size: 0.9em; font-weight: bold; margin-right: 12px; cursor: pointer;">
                        <i class="fas fa-sun"></i> Enable Stellar Mask Distances
                    </label>
                    <input type="checkbox" id="edit-stellar-mask" ${isChecked} style="width: 20px; height: 20px; cursor: pointer; margin: 0;">
                </div>`;
            }

            html += `<div class="system-stats" style="grid-template-columns: 1fr;">
                <div style="text-align: center; color: #66fcf1; border-bottom: 1px dotted #45a29e; padding-bottom: 4px;">System Overview</div>
                <span>HZco (Primary): <strong>${(sys.hzco || 0).toFixed(2)}</strong></span>
                <span>Age: <strong>${(sys.age || 0).toFixed(2)} Gyr</strong></span>`;

            const mwBase = stateObj.mgt2eData || stateObj.t5Data || stateObj.ctData;
            if (mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                const zoneColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                html += `<span style="color: ${zoneColor};">Travel Zone: <strong>${mwBase.travelZone}</strong></span>`;
            }

            if (sys.stars.length > 1 && sys.ptypeHzco !== undefined) {
                html += `<span style="color:#66fcf1;">P-Type HZco: <strong>${(sys.ptypeHzco || 0).toFixed(2)}</strong></span>`;
                let ptypeLimit = sys.ptypeInnerLimit !== undefined && sys.ptypeInnerLimit !== Infinity
                    ? (sys.ptypeInnerLimit || 0).toFixed(2) : 'N/A';
                html += `<span style="color:#66fcf1;">P-Type Inner Limit: <strong>${ptypeLimit}</strong></span>`;
            }
            html += `</div>`;

            html += _starEditNote('The box beside each star is its name. To change a star\'s type, mass or luminosity, use Edit System.');
            html += `<div class="system-tree">`;

            // Compute AU for an MgT2E companion star from its orbitId
            const _mgtCompAU = s => {
                const tbl = (window.MgT2EData && window.MgT2EData.stellar && window.MgT2EData.stellar.orbitAu) || null;
                if (!tbl || s.orbitId == null) return null;
                const idx = Math.floor(s.orbitId), frac = s.orbitId - idx;
                const lo = tbl[Math.min(idx, tbl.length - 1)] || 0;
                const hi = tbl[Math.min(idx + 1, tbl.length - 1)] || lo;
                return lo + frac * (hi - lo);
            };

            function renderMgtStar(starIdx) {
                const star = sys.stars[starIdx];
                const isCompanion = starIdx > 0;
                const starNameInput = `<input type="text" class="rtt-field-input rtt-name-input${_mgtMc(star, 'name')}" data-mgt-field="name" data-mgt-sidx="${starIdx}" value="${(star.name || '').replace(/"/g, '&quot;')}">`;
                html += `<details open>`;
                html += `<summary>${star.role || 'Star'} — ${starNameInput} <span class="sys-title-info">Star</span></summary>`;
                html += `<div class="system-node">`;
                html += `<div class="system-stats">`;
                html += `<span>Mass (M☉): ${_mgtStarLocked(star, 'mass')}</span>`;
                html += `<span>Lum (L☉): ${_mgtStarLocked(star, 'lum')}</span>`;

                const _specStr = `${star.sType || ''}${star.subType !== undefined ? star.subType : ''}${star.sClass ? ' ' + star.sClass : ''}`.trim();
                if (_specStr) html += `<span>Spectral: <strong class="${_mgtMc(star, 'sType')}">${_specStr}</strong></span>`;
                if (star.diam != null) html += `<span>Diameter (D☉): <strong class="${_mgtMc(star, 'diam')}">${star.diam.toFixed(3)}</strong></span>`;
                if (star.temp != null) html += `<span>Temp (K): <strong class="${_mgtMc(star, 'temp')}">${Math.round(star.temp).toLocaleString('en-US')}</strong></span>`;

                if (isCompanion) {
                    const compAU = star.distAU ?? _mgtCompAU(star);
                    if (compAU != null) html += `<span>Distance: <strong>${compAU.toFixed(3)} AU</strong></span>`;
                    // Legacy sectors (pre-v0.14) saved companion stars with no orbitId field
                    // at all; `!== null` let undefined through and .toFixed() threw, which aborted
                    // populateEditorAccordions and left the whole system accordion blank.
                    if (star.orbitId != null) {
                        html += `<span>Orbit ID: <strong>${star.orbitId.toFixed(2)}</strong></span>`;
                    }
                    html += `<span>Ecc: ${_mgtStarNum(star, 'eccentricity', starIdx, 0, 1)}</span>`;
                    // Never rolled (the rules have no such thing for stars): 0 until set by hand
                    html += `<span title="How far this star's orbit leans out of the main plane, 0 to 90 degrees. Its worlds move up and down with it. Tilt the orrery to see it.">Inclination (°): ${_mgtStarNum(star.inclination != null ? star : Object.assign({}, star, { inclination: 0 }), 'inclination', starIdx, 0, 90)}</span>`;
                    if (star.mao !== undefined) {
                        html += `<span>MAO: ${_mgtStarLocked(star, 'mao')}</span>`;
                    }
                }
                html += `</div>`;

                // Interleave worlds and sub-companion stars, sorted by AU
                const _childAU = s => s.distAU ?? _mgtCompAU(s) ?? Infinity;
                const merged = [
                    ...sys.worlds
                        .map((w, wi) => ({ kind: 'world', w, wi, sortAU: w.au ?? 0 }))
                        .filter(e => (e.w.parentStarIdx ?? 0) === starIdx && e.w.type !== 'Empty'),
                    ...sys.stars
                        .map((s, i) => ({ kind: 'star', i, sortAU: _childAU(s) }))
                        .filter(e => e.i > 0 && (sys.stars[e.i].parentStarIdx ?? 0) === starIdx),
                ].sort((a, b) => a.sortAU - b.sortAU);

                merged.forEach(entry => {
                    if (entry.kind === 'star') { renderMgtStar(entry.i); return; }
                    const w = entry.w;
                    const realWidx = entry.wi;

                    let mwBase = stateObj.mgt2eData || stateObj.t5Data || stateObj.ctData;
                    let isMainworldEntry = w.type === 'Mainworld' || w.isLunarMainworld;
                    let uwp = isMainworldEntry ? (mwBase ? mwBase.uwp : '-') : (w.uwpSecondary || '-');
                    let labelColor = isMainworldEntry ? '#ffa500' : '#66fcf1';
                    let summaryStyle = isMainworldEntry ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';

                    let zoneLabel = '';
                    if (isMainworldEntry && mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                        const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                        zoneLabel = ` | <span style="color: ${zColor}">${mwBase.travelZone}</span>`;
                    }

                    const wNameCls = `rtt-field-input rtt-name-input${isMainworldEntry ? ' rtt-name-mainworld' : ''}${_mgtMc(w, 'name')}`;
                    const wNameInput = `<input type="text" class="${wNameCls}" data-mgt-field="name" data-mgt-widx="${realWidx}" value="${(w.name || '').replace(/"/g, '&quot;')}">`;

                    html += `<details open>`;
                    html += `<summary ${summaryStyle}>Orbit ${(w.orbitId || 0).toFixed(2)} (${w.orbitType || 'S-Type'}) ${wNameInput}${zoneLabel} <span class="sys-title-info">${w.type}</span></summary>`;
                    html += `<div class="system-node">`;

                    // UWP: mainworld = read-only; secondary bodies = editable
                    if (w.type !== 'Planetoid Belt' && w.type !== 'Gas Giant') {
                        if (isMainworldEntry) {
                            html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: <strong style="color: ${labelColor}">${uwp}</strong> <em style="color: #a0a8b0; font-size: 0.75em;">(edit via UWP panel)</em></div>`;
                        } else if (uwp !== '-') {
                            html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: ${_mgtText(w, 'uwpSecondary', realWidx)}</div>`;
                        }
                    }
                    if (w.type === 'Gas Giant' && w.uwpGG) {
                        html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">SAH: <strong style="color: ${labelColor}">${w.uwpGG}</strong></div>`;
                    }
                    if (w.classifications && w.classifications.length > 0) {
                        html += `<div style="margin-bottom: 6px; font-size: 0.85em; color: #a0a8b0;">Classification: <strong style="color: #66fcf1;">${w.classifications.join(', ')}</strong></div>`;
                    }

                    html += `<div class="system-stats">`;
                    html += `<span>Orbit ID: <strong>${(w.orbitId || 0).toFixed(2)}</strong></span>`;
                    html += `<span>Type: <strong>${w.orbitType || 'S-Type'}</strong></span>`;
                    html += `<span>Distance (AU): <strong>${(w.au || 0).toFixed(3)}</strong></span>`;
                    html += `<span>Ecc: ${_mgtNum(w, 'eccentricity', realWidx, 0, 1)}</span>`;
                    // How far the orbit leans out of the plane of the others (orrery, Distances).
                    // Most worlds record none: 0. Belts are drawn in the plane, so they get no box.
                    if (w.type !== 'Planetoid Belt' && !(isMainworldEntry && w.size === 0))
                        html += `<span title="How far this orbit leans out of the plane of the others, 0 to 90 degrees. Tilt the orrery to see it.">Inclination (°): ${_mgtNum(w.inclination != null ? w : Object.assign({}, w, { inclination: 0 }), 'inclination', realWidx, 0, 90)}</span>`;

                    if (w.periodYears !== undefined) {
                        let periodStr = w.periodYears < 1.0
                            ? `${(w.periodYears * 365.25).toFixed(1)} days`
                            : `${(w.periodYears || 0).toFixed(2)} years`;
                        html += `<span class="system-stats-full">Period: <strong>${periodStr}</strong></span>`;

                        if (w.type !== 'Planetoid Belt' && w.size != 0 && w.size !== 'R') {
                            html += `<span>Composition: ${_mgtText(w, 'composition', realWidx)}</span>`;
                            if (w.density != null) html += `<span>Density (ρ⊕): ${_mgtNum(w, 'density', realWidx, 0, 30, 3)}</span>`;

                            if (w.type !== 'Gas Giant') {
                                if (w.gases && w.gases.length > 0) {
                                    const _agpMc = (typeof isManual === 'function' && isManual(w, 'gases')) ? ' is-manual' : '';
                                    html += `<span class="system-stats-inline">Atmosphere: ${w.gases.map(g => `<span class="gas-chip${_agpMc}">${g}</span>`).join('')}<button class="sdp-edit-btn" data-action="open-atmo-gas-popup" data-agp-widx="${realWidx}" title="Edit gas mix">✎</button></span>`;
                                } else if (w.oxygenFraction !== undefined) {
                                    const _agpO2Mc = (typeof isManual === 'function' && isManual(w, 'oxygenFraction')) ? ' is-manual' : '';
                                    html += `<span class="system-stats-inline">Atm — O₂ Fraction: <span class="${_agpO2Mc}">${_mgtNum(w, 'oxygenFraction', realWidx, 0, 1)}</span><button class="sdp-edit-btn" data-action="open-atmo-gas-popup" data-agp-widx="${realWidx}" title="Edit gas mix">✎</button></span>`;
                                } else {
                                    const _agpNoAtmMc = (typeof isManual === 'function' && isManual(w, 'gases')) ? ' is-manual' : '';
                                    html += `<span class="system-stats-inline">Atmosphere: <strong class="${_agpNoAtmMc}">None</strong><button class="sdp-edit-btn" data-action="open-atmo-gas-popup" data-agp-widx="${realWidx}" title="Edit gas mix">✎</button></span>`;
                                }
                                if (w.totalPressureBar !== undefined) html += `<span>Pressure (bar): ${_mgtNum(w, 'totalPressureBar', realWidx, 0, 1000)}</span>`;
                                if (w.taints !== undefined || w.oxygenFraction !== undefined) html += `<span class="system-stats-taints">Taints: ${_mgtTaints(w, realWidx)}</span>`;
                            }
                        }
                    }

                    if (w.type !== 'Planetoid Belt' && w.size != 0 && w.size !== 'R') {
                        if (w.gravity != null) html += `<span>Gravity (G): ${_mgtNum(w, 'gravity', realWidx, 0, 100)}</span>`;
                        if (w.mass != null) html += `<span>Mass (M⊕): ${_mgtNum(w, 'mass', realWidx, 0, 100000)}</span>`;
                        if (w.type === 'Gas Giant' && w.diamTerra != null) html += `<span>Diameter (T⊕): ${_mgtNum(w, 'diamTerra', realWidx, 0, 100)}</span>`;
                        if (w.type !== 'Gas Giant' && w.diamKm != null) html += `<span>Diameter (km): ${_mgtKm(w, 'diamKm', realWidx)}</span>`;
                        if (w.meanTempK != null) {
                            if (w.highTempK != null && w.lowTempK != null && !isNaN(w.highTempK) && !isNaN(w.lowTempK)) {
                                html += `<span>Temp °C (mean): ${_mgtTempC(w, 'meanTempK', realWidx)}</span>`;
                                html += `<span>Temp °C (low): ${_mgtTempC(w, 'lowTempK', realWidx)}</span>`;
                                html += `<span>Temp °C (high): ${_mgtTempC(w, 'highTempK', realWidx)}</span>`;
                            } else {
                                html += `<span>Temp °C: ${_mgtTempC(w, 'meanTempK', realWidx)}</span>`;
                            }
                        }
                        if (w.hydroPercent !== undefined) html += `<span>Hydro (%): ${_mgtNum(w, 'hydroPercent', realWidx, 0, 100)}</span>`;
                    }

                    if (w.solarDayHours != null) {
                        const _sdTZ  = w.solarDayHours === Infinity || !!w.isTwilightZone;
                        const _sdVal = _sdTZ ? 'Twilight Zone'
                            : w.solarDayHours >= 24 ? `${(w.solarDayHours / 24).toFixed(1)}d`
                            : `${w.solarDayHours.toFixed(1)}h`;
                        const _sdMc = (typeof isManual === 'function' && (isManual(w, 'solarDayHours') || isManual(w, 'tidallyLocked') || isManual(w, 'isTwilightZone'))) ? ' is-manual' : '';
                        html += `<span>Solar Day: <strong class="sdp-val${_sdMc}">${_sdVal}</strong><button class="sdp-edit-btn" data-action="open-solar-day-popup" data-sdp-widx="${realWidx}" title="Edit solar day">✎</button></span>`;
                    }

                    if (w.type === 'Terrestrial Planet' || isMainworldEntry) {
                        if (isMainworldEntry && mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                            const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                            html += `<div class="system-stats-full" style="color: ${zColor}; border-color: ${zColor};">Caution: ${mwBase.travelZone} Zone</div>`;
                        }
                        if (w.axialTilt != null) html += `<span>Axial Tilt (°): ${_mgtNum(w, 'axialTilt', realWidx, 0, 180)}</span>`;
                        if (w.lifeProfile !== undefined) html += `<span>Native Life: ${_mgtText(w, 'lifeProfile', realWidx)}</span>`;
                        html += `<span>Habitability (/15): ${_mgtNum(w, 'habitability', realWidx, 0, 15)}</span>`;
                        if (w.resourceRating !== undefined) html += `<span>Resource: ${_mgtNum(w, 'resourceRating', realWidx, 0, 15)}</span>`;
                        if (w.secRU !== undefined && w.secPop > 0) html += `<span>RU: ${_mgtNum(w, 'secRU', realWidx, -99999, 99999)}</span>`;

                    } else if (w.type === 'Planetoid Belt') {
                        const beltUwp = w.uwpSecondary || w.uwp;
                        if (beltUwp && beltUwp !== '-') {
                            html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: ${_mgtText(w, 'uwpSecondary', realWidx)}</div>`;
                        }
                        if (w.beltProfileString) {
                            html += `<div class="system-stats-full" style="color: #66fcf1; font-family: monospace;">Profile: ${w.beltProfileString}</div>`;
                            html += `<span>Span: ${_mgtNum(w, 'span', realWidx, 0, 20)}</span>`;
                            html += `<span>Bulk: ${_mgtNum(w, 'bulk', realWidx, 0, 9)}</span>`;
                            html += `<span>Resource: ${_mgtNum(w, 'resourceRating', realWidx, 0, 15)}</span>`;
                            html += `<span>Sig Size 1: ${_mgtNum(w, 'size1Count', realWidx, 0, 99)}</span>`;
                            html += `<span>Sig Size S: ${_mgtNum(w, 'sizeSCount', realWidx, 0, 99)}</span>`;
                            html += `<span>M%: ${_mgtNum(w, 'mType', realWidx, 0, 100)}</span>`;
                            html += `<span>S%: ${_mgtNum(w, 'sType', realWidx, 0, 100)}</span>`;
                            html += `<span>C%: ${_mgtNum(w, 'cType', realWidx, 0, 100)}</span>`;
                            html += `<span>O%: ${_mgtNum(w, 'oType', realWidx, 0, 100)}</span>`;
                        } else {
                            html += `<div class="system-stats-full" style="color: #a0a8b0;">No profile data generated.</div>`;
                        }
                    }

                    // MgT2E keeps rings on the planet, not among its moons (Sean, 2026-11-18).
                    if (w.rings && w.rings.length > 0) html += `<span>Rings: ${w.rings.length}</span>`;

                    html += `</div>`;

                    if (w.type !== 'Gas Giant' && w.type !== 'Planetoid Belt' && w.size != 0 && w.size !== 'R') {
                        if (isMainworldEntry) {
                            html += `<button data-action="open-mainworld-ph" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                        } else {
                            const _phUwpRaw = w.uwpSecondary || w.uwp || '';
                            const _phAtmRaw = w.atmCode ?? w.atm;
                            const _phAtm    = (_phAtmRaw != null) ? Number(_phAtmRaw).toString(16) : (_phUwpRaw[2] || '0').toLowerCase();
                            const _phHydroCodeRaw = w.hydroCode ?? w.hydro;
                            const _phHydroCode = (_phHydroCodeRaw != null) ? Number(_phHydroCodeRaw) : parseInt(_phUwpRaw[3] || '0', 16);
                            // The UWP digit (×10; the click handler divides by 10), as the sheet, globe
                            // and exports pass it (ExportCore.rendererData). hydroPercent/10 drew a 5%
                            // world (digit 0) wet here and dry there (Sean, 2026-12-12).
                            const _phHydro = _phHydroCode * 10;
                            // A world with a temperature leaves the band blank, so the click handler
                            // takes it from Kelvin, as the sheet, globe and exports do
                            // (ExportCore.rendererData). tempBand is the orbital zone, not the
                            // temperature, and set different ice caps here (Sean, 2026-12-12).
                            const _phTemp  = Number(w.meanTempK) > 0 ? '' : (w.tempBand || '');
                            const _phTempK = w.meanTempK ?? '';
                            const _phName  = (w.name || '').replace(/"/g, '&quot;');
                            const _phSize  = Number(w.size ?? 0).toString(16);
                            const _phUwp   = (w.uwpSecondary || w.uwp || '').replace(/"/g, '&quot;');
                            // A star-locked world's twilight band (v0.21.0, drawn at field version 4).
                            const _phStars = (stateObj.mgtSystem && stateObj.mgtSystem.stars) || [];
                            const _phTzb   = (window.MgT2EMath && MgT2EMath.twilightBand)
                                ? MgT2EMath.twilightBand(w, _phStars[w.parentStarIdx ?? 0] || _phStars[0]) : null;
                            const _phTzbAttr = _phTzb ? ` data-ph-tzb="${_phTzb.brightDeg},${_phTzb.darkDeg}"` : '';
                            html += `<button data-action="open-ph" data-ph-atm="${_phAtm}" data-ph-hydro="${_phHydro}" data-ph-temp="${_phTemp}" data-ph-temp-k="${_phTempK}" data-ph-name="${_phName}" data-ph-size="${_phSize}" data-ph-uwp="${_phUwp}"${_phTzbAttr} data-ph-seed-fb="w${realWidx}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                        }
                    }

                    if (isMainworldEntry) {
                        const alleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                        html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Allegiance: <strong style="color: #66fcf1">${alleg}</strong></div>`;
                        const clust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                        html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Region: <strong style="color: #66fcf1">${clust}</strong></div>`;
                    }

                    html += buildJourneyTimesUI(w, sys.stars[starIdx], stateObj.isStellarMaskingActive);

                    // Moons — iterated separately for clean index-based addressing
                    if (w.moons && w.moons.length > 0) {
                        w.moons.forEach((m, moonIdx) => {
                            let isMoonMainworld = m.type === 'Mainworld' || m.isLunarMainworld;
                            let mUwp = isMoonMainworld ? (m.uwp || m.uwpSecondary || mwBase?.uwp || '-') : (m.uwpSecondary || '-');
                            let mLabelColor = isMoonMainworld ? '#ffa500' : '#66fcf1';
                            let mSummaryStyle = isMoonMainworld ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';

                            const mNameCls = `rtt-field-input rtt-name-input${isMoonMainworld ? ' rtt-name-mainworld' : ''}${_mgtMc(m, 'name')}`;
                            const mNameInput = `<input type="text" class="${mNameCls}" data-mgt-field="name" data-mgt-widx="${realWidx}" data-mgt-subarray="moons" data-mgt-midx="${moonIdx}" value="${(m.name || '').replace(/"/g, '&quot;')}">`;

                            html += `<details>`;
                            html += `<summary ${mSummaryStyle}>Moon ${moonIdx + 1} ${mNameInput} <span class="sys-title-info">Size ${m.size}</span></summary>`;
                            html += `<div class="system-node">`;

                            if (isMoonMainworld) {
                                html += `<div style="margin-bottom: 6px; font-family: monospace;">UWP: <strong style="color: ${mLabelColor}">${mUwp}</strong> <em style="color: #a0a8b0; font-size: 0.75em;">(edit via UWP panel)</em></div>`;
                            } else if (mUwp !== '-') {
                                html += `<div style="margin-bottom: 6px; font-family: monospace;">UWP: <input type="text" class="rtt-field-input${_mgtUwpMc(m)}" data-mgt-field="uwpSecondary" data-mgt-widx="${realWidx}" data-mgt-subarray="moons" data-mgt-midx="${moonIdx}" value="${mUwp.replace(/"/g, '&quot;')}"></div>`;
                            }
                            if (m.classifications && m.classifications.length > 0) {
                                html += `<div style="margin-bottom: 6px; font-size: 0.85em; color: #a0a8b0;">Classification: <strong style="color: #66fcf1;">${m.classifications.join(', ')}</strong></div>`;
                            }

                            html += `<div class="system-stats">`;
                            html += `<span>Orbit (⌀): ${_mgtMoonNum(m, 'pd', realWidx, 'moons', moonIdx, 0, 1000)}</span>`;
                            html += `<span>Ecc: ${_mgtMoonNum(m, 'eccentricity', realWidx, 'moons', moonIdx, 0, 1)}</span>`;
                            if (m.periodHrs !== undefined) html += `<span>Period (hrs): ${_mgtMoonNum(m, 'periodHrs', realWidx, 'moons', moonIdx, 0, 1000000)}</span>`;

                            if (m.type !== 'Planetoid Belt' && m.size != 0 && m.size !== 'R') {
                                if (m.composition !== undefined) html += `<span>Comp: ${_mgtMoonText(m, 'composition', realWidx, 'moons', moonIdx)}</span>`;
                                if (m.density != null) html += `<span>Density (ρ⊕): ${_mgtMoonNum(m, 'density', realWidx, 'moons', moonIdx, 0, 30, 3)}</span>`;

                                if (m.gases && m.gases.length > 0) {
                                    const _agpMoonMc = (typeof isManual === 'function' && isManual(m, 'gases')) ? ' is-manual' : '';
                                    html += `<span class="system-stats-inline">Atmosphere: ${m.gases.map(g => `<span class="gas-chip${_agpMoonMc}">${g}</span>`).join('')}<button class="sdp-edit-btn" data-action="open-atmo-gas-popup" data-agp-widx="${realWidx}" data-agp-subarray="moons" data-agp-midx="${moonIdx}" title="Edit gas mix">✎</button></span>`;
                                } else if (m.oxygenFraction !== undefined) {
                                    const _agpMoonO2Mc = (typeof isManual === 'function' && isManual(m, 'oxygenFraction')) ? ' is-manual' : '';
                                    html += `<span class="system-stats-inline">Atm — O₂ Fraction: <span class="${_agpMoonO2Mc}">${_mgtMoonNum(m, 'oxygenFraction', realWidx, 'moons', moonIdx, 0, 1)}</span><button class="sdp-edit-btn" data-action="open-atmo-gas-popup" data-agp-widx="${realWidx}" data-agp-subarray="moons" data-agp-midx="${moonIdx}" title="Edit gas mix">✎</button></span>`;
                                } else {
                                    const _agpMoonNoAtmMc = (typeof isManual === 'function' && isManual(m, 'gases')) ? ' is-manual' : '';
                                    html += `<span class="system-stats-inline">Atmosphere: <strong class="${_agpMoonNoAtmMc}">None</strong><button class="sdp-edit-btn" data-action="open-atmo-gas-popup" data-agp-widx="${realWidx}" data-agp-subarray="moons" data-agp-midx="${moonIdx}" title="Edit gas mix">✎</button></span>`;
                                }
                                if (m.totalPressureBar !== undefined) html += `<span>Pressure (bar): ${_mgtMoonNum(m, 'totalPressureBar', realWidx, 'moons', moonIdx, 0, 1000)}</span>`;
                                if (m.taints !== undefined || m.oxygenFraction !== undefined) html += `<span class="system-stats-taints">Taints: ${_mgtMoonTaints(m, realWidx, 'moons', moonIdx)}</span>`;

                                if (m.gravity != null) html += `<span>Gravity (G): ${_mgtMoonNum(m, 'gravity', realWidx, 'moons', moonIdx, 0, 100)}</span>`;
                                if (m.mass != null) html += `<span>Mass (M⊕): ${_mgtMoonNum(m, 'mass', realWidx, 'moons', moonIdx, 0, 100000)}</span>`;
                                if (m.diamKm != null) html += `<span>Diameter (km): ${_mgtMoonKm(m, 'diamKm', realWidx, 'moons', moonIdx)}</span>`;
                                if (m.meanTempK != null) {
                                    if (m.highTempK != null && m.lowTempK != null && !isNaN(m.highTempK) && !isNaN(m.lowTempK)) {
                                        html += `<span>Temp °C (mean): ${_mgtMoonTempC(m, 'meanTempK', realWidx, 'moons', moonIdx)}</span>`;
                                        html += `<span>Temp °C (low): ${_mgtMoonTempC(m, 'lowTempK', realWidx, 'moons', moonIdx)}</span>`;
                                        html += `<span>Temp °C (high): ${_mgtMoonTempC(m, 'highTempK', realWidx, 'moons', moonIdx)}</span>`;
                                    } else {
                                        html += `<span>Temp °C: ${_mgtMoonTempC(m, 'meanTempK', realWidx, 'moons', moonIdx)}</span>`;
                                    }
                                }
                                if (m.hydroPercent !== undefined) html += `<span>Hydro (%): ${_mgtMoonNum(m, 'hydroPercent', realWidx, 'moons', moonIdx, 0, 100)}</span>`;
                            }

                            if (m.solarDayHours != null) {
                                const _msdTZ  = m.solarDayHours === Infinity || !!m.isTwilightZone;
                                const _msdVal = _msdTZ ? 'Twilight Zone'
                                    : m.solarDayHours >= 24 ? `${(m.solarDayHours / 24).toFixed(1)}d`
                                    : `${m.solarDayHours.toFixed(1)}h`;
                                const _msdMc = (typeof isManual === 'function' && (isManual(m, 'solarDayHours') || isManual(m, 'tidallyLocked') || isManual(m, 'isTwilightZone'))) ? ' is-manual' : '';
                                html += `<span>Solar Day: <strong class="sdp-val${_msdMc}">${_msdVal}</strong><button class="sdp-edit-btn" data-action="open-solar-day-popup" data-sdp-widx="${realWidx}" data-sdp-subarray="moons" data-sdp-midx="${moonIdx}" title="Edit solar day">✎</button></span>`;
                            }
                            if (m.axialTilt != null) html += `<span>Axial Tilt (°): ${_mgtMoonNum(m, 'axialTilt', realWidx, 'moons', moonIdx, 0, 180)}</span>`;
                            if (m.lifeProfile !== undefined) html += `<span>Native Life: ${_mgtMoonText(m, 'lifeProfile', realWidx, 'moons', moonIdx)}</span>`;
                            if (m.habitability !== undefined) html += `<span>Hab (/15): ${_mgtMoonNum(m, 'habitability', realWidx, 'moons', moonIdx, 0, 15)}</span>`;
                            if (m.resourceRating !== undefined) html += `<span>Resource: ${_mgtMoonNum(m, 'resourceRating', realWidx, 'moons', moonIdx, 0, 15)}</span>`;

                            html += `</div>`;

                            if (m.size != 0 && m.size !== 'R' && !isMoonMainworld) {
                                const _mphUwpRaw = m.uwpSecondary || m.uwp || '';
                                const _mphAtmRaw = m.atmCode ?? m.atm;
                                const _mphAtm    = (_mphAtmRaw != null) ? Number(_mphAtmRaw).toString(16) : (_mphUwpRaw[2] || '0').toLowerCase();
                                const _mphHydroCodeRaw = m.hydroCode ?? m.hydro;
                                const _mphHydroCode = (_mphHydroCodeRaw != null) ? Number(_mphHydroCodeRaw) : parseInt(_mphUwpRaw[3] || '0', 16);
                                const _mphHydro = _mphHydroCode * 10;  // UWP digit, as above
                                const _mphTemp  = Number(m.meanTempK) > 0 ? '' : (m.tempBand || '');  // Kelvin band, as above
                                const _mphTempK = m.meanTempK ?? '';
                                const _mphName  = (m.name || '').replace(/"/g, '&quot;');
                                const _mphSize  = Number(m.size ?? 0).toString(16);
                                const _mphUwp   = (m.uwpSecondary || m.uwp || '').replace(/"/g, '&quot;');
                                html += `<button data-action="open-ph" data-ph-atm="${_mphAtm}" data-ph-hydro="${_mphHydro}" data-ph-temp="${_mphTemp}" data-ph-temp-k="${_mphTempK}" data-ph-name="${_mphName}" data-ph-size="${_mphSize}" data-ph-uwp="${_mphUwp}" data-ph-seed-fb="w${realWidx}-m${moonIdx}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                            }

                            if (isMoonMainworld) {
                                const alleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                                html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Allegiance: <strong style="color: #66fcf1">${alleg}</strong></div>`;
                                const clust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                                html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Region: <strong style="color: #66fcf1">${clust}</strong></div>`;
                            }

                            html += buildJourneyTimesUI(m, sys.stars[starIdx], stateObj.isStellarMaskingActive, (w.au || w.distAU));
                            html += `</div></details>`;
                        });
                    }

                    // Significant bodies (Planetoid Belt Bodies) — separate loop for clean indexing
                    if (w.significantBodies && w.significantBodies.length > 0) {
                        w.significantBodies.forEach((m, sigIdx) => {
                            html += `<details>`;
                            html += `<summary>Sig Body ${sigIdx + 1} <span class="sys-title-info">Size ${m.size}</span></summary>`;
                            html += `<div class="system-node"><div class="system-stats">`;
                            html += `<span>Orbit: <strong>${(m.orbitId !== undefined && m.orbitId !== null) ? m.orbitId.toFixed(2) : '?'}</strong></span>`;
                            html += `<span>Ecc: ${_mgtMoonNum(m, 'eccentricity', realWidx, 'significantBodies', sigIdx, 0, 1)}</span>`;
                            if (m.periodHrs !== undefined) html += `<span>Period (hrs): ${_mgtMoonNum(m, 'periodHrs', realWidx, 'significantBodies', sigIdx, 0, 1000000)}</span>`;
                            if (m.composition !== undefined) html += `<span>Comp: ${_mgtMoonText(m, 'composition', realWidx, 'significantBodies', sigIdx)}</span>`;
                            if (m.density != null) html += `<span>Density (ρ⊕): ${_mgtMoonNum(m, 'density', realWidx, 'significantBodies', sigIdx, 0, 30, 3)}</span>`;
                            if (m.gravity != null) html += `<span>Gravity (G): ${_mgtMoonNum(m, 'gravity', realWidx, 'significantBodies', sigIdx, 0, 100)}</span>`;
                            if (m.mass != null) html += `<span>Mass (M⊕): ${_mgtMoonNum(m, 'mass', realWidx, 'significantBodies', sigIdx, 0, 100000)}</span>`;
                            if (m.diamKm != null) html += `<span>Diameter (km): ${_mgtMoonKm(m, 'diamKm', realWidx, 'significantBodies', sigIdx)}</span>`;
                            html += `</div></div></details>`;
                        });
                    }

                    html += `</div></details>`;
                });

                html += `</div></details>`;
            }

            renderMgtStar(0);

            html += `</div>`;
            root.innerHTML = html;
        }
    }

    // CT Scouts System Tree
    if (stateObj.ctSystem) {
        document.getElementById('acc-btn-ct-system').style.display = 'flex';
        const root = document.getElementById('editor-ct-system-root');
        if (root) {
            root.innerHTML = '';
            const sys = stateObj.ctSystem;

            let systemIsMaskingEligible = false;
            let scanBodies = [];
            sys.orbits.forEach(o => { if (o.contents) scanBodies.push(o.contents); });
            if (sys.capturedPlanets) sys.capturedPlanets.forEach(p => scanBodies.push(p));

            const star = sys.stars[0];
            const starDiam = getSafeStarDiameter(star);
            if (starDiam > 0) {
                scanBodies.forEach(w => {
                    if (w.distAU !== undefined && w.size !== undefined) {
                        if (UniversalMath.isMaskingEligible(starDiam, w.distAU, w.size)) systemIsMaskingEligible = true;
                    }
                    if (w.satellites && !systemIsMaskingEligible) {
                        w.satellites.forEach(m => {
                            if (m.distAU !== undefined && m.size !== undefined) {
                                if (UniversalMath.isMaskingEligible(starDiam, m.distAU, m.size)) systemIsMaskingEligible = true;
                            }
                        });
                    }
                });
            }

            const isChecked = stateObj.isStellarMaskingActive ? 'checked' : '';
            let html = ``;

            if (systemIsMaskingEligible) {
                html += `<div style="margin-bottom: 15px; display: flex; align-items: center; justify-content: center; background: rgba(255, 165, 0, 0.1); border: 1px solid #ffa500; border-radius: 4px; padding: 8px;">
                    <label for="edit-stellar-mask" style="color: #ffa500; font-size: 0.9em; font-weight: bold; margin-right: 12px; cursor: pointer;">
                        <i class="fas fa-sun"></i> Enable Stellar Mask Distances
                    </label>
                    <input type="checkbox" id="edit-stellar-mask" ${isChecked} style="width: 20px; height: 20px; cursor: pointer; margin: 0;">
                </div>`;
            }

            let mwBase = stateObj.ctData || stateObj.mgt2eData || stateObj.t5Data;
            const ctSysName = (mwBase && mwBase.name) || stateObj.name || 'System';
            const _ctMc = (obj, field) =>
                (typeof isManual === 'function' && isManual(obj, field)) ? ' is-manual' : '';
            function ctToRoman(n) {
                const vals = [1000,900,500,400,100,90,50,40,10,9,5,4,1];
                const syms = ['M','CM','D','CD','C','XC','L','XL','X','IX','V','IV','I'];
                let r = '';
                for (let i = 0; i < vals.length; i++) {
                    while (n >= vals[i]) { r += syms[i]; n -= vals[i]; }
                }
                return r || String(n);
            }
            // ── Field builder helpers (body/satellite) ────────────────────────
            // `starIdx` (default 0 = primary) disambiguates which star's orbit sequence `orbit`
            // refers to — a Far companion has its own independent nestedSystem.orbits, so orbit
            // numbers are NOT globally unique across the system (a companion's own orbit 1 and
            // the primary's orbit 1 can coexist). Without this, the write-back handler below
            // could silently resolve an edit to the wrong star's body (OW-19).
            function _ctNum(obj, field, orbit, captured, sIdx, min, max, starIdx) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : '';
                return `<input type="number" class="rtt-field-input${_ctMc(obj, field)}" data-ct-field="${field}" data-ct-orbit="${orbit}" data-ct-captured="${captured}" data-ct-satidx="${sIdx}" data-ct-star-idx="${starIdx || 0}" value="${val}" min="${min}" max="${max}" step="any">`;
            }
            function _ctText(obj, field, orbit, captured, sIdx, starIdx) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? String(obj[field]).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input${_ctMc(obj, field)}" data-ct-field="${field}" data-ct-orbit="${orbit}" data-ct-captured="${captured}" data-ct-satidx="${sIdx}" data-ct-star-idx="${starIdx || 0}" value="${val}">`;
            }
            function _ctArray(obj, field, orbit, captured, sIdx, starIdx) {
                const val = Array.isArray(obj[field]) ? obj[field].join(' ') : (obj[field] || '');
                return `<input type="text" class="rtt-field-input${_ctMc(obj, field)}" data-ct-field="${field}" data-ct-orbit="${orbit}" data-ct-captured="${captured}" data-ct-satidx="${sIdx}" data-ct-star-idx="${starIdx || 0}" value="${String(val).replace(/"/g, '&quot;')}">`;
            }
            html += `<div class="system-stats" style="grid-template-columns: 1fr;">
                <div style="text-align: center; color: #66fcf1; border-bottom: 1px dotted #45a29e; padding-bottom: 4px;">CT Scouts Overview</div>
                <span>Nature: <strong>${sys.nature}</strong></span>
                <span>Total Orbits: <strong>${sys.maxOrbits}</strong></span>`;

            if (mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                const zoneColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                html += `<span style="color: ${zoneColor};">Travel Zone: <strong>${mwBase.travelZone}</strong></span>`;
            }
            html += `</div>`;

            html += _starEditNote('To change a star\'s type, size, mass or luminosity, use Edit System.');
            html += `<div class="system-tree">`;

            const _ctCompAU = star => {
                if (star.distAU != null) return star.distAU;
                const tbl = (window.MgT2EData && window.MgT2EData.stellar && window.MgT2EData.stellar.orbitAu) || null;
                const orb = star.orbit;
                if (typeof orb === 'number' && tbl) {
                    const idx = Math.floor(orb), frac = orb - idx;
                    return (tbl[Math.min(idx, tbl.length-1)] || 0) + frac * ((tbl[Math.min(idx+1, tbl.length-1)] || 0) - (tbl[Math.min(idx, tbl.length-1)] || 0));
                }
                if (orb === 'Close') return 0.05;
                // System-Editor-authored companion (e.g. added via +Secondary): never resolved
                // through CT_StellarEngine.resolveCompanionOrbit, so it has no native orbit/distAU
                // — fall back to the editor's own orbitId/orbitAU position key, mirroring
                // system_viewer.js's _starCompanionAU/_normalizeCT (OW-15), so the accordion
                // agrees with the Edit panel and orrery instead of defaulting to a fixed 10 AU
                // regardless of where the star was actually placed (OW-17).
                if (star.orbitAU != null) return star.orbitAU;
                if (star.orbitId != null && tbl) {
                    const idx = Math.floor(star.orbitId), frac = star.orbitId - idx;
                    return (tbl[Math.min(idx, tbl.length-1)] || 0) + frac * ((tbl[Math.min(idx+1, tbl.length-1)] || 0) - (tbl[Math.min(idx, tbl.length-1)] || 0));
                }
                return 10;
            };

            function renderCtStar(starIdx) {
                const star = sys.stars[starIdx];
                const isCompanion = starIdx > 0;
                html += `<details open>`;
                html += `<summary>${starIdx === 0 ? 'Primary' : (star.role || 'Companion')} - ${star.name} <span class="sys-title-info">Star</span></summary>`;
                html += `<div class="system-node">`;
                html += `<div class="system-stats-lv">`;
                // Shown, not edited: typing over these relabelled the star and recalculated
                // nothing. Edit System changes them (Sean, 2026-12-12).
                const _ctLocked = (field, decimals) => {
                    const raw = star[field];
                    const val = (decimals != null && raw != null && isFinite(raw)) ? Number(parseFloat(raw).toFixed(decimals)) : (raw ?? '—');
                    return `<strong class="${_ctMc(star, field).trim()}">${val}</strong>`;
                };
                const _ctTypeStr = star.type === 'D' || star.type === 'BD' ? star.type : `${star.type ?? ''}${star.decimal ?? ''}`;
                html += `<span class="stat-label">Type</span><span class="stat-value"><strong class="${_ctMc(star, 'type').trim()}">${_ctTypeStr || '—'}</strong></span>`;
                html += `<span class="stat-label">Size</span><span class="stat-value">${_ctLocked('size')}</span>`;
                html += `<span class="stat-label">Mass</span><span class="stat-value">${_ctLocked('mass', 3)} M☉</span>`;
                html += `<span class="stat-label">Lum</span><span class="stat-value">${_ctLocked('luminosity', 3)} L☉</span>`;
                if (isCompanion) {
                    const compAU = _ctCompAU(star);
                    html += `<span class="stat-label">Distance</span><span class="stat-value"><strong>${compAU.toFixed(3)} AU</strong></span>`;
                    if (star.orbitLabel) html += `<span class="stat-label">Orbit</span><span class="stat-value"><strong>${star.orbitLabel}</strong></span>`;
                }
                html += `</div>`;

                // A Far companion has its own independent orbit sequence (nestedSystem, set by
                // ct_bottomup_generator.js's generateSystemOrbits or by the System Editor's CT
                // write() adapter) — a Close companion never does (occupies a single slot inside
                // the primary's own sequence, see OW-18). Read whichever orbit/capturedPlanets
                // list actually belongs to this star instead of hard-defaulting a companion to
                // an empty list, which previously hid any body a user added to a Far companion
                // from the accordion entirely (OW-19).
                const ownOrbits         = isCompanion ? (star.nestedSystem && star.nestedSystem.orbits) : sys.orbits;
                const ownCapturedPlanets = isCompanion ? (star.nestedSystem && star.nestedSystem.capturedPlanets) : sys.capturedPlanets;

                let allBodies = [];
                (ownOrbits || []).forEach(o => {
                    if (o.contents) {
                        allBodies.push({
                            isCaptured: false,
                            orbit: o.orbit,
                            zone: o.zone,
                            contents: o.contents
                        });
                    }
                });
                (ownCapturedPlanets || []).forEach(p => {
                    allBodies.push({
                        isCaptured: true,
                        orbit: p.orbit,
                        zone: p.zone,
                        contents: p
                    });
                });

                // Interleave bodies and sub-companion stars, sorted by AU
                let bodyCount = 0;
                const merged = [
                    ...allBodies.map(body => ({ kind: 'body', body, sortAU: body.contents.distAU ?? 0 })),
                    ...sys.stars
                        .map((s, i) => ({ kind: 'star', i, sortAU: _ctCompAU(s) }))
                        .filter(e => e.i > 0 && (sys.stars[e.i].parentStarIdx ?? 0) === starIdx),
                ].sort((a, b) => a.sortAU - b.sortAU);

                merged.forEach(entry => {
                    if (entry.kind === 'star') { renderCtStar(entry.i); return; }
                    const bodyIdx = bodyCount++;
                    const body = entry.body;
                        let w = body.contents;
                        let o = body;

                        let uwp = (w.type === 'Mainworld' && mwBase) ? mwBase.uwp : (w.uwpSecondary || '-');
                        let typeLabel = w.type === 'Gas Giant'
                            ? (w.size + ' Gas Giant')
                            : (w.type === 'Planetoid Belt' ? 'Belt' : (body.isCaptured ? 'Captured' : w.type));
                        let labelColor = w.type === 'Mainworld' ? '#ffa500' : '#66fcf1';
                        let summaryStyle = w.type === 'Mainworld' ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';

                        let zoneLabel = '';
                        if (w.type === 'Mainworld' && mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                            const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                            zoneLabel = ` | <span style="color: ${zColor}">${mwBase.travelZone}</span>`;
                        }

                        let orbitLabel = body.isCaptured
                            ? `Captured [${o.orbit.toFixed(1)}]`
                            : `Orbit ${o.orbit}`;

                        const _ctBodyDflt  = `${ctSysName} ${ctToRoman(bodyIdx + 1)}`;
                        const _ctBodyNVal  = (w.name || '').replace(/"/g, '&quot;');
                        const _ctBodyNPh   = _ctBodyDflt.replace(/"/g, '&quot;');
                        const _ctBodyNCls  = `rtt-field-input rtt-name-input${w.type === 'Mainworld' ? ' rtt-name-mainworld' : ''}${_ctMc(w, 'name')}`;
                        const _ctBodyNAttr = `data-ct-field="name" data-ct-orbit="${o.orbit}" data-ct-captured="${body.isCaptured}" data-ct-satidx="-1" data-ct-star-idx="${starIdx}"`;
                        html += `<details open>`;
                        html += `<summary ${summaryStyle}><input type="text" class="${_ctBodyNCls}" ${_ctBodyNAttr} value="${_ctBodyNVal}" placeholder="${_ctBodyNPh}" onclick="event.stopPropagation()" style="max-width:160px;"> ${orbitLabel} [${o.zone}] <span class="sys-title-info">${typeLabel} | ${uwp}${zoneLabel}</span></summary>`;
                        const _isMain = w.type === 'Mainworld';
                        html += `<div class="system-node">`;

                        // UWP — read-only for mainworld (top editor owns it), editable for all others
                        if (_isMain) {
                            html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: <strong style="color: ${labelColor}">${uwp}</strong></div>`;
                        } else {
                            const _uwpManual = typeof isManual === 'function' &&
                                ['starport','size','atm','hydro','pop','gov','law','tl'].some(f => isManual(w, f));
                            html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: <input type="text" class="rtt-field-input${_uwpManual ? ' is-manual' : ''}" data-ct-field="uwp" data-ct-orbit="${o.orbit}" data-ct-captured="${body.isCaptured}" data-ct-satidx="-1" data-ct-star-idx="${starIdx}" value="${uwp.replace(/"/g, '&quot;')}" style="color: ${labelColor}; max-width:140px; font-weight:bold;"></div>`;
                        }

                        if (_isMain && mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                            const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                            html += `<div class="system-stats-full" style="color: ${zColor}; border-color: ${zColor}; margin-bottom: 8px;">Caution: ${mwBase.travelZone} Zone</div>`;
                        }
                        html += `<div class="system-stats-lv">`;

                        html += `<span class="stat-label">Orbit</span><span class="stat-value"><strong>${body.isCaptured ? o.orbit.toFixed(1) : o.orbit}</strong></span>`;
                        html += `<span class="stat-label">Distance (AU)</span><span class="stat-value">${_ctNum(w, 'distAU', o.orbit, body.isCaptured, -1, 0, 1000, starIdx)}</span>`;
                        html += `<span class="stat-label">Year (yr)</span><span class="stat-value">${_ctNum(w, 'orbitalPeriod', o.orbit, body.isCaptured, -1, 0, 100000, starIdx)}</span>`;
                        html += `<span class="stat-label">Diameter (km)</span><span class="stat-value">${_ctNum(w, 'diamKm', o.orbit, body.isCaptured, -1, 0, 200000, starIdx)}</span>`;
                        html += `<span class="stat-label">Gravity (G)</span><span class="stat-value">${_ctNum(w, 'gravity', o.orbit, body.isCaptured, -1, 0, 100, starIdx)}</span>`;
                        html += `<span class="stat-label">Mass (M⊕)</span><span class="stat-value">${_ctNum(w, 'mass', o.orbit, body.isCaptured, -1, 0, 10000, starIdx)}</span>`;
                        html += `<span class="stat-label">Temp (K)</span><span class="stat-value">${_ctNum(w, 'temperature', o.orbit, body.isCaptured, -1, 0, 10000, starIdx)}</span>`;
                        html += `<span class="stat-label">Day</span><span class="stat-value">${_ctText(w, 'rotationPeriod', o.orbit, body.isCaptured, -1, starIdx)}</span>`;
                        html += `<span class="stat-label">Tilt (°)</span><span class="stat-value">${_ctNum(w, 'axialTilt', o.orbit, body.isCaptured, -1, 0, 180, starIdx)}</span>`;

                        html += `</div>`;

                        if (_isMain) {
                            const alleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                            html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Allegiance: <strong style="color: #66fcf1">${alleg}</strong></div>`;
                            const clust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                            html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Region: <strong style="color: #66fcf1">${clust}</strong></div>`;
                        }

                        html += buildJourneyTimesUI(w, sys.stars[starIdx], stateObj.isStellarMaskingActive);

                        if (w.type !== 'Gas Giant' && w.type !== 'Planetoid Belt' && w.size && w.size !== 0 && w.size !== 'R' && w.size !== 'S') {
                            if (_isMain) {
                                html += `<button data-action="open-mainworld-ph" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                            } else {
                                const _ctAtm   = Number(w.atm ?? 0).toString(16);
                                const _ctHydro = (w.hydro ?? 0) * 10;
                                const _ctTempK = w.temperature ?? '';
                                const _ctTemp  = '';
                                const _ctName  = (w.name || '').replace(/"/g, '&quot;');
                                const _ctSize  = Number(w.size ?? 0).toString(16);
                                const _ctUwp   = (w.uwpSecondary || '').replace(/"/g, '&quot;');
                                html += `<button data-action="open-ph" data-ph-atm="${_ctAtm}" data-ph-hydro="${_ctHydro}" data-ph-temp="${_ctTemp}" data-ph-temp-k="${_ctTempK}" data-ph-name="${_ctName}" data-ph-size="${_ctSize}" data-ph-uwp="${_ctUwp}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                            }
                        }

                        if (w.satellites && w.satellites.length > 0) {
                            const sortedSats = [...w.satellites].sort((a, b) => (a.pd || 0) - (b.pd || 0));

                            sortedSats.forEach((sat, satIdx) => {
                                let satType = sat.type === 'Mainworld' ? 'Mainworld' : (sat.size === 'R' ? 'Ring' : (sat.size === 'S' ? 'Small Moon' : 'Moon'));
                                let satUwp = (sat.type === 'Mainworld' && mwBase) ? mwBase.uwp : (sat.uwpSecondary || '-');
                                let satLabelColor = sat.type === 'Mainworld' ? '#ffa500' : '#66fcf1';
                                let satSummaryStyle = sat.type === 'Mainworld' ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';

                                let satZoneLabel = '';
                                if (sat.type === 'Mainworld' && mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                                    const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                                    satZoneLabel = ` | <span style="color: ${zColor}">${mwBase.travelZone}</span>`;
                                }

                                const _ctSatDflt  = `${ctSysName} ${ctToRoman(bodyIdx + 1)}-${String.fromCharCode(97 + satIdx)}`;
                                const _ctSatNVal  = (sat.name || '').replace(/"/g, '&quot;');
                                const _ctSatNPh   = _ctSatDflt.replace(/"/g, '&quot;');
                                const _ctSatNCls  = `rtt-field-input rtt-name-input${sat.type === 'Mainworld' ? ' rtt-name-mainworld' : ''}${_ctMc(sat, 'name')}`;
                                const _ctSatNAttr = `data-ct-field="name" data-ct-orbit="${o.orbit}" data-ct-captured="${body.isCaptured}" data-ct-satidx="${satIdx}" data-ct-star-idx="${starIdx}"`;
                                html += `<details>`;
                                html += `<summary ${satSummaryStyle}><input type="text" class="${_ctSatNCls}" ${_ctSatNAttr} value="${_ctSatNVal}" placeholder="${_ctSatNPh}" onclick="event.stopPropagation()" style="max-width:160px;"> <span class="sys-title-info">${satType} | ${(sat.pd !== undefined && sat.pd !== null) ? sat.pd : '?'}r | ${satUwp}${satZoneLabel}</span></summary>`;
                                const _isSatMain = sat.type === 'Mainworld';
                                html += `<div class="system-node">`;

                                // UWP — read-only for mainworld sat, editable for all others
                                if (_isSatMain) {
                                    html += `<div style="margin-bottom: 6px; font-family: monospace;">UWP: <strong style="color: ${satLabelColor}">${satUwp}</strong></div>`;
                                } else {
                                    const _satUwpManual = typeof isManual === 'function' &&
                                        ['starport','size','atm','hydro','pop','gov','law','tl'].some(f => isManual(sat, f));
                                    html += `<div style="margin-bottom: 6px; font-family: monospace;">UWP: <input type="text" class="rtt-field-input${_satUwpManual ? ' is-manual' : ''}" data-ct-field="uwp" data-ct-orbit="${o.orbit}" data-ct-captured="${body.isCaptured}" data-ct-satidx="${satIdx}" data-ct-star-idx="${starIdx}" value="${satUwp.replace(/"/g, '&quot;')}" style="color: ${satLabelColor}; max-width:140px; font-weight:bold;"></div>`;
                                }
                                html += `<div class="system-stats-lv">`;

                                html += `<span class="stat-label">Distance (AU)</span><span class="stat-value">${_ctNum(sat, 'distAU', o.orbit, body.isCaptured, satIdx, 0, 1000, starIdx)}</span>`;
                                html += `<span class="stat-label">Gravity (G)</span><span class="stat-value">${_ctNum(sat, 'gravity', o.orbit, body.isCaptured, satIdx, 0, 100, starIdx)}</span>`;
                                html += `<span class="stat-label">Mass (M⊕)</span><span class="stat-value">${_ctNum(sat, 'mass', o.orbit, body.isCaptured, satIdx, 0, 10000, starIdx)}</span>`;
                                html += `<span class="stat-label">Temp (K)</span><span class="stat-value">${_ctNum(sat, 'temperature', o.orbit, body.isCaptured, satIdx, 0, 10000, starIdx)}</span>`;
                                html += `<span class="stat-label">Day</span><span class="stat-value">${_ctText(sat, 'rotationPeriod', o.orbit, body.isCaptured, satIdx, starIdx)}</span>`;
                                html += `<span class="stat-label">Tilt (°)</span><span class="stat-value">${_ctNum(sat, 'axialTilt', o.orbit, body.isCaptured, satIdx, 0, 180, starIdx)}</span>`;

                                html += `</div>`;

                                if (_isSatMain) {
                                    const alleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                                    html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Allegiance: <strong style="color: #66fcf1">${alleg}</strong></div>`;
                                    const clust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                                    html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Region: <strong style="color: #66fcf1">${clust}</strong></div>`;
                                }

                                html += buildJourneyTimesUI(sat, sys.stars[starIdx], stateObj.isStellarMaskingActive, (w.au || w.distAU));

                                if (sat.size && sat.size !== 0 && sat.size !== 'R' && sat.size !== 'S') {
                                    if (_isSatMain) {
                                        html += `<button data-action="open-mainworld-ph" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                                    } else {
                                        const _ctSatAtm   = Number(sat.atm ?? 0).toString(16);
                                        const _ctSatHydro = (sat.hydro ?? 0) * 10;
                                        const _ctSatTempK = sat.temperature ?? '';
                                        const _ctSatTemp  = '';
                                        const _ctSatName  = (sat.name || '').replace(/"/g, '&quot;');
                                        const _ctSatSize  = Number(sat.size ?? 0).toString(16);
                                        const _ctSatUwp   = (sat.uwpSecondary || '').replace(/"/g, '&quot;');
                                        html += `<button data-action="open-ph" data-ph-atm="${_ctSatAtm}" data-ph-hydro="${_ctSatHydro}" data-ph-temp="${_ctSatTemp}" data-ph-temp-k="${_ctSatTempK}" data-ph-name="${_ctSatName}" data-ph-size="${_ctSatSize}" data-ph-uwp="${_ctSatUwp}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                                    }
                                }

                                html += `</div></details>`;
                            });
                        }

                        html += `</div></details>`;
                    });

                html += `</div></details>`;
            }

            renderCtStar(0);

            html += `</div>`;

            root.innerHTML = html;
        }
    }

    // T5 Star System Tree
    if (stateObj.t5System) {
        document.getElementById('acc-btn-t5-system').style.display = 'flex';
        const root = document.getElementById('editor-t5-system-root');
        if (root) {
            root.innerHTML = '';
            const sys = stateObj.t5System;
            let mwBase = stateObj.t5Data || stateObj.mgt2eData || stateObj.ctData;

            let systemIsMaskingEligible = false;
            if (sys.stars) {
                sys.stars.forEach(s => {
                    const starDiam = getSafeStarDiameter(s);
                    if (starDiam > 0 && s.orbits) {
                        s.orbits.forEach(o => {
                            let w = o.contents;
                            if (w && w.distAU !== undefined && w.size !== undefined) {
                                if (UniversalMath.isMaskingEligible(starDiam, w.distAU, w.size)) systemIsMaskingEligible = true;
                            }
                            if (w && w.satellites && !systemIsMaskingEligible) {
                                w.satellites.forEach(sat => {
                                    if (sat.distAU !== undefined && sat.size !== undefined) {
                                        if (UniversalMath.isMaskingEligible(starDiam, sat.distAU, sat.size)) systemIsMaskingEligible = true;
                                    }
                                });
                            }
                        });
                    }
                });
            }

            const isChecked = stateObj.isStellarMaskingActive ? 'checked' : '';
            const t5SysName = (mwBase && mwBase.name) || stateObj.name || 'System';

            const _t5Mc = (obj, field) =>
                (typeof isManual === 'function' && isManual(obj, field)) ? ' is-manual' : '';

            function _t5Num(obj, field, sIdx, oIdx, satIdx, min, max) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : '';
                return `<input type="number" class="rtt-field-input${_t5Mc(obj, field)}" data-t5-field="${field}" data-t5-staridx="${sIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="${satIdx}" value="${val}" min="${min}" max="${max}" step="any">`;
            }
            function _t5Text(obj, field, sIdx, oIdx, satIdx) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? String(obj[field]).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input${_t5Mc(obj, field)}" data-t5-field="${field}" data-t5-staridx="${sIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="${satIdx}" value="${val}">`;
            }
            // The mainworld's codes live on mwBase (as the Codes line reads them)
            function _t5WithMwCodes(obj, isMw) {
                return (isMw && mwBase && mwBase.tradeCodes) ? { ...obj, tradeCodes: mwBase.tradeCodes } : obj;
            }
            function _t5ClimateDisplay(obj) {
                return (typeof T5_World_Engine !== 'undefined' && T5_World_Engine.getT5ClimateDisplay)
                    ? T5_World_Engine.getT5ClimateDisplay(obj) : (obj.climateZone || '');
            }
            function _t5RotationDisplay(obj) {
                return (typeof T5_World_Engine !== 'undefined' && T5_World_Engine.getT5RotationDisplay)
                    ? T5_World_Engine.getT5RotationDisplay(obj) : (obj.rotationState || '');
            }
            function _t5Array(obj, field, sIdx, oIdx, satIdx) {
                const val = Array.isArray(obj[field]) ? obj[field].join(' ') : (obj[field] || '');
                return `<input type="text" class="rtt-field-input${_t5Mc(obj, field)}" data-t5-field="${field}" data-t5-staridx="${sIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="${satIdx}" value="${String(val).replace(/"/g, '&quot;')}">`;
            }
            function _t5WorldType(obj, sIdx, oIdx, satIdx) {
                const val = (obj.worldType !== undefined && obj.worldType !== null) ? String(obj.worldType).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input${_t5Mc(obj, 'worldType')}" data-t5-field="worldType" data-t5-staridx="${sIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="${satIdx}" data-t5-worldtype="1" value="${val}" title="Warning: changing worldType affects atmospheric generation on next expansion">`;
            }
            function _t5StarLocked(star, field) {
                const raw = star[field];
                const val = (raw !== undefined && raw !== null && raw !== '') ? String(raw) : '—';
                return `<strong class="${_t5Mc(star, field).trim()}">${val}</strong>`;
            }

            let html = ``;

            if (systemIsMaskingEligible) {
                html += `<div style="margin-bottom: 15px; display: flex; align-items: center; justify-content: center; background: rgba(255, 165, 0, 0.1); border: 1px solid #ffa500; border-radius: 4px; padding: 8px;">
                    <label for="edit-stellar-mask" style="color: #ffa500; font-size: 0.9em; font-weight: bold; margin-right: 12px; cursor: pointer;">
                        <i class="fas fa-sun"></i> Enable Stellar Mask Distances
                    </label>
                    <input type="checkbox" id="edit-stellar-mask" ${isChecked} style="width: 20px; height: 20px; cursor: pointer; margin: 0;">
                </div>`;
            }

            html += `<div class="system-stats" style="grid-template-columns: 1fr;">
                <div style="text-align: center; color: #66fcf1; border-bottom: 1px dotted #45a29e; padding-bottom: 4px;">T5: ${t5SysName} Profile</div>`;
            if (sys.stars) {
                sys.stars.forEach(s => {
                    html += `<span>${s.role}: <strong>${s.name}</strong> (Lum: ${s.luminosity ? s.luminosity.toFixed(3) : '?'})</span>`;
                });
            }
            if (mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                const zoneColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                html += `<span style="color: ${zoneColor}; text-align: center;">Travel Zone: <strong>${mwBase.travelZone}</strong></span>`;
            }
            html += `</div>`;

            html += _starEditNote('To change a star\'s type, decimal or class, use Edit System.');
            html += `<div class="system-tree">`;

            const _t5CompAU = star => {
                if (star.distAU != null) return star.distAU;
                const tbl = (window.MgT2EData && window.MgT2EData.stellar && window.MgT2EData.stellar.orbitAu) || null;
                const id = star.orbitID ?? star.orbitId;
                if (id != null && tbl) {
                    const idx = Math.floor(id), frac = id - idx;
                    return (tbl[Math.min(idx, tbl.length-1)] || 0) + frac * ((tbl[Math.min(idx+1, tbl.length-1)] || 0) - (tbl[Math.min(idx, tbl.length-1)] || 0));
                }
                return null;
            };

            if (sys.stars) {
                function renderT5Star(starIdx) {
                    const star = sys.stars[starIdx];
                    const isCompanion = starIdx > 0;
                    html += `<details open>`;
                    html += `<summary>${star.role}: ${star.name} <span class="sys-title-info">Star</span></summary>`;
                    html += `<div class="system-node">`;
                    html += `<div class="system-stats">`;
                    // Shown, not edited: typing over these relabelled the star and recalculated
                    // nothing. Edit System changes them (Sean, 2026-12-13, C.1.7).
                    html += `<span>Type: ${_t5StarLocked(star, 'type')}</span>`;
                    html += `<span>Decimal: ${_t5StarLocked(star, 'decimal')}</span>`;
                    html += `<span>Class: ${_t5StarLocked(star, 'size')}</span>`;
                    html += `<span>Luminosity: <strong>${star.luminosity ? star.luminosity.toFixed(3) : '?'}</strong> <em style="font-size:0.8em;color:#a0a8b0;">(calculated)</em></span>`;
                    if (isCompanion) {
                        const compAU = _t5CompAU(star);
                        if (compAU != null) html += `<span>Distance: <strong>${compAU.toFixed(3)} AU</strong></span>`;
                        if (star.orbitLabel) html += `<span>Orbit: <strong>${star.orbitLabel}</strong></span>`;
                    }
                    html += `</div>`;

                    // Interleave orbits and sub-companion stars, sorted by AU
                    const _childAU = s => _t5CompAU(s) ?? Infinity;
                    const merged = [
                        ...(star.orbits || [])
                            .map((o, oIdx) => ({ kind: 'body', o, oIdx, sortAU: o.distAU ?? 0 }))
                            .filter(e => e.o.contents && e.o.contents.type !== 'Empty'),
                        ...sys.stars
                            .map((s, i) => ({ kind: 'star', i, sortAU: _childAU(s) }))
                            .filter(e => e.i > 0 && (sys.stars[e.i].parentStarIdx ?? 0) === starIdx),
                    ].sort((a, b) => a.sortAU - b.sortAU);

                    merged.forEach(entry => {
                        if (entry.kind === 'star') { renderT5Star(entry.i); return; }
                        const { o, oIdx } = entry;
                        let w = o.contents;

                            const isGG = ['Gas Giant', 'Large Gas Giant', 'Small Gas Giant', 'Ice Giant'].includes(w.type) ||
                                         ['Gas Giant', 'Large Gas Giant', 'Small Gas Giant', 'Ice Giant'].includes(w.worldType);
                            const isBelt = w.type === 'Planetoid Belt';
                            const isMainworld = w.type === 'Mainworld';
                            // Climate Zone follows the climate code; gas giants and belts (a belt
                            // mainworld included) have none. Old saves' stale text is not shown.
                            const _t5NoClimate = isGG || isBelt || (typeof T5_World_Engine !== 'undefined' &&
                                T5_World_Engine.isT5GGorBelt && T5_World_Engine.isT5GGorBelt(w));
                            const _t5ClimateShown = _t5NoClimate ? '' : _t5ClimateDisplay(_t5WithMwCodes(w, isMainworld));

                            let uwp = isMainworld ? (mwBase ? mwBase.uwp : (w.uwp || '-')) : (w.uwpSecondary || w.uwp || '-');
                            let typeLabel = w.worldType || w.type;
                            if (isMainworld) typeLabel = `Mainworld (${typeLabel})`;
                            if (isGG && !w.worldType) typeLabel = `${w.ggType === 'GL' ? 'Large' : 'Small'} Gas Giant`;
                            let labelColor = isMainworld ? '#ffa500' : '#66fcf1';
                            let summaryStyle = isMainworld ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';

                            let zoneLabel = '';
                            if (isMainworld && mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                                const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                                zoneLabel = ` | <span style="color: ${zColor}">${mwBase.travelZone}</span>`;
                            }

                            const _t5BodyNVal  = (w.name || '').replace(/"/g, '&quot;');
                            const _t5BodyNPh   = `${t5SysName} ${o.orbit}`.replace(/"/g, '&quot;');
                            const _t5BodyNCls  = `rtt-field-input rtt-name-input${isMainworld ? ' rtt-name-mainworld' : ''}${_t5Mc(w, 'name')}`;
                            const _t5BodyNAttr = `data-t5-field="name" data-t5-staridx="${starIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="-1"`;

                            html += `<details ${isMainworld ? 'open' : ''}>`;
                            html += `<summary ${summaryStyle}><input type="text" class="${_t5BodyNCls}" ${_t5BodyNAttr} value="${_t5BodyNVal}" placeholder="${_t5BodyNPh}" onclick="event.stopPropagation()" style="max-width:160px;"> Orbit ${o.orbit}${_t5ClimateShown ? ` [${_t5ClimateShown}]` : ''} <span class="sys-title-info">${typeLabel}${zoneLabel}</span></summary>`;
                            html += `<div class="system-node">`;

                            if (!isGG) {
                                if (isMainworld) {
                                    html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: <strong style="color: ${labelColor}">${uwp}</strong></div>`;
                                    const tCodes = mwBase && mwBase.tradeCodes ? mwBase.tradeCodes : (w.tradeCodes || []);
                                    if (tCodes.length > 0) html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Codes: <strong style="color: #66fcf1">${tCodes.join(' ')}</strong></div>`;
                                    const alleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                                    html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Allegiance: <strong style="color: #66fcf1">${alleg}</strong></div>`;
                                    const clust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                                    html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Region: <strong style="color: #66fcf1">${clust}</strong></div>`;
                                    if (mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                                        const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                                        const specialCodes = (mwBase.tradeCodes || []).filter(c => ['Fo', 'Da', 'Pz'].includes(c));
                                        const codeStr = specialCodes.length > 0 ? ` - [${specialCodes.join('/')}]` : '';
                                        html += `<div class="system-stats-full" style="color: ${zColor}; border-color: ${zColor}; margin-bottom: 8px;">Caution: ${mwBase.travelZone} Zone${codeStr}</div>`;
                                    }
                                } else {
                                    const _uwpManual = typeof isManual === 'function' &&
                                        ['starport','size','atm','hydro','pop','gov','law','tl'].some(f => isManual(w, f));
                                    html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: <input type="text" class="rtt-field-input${_uwpManual ? ' is-manual' : ''}" data-t5-field="uwp" data-t5-staridx="${starIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="-1" value="${uwp.replace(/"/g, '&quot;')}" style="color: ${labelColor}; max-width:140px; font-weight:bold;"></div>`;
                                    html += `<div style="margin-bottom: 6px;"><span style="color: #a0a8b0;">Trade Codes: </span>${_t5Array(w, 'tradeCodes', starIdx, oIdx, -1)}</div>`;
                                }
                            }

                            html += `<div class="system-stats">`;
                            html += `<span>Distance: <strong>${(o.distAU || 0).toFixed(2)} AU</strong></span>`;
                            if (!isGG && !isBelt) {
                                html += `<span>World Type: ${_t5WorldType(w, starIdx, oIdx, -1)}</span>`;
                                if (!_t5NoClimate) html += `<span>Climate Zone: ${_t5Text({ ...w, climateZone: _t5ClimateShown }, 'climateZone', starIdx, oIdx, -1)}</span>`;
                            }
                            if (w.diamKm) html += `<span>Diameter (km): ${_t5Num(w, 'diamKm', starIdx, oIdx, -1, 0, 200000)}</span>`;
                            if (w.gravity !== undefined) html += `<span>Gravity (G): ${_t5Num(w, 'gravity', starIdx, oIdx, -1, 0, 100)}</span>`;
                            const massField = w.massEarths !== undefined ? 'massEarths' : (w.mass !== undefined ? 'mass' : null);
                            if (massField) html += `<span>Mass (M⊕): ${_t5Num(w, massField, starIdx, oIdx, -1, 0, 100000)}</span>`;
                            if (!isGG && !isBelt && w.rotationState !== undefined) html += `<span>Rotation: ${_t5Text({ ...w, rotationState: _t5RotationDisplay(w) }, 'rotationState', starIdx, oIdx, -1)}</span>`;
                            html += `</div>`;

                            html += buildJourneyTimesUI(w, star, stateObj.isStellarMaskingActive);

                            if (!isGG && !isBelt && w.size && w.size !== 0) {
                                if (isMainworld) {
                                    html += `<button data-action="open-mainworld-ph" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                                } else {
                                    const _t5Atm   = Number(w.atm ?? 0).toString(16);
                                    const _t5Hydro = w.hydroPercent ?? ((w.hydro ?? 0) * 10);
                                    const _t5TempK = w.meanTempK ?? '';
                                    const _t5Temp  = w.tempBand || '';
                                    const _t5Name  = (w.name || '').replace(/"/g, '&quot;');
                                    const _t5Size  = Number(w.size ?? 0).toString(16);
                                    const _t5Uwp   = (w.uwpSecondary || w.uwp || '').replace(/"/g, '&quot;');
                                    const _t5Tc    = (w.tradeCodes || []).join(' ').replace(/"/g, '&quot;');
                                    html += `<button data-action="open-ph" data-ph-atm="${_t5Atm}" data-ph-hydro="${_t5Hydro}" data-ph-temp="${_t5Temp}" data-ph-temp-k="${_t5TempK}" data-ph-name="${_t5Name}" data-ph-size="${_t5Size}" data-ph-uwp="${_t5Uwp}" data-ph-tc="${_t5Tc}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                                }
                            }

                            if (w.satellites && w.satellites.length > 0) {
                                w.satellites.forEach((sat, satIdx) => {
                                    const isSatMW = sat.type === 'Mainworld';
                                    const isSatGG = ['Gas Giant', 'Large Gas Giant', 'Small Gas Giant', 'Ice Giant'].includes(sat.type) ||
                                                    ['Gas Giant', 'Large Gas Giant', 'Small Gas Giant', 'Ice Giant'].includes(sat.worldType);
                                    const isSatBelt = sat.type === 'Planetoid Belt';
                                    const satUwp = isSatMW ? (mwBase ? mwBase.uwp : (sat.uwp || '-')) : (sat.uwpSecondary || sat.uwp || '-');
                                    const satColor = isSatMW ? '#ffa500' : '#66fcf1';
                                    const satSummaryStyle = isSatMW ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';

                                    let satZoneLabel = '';
                                    if (isSatMW && mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                                        const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                                        satZoneLabel = ` | <span style="color: ${zColor}">${mwBase.travelZone}</span>`;
                                    }

                                    const _t5SatNVal  = (sat.name || '').replace(/"/g, '&quot;');
                                    const _t5SatNPh   = `${t5SysName} ${o.orbit}-${String.fromCharCode(97 + satIdx)}`.replace(/"/g, '&quot;');
                                    const _t5SatNCls  = `rtt-field-input rtt-name-input${isSatMW ? ' rtt-name-mainworld' : ''}${_t5Mc(sat, 'name')}`;
                                    const _t5SatNAttr = `data-t5-field="name" data-t5-staridx="${starIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="${satIdx}"`;

                                    html += `<details style="margin-left: 20px;" ${isSatMW ? 'open' : ''}>`;
                                    html += `<summary ${satSummaryStyle}><input type="text" class="${_t5SatNCls}" ${_t5SatNAttr} value="${_t5SatNVal}" placeholder="${_t5SatNPh}" onclick="event.stopPropagation()" style="max-width:160px;"> Satellite ${satIdx + 1} <span class="sys-title-info">${sat.worldType || (isSatGG ? 'Gas Giant' : 'Moon')} | Size ${sat.size}${satZoneLabel}</span></summary>`;
                                    html += `<div class="system-node">`;

                                    if (!isSatGG) {
                                        if (isSatMW) {
                                            html += `<div style="margin-bottom: 6px; font-family: monospace;"><span style="color: ${satColor};">UWP:</span> <strong style="color: ${satColor};">${satUwp}</strong></div>`;
                                            const sCodes = mwBase && mwBase.tradeCodes ? mwBase.tradeCodes : (sat.tradeCodes || []);
                                            if (sCodes.length > 0) html += `<div style="margin-bottom: 6px; font-size: 0.85em; color: #a0a8b0;">Codes: <strong style="color: #66fcf1">${sCodes.join(' ')}</strong></div>`;
                                            const salleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                                            html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Allegiance: <strong style="color: #66fcf1">${salleg}</strong></div>`;
                                            const sclust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                                            html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Region: <strong style="color: #66fcf1">${sclust}</strong></div>`;
                                            if (mwBase && mwBase.travelZone && mwBase.travelZone !== 'Green') {
                                                const zColor = mwBase.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                                                html += `<div class="system-stats-full" style="color: ${zColor}; border-color: ${zColor}; margin-bottom: 8px;">Caution: ${mwBase.travelZone} Zone</div>`;
                                            }
                                        } else {
                                            const _satUwpManual = typeof isManual === 'function' &&
                                                ['starport','size','atm','hydro','pop','gov','law','tl'].some(f => isManual(sat, f));
                                            html += `<div style="margin-bottom: 6px; font-family: monospace;">UWP: <input type="text" class="rtt-field-input${_satUwpManual ? ' is-manual' : ''}" data-t5-field="uwp" data-t5-staridx="${starIdx}" data-t5-orbitidx="${oIdx}" data-t5-satidx="${satIdx}" value="${satUwp.replace(/"/g, '&quot;')}" style="color: ${satColor}; max-width:140px; font-weight:bold;"></div>`;
                                            html += `<div style="margin-bottom: 6px;"><span style="color: #a0a8b0;">Trade Codes: </span>${_t5Array(sat, 'tradeCodes', starIdx, oIdx, satIdx)}</div>`;
                                        }
                                    }

                                    html += `<div class="system-stats">`;
                                    // T5 Chart 2C satellite orbit, e.g. "Dee (D)"
                                    const _t5SatOrbit = (typeof T5_World_Engine !== 'undefined' && T5_World_Engine.getT5SatelliteOrbit)
                                        ? T5_World_Engine.getT5SatelliteOrbit(sat) : null;
                                    if (_t5SatOrbit) html += `<span>Orbit: ${_t5SatOrbit.name} (${_t5SatOrbit.letter})</span>`;
                                    if (!isSatGG && !isSatBelt) {
                                        html += `<span>World Type: ${_t5WorldType(sat, starIdx, oIdx, satIdx)}</span>`;
                                        html += `<span>Climate Zone: ${_t5Text({ ...sat, climateZone: _t5ClimateDisplay(_t5WithMwCodes(sat, isSatMW)) }, 'climateZone', starIdx, oIdx, satIdx)}</span>`;
                                    }
                                    if (sat.diamKm) html += `<span>Diameter (km): ${_t5Num(sat, 'diamKm', starIdx, oIdx, satIdx, 0, 200000)}</span>`;
                                    if (sat.gravity !== undefined) html += `<span>Gravity (G): ${_t5Num(sat, 'gravity', starIdx, oIdx, satIdx, 0, 100)}</span>`;
                                    const satMassField = sat.massEarths !== undefined ? 'massEarths' : (sat.mass !== undefined ? 'mass' : null);
                                    if (satMassField) html += `<span>Mass (M⊕): ${_t5Num(sat, satMassField, starIdx, oIdx, satIdx, 0, 100000)}</span>`;
                                    if (!isSatGG && !isSatBelt && sat.rotationState !== undefined) html += `<span>Rotation: ${_t5Text({ ...sat, rotationState: _t5RotationDisplay(sat) }, 'rotationState', starIdx, oIdx, satIdx)}</span>`;
                                    html += `</div>`;

                                    html += buildJourneyTimesUI(sat, star, stateObj.isStellarMaskingActive, o.distAU);

                                    if (!isSatGG && !isSatBelt && sat.size && sat.size !== 0) {
                                        if (isSatMW) {
                                            html += `<button data-action="open-mainworld-ph" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                                        } else {
                                            const _t5SatAtm   = Number(sat.atm ?? 0).toString(16);
                                            const _t5SatHydro = sat.hydroPercent ?? ((sat.hydro ?? 0) * 10);
                                            const _t5SatTempK = sat.meanTempK ?? '';
                                            const _t5SatTemp  = sat.tempBand || '';
                                            const _t5SatName  = (sat.name || '').replace(/"/g, '&quot;');
                                            const _t5SatSize  = Number(sat.size ?? 0).toString(16);
                                            const _t5SatUwp   = (sat.uwpSecondary || sat.uwp || '').replace(/"/g, '&quot;');
                                            const _t5SatTc    = (sat.tradeCodes || []).join(' ').replace(/"/g, '&quot;');
                                            html += `<button data-action="open-ph" data-ph-atm="${_t5SatAtm}" data-ph-hydro="${_t5SatHydro}" data-ph-temp="${_t5SatTemp}" data-ph-temp-k="${_t5SatTempK}" data-ph-name="${_t5SatName}" data-ph-size="${_t5SatSize}" data-ph-uwp="${_t5SatUwp}" data-ph-tc="${_t5SatTc}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                                        }
                                    }

                                    html += `</div></details>`;
                                });
                            }

                            html += `</div></details>`;
                        });

                    html += `</div></details>`;
                }

                renderT5Star(0);
            }

            html += `</div>`;
            root.innerHTML = html;
        }
    }

    // RTT Star System Tree
    if (stateObj.rttSystem) {
        document.getElementById('acc-btn-rtt-system').style.display = 'flex';
        const root = document.getElementById('editor-rtt-system-root');
        if (root) {
            root.innerHTML = '';
            const sys = stateObj.rttSystem;

            // --- Click-to-edit field builder helpers ---
            const _da = (field, sIdx, oIdx, satIdx) =>
                `data-rtt-field="${field}" data-rtt-sidx="${sIdx}" data-rtt-oidx="${oIdx}" data-rtt-satidx="${satIdx}"`;
            const _mc = (obj, field) =>
                (typeof isManual === 'function' && isManual(obj, field)) ? ' is-manual' : '';

            function _rttNum(obj, field, sIdx, oIdx, satIdx, min, max) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : 0;
                return `<input type="number" class="rtt-field-input${_mc(obj, field)}" ${_da(field, sIdx, oIdx, satIdx)} value="${val}" min="${min}" max="${max}">`;
            }
            function _rttText(obj, field, sIdx, oIdx, satIdx) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? String(obj[field]).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input${_mc(obj, field)}" ${_da(field, sIdx, oIdx, satIdx)} value="${val}">`;
            }
            function _rttArray(obj, field, sIdx, oIdx, satIdx) {
                const val = Array.isArray(obj[field]) ? obj[field].join(' ') : (obj[field] || '');
                return `<input type="text" class="rtt-field-input${_mc(obj, field)}" ${_da(field, sIdx, oIdx, satIdx)} value="${String(val).replace(/"/g, '&quot;')}">`;
            }
            function _rttSelect(obj, field, sIdx, oIdx, satIdx, opts) {
                const cur = (obj[field] !== undefined && obj[field] !== null) ? String(obj[field]) : '';
                let s = `<select class="rtt-field-select${_mc(obj, field)}" ${_da(field, sIdx, oIdx, satIdx)}>`;
                opts.forEach(o => { s += `<option value="${o}"${String(o) === cur ? ' selected' : ''}>${o}</option>`; });
                return s + `</select>`;
            }

            const _WC  = ['Acheronian','Arean','Arid','Asphodelian','Asteroid Belt','Chthonian',
                          'Hebean','Helian','JaniLithic','Jovian','Meltball','Oceanic',
                          'Panthalassic','Promethean','Rockball','Small Body','Snowball',
                          'Stygian','Tectonic','Telluric','Vesperian'];
            const _HAB = ['Uninhabited','Outpost','Colony','Homeworld'];
            const _CHM = ['None','Water','Ammonia','Methane','Sulfur','Chlorine'];
            const _RNG = ['None','Minor ring system','Complex ring system'];

            // Roman numeral helper for default world names (e.g. "Regina III")
            function toRoman(n) {
                const vals = [1000,900,500,400,100,90,50,40,10,9,5,4,1];
                const syms = ['M','CM','D','CD','C','XC','L','XL','X','IX','V','IV','I'];
                let r = '';
                for (let i = 0; i < vals.length; i++) {
                    while (n >= vals[i]) { r += syms[i]; n -= vals[i]; }
                }
                return r || String(n);
            }

            function renderRTTBody(body, isSatellite, sIdx, oIdx, satIdx) {
                const uwp = `${body.starport || 'X'}${toEHex(body.size)}${toEHex(body.atmosphere)}${toEHex(body.hydrosphere)}${toEHex(body.population)}${toEHex(body.government)}${toEHex(body.lawLevel)}-${body.tl || 0}`;
                const isMain = body.habitationType === 'Homeworld' || body.isMainworld;
                const summaryStyle = isMain ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';
                const uwpColor = isMain ? '#ffa500' : '#66fcf1';
                const baseType = body.type || body.worldClass || 'Body';
                const typeLabel = isMain ? `Mainworld (${baseType})` : baseType;
                const orbitLabel = isSatellite ? 'Satellite' : `Orbit ${body.orbitNumber || '?'}`;
                // Default name: "SystemName III" for planets, "SystemName III-a" for moons
                const defaultBodyName = isSatellite
                    ? `${sysName} ${toRoman(oIdx + 1)}-${String.fromCharCode(97 + Math.max(0, satIdx))}`
                    : `${sysName} ${toRoman(oIdx + 1)}`;

                let bHtml = `<details ${!isSatellite ? 'open' : ''}>`;

                // All bodies have an editable name input in the header.
                // Mainworld stays orange; non-mainworld uses the teal palette.
                // Blank = show the fallback (system name for mainworld, auto-generated default for others).
                if (isMain) {
                    const _mwNameCls = `rtt-field-input rtt-name-input rtt-name-mainworld${_mc(body, 'name')}`;
                    const _mwNameVal = (body.name || '').replace(/"/g, '&quot;');
                    const _mwNamePh  = (stateObj.name || defaultBodyName).replace(/"/g, '&quot;');
                    bHtml += `<summary ${summaryStyle}><input type="text" class="${_mwNameCls}" ${_da('name', sIdx, oIdx, satIdx)} value="${_mwNameVal}" placeholder="${_mwNamePh}" onclick="event.stopPropagation()" style="max-width: 160px;"> (${orbitLabel} · ${body.zone || '?'}) <span class="sys-title-info">${typeLabel} | <strong style="color: ${uwpColor}">${uwp}</strong></span></summary>`;
                } else {
                    const _uwpManual = typeof isManual === 'function' &&
                        ['starport','size','atmosphere','hydrosphere','population','government','lawLevel','tl'].some(f => isManual(body, f));
                    const _uwpCls = `rtt-field-input${_uwpManual ? ' is-manual' : ''}`;
                    const _nameCls = `rtt-field-input rtt-name-input${_mc(body, 'name')}`;
                    const _nameVal = (body.name || '').replace(/"/g, '&quot;');
                    const _namePh  = defaultBodyName.replace(/"/g, '&quot;');
                    bHtml += `<summary ${summaryStyle}><input type="text" class="${_nameCls}" ${_da('name', sIdx, oIdx, satIdx)} value="${_nameVal}" placeholder="${_namePh}" onclick="event.stopPropagation()" style="max-width: 160px;"> (${orbitLabel} · ${body.zone || '?'}) <span class="sys-title-info">${typeLabel} | <input type="text" class="${_uwpCls}" ${_da('uwp', sIdx, oIdx, satIdx)} value="${uwp.replace(/"/g, '&quot;')}" onclick="event.stopPropagation()" style="color: ${uwpColor}; max-width: 120px; font-weight: bold;"></span></summary>`;
                }

                bHtml += `<div class="system-node"><div class="system-stats">`;

                bHtml += `<span>Type: <strong>${body.type || '—'}</strong></span>`;
                bHtml += `<span>Class: ${_rttSelect(body, 'worldClass',     sIdx, oIdx, satIdx, _WC)}</span>`;
                bHtml += `<span>Chemistry: ${_rttSelect(body, 'chemistry',  sIdx, oIdx, satIdx, _CHM)}</span>`;
                bHtml += `<span>Biosphere: ${_rttNum(body, 'biosphere',     sIdx, oIdx, satIdx, 0, 15)}</span>`;
                bHtml += `<span>Rings: ${_rttSelect(body, 'rings',          sIdx, oIdx, satIdx, _RNG)}</span>`;
                bHtml += `<span>Habitation: ${_rttSelect(body, 'habitationType', sIdx, oIdx, satIdx, _HAB)}</span>`;
                bHtml += `<span>Desirability: ${_rttNum(body, 'desirability', sIdx, oIdx, satIdx, -10, 20)}</span>`;
                bHtml += `<span>Industry: ${_rttNum(body, 'industry',       sIdx, oIdx, satIdx, 0, 15)}</span>`;

                if (body.starport && body.habitationType !== 'Uninhabited') {
                    bHtml += `<span>Starport: <strong>${body.starport}</strong></span>`;
                }

                bHtml += `<span class="system-stats-full">Trade Codes: ${_rttArray(body, 'tradeCodes', sIdx, oIdx, satIdx)}</span>`;
                bHtml += `<span class="system-stats-full">Bases: ${_rttArray(body, 'bases', sIdx, oIdx, satIdx)}</span>`;

                if (isMain) {
                    const alleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                    bHtml += `<span>Allegiance: <strong>${alleg}</strong></span>`;
                    const clust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                    bHtml += `<span>Region: <strong>${clust}</strong></span>`;
                }
                if (body.canBeTerraformed) {
                    bHtml += `<span class="system-stats-full" style="color: #66fcf1; border-color: #45a29e;">Terraforming Potential: ${_rttNum(body, 'terraformPoints', sIdx, oIdx, satIdx, 0, 99)} pts</span>`;
                }

                bHtml += `</div>`;
                bHtml += buildBaseJourneyTimesUI(body.size);

                if (!isMain && body.size && body.size !== 0 && body.size !== 'Y' && body.type !== 'Gas Giant' && body.worldClass !== 'Jovian') {
                    const _rttAtm   = getEHex(body.atmosphere).toString(16);
                    const _rttHydro = getEHex(body.hydrosphere) * 10;
                    const _rttSize  = getEHex(body.size).toString(16);
                    const _rttTemp  = body.tempBand || '';
                    const _rttTempK = body.meanTempK ?? '';
                    const _rttName  = (body.name || defaultBodyName).replace(/"/g, '&quot;');
                    const _rttUwp   = uwp.replace(/"/g, '&quot;');
                    bHtml += `<button data-action="open-ph" data-ph-atm="${_rttAtm}" data-ph-hydro="${_rttHydro}" data-ph-temp="${_rttTemp}" data-ph-temp-k="${_rttTempK}" data-ph-name="${_rttName}" data-ph-size="${_rttSize}" data-ph-uwp="${_rttUwp}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                }

                if (body.satellites && body.satellites.length > 0) {
                    body.satellites.forEach((sat, satI) => {
                        bHtml += renderRTTBody(sat, true, sIdx, oIdx, satI);
                    });
                }

                bHtml += `</div></details>`;
                return bHtml;
            }

            const mwBase  = stateObj.rttData;
            const sysName = (mwBase && mwBase.name) ? mwBase.name : 'Unknown';
            const _sysAgeClass = `rtt-field-input${_mc(sys, 'age')}`;

            let html = `<div class="system-stats" style="grid-template-columns: 1fr;">
                <div style="text-align: center; color: #66fcf1; border-bottom: 1px dotted #45a29e; padding-bottom: 4px;">RTT: ${sysName} Profile</div>
                <span>Age: <input type="number" class="${_sysAgeClass}" data-rtt-field="age" data-rtt-level="system" value="${sys.age !== undefined ? parseFloat(sys.age).toFixed(1) : '1.0'}" min="0.1" max="14" step="0.1"> Gyr</span>
                <span>Total Stars: <strong>${sys.stars.length}</strong></span>
            </div>`;

            html += `<div class="system-tree">`;

            const _RTT_COMP_AU = { Tight: 0.05, Close: 0.5, Moderate: 5, Distant: 60 };
            const _RTT_ZONE_AU = { Epistellar: {base:0.10,step:0.10}, Inner: {base:0.50,step:0.70}, Outer: {base:5.00,step:8.00} };

            function renderRttStar(sIdx) {
                const star = sys.stars[sIdx];
                const isCompanion = sIdx > 0;
                const compAU = isCompanion ? (_RTT_COMP_AU[star.orbitType] ?? 5) : null;
                const starOrbitLabel = isCompanion ? ` (${star.orbitType || '?'} Orbit · ~${(compAU).toFixed(2)} AU)` : '';
                const _starClassCss  = `rtt-field-input${_mc(star, 'classification')}`;
                html += `<details open>`;
                html += `<summary>${star.role}${starOrbitLabel} — <input type="text" class="${_starClassCss}" data-rtt-field="classification" data-rtt-level="star" data-rtt-sidx="${sIdx}" value="${(star.classification || '').replace(/"/g, '&quot;')}" onclick="event.stopPropagation()"> <span class="sys-title-info">Star</span></summary>`;
                html += `<div class="system-node">`;

                // Compute synthetic AU for bodies, preserving original oIdx for data attrs
                const zoneCounts = {};
                const bodiesWithAU = (star.planetarySystem?.orbits || [])
                    .map((body, oIdx) => {
                        const zone = body.zone || 'Inner';
                        const zIdx = zoneCounts[zone] = (zoneCounts[zone] || 0);
                        zoneCounts[zone]++;
                        const zDef = _RTT_ZONE_AU[zone] || _RTT_ZONE_AU.Inner;
                        return { body, oIdx, sortAU: zDef.base + zIdx * zDef.step };
                    });

                // Interleave bodies and sub-companion stars, sorted by AU
                const merged = [
                    ...bodiesWithAU.map(e => ({ kind: 'body', ...e })),
                    ...sys.stars
                        .map((s, i) => ({ kind: 'star', i, sortAU: _RTT_COMP_AU[s.orbitType] ?? 5 }))
                        .filter(e => e.i > 0 && (sys.stars[e.i].parentStarIdx ?? 0) === sIdx),
                ].sort((a, b) => a.sortAU - b.sortAU);

                merged.forEach(entry => {
                    if (entry.kind === 'star') { renderRttStar(entry.i); return; }
                    html += renderRTTBody(entry.body, false, sIdx, entry.oIdx, -1);
                });

                html += `</div></details>`;
            }

            renderRttStar(0);

            html += `</div>`;
            root.innerHTML = html;
        }
    }

    // AoW Bottom-Up System Tree
    if (stateObj.aowSystem) {
        document.getElementById('acc-btn-aow-system').style.display = 'flex';
        const root = document.getElementById('editor-aow-system-root');
        if (root) {
            root.innerHTML = '';
            const sys = stateObj.aowSystem;

            function _aowC(k) {
                return (k && !isNaN(k)) ? `${(k - 273).toFixed(0)}°C` : '—';
            }
            const _aowMc = (obj, field) =>
                (typeof isManual === 'function' && isManual(obj, field)) ? ' is-manual' : '';
            function _aowText(obj, field, widx) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? String(obj[field]).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input rtt-name-input${_aowMc(obj, field)}" data-aow-field="${field}" data-aow-widx="${widx}" value="${val}">`;
            }
            function _aowMoonText(m, field, widx, midx) {
                const val = (m[field] !== undefined && m[field] !== null) ? String(m[field]).replace(/"/g, '&quot;') : '';
                return `<input type="text" class="rtt-field-input rtt-name-input${_aowMc(m, field)}" data-aow-field="${field}" data-aow-widx="${widx}" data-aow-midx="${midx}" value="${val}">`;
            }
            function _aowUwp(obj, field, widx, midx) {
                const val = (obj[field] !== undefined && obj[field] !== null) ? String(obj[field]).replace(/"/g, '&quot;') : '';
                const midxAttr = midx >= 0 ? ` data-aow-midx="${midx}"` : '';
                return `<input type="text" class="rtt-field-input${_aowMc(obj, field)}" data-aow-field="${field}" data-aow-widx="${widx}"${midxAttr} value="${val}" style="max-width:160px;font-family:monospace;">`;
            }
            function _aowNum(obj, field, widx, min, max, decimals = 2) {
                const raw = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : '';
                const val = (raw !== '' && isFinite(raw)) ? Number(parseFloat(raw).toFixed(decimals)) : raw;
                return `<input type="number" class="rtt-field-input${_aowMc(obj, field)}" data-aow-field="${field}" data-aow-widx="${widx}" value="${val}" min="${min}" max="${max}" step="any">`;
            }
            function _aowTempC(obj, field, widx) {
                const rawK = (obj[field] !== undefined && obj[field] !== null) ? obj[field] : 273;
                return `<input type="number" class="rtt-field-input${_aowMc(obj, field)}" data-aow-field="${field}" data-aow-widx="${widx}" data-aow-iskelvin="1" value="${(rawK - 273).toFixed(0)}" step="1">`;
            }
            function _aowMoonNum(m, field, widx, midx, min, max, decimals = 2) {
                const raw = (m[field] !== undefined && m[field] !== null) ? m[field] : '';
                const val = (raw !== '' && isFinite(raw)) ? Number(parseFloat(raw).toFixed(decimals)) : raw;
                return `<input type="number" class="rtt-field-input${_aowMc(m, field)}" data-aow-field="${field}" data-aow-widx="${widx}" data-aow-midx="${midx}" value="${val}" min="${min}" max="${max}" step="any">`;
            }
            function _aowMoonTempC(m, field, widx, midx) {
                const rawK = (m[field] !== undefined && m[field] !== null) ? m[field] : 273;
                return `<input type="number" class="rtt-field-input${_aowMc(m, field)}" data-aow-field="${field}" data-aow-widx="${widx}" data-aow-midx="${midx}" data-aow-iskelvin="1" value="${(rawK - 273).toFixed(0)}" step="1">`;
            }

            let html = `<div class="system-stats" style="grid-template-columns: 1fr;">`;
            html += `<div style="text-align: center; color: #66fcf1; border-bottom: 1px dotted #45a29e; padding-bottom: 4px;">AoW System Overview</div>`;
            if (sys.hierarchy)                     html += `<span>Hierarchy: <strong>${sys.hierarchy}</strong></span>`;
            if (sys.systemAge !== undefined)        html += `<span>Age: <strong>${(sys.systemAge).toFixed(2)} Gyr</strong></span>`;
            if (sys.systemMetallicity !== undefined) html += `<span>Metallicity: <strong>${sys.systemMetallicity.toFixed(2)} [Fe/H]</strong></span>`;
            html += `</div>`;

            html += `<div class="system-tree">`;

            const _aowSortedOrbits = [...(sys.orbits || [])].sort((a, b) => (a.R || 0) - (b.R || 0));
            const _aowCompAU = (i) => i > 0 && _aowSortedOrbits[i - 1] ? _aowSortedOrbits[i - 1].R : null;

            function renderAowStar(sIdx) {
                const star = (sys.stars || [])[sIdx];
                const isCompanion = sIdx > 0;
                const starLabel = star.spectralClassification || star.name || `Star ${sIdx + 1}`;
                html += `<details open>`;
                html += `<summary>${star.role || 'Star'} — ${starLabel} <span class="sys-title-info">Star</span></summary>`;
                html += `<div class="system-node"><div class="system-stats">`;
                if (star.mass       !== undefined) html += `<span>Mass (M☉): <strong>${star.mass.toFixed(3)}</strong></span>`;
                if (star.lum        !== undefined) html += `<span>Lum (L☉): <strong>${star.lum.toFixed(4)}</strong></span>`;
                if (star.initialLum !== undefined) html += `<span>Init Lum (L☉): <strong>${star.initialLum.toFixed(4)}</strong></span>`;
                if (isCompanion) {
                    const compAU = _aowCompAU(sIdx);
                    if (compAU != null) html += `<span>Distance: <strong>${compAU.toFixed(3)} AU</strong></span>`;
                }
                html += `</div>`;

                // Interleave worlds and sub-companion stars, sorted by AU
                const merged = [
                    ...(sys.worlds || [])
                        .map(w => ({ kind: 'world', w, sortAU: w.orbitId ?? 0 }))
                        .filter(e => e.w.parentStarIdx === sIdx),
                    ...(sys.stars || [])
                        .map((s, i) => ({ kind: 'star', i, sortAU: _aowCompAU(i) ?? Infinity }))
                        .filter(e => e.i > 0 && ((sys.stars[e.i].parentStarIdx ?? 0) === sIdx)),
                ].sort((a, b) => a.sortAU - b.sortAU);

                merged.forEach(entry => {
                    if (entry.kind === 'star') { renderAowStar(entry.i); return; }
                    const w = entry.w;

                    const isMain      = w.type === 'Mainworld' || !!w.isMainworld;
                    const labelColor  = isMain ? '#ffa500' : '#66fcf1';
                    const sumStyle    = isMain ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';
                    const wName  = w.name || w.label || `Body at ${(w.orbitId || 0).toFixed(2)} AU`;
                    const widx   = sys.worlds.indexOf(w);
                    const wAtm   = (w.atmosphereCode || (w.atmCode  !== undefined ? w.atmCode.toString(16)  : '?')).toUpperCase();
                    const wSize  = (w.sizeCode       || (w.size     !== undefined ? w.size.toString(16)     : '?')).toUpperCase();
                    const wHydro = w.hydroCode !== undefined ? w.hydroCode : '?';
                    const wUwp   = w.uwp || w.uwpSecondary || '';
                    const wNameDisplay = isMain
                        ? `<span style="color: ${labelColor};">${wName}</span>`
                        : _aowText(w, 'name', widx);

                    html += `<details open>`;
                    html += `<summary ${sumStyle}>${(w.orbitId || 0).toFixed(2)} AU — ${wNameDisplay} <span class="sys-title-info">${w.type}</span></summary>`;
                    html += `<div class="system-node"><div class="system-stats">`;

                    if (w.worldClass && w.type !== 'Gas Giant' && w.type !== 'Planetoid Belt') {
                        html += `<span style="grid-column:1/-1;color:#a0c8d0;font-style:italic;">${w.worldClass}</span>`;
                    }
                    if (w.type !== 'Planetoid Belt') {
                        html += `<span>Size: <strong>${wSize}</strong></span>`;
                        html += `<span>Atm: <strong>${wAtm}</strong></span>`;
                        html += `<span>Hydro: <strong>${wHydro}</strong></span>`;
                    }
                    if (w.avgSurfaceTemp !== undefined) html += `<span>Temp (°C): ${_aowTempC(w, 'avgSurfaceTemp', widx)}</span>`;
                    if (w.atmPressure !== undefined && w.type !== 'Gas Giant') html += `<span>Pressure (bar): ${_aowNum(w, 'atmPressure', widx, 0, 1000, 3)}</span>`;
                    if (w.waterCoverage !== undefined) html += `<span>Water Cover (%): ${_aowNum(w, 'waterCoverage', widx, 0, 100, 1)}</span>`;
                    if (w.habitability  !== undefined) html += `<span>Habitability: ${_aowNum(w, 'habitability', widx, -20, 20, 0)}</span>`;
                    if (w.type !== 'Gas Giant' && w.type !== 'Planetoid Belt' && w.radius !== undefined) {
                        html += `<span>Radius (km): ${_aowNum(w, 'radius', widx, 0, 100000, 0)}</span>`;
                    }
                    if (w.gravity != null && w.type !== 'Gas Giant' && w.type !== 'Planetoid Belt') {
                        html += `<span>Gravity (G): ${_aowNum(w, 'gravity', widx, 0, 100, 2)}</span>`;
                    }
                    html += `</div>`;
                    if (isMain) {
                        if (wUwp && wUwp !== '-') {
                            html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: <strong style="color: ${labelColor};">${wUwp}</strong> <em style="color: #a0a8b0; font-size: 0.75em;">(edit via UWP panel)</em></div>`;
                        }
                    } else if (w.type !== 'Gas Giant' && w.type !== 'Planetoid Belt') {
                        html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: ${_aowUwp(w, 'uwpSecondary', widx, -1)}</div>`;
                    }
                    if (isMain) {
                        const mwD   = stateObj.mgt2eData;
                        if (mwD && mwD.travelZone && mwD.travelZone !== 'Green') {
                            const zc = mwD.travelZone === 'Red' ? '#ff0000' : '#ffcc00';
                            html += `<div class="system-stats-full" style="color: ${zc}; border-color: ${zc};">Caution: ${mwD.travelZone} Zone</div>`;
                        }
                        const alleg = (stateObj.allegiance && stateObj.allegiance.trim()) || '----';
                        html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Allegiance: <strong style="color: #66fcf1">${alleg}</strong></div>`;
                        const clust = (stateObj.cluster && stateObj.cluster.trim()) || '----';
                        html += `<div style="margin-bottom: 6px; font-size: 0.9em; color: #a0a8b0;">Region: <strong style="color: #66fcf1">${clust}</strong></div>`;
                    }

                    if (w.type !== 'Gas Giant' && w.type !== 'Planetoid Belt' && w.size && w.size !== 0) {
                        if (isMain) {
                            html += `<button data-action="open-mainworld-ph" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                        } else {
                            const _pa  = wAtm.toLowerCase();
                            const _ph  = w.waterCoverage ?? (w.hydroCode !== undefined ? w.hydroCode * 10 : 0);
                            const _pk  = w.avgSurfaceTemp ?? 0;
                            const _pn  = (w.name || w.label || '').replace(/"/g, '&quot;');
                            const _ps  = wSize.toLowerCase();
                            const _pu  = (w.uwpSecondary || '').replace(/"/g, '&quot;');
                            html += `<button data-action="open-ph" data-ph-atm="${_pa}" data-ph-hydro="${_ph}" data-ph-temp="" data-ph-temp-k="${_pk}" data-ph-name="${_pn}" data-ph-size="${_ps}" data-ph-uwp="${_pu}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                        }
                    }

                    // Moons
                    (w.moons || []).forEach((m, mIdx) => {
                        const mIsMain  = m.type === 'Mainworld' || !!m.isMainworld;
                        const mColor   = mIsMain ? '#ffa500' : '#66fcf1';
                        const mStyle   = mIsMain ? 'style="background-color: rgba(255, 165, 0, 0.1); border-color: #ffa500;"' : '';
                        const mName    = m.name || m.label || `Moon ${mIdx + 1}`;
                        const mAtm    = (m.atmosphereCode || (m.atmCode !== undefined ? m.atmCode.toString(16) : '?')).toUpperCase();
                        const mSize   = (m.sizeCode       || (m.size    !== undefined ? m.size.toString(16)   : '?')).toUpperCase();
                        const mHydro  = m.hydroCode !== undefined ? m.hydroCode : '?';
                        const mNameDisplay = mIsMain
                            ? `<span style="color: ${mColor};">${mName}</span>`
                            : _aowMoonText(m, 'name', widx, mIdx);
                        html += `<details>`;
                        html += `<summary ${mStyle}>Moon ${mIdx + 1} — ${mNameDisplay} <span class="sys-title-info">Size ${mSize}</span></summary>`;
                        html += `<div class="system-node"><div class="system-stats">`;
                        if (m.worldClass) {
                            html += `<span style="grid-column:1/-1;color:#a0c8d0;font-style:italic;">${m.worldClass}</span>`;
                        }
                        html += `<span>Size: <strong>${mSize}</strong></span>`;
                        html += `<span>Atm: <strong>${mAtm}</strong></span>`;
                        html += `<span>Hydro: <strong>${mHydro}</strong></span>`;
                        if (m.avgSurfaceTemp !== undefined) html += `<span>Temp (°C): ${_aowMoonTempC(m, 'avgSurfaceTemp', widx, mIdx)}</span>`;
                        if (m.habitability   !== undefined) html += `<span>Habitability: ${_aowMoonNum(m, 'habitability', widx, mIdx, -20, 20, 0)}</span>`;
                        if (m.gravity != null) html += `<span>Gravity (G): ${_aowMoonNum(m, 'gravity', widx, mIdx, 0, 100, 2)}</span>`;
                        html += `</div>`;
                        if (mIsMain) {
                            const mUwp = m.uwp || m.uwpSecondary || '';
                            if (mUwp && mUwp !== '-') {
                                html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: <strong style="color: ${mColor};">${mUwp}</strong> <em style="color: #a0a8b0; font-size: 0.75em;">(edit via UWP panel)</em></div>`;
                            }
                        } else {
                            html += `<div style="margin-bottom: 6px; font-family: monospace; font-size: 1.1em;">UWP: ${_aowUwp(m, 'uwpSecondary', widx, mIdx)}</div>`;
                        }
                        if (!mIsMain && m.size && m.size !== 0) {
                            const _mpa = mAtm.toLowerCase();
                            const _mph = m.waterCoverage ?? (m.hydroCode !== undefined ? m.hydroCode * 10 : 0);
                            const _mpk = m.avgSurfaceTemp ?? 0;
                            const _mpn = mName.replace(/"/g, '&quot;');
                            const _mps = mSize.toLowerCase();
                            const _mpu = (m.uwpSecondary || '').replace(/"/g, '&quot;');
                            html += `<button data-action="open-ph" data-ph-atm="${_mpa}" data-ph-hydro="${_mph}" data-ph-temp="" data-ph-temp-k="${_mpk}" data-ph-name="${_mpn}" data-ph-size="${_mps}" data-ph-uwp="${_mpu}" style="margin-top:6px;width:100%;padding:4px 8px;background:transparent;border:1px solid #45a29e88;color:#66fcf1;cursor:pointer;font-family:'Share Tech Mono','Courier New',monospace;font-size:10px;letter-spacing:0.06em;border-radius:3px;">◎ &nbsp;VIEW WORLD IMAGE</button>`;
                        }
                        html += `</div></details>`;
                    });

                    html += `</div></details>`;
                });

                html += `</div></details>`;
            }

            renderAowStar(0);

            html += `</div>`;
            root.innerHTML = html;
        }
    }
}

// Global handler for T5 Travel Zone manual overrides
window.handleT5ZoneChange = function (el) {
    if (!editingHexId) return;
    const stateObj = hexStates.get(editingHexId);
    if (!stateObj || !stateObj.t5Data) return;

    const newZone = el.value;
    stateObj.t5Data.travelZone = newZone;

    let codes = stateObj.t5Data.tradeCodes || [];
    codes = codes.filter(c => !['Fo', 'Da', 'Pz'].includes(c));

    if (newZone === 'Red') {
        if (!codes.includes('Fo')) codes.push('Fo');
    } else if (newZone === 'Amber') {
        const pop = stateObj.t5Data.pop;
        if (pop <= 6) {
            if (!codes.includes('Da')) codes.push('Da');
        } else {
            if (!codes.includes('Pz')) codes.push('Pz');
        }
    }
    stateObj.t5Data.tradeCodes = codes;

    const mainSelect = document.getElementById('edit-travel-zone');
    if (mainSelect) mainSelect.value = newZone;

    const tcInput = document.getElementById('edit-trade-codes');
    if (tcInput) tcInput.value = codes.join(' ');
    if (_tradeCodeBase) _tradeCodeBase.codes = _tradeCodeFields().codes;   // the zone's own code, not a check of the rest

    populateEditorAccordions(stateObj);
    requestAnimationFrame(draw);
};

// =============================================================================
// WORLD IMAGE PANEL
// =============================================================================

// ── Places on the world image and the World Map (v0.20.0 WP12) ───────────────
// View-only markers drawn ON TOP of a finished canvas by this panel, never
// inside PlanetRenderer: export_core.renderWorldImage shares the renderer, so
// the exports stay place-free by construction (spec §8). Download Map saves
// the canvas, so it saves what is on screen, places included (Sean,
// 2026-11-29). Places are keyed (hexId, body name) exactly as the regional
// panel keys them: TerrainPanel.open() files them under worldData.name.
//
// `layout()` gives the image area inside the canvas: { proj, x, y, w, h }.
// Returns { row, refresh } — `row` holds the Show places / Show GM-only places
// toggles and note (hidden when the body has no places); call refresh(true)
// after every render to take a clean copy, refresh(false) to redraw the
// markers over that copy.
function _worldPlacesLayer(panel, canvas, hexId, bodyName, layout) {
    const row = document.createElement('div');
    Object.assign(row.style, {
        display: 'none', gap: '14px', alignItems: 'center', marginTop: '8px',
        color: '#8ab8b5', fontSize: '11px',
    });
    const showLabel = document.createElement('label');
    Object.assign(showLabel.style, { display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' });
    // Show places: on every time the panel opens and never saved; unticking
    // hides all markers on screen and in Download Map.
    const showBox = document.createElement('input');
    showBox.type = 'checkbox';
    showBox.checked = true;
    showLabel.append(showBox, document.createTextNode('Show places'));

    const gmLabel = document.createElement('label');
    Object.assign(gmLabel.style, { display: 'none', alignItems: 'center', gap: '5px', cursor: 'pointer' });
    // Show GM-only places: off every time the panel opens and never saved,
    // so a map handed to players is safe unless it was just turned on.
    const gmBox = document.createElement('input');
    gmBox.type = 'checkbox';
    gmBox.checked = false;
    gmLabel.append(gmBox, document.createTextNode('Show GM-only places'));
    const note = document.createElement('span');
    row.append(showLabel, gmLabel, note);

    let clean = null;
    const glyph = icon => (icon || '●') + '︎';
    const ICON_FONT  = '15px "Segoe UI Symbol", "Noto Sans Symbols 2", "Noto Sans Symbols", "DejaVu Sans", sans-serif';
    const LABEL_FONT = '11px "Share Tech Mono", "Courier New", monospace';

    function refresh(fresh) {
        if (!canvas.width || !canvas.height) return;
        const g = canvas.getContext('2d');
        if (fresh || !clean || clean.width !== canvas.width || clean.height !== canvas.height) {
            clean = document.createElement('canvas');
            clean.width = canvas.width; clean.height = canvas.height;
            clean.getContext('2d').drawImage(canvas, 0, 0);
        } else {
            g.clearRect(0, 0, canvas.width, canvas.height);
            g.drawImage(clean, 0, 0);
        }
        const all = (window.WorldPlaces && hexId) ? WorldPlaces.list(hexId, bodyName) : [];
        const gmCount = all.filter(p => p.gmOnly).length;
        const showPlaces = showBox.checked;
        const shown = showPlaces ? (gmBox.checked ? all : all.filter(p => !p.gmOnly)) : [];
        const L = layout();
        let offMap = 0;
        // At 0.45°/px several places often share a few pixels, and their names
        // would print on top of each other. Every icon is drawn; a name that
        // would overlap one already drawn is left off. Capitals go first.
        const taken = [];
        const order = shown.slice().sort((a, b) => (b.capital ? 1 : 0) - (a.capital ? 1 : 0));

        g.save();
        g.beginPath(); g.rect(L.x, L.y, L.w, L.h); g.clip();
        g.textBaseline = 'middle'; g.lineJoin = 'round';
        for (const p of order) {
            const pt = PlanetRenderer.projectPoint(L.proj, +p.lat, +p.lon, L.w, L.h);
            if (!pt) { offMap++; continue; }
            // Pixel centre: the renderers index a pixel by its left/top edge.
            const x = L.x + pt.x + 0.5, y = L.y + pt.y + 0.5;
            const cat = WorldPlaces.categoryOf(p.cat);
            if (p.capital) {
                g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2);
                g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 4; g.stroke();
                g.strokeStyle = cat.color; g.lineWidth = 1.5; g.stroke();
            }
            // The image under a marker is always terrain, so the halo is dark
            // whatever White Background says (as on the locator).
            g.font = ICON_FONT; g.textAlign = 'center';
            g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = 3.5;
            g.strokeText(glyph(cat.icon), x, y);
            g.fillStyle = cat.color;
            g.fillText(glyph(cat.icon), x, y);
            const label = (p.name && String(p.name).trim()) || cat.label;
            g.font = LABEL_FONT; g.lineWidth = 3;
            g.strokeStyle = 'rgba(0,0,0,0.85)';
            // A name that would run off the image's right edge goes on the left.
            const tw = g.measureText(label).width;
            const left = x + 12 + tw > L.x + L.w - 2;
            g.textAlign = left ? 'right' : 'left';
            const tx = left ? x - 12 : x + 12;
            const box = { x0: left ? tx - tw : tx, x1: left ? tx : tx + tw, y0: y - 7, y1: y + 7 };
            if (taken.some(t => box.x0 < t.x1 && box.x1 > t.x0 && box.y0 < t.y1 && box.y1 > t.y0)) continue;
            taken.push(box);
            g.strokeText(label, tx, y);
            g.fillStyle = '#f0f4f4';
            g.fillText(label, tx, y);
        }
        g.restore();

        row.style.display = all.length ? 'flex' : 'none';
        gmLabel.style.display = gmCount ? 'flex' : 'none';
        gmBox.disabled = !showPlaces;
        gmLabel.style.opacity = showPlaces ? '' : '0.45';
        gmLabel.style.cursor = showPlaces ? 'pointer' : 'default';
        const bits = [];
        if (showPlaces) {
            if (gmCount && !gmBox.checked) bits.push(gmCount + ' GM-only ' + (gmCount === 1 ? 'place' : 'places') + ' hidden');
            if (offMap) bits.push(offMap + ' ' + (offMap === 1 ? 'place' : 'places') + ' outside this projection');
        }
        note.textContent = bits.join(' · ');
    }

    showBox.addEventListener('change', () => refresh(false));
    gmBox.addEventListener('change', () => refresh(false));
    // The regional map opens over this panel and can add, move or delete
    // places. Redraw whenever something on top of it closes.
    const obs = new MutationObserver(muts => {
        if (!panel.isConnected) { obs.disconnect(); return; }
        if (muts.some(m => m.removedNodes.length)) refresh(false);
    });
    obs.observe(document.body, { childList: true });

    return { row, refresh };
}

// `seedFallback` is a positional suffix used only when the body has no name;
// see PlanetRenderer.imageSeed for why the seed is name-based.
function openBodyImagePanel(worldData, label, seedFallback) {
    const _seed = PlanetRenderer.imageSeed(editingHexId, worldData, seedFallback);

    const existing = document.getElementById('world-image-panel');
    if (existing) existing.remove();

    const panel = document.createElement('div');
    panel.id = 'world-image-panel';
    Object.assign(panel.style, {
        position: 'fixed', inset: '0', zIndex: '9500',
        background: 'rgba(0,0,0,0.88)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        fontFamily: '"Share Tech Mono","Courier New",monospace',
    });

    const title = document.createElement('div');
    title.textContent = label;
    Object.assign(title.style, {
        color: '#66fcf1', fontSize: '13px',
        marginBottom: '12px', letterSpacing: '0.05em',
    });

    const canvas = document.createElement('canvas');
    canvas.height = 280;
    canvas.width  = 580;
    Object.assign(canvas.style, {
        border: '1px solid #45a29e55',
        background: window.printMode ? '#ffffff' : '#000011',
        display: 'block',
    });

    const _bodyName = window.TerrainEdits ? TerrainEdits.bodyNameOf(worldData) : (worldData.name || 'Unnamed');
    if (window.TerrainEdits) worldData.terrainEdits = TerrainEdits.load(editingHexId, _bodyName);

    const openMapBtn = document.createElement('button');
    openMapBtn.textContent = 'Open Map';
    Object.assign(openMapBtn.style, {
        marginTop: '14px', padding: '6px 24px',
        background: 'transparent', border: '1px solid #45a29e',
        color: '#66fcf1', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '12px',
    });
    openMapBtn.addEventListener('click', () => {
        panel.remove();
        openFlatMapPanel(worldData, _seed, label, editingHexId, _bodyName);
    });

    const btnRow = document.createElement('div');
    Object.assign(btnRow.style, { display: 'flex', gap: '10px' });
    btnRow.appendChild(openMapBtn);

    if (window.WorldHexEditor && window.TerrainEdits) {
        const editGridBtn = document.createElement('button');
        editGridBtn.id = 'btn-edit-t5-grid';
        editGridBtn.textContent = 'Edit Terrain (T5 Grid)';
        Object.assign(editGridBtn.style, {
            marginTop: '14px', padding: '6px 18px',
            background: 'transparent', border: '1px solid #45a29e',
            color: '#66fcf1', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '12px',
        });
        editGridBtn.addEventListener('click', () => {
            WorldHexEditor.open({
                hexId: editingHexId,
                bodyName: _bodyName,
                worldData,
                seed: _seed,
                titleText: label,
                onApply: () => {
                    worldData.terrainEdits = TerrainEdits.load(editingHexId, _bodyName);
                    PlanetRenderer.renderPlanetHemispheres(canvas, worldData, _seed);
                    places.refresh(true);
                },
            });
        });
        btnRow.appendChild(editGridBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'Close';
    Object.assign(closeBtn.style, {
        marginTop: '14px', padding: '6px 24px',
        background: 'transparent', border: '1px solid #45a29e',
        color: '#66fcf1', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '12px',
    });
    closeBtn.addEventListener('click', () => panel.remove());
    panel.addEventListener('click', e => { if (e.target === panel) panel.remove(); });
    btnRow.appendChild(closeBtn);

    const places = _worldPlacesLayer(panel, canvas, editingHexId, worldData.name,
        () => ({ proj: 'globe', x: 0, y: 0, w: canvas.width, h: canvas.height }));

    panel.append(title, canvas, places.row, btnRow);
    document.body.appendChild(panel);

    PlanetRenderer.renderPlanetHemispheres(canvas, worldData, _seed);
    places.refresh(true);
}

function openWorldImagePanel() {
    if (!editingHexId) return;
    const stateObj = hexStates.get(editingHexId);
    if (!stateObj) return;

    // Prefer the richest available data source for temperature and trade codes.
    const src = stateObj.mgt2eData || stateObj.t5Data || stateObj.rttData || stateObj.ctData;
    if (!src) return;

    // CT stores Kelvin as `temperature` (ct_physical_library.js). Scoped to
    // ctData so no other engine's `temperature` field is read as Kelvin.
    // Sean ruled 2026-09-23: without it this was the ONLY view drawing a CT
    // world temperature-blind - the body-row button, the system sheet and the
    // exporters all use it, so the same mainworld looked different here.
    const _ctK = (src === stateObj.ctData && typeof src.temperature === 'number') ? src.temperature : 0;
    const _tempK = src.meanTempK || src.avgSurfaceTemp || _ctK || 0;
    const worldData = {
        name:          src.name      || '',
        atmosphere:    src.atmCode   ?? src.atm   ?? 0,
        hydrographics: src.hydroCode ?? src.hydro ?? 0,
        // MgT2E: from Kelvin when there is a temperature, as ExportCore.rendererData does; its
        // tempBand is the orbital zone and set different ice caps (Sean, 2026-12-12).
        temperature:   (src === stateObj.mgt2eData && _tempK > 0) ? PlanetRenderer.tempBandFromKelvin(_tempK)
                     : (src.tempBand  || (_tempK ? PlanetRenderer.tempBandFromKelvin(_tempK) : '')),
        temperatureK:  _tempK,
        size:          src.size      ?? 0,
        uwp:           src.uwp       || '',
        // A T5 mainworld's codes live on t5Data; its climate code stands in
        // for the temperature T5 does not record (v0.18.2, Tectonic only).
        tradeCodes:    src.tradeCodes || [],
        // An MgT2E star-locked mainworld's twilight band (v0.21.0, field version 4).
        tzBand:        (src === stateObj.mgt2eData && window.MgT2EMath && MgT2EMath.twilightBand)
            ? MgT2EMath.twilightBand(src, ((stateObj.mgtSystem && stateObj.mgtSystem.stars) || [])[src.parentStarIdx ?? 0]
                                         || ((stateObj.mgtSystem && stateObj.mgtSystem.stars) || [])[0]) : null,
    };

    const worldName = worldData.name || editingHexId;

    // Seed from the MAINWORLD BODY's own name, not src.name — they are not
    // always the same string. RTT names the body "West Odessa VI" while
    // rttData.name holds the bare system name "West Odessa" (0 of 19 fixture
    // systems agreed), so seeding off src.name left every RTT mainworld image
    // mismatched against its export. The exporter seeds from the normalized
    // body, so reading the same object is what guarantees they agree.
    let _seedBody = worldData;
    try {
        const _norm = SystemViewer.normalizeSystem(stateObj);
        const _mw   = _norm && (_norm.worlds || []).find(w => w.type === 'Mainworld');
        if (_mw && _mw.name) _seedBody = _mw;
    } catch (e) { /* fall back to src.name below */ }
    const _seed = PlanetRenderer.imageSeed(editingHexId, _seedBody);

    const existing = document.getElementById('world-image-panel');
    if (existing) existing.remove();

    const panel = document.createElement('div');
    panel.id = 'world-image-panel';
    Object.assign(panel.style, {
        position: 'fixed', inset: '0', zIndex: '9500',
        background: 'rgba(0,0,0,0.88)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        fontFamily: '"Share Tech Mono","Courier New",monospace',
    });

    const title = document.createElement('div');
    title.textContent = worldName + '  ·  ' + editingHexId;
    Object.assign(title.style, {
        color: '#66fcf1', fontSize: '13px',
        marginBottom: '12px', letterSpacing: '0.05em',
    });

    const canvas = document.createElement('canvas');
    canvas.height = 280;
    canvas.width  = 580;
    Object.assign(canvas.style, {
        border: '1px solid #45a29e55',
        background: window.printMode ? '#ffffff' : '#000011',
        display: 'block',
    });

    const _bodyName = window.TerrainEdits ? TerrainEdits.bodyNameOf(_seedBody) : (worldData.name || 'Unnamed');
    if (window.TerrainEdits) worldData.terrainEdits = TerrainEdits.load(editingHexId, _bodyName);

    const openMapBtn = document.createElement('button');
    openMapBtn.textContent = 'Open Map';
    Object.assign(openMapBtn.style, {
        marginTop: '14px', padding: '6px 24px',
        background: 'transparent', border: '1px solid #45a29e',
        color: '#66fcf1', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '12px',
    });
    openMapBtn.addEventListener('click', () => {
        panel.remove();
        openFlatMapPanel(worldData, _seed, worldName + '  ·  ' + editingHexId, editingHexId, _bodyName);
    });

    const btnRow = document.createElement('div');
    Object.assign(btnRow.style, { display: 'flex', gap: '10px' });
    btnRow.appendChild(openMapBtn);

    if (window.WorldHexEditor && window.TerrainEdits) {
        const editGridBtn = document.createElement('button');
        editGridBtn.id = 'btn-edit-t5-grid';
        editGridBtn.textContent = 'Edit Terrain (T5 Grid)';
        Object.assign(editGridBtn.style, {
            marginTop: '14px', padding: '6px 18px',
            background: 'transparent', border: '1px solid #45a29e',
            color: '#66fcf1', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: '12px',
        });
        editGridBtn.addEventListener('click', () => {
            WorldHexEditor.open({
                hexId: editingHexId,
                bodyName: _bodyName,
                worldData,
                seed: _seed,
                titleText: worldName + '  ·  ' + editingHexId,
                onApply: () => {
                    worldData.terrainEdits = TerrainEdits.load(editingHexId, _bodyName);
                    PlanetRenderer.renderPlanetHemispheres(canvas, worldData, _seed);
                    places.refresh(true);
                },
            });
        });
        btnRow.appendChild(editGridBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'Close';
    Object.assign(closeBtn.style, {
        marginTop: '14px', padding: '6px 24px',
        background: 'transparent', border: '1px solid #45a29e',
        color: '#66fcf1', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '12px',
    });
    closeBtn.addEventListener('click', () => panel.remove());
    panel.addEventListener('click', e => { if (e.target === panel) panel.remove(); });
    btnRow.appendChild(closeBtn);

    const places = _worldPlacesLayer(panel, canvas, editingHexId, worldData.name,
        () => ({ proj: 'globe', x: 0, y: 0, w: canvas.width, h: canvas.height }));

    panel.append(title, canvas, places.row, btnRow);
    document.body.appendChild(panel);

    PlanetRenderer.renderPlanetHemispheres(canvas, worldData, _seed);
    places.refresh(true);
}

// `seed` is a fully-built PlanetRenderer.imageSeed value, NOT a bare hex id —
// both callers compute it so the flat map matches the globe it opened from.
// `hexLabel` is the bare hex id, kept separate because it is printed in the
// map header where a seed string would be meaningless.
function openFlatMapPanel(worldData, seed, titleText, hexLabel, bodyName) {
    const _bodyName = bodyName || (window.TerrainEdits ? TerrainEdits.bodyNameOf(worldData) : (worldData.name || 'Unnamed'));
    if (window.TerrainEdits && hexLabel) {
        worldData.terrainEdits = TerrainEdits.load(hexLabel, _bodyName);
    }
    const existing = document.getElementById('world-image-panel');
    if (existing) existing.remove();

    const panel = document.createElement('div');
    panel.id = 'world-image-panel';
    Object.assign(panel.style, {
        position: 'fixed', inset: '0', zIndex: '9500',
        background: 'rgba(0,0,0,0.88)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        fontFamily: '"Share Tech Mono","Courier New",monospace',
    });

    const title = document.createElement('div');
    title.textContent = titleText + '  —  World Map';
    Object.assign(title.style, {
        color: '#66fcf1', fontSize: '13px',
        marginBottom: '12px', letterSpacing: '0.05em',
    });

    const canvas = document.createElement('canvas');
    canvas.width  = 800;
    canvas.height = 400;
    Object.assign(canvas.style, {
        border: '1px solid #45a29e55',
        background: window.printMode ? '#ffffff' : '#000011',
        display: 'block', maxWidth: '90vw',
    });

    // ── Projection selector ───────────────────────────────────────────────────
    let currentProjection = 'sinusoidal';
    const projections = [
        { key: 'sinusoidal', label: 'Sinusoidal' },
        { key: 'mercator',   label: 'Mercator'   },
        { key: 'mollweide',  label: 'Mollweide'  },
        { key: 'diamond',    label: 'Diamond'    },
    ];
    const projBtnStyle = {
        padding: '4px 12px',
        background: 'transparent', border: '1px solid #45a29e55',
        color: '#8ab8b5', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '11px',
        transition: 'border-color 0.15s, color 0.15s',
    };
    const projBtnActiveStyle = {
        border: '1px solid #66fcf1', color: '#66fcf1',
    };

    const projRow = document.createElement('div');
    Object.assign(projRow.style, { display: 'flex', gap: '6px', marginBottom: '8px' });

    const projBtns = {};
    projections.forEach(({ key, label }) => {
        const btn = document.createElement('button');
        btn.textContent = label;
        Object.assign(btn.style, projBtnStyle);
        if (key === currentProjection) Object.assign(btn.style, projBtnActiveStyle);
        btn.addEventListener('click', () => {
            if (key === currentProjection) return;
            currentProjection = key;
            projections.forEach(p => Object.assign(projBtns[p.key].style, projBtnStyle));
            Object.assign(btn.style, projBtnActiveStyle);
            _doRender();
        });
        projBtns[key] = btn;
        projRow.appendChild(btn);
    });

    // ── T5 World Grid Editor (WH3) + Regional surface maps (v0.18) ───────────
    const rightBtnGroup = document.createElement('div');
    Object.assign(rightBtnGroup.style, { display: 'flex', gap: '6px', marginLeft: 'auto' });

    if (window.WorldHexEditor && window.TerrainEdits && hexLabel) {
        const editGridBtn = document.createElement('button');
        editGridBtn.id = 'btn-edit-t5-grid';
        editGridBtn.textContent = 'Edit Terrain (T5 Grid)';
        Object.assign(editGridBtn.style, projBtnStyle);
        editGridBtn.addEventListener('mouseenter', () => {
            editGridBtn.style.borderColor = '#66fcf1'; editGridBtn.style.color = '#66fcf1';
        });
        editGridBtn.addEventListener('mouseleave', () => {
            Object.assign(editGridBtn.style, projBtnStyle);
        });
        editGridBtn.addEventListener('click', () => {
            WorldHexEditor.open({
                hexId: hexLabel,
                bodyName: _bodyName,
                worldData,
                seed,
                titleText,
                onApply: () => {
                    worldData.terrainEdits = TerrainEdits.load(hexLabel, _bodyName);
                    _doRender();
                },
            });
        });
        rightBtnGroup.appendChild(editGridBtn);
    }

    if (window.TerrainPanel) {
        const regionalBtn = document.createElement('button');
        regionalBtn.textContent = 'Regional Maps \u2192';
        Object.assign(regionalBtn.style, projBtnStyle);
        regionalBtn.addEventListener('mouseenter', () => {
            regionalBtn.style.borderColor = '#66fcf1'; regionalBtn.style.color = '#66fcf1';
        });
        regionalBtn.addEventListener('mouseleave', () => {
            Object.assign(regionalBtn.style, projBtnStyle);
        });
        regionalBtn.addEventListener('click', () => {
            TerrainPanel.open(worldData, seed, titleText, hexLabel);
        });
        rightBtnGroup.appendChild(regionalBtn);
    }
    if (rightBtnGroup.childNodes.length > 0) projRow.appendChild(rightBtnGroup);

    // ── Render + header helper ────────────────────────────────────────────────
    // Renders the terrain for the current projection then repaints the header
    // strip. Called on open and on every projection switch.
    function _doRender() {
        PlanetRenderer.renderFlatMap(canvas, worldData, seed, { projection: currentProjection });

        const hCtx    = canvas.getContext('2d');
        const mapData = hCtx.getImageData(0, 0, 800, 400);

        const hName  = (worldData.name || '').toUpperCase();
        const hLine1 = [hName, hexLabel].filter(Boolean).join('   ');
        const hLine2 = worldData.uwp || '';
        const hLines = [hLine1, hLine2].filter(Boolean);
        const headerH = 46;

        canvas.height = 400 + headerH;   // resizing clears the canvas

        hCtx.fillStyle = window.printMode ? '#ffffff' : '#000011';
        hCtx.fillRect(0, 0, 800, headerH);

        if (hLines.length > 0) {
            const lineH = 17;
            const padX  = 13;
            const padY  = Math.round((headerH - hLines.length * lineH) / 2) + lineH - 3;
            hCtx.font      = 'bold 13px "Share Tech Mono","Courier New",monospace';
            hCtx.fillStyle = window.printMode ? '#222222' : '#c8d8e0';
            hLines.forEach((line, i) => hCtx.fillText(line, padX, padY + i * lineH));
        }

        hCtx.putImageData(mapData, 0, headerH);
        places.refresh(true);
    }

    // The map sits under the header strip _doRender() adds.
    const places = _worldPlacesLayer(panel, canvas, hexLabel, worldData.name,
        () => ({ proj: currentProjection, x: 0, y: canvas.height - 400, w: 800, h: 400 }));

    const btnStyle = {
        marginTop: '14px', padding: '6px 24px',
        background: 'transparent', border: '1px solid #45a29e',
        color: '#66fcf1', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '12px',
    };

    const downloadBtn = document.createElement('button');
    downloadBtn.textContent = 'Download Map';
    Object.assign(downloadBtn.style, btnStyle);
    downloadBtn.addEventListener('click', () => {
        const link = document.createElement('a');
        const safeName = (worldData.name || hexId || 'world').replace(/[^a-z0-9_\-]/gi, '_');
        link.download = safeName + '_map.jpg';
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.click();
    });

    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'Close';
    Object.assign(closeBtn.style, btnStyle);
    closeBtn.addEventListener('click', () => panel.remove());
    panel.addEventListener('click', e => { if (e.target === panel) panel.remove(); });

    const btnRow = document.createElement('div');
    Object.assign(btnRow.style, { display: 'flex', gap: '10px' });
    btnRow.append(downloadBtn, closeBtn);

    panel.append(title, projRow, canvas, places.row, btnRow);
    document.body.appendChild(panel);
    _doRender();
}

function closeHexEditor() {
    editingHexId = null;
    const globeBar = document.getElementById('hex-editor-globe-bar');
    if (globeBar) globeBar.style.display = 'none';

    document.getElementById('editor-socio-t5-container').style.display = 'none';
    document.getElementById('acc-btn-t5-socio').style.display = 'none';
    document.getElementById('acc-btn-t5-socio').classList.remove('active');

    document.getElementById('editor-socio-mgt-container').style.display = 'none';
    document.getElementById('acc-btn-mgt-socio').style.display = 'none';
    document.getElementById('acc-btn-mgt-socio').classList.remove('active');

    document.getElementById('editor-physical-container').style.display = 'none';
    document.getElementById('acc-btn-physical').style.display = 'none';
    document.getElementById('acc-btn-physical').classList.remove('active');

    document.getElementById('editor-mgt-system-root').style.display = 'none';
    document.getElementById('editor-mgt-system-root').innerHTML = '';
    document.getElementById('acc-btn-mgt-system').style.display = 'none';
    document.getElementById('acc-btn-mgt-system').classList.remove('active');

    document.getElementById('editor-ct-system-root').style.display = 'none';
    document.getElementById('editor-ct-system-root').innerHTML = '';
    document.getElementById('acc-btn-ct-system').style.display = 'none';
    document.getElementById('acc-btn-ct-system').classList.remove('active');

    document.getElementById('editor-t5-system-root').style.display = 'none';
    document.getElementById('editor-t5-system-root').innerHTML = '';
    document.getElementById('acc-btn-t5-system').style.display = 'none';
    document.getElementById('acc-btn-t5-system').classList.remove('active');

    document.getElementById('editor-rtt-system-root').style.display = 'none';
    document.getElementById('editor-rtt-system-root').innerHTML = '';
    document.getElementById('acc-btn-rtt-system').style.display = 'none';
    document.getElementById('acc-btn-rtt-system').classList.remove('active');

    document.getElementById('editor-aow-system-root').style.display = 'none';
    document.getElementById('editor-aow-system-root').innerHTML = '';
    document.getElementById('acc-btn-aow-system').style.display = 'none';
    document.getElementById('acc-btn-aow-system').classList.remove('active');

    const hexEditor = document.getElementById('hex-editor');
    hexEditor.classList.remove('visible');
}

// ============================================================================
// REFEREE NOTES — remembered height
// ============================================================================
// The notes box is resizable by its bottom-right grip. The browser writes the
// dragged height as an inline style, which survives switching between hexes
// (openHexEditor only sets .value — the element is never rebuilt) but is lost
// on reload. Persisting it means a referee who works in long notes sets the
// size once rather than every session.

const NOTES_HEIGHT_STORAGE_KEY = 'traveller_notesHeight';
const NOTES_HEIGHT_MIN = 60;

// Never taller than the viewport allows: a height saved on a large monitor must
// not open off-screen on a laptop.
function _notesMaxHeight() {
    return Math.max(NOTES_HEIGHT_MIN, Math.round(window.innerHeight * 0.7));
}

function restoreNotesHeight() {
    const el = document.getElementById('edit-notes');
    if (!el) return;
    let h = parseInt(localStorage.getItem(NOTES_HEIGHT_STORAGE_KEY) || '', 10);
    if (!Number.isFinite(h)) return;   // never resized — keep the markup default
    h = Math.min(Math.max(h, NOTES_HEIGHT_MIN), _notesMaxHeight());
    el.style.height = `${h}px`;
}

function setupNotesResizePersistence() {
    const el = document.getElementById('edit-notes');
    if (!el || typeof ResizeObserver === 'undefined') return;

    restoreNotesHeight();

    // ResizeObserver rather than a mouseup handler: it catches the drag however
    // it ends, including outside the element.
    let saveTimer = null;
    const observer = new ResizeObserver(() => {
        // Ignore the observer's own initial callback and any resize while the
        // panel is hidden, where the measured height is meaningless.
        if (!document.getElementById('hex-editor')?.classList.contains('visible')) return;

        // offsetHeight, NOT entry.contentRect: the box is border-box, so
        // style.height includes padding and border while contentRect excludes
        // them. Round-tripping contentRect would shrink the field by 12px on
        // every save/restore cycle.
        const h = Math.round(el.offsetHeight);
        if (!h) return;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try { localStorage.setItem(NOTES_HEIGHT_STORAGE_KEY, String(h)); } catch (e) {}
        }, 250);
    });
    observer.observe(el);
}

function setupHexEditor() {
    document.getElementById('btn-editor-cancel').addEventListener('click', closeHexEditor);
    document.getElementById('btn-editor-save').addEventListener('click', saveHexEditorChanges);
    [..._TRADE_CODE_DIGITS, 'trade-codes'].forEach(f =>
        document.getElementById('edit-' + f).addEventListener('input', _syncTradeCodeWarning));
    setupNotesResizePersistence();

    // Image button delegation — buttons are injected into accordion HTML at render time
    document.addEventListener('click', (e) => {
        if (e.target.closest('[data-action="open-mainworld-ph"]')) {
            if (editingHexId) openWorldImagePanel();
            return;
        }

        const btn = e.target.closest('[data-action="open-ph"]');
        if (!btn || !editingHexId) return;

        const phAtmRaw = btn.dataset.phAtm || '0';
        const phAtm    = parseInt(String(phAtmRaw), 16) || 0;
        const phHydro  = parseFloat(btn.dataset.phHydro || '0') / 10;
        let   phTemp   = btn.dataset.phTemp || '';
        const phTempK  = parseFloat(btn.dataset.phTempK || '0');
        const phName   = btn.dataset.phName || '';
        const phSize   = parseInt(btn.dataset.phSize || '0', 16) || 0;
        const phUwp    = btn.dataset.phUwp || '';
        // Space-separated trade codes; only the T5 buttons write them (v0.18.2).
        const phTc     = (btn.dataset.phTc || '').split(/\s+/).filter(Boolean);
        // An MgT2E star-locked world's twilight band, "bright,dark" in degrees (v0.21.0).
        const phTzb    = (btn.dataset.phTzb || '').split(',').map(Number);

        if (!phTemp && phTempK > 0 && window.PlanetRenderer) {
            phTemp = PlanetRenderer.tempBandFromKelvin(phTempK);
        }

        const worldData = {
            name:          phName,
            atmosphere:    phAtm,
            hydrographics: phHydro,
            temperature:   phTemp,
            temperatureK:  phTempK,
            size:          phSize,
            uwp:           phUwp,
            tradeCodes:    phTc,
            tzBand:        phTzb.length === 2 && phTzb.every(isFinite) ? { brightDeg: phTzb[0], darkDeg: phTzb[1] } : null,
        };

        const label = phName || editingHexId;
        // Only consulted for an unnamed body. Written by the MgT2E sites, whose
        // raw index provably equals the exporter's (verified 76/76 systems);
        // the other engines' accordion index does NOT match, so they leave it
        // unset — they have no unnamed bodies. See PlanetRenderer.imageSeed.
        openBodyImagePanel(worldData, label, btn.dataset.phSeedFb || undefined);
    });

    // Use delegation on document because panels may have been moved out of #hex-editor to body
    document.addEventListener('change', (e) => {
        if (e.target && e.target.id === 'edit-stellar-mask') {
            if (editingHexId && hexStates.has(editingHexId)) {
                const s = hexStates.get(editingHexId);
                s.isStellarMaskingActive = e.target.checked;
                populateEditorAccordions(s);
            }
        }
    });

    // ── Solar Day Override Popup ─────────────────────────────────────────────
    (function () {
        const popup     = document.getElementById('solar-day-popup');
        const bodyLabel = document.getElementById('sdp-body-label');
        const radioTZ   = document.getElementById('sdp-radio-tz');
        const radioCust = document.getElementById('sdp-radio-custom');
        const hoursInp  = document.getElementById('sdp-hours-input');
        const btnRecalc = document.getElementById('sdp-btn-recalc');
        const btnCancel = document.getElementById('sdp-btn-cancel');
        const btnSave   = document.getElementById('sdp-btn-save');
        if (!popup) return;

        let _ctx = null; // { widx, subarray, midx }

        function _getContext() {
            if (!editingHexId || !_ctx) return null;
            const stateObj = hexStates.get(editingHexId);
            if (!stateObj || !stateObj.mgtSystem) return null;
            const sys = stateObj.mgtSystem;
            const world = sys.worlds[_ctx.widx];
            if (!world) return null;
            if (_ctx.subarray && _ctx.midx !== undefined && !isNaN(_ctx.midx)) {
                const body = world[_ctx.subarray] && world[_ctx.subarray][_ctx.midx];
                return body ? { body, parentWorld: world, sys, stateObj } : null;
            }
            return { body: world, parentWorld: world, sys, stateObj };
        }

        function _syncInputState() {
            hoursInp.disabled     = radioTZ.checked;
            hoursInp.style.opacity = radioTZ.checked ? '0.4' : '1';
        }
        radioTZ.addEventListener('change', _syncInputState);
        radioCust.addEventListener('change', _syncInputState);

        function _closePopup() {
            popup.style.display = 'none';
            _ctx = null;
        }

        // Open on ✎ button click
        document.addEventListener('click', function (e) {
            const btn = e.target.closest('[data-action="open-solar-day-popup"]');
            if (!btn || !editingHexId) return;

            _ctx = {
                widx:     parseInt(btn.dataset.sdpWidx, 10),
                subarray: btn.dataset.sdpSubarray || null,
                midx:     btn.dataset.sdpMidx !== undefined ? parseInt(btn.dataset.sdpMidx, 10) : undefined,
            };

            const found = _getContext();
            if (!found) return;
            const { body } = found;

            // Pre-populate radio and hours input
            const isTZ = body.solarDayHours === Infinity || !!body.isTwilightZone;
            radioTZ.checked   = isTZ;
            radioCust.checked = !isTZ;
            hoursInp.value    = (!isTZ && body.solarDayHours != null)
                ? parseFloat(body.solarDayHours.toFixed(2)) : '';
            _syncInputState();

            bodyLabel.textContent = body.name || body.type || 'Body';

            // Recalculate only available for MgT2E
            const hasRecalc = !!(window.MgT2EWorldEngine && MgT2EWorldEngine.generateRotationalDynamics);
            btnRecalc.disabled      = !hasRecalc;
            btnRecalc.style.opacity = hasRecalc ? '1' : '0.4';
            btnRecalc.title         = hasRecalc ? 'Recalculate from physics' : 'Not available for this system type';

            // Position popup near the button, keeping it on screen
            const rect = btn.getBoundingClientRect();
            const popW = 288;
            let left = rect.right + 8;
            if (left + popW > window.innerWidth) left = rect.left - popW - 8;
            let top = rect.top;
            if (top + 230 > window.innerHeight) top = window.innerHeight - 234;
            popup.style.left    = Math.max(4, left) + 'px';
            popup.style.top     = Math.max(4, top) + 'px';
            popup.style.display = 'block';
        });

        // Close on Cancel or outside click
        btnCancel.addEventListener('click', _closePopup);
        document.addEventListener('click', function (e) {
            if (popup.style.display === 'none') return;
            if (popup.contains(e.target)) return;
            if (e.target.closest('[data-action="open-solar-day-popup"]')) return;
            _closePopup();
        });

        // Save
        btnSave.addEventListener('click', function () {
            const found = _getContext();
            if (!found) { _closePopup(); return; }
            const { body, stateObj } = found;

            if (radioTZ.checked) {
                body.solarDayHours  = Infinity;
                body.tidallyLocked  = true;
                body.isTwilightZone = true;
                markManual(body, 'solarDayHours');
                markManual(body, 'tidallyLocked');
                markManual(body, 'isTwilightZone');
            } else {
                const hrs = parseFloat(hoursInp.value);
                if (isNaN(hrs) || hrs <= 0) {
                    hoursInp.style.borderColor = '#ff6b6b';
                    hoursInp.focus();
                    return;
                }
                hoursInp.style.borderColor = '';
                body.solarDayHours  = hrs;
                body.tidallyLocked  = false;
                body.isTwilightZone = false;
                markManual(body, 'solarDayHours');
                if (Array.isArray(body._manualFields)) {
                    body._manualFields = body._manualFields.filter(f => f !== 'tidallyLocked' && f !== 'isTwilightZone');
                }
            }

            hexStates.set(editingHexId, stateObj);
            populateEditorAccordions(stateObj);
            _closePopup();
        });

        // Recalculate from physics
        btnRecalc.addEventListener('click', function () {
            const found = _getContext();
            if (!found) { _closePopup(); return; }
            const { body, parentWorld, sys, stateObj } = found;

            // Clear narrative overrides so the engine owns these fields again
            if (Array.isArray(body._manualFields)) {
                body._manualFields = body._manualFields.filter(
                    f => f !== 'solarDayHours' && f !== 'tidallyLocked' && f !== 'isTwilightZone'
                );
            }

            if (window.MgT2EWorldEngine && MgT2EWorldEngine.generateRotationalDynamics) {
                try {
                    MgT2EWorldEngine.generateRotationalDynamics(sys, { targetWorlds: [parentWorld] });
                } catch (err) {
                    console.error('[SolarDayPopup] Recalculate failed:', err);
                }
            }

            hexStates.set(editingHexId, stateObj);
            populateEditorAccordions(stateObj);
            _closePopup();
        });
    }());

    // ── Atmosphere Gas Mix Popup ─────────────────────────────────────────────
    (function () {
        const popup     = document.getElementById('atmo-gas-popup');
        const bodyLabel = document.getElementById('agp-body-label');
        const cbList    = document.getElementById('agp-checkbox-list');
        const selList   = document.getElementById('agp-selected-list');
        const totalEl   = document.getElementById('agp-total');
        const btnRegen  = document.getElementById('agp-btn-regen');
        const btnCancel = document.getElementById('agp-btn-cancel');
        const btnSave   = document.getElementById('agp-btn-save');
        if (!popup) return;

        let _ctx = null; // { widx, subarray, midx }

        function _getContext() {
            if (!editingHexId || !_ctx) return null;
            const stateObj = hexStates.get(editingHexId);
            if (!stateObj || !stateObj.mgtSystem) return null;
            const sys = stateObj.mgtSystem;
            const world = sys.worlds[_ctx.widx];
            if (!world) return null;
            if (_ctx.subarray && _ctx.midx !== undefined && !isNaN(_ctx.midx)) {
                const body = world[_ctx.subarray] && world[_ctx.subarray][_ctx.midx];
                return body ? { body, parentWorld: world, sys, stateObj } : null;
            }
            return { body: world, parentWorld: world, sys, stateObj };
        }

        function _closePopup() {
            popup.style.display = 'none';
            _ctx = null;
        }

        function _parseGasEntry(str) {
            const i = str.lastIndexOf(' ');
            if (i === -1) return { name: str, pct: 100 };
            const tail = str.slice(i + 1);
            if (tail.endsWith('%')) return { name: str.slice(0, i), pct: parseFloat(tail) || 0 };
            return { name: str, pct: 100 };
        }

        function _updateTotal() {
            let sum = 0;
            selList.querySelectorAll('.agp-pct-input').forEach(inp => { sum += parseFloat(inp.value) || 0; });
            totalEl.textContent = `Total: ${sum.toFixed(1)}%`;
            totalEl.className = (sum >= 99.5 && sum <= 100.5) ? 'agp-total-ok' : 'agp-total-warn';
        }

        function _addSelectedRow(name, pct) {
            const row = document.createElement('div');
            row.className = 'agp-gas-row';
            row.dataset.gasName = name;
            row.innerHTML = `<span class="agp-gas-name" title="${name}">${name}</span>`
                + `<input type="number" class="agp-pct-input" min="0" max="100" step="0.1" value="${pct.toFixed(1)}">`;
            row.querySelector('.agp-pct-input').addEventListener('input', _updateTotal);
            selList.appendChild(row);
            _updateTotal();
        }

        function _removeSelectedRow(name) {
            Array.from(selList.querySelectorAll('.agp-gas-row')).forEach(row => {
                if (row.dataset.gasName === name) row.remove();
            });
            _updateTotal();
        }

        function _makeGasLabel(g, currentNames) {
            const checked = currentNames.has(g.name);
            const label = document.createElement('label');
            label.className = 'agp-checkbox-row';
            label.innerHTML = `<input type="checkbox" value="${g.name}"${checked ? ' checked' : ''}>`
                + `${g.name}`
                + (g.taint ? `<span class="agp-taint-badge" title="Taint">T</span>` : '');
            label.querySelector('input').addEventListener('change', function () {
                if (this.checked) {
                    _addSelectedRow(g.name, 0);
                } else {
                    _removeSelectedRow(g.name);
                }
            });
            return label;
        }

        function _makeSeparator(label) {
            const sep = document.createElement('div');
            sep.style.cssText = 'border-top:1px solid #2a3040; margin:5px 0 4px; padding-top:4px; color:#8a8f94; font-size:9px; text-transform:uppercase; letter-spacing:0.06em;';
            sep.textContent = label;
            return sep;
        }

        function _buildCheckboxList(currentNames, body) {
            cbList.innerHTML = '';
            const allGases = (window.MgT2EData && window.MgT2EData.atmosphereExtended && window.MgT2EData.atmosphereExtended.gasRetentionData) || [];

            // Filter to non-special gases only (Hydrogen Ion weight=0 is a particle, not a gas mix component)
            const usable = allGases.filter(g => g.weight > 0);

            // Split into plausible (retained by this world's physics) vs. narrative override
            const maxEv   = (body && body.maxEscapeValue)  || 0;
            const tempK   = (body && body.meanTempK)        || 0;
            const hasPhysics = maxEv > 0 && tempK > 0;

            const plausible  = usable.filter(g => hasPhysics && g.ev < maxEv && tempK > g.bp)
                                     .sort((a, b) => a.name.localeCompare(b.name));
            const narrative  = usable.filter(g => !hasPhysics || !(g.ev < maxEv && tempK > g.bp))
                                     .sort((a, b) => a.name.localeCompare(b.name));

            // Any current gases absent from the full list get synthetic entries (edge case)
            const knownNames = new Set(usable.map(g => g.name));
            currentNames.forEach(n => {
                if (!knownNames.has(n)) {
                    plausible.unshift({ name: n, taint: false, _synthetic: true });
                }
            });

            if (plausible.length > 0) {
                cbList.appendChild(_makeSeparator('Plausible for this world'));
                plausible.forEach(g => cbList.appendChild(_makeGasLabel(g, currentNames)));
            }
            if (narrative.length > 0) {
                cbList.appendChild(_makeSeparator('Narrative / Override'));
                narrative.forEach(g => cbList.appendChild(_makeGasLabel(g, currentNames)));
            }
        }

        // Open on ✎ button click
        document.addEventListener('click', function (e) {
            const btn = e.target.closest('[data-action="open-atmo-gas-popup"]');
            if (!btn || !editingHexId) return;

            _ctx = {
                widx:     parseInt(btn.dataset.agpWidx, 10),
                subarray: btn.dataset.agpSubarray || null,
                midx:     btn.dataset.agpMidx !== undefined ? parseInt(btn.dataset.agpMidx, 10) : undefined,
            };

            const found = _getContext();
            if (!found) return;
            const { body } = found;

            let initialEntries = [];
            if (body.gases && body.gases.length > 0) {
                initialEntries = body.gases.map(_parseGasEntry);
            } else if (body.oxygenFraction > 0) {
                const o2Pct = parseFloat((body.oxygenFraction * 100).toFixed(1));
                const n2Pct = parseFloat(((1 - body.oxygenFraction) * 100).toFixed(1));
                initialEntries = [
                    { name: 'Nitrogen', pct: n2Pct },
                    { name: 'Oxygen',   pct: o2Pct },
                ];
            }
            // else: no atmosphere / cleared — start with empty right panel

            const currentNames = new Set(initialEntries.map(p => p.name));

            selList.innerHTML = '';
            initialEntries.forEach(p => _addSelectedRow(p.name, p.pct));
            _buildCheckboxList(currentNames, body);
            bodyLabel.textContent = body.name || body.type || 'Body';

            const rect = btn.getBoundingClientRect();
            const popW = 496;
            let left = rect.right + 8;
            if (left + popW > window.innerWidth) left = rect.left - popW - 8;
            let top = rect.top;
            if (top + 420 > window.innerHeight) top = Math.max(4, window.innerHeight - 424);
            popup.style.left    = Math.max(4, left) + 'px';
            popup.style.top     = top + 'px';
            popup.style.display = 'block';
        });

        // Close on outside click
        document.addEventListener('click', function (e) {
            if (popup.style.display === 'none') return;
            if (!popup.contains(e.target) && !e.target.closest('[data-action="open-atmo-gas-popup"]')) {
                _closePopup();
            }
        });

        btnCancel.addEventListener('click', _closePopup);

        btnSave.addEventListener('click', function () {
            const found = _getContext();
            if (!found) { _closePopup(); return; }
            const { body, stateObj } = found;

            let entries = [];
            selList.querySelectorAll('.agp-gas-row').forEach(row => {
                const name = row.dataset.gasName;
                const pct  = parseFloat(row.querySelector('.agp-pct-input').value) || 0;
                if (name && pct > 0) entries.push({ name, pct });
            });

            selList.style.outline = '';

            // Normalize to 100% (skip if empty — saving empty is valid: "No Atmosphere")
            const total = entries.reduce((s, e) => s + e.pct, 0);
            if (total > 0 && Math.abs(total - 100) > 0.05) {
                entries.forEach(e => { e.pct = e.pct / total * 100; });
            }

            // Sync oxygenFraction from the Oxygen gas entry (if present)
            const o2Entry = entries.find(e => e.name === 'Oxygen');
            if (o2Entry) {
                body.oxygenFraction = o2Entry.pct / 100;
                if (body.totalPressureBar !== undefined) body.ppoBar = body.oxygenFraction * body.totalPressureBar;
            } else {
                body.oxygenFraction = 0;
                body.ppoBar = 0;
            }
            markManual(body, 'oxygenFraction');

            // Sync taints: add for taint-flagged gases now in the mix, remove for those no longer present
            const _taintGasData = (window.MgT2EData && window.MgT2EData.atmosphereExtended && window.MgT2EData.atmosphereExtended.gasRetentionData) || [];
            const _taintGasNames = new Set(_taintGasData.filter(g => g.taint).map(g => g.name));
            const _newGasNames   = new Set(entries.map(e => e.name));
            let _taints = Array.isArray(body.taints) ? [...body.taints] : [];
            // Remove taints for taint-gases that are no longer in the mix
            _taints = _taints.filter(t => !_taintGasNames.has(t) || _newGasNames.has(t));
            // Add taints for taint-gases newly present in the mix
            _newGasNames.forEach(name => {
                if (_taintGasNames.has(name) && !_taints.includes(name)) _taints.push(name);
            });
            // Recalculate O2-based taints from the updated ppoBar
            const _ppo = body.ppoBar || 0;
            _taints = _taints.filter(t => t !== 'Low Oxygen' && t !== 'High Oxygen');
            if (_ppo > 0 && _ppo < 0.1) _taints.push('Low Oxygen');
            else if (_ppo > 0.5)         _taints.push('High Oxygen');
            body.taints = _taints;
            markManual(body, 'taints');

            body.gases = entries.map(e => `${e.name} ${e.pct.toFixed(1)}%`);
            markManual(body, 'gases');
            hexStates.set(editingHexId, stateObj);
            populateEditorAccordions(stateObj);
            _closePopup();
        });

        btnRegen.addEventListener('click', function () {
            const found = _getContext();
            if (!found) { _closePopup(); return; }
            const { body, parentWorld, sys, stateObj } = found;

            // Snapshot hydro — generateAtmospherics regenerates hydro as a side effect
            const hydroSnap = {
                hydroCode:    body.hydroCode,
                hydroPercent: body.hydroPercent,
                hydrosphere:  body.hydrosphere,
            };

            // Clear manual locks on atmosphere fields so the engine regenerates freely
            if (Array.isArray(body._manualFields)) {
                body._manualFields = body._manualFields.filter(
                    f => f !== 'gases' && f !== 'oxygenFraction' && f !== 'taints'
                );
            }

            if (window.MgT2EWorldEngine && MgT2EWorldEngine.generateAtmospherics) {
                try {
                    // Pass parentWorld so satellite atmospheres are also regenerated correctly
                    MgT2EWorldEngine.generateAtmospherics(sys, { targetWorlds: [parentWorld] });
                } catch (err) {
                    console.error('[AtmoGasPopup] Regenerate failed:', err);
                }
            }

            // Restore hydro fields
            if (hydroSnap.hydroCode    !== undefined) body.hydroCode    = hydroSnap.hydroCode;
            if (hydroSnap.hydroPercent !== undefined) body.hydroPercent = hydroSnap.hydroPercent;
            if (hydroSnap.hydrosphere  !== undefined) body.hydrosphere  = hydroSnap.hydrosphere;

            hexStates.set(editingHexId, stateObj);
            populateEditorAccordions(stateObj);
            _closePopup();
        });
    }());
}

function _propagateSystemName(stateObj, oldName, newName) {
    function renameFn(n) {
        if (!n) return n;
        if (n === oldName) return newName;
        if (n.startsWith(oldName + ' ')) return newName + n.slice(oldName.length);
        if (n.startsWith(oldName + '-')) return newName + n.slice(oldName.length);
        return n;
    }

    // CT
    if (stateObj.ctSystem) {
        const sys = stateObj.ctSystem;
        sys.orbits.forEach(o => {
            if (!o.contents) return;
            o.contents.name = renameFn(o.contents.name);
            (o.contents.satellites || []).forEach(s => { s.name = renameFn(s.name); });
        });
        (sys.capturedPlanets || []).forEach(p => {
            p.name = renameFn(p.name);
            (p.satellites || []).forEach(s => { s.name = renameFn(s.name); });
        });
    }

    // MgT2E
    if (stateObj.mgtSystem) {
        stateObj.mgtSystem.worlds.forEach(w => {
            w.name = renameFn(w.name);
            (w.moons || []).forEach(m => { m.name = renameFn(m.name); });
        });
    }

    // T5
    if (stateObj.t5System) {
        const sys = stateObj.t5System;
        (sys.stars || []).forEach(s => {
            (s.orbits || []).forEach(o => {
                if (!o.contents) return;
                o.contents.name = renameFn(o.contents.name);
                (o.contents.satellites || []).forEach(sat => { sat.name = renameFn(sat.name); });
            });
        });
    }

    // RTT
    if (stateObj.rttSystem) {
        stateObj.rttSystem.stars.forEach(star => {
            if (!star.planetarySystem) return;
            star.planetarySystem.orbits.forEach(body => {
                body.name = renameFn(body.name);
                (body.satellites || []).forEach(s => { s.name = renameFn(s.name); });
            });
        });
    }

    // AoW
    if (stateObj.aowSystem) {
        (stateObj.aowSystem.worlds || []).forEach(w => {
            w.name = renameFn(w.name);
            (w.satellites || []).forEach(s => { s.name = renameFn(s.name); });
        });
    }

    hexStates.set(editingHexId, stateObj);
    if (window.OrbitObjects) {   // objects on a renamed world's orbit follow it
        const hosts = OrbitObjects.list(stateObj).map(o => o.host);
        OrbitObjects.renameHosts(editingHexId, stateObj, new Map(hosts.map(h => [h, renameFn(h)])));
    }
    populateEditorAccordions(stateObj);
}

function _showNamePropagationDialog(stateObj, oldName, newName) {
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
        position: 'fixed', inset: '0', zIndex: '10000',
        background: 'rgba(0,0,0,0.75)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: '"Share Tech Mono","Courier New",monospace'
    });

    const box = document.createElement('div');
    Object.assign(box.style, {
        background: '#0d1117',
        border: '1px solid #45a29e',
        padding: '28px 32px',
        maxWidth: '420px',
        width: '90%',
        color: '#c5c6c7',
        lineHeight: '1.6'
    });

    const heading = document.createElement('div');
    Object.assign(heading.style, {
        color: '#66fcf1', fontSize: '13px', fontWeight: 'bold',
        marginBottom: '14px', borderBottom: '1px solid #45a29e55', paddingBottom: '8px'
    });
    heading.textContent = 'PROPAGATE SYSTEM NAME';

    const body = document.createElement('div');
    body.style.fontSize = '12px';
    body.style.marginBottom = '20px';
    body.innerHTML =
        `Rename all worlds and moons whose name begins with ` +
        `<span style="color:#ffa500;">"${oldName}"</span> ` +
        `to use <span style="color:#66fcf1;">"${newName}"</span> instead?<br><br>` +
        `<span style="color:#8a8f94;">Bodies with custom names (not starting with "${oldName}") are left unchanged. Blank names are unaffected.</span>`;

    const btnRow = document.createElement('div');
    Object.assign(btnRow.style, { display: 'flex', gap: '12px', justifyContent: 'flex-end' });

    function dismiss() { overlay.remove(); }

    const btnKeep = document.createElement('button');
    btnKeep.textContent = 'Keep Existing Names';
    Object.assign(btnKeep.style, {
        background: 'transparent', border: '1px solid #45a29e88',
        color: '#8a8f94', padding: '6px 14px', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '11px'
    });
    btnKeep.addEventListener('click', dismiss);

    const btnPropagate = document.createElement('button');
    btnPropagate.textContent = 'Propagate Names';
    Object.assign(btnPropagate.style, {
        background: 'rgba(102,252,241,0.08)', border: '1px solid #66fcf1',
        color: '#66fcf1', padding: '6px 14px', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '11px', fontWeight: 'bold'
    });
    btnPropagate.addEventListener('click', () => {
        _propagateSystemName(stateObj, oldName, newName);
        dismiss();
    });

    btnRow.append(btnKeep, btnPropagate);
    box.append(heading, body, btnRow);
    overlay.appendChild(box);
    overlay.addEventListener('click', e => { if (e.target === overlay) dismiss(); });
    document.body.appendChild(overlay);
}

function saveHexEditorChanges() {
    if (!editingHexId) return;

    const stateObj = hexStates.get(editingHexId);
    if (!stateObj || stateObj.type !== 'SYSTEM_PRESENT') return;

    const oldSystemName = stateObj.name || '';

    const name = document.getElementById('edit-name').value.trim();
    const starport = document.getElementById('edit-starport').value.toUpperCase();
    const size = parseInt(document.getElementById('edit-size').value, 10) || 0;
    const atm = parseInt(document.getElementById('edit-atm').value, 10) || 0;
    const hydro = parseInt(document.getElementById('edit-hydro').value, 10) || 0;
    const pop = parseInt(document.getElementById('edit-pop').value, 10) || 0;
    const gov = parseInt(document.getElementById('edit-gov').value, 10) || 0;
    const law = parseInt(document.getElementById('edit-law').value, 10) || 0;
    const tl = parseInt(document.getElementById('edit-tl').value, 10) || 0;

    const navalBase = document.getElementById('edit-naval').checked;
    const scoutBase = document.getElementById('edit-scout').checked;
    const militaryBase = document.getElementById('edit-military').checked;
    const corsairBase = document.getElementById('edit-corsair').checked;
    const researchBase = document.getElementById('edit-research').checked;
    const tas = document.getElementById('edit-tas').checked;
    const wayStation = document.getElementById('edit-waystation').checked;
    const govEstate = document.getElementById('edit-gov-estate').checked;
    const embassy = document.getElementById('edit-embassy').checked;
    const moot = document.getElementById('edit-moot').checked;
    const merchantBase = document.getElementById('edit-merchant').checked;
    const shipyard = document.getElementById('edit-shipyard').checked;
    const megaCorp = document.getElementById('edit-megacorp').checked;
    const scoutHostel = document.getElementById('edit-scout-hostel').checked;
    const psionics = document.getElementById('edit-psionics').checked;
    const sacredSite = document.getElementById('edit-sacred').checked;
    const enclave = document.getElementById('edit-enclave').checked;
    const ancients = document.getElementById('edit-ancients').checked;
    const gasGiant = document.getElementById('edit-gas').checked;

    let bases = [];
    if (navalBase) bases.push('N');
    if (scoutBase) bases.push('S');
    if (corsairBase) bases.push('P');
    if (researchBase) bases.push('R');
    if (tas) bases.push('T');
    if (wayStation) bases.push('W');
    if (govEstate) bases.push('G');
    if (embassy) bases.push('F');
    if (moot) bases.push('Moot');
    if (merchantBase) bases.push('M');
    if (shipyard) bases.push('Y');
    if (megaCorp) bases.push('MegaCorp HQ');
    if (scoutHostel) bases.push('Scout Hostel');
    if (psionics) bases.push('Z');
    if (sacredSite) bases.push('K');
    if (enclave) bases.push('V');
    if (ancients) bases.push('Q');

    const tradeCodes = document.getElementById('edit-trade-codes').value
        .split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
    const uwp = `${starport}${toEHex(size)}${toEHex(atm)}${toEHex(hydro)}${toEHex(pop)}${toEHex(gov)}${toEHex(law)}-${toEHex(tl)}`;

    const allegianceEl = document.getElementById('edit-allegiance');
    const allegiance = (allegianceEl ? allegianceEl.value.trim() : '') || '----';
    const cluster = document.getElementById('edit-region').value.trim() || '----';
    const notes = document.getElementById('edit-notes').value.trim();

    const sharedData = { uwp, travelZone: document.getElementById('edit-travel-zone').value, tradeCodes, starport, size, atm, hydro, pop, gov, law, tl, bases, navalBase, scoutBase, militaryBase, corsairBase, researchBase, tas, wayStation, govEstate, embassy, moot, merchantBase, shipyard, megaCorp, scoutHostel, psionics, sacredSite, enclave, ancients, gasGiant, allegiance, cluster, notes };

    // Helper to sync PBG quick-stats if visible
    const t5QuickStatsDiv = document.getElementById('editor-t5-quick-stats');
    let pbgData = {};
    if (t5QuickStatsDiv && t5QuickStatsDiv.style.display !== 'none') {
        const pbgVal = document.getElementById('edit-pbg').value.padEnd(3, '0').toUpperCase();
        pbgData = {
            popDigit: fromEHex(pbgVal[0]),
            planetoidBelts: fromEHex(pbgVal[1]),
            gasGiantsCount: fromEHex(pbgVal[2]),
            pbg: pbgVal
        };
        // A read-only Stellar shows the system's stars, not the stored homestar: leave that as is.
        const _stellarEl = document.getElementById('edit-stellar');
        if (!_stellarEl.readOnly) pbgData.homestar = _stellarEl.value.trim();
        pbgData.gasGiant = pbgData.gasGiantsCount > 0;
    }

    // GATHER SOCIOECONOMIC DATA (User-editable fields in accordions)
    let mgtSocioInputs = {};
    const mgtCheckEl = document.getElementById('edit-mgt-pvalue');
    if (mgtCheckEl) {
        mgtSocioInputs = {
            pValue: parseInt(document.getElementById('edit-mgt-pvalue').value, 10) || 0,
            pcr: parseInt(document.getElementById('edit-mgt-pcr').value, 10) || 0,
            majorCities: parseInt(document.getElementById('edit-mgt-mcities').value, 10) || 0,
            govProfile: document.getElementById('edit-mgt-gov-profile').value,
            factions: document.getElementById('edit-mgt-fac').value,
            judicialSystemProfile: document.getElementById('edit-mgt-judicial-profile').value,
            lawProfile: document.getElementById('edit-mgt-law-profile').value,
            techProfile: document.getElementById('edit-mgt-tech-profile').value,
            culturalProfile: document.getElementById('edit-mgt-cul-profile').value,
            Im: document.getElementById('edit-mgt-im').value,
            economicProfile: document.getElementById('edit-mgt-eco-profile').value,
            RU: parseInt(document.getElementById('edit-mgt-ru').value, 10) || 0,
            pcGWP: document.getElementById('edit-mgt-gwp').value,
            WTN: document.getElementById('edit-mgt-wtn').value,
            IR: parseInt(document.getElementById('edit-mgt-ir').value, 10) || 0,
            DR: document.getElementById('edit-mgt-dr').value,
            starportProfile: document.getElementById('edit-mgt-starport-profile').value,
            militaryProfile: document.getElementById('edit-mgt-mil-profile').value,
            culturalQuirks: stateObj.mgt2eData ? stateObj.mgt2eData.culturalQuirks : []
        };
        // Update derived population
        mgtSocioInputs.totalWorldPop = mgtSocioInputs.pValue * Math.pow(10, sharedData.pop);
    }

    let t5SocioInputs = {};
    const t5CheckEl = document.getElementById('edit-popm');
    if (t5CheckEl) {
        t5SocioInputs = {
            popMultiplier: parseInt(document.getElementById('edit-popm').value, 10) || 0,
            belts: parseInt(document.getElementById('edit-belts').value, 10) || 0,
            gasGiants: parseInt(document.getElementById('edit-gas-giants').value, 10) || 0,
            worlds: parseInt(document.getElementById('edit-worlds').value, 10) || 0,
            Importance: parseInt(document.getElementById('edit-ix').value, 10) || 0,
            ResourceUnits: parseInt(document.getElementById('edit-ru').value, 10) || 0,
            ecoResources: parseInt(document.getElementById('edit-r').value, 10) || 0,
            ecoLabor: parseInt(document.getElementById('edit-l').value, 10) || 0,
            ecoInfrastructure: parseInt(document.getElementById('edit-i').value, 10) || 0,
            ecoEfficiency: parseInt(document.getElementById('edit-e').value, 10) || 0,
            H: parseInt(document.getElementById('edit-h').value, 10) || 1,
            A: parseInt(document.getElementById('edit-a').value, 10) || 1,
            S: parseInt(document.getElementById('edit-s').value, 10) || 1,
            Sym: parseInt(document.getElementById('edit-sym').value, 10) || 1
        };
        // Aliases and Sync
        t5SocioInputs.Ix = t5SocioInputs.Importance;
        t5SocioInputs.RU = t5SocioInputs.ResourceUnits;
        t5SocioInputs.R = t5SocioInputs.ecoResources;
        t5SocioInputs.L = t5SocioInputs.ecoLabor;
        t5SocioInputs.I = t5SocioInputs.ecoInfrastructure;
        t5SocioInputs.E = t5SocioInputs.ecoEfficiency;
    }

    // --- PERSISTENCE & SYNC (SEAN PROTOCOL) ---
    stateObj.name = name;
    stateObj.allegiance = allegiance;
    if (window.regionPaths && cluster !== stateObj.cluster) {
        const sn = parseInt(editingHexId.split('-')[0], 10);
        if (stateObj.cluster) window.regionPaths.delete(`${sn}:${stateObj.cluster}`);
        if (cluster && cluster !== '----') window.regionPaths.delete(`${sn}:${cluster}`);
    }
    stateObj.cluster = cluster;
    if (typeof window.invalidateMapLabelCaches === 'function') window.invalidateMapLabelCaches();
    stateObj.notes = notes;

    // MgT2E bodies store each UWP digit twice (atm and atmCode, …) and its trade-code
    // calculation reads the *Code copy first. Writing only the plain digit left the copy stale,
    // so an expand brought the pre-edit trade codes back (manifest §0.0.D, 2026-11-19).
    const mgtCodeCopies = { atmCode: atm, hydroCode: hydro, popCode: pop, govCode: gov, lawCode: law, tlCode: tl };

    // 1. Update MgT2E Socio Profile (Expansion or Native)
    // CRITICAL: We update this independently so expansions on T5 worlds persist.
    if (stateObj.mgtSocio) {
        Object.assign(stateObj.mgtSocio, sharedData, mgtCodeCopies, pbgData, mgtSocioInputs, { name });
    }

    // 2. Update T5 Socio Overlay
    if (stateObj.t5Socio) {
        Object.assign(stateObj.t5Socio, t5SocioInputs);
    }

    // 3. Update Domain-Specific Primary Data Objects
    if (stateObj.t5Data) {
        stateObj.t5Data = { ...stateObj.t5Data, ...sharedData, ...pbgData, ...t5SocioInputs, name };
        if (stateObj.t5System && stateObj.t5System.mainworld) {
            Object.assign(stateObj.t5System.mainworld, sharedData, pbgData, t5SocioInputs, { name });
        }
    } else if (stateObj.mgt2eData) {
        stateObj.mgt2eData = { ...stateObj.mgt2eData, ...sharedData, ...mgtCodeCopies, ...pbgData, name };
    } else if (stateObj.ctData) {
        stateObj.ctData = { ...stateObj.ctData, ...sharedData, ...pbgData, name };
    } else if (stateObj.rttData) {
        stateObj.rttData = { ...stateObj.rttData, ...sharedData, ...pbgData, name };
        // Sync the RTT System mainworld body so the RTT System Details panel reflects edits.
        // RTT body field names differ from sharedData: atmosphere/hydrosphere/population/government/lawLevel.
        if (stateObj.rttSystem) {
            let rttMW = null;
            outer: for (const star of stateObj.rttSystem.stars) {
                if (!star.planetarySystem) continue;
                for (const body of star.planetarySystem.orbits) {
                    if (body.isMainworld || body.habitationType === 'Homeworld') { rttMW = body; break outer; }
                    if (body.satellites) {
                        const sat = body.satellites.find(s => s.isMainworld || s.habitationType === 'Homeworld');
                        if (sat) { rttMW = sat; break outer; }
                    }
                }
            }
            if (rttMW) {
                rttMW.starport    = sharedData.starport;
                rttMW.size        = sharedData.size;
                rttMW.atmosphere  = sharedData.atm;
                rttMW.hydrosphere = sharedData.hydro;
                rttMW.population  = sharedData.pop;
                rttMW.government  = sharedData.gov;
                rttMW.lawLevel    = sharedData.law;
                rttMW.tl          = sharedData.tl;
                rttMW.tradeCodes  = sharedData.tradeCodes;
                rttMW.bases       = sharedData.bases;
                ['starport','size','atmosphere','hydrosphere','population','government','lawLevel','tl'].forEach(f => markManual(rttMW, f));
            }
        }
    }

    // 4. Update internal Mongoose System if present (Multi-layer consistency)
    // The mainworld may be a moon (lunar mainworld), so search the whole tree: a top-level-only
    // search fell back to worlds[0] and wrote the edits onto that body instead (2026-11-19).
    if (stateObj.mgtSystem) {
        const findMW = (list) => {
            for (const w of (list || [])) {
                if (w.type === 'Mainworld' || w.type === 'Main World' || w.isLunarMainworld) return w;
                const inMoons = findMW(w.moons);
                if (inMoons) return inMoons;
            }
            return null;
        };
        let mw = findMW(stateObj.mgtSystem.worlds) || stateObj.mgtSystem.worlds[0];
        if (mw) Object.assign(mw, sharedData, mgtCodeCopies, pbgData, mgtSocioInputs, { name });
    }

    // Re-derive system counts if PBG was edited explicitly
    if (pbgData.planetoidBelts !== undefined) stateObj.beltCount     = pbgData.planetoidBelts;
    if (pbgData.gasGiantsCount !== undefined) stateObj.gasGiantCount = pbgData.gasGiantsCount;

    hexStates.set(editingHexId, stateObj);

    requestAnimationFrame(draw);

    // Sean Protocol: Sync Rule Engine and Filters with modified world data
    if (typeof window.reapplyAllRules === 'function') window.reapplyAllRules();
    if (typeof window.applyActiveFilters === 'function') window.applyActiveFilters();

    // Refresh the UI to reflect changes (and Keep Window Open as requested)
    populateEditorAccordions(stateObj);

    // Provide visual feedback that save occurred
    const codesUnchecked = _syncTradeCodeWarning();   // stays up after the save until the codes are edited
    if (!codesUnchecked) _resetTradeCodeWarning();
    if (typeof showToast === 'function') {
        if (codesUnchecked) showToast("Changes saved. Trade codes were not changed.", 5000);
        else showToast("Changes saved successfully.", 2500);
    }

    if (name && oldSystemName && name !== oldSystemName) {
        _showNamePropagationDialog(stateObj, oldSystemName, name);
    }

    // Optional: Update the "Cancel" button to "Close" if saved?
    // For now we just stay open.
}

// =============================================================================
// RTT SYSTEM TREE — INLINE EDIT EVENT DELEGATION
// Listens on the persistent root container; survives innerHTML re-renders.
// =============================================================================
(function () {
    const root = document.getElementById('editor-rtt-system-root');
    if (!root) return;

    root.addEventListener('change', function (e) {
        const el = e.target;
        const field = el.dataset.rttField;
        if (!field) return;

        if (typeof editingHexId === 'undefined' || !editingHexId) return;
        const stateObj = hexStates.get(editingHexId);
        if (!stateObj || !stateObj.rttSystem) return;
        const sys = stateObj.rttSystem;

        const level = el.dataset.rttLevel;

        if (level === 'system') {
            // System-level field (e.g. age)
            const val = parseFloat(el.value);
            if (isNaN(val)) return;
            sys[field] = val;
            markManual(sys, field);

        } else if (level === 'star') {
            // Star-level field (e.g. classification)
            const sIdx = parseInt(el.dataset.rttSidx, 10);
            const star = sys.stars[sIdx];
            if (!star) return;
            star[field] = el.value.trim();
            markManual(star, field);

        } else {
            // Body-level field (orbit or satellite)
            const sIdx   = parseInt(el.dataset.rttSidx,   10);
            const oIdx   = parseInt(el.dataset.rttOidx,   10);
            const satIdx = parseInt(el.dataset.rttSatidx, 10);

            const star = sys.stars[sIdx];
            if (!star || !star.planetarySystem) return;
            const orbit = star.planetarySystem.orbits[oIdx];
            if (!orbit) return;

            const body = (satIdx >= 0) ? orbit.satellites[satIdx] : orbit;
            if (!body) return;

            // Name — empty value resets to auto-generated default (don't store)
            if (field === 'name') {
                const trimmed = el.value.trim();
                const oldName = body.name;
                if (trimmed) {
                    body.name = trimmed;
                    markManual(body, 'name');
                    el.classList.add('is-manual');
                } else {
                    delete body.name;
                    if (Array.isArray(body._manualFields)) {
                        body._manualFields = body._manualFields.filter(f => f !== 'name');
                    }
                    el.classList.remove('is-manual');
                }
                hexStates.set(editingHexId, stateObj);
                if (window.OrbitObjects) OrbitObjects.bodyRenamed(editingHexId, stateObj, oldName, body.name);
                return;
            }

            // UWP compact string — parse all eight UWP fields at once
            if (field === 'uwp') {
                const raw = el.value.trim().toUpperCase().replace(/\s/g, '');
                if (raw.length >= 9 && raw[7] === '-') {
                    const pc = c => { const n = parseInt(c, 10); return isNaN(n) ? c : n; };
                    body.starport    = raw[0];
                    body.size        = pc(raw[1]);
                    body.atmosphere  = pc(raw[2]);
                    body.hydrosphere = pc(raw[3]);
                    body.population  = pc(raw[4]);
                    body.government  = pc(raw[5]);
                    body.lawLevel    = pc(raw[6]);
                    body.tl          = parseInt(raw.slice(8), 10) || 0;
                    ['starport','size','atmosphere','hydrosphere','population','government','lawLevel','tl'].forEach(f => markManual(body, f));
                }
                hexStates.set(editingHexId, stateObj);
                el.classList.add('is-manual');
                return;
            }

            // Parse value by field type
            let val;
            if (field === 'tradeCodes' || field === 'bases') {
                val = el.value.trim() ? el.value.trim().split(/\s+/) : [];
            } else if (['biosphere', 'desirability', 'industry', 'terraformPoints',
                        'population', 'government', 'lawLevel', 'tl'].includes(field)) {
                val = parseInt(el.value, 10);
                if (isNaN(val)) return;
            } else if (['size', 'atmosphere', 'hydrosphere'].includes(field)) {
                // Smart-parse: store as number if the user typed a digit, else uppercase string (e.g. 'A', 'G', 'F')
                const s = el.value.trim().toUpperCase();
                const n = parseInt(s, 10);
                val = isNaN(n) ? s : n;
            } else {
                val = el.value;
            }

            body[field] = val;
            markManual(body, field);
        }

        hexStates.set(editingHexId, stateObj);

        // Highlight the changed element as manual immediately (no full re-render needed)
        el.classList.add('is-manual');
    });
}());

// =============================================================================
// CT SYSTEM TREE — INLINE EDIT EVENT DELEGATION
// Listens on the persistent root container; survives innerHTML re-renders.
// =============================================================================
(function () {
    const root = document.getElementById('editor-ct-system-root');
    if (!root) return;

    root.addEventListener('change', function (e) {
        const el = e.target;
        const field = el.dataset.ctField;
        if (!field) return;

        if (typeof editingHexId === 'undefined' || !editingHexId) return;
        const stateObj = hexStates.get(editingHexId);
        if (!stateObj || !stateObj.ctSystem) return;
        const sys = stateObj.ctSystem;

        // ── Star fields (data-ct-sidx present, no data-ct-orbit) ─────────────
        if (el.dataset.ctSidx !== undefined) {
            const star = sys.stars[parseInt(el.dataset.ctSidx, 10)];
            if (!star) return;
            if (field === 'mass' || field === 'luminosity') {
                const val = parseFloat(el.value);
                if (isNaN(val)) return;
                star[field] = val;
            } else {
                star[field] = el.value.trim();
            }
            markManual(star, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Resolve body/satellite ────────────────────────────────────────────
        const orbitVal   = parseFloat(el.dataset.ctOrbit);
        const isCaptured = el.dataset.ctCaptured === 'true';
        const satIdx     = parseInt(el.dataset.ctSatidx, 10);
        // A Far companion has its own independent nestedSystem — orbit numbers reset per star,
        // so orbit 1 on the primary and orbit 1 on a companion are different bodies. Without
        // resolving via the star this input was rendered under, this lookup could silently
        // mutate the wrong star's body whenever their orbit numbers collide (OW-19).
        const starIdxAttr = parseInt(el.dataset.ctStarIdx, 10);
        const ownerStarIdx = isNaN(starIdxAttr) ? 0 : starIdxAttr;
        const ownerStar    = sys.stars && sys.stars[ownerStarIdx];
        const orbitsList    = ownerStarIdx === 0 ? sys.orbits : (ownerStar && ownerStar.nestedSystem && ownerStar.nestedSystem.orbits);
        const capturedList  = ownerStarIdx === 0 ? sys.capturedPlanets : (ownerStar && ownerStar.nestedSystem && ownerStar.nestedSystem.capturedPlanets);

        let body = null;
        if (!isNaN(orbitVal)) {
            if (isCaptured) {
                body = (capturedList || []).find(p => p.orbit === orbitVal);
            } else {
                const orbitEntry = (orbitsList || []).find(o => o.orbit === orbitVal);
                body = orbitEntry ? orbitEntry.contents : null;
            }
            // satIdx is assigned during render by iterating a copy of body.satellites
            // sorted by pd (closest-first — see the sortedSats build a few hundred lines up),
            // not the raw stored array order. Resolving via body.satellites[satIdx] directly
            // would silently edit the wrong physical moon whenever the raw array's order
            // doesn't already match pd order (e.g. an older save from before CT's generator
            // started sorting satellites by pd on every generation pass). Re-deriving the
            // same sorted view here keeps this lookup consistent with what the user actually
            // clicked on.
            if (satIdx >= 0 && body && body.satellites) {
                const sortedSats = [...body.satellites].sort((a, b) => (a.pd || 0) - (b.pd || 0));
                body = sortedSats[satIdx] || null;
            }
        }
        if (!body) return;

        // ── Name ─────────────────────────────────────────────────────────────
        if (field === 'name') {
            const trimmed = el.value.trim();
            const oldName = body.name;
            if (trimmed) {
                body.name = trimmed;
                markManual(body, 'name');
                el.classList.add('is-manual');
            } else {
                delete body.name;
                if (Array.isArray(body._manualFields)) {
                    body._manualFields = body._manualFields.filter(f => f !== 'name');
                }
                el.classList.remove('is-manual');
            }
            hexStates.set(editingHexId, stateObj);
            if (window.OrbitObjects) OrbitObjects.bodyRenamed(editingHexId, stateObj, oldName, body.name);
            return;
        }

        // ── UWP compact string — parse all eight digits at once ───────────────
        if (field === 'uwp') {
            const raw = el.value.trim().toUpperCase().replace(/\s/g, '');
            if (raw.length >= 9 && raw[7] === '-') {
                // Traveller UWP digits are hex (0-9, A-F); TL can also be hex
                const ph = c => { const n = parseInt(c, 16); return isNaN(n) ? c : n; };
                body.starport = raw[0];
                body.size     = ph(raw[1]);
                body.atm      = ph(raw[2]);
                body.hydro    = ph(raw[3]);
                body.pop      = ph(raw[4]);
                body.gov      = ph(raw[5]);
                body.law      = ph(raw[6]);
                body.tl       = ph(raw[8]) !== raw[8] ? ph(raw[8]) : (parseInt(raw.slice(8), 16) || 0);
                ['starport','size','atm','hydro','pop','gov','law','tl'].forEach(f => markManual(body, f));
                // Rebuild the uwpSecondary string so the summary stays current on next render
                body.uwpSecondary = raw;
            }
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Array fields ──────────────────────────────────────────────────────
        if (field === 'tradeCodes' || field === 'bases') {
            body[field] = el.value.trim() ? el.value.trim().split(/\s+/) : [];
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Text fields ───────────────────────────────────────────────────────
        if (field === 'rotationPeriod') {
            body[field] = el.value.trim();
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Numeric fields ────────────────────────────────────────────────────
        const _numericFields = ['distAU','orbitalPeriod','diamKm','gravity','mass','temperature','axialTilt'];
        if (_numericFields.includes(field)) {
            const val = parseFloat(el.value);
            if (isNaN(val)) return;
            body[field] = val;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }
    });
}());

// =============================================================================
// T5 SYSTEM TREE — INLINE EDIT EVENT DELEGATION
// Listens on the persistent root container; survives innerHTML re-renders.
// =============================================================================
(function () {
    const root = document.getElementById('editor-t5-system-root');
    if (!root) return;

    root.addEventListener('change', function (e) {
        const el = e.target;
        const field = el.dataset.t5Field;
        if (!field) return;

        if (typeof editingHexId === 'undefined' || !editingHexId) return;
        const stateObj = hexStates.get(editingHexId);
        if (!stateObj || !stateObj.t5System) return;
        const sys = stateObj.t5System;

        // ── Star fields (data-t5-isstar="1") ─────────────────────────────────
        if (el.dataset.t5Isstar === '1') {
            const star = sys.stars && sys.stars[parseInt(el.dataset.t5Staridx, 10)];
            if (!star) return;
            star[field] = el.value.trim();
            markManual(star, field);
            // Rebuild display name: e.g. "G2 V"
            star.name = `${star.type || ''}${star.decimal !== undefined ? star.decimal : ''}${star.size ? ' ' + star.size : ''}`.trim();
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Resolve body/satellite via star+orbit+sat indices ─────────────────
        const starIdx = parseInt(el.dataset.t5Staridx, 10);
        const oIdx    = parseInt(el.dataset.t5Orbitidx, 10);
        const satIdx  = parseInt(el.dataset.t5Satidx, 10);

        const star = sys.stars && sys.stars[starIdx];
        if (!star || !star.orbits) return;
        const orbit = star.orbits[oIdx];
        if (!orbit) return;
        let body = orbit.contents;
        if (!body) return;
        if (satIdx >= 0) body = body.satellites && body.satellites[satIdx];
        if (!body) return;

        // ── Name ──────────────────────────────────────────────────────────────
        if (field === 'name') {
            const trimmed = el.value.trim();
            const oldName = body.name;
            if (trimmed) {
                body.name = trimmed;
                markManual(body, 'name');
                el.classList.add('is-manual');
            } else {
                delete body.name;
                if (Array.isArray(body._manualFields)) {
                    body._manualFields = body._manualFields.filter(f => f !== 'name');
                }
                el.classList.remove('is-manual');
            }
            hexStates.set(editingHexId, stateObj);
            if (window.OrbitObjects) OrbitObjects.bodyRenamed(editingHexId, stateObj, oldName, body.name);
            return;
        }

        // ── UWP compact string ────────────────────────────────────────────────
        if (field === 'uwp') {
            const raw = el.value.trim().toUpperCase().replace(/\s/g, '');
            if (raw.length >= 9 && raw[7] === '-') {
                const ph = c => { const n = parseInt(c, 16); return isNaN(n) ? c : n; };
                body.starport = raw[0];
                body.size     = ph(raw[1]);
                body.atm      = ph(raw[2]);
                body.hydro    = ph(raw[3]);
                body.pop      = ph(raw[4]);
                body.gov      = ph(raw[5]);
                body.law      = ph(raw[6]);
                body.tl       = ph(raw[8]) !== raw[8] ? ph(raw[8]) : (parseInt(raw.slice(8), 16) || 0);
                ['starport','size','atm','hydro','pop','gov','law','tl'].forEach(f => markManual(body, f));
                body.uwpSecondary = raw;
            }
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── tradeCodes (space-separated) ─────────────────────────────────────
        if (field === 'tradeCodes') {
            body.tradeCodes = el.value.trim() ? el.value.trim().split(/\s+/) : [];
            markManual(body, 'tradeCodes');
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── worldType — text; toast warning if changed ────────────────────────
        if (field === 'worldType') {
            body.worldType = el.value.trim();
            markManual(body, 'worldType');
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            if (typeof showToast === 'function') showToast('worldType changed — re-expand to regenerate dependent fields.');
            return;
        }

        // ── Text fields ───────────────────────────────────────────────────────
        if (field === 'climateZone' || field === 'rotationState') {
            body[field] = el.value.trim();
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Numeric fields ────────────────────────────────────────────────────
        const _t5NumericFields = ['diamKm','gravity','mass','massEarths'];
        if (_t5NumericFields.includes(field)) {
            const val = parseFloat(el.value);
            if (isNaN(val)) return;
            body[field] = val;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }
    });
}());

// =============================================================================
// MGT2E SYSTEM TREE — INLINE EDIT EVENT DELEGATION
// Listens on the persistent root container; survives innerHTML re-renders.
// data-mgt-sidx          → star index (star fields only)
// data-mgt-widx          → index in sys.worlds (world + moon fields)
// data-mgt-subarray      → "moons" or "significantBodies"
// data-mgt-midx          → index within the subarray
// data-mgt-iskelvin="1"  → input value is °C; convert +273 before storing
// =============================================================================
(function () {
    const root = document.getElementById('editor-mgt-system-root');
    if (!root) return;

    root.addEventListener('change', function (e) {
        const el = e.target;
        const field = el.dataset.mgtField;
        if (!field) return;

        if (typeof editingHexId === 'undefined' || !editingHexId) return;
        const stateObj = hexStates.get(editingHexId);
        if (!stateObj || !stateObj.mgtSystem) return;
        const sys = stateObj.mgtSystem;

        // ── Star fields (data-mgt-sidx present, no data-mgt-widx) ────────────
        if (el.dataset.mgtSidx !== undefined && el.dataset.mgtWidx === undefined) {
            const star = sys.stars[parseInt(el.dataset.mgtSidx, 10)];
            if (!star) return;
            const _starNumFields = ['mass','lum','orbitId','eccentricity','mao'];
            if (field === 'name') {
                star.name = el.value.trim() || star.name;
            } else if (field === 'inclination') {   // held to 0-90°, as for a world below
                const val = parseFloat(el.value);
                if (isNaN(val)) { el.value = star.inclination || 0; return; }
                star.inclination = Math.max(0, Math.min(90, val));
                el.value = star.inclination;
            } else if (_starNumFields.includes(field)) {
                const val = parseFloat(el.value);
                if (isNaN(val)) return;
                star[field] = val;
            } else {
                star[field] = el.value.trim();
            }
            markManual(star, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Resolve world object ──────────────────────────────────────────────
        const widx = parseInt(el.dataset.mgtWidx, 10);
        if (isNaN(widx)) return;
        const world = sys.worlds[widx];
        if (!world) return;

        // ── Resolve body (world itself, or moon/sig body) ─────────────────────
        let body = world;
        const subarray = el.dataset.mgtSubarray;
        const midx     = el.dataset.mgtMidx !== undefined ? parseInt(el.dataset.mgtMidx, 10) : undefined;
        if (subarray !== undefined && midx !== undefined && !isNaN(midx)) {
            body = world[subarray] && world[subarray][midx];
            if (!body) return;
        }

        // ── Name ──────────────────────────────────────────────────────────────
        if (field === 'name') {
            const trimmed = el.value.trim();
            const oldName = body.name;
            if (trimmed) {
                body.name = trimmed;
                markManual(body, 'name');
                el.classList.add('is-manual');
            } else {
                delete body.name;
                if (Array.isArray(body._manualFields)) {
                    body._manualFields = body._manualFields.filter(f => f !== 'name');
                }
                el.classList.remove('is-manual');
            }
            hexStates.set(editingHexId, stateObj);
            if (window.OrbitObjects) OrbitObjects.bodyRenamed(editingHexId, stateObj, oldName, body.name);
            return;
        }

        // ── uwpSecondary — parse all eight digits and mark sub-fields manual ──
        if (field === 'uwpSecondary') {
            const raw = el.value.trim().toUpperCase().replace(/\s/g, '');
            if (raw.length >= 9 && raw[7] === '-') {
                const ph = c => { const n = parseInt(c, 16); return isNaN(n) ? c : n; };
                body.starport = raw[0];
                body.size     = ph(raw[1]);
                body.atm      = ph(raw[2]);
                body.hydro    = ph(raw[3]);
                body.pop      = ph(raw[4]);
                body.gov      = ph(raw[5]);
                body.law      = ph(raw[6]);
                body.tl       = ph(raw[8]) !== raw[8] ? ph(raw[8]) : (parseInt(raw.slice(8), 16) || 0);
                ['starport','size','atm','hydro','pop','gov','law','tl'].forEach(f => markManual(body, f));
                body.uwpSecondary = raw;
            }
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Taints — comma-delimited string → array ───────────────────────────
        if (field === 'taints') {
            const raw = el.value.trim();
            body.taints = raw === '' ? [] : raw.split(',').map(t => t.trim()).filter(t => t.length > 0);
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Life profile — four hex digits → string plus the four numbers ─────
        // Writing only the string left biomass/biocomplexity/biodiversity/
        // compatibility saying the old life (Navigator Generator Issue #9).
        // Input that is not four hex digits is refused and the field reverts.
        if (field === 'lifeProfile') {
            if (!MgT2EWorldEngine.applyLifeProfile(body, el.value)) {
                el.value = body.lifeProfile != null ? body.lifeProfile : '';
                return;
            }
            el.value = body.lifeProfile;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Text fields ───────────────────────────────────────────────────────
        const _mgtTextFields = ['composition'];
        if (_mgtTextFields.includes(field)) {
            body[field] = el.value.trim();
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Comma-formatted integer fields (type="text", data-mgt-fmt="comma-int") ──
        if (el.dataset.mgtFmt === 'comma-int') {
            const val = parseFloat(String(el.value).replace(/,/g, ''));
            if (isNaN(val)) return;
            body[field] = val;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            el.value = Math.round(val).toLocaleString('en-US');
            return;
        }

        // ── Inclination — held to 0-90°; anything else typed puts the old value back ──
        if (field === 'inclination') {
            const val = parseFloat(el.value);
            if (isNaN(val)) { el.value = body.inclination || 0; return; }
            body.inclination = Math.max(0, Math.min(90, val));
            el.value = body.inclination;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Numeric fields (°C inputs stored as Kelvin) ───────────────────────
        const _mgtNumericFields = [
            'au','eccentricity','density','gravity','mass','diamTerra',
            'meanTempK','lowTempK','highTempK','solarDayHours','axialTilt',
            'habitability','resourceRating','secRU','oxygenFraction',
            'totalPressureBar','pd','periodHrs',
            'span','bulk','size1Count','sizeSCount','mType','sType','cType','oType'
        ];
        if (_mgtNumericFields.includes(field)) {
            let val = parseFloat(el.value);
            if (isNaN(val)) return;
            if (el.dataset.mgtIskelvin === '1') val = val + 273;
            body[field] = val;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }
    });
}());

// =============================================================================
// AoW SYSTEM TREE — INLINE EDIT EVENT DELEGATION
// Listens on the persistent root container; survives innerHTML re-renders.
// Scope: name (worlds & moons) and uwpSecondary (non-mainworld terrestrials & moons).
// =============================================================================
(function () {
    const root = document.getElementById('editor-aow-system-root');
    if (!root) return;

    root.addEventListener('change', function (e) {
        const el = e.target;
        const field = el.dataset.aowField;
        if (!field) return;

        if (typeof editingHexId === 'undefined' || !editingHexId) return;
        const stateObj = hexStates.get(editingHexId);
        if (!stateObj || !stateObj.aowSystem) return;
        const sys = stateObj.aowSystem;

        const widx = parseInt(el.dataset.aowWidx, 10);
        const midx = el.dataset.aowMidx !== undefined ? parseInt(el.dataset.aowMidx, 10) : -1;

        let body = sys.worlds[widx];
        if (!body) return;
        if (midx >= 0) {
            body = body.moons[midx];
            if (!body) return;
        }

        // ── Name ──────────────────────────────────────────────────────────────
        if (field === 'name') {
            const trimmed = el.value.trim();
            const oldName = body.name;
            if (trimmed) {
                body.name = trimmed;
                markManual(body, 'name');
                el.classList.add('is-manual');
            } else {
                delete body.name;
                if (Array.isArray(body._manualFields)) {
                    body._manualFields = body._manualFields.filter(f => f !== 'name');
                }
                el.classList.remove('is-manual');
            }
            hexStates.set(editingHexId, stateObj);
            if (window.OrbitObjects) OrbitObjects.bodyRenamed(editingHexId, stateObj, oldName, body.name);
            return;
        }

        // ── UWP compact string — fan out into AoW field names ─────────────────
        if (field === 'uwpSecondary') {
            const raw = el.value.trim().toUpperCase().replace(/\s/g, '');
            if (raw.length >= 9 && raw[7] === '-') {
                const ph = c => { const n = parseInt(c, 16); return isNaN(n) ? c : n; };
                body.starport         = raw[0];
                body.size             = ph(raw[1]);
                body.sizeCode         = raw[1];
                body.atmCode          = ph(raw[2]);
                body.atmosphereCode   = raw[2];
                body.hydroCode        = ph(raw[3]);
                body.pop              = ph(raw[4]);
                body.gov              = ph(raw[5]);
                body.law              = ph(raw[6]);
                body.tl               = ph(raw[8]) !== raw[8] ? ph(raw[8]) : (parseInt(raw.slice(8), 16) || 0);
                ['starport','size','sizeCode','atmCode','atmosphereCode','hydroCode','pop','gov','law','tl']
                    .forEach(f => markManual(body, f));
                body.uwpSecondary = raw;
            }
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Temperature fields (°C input stored as Kelvin) ────────────────────
        if (el.dataset.aowIskelvin === '1') {
            const val = parseFloat(el.value);
            if (isNaN(val)) return;
            body[field] = val + 273;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── Gravity — dual-write to bridged display field and canonical AoW field ──
        if (field === 'gravity') {
            const val = parseFloat(el.value);
            if (isNaN(val)) return;
            body.gravity = val;
            body.surfaceGravity = val;
            markManual(body, 'gravity');
            markManual(body, 'surfaceGravity');
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }

        // ── General numeric fields ─────────────────────────────────────────────
        const _aowNumericFields = ['atmPressure', 'waterCoverage', 'habitability', 'radius'];
        if (_aowNumericFields.includes(field)) {
            const val = parseFloat(el.value);
            if (isNaN(val)) return;
            body[field] = val;
            markManual(body, field);
            hexStates.set(editingHexId, stateObj);
            el.classList.add('is-manual');
            return;
        }
    });
}());