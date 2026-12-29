'use strict';
// World Details warns when UWP digits change and the trade codes don't (v0.24.0 item 8), and never
// changes the codes itself. Usage (from the repo root): node utilities/trade_code_warning_check.js
const path = require('path');
const { run, OUT } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  const ok = (id, c, d) => rec(id, c ? 'PASS' : 'FAIL', JSON.stringify(d === undefined ? '' : d));
  await H.load('sectors/solo_6_2026_11_15.json');
  const shown = () => page.isVisible('#edit-trade-codes-warning');
  const main = () => page.evaluate(h => { const s = hexStates.get(h), d = s.rttData || s.t5Data || s.mgt2eData || s.ctData; return { uwp: d.uwp, codes: d.tradeCodes }; }, hex);
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.toast')].pop().textContent);
  const hexes = await page.evaluate(() => {
    const l = [...hexStates.entries()].filter(([, s]) => canOpenHexEditor(s)), first = f => (l.find(([, s]) => f(s)) || [])[0];
    // An MgT2E-only world, as La Libertad became: this save has none, so one is made from another hex
    const [mgtOnly, m] = l.filter(([, s]) => s.t5Data && s.mgtSystem && (s.t5Data.tradeCodes || []).length)[1];
    m.mgt2eData = Object.assign({}, m.mgt2eData, m.t5Data); delete m.t5Data;
    return { t5: first(s => s.t5Data && s.t5Data.tradeCodes && s.t5Data.tradeCodes.length), mgt: mgtOnly };
  });
  let hex;
  for (const [kind, h] of Object.entries(hexes)) {
    if (!h) { console.log(`   no ${kind} mainworld in this save`); continue; }
    hex = h;
    await page.evaluate(h => openHexEditor(h), hex); await page.waitForTimeout(150);
    const before = await main(), pop = +await page.inputValue('#edit-pop'), next = String(pop === 5 ? 6 : 5);
    ok(`${kind}: none on opening`, !await shown(), hex);
    await page.fill('#edit-starport', 'E'); await page.fill('#edit-name', 'Renamed');
    ok(`${kind}: none for the name or starport`, !await shown());
    await page.fill('#edit-pop', next); ok(`${kind}: shown once a digit changes`, await shown());
    await page.locator('#edit-trade-codes').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(OUT, `trade_codes_${kind}.png`) });
    await page.fill('#edit-pop', String(pop)); ok(`${kind}: gone when the digit is put back`, !await shown());
    await page.fill('#edit-pop', next); await page.evaluate(() => saveHexEditorChanges());
    const saved = await main();
    ok(`${kind}: saved, codes untouched, warning stays`, saved.uwp !== before.uwp && saved.codes.join() === before.codes.join() && await shown() && /not changed/.test(await toast()), [before, saved]);
    await page.fill('#edit-trade-codes', 'As Lo'); ok(`${kind}: gone once the codes are edited`, !await shown());
    await page.evaluate(() => saveHexEditorChanges());
    ok(`${kind}: edited codes saved, usual message`, (await main()).codes.join() === 'As,Lo' && !await shown() && /successfully/.test(await toast()));
    await page.fill('#edit-tl', '3'); ok(`${kind}: warns again for a later change`, await shown());
    await page.evaluate(() => { closeHexEditor(); }); await page.evaluate(h => openHexEditor(h), hex); ok(`${kind}: none after reopening`, !await shown());
    await page.evaluate(() => closeHexEditor());
  }
  const real = errs.filter(e => !/^DIALOG/.test(e));
  ok('no page errors', !real.length, real);
});
