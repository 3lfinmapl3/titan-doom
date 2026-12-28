# TITAN DOOM – Game Design (v1.0)

Living document. "Decided" items are settled; "Open" items are waiting on an answer.
Studio: Elfinmaple Entertainment. Platform: Android first; same code runs in a
browser (PC/web) and can be built for iOS later via a cloud Mac.

---

## 1. Core loop

LAUNCH → fly one ship, call in companions when needed → survive the waves → repair and
rearm at the boss pause → beat the level → earn EXP and Alien Tech → upgrade and expand →
the next, harder level. There is one mode beside the story, and it has no last level.

## 2. Screen and arena (decided)

- Landscape, full screen on every phone. Fixed logical height (720), with the
  width stretched to the device aspect ratio (16:9 up to 21:9+). HUD anchored to
  the edges and safe areas (notches, cutouts).
- Open space arena larger than the screen. The camera follows the player. No minimap.
- **Edge pointers:** red arrows for off-screen enemies; companion arrows in each
  ship's colour.
- **Comms range** (the boundary):
  - There are no walls. Flying beyond comms range of the squad's station starts a
    **SIGNAL LOST** countdown; the comm panel shows RECONNECTING until the ship is back.
  - Returning within 10 s cancels it.
  - At 0 the ship is **lost**. The camera pans back to the threat area, and a
    couple of the mobs that chased it are gone too.
  - The strongest companion marked "in squad" flies in after 2–3 s and the player
    takes control of it.
  - No calls out there: COMMAND and SEND BACK read NO SIGNAL until the ship is back.
- Fast, fragile mobs (Stingers, Spawnlings) chase a fleeing player, so running
  away is never free. Threatened mobs retreat to their boss or regroup with
  same-tier mobs and come back as a pack.

## 3. Controls (decided)

- Left: virtual joystick. Faint while touched, clearly visible when idle.
- Right: FIRE (hold to charge the heavy shot), 3 special buttons, COMMAND
  (opens the radial call-in menu), and a one-tap **Send back** button.

## 4. Hero ships

Every hit lands: knockback, a shake, a spin toward the hit side, and a short
pause in enemy fire. No damage numbers. Heavy hits add hit-stop and screen shake;
each can be turned off in Settings.

| Ship | Primary | Heavy (hold FIRE) | Signature |
|---|---|---|---|
| Falcon | Rapid twin cannons | Hellfire salvo: 6 homing missiles | Critical hits stagger enemies |
| Hammer | Thunder cannon: random loads, explosive every 2-3 shots | **Breaker round** (below) | Shield breaker: ×3 damage to Juggernaut shields |
| Viper | Roaring flame cone; burning spreads between enemies, with knockback | Napalm bomb leaves a big fire pool | **Scorched:** burning enemies can't be healed |
| Lancer | Rail beam that pierces shields | Solar Lance: beam across the whole screen | Pierces everything |
| Hornet | Cluster bombs | Carpet-bombing run | Explosions chain into each other |
| Tempest | Lightning orbs that travel; more chain jumps the closer they hit | Storm orb: zaps everything nearby, then detonates | **EMP:** shuts off Medic healing beams and Juggernaut shields for 3 s |

**Breaker round (Hammer):**
- A large charged shell that pierces in a straight line through several mobs.
- It ricochets off tougher mobs, up to 5 times.
- Each hit does 10% of max HP to small mobs and 20% to big mobs.
- It ends in a blast on the last mob it hits, for an extra 2%.
- Hammer stays mobile and is never locked into a ram. *Open: how bosses are scaled (Q4).*

**Specials:** 8 per ship type, bought with Alien Tech, 4 in battle, each with its own
cooldown and drawback. See [modules/SPECIALS.md](modules/SPECIALS.md).

**Drift and thrusters:** ships carry their momentum. At thruster level 0 a fast
ship slides a long way after a hard turn; each upgrade (Mk II-IV) raises the
thruster level, so it steers tighter, and adds 7% speed.

## 5. Aliens

Existing 8 types carry over. Changes:

