# TITAN DOOM: the story script

Everything the story shows and says, in the order the player meets it. This file and the game
always match.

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
| *(pause 1.5 s)* on its own | Nobody speaks for that long |
| `> **SHIP** (alert): ...` | The Falcon's computer, on the painted comms panel |
| *Italic text* | What is seen and heard |
| `{PILOT}` | The name the player chose |

**Moods:** *calm* is a steady light. *stern* is full and hard. *alert* is a quick shimmer. *grief* burns
down to embers.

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
| **VOSS** | Commander Halcyon Voss. Leads the station. Wears one bead for every pilot lost. |
| **BARROW** | Onyx Barrow. Flies the Hammer, repairs everything, cooks. |
| **Lark, Sable, Dace, Corin** | The player's team in the raid on the Titan. Lost. Never seen. |

---

# ACT I

# Mission 1: The Escape

*About 8 to 9 minutes.*

## 1.1 Film: over the Titan
*26 seconds, in 3D. Can be skipped once it has been seen.*

*Darkness and a low hum. The words **ACT - I : The Escape** appear and melt away.*

*The camera drops out of the dark and skims over the hull of a Titan as big as a city: trenches, towers,
red lamps, guns. The hull ahead starts to tremble. Small bursts run through it, faster and faster.*

*At 11 seconds the hull bursts open. **BOOM.** The music breaks out. Everything goes into slow motion:
the Falcon is thrown out of the fire, tumbling between torn plates. The pilot catches her.*

*Full speed again. The camera falls in behind her for a chase between the towers. Three alien
Stingers follow, guns on the hull fire. Two hunters crash. The Faclon releases Hell Fire Salvo on the last one, completely obliterating it in a dramatic slow-mo and the camera panning throught the explosion of the last stinger as the camera then climbs until it looks straight
down, and that picture is the game itself.*

## 1.2 The call
*Seen from above. The Titan's hull slides away below, and its torn edge passes. The autopilot flies. The
hull is at 50%. Quiet, worried music.*

> **SHIP** (alert): Reconnecting

*(3.6 s, with running dots and static)*

> **SHIP** (calm): Connected

*The large hologram panel opens at the top.*

> **VOSS** (panicky excitement): ...I think I got a line, (Pause 0.5s) I am connected to someone on the team !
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
> **VOSS** (alert): {PILOT}, what's your status ?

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
> **VOSS** (stern): Were you able to procure the artifact, Cadet?

*(pause 1.5 s)*

> **{PILOT}** (grief): Unfortunately, no...

*(pause 1.5 s)*

> **{PILOT}** (calm): Anything from the others in the team, Commander?

*(pause 2.3 s)*

> **VOSS** (grief): I think it is better if you made it to base safely first, Cadet.
> **{PILOT}** (grief): Commander....

> **SHIP** (alert): Enemy mob inbound...

*The music turns into the hunt.*

## 1.6 The first mob
*Two aliens come from behind. The FIRE button appears with an arrow. Then three more. Then a tight pack of
seven appears, and time slows down: hold FIRE to charge, let go, and the burst breaks all of them. Four
more follow, with everything the player has learned.*

*Quiet again. The music calms down.*

## 1.7 Understood
> **VOSS** (stern): Careful, Cadet. There might be more where those came from.
> **{PILOT}** (alert): Commander... about the team. Please....
> **VOSS** (grief): {PILOT}....

*(pause 4.5 s)*

> **{PILOT}** (grief): Understood.

*(pause 2 s)*

> **{PILOT}** (grief): Lark. Sable. Dace. Corin... All of them... gone?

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
"You brought her home." *300 EXP and the Falcon.*

---

# Mission 2: Three Blinks

*About 11 minutes: 4 in the hangar, 6 flying, 1 back home.*

## 2.1 The hangar
*Black. Metal taps on metal. The pilot's visor flickers on, and the hangar appears through it. Tilting the
phone looks around. Very quiet music.*

*The battered Falcon stands on her pad. Four things glow. They can be tapped in any order, and tapping one walks up
to it. The Falcon moves the story on; the other three are optional.*

