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
two curved lamps on it that follow the glass. They never move or tilt: that looked like a
cartoon. `story/visor.ts` shows a mood by light alone:

| Mood | Light |
|---|---|
| calm | Steady |
| stern | Full, with hardly any spill on the glass |
| alert | A quick, fine shimmer |
| panicky | Too bright, and never steady |
| disappointed | Turned down, with one slow sigh after another |
| grief | Burns down to embers, slowly. Speaking barely lifts it. |
| thinking | Low and slow, and the line is in italics: nobody hears it |

`defensive`, `shocked`, `offended`, `confused`, `scoffing` and `laughing` work the same way. Some begin with a flare or a blink (`onset`).
See `MOODS` for the values.

`respectful`, `mockery` and `sighing` came with mission 3, and the watch, the haulers and the little ones have portraits.
Barrow is in the game since mission 2. Painted suits for Rook, Quayle, Ash and Marlow are in
`ClaudeAssets/art_v2` and come in when those characters speak.

## The hangar, seen from inside a helmet

`ui/HelmetView.ts` puts a painted helmet rim around `HangarStoryScene`. The views (pads, cup, window,
Barrow at work, Barrow with the bill) are in `public/assets/v3`, cut by `tools/process-art-v3.ps1`. Barrow on the wing is
in `public/assets/v4`, Barrow with the drill and standing in `v5` (`tools/process-art-v5.ps1`). Voss in the hangar and the beads are
unused: `process-art-v4.ps1 -Later` makes them.

`StationScene` shows the rooms of mission 3 in the same helmet, from `public/assets/v6` (`tools/process-art-v6.ps1`)
and `v7` (`tools/process-art-v7.ps1`): twelve poses of Barrow and Voss with their soles on the same line, the empty deck and pads, and what is left of Sable's ship.
`ui/VisorSearch.ts` draws the thin brackets and names around what can be tapped, and `ui/RoomLife.ts` everything in the rooms
that moves or glows: the star table, Voss's map, the lamps on the wall of names, the city, the chalk drawings, the engines.

The Falcon stands there damaged (`hull_falcon_damaged`) until Barrow is done with her.
