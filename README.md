# As Above, So Below (v0.21.0)

**"As Above, So Below"** is a star system generator and sector management tool for the Traveller TTRPG. It provides a seamless transition between sector mapping and the granular physical reality of individual worlds and moons.
---
This tool is an unofficial fan project and is not affiliated with Mongoose Publishing or Far Future Enterprises. 
---

## 🚀 [Launch the Generator (Live Web App)](https://bartlebythecoder.github.io/traveller_magnus/hex_map.html)
*No download required. Runs directly in your browser via GitHub Pages.*

## 📖 Documentation
- **[FAQ](faq.md)** — creating systems and sectors, saving and sharing, editing worlds, images, and routes. Start here.
- **[Route Manager Manual](help_routes.md)** — every route type, parameter, and troubleshooting step in detail.

## 💬 Feedback
Bug reports, questions and suggestions are welcome. You can find me on the forums:
- **Citizens of the Imperium (COTI):** Bartleby
- **Mongoose Publishing forums:** bartlebyfosco

---

## Overview
This workbench allows Game Masters and world-builders to generate, import, and expand star systems using multiple generations of Traveller logic. Whether you are running a Classic Traveller campaign or a high-crunch Traveller 5 (T5) simulation, this tool ensures that your "expanded" systems remain 100% consistent with your sector-level data.

## Key Features
- **Multi-Era Engine:** Toggle between **Classic Traveller (Book 6)**, **Mongoose Traveller (2nd Edition)**, **Traveller 5 (T5)**, **RTT WorldGen** and **Architect of Worlds** expansion logic.
- **System Editor:** Build a system by hand or reshape a generated one — add and delete stars, worlds, gas giants, belts, and moons, seed individual UWP digits, and let the engine fill in the rest. Available for MgT2E, CT, and T5 systems.
- **Interstellar Connectivity:** Automatic generation of X-boat trade lanes based on world Importance {Ix} scores.
- **Manual Routing:** Draw and color-code custom routes directly on the hex map across nine independent route slots — XBoat, Trade, and Secondary are pre-configured; the rest are yours to name, colour, and key however you like.
- **Point-to-Point Route Builder:** Chart a route through any number of mandatory waypoints — reorder stops freely, see each one's name and hex ID, and have every route slot remember its setup so you can reopen and extend a route later instead of rebuilding it. Stops can be **clicked straight off the map** rather than typed, either one field at a time or by tracing the whole route: each click extends it, with the previous destination becoming a waypoint. Stops may also be **empty hexes**, for referees who let players jump into deep space.
- **TravellerMap XML Integration:** Import and export TravellerMap-format metadata XML files — load route networks from community sector files directly into your route manager, or export your routes for use with TravellerMap and other tools.
- **Full TSV Export Fidelity:** Sector exports now correctly populate Ix, Ex, and Cx extension fields for Mongoose-generated worlds, using the engine's own computed socioeconomic values.
- **Regions:** Define named regions in the Region Manager (**G**), then assign them per-system in World Details or in bulk via right-click → Assign Region. Regions can be outlined and labelled on the map, and filtered on across all engines.
- **Cross-Engine Stellar Filtering:** Filter worlds by star class, spectral type, and subtype across all five generation engines (Classic Traveller, Mongoose 2E, Traveller 5, RTT, and AoW).
- **Full System Generation:** Dynamic stellar classification, gravity derivation, and automated moon/satellite inventory.
- **Regional Surface Maps:** Zoom from a world image down to one patch of the ground — a printable survey sheet with shaded relief, coastlines, named landforms, a graticule, scale bar, compass rose, globe locator and a terrain key giving each material's share of the sheet. The window is fixed at the world's own scale (roughly 120–220 km across), drag to pan or click the locator to jump, and every world carries five site slots you can **pin** to places worth surveying. Terrain is derived from the world's UWP and map seed, so the same world always renders the same landscape. Each map is drawn with a numbered **World Look** (**Settings → Visual Options → World Image Generation**): new maps use the current **v4 Flowing rivers** look (a plate model with linear ranges, trenches and rifts, and rivers that always run downhill to the sea, a lake or a dry basin), and older maps keep the look they were made with, such as **v1 Classic** (the original terrain, unchanged), until you upgrade them.
- **Wiki Export (Obsidian or HTML):** Package a subsector as a cross-linked **Obsidian** Markdown vault — a page per system, star, world, and moon — or as a standalone **HTML website** with one page per system, a sortable and filterable system index, light/dark themes, and print-ready pages. The HTML version needs no server or software beyond a browser; unzip and double-click. Both include the subsector map and world images, with a choice of projection — Globe (Hemispheres), Sinusoidal, Mercator, Mollweide, or Diamond. Worlds with pinned sites also get a **Regional Surveys** section carrying a full survey sheet per pin.
- **Players' Version (Fog of War):** Give each system a disclosure level — from *Unknown* (it does not appear at all) up through star presence, stellar details, gas giants, system layout, physical data and population, to the full UWP — then export a players' wiki trimmed to exactly that. Worlds stay unnamed until fully surveyed, orrery images are redrawn to match, and referee notes are never included. Set levels in bulk via right-click → **Assign Player Disclosure**, or open the **Player Disclosure** window (**D**) to see every system's level at a glance, with unreviewed systems flagged. The subsector map is drawn to match — undisclosed systems simply are not on it.

