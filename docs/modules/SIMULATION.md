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
| 6 | Specials | Play the steps of specials in use, move their zones, count cooldowns ([SPECIALS.md](SPECIALS.md)) |
| 7 | Projectiles | Move shots, home, storm-orb zaps, expiry blasts (napalm, bombs) |
| 8 | Collision | Resolve hits (Breaker ricochets, arc chains) and contact attacks |
| 9 | Status | Burn and spread, EMP, napalm pools, power-up timers |
| 10 | Motion | Integrate alien velocity (steering plus knockback) and separate overlaps |
| 11 | Drops | Magnet and pickup of power-ups and Alien Tech; mercy drops |
| 12 | Level | Wave pacing (75% rule), boss break, victory, director judging |
| 13 | CommsRange | Boundary check on the final player position |
| 14 | Director | Threat Director 10 s pressure loop and flee/kite tracking |
| 15 | Cleanup | Drop dead entities last, so every system saw them this step |

Dying ships and their wreckage (`systems/wreckage.ts`) are described in [EXPLOSIONS.md](EXPLOSIONS.md).
Debris and traps run between these when the World has `hazards` on: [HAZARDS.md](HAZARDS.md).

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
- **Turned aliens:** some specials turn a (non-boss) alien against its own kind
  for a while: it hunts the nearest alien, mauls it
  up close and fires hero-side shots at it. At most 3 at once.
- Warping aliens ignore damage entirely.

## Flight and drift (`systems/flight.ts`)
Heroes have thrust and grip, not instant velocity. `fly()` pushes the ship
toward the wanted velocity; the part of its motion that points elsewhere only
fades at the ship's **grip**. Low thruster levels have little grip, so a fast
ship keeps sliding the old way after a hard turn. `drift(s)` (0..1) says how
much it is sliding, for effects and sound. At Mk I and II the slide is shortened further
(a third at Mk I), so beginners stay in control. Companions fly as if at thruster
level 2 or better, so the squad doesn't scatter. Numbers: `config/flight.ts`.

## Movement model of aliens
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
