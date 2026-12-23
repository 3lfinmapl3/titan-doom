# Pilot Rank (`config/ranks.ts`, `sim/director/{report,teamwork,rank}.ts`)

Rank measures how well a pilot flies now, not how long they have played. It is
separate from the Threat Director's hidden rating.

| File | Job |
|---|---|
| `config/ranks.ts` | Every number: tiers, standards, tasks, demotion rules, hardness |
| `sim/systems/teamwork.ts` | Watches squad play during the level (calls, rescues, losses, formation) |
| `sim/director/teamwork.ts` | Turns those counts into a 0..1 teamwork score |
| `sim/director/report.ts` | Builds the level report: one score per skill and a weighted total |
| `sim/director/rank.ts` | Judges a report: promotion, review, demotion, tasks. Pure functions |

`World.closeLevel()` builds one report per level (cleared, failed or forfeit)
and stores the verdict in `world.result`; the HUD only displays it.

## Level score
Survival, gunnery, evasion, tempo, targets, composure, discipline (revives and
maydays) and teamwork, weighted by `SCORE_WEIGHTS`. Teamwork is left out when
no squad was packed, and scores low when a packed squad was never used. A lost
level is capped at 35%; walking out scores 15%.

Gunnery compares hit rate with a par per weapon (`WEAPON_PAR`), so shotguns and
flamers aren't punished for spread. Heavy shots don't count.

**Teamwork** rewards calling a wingman before things are desperate, killing
enemies that are chasing one, shared kills, staying in formation, and bringing a
badly hurt wingman home. Maydays, idle calls and lost wingmen cost score.

## Climbing
- Everyone starts Unranked. The first rank needs 5 cleared levels averaging 55%.
- Each step needs **all** of: recent form over the last 10 levels, every
  standard in `standards(index)`, enough levels in the rank, no failure in the
  last 3 levels, and all three tasks from `tasksFor(index)`.
- One step per level at most. Learner, Endless and training don't count.

## Falling
- 5 levels of protection after any rank change.
- Poor form then opens a review, shown on every stats panel. One good level
  closes it; 3 poor ones cost a step.
- Enemies stay up to 3 steps above the pilot's rank after a demotion, so they
  train against what beat them. Tasks for a rank already held count as done.

## Calibration
Thresholds were set by flying scripted pilots of different skill through
campaigns of 45-80 levels. Weak bots stayed at the first rank and the best bot
reached Cadet I. Bots are not people, so expect to tune these from playtests.
