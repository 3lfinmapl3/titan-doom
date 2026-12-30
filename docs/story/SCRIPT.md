# TITAN DOOM: the story script

Everything the story shows and says, in the order the player meets it.

## For your next review

**All three missions are in the game exactly as they stand here (v0.23).** Everything from your playtest of 2026-12-30 is in.
The lines marked in the table below are mine, so look at those first.

Still missing: a defeat sting of its own. A synthesized one plays until there is a track.

**Lines I added or changed.** Everything else is yours, with only typing errors fixed and long lines split in two:

| Where | Line | Why |
|---|---|---|
| 1.9 | Voss: "Welcome back home... {PILOT}." | "See you at the Hangar" is gone, because Voss isn't there |
| 2.2 | Barrow: "I've fixed ships since before you could fly one. The flying part is new." | Veteran mechanic, new pilot |
| 2.2 | Pilot: "...I am still your senior **up there**." | The same reason |
| 2.3 | Pilot: "Each ship had its own colour. Lark's was gold." | Prepares the golden light |
| 2.7 | Barrow: "I assembled these on my own by the way. You like?" | Your line, placed at the start of the third wave |
| 2.8 | Barrow: "...Captain I-am-your-senior." | Fits every player |
| 2.7 | "ONCE MORE. The rings and the practice are done. Only the machines are left." | New: the screen after a defeat needed words |
| 3.1 | The star table, the covered ship, the wall of names, Barrow at the squeaking door | New scenes to explore |
| 3.1 | Voss: "Open the supply lane. Whatever blocks it, remove it." and "Then the flight recorder. In one piece." | The answer to "What was my mission again?" |
| 3.3 | Barrow: "She's just shy." Pilot: "She's on fire." Barrow: "A little. That's how you know she's awake." and "See? Shy." | The banter after the failed start |
| 3.10 | Pilot: "The buckle... it isn't torn." and "Somebody opened it." | The pilot understands it, without a sound |
| 3.10 | Pilot: "We're not leaving her here." | Instead of "...Let's go home.": Barrow tows the cockpit |
| 3.11 | Pilot: "The recorder is Sable's, Commander. She was one of us." Voss: "She was. And she will be remembered." and "The recorder is back. That is what matters today. Well done." | The talk about Sable |
| 3.7 | "ONCE MORE. I welded the door back on. Twice. Let's go." | The screen after a defeat needed words |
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
*laughing* bounces. *thinking* is dim and calm. *respectful* is full and perfectly still. *mockery* swings
slowly from one side to the other. *sighing* swells once and sinks. A *shocked* line also shakes the picture a little.

**Pace of the text:** about 16 letters a second. A comma or a broken-off word takes 0.35 s, a full stop, `!`
or `?` 0.8 s, and every dot of a "..." 0.3 s. A finished line stays for 1.8 s plus 0.03 s per letter.
Then there is half a second of quiet before someone else speaks. In scenes without flying, a tap on
the conversation box finishes a line, and a second tap moves on. Taps anywhere else do nothing, and in flight there is no skimming.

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

*(2.3 s, with running dots and static)*

> **SHIP** (calm): Connected

*The large hologram panel opens at the top.*

> **VOSS** (panicky): ...I think I got a line, (pause 0.2 s) I am connected to someone on the team!
> **VOSS** (alert): This is Commander Voss on the line, pl-

*(Hologram glitches for 1s)*

*(pause 1.5 s)*

> **VOSS** (alert): Please come in, I repeat please come in.
> **{PILOT}** (alert): Falcon reporting on the line, Commander!
> **VOSS** (alert): Falcon...? Good gracious....

*(pause 1s)*

> **VOSS** (stern): Please confirm your identity, Falcon....

*The player types a name. This happens only the first time.*

> **{PILOT}** (calm): Commander Voss... it's me, {PILOT}...
> **VOSS** (alert): {PILOT}, what's your status?

*The panel closes.*

## 1.3 The mine
*The autopilot flies straight into a mine. Nobody can avoid it. The hull drops to 20%.*

*(1.5 s of silence)*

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

*About 11 minutes: 2.5 in the hangar, 8 flying, 0.5 back home. A retry after a defeat adds about 0.5.*

## 2.1 The hangar
*On the dark screen, in the same letters as before mission 1: **ACT - I : Three Blinks**.*

*Black. Hammering, welding and drilling in the background. The pilot's visor flickers on, and the hangar appears
through it. Tilting the phone looks around. Very quiet music.*

*The battered Falcon stands on her pad, and the damage shows: torn plates, burn marks, a gash in the wing. Four things
glow, but only one at a time: first the pads, then the window, then the cup, and last the ship. Tapping one walks up to it, and
the next one starts to glow afterwards. So nobody can miss a scene by going to the ship too early.*

**The empty pads** *(four pads with dark lamps, one for each of the team)*

> **{PILOT}** (grief): ...

*(pause 1.5 s)*

