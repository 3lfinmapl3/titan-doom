# Art requests for v1.0 (Gemini)

**Newer list (v0.16):** suits, the Titan, the station, debris and traps are described prompt by prompt in
`ClaudeAssets/art_v2/PROMPTS.md`. All 28 arrived for v0.17; `tools/process-art-v2.ps1` turns them into
`public/assets/v2/`. Not used yet: `station_full` and the suits of characters who don't speak yet.

**Status (v0.8):** all P1 and P2 art is in the game, plus new_background_1/2 (now backdrops 3 and 4), comm_panel and tutorial_sprite (Commander Voss). `tools/process-art.ps1`
turns the files in `ClaudeAssets/art_v1/` into `public/assets/v1/`. The studio
logo arrived as the ELFINMAPLE wordmark; ENTERTAINMENT is set in Audiowide
under it. Still open: P3 dedicated Stinger Mothership / Mother Medic art.
The button plate arrived as `button.png` and is the standard button since v0.10.

Drop finished files into `ClaudeAssets/art_v1/` (outside the repo). I clean,
crop and resize them into the game. The Gemini watermark is removed
automatically, so don't worry about it.

Shared style line to append to every prompt (keeps it consistent with the
existing ships and aliens):

> Painted semi-realistic sci-fi game art, crisp edges, rich lighting,
> dark navy/purple palette with glowing accents, matches a top-down mobile space shooter.

Sprites: **top-down view, nose pointing up, centred, transparent background,
2048×2048 PNG, no text, no shadow on the ground.**

| Priority | File name | What | Prompt notes |
|---|---|---|---|
| **P1** | `alien_juggernaut_noshield.png` | Juggernaut with its shield destroyed | Same creature as `alien_juggernaut.png`, frontal shield plates shattered/missing, exposed glowing core, cracks leaking orange energy. Attach the old image to Gemini as reference. |
| **P1** | `bg_battle_{1..4}_wide.png` | 4 landscape battle backdrops | 3840×1646 (21:9), deep space with nebula, distant debris and planets, **low detail in the centre band** so ships stay readable. Variants: violet nebula, grey storm, red-orange inferno, teal ice field. No ships, no text. |
| **P1** | `menu_layer_{1..4}.png` | Animated hangar main menu, split into parallax layers | 3840×1646. L1: starfield and planet (opaque). L2: space station exterior and docking arms (transparent background). L3: hangar bay interior with the big open bay door looking out to space, catwalks, cranes (transparent where the window is). L4: foreground frame, railing, warning lights (transparent background). Leave the left-centre fairly calm for menu buttons. |
| **P1** | `door_left.png`, `door_right.png` | Heavy hangar blast-door halves for the results transition | Each 1920×1646, front view, brushed steel, yellow/black hazard stripes on the meeting edge, rivets, a small glowing status light. Shut, they make one seamless door. |
| **P2** | `boss_hive_queen.png` | Hive Queen boss | Huge bloated insectoid brood mother, egg sacs on its abdomen, small claws, purple/green bioluminescence. |
| **P2** | `boss_leviathan_{head,body,tail}.png` | Leviathan boss as 3 separate pieces | Space serpent. Head with jaws; one body segment that will be repeated; tail fin. Same style and colours on all three, each centred and facing up. |
| **P2** | `studio_logo.png` | Elfinmaple Entertainment logo | 2048×1024 transparent. A stylised maple leaf made of light/circuitry, wordmark "ELFINMAPLE ENTERTAINMENT" below. **Avoid** Gemini mangling the text: if the lettering comes out wrong, request the emblem alone and I'll set the text in our font. |
| **P3** | `boss_stinger_mothership.png`, `boss_mother_medic.png` | Dedicated boss versions | Larger and more armoured versions of the Stinger and Medic with extra weapon pods / healing antennae. Optional: I can build these from the existing sprites plus effects. |

Ships and existing aliens need nothing new.