- **Big deaths explode:** large aliens' death blasts damage nearby aliens only.
- **Juggernaut:**
  - Its shield loses 10% strength for every 10% of HP lost.
  - At 10% HP or below, the shield is gone (needs new no-shield art) and it becomes
    a proximity bomb: if a hero gets close, it detonates with a large blast that
    hurts **both** aliens and heroes.
- **Boss Forge:**
  - Any mob type can appear as a boss (Alpha I–III): bigger, more HP, plus an
    extra weapon or power from a pool.
  - The Threat Director decides when and which. A beaten boss type can later
    return as a normal elite sighting.
  - Planned bosses:
    - **Stinger Mothership**
    - **Mother Medic:** constantly heals nearby mobs and deals no damage, so the
      player has to kill it first while fending off the mobs around it.
    - **Titan**
    - **Hive Queen** and **Leviathan** (new art)
- Each alien gets distinct flight, shot and special sounds, so players can
  recognise them by ear.

## 6. Difficulty

Handled by the **Threat Director**; see [THREAT_DIRECTOR.md](THREAT_DIRECTOR.md).
Modes: Learner, Adaptive (default), Lieutenant, Commander. Pilot Rank goes both
up and down; see [RANKS.md](modules/RANKS.md).

## 7. Waves and pacing (decided)

- The next wave starts warping in once ~75% of the current wave is dead.
- Before boss waves, there is a short supply-drop break.
- Enemies arrive through **warp portals** at the arena edges. They can't be hurt
  while warping in, which removes spawn camping. Nothing ever spawns in the middle
  of the screen.
- **Comm panel:**
  - Letter-by-letter radio text, with static and beeps.
  - Shows squad arrivals and departures, incoming waves and bosses, and
    RECONNECTING while out of range. Nothing else.
  - Slides out of view after 5 s idle.
- Before a boss a small panel opens in the battle: repairs, power-ups, **ADVANCE**.

## 8. Squad command (decided)

- COMMAND opens a radial menu of ships marked "in squad". Tapping one calls it in;
  it arrives in 2–3 s.
- **Send back** is a one-tap button.
- A **Command meter** fills with kills and is spent on calls. Ships repair slowly
  while back at base.
- At most 4 companions on the field at once.
- **Emergency auto-call:**
  - At 15% HP the game calls one companion; at 5% HP it calls all of them.
  - It is free and works as long as there are undestroyed companions.
  - After an emergency call, Send back unlocks only once the player is above 50% HP.
  - Availability by mode:

| Mode | Emergency auto-call |
|---|---|
| Learner | always on, unlimited |
| Lieutenant | on by default, once per level |
| Adaptive | governed by the Threat Director |
| Commander | disabled, can't be turned on |

## 9. Fleet, Store and economy (decided)

- **Store** (main menu): all ships with their specials, and power-ups. A new player starts
  with no ship and can afford only the Falcon (first tutorial step).
- **Fleet:**
  - A swipeable 3D carousel of ship cards. Each card shows current stats; tapping
    it flips the card to show upgrades.
  - Ships can be renamed.
  - One ship of each type; any number may be owned. Up to 4 wingmen fly along, and each
    place costs EXP: 3000, 5000, 7000, 10000.
  - Selling refunds 75%.
- **Lineup required:** you can't start a level without choosing the ship you fly
  and the "in squad" companions. At least 1 ship is needed.
- **The next step** is one gold button above LAUNCH, and a card after a lost level. See
  [modules/MENUS.md](modules/MENUS.md).
- **Power-ups:**
  - Armour-piercing, explosive rounds, overcharge, ricochet and rapid fire, each
    with its own sound.
  - They drop in play and can also be bought in the Store as consumables (pack up
    to 3 per level).
- **Revives:** 3 free per level, then 10 Alien Tech, doubling each time within the level. Companions don't use them.
- Real-money purchase: none for now; decided at publish time.

## 10. Results screen (decided)

