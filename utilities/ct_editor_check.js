// ---------------------------------------------------------------------------
// SECTION D: CT PARTICULARS (System Editor test plan D.1-D.10)
//
//   D.1   Zero-edit Preview + Save on 5 fresh CT systems (bottom-up) ->
//         nothing changes (B.1.1 rule).
//   D.2   Star type change M0 V -> F2 V -> decimal 2, mass/lum from CT tables,
//         HZ Orbit from ZONE_H_TABLE (F2 V -> 5), temp left blank.
//   D.3   No +Comp button; +Secondary offers only Close and Far roles.
//   D.4   GG size Large <-> Small -> mass/gravity 300/2.5 and 50/0.8, diameter
//         re-rolled; zero-edit Save keeps existing Small GG as Small.
//   D.5   Seed size codes S and R on a new moon -> accepted and kept.
//   D.6   Captured planet: Orbit # shown fixed, can't be dragged, +World lands
//         after it; Del* on a Far companion with bodies -> no errors.
//   D.7   +Belt then Fill & Save -> size 0, a UWP, no "size undefined" error.
//   D.8   Add a moon to a world, Preview, Save, reopen -> moon has distance,
//         gravity, mass, temperature, rotation and tilt.
//   D.9   Fill in several new worlds' details in a different order, Preview
//         between each -> rolled stats don't jump between bodies.
//   D.10  Regenerate button on a CT body -> "Regeneration is only available
//         for MgT2E systems" dialog, nothing changes.
//
//   node utilities/ct_editor_check.js
// ---------------------------------------------------------------------------
const path = require('path');
const REPO = path.resolve(__dirname, '..');
const { chromium } = require(path.join(REPO, 'node_modules', 'playwright'));
const APP_URL = 'http://localhost:8765/hex_map.html';

async function openApp(browser) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') page.errors.push('CONSOLE: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(APP_URL);
    await page.click('#btn-launch-app');
    await page.waitForFunction(() =>
        typeof hexStates !== 'undefined' &&
        typeof SystemEditor !== 'undefined' &&
        typeof runCTBottomUpMacro === 'function' &&
        typeof CT_StellarEngine !== 'undefined'
    );
    await page.evaluate(() => {
        window.confirm = () => true;
        window.isLoggingEnabled = false;
    });
    return { context, page };
}

