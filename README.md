# TITAN DOOM

Landscape sci-fi squad shooter for Android (web and iOS later), by Elfinmaple Entertainment.
Human war machines against organic alien swarms: fly one ship, call your squad
in when the fight turns, and survive.

## Status

v1.0 rebuild in progress. The playable v0.4 portrait prototype is in [`legacy/`](legacy/).

## Running it

Needs Node 22.12+. For the APK you also need JDK 17+ and the Android SDK (build-tools 35, platform 35).

```
npm install
npm run dev        # play in the browser at http://localhost:5173 (WASD + Space, or touch)
npm test           # unit tests (simulation runs headless)
npm run lint
npm run android    # web build + debug APK in platform/android/
```

## Docs

- [Architecture](docs/ARCHITECTURE.md) and [code workflow](docs/WORKFLOW.md)
- Modules: [simulation](docs/modules/SIMULATION.md), [squad](docs/modules/SQUAD.md), [weapons](docs/modules/WEAPONS.md), [spawning](docs/modules/SPAWNING.md), [input](docs/modules/INPUT.md), [saves](docs/modules/SAVES.md)
- [Game design](docs/GAME_DESIGN.md)
- [Threat Director (adaptive difficulty and ranking)](docs/THREAT_DIRECTOR.md)
- [Art requests](docs/ART_REQUESTS.md)

## Stack

TypeScript, Phaser 4, Vite, Capacitor (Android). Runs offline; no network access.