- When a level ends, the action slows down and hangar doors slam shut.
- A rank change plays its ceremony first. The doors then open on a console
  display that fills the frame: Combat, Survival, Squad and Rewards columns, the
  level score by skill, rank and stars.
- Buttons: Exit to menu, Fleet, Advance/Again.
- Failure uses the same sequence with its own sting.
- Kill cam: four named moments, at most three per level; can be turned off. See
  [modules/EXPLOSIONS.md](modules/EXPLOSIONS.md).

## 11. Menus and presentation (decided)

- Studio title card: "Elfinmaple Entertainment" (details still to discuss).
- Main menu over an animated space-station hangar: Launch, Fleet, Store, Story,
  How to Play, Settings, Credits, and Exit (Exit is hidden on iOS).
- Font: **Audiowide** (SIL Open Font License). Buttons are painted gunmetal plates
  with a coloured light strip (glowing text on holograms), with click and confirm sounds.
- Every screen has Back; PLAY confirms.

## 12. Audio (decided)

- Free licensed libraries first (Kenney, OpenGameArt and other CC0/CC-BY sources).
  Gemini only for gaps.
- Music: recorded menu songs and battle tracks (v0.12), plus synthesised victory and
  defeat stings.
- Each ship has its own engine hum and weapon sounds.
- Every license is recorded in `CREDITS.md`.

## 13. Round-3 decisions (2026-12-23)

1. Pilot Rank names: Cadet, Ensign, Flight Officer, Wing Leader, Squadron Leader, Commodore, Admiral, Titan Slayer.
2. Lieutenant mode: emergency auto-call once per level, on by default.
3. Breaker round does 4% of max hull per hit to bosses.
4. A ship lost out of comms range is **scrapped**: gone for good, not revivable. Unused revives stay available for normal deaths.
5. Juggernaut at 10% hull or less detonates only when a hero gets close; that blast hurts heroes and aliens. Killed before that, its death blast hurts aliens only.
6. The button that starts the next wave after a break is **ADVANCE**.
7. The comm panel carries only: ally calls and send-backs, incoming waves (bosses included), RECONNECTING (narrowed in v0.11).
## 14. Milestone 3 notes (v0.7)

- **Audio:** instead of downloading CC0 packs, every sound and track is
  synthesised in code (changed in v0.10: big moments and menu songs are now recordings, see modules/AUDIO.md). A sampled
  library can still replace individual recipes later.
- **New bosses** from the P2 art: **Hive Queen** (hangs back, sprays acid, hatches
  Spawnling broods, bursts into a swarm on death) and **Leviathan** (a serpent:
  armoured head that lunges, 7+ body segments and a tail that fire spines; the
  head takes 20% damage until the body is cut down). Boss ratings: Hive Queen
  1290, Leviathan 1410.
- **Juggernaut art states:** full shield (>50% shield), cracked (≤50%), bare (0).
- **Send back:** companions burn away at up to 1900 u/s and dock once off-screen.
- **Kill cam:** eased slow-motion and zoom, framing player and kill.
- **Economy numbers** are in `config/economy.ts` (see docs/modules/FLEET.md).
- **Endless:** levels back to back from level 1 with no results screen in
  between; the best run is shown on the main menu.

## 15. v0.8 changes (after v0.7 feedback)

- **Title card:** logo fades in on black with PRESENTS under it, holds, fades out.
- **Menu flyers** start off-screen behind the hangar wall and grow as they approach.
- **Difficulty:** levels are 7-11 waves (5+ minutes), wave budgets and the alive
  cap are higher, aliens gain 5% hull and 3.5% damage per level, and the Threat
  Director can push Adaptive up to +120% (Lieutenant +130%, Commander +160%)
  and ramps twice as fast. A cruising pilot (no damage, steady kills) gets
  pushed hard within a minute. EXP per kill lowered from 3 to 2 per threat point.
- **Engine hum** is a low background rumble (about a tenth of v0.7) and goes
  silent between levels.
- **Pre-boss break:** FLEET opens the Fleet without ending the level (repair,
  upgrade, add wingmen, pack power-ups); ADVANCE there returns to the boss.
