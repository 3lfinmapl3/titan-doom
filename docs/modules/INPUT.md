# Input (`src/input`)

All input ends up as one `ControlIntent` `{ moveX, moveY, fire }`, read once per
simulation step through `InputHub.read()`. The simulation never sees pointers
or keys.

## Sources
| Source | Lives in | Behaviour |
|---|---|---|
| `VirtualJoystick` | HudScene | Any touch in the left 45% of the screen grabs it. While held it moves under the thumb and drops to 20% opacity; released, it slides home to the bottom-left and is clearly visible (90%). 12% dead zone, re-mapped so motion starts smoothly. |
| `FireButton` | HudScene | Hold to fire. Hit area is 30% larger than the drawn circle. |
| `KeyboardControls` | BattleScene | WASD/arrows to fly, Space or J to fire (browser/PC). |

The hub sums movement from all active sources, clamps it to length 1, and ORs `fire`.

Specials (`ui/SpecialButtons.ts`) are one-tap orders to the World, like COMMAND,
so they don't go through the intent. Keys 1-4 trigger them on a keyboard.

## Multi-touch
HudScene enables 4 pointers. Each control remembers the pointer id that
grabbed it and ignores the others, so steering and firing never interfere.

## Adding a control
Implement `IntentSource.read()` and register it with `session.input.add(...)`.
The returned function removes it again.
