# Rivers and Lakes — FAQ

How the rivers and lakes on **regional maps** are made in *As Above, So Below*, why they behave
the way they do, and the decisions behind them. For the rest of the app, see [faq.md](faq.md).

---

## Contents

1. [The short version](#1-the-short-version)
2. [Where do rivers and lakes appear?](#2-where-do-rivers-and-lakes-appear)
3. [Are rivers a Traveller rule?](#3-are-rivers-a-traveller-rule)
4. [How is a river made, step by step?](#4-how-is-a-river-made-step-by-step)
5. [How is a lake made?](#5-how-is-a-lake-made)
6. [Do rivers always run downhill?](#6-do-rivers-always-run-downhill)
7. [Do rivers always reach the sea?](#7-do-rivers-always-reach-the-sea)
8. [How does a river get through a range of hills?](#8-how-does-a-river-get-through-a-range-of-hills)
9. [What changed between the world looks?](#9-what-changed-between-the-world-looks)
10. [Why do my rivers look different after upgrading to v4?](#10-why-do-my-rivers-look-different-after-upgrading-to-v4)
11. [Why does a river stop at the edge of the map?](#11-why-does-a-river-stop-at-the-edge-of-the-map)
12. [Why is this small stream not drawn?](#12-why-is-this-small-stream-not-drawn)
13. [Known limits](#13-known-limits)
14. [The decisions we made, and why](#14-the-decisions-we-made-and-why)
15. [How we test it](#15-how-we-test-it)

---

## 1. The short version

Rivers and lakes are **derived from the terrain**, not drawn on top of it. The app builds the
landscape for a patch of a world, works out where rain falling on it would flow, counts how much
ground drains through each point, and draws a river wherever enough water gathers. The same
water flow carves the valleys the rivers run in, so a river always lies in its own valley.

Lakes form in hollows where the water arriving can keep up with what evaporates, so wet worlds
have more and fuller lakes than dry ones.

On the newest world look, **v4 Flowing rivers**, rivers always run downhill. How far they get
depends on the world's **hydrographics**, as on Earth: on a wet world they cut through the hills
and run on to the sea, passing through lakes on the way, while on a dry world they can end in a
salt flat or a lake with no outlet.

Everything is worked out from the map seed, so the same world always produces the same rivers.

---

## 2. Where do rivers and lakes appear?

On **regional maps** (the zoomed-in survey sheets, roughly 120–220 km across), when:

- the map uses a **Tectonic** world look (v2, v3 or v4; **v1 Classic** has no rivers or lakes),
- the world has **hydrographics 1 or more** (hydrographics 0 has nothing to drain), and
- the regional panel's **Rivers & lakes** box is ticked.

Exports (wiki, HTML) draw the same sheets, so they show the same rivers.

---

## 3. Are rivers a Traveller rule?

No. None of the Traveller editions the app supports describes rivers or lakes on a world's
surface. Rivers and lakes are **art**, built from the only water figure the rules give us, the
world's **Hydrographics** digit, plus general physical reasoning. Nothing here changes a world's
UWP, trade codes or any other game statistic.

---

## 4. How is a river made, step by step?

For each regional sheet (a grid of 960 × 640 cells):

1. **Terrain.** The landscape is built from the world's seed: continents, the tectonic plates
   (ranges, trenches and rifts), detail noise, then a pass of simulated rain erosion.
2. **Filling the hollows.** A copy of the landscape is "flooded" from the sea and the sheet's
   edges inward, raising every hollow to the level it would spill at (the *Priority-Flood*
   method). On that filled copy, water can always find a way out.
3. **Flat ground.** A filled hollow is perfectly flat, so water there needs a direction. The app
   adds a tiny slope toward the nearest outlet and away from higher ground, which gives the
   branching, converging pattern real drainage has across a plain.
4. **Routing.** Each cell drains into its steepest lower neighbour on the filled copy. Water is
   only ever sent toward the outlets, so the network has no loops and every path ends somewhere.
5. **Counting the water.** Every cell starts with one unit of rain, and the units are passed
   downstream. A cell's total is the size of the area draining through it.
6. **Lakes** are worked out (see [question 5](#5-how-is-a-lake-made)).
7. **Carving.** Valleys are cut into the land in proportion to the water flowing through it, then
   softened so a channel reads as a valley with sloping sides, not a one-pixel slot.
8. **Drawing.** A river is drawn wherever the area draining through a cell is large enough (see
   [question 12](#12-why-is-this-small-stream-not-drawn)). Each is traced down to where it meets
   water or leaves the sheet; the stream leaving a lake is traced as a river of its own.

The v4 look adds the steps in [questions 6–8](#6-do-rivers-always-run-downhill).

---

## 5. How is a lake made?

A lake can only sit in a hollow, a place the flooding in step 2 had to raise. But not every
hollow holds water: the Sahara has hollows and no lakes in them.

The app uses an **evaporation balance**: a lake survives while the ground draining into it
delivers more water than its surface loses. In numbers, a lake needs **K** km² of catchment for
every km² of its own surface:

- **K = 75 at hydrographics 7** (Earth), and K grows about 2.8 times for every step drier.
- So a wet world fills its hollows easily, and on a very dry one only huge catchments keep any
  water at all.

If a hollow can't stay full, its lake **shrinks to the level it can sustain**, as a lake with no
outlet does in a dry climate (Lake Chad and the Aral Sea are the same basins they always were,
holding less). A lake smaller than 0.25 km² is dropped as a puddle.

These constants were **calibrated against Earth**: at hydrographics 7, lakes cover about 2% of
the land, as on Earth.

Since v3, a lake never stands higher than the land around it: the carving may not cut a lake's
shore below its surface, and any lake that still ends up higher than a gap in its rim is lowered
to that gap.

---

## 6. Do rivers always run downhill?

**On v4, yes.** Checked on every test sheet: no river rises anywhere on its way down.

**On v2 and v3, not always.** The water was routed over the *filled* copy of the landscape, but
the heights kept for the map were the *unfilled* ones. A river routed across a hollow that held
no lake started on its floor and **climbed out over the rim**. On a flat map this is invisible,
but in 3D it shows as rivers running uphill. On our 46 test sheets, nearly every v3 river did it,
by up to 5.5 km.

v4 fixes this in three ways:

- **Deep dry hollows** either end their rivers (on dry worlds) or get a gap cut through their rim
  (on wet ones). See [questions 7](#7-do-rivers-always-reach-the-sea) and
  [8](#8-how-does-a-river-get-through-a-range-of-hills).
- **A falling bed.** Along every stream channel, each step is made to fall at least 5 cm, cut no
  lower than the sea or lake the river is heading for. This runs before the valleys are carved,
  to cut through shallow rims, and again after, to catch anything the carving left rising.
- **Lakes last.** Lakes are levelled again on the final landscape, and the two steps repeat until
  nothing changes, so no lake ends up higher than its shore.

---

## 7. Do rivers always reach the sea?

**Not always, and neither do Earth's.** About a fifth of Earth's land drains into basins with no
outlet: the Caspian Sea (the largest lake in the world), the Aral Sea, the Great Salt Lake, the
Dead Sea, Lake Chad and Lake Eyre. Almost all of them are in **dry** regions. In wet climates,
basins fill and overflow, and rivers reach the sea, often through a chain of lakes.

v4 follows the same pattern, using the world's hydrographics:

| Hydrographics | Where the land on our test sheets drains |
|---|---|
| 9 (very wet) | all of it to the sea or off the sheet |
| 7 (Earth-like) | to the sea or off the sheet; one test site in six sent 17% to a lake with no outlet |
| 5 | about half to lakes with no outlet or salt flats |
| 1 (very dry) | mostly into salt flats (two-thirds to nine-tenths) |

A river can end in:

- **the sea**;
- **a lake that overflows**: the river carries on out of it (river → lake → river → sea);
- **a lake with no outlet** (dry and drier worlds);
- **a salt flat**: a dry basin where water collects and evaporates (dry worlds). Since a basin like this holds no lake, the water
  reaching it can't last all year, so the channels running into it are drawn as **dry washes**
  (see below);
- **the edge of the sheet** (see [question 11](#11-why-does-a-river-stop-at-the-edge-of-the-map)).

**Dry washes (v4).** A channel whose water ends in a dry basin is drawn as a thin **dashed** line, the
usual map sign for a stream that runs only after rain (a wadi or arroyo). The rule comes from the
lake model itself: if water reached the basin all year, the evaporation balance would keep a lake
there. On our test sheets this turns about 85% of the channels on a hydrographics-1 world into
washes, 15–30% on a hydrographics-4 world, almost none at 6 and none at 7 or above. Every channel
that reaches a lake, the sea or the edge of the sheet is still a river. This changes only the
drawing: the valleys, lakes and the rest of the land are the same.

---

## 8. How does a river get through a range of hills?

On Earth, rivers in wet climates cut through ranges over geological time, leaving **river gaps**
and gorges (the Columbia River Gorge and the Iron Gates of the Danube are examples). They don't
fill every hollow in their path with a lake.

v4 does the same. A hollow is compared with how deep a gap the world can cut through its rim:

| Hydrographics | 0–4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|
| Deepest rim cut through | 150 m | ~375 m | ~950 m | ~2,400 m | ~6,000 m | ~15,000 m |

- **A shallower rim** is cut through and the river runs on. The cut is given sloping, smoothed
  sides, so it reads as a valley through the hills, not a crack.
- **A deeper one** is a **closed basin**: rivers end in it, in a lake with no outlet or a salt
  flat, and the land beyond its rim drains on its own.

---

## 9. What changed between the world looks?

| Look | Rivers and lakes |
|---|---|
| **v1 Classic** | None. |
| **v2 Tectonic** (v0.18) | Rivers and lakes added. Rivers can climb out of hollows; lakes can stand above their shore. |
| **v3 Tectonic (corrected)** (v0.19.0.2) | Regional maps match the world image; lakes kept within their basins and never above their shore. Rivers can still climb out of hollows. |
| **v4 Flowing rivers** (v0.21.0) | Rivers always run downhill; wet worlds cut gaps to the sea; dry worlds keep closed basins and salt flats, with the channels that end in them drawn as dashed dry washes. Each river is drawn as wide as its catchment calls for. |

**A released look never changes.** World images and maps are recomputed from the seed every time
you look at them, so changing an old look would silently redraw every map made with it. That is
why v3's climbing rivers were fixed in a new look rather than in v3.

A map keeps the look it was saved with. New maps start on v4; an older map moves to v4 only when
you choose **Upgrade** under **Settings › Visual Options › World Image Generation › World Look**.

---

## 10. Why do my rivers look different after upgrading to v4?

Because the drainage itself changed:

- **Rivers no longer cross ridges** they would have had to climb. Some v3 rivers ran straight over
  a range; on v4 that river either finds a gap or ends in the basin before it.
- **Wet worlds** have about as many rivers as before, with some new gaps through the hills.
- **Dry worlds** have fewer, shorter rivers, ending in lakes with no outlet, and dashed dry washes
  running into salt flats. On a
  hydrographics 1 test world, river length fell by 50–60%.
- **Rivers are thinner**: each is drawn as wide as the ground it drains calls for, roughly half
  as wide as before (see [question 12](#12-why-is-this-small-stream-not-drawn)).
- **Lakes are a little smaller**: about 11% less lake area than v3 on our test sheets, more on a
  few very wet worlds.
- **Places** made on the old look stay where they were but are marked **⚠ moved**, because the
  ground under them may have changed.

Across our 46 test sheets, v4 has 11% less river length and 11% less lake area than v3, and no
river climbs anywhere.

---

## 11. Why does a river stop at the edge of the map?

A regional sheet is a window onto a much bigger world. Rivers that run off the edge carry on
outside the window, and the sheet can't show where. On our Earth-like test sheets, most of the
land drains off the edge rather than to a coast on the sheet itself, simply because a 120 km
window often holds no coast.

---

## 12. Why is this small stream not drawn?

A channel is drawn only where enough ground drains through it: **0.6% of the sheet's cells**
(about 3,700 of 614,400), which is roughly 60–190 km² of catchment depending on the sheet's
scale. This keeps the map to rivers rather than every rivulet.

Smaller streams still shape the land: they carve their valleys and, on v4, they get a falling
bed too (anything carrying at least a quarter of the drawn-river threshold).

**How wide is a river drawn? (v4)** As wide as the ground it drains calls for. The width comes from
the way real rivers on Earth widen with their catchment (a river draining 1,000 km² is about 60 m
across), drawn **4 times wider** than that, as maps do so rivers stay visible. A river is never
drawn thinner than about one pixel, which is 120–170 m on a regional sheet, so the smallest streams
come out a little wider still. The same river is the same width on every sheet. On our test sheets
the biggest rivers are drawn 300–380 m wide and the smallest 170–240 m.

Older looks size each river against the biggest one on the same sheet, with a broad soft edge, so
every sheet's main river is equally wide whatever it drains. Measured on the same sheets, that made
rivers about 12 times wider than real; v4 is about 6 times.

---

## 13. Known limits

- **Hydrographics is one number for the whole world.** A temperate world (hydrographics 7) has no
  deserts of its own on the regional map: every sheet of it drains as a wet region. On Earth, the
  closed basins are in the dry parts.
- **Straight stretches.** Across very flat ground, rivers can run in long, straight lines, a
  side-effect of how water is given a direction on flat ground. This is the same on v2, v3 and v4.
- **Serrated edges.** The deepest main rivers on v4 can show a slightly jagged edge along their
  banks where the falling bed cut them.
- **Smaller lakes.** v4 has about 11% less lake area than v3, from the steps that stop lakes
  standing above their shores. Accepted for now (Sean, 2026-12-07), to be confirmed in testing.
- **Lakes don't fill to overflowing just because a world is wet.** That was tried and rejected
  (see decision 6 in [question 14](#14-the-decisions-we-made-and-why)).
- **Only regional maps.** These rules shape the regional sheets; they say nothing about rivers on
  the world image or the globe.

---

## 14. The decisions we made, and why

All made by Sean on 2026-12-07 unless noted. The full working is in
`directives/project_manifest.md` §0.0.D.

| # | Decision | Why |
|---|---|---|
| 1 | **The river fix ships as a new world look, v4**, not as a change to v3. | A released look never changes; existing maps must keep looking as they did. |
| 2 | **One numbered World Look list** (v1 Classic, v2 Tectonic, v3 Tectonic (corrected), v4 Flowing rivers) replaces the old Classic/Tectonic switch and "Corrected" box. | Easier to understand; each look is simply a version. |
| 3 | **v4 is always offered; older looks only when the open map uses them.** | New maps can't start on a superseded look; old maps keep theirs. |
| 4 | **Rivers must never climb** (v4). | They did on v2/v3, invisible in 2D but wrong in 3D (a Navigator 3D view showed it). |
| 5 | **Rims cut through up to 150 m** on dry worlds (tried 50, 150 and 400 m side by side). | 50 m left temperate and dry worlds sparse; 400 m cut one-pixel hairline gorges. |
| 6 | **Wet worlds drain to the sea, scaled by hydrographics**, by **cutting gaps**, not by filling basins. | Filling every hollow to overflowing put up to a third of a temperate sheet under lakes (Earth: about 2%). Earth's humid regions drain through river gaps. |
| 7 | **Lake area about 10–11% below v3: accepted for now**, to be confirmed in testing. | Most of the original loss (up to 75%) was traced and fixed; the rest comes from the steps that stop lakes standing above their shores. |
| 8 | **Ideas only from World Orogen** (`carve.js`, `finish-basins.js`), no code copied. | It is GPL-3.0. |
| 9 | **Dry washes** (Rule A): a channel whose water ends in a dry basin is drawn dashed. | A basin the evaporation balance leaves dry can't be fed all year; a blue river stopping in open ground looked wrong (Tutin, 2026-12-07). |
| 10 | **Rivers drawn as wide as their catchment**, 4 times a real river's width (2026-12-08). | Measured at about 12 times real width before, with every sheet's main river equally wide; they read as long lakes. |

**Engineering choices made along the way** (no game facts involved):

- **Carving never goes below the water a river flows into**, including a lake it passes on the way.
  Without it, a river beside a lake was cut below the lake's surface, and the lake drained into it.
- **The falling bed acts only on stream channels**, not every patch of ground. Cutting every path
  scored the floor of each basin a gap drained with hundreds of parallel lines.
- **Each step falls at least 5 cm**: small enough to look level, large enough to survive rounding.
- **Gap sides slope at 1 in 2** and are smoothed, so a gap reads as a valley, not a crack.

---

## 15. How we test it

- **`utilities/river_climb_check.js`** measures every river on a set of sheets: how many climb,
  by how much, the worst gorge a river would need, river length, lake area, and lakes standing
  above their shores. `--expect-zero` fails unless no river climbs and no lake is raised; v4
  passes on all 46 baseline sheets, and v3 fails it with 874,054 m of climbing.
- **`utilities/look_compare.js`** draws the same sheets on two or more looks side by side, through
  the exporter's own path, with the measurements under each image.
- **Identity checks** prove v2 and v3 still produce byte-identical terrain, rivers and lakes after
  every v4 change, because a released look must never change.
