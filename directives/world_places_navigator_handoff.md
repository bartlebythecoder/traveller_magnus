# World Places: handoff to SS6 Navigator (2026-11-28)

For the model working in `ss6_navigator`. Written from a traveller_magnus session. Every path
below is under `Assets/_Project/` unless it says otherwise.

**Background.** traveller_magnus v0.20.0 lets the user put named, categorised point places on a
world (World Places release 1). They are saved in the map `.json` as `hex.places[bodyName]` and a
top-level `placeCategories`. Navigator reads them and never writes them. The full design is in
traveller_magnus `directives/world_places_spec.md`: §4 has the data shape, §5 the categories, §6
the Navigator part and §11.3 the Navigator work packages WP7–WP10. Every decision in it is settled
with Sean, so don't reopen any of them.

---

## 1. Already done in Navigator (uncommitted; ask Sean what is committed)

### WP7: parse (an earlier session)
- `Scripts/Data/Parsing/SectorDtos.cs`: `PlaceDto` and `PlaceCategoryDto`.
- `Scripts/Data/Model/Place.cs`: `Place` (the raw saved fields) and `PlaceCategory`.
- `StarSystem.Places` and `PlacesOn(world)`; `Sector.PlaceCategories`, `PlaceWarnings` and
  `PlaceCount`.
- `SectorParser.cs` reads them. `SectorLoader` logs the counts.
- Tests: `Tests/EditMode/PlaceParserTests.cs` (11 tests).

### WP8: model (built from the magnus session, 2026-11-28)
- **New `Scripts/Data/Model/PlaceStyle.cs`:**
  - `PlaceStyle` holds `Key`, `Label`, `Icon`, `ColorHex` (always `#rrggbb`), `R`/`G`/`B`,
    `Group`, `IsCore`, `IsCustom` and `IsUnknown`.
  - `PlaceStyles` holds the 19 core styles, copied from magnus `js/world_places.js`
    `CORE_CATEGORIES`, plus `CapitalCategories` (city, town).
  - `PlaceStyles.Resolve(key, custom)` resolves a key the way magnus's `categoryOf()` does: core
    first, then the map's custom categories, then a generic marker (label "Place", `●`,
    `#cccccc`, with the saved key kept). A custom category with no icon or an unusable colour
    gets that fallback icon or colour. `#rgb` is expanded to `#rrggbb`.
- **`Place.Style`** (never null) and **`Place.DisplayName`** (the name, or the category label if
  the place has no name). `SectorParser` resolves styles after the whole file is read, because
  `placeCategories` may come after `hexStates`.
- **`Settlement` and `SettlementKind` are deleted** (`Settlement.cs` and its `.meta`).
  `PopulationProfile` now has its own file, `Scripts/Data/Model/PopulationProfile.cs`.
- **The consumers now use `Place`:**
  - `PlanetViewChannel.Places`, `PlacesChanged` and `SetPlaces`
  - `SurfaceChannel.Nearby`
  - `PlanetViewController`, `SurfaceViewController`, `SurfaceLabelLayer`,
    `LandingPanelController` and `SurfacePanelController`
- **The arrival card** (`SurfacePanelController.OnNearbyChanged`) now shows the category label
  ("Capital city" for a capital), the note and the position. It no longer shows a starport class,
  quality, profile or population, because a saved place has none of them. Spec §5 says a starport
  place does not read the UWP class.
- **Interim state:** `SettlementPlanner` still runs and returns `Place`s in the `starport` and
  `city` categories. The globe and surface markers still choose ring or dot, and starport or city
  colour, by `CategoryKey == "starport"`.
- **Tests:**
  - New `Tests/EditMode/PlaceStyleTests.cs` (6 tests). One reads
    `../traveller_magnus/js/world_places.js` and fails if Navigator's core table differs from
    magnus's in key, order, label, icon, colour or group. Another loads
    `../traveller_magnus/sectors/places_release1_sample.json` and checks that all 11 places
    resolve and none is unknown. Both skip themselves when the sibling checkout is missing.
  - `SettlementPlannerTests.cs` is updated for `Place`.
  - The full EditMode suite passed 243/243 and the console was clean. With the late style
    resolve switched off for one run, 3 of the 6 new tests failed, so they can catch a
    regression.
  - **Not done:** nothing was exercised in Play mode.