## Usage
1. **Launch the App:** Click the [Live Demo](https://bartlebythecoder.github.io/traveller_magnus/hex_map.html) link above.
2. **Import Data:** Click the settings gear (top right) → **Import / Export** → **Import Sector (.tsv)** to load a standard TravellerMap file. The same panel offers **Import the Imperium** (35 sectors) and **Import the OTU Universe** (experimental, 128 sectors), both fetched live from travellermap.com.
    - **Save your work:** settings gear → **Map Files** → **Save Map JSON**. The browser keeps an automatic copy between sessions, but only the JSON survives a browser reset or moves between machines.
3. **Advanced Manual Routing:** Hold a route slot's shortcut key and drag between two adjacent hexes to draw a segment; repeating the drag over an existing segment deletes it. Slots are assigned keys **1–9** by default — **1** = XBoat (green), **2** = Trading (red), **3** = Secondary (yellow), **4–9** = spare slots. Names, colours, and shortcut keys are all editable in the Route Manager (**R**).
    - **Ctrl + Z / Ctrl + Shift + Z:** Undo and Redo cartography or expansion actions.
4. **View Details:** Use **Ctrl + Click** on any populated hex to open the **World Details** panel, which provides deep physical and socioeconomic breakdowns for the entire star system.
5. **System Viewer:** Zoom in with the scroll wheel; at maximum map zoom, one more scroll-in over a populated hex opens the animated orrery. Scroll out at full view or press **Escape** to return to the map.
6. **Bulk Macros:** Select a group of hexes (Shift+Drag) and use the right-click context menu or:
    - **Ctrl + Alt + M:** Full Mongoose 2E Generation sequence (includes system population).
    - **Ctrl + Alt + C:** Full Classic Traveller (Book 6) Generation sequence (includes system population).
    - **Ctrl + Alt + R:** Full RTT Generation sequence (includes system population).
    - **Ctrl + Alt + 5:** Full Traveller 5 (T5) Generation sequence (includes system population).
7. **Filter Control:** Use the **F Key** to **Open Filter Window** for advanced filtering and custom styling rules.
    - **Shift + F:** Temporarily suspend the filter so every world reappears, and press again to restore it. Your filter settings are untouched, and route generation keeps using the real filter regardless.

**Some quick notes on Importing the Universe**:
1) I have a one second wait time for each sector - so it takes a bit to load everything
2) Make sure to Save the JSON once you load it, so you never have to import it again - just load from your hard drive
3) It will be its most sluggish when zoomed out, and most responsive when zoomed in.
4) As of v0.8 this should be useable, though maybe sluggish, with older systems
5) Having all of these sectors loaded at once was not the intention of this program. I do, however, appreciate a challenge. So if you think you would enjoy working like this and have the right system for it, be my guest.

**Replacing Foreven**:
Want to replace any of these sectors with your own file?
1)  Mouse over the sector you want to replace (zoom in for smoother and better response results)
2)  Press Control + S to select the Sector (you should see it highlighted)
3)  Right Click->Populate->Manual Reset Clear (Note the sector # in the Clear Hex; 36 for Foreven)
4)  Click the settings gear in the top right and choose Import Sector .tsv
5)  Select your file - choose the sector number you noted (#36 for Foreven)

**Notes on Size Limits as of v0.8**:
1) 4GB RAM: Import the OTU Universe freely. Expand systems via WBH for 8-10 sectors before risk. Ideal use case: full OTU political/astrographic view (T5 only) with a handful of deep-dived WBH sectors.
2) 8GB RAM: The Imperium (35 sectors) fully expanded is viable. The full Universe expanded is not.
3) 16GB RAM: Half the Universe expanded is realistic for a patient user.
4) 32-64GB RAM: The full Universe expanded is theoretically possible.

