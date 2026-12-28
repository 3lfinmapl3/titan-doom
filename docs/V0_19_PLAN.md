# v0.19: fix list

**Status, 2026-12-29:** built, with the new songs, the art and ACT I mission 2. Open: the victory and
defeat stings, and point 6, which needs a phone.

From the user's notes of 2026-12-28. "Now" is what the game does
today, read from the code. Numbers under "Plan" are proposals.

| # | Change | Now | Plan |
|---|---|---|---|
| 1 | **Battle music** | `battle_1`, `battle_2`, `boss`; settings NEW / CLASSIC / SYNTH | New tracks from `music_v2/SONG_PROMPTS.md`. The soundtrack setting, the first songs and the synth score leave the game. |
| 2 | **Kill cam** | Slows to 25% for 1.2 s on every big kill or 4 quick kills, at most every 12 s. Never says why. | Four different moments, see below |
| 3 | **Beginners** | A starter Falcon needs about 1 s to stop from full speed | Mk I slides about 30% less, Mk II about 15% less. Gentler first five levels. |
| 4 | **Boss pause** | FLEET leaves the battle and opens the whole Fleet screen | One small panel inside the battle: hull bars, REPAIR, REPAIR ALL, power-ups for the lead ship, ADVANCE. No upgrades or specials. |
| 5 | **Hangar and take-off** | The ship stands left of the runway; it is gone 1.6 s after LAUNCH | Centred between the yellow lines. A heavy take-off, see below. |
| 6 | **Tilt** | Rewritten on 26 December, in no APK yet | Test it in the next APK |
| 7 | **Explosions** | A flash, sparks and smoke. Big aliens already hurt what is near, but invisibly and evenly. | Break-up in stages, with real pieces that fly and hit, see below |
| 8 | **Repairs** | A small alien drops a repair about 1 time in 75, a big one about 1 in 25 | About three times as many, more when the hull is low, and always one from a big alien below half hull |
| 9 | **Out of bounds** | RECONNECTING on the comms panel, calls still work | COMMAND and SEND BACK go dark with NO SIGNAL until the ship is back |
| 10 | **Fleet** | 5 ships owned, slots up to 10, duplicates allowed | One ship per type. Any number owned, up to 4 wingmen in the fleet. Spots cost 3000 / 5000 / 7000 / 10000 EXP. |
| 11 | **BUY buttons** | The same plate as every other button | Bigger, gold, a slow shine passing over them, a glow when affordable |
| 12 | **Fresh starts** | The ship appears at rest, always the same way | Arrives at speed, with a random place, heading and approach. Full hull for the lead and all wingmen, wrecks included, at every new level. Not at the boss pause. |

**Decided afterwards:** all four fleet spots cost EXP, so the player starts alone. Allies must be worth
it: tougher, and able to dodge, retreat and use specials, better with every Mk. Endless takes the
campaign's place. The advisor goes; one clear suggestion appears where it can't be missed. Extra ships
of a type are refunded in full.

## 2. Kill cam: four moments
Every one says what it is for in one or two words. At most three per level, and never the same
kind twice in a row. Ordinary kills get none.

| Moment | When | What happens |
|---|---|---|
| **BREAK-UP** | A big alien dies | The camera closes in as light bursts from its seams. It tears apart, and the camera follows the pieces into its neighbours. The count ticks up: *CAUGHT IN THE BLAST x3*. |
| **CHAIN** | 4 or more quick kills | No slow motion. The picture freezes for a blink, and a line of light jumps from kill to kill. |
| **FINAL SHOT** | The last alien of a level | The camera rides behind the player's own shot until it hits. |
| **TITANFALL** | A boss | 4 to 5 seconds: explosions running along its body, silence, then the blast, and the player's ship flies out through the fire. |

The ship can't be hurt during one, and a tap skips it.

## 5. Take-off
1. **Wake.** The hangar lights dim. Clamps let go one by one, with heavy metal thuds.
2. **Spool.** A deep rumble climbs. The floor shakes, crates rattle, steam pours from the vents.
3. **Hold.** The engines are at full power and the ship strains against the last clamp. Then the
   sound drops away for a heartbeat.
4. **Release.** White fire fills the bay. The ship starts slowly, as heavy things do, then keeps
   getting faster. The camera is thrown back.

About 3.5 s in all. A tap skips it, so that playing never has to wait.

## 7. Explosions
- **Small aliens** crack open: a hot flash, a few burning pieces, a wisp of smoke.
- **Big aliens** die in stages: cracks of light, small bursts, the blast, then a cooling wreck.
- **Pieces are real.** Each flies its own way, trails fire, and hurts any alien it hits. Close
  neighbours are hit hard and often, far ones by luck. They never hurt the player.
- Fire cools from white to orange to dark smoke. A shock ring bends the picture on the largest.
- Everything is capped in number, for phones.

## Order of work
1. **Feel:** 3, 8, 9, 12, 6
2. **Spectacle:** 7, 2, 5
3. **Economy:** 10, 4, 11
4. **Music:** 1, as the tracks arrive
