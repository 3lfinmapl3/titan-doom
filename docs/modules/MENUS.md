# Menus and screens (`src/scenes`, `src/ui`)

| Scene | Purpose |
|---|---|
| `TitleScene` | Elfinmaple Entertainment card (logo, glow, chime), then the TITAN DOOM title. Tap skips. |
| `MenuScene` | Animated hangar main menu: Campaign, Endless, Store, How to Play, Settings, Credits, Exit (Exit only inside the Android app). |
| `FleetScene` | Lineup before every run: card carousel (swipe or arrows; tap to flip to upgrades), set lead / squad, repair, rename, sell, slots, supply pack, Berserk toggle, advisor, LAUNCH. |
| `StoreScene` | Tabs: Ships, Power-ups, Specials. |
| `SettingsScene` | Difficulty, emergency calls, kill cam, hit-stop, shake, effects and music volume. |
| `InfoScene` | How to Play (4 pages) and Credits. |

## Shared pieces
- `ui/HangarBackdrop.ts`: the four painted menu layers with pointer parallax,
  a slowly rocking station, ships flying past the bay door and blinking lamps.
  `calm` mode dims it behind panels.
- `ui/StatsPanel.ts`: the hanging display with medal, rank, EXP and Alien Tech.
  Menu, Fleet, Store and the pre-boss break only. Tapping it makes it glitch.
- `ui/Medal.ts`, `ui/RankCeremony.ts`, `ui/RankOrdersPanel.ts`: rank art,
  promotion/demotion scenes, and the Fleet's list of standards and tasks.
- `ui/ConsoleDisplay.ts` + `ui/LevelResults.ts`: the console behind the blast
  doors and the results drawn on it. The HUD's `throughDoors()` swaps screens.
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
