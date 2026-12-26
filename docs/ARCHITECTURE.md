# Architecture

TITAN DOOM is a TypeScript game on Phaser 4, bundled with Vite. The same build
runs in a browser and inside the Android WebView wrapper.

## Layers

```
            ┌───────────────────────────────────────────────────┐
  scenes/   │ Boot · Title · Menu · Fleet · Store · Settings ·    │
            │ Info · Battle · Hud                    (wiring)     │
            └──────┬──────────────┬───────────────┬─────────────┘
                   │              │               │
  render/   WorldRenderer   ui/ CommPanel     input/ InputHub
            EffectsRenderer     EdgePointers         VirtualJoystick
            ZoneRenderer        SpecialButtons
            Backdrop            MetalButton          FireButton, Keyboard
                   │  reads state      ▲ events          │ ControlIntent
                   ▼                   │                 ▼
  sim/      ┌───────────────── World (pure TypeScript) ─────────────────┐
            │ 15 systems: squad → playerControl → companionAI → alienAI → │
            │ weapons → specials → projectiles → collision → status →    │
            │ motion → drops → level → commsRange → director → cleanup   │
            │ combat.ts · waves.ts · queries.ts · factory.ts (Boss Forge)│
            └───────────────────────────────────────────────────────────┘
  core/     EventBus · Rng · math                    (no dependencies)
  config/   ships · aliens · arena · display          (pure data)
  meta/     fleet rules, orders, goals, story rewards (pure TypeScript)
  audio/    AudioEngine · Samples · sounds · Music · SongPlayer · BattleAudio (Web Audio)
  platform/ SaveStore · profile · lifecycle           (browser/OS glue)
```

### Dependency rules
- `core/` depends on nothing.
- `config/` depends on nothing but types.
- `meta/` and `platform/profile.ts` are engine-free too (ESLint-enforced), so
  every Fleet and Store rule is unit tested.
- `story/` depends on `core/`, `config/` and `sim/` only: missions, dialogue and pixel
  art run without Phaser.
- `sim/` depends on `core/` and `config/` only. **It never imports Phaser**
  (enforced by ESLint), so the whole battle runs in unit tests and could run
  headless (replays, balance bots, the Threat Director's tests).
- `render/`, `ui/` and `input/` may import Phaser and read `sim` state, but never
  change it. They learn about things that happened through `world.bus` events.
- `scenes/` wire everything together and hold no game rules.

### How the SOLID principles show up
| Principle | Where |
|---|---|
| Single responsibility | Each system does one job; renderers only draw; HUD only shows and forwards input. |
| Open/closed | New weapons = config entry + one emitter in `weapons.ts`. New alien behaviour = config + one routine in `alienAI.ts`. Nothing else changes. |
| Liskov | Every `System` and `IntentSource` is interchangeable behind its interface. |
| Interface segregation | The sim sees only `ControlIntent` and `ViewRect`, never input or camera objects. |
| Dependency inversion | The sim publishes events; rendering, HUD and (later) audio subscribe. The sim never calls them. |

## Security

The game is offline and holds no secrets, so the risks are injected code and
tampered or corrupted data.

- **Content Security Policy** in `index.html`: scripts only from the app's own
  origin, no `eval`, no remote hosts. ESLint also bans `eval`, `new Function`
  and implied eval.
- **No network access.** Nothing is fetched from outside the app.
- **Saves are untrusted input:** versioned, checksummed and schema-validated,
  and fall back to defaults when anything is off (see [modules/SAVES.md](modules/SAVES.md)).
- **Android wrapper:** the WebView serves files from a virtual https origin via
  `shouldInterceptRequest`. File access and content access are off, external
  navigation is blocked. The page exposes only `back` and `pause` to the
  wrapper, and the wrapper exposes a handful of native methods to the page:
  `TitanDoomHost.exit()` (the menu's Exit button), `tilt()` (how the phone is held) and the save copy.
- **Player text input** (ship names) comes only from the in-game keyboard and
  is re-validated against `[A-Z0-9 -]{1,12}` on save and load.
- **Audio:** synth recipes for frequent sounds, bundled recordings for the big moments. Nothing is fetched from the network.
- **Dependencies are pinned** to exact versions and checked with `npm audit`.
- **Dev-only debug handle** (`window.__titanDoom`) exists only in dev builds
  (`import.meta.env.DEV`) and is stripped from production.

## Folder map
| Folder | Contents |
|---|---|
| `src/config` | All tuning numbers |
| `src/core` | EventBus, seeded RNG, math |
| `src/sim` | World, systems, combat rules, wave builder |
| `src/story` | Story missions, dialogue, the films' choreography, pixel art |
| `src/render` | Sprites, effects, backdrop, generated textures; `ship3d` builds the 3D ships |
| `src/input` | Joystick, fire button, keyboard, InputHub |
| `src/ui` | HUD widgets, hangar backdrop, doors, screen helpers, rename keyboard |
| `src/meta` | Fleet and Store rules, orders, goals, story rewards |
| `src/audio` | Synthesiser, recorded clips, sound recipes, streamed music, battle sound director |
| `tools` | Art processing scripts |
| `src/scenes` | Phaser scenes |
| `src/platform` | Saves, profile, app lifecycle |
| `tests` | Vitest unit tests (run headless, no Phaser) |
| `platform/android` | WebView wrapper and APK build script |
| `docs` | Design and technical docs |
| `legacy` | v0.4 prototype, reference only |
