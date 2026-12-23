/**
 * Specials: eight one-of-a-kind powers per ship type, bought in the Store with
 * Alien Tech. Pure data; sim/specials.ts knows how to perform each step.
 *
 * A special is a short script of steps. `power` is the share of an alien's
 * full hull a step takes, so specials stay strong at every level: 1 kills any
 * small alien. Big aliens take BIG_SHARE of that, bosses BOSS_SHARE with a
 * ceiling per use (they are meant to clear crowds, not skip boss fights).
 */
import type { ShipId } from './ships';

/** Specials a ship can take into battle. */
export const LOADOUT_SIZE = 4;
export const BIG_SHARE = 0.6;
export const BOSS_SHARE = 0.07;
/** Most of a boss's hull one use can take. */
export const BOSS_CAP = 0.12;

/** What a hit does besides damage. Seconds, except `push`. */
export interface Touch {
  emp?: number;
  burn?: number;
  /** Frozen in place. */
  stun?: number;
  push?: number;
}

export type Look = 'bolt' | 'laser' | 'shell';

export type SpecialStep = { /** Seconds after the button press. */ at?: number } & (
  | ({ do: 'blast'; radius: number; power: number; /** Default: the ship. 'crowd' = the thickest group in `reach`. */ where?: 'ship' | 'crowd'; reach?: number } & Touch)
  /** A ring that grows outward and hits everything once. */
  | ({ do: 'wave'; radius: number; speed: number; power: number } & Touch)
  /** Hits from above, one after another, each on a different alien. */
  | ({ do: 'strikes'; look: Look; count: number; every: number; reach: number; radius: number; power: number; /** Leaves big aliens alone. */ smallOnly?: boolean; /** Each hit leaves fire behind for this long. */ fire?: number } & Touch)
  | { do: 'missiles'; count: number; radius: number; power: number }
  /** Piercing shots in every direction. */
  | { do: 'nova'; count: number; power: number; range: number; pierce: number }
  /** Beams from the ship. `spread` between beams and `sweep` over the whole time, in radians; power per second. */
  | ({ do: 'beam'; count: number; spread: number; sweep: number; seconds: number; length: number; width: number; power: number } & Touch)
  /** Pulls aliens in; power per second. */
  | { do: 'well'; radius: number; seconds: number; pull: number; power: number; reach: number }
  /** Burning ground in a ring around the ship (ring 0 = under it); power per second. */
  | { do: 'fire'; count: number; ring: number; radius: number; seconds: number; power: number }
  | { do: 'mines'; count: number; ring: number; radius: number; seconds: number; power: number }
  /** Blades or a field circling the ship; power per second. */
  | ({ do: 'orbit'; blades: number; radius: number; seconds: number; power: number } & Touch)
  /** Charge the way you are flying: nothing can hurt you, everything touched is hit. */
  | ({ do: 'dash'; distance: number; width: number; power: number } & Touch)
  /** Turns aliens on each other. */
  | { do: 'madness'; radius: number; count: number; seconds: number }
  /** What it does to your own ship: shield/jam/slow in seconds, hull as a share of full hull. */
  | { do: 'self'; shield?: number; hull?: number; jam?: number; speed?: { mul: number; seconds: number }; heavy?: number; meter?: number }
);

export type SpecialIcon =
  | 'missiles' | 'dash' | 'laser' | 'wave' | 'ghost' | 'nova' | 'freeze' | 'blast' | 'shells' | 'mines' | 'fort' | 'blades'
  | 'drop' | 'fire' | 'beam' | 'leech' | 'skull' | 'hole' | 'bolt';

export interface SpecialDef {
  id: string;
  ship: ShipId;
  name: string;
  icon: SpecialIcon;
  /** Price in Alien Tech, and seconds between uses. */
  tech: number;
  cooldown: number;
  blurb: string;
  /** The upside and the catch, one line each. */
  pro: string;
  con: string;
  /** Hull regained per alien killed, as a share of full hull. */
  leech?: number;
  steps: readonly SpecialStep[];
}

const FULL = Math.PI * 2;

type Row = Omit<SpecialDef, 'id' | 'ship'>;