---
## 📜 Changelog

### [v0.21.0] - 2026-12-07
1. **New — World Look picker:** Settings › Visual Options › World Image Generation now has one **World Look** list in place of the Tectonic/Classic switch and the "Corrected regional terrain" box, naming each look (v1 Classic, v2 Tectonic, v3 Tectonic (corrected), v4 Flowing rivers), offering an older look only when the open map uses it, and asking before an upgrade redraws every world.
2. **New — v4 Flowing rivers look:** on regional maps every river now runs downhill and never climbs over a ridge, cutting gaps through the hills to reach the sea on wetter worlds and ending in salt flats or lakes with no outlet only on drier ones, and no lake stands above its shore; new maps start on v4, and older maps keep their own look until you upgrade them.
3. **Improved — Climate codes on v4:** maps on the v4 look always draw T5 climate codes, so the Use Climate Codes box is hidden for them, while v2 and v3 maps keep the box as before.
4. **New — MgT2E twilight-zone worlds on v4:** an MgT2E planet tidally locked to its star now shows desert Baked Lands facing the star, ice-bound Frozen Lands on the far side and a Twilight band between them, its width worked out from the star's size, the air and the world's gravity and temperature, in world images, globes and regional maps on the v4 look.
5. **New — Dry washes on v4:** on the v4 look, a channel whose water ends in a dry basin inland, with no lake, sea or map edge to run into, is now drawn as a thin dashed dry wash that flows only after rain instead of a blue river that stops in the middle of open ground, which on wet worlds changes nothing and on very dry worlds turns most channels into washes.
6. **Improved — River widths on v4:** on the v4 look each river is drawn as wide as the ground it drains calls for, the same size on every map, instead of every map's biggest river being drawn at full width with a broad soft edge, so rivers are now roughly half as wide as before and look like rivers rather than long lakes, while older looks are unchanged.
7. **New — Earth-like MgT2E worlds (Ea):** add the trade code **Ea** to an MgT2E mainworld before **Expand MgT2E System** and the expand dialog asks for a life profile, then places the world at the centre of its star's habitable zone and gives it that profile, keeps Ea whichever trade-code option you choose, and lets you decide whether Ea worlds whose UWP doesn't qualify as Garden are made Earth-like anyway or expanded normally, without ever changing a UWP.
8. **Fixed — MgT2E star tides:** a star's tides on MgT2E planets and moons now follow the World Builder's Handbook formula, where they used to come out about 335,000 times too small, so newly generated worlds orbiting very close to their star now show the seismic stress and heat the book gives them.
9. **Fixed — MgT2E residual seismic stress:** an MgT2E world's residual seismic stress now adds one for each Size of each of its moons (up to 12) and rounds down before squaring, as the World Builder's Handbook says, where it added one per moon, which slightly changes the stress and temperature of some newly generated worlds.
10. **Fixed — Orrery bodies never overlap:** in the orrery's default view, worlds, moons, rings, belts and companion stars no longer sit on top of each other or on their star, because each star's worlds are now spread across the view and every orbit is pushed out just far enough to clear the one inside it, so zooming in opens up the gaps between orbits, while distances, periods and tooltips are unchanged, the true-scale Linear view can still overlap, and exported orrery images and GIFs use the new layout.
11. **New — FAQ link in Help:** the Help & Shortcuts panel now has a **Frequently Asked Questions** link under the version number that opens the FAQ in a new browser tab.
12. **Fixed — Life profiles and codes kept by the System Editor:** saving an MgT2E system in the System Editor now keeps its mainworld's hand-set or Earth-like life profile, its Ea code and, for a mainworld that is a moon, its Sa code in the map's trade codes, where the editor used to reset the profile and drop those codes.

