# v0.22.0 Test Plan — World Hex Editor, Jump Map, Linear Orrery, Browser Zoom

Written 2026-12-15 against the uncommitted v0.22.0 work (changelog v0.22.0 items 1–4). **Goal:
find the mistakes.** This is a hunt, not a sign-off. Every test says what a pass looks like, and
section A lists what already looks wrong or risky from reading the code. Nothing here is a ruling.

**Scope.**

| Change | Changelog | Main files |
|---|---|---|
| Edit World Image on a T5 hex grid | item 1 | `js/world_hex_grid.js`, `js/terrain_edits.js`, `js/world_hex_editor.js`, `js/planet_renderer.js`, `js/hex_editor.js`, `js/export_core.js`, `js/approach_viewer.js`, `js/system_sheet.js`, `js/terrain_panel.js` |
| Jump Map image export | item 3 | `js/jump_map.js`, `js/renderer.js` (`setJumpMapHook`), `js/canvas_input.js` (menu item), `hex_map.html` |
| Linear orrery planet sizes | item 2 | `js/system_viewer.js` (`_bodyGrowth`, wheel handler) |
| Browser zoom smearing | item 4 | `js/renderer.js` (`draw()` DPR resync, `_watchDevicePixelRatio`) |

`draw()` is shared by the live map, `captureSubsector` (HTML/Obsidian exports) and the Jump Map,
so the zoom fix and the Jump Map are tested against each other in section F.

---

## How to run it

1. **Serve the app:** the `hex-map` launch config (`python -m http.server 8765`), then open
   `http://localhost:8765/hex_map.html`. A `file://` page runs no scripts.
2. **Drive it through the real UI** (clicks, wheel events, `change` events), from JS in the
   browser pane or Playwright (`--disable-gpu`; see memory "A Gate Can Fail for the Environment").
   Calling `TerrainEdits.save` or `JumpMap.render` directly proves the engine, not the feature.
3. **Browser zoom cannot be set from page JS.** Section E needs either Sean at the keyboard
   (Ctrl+wheel / Ctrl+− / Ctrl+0) or Playwright with `deviceScaleFactor` / CDP
   `Emulation.setDeviceMetricsOverride`. Emulation is not the same as a real zoom (no
   `resize` sequence, no `matchMedia` change), so **E.1–E.4 must be done by hand at least once.**
4. **Record each result** in the Result column: PASS, FAIL + one line, or SKIP + why.
5. **When something fails,** find the cause before fixing it (dump the inputs). Then put **one**
   finding at a time to Sean with numbers and one recommended fix.
6. **Prove a new check can fail** before trusting its PASS (switch the fix off with the Edit tool,
   see FAIL, switch it back on).
7. **Long checks need Sean's OK first.** The four `world_hex_*` checks and the two `orrery_*`
   checks are quick (under a minute each). Export checks (`field_export_check`,
   `places_release_check`) and `verify_field_v1.html` under Playwright are long: ask first.
8. **Old saves:** `sectors/solo_6_2026_05_31.json` (v0.13.3) and `sectors/solo_6_2026_11_15.json` (v0.18.3).
   Use `isVacantHex()` for blank hexes, identify bodies by **name**, test with `!= null`.

---

## A. Risks found by reading the code (check these first)

Each is a suspicion, not a confirmed bug. The test that confirms or clears it is named.

