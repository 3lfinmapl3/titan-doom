# Menus and screens (`src/scenes`, `src/ui`)

| Scene | Purpose |
|---|---|
| `TitleScene` | The studio logo, which stays until the game has loaded and then fades out slowly. In a browser it ends on TAP TO CONTINUE, because sound needs a tap. |
| `TitleRevealScene` | Once per start (and after a reset): the Alien Tech crystal lights up on black, tears over into TITAN DOOM, and the menu rises out of black with its music. Tap skips. |
| `MenuScene` | The pilot's ship on the hangar floor and one big LAUNCH, which starts the campaign with the last lineup. Smaller: Fleet, Store, Endless, Story. Smallest: Settings, How to Play, Credits, Exit (Exit only inside the Android app). For a brand-new pilot LAUNCH starts the story, and the middle group is hidden. |
| `FleetScene` | The lineup, whenever the player wants to change it: card carousel (swipe or arrows; tap to flip to upgrades), set lead / squad, repair, rename, sell, slots, supply pack, specials of the selected ship, advisor, LAUNCH. |
| `StoreScene` | Tabs: Ships, Power-ups. Each ship card opens that ship's specials hologram. |
| `SettingsScene` | Three columns: gameplay (difficulty, emergency calls, kill cam, hit-stop, shake, battle view), audio (volumes, menu song), pilot (name, ID, service record, change name, replay tutorial, reset). |
| `InfoScene` | How to Play and Credits (`ui/creditsRoll.ts`). |

## Getting into the next battle
The menu is built so that playing is the easiest thing to do.
- **LAUNCH always launches.** `readyToFly()` (`meta/fleet.ts`) picks another lead, or patches
  a ship up for whatever EXP there is, when the lead can't fly.
- **No doors.** The engines light, the ship flies out of the bay (`ui/HangarShip.ts`) and the
  battle opens out of the same light (`flyIn`).
- **A reason to go.** Above LAUNCH: what waits in the next level, and the nearest ship or
  upgrade (`meta/goals.ts`). Both are always true.
- **Orders.** Three small goals, one picked (`config/orders.ts`, `meta/orders.ts`,
  `ui/OrderPicker.ts`). A finished order pays EXP and new ones are dealt; an unfinished one
  stays. Nothing is ever taken away.
- **After a run** the results show its best moment, the order and the next goal. ADVANCE or
  AGAIN is the big button, and REPAIR shows only when something is broken.

No timers, daily streaks or random rewards for sale, and no text that scolds.

## Shared pieces
- `ui/MetalButton.ts`: the standard button, painted plate plus a coloured light
  strip. 9-sliced and scaled by height, so any size keeps its corners.
- `ui/holo.ts`: buttons and list tiles for hologram panels, drawn as light.
  Never put a MetalButton on a hologram. `holoOpen` and `holoCollapse` are how
  every hologram appears and goes away (flicker, collapse into a line, gone).
- `ui/SpecialsPanel.ts`: see [SPECIALS.md](SPECIALS.md).
- `ui/CommPanel.ts`: the painted radio panel. Carries squad arrivals and departures, incoming
  waves and bosses, and RECONNECTING while out of comms range (`hold`). In story missions it
  carries the ship's own messages (Reconnecting, Connected, warnings).
- `ui/CallPanel.ts`, `ui/SuitPortrait.ts`: the holographic panel for story calls, and the
  helmeted portrait on it, whose visor light shows the mood.
- `ui/ActTitle.ts`: the act's name before its first scene, dissolving into it.
- `ui/GlitchTitle.ts`: the neon title (menu, credits). Dips now and then; a
  touch turns it into the crystal and back, never changing colour.
- `ui/GlitchMorph.ts`: that change, in torn bands. Also used by the title reveal.
- `ui/ResetPanel.ts`: the question before a profile is erased.
- `ui/HangarShip.ts`: the lead ship, parked with its back to the player, and its launch. The
  ship itself is a 3D model; see [SHIP_3D.md](SHIP_3D.md).
- `ui/Gaze.ts`: where the player looks. Tilting the phone moves the view; on a computer the
  mouse does. Touches never do. `core/tilt.ts` turns the sensor's angles into a view: it
  starts straight ahead however the phone is held, and drifts back there within seconds.
  In the app the sensor is read natively (`TiltReader.java`), by the
  best one the phone has. Browsers only share it on secure pages (https or localhost).
- `ui/HangarBackdrop.ts`: the four painted menu layers, moved by `Gaze`,
  a slowly rocking station, ships flying past the bay door and blinking lamps.
  `calm` mode dims it behind panels.
- `ui/StatsPanel.ts`: the hanging display with medal, rank, EXP and Alien Tech.
  Menu, Fleet, Store and the pre-boss break only. Tapping it makes it glitch.
- `ui/Medal.ts`, `ui/RankCeremony.ts`, `ui/RankOrdersPanel.ts`: rank art,
  promotion/demotion scenes, and the Fleet's list of standards and tasks.
- `ui/ConsoleDisplay.ts` + `ui/LevelResults.ts`: the console behind the blast
  doors and the results drawn on it. `ui/consoleGlass.ts` holds the outline of
  the painted glass, which clips the tint and scanlines. The HUD's `throughDoors()` swaps screens.
- `ui/ShipViewer.ts`: still close-up of a ship with one pass of light.
- `ui/screen.ts`: titles, panels, toasts, `goTo()` (doors
  close, scene switches, doors open) and `restartOnResize()`.
- `ui/Doors.ts`: the painted blast doors, used between screens and for the
  battle results.
- `ui/RenameOverlay.ts`: names ships and the pilot. An in-game keyboard (A-Z, 0-9, space, dash), so names
  never come from a browser prompt.

## Back button
`main.ts` asks the front-most running scene with a `handleBack()`: menu screens
go back one step, the HUD pauses/unpauses or leaves a finished level, and the
main menu returns `'exit'`, which closes the app.

## Layout
Screens are laid out for the 1920×1080 safe area plus whatever extra width the
phone has. Menu scenes simply restart on a resize; the battle HUD re-lays out
in place.