### [v0.20.1] - 2026-12-04
1. **New — Zoom from the orrery to a world's globe:** scrolling in over a world or moon in the orrery follows it to the middle of the screen and draws it, its moons and its rings bigger as you zoom, until a rocky world or moon is big enough to open its rotating globe (a click opens it straight away), and scrolling out or pressing Escape returns you to the orrery just as you left it.
2. **New — Zoom from the globe to the regional map:** a world's globe appears almost at once, turns and tilts under the mouse to any latitude including both poles with the side facing you always in daylight, sharpens to full screen detail a moment after you stop moving it and zooms in until it fills the screen, and clicking any spot on it, marked by a crosshair showing its latitude and longitude, opens its regional sheet centred there, while closing the sheet takes you back to the globe.
3. **New — Breadcrumb trail:** the orrery, globe and regional sheet headers now show where you are as Sector › Subsector › System › World › Surface, and clicking an earlier step zooms back out to it, with Sector and Subsector returning to the hex map zoomed to fit that area.
4. **New — Anonymous usage count:** the live web app on GitHub Pages now sends an anonymous count when the page loads and when you start a generation, recording only the date and which edition and generation type you chose, with no IP address, browser details, cookies or map content, nothing sent when your browser asks not to be tracked, and nothing from any other copy of the app (see question 22 in the FAQ).
5. **New — Places on the globe:** a world's places now show on its globe with the same icons and names as on its regional sheet, a **Places** box in the globe's header hides them all when unticked, GM-only places stay hidden until you tick **GM-only places** in the globe's header, a red box under the crosshair shows the area the regional sheet will cover, and clicking a place opens its regional sheet centred on that place.
6. **Improved — A seamless step from the orrery to the globe:** as you scroll in on a rocky world or moon in the orrery, its flat coloured dot fades into the world itself, lit and facing you exactly as its globe first shows it, and the globe then opens from that very spot and size and glides into place, so there is no jump between the two views.
7. **Fixed — Taller orrery view:** the orrery's header no longer squeezes its instructions into a tall narrow column that took up a third of the screen, but shows the system on one line with its controls below, and the globe's header likewise stays on one line.

### [v0.20.0] - 2026-12-02
1. **New — World Places:** a new **Places** section on a world's regional sheet lets you add as many named places as you like, each in one of 19 categories such as Starport, City, Naval Base, Ruin or Peak, with an optional note, a capital mark for a city or town and a GM-only mark, all saved with the map, listed with a category filter and Go, edit and delete buttons, and marked with ⚠ when the world's terrain has changed since the place was set down.
2. **New — Places on the whole world:** places also show on the regional sheet's small globe and on the whole-world map it opens, where **Add place** lets you drop several rough places straight onto the world in one visit and refine them later on a regional sheet.
3. **New — Custom place categories:** **Custom categories…**, under **Add place** or beside Category when adding a place, lets you make your own categories with a name, an icon and a colour, saved with the map, and a category still used by any place cannot be deleted.
4. **New — GM-only places:** **Show GM-only places** is off each time a regional sheet opens, so GM-only places stay off the screen and out of **Download PNG** until you turn it on, and a players' export gives a GM-only place no survey sheet and leaves it off every other sheet, while places appear in the HTML and Obsidian exports only as those survey sheets.
5. **Improved — The generation seed is saved with the map:** a map saved from this version keeps the **Generation Seed** it was made with and puts it back in Settings when you open it, so its names, world images and places come out the same in any browser, while maps saved before this version still open under the seed you already have.
6. **Fixed — Reloading right after opening a map:** reloading or closing the page just after opening a map, undoing or importing no longer brings the map back empty, because the local autosave is now replaced in one step and an interrupted save keeps the previous copy whole.
7. **New — Places on the world image and World Map:** a world's places now show on its world image and on all four World Map projections (Sinusoidal, Mercator, Mollweide and Diamond), with a **Show places** tick-box (on when the view opens, hiding all places when unticked), names left off where several places share the same spot, a note when the Diamond or Mercator map cannot show a place, and **Download Map** saving the map as you see it — with or without places, and with GM-only places included only while **Show GM-only places** is on.
8. **Fixed — RTT mainworld survey sheets in exports:** the survey sheets of an RTT mainworld's places, and of its pinned sites in maps saved before this version, now appear in the HTML and Obsidian exports, where pinned sheets used to be left out because the export looked for them under the world's own name rather than the system name they were saved under.
9. **Fixed — Hand-set MgT2E life profiles:** typing a world's Native Life in the Hex Editor's MgT2E system now also sets its biomass, biocomplexity, biodiversity and compatibility to match, refuses anything that is not four hex digits, and keeps your profile when the system is generated again, where only the four-digit code used to change and a regenerated gas giant, belt or cold world reset it to 0000.
10. **Changed — Pinned sites become places:** a map saved with pinned survey sites now opens with each pin turned into a Point of Interest place at the same spot, named as the pin was or Site 1, Site 2 and so on when it had no label, and a converted place you delete stays deleted, while the file keeps its pins for older versions of the app.
11. **Changed — Simpler regional sheet:** a world's regional sheet no longer has the Sites list, its five suggested sites or the **Render** button, you move around the world with a place's **Go** button, a click on the whole-world map or a drag, the whole-world map's **Cancel** button is now **Close**, and the sheet opens on the world's first place that is not GM-only, or at 0°, 0° when there is none.
12. **New — A survey sheet for every place in exports:** the HTML and Obsidian exports now include a regional survey sheet for every place on a world whose image is exported, named after the place and marked with it and every other place it covers, so a map saved with pinned sites exports the same sheets under the same names, now with their places marked.
13. **New — Jump to coordinates on the whole-world map:** the regional sheet's whole-world locator now has **Lat °N**, **Lon °E** and **Go** controls along its bottom bar so you can type exact coordinates (or press Enter) to centre the survey window there directly.
14. **Fixed — Loading maps when browser storage is full:** loading a saved map or changing a setting no longer fails with a storage quota error when the browser's local storage is full, and expired TravellerMap download cache entries are now cleared automatically on startup (or evicted on demand if storage runs out).

