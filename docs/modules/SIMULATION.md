# Simulation (`src/sim`)

The battle as pure data and rules. No Phaser, no DOM.

## World
`World` owns the state arrays (`ships`, `aliens`, `projectiles`, `portals`),
the wave and signal state, a seeded `Rng` and the event `bus`. `step(ctx)`
runs each system once in order:

| # | System | Why it's here in the order |
|---|---|---|
| 1 | PlayerControl | Apply this step's joystick input and pick the auto-aim target first |
| 2 | HeroWeapons | Fire using the fresh aim |
| 3 | AlienAI | Aliens react to where the player is now and may fire |
| 4 | Projectiles | Move everything fired so far, including this step's shots |
| 5 | Collision | Resolve hits against up-to-date positions |
| 6 | Motion | Integrate alien velocity (steering plus knockback) and separate overlaps |
| 7 | SpawnDirector | Pacing decisions see this step's kills |
| 8 | CommsRange | Boundary check on the final player position |
| 9 | Cleanup | Drop dead entities last, so every system saw them this step |

## Combat rules (`combat.ts`)
- `damageAlien` applies shields, knockback (scaled by mass), spin and stagger,
  then emits `alienHit` and kills the alien if its hull is at or below 0.
- **Juggernaut shield:** frontal hits within `shield.halfAngle` let only
  `leak` through, scaled by `shieldStrength`. Strength drops 10% per 10% hull
  lost and is 0 at 10% hull or below.
- `killAlien` emits `alienKilled`, spawns split-offs and triggers the death
  blast. Death blasts are `friendly`: they hurt aliens only. Chains are safe
  because an alien is marked dead before its own blast fires.
- Warping aliens ignore damage entirely.

## Movement model
AI routines never set positions directly. They nudge velocity toward a goal
(`steer`), and hits add impulses on top. MotionSystem integrates both. That is
why a heavy hit visibly shoves an alien off course and it then recovers.

## Extending
- **New weapon:** add a `WeaponKind`, a config entry in `config/ships.ts`, one
  emitter in `systems/heroWeapons.ts`, and a look in `render/WorldRenderer.ts`.
- **New alien behaviour:** add an `AlienBehaviour`, a config entry, and one
  routine in `systems/alienAI.ts`.
- **New rule:** write a `System`, add it to the list in `World`, and document
  why it sits where it does in the order.
