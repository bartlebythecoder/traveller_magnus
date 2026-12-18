// v0.22.0 test-plan check: Jump Map dialog reuses its search while open, clears it on close.
// Copied from the 2026-12-15 run; results are in directives/v0220_test_plan.md.
// Usage (from the repo root): node utilities/v0220_jump_dialog_check.js
const { run } = require('./v0220_harness.js');
run(async H => {
  const { page, rec, errs } = H;
  await H.load('sectors/solo_6_2026_11_15.json');
  const r = await page.evaluate(async () => {
    const out = {};
    // reference results without the dialog (no reuse)
    const ref = (h, d, j) => JSON.stringify(JumpMap.computeJumpData(h, d, j).worlds);
    const refA = ref('18-J-1226', 4, 2), refB = ref('18-J-1226', 6, 3);
    out.noDialogFresh = JumpMap.computeJumpData('18-J-1226', 4, 2) !== JumpMap.computeJumpData('18-J-1226', 4, 2);
    JumpMap.open('18-J-1226');
    await new Promise(r => setTimeout(r, 300));
    const a1 = JumpMap.computeJumpData('18-J-1226', 4, 2), a2 = JumpMap.computeJumpData('18-J-1226', 4, 2);
    out.reusedWhileOpen = a1 === a2;
    out.sameAsFresh = JSON.stringify(a1.worlds) === refA;
    out.otherOptsDiffer = JSON.stringify(JumpMap.computeJumpData('18-J-1226', 6, 3).worlds) === refB;
    // drive real controls: highlight mode, ring lines, distance
    const modal = document.querySelector('#jump-map-modal') || document.querySelector('[id*="jump-map"]');
    out.modal = !!modal;
    const sel = modal && modal.querySelector('select');
    if (sel) { sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length; sel.dispatchEvent(new Event('change')); }
    const nums = modal ? [...modal.querySelectorAll('input[type=number]')] : [];
    if (nums[0]) { nums[0].value = '7'; nums[0].dispatchEvent(new Event('change')); }
    for (const cb of modal ? modal.querySelectorAll('input[type=checkbox]') : []) { cb.click(); }
    await new Promise(r => setTimeout(r, 300));
    JumpMap.close();
    out.closedFresh = JumpMap.computeJumpData('18-J-1226', 4, 2) !== JumpMap.computeJumpData('18-J-1226', 4, 2);
    out.isOpenAfter = JumpMap.isOpen();
    return out;
  });
  const ok = r.noDialogFresh && r.reusedWhileOpen && r.sameAsFresh && r.otherOptsDiffer && r.modal && r.closedFresh && !r.isOpenAfter;
  rec('Jump Map dialog reuse', ok ? 'PASS' : 'FAIL', JSON.stringify(r));
  rec('jm4 errors', errs.length ? 'FAIL' : 'PASS', errs.join('|').slice(0, 300));
});
