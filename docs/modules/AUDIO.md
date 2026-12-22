# Audio (`src/audio`)

The game ships **no audio files**. Every sound and all music is generated at
runtime with the Web Audio API, so nothing is downloaded or licensed.

| File | Job |
|---|---|
| `AudioEngine.ts` | One shared engine: master → compressor → speakers, with an effects bus and a music bus (volumes from Settings, 0-10, roughly quadratic). Primitives: `tone()` (oscillator with glide and optional low-pass) and `noise()` (filtered white noise). |
| `sounds.ts` | Sound recipes: per-ship weapon and heavy-shot sounds, per-ship engine hum settings, per-alien death sounds, explosions, hits, squad and pickup cues, UI clicks, doors, victory/defeat stings, the studio chime. |
| `Music.ts` | Step sequencer (pad, bass, arpeggio, kick/snare/hat) with four tracks: menu, battle, endless, boss. Notes are scheduled 250 ms ahead on the audio clock. Track changes cross-fade. |
| `BattleAudio.ts` | Subscribes to the World's events and plays the matching sounds; runs the player's engine hum (pitch and brightness follow speed); switches to boss music on `bossArrived`. Sounds far from the camera are quieter or skipped. |

## Rules
- **Unlock:** browsers allow audio only after a tap. BootScene tries straight
  away (Android's WebView allows it) and every tap retries.
- **Voice budget:** at most 28 sounds at once, and each named sound has a
  minimum gap (e.g. Falcon blips every 50 ms) so rapid fire never turns into
  noise or overloads a phone.
- **Background:** the app going to the background suspends the audio
  context; coming back resumes it.

## Adding a sound
Write a recipe in `sounds.ts` (a few `tone`/`noise` calls), export a function
that calls `play(name, gap, duration, recipe)`, and trigger it from
`BattleAudio` (for World events) or from the UI.
