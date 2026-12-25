# Recruit tutorial (`src/tutorial`)

The first mission teaches flying, so the tutorial is one line before the first launch and one
tip on the Fleet and Store screens. Every
Commander message has SKIP TUTORIAL, which turns the whole thing off; it can
be replayed from Settings.

| File | Job |
|---|---|
| `steps.ts` | The script: the step before the first launch, and one tip per screen (`TIPS`). Pure data. |
| `MenuTutor.ts` | Runs menu steps. Dims the screen, blocks every input except the highlighted button (or the Commander's NEXT), and advances when that button is pressed. Each menu scene calls `MenuTutor.attach()` in `create()`. |
| `CommanderPanel.ts` | Commander Voss on screen: portrait, name plate, typed speech, optional NEXT (first tap finishes the line). |
| `BattleTutor.ts` | In-battle lessons that wait for the player to actually do things. |

## Flow
1. **Main menu:** the Commander points at LAUNCH.
2. **Training range** (`World` option `training`), only for pilots who have not flown the
   first mission: two small waves the Commander releases. Lessons: fly (900 units), shoot
   (3 kills), heavy shot, comms range, clear the range. Revives are unlimited and leaving
   comms range tows the ship back instead of losing it. Campaign level is not advanced.
3. **Tips:** the first visit to the Store and to the Fleet each get one remark.
4. **Squad lesson:** the first time the player flies a level with a wingman in the lineup:
   call it in with CMD, send it back, maydays and comms range.

## How a step advances
MetalButton emits `pressed` just before running its click handler. MenuTutor
listens for that on the step's button from the moment the screen opens (even
before the Commander appears), so a press always counts, even when the button
switches screens. (v0.8 listened for the scene-wide release event instead,
which never arrived on touch screens once the button disabled input, so the
Settings step looped.)

## Saving
`profile.tutorial = { step, squadLesson, tips }`; `tips` lists the ones already given.
A save from the longer tutorial of v0.15 continues at a step that still exists. Steps are validated
against the script on load, so a tampered save can't point to a missing step.
If the player leaves a screen mid-step (Android back), the step simply waits
until they return to the right screen.
