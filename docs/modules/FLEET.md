# Fleet and Store (`src/meta/fleet.ts`, `src/config/economy.ts`)

All rules for owning, buying, upgrading and fielding ships live in
`meta/fleet.ts`. They are plain functions over the `Profile`, return
`{ ok: true }` or `{ ok: false, reason }` (the reason is shown to the player),
and never touch Phaser. `scenes/FleetScene.ts` and `scenes/StoreScene.ts` only
display state and call these functions. Unit tests: `tests/fleet.test.ts`.

## Data (`platform/profile.ts`, save v7)
| Field | Meaning |
|---|---|
| `fleet[]` | Owned ships: `uid`, `type`, `name`, `tier` 0-3, `wrecked`, `spent` (EXP put in, for refunds) |
| `lineup` | `lead` uid and up to 4 `squad` uids |
| `slots` | Fleet capacity, 5 to 10 |
| `stock` / `supply` | Power-ups bought, and up to 3 packed for the next level |
| `specials` | Per ship type: specials owned, and up to 4 in the battle slots ([SPECIALS.md](SPECIALS.md)) |

Saves from v0.6 (v2) migrate: progress and settings carry over and every ship
that wasn't scrapped joins the fleet (with enough slots to hold it).

## Currencies and prices
- **EXP** buys ships (`SHIPS[...].price`), slots (6th = 1000, doubling), repairs
  (8% of price, min 30) and power-ups (60-100 each).
- **Alien Tech** pays for upgrades (2 / 5 / 10 per tier, plus EXP), specials
  (4-9 each) and paid revives.
- The Falcon is free, one at a time: a new pilot claims it in the Store.
- Selling refunds 75% of `spent`; a wrecked ship scraps for 50%.

## Tiers
Mk I-IV (tier 0-3). Each tier adds 15% hull, 12% weapon/heavy damage and 7%
speed, raises the thruster level by one and switches to that tier's art.
Thruster levels 0-3 decide how much the ship drifts: see `config/flight.ts` and
[SIMULATION.md](SIMULATION.md). `shipDefFor(ship)` builds the battle stats.

## Into battle
`launchLineup()` returns the lead and the squad minus wrecked ships.
BattleScene turns each into `{ def: shipDefFor(s), fleetUid }` for the World.
When a level ends (or the player leaves), `syncFleet()` copies wrecks and
unused supplies back. A ship lost out of comms range is removed with
`removeShip()` immediately.

## Advisor
`advise(profile, level)` compares `fleetPower()` with `levelDemand(level)` and
returns up to three tips: repair wrecks, add idle ships to the squad, buy or
upgrade, buy a slot, pack power-ups. Tips say what the player can do now, not what is missing.
