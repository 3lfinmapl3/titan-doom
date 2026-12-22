# How the game code runs

## Start-up
1. `index.html` loads `src/main.ts`.
2. `main.ts` creates the Phaser game in **EXPAND** scale mode. The canvas fills
   the whole screen; the 1920x1080 area is always visible and wider phones
   simply see more width. It then installs the lifecycle hooks (background
   pause, Android back button).
3. **BootScene** loads ship/alien/background images, generates glow and star
   textures, waits for the Audiowide font, loads the profile from storage and
   starts **BattleScene**.
4. **BattleScene** creates the `World`, the renderers and the `BattleSession`,
   then launches **HudScene** on top with that session.

## Every frame
```
HudScene.update                     BattleScene.update
  comm panel typing                   accumulate frame time
  edge pointers                       while ≥ 1/60 s banked:
  hull / wave readouts                  intent = InputHub.read()   ← joystick, FIRE, keyboard
                                        world.step({dt, intent, view})
                                      WorldRenderer.render()        ← reads world state
                                      EffectsRenderer.update()      ← fades arcs/beams
                                      Backdrop.update(camera)
```
- The simulation always advances in fixed 1/60 s steps, so behaviour is
  identical on 30, 60 and 120 Hz phones. If a device falls behind by more
  than 5 steps, the extra time is dropped rather than letting it spiral.
- Inside `world.step` the systems run in this order: player control → hero
  weapons → alien AI → projectiles → collision → motion → spawn director →
  comms range → cleanup. See [modules/SIMULATION.md](modules/SIMULATION.md).

## Events
Systems announce what happened on `world.bus` (`alienKilled`, `explosion`,
`comm`, `shipLost`…). EffectsRenderer turns them into particles and shake;
HudScene turns them into radio messages and overlays. Audio will subscribe
the same way in Milestone 3.

## Time control
`CameraDirector` (render/) sets a time scale each frame: hit-stop (near
freeze for a few ms), kill cam (0.22× plus zoom toward the kill), victory
slow-mo (0.3×). BattleScene multiplies the banked simulation time by it.
The fixed 1/60 s step never changes, only how much time gets banked.

## Level flow
`combat` (waves, 75% rule) → optional `break` before a boss (ADVANCE) →
`victory` (slow-mo) → `complete` (hangar doors + results; ADVANCE starts the
next level). Results are saved to the profile on `levelComplete` and on
failure, once per level.

## Ending and restarting
`shipDestroyed` or `shipLost` sets `world.outcome = 'lost'`. HudScene shows
the end overlay; RELAUNCH calls `session.restart()`, which saves the profile
and restarts both scenes.

## Pausing
The pause button, Esc, the Android back button and the app going to the
background all end in `session.setPaused(true)`. BattleScene then stops
stepping the world and pauses tweens.
