# PROJECT AS ABOVE, SO BELOW - Feature Manifest

## WHAT THIS DOCUMENT IS FOR — read this before you read anything else

**This manifest exists for one reason: to bring an AI agent back up to speed after its context
has been cleared.** It is written for a reader who knows nothing about this project and is
about to change its code.

**It is NOT a project history, a changelog, or a record of work done.** `changelog.md`,
`README.md` and git history are the record. This is not.

It holds exactly **two kinds of item**:

1. **Past items that still matter today.** A design decision that constrains what you are
   allowed to change; a trap that will cost a session if it is rediscovered the hard way; an
   issue that is still open. A closed bug belongs here only if its LESSON still binds.
2. **Future items already agreed.** Work that has been decided on and not yet done, with
   enough context to start it without re-asking.

**Everything else must be deleted.** If an item is closed and has no bearing on any future
decision, remove it — do not strike it through, do not keep it "for the record". Strikethrough
is reserved for the rare case where the crossing-out IS the lesson: a retracted false alarm
that would otherwise be "fixed" again, or a design-spec line marked *do not implement this*.

**The test to apply whenever you are tempted to keep something:** *would an agent who has never
seen this project make a worse decision tomorrow without it?* If no, it goes. Length is a cost
paid by every future session, so prune as you work — leaving stale content in place is a defect
in this document, not a neutral act.

**So: an item still written down here is an item still live.**

---
**Version:** **v0.24.0** (released, dated 2026-12-29; banner "Orrery shows elliptical orbits"): elliptical orbits,
changelog item 1 (§0.0.D open item 16), the tilted orrery, item 2 (open item 18), real faces, item 3 (open item 17), and inclined and retrograde worlds, item 4 (open item 19), hand-set star inclination, item 5 (open item 20), the Simple orbits switch, item 6 (open item 21), objects on orbits, item 7 (open item 22), the trade code reminder in World Details, item 8 (§0.0), and regional maps that follow the T5 painting, items 9 and 10 (§0.0). Version strings match everywhere. Before it, **v0.23.0** (released, dated 2026-12-23; banner "New: Interplanetary Distances"): the orrery Distances window
(§0.0.D open item 15), v0.22.0
(2026-12-18) and **v0.21.1** (dated 2026-12-13; banner "Updated World
Images"). Changelog and
README `### [v0.21.1] - 2026-12-13`, items 1–41, identical. All three are released
(Sean commits by hand; ask him what is committed). **System Editor test plan (Sections A–F) is
100% complete** (`directives/system_editor_test_plan.md`, §0.0 below).
**v0.21.0 "Updated World Images"** (dated 2026-12-07, **released and committed**): the World Look
picker, the **v4 Flowing rivers** look and the MgT2E tidal-lock split, plus Ea worlds, star
tides, residual seismic stress, orrery no-overlap, the FAQ link and the editor life-profile fix.
**v4 is now frozen** like v1–v3 (style ruling 3): any change to how a world looks needs a v5 and
Sean's ruling.
**v0.20.1** (dated 2026-12-04, shipped) was the **zooming updates**: orrery → globe → regional
map, breadcrumb trail, usage counter, places on the globe (§0.0.D "TWO VIEW FEATURES").
**v0.20.0** (2026-12-02, shipped) was **World Places release 1**
(`directives/world_places_spec.md`). Earlier releases:
**v0.19.0.2** (2026-11-28: terrain field version 3, corrected regional terrain), **v0.19.0.1** (2026-11-24: Expand
trade-code options, Expand replaces the whole system, System Editor fixes) and **v0.19.0**
(2026-11-19: wiki-published systems, MgT2E System Editor fixes and rings). Earlier: v0.18.3
(2026-11-14) map legends; v0.18.2 (2026-11-10) climate-coded world images, T5 Tz
hemispheres, very large maps, Custom OTU Import; v0.18.1.4.1 / v0.18.1.4 (2026-11-08) export hex
grids, white-background images, subsector names, T5 satellites and climate; v0.18.1.3
(2026-10-19) one System Sheet per star, orrery GIFs, neighbourhood import; v0.18.1.2
(2026-10-01) sheet/orrery/both export choice; v0.18.1.1 (2026-09-25) the System Sheet; v0.18.1
(2026-09-24); v0.18.0 (2026-09-20) regional terrain; v0.17.2–v0.17.5 (08-19 → 09-11) routes;
v0.17.0 / v0.17.0.1 (08-03 / 08-04) exports.
**Architecture Standard:** The "Sean Protocol" (Directives -> Orchestration -> Execution)

---

## 0.0 COLD START — read this first (updated 2026-12-29)

**v0.24.0 is released** (dated 2026-12-29; first dated 2026-12-24): elliptical orbits, the tilted view and the worlds' real
faces in the orrery, and inclined and retrograde worlds, are built, checked and in the changelog and hand-set star inclination and the Simple orbits switch too (§0.0.D open items 16 to 21).
**Objects on orbits were added to it on 2026-12-27 (item 22, changelog item 7), and the same day put into Referee exports, never
players' ones. All four parts of the export check PASSED again after both.** **`v0220_export_check.js` PASSED on
v0.24.0 (2026-12-24):** HTML (GM) and Obsidian (players') exports of Solo 6 subsector A, byte-identical at all three window
sizes, with sheets only and with orrery images (24). It used to export sheets only, so it never covered orrery images: pass
`both`. Run `sheet html`, `sheet obs`, `both html` and `both obs` at the same time (under 3 minutes for all four). Still ask Sean first.

**Regional maps that follow the T5 painting (BUILT 2026-12-28, full version chosen by Sean) are part of v0.24.0: changelog items
9 and 10. Ruling (Sean, 2026-12-29): last entries of v0.24.0, not a new version; its date moved from 2026-12-24 to
2026-12-29.** As-built notes, rulings and the check: `directives/world_hex_editor_spec.md` §7.1; check script
`utilities/regional_edits_check.js`. `regional_baseline` was run: nothing changed on unpainted worlds (field version 2),
and its out-of-date hashes were re-recorded with Sean's OK (why: "The baseline map" in §0.0.D, v0.19.0.2).

**NEXT STEP FOR A FRESH CHAT:** nothing is left to build for v0.24.0. Candidates, none scheduled (OPEN ITEMS in §0.0.D): 12 (MgT2E anomalous worlds to the WBH; two questions for Sean
first), 13 (T5 moons sharing an orbit letter, orrery only), 14 (CT/T5 `↻` in Edit System), and later
World Hex Editor phases (a standalone T5 hex export, the Navigator port).

**v0.23.0 is released** (the orrery Distances window, item 15). `v0220_export_check` was not run on it
(Sean chose to skip it, 2026-12-23).

**v0.21.1 is released and committed** (changelog dated 2026-12-13): System Editor fixes and the
orrery zoom fixes, items 1–41. Its rulings are in §0.0.D "v0.21.1" and still bind.

**v0.22.0 is released** (dated 2026-12-18). It holds the T5 World Hex Editor ("Edit Terrain (T5 Grid)"; spec and rulings D1–D10
in `directives/world_hex_editor_spec.md`), the Jump Map (`js/jump_map.js`), the linear orrery fix and
the browser zoom fix: `changelog.md` / `README.md` "[v0.22.0] - 2026-12-18" items 1–4 (identical
copies).

**Where v0.22.0 stands (2026-12-18):**
* The v0.22.0 test plan (`directives/v0220_test_plan.md`) has been run and **every finding is fixed
  or ruled on** (rulings in §0.0.D "T5 WORLD HEX EDITOR"). Fixes to work not yet released get **no
  changelog entries** (Sean, 2026-12-15).
* **Checks:** `utilities/v0220_*_check.js` (how to run: "v0.22.0 checks" in §0.0.D). On 2026-12-18
  `v0220_export_check.js` PASSED (HTML and Obsidian exports byte-identical at 800×600, 200% zoom and
  1600×1200, no errors) and `v0220_hex_editor_check.js` passes every row (its B.2.7 test fault is fixed).
* **`faq.md` updated 2026-12-18:** a new opening section "Before you start: keep your Generation Seed";
  question 22 "How do I make a jump map?"; question 23 "Can I change a world map?" (Sean's framing: pick
  a T5 symbol per hex, click Update World Image, get a new world; say "change", not "paint"); "Does the
  app track me?" moved to the end as question 24 (code comments, `worker/`, and the v0.20-era changelog
  entry and its README copy now say "question 24").
* **`help_orrery.md` (new, Sean, 2026-12-29):** the orrery's full help, moved out of `faq.md` question 9, which now holds only the
  basics and links to it. Document new orrery, globe, System Sheet and GIF features there. FAQ question numbers are unchanged; its
  contents list is grouped under headings, with the numbers in the link text.
* **Solo Six preset replaced again (Sean, 2026-12-29):** `sectors/solo_6.json` + `js/solo_6_data.js` are now a copy of
  `sectors/traveller_map_2026_12_28.json` (v0.24.0, same seed). Only five hexes differ from the 2026-12-27 preset below: objects on
  orbits in 18-J-0926 and 18-J-1324, places in 18-J-1425 and 18-J-1428, T5 terrain edits in 18-J-1428 (Romentino) and
  18-J-1626 (Csabai). It keeps La Libertad's corrected trade codes. Loaded with the preset button in the app, no errors.
  **Keep `traveller_map_2026_12_28.json` (Sean, 2026-12-29)** as the v0.24.0 old save for later load tests: it holds objects on
  orbits, places and T5 terrain edits, and stays put when `solo_6.json` is next replaced.
* **The 2026-12-27 preset (Sean):** it was
  Sean's v0.24.0 La Libertad update (only 18-J-0926 and 18-J-1226 differ from the v0.22.0 preset of 2026-12-15). It holds two
  objects on orbits (Spiderweb, Vargholm). **La Libertad's trade codes were corrected in the preset (Sean, 2026-12-27):** Ba and Lt
  removed, Lo added, so `D000316-9` is now `As Lo Va`. His downloaded `traveller_map_la_libertad.json` still has the old codes, so
  don't rebuild the preset from it. The old codes stayed because World Details
  saves the Trade Codes box as it is and never recalculates it. **Ruling (Sean, 2026-12-27): keep that, with a warning only,**
  no recalculating: `_syncTradeCodeWarning` in `js/hex_editor.js`, changelog item 8, shown when digits change and the codes
  don't. Check: `node utilities/trade_code_warning_check.js` (seconds). To replace the
  preset: copy the save over `sectors/solo_6.json`, then run `utilities/convert_solo6.ps1`. The v0.18.3 old save is `sectors/solo_6_2026_11_15.json`; never use `solo_6.json` as an old save.

**v4 world images are frozen** now that v0.21.0 has shipped: anything that changes how a world
image looks touches a renderer input or the terrain field, so read §0.0.A and `terrain_spec.md`
§3 first, keep v1–v4 byte-identical, and ask Sean before starting (it needs a v5). Navigator has
ported v4 as of `05be3ac`. (The World Hex Editor's edits leave unedited worlds byte-identical, so
it needed no v5.)

**IF YOU ARE STARTING FRESH, READ IN THIS ORDER:**

1. **§0.0.D below** — the handoff: v0.22.0 and v0.21.1 at the top, then the OPEN ITEMS and the rulings that
   still bind (v0.21.0's world look and tidal rulings, v0.20.x places, v0.19.0.2's field
   version 3, v0.19.0/v0.19.0.1, v0.18.3, v0.18.2 and Sean's T5 rulings). For System Editor
   work, also **§0–§4 at the end** and `directives/system_editor_test_plan.md`.
2. **§0.0.C / `directives/system_sheet_spec.md`** — before touching the System Sheet or the
   exporters' system images.
3. **§0.0.B** — the design rulings and traps behind the sheet that still bind.
4. **`directives/terrain_spec.md`** (§0.0.A points into it) before touching anything that
   draws a world.
5. **§0–§4 at the end** before touching the System Editor or bringing RTT/AoW online in it.

**ASK QUESTIONS ONE AT A TIME, IN THEIR OWN MESSAGE OR THE QUESTION TOOL.** Sean, 2026-09-23:
*"Please don't ask me questions or things that need clarification in the body of a large
response I will miss them"*, and *"answers to some questions might result in new or different
questions."* **The working pattern that worked all through 2026-09-23/24:** state the problem
with measured numbers, give ONE recommendation, ask with the question tool, build it, verify it
(verify + sweep + a render you actually look at), then present the next decision.

**Three things to know before you touch anything:**

1. **The terrain field version flag is the most dangerous thing in this codebase.** World
   images are never stored — they are recomputed from the seed on every view — so changing the
   field silently redraws every world in every sector anyone has ever saved. **Version 1 is
   frozen for good.** Read `terrain_spec.md` §3 (the field version) before editing anything under
   `js/terrain_*` or `js/planet_renderer.js`, and run `utilities/verify_field_v1.html`
   afterwards. (Changing a renderer INPUT — as the CT temperature ruling did — changes what a
   world looks like without touching the field. It needs Sean's ruling, not a version bump.)
2. **Route *forcing* was designed in full and then dropped** (2026-08-19 → 08-27). Older
   parts of this document and of `route_partial_spec.md` still carry its reasoning. §0.0.2
   says plainly what was built instead. Do not resurrect forcing without asking Sean.
3. **Git is Sean's — never touch it, not even to read.** He stages and commits everything
   himself. **Do not record commit hashes or the commit position in this document.** If you
   need to know what is committed, ask him.

### 0.0.D HANDOFF — v0.24.0 and earlier released, with regional maps that follow the T5 painting in v0.24.0 (next steps in §0.0; updated 2026-12-29). START HERE.

#### v0.22.0 (released 2026-12-18) and v0.21.1 (released 2026-12-13) — the v0.22.0 bullets come first

* **T5 WORLD HEX EDITOR — PHASE 1 BUILT & VERIFIED (2026-12-14, WH1–WH6 complete; v0.22.0 changelog item 1):**
  * **Full spec & rulings (D1–D10):** `directives/world_hex_editor_spec.md` (and Open Item 11 below).
  * **New modules:** `js/world_hex_grid.js` (20-triangle pole-aligned `GP(N,0)` grid, `N = clamp(Size, 1, 16)`,
    `O(1)` lookup, seam deduplication, 2D net polygons), `js/terrain_edits.js` (11 settled T5 symbols,
    sparse `state.terrainEdits["<body name>"]` storage, World → T5 classifier, T5 → World domain-warped
    guidance engine), `js/world_hex_editor.js` (interactive T5 grid modal: crisp vector T5 icons, 1/7-hex
    brush, eyedropper/+right-click, Fill All, Reset All, Undo/Redo, zoom/pan, tidally locked zone overlay,
    staleness banner).
  * **Wired into:** `hex_map.html` (load order: `world_hex_grid.js` → `terrain_edits.js` → `planet_renderer.js`
    → `world_hex_editor.js`), `js/planet_renderer.js` (`buildFieldSampler` + guarded `_activeEditCtx` hook
    across all 6 render loops; unedited worlds skip it completely, v1–v4 byte-identical, no v5 needed),
    `js/hex_editor.js` (`Edit Terrain (T5 Grid)` button on both World Image & Flat Map modals),
    `js/export_core.js`, `js/approach_viewer.js`, `js/system_sheet.js` (propagates edits to hemispheres,
    flat maps, orbital globe, System Sheet, HTML/Obsidian exports), and `js/terrain_panel.js` (Phase 1
    non-blocking notice `#regional-world-edits-notice`).
  * **Checks:** `node utilities/world_hex_grid_check.js` (137/137), `node utilities/world_hex_classify_check.js`
    (16/16), `node utilities/world_hex_editor_check.js` (14/14, incl. `verify_field_v1.html` 30/30,
    v0.13.3 & v0.18.3 old saves, JSON round-trip, D1 Hydro-0 ocean + D7 >90% untouched, fail-proof verified:
    `_setActiveEdits` off → 4 FAIL). **Next:** Sean has follow-up tweaks/changes ready in a fresh chat;
    future phases: standalone `T5 Hex` projection/export, Phase 3 Navigator C# port (Phase 2, regional maps, built 2026-12-28).
  * **v0.22.0 test plan (`directives/v0220_test_plan.md`, run 2026-12-15) and fixes from it (no
    changelog items: fixes to uncommitted work, Sean 2026-12-15):** map shortcuts do nothing while the
    World Hex Editor or Jump Map is open (`keyboard_shortcuts.js`; Ctrl+Z had undone map changes, R/B/G/F/L
    opened windows, Escape closed System Details); an eyedropper click starts no stroke
    (`world_hex_editor.js`); exported subsector maps no longer culled by the window size
    (`renderer.js` `_drawViewSize()`).
  * **Ruling (Sean, 2026-12-15): painting is NOT part of map undo.** Map Ctrl+Z/redo never change
    terrain edits. Built in `terrain_edits.js` `_carryIntoHistory()`: every save/clear also writes the
    change into that hex's copy in every undo/redo snapshot (skipped where the hex is missing/BLANK/EMPTY),
    so undoing Set Empty or a regenerate still brings the world back with its current painting.
    Test plan B.6.9 (scratch harness `b69.js`: 6 cases; carry off → 3 FAIL).
  * **Ruling (Sean, 2026-12-15): a world's painting moves with it when renamed in Edit System.** Built in
    `system_editor.js` `_moveTerrainEditsOnRename()` (called in `_fillAndSave` after the commit): bodies and
    moons matched by `_id` between `_originalCopy` and the working copy; renames applied together (a swap
    swaps the painting); a blank name, a target that isn't a saved body, or a target already holding another
    world's painting moves nothing. Places (`terrainPins`) are NOT moved (not part of the ruling).
  * **Ruling (Sean, 2026-12-15): regenerating a system deletes its old painting.** Built as
    `TerrainEdits.pruneOrphans()` (`terrain_edits.js`), called after every generation/import path (7 macros in
    `macro_orchestrator.js`, the Generate/Expand items and RTT re-expand in `ui_menus.js`, TW/ASAB/sector imports in
    `io_manager.js`, `otu_importer.js`, `add_otu_system_info.js`; NEVER on load). Keeps a painting only if a body of
    that name still exists and the top undo snapshot had it in the same edition with the same size/atm/hydro
    (regenerating reuses names like "Hex II", so a name alone can't tell). Consequences: a same-seed regenerate
    rebuilds the identical system and keeps its painting; Expand Socioeconomics keeps it; undo brings deleted
    painting back (snapshots untouched). Edit System Save calls it with `{ existenceOnly: true }` (a deleted world
    loses its painting; renames are moved first).
  * **Ruling (Sean, 2026-12-15): Escape in the World Hex Editor asks before discarding unapplied painting.**
    `world_hex_editor.js` `hasUnappliedPaint()` (grid differs from how it opened) + `window.confirm`; the Cancel
    button stays a silent, deliberate discard.
  * **Ruling (Sean, 2026-12-15): a painted world whose size changes keeps the grid its painting was drawn on**
    (saved `N` wins; header reads e.g. "Size 3 · N=9"). No rescale, no delete. As built; no change.
  * **Ruling (Sean, 2026-12-15): size-0 worlds keep Edit Terrain (T5 Grid)** (N=1, 12 hexes). As built; no change.
  * **Ruling (Sean, 2026-12-15): Jump Map jump counts follow filters** — a world a filter hides is treated as a blank
    hex, not a stepping stone (Shift+F suspend counts it again). As built; no change.
  * **Jump Map polish (2026-12-15, no changelog):** #10 the search limit on maps over 15,000
    hexes is gone; the whole-map search now uses typed arrays (J-6 0.47 s on 207,000 systems), and
    the dialog reuses it while only display options change. #12 world names only from cluster
    hexes; border/region names drawn only where they fit inside the cluster (normal spot, else the
    middle of their in-cluster hexes, else left out). #13 the Jump Map no longer adds to the live
    map's label hit list. Results in the test plan C.2.9, C.3.5, C.4.3. Not fixed: a long name of an
    edge world inside the cluster can overhang the edge by a few letters. **Sean 2026-12-15:
    "Leave them as is", then reversed the same day: "Yes, fix the long edge names".** Fixed: such
    names are drawn whole by the Jump Map above its frame (step 4e), outlined in the background colour.
  * **Stroke gaps fixed (2026-12-15, no changelog, #4):** a fast drag in the World Hex Editor paints
    every cell under the line between mouse events (`paintSegment` in `js/world_hex_editor.js`);
    leaving the canvas breaks the line. Results in the test plan B.2.3.
  * **Orrery pan snap fixed (2026-12-15, no changelog, #14):** in linear scale, body growth hangs on
    `_growBase` (set when following begins), not on `_follow`, so a pan or a world leaving the view
    no longer snaps every body back to 1x; zooming back out to the base zoom (or any view reset)
    clears it. Bodies stay grown after a pan until zoomed out. Results in the test plan D.2.3-D.2.5.
  * **The v0.22.0 test plan's findings are all fixed or ruled on.**
  * **v0.22.0 checks (copied into the repo 2026-12-15):** `utilities/v0220_*_check.js`,
    run from the repo root with `node utilities/v0220_<name>_check.js`; each file's header names the
    test-plan rows it covers. Shared pieces: `v0220_harness.js` (Playwright, own HTTP server, no
    `python -m http.server` needed; images and `results.jsonl` go to `%TEMP%\v0220_checks`, never the
    repo) and `v0220_gen.js` (one subsector per edition in sector 18: A MgT2E, B CT, C T5, D RTT, E AoW).
    Quick (under a minute or two): keyboard, keyboard_jump_map, escape, stroke, undo_paint,
    rename_paint, rename_moon_paint, jump_hit_list, jump_labels, jump_dialog, jump_edge_names,
    orrery_pan, old_saves. Longer: hex_editor, prune_paint, jump_bfs, jump_map, jump_perf, capture,
    orrery. **Ask Sean before running** `v0220_export_check.js` (real exports, several minutes).
    `v0220_hex_editor_check.js` B.2.7 fixed 2026-12-18 (the test misread the hover line: one space
    instead of two around "·", and a stale line from B.2.5); every row now PASSes, B.2.8 included.
  * **Solo Six preset replaced (Sean, 2026-12-15):** `sectors/solo_6.json` and `js/solo_6_data.js` (via
    `utilities/convert_solo6.ps1`) became Sean's v0.22.0 Kidderminster update (replaced again 2026-12-27 and 2026-12-29, see §0.0). The old v0.18.3 save is kept as
    `sectors/solo_6_2026_11_15.json`; every check in `utilities/` that loaded `solo_6.json` now loads that copy (not the
    one-shot `repair_solo6_*`/`restore_solo6_pressure` scripts). Older results in this document that name
    `solo_6.json` were measured on the v0.18.3 data.
* **ORRERY ZOOM FIXES (2026-12-14, `js/system_viewer.js`, display only, changelog items 40–41):**
  * **Zoom-out orbit inversion FIXED (item 40):** zooming out of a busy system (e.g. `solo_6.json`
    `18-J-1226` Kidderminster) shrank `R` below `core + gap` in `_drawOrrery`'s fit loop, making
    `outer < inner`, which gave `_navOrbitRadii` a negative squeeze factor `k` and flipped the
    worlds into reverse order (`VIII → I`) in `_pushRings`. Fix: clamp `if (outer < inner) outer = inner`
    in `_navOrbitRadii`, clamp primary `outer = Math.max(R, inner)` in `layoutAt`, stop the `R`-shrink
    loop once `lay.outer` stops decreasing, and carry `au` on `_pushRings` items as a tiebreaker
    so interleaved companions keep AU order when `outer === inner`. Verified: Kidderminster
    stays `I → VIII` across zoom `1.0 → 0.57` (fix off → flips at `0.87`), 434/434 `solo_6.json`
    systems 0 inversions, `orrery_overlap_check.js --max 25` PASS.
  * **Zoom-in inter-orbit spacing IMPROVED (item 41):** previously `_bodyGrowth()` scaled bodies
    `1:1` with `_viewZoom` while `_pushRings` kept `gap = 3 * fit` unscaled, so packed orbits
    stayed stuck ~`2.8 px` apart even as planets grew to `150+ px` wide. Fix: `_bodyGrowth()` now
    scales sub-linearly past zoom 1 (`Math.pow(Math.max(1, _viewZoom), 0.65)`, `_BODY_GROWTH_EXP`),
    and for `_growBodies && _viewZoom > 1` the no-overlap layout runs once at `zoom = 1` (`baseMaxR`,
    `g = 1`) and scales all drawn orbit radii (primary, companions, sub-systems, HZ pairs) linearly
    by `_viewZoom` with `_bodyFit` held at the `zoom = 1` fit. Guarantees zero overlaps for all
    `zoom > 1`, exact cursor-anchored zoom, and byte-identical `renderSnapshot`. Verified:
    Kidderminster II→III gap expands `2.29 px (0.30 diams)` at `zoom 1` → `21.2 px (1.12 diams)` at
    `zoom 4.05` (fix off → stuck at `2.5 px` / `0.074 diams`), `orrery_overlap_check.js --max 25`
    PASS (0 overlaps), `orrery_handoff_check.js` 30/30 PASS (37 ticks lunar MW, 31 ticks planet MW,
    250/250 snapshots identical per map).
* **WHERE IT STANDS (2026-12-14):** System Editor test plan Sections A–F are 100% complete
  (`directives/system_editor_test_plan.md`) and items 40–41 are done. Summary of A–F below:
  Section A, Tier 1 and the A.9 check are done;
  B.1.1 is done: findings (2) and (3) fixed; the Save recount follows the WBH PBG rule (ruling
  below). Fresh-generation belt findings (a) and (b) fixed. **B.1.2 done** (2026-12-12; plan's Result
  column; `utilities/zero_edit_save_check.js`, ~1 min): no body, moon, UWP or orbit changed on 32
  zero-edit Saves; all differences known kinds, plus one nameless Empty orbit slot dropped on
  fresh 1-B-1406 (nothing displays Empty slots): **Sean, 2026-12-12: "Yes, leave it"**; don't
  reopen. **B.1.3 PASS** (2026-12-13; rename then Cancel → Discard restores 32/32 exactly;
  `MODE=discard` in the same check). **B.1.4 PASS** (2026-12-13; Preview, no edit, close: dialog
  32/32, Discard restores 32/32; `MODE=preview-close`). **B.1.5 PASS** (2026-12-13; a second zero-edit Save changes no
  value, only the `_id` counter and MgT2E-unused `keepDistAU`; `MODE=save-twice`). **B.1.6 PASS
  on names** (2026-12-13; `MODE=rename-mw`: new name in hex name, mgt2eData, mainworld, map label,
  System Name box, 32/32). **Rename finding FIXED (Sean: "Yes, keep as saved", 2026-12-13;
  changelog item 26):** a rename re-rolled the renamed world (a moon's: its host and all its
  moons). `_genSignature` now signs bodies without names (`_unnamed`) and carries the working
  copy's names, which `_restoreUnchangedBodies` puts on the kept copy (never the generated names:
  they re-letter moons). Checks: `MODE=rename-mw` / `MODE=rename-save`, 0/32 tree changes each.
  Detail in the plan's B.1.6 row. **B.1 is complete. B.2.1 PASS** (2026-12-13;
  `node utilities/star_change_check.js`, K8 V/K5 V → K2 V, 20/20: name, subType, physics, HZCO,
  Stellar Config, Spectral). **B.2.2 PASS** (2026-12-13; same check, `SCEN=type,class,all3`:
  Type only, Class only, all three in a row, 80/80 incl. B.2.1; Derived Properties panel right
  after each change, before Save). **B.2.3 PASS** (2026-12-13; `SCEN=companion`, 20/20: a
  companion's type change fixed the same way, primary and other stars untouched; old-save Save
  fills missing star `temp` with the table value). **B.2.4 PASS** (2026-12-13;
  `node utilities/add_star_check.js`, +Comp/+Secondary, 30/30). **Forbidden-zone finding FIXED**
  (Sean: "Find a clear orbit", 2026-12-13; changelog item 27): a new or re-roled MgT2E
  Close/Near/Far star takes the first orbit of its role's range with no world in its ±1 (+MAO)
  zone (`_placeStarClear`); worlds never move; none clear → fixed orbit + "No Clear Orbit".
  Detail in the plan's B.2.4 row. **B.2.5 PASS** (2026-12-13; `node utilities/delete_star_check.js`,
  Del★ with worlds / sub-companion / mainworld / legacy, 32/32; old-save survivors compared by AU,
  their orbitId is converted to Orbit # when regenerated). **B.2.6 PASS on role/orbit/orrery/
  leftovers** (`node utilities/role_change_check.js`, 20/20). **HZCO finding FIXED** (Sean: "Yes,
  recalculate", 2026-12-13; changelog item 28): a Role change blanks the HZCO (unless typed) so it
  is derived again; it was kept on 6/6 moves into or out of Companion. **B.2.7 PASS** (2026-12-13;
  `SCEN=exotic node utilities/star_change_check.js`, companion D → BD → K, 20/20: Subtype/Class
  disabled on D/BD, enabled on K, K0 V physics). **"K0 D" side finding FIXED** (Sean: "Yes, reset
  to V", 2026-12-13; changelog item 29): D straight back to an ordinary type kept Class D ("K0 D");
  `_classAfterTypeChange` now resets it to V (companion, primary, Create dialog); a hand-picked
  Class D is kept. `SCEN=exotic,exoticD,exoticP,exoticPD` 80/80; reset off → 10/10 FAIL.
  **B.2.8 PASS** (2026-12-13; `node utilities/star_name_check.js`: "Lusor" / "Lusor B" kept
  through a type change and a second Save, "G2 V" rebuilt). **Dwarf-name finding FIXED** (Sean:
  "Yes, rebuild them"; changelog item 30): `_keepStarName` kept "D D", "BD V", "D0 D", "BD0 V" and
  old saves' "w D" (59 per save) as real names, so a dwarf changed to K kept them (9/9). The rule
  now rebuilds them; and `_starTypeAsSaved` keeps the saved name of any star whose type is
  unchanged, or a zero-edit Save would rename every dwarf (10/10 "w D" → "D0 D" without it).
  126/126; old pattern → 9/9 FAIL.
  **E.8 PASS** (2026-12-13; `node utilities/t5_moon_mainworld_check.js`, 16/16: +Moon → ☆MW →
  Save, Close 11 / Far 5, Sa, Lk exactly when Close, hex follows, second Save unchanged; open
  item 2's +Moon → ☆MW hand-check confirmed). **Ruling (Sean, 2026-12-13, "Leave it"; don't
  reopen):** ☆MW moves only the flag, so a new moon made mainworld keeps its secondary-world
  spaceport (T5 Y/F, 16/16; MgT2E X…000-0, 4/4) as the hex's UWP, and the old mainworld keeps its
  starport. The user sets a mainworld's digits in the seed UWP boxes. **B.3.1–B.3.8 PASS** (2026-12-13;
  `node utilities/derived_hzco_age_check.js`, 19/19 checks across S1/S2/S3, 0 errors: B.3.1–B.3.2
  hand-set Mass 1.85 kept through Type change and cleared via empty box or ×, System Details
  `is-manual` toggles cleanly; B.3.3 typed HZCO 2.5 kept then recalculated on reopen; B.3.4 M→F
  moves HZCO while pinned mainworld orbit stays; B.3.5 Companion HZCO gap `0.000000`; B.3.6
  M7 V→A0 V re-rolls age within `1.393 Gyr` lifespan; B.3.7 no-Preview Save and Cancel→Discard;
  B.3.8 Age `1.0` saved, `1.00 Gyr` in System Details, `DM (Age 1-2): -8` in `batchLogData`;
  `_hzcoTyped` off once → B.3.3 3/3 FAIL). **B.4.1–B.4.9 PASS** (2026-12-13; `node utilities/bodies_editor_check.js`, 22/22 checks, 0 errors): B.4.1 (`+World`/`+GG`/`+Belt` on primary and companion, Belt `St/P/G/L/TL` only and size 0), B.4.2 (no UWP drift), B.4.4 (delete with moons `"Delete All"`, without, mainworld re-election), B.4.6 (`"Use Drag & Drop"` on crossing Orbit #), B.4.7 (`GS`/`GM`/`GL` diam & mass), B.4.8 (`☆MW` world/GG moon/clear), B.4.9 (`↻` leaves others unchanged); **B.4.5 FIXED (changelog item 34):** `_insertAtOrbit` (`js/system_editor.js`) now reassigns sorted `orbitId` slots for `MgT2E` fractional orbits instead of `±1` shift (which scrambled order, produced `-0.097` / `au: null`, and collided at `1.678`); **B.4.3 FIXED (changelog item 35):** System Details (`js/hex_editor.js` `_mgtUwpMc`) now highlights `uwpSecondary` with `.is-manual` when any UWP digit field is in `_manualFields`. **B.5.1–B.5.6 PASS** (2026-12-13; `node utilities/moons_rings_check.js`, 10/10 checks, 0 errors): B.5.1 (`+Moon` ×3 kept `[5,10,15]` across Previews/Save/reopen), B.5.2 (`"Hill Sphere Crowded"` after 10 moons, kept on Save), B.5.3 (typed `12.34` kept, cleared re-rolled once to `15.7` and stays), B.5.4 (moon + mainworld moon deleted, MW re-elected), B.5.5 (`+Ring` ×2 delete 1, 1 ring across repeated Saves), B.5.6 (moon seed `S=2, A=3, P=4` → `G230400-6`). **B.6.1–B.6.4 PASS** (2026-12-13; `node utilities/create_blank_check.js`, 8/8 checks, 0 errors): B.6.1 (Create defaults to `G2 V` every time, auto-preview + orrery), B.6.2 (blank Save keeps 0 worlds, Green), B.6.3 (`K5 V` + 3 bodies, zero-edit Save unchanged), B.6.4 (`D` and `BD` primaries save with dwarf physics). **B.7.1–B.7.7 PASS** (2026-12-13; `node utilities/after_editor_check.js`, 11/11 checks, 0 errors): B.7.1 (System Details, Orrery, Globe, System Sheet agree), B.7.2 (`.json` save/reload deep-equals), B.7.3 (Expand Socio keeps physical system), B.7.4 (Expand Physical overwrite warning + replace), B.7.5 (HTML 63 files & Obsidian 159 files contain `F2 V` & `Checkworld-7`), B.7.7 (identical across two fresh reloads); **B.7.6 FIXED (changelog item 36):** `_fillAndSave` (`js/system_editor.js`) now restores `_previewOriginalState` into `hexStates` right before `saveHistoryState('Fill & Save System')` so map `Ctrl+Z` restores the pre-editor state instead of the last preview. **C.1.1–C.1.7 PASS** (2026-12-13; `node utilities/entry_gates_check.js`, 22/22 checks, 0 errors): C.1.1 (MgT2E/CT/T5 context menu & orrery Edit System), C.1.2 (UWP-only hidden/no-op), C.1.3 (AoW hidden/no-op), C.1.4 (RTT hidden/no-op), C.1.5 (`MgT2E+T5`, `CT+T5`, `MgT2E+CT` orrery/editor agree), C.1.6 (Create System disables AoW & RTT with `(coming soon)`), C.1.7 (System Details star lock + no-system PBG Stellar edit); **C.1.7 T5 finding FIXED (Sean: yes, 2026-12-13; changelog item 37):** `#editor-t5-system-root` (`js/hex_editor.js`) now renders T5 star Type/Decimal/Class via plain `<strong>` (`_t5StarLocked`, keeping `.is-manual`) with `_starEditNote` above the star tree instead of editable `_t5StarText` inputs. **D.1–D.10 PASS** (2026-12-13; `node utilities/ct_editor_check.js`, 13/13 checks, 0 errors): D.1 (5/5 zero-edit Save identical), D.2 (`M0 V → F2 V` CT mass/lum/`hzco=5`/blank temp), D.3 (no `+Comp`, `+Secondary` Close/Far only), D.4 (Small GG kept on zero-edit Save, Large ↔ Small `300/2.5` ↔ `50/0.8` + diam re-rolled), D.5 (`S`/`R` moon seeds), D.7 (`+Belt` size 0 + UWP), D.8 (added moon distance/gravity/mass/temp/rotation/tilt), D.9 (no order-dependent drift), D.10 (`↻` MgT2E-only dialog); **D.6 ruling & improvement (Sean: #2, 2026-12-13; changelog item 38):** CT captured planets are now orbit-editable (fractional Orbit #) and draggable like other planets (`isCaptured` flag in `ct_editor_adapter.js`, editable input & integer slot snapping for normal slotted bodies in `system_editor.js`). **E.1–E.7 PASS** (2026-12-13; `node utilities/t5_editor_check.js`, 8/8 checks, 0 errors; E.8 already passed): E.2 (`K5 V → F2 V` T5 lum/diam/`hzOrbit 2→4`), E.3 (`+Secondary` Companion placed at `0.05 AU`, T5 lum/diam, orrery), E.4 (moons no `⌀`, drag reorder kept), E.5 (Orbit # integer `step=1`, `2.4→2`), E.6 (clear MW elects closest eligible non-GG to HZ), E.7 (blank T5 star-only preview & Save); **E.1 finding FIXED (Sean: yes, 2026-12-13; changelog item 39):** `T5.write()` (`js/t5_editor_adapter.js`) now threads standalone mainworld `moons` onto `mainworldUWP` and preserves `BigWorld` `.type`, and `js/t5_topdown_generator.js` seeds `sys.mainworld.satellites` from `mainworldBase.moons` (fixing 2/5 hexes losing mainworld moons on zero-edit Save). **F.1–F.4 PASS** (2026-12-13, Sean hand checks; CT/T5 `↻` logged as Open Item 14). **The entire System Editor test plan (Sections A–F) is complete** in
  `directives/system_editor_test_plan.md`.
  **Old-save moons (Sean: "Yes, keep as saved", 2026-12-13; changelog item 31; was parked
  2026-12-12):** older saves (v0.13.3 and v0.18.3 alike) placed moons beyond the WBH Hill limit
  (`calculateHillSphereLimit`, half the Hill sphere): 317 moons on 150 bodies per save (130 legacy
  'GG' giants, 20 planets; outermost moon median 0.68 of the whole sphere, up to 1.89). Any edit
  that regenerated the host (even +Ring) destroyed them in `generatePhysicals`' Roche Shred pass,
  because the saved `isMoon: true` that protects a moon there is never in the editor's seed (the
  engine sets it on every moon later, `mgt2e_world_engine.js` ~2296). Confirmed before fixing: a
  prediction from the saved data alone matched the app exactly (42/42 hexes, 34/34 moons by name),
  and 0 were lost with the shred off. Fix: MgT2E `readBodies` works out each host's limit as saved
  (saved AU, eccentricity, mass, diameter, saved primary) and puts it on each saved moon as
  `_savedHillPd`; `write()` passes it into the seed; the engine protects such a moon while the
  host's current limit is not below it, then strips the marker (never saved; recomputed on every
  open). A host the user moves inward or shrinks follows the rule as before. Check:
  `node utilities/legacy_moon_keep_check.js [save] [N]` (~3 min): both old saves, +Ring on 174
  hosts in 42 hexes 0 lost, second round 0 lost, Stratton III moved inward 78 → 64 pd loses its
  outer moon, 12 fresh hexes 0 lost and byte-identical fix on/off, 0 errors; fix off → 34 lost
  (check can fail). **Moon distances (Sean: "Yes, keep them", 2026-12-13; changelog item 32):** the
  1.25 pd Roche spacing no longer moves such a moon either (`_keptAsSaved`), where legacy moons
  saved at the same distance were pushed apart on any host edit (96 moved on the 42-hex sample,
  e.g. Stratton III-b 8.98 → 10.23 pd). It also stops a fresh-map drift found while checking:
  an edited host gets extra unnamed moons rolled during generation that are dropped before Save,
  and the spacing pushed saved moons off them (fresh 1-A-0202 Daun III-a 4.45 → 4.88 pd, off a
  dropped moon at 3.63; 2 moons in 12 fresh hexes). Not looked into: why those extra moons are
  rolled and then dropped. The check now also fails on any moved or added moon: both saves and 12
  fresh hexes 0 moved, 0 added; zero-edit check unchanged.
  **Extra moons rolled on locked body count FIXED (Sean: "Fix MgT2E", 2026-12-13; changelog item 33):**
  when body count was locked (`seedSys && !seedSys._allowAddBodies`), `generatePhysicals` still
  rolled `satRule.formula` and generated unnamed `'Satellite'` moons (and `'R'` rings) on top of
  seeded moons before `SeedRestoration.trimGeneratedMoonsToSeededCaps` /
  `trimGeneratedRingsToSeededCaps` stripped them (fresh `1-A-0202` `Daun III` +Ring rolled 3
  extra moons costing 52 RNG calls total, shifting the new ring and unlocked moon details; 33/103
  non-belt worlds in 12 fresh hexes rolled 80 extra moons / 16 rings; 39/327 worlds in each old
  save rolled 82 moons / 12 rings; phantom moons also pushed editor-added `+Moon`s past item 32,
  e.g. `1-A-0802` `Reykjavik A-VI` 2.47 → 3.4167 pd). `mgt2e_bottomup_generator.js` now passes
  `{ skipNewMoons: true }` to `generatePhysicals` when `seedSys && !seedSys._allowAddBodies`, and
  `mgt2e_world_engine.js` skips Step 2 (`tSkip`) while keeping Step 3 (Hill Sphere, Roche,
  `+Moon` placement, ring sizing) and `SeedRestoration.trim*` intact as safety nets. Unseeded
  generation and `_allowAddBodies: true` unchanged. Check: `node utilities/locked_moon_roll_check.js`
  (0 extra moons/rings on `1-A-0202`, 12 fresh hexes, and 40+40 old-save hexes; `1-A-0802` +Moon
  stays 2.47 pd; unseeded & `_allowAddBodies: true` roll moons normally; 0 errors). Fail proof:
  `skipNewMoons` off once → 3 checks FAIL (`1-A-0202` 6 extra, `1-A-0802` 3.4167 pd, 12 fresh
  80 moons / 16 rings).
  **Ruling (Sean, 2026-12-12, "WBH: leave it out"): the PBG's B digit does NOT count a size-0
  mainworld's home belt** (WBH, via Sean's WBH bot: the belt count "does not consider the home
  belt of a Size 0 mainworld"; it is subtracted for TravellerMap, but still counts in total
  worlds W). Two earlier answers the same day are superseded. A zero-edit Save recounts the
  hex's GG/belt counts from the bodies (Phase 7 of the seeded bottom-up branch, then
  `computeSystemCounts`), counting only bodies typed 'Planetoid Belt', so it already follows the
  rule: 18-A-0401 (mainworld Anyuan C000542-7, its only belt) going 1 → 0 is correct. On
  18-B-1103/1110 the recount corrects the saved GG counts (2/3 → 3/4). No code change. Don't
  reopen.
  **Fresh-generation belt findings (already there before, `mgt2e_stellar_engine.js`):**
  (a) **FIXED (Sean: "Yes, remove it", 2026-12-12; changelog item 24):** a size-0 mainworld
  forced the 8+ belt-presence roll (`pbExists` in `generateSystemInventory`); the WBH rolls the
  other belts normally and the home belt is +1. Now the roll stands alone. Check:
  `node utilities/belt_mainworld_roll_check.js <out.json> [<base.json>]` (~20 s; 3 seeds ×
  1,280 hexes, top-down). Before: 114 belt mainworlds, 0 with no other belt ({1:30, 2:75,
  3:9}). After: 61/114 with none ({0:61, 1:16, 2:32, 3:5}); the other 53 and all 3,726
  non-belt-mainworld hexes byte-identical; count = bodies on all 114; 0 errors. Fix off →
  FAIL. In the app, 1-A-0802 Reykjavik C00058B-D: belts 3 → 0, hex beltCount 0.
  (b) **FIXED (Sean: "Yes, fix it", 2026-12-12; changelog item 25):** a belt mainworld was
  counted as one of the rolled terrestrials (`terrToPlace = terrestrialPlanets - 1`). New
  `_isBeltMainworld` (size 0, not a moon by the isPreMoon test): all TP terrestrials placed,
  W = GG + PB + TP + 1 (W also sets the slot count and baseline DMs); the T5/OTU import path
  takes the home belt off its derived TP, so imports place the same bodies as before (30/30
  belt-MW import cases place exactly W, imported PB and GG). Same check (now also asserts
  terrestrials and W; anomalous worlds, typed Terrestrial, excluded; a mainworld moved to a
  moon gets one replacement terrestrial by the existing replacement rule, ~lines 1739/1868,
  which already keeps a moon mainworld out of the terrestrials as the WBH says). Before (b):
  84/114 wrong terrestrial count, 114/114 W one short, FAIL. After: 0 and 0, 3,726 other hexes
  byte-identical, 0 errors, PASS. **Noted, not raised (already there before):** on an import,
  a non-belt mainworld bumped to a moon gets the replacement terrestrial too, so W + 1 worlds
  are placed (2/6 size-7 control cases). The bullets below are the history, oldest findings first after this one.
* **B.1.1 finding (2) (Sean: "Yes, keep as saved", 2026-12-12; changelog item 22):** the first
  Preview/Save had no previous generation to restore from, so a zero-edit Save re-rolled every
  body's unlocked details: 290/290 bodies+moons on 12 fresh hexes (surface dist 211, hydro % 195,
  temps ~90, pressure 82, gases 57, life profile 24, rings 17), and the mainworld's bases on 9/12.
  Fix (`system_editor.js`): `_primeLastGenFromSaved`, called on open, makes the saved bodies
  `_lastGen` (each copy given its working-copy body's `_id`, moons by position) so
  `_restoreUnchangedBodies` keeps each unchanged body whole. `_genTypeKey` treats the old saves'
  'Planet' (1,306 bodies in each) as 'Terrestrial Planet'. Untouched legacy bodies keep their saved
  AU-style `orbitId` (item 21 applies once one is edited). After: zero-edit Save 118/118 fresh
  bodies, 319/319 + 319/319 on 40 hexes from each old save, moons 722/722, mainworld records
  identical, second Save no change; +GG keeps 16/16; a primary type change regenerates 10/10;
  +Moon, ↻ and a ☆MW change touch only their bodies; Tier 1.1 20/20, 1.2 49/49; 0 errors.
  Failing runs: no fix 290/290 changed; fix without the alias, 'Planet' bodies all re-rolled.
* **B.1.1 finding (3) (Sean: "Yes, carry them", 2026-12-12; changelog item 23):** a zero-edit Save
  reset `baselineOrbit` to 0 and dropped `baselineNumber` (12/12 fresh) and emptied
  `forbiddenZones` (7/12): only `allocateOrbits` sets them and seeded generation skips it. Nothing
  reads them after generation. Fix (`system_editor.js`): `_CARRIED_SYS_FIELDS` travel in
  `_lastGen.sysFields` (from the saved system on open, then from each generation) and are put back
  by `_restoreUnchangedBodies`, and by ↻, while stars/age/HZCO are unchanged; a key the save never
  had stays absent. After: 12/12 fresh keep all three, 40+40 old-save hexes keep them absent,
  second Save unchanged; +GG and ↻ keep them; a primary type change resets them (3.42/8/[8–10] →
  0/–/[]). Fix off once → 0/4 kept. Tier 1.1 20/20, 1.2 49/49; 0 errors. Measured and left
  alone: other editions' data wiped (the 2026-12-12 ruling), old saves' `hexId` 'R-A-…' →
  '18-A-…', `auditResult` re-run, `totalWorlds`/`terrestrialPlanets` (inventory roll, not
  shown), editor bookkeeping fields added to stars.
* **Next: `directives/system_editor_test_plan.md`** (untracked, written 2026-12-12). Section A done
  (results in the plan's Result column). A.6 and A.7
  cleared (no bug). A.7 side finding (a), Delete Star? "bodyies", fixed (Sean: yes, changelog
  item 11); side finding (b), hex kept a deleted/unflagged mainworld's name, fixed (Sean: yes,
  changelog item 12; covers B.4.8): with no mainworld in the working copy,
  `_finalizeCommittedState` names the hex from the generated system's mainworld. T5 Create System +
  +World named the hex "Kempsey" but the mainworld "Alcantil" (already there before): fixed
  (Sean: yes, changelog item 13), the fallback now runs whenever the mainworld has no name.
* **A.8 (Sean: yes, 2026-12-12; changelog item 14):** the editor's MgT2E HZCO fallback
  (`_resolveStarPhysics`, runs when `wc.hzco` is null, i.e. after any star change) now adds a
  Companion-of-primary's light like generation; it was up to 0.95 orbit short.
* **worldHzco (Sean: yes, 2026-12-12; changelog item 15):** every Edit System Save dropped each
  world's own HZCO (seeded generation skips `allocateOrbits`). New
  `MgT2EStellarEngine.applySeededWorldHzco`, called by the bottom-up generator's seeded branch,
  sets it with `computeWorldHzco`, except when the system HZCO is typed (then it governs all
  worlds, as before). Unseeded generation byte-identical.
* **Ruling (Sean, 2026-12-12): leave it.** A Stellar line (homestar override) gives the primary
  a Companion only at its 5th star, and that path never adds the companion to the system HZCO
  (up to 0.95 orbit short). No real data has a 5+ star line (solo_6 max 3, Foreven max 3), and
  each world's own `worldHzco` already counts it, so temperatures are right. Not a bug to fix.
* Not yet put to Sean: (1) a zero-edit Save re-rolls unlocked details (pressure, surface
  distribution; B.1); (2) generation labels a 738 K world "Cold" (0202 Ad Dammam C-I):
  the band is the orbital zone (rules table), not the temperature; left as is. Its effect,
  System Details' world images taking ice caps from it while the sheet, globe and exports use
  the Kelvin band (450/914 mainworlds), is fixed (Sean: yes, changelog item 16; MgT2E only,
  `hex_editor.js` buttons + World Image panel). Hydro too (Sean: yes, changelog item 17): the
  buttons passed percent/10, the sheet the UWP digit; now the digit. System Details images are
  pixel-identical to the sheet's (117/117 fresh, 164/164 old saves). Noted, not raised: on some
  hexes the mainworld record (`mgt2eData`) has no temperature, so the World Image panel draws it
  temperature-blind. (1) became B.1.1 finding (2), fixed (changelog item 22).
* **A.9 cleared; Tier 1 all PASS (2026-12-12).** B.1.1 in progress (results in the plan). **Body counts
  (Sean: "Yes, fix the counts", 2026-12-12; changelog item 18):** a zero-edit Edit System Save set
  `gasGiants`/`planetoidBelts` to 0 (seeded generation skips the inventory roll), so the hex's PBG and
  GG/belt filters read 0. The seeded bottom-up branch now counts the system's own bodies (moons
  excluded) in Phase 7. Next: the other B.1.1 differences, one at a time (re-rolled details, dropped
  fields, UWPs changed on two v0.13.3 hexes).
* **Old-save UWPs (Sean: "Yes, fix it", 2026-12-12; changelog item 19):** bodies saved by older
  versions hold only the `uwp` string, so `_mgt2eUwpLockFor` locked nothing and every Edit System Save
  re-rolled their digits. A missing digit is now read from the saved `_raw.uwp` (present fields win;
  ↻ unaffected). Next: a zero-edit Save on old saves drops moons (270 from 61 bodies in 40 hexes).
* **Old-save gas giants (Sean: "Yes, keep as saved", 2026-12-12; changelog item 20):** all 1,881 old-save
  GGs are `ggType 'GG'`, 50,000 km, size 0; `sizeGasGiantBody` made each a GL with a new diameter, so
  moons were shredded. `generatePhysicals` now keeps a GG with no GS/GM/GL and a diameter as saved
  (size set to 'GG').
* **Old-save orbits (Sean: "Yes, convert it", 2026-12-12; changelog item 21):** both old saves (v0.13.3
  and v0.18.3) store a body's AU in `orbitId` (3,500/3,500 bodies `orbitId === au`; no star has an
  `orbitId`), and the editor read it as an Orbit #, so any Save moved every old-save world. MgT2E
  `readBodies` now converts such a body's AU with `MgT2EStellarEngine.convertAuToOrbit`; `write()`
  (`_mgt2eBodyAu`) keeps the saved AU exactly while the Orbit # is the converted one (session-only
  `_legacyOrbitId`/`_legacyAu`); changing the Orbit # moves it as for any body. Per-body test, safe on
  fresh bodies (an `orbitId === au` fresh body is a table fixed point). A Save writes the real Orbit #
  into `orbitId`; opening without saving changes nothing. Still seen: a zero-edit Save on old saves
  drops 26 moons from 14 bodies on the 40-hex sample (was 138 from 46): parked, Sean "Not now";
  hidden by item 22, then found and fixed 2026-12-13 (item 31, "Old-save moons" in §0.0.D).