**Files WP8 touched:**
- New, each with its `.meta`: `Scripts/Data/Model/PlaceStyle.cs`,
  `Scripts/Data/Model/PopulationProfile.cs`, `Tests/EditMode/PlaceStyleTests.cs`
- Deleted: `Scripts/Data/Model/Settlement.cs` and its `.meta`
- Edited:
  - `Scripts/Data/Model/Place.cs`, `Scripts/Data/Parsing/SectorParser.cs`
  - `Scripts/Generation/SettlementPlanner.cs`
  - `Scripts/Data/Channels/PlanetViewChannel.cs`, `Scripts/Data/Channels/SurfaceChannel.cs`
  - `Scripts/Planet/PlanetViewController.cs`
  - `Scripts/Surface/SurfaceViewController.cs`, `Scripts/Surface/SurfaceLabelLayer.cs`
  - `Scripts/UI/LandingPanelController.cs`, `Scripts/UI/SurfacePanelController.cs`
  - `Tests/EditMode/SettlementPlannerTests.cs`

**Review WP8 first.** It was written from outside this project, so check it against Navigator's
own conventions before building on it.

---

## 2. Still to do in Navigator

### WP9: replace the planner (spec §11.3)
- Delete `Scripts/Generation/SettlementPlanner.cs`, its call in `PlanetViewController.cs`, and
  `SettlementPlannerTests.cs`. Places come only from the save (decision D6).
- Feed `StarSystem.PlacesOn(world)` for **every body**, not just the mainworld.
- `GlobeView.SetSettlements` takes `(latLon, bool starport)`. Change it to take the place's style
  (colour, icon, capital), and draw the surface markers from `Place.Style` too.
- **Remove the water nudge for saved places.** `SurfaceViewController` moves places off water
  with `NearestDry`. A saved place must be drawn exactly at its saved lat/lon, even on water
  (decided).
- **Add a Show GM-only places setting, off by default.** It filters places before any view sees
  them, so the globe, surface, labels and landing list always agree (decided).
- Land anywhere already works. With no saved places the landing list is simply empty.
- Check that the UI Toolkit font can draw every core glyph. `⚓ ⚔ ⚗ ⚒ ⌂ ◒` are the likeliest to
  be missing.

### WP10: verify (spec §11.3)
- Run `unity status` and a console check after every edit (Navigator's CLAUDE.md).
- Parser tests: a file with no places, one with an unknown category, and a malformed record.
  These are mostly covered already by `PlaceParserTests`.
- Load the real save, `../traveller_magnus/sectors/places_release1_sample.json`, and check each
  place on the globe, the surface and the landing list. It holds 11 places on 6 bodies:
  - `1-A-0105` Denjoy (the mainworld): Zarquon Downport (spaceport), Vexmoor Depot (naval_base,
    **GM-only**), Brindlemarch (city, **capital**), The Quiet Spire (custom), Farside Quillon
    (outpost) and Mount Thessaly-Varn (volcano).
  - `1-A-0102`: Weber III and Weber.
  - `1-A-0103`: Rutland, Rutland A-III and the moon **Rutland A-IV-a** (GM-only).
  - There is one custom category: `c_glimmerwyrd_monolith`, "Glimmerwyrd Monolith", `◆`,
    `#c49a3a`.
- When WP10 passes, raise `SectorSchema.NewestTested` from 0.19 to 0.20.

---

## 3. Traps
- **Mixed line endings.** Navigator has both CRLF and LF files, and `sed -i` stripped the CRs
  from a CRLF file in this session. Check each file before editing, and keep its line endings.
- **`unity test` refuses a project that is open in the Editor.** Use `unity recompile` and then
  `unity command test run --filter <name> --caller plugin --skill unity-cli`.
- **Body keys use the trimmed name, or `Unnamed`** (`StarSystem.PlaceKey`). Never use the orbit
  id, which is not unique.
