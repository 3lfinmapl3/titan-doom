# Recruit tutorial (`src/tutorial`)

Every new pilot (and every save from v0.7, once) goes through it. Every
Commander message has SKIP TUTORIAL, which turns the whole thing off; it can
be replayed from Settings.

| File | Job |
|---|---|
| `steps.ts` | The script: which screen each step is on, the Commander's line, and the button that moves it on. Pure data. |
| `MenuTutor.ts` | Runs menu steps. Dims the screen, blocks every input except the highlighted button (or the Commander's NEXT), and advances when that button is pressed. Each menu scene calls `MenuTutor.attach()` in `create()`. |
| `CommanderPanel.ts` | Commander Vance on screen: portrait, name plate, typed speech, optional NEXT (first tap finishes the line). |
| `BattleTutor.ts` | In-battle lessons that wait for the player to actually do things. |

## Flow
1. **Main menu:** introduction → SETTINGS (difficulty, feel, audio) → HOW TO PLAY
   → STORE: claim the free Falcon; the Commander explains its gun, heavy shot and
   signature, then the Power-ups tab and the ships' specials → a word on ENDLESS → CAMPAIGN.
   Credits is the only menu option it skips.
2. **Fleet:** carousel, upgrade path and close-up, lineup, supply pack, advisor → LAUNCH.
3. **Training range** (`World` option `training`): two small waves the Commander
   releases himself. Lessons: fly (900 units), shoot (3 kills), heavy shot,
   comms range, clear the range. Revives are unlimited and leaving comms range
   tows the ship back instead of losing it. Campaign level is not advanced.
4. **Fleet debrief**, then the tutorial is done.
5. **Squad lesson:** the first time the player flies a level with a wingman in
   the lineup: call it in with CMD, send it back, maydays and comms range.

## How a step advances
MetalButton emits `pressed` just before running its click handler. MenuTutor
listens for that on the step's button from the moment the screen opens (even
before the Commander appears), so a press always counts, even when the button
switches screens. (v0.8 listened for the scene-wide release event instead,
which never arrived on touch screens once the button disabled input, so the
Settings step looped.)

## Saving
`profile.tutorial = { step, squadLesson }` (save v4). Steps are validated
against the script on load, so a tampered save can't point to a missing step.
If the player leaves a screen mid-step (Android back), the step simply waits
until they return to the right screen.
