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

A space station hangs in space. Nobody knows who built it, or why. It is set on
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
| **Cmdr. Hoffman** | High commander of the station. Stern, tired, carries every loss. Secretly sent the first squad after the Alien Tech. | Decided |
| **Vance** | Squad leader and mentor. Flies beside the player, and faces them at the end. | Decided (ship: Tempest, proposed) |
| **The lifeform** | Hides aboard the Titan mothership. Came to kill the Titan and destroy the tech. Has lost all its companions. | Decided (name open) |
| **Okoro, "Anvil"** | Hammer pilot. Big laugh, steady hands, cooks for the squad. | Proposed |
| **Sable** | Viper pilot. Reckless, competitive, keeps score against the player. | Proposed |
| **Juno** | Lancer pilot. Quiet and exact. Says little, notices everything. | Proposed |
| **Pike** | Hornet pilot. The youngest. Looks up to the player. | Proposed |

Each ally flies one of the ships the player can own. In the "destroy" ending the player
fights those ships, using tactics learned beside them.

## 4. The opening (decided, playable)

Built in v0.13, revised in v0.14; see [STORY_MISSION.md](modules/STORY_MISSION.md).

First launch: the menu shows **Story**, **Credits**, **Settings** and **Exit**. The pilot
ID is created as today, but no name is asked for. Tapping Story starts the scene, which
can be skipped once it has been seen.

| # | What happens | Player control |
|---|---|---|
| 1 | Black. Deep space fades in. A slow pan across drifting alien wreckage and strange objects. Calm, eerie music. | None |
| 2 | The alien mothership comes into view. Silence. | None |
| 3 | **BOOM.** One of its units blows out. The Falcon bursts from the fire in slow motion, sliding, nearly out of control. | None |
| 4 | Front view: the Falcon flies at the camera with two aliens close behind. | None |
| 5 | An explosion flash hides the cut to the normal top view. Autopilot. | None |
| 6 | The comms panel lights up: Hoffman. The name screen opens while the ship flies on. | Types a name |
| 7 | Hoffman breaks the news about the squad. The panel closes. | None |
| 8 | The joystick slides in. A blinking pixel arrow shows the drag. Free flight for 5 seconds. | Steer |
| 9 | Debris and mines. The first mine always trips in slow motion, with no damage. A few more to steer through. | Steer |
| 10 | Two aliens arrive from behind. FIRE appears. Easy kills, health bars visible, then two more. | Steer + fire |
| 11 | A pack gathers ahead. Hold FIRE to charge, release the salvo, wipe them all out in slow motion. | Full attack |
| 12 | Area clear. The game slows as it does at level end, and the hangar doors close on the next scene. | None |

### Dialogue

The spoken text lives in `src/story/OpeningMission.ts`, with a few short lines in between.

> **HOFFMAN:** Falcon, this is Command. Do you read?
> *(three seconds of silence)*
> **HOFFMAN:** Falcon, this is Commander Hoffman. Identify yourself.
> *(name screen)*
> **{PILOT}:** Cadet {pilot}, sir. I am clear of the mothership and returning to base.
> **HOFFMAN:** Copy, cadet. Yours is the only signal on our board. The rest of your squad is gone.
> **HOFFMAN:** I have no one left to send. You will have to bring her home alone. Command out.

> *(first mine)* **{PILOT}:** Proximity mine! The hull is holding. I will keep my distance from the rest.
> **HOFFMAN:** Cadet, be advised. Two hostiles closing from behind you.
> **{PILOT}:** I have them on scope. Targeting online. Guns are hot.
> *(the pack)* **{PILOT}:** No, you don't. Charging the Hellfire salvo.
> **HOFFMAN:** Good work, cadet. You are out of the threat area. Return to base.
> **{PILOT}:** Copy, Command. Coming home.

**Voice:** short radio sentences, said once, no slang. Controls are taught by the arrows on
screen, never by the characters.

**Planted here, paid off later**
- Why was a cadet inside a mothership? Hoffman sent that squad for the Alien Tech.
- Hoffman never asks what happened to the squad. He already knew the risk.
- The explosion, the camera and the first lines come back after the choice (section 6).

## 5. Chapters (proposed)

Five chapters of about five missions. Each mission introduces **one** new thing and has its
own goal, not only "survive the waves". Chapter 1 is built first, as a trial.

| Ch. | Story | New aliens | Ends with |
|---|---|---|---|
| **1. Sole Survivor** | The escape. The station takes the cadet in. Meet Vance and Okoro. | Stinger, Lancer Drone, Splitter | Stinger Mothership |
| **2. The Squad** | Sable, Juno and Pike join. Rescues, escorts, rivalry. First promotion. | Medic Carrier, Juggernaut | Mother Medic |
| **3. No Origin** | Strange signals from the station itself. Nobody answers questions about it. | Cloaker | Hive Queen |
| **4. The Dinner** | High rank. Hoffman invites the squad to dinner and reveals the Alien Tech. | Elite versions | Juggernaut Alpha, Leviathan |
| **5. Titan** | The whole task force attacks. The search inside. The lifeform. The choice. | – | TITAN, then a finale |

### Chapter 1 missions

| Mission | Goal | Teaches | Bond |
|---|---|---|---|
| 1. Sole Survivor | Get home | Steering, firing, charged salvo | Hoffman |
| 2. Second Chance | Fly a patrol with Vance | Drift, edge arrows, comms range | Vance teaches, and covers a mistake |
| 3. Supply Line | Escort a convoy | Lancer Drones, power-ups | Okoro is flying the convoy |
| 4. What's Left | Search the wreck field of the first squad | Splitters, first special | The player finds a squad mate's last message |
| 5. The Nest | Destroy the Stinger Mothership | Calling in companions | First win together |

**Endless unlocks after mission 5.** Every alien, boss, power-up and special met in the
story is then added to Endless.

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
- Hoffman keeps asking where the tech is. The player's answers sound worse each time.
- At the station Hoffman calls the player a threat who risked the squad for a stranger.
- **Final battle:** the allies, one after another, in the ships the player knows, then
  Hoffman. It is a very hard mission. They grieve on comms, and they fire anyway.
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
- **HOFFMAN** *(broken signal):* You did well... commander.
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
2. Does Hoffman know what the station is for, or is he also being used?
3. Do any allies die before the finale, or do all of them live to face the player?
4. The lifeform's name and look.
5. Are the ally names and personalities right?
6. How does the story branch after the returning scene, beyond section 6?
