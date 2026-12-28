# Saves (`src/platform/SaveStore.ts`, `profile.ts`, `pilot.ts`, `host.ts`)

The game saves by itself; the player never has to. Every purchase, setting,
finished level and tutorial step is written at once, and going to the
background mid-battle writes a checkpoint (supplies, Alien Tech spent).

## Format
Stored under `titandoom.profile`:
```json
{ "v": 11, "n": 214, "data": { ... }, "sum": "a1b2c3d4" }
```
`v` is the schema version, `n` grows with every write, `sum` is an FNV-1a hash
of a salt, the version and the JSON of `data`.

| Key | What |
|---|---|
| `titandoom.profile` | The live save |
| `titandoom.profile.bak` | The save as it was when this session began |
| `titandoom.profile.old` | The last save that could not be used as it was (for a rescue by hand) |

## Where
`localStorage`, and on Android also the app's private preferences through
`TitanDoomHost.saveGet/savePut/saveRemove`. The web view may hold a write back
for a few seconds; the second copy is on disk before the call returns. The
highest `n` wins on load. An app update keeps both as long as the package name
and signing key stay the same. Uninstalling, or clearing the app's or the
site's data, deletes them. In a browser the save belongs to the exact address:
`localhost:5173` and `127.0.0.1:5173` have separate saves.

## Loading
1. Read every copy (capped at 1 MB), parse it, check its checksum.
2. Take the newest intact live copy, or the backup if there is none.
3. An older version goes through `migrate`.
4. If the result doesn't pass `isProfile`, `repairProfile` keeps every field
   that is still valid and gives the rest defaults. A bad value costs that
   value, never the rank, ships or progress around it. A save from a newer game
   version is read the same way.
5. Only with no readable copy at all does a new profile start.

`save()` runs the same repair on data that went bad in play, so an invalid save
is never written. Nothing loaded is executed or inserted as HTML.

## The pilot
`pilot.id` is random (`TD-XXXX-XXXX-XXXX`), made once and never sent anywhere.
`pilot.name` is asked for on the first menu; SKIP gives the callsign
`PILOT-XXXX`. `{pilot}` in dialogue becomes the name. `record` holds lifetime
totals, shown in Settings.

RESET PROGRESS (Settings) erases every key in every storage, makes a new pilot
and plays the opening again.

## Honest limits
The checksum stops corruption and casual hand-editing. It can't stop a
determined player: an offline game can't hide a key from the person who owns
the device. When a real-money purchase exists, its entitlement must come from
Google Play's purchase records, not from this save.

## Versions
v11 (v0.19): one ship of each type, places for wingmen, one mode. Of several ships of a type the
best stays; everything spent on the others comes back in full, EXP and Alien Tech. Bought slots
are refunded in full too. Wingmen already in the lineup keep their places for free. The best
Endless level counts as the best level. `slots`, `wrecked`, `endlessBest`, `soundtrack` and
`menuSong` are gone.

v10 (v0.15): the recordings are the soundtrack again; everything else is kept.

v9 (v0.14): story scenes switch to the painted look; everything else is kept.

v8 (v0.12): pilot ID and name, service record.

v7 (v0.11): specials owned and equipped per ship type. Berserk rounds are gone;
anyone who bought them gets the 12 Alien Tech back.

v6 (v0.10): adds the `menuSong` setting; everything else is kept.

v5 (v0.9): rank record replaces the old rank fields, so everyone starts over as
Unranked and the inflated rating is pulled halfway back; ships, EXP and Alien
Tech are kept. Adds the `closeView` setting.

## Changing the schema
- New field with a sensible default: add it to `defaultProfile`, `isProfile` and
  `repairProfile`, and bump `PROFILE_VERSION`. Older saves are repaired into shape.
- Changed meaning: add a step to `migrate` as well.
- Never rename the storage key.

## Story progress

`story = { completed, openingSeen, look }`: missions finished, whether the opening can be
skipped, and how story scenes are drawn (`pixel` or `painted`). Older saves get the defaults.

`orders = { offer, pick }` (v0.16): the three orders dealt and the one picked. A save without
them, or with unknown ones, gets the first set.
