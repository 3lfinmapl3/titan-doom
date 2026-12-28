# Fleet and Store (`src/meta/fleet.ts`, `src/config/economy.ts`)

All rules for owning, buying, upgrading and fielding ships live in
`meta/fleet.ts`. They are plain functions over the `Profile`, return
`{ ok: true }` or `{ ok: false, reason }` (the reason is shown to the player),
and never touch Phaser. `scenes/FleetScene.ts` and `scenes/StoreScene.ts` only
display state and call these functions. Unit tests: `tests/fleet.test.ts`.

## Data (`platform/profile.ts`, save v11)
| Field | Meaning |
|---|---|
| `fleet[]` | Owned ships, one of each type: `uid`, `type`, `name`, `tier` 0-3, `spent` (EXP put in, for refunds) |
| `lineup` | `lead` uid and up to `wings` `squad` uids |
| `wings` | Places for wingmen bought, 0 to 4 |
| `stock` / `supply` | Power-ups bought, and up to 3 packed for the next level |
| `specials` | Per ship type: specials owned, and up to 4 in battle ([SPECIALS.md](SPECIALS.md)) |

## Currencies and prices
- **EXP** buys ships (`SHIPS[...].price`), places for wingmen (`WING_PRICES`: 3000, 5000,
  7000, 10000), power-ups (60-100 each) and repairs at the boss pause.
- **Alien Tech** pays for upgrades (2 / 5 / 10 per tier, plus EXP), specials
  (4-9 each) and paid revives.
- The Falcon is free: a new pilot claims it in the Store.
- Selling refunds 75% of `spent`. The last ship can't be sold.
- A new place is filled at once with a ship in reserve, if there is one.

## Tiers
Mk I-IV (tier 0-3). Each tier adds 15% hull, 12% weapon/heavy damage and 7%
speed, raises the thruster level by one and switches to that tier's art.
Thruster levels 0-3 decide how much the ship drifts: see `config/flight.ts` and
[SIMULATION.md](SIMULATION.md). A higher tier also means a better pilot when the ship flies as
a wingman (`config/pilots.ts`). `shipDefFor(ship)` builds the battle stats.

## Into battle
`launchLineup()` returns the lead and the squad. BattleScene turns each into
`{ def: shipDefFor(s), fleetUid }` for the World. Everyone starts every level with a full hull.
Unused supplies are copied back when a level ends. A ship lost out of comms range is removed
with `removeShip()` immediately.

## The boss pause (`meta/refit.ts`, `ui/RefitPanel.ts`)
The one place where repairs cost anything. A panel at the side of the running battle shows the
hull of every ship, REPAIR and REPAIR ALL, the power-ups for the player's own ship, and
ADVANCE. `refitCost` charges for the hull that is missing, and more for a wreck. Purchases take
the saved EXP first, then what the level has earned so far. No upgrades or specials here.

## The next step (`meta/advice.ts`)
`nextStep(profile)` returns the one thing that would help most now: an upgrade when the lead is
`behind` what the level asks (`tierFor`), a special, a wingman, power-ups. It returns only what
the player can afford, so the button always does what it says. `urgent` says whether the level
ahead is really beyond the ship. Shown as described in [MENUS.md](MENUS.md).
