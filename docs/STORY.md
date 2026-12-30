# TITAN DOOM – Story

Living document. **Decided** items are settled. **Proposed** items are drafts and can
change. **Open** items need an answer before the mission that uses them is built.

---

## 1. The rules of this story (decided)

1. **There is no right or wrong ending.** The game follows the player's conscience.
   Both endings ask the same question: *"I won, but at what cost?"*
2. **The game never judges the choice.** No "good" or "bad" label, no morality meter,
   no hint about which option is better, and no reward for picking one over the other.
3. **It always ends in loss.** The player wins the last fight and pays for it.
4. **The allies are loyal.** However close they are to the player, they never defy the
   commander or what they trained for. They have a conscience: they can hesitate or
   apologise, but they will fire.
5. **Play it, don't watch it.** Teaching, bonding and the twist happen with the controls
   in the player's hands wherever possible.

## 2. Premise (decided)

A space station hangs in space. Its people call it **The Base**, because it is the only one they have. Nobody knows who built it, or why. It is set on
destroying the growing number of alien stations and motherships. The player starts there
as a cadet, learns to fly, climbs the ranks, and grows close to the squad and commanders.

**What the station is for:** it was built to collect the **Alien Tech**. It hunts
motherships because one of them carries it. The player learns this late.

**What the Alien Tech does:** it tampers with the conscience of whoever holds it, until
everything around them looks like an enemy.

## 3. Characters

| Character | Role | Status |
|---|---|---|
| **The player** | Cadet, Falcon pilot. Named by the player during the first call. | Decided |
| **Cmdr. Halcyon Voss** | High commander of the station. Stern, tired, carries every loss, one bead each on the chest armour. Only heard on the comms at first; comes to the hangar in person in mission 3. Strictly professional with the player until the truth comes out; the beads are never explained, only seen. Secretly sent the first squad after the Alien Tech. | Decided |
| **Zephyr Rook** | The most experienced pilot, and a mentor. Flies beside the player, and faces them at the end. | Decided (ship: Tempest, proposed) |
| **The lifeform** | Hides aboard the Titan mothership. Came to kill the Titan and destroy the tech. Has lost all its companions. | Decided (name open) |
| **Onyx Barrow** | The squad's veteran mechanic, new as a pilot. Flies the Hammer, jokes about everything, cooks. Reminds the player of Lark. | Decided |
| **Cinder Quayle** | Viper pilot. Reckless, competitive, keeps score against the player. | Proposed |
| **Lumen Ash** | Lancer pilot. Quiet and exact. Says little, notices everything. | Proposed |
| **Pip Marlow** | Hornet pilot. The youngest. Looks up to the player. | Proposed |

**Nobody is human.** Everyone always wears a suit, and it differs by rank and by role. What a
character feels shows in the light behind the visor. Each has their own text sound.

Each ally flies one of the ships the player can own. In the "destroy" ending the player
fights those ships, using tactics learned beside them.

## 4. The opening (decided, playable)

Built in v0.13, rebuilt in v0.15 and v0.16 as the playable part of **ACT I: The Escape**; see
[STORY_MISSION.md](modules/STORY_MISSION.md). It runs 7 to 8 minutes and closes
with the landing (v0.17). The films are in [STORY_FILMS.md](modules/STORY_FILMS.md).

First launch: the menu shows one big **LAUNCH**, with How to Play, Settings, Credits and Exit small. The pilot
ID is created as today, but no name is asked for. LAUNCH starts the scene, which
can be skipped once it has been seen.

| # | What happens | Player control |
|---|---|---|
| 1 | One shot: low over the hull of the city-sized Titan, the BOOM, the Falcon thrown out and caught, the chase between the towers. The camera climbs until it looks straight down. | None |
| 2 | That is the normal top view: the hull slides away below until its torn edge passes. Autopilot, hull at 50%. The painted comms panel drops down: "Reconnecting....", then "Connected". Calls themselves appear on a hologram. | None |
| 3 | The commander calls into silence. The Falcon answers, and confirms who is flying her. | Types a name |
| 4 | The autopilot flies into a mine nobody can avoid. Hull 20%. "Disabling auto-pilot." | None |
| 5 | The stick is handed over and the yellow GPS arrow appears, with the distance to the base. Wreckage and avoidable mines. | Steer |
| 6 | Voss asks for the artifact, and won't say what became of the team. | Steer |
| 7 | "Enemy mob inbound..." The music turns. First mob: cannons, then the burst on a pack in slow motion, then both. | Steer, fire, burst |
| 8 | Calm again. The cadet asks once more and understands. Then half a minute of flight without a word, through rocks and comets. Hits now cost hull. | Full |
| 9 | "Multiple enemy mobs inbound." Squadron after squadron, each made for how the player did in the last. | Full |
| 10 | The music stops. Only the hum of the ship, until the commander says welcome home and a warm, hopeful track begins. | Steer |
| 11 | Beacons light the way and two patrol ships fall in. The station fills the horizon, the same one seen from the hangar window. She lands on her pad and the screen goes dark. No doors. | None |
| 12 | The debrief: the mission's numbers, the Falcon, 300 EXP and the first medal. CONTINUE leads to the hangar, where she is parked. | None |

