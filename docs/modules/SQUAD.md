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
The battle freezes and the SHIP DOWN panel (`ui/ShipDownPanel.ts`) opens:
1. **Revive:** 3 free per level, then 10, 20, 40... Alien Tech. The price resets
   each level and is saved as soon as it is paid.
2. **Use a companion ship:** a list sorted by Mk level, then hull. The chosen
   ship leads with the hull it has. Wrecks are listed but can't be picked.
3. **Abort mission.** With nothing to pay with and no companion, the level fails.

A revived ship appears just off-screen from the nearest enemies, inside comms
range, with full control and 3 s of protection that ends when it opens fire
(`deployPoint` in `systems/squad.ts`). The training range revives without asking.

Destroyed companions are `wrecked` for the rest of the level; QUICK REPAIR on
the results screen fixes them for EXP.

## Ship lost out of comms range
Outside, the comm panel shows RECONNECTING until the ship is back.
10 s outside `COMMS_RANGE` and the ship is **scrapped**: it's removed from the
fleet for good, and revives don't apply (unused ones stay for later). Two
pursuing aliens are lost with it. The strongest companion takes the lead; if
it was docked, it flies in first. With none left, the mission fails.
