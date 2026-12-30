# Weapons, heavy shots and power-ups (`sim/systems/weapons.ts`, `collision.ts`, `status.ts`)

## Firing model
- Hold FIRE: the primary weapon fires on its cooldown while the heavy-shot
  charge ring fills (`heavy.charge` seconds).
- Release at full charge: the heavy shot fires and goes on cooldown. Releasing
  early just drops the charge; primary fire was never interrupted.
- Every hit applies knockback (÷ mass), spin and stagger. Heavy hits and big
  kills add a hit-stop of a few milliseconds (can be turned off).

## Ships
| Ship | Primary | Heavy | Signature |
|---|---|---|---|
| Falcon | Twin pulse, slight homing | **Hellfire Salvo**: 6 homing missiles, each picks a different target, 85 splash | 15% crits: ×2 damage, hard stagger |
| Hammer | **Thunder cannon** (below) | **Breaker Round**: ploughs through small aliens, ricochets off big ones (up to 5×), 10% / 20% / 4% (boss) of max hull per hit, final blast +2% | Shield breaker: ×3 damage to shields |
| Viper | Flame cone, pierces 4, sets on fire (9 dps, 3 s) | **Napalm Bomb**: lobbed at the target, bursts into a 5 s fire pool | Scorched: burning aliens can't be healed; fire spreads to neighbours |
| Lancer | Rail, pierces everything | **Solar Lance**: instant beam across the screen, 190 damage | Ignores shields |
| Hornet | Paired homing missiles, 100 splash | **Carpet Bombing**: 10 bombs walking out ahead | Explosions chain |
| Tempest | Arc bolt that travels; chains 4 + up to 3 more the closer it hits | **Storm Orb**: slow orb zapping 3 targets every 0.25 s, then detonates | EMP 3 s: no Medic beams, no Juggernaut shields |

## Hammer's thunder cannon
Each shot draws a random load, never the same twice running:
- Plain: *scatter* (pellets), *slug* (one heavy round), *twin* (two tight groups).
- Explosive, every second or third shot: *thumper* (one big shell), *cluster*
  (splits into bomblets), *airburst* (goes off over the target).

All loads carry about the same damage, and on average it matches the Falcon
(within about 10%, checked in `tests/hammer.test.ts`). The recoil, muzzle blast, shake
and sound differ, not the total.

## Power-ups (player only; up to 2 timed at once)
| Power-up | Effect |
|---|---|
| Armour-Piercing | Shots ignore shields |
| Explosive Rounds | Every hit splashes (70) |
| Overcharge | ×1.6 damage, ×1.5 projectile size |
| Ricochet | Each shot bounces to one more alien |
| Rapid Fire | ×0.55 cooldown |
| Hull Repair | Instant +35% hull |

Drops: 6% per kill (×3 from big aliens), plus Alien Tech by each alien's
`techChance`. The Threat Director adds a repair drop when the player is in
trouble. Drops drift to the player inside 180 units and are collected at 70.

## Shooting at pods and mines
`sim/systems/detonators.ts` marks the nearest pod or mine that the player could blow up without being caught in it, while the
guns rest. The first shot after a tap flies straight at it, and every other shot goes for the enemies. It is an ordinary
bullet: whoever gets in its way stops it. Tests: `tests/detonators.test.ts`.
