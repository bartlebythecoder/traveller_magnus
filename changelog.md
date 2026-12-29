### [v0.24.0] - 2026-12-29
1. **New — Elliptical orbits in the orrery:** worlds and companion stars in MgT2E and Architect of Worlds systems now follow the elliptical orbits their eccentricity gives them, with the star off-center and each world moving fastest where it is nearest its star, and the **Distances** window measures from those same positions; a very stretched orbit crosses its neighbors' orbits wherever it really does, while worlds whose orbits don't cross still never overlap in the normal view.
2. **New — Tilt and spin the orrery:** hold the right mouse button and drag in the orrery to lean the view over and turn it, through edge-on and on round to straight below, or use the new **Tilt** slider, so worlds pass in front of and behind their star and rings circle their planets, with **Flat** returning to the view from straight above; a GIF records the tilted view, while exported orrery images stay flat.
3. **New — Worlds with real faces in the orrery:** rocky worlds and moons now show their own globe picture in place of a plain colored dot, gas giants are banded in the colors the System Sheet gives them, and each is lit on the side facing its star, with belts drawn as drifting rocks and a brighter star and sky behind; GIFs and exported orrery images take the new look too, except in a Players' Version below *Full UWP*, where they stay plain so they give nothing away.
4. **New — Inclined and retrograde worlds in the orrery:** an MgT2E world with an inclined orbit now leans out of the plane of the others by its recorded angle when you tilt the orrery, and **Distances** measures to where it really is (marked **~**, because the rules don't say which way an orbit leans), while a retrograde world now travels backwards round its star; hovering over either says so, and Edit System keeps both; such orbits are rare (about 1 system in 28 has an inclined one), so a new **Inclination (°)** box beside each world's eccentricity in System Details lets you see the angle and set it from 0 to 90 on any MgT2E world except a belt.
5. **New — Inclined stars in MgT2E systems:** secondary and companion stars now have their own **Inclination (°)** box (0 to 90) beside their eccentricity in System Details, and a star you give an angle leans out of the main plane in the tilted orrery and in **Distances**, carrying its worlds and any companion up and down with it; generated stars still share one plane, because the rules have no inclination for stars.
6. **New — Simple orbits in the orrery:** a **Simple orbits** checkbox draws every orbit as a plain circle in one plane, so no orbits cross, as before this version; it stays on until you untick it, GIFs and exported orrery images follow it, and the system itself, its hover details and its **Distances** keep the real orbits.
7. **New — Objects on orbits in the orrery:** an **Objects** button in the orrery lets you place your own asteroid, station, satellite, ship or other object on any named world's orbit (at L4, L5, L3, an angle you choose, or the spot you click with **Place on map**) or anywhere round a belt, where it keeps pace with what it shares the orbit with, shows its details when you hover over it, is listed in **Distances** (marked **◇**) and is saved with your map; a Referee HTML or Obsidian export draws them on its orrery image and lists them with their notes, a Players' Version leaves them out entirely, and **Show objects** hides them from the screen, GIFs and **Distances**.
8. **New — Trade code reminder in World Details:** changing a world's UWP digits without editing its trade codes now shows a warning under the **Trade Codes** box, because the codes don't change automatically.
9. **New — Regional maps follow your painted terrain:** terrain painted with **Edit Terrain (T5 Grid)** now shows on that world's regional maps, their small globe, locator map and feature names, and in the HTML and Obsidian exports, with coastlines, seas, woods, deserts, ice, craters, volcanoes and mountains where you painted them.
10. **Fixed — Painted land on Hydrographics A worlds:** land painted on a world with Hydrographics A now shows as the terrain you chose, where every kind of land used to come out as the same plain sand.

### [v0.23.0] - 2026-12-23
1. **New — Distances between worlds in the orrery:** a **Distances** button (or the **D** key) in the orrery opens a window listing how far every world is from the one you choose, in millions of kilometers (Mkm), changing live as the date moves and taking the shortest path round any star in the way, no closer than a distance you set from 1 to 100 star diameters (default 10); it is not available for RTT systems, which record no orbital distances.

### [v0.22.0] - 2026-12-18
1. **New — Edit World Image on a T5 Hex Grid:** an **Edit Terrain (T5 Grid)** button on both the World Image and Flat Map views projects any rocky world onto a classic 20-triangle icosahedral hex grid where you can paint continents, oceans, ocean depths, islands, mountains, hills, woods, deserts, icecaps, craters and volcanoes (with 1-hex and 7-hex brushes, eyedropper, Fill All, Reset All and undo/redo), and **Update World Image** blends your edits organically into the realistic world image across hemispheres, flat maps, the orbital globe, the System Sheet and HTML/Obsidian exports while leaving untouched areas and unedited worlds unchanged.
2. **Fixed — Planet sizes when zooming in the Linear orrery:** in **Linear (true scale)** mode, planets, moons and rings now stay at their normal 1× size while you zoom in to open up inner orbits — instead of ballooning huge before inner worlds separate — and only grow once you scroll over a world or moon to follow it smoothly into its globe.
3. **New — Jump Map image export:** select any single hex and right-click **JUMP MAP…** to preview and download a classic hexagonal jump-radius PNG centered on that hex with configurable **Distance (1–12)** and **Jump Number (1–12)**, plus optional **Jump Numbers** on each world (calculated across the full loaded map without jumping into blank hexes), a side-panel **World List** (Name, Hex, UWP and Jumps), and a configurable **Radiating Highlight** (By Jumps or By Distance, with custom color, intensity and jump-shell ring borders).
4. **Fixed — Smeared edges when browser zoom is below 100%:** zooming the browser page out (for example with Ctrl+mousewheel or Ctrl+−) no longer leaves permanent smeared trails along the right and bottom edges of the hex map, because each frame now resyncs the canvas backing buffer and clears/fills the full physical canvas in unscaled coordinates before applying the display zoom transform.

### [v0.21.1] - 2026-12-13
1. **Fixed — Changing a star's type in Edit System:** a star's new Type, Subtype or Class now saves in full and recalculates its mass, luminosity, diameter and temperature (keeping any you set by hand), where the subtype could stay at its old value under the new name and the star kept its old physics.
2. **Fixed — T5 stars in Edit System:** a T5 star whose type you change, or that you add with +Secondary, now gets its luminosity and diameter from T5's own formulas, the same as a generated T5 star, where it used MgT2E's tables and could show a different 100D jump limit.
3. **Fixed — HZCO after changing a star's type:** changing a star's Type, Subtype or Class in Edit System now recalculates the system's HZCO (CT's HZ Orbit) for the new star, keeping one you typed in while editing, where the old star's value stayed and kept the habitable zone and mainworld orbit where they were.
4. **Improved — Stars are changed in Edit System:** once a hex has an MgT2E, CT or T5 system, System Details shows its stars' type, mass and luminosity without letting you type over them (which changed nothing else in the system) and points you to Edit System, while the Stellar box shows the system's actual stars and stays editable for hexes that have no system yet.
5. **Fixed — Undo and redo in Edit System:** Ctrl+Z in Edit System now undoes only your last change and Ctrl+Y brings it back, where one Ctrl+Z undid your last two changes and Ctrl+Y could never restore the most recent one.
6. **Fixed — Regenerating one body in Edit System:** the ↻ button now gives the body a new roll each time you click it, keeping anything you set on it by hand and leaving every other body exactly as it was, where it used to leave the body unchanged.
7. **Fixed — System age after changing the primary star:** changing an MgT2E system's primary star Type, Subtype or Class in Edit System now rolls a new system age for the new star, keeping one you typed in while editing, where the old age stayed even when it was far longer than the new star can live.
8. **Fixed — New bodies changing before Save in Edit System:** a world, gas giant or belt you add in Edit System now keeps the UWP it gets on its first preview through later edits, until you change one of its seed digits, where adding another body could give it a different UWP before you saved.
9. **Fixed — Other bodies changing as you edit in Edit System:** adding, removing or resizing one body, or changing the mainworld, no longer re-rolls the atmosphere details, temperatures, tectonics, life profile and resources of every other body before you save, so what you leave alone stays exactly as it was.
10. **Fixed — Edit System in the right-click menu:** the menu now offers Edit System only on hexes holding an MgT2E, CT or T5 system it can open, where it also appeared on hexes with only a mainworld UWP (and did nothing when clicked) and on Architect of Worlds hexes (where it opened an editor that isn't ready for that edition).
11. **Fixed — Delete Star wording in Edit System:** the Delete Star? message now says "bodies" for more than one body, where it read "bodyies".
12. **Fixed — Hex name after the mainworld goes in Edit System:** when you delete the star the mainworld belongs to, or clear its ★MW flag, the hex now takes the name of the world chosen as the new mainworld, where it kept the old mainworld's name even when that world no longer existed.
13. **Fixed — Hex name of a new T5 system:** a T5 system made with Create System now names its hex after the mainworld, where the hex got a different name from the name list than the one the mainworld was given.
14. **Fixed — MgT2E HZCO in Edit System with a companion star:** when Edit System works out an MgT2E system's HZCO after you change a star, it now adds the light of a companion star orbiting the primary, as generation does, where it used the primary's light alone and could put the habitable zone up to nearly one orbit too close, changing worlds' temperature bands.
15. **Fixed — Temperatures after saving in Edit System:** saving an MgT2E system in Edit System, even with no changes, now keeps each world's own habitable zone from the stars inside its orbit, as generation sets it, where every world fell back to the system's habitable zone and a world beyond a second star, or around one, could change temperature band (for example Temperate to Cold).
16. **Fixed — MgT2E world images in System Details:** the VIEW WORLD IMAGE buttons and the World Image panel in System Details now take an MgT2E world's temperature from its actual temperature, as the System Sheet, orrery globe and exports do, so its ice caps match those views instead of following the world's orbital zone.
17. **Fixed — Water on MgT2E world images in System Details:** the VIEW WORLD IMAGE buttons in System Details now draw an MgT2E world's water from its UWP hydrographics digit, as the System Sheet, orrery globe and exports do, where a world with a little surface water (UWP digit 0) was drawn wet there and dry everywhere else.
18. **Fixed — Gas giant and belt counts after saving in Edit System:** saving an MgT2E system in Edit System, even with no changes, now keeps its count of gas giants and planetoid belts, where both dropped to 0, so the system's PBG in the TravellerMap sector export read 500 instead of 503 and gas giant and belt filters stopped finding it.
19. **Fixed — World UWPs from older saves in Edit System:** saving an MgT2E system from an older map in Edit System, even with no changes, now keeps the UWP of every world and moon as saved, where most worlds other than the mainworld got a new atmosphere, population, government, law level, tech level and starport each time.
20. **Fixed — Gas giants from older saves in Edit System:** saving an MgT2E system from an older map in Edit System now keeps each of its gas giants' size, diameter and mass as saved, where every one was turned into a large gas giant with a new diameter, which shrank the room for its moons and destroyed many of them, unless you pick a new size for it yourself.
21. **Fixed — World orbits from older saves in Edit System:** saving an MgT2E system from an older map in Edit System, even with no changes, now keeps every world at its saved distance from its star, and the Orbit # box now shows the world's real orbit number, where every world was moved, most of them much closer to the star, which changed their temperatures and destroyed many of their moons.
22. **Fixed — Saving in Edit System with no changes:** opening an MgT2E system in Edit System and saving it, or changing only some of its bodies, now keeps every body you didn't change exactly as saved, moons and the mainworld's bases included, where the first preview or save re-rolled every body's surface water, atmosphere, temperatures, life profile and rings, and could add or remove the mainworld's scout, naval or military base.
23. **Fixed — System details kept when saving in Edit System:** saving an MgT2E system in Edit System without changing its stars now keeps its orbital baseline and the forbidden zones its stars rule out, where they were reset each time.
24. **Fixed — Other belts around an asteroid-belt mainworld:** a new MgT2E system whose mainworld is an asteroid belt now gets other planetoid belts only when its roll for them succeeds, as in the World Builder's Handbook, where every such system got at least one more belt, so many now have none and show 0 belts in their PBG.
25. **Fixed — Asteroid-belt mainworlds counted as belts:** a new MgT2E system whose mainworld is an asteroid belt now counts it as one of its belts rather than one of its terrestrial planets, as in the World Builder's Handbook, so it no longer has one terrestrial world fewer than it rolled and its total world count includes the mainworld's belt.
26. **Fixed — Renaming a world in Edit System:** renaming an MgT2E world or moon in Edit System and saving now changes only its name, where it re-rolled that world's atmosphere, temperatures, life, bases and other details, and renaming a moon also re-rolled the world it orbits and all its other moons.
27. **Fixed — Adding a star in Edit System:** a Close, Near or Far star you add to an MgT2E system, or whose role you change, now goes to the first orbit of its role's range that has no world within its forbidden zone, as generation does, where it went to a fixed orbit and could sit among existing worlds; if every orbit is blocked it keeps the fixed one and tells you.
28. **Fixed — Changing a star's role in Edit System:** moving an MgT2E star into or out of the Companion role now recalculates the system's HZCO, as generation counts a companion's light, where the old value stayed and kept the habitable zone and world temperatures where they were; an HZCO you typed in is kept.
29. **Fixed — Changing a white dwarf's type:** changing a star from D (white dwarf) straight to an ordinary type in Edit System or Create System now sets its class back to V, where it stayed D and saved a star such as "K0 D"; a class D you pick yourself is kept.
30. **Fixed — White and brown dwarf names in Edit System:** a white or brown dwarf whose type you change now takes its new type as its name, where it kept a name such as "D D", "BD V" or "w D"; a star whose type you leave alone keeps its saved name.
31. **Fixed — Moons from older saves in Edit System:** changing a world or gas giant from an older map in Edit System now keeps every moon it was saved with, where a moon saved farther out than the World Builder's Handbook allows around its world was destroyed as soon as you changed that world; a world you move closer to its star still loses the moons that no longer fit.
32. **Fixed — Moon distances kept in Edit System:** changing a world or gas giant in Edit System now leaves its moons at their saved distances, where moons saved side by side on older maps were pushed apart and a moon on any map could shift slightly outward.
33. **Fixed — Extra moons rolled during Edit System:** editing a world or gas giant in an MgT2E Edit System session no longer rolls temporary extra moons or rings before discarding them, where those phantom moons could push a moon you just added to a different distance and shift the random rolls for that world's new rings or unlocked moon details.
34. **Fixed — Dragging worlds in Edit System:** dragging an MgT2E world or companion star inward or outward now inserts it into the target orbital slot and shifts the neighbours in between by one slot, where adding or subtracting 1 scrambled the order and could leave a world with a negative orbit or no distance.
35. **Fixed — Seeded UWP highlighting in System Details:** a non-mainworld body or moon whose UWP digits you seeded in Edit System now shows its UWP in the hand-set colour in System Details, where it only checked whether the whole UWP string had been edited there.
36. **Fixed — Undoing an Edit System save on the map:** pressing Ctrl+Z on the map after saving in Edit System or Create System now restores the system as it was before you opened the editor, where it used to restore the last previewed state instead.
37. **Fixed — T5 stars locked in System Details:** a T5 system's stars in System Details now display their type, decimal and class as read-only values with a pointer to Edit System, matching MgT2E and CT, where typing over them relabelled the star without recalculating its luminosity, habitable zone or world climates.
38. **Improved — CT captured planets movable in Edit System:** Classic Traveller captured planets in Edit System now have an editable Orbit # (accepting fractional orbits) and can be dragged and dropped to reorder like any other planet, recalculating their distance and orbital zone on save, where their orbit was previously locked.
39. **Fixed — T5 mainworld moons and BigWorlds kept on Save in Edit System:** saving a T5 system in Edit System now keeps all moons orbiting a planet mainworld (and any moons you add to it) as well as preserving BigWorld body types, where a preview or save used to delete the mainworld's moons and relabel BigWorlds as Terrestrial Worlds.
40. **Fixed — Orrery orbits flipping inside out when zooming out:** zooming out of a busy system in the orrery now keeps its worlds and companion stars in their true inner-to-outer order, where shrinking the view past the star's clearance could flip the layout and draw the inner planets outside the outer gas giants.
41. **Improved — Space between orbits opens up as you zoom in:** zooming into the orrery now expands orbital distances faster than planets and moons grow, so the gaps between neighbouring worlds open up naturally instead of staying tightly packed while the worlds enlarge, while still smoothly handing off to a world's globe as you zoom close.

### [v0.21.0] - 2026-12-07
1. **New — World Look picker:** Settings › Visual Options › World Image Generation now has one **World Look** list in place of the Tectonic/Classic switch and the "Corrected regional terrain" box, naming each look (v1 Classic, v2 Tectonic, v3 Tectonic (corrected), v4 Flowing rivers), offering an older look only when the open map uses it, and asking before an upgrade redraws every world.
2. **New — v4 Flowing rivers look:** on regional maps every river now runs downhill and never climbs over a ridge, cutting gaps through the hills to reach the sea on wetter worlds and ending in salt flats or lakes with no outlet only on drier ones, and no lake stands above its shore; new maps start on v4, and older maps keep their own look until you upgrade them.
3. **Improved — Climate codes on v4:** maps on the v4 look always draw T5 climate codes, so the Use Climate Codes box is hidden for them, while v2 and v3 maps keep the box as before.
4. **New — MgT2E twilight-zone worlds on v4:** an MgT2E planet tidally locked to its star now shows desert Baked Lands facing the star, ice-bound Frozen Lands on the far side and a Twilight band between them, its width worked out from the star's size, the air and the world's gravity and temperature, in world images, globes and regional maps on the v4 look.
5. **New — Dry washes on v4:** on the v4 look, a channel whose water ends in a dry basin inland, with no lake, sea or map edge to run into, is now drawn as a thin dashed dry wash that flows only after rain instead of a blue river that stops in the middle of open ground, which on wet worlds changes nothing and on very dry worlds turns most channels into washes.
6. **Improved — River widths on v4:** on the v4 look each river is drawn as wide as the ground it drains calls for, the same size on every map, instead of every map's biggest river being drawn at full width with a broad soft edge, so rivers are now roughly half as wide as before and look like rivers rather than long lakes, while older looks are unchanged.
7. **New — Earth-like MgT2E worlds (Ea):** add the trade code **Ea** to an MgT2E mainworld before **Expand MgT2E System** and the expand dialog asks for a life profile, then places the world at the center of its star's habitable zone and gives it that profile, keeps Ea whichever trade-code option you choose, and lets you decide whether Ea worlds whose UWP doesn't qualify as Garden are made Earth-like anyway or expanded normally, without ever changing a UWP.
8. **Fixed — MgT2E star tides:** a star's tides on MgT2E planets and moons now follow the World Builder's Handbook formula, where they used to come out about 335,000 times too small, so newly generated worlds orbiting very close to their star now show the seismic stress and heat the book gives them.
9. **Fixed — MgT2E residual seismic stress:** an MgT2E world's residual seismic stress now adds one for each Size of each of its moons (up to 12) and rounds down before squaring, as the World Builder's Handbook says, where it added one per moon, which slightly changes the stress and temperature of some newly generated worlds.
10. **Fixed — Orrery bodies never overlap:** in the orrery's default view, worlds, moons, rings, belts and companion stars no longer sit on top of each other or on their star, because each star's worlds are now spread across the view and every orbit is pushed out just far enough to clear the one inside it, so zooming in opens up the gaps between orbits, while distances, periods and tooltips are unchanged, the true-scale Linear view can still overlap, and exported orrery images and GIFs use the new layout.
11. **New — FAQ link in Help:** the Help & Shortcuts panel now has a **Frequently Asked Questions** link under the version number that opens the FAQ in a new browser tab.
12. **Fixed — Life profiles and codes kept by the System Editor:** saving an MgT2E system in the System Editor now keeps its mainworld's hand-set or Earth-like life profile, its Ea code and, for a mainworld that is a moon, its Sa code in the map's trade codes, where the editor used to reset the profile and drop those codes.

### [v0.20.1] - 2026-12-04
1. **New — Zoom from the orrery to a world's globe:** scrolling in over a world or moon in the orrery follows it to the middle of the screen and draws it, its moons and its rings bigger as you zoom, until a rocky world or moon is big enough to open its rotating globe (a click opens it straight away), and scrolling out or pressing Escape returns you to the orrery just as you left it.
2. **New — Zoom from the globe to the regional map:** a world's globe appears almost at once, turns and tilts under the mouse to any latitude including both poles with the side facing you always in daylight, sharpens to full screen detail a moment after you stop moving it and zooms in until it fills the screen, and clicking any spot on it, marked by a crosshair showing its latitude and longitude, opens its regional sheet centered there, while closing the sheet takes you back to the globe.
3. **New — Breadcrumb trail:** the orrery, globe and regional sheet headers now show where you are as Sector › Subsector › System › World › Surface, and clicking an earlier step zooms back out to it, with Sector and Subsector returning to the hex map zoomed to fit that area.
4. **New — Anonymous usage count:** the live web app on GitHub Pages now sends an anonymous count when the page loads and when you start a generation, recording only the date and which edition and generation type you chose, with no IP address, browser details, cookies or map content, nothing sent when your browser asks not to be tracked, and nothing from any other copy of the app (see question 24 in the FAQ).
5. **New — Places on the globe:** a world's places now show on its globe with the same icons and names as on its regional sheet, a **Places** box in the globe's header hides them all when unticked, GM-only places stay hidden until you tick **GM-only places** in the globe's header, a red box under the crosshair shows the area the regional sheet will cover, and clicking a place opens its regional sheet centered on that place.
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
13. **New — Jump to coordinates on the whole-world map:** the regional sheet's whole-world locator now has **Lat °N**, **Lon °E** and **Go** controls along its bottom bar so you can type exact coordinates (or press Enter) to center the survey window there directly.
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

### [v0.18.3] - 2026-11-14
1. **New — Ringed Gas Giant icon:** a new setting under Settings → Visual Options rings the map's gas giant symbol only when the mainworld actually orbits a gas giant, so a mainworld that is a moon of a rocky world or of an RTT Chthonian, or whose parent is not known, now shows the plain symbol; it starts on for new and older maps, and turning it off shows the plain symbol everywhere.
2. **New — Map Legend:** a new **Show Map Legend** setting under Settings → Visual Options opens a movable window that keys every symbol and styling rule in use anywhere on the map (the world dot, gas giants, naval and scout bases, Amber and Red zones, and each styling rule that visibly styles a world), saved with the map, off for new maps and for maps saved before this version, and reopening where you last left it.
3. **New — Styling rule names:** a styling rule can now have a **Legend Name**, typed before **Apply as New Rule** or added later with the pencil beside it in Active Styling Rules, which the Map Legend shows instead of the rule's filter description.
4. **Fixed — Map symbols on unnamed worlds:** a world with no name, such as one imported from TravellerMap without a name or one whose name was cleared in the Hex Editor, now shows its gas giant, naval base and scout base symbols, and players' exports now show the gas giant symbol on hexes disclosed at the Gas Giants level, where it was missing.
5. **New — Movable border and region names:** hold Alt and drag a border or region name to put it where it reads best, and it stays there when you pan, saves with the map, can be undone with Ctrl+Z, and goes back to automatic placement with right-click → **RESET NAME POSITION**, while in exports a name you have moved appears once, on its own subsector's map.
6. **Fixed — Border and region names out of date:** a border or region name now moves, changes or disappears as soon as you assign, clear or rename its hexes, where it used to stay at its old place or under its old name until a hex was added to or removed from the map.
7. **New — Legend shortcut:** press **L** to show or hide the Map Legend, the same as ticking or unticking **Show Map Legend** in Settings.

### [v0.18.2] - 2026-11-10
1. **New — Use Climate Codes:** a new setting under Settings → Visual Options → World Image Generation lets a T5 world's climate code shape its Tectonic world image and regional maps (Tr or Ho draws it Hot, Tu or Co Cold, and Fr Frozen, with its seas frozen solid); it starts on for new maps and off for maps saved before this version, so their worlds look exactly as before until you tick it.
2. **Improved — Frozen worlds with air:** with Use Climate Codes ticked, a frozen world that has an atmosphere, in any edition, is no longer drawn with the craters of an airless moon.
3. **New — T5 Twilight Zone worlds:** with Use Climate Codes ticked, a T5 Tz world with an atmosphere is drawn as T5 describes it, with desert Baked Lands on the side facing its star, ice-bound Frozen Lands on the far side and a 1,000 km Twilight ring between them that keeps its seas and coasts, in its world image, flat map and regional maps alike.
4. **Fixed — Very large maps:** maps of roughly 500 MB or more can now be saved, generated in and undone, where all three used to fail with "Failed to save file" or silently do nothing, and maps big enough to save in parts are now split by size so no single part grows too large to write.
5. **New — Custom OTU Import:** a new **Custom OTU Import** button in Settings shows a scrolling map of the 400 TravellerMap sectors with world data in the Official Traveller Universe and up the Zhodani Core Route, and you drag a rectangle over the ones you want to import them onto a canvas of that size, with an estimate of the file size and download time, a warning to confirm above 128 sectors and a limit of 400.

### [v0.18.1.4.1] - 2026-11-08
1. **Fixed — hex grids on very large worlds:** exported world images of planets of size G and above, such as T5 Big Worlds, now show their hex grid in HTML and Obsidian exports, where it was missing.

### [v0.18.1.4] - 2026-11-08
1. **New — White Background images:** the System Sheet, the orrery and regional survey sheets now follow the White Background Mode setting, both in the app and in HTML and Obsidian exports.
2. **Fixed — White Background world images:** exported world images and downloaded flat maps now have a white background instead of a transparent one when White Background Mode is on.
3. **New — Subsector names:** right-click any hex and choose **ASSIGN → Name Subsector…** to name its subsector; names are saved with the map, and maps saved before this version load as before with none named.
4. **New — Show Subsector Names:** a new toggle in Settings → Visual Options draws each subsector's name large and diagonally across it, in the style of the sector names, and keeps it showing, fainter and behind the worlds, when you zoom in past the point where sector names disappear.
5. **New — Imported subsector names:** TravellerMap imports bring in each sector's published subsector names when the new *Subsector Names* option is ticked.
6. **Improved — Subsector names in exports:** HTML and Obsidian subsector pages show the name in their headings, while file names and links stay "Subsector A".
7. **Fixed — Chunked saves:** maps large enough to save in parts now keep their sector names, route slots, borders and regions when reloaded.
8. **Fixed — Sector names after a refresh:** loading a map file now updates the autosave, so refreshing the browser no longer brings back the previous map's sector names.
9. **New — Add Border:** a new **Add Border** button in the Border Manager adds an empty border whenever you want one, so you are no longer limited to five until they are all in use.
10. **Fixed — T5 Twilight Zone worlds:** planets in Orbit 0 or 1 now carry the Tz code instead of a Tropic, Tundra or Frozen code, matching their "Twilight Zone (Tz)" climate.
11. **Fixed — T5 locked moons:** a mainworld in a Close orbit around its planet now shows as tidally locked to it instead of "Undefined".
12. **New — T5 satellite orbits:** every T5 satellite now has an orbit from Book 3's Chart 2C (Close orbits Ay to Em, Far orbits En to Zee), shown as "Orbit: Dee (D)" in the orrery, the hex accordion, the System Sheet and HTML and Obsidian exports.
13. **Fixed — T5 Far mainworld orbits:** a mainworld in a Far orbit around its planet now gets a Far orbit instead of a Close one.
14. **New — T5 mainworld parents:** a mainworld that is a satellite now rolls whether it orbits a gas giant or a planet, as Chart 2C's GG? column says.
15. **New — T5 Close moons:** every other moon is now placed in a Close or Far orbit, and Close moons are tidally locked to their planet and carry Lk.
16. **Changed — T5 Sa code:** Sa now appears only on a mainworld that is a satellite.
17. **Changed — T5 generation:** because of these new rolls, a T5 system generated from the same seed now comes out differently; saved maps are not affected.
18. **Fixed — T5 gas giant count:** the PBG gas giant count now matches the gas giants actually in the system, including the one a mainworld orbits and leaving out any that could not be placed in an orbit.
19. **Fixed — T5 belt count:** the PBG belt count now matches the planetoid belts actually in the system, including a belt mainworld, instead of coming from a separate roll.
20. **Fixed — T5 Tropic, Tundra and Frozen codes:** a mainworld now gets Tr, Tu or Fr only when its size, atmosphere and hydrographics meet Book 3's Chart D as well as its orbit, so belts and most other worlds no longer carry them.
21. **New — T5 Hot and Cold remarks:** a mainworld one orbit inside the habitable zone that does not qualify for Tr now carries Ho, and one orbit outside that does not qualify for Tu carries Co.
22. **Changed — T5 Climate Zone:** a T5 world's Climate Zone now follows its climate code (Twilight Zone for Tz, Hot / Tropic for Tr or Ho, Cold / Tundra for Tu or Co, Frozen for Fr) and is blank when it has none, so moons no longer all read "Hot / Tropic" and maps saved earlier show the same.
23. **Fixed — T5 brown dwarfs:** a brown dwarf's habitable zone is now Orbit 0, where the generator had treated it as a B star with its habitable zone at Orbit 9.
24. **Fixed — T5 gas giants and belts:** gas giants and belts no longer show a Climate Zone in the hex accordion or in HTML and Obsidian exports (including maps saved earlier), and a belt mainworld no longer carries a Tz, Ho or Co code.
25. **Fixed — T5 repeatable generation:** generating a T5 hex again with the same seed now gives the same system every time, where its planets and moons used to change depending on what else had been generated that session.
26. **Changed — T5 Rotation:** a tidally locked T5 world's Rotation now reads "Tidally Locked to Star (no day/night cycle)" or "Tidally Locked to Parent (day = orbit length)", including in maps saved earlier, with any hand-typed Rotation kept as typed.
27. **Fixed — T5 System Editor moon mainworld:** a new moon set as mainworld in the System Editor now rolls Close or Far like any other moon (2D, 7 or less Close), where it was always Far.
28. **New — T5 climate for every world:** every T5 planet and moon now gets its own Chart D climate code (Tr, Tu, Fr, Ho or Co, with moons using their planet's orbit) and the matching Climate Zone, in newly generated systems and in any system saved again from the System Editor.
29. **Fixed — T5 System Editor moon order:** a moon set as mainworld in the System Editor now keeps its place in its planet's moon list instead of moving to the end.
30. **Fixed — T5 moons in the orrery:** T5 moons are now drawn in order of their orbit letter, Ay innermost to Zee outermost with Close moons inside Far ones, where they were drawn in list order and could show a Far moon inside a Close one.
31. **Fixed — export world image hex grids:** CT, T5 and RTT planet images in HTML and Obsidian exports now show their hex grid in the Sinusoidal and Diamond projections, and their regional survey sheets now use the planet's real size, where both treated every such planet as size 0.
32. **New — World Details from the right-click menu:** with one hex selected, the right-click menu now has a WORLD DETAILS entry beside EDIT SYSTEM that opens the same World Details panel as Ctrl+click, which still works.
33. **Changed — T5 size-0 planets:** a size-0 planet no longer rolls moons, though any moon you place on one in the System Editor is kept.
34. **Fixed — T5 orrery moon speed:** moons of a size-0 world no longer whip around it about a hundred times too fast.

### [v0.18.1.3] - 2026-10-19
1. **Improved — one System Sheet per star:** each sheet now shows only the bodies orbiting one star, so a companion's planets no longer appear among the primary's at the wrong distances.
2. **New — companion star sheets:** a companion with its own bodies is marked on the strip with a body count; click it (or use the star buttons above the sheet) to switch to its sheet, and **Home** returns to the primary.
3. **New — companion sheets in exports:** HTML and Obsidian exports add "Name (hex) Star B.jpg" for each companion with bodies, under the same *Full UWP* rule as the main sheet.
4. **Fixed — AoW:** planets are now filed under the right star in the orrery, sheet and exports (circumbinary disks with the first star of their pair), and each companion's distance is read from its own orbit.
5. **Fixed — AoW planet names:** newly generated planets take the letter of, and are listed in the accordion under, the star they actually orbit (a planet of star C was named "B-XII"); existing saves keep their names.
6. **New — animated orrery GIFs:** **GIF** in the system view records the orrery as an animated GIF using your current view, speed and display settings, for a length in seconds or one full orbit of the mainworld.
7. **New — Import a Neighbourhood:** pick any sector and import it with its eight neighbours onto a 3×3 canvas, with borders, regions and xboat routes joined up across all nine.
8. **Fixed — OTU import cache:** Import the Universe (and Import a Neighbourhood) no longer wipe their own 24-hour download cache, so a repeat import loads in under a second instead of re-downloading every sector.
9. **Fixed — route shortcut keys:** **b**, **g** and **d** can no longer be assigned as route shortcuts, since they open the Border, Region and Player Disclosure windows.
10. **Changed — Load Sector Solo 6** now asks before replacing your current map.

### [v0.18.1.2] - 2026-10-01
1. **New — choose your system images on export:** HTML and Obsidian exports can include the system sheet, the orrery, both or neither; players' exports still show the sheet only at *Full UWP*.

### [v0.18.1.1] - 2026-09-25
1. **New — System Sheet:** **System Sheet** in the system view opens a one-page image of the whole system (rendered bodies in orbit order, star details, planetary table, mainworld called out) with **Download PNG**; all five engines.
2. **New — System Sheet in exports:** HTML and Obsidian exports use the sheet (JPEG) in place of the orrery; players' exports show it only at *Full UWP* and keep the orrery below that.
3. **Changed — CT world images now use each world's temperature** in every view; about two in three will look different.
4. **Fixed — RTT:** gas giant hover no longer fails, moons show UWPs, Red-zone lunar mainworlds read Red.
5. **Improved — T5:** hovering a body shows its Orbit #.

### [v0.18.1] - 2026-09-24
1. **Fixed — survey sites pinned on a moon now reach your exports**, under **Regional Surveys**, withheld from players' exports exactly as the moon's own image is.
2. **Housekeeping — about 220 lines of unused river code removed** from the terrain engine; nothing you see changes.
3. **Improved — round-trip routes list and export in travel order:** a clean circular Point-to-Point route is numbered from your Start in the Route Systems panel and the CSV export, and a straight route now lists from the Start you typed.

### [v0.18.0] - 2026-09-20
1. **New — regional surface maps:** **Open Map → Regional Maps** renders a printable survey sheet of any patch of a world's surface, with five pinnable sites per world that save with the sector and appear in the HTML and Obsidian exports.
2. **New — Tectonic or Classic terrain:** **Settings → World Image Generation** chooses between plate-tectonic continents and the classic model; the choice saves with the sector, and older files load as Classic so nothing you have changes.
3. **New — round-trip Point-to-Point routes:** Start and End may be the same world; use two or more waypoints for a genuine loop.
4. **Improved — generating a route now asks before replacing the route already in that slot.**
5. **Fixed — the MgT2E System accordion no longer opens blank** on multi-star systems from pre-v0.14 sector files.

### [v0.17.5] - 2026-09-11
1. **New — routes can be added again:** The Route Manager has always started with nine routes and quietly topped itself up: whenever every route was in use, opening the window added an empty one to work with. What it would never do is add a **second** one, which meant deleting routes only ever worked in one direction. A map cut down to three routes, one of them empty, simply stayed that way — the top-up saw a free route, decided nothing was needed, and there was nothing anywhere to click. The map was stuck at three routes until all three were filled, and no amount of deleting helped, because deleting is what got you there. A new **+ Add Route** button at the top of the Route Manager adds one whenever you want one, however many you already have and whether or not any of them are empty. It arrives wearing the first of the nine standard route colours **not already on the map**, so a map whose routes have been deleted and rebuilt no longer comes back as a column of identical green, and carrying the lowest number key **1–9 not already in use** as its shortcut — deleting a route frees its key, so a rebuilt map gets its keys back rather than losing them permanently. The cursor is placed in the new route's name ready for you to type over it, and **Ctrl+Z** removes it again, exactly as it does a deletion. Routes added automatically get a colour and a shortcut key of their own in the same way, instead of always arriving green with no key
2. **Route Manager — a scrollbar appeared across the bottom, and the colour swatches were squashed:** Opening a route's automation — Custom Point-to-Point most obviously, because its panel is the tallest — made the Route Manager sprout a horizontal scrollbar along the bottom, and the delete cross at the end of each row disappeared under the edge. The window was 430px wide inside, but a route row needs **467px** before it will fit at all and **480px** to sit at its natural size: eleven controls and ten gaps between them. Every row was therefore already being squeezed below its own minimum, which is why the colour swatch — specified at 50px — was rendering as a **14px sliver** of colour that was hard to tell one route from another by. Opening an automation panel made the list tall enough to need a vertical scrollbar, that took away another seventeen pixels, and what had been a squeeze became an overflow. The window is now **520px** inside, which fits a row at its natural width with the vertical scrollbar present and room to spare. The colour swatches are back to their full size and are legible at a glance again, nothing is clipped, and there is no horizontal scrollbar. The extra width over the strict minimum is deliberate: scrollbar widths and font metrics differ from machine to machine, and a window that only just fits on one would start scrolling again on another
3. **"Continue existing route" could not be ticked on routes it should have accepted:** Fixed the Continue box sitting greyed out and unusable on a route there was nothing wrong with. Two separate faults produced the same dead tick-box, and a long route built in passes could easily hit both. **Continue demanded more of a route than it needed.** It required a route that runs cleanly from one world to another, when all it actually needs is somewhere to grow from. That is not a fussy distinction: Point-to-Point works out each leg of a route separately, so a route with waypoints routinely comes out as something the old test rejected. A leg that routes back through a world an earlier leg used leaves that world visited twice — likely on any waypointed route and close to unavoidable on a round trip, where the way home retraces the way out. A leg that doubles back on the one before it hands back connections the route already has, which are recognised and skipped, leaving the world you turned around at as a **third loose end**; a waypoint behind you produces exactly that. Both were refused, above a tooltip saying the route had "no single end to continue from" when it had two or three. Continue now asks only that the route is in **one piece** and has **at least one loose end**, and offers every end it has: the tick-box lists them, the pre-filled Start is one of them and can be changed to another, and picking a world that is not an end still refuses and now names all of them rather than two. A **closed loop** is still refused, because it genuinely has no end anywhere, and so is a route sitting in **disconnected pieces**, because continuing it would grow one piece and quietly leave the rest behind — that one now points at the link button, which is the tool for joining them. Nothing else was loosened: combining routes and listing a route in travel order still require an unbroken line, and the tooltip says so when a continuable route is one that will list alphabetically. **A route with more than two ends now has its saved setup cleared when you continue it**, rather than kept. Such a route is not a single run of stops, so no Start/waypoints/End can describe it; keeping the old setup would show stops in the builder that no longer match the map, and a later ordinary Generate would rebuild the route from them and silently replace what you had. Continue itself is unaffected — it reads the route from the map every time — and the message says when this has happened. **The box also went stale.** It was set once, when the automation panel opened, and never looked again, so any change to the route made with the panel still open left it describing the route as it used to be. Drawing segments by hand is the case that bites, and it is the natural thing to do when a route stops short of where you wanted it: open the panel on an empty route, draw the route on the map, and the box stayed greyed out insisting the route had no segments. It is now re-tested whenever the route changes, **without disturbing a tick you have already made**. If the route stops being continuable while the box is ticked — you clear it, or undo past it — the box unticks itself and your Start, End and waypoints are put back exactly as Continue found them, rather than a rebuild being run from the fields Continue had rewritten
4. **Point-to-Point reported more segments than it drew:** Fixed the completion message counting segments that were never added. A route is not allowed to hold the same connection twice, so when one leg doubles back along the leg before it — which is what a waypoint behind you produces — those connections are recognised and skipped. The message was counting the length of the paths it had walked rather than the connections it had actually written, so it counted the skipped ones too. Measured on a two-leg route that doubled back: the message announced **9 segments over a map showing 6**. It now reports what was really drawn, which also means a continuation that turns out to add nothing new is correctly treated as having added nothing rather than claiming a number
5. **Continuing towards somewhere the route already reaches said "no path found":** Fixed a continuation that adds nothing being reported as a failure to find a route. Continuing from one end of a route towards a world that route already passes through finds a perfectly good path — and then every connection along it turns out to be one the route already has, so none are added. The result was reported with the message used when no path exists at all, naming the Jump number, which sent you off to raise a jump limit that was never the problem. It now says plainly that the route already connects those two worlds, so there was nothing to add. Nothing is changed on the map either way
6. **Deleting the last spare route said it had worked and left the route there:** Fixed a route you deleted reappearing immediately, under a message telling you it had been deleted. The Route Manager used to top itself up to one spare every time it drew, and deleting the last spare is exactly the moment that leaves none — so the row was removed and re-created in the same breath. It came back with the **same number**, since the number just freed was the next one available, the same colour and the same shortcut key, which made it indistinguishable from the row that had just been deleted. Nothing was wrong with the deletion itself; there was simply a new route standing where the old one had been. With the **+ Add Route** button now providing routes when you ask for one, the automatic top-up is both unnecessary and directly opposed to what Delete is for, so the Route Manager no longer performs it: a route you delete stays deleted, and you can now empty the list completely and build it back up from nothing. It still runs after importing routes from a file or from TravellerMap, where an import can fill every route and you have not just asked for one to go away. Separately, a new route no longer takes a number that **segments** are still using — deleting a route removes its own connections, but a route loaded from a file into a route that was later removed could leave some behind, and the next route created would have silently arrived with those connections already drawn on it

### [v0.17.4] - 2026-09-01
1. **New — a Point-to-Point route can now be continued instead of rebuilt:** Building a route has always been all-in-one: you enter every stop, press Generate, and get the whole route at once. To add one more stop to a finished route you had to enter all of the old ones again and rebuild it from scratch — which discards any hand-editing and re-finds nineteen legs that were already exactly right. A new **Continue existing route** tick-box in the Point-to-Point builder changes what Generate does: instead of replacing the route in that slot, it **adds to it**. Tick the box and the Start is filled in with the world at the end of the route and the End is left blank for you; enter where you want to go next, add waypoints if you want several stops at once, and generate. **The rest of the route is not touched** — not re-searched, not redrawn, not altered in any way — so a route you have adjusted by hand stays exactly as you left it. The Start must be one of the route's **two ends**, and it can be either of them, so a route can be extended backwards from its beginning as well as onwards from its end; picking a world from the middle is refused with a message naming the two ends you can actually continue from. Because the route's saved setup grows with it, reopening the builder afterwards still shows the whole route in travel order, and a later ordinary Generate rebuilds all of it rather than just the last piece. **The box is off every time the panel opens**, so Generate always means "rebuild" unless you have just said otherwise — it can never quietly add to a route when you expected to replace one. It works on **any** route that runs from one world to another, including ones imported from TravellerMap, loaded from a route file, or drawn by hand; where there is nothing to continue the box is greyed out and says why. A continuation that finds no path leaves the route completely untouched, and one **Ctrl+Z** takes the whole continuation back off
2. **New — two routes that meet can be combined into one:** A long route often ends up built in pieces — one section imported, another traced on the map, a third generated — and there has been no way to make them one route. Every row in the Route Manager now carries a **link** button that offers the routes which join this one **end to end**, and folds the one you pick into it. The route you clicked keeps its **name, colour and shortcut key**; the other route's connections move across, take on that colour, and its now-empty slot is removed, freeing its shortcut for something else. **Only combinations that produce a single unbroken route are offered.** Two routes that meet in the *middle* of one of them are not offered, because the result would be a fork rather than a line; neither are two that do not touch at all. The check is made on **what the combined route would actually look like**, not merely on whether their endpoints match, so a pair that meets at one end but doubles back over itself elsewhere is correctly excluded too — and, less obviously, a route that exists in two separate pieces **is** offered when the route you are combining it into happens to bridge the gap between them. The link button is only lit when something is actually available, so you can see at a glance which routes can be joined without clicking anything. You are asked to confirm first, told where the two meet and how many connections will move, and the whole thing is undone with **Ctrl+Z** — including bringing the absorbed route's slot back with its name and shortcut key intact
3. **Filters appeared to still be applied after closing and reopening the application:** Fixed the map coming back filtered — most of your worlds missing — while the filter fields themselves were empty, so there was nothing on screen to explain what had happened and nothing to clear. Applying a filter records, on every world, whether that world is currently hidden; that record was being saved along with the rest of the map, while the filter *fields* that produced it were not saved at all. Every other part of the application that reloads a map re-runs the filter afterwards and so corrected itself — only starting the application did not, which is exactly the case where the fields come back empty. **The effect went well beyond the map looking wrong.** Route generation obeys the filter, and it reads that same hidden/not-hidden record rather than the fields, so routes built after reopening were quietly restricted to whatever the forgotten filter had left visible: in testing, the same two worlds gave a nine-segment detour instead of the five-segment direct route, with nothing said. Meanwhile **Shift+F** replied "No filter is active" and refused to bypass anything, and Custom Network refused to generate for the same reason — the application insisting nothing was filtered while the map plainly was. The filter is now recalculated when the application starts, so the map and the filter fields always agree, and that record is **no longer saved at all** — neither in the application's own storage nor in a saved map file, so a map you send to someone else can no longer arrive filtered by a filter they never set. **A filtered map now says so**: a notice at the top of the screen reads "Filter active — showing 18 of 147 worlds" whenever anything is being hidden, and clicking it opens the Filter Manager. It appears only when worlds really are hidden, and it reports the bypass too, so a filtered map can never again be mistaken for an empty one
4. **Route Systems panel and CSV export could silently leave worlds out:** Fixed a route made of a line *plus* a separate closed loop of segments — which is easy to produce by hand, by dragging extra segments onto a route that already exists — being listed as though it were just the line. The panel decides whether it can list a route in travel order by looking for exactly two loose ends; a closed loop has none at all, so a route carrying one still looked like a simple line, and the list then stopped when it reached the end of the line and never mentioned the rest. A three-world route with a three-world loop attached listed **three of its six worlds**, in the Systems panel and in the CSV export alike, with no indication anything was missing. Such a route now lists **every** world it contains, in alphabetical order rather than travel order, which is the honest answer for a route that does not run from one end to another
5. **Route Manager — the CSV button now says "CSV":** The row had grown three file-shaped icons sitting together — export a spreadsheet, save the route, load a route — which were hard to tell apart without hovering over each one, and the new link button would have made a crowded row worse. The spreadsheet export is the one whose icon most misdescribed it, since it exports **the worlds a route passes through** rather than the route itself, so it is now a small button reading **CSV**. That leaves the two genuine route-file icons sitting together as a pair, which is what they are
6. **Undo after importing several sectors from TravellerMap:** Fixed **Ctrl+Z** after a multi-sector import appearing to undo the import while actually doing something quite different. The import took no undo record of its own and did not clear the existing ones, so Ctrl+Z reached back to whatever the last undo point happened to be — from *before* the import. The imported sectors did disappear, which made it look correct, but any editing done before the import was silently reverted along with them. Importing sectors is now treated the same way as importing the whole universe, which has always worked this way: it replaces so much of the map that it is a new document rather than an edit, so **the undo history is cleared** and Ctrl+Z afterwards does nothing at all rather than something unpredictable
7. **Route Manager:** Removed two more unused internal functions from the routing code — one built to fill a "clear routes" window that no longer exists, and its companion. Neither had ever been called from anywhere in the application. Like the duplicate removed in v0.17.2, they were the troublesome kind of dead code: plausible, well-commented, and sitting immediately beside live code doing a similar job, so a fix could reasonably have been applied to them and had no effect whatsoever — internal cleanup, no behavior change

### [v0.17.3] - 2026-08-27
1. **New — Point-to-Point can now build as far as it can get:** A Point-to-Point route that could not reach one of its stops used to fail outright, change nothing, and leave you to work out why on your own — which is fine for a short route you can simply rebuild, and painful on a twenty-leg route across half the Imperium, where "no path found" is the *start* of a research problem rather than the end of one. A new **Build as far as possible** tick-box in the Point-to-Point builder keeps the route instead: it is drawn up to the closest world it could actually reach, that world is named and ringed on the map, and the Route Systems panel says which stop was missed and by how many hexes. From there you add a waypoint near where it stopped and generate again to carry the route on. **Nothing about how routes are found has changed** — Max Jump is still never exceeded, the filter is still obeyed exactly as before, and Allow Empty Hexes still means precisely what it did. The only difference is what happens when the search comes up short: previously nothing, now the part it managed. **The box is off by default**, so a route that would have failed before still fails, changes nothing, and reports the problem exactly as it always has. A route that stops short says so wherever it is shown — on the map, in the panel, in the footer — and never claims to reach a stop it did not. **The ring is not something you have to clear**: it only ever means “the route ends here”, so it disappears by itself the moment that stops being true — when you regenerate the route, extend it past that point by hand, connect it through to the stop it missed, or delete those segments
2. **Point-to-Point — "no path found" now tells you how far it got:** The message named the leg that failed and the two stops it ran between, which tells you where the problem is but not what to do about it. It now also names **the closest world the search could actually reach, and how many hexes short of the stop that leaves it** — which is, in practice, the world you want to add as a waypoint to get around the obstacle. When the box above is switched off, the message also mentions that it exists. This applies whether or not you use the new option: it costs nothing, changes nothing on the map, and turns a dead end into a next step
3. **Point-to-Point — the completion message now names worlds, not hex numbers:** It read "generated: 14 segment(s) from 1-A-1910 to 1-C-2105". Every other message in the route builder names a stop the way the builder's own fields do — "Regina (1-A-1910)" — because a bare hex number is not something you can find on the map at a glance. This one now matches
4. **Point-to-Point — the top edge of a new waypoint field was clipped:** Adding a waypoint put the new field hard against the top edge of the waypoint list, which is a scrolling area and therefore trims anything that reaches past it. The focus outline a browser draws around the field it is typing in sits just *outside* the field, so the top of that outline was shaved off — slight, but visible every time, and always on the first waypoint. The list now leaves room for it at both ends. Nothing else about the list changed: it still holds the same number of rows before it starts scrolling
5. **Undo after importing routes from a TravellerMap XML file:** Importing routes creates route slots, and renames and recolours them to match the colours in the file. Ctrl+Z took the imported segments back off the map but left all of that behind — so you were returned to a map with the right routes and the wrong Route Manager, with no way to undo the rest. Undo now restores the route slots along with the segments
6. **Undo after loading a map file:** Loading a Map JSON replaces your route slots with the ones saved in that file. Ctrl+Z restored the previous map and its route segments but left the loaded file's route slots in place, so the segments came back belonging to slots that were no longer theirs. Both are now restored together

### [v0.17.2] - 2026-08-19
1. **Route Manager — the list of matching worlds never appeared:** Fixed the **Start**, **End** and **Waypoint** fields in the Point-to-Point builder finding worlds as you typed and then showing you nothing, which left no way to change a stop by name — you had to know its hex number or click it on the map. The list was being positioned against the Route Manager's own corner rather than against the screen, so it landed roughly 110 pixels below the field it belonged to, on top of the waypoint rows; and once the window had been dragged right of or below where it opens, the list moved outside the window altogether and was clipped away entirely — found, built, and invisible. It is now attached to the page rather than to the window, so it appears directly beneath its field wherever the Route Manager has been dragged to, and still flips above the field when there is no room below. **This has been broken since v0.16.2.1**, where the list was set free of its panel so that a long waypoint list could no longer cut it off
2. **Route Manager — a route that cannot be built no longer destroys the one you had:** Fixed every route generator emptying the route slot *before* it began looking for paths, so a run that found nothing left you with neither a new route nor your old one. **Point-to-Point** was the worst of it: it drew each leg the moment it found one, so a route that failed on its third leg left the first two lying on the map — segments belonging to a route you never got, matching no setup the Route Manager could show you, and indistinguishable from real ones. Deleting a waypoint is precisely what stretches a leg past your jump range, so editing a long route was the usual way to land in this state. Generation is now all-or-nothing for **Point-to-Point, Custom Network, BTN and XBoat** alike: when nothing usable comes out, the map, the route and the undo history are left exactly as they were. Each of those also now says plainly that it produced nothing, rather than leaving you to discover an emptied slot
3. **Point-to-Point — "no path found" now names the leg that failed:** The message named the route's own Start and End, which on a long route points at the two stops least likely to be the problem: a twenty-waypoint route that could not get from stop 7 to stop 8 reported "no path from A to T". It now reads **"No path for leg 2 of 4: Rhylanor (1-A-0504) → Farhaven (1-C-2105) within Jump-2"**, naming stops the way the builder's own fields name them instead of as bare hex numbers; a single-leg route says so without the leg count. Separately, a stop that is marked as a system but carries no system data — which happens on part-built and some imported sectors — now says exactly that, instead of failing as a mysterious "no path found"
4. **Route Manager — duplicate empty route slots:** Fixed the first **Point-to-Point**, **Custom Network** or **BTN** generation on a route slot silently adding a second, empty slot to the Route Manager, carrying the same name and colour as the route being generated. It held no segments and had no shortcut key, but it sat directly beneath the real one, so a later attempt to regenerate or edit that route could easily be aimed at the wrong row — leaving the original still drawn on the map with no obvious way to remove it. New ones are no longer created. For sectors that already contain them, the Route Manager now shows a notice offering to clear them out, listing exactly which slots will go and undoable with Ctrl+Z. **Only slots holding no segments and no saved setup are ever offered**, so a genuine route rebuilt from an older save file is never touched
5. **Undo — deleting a route can now really be undone:** Deleting a route from the Route Manager promised the deletion could be undone with Ctrl+Z, but only its map segments came back — the route slot itself stayed gone, leaving those segments belonging to a route that no longer existed. Undo now restores the route slots themselves for actions that add or remove them, and the Route Manager repaints to match. A route's **name, colour, shortcut key and visibility are deliberately left alone by undo**, because those are changed without recording an undo step of their own — otherwise undoing something unrelated, such as painting a hex, would silently revert a rename made afterwards
6. **Route Manager:** Removed a second, unused copy of the internal function that keeps a spare route slot available in the list. It had sat in `js/routes.js` since it was written, but the Route Manager assigns the same function later and had always replaced it, so nothing had ever called it. The two copies had drifted apart — a different colour for a newly created slot, and different behaviour on a sector holding no route definitions at all — which made it the more troublesome kind of dead code: a fix applied to the copy in the file named after routes would have had no effect whatsoever, with no indication why — internal cleanup, no behavior change
7. **New — Save and load a single route:** A route can now be written to a file and loaded back in, from two new buttons on every row of the Route Manager. **Save** writes that route's connections to a small `.json` file named after it (`route_Spinward_Main.json`); **Load** reads one back into the row you clicked. This is not the **⬇** beside it, which exports a spreadsheet of the *worlds* a route passes through and cannot be read back in — the new file holds the connections themselves and nothing else. **A route file carries no name and no colour.** A loaded route takes the name, colour and shortcut key of the slot you load it into, so nothing of yours is ever overwritten and there is nothing to reconcile: set a slot up the way you want the route to look, then load into it. Loading into an empty slot happens straight away; loading into one that already has segments asks first, then replaces them, and **Ctrl+Z restores what was there**. Loading the same file twice leaves one route rather than two copies drawn on top of each other, and a route spanning several sectors is saved and restored whole. A route file only works on a map with the same sector grid it was saved from — if the grid differs the load is **refused with an explanation** rather than silently drawing the route in the wrong place, and the same goes for a file that is damaged, written by a newer version, or that refers to a hex this map does not have. In every one of those cases the map is left exactly as it was
8. **Route generation on large maps — no longer freezes the application:** Building a route across an imported universe used to lock the app up completely — no redraw, no response to clicks, no progress of any kind — because the pathfinder answered "what is within one jump of here?" by measuring the distance to **every world on the map**, once for every step it considered. On a single sector that is invisible; on a full Imperium import it was not. A nineteen-leg route across roughly 16,000 worlds froze the application for **25 seconds**, long enough that a browser may offer to close the tab. The same route now takes **0.2 seconds**. Worlds are grouped by position so the search looks only at the neighbourhood it is actually in, and each step no longer copies the whole route-so-far. The improvement grows with the map: barely measurable on one sector, around 25× on a few thousand worlds, and over 100× on a full Imperium. **Routes themselves are completely unchanged** — every route type was generated before and after the change across nineteen scenarios covering all four generators, empty-hex traversal, filters, cross-sector routes and unreachable destinations, and all 2,603 resulting segments are byte-for-byte identical. **All four route types benefit**, not just Point-to-Point, since they share one pathfinder

### [v0.17.1] - 2026-08-19
1. **World Details — Save button unreachable on smaller screens:** Fixed the World Details window hanging off the bottom of the display on any browser window shorter than about 770 pixels, which put the **Save** and **Cancel** buttons below the edge of the screen with no way to scroll to them — the window's own scrollbar moves its contents, not its frame, so the buttons simply could not be reached. The window opens 50 pixels from the top but was allowed to be 95% of the screen tall, two settings that can only both hold on a display over 1000 pixels high; it is now measured from where it actually opens. **Nothing changes on larger screens** — the window has never been tall enough there for the limit to apply — and the window's layout, size and position are otherwise untouched
2. **Shortcut list — corrections:** The in-app **Help & Shortcuts** panel and the startup screen both now list **D — Open Player Disclosure**, which has been available since the fog-of-war release but was never written down anywhere in the application. The **A** key has been removed: it opened an Allegiance Manager window that no longer exists, so it did nothing at all while still swallowing the keypress — which meant a route slot could not use "a" as its shortcut key. That key is now free. Assigning allegiances is unaffected and remains on the right-click menu, as do the allegiance field and filter
3. **Referee Notes — now resizable:** The Referee Notes box in the World Details window was fixed at about three visible lines, which made a long entry a chore to read or edit. It now opens at twice that height and can be **dragged taller by its bottom-right corner**, up to 70% of the window height, and the size you choose is remembered for next time rather than resetting every session. It resizes vertically only, so the panel's layout cannot be pushed out of shape, and it will not shrink below its original three lines. Save and Cancel stay pinned at the bottom of the window however tall the box gets
4. **New — Suspend the filter with Shift+F:** Building a route or reading the map with a filter on means most of the sector is invisible, and closing the Filter Manager leaves nothing on screen to remind you the filter is still there. **Shift+F** now bypasses it: every world reappears, and pressing Shift+F again puts the filter back exactly as it was. Nothing is retyped — the filter's settings are never touched, only ignored while you look. A message confirms each switch, and the bypass is deliberately forgotten when you close the app: it is a way of looking at the map, not a property of it, so it is never saved with a sector and never lands in the undo history. The filter also restores itself the moment you re-engage with it — opening the Filter Manager, or editing any filter field — since a bypassed filter would otherwise contradict the very criteria you are typing. **The bypass affects the screen only.** Route generation continues to use the real filter, so a Custom Network built while the map is bypassed still connects your filtered worlds rather than the whole sector; the Route Manager says so plainly while a bypass is active. Styling rules are unaffected — those have their own per-rule toggles. Pressing Shift+F with no filter active simply says so
5. **New — Point-to-Point routes can be built by clicking the map:** Every world field in the Point-to-Point builder (Start, End, and each waypoint) now has a **◎** button beside it. Click it and the next system you click on the map fills that field — the cursor becomes a crosshair, a banner tells you which stop you are setting, and the Route Manager stays open the whole time. Panning and zooming still work while a pick is waiting, so you can navigate to the world you want; only a click that doesn't drag counts. Picking the Start when the End is still blank arms the End next, so a simple two-stop route is two clicks. Empty hexes may be picked too — see the next entry. **Esc** or the banner's Cancel ends a pick without closing the window
6. **New — Deep space stops:** A Point-to-Point route's Start, End, and waypoints can now be **empty hexes**, for referees who let players jump into deep space. Click one on the map or type its hex ID and the field reads "Deep Space (1-A-1910)" in amber, so an intended void stop is never mistaken for a misclick on blank space. There is no setting to turn on — deliberately choosing an empty hex is the opt-in — and in particular this does **not** require **Allow Empty Hexes**, which controls something different: whether the router may pass *through* empty hexes of its own accord while finding a path. A deep-space stop is a destination rather than a hop of convenience, so it never counts against **Max Empty Jumps**, and neither does starting in one. The hop to it still obeys Max Jump like any other, so an unreachable one fails as it always did. Such stops appear as "Deep Space" in the route's system list and CSV export. **Whether the jump is legal at your table, and what it costs in fuel or risk, remains your ruling — the tool takes no position**
7. **Allow Empty Hexes — now works on hand-built sectors:** Fixed the existing "Allow Empty Hexes" option finding no empty hexes at all on maps that were not imported. The router recognised only hexes explicitly marked EMPTY, but a hex means "empty" in three different ways: never touched at all, marked empty by hand or by a generation pass, or turned into a plain record when it was tagged with a region, allegiance or disclosure level. Only the second was recognised. Since importing a sector marks every unused hex as empty, the option worked perfectly on imported sectors and did nothing on hand-drawn ones — with no indication why. All three now count as empty space everywhere in the router. **Existing routes are unchanged**; this only affects paths generated from now on, which may find shorter routes through gaps they previously could not cross
8. **Point-to-Point:** Fixed a latent flaw where a route leg ending on an empty hex would search until it gave up and report "no path found" even when the destination was a single jump away — the search recognised arrival only at populated worlds
9. **New — Build Route on Map:** A button at the top of the Point-to-Point builder turns the panel into a running route-tracer. The first click sets the Start and the second sets the End; from there, each further click becomes the new End and the previous End drops into the waypoint list. Clicking A, B, C, D therefore leaves Start A, End D, and waypoints B and C in travel order — you trace a route across the map in the order you would fly it, instead of typing fifteen names and then reordering them. Clicking the same system twice in a row is ignored so a double-click cannot add a stop twice, and the mode starts from an empty route: if anything is already filled in, you are asked first whether to clear it. Finish with **Done** or **Esc** — the fields are left filled for editing, and nothing is drawn on the map until you press Generate

### [v0.17.0.1] - 2026-08-10
1. **New — Player Disclosure (Fog of War), groundwork:** Each system can now carry a *disclosure level* controlling how much of it a future players' export will reveal — from "Unknown" (the system does not appear at all), through star presence, stellar details, gas giants, system layout, physical data and population, up to the full UWP. Set it by selecting any number of hexes and choosing **Assign Player Disclosure** from the right-click ASSIGN menu; the window shows what the current selection holds before you change it, and the change is undoable with Ctrl+Z. Levels are saved with your sector file. Existing maps are unaffected: every system without a level set counts as fully disclosed, so nothing is hidden until you choose to hide it
2. **New — Players' Wiki Export (Fog of War):** The Export Wiki window gains a **Version** dropdown: *Referee — everything* (the export you have always had, unchanged) or *Players — fog of war*. The players' version writes the same wiki trimmed to each system's disclosure level: systems set to Unknown are left out entirely — no page, no index row, no filename — and everything else shows only what that level permits. Stars appear at "star present", spectral details next, then gas giants, then the system's layout and its name, then worlds' size, atmosphere and temperature, then population and tech level, and finally the full UWP. Below full disclosure, worlds and moons are shown as "World 1", "Moon 2" rather than by name, and the system orrery image is redrawn to match; world images only appear once the physical data they depict does. **Referee notes are never exported at any level.** Both formats are supported — Obsidian and HTML — and the players' ZIP is named distinctly so it cannot be confused with yours. **The subsector map is drawn to match**: systems you have not disclosed do not appear on it at all, and the rest show only what their level allows — a bare dot, then a gas giant marker, then a name, and only at full disclosure the starport, UWP and bases. System orrery images are redrawn the same way
3. **Right-click menu:** Fixed submenus running off the bottom of the screen, which could leave their last entries — most noticeably **Assign Player Disclosure**, the newest one — invisible and unreachable. Submenus are now positioned to stay fully on screen wherever you right-click and however short the window is, instead of merely flipping upward, which only moved the problem to the top edge. Also fixed the check running only the first time you hovered a submenu, so opening one, moving away and coming back could leave it mispositioned
4. **Players' Wiki Export — body counts:** Fixed a players' export still revealing how many worlds, belts, gas giants and moons a system has at levels below *System Layout*. Each body kept its own section and contents entry — blank, but present — so a system disclosed only as "star present" still listed 45 bodies by number and type; in the Obsidian format each body also kept its own file. Bodies now appear only from *System Layout* onward. Gas giant **presence** at the *Gas Giants* level is shown as a single "Gas Giants: Present" line with no number, matching the subsector map, which has always drawn one marker however many there are; the count arrives with the bodies themselves. Also fixed stars publishing their spectral type at *Star Present* — one level early — through the page header and the Obsidian page's hidden metadata, and world pages carrying their UWP, starport and trade codes in that same hidden metadata
5. **New — Player Disclosure window (D):** A new window showing every system in a sector or subsector with its disclosure level, so you can see the whole picture instead of checking one selection at a time. Systems run down the left, the eight levels across the top with a live count under each, and one click on a row sets that system's level — undoable with Ctrl+Z like any other change. Sort by hex, name or level, search by name or hex, or set every system shown at once. **A system you have never set counts as fully disclosed**, so those are called out in amber both per row and in a warning line at the top — telling you, for example, "159 of 201 systems shown have never been set". Open it with **D**, or from the right-click menu under MANAGERS.
6. **Wiki Export — rounding:** Physical values in both wiki exports no longer run to a dozen decimal places. Architect of Worlds in particular stored raw calculated figures, so a world's mass read "5.980074992877245 M⊕" and its orbit "3.1104000000000003 AU"; these now read 5.98 M⊕ and 3.11 AU. The rule is at most two decimals but always at least two meaningful digits, so genuinely small values are not flattened — a moon of 0.0131 Earth masses stays 0.013 rather than collapsing to 0.01, and a faint companion star's luminosity reads 0.0000041 rather than 0.0000040901847192818184. Verified across all five engines against 67,052 exported values: 3,677 changed, none lost, none distorted, and no field added or removed. **Generated data is untouched** — this is purely how numbers are displayed, so your saved sectors are unchanged. In-application panels are not yet covered
7. **World images — exports now match the application:** Fixed a bug where the world images in an exported wiki were different planets from the ones the application shows for the same worlds — different continents, different ice caps, different coastlines, despite identical UWPs. The two were generating their surfaces from different starting values, so neither was "wrong", they simply never agreed. Reported against a players' export, but it affected **every** export, referee and players' alike, in both the Obsidian and HTML formats and in all five rule sets. The same fix corrects a second problem in the application: every world and moon in a single system was drawing the *same* landmass, recoloured for each world's ocean and atmosphere, because they all shared one starting value — so two very different worlds in one system looked like the same planet painted twice. Each body now has its own surface, and that surface is the one you see wherever you look at it: the world image panel, the flat map, and both wiki exports. **Your existing worlds will look different from before** — this changes only how a surface is drawn, never any generated data, so nothing in your saved sectors is altered
8. **Wiki Export — worlds showing the wrong world's data:** Fixed a bug where a world could be exported with **another world's physical details** — its mass, density, gravity, diameter, axial tilt, temperatures, atmospheric pressure, composition and water coverage — printed under the correct world's name. It happened wherever two bodies occupy the same orbit, which is perfectly normal: the exporter identified a body by its orbit rather than its name, and when two shared one, the second silently inherited the first's readings. Because it always borrowed from the world immediately before it, the page looked entirely believable, which is why it could go unnoticed. Mongoose Traveller only — the other four rule sets were never affected — and it reached both the Obsidian and HTML formats and both the referee and players' versions. The application itself was always correct, which is exactly why its figures disagreed with the export. In the reference sector this affected 14 worlds out of 688, plus three moons. **No generated data was ever wrong** — only what the export printed, and it now prints each world's own figures

### [v0.17.0] - 2026-08-03
1. **New — HTML Website Export:** The wiki export can now produce a browsable website instead of Obsidian Markdown, for users who don't use Obsidian. The menu entry is now **Export Wiki**, with a Format dropdown at the top of the export window offering "Obsidian Wiki (Markdown)" or "HTML Website"; every other option applies to both. The HTML version writes one page per system — its stars, worlds and moons become sections of that page with a contents list, rather than hundreds of separate files — plus a sortable, filterable index of every system in the subsector, the subsector map, and all the same world and orrery images. It needs no internet connection, no web server and no software beyond a browser: unzip it and double-click. Pages follow your system's light or dark setting, have a toggle to override it, and print legibly. Each subsector exports as its own ZIP that extracts into a shared sector folder, so subsectors you export at different times join up into one site rather than becoming disconnected islands
2. **Wiki Export:** Moved the exporter's shared machinery into a new internal module (`js/export_core.js`) — ZIP building, filenames, per-edition data lookup, world image rendering, and the definitions of every per-body field are now written once rather than being duplicated the moment a second export format exists. Each body's fields are also now recorded as structured data instead of pre-formatted Markdown text, which is what will later allow a single field to be shown or hidden per system. The exported wiki is byte-for-byte identical to before — internal cleanup, no behavior change
3. **Wiki Export (Architect of Worlds):** Fixed a bug where Architect of Worlds worlds and moons exported with almost none of their detail — every body showed only gravity, diameter and temperature, because the exporter had no way to find an AoW body at all. AoW is in fact the most detailed of the five engines. Worlds and moons now show distance, eccentricity, mass, density, gravity, diameter, axial tilt, albedo, mean temperature, atmospheric pressure, water coverage, breathability, world class, lithosphere and magnetic field; AoW mainworlds gain their full socioeconomic breakdown, which the exporter had been looking for in the wrong place; and naval, scout and corsair bases now appear in the HTML index. Affects both the Obsidian and HTML exports. A number of AoW-specific readings are still not shown pending confirmation of what they mean and what units they use
4. **Obsidian Exporter (RTT Traveller):** Fixed a bug where RTT Traveller worlds and moons exported with none of their detailed physical data — World Class, Chemistry, Biosphere, Rings, Habitation, Desirability, Industry, Starport and Terraforming Potential were missing from every RTT page, because the exporter looked for RTT bodies in a location the RTT engine has never stored them in. Every other edition was unaffected, as were RTT star pages and world lists, which is why the gap was easy to miss. A 45-system RTT subsector gains these fields on 453 worlds and moons


### [v0.16.2.1] - 2026-07-31
1. **Filter:** The System Name filter now accepts multiple comma-separated names (e.g. "Sol, Ara") and shows any system matching at least one of them, instead of only matching a single literal string; matching is now "contains" rather than "starts with"
2. **Obsidian Exporter:** World images can now be exported using a flat-map projection (Sinusoidal, Mercator, Mollweide, or Diamond) in addition to the existing Globe (Hemispheres) view, selectable from a new dropdown that appears when "Include world images" is checked
3. **Obsidian Exporter:** Fixed a bug where unchecking "Include system orrery images" also silently removed the subsector map image from the subsector index page, even though that image has nothing to do with per-system orrery snapshots; the subsector map image is now always included
4. **Route Manager (Point-to-Point):** The waypoint list now scrolls once it grows past roughly ten entries instead of being silently cut off — long routes previously hit an invisible ceiling around the eighteenth waypoint, where new rows were still added but could not be seen or reached
5. **Route Manager:** Each route slot now remembers the automation setup it was last generated with (type, start/end worlds, waypoints, jump, and every other parameter), so reopening a route to add or adjust waypoints no longer starts from an empty form; saved setups travel with the sector file
6. **Route Manager (Point-to-Point):** The Start, End, and Waypoint fields now show a world's name alongside its hex ID (e.g. "Regina (1-B-1910)") instead of a bare hex number, so a long waypoint list can be read at a glance; typing a bare name or a bare hex ID still works exactly as before
7. **Route Manager (Point-to-Point):** Waypoints can now be reordered with up/down controls and are numbered by position — previously the only way to move a waypoint was to delete every entry after it and retype them
8. **Route Manager:** Fixed a bug where exporting a route's systems to CSV frequently produced no file at all and took several attempts to work — the download was being cancelled by cleanup code that ran before the browser had finished reading the file. Also fixed the export button responding to a single click twice
9. **Route Manager:** The route CSV export window now names the file it will write, and a confirmation message reports the filename and world count once the export runs, so a failed download is no longer indistinguishable from a successful one
10. **Filter:** Fixed a bug where the Stellar Info filters (Class, Type, and Subtype) matched no worlds whatsoever in Classic Traveller, Traveller 5, and Revised Traveller sectors — those three engines record a star's spectral type, luminosity class, and subtype under different internal names than Mongoose and AoW, and the filter recognised only the Mongoose form. All five engines now filter correctly
11. **Filter:** The Stellar Info section no longer disappears when a sector has no star data — it stays visible but disabled with an explanation, instead of vanishing with no indication of why or how to bring it back. Relatedly, any criterion whose underlying data is absent from the sector (stellar Class/Type/Subtype, plus Gravity, Temperature, T5 Ix, Importance, WTN, and GWP) is now cleared when its control becomes unavailable and the results are refreshed immediately — previously such a criterion kept filtering invisibly and could hide every world in the sector with no visible control to explain the result
12. **Saving & Exports:** Applied the download fix from item 8 to every other export in the app — sector JSON save, chunked (multi-part) save, generation logs, TravellerMap route and metadata XML, sector .tab export, the Obsidian wiki ZIP, and filter rule export all used the same pattern that could cancel a download before the browser had finished writing it. The risk scaled with file size, so the largest exports were the most exposed. Every download now runs through a single shared routine rather than eight separate copies of the same code
13. **Saving (large maps):** A multi-part save now reports what actually happened instead of always claiming success — if any part fails to write, you get an explicit warning naming the missing parts rather than a "saved" message for an incomplete set that would only reveal itself much later as a failed load. The confirmation message now also asks you to check that every part is present, since all of them are required to reload the map
14. **Generation Logs:** Fixed a bug where the in-memory generation log was discarded the moment a log download was triggered, even if that download failed — leaving no way to re-export it. The log is now kept unless the download was successfully handed off to the browser

### [v0.16.2.0] - 2026-07-30
1. **System Editor:** Refactored the internal logic that tracks which fields a user has manually edited (star spectral type/class, mainworld flag, orbit position, derived stellar properties, UWP seed digits, moon orbit distance) onto the app's existing shared tracking mechanism instead of 29 separate copies of the same logic scattered across the file — internal cleanup, no behavior change
2. **System Editor:** Consolidated duplicated mainworld-name-preservation and system-commit logic shared by the "↻ Regenerate this body" button and the main Preview/Fill & Save path into one shared internal function — internal cleanup, no behavior change
3. **System Editor:** Hoisted a duplicated companion-star default-orbit lookup table into a single shared constant — internal cleanup, no behavior change
4. **System Editor:** Consolidated three separate copies of the White Dwarf/Brown Dwarf default spectral-class rule (used on the primary star, companion star, and system-creation dialog's Type dropdowns) into one shared function, removing the risk of the rule drifting out of sync between copies — internal cleanup, no behavior change
5. **System Editor:** Consolidated the duplicated "Seed UWP digits" input-box builder (body-level and moon-level) into one shared function — internal cleanup, no behavior change
6. **System Editor:** Made a star's "Derived Properties" panel (Mass/Lum/Diam/Temp/MAO) data-driven instead of five near-identical copies of the same field-editing code — internal cleanup, no behavior change
7. **Traveller 5 Engine (pre-overhaul cleanup):** Fixed a bug where every System Editor Preview/Fill & Save on a freshly-created T5 system threw an error and failed to commit anything — a star's luminosity value wasn't kept in sync between two internal copies of the same field, and T5's own generation-logging code crashed when it read the stale one
8. **Traveller 5 Engine (pre-overhaul cleanup):** Fixed a bug where creating a T5 system with only a mainworld (no other bodies added) ignored the "Allow engine to add additional bodies" setting and rolled a full set of random extra worlds anyway, instead of staying as the single body the user created
9. **Traveller 5 Engine (pre-overhaul cleanup):** Fixed a bug where a body's moon count could randomly change (grow or shrink) every time a T5 system was re-previewed or re-saved with no edits, instead of staying stable
10. **Traveller 5 Engine (pre-overhaul cleanup):** Fixed a bug where a world's Government, Law Level, Starport, and Tech Level were re-rolled to new random values every time an existing T5 system was re-previewed or re-saved, instead of keeping their previously generated values
11. **Traveller 5 Engine (pre-overhaul cleanup):** Fixed a bug where a companion star added or moved in the System Editor got an invalid orbital position baked into the system, instead of appearing at the distance the user actually placed it
12. **Traveller 5 Engine:** A newly created T5 system's mainworld now gets a properly generated UWP (starport, size, atmosphere, population, government, law, tech level) instead of always using the same placeholder value; typed "Seed UWP digits" now correctly influence the result
13. **System Editor (Traveller 5):** T5 moons no longer show a non-functional "Orbit" distance field (T5 doesn't model physical moon distance the way other editions do); users can now drag-and-drop reorder a body's moons directly, matching how T5 actually represents moon position (an ordered sequence, not a measured distance)
14. **System Editor (Traveller 5):** Creating a new T5 system now shows the star in the System Viewer's orrery immediately after choosing its class and type, matching the existing Mongoose and Classic Traveller behavior, instead of waiting until a body has been added
15. **Traveller 5 Engine / OTU Import:** Fixed a bug where a T5 system with 5 or more stars (rare, but allowed under the rules) had every star past the 4th collapse onto the same "Far" role at the same orbit, indistinguishable from one another; stars are now correctly assigned as Close/Near/Far/Companion up to the full 8-star maximum, with Close/Near/Far orbits placed using the real dice-roll ranges instead of fixed placeholder distances
16. **OTU Import (Traveller 5):** Importing a TravellerMap sector no longer loses each star's real spectral type — imported stars used to silently display as a generic "G V" in the System Editor regardless of their actual imported type; they now show their correct type immediately after import, even before the system has been expanded
17. **Mongoose Engine:** Fixed the same "5+ star collapse" bug (see above) for Mongoose — expanding an imported OTU system with 5 or more stars using the Mongoose engine instead of Traveller 5 now correctly assigns Close/Near/Far/Companion roles up to the full 8-star maximum instead of colliding every extra star onto "Far"; Close/Near/Far orbits now use Mongoose's own real dice-roll ranges instead of fixed placeholder distances
18. **Traveller 5 Engine:** Fixed a bug where a Gas Giant's diameter (and therefore its moons' orbital speed in the System Viewer's orrery) was wildly wrong whenever its size letter was R or S — those two letters were being misread as Classic Traveller's unrelated Ring/Small-moon codes instead of their real Traveller 5 gas-giant size values, producing a diameter of roughly 1,000-5,000 km instead of the correct 250,000+ km
19. **Traveller 5 Engine:** Fixed a bug in the Large Gas Giant size table where the single most likely roll produced an invalid, blank size code instead of the correct letter, silently breaking that gas giant's diameter, mass, and gravity
20. **Traveller 5 Engine:** Fixed a bug where a moon generated in a system's Inner or Habitable Zone could come out as a Hospitable, Inferno, Stormworld, or InnerWorld — types reserved for primary planets — instead of being rolled on the correct satellite-only table (Worldlet/IceWorld/BigWorld/RadWorld)
21. **Traveller 5 Engine:** Fixed a bug where a Radworld's Size used the same fixed roll as a Stormworld's instead of the standard roll every other world type uses
22. **Traveller 5 Engine:** A world or moon with Size 0 now always gets Atmosphere 0, matching the rules; previously only Belts and Infernos enforced this, so a Size-0 Worldlet could still roll a stray non-zero atmosphere
23. **Traveller 5 Engine:** Fixed the number of moons a body generates — it now uses the correct dice modifier for that body's own position in the system (Gas Giants; Inner-, Habitable-, and Outer-zone worlds each have their own modifier per the rules) instead of one flat formula for all Gas Giants and another flat formula for everything else, neither of which matched the rules for most positions

### [v0.16.1.0] - 2026-07-16
1. **Classic Traveller Engine:** Moons of gas giants and terrestrial worlds are now generated and stored in orbital-distance order, so a moon's name/letter always matches its actual distance from its parent (previously only the displayed name reflected distance — the underlying list order did not, so the System Editor and accordion could show them out of sequence)
2. **Classic Traveller Engine:** Fixed a bug where moons had no Distance (AU) or Temperature (K) shown in the accordion — moons never inherited a distance-to-star value, silently breaking the temperature calculation
3. **Classic Traveller Engine:** Fixed a bug where a moon's Mass could display with excessive decimal places and overflow its field in the accordion
4. **Accordion (Classic Traveller):** Reworked the star/body/moon stat layout to a label/value grid so values line up consistently instead of long labels crowding out their values and short labels leaving unused space
5. **Accordion (Classic Traveller):** Removed a redundant "Satellite" label and index number from each moon's summary row that could run together with the moon's type (e.g. "SatelliteMoon"); added consistent spacing between items in all accordion summary rows
6. **Classic Traveller Engine:** Fixed a bug where moons of gas giants orbited far too fast in the System Viewer's orrery — gas giants (and terrestrial worlds/mainworlds) never had a real diameter recorded, so the moon-orbit calculation silently substituted Earth's diameter for the parent regardless of its actual size. Gas giant diameter is a placeholder pending an authoritative source; terrestrial/mainworld diameter now uses the same formula already trusted for moons, and is also now shown correctly in the accordion's Diameter (km) field, which was previously always blank for these bodies
7. **System Editor (Mongoose):** Fixed a bug where a system whose mainworld is a moon (e.g. of a gas giant) showed no mainworld highlighted in the System Editor's body list, and pressing Preview or Fill & Save would incorrectly elect a second mainworld instead of recognizing the existing one
8. **System Viewer:** Fixed a bug where enabling "Hide Mainworld" did not hide the highlighted ring and name label for a mainworld that is itself a Planetoid Belt, even though it correctly hid the highlight for all other mainworld types
9. **Traveller 5 Engine:** Fixed a bug where almost every T5 world showed Rotation as "Undefined (Referee Discretion)" — the tidal-lock check ran before the world had been placed into a star orbit, so it could never detect an orbit 0/1 world; rotational dynamics are now calculated after system expansion, once each body's real orbit is known
10. **System Editor (Classic Traveller):** Fixed a bug where changing a system's mainworld to a different body, then saving, could fail the auditor with "Mainworld count error: found 2, expected 1" — demoting a moon that had been the mainworld only cleared its mainworld flag, not its type, so the stale designation was carried into the next save alongside the newly chosen mainworld
11. **Classic Traveller Engine:** Fixed a bug where regenerating a Bottom-Up or Top-Down sector with the same seed could produce different systems each time — gas giant, planetoid belt, and (Top-Down) habitable-zone orbit placement were rolled with an unseeded random number generator instead of the seeded one used everywhere else, breaking reproducibility
12. **Revised Traveller Engine:** Fixed a bug where Ancients Site placement used an unseeded random number generator instead of the seeded one used everywhere else, so it wasn't reproducible when regenerating with the same seed
13. **System Viewer**: Added ring visuals for CT and MgT2E
14. **System Editor (Mongoose):** Updated belt input to allow user to include UWP
15. **System Editor:** Refactored system_editor.js to remove engine specific functions to their js scripts to allow further engine development without risking unexpected results in working engines.

### [v0.16.0.6] - 2026-07-04
1. **System Editor:** Unified the Fill & Save and Preview commit logic into a single internal function, removing duplicated code that could drift out of sync between the two
2. **System Editor (Mongoose):** Fill & Save now runs the UWP Auditor after generating the system; if it finds issues you'll get a warning with the choice to proceed anyway or go back and fix the system first
3. **Mongoose Engine:** Moved the seed-restoration logic (used when regenerating a System-Editor-authored system) out of the bottom-up generator into a shared helper module, so other engines can reuse it without duplicating the logic
4. **Mongoose Engine:** Consolidated duplicated audit-logging code between the two Mongoose generators (bottom-up and top-down) into one shared function, and fixed a fragile dependency check that could break if script load order ever changed — internal cleanup, no behavior change
5. **System Editor:** Replaced the scattered per-engine branches in the System Editor's internals with a single per-engine lookup, starting with Mongoose — internal architecture groundwork for adding more engines to the System Editor, no behavior change
6. **System Editor (Classic Traveller):** Classic Traveller systems can now be created and edited in the System Editor, matching functionality already available for Mongoose — add, remove, and edit stars, worlds, gas giants, belts, moons, and captured planets, then Fill & Save to regenerate
7. **System Editor (Classic Traveller):** User-set values (size, atmosphere, hydrographics, population) on Classic Traveller bodies are now preserved on Fill & Save instead of being silently rerolled
8. **System Editor (Classic Traveller):** Fill & Save now runs the UWP Auditor for Classic Traveller systems too; if it finds issues you'll get the same warning with the choice to proceed anyway or go back and fix, already available for Mongoose systems
9. **System Editor:** Extended the shared per-engine lookup (item 5 above) to Classic Traveller — internal architecture groundwork, no behavior change beyond enabling item 6

### [v0.16.0.5] - 2026-07-04
1. **System Editor (Mongoose):** Fixed bug where editing an already-generated system caused its socioeconomic data (Importance, RU, GWP, WTN, IR/DR, and all profile strings) to be silently rerolled instead of preserved
2. **System Editor (Mongoose):** Fixed bug where editing a system with existing socioeconomic data could cause that data to disappear from the display entirely
3. **Hex Map Rendering:** Fixed a graphical corruption bug where the map canvas could become visually garbled after a browser page-zoom change (e.g. Ctrl+Mousewheel) went unsynced from the canvas; the canvas now automatically resyncs whenever the browser's zoom/DPI changes

### [v0.16.0.4] - 2026-07-01
1. **System Details:** Fixed a bug where entire system details were marked as changed when one or more bodies were added

### [v0.16.0.3] - 2026-07-01
1. **System Editor:** Fixed bug where re-previewing a system could re-roll and re-sort moon orbital positions, making manually named/added moons appear shuffled or mismatched in the accordion view

### [v0.16.0.2] - 2026-07-01
1. **System Editor:** Allow user to override Atmosphere rules for size 0/S/1 worlds

### [v0.16.0.1] - 2026-07-01
1. **System Import/Export:** Can now import and export individual systems
2. **System Editor:** New worlds created in system editor allow for manual UWPs
3. **Travel Zones:** Setting to disable automatice Travel Zone setting
4. **Traveller World Import:** Gravity added to worlds imported from Traveller World JSON 
5. **Hex Map:** Fixed bug that sometimes incorrectly showed Gas Giant symbol in systems without Gas Giants

### [v0.16.0] - 2026-06-26
1. **Mongoose Engine - System Editor:** Added Mongoose edit system window.  Mongoose orbital bodies can now be added. removed or changed.
2. **Mongoose Engine - Atmosphere Editor:** Added Atmosphere edit system window.  Mongoose world atmospheres can now be edited.
3. **Mongoose Engine - Solar Days Editor:** Added Atmosphere edit solar days window.  Mongoose world solar days can now be edited.

### [v0.15.2.4] - 2026-06-19
1. **System Viewer**: Fixed bug that showed Companion stars in incorrect orbits in some systems
2. **System Details**:  System details window now has consistent format for all systems regardless of engine.  Companions, secondaries and worlds are all shown in the same list in order of distance from primary.

### [v0.15.2.3] - 2026-06-17
1. **Import Traveller World Systems:** Fixed import slot error resulting in system viewer mis-aligning orbits
2. **System Viewer:** Now distinguishes between Size 0 belts and Size 0 worldlets
3. **System Viewer:** Options added to hide moons, habitable zone, mainworld highlights

### [v0.15.2.2] - 2026-06-16
1. **Import Traveller World Systems:** Fixed import error changing Orbit #

### [v0.15.2.1] - 2026-06-16
1. **System Viewer:** Fixed bug where over-written system appears on System Viewer

### [v0.15.2] - 2026-06-15
1. **System Viewer:** Fixed bug that incorrectly showed some worlds in same orbit as companion stars
2. **All Engines:** Harmonized system naming conventions across engines
3. **Context Menu:** Redesigned Right-click context menu
4. **Import Traveller World Systems:** Added feature to import Traveller World System JSON

### [v0.15.1] - 2026-06-15
1. **World Details:** Fixed bug that did not propagate names to mainworld moons in some systems

### [v0.15.0] - 2026-06-13
1. **AoW Engine:** Added 'Architect of Worlds' stellar and planetary generation option. Generation is matched with Mongoose Socioeconomic expansion.
2. **System Viewer:**  System Viewer now includes pause/play button, and the option of entering a date.  Default start date can be set in Settings.
3. **World Details:** Changing a mainworld/system name in the World Details window gives the option of propogating the name change throughout the system.
4. **All Engines:** Added sub-phase reseeding to isolate their RNG phase from main generation.   For example, population rolls during auto-populate use reseedForHex(hexId + "-pop") so they don't interfere with system generation even if called in a different order.

### [v0.14.0] - 2026-06-05
1. **Filter:** Added ability to filter stellar information
2. **Mongoose:** Added Class III, Class IV, Class VI and Giants to bottom up generation (Special table)
3. **Mongoose:** Added Setting to use Optional Variant adding the realism of more colder M-type (red dwarf) systems

### [v0.13.3] - 2026-06-01
1. **JSON Save:** JSON saves now include all settings (display toggles, planet rendering, generation options)
2. **Imperium Import:** Imperium imports now use full sector names (matching Universe Import behaviour)
3. **Settings:** The "World Image Generation" sub-header and both sliders (Continental Definition, Coastline Complexity) are now at the bottom of the Visual Options section and removed from Generation. 
4. **BTS Routes:** Fixed bug that sometimes hid/unhid parts of other routes
5. **Maps:** Diamond Projection hex overlay updated to better match T5 standards

### [v0.13.2] - 2026-05-30
1. **World Image:** Added continent generator to make worlds look more realistic, including Continental Definition and Coastline Complexity sliders in settings.
2. **Diamond Projection Map:**  Updated diamond projection map to match T5 standard

### [v0.13.1] - 2026-05-29
1. **Wiki Export:** Wiki entries now all link back to the system and subsector entries
2. **Wiki Export:** Optional folder structure so the subsector overview entry sits one directory above the detailed entries

### [v0.13.0] - 2026-05-28
1. **Exports:** Added markdown file exports (Obsidian Export)
2. **CT Engine/Filter Menu:** Adjusted filter menus to treat size of S and R as between 0 and 1
3. **Refactor:** Code refactor, harmonizing to_eHex and from_eHex functions
4. **RTT Engine:** Fixed bug that was not pulling TL from Settings
6. **System Viewer:** Reduced overall speeds on orbits
7. **System Viewer:** Added stellar body orbit speed slider
8. **System Viewer:** Removed dependencies between sliders

### [v0.12.0] - 2026-05-24
1. **World Images:** World hemisphere images and maps generated for all terrestrial bodies
2. **Borders:** Fixed bug impacting manual border fills

### [v0.11.1] - 2026-05-22
1. **Borders and Regions:** Setting option available to see Border and Region names on map
2. **Borders and Import OTU:** Fixed a bug incorrectly importing the Solomani Rim borders
2. **Import Universe:** Added Terry Mixon xml file for Foreven Sector
3. **Import Imperium/Universe:** Fixed bug that would not expand System in non-aligned worlds
4. **Download Routes:** Added options for more fields to include in Route csv download
5. **Settings:** Improved look and feel of headings on white background
6. **System Viewer:** Added option to scale size of orbit lines in system viewer
7. **System Viewer:** When white background setting enabled, system viewer shows white background

### [v0.11.0] - 2026-05-21
1. **System Viewer:** Zoom into system with details and see orbiting worlds and moons
2. **RTT World Gen:**  Enable RTT World Gen exports; can now be imported into travellermap
3. **RTT World Gen:**  Add settings to change default Settlement, TL value and use Industry instead of TL in UWP
4. **Mongoose Engine:** Added setting to force Minimal Sustainable Tech levels
5. **All Engines:** Added Mod and Max settings for Starport, Pop, and TL for customizing builds for colonies, frontiers etc
6. **Import TSV:** Fixed bug that did not clear sector chosen for import before importing
7. **Import Universe:** Added option to include Terry Mixon Foreven sector in Universe Import

### [v0.10.2.1] - 2026-05-18
1. **Allegiances:**  Removed Allegiance Manager (added in v0.10.2.1 because Travellermap borders do not syncronize with Travellermap allegiances the way I assumed they did)
2. **Borders:** Redesigned border logic to better match travellermap requirements
3. **Borders:** Added border-fill option (replicates what Allegiance Manager was trying to do)
4. **Borders:** Added setting for minimum systems required to show borders (0 = show all borders)
5. **Import Universe:** Refactored Import process to improve upon v0.10.2
6. **Import Universe:** Removed options allowing partial imports, forced system to clean canvas for all Import Universe functions
7. **Mongoose Engine:** Fixed bug missing diameter and mass for planets > size 9
8. **Mongoose Engine:** Fixed bug displaying TL > F as 10
9. **Routes:** Added feature to download route details

### [v0.10.2] - 2026-05-14
1. **Allegiances:**  Added Allegiance Manager
2. **Import Universe:** Improved Import time by refactoring processing and eliminating redundant rendering
3. **Mongoose Engine:**  Corrected planetary eccentricity calculation to match text
4. **Mongoose Engine:**  Used optional rules to incorporate Hill Sphere calculation in Moon generation calculation
5. **Mongoose Engine:**  Updated atmosphere generation rules to incorporate optional gravity DMs/new

### [v0.10.1.3] - 2026-05-12
1. **Routes, Borders, Regions:** Added options in menu to clear values for selected hexes
2. **Import Sector (tsv):** Fixed bug retaining previous sector selection in cache

### [v0.10.1.2] - 2026-05-09
1. **Borders:** Corrected border fills expanding to sector borders
2. **Borders:** Corrected duplicate border slots when importing multi-sector allegiance codes
3. **Regions:** Corrected errors that were not properly import/exporting region colors

### [v0.10.1.1] - 2026-05-08
1. **Changelogs:** Updated (had been incomplete)
2. **Mongoose Engine:**  Adjusted boiling and frozen temperature bands to align with atmosphere tables (which disagree with page 47 table)

### [v0.10.1] - 2026-05-08
1. **Routes:** X-Boat generation now writes to the selected route slot instead of always forcing to Slot #1 — each generation only clears and replaces segments in its own slot, leaving all other slots untouched
2. **Mongoose Engine:** Fixed missing HZCO deviation log entry for temperate (habitable-zone) planets — deviation and table selection are now recorded in the generation log for every planet regardless of temperature band
3. **Canvas:** Clear Canvas now also resets all sector names
4. **Routes:** Raised Max Empty Jumps cap for Point-to-Point routes from 3 to 10; Custom Network remains capped at 3
5. **Borders:** New Border functionality including Border Window, import borders from metadatafiles or add them manually via right-click context menu.
6. **Import:** Added selective import options to Import Imperium and Import Universe — a checkbox panel lets you choose which data to import independently: Sector Data, Route Data, Border Data, and Region Data (all enabled by default)
7. **Import:** Region Data import from TravellerMap metadata XML — parses `<Regions>` polygon boundaries using the same flood-fill algorithm as borders, assigns region names to each hex's Region (cluster) field, and automatically creates a background-highlight filter rule using the region's defined color
8. **Import:** Region name field expanded from 10 to 20 characters to accommodate longer TravellerMap region names
9. **Import:** TSV sector import now accepts 3-digit hex codes by automatically padding a leading zero, preventing rows from being silently dropped when the leading zero is missing
10. **Regions:** New Region functionality including Region Window, import regions from metadatafiles or add them manually via right-click context menu.
11. **Advanced Filter Rules:** Now have visibility checkboxes
12. **Mongoose Engine:** Updated temperature band calculation to match chart on Page 47
13. **Mongoose Engine:** Updated atmosphere gas mix for exotic atmospheres to limit gases to reasonable amount
14. **Routes:** Removed limit of routs to match the new metadata Borders and Regions

### [v0.10.0.3] - 2026-05-02
1. **Routes:** Removed legacy Xboat and Auto Routes modals and their event handlers; all route operations now go through the Route Manager
2. **Routes:** Increased jump range limit from 6 to 20 across all Route Manager panels (BTN, P2P, Network, Xboat)
3. **Mongoose Engine:** Rewrote HZCO deviation formula to use a continuous linear scale (sub-1 orbits scaled ×10) giving physically correct temperature classifications for inner-system worlds
4. **Routes:** Implemented BTN Trade Route generation (GURPS Far Trader inspired) — computes Basic Trade Number for all world pairs within range, draws routes for pairs meeting Min/Max BTN thresholds, promotes partial-success pairs whose BFS paths share a segment, and enforces no-shared-segment priority between competing BTN route slots
5. **Routes:** Xboat, Network, and BTN route generators now avoid Red travel zones and X starport worlds as intermediate routing hops (endpoints may still be Red)
6. **Routes:** Added Import Metadata (.xml) and Export Metadata (.xml) buttons for TravellerMap-format sector XML files — import routes grouped by color into chosen route slots; export all routes for a sector with route definition colors and cross-sector offset attributes for round-trip compatibility
7. **Export:** Fixed Ix, Ex, and Cx not being populated when exporting a Mongoose-generated sector — the exporter now reads Im/ecoR/L/I/E directly from the Mongoose engine output and uses the cultural profile D/X/U/S dimensions for Cx; also fixed a broken global reference that prevented the T5 socio fallback from firing for CT/RTT worlds
8. **Routes:** Added "Allow Empty Hexes" option to Custom Network and Point-to-Point route generators — when enabled, BFS can traverse hexes marked as EMPTY, subject to a configurable Max Empty Jumps (1–3) consecutive-hop limit before a populated system must be reached
9. **All Engines:** Added freeform **Cluster** field to all systems — displayed in the world info panel below Allegiance, editable inline (up to 10 characters), bulk-assignable via right-click context menu, and filterable in the Filter Control window using the same prefix-match OR logic as Allegiance; persists in JSON saves

### [v0.10.0.2] - 2026-04-25
1. **Route Manager:** Fixed bugs preventing system names being used properly in filters and reports for OTU imports and JSONs
2. **Mongoose Engine:** Density: Added randomized linear results between table results to three decimals to increase variability
3. **Mongoose Engine:** Density: Corrected UI units to Earth-relative
4. **Mongoose Engine:** Escape Velocity:  Corrected units in logs to m/s

### [v0.10.0.1] - 2026-04-24
1. **Shortcut Menu:** Removed legacy shortcuts from help menu

### [v0.10.0] - 2026-04-24
1. **Mongoose Engine:** Calculate precide diameter and hydrographic measurements and added to UI
2. **Mongoose Engine:** Updated mass, gravity, escape velocity calculations with new diameter meaasurements
3. **Routes:** Completely revamped routs including:
    * Custom names and colors
    * All routes can be autogenerated or manually created or edited
    * Easy access to route details including # jumps, # systems, list of systems

### [v0.9.3.2] - 2026-04-21
1. **Mongoose Orbit Placement Corrected:** The Mongoose 2E engine now selects the correct orbit-placement method based on the system's configuration. Standard systems place the reference orbit near the habitable zone.  
2. **OTU X-Boat Routes on Import:** When importing sectors from TravellerMap, the tool now also downloads each sector's official route data and displays the X-boat routes on the map as green lines. Routes that cross sector boundaries are correctly resolved. Route visibility can be toggled on and off using the existing Filter window controls.

### [v0.9.3.1] - 2026-04-19
1. **Gas Giant Quantity DMs Fixed:** Gas giant quantity roll now correctly applies all DMs from the data table — Single Class V (+1), Brown Dwarf primary (-2), Post-Stellar primary (-2), per post-stellar star (-1), and 4+ stars (-1). Previously only Single V (+2, incorrect) and 4+ stars were applied.
2. **Terrestrial Planet Logging Improved:** The terrestrial planet quantity log now explicitly shows the fixed -2 DM on the 2D6 roll, the base count and branch decision, and the D3-1 or D3+2 formula steps with correct dice types (1D3, not 1D6).

### [v0.9.3] - 2026-04-19
1. **Mongoose Editable System Fields:** All fields in the Mongoose Traveller 2nd Edition System Details accordion are now inline-editable — star names and classifications, physical properties (diameter, gravity, mass, temperature, luminosity, orbital period), and UWP for all non-mainworld bodies. Edited fields are highlighted and persist in the workspace JSON.
2. **Corrected Stellar Generation Tables:** Star physical properties (mass, diameter, surface temperature) are now derived from accurate per-luminosity-class tables with subtype anchors, rather than a single averaged value per spectral type. Giant, dwarf, and subdwarf stars now have physically distinct and correct statistics.
3. **Fixed Missing Companion Rolls for Primary Star:** Previously, only secondary stars (Close, Near, Far) received a companion roll. The primary star now also rolls for a companion, matching the full rules requirement that every star in the system gets a companion check.
4. **Improved Companion Log Labels:** Generation logs now clearly identify which star each companion roll belongs to (e.g. "Close Star: Companion Presence"), making it easier to trace multi-star system generation step by step.
5. **HZCO Updated for Primary Companions:** When the primary star gains a companion, the system's Habitable Zone Central Orbit (HZCO) is recalculated using the combined luminosity of both stars, ensuring mainworld placement reflects the true binary heat output.
6. **Per-World HZCO (Habitable Zone Accuracy):** Each world now receives its own HZCO calculated from only the stars interior to its orbit — secondary stars and their companion stars contribute to HZCO only for worlds in the appropriate subsystem. This prevents distant companion stars from artificially shifting the habitable zone for worlds they don't actually illuminate.
7. **Accordion Display Polish:** Fixed excessive spacing between labels and values in the Mongoose system accordion. Atmosphere gas components and taint entries are now capped at the top two results in the display, keeping the panel readable for complex atmospheres. Added atmospheric pressure to UI.
8. **Octagon Filter Symbol:** Added an octagon as a new shape option in the Advanced Filter styling panel.
9. **Gas Giant Ring Visibility:** The ring symbol on gas giants is now 2–3× thicker, making it clearly visible when zoomed out to subsector or sector scale.

### [v0.9.2] - 2026-04-16
1. **T5 Editable System Fields:** All fields in the Traveller 5 System Details accordion are now inline-editable — star type, decimal, and size class; physical properties (diameter, gravity, mass) for all worlds and moons; rotation state; climate zone; worldType (with a warning that changing it affects atmospheric generation on next re-expansion); and UWP for all non-mainworld bodies. Edited fields are highlighted and persist in the workspace JSON.
2. **T5 Body & Satellite Names:** Every planet and moon in a T5 system now has an editable name field in the accordion header, defaulting to the system name and orbit position (e.g. *Regina 3*, *Regina 3-a*).
3. **T5 Manual Field Preservation:** Manual edits survive system re-expansion — when a T5 system is regenerated, user-set values are restored onto the new system by matching star and orbit index. Only an explicit hex clear removes them.
4. **T5 Belt UWP Fix:** Planetoid Belts now correctly display and expose their full UWP for editing. Per T5 rules, belts receive social stats (population, starport, government, law, tech level); the previous renderer was incorrectly suppressing this.

### [v0.9.1] - 2026-04-16
1. **CT Editable System Details:** All fields in the Classic Traveller System Details accordion are now inline-editable — star classifications, physical properties (diameter, gravity, mass, temperature, rotation, axial tilt, distance, orbital period), and UWP for non-mainworld bodies. Edited fields are highlighted and persist in the workspace JSON. Manual edits survive regeneration where orbit positions match; only an explicit hex clear removes them.
2. **CT Body & Satellite Names:** Every planet, captured planet, and satellite in a CT system now has an editable name field in the accordion header, defaulting to Roman-numeral position names (e.g. *Regina III*, *Regina III-a*).
3. **Auto Route Jump Limit:** Maximum jump size for Auto Filter Routes increased from 8 to 20.

### [v0.9.0.2] - 2026-04-15
1. **MgT2E Life Roll Fix:** Corrected a bug where the biospherics engine rolled individually for life on every solid world in the system. Per WBH rules, only the mainworld (top-down) and habitable-zone worlds receive a full biomass evaluation; all remaining inhospitable worlds are resolved with a single collective 2D roll — a natural 12 means trace life exists on one randomly chosen body.

### [v0.9.0.1] - 2026-04-15
1. **Sector Name Display:** Added configurable sector name labels to the map. Names appear at zoom levels below 0.3 (when hex detail is suppressed), rendered at a 30° angle across each sector in the TravellerMap style. Names are auto-populated from Imperium and Universe imports, editable manually via a new "Edit Sector Names" grid dialog in the Settings panel, and persisted in the workspace JSON.

### [v0.9] - 2026-04-15
1. **RTT World Details Sync:** Edits made to a mainworld's UWP in the World Details panel now correctly propagate into the RTT System Details accordion — the two views stay in sync after every save.
2. **RTT World Naming:** Every body in an RTT system (planets, moons, gas giants, satellites) now has an editable name field directly in the System Details accordion header. Bodies default to auto-generated names derived from the system name and orbital position (e.g. *Regina III*, *Regina III-a* for its first moon). Custom names are saved per-body, persist with the system JSON, and are shown in italic to distinguish them from defaults. The mainworld name is also independently editable without changing the system name.
3. **RTT System Details:** Fields in the RTT System Details can be edited.

### [v0.8] - 2026-04-14
1. **Auto Filter Routes:** Added Auto Route generation from the Filter window — connect filtered worlds via shortest-path bridging, with custom color, jump range, and named route groups; rendered as a distinct "Filter" route layer beneath manual routes
2. **Point-to-Point Auto Routes:** Added point-to-point pathfinding between any two hexes, with optional restriction to filtered worlds only
3. **Zoom LOD Rendering:** At zoom levels below 0.3, hex grid lines, text, and icons are suppressed; only background fills and selections are drawn, significantly improving performance when zoomed out to sector or universe scale
4. **IndexedDB Persistence:** Added `db_manager.js` — automatically mirrors `hexStates` and `sectorRoutes` to IndexedDB so work survives browser refresh without a manual JSON save
5. **Route Layering:** Filter routes always render beneath manual (Xboat/Trade/Secondary) routes; all four types have independent visibility toggles in the Filter window
6. **Side-by-Side Route Offset:** Multiple routes sharing a segment are spread apart at zoom ≥ 0.3 so they remain individually visible
7. **Chunked JSON Save:** Workspaces exceeding 250 MB are automatically split into multiple numbered JSON parts on save; loading prompts the user to select all parts together so no data is lost on very large maps

### [v0.7.4] - 2026-04-13
1. **Import the Universe:** Added experimental bulk import of the full 16×8 OTU sector canvas
2. **Numeric Sector IDs:** Refactored hex IDs from letter-based to numeric (legacy JSON auto-migrated on load)
3. **Imperium Data:** Sector list now fetched live from travellermap API with correct OTU coordinates
4. **Canvas Scaling:** Sector and subsector grid lines now span the full canvas at any grid size
5. **Undo Stack:** Capped at 5 snapshots for canvases larger than 35 sectors to protect memory
6. **Zoom:** Extended zoom-out limit from 0.1 to 0.03
7. **API Courtesy:** Enforced 1-second delay after every live travellermap API call; sectors cached for 24 hours

### [v0.7.3] - 2026-04-12
1. **Mongoose Socioeconomic:** Fixed bug that did not check if Ix, Cx, or Ex could be inherited
2. **Mongoose System Expand:** Fixed bug that did not make use of T5 Stellar information and PBG
3. **Import Sector .tsv:** Fixed bug that did not capture Worlds value
4. **Generate Xboat:** Added user options on range and jump distances
5. **Import Imperium:** Added the option to bulk import Imperial Sectors

### [v0.7.2.1] - 2026-04-11
1. **Settings Menu:** Added Solo-6 button

### [v0.7.2] - 2026-04-11
1. **Filter Engine Expansion:** Added Belt and Travel Zone filters
2. **Filter UI:** Created new Filter section for Belts, GG, Zones
3. **All Engines:** Created Belt and GG counts to be used for filters in creation methods of all engines
4. **JSON Load/Save:** Ensured Belt and GG count included in all JSON saves, and added to any legacy JSON being loaded
5. **Sector Import:** Fixed bug that prevented Travel Zones from being imported

### [v0.7.1] - 2026-04-10
1. **Filter Engine Expansion:** Added "Gas Giant" and "Total Population" filters.
2. **Filter Engine Expansion:** Added the ability to use k, m, b as shorthand for thousands, millions, and billions in the total population filter
3. **T5 Pop mod:** Fixed a bug in the T5 engine producing Population mods of 0 when population > 0
4. **Hex Background:** Added as an option outside of filtering.  Hex backgrounds can be placed on selected hexes via the context menu.

### [v0.7] - 2026-04-07
1. **Political Mapping & Referee Utility:** Initiated Phase 7.0 development.
2. **Allegiance & Notes:** Implemented manual entry fields for Allegiance codes and Referee Notes in the Main World UI.
3. **Allegiance Selection:** Implemented a way to mass change Allegiance through selection and right click.
3. **Hex Background:** Added to filter styles
4. **White Background Mode:** Added in settings

### [v0.6.1] - 2026-04-07
1. **Statistical Auditor Integration:** The StatisticalAuditor is now fully integrated into all bulk generation macros (CT, MgT2E, T5, and RTT) within macro_orchestrator.js.
2. **Statistical Auditor Integration:** It now also triggers for single-system regeneration via the Context Menu. When you regenerate a single hex, the console will now output a specific "Subsector-scale" audit for that system, allowing you to see exactly how that system's properties align with expected Traveller distributions.
3. **Refined Thermal Physics (MgT2E):** Patched a significant scaling issue in mgt2e_world_engine.js. Previously, the tidal heat calculation for moons incorrectly used the star's mass instead of the parent planet's mass, leading to nonsensical temperature overflows. Internal heat (inherentK) is now physically capped at 200K to ensure consistent climate modeling.
4. **UI/Console Parity:** The StatisticalAuditor now outputs color-coded [PASS] and [STATISTICAL WARNING] flags directly to the browser console, providing immediate feedback on whether your current sector generation is matching the target RAW (Rules-As-Written) frequency tables.
5. **T5**: Fixed starport distribution; size 0 mainworlds now possible;
6. **CT**: Fixed atmosphere penalty for mainworlds in top down generation

### [v0.6] - 2026-04-06
1. **ALL**: Refactored code to eliminate duplicates and move common functions to data files
2. **ALL**:  Added name to filter window
3. **RTT**: Removed superfluous outerDM = -1; Reduced the number of worldless systems to about 8%
4. **RTT**: Fixed incorrect Flare Star check formula
5. **MGT2E**: Fixed size string parsing showing NaN instead of Size S.  
6. **MGT2E**: Added Culture Quirks to world generation
7. **CT**: Built universal ct_stellar_engine.js to remove duplication between ct_topdown_engine.js and ct_bottomup_engine.js
8. **CT**: Unifying stellar generation fixed bugs in top_down and bottom_up companion generation
9. **CT**: Fixed orbital slot allocation
10. **CT**: Fixed Gas Giant presence in system generation
11. **CT**: Fixed mainworld as satellite frequency
12. **T5**: Refactored social engine (including TL) resolving infrequent systems with high tech levels


### [v0.5.7.3] - 2026-03-30
1. **Renderer**: Implemented logic to differentiate Gas Giant icons based on the main world's status as a planet or moon.
2. **Renderer**: Optimized icon sizing and map placement to improve the clarity of jump routes and prevent asset overlap.
3. **Renderer**: Implemented deterministic Gas Giant variant selection (Ringed vs. Solid) based on system hex-seed.
4. **Classic Traveller**: Resolved a bug affecting Gas Giant presence in system generation.
5. **Classic Traveller**: Fixed a bug in Gas Giant orbital slot allocation.
6. **UI**: Resolved a bug where the RTT System secondary window remained open after closing the hex editor.


### [v0.5.7.2] - 2026-03-29
1. **System**: Implemented **multi-color cycling** for Asteroid Belt clusters, allowing visual representation of multiple matching rules across individual rocks.
2. **Filter**: Integrated "Asteroid Belt" into the choice of Icon Styles and established a new **default rule** that automatically applies the belt icon to all Size 0 worlds.
3. **UI**: Expanded the Filter Engine suite with four new icon styles (**Square, Diamond, Rounded Rectangle, and Asteroid Grid**), each featuring stripe-based multi-color support and ring-boundary safety.

### [v0.5.7.1] - 2026-03-29
1. **System**: Added a global setting to customize the default color of planetary bodies on the hex map.
2. **UI**: Refactored the filter interface into a persistent accordion layout, enabling simultaneous access to both filter settings and the active rules ledger.
3. **UI**: Extended filter styling options to include advanced typography (Italics and Underlining).
4. **UI**: Added a "Hide systems without worlds" toggle to the settings panel to declutter the map.
5. **Bug Fix**: Resolved an issue where active filter rules were not automatically triggered upon sector load or import.


### [v0.5.7] - 2026-03-28
1. **UI**: Added multiple color support to filter rules.
2. **UI**: Added ability to export and import filter rules.

### [v0.5.6] - 2026-03-27
1. **UI**: Added ability to enable or disable color and icon style in the filter rules.
2. **UI**: Refined side panel headers for Help and Settings to prevent overlap with floating toggle buttons.
3. **UI**: Added ability to use three colors on filter rules (primary, secondary, and ring).
4. **UI**: Resolved accordian bug where the detailed displays were not opening
5. **UI**: Resolved jump mask travel time bug that was caused by v0.5.5
6. **UI**: Resolved hex editor positioning bug

### [v0.5.5.1] - 2026-03-27
1. ***UI***: Added shortcut icon on screen

### [v0.5.5] - 2026-03-27
1. ***UI***: Added shortcut menu as a side panel.   

### [v0.5.4.1] - 2026-03-25
1. **Shortcuts:** Added **F Key** to **Open Filter Window** (Filter Engine).

### [v0.5.4] - 2026-03-24
1. **System Editor:** Ability to edit and save more fields across all generation engines.
2. **Filter Control:** Added filter and custom coloring rules.

### [v0.5.3] - 2026-03-24
1. **Socioeconomics:** Resolved P-Value / Population Multiplier mismatch when expanding existing worlds. All UWP characteristics and the Population digit are now correctly inherited from the source world.
2. **Architecture:** Refactored `mgt2e_socio_engine.js` and `ui_menus.js` to ensure UWP immutability during world expansion.
3. **Journey Math:** Implemented high-precision planetary diameter support for jump distance calculations. Travel times for Gas Giants and large worlds now use their physical `diamKm` instead of UWP size estimates, ensuring a strict and accurate "100-Diameter" limit.
4. **Bug Fix:** Resolved a `ReferenceError` in `generateMainworldUWP` where certain UWP variables (`size`, `atm`, `hydro`) were not correctly declared, causing bulk macros to fail on empty hexes.
5. **Bug Fix:** Resolved a "False Stellar Masking" bug on moons and satellites. Moons now correctly inherit their parent world's distance (AU) for stellar masking checks, preventing them from defaulting to 0 AU and falsely appearing "inside" the star's jump limit.

### [v0.5.2] - 2026-03-23
1. **Architecture:** Refactored `input.js`.
2. **Mongoose Engine:** Socio-economic expansion now preserves existing population digits during generation (adds T5 compatibility).
3. **T5 Engine:** Resolved `_tResult is not defined` reference error during system expansion when logging orbital data.

### [v0.5.1] - 2026-03-21
1. **System Expansion:** Added Times to Jump Point.

### [v0.5] - 2026-03-20
1. **Mongoose 2E Engine:** Implemented New Mongoose Bottom-Up Generation.
2. **Cross-Engine Compatibility:** Implemented cross-engine system expansion, allowing hexes imported or generated in T5 or Classic Traveller to be seamlessly expanded using the Mongoose Top-Down engine (and vice versa) while strictly preserving pre-existing stellar profiles.

### [v0.4.3.1] - 2026-03-20
1. **Mongoose 2E Engine:** Corrected Mongoose hot star bug.

### [v0.4.3] - 2026-03-18
1. **Mongoose 2E Engine:** Refactored legacy generators into a modular Top-Down architecture.
2. **Architecture:** Replaced monolithic chunk calls with a unified `generateMgT2ESystemTopDown` orchestrator.
3. **UI Integration:** Updated individual and macro generation handlers to use the new modular engine.

### [v0.4.2.1] - 2026-03-18
1. **T5 Engine:** Corrected T5 orbit error

### [v0.4.2] - 2026-03-17
1. **T5 Engine:** Refactored T5 engine into modular components.

### [v0.4.1] - 2026-03-17
1. **Classic Traveller Engine:** Fixed Satellite Radius display issue where a '?' appeared before the 'R' value.

### [v0.4] - 2026-03-16
1. **Classic Traveller Engine:** Added Bottom Up Full CT system generation.

### [v0.3.1.1] - 2026-03-16
1. **UI:** Update Splash Screen

### [v0.3.1] - 2026-03-16
1. **Architecture:** Segregated CT Rules

### [v0.3.0] - 2026-03-16
1. **UI:** Updated UI to allow full top down system generation on populated hexes.
2. **Modular CT Engine:** Refactored CT engine into multiple files.

### [v0.2.0] - 2026-03-14
1. **Logging:** Added automated testing for CT and RTT world generation.
2. **Mongoose System Generation:** Removed unneccessary Planetoid Belt fields from Mongoose World Details.
3. **Mongoose System Generation:** Added Significant Bodies to Asteroid Belt mainworld systems.

### [v0.1.10.2] - 2026-03-13
1. **Mongoose Classification Fixes:** Corrected formulas for mongoose classification generation.

### [v0.1.10.1] - 2026-03-13
1. **T5 System Generation:** Corrected formulas for t5 system generation.
2. **T5 System Generation:** Added world types for non-mainworlds
3. **T5 System Generation:** Removed AI house rules for orbital periods, orbital rotation and temperature.

### [v0.1.10] - 2026-03-13
1. **T5 Mainworld Generation:** Corrected formulas for mainworld generation.
2. **T5 Mainworld Generation:** Added full stellar details and PBG to T5 mainworld generation.

### [v0.1.9.1] - 2026-03-12
1. **RTT Engine:** Removed asteroid symbol from empty stars in the hex map.
2. **RTT Engine:** Now chooses random special base from list instead of providing list
3. **RTT Engine:** World View now shows check boxes for all bases.

### [v0.1.9] - 2026-03-12
1. **Bulk Macros:** Changed CT bulk macro to **Ctrl + Alt + C**.
2. **Dynamic Grid Scaling:** Resized the global map from 8x4 sectors to **7x5 sectors**.
3. **Context Menu:** Added full system generation macros to the context menu.
4. **RTT Generation:** Added RTT system generation and macro.

### [v0.1.8.12] - 2026-03-11
1. **Mongoose Socioeconomics:** Updated Resource and PCR formulas to incorporate values from Mongoose System Generation.
2. **Mongoose System Generation:** Updated Tech Level Refinement to incorporate values from Mongoose System Generation.
3. **Geological & Thermal Integration:** Finalized the integration of Inherent Heat from tidal and radioactive sources.
4. **Mongoose Mainworld Generation:** Added logic to ensure TL followed Core Rulebook including environmental minimums.

### [v0.1.8.11] - 2026-03-11
1. **Thermal & Seismic Overhaul:** Implemented the World Builder's Handbook 4th-power temperature addition model, combining solar luminosity with inherent geological/tidal heat.
2. **Advanced Albedo & Greenhouse Logic:** Refactored albedo scaling for Rocky/Icy transitions and implemented atmosphere-specific Greenhouse Factor (GF) variance.
3. **Seismic Stress Model:** Integrated a three-component stress engine (Residual, Tidal Stress, Tidal Heating) to drive planetary volcanism and tectonic activity.
4. **Life Profile Logic Refinement:** 
    - **Biodiversity:** Implemented the strict `2D - 7 + CEILING((Biomass + Biocomplexity) / 2)` formula.
    - **Compatibility:** Refactored DMs to prioritize atmospheric taints and age penalties (8.0+ Gyr), ensuring mandatory floor rounding for final ratings.
    - **UI Integration:** 
        - Added "Native Life" field to the Mongoose system accordion (4-digit ehex profile).
        - Integrated "Res" (Resource) rating for all terrestrial worlds and moons, placed after Habitability for consistent system navigation.

### [v0.1.8.10] - 2026-03-11
1. **Physical Generation Formulas:** Adjusted `mgt2e_calculateTerrestrialPhysical` and corresponding validators to conform exactly to the Continuation Method's strict dimensional formulas (0.001 tolerance testing).
2. **Tidal Lock Logic Integration:** Implemented an overarching celestial orbit gate checking for primary tidal locking and subsequent spin state overwrites for moons and mainworlds within tight binary orbits.
3. **Tidal Amplitude Engine:** Implemented comprehensive tidal effect calculations (Scenarios A-E) and integrated "Tidal Amp" readouts into the star system accordion UI.

### [v0.1.8.9] - 2026-03-10
1. **Day Length Refinement:** Fully integrated World Builder's Handbooks rules for computing rotation multipliers (x2 for small/gas giants vs x4) and added secure processing for >90 degree retrograde solar day fractions.
2. **Atmosphere Composition Interface:** Clamped accordion atmospheric gas readouts to explicitly display the top 3 dominant planetary gases out of consideration for UI space.

### [v0.1.8.8] - 2026-03-10
1. **Refactored Mongoose System Build:** Subdivided the 5000+ line `mgt2e_engine.js` into targeted modules (Mainworld, Socioeconomics, and System physics) for easier maintainability and read state initialization.

### [v0.1.8.7] - 2026-03-09
1. **Atmosphere Physics Logging:** Implemented comprehensive structural logging for terrestrial world atmosphere generation (Modules 1-6), covering pressure math, oxygen fraction/ppo, scale height, and detailed taint subtype/severity/persistence rolls.
2. **Forbidden Zone Resolution:** Refactored the Baseline Orbit (Mainworld) conflict resolution logic to use official tabletop variance rules (`2D-7 / 10`) when an anchor falls within a gas giant's Forbidden Zone.
3. **Stability Bug Fixes:** Fixed a physical boundary error in Planetoid Belt Significant Body placement where orbits were incorrectly calculated at 8x instead of 10x span.
4. **Stellar Audit Enhancements:** Updated the system audit to account for randomized atmospheric mechanics and dynamic orbital shifting for mainworld anchors.
5. **Atmosphere Generation:** Implemented automated audit checks for physical constraint validation (Vacuum/Size, ppo math, Taint loopbacks, and Gas physics).

### [v0.1.8.6] - 2026-03-09
1. **System Interface:** Updated Atmosphere logic.
2. **Non-Habitable Atmosphere Refinement:** Refactored the base atmosphere generation logic to fully implement official Hot and Cold Atmosphere tables, including deviation scaling for inner orbits and automated hazard/taint flags for extreme environments.
3. **Atmosphere Audit Logic:** Added post-roll checks for Extreme Heat and Irritant edge cases during system expansion.

### [v0.1.8.5] - 2026-03-09
1. **Mongoose System Generation:** Enhanced terrestrial planet logging to include full formulas for composition, density, gravity, mass, and escape/orbital velocity, as well as a physics audit and planetoid belt generation.
2. **System Interface:** Added Gravity, Mass, and Temperature fields to the Star System accordion view for all worlds and moons.
3. **System Interface:** Added composition and density to the Star System accordion view for all worlds and moons.
4. **Mongoose System Generation:** Added physics audit to the Star System accordion view for all worlds and moons.
5. **Mongoose System Generation:** Added planetoid belt generation to the Star System accordion view for all worlds and moons and associated automated testing.

### [v0.1.8.4] - 2026-03-09
1. **Mongoose System Generation:** Updated automated testing for mainworlds as moons.

### [v0.1.8.3] - 2026-03-09
1. **Moon Quantity Refactor (Step 3):** Implemented "Per Dice" penalties for worlds in unstable environments (Orbit < 1.0, star adjacency, forbidden zones).
2. **System Spread & Dim Primary DMs:** Added global quantity modifiers for low-spread systems and dim M-Type/Brown Dwarf primaries.
3. **Gas Giant Special Sizing (Step 4):** Implemented the Scenario B Special Sizing table for Gas Giant moons (Tiny, Standard, and Special brackets).
4. **Extreme Moon Constraint:** Implemented the "Sub-Stellar Companion" rule where moons resulting in Size G (16) are automatically converted into Small Gas Giants (GS), with potential Medium Gas Giant (GM) upgrades for Large Gas Giant parents.

### [v0.1.8.2] - 2026-03-09
1. **HZCO Calculation:** Implemented star-specific HZCO for S-Type worlds and summed luminosity derivation for P-Type circumbinary worlds.
2. **Effective Deviation:** Implemented non-linear "Effective Deviation" formulas for inner system orbits ($HZCO < 1.0$) to ensure realistic orbital crowding.
3. **Baseline Orbit Refinement:** Updated Step 3 logic with dynamic DMs for system complexity and branching formulas (multiplication/division) for dim-star habitable zones.
4. **Orbital Placement Refactor:** Implemented global empty orbit distribution and dynamic spread calculation based on baseline density.
5. **Slot Generation Loop:** Unified placement logic using a slot generation loop with a `baselineNumber` override to anchor the Mainworld.
6. **Forbidden Zone Jumps:** Replaced static forbidden zone logic with a dynamic "jump" method that preserves orbital spacing across gravitational gaps.
7. **Anomalous Planets (Step 7):** Added 2D-roll-based generation of anomalous orbits (up to $+3$ worlds) during system inventory.
8. **Global Placement Sequence (Step 8):** Implemented strict ordering (Mainworld -> Empty -> GG -> Belt -> TP) with specific Capture rules for Mainworlds being taken as Gas Giant moons.
9. **Updated Eccentricity (Step 9):** Implemented the 2D-roll-based eccentricity table with modifiers for P-Type orbits, old inner systems, and planetoid belts.
10. **Precision Orbital Periods:** Implemented high-precision period calculations factoring in interior stellar mass (P-Type) and planetary bulk (Solar unit conversion).
11. **Stellar & Orbital Audit:** Added an automated system-wide validation function (`runStellarAudit`) to verify orbital sequence, period accuracy, baseline anchoring, and gravity stability.
12. **Audit Capture Rule:** Updated anchor validation to correctly account for Mainworlds captured as moons by using parent body orbits.

### [v0.1.8.1] - 2026-03-09
1. **Mongoose Stellar Generation:** Implemented specialized generation for White Dwarfs (D) including progenitor mass/lifespan and Mass-adjusted interpolation from official aging tables.
2. **Mongoose Stellar Generation:** Implemented specialized generation for Brown Dwarfs (BD) featuring baseline L/T/Y type determination and mass-dependent cooling/aging logic (1-2 subtypes per Gyr).
3. **Mongoose System Generation:** Refined Non-Primary Star algorithms (Twin, Sibling, Random, Lesser, Other) with distinct logic paths and detailed audit logging.
4. **Mongoose System Generation:** Improved Age logic for post-stellar and substellar primary objects.
5. **Mongoose System Generation:** Added detailed logging for allowable orbit calculation.

### [v0.1.8] - 2026-03-08
1. **Mongoose Stellar Generation:** Added Hot Star types
2. **Mongoose Stellar Generation:** Subtypes now random 0-9
3. **Mongoose Stellar Generation:** Added stellar details (Mass, Temp, Diam, Lum) to generation log
4. **Mongoose System Generation:** Detailed logging for Age, Eccentricity, and all die rolls
5. **Mongoose System Generation:** Refactored stellar orbit classes to distinguish Close, Near, Far, and Companion stars
6. **Mongoose System Generation:** Implemented official Non-Primary Star Determination rules with separate Secondary and Companion columns and accurate DMs.

### [v0.1.7.6] - 2026-03-08
1. **Mongoose Socioeconomics:** Updated Downport logic - all starports except 'X' now have downports present.
2. **Mongoose Socioeconomics:** Removed Military Risk and Factional Conflict rolls and associated modifiers.
3. **Mongoose Socioeconomics:** Removed Military Readiness rolls and its impact on the final military budget.
4. **Mongoose Socioeconomics:** Renamed "Efficiency" to "Effect" for all military branches and expanded Enforcement calculation logs.
5. **Mongoose Socioeconomics:** Clamped minimum Marines Effect to 0 (previously 1).

### [v0.1.7.5] - 2026-03-08
1. **Mongoose Socioeconomics:** Expanded "Development Rating" (DR) logging to show full formula and intermediate math.

### [v0.1.7.4] - 2026-03-08
1. **Mongoose Socioeconomics:** Renamed "Income Rating (IR)" to "Inequality Rating" and expanded calculation logs.
2. **Mongoose Socioeconomics:** Expanded details in log for GWP and DR calculations.

### [v0.1.7.3] - 2026-03-08
1. **Mongoose Socioeconomics:** Added logging clarifications to MgT2E Socioeconomic Expansion

### [v0.1.7.1] - 2026-03-07
1. **T5 System Generation:** Added detailed logging for T5 system generation.
2. **Mongoose Socioeconomics:** Corrected errors and updated logging in Expanded TL calculations

### [v0.1.7.0] - 2026-03-07
1. **Expanded System Logging:** Added detailed logging for T5 and CT system generation.
2. **Mongoose Socioeconomics:** Now available for T5 and CT generation.
3. **CT System Generation:** Fixed bug that re-rolled mainworld generation details in expanded system.
4. **CT System Generation:** Enforced Tech Level 0 for any subordinate world with Population 0.
5. **CT System Generation:** Enforced Spaceport Y for any world or moon with Size 0 or R.
6. **CT System Generation:** Restored population rolls for Size 0 (Planetoid Belts) while retaining Size R (Rings) at Population 0.
7. **CT System Generation:** Instrumented detailed gravity, mass, and orbital period logging for all bodies.
8. **CT System Generation:** Refactored engine to a "Single-Calculation, Two-Pass Update" model for stable demographics and clear facility logging.

### [v0.1.6] - 2026-03-06
1. **Mongoose Trade Classification Corrections:** Mainworld Generation Trade Codes Ga, In, Ni, Ri, Wa codes had inconsistencies with Core Rulebook.
2. **Mongoose System Generation:** P-value changed to random 1-9, with high population (10+) using the Mongoose "Population A" variant (starting at 1 and incrementing on 1D6 5+).
3. **Mongoose System Generation:** Fixed bug in PCR calculation where Pop 9+ penalty was accidentally added instead of subtracted.
4. **Mongoose Socioeconomics:** Updated Major Cities formula for worlds with Pop 6+ and PCR 1-8 to use the new urbanization-weighted calculation.
5. **Mongoose Socioeconomics:** Added "Judicial System Profile" field to Mongoose expansion logic and UI, including automated generation and logging of judicial codes.

### [v0.1.5] - 2026-03-05
**Updated: CT Mainworld and Book 6 Generation**
- **Bulk CT Macro:** Added **Ctrl + Alt + S** to automate the full Classic Traveller population, mainworld, and Book 6 system expansion sequence for selected hexes.
- **Improved Book 6 Anomaly Logic:** Refactored system anomalies to use separate independent rolls for "Empty Orbits" and "Captured Planets" with specific DMs for B/A type stars.
- **Enhanced System Generation Logging:** Instrumented the entire CT generation pipeline with the new Batch Logging Architecture, providing detailed traces of orbital placement, Gas Giant/Planetoid assignments, and subordinate world stats.
- **CT Tech Level Generation Fix:** Aligned Classic Traveller TL logic with Book 6 rules by including Atmosphere 15 (F) in modifiers and standardizing the 1D roll helper.
- **Starport X Red Zone Logic:** Updated all three generation engines (CT, MgT2E, T5) to automatically assign a **Red Travel Zone** if the generated mainworld has a Starport of 'X'.
- **Optional Development System Level Logging:** Incorporated a new Batch Logging Architecture that allows for capturing deterministic plaintext generation traces (including system names and coordinates) via a settings toggle.

### [v0.1.4.1.2] - 2026-03-04
**Added: Machine-Agnostic Naming Determinism**
- **Eliminated LocalStorage Bias:** The `usedNames` tracking is no longer persisted in `localStorage`. This ensures that a fresh load of the app always produces the same naming sequence for a given seed, regardless of the machine's history.
- **Strict Order Independence:** Removed the name-splicing logic that made results dependent on the order in which hexes were generated. Naming is now strictly tied to the `masterSeed + hexId` hash.
- **Alphabetical Pool Standardization:** Added an automatic sort to the name pool on load to ensure cross-browser and cross-environment consistency even if the source `names.js` is modified.

### [v0.1.4.1.1] - 2026-03-04
**Fixed: Keyboard Shortcut Input Collision**
- **Input Focus Guard:** Implemented a global guard for the `keydown` event listener to prevent routing shortcuts (G, R, Y) from triggering while typing in `input` or `textarea` elements. This fixes a literal "can't type the letter 'r'" bug in the settings panel.
- **Escape Key Exception:** Refined the logic to ensure the **Escape** key remains functional even when a text field is focused, allowing users to still close modals via the keyboard.

### [v0.1.4] - 2026-03-04
**Added: Coordinate-Based Seeding & Randomization Controls**
- **Coordinate-Based Seeding (The Gold Standard):** 
    - Implemented a localized seeding system where every world's generation is tied to its specific hex coordinates and a Master Seed.
    - Re-seeding occurs at the top of every generation function, ensuring hex 0101 is always identical for a given seed, regardless of generation order.
- **Randomization Control Panel:**
    - Added a "Generation Seed" field to the Settings menu.
    - Included a "Randomize Seed" button for quick universe variation with full persistence via `localStorage`.
- **Deterministic Name Generation:** Refactored the naming engine to use location-locked hashes, ensuring system names are constant for any given Master Seed.
- **UWP Clamping & Compliance:** Added the `clampUWP` logic to all engines to ensure generated values stay within standard Traveller limits (e.g., Hydrographics 0-A, TL 0-X), ensuring 100% compatibility with external tools like TravellerMap.com.
- **Seeded Bulk Generation:** Integrated `reseedForHex` into the "Auto-Populate" tool for deterministic map layouts.
- **Enhanced TravellerMap XML Export:** Added routes to our export function.

### [v0.1.3] - 2026-03-04
**Added: Trade/X-Boat Routes & History System**
- **Autonomous X-Boat Network:** Implemented calculation and autonomous Jump-4 routing to link high-traffic worlds.
- **Manual Cartography Suite:** Added a dedicated "Hold-to-Draw" system for hand-tailored sector routes:
    - **G Key:** Draw/Toggle **Green (Xboat)** routes.
    - **R Key:** Draw/Toggle **Red (Trade)** routes.
    - **Y Key:** Draw/Toggle **Yellow (Secondary)** routes.
- **History System (Undo/Redo):** Integrated a 50-step state-snapshot system. Users can undo (**Ctrl+Z**) and redo (**Ctrl+Shift+Z**) manual routes, bulk system expansions, or batch hex clears.
- **Data Integrity & Maintenance:**
    - **Orphaned Route Cleanup:** Deleting or resetting a hex now automatically prunes any connected routes to prevent "ghost lines."
    - **JSON Persistence:** Map routes are now fully serialized and saved within the Sector JSON file.
    - **Duplicate Prevention:** Smarter routing logic prevents overlapping or redundant lines between identical nodes.
- **UI & Performance Fixes:**
    - **Help Window (v2):** Redesigned the in-app Help Modal (Esc) with a two-column layout documenting all new shortcuts.
    - **Mongoose Macro:** Unified the `Ctrl+Shift+M` bulk expansion into a single undoable transaction.
    - **Dynamic Route Previews:** Added dashed color-coded previews during manual route creation.

### [v0.1.2] - 2026-03-03
**Added: Unified Travel Zone Utility**
- **Automated Travel Zones:** Implemented automated Travel Zone (Amber/Red) detection for **Mongoose 2e** (Env/Social criteria) and **Traveller 5** (Oppression Score logic).
- **Engine Parity:** Standardized visual highlighting and "Caution" banners across MgT2E, T5, and Classic Traveller system interfaces.

### [v0.1.1] - 2026-03-03
**Added: Subordinate System Socials & Engine Parity**
- **Unified Engine Parity:** Implemented full UWP (Universal World Profile) generation for all secondary planets and moons across **Classic Traveller (CT)**, **Traveller 5 (T5)**, and **Mongoose Traveller (MgT2E)**.
- **MgT2E Dependent Logic:** Added the "Environmental Floor" (Minimal Sustainable TL) and "Dependent World" logic from the *World Builder's Handbook*.
