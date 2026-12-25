# 3D ships (`src/render/ship3d`)

The hangar shows the lead ship as a solid model. There are no model files: each one is built
when the menu opens, from the ship's own top-view painting.

| File | Does |
|---|---|
| `hulls.ts` | What a painting can't say, per ship and tier: bodies and how tall they are, engines, folded tailplanes, size, glow colour |
| `shipMesh.ts` | Outline + spec -> triangles for the hull, nozzles and landing gear. Engine-free, tested. |
| `ShipModel.ts` | Draws them inside Phaser with its own small shader: hangar light, engine heat, reflection in the floor |

`ui/HangarShip.ts` parks the model, adds shadows, lamps and light, and flies the launch.

## How a painting becomes a ship

1. `tools/process-ships-3d.ps1` reduces it to a 1024 px JPEG and a small outline mask
   (`public/assets/v2/hull_*`, 2 MB for all 24).
2. A grid is laid over the outline. Each point is raised by the tallest body above it
   (`rise`), and flattened to nothing at the outline, so the edges are round and closed.
3. The painting is laid on top. The flame painted behind each engine is cut away
   (`inFlame`), and a real nozzle takes its place.

Coordinates: x right, y up, z towards the nose; 1 is the painting's edge.

## Changing a ship

Measure on the painting: `x` from the middle, `y` from the top, as shares of its edge. Then
edit its entry in `hulls.ts`. `tests/shipMesh.test.ts` builds all 24 and checks that nothing
hangs lower than the landing gear.

## Limits

- Made to be seen from behind and slightly above. The belly has no painting of its own.
- Only one model exists at a time, and only in the menu.
