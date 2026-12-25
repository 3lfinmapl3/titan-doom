# Story missions (`src/story`)

The playable opening, "Sole Survivor": a cutscene, then a mission flown in the normal
battle engine. Story and rules are in [STORY.md](../STORY.md); the art is in
[STORY_ART.md](STORY_ART.md).

```
MenuScene -> CutsceneScene -> MissionScene + MissionHudScene -> doors -> title card -> MenuScene
```

| File | Does |
|---|---|
| `story/OpeningFilm.ts` | The cutscene's choreography: where everything is at a given time |
| `story/OpeningPainter.ts` | Draws the film in pixels |
| `render/PaintedOpening.ts` | Draws the same film painted, at full resolution |
| `story/script.ts` | `wait`, `until` and the runner that plays a mission script |
| `story/OpeningMission.ts` | The mission itself, in order, in `script()` |
| `story/Dialogue.ts` | Line queue: typing, reading time, tap to hurry |
| `story/DebrisField.ts` | Wreckage and mines around the player |
| `scenes/CutsceneScene.ts` | Shows the film in the chosen look, plays music and sounds by time, SKIP after the first viewing |
| `scenes/MissionScene.ts` | Steps the world and the mission, camera and music |
| `scenes/MissionHudScene.ts` | Controls, hints, comms panel, name entry, pause, ending |

Everything in `src/story` is engine-free. `tests/storyMission.test.ts` flies the whole
mission with simulated players.

## How a mission runs

- `mission.step(dt)` runs after each simulation step. `mission.update(dt)` runs once per
  frame in real seconds, so slow motion never slows the dialogue.
- The scenes only read the mission's fields: `controls`, `hint`, `naming`, `calling`,
  `score`, `slowTo`.
- The script waits for the player (distance flown, kills, salvo fired). Only the later
  mines and the pack's approach have a time limit.

`new World({ scripted: true })` turns off waves, comms range, alien leash and ranking. The
ship always comes back where it went down.

## The cutscene

`OpeningFilm` is the only place that decides where things are, so both looks always show the
same film. The Falcon's escape is simulated once: thrown and spinning, then caught by the
pilot, who overshoots a little before the engines push her away. `storyTime` slows the tumble
and returns to full speed for the getaway. Alien bolts are flown in perspective until they
pass the camera; a test checks that every one leaves the picture.

## Rules that keep the lesson fair

- The first mine follows the ship and speeds up until it lands. Mines and wreckage never
  cost hull.
- Hull never drops below 35%.
- The player's shots fly 1.7 times as far as in the campaign, so misses leave the screen.
- Hunters that circle out of gun range for more than 8 seconds are drawn in, so no way of
  flying can stall the mission.
- Holding FIRE does not charge the salvo until the pack arrives.
- The pack hovers in front of the ship while time is slowed. It can only be finished with
  the salvo, which always clears all of it.

## Saves

`profile.story = { completed, openingSeen, look }`. Older saves get the defaults. `isNewcomer`
decides who sees the short first menu: no missions, ships, EXP or levels. After the
opening the flight training is skipped, because the mission has already taught it.
A mission changes nothing else: no EXP, rank or Alien Tech.
