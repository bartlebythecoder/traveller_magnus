# WORLD PLACES — Feature Spec (named, categorised places on a world)

**Target version:** v0.20.0 (opened 2026-11-28)
**Status:** DESIGN AND PLAN COMPLETE for release 1. Decided with Sean 2026-11-28. WP1 to WP4
built 2026-11-28 (`js/world_places.js`, the `placeCategories` envelope, the regional map, the
whole-world locator and mini globe), and WP5 (the custom category manager) the same day;
manifest §0.0.D has the details. WP6 (verification, `utilities/places_release_check.js`)
passed 2026-11-28, so the magnus side of release 1 is complete. Navigator WP7 (parse) built
and tested 2026-11-28, and WP8 (model and styles) the same day (manifest §0.0.D); WP9 onward
not built.
> **SUPERSEDED IN PART (Sean, 2026-11-29): places replace pins.** The regional map rework in
> manifest §0.0.D replaces **D1** (places separate from views), the **§2 table's "View" column**
> and **§8** ("release 1 exports no places"): pins are retired and converted to places on
> load, every place gets a regional sheet in the exports (GM-only ones at GM level only), and
> `viewSlot` is dropped. Where this spec and that entry disagree, the manifest wins. Built
> 2026-11-29/30: the conversion on load, the panel, the exporters, the harnesses and dropping
> `viewSlot`; see "Built so far" at the top of that manifest entry.

**Related:** `js/terrain_pins.js` (saved regional-map views), `js/terrain_panel.js`,
`js/terrain_names.js` (derived feature names), `js/export_core.js`,
`directives/terrain_spec.md`, `directives/fog_of_war_field_tags.md`.
**Other project:** ss6_navigator: `Data/Parsing/SectorParser.cs`,
`Generation/SettlementPlanner.cs`, `UI/LandingPanelController.cs`,
`Surface/SurfaceLabelLayer.cs` (all under `Assets/_Project/Scripts/`).

---

## 1. Goal

A user can put any number of named places on a world, such as a starport, a city, a ruin or
a peak. Each place has a category, is saved in the map's `.json`, and is shown by
ss6_navigator when it opens the same file.

Today a world offers at most 5 pinned locations (`TerrainPins.MAX_PINS`), and each one is a
framed regional map rather than a place. That suits a map view but not a gazetteer.

---

## 2. The model

*(Replaced 2026-11-29: pins, the "View" column, are being retired in favour of places; see
the banner at the top.)*

**A place is not a view.** These are two separate things, saved separately:

| | View (exists today) | Place (new) |
|---|---|---|
| What it is | A framed regional map: centre plus `widthKm` | A named point of a given category |
| How many | At most 5 per body (render cost) | No hard cap |
| Stored in | `state.terrainPins[bodyName]` | `state.places[bodyName]` |
| Changes in this feature | None | All new |

A view may be opened *at* a place. A place never needs a view. Deleting a view leaves its
place alone, and deleting a place leaves its view as a view with no label.

---

## 3. Decisions taken (Sean, 2026-11-28)

| # | Decision | Consequence |
|---|---|---|
| D1 | ~~**Places are separate from views**~~ **Replaced 2026-11-29: places replace pins** (manifest §0.0.D) | `terrainPins` is untouched; old saves load as before (§7) |
| D2 | **ss6_navigator is read-only** | traveller_magnus is the only author, so it never has to accept records it didn't create |
| D3 | **Points first** | Release 1 stores a lat/lon only. Lines (river, road, range) and areas (ocean, lake, continent) come later (§9) |
| D4 | **Fixed core list plus custom categories** | Both apps know the core list. Custom categories are saved in the map file so Navigator can draw them |
| D5 | **Manual only** | magnus never creates or suggests places, so there are no rules questions about auto-placed starports or cities |
| D6 | **Saved places replace all in Navigator** | Navigator shows only places saved by magnus. Its invented starports and cities are placeholders and will be deleted (§6) |

---

## 4. Data shape

