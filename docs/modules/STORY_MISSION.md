# Story missions (`src/story`)

The playable part of "ACT I: The Escape": a cutscene, a 7 to 8 minute mission flown in
the normal battle engine, and a landing. Story and rules are in [STORY.md](../STORY.md); the
films are in [STORY_FILMS.md](STORY_FILMS.md).

```
MenuScene -> CutsceneScene -> MissionScene + MissionHudScene -> LandingScene -> fade to dark -> debrief -> MenuScene
```

The opening ends on the mission's first picture and the landing begins on its last, so there is
no cut in either place. The debrief shows the mission's numbers, what it paid, and CONTINUE.

| File | Does |
|---|---|
| `story/film/` | The opening and the landing; see [STORY_FILMS.md](STORY_FILMS.md) |
| `story/OpeningFilm.ts`, `story/OpeningPainter.ts` | The earlier pixel opening: choreography and drawing |
| `story/script.ts` | `wait`, `until` and the runner that plays a mission script |
| `story/OpeningMission.ts` | The mission itself, in order, in `script()` |
| `story/Dialogue.ts` | Line queue: typing, reading time, tap to hurry |
| `story/visor.ts` | How a helmet's light shows a mood; see [STORY_ART.md](STORY_ART.md) |
| `story/cast.ts`, `story/acts.ts` | Who speaks, how they sound; the acts' names |
| `story/BurstLesson.ts` | The pack that teaches the burst |
| `story/squadrons.ts` | Enemy tuning, and who comes next |
| `story/PilotMonitor.ts` | Judges the player and sets the difficulty |
| `story/Homeward.ts` | Where the base is |
| `ui/GpsPointer.ts` | The yellow arrow to the base |
| `scenes/CutsceneScene.ts` | Shows the film in the chosen look, plays music and sounds by time, SKIP after the first viewing |
| `scenes/MissionScene.ts` | Steps the world and the mission, camera and music |
| `scenes/LandingScene.ts` | Lays the landing over the mission, on the mission's clock (`mission.landing`) |
| `scenes/MissionHudScene.ts` | Controls, hints, comms panel, name entry, pause, ending |

## The script file

[SCRIPT.md](../story/SCRIPT.md) shows every line, pause and scene, and the story's author edits it.
**Before any story change, read it and bring its edits into the game; afterwards, write what is new
into it.** `tests/script.test.ts` compares its lines with the code, word for word, and fails when
they differ. In code, `|` in a line is a pause of 1.4 s and `|0.5|` one of half a second.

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

## Music follows the script

`score` is `calm`, `hunted` or `home`, and null for silence. `warn()` puts the alert on the
comms panel and turns the music to `hunted` in the same moment. After the last fight it is null
for about 6 seconds: only `audio/Ambience.ts` is heard. `home` starts after the welcome and
runs on through the landing. `tests/storyMission.test.ts` checks the order.

## The pixel opening

`OpeningFilm` decides where things are. The Falcon's escape is simulated once: thrown and spinning, then caught by the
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
shortens it. After the last fight the autopilot turns her towards it for a few seconds, then
`mission.landing` starts to count and the landing takes over.

## Rules that keep it fair

- Hull starts at 50%. The first mine follows the ship until it lands, and always leaves 20%.
- During the lessons wreckage and mines only shove, and hull never drops below 15%.
- After "Understood." they cost hull. Only in the last fight can the ship go down; it comes
  back where it fell, with a few seconds of protection.
- Four seconds without a hit and the ship repairs itself, up to 50%.
- Enemies out of gun range are drawn in, so no way of flying can stall the mission.
- Holding FIRE does not charge the burst until the pack arrives. The pack can only be
  finished with the burst, which always clears all of it (`BurstLesson`).

## Framing

`CAMERA` in `MissionScene` sets how close the camera sits. Story missions are closer than the
rest of the game, for small phones. In flight it leans ahead of the ship to show what is coming; in a
fight it hardly leans, because the enemy is behind. During play the call panel sits at the
bottom, clear of incoming debris.

## Saves

`profile.story = { completed, openingSeen, look }`. Older saves get the defaults. `isNewcomer`
decides who sees the short first menu: no missions, ships, EXP or levels. After the
opening the flight training is skipped, because the mission has already taught it.
The first time Act I is finished it pays the Falcon, 300 EXP and the first medal
(`meta/story.ts`). Flying it again pays nothing.

## Mission 2: "Three Blinks"

Every line and scene is in [SCRIPT.md](../story/SCRIPT.md).

