# Squad, revives and ship loss (`sim/systems/squad.ts`, `companionAI.ts`, `World.ts`)

## Ship states
`docked → inbound → active → returning → docked`, plus `wrecked` (destroyed
this level) and `scrapped` (lost out of comms range; gone for good).
Only `active` ships shoot, take damage or are targeted. Inbound and returning
ships are in flight and can't be touched.

## Calling and sending back
| Action | How | Rule |
|---|---|---|
| Call in | COMMAND → radial menu → tap a docked ship | Costs `COMMAND_CALL_COST` (30) of the 0–100 Command meter. Arrives in 2.5 s from the station side, then holds a formation slot. Max 4 companions out. |
| Send back | SEND BACK button (all) or tap an active ship in the radial | Lights its afterburner, turns for home and accelerates to 1900 u/s (about 5× the fastest ship, so you can't follow it), and docks once it is off-screen (4 s safety cap). Docked ships repair 2% hull per second. |
| Meter | — | Starts at 40; each kill adds the alien's threat cost × 4 (at least 2). |

## Emergency auto-call
At ≤15% hull one companion is called (the strongest available); at ≤5%, all
of them. Emergency calls are free. Afterwards Send back stays **locked**
until the player is back above 50% hull, which also re-arms the trigger.
Escalating from 15% to 5% counts as the same emergency.

| Mode | Policy |
|---|---|
| Learner | always, unlimited |
| Adaptive | Threat Director decides: 3 per level if struggling, else 1 (player can turn off) |
| Lieutenant | once per level (player can turn off) |
| Commander | never |

## Companion pilots
Companions pick targets near the player (within 900), close in with
short-range weapons and hold back with long-range ones, never leave comms
range, and release their heavy shot on big targets or clusters of 3+.

## Player ship destroyed
1. Free revive left (3 per level): the ship flies back in 2 s later with 60% hull.
2. Otherwise the game pauses and asks: **Revive for 1 Alien Tech** /
   **Take over** the strongest companion / **Abort mission**.
3. With no tech and no companion, the mission fails.

Destroyed companions are `wrecked` for the rest of the level; QUICK REPAIR on
the results screen fixes them for EXP.

## Ship lost out of comms range
10 s outside `COMMS_RANGE` and the ship is **scrapped**: it's removed from the
fleet for good, and revives don't apply (unused ones stay for later). Two
pursuing aliens are lost with it. The strongest companion takes the lead; if
it was docked, it flies in first. With none left, the mission fails.