**The empty pads** *(four pads with dark lamps, one for each of the team)*

> **{PILOT}** (grief): ...
> **{PILOT}** (grief): Someone still sweeps them.

**The window** *(stars, and the station's ring)*

> **{PILOT}** (calm): I keep waiting for the landing. As if I never came down.

**A drinking cup on a crate** *(a bird is scratched into it)*

> **{PILOT}** (grief): Lark's cup. Nobody has the heart to move it.

## 2.2 Barrow
**The Falcon.** *Picture: two big boots stick out from under her, and sparks fly.*

> **BARROW** (calm): Don't touch that. Or that. Definitely not that.
> **{PILOT}** (calm): ...That's my ship.
> **BARROW** (calm): That WAS your ship. Right now it's a very expensive puzzle.

*Paper rustles. Picture: Barrow sits in front of the ship with a very long bill.*

> **BARROW** (calm): Onyx Barrow. I fly the Hammer. Well... I flew the Hammer. Half of her is in your wing now.
> **{PILOT}** (alert): You took your own ship apart for mine?
> **BARROW** (calm): Relax, I'm writing it all down.

*(pause 1.5 s)*

> **{PILOT}** (calm): Is that... soup?
> **BARROW** (calm): The soup is free. Eat. You look like you haven't.

*(pause 1.5 s)*

> **{PILOT}** (grief): ...Thanks, Barrow.

*(pause 1 s)*

## 2.3 The Commander
*The music fades out. Slow, heavy steps on metal, coming closer.*

> **BARROW** (calm): Don't mention it. Really, don't. I have a reputation to ke-

*Barrow breaks off in the middle of the word. A tool is put down.*

*Picture: Commander Voss stands in the hangar in full armour and cape, taller than everything around.
Barrow has stood up beside the ship, straight as a post, fist on the chest. The steps stop.*

*(pause 1.6 s)*

> **BARROW** (stern): Commander.

*The pilot salutes: a fist hits the chest plate.*

> **{PILOT}** (stern): Commander.

*(pause 2.2 s. Nobody moves.)*

> **VOSS** (stern): At ease.

*(pause 1 s)*

> **VOSS** (stern): Cadet. You are grounded until that ship passes a test flight.
> **{PILOT}** (calm): Yes, Commander.
> **VOSS** (stern): And Cadet... you still owe me a report. About the artifact.
> **{PILOT}** (calm): I told you everything I know, Commander.
> **VOSS** (stern): ...Very well.

*(pause 2 s)*

> **{PILOT}** (grief): Are we going to ignore the obvious.... Commander...?

*(pause 1 s)*

> **VOSS** (grief): ....

*(pause 1.5 s)*

> **{PILOT}** (grief): Lark. Sable. Dace. Corin...

*(pause 1.5 s)*

*Picture: close up. Voss's glove touches the row of beads across the chest armour. The last four are new and still
bright. They click softly.*

*(pause 2 s)*

> **VOSS** (grief): They... served us well, Cadet. They will always be on the wall of fame... (pause) and right here.

*(pause 3.5 s. Both lights burn low.)*

> **{PILOT}** (grief): Lark would have hated being a bead.

*(pause 1.2 s)*

> **VOSS** (grief): ...Yes. Loudly.

*(pause 2.5 s)*

*Picture: Voss and Barrow in the hangar again.*

> **VOSS** (stern): Carry on. Both of you.

*The steps walk away and fade. Nobody speaks until they are gone (3 s). The music comes back, very quietly.*

*Picture: Barrow with the bill again.*

> **BARROW** (calm): The Commander never comes down here. Must think a lot of you, kid.

*(pause 1.2 s)*

> **BARROW** (calm): Hm. Come on. Let's see if she still remembers how to fly.

## 2.4 Start engines
*The hangar again. A big button: **START ENGINES**. The player presses it.*

*The engines cough, cough again, catch, and rise. Then the Falcon's lamps blink by themselves. Once. Twice.
Three times.*

> **BARROW** (calm): Huh. I didn't wire that.
> **{PILOT}** (calm): No... Lark did. Every ship in our squad does it. Before every flight.
> **BARROW** (calm): What does it mean?

*(pause 3 s)*

> **{PILOT}** (grief): "Still here."

*(pause 1.5 s)*

> **BARROW** (grief): ...Then I'm not fixing it. Off you go, kid.

## 2.5 Film: the way out
*18 seconds, in 3D. Can be skipped once it has been seen.*

*Seen from the cockpit: the engines build up, the bay shakes, she lets go, and the hangar rushes past into
the light.*

*Outside. The camera is behind the Falcon as she shoots out of the bay, low over the runway lamps. The deck
streaks past. She drops over the station's edge, banks hard, and the station turns away behind her with all its
lights.*

*Ahead: the scrapyard, and in it the hollow wreck of a huge old ship. She dives straight in. Broken ribs fly past
on every side, sparks rain from torn cables, and there is bright starlight at the far end.*

*She bursts out. The camera climbs until it looks straight down, and the player has the controls. No cut.*

## 2.6 The scrapyard
*Music: the yard, relaxed. The player steers and has no weapons yet. Fourteen rings of old hull plates light up,
one after the other. Flying through one chimes. A knock against the wreckage adds a line to the bill in the
corner: WING PAINT 40, BENT ANTENNA 65, MY FEELINGS 10, ONE HINGE 30, THE GOOD BOLT 15, HULL PLATE 80. Being
shot down later adds NEARLY EVERYTHING 900.*

> **BARROW** (calm): Rule one. Every scratch goes on the bill.
> **{PILOT}** (calm): How long is the bill?
> **BARROW** (calm): You don't want to know.

*After the first knock:*

> **BARROW** (grief): I felt that. In my heart. And in my wallet.

*After four rings in a row without a knock:*

> **BARROW** (alert): Okay... okay! Now you're just showing off.

*If the player hits nothing at all:*

> **BARROW** (calm): Not a scratch. I'm almost disappointed.

## 2.7 Target practice
*Weapons on. Three tricks, each pointed out by an arrow and never explained.*

> **BARROW** (calm): I put some old drones out there. They don't shoot. They barely fly. Be nice to them.
> **{PILOT}** (calm): And if I'm not?
> **BARROW** (calm): That's the spirit.

*Three old drones circle a fuel pod.*

> **BARROW** (calm): You could shoot them one by one... or you could shoot the thing that goes BOOM.

*An old turret. Flying close to it claims it, and it shoots the next three drones.*

> **BARROW** (calm): That turret is older than me. Say hello and it might like you.

*A live wire between two pylons. Two drones follow the player into it.*

> **BARROW** (calm): Don't fly into the sparkly part. That part is for them.

## 2.8 The light
> **BARROW** (calm): Not bad, Cadet. Not bad at all. Come home, the soup's getting co-

*The music breaks off in the middle of the word. Only the hum of the ship.*

*Far off, between the wrecks: a small light. Three blinks. Pause. Three blinks.*

*(7 s without a word)*

> **{PILOT}** (alert): ...Barrow. Do you see that?
> **BARROW** (calm): See what?

*The arrow points home. The light is the other way. The player decides where to fly. The light grows brighter but
always stays out of reach.*

*(pause 4 s)*

> **{PILOT}** (alert): Three blinks. It's three blinks, Barrow!
> **BARROW** (grief): ...That's not possible, kid.

*(pause 1.5 s)*

> **VOSS** (stern): Cadet. Turn around.
> **{PILOT}** (alert): Commander, there's a signal, it's one of ours-
> **VOSS** (stern): There is nothing out there. Come home. That is an order.

*(pause 1.5 s)*

> **{PILOT}** (calm): ...How do you know what I'm looking at?

*(pause 4 s. Voss's light burns full and still.)*

> **VOSS** (stern): ...

*The light goes out.*

> **SHIP** (alert): Enemy mob inbound.

## 2.9 The Wreckers
*Music: alone. Raiders in ships welded together from stolen wreckage come for the scrap. No insects here: these are
rusty, lopsided machines with sickly yellow-green lights.*

> **BARROW** (alert): Wreckers! They've come for the scrap. And you're parked in it!
> **{PILOT}** (alert): Can you get out here?
> **BARROW** (alert): In what? You're WEARING my ship!
> **BARROW** (calm): Listen. Everything I just showed you... it works on them too.

*First Rippers with flying saw blades, coming straight through fuel pods. Then squadrons from every side, with
Hookjaws, Slingers, Magpies and Welders among them. Turrets, wires and pods stand ready. This lasts about 1 minute 45.*

*Then the Crusher tears through the wreckage. It pulls everything towards its jaws, and its shell shrugs off
bullets. A fuel pod in its mouth is another matter.*

> **BARROW** (alert): Oh, that's a big one. It eats anything, kid... so feed it the pods. ALL the pods!

*It breaks up in stages, and its pieces take the last Wreckers with it.*

*(5 s of silence)*

> **BARROW** (grief): ...Cadet? Talk to me.

*(pause 1.5 s)*

> **{PILOT}** (calm): ...
> **{PILOT}** (calm): Put it on the bill.
> **BARROW** (alert): Ha... haha... HAHAHA! HAHAHAHAHA!

*The autopilot turns the Falcon towards home. The picture fades.*

## 2.10 The bill
*Music: home. The hangar again.*

*Picture: Barrow sits up on the Falcon's wing, legs hanging down, with the bill in one hand and a second bowl of soup
held out to the pilot in the other.*

*The bill writes itself: everything the player really hit, then SOUP: FREE, then the total. A line goes through the
total, and by hand: **PAID IN FULL. ONE GOOD LAUGH.** If the player hit nothing: NOT A SCRATCH.*

> **BARROW** (calm): You fly like someone who's angry at the sky.
> **{PILOT}** (calm): Is that bad?
> **BARROW** (calm): Not out there.

*(pause 1 s)*

*Voss, on the hologram panel. If the player turned home when ordered:*

> **VOSS** (stern): You came back when I called, Cadet.

*If the player followed the light:*

> **VOSS** (stern): ...You disobeyed a direct order, Cadet.

*Then, either way:*

> **VOSS** (stern): You are cleared to fly. Get some rest.
> **{PILOT}** (alert): Commander. That signal...
> **VOSS** (stern): There was no signal.

*(pause 2.1 s)*

> **BARROW** (grief): ...I saw it too, kid.

## 2.11 Last picture
*No music. The hangar with its lights low. Everyone is gone. The player can look around.*

*Lark's cup, still on its crate. The window: far away, three blinks.*

*The hangar again. The Falcon's lamps answer by themselves. Once. Twice. Three times. Black.*

## 2.12 Debrief
*The green console. Title: **ACT I · THREE BLINKS**. The numbers of the flight. **NEW FRIEND**, with Barrow's portrait.*
"Paid in full. One good laugh." *300 EXP. Crew: Onyx Barrow.*

---

# Outside the missions

*What Voss says in the hangar menus and in the training range is not part of the story. It is listed in
`src/tutorial/steps.ts` and can be added here if you want to review it as well.*

---

# What is planted, and where it pays off

| Here | Later |
|---|---|
| Three blinks, "Still here." | ACT III: the Titan's core blinks three times before it dies. ACT IV: the player learns who it was. |
| The four names, and four new beads | One of them is the Titan of ACT III. Nobody ever mentions finding a body. |
| Voss asks for the artifact first | Voss asks again and again, a little less patient each time |
| Voss knows what the player is looking at | ACT IV |
| "There was no signal." | Voss recognised it and never admits it |
| The bill | A running joke in every act |
| Barrow saw it too | The first ally who doubts, and still follows orders |

# History

| When | What changed |
|---|---|
| 2026-12-29 | First version of this file, with missions 1 and 2. New: the names after "Understood.", Voss in the hangar (2.3), the film on the way out (2.5), the Wreckers and the Crusher (2.9), Barrow on the wing (2.10). Slower text everywhere. |
| 2026-12-29 | Left out because of 2.3: Barrow's "You're the only one who came home, and THAT'S what you get asked?" |
