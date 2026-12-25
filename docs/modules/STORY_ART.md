# Story art (pixel scenes)

Pixel art for the campaign's scenes, drawn by code in `src/story/pixel`. Engine-free: each
function returns a `PixelGrid` (RGBA bytes); `render/pixelTexture.ts` shows it in Phaser.
Pixels are for scenes and the comms panel only. Gameplay keeps the game's normal art.

| File | Holds |
|---|---|
| `PixelGrid.ts` | Shapes, dithered colour ramps, mirroring, outlines, `posterize` for existing art |
| `font.ts` | 5x7 upper-case font and word wrap |
| `hoffman.ts` | Cmdr. Hoffman, 96x96: three moods, three mouth shapes, blink |
| `ships.ts` | Falcon and Stinger from the front |
| `pilot.ts` | The player's cadet, helmet on, 96x96 |
| `commPanel.ts` | Comms panel: portrait, name and typed line, in a large and a small layout |
| `mothership.ts` | The opening's mothership, intact or with one unit blown out |

Scenes are 270 lines tall and as wide as the screen needs, scaled up without smoothing. Top-view ships
and skies are the game's own art reduced with `posterize`, so both styles share their
shapes and colours.

The opening's frames are composed in `src/story/OpeningPainter.ts`; see
[STORY_MISSION.md](STORY_MISSION.md).