> **{PILOT}** (grief): Had they made it back with me, these pads would have been occupied today.
> **{PILOT}** (grief): Someone still sweeps them... (pause 1s) good to see that they still get their due homages.

**The window** *(alive: stars and the station's ring, a few ships passing, now and then a shooting star)*

> **{PILOT}** (calm): The usual view again. (pause 2 s) Or maybe I am expecting to see a familiar sign?

**A drinking cup on a crate** *(a bird is scratched into it)*

> **{PILOT}** (grief): Sad to know how Lark did not even get to finish his last cup of coffee.

*(pause 1 s)*

> **{PILOT}** (grief): I should probably not touch this...

## 2.2 Barrow
*Music: the playful one from the yard (`a1_yard`), from the moment the player walks up to the ship until her lamps blink in 2.3.
There the quiet music of the hangar returns.*

**The Falcon.** *Picture: two big boots stick out from under her, and sparks fly. A steaming bowl of soup stands
beside them. The soup is in every picture of this scene, except when Barrow stands up.*

> **{PILOT}** (shocked): ... (pause 0.5 s) WHAT THE-
> **BARROW** (calm): Don't touch that. (pause 0.5 s) Or that. (pause 0.5 s) Definitely not that.
> **{PILOT}** (calm): What are you even doing? (pause 0.5 s) ...That's my ship... SIR.
> **BARROW** (calm): That WAS your ship. Right now it's a very expensive puzzle. Which is now...

*Picture: Barrow has slid out from below and sits upright, a drill in one hand. No bill yet.*

> **BARROW** (calm): FIXED...

*A loud thud. A metal part has fallen off the ship.*

*(pause 1 s)*

> **BARROW** (calm): ... "Almost" fixed, I mean.
> **{PILOT}** (calm): I am sorry, who even are you- (pause 1 s) Wait- I know you. You were there at the training camp.
> **{PILOT}** (calm): I remember your name... Arr- Arrow? Bone Marrow?

*Picture: Barrow stands, head hanging in a funny, disappointed way. The fallen part lies on the floor.*

*(pause 0.3 s)*

> **BARROW** (disappointed): It's Barrow... Onyx Barrow. Nice to meet you too, {PILOT}.

*Picture: Barrow stands upright again, at ease. The disappointed look belongs to that one line only.*

> **{PILOT}** (calm): Barrow... a part-time joker and you also fix ships, I see.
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
> **{PILOT}** (shocked): And also... (pause 0.2 s) IS THAT SOUP!!!

*(pause 1s)*

> **BARROW** (scoffing): Huh, oh yeah the soup is free. Eat. You need it more, at least for someone who flies like that.
> **{PILOT}** (offended): Okay, that's it... I am reporting you to Voss. What's your Base ID...
> **BARROW** (calm): Dude, chill, will you... alright, here is the deal.
> **BARROW** (calm): Fly this Falcon around the testing yard and bring her back without a scratch.
> **BARROW** (calm): Do that, and the fixes are on the house.
> **{PILOT}** (calm): Oh, you are on, Bone Marrow.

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

*(pause 1 s)*

> **{PILOT}** (grief): "Still here." A sort of a distress signal... originally.
> **{PILOT}** (grief): Lark wired it so that we could never tell when it would blink. It was an internal joke we had.

*(pause 1 s)*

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

> **BARROW** (disappointed): +2000...

*After the last ring the yellow arrow points on at once, in a new direction each time. The player follows it through drifting
debris while Barrow talks, and the next practice begins where the arrow leads. Whoever gets there early is simply led a little
further, until Barrow has finished. It is the same after every trick and between the waves: there is always somewhere to go.*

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

*(pause 1 s)*

*Three old drones circle a fuel pod. The arrow points at the pod, and the pod pulses orange. A hint on the screen, beside the FIRE
button: **LET GO, THEN TAP**. The first shot after letting go flies straight at the pod in range, which wears thin aiming
brackets. All the others go for the enemies, the nearest one first.*

> **BARROW** (calm): You could shoot them one by one... or you could shoot the glowing orange thing that goes BOOM.

*(2 s after the last drone)*

*An old turret. Flying close to it claims it, and it shoots the next three drones.*

> **BARROW** (calm): That turret is older than me. Say hello and it might like you.

*(2 s after the last drone)*

*A live wire between two pylons. First one drone flies into it by itself and bursts, as an example.*

> **BARROW** (calm): Don't fly into the sparkly part. That part is for them.

*Two more drones follow the player. Leading them through the wire destroys them.*

*(pause 1.7 s)*

## 2.7 Barrow's simulation
*This is the heart of the mission: the player has to prove a point. Barrow's machines look like nothing the player
has met. Barrow built them from the wrecks of raiders' ships, so they fly and fight like the real Wreckers, who come
later in the story.*

> **SHIP** (alert): Enemy mob inbound.

*(pause 1.3 s)*

> **{PILOT}** (shocked): Uhhh, Barrow? These do not look friendly to me.

*One of them opens fire, hard. The Falcon dodges by herself, once, in slow motion.*

> **BARROW** (mockery): And they are not. Have fun!

**The first two waves.** *The machines from the dodge are part of the first. The player has full control and can be hit. Pods, turrets and
wires stand around, and everything from the practice works.*

*It gets quiet for a moment.*

> **{PILOT}** (mockery): I thought you said have fun... I am bored, Marrow.
> **BARROW** (mockery): Sure, 'KID', let me give you a REAL BATTLE!

**Three more waves**, *or four for a player who is really good: 5 or 6 in all. They are tougher and come from
every side, each made for how the player did in the last one. There are more machines in every wave, about 6, 8, 10, 12 and 14,
and they come in groups from different sides. A clean win always makes the next wave harder. Shortly after the first of them arrives:*

> **BARROW** (mockery): I assembled these on my own by the way. You like?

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

*(pause 1.1 s)*

> **{PILOT}** (alert): Three blinks. It's three blinks, Barrow!
> **BARROW** (scoffing): ...{PILOT}, it is an open space, it could be anything.

*Three blinks in the same corner. The player flies there. If they need longer, it blinks again every 6 seconds or so.*

*Nothing is there. Three blinks in the bottom right corner. The player flies there.*

*Nothing again. Three blinks in the top right corner. **Before the player can get there, the comms panel opens.** Whoever
doesn't follow the light gets there too, after 20 seconds at each place.*

> **VOSS** (stern): {PILOT}, come in...

*(pause 1.1 s)*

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
*The soup and the paid bill. Then the picture fades to black. No music.*

*(2 s of black)*

*The screen glitches, hard, and without any warning it is a monitor. In the top right corner, small and green: **BARROW'S SHIP MONITOR**,
with a slowly blinking dot. Faint scan lines. The pilot isn't there: only the player sees this. The window: far away, three
golden blinks.*

*It glitches again. Black. At once the hangar comes up out of the dark, its lights low, everyone gone. The Falcon's lamps answer by
themselves in cyan. Once. Twice. Three times. On the third one it cuts to black.*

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

# Mission 3: Violet

*About 20 minutes: 6 on the station (less for someone who taps through the text), 12 flying, 2 back home. Looking at everything on the station adds about 2. A retry after a
defeat begins at the last part that was reached: the first battle, the waves after the talk about the Maker, or the Crusher.*

**What this mission is for:** the first real flight with a friend. The player learns who lives on the station and why it
is worth defending, meets the Wreckers, and leads for the first time without anybody calling it that.

### Decided

- The Wreckers are Barrow's own runaways, and the pilot covers for him in front of Voss.
- Pip Marlow made the translator. Nobody says the name yet; Marlow comes for the soup in mission 4 or 5.
- The station is called **The Base**. It is the only one its people have, and that is the joke. About four thousand live there, and
  there are little ones among them.
- The player leads. There is one yellow arrow, and it always points the same way: onwards.
- All the small Wreckers are destroyed. Only the Crusher gets away, once it is full. Nobody carries the lamp off: it stays in
  the cockpit of her ship, and Barrow tows that home.
- What the pilot understands at the buckle, the pilot keeps to themself.
- Dace is green and Corin is white. The star table, the covered ship and the wall of names all stay.

## 3.1 The Commander's deck
*On the dark screen, in the same letters as before: **ACT - I : VIOLET**.*

*A high, dark hall above the hangar. Quiet hum, no music. The whole back wall is a window. In front of it stands Commander Voss, turned
away, looking out, in full armour and cape, taller than everything around. Barrow kneels at the door beside his tool box, working on something.*

**How it works.** *Tilting the phone looks around, as in 2.1, but nothing glows by itself. **The visor searches:** whatever the player looks at gets
thin brackets, and its name writes itself beside it. A tap walks up to it. When its scene is over, the player stays there and can
look around for as long as they like. An arrow in the corner, **BACK**, returns to the whole deck. Everything can be visited in any
order and as often as the player wants. A scene that was seen before can be skipped. What was visited keeps a small tick, and
what moves the story on has brighter brackets: first Voss, and after the briefing Barrow.*

*The beads on Voss's chest cannot be seen until the player talks to him. Nobody looks at them and nobody mentions them. That is for
players who notice.*

### The star table
*A round table with a hologram of the sky around The Base. A few lights are lit. Most are dark. Tapping it walks up to it, and
tilting the phone turns the sky.*

> **{PILOT}** (thinking): Every light is a world that still answers.

*(pause 1 s. One of the lights goes out.)*

> **{PILOT}** (grief): ...One less.

### The covered ship
*A ship as large as three Falcons stands in the dark, under a heavy grey cloth. Only the tip of the nose shows. Over
everything lies fine white stardust: a thin, pale shimmer that glints as the player looks around, not a layer like snow.*

> **{PILOT}** (thinking): The Commander's own ship. I have never seen her fly.

*(pause 1 s)*

> **{PILOT}** (thinking): By the look of her, nobody has. Not for a long while.

### The wall of names
*Rows of small metal plates, each with a name and a little lamp. The lamps are dark. The last four plates are still bright:
**LARK** with a golden lamp, **SABLE** violet, **DACE** green, **CORIN** white.*

> **{PILOT}** (grief): Lark. Sable. Dace. Corin...

*(pause 1.5 s)*

> **{PILOT}** (grief): Lark would have asked for a bigger one.

### Barrow, before the briefing
*Barrow kneels at the door of the deck with a screwdriver. The door squeaks.*

> **{PILOT}** (confused): What are you doing up here?
> **BARROW** (calm): The Commander's door squeaks. Nobody else had the guts to tell him.
> **{PILOT}** (calm): And now?
> **BARROW** (sighing): Now I am the one fixing it.

*If the player comes again before the briefing:*

> **BARROW** (calm): Go on, talk to him. He doesn't bite. I think.

### Commander Voss: the briefing
*The player walks up to him. He still looks out of the window.*

> **{PILOT}** (respectful): Cadet {PILOT}, at your service, Commander.

*Voss turns around. Picture: seen from slightly below, close. The height, the beads, the chest armour, the helmet: everything about him is
intimidating.*

> **VOSS** (stern): At ease, Cadet.
> **{PILOT}** (thinking): Man, has he always been this intimidating?
> **VOSS** (stern): I am glad you made it safe to The Base, Cadet.
> **VOSS** (grief): You always were a top strategist for our... ex-team.
> **{PILOT}** (respectful): Thank you, Commander!
> **VOSS** (stern): Let's not waste any time and get into the briefing, Cadet. Barrow... you too.

*The picture fades out, without a sound, and in again. Barrow stands with them now.*

*Green beams of light shoot up between Voss and the player, and a map stands on them, without any frame: The Base, a long thin line of lights leading away from it, and a dark gap in the line.*

> **VOSS** (stern): Our supply lane has gone quiet. Three haulers turned back. A fourth had to be towed.
> **BARROW** (calm): Raiders, Commander?
> **VOSS** (stern): Machines. They strip whatever drifts. Lately, they also strip what does not.

*(pause 1 s. Barrow's light shimmers.)*

> **BARROW** (defensive): Machines. Huh. What... kind of machines?
> **VOSS** (stern): The welded kind.
> **BARROW** (calm): ...Huh.

> **VOSS** (stern): Everything The Base eats, drinks and burns comes through that lane. I want it open.
> **VOSS** (stern): There is a second matter. A ship of the raid team has drifted into that sector.

*(pause 1.5 s)*

> **{PILOT}** (alert): Whose ship?
> **VOSS** (calm): Unknown. Its flight recorder still transmits, but the signal is too damaged to tell.
> **VOSS** (stern): In the wrong hands, that recorder can prove to be a threat to us.
> **VOSS** (stern): Bring that recorder back before it is taken apart.

*One straight after the other:*

> **{PILOT}** (respectful): Yes, Commander.
> **BARROW** (respectful): Yes, Commander.

*(pause 1 s)*

> **VOSS** (stern): Barrow will follow your heading, {PILOT}. Dismissed.

*Nobody switches the map off: the whole scene fades out while it is still on. Then the player is back on the deck. Voss looks out of the window again, and Barrow waits at the door.*

### Commander Voss, after the briefing
*Voss turns around. No talk starts. Three things to say stand beside him as a list. Each can be picked as often as the player likes.*

**"What was my mission again?"** *(no hologram)*

> **VOSS** (stern): Open the supply lane. Whatever blocks it, remove it.
> **VOSS** (stern): Then the flight recorder. In one piece.

**"About the team."**

> **VOSS** (grief): Their fall was indeed a great loss for The Base. The civilians are still processing the news.
> **{PILOT}** (grief): I- I am sorry I could not save them.
> **VOSS** (stern): The blame was never yours to bear, Cadet.
> **VOSS** (stern): We still need to protect The Base that they once fought for.

**"Chit-chat."**

> **VOSS** (stern): Now is no time for that!

### Barrow, after the briefing
*This moves the story on.*

> **BARROW** (confused): Did the Commander just put you in cha-
> **{PILOT}** (calm): He said "heading".
> **BARROW** (scoffing): Uh-huh.
> **BARROW** (calm): Meet me at the pads. I need a moment to get the Hammer ready. And no laughing.

*(The scene fades out into the dark.)*

## 3.2 The people behind the glass
*Music: the warm one from the way home, very quiet. The long gallery that leads to the pads. One side is glass, and behind
it lies the inside of The Base: decks above decks, thousands of small lit windows, tiny ferries moving between them.*

*It works like the Commander's deck: the visor puts brackets around things, and BACK returns to the gallery. But here one thing
comes after the other: first the windows, then the Watch, then the little ones at the door. Only the next one glows.*

**The lit windows**

> **{PILOT}** (thinking): About four thousand of us in here. More, every time a hauler brings in somebody new.
> **{PILOT}** (thinking): Everyone behind those windows had a world once. Then a mothership found it.

*(pause 2 s)*

> **{PILOT}** (thinking): Nobody knows who built this place. The first ones found it empty, with the lights on.
> **{PILOT}** (thinking): They called it The Base. (pause 1 s) Not very creative. But it is the only one we have.

**The two guards** *(grey suits, tall shields, one on each side of a gate marked **THE WATCH**. Their lights sit inside the visor)*

> **WATCH** (stern): Falcon. Good to see you back on your feet.
> **{PILOT}** (calm): Good to see the gate still standing.
> **WATCH** (calm): It stands. Six patrol ships, two shifts and a lot of bad coffee.
> **WATCH** (laughing): We hold the door, Falcon. You lot just make sure that nothing big ever reaches it.

**The door to the pads** *(three little ones stand at the glass in suits a size too big. One has drawn a ship on the window, with a
cyan chalk.)*

> **LITTLE ONE** (calm): Is that one yours? The one with the blue lights?
> **{PILOT}** (calm): That's her. The Falcon.
> **LITTLE ONE** (calm): She came home all broken. Did it hurt?

*(pause 1.3 s)*

> **{PILOT}** (calm): ...A little. She is better now.
> **LITTLE ONE** (alert): Well... where are the other heroes?

*(pause 2 s)*

> **{PILOT}** (grief): Out there. Watching over us, kiddo.

*The door opens. The little one's glove stays on the glass.*

## 3.3 The Hammer
*Music: the playful one from the yard. The pads. The Falcon stands there, repaired. Next to her stands the Hammer.*

*Picture: the Hammer is barely a ship. Plates in five different colours, welded on crooked. One engine is far bigger
than the other. Cables hang out. Several parts clearly come from the machines the player shot down in mission 2: a
Ripper's jaw as a bumper, a Hookjaw's plate as the door. Barrow stands beside her, very proud. He changes his pose with the talk: arms
crossed, pointing, shrugging, laughing.*

*(pause 1.5 s)*

> **BARROW** (offended): I said no laughing.
> **{PILOT}** (calm): I didn't say anything.
> **BARROW** (offended): Your visor did.
> **{PILOT}** (confused): Is she... finished?
> **BARROW** (calm): "Finished" is such a strong word.

*A small box on the dashboard beeps. Strange letters run across it.*

> **{PILOT}** (calm): And what is that box?
> **BARROW** (calm): Translator. It turns most alien transmissions into words that we can read.
> **BARROW** (calm): Works the other way round as well. We talk, they get it in their own gibberish.
> **{PILOT}** (alert): You built that?
> **BARROW** (scoffing): Me? I hit things until they work. No, this is from one of ours. A real wizard with software.
> **BARROW** (calm): Never been tested, though. So if I insult somebody's mother, blame the box.

*A big button: **START ENGINES**. The Falcon starts at once. The Hammer coughs, bangs and goes dark. Small flames come out of her big engine.*

> **BARROW** (defensive): She's just shy.
> **{PILOT}** (confused): She's on fire.
> **BARROW** (calm): A little. That's how you know she's awake.

*He kicks her. She starts, and the fire goes out.*

> **BARROW** (laughing): See? Shy.

## 3.4 The supply lane
*Seen straight from above, over the runway of The Base. Both ships stand side by side. The engines build up, the lamps of the runway run
ahead of them, and both shoot off together, as dramatic as the big LAUNCH in the menu. The Hammer is a moment late. The deck falls away, and without a
cut the flight goes on by itself. The Hammer has a green glow of her own. She flies beside the player, leaning a little to one side and trailing smoke.
Haulers wait in a long line beside The Base, with their lamps on.*

> **HAULER** (calm): Falcon, Hammer, this is the hauler Patient Mule. We have got water for a thousand on board.
> **HAULER** (calm): And nowhere to go with it. That lane is all yours.
> **{PILOT}** (calm): We'll do our best, Patient Mule.

*Only now the player has the controls, and the yellow arrow shows the way: one arrow, always onwards. The haulers fall behind. Drifting rocks,
then the first wreckage.*

> **BARROW** (calm): So, which way, boss?
> **{PILOT}** (offended): Don't call me that. You've been here far longer than me.
> **BARROW** (calm): In the workshop. Up here I am the new one. You told me so yourself. Hollering.

> **{PILOT}** (calm): Through the wreckage. Slow and quiet.
> **BARROW** (calm): Right behind you.

*About 30 seconds through the dense wreckage, still along the one arrow.*

## 3.5 The wizard's box
*The music fades to a low hum. Ahead, Wreckers crawl over a broken hauler, sawing and welding. They haven't noticed anyone.
Both ships stop at a distance, and stay there: the player has no controls until the violet light blinks.*

***How they look:** the same six kinds as Barrow's machines, but wilder. Barrow's were clean and all alike. These have extra
plates bolted on, mismatched arms, scratched war paint, and trophies hanging from cables: lamps, nameplates, a
hauler's horn. No two are quite the same. Their lights are a sickly yellow-green, and Barrow's were orange.*

> **BARROW** (calm): *(whispering)* Are we being quiet?
> **{PILOT}** (calm): Barrow, this is space. They can't hear you.
> **BARROW** (calm): *(whispering)* You don't know that.

*The box beeps. A new panel opens, scratched and yellow-green. **The text appears in unreadable signs first, one after the other,
with a grinding metal sound. A moment behind, each sign flickers and turns into an English letter.** All messages of the
Wreckers appear like this, always in capitals.*

> **WRECKER** (alert): MINE.
> **WRECKER** (offended): NO. MINE.
> **WRECKER** (alert): YOU HAVE ARM ALREADY.
> **WRECKER** (offended): TWO ARM BETTER.

*(pause 0.9 s)*

> **{PILOT}** (confused): ...Are they fighting over scrap?
> **BARROW** (laughing): It works! It actually works! Oh, you beautiful, beautiful wizard. Thank you!
> **BARROW** (calm): Remind me to bring them soup when we get back. The big bowl.

## 3.6 Violet
*The hum stops. Far away between the wrecks: a **violet** light. Three short blinks.*

> **BARROW** (alert): Three blinks! I saw it! I saw it this time!
> **{PILOT}** (alert): Violet... That's not Lark. That's Sable!

*The player has the controls again and flies there. It blinks again on the way, brighter each time. The music begins to rise, full of hope.*

> **{PILOT}** (panicky): Sable! Sable, come in! It's me, it's {PILOT}!

*(pause 2 s. Only static.)*

> **{PILOT}** (alert): Hold on, we are coming to you!

*The light is close now. It turns around. **It is a lamp, hung on the front of a big Wrecker like a jewel. The whole
machine wears Sable's ship: the wing as a shield, the nose as a shoulder plate.** The music breaks off.*

*(pause 2 s)*

> **WRECKER** (calm): PRETTY LIGHT. MINE.

*(pause 2 s)*

> **{PILOT}** (grief): That is Sable's wing...

*(pause 1.5 s)*

> **{PILOT}** (stern): That does not belong to you.

*The pilot's line goes out through the box: letter by letter, English turns into the unreadable signs.*

> **WRECKER** (scoffing): IT DRIFTED. WE FOUND. FINDERS KEEPERS.

*More yellow-green lights come on all around. One, then ten.*

> **BARROW** (stern): ...What do we do, Cadet?

*(pause 1 s)*

*The pilot's line goes out through the box again, this time in their own way of talking: in capitals.*

> **{PILOT}** (stern): WE... (pause 0.6 s) RE-FIND.

## 3.7 Maker
*Music: alone, from the first shot. Weapons on.*

**Barrow as a wingman.** *Two buttons appear, with a pulsing ring the first time: **WITH ME** (the Hammer stays close and covers the
player) and **ON THEM** (the Hammer charges in, weaving from one to the next). Barrow answers every order. If the Hammer takes too much damage she
stalls for a few seconds, then starts again with a bang. Barrow can't be lost.*

> **BARROW** (alert): *(the first WITH ME)* Right beside you!
> **BARROW** (laughing): *(the first ON THEM)* HAMMER TIME! ...I've waited so long to say that.
> **BARROW** (panicky): *(when she stalls)* She's fine! She's just... thinking!

**The first battle.** *About 3 minutes, and hard. Three groups, each larger than the one before, and all of them fly in from outside the
picture. After the last one breaks the music drops to a low beat, and more machines come in slowly from every side. They don't shoot.
Barrow comes to the player's side, whatever the last order was.*

> **WRECKER** (confused): WAIT. BIG ROUND ONE. WE KNOW.

*(pause 1.5 s)*

> **WRECKER** (shocked): MAKER?

*(pause 2 s)*

> **{PILOT}** (confused): Barrow... why is it calling you "Maker"?
> **BARROW** (defensive): Could be a very common name out here.
> **WRECKER** (laughing): MAKER! MAKER!
> **{PILOT}** (stern): Barrow.
> **BARROW** (disappointed): ...Okay. Those practice machines you fought? They were not my first ones.
> **{PILOT}** (stern): Barrow...
> **BARROW** (grief): Then one of them got out of the yard.
> **{PILOT}** (stern): One?
> **BARROW** (grief): ...Eleven.

*The camera moves out. More and more of them fly in, slowly, and hang around both ships, scattered. It takes its time. There are far more
than eleven.*

> **{PILOT}** (shocked): THAT is not eleven!
> **BARROW** (defensive): Yeah they can repair each other! Kinda proud of that part.
> **{PILOT}** (disappointed): Give me one reason I should not join their team right now.
> **BARROW** (sighing): Uhhhh... this goes on my bill?

**Two more waves.** *All six kinds, each wave made for how the player did in the last one.
Pods, turrets and live wires drift around, and everything from Barrow's yard works on them. The last to fall is the one that
wears Sable's ship. It breaks apart, and what is left of her drifts free.*

### If the hull falls to 15%
*Barrow throws the Hammer in between, and thick smoke pours out of her. The Wreckers lose sight of both.*

> **BARROW** (stern): That's enough! Get behind me, Cadet. We're going home.

*The player steers home, with the arrow. The hangar doors close: **MISSION FAILED**, RETRY and HANGAR. Beside Barrow's
portrait: **ONCE MORE**, "I welded the door back on. Twice. Let's go." RETRY starts at the last part that was reached:
the first battle, the waves after the talk about the Maker, or the Crusher. The screen says which. After the third defeat in a row it gets easier, as in mission 2.*

## 3.8 The tow cable
*Quiet. A piece of Sable's tail drifts between the wrecks, as big as the Falcon.*

> **BARROW** (alert): There! The recorder is still inside the tail. I'm sending you my tow cable. Hook it up!

*An arrow points at the tail. Flying close to it hooks the cable on. It hangs behind the Falcon now and swings
in every turn. The way home begins, and it isn't empty: single Wreckers come to take the piece back.*

*The first time the player swings it into a Wrecker, which bursts, with a short, dull crunch:*

> **BARROW** (shocked): Did you just hit it with the thing we came here to SAVE?
> **{PILOT}** (calm): Flight recorders are armoured.

*(pause 1.5 s)*

> **BARROW** (alert): ...Do it again!

*If nobody tries it for 6 seconds, a Wrecker flies into it by itself.*

*The attackers are destroyed to the last one.*

## 3.9 The big one
*The wreckage ahead moves. Something huge pushes through it, and everything loose begins to drift towards it.*

> **BARROW** (shocked): OKAY... I did NOT build that one!

***The Crusher.** Its jaws open and pull in everything, also the piece on the cable, and the Falcon with it. Its
shell shrugs off bullets. It hurts, it can defeat the player, and between two bites it spits scrap. Now and then it calls two small ones.*

> **BARROW** (alert): It eats anything, Cadet! So feed it something bad!

*Fuel pods drift around. The player shoots or lures them into the open jaws: five of them, and it gets angrier with each. The Hammer patches nobody up here. For the last one time slows down, and an
arrow shows the swing: the tail on the cable knocks the pod straight into its mouth. A dull thump from inside. The jaws fall open, smoke
comes out, and it spits out everything it ever swallowed.*

> **WRECKER** (disappointed): ...BIG ONE FULL.

*It turns and wobbles away into the dark, trailing smoke. Nobody chases it.*

## 3.10 The seat
*The music stops. No enemies, no arrow. For a moment the player just drifts among everything the Crusher has spat out.*

*The picture goes black, like a slow blink. **When it comes back, the player is inside the Falcon and looks out through the pilot's own visor.**
The rim of the helmet and the hum of the ship, nothing else. Nobody breathes. Tilting the phone looks around.*

*A broken ship drifts in from the right, slowly, very close. **Her violet lamp is still in the cockpit. It blinks three times on the way across.**
The light falls on the rim of the visor.*

***A sudden zoom,** hard and fast, onto the cockpit. The canopy stands open. **The seat is empty.***

*(2.4 s)*

***A second sudden zoom,** onto the buckle of the harness. One small metal click. Silence.*

> **{PILOT}** (thinking): The buckle... (pause 0.8 s) it isn't torn.

*(A long pause. It sinks in.)*

> **{PILOT}** (thinking): Somebody opened it.

*The view lets go slowly. The ship drifts on, out of sight. Dark.*

*From above again, as before. The two ships side by side, not moving. The front of Sable's ship hangs on the Hammer's cable, with the lamp in it.*

> **BARROW** (calm): ...Cadet?

*(pause 2 s)*

> **{PILOT}** (stern): We're not leaving her here.

*The pilot tells nobody about the buckle.*

## 3.11 Home
*Music: home. **The player steers back**, with the tail on the cable, and the Hammer alongside with the cockpit on hers. About 30 seconds: longer than the talk. The Base stays
where it is. The haulers come the other way in a long line, blinking their lamps in greeting.*

> **HAULER** (laughing): Falcon, Hammer! The Patient Mule is moving! Drinks are on us. It's water. We have a LOT of water.
> **BARROW** (calm): You gave all the orders out there, you know.
> **{PILOT}** (defensive): I didn't.

*Near The Base both ships fly on by themselves, while the picture slowly fades (4 s). The deck of the Commander fades in. No music.*

*Picture: Voss, Barrow and between them the recorder, a small scorched box.*

> **{PILOT}** (calm): The lane is open, Commander.
> **VOSS** (calm): Good.

*Voss picks up the recorder. With both hands, very carefully.*

*(pause 1 s)*

> **{PILOT}** (grief): The recorder is Sable's, Commander. She was one of us.

*(pause 1.6 s)*

> **VOSS** (grief): She was. And she will be remembered.

*(pause 1.4 s)*

> **VOSS** (stern): The recorder is back. That is what matters today. Well done.
> **VOSS** (stern): And these machines. Do we know where they came from?

*(pause 2 s. Barrow's light flickers. The pilot looks at Barrow.)*

> **{PILOT}** (calm): ...No, Commander.

*(pause 1.5 s)*

> **VOSS** (stern): Very well. Dismissed.

*A slow fade to black.*

## 3.12 Last picture
*Both of them are in the hangar, and the screen is dark. Only Barrow's voice:*

> **BARROW** (calm): Are you sure about this?

*The quiet music of the hangar begins, and the hangar fades in slowly (3.2 s), in full light. **All that is left of Sable's ship lies on her
pad:** the cockpit, the wing and the tail.*

*(pause 1.8 s)*

> **{PILOT}** (calm): Yes...

*(pause 1.4 s. A slow fade to black.)*

*The glass of the gallery fades in, with The Base behind it. The little ones have drawn a second ship beside the Falcon: crooked, with one
engine far too big. Under the two ships stands in chalk: **FALCON** and **HAMMER**. A slow fade.*

*The pad fades in again, the lights low. It takes its time. The music stops.*

*As it gets darker, the violet lamp in the cockpit blinks once.*

*(pause 2.3 s)*

*Darker still, it blinks once more. Then complete darkness.*

## 3.13 Debrief
*The green console. Title: **ACT I · VIOLET**. The numbers of the flight.* "The lane is open. Four thousand say thank you."
*300 EXP.*

***NEW ENTRY**, with a picture of a Wrecker:*

| | |
|---|---|
| **Name** | THE WRECKERS |
| **Origin** | UNKNOWN (ASK BARROW. BETTER DON'T.) |
| **Number** | ELEVEN. OFFICIALLY. |
| **Law** | FINDERS KEEPERS |
| **Known for** | "TWO ARM BETTER." |

---

# What comes next

*After mission 3, as ideas only. Mission 4: Zephyr Rook tests the player in a chase and a duel. Mission 5: the finale of ACT I, with
everybody flying together. Barrow's Hammer unlocks at its end. The unused scene with the beads is kept in [LATER.md](LATER.md).*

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
| Barrow's machines | Mission 3, where the Wreckers turn out to be an earlier batch that ran away |
| The beads on Voss's chest | Never explained for now. An Easter egg for players who notice. |
| The undone harness in Sable's ship | One of the team may have got out. Together with Lark's light it keeps the Titan of ACT III a secret. |
| Voss takes the recorder very carefully | It looks like respect. ACT IV: it could lead to the Alien Tech. |
| The people behind the glass | What the player protects in ACT III and loses in ACT IV |
| The covered ship that nobody has flown for so long | Voss is the last one the player fights in ACT IV |
| The wall of names shows every colour | The player can know whose violet light it is before the pilot says it |
| The bill | A running joke in every act |

# History

| When | What changed |
|---|---|
| 2026-12-29 | First version of this file, with missions 1 and 2. |
| 2026-12-29 | Mission 1: new lines for Voss and the pilot in 1.2, 1.5 and 1.7, and a new medal text. |
| 2026-12-29 | Mission 2 rebuilt: the new scene with Barrow and the deal, Barrow's simulation with a defeat and a retry, Lark's golden light. Voss is only heard on the comms. The scene with the beads and the attack of the Wreckers moved to [LATER.md](LATER.md). |
| 2026-12-29 | Missions 1 and 2 brought into the game as written (v0.20). New words on the screen after a defeat (2.7). |
| 2026-12-29 | Mission 2 (v0.21): the light blinks small and short in a corner and is followed twice (2.8), the player flies home alone, 5 to 6 waves instead of minutes (2.7), the last picture is only the window and the ship (2.10), no victory sting, playful music with Barrow (2.2). |
| 2026-12-29 | Mission 3, Finders Keepers: first draft of all scenes and lines. Not in the game yet. |
| 2026-12-30 | Your edits: shorter pauses and fewer lines in missions 1 and 2, glows one after the other (2.1), a new last picture (2.10), an arrow between the challenges (2.5). Not in the game yet. |
| 2026-12-30 | Mission 3: your lines and answers worked in. New: the Commander's deck to explore (3.1), the name The Base, the start from the runway (3.4), a new way out for the lamp. |
| 2026-12-30 | Mission 3 is now called **Violet**. The lamp comes by itself after the empty seat, which is seen through the pilot's visor (3.10). The Crusher flies away once it is full (3.9). White stardust on the covered ship (3.1). |
| 2026-12-30 | All three missions in the game as written (v0.22). Barrow's last line in 3.10 is cut, so the scene of the empty seat ends quietly. |
| 2026-12-31 | Your playtest of v0.22: changes for v0.23 agreed. |
| 2026-12-31 | Mission 3 (v0.23): everything from the playtest is in the game. The map is a hologram, the gallery goes one thing after the other, Barrow has poses, there is one arrow only, the first battle lasts about 3 minutes, the Crusher is dangerous, the lamp stays in the cockpit, the pilot understands the buckle, and the end begins in the dark hangar. |