On the hex state, keyed by body **name** (the same rule as pins and image seeds: `orbitId`
is not unique and list indexes differ between engines). Use `TerrainPins.bodyNameOf()` so a
nameless body files under `Unnamed`, the same as its pins.

```
state.places = {
  "<body name>": [
    {
      id:           "p7f3a2",          // stable within the body; never reused
      cat:          "starport",        // a core key, or a custom key (§5)
      name:         "Kessa Highport",  // up to 60 chars
      lat:          12.4,              // degrees, 4 decimals, as pins
      lon:          -88.1,
      note:         "",                // optional free text
      gmOnly:       false,             // optional; see §8 (open)
      // viewSlot (a link to a pin slot) was DROPPED in v0.20.0 (rework ruling 6):
      // never written; a stored one is an unknown field, kept on update.
      seed:         "...",             // as pins: the master seed it was placed under
      fieldVersion: 3,                 // as pins: the terrain field version
      createdAt:    "2026-11-28"
    }
  ]
}
```

A custom category list is a map-level field in the save envelope (working name
`placeCategories`), so every world on the map shares it:

```
placeCategories: [ { key: "c_monolith", label: "Ancient Monolith", icon: "◆", color: "#c49a3a" } ]
```

Rules:
- **Every field is optional to a reader.** A place with an unknown `cat`, or one missing
  `name`, still loads. It is drawn as a generic marker labelled with whatever it has.
- **`places` must never join `HEX_VIEW_STATE_KEYS`** (`core.js`), for the same reason as
  `terrainPins`: it is a deliberate human choice, not derived view state.
- **Stale ground is flagged, never hidden.** A place whose `seed` or `fieldVersion` differs
  from the current one gets the same warning `mergeSites()` gives a pin, because its lat/lon
  now sits on different terrain.
- **Saving needs no new code** in `io_manager.js` or `db_manager.js`, which persist hex
  states whole. A place edit schedules its own `dbManager.saveHexes([hexId])` and takes no
  undo snapshot, like a pin. Whether that trade still holds when places are edited often
  needs checking.
- Custom category keys start with `c_` so they can never collide with a future core key.

---

## 5. Categories (release 1, points only)

Core list **approved by Sean 2026-11-28**, including `capital` as a flag rather than a
category.

| Group | Keys |
|---|---|
| Settlement | `starport`, `spaceport`, `city`, `town`, `outpost` |
| Installation | `naval_base`, `scout_base`, `military_base`, `research_station`, `mine`, `ruin` |
| Natural | `peak`, `spring`, `waterfall`, `crater`, `volcano`, `cave` |
| Other | `landmark`, `poi` |

- `capital` is probably a flag on a city or town rather than a category of its own.
- The natural points stand in for later shapes: a `peak` may later belong to a mountain
  range, and a `spring` may start a river.
- A Starport place is just a named point. It does not read or change the UWP starport class.
  If it is ever tied to the UWP, that is a rules question for Sean.
- Core keys are fixed once released. A key can be added but never renamed or repurposed
  (CLAUDE.md rule 6).

---

## 6. ss6_navigator

**Reading.** `SectorParser.ReadHexStates` already loads each hex as a `JObject`, so `places`
is one more optional key on it. Navigator reads only hexes with an `mgtSystem` block, so
places on other editions' systems are invisible to Navigator until it reads those editions.

**What changes:**
1. Delete `SettlementPlanner` and its call in `PlanetViewController.cs`. Places come only
   from the save (D6).
2. Map saved places onto Navigator's model. `Settlement`/`SettlementKind` (Starport, City)
   is too narrow: it needs the category key, the custom-category label, icon and colour, and
   a fallback for an unknown category.
3. `SurfaceLabelLayer` draws every place; categories can be toggled.
4. **Landing sites.** `LandingPanelController` lists settlements as places to land. **Decided
   (Sean, 2026-11-28): on a world with no saved places, the player can land anywhere on the
   surface.** Saved places, where there are any, are offered as landing sites as well.

Navigator never writes `places` or `placeCategories` (D2).

---

## 7. Old saves

- A save without `places` has no places. Nothing else changes.
- A save without `placeCategories` has only the core categories. A place whose custom key is
  missing from the list still loads, as a generic marker.
