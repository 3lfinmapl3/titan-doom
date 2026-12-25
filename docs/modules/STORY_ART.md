# Story art (pixel scenes)

Pixel art for the campaign's scenes, drawn by code in `src/story/pixel`. Engine-free: each
function returns a `PixelGrid` (RGBA bytes) that any renderer can turn into a texture.
**Not used by the game yet**; only the style test shows it.

| File | Holds |
|---|---|
| `PixelGrid.ts` | Shapes, dithered colour ramps, mirroring, outlines, `posterize` for existing art |
| `font.ts` | 5x7 upper-case font and word wrap |
| `hoffman.ts` | Cmdr. Hoffman, 96x96: three moods, three mouth shapes, blink |
| `ships.ts` | Falcon and Stinger from the front |
| `mothership.ts` | The opening's mothership, intact or with one unit blown out |

Scenes are drawn at 480x270 and scaled up four times without smoothing. Top-view ships
and skies are the game's own art reduced with `posterize`, so both styles share their
shapes and colours.

## Style test

With the dev server running (`npm run dev`), open
`http://localhost:5173/tools/style-test/index.html`. It plays the three scenes and compares
the same battle as pixels and as the game draws it. It is not part of the build.
