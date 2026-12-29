# TITAN DOOM: the story script

Everything the story shows and says, in the order the player meets it.

## For your next review

**In the game since v0.20.** The game plays exactly what is written here. Still missing: a defeat sting of its own.
A synthesized one plays until there is a track.

**Lines I added or changed.** Everything else is yours, with only typing errors fixed and long lines split in two:

| Where | Line | Why |
|---|---|---|
| 1.9 | Voss: "Welcome back home... {PILOT}." | "See you at the Hangar" is gone, because Voss isn't there |
| 2.2 | Barrow: "I've fixed ships since before you could fly one. The flying part is new." | Veteran mechanic, new pilot |
| 2.2 | Pilot: "...I am still your senior **up there**." | The same reason |
| 2.3 | Pilot: "Each ship had its own colour. Lark's was gold." | Prepares the golden light |
| 2.7 | Barrow: "I assembled these on my own, from enemy scraps. You like?" | Your line, placed at the start of the second wave |
| 2.8 | Barrow: "...Captain I-am-your-senior." | Fits every player |
| 2.7 | "ONCE MORE. The rings and the practice are done. Only the machines are left." | New: the screen after a defeat needed words |
| 2.11 | Barrow's profile | Level and numbers are proposals |

---

## How to use this file

- **Change anything you like, right here.** Rewrite a line, delete it, add one, move a pause, change
  a mood or describe a scene differently. Then ask for the story to be updated.
- Your changes are looked for **before every story update** and put into the game. New story content
  is always added here in the same step.
- An automatic check compares every line below with the game, so the two can't drift apart unseen.

| You see | It means |
|---|---|
| `> **VOSS** (stern): Cadet.` | A spoken line. The word in brackets is the mood: the light behind the visor. |
| `(pause)` inside a line | The speaker stops for 1.4 seconds, then goes on |
| `(pause 0.5 s)` inside a line | The same, for as long as it says |
| `(thinking)` as the mood | The pilot's own thought: slanted text, no voice. Nobody else hears it. |
| `NOTE TO CLAUDE: ...` | A note for me. It never appears in the game. |
| *(pause 1.5 s)* on its own | Nobody speaks for that long |
| `> **SHIP** (alert): ...` | The Falcon's computer, on the painted comms panel |
| *Italic text* | What is seen and heard |
| `{PILOT}` | The name the player chose |

**Moods:** *calm* is a steady light. *stern* is full and hard. *alert* is a quick shimmer. *grief* burns
down to embers. *panicky* flickers fast. *disappointed* sinks slowly. *defensive* flares up and pulls back.
*shocked* is one bright flash. *offended* is hard and pulsing. *confused* wavers. *scoffing* gives one short blink.
*laughing* bounces. *thinking* is dim and calm.

**Pace of the text:** about 16 letters a second. A comma or a broken-off word takes 0.35 s, a full stop, `!`
or `?` 0.8 s, and every dot of a "..." 0.3 s. A finished line stays for 1.8 s plus 0.03 s per letter.
Then there is half a second of quiet before someone else speaks. A tap finishes a line, a second tap
moves on.

**World rules:** nobody is human, and nobody takes a helmet off. There are no days, nights or
mornings. A line may be up to 100 letters long.

## Who is who

| Name | Who |
|---|---|
| **{PILOT}** | The player. A cadet, flies the Falcon. |
| **VOSS** | Commander Halcyon Voss. Leads the station. Wears one bead for every pilot lost. Only heard on the comms in missions 1 and 2. |
| **BARROW** | Onyx Barrow. The squad's chief mechanic for ages, but new as a pilot. Flies the Hammer, cooks soup. |
| **Lark, Sable, Dace, Corin** | The player's team in the raid on the Titan. Lost. Never seen. Lark wired the blinking lamps into every ship. Lark's colour is gold. |

---

# ACT I

# Mission 1: The Escape

*About 8 to 9 minutes.*

## 1.1 Film: over the Titan
*29 seconds, in 3D. Can be skipped once it has been seen.*

*Darkness and a low hum. The words **ACT - I : The Escape** appear and melt away.*

*The camera drops out of the dark and skims over the hull of a Titan as big as a city: trenches, towers,
red lamps, guns. The hull ahead starts to tremble. Small bursts run through it, faster and faster.*

