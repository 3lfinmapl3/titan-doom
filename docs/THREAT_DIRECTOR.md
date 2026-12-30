# Threat Director

Status: **v1 implemented in Milestone 2** (`src/sim/director/`, tuning in
`src/config/difficulty.ts`, tests in `tests/director.test.ts`).

Implementation notes vs this proposal:
- Component scores are absolute (0..1 from the wave's facts). They're
  compared with the player's *expected* performance at their rating, which
  supplies the "judge experienced players harder" part.
- Signals not yet wired: rage-quit detection (needs the app-close hook in
  Milestone 3), panic input, pre-retry shopping (needs the Store), session-end
  trends. Their slots exist in the skill record.
- Mode bounds as built: Learner -60%..+10%, Adaptive -30%..+30%,
  Lieutenant -10%..+30%, Commander 0..+40%.

The Threat Director (TD) is the service that watches how the player is doing,
estimates their real skill, and tunes the fight to match. It also drives Pilot
Rank, boss scheduling, emergency squad calls (in Adaptive mode) and power-up drops.

It never edits save data directly. It reads gameplay events and writes into two
outputs that other systems consume: a **Threat Profile** for the current fight
and a **Skill Record** that is saved between sessions.

---

## 1. Design goals

1. **Judge relative to the player, not to fixed numbers.** "Cleared 15 waves" means
   nothing for a veteran. Each result is compared with what was *expected from
   this player at this rating*, so a strong player is automatically judged on
   tighter terms.
2. **Move both ways.** Skill and rank go up and down. Sustained poor play ranks you down.
3. **Never punish life.** Not playing for a week, a phone call mid-wave or trying
   a new ship are not evidence of lower skill.
4. **Avoid the inhuman ceiling.** Once a player plateaus, the TD stops raising
   the bar and holds them in a winnable band instead of chasing perfection.
5. **Invisible.** The player sees Pilot Rank only. The tuning is hidden.

---

## 2. Two loops

| Loop | Runs | Job |
|---|---|---|
| **Pressure loop** (fast) | every **10 s** of combat, plus on key events (death, boss phase, squad call) | Short-term mercy and tension inside the current fight |
| **Skill loop** (slow) | end of each wave and each level | Update the long-term skill estimate and rank |

Why both: a 10 s sample is perfect for reacting to *this* fight (a fast player
can clear a wave in 70 s, so a 1-minute check misses everything). But 10 s is
too noisy to change someone's *rank* on. So the fast loop reacts, and the slow
loop decides who the player is.

The fast loop is smoothed (exponential moving average, about 30 s half-life) so
one unlucky hit doesn't cause a swing. Each tick can move pressure by at most 3%.

---

## 3. Skill model: rating with uncertainty

Each wave is treated like a match between the player and a wave of known
strength. We use a **Glicko-2 style rating**: a number plus an *uncertainty*.

- **Rating (R)**: how good we think the player is.
- **Uncertainty (U)**: how sure we are. It is high for new players and shrinks as
  they play, so early on the rating moves fast and later it moves slowly and steadily.
- Every wave has a **wave rating** computed from its content (enemy types, count,
  boss tier, modifiers).
- From R and the wave rating we predict an **expected performance** (0–1).
  After the wave we compute the **actual performance** (0–1, section 4). The
  rating moves by `(actual − expected)`, scaled by U.

This gives the "judge skilled players harder" behaviour for free: a high-rated
player *expected* to score 0.85 on a wave who scores 0.75 drops slightly, even
though 0.75 would be a great result for a newcomer.

**Time away raises uncertainty only.** It never lowers the rating. A returning
player's rating moves faster for a few waves until it settles again, so a busy
week doesn't count as a skill drop.

---

## 4. Performance score

Each component is scored against the player's **own recent history**
(percentile within their last N waves at similar wave rating), not against a
fixed target. Components and starting weights:

| Signal | What it measures | Weight |
|---|---|---|
| Survival | health lost per 10 s vs expected, time spent under 25% HP, deaths | 0.25 |
| Efficiency | clear time vs the time predicted for this player at this wave rating | 0.15 |
| Threat handling | share of damage dealt to elites, Juggernauts, Medics and bosses | 0.15 |
| Target priority | kills Medics and Splitters first when they're present, breaks shields with the right tools | 0.10 |
| Evasion | near-misses dodged vs hits taken | 0.10 |
| Self-reliance | squad-deployed time, emergency calls triggered, revives used | 0.10 |
| Composure | recovers from low HP without dying, heavy shots and specials used deliberately, not panic-spammed | 0.10 |
| Streak | consecutive waves cleared without a death or revive | 0.05 |

Weights are data, kept in one config file, and tuned from playtests.

---

## 5. Behavioural signals

These are separate from performance. They tell the TD how the player *feels*
about the current difficulty, and feed pressure and rank-confidence decisions.

### 5.1 Signals we read

| Signal | Reads as | Notes |
|---|---|---|
| **Flee vs kite** | Fleeing = moving away from threats while dealing almost no damage. Kiting = moving away while still dealing damage. | Kiting is skill and counts up. Sustained fleeing means overwhelmed. |
| **Boundary dwelling** | Time near the comms-range edge | Hiding from the fight |
| **Retry latency** | Time from failure to pressing retry | Fast retry = engaged. Slow = deflated. |
| **Rage quit** | App closed or sent home within 30 s of a failure | The strongest frustration signal. One counts. Repeats count a lot. |
| **Same-level failures** | Failures on the same level | Each one adds mercy to the next attempt |
| **Learning slope** | Does performance improve across retries of one level? | Improving = let them earn it, keep the difficulty. Flat or worse = help. |
| **Panic input** | Rapid joystick reversals, specials fired with no enemy in range, firing into empty space at low HP | |
| **Pre-retry shopping** | Buys power-ups or repairs before retrying the same level | Struggling, but proactive |
| **Pause rate** | Pauses mid-wave (not between waves) | Weak signal on its own |
| **Session ending** | Ends sessions after losses vs after wins | Trend only |
| **Mastery moments** | No-hit waves, multi-kills, shield breaks with the right weapon, healer-first kills | Positive confidence |

### 5.2 False-positive filters

| Situation | Could look like | How we filter it |
|---|---|---|
| Days without playing | Lost interest, or got worse | Raises uncertainty only (section 3). Plus a **rust grace**: the first 2 waves after a 3+ day break get −10% pressure and don't affect rank. |
| App backgrounded mid-wave (call, notification) | Took lots of damage, slow clear | The game auto-pauses. A wave with an interruption counts at half weight. |
| First 3 levels on a new ship | Skill drop | Counts at half weight while the player learns the ship |
| Weak fleet (low gear) | Low skill | Every expected value is adjusted by **Fleet Power** (upgrade tiers, specials). Skill and gear are separate numbers. |
| One disastrous wave | Sudden skill drop | Robust averaging (trimmed mean). A single outlier can't drop rank. |
| Mode change (e.g. Learner → Commander) | Big swing | Performance in the first wave after a change counts at half weight |
| Deliberately farming easy levels | High performance | Expected performance on easy waves is already near 1.0, so the rating barely moves |
| Many app opens | Very engaged | Not used for difficulty at all. Opens and session counts are only used to pace things like daily rewards, never to judge skill. |

---

## 6. Outputs

### 6.1 Threat Profile (current fight)
- Enemy aggression, fire rate and aim spread
- Hunter count (cap 4) and how often hunters re-evaluate tactics
- Wave size and spawn cadence
- Elite / Alpha chance
- Power-up drop rate and **mercy drops**: if HP < 20% while still taking heavy
  damage, a repair or shield drop spawns near the player
- Emergency squad call rules in Adaptive mode (section 8)

Enemy HP is touched last and least, because big HP pools are what make enemies
feel like bullet sponges.

### 6.2 Boss Forge scheduling
The TD decides **when** the player is ready for a boss and **which** boss tier:
- Every mob type has Boss variants (Alpha I–III), each with its own rating.
- When the player's readiness (rating, Fleet Power and recent streak) passes the
  boss rating with margin, a boss wave is scheduled, even as early as level 3.
- A beaten boss can later return as an ordinary elite sighting.
- Each boss's HP, damage and weapon count are data, so the Forge can build mild
  and brutal versions of the same boss.

### 6.3 Skill Record (saved)
Rating, uncertainty, rolling performance history (last ~30 waves), behavioural
counters, rank state and last-played timestamp. It is stored inside the
checksummed save file (see ARCHITECTURE.md, Save module).

---

## 7. Pilot Rank

Since v0.9 rank no longer follows the rating. It is judged once per level from
recent form, minimum standards and tasks; see [RANKS.md](modules/RANKS.md). The
Director only reads it back: each rank step adds a little alien hull, damage,
shot speed and wave budget.

---

## 8. Difficulty modes

Set in Settings. Adaptive is the default.

| Mode | How far below a level's base difficulty the TD may go | Above base | Emergency squad call |
|---|---|---|---|
| **Learner** | no floor (campaign completable with ease) | +10% | always on, unlimited |
| **Adaptive** (default) | −30% | +30% | TD decides |
| **Lieutenant** | −10% | +30% | on, unlimited (can be turned off) |
| **Commander** | 0% (never below base) | +40% | disabled |

Pending confirmation (Q2): which mode is the "medium" one that gets the
once-per-level emergency call.

---

## 9. Implementation notes

- Pure TypeScript, no Phaser imports, so it is unit-testable and can be
  replayed from recorded event logs.
- Input is an event stream (`DamageTaken`, `EnemyKilled`, `WaveCleared`, …) from
  the game's event bus. Output is a read-only `ThreatProfile` object.
- All weights, caps and thresholds live in `src/config/threatDirector.ts`.
- A debug overlay (dev builds only) shows rating, uncertainty, pressure and the
  last 10 ticks.


## v0.8 retune
Playtesting showed v0.7 was far too easy for a capable pilot: pressure topped
out at +30%. Now `pressurePerRating` is 1.3 (was 0.35), `maxStep` is 0.06 per
10 s (was 0.03), the short-term push for a cruising pilot reaches +30%, and
the mode ceilings are Learner +30%, Adaptive +120%, Lieutenant +130% and
Commander +160% (floor +25%). Pressure also shortens alien attack cooldowns
(down to 45%). Alien hull and damage scale by level on top of this
(`alienHullScale`, `alienDamageScale` in config/levels.ts).

## v0.19 retune
Players got stuck at levels 6 to 8, and a bot confirmed it: with a Mk I Falcon it won 1 of 20
runs at level 6 and none at 7 and 8. Now `effectiveLevel` flattens after level 3 (never above
13), waves grow by one every 6 levels up to 11, and every failure at the same level lowers
pressure by 8%, up to 28%. The bot wins 13 of 20 at level 6, 3 of 20 at 7 and 8 with Mk I, and
9 and 6 of 20 with Mk II: an upgrade is worth it, but not required.

## v0.22: the strain loop
Good pilots found the fights too easy, because the rating alone moves slowly. Now each wave is also weighed by what it cost:
hull lost, healed or not, plus 0.8 for every death (`ThreatDirector.weigh`, numbers in `DIRECTOR.strain`). A good fight costs about
a third of the hull. Less adds up to 0.07 to `drive`, more takes off up to 0.26, so it eases off faster than it pushes. `drive` is saved
with the Skill Record; older saves start at 0.

- Between two waves the pressure moves by 0.22 at most (`waveStep`).
- After two waves in a row that cost more than 62%, the next one lets the player breathe (`rest`).
- Aliens get cleverer first, more numerous next, and tougher last (`cunning`): they spread out around the player instead of
  coming from one side.