| # | Suspicion | Why | Test | Result |
|---|---|---|---|---|
| A.1 | **Ctrl+Z / Ctrl+Y inside the World Hex Editor also undoes the map.** | `world_hex_editor.js` listens on `window` keydown (bubble) with `preventDefault` but no `stopPropagation`. `keyboard_shortcuts.js` also listens on `window` and has no guard for open modals, so both fire. | B.4.3 | |
| A.2 | **Other map shortcuts fire behind the editor and the Jump Map** (R, B, G, route keys, Ctrl+S, Ctrl+Delete = `clearCanvas`, Space). | Same guard gap. The Jump Map only intercepts Escape. Number fields are `INPUT`s so typing there is safe; the canvas/stage is not. | B.4.4, C.5.3 | |
| A.3 | **Escape in the editor also closes the World Image / Flat Map modal underneath** (or the reverse: the modal's handler runs first). | Editor's Escape is a bubble listener with no `stopPropagation`; the modal under it may have its own. | B.4.5 | |
| A.4 | **Escape and Cancel discard edits with no prompt.** | `closeModal()` has no "unsaved changes" check. May be intended; Sean to say. | B.4.6 | |
| A.5 | **Renaming a body orphans its terrain edits.** | `state.terrainEdits` is keyed by body name (D4). Edit System rename, hex rename and mainworld rename change the key; nothing moves the record. Same question as places/pins; whatever they do, edits should match. | B.6.1–B.6.3 | |
| A.6 | **Regenerate / Expand / Create System replaces bodies, so edits attach to whichever new body shares the name, or to none.** | A regenerated system can reuse a name on a completely different world (different size → different `N`). | B.6.4–B.6.6 | |
| A.7 | **Two bodies with no name share the key `"Unnamed"`.** | `bodyNameOf` falls back to `'Unnamed'`. | B.6.7 | |
| A.8 | **Size change after editing.** | The saved record keeps its own `N`; the editor reopens at the saved `N`, but the header shows the new Size. Cells still line up (same `N`), but a size-2 world keeping an N=8 grid, or the reverse, may look wrong. | B.6.8 | |
| A.9 | **Map undo snapshots may restore or drop `terrainEdits`.** | Edits are saved with no undo clone, but Edit System's Ctrl+Z restores "the system as before you opened the editor" (v0.21.1 item 36). If that snapshot is a whole hex state, it can bring back old edits or wipe new ones. | B.6.9 | |
| A.10 | **Linear orrery: bodies snap from grown size back to 1× when following stops.** | `_bodyGrowth()` returns 1 whenever `_follow` is null in linear mode. A pan, the followed body leaving the view (`_followHit()` null), or scrolling out past `startZoom` all drop the follow mid-zoom. | D.2.3–D.2.5 | |
| A.11 | **Linear orrery: globe hand-off may need far more scrolling.** | Growth starts at `startZoom`, so a world followed from zoom 1000 can reach `_MAX_ZOOM` (5000) at only ~2.8× growth; the hand-off then relies on the `_MAX_ZOOM` fallback. | D.3.1–D.3.2 | |
| A.12 | **Subsector capture can cull hexes at high browser zoom or in a small window.** | `captureSubsector` sets no `viewW`/`viewH`, so `draw()` culls with `window.innerWidth/innerHeight ÷ capZoom`. At 200% browser zoom `innerWidth` halves; if it falls below the 900 px capture width the right/bottom of the subsector may be missing. May be older than v0.22. | E.5.2 | |
| A.13 | **Off-screen captures now always draw at dpr 1.** | `draw()` forces `dpr = 1` unless the canvas id is `map-canvas`. Exported subsector PNGs must match v0.21.1's byte for byte on any display. | E.5.1 | |
| A.14 | **Jump counts depend on the current filter and "hide no-planet systems".** | `_isVisibleSystemHex` drops filtered-out and stellar-only hexes, so they cannot be used as stepping stones and vanish from the list. Possibly intended (the Jump Map mirrors the visible map); Sean to say. | C.2.6–C.2.7 | |
| A.15 | **Jump BFS search area is capped on maps over 15,000 hexes.** | `maxSearchDist = distance + max(30, 5 × jump)`. A route that detours beyond that ring would be missed, giving a too-high count or "unreachable". | C.2.9 | |
| A.16 | **The Jump Map shows the full GM view.** | It draws the live map with no disclosure (fog) level. Fine for a GM tool; worth a line in the dialog if players get these images. Sean to say. | C.4.6 | |

---

## Tier 1 — Quick scripted checks (no permission needed, run first)

| # | Command | Pass | Result |
|---|---|---|---|
| T1.1 | `node utilities/world_hex_grid_check.js` | 137/137 | |
| T1.2 | `node utilities/world_hex_classify_check.js` | 16/16 | |
| T1.3 | `node utilities/world_hex_editor_check.js` | 14/14 | |
| T1.4 | `node utilities/orrery_overlap_check.js --max 25` | 0 overlaps | |
| T1.5 | `node utilities/orrery_handoff_check.js` | 30/30 | |
| T1.6 | `node --check` on every changed/new `js/` file | no errors | |
| T1.7 | CRLF: `tr -cd '\r' < file \| wc -c` equals line count for every changed file (spot-checked 2026-12-15 on the 6 new/main files: all CRLF) | equal | |
| T1.8 | Changelog v0.22.0 entry and README entry identical (checked 2026-12-15: identical); `APP_VERSION`, README header, splash, help screen all v0.22.0 | identical | |

**Long checks to ask Sean about** (each a few to 10+ minutes): `utilities/verify_field_v1.html`
30/30 under Playwright (proves unedited worlds unchanged on v1); `field_export_check` (exports with
world images, now with edits in the path); `places_release_check` (places share the body-name
key and the hex state with `terrainEdits`).

---

## B. World Hex Editor (changelog item 1)

### B.1 Entry points and world types

| # | Test | Pass looks like | Result |
|---|---|---|---|
| B.1.1 | Open **World Image** for a mainworld in each edition: MgT2E, CT, T5, RTT, AoW. | **Edit Terrain (T5 Grid)** button present; editor opens; title shows the right body name. | |
| B.1.2 | Same from the **Flat Map** modal in each projection (Sinusoidal, Mercator, Mollweide, Diamond). | Button present; the edit appears in the projection you came from after Update. | |
| B.1.3 | Open via **View World Image** for a non-mainworld body and a moon (`openBodyImagePanel`). | Edits stored under that body's name, not the mainworld's. | |
| B.1.4 | **RTT mainworld key:** edit an RTT mainworld (e.g. "West Odessa VI"), then view it from System Sheet, orrery globe and export. | All four show the edit; key is the `_seedBody` name, not `rttData.name`. | |
| B.1.5 | Gas giant, asteroid belt, star: is the button offered? | Not offered, or offered and harmless. Note which. | |
| B.1.6 | Size 0 / S / R (CT), size 1, size A (10), T5 BigWorld G+ (N capped at 16). | Grid opens with N = clamp(size,1,16); size code letters parsed, not NaN; no hang at N=16 (2,562 cells). |  **PASS 2026-12-15:** 0/S/R → N=1; A → N=10; G/H/Z → N=16; opens in 6–48 ms. A CT size-0 mainworld is offered the editor with a 12-hex grid. **Ruling (Sean, 2026-12-15): size-0 worlds keep the editor.** As built; no change. |
| B.1.7 | One world of each type: earth-like, Hydro 0 desert, ice, airless rock, molten, exotic-wet, exotic-dry, tidally locked (MgT2E v4). | Starting grid resembles the image (oceans where oceans are, caps at poles, craters on airless). Tidal-lock zone overlay shows and toggles. | |
| B.1.8 | Each World Look v1, v2, v3, v4. | Opens and applies on all four; no v5 created; World Look picker unchanged. | |

### B.2 Painting tools

| # | Test | Pass looks like | Result |
|---|---|---|---|
| B.2.1 | Each of the 11 symbols, 1-hex brush, single click. | One cell changes; badge count +1; icon matches the T5 chart symbol. | |
| B.2.2 | 7-hex brush on an interior cell, on a **triangle seam**, on a **pentagon** (12 icosahedron corners, incl. both poles). | 7 cells (6 at a pentagon); every seam copy of a cell updates together; no cell painted twice in undo. | |
| B.2.3 | Drag-paint across a seam and across the net's gap between triangles. | Continuous stroke; no stray cells; one undo step per stroke. | **FIXED 2026-12-15 (#4).** A fast drag used to paint only the cell under each mouse event (3 moves: 4 hexes; 200 moves: 48). The stroke is now painted along the whole line from the last point (`paintSegment`, sampled at a tenth of a cell's radius in net space; samples in the net's gaps are skipped). Leaving the canvas breaks the line, so re-entering elsewhere paints no straight line across. Check (`bstroke.js`, size 7 world): one mouse move per leg paints exactly the cells under the line: horizontal 56, two diagonals 19 and 16, zigzag 35, 7-hex brush 118; one undo clears each stroke; out-and-back past the canvas edge 27 = two separate strokes 27. With segment painting off: 2, 2, 2, 3, 14. With the leave reset off: 35 vs 27. Two full-width one-event sweeps take 34 ms. |
| B.2.4 | Eyedropper tool and right-click pick. | Picks the cell's current symbol, switches active symbol; right-click doesn't open a browser menu. | **FAIL 2026-12-15:** eyedropper then drag painted the picked symbol (3 hexes). Fixed same day: an eyedropper click picks and starts no stroke (`world_hex_editor.js` mousedown); switched off once → FAIL. Right-click pick: PASS. |
| B.2.5 | **Fill All**, then paint, then **Reset All**. | Fill sets every cell; Reset returns to the classified baseline; badge shows "Unedited". | |
| B.2.6 | Paint a cell to the **same symbol it already had**. | Not counted as an edit (sparse diff). Confirm that's acceptable visually. | |
| B.2.7 | Paint a cell, then paint it back to its original symbol. | Edit count drops; nothing saved for that cell. | |
| B.2.8 | Zoom (wheel, buttons, 100%) and pan (Space+drag) at the limits 0.75× and 6×. | Zoom anchors on cursor; painting still hits the cell under the cursor after zoom/pan; no drift. | |
| B.2.9 | Resize the browser window with the editor open. | Canvas re-fits; hit-testing still accurate. | |

### B.3 Undo / redo inside the editor

| # | Test | Pass looks like | Result |
|---|---|---|---|
| B.3.1 | 5 strokes, Ctrl+Z ×5, Ctrl+Y ×5; also Ctrl+Shift+Z. | Exact reverse and replay; badge count right at each step. | |
| B.3.2 | Undo, then paint something new. | Redo stack cleared. | |
| B.3.3 | 61+ strokes (MAX_UNDO = 60). | Oldest drops silently; no error. | |
| B.3.4 | Undo/redo after Fill All and Reset All. | Each is one undo step. | |

### B.4 Keyboard and modal stacking (A.1–A.4)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| B.4.1 | Open World Image → Edit Terrain → Cancel. | Back on World Image modal, unchanged. | |
| B.4.2 | Apply, then reopen the editor. | Your edits shown on top of baseline; staleness banner absent. | |
| B.4.3 | **A.1:** make a map change (e.g. paint a hex type or add a route), open the editor, paint, press Ctrl+Z. | Only the editor undoes. **FAIL if the map change is also undone.** Check `window.undoStack` length before/after. | **FAIL 2026-12-15:** Ctrl+Z also undid the map change. Fixed 2026-12-15: map shortcuts (`keyboard_shortcuts.js`) now do nothing while the World Hex Editor or Jump Map is open; switched off once → FAIL. |
| B.4.4 | **A.2:** with the editor open, press R, B, G, a route shortcut, Ctrl+S, Space. (Do **not** test Ctrl+Delete on a real map; use a scratch map.) | No map action happens behind the modal. | **FAIL 2026-12-15:** R/B/G/F opened their windows, L toggled the legend. Fixed 2026-12-15: map shortcuts (`keyboard_shortcuts.js`) now do nothing while the World Hex Editor or Jump Map is open; switched off once → FAIL. |
| B.4.5 | **A.3:** Escape in the editor. | Editor closes; World Image modal stays open (or closes, if that's what Sean wants). Record which. | **FAIL 2026-12-15:** Escape also closed System Details (World Image stayed). Fixed 2026-12-15: map shortcuts (`keyboard_shortcuts.js`) now do nothing while the World Hex Editor or Jump Map is open; switched off once → FAIL. |
| B.4.6 | **A.4:** paint 20 cells, press Escape (or Cancel). | Record: edits lost with no prompt. Sean to say whether a confirm is wanted. |  **INFO 2026-12-15:** Escape discarded painted edits with no prompt. **Changed same day** (Sean: ask first): Escape asks "Discard your terrain painting?" when the grid differs from how it opened (`world_hex_editor.js` `hasUnappliedPaint()`, `window.confirm` like Fill All); Cancel stays a silent, deliberate discard. After (scratch `besc.js`): nothing painted, or paint-then-undo, or saved painting unchanged → closes without asking; painted → asks, No keeps editing, Yes discards and saves nothing; unapplied Reset All asks and Yes keeps the saved painting; Cancel doesn't ask; 0 errors. Question off → E2/E4b FAIL. |
| B.4.7 | Close the editor, then press Ctrl+Z / Space on the map. | Listeners removed: no editor reaction, map works normally. Repeat open/close 5×, no stacked listeners. | |

### B.5 Propagation (D9)

Paint something visible (a large ocean on a desert world, or a mountain range), Apply, then check:

| # | Surface | Pass looks like | Result |
|---|---|---|---|
| B.5.1 | World Image hemispheres (the modal itself refreshes on Apply). | Edit visible; untouched areas unchanged. | |
| B.5.2 | Flat Map: all 4 projections. | Same edit in the same place in each. | |
| B.5.3 | Orrery planet disc when zoomed in, and the orbital globe after hand-off. | Edit visible; globe rotation consistent. | |
| B.5.4 | System Sheet (in-app), each star's sheet for multi-star systems. | Portrait shows edit. | |
| B.5.5 | HTML export and Obsidian export (check export dialog defaults first: "Skip airless worlds" is ticked, so an airless test world will be skipped). | World image files show the edit; unedited worlds' image files byte-identical to a v0.21.1 export. | |
| B.5.6 | Export with fog of war levels in HTML export. | Edited image only appears where the unedited image would. | |
| B.5.7 | Orrery GIF export and orrery PNG export. | No error; edit visible if discs are drawn large enough. | |
| B.5.8 | Regional map (Terrain panel) for the edited world. | Notice `#regional-world-edits-notice` shown; regional terrain unchanged (Phase 1). Notice absent on unedited worlds. | |
| B.5.9 | **D7 untouched pixels:** pixel-diff before/after on a world with one small edit. | > 90% of pixels identical; differences confined near the edited cells. | |
| B.5.10 | **D1:** paint ocean on a Hydro 0 world; paint land over a Hydro 10 world. | Painted water shows blue (exotic palette on exotic-wet); land shows; UWP Hydro digit unchanged everywhere. | |
| B.5.11 | Reset All + Apply. | Record deleted (`state.terrainEdits` key gone, and the whole object gone if it was the last); every surface byte-identical to before any edit. | |

### B.6 Data life cycle (A.5–A.9)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| B.6.1 | **A.5:** edit a mainworld, rename it in Edit System, Save. | Record what happens: edits lost / follow the rename / stuck under old name. Compare with what places do on rename. Sean to rule. |  **FAIL 2026-12-15:** edits stayed under the old name, orphaned. **Fixed same day** (Sean: the painting moves with the world): `system_editor.js` `_moveTerrainEditsOnRename()` matches bodies and moons by `_id` between the editor's open copy and the saved working copy. After (scratch `b6r.js`/`b6r8.js`): MgT2E mainworld, MgT2E moon, CT moon and T5 moon renames carry the painting; two worlds swapping names swap it; a blank name, a Discard and a zero-edit Save move nothing; map undo of the Save puts the old name and its painting back, redo the new. Call off → R1/R2/R3/R6b FAIL. `zero_edit_save_check` save (same kinds as before), rename-mw and rename-save PASS. Places (`terrainPins`) are not moved by this; not checked whether they follow a rename. |
| B.6.2 | Edit a moon, rename the moon. | As B.6.1. |  **FAIL 2026-12-15:** edits stayed under the old name, orphaned. **Fixed same day** (Sean: the painting moves with the world): `system_editor.js` `_moveTerrainEditsOnRename()` matches bodies and moons by `_id` between the editor's open copy and the saved working copy. After (scratch `b6r.js`/`b6r8.js`): MgT2E mainworld, MgT2E moon, CT moon and T5 moon renames carry the painting; two worlds swapping names swap it; a blank name, a Discard and a zero-edit Save move nothing; map undo of the Save puts the old name and its painting back, redo the new. Call off → R1/R2/R3/R6b FAIL. `zero_edit_save_check` save (same kinds as before), rename-mw and rename-save PASS. Places (`terrainPins`) are not moved by this; not checked whether they follow a rename. |
| B.6.3 | Rename via the hex name box in System Details. | As B.6.1. | |
| B.6.4 | **A.6:** edit, then Regenerate the hex (same edition). | Record: does the orphan record survive on the hex state? Does a new body with the same name inherit it? |  **FAIL (by ruling) 2026-12-15:** the old painting stayed on the hex, and a new world reusing a name ("Hex II") inherited it. **Fixed same day** (Sean: delete it): `TerrainEdits.pruneOrphans()` runs after every generation/import path (7 macros, Generate/Expand menu items, RTT re-expand, imports; never on load): a painting is kept only if a body of that name is still there AND the top undo snapshot had it in the same edition with the same size/atm/hydro. After (scratch `b6p.js`): 10,405 paintings on unchanged systems (all 5 editions) and real panel-applied ones (incl. UWP-only hexes) all kept; same-seed MgT2E regenerate rebuilds the identical system, 26/26 kept; other seed 12 → 0; to CT 23 → 0; to T5 25 → 0 (7 reused names); Expand MgT2E Socio kept; undo restores, redo deletes again. Comparison off → P4/P4b FAIL. Edit System Save uses the existence test only (deleting a world there drops its painting, undo restores). |
| B.6.5 | Edit, then Expand (and switch edition, MgT2E → CT). | As B.6.4. Per CLAUDE.md rule 6 the data must not be deleted silently; Sean to say whether it should be. |  **FAIL (by ruling) 2026-12-15:** the old painting stayed on the hex, and a new world reusing a name ("Hex II") inherited it. **Fixed same day** (Sean: delete it): `TerrainEdits.pruneOrphans()` runs after every generation/import path (7 macros, Generate/Expand menu items, RTT re-expand, imports; never on load): a painting is kept only if a body of that name is still there AND the top undo snapshot had it in the same edition with the same size/atm/hydro. After (scratch `b6p.js`): 10,405 paintings on unchanged systems (all 5 editions) and real panel-applied ones (incl. UWP-only hexes) all kept; same-seed MgT2E regenerate rebuilds the identical system, 26/26 kept; other seed 12 → 0; to CT 23 → 0; to T5 25 → 0 (7 reused names); Expand MgT2E Socio kept; undo restores, redo deletes again. Comparison off → P4/P4b FAIL. Edit System Save uses the existence test only (deleting a world there drops its painting, undo restores). |
| B.6.6 | Edit, then Clear hex / delete system. | Record what happens to `terrainEdits`. | |
| B.6.7 | **A.7:** a system with two unnamed worlds (Create System, leave names blank if possible). | Editing one must not change the other. | |
| B.6.8 | **A.8:** edit a size-8 world, change its Size to 3 in Edit System, Save, reopen editor. | No error; edits sit where they were; header Size/N not misleading. |  **INFO 2026-12-15:** a size-3 world with a saved N=9 record opens as "Size 3 · N=9 (812 hexes)", edits kept. **Ruling (Sean, 2026-12-15): keep the old grid** — the saved painting keeps the grid it was drawn on; no change. |
| B.6.9 | **A.9:** Apply edits; open Edit System, change something, Save; Ctrl+Z on map. Also the reverse order. | Edits survive both; undo doesn't resurrect deleted edits. | **FAIL 2026-12-15:** a map undo of a change made before Apply wiped the edits (redo restored them); Edit System save → undo PASS. **Fixed same day** (Sean: painting stays out of map undo): `terrain_edits.js` `_carryIntoHistory()` writes each save/clear into every undo/redo snapshot of that hex. After: real-editor Apply then Ctrl+Z/redo keeps edits; paint while a redo is pending keeps them; Reset All not undone by Ctrl+Z; undo of Set Empty and of a regenerate restores the world with its painting; snapshot copies independent. Carry off → first 3 FAIL. |
| B.6.10 | Change the master seed (or open with a different seed) and change World Look. | Amber staleness banner; edits kept; Apply rewrites seed/fieldVersion. | |
| B.6.11 | Edit System on an edited world without touching it (zero-edit Save). | `terrainEdits` untouched. | |

### B.7 Save / load (CLAUDE.md rule 6)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| B.7.1 | Load v0.13.3 and v0.18.3 saves; open editor on several worlds; Cancel. | No errors; no `terrainEdits` written by merely opening. | |
| B.7.2 | Edit 3 bodies in 2 hexes, Save .json, reload page, Load. | All 3 restored exactly (JSON diff of the records). | |
| B.7.3 | Same, but rely on IndexedDB autosave: reload without saving a file. | Restored. | |
| B.7.4 | Large map using the **chunked** save path (memory "Playwright Splash & Chunk Tricks"). | Edits survive chunking. | |
| B.7.5 | Hand-corrupt a saved record: unknown symbol key, unknown cell id, `hexes: {}`, `N: 99`, missing `N` and `sizeCode`, `terrainEdits: "x"`. | Loads with no error; bad entries ignored; nothing renders blank. | |
| B.7.6 | Filter persistence: apply a filter, save, reload. | `terrainEdits` not stripped (`HEX_VIEW_STATE_KEYS` still only `isHiddenByFilter`). | |
| B.7.7 | Copy/paste or move a hex (if the app supports it) holding edits. | Edits travel with the hex state or are knowingly dropped. Record which. | |

### B.8 Performance

| # | Test | Pass looks like | Result |
|---|---|---|---|
| B.8.1 | Open editor on N=16; time open, a 7-hex drag across the net, Apply. | No visible stall; record ms. | |
| B.8.2 | Render cost of an edited world vs unedited (hemispheres, flat map, globe frame rate). | Spec measured +31 ms; globe stays smooth. | |
| B.8.3 | HTML export of a subsector where every world is edited. | Export time increase recorded; no timeout. | |

---

## C. Jump Map (changelog item 3)

### C.1 Menu and dialog

| # | Test | Pass looks like | Result |
|---|---|---|---|
| C.1.1 | Right-click with 1 hex selected; with 0; with 2+. | **JUMP MAP…** shown only for exactly 1. Submenus not clipped (memory "Overflow Clips Submenus"). | |
| C.1.2 | Origin: populated hex, empty hex (no entry / `BLANK` / `EMPTY`), stellar-only, AoW hex, RTT hex. | Opens for each; empty origin titled "Empty Hex …". | |
| C.1.3 | Distance and Jump Number: 1, 12, 0, 13, blank, "abc", 2.7. | Clamped to 1–12; no NaN in image. | |
| C.1.4 | Toggle each option (Jump Numbers, World List, Highlight, By Jumps/By Distance, each preset colour, custom colour, intensity 10–100, ring borders). | Preview refreshes each time; options remembered for the session, not saved in the map file. | |
| C.1.5 | Preview zoom/pan/fit/100%/maximise/double-click. | Works; no drift. | |
| C.1.6 | Close by Escape, by overlay click, by button; reopen 5×. | No stacked listeners (`_cleanupFns`); Escape doesn't also act on the map. | |

### C.2 Jump counts (correctness)

Hand-check on a small built map where answers are known. Build a scratch map, e.g. a line of
worlds at 2-parsec spacing with a blank gap of 3.

| # | Test | Pass looks like | Result |
|---|---|---|---|
| C.2.1 | Line A–B–C at 2 pc spacing, Jump-2. | B = 1, C = 2. | |
| C.2.2 | Gap of 3 blank hexes, Jump-2. | World beyond the gap unreachable ("—"), never via blank hexes. | |
| C.2.3 | Same gap, Jump-3. | Reachable in 1. | |
| C.2.4 | Shortest path that leaves the cluster and comes back (a world outside Distance is a needed stepping stone). | Counted correctly (full-map BFS). | |
| C.2.5 | Odd vs even column origins, and hexes on sector borders, across 2×2 sectors. | Distances match `getHexDistance`; no off-by-one on odd columns (`_offsetToCube`). | |
| C.2.6 | **A.14:** a filter hides a stepping-stone world. | Record: stone no longer used, world missing from list. Repeat with Shift+F (filter suspended). Sean to rule. |  **INFO 2026-12-15:** hiding the only stepping-stone world with a filter made the target unreachable (2 → none); Shift+F suspend restored 2. **Ruling (Sean, 2026-12-15): jump counts follow filters** — a hidden world is not a stepping stone. As built; no change. |
| C.2.7 | **A.14:** "hide no-planet systems" on, a stellar-only system as the only stepping stone. | As C.2.6. | |
| C.2.8 | Origin on the map's edge / corner; neighbourhood import with a missing sector in the 3×3. | Cluster clipped to existing hexes; no error; jumps across the missing sector only if Jump Number bridges it. | |
| C.2.9 | **A.15:** map > 15,000 hexes (custom OTU import), a path whose only route detours far out. | Record whether the cap changes any count; time the BFS at Distance 12, Jump 1 and Jump 12. | **FIXED 2026-12-15 (#10).** The limit is gone: every system on the map is searched, on typed arrays (`js/jump_map.js` `_computeJumpData`). The 42-jump detour is found on both the small map and the 15,050-hex map (returned "unreachable" with the limit put back). Same counts as the independent BFS check on 28 runs. Timed on a synthetic 400-sector map (207,000 systems, one unreachable cluster world, so the search covers the whole map), Distance 12: J-1 0.17 s, J-2 0.25 s, J-4 0.33 s, J-6 0.47 s, J-12 0.15 s (with the old Map-based search and no limit, J-6 was 1.7 s). While the dialog is open, option changes that keep the origin, Distance and Jump Number reuse the last search; closing it clears that. |
| C.2.10 | "By Jumps" shell for blank hexes: compare a few shaded blanks against hand calculation. | Shell = min(stone jumps) + 1; blanks beyond every stone unshaded. | |

### C.3 Image content

| # | Test | Pass looks like | Result |
|---|---|---|---|
| C.3.1 | Distance 1, 4, 12. | Cluster hexagonal, centred, clipped cleanly; hexes legible at 12. | |
| C.3.2 | World List with 0, 1, ~30, 120+ worlds. | Columns 1–4 wrap; body grows when > 4 columns' worth; no text overlap; long names truncated with ellipsis. | |
| C.3.3 | Multi-sector cluster. | Hex codes show sector prefix; footer lists sector names (`sectorNames`). | |
| C.3.4 | RTT with industry digit shown; AoW mainworld; unnamed world. | UWP correct; name falls back to "Hex NNNN". | |
| C.3.5 | Routes, borders, region names, map labels, legends, places markers near the cluster. | Drawn and clipped to the cluster, or deliberately omitted (legend is). No label from outside bleeding in. | **FIXED 2026-12-15 (#12).** World names come only from hexes inside the cluster. A border or region name sits where it normally does if it fits wholly inside the cluster; otherwise at the middle of its in-cluster hexes; otherwise it is left out. A name placed by hand is ignored on the Jump Map. Check: all text drawn on 5 Jump Maps (Distance 3–12) is anchored inside the cluster. With the world skip off: 182–504 outside. With only the name-fit check off: UPPER/LOWER CIRCUIT outside on 4 of 5. Long names of edge worlds inside the cluster (e.g. "Kidderminst") **FIXED 2026-12-15** (Sean reversed "leave them"): a name whose text box crosses the cluster edge is set aside by the map draw and drawn whole by the Jump Map after its frame and badges (step 4e), with a thin outline in the background colour so the frame line doesn't run through it. Check (`jm7.js`): on 4 maps every such name (7 in all) is drawn exactly once, after the badges, and no other name is moved there; with the set-aside off, all 7 are missing. Looked at in dark and white-background images. Subsector captures unchanged. |
| C.3.6 | Selection highlight. | Not drawn (hideSelection). | |
| C.3.7 | Print (light) mode on and off. | Background white in print mode, band colours readable in both. | |
| C.3.8 | Download: filename, PNG opens, dimensions match preview. | Filename sensible and filesystem-safe (names with `/`, `:`, quotes). | |

### C.4 Side effects on the live map

| # | Test | Pass looks like | Result |
|---|---|---|---|
| C.4.1 | After opening/refreshing/downloading: live map zoom, camera, selection. | Exactly as before (state swap restored in `finally`). | |
| C.4.2 | Force an error mid-render (e.g. temporarily break a world's data in a scratch map). | Live map still draws; hook cleared. | |
| C.4.3 | Map label hit-testing after a Jump Map render (`_mapLabelHits` is skipped when the hook is set). | Clicking a map label still works. | **FIXED 2026-12-15 (#13).** A Jump Map draw no longer adds to `_mapLabelHits`: 2 before, 2 after (4 with the fix off). |
| C.4.4 | Nothing written to `hexStates` or the save file. | JSON identical before/after. | |
| C.4.5 | Undo stack unchanged. | `window.undoStack.length` same. | |
| C.4.6 | **A.16:** a hex with player-hidden info (fog setup used by HTML export). | Record that the Jump Map shows everything; Sean to say if fine. | |

### C.5 Keyboard (A.2)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| C.5.1 | Type in Distance/Jump fields (digits, R, B, G). | Only the field changes. | |
| C.5.2 | Enter in a field. | Refreshes or does nothing; no form submit, no map action. | |
| C.5.3 | Click the preview stage, then press R, B, G, Ctrl+Z. | Nothing happens on the map behind. | **FAIL 2026-12-15:** R/B/G/F/L acted on the map and Ctrl+Z undid a map change. Fixed 2026-12-15: map shortcuts (`keyboard_shortcuts.js`) now do nothing while the World Hex Editor or Jump Map is open; switched off once → FAIL. |

---

## D. Linear orrery body sizes (changelog item 2)

Test on a busy system (e.g. `solo_6_2026_11_15.json` 18-J-1226 Kidderminster) and a lunar-mainworld system.

### D.1 The fix itself

| # | Test | Pass looks like | Result |
|---|---|---|---|
| D.1.1 | Linear on, scroll in over **empty space** from 1× to 100×. | Planets, moons, rings stay 1× size; inner orbits open up. | |
| D.1.2 | Same with Linear off. | Unchanged from v0.21.1 (zoom^0.65 growth, items 40–41). | |
| D.1.3 | Toggle Linear on/off at deep zoom. | Resets zoom to 1, follow cleared, sizes correct. | |

### D.2 Following (A.10)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| D.2.1 | Linear, zoom 50× on space, then scroll over a world. | Follow starts; growth starts from 1× at that zoom (no jump in size). | |
| D.2.2 | While following, move the cursor to a different world and scroll. | Follow switches; growth continues from the original `startZoom` (no reset/jump). Record whether the new body pops larger. | |
| D.2.3 | **A.10:** follow and grow to ~3×, then drag-pan. | Record whether all bodies snap back to 1× instantly. Visual pop = finding. | **FIXED 2026-12-15 (#14).** Growth in linear scale now hangs on its own base zoom (`_growBase` in `js/system_viewer.js`), set when following begins. Ending the follow (a pan, or the world leaving the view) no longer changes any size; zooming back out to that base zoom shrinks everything a step at a time to 1×, which clears it, as does any view reset (open, close, the Linear checkbox). Zooming in on empty space without having followed still keeps bodies at 1×. Consequence: after a pan, bodies stay at their grown size until you zoom back out. Check (`dpan.js`, 18-J-1226): follow and grow to 1.58×, then pan: every size after/before = 1.00 (with the old rule 0.05, a 20× drop in one frame). |
| D.2.4 | **A.10:** follow a fast inner world until it orbits out of view (animation on). | Record snap when `_followHit()` loses it. | **FIXED 2026-12-15 (#14)** by the same change as D.2.3: growth no longer reads `_follow`, so losing it changes no size. Not driven separately (it needs a world to orbit out of view). |
| D.2.5 | Follow, zoom in, then scroll out past the start zoom. | Shrinks smoothly to 1× and follow ends at `startZoom` with no pop. | **PASS 2026-12-15** (also after a pan): largest one-tick shrink 1.095 (one wheel tick of zoom is 1.15); at the start zoom every body is back to its pre-follow size. With the old rule after a pan: stuck at 0.08. |
| D.2.6 | Moons of the followed world while scrolling (they pass under the still cursor). | Follow stays on the world (cursor-moved rule). | |

### D.3 Globe hand-off (A.11)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| D.3.1 | Linear, follow an inner rocky world from 1× and keep scrolling. | Globe opens; count scroll ticks; compare with log scale. | |
| D.3.2 | Linear, zoom to ~1000× on space, then follow an outer world. | Globe still opens (fallback at `_MAX_ZOOM`); no dead end where scrolling does nothing. | |
| D.3.3 | Scroll out of the globe. | Returns to the same view and size; globe re-arms only below opening size. | |

### D.4 Unchanged elsewhere

| # | Test | Pass looks like | Result |
|---|---|---|---|
| D.4.1 | Orrery PNG/GIF export and exporter snapshots in linear and log. | Byte-identical to v0.21.1 (`growBodies` off for snapshots). | |
| D.4.2 | Tooltips, click selection, distances/periods at deep linear zoom. | Hit-testing uses the drawn (1×) sizes. | |
| D.4.3 | T1.4 and T1.5. | PASS. | |

---

## E. Browser zoom (changelog item 4)

Do E.1–E.4 by hand at least once (see "How to run it" point 3). Note the Windows display scale
(100/125/150%): `devicePixelRatio` = display scale × browser zoom.

### E.1 The smear

| # | Test | Pass looks like | Result |
|---|---|---|---|
| E.1.1 | Browser zoom 90, 80, 67, 50, 33, 25%; pan and zoom the map at each. | No trails along right/bottom edges. | |
| E.1.2 | 110, 125, 150, 200, 300%. | No trails; nothing cut off. | |
| E.1.3 | Print mode on at 50%. | Whole canvas white, no dark strips. | |
| E.1.4 | Ctrl+wheel over the map (Chrome won't let the page block it). | Map rescales cleanly, no corruption until next resize. | |
| E.1.5 | Ctrl+0 back to 100%. | Exactly as before zooming. | |

### E.2 Input accuracy at each zoom

| # | Test | Pass looks like | Result |
|---|---|---|---|
| E.2.1 | Click-select, Shift/drag-select box, right-click menu, hover tooltip at 50% and 150%. | Correct hex under cursor; menu positioned at cursor. | |
| E.2.2 | Route drawing, border painting, map label drag. | Endpoints land where clicked. | |
| E.2.3 | Map wheel zoom (no Ctrl) stays anchored to cursor. | Yes. | |

### E.3 Display changes

| # | Test | Pass looks like | Result |
|---|---|---|---|
| E.3.1 | Drag the window between monitors with different scaling. | Sharp on each; no smear. | |
| E.3.2 | Change Windows display scale while open. | Recovers. | |
| E.3.3 | Repeated zoom changes (10×). | `_watchDevicePixelRatio` re-arms each time; no listener pile-up or recursion. | |

### E.4 Other canvases at non-100% zoom (not covered by the fix; look for pre-existing issues)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| E.4.1 | Orrery, orbital globe, System Sheet, World Image, Flat Map, regional map, World Hex Editor, Jump Map preview at 50% and 150%. | Record any blur, smear or misaligned clicks. Each found is a separate item, not a v0.22 regression unless it worked in v0.21.1. | |

### E.5 Off-screen captures (A.12, A.13)

| # | Test | Pass looks like | Result |
|---|---|---|---|
| E.5.1 | **A.13:** HTML/Obsidian export subsector map PNGs at 100% browser zoom on a dpr-1 display vs dpr-1.25/1.5 vs browser 50%. Compare with a v0.21.1 export (Sean has the committed version). | Byte-identical across all, and identical to v0.21.1. | **FAIL 2026-12-15** (see E.5.2; dpr itself never mattered, only the window's CSS size). Fixed with E.5.2. Not compared with a v0.21.1 export; at a 1400×900 window the 900×1000 map is byte-identical before and after the fix. |
| E.5.2 | **A.12:** same export at 200% browser zoom and in a small (~800 px) window. | Subsector complete, no missing right/bottom hexes. If missing, check whether v0.21.1 did the same. | **FAIL 2026-12-15:** `draw()` culled off-screen captures by the window, so a window smaller than the 900×1000 capture (small window, laptop height, zoom > 100%) dropped worlds, routes and names on the right/bottom (`cap_500.png`). Probably older than v0.22 (the culling predates it); not checked against v0.21.1. **Fixed same day:** `_drawViewSize()` in `renderer.js` gives an off-screen canvas its own size (also used by the border/region name passes). After: 18-J, 18-A (1800×2000) and 17-P captures and the Jump Map identical at 1400×900, 2000×1300, 800×600, 500×400, 200% and 50%; real HTML (97 files) and Obsidian (773 files) exports of 18-A byte-identical at 1600×1200, 800×600 and 200%; 0 errors. Switched off once → 4–6 distinct captures per subsector (FAIL). |
| E.5.3 | Jump Map download at 50% / 150% browser zoom. | Same PNG as at 100%. | |
| E.5.4 | Performance: `draw()` now compares sizes each frame. | Pan/zoom frame rate on a very large map no worse than v0.21.1. | |

---

## F. Cross-feature and regression

| # | Test | Pass looks like | Result |
|---|---|---|---|
| F.1 | Jump Map open while World Hex Editor open, or the reverse (if reachable). | z-order sane; closing one leaves the other working. | |
| F.2 | Jump Map after a browser zoom change (live canvas resized by `draw()`, Jump Map canvas not). | Preview and download unaffected. | |
| F.3 | Edited world's image in HTML export alongside a subsector map captured in the same export. | Both correct. | |
| F.4 | v0.21.1 System Editor regression: `utilities/zero_edit_save_check.js` (~1 min). | Same results as 2026-12-13. | |
| F.5 | Console clean: load both old saves, open every new dialog once, export once. | 0 errors, 0 warnings new in v0.22. | |
| F.6 | Navigator: open an edited map in Navigator (read-only check, no Navigator edits from here). | Loads; edits simply not shown (Phase 3). No crash on the unknown `terrainEdits` key. | |

---

## G. Questions likely to need Sean (collect, ask one at a time)

These come from section A; ask only once a test confirms the behaviour.

1. Escape/Cancel in the World Hex Editor with unsaved paint: confirm first, or discard (A.4)?
2. Renamed body: should its terrain edits follow the new name (A.5)?
3. Regenerate/Expand/edition switch: keep orphaned edit records on the hex, drop them, or carry
   them to the new mainworld (A.6; rule 6 says decide with Sean)?
4. Jump Map and filters: should filtered-out worlds still count as stepping stones (A.14)?
5. Jump Map and fog of war: fine as a GM-only image (A.16)?
