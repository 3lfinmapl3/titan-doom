# Story films (`src/story/film`, `src/render/film`)

Three films drawn from the painted art in real perspective: the escape over the Titan and the
landing at the station (mission 1), and the way out through the hollow wreck (mission 2). All
join the mission without a cut.

| File | Does |
|---|---|
| `story/film/Lens.ts` | The camera and its projection; a ship's own directions in space |
| `story/film/EscapeFilm.ts` | The opening, 29 s: where the lens, the Falcon, the hunters, shots, fire and wreckage are at any time |
| `story/film/LandingFilm.ts` | The landing, 19 s: approach, beacons, escort, traffic, touchdown |
| `story/film/LaunchFilm.ts` | The way out, 16.5 s: runway, open space, the wreck's rings, the climb |
| `story/film/frames.ts` | Looks up a moment between two simulated frames |
| `render/film/HullPlane.ts` | The ground: one shader that lays a repeating painting to the horizon |
| `render/film/FilmStage.ts` | Draws pictures, lines of light and flat plates in space, far ones first |
| `render/film/filmShip.ts` | A top-view ship as a solid: copies stacked along its height, dark at the bottom |
| `render/film/Pyro.ts` | Fire, smoke and sparks worked out from their age |
| `render/film/EscapePicture.ts`, `LandingPicture.ts`, `LaunchPicture.ts` | Put the films on screen |
| `render/film/TitanBelow.ts` | The hull that goes on sliding by under the mission's first 20 seconds |
| `scenes/reels.ts` | A film as something a scene can play: picture, length, sounds |

The `story` half is engine-free and tested in `tests/storyFilm.test.ts`.

## One space

The films use the battlefield's own units and directions, plus a height. A lens that looks
straight down shows exactly what the game shows, so a film can end or begin on a picture of
the mission:

- `EscapeFilm` ends looking straight down, ship in the middle, at the mission's zoom and
  speed (`HANDOVER`). `CameraDirector.startFrom` eases out of that picture into play.
- `LandingFilm` is given what the mission shows (`Approach`: bearing, heading, zoom, the
  ship's place in the picture) and starts there. `MissionScene.land` hands it over.

- `LaunchFilm` ends on mission 2's first picture (`LAUNCH_HANDOVER`), on the mission's own sky.
  The mission's rocks start outside that picture, so nothing pops in.

They are simulated once in small steps when they are created, then looked up. They are the
same every time, and any moment can be drawn: to tune one, set the scene's time and look.

## Slow motion

The opening is written in its own time. `EscapeFilm.clock` turns seconds on screen into it, and
`shownAt` goes the other way (for sounds). `SLOWED` is the slow motion around the last hunter,
who is hit by the salvo at `HIT_AT` right in front of the lens. Nothing else needs to know.

## The ground

`HullPlane` finds, for every pixel, where its line of sight meets the hull. Then:

- **Relief:** it walks the line through the painting's bright and dark parts, so plates stand
  up and trenches go down. If the game runs below 38 frames per second for 45 frames, relief
  switches off for the rest of the session.
- **Decal:** one more painting on top: the wound, or the landing bay (which stays flat).
- **Edges:** torn for the Titan. The station has a wall below its south edge.
- **Light:** painted lamps pulse, one explosion lights its surroundings, one ship casts a shadow.

Ground paintings must be a power of two in size (1024) and repeat without a seam.

## Changing things

- Timing and camera moves are the `Keys` at the top of each film: pairs of second and value.
- The opening's music is written to `BOOM_AT` (11 s). Move one and the other must follow;
  `tests/score.test.ts` checks it.
- Paintings come from `ClaudeAssets/art_v2` through `tools/process-art-v2.ps1`.

## The scene behind the visor
`story/film/SeatFilm.ts` is a small film of its own in mission 3 (26.4 s): what is where, at any time, in shares of the screen. `scenes/SeatScene.ts` lays it
over the flight, with flat paintings that are moved and scaled, and a shake at each of the two sudden looks. Her lamp is fixed to the cockpit
and blinks three times while it crosses the view. The mission's dialogue runs above it (`Violet.think`). The scene can only be skipped once it has been seen.
