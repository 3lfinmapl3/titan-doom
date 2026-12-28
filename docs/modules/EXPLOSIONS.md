# Explosions, wreckage and the kill cam

How big aliens die, what that does to the ones around them, and when the camera slows down to
watch. Rules are in the simulation, looks in `src/render`.

| File | Job |
|---|---|
| `config/wreck.ts` | All numbers: how long a hull burns, pieces, damage |
| `sim/systems/wreckage.ts` | Burning hulls, flying pieces and what they hit |
| `render/WreckRenderer.ts` | The dying hull, and painted pieces tinted with the alien's colour |
| `render/Fireballs.ts` | Painted fire frames, blended from one to the next |
| `render/EffectsRenderer.ts` | Smoke, embers, flashes, and which fire goes where |
| `render/KillMoments.ts` | Which death is worth a moment, and how it is filmed |
| `render/CameraDirector.ts` | Slow motion and zoom |
| `ui/MomentTitle.ts` | Black bars, the name of the moment, TAP TO SKIP |

## A big death in three steps
1. **Burn.** The hull is dead but still there (`world.hulks`): it tumbles and bursts open in
   places. A second for a boss, less for others. It can't be hit and hurts nobody.
2. **Break.** It explodes. The blast hurts aliens close by.
3. **Scatter.** Pieces fly off (`world.wrecks`). A fast one damages every alien in its way and
   loses speed with each hit. Slow ones only drift. The player and wingmen are never hurt.

Kills by wreckage count for whoever killed the first alien, so chains can be planned. Aliens
that split explode at once, and neither their blast nor their pieces harm the brood. Small
aliens just burst.

The paintings are `public/assets/v3/fx_*`, cut from `ClaudeAssets` by `tools/process-art-v3.ps1`.

## Moments
| Moment | When |
|---|---|
| BREAK-UP | A big alien dies |
| CHAIN | Six kills together |
| FINAL SHOT | The last alien of a level |
| TITANFALL | A boss dies |

At most three per level, never the same kind twice in a row. During one, `world.calm` keeps the
player and the squad from being hurt. A tap skips it. KILL CAM in Settings turns them off.
