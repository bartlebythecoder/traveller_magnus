// Generates one subsector per edition in sector 18 (A=MgT2E, B=CT, C=T5, D=RTT, E=AoW)
// for the v0.22.0 checks. Copied from the 2026-12-15 run.
// Page-side helper source: generate one subsector per edition in sector 18.
module.exports.GEN_SRC = `async () => {
  setRandomSeed('TravellerMagnus');
  const plan = [['A','runMgT2EBottomUpMacro'],['B','runCTBottomUpMacro'],['C','runT5Macro'],['D','runRTTMacro'],['E','runAoWMacro']];
  const out = {};
  for (const [sub, fn] of plan) {
    selectedHexes.clear();
    for (let q = 0; q < gridWidth * 32; q++) for (let r = 0; r < gridHeight * 40; r++) {
      const id = getHexId(q, r); if (id && id.startsWith('18-' + sub + '-')) selectedHexes.add(id);
    }
    const before = hexStates.size;
    try { await window[fn](false); } catch (e) { out[sub] = 'ERR ' + e; continue; }
    await new Promise(r => setTimeout(r, 2500));
    out[sub] = fn + ' sel=' + selectedHexes.size;
  }
  selectedHexes.clear();
  return out;
}`;
