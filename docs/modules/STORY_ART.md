# Story art (pixels and suits)

The painted films are in [STORY_FILMS.md](STORY_FILMS.md). This is the art drawn by code in
`src/story/pixel`: the pixel version of the opening, the hint arrows and their captions. Engine-free: each
function returns a `PixelGrid` (RGBA bytes); `render/pixelTexture.ts` shows it in Phaser.
Pixels are for scenes only. Gameplay keeps the game's normal art.

| File | Holds |
|---|---|
| `PixelGrid.ts` | Shapes, dithered colour ramps, mirroring, outlines, `posterize` for existing art |
| `font.ts` | 5x7 upper-case font and word wrap |
| `ships.ts` | Falcon and Stinger from the front |
| `mothership.ts` | The opening's mothership, intact or with one unit blown out |

Scenes are 270 lines tall and as wide as the screen needs, scaled up without smoothing. Top-view ships
and skies are the game's own art reduced with `posterize`, so both styles share their
shapes and colours.

Painted is the standard look; Settings > STORY SCENES can switch the opening to pixels
(`profile.story.look`).

## Characters

Nobody is human, and nobody takes a helmet off. `story/cast.ts` holds every speaker's name,
colours and text sound. `ui/SuitPortrait.ts` shows the painted portrait with its dark visor and draws
the light behind it: four moods (`VISOR_MOODS`), brighter while speaking.

In the menu hangar the pilot stands beside the ship in one of three suits: patched together
for cadets and ensigns, issued from Flight Officer, decorated from Commodore
(`suitOf` in `ui/HangarShip.ts`).

Painted suits for Rook, Barrow, Quayle, Ash and Marlow are in `ClaudeAssets/art_v2`. They come
into the game when those characters speak.
