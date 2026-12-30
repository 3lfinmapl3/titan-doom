# TITAN DOOM

Landscape sci-fi squad shooter for Android (web and iOS later), by Elfinmaple Entertainment.
Human war machines against organic alien swarms: fly one ship, call your squad
in when the fight turns, and survive.

## Status

v0.23: ACT I of the story so far has three missions: the escape over the Titan, Barrow's simulation in the scrapyard, and "Violet", the first flight with a wingman. All adapt to the player, and the second and third can be lost and retried. See `docs/` for the design and module notes.

## Running it

Needs Node 22.12+. For the APK you also need JDK 17+ and the Android SDK (build-tools 35, platform 35).

```
npm install
npm run dev        # play in the browser at http://localhost:5173 (WASD + Space, or touch)
npm test           # unit tests (simulation runs headless)
npm run lint
npm run android    # web build + debug APK in platform/android/

# after new paintings land in ../art_v1 (strips watermark, crops, resizes into public/assets/v1)
powershell -ExecutionPolicy Bypass -File tools/process-art.ps1
powershell -ExecutionPolicy Bypass -File tools/process-art-v2.ps1
powershell -ExecutionPolicy Bypass -File tools/process-art-v3.ps1
powershell -ExecutionPolicy Bypass -File tools/process-art-v4.ps1

# after a ship painting changes (../ship_<name>_t<tier>.png): its picture and outline for the 3D hangar ship
powershell -ExecutionPolicy Bypass -File tools/process-ships-3d.ps1
```

## Docs

- [Architecture](docs/ARCHITECTURE.md) and [code workflow](docs/WORKFLOW.md)
- Modules: [tutorial](docs/modules/TUTORIAL.md), [fleet and store](docs/modules/FLEET.md), [audio](docs/modules/AUDIO.md), [menus](docs/modules/MENUS.md), [3D ships](docs/modules/SHIP_3D.md), [simulation](docs/modules/SIMULATION.md), [squad](docs/modules/SQUAD.md), [ranks](docs/modules/RANKS.md), [explosions](docs/modules/EXPLOSIONS.md), [weapons](docs/modules/WEAPONS.md), [spawning](docs/modules/SPAWNING.md), [the Wreckers](docs/modules/WRECKERS.md), [input](docs/modules/INPUT.md), [saves](docs/modules/SAVES.md)
- [Game design](docs/GAME_DESIGN.md)
- [Story](docs/STORY.md), [the script with every line](docs/story/SCRIPT.md), [story missions](docs/modules/STORY_MISSION.md) and [story art](docs/modules/STORY_ART.md)
- [Threat Director (adaptive difficulty and ranking)](docs/THREAT_DIRECTOR.md)

## Stack

TypeScript, Phaser 4, Vite, and a small hand-written Android WebView wrapper
(no Gradle). Runs offline; no network access; the score and battle sounds are synthesised, big moments are recordings.
