# Spawning and wave pacing (`sim/systems/spawnDirector.ts`, `sim/waves.ts`)

## Problems this fixes from v0.4
| v0.4 problem | Rule now |
|---|---|
| Swarms appearing in the middle of the screen | Aliens only arrive through **warp portals placed outside the camera view**. Only Splitter break-ups appear on screen, and only where a Splitter just died. |
| Camping the spawn point | Portals open on random sides around the player. Warping aliens take `WARP_IN_SECONDS` to materialise and **can't be damaged** meanwhile. |
| Dead time between waves | The next wave is queued when **75%** of the current wave is dead (`NEXT_WAVE_AT_KILLED`), with a short `WAVE_GAP_SECONDS` delay. |
| Slow aliens never arriving | Any non-chaser further than 1150 from the player hurries back; chasers (Stingers, Spawnlings) sprint after a fleeing player. |

## Portal placement
`pickPortalPoint(view, rng)` picks a random direction from the view centre,
finds where that ray leaves the view rectangle, and goes a further
`PORTAL_MIN_OFFSCREEN..PORTAL_MAX_OFFSCREEN` beyond the edge. If the point
would fall outside the alien leash (the player is near the comms boundary), it
retries, and finally opens on the station side of the view. A unit test checks
5000 random views and asserts no portal ever lands inside the view.

## Roster
`buildWave(level, budget, rng, mob)` spends a threat budget on unlocked types of one mob,
favouring cheaper ones: the [Wreckers](WRECKERS.md) on ordinary levels, the swarm on levels with a boss. Every 10th wave adds a Titan with a reduced escort.
In Milestone 2 the budget comes from the Threat Director instead of the
formula; the roster builder stays.