- `terrainPins` is untouched, so every existing pin stays a view.
- Prove it by loading `sectors/solo_6.json` (v0.13.3) and a v0.18-era save with pins, then
  adding a place to each and saving.

---

## 8. Exports (not in release 1)

**Replaced in part (Sean, 2026-11-29):** every place now gets a regional sheet in the HTML
and Obsidian exports, drawn with its marker and every place inside it, and GM-only places
appear only at GM level (manifest §0.0.D, the rework). The questions below about places in
the pages, notes and system sheet are still open.

**Decided (Sean, 2026-11-28): release 1 exports no places.** The HTML export, the Obsidian
export and the system sheet are unchanged, so a GM-only place cannot leak. **One exception:**
the regional map's Download PNG includes places (§11.4). **A second exception (Sean,
2026-11-29, WP12):** the World Map's Download Map saves what is on screen, places included,
with GM-only places only while that panel's Show GM-only places toggle is on. Place exports get a
release of their own, and these questions wait for it:

- Do places appear in the HTML export, the Obsidian export (a note per place?) and the
  system sheet?
- `gmOnly` and fog of war: a hidden base must not leak. Hand-built output bypasses
  `filterBlocks`. Places drawn onto an image are invisible to it, and so are `data-*`
  attributes and YAML frontmatter, so each export path needs its own check.

---

## 9. Later releases

- **Naming derived features:** the user names a sea, range, upland or lowland found by
  `terrain_names.js`. Feature IDs move when the seed or field version changes, so the place
  needs the same stale flag and a way to re-attach.
- **Lines:** river, road, rail, mountain range, border (a list of lat/lon points).
  Snapping a river to the regional hydrology is an option.
- **Areas:** continent, ocean, sea, lake, desert, region (a centre and radius, or a polygon).
- **Terrain sanity check:** warn when a city lands in an ocean, or a lake on a peak.

---

## 10. Open questions

One at a time, in this order:
1. ~~Landing on a world with no places~~: decided, land anywhere (§6).
2. ~~Core category list~~: decided, approved as drafted (§5).
3. ~~Where places are made in magnus~~: decided (Sean, 2026-11-28), on both the regional
   map (precise) and the whole-world image or globe (quick, rough placement, refined later
   on a regional map).
4. ~~Exports and fog of war~~: decided, not in release 1 (§8).

All release-1 design questions are answered. Questions the build plan raised are in §11.4.

---

## 11. Work-package plan (release 1)

Drafted 2026-11-28 from a read of both codebases. Line numbers are as of that date.

### 11.1 Order

```
magnus:     WP1 data ─► WP2 save envelope ─► WP3 regional map ─► WP4 world map ─► WP5 categories ─► WP6 verify ─► WP11 seed in the file
Navigator:  WP7 parse ─► WP8 model ─► WP9 replace planner ─► WP10 verify
```

Navigator can start once WP1 fixes the shape, working from a hand-written fixture. WP10 needs
a real save from WP6: `sectors/places_release1_sample.json` (manifest §0.0.D lists what is in it).

### 11.2 traveller_magnus

**WP1: data module.** A new `js/world_places.js` (`window.WorldPlaces`), loaded after
`terrain_pins.js` in `hex_map.html`. `terrain_pins.js` is about views, and folding places into
it would blur the D1 split, so this is a new file under rule 4.
- Core category table (§5): key, label, icon, colour, group.
- `list(hexId, body)`, `add`, `update`, `remove`, `get(id)`. Body name via
  `TerrainPins.bodyNameOf()`. A new `id` is a short random string, checked unique in the body.
- `categoryOf(key)`: core, then custom, then a generic fallback. Never throws.
- `staleness(place)`: the same seed and field-version test as `mergeSites()`.
- Persist with `dbManager.saveHexes([hexId])`, with no undo snapshot (as pins).
- **Places are never a renderer input.** Nothing in `TerrainField`, `TerrainFrame` or
  `PlanetRenderer` may read them, or every world image would change (manifest §0.0.A).

