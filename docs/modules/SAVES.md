# Saves (`src/platform/SaveStore.ts`, `profile.ts`)

## Format
Stored in `localStorage` under `titandoom.profile`:
```json
{ "v": 1, "data": { ... }, "sum": "a1b2c3d4" }
```
`sum` is an FNV-1a hash of a salt, the version and the JSON of `data`.

## Loading
1. Read the raw string, capped at 1 MB.
2. Parse JSON in a try/catch.
3. Check that the version matches and the checksum matches.
4. Run the schema validator (`isProfile`). It checks every field's type and range.
5. If any step fails, start from `defaultProfile()`.

Nothing loaded is ever executed or inserted as HTML.

## Honest limits
The checksum stops corruption and casual hand-editing. It can't stop a
determined player: an offline game can't hide a key from the person who owns
the device. When a real-money purchase exists, its entitlement must come from
Google Play's purchase records, not from this save.

## Versions
v7 (v0.11): specials owned and equipped per ship type. Berserk rounds are gone;
anyone who bought them gets the 12 Alien Tech back.

v6 (v0.10): adds the `menuSong` setting; everything else is kept.

v5 (v0.9): rank record replaces the old rank fields, so everyone starts over as
Unranked and the inflated rating is pulled halfway back; ships, EXP and Alien
Tech are kept. Adds the `closeView` setting.

## Changing the schema
Bump `PROFILE_VERSION`, extend `isProfile`, and add a migration from the
previous version, instead of silently resetting players.