* **A.1 (Sean: yes, 2026-12-12; changelog item 5):** Edit System undo/redo is two stacks
  (`_undoStack`/`_redoStack`); the old single list made one Ctrl+Z undo two edits.
* **A.2 (Sean: yes ×2, 2026-12-12; changelog item 6):** ↻ did nothing (target fully seeded, dice
  reseeded per hex). Now: target seeded without rolled values (hand-set kept), dice salted per
  body + click count (`_regenCount`, working copy only), every other body restored whole from the
  pre-click system by `_id`/unique name, mainworld re-linked. Open (A.4): after any edit that
  changes dice use, the next Preview re-rolls other bodies' unlocked details; UWPs held.
* **Ruling (Sean, 2026-12-12; A.3, changelog item 7): an MgT2E primary Type/Subtype/Class change
  re-rolls system age**, keeping an age typed this session (`_ageTyped`, never saved). Rolled by
  `MgT2EStellarEngine.rollSystemAge` (the generator's age block moved out unchanged, same dice
  order; generation verified identical) on dice salted `masterSeed-hex-editor-age`, global `rng`
  restored. Companion changes leave age alone. Measured before: M → A0 V kept 3.8–11.8 Gyr vs
  A0 V's 1.39 Gyr lifespan; after: 0.46/0.88/0.60. Not done: a primary changed to D does not get
  `applyWhiteDwarfPhysics` for the new age (the editor resolves D from `generateStarObject`).
* **A.4 (Sean: yes, 2026-12-12; changelog item 8):** a body added this session now holds its
  first-Preview UWP: `backfillFromGenerated` stores the generated body as `_raw` (`wc.uwp` stays null
  so the seed boxes stay), `write()` locks it via `_raw.uwp`, and a seed-digit change resets `_raw`
  (`_freshBodyRaw`) so the body re-rolls once around the digit.
* **A.4b drift (Sean: "Yes, fix the drift", 2026-12-12; changelog item 9):** any dice-changing edit
  re-rolled every other body's unlocked details (one +GG: 117/126 bodies+moons changed). Now
  `_lastGen` keeps each body's seed signature and generated copy after every Preview/↻, and
  `_restoreUnchangedBodies` (in `_generateAndCommit`, MgT2E only) puts an unchanged body back whole
  while stars/age/HZCO/flags are unchanged (`_mainworldRef` excluded; a body gaining or losing the
  mainworld always regenerates). Session-only, never saved. Clearing the mainworld flag left
  the hex name on the old mainworld (B.4.8): fixed with A.7 (b), changelog item 12.
* **A.5 (Sean: yes, 2026-12-12; changelog item 10):** `SystemEditor.canEdit(hexId)` (detected engine is
  MgT2E/CT/T5) gates the right-click Edit System item and guards `openEdit`; UWP-only, AoW and RTT
  hexes no longer get it. A UWP-only hex now offers neither Create nor Edit (not yet asked).

* **Bug (user report):** changing a star's Type/Subtype in Edit System saved the new name ("K2 V")
  but MgT2E kept the old `subType` (Spectral line and Stellar Config read "K8 V"), and every engine
  kept the old type's mass/lum/diam/temp. Fixes in `js/system_editor.js`: `_buildSeedSys` now
  seeds `subType` as well as `decimal`; `_clearDerivedStarPhysics` nulls non-manual derived fields
  on any Type/Subtype/Class change so `_resolveStarPhysics` recomputes them. Verified in the
  browser for MgT2E, CT and T5 (hand-set mass kept). A save already holding a mismatched star is
  not repaired on load; re-pick the type in Edit System.
* **Ruling (Sean, 2026-12-12):** T5 stars resolved in the editor (type changed, or added with
  +Secondary) take `lum` from `T5_Stellar_Engine.estimateT5Luminosity` and `diam` from
  `UniversalMath.estimateStellarDiameter`, matching the T5 generator. Mass and temperature still
  come from MgT2E's tables (T5 has no source for them).
* **HZCO (Sean: "Yes, fix it", 2026-12-12; changelog item 3):** a type change left the system-level
  HZCO alone, so the stale `wc.hzco` went into the seed and read as a pinned override (M7 V →
  F7 V kept 0.082). `_clearDerivedStarPhysics` now nulls `_workingCopy.hzco` unless the user typed
  one this session (`_hzcoTyped`, working copy only, never saved). Verified MgT2E 0.082 → 3.99,
  typed 2.5 kept, CT M0 V → F2 V HZ orbit 0 → 5 (ZONE_H_TABLE), T5 K5 V → F2 V hzOrbit 2 → 4.
  Known gap, not changed: with no seed HZCO, MgT2E's editor resolver uses the single-star
  sqrt(lum) formula, as for any new editor system.
* **Stars locked in System Details (Sean: "Yes, lock them", 2026-12-12; changelog item 4):** once a
  hex has an MgT2E/CT/T5 system, stars are changed only in Edit System. `hex_editor.js`: MgT2E
  Mass/Lum/MAO and CT Type/Size/Mass/Luminosity render as plain values (hand-set colour kept), with
  a `_starEditNote` pointer above the star list. Still editable: MgT2E star **name** and companion
  **Ecc** (Edit System has no star eccentricity field). The "Stellar:" box (`#edit-stellar`, the
  homestar Expand reads) shows the system's real stars read-only with `#edit-stellar-note`; Hex
  Editor Save then does not write `homestar`, so the stored value is untouched. No system, or an
  RTT/AoW-only hex: Stellar stays editable as before (`_editableSystemOf`). UI only, no saved-data
  change. Verified: v0.18.3 and v0.13.3 MgT2E hexes (30 opened, 0 blank, 0 errors), CT accordion,
  a no-system hex saving a new homestar, a mismatched homestar kept on Save (guard switched off
  once: Save overwrote it, so the check can fail). Still open: RTT's classification box and AoW
  stay editable until Edit System supports them.
* **Ruling (Sean, 2026-12-12): leave as is.** Edit System Save wipes every edition's data before
  writing its own (`_clearSystemData`, `system_editor.js`), so an OTU-imported MgT2E hex loses its
  T5 record and the PBG/Stellar row disappears after the first save. Matches the 2026-11-24
  "a new system replaces any other edition's" ruling; not a bug.

#### LEFT OVER FROM THE v0.21.0 TEST PASS (released 2026-12-07) — what still binds