async function installHelpers(page) {
    await page.evaluate(() => {
        window.__btn = (label, scope) => {
            const root = scope || document.getElementById('se-editor-panel');
            const btns = [...root.querySelectorAll('button')].filter(b => b.textContent.trim() === label && b.offsetParent !== null);
            const b = btns[btns.length - 1];
            if (!b) throw new Error('Missing button: ' + label);
            b.click();
            return b;
        };
        window.__closeEditor = () => {
            if (document.getElementById('se-editor-panel')) {
                SystemEditor.close();
                const dlg = document.getElementById('se-warn-dialog');
                if (dlg && dlg.style.display !== 'none') {
                    const disc = [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === 'Discard');
                    if (disc) disc.click();
                }
            }
            if (window.SystemViewer && SystemViewer.isOpen()) SystemViewer.close();
        };
        window.__dismissWarn = () => {
            const dlg = document.getElementById('se-warn-dialog');
            if (!dlg || dlg.style.display === 'none') return null;
            const text = dlg.innerText.trim();
            const ok = [...dlg.querySelectorAll('button')].find(b => /ok|delete|continue|yes|close/i.test(b.textContent.trim()));
            if (ok) ok.click();
            return text;
        };
        window.__ctSnapshot = (sys) => {
            const flatten = (s) => {
                const out = [];
                (s.orbits || []).forEach(o => { if (o.contents && o.contents.type !== 'Empty') out.push({ kind: 'orbit', orbit: o.orbit, zone: o.zone, body: o.contents }); });
                (s.capturedPlanets || []).forEach(p => out.push({ kind: 'captured', orbit: p.orbit, zone: p.zone, body: p }));
                (s.stars || []).forEach((st, idx) => {
                    if (st.nestedSystem) {
                        flatten(st.nestedSystem).forEach(x => out.push(Object.assign({}, x, { nestedStarIdx: idx })));
                    }
                });
                return out;
            };
            const normMoon = (m) => ({
                name: m.name, type: m.type, uwp: m.uwp, size: m.size, pd: m.pd,
                distAU: m.distAU, diamKm: m.diamKm, mass: m.mass, gravity: m.gravity,
                temperature: m.temperature, rotationPeriod: m.rotationPeriod, axialTilt: m.axialTilt,
                isMainworld: !!m.isMainworld
            });
            const normBody = (entry) => {
                const b = entry.body;
                return {
                    kind: entry.kind,
                    nestedStarIdx: entry.nestedStarIdx ?? null,
                    orbit: entry.orbit,
                    bodyDistAU: b.distAU,
                    type: b.type,
                    name: b.name,
                    uwp: b.uwp || null,
                    size: b.size,
                    mass: b.mass,
                    gravity: b.gravity,
                    diamKm: b.diamKm,
                    isMainworld: !!b.isMainworld,
                    satellites: (b.satellites || []).map(normMoon)
                };
            };
            return {
                hzco: sys.hzco,
                stars: (sys.stars || []).map(st => ({
                    name: st.name, role: st.role, type: st.type, decimal: st.decimal, size: st.size,
                    mass: st.mass, luminosity: st.luminosity, orbit: st.orbit, orbitLabel: st.orbitLabel
                })),
                bodies: flatten(sys).map(normBody)
            };
        };
    });
}

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
    const { page } = await openApp(browser);
    await installHelpers(page);

    let passed = 0, failed = 0;
    const assert = (cond, label, detail) => {
        if (cond) { passed++; console.log(`  PASS: ${label}${detail ? ' — ' + detail : ''}`); }
        else { failed++; console.error(`  FAIL: ${label}${detail ? ' — ' + detail : ''}`); }
    };

    // Generate a pool of 40 CT bottom-up hexes so we have:
    // - 5 fresh systems for D.1
    // - an M0 V (or M-type) primary for D.2
    // - a Small GG for D.4
    // - a Captured Planet for D.6
    // - a Far companion with bodies for D.6
    const pool = await page.evaluate(async () => {
        setRandomSeed('TravellerMagnus');
        hexStates.clear();
        selectedHexes.clear();
        const ids = [];
        for (let r = 1; r <= 8; r++) {
            for (let c = 1; c <= 10; c++) {
                const h = getHexId(c, r);
                ids.push(h);
                hexStates.set(h, { type: 'SYSTEM_PRESENT' });
                selectedHexes.add(h);
            }
        }
        await runCTBottomUpMacro(true);
        await new Promise(r => { const t = setInterval(() => { if (ids.every(h => hexStates.get(h)?.ctSystem)) { clearInterval(t); r(); } }, 50); });
        selectedHexes.clear();

        const findHex = (pred) => ids.find(h => pred(hexStates.get(h).ctSystem));
        const hasSmallGG = (s) => (s.orbits || []).some(o => o.contents && o.contents.type === 'Gas Giant' && o.contents.size === 'Small');
        const hasCaptured = (s) => (s.capturedPlanets || []).length > 0;
        const hasFarWithBodies = (s) => (s.stars || []).some((st, i) => i > 0 && st.nestedSystem && ((st.nestedSystem.orbits || []).some(o => o.contents && o.contents.type !== 'Empty') || (st.nestedSystem.capturedPlanets || []).length > 0));
        const hasMPrimary = (s) => s.stars[0]?.type === 'M';
        const hasWorld = (s) => (s.orbits || []).some(o => o.contents && !/Gas Giant|Belt|Empty/.test(o.contents.type));

        return {
            first5: ids.slice(0, 5),
            mHex: findHex(hasMPrimary) || ids[5],
            smallGgHex: findHex(hasSmallGG),
            capturedHex: findHex(hasCaptured),
            farBodiesHex: findHex(hasFarWithBodies),
            moonHex: ids.find((h, i) => i >= 6 && hasWorld(hexStates.get(h).ctSystem)) || ids[6],
            beltHex: ids[7],
            driftHex: ids[8],
            regenHex: ids[9]
        };
    });

    console.log('CT pool:', pool);

    // ── D.1: Zero-edit Preview + Save on 5 fresh CT systems ──────────────────
    console.log('\n[D.1] Zero-edit Preview + Save on 5 fresh CT systems');
    {
        const res = await page.evaluate((hs) => {
            const diffs = [];
            for (const h of hs) {
                window.__closeEditor();
                const before = window.__ctSnapshot(hexStates.get(h).ctSystem);
                SystemEditor.openEdit(h);
                window.__btn('Preview');
                window.__btn('Save');
                const after = window.__ctSnapshot(hexStates.get(h).ctSystem);
                const bStr = JSON.stringify(before);
                const aStr = JSON.stringify(after);
                if (bStr !== aStr) {
                    // Find specific field diffs
                    const itemDiffs = [];
                    if (before.hzOrbit !== after.hzOrbit) itemDiffs.push(`hzOrbit: ${before.hzOrbit} -> ${after.hzOrbit}`);
                    if (JSON.stringify(before.stars) !== JSON.stringify(after.stars)) {
                        itemDiffs.push(`stars: ${JSON.stringify(before.stars)} -> ${JSON.stringify(after.stars)}`);
                    }
                    if (before.bodies.length !== after.bodies.length) {
                        itemDiffs.push(`bodyCount: ${before.bodies.length} -> ${after.bodies.length}`);
                    }
                    const len = Math.min(before.bodies.length, after.bodies.length);
                    for (let i = 0; i < len; i++) {
                        const bb = before.bodies[i], ab = after.bodies[i];
                        for (const k of Object.keys(bb)) {
                            if (JSON.stringify(bb[k]) !== JSON.stringify(ab[k])) {
                                itemDiffs.push(`body[${i}](${bb.name || bb.type}).${k}: ${JSON.stringify(bb[k])} -> ${JSON.stringify(ab[k])}`);
                            }
                        }
                    }
                    diffs.push({ hex: h, itemDiffs });
                }
            }
            return diffs;
        }, pool.first5);

        assert(res.length === 0, 'D.1 Zero-edit Preview + Save changes nothing on 5 fresh CT systems',
            res.length ? JSON.stringify(res, null, 2) : '5/5 identical');
    }

    // ── D.2: Star type change M0 V -> F2 V ───────────────────────────────────
    console.log('\n[D.2] Star type change M0 V -> F2 V');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const pCard = panel.querySelector('details[data-primary-star]');
            const setSel = (lblText, val) => {
                const lbl = [...pCard.querySelectorAll('label')].find(l => l.textContent.trim() === lblText);
                const sel = lbl.nextElementSibling;
                sel.value = val;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
            };
            // First set M0 V, Preview, then change to F2 V, Save
            setSel('Type:', 'M'); setSel('Subtype:', '0'); setSel('Class:', 'V');
            window.__btn('Preview');
            setSel('Type:', 'F'); setSel('Subtype:', '2'); setSel('Class:', 'V');
            window.__btn('Save');
            const sys = hexStates.get(h).ctSystem;
            const st = sys.stars[0];
            const expMass = CT_StellarEngine.starMass('V', 'F2');
            const expLum  = CT_StellarEngine.starLuminosity('V', 'F2');
            const expHz   = (window.CT_DATA && window.CT_DATA.ZONE_H_TABLE && window.CT_DATA.ZONE_H_TABLE['V'] && window.CT_DATA.ZONE_H_TABLE['V']['F2']) ?? 5;
            return {
                star: { name: st.name, type: st.type, decimal: st.decimal, size: st.size, mass: st.mass, luminosity: st.luminosity, temp: st.temp },
                hzco: sys.hzco,
                expMass, expLum, expHz
            };
        }, pool.mHex);

        const ok = res.star.type === 'F' && res.star.decimal === 2 && res.star.size === 'V' &&
                   res.star.mass === res.expMass && res.star.luminosity === res.expLum &&
                   res.hzco === res.expHz && (res.star.temp === undefined || res.star.temp === null);
        assert(ok, 'D.2 M0 V -> F2 V sets decimal=2, CT mass/lum, hzOrbit=5, blank temp',
            `got=${JSON.stringify(res.star)}, hzco=${res.hzco} (exp mass=${res.expMass}, lum=${res.expLum}, hz=${res.expHz})`);
    }

    // ── D.3: No +Comp button; +Secondary offers only Close and Far roles ─────
    console.log('\n[D.3] No +Comp button; +Secondary offers only Close and Far roles');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const hasCompBtn = [...panel.querySelectorAll('button')].some(b => b.textContent.trim() === '+Comp' && b.offsetParent !== null);
            const hasSecBtn  = [...panel.querySelectorAll('button')].some(b => b.textContent.trim() === '+Secondary' && b.offsetParent !== null);
            window.__btn('+Secondary');
            const roleSels = [...panel.querySelectorAll('select')].filter(s => s.previousElementSibling?.textContent.trim() === 'Role:');
            const lastRoleSel = roleSels[roleSels.length - 1];
            const roles = lastRoleSel ? [...lastRoleSel.options].map(o => o.value) : [];
            window.__closeEditor();
            return { hasCompBtn, hasSecBtn, roles };
        }, pool.mHex);

        assert(!res.hasCompBtn && res.hasSecBtn && JSON.stringify(res.roles) === JSON.stringify(['Close', 'Far']),
            'D.3 No +Comp button; +Secondary offers only Close and Far',
            `hasComp=${res.hasCompBtn}, hasSec=${res.hasSecBtn}, roles=${JSON.stringify(res.roles)}`);
    }

    // ── D.4: GG size Large <-> Small & zero-edit Save keeps Small GG ─────────
    console.log('\n[D.4] GG size Large <-> Small & zero-edit Save keeps Small GG');
    {
        if (!pool.smallGgHex) {
            assert(false, 'D.4 Found a CT hex with a Small Gas Giant', 'none in 40 hexes');
        } else {
            const res = await page.evaluate((h) => {
                window.__closeEditor();
                const findSgg = (sys) => (sys.orbits || []).map(o => o.contents).find(b => b && b.type === 'Gas Giant' && b.size === 'Small');
                const origSgg = findSgg(hexStates.get(h).ctSystem);
                const origOrbit = (hexStates.get(h).ctSystem.orbits || []).find(o => o.contents === origSgg).orbit;

                // Part A: zero-edit Save keeps Small GG as Small
                SystemEditor.openEdit(h);
                window.__btn('Preview');
                window.__btn('Save');
                const afterZero = (hexStates.get(h).ctSystem.orbits || []).find(o => o.orbit === origOrbit)?.contents;

                // Part B: switch Small -> Large -> Small
                SystemEditor.openEdit(h);
                const panel = document.getElementById('se-editor-panel');
                const findGgSizeSel = () => {
                    const rows = [...panel.querySelectorAll('details[data-body-id]')];
                    for (const r of rows) {
                        const orbInp = [...r.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
                        if (orbInp && parseFloat(orbInp.value) === origOrbit) {
                            const lbl = [...r.querySelectorAll('label')].find(l => l.textContent.trim() === 'Size:');
                            return lbl ? lbl.nextElementSibling : null;
                        }
                    }
                    return null;
                };
                const sel1 = findGgSizeSel();
                const origOpts = sel1 ? [...sel1.options].map(o => o.value) : [];
                const lgVal = origOpts.find(v => /GL|Large/i.test(v));
                const smVal = origOpts.find(v => /GS|Small/i.test(v));
                sel1.value = lgVal; sel1.dispatchEvent(new Event('change', { bubbles: true }));
                window.__btn('Preview');
                const asLarge = JSON.parse(JSON.stringify((hexStates.get(h).ctSystem.orbits || []).find(o => o.orbit === origOrbit)?.contents));

                const sel2 = findGgSizeSel();
                sel2.value = smVal; sel2.dispatchEvent(new Event('change', { bubbles: true }));
                window.__btn('Preview');
                const asSmall = JSON.parse(JSON.stringify((hexStates.get(h).ctSystem.orbits || []).find(o => o.orbit === origOrbit)?.contents));
                window.__closeEditor();

                return {
                    origSize: origSgg.size, origDiam: origSgg.diamKm,
                    afterZeroSize: afterZero?.size,
                    origOpts,
                    asLarge: { size: asLarge?.size, mass: asLarge?.mass, gravity: asLarge?.gravity, diamKm: asLarge?.diamKm },
                    asSmall: { size: asSmall?.size, mass: asSmall?.mass, gravity: asSmall?.gravity, diamKm: asSmall?.diamKm }
                };
            }, pool.smallGgHex);

            assert(res.afterZeroSize === 'Small',
                'D.4 Zero-edit Save keeps existing Small GG as Small', `afterZeroSize=${res.afterZeroSize}`);
            assert(res.asLarge.mass === 300 && res.asLarge.gravity === 2.5 && res.asSmall.mass === 50 && res.asSmall.gravity === 0.8 && res.asLarge.diamKm !== res.asSmall.diamKm,
                'D.4 GG Large <-> Small switches mass/gravity (300/2.5 <-> 50/0.8) and re-rolls diameter',
                `Large=${JSON.stringify(res.asLarge)}, Small=${JSON.stringify(res.asSmall)}`);
        }
    }

    // ── D.5: Seed size codes S and R on a new moon ───────────────────────────
    console.log('\n[D.5] Seed size codes S and R on a new moon');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            // Pick first world row with +Moon
            const worldRow = [...panel.querySelectorAll('details[data-body-id]')].find(r =>
                [...r.querySelectorAll('button')].some(b => b.textContent.trim() === '+Moon')
            );
            const bodyId = worldRow.dataset.bodyId;
            const clickAddMoon = () => {
                const r = panel.querySelector(`details[data-body-id="${bodyId}"]`);
                r.open = true;
                const btn = [...r.querySelectorAll('button')].find(b => b.textContent.trim() === '+Moon');
                btn.click();
            };
            const setLastMoonSize = (code) => {
                const r = panel.querySelector(`details[data-body-id="${bodyId}"]`);
                r.open = true;
                const spans = [...r.querySelectorAll('span')].filter(s => s.textContent.trim() === 'S' && s.nextElementSibling?.tagName === 'INPUT');
                const sInp = spans[spans.length - 1]?.nextElementSibling;
                if (!sInp) throw new Error('Moon size input not found');
                sInp.value = code;
                sInp.dispatchEvent(new Event('change', { bubbles: true }));
            };

            clickAddMoon();
            setLastMoonSize('S');
            clickAddMoon();
            setLastMoonSize('R');
            window.__btn('Save');

            const sys = hexStates.get(h).ctSystem;
            // Find the body with our moons (last two satellites)
            const allBodies = [];
            (sys.orbits || []).forEach(o => { if (o.contents) allBodies.push(o.contents); });
            (sys.capturedPlanets || []).forEach(p => allBodies.push(p));
            const sizesFound = allBodies.flatMap(b => (b.satellites || []).map(m => ({ host: b.name || b.type, size: m.size, type: m.type, uwp: m.uwp })));
            const hasS = sizesFound.some(x => x.size === 'S');
            const hasR = sizesFound.some(x => x.size === 'R' || x.type === 'Ring');
            return { hasS, hasR, tail: sizesFound.slice(-4) };
        }, pool.moonHex);

        assert(res.hasS && res.hasR, 'D.5 Seed size codes S and R on new moons accepted and kept', JSON.stringify(res.tail));
    }

    // ── D.6: Captured planet fixed/non-draggable/+World after it; Del★ Far companion ──
    console.log('\n[D.6] Captured planet & Del* on Far companion with bodies');
    {
        if (!pool.capturedHex) {
            assert(false, 'D.6 Found a CT hex with a captured planet', 'none in 40 hexes');
        } else {
            const res = await page.evaluate((h) => {
                window.__closeEditor();
                SystemEditor.openEdit(h);
                const panel = document.getElementById('se-editor-panel');
                const capOrb = hexStates.get(h).ctSystem.capturedPlanets[0].orbit;
                const rows = [...panel.querySelectorAll('details[data-body-id]')];
                // Find captured planet row (now editable with "(captured)" suffix)
                const capRow = rows.find(r => r.textContent.includes('(captured)'));
                const foundCapRow = !!capRow;
                const draggable = capRow ? capRow.draggable : null;
                const orbInput = capRow ? [...capRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling : null;
                const orbEditable = !!(orbInput && orbInput.tagName === 'INPUT' && !orbInput.readOnly && !orbInput.disabled);
                const initVal = orbInput ? parseFloat(orbInput.value) : null;

                // 1) Click +World on primary and verify it lands after the captured planet
                const maxBefore = Math.max(
                    ...(hexStates.get(h).ctSystem.orbits || []).filter(o => o.contents && o.contents.type !== 'Empty').map(o => o.orbit),
                    ...(hexStates.get(h).ctSystem.capturedPlanets || []).map(p => p.orbit)
                );
                const primaryAddWorld = [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === '+World' && b.offsetParent !== null);
                primaryAddWorld.click();
                const rowsAfter = [...panel.querySelectorAll('details[data-body-id]')];
                const newRow = rowsAfter.find(r => !rows.some(old => old.dataset.bodyId === r.dataset.bodyId));
                const newOrbInp = newRow ? [...newRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling : null;
                const newOrb = newOrbInp ? parseFloat(newOrbInp.value) : null;

                // 2) Edit that captured planet's fractional orbit (non-crossing, +0.2) and verify Preview updates it
                const capRow2 = [...panel.querySelectorAll('details[data-body-id]')].find(r => r.textContent.includes('(captured)'));
                const capBodyId = capRow2.dataset.bodyId;
                const orbInp2 = [...capRow2.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:').nextElementSibling;
                const typedTarget = parseFloat((initVal + 0.2).toFixed(3));
                orbInp2.value = String(typedTarget);
                orbInp2.dispatchEvent(new Event('change', { bubbles: true }));
                const afterTypedOrb = hexStates.get(h).ctSystem.capturedPlanets.find(p => p._id === capBodyId)?.orbit;

                // 3) Drag that captured planet inward onto the first body and Save
                const allRows3 = [...panel.querySelectorAll('details[data-body-id]')];
                const capRow3 = allRows3.find(r => r.dataset.bodyId === capBodyId);
                const firstRow = allRows3[0];
                const dt = new DataTransfer();
                capRow3.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
                firstRow.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
                firstRow.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
                capRow3.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
                window.__btn('Save');
                const afterDragCap = hexStates.get(h).ctSystem.capturedPlanets.find(p => p._id === capBodyId);
                return {
                    foundCapRow, capOrb, draggable, orbEditable, initVal, typedTarget, maxBefore, newOrb,
                    afterTypedOrb,
                    afterDragOrb: afterDragCap?.orbit,
                    afterDragAu: afterDragCap?.distAU
                };
            }, pool.capturedHex);

            assert(res.foundCapRow && res.draggable === true && res.orbEditable &&
                   Number.isInteger(res.newOrb) && res.newOrb > res.maxBefore &&
                   Math.abs(res.afterTypedOrb - res.typedTarget) < 1e-6 &&
                   res.afterDragOrb < res.initVal && res.afterDragAu > 0,
                'D.6 Captured planet orbit editable & draggable, +World lands on next integer slot after it',
                JSON.stringify(res));
        }

        // For Del* on Far companion with bodies: use generated one if found, else add Far companion +World, Save, then Del*
        {
            const targetHex = pool.farBodiesHex || pool.mHex;
            const res = await page.evaluate(({ h, hadGenerated }) => {
                window.__closeEditor();
                if (!hadGenerated) {
                    // Add a Far companion with a world, Save first so we test deleting a saved Far companion with bodies
                    SystemEditor.openEdit(h);
                    const panel = document.getElementById('se-editor-panel');
                    window.__btn('+Secondary');
                    const comps = [...panel.querySelectorAll('details[data-star-id]')];
                    const lastComp = comps[comps.length - 1];
                    lastComp.open = true;
                    const roleSel = [...lastComp.querySelectorAll('select')].find(s => s.previousElementSibling?.textContent.trim() === 'Role:');
                    roleSel.value = 'Far';
                    roleSel.dispatchEvent(new Event('change', { bubbles: true }));
                    // Add a world to the Far companion
                    const comps2 = [...panel.querySelectorAll('details[data-star-id]')];
                    const farComp = comps2.find(c => c.querySelector('summary')?.textContent.includes('Far:')) || comps2[comps2.length - 1];
                    const addW = [...farComp.querySelectorAll('button')].find(b => b.textContent.trim() === '+World');
                    addW.click();
                    window.__btn('Save');
                }
                const starsBefore = hexStates.get(h).ctSystem.stars.length;
                const nestedBodiesBefore = hexStates.get(h).ctSystem.stars.slice(1).reduce((acc, st) =>
                    acc + ((st.nestedSystem?.orbits || []).filter(o => o.contents && o.contents.type !== 'Empty').length), 0);
                SystemEditor.openEdit(h);
                const panel = document.getElementById('se-editor-panel');
                const compsOpen = [...panel.querySelectorAll('details[data-star-id]')];
                const farCompOpen = compsOpen.find(c => c.querySelector('summary')?.textContent.includes('Far:')) || compsOpen[compsOpen.length - 1];
                const delBtn = farCompOpen ? [...farCompOpen.querySelectorAll('button')].find(b => b.textContent.trim() === 'Del★' && b.offsetParent !== null) : null;
                if (!delBtn) return { foundBtn: false };
                delBtn.click();
                const warnText = window.__dismissWarn();
                window.__btn('Save');
                const starsAfter = hexStates.get(h).ctSystem.stars.length;
                return { foundBtn: true, hadGenerated, starsBefore, nestedBodiesBefore, starsAfter, warnText };
            }, { h: targetHex, hadGenerated: !!pool.farBodiesHex });

            assert(res.foundBtn && res.nestedBodiesBefore > 0 && res.starsAfter === res.starsBefore - 1,
                'D.6 Del* on Far companion with bodies deletes star cleanly',
                `stars ${res.starsBefore}->${res.starsAfter}, nestedBodies=${res.nestedBodiesBefore}, dlg="${(res.warnText || '').slice(0, 70)}"`);
        }
    }

    // ── D.7: +Belt then Fill & Save ──────────────────────────────────────────
    console.log('\n[D.7] +Belt then Fill & Save');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const beforeIds = new Set([...panel.querySelectorAll('details[data-body-id]')].map(r => r.dataset.bodyId));
            // Click primary's +Belt (first visible +Belt)
            const addBeltBtn = [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === '+Belt' && b.offsetParent !== null);
            addBeltBtn.click();
            const beltRow = [...panel.querySelectorAll('details[data-body-id]')].find(r => !beforeIds.has(r.dataset.bodyId));
            const orbInp = [...beltRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
            const beltOrb = parseFloat(orbInp.value);
            window.__btn('Save');
            const sys = hexStates.get(h).ctSystem;
            const slot = (sys.orbits || []).find(o => o.orbit === beltOrb);
            const b = slot?.contents;
            const allBelts = (sys.orbits || []).filter(o => o.contents && /Belt/i.test(o.contents.type)).map(o => ({ orbit: o.orbit, type: o.contents.type, size: o.contents.size, uwp: o.contents.uwp }));
            const nestedBelts = (sys.stars || []).slice(1).flatMap(st => (st.nestedSystem?.orbits || []).filter(o => o.contents && /Belt/i.test(o.contents.type)).map(o => ({ orbit: o.orbit, type: o.contents.type, size: o.contents.size, uwp: o.contents.uwp })));
            return { beltOrb, type: b?.type, size: b?.size, uwp: b?.uwp, allBelts, nestedBelts, orbitNums: (sys.orbits || []).map(o => o.orbit) };
        }, pool.beltHex);

        assert(res.size === 0 && typeof res.uwp === 'string' && res.uwp.length >= 9,
            'D.7 +Belt then Fill & Save gives size 0 and a valid UWP', JSON.stringify(res));
    }

    // ── D.8: Add a moon to a world, Preview, Save, reopen ────────────────────
    console.log('\n[D.8] Add a moon to a world, Preview, Save, reopen');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const worldRow = [...panel.querySelectorAll('details[data-body-id]')].find(r =>
                [...r.querySelectorAll('button')].some(b => b.textContent.trim() === '+Moon') &&
                !/Gas Giant|Belt/.test(r.querySelector('summary')?.textContent || '')
            );
            worldRow.open = true;
            const orbInp = [...worldRow.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
            const hostOrb = parseFloat(orbInp.value);
            const btn = [...worldRow.querySelectorAll('button')].find(b => b.textContent.trim() === '+Moon');
            btn.click();
            window.__btn('Preview');
            window.__btn('Save');

            // Reopen and save again or inspect saved moon
            const slot = (hexStates.get(h).ctSystem.orbits || []).find(o => o.orbit === hostOrb);
            const moons = slot?.contents?.satellites || [];
            const m = moons[moons.length - 1];

            SystemEditor.openEdit(h);
            const reopenedOpen = !!document.getElementById('se-editor-panel');
            window.__closeEditor();

            return {
                hostOrb, reopenedOpen,
                moon: m ? {
                    name: m.name, size: m.size, pd: m.pd, distAU: m.distAU,
                    gravity: m.gravity, mass: m.mass, temperature: m.temperature,
                    rotationPeriod: m.rotationPeriod, axialTilt: m.axialTilt
                } : null
            };
        }, pool.moonHex);

        const m = res.moon;
        const ok = m && m.pd != null && m.gravity != null && m.mass != null &&
                   m.temperature != null && m.rotationPeriod != null && m.axialTilt != null;
        assert(ok && res.reopenedOpen,
            'D.8 Added CT moon has distance(pd), gravity, mass, temperature, rotation, tilt',
            JSON.stringify(m));
    }

    // ── D.9: Order-dependent drift on new worlds ─────────────────────────────
    console.log('\n[D.9] Fill in several new worlds in different order, Preview between each');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const initialCount = panel.querySelectorAll('details[data-body-id]').length;
            window.__btn('+World');
            window.__btn('+World');
            window.__btn('+World');
            window.__btn('Preview');

            const getNewWorlds = () => {
                const sys = hexStates.get(h).ctSystem;
                const rows = [...document.querySelectorAll('#se-editor-panel details[data-body-id]')].slice(initialCount);
                return rows.map(r => {
                    const orbInp = [...r.querySelectorAll('label')].find(l => l.textContent.trim() === 'Orbit #:')?.nextElementSibling;
                    const orb = parseFloat(orbInp.value);
                    const b = (sys.orbits || []).find(o => o.orbit === orb)?.contents;
                    return { id: r.dataset.bodyId, orb, uwp: b?.uwp, diamKm: b?.diamKm, mass: b?.mass };
                });
            };

            const snap1 = getNewWorlds();
            // Edit 3rd new world's name, Preview
            const editRowSeed = (idx, seedFieldTitle, val) => {
                const rows = [...document.querySelectorAll('#se-editor-panel details[data-body-id]')].slice(initialCount);
                const r = rows[idx];
                r.open = true;
                const inp = [...r.querySelectorAll('input')].find(i =>
                    i.previousElementSibling?.textContent.trim() === seedFieldTitle || i.placeholder === seedFieldTitle
                );
                if (!inp) throw new Error('Seed input not found: ' + seedFieldTitle);
                inp.value = val;
                inp.dispatchEvent(new Event('change', { bubbles: true }));
            };

            editRowSeed(2, 'S', '7');
            window.__btn('Preview');
            const snap2 = getNewWorlds();

            editRowSeed(0, 'A', '6');
            window.__btn('Preview');
            const snap3 = getNewWorlds();

            window.__closeEditor();
            return { snap1, snap2, snap3 };
        }, pool.driftHex);

        // Editing world 2 must not change worlds 0 or 1; editing world 0 must not change worlds 1 or 2
        const w01Stable = res.snap1[0].uwp === res.snap2[0].uwp && res.snap1[1].uwp === res.snap2[1].uwp;
        const w12Stable = res.snap2[1].uwp === res.snap3[1].uwp && res.snap2[2].uwp === res.snap3[2].uwp;
        assert(w01Stable && w12Stable,
            'D.9 Rolled stats do not jump between new CT worlds across out-of-order edits/Previews',
            `snap1=${JSON.stringify(res.snap1.map(x=>x.uwp))} -> snap2=${JSON.stringify(res.snap2.map(x=>x.uwp))} -> snap3=${JSON.stringify(res.snap3.map(x=>x.uwp))}`);
    }

    // ── D.10: ↻ on a CT body ─────────────────────────────────────────────────
    console.log('\n[D.10] Regenerate (↻) on a CT body');
    {
        const res = await page.evaluate((h) => {
            window.__closeEditor();
            const before = JSON.stringify(window.__ctSnapshot(hexStates.get(h).ctSystem));
            SystemEditor.openEdit(h);
            const panel = document.getElementById('se-editor-panel');
            const regenBtn = [...panel.querySelectorAll('button')].find(b => b.textContent.trim() === '↻');
            if (!regenBtn) return { foundBtn: false };
            regenBtn.click();
            const dlgText = window.__dismissWarn();
            window.__closeEditor();
            const after = JSON.stringify(window.__ctSnapshot(hexStates.get(h).ctSystem));
            return { foundBtn: true, dlgText, unchanged: before === after };
        }, pool.regenHex);

        assert(res.foundBtn && /Regeneration is only available for MgT2E systems/i.test(res.dlgText || '') && res.unchanged,
            'D.10 ↻ on CT body shows MgT2E-only dialog and changes nothing',
            `dlg="${res.dlgText}", unchanged=${res.unchanged}`);
    }

    assert(page.errors.length === 0, 'Zero page/console errors', page.errors.join(' | '));
    console.log(`\nSummary: ${passed} passed, ${failed} failed`);
    await browser.close();
    process.exit(failed > 0 ? 1 : 0);
})();