const TABLE: Record<ShipId, readonly Row[]> = {
  // Interceptor: speed and precision.
  falcon: [
    {
      name: 'Missile Storm', icon: 'missiles', tech: 6, cooldown: 36, blurb: 'Empties every rack: 24 homing missiles, each hunting its own target.',
      pro: 'Finds targets on its own', con: 'Guns offline for 3 s while the racks reload',
      steps: [{ do: 'missiles', count: 12, radius: 95, power: 0.75 }, { do: 'missiles', at: 0.35, count: 12, radius: 95, power: 0.75 }, { do: 'self', jam: 3 }],
    },
    {
      name: 'Meteor Run', icon: 'dash', tech: 4, cooldown: 18, blurb: 'Lights everything behind you, then charges. You cannot be hurt, and nothing in the way survives.',
      pro: 'Shortest cooldown, and a way out', con: 'Leaves you sliding fast, wherever you end up',
      steps: [{ do: 'blast', radius: 400, power: 1.4 }, { do: 'dash', distance: 1100, width: 200, power: 1.3, push: 500 }],
    },
    {
      name: 'Sky Lance', icon: 'laser', tech: 7, cooldown: 40, blurb: 'Fourteen beams from orbit, each on a different alien.',
      pro: 'Reaches far beyond your guns', con: 'Takes 2 seconds to finish',
      steps: [{ do: 'strikes', look: 'laser', count: 14, every: 0.14, reach: 1300, radius: 80, power: 1.2 }],
    },
    {
      name: 'Shock Halo', icon: 'wave', tech: 5, cooldown: 26, blurb: 'A ring of force that throws the whole swarm back.',
      pro: 'Buys room on every side at once', con: 'Heavy aliens are only bruised',
      steps: [{ do: 'wave', radius: 850, speed: 1500, power: 1, push: 900 }],
    },
    {
      name: 'Phantom', icon: 'ghost', tech: 6, cooldown: 34, blurb: 'Untouchable and half again as fast for 4 seconds, cutting whatever you fly through.',
      pro: 'Safest way out of a trap', con: 'You have to fly into them to kill them',
      steps: [{ do: 'self', shield: 4, speed: { mul: 1.6, seconds: 4 } }, { do: 'orbit', blades: 0, radius: 270, seconds: 4, power: 6 }],
    },
    {
      name: 'Needle Nova', icon: 'nova', tech: 4, cooldown: 22, blurb: 'Forty needles in every direction, each through three aliens.',
      pro: 'Deadly up close', con: 'Thins out with distance',
      steps: [{ do: 'nova', count: 40, power: 0.8, range: 900, pierce: 2 }],
    },
    {
      name: 'Time Brake', icon: 'freeze', tech: 8, cooldown: 52, blurb: 'Freezes everything near you for 3 seconds, then shatters it.',
      pro: 'Stops the fight completely', con: 'Long cooldown, and bosses shake it off',
      steps: [{ do: 'wave', radius: 900, speed: 4000, power: 0, stun: 3 }, { do: 'blast', at: 2.6, radius: 900, power: 1.4 }],
    },
    {
      name: 'Last Word', icon: 'blast', tech: 9, cooldown: 60, blurb: 'Overloads the reactor. One blast, screen-wide.',
      pro: 'Nothing small walks away', con: 'Costs 30% of your hull',
      steps: [{ do: 'self', hull: -0.3 }, { do: 'blast', at: 0.25, radius: 1150, power: 2.4, push: 600 }],
    },
  ],
  // Heavy gunship: explosives and armour.
  hammer: [
    {
      name: 'Quake Slam', icon: 'wave', tech: 5, cooldown: 28, blurb: 'Three shockwaves, one after another.',
      pro: 'Each wave catches what the last one missed', con: 'You crawl while the hull rings',
      steps: [{ do: 'wave', radius: 620, speed: 1300, power: 0.6, push: 300 }, { do: 'wave', at: 0.45, radius: 720, speed: 1300, power: 0.6, push: 300 }, { do: 'wave', at: 0.9, radius: 820, speed: 1300, power: 0.6, push: 500 }, { do: 'self', speed: { mul: 0.4, seconds: 1.6 } }],
    },
    {
      name: 'Shell Rain', icon: 'shells', tech: 7, cooldown: 42, blurb: 'Calls in the heavy guns: twenty shells on the swarm.',
      pro: 'Big blasts, overlapping', con: 'Shells take their time to land',
      steps: [{ do: 'strikes', look: 'shell', at: 0.6, count: 20, every: 0.13, reach: 1100, radius: 150, power: 0.8 }],
    },
    {
      name: 'Minefield', icon: 'mines', tech: 4, cooldown: 24, blurb: 'Lays twelve mines around you. They wait 14 seconds for a visitor.',
      pro: 'Holds ground while you leave', con: 'Useless if nobody chases you',
      steps: [{ do: 'mines', count: 5, ring: 170, radius: 190, seconds: 14, power: 1.4 }, { do: 'mines', count: 7, ring: 340, radius: 190, seconds: 14, power: 1.4 }],
    },
    {
      name: 'Fortress', icon: 'fort', tech: 8, cooldown: 48, blurb: 'Plates up for 5 seconds and fires in every direction.',
      pro: 'Invulnerable the whole time', con: 'You can barely move until it ends',
      steps: [{ do: 'self', shield: 5, speed: { mul: 0.25, seconds: 5 } }, ...[0.2, 1.2, 2.2, 3.2, 4.2].map((at) => ({ do: 'nova' as const, at, count: 26, power: 0.6, range: 850, pierce: 1 }))],
    },
    {
      name: 'Wrecking Ball', icon: 'blades', tech: 6, cooldown: 34, blurb: 'Swings two iron cores around the ship for 7 seconds.',
      pro: 'Keep moving and it keeps killing', con: 'Does nothing beyond arm\'s reach',
      steps: [{ do: 'orbit', blades: 2, radius: 270, seconds: 7, power: 2.6, push: 200 }],
    },
    {
      name: 'Shrapnel Crown', icon: 'nova', tech: 4, cooldown: 20, blurb: 'Sixty shards from every plate of armour.',
      pro: 'Quick to reload', con: 'Costs 8% of your hull',
      steps: [{ do: 'self', hull: -0.08 }, { do: 'nova', count: 60, power: 0.7, range: 700, pierce: 1 }],
    },
    {
      name: 'Bunker Buster', icon: 'drop', tech: 7, cooldown: 38, blurb: 'One enormous bomb on the thickest crowd.',
      pro: 'Hits hard enough to crack Juggernauts', con: 'A second and a half to land, and it won\'t follow them',
      steps: [{ do: 'blast', at: 1.4, where: 'crowd', reach: 1100, radius: 560, power: 2.6, push: 500 }],
    },
    {
      name: 'Reactor Vent', icon: 'blast', tech: 9, cooldown: 56, blurb: 'Dumps the core: a blast now, and burning wreckage after.',
      pro: 'Clears the area and keeps it clear', con: 'Costs 25% of your hull and locks the heavy shot for 10 s',
      steps: [{ do: 'self', hull: -0.25, heavy: 10 }, { do: 'blast', at: 0.2, radius: 900, power: 1.8, push: 400 }, { do: 'fire', at: 0.3, count: 6, ring: 420, radius: 200, seconds: 6, power: 0.5 }],
    },
  ],
  // Flamer: burning ground and damage over time.
  viper: [
    {
      name: 'Ring of Fire', icon: 'fire', tech: 5, cooldown: 28, blurb: 'A wall of flame around you for 8 seconds.',
      pro: 'Nothing reaches you without burning', con: 'It stays where you lit it',
      steps: [{ do: 'fire', count: 10, ring: 380, radius: 190, seconds: 8, power: 1 }, { do: 'wave', radius: 480, speed: 1400, power: 0.5, burn: 3 }],
    },
    {
      name: 'Dragon Sweep', icon: 'beam', tech: 7, cooldown: 38, blurb: 'One breath of fire, all the way round.',
      pro: 'Covers every angle', con: 'Guns offline while you breathe',
      steps: [{ do: 'beam', count: 1, spread: 0, sweep: FULL, seconds: 1.8, length: 820, width: 100, power: 9, burn: 3 }, { do: 'self', jam: 1.8 }],
    },
    {
      name: 'Toxic Cloud', icon: 'hole', tech: 5, cooldown: 30, blurb: 'A choking cloud on the thickest crowd. It draws them in.',
      pro: 'Works while you deal with the rest', con: 'Slow: the kills come over 5 seconds',
      steps: [{ do: 'well', reach: 1000, radius: 420, seconds: 5, pull: 90, power: 0.5 }],
    },
    {
      name: 'Phoenix Dash', icon: 'dash', tech: 6, cooldown: 26, blurb: 'Charge as a ball of fire, then burst where you stop.',
      pro: 'Escape and attack in one', con: 'The burst waits until you arrive',
      steps: [{ do: 'dash', distance: 700, width: 190, power: 1.1, burn: 4 }, { do: 'blast', at: 0.5, radius: 680, power: 1.3, burn: 4 }],
    },
    {
      name: 'Wildfire', icon: 'skull', tech: 6, cooldown: 36, blurb: 'Sets everything in sight alight. Fire spreads, and burning aliens cannot be healed.',
      pro: 'Widest reach of any Viper power', con: 'No instant kills: they burn, not burst',
      steps: [{ do: 'wave', radius: 1250, speed: 2600, power: 0.35, burn: 6 }, { do: 'wave', at: 2, radius: 1250, speed: 2600, power: 0.4, burn: 3 }, { do: 'wave', at: 4, radius: 1250, speed: 2600, power: 0.4, burn: 3 }],
    },
    {
      name: 'Feeding Fire', icon: 'leech', tech: 8, cooldown: 46, blurb: 'A hungry blaze that patches your hull with every kill.',
      pro: 'Heals 3% hull per kill', con: 'Short reach: let them come close first', leech: 0.03,
      steps: [{ do: 'blast', radius: 520, power: 1.3, burn: 3 }, { do: 'orbit', blades: 0, radius: 300, seconds: 4, power: 1.5, burn: 2 }],
    },
    {
      name: 'Ember Storm', icon: 'shells', tech: 6, cooldown: 34, blurb: 'Burning rain. Every ember leaves a fire behind.',
      pro: 'Covers the field in fire', con: 'Scattered: a few always slip through',
      steps: [{ do: 'strikes', look: 'shell', at: 0.3, count: 12, every: 0.16, reach: 950, radius: 120, power: 0.7, burn: 3, fire: 5 }],
    },
    {
      name: 'Meltdown', icon: 'blast', tech: 9, cooldown: 58, blurb: 'Burns the fuel tanks. The whole field goes up.',
      pro: 'The biggest blaze in the fleet', con: 'Costs 20% hull, and you fly slow for 4 s',
      steps: [{ do: 'self', hull: -0.2, speed: { mul: 0.55, seconds: 4 } }, { do: 'blast', at: 0.3, radius: 1000, power: 1.9, burn: 5 }],
    },
  ],
  // Sniper: beams and precision.
  lancer: [
    {
      name: 'Prism Fan', icon: 'beam', tech: 5, cooldown: 28, blurb: 'Splits the lance into seven beams across your front.',
      pro: 'Instant, and through everything', con: 'Nothing for what is behind you',
      steps: [{ do: 'beam', count: 7, spread: 0.36, sweep: 0.3, seconds: 0.6, length: 1300, width: 64, power: 7 }],
    },
    {
      name: 'Lighthouse', icon: 'blades', tech: 8, cooldown: 44, blurb: 'Two long beams turn once around the ship.',
      pro: 'Long reach on all sides', con: 'You crawl while it turns',
      steps: [{ do: 'beam', count: 2, spread: Math.PI, sweep: Math.PI * 1.1, seconds: 2.4, length: 1100, width: 60, power: 12 }, { do: 'self', speed: { mul: 0.35, seconds: 2.4 } }],
    },
    {
      name: 'Kill Order', icon: 'laser', tech: 7, cooldown: 36, blurb: 'Marks sixteen small aliens and deletes them, one by one.',
      pro: 'Every mark is a certain kill', con: 'Ignores big aliens and bosses',
      steps: [{ do: 'strikes', look: 'laser', count: 16, every: 0.09, reach: 1500, radius: 30, power: 3, smallOnly: true }],
    },
    {
      name: 'Rail Star', icon: 'nova', tech: 5, cooldown: 24, blurb: 'Twenty-four rails outward, straight through the swarm.',
      pro: 'No limit to what each rail pierces', con: 'Gaps between the rails',
      steps: [{ do: 'nova', count: 24, power: 1.1, range: 1400, pierce: 99 }],
    },
    {
      name: 'Mirror Shell', icon: 'ghost', tech: 6, cooldown: 34, blurb: 'Untouchable for 3 seconds, then the stored light bursts out.',
      pro: 'Protects first, kills second', con: 'Your guns are dark inside the shell',
      steps: [{ do: 'self', shield: 3.2, jam: 3 }, { do: 'blast', at: 3, radius: 750, power: 1.5, push: 400 }],
    },
    {
      name: 'Cold Snap', icon: 'freeze', tech: 6, cooldown: 32, blurb: 'Freezes the field for 4 seconds and cracks what it touches.',
      pro: 'Frozen aliens are easy prey', con: 'Heavy aliens only crack: finish them yourself',
      steps: [{ do: 'wave', radius: 950, speed: 2200, power: 0.5, stun: 4 }, { do: 'wave', at: 1.2, radius: 950, speed: 2200, power: 0.55 }],
    },
    {
      name: 'Sunspear', icon: 'drop', tech: 9, cooldown: 54, blurb: 'A beam as wide as a cruiser, held for 2 seconds.',
      pro: 'Erases a whole direction', con: 'You cannot aim it or move well once it fires',
      steps: [{ do: 'beam', count: 1, spread: 0, sweep: 0, seconds: 2, length: 2000, width: 270, power: 4 }, { do: 'self', speed: { mul: 0.2, seconds: 2 }, jam: 2 }],
    },
    {
      name: 'White Hole', icon: 'blast', tech: 8, cooldown: 50, blurb: 'Overcharges the capacitor and lets it go.',
      pro: 'Shuts down shields and healing for 5 s', con: 'Heavy shot locked for 12 s',
      steps: [{ do: 'self', heavy: 12 }, { do: 'blast', at: 0.3, radius: 880, power: 1.7, emp: 5 }],
    },
  ],
  // Missile boat: swarms and traps.
  hornet: [
    {
      name: 'Swarm Release', icon: 'missiles', tech: 7, cooldown: 38, blurb: 'Thirty-six small stingers in three waves.',
      pro: 'Keeps finding new targets', con: 'Small warheads: big aliens shrug',
      steps: [0, 0.5, 1].map((at) => ({ do: 'missiles' as const, at, count: 12, radius: 70, power: 0.55 })),
    },
    {
      name: 'Bomb Run', icon: 'dash', tech: 5, cooldown: 24, blurb: 'Charge ahead and drop mines the whole way.',
      pro: 'Punishes whatever chases you', con: 'The mines wait behind you, not ahead',
      steps: [{ do: 'dash', distance: 950, width: 110, power: 0.8 }, ...[0.05, 0.2, 0.35, 0.5].map((at) => ({ do: 'mines' as const, at, count: 3, ring: 90, radius: 200, seconds: 8, power: 1.3 }))],
    },
    {
      name: 'Nest Mines', icon: 'mines', tech: 4, cooldown: 22, blurb: 'Seeds sixteen mines in a wide circle.',
      pro: 'Large area, short cooldown', con: 'They need 14 seconds of patience',
      steps: [{ do: 'mines', count: 16, ring: 430, radius: 170, seconds: 14, power: 1.2 }],
    },
    {
      name: 'Honey Trap', icon: 'hole', tech: 7, cooldown: 38, blurb: 'Bait that drags the swarm into one spot. Then it goes off.',
      pro: 'Gathers them for one big kill', con: 'Three seconds before the bang',
      steps: [{ do: 'well', reach: 1000, radius: 650, seconds: 3, pull: 330, power: 0.1 }, { do: 'blast', at: 2.9, where: 'crowd', reach: 1300, radius: 420, power: 2 }],
    },
    {
      name: 'Sting Ring', icon: 'nova', tech: 4, cooldown: 20, blurb: 'A burst of stingers from every tube.',
      pro: 'Ready again quickly', con: 'Guns offline for 2 s',
      steps: [{ do: 'nova', count: 44, power: 0.75, range: 800, pierce: 1 }, { do: 'self', jam: 2 }],
    },
    {
      name: 'Queen\'s Rage', icon: 'skull', tech: 6, cooldown: 40, blurb: 'A scent that drives fourteen aliens mad. They tear at each other for 8 seconds.',
      pro: 'They stop hunting you at once', con: 'Bosses ignore it, and a lone alien has nobody to bite',
      steps: [{ do: 'madness', radius: 1100, count: 14, seconds: 8 }, { do: 'wave', radius: 1100, speed: 2000, power: 0.5 }],
    },
    {
      name: 'Drone Guard', icon: 'fort', tech: 7, cooldown: 42, blurb: 'Six drones circle you for 8 seconds; the first two you cannot be hurt.',
      pro: 'Protection that bites', con: 'Costs 40 Command: fewer wingmen to call',
      steps: [{ do: 'self', shield: 2, meter: -40 }, { do: 'orbit', blades: 6, radius: 240, seconds: 8, power: 2.2 }],
    },
    {
      name: 'Kamikaze Wing', icon: 'blast', tech: 9, cooldown: 54, blurb: 'Eight drones the size of fighters, each a flying bomb.',
      pro: 'Huge blasts that chain together', con: 'Costs 15% of your hull',
      steps: [{ do: 'self', hull: -0.15 }, { do: 'missiles', count: 8, radius: 280, power: 1.5 }],
    },
  ],
  // Storm caller: lightning, EMP and gravity.
  tempest: [
    {
      name: 'Thunderhead', icon: 'bolt', tech: 6, cooldown: 34, blurb: 'Twenty lightning strikes across the field.',
      pro: 'Shuts off shields and healing', con: 'You don\'t choose where it lands',
      steps: [{ do: 'strikes', look: 'bolt', count: 20, every: 0.11, reach: 1200, radius: 100, power: 0.85, emp: 3 }],
    },
    {
      name: 'Black Hole', icon: 'hole', tech: 9, cooldown: 56, blurb: 'Opens on the thickest crowd, swallows it, and collapses.',
      pro: 'Nothing small gets away', con: 'Three seconds to collapse, and a long wait after',
      steps: [{ do: 'well', reach: 1000, radius: 720, seconds: 3.2, pull: 420, power: 0.35 }, { do: 'blast', at: 3.1, where: 'crowd', reach: 1400, radius: 460, power: 2 }],
    },
    {
      name: 'EMP Tsunami', icon: 'wave', tech: 5, cooldown: 30, blurb: 'A wave of static over the whole screen.',
      pro: 'Shields and medics off for 7 s', con: 'Only wounds what isn\'t small',
      steps: [{ do: 'wave', radius: 1300, speed: 1600, power: 1, emp: 7 }],
    },
    {
      name: 'Ball Lightning', icon: 'blades', tech: 6, cooldown: 34, blurb: 'Four orbs of plasma circle you for 7 seconds.',
      pro: 'Hits and stuns whatever comes near', con: 'Short reach',
      steps: [{ do: 'orbit', blades: 4, radius: 290, seconds: 7, power: 2, emp: 2 }],
    },
    {
      name: 'Static Cage', icon: 'freeze', tech: 7, cooldown: 42, blurb: 'Locks everything near you in place, then discharges.',
      pro: 'Stops a rush dead', con: 'Your guns are locked in it too',
      steps: [{ do: 'wave', radius: 800, speed: 3200, power: 0, stun: 2.4, emp: 3 }, { do: 'self', jam: 2.4 }, { do: 'blast', at: 2.2, radius: 800, power: 1.3, emp: 3 }],
    },
    {
      name: 'Mind Storm', icon: 'skull', tech: 6, cooldown: 38, blurb: 'Scrambles ten minds and strikes the rest with lightning.',
      pro: 'Turns the crowd into your squad', con: 'Bosses are immune to the madness',
      steps: [{ do: 'madness', radius: 1000, count: 10, seconds: 7 }, { do: 'strikes', look: 'bolt', at: 0.4, count: 10, every: 0.15, reach: 1000, radius: 90, power: 0.9 }],
    },
    {
      name: 'Thunder Step', icon: 'dash', tech: 5, cooldown: 22, blurb: 'Become lightning for a moment. It strikes where you land.',
      pro: 'Fast escape, fast cooldown', con: 'Shortest charge of all',
      steps: [{ do: 'dash', distance: 650, width: 150, power: 1, emp: 3 }, { do: 'strikes', look: 'bolt', at: 0.35, count: 8, every: 0.05, reach: 600, radius: 90, power: 1 }],
    },
    {
      name: 'Eye of the Storm', icon: 'leech', tech: 8, cooldown: 50, blurb: 'A storm turns around you for 5 seconds and feeds the ship.',
      pro: 'Heals 2% hull per kill', con: 'You fly at half speed inside it', leech: 0.02,
      steps: [{ do: 'orbit', blades: 0, radius: 430, seconds: 5, power: 0.9, emp: 2 }, { do: 'self', speed: { mul: 0.5, seconds: 5 } }],
    },
  ],
};

const slug = (ship: ShipId, name: string): string => `${ship}.${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;

/** Every special by ship, in the order the Store lists them. */
export const SHIP_SPECIALS = Object.fromEntries(
  (Object.keys(TABLE) as ShipId[]).map((ship) => [ship, TABLE[ship].map((r): SpecialDef => ({ id: slug(ship, r.name), ship, ...r }))]),
) as unknown as Readonly<Record<ShipId, readonly SpecialDef[]>>;

const BY_ID = new Map(Object.values(SHIP_SPECIALS).flat().map((d) => [d.id, d]));

export const specialById = (id: string): SpecialDef | undefined => BY_ID.get(id);