| File | Job |
|---|---|
| `story/missions.ts` | The list of missions and which one is next |
| `story/StoryMission.ts` | What all missions share: dialogue, controls, score, hull rules |
| `story/ThreeBlinks.ts` | The flight: rings, practice, Barrow's simulation, the light, the way home |
| `story/Course.ts`, `practice.ts` | The rings, and the pods, turrets and wires to train on |
| `story/Signal.ts`, `blinks.ts` | The far light and the three-blink pattern |
| `story/Bill.ts` | What each knock costs |
| `story/defeats.ts` | Defeats in a row, until the game is closed, and the help they bring |
| `story/HangarVisit.ts` | The scripts before and after the flight |
| `scenes/HangarStoryScene.ts` | Shows both scripts; `after` in its data means the return |
| `ui/HangarLife.ts` | Ships and shooting stars outside the window, sparks where Barrow works |
| `ui/ShipMonitor.ts` | The last picture as Barrow's monitor shows it |
| `ui/debrief.ts` | Rewards and closing line of each mission, and the screen after a defeat |

The STORY button opens a picker once the first mission is done. The path is hangar visit, the way
out (`CutsceneScene` with `index: 1`), flight (`MissionScene`), hangar again with the bill, then the debrief. The first finish pays 300 EXP.

### The simulation can be lost

- The hull never falls below 15% (`world.hullFloor`). When it gets there, `ThreeBlinks.lose()` replaces the rest of the script
  (`divert`): Barrow calls the machines off, and `mission.failed` brings the hangar doors down over the red console.
- RETRY starts `MissionScene` with `again`: the same bill, what the `PilotMonitor` learned, and the steps of help. The flight
  begins with the first wave.
- From the third defeat in a row each step of help (`defeats.ease`) lowers the pressure, the machines' hull and damage, and how
  tough they may become. A win clears it.
- The first volley can't hurt. The Falcon dodges it by herself, and what she hits meanwhile isn't billed.
- Five waves, two before Barrow gets serious and three after; `ACE` decides who gets a sixth. The serious ones are `REAL`
  tougher than the player has shown to handle, except with help. In the tests a pilot who dodges wins every first try; one
  who only circles loses about one in five.

The light (`Signal`) is always beyond the edge of the picture and shines in from a corner. Each place waits 20 s at most.
Afterwards `sendHome` turns the arrow on and `Homeward.approach` sets the distance. The player steers; the base slowly comes
to meet anyone who doesn't.

To add a mission: extend `StoryMission`, list it in `MISSIONS`, and give it rewards in
`meta/story.ts` and a line in `ui/debrief.ts`.

## Mission 3: "Violet"

| File | Job |
|---|---|
| `story/Room.ts` | A place to look around in: things to tap, BACK, SKIP, questions to pick |
| `story/StationVisit.ts`, `VioletHome.ts` | The scripts before and after the flight, shown by `scenes/StationScene.ts` (`after` in its data means the return) |
| `story/WaveMission.ts` | What missions 2 and 3 share: waves made for the player, defeat and retry, the way home |
| `story/Violet.ts` | The flight: runway, lane, the box, the violet light, the battle, the tail, the Crusher, the empty seat, the way home |
| `story/Tow.ts` | The tail on its cable: it swings, and smashes what it hits hard |
| `story/Stage.ts`, `render/StageProps.ts` | Runway, haulers, eyes in the dark, the lamp, smoke; and how they are drawn |
| `story/Trail.ts` | Where the one arrow points while there is nowhere special to go: always the same way, onwards |
| `story/poses.ts`, `ui/Figure.ts` | The poses of Barrow and Voss, and how one fades into the next |
| `ui/Hologram.ts` | The map on beams of green light |
| `ui/pulse.ts`, `PlaceMark.ts` | The ring around a button or a place; past the edge of the screen it becomes the arrow |
| `ui/ScratchPanel.ts`, `scratch.ts` | Barrow's translator: signs that turn into letters, and the other way round for the pilot |
| `ui/WingOrders.ts` | WITH ME and ON THEM |

- `held` keeps everyone who isn't fighting where the script puts them. `letGo` sends them off into the dark.
- Two ships fight, so the waves are larger than in mission 2 and `HARDER` than the player alone could handle.
- Barrow can't be lost: at 12% hull she stalls for 4 s, then comes back with 65%.
- New enemies come from `spawnAt`, outside the widest picture. `gather` lets the crowd fly in slowly from all sides.
- `glide` steers the ship while the player can't: the start of the lane, and the end, when both ships fly on under a slow fade. The world keeps
  running after a scripted level is complete for that reason.
- RETRY begins at `part`: the first battle, the waves after the talk about the Maker, or the Crusher.
- The Crusher shrugs off bullets, gives up after five pods (`FEAST`) and spits scrap between two bites (`TEMPER`). Nothing is given away; help
  comes from `defeats.ease` only.
- `tests/violet.test.ts` and `tests/station.test.ts` fly and walk through all of it with simulated players.