*At 11 seconds the hull bursts open. **BOOM.** The music breaks out. Everything goes into slow motion:
the Falcon is thrown out of the fire, tumbling between torn plates. The pilot catches her.*

*Full speed again. The camera falls in behind her for a chase between the towers. Three alien
Stingers follow, guns on the hull fire. Two hunters crash. The Falcon releases a
Hellfire Salvo on the last one and obliterates it in dramatic slow motion. The camera flies through the explosion, then
climbs until it looks straight down, and that picture is the game itself.*

## 1.2 The call
*Seen from above. The Titan's hull slides away below, and its torn edge passes. The autopilot flies. The
hull is at 50%. Quiet, worried music.*

> **SHIP** (alert): Reconnecting

*(3.6 s, with running dots and static)*

> **SHIP** (calm): Connected

*The large hologram panel opens at the top.*

> **VOSS** (panicky): ...I think I got a line, (pause 0.5 s) I am connected to someone on the team!
> **VOSS** (alert): This is Commander Voss on the line, pl-

*(Hologram glitches for 1s)*

*(pause 1.5 s)*

> **VOSS** (alert): Please come in, I repeat please come in.
> **{PILOT}** (alert): Falcon reporting on the line, Commander!
> **VOSS** (alert): Falcon...? Good gracious....

*(pause 1.5 s)*

> **VOSS** (stern): Please confirm your identity, Falcon....

*The player types a name. This happens only the first time.*

> **{PILOT}** (calm): Commander Voss... it's me, {PILOT}...
> **VOSS** (alert): {PILOT}, what's your status?

*The panel closes.*

## 1.3 The mine
*The autopilot flies straight into a mine. Nobody can avoid it. The hull drops to 20%.*

*(1.8 s of silence)*

> **SHIP** (alert): Critical Health. Disabling auto-pilot.

> **{PILOT}** (alert): I am okay, Commander... Falcon has taken quite the damage however.

## 1.4 Learning to steer
*The stick appears, with a moving arrow on it. A yellow arrow at the edge of the screen shows the way to
the base. First there is open space, then wreckage and slow mines. Nobody speaks for about 40 seconds.*

## 1.5 Bad news
> **VOSS** (stern): What about the artifact?

*(pause 1.5 s)*

> **{PILOT}** (grief): I was close.

> **VOSS** (disappointed): Close is not why we sent you on this mission, Cadet. We have put lives at risk here.

> **{PILOT}** (defensive): There was an unexplainable energy field in the area.
> **{PILOT}** (defensive): Last I know, we were all separated from each other and-

> **VOSS** (disappointed): I did not ask for justification.

*(pause 1.5 s)*

> **{PILOT}** (calm): Anything from the others in the team, Commander?

*(pause 2.3 s)*

> **VOSS** (calm): Their comms are dead, it was only you who we were able to reach.
> **{PILOT}** (grief): Wha- (pause 0.5 s) What do you mean?

> **SHIP** (alert): Enemy mob inbound...

> **VOSS** (stern): I can see enemy mobs inbound at your location, fight safe, Cadet!

*The music turns into the hunt.*

## 1.6 The first mob
*Two aliens come from behind. The FIRE button appears with an arrow. Then three more. Then a tight pack of
seven appears, and time slows down: hold FIRE to charge, let go, and the burst breaks all of them. Four
more follow, with everything the player has learned.*

*Quiet again. The music calms down.*

## 1.7 Understood
> **VOSS** (stern): Careful, Cadet. There might be more where those came from.
> **{PILOT}** (alert): Commander... what happened to the rest of the team, I need to know...
> **VOSS** (grief): {PILOT}... I really do not have an answer to that.

*(pause 4.5 s)*

> **{PILOT}** (grief): Oh... Understood.

*(pause 2 s)*

> **{PILOT}** (grief): Lark. Sable. Dace. Corin... All of them... gone? Disappeared? Dea-

