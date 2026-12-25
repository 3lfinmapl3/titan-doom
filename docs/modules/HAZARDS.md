# Debris, traps and territories (`src/sim/hazards`, `src/config/hazards.ts`)

Space is never empty. What drifts in it works on everyone: it hurts, blocks and helps the
player, the wingmen and the aliens alike.

| File | Does |
|---|---|
| `config/hazards.ts` | All numbers: territories, rocks, comets, devices, and how clever each alien is about them |
| `sim/hazards/HazardField.ts` | Holds the pieces and devices around the ship: adds them ahead, drops them behind |
| `sim/systems/hazards.ts` | What they do: knocks, blocked shots, breaking, blasts, wires, wells, turrets |
| `sim/systems/hazardSense.ts` | How aliens and wingmen steer around them, take cover and shoot pods |
| `sim/director/HazardDirector.ts` | How much there is, and which devices, in campaign and Endless |
| `render/HazardRenderer.ts`, `render/hazardTextures.ts` | How they look, and the names of their pictures |

They are on when the World is made with `hazards: true` (`BattleScene`). A story mission sets
its own territory and devices (`OpeningMission`). The field has its own random numbers, so
scenery never changes what the waves do.

## Territories
| Territory | Debris | Devices |
|---|---|---|
| `titan` | Alien wreckage | Mines, turrets, wires |
| `belt` | Asteroids, some ice; a comet now and then | Fuel pods, wells, mines |
| `comets` | Ice; many comets | Wells, fuel pods, mines |
| `yard` | Station scrap; few comets | Fuel pods, wires, turrets |

The first mission goes `titan`, then `belt` and `comets` once the ship is clear, then `yard`
near the base. Campaign levels follow their backdrop (`LEVEL_TERRITORY`).

## Pieces
- **Rocks** stop shots, so they are cover for both sides. Weak shots barely mark the biggest
  ones; strong ones shatter them, and big pieces break into smaller ones.
- **A knock** costs hull by speed. An alien thrown into a rock by a heavy hit takes more.
- **Comets** never stop. Their path is shown before they arrive.

## Devices
| Device | Works like this | First level |
|---|---|---|
| Fuel pod | Explodes when shot, and sets off its neighbours | 1 |
| Mine | Goes off near any ship or alien | 2 |
| Turret | Fly close to claim it; it then shoots aliens for a while | 3 |
| Wire | A live line between two posts: stuns aliens, jams ships | 4 |
| Gravity well | Pulls in ships, aliens, rocks and shots | 5 |

One new device per level, never more than `MAX_DEVICES` at once, and fewer rocks during a
fight than between fights, so the screen stays readable.

## Kills by the surroundings
A kill by a rock or device pays `TRAP_KILL_BONUS` more EXP, counts in `stats.trapKills`, and
some orders ask for it ([MENUS.md](MENUS.md)).

## How clever aliens are
`WITS`, by behaviour. Swarmers hardly look where they are going and can be led into rocks and
mines. Snipers and healers steer around everything and hide between shots; snipers also shoot
fuel pods next to the player.

## Art
Painted: five pieces for each look and one picture per device, named `hazard-<look>-<piece>` and
`hazard-<device>`. `tools/process-art-v2.ps1` cuts them from the sheets in `ClaudeAssets/art_v2`
and lightens the dark ones, so they read against space.

## Backdrops
Three of the battle paintings have rocks painted into them. `Backdrop` darkens those, so
nobody dodges a painted rock or hides behind one.
