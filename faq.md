# Frequently Asked Questions

**As Above, So Below** · General Reference

For a deep dive on routes specifically, see the [Route Manager Help Manual](help_routes.md).

---

## Before you start: keep your Generation Seed

**Settings → Generation → Generation Seed** is the starting point for everything the app makes up.
The same seed always gives the same results, and a different seed gives different ones.

**Once you've started a universe you like, don't change the seed.** The systems you've already
generated keep their stars, worlds, UWPs and moons, because those are saved. But a lot of what you
see isn't saved. It's worked out from the seed each time you look, so a new seed changes it:

- **World images**, globes, flat maps and the bodies on the **System Sheet** all redraw, so every
  world looks different
- **Regional surface maps** show different terrain, and their landforms get different names
- **Places** you've added stay at the same latitude and longitude, but the ground under them
  changes, and they're marked **⚠** (see
  [question 14](#one-of-my-places-has-turned-amber-))
- A **world map you've changed** keeps your hexes, but the terrain around them is different (see
  [question 23](#23-can-i-change-a-world-map))
- **Systems you generate from then on**, and their names, no longer follow on from the old seed
- **Exports** show the new images

Since v0.20.0 the seed is saved in the map file, and **Load Map JSON** puts it back, so a saved
map looks the same on any machine. A map saved before v0.20.0 has no seed in it and opens with
whatever seed is in Settings, so keep the seed you made it with.

---

## Contents

- [Before you start: keep your Generation Seed](#before-you-start-keep-your-generation-seed)

1. [How do I create systems one at a time?](#1-how-do-i-create-systems-one-at-a-time)
2. [How do I create an entire sector at once?](#2-how-do-i-create-an-entire-sector-at-once)
3. [What rulesets are included?](#3-what-rulesets-are-included)
4. [Can I download OTU systems?](#4-can-i-download-otu-systems)
5. [Can I save my work and load it later?](#5-can-i-save-my-work-and-load-it-later)
6. [Can I share my sectors?](#6-can-i-share-my-sectors)
7. [Can I save and share individual systems?](#7-can-i-save-and-share-individual-systems)
8. [How do I edit mainworld information?](#8-how-do-i-edit-mainworld-information)
9. [How do I see system maps and details?](#9-how-do-i-see-system-maps-and-details)
10. [How do I add or remove worlds?](#10-how-do-i-add-or-remove-worlds)
11. [How do I draw routes manually?](#11-how-do-i-draw-routes-manually)
12. [How do I create automated routes?](#12-how-do-i-create-automated-routes)
13. [How do I get world images?](#13-how-do-i-get-world-images)
14. [How do I get regional surface maps?](#14-how-do-i-get-regional-surface-maps)
15. [How do I add starports, cities and other places to a world?](#15-how-do-i-add-starports-cities-and-other-places-to-a-world)
16. [How do I draw borders and regions?](#16-how-do-i-draw-borders-and-regions)
17. [How do I filter and colour the map?](#17-how-do-i-filter-and-colour-the-map)
18. [How do I make a players' version?](#18-how-do-i-make-a-players-version)
19. [How do I change how the map looks?](#19-how-do-i-change-how-the-map-looks)
20. [What happens to my trade codes when I expand a system?](#20-what-happens-to-my-trade-codes-when-i-expand-a-system)
21. [Where can I send feedback?](#21-where-can-i-send-feedback)
22. [How do I make a jump map?](#22-how-do-i-make-a-jump-map)
23. [Can I change a world map?](#23-can-i-change-a-world-map)
24. [Does the app track me?](#24-does-the-app-track-me)

---

## 1. How do I create systems one at a time?

Select a single hex, then right-click it. Every generation command in the context menu acts on
whatever is currently selected, so with one hex selected you generate exactly one system.

**Select a hex** with **Shift + Click** (or right-click → SELECT → Toggle Select Hex). Selected
hexes are highlighted; **Esc** clears the selection.

Then pick one of three approaches from the right-click menu:

### The one-shot approach

Use **POPULATE AND GENERATE FULL SYSTEM TOP DOWN** or **POPULATE AND GENERATE FULL SYSTEM
BOTTOM UP** and choose your edition. This rolls whether the hex is occupied, generates the
mainworld, and expands the full system in a single command. This is the fastest route from an
empty hex to a finished system.

### The step-by-step approach

Run the stages yourself, which lets you stop and inspect (or hand-edit) between steps:

1. **POPULATE → Manual: Populate System** — forces the hex to contain a system.
   (**Manual: Set Empty** marks it deliberately empty; **Manual: Reset Clear** wipes it back to
   undetermined.)
2. **GENERATE MAINWORLD →** *CT / MgT2E / T5* — rolls the mainworld UWP only.
3. **EXPAND SYSTEM →** *Book 6 (CT) / MgT2E / T5* — builds the stars, planets, belts, gas
   giants, and moons around that mainworld. It replaces any system already in the hex,
   whichever edition built it (a warning lists them first), but keeps the mainworld. CT, MgT2E
   and T5 also ask how to treat the mainworld's existing trade codes (see
   [question 20](#20-what-happens-to-my-trade-codes-when-i-expand-a-system)). (The fourth entry, **RTT (Re-run Biographer Only)**,
   is different: on a system RTT has already built, it re-rolls each body's physical biography
   and social stats while leaving the stars and orbits alone. RTT systems themselves come from
   the **BOTTOM UP** commands.)
4. **EXPAND SOCIOECONOMIC →** *MgT2E / T5* — adds trade codes, importance, and economic
   extensions.

If you want the whole system in one command but the hex is already populated, use
**GENERATE FULL SYSTEM TOP DOWN** or **GENERATE FULL SYSTEM BOTTOM UP** instead — these skip
the population roll and generate into the hex as it stands.

### The hand-built approach

With exactly one *empty* hex selected, the context menu shows **CREATE MANUAL SYSTEM**. This
opens the System Editor on a blank system: you choose the generation engine and the primary
star's type, subtype, and luminosity class up front, then add bodies by hand. See
[question 10](#10-how-do-i-add-or-remove-worlds).

> **Top-down vs. bottom-up:** *Top-down* starts from the mainworld UWP and builds a system
> consistent with it. *Bottom-up* builds the star and its planets first, then decides which body
> is the mainworld. Bottom-up tends to produce more physically varied systems; top-down
> guarantees the mainworld you already had is the mainworld you keep.

---

## 2. How do I create an entire sector at once?

The generation commands don't care how many hexes are selected — select the whole sector and run
the same command you'd run on one hex.

1. **Hover over the sector** you want and press **Ctrl + S** to select all of its hexes.
   (**Ctrl + B** selects just the subsector under the cursor. **Shift + Drag** paints an
   arbitrary block of hexes.) Zooming in first makes the hover target easier to hit.
2. **Right-click → POPULATE AND GENERATE FULL SYSTEM TOP DOWN** (or **BOTTOM UP**) and choose
   your edition.

Four bulk macros have keyboard shortcuts that do the same thing without the menu:

| Shortcut | Macro |
|---|---|
| **Ctrl + Alt + M** | Full Mongoose 2E sequence |
| **Ctrl + Alt + C** | Full Classic Traveller (Book 6) sequence |
| **Ctrl + Alt + 5** | Full Traveller 5 sequence |
| **Ctrl + Alt + R** | Full RTT WorldGen (bottom-up) sequence |

Each macro populates, generates, and expands every selected hex in one pass.

> **Want to see a finished sector first?** **Settings → Presets → Load Sector Solo 6** loads a
> complete sample sector. It replaces whatever is on the canvas (you're asked to confirm first),
> so save your own map before you try it.

### Controlling how dense the sector is

Before generating, you can set the population frequency from **POPULATE**:

- **Auto: Sparse (2 in 6)** — roughly a third of hexes occupied
- **Auto: Standard (3 in 6)** — the traditional 50% density
- **Auto: Dense (4 in 6)** — a crowded sector

Run one of these on the selection first, then use the **GENERATE FULL SYSTEM** commands (rather
than the **POPULATE AND GENERATE** ones) so the density roll you just made is respected.

### Tuning the results

The **Settings** panel (gear icon, top right) → **Generation** section applies to every
generation run: **Generation Seed** (the same seed always produces the same sector), starport /
population / tech level caps and modifiers, **Pop Check Frequency**, and
**Disable Red/Amber Zone Assignments**. Set these *before* you generate.

> A full sector is 32 × 40 = 1,280 hexes. Bulk generation with system expansion takes a
> noticeable moment —
> the more editions' worth of physical detail you generate, the longer it runs and the more
> memory the result occupies.

---

## 3. What rulesets are included?

Five generation engines, each implementing its own edition's rules end to end:

| Engine | Notes |
|---|---|
| **Classic Traveller (CT)** | Book 6 *Scouts* system generation. Top-down and bottom-up. |
| **Mongoose Traveller 2nd Edition (MgT2E)** | Includes the *World Builder's Handbook* physical model. Top-down and bottom-up. |
| **Traveller 5 (T5)** | Full T5 world and system generation, including the Ix / Ex / Cx extensions. Top-down only. Wiki-published OTU systems also load as T5 systems (see [question 4](#4-can-i-download-otu-systems)). |
| **RTT WorldGen (RTT)** | Revised Traveller. Bottom-up only. |
| **Architect of Worlds (AoW)** | Physical star-and-planet modelling, paired with the MgT2E *World Builder's Handbook* for the socioeconomic layer. Bottom-up only. |

A few engine-specific options live in **Settings → Generation**: *Use Realistic Stellar Variant*
and *Use Min TL* (MgT2E), and *Settlement Centuries*, *Tech Level*, and *Show Industry in UWP*
(RTT).

Each system remembers which engine built it, and that choice is fixed for the life of the
system — the System Editor won't let you convert a T5 system into a Mongoose one, for example.
Running **EXPAND SYSTEM** in another edition doesn't convert it either: it replaces the system
with a new one, keeping only the mainworld. You can freely mix engines *across* hexes in the
same sector.

**System Editor support** currently covers **MgT2E**, **CT**, and **T5**. RTT and AoW systems
generate normally and display normally, but cannot be hand-edited yet — their editor support is
preliminary and awaiting an overhaul.

---

## 4. Can I download OTU systems?

Yes. The app pulls live sector data from [travellermap.com](https://travellermap.com). All of
these live in **Settings** (gear icon, top right) → **Import / Export**:

### Import Sector (.tsv)

Load a single TravellerMap-format sector file from your hard drive into a slot of your choosing.
This is also how you replace one sector of an existing map — note the target slot number, run
**POPULATE → Manual: Reset Clear** on it first, then import into that slot.

### Import the Imperium

Fetches the 35 sectors of the Third Imperium (Spinward Marches through Spica) directly from
travellermap.com. A dialog lets you pick exactly which sectors to bring in and which slot each
one lands in, and which data layers you want: **Sector Data**, **Route Data**, **Border Data**,
and **Region Data**. Only the slots you import into are replaced; the rest of your map is left
alone.

### Import the Universe

Marked experimental, and it means it. This resizes the canvas to 16×8 sectors (128 positions),
**erases all existing hex data and routes**, and fetches up to 128 sectors with all four data
layers. Live fetches are deliberately spaced one second apart to be polite to the server, and
each sector takes two (world data, then metadata), so a first run takes around five minutes.
Downloaded sectors are cached for 24 hours, so a repeat import within that window is much
faster. There is an option to substitute the Terry Mixon version of Foreven. This cannot be
undone.

### Import a Neighbourhood

Pick any one sector and get a 3×3 map: that sector in the middle (slot 5) and its eight
neighbours around it. For example, Spinward Marches brings in Foreven, Deneb, Trojan Reach and
the rest of its ring. The dialog shows a 3×3 preview of the sector names before anything is
downloaded, and has the same **Sector / Route / Border / Region Data** choices as Import the
Imperium, plus the Terry Mixon Foreven option.

Like Import the Universe, this resizes the canvas (to 3×3) and **erases all existing hex data and
routes**, and it cannot be undone. Xboat routes and borders that cross between the nine sectors
join up; routes that lead out of the 3×3 block are dropped. If you pick a sector on the outer edge
of the 16×8 block that Import the Universe covers, neighbours that don't exist show as *(none)* in the preview and those slots are
left blank. A first run takes about 20 seconds; within 24 hours a repeat is near-instant.

### Custom OTU Import

Shows a map of every sector TravellerMap has world data for in the Official Traveller Universe
(233 sectors) and along the Zhodani Core Route (167 more, a one-sector-wide line running far
coreward — scroll up to see it): 400 in all, far more than the 16×8 block of Import the
Universe, which is outlined on the map for orientation. Sectors TravellerMap knows only by name
are left off. Drag a rectangle over the sectors you want (hover a cell to see its name); drag to
the top or bottom edge of the map and it scrolls, or click one corner, scroll, and Shift-click
the other. **Select the Universe block**, **Select the Zhodani Core Route** and **Select
everything** do the common ones for you. Below the map you see the rectangle's size, how many
sectors in it have data, the estimated save-file size and how many sectors still need
downloading. The same **Sector / Route / Border / Region Data**, Subsector Names and Mixon
Foreven options apply.

Like Import the Universe, this resizes the canvas to your rectangle and **erases all existing
hex data and routes**, and it cannot be undone. Empty space inside the rectangle costs nothing;
only sectors with data count. Above 128 sectors (Import the Universe's size) you are asked to
confirm a list of risks first, and 400 sectors is the hard limit. Other fan settings (Orion OB1,
the Faraway sectors) are not on the map. A first import of the whole map takes about a quarter
of an hour, because live downloads are spaced out to be polite to TravellerMap.

### Import Metadata (.xml)

Loads a TravellerMap metadata XML file — borders, route networks, region definitions — without
touching world data. Useful for layering community route files onto a map you already have.

### What you actually get

An import gives you each world's **UWP, bases, trade codes, travel zone, allegiance, and stellar
data**, the sector-level record from TravellerMap. You can get the rest of the system in one of two ways:

- **Published systems (85 of them):** tick **Wiki-Published System Data (planets & moons)** when
  you import, or use one of the other two ways in the next section. You get the stars, planets,
  moons, rings and belts as the Traveller wiki published them.
- **Everything else:** select the world and run one of the **EXPAND SYSTEM** commands. This
  *generates* a new system that fits the imported UWP and, by default, its trade codes (see
  [question 20](#20-what-happens-to-my-trade-codes-when-i-expand-a-system)). It doesn't download
  or look up anything.

### Wiki-published systems (planets & moons)

The app ships with a snapshot of **85 systems** whose stars, planets, moons, rings and belts are
published on the Traveller wiki (wiki.travellerrpg.com).

**The snapshot was taken on 16 November 2026** and reflects the wiki as it stood that day. The
app never contacts the wiki, so later edits there won't appear until a future release refreshes
the snapshot. The wiki's tables vary from page to page, so each system was cleaned by hand, and
where the wiki and TravellerMap disagreed about a mainworld, TravellerMap's version was used.

There are three ways to use it:

- **While importing:** tick **Wiki-Published System Data (planets & moons)** in Import the
  Imperium, Import the OTU Universe, Import an OTU Neighbourhood or Custom OTU Import. Each
  imported world that has a wiki-published system gets it, and its mainworld stays exactly as
  TravellerMap gives it.
- **On a map you already have:** **Settings → Import / Export → Import Wiki-Published Systems**
  loads the published system into every world whose sector, hex and name match one, including
  sectors loaded from a .tsv file. It asks before replacing any system that already has planets
  and moons.
- **One hex at a time:** select one hex and right-click → **LOAD WIKI-PUBLISHED SYSTEM…** to pick
  any of the 85 systems from a searchable list and put it into that hex whole, the wiki's own
  mainworld included. With several hexes selected, it loads the matching system into each one.

A wiki-published system loads as an ordinary **T5** system: you can view it, edit it in the
System Editor and export it like any other. Only the bodies the wiki lists are added, and values
the wiki doesn't give are left blank rather than rolled.

> **Don't expand a wiki-published system unless you mean to replace it.** **EXPAND SYSTEM**, in
> any edition, throws away the published stars, planets and moons and generates new ones around
> the mainworld. The expand dialog warns you first and names each wiki-published system it would
> replace. **Ctrl + Z** undoes it, and running **LOAD WIKI-PUBLISHED SYSTEM…** on the hex again
> puts the published system back.

> **Import the Universe advice:** save the result to JSON immediately (see
> [question 5](#5-can-i-save-my-work-and-load-it-later)) so you never have to re-import. The map
> is at its most sluggish zoomed all the way out and most responsive zoomed in. Expanding
> systems across many sectors is memory-hungry — 8 GB of RAM handles the fully expanded Imperium;
> the fully expanded Universe wants considerably more.

---

## 5. Can I save my work and load it later?

Yes, two ways — one automatic, one deliberate.

### Automatic (browser storage)

Your map is continuously written to your browser's local database as you work, and reloaded
automatically the next time you open the app in that browser. You do not have to do anything.
This is a convenience, not a backup: clearing your browser data, using a different browser, or
switching machines loses it.

### Manual (JSON file)

**Settings → Map Files → Save Map JSON** writes the entire map — every hex, all generated system
detail, places and custom place categories, routes, borders, regions, filter rules, aesthetics,
the **Generation Seed**, and settings — to a file on your hard drive. **Load Map JSON** reads it
back and puts the saved **Generation Seed** back in Settings, so names, world images, and places
come out the same in any browser or machine. (Maps saved before v0.20.0 still open under whatever
seed you already have.)

This is the real backup, and the only thing that survives a browser reset or moves between
machines. Save often, and always save right after a long import or a big generation run.

### Very large maps are saved in parts

Above roughly 250 MB the save is split into numbered part files
(`traveller_map_Part1of3.json`, and so on). **Every part is required to reload the map** — keep
them together, and check that you actually received all of them before you close the tab. If any
part fails to write, the confirmation message names the missing parts explicitly.

To load a multi-part save, click **Load Map JSON** and **select all of the part files at once**
in the file picker.

> **Clear Canvas** (also under Map Files, and **Ctrl + Delete**) wipes everything. There is no
> undo across a canvas clear.

---

## 6. Can I share my sectors?

Yes, in several formats depending on what the recipient needs.

| Format | Where | What it carries | Good for |
|---|---|---|---|
| **Map JSON** | Settings → Map Files → Save Map JSON | Everything — all hexes, full system detail, places and custom categories, routes, borders, regions, filters, generation seed, settings | Sharing with another user of this app. Nothing is lost. |
| **Sector (.tsv)** | Settings → Import / Export → Export Sector (.tsv) | One sector's world records: UWP, bases, trade codes, zones, allegiance, stellar data, and the Ix / Ex / Cx extensions | TravellerMap, and virtually every other Traveller tool. Universal, but system detail below the mainworld is not represented. |
| **Metadata (.xml)** | Settings → Import / Export → Export Metadata (.xml) | Routes, borders, and regions in TravellerMap's metadata format | Publishing your route network or political boundaries for use with TravellerMap. |
| **Wiki (ZIP)** | Settings → Import / Export → Export Wiki | Either an **Obsidian** vault (one cross-linked Markdown file per star, world, and moon) or an **HTML website** (one page per system), plus a subsector index and map | Handing a subsector to players, or to anyone without the app. Obsidian reads as plain Markdown; the HTML version opens in any browser. |

**Export Wiki** runs **one subsector at a time**. The dialog asks for:

- **Format**: *Obsidian Wiki (Markdown)* or *HTML Website*. For HTML, extract every subsector of
  a sector into the same folder so the links between them work.
- **Version**: *Referee* (everything) or *Players* (fog of war; see
  [question 18](#18-how-do-i-make-a-players-version))
- **Sector** and **Subsector**
- **Include world images**, with a **World Image Projection** choice (see
  [question 13](#13-how-do-i-get-world-images)) and **Skip airless worlds** (atmosphere 0,
  hydrographics 0), which is on by default. Worlds with [places](#15-how-do-i-add-starports-cities-and-other-places-to-a-world)
  also get one regional survey sheet per place.
- **System Images**: the *System sheet* (default; see
  [question 9](#9-how-do-i-see-system-maps-and-details)), the *Orrery*, *both*, or *None*
- **Subsector details in subfolders** (Obsidian only; HTML always uses subfolders)

The subsector map image is always included.

For a complete, lossless handoff, send the Map JSON. For anything that needs to work outside
this app, send the .tsv (plus the .xml if routes matter). For a picture of one world's
neighbourhood with jump counts, make a [jump map](#22-how-do-i-make-a-jump-map).

---

## 7. Can I save and share individual systems?

Yes. Select **exactly one** hex and right-click — an **IMPORT / EXPORT SYSTEM** submenu appears.
(It's hidden unless a single hex is selected, since these commands operate on one system.)

- **Export: ASAB System JSON** — writes the selected system to its own file, complete with stars,
  planets, belts, gas giants, moons, and all generated physical and socioeconomic data. Only
  offered when the hex actually contains a system.
- **Import: ASAB System JSON** — reads one of those files into the selected hex. This is how you
  move a favourite system between sectors, keep a library of set-piece systems, or share a single
  world with another user without shipping an entire sector.
- **Import: Traveller World JSON** — imports a system from a
  [Traveller Worlds](https://travellerworlds.com) export file, translated into this app's data
  model.

Importing into a hex that already has a system replaces it.

---

## 8. How do I edit mainworld information?

**Ctrl + Click** any populated hex to open the **World Details** panel.

The top section holds the editable mainworld fields:

- **System Name**
- The UWP components — **Starport**, **Size**, **Atmosphere**, **Hydrographics**, **Population**,
  **Government**, **Law Level**, **Tech Level**
- **Travel Zone** (Green / Amber / Red)
- **Allegiance** and **Region**
- **Naval Base**, **Scout Base**, and the other base and facility flags, plus **Gas Giant**
- **Trade Codes**, space-separated
- **Referee Notes** — freeform text, saved with the hex. Drag the bottom-right corner of the box to make it taller if you write at length; the size you choose is remembered between sessions. Notes appear in the referee wiki export and are never shown to players

Type your changes and click **Save**. **Cancel** discards them.

Values you type by hand are respected: the app tracks which fields you edited and won't overwrite
them the next time that system is regenerated or re-expanded. Trade codes are the one field you
decide on each time you expand; see
[question 20](#20-what-happens-to-my-trade-codes-when-i-expand-a-system).

Below the fields, a set of accordion sections shows the read-only generated detail for that
system — physical data, socioeconomics, and the full body-by-body system inventory, one section
per engine that has generated data for the hex.

### Bulk edits

To change a field across many systems at once, select them (**Shift + Drag**, **Ctrl + B**, or
**Ctrl + S**) and use the right-click **ASSIGN** menu: **Assign Allegiance**, **Assign Border**,
**Assign Region**, or **Assign Background Color**.

> Trade codes don't change automatically when you edit the UWP here. A warning under the
> **Trade Codes** box reminds you to check them and edit them yourself.

> Editing the mainworld UWP does not re-expand the system around it. If you change Size or
> Atmosphere significantly and want the physical system rebuilt to match, re-run
> **EXPAND SYSTEM** on that hex, and choose **Recalculate all codes** so the trade codes follow
> the new digits.

---

## 9. How do I see system maps and details?

There are two views, at two different levels of detail.

### World Details — the data view

**Ctrl + Click** a populated hex. Below the editable mainworld fields (see
[question 8](#8-how-do-i-edit-mainworld-information)) are collapsible accordion sections
containing everything the engine generated:

- **Physical** — diameter, mass, gravity, density, mean surface temperature, rotation period,
  axial tilt, orbital distance and period
- **Socioeconomics** — trade codes, the Ix / Ex / Cx extensions, nobility, WTN, GWP
- **System** — the complete inventory: every star with its spectral classification, every planet,
  belt, and gas giant with its orbit, and every moon under its parent body

### The System Viewer — the orrery

Zoom in with the scroll wheel. At maximum map zoom, **one more scroll-in over a populated hex**
opens the **System Viewer**: a live, animated orrery of the whole system.

Inside it:

- **Scroll** to zoom the orbits in and out; scrolling in over a world follows it and draws it
  bigger as you zoom
- **Drag** to pan
- **Hold the right mouse button and drag** to see the system in 3D: up or down tilts the view, left
  or right spins it. The **Tilt** slider does the same without a right button: its middle is edge-on,
  and past that you see the orbits from below. **Flat** goes back to the view from straight above. Tilted, worlds pass in front of and behind each other and their
  star, and every circle looks like an ellipse, so use the flat view to judge an orbit's real shape.
  All orbits are drawn in one plane, except inclined ones (below)
- **Inclined and retrograde worlds** (MgT2E only, and uncommon): hover over a world to see its
  inclination or that its orbit is retrograde. An inclined orbit leans out of the plane of the
  others by that angle once you tilt the view; from straight above it is laid flat like the rest.
  The rules don't say which way it leans, so the app picks a direction and keeps it. A retrograde
  world travels round its star the opposite way to the others.
  About 1 system in 28 has an inclined world. To see or set the angle yourself, **Ctrl + Click** the
  hex, open the system's worlds and use the **Inclination (°)** box beside a world's **Ecc** (0 to 90;
  belts have none), then tilt the orrery
- **Inclined stars** (MgT2E only): generated stars always share one plane, because the rules have no
  inclination for them, but you can set one yourself. The same **Inclination (°)** box is beside the
  **Ecc** of every star except the primary. The star's worlds and companion move up and down with it,
  while their own orbits stay level with the main plane unless you incline them too
- **Each world wears its own face**: rocky worlds and moons show their globe picture, gas giants are
  banded in the colors of the [System Sheet](#the-system-sheet), and each is lit on the side facing its star. The
  pictures appear over the first moments after a system opens. Exported orrery images look the
  same, except in a [players' export](#6-can-i-share-my-sectors) below **Full UWP**, where worlds stay plain dots so that
  their oceans and climate aren't given away
- **Hover** any body for a tooltip of its stats
- **Zoom in close** on a rocky world or moon, or **click** it, to open its globe (see
  [Zooming down to a world](#zooming-down-to-a-world) below)
- **Year / Day** fields set the date; **Speed** controls the animation rate; **⏸** pauses it
- **Linear (true scale)** switches from a readable logarithmic orbit layout to true proportional
  distances
- **Elliptical orbits**: MgT2E and Architect of Worlds systems record how stretched each orbit is
  (its eccentricity, shown when you hover over a world), so their worlds and companion stars swing
  nearer to and farther from their star. A very stretched orbit can cross other orbits, so its world
  may now and then pass over another one. The normal view squeezes distances, so use
  **Linear (true scale)** to see an orbit's exact shape. The rules don't say which way an orbit
  points, so its direction is only for display
- **Simple orbits** draws every orbit as a plain circle in one plane, so none cross: handy when
  stretched or inclined orbits make a system hard to read or explain to players. It is remembered on
  this computer until you untick it, and GIFs and exported orrery images follow it. Only the picture
  changes: each world keeps its true direction from its star, and the hover details and **Distances**
  still give the real orbit
- **Orbit Lines**, **Hide Moons**, **Hide HZ**, and **Hide MW** declutter the display
- **Distances** (or press **D**) lists how far each world is from the one you choose, in millions
  of kilometers (Mkm), changing as the date moves. When a star is in the way it gives the shortest
  path round it; you set how close a path may pass, from 1 to 100 star diameters (default 10). Not
  available for RTT systems, which record no orbital distances
  - Distances are in **Mkm** (millions of kilometers): 150 Mkm is 150,000,000 km. They run from the
    center of one world to the center of the other, and a moon is counted at its planet
  - An asteroid belt mainworld is measured from one point that orbits within the belt, so its
    distances are approximate and marked **~**
  - A world on an inclined orbit is measured where it really is, above or below the others. Its
    distances are marked **~** too, because the direction it leans is the app's choice.
    The same goes for worlds of different stars when one of those stars is inclined
  - **AU** (astronomical unit) is the average distance from the Earth to the Sun, about 149.6 Mkm.
    The details you see when you hover over a world give its distance from its star in AU
  - **Star diameters** are the width of the star in the way, so 10 diameters is much farther out
    from a large star than from a small one. They are counted from the star's center
- **Objects** places your own asteroid, station, satellite, ship or other object on an orbit
  - Pick the world whose orbit it shares and where it sits: **L4** (60° ahead), **L5** (60° behind),
    **L3** (on the far side of the star) or any angle. On a belt you pick an angle round the belt. It
    keeps pace with that world or belt, and **Distances** lists it, marked **◇** (not in RTT systems)
  - **Place on map** lets you click the spot instead. The click snaps to the nearest orbit within reach
    and fills in the world and the angle, then **Add** saves it. While you place, the view is flat and
    the clock is stopped. Zoom in for a finer angle, or if the spot is on top of the world itself
  - On a stretched orbit the angle is counted in time: an object at L4 follows the same path a sixth
    of an orbit ahead of its world
  - Objects are saved with your map. Rename the world and they stay with it; delete the world, or
    regenerate the system into a different one, and its objects are deleted too (map Undo brings them back)
  - A Referee export (HTML or Obsidian) draws objects on its orrery image and lists them, notes
    included, on the system's and the world's pages. A Players' Version never includes them
  - A GIF shows what is on screen, so untick **Show objects** first if it is for players
- **Edit System** opens the System Editor on the system you're looking at
  (MgT2E, CT, and T5 only)
- **Scroll out at full view**, press **Esc**, or click **✕** to return to the hex map

The System Viewer's default opening date is configurable in **Settings → Visual Options →
System Viewer**.

### Zooming down to a world

From the orrery you can keep zooming, past the system, down to a single world and then onto its
surface:

1. **Orrery → globe.** Scroll in over a world or moon: the orrery follows it as it orbits, brings
   it to the middle of the screen and draws it, its moons and its rings bigger as you zoom. As a
   rocky world or moon grows, its small picture fades into the full one, lit and facing you
   as its globe will show it. Once it is big enough, its rotating globe opens from that spot and
   glides into place. You can also just
   click one. Drag to turn the globe. Dragging the orrery lets go of the world you were following.
2. **Globe → surface.** Drag the globe to turn and tilt it (as far as either pole) and scroll to
   bring it closer. A crosshair shows the latitude and longitude under the cursor, and a red box
   around it shows the area the regional map will cover, with its width in km. **Click** a spot and
   its [regional surface map](#14-how-do-i-get-regional-surface-maps) opens, centered there.
   Scrolling in alone never opens it.
3. **Places on the globe.** The world's [places](#15-how-do-i-add-starports-cities-and-other-places-to-a-world)
   show on the globe with the same icons and names as on its regional sheet. Click one to open the
   regional map centered on that place. Untick **Places** in the globe's header to see the world
   without them (it is ticked each time the globe opens); the crosshair and red box stay, and a
   click then lands on the ground you clicked. GM-only places stay hidden until you tick
   **GM-only places** (it is unticked each time the globe opens, and greyed out while **Places** is
   unticked), and a regional map opened from the globe while it is ticked shows them too.

Going back up works the same way in reverse: close the regional map to return to the globe, and
scroll out of the globe (or press **Esc**) to return to the orrery exactly as you left it. Gas
giants and asteroid belts have no globe.

### Where am I? The breadcrumb trail

The orrery, the globe and a regional map opened from the globe all show a trail at the top left,
such as **Solo 6 › Bannockburn › Stratton Saint Mar (0103) › Stratton Saint Mar › Surface**:
sector, subsector, system, world and surface. Click any earlier step to zoom back out to it:

- **World** returns to the globe
- **System** returns to the orrery
- **Subsector** or **Sector** closes everything and zooms the hex map to fit that subsector or
  sector

An unnamed sector or subsector shows as *Sector 18* or *Subsector A*.

### The System Sheet

Click **System Sheet** in the System Viewer's header for a one-page reference sheet for the
system. A strip of rendered bodies runs across the top, data panels surround it, and a table of
planets sits below. **Download PNG** saves it.

Each star with bodies of its own gets its own sheet. When there's more than one, buttons above
the sheet switch between them (**Home** is the primary star). You can also click a companion on
the strip; it's marked with how many bodies it has.

The System Sheet is also the default system image in **Export Wiki** (see
[question 6](#6-can-i-share-my-sectors)), which can include the orrery instead or as well.

### Recording the orrery as an animated GIF

Click **GIF** in the System Viewer's header. The GIF records exactly what you're looking at: the
current zoom, pan and tilt, speed, and display options (moons, HZ, log or linear scale). So set the
view up first, then open the dialog. The dialog sums up those settings at the top as a reminder.

- **Length** — a number of seconds (default 6, up to 60), or click **One orbit of *mainworld*** to
  make the GIF exactly one orbit long so it loops seamlessly. For a moon mainworld, the loop
  follows its parent planet around the star.
- **Frame rate** — 10, 15, 20 or 25 fps (default 15)
- **Size** — 480 up to 1280 pixels wide, limited to what fits your current window

Below the options, a line shows the frame count, length, size and how many days each frame
covers. The dialog warns you if you chose **One orbit** but that orbit takes longer than 60 seconds at
your current speed (the GIF is cut off and won't loop cleanly; raise the speed), or if moons are
shown and each frame jumps more than a day (fast moons will appear to hop; hide moons or slow
down).

**Record** shows a progress bar and then downloads the file as
*SystemName_hex_orrery.gif*. **Cancel** stops a recording in progress. The same settings always
produce the same GIF. GIFs are made in the app only; the wiki and HTML exports still use still
images.

---

## 10. How do I add or remove worlds?

Through the **System Editor**. Select a single populated hex and right-click → **EDIT SYSTEM**,
or click **Edit System** in the System Viewer's header.

> Available for **MgT2E**, **CT**, and **T5** systems. RTT and AoW systems can't be hand-edited
> yet. For an empty hex, the menu offers **CREATE MANUAL SYSTEM** instead, which starts you from
> a blank system with a star you specify.

The editor shows the system as a tree — stars at the top level, their bodies beneath, moons
beneath those. Each row carries its own controls.

### Adding

On a star's row:

| Button | Adds |
|---|---|
| **+World** | A terrestrial world |
| **+GG** | A gas giant |
| **+Belt** | A planetoid belt |
| **+Comp** | A companion star to that star (not offered for CT systems, where companions only come from the generation roll) |
| **+Secondary** | A secondary star (Close / Near / Far) |

On a body's row, **+Moon** adds a satellite.

### Removing

**✕** on any body or moon row deletes it. **Del★** on a star row deletes that star *and
everything orbiting it* — you're asked to confirm, and a system must always retain at least one
star.

### Editing what's there

Expand any body to set its orbit number, size, atmosphere, hydrographics, and the rest. You can
type **Seed UWP digits** to force particular values while letting the engine roll the others, set
a gas giant's Large/Small class, drag moons to reorder them, and toggle which body is the
**mainworld**. **↻** re-rolls a single body, leaving the rest of the system alone.

### Committing

- **Preview** — runs the engine over your working copy and updates the orrery so you can see the
  result, without committing.
- **Save** — fills in every value you left blank, validates the system, and commits it to the map.
- **Cancel** — discards the working copy. You'll be asked to confirm if you have unsaved changes.

**Ctrl + Z** / **Ctrl + Shift + Z** undo and redo inside the editor.

---

## 11. How do I draw routes manually?

**Hold a route slot's shortcut key and drag from one hex to an adjacent hex.**

Each of the nine route slots has a shortcut key, assigned **1** through **9** by default:

| Slot | Default name | Default colour | Key |
|---|---|---|---|
| 1 | XBoat Route | Green | **1** |
| 2 | Trading Route | Red | **2** |
| 3 | Secondary Route | Yellow | **3** |
| 4–9 | Route 4 … Route 9 | Orange, cyan, pink, purple, blue, lime | **4**–**9** |

So holding **1** and dragging between two neighbouring hexes lays a green X-boat segment;
holding **2** lays a red trade segment, and so on.

**Doing the same thing again over an existing segment deletes it** — the drag toggles.

Notes:

- Segments connect **adjacent hexes only**. A long route is a chain of individual segments.
- **Ctrl + Z** undoes the last segment; **Ctrl + Shift + Z** redoes it.
- Names, colours, and shortcut keys are all editable in the Route Manager (press **R**). The
  letters **f**, **r**, **b**, **g** and **d** open windows (Filter, Route, Border, Region and
  Player Disclosure), so they can't be used as route shortcuts.
- Deleting a populated hex removes every route segment attached to it, across all slots.

---

## 12. How do I create automated routes?

Press **R** (or right-click → MANAGERS → Route Manager) to open the **Route Window**, then click
**⚙ Auto** on any route slot. Pick a generation method, set its parameters, and click
**Generate**.

Four methods are available:

| Method | What it does |
|---|---|
| **X-Boat Routes** | Builds a communication backbone across the sector using T5 Importance (Ix). Worlds at or above the **Min Ix** threshold become backbone nodes; pathfinding fills in the hops between them. |
| **Custom Network** | Connects every world currently matching the active **Filter** into a network. You define the selection; the tool does the wiring. Requires a filter to be set — press **f** to open the Filter Manager, or **Shift+F** to suspend an active filter on screen without disturbing it. |
| **Point-to-Point** | Routes from a named **Start** world to a named **End** world through any number of mandatory **Waypoints**. Press **Shift+F** at any time to suspend the filter and see the whole map while you plot, then again to restore it — route generation keeps using the real filter either way. Fields accept a world name or a hex ID and autocomplete as you type; waypoints can be reordered. Stops can also be clicked directly on the map — a **◎** button beside any field arms it for the next map click, and **Build Route on Map** traces a whole route click by click, each new stop becoming the End and pushing the previous one into the waypoint list. Any stop may be an **empty hex** for referees who allow jumps into deep space; no setting is needed, and such stops show as "Deep Space" in amber. |
| **BTN Trade Routes** | Generates an economically-grounded trade web from Basic Trade Numbers (GURPS *Far Trader*). Layer major and minor lanes across two slots using different BTN thresholds. |

Shared parameters worth understanding:

- **Max Jump** — the longest single hop, in hexes. Think of it as the drive rating of the ships
  using the route.
- **Max Range** — how far apart two endpoint worlds can be before the tool stops trying to
  connect them. Always keep Range larger than Jump.
- **Allow Empty Hexes** / **Max Empty Jumps** — let paths bridge gaps through uninhabited hexes.

Routes don't run in straight lines: the tool finds the shortest chain of intermediate worlds
where every hop is within Max Jump, which is why you'll sometimes see a detour. Red-zone worlds
are never used as intermediate hops, though they can be a route's endpoint.

Each generation run **replaces** that slot's existing segments — use **Ctrl + Z** to revert, or a
different slot to experiment. Each slot remembers the setup it was last generated with, so
reopening a route to extend it doesn't start from an empty form, and those setups are saved with
the sector.

Click a slot's **segment count pill** to list every world on that route, and export the list to
CSV.

**The full details** — every parameter, how Ix and BTN are calculated, the partial-promotion and
no-share rules, and a troubleshooting section — are in the
[Route Manager Help Manual](help_routes.md).

---

## 13. How do I get world images?

The app renders a plausible surface for any world with a physical surface, derived from its
atmosphere, hydrographics, size, and temperature. The same world always renders the same way.

### Viewing one world

**Ctrl + Click** a hex to open World Details, then click **◎ VIEW WORLD IMAGE** at the top of the
panel. This shows the world as a pair of hemispheres — a globe view.

The button appears only for worlds with a surface to render (size greater than 0). Bodies other
than the mainworld have their own image buttons inside the **System** accordion, so you can view
any planet or moon in the system the same way.

### Flat maps and downloading

From the globe view, click **Open Map** for a full flat map of the world, with four projections
to choose from:

- **Sinusoidal** (the default)
- **Mercator**
- **Mollweide**
- **Diamond**

Switch freely between them — the terrain is identical, only the projection changes. The map is
captioned with the world's name, hex ID, and UWP.

If the world has [places](#15-how-do-i-add-starports-cities-and-other-places-to-a-world), they
appear on both the globe view and all four flat projections. **Show places** (ticked by default)
toggles them on and off, and **Show GM-only places** (unticked by default) reveals GM-only
places. Where several places share the same spot, names are left off to avoid clutter, and a note
warns you if Mercator or Diamond cannot show a place near the poles or edges.

**Download Map** saves the current view as a JPEG named after the world, matching what you see on
screen — with or without places, and with GM-only places included only while **Show GM-only
places** is ticked.

### Bulk export

**Settings → Import / Export → Export Wiki** generates images for an entire subsector at once and
packages them into the Obsidian vault or HTML website. Tick **Include world images** and a
**World Image Projection** dropdown appears, offering **Globe (Hemispheres)** plus the same four
flat projections. **Skip airless worlds** (on by default) leaves out worlds with atmosphere 0 and
hydrographics 0. Separately, **System Images** adds a System Sheet, an orrery, or both for each
system.

### Tuning the look

**Settings → Visual Options → World Image Generation** affects every world rendered afterwards:

- **World Look** — which version of the terrain this map is drawn with. New maps start on the
  current look; an older map keeps its own until you upgrade it. See
  [World looks](#world-looks) below.
- **Use Climate Codes** — v2 and v3 maps only; on for new maps, off for maps saved before v0.18.2.
  On v4 climate codes are always on and the box is hidden.
  See [Do trade or climate codes change a world image?](#do-trade-or-climate-codes-change-a-world-image) below.
- **Advanced** (folded away):
  - **Continental Definition** (default 0.55) — how sharply land masses separate from ocean
  - **Coastline Complexity** (default 0.45) — how intricate the coastlines are

### Going closer

For a zoomed-in view of a patch of the surface rather than the whole globe, see
[regional surface maps](#14-how-do-i-get-regional-surface-maps). You can also click a world in the
orrery to see it as a rotating globe (see [Zooming down to a world](#zooming-down-to-a-world)).

### Changing a world map

**Edit Terrain (T5 Grid)**, on the globe view and the flat map, opens the world as a T5 world
map. Choose a terrain symbol for any hex, click **Update World Image**, and the app draws a new
world from your map. See [question 23](#23-can-i-change-a-world-map).

---

## 14. How do I get regional surface maps?

A regional map zooms in on one patch of a world's surface and draws it as a survey sheet — shaded
relief inside a graticule, with a scale bar, compass rose, terrain key, a globe locator inset and a
survey ID in the footer. The window is fixed at roughly 120–220 km across depending on the size of
the world, so a sheet is always at the same regional scale.

Like the world image, the terrain is derived from the world's UWP and the map seed, so the same
world always produces the same landscape. Changes you've made to a world map (see
[question 23](#23-can-i-change-a-world-map)) don't show on regional
maps yet.

### Opening one

**Ctrl + Click** a hex to open World Details → **◎ VIEW WORLD IMAGE** → **Open Map** → **Regional
Maps →**, at the right-hand end of the projection row.

This works from any body's world image, not only the mainworld — open a moon or an outer planet from
the **System** accordion and its flat map carries the same button.

You can also get there from the orrery: click a rocky world to open its globe, turn the globe to
the area you want, and click a spot, or one of the world's places. The regional map opens centered
there (see [Zooming down to a world](#zooming-down-to-a-world)).

### Moving around

A regional sheet opens on the world's **first visible (non-GM-only) place**, or at `0°, 0°` when
there is none. From there you can move around in three ways:

- **Drag the sheet** to pan. The terrain is anchored to the world, so the ground under the cursor is
  the same ground wherever you drag it — panning reframes the view, it does not generate a new
  landscape.
- **Click the small world map** under **LOCATION** to open the full-world locator. This is a large
  map of the whole planet showing a 30° graticule, your places, and the current survey window as a
  red reticle. Latitude and longitude are read out at the bottom right as you move the cursor.
  Click anywhere on the map to place the survey window there and close the locator — or type a
  **Lat °N** (`-90` to `90`) and **Lon °E** (`-180` to `180`) in the bottom bar and click **Go**
  (or press **Enter**) to jump to exact coordinates. **Esc** or **Close** backs out without moving
  anything.
- **Click Go** beside any entry in the **PLACES** list (see
  [question 15](#15-how-do-i-add-starports-cities-and-other-places-to-a-world)) to jump straight to
  that place.

The small map is a preview, not a picker. At 200 pixels for 360° of longitude, one of its pixels is
roughly the width of the entire survey window — which is why clicking it opens the large map rather
than jumping straight to a location.

There is no zoom, deliberately. Landform size and steepness are properties of the planet rather than
of the framing, so magnifying the window changed almost nothing you could see.

### What the controls do

| Control | Effect |
|---|---|
| **Resolution** | Fast / Balanced / Detailed. Sharpness and render time only — the terrain is the same. |
| **Sun angle °** | Height of the sun, 5 to 85. A low sun throws long shadows and exaggerates relief. |
| **Rivers & lakes** | Traces a drainage network, cuts channels into the terrain, and fills the basins that hold standing water. One box governs both — switching it off takes the lakes away with the rivers. |
| **Feature labels** | Names the landforms on the sheet. |
| **Cartographic frame** | The survey-sheet furniture. Untick it for the bare terrain plate. |

### Why is Rivers & lakes greyed out?

Because it could not do anything, and the box says which reason applies:

- **"Not available on the v1 Classic world look"** — rivers and lakes need a Tectonic look, so
  upgrade the map under **World Look** (see [World looks](#world-looks)).
- **"This world has no surface water"** — hydrographics 0. There is nothing to drain.

### Where are the cities, roads and starports?

Nothing built is generated automatically — a regional map draws natural landscape and names
physical landforms only. To put **starports, cities, bases, ruins and other sites** onto a world,
add them as **Places** (see
[question 15](#15-how-do-i-add-starports-cities-and-other-places-to-a-world)). Roads and street
grids are not drawn.

### World looks

**Settings → Visual Options → World Image Generation → World Look** picks which version of the
terrain a map is drawn with, for world images and regional maps alike. Each look is numbered:

- **v1 Classic** — the original terrain. Every world looks exactly as it always has, and there are
  no rivers or lakes.
- **v2 Tectonic** (v0.18) — a plate model, producing linear mountain ranges, trenches and rift
  valleys. It also brings green vegetation to warm, wet, breathable worlds and a distinct
  cold-desert palette to frozen dry ones, and adds rivers and lakes to regional maps.
- **v3 Tectonic (corrected)** (v0.19.0.2) — v2 with regional maps drawn from the same terrain as
  the world image, so coastlines, seas and land line up; lakes stay in their basins, and suggested
  sites keep off snow and polar ice. World images look the same as on v2.
- **v4 Flowing rivers** (v0.21.0) — v3 with rivers that always run downhill, never climbing over
  a ridge. How far they get depends on the world's hydrographics, as on Earth: on a wet world
  rivers cut gaps through the hills and run on to the sea (through lakes on the way), while on a
  dry one they can end in a salt flat or a lake with no outlet. No lake stands above its shore.
  Climate codes are always on, and an MgT2E world tidally locked to its star is split into Baked,
  Twilight and Frozen sides (see below). Lakes are somewhat smaller than on v3; world images change
  only where climate codes apply or on those locked MgT2E worlds. This is the current look. How rivers and lakes are made, and the
  decisions behind v4, are explained in [river_faq.md](river_faq.md).

World images are never stored — they are recomputed from the seed every time you look at one — so
changing the look changes every world on the map. That is why the look is saved with the map
rather than with the browser: a file always reopens on the look it was saved with, and a map
saved before v0.18 reopens on **v1 Classic**. **A released look never changes**, so a map stays
exactly as you left it.

A new map starts on the current look, and only the current look is offered for it. An older map
offers its own look and the current one, with an **Upgrade** button. Upgrading asks first, because
it redraws every world on the map and rebuilds the ground under any places, which are then marked
with **⚠**. Until you save, you can switch the map back to the look it was opened with.

### Do trade or climate codes change a world image?

Trade codes do not. Codes such as De, Ic, Wa and Va come from the same Size, Atmosphere and
Hydrographics digits the image is drawn from, so the image already agrees with them.

Climate codes can, for **T5 worlds on Tectonic** with **Use Climate Codes** ticked (always, on
v4). T5 records no
temperature, so without the box every T5 world is drawn as Temperate. With it, the world's climate
code stands in: **Tr** or **Ho** draws it Hot (almost no polar caps), **Tu** or **Co** Cold (large
caps), and **Fr** Frozen (any seas frozen solid).

A **Tz** world (a planet tidally locked to its star) with an atmosphere is split as T5 describes it:
desert **Baked Lands** on the side facing the star (its old seabeds become dry basins), ice-bound
**Frozen Lands** on the far side (its seas become ice fields), and a **Twilight** ring 1,000 km wide
between them that keeps its normal seas, coasts and land. The Baked side is the lit western half of
the world image, and there are no polar caps. Regional maps follow the location: one on the Baked side is
a desert survey, one on the Frozen side an ice survey. **Lk** (locked) moons are not split — T5 gives
satellites no Twilight Zone. Other editions
already draw from their own temperatures, so the box does not change their climates.

On the **v4** look, an **MgT2E** planet tidally locked 1:1 to its star (a twilight-zone world;
MgT2E has no trade code for it) with an atmosphere is split the same way, but its twilight band is
worked out from the world itself, following the World Builder's Handbook: the Baked Lands start
where the star's disk, raised by the air's refraction, stops setting (about 1° past the
terminator for an Earth-like world), and the Frozen Lands start where astronomical twilight ends
on the far side (about 19° for an Earth-like world, wider for a warm, low-gravity or large world,
narrower for a cold, dense or small one). Moons locked to their planet are not split, and maps on
v1 to v3 never split MgT2E worlds.

The box also stops a frozen world that has an atmosphere, in any edition, from being drawn with
craters; craters are kept for airless worlds.

The box is saved with the map. A map saved before v0.18.2 reopens with it unticked, so its worlds
look exactly as they did; a new map starts with it ticked. It is hidden on a **v1 Classic** map,
which never uses trade or climate codes.

### Do regional maps appear in exports?

Yes — **Export Wiki**, in both its Obsidian and HTML formats, adds a **Regional Surveys** section
to any world whose image is exported and that has
[places](#15-how-do-i-add-starports-cities-and-other-places-to-a-world), with one full survey sheet
per place. Each sheet is named after its place and shows that place's marker along with every other
visible place that falls inside the window.

Sheets follow the **Include world images** toggle and obey fog of war on the same terms. In a
**Players** export, **GM-only places** get no survey sheet and are left off every other sheet.

### Saving a single sheet

**Download PNG** saves the sheet as displayed, named after the world and its coordinates — with
visible places included, and GM-only places left out unless **Show GM-only places** is ticked.

### One of my places has turned amber (⚠)

The terrain underneath that place has changed since it was set down — either the map's **Generation
Seed** changed, or the map's **World Look** was changed. A place stores a latitude and
longitude rather than a picture, and the surface is rebuilt from the seed every time you view it, so
the coordinates are still valid while the ground beneath them no longer looks the same. Hover the
place in the list for the exact reason, then edit it to move it (saving new coordinates re-anchors
it; renaming alone keeps the warning) or delete it.

### Is any of this from a rulebook?

No. No Traveller edition publishes tables for surface topography, so the terrain is invented rather
than rolled. What constrains it is the world's own UWP — size, atmosphere, hydrographics and
temperature all steer the result, and the sheet's data block quotes them.

---

## 15. How do I add starports, cities and other places to a world?

Open any world's **Regional Maps** panel (see
[question 14](#14-how-do-i-get-regional-surface-maps)) and use the **PLACES** section on the right.
You can add as many named places as you like to any planet or moon with a surface — all of them are
saved inside the map (`.json` and browser autosave) and show up on the regional sheet, the small
globe, the full-world locator, the globe hemispheres, all four flat world maps, and the rotating
globe you reach by zooming in from the orrery, where clicking a place opens its regional sheet.

### Adding places

- **On the regional sheet:** click **Add place**, then click the exact spot on the terrain where
  the place sits.
- **Across the whole world at once:** open the full-world locator (click the small globe under
  **LOCATION**), click **Add place**, and click anywhere on the planet. The locator stays open
  behind the dialog so you can drop several rough places in one visit, then use **Go** later to
  refine their exact spot on the regional sheet.

Each place has:

- **Category** — 19 built-in categories across settlements, starports, military/research bases,
  ruins, and natural landmarks (such as Starport, City, Naval Base, Ruin, or Peak), plus any
  custom categories you create
- **Name** and optional **Note**
- **Capital** — available for cities and towns; draws a ring around the marker
- **GM only** — hides the place from players (see below)
- **Latitude °N** and **Longitude °E** — pre-filled from where you clicked, and editable by hand

### Managing places

The **PLACES** list shows every visible place on the world, with a category filter dropdown above
it. Each row has three buttons:

- **Go** — centers the regional sheet on that place
- **✎** — edits the place's details or coordinates
- **×** — deletes it (with a confirmation)

### Custom categories

Click **Custom categories…** (under **Add place**, or the **…** button beside Category when adding
or editing a place) to create your own categories with a **Name**, **Icon**, and **Colour**. Custom
categories are shared across every world on the map and saved with it. A category that any place
still uses cannot be deleted until those places are moved to another category or removed.

### GM-only places

Tick **GM only** on a place to mark it as referee-only. **Show GM-only places** resets to **off**
every time you open a regional sheet or world image, so secret sites stay off screen and out of
**Download PNG** / **Download Map** until you deliberately turn it on. The orrery's rotating globe
has its own **GM-only places** box, also unticked each time it opens; a regional sheet opened from
the globe while that box is ticked starts with **Show GM-only places** on. In **Export Wiki →
Version: Players**, GM-only places get no survey sheet and are left off every other sheet.

### What happened to my pinned sites from an older map?

Maps saved before v0.20.0 with pinned survey sites open automatically with each pin turned into a
**Point of Interest** place at the same latitude and longitude, keeping its name (or `Site 1`,
`Site 2`, and so on when it had none). You can rename, recategorise, or delete a converted place
like any other — a deleted one stays deleted on reload — while the file keeps the original pin data
untouched for older versions of the app.

---

## 16. How do I draw borders and regions?

There are two kinds of map overlay, and both work the same way: select hexes, then assign them.

- **Borders** are political boundaries, drawn as a coloured outline around the hexes in them.
- **Regions** are named areas (clusters, reaches, provinces) shaded in behind the hexes.

### Assigning hexes

Select the hexes (**Shift + Drag**, **Ctrl + B** for a subsector, **Ctrl + S** for a sector),
then right-click → **ASSIGN**:

- **Assign Border**: pick a border slot, or **Clear Border** to take the hexes out of whatever
  border they're in. There's always one unused slot at the end of the list; assign to it to start
  a new border.
- **Assign Region**: works the same way for regions. A single world's region can also be set from
  the **Region** dropdown in World Details.
- **Assign Allegiance** sets the allegiance code (for example *ImDd*) on every selected system.
- **Assign Background Color** tints the selected hexes. It obeys the **Hex Background Fill**
  toggle in the Filter Manager.

Every assignment can be undone with **Ctrl + Z**.

### The Border and Region Managers

**B** opens the **Border Manager** and **G** the **Region Manager** (also under right-click →
**MANAGERS**). Each row is one slot, showing how many hexes it covers. You can:

- type a new **name**
- pick a **colour**
- use the **eye** to show or hide it (**Show All** toggles every slot at once)
- use **C** to remove every hex from it while keeping the slot
- use **×** to delete it (you're asked to confirm, and Ctrl + Z brings it back)

OTU imports bring in travellermap's borders and regions automatically (see
[question 4](#4-can-i-download-otu-systems)), and **Import Metadata (.xml)** adds them to a map you
already have. **Settings → Visual Options** controls how they look: **Fill Border Territories**,
**Show Border Names**, and **Show Region Names**.

### Moving a border or region name

A name is placed automatically in the middle of its area. To put it somewhere else, hold **Alt**
and drag the name. With Alt held over a name, the pointer changes to show it can be moved. A
plain drag still pans the map.

A name you've moved stays where you put it when you pan, saves with the map, and comes back when
you open the file. **Ctrl + Z** undoes a move. To hand a name back to automatic placement,
right-click it and choose **RESET NAME POSITION**.

In HTML and Obsidian exports, a name you've moved appears once, on the map of the subsector it
sits in. A name you haven't moved appears on every subsector map its area touches, as before.

A name too small to read at the current zoom isn't drawn, so zoom in to grab it.

---

## 17. How do I filter and colour the map?

Press **F** (or right-click → **MANAGERS → Filter Manager**) to open the **Filter Manager**.

### Filtering

Set criteria in the accordion sections:

- **Physical & Social (UWP)**: system name, each UWP digit, total population, trade codes
- **Stellar Info**: class, type and subtype, optionally for the primary star only
- **Polities**: allegiance and region
- **Zones Belts GG**: belts, gas giants, travel zone
- **Advanced Data**: T5 Importance, WTN, GWP, gravity, temperature

Systems that don't match are hidden, and the footer shows how many match. **Clear** removes the
filter. **Shift + F** hides the filter for a moment without losing it, then brings it back. The
filter also decides which worlds the **Custom Network** route generator connects (see
[question 12](#12-how-do-i-create-automated-routes)), and a [jump map](#22-how-do-i-make-a-jump-map)
treats a hidden world as an empty hex.

### Styling rules

The **Advanced Styling Rules** panel turns a filter into a lasting style: a primary colour, a ring
colour, an icon shape, the name in italic or underlined, and an optional hex background fill.
**Apply as New Rule** adds it to **Active Styling Rules**, which are applied in order. For
example, you can draw every high-population world in red with a ring. Use **Export** and
**Import** to save a rule set to a file and reuse it on another map.

Fill in **Legend Name** before applying to give the rule a name for the
[Map Legend](#is-there-a-map-legend). To name or rename a rule already in the list, click its
pencil, type, and press Enter. Clear the name to remove it. A rule with no name is keyed by its
filter description.

---

## 18. How do I make a players' version?

Give each system a **disclosure level**, then export with **Version: Players**. The export then
holds exactly what the players' characters know, and nothing more.

### The levels

From least to most disclosed:

| Level | Players see |
|---|---|
| **0: Unknown** | Nothing. The hex is blank, with no dot, no page, and no index row. |
| **A: Star Present** | The star(s), travel zone, allegiance, and region |
| **B: Stellar Details** | + spectral type, luminosity, mass, and star orbits |
| **C: Gas Giants** | + whether there are gas giants |
| **D: System Layout** | + world count, belts, orbits, body types, and the name |
| **E: Physical Data** | + size, hydrographics, atmosphere, and temperature |
| **F: Population & TL** | + population, tech level, biosphere, and economy |
| **G: Full UWP** | Everything: UWP, starport, government, socioeconomics |

A system that has never been set counts as **Full UWP**. That way, maps made before this feature
existed export exactly as they did, but it also means **an unreviewed system gives everything
away**. To start from the other end, select the whole sector and set it to **Unknown** first.

### Setting levels

- **In bulk**: select hexes, then right-click → **ASSIGN → Assign Player Disclosure**.
- **System by system**: press **D** for the **Player Disclosure** window. It lists every system in
  the chosen sector and subsector with one column per level; click to set each one. A search box
  narrows the list, **Set all shown to** changes everything listed at once, and a warning counts
  the systems you have never set.

Changes can be undone with **Ctrl + Z**. Levels only affect the players' export; the map on your
screen always shows everything.

### The players' export

**Settings → Import / Export → Export Wiki → Version: Players** works with both the Obsidian and
HTML formats. Systems set to *Unknown* are left out entirely. Everything else, including the
subsector map and the system images, is drawn at that system's own level. The system's name
appears from **System Layout**, but its individual worlds keep generic labels ("World 2") until
**Full UWP**. The full System Sheet appears only at **Full UWP** (the orrery
is used below that), **referee notes are never included**, and **GM-only places** get no regional
survey sheet and are left off every other sheet. Look through the result before you
hand it out.

---

## 19. How do I change how the map looks?

**Settings → Visual Options** covers the map display:

| Option | Effect |
|---|---|
| **Hide systems without planets** | Hides star-only systems so only systems with worlds are drawn |
| **Show Subsector Borders** | The subsector grid lines |
| **Fill Border Territories** / **Show Border Names** | How borders are drawn (see [question 16](#16-how-do-i-draw-borders-and-regions)) |
| **Show Region Names** | Labels the regions |
| **White Background Mode** | Draws the map on a white background instead of the dark one |
| **Show Sector Names** / **Edit Sector Names** | Labels each sector, and lets you rename them on a grid laid out like the map |
| **Show Subsector Names** | Writes each named subsector's name across it while the map is zoomed out |
| **Ringed Gas Giant icon for Mainworld Gas Giant satellites** | Rings the gas giant symbol when the mainworld is a moon of a gas giant (see below) |
| **Show Map Legend** | Opens a movable key to the map's symbols and styling rules (see below) |
| **Default World Color** | The colour of a world dot when no styling rule applies |

The same section holds the **World Image Generation** settings (see
[question 13](#13-how-do-i-get-world-images)) and the **System Viewer** default start date.

### What do the gas giant symbols mean?

A small filled circle beside a world means the system has at least one gas giant. With **Ringed
Gas Giant icon for Mainworld Gas Giant satellites** ticked, the circle gets a ring when the
mainworld itself orbits a gas giant (it carries the **Sa** trade code). A mainworld that orbits
something else keeps the plain circle: a rocky planet, a planetoid belt, or in RTT a Chthonian.
So does a mainworld whose parent the map doesn't know, such as a world imported from
TravellerMap or typed in by hand. A system with no gas giants shows no circle, even if its
mainworld is a moon.

The setting is on for new maps and for maps saved before it existed. Untick it to show the plain
circle everywhere.

### Is there a map legend?

Tick **Show Map Legend** to open a small window keying every symbol and styling rule in use
anywhere on the map, not just the part on screen. Drag it by its title bar. It reopens where you
left it. Close it with its **×** or by unticking the box.

It has two parts:

- **Map Symbols:** the world dot, gas giants (plain and ringed), naval and scout bases, and Amber
  and Red zones. Each appears only if the map shows it somewhere.
- **Styling Rules:** each rule that visibly styles at least one world, by its Legend Name or, if
  it has none, its filter description. A rule that matches nothing, is switched off, or whose
  look a later rule completely overrides is left out. Routes, borders and regions aren't keyed.

Worlds hidden by the filter don't count, except while **Shift + F** shows them. In Development
view the map draws no symbols, so the legend says so instead. The setting saves with the map. It
starts off, and maps saved before it existed open without it. The legend doesn't appear in
exports.

---

## 20. What happens to my trade codes when I expand a system?

Every **EXPAND SYSTEM** in CT, MgT2E and T5 asks how to handle the mainworld's trade codes before
it builds anything. So does MgT2E **EXPAND SOCIOECONOMIC** on a hex that has no system yet. There
are three choices:

| Choice | What happens |
|---|---|
| **Keep codes, add placement codes** *(default)* | Existing codes are never removed. Codes that say where the world sits are obeyed: **Sa** makes the mainworld a moon, and in T5 so do **Lk**, while **Tz** and the climate codes (**Tr Ho Tu Co Fr**) move it to a matching orbit. Placement codes it doesn't already have are rolled and added. |
| **Keep codes exactly** | Nothing is added or removed, and the system is built to fit the codes. Without **Sa**, the mainworld is never a moon. |
| **Recalculate all codes** | Every code is rebuilt from the UWP and the new placement, which is how expanding worked before. In T5 this also rolls afresh whether the mainworld is a moon. |

The app remembers your last choice until you close the tab.

**Warnings in the dialog.** If a hex's codes don't match what its UWP would give (because you
typed codes by hand or edited the UWP, for example), the dialog lists that hex so you can decide
before expanding. It also warns when a world carries T5-only codes such as Lk or Tz and you expand
it in CT or MgT2E: those codes are kept but don't shape the system, so the results may look
unusual.

**Worlds imported from TravellerMap** carry T5 trade codes, placement codes like **Sa** included.
Under the default choice, an imported world marked Sa stays a moon in the system you generate for
it. This only affects the generated system. To get a world's *published* planets and moons, see
[Wiki-published systems](#wiki-published-systems-planets--moons) in question 4.

---

## 21. Where can I send feedback?

Bug reports, questions and suggestions are welcome. You can find me on the forums:

- **Citizens of the Imperium (COTI):** Bartleby
- **Mongoose Publishing forums:** bartlebyfosco

---

## 22. How do I make a jump map?

A jump map is an image of the hexes around one world: how far each neighbour is, and how many
jumps a ship with a given drive needs to reach it. Select **exactly one** hex (it can be empty)
and right-click → **JUMP MAP…**. A preview window opens with the map centered on that hex.

### The settings

| Setting | What it does |
|---|---|
| **Distance (1–12)** | How many hexes out from the center the map shows (default 4). |
| **Jump (1–12)** | The drive rating used to count jumps (default 2). |
| **Jump Numbers** | Puts the jump count on each world: the fewest jumps of up to that many parsecs from the center. The center shows **0**, and a world that can't be reached shows **—**. |
| **World List** | Adds a panel listing each world on the map with its name, hex, UWP and jump count. |
| **Radiating Highlight** | Shades the hexes in steps outward from the center, **By Jumps** or **By Distance**, in a colour you pick (five presets or any colour), at an **Intensity** from 15 to 100%. **Ring Borders** outlines each step. |

The preview updates as you change a setting. The app remembers your settings until you close the
tab, but they aren't saved with the map.

### How jumps are counted

Jumps go from world to world and never stop in an empty hex, so a world beyond a gap wider than
the drive rating is unreachable. The count uses the whole map, not just the part shown, so a
route may leave the map and come back. A world the **Filter** hides counts as an empty hex; press
**Shift + F** to show the hidden worlds again and they count as stepping stones too.

### Looking and saving

**Scroll** to zoom the preview, **drag** to pan, and **double-click** to see it at actual size.
The header buttons zoom, fit the whole image, show it at 100% or maximise the window.
**Download PNG** saves the image, named after the center world, its hex, the jump rating and the
distance (for example *Kidderminster_18_J_1226_J2_R4_jumpmap.png*). The image follows
**White Background Mode** (see [question 19](#19-how-do-i-change-how-the-map-looks)). **Esc**
closes the window. While it's open, the map's keyboard shortcuts do nothing.

---

## 23. Can I change a world map?

Yes. If you don't like the world the app drew, or you need a particular world for your campaign,
you can redesign it. The world is laid out as the classic Traveller 5 world map: 20 triangles of
hexes, each showing one T5 terrain symbol (Ocean, Mountain, Desert, Icecap and so on). Choose a
symbol for any hex you want to change, then click **Update World Image**, and the app draws a new
world that follows your map. Hexes you didn't change keep the terrain they had.

### Opening the world map

Open a world's image (**Ctrl + Click** → **◎ VIEW WORLD IMAGE**, or a body's image button in the
**System** accordion; see [question 13](#13-how-do-i-get-world-images)) and click **Edit Terrain
(T5 Grid)**. The flat map (**Open Map**) has the same button. It works for a world built by any
edition.

The map opens showing the world as the app drew it, turned into T5 symbols, so you start from what
you can already see. Bigger worlds get more hexes: each triangle's edge is as many hexes as the
world's Size, from 1 to 16. The header shows the world's Size, the triangle edge (**N**) and how
many hexes you've changed.

### The symbols

| Group | Symbols |
|---|---|
| Water | Ocean Depth, Ocean, Islands |
| Land | Clear, Woods, Rough, Mountain |
| Climate | Desert, Icecap |
| Special | Crater, Volcano |

Each symbol button also shows its T5 code. Hover a hex to see its ID, latitude and longitude, and
symbol.

### Changing hexes

- **Pick a symbol**, then **click** a hex to give it that symbol, or **drag** across several.
  **1 Hex** changes one hex at a time; **7-Hex Brush** changes a hex and its six neighbours.
- **Eyedropper**, or **right-click** a hex, picks up that hex's symbol.
- **Fill All** gives every hex the selected symbol (you're asked first), a quick start for a
  water world or a desert world. **Reset All** puts every hex back the way the app drew it.
- **Undo** / **Redo** (**Ctrl + Z** / **Ctrl + Y**) step through your changes.
- **Scroll** or **−** / **+** to zoom, and **middle-drag** or **Space + drag** to pan. The **100%**
  button resets the view.
- On a world tidally locked to its star, **Show Baked / Twilight / Frozen Zones** tints the map
  to show where those zones fall.

### Making the new world

**Update World Image** saves your map and redraws the world from it. Your changes blend into the
terrain around them, so a mountain hex becomes a mountain range rather than a hexagon, and
everything you didn't change stays exactly as it was. The new world appears wherever that world
is shown: its world image, the flat maps, the globe you zoom to from the orrery, the System Sheet
and the world images in **Export Wiki**. Other worlds don't change.

**Cancel** throws away the changes you made since opening the map. **Esc** does too, but asks
first if there are changes you haven't applied. While the map is open, the main map's keyboard
shortcuts do nothing.

> **Regional surface maps don't show your changes yet.** A regional map of a changed world (see
> [question 14](#14-how-do-i-get-regional-surface-maps)) still shows the app's own terrain, and
> says so in a note above the sheet.

### What happens to your changes later

- **They're saved with the map**, in the JSON file and the browser's autosave.
- **Ctrl + Z on the main map doesn't undo them.** Once you've clicked **Update World Image**,
  pressing Ctrl + Z on the hex map leaves your world map as it is. To undo changes, open the world
  map again, change the hexes back (or click **Reset All**), and click **Update World Image**.
  And if you set a hex empty or regenerate it by mistake, Ctrl + Z brings the world back with your
  changed map still on it.
- **Renaming a world in Edit System** keeps its changes. **Deleting a world** in Edit System
  deletes them.
- **Regenerating a system deletes its changes**, because the worlds that come back are new ones,
  even if they reuse the old names. A system that comes back identical (the same seed) keeps
  them, and so does **EXPAND SOCIOECONOMIC**. **Ctrl + Z** brings the old system back with its
  changes.
- **A change of Size** keeps the map your changes were made on.
- **If the map's Generation Seed or World Look changes**, the terrain around your changes is
  different, and an amber warning shows when you open the world map. Your changed hexes are kept;
  click **Update World Image** to apply them again.

To go back to the world the app drew, click **Reset All** and then **Update World Image**.

---

## 24. Does the app track me?

No. The live web app (the [GitHub Pages site](https://bartlebythecoder.github.io/traveller_magnus/hex_map.html)) sends an anonymous count each time the page loads, and each time you start a
generation from the right-click menu or a generation shortcut, recording only which edition and
generation type you chose (for example "MgT2E full system, bottom-up"). That is all: the counter
stores the date, what was counted and a running total.

- No IP addresses or browser details are stored.
- No cookies are set, and nothing is saved in your browser for counting.
- Your maps, world names and files are never sent.
- If your browser sends a Do Not Track or Global Privacy Control signal, nothing is sent.
- Any other copy (one you download, serve from your own computer or host elsewhere) never sends
  anything.

---

*This tool is an unofficial fan project and is not affiliated with Mongoose Publishing or
Far Future Enterprises.*