*(pause 3 s. Voss doesn't answer.)*

> **{PILOT}** (grief): I- I cannot- this can't be....

*(pause 1.5 s)*

*26 seconds of flight without a word. The Titan's wreckage gives way to rocks and comets. From here on,
hits cost hull.*

## 1.8 The hunt
> **SHIP** (alert): Multiple enemy mobs inbound.

*Squadron after squadron, each made for how the player did in the last one. All of them are the Titan's
insects. Fuel pods, an old turret and gravity wells drift in and can be used. The last squadron is
the biggest.*

## 1.9 Home
*The music stops. Only the hum of the ship, for 6 seconds.*

> **VOSS** (calm): Welcome back home... {PILOT}.

*A warm, hopeful track begins. The controls are taken over.*

**Film: the landing** *(19 seconds, in 3D). The camera swings in behind the Falcon. The station fills the
horizon like a city, with traffic between its towers. Beacons light the way, and two patrol ships fall in
beside her. She comes in low over the deck and settles on her pad. The picture goes dark.*

## 1.10 Debrief
*The green console. Title: **ACT I · THE ESCAPE**. The numbers of the flight. The first medal.*
"Held strong in chaos. Commendable indeed!" *300 EXP and the Falcon.*

---

# Mission 2: Three Blinks

*About 11 minutes: 4 in the hangar, 6 flying, 1 back home. A retry after a defeat adds about 3.*

## 2.1 The hangar
*Black. Hammering, welding and drilling in the background. The pilot's visor flickers on, and the hangar appears
through it. Tilting the phone looks around. Very quiet music.*

*The battered Falcon stands on her pad, and the damage shows: torn plates, burn marks, a gash in the wing. Four things
glow. They can be tapped in any order, and tapping one walks up to it. The Falcon moves the story on; the other three
are optional.*

**The empty pads** *(four pads with dark lamps, one for each of the team)*

> **{PILOT}** (grief): ...

*(pause 3 s)*

> **{PILOT}** (grief): Had they made it back with me, these pads would have been occupied today.
> **{PILOT}** (grief): Someone still sweeps them... (pause 1.5 s) good to see that they still get their due homages.

**The window** *(alive: stars and the station's ring, a few ships passing, now and then a shooting star)*

> **{PILOT}** (calm): The usual view again. (pause 3 s) Or maybe I am expecting to see a familiar sign?

**A drinking cup on a crate** *(a bird is scratched into it)*

> **{PILOT}** (grief): Sad to know how Lark did not even get to finish his last cup of coffee.

*(pause 2 s)*

> **{PILOT}** (grief): I should probably not touch this...

## 2.2 Barrow
*Music: the playful one from the yard (`a1_yard`), from the moment the player walks up to the ship until her lamps blink in 2.3.
There the quiet music of the hangar returns.*

**The Falcon.** *Picture: two big boots stick out from under her, and sparks fly. A steaming bowl of soup stands
beside them. The soup is in every picture of this scene, except when Barrow stands up.*

> **{PILOT}** (calm): ... (pause 2 s) What the-
> **BARROW** (calm): Don't touch that. Or that. Definitely not that.
> **{PILOT}** (calm): What are you even doing? (pause 2 s) ...That's my ship... SIR.
> **BARROW** (calm): That WAS your ship. Right now it's a very expensive puzzle. Which is now...

*Picture: Barrow has slid out from below and sits upright, a drill in one hand. No bill yet.*

> **BARROW** (calm): FIXED...

*A loud thud. A metal part has fallen off the ship.*

*(pause 1.5 s)*

> **BARROW** (calm): ... "Almost" fixed, I mean.
> **{PILOT}** (calm): I am sorry, who even are you- (pause 1 s) Wait- I know you. You were there at the training camp.
> **{PILOT}** (calm): I remember your name... Arr- Arrow? Bone Marrow?

*Picture: Barrow stands, head hanging in a funny, disappointed way. The fallen part lies on the floor.*

*(pause 1.5 s)*

> **BARROW** (disappointed): It's Barrow... Onyx... Barrow. Nice to meet you too, {PILOT}.
> **{PILOT}** (calm): Barrow... so apart from your desperate attempt at making jokes... you also fix ships, I see.
> **{PILOT}** (calm): Speaking of which, did Voss not assign you a ship yet?
> **BARROW** (calm): Oh yeah, I fly the Hammer. Well... I flew the Hammer. Half of her... is in your wing now.
> **BARROW** (calm): I've fixed ships since before you could fly one. The flying part is new.
> **{PILOT}** (alert): You took your own ship apart to fix mine?
> **{PILOT}** (thinking): He reminds me so much of Lark...
> **BARROW** (calm): Relax, I'm writing it all down.

*Paper rustles. Picture: Barrow sits in front of the ship and pulls out a very long bill.*

> **{PILOT}** (shocked): What the heck is that?
> **BARROW** (calm): The co-ordinates of all the places I installed detonators. I keep forgetting them.
> **{PILOT}** (shocked): HUH?
> **BARROW** (calm): Relax, it's just your bill for the fix.
> **{PILOT}** (shocked): THE BILL?
> **BARROW** (calm): What, you thought I would just rip off stuff outta my own ship cuz you fly like a beginner?

*Picture: the boots again. Barrow has slid back under and fixes the fallen part. The drill runs.*

> **{PILOT}** (offended): HEY! You cannot talk to me like that. Last time I checked, I am still your senior up there.
> **{PILOT}** (offended): And also... (pause 2 s) IS THAT SOUP!!!

*(pause 1.5 s)*

> **BARROW** (scoffing): The soup is free. Eat. You need it more, at least for someone who flies like that.
> **{PILOT}** (offended): Okay, that's it... I am reporting you to Voss. What's your Base ID...
> **BARROW** (calm): Dude, chill, will you... alright, here is the deal.
> **BARROW** (calm): Fly this Falcon around the testing yard and bring her back without a scratch.
> **BARROW** (calm): Do that, and the fixes are on the house.
> **{PILOT}** (thinking): Well, I don't have anything to pay him. This is my only option...
> **{PILOT}** (calm): Fine, let's do it.

*The screen fades to black.*

## 2.3 Start engines
*The hangar again. A big button: **START ENGINES**. The player presses it.*

*The engines cough, cough again, catch, and rise. Then the Falcon's lamps blink by themselves, brightly, in light neon
cyan. Once. Twice. Three times. Every ship of the squad has one colour of its own, always the same: the Falcon cyan,
Lark's gold.*

> **BARROW** (confused): Huh? That is weird, I did not wire it to blink like that...
> **{PILOT}** (calm): No... Lark did. Every ship in our squad had it.
> **{PILOT}** (grief): Each ship had its own colour. Lark's was gold.
> **BARROW** (calm): What does it mean?

*(pause 3 s)*

> **{PILOT}** (grief): "Still here." A sort of a distress signal originally.
> **{PILOT}** (grief): Lark wired it so that we could never tell when it would blink. It was an internal joke we had.

*(pause 1.5 s)*

> **BARROW** (grief): ...Then I'm not fixing it.

## 2.4 Film: the way out
*16 seconds, in 3D. Can be skipped once it has been seen.*

*Seen from the cockpit: the engines build up, the bay shakes, she lets go, and the hangar rushes past into
the light.*

*Outside. The camera is behind the Falcon as she shoots out of the bay, low over the runway lamps. The deck
streaks past. She drops over the station's edge into open space.*

*Ahead: the scrapyard, and in it the hollow wreck of a huge old ship. She dives straight in. Broken ribs fly past
on every side, sparks rain from torn cables, and there is bright starlight at the far end.*

*She bursts out. The camera climbs until it looks straight down, and the player has the controls. No cut.*

## 2.5 The scrapyard
*Music: the yard, relaxed. The player steers and has no weapons yet. Fourteen rings of old hull plates light up,
one after the other. Flying through one chimes. A knock against the wreckage adds a line to the bill in the
corner. The first one costs 2000, whatever it was. After that: WING PAINT 40, BENT ANTENNA 65, MY FEELINGS 10,
ONE HINGE 30, THE GOOD BOLT 15, HULL PLATE 80.*

> **BARROW** (calm): Rule one. Every scratch goes on the bill.
> **{PILOT}** (calm): How long is the bill?
> **BARROW** (calm): You don't want to know.

*After the first knock:*

> **BARROW** (grief): +2000...

*After four rings in a row without a knock:*

> **BARROW** (alert): Okay... okay! Now you're just showing off.

*If the player hits nothing at all:*

> **BARROW** (calm): Not a scratch. I am supposed to be impressed, but I could really use the extra bucks, you know.

## 2.6 Target practice
*Weapons on. Three tricks, one at a time. Each is pointed out by an arrow and stays until the player has tried it. If
nobody tries it for 45 seconds, the mission goes on by itself. After every trick there are 3 quiet seconds.*

> **BARROW** (calm): I put some old drones out there. They don't shoot. They barely fly. Be nice to them.
> **{PILOT}** (calm): And if I'm not?
> **BARROW** (calm): I was hoping you would say that!

*(pause 1.5 s)*

*Three old drones circle a fuel pod. The arrow points at the pod, and the pod pulses orange.*

> **BARROW** (calm): You could shoot them one by one... or you could shoot the glowing orange thing that goes BOOM.

*(3 s after the last drone)*

*An old turret. Flying close to it claims it, and it shoots the next three drones.*

> **BARROW** (calm): That turret is older than me. Say hello and it might like you.

*(3 s after the last drone)*

*A live wire between two pylons. First one drone flies into it by itself and bursts, as an example.*

> **BARROW** (calm): Don't fly into the sparkly part. That part is for them.

*Two more drones follow the player. Leading them through the wire destroys them.*

*(pause 3 s)*

## 2.7 Barrow's simulation
*This is the heart of the mission: the player has to prove a point. Barrow's machines look like nothing the player
has met. Barrow built them from the wrecks of raiders' ships, so they fly and fight like the real Wreckers, who come
later in the story.*

> **SHIP** (alert): Enemy mob inbound.

*(pause 1.5 s)*

> **{PILOT}** (shocked): Uhhh, Barrow? These do not look friendly to me.

*One of them opens fire, hard. The Falcon dodges by herself, once, in slow motion.*

> **BARROW** (calm): And they are not. Have fun!

**The first two waves.** *The machines from the dodge are part of the first. The player has full control and can be hit. Pods, turrets and
wires stand around, and everything from the practice works.*

*It gets quiet for a moment.*

> **{PILOT}** (calm): You know I could just pay, without you having to send your whiny machines against me, right?
> **BARROW** (calm): Where's the fun in that? Let me simulate a REAL BATTLE!

**Three more waves**, *or four for a player who is really good: 5 or 6 in all. They are tougher and come from
every side, each made for how the player did in the last one, and the last is the biggest. Shortly after the first of them arrives:*

> **BARROW** (laughing): I assembled these on my own, from enemy scraps. You like?

### If the hull falls to 15%
*Barrow calls the machines off: they stop shooting and turn away. The flight slows down as it does at the end of
a wave, and the defeat sting plays.*

> **BARROW** (calm): Well, rush back to base. That bill ain't gonna pay itself.

*The hangar doors close. The numbers of the flight, and **MISSION FAILED**. The buttons are RETRY and HANGAR.
Beside Barrow's portrait: **ONCE MORE**, "The rings and the practice are done. Only the machines are left." Under NEXT TRY:
STARTS WITH: BARROW'S MACHINES, THE BILL: STILL OPEN.*

- *The player steers through this, with the arrow pointing home.*
- *RETRY starts at 2.7 with the first wave, not at the rings or the practice.*
- *The waves keep adapting to the player all the time.*
- *After the third defeat in a row the simulation gets easier, and easier again after each further one.*
- *A win, or closing the game, sets that count back to zero.*

### If the last machine breaks
*Slow motion, and the music fades out. No sting. The mission goes on.*

## 2.8 The light
*The relaxed music of the yard comes back.*

> **{PILOT}** (calm): Well? Call me a beginner again, Barrow, I dare ya.
> **BARROW** (calm): Fly back to base, ya show off...

*The music breaks off. Only the hum of the ship.*

*In the top right corner of the picture, small: a **golden** light. Three short blinks, once, and it is dark again. Nobody
says whose colour that is, and Barrow has missed it.*

> **{PILOT}** (alert): ...Barrow. Did you see that?
> **BARROW** (calm): See what?

*(pause 1.5 s)*

> **{PILOT}** (alert): Three blinks. It's three blinks, Barrow!
> **BARROW** (scoffing): ...{PILOT}, it is an open space, it could be anything.

*Three blinks in the same corner. The player flies there. If they need longer, it blinks again every 6 seconds or so.*

*Nothing is there. Three blinks in the bottom right corner. The player flies there.*

*Nothing again. Three blinks in the top right corner. **Before the player can get there, the comms panel opens.** Whoever
doesn't follow the light gets there too, after 20 seconds at each place.*

> **VOSS** (stern): {PILOT}, come in...

*(pause 1.5 s)*

> **{PILOT}** (alert): Yes, Commander Voss.
> **VOSS** (stern): I need to brief you at the base.
> **BARROW** (laughing): Well, guess you are needed elsewhere, Captain I-am-your-senior.
> **VOSS** (stern): You too, Barrow.

*(pause 1.5 s)*

*Voss never mentions the light. The yellow arrow points home, and the relaxed music comes back. **The player steers the
Falcon back to the base**, about 20 seconds. The picture fades on arrival.*

## 2.9 The bill
*Music: home. The hangar again.*

*Picture: Barrow sits up on the Falcon's wing, legs hanging down, with the bill in one hand and a second bowl of soup
held out to the pilot in the other. Nobody speaks.*

*The bill writes itself: everything the player really hit, then SOUP: FREE, then the total. A line goes through the
total, and by hand: **PAID IN FULL. A DEAL IS A DEAL.** If the player hit nothing: **NOT A SCRATCH. COMPLIMENTARY BOWL
OF SOUP.***

## 2.10 Last picture
*No music. In the top right corner, small and green: **BARROW'S SHIP MONITOR**, with a slowly blinking dot. The picture has
faint scan lines and pans slowly by itself. The pilot isn't there: only the player sees this.*

*It opens on the window: far away, three golden blinks.*

*Then the hangar, its lights low, everyone gone. The Falcon's lamps answer by themselves in cyan. Once. Twice. Three times.
Black.*

## 2.11 Debrief
*The green console. Title: **ACT I · THREE BLINKS**. The numbers of the flight.* "Paid in full. A deal is a deal."
*300 EXP.*

***NEW FRIEND**, with Barrow's portrait and this profile:*

| | |
|---|---|
| **Name** | ONYX BARROW |
| **Post** | CHIEF MECHANIC. EVERY SHIP OF THE SQUAD GOES THROUGH THESE HANDS. |
| **Ship** | THE HAMMER (HALF OF HER IS IN YOUR WING) |
| **Level** | 42 |
| **Experience** | 1,306 SHIPS REPAIRED. 9 MISSIONS FLOWN. |
| **Known for** | SOUP. LONG BILLS. |

---

# What comes next

*The scenes that moved out of mission 2 are kept word for word in [LATER.md](LATER.md): Voss in the hangar with the beads,
which opens mission 3 as the briefing, and the attack of the real Wreckers with the Crusher.*

---

# Outside the missions

*What Voss says in the hangar menus and in the training range is not part of the story. It is listed in
`src/tutorial/steps.ts` and can be added here if you want to review it as well.*

---

# What is planted, and where it pays off

| Here | Later |
|---|---|
| Three blinks, "Still here." | ACT III: the Titan's core blinks three times before it dies. ACT IV: the player learns who it was. |
| "Lark's was gold", and the light in the yard is golden | The player can work it out alone. Nobody says it. |
| An energy field separated the team, and only the comms are dead | Nobody saw anyone die. One of the four is the Titan of ACT III. |
| Voss calls in the very moment the player reaches the light | Voss knows more. Not suspicious yet, only odd. |
| Voss asks for the artifact first | Voss asks again and again, a little less patient each time |
| Barrow reminds the pilot of Lark | The friendship of ACT II, and what it costs in ACT IV |
| Barrow's machines are built from raiders' wrecks | The real Wreckers, in a later mission |
| The bill | A running joke in every act |

# History

| When | What changed |
|---|---|
| 2026-12-29 | First version of this file, with missions 1 and 2. |
| 2026-12-29 | Mission 1: new lines for Voss and the pilot in 1.2, 1.5 and 1.7, and a new medal text. |
| 2026-12-29 | Mission 2 rebuilt: the new scene with Barrow and the deal, Barrow's simulation with a defeat and a retry, Lark's golden light. Voss is only heard on the comms. The scene with the beads and the attack of the Wreckers moved to [LATER.md](LATER.md). |
| 2026-12-29 | Missions 1 and 2 brought into the game as written (v0.20). New words on the screen after a defeat (2.7). |
| 2026-12-29 | Mission 2 (v0.21): the light blinks small and short in a corner and is followed twice (2.8), the player flies home alone, 5 to 6 waves instead of minutes (2.7), the last picture is only the window and the ship (2.10), no victory sting, playful music with Barrow (2.2). |