* `utilities/editor_life_profile_check.js` (file://, ~1 min, 20/20) guards the 2026-12-11 fix:
  System Editor Preview + Save keeps an MgT2E mainworld's hand-set or Ea `lifeProfile`, its Ea
  code and Sa on a moon mainworld (`_mgt2eLifeSeed`, keep-code-only `beginExpandEarthlike(null, …)`
  around the adapter's `run()`, and a re-link by `_id` after bottom-up Phase 4). Not changed by
  design: the editor recalculates trade codes from the UWP (imported Pi/He/Ph/Px drop) and
  re-rolls a non-manual profile.
* Never covered by the v0.21.0 checks: GIF export; CT/RTT/AoW in the system-sheet export slice;
  a v4 map in `field_export_check` (it exports v2/v3 only); the full (untrimmed)
  `system_sheet_export_check.js`; `orrery_overlap_check.js` without `--max`.
* T5 moons sharing an orbit letter: open item 13.

#### FAQ LINK IN HELP (Sean, 2026-12-10) — shipped in v0.21.0

* `hex_map.html` Help & Shortcuts panel, under the version line: `#help-faq-link` opens
  `https://bartlebythecoder.github.io/traveller_magnus/faq.html` in a new tab. **Absolute on
  purpose:** GitHub Pages (Jekyll, Primer theme, no `_config.yml`) renders `faq.md` as
  `faq.html`; a relative link 404s on a local `http.server`, which serves only the raw `.md`.
  The link shows the FAQ as last pushed. Checked in the app: visible, clickable, no errors.
* **Sean asked to remove the "traveller_magnus" site-title link** Primer puts at the top of
  every page. New `_includes/head-custom.html` (overrides the theme's comment-only include)
  adds `.markdown-body > h1:first-child { display: none; }` only when
  `page.path == "faq.md"`; other Pages pages keep the header. Chosen over overriding
  `_layouts/default.html`, because a broken layout copy would fail the Pages build that also
  deploys the app. The CSS was checked on a copy of the live page (header hidden, FAQ title
  first); **the Liquid condition is unverified until Sean pushes and Pages rebuilds**. If the
  header still shows, check `page.path`. The footer's "Improve this page" GitHub link is kept
  (Sean asked about the top link only).

#### v0.21.0 — UPDATED WORLD IMAGES (opened 2026-12-07)

* [x] **Scope:** closed by Sean's "Prepare the release" (2026-12-07): picker, v4 rivers, climate
  codes on v4, MgT2E split; later added by Sean: dry washes (2026-12-07) and catchment river
  widths (2026-12-08). **Released in v0.21.0; v4 is now frozen.**
* [x] **MgT2E tidal lock in world images (open item 3). BUILT 2026-12-07**, as-built at the end
  of this item. **Sean looked at `tmp/mgt2e_tz/`: "Looks great" (2026-12-07)**, fade accepted. Source: a bot's
  WBH extraction Sean pasted 2026-12-07 (WBH pp. 104–107, 113–114, 120–122, 132–134; Core
  Rulebook NOT checked). Not in `rules/`, so cite it as Sean's ruling, not as RAW.
  Facts already in code: `mgt2e_world_engine.js` sets `isTwilightZone` only for a planet locked
  1:1 to its star (moons locked to planets are not twilight-zone worlds, WBH p. 106); the
  3:2 / 1:1 tilt reroll is built. The renderer's split (`_tzSplit` in `planet_renderer.js`,
  twin `tzSplit` in `terrain_render.js`) keys on T5's `Tz` trade code, which MgT2E lacks
  (no lock trade code in MgT2E, WBH p. 186).
  WBH says: twilight band in degrees (bright side ramps over ~15°, sun visible ~1° × star
  diameter ÷ AU into the dark side, twilight bands 6° each to ~19°, scaled by scale height and
  Size); rotation factor +1 bright / 0 terminator / −1 dark; SILENT on where water and ice go
  and on whether airless worlds look different.
  **Rulings (Sean, 2026-12-07):**
  1. **Reuse T5's Baked / Twilight / Frozen split** for MgT2E worlds with `isTwilightZone`,
     not a new WBH temperature-band model.
  2. **Band width: the WBH formulas, scaled per world** (not T5's 1,000 km, not the flat
     simplified degrees). Inputs to settle when building: the engine stores `pressureBar`,
     `eccentricity`, `axialTilt`, size and the star, but **no scale height**, and the bot's
     extraction gives no scale-height formula. Ask Sean for it (or a one-time `rules/` grant to
     record the WBH text); don't take it from training data.
  3. **Airless worlds don't split, as T5:** only atm 1–9 or D–F split; airless, exotic A–C,
     all-ice and molten worlds keep their normal look (T5's `_tzSplit` exclusions).
  4. **Water and ice as T5** (WBH is silent): Baked Lands toward the star, Frozen Lands away,
     the Twilight band keeps its normal terrain and water, no polar caps on a split world.
  5. **Gate: world image style v4** (see "World image style list" below; this replaced the
     separate per-map setting first ruled the same day). Maps on v1–v3 never get the split.
  6. **Band factors: star disk size, atmospheric refraction and the scale-height twilight
     bands only** (WBH pp. 120–121). Terrain horizon, libration and multiple-star separation
     are left out.
  **WBH scale height (second bot extraction, 2026-12-07):** WBH p. 81 and Physical
  Characteristics Checklist step 4f: H (km) ≈ 8.5 × Mean Temperature (K) ÷ (g × 288), g in
  Terran G (the p. 81 stacked equation omits the 288; the checklist prints it). The simpler
  H ≈ 8.5 ÷ g is "roughly valid" for atm 2–9, D, E at temperate climates. The engine has
  `gravity`, `meanTempK` and `pressureBar`. Refraction (p. 121) = 0.5 × bar × 300 ÷ T (K);
  **WBH is SILENT on which temperature T is.**
  7. **Refraction uses the mean temperature** (`meanTempK`), ruled by Sean because the WBH is
     silent.
  8. **Scale height is temperature-adjusted:** H = 8.5 × `meanTempK` ÷ (`gravity` × 288) km.
  9. **Band edges follow the WBH, off-centre** (not centred like T5's). Baked starts at
     (star disk ÷ 2 + refraction) into the bright side; Frozen starts at the dark edge of
     astronomical twilight: (star disk ÷ 2 + refraction + 3 × H ÷ 8.5 × 6° × Size ÷ 8) into
     the dark side. Earth-like: ~1° bright, ~19° dark.
  **Design settled 2026-12-07; not built.** Build notes (engineering, no ruling needed): keep
  the T5 path byte-identical (`_tzSplit` / `tzSplit` twins stay in step); the star's disk
  angle is plain geometry from the star's diameter and the world's AU (check what the MgT2E
  star record stores); gate on `terrainFieldVersion >= 4`, and add a check that can be shown
  to fail.
  **As built (2026-12-07):**
  * `MgT2EMath.twilightBand(body, star)` (`mgt2e_math.js`) returns `{brightDeg, darkDeg}` for a
    planet with `isTwilightZone === true` and not `isMoon`; null without `au`, the star's `diam`
    (Sol units), `meanTempK`, `gravity` or a numeric Size (so gas giants, size "GG", get none).
    Disk = 2·atan(diam × 695,700 km ÷ (au × 149,597,870.7 km)). **No saved `pressureBar`
    (pre-v0.18-era saves) → refraction 0** (engineering default, display only; ~0.5° on an
    Earth-like world). Earth-like: 0.79° / 18.79°.
  * Builders attach `tzBand`: `SystemViewer`'s `_normalizeMgT2E` (worlds only; star =
    `sys.stars[parentStarIdx]`, else the primary), which feeds `ExportCore.rendererData` (new
    `tzBand` key) and so every exporter, the globe, the System Sheet and the regional sheet; the
    Hex Editor's MgT2E body button (`data-ph-tzb="bright,dark"`) and `openWorldImagePanel`
    (mainworld, `src === stateObj.mgt2eData`).
  * Renderer twins (`_tzSplit`/`_tzBandOf`/`_tzWeights` in `planet_renderer.js`,
    `tzSplit`/`tzBandOf`/`tzWeights` in `terrain_render.js`, kept identical): a world with no
    `Tz` code and field version ≥ 4 uses `tzBand`; same exclusions as T5 (ruling 3) and same
    Baked/Frozen palettes, no caps, no glint (ruling 4). Split shape `{band, wet}`; the T5 shape
    `{halfRad, blendRad, wet}` and its maths are untouched (a T5 Tz world ignores `tzBand`).
    **Fade (art choice, no ruling):** each zone fades in from its edge over half the twilight
    width (dark − bright), at least 1°, smoothstep; edges capped at 90°. Earth-like: Baked
    1°→10° star side, Frozen 19°→28° far side.
  * Check: **`node utilities/mgt2e_tz_check.js`** (15 checks, ~40 s): formula, gating, the
    normaliser/rendererData/Hex Editor/mainworld paths, v4 image changes, **v2/v3 byte-identical
    with the band even with Use Climate Codes ticked** (shown to fail with the gate at ≥ 2: 1
    FAIL), T5 ignores the band, zone positions, regional sheet at the star point is desert.
    Writes v3/v4 images to `tmp/mgt2e_tz/`. On `regional_v2_baseline.json`: 196 star-locked
    worlds, 145 with a band (the 51 others are gas giants). `field_version_load.js` 25/25.
  * v4's picker description, FAQ ("Do trade or climate codes change a world image?") and
    changelog/README item 4 updated.
* [x] **World image style list (Sean, 2026-12-07). BUILT 2026-12-07** as the World Look picker
  (E1 + E5 below).
  1. **One "World image style" list in settings replaces the Classic / Tectonic radios and the
     Corrected box:** v1 Classic, v2 Tectonic, v3 Tectonic (corrected), v4 (new). Whole
     numbers equal to the saved `terrainFieldVersion`, so the UI, FAQ and file agree. Each
     entry gets a one-line description of what changed. Which entries show: Q2 under the
     flowing rivers entry below (v4 always, older ones only when the save uses them).
  2. **v4 is the one new option** and holds both v0.21.0 image changes: river changes (scope
     not yet discussed) and the MgT2E tidal-lock split. New maps start on the newest; an opened
     map keeps its saved version and is never upgraded on its own (a file with no key still
     loads as 1). Switching warns that every world will look different, and that places
     (stored by lat/lon) may end up on different terrain.
  3. **A released version never changes**, as already ruled for v1. v4 froze when v0.21.0
     shipped.
  4. **Exports follow the map's version** (already the case).
  5. **Climate codes are always on in v4**, and the Use Climate Codes box is hidden there.
     v1 never has them (the renderer already requires version ≥ 2). **v2/v3 maps keep the box
     exactly as now, still changeable** (Sean, 2026-12-07, chosen over freezing it as saved or
     removing it): `terrainClimateCodes`, absent = off, so nothing old changes. Engineering note: the renderer's `_climateCodesOn()` and its twin in
     `terrain_render.js` must treat v4 as on regardless of the saved box. **BUILT 2026-12-07
     (E5):** `_climateCodesOn()` / `climateCodesOn()` return true at v4+; the climate row is
     hidden at v4+; the saved `terrainClimateCodes` is left untouched.
  **Still to settle, one at a time:** whether to add a view-only "show this world as vN"
  (optional, may come later). The river changes are E1–E5 below.

#### v0.21.0 — FLOWING RIVERS AND THE WORLD LOOK PICKER (E1–E5; Sean, 2026-12-07). E1–E5 built and released in v0.21.0. Navigator caught up to `05be3ac` (2026-12-08).

**Source:** `../ss6_navigator/Assets/_Project/Docs/FLOWING_RIVERS_PLAN.md` (Draft 1.0,
2026-12-05; read it for the full reasoning). Its E1–E5 are this project's half; E6–E8 are
Navigator's. **Release: E1–E5 ship in v0.21.0, together with the MgT2E tidal-lock split
(Sean, 2026-12-07)**, merged from the v0.21.1 the plan names, so v4 ships once, whole.
**Never edit that file from here** (Navigator work happens
in a Navigator session); when E1–E5 are done, tell Sean the answers below need copying into
its §5. Q4 (regenerate solo_6 on v4) stays with Navigator.

**The problem (plan §1.1):** `_hydrology()` in `js/terrain_field.js` routes rivers over a
Priority-Flooded copy but keeps the unfilled heights with only a shallow cut, so a river
crossing a drained hollow climbs out over its rim. Invisible in 2D, the root of Navigator's 3D
river bugs (solo_6 v2, Tutin's plate: all 61 rivers climb, 33,910 m in all; Navigator
`GENERATOR_ISSUES.md` #10). Also #6: a one-cell lake rim at lake level above the valley.

**Field version 4 = version 3 plus three changes inside `_hydrology()`, regional sheet only**
(plan §2.2), every one gated on `fieldVersion >= 4`; versions 1–3 byte-identical:
1. **Dry basins end rivers.** A filled hollow is sorted by depth (spill level less floor):
   wet enough → lake, as now; shallow (≤ breach depth, Q3) → rim cut through; deep and dry →
   **closed basin**: its lowest cells become extra Priority-Flood outlets (beside the sea and
   the sheet edge) and the routing is rerun, rivers ending there like a salt flat.
2. **A falling bed is cut into the kept heights:** walk river cells headwaters-down (the
   flood's visit order, backwards), lowering each downstream neighbour to at least a minimum
   fall below it, never below the sea or lake it reaches; the existing incision and blur then
   run on top.
3. **Lakes are levelled last**, on the final heights (v3's re-levelling, run after all
   cutting).
Ideas borrowed from World Orogen (`carve.js`, `finish-basins.js`); it is GPL-3.0, so **ideas
only, no code copied**.

| # | What | Done when |
|---|---|---|
| E1 | [x] **World look picker** with looks 1–3 (no v4 yet). **BUILT 2026-12-07**, see "E1 as built" below | Every saved test map (v0.13.3 `solo_6_2026_05_31.json`, v0.18.3 `solo_6.json`, a v2 and a v3 map) opens showing the right look and draws identically; Classic round trip keeps the version (`lastTectonicVersion`); the upgrade button asks first |
| E2 | [x] **Measure** climb per river on `elev` (quick JS utility), run on v3 as the baseline. **BUILT 2026-12-07**, see "E2 as built" below | Numbers match Navigator `GENERATOR_ISSUES.md` #10 (Navigator not touched in this session: compared only with the figures the plan quotes) |
| E3 | [x] **v4 step 1: closed basins** and the rerun routing. **BUILT 2026-12-07**, see "E3 as built" below | Climb drops sharply; closed-basin count and river km lost reported per plate; hydrology time measured |
| E4 | [x] **v4 steps 2–3: falling bed, lakes last**. **BUILT 2026-12-07**, see "E4 as built" below; long checks PASS 2026-12-07 | E2's check reads zero climb; no raised lakes; versions 1–3 byte-identical (`verify_field_v1.html`, `regional_baseline`) |
| E5 | [x] **Add the v4 look to the picker**, new maps start on 4; tune; FAQ, changelog, release. **BUILT 2026-12-07** ("v4 looks right", Sean 2026-12-07), see "E5 so far" below; **breach depth set to 150 m (Sean, 2026-12-07)**; only the release itself is left | Sean has looked at wet, dry and mountain worlds side by side with v3 |

**E1 as built (2026-12-07):**
* `hex_map.html`: `#input-world-look` select, `#world-look-desc`, `#world-look-upgrade` (note +
  `#btn-world-look-upgrade`), `#climate-code-row` (hidden on v1), and the two sliders inside
  `<details id="world-look-advanced">`. The old radios, `#input-corrected-regional` and its
  row are gone.
* `ui_menus.js`: `WORLD_LOOKS` (names + one-line descriptions), `CURRENT_LOOK = 3` (**E5 adds
  v4 there and raises it to 4**), `loadedLook` (the version the file was loaded with, kept
  offered for the session), `syncLook` (display only), `setLook` (moving up asks via
  `window.confirm`; down doesn't), `window.WorldLooks = {looks, current, set}` for harnesses.
  `lastTectonicVersion` removed. `syncTerrainModelControl({loaded:true})` keeps its name.
* `terrain_panel.js`: the greyed Rivers & lakes reason and the stale-place reason now name the
  looks. FAQ ("World looks" replaces "Classic vs Tectonic" and the Corrected question),
  README feature line and `terrain_spec.md` §3 updated.
* Checks: `node utilities/field_version_load.js` now 21 checks (~25 s) for the picker, all
  PASS; shown to fail with the upgrade question off (3 FAIL) and with every look always
  offered (11 FAIL). `utilities/field_export_check.js` updated to drive the picker
  (`WorldLooks.set`); run 2026-12-07 and 2026-12-10, 19/19. In the browser pane: the v0.13.3
  save loads as v1 (offers v1 + v3, upgrade line, climate row hidden), `solo_6.json` as v2
  (climate box ticked as saved), no console errors. Draw-identity rests on the loaded version
  being unchanged; no image was hashed.

**E2 as built (2026-12-07): `utilities/river_climb_check.js`.**
* Measures the exporter's sheets (960 × 640, `ExportCore` seed + `TerrainFrame.sheetSetup`,
  `TerrainField.buildRegional` with `renderSheet`'s options, no plate drawn). A river is what
  `TerrainRivers.linesFromField` draws (flow ≥ max(60, 0.6% of cells), above its water level,
  head traced to water, ≥ 4 cells), heights read per cell before smoothing; rises under 1 cm
  are float rounding. Per sheet: rivers, climbing lines, climb per line and per unique step,
  worst gorge (deepest cut a line needs to never rise), channel and climbing km, and raised
  lakes (a lake above a land cell beside it).
* Targets: `--targets places` (default; every place), `baseline` (regional_baseline.js's 46
  sheets), `sites --hex ID` (derived sites 1–5). `--fv N` forces a version; `--out` writes
  JSON; **`--expect-zero` is E4's gate**; `--self-test` (no browser, 5 checks, shown to fail
  with the climb detection off). `module.exports.measureField` for reuse in E3/E4.
* **`sectors/solo_6.json` had no places** when this was written (Kidderminster has some now; Tutin still has none), so Navigator's exact Tutin plate can't be
  reproduced; `sites` on Tutin (18-J-1624) is the stand-in. ~1.6–3.5 s per sheet.
* **Baseline (2026-12-07):**

  | Run | Sheets | Rivers (climbing) | Climb, unique steps | Worst gorge | Raised lakes |
  |---|---|---|---|---|---|
  | Tutin sites 1–5, v2 | 5 | 310 (301) | 155,345 m | 2,617 m | 174 (worst 209 m) |
  | Tutin sites 1–5, v3 | 5 | 213 (192) | 69,638 m | 2,095 m | 0 |
  | `regional_v2_baseline.json`, `baseline`, v3 | 46 | 2,703 (2,553) | 874,054 m | 5,507 m (Weber V, hyd 1) | 0 |

  Every one of the 46 v3 sheets has climbing rivers; the worst are dry worlds (Weber V hyd 1,
  Rutland hyd 5: 5.3 km). Same order as Navigator's single Tutin v2 sheet (61 rivers, all
  climbing, 33,910 m, 2.8 km). v3 already has no raised lakes by this measure (its shore
  hold); Navigator's residual #6 is a rim cell at lake level above the valley outside, which
  is a climb, not a raised lake.
  Commands: `node utilities/river_climb_check.js --hex 18-J-1624 --targets sites --fv 3` (~20 s);
  `node utilities/river_climb_check.js --map sectors/regional_v2_baseline.json --targets baseline --fv 3` (~2.5 min).

**E3 as built (2026-12-07): closed basins in `js/terrain_field.js`.**
* `BREACH_DEPTH_M = 50` (Q3). `_hydrology` now runs the flood + routing + accumulation as
  `routePass(extra)` and the lake model as `lakesPass(filled, flow, basins)`. Versions 1–3
  call each once with no extras, exactly as before. Version 4 (`closeBasins`, set by
  `buildRegional` when `ctx.fieldVersion >= 4`) collects every depression; one whose rim stands
  more than 50 m above its lake (or its floor, if dry) is **closed**: its lake cells, or its
  lowest cell, become outlets beside the sea and sheet edge, and routing is rerun (up to 6
  rounds, for nested hollows). Its lake keeps the first pass's level. `buildRegional` returns
  `closedBasins` (null below v4). Shallower hollows are left for E4 to cut through.
* **Identity:** v2 and v3 byte-identical to the pre-E3 code on 10 sheets each (elev, flow,
  flowDown, lakeLevel hashed; now `utilities/field_identity_check.js`, see below). Shown to fail with the
  gate at `>= 3`.
* **Results** (`river_climb_check.js --fv 4 --compare` against the v3 baseline):

  | Run | Rivers (climbing) | Climb, unique | Worst gorge | River km | Lakes km² | Closed basins | Field time |
  |---|---|---|---|---|---|---|---|
  | Tutin sites 1–5, v3 → v4 | 213 (192) → 180 (164) | 69,638 → 17,427 m | 2,095 → 212 m | 2,371 → 1,311 (−45%) | | | 3.2 → 3.8 s |
  | Baseline 46 sheets, v3 → v4 | 2,703 (2,553) → 2,028 (1,881) | 874,054 → 174,624 m (−80%) | 5,507 → 707 m | 23,219 → 10,700 (−54%) | 8,624 → 8,121 (−6%) | 2,262 (4–270 a sheet) | 1.6 → 3.7 s |

  River km lost per sheet runs from −14% (Mina VI, hyd 9) to −81% (Rutland, hyd 5); dry
  worlds lose most (Weber V hyd 1: 196/270 closed basins, −67%/−76%); wet worlds keep most
  (hyd 9: −14% to −44%). Field time more than doubles (one to six extra routing passes).
* **Open for E4/E5:** (1) the river-km loss is large; whether 50 m is right is Sean's call at
  the side-by-side (Q3). Much of the loss is rivers that now end in a closed basin before
  reaching flow ≥ the drawing threshold. (2) 1,881 lines still climb (174,624 m): hollows
  ≤ 50 m, and incision/blur near shore holds. E4 likely has to enforce the falling bed
  **after** incision, not before as the plan orders it. (3) Time cost: consider reusing the
  first pass's heap order if it matters.
  Command: `node utilities/river_climb_check.js --map sectors/regional_v2_baseline.json --targets baseline --fv 4 --compare <v3 --out file>` (~3.5 min).

**E4 as built (2026-12-07): falling bed and lakes last in `js/terrain_field.js`.**
* `MIN_FALL_M = 0.05`. Gated by `fallingBed` (`buildRegional`: `ctx.fieldVersion >= 4`).
  `routePass` also returns `popOrder`/`popN` (unused below v4).
* `cutFallingBed()`: walks the flood's visit order backwards (headwaters first) and makes every
  LAND step `i -> down[i]` fall: `down[i]` is cut to at most `MIN_FALL_M` below `i`, floored at
  the cell's **base level** (the sea or lake its path ends in; sea level for a path ending on
  land: sheet edge or dry closed basin) and at a shore cell's lake, but never above `i` (a step
  may never rise). Steps into or out of water are skipped, so lake beds are never cut. It runs
  **before** the incision (cuts the ≤ 50 m rims through; the blurred incision then widens the
  breach) and **after** it.
* **Incision floored at base level** (v4 only): no land cell is incised below the water its path
  ends in. **Not in the plan; found here.** Without it the last reach above a lake was cut below
  the lake, the falling bed then lowered the held shore to match, and the re-levelling drained
  the lake: lakes −75% on the baseline (Chongzuo trace: 62,453 → 45,666 lake cells; with the
  floor 58,097).
* **Lakes last:** v3's re-levelling is now `relevelLakes()` (returns cells changed; v3 calls it
  once, unchanged). v4 then repeats {falling bed, re-level} until the lakes hold (≤ 16 rounds;
  4–8 seen).
* **Checks:** v2/v3 byte-identical to the pre-E4 code, 20/20 fields
  (`utilities/field_identity_check.js`; v1 runs no hydrology). `--expect-zero` **PASSES**: Tutin sites 1–5 and all 46 baseline
  sheets read 0 climb, 0 raised lakes (v3 fails the same gate with 874,054 m).

  | Baseline 46 sheets | v3 | v4 after E3 | v4 after E4 |
  |---|---|---|---|
  | Rivers (climbing) | 2,703 (2,553) | 2,028 (1,881) | 1,817 (0) |
  | Climb, unique | 874,054 m | 174,624 m | **0** |
  | River km | 23,219 | 10,700 (−54%) | 11,426 (−51%) |
  | Lakes km² | 8,624 | 8,121 (−6%) | 6,723 (**−22%**) |
  | Field time (mean) | 1.6 s | 3.7 s | 2.6 s |

* **Open for E5 (Sean's side-by-side):** (1) river km −51%, nearly all from E3's closed basins
  (breach depth, Q3); (2) lakes −22%, worst on wet worlds (Mina VI −50%, Athene site 2 −49%,
  Grenville −18%/−25%). The remaining loss is the first re-level after the falling bed; could
  be tuned if Sean wants the lakes back (lake loss later ~11%, accepted for now). (3) The long
  checks ran 2026-12-07, all PASS (below).

**E5 so far (2026-12-07):**
* `ui_menus.js`: `WORLD_LOOKS[4]` = **v4 Flowing rivers** (description says rivers run downhill
  to sea, lake or dry basin; climate codes always on; the MgT2E Baked/Twilight/Frozen split),
  `CURRENT_LOOK = 4`. Climate codes always on at v4 (style
  ruling 5, see above).
* `utilities/field_version_load.js`: now 25 checks for C = 4 (v4 fixture, climate row only on
  v2/v3, `TerrainRender.tzSplit` on at v4 with the box off), all PASS; shown to fail with the v4
  climate rules off (5 FAIL). Browser pane: a new map starts on v4 (only v4 offered, climate row
  hidden); the baseline loads as v2 offering v4 + v2; no console errors.
* FAQ (World looks: v4 added, now the current look; climate box and climate-code notes),
  changelog/README v0.21.0 items 1–3 (identical), README feature line.
* **`utilities/look_compare.js`** (new): draws the same sheets on several looks through
  `ExportCore.renderRegionalSheet` into `tmp/look_compare/` (gitignored) with river km, lake km²
  and climb under each. `--looks 3,4,4@150,4@400`: an `@N` column forces `BREACH_DEPTH_M` = N
  in a patched copy of `buildRegional` for that column only (tuning; the app is never changed).
  Default set: Mina VI, Chongzuo (wet), Denjoy (temperate), Weber V, Rutland (dry), plus the
  tallest-relief wet body (Berzelius C-I-a). ~1 min per column.
* **First comparison (river km / lake km², climb 0 on every v4 column):**

  | Sheet | v3 | v4 50 m | v4 150 m | v4 400 m |
  |---|---|---|---|---|
  | Mina VI 1 (hyd 9) | 182 / 506 | 182 / 255 | 233 / 240 | 233 / 240 |
  | Chongzuo 2 (hyd 9) | 328 / 781 | 200 / 630 | 244 / 606 | 259 / 589 |
  | Denjoy 1 (hyd 7) | 600 / 151 | 269 / 149 | 355 / 142 | 462 / 135 |
  | Weber V 2 (hyd 1) | 954 / 0 | 226 / 0 | 380 / 0 | 514 / 0 |
  | Rutland 1 (hyd 5) | 433 / 11 | 84 / 17 | 212 / 15 | 237 / 16 |
  | Berzelius C-I-a 1 (mountain) | 249 / 337 | 131 / 317 | 131 / 312 | 136 / 308 |

  v3's extra km are largely rivers climbing over ranges (Denjoy's trunk across the Tubuix
  Spine), so some loss is the fix itself. **Seen at 400 m:** deep breaches are cut one pixel
  wide and show as dark hairline gorges in the hillshade; if Sean picks a deep breach, widen the
  cut (e.g. blur the falling-bed lowering like the incision) before freezing.
* **Breach depth 150 m (Sean, 2026-12-07).** `--expect-zero` PASSES again on all 46 baseline
  sheets and Tutin sites 1–5 (0 climb, 0 raised lakes):

  | Baseline 46 sheets | v3 | v4 at 50 m | **v4 at 150 m** |
  |---|---|---|---|
  | Rivers | 2,703 | 1,817 | 2,116 |
  | River km | 23,219 | 11,426 (−51%) | 15,756 (**−32%**) |
  | Lakes km² | 8,624 | 6,723 (−22%) | 6,249 (**−28%**) |
  | Closed basins | — | 2,262 | 680 |
  | Field time (mean) | 1.6 s | 2.6 s | 2.6 s |

  Tutin sites 1–5: river km 2,371 (v3) → 1,749. Wet worlds can now gain rivers (Mina VI +28%,
  +16%) but lose lake area (Mina VI −53%, −46%).
* **Lake area won back (Sean asked, 2026-12-07): shore sills in the base level.** Traced on
  Mina VI: half its lake cells were lost in the first falling-bed round after the incision. A
  river running PAST a lake toward lower water was incised below the lake, the held one-cell
  shore became a dam in its valley, the falling bed cut it, and the re-levelling drained the
  lake. Now `baseLevels(shore)` raises each cell's base level to the highest held shore further
  down its path (`shoreLevels()` factored out), used by both the falling bed and the incision
  floor; v4 only. (Tried first and reverted: closing any hollow whose floor lies below the
  water its overflow reaches. It made lakes worse.) v2/v3 still byte-identical (20/20);
  `--expect-zero` PASSES (baseline 46 and Tutin); self-test 5/5.

  | Baseline 46 sheets | v3 | v4 150 m | **v4 150 m + shore sills** |
  |---|---|---|---|
  | Rivers | 2,703 | 2,116 | 2,328 |
  | River km | 23,219 | 15,756 (−32%) | 14,994 (**−35%**) |
  | Lakes km² | 8,624 | 6,249 (−28%) | 7,787 (**−10%**) |
  | Field time (mean) | 1.6 s | 2.6 s | 1.9 s |

  Mina VI 506 → 481 km² and 763 → 638; Grenville 554 → 531 and 548 → 482; Athene 266 → 222.
  **Remaining lake loss** (not chased): mostly the first re-level after the pre-incision falling
  bed, where a raw hollow lower than a lake drains over its shore; plus E3's rerun lake model
  (smaller catchments once basins close).
* **Lake area −10%: ACCEPTED for now (Sean, 2026-12-07), to confirm when he tests.** **Confirmed at −11% on the final code (Sean, 2026-12-11: "ok with 11% smaller"). Settled; v4 freezes with it at release.**
* **Where v4 rivers end (measured 2026-12-07, `utilities/river_ends_check.js`, sites 1–2, share of
  land draining to sea / sheet edge / closed lake / dry basin):** hyd 9 (Mina VI, Grenville)
  mostly sea + edge, 0–9% closed lakes (Chongzuo 31–42%); **hyd 7 (Denjoy, Tinley Park,
  Henrietta A-VI) 55–74% into closed lakes**, almost none to the sea on-sheet; hyd 5 (Rutland)
  29–44% closed lakes + 13–21% dry basins; hyd 1 (Weber V) 67–90% dry basins. Sean expected
  Earth-like drainage (river → lake → river → ocean; closed lakes rare). On Earth about a fifth
  of land drains to closed basins, nearly all of it arid, so v4 over-closes temperate and wet
  worlds: the lake model (K from hydrographics) leaves deep hollows short of their rim, and
  E3 closes anything more than 150 m short. **Answered: "scale by hydro" (Sean, 2026-12-07).**
* **Filling tried and rejected (Sean, 2026-12-07, chose "cut gaps, scaled").** Filling each deep
  hollow to its rim on wet worlds (`LAKE_FILL_K0`, an evaporative balance scaled like K) did end
  closed drainage, but at the setting that did (1) up to a third of a hydro 7 sheet went under
  lakes (Denjoy 3,205 km² of 9,600). Reverted; nothing of it is in the code.
* **BUILT: gaps scaled by hydrographics (2026-12-07), `js/terrain_field.js`, v4 only:**
  * `breachDepthFor(hydro)` = `BREACH_DEPTH_M` (150 m) up to `BREACH_HYDRO_FROM` = 4, then
    × 10^`BREACH_DECADE` (0.4, i.e. ×2.5) per step: ~375 m hydro 5, 950 m 6, 2,400 m 7, 6,000 m 8.
    The 150 m ruling still holds for dry worlds.
  * **Gap sides:** the pre-incision falling bed's cut is spread sideways down a V of
    `GAP_SIDE_SLOPE` = 0.5 (two-pass chamfer max), smoothed (three 7 × 7 box passes) and applied
    no lower than base level.
  * **Channels only:** the falling bed now acts only on cells with flow ≥ max(15, 0.15% of
    cells), a quarter of the drawn-river threshold. Cutting every land path scored parallel
    spokes across each drained basin floor (dark hatching); the gate still reads zero because
    every drawn river is a channel.
  * Checks: v2/v3 byte-identical (20/20); `--expect-zero` PASSES (baseline 46, Tutin 1–5).
    Sweep showed breach 400 / 1,000 m still left hydro 7 sheets 28–73% / 11–57% closed.

  | Baseline 46 sheets | v3 | v4 before (150 m + sills) | **v4 gaps scaled** |
  |---|---|---|---|
  | Rivers | 2,703 | 2,328 | 2,550 |
  | River km | 23,219 | 14,994 (−35%) | 20,698 (**−11%**) |
  | Lakes km² | 8,624 | 7,787 (−10%) | 7,691 (**−11%**) |
  | Closed basins | — | 680 | 242 |
  | Field time | 1.6 s | 1.9 s | 1.8 s |

  Land draining to closed lakes or dry basins (`river_ends.js`): hydro 9: 0%; hydro 7: 0% on
  five sites, 17% on one; hydro 5 (Rutland): 41–65%; hydro 1 (Weber V): 67–90% dry basins.
  Seen: a slight serrated edge remains along the deepest trunk channels (Denjoy's northern
  trunk). FAQ, v4 description and changelog item 2 reworded to match.
* **v4 side-by-side: "v4 looks right" (Sean, 2026-12-07)**, after
  `node utilities/look_compare.js --looks 3,4`. The v4 river look is accepted as built.
* **`river_faq.md`** (repo root, new 2026-12-07, Sean asked): user-facing explainer of how rivers
  and lakes are made, v2/v3/v4 differences, the decisions above and their reasons, known
  limits, tests. Linked from faq.md's World looks. **Keep it in step** if any v4 constant or
  behaviour changes before release.
* **v0.21.0 checks in `utilities/` (all quick, no permission needed):**
  * `river_climb_check.js`: climb and raised lakes per sheet; `--fv 4 --expect-zero` is the
    gate (`--map sectors/regional_v2_baseline.json --targets baseline`, ~3 min; `--hex 18-J-1624
    --targets sites`, ~20 s); `--self-test` (5).
  * `field_identity_check.js OLD.js`: v2/v3 byte-identical to a reference copy of
    `terrain_field.js` (~1 min). Reference kept at `tmp/terrain_field.pre_v4_reference.js`
    (gitignored; or Sean exports the committed file). Run after EVERY v4 change.
  * `river_ends_check.js [NAME=VALUE]`: where each sheet's land drains (sea / edge / closed
    lake / dry basin) on 8 bodies; optional one-constant tuning override.
  * `look_compare.js --looks 3,4`: side-by-side images into `tmp/look_compare/`.
  * `field_version_load.js`: the World Look picker on load (25).
