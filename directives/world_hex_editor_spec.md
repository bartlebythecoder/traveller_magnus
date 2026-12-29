# WORLD HEX EDITOR — Feature Spec (T5-Style World Image Editing)

**Status:** PHASE 1 COMPLETE (WH1–WH6 built & verified 2026-12-14). PHASE 2 (regional maps) BUILT 2026-12-28, see §7.1. Phase 3 (Navigator C# port) future.
**Scope (Phase 1):** World-view editing only (realistic world image → T5 icosahedral hex grid → edit symbols → updated world image across all world-scale surfaces & exports). Regional map integration is Phase 2 (after Phase 1 proves itself); standalone `T5 Hex` map projection/export is a follow-up; Navigator C# port is a separate Navigator session.
**Related:** `directives/project_manifest.md` §0.0.D (Open Items 10 & 11), `directives/terrain_spec.md` (§3 field version contract, §6 shared pipeline, §7 fog of war, §8 storage), `directives/world_places_spec.md`, `js/planet_renderer.js`, `js/terrain_tectonics.js`, `js/hex_editor.js`, `js/export_core.js`, `js/approach_viewer.js`, `js/system_sheet.js`.

> **FIELD VERSION CONTRACT (`terrain_spec.md` §3):** World images are derived from the seed, not stored, and v1–v4 are frozen. **Every unedited world MUST remain byte-identical across v1–v4** (proven by `utilities/verify_field_v1.html` and `regional_baseline`). The edit layer only activates on a body that explicitly carries saved edits, so **no v5 World Look is required** (D9).

---

## 1. Goal & User Workflow

Give players and GMs a direct, Traveller-native way to reshape a planet's continents, oceans, mountains, and surface biomes without painting raw pixels:

1. **Start from a world image** — open either the **World Image** modal (two hemispheres) or the **Flat Map** modal (Sinusoidal / Mercator / Mollweide / Diamond) for any rocky/surface world.
2. **Press `Edit Terrain (T5 Grid)`** — the app projects the world's current procedural surface onto a classic **T5-style 20-triangle icosahedral hex grid** (~1,000 km per hex), filling each hex with the terrain symbol that best represents what the world image currently portrays.
3. **Edit the grid** — pick symbols from the curated 11-symbol T5 palette (clean vector-drawn icons modelled on the official T5 chart) and click/drag to reshape continents, oceans, trenches, island chains, hills, mountain ranges, woods, deserts, polar ice caps, craters, or volcanic regions.
4. **Press `Update World Image`** — the app saves the sparse edits onto the hex state (`state.terrainEdits[bodyName]`) and regenerates the realistic world image using the chosen T5 symbols as an organic **guideline** (keeping untouched regions identical to the original world). The updated world image immediately appears across hemispheres, flat maps, the orbital globe, the System Sheet, and HTML/Obsidian exports.

---

## 2. Settled Rulings

All design rulings below are settled — do not re-derive or reopen them:

| # | Ruling | Consequence |
|---|---|---|
| **D1** | **Manual editing always wins** *(2026-12-11)* | Painted water/land beats the UWP Hydrographics digit. The map shows what the user painted, even where it disagrees with Hydro. |
| **D2** | **Navigator must show edited worlds** *(2026-12-11)* | The cell grid, data schema, and height/biome guidance math must be deterministic, compact, and cleanly portable to C# in `ss6_navigator` (built later in a Navigator session, never from Magnus). |
| **D3** | **Classic 20-triangle icosahedral layout** *(2026-12-11)* | The sphere as an icosahedron unfolded into 5 northern triangles, 10 equatorial alternating triangles, and 5 southern triangles, each subdivided into hexes (chosen over a flat grid laid on a flat map). |
| **D4** | **One shared edit layer (`state.terrainEdits`)** *(2026-12-11)* | World hex edits and future regional terrain edits share one optional per-body storage key on the hex state, keyed by body name (`TerrainPins.bodyNameOf()`), never `orbitId`, never added to `HEX_VIEW_STATE_KEYS`. |
| **D5** | **Phase 1 T5 symbol palette (11 symbols)** *(2026-12-14)* | `11 Clear`, `13 Rough`, `14 Woods`, `21 Mountain`, `22 Desert`, `31 Ocean`, `32 Islands`, `36 Icecap`, `71 Ocean Depth`, `74 Crater`, `81 Volcano`. Tidally locked zones (`41 Baked`, `42 Twilight`, `43 Frozen`) are **not** paintable symbols — they render as a subtle visual zone overlay on tidally locked worlds so every hex preserves its real landform underneath. |
| **D6** | **Triangle edge hex count `N = clamp(Size, 1, 16)`** *(2026-12-14)* | `N = Size` hexes per triangle edge (~1,000 km/hex, `5 × Size` around equator, matching `_drawHexGrid`), min 1 for tiny bodies and capped at `N = 16` (~2,562 cells) for T5 Big Worlds (`G+`) so large worlds stay practical to edit. |
| **D7** | **Local blending around edited hexes** *(2026-12-14)* | Only edited hexes (plus a smooth domain-warped transition zone) modify the world image; untouched regions stay pixel-identical to the original procedural planet. Include a **Fill All** tool inside the editor for sculpting a world from scratch. |
| **D8** | **Entry point & Phase 1 scope** *(2026-12-14)* | `Edit Terrain (T5 Grid)` button on **both** the World Image modal and the Flat Map modal. Phase 1 is editor-only (updates the realistic world image); standalone `T5 Hex` projection/export is deferred to a follow-up. |
| **D9** | **World-scale propagation & World Look** *(2026-12-14)* | Edited world images propagate to every world-scale surface (hemispheres, flat maps, orbital globe, System Sheet, HTML/Obsidian exports). Regional maps remain untouched in Phase 1 (showing a non-blocking notice if a world has saved hex edits). Works on any World Look (`v1–v4`) without creating a `v5`; unedited worlds stay byte-identical. |
| **D10** | **Full 11-symbol palette on every world type** *(2026-12-14)* | All 11 symbols are always available regardless of world type (rock, ice, dry, molten, exotic, tidally locked), consistent with D1. On exotic-wet worlds, `Ocean` / `Ocean Depth` use that world's own exotic ocean palette; on dry/rock/ice worlds where no liquid ocean stops exist, painted water blends into standard blue ocean stops. |

### 2.1 Phase 1 Symbol Catalogue (11 Symbols, Settled 2026-12-14)

Canonical ordering & keys (stable forever once shipped — never rename keys):

| T5 # | Key | Label | Icon Motif (from T5 Chart) | World → T5 Classifier | T5 → World Guidance Effect |
|---|---|---|---|---|---|
| **71** | `ocean_depth` | Ocean Depth | Double wave lines (`~~` / `~~`) | Deep sea (`h < 0.45 * seaLevel`) | Deep abyssal/trench sea floor (`~0.18 * seaLevel`) |
| **31** | `ocean` | Ocean | Single wave line (`~~~`) | Open/mid/shallow sea (`0.45 * seaLevel <= h < seaLevel`) | Standard sea (`~0.68 * seaLevel`) |
| **32** | `islands` | Islands | Oval island flanked by dots (`· O ·`) | Mixed land/water archipelago cell (`0.15 < landFrac < 0.65`) | Shallow shelf straddling `seaLevel` with high seeded detail so organic island chains break the surface |
| **11** | `clear` | Clear | Blank / open hex | Lowland plains (`h` in lower `0..38%` of land, non-veg, non-desert) | Smooth rolling plains just above `seaLevel` (`sea + 0.18*(1-sea)`), gentle detail |
| **14** | `woods` | Woods | Single stylized tree | Vegetated lowland/upland on `isVegetated` worlds | Lowland/rolling terrain (`sea + 0.24*(1-sea)`) tinted with `standard_veg` green ramp |
| **13** | `rough` | Rough | Twin stepped crag/mesa lines | Uplands/hills (`38%..72%` of land range) | Rugged hills & highlands (`sea + 0.56*(1-sea)`) with moderate ridged detail |
| **21** | `mountain` | Mountain | Double jagged mountain peaks | High alpine peaks (`> 72%` of land range) | High ridged mountain chains (`sea + 0.88*(1-sea)`) with strong ridged detail into mountain rock & snow peaks |
| **22** | `desert` | Desert | Flat horizon bar (`—`) | Dry/desert world lowlands (`isDesert`, `isColdDesert`, or dry terrain) | Arid plains/dunes (`sea + 0.25*(1-sea)`) tinted with `_DESERT_STOPS` (overrides green/standard land colour) |
| **36** | `icecap` | Icecap | Flat ice bar with 3 dots underneath | Polar cap (`polarBlend > 0.5`) or all-ice world (`isIce`) | Glacial/ice sheet (`polarColor` / `_ICE_STOPS`), overrides land/sea colour |
| **74** | `crater` | Crater | Oval ring with centre dot (`(·)`) | Prominent impact basin on airless rock/ice worlds | Depressed bowl around cell centre with raised circular rim & ejecta darkening |
| **81** | `volcano` | Volcano | Tall open-topped volcanic cone | High-heat/lava zones on molten worlds | Conical volcanic massif rising high with dark basalt slopes & warm/molten caldera accent |

---

## 3. Architecture & Module Map

To keep `utilities/verify_field_v1.html` and existing harnesses completely isolated (`terrain_spec.md` §2 & §5), the new code lives in three focused modules guarded by `if (window.TerrainEdits)` / `if (window.WorldHexEditor)`:

| File | Role | Script Load Order (`hex_map.html`) |
|---|---|---|
| `js/world_hex_grid.js` *(new)* | Pure-math 20-triangle icosahedral hex grid (Goldberg `GP(N, 0)` dual): deterministic pole-aligned vertices, 20-face topology, canonical cell IDs, 2D unfolded net polygons, forward mapping (`cell → unit sphere (wx, wy, wz)`), and fast O(1) inverse lookup (`(wx, wy, wz) → nearest cell + 5/6 neighbours`). **Zero DOM dependencies** — direct blueprint for Navigator's C# port (D2). | Before `js/terrain_edits.js` |
| `js/terrain_edits.js` *(new)* | Symbol catalogue (`SYMBOLS`), storage helpers (`load`, `save`, `clear`, `hasEdits`, `isStale`), World → T5 classifier (`classifyWorld`), and T5 → World guidance context + per-pixel evaluator (`prepareRenderContext`, `applyAt`). | After `js/world_hex_grid.js`, before `js/planet_renderer.js` |
| `js/world_hex_editor.js` *(new)* | Interactive T5 hex-grid editor modal (`WorldHexEditor.open(...)`): 20-triangle canvas, crisp Canvas 2D vector T5 icon drawing, symbol palette, click/drag painting, 1-hex / 7-hex brush, eyedropper, Fill All, in-session undo/redo, Reset to Procedural, Tidally Locked zone overlay, staleness banner, Apply/Cancel. | After `js/planet_renderer.js` |
| `js/planet_renderer.js` *(extend)* | Single guarded hook (`if (window.TerrainEdits && worldData && worldData.terrainEdits)`) in `renderPlanetHemispheres`, `renderFlatMap`, `renderApproachFrame`, `renderApproachView`, and `heightAt`, plus exposing a lightweight read-only field sampler helper (`buildFieldSampler`) so `TerrainEdits.classifyWorld` uses the **exact same** height/palette/polar/Tz pipeline without duplicating it. Unedited worlds skip the branch completely (byte-identical). | Existing |
| `js/hex_editor.js` *(extend)* | Add `Edit Terrain (T5 Grid)` button to `openWorldImagePanel`, `openBodyImagePanel`, and `openFlatMapPanel`; attach `terrainEdits` to `worldData` using the resolved body name (including the RTT `_seedBody` mainworld name!). | Existing |
| `js/export_core.js`, `js/approach_viewer.js`, `js/system_sheet.js` *(extend)* | Attach `terrainEdits` onto `rendererData` / `worldData` at the 4 caller sites (`ExportCore.renderWorldImage`, `ApproachViewer` `_worldDataFromNormalised`/`renderOpeningDisc`/`open`, `SystemSheet` planet portraits). | Existing |
| `js/terrain_panel.js` *(extend)* | Show a small non-blocking notice in Phase 1 if the opened body carries saved `terrainEdits` ("World-level terrain edits are not yet applied to regional maps"). | Existing |

---

## 4. Technical Design Details

### 4.1 Pole-Aligned 20-Triangle Icosahedral Grid (`js/world_hex_grid.js`)

To guarantee bit-for-bit identical cell IDs between JavaScript and Navigator's C# port (D2), the icosahedron geometry and face indexing are fixed by spec:

* **Coordinate convention (matches `PlanetRenderer`):**
  * `wx = cos(lat) * cos(lon)`, `wy = sin(lat)`, `wz = cos(lat) * sin(lon)`
  * `lat ∈ [-π/2, +π/2]` (`+1` = North Pole, `-1` = South Pole), `lon ∈ [-π, +π]`.
* **12 vertices (fixed index order `0..11`):**
  * `V[0] = (0, +1, 0)` (North Pole)
  * `V[1..5]` (Northern ring, `lat = +atan(0.5)`, `sinLat = 1/√5`, `cosLat = 2/√5`):
    `lon_k = -π + k * (2π/5)` for `k = 0..4`
  * `V[6..10]` (Southern ring, `lat = -atan(0.5)`, `sinLat = -1/√5`, `cosLat = 2/√5`):
    `lon_k = -π + (k + 0.5) * (2π/5)` for `k = 0..4`
  * `V[11] = (0, -1, 0)` (South Pole)
  * *Why this alignment:* Matches `_renderDiamond` (`planet_renderer.js:1110-1160`), where the 5 northern lobes centre on `-π + k·72°` and the 5 southern lobes centre on `-π + (k + 0.5)·72°`.
* **20 triangular faces (fixed index order `0..19`, outward CCW winding):**
  * Faces `0..4` (North Polar cap, apex `V[0]`): `(V[0], V[1 + k], V[1 + (k + 1) % 5])`
  * Faces `5..9` (Equatorial downward, base on North ring): `(V[1 + k], V[6 + k], V[1 + (k + 1) % 5])`
  * Faces `10..14` (Equatorial upward, base on South ring): `(V[1 + (k + 1) % 5], V[6 + k], V[6 + (k + 1) % 5])`
  * Faces `15..19` (South Polar cap, apex `V[11]`): `(V[11], V[6 + (k + 1) % 5], V[6 + k])`
* **Frequency-`N` Subdivision (`N = clamp(sizeCode, 1, 16)`):**
  * Each face `f` holds grid vertices `(i, j)` with `i >= 0, j >= 0, i + j <= N`, representing barycentric weights `a = (N - i - j)/N`, `b = i/N`, `c = j/N` on `(V_a, V_b, V_c)`, projected to the unit sphere `P = normalize(a·V_a + b·V_b + c·V_c)`.
  * Shared vertices along edges and at the 12 icosahedron corners are deduplicated into **`10·N² + 2` canonical cells** (12 vertex pentagons + `10·N² - 10` hexagons).
  * **Canonical Cell ID:** `"<f>:<i:int>,<j:int>"` using the **lowest-index face `f`** that owns that vertex (deterministic, human-readable, identical in JS and C#).
* **Fast O(1) Sphere Lookup (`grid.lookup(wx, wy, wz)`):**
  1. Find face `f ∈ [0..19]` maximizing `dot(P, faceNormal[f])` (20 dot products).
  2. Intersect ray `t·P` with the plane of face `f` (`t = faceDist / dot(P, faceNormal[f])`) and compute exact barycentric `(u, v, w)` via precomputed edge dual vectors.
  3. Cube-round `(u·N, v·N, w·N)` to integer `(i, j, k)` with `i + j + k = N` → immediate canonical cell index `c0` via flat per-face lookup table.
  4. `grid.neighbors[c0]` gives its exact 5 or 6 neighbour indices across any triangle seam with zero special cases!
* **2D Unfolded Net Layout (for `world_hex_editor.js`):**
  * Standard Traveller 20-triangle horizontal strip: 5 north triangles pointing up, 10 equatorial alternating triangles, 5 south triangles pointing down (same classic 5-point crown top & bottom silhouette).
  * Every canonical cell has 1 (interior) or 2+ (seam/pole) 2D unfolded polygon instances; each instance points back to its single canonical `cellIdx`. Hovering/clicking/painting any seam copy highlights and updates all copies simultaneously!

### 4.2 World → T5 Classifier (`TerrainEdits.classifyWorld`)

To guarantee the starting T5 grid faithfully reflects what the user sees on the world image:

1. Call `PlanetRenderer.buildFieldSampler(worldData, seed)` — reuses the exact same `heightGrid`, `seeds`/`_plates`, `heightCDF`, `palette`, `polarAngle`, `craters`, and `tzSplit` as the live renderer (zero duplicated terrain math!).
2. For each canonical cell `c` in `grid`:
   * Sample a 7-point spherical stencil (cell centre `P_c` + 6 points halfway toward each neighbour — or 5 for pentagons).
   * Measure: `landFrac`, `meanH`, `maxH`, `minH`, `meanPolarBlend`, `craterHit` (if `palette.isAirless`), and `tzZones`.
   * Classify into one of the 11 symbols:
     * **Polar / Ice check:** if `palette.isIce` (and no dominant crater) or `meanPolarBlend >= 0.55` → `icecap` (`36`).
     * **Crater check:** if `palette.isAirless` and strong crater depression inside cell → `crater` (`74`).
     * **Molten check:** if `palette.isMolten` and `minH < 0.25` (active lava/caldera) → `volcano` (`81`).
     * **Water / Archipelago check** (on worlds with liquid oceans, i.e. `hydro > 0` and not rock/ice/dry/molten):
       * `landFrac <= 0.15` → `ocean_depth` (`71`) if `meanH < 0.45 * seaLevel`, else `ocean` (`31`).
       * `0.15 < landFrac < 0.65` → `islands` (`32`).
     * **Land relief & surface check:**
       * Normalized land elevation `tLand = (meanH - seaLevel) / max(0.05, 1 - seaLevel)` (or raw `meanH` on dry/rock/molten worlds):
       * `tLand >= 0.72` (or `maxH >= seaLevel + 0.85*(1-seaLevel)`) → `mountain` (`21`).
       * `tLand >= 0.38` → `rough` (`13`).
       * Else (lowlands): `desert` (`22`) on dry/desert/cold-desert worlds, `woods` (`14`) on `isVegetated` worlds (lower lush band), else `clear` (`11`).
3. Overlay any saved `terrainEdits.hexes` on top of the classified baseline when reopening the editor.

### 4.3 T5 → World Guidance Engine (`TerrainEdits.prepareRenderContext` + `applyAt`)

* **Zero overhead on unedited worlds:** If `!worldData.terrainEdits || !worldData.terrainEdits.hexes` (or the map is empty), `editCtx` is `null` and `PlanetRenderer` runs its exact original code path (byte-identical on v1–v4).
* **Per-render setup (`prepareRenderContext`):**
  * Look up cached `grid = WorldHexGrid.getGrid(N)` (where `N = editRec.sizeCode` clamped `1..16`, falling back to current `worldData.size`).
  * Allocate `cellSymbols = new Int8Array(grid.cells.length).fill(-1)` and populate edited cell indices from `editRec.hexes`.
  * Also build a `Uint8Array` mask `nearEdit` marking every edited cell AND its 1-ring neighbours — allows a 1-instruction early-out for untouched pixels!
* **Per-pixel evaluation (`applyAt`):**
  1. Compute baseline `h0 = _remapHeight(rawH, heightCDF)` using the **unedited** world's CDF (so D1 manual water/land is never shifted back by Hydrographics!).
  2. Compute 3D seeded domain warp `P' = normalize(P + warpVec * warpRadius)` using `heightGrid` fBm (`warpRadius ≈ 0.40 * grid.cellAngularRadius`), giving coastlines and biome borders natural organic waviness.
  3. Look up `c0 = grid.lookup(P')`.
  4. **Fast path (untouched terrain):** If `!nearEdit[c0]`, return `null` → pixel draws with original `h0` and original colour (**pixel-identical** to unedited world, D7!).
  5. **Edited / transition zone:** Gather stencil `[c0, ...neighbors[c0]]` and compute smooth radial kernel weights `w_k = smoothstep(1, 0, dist(P', P_k) / blendRadius)` (`blendRadius ≈ 1.45 * grid.cellAngularRadius`):
     * `editBlend = sum(w_k for edited) / sum(w_k for all)` — smoothly `1.0` across edited interiors and tapers cleanly to `0.0` into untouched neighbours.
     * Compute weighted `hTarget`, `detailAmp`, and biome override weights (`wOcean`, `wOceanDepth`, `wWoods`, `wDesert`, `wIce`, `wVolcano`, `wCrater`, `wNonIce`).
     * Add seeded procedural detail (`detailNoise`, re-using `heightGrid` / ridged noise so mountains form jagged ridges and `Islands` breaks into organic archipelagos across `seaLevel`).
     * Apply radial **Crater** depression + rim relief for any `crater` cells in the stencil, and radial **Volcano** cone + caldera indentation for any `volcano` cells.
     * Final height: `hFinal = lerp(h0, clamp(hTarget + detailNoise * detailAmp, 0, 1), editBlend)`.
  6. **Colour & surface overrides:**
     * Start from `_heightToRGB(hFinal, ...)` (using an effective `seaLevel` of `max(palette.seaLevel, 0.45)` inside painted-water pixels on dry/rock/ice worlds so painted oceans always render rich shallow-to-deep blue even on Hydro 0 worlds — D1 & D10!).
     * Smoothly blend painted surface ramps by their biome weights:
       * `woods` → `standard_veg` green lowland stops,
       * `desert` → `_DESERT_STOPS`,
       * `icecap` → `_ICE_STOPS` / `polarColor`,
       * `volcano` → dark basalt slopes + glowing lava-orange caldera core at the summit,
       * `crater` → subtle floor darkening + bright ejecta rim highlight.
     * Suppress automatic `polarAngle` cap where the user painted non-ice symbols (`polarWeight *= (1 - wNonIce)`), and force polar/ice look where `icecap` was painted.
     * Update hemisphere specular glint mask so painted water shines and painted land/ice does not.

---

## 5. Data Model & Backward Compatibility

Stored on the hex state (`hexStates.get(hexId)`), matching `terrainPins` and `places` (`terrain_spec.md` §8):

```json
"terrainEdits": {
  "<body name>": {
    "version": 1,
    "sizeCode": 8,
    "N": 8,
    "seed": "TravellerMagnus",
    "fieldVersion": 4,
    "hexes": {
      "4:2,3": "mountain",
      "4:2,4": "ocean"
    },
    "updatedAt": "2026-12-14"
  }
}
```

* **Optional everywhere:** Older `.json` saves lack `terrainEdits`; they load cleanly with zero errors and render byte-identically.
* **Never stripped on save:** `terrainEdits` must NEVER join `HEX_VIEW_STATE_KEYS` (`js/core.js`).
* **Body identity & RTT mainworld trap:** Keyed by `TerrainPins.bodyNameOf(body)` (never `orbitId` or array index). In `openWorldImagePanel` (`js/hex_editor.js`), resolve the body name from `_seedBody` (the normalized mainworld body when present, e.g. `"West Odessa VI"` on RTT, not `rttData.name` `"West Odessa"`) so all 4 callers agree on the exact same key!
* **Persistence:** Saved automatically with hex states in `.json` saves and IndexedDB autosaves (`dbManager.saveHexes([hexId])`; no whole-map undo clone, matching `terrainPins` and `places`).
* **Staleness handling:** Records `seed` and `fieldVersion`. If the sector's `masterSeed` or `terrainFieldVersion` changes later, the editor shows a non-blocking amber notice while preserving all saved hex edits intact.

---

## 6. Phase 1 Build Plan (WH1–WH6)

Each milestone is independently testable in a real browser / Playwright (`--disable-gpu`):

| Step | Deliverable | Done When / Verification |
|---|---|---|
| **WH1** | [x] **`js/world_hex_grid.js`** — 20-triangle pole-aligned icosahedral grid, canonical IDs, `10·N² + 2` cells, neighbour graph, O(1) sphere lookup, 2D unfolded net polygons. **BUILT 2026-12-14.** | `node utilities/world_hex_grid_check.js` **137/137 PASS** (`N = 1..16`, exact counts `12..2562`, 12 pentagons + deg-6 hexes, symmetric adjacency, 100% round-trip, exact 2D net area `< 1e-9`, 10k sphere lookups in ~4 ms; caught & fixed the 8 concave 300° notch centroids + `window.WorldHexGrid` export). Live `hex_map.html` Playwright check: `642` cells / `729` net polygons at `N = 8`, 0 errors. |
| **WH2** | [x] **`js/terrain_edits.js` (storage + classifier) & `PlanetRenderer.buildFieldSampler`** — 11-symbol catalogue, `state.terrainEdits` read/write/staleness helpers, World → T5 classifier. **BUILT 2026-12-14.** | `node utilities/world_hex_classify_check.js` **16/16 PASS** (`verify_field_v1.html` 30/30 byte-identical, 8 world types classified accurately in ~8–28 ms, storage save/load/bogus-strip/isStale/clear verified; fail-proof confirmed with crater branch off → FAIL). |
| **WH3** | [x] **`js/world_hex_editor.js` + modal buttons in `js/hex_editor.js`** — interactive 20-triangle canvas, crisp vector T5 icons (11 symbols), symbol palette, click/drag paint, 1-hex / 7-hex brush, eyedropper, Fill All, in-session undo/redo, Reset All, tidally locked zone overlay, staleness banner, Apply/Cancel. **BUILT 2026-12-14.** | Live `hex_map.html` Playwright check (`--disable-gpu`) + screenshot inspected: button present on both World Image & Flat Map modals, 11 vector symbol buttons, drag-paint 6 hexes → Undo (`Unedited`) → Redo (`6 hexes edited`) → Apply saves 6 sparse entries under `state.terrainEdits['Terra']`, 0 errors (caught & fixed `TerrainEdits.bodyNameOf` object-vs-string delegation to `TerrainPins.bodyNameOf`). |
| **WH4** | [x] **`js/terrain_edits.js` (guidance engine) + `js/planet_renderer.js` hook** — smooth domain-warped height & surface/biome guidance for all 11 symbols inside `PlanetRenderer` (`_renderHemisphere`, `_renderHemisphereView`, `_renderInterruptedSinusoidal`, `_renderMercator`, `_renderMollweide`, `_renderDiamond`). **BUILT 2026-12-14.** | `utilities/verify_field_v1.html` **30/30 PASS** (byte-identical); `world_hex_classify_check.js` **16/16 PASS**; visual before/after inspection on Earth-like Terra (woods, mountains, desert, islands, volcano; 98.1% untouched pixels identical, +31 ms render cost) & Hydro-0 Arrakis (painted blue ocean + depth + woods + icecap + crater proving D1 & D10). |
| **WH5** | [x] **Wire all world-scale surfaces & exports + regional notice** — thread `terrainEdits` in `hex_editor.js`, `export_core.js`, `approach_viewer.js`, `system_sheet.js`; add Phase 1 notice in `terrain_panel.js`. **BUILT 2026-12-14.** | Verified on both real older saves (`sectors/solo_6_2026_05_31.json` v0.13.3 & `sectors/solo_6.json` v0.18.3, 11,523 hexes each, 0 errors): `ExportCore.renderWorldImage` (flat & globe), `ApproachViewer.renderOpeningDisc`, `ExportCore.rendererData` (System Sheet), and `TerrainPanel` `#regional-world-edits-notice` all verified; clearing edits reverts all renders bit-for-bit identically. |
| **WH6** | [x] **Automated verification check (`utilities/world_hex_editor_check.js`) & docs** — end-to-end Playwright check (proved able to fail!) covering grid math, edit persistence, old saves, unedited byte-identity, edited visual diff, and export propagation; manifest updated. **BUILT 2026-12-14.** | `node utilities/world_hex_editor_check.js` **14/14 PASS** (~37 s: `verify_field_v1.html` 30/30, v0.13.3 & v0.18.3 old saves, UI drag-paint/Undo/Redo/Apply, JSON round-trip determinism, D1 Hydro-0 ocean + D7 >90% untouched, ExportCore/ApproachViewer/TerrainPanel notice, 0 errors; fail-proof verified: `_setActiveEdits` off → 4 FAIL). |

---

## 7. Future Phases (Out of Scope for Phase 1)

* **Follow-up 1B+ (Standalone T5 Hex Projection):** Add `T5 Hex` as a 5th selectable/exportable projection in the Flat Map modal & exporters, reusing `world_hex_grid.js` + the vector T5 icon renderer.
* **Phase 2 (Regional Map Integration):** full version chosen by Sean, 2026-12-28. Plan in §7.1. Regional-scale editing is not part of it.
* **Phase 3 (Navigator Session):** Port `world_hex_grid.js` and `terrain_edits.js` guidance math to C# in `ss6_navigator` so 3D globes display edited worlds identically (D2).

### 7.1 Phase 2 plan: regional maps follow the painting (BUILT 2026-12-28)

**Ruling (Sean, 2026-12-28): the full version.** Heights, water, surfaces, local ruggedness, names, the globe inset, the locator map and the HTML/Obsidian sheets all follow the painting. Rejected: leaving it, a warning in exports only, and heights only.

**Constraints:** a world with no painting must stay byte-identical on World Looks v1-v4, so every new branch is skipped when there is no edit context. No new field version and no new saved field (as D9). On v2, unpainted regional ground already differs from the world image; that is the known v2 fault and is not fixed here.

| Step | Work | Done when |
|---|---|---|
| **R0** | [x] Fix painted land on Hydrographics A (below), world image first, because regional maps would copy it. | Each land symbol draws its own surface on Hydrographics A and is not counted as water. |
| **R1** | [x] Get the painting to every caller: `TerrainPanel.open` (hex editor, globe) and `ExportCore.renderRegionalSheet`, which calls `_rendererData(worldData)` without the hex ID and so never loads it. Build one edit context in `TerrainFrame.sheetSetup`. | Panel and export hold the same painting for one world. |
| **R2** | [x] Heights: apply the painted height to `baseH` in `buildRegional`, before erosion and hydrology. Split the height part out of `TerrainEdits.evaluateAt`; do not copy it. | Painted regional `baseH` equals the world image's height, point by point. |
| **R3** | [x] Water on dry worlds, decided per point. The world image uses a sea level of at least 0.42 there and the regional map 0.05; raising it for the whole sheet would flood unpainted lowland. Desert, rock and similar types also have no water materials. | A painted sea on Hydrographics 0 is water; unpainted ground beside it is unchanged. |
| **R4** | [x] Surfaces and ruggedness: woods, desert, icecap, crater and volcano in `TerrainRender.shade` and its legend; local relief follows Mountain / Rough / Clear, since a default sheet (about 125 km at Size 8) fits inside one hex (about 1,000 km). | Every symbol can be told apart on a sheet inside one painted hex. |
| **R5** | [x] `buildGlobalPreview` (inset, locator) and `TerrainNames.findFeatures` read the painted heights. Names come from each feature's position, so some change on painted worlds. | Inset, locator and labels agree with the sheet. |
| **R6** | [x] Remove `#regional-world-edits-notice` and update `world_hex_editor_check.js`, which expects it. New check script, proved able to fail; old saves loaded; changelog. | All pass. Ask Sean before `regional_baseline` (about 4 minutes). |

**The Hydrographics A fault, measured 2026-12-28** (Size 8, atmosphere 6, 290 K, v4, whole world painted one symbol). Sea level is 1.0, but `evaluateAt` caps painted height at 0.999, so painted land is always below the sea. Clear, woods, desert, rough and mountain all draw the same beach tan (191,170,113) and are counted as water at every hex; volcano is counted as water too. Icecap and ocean are right. On Hydrographics 7 every land symbol is right; on 9, a few hexes dip below the sea (up to about 13% for clear, estimated with stand-in noise).

**Ruling (Sean, 2026-12-28): no rivers or lakes on a Hydrographics 0 world**, even with a painted ocean. Only the painted sea is water.

**As built:**
* **One height definition.** `TerrainEdits.guideAt()` holds the painted height and surface shares; `evaluateAt()` colours the world image from it and `TerrainField.paintedAt()` / `surfaceHeight()` build the regional map, inset, locator and names from it. `ctx.edits` (set only by `TerrainFrame.sheetSetup`, only on a painted body) switches it on.
* **Hydrographics A (R0).** Where sea level is above 0.95, painted land gets 0.10 of headroom above 1.0 with its detail halved, and its colours come from the same world's Hydrographics 9 palette. This changes the world image of any Hydrographics A world already painted with land. No other painted world image changes.
* **Dry worlds (R3).** The painted sea is held as a lake at the world image's sea level (0.42), decided per point, with the ground beside it banked up to the waterline. So regional heights at a dry world's shore differ from the world image on purpose.
* **Ruggedness (R4).** `rugged` on each symbol scales local relief: Mountain 1.7, Rough 1.25, Volcano 1.2, Crater 0.9, Woods 0.6, Desert 0.55, Icecap 0.5, Clear 0.45. Art choices, not rules.
* **Low coasts.** Ground painted as land is kept from being drowned by the regional detail layer; what is lost at the waterline is ordinary erosion, less than on natural coasts.
* **Check:** `node utilities/regional_edits_check.js` (34 checks, about 45 s; with `ctx.edits` off, 21 fail). `world_hex_editor_check.js` now expects the notice to be gone.
* **`regional_baseline.js`, run 2026-12-28:** nothing changed on unpainted worlds (field version 2); its saved hashes were out of date for earlier, deliberate reasons and were re-recorded (manifest §0.0.D, "The baseline map"). A quicker before/after comparison was also run: 12 world types on v1-v4, regional sheets, inset and world images, all byte-identical except painted Hydrographics A.

---

## 8. Decision Log (Q1–Q6 — All Settled 2026-12-14)

| # | Topic | Status | Decision |
|---|---|---|---|
| **Q1** | **T5 Symbol List & Tidally Locked Zones** | **SETTLED (2026-12-14)** | **11 terrain symbols:** `11 Clear`, `13 Rough`, `14 Woods`, `21 Mountain`, `22 Desert`, `31 Ocean`, `32 Islands`, `36 Icecap`, `71 Ocean Depth`, `74 Crater`, `81 Volcano`. Tidally locked zones (`41`/`42`/`43`) shown as a visual zone overlay, not paintable symbols. |
| **Q2** | **Triangle Edge Hex Count per Size** | **SETTLED (2026-12-14)** | **`N = Math.max(1, Math.min(16, size))`** (~1,000 km/hex, matching `_drawHexGrid`; min 1, capped at `N = 16` / ~2,562 cells for T5 Big Worlds `G+`). |
| **Q3** | **Partial Edits vs Whole-Grid Regeneration** | **SETTLED (2026-12-14)** | **Local blending around edited hexes** — untouched regions stay pixel-identical to the original procedural world; include a **Fill All** tool for sculpting from scratch. |
| **Q4** | **Entry Point & Standalone T5 Projection** | **SETTLED (2026-12-14)** | **`Edit Terrain (T5 Grid)` button on both** World Image & Flat Map modals; Phase 1 is editor-only (standalone `T5 Hex` projection/export deferred to follow-up). |
| **Q5** | **World-View Surfaces & World Look** | **SETTLED (2026-12-14)** | **All world-scale views & exports** (hemispheres, flat maps, orbital globe, System Sheet, HTML/Obsidian exports); regional maps untouched in Phase 1 (with notice); works on any World Look `v1–v4` without adding a `v5`. |
| **Q6** | **Special World Types Palette** | **SETTLED (2026-12-14)** | **Full 11-symbol palette always available on every world type** (consistent with D1; `Ocean` uses exotic sea colours on exotic worlds and blue sea stops on dry/rock/ice worlds). |
