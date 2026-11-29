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
**Version:** **v0.20.0 open** (2026-11-28; `APP_VERSION` set, splash banner "New: Place
Starports on Regional Maps", changelog/README entry "In Progress", 4 World Places items written 2026-11-28). Its subject is
**World Places release 1** (§0.0.D, `directives/world_places_spec.md`). Last releases:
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

## 0.0 COLD START — read this first (updated 2026-11-28)

**IF YOU ARE STARTING FRESH, READ IN THIS ORDER:**

1. **§0.0.D below** — the handoff: **v0.20.0's World Places work** (and its spec,
   `directives/world_places_spec.md`), the open items, and the rulings that still bind
   (v0.19.0.2's field version 3, v0.19.0/v0.19.0.1, v0.18.3, v0.18.2 and Sean's T5 rulings).
   Then **§0.0.A's "The terrain field version"** and **"Pins"** — places sit on the terrain
   and beside the pins.
2. **§0.0.C / `directives/system_sheet_spec.md`** — before touching the System Sheet or the
   exporters' system images.
3. **§0.0.B** — the design rulings and traps behind the sheet that still bind.
4. **§0.0.A / `directives/terrain_spec.md`** before touching anything that draws a world.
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
   frozen for good.** Read §0.0.A's "The terrain field version" before editing anything under
   `js/terrain_*` or `js/planet_renderer.js`, and run `utilities/verify_field_v1.html`
   afterwards. (Changing a renderer INPUT — as the CT temperature ruling did — changes what a
   world looks like without touching the field. It needs Sean's ruling, not a version bump.)
2. **Route *forcing* was designed in full and then dropped** (2026-08-19 → 08-27). Older
   parts of this document and of `route_partial_spec.md` still carry its reasoning. §0.0.2
   says plainly what was built instead. Do not resurrect forcing without asking Sean.
3. **Git is Sean's — never touch it, not even to read.** He stages and commits everything
   himself. **Do not record commit hashes or the commit position in this document.** If you
   need to know what is committed, ask him.

### 0.0.D HANDOFF — v0.20.0 in progress (updated 2026-11-28). START HERE.

**v0.20.0 is open** (2026-11-28: `APP_VERSION` set, splash banner "New: Place Starports on
Regional Maps", changelog/README entry "In Progress", 4 World Places items written 2026-11-28). **Its subject is World
Places release 1** (see the entry just below). Everything under "Rulings" in this section is
**decided; do not re-derive or re-litigate it.** Sean commits by hand — ask him what is
committed.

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
  * `node utilities/field_export_check.js` (16 checks, ~8 min; step 8)
  * `utilities/lake_calibration.html` with no parameter and with `?fv=3`
  * `utilities/verify_field_v1.html`
* **Waiting on Sean:**
  * **(b)** Is there a genuine pre-v0.18 save? Step 8 went ahead without one (Sean said to
    proceed): it uses full-size `solo_6.json` with its `terrainFieldVersion` key removed, plus
    the cut-down no-key fixture. `solo_6.json` itself is a v0.18.3 save (step 2); CLAUDE.md
    rule 6 now says so and names `solo_6_2026_05_31.json` as the v0.13.3 save (2026-11-29).
* **Noticed, not a v3 item:** worlds with hydrographics under 0.5 still get 5% ocean, because
  `sheetSetup` floors sea level at 0.05. It is the same on v2 and v3. Raise it only if Sean asks.
* **For step 5:** a world with hydrographics A (Socorro, Alibunar A-II in the baseline) has **no
  derived sites at all**, so "frozen worlds still get five" applies only to worlds with dry land.

#### v0.20.0 — WORLD PLACES RELEASE 1 (designed with Sean 2026-11-28; WP1–WP6 built and verified 2026-11-28)

Many named, categorised point places per world (Starport, City, Ruin, Peak, custom categories
and more), saved in the `.json` and read by SS6 Navigator. **All of it lives in
`directives/world_places_spec.md`**: the decisions (§3, §10, §11.4, settled, so don't reopen
them), the data shape (§4) and the work-package plan WP1–WP10 (§11). Places are **separate**
from today's pins, which stay as the 5 saved regional-map views (§0.0.A "Pins"). When items
ship, the changelog entry gets one sentence per item (the banner says "Place Starports", but
release 1 covers every point category in spec §5).

* **WP1 DONE (2026-11-28): `js/world_places.js`** (`window.WorldPlaces`), loaded right after
  `terrain_pins.js`. No UI yet, so nothing for the changelog. API, all keyed by
  `(hexId, body name)` through `TerrainPins.bodyNameOf()`:
  `list`, `get(hexId, body, id)` (ids are only unique within a body, so `get` takes the body
  too), `add` / `update` / `remove` (each returns `{ok, place, reason}`), `bodiesWithPlaces`,
  `unlinkView` (for when a view is cleared; the places stay), `categoryOf(key, custom?)` (core,
  then custom, then a generic fallback; never throws), `staleness(place, seed?, fv?)`, plus
  `CORE_CATEGORIES` / `GROUPS` / `CAPITAL_CATS`.
  Choices made while building it (engineering only, no game facts): ids use `Math.random`,
  never the seeded `rng`. `capital` is kept only on a `city` or `town`. Moving a place (new
  lat/lon) refreshes its seed and field version, so its stale flag clears. Unknown fields on a
  stored place are kept on update. Junk records are skipped by readers. An empty `places` is
  deleted from the hex state, so a hex whose places were all removed saves as if it never had
  any. Custom categories are read from `window.placeCategories`, which WP2 defines.
  Verified in the browser on a scratch hex: 36 checks pass, one check proven able to fail.
* **WP2 DONE (2026-11-28): the `placeCategories` save envelope.** It follows the
  `subsectorNames` pattern. `window.placeCategories` and `normalizePlaceCategories()` are in
  `core.js`. Absent, null or a non-array becomes `[]`. An entry is kept only if its key is a
  string starting `c_` that is not already taken, and the dropped ones are logged. The label
  defaults to the key, and unknown fields are kept. The list is wired into `io_manager.js`
  (the save envelope, Clear Canvas, `applyLoadedMapData`, and the post-load IndexedDB sync) and
  into `db_manager.js` (the autosave read, and a new `savePlaceCategories()`). The fresh bulk
  import (`resetCanvasForBulkImport` in `otu_importer.js`) resets it; the in-place neighbourhood
  import keeps it. The chunked writer and reader need no change, because Part 1 carries every
  map-level field of `stateObj`. **WP5's manager must call `dbManager.savePlaceCategories()`
  after each edit.**
  Check: **`node utilities/places_save_check.js`** (22 checks, server on 8765). It covers the
  single file, the forced chunked save, the autosave across a reload, a file without the list
  not inheriting the previous one, junk, Clear Canvas, and old saves (a v0.19.0.2 file with
  pins, `solo_6.json`, and the v0.13.3 file below). Both load paths were proven able to fail.
  The fresh-bulk-import reset is a one-line copy of the `subsectorNames` reset and was not run,
  because it needs a network import.
* **Found while testing WP2: `sectors/solo_6_2026_05_31.json` is a genuine v0.13.3 save**
  (its `version` field says so; no `subsectorNames`). That may answer item **(b)** above. It
  loads and takes places, but nobody has run the terrain field-version check on it yet.
* **WP3 DONE (2026-11-28): the regional map (`terrain_panel.js`).** A new **Places**
  section under Sites has these parts:
  * **Add place** stays on until it is clicked again. While it is on, a click on the plate
    opens the dialog instead of starting a drag.
  * **Show GM-only places** is off each time the panel opens and is never saved. While it is
    off, GM-only places are also left out of the list, and a note gives their count.
  * A category filter.
  * The list, with Go, ✎ (edit) and × (delete, with a confirm). A stale place is amber with
    ⚠, and its tooltip gives the reason.
  The dialog has category (core groups, then Custom; an unknown key is kept and labelled
  unknown), name, note, capital (city/town only), GM only and lat/lon, plus Delete when
  editing. Escape closes only the dialog.
  **Only a real lat/lon change re-anchors a place.** Renaming a stale place keeps its warning.
  The dialog re-reads the stored record when it opens.
  Markers (icon, capital ring, name) are drawn by the panel onto its own canvas after
  `paintResult()`. They are drawn from a clean copy of the sheet (`cleanSheet`), so a place
  edit redraws without re-rendering the terrain. They ride along during a drag
  (`paintPreview`). One `plateMapping()` serves both drawing and clicking. Nothing in
  `TerrainFrame` / `TerrainField` / `PlanetRenderer` was touched, so Download PNG has places
  and the exports have none.
  Check: **`node utilities/places_panel_check.js`** (29 checks, file://, real mouse clicks).
  It covers placement accuracy (within 0.02°), GM hiding on the canvas and in the list,
  **PNG = the canvas on screen**, stale on rename vs move, Escape, the filter, Go, drag,
  **globe + flat map + export sheet byte-identical with places present**, delete, and the
  toggle resetting on reopen. It was proven able to fail by switching off the GM filter.
  It found one real bug, now fixed: the edit dialog used the list row's stale copy of the
  place.
  Gates after WP3, all green: the v2 regional baseline is IDENTICAL, `field_sites_check`
  10/10, `field_export_check` 16/16 and `places_save_check` 22/22.
* **WP4 DONE (2026-11-28): the whole-world map (`terrain_panel.js` only).**
  * **Mini globe:** `drawGlobe()` now ends in a new `drawMini()`, which blits `globe` to
    `mini` and then draws each visible place as a dot in its category colour (ringed for a
    capital; no names at 1.8°/px). **Markers never touch `globe`**, which `compose()` bakes
    into the sheet. `placesChanged()` calls `drawMini()`.
  * **Locator:** markers drawn into `buildBase()` like the survey map's (icon, capital ring,
    name; a name that would run off the right edge goes on the left). The halo is always dark
    because the map under it is terrain. Hovering within 10 px of a place names it in the
    readout.
  * **Add place and Show GM-only places on the locator are the panel's own two controls,
    mirrored** (one state): turning either on in one view turns it on in the other. In Add
    place mode the heading reads "ADD A PLACE", a click opens the place dialog at that
    lat/lon, and **the locator stays open** so several rough places can go down in one visit.
    With Add place off, a click still moves the survey window and closes, as before.
    Placement is rough by design (about 33 km/px on the baseline world).
  * **Escape trap, fixed in place:** the dialog's and the locator's Escape handlers are both
    capturing listeners on `document`, so `stopPropagation()` in one cannot stop the other.
    A `placeDialogOpen` flag makes the locator ignore Escape while the dialog is up.
  * Wiring: `locatorSync` (set while the locator is open) is called by `setPlacing()` and
    `placesChanged()`.
  Check: **`node utilities/places_world_check.js`** (29 checks, file://, real mouse clicks):
  the mini opens the locator, the shared toggles, click accuracy (within 1.5 px of degrees),
  the locator staying open, markers on locator and mini, the hover readout, GM hiding on both,
  Escape (dialog first, then locator), the move click, **the sheet at the pin byte-identical
  with places on the world** (so the inset is marker-free) and the renderer hashes. Proven
  able to fail: with the Escape guard off and markers copied onto `globe`, the Escape check
  and the inset check both failed. Gates after WP4, all green: `places_panel_check` 29/29,
  the v2 regional baseline IDENTICAL, `field_sites_check` 10/10, `places_save_check` 22/22,
  `field_export_check` 16/16.
* **WP5 DONE (2026-11-28): the custom category manager.**
  * **Data (`world_places.js`):** `customCategories()`, `usageCount(key)` → `{places,
    worlds}` over every hex and body on the map (GM-only included), `addCategory`,
    `updateCategory(key, patch)`, `removeCategory(key)`, each returning `{ok, …, reason}`.
    Every edit goes through `normalizePlaceCategories()` and then
    `dbManager.savePlaceCategories()`; the `.json` picks it up at the next Save Map. No undo
    snapshot, as for places.
  * Choices made while building it (engineering only, no game facts): **the key is made once
    from the name and never changes**: `c_` plus a slug of the name, then `_2`, `_3` on a
    clash, or a random `c_xxxxxx` when the name has no letters. A rename therefore relabels
    its places and never orphans them. A name must not be empty and must not repeat a core or
    custom name, ignoring case (renaming to your own name in a new case is fine). The icon is
    free text up to 8 UTF-16 units, cut on a code-point boundary, with `◆` as the default. The
    colour is `#rrggbb` (`#rgb` is expanded), with `#c49a3a` as the default. **Delete is
    refused while places use the category**, with "used by N places on M worlds"; an unused
    one is deleted after a confirm.
  * **UI (`terrain_panel.js`):** a module-level `openCategoryManager(onChange)`. It is
    opened from a **Custom categories…** button under Add place, and from a **…** button
    beside Category in the place dialog. Opened from the dialog, a category made there is
    selected at once. The manager lists the categories (icon in colour, name, usage, ✎, ×)
    above a name / icon / colour form with 16 icon presets. `onChange` runs `placesChanged()`,
    so markers, the list, the mini globe and the locator follow a rename, re-icon or recolour.
  * **Escape trap, avoided:** the manager listens on **`window`** in the capture phase, which
    runs before the place dialog's and the locator's capturing listeners on `document`, so one
    Escape closes only the manager (or first cancels an edit in progress).
  Check: **`node utilities/places_categories_check.js`** (37 checks, server on 8765, real
  dialogs). It covers add, the three refusals, key slugs, Escape over the panel and over the
  dialog, a category made from the dialog being selected and used, rename keeping the key,
  markers redrawing, the delete refusal counting two places on two worlds, the API refusal,
  the confirmed delete, IndexedDB after every edit, the reload restoring the list, and the
  globe and flat map byte-identical. Proven able to fail: with the in-use guard off the
  refusal check failed, and with the listener on `document` the Escape-over-dialog check
  failed. Gates after WP5: `places_panel_check` 29/29, `places_world_check` 29/29,
  `places_save_check` 22/22, the v2 regional baseline IDENTICAL, `field_sites_check` 10/10,
  `field_export_check` 16/16.
* **Uncommitted as of 2026-11-28 (WP1–WP5 sessions; ask Sean, never check with git):**
  `js/world_places.js` (new), `hex_map.html` (its script tag), `js/core.js`,
  `js/io_manager.js`, `js/db_manager.js`, `js/otu_importer.js`, `js/terrain_panel.js`,
  `utilities/places_save_check.js` (new), `utilities/places_panel_check.js` (new),
  `utilities/places_world_check.js` (new), `utilities/places_categories_check.js` (new),
  `utilities/places_release_check.js` (new, WP6), `sectors/places_release1_sample.json` (new),
  this manifest and `directives/world_places_spec.md`, `changelog.md` and `README.md` (the
  v0.20.0 items, added 2026-11-28), and `directives/world_places_navigator_handoff.md` (new).
* **WP6 DONE (2026-11-28): release 1 verified in the running app. No app code changed.**
  Check: **`node utilities/places_release_check.js`** (40 checks, server on 8765, ~10 min,
  clock frozen). It covers:
  * **Both maps:** places added, edited (renamed and recategorised) and deleted on the
    regional map and the locator by real clicks.
  * **The render proof:** 30 renders (4 projections + hemispheres for 5 world types, plus each
    body's sheet) are byte-identical once a place is on each of those bodies.
  * **Exports:** HTML and Obsidian, each as Referee and as Players, for 1-A and 1-B, made
    before and after the places went on. All 6066 ZIP members are byte-identical, and no
    member name or text member holds any place name, an old name or the custom category's
    label.
  * **`HEX_VIEW_STATE_KEYS`:** `places` is not in it, and `stripHexViewState` keeps it.
  * **Round trips:** single file, autosave across a reload, the saved file in a fresh browser,
    and the chunked writer and reader. Each gives back exactly the places, pins and
    categories that were made.
  * **Old saves:** `solo_6.json` (v0.18.3) and `solo_6_2026_05_31.json` (v0.13.3) load,
    accept a place and keep it through a save and load.
  Proven able to fail: with `'places'` added to `HEX_VIEW_STATE_KEYS` for one run, the
  view-state check, the single-file save, the autosave and the fresh-browser load failed.
  `utilities/verify_field_v1.html` passes 30/30. **Gap:** the repo has no v0.18-era save
  *with pins* (neither solo_6 file has any), so pins-stay-views was proven only on
  `regional_v2_baseline.json` (v0.19.0.2). Load one once if Sean finds one.
  Harness trap: a chunked part holds `hexStates` as `[hexId, state]` pairs, not an object.
* **WP10's real save: `sectors/places_release1_sample.json`** (v0.20.0, 3.3 MB, made by
  `node utilities/places_release_check.js --keep sectors/places_release1_sample.json` on
  2026-11-28; it is the baseline map with every WP6 place on it, in the state the check
  verified). It holds 11 places on 6 bodies, all in MgT2E systems so Navigator reads them:
  `1-A-0105` Denjoy (mainworld) has Zarquon Downport (spaceport), Vexmoor Depot
  (naval_base, **GM-only**), Brindlemarch (city, **capital**), The Quiet Spire (custom),
  Farside Quillon (outpost) and Mount Thessaly-Varn (volcano). `1-A-0102` has Weber III and
  Weber, and `1-A-0103` has Rutland, Rutland A-III and the moon **Rutland A-IV-a**
  (GM-only). The places named "Ptarmigan Station A-E" use custom or mine. There is one custom
  category: `c_glimmerwyrd_monolith` "Glimmerwyrd Monolith", ◆, `#c49a3a`. Its pins are the
  baseline's 5 pinned hexes. Re-running with `--keep` rewrites the place ids (they are random).
* **WP11 DONE (2026-11-29): the master seed is saved in the map file** (spec §11.2 has the
  details). Top-level `masterSeed`, always written. **Ruling (Sean, 2026-11-29): a loaded
  file's seed replaces the browser's; a file without one keeps the browser's.** Clear Canvas
  and the OTU imports leave the seed alone. The sample was re-saved with `RegionalBaseline`.
  Check: **`node utilities/seed_save_check.js`** (21 checks). Changelog item 5 written.
* **Autosave reload race FIXED (2026-11-29, Sean approved).** `syncAllHexes()` cleared the hex
  store in one IndexedDB transaction and rewrote it in a second, so a reload or close between
  the two (every load runs it twice: at once and 2 s later, debounced) left the autosave empty,
  and the map came back with 0 hexes. The clear and the writes now share one transaction, so an
  interrupted sync keeps the previous autosave whole. Map-level fields were never affected (each
  is a single put). Changelog item 6 written.
  Check: **`node utilities/autosave_race_check.js`** (7 checks). It aborts the sync's
  transaction at its first write, which is what the browser does when the page goes away.
  Proven able to fail: on the old code both interruption checks left 0 hexes. The real-reload
  smoke check depends on timing and passed on both, but `seed_save_check`'s reload (no settling
  wait) hit the bug for real on the old code and passes now.
* **WP12 (2026-11-29, Sean approved): places on the World Map and the world image.** View-only
  markers on the globe image (both hemispheres) and the World Map's four projections
  (Sinusoidal, Mercator, Mollweide, Diamond). No adding there: the regional map and its
  locator stay the only places a place is made. **Ruling (Sean, 2026-11-29): the World Map's
  Download Map saves what is on screen, places included**, the second exception to spec §8
  after the regional PNG. Each panel gets its own **Show GM-only places** toggle, off each
  time it opens and never saved, so GM-only places reach the JPEG only when it is on.
  **Markers are drawn by `hex_editor.js` on top of the finished canvas, never inside
  `PlanetRenderer`**, which `export_core.renderWorldImage` shares, so the exports stay
  place-free by construction.
  **BUILT 2026-11-29.** `PlanetRenderer.projectPoint(proj, lat, lon, W, H)` (pure, draws
  nothing, touches no module state) is the forward form of each renderer's per-pixel inverse;
  it returns null where the image does not show a point. `hex_editor.js`
  `_worldPlacesLayer()` serves `openBodyImagePanel`, `openWorldImagePanel` and
  `openFlatMapPanel` (the World Map's image sits under its 46 px header strip). It keeps a
  clean copy of each render and redraws markers over it, and a `MutationObserver` on `<body>`
  redraws when anything on top closes, so places added on the regional map appear when it
  closes. Places are keyed `(hexId, worldData.name)`, the same as `TerrainPanel.open()`.
  Choices made while building it (engineering only, no game facts):
  * **Places a projection cannot show are left off and counted** in the note ("N places
    outside this projection"). The Diamond's polar lobes show only half of each polar zone, so
    3 of Denjoy's 6 sample places (at 70°S) are off it. Mercator stops at ±85.05°.
  * **Every icon is drawn; a name that would overlap one already drawn is left off**,
    capitals first. Places within a pixel of each other are common at 0.45°/px.
  * The halo is always dark (the image under a marker is terrain), as on the locator.
  Check: **`node utilities/places_worldmap_check.js`** (39 checks, file://, real clicks;
  `WP12_SHOTS=<dir>` saves screenshots). It covers an exact round trip through each
  renderer's inverse (<1e-6°), **deep sea on sea and high ground on land in the real image
  via `heightAt`** (≥97% on all 5 views), markers on the globe and every projection, the GM
  toggle by real clicks (an isolated GM-only probe, because the sample's sits under three
  other icons), Download Map = the canvas on screen with the toggle off and on, the redraw
  after the regional map closes, a GM-only moon by the body-row path, the v0.13.3 save, and
  renderer hashes identical with and without places. Proven able to fail: with the header
  offset and the GM filter switched off, 12 checks failed. Gates: `places_world_check` 29/29,
  `verify_field_v1.html` 30/30, `places_release_check` 40/40 (render proof and exports
  unchanged).
  **RTT mainworld name: FIXED 2026-11-29 by an exporter fallback (Sean chose it over renaming
  saved data, so no save changes and nothing to migrate).** `ExportCore._pinOwner(hexId,
  body)` returns the body's own name unless it has no pins there, it is the mainworld, and
  pins exist under the hex's map record name (`(mgt2eData || t5Data || rttData ||
  ctData).name`). Then it returns that name. `pinnedSitesFor` and `renderRegionalSheet` both
  use it, so **the exported sheet is rendered under the in-app name**: feature names are
  seeded from it, and the body name would have changed every label. Places are NOT changed:
  an RTT mainworld's places stay under the system name, and **Navigator will need the same
  fallback if it ever reads RTT.**
  Check: **`node utilities/rtt_pin_export_check.js`** (28 checks, file://, real HTML and
  Obsidian Referee exports with their defaults). It covers RTT mainworld, RTT lunar mainworld,
  an ordinary RTT body, and MgT2E/T5/CT controls, plus the sheet rendered under the in-app
  name. It picks bodies with air, because "Skip airless worlds" (on by default) drops an
  airless body's image and its sheets. Proven able to fail: with the fallback off, both RTT
  lookups failed. Gates after the fix: `field_export_check` 16/16, `places_release_check`
  40/40. The background as found: `openWorldImagePanel` names the world from `src.name`. For RTT that is the system
  name ("Bertelli") while the body is "Bertelli I": 15 of 15 generated RTT mainworlds differ,
  and T5, CT and MgT2E always agree. No edition gives the mainworld a body-row image button,
  so inside the app an RTT mainworld's pins and places are filed consistently, under the
  system name. **But the exporters look pins up by the body name** (`html_exporter.js:1086`,
  `obsidian_exporter.js:716`, via `ExportCore.pinnedSitesFor`), so **an RTT mainworld's
  pinned regional sheets never reach the HTML or Obsidian export**. Proven by a real HTML
  export: an MgT2E mainworld pin gave "Galilea - Galilea - Probe (0501).png"; the same pin on
  RTT 1-A-0101 gave no sheet. Places have the same split from spec §4's "keyed by body name",
  which matters only if Navigator ever reads RTT.
  Files (uncommitted; ask Sean): `js/planet_renderer.js`, `js/hex_editor.js`,
  `utilities/places_worldmap_check.js` (new), changelog/README item 7, spec §8, this manifest.
  The RTT fix: `js/export_core.js`, `utilities/rtt_pin_export_check.js` (new),
  changelog/README item 8.
* **magnus side of release 1 is complete (WP1-WP6).** Navigator WP7-WP10 (spec §11.3) are
  in `../ss6_navigator`. WP10 loads `sectors/places_release1_sample.json`.
  **Changelog/README items written 2026-11-28 (Sean asked):** four items under v0.20.0, still
  "In Progress". They cover World Places on the regional sheet, places on the whole world,
  custom categories, and GM-only places with no places in the exports. The two files hold
  identical copies.
* **Navigator WP7 DONE (2026-11-28): parse.** Paths are under `Assets/_Project/`.
  * **DTOs** `PlaceDto` / `PlaceCategoryDto` in `Scripts/Data/Parsing/SectorDtos.cs`, with
    every field nullable.
  * **The model**, in the new `Scripts/Data/Model/Place.cs`: `Place` holds the raw saved
    fields (`BodyName`, `Id`, `CategoryKey`, `Name`, `LatDeg`/`LonDeg`, `Note`, `Capital`,
    `GmOnly`, `ViewSlot`, `Seed`, `FieldVersion`, `CreatedAt`), and `PlaceCategory` holds
    `Key`, `Label`, `Icon` and `ColorHex`. WP8 adds the resolved style and replaces
    `Settlement`.
  * **`StarSystem.Places`** is keyed by body name. `PlacesOn(world)` and
    `StarSystem.PlaceKey()` use magnus's rule: the trimmed name, or `Unnamed`.
  * **`Sector`** gains `PlaceCategories`, `PlaceWarnings` and `PlaceCount`.
  * **`SectorParser.cs`** reads `hex["places"]` in `BuildSystem` and the top-level
    `placeCategories`.
  * **`SectorLoader`** logs the counts and up to 20 warnings.

  Reader rules (engineering choices, no game facts):
  * Only a record with no usable lat/lon, or one that is not an object or can't be read, is
    left out. Each one gets a warning and nothing throws.
  * An unknown or missing category is kept, and so is a missing name.
  * Latitude is clamped. Longitude is wrapped into (-180, 180] only when it is out of range.
  * `capital` is kept only on `city`/`town`.
  * Categories follow `normalizePlaceCategories()` (key `^c_\S{1,62}$`, no repeats, label
    falls back to the key, icon cut to 8 chars, colour to 32).
  * Places filed under a body that isn't in the system are kept, with a warning.
  * GM-only places are included. Filtering them is WP9's setting.

  Check: `Tests/EditMode/PlaceParserTests.cs` (11 tests). The full EditMode suite is 237/237
  (`unity command test run`), and the console is clean. The tests found one real bug, now
  fixed: the modular wrap moved -88.1 to -88.1000000000000227. Proven able to fail by
  switching off the capital rule. **The real save parses:** 11 places on 6 bodies, the
  2 GM-only places, the capital and the 1 category, with 0 warnings.
  **For WP10:** `SectorSchema.NewestTested` is still 0.19, so a v0.20 file logs the "newer than
  tested" warning. Raise it once WP10 passes.
* **Navigator WP8 DONE (2026-11-28): model.** Paths are under `Assets/_Project/Scripts/`.
  * **New `Data/Model/PlaceStyle.cs`:** `PlaceStyle` (`Key`, `Label`, `Icon`, `ColorHex` always
    `#rrggbb`, `R`/`G`/`B`, `Group`, `IsCore`/`IsCustom`/`IsUnknown`) and `PlaceStyles`: the 19
    core styles copied from magnus's `CORE_CATEGORIES`, `CapitalCategories`, and `Resolve(key,
    custom)`, which follows magnus's `categoryOf()`: core, then custom, then the generic marker
    (label "Place", `●`, `#cccccc`, the saved key kept). A custom entry with no icon or an unusable
    colour gets that fallback icon or colour; `#rgb` is expanded.
  * **`Place.Style`** (never null) and **`Place.DisplayName`** (the name, or the category label).
    The parser resolves styles **after the whole file is read**, because `placeCategories` may come
    after `hexStates`.
  * **`Settlement` and `SettlementKind` are gone.** `PopulationProfile` moved to its own file. The
    channels now carry `Place` (`PlanetViewChannel.Places` / `PlacesChanged` / `SetPlaces`,
    `SurfaceChannel.Nearby`). The landing list, surface labels, relief labels and markers use
    `DisplayName`. The arrival card shows the category label ("Capital city" for a capital), the
    note and the position. **It no longer shows a starport class, quality, profile or city
    population**, because a saved place carries none of them (spec §5).
  * **Interim until WP9:** `SettlementPlanner` still runs, now returning `Place`s in the core
    `starport`/`city` categories. The globe and surface markers still pick ring or dot and
    starport or city colour by `CategoryKey == "starport"`. WP9 deletes the planner, feeds saved
    places, and switches the markers to `Place.Style`. **For WP9:** check that the UI Toolkit font
    can draw every core glyph (`⚓ ⚔ ⚗ ⚒ ⌂ ◒` are the likeliest to be missing).
  Check: **`Tests/EditMode/PlaceStyleTests.cs`** (6 tests). They read magnus's `js/world_places.js`
  from the sibling checkout and require the same 19 keys in the same order with identical labels,
  icons, colours and groups. They also cover a custom category before and after `hexStates`, the
  fallbacks, an unknown key, and the real `sectors/places_release1_sample.json` (11 places, none
  unknown, The Quiet Spire resolving to Glimmerwyrd Monolith `◆` `#c49a3a`). Both file-reading
  tests skip themselves when there is no sibling checkout. Proven able to fail: with the late
  resolve switched off, 3 of the 6 failed. Full EditMode suite 243/243, console clean. The running
  app's landing list and arrival card were not exercised in Play mode; WP10 covers that.
  **Uncommitted in ss6_navigator (WP8 session; ask Sean):** new `Data/Model/PlaceStyle.cs`,
  `Data/Model/PopulationProfile.cs`, `Tests/EditMode/PlaceStyleTests.cs` (each with its `.meta`);
  deleted `Data/Model/Settlement.cs` and `.meta`; edited `Data/Model/Place.cs`,
  `Data/Parsing/SectorParser.cs`, `Generation/SettlementPlanner.cs`,
  `Data/Channels/PlanetViewChannel.cs`, `Data/Channels/SurfaceChannel.cs`,
  `Planet/PlanetViewController.cs`, `Surface/SurfaceViewController.cs`,
  `Surface/SurfaceLabelLayer.cs`, `UI/LandingPanelController.cs`, `UI/SurfacePanelController.cs`,
  `Tests/EditMode/SettlementPlannerTests.cs`. WP7's files may also still be uncommitted.
  **Next: WP9** (spec §11.3), done **in a Navigator session, not from magnus** (Sean,
  2026-11-28). Sean gives that session **`directives/world_places_navigator_handoff.md`**, which
  says what was built, what WP9 and WP10 must do, and the traps.

#### v0.19.0.2 — TERRAIN FIELD VERSION 3 (rulings, Sean, 2026-11-26) — ALL 10 STEPS DONE

**Where it came from.** Sean's Unity port, SS6 Navigator (`../ss6_navigator`), found generator
issues while porting the terrain. Its list is
`../ss6_navigator/Assets/_Project/Docs/GENERATOR_ISSUES.md` (checked against v0.19.0.1). On
2026-11-26 each issue was checked here against the code by reading it; what follows is confirmed.
Read §0.0.A's "The terrain field version" before starting.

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

**Next steps:**
1. [x] **Before changing any code, build a v2 baseline map in the current app** (Sean: "you will
   make one yourself"): Tectonic, several wet temperate worlds, a few pins. Save it; record its
   regional sheet hashes, site lists and globe hashes. **DONE 2026-11-26, before any v3 code:**
   * **Map:** `sectors/regional_v2_baseline.json`: made by the app itself (MgT2E bottom-up
     macro on subsectors 1-A and 1-B, **master seed `RegionalBaseline`**, field version 2), saved
     through the real Save button. 72 systems, 6 pins: Denjoy (mainworld, slots 0 and 3), Nyuzen
     (mainworld, slot 2), Josev VI (planet), Igdir B-I-a (moon), Alibunar A-II (ice). **Never
     regenerate it**: `--build` refuses to overwrite it.
   * **Hashes:** `utilities/regional_v2_baseline_hashes.json`, from
     **`utilities/regional_baseline.js`** (Playwright, `--disable-gpu`, ~4 min). It loads the
     map through the real Load input and records 36 bodies (all 20 wet temperate worlds with
     hydro 5+ at 270–305 K, plus two of each other world type): CDF, sea level, the five sites at
     full precision, the locator, the globe and mercator pixels, and sheets at sites 1–2 (elev,
     lake levels, flow, plate pixels, lake-cell count). It also records the exporter's PNG for all
     6 pinned sheets, with the clock frozen so the printed date can't move the hash. The panel's
     inputs are **captured from the real UI** (VIEW WORLD IMAGE or the mainworld image → Open
     Map), not rebuilt. Use `--compare <hashes>` (exit 1 on any difference), `--field-version N`
     for v3 runs, and `--only globes`.
   * **Already visible in the baseline:** Denjoy (288 K) has its first site at 70°S, which is
     their #5. Socorro and Alibunar A-II (hydro A) have **no sites at all** because the whole
     world is below sea level. Keep that in mind for the step-5 "frozen worlds still get five"
     check: it applies only to worlds that have dry land.
2. [x] Fix the `sync()` trap; prove a v2 file loads as 2 and a file with no key as 1.
   **DONE 2026-11-26.** `sync()` in `ui_menus.js` is now **display only**: it shows
   `window.terrainFieldVersion` and never writes it. Only the box's own `change` handler sets the
   version (`checked ? 1 : TERRAIN_MODEL_DEFAULT`). `io_manager.js` is unchanged (fallback still
   1). Proof: **`utilities/field_version_load.js`** (12 checks through the real Load input, with
   loads chained so a carried-over value would show) covers a new map → 2, the baseline → 2, no
   key → 1, v1 → 1, **v3 → 3**, toggling both ways, and the save writes the toggled value. With
   the old `sync()` switched back on, both v3 loads fail (→ 2). **Correction for step 8:**
   `sectors/solo_6.json` is **no longer a v0.13.3 save**: it was re-saved at v0.18.3 and carries
   `terrainFieldVersion: 2`, so it loads as 2, correctly. The no-key path is covered by a
   cut-down fixture instead. CLAUDE.md's rule 6 example still calls it v0.13.3. Ask Sean whether
   a genuine pre-v0.18 save exists for step 8.
3. [ ] Shared continent-height function; v3 uses the globe's seed. Prove: v2 regional output
   byte-identical to the baseline; on v3, `remapHeight(continentHeight(...), cdf)` equals the
   globe's height at sample points (Tutin 0°N 4°E → sea); globes identical on 2 and 3;
   `utilities/verify_field_v1.html` still passes (re-run with `--disable-gpu` before believing
   a FAIL).
   **DONE 2026-11-26.** As built:
   * **The one definition:** **`TerrainTectonics.continentHeight(plates, fbm, grid, wx, wy, wz,
     maskWeight, warpStrength, smoothSeed)`**. Both `planet_renderer._continentHeightV2` and
     `terrain_field.continentHeight` call it, each passing its own grid fBm (identical code; v1's
     frozen copy stays in `planet_renderer.js`) and the smooth-term seed.
   * **The seed:** `terrain_field.smoothSeedFor()` returns the old `warpSeed ^ 0x9e37` for v2 and
     `contSeed | 0` (the globe's `_v2Seed`) for v3. v3 throws if no seed is passed.
     `continentHeight` takes the seed as a new 10th argument, and **`TerrainField.baseHeight(ctx,
     wx, wy, wz)`** is now the only way callers read it: buildRegional, findSites, the locator, the
     CDF, `terrain_names.js` and `terrain_rivers.js`.
   * **`planet_renderer.js` *was* touched**, contrary to the note above, in two ways. Its v2 body
     now calls the shared function, and a read-only **`PlanetRenderer.heightAt(hexId, wx, wy, wz,
     cache)`** probe was added for the checks. It draws nothing, and every render resets the
     module state it sets.
   * **Their #3 was done here for `terrain_field.js` only:** its 6-octave `detail` is computed on
     the v1 path only. `planet_renderer.js` still computed it until step 7.
   * **The false "cannot drift apart" comment is gone.**
   * **Proofs:**
     * **v2:** `regional_baseline.js --compare` is IDENTICAL (every sheet, site, locator and all 6
       pinned export PNGs).
     * **v3 against the globe:** the new **`utilities/field_v3_check.js`** gives 9/9. Field equals
       globe **exactly** at 36 bodies × 500 points, sheet base height matches **9,240/9,240
       pixels exactly** at float32, and there is no land/sea disagreement. On v2 the same
       comparison finds 1,348 of 18,000 points land on one and sea on the other, with a worst gap
       of 0.72.
     * **Tutin** (solo_6.json, master seed `TravellerMagnus`, Continental 0.35) at 0°N 4°E: v2
       sheet 0.668 (land), globe 0.2098, v3 sheet **0.2098, sea**.
     * **Globes:** v3 is identical to the v2 baseline (`--field-version 3 --only globes`).
     * **v1:** `verify_field_v1.html` PASSES 30/30 (`--disable-gpu`).
   * **Fail-proofs:**
     * v3 on the old seed fails four v3 checks (1,348 land/sea disagreements).
     * v2 on the globe's seed fails three v2 checks, and the baseline compare reports 1,019
       differences.
4. [x] Lake re-levelling on v3; prove no lake stands above its rim; v2 unchanged.
   **DONE 2026-11-26, as ruling 5 (hold the shores).** As built in `_hydrology()`
   (`terrain_field.js`), gated by `opts.relevelLakes`, which `buildRegional` sets from
   `ctx.fieldVersion >= 3`:
   * **Shore floor:** before the incision loop, each non-lake neighbour of a lake gets that
     lake's surface as a floor (`shoreFloor`), and incision may not cut below it.
   * **Re-levelling pass** after the loop: each lake is lowered to the lowest rim cell (a sea
     cell counts at sea level), and a lake under 0.25 km² is dropped.

   Proofs:
   * **`utilities/field_lakes_check.js`** (new, 4/4) uses real 960×640 hydrology sheets at sites
     1–2 of every wet baseline body (46 sheets).
     * v2: 2,286 lakes on 42 sheets stand above their rim, the worst by 509 m.
     * **v3: 0.** Lake cover is 2.36% of land, against v2's 2.60% (the guard requires at least
       80%).
   * **`lake_calibration.html?fv=3`** (new optional parameter; with no parameter it still measures
     v2): hydrographics 7 = **2.04%**, PASS, and cover still falls monotonically. v2 is unchanged
     at 1.70%.
   * **v2:** the baseline compare is IDENTICAL. `field_v3_check.js` gives 9/9.
   * **Fail-proofs:**
     * Shore floor off: the cover guard FAILS (0.83%), and the calibration FAILS (0.20%).
     * Both fixes off: the rim check FAILS (2,322 lakes, 510 m).
5. [x] Site filters on v3; prove temperate worlds' first sites are not snow or ice and frozen
   worlds still get five; v2 unchanged.
   **DONE 2026-11-26, as rulings 3 and 3a.** As built:
   * **`findSites(ctx, seaLevel, count, [sampleN,] world)`** in `terrain_field.js`. `world` is
     `{ worldData, planetReliefM, localReliefM }` (it may stand in for `sampleN` as the 4th
     argument). The filter runs only when `ctx.fieldVersion >= 3` and `world` is given, so v1/v2
     never see it. `terrain_panel.js refreshSites()` passes the world. No exporter calls
     `findSites` (derived buttons are never exported).
   * **One measure, `siteExcess()`**, metres by which a candidate fails (passes at ≤ 0):
     **Infinity** poleward of `polarOverlay` `angleDeg − fadeDeg` for the surface type at that
     point (`worldTypeAtPoint`, so T5 Tz sides work); **−Infinity** for any surface but
     `standard` (only it is painted with snow); otherwise base height above sea + margin − snow
     line.
   * **The snow line has one definition:** `TerrainRender.snowLineEqM(worldData)` and
     `snowLineAt(snowEqM, latRad)`, lifted out of `shade()` with the same arithmetic. Both
     `shade()` and the filter call them.
   * **Margin = the full `localReliefM`** (`SITE_SNOW_MARGIN = 1.0`, an engineering choice).
     Inland the detail layer is purely additive (`elev = base + relief × (d + 0.5)`), so a
     window's peaks stand up to one local relief above the base. At margin 1.0, 0 of 68
     passing sites are over 5% snow; at 0.5, 14 of 80 are (worst 47%); at 0.75, 2 of 75.
   * **The shortfall (ruling 3a):** least excess first (spread as usual) when
     `snowLineEqM > 0`; today's spread ranking when it is 0 (255 K or colder).
   * **`TerrainField.siteFilter(ctx, seaLevel, world)`** returns the predicate (with
     `.snowEqM`) for checks; the app does not call it. `world.snowMarginFrac` overrides the
     margin for measurement only (`--margin`).

   Proofs:
   * **`utilities/field_sites_check.js`** (new, 10/10, ~5 min). It takes the five sites as the
     panel asks for them and renders every one on the 20 wet temperate baseline worlds through
     `TerrainFrame.renderSheet` at 720 px with hydrology. Each sheet's terrain key gives its
     snow + polar share. v3 filtered is compared with **v3 unfiltered**, not v2, because step 3
     moved the base field.
     * **Unfiltered:** 8 of 20 first sites are over 5% snow/ice.
     * **Filtered:** 68 passing sites, worst 0%; 13 worlds have five passing sites.
     * **Ruling 3a fill:** on 5 worlds short of passing sites the mean is 1% against 36%. The 4
       with bare ground but nothing passing (Igdir, Tannokayo, Athene, Mina VI) all move to less
       snow.
     * **Today's ranking kept** on the one world with no bare ground (Weber IX, 244 K), and on
       v2 passing the world changes nothing.
   * **v2:** the baseline compare is IDENTICAL. `field_v3_check.js` 9/9. `field_lakes_check.js`
     4/4 (v3 lake cover is now 2.55% of land because the sites moved; v2 is 2.60%).
     `field_version_load.js` 12/12. `lake_calibration.html` PASSES on v2 (1.70%) and `?fv=3`
     (2.04%). `verify_field_v1.html` PASSES 30/30 (`--disable-gpu`).
   * **Fail-proofs**, each on `field_sites_check.js`:
     * Snow filter off: 23 passing sites over 5% (worst 99%), so the check FAILS.
     * Polar filter off: 12 passing sites over 5% (worst 100%), FAILS.
     * Today's ranking everywhere: the per-world "moves to less snow" check FAILS. The first
       version of the check averaged over worlds and missed this, so the per-world check was
       added.
     * Least-snow everywhere: the "no bare ground keeps its sites" check FAILS.
6. [x] The checkbox, its note and toast; pins' field version.
   **DONE 2026-11-26.** As built:
   * **The box** `#input-corrected-regional` (row `#corrected-regional-row`, note
     `#corrected-regional-note`) sits in `hex_map.html` under Use Classic World Images. It is
     **hidden** (`display: none`) while Classic is ticked, and its note is ruling 2's draft,
     word for word.
   * **Its handler** in `ui_menus.js` (`syncCorrected` + `change`) sets 3 when ticked and 2 when
     unticked, with the toast *"Corrected regional terrain on/off — reopen a regional map to see
     it."* `sync()` (display only) calls `syncCorrected()`. No new saved field.
   * **`TERRAIN_MODEL_DEFAULT = 3`.** `io_manager.js`'s no-key fallback stays **1**.
   * **Classic remembers the map's Tectonic version** (an engineering choice).
     `lastTectonicVersion` is the last value ≥ 2 the box showed. Unticking Classic returns to
     it, so a v2 map is never silently upgraded to 3 by a Classic round trip. After a load,
     `io_manager` calls `syncTerrainModelControl({ loaded: true })`, which resets it to the
     file's version (or the default 3 for a Classic file). Without the reset, a v1 file opened
     after a v2 map would untick to 2.
   * **Pins** (`terrain_pins.js`): `setPin` records `fieldVersion` (the current
     `window.terrainFieldVersion`; new optional field). `mergeSites(..., currentSeed,
     currentFieldVersion)` returns `staleField` when the two differ. A pin with no recorded
     version is never flagged, so the baseline's 6 pins and every older save are unaffected.
     `terrain_panel.js` shows `staleSeed || staleField` as the one amber state (sidebar row and
     locator dot), and the tooltip names the cause or causes.
   * **Every `>= 2` gate admits 3** (checked): `planet_renderer.js`, `terrain_render.js
     fieldV()`, `terrain_panel.js`, `export_core.js` hydrology, `terrain_field.js`. The rivers
     cache key already includes `ctx.fieldVersion`. No `=== 2` anywhere.

   Proofs:
   * **`utilities/field_version_load.js`**, extended to 21 checks, all through the real Load
     input and Save button:
     * a new map is 3, with the box shown and ticked;
     * each fixture loads with the right box states (Classic ticked/unticked, Corrected
       hidden/unticked/ticked);
     * Classic hides the box, and a Classic round trip keeps 2 on a v2 map and 3 on a v3 map;
       a v1 file unticked gives 3;
     * Corrected toggles 3 ↔ 2 with its toasts;
     * pins record their version, are stale only on a mismatch, and are never stale with no
       version (12 baseline pin checks);
     * a save after ticking writes 3 and loads back as 3.
   * **Browser pane:** the box renders under Classic with the note, and real clicks on Classic
     hide and restore it.
   * **Fail-proofs:**
     * Classic untick to the default: the "v2 map goes back to 2" check FAILS.
     * Stale test off: the pin check FAILS.
     * Load reset off: the "v1 file gives 3" check FAILS. The first version of that check
       passed by coincidence, because the previous map was also on 3, so the test now loads a
       v2 map first.
7. [x] Their #3 (prove v1 and v2 byte-identical) and #4. **DONE 2026-11-26.**
   * **#3 was only half done by step 3.** `terrain_field.continentHeight` already skipped the
     v1 detail on v2/v3, but `planet_renderer._continentHeight` still computed the v1 warp and
     6-octave detail for every globe sample and threw it away. It now returns the shared v2/v3
     height first when there are plates and `TerrainTectonics` is loaded. v2 without plates
     still falls back to the v1 value, as before. `_fbm3D` is pure, so skipping it can't change
     output.
   * **#4:** the comment above `buildRegional` now describes the azimuthal equidistant window,
     not the old equirectangular one.
   * **Proofs:** `regional_baseline.js --compare` IDENTICAL (v2, all sheets, sites and 6 pinned
     PNGs), and IDENTICAL with `--field-version 3 --only globes`; `field_v3_check.js` 9/9;
     `verify_field_v1.html` 30/30; lake calibration v2 1.70%, v3 2.04%.
   * **Fail-proof:** adding `0.05 · wx` to the new early return makes `--only globes` FAIL
     (exit 1, every globe and mercator hash changes), so the compare does exercise it.
8. [x] Full checks: the baseline map unchanged; `sectors/solo_6.json` (v0.13.3) loads as v1; a
   new map is 3; toggle both ways; HTML export of pinned sheets on 2 and 3. Switch each fix off
   once and confirm its check fails.
   **DONE 2026-11-26 (session 3), on the final code.**
   * **Every check passes:**
     * `regional_baseline.js --compare` is IDENTICAL on v2, and IDENTICAL with
       `--field-version 3 --only globes`.
     * `field_v3_check.js` 9/9, `field_lakes_check.js` 4/4, `field_version_load.js` 21/21,
       `field_sites_check.js` 10/10.
     * `lake_calibration.html` PASSES on v2 (1.70%) and `?fv=3` (2.04%).
     * `verify_field_v1.html` PASSES 30/30 (`--disable-gpu`).
   * **New: `utilities/field_export_check.js`** (16/16, ~8 min). It tests the exporter by
     exporting: it loads the baseline through the real Load input and drives the real Export
     dialog (HTML Website, otherwise the dialog's own defaults, which it asserts: Referee,
     world images on, skip airless on, system sheet). It exports subsectors 1-A and 1-B,
     which hold the six pins, and reads the sheets out of the ZIP.
     * **v2 as loaded:** all six sheets are exported and shown on a page, and each is
       byte-identical to the pre-v3 baseline PNG.
     * **Corrected ticked (v3):** each sheet is exactly what `renderRegionalSheet` draws on
       v3, and all 6 of 6 differ from v2.
     * **Saved on v3 through the Save button and loaded back:** it loads as 3, and the export
       is byte-identical to the v3 one before saving.
     * **Unticked again:** the export is byte-identical to the baseline.
     * **Older save:** full-size `solo_6.json` with `terrainFieldVersion` removed loads as 1,
       with Classic ticked, Corrected hidden and no page errors. The cut-down no-key fixture in
       `field_version_load.js` also loads as 1. There is no genuine pre-v0.18 save; see (b).
     * **Harness trap:** the Save button also goes through `downloadBlob`, so the check's ZIP
       stub must restore the real one around a save. Without that, the save never downloads.
   * **Fail-proofs, each switched off with the Edit tool, run, and switched back on:**
     * **Exporter forced to v2** (`renderRegionalSheet`): `field_export_check.js` FAILS 14/16
       (0 of 6 sheets change on v3).
     * **v3 on the old seed** (`smoothSeedFor`): `field_v3_check.js` FAILS 5/9 (1,348
       land/sea disagreements; Tutin stays land).
     * **Shore floor off:** `field_lakes_check.js` FAILS the cover guard (0.75% of land), and
       `lake_calibration.html?fv=3` FAILS (0.20%).
     * **Shore floor and re-levelling both off:** the rim check FAILS (2,643 lakes, worst
       510 m).
     * **Site filters off** (`siteExcess` passes everything): `field_sites_check.js` FAILS 5/10
       (36 passing sites over 5% snow/ice, worst 100%).
     * **Old `sync()` restored** (writes the version from the box): `field_version_load.js`
       FAILS. Every v2 load comes up as 3.
     * **Pin staleness off:** its `field_version_load.js` check FAILS. It was run in the same
       pass as the `sync()` switch; each fails its own named check.
     * **Afterwards:** no switch is left in `js/` or `utilities/`, and every check was re-run
       green.
9. [x] Changelog + identical README copy; update §0.0.A's field-version section from "planned"
   to as-built. **DONE 2026-11-26.** Ruling 4's three items are items 1–3 of v0.19.0.2 in
   `changelog.md`, and `README.md` has an identical copy (diffed). The entry is still headed
   "In Progress"; dating it is part of the release. §0.0.A's "The terrain field version" now
   describes v3 as built: the default of 3, `sync()` being display only, the box, Classic's
   memory, pins, and the guards.
10. [x] Tell Sean that SS6 Navigator can now delete `PATCHES` from its
    `Tools/regional_reference.js` and re-run it (its port already behaves like v3). That repo is
    his to change. **Told 2026-11-26.** Nothing was changed in that repo.
11. [x] **Terrain Model radios (Sean, 2026-11-27).** The **Use Classic World Images** box was
    confusing: its note described the model IN USE, so an unticked box sat above "Tectonic: ..."
    and read as "tick this to get Tectonic". Sean chose a radio pair. **DONE 2026-11-27.**
    As built:
    * `hex_map.html`: a `role="radiogroup"` row headed **Terrain Model**. **Tectonic** first
      (`#input-tectonic-world-images`), then the **Corrected regional terrain** row indented
      under it (same ids; still hidden on Classic, so ruling 2 holds), then **Classic**, which
      **keeps the old id `#input-classic-world-images`**, so `.checked` still means Classic to
      every harness. Each radio has its own FIXED description; `#terrain-model-note` is now the
      static group line "Applies to every world image on this map, in every sector."
      `describe()` is gone.
    * `ui_menus.js`: `sync()` sets both radios; both radios share `onModelChange` (a radio
      fires `change` only on the one selected). The version is read from the Classic radio alone
      (`1 : lastTectonicVersion`, unchanged). The toast now names the model and fires only when
      the model actually changes. No saved field changed.
    * `io_manager.js`: the load path no longer touches the box itself; it just calls
      `syncTerrainModelControl({ loaded: true })`.
    * `field_version_load.js` (now 22 checks): its `toggle()` turns "untick Classic" into
      "choose Tectonic"; it checks both radios on every load, both toasts, and that re-choosing
      the current model does nothing. **Proved it can fail:** with the line selecting the
      Tectonic radio off, 5 load checks FAIL (neither radio selected); restored, 22/22 PASS. Screenshots of both modes looked right.
    * Changelog item 4 + identical README copy; `faq.md` (3 places) and `terrain_spec.md`
      reworded. The Climate Codes box was left where it is (it already greys out on Classic).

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
   Close/Far letter, Sa (+Lk when Close) and keeps them through a second Save; ☆MW on an
   existing moon keeps its place; a new T5 system's size-0 planets have no moons. Exports: CT /
   T5 / RTT planets show hex grids in Diamond/Sinusoidal. Right-click → WORLD DETAILS opens the
   Ctrl+click panel. Subsector names: long names shrink then ellipsis; White Background Mode.
3. [ ] **World images ignore tidal lock outside T5** (deferred by Sean 2026-11-02). T5 Tz worlds
   got split hemispheres in v0.18.2 behind Use Climate Codes; `TIDAL_LOCK.MAP` is drawn by
   nothing else. It changes a renderer input, so §0.0.A applies and it needs his ruling first.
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
change: `sectors/solo_6.json` (v0.13.3), `.tmp/*.json` (v0.18.1),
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
  for this reason. See §0.0.A decision 4.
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

> **THE CONTRACT NOW LIVES IN `directives/terrain_spec.md` (written 2026-09-21). READ THAT
> FIRST.** It states the shipped system as rules — the field-version contract and the v1
> freeze, the `sheetSetup`/`renderSheet` pipeline, the pin storage shape, the duplicated-
> definition register, the standing gates and the procedure for changing terrain code. Every
> line number in it was verified against the code the day it was written. What remains below
> is the same material in its original session-log form; where the two ever disagree, the
> spec is the authority.

Regional surface maps shipped in v0.18.0 on 2026-09-20: zoom into a patch of a world's surface
and render it as a survey sheet. **What follows is not an account of that release — it is the
set of constraints it left behind.** Every item here either forbids a change, names a contract
two callers share, or records a decision that will otherwise be re-made wrongly. The narrative
of what was fixed on which day was removed on 2026-09-21; `changelog.md` and the code comments
hold it.

**If you change anything under `js/terrain_*` or `js/planet_renderer.js`, read the terrain field
version rules below FIRST, and run `utilities/verify_field_v1.html` after.**

#### What it is

Sean supplied three AI-generated reference images (a three-tier zoom of an icy world:
whole-planet, ~150 km regional, ~20 km site). The target agreed was "same family, different
technique" — procedural shaded relief, not photoreal. Scoping decisions Sean made, all of
which still stand:

* **No buildings, roads, ports or anything manmade.** Landscape and physical feature names
  only. The site tier is a separate, later job.
* **Regional tier first** (~100-150 km), not whole-world, not site.
* **Terrain is art, not rules.** Sean confirmed under the Zero-Assumption Policy that no
  Traveller table covers surface topography. It is invented procedurally, constrained only
  by UWP facts (size / atmosphere / hydrographics / temperature).
* **Five site slots per body**, derived from the seed and individually pinnable.

#### Files

**New, all additive:**

| File | Role |
|---|---|
| `js/terrain_field.js` | Heightfield: base field, detail cascade, hydraulic erosion, **hydrology** (fill / route / accumulate / incise), site finding, the shared projector |
| `js/terrain_render.js` | Normals, cast shadows, ambient occlusion, material classification, polar caps, shading |
| `js/terrain_names.js` | Feature detection and the seeded name generator |
| `js/terrain_pins.js` | Site slots and pinning; persists onto the hex state |
| `js/terrain_frame.js` | Cartographic frame — graticule, scale bar, compass, terrain key, globe inset, footer |
| `js/terrain_rivers.js` | Global drainage network, channel tracing, composited river drawing |
| `js/terrain_tectonics.js` | Plate field for terrain **version 2** (shared by both map tiers) |
| `js/terrain_panel.js` | The whole in-app UI, so the hook into shipped code stays one button |
| `utilities/test_regional_terrain.html` | Standalone harness — open directly, no server |
| `utilities/verify_field_v1.html` + `utilities/verify_field_v1_baseline.js` | **Standing gate for terrain field version 1** — open directly, no server |
| `utilities/lake_calibration.html` | **Standing gate for the lake model** (new 2026-09-16) — open directly, no server |

**Shipped files touched (deliberately minimal):**

* `hex_map.html` — script tags only
* `js/hex_editor.js` — ~20 lines: one "Regional Maps ->" button on the flat-map panel,
  guarded by `if (window.TerrainPanel)`
* `js/io_manager.js` — save/load `terrainFieldVersion`
* `js/planet_renderer.js` — the terrain-field-version branch and its v2 implementation
* `js/ui_menus.js` — the **Terrain Model** radios (Tectonic / Classic) and `TERRAIN_MODEL_DEFAULT`
* `js/export_core.js` — `pinnedSitesFor`, `canRenderSheet`, `renderRegionalSheet`, `sheetLabel`
  (decision 4, 2026-09-14) — the one definition both exporters call
* `js/html_exporter.js` — the `worldSheets` map and the sheet block in a world's page
* `js/obsidian_exporter.js` — the sheet files and the `## Regional Surveys` embed
  (**and the missing-parameter crash fixed 2026-09-17 — see below**)

#### The terrain field version — READ BEFORE TOUCHING THE FIELD

World images are **never stored**; they are recomputed from the seed on every view. So any
change to the field function silently redraws every world in every existing sector the
moment a user upgrades — same UWP, same name, different planet.

`terrainFieldVersion` exists to make that opt-in. It lives in the save envelope's `settings`
(per sector, correctly), **absent means 1**, and there is deliberately **no localStorage
mirror** — the model is a property of the sector, not a user preference, so a stale browser
value must never outvote a loaded file.

* **Version 1** is the shipped terrain and **MUST NEVER CHANGE.**
* **Version 2** is plate tectonics, and was what a new sector started on from v0.18.0 to
  v0.19.0.1. Its regional output, as well as its globes, **MUST NEVER CHANGE**, the same rule
  as version 1. Settings -> World Image Generation -> **Terrain Model -> Classic** drops a
  sector back to version 1. (Through v0.18 development this was a Classic/Tectonic dropdown
  defaulting to Classic; it became a single tick-box defaulting to Tectonic before release, and
  a Tectonic/Classic radio pair in v0.19.0.2 — item 11 in §0.0.D.)
* **Version 3 (built v0.19.0.2, the rulings are in §0.0.D)** is what a **new sector starts
  on**. It is version 2 with three changes. The regional field is seeded like the globe:
  `TerrainField.smoothSeedFor()` returns `contSeed | 0` on 3 and the old `warpSeed ^ 0x9e37` on 2,
  and both files call the one `TerrainTectonics.continentHeight`. Lakes hold their shores: on
  3, `_hydrology()` gives each lake's neighbours a `shoreFloor`, so incision never cuts a rim
  below the lake's surface, then re-levels as a safety net. `findSites` drops candidates in the
  polar cap or above the snow line, using `siteExcess()` and ruling 3a's shortfall fill. Globes,
  flat maps, the System Sheet and the orrery are identical on 2 and 3.
  * **The control:** **Corrected regional terrain** (`#input-corrected-regional`, under Use
    Classic World Images, hidden while Classic is ticked). Ticked = 3, unticked = 2. It is the
    upgrade for a version-2 map and the rollback for a new one, and there is no new saved
    field.
  * **Classic remembers the map's Tectonic version** (`lastTectonicVersion` in `ui_menus.js`),
    so a Classic round trip never upgrades a v2 map.
  * **Pins** record `fieldVersion` (optional). A mismatch shows the amber stale state, and a pin
    with no version is never stale.
  * **The guards:** `utilities/regional_baseline.js --compare` (v2 byte-identical, from the
    committed `sectors/regional_v2_baseline.json`), `field_v3_check.js`, `field_lakes_check.js`,
    `field_sites_check.js`, `field_version_load.js`, `field_export_check.js` and
    `lake_calibration.html?fv=3`. §0.0.D lists the commands.

**Two defaults, deliberately different numbers.** The control defaults to the newest
model; the *load* fallback does not, and must not:

* `TERRAIN_MODEL_DEFAULT` in `js/ui_menus.js` is **3** -- the model a NEW sector starts on
  (2 from v0.18.0 to v0.19.0.1).
* **`syncTerrainModelControl()` is display only.** It must never write the version, because
  `io_manager.js` calls it straight after reading a file. Until v0.19.0.2 it set
  `checked ? 1 : TERRAIN_MODEL_DEFAULT`, which would have upgraded every v2 map on load once
  the default became 3. Only the boxes' own `change` handlers set the version.
* `s.terrainFieldVersion ?? 1` in `js/io_manager.js` is **1** and stays 1 -- a file with no
  key was written before the flag existed, so its worlds were drawn on the Classic field.

Raising that fallback to match the control would silently redraw every world in every sector
saved before v0.18, which is the precise outcome the version flag exists to prevent. Note that
`utilities/verify_field_v1.html` will **not** catch it: that harness pins
`window.terrainFieldVersion = 1` itself and never loads `ui_menus.js` or `io_manager.js`, so it
proves the v1 *field function* is unchanged, not that old files still *select* v1. The guard for
that is behavioural -- load a pre-v0.18 save and confirm the box comes up ticked.

**The standing guarantee:** the renders are byte-identical between today's default and the
committed `planet_renderer.js`. It started at 25 (5 world types x 4 projections + hemispheres)
and is **30 since 2026-09-14**, when the cold-dry world was added to the baseline. Any change to
the field must re-establish it. It is the reason the branch was built and proven inert *before*
anything went behind it.

**Before believing a FAIL, re-run with `--disable-gpu`.** 18 of the 30 hashes cover
antialiased VECTOR pixels — grid strokes and separators on the sinusoidal and diamond
projections, and the hemisphere labels' `fillText` — which GPU and software rasterisers draw
differently. On 2026-09-17 that produced a full 18-of-30 FAIL with the code completely innocent.
The 12 that never move are the pure `putImageData` renders, mercator and mollweide; **if those
two match on every world, the field and the palette are intact whatever the other rows say.**
See the trap of the same name below.

#### The regional map panel — the constraints, not the history

* **The survey window is FIXED** at `suggested().widthKm` (`VIEW_WIDTH_KM`), 120-220 km across
  every legal size code, so a sheet is always the regional tier.
* **Wheel zoom was removed deliberately** (Sean, 2026-09-13: slow, and doing almost nothing).
  Landform size is a property of the PLANET, not of the framing, so magnifying the window
  changed very little. **Do not re-add it.**
* **The field is world-anchored and must stay so.** It is what makes a dragged plate the same
  ground rather than a new landscape, and what keeps the regional map agreeing with the world
  image. `view.s` is retained at 1 rather than removed, so the drawImage path and
  `viewToWindow()` keep ONE scale-aware coordinate path instead of growing a second, subtly
  different one.
* `LANDFORM_KM` and `STEEPNESS` are per-world constants read once from `suggested()` and not
  exposed — a control could only ever contradict the world's own physics.
* **The control is "Rivers & lakes" and governs BOTH**, because both come out of the one
  hydrology pass. Keep label and behaviour in step.
* That box is **disabled, with the reason shown**, when hydrology cannot run — field version
  < 2, or hydrographics 0. `riversWhy` is read once at open, which is safe only because the
  panel is modal.
* A pin's stored `widthKm` is written but **ignored** on Go, so pre-2026-09-13 pins still load.

#### Pins — the storage contract

```
state.terrainPins = { "<body name>": { "0": {...}, "3": {...} } }
```

* **No serialisation code exists, and none is needed.** `io_manager.js` and `db_manager.js`
  both persist hex states *whole*, so a pin travels with a saved `.json`, rides the IndexedDB
  autosave and survives a browser change for free.
* **`terrainPins` must NEVER join `HEX_VIEW_STATE_KEYS`.** That list strips DERIVED view state
  at save time (§0.0.7); a pin is the opposite — a deliberate human choice — and stripping it
  would throw it away.
* **`bodyKey()` returns a compound object carrying a `toString()`** that yields the old flat
  form. The `toString` is **required, not cosmetic**: `utilities/test_regional_terrain.html`
  builds a redraw signature with `key + '#' + ...`, and an object would coerce to
  `"[object Object]"`, dropping the body and suppressing a redraw when switching bodies.
* **Body identity is the NAME.** `TerrainPins.bodyNameOf()` is the one definition — a nameless
  body files under `'Unnamed'`, and an exporter looking up `''` silently finds nothing.
* **Pinning takes no undo snapshot, deliberately.** `saveStateForUndo()` deep-clones every hex
  state, which core.js puts at hundreds of MB on a large canvas; pinning schedules its own
  `dbManager.saveHexes([hexId])` instead. An undo of a LATER action therefore drops the pin,
  which is how this app treats every edit that takes no snapshot.
* **`masterSeed` is not in the save envelope at all** (it lives in `localStorage` as
  `traveller_gen_seed`), so a file opened under a different seed shows different terrain and
  its pins point at ground that has changed. Accepted — changing the seed on a populated
  sector is already a regenerate-everything act. Reversible by storing the seed on the pin.
* `test_regional_terrain.html` falls back to localStorage because it loads the module without
  `core.js`, so there is no `hexStates`. **The app never takes that path.**

#### THE RULE THAT GOVERNS EVERY TERRAIN IMPROVEMENT

**Every improvement goes behind Tectonic (v2). Classic (v1) is frozen.** Seven separate
rulings landed on this shape independently, which makes Classic vs Tectonic a larger visual
jump than terrain shape alone. That is accepted and deliberate — it is the price of never
disturbing an existing sector.

Behind v2: vegetation, `cold_desert`, `remapHeight`'s interpolated form, and plate tectonics
itself.

* **Vegetation is a RAMP SWAP and nothing more.** `RAMP.standard_veg` colours exactly the
  generic-ground band (beach → lowland → upland → highland); snow, exposed mountain rock and
  every water material stay discrete and untouched, so a world does not change its seas when
  it grows plants. `planet_renderer`'s matching `isVegetated` stop set has **ocean stops
  identical** to the arid version.
* **`cold_desert` is `hydro === 0 && tempK < 223`.** The 223 K is **reused from the existing
  ice branch, not invented.**
* **A NEW WORLD TYPE NEEDS FOUR THINGS, NOT ONE:** a `MATERIALS` table, a `RAMP` + `RAMP_IDS`
  entry, a `classify()` branch, and **a `VOCAB` entry in `terrain_names.js`** — without the
  last it falls back to `standard` and a waterless world gets handed "Oceans" and "Great
  Plains". It may also need excluding from `polarOverlay`: below 223 K the frozen band puts
  the cap edge at 40°, so a cap counts the same ice twice and the sheet renders solid white
  with a key reading "Polar Ice Cap 100.0%". `ice` and `cold_desert` are both excluded for
  exactly this reason.
* **The climate predicates are DUPLICATED in `planet_renderer.js` and `terrain_render.js`,
  deliberately.** The two cannot import one another: `test_regional_terrain.html` loads
  terrain_render WITHOUT planet_renderer, and `verify_field_v1.html` loads planet_renderer
  WITHOUT terrain_render. Both copies carry a comment naming the other. **Keep them
  identical.**
* **The plate field must be invariant under ANY permutation of the ranking**, not merely one
  of them. `_boundaryDelta(I, J)` orders its pair internally so it is exactly symmetric;
  `sample()` sums over **unordered pairs** of the nearest plates weighted by the product of
  their softmin weights; the base is a softmin blend; and every plate's weight is **tapered to
  zero before the `NEAR` cut**, so the NEAR-th/(NEAR+1)-th swap cannot make a weight appear
  from nothing. Anchoring to nearest/second-nearest instead produces hard-edged polygonal
  wedges radiating from every triple junction. See the rank-ties trap.

#### The sheet pipeline — one definition, three callers

`TerrainFrame.sheetSetup(worldData, seed, masterSeed)` returns every per-world parameter;
`TerrainFrame.renderSheet(opts)` does field, hydrology, shading, rivers and labels. **The panel
and BOTH exporters call these same two functions**, which is what stops an exported sheet
disagreeing with the one the user saw. It was EXTRACTED from `terrain_panel.js` rather than
copied, because `remapHeight` and `isIce` had already drifted exactly that way.

* Sheets are generated INSIDE the exporters' existing `_show(oLV, 'e')` world-image gate.
  **This is load-bearing:** an image is opaque to `filterBlocks()`, so **not generating it is
  the only way to withhold it.**
* `renderRegionalSheet()` returns **null rather than throwing** when the terrain stack is
  absent, so an export degrades instead of failing.
* **Only PINNED sites are exported**, so the volume is bounded by deliberate human choice and
  costs nothing until a pin exists.
* **A sheet is ~1.0 MB** at 960 wide — so 30 pins is roughly 30 MB and 60 s. If that needs
  reducing, the levers are plate resolution first, then JPEG.

#### The lake model — NEW 2026-09-16, in `_hydrology()` in `js/terrain_field.js`

**A lake is read off the pit-fill.** Where the filled surface stands above the ground, the flood
had to raise that cell to give it an outlet — which is exactly the shape of a basin holding
standing water. Taking lakes from the fill is what lets one sit at 3,000 m; the planetary datum
can only ever put water below itself.

**Not every depression fills, and that is the whole difficulty.** Counting every closed basin
gives a DRY world MORE lakes than a wet one — measured, **119 at hydro 1 against 57 at hydro 9**
— because a dry world simply has more land above the datum. The Sahara has closed basins and no
lakes in them. The governing balance is evaporative: a lake persists while its catchment
delivers more than its own surface loses, i.e. `catchmentArea >= K * lakeArea`, where
`K = LAKE_K0 * 10 ^ ((7 - hydrographics) * LAKE_K_DECADE)`.

A basin that fails at its spill level is **not deleted** — the level is lowered until the smaller
surface balances, which is what a shrinking endorheic lake does. It vanishes only when even its
deepest cells cannot hold.

**Calibration: `LAKE_K0 = 75`, `LAKE_K_DECADE = 0.45`.** Fitted by measurement against **Earth,
which is hydrographics 7 — lakes cover about 2% of land**. Sean set that target after correctly
rejecting an earlier "2 bodies per sheet" figure, which was **a resolution artifact**: the 40-px
threshold behind it meant 7 km2 at one resolution and 0.77 km2 at another. **State lake targets
in km2, never in pixels.**

**Do not trust a lake figure written down here — run `utilities/lake_calibration.html`.**
The table that used to sit in this spot was measured on 2026-09-16 and had already drifted by
2026-09-21 (hydro 9 7.13% -> 8.07%, hydro 7 1.90% -> 1.70%) with the gate still passing. See
the Verification section.

**Three things had to follow from the lake mask, not one:**

* **No incision inside a lake**, or defect 1 reappears inside the new water.
* **Rivers are lake-aware.** `linesFromField` now reads a **per-cell water datum** — a lake is
  water at ITS OWN level, not the planetary one. A channel neither starts in a lake nor crosses
  one, and the outlet stream below a lake is traced as a channel in its own right.
* **Lake surfaces are shaded FLAT.** Normals, slope and micro-texture all describe the BED — the
  shape under the water rather than the shape of it. Cast shadows and AO are deliberately KEPT:
  a cliff does shade the water beside it, and basin walls do close the sky over it.

**The panel control is now "Rivers & lakes"** (`terrain_panel.js`). It governs both, because both
come out of the hydrology pass; the old label would have lied. **Keep the two in step.**

#### Water is shaded as water, not as its bed

All of this is in `shade()` in `js/terrain_render.js`.

* **`water`** is a mask of every pixel `classify()` paints as water, built from the SAME test
  the albedo pass uses — below the per-pixel datum, which is a lake's own surface where there
  is one and the planetary sea level otherwise. Sea and lake take the same path.
* **Only `ice`, `standard` and `exotic_wet` are considered** — the three types with a water
  branch. **A dry world can carry pixels below its datum with none of them wet**, and
  flat-shading those would drain the relief out of desert, cold desert and rock worlds.
* **`surfF`** is the same field with every water cell raised to its own surface, passed to
  `castShadows` and `computeAO` in place of the bed. That keeps the two facts belonging to the
  water — a cliff shades the water beside it, basin walls close the sky over it — while
  dropping the one belonging to the bed.
* Water pixels are lit flat: `ndl = Lz`, slope 0, sky term 1, micro-texture off. **Depth still
  shows, because depth is real** — through the hypsometric bands and the `em` albedo
  modulation, which TINT rather than light.

**Consequences to know before "fixing" any of it:** a window that is entirely open ocean is
now a nearly featureless blue plate, which is correct — open ocean has no surface features at
130 m/px. And lake-adjacent land shifts slightly, because a lake's surface can perch above
ground just outside its rim and neither sampler visits every cell. Both are ruled final in
§0.0.B.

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

#### Legacy saves omit fields that the engine now always writes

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

#### The two river-network paths

* **The LOCAL path is gone** (2026-09-21). `localNetwork` and `carve` were superseded by
  `linesFromField` and `_hydrology()`; `js/terrain_rivers.js` went 763 -> 543 lines.
* **THE GLOBAL PATH IS RETAINED DELIBERATELY — do not delete it as dead code.**
  `buildNetwork`, `networkFor` and `inflowFor` have no callers and stay anyway: it is the only
  whole-world drainage network in the codebase, and the flat world image draws no rivers at
  all yet. The module header carries the same note.
* **The "never cut below sea level" rule now exists in exactly TWO places** — `_hydrology()`
  and `buildNetwork`'s "sea drains nowhere". **Change one, change the other.**

#### "I'm not seeing any lakes" — measured, and the model is behaving

Asked on 2026-09-17 after the lake model shipped. Lakes ARE generated on every wet world; below
hydrographics 6 they are simply **very small**. Measured on four sheets per world at the panel's
own size (876 x 584, ~125 km across, ~143 m/px):

| Hydro | Lakes >= 0.25 km2 per sheet | Sheets with any | Lake % of land | Biggest lake |
|---|---|---|---|---|
| 9 | 95.3 | 4 of 4 | 10.25% | 447 km2 |
| 8 | 71.8 | 4 of 4 | 4.71% | 115 km2 |
| 7 | 40.5 | 4 of 4 | 1.33% | 24.9 km2 |
| 6 | 28.5 | 4 of 4 | 0.67% | 18.2 km2 |
| 5 | 20.8 | 4 of 4 | 0.29% | 6.4 km2 |
| 4 | 11.3 | 4 of 4 | 0.09% | 2.3 km2 |
| 3 | 3.8 | 4 of 4 | 0.03% | 1.1 km2 |
| 2 | 0 | 0 of 4 | 0% | — |
| 1 | 0 | 0 of 4 | 0% | — |

**At hydrographics 4 the biggest lake on a sheet is about 2.3 km2 — roughly an 11 x 11 pixel
blob.** It is there, and it is blue, and it is easy to look straight past. At hydrographics 2 and
below there are none at all, which is the evaporative balance doing exactly what it was
calibrated to do (`LAKE_K0 = 75`, `LAKE_K_DECADE = 0.45`, fitted to Earth at hydro 7 = ~2%).

**Before concluding the model is broken, check in this order:** the world's hydrographics digit;
that the Terrain Model is **Tectonic** (hydrology never runs at version 1); that **Rivers & lakes**
is ticked and not greyed out; and that you are looking at the **regional survey sheet** and not
the whole-world flat map — **the world image has no lakes at all, by design.**

#### Traps, all of them found the hard way

* **`remapHeight` diverges, and half of that is now PERMANENT.** `terrain_field.js`
  interpolates between CDF samples; `planet_renderer.js` returned the raw integer rank, which
  terraced the regional view. Decision 3 (built 2026-09-14) made planet_renderer adopt the
  interpolated form **under v2 only** — **v1 keeps the raw integer rank verbatim, forever**,
  because changing it would redraw every existing sector. So the two forms coexist by design.
  They agree to within 1/2048. **Do not "tidy" the v1 branch away.**
* **Float32 cannot hold a small fill increment.** Pit-filling raises a cell by an epsilon; at
  ~15,000 m elevation float32's step is ~0.001, so 1e-4 rounds to nothing and the fill makes
  ties instead of gradients. All hydrology uses Float64.
* **And the epsilon must then be tiny.** The fill raises each step away from an outlet, which
  is itself a radial gradient. At 1e-3 it accumulates into metres of false slope across a
  flat and channels draw as straight spokes.
* **Never route on two criteria.** Steepest-descent on one surface with a fallback on another
  creates cycles, which strand rivers mid-map. Drainage is acyclic by construction: a cell
  may only drain to one the flood reached earlier.
* **Lookup grids show their own cells.** `planet_renderer`'s 32-cell noise table has ~3 cells
  across a 130 km window on a large world, rendering as rectilinear blocks. Version 2's
  smooth term is table-free hash noise for this reason.
* **Ridged multifractal makes rings.** Its ridges follow the noise's contours, which are
  closed loops, so unwarped it produces circular ranges around circular basins. The detail
  cascade is domain-warped to break them.
* **Flat plate interiors terrace.** A large share of the sphere at one height collapses the
  CDF into a plateau, and a percentile remap with plateaus steps under hillshading.
* **Set input min/max BEFORE value.** A range input clamps `value` against the range in force
  at the time; assigning value first silently pinned a slider to 200 while its label read
  5200.
* **Seeded palettes exist.** Exotic wet worlds carry several seeded ocean/land pairings
  chosen by the `-oc` RNG draw. Anything drawing water must use
  `TerrainRender.waterColors()`, not a constant.
* **Body identity is the NAME.** Keys are `masterSeed | hexId | body name`, matching
  `PlanetRenderer.imageSeed()`. `orbitId` is not unique and list indexes differ per engine.
* **A guard that exists in a sibling function is not a guard.** The "sea drains nowhere" rule
  was present in `buildNetwork` and in `carve()` and absent from `_hydrology()`, which is the
  one the sheet actually runs. Three copies of a rule means two chances to be wrong. When a fix
  reads as "restore the guard", check every copy, and prefer one definition.
* **Land can be classified as water.** Any band measured against a LOCAL reference can go
  negative, and `classify()` reads negative as water. Decide land against water on an absolute
  fact (`aboveSeaM`), and let the relative measure choose a band only within one of them.
* **A pixel threshold is not a size.** "40 px" meant 7 km2 at one resolution and 0.77 km2 at
  another, and a target built on it was meaningless. Terrain targets go in km2.
* **Membership is not penetration.** Counting river vertices that land ON water read about 1%
  and looked like a bug; measuring their distance from the shore showed every one of them at
  exactly one cell — smoothing and rounding noise. Measure the distance, not the membership.
* **A STANDING GATE CAN FAIL FOR THE ENVIRONMENT.** `verify_field_v1.html` FAILED 18 of 30 on
  2026-09-17 — in three separate browser configurations — and the code was completely innocent.
  Launching with **`--disable-gpu` turns it green, 30/30.** The 18 that move are exactly the
  renders containing VECTOR rasterisation (the hex grid strokes and lobe/diamond separators on
  sinusoidal and diamond, and the `fillText` hemisphere labels); the 12 that never move are
  exactly the pure `putImageData` renders, mercator and mollweide. GPU and software rasterisers
  antialias lines and glyphs differently, and the hash covers those pixels. **Before believing a
  FAIL, re-run with `--disable-gpu`** — and note that the field itself is not what is being
  compared in those 18.
* **A MISSING PARAMETER IS INVISIBLE TO EVERY TEST THAT DOES NOT RUN THE WHOLE THING.**
  `_buildWorldFile` read `sheetFiles` while its signature stopped one argument short, and the
  Obsidian wiki export threw on the first world for three days. `node --check` passes — the
  syntax is fine. Unit assertions on `pinnedSitesFor` / `renderRegionalSheet` / `sheetLabel` pass
  — the pieces are fine. Only calling `startExport` fails. **Test an exporter by exporting:** stub
  `downloadBlob`, scan the bytes for `PK\x03\x04`, and read the member names and bodies out of
  the ZIP's local headers. And **watch it fail first** — re-break the fix and confirm the error
  matches the one reported, or you have only proved that today's code runs.
* **A geometric proof is only as good as the sampler.** "The rim is nearer and at least as high,
  therefore it always dominates" is true of the continuous surface and false of
  `computeAO`, which takes 6 samples along each of 8 directions, and of `castShadows`, which
  truncates a float march to integer cells. Both can step over a one-cell ridge. The proof held
  for the sea, where the fill never exceeds any land height, and failed for lakes for exactly
  this reason — **measured, after being argued the other way.**
* **STUBBING A MODULE'S EXPORT DOES NOT REACH A CONSUMER THAT CAPTURED IT AT LOAD TIME.**
  `obsidian_exporter.js` does `const _pinnedSitesFor = ExportCore.pinnedSitesFor` at module
  load, so replacing `window.ExportCore.pinnedSitesFor` later changes nothing the exporter ever
  calls. A negative control built that way **passes silently and proves nothing** — it reported
  "the test may not reach the code", which reads like a broken test rather than a broken
  control. **To prove an export change really fires, swap the PRE-CHANGE source file back in,
  re-run, and diff the file counts** — then restore and hash-check. Anything less is measuring
  your own stub.
* **AN EXPORTED NAME WITH NO LOCAL DEFINITION RESOLVES TO A GLOBAL.** `terrain_rivers.js`
  exported `draw` and defined no such function, so the IIFE's scope chain reached global scope
  and `TerrainRivers.draw` silently WAS `renderer.js`'s whole-map repaint. No error, no
  warning, and a caller would simply have got the wrong behaviour. Found only because the
  module threw a ReferenceError in a node harness, where `renderer.js` is not loaded. **Check
  every name in a module's return list against a definition in that module.**
* **Every source file in this repo is CRLF.** A scripted edit that reads with Python's
  universal newlines and writes back flattens the whole file to LF, which shows up as a
  diff against every line. Read and write bytes, or convert back before finishing.

#### Verification

Everything was verified **in a real browser with Playwright**, not by `node --check` — which
passed clean on every one of the bugs above. Most of that suite lived in the session
scratchpad and is gone, but the piece that matters was preserved:

**`utilities/verify_field_v1.html`** — open it directly, no server. It renders 30 images at
terrain field version 1 and compares them against hashes recorded on 2026-09-13 in
`utilities/verify_field_v1_baseline.js` (extended 2026-09-14 with the cold-dry world). **Run it
after ANY change to the terrain field.** A FAIL means version 1 has been disturbed and every
existing sector's world images will look different after an upgrade. It currently passes 30/30
— **in a software rasteriser. Re-run any FAIL with `--disable-gpu` before believing it**, and
check whether mercator and mollweide are among the failures; if they are not, the field is fine.

**THE RECORDED LAKE FIGURES HAVE MOVED, AND NOBODY KNOWS WHY YET (found 2026-09-21).** The
gate still PASSes, but its whole table differs from the one recorded on 2026-09-16 below:
hydro 9 **7.13% -> 8.07%**, hydro 7 **1.90% -> 1.70%**, hydro 5 **0.29% -> 0.27%**. The harness
is fully deterministic — fixed seed `'TravellerMagnus','1105-Demo'`, no RNG — so this is not
sampling noise, and it reproduced exactly on a second run. It is **not** the 2026-09-21
river-path deletion: that changed no code in `terrain_field.js` at all, proven by diffing every
non-comment line. The P4 verification of 2026-09-17 explicitly recorded 1.90% as unchanged, so
the shift happened **between 2026-09-17 and the release**. Two candidates, and they cannot be
told apart without git history, which is Sean's: either the field or hydrology moved slightly
during the v0.18.0 endgame, or the harness's own parameters changed (it now reports **5
windows**; the 2026-09-16 run did not record a window count). **Ask Sean before treating either
table as the baseline.** 1.70% is comfortably inside the 2.0 ± 0.6 band either way.

**`utilities/lake_calibration.html`** (new 2026-09-16) — the second standing gate. It measures
lake cover across hydrographics and FAILs if hydrographics 7 leaves the 2% ± 0.6 band that
Earth sets, or if cover stops falling monotonically as the world dries. **Run it after changing
`LAKE_K0`, `LAKE_K_DECADE`, the pit-fill or the flow accumulation.** It currently passes.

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
  fields** — see "Legacy saves omit fields" in §0.0.A before reading star or world fields off a
  loaded sector.
* **Not supported, by design:** switching an existing system's engine; moving a body to another
  star; CSV import.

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
