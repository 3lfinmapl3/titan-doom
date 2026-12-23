# Menus and screens (`src/scenes`, `src/ui`)

| Scene | Purpose |
|---|---|
| `TitleScene` | Elfinmaple Entertainment card while the game loads. In a browser it ends on TAP TO CONTINUE, because sound needs a tap. |
| `TitleRevealScene` | Once per start: the Alien Tech crystal lights up on black, TITAN DOOM appears over it, both fade and the menu rises out of black with its music. Tap skips. |
| `MenuScene` | Animated hangar main menu: Campaign, Endless, Store, How to Play, Settings, Credits, Exit (Exit only inside the Android app). |
| `FleetScene` | Lineup before every run: card carousel (swipe or arrows; tap to flip to upgrades), set lead / squad, repair, rename, sell, slots, supply pack, specials of the selected ship, advisor, LAUNCH. |
| `StoreScene` | Tabs: Ships, Power-ups. Each ship card opens that ship's specials hologram. |
| `SettingsScene` | Difficulty, emergency calls, kill cam, hit-stop, shake, battle view, effects and music volume, menu song. |
| `InfoScene` | How to Play (4 pages) and Credits. |

## Shared pieces
- `ui/MetalButton.ts`: the standard button, painted plate plus a coloured light
  strip. 9-sliced and scaled by height, so any size keeps its corners.
- `ui/holo.ts`: buttons and list tiles for hologram panels, drawn as light.
  Never put a MetalButton on a hologram. `holoOpen` and `holoCollapse` are how
  every hologram appears and goes away (flicker, collapse into a line, gone).
- `ui/SpecialsPanel.ts`: see [SPECIALS.md](SPECIALS.md).
- `ui/CommPanel.ts`: carries only squad arrivals and departures, incoming waves
  and bosses, and RECONNECTING while out of comms range (`hold`).
- `ui/GlitchTitle.ts`: the menu title. Dips now and then; a touch turns it into
  the crystal for a moment.
- `ui/HangarBackdrop.ts`: the four painted menu layers with pointer parallax,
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
- `ui/RenameOverlay.ts`: an in-game keyboard (A-Z, 0-9, space, dash), so names
  never come from a browser prompt.

## Back button
`main.ts` asks the front-most running scene with a `handleBack()`: menu screens
go back one step, the HUD pauses/unpauses or leaves a finished level, and the
main menu returns `'exit'`, which closes the app.

## Layout
Screens are laid out for the 1920×1080 safe area plus whatever extra width the
phone has. Menu scenes simply restart on a resize; the battle HUD re-lays out
in place.