### Dialogue

**The current text of every mission is in [story/SCRIPT.md](story/SCRIPT.md).** What follows is the first
draft of the opening, kept for its notes.

> **COMMS:** Reconnecting... / Connected
> **VOSS:** ...I think I got a line. / Team... is anyone there on the line? Anyone...? *(pause)*
> Check in, team? Anyone on the line..... please...
> **{PILOT}:** Falcon reporting on the line, Commander!
> **VOSS:** Falcon...? Good gracious.... *(pause)* Please confirm your identity, Falcon.... *(name screen)*
> **{PILOT}:** Commander Voss... it's me, {pilot}...
> **VOSS:** {pilot}, are you okay?
> *(the mine)* **COMMS:** Critical Health. Disabling auto-pilot.
> **{PILOT}:** I am okay, Commander... Falcon has taken quite the damage.
> *(steering)* **VOSS:** Were you able to procure the artifact, Cadet? *(pause)*
> **{PILOT}:** Unfortunately, no... *(pause)* Anything from the others in the team, Commander? *(pause)*
> **VOSS:** I think it is better if you made it to base safely first, Cadet.
> **{PILOT}:** Commander....
> **COMMS:** Enemy mob inbound... *(adrenaline music; first mob; then calm again)*
> **VOSS:** Careful, Cadet. There might be more where those came from.
> **{PILOT}:** Commander... about the team. Please....
> **VOSS:** {pilot}.... *(long pause)*
> **{PILOT}:** Understood.
> **COMMS:** Multiple enemy mobs inbound. *(the same music; the last fight; silence)*
> **VOSS:** Welcome back home... {pilot}. *(homecoming music, through the landing)*

**Voice:** as written by the game's author. Controls are taught by the arrows on screen,
never by the characters. Dots are typed one by one.

**Planted here, paid off later**
- Why was a cadet inside a mothership? Voss sent that squad for the Alien Tech.
- Voss asks for the artifact before anything else, and won't answer about the squad.
- The explosion, the camera and the first lines come back after the choice (section 6).

## 5. The four acts (decided)

About five missions per act. Each act is a phase of the player's life. ACT I is played by a
few people from start to end before ACT II is built.

| Act | Phase | What happens |
|---|---|---|
| **I. The Escape** | Learn | Coming home, mastering the Falcon, meeting the allies and Voss. Light, fun missions, many of them flown alone. |
| **II** | Belong | The bond with the allies, above all. Each lends the player their ship for a mission. Ship specials. Voss makes the player team leader. |
| **III** | Lose certainty | An unknown Titan falls upon the base. It feels like the end. A desperate defence of home. Hints that something is wrong. All allies survive. |
| **IV** | Choose | Voss calls a meeting about the Alien Tech. The player is let down by it; the allies talk them into going. The serpent guards the way, then a quiet break-in, the lifeform, the choice (section 6). |

**Decided**
- **Voss tells half the truth in ACT IV:** the tech makes monsters, so the station must hold
  it. The lifeform adds the rest: anyone who holds it, including the player.
- **The Titan of ACT III is a member of the lost first squad**, who did get the artifact. The
  player finds out only in ACT IV. Until then there are only hints.
- **The Titans of ACT III and IV are different**, in look and in how they are fought.
- **Nobody leads the squad** but Voss until the player is appointed in ACT II.
- **Missions never depend on rank**, nor on which ships or upgrades the player owns.
- **Story and Endless are the game.** The story replaces the campaign.
- **Two mobs.** The Wreckers, scavengers in welded ships, are the everyday enemy. The insects belong to
  the Titans and appear with them, from the search for the Alien Tech onward, and in the opening.
  In mission 2 Barrow sends practice machines of the same kinds; the real Wreckers follow in mission 3.