- **Bigger ship cards** in Fleet and Store; tapping a Fleet card cycles stats →
  upgrades → close-up view. Store ship art opens the close-up too.
- **Tutorial** with Commander Voss (see docs/modules/TUTORIAL.md) and a
  rewritten How to Play.
- **Audio:** battle, Endless and boss music are now dark minor ostinatos with a
  sub drone and war drums; weapon, pickup and UI sounds lost their arcade chirp.
- **Backdrops 3 and 4** replaced (the red and black-hole ones hid the ships).
- **Comm panel** uses the painted console art.

## 16. v0.16 changes (after the first playtest)

Testers said playing felt like a task. The menu and the time between battles were rebuilt
around one idea: playing is the easiest thing to do. See [modules/MENUS.md](modules/MENUS.md).

- **One big LAUNCH**, no doors on the way in, and Fleet only when the player wants it.
- **Orders:** three small goals per run, one picked. They only ever add.
- **Shorter tutorial:** one line before the first launch instead of 22 steps.
- **Debris and traps everywhere**, different in each territory, working on both sides. See
  [modules/HAZARDS.md](modules/HAZARDS.md).
- **Act I pays** the Falcon, 300 EXP and the first medal, and ends on a debrief.
- **Nobody is human:** every character wears a suit. New names are in [STORY.md](STORY.md).
- Not used, on purpose: loot boxes, punishing streaks, countdowns.

## 17. v0.17 changes (the painted act)

- **The Titan is the size of a city.** The opening is one shot over its hull in real
  perspective; it never fits on the screen. No flash and no blackout before the mission.
- **The home station** is the one from the hangar window, and it reaches to the horizon. Act I
  ends with a guided landing on it. See [modules/STORY_FILMS.md](modules/STORY_FILMS.md).
- **Painted suits:** the pilot and Commander Voss on the radio, and the pilot beside the ship
  in the hangar, dressed by rank.
- **Painted debris and traps** in every territory. The rules did not change.

## 18. v0.18 changes (after the second story playtest)

- **A 3D ship in the hangar**, parked with its back to the player, for all 24 ship and tier
  combinations. LAUNCH ends in a burst of thrusters. The pilot beside it is gone. See
  [modules/SHIP_3D.md](modules/SHIP_3D.md).
- **The menu moves when the phone does**, no longer by dragging.
- **New dialogue for Act I**, with music that follows it: calm, hunted, calm, hunted, silence,
  home. The cadet's monologue is replaced by a wordless flight.
- **Helmet lights** follow the visor and show feelings by brightness only.
- **Comms panel:** the display fills its frame.
- **New soundtrack** for the hangar, battles, bosses and all of Act I. The first recordings stay
  as SOUNDTRACK: CLASSIC in Settings.

## 19. v0.19 changes (after the third playtest)

- **One mode.** The old campaign and Endless became one run of levels without end. The story
  stands beside it.
- **Levels 6 to 8 were a wall.** A bot with a starter Falcon won 1 in 20 at level 6 and never
  at 7 or 8. The level curve is flatter there, waves grow more slowly, and failing the same
  level helps more. The player is told, where they look anyway, what would help.
- **Fleet:** one ship of each type and up to 4 wingmen, whose places are bought. Wingmen dodge,
  protect the player and themselves, and use specials; upgrading a ship improves its pilot.
  See [modules/SQUAD.md](modules/SQUAD.md).
- **Boss pause:** a small panel in the battle, no longer the Fleet screen.
- **Every level starts whole:** full hull for everyone, wrecks included. The ships arrive at
  speed, from a random side.
- **Deaths of big aliens** happen in stages and throw real wreckage; the kill cam shows named
  moments. See [modules/EXPLOSIONS.md](modules/EXPLOSIONS.md).
- **A heavy take-off** from between the yellow lines of the hangar floor.
- **Starter ships slide less**, and repairs drop about three times as often.
- **Music:** only the newer recordings are left, and no soundtrack setting.
