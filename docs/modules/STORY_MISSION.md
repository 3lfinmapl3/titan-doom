# Story missions (`src/story`)

The playable opening, "Sole Survivor": a pixel cutscene, then a mission flown in the normal
battle engine. Story and rules are in [STORY.md](../STORY.md); the pixel art is in
[STORY_ART.md](STORY_ART.md).

```
MenuScene -> CutsceneScene -> MissionScene + MissionHudScene -> doors -> title card -> MenuScene
```

| File | Does |
|---|---|
| `story/OpeningPainter.ts` | Draws the cutscene for a given time |
| `story/script.ts` | `wait`, `until` and the runner that plays a mission script |
| `story/OpeningMission.ts` | The mission itself, in order, in `script()` |
| `story/Dialogue.ts` | Line queue: typing, reading time, tap to hurry |
| `story/DebrisField.ts` | Wreckage and mines around the player |
| `scenes/CutsceneScene.ts` | Shows the painter's frames, plays sounds by time, SKIP after the first viewing |
| `scenes/MissionScene.ts` | Steps the world and the mission, camera and music |
| `scenes/MissionHudScene.ts` | Controls, hints, comms panel, name entry, pause, ending |
| `audio/Drone.ts` | The synthesised eerie bed |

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

## Rules that keep the lesson fair

- The first mine follows the ship and speeds up until it lands. Mines and wreckage never
  cost hull.
- Hull never drops below 35%.
- Holding FIRE does not charge the salvo until the pack arrives.
- The pack hovers in front of the ship while time is slowed. It can only be finished with
  the salvo, which always clears all of it.

## Saves

`profile.story = { completed, openingSeen }`. Older saves get the defaults. `isNewcomer`
decides who sees the short first menu: no missions, ships, EXP or levels. After the
opening the flight training is skipped, because the mission has already taught it.
A mission changes nothing else: no EXP, rank or Alien Tech.