**WP2: save envelope (`placeCategories`).** Unlike `places`, this is map-level, so it needs
serialisation code. Copy the `subsectorNames` pattern exactly:
- `core.js:73`: a global plus a `normalizePlaceCategories()` (absent, null or junk becomes `[]`).
- `io_manager.js`: save (~149), reset (~445), load (~717).
- `db_manager.js`: load (~83), save (~403).
- `otu_importer.js:516`: reset on a fresh import.
- Imports that merge another file's hexes (neighbourhood, bulk) keep the current list. A merged
  place whose custom key isn't in it shows as a generic marker, which is the §4 rule anyway.

**WP3: regional map (`terrain_panel.js`).**
- An **Add place** toggle. While on, a click places a point instead of starting a drag (the
  `pointerdown` handler, ~796). Plate pixel to lat/lon via
  `TerrainField.projector(c.f).toLatLon` with the same mapping as `viewToWindow()` (~652).
- A dialog for category, name, note, capital (city or town only) and GM-only.
- Markers are **drawn by the panel**, via `projector.toScreen` (skip `front: false`). Never
  inside `TerrainFrame.renderSheet()`, which `export_core.js` shares, so the HTML, Obsidian
  and sheet exports stay place-free (§8) by construction.
- **Download PNG includes places** (§11.4, decided). The button (~826) saves
  `canvas.toDataURL()`, so markers drawn onto that canvas after `paintResult()` land in the
  PNG for free. A separate overlay element would silently leave them out.
- A **Show GM-only places** toggle on the regional map, off by default (§11.4, decided). It
  applies to the screen, so the PNG matches what you see. It resets to off each time the panel
  opens, so a map handed to players is safe unless you've just turned it on. It is never saved.
  The same toggle applies on the whole-world map (WP4).
- A places list in the sidebar, next to the sites list (`refreshSites`, ~331): filter by
  category, Go (centre the view), Edit, Delete, and a stale-ground warning.

**WP4: whole-world map.** The full-world locator (`openLocator`, ~401) is the "globe". It gets
the same Add place toggle. Its click (~550) already yields lat/lon via `at()`. Draw markers on
the locator and the mini globe (`drawGlobe`, ~309).

**WP5: custom categories.** A small manager for name, icon and colour, with keys `c_…`
(§4). Deleting a category that places still use is refused, with a count, so nothing is
orphaned on purpose.

**WP6: verify in the running app (Playwright).**
- Add, edit and delete places on both maps. Save to `.json`, reload, and reopen from the
  IndexedDB autosave. Do the same with the chunked writer.
- Old saves: `sectors/solo_6.json` (v0.13.3) and a v0.18-era save with pins load, keep their
  pins as views, and accept a new place.
- `places` is not in `HEX_VIEW_STATE_KEYS`. Prove the check can fail by adding it for one run.
- **World images are unchanged** by adding places (the 25-render proof).
- **Export a map with places** (HTML, Obsidian, sheet) and search the output for every place
  name. Expect zero hits.

**WP11: save the master seed in the map file (added 2026-11-29, a follow-up for
ss6_navigator). DONE 2026-11-29.** Navigator draws each world's terrain from the master seed,
which was only a browser setting (`localStorage 'traveller_gen_seed'`), so it fell back to
`TravellerMagnus` and places saved under any other seed sat on the wrong ground.
- **The field:** `masterSeed`, a string at the **top level** of the save, next to
  `placeCategories` (not inside `settings`). Always written. In a chunked save it is in Part 1
  only, like every map-level field.
- **Decision (Sean, 2026-11-29): a loaded file's seed replaces the browser's seed.** A map then
  looks the same in any browser. A file with no `masterSeed` (every file before v0.20.0), or one
  that is empty or not a string, keeps the browser's seed, which is today's behaviour.
- **Code:** `applySavedMasterSeed(value)` in `core.js` applies a file's seed through
  `setRandomSeed()` and updates the Settings box. `setRandomSeed()` now also calls
  `dbManager.saveMasterSeed()`, so the autosave always holds the current seed.
  `io_manager.js`: written in the save envelope, applied in `applyLoadedMapData` and synced to
  IndexedDB after a load. `db_manager.js`: `saveMasterSeed()`, plus the autosave read.
