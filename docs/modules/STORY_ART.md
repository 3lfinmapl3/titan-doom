# Story art (pixel and painted)

Art for the campaign's scenes, drawn by code in `src/story/pixel`. Engine-free: each
function returns a `PixelGrid` (RGBA bytes); `render/pixelTexture.ts` shows it in Phaser.
These looks are for scenes only. Gameplay keeps the game's normal art.

| File | Holds |
|---|---|
| `PixelGrid.ts` | Shapes, dithered colour ramps, mirroring, outlines, `posterize` for existing art |
| `SmoothGrid.ts` | The painted look: the same drawing calls, several times larger, blended and with a metal grain |
| `font.ts` | 5x7 upper-case font and word wrap |
| `ships.ts` | Falcon and Stinger from the front |
| `pilot.ts` | The player's cadet, helmet on, 96x96 |
| `mothership.ts` | The opening's mothership, intact or with one unit blown out |

Scenes are 270 lines tall and as wide as the screen needs, scaled up without smoothing. Top-view ships
and skies are the game's own art reduced with `posterize`, so both styles share their
shapes and colours.

## Two looks from one drawing

Every drawing function takes a `make` argument: `pixels` (default) or `smooth(k)`. Painted is
the standard look; Settings > STORY SCENES can switch to pixels (`profile.story.look`).
Painted textures are drawn once, on first use (about 0.2 s on a PC).

## Characters

Nobody is human, and nobody takes a helmet off. `story/cast.ts` holds every speaker's name,
colours and text sound. `ui/SuitPortrait.ts` shows a painted bust with a dark visor and draws
the light behind it: four moods (`VISOR_MOODS`), brighter while speaking.

The opening's frames are composed in `src/story/OpeningPainter.ts` and `src/render/PaintedOpening.ts`; see
[STORY_MISSION.md](STORY_MISSION.md).
