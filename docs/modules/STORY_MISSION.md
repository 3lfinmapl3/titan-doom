# Story missions (`src/story`)

The playable part of "ACT I: The Escape": a cutscene, then a 7 to 8 minute mission flown in
the normal battle engine. Story and rules are in [STORY.md](../STORY.md); the art is in
[STORY_ART.md](STORY_ART.md).

```
MenuScene -> CutsceneScene -> MissionScene + MissionHudScene -> fade to dark -> debrief -> MenuScene
```

The act's closing cutscene will start from `MissionHudScene.finish()`, where the screen is dark.
Until it exists, the debrief follows directly: the mission's numbers, what it paid, and CONTINUE.

| File | Does |
|---|---|
| `story/OpeningFilm.ts` | The cutscene's choreography: where everything is at a given time |
| `story/OpeningPainter.ts` | Draws the film in pixels |
| `render/PaintedOpening.ts` | Draws the same film painted, at full resolution |
| `story/script.ts` | `wait`, `until` and the runner that plays a mission script |
| `story/OpeningMission.ts` | The mission itself, in order, in `script()` |
| `story/Dialogue.ts` | Line queue: typing, reading time, tap to hurry |
| `story/cast.ts`, `story/acts.ts` | Who speaks, how they sound; the acts' names |
| `story/BurstLesson.ts` | The pack that teaches the burst |
| `story/squadrons.ts` | Enemy tuning, and who comes next |
| `story/PilotMonitor.ts` | Judges the player and sets the difficulty |
| `story/Homeward.ts` | Where the base is |
| `render/BaseRenderer.ts`, `ui/GpsPointer.ts` | The base station, and the yellow arrow to it |
| `scenes/CutsceneScene.ts` | Shows the film in the chosen look, plays music and sounds by time, SKIP after the first viewing |
| `scenes/MissionScene.ts` | Steps the world and the mission, camera and music |
| `scenes/MissionHudScene.ts` | Controls, hints, comms panel, name entry, pause, ending |

Everything in `src/story` is engine-free. `tests/storyMission.test.ts` flies the whole
mission with simulated players.

## How a mission runs

- `mission.step(dt)` runs after each simulation step. `mission.update(dt)` runs once per
  frame in real seconds, so slow motion never slows the dialogue.
- The scenes only read the mission's fields: `controls`, `hint`, `naming`, `calling`,
  `score`, `shot`, `gps`, `home`, `slowTo`.
- The script waits for the player (distance flown, kills, burst fired) or for time.

`new World({ scripted: true })` turns off waves, comms range, alien leash and ranking. The
ship always comes back where it went down. Debris and traps are the shared ones of
[HAZARDS.md](HAZARDS.md); the script sets the territory and which devices appear.

## The cutscene

`OpeningFilm` is the only place that decides where things are, so both looks always show the
same film. The Falcon's escape is simulated once: thrown and spinning, then caught by the
pilot, who overshoots a little before the engines push her away. `storyTime` slows the tumble
and returns to full speed for the getaway. Alien bolts are flown in perspective until they
pass the camera; a test checks that every one leaves the picture.

## How hard it gets

`PilotMonitor` judges each stretch of the mission: steering (knocks and mines hit), evasion
(near misses against hits), survival, speed of kills, and control (aim, kiting). It reads the
facts the Threat Director already collects and turns them into `toughness`, 0..1.

- `squadrons.ts` builds the next squadron from it: how many, which kinds, their hull and
  damage, the rest before it comes and how many of the last one may still be alive.
- It sets the director's `pressure`, so aliens attack more or less often.
- Being shot down lowers it at once and sets a limit a little below that point. The limit
  creeps up again with every clean stretch.

The last fight ends by time, not by kills: the final squadron comes about 7 minutes in, so
the mission is as long for an ace as for a beginner. Someone who taps through the dialogue
still gets more than 6 minutes.

## The way home

`Homeward` owns the base's place in the world. While it is far out of sight it is slid along
the line to the ship, so the distance fits what is left of the story; flying towards it always
shortens it. For the last stretch it stands still, and `BaseRenderer` shows it.

## Rules that keep it fair

- Hull starts at 50%. The first mine follows the ship until it lands, and always leaves 20%.
- During the lessons wreckage and mines only shove, and hull never drops below 15%.
- From the monologue on they cost hull. Only in the last fight can the ship go down; it comes
  back where it fell, with a few seconds of protection.
- Four seconds without a hit and the ship repairs itself, up to 50%.
- Enemies out of gun range are drawn in, so no way of flying can stall the mission.
- Holding FIRE does not charge the burst until the pack arrives. The pack can only be
  finished with the burst, which always clears all of it (`BurstLesson`).

## Framing

`CAMERA` in `MissionScene` sets how close the camera sits. Story missions are closer than the
campaign, for small phones. In flight it leans ahead of the ship to show what is coming; in a
fight it hardly leans, because the enemy is behind. During play the call panel sits at the
bottom, clear of incoming debris.

## Saves

`profile.story = { completed, openingSeen, look }`. Older saves get the defaults. `isNewcomer`
decides who sees the short first menu: no missions, ships, EXP or levels. After the
opening the flight training is skipped, because the mission has already taught it.
The first time Act I is finished it pays the Falcon, 300 EXP and the first medal
(`meta/story.ts`). Flying it again pays nothing.