- **No reset.** Unlike `subsectorNames`, Clear Canvas and the fresh bulk OTU import
  (`otu_importer.js`) leave the seed alone. It is the user's chosen setting, and a new map
  simply takes it. The neighbourhood import keeps it too. Undoing a load does not undo its seed,
  the same as the loaded file's settings.
- **The sample:** `sectors/places_release1_sample.json` was re-saved through the app's own Save
  Map with `masterSeed: "RegionalBaseline"`. Apart from the new field, its data is identical to
  the 2026-11-28 file.
- **Check: `node utilities/seed_save_check.js`** (21 checks, server on 8765): old saves keep the
  browser seed, a file's seed replaces it (global, Settings box, localStorage, IndexedDB), junk
  is ignored, the single file and chunked Part 1 carry it, the autosave restores it across a
  reload, and the sample opens in a fresh `TravellerMagnus` browser under `RegionalBaseline`
  with none of its 11 places stale. Proven able to fail: with both load calls switched off,
  10 of the 21 failed.
- **For Navigator:** read the top-level `masterSeed` and fall back to `TravellerMagnus` only
  when it is absent.

### 11.3 ss6_navigator

**WP7: parse.** In `Data/Parsing/SectorDtos.cs`, add `PlaceDto` and `PlaceCategoryDto`, every
field nullable. `SectorParser.cs` reads `hex["places"]` in `BuildSystem` (~170), keyed by world
name with magnus's `Unnamed` fallback, plus a top-level `placeCategories` case (~76). A bad
record is skipped with a warning, never a throw.

**WP8: model.** Replace `Settlement`/`SettlementKind` (Starport, City) with a `Place` that
carries the category key, the resolved label, icon and colour, plus capital and GM-only. Core
categories map to built-in styles, and anything else to a generic marker.

**WP9: replace the planner.**
- Delete `Generation/SettlementPlanner.cs` and its call (`Planet/PlanetViewController.cs`
  ~137-149).
- Feed saved places for **every body**, not just the mainworld.
- `GlobeView.SetSettlements` takes a starport bool today, so it changes to take a category
  style.
- `SurfaceViewController` (~292) nudges settlements off water onto dry ground. **Remove that
  for saved places:** each one is drawn exactly at its saved lat/lon (§11.4, decided).
- A **Show GM-only places** setting, off by default, filters places before any view sees
  them, so the globe, surface, labels and landing list can't disagree (§11.4, decided).
- **Land anywhere already works.** `LandingPanelController` takes typed lat/lon and globe
  clicks, and lists the generator's own landing sites. Saved places simply replace the
  settlement list. With none, the list is empty and the rest is unchanged.

**WP10: verify.** `unity status` and a console check after every edit (Navigator CLAUDE.md).
EditMode tests in `Navigator.Tests.EditMode` for the parser: a file with no places, one with
an unknown category, and a malformed record. Then load WP6's real save and check each place on
the globe, the surface and the landing list.

### 11.4 Questions raised by the plan

Ask one at a time:
1. ~~Navigator and water~~: decided (Sean, 2026-11-28). Navigator draws a saved place exactly
   where it was saved, even on water, and never nudges it. WP9 removes the nudge for places.
2. ~~GM-only places in Navigator~~: decided (Sean, 2026-11-28). A Navigator setting, off by
   default, controls whether GM-only places are shown. While it is off, they are hidden
   everywhere: globe, surface, labels and the landing list.
3. ~~Regional map Download PNG~~: decided (Sean, 2026-11-28). **The PNG includes places**,
   the one exception to §8. See WP3.
4. ~~GM-only places in the PNG~~: decided (Sean, 2026-11-28). A **Show GM-only places**
   toggle on the regional map, off by default, matching Navigator's setting. The PNG shows
   exactly what is on screen.

All questions raised by the plan are answered. Release 1 is ready to build, starting at WP1.