- **The Wreckers have their own language.** Barrow's translator shows their messages in unreadable signs that turn into
  English letters, and sends ours back in theirs. Pip Marlow made it; the name is first said when Marlow comes for the soup.
- **The Wreckers are runaways of Barrow's first practice machines.** The pilot keeps that from Voss.
- **About four thousand live on The Base**, little ones among them. All lost their worlds to motherships. The Watch guards it.
- **Mission 3 is "Violet":** the player and Barrow recover a flight recorder of the lost team. Voss lets the player
  lead without saying so, and the player gets to know the station and its people. The Hammer is rebuilt from scrap.
  Every line is in [story/SCRIPT.md](story/SCRIPT.md).
- **Every ship of the lost squad blinks three times in its own colour:** the Falcon cyan, Lark's gold, Sable's violet, Dace's green, Corin's white.
- **The lost team is Lark, Sable, Dace and Corin.** The pilot names them; Voss never explains, and the
  player must not grow suspicious this early.
- **Alien Tech stays the currency** of the Store and Endless. The story doesn't explain it
  before ACT IV.
- **A ship can be bought once the player has flown it in the story.** Barrow's Hammer unlocks
  at the end of ACT I.
- **Promotions in the story are separate from the ranks of Endless.** Neither changes the other.
- **There are no days.** It all happens in space: nobody says day, night, morning, tomorrow or
  yesterday. Time is spoken of loosely: a while, last time, since you came back, when you wake.

## 6. The choice and the two finales (decided)

After the Titan falls, the squad searches the wreck. The player finds a lifeform running
away. It takes the player for its enemy, then explains: whoever holds the Alien Tech
brings doom on themselves. It asks for help to destroy it. The scene must leave real
doubt: the player never gets proof that it is telling the truth.

**After either choice the opening scene plays again**, almost the same, then branches.

### Trust the lifeform – destroy the tech

*The player listens to their empathy and trusts a stranger over their own people.*

- The lifeform is an ally. Together they reach the tech and destroy it.
- The blast from the opening. This time **the player** flies the ship home.
- Voss keeps asking where the tech is. The player's answers sound worse each time.
- At the station Voss calls the player a threat who risked the squad for a stranger.
- **Final battle:** the allies, one after another, in the ships the player knows, then
  Voss. It is a very hard mission. They grieve on comms, and they fire anyway.
- **Ending:** silence. The station is in ruins, and the player is alone on it, forever.
  *I won, but at what cost?* The game only hints at who the monster is now.

### Follow orders – take the tech

*The player stays loyal to the station and its goal.*

- The only way to take the tech is to **kill the lifeform**.
- The blast from the opening. Five aliens give chase.
- They look like ordinary mobs but are very hard to kill. They **never shoot**. They
  glitch into allied ships. Then they run, and the player has to hunt them down.
- At the base stands a huge Titan. It barely fights back, and glitches into the
  commander's ship.
- Its last shot tears the tech from the player's ship. The illusion ends, and the player
  sees whom they have been killing.
- **VOSS** *(broken signal):* You did well... commander.
  The word "commander" glitches into **TITAN**, and the title slams in as in the reveal.

### Keeping the two equal

- Similar length, difficulty and quality of music and scenes.
- The same rewards, and neither is called the true ending.
- After one ending, the player can return to the choice.

## 7. How the scenes are made

- Pixel scenes drawn at **480 × 270** and scaled up without smoothing, moved and lit by the
  game. No video files.
- Scenes are step lists (data), so the opening can replay with other pursuers, lines and
  controls without being rebuilt.
- 2D art cannot rotate between front and top view, so a flash hides each cut.

## 8. Open questions

1. Is the mothership in the opening the **same** one as the Titan's? *Suggested: yes, so the
   returning scene makes sense. The Titan drove the first squad out.*
2. Does Voss know what the station is for, or are they also being used?
3. Which member of the lost squad became the Titan of ACT III? *Suggested: Lark, whose golden blinks are seen in
   mission 2.*
4. The lifeform's name and look.
5. Are the ally names and personalities right?
6. How does the story branch after the returning scene, beyond section 6?
7. The lamp in mission 3 floats to the player by itself. If that doesn't convince, a Snatcher could carry it off instead.
