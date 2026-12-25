# Audio (`src/audio`)

Weapons, deaths, small UI ticks and the synth score are synthesised at
runtime. The big moments and the game's soundtrack are recordings in
`public/assets/v1/sfx` and `public/assets/v2/music`. Everything goes through
the same two buses, so the volume settings cover both.

| File | Job |
|---|---|
| `AudioEngine.ts` | The device: an effects bus with its own compressor and a music bus, into a master limiter; the voice budget; the synth primitives `tone()` and `noise()`. |
| `Samples.ts` | Recorded clips: the list with file, level and minimum gap, loading, playing, fading out. |
| `sounds.ts` | One function per thing that can happen (`waveIncoming()`, `doorClose(ms)`, `uiDeny()`...). Callers never know whether it is a recording or a synth recipe. Recordings have a synth fallback. |
| `SongPlayer.ts`, `playlist.ts` | Streams recordings from a playlist and blends between them. |
| `score/` | The synth score: `theory.ts` (notes, chords), `arrange.ts` (notation, bars to notes), `songs.ts` (the music), `Synth.ts` (instruments), `ScorePlayer.ts` (live playback). |
| `Music.ts` | `music.play(track)`: `menu`, `battle`, `boss`, `titan` or a story scene. Changes cross-fade. Knows which soundtrack is on; nobody else needs to. |
| `Ambience.ts` | The hum of the ship under a story mission. It comes forward when the music stops. |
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
| LAUNCH, ADVANCE, AGAIN | `launch` |
| LAUNCH, on top of the clip | synth: the engines spool up, then the blast (`liftOff`) |
| Story text typing out | synth, a different voice per speaker (`story/cast.ts`) |
| Special used; special ready again | synth, by kind of power; a soft two-note ping |
| Hologram closing | synth stutter and a falling blip |
| Anything refused | `error` |
| Wingmen arriving and leaving; menu fly-bys | `whoosh_1/2` at slightly random pitch. The fly-bys are quiet and at least 14 s apart. |

## No leaks between scenes
Clips marked `stage` in `Samples.ts` belong to the screen they started on.
`samples.fadeStage()` runs whenever a screen is left (`goTo`, the HUD's doors,
`BattleAudio.silence/destroy`), so a six-second landing swell never follows the
player into the next level.

## Synth score
Played live, so it adds almost nothing to the download. One theme runs through it all.

| Song | Plays |
|---|---|
| `menu` | Menus: the theme, slow and lonely |
| `battle1`, `battle2` | Battles, in turn |
| `boss` | A boss: the theme slowed and darkened |
| `void` | The opening's pan; its riser peaks exactly at the blast |
| `escape`, `chase` | The Falcon thrown clear; the pursuit |
| `calm` | Act I: the commander's call and the quiet stretches |
| `hunted` | Act I: both fights |
| `home` | Act I: from the welcome to the end of the landing |

To add a song, write its sections in `songs.ts` (notation in `arrange.ts`) and give it a
`SONG_LEVEL`. `tests/score.test.ts` checks that every pattern has full bars, that long
notes belong to their chord, and how many notes sound at once.

`MIX` and `SONG_LEVEL` were set by rendering the songs offline and measuring: battle and
boss songs are as loud as the recordings (about -18 dB RMS before the volume settings),
story scenes 2 to 6 dB quieter. Busy sections take about 5% of one desktop CPU core.

## Recordings
Settings > SOUNDTRACK has three choices: NEW (`recordings`, the default: menu, battle and story
from `ClaudeAssets/music_v2`), CLASSIC (the first recordings; the story uses the synth score)
and SYNTH. The TITAN keeps *Titan Hull Break*, and the victory and defeat stings their older
sounds, until better recordings arrive.
`config/music.ts` lists every recording with where it starts and where it hands
over. Songs are streamed through media elements, because decoded they would
take about 60 MB of memory each, and the next one is fetched while the current
one plays.

- **Menu:** the two hangar themes in turn. CLASSIC has a choice of its own in Settings
  (`menuSong`): RANDOM MIX shuffles the five
  songs on every start, plays about 45 seconds of each and picks each up where
  it was left. A single song blends into its own beginning.
- **Battle:** the battle tracks in turn, starting with a random one, without quiet
  openings. `battle_1` falls almost silent for 14 seconds, so it is played as two pieces.
- **Boss:** blends over to `boss` (*Titan Hull Break* for the TITAN) and repeats it until the
  level ends.
- **Story:** `STORY_CUES` gives each scene its song, loudness and blends. `a1_dread` starts so
  that it breaks off at the explosion, where `a1_escape` begins with its impact; the chase
  jumps to where that recording's drums begin. Cues that can't wait are loaded ahead
  (`SongPlayer.prepare`). The homecoming plays on through the debrief.

## Balance
Effects have their own compressor, so a wild fight can't bury the music or push
it down. `BATTLE_LEVEL` and `MENU_LEVEL` (`config/music.ts`) and `trim`
(`AudioEngine.ts`) set the ratio. At the default volumes, battle music sits
about level with the loudest moments of a normal fight (around -23 dB RMS).

## Preparing recordings
`node tools/process-sfx.mjs` reads `ClaudeAssets/art_v1/sfx`, trims silence,
adds short fades, evens out loudness and writes 16-bit WAV. MP3s are copied.
The soundtrack is copied from `ClaudeAssets/music_v2` by the same tool; the cutting points are in
`config/music.ts`. To add a clip: list it there, add it to `CLIPS`, then add a function to `sounds.ts`.

## Rules
- **Unlock:** browsers allow audio only after a tap, so the studio card ends on
  TAP TO CONTINUE there. Android's WebView allows it straight away.
- **Voice budget:** at most 28 sounds at once and a minimum gap per sound.
  `stage` clips are exempt from the limit, so a busy fight can't swallow them.
- **Background:** the app going to the background suspends the audio context;
  the songs pause with it.
