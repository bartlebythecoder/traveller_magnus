# The Orrery — Help Manual

**As Above, So Below** · System Viewer Reference

The orrery (the **System Viewer**) shows a whole star system in motion. This page covers everything
in it. For the rest of the app, see the [FAQ](faq.md).

---

## Contents

- [Opening the orrery](#opening-the-orrery)
- [The controls](#the-controls)
- [Tilting and spinning the view](#tilting-and-spinning-the-view)
- [Elliptical and inclined orbits](#elliptical-and-inclined-orbits)
- [Distances between worlds](#distances-between-worlds)
- [Adding your own objects](#adding-your-own-objects)
- [Zooming down to a world](#zooming-down-to-a-world)
- [Where am I? The breadcrumb trail](#where-am-i-the-breadcrumb-trail)
- [The System Sheet](#the-system-sheet)
- [Recording the orrery as an animated GIF](#recording-the-orrery-as-an-animated-gif)

---

## Opening the orrery

Zoom in with the scroll wheel. At maximum map zoom, **one more scroll-in over a populated hex**
opens the **System Viewer**: a live, animated orrery of the whole system.

---

## The controls

- **Scroll** to zoom the orbits in and out; scrolling in over a world follows it and draws it
  bigger as you zoom
- **Drag** to pan
- **Hold the right mouse button and drag** to tilt and spin the view (see
  [Tilting and spinning the view](#tilting-and-spinning-the-view))
- **Each world wears its own face**: rocky worlds and moons show their globe picture, gas giants are
  banded in the colors of the [System Sheet](#the-system-sheet), and each is lit on the side facing its star. The
  pictures appear over the first moments after a system opens. Exported orrery images show
  the same faces but are always drawn from straight above, even if you've tilted the view. The faces
  are left out in a [players' export](faq.md#6-can-i-share-my-sectors) below **Full UWP**, where worlds stay plain dots so that
  their oceans and climate aren't given away
- **Hover** any body for a tooltip of its stats
- **Zoom in close** on a rocky world or moon, or **click** it, to open its globe (see
  [Zooming down to a world](#zooming-down-to-a-world))
- **Year / Day** fields set the date; **Speed** controls the animation rate; **⏸** pauses it
- **Linear (true scale)** switches from a readable logarithmic orbit layout to true proportional
  distances
- **Simple orbits** draws every orbit as a plain circle (see
  [Elliptical and inclined orbits](#elliptical-and-inclined-orbits))
- **Orbit Lines**, **Hide Moons**, **Hide HZ**, and **Hide MW** declutter the display
- **Distances** (or press **D**) lists how far apart the worlds are (see
  [Distances between worlds](#distances-between-worlds))
- **Objects** places your own station, asteroid, ship or other object on an orbit (see
  [Adding your own objects](#adding-your-own-objects))
- **System Sheet** opens a one-page reference sheet for the system (see
  [The System Sheet](#the-system-sheet))
- **GIF** records the orrery as an animated GIF (see
  [Recording the orrery as an animated GIF](#recording-the-orrery-as-an-animated-gif))
- **Edit System** opens the System Editor on the system you're looking at
  (MgT2E, CT, and T5 only)
- **Scroll out at full view**, press **Esc**, or click **✕** to return to the hex map

The System Viewer's default opening date is configurable in **Settings → Visual Options →
System Viewer**.

---

## Tilting and spinning the view

**Hold the right mouse button and drag** to see the system in 3D: up or down tilts the view, left
or right spins it. The **Tilt** slider does the same without a right button: its middle is edge-on,
and past that you see the orbits from below. **Flat** goes back to the view from straight above.

Tilted, worlds pass in front of and behind each other and their star, and every circle looks like
an ellipse, so use the flat view to judge an orbit's real shape. All orbits are drawn in one plane,
except [inclined ones](#elliptical-and-inclined-orbits).

---

## Elliptical and inclined orbits

- **Elliptical orbits**: MgT2E and Architect of Worlds systems record how stretched each orbit is
  (its eccentricity, shown when you hover over a world), so their worlds and companion stars swing
  nearer to and farther from their star. A very stretched orbit can cross other orbits, so its world
  may now and then pass over another one. The normal view squeezes distances, so use
  **Linear (true scale)** to see an orbit's exact shape. The rules don't say which way an orbit
  points, so its direction is only for display.
- **Inclined and retrograde worlds** (MgT2E only, and uncommon): hover over a world to see its
  inclination or that its orbit is retrograde. An inclined orbit leans out of the plane of the
  others by that angle once you tilt the view; from straight above it is laid flat like the rest.
  The rules don't say which way it leans, so the app picks a direction and keeps it. A retrograde
  world travels around its star the opposite way to the others.
  About 1 system in 28 has an inclined world. To see or set the angle yourself, **Ctrl + Click** the
  hex, open the system's worlds and use the **Inclination (°)** box beside a world's **Ecc** (0 to 90;
  belts have none), then tilt the orrery.
- **Inclined stars** (MgT2E only): generated stars always share one plane, because the rules have no
  inclination for them, but you can set one yourself. The same **Inclination (°)** box is beside the
  **Ecc** of every star except the primary. The star's worlds and companion move up and down with it,
  while their own orbits stay level with the main plane unless you incline them too.
- **Simple orbits** draws every orbit as a plain circle in one plane, so none cross: handy when
  stretched or inclined orbits make a system hard to read or explain to players. It is remembered on
  this computer until you untick it, and GIFs and exported orrery images follow it. Only the picture
  changes: each world keeps its true direction from its star, and the hover details and **Distances**
  still give the real orbit.

---

## Distances between worlds

**Distances** (or press **D**) lists how far each world is from the one you choose, in millions
of kilometers (Mkm), changing as the date moves. When a star is in the way it gives the shortest
path around it; you set how close a path may pass, from 1 to 100 star diameters (default 10). Not
available for RTT systems, which record no orbital distances.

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

---

## Adding your own objects

**Objects** places your own asteroid, station, satellite, ship or other object on an orbit.
The button is in the orrery's top bar.

- Pick the world whose orbit it shares and where it sits: **L4** (60° ahead), **L5** (60° behind),
  **L3** (on the far side of the star) or any angle. On a belt you pick an angle around the belt. It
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

---

## Zooming down to a world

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
   its [regional surface map](faq.md#14-how-do-i-get-regional-surface-maps) opens, centered there.
   Scrolling in alone never opens it.
3. **Places on the globe.** The world's [places](faq.md#15-how-do-i-add-starports-cities-and-other-places-to-a-world)
   show on the globe with the same icons and names as on its regional sheet. Click one to open the
   regional map centered on that place. Untick **Places** in the globe's header to see the world
   without them (it is ticked each time the globe opens); the crosshair and red box stay, and a
   click then lands on the ground you clicked. GM-only places stay hidden until you tick
   **GM-only places** (it is unticked each time the globe opens, and grayed out while **Places** is
   unticked), and a regional map opened from the globe while it is ticked shows them too.

Going back up works the same way in reverse: close the regional map to return to the globe, and
scroll out of the globe (or press **Esc**) to return to the orrery exactly as you left it. Gas
giants and asteroid belts have no globe.

---

## Where am I? The breadcrumb trail

The orrery, the globe and a regional map opened from the globe all show a trail at the top left,
such as **Solo 6 › Bannockburn › Stratton Saint Mar (0103) › Stratton Saint Mar › Surface**:
sector, subsector, system, world and surface. Click any earlier step to zoom back out to it:

- **World** returns to the globe
- **System** returns to the orrery
- **Subsector** or **Sector** closes everything and zooms the hex map to fit that subsector or
  sector

An unnamed sector or subsector shows as *Sector 18* or *Subsector A*.

---

## The System Sheet

Click **System Sheet** in the System Viewer's header for a one-page reference sheet for the
system. A strip of rendered bodies runs across the top, data panels surround it, and a table of
planets sits below. **Download PNG** saves it.

Each star with bodies of its own gets its own sheet. When there's more than one, buttons above
the sheet switch between them (**Home** is the primary star). You can also click a companion on
the strip; it's marked with how many bodies it has.

The System Sheet is also the default system image in **Export Wiki** (see
[FAQ question 6](faq.md#6-can-i-share-my-sectors)), which can include the orrery instead or as well.

---

## Recording the orrery as an animated GIF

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

*This tool is an unofficial fan project and is not affiliated with Mongoose Publishing or
Far Future Enterprises.*