### [v0.19.0.2] - 2026-11-28
1. **Fixed — Regional terrain now matches the world image:** on Tectonic maps, a regional sheet's coastlines, seas and land now line up with the world image you opened it from, where the two used to disagree; existing maps keep their current sheets unless you tick **Corrected regional terrain**.
2. **Improved — Survey site buttons:** the five suggested sites on a world's regional sheet now land on ground that matches the world image and avoid snowfields and polar ice, where they used to open many temperate worlds on solid snow.
3. **Fixed — Lakes held by their shores:** lakes on regional sheets now sit in their basins, where most used to stand higher than the river outlet cut through their shore.
4. **Improved — Terrain Model choice:** the **Use Classic World Images** tick-box in Settings is now a **Terrain Model** choice between **Tectonic** and **Classic**, each with its own description, with **Corrected regional terrain** under Tectonic, where the old box's note described the model in use and read as if ticking it would give you that model.

### [v0.19.0.1] - 2026-11-24
1. **Fixed — Star Derived Properties in the System Editor:** a star's **Derived Properties** group now stays open while you change its mass, luminosity, diameter, temperature or MAO, and clicking or tabbing to the next box leaves you in it ready to type, where the group used to close after every value.
2. **Fixed — Discard Changes asked twice:** choosing **Discard** after editing a system in the System Editor now closes the editor and puts the system back as it was in one step, where a second "Discard Changes?" box used to appear and stay on screen.
3. **New — Trade codes when expanding:** Expand System in CT, MgT2E and T5 (and MgT2E Expand Socioeconomics on a hex with no system yet) now asks how to treat the mainworld's trade codes — keep them and add only the codes its placement gives (the default), keep them exactly, or recalculate them all — so codes you typed are no longer lost and the system is built to fit them, with Sa making the mainworld a moon and a T5 climate code moving it to a matching orbit.
4. **Fixed — Old trade codes coming back:** changing an MgT2E mainworld's UWP in the Hex Editor and then expanding it no longer brings back the trade codes of its old UWP.
5. **Fixed — Hex Editor edits to a moon mainworld:** saving an expanded MgT2E mainworld that is a moon in the Hex Editor now changes that moon, where its new name, UWP and trade codes used to be written onto the system's first world instead.
6. **Fixed — MgT2E moon mainworld atmosphere:** an MgT2E mainworld that is a moon now keeps its UWP atmosphere and hydrographics all through generation, so its temperature and other details are worked out from the right atmosphere.
7. **Fixed — CT asteroid mainworld trade codes:** expanding a CT system whose mainworld is an asteroid belt now updates the trade codes shown for the hex as well.
8. **Fixed — T5 hex and system trade codes:** after a T5 Expand System the hex panel shows the same trade codes as the system, climate code included.
9. **Fixed — T5 Recalculate rerolls moons:** a T5 Expand System with **Recalculate all codes** now rolls afresh whether the mainworld is a moon, instead of keeping it a moon because an earlier expand left Sa or Lk in its codes.
10. **Changed — Expand System replaces the whole system:** Expand System in CT, MgT2E or T5 (and MgT2E Expand Socioeconomics when it builds a new system) now removes any other edition's system from the hex, including a wiki-published one, where it used to keep the old system hidden behind the new one or hide the new one behind the old, and its dialog now warns which systems will be replaced while every mainworld you imported or typed is kept.

