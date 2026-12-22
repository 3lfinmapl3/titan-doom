# Simulation (`src/sim`)

The battle as pure data and rules. No Phaser, no DOM.

## World
`World` owns the state arrays (`ships`, `aliens`, `projectiles`, `portals`),
the wave and signal state, a seeded `Rng` and the event `bus`. `step(ctx)`
runs each system once in order:

| # | System | Why it's here in the order |
|---|---|---|
| 1 | Squad | Apply call/send-back orders, fly ships in and out, emergency calls, revives |
| 2 | PlayerControl | Apply this step's joystick input and pick the auto-aim target |
| 3 | CompanionAI | Companions steer and pick targets around the player's new position |
| 4 | AlienAI | Aliens pick targets, flee, attack, arm Juggernaut bombs |
| 5 | Weapons | Every active ship fires; heavy shots charge and release |
| 6 | Projectiles | Move shots, home, storm-orb zaps, expiry blasts (napalm, bombs) |
| 7 | Collision | Resolve hits (Breaker ricochets, arc chains) and contact attacks |
| 8 | Status | Burn and spread, EMP, napalm pools, power-up timers |
| 9 | Motion | Integrate alien velocity (steering plus knockback) and separate overlaps |
| 10 | Drops | Magnet and pickup of power-ups and Alien Tech; mercy drops |
| 11 | Level | Wave pacing (75% rule), boss break, victory, director judging |
| 12 | CommsRange | Boundary check on the final player position |
| 13 | Director | Threat Director 10 s pressure loop and flee/kite tracking |
| 14 | Cleanup | Drop dead entities last, so every system saw them this step |

Related module docs: [SQUAD.md](SQUAD.md), [WEAPONS.md](WEAPONS.md),
[SPAWNING.md](SPAWNING.md), [../THREAT_DIRECTOR.md](../THREAT_DIRECTOR.md).

## Combat rules (`combat.ts`)
- `damageAlien` applies shields, knockback (scaled by mass), spin and stagger,
  then emits `alienHit` and kills the alien if its hull is at or below 0.
- **Juggernaut shield:** frontal hits within `shield.halfAngle` let only
  `leak` through, scaled by `shieldStrength`. Strength drops 10% per 10% hull
  lost and is 0 at 10% hull or below.
- `killAlien` emits `alienKilled`, triggers the death blast, then spawns
  split-offs (after the blast, so a splitter's own explosion can't kill its
  children; v0.6 had them the other way round). Death blasts are `friendly`:
  they hurt aliens only. Chains are safe because an alien is marked dead
  before its own blast fires.
- **Multi-part bosses** (Leviathan): spawning a `serpent` also spawns its body
  segments and tail, each with `link` (the part it follows) and `owner` (the
  head). The head takes 20% damage while any part of its body lives. Killing a
  segment re-links the part behind it; killing the head kills every part.
- **Berserk rounds:** a hero shot flagged `berserk` turns the (non-boss) alien
  it hits against its own kind for 6 s: it hunts the nearest alien, mauls it
  up close and fires hero-side shots at it. At most 3 at once.
- Warping aliens ignore damage entirely.

## Movement model
AI routines never set positions directly (except boss body segments, which
are pinned behind their leader). They nudge velocity toward a goal
(`steer`), and hits add impulses on top. MotionSystem integrates both. That is
why a heavy hit visibly shoves an alien off course and it then recovers.

## Extending
- **New weapon:** add a `WeaponKind`, a config entry in `config/ships.ts`, one
  emitter in `systems/weapons.ts`, and a look in `render/WorldRenderer.ts`.
- **New alien behaviour:** add an `AlienBehaviour`, a config entry, and one
  routine in `systems/alienAI.ts`.
- **New rule:** write a `System`, add it to the list in `World`, and document
  why it sits where it does in the order.
