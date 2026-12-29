# How the game code runs

## Start-up
1. `index.html` loads `src/main.ts`.
2. `main.ts` creates the Phaser game in **EXPAND** scale mode. The canvas fills
   the whole screen; the 1920x1080 area is always visible and wider phones
   simply see more width. It then installs the lifecycle hooks (background
   pause, Android back button).
3. **BootScene** loads only the studio logo, reads the profile and audio
   settings, and starts **TitleScene**, which shows the logo and PRESENTS and
   loads all other art while they stay on screen, then generates the glow
   and star textures, decodes the sound clips and waits for the Audiowide font.
4. **TitleScene** → **TitleRevealScene** (crystal and game title) → **MenuScene** (animated hangar). Every menu screen gets
   `{ store, profile }`; screens switch through `goTo()` in `ui/screen.ts`,
   which slams the blast doors; the new screen opens them.

```
Title → Menu ─┬─ Story 1 → Cutscene → Mission + MissionHud → Menu
              ├─ Story 2 → HangarStory → Cutscene → Mission → HangarStory → Menu
              ├─ LAUNCH → Battle + HUD
              ├─ Fleet ── LAUNCH → Battle + HUD
              ├─ Store ◄──────────────── (from Fleet too)
              ├─ How to Play / Credits (InfoScene)
              ├─ Settings
              └─ Exit (Android only)
Battle results → ADVANCE (next level) · FLEET · EXIT TO MENU
```
5. **BattleScene** turns the Fleet lineup into a `World` (ships at their tier
   with their names), creates the renderers, `BattleAudio` and the
   `BattleSession`, then launches **HudScene** on top with that session.

## Every frame
```
HudScene.update                 BattleScene.update
  comm panel typing               accumulate real frame time
  edge pointers                   while ≥ 1/60 s banked:
  hull / wave readouts              intent = InputHub.read()       ← joystick, FIRE, keyboard
  supply, specials                  world.step({dt: 1/60 × timeScale, intent, view})
                                  CameraDirector.update()          ← eased follow, zoom, slow-mo
                                  WorldRenderer.render()           ← reads world state
                                  EffectsRenderer.update()         ← fades arcs/beams
                                  Backdrop.update(camera)
                                  BattleAudio.update()             ← engine hum, charge ping
```
- The simulation steps once per 1/60 s of real time, so behaviour is
  identical on 30, 60 and 120 Hz phones. If a device falls behind by more
  than 5 steps, the extra time is dropped rather than letting it spiral.
- Inside `world.step` the 15 systems run in a fixed order (squad first,
  cleanup last). See [modules/SIMULATION.md](modules/SIMULATION.md).

## Events
Systems announce what happened on `world.bus` (`alienKilled`, `explosion`,
`comm`, `shipLost`…). EffectsRenderer turns them into particles and shake;
HudScene turns them into radio messages and overlays; `BattleAudio` turns
them into sounds (see [modules/AUDIO.md](modules/AUDIO.md)).

## Time control
`CameraDirector` (render/) owns the camera and a time scale: hit-stop (near
freeze for a few ms), kill cam (named moments, see
[modules/EXPLOSIONS.md](modules/EXPLOSIONS.md)), victory slow-mo (0.3×).

- Slow motion **shortens each step** (dt = 1/60 × scale) instead of skipping
  steps, so things keep moving every frame. (v0.6 skipped steps, which made
  the kill cam look choppy.)
- Time scale, camera position and zoom all **ease** toward their targets with
  frame-rate independent exponential smoothing (`approach` in core/math.ts).
  No tweens and no stop/start of camera follow, so nothing snaps.

## Level flow
`combat` (waves, 75% rule) → optional `break` before a boss (ADVANCE) →
`victory` (slow-mo) → `complete` (hangar doors + results; ADVANCE starts the
next level). Results are saved to the profile on `levelComplete` and on
failure, once per level: EXP, Alien Tech, the level reached
and unused supplies. At the `break`, `ui/RefitPanel.ts` sells repairs and power-ups
([modules/FLEET.md](modules/FLEET.md)).

## Ending and restarting
`shipDestroyed` or `shipLost` sets `world.outcome = 'lost'`. HudScene shows
the end overlay: RETRY (`session.restart()`), FLEET or EXIT TO MENU
(`session.leave()`). Leaving or restarting mid-level calls `world.forfeit()`: it
counts as a loss, gives no rewards, and keeps Alien Tech spent on revives spent.
The HUD closes the doors in its own scene, because the battle scene's tweens are
frozen while paused.

## Pausing
The pause button, Esc, the Android back button and the app going to the
background all end in `session.setPaused(true)`. BattleScene then stops
stepping the world and pauses tweens.