### [v0.19.0] - 2026-11-19
1. **New — Wiki-published system data:** 85 systems published on the Traveller wiki (wiki.travellerrpg.com), cleaned into a snapshot taken 2026-11-16 and shipped with the app, can now be loaded as full T5 systems with their stars, planets, moons, rings and belts as published, then edited in the System Editor and exported like any other system.
2. **New — Wiki-Published System Data on import:** a new **Wiki-Published System Data (planets & moons)** checkbox in Import the Imperium, Import the OTU Universe, Import an OTU Neighbourhood and Custom OTU Import loads the wiki-published system into each imported world that has one, keeping the mainworld exactly as TravellerMap gives it and leaving every sector you did not import untouched.
3. **New — Import Wiki-Published Systems:** a new **Import Wiki-Published Systems** button in the import menu loads the wiki-published system into every world on the map whose sector, hex and name match one, including sectors imported from a .tsv file, and asks first before replacing any system that already has its planets and moons.
4. **New — Load Wiki-Published System:** right-click → **LOAD WIKI-PUBLISHED SYSTEM…** on one selected hex lets you choose any of the 85 wiki-published systems from a searchable list and puts it into that hex whole, its wiki mainworld included, while with several hexes selected it loads the matching wiki-published system into each of them.
5. **Fixed — Star names in the System Editor:** saving a system in the System Editor now keeps each star's own name instead of renaming it after its spectral type, and a T5 companion star keeps its own distance unless you move it to another orbit.
6. **Fixed — T5 gas giant sizes in the System Editor:** saving a T5 system in the System Editor now gives a gas giant that has no size yet one from its own class, so a Small gas giant can no longer come out with a Large size, and a gas giant marked as neither is saved as Small instead of Large.
7. **New — Import/Export hover text:** hovering over any button in Settings → Import / Export now explains what it does, including which imports erase the current map, and Import the Universe and Import a Neighbourhood are now called Import the OTU Universe and Import an OTU Neighbourhood.
8. **Fixed — Star luminosity in wiki-published systems:** stars loaded from a wiki-published system now show a luminosity worked out the same way as for stars in a generated T5 system, where they used to show "?".
9. **Fixed — Typed MgT2E atmospheres changing on Save:** an atmosphere you type into a world's or moon's UWP in the MgT2E System Editor now stays as typed when you save, where about one save in three changed it (a 6 to a 7, or to A, B or C on a hot world), and a hot world can still be marked as a runaway greenhouse while keeping your atmosphere.
10. **Fixed — Added MgT2E moons disappearing on Save:** a moon you add with **+Moon** in the MgT2E System Editor is now always kept when you save, where about four in ten disappeared or were swapped for a different moon, it is now placed inside its world's Hill Sphere with a warning when the world has little room for it, and it can no longer take another moon's name.
11. **Fixed — Moon room on tidally locked MgT2E worlds:** the System Editor now works out how much room a tidally locked MgT2E world has for moons from its final orbit, the same figure a newly generated map uses, so **+Moon** no longer squeezes a new moon in close or warns that such a world is crowded when it is not.
12. **Fixed — Typed MgT2E tech levels changing on Save:** a tech level you type into a populated world's or moon's UWP in the MgT2E System Editor now stays as typed when you save, where a Research Base, Military Base or Mining world could change it to the mainworld's, and the world still gets its classification.
13. **New — MgT2E rings in the System Editor:** a new **+Ring** button on each MgT2E world and gas giant adds a ring that is always kept when you save, each world's rings are listed with a ✕ to remove one, the hex panel now shows a world's ring count, and hovering a ring in the orrery names it and the world it circles.

---
*For a full history of changes, see the [Changelog](changelog.md).*

---
This tool is an unofficial fan project and is not affiliated with Mongoose Publishing or Far Future Enterprises. All Traveller trademarks and copyrights are used under fair use for fan-created content.
---
*Created by BIAS-CCR. Dedicated to the explorers of the Third Imperium and beyond.*
