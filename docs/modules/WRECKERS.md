# The Wreckers

Raiders in ships welded together from stolen wreckage. They fill every ordinary battle, in the
story and in Endless. The older aliens, the swarm, belong to the Titans: they only come on levels
with a boss, and later in the story with the Alien Tech.

| Ship | Weapon | The answer to it |
|---|---|---|
| **Ripper** | Throws a saw blade that comes back | Step aside twice |
| **Hookjaw** | Hooks a ship on a cable and drags it | Shoot the cable or the owner; it lets go after 5 s |
| **Snatcher** | Steals power-ups and turrets, never repairs | Shoot it down and everything drops again |
| **Slinger** | Picks up a rock with a magnet and throws it | Shoot the rock while it is held, or put something in between |
| **Welder** | A beam that keeps 75% of the damage off a friend, and burns | Take the Welder first; don't cross the beam |
| **Crusher** | Armour takes 72% off gunfire. Its jaws open, pull in, and bite | Shoot into the open jaws (150%), or feed it a fuel pod (15% of its hull) |

## Files

| File | Holds |
|---|---|
| `config/aliens.ts` | Hull, speed, damage, cost (`wrecker: true`; `most` limits how many come in one wave) |
| `config/wreckers.ts` | How each tool works, in numbers |
| `sim/systems/alienMoves.ts` | Steering, range keeping and firing that all aliens share |
| `sim/systems/wreckerAI.ts` | What each one does (`WRECKER_ROUTINES`) |
| `sim/systems/wreckers.ts` | Cables, loot, held rocks, beams and jaws, once per step |
| `render/WreckerRenderer.ts` | Cable, beam, magnet, jaws and loot on screen |
| `story/squadrons.ts` | Their numbers in story missions |

`buildWave(level, budget, rng, mob)` in `sim/waves.ts` takes `'wreckers'` or `'swarm'`;
`levelSystem.ts` picks the swarm for the whole of a level that has a boss.

In mission 2 the same ships are Barrow's machines, built from Wrecker scrap. In mission 3 the real ones come:
`AlienDef.wild` gives them extra plates, trophies and yellow-green lights (`WreckerRenderer`). `trophy()` and `bigOne()` in
`squadrons.ts` are the one that wears Sable's ship and the Crusher.

Tests: `tests/wreckers.test.ts` covers every weapon and its answer.

Art: `public/assets/v4`, made by `tools/process-art-v4.ps1` from `ClaudeAssets/art_v4`. Until a
painting is there, the script builds a stand-in from older art and lists it.
