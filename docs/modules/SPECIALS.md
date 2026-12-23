# Specials (`src/config/specials.ts`, `src/sim/specials.ts`)

Every ship type has eight specials of its own: rare, very strong moves for when
the player is swamped. They are bought in the Store with Alien Tech, belong to
the ship **type** (every Falcon you own has them), and up to four go into battle
around the FIRE button. Using one starts its own cooldown; it can be used again
once that runs out. Cooldowns start fresh each level.

## Where things live
| File | Job |
|---|---|
| `config/specials.ts` | The 48 specials as data: name, icon, price, cooldown, texts, and a list of `steps`. |
| `sim/specials.ts` | `SpecialSystem` plays the steps, moves zones and counts cooldowns down. |
| `meta/fleet.ts` | `buySpecial`, `toggleSpecial` (the four battle slots). |
| `ui/SpecialsPanel.ts` | The hologram: opened from a Store card (buy, equip) or the Fleet (equip only). |
| `ui/SpecialButtons.ts` | The buttons around FIRE; keys 1-4. |
| `ui/specialIcons.ts` | Icons, drawn in code. |
| `render/ZoneRenderer.ts` | Rings, beams, wells, fire, mines and blades. |

## How strong
- `power` is a share of the target's **full hull**, so specials stay useful at
  high levels. 1 kills a small alien outright.
- Big aliens take 60% of that. Bosses take 7%, and at most 12% of their hull
  from one use, so no special skips a boss fight.
- Each has a price of its own besides the cooldown (guns offline, hull spent,
  standing still, friendly to nobody...). It is written on the panel as the minus line.
- `tests/specials.test.ts` fires all 48 into a swarm of 24 and requires at least
  8 kills from each, and checks the boss cap.

## Zones
Lasting effects are `Zone`s in `world.zones`: `wave`, `ram`, `beam`, `well`,
`fire`, `mine`, `orbit`. A zone carries what it does on touch (power, stun, burn,
push) and may follow a ship.

## Adding one
Add an entry to the ship's list in `config/specials.ts` using the existing step
types. A new kind of step needs one case in `SpecialSystem`; a new zone kind also
needs one case in `ZoneRenderer`.