* **Long checks RUN 2026-12-07 (Sean's OK), all PASS:** `verify_field_v1.html` 30/30 identical
  (headless, `--disable-gpu`); `regional_baseline.js --compare` IDENTICAL (36 bodies + 6 pinned
  sheets); `field_export_check.js` 19/19. Two fixes to `field_export_check.js` itself, both from
  its E1 update that had never run: `setLook` added a second dialog handler on top of `boot()`'s
  accept-all one (crash: "dialog already handled"), now removed; and "upgrading to v3 sets 3"
  expected no upgrade line, true only while v3 was current, now `upgrade === (3 < current)`.
  **Not covered:** `field_export_check.js` exports v2 and v3 only, never a v4 map.
* **E5 BUILT 2026-12-07; released in v0.21.0, v4 now frozen.** The two changes below (dry washes, catchment widths) came
  after Navigator's E6a-E6c; Navigator has since ported them to its plate (E6d) and recorded
  the E1–E5 answers and plan differences in its plan §5 (DONE 2026-12-08; see "NAVIGATOR PORT"
  below, which also holds the rule for listing any further v4 change). Lake area −11% was "accepted for now, to confirm when he
  tests"; **signed off by Sean 2026-12-11**, frozen with v4.
* **DRY WASHES, RULE A (Sean, 2026-12-07, after testing Tutin 18-J-1624; v4 still open before
  release).** Sean saw v4 rivers that "start and stop without going anywhere" (sheet and
  Navigator). Cause: the drawing threshold (0.6% of the sheet) ignores hydrographics, while lakes
  use the climate-scaled K, so a drawn river can end in a basin the balance leaves dry.
  Measured (scratchpad scripts, not kept): balance-sized ponds are invisible on dry worlds
  (hyd 4 median 0.09 km²; hyd 1 none); scaling the threshold by K deletes 96-100% of rivers at
  hyd <=5 and adds 2-4x at hyd 8-9. **Ruling: Rule A alone** - a channel whose water ends in a
  dry inland basin (no lake, not the sea, not the sheet edge) is drawn as a dashed **dry wash**;
  every other channel is unchanged. No dryness curve (rejected: an invented exponent). Drawing
  only, v4 only: terrain, flow, lakes and v1-v3 untouched. Measured share of channel km that
  becomes wash: hyd 1 85%, hyd 4 15-29%, hyd 5 11%, hyd 6 0.1%, hyd 7-9 0. Navigator needs the
  same rule: ported to its survey plate in E6d (2026-12-08); 3D is E6f.
  **BUILT 2026-12-07:** `TerrainRivers.linesFromField(f, { dryWashes })` marks a line `dry` when
  its trace ends on a cell with no downstream that is not on the sheet edge and has no sea or lake
  neighbour; a dry line stops at the first cell an earlier dry line drew (one dash phase per
  trunk; a stub that joined is kept from 2 points). `drawLocal` draws dry lines dashed (4 on / 3
  off x widthScale, butt caps, width max(1.1, 2.2 t) x scale, the world's shallow water tone).
  `terrain_frame.js` passes `dryWashes: ctx.fieldVersion >= 4` (the only caller; the panel and
  both exporters go through `renderSheet`). Checked (scratchpad `wash_check.js`): v3 lines
  identical with and without the code on 7 sheets; no blue line ends inland on v4 (Tutin 1, 5;
  Weber V/III, Rutland, Igdir B-I-a, Chongzuo); with washes off the same check finds Tutin
  site 1's 11 dead ends. A first dash loop could hang on float rounding (rendering never
  finished); now stepped by whole periods. Sheets: `tmp/wash_tutin`, `tmp/wash_base`.
* **RIVER WIDTHS BY CATCHMENT (Sean, 2026-12-08: "Keep"; v4 only, before his commit).** Sean
  asked whether the sheets look like Earth. Measured (scratchpad `width_measure.js`, not kept)
  on 7 v4 sheets, 293 rivers: drawn widths (core + the 0.45-alpha soft edge) were a median
  **12x (8-21x)** wider than an Earth bankfull width for the same catchment (humid regional
  curve, 4.6 x A_km2^0.37 m, good to about 2x). Causes: width was relative to the sheet's own
  biggest channel (sqrt(flow/maxFlow)), so every sheet's trunk was equally wide; and the soft
  edge added 1.8/3.6 px (240-470 m) to every line. **Ruling: keep catchment widths** (an art
  choice, no game fact). **BUILT 2026-12-08:** `drawLocal` takes `metresPerPx` and `cellKm2`;
  when both are set, core width = max(0.9 px river / 1.2 px wash, 4 x 4.6 x A^0.37 m / m-per-px)
  (`WIDTH_X = 4`), soft-edge passes pad 1.0 / 0.5 px (alpha 0.18 / 0.40) instead of 2.6 / 1.3 x
  widthScale. Colour still runs shallow to deep by sqrt(flow/maxFlow). `terrain_frame.js`
  passes them only when `ctx.fieldVersion >= 4`; v1-v3 widths unchanged (Tutin site 1 v3 PNG
  byte-identical to the pre-change render). Result: median **5.7x (4.8-9.1x)**; biggest trunks
  300-380 m (was 615-965), smallest streams 170-240 m (pixel floor, 120-170 m/px). Sheets:
  `tmp/narrow_tutin` (with before/after zoom), `tmp/narrow_base`. Navigator's 3D rivers have
  their own widths: plate ported in E6d (2026-12-08); 3D is E6e, at 2x real width (E-D15).
* **NAVIGATOR PORT (Navigator, reported by Sean 2026-12-08; read-only source:
  `../ss6_navigator/Assets/_Project/Docs/FLOWING_RIVERS_PLAN.md` Draft 2.1, §2.4, §5, §7).**
  Navigator has caught up with v4 as it stands at Magnus commit `05be3ac`. All on Navigator's
  main, not pushed:
  * **E6a, E6b, E6c, E7 done** (`fcdeba6`, `4736373`, `dba5ba6`, `3a0cbb1`), ported against
    `dd632c6`. `terrain_field.js` is unchanged since, so the field port still matches bit for bit.
  * **E6d done** (`663dd7c`, 2026-12-08): dry washes (Rule A) and catchment widths from `05be3ac`
    on Navigator's survey plate. Navigator does NOT read Magnus's river lines: it rebuilds them
    from the flow field with its own port of `linesFromField`, so the `dry` flag and the widths
    were ported, not loaded. Its fixture tools call `linesFromField` with `dryWashes` at v4, and
    `surface_reference.js` records every `drawLocal` stroke through its stub canvas. Matches
    Magnus exactly on river lines, dry flags and every stroke on 13 v4 plates. Washes per sheet:
    Castel (hydro 2) 20-36, Panciu (hydro 1) 6-50, Cesky Tesin (hydro 5) 1, wet worlds (6-9)
    none. Terrain, flow and plate colours unchanged; 436 Navigator EditMode tests pass.
  * **Still to do in Navigator:** E6e (catchment widths in the 3D close-up), E6f (dry washes in
    3D), E8 (a new solo_6 on v4; waits on Sean).
  * **Navigator-only decisions (Sean, 2026-12-08), for information; nothing in Magnus changes:**
    E-D15 (Q7) in 3D a v4 river's water is 2x real bankfull width, 2 x 4.6 x A^0.37 m, no pixel
    floor (the survey sheet keeps Magnus's 4x). E-D16 (Q8) in 3D a dry wash is a dry channel
    floored with sand and gravel, no water. E-D17 (Q9) in 3D, v4 river depth, banks and flood
    plain also scale with catchment, against a fixed 3,000 km² reference, not the plate's
    biggest river.
  * **RULE FOR MAGNUS: list every further v4 change for Navigator.** Navigator's port is pinned to
    `05be3ac`. Until v0.21.0 is released, any change to version 4 (the field in
    `terrain_field.js`, the colours, `linesFromField`, or `drawLocal`/`renderSheet` river
    options) must be added to this bullet as a dated line saying what changed, so Sean can take
    it to a Navigator session for porting. None since `05be3ac` as of 2026-12-08.

**Picker as the plan proposes it (§2.1), beyond today's style-list rulings:** one line under
the picker on an older look ("This map uses an older world look…") with an **Upgrade to
current look** button, the only way up; loading never upgrades. Places made on the old look
are marked as moved (the existing staleness check). Continental Definition and Coastline
Complexity move under a closed "Advanced" fold, unchanged and per map. Nothing saved changes
except that a new or upgraded map writes `terrainFieldVersion: 4`; the load fallback stays 1.

**Plan questions:**
* **Q1 · Climate codes in v4: ANSWERED (Sean, 2026-12-07)**, by the style-list ruling 5 above:
  always on in v4, box hidden; v2/v3 keep the box as now, still changeable (the plan's
  suggestion to label it with what it does is fine); v1 never has them.
* **Q2 · Older looks: ANSWERED (Sean, 2026-12-07): v4 always; v1, v2 and v3 only when the
  loaded save uses that version.** Differs from the plan, which always offered Classic too.
  So a new or v4 map lists v4 alone, and a v2 map lists v2 and v4. Engineering reading: the
  version the file was loaded with stays in the list for the session, so an upgrade can be
  undone before saving. Classic's round trip (`lastTectonicVersion`) only matters on a v1
  map that is upgraded and switched back.
* **Q3 · Breach depth: ANSWERED (Sean, 2026-12-07): start at 50 m and tune in E3–E5**,
  using E3's river-km-lost report and Sean's side-by-side look; frozen once v4 ships.
  **TUNED (Sean, 2026-12-07, after the E5 side-by-side): `BREACH_DEPTH_M = 150`.** 50 m left
  temperate and dry worlds sparse; 400 m cut one-pixel hairline gorges. Frozen once v4 ships.
* **Q5 · Names: ANSWERED (Sean, 2026-12-07): v1 Classic, v2 Tectonic, v3 Tectonic
  (corrected), v4 Flowing rivers.** v4's one-line description also mentions the MgT2E
  tidal-lock split and climate codes.
  **All four plan questions for this project are settled; E1 can start when Sean says.**

**Differences from the plan (DONE: Navigator's plan Draft 2.1 §5 records them all, 2026-12-08):**
* The plan says v0.21.1; Sean merged E1–E5 into v0.21.0 (above).
* Q2: the plan always offered Classic; Sean ruled v1 shows only on a v1 save.
* Plan §2.2 says v4 leaves globes, flat maps, the System Sheet and the orrery identical to
  v2/v3. The MgT2E split and climate-codes-always-on change those for v4, so Navigator's
  E6b colours already cover them (checked by Navigator 2026-12-08).

**v0.20.0 (World Places release 1 and the regional map rework) and v0.20.1 (the zooming
updates) are both released.** Everything under "Rulings" in this section is **decided; do not
re-derive or re-litigate it.** Sean commits by hand — ask him what is committed.

**v0.19.0.2 is RELEASED (2026-11-28).** Its field-version-3 rulings further down still bind:
anything that touches the terrain must keep them, and the checks listed next are still the
gate for any terrain change. What exists now:
* **v3 is live:** `TERRAIN_MODEL_DEFAULT` is **3**, so new maps start on v3. v2 maps load as 2,
  with **Corrected regional terrain** unticked. The harnesses still force a version by setting
  `window.terrainFieldVersion`.
* **Run these after every change** (from the repo root, all Playwright, `--disable-gpu`):
  * `node utilities/regional_baseline.js --map sectors/regional_v2_baseline.json --compare
    utilities/regional_v2_baseline_hashes.json` (v2 must stay IDENTICAL, ~4 min)
  * `node utilities/field_v3_check.js` (9 checks)
  * `node utilities/field_lakes_check.js` (4 checks)
  * `node utilities/field_version_load.js` (22 checks)
  * `node utilities/field_sites_check.js` (10 checks, ~5 min)
  * `node utilities/field_export_check.js` (16 checks, ~8 min)
  * `utilities/lake_calibration.html` with no parameter and with `?fv=3`
  * `utilities/verify_field_v1.html`
* **Noticed, not a v3 item:** worlds with hydrographics under 0.5 still get 5% ocean, because
  `sheetSetup` floors sea level at 0.05. It is the same on v2 and v3. Raise it only if Sean asks.

* **Navigator Generator Issue #9 FIXED (2026-11-29): hand-set MgT2E life profile.** Typing
  `lifeProfile` in the Hex Editor's MgT2E tree wrote only the string; the four numbers
  (`biomass`, `biocomplexity`, `biodiversity`, `compatibility`) kept the old life, and the
  gas-giant / belt / size-0 / inhospitable early returns in `generateBiospherics` overwrote a
  manual profile with `"0000"`. Now `MgT2EWorldEngine.applyLifeProfile(body, str)` (four hex
  digits, else refused) sets the string and the numbers; the editor uses it, and
  `generateBiospherics` re-applies a manual profile after each body is processed. **Ruling (Sean,
  2026-11-29): derived stats stay display-only** - resource rating, sophont check and
  habitability come from the rolled numbers, and every roll is still made, so the RNG stream is
  unchanged. Check: `node utilities/life_profile_check.js` (16 checks, ~1 min; shown to fail with
  the fix off). **Not fixed (deliberately, option C):** after a reload, `mgtSocio`/`mgt2eData` are
  separate copies of the mainworld, and inline MgT2E-tree edits of *any* field reach only
  `mgtSystem`; Tutin's stale `"3139"` copies there are that issue. Raise it only if Sean asks.

#### EARTH-LIKE EXPAND, THE "Ea" CODE (Sean, 2026-12-10) — BUILT 2026-12-10, changelog v0.21.0 item 7

* **Rulings (Sean, 2026-12-10):** a user-added `Ea` trade code on an MgT2E mainworld makes Expand
  MgT2E System build an Earth-like world (option A, steer + pin). The open questions are answered
  by the user in the expand dialog, **one set of answers per batch** (option A1), so no "Earth"
  value is ever invented in code: life profile (4 hex digits, required, no default; the last
  answer is remembered for the session) and, when an Ea world's UWP doesn't qualify for Garden,
  "Make them Earth-like anyway" or "Expand them normally (Ea has no effect)". A UWP is never
  changed. Temperature is **not** overridden: it is steered by placement only.
* **As built:** `core.js` Ea session (`beginExpandEarthlike`/`expandEarthlike`/
  `expandKeepsEarthlikeCode`, next to the trade-code session); `ui_menus.js` Ea section in
  `askExpandTradeCodeMode` (MgT2E only, shown only when a hex in the batch has Ea), wired into
  both MgT2E expands (physical, and socio for hexes with no system yet).
  `mgt2e_stellar_engine.js allocateOrbits`: Ea forces Method 4 with the baseline at HZCO (its
  rolls still made), then moves the mainworld's slot onto HZCO when HZCO lies between its
  primary-star neighbours and outside every forbidden zone. `mgt2e_world_engine.pinMainworldLifeProfile` (called by the top-down
  orchestrator after biospherics) sets the profile as a manual field, so derived stats stay
  display-only (2026-11-29 ruling). `mgt2e_socio_engine.mainworldTradeCodes` keeps `Ea` in every
  mode; the auditor ignores `Ea`. No new saved field. Non-Ea expands run no new code.
* **Check:** `node utilities/earthlike_expand_check.js` (15 checks, ~1 min; shown to fail with
  the slot move and pin switched off). Ea worlds are Temperate 38/40 vs 29/40 without Ea; the
  two misses have HZCO inside a companion's forbidden zone.
* **Ea doesn't stop tidal heat.** An Ea mainworld can still get a large close moon and come out
  hot while its band says Temperate: 1-A-0603 (size-5 moon at 4.3 diameters, 46,449 km) gave
  tidal amplitude 7,227, seismic stress 722, mean temperature 726 K.
* **Corrected 2026-12-10:** a first diagnosis blamed a Random anomalous world sharing the
  mainworld's orbit, and an Ea-only exclusion was built for it. That was wrong and the exclusion
  is removed: the tidal code never counts neighbouring planets (only star, parent and moons). In
  400 ordinary systems (7,146 bodies), 106 bodies reached seismic stress 300+, only 1 of them on
  a shared orbit; the cause is large moons at 2-5 diameters (worst 1,958 K). No mainworld of the
  400 reached 300 (37 reached 100).
* **Tidal / seismic rulings (Sean, 2026-12-10, from his WBH bot: Surface Tidal Effects p. 107,
  Seismology pp. 125-126) — BUILT 2026-12-10, changelog v0.21.0 items 8-9.** Settled, don't reopen:
  * 1-A-0603's 726 K is RAW-correct (the WBH worked example gives 726.5 K). A planet locks to
    its moon only through Case C (the moon locked first); not checked against the book.
  * Already matched the WBH: moon/planet/moon-to-moon tides M⊕ × Size / (3.2 × Mkm³); which
    bodies count and the lock skips; tidal stress = Σ tides ÷ 10 rounded down; the tidal
    heating formula (under 1 ignored); total = residual + stress + heating; temperatures
    T = ⁴√(T⁴ + stress⁴) on mean, high and low.
  * **Fixed: star tide** is Star mass (solar) × Size / (32 × AU³) — new
    `MgT2EMath.calculateStarTidalEffect`. The code used the moon formula with AU × 149.6, so star
    tides were ~335,000× too small (effectively zero). Only the primary star is counted (the WBH
    says "star(s)"); left as is.
  * **Fixed: residual stress** moon DM is +1 per Size of each moon of Size 1+, max +12 (was +1
    per moon), and the value is rounded down before squaring.
  * **Caps kept as house rules** (the WBH has none): tidal stress capped at 1,000, tidal heating
    at 150. The book's density example says +1; its table says +2; the code keeps +2.
  * **Effect** (400 MgT2E systems, 7,146 bodies, before/after): stress changed on 21%, mean
    temperature moved > 0.5 K on 5.5% (37 by over 100 K: worlds at 0.006-0.02 AU now feel their
    star, up to 1,274 K); drops of up to 26 stress come from the round-down; stress 300+ went
    106 → 147; 23 mainworlds moved > 0.5 K; 59 life profiles changed (biomass reads
    temperature). Saved systems should keep their stored numbers, with only new, re-expanded or
    editor-regenerated systems changing (inferred from the save shape, not tested).
  * **Check:** `node utilities/tidal_seismic_check.js` (7 checks, ~15 s): the WBH worked
    example, then 120 generated systems (2,200 bodies) against an independent recalculation of
    tidal amplitude and seismic stress (exact match). Shown to fail with the old star tide, the
    old per-moon DM, and the round-down switched off, one at a time.

#### ORRERY: BODIES NEVER OVERLAP (Sean, 2026-12-08) — BUILT 2026-12-08, changelog v0.21.0 item 10

**Narrowed 2026-12-24:** the rule is about bodies drawn too big for their spacing. Worlds whose orbits
really cross may pass over each other (§0.0.D open item 16), and so may any bodies in the tilted view (item 18).

* **Report:** Rybalka (Sector 18, Subsector G, 1720), MgT2E bottom-up, M3 V: gas giants, rocky
  worlds and the mainworld drawn on top of each other and on the star. *"We should never have
  systems that look like this."* Rybalka itself wasn't reproduced (Sean's map has another seed;
  it's in no saved file); Juter (18-G-2019, M3 V, seed `TravellerMagnus`) shows the same thing.
* **Cause: display, not data.** The generated orbits are distinct and in order (e.g. El Kelaa
  des Srarh, M9 V: 14 bodies from 0.006 to 0.030 AU). The orrery's log scale (`_logR`, with a
  2 AU floor on `maxAU`) put those rings a few pixels apart while the bodies are drawn at fixed
  sizes plus moons and rings; zooming grows orbits and bodies by the same factor, so the overlap
  never went away. 327 of 648 generated Sector 18 systems overlapped; 242 had a body on the star.
* **Fix (`js/system_viewer.js`, display only, log view only):** `_drawOrrery` lays out each
  star's rings every frame (`_pushRings`): around a star, its worlds, belts and the companions
  orbiting it share one ordering, and each ring is pushed out until it clears the one inside it
  by both bodies' reach (`_worldReach`: disc, mainworld ring, moons, rings) plus a gap; the
  first clears the star (1.5 × its disc). A companion reaches as far as its own laid-out
  sub-system, recursively. Fitting to the view: see the Navigator bullet below. The HZ band is mapped through the same layout.
  Moon slots (`_moonSlots`) give a 5 px mainworld moon 2 px more on each side so neighbouring
  moons never touch. **Not changed:** AU, periods, tooltips, Linear (true scale) — it stays
  true scale and can still overlap (engineering choice; ask Sean if he wants it there too). The
  exporters' orrery PNG and the GIF use the same layout, so their images change. Switch
  (turns off the Navigator layout too):
  `_NO_OVERLAP`.
* **Navigator's layout (Sean, 2026-12-08, same day: "when we zoom into a world in the orrery, i
  would have expected the space between orbits to increase ... Can we not replicate how
  Navigator handles it?").** Navigator's zoom is plain camera zoom (bodies and orbits grow
  together, as ours did); the difference was its LAYOUT. Ported from read-only
  `ss6_navigator/Assets/_Project/Scripts/Systems/SystemLayout.cs` (`OrbitRadii`,
  `RadiusAmongWorlds`, `BuildHierarchy`) into the log view: `_navOrbitRadii` /
  `_navAmongWorlds` / `_NAV` (Navigator's `SystemViewStyle` numbers as fractions of the view:
  inner 0.2, min gap 0.055, log scale `log(1 + AU / 0.1)` normalised per star; a companion's
  system inner gap 0.035, gap 0.03, span 0.09; companions beyond the worlds stack outside with
  gap 0.06). Each star's worlds are spread from 20% to 100% of the view, so a far companion no
  longer squeezes them against the star. The no-overlap push then runs on top, and the whole
  layout (companions too) is scaled to fit the view, as Navigator fits its content radius;
  bodies shrink only if the pushes alone overflow (`_bodyFit`, floor **0.5**, past which the
  view overflows; at zoom 1 most systems with many moons sit at 0.5). **Ruled (Sean,
  2026-12-08): half size at zoom 1 is fine.** **Not ported:**
  Navigator's body sizes, colours and role-based companion placement for files without orbit
  numbers (ours keeps its own sizes and uses `parentStarIdx` for every file). The HZ band maps
  through the layout. Juter zoomed (zoom 5.35) now shows wide gaps between orbits; Villa del
  Carbon and Jiangjiafan show their companions just outside the primary's worlds.
* **Check: `node utilities/orrery_overlap_check.js [--max N]`** (Sector 18 generated MgT2E
  bottom-up + solo_6.json; per system 4 dates at zoom 1 and one zoomed onto the mainworld; no
  disc/disc, disc/star, star/star or disc-on-belt overlap; no errors). `--max 100`: 200
  systems, 1,000 views, 0 overlaps, ~2.5 min. **Shown to fail** with `_NO_OVERLAP = false`
  (`--max 40`: 31/40 generated and 14/40 solo_6 systems overlap). After the Navigator port: `--max 100`
  again 0 overlaps in 1,000 views; shown to fail again (`--max 30`: 24/30 and 10/30). The full run (no `--max`,
  ~950 systems) hasn't been run; it takes roughly 10 min. `orrery_handoff_check.js` 30/30.
* **Seen in passing, not touched (data question for Sean):** in Villa del Carbon (18-E-0820,
  M2 V + M1 V far companion) two P-Type worlds sit at 0.0199 AU, the same AU as the S-Type
  A-I, and in Jiangjiafan (18-I-0129) P-Type A-II shares A-I's 0.496 AU. Circumbinary worlds
  that close to the primary look wrong; not investigated.
  **Investigated 2026-12-11 (read-only, nothing changed; Sector 18 MgT2E bottom-up, seed
  TravellerMagnus):** these are Step 7 **anomalous worlds**, not circumbinary planets.
  `mgt2e_stellar_engine.js` Step 7 puts every anomalous world on an existing primary slot's
  exact `orbitId` (Trojan by design; Random, Eccentric, Inclined and Retrograde via the code's
  "pick a random orbit from the primary's slots"), and Step 7b hard-codes `orbitType: 'P-Type'`
  for all of them. `rules/mgt2e_data.js` has only the quantity and type tables, so neither
  choice is in `rules/`. Counts: 200 anomalous worlds in 648 systems (Random 121, Eccentric 30,
  Inclined 23, Retrograde 16, Trojan 10); **all 200 share their orbit with an S-Type world and
  all 200 are P-Type**; 105 are in single-star systems; 53 have a companion inside their orbit,
  so the P-Type branches (`mgt2e_world_engine.js`: orbit period, Hill sphere, preliminary
  temperature, tidal lock; `determinePlanetEccentricity` +1) sum that companion's mass and
  luminosity while the S-Type twin on the same orbit doesn't (e.g. Jiangjiafan A-II, K0 IV at
  orbit 0.08). Toulon (18-N-1035) A-VI and A-IX are two more. **Open question for Sean:** where the
  WBH places a non-Trojan anomalous world, and whether any anomalous world is P-Type. **Answered below; fix scheduled after v0.21.0 (Sean, 2026-12-11), open item 12.**
  **WBH text (Sean's WBH bot, pasted 2026-12-11; WBH pp. 48-53, 108, 244; not in `rules/`, so
  cite as Sean-supplied source, not RAW):** quantity and type tables as `rules/`. Random,
  Eccentric, Inclined and Retrograde all use the **random orbit procedure**: in a multi-star
  system assign the orbit to a random star or star pair with allowable orbits, then Orbit# =
  2D-2 plus d10 as tenths (compact systems: the Referee may use spread as a multiplier, not
  below 0.5); an unavailable result may be allowed or moved by ±1D, repeated, never below the
  MAO or above 20.0. **Anomalous does not by itself make a world P-Type** (p. 50): it is P-Type
  only when assigned to a star pair or orbiting outside several stars; then period and
  temperature use the summed mass and luminosity of the interior stars (pp. 53, 108), and the
  table's +1 per extra star directly orbited applies on top of the anomaly DM. Anomalous slots
  join the star's orbit sequence before Step 8 and are filled in Step 8 (never Empty: roll
  again); the terrestrial count rises by one per anomalous orbit, and past 13 terrestrials
  each extra one adds a planetoid belt instead. Trojan: picks its slot with the placing-worlds
  procedure after the other anomalous orbits; the slot can't be Empty (precedence inward,
  outward, reroll); it is the less massive body, leads (1D 1-3) or trails (4-6) by 60°, and
  shares its partner's Orbit#, eccentricity and inclination. **WBH silent:** what happens when
  a rolled Orbit# equals an occupied one. Core Rulebook: none of this.
  **Where the code differs (2026-12-11, read, not changed):** (1) non-Trojans reuse an existing
  primary slot's exact `orbitId` instead of rolling 2D-2 + d10/10; (2) always the primary, never
  a random star or pair; (3) always P-Type; (4) always a Terrestrial Planet built in Step 7b
  outside Step 8, and no 13-terrestrial cap turning extras into belts (none found); (5) the
  Trojan's slot is a uniform pick among primary slots, with no L4/L5 roll, and Step 7b sets
  its eccentricity to 0 instead of its partner's. Fixing any of these changes newly generated
  MgT2E systems that have anomalous worlds (about 1 in 6 roll 10+); saved systems keep their data.

#### ANONYMOUS USAGE COUNTER (rulings, Sean, 2026-12-05) — BUILT AND DEPLOYED 2026-12-05

Purpose: learn (a) whether anyone uses the live app and (b) which edition and generation type.
**Rulings — settled, do not reopen:**
* Own Cloudflare Worker + D1 (`worker/`), not GoatCounter, not KV (KV loses concurrent
  increments). Stores only (UTC day, event name, count): no IP, User-Agent, hash or referrer.
* **Page loads only — no unique-visitor estimate**, nothing saved in the browser.
* **No in-app off switch.** Disclosure is `faq.md` question 24. The client honours Do Not Track
  and Global Privacy Control. **Only the GitHub Pages site counts** (Sean, 2026-12-05: the
  Netlify site is a test copy): the client sends only when the host is
  `bartlebythecoder.github.io` (`USAGE_COUNTER_HOST`), and the Worker accepts only that origin.
* Events are the generate menu ids without `ctx-` (`gen-*`, `gen-sys-*`, `full-*`, `expand-*`,
  24 in all) plus `load`. The four Ctrl+Alt shortcuts send their menu twin (`full-ct`,
  `full-mgt2e`, `full-t5`, `full-rtt-bu`). The Worker accepts only names on its `EVENTS` list:
  **a new generate menu item must be added there** and the Worker redeployed.
* No stats endpoint or secret: read the counts with SQL (`worker/README.md`).

As built: `countUsage()` + `USAGE_COUNTER_URL` in `js/core.js`; capture listener at the top of
`setupContextMenu()` in `js/ui_menus.js`; four lines in `js/keyboard_shortcuts.js`.
Deployed 2026-12-05 as Worker `aasb-usage-counter` at
`https://aasb-usage-counter.cincisean.workers.dev/hit`, D1 database `aasb-usage` (id in
`worker/wrangler.toml`). `USAGE_COUNTER_URL` in `core.js` points there; set it to `""` to turn
counting off. Counts reach D1 only once the change is pushed to GitHub Pages.

#### TWO VIEW FEATURES (Sean, 2026-12-04) — RELEASED IN v0.20.1

Both make zooming from the sector map down to a world one continuous path. Kept for the
rulings and as-built notes, which still bind anyone changing the orrery, globe or hand-off:

1. [x] **Breadcrumb trail. BUILT 2026-12-04, released in v0.20.1.** `SystemViewer.breadcrumb(hexId,
   level, opts)` in `system_viewer.js` builds it (`level` = system / world / surface); it replaces
   the orrery's old `SYSTEM <hex>` title and the globe's `APPROACH <hex>` title, and goes above the
   regional map's title via `TerrainPanel.open(..., {crumbs})`. The System crumb reads
   `Name (0103)`; unnamed sector/subsector fall back to `Sector 18` / `Subsector A`. Subsector /
   Sector use `_fitMapTo` (captureSubsector's geometry, 0.92 fill). World →
   `ApproachViewer.closeRegional()`; System → `ApproachViewer.close()`. Verified in the browser
   on solo_6 and the v0.13.3 save. Original brief: **Breadcrumb trail in the orrery header.** Sector › Subsector › System › World, each step
   clickable to zoom back out to that level. Subsector names already exist (v0.18.1.4). Navigator's
   `Breadcrumb` (`Solo 6 › Kidderminster › Tutin › Tutin II › Surface`) is the model.
   **Ruled (Sean, 2026-12-04):** clicking Sector or Subsector closes the orrery (and any globe /
   regional map over it) and zooms the hex map so that whole subsector or sector fills the
   screen, centred on it. System returns to the orrery. (`captureSubsector` in `renderer.js`
   already computes a fit-to-subsector camera.) **The trail shows in three headers:** orrery
   `Sector › Subsector › System`; globe `… › System › World`; regional map opened from the globe
   `… › World › Surface`. Each earlier crumb zooms back out to that level.
2. [x] **Orrery → globe → regional map. BUILT 2026-12-04, released in v0.20.1.** As built:
   * `system_viewer.js`: a click (press + release within 4 px) on a rocky world/moon, or a
     scroll in while already at `_MAX_ZOOM` with one under the cursor, calls `_openGlobe` →
     `ApproachViewer.open({world, sys, hexId, seedFallback})`. "Rocky" = `ExportCore.canRenderImage`
     (the exporters' gate) minus size-0. `seedFallback` is the exporters' `w<wi>` / `w<wi>-m<mi>`.
     Orrery zoom/pan is untouched, so leaving the globe returns to the same view.
   * `approach_viewer.js`: was seeded off the bare hex id (every body the same planet) and fed
     the normalised world raw — now `PlanetRenderer.imageSeed` + `ExportCore.rendererData`, like
     `system_sheet.js` `drawDisc`. Scrolling in until the disc fills the screen opens
     `TerrainPanel.open(..., {at:{lat,lon}})` at the ground under the screen centre
     (`facingLatLon()`, read off the frame on screen); the globe stays open beneath. Scroll out
     below zoom 1 closes it. `SurfaceViewer` now has no caller at all (moved to `js/archive/surface_viewer.js` on 2026-12-06, step 5 cleanup).
   * `terrain_panel.js`: optional 5th arg `opts.at` overrides the first-place start; new
     `isOpen()` so Escape on the regional map does not also close the globe.
   * Verified in the browser 2026-12-04 (solo_6, 18-A-0103): click and scroll triggers, a
     System Editor-added world, drag and gas-giant clicks do NOT open, hand-off lands at the
     dragged lat/lon (e.g. 11.94°, −60°), Escape layering, no console errors.
   * ~~Keep the scroll hand-off at `_MAX_ZOOM` (5000)~~ — **superseded 2026-12-05** by "grow and
     open" below; do not restore it.
   * **Grow and open (Sean, 2026-12-05, option B of an investigation borrowing Navigator's
     `SystemViewController.TryOpenPlanet`). BUILT 2026-12-05, in v0.20.1's changelog item 1.**
     In `system_viewer.js`:
     * `_bodyGrowth()` = `Math.pow(Math.max(1, _viewZoom), 0.65)` (updated 2026-12-14, v0.21.1
       item 41; was `max(1, _viewZoom)` in v0.20.1) scales world/moon discs, moon distances and
       ring offsets (`_drawWorld`), while orbit radii scale linearly by `_viewZoom` from the
       `zoom = 1` layout — so zooming in opens space between orbits faster than bodies grow,
       while worlds still enlarge steadily toward the globe hand-off (~30–37 ticks). Stars stay
       fixed. Sizes are still by type, not UWP size (engineering call, unchanged look at zoom 1).
     * **Live viewer only:** `_growBodies` is in the render state; `renderSnapshot` passes none,
       so the exporters' orrery image keeps fixed sizes. Proven: 250 solo_6 snapshots identical
       with the live view zoomed in; with growth leaking, 3 compact systems (fit zoom > 1)
       changed. The GIF copies the live state, so it grows (it matches the screen).
     * **Follow:** scrolling in over a disc sets `_follow`; each frame `_applyFollow` eases its
       anchor to the screen centre and re-draws so it never lags; the zoom pivots on it. The
       pick (`_findDiscUnderCursor`) prefers the disc actually under the cursor, else the
       nearest (a planet's padded hit area used to win over its lunar mainworld). A different
       body is picked only if the cursor moved since the last scroll (moons gliding under a
       still cursor stole the follow). A drag or zooming out to ≤1 lets go.
     * **Open:** a followed rocky body with drawn radius ≥ `0.12 × canvasH` (the globe's own
       opening disc, so it hands off at the same size and place) opens the globe; ~16–26 ticks
       from full view. `_globeArmed` stops an instant reopen after scrolling out of the globe
       until the body is zoomed back below that size. The `_MAX_ZOOM` path stays as a fallback.
     * Verified 2026-12-05 in the browser on solo_6 (lunar mainworld 18-A-0103, 19 ticks) and
       the v0.13.3 save (18-B-1107, 16 ticks): follow centring, re-arm, drag release, click,
       gas giants grow but never open, no console errors. **The pane throttles to ~2 fps when
       hidden: wheel tests then pick from stale positions; show the pane first.**
   * ~~Known limits: ±23° reachable latitude; the 24 frames take ~10 s~~ — addressed by "Click to
     land" below.
   * **Click to land (Sean, 2026-12-05, Step 1 = options A + B of an investigation). BUILT
     2026-12-05, in v0.20.1's changelog item 2.** All in `approach_viewer.js`; the renderer is
     untouched.
     * **Ruling:** scrolling in on the globe **no longer opens the regional map**; it stops at the
       largest size (disc radius 0.92 × canvas height). A **click** (press + release within 4 px)
       on the sphere opens it at the clicked lat/lon, after a 380 ms dive (the view swells about
       the spot and fades). Lands where the button went **down**. A crosshair shows the lat/lon
       under the cursor. Do not restore the scroll hand-off.
     * `_latLonAt(x, y)`: lon = frameLon + atan2(nx, nz), lat = −asin(ny), on the frame actually
       drawn (`_shownIdx`), with the sphere's true radius (`FRAME_SPHERE`, 146/150 of the clip).
       Direction proven against the renderer's own frames (frame 0 at +sin 15° matches frame 1's
       centre; the mirror point does not).
     * Step 1's slide-the-disc drag, 24 pre-rendered frames and frame cache were **replaced the
       same day by Step 2** below; don't restore them.
   * **Live globe (Sean, 2026-12-05, "Step 2"). BUILT 2026-12-05, in v0.20.1's changelog item 2.**
     * **Rulings:** Sean approved adding a new drawing function to `planet_renderer.js` on the
       condition that existing ones stay untouched. **Auto-rotation is dropped**: the globe only
       turns when dragged.
     * `planet_renderer.js`: new public `renderApproachView(imageData, worldData, seed,
       {cx, cy, r, lon, lat, rowStart, rowEnd})`. `_renderHemisphereView` is a **copy** of
       `_renderHemisphere`'s per-pixel body with a pitch by `lat` (and the specular view vector
       following it); no city lights (renderApproachFrame passes none). `_viewSetup` memoises the
       per-world setup (grid, seeds, plates, CDF, clouds, palette, craters), last 4 worlds.
       **Nothing existing changed**, so no world image can; untilted output is byte-identical to
       `renderApproachFrame` (27 cases, field versions 1–3, wet/dry/airless, whole and in bands).
     * `approach_viewer.js`: no frames. Drag: one disc radius = one radian; vertical tilts to ±90°.
       Each view change draws a **preview** of ~20,000 sphere pixels (~40–90 ms) over the visible
       part of the disc; after 220 ms at rest a **sharp** pass draws in row bands, one band of
       ~24 ms per animation frame (half resolution, then full = min(dpr, 2)); any change drops
       it; none runs while dragging or during the dive. Click lat/lon is the exact inverse of
       the renderer's mapping. The preview isn't drawn under a finished sharp pass (stretching it
       every frame halved the frame rate).
     * **Screen-fixed sun (Sean, 2026-12-05, "next step 2"):** `renderApproachView` takes an
       optional `view.lightDir` (world space; absent = `renderApproachFrame`'s world-fixed light,
       so byte identity holds). The viewer passes `EYE_LIGHT` (screen x −0.45, y −0.35 up,
       z 0.82 toward the viewer, normalised) rotated into world space for each view, so the
       ground in view is always day side with a night crescent at the lower right, matching the
       terminator shading drawn over the disc. Checked: ≥ 91% of the disc is day in 20
       orientations (control: the world-fixed light leaves one 13% day), and the viewer's light
       keeps the same angle to the view centre and screen-up at open, after turning and over
       both poles.
     * **Measured headless (software canvas):** planet in ~0.05–0.13 s; full sharp at zoom 1 in
       ~0.4–0.5 s; at full zoom (whole 1600×957 screen) half-res ~1 s, full 2–10 s depending
       on load. A Web Worker could speed the full-screen pass further; not built.
     * Check: `node utilities/approach_viewer_check.js` (50 checks, both solo_6 saves, ~2 min):
       renderer identity with a tilt control that must differ, tilt direction ±50° against an
       equatorial view (mirror must not match), preview/sharp timing, scroll cap, drag, click
       lat/lon at the pressed point, both poles, no sharp work while dragging, Escape. The
       lat/lon check was seen to fail on a real bug (release point instead of press point).
     * **Verification state:** checked headless in Playwright on 2026-12-05, and **Sean tried
       it in a real browser on 2026-12-06** (next step 1 done; sharpening fast enough). Committed by Sean (he said so on 2026-12-06).
     * **Globe steps 1-5 (proposed 2026-12-05, all settled by 2026-12-06):**
       1. [x] **Sean tries it in a real browser** (a few worlds, full zoom, poles). If full-screen
          sharpening feels slow, that decides step 4. **Done (Sean, 2026-12-06).**
       2. [x] **Places on the globe. BUILT 2026-12-06, v0.20.1 changelog item 5; Sean tried
          it 2026-12-06.** All in `approach_viewer.js`, plus one line in `terrain_panel.js`:
          * **Markers:** `_screenOf(lat, lon)` is the exact inverse of `_latLonAt` (checked to
            1e-12°). Near-side places only, faded at the limb, drawn in CSS px in the sheet's
            marker style (category icon and colour, ring for a capital, name else category
            label, `[GM]` suffix). Not `WorldPlaces.drawSheetMarkers` itself: it resets the
            transform to device pixels, so on a HiDPI screen its markers would come out half size.
            Places are re-read each frame, so edits made on the regional map show on return.
          * **Places box (Sean, 2026-12-06, like the world image's Show places):** "Places" in
            the globe header, ticked at every open, never saved. Unticked: `_visiblePlaces()`
            returns none, so no markers and no marker clicks (a click lands on the ground);
            the survey outline and readout stay; the GM box is disabled and greyed, keeping its
            tick. The regional map is unchanged (gets `gm` as before). Checks added to
            `globe_places_check.js` (now 57; the 3 hide/cursor/ground-click checks per save
            were shown to fail with the gate off). The check now finds both boxes by label.
          * **GM-only:** a "GM-only places" box in the globe header, off at every open, never
            saved. **`TerrainPanel.open` takes `opts.gm`** to start its own "Show GM-only
            places" box ticked, so a GM-only place landed on from the globe is shown there. Any
            other caller (the World Map's button) still starts it off.
          * **Click on a marker** (within 13 px) lands on the place's own lat/lon, not on the
            pressed ground; the dive starts from the marker. Over a marker the cursor is a
            pointer and the outline and readout move to the place.
          * **Survey outline:** the window's width and the world's radius come from
            `TerrainFrame.sheetSetup` (called once at open, the panel's own source). The border
            of the width × ⅔ window, in the map's azimuthal-equidistant frame
            (`TerrainField.projector`), is traced onto the globe in the locator's red. Under
            10 px across, it is scaled up about its centre so it can be seen; the readout adds
            the true width (e.g. "165 km"). Not drawn if it runs over the limb.
          * **Fixed on the way (engineering, no ruling needed): which name the places are
            filed under.** The globe and the regional map it opened used the orrery body's name.
            The Hex Editor's mainworld image uses the hex record's name, which for RTT is the
            system ("Tambacounda" vs "Tambacounda V-e"). So the globe showed none of an RTT
            mainworld's places, its regional map filed new ones apart, and that map seeded
            different feature names from the in-app one. `_placeOwnerName` now uses the record's
            name for a `Mainworld` (planet or lunar), unless only the body's own name holds
            places. Elsewhere the two names agree.
          * Check: `node utilities/globe_places_check.js` (57 checks since the Places box; was 43; both solo_6 saves plus
            generated RTT systems, ~2 min). Shown to fail: 4 checks with the marker-click
            landing off, 2 with the RTT name lookup off. `approach_viewer_check.js` still
            50/50. Committed by Sean (2026-12-06).
       3. [x] **Seamless orrery hand-off. BUILT 2026-12-06, v0.20.1 changelog item 6; Sean tried
          it 2026-12-06, along with the header fix (item 7) and the Places box.** As built:
          * `approach_viewer.js`: new public `renderOpeningDisc(world, hexId, seedFallback,
            radiusPx)` (the globe's opening view: lat/lon 0/0, `EYE_LIGHT` via
            `_eyeToWorldAt`, same `imageSeed` + `rendererData` as `open`) and
            `drawDiscOverlays(ctx, x, y, r)` (the limb ring + terminator, moved out of
            `_drawPlanet` unchanged, now shared). Renderer untouched.
          * `system_viewer.js`: `_planetDiscFor` / `_drawBodyDisc`. Only `_follow.body`, only
            `_isTerrestrial`. Cross-fades flat → planet from drawn radius 24 to 36 px
            (`DISC_SWITCH_R` / `DISC_SOLID_R`); the mainworld ring and label fade out from 36
            px to the hand-off size. One cached picture (`_discCache`), rendered at 1.6× the
            drawn size, capped at the globe's preview budget (20,000 sphere px, r ≈ 80 device
            px): **3 renders over a whole zoom**, none at rest. A throw is logged once and
            leaves the flat disc. Gated by `planetDiscs` in the render state (like
            `growBodies`): `renderSnapshot` has none; **the GIF copies the live state, so a
            GIF recorded while zoomed in shows the planet, matching the screen** (not
            recorded in a test).
          * **Found and fixed on the way (engineering): the hand-off was not at the same size
            and place.** The orrery header wraps tall (the hint text is squeezed into a
            narrow column: 329 px at 1600 wide and at 1024 wide), so the orrery canvas is
            671 px tall where the globe's is ~957: the orrery handed off at r ≈ 80 and the
            globe opened at r 115, ~140 px higher. `ApproachViewer.open` now takes optional
            `from: {x, y, r}` (page px; `_openGlobe` passes where the orrery drew the body,
            click opens too): the disc starts there and glides to its own place and size in
            350 ms (`_arrive`, ease-out; stars fade in; a press or scroll ends it). Callers
            without `from` are unchanged.
          * **Headers fixed (Sean, 2026-12-06: "Yes, fix the header").** Orrery
            (`system_viewer.js` `_buildOverlay`): two rows, top = breadcrumb, edition, star
            line (no shrink, max 40% wide), hint (one line, "…", full text on hover), ✕;
            bottom = the controls, wrapping. Header 329 → 75 px at 1600–1920 wide, 101 px at
            850–1280; no sideways overflow, every button on screen. Globe
            (`approach_viewer.js`): every item one line, hint `flex: 1 1 0` with "…", the row
            wraps only when the fixed items don't fit: 43 px down to 1024 wide, 68 px at 850.
            Now the orrery hands off at r 114–124 and the globe opens at 115 (centres 17 px
            apart), so the glide is small. All three checks re-run: 50/50, 43/43, 30/30.
          * Check: `node utilities/orrery_handoff_check.js` (30 checks, both solo_6 saves, ~2
            min): no render below the switch, rendered from it, flat-disc vs planet pixel
            spread, only the followed body rendered, ≤ 6 renders, none at rest, globe starts
            at the orrery's disc, glide finished in 0.5 s, orrery last frame vs globe picture
            (mean diff ~2 vs mirrored ~28), 250 `renderSnapshot` images identical with the
            planet showing, no errors. Shown to fail: follow-only gate off (2308 renders),
            `from` off, cache off (246–290 renders, re-renders at rest).
            `approach_viewer_check.js` 50/50, `globe_places_check.js` 43/43 (57/57 after the Places box). Looked at in the
            browser pane on solo_6 18-A-0103 (cross-fade, planet with neighbours flat, globe).
            Committed by Sean (2026-12-06).
       4. ~~**Web Worker(s) for the sharp pass**~~ — **not needed (Sean, 2026-12-06: full-screen
          sharpening is fast enough in a real browser). Do not build it.** Was: only if step 1 shows it is needed. Costly: the
          renderer depends on page globals that a worker would have to load separately.
       5. [x] **Cleanup DONE 2026-12-06 and committed.** `js/surface_viewer.js` is in
          `js/archive/` (it saved nothing); `ApproachViewer.handleWheel` removed (no caller;
          `SystemViewer.handleWheel` stays, `canvas_input.js` uses it). `renderApproachFrame` is
          kept as the byte-identity reference: do not remove it.

**Rulings for item 2 (Sean, 2026-12-04) — settled:**
* `ApproachViewer` was **not** disconnected on purpose: reuse it.
* The globe leads to the **regional map**, not the `SurfaceViewer` panorama (its skyline is a
  random sine profile unrelated to the terrain field). Since 2026-12-05 it opens at the
  **clicked spot** (see "Click to land"), no longer at the spot facing the viewer on scroll.
* The trigger is **both** scrolling in (since 2026-12-05: until the world is drawn at globe
  size) and click.

**Constraints:** display-only, saves nothing, so no save-compatibility work. `renderApproachFrame`
is behind the frozen terrain field (§0.0.A, `terrain_spec.md` §3): call it, never change it.
The same goes for `_renderHemisphere`; the globe's own copy (`_renderHemisphereView`, 2026-12-05)
must keep its untilted output byte-identical to `renderApproachFrame`.

#### v0.20.0 — REGIONAL MAP REWORK: PLACES REPLACE PINS (rulings, Sean, 2026-11-29) — BUILT 2026-11-30

**Built so far (2026-11-29):**
* **Step 1, pins become places on load (ruling 5): DONE.** `WorldPlaces.convertPins(state)` /
  `convertAllPins()` in `js/world_places.js`, called by `applyLoadedMapData` (`io_manager.js`,
  both formats, before the IndexedDB sync) and by `loadFromDB` (`db_manager.js`, which writes the
  changed hexes back so the random ids stay put across reloads). **The marker is
  `state.pinsConverted = { "<body name>": [slot, ...] }` on the hex state**, not on the place,
  so deleting a converted place (even all of them) never re-creates it. A pin without numeric
  lat/lon is skipped (the exporter never gave it a sheet). Seed and field version are copied
  only if the pin had them, so staleness is exactly what `mergeSites()` showed. Same body key
  as the pin, so RTT mainworld pins stay under the system name the panel files places by.
  Check: `node utilities/pin_conversion_check.js` (22 checks, server, ~1 min; shown to fail,
  5 of 22, with the marker skip off). `places_save_check.js` still 22/22.
* **Step 2, the regional map panel (rulings 1, 8, 9): DONE.** `terrain_panel.js` no longer has
  the Sites list (`refreshSites`, `lastSites`, the five slots and their markers on the
  locator, `pinKey`) or the Render button; the locator's Cancel is Close. **What moves the map**
  needed no new control: the Places list's Go, a click on the full-world locator, and a drag.
  **Ruling (Sean, 2026-11-29): the panel opens on the first VISIBLE place in saved order, else
  0°/0°.** A hidden GM-only place never decides the view; a converted save opens on its old first
  pin, where it always did. The panel no longer calls `TerrainPins` except `bodyNameOf`.
  Checks: `pin_conversion_check.js` now 25 (adds the opening rule; shown to fail with the GM
  filter off; it waits 3 s before each page close, past the 2 s debounced autosave sync a load
  schedules, after one flaky run). `places_panel_check` 29, `places_world_check` 32 (adds "locator
  has Close and no Cancel" and "no Render, no Sites", shown to fail with both put back),
  `places_categories_check` 37, `places_worldmap_check` 39. **The panel checks now clear their
  target world's converted places after loading** and use 0°/0° (where the panel then opens) as
  the reference window; `places_world_check` gets back there with a temporary place's Go.
  `places_worldmap_check` expects the sample's Denjoy to hold 6 places + 2 converted pins.
* **Step 3, the exporters (rulings 3, 4, 7): BUILT 2026-11-30.** Both exporters loop
  `ExportCore.placeSheetsFor(hexId, body, gm)` (one `{ place, label, places }` per place, saved
  order, numeric lat/lon only) inside the world image's own fog gate, with `gm = !_playerMode`:
  **a players' export at level (g) is still a players' export**, so a GM-only place has no sheet
  there and is not drawn on other sheets. Label = place name, else its category label; a repeat
  on one body (compared sanitised, any case) gets " (2)", " (3)". `renderRegionalSheet(...,
  opts)` draws markers only when `opts.places` is given, so its bare bytes (what
  `regional_baseline.js` hashes) are unchanged. **The marker drawing is one function,
  `WorldPlaces.drawSheetMarkers()`**, now also used by the panel's `drawPlaces`, so an exported
  sheet's markers are the screen's. The RTT fallback is `_ownerOf(hexId, body, fields)`:
  places by `['places']`, the sheet's name by `['places', 'terrainPins']`; a converted pin keeps
  its pin's key, so both resolve alike. `pinnedSitesFor`/`sheetLabel` stay exported, **harness
  only** (`regional_baseline.js`, `field_export_check.js`). Changelog: items 4 and 8 reworded,
  items 10–12 added (pins become places, the simpler panel, a sheet per place); README copy
  identical.
  Check: `node utilities/places_export_check.js` (19 checks, no server, **~5 min**; real HTML
  Referee/Players and Obsidian Players exports of the sample with 1-A cut down to its 5 place
  hexes; a converted pin's bare sheet is byte-identical to the old pin's sheet). 19/19 on
  2026-11-30; **shown to fail** (15/19, exactly the four Players checks) with the exporters
  passing `gm = true`. Also 2026-11-30: `rtt_pin_export_check.js` (moved from pins to places)
  28/28 (~5 min), and after the `drawPlaces` change `places_panel_check` 29/29 and
  `places_world_check` 32/32 (~40 s each).
* **Step 4, the harnesses: DONE 2026-11-30.**
  * **`TerrainField.findSites` is KEPT, harness-only** (engineering call, commented in place): no
    app code calls it since ruling 1, but `regional_baseline.js`, `field_sites_check.js`,
    `field_v3_check.js`, `field_lakes_check.js`, `lake_calibration.html` and
    `test_regional_terrain.html` pick windows with it; keeping it unchanged keeps v2 IDENTICAL
    with no re-recording. `test_regional_terrain.html` loads only the terrain modules and
    `TerrainPins` (which still exports its whole API), so it needed nothing: loads and renders
    with no errors.
  * **`field_export_check.js`** now proves the terrain on the BARE sheet (`directHashes(false)`
    vs the pre-v3 baseline) and the export against `renderRegionalSheet` with the exporter's
    places (`directHashes(true)`: the pin's converted place as centre). 19/19 (~8 min alone).
  * **`places_release_check.js`**: the baseline now loads with its 6 pins as `poi` places; the
    UI counts are on top of the target's converted places; the export section asserts nothing
    removed, exactly one added sheet per place each export may show (players: GM-only excluded,
    disclosure ≥ (e)), only pages and sheets changed (no world image, system sheet or orrery),
    no renamed/deleted name or category label anywhere, no GM-only name in a players' export.
    42/42; **shown to fail** (40/42, exactly those two export checks) with the exporters passing
    `gm = true`. Runs ~10 min alone, but took 38 min in parallel with two others and 59 min
    alone on 2026-11-30: budget for an hour.
  * `regional_baseline.js --compare`: **IDENTICAL** after steps 3-4 (~4 min).
* **Step 5, dropping `viewSlot` (ruling 6): DONE 2026-11-30.** `WorldPlaces.add` never writes
  it, `update` no longer handles it, `unlinkView` is gone (nothing called it). A stored
  `viewSlot` (none in any repo save) is an unknown field, kept on update like any other.
  `_cleanSlot` stays for `convertPins`. Spec §4 and its banner updated. Checked in the app
  (add with `viewSlot` writes none; an old one survives an update), then `places_save_check`
  22, `places_panel_check` 29, `places_world_check` 32, `places_categories_check` 37,
  `pin_conversion_check` 25.
  **Known flake:** `pin_conversion_check`'s two "Old autosave" checks failed once (places `{}`
  on startup) when run straight after `places_save_check`, then passed 25/25 twice alone. That
  is the second flaky run of its fixed 3 s autosave waits; if it recurs, wait for the IndexedDB
  state instead of a fixed time.
* **The rework is BUILT (steps 1-5).** Nothing left on it unless Sean's interface review
  adds more.
* **Locator coordinate entry & v0.20.0 docs (2026-12-02): DONE.** Added **Lat °N** (`-90..90`),
  **Lon °E** (`-180..180`), and **Go** (plus `Enter` submit and inline range validation) to the
  bottom bar of `openLocator()` in `js/terrain_panel.js`, pre-filled with the current survey
  window's coordinates (`flexWrap: 'wrap'` for narrow windows). Verified in live Playwright
  (8/8, confirmed 0/3 when switched off) and `places_world_check.js` (32/32). Added item 13 to
  `changelog.md` and `README.md` (synced to `2026-12-02`, identical) and updated `faq.md` (new
  §15 *World Places*, old §15–§20 renumbered to §16–§21, updated §5/§6/§13/§14/§18, all 47
  internal anchors verified).
* **Safe `localStorage` writes & OTU cache purge (2026-12-02): DONE.** `safeLocalStorageSet` and
  `purgeOtuLocalStorageCache` in `js/core.js` (used by `core.js`, `io_manager.js`, `ui_menus.js`):
  purges expired (>24 h) `otu_cache_*` / `otu_meta_*` entries on startup, evicts live OTU cache
  and retries once on `QuotaExceededError`, and never aborts a map load or setting toggle when
  `localStorage` is full (never touches other apps' keys on shared GitHub Pages origins). Added
  as v0.20.0 item 14 in `changelog.md` and `README.md`.

From a brainstorm on the regional map interface. Sean finds it cumbersome; more observations
may follow. **These rulings replace spec D1 ("places are separate from views") and spec §8
("release 1 exports no places").** All of it is built (see "Built so far" above).

**Rulings — do not reopen:**
1. **Drop the engine's five suggested sites.** Sean mostly ignores them. They are never saved
   or exported.
2. **Remove pins. Places replace them.** The window is a fixed width (`VIEW_WIDTH_KM`, and a
   pin's stored `widthKm` is already ignored), so a pin holds only lat/lon, label, seed and
   field version, and a place already holds all of that. Removing pins loses only the exported
   regional sheets, which ruling 3 restores.
3. **Every place gets a regional sheet in the HTML and Obsidian exports.** Places are made only
   by hand, so the count surprises nobody. **If places are ever made automatically, review
   this ruling.**
4. **A GM-only place gets a sheet in GM-level exports only**, never in player exports.
5. **Older saves' pins become places when the file is loaded** (CLAUDE.md rule 6, "Removing a
   feature doesn't remove its saved data"). Each keeps its lat/lon and its label, takes "Site N"
   (slot + 1) when it had none, the name the export already used (`ExportCore.sheetLabel`), and
   keeps slot order, so the exported sheets stay as they were. **`terrainPins` stays on the hex
   state untouched**, on load and on every later save. A converted place needs a marker so that
   one the user deletes is not re-created at the next load.
6. **Places have not been released** (only Sean has them, in testing), so their format can still
   change: drop `viewSlot` (the link to a pin slot). Sean's test saves need not be protected.
   Pins shipped in v0.18, so they are what backward compatibility protects.
7. **An exported sheet shows its place's marker and name, and every other place inside it**,
   with GM-only places only at GM level. Converted pins therefore gain a marker, which is the
   one visible change to an older save's export.
   **A converted pin's category is `poi` (Point of interest)** (Sean, 2026-11-29): a core key
   both apps already know, so Navigator needs no change; the user can recategorise it.
8. **Remove the regional map's Render button.** Every control already re-renders on change, so
   it only redraws the view on screen.
9. **The full-world window's Cancel button becomes Close**, in both modes (moving the map and
   adding places). Each place is saved as its dialog closes, so "Cancel" undid nothing.

**For the build (engineering notes, no ruling needed unless marked):**
* **To retire:** the Sites list in `terrain_panel.js` (`refreshSites`, the five slots with Go /
  Pin / Clear), `TerrainPins.setPin`/`mergeSites` from the panel, the exporters' pin loop
  (`html_exporter.js` ~1086/1117, `obsidian_exporter.js` ~716/753 via
  `ExportCore.pinnedSitesFor`), `viewSlot` and `WorldPlaces.unlinkView`. `terrain_pins.js`
  may still be needed to read old pins for the conversion.
* **`findSites` feeds the harnesses:** `regional_baseline.js` records the five sites and renders
  sheets at sites 1–2, and `field_sites_check.js` tests the v3 site filters. Decide whether
  `TerrainField.findSites` stays as a harness-only function or the harnesses move to fixed
  points, before deleting it. v2 must still compare IDENTICAL.
* **Exported sheets now draw place markers.** Today the panel draws them on its own canvas
  after `paintResult()`, and `TerrainFrame.renderSheet` never sees them, so the exporters
  need the same marker layer, with the GM filter tied to the export level.
* **RTT mainworld names:** the panel files an RTT mainworld's places under the system name,
  and the exporters look bodies up by body name. `ExportCore._pinOwner` covers that for pins
  today; places need the same fallback, or an RTT mainworld's sheets vanish from the export.
* **No v0.18-era save with pins is in the repo.** `regional_v2_baseline.json` (v0.19.0.2,
  6 pins) is the only pinned file, so it is the conversion's proof unless Sean finds an older one.
* **Changelog v0.20.0 item 4** says the release puts no places in the exports; reword it when
  this ships.
* **Interface still open:** with the Sites list gone, what moves the map around a world
  (probably the Places list's Go). It comes under Sean's wider interface review.
* `utilities/test_regional_terrain.html` mentions Render; check whether it clicks it.
* The fog of war questions spec §8 parked (places in the HTML pages, Obsidian notes, the
  system sheet) are **not** decided by ruling 3, which covers regional sheets only.

#### v0.20.0 — WORLD PLACES RELEASE 1 (built and verified 2026-11-28/29)

Many named, categorised point places per world, saved in the `.json` and read by SS6 Navigator.
**`directives/world_places_spec.md` holds the decisions, the data shape (§4) and the plan
WP1–WP10 (§11)**, except where the rework above replaces them. The changelog has items 1–8
under v0.20.0, still "In Progress", with an identical README copy.

**As built (magnus WP1–WP6, WP11, WP12), and the choices that still bind:**
* **`js/world_places.js`** (`window.WorldPlaces`), loaded after `terrain_pins.js`. Keyed by
  `(hexId, body name)` through `TerrainPins.bodyNameOf()`; ids are unique only within a body,
  so `get` takes the body. Ids use `Math.random`, never the seeded `rng`. `capital` is kept
  only on a `city` or `town`. Moving a place refreshes its seed and field version, so its stale
  flag clears; only a real lat/lon change re-anchors it. Unknown fields are kept on update, junk
  records are skipped by readers, and an empty `places` is deleted from the hex state.
* **`placeCategories`** is a map-level save field on the `subsectorNames` pattern
  (`normalizePlaceCategories()` in `core.js`; keys must start `c_`). Wired into `io_manager.js`
  and `db_manager.js`; the fresh bulk import resets it, the neighbourhood import keeps it. Every
  edit calls `dbManager.savePlaceCategories()`. **A category's key is made once from its name
  and never changes**, so a rename never orphans places. Delete is refused while places use it.
* **Regional map (`terrain_panel.js`):** markers are drawn by the panel onto its own canvas
  after `paintResult()`, from a clean copy of the sheet (`cleanSheet`), with one
  `plateMapping()` for drawing and clicking. The edit dialog re-reads the stored record (the
  list row's copy was stale once). **Markers never touch `globe`**, which `compose()` bakes
  into the sheet's inset.
* **Escape traps:** the place dialog and the locator both listen in the capture phase on
  `document`, so `stopPropagation()` in one cannot stop the other; a `placeDialogOpen` flag
  makes the locator ignore Escape while the dialog is up. The category manager listens on
  `window` in the capture phase, which runs first.
* **World Map and world image (WP12):** markers are drawn by `hex_editor.js`
  (`_worldPlacesLayer()`) on top of the finished canvas, **never inside `PlanetRenderer`**,
  which the exporters share. `PlanetRenderer.projectPoint()` is the forward form of each
  projection's inverse. **Ruling (Sean, 2026-11-29): Download Map saves what is on screen,
  places included**; each panel's **Show GM-only places** toggle is off each time it opens and
  never saved. **Ruling (Sean, 2026-12-01): a "Show places" checkbox appears on both the world
  image and the World Map whenever the body has at least one place**, on each time a panel opens
  and never saved; unticking it hides all places on screen and in Download Map, and disables
  (greys out) **Show GM-only places** until re-ticked.
* **Master seed in the file (WP11). Ruling (Sean, 2026-11-29): a loaded file's seed replaces
  the browser's; a file without one keeps the browser's.** Clear Canvas and the OTU imports
  leave it alone.
* **Autosave reload race, fixed:** `syncAllHexes()` clears and rewrites the hex store in ONE
  IndexedDB transaction, so an interrupted sync keeps the previous autosave whole.
* **RTT mainworld name, fixed by an exporter fallback** (Sean chose it over renaming saved
  data): `ExportCore._pinOwner(hexId, body)` returns the hex's map-record name for a mainworld
  whose pins are filed there. **Navigator will need the same fallback if it ever reads RTT.**
* **Harness trap:** a chunked save part holds `hexStates` as `[hexId, state]` pairs.

**Checks** (from the repo root; "server" = `python -m http.server 8765`):
`places_save_check.js` (22, server), `places_panel_check.js` (29), `places_world_check.js` (29),
`places_categories_check.js` (37, server), `places_release_check.js` (40, server, ~10 min:
render proof, exports, round trips, both solo_6 saves), `seed_save_check.js` (21),
`autosave_race_check.js` (7), `places_worldmap_check.js` (43), `rtt_pin_export_check.js` (28,
pins before the rework; now places, count unchanged), `places_export_check.js` (19, ~5 min).
Several assert that exports hold no places and that pins stay views; **the rework changes
both, so update those checks with it.**

**Sample save: `sectors/places_release1_sample.json`** (v0.20.0, the baseline map with 11
places on 6 bodies in MgT2E systems, 2 GM-only, 1 capital, one custom category
`c_glimmerwyrd_monolith`). Made with `places_release_check.js --keep <file>`, which rewrites
the random place ids. Navigator's WP10 loads it.

**SS6 Navigator:** WP7 (parse) and WP8 (model and styles) are done. **WP9 is next, done in a
Navigator session, never from magnus** (Sean, 2026-11-28); Sean hands that session
`directives/world_places_navigator_handoff.md`, which holds the as-built detail and traps.
Navigator's `Place.ViewSlot` is nullable, so dropping `viewSlot` (rework ruling 6) breaks
nothing there; tell the next Navigator session.

#### v0.19.0.2 — TERRAIN FIELD VERSION 3 (rulings, Sean, 2026-11-26) — ALL 10 STEPS DONE

**Where it came from.** Sean's Unity port, SS6 Navigator (`../ss6_navigator`), found generator
issues while porting the terrain. Its list is
`../ss6_navigator/Assets/_Project/Docs/GENERATOR_ISSUES.md` (checked against v0.19.0.1). On
2026-11-26 each issue was checked here against the code by reading it; what follows is confirmed.
Read `terrain_spec.md` §3 (the field version) before starting.

**The three bugs version 3 fixes:**
1. **Regional sheets are seeded differently from the globe (their #1).** On field version 2,
   `continentHeight()` in `js/terrain_field.js` (~142) seeds the smooth term with
   `(plates.warpSeed || 0) ^ 0x9e37`; the globe, `_continentHeightV2()` in
   `js/planet_renderer.js` (~237), uses `_v2Seed = continentSeed | 0`. **Everything else
   matches** (the `-ph` grid, the warp frequency/octaves/persistence, the plates from the `-cn`
   seed, `CONTINENT_FREQ`). That term carries `1 − maskWeight` of the height (65% in Solo 6), so
   on v2 the regional sheet, its CDF and sea level, `findSites`, names, rivers, lakes and the
   panel's locator map all describe a different planet from the world image. Example: Tutin
   (18-J-1624) at 0°N 4°E is sea on the globe (0.21; sea level 0.40) and land on the sheet
   (0.67). **The panel can't reveal it** — the locator uses the same wrong context — only a
   comparison with the world image does. The comment above that line saying the two "cannot
   drift apart" is false.
2. **Lakes sit above the land round them (their #6).** `_hydrology()` (`terrain_field.js`) sets
   `lakeLevel` (~864), *then* the INCISION pass (~870–915) lowers every non-lake cell by up to
   `max(30 m, 0.16 × localReliefM)` and skips lake cells. The outlet carries the most flow, so
   it is cut deepest and the rim ends up below the lake (50–140 m in SS6's 3D relief). Barely
   visible in this app's 2D sheets.
3. **Temperate worlds' sites come out as snowfields (their #5).** `findSites` (~1192) scores
   `relief × 3 + (h − seaLevel)` and never tests latitude. With `planetReliefM` 12,000 m,
   top-percentile ground stands above the snow line `(tempK − 255) × 180` m
   (`terrain_render.js` ~855). Castel 287 K: first site Snowfield 100%; Kuala Belait: Polar Ice
   Cap 100%.
Also in scope, no output change: **their #3** — `continentHeight` computes the 6-octave `detail`
and throws it away on v2 (move it into the v1 path); **their #4** — the comment above
`buildRegional` (~921) still describes the old equirectangular window. **Their #2** (v1 globe
uses an integer CDF rank, the regional field interpolates) **stays as it is**: v1 is frozen.

**What changes and what doesn't (confirmed 2026-11-26):**
* **Unchanged:** globes, the flat map, the System Sheet and the orrery — identical on v2 and v3
  (`planet_renderer.js` is already right and is not touched). Version-1 (Classic) maps. Every
  version-2 map, unless the user ticks the new box.
* **Changed on v3:** the regional sheet at any given lat/lon (coastlines, sea/land, heights;
  plate ranges mostly the same), sea-level calibration, the five site buttons, rivers, lakes,
  names, the locator. Exports render sheets **only for pinned sites**
  (`export_core.js renderRegionalSheet` takes a pin), so a pinned sheet's export changes; the
  derived buttons are never exported. Export files already made are static.

**Rulings (Sean, 2026-11-26) — do not reopen:**
1. **Field version 3**, bundling the seed fix, the lake fix and the site filters, so a map
   changes once. Version-2 maps keep their current regional sheets and sites; **new maps start
   on 3.**
2. **A visible upgrade that is also the rollback — no hidden setting.** A checkbox
   **"Corrected regional terrain"** under Use Classic World Images, shown only while Classic is
   unticked (like the climate-codes box). Unticked on v2 maps; ticked on v3 maps and new maps.
   Ticking sets 3, unticking sets 2. Note under it (draft): *"Draws regional sheets from the
   same terrain as the world image, so coastlines and seas line up. Changes regional sheets and
   suggested sites on this map; world images are not affected."* A toast on change, like the
   terrain-model one. **No new saved field** — `terrainFieldVersion` is already saved.
3. **Site buttons: both filters**, v3 only. `findSites` rejects candidates poleward of the polar
   cap's start (`polarOverlay` `angleDeg − fadeDeg`; a null overlay = no cap) and candidates
   above the local snow line (with a margin for local detail). If fewer than `count` pass, the
   rest are filled from today's ranking, so frozen and ice worlds keep today's picks. The score
   is unchanged. `findSites` needs the world's temperature and type passed in.
   **3a. The shortfall fill (Sean, 2026-11-26, amends ruling 3).** Filling from today's
   ranking gave the snowiest ground back on temperate worlds where nothing passed (Tannokayo
   284 K: 76–95% snow; Igdir 290 K: up to 86%). So: **where the world has bare ground at all**
   (equatorial snow line above sea level, i.e. warmer than 255 K), the shortfall is filled with
   the remaining candidates **least far above the snow line first** (polar ones last). **Where
   the snow line is at sea level** (255 K or colder), it is filled from **today's ranking**, so
   frozen worlds keep today's picks. Ice and cold-desert worlds are never filtered at all.
   Rejected: today's ranking everywhere (option A) and least-snow everywhere (option B).
4. **How it is explained to users:** *"Regional terrain sheets didn't always match the world
   image. Now they do."* Draft changelog items (one sentence each; Sean approves the wording):
   * **Fixed — Regional terrain now matches the world image:** on Tectonic maps, a regional
     sheet's coastlines, seas and land now line up with the world image you opened it from,
     where the two used to disagree; existing maps keep their current sheets unless you tick
     **Corrected regional terrain**.
   * **Improved — Survey site buttons:** the five suggested sites on a world's regional sheet
     now land on ground that matches the world image and avoid snowfields and polar ice, where
     they used to open many temperate worlds on solid snow.
   * **Fixed — Lakes held by their shores:** lakes on regional sheets now sit in their basins,
     where most used to stand higher than the river outlet cut through their shore.
     *(Redrafted 2026-11-26: "a few" was wrong, since 2,286 lakes on 42 of 46 baseline sheets
     were affected. **Sean approved this wording 2026-11-26.**)*
   All three items are in `changelog.md` and `README.md` exactly as written here.
5. **Lakes: hold the shores** (Sean, 2026-11-26), v3 only. River incision may not cut a cell
   bordering a lake below that lake's surface, so each lake keeps the level its basin holds and
   leaves over a sill. The re-levelling (lower a lake to its lowest rim cell, drop it if it no
   longer holds water) stays, as a safety net for sea cells on a rim. **Rejected: lowering lakes
   to the cut rim** (the original plan). It drained about two thirds of lake area: 2.60% → 0.83%
   of land on the baseline, and hydrographics 7 went 1.70% → 0.20%, failing the Earth 2% gate.
   The lake constants were calibrated (2026-09-16) on lakes whose levels came from real basins.
   Only the incision afterwards was wrong. **Hydrographics % is not affected by either option**
   (measured): ocean cover matches the hydro digit to within about a point on every baseline
   body, because sea level is a planet-wide percentile, and lakes add only about 0.5% of the
   surface at hydrographics 7.

**Engineering decisions (no ruling needed):**
* **TRAP — fix this first.** `sync()` in `js/ui_menus.js` (~4744) sets
  `terrainFieldVersion = checked ? 1 : TERRAIN_MODEL_DEFAULT`, and `io_manager.js` (~617) calls
  it straight after reading the file. Once the default is 3, **every v2 map would be silently
  upgraded on load.** Sync must keep the loaded value. The `io_manager.js` fallback stays 1.
* **One shared continent-height function** for v2/v3 (e.g. in `terrain_tectonics.js`), called
  by both files so they can't drift again. The v2 path keeps the old `warpSeed ^ 0x9e37` seed
  byte-for-byte.
* **Lakes (v3):** ~~after incision, lower each lake to its lowest rim cell and drop lakes that
  no longer hold water~~ **superseded by ruling 5 (hold the shores)**. Re-levelling is kept
  only as a safety net.
* **Pins record the field version** they were made under (new optional pin field). A mismatch
  with the map shows the amber stale state, the same way `staleSeed` does. A pin with no
  recorded version is never flagged. *(Built in step 6.)*
* Every existing `>= 2` gate (hydrology in `terrain_panel.js` / `export_core.js`, climate
  codes, the rivers note) already admits 3 — check each anyway.

**As built (all 11 steps done 2026-11-26/27; the history is in `changelog.md`):**
* **The baseline map: `sectors/regional_v2_baseline.json`.** Made by the app itself (MgT2E
  bottom-up on subsectors 1-A and 1-B, **master seed `RegionalBaseline`**, field version 2),
  72 systems, 6 pins: Denjoy (mainworld, slots 0 and 3), Nyuzen (mainworld, slot 2), Josev VI,
  Igdir B-I-a (moon), Alibunar A-II (ice). **Never regenerate it**; `--build` refuses to
  overwrite it. Its hashes are `utilities/regional_v2_baseline_hashes.json`, from
  `utilities/regional_baseline.js` (36 bodies: CDF, sea level, the five sites, locator, globe
  and mercator pixels, sheets at sites 1–2, and the 6 pinned export PNGs with the clock frozen;
  inputs captured from the real UI). Options: `--compare <hashes>` (exit 1 on any difference),
  `--field-version N`, `--only globes`. Socorro and Alibunar A-II (hydro A) have no sites at
  all, because the whole world is below sea level.
  **Hashes re-recorded 2026-12-28 (Sean's OK).** The old ones, from v0.19.0.2, showed 283 differences, all deliberate:
  the 2026-12-12 rulings (MgT2E water from the UWP digit, ice caps from Kelvin) changed the inputs of 30 of the 36 bodies,
  and the sheet's label "Centre" became "Center", which changed all 6 pinned PNGs. Proved by putting each back: with the
  old inputs all 36 bodies matched the old hashes, and with the old spelling all 6 PNGs did. If a later change to inputs
  or labels is deliberate, prove it the same way before re-recording.
* **One continent-height function:** `TerrainTectonics.continentHeight(...)`, called by both
  `planet_renderer._continentHeightV2` and `terrain_field.continentHeight`.
  `terrain_field.smoothSeedFor()` gives the old `warpSeed ^ 0x9e37` on v2 and `contSeed | 0` on
  v3 (it throws on v3 with no seed). **`TerrainField.baseHeight(ctx, wx, wy, wz)` is the only
  way callers read the base field.** `PlanetRenderer.heightAt()` is a read-only probe for checks.
* **Lakes (v3):** `_hydrology()` gives each lake's neighbours a `shoreFloor` that incision may
  not cut below, then re-levels as a safety net; gated by `opts.relevelLakes`
  (`ctx.fieldVersion >= 3`).
* **Sites (v3):** `findSites(ctx, seaLevel, count, [sampleN,] world)` filters only when
  `ctx.fieldVersion >= 3` and `world` is given. One measure, `siteExcess()`. **The snow line has
  one definition**, `TerrainRender.snowLineEqM()` / `snowLineAt()`, used by `shade()` and the
  filter. `SITE_SNOW_MARGIN = 1.0` (the full local relief; at 0.5, 14 of 80 passing sites were
  over 5% snow). **The rework above drops the suggested sites; see its build notes before
  touching this.**
* **The controls:** the **Terrain Model** radio pair in `hex_map.html`, Tectonic first with
  **Corrected regional terrain** (`#input-corrected-regional`) under it, then Classic, which
  **keeps the old id `#input-classic-world-images`**, so `.checked` still means Classic to
  every harness. `lastTectonicVersion` (`ui_menus.js`) means a Classic round trip never
  upgrades a v2 map; after a load, `io_manager` calls `syncTerrainModelControl({ loaded: true
  })`, which resets it to the file's version.
* **Pins** record `fieldVersion`; a mismatch is stale, and a pin with no version never is.
* **Every `>= 2` gate admits 3**, and there is no `=== 2` anywhere.

**Traps this release paid for:**
* **The Save button also goes through `downloadBlob`**, so an export check's ZIP stub must
  restore the real one around a save, or the save never downloads.
* **A check that passes by coincidence:** the first "v1 file gives 3" check passed only
  because the previous map was also on 3 (load a v2 map first), and the first sites check
  averaged over worlds and missed a per-world failure. Make each check able to fail on its own.
* SS6 Navigator was told it can delete `PATCHES` from its `Tools/regional_reference.js`; that
  repo is Sean's to change.

#### CARRIED FROM v0.19.0 / v0.19.0.1 (both released) — rulings that still bind

**Wiki-published systems (v0.19.0).** Users load the Traveller wiki's published system details
for canonical OTU systems as ordinary **T5** systems.
* **Never contact the wiki.** The app ships a dated snapshot and never contacts the wiki; the
  developer refreshes it every 6–12 months. **`utilities/wiki_fetch.py` and the old
  `scrape_wiki.py` are local only** (gitignored, removed from `develop` and `main` on
  2026-11-24, during a DDoS on the wiki; the last committed copies are in history before that).
  **Don't run either, or contact the wiki in any other way, until Sean says it is OK.**
* **Pipeline** (Python, MediaWiki API; fetching separate from parsing): `wiki_fetch.py` →
  `otu_systems/raw/` (+ `raw/index.json`); `wiki_parse.py` reads `raw/` + `corrections/`,
  rebuilds `otu_systems/clean/` (one JSON per system) and `parse_report.md`, offline;
  `wiki_build.py` writes **`js/otu_system_data.js`** (`window.OTU_SNAPSHOT`, GENERATED — never
  hand-edit; loaded by a plain `<script>`, no `fetch`). Refresh: fetch `--dry-run`, fetch
  (`--prune` to drop removed pages), parse and read the report (every new item is a question for
  Sean, one at a time; rulings go into `corrections/`), fetch `--travellermap`, parse again,
  build, spot-check in the app. `PYTHONIOENCODING=utf-8` in Git Bash; needs `requests`.
* **Staging rules:** plain JSON, not SQLite (`traveller_systems.db` is reference only).
  Corrections are never written by a script. Key everything by wiki page title + body name
  (`@<orbit>` where a page repeats a name), never by row IDs. Scripts write CRLF.
* **Parser rulings (Sean, 2026-11-16)** — the detail lives in `wiki_parse.py` and
  `corrections/`: a bare moon distance is planetary diameters, "R= N"/"N Radii" are radii;
  several pages for one sector + hex are merged, with `page_priority` corrections deciding
  disagreements; a star written into a planet row is a companion in that orbit and the bodies
  under it are its planets; GS = Small, GL = Large; a gas giant with no Small/Large loads as
  Small; "Re" after a UWP is the trade code Re; malformed UWPs were fixed one by one by Sean;
  where the wiki's star types disagree, TravellerMap's `Stellar` wins; the mainworld is
  TravellerMap's for the hex (`otu_systems/travellermap_mainworlds.json`); "Trojan Reaches" →
  "Trojan Reach"; Dynam is `single_hex_only`; non-system pages are excluded.
* **Loading rulings:** bulk loads only where sector, hex and **TravellerMap's** mainworld name
  match (short sector codes like "Spin" accepted; `single_hex_only` never matches) and keeps the
  map's mainworld and its UWP; a single hex takes any snapshot system, wiki mainworld included.
  A hex that already has system details is asked about first. Companion roles by orbit band
  (0–5 Close, 6–11 Near, 12+ Far); a second star in the primary's own field is a Companion
  inside orbit 0; size-0 planets load as belts; rings load as size-R ring moons; Sol's Kuiper
  objects load inside the belt. Derived fields are filled (trade codes, climate, rotation);
  anything T5 would roll stays blank (diameter/gravity/mass/density too), and a body whose UWP
  has a '?' gets no codes. Loaded stars get `estimateT5Luminosity`. No bodies are added.
* **Naming (Sean):** "Wiki-Published", not "Published", everywhere a user reads it; ids,
  function names and the `[Published Systems]` log tag are unchanged.
* **Where:** `js/add_otu_system_info.js` (`window.PublishedSystems`); importers call
  `applyOtuSystemData(slotNums)`; Import menu → Import Wiki-Published Systems; right-click →
  LOAD WIKI-PUBLISHED SYSTEM…; the import dialogs' checkbox.
* **Still open:** the wiki's content licence — shipping a snapshot redistributes its text.
  Sean's call.

**MgT2E System Editor rulings (v0.19.0, Sean, 2026-11-18):**
* A typed atmosphere is never changed by generation — treated like a locked mainworld's
  (`isAtmFixed`): Runaway Greenhouse still flags but keeps the code; Auto-Taint adjusts ppo
  instead of the code.
* A moon added with +Moon (`editorAdded: true`) is protected from Hill Sphere Wipe, Moon
  Discarded and Roche Shred, like the mainworld moon, and never upsizes its parent gas giant.
* The Hill Sphere limit uses the world's **final** eccentricity, after the tidal-lock re-roll.
* A typed TL stays as typed; the world still gets the Mining / Research / Military
  classification, and the dice are still rolled.
* A ring added in the editor (`editorAdded`) is protected from the Hill Sphere < 0.5 pd wipe.
  Rings show in the editor, the hex accordion and the orrery tooltip only — not the System Sheet
  or exports.
* Extra rings that v0.18.3 saved into maps (the `_raw.rings` aliasing bug, fixed in v0.19.0)
  are **not repaired**; users delete them with ✕ (Sean, 2026-11-19).

**Expand System rulings (v0.19.0.1, Sean, 2026-11-19 and 11-24):**
* **Every expand asks how to treat the mainworld's trade codes** — CT, MgT2E and T5 Expand
  System, and MgT2E Expand Socioeconomics on a hex with no system — once per action, last choice
  remembered for the session: **keep and add placement codes** (default; existing Sa/Lk/Tz and
  T5 climate codes shape placement), **keep exactly** (placement must fit; no Sa → never a
  moon), or **recalculate** (old behaviour; T5 recalc rerolls moons by stripping Sa/Lk from the
  generator's copy). Codes that contradict the UWP: warn, then accept. Mongoose expanding a T5
  world: only Sa controls placement. T5: a climate code moves the orbit to fit Chart D, nearest
  valid orbit. CT: Sa with no gas giant adds one. Only for a hex that already has a mainworld;
  not for Generate System or the System Editor. No new saved field.
* **Every Expand overwrites the whole system:** other editions' systems and legacy `*Physical`
  copies are removed; every edition's mainworld and socio records stay; the dialog warns first
  (`clearOtherEditionSystems`, `_expandOverwriteWarnings` in `ui_menus.js`).
* **Deliberate side effect:** MgT2E now locks a lunar mainworld's atmosphere in fresh
  generation too, so such a hex generates a different system than v0.19.0 from the same seed.
* **Harness trap:** `SystemEditor.openEdit()` silently does nothing while an editor is open. A
  test loop must close the editor and the orrery and check the new hexId opened, or it re-tests
  the first system and reports clean.

#### OPEN ITEMS — none scheduled; ask Sean before starting any, one question at a time

1. [ ] **Hand-check, v0.18.3:** on Windows Chrome, does releasing Alt after an Alt + drag of a
   border/region name move focus to Chrome's menu button? A headless browser cannot show it.
2. [ ] **Hand-checks from v0.18.1.4 — never confirmed done** (it was dated 2026-11-08 without
   saying). Orrery: hovering a moon shows "Orbit: Dee (D)"; Close moons ring inside Far ones and
   T5 tooltips show no "PD from parent" line; a moon of a size-0 planet orbits at Earth-size
   pace. T5 hex accordion: Rotation text for Tz / Close moons; Climate Zone on non-mainworlds
   follows each body's code (gas giants and belts blank). System Editor: +Moon → ☆MW gets a
   Close/Far letter, Sa (+Lk when Close) and keeps them through a second Save (**confirmed
   2026-12-13**, test plan E.8); ☆MW on an
   existing moon keeps its place; a new T5 system's size-0 planets have no moons. Exports: CT /
   T5 / RTT planets show hex grids in Diamond/Sinusoidal. Right-click → WORLD DETAILS opens the
   Ctrl+click panel. Subsector names: long names shrink then ellipsis; White Background Mode.
3. [ ] **World images ignore tidal lock outside T5** (deferred by Sean 2026-11-02). T5 Tz worlds
   got split hemispheres in v0.18.2 behind Use Climate Codes; `TIDAL_LOCK.MAP` is drawn by
   nothing else. It changes a renderer input, so `terrain_spec.md` §3 applies and it needs his
   ruling first.
4. [ ] **CT, RTT and AoW repeatability is unchecked** (deferred 2026-11-02). T5 was fixed (trap
   9 below) and MgT2E is clean. Test: generate a hex, generate it again, generate 3 other hexes,
   generate it a third time; compare `JSON.stringify` with `name`/`names`/`_*` keys dropped.
5. [ ] **Undo memory on huge maps.** Undo keeps up to 5 whole-map copies, so a ~500 MB map
   needs ~3 GB of heap. Not a string cap (R12 fixed those) — the next ceiling.
6. [ ] **Suspected, not verified:** undo snapshots hold hexes, routes and (opt-in) route
   definitions and name positions — not `hexBorderAssignments` or the border/region definitions —
   yet the Border Manager's delete prompt says "can be undone with Ctrl+Z". Check before relying
   on it.
7. [ ] **Not exercised:** System Editor-built satellite mainworlds (ringed gas giant, legend).
   CT bottom-up and MgT2E bottom-up produced 0 Sa mainworlds in 640 hexes each (pre-existing,
   not investigated). The Map Legend is not drawn into exports.
8. [ ] **Worth a second opinion from Sean:** on Mercator/flat maps the T5 Tz twilight ring widens
   toward the poles (correct for a constant-km ring through the poles).
9. [ ] **The 2026-11-19 MgT2E editor bug report (K7 V system, hex 0708):** both bugs are fixed
   (Derived Properties in v0.19.0.1; the ring build-up in v0.19.0). Replying to the user is
   Sean's — ask whether it has been sent before mentioning it again.
10. [ ] **Player terrain editing on the regional map (future; recorded 2026-12-10, after
    v0.21.0 ships).** Players reshape a world: raise or lower ground, add or remove water, paint
    biomes (forest, snow and so on), with the change shown on the world image too and saved in
    the `.json`. Investigated read-only on 2026-12-10; Sean chose this approach (option A) over a
    paint overlay, per-world knobs or doing nothing. Nothing is built and no ruling is made yet.
    * **The design:** each edit is a small vector stroke on the body, in sphere coordinates
      (`{tool, lat, lon, radiusKm, amount}`), never a pixel raster (MBs per window; the chunked
      save's size wall). Stored as an optional `state.terrainEdits["<body name>"]` on the hex
      state, so it saves and autosaves whole like places (spec §8). Absent means no edits; it
      must never join `HEX_VIEW_STATE_KEYS`; key by body name, never `orbitId`.
    * **Where it hooks in:** one new module (e.g. `js/terrain_edits.js`) loaded before both
      `terrain_field.js` and `planet_renderer.js`, guarded `if (window.TerrainEdits)` because
      `verify_field_v1.html` loads the renderer alone. Both tiers already read one height
      function of a sphere point (`planet_renderer.js` `_continentHeight`/`_remapHeight`;
      `terrain_field.js` `buildRegional` `baseH`), so a stroke applied there reaches the world
      image, the flat maps, the orbital globe, the locator preview, the regional sheet and every
      export through the shared pipeline (spec §6). On the regional map apply it before erosion
      and hydrology, so rivers and lakes respond.
    * **Phases:** (1) height and water strokes on both tiers; (2) painted biomes. Forest and
      similar do not exist yet: the world image has no biomes, and each new one needs the four
      parts of spec §4.1 plus a twin colour in `planet_renderer.js` (spec §5).
    * **Must hold:** a body with no edits renders byte-identically (the 30-image proof, spec §3.2,
      and `regional_baseline --compare`); every renderer loop needs the hook, so check them all
      (hemisphere, sinusoidal, Mercator, Mollweide, diamond, approach view, `buildGlobalPreview`).
      Record seed and field version on the edit layer and show staleness as pins did (spec §8);
      store water and biome edits as targets ("water here"), not offsets, so they survive a
      World Look upgrade.
    * **Known limits:** the flat world map is 800 px (~50 km/px on a size-8 world), so edits under
      ~50 km show only on the globe and the regional map. The world image draws no lakes (spec
      §1), so a regional lake shows there only if painted as water. A regional render takes
      seconds, so painting needs a quick overlay while dragging and a full render on release.
    * **Questions for Sean before building, one at a time:** (a) must Navigator show edited
      terrain (it draws from the master seed, so it needs the same stroke logic in C#, done in a
      Navigator session)? (b) is "no edits under ~50 km on the flat world map" acceptable?
      (c) may a biome be painted anywhere, or only where the world could plausibly support it
      (art, not a rule)? (d) is undo for painting needed in phase 1 (pins take no snapshot,
      spec §8)?
11. [ ] **Hex-map world editor (future; recorded 2026-12-11).** A Traveller-style hex map of a
    world, one symbol per hex (like travellerworlds.com), that players can edit from a fixed
    symbol list. Investigated read-only on 2026-12-11. Nothing is built and the questions
    below are not ruled yet.
    * **Sean's direction so far:** the hex map is **one more projection** beside Sinusoidal,
      Mercator, Mollweide, Diamond and the globe. A player may choose it as a world's **final
      map**, the one they see and export, and never look at a realistic map. **No other
      projection is blocked or replaced.** For now, hex edits and item 10's painting share
      **one edit layer** (the same optional `state.terrainEdits["<body name>"]`, the same
      height hook), so the feature is built once with two ways to enter edits.
    * **How it works:** the hex view is **derived** from the world's current terrain (each cell
      classified from the field), so it starts as a faithful hex version of the realistic map.
      Only the cells a player changes are saved. Absent means no edits; never join
      `HEX_VIEW_STATE_KEYS`; key by body name, never `orbitId`.
    * **Phases, each usable on its own:** (1) read-only hex projection: no field change, so no
      versioning risk; (2) editing and saving cells, shown on the hex view only, which is all a
      hex-only player needs; (3) feeding the edits into the realistic renderers and the regional
      map, so their coasts and mountains follow the hex map. Phase 3 is the item 10 hook and
      carries all of item 10's "must hold" rules (byte-identical unedited bodies, every renderer
      loop, before erosion and hydrology).
    * **What exists today:** nothing. `_drawHexGrid` (`planet_renderer.js`) only strokes
      outlines in screen space on Sinusoidal and Diamond; a cell has no address and no point on
      the sphere. The editor needs real sphere-anchored cells. `traveller_worlds_importer.js`
      imports system data only, not maps. Scale is ~1,000 km per hex (`rules/t5_data.js`
      Tz `MAP`), so a 120–220 km regional sheet sits inside one hex.
    * **Also needed:** an optional per-world "which map is final" setting (absent = as today);
      exporters put the hex image where the flat map goes, gated at generation time (spec §7).
    * **Known risk:** in phase 3, hex-shaped edits make hex-shaped coasts unless they are
      blended into smooth targets with the seeded detail kept inside each hex.
    * **Rulings (Sean, 2026-12-11):**
      * **Manual editing always wins.** Painted water beats the Hydrographics digit: the map
        shows what the player painted, even where it disagrees with Hydro.
      * **Navigator must show edited worlds.** The same edit logic is needed in C#, built in a
        Navigator session (never from Magnus). This also answers item 10 (a).
      * **The 20-triangle layout.** The hex map is the classic Traveller world map: the sphere
        as an icosahedron, unfolded into five points top and bottom around a zigzag band, each
        triangle filled with hexes. Chosen over a flat grid laid on a flat map.
      * **Phase 1 T5 symbol palette (Sean, 2026-12-14):** 11 terrain symbols — `11 Clear`,
        `13 Rough`, `14 Woods`, `21 Mountain`, `22 Desert`, `31 Ocean`, `32 Islands`, `36 Icecap`,
        `71 Ocean Depth`, `74 Crater`, `81 Volcano`. Tidally locked zones (`41 Baked`, `42 Twilight`,
        `43 Frozen`) are NOT paintable symbols; show them as a visual zone overlay on tidally
        locked worlds so every hex preserves its underlying landform. Full planning spec:
        `directives/world_hex_editor_spec.md`.
      * **Triangle edge hex count (Sean, 2026-12-14):** `N = clamp(Size, 1, 16)` hexes per
        triangle edge (~1,000 km/hex, `10·N² + 2` cells, `5·N` around the equator, matching
        `_drawHexGrid`; capped at 16 / ~2,562 cells for T5 Big Worlds `G+`).
      * **Local blending around edited hexes (Sean, 2026-12-14):** only edited hexes (plus a
        smooth domain-warped transition zone) modify the world image; untouched regions stay
        pixel-identical to the original procedural world. Include a "Fill All" tool in the editor
        for sculpting a world from scratch.
      * **Entry point & Phase 1 scope (Sean, 2026-12-14):** `Edit Terrain (T5 Grid)` button on
        **both** the World Image modal and the Flat Map modal; Phase 1 is editor-only (updating
        the realistic world image), with standalone T5 Hex projection/export deferred to a
        follow-up.
      * **World-scale propagation & World Look (Sean, 2026-12-14):** edited world images update
        all world-scale surfaces & exports (hemispheres, flat maps, orbital globe, System Sheet,
        HTML/Obsidian exports); regional maps stay untouched in Phase 1 (with a notice); works on
        any World Look `v1–v4` without needing a `v5` (unedited worlds remain byte-identical).
      * **Special world types palette (Sean, 2026-12-14):** all 11 symbols are always available
        on every world type (consistent with D1; `Ocean`/`Ocean Depth` use exotic sea colours on
        exotic worlds and standard blue ocean stops when painted onto dry/rock/ice worlds).
    * **Phase 1 BUILT & VERIFIED (2026-12-14; WH1–WH6 complete):**
      `js/world_hex_grid.js` (20-triangle pole-aligned `GP(N,0)` grid, `O(1)` lookup, 2D net),
      `js/terrain_edits.js` (11-symbol catalogue, `state.terrainEdits[bodyName]` storage,
      World → T5 classifier, T5 → World domain-warped guidance engine), `js/world_hex_editor.js`
      (interactive T5 grid modal with vector icons, 1/7-hex brush, eyedropper, Fill All,
      Undo/Redo, Reset, zoom/pan, Tz zone overlay), guarded `_activeEditCtx` hook in
      `js/planet_renderer.js` (all 6 render loops + `buildFieldSampler`), buttons on World Image
      & Flat Map modals (`js/hex_editor.js`), propagation in `export_core.js`,
      `approach_viewer.js`, `system_sheet.js`, and Phase 1 notice in `terrain_panel.js`.
      Checks: `node utilities/world_hex_grid_check.js` (137/137),
      `node utilities/world_hex_classify_check.js` (16/16),
      `node utilities/world_hex_editor_check.js` (14/14, incl. `verify_field_v1.html` 30/30,
      v0.13.3 & v0.18.3 old saves, fail-proof verified: `_setActiveEdits` off → 4 FAIL).
      Full spec: `directives/world_hex_editor_spec.md`. Phase 2 (regional maps) built
      2026-12-28. Still future: standalone `T5 Hex` projection/export, Phase 3 (Navigator C# port).
12. [ ] **MgT2E anomalous worlds to the WBH (after v0.21.0; Sean, 2026-12-11).** Every Step 7
    anomalous world shares an existing slot's orbit, orbits the primary and is P-Type; the WBH
    rolls a fresh Orbit#, picks a random star or pair, and makes it P-Type only around a pair.
    The WBH text, the five code differences and the counts are under "ORRERY: BODIES NEVER
    OVERLAP" in §0.0.D ("Seen in passing"). **Ruling: fix after v0.21.0 ships, not in it.**
    Still open, one at a time: what to do when a rolled Orbit# lands on an occupied one (WBH
    silent), and the order to fix the five differences.
13. [ ] **T5 moons sharing an orbit letter: spread them in the orrery (after v0.21.0; Sean,
    2026-12-11).** T5 is silent on two satellites in one letter, so the engine keeps them as rolled
    (no house rule). Display-only: in `js/system_viewer.js` `_moonSlots`, moons with the same `ring`
    slot get distinct drawn rings (like `drawPd`), never printed or exported as data. Test case
    18-A-0306 Dazhuang V-b/V-c (both S; T5 macro, seed TravellerMagnus, subsectors A-B); rerun
    `orrery_overlap_check` for T5 after. Changelog item 10's "moons never overlap" is not yet true
    for this T5 case in v0.21.0.
14. [ ] **CT and T5 single-body regenerate (`↻`) in Edit System (Sean, 2026-12-13).** Currently
    `_regenerateBody` (`js/system_editor.js`) only supports MgT2E's flat `worlds[]` list and shows
    "Regeneration is only available for MgT2E systems" on CT/T5. Extend it to handle CT's
    `orbits[].contents` / `capturedPlanets[]` / `star.nestedSystem` and T5's
    `stars[].orbits[].contents` / `mainworldUWP` shapes, preserving hand-set `_manualFields` on the
    target and restoring every other body unchanged.
15. [x] **Orrery Distances window. BUILT 2026-12-23 (Sean: "Build it"), v0.23.0 changelog item 1.** The **Distances** button or **D** in the orrery opens a window: one
    "From" world, live Mkm to every other world at the orrery's date.
    * **Ruling (Sean, 2026-12-22): how close a path may pass to a star is user configurable, 1 to
      100 star diameters, default 10** (from the star's centre, like the 100D limit). Kept in
      localStorage `traveller_orrery_star_clearance`, never in the map file.
    * **As built:** `js/star_path.js` (pure geometry: exact shortest path round any number of
      circles, overlapping or not); the window is in `js/system_viewer.js`. Positions use true AU
      and `_worldAngle` / `_starAngle`, which the drawing now uses too; never screen positions.
      A world inside a circle shrinks that circle to its own distance. "No clear path" is real but
      rare: a world walled in by several stars' circles (solo_6 18-A-0405 at 100 diameters).
    * Off for RTT (invented AU). Ordinary belts are left out; a belt mainworld, or a companion at a
      stand-in distance (CT "Close"), shows "~". Moons count at their planet.
    * AoW star size reaches the viewer as `radiusAU`, not `diam`, so the System Sheet doesn't change.
    * On the map, D still opens Player Disclosure; the orrery catches the key first.
    * **Units are explained in the window** (`#sv-dist-units`: Mkm, centre to centre, 1 AU in Mkm) and
      under Distances in `help_orrery.md` (in `faq.md` until 2026-12-29; Sean asked, 2026-12-23). Keep both in step if a unit changes.
    * **Checks:** `node utilities/star_path_check.js`, `node utilities/orrery_distances_check.js`
      (about a minute each).
16. [x] **Orrery elliptical orbits. BUILT 2026-12-24 (Sean: "Yes, add ellipses"), v0.24.0 changelog item 1.**
    MgT2E and AoW worlds and companion stars; CT, T5, RTT and saves with no eccentricity keep circles.
    * **As built (`js/system_viewer.js`):** `_eccOf` (belts always 0, capped at 0.95), `_orbitAngle`
      (Kepler timing), `_ellipseF` and `_orbitPath`. The Distances window uses the true eccentricity.
    * **Direction is display only.** No edition records it. `_periAngle` points every orbit round one
      star the same way, left or right. Pointing each its own way was tried: neighbours blocked each
      other and the log view had to round them nearly to circles.
    * **Ruling (Sean, 2026-12-24): let orbits cross.** His "bodies never overlap" rule (2026-12-08) was
      about bodies drawn too big for their spacing, not about stretched orbits crossing.
    * **Log view:** a world whose recorded orbit really crosses another's (`_findCrossers`; the more
      stretched of the pair, eccentricity 0.1 or more, never a companion star) skips the no-overlap
      pass. `_placeCrossers` puts its nearest and farthest points where their true distances fall among
      the other orbits, so drawn orbits cross exactly when the real ones do. Everything else is still
      kept clear by `_pushRings`, direction by direction; `cap` rounds an orbit only if nothing else
      fits. Solved once per view (`_layoutFit`). Linear is exact.
    * MgT2E `retrograde` and `inclination` (anomalous worlds only): built the same day, item 19.
    * **Check:** `node utilities/orrery_ellipse_check.js` (about a minute; shown to fail with the
      clearance and the timing switched off). Then `orrery_overlap_check --max 40` (exempts crossing worlds) and `orrery_distances_check`.
17. [x] **Orrery polish: real faces, shading, better stars. BUILT 2026-12-24, v0.24.0 changelog item 3.**
    **Ruling (Sean, 2026-12-24, from mockups): "B, real faces"** — each rocky world and moon wears its own globe
    picture, lit by its star (A was today's flat colors, lit). Display only.
    * **As built (`js/system_viewer.js`, "Shaded looks"):** `_faceFor` keeps one evenly lit picture per body
      (`ApproachViewer.renderEvenDisc`; giants `_giantFace`, in `SystemSheet.gasGiantColors`), made at most one
      rocky face a frame (`_faceBudget`; no limit while a GIF records) and again only when the disc outgrows it.
      `_drawShadedDisc` lays a night side over it by where the star is, in 3D when tilted; small discs are shaded
      gently and brightened, or they vanish. `_drawBeltRocks` draws only the stretch on screen and adds rocks as
      you zoom. `_drawBrightStar`, `_drawSky` (haze painted strong then laid down once, or it stripes).
    * **Ruling (Sean, 2026-12-24, "Yes, new look"): exported orrery images take it too**, except in a players'
      export below Full UWP (g), which stays plain (180 images at (d)–(f) byte-identical to before): a face shows
      water, ice and air. `renderSnapshot` decides (`shaded`), and `lookHex` gives each system its own faces
      and sky. The dark image now has a black background, since the sky smears on a light page; the plain one
      stays transparent. About 0.15 s and 170 KB an image (was 0.01 s and 116 KB).
      A run of 438 systems in one go takes about 85 s and memory stays level.
    * **"Target crashed" in `orrery_handoff_check.js` was most likely a time limit, not the app:** it appeared only
      in runs cut off at about two minutes. With no limit and all 250 images it passed 30/30. The check now
      compares 40 images (`SNAPSHOTS`), because each takes longer to draw.
    * **Measured:** 3 to 5 ms a frame. A busy 6-second 800 px GIF grew from 428 KB to 579 KB.
    * **Changed check:** `orrery_handoff_check.js` now expects a shaded small disc where it expected a flat one.
    * **Check:** `node utilities/orrery_faces_check.js` (about a minute; shown to fail with the light reversed, the
      budget raised, the colors changed, the export shaded and the GIF budget limited).
    * Any new module variable `_drawOrrery` reads goes in both `_captureRenderState` and `_installRenderState`.
      Don't touch `planet_renderer.js`'s frozen looks (v1–v4).
    * **Blender (installed with an MCP server, looked at 2026-12-24): not for the app's graphics.** It makes
      finished pictures on Sean's PC, while worlds are drawn in the user's browser from the seed. It is only
      useful for fixed artwork such as a README banner. The splash photo needs no replacement.
18. [x] **Tilted orrery. BUILT 2026-12-24 (Sean: "Build the tilt"), v0.24.0 changelog item 2.** Right-drag, or the
    **Tilt** slider and **Flat** button. Display only, never saved; every orrery opens flat.
    * **As built (`js/system_viewer.js`):** `_tilt` (0 to 180 degrees) and `_spin`, no perspective, so zoom,
      pan and follow work unchanged and the orbit layout is the flat one. `_project` places bodies,
      `_inPlane` lays lines onto the plane, `_setView` turns about the middle of the screen. Tilted, bodies
      are queued (`_drawBody`) and drawn far to near; lines and rings are redrawn over the lower half of a
      star or planet they pass in front of (`_clipFrontHalf`); hovering and clicking pick the front body.
    * **Flat is untouched:** 40 systems in all five editions, live view and exported image, identical pixel
      for pixel to the version before. Exported images are always flat; the GIF matches the screen.
    * **Ruling (Sean, 2026-12-24): tilted bodies may overlap** as they pass in front of each other ("Yes,
      that's fine"). The no-overlap rule still holds in the flat view.
    * An MgT2E "Inclined" world's lean, here and in the Distances window: built, item 19.
    * **Tilt goes through edge-on to straight below (Sean asked, 2026-12-24;** it stopped at 75 before). 90 is
      edge-on, 180 straight below. `_setView` steps over exactly 90 (`_EDGE_ON`, 0.3 degrees), because the code
      divides by the plane's height on screen, and holds a view panned off the plane steady there (`most`).
      Past 90 the nearer half of a line is the upper one (`_planeFacing`). Worlds and labels do pile up near 90.
    * **Check:** `node utilities/orrery_tilt_check.js` (under a minute; shown to fail with the depth order,
      the front-body picking, the turning point, the export state, the nearer half from below and the
      hold through edge-on each broken).
19. [x] **Inclined and retrograde worlds. BUILT 2026-12-24, v0.24.0 changelog item 4.** MgT2E anomalous worlds only
    (no other edition records either).
    * **Ruling (Sean, 2026-12-24, "Yes, build it"): the app may pick which way an inclined orbit leans.** The rules
      give only the angle. `_worldLean` hashes the line it leans about (hex and world index, like the starting
      angle); its distances always show `~`, and the window names the world and says the direction is the app's.
    * **As built (`js/system_viewer.js`):** `_leanPoint` is shared by the drawing and Distances. Belts stay flat.
      `retrograde` reverses `_worldAngle`. Hover shows both. `StarPath.shortest3` (`js/star_path.js`) finds the way
      round a star in 3D: exact with one star in the way, up to about 1% long with several.
    * **From straight above the orbit is still laid flat** (engineering choice: the no-overlap layout and "judge the
      real shape in the flat view" depend on it). `_drawnLean` brings the lean in over the first 20 degrees of tilt;
      from there it is exact. Exported images don't show a lean, but a retrograde world stands elsewhere in them.
    * **Edit System dropped both fields** when a changed world was saved; `mgt2e_editor_adapter.js` `write()` keeps them.
    * **Inclination box (Sean, 2026-12-24, "Yes, add it"):** System Details (`js/hex_editor.js`), beside Ecc, on every
      MgT2E world but belts; held to 0-90, marked hand-set. An untouched world stores nothing (the box shows 0).
      Added because they are rare: 22 to 24 of about 640 systems (Sector 18, three runs, bottom-up and top-down).
    * **Not done:** retrograde can't be set by hand, exports don't list inclination, and a moon's recorded `retrograde` (MgT2E) is still drawn going forwards.
    * **Check:** `node utilities/orrery_lean_check.js` (about a minute; shown to fail with the lean, its fade-in,
      the distance height, the direction of travel and the editor fix each broken). `star_path_check.js` covers
      `shortest3`. `orrery_tilt_check` and `orrery_distances_check` skip leaning worlds.
20. [x] **Hand-set star inclination. BUILT 2026-12-24, v0.24.0 changelog item 5.** MgT2E secondary and companion stars.
    * **Ruling (Sean, 2026-12-24, "Yes, hand-set"):** never rolled. `rules/` has no inclination for stars in any edition.
    * **As built:** optional `star.inclination` (absent = 0), set in System Details beside Ecc, held to 0-90, marked
      hand-set; the primary has no box. `_starLean` in `js/system_viewer.js` picks the direction (hash of hex and star
      index) as `_worldLean` does, and shares its fade-in and flat view.
    * **Engineering choice:** a leaning star carries its worlds and companion up and down, but their own orbits stay
      level with the main plane; every inclination is measured from that plane.
    * **Distances:** star heights are used; `~` between worlds only when one of the two goes round the leaning star.
    * **Check:** `orrery_lean_check.js`, "stars:" line. `v0220_export_check.js` was re-run after this
      (all four parts, sheet and both, HTML and Obsidian) and PASSED.
21. [x] **Simple orbits switch. BUILT 2026-12-24 (Sean: "Yes, build it"), v0.24.0 changelog item 6.** A checkbox in
    the orrery's top bar: every orbit a plain circle in one plane, for GMs who want the simpler picture.
    * **As agreed:** off by default; remembered in localStorage `traveller_orrery_simple_orbits`, never in the map
      file; GIFs and exported orrery images follow it; Distances keeps the real orbits and says so in its notes.
    * **As built (`js/system_viewer.js`):** everything `_drawOrrery` draws takes its eccentricity from `_shownEcc`
      (0 while on); `_eccOf` is the recorded one. `_drawnLean` returns null while on. Rings and body sizes come out
      exactly as for a system that records no eccentricity. Bodies keep their true direction from their star
      (Kepler angle), so they agree with Distances but don't stand quite where v0.23.0 had them. Retrograde
      motion, tilt and faces are unaffected. Linear draws circles too but, as always, may overlap.
    * **Check:** `node utilities/orrery_simple_check.js` (about a minute; shown to fail with the circles, the
      layout refresh, the lean, the export and the remembering each broken). `v0220_export_check.js`
      was re-run after this (all four parts, switch off) and PASSED.
      With the switch ON it PASSED too: `node utilities/v0220_export_check.js both html simple`, and `obs`
      (new option; run both at the same time, about 3 minutes). It gives every second world of subsector A an
      eccentricity in memory, because the save records few; 14 of 24 orrery images changed and nothing else.

22. [x] **Attached objects in the orrery. BUILT 2026-12-27 (Sean: "Yes, build it"), v0.24.0 changelog item 7.** An object the user names
    (asteroid, satellite, station) placed on an existing world's or belt's orbit, keeping that orbit's pace.
    * **Ruling (Sean, 2026-12-27): no L1 or L2.** Positions are L4, L5, L3 or any angle from the host.
    * **Ruling (Sean, 2026-12-27): when the host is deleted, or the system is regenerated without it, its objects are
      deleted with it,** as painted terrain is. Undo brings them back.
    * **Ruling (Sean, 2026-12-27): it goes in v0.24.0 (changelog item 7),** not a new version, and is committed with it.
    * **Agreed scope:** shown in the orrery, its tooltips and Distances; not in exports in the first version (since added, next ruling).
    * **Ruling (Sean, 2026-12-27): exports are Referee only.** A players' export leaves objects out at every level: names
      and notes can be secrets and there is no GM-only flag. Giving players some would need that flag and a level from Sean.
    * **Design:** saved on the hex state, tied to the host body's NAME, never added to the system's `worlds`: an
      extra world gets its own starting angle (`_worldAngle` hashes the list index) and its own ring (`_pushRings`).
    * **As built:** `js/orbit_objects.js` holds the records (`state.orbitObjects["<host name>"]`, an optional field; a
      file without it has no objects) and the Objects window. `js/system_viewer.js` draws and measures them from the
      host's own orbit: `_worldAngle` takes `ahead`, counted in time, so an object stays on the line of an ellipse.
      Only the first world of a name can be a host. Belts offer only an angle.
    * **Deleting and renaming:** `TerrainEdits.pruneOrphans()` prunes painting and objects by one rule. Renames in Edit
      System and in System Details move objects (`renameHosts`, `bodyRenamed`). Edits are carried into undo snapshots,
      as painting is. The window makes no changes while Edit System is open, which restores or replaces the hex.
    * **Exports (built 2026-12-27):** a Referee HTML or Obsidian export draws them on the orrery image (`renderSnapshot`'s
      `objects` option, ignored when a `level` is given) and lists them on the system page and each host's page
      (`ExportCore.orbitObjectBlocks`), whatever system images are chosen. Both use `SystemViewer.objectsByWorld`. Not on
      the System Sheet. **Show objects** doesn't affect exports; GIFs match the screen, and it hides them there and in Distances.
      Check: `node utilities/orbit_objects_export_check.js html` and `obs` (run both at once, about a minute). Shown to
      fail with the players' text gate, the players' image gate and the Obsidian escaping each broken. Without objects,
      exports matched the previous code byte for byte. `v0220_export_check.js` was
      re-run after this (all four parts, 2026-12-27) and PASSED. RTT: drawn, not measured (its AU is invented).
    * **Place on map (Sean, 2026-12-28: "Snap to orbit"), part of changelog item 7.** A click snaps to an orbit and is saved
      as an ordinary `angle`; open space was considered and not chosen, and no saved field was added.
      `_startPlacing` in `js/system_viewer.js`: orbits within 12 px, the form's own host wins a tie, refused on top of the
      host's disc, view flat and clock stopped until done (then put back), and it only fills in the form. `_aheadAt` is the
      inverse of `_worldAngle`. Angles are kept to 4 decimals (0.1° of time can be 10° of direction on a very stretched
      orbit) and shown to 2, and a negative one now reads "° behind". The preview is drawn by the live loop, never by
      `_drawOrrery`, so no GIF or export holds it. Checks: `orrery_objects_check.js click` and `mouse`, shown to fail with the
      ellipse, the retrograde direction, the snap distance, the host refusal and the put-back view each broken.
      `v0220_export_check.js` was not re-run after this.
    * **Not done:** L1/L2 (ruled out), and generated Trojans, which still stand at an unrelated angle
      on a ring of their own (part of item 12).
    * **Check:** `node utilities/orrery_objects_check.js place`, `click`, `mouse` and `life` (each about a minute; run them at once). Shown to
      fail with the angle, tooltip escaping, export, pruning, rename and undo carry each broken. The distances, lean,
      tilt, handoff, old-saves, rename-paint and prune-paint checks pass. `v0220_export_check.js` was
      re-run after this (all four parts, 2026-12-27) and PASSED; its map holds no objects.

#### v0.18.3 — RULINGS AND AS-BUILT (Sean, 2026-11-14)

**Ringed gas giant icon** (`#toggle-ringed-gg`, `window.ringedGasGiantSatellites`, settings key
`ringedGasGiantSatellites`, localStorage `traveller_ringed_gg_satellites`).
* **On:** gas giant present + mainworld not Sa → plain; Sa around a gas giant → ringed; Sa
  around a non-GG ("big world") → plain; no gas giant → no icon. **Off:** never ringed.
* **Sa with an unknown parent** (TravellerMap imports, Hex Editor worlds, mainworld-only hexes)
  → plain, even with the option on. **RTT: Jovian only** — a Chthonian parent is not a gas
  giant (matches RTT's own `gasGiant` flag; `_isGasGiantBody` decides by `worldClass`).
* **Default ON**, and a missing key on load means ON (unlike `terrainClimateCodes`).
* One helper, `mainworldOrbitsGasGiant(mw, stateObj)` in `core.js` (walks the system for the
  mainworld's parent — identity, then name, then a moon flagged `isMainworld`, which RTT needs
  because `rttData` is named after the system — else `parentType`/`parentBody`; WeakMap cache).
  Parent names differ per edition: CT/MgT2E `'Gas Giant'`, T5 `'Large/Small Gas Giant'`, RTT
  worldClass `'Jovian'`. Keep the two log-only copies (`io_manager.js` ~1855,
  `mgt2e_socio_engine.js` ~467) in step.

**Map Legend** (`js/map_legend.js`; `#map-legend`, `#toggle-map-legend`).
* **Whole map**, not the viewport; recomputed on change, never per frame (Universe = 163,840
  hexes; scan ≈ 16 ms). **World symbols and styling rules only** — no routes, borders, regions
  or manual fills. A rule is listed only if it matched AND part of its style shows on that hex.
* **Optional rule `name`** (Legend Name field, ledger pencil); without one, the description.
  Old saves and rule files have no `name`.
* **On/off saved with the map** (`mapLegendEnabled`) + localStorage mirror; **off** for new maps
  and when the key is missing. Window position is browser-only (localStorage).
* `reapplyAllRules` publishes `window.ruleMatchesByHex` — derived, never on hex states or rules
  (both are saved). An autosave reopen has no rule pass, so the legend runs one once.

**Map symbols** are drawn by shared functions at the top of `renderer.js` (`drawWorldIcon`,
`drawWorldRing`, `drawGasGiantSymbol`, `drawScoutBaseSymbol`, `drawNavalBaseSymbol`,
`drawTravelZoneHalo`), used by `draw()` and the legend. They are no longer inside the system-name
block: an unnamed world shows its gas giant (gate (c)) and bases (gate (g)), and a players'
export at (c) shows the gas giant as `html_extract_manifest.md` §4.6 says. **Any change to them:
rerun `utilities/map_symbols_pixels.js` against a baseline taken on the same machine.**

**Movable border and region names.**
* **Alt + drag** on a name moves it; plain drag (and Alt + drag elsewhere) pans. **Exports:** a
  placed name prints **once**, on its own subsector's map (`captureSubsector` sets
  `_labelCaptureSub`); an unplaced one prints on every subsector map its area touches, as before.
  **Both** border and region names.
* Stored as `def.labelPos = { hex, dx, dy }` on the border/region definition (saved with the map
  and the autosave, kept through renames); absent or unusable → automatic placement, exactly as
  before. A placed name stays put when panning. Undoable (`saveHistoryState(…, {
  includeLabelPositions })`; regions keyed by name, borders by id); right-click → RESET NAME
  POSITION.
* **The name caches are keyed on hex counts**, which an assignment, clear or rename can leave
  unchanged. Every `saveHistoryState` invalidates them (the mutation runs synchronously after
  it), and the paths with no history entry call `invalidateMapLabelCaches()` themselves.
  **New code that changes `state.cluster` or `hexBorderAssignments` without a history entry
  must call it too.**

**Harnesses** (`utilities/`, Playwright): `map_symbols_pixels.js` (`--named`, `--labels`),
`map_legend_check.js` (44), `map_labels_check.js` (31). Older saves to load after any save/load
change: `sectors/solo_6_2026_05_31.json` (v0.13.3), `sectors/solo_6_2026_11_15.json` (v0.18.3), `.tmp/*.json` (v0.18.1),
`.tmp/html_export_harness/fixture_sector.json` (no version, settings or rules).

#### v0.18.2 — RULINGS THAT STILL BIND (Sean, 2026-11-09)

* **Use Climate Codes** (Tectonic only; under World Image Generation): T5 climate code → the
  world image's temperature band when it has no Kelvin — Tr/Ho Hot, Tu/Co Cold, Fr Frozen (seas
  render as solid ice), none Temperate. **Climate codes only** — not Ga/Ag vegetation, not
  social codes. **RTT stays Temperate.** Saved with the map (no localStorage mirror): **a save
  without the key loads OFF, a new map starts ON.** Greyed and inert under Classic (v1), and v2
  with the box off renders byte-identical. The band test lives in BOTH copies
  (`planet_renderer.js`, `terrain_render.js`).
* **T5 Tz worlds with air** (atm 1-9 or D-F; box on) split by longitude: Baked (desert palette)
  centred on the lit side (~135°W), Frozen (ice palette, former seas by depth) on the dark side,
  a full **1,000 km Twilight ring** along both terminators keeping the normal look; no polar
  caps. Airless, all-ice, molten and exotic A-C worlds unchanged. Lk changes nothing.
* **Craters on ice worlds with air are removed only with the box on**, every edition.
* **Custom OTU Import** (`js/otu_importer.js`): OTU + ZCR sectors with data only
  (`requireData=1`, 400 = the cap); always a fresh canvas; warn above 128.
* **Very large maps (R12):** never build one string of the whole map — `cloneHexStateEntries()`
  for undo, per-hex Blob parts for Save; chunked saves close by size.

**eHex sizes:** `_parseStat` (`planet_renderer.js`) and `parseStat` (`terrain_render.js`) read a
single character as eHex (G and up; S/R = 0). **Keep the two identical.**

**Test traps still worth knowing:** the splash screen fades out over the map and swallows mouse
events — wait until `document.elementFromPoint(…)` is `map-canvas`; the Launch button's handler
is attached only after `loadFromDB` resolves; a context menu left open covers the next click
point, so close `#context-menu` before each forced right-click; the built-in browser pane can
serve cached copies of edited scripts after a reload — fetch each with `{cache:'reload'}` first.

#### SEAN'S T5 RULINGS — binding

* **Sa only on a satellite mainworld, always** (Close or Far) — a house rule; RAW pairs Sa with
  Far only. **Lk on every Close satellite**, mainworld or not, so a Close mainworld carries
  Sa + Lk. No other moon ever carries Sa. Close satellites are tidally locked to their planet.
* **Chart 2C (Book 3 p.24) is a mainworld chart.** Satellite? = the existing lunar trigger
  (Flux −5/−4 Far, −3 Close, else a planet). **GG? is a separate Flux roll, made only when the
  mainworld is a satellite** and its parent isn't already seeded: 0 or less = a gas giant taken
  from the inventory; above 0, or no gas giant in the system = a **new BigWorld** in the
  mainworld's orbit.
* **Orbit letters:** Flux −6..+6 on the Close column A (Ay) … M (Em) or the Far column
  N (En) … Z (Zee), stored as an uppercase letter in `orbitLetter`; plain Flux never reaches
  the ±6 rows. **Other moons** (a house rule — 2C itself is mainworld-only): 2D 7- Close /
  8+ Far, then Flux on the same columns. **A brand-new moon made mainworld in the System Editor
  rolls the same 2D 7-** (2026-11-01). Shown as **"Orbit: Dee (D)"** in the orrery hover,
  the hex accordion, the System Sheet and the export moon field `Orbit` (fog level (d), like a
  world's Orbit).
* **PBG gas giants and belts = the bodies actually placed in orbits** — a belt mainworld and a
  mainworld's parent gas giant included, a rolled body with no orbit to fit into left out.
* **Mainworld climate code (Chart D p.26), exactly one or none:** Tz in Orbit 0/1 (not belts,
  gas giants or satellites); otherwise the **first** entry of `rules/` `CLIMATE_TRADE_CODES`
  that fits — Tr / Tu (size 6–9, atm 4–9, hydro 3–7, at HZ −1 / +1), Fr (size 2–9, hydro 1–A,
  any atm, at HZ +2 or beyond), then Ho / Co (position only, HZ −1 / +1). **Tr instead of Ho,
  Tu instead of Co — the array's ORDER is the rule.**
* **Every world gets a Chart D climate code, not only the mainworld** (2026-11-02), by the same
  rule; a satellite measures its HZ position from its planet's orbit.
* **Brown dwarf habitable zone = Orbit 0** (`HZ_DATA.BD`, sizes V/VI/D).
* **Gas giants and belts: no Tz code and no climate label**, in any orbit, and **a belt
  mainworld takes no climate code at all** — Ho/Co dropped too (2026-11-01).
* **Climate Zone text follows the climate code** (2026-11-01): Tz → "Twilight Zone (Tz)",
  Tr/Ho → "Hot / Tropic", Tu/Co → "Cold / Tundra", Fr → "Frozen" (the words are
  `CLIMATE_MAPPING`'s at that code's HZ position). **No code, no text** — "Temperate" and
  "Inferno" are no longer shown. A hand-typed Climate Zone is kept as typed.
* **Day length (Book 3, Sean's check 2026-11-01):** T5 gives one only for Lk (day = satellite
  orbit length, p.226, quoted in `LK_DAY_LENGTH`) and Tz (no day/night cycle, p.17); everything
  else is referee discretion. **Text only, never hours** — T5 has no orbit periods. Rotation
  reads "Tidally Locked to Star (no day/night cycle)" / "Tidally Locked to Parent (day = orbit
  length)" / "Undefined (Referee Discretion)".
* **Book 3 pages** (in the `TIDAL_LOCK` comment): p.17 Orbit 0/1 rule, p.226 Lk day length,
  p.24 Chart 2C, p.49 Tz world maps.
* **Each `rules/` edit was its own one-time permission** (eight, 10-24 → 11-02). None carries
  forward: ask again for the next one.

#### AS BUILT — where it lives

* **`rules/t5_data.js`:** `HZ_DATA.BD`; `CLIMATE_TRADE_CODES`; `TIDAL_LOCK` — `LOGIC` (quoted
  footnotes, the rulings marked as rulings), `STAR_LOCK_ORBITS`, `CLOSE_SATELLITE_MAX_ROLL`,
  `CODES`, `CHART_2C`, `MAP`.
* **`js/t5_world_engine.js`:** `isT5StarLocked`, `isT5CloseSatellite`, `getT5SatelliteOrbit`
  (null for a letter in the wrong column — pre-2C saves gave Far mainworlds a Close letter, and
  a wrong orbit is never shown), `calculateT5TradeCodes` (Sa/Lk/Tz), `isT5GGorBelt`,
  `getT5ClimateText` (text from codes), `getT5ClimateDisplay` (what the accordion and exports
  show — re-derived, so old saves' stale text is hidden; manual kept), `calculateT5Climate(world)`
  (call only after the trade codes are final), `getT5ClimateCode` / `applyT5ClimateCode` (Chart D,
  every world — 2026-11-02), `calculateT5RotationalDynamics` (Rotation text
  from `ROTATION_TEXT`), `getT5RotationDisplay` (maps old saves' "1:1 to Star/Parent" wording to
  the new text; manual kept — it does NOT re-work-out the lock).
* **`js/t5_topdown_generator.js`:** `getStarHZ` (reads `rules/` `HZ_DATA`; `BD` read whole);
  Phase 1 lunar trigger (its Far branch stores `isCloseSatellite = false`), the System Editor
  moon-mainworld 2D roll (only `isPreMoon` with no stored Close/Far and no Sa — a Sa-only one is
  stored Far), GG? roll, `assignT5SatelliteOrbit` (keeps a right-column letter, re-rolls a wrong
  one); the mainworld climate step; the PBG count after Phase 5;
  `fleshOutSubordinates` (other moons' Close/Far and letter, their trade codes recomputed after
  `isMoon` is set, climate text after those codes). `getT5OrbitLabel` is gone.
* **`js/t5_editor_adapter.js`:** `_t5SatelliteOrbitSeed` + `backfillFromGenerated` carry
  `orbitLetter` / `isCloseSatellite` so Preview and Save never re-roll them.
* **Display:** `system_viewer.js` (`_normT5World` → `moons[].satelliteOrbit`, moon tooltip;
  `_t5MoonRings` → `moons[].ring` / `drawPd`, read by `_drawWorld` and `_moonPeriodYears`),
  `hex_editor.js` (T5 accordion — `_t5ClimateDisplay`, and `_t5WithMwCodes` because a
  mainworld's codes live on `mwBase`; no `[climate]` bracket in the summary when there is no
  text), `system_sheet.js` (the "A moon of …" line, a Satellite Orbit row, an ORBIT column in the
  Satellites panel), `export_core.js` (`formatT5SatFields`; `_t5Climate`, with the mainworld's
  codes taken from `state.t5Data`; `_t5Rotation`). `hex_editor.js` also has `_t5RotationDisplay`.
  The System Sheet and orrery never show Climate Zone or Rotation.
* **All four T5 engines** (`t5_world_engine.js`, `t5_topdown_generator.js`,
  `t5_stellar_engine.js`, `t5_socio_engine.js`): `const _rng = () => rng()` (reads the global at
  each call — trap 9).
* **Harness:** `node utilities/t5_satellite_climate_check.js` (needs Playwright — set
  `NODE_PATH` to a `node_modules` that has it) — 49 checks (49/49 on 2026-11-02): 1,280 systems, Rotation text, a
  System Editor round trip, and section 3 (brand-new moon made mainworld via the real +Moon/☆MW
  buttons; an old-save Far mainworld stays Far); 44/44 on 2026-11-01. Its two repeatability
  checks fingerprint the whole system (names aside) and were shown to FAIL with the old `_rng`
  line restored.
  Measured before the fixes: 91 of 94 gas-giant-parent systems under-counted PBG, 291 of 345
  Tr/Tu/Fr codes broke Chart D, and 299 of 327 mainworlds' climate text contradicted their code.

#### TRAPS THIS WORK PAID FOR

1. **Git Bash `sed -i` strips CRLF** — it flattened three files in one session. Use the Edit
   tool or `sed -b`, and recount with `tr` afterwards.
2. **`x || 3` turns a real 0 into 3.** HZ Orbit 0 silently became Orbit 3; both `getStarHZ`
   fallbacks now use `??`.
3. **T5 has two `getStarHZ`s** (generator and `t5_stellar_engine.js`); the generator kept its own
   copy of the HZ table and read `BD` as a B star. It now reads `rules/`; keep the two
   functions agreeing.
4. **Climate Zone text was written three times** (Phase 1, `getT5OrbitLabel`,
   `calculateT5Climate`) and the last one won; it had used a literal HZ of 1.0, so every moon
   read "Hot / Tropic". Now it is derived from the codes only, and `getT5OrbitLabel` is removed.
5. **A moon's trade codes are first computed before it is flagged a moon** — anything that
   depends on `isMoon` / `isCloseSatellite` needs the recompute after the flags.
6. **Every new roll shifts the RNG stream**: the same seed now gives a different T5 system
   (the `_rng` fix shifted it again). Saved maps are unaffected (hexes are stored); changelog
   item 17 tells users.
7. **`universal_math.js` will not load under plain Node** — test T5 in the browser.
8. **Anything the generator rolls for a seeded body must be carried by the editor adapter**
   (seed + backfill), or every Preview/Save re-rolls it.
9. **Never keep a load-time copy of `rng`.** `reseedForHex` (`core.js`) *replaces* the global
   `rng`, so `const _rng = rng` keeps the original stream forever: T5 subordinate worlds changed
   with whatever had been generated earlier in the session, while the mainworld (rolled through
   the `core.js` dice, which read `rng` at call time) stayed put — so a mainworld-only
   "same seed" check passed for months. Copying the dice *functions* (`tRoll2D` etc.) is fine.
10. **Climate Zone text is derived, not stored truth.** It must be (re)computed *after* the
   body's trade codes are final (`calculateT5Climate` runs after the moon trade-code recompute
   and after `generateT5SubordinateUWP`'s code step), and the displays re-derive it so stale text
   in old saves never shows. Nothing in generation reads `climateZone`.
11. **"Not stored" is not "false".** Random Far satellite mainworlds never stored
   `isCloseSatellite`, so a rule "roll when it isn't a boolean" would have re-rolled every old
   Far mainworld (58% to Close) on its next editor save. Gate on the old evidence too (Sa without
   Lk = Far) and store `false` explicitly from now on.
12. **Text in `rules/` is not proof of a rule.** The two `DAY_LENGTH` lines were copied on
   2026-10-24 from the v0.6 `rules/guideline_2_5_rotational_dynamics.md` (pre-Zero-Assumption)
   and read like book quotes; Sean was surprised by them. Check a `rules/` line's source with
   Sean before building on it.

### 0.0.C v0.18.1.1 – v0.18.1.2 — THE SYSTEM SHEET IN-APP AND IN EXPORTS (shipped)

* **Part 1, the sheet in-app** (2026-09-23/24): the System Sheet button opens
  `SystemSheet.open()`, a modal with **Download PNG** (full resolution) and **Close**; Esc and a
  backdrop click close it, and the orrery's Esc handler defers to `SystemSheet.isOpen()`. R1–R8,
  D1–D3 and the further rulings are built; `system_sheet_verify.js` zero FAILs,
  `system_sheet_sweep.js` renders all 3,513 sheets with zero exceptions; Sean's gallery review
  passed (*"they are looking good"*). Detail: `system_sheet_spec.md` §4–§5, §8.
* **Part 2, the sheet in the exporters** (2026-09-25): **the SHEET on GM exports and at (g);
  the existing level-aware 900x500 ORRERY at (d)–(f); nothing below (d)** (Sean, 2026-09-24 —
  a level-aware sheet was offered and declined). **JPEG 0.85 at scale 2**, sheet only (world
  images and regional sheets stay PNG). One render path, `ExportCore.renderSystemSheet`; the
  HTML sheet links to itself at full size (Sean, 2026-09-25). Detail and measurements:
  `system_sheet_spec.md` §9; the disclosure ruling is `fog_of_war_field_tags.md` §9.2b.
  **Verified by exporting:** `utilities/system_sheet_export_check.js` failed 20/181 before the
  wiring and passes 191/191 after; the Release 2 scratch harnesses in
  `.tmp/html_export_harness/` (disclosure_check, disclosure_leak_check,
  disclosure_obsidian_check, html_check, html_check_all) all pass. `disclosure_leak_check.js`
  had two assertions that assumed the GM image was an orrery PNG — **re-pointed, not dropped**
  (spec §9 says how). An exported page was opened and looked at.
* **Part 3, sheet / orrery / both** (released as **v0.18.1.2**, 2026-10-01): the export dialog's
  checkbox became a **System images** dropdown — *System sheet* (default, the old behaviour),
  *Orrery*, *System sheet and orrery* (sheet first, then orrery) or *None*. **The choice can
  only remove an image**: below (g) *Sheet* and *Both* still give only the orrery. This
  revises the "replaces rather than sits beside" ruling below (Sean, 2026-10-01). One decision
  path, `ExportCore.renderSystemImages`; the orrery file is now `<System> (<hex>) Orrery.png`.
  Detail: `system_sheet_spec.md` §9.1. `system_sheet_export_check.js` 1256/1256 (every mode at
  every level, plus the legacy boolean); `disclosure_leak_check.js` 86/86.

**Changelog style (Sean, 2026-09-25):** one sentence per item; the `README.md` entry is an
identical copy of `changelog.md`'s.

#### STILL OPEN FROM THE SYSTEM SHEET WORK (not scheduled)

* **"World on a page"** — the other half of the image-exports subject, **nothing designed.** It
  is a linear document, so **the block-model ruling (§0.0.B) governs it** — the sheet departed
  from that ruling only because it needs numbers. Do not carry `normalizeSystem` across to it by
  habit.
* **Multi-star beyond binaries, and the habitable-zone band** — both deliberately absent (§0.0.B).

#### THE TWO RULES THIS RELEASE KEPT RE-LEARNING

1. **A panel that lays out a variable number of rows must DERIVE its pitch from the count, and
   no row loop may stop without announcing it.** Four panels had the silent-drop defect; two
   were introduced while fixing the first. Assume a new panel has it until a corpus run says not.
2. **Assertions check what a sheet would print; only rendering proves it can be drawn.** Wiring
   RTT `diameter` passed every check in `system_sheet_verify.js` and crashed the sheet (the
   Jovians store a string). And the gallery rendered **zero** Spinward sheets for a day because
   it only censused hexes with bodies. **After any change: verify, sweep, and look at renders.**

---

### 0.0.B v0.18.1.1 — THE SYSTEM SHEET: rulings and traps that still bind

The requirements and as-built detail are in **`directives/system_sheet_spec.md`**. What follows
is the design ground under it — **decided with Sean; do not re-derive or re-litigate.**

#### SCOPE AND FORM — decided 2026-09-21

| | Ruling |
|---|---|
| **What it is** | One system, one page, landscape, dark, dense: an orbital strip of rendered bodies plus data panels. Sean's reference: `C:\Users\sean\Downloads\2.jpg` (a hand-made Kteiroa "ORBITAL MAP"). |
| **Canvas, not HTML** | Sean ruled CANVAS: *he asked for images, and a page is not one* — a PNG goes into Obsidian, a VTT or a message; and it REPLACES the existing orrery snapshot rather than sitting beside it. Free print-to-PDF was given up knowingly. **Revised 2026-10-01:** the exporters now let the user choose sheet, orrery or both — `system_sheet_spec.md` §9.1. |
| **Resolution** | **Screen first**; print deferred. |
| **PDF** | **Not now.** There is no PDF capability anywhere in the repo, and no build step — a library would have to be vendored, a first. |
| **Missing stats** | **Ignore them.** Never invent jump shadow, comm range, metallicity or average TL. This is the root of R4. |
| **Delivery** | **In-app download FIRST, exporters second** — judging the sheet means looking at twenty systems, which costs a click this way. |

**The approved mockup** is at `C:\Users\sean\Downloads\system_sheet_mockup\` (outside the repo):
`system_sheet_mock.png` (Makarov, 18-E-0313), the live `system_sheet_mock.html`, and its data.
Sean: *"I am very happy with your mockup image so we have an excellent starting place."*

#### WHAT THE MOCKUP PROVED — do not re-derive

* **No plugin or external program is needed.** `PlanetRenderer.renderApproachFrame` draws a lit
  sphere to any canvas at any size.
* **SUPERSAMPLE small discs 3x** and let the browser downscale; native-size discs lose their
  terminators and coastlines.
* **Disc size is LOG-SCALED and CLAMPED**, never true scale: terrestrial 34–76 px, gas giants
  their own 84–108 px band (every solo_6 giant reports 50,000 km, so a shared curve cannot tell
  them apart — the non-overlap guarantees any giant is larger than any rock).
* **Orbit spacing is ORDINAL**, with AU labels carrying the truth.
* **Use OUR temperature bands** (`PlanetRenderer.tempBandFromKelvin`: Frozen <230, Cold <265,
  Cool <290, Temperate <330, Warm <360, Hot), not the reference's — they are baked into every
  world-image palette, so a dot must agree with how the planet looks.

#### AS-BUILT TRAPS — each hit once, each commented in place

* **`renderApproachFrame`'s third parameter is NAMED `hexId` and is the whole per-body SEED
  KEY.** Pass `PlanetRenderer.imageSeed(hexId, world, fallback)` (keyed on the body's NAME —
  orbitId is not unique), or every body in the system gets the same terrain.
* **It does not accept a `normalizeSystem` world** — it wants parsed UWP digits and
  `temperatureK`. Go through **`ExportCore.rendererData`**, the one adapter shared with world
  images and regional sheets, or the whole strip renders grey.
* **Gas giants are drawn by `drawGasGiant()` in `system_sheet.js`, deliberately NOT in
  `planet_renderer.js`**, which is behind the frozen terrain-field guarantee. (It also made the
  sheet fast: Starrfield 1,653 ms → 47 ms.)
* **NO HABITABLE-ZONE BAND, and do not derive one from luminosity.** `normalizeSystem` falls back
  to `_orbitToAU(3)` when `hzco` is absent — throughout solo_6 — so every system would claim an
  HZ at 1.00 AU. The mockup's `sqrt(luminosity)` was invented. Real sources, if ever wired:
  `MGT2E_HZ_DEVIATION` (`js/constants.js`), CT `hasHZ`/`hzOverride`.
* **A LUNAR MAINWORLD: the ORBIT belongs to the parent, the physical STATS to the body.**
  58.7% of solo_6 mainworlds are moons. `findMainworld()` searches `moons[]`; the strip rings
  the PARENT; Mainworld Data labels "Primary's Orbital Distance". Getting it backwards printed
  "Year Length 0 standard years".
* **COMPANION STARS:** placed on the strip only from a recorded position. MgT2E: `orbitId`
  present (modern save) → placed via `SystemViewer.orbitToAU`; absent (solo_6 is v0.13.3 — all
  86 companions carry only a role WORD) → named by role, "N (orbits not recorded)". **`!= null`,
  never `!== null`** — legacy saves omit the key. T5: only a recorded `distAU` (D1). RTT: never
  (its AU is synthesised). `orbitToAU` is exported deliberately; the private
  `_starCompanionAU` falls back to `orbitId || 0.5`, fine for an orrery, wrong for a printed sheet.
* **Orbit numbers belong to BODIES only** — a companion never consumes an index, or the strip
  and table disagree about which world is orbit 7.
* **MOONS CANNOT BE ENUMERATED.** solo_6: median 19 moons a system, max 64; listing them needs up
  to 76 rows against a table of ~21. Moons are a COUNT (table column, strip glyph, System Data
  total) plus one Satellites panel for the mainworld's neighbourhood. "Populated" does not work
  as a filter (Starrfield: 33 of 67 bodies populated); **proximity to the mainworld** does.
* **FIELD NAMES LIE.** `totalWorlds` read 960 for a system of 8. Check the raw save and the
  engine's units (spec §6.2).

#### THE BLOCK-MODEL RULING — 2026-09-21, still governs "world on a page"

A linear page takes its content from **`ExportCore`'s block model**, not the on-screen panels:
fog of war is then inherited (`filterBlocks()` only ever sees blocks) and numbers arrive through
`ExportCore.fmtNum`. The system sheet departed from it **only** because it needs numbers; its
numbers still go through `fmtNum`.

#### TWO EXPORTER TRAPS — honoured by the v0.18.1.1 wiring, still binding for any new image

* **An image is opaque to the fog of war.** Withhold it by not generating it — v0.18.0's
  regional sheets sit inside `_show(oLV, 'e')`, and the system sheet inside `_show(level, 'g')`,
  for this reason. See `terrain_spec.md` §7.
* **Test an exporter by exporting.** The Obsidian export was broken for three days by one
  missing parameter while `node --check` passed. Stub `downloadBlob`, scan for `PK\x03\x04`,
  read members out of the ZIP, and **watch it fail first.** Recipe for a small export: load a
  sector, **trim `hexStates` to one hex**, export — `utilities/system_sheet_export_check.js` is
  a working example.

#### v0.18.0 DECISIONS THAT STILL BIND — ruled 2026-09-21

* **Lake-adjacent land shading — KEEP. DO NOT "FIX" THIS.** P4's water fill moves 1.4–9.7% of
  land pixels within 8 cells of a lake shore, correctly: the old code occluded from the lake
  BED. "Fill sea only" was rejected — it re-splits sea from lake.
* **The route-replace prompt — KEEP AS-IS.** **Segments carry no provenance** (`{startId, endId,
  type, routeId, …}`; `automationRef` lives on the route definition), so nothing can tell a
  pristine generated route from a hand-edited one. *"The clear was never the bug; the silence
  was."*
* **Round trips list in travel order for CLEAN CIRCLES only** (`walkRouteCycle` in
  `js/routes.js`, contract in `route_extend_spec.md` §4), in the Route Systems panel and the CSV
  export. A loop with a tail is not ordered, and a user cannot tell the two apart by eye — not a
  defect. A circle lists each world once; an imported circle with no Start is ordered from the
  lowest hex ID.
* **Moons get regional sheets in both exporters** (verified by exporting with a negative
  control, 2026-09-21).

### 0.0.A THE TERRAIN SYSTEM — rules you must not break (shipped v0.18.0)

**The contract is `directives/terrain_spec.md`. Read it before editing anything under
`js/terrain_*` or `js/planet_renderer.js`, and run `utilities/verify_field_v1.html` afterwards**
(re-run any FAIL with `--disable-gpu`, spec §14.1). This section used to repeat the spec in
session-log form; that copy was removed on 2026-11-29 (cleanup item D), after every line was
checked against the spec and the spec was brought up to date. **Where to look:**

* **The field version contract** (versions 1, 2 and 3, the two defaults, why
  `syncTerrainModelControl()` is display only, the 30-image guarantee): spec §3.
* **Where an improvement may go, and a new world type's four parts:** spec §4.
* **The duplicated definitions that must be changed in pairs:** spec §5.
* **The sheet pipeline and why an image is withheld by not generating it:** spec §6–§7.
* **The pin storage contract:** spec §8. The v0.20.0 rework retires pins, but an older file's
  `terrainPins` stays on the hex state (§0.0.D, rework ruling 5).
* **The regional map panel's constraints:** spec §9.
* **Hydrology, lakes and water shading:** spec §10–§11.
* **Numerical traps and the verification standard:** spec §12–§13.
* **The standing gates and the change procedure:** spec §14–§15; the gate commands are in
  §0.0.D. **The open lake-figure question:** spec §16.
* **The v0.19.0.2 rulings behind version 3:** §0.0.D.

### What the routes series left behind (v0.17.2 - v0.17.5)

The 27 changelog entries are in `changelog.md` and `README.md`. **Three things from that series
still bind:**

* **The two eligibility tests are deliberately different and must not be merged.**
  `walkRouteEnds` / `getRouteEnds` is the WEAK one — one piece, at least one loose end — and
  gates **Continue**. `walkRouteChain` / `getRouteChain` is the STRICT one — a single unbroken
  line with exactly two ends — and governs **Combine** and travel order. Both in `js/routes.js`.
* **A suite can be green, honest and blind at once.** Every pre-v0.17.5 Continue check laid a
  clean two-ended chain, a shape BOTH the old rule and the new one accept, so all fifteen
  passed unchanged and would still pass if the rule were silently reverted. **What was missing
  was not assertions but SHAPES.**
* **A row in the Route Manager needs 467px** and the window is 520px. It was 430px, which
  rendered the 50px colour swatch as a 14px sliver. Mind this before adding a control.

#### Round-trip Point-to-Point routes — the behaviour to preserve

`generatePointToPointRoute` builds `stops = [startId, ...waypointIds, endId]` and resolves each
consecutive pair with its own BFS, so `[A, W, A]` is simply two ordinary legs. The engine never
needed changing; the only obstacle was a UI refusal.

* **A round trip REQUIRES at least one waypoint**, and the refusal for zero is not taste:
  `stops` becomes `[A, A]` and `_bfsPath` seeds `visited` with its own start, so the search
  exhausts and reports "no path within Jump-N", which is true and useless.
* **One waypoint almost never loops** — the return leg is the outbound reversed, `addRoute`
  skips pairs the slot already holds, and the result is a line. Two or more is needed for a
  genuine loop, and a loop WITH A TAIL is the commonest outcome. The completion message reports
  the shape actually built, read back with `walkRouteChain` rather than guessed.
* **Continue** returns `'cycle'` for a clean circle and refuses it — there is no loose end.
  A loop with a tail returns `ok` and Continue works from the tail tip.
* **Combine** uses the stricter `walkRouteChain`, so a circle is correctly not offered.

#### Generating into an occupied slot

The clear lives in **`_generateIntoSlot` in `js/ui_menus.js`** — `if (!opts.append)
window.sectorRoutes = sectorRoutes.filter(...)` — and that is the right place for it, so the
confirmation lives there too rather than in the four generate handlers. It therefore covers
XBoat, Custom Network, Point-to-Point and BTN alike, and cannot fire for Continue, which
passes `append` and never clears.

* It fires only when the slot **already holds segments**, and runs **before
  `saveHistoryState`**, so declining leaves no undo entry to step through.
* **`_generateIntoSlot` returns `cancelled`** because `produced: false` had come to mean two
  different things — without it, the callers report "no path found" at a user who just chose
  to keep their route.
* **Auto-ticking Continue was considered and rejected**, and had already been rejected once in
  `hex_map.html`'s own comment: a silently-ticked box "would append when the user expected a
  rebuild". A confirmation asks; a default guesses.

### The route directives — the authoritative documents

| Directive | Covers | Status |
|---|---|---|
| `directives/route_file_spec.md` | Saving/loading one route's connections to `.json` | **IMPLEMENTED** in v0.17.2 |
| `directives/route_partial_spec.md` | Point-to-Point routes that keep what they could build when a leg cannot be routed. §13 records route *forcing*, designed and then dropped; §14 holds the wider route-editing design | **IMPLEMENTED** in v0.17.3 |
| `directives/route_extend_spec.md` | **Continue** an existing P2P route with another leg, and **Combine** two routes that meet end to end. Both keep the route a single chain, which is the rule that governs the whole design | **IMPLEMENTED** in v0.17.4 |

**`route_extend_spec.md` was amended 2026-09-11** to match v0.17.5: C1 and C4 carried the old
eligibility rule ("a clean chain") for ten days after the code stopped using it. The chain
invariant in its §3 still governs **Combine** and travel order — it is only Continue's gate
that was weakened. See §4.1 of that spec.


### 0.0.1 Two traps the v0.17.2 session paid for — do not rediscover them

- **`backdrop-filter` on `.draggable-palette` makes it the containing block for
  `position:fixed` descendants**, and its `overflow:hidden` then clips them. Any dropdown,
  tooltip or popover placed inside `#route-window`, `#hex-editor`, `#filter-modal`,
  `#border-window` or `#region-window` will be displaced by exactly the palette's top-left
  offset and vanish once the window is dragged. Portal it to `<body>` while open and return
  it home on close. The symptom is "the list never appears" — it IS built, `display:block`,
  correct contents, painted somewhere invisible. Diagnose by measuring the offset: if it
  equals the palette's top-left, it is this.
- ~~**A hex within N of another can be up to ~1.5N away in offset `r`**, so
  `_buildEmptyHexCandidates` under-collects empty hexes at the fringe.~~
  **FALSE ALARM — RETRACTED 2026-09-01. Do not "fix" this.** Measured against the app's own
  `getHexDistance` for N = 1..6, from origin columns of both parities: **max |Δq| = N and
  max |Δr| = N exactly.** In this app's odd-q, flat-top layout the offset `r` coordinate
  absorbs the column shift (`r = z + floor(q/2)`), so a `±N` box in `(q,r)` is precisely
  sufficient — it is the general warning about offset coordinates applied to a layout where
  it does not bite. `_buildEmptyHexCandidates` was then audited directly against an
  exhaustive scan of the whole grid at maxJump 1, 2, 3, 4 and 6 on a 249-world sparse map:
  **0 missed and 0 extra at every range.** The function is exact. The wider caution about
  offset coordinates is still worth holding — it is simply not true of these two axes.

### 0.0.2 Route forcing was designed in full and DROPPED

**Designed 2026-08-19, dropped 2026-08-27. It was never built and is not pending.** The
filter-relaxing second pass, the weighted penalty search and the rest of it are still described
in older parts of `route_partial_spec.md` (§13). **Do not resurrect forcing without asking
Sean.**

What was built instead is **partial routes**: a P2P route that cannot reach a stop keeps what it
could build, up to the closest world it reached, which is named and ringed. Off by default. The
engine contract is below.

### 0.0.2.1 The partial-route engine contract, as built

- `_bfsPath(startId, endId, worlds, maxJump, worldById, outBest)` and
  `_bfsPathWithEmpty(..., maxEmptyJumps, outBest)` take an **optional** out-parameter. Their
  `path | null` return is unchanged. When `outBest` is supplied and the search exhausts, it
  is filled with `{ id, path, distance, hops }`. **All tracking is behind a null check**, so
  Custom Network and BTN — which calls the search once per qualifying world pair — pay
  nothing.
- `generatePointToPointRoute(..., maxEmptyJumps, allowPartial = false)` returns
  `{ segments, failure, shortfall }`. `shortfall` is
  `{ legIndex, total, fromId, targetId, reachedId, distance, finalStop }`, non-null only
  when a partial route was committed. `failure.reachedId` / `failure.shortfallDistance` are
  populated on a strict failure so the message can name C; both are null when nothing
  reachable was closer than the leg's own start.
- **`best` is requested on every P2P run**, not only when `allowPartial` is on, because the
  strict failure message wants C as well. Measured cost at 16,000 worlds: full-exhaustion
  leg 31.4 → 32.4 ms, 19-leg route 147 → 151 ms. Long leg unchanged.
- **Proved not to disturb pass 1:** `utilities/route_corpus.js` reports all 38 scenarios and
  18,079 segments identical with `allowPartial` off.


### 0.0.3 Where the code is

| Thing | Where |
|---|---|
| Route generation entry points | `js/routes.js` — `generatePointToPointRoute`, `generateAutoRoutes`, `generateXboatRoutes`, `generateBTNRoutes` |
| The pathfinder + new index | `js/routes.js` — `_bfsPath`, `_bfsPathWithEmpty`, `_buildWorldIndex`, `_getWorldIndex`, `_indexNeighbours` |
| Atomic generation | `js/ui_menus.js` — `_generateIntoSlot` |
| Route Manager UI, rows, panels | `js/ui_menus.js` — `renderRouteWindow`, `openRouteAutoPanel`, `getRouteSystemList` |
| Route files | `js/ui_menus.js` — `exportRouteFile`, `_parseRouteFile`, `importRouteFile`, `_pickRouteFileFor` |
| Autocomplete + its portal | `js/ui_menus.js` — `setupWorldAutocomplete`, `_wacPortalOpen`, `_wacHideActive` |
| Phantom-slot cleanup | `js/ui_menus.js` — `getOrphanRouteDefinitions`, `renderOrphanRouteNotice` |
| P2P panel markup | `hex_map.html` — `#route-auto-config-p2p`, around line 2796 |
| Undo | `js/core.js` `saveHistoryState`, `js/keyboard_shortcuts.js` `_restoreRouteDefinitions` |
| Add Route, and colour/shortcut allocation | `js/ui_menus.js` — `addRouteSlot`, `_nextRouteSlotId`, `_nextRouteColor`, `_nextRouteShortcut`; the button is `#btn-route-add` in `hex_map.html` (v0.17.5) |
| Continue's eligibility test — the **weak** one | `js/routes.js` — `walkRouteEnds`, `getRouteEnds`. One piece, at least one loose end (v0.17.5) |
| Travel order and Combine — the **strict** test | `js/routes.js` — `walkRouteChain`, `getRouteChain`. One unbroken line, exactly two ends. **These two tests are deliberately different; do not merge them** |
| Route Manager width | `hex_map.html` — `#route-window`, `width: 520px`. A row needs 467px to fit at all (v0.17.5) |

### 0.0.4 Cross-document notes

**A pointer into another document rots faster than the thing it points at** — re-read the
target before trusting any cross-manifest note.

### 0.0.5 The committed test harness

In `utilities/`, committed so they cannot be lost with a session. **Open the `.html` ones
directly — no server.**

| File | What |
|---|---|
| `route_test_common.js` | Shared bootstrap: launches `hex_map.html` past the splash, builds a deterministic map, fingerprints segments |
| `route_corpus.js` | The corpus differ — 19 scenarios x 2 maps, ~18,000 segments. Fingerprints route OUTPUT, so it is the tool for proving a refactor changed nothing |
| `route_perf.js` | Long leg, full-exhaustion leg, and a 19-leg route at six map sizes |
| `route_continue.js` | Continue — 38 checks against the real panel |
| `route_add_slot.js` | + Add Route — 11 checks |
| `route_combine.js` | Combine — 13 checks |
| `filter_persistence.js` | R9 — 11 checks across restart, store, save file and indicator |
| `otu_import_undo.js` | Multi-sector import undo — 6 checks, driven OFFLINE by seeding the importer's localStorage cache and stubbing `fetch` to throw |
| `verify_field_v1.html` | **Standing gate.** 30 renders at terrain field version 1 vs recorded hashes |
| `field_version_load.js` | Terrain field version on load: 12 checks (v1/v2/v3/no-key files, toggling, saving). Guards the v0.19.0.2 `sync()` fix |
| `field_v3_check.js` | Field version 3: regional height equals the globe's (`PlanetRenderer.heightAt`) exactly at 36 bodies × 500 points and per sheet pixel; v2 must still differ; Tutin. 9 checks |
| `regional_baseline.js` | **Standing gate from v0.19.0.2.** Field version 2's regional output (sheets, sites, locator, pinned exports) and globes for `sectors/regional_v2_baseline.json` vs `regional_v2_baseline_hashes.json`. `--compare`, `--field-version 3`, `--only globes`. Same-machine baselines only |
| `map_symbols_pixels.js` | Pixel fingerprint of the hex map's symbols (live canvas, `captureSubsector`, and players' export maps at each disclosure level). `--out before.json`, change, `--compare before.json`; `--named` names every world. Same-machine baselines only |
| `map_legend_check.js` | Map Legend — 44 checks (`--perf` adds a Universe-sized scan timing) |
| `map_labels_check.js` | Movable border/region names — 31 checks (drag, pan, undo, reset, exports, save/load, autosave, old saves). `map_symbols_pixels.js --labels` is its pixel companion |
| `lake_calibration.html` | **Standing gate.** Lake cover across hydrographics. `?fv=3` measures field version 3 (default 2) |
| `field_lakes_check.js` | Field version 3 lakes: none above its rim, cover kept (≥80% of v2's); v2 must still show the bug. 4 checks |
| `test_regional_terrain.html` | Terrain harness. Does NOT load `terrain_rivers.js`, so the sheet degrades there — pre-existing, not a regression |

**The coverage lesson, which is the transferable part:** eleven scenarios (V1-V11) had to be
added because every existing check laid a shape both the old and new rules accepted. They lay a
three-ended Y, a self-crossing route, a closed loop, and a line beside a detached loop — each
**paired with `getRouteChain().ok === false` on the same segments**, so if the eligibility rule
is ever reverted the check fails instead of quietly going vacuous. The line-beside-a-loop case
earns its place separately: it presents exactly TWO loose ends and must still be refused, which
is what makes "count the ends" the wrong test.

**Also worth keeping:** the segment-count check must run at **Jump-1**. At Jump-3 the pathfinder
shortcuts past the route's own edges, nothing is ever retraced, and the bug is unreproducible.

### 0.0.7 R9 — the pattern worth carrying forward

A filter survived a browser restart while its input fields did not, so the map reopened
filtered by criteria present nowhere in the UI. Reported 2026-07-30, could not be reproduced,
parked for a year, reported again 2026-09-01 and fixed the same day.

**The pattern: a derived value stored on the thing it describes gets persisted along with
it.** `applyActiveFilters()` writes its verdict onto each hex as `state.isHiddenByFilter`;
`db_manager` persists hex states *whole* (`store.put(state, hexId)`), and so does the Map
JSON save. So the filter's result was saved and its inputs were not.

**The tell: two functions answering the same question from different sources.**
`hasAnyActiveFilter()` reads the DOM; `getFilteredHexIds()` reads the persisted flags. After
a restart they flatly disagreed. That disagreement *is* the bug, stated in one line — worth
grepping for elsewhere.

**Why it hid for a year:** the flag only reached disk if a save ran *while* the filter was
applied. Filtering alone pushes no history entry, so whether it reproduced depended entirely
on what you did next.

**The consequence nobody reported** was the serious one: P2P passes `filteredOnly = true`
with `getFilteredHexIds()`, so route generation was silently restricted to the survivors —
measured, a nine-segment detour where five direct segments existed.

**The fix, three parts:** recompute after `loadFromDB()` (`input_init.js`), which also
self-heals an already-polluted store; `stripHexViewState()` (`core.js`) applied at all five
persistence boundaries; and an always-visible indicator, because the root usability failure
is that **a filtered map is indistinguishable from a sparse one.**


### The method that works here

Every fix in this project's recent history was reproduced **in a real browser with Playwright**
(already in `node_modules`) BEFORE being fixed, and re-verified after. **`node --check` has
repeatedly passed on real bugs in this codebase** — float32 precision, routing cycles, a lookup
grid showing through, a slider pinned to its minimum, a missing function parameter.

The highest-value pattern: **capture a corpus of generated output before a refactor, re-run
after, diff.** That is what made "WP0 changes no routes" a measurement rather than a claim.

**And watch a test fail before believing it passes** — re-break the fix and confirm the error
matches the one reported, or you have only proved that today's code runs.

---

## 0. The System Editor — reference for the paused RTT/AoW work

> **What is current lives in §0.0 above.** What follows is only what still binds when you touch
> the System Editor (`js/system_editor.js` + the `*_editor_adapter.js` files) or bring RTT or
> AoW online in it. Pruned 2026-11-16 from ~1,000 lines of 2026-06/07 build history; the dated
> per-bug writeups (OW-1 … OW-65) are gone on purpose — **do not reinstate them from git.**
> Where this part and §0.0 disagree, §0.0 is right.

### 0.1 Where it stands

* **MgT2E, CT and T5: Create and Edit both work. RTT and AoW: neither** (paused). All five were
  briefly switched on 2026-07-05; T5/RTT/AoW were pulled back 2026-07-11 as preliminary; T5 was
  overhauled and re-enabled 2026-07-16. **RTT and AoW have not been re-verified since
  2026-07-05** (AoW had one clean round trip on 2026-07-11) — treat any older "fully online"
  claim about them as unproven. RTT is meant to get a full overhaul, not incremental fixes.
* **Three gates switch an engine on, and they have drifted apart before** (line numbers checked
  2026-11-16 — re-check, they move):
  1. `js/system_viewer.js` ~1277 — the orrery's Edit System button
     (`edition === 'MgT2E' || edition === 'CT' || edition === 'T5'`).
  2. `js/canvas_input.js` ~111 — `_seCanEdit`, the right-click menu.
  3. `hex_map.html` `#se-engine-dialog` (AoW ~1946, RTT ~1949) — the Create radios. Each
     disabled one carries `disabled`, a "(coming soon)" label and a `not-allowed` cursor on its
     `<label>`: four things to change per engine.
  Change all three together and grep for the engine name to confirm.
* **Each engine's adapter is its own file**, `js/<edition>_editor_adapter.js`, registered on
  `window.SystemEditorAdapters`; `system_editor.js`'s `_ENGINE_ADAPTERS` only points at them.
  Interface: `detect`, `readBodies`, `write`, `run`.

### 0.2 Bringing RTT or AoW online — the checklist

For each engine, in order: (1) the generator honours `seedSys`, structurally and per field;
(2) its adapter; (3) **its own `sys.auditResult`** — the Fill & Save audit gate reads
`result.newSys.auditResult` for any engine and is a silent no-op without it; (4) the three gates
in §0.1; (5) an in-browser round trip — Create → add bodies → Preview → Fill & Save → reopen →
move a body → Fill & Save — **plus** a zero-edit Preview/Save loop in which nothing may change.

**Known gaps never checked for RTT or AoW** (each was a real bug in CT or T5):
* Moon counts **append instead of lock** on a re-save of an already-generated body.
* A blank Create (zero bodies, "Allow engine to add additional bodies" unticked) must stay
  blank, not roll a random system.
* A brand-new body's **first** moon roll must be capped to the moons the user gave it (zero by
  default). MgT2E: `SeedRestoration` capture/trim; CT: `captureCTSatelliteCaps` /
  `trimCTSatellitesToSeededCaps`; T5: `generateT5Satellites`' `capToExisting`.
* **Lunar mainworld flag:** RTT's and AoW's `readBodies` use a bare `.map(_buildMoon)` (CT and
  MgT2E needed a guard there); RTT's top-level check also lacks a `type === 'Mainworld'`
  fallback. Test with a system whose mainworld is a moon: ★ shown, mainworld count stable.
* **RTT companion drag position** doesn't reach the orrery — its normaliser has no
  `orbitId`/`orbitAU` fallback (CT's and T5's do).
* **AoW:** whether its guarded fields cover the gov/law/starport/TL equivalents.

**RTT's shape, which every traversal must handle:**
* Bodies are **flat** in `star.planetarySystem.orbits[]` — no `.contents` wrapper, no
  `sys.worlds`. (This kept the RTT branch of the Obsidian exporter dead unnoticed.)
* The seed is `seedSys.rttBodies[starIdx][]`. `generateRTTSectorStep1(hexId, { seedSys })`
  auto-chains Step 2 → Step 3 → Biographer with `seedSys` passed at every hop; the mainworld is
  picked by `extractRTTMainworld(newSys, seedSys._mainworldRef)`.
* RTT uses the seed's **zone verbatim** (it does not recompute it from the orbit), so `write()`
  must read `_raw.zone`; a hard-coded zone reclassifies bodies on every save.
* **`_rttUwpLockFor` must mark every locked field manual** — RTT has no "skip if already set"
  fallback for any field. `processRTTSocialStats`' Uninhabited branch returns before the outer
  restore runs, so it needs its own inline `isManual` guards.
* A seeded brand-new star must get `classification` / `luminosityClass` (several functions read
  `star.classification.includes(…)` unconditionally) — formatted, never re-rolled.
* Per-body UWP: `computeRTTBodyUWP(body)`. AU in the editor is only a display approximation
  from zone (`_rttOrbitAU`); RTT has no AU.

**AoW's shape — the seeded path runs through `js/aow_seed_bridge.js`:**
* AoW's Phase 3 functions all early-return when `sys.diskWorksheets` is empty, and only
  `generatePlanetaryDisks` (which seeding skips) fills it. The bridge's
  `synthesizeDiskWorksheets()` builds them from the seeded stars and bodies (reusing
  `aow_world_engine.js`'s `buildNodes`/`buildDiskWorksheet`) and must seed `Rmin = Rmax =
  orbitalRadius` (Step 17 reads `Rmin`).
* Stars: a bisection solver from spectral type to `initialMass` (no jitter); age windows
  reconciled across stars — a non-overlap sets `ageConflict` and Fill & Save shows a
  warn-and-proceed dialog; the hierarchy mapper supports 5 shapes, so `_addStar()` caps AoW at
  4 stars with the 4th paired to the latest companion.
* Field locking lives in the bridge, not the adapter (`write()` is deliberately thin).
  `isManual` guards cover only the ~6 editor-exposed fields; internal simulation fields stay
  random by design.
* The bridge writes `sys.systemAge` (formulas read that, not `age`) and computes metallicity
  with a copy of `aow_stellar_engine.js`'s Step 5 formula — keep the two in step.
* AoW stores its mainworld in `mgt2eData` / `mgtSocio` — a deliberate reuse, not a bug.

### 0.3 Not decided

* **Should CT bottom-up roll a planetary system for Far companions?** `star.nestedSystem` is
  always empty today. Until Sean rules, `+Secondary`'s Far option is safe; a "yes" means
  extending the editor, accordion and orrery.

## 1. How the editor works — the contracts that bind

* **The goal:** a system created or edited here must be indistinguishable from a generated one
  — in `hexStates`, the JSON save and the map. The editor works on a deep copy; Cancel leaves
  the original untouched. Entry points: right-click → Create System / Edit System, and the
  orrery's Edit System button.
* **How a generator is steered — `seedSys`:** `{ stars, worlds | orbits + capturedPlanets (CT) |
  rttBodies (RTT), _mainworldRef, _allowAddBodies }`. **Body fields** are gated per field with
  `isManual(body, field)` (`core.js`: `markManual` / `isManual` / `clearManual` over
  `_manualFields`). **Star fields are not gated** — `_buildSeedSys()` resolves every star field
  to a concrete value and the generator uses it as-is. **With `seedSys` null (every macro
  call), generation must be identical to a plain run** — the safety rule.
* **"Allow engine to add additional bodies"** (unticked by default) gates the inventory and
  orbit-allocation rolls. Unticked, nothing is added that the user didn't place.
* **Anything the generator rolls for a seeded body must be carried back by the adapter** (seed +
  backfill into `_raw`), or every Preview/Save re-rolls it.
* **Mainworld:** none flagged at Fill → the engine's own election runs, no dialog. **T5 elects
  before generating** (`_t5ElectMainworldIfNeeded`: the eligible body closest to the HZ orbit,
  top-level gas giants excluded, ties by the seeded `rng`, not marked manual). A gas giant can't
  be made mainworld; its moons can.
* **Commit:** `_generateAndCommit()` is shared by Preview and Fill & Save. **There is no shared
  `commitEditorSystem()` and none is planned** (Sean, 2026-07-04): the editor's
  `_clearSystemData()` and `macro_orchestrator.js`'s inline clear-block are two copies, by
  choice — check whether a change needs both. **No `manually_edited` flag** — dropped, do not
  add one.
* **Preview:** most actions auto-preview (`_renderAndPreview()`); **clearing a derived field
  does not**, so several can be cleared and re-derived in one Preview. `_preview()` snapshots
  `_previewOriginalState`; `close()` warns if the copy is dirty **or** a preview happened — so a
  freshly created system closed untouched still warns (Create auto-previews once). Intended.
* **Undo:** the editor's own stack (`_history`, `HISTORY_CAP` 50), separate from the map's
  `saveHistoryState`, which runs once at Fill & Save.
* **Moving bodies:** `_insertAtOrbit()` inserts (never swaps), shifts the neighbours ±1 and
  marks every shifted `orbitId` manual. Bodies drag only within one star; companion stars can
  drag across. A typed Orbit # that would cross a neighbour is refused by `_wouldReorder()`
  (drag instead). Orbit # is decimal. `_buildSeedSys()` derives AU from `orbitId`, not a stored
  `au`. **T5 moons have no distance** — order is the array order, reordered by drag
  (`_reorderMoon()`).
* **What a system hex holds:** `type: 'SYSTEM_PRESENT'`; raw system `mgtSystem` / `ctSystem` /
  `t5System` / `aowSystem` / `rttSystem`; mainworld `mgt2eData` / `ctData` / `t5Data` /
  `rttData`; socio `mgtSocio` / `t5Socio`; `name`, `allegiance`, `cluster`. **Old saves omit
  fields** — see "Legacy saves omit fields" at the end of this section before reading star or world fields off a
  loaded sector.
* **Not supported, by design:** switching an existing system's engine; moving a body to another
  star; CSV import.

### Legacy saves omit fields that the engine now always writes

`sectors/solo_6.json` is `"version": "v0.13.3"` and ships bundled with the app. Its MgT2E
companion stars carry only:

    age, diam, eccentricity, lum, mao, mass, massEarths, name, role, sClass, sType, subType

Missing against what `mgt2e_stellar_engine.js` writes today: **`orbitId`, `parentStarIdx`,
`separation`, `distAU`** — across **86 companions in 79 multi-star systems** in that one file.
The engine sets `primary.orbitId = null` but older saves OMIT the key, so **`null` and
`undefined` both occur in the wild**.

**Use `!= null` (loose), never `!== null`, on anything read out of a loaded sector**, and check
any new field read against the list above before assuming it exists. **Verify against a real
old preset, not a freshly generated system** — fresh generation always has every field, so it
can never reproduce this class of bug.

**AND THE DIAGNOSTIC THAT GOES WITH IT: A BLANK EDITOR ACCORDION IS A THROW, NOT MISSING
DATA.** Every engine block in `populateEditorAccordions()` starts with `root.innerHTML = ''`,
so an exception anywhere after that leaves the container emptied and never refilled. The throw
also aborts the rest of `openHexEditor()`, which runs afterwards — so the PBG and Stellar
quick-stat fields never get set and **still show the PREVIOUSLY opened hex's values.** That
mismatch is the fingerprint: a header reading `G5 V` beside a Stellar field reading `K0 V`. No
page error reaches the console, because the click handler swallows it — so the symptom looks
like a data problem and sends you hunting through the sector JSON. Reproduce it in seconds
with `hexStates.set(id, state); try { openHexEditor(id) } catch (e) { e.stack }`.

## 2. Display rules — every surface that lists a system's bodies

The Edit System panel, the hex accordion's System Details and the orrery, in all five editions:

1. **Siblings are ordered by distance from what they directly orbit** — the primary's list from
   the primary, a companion's from that companion, a moon list from its planet (CT `pd`; T5 by
   array order). Companion stars sit **in** the primary's list at their orbit (`_sortAU()`),
   so bodies inside a companion's orbit read as circumbinary.
2. **Indentation follows the true parent chain**, however deep.
3. **The orrery must match the list.** Each surface works out position on its own, so a change
   can land in one and not the others — check all three.

CT companion Role is **Close / Far only** (`CT_COMPANION_ORBIT_TABLE`).

## 3. Recurring patterns — expect them when bringing RTT or AoW online

Drawn from the MgT2E, CT and T5 work. Assume they recur.

1. **Seeded and manually added bodies skip generation steps entirely.** A body created in the
   editor bypasses the phase that normally sets a field, so nobody sets it (CT moons got no
   gravity or temperature, CT belts no size, a new T5 mainworld no UWP, all of AoW's Phase 3).
   → For each editor-exposed field, ask what sets it when the body was seeded, not rolled.
2. **Already-generated data re-rolls on a no-edit Preview/Save** (CT gas giants and companion
   worlds, T5 moon counts and subordinate gov/law/starport/TL, an MgT2E ring).
   → Open, Preview, Fill & Save, reopen, repeat — zero edits, nothing may change.
3. **A "fixed" manual-field guard is usually partial** — starport was guarded, gov/law/TL were
   not, and a comment said it was fixed. → Check every field a fix claims, not just one.
4. **The three gates must agree** (§0.1).
5. **Null orbit slots become phantom bodies.** `Object.assign({}, null, {...})` gives an object
   with no `type`, and `w.type !== 'Empty'` lets it through. → Guard the null before spreading.
6. **A secondary body list is invisible to a function that walks only the primary one** — CT's
   `capturedPlanets`, a CT Far companion's `nestedSystem`, RTT's flat layout.
7. **The three surfaces disagree** (§2) — e.g. a cached `au` never refreshed when Orbit #
   changed. → Verify every structural change on all three.
8. **The same fix is needed in two places** — derive from the real body list rather than a
   counter like `sys.gasGiants` (filled only by an inventory phase the editor skips), and check
   whether the macro path needs the change too.
9. **In-browser testing finds what reading cannot — three for three** (T5 phantom bodies, RTT's
   missing `star.classification`, AoW's missing `Rmin`, none found by review). `node --check` is
   not verification. → Budget for at least one real bug per engine; a clean first pass is
   suspicious.

## 4. A carve-out that must not be tidied away

`restoreT5ManualFields` and `generateT5SystemPreservingManuals` in `system_driver.js` look like
dead duplicates of the editor's `seedSys` path. **They are not.** They implement
`ui_menus.js`'s right-click "regenerate T5 system" — bulk regeneration across selected hexes
with no System Editor working copy involved — which is a separate and still-valid path. **Do
not consolidate them without checking that use case.**
