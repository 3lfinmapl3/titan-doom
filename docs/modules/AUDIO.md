# Audio (`src/audio`)

Weapons, deaths, small UI ticks and battle music are synthesised at runtime.
The big moments and the menu songs are recordings in `public/assets/v1/sfx`.
Everything goes through the same two buses, so the volume settings cover both.

| File | Job |
|---|---|
| `AudioEngine.ts` | The device: master → compressor → speakers, an effects bus and a music bus (volumes 0-10, roughly quadratic), the voice budget, and the synth primitives `tone()` and `noise()`. |
| `Samples.ts` | Recorded clips: the list with file, level and minimum gap, loading, playing, fading out. |
| `sounds.ts` | One function per thing that can happen (`waveIncoming()`, `doorClose(ms)`, `uiDeny()`...). Callers never know whether it is a recording or a synth recipe. Recordings have a synth fallback. |
| `MenuSongs.ts`, `playlist.ts` | The three menu songs and the mix. |
| `Music.ts` | `music.play(track)`: menu goes to MenuSongs; battle, endless and boss are a step sequencer. Track changes cross-fade. |
| `BattleAudio.ts`, `cues.ts` | Turns World events into sounds, runs the engine hum, and decides when the hull alarm and the boss sounds fire. |

## Which recording plays when
| Moment | Clip |
|---|---|
| Title reveal | `title_reveal` |
| Doors | `door_open_1/2` and `door_close_1/2`, picked at random. A closing clip is started so its slam lands as the doors meet. |
| Wave starts | `wave_incoming` |
| Boss 10% inside the view, once per boss | `super_boss` for the TITAN, `boss_signal` for the others |
| Hull at 30% or less | `critical`, then a quieter reminder every 9 s; it fades out at 38%, when paused and when shot down |
| Level cleared | `level_end` |
| Alien Tech / power-up collected | `tech_pickup` / `power_up` |
| Upgrade; other purchases | `ship_upgrade`; `buy_powerup` |
| Carousel turn; ship close-up | `ship_surf`; `ship_zoom` |
| LAUNCH, ADVANCE, RETRY | `launch` |
| Special used; special ready again | synth, by kind of power; a soft two-note ping |
| Hologram closing | synth stutter and a falling blip |
| Anything refused | `error` |
| Wingmen arriving and leaving; menu fly-bys | `whoosh_1/2` at slightly random pitch. The fly-bys are quiet and at least 14 s apart. |

## No leaks between scenes
Clips marked `stage` in `Samples.ts` belong to the screen they started on.
`samples.fadeStage()` runs whenever a screen is left (`goTo`, the HUD's doors,
`BattleAudio.silence/destroy`), so a six-second landing swell never follows the
player into the next level.

## Menu songs
Chosen in Settings (`menuSong`). Songs are streamed through media elements,
because three decoded songs would take about 140 MB of memory. A single song blends into
its own beginning just before its recorded fade-out (`SONG_END` in
`config/music.ts`). MIX plays about 45 seconds of each and blends into the
next; each song carries on where it was left.

## Preparing recordings
`node tools/process-sfx.mjs` reads `ClaudeAssets/art_v1/sfx`, trims silence,
adds short fades, evens out loudness and writes 16-bit WAV. MP3s are copied.
To add one: list it there, add it to `CLIPS`, then add a function to `sounds.ts`.

## Rules
- **Unlock:** browsers allow audio only after a tap, so the studio card ends on
  TAP TO CONTINUE there. Android's WebView allows it straight away.
- **Voice budget:** at most 28 sounds at once and a minimum gap per sound.
  `stage` clips are exempt from the limit, so a busy fight can't swallow them.
- **Background:** the app going to the background suspends the audio context;
  the songs pause with it.
