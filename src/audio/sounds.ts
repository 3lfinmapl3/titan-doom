/**
 * Every sound the game can make, by what happened. Weapons, deaths and small
 * UI ticks are synth recipes (see AudioEngine); the big moments are recordings
 * (see Samples), each with a synth fallback in case its file didn't load. Ships and aliens each get their own voice so the player can
 * hear what's firing and what just died.
 */
import type { AlienId } from '../config/aliens';
import type { HeavyKind, ShipId, WeaponKind } from '../config/ships';
import type { SpecialIcon } from '../config/specials';
import { blip, type Voice } from '../story/cast';
import { audio } from './AudioEngine';
import { samples, type PlayOptions, type SampleName } from './Samples';

type Recipe = (t: number, k: number) => void;

/** Plays `name` if the voice budget allows. `k` scales loudness (distance, size). */
function play(name: string, gap: number, dur: number, recipe: Recipe, k = 1): void {
  const t = audio.voice(name, gap, dur);
  if (t !== null) recipe(t, k);
}

/** Plays a recording, or `fallback` if it isn't loaded. */
function cue(name: SampleName, fallback?: () => void, o?: PlayOptions): void {
  if (samples.has(name)) samples.play(name, o);
  else fallback?.();
}

const either = <T>(a: T, b: T): T => (Math.random() < 0.5 ? a : b);

/** A stretch of a recording: which one, and from when to when in it. */
interface Slice {
  clip: SampleName;
  from: number;
  dur: number;
  k?: number;
}

/** Plays one of several stretches at a slightly different speed, never the same one twice running. */
function mixed(slices: readonly Slice[]): (k: number, fallback: () => void) => void {
  let last = -1;
  return (k, fallback) => {
    const ready = slices.map((s, i) => ({ s, i })).filter(({ s, i }) => samples.has(s.clip) && (i !== last || slices.length === 1));
    const pick = ready[Math.floor(Math.random() * ready.length)];
    if (!pick) return fallback();
    last = pick.i;
    const { clip, from, dur, k: own = 1 } = pick.s;
    samples.play(clip, { k: k * own, from, dur, fadeOut: Math.min(0.25, dur / 3), rate: 0.93 + Math.random() * 0.14 });
  };
}

/** A ship rushing past: one of four recordings, never quite the same twice. */
function whoosh(k: number, fallback?: () => void): void {
  cue(either(either<SampleName>('whoosh1', 'whoosh2'), either<SampleName>('whoosh3', 'whoosh4')), fallback, { k, rate: 0.9 + Math.random() * 0.2 });
}

// ---------------------------------------------------------------- hero weapons

const WEAPON: Record<WeaponKind, { gap: number; dur: number; r: Recipe }> = {
  // Falcon: punchy autocannon: a dull crack over a low thump.
  pulse: {
    gap: 0.06, dur: 0.1, r: (t, k) => {
      audio.noise(t, { filter: 'bandpass', freq: 1400, to: 500, q: 1.2, dur: 0.06, gain: 0.12 * k });
      audio.tone(t, { type: 'sawtooth', freq: 190, to: 70, dur: 0.08, gain: 0.07 * k, lowpass: 900 });
    },
  },
  // Hammer: flak blast with a chest thump.
  shotgun: {
    gap: 0.12, dur: 0.25, r: (t, k) => {
      audio.noise(t, { filter: 'lowpass', freq: 2400, to: 300, dur: 0.22, gain: 0.35 * k });
      audio.tone(t, { type: 'sine', freq: 140, to: 45, dur: 0.2, gain: 0.4 * k });
    },
  },
  // Viper: roaring hiss.
  flame: { gap: 0.09, dur: 0.16, r: (t, k) => audio.noise(t, { filter: 'bandpass', freq: 900, to: 500, q: 0.7, dur: 0.15, gain: 0.12 * k }) },
  // Lancer: rail crack and falling whine.
  rail: {
    gap: 0.15, dur: 0.35, r: (t, k) => {
      audio.tone(t, { type: 'sawtooth', freq: 3200, to: 180, dur: 0.32, gain: 0.12 * k, lowpass: 6000 });
      audio.noise(t, { filter: 'highpass', freq: 4000, dur: 0.06, gain: 0.25 * k });
    },
  },
  // Hornet: missile launch whoosh.
  missile: { gap: 0.1, dur: 0.32, r: (t, k) => audio.noise(t, { filter: 'bandpass', freq: 350, to: 1800, q: 1.5, dur: 0.3, gain: 0.18 * k, attack: 0.03 }) },
  // Tempest: electric crackle.
  arc: {
    gap: 0.12, dur: 0.2, r: (t, k) => {
      audio.tone(t, { type: 'sawtooth', freq: 520 + Math.random() * 120, to: 140, dur: 0.16, gain: 0.07 * k, lowpass: 2200 });
      audio.noise(t, { filter: 'bandpass', freq: 2600, q: 2, dur: 0.14, gain: 0.1 * k });
    },
  },
};

export function heroShot(kind: WeaponKind, isPlayer: boolean): void {
  const w = WEAPON[kind];
  play(`w-${kind}-${isPlayer ? 'p' : 'c'}`, w.gap, w.dur, w.r, isPlayer ? 1 : 0.45);
}

const HEAVY: Record<HeavyKind, Recipe> = {
  hellfire: (t) => { for (let i = 0; i < 6; i++) audio.noise(t, { filter: 'bandpass', freq: 300, to: 2000, q: 2, dur: 0.25, gain: 0.16, at: i * 0.05 }); },
  breaker: (t) => {
    audio.tone(t, { type: 'sawtooth', freq: 90, to: 40, dur: 0.5, gain: 0.35, lowpass: 900 });
    audio.noise(t, { filter: 'lowpass', freq: 1500, to: 200, dur: 0.45, gain: 0.45 });
  },
  napalm: (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 600, to: 200, q: 0.8, dur: 0.6, gain: 0.35 });
    audio.tone(t, { type: 'sine', freq: 80, to: 40, dur: 0.5, gain: 0.35 });
  },
  solarLance: (t) => {
    audio.tone(t, { type: 'sawtooth', freq: 220, to: 1800, dur: 0.15, gain: 0.15, lowpass: 5000 });
    audio.tone(t, { type: 'sawtooth', freq: 440, to: 110, dur: 0.7, gain: 0.18, lowpass: 3000, at: 0.12 });
    audio.noise(t, { filter: 'highpass', freq: 2500, dur: 0.6, gain: 0.12, at: 0.12 });
  },
  carpet: (t) => { for (let i = 0; i < 5; i++) audio.tone(t, { type: 'sine', freq: 110, to: 35, dur: 0.3, gain: 0.3, at: i * 0.09 }); },
  stormOrb: (t) => {
    audio.tone(t, { type: 'sine', freq: 180, to: 900, dur: 0.5, gain: 0.2 });
    for (let i = 0; i < 4; i++) audio.noise(t, { filter: 'bandpass', freq: 1800 + i * 300, q: 3, dur: 0.08, gain: 0.12, at: 0.1 + i * 0.08 });
  },
};

export const heavyShot = (kind: HeavyKind): void => play(`h-${kind}`, 0.2, 0.9, HEAVY[kind]);

export const chargeReady = (): void =>
  play('charge', 0.4, 0.2, (t) => {
    audio.tone(t, { type: 'sine', freq: 220, dur: 0.18, gain: 0.14 });
    audio.noise(t, { filter: 'bandpass', freq: 3000, q: 5, dur: 0.04, gain: 0.08 });
  });

/** A special going off, by the kind of power it is. Its blasts add their own sounds. */
const SPECIAL: Record<'force' | 'light' | 'storm' | 'dark' | 'cold' | 'rush' | 'swarm', Recipe> = {
  force: (t) => {
    audio.tone(t, { type: 'sine', freq: 150, to: 28, dur: 0.9, gain: 0.5 });
    audio.noise(t, { filter: 'lowpass', freq: 2200, to: 120, dur: 0.8, gain: 0.4 });
  },
  light: (t) => {
    audio.tone(t, { type: 'sawtooth', freq: 180, to: 1500, dur: 0.25, gain: 0.16, lowpass: 4500 });
    audio.tone(t, { type: 'sawtooth', freq: 620, to: 140, dur: 0.9, gain: 0.18, lowpass: 3200, at: 0.2 });
  },
  storm: (t) => {
    for (let i = 0; i < 7; i++) audio.noise(t, { filter: 'bandpass', freq: 1500 + Math.random() * 2000, q: 2.5, dur: 0.07, gain: 0.18, at: i * 0.07 });
    audio.tone(t, { type: 'sawtooth', freq: 90, to: 40, dur: 0.7, gain: 0.3, lowpass: 700 });
  },
  dark: (t) => {
    audio.tone(t, { type: 'sine', freq: 60, to: 180, dur: 0.9, gain: 0.35, attack: 0.3 });
    audio.tone(t, { type: 'sawtooth', freq: 122, to: 61, dur: 1, gain: 0.14, lowpass: 600, detune: 18 });
  },
  cold: (t) => {
    audio.noise(t, { filter: 'highpass', freq: 5000, dur: 0.6, gain: 0.16 });
    for (const [i, f] of [2100, 1580, 1180].entries()) audio.tone(t, { type: 'sine', freq: f, dur: 0.4, gain: 0.08, at: i * 0.07 });
  },
  rush: (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 400, to: 3200, q: 1, dur: 0.5, gain: 0.35 });
    audio.tone(t, { type: 'sawtooth', freq: 70, to: 240, dur: 0.45, gain: 0.25, lowpass: 1000 });
  },
  swarm: (t) => { for (let i = 0; i < 9; i++) audio.noise(t, { filter: 'bandpass', freq: 350, to: 2200, q: 2, dur: 0.24, gain: 0.15, at: i * 0.045 }); },
};
const SPECIAL_VOICE: Record<SpecialIcon, keyof typeof SPECIAL> = {
  missiles: 'swarm', dash: 'rush', laser: 'light', wave: 'force', ghost: 'rush', nova: 'swarm', freeze: 'cold', blast: 'force', shells: 'force',
  mines: 'swarm', fort: 'force', blades: 'storm', drop: 'dark', fire: 'rush', beam: 'light', leech: 'dark', skull: 'dark', hole: 'dark', bolt: 'storm',
};

export const special = (icon: SpecialIcon): void => play('special', 0.1, 1.1, SPECIAL[SPECIAL_VOICE[icon]]);
export const specialReady = (): void =>
  play('special-ready', 0.2, 0.3, (t) => {
    audio.tone(t, { type: 'sine', freq: 520, dur: 0.1, gain: 0.08 });
    audio.tone(t, { type: 'sine', freq: 780, dur: 0.18, gain: 0.08, at: 0.08 });
  });

/** Hammer's cannon: every load thumps; explosive ones kick harder and ring on. */
export const thunderCannon = (load: string, isPlayer: boolean): void =>
  play(`w-hammer-${isPlayer ? 'p' : 'c'}`, 0.12, 0.6, (t, k) => {
    const shell = load === 'shell';
    const heavy = shell || load === 'slug';
    audio.noise(t, { filter: 'highpass', freq: 1800, dur: 0.03, gain: 0.3 * k });
    audio.noise(t, { filter: 'lowpass', freq: shell ? 1700 : 2600, to: 140, dur: heavy ? 0.42 : 0.28, gain: 0.45 * k });
    audio.tone(t, { type: 'sine', freq: heavy ? 125 : 155, to: 30, dur: heavy ? 0.42 : 0.28, gain: (heavy ? 0.62 : 0.48) * k });
    // The breech slamming shut.
    audio.noise(t, { filter: 'bandpass', freq: 950, q: 6, dur: 0.05, gain: 0.12 * k, at: 0.26 });
  }, isPlayer ? 1 : 0.4);

// ---------------------------------------------------------------- engines

/** Per-ship engine hum: base pitch and timbre. */
export const ENGINE: Record<ShipId, { freq: number; type: OscillatorType; cutoff: number }> = {
  falcon: { freq: 92, type: 'sawtooth', cutoff: 700 },
  hammer: { freq: 52, type: 'sawtooth', cutoff: 420 },
  viper: { freq: 78, type: 'square', cutoff: 520 },
  lancer: { freq: 110, type: 'triangle', cutoff: 1200 },
  hornet: { freq: 68, type: 'square', cutoff: 600 },
  tempest: { freq: 84, type: 'sawtooth', cutoff: 900 },
};

// ---------------------------------------------------------------- aliens

const DEATH: Record<AlienId, Recipe> = {
  stinger: (t, k) => {
    audio.tone(t, { type: 'sine', freq: 520, to: 90, dur: 0.18, gain: 0.18 * k });
    audio.noise(t, { filter: 'bandpass', freq: 1800, dur: 0.1, gain: 0.12 * k });
  },
  drone: (t, k) => {
    audio.tone(t, { type: 'sawtooth', freq: 640, to: 60, dur: 0.3, gain: 0.1 * k, lowpass: 1600 });
    audio.noise(t, { filter: 'lowpass', freq: 1200, to: 200, dur: 0.25, gain: 0.15 * k });
  },
  splitter: (t, k) => {
    audio.noise(t, { filter: 'bandpass', freq: 500, to: 150, q: 3, dur: 0.3, gain: 0.3 * k });
    audio.tone(t, { type: 'sine', freq: 300, to: 80, dur: 0.2, gain: 0.2 * k });
  },
  spawn: (t, k) => audio.noise(t, { filter: 'bandpass', freq: 700, to: 250, q: 3, dur: 0.08, gain: 0.12 * k }),
  juggernaut: (t, k) => {
    audio.tone(t, { type: 'sine', freq: 70, to: 25, dur: 0.9, gain: 0.55 * k });
    audio.noise(t, { filter: 'lowpass', freq: 1200, to: 100, dur: 0.9, gain: 0.5 * k });
  },
  cloaker: (t, k) => {
    audio.tone(t, { type: 'sawtooth', freq: 900, to: 120, dur: 0.35, gain: 0.08 * k, lowpass: 2000 });
    audio.noise(t, { filter: 'highpass', freq: 2500, to: 600, dur: 0.3, gain: 0.08 * k });
  },
  medic: (t, k) => {
    audio.tone(t, { type: 'sawtooth', freq: 420, to: 140, dur: 0.45, gain: 0.08 * k, lowpass: 1200 });
    audio.noise(t, { filter: 'lowpass', freq: 900, to: 150, dur: 0.4, gain: 0.25 * k });
  },
  titan: bossDeath,
  leviathanHead: bossDeath,
  leviathanBody: (t, k) => {
    audio.noise(t, { filter: 'lowpass', freq: 900, to: 120, dur: 0.5, gain: 0.35 * k });
    audio.tone(t, { type: 'sawtooth', freq: 120, to: 40, dur: 0.4, gain: 0.15 * k, lowpass: 500 });
  },
  leviathanTail: (t, k) => audio.noise(t, { filter: 'lowpass', freq: 1100, to: 150, dur: 0.5, gain: 0.35 * k }),
  // The Wreckers fall apart: clanging plates, no creature in them.
  ripper: (t, k) => clatter(t, k, 620, 0.22),
  slinger: (t, k) => clatter(t, k, 340, 0.36),
  hookjaw: (t, k) => clatter(t, k, 420, 0.34),
  snatcher: (t, k) => clatter(t, k, 760, 0.28),
  welder: (t, k) => clatter(t, k, 250, 0.5),
  crusher: (t, k) => {
    clatter(t, k, 130, 0.9);
    audio.tone(t, { type: 'sine', freq: 75, to: 24, dur: 0.9, gain: 0.5 * k });
  },
};

function clatter(t: number, k: number, freq: number, dur: number): void {
  audio.noise(t, { filter: 'lowpass', freq: freq * 5, to: freq, dur, gain: 0.26 * k });
  [1, 1.41, 2.27].forEach((f, i) => audio.tone(t, { type: 'triangle', freq: freq * f, to: freq * f * 0.82, at: i * dur * 0.16, dur: dur * 0.6, gain: 0.09 * k }));
}

function bossDeath(t: number, k: number): void {
  audio.tone(t, { type: 'sine', freq: 60, to: 20, dur: 2.2, gain: 0.7 * k });
  audio.noise(t, { filter: 'lowpass', freq: 2500, to: 60, dur: 2.2, gain: 0.6 * k });
  audio.tone(t, { type: 'sawtooth', freq: 220, to: 30, dur: 1.4, gain: 0.15 * k, lowpass: 800 });
}

export function alienDeath(type: AlienId, boss: boolean, k: number): void {
  if (boss) play('boss-death', 1, 2.3, bossDeath, 1);
  else play(`d-${type}`, type === 'spawn' ? 0.05 : 0.07, 0.9, DEATH[type], k);
}

export const alienShot = (kind: 'spore' | 'laser' | 'saw' | 'hook'): void =>
  kind === 'saw'
    ? play('a-saw', 0.14, 0.4, (t) => {
      audio.tone(t, { type: 'sawtooth', freq: 300, to: 620, dur: 0.34, gain: 0.05, lowpass: 2600 });
      audio.noise(t, { filter: 'bandpass', freq: 4200, q: 4, dur: 0.3, gain: 0.05 });
    })
    : kind === 'hook'
    ? play('a-hook', 0.14, 0.4, (t) => {
      audio.noise(t, { filter: 'lowpass', freq: 1500, to: 300, dur: 0.1, gain: 0.24 });
      audio.noise(t, { filter: 'bandpass', freq: 2600, to: 1500, q: 6, at: 0.05, dur: 0.3, gain: 0.07 });
    })
    : kind === 'laser'
    ? play('a-laser', 0.12, 0.25, (t) => audio.tone(t, { type: 'sawtooth', freq: 1100, to: 300, dur: 0.2, gain: 0.06, lowpass: 2500 }))
    : play('a-spore', 0.08, 0.14, (t) => audio.noise(t, { filter: 'bandpass', freq: 500, to: 250, q: 4, dur: 0.12, gain: 0.1 }));

/** The Wreckers' tools at work. */
export const hooked = (): void =>
  play('hooked', 0.2, 0.6, (t) => {
    audio.noise(t, { filter: 'lowpass', freq: 2200, to: 200, dur: 0.14, gain: 0.4 });
    audio.tone(t, { type: 'triangle', freq: 210, to: 150, dur: 0.5, gain: 0.16 });
  });
const sparks = mixed([
  { clip: 'spark1', from: 0, dur: 1.1 },
  { clip: 'spark1', from: 2.4, dur: 1.2 },
  { clip: 'spark1', from: 4.6, dur: 1.3 },
  { clip: 'spark2', from: 0, dur: 1.4 },
  { clip: 'spark2', from: 2.8, dur: 1.4 },
]);
export const cableCut = (): void => {
  play('cable', 0.2, 0.5, (t) => {
    audio.tone(t, { type: 'triangle', freq: 1500, to: 260, dur: 0.28, gain: 0.14 });
    audio.noise(t, { filter: 'highpass', freq: 3000, dur: 0.08, gain: 0.2 });
  });
  sparks(0.8, () => undefined);
};
export const looted = (): void =>
  play('looted', 0.2, 0.4, (t) => [980, 740, 520].forEach((f, i) => audio.tone(t, { type: 'square', freq: f, at: i * 0.07, dur: 0.07, gain: 0.05, lowpass: 2400 })));
export const rockThrown = (): void =>
  play('rock-thrown', 0.15, 0.4, (t) => audio.tone(t, { type: 'sine', freq: 90, to: 240, dur: 0.3, gain: 0.28 }));
export const swallowed = (): void => {
  cue('crusherJaws');
  play('swallowed', 0.3, 0.9, (t) => {
    audio.noise(t, { filter: 'lowpass', freq: 500, to: 60, dur: 0.7, gain: 0.6 });
    audio.tone(t, { type: 'sine', freq: 95, to: 30, dur: 0.7, gain: 0.5 });
  });
};

export const alienHit = (shielded: boolean): void =>
  shielded
    ? play('hit-shield', 0.06, 0.12, (t) => audio.tone(t, { type: 'sawtooth', freq: 900, to: 700, dur: 0.08, gain: 0.05, lowpass: 2500 }))
    : play('hit', 0.04, 0.06, (t) => audio.noise(t, { filter: 'bandpass', freq: 2500, q: 2, dur: 0.04, gain: 0.07 }));

export const explosion = (radius: number): void =>
  play(radius > 200 ? 'boom-big' : 'boom', 0.08, 0.7, (t) => {
    const big = Math.min(1, radius / 300);
    audio.noise(t, { filter: 'lowpass', freq: 1800, to: 120, dur: 0.35 + big * 0.4, gain: 0.25 + big * 0.25 });
    audio.tone(t, { type: 'sine', freq: 110 - big * 40, to: 30, dur: 0.3 + big * 0.4, gain: 0.25 + big * 0.2 });
  });

/** Shots stopped by rock, rock coming apart, and an old gun starting up. */
export const rockChip = (): void =>
  play('rock-chip', 0.07, 0.07, (t) => audio.noise(t, { filter: 'bandpass', freq: 1900 + Math.random() * 900, to: 700, q: 2, dur: 0.05, gain: 0.07 }));
export const rockBreak = (radius: number): void =>
  play('rock-break', 0.08, 0.4, (t) => {
    audio.noise(t, { filter: 'lowpass', freq: 2600 - radius * 12, to: 220, dur: 0.34, gain: 0.24 });
    audio.tone(t, { type: 'triangle', freq: 150 - radius * 0.7, to: 48, dur: 0.26, gain: 0.2 });
  });
export const turretWoken = (ours: boolean): void =>
  play('turret', 0.3, 0.4, (t) => {
    audio.tone(t, { type: 'square', freq: ours ? 330 : 220, dur: 0.09, gain: 0.05, lowpass: 2200 });
    audio.tone(t, { type: 'square', freq: ours ? 495 : 165, at: 0.1, dur: 0.18, gain: 0.05, lowpass: 2200 });
  });

export const berserk = (): void =>
  play('berserk', 0.3, 0.5, (t) => {
    audio.tone(t, { type: 'sawtooth', freq: 160, to: 90, dur: 0.4, gain: 0.18, lowpass: 1200 });
    audio.tone(t, { type: 'square', freq: 240, to: 130, dur: 0.4, gain: 0.08, lowpass: 1500, detune: 20 });
  });

const bossHorn = (): void =>
  play('boss-horn', 2, 2.6, (t) => {
    audio.tone(t, { type: 'sawtooth', freq: 55, to: 48, dur: 2.4, gain: 0.35, attack: 0.3, lowpass: 600 });
    audio.tone(t, { type: 'sawtooth', freq: 82, to: 72, dur: 2.4, gain: 0.2, attack: 0.3, lowpass: 600, detune: 12 });
    audio.noise(t, { filter: 'lowpass', freq: 200, dur: 2.4, gain: 0.3, attack: 0.5 });
  });

/** The boss comes into view: the TITAN has its own theme. */
export const bossSighted = (titan: boolean): void => cue(titan ? 'superBoss' : 'bossSignal', bossHorn);

export const waveIncoming = (): void => cue('waveIncoming');

// ---------------------------------------------------------------- ships, squad, pickups

export const shipHit = (isPlayer: boolean): void =>
  play(isPlayer ? 'ship-hit-p' : 'ship-hit-c', 0.08, 0.2, (t, k) => {
    audio.noise(t, { filter: 'lowpass', freq: 1400, to: 300, dur: 0.15, gain: 0.3 * k });
    audio.tone(t, { type: 'square', freq: 160, to: 70, dur: 0.12, gain: 0.12 * k, lowpass: 900 });
  }, isPlayer ? 1 : 0.5);

export const shipDestroyed = (): void =>
  play('ship-down', 0.5, 1.4, (t) => {
    audio.noise(t, { filter: 'lowpass', freq: 3000, to: 80, dur: 1.3, gain: 0.55 });
    audio.tone(t, { type: 'sawtooth', freq: 400, to: 40, dur: 1.1, gain: 0.2, lowpass: 1500 });
  });

const inboundSynth = (): void =>
  play('inbound', 0.3, 0.9, (t) => audio.noise(t, { filter: 'bandpass', freq: 2500, to: 300, q: 1.2, dur: 0.8, gain: 0.22, attack: 0.25 }));

/** A wingman flying in, and one heading home. */
export const inbound = (): void => whoosh(0.55, inboundSynth);
export const departing = (): void => whoosh(0.4, departSynth);
/** Traffic outside the hangar: well under the music. */
export const flyby = (): void => whoosh(0.16);

/** Hull critical; reminders are quieter than the first alarm. */
export const critical = (reminder: boolean): void => cue('critical', alarm, { k: reminder ? 0.5 : 1 });
export const criticalOver = (): void => samples.stop('critical', 0.4);

const departSynth = (): void =>
  play('depart', 0.2, 1, (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 250, to: 3000, q: 1.2, dur: 0.9, gain: 0.25, attack: 0.05 });
    audio.tone(t, { type: 'sawtooth', freq: 90, to: 260, dur: 0.8, gain: 0.08, lowpass: 900 });
  });

export const pickup = (tech: boolean): void => cue(tech ? 'techPickup' : 'powerUp', () => pickupSynth(tech));

const pickupSynth = (tech: boolean): void =>
  play('pickup', 0.06, 0.35, (t) => {
    // A short, low confirmation (tech gets a faint shimmer on top).
    audio.tone(t, { type: 'sine', freq: 294, dur: 0.16, gain: 0.12 });
    audio.tone(t, { type: 'sine', freq: 440, dur: 0.2, gain: 0.1, at: 0.07 });
    if (tech) audio.noise(t, { filter: 'highpass', freq: 5000, dur: 0.25, gain: 0.04, at: 0.05 });
  });

export const powerDown = (): void =>
  play('powerdown', 0.2, 0.35, (t) => audio.tone(t, { type: 'sawtooth', freq: 330, to: 110, dur: 0.3, gain: 0.06, lowpass: 900 }));

export const alarm = (): void =>
  play('alarm', 1.2, 1.1, (t) => {
    for (let i = 0; i < 4; i++) audio.tone(t, { type: 'square', freq: i % 2 ? 660 : 880, dur: 0.22, gain: 0.07, at: i * 0.25, lowpass: 2500 });
  });

export const radio = (): void =>
  play('radio', 0.25, 0.2, (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 1800, q: 4, dur: 0.06, gain: 0.08 });
    audio.tone(t, { type: 'square', freq: 1500, dur: 0.04, gain: 0.04, at: 0.07, lowpass: 3000 });
  });

/** One letter of a line being typed, in the speaker's own voice (story/cast.ts). */
export function speak(voice: Voice, text: string, index: number): void {
  const pitch = blip(voice, text, index);
  if (pitch === null) return;
  play('type', 0.04, voice.dur + 0.02, (t) => {
    const { type, dur, gain, lowpass, growl } = voice;
    audio.tone(t, { type, freq: pitch, to: pitch * 0.94, dur, gain, attack: 0.004, lowpass });
    if (growl > 0) audio.tone(t, { type: 'square', freq: pitch * 0.503, dur, gain: gain * growl, attack: 0.006, lowpass: lowpass * 0.6 });
  });
}

export const killCamWhoosh = (): void =>
  play('killcam', 1, 1, (t) => audio.noise(t, { filter: 'bandpass', freq: 3000, to: 200, q: 1, dur: 0.9, gain: 0.2, attack: 0.05 }));

// ---------------------------------------------------------------- UI and transitions

export const uiClick = (): void => play('ui-click', 0.03, 0.06, (t) => audio.tone(t, { type: 'square', freq: 1800, to: 1200, dur: 0.04, gain: 0.05, lowpass: 4000 }));

export const uiConfirm = (): void =>
  play('ui-confirm', 0.05, 0.2, (t) => {
    audio.tone(t, { type: 'triangle', freq: 660, dur: 0.08, gain: 0.1 });
    audio.tone(t, { type: 'triangle', freq: 990, dur: 0.12, gain: 0.1, at: 0.07 });
  });

/** The player tried something that isn't possible right now. */
export const uiDeny = (): void => cue('error', denySynth);

const denySynth = (): void =>
  play('ui-deny', 0.1, 0.25, (t) => {
    audio.tone(t, { type: 'square', freq: 300, dur: 0.1, gain: 0.06, lowpass: 1500 });
    audio.tone(t, { type: 'square', freq: 220, dur: 0.14, gain: 0.06, lowpass: 1500, at: 0.1 });
  });

/** LAUNCH and ADVANCE. */
export const launch = (): void => cue('launch', uiClick);
export const shipSurf = (): void => cue('shipSurf', uiClick);
export const shipZoom = (): void => cue('shipZoom');
export const shipUpgrade = (): void => cue('shipUpgrade', purchaseSynth);
export const purchase = (): void => cue('buyPowerUp', purchaseSynth);

const purchaseSynth = (): void =>
  play('purchase', 0.1, 0.4, (t) => [988, 1319, 1568, 1976].forEach((f, i) => audio.tone(t, { type: 'triangle', freq: f, dur: 0.12, gain: 0.08, at: i * 0.06 })));

/** A display powering up, and the same display losing the plot when tapped. */
export const displayOn = (): void =>
  play('display-on', 0.2, 0.3, (t) => {
    audio.tone(t, { type: 'square', freq: 90, to: 720, dur: 0.16, gain: 0.05, lowpass: 2200 });
    audio.tone(t, { type: 'sine', freq: 1240, dur: 0.1, gain: 0.05, at: 0.16 });
  });

/** A hologram losing power: stuttering buzz, then a falling blip. */
export const holoOff = (): void =>
  play('holo-off', 0.2, 0.55, (t) => {
    for (const at of [0, 0.08, 0.17, 0.25]) audio.noise(t, { filter: 'bandpass', freq: 2600, q: 4, dur: 0.035, gain: 0.07, at });
    audio.tone(t, { type: 'sine', freq: 1100, to: 90, dur: 0.24, gain: 0.12, at: 0.3 });
  });

export const displayGlitch = (): void =>
  play('display-glitch', 0.3, 0.7, (t) => {
    for (let i = 0; i < 7; i++) {
      audio.noise(t, { filter: 'bandpass', freq: 900 + (i * 733) % 2600, q: 5, dur: 0.05, gain: 0.14, at: i * 0.075 });
      audio.tone(t, { type: 'square', freq: 70 + ((i * 97) % 160), dur: 0.05, gain: 0.05, at: i * 0.075 + 0.02, lowpass: 1500 });
    }
  });

/** Landing gear on steel, and the air going out of the last thrust. */
export const touchdown = (): void =>
  play('touchdown', 0.5, 1, (t) => {
    audio.tone(t, { type: 'sine', freq: 74, to: 38, dur: 0.5, gain: 0.5 });
    audio.noise(t, { filter: 'highpass', freq: 1800, to: 5200, dur: 1.1, gain: 0.12, at: 0.05 });
  });

/**
 * A big engine waking: a relay, the reactor catching at `ignite` seconds, then
 * turbines climbing under a floor-shaking rumble until `until`. Returns what
 * silences it, for a pilot who won't wait.
 */
export function engineWake(ignite: number, until: number): () => void {
  const t = audio.voice('engine-wake', 1, until);
  if (t === null) return () => undefined;
  const bus = audio.ctx!.createGain();
  bus.connect(audio.sfx);
  const climb = until - ignite;
  audio.noise(t, { filter: 'bandpass', freq: 1700, q: 5, dur: 0.05, gain: 0.3 }, bus);
  audio.tone(t, { type: 'sine', freq: 64, to: 31, dur: 0.75, gain: 0.6, at: ignite }, bus);
  audio.noise(t, { filter: 'lowpass', freq: 900, to: 120, dur: 0.6, gain: 0.45, at: ignite }, bus);
  // Two turbines a little apart: they beat against each other, as real ones do.
  for (const detune of [-9, 9]) audio.tone(t, { type: 'sawtooth', freq: 34, to: 118, dur: climb + 0.1, gain: 0.13, attack: climb * 0.85, at: ignite, detune, lowpass: 520 }, bus);
  audio.tone(t, { type: 'triangle', freq: 190, to: 1150, dur: climb + 0.1, gain: 0.035, attack: climb * 0.9, at: ignite }, bus);
  audio.noise(t, { filter: 'lowpass', freq: 130, to: 620, dur: climb + 0.12, gain: 0.5, attack: climb * 0.9, at: ignite }, bus);
  return () => bus.gain.setTargetAtTime(0, audio.now, 0.04);
}

/** All of it at once. */
export const liftOff = (): void =>
  play('lift-off', 1, 2.2, (t) => {
    audio.tone(t, { type: 'sine', freq: 78, to: 22, dur: 1.6, gain: 0.8 });
    audio.noise(t, { filter: 'lowpass', freq: 4200, to: 110, dur: 2.1, gain: 0.7 });
    audio.noise(t, { filter: 'highpass', freq: 2400, to: 700, dur: 0.5, gain: 0.15 });
  });

/** Through a ring: two clear notes, a step higher with every one in a row. */
export const ring = (step: number): void =>
  play('ring', 0.1, 0.9, (t) => {
    const f = 523 * 2 ** (([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, step)] ?? 0) / 12);
    [f, f * 1.5].forEach((freq, i) => audio.tone(t, { type: 'triangle', freq, dur: 0.7, gain: 0.11, at: i * 0.07 }));
  });

/** One more line on the bill: an old till. */
export const billed = (): void =>
  play('billed', 0.3, 0.5, (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 2600, q: 3, dur: 0.05, gain: 0.16 });
    audio.tone(t, { type: 'square', freq: 1320, dur: 0.3, gain: 0.03, at: 0.06, lowpass: 4000 });
    audio.tone(t, { type: 'triangle', freq: 1760, dur: 0.4, gain: 0.05, at: 0.06 });
  });

/** Someone at work on a hull, not far away. */
export const tapMetal = (k = 1): void => hammering(k, () => tapSynth(k));
const hammering = mixed([
  { clip: 'hammer2', from: 0.35, dur: 1 },
  { clip: 'hammer3', from: 0.15, dur: 1 },
  { clip: 'hammerRow', from: 0, dur: 1.2 },
  { clip: 'hammerRow', from: 2.1, dur: 1.6 },
  { clip: 'hammerRow', from: 4.6, dur: 1.9 },
]);
const tapSynth = (k: number): void =>
  play('tap-metal', 0.08, 0.5, (t) => {
    const f = 1400 + Math.random() * 500;
    audio.tone(t, { type: 'triangle', freq: f, dur: 0.28, gain: 0.07 * k });
    audio.tone(t, { type: 'sine', freq: f * 2.76, dur: 0.12, gain: 0.03 * k });
    audio.noise(t, { filter: 'highpass', freq: 3000, dur: 0.03, gain: 0.08 * k });
  });
/** A drill: it runs up, bites, and labours. */
export const drill = (k = 1): void => drilling(k, () => drillSynth(k));
const drilling = mixed([
  { clip: 'drill', from: 0.5, dur: 1.6 },
  { clip: 'drill', from: 2.3, dur: 2 },
  { clip: 'drill', from: 5, dur: 1.4 },
  { clip: 'drill', from: 7, dur: 2.4 },
  { clip: 'drill', from: 9.8, dur: 2 },
]);
const drillSynth = (k: number): void =>
  play('drill', 0.3, 1.1, (t) => {
    const f = 118 + Math.random() * 24;
    audio.tone(t, { type: 'sawtooth', freq: f * 0.6, to: f * 1.5, dur: 0.24, gain: 0.06 * k, attack: 0.04, lowpass: 1900 });
    audio.tone(t, { type: 'sawtooth', freq: f * 1.5, to: f * 1.15, at: 0.22, dur: 0.6, gain: 0.075 * k, lowpass: 2300 });
    audio.tone(t, { type: 'square', freq: f * 4.5, to: f * 3.5, at: 0.22, dur: 0.58, gain: 0.018 * k, lowpass: 3000 });
    audio.noise(t, { filter: 'bandpass', freq: 2500, to: 1800, q: 3, at: 0.24, dur: 0.55, gain: 0.06 * k });
  });
/** A welding torch: crackle after crackle. */
export const weld = (k = 1): void => welding(k, () => weldSynth(k));
const welding = mixed([
  { clip: 'weld', from: 0.5, dur: 1.8 },
  { clip: 'weld', from: 2.4, dur: 2 },
  { clip: 'weld', from: 6.5, dur: 2.2 },
  { clip: 'weld', from: 8.8, dur: 2 },
  { clip: 'weld', from: 12.5, dur: 2.5 },
  { clip: 'weld', from: 15.4, dur: 2.4 },
]);
const weldSynth = (k: number): void =>
  play('weld', 0.3, 0.9, (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 5200, q: 1.4, dur: 0.75, gain: 0.035 * k, attack: 0.05 });
    for (let i = 0; i < 7; i++) audio.noise(t, { filter: 'highpass', freq: 2800 + Math.random() * 2400, at: Math.random() * 0.7, dur: 0.025 + Math.random() * 0.04, gain: 0.1 * k });
  });
/** Something heavy has come off. It rolls a little. */
export const thud = (): void => cue('metalFall', thudSynth, { from: 0.6, dur: 3 });
const thudSynth = (): void =>
  play('thud', 0.4, 1.3, (t) => {
    audio.tone(t, { type: 'sine', freq: 92, to: 34, dur: 0.42, gain: 0.6 });
    audio.noise(t, { filter: 'lowpass', freq: 1300, to: 140, dur: 0.24, gain: 0.45 });
    [0, 0.26, 0.42, 0.53].forEach((at, i) => {
      audio.tone(t, { type: 'triangle', freq: 610 + i * 70, at, dur: 0.3 - i * 0.04, gain: 0.11 / (i + 1) });
      audio.noise(t, { filter: 'bandpass', freq: 2100, q: 2, at, dur: 0.05, gain: 0.16 / (i + 1) });
    });
  });
/** A heavy boot against a hull: dull, short, and nothing falls off. */
export const boot = (): void =>
  play('boot', 0.3, 0.5, (t) => {
    audio.tone(t, { type: 'sine', freq: 120, to: 44, dur: 0.2, gain: 0.55 });
    audio.noise(t, { filter: 'lowpass', freq: 900, to: 160, dur: 0.1, gain: 0.35 });
    audio.tone(t, { type: 'triangle', freq: 240, to: 180, dur: 0.12, gain: 0.08 });
  });
/** The tail of a ship swings into something: a hard, short crunch. */
export const crunch = (): void =>
  play('crunch', 0.12, 0.5, (t) => {
    const k = 0.92 + Math.random() * 0.16;
    audio.tone(t, { type: 'sine', freq: 150 * k, to: 38, dur: 0.24, gain: 0.6 });
    audio.noise(t, { filter: 'lowpass', freq: 2600 * k, to: 220, dur: 0.13, gain: 0.42 });
    for (const at of [0.03, 0.07, 0.12]) audio.noise(t, { filter: 'bandpass', freq: (1100 - at * 3000) * k, q: 1.2, at, dur: 0.05, gain: 0.2 - at });
  });
/** Light shoots up from the floor, and stays there humming. */
export const beamsUp = (): void =>
  play('beams', 0.5, 3, (t) => {
    for (let i = 0; i < 6; i++) audio.tone(t, { type: 'sine', freq: 420 + i * 130, to: 760 + i * 190, at: i * 0.1, dur: 0.26, gain: 0.035, attack: 0.02 });
    audio.noise(t, { filter: 'bandpass', freq: 900, to: 4200, q: 1.4, dur: 0.75, gain: 0.05, attack: 0.2 });
    for (const freq of [110, 220.6]) audio.tone(t, { type: 'sine', freq, at: 0.7, dur: 2.2, gain: 0.05, attack: 0.5 });
  });
/** A very long bill comes out. */
export const paper = (): void =>
  play('paper', 0.4, 1, (t) => {
    for (let i = 0; i < 6; i++) audio.noise(t, { filter: 'bandpass', freq: 3200 + Math.random() * 2600, q: 0.9, at: i * 0.11 + Math.random() * 0.04, dur: 0.1, gain: 0.07, attack: 0.02 });
  });
/** She throws herself aside. */
export const dodge = (): void => {
  whoosh(1);
  play('dodge', 0.5, 1.6, (t) => audio.tone(t, { type: 'sine', freq: 150, to: 46, dur: 1.4, gain: 0.3 }));
};

/** A lamp coming on far away: hardly a sound at all. */
export const blink = (): void =>
  play('blink', 0.1, 0.5, (t) => {
    audio.tone(t, { type: 'sine', freq: 880, dur: 0.35, gain: 0.045, attack: 0.02 });
  });

/** A helmet waking up. */
export const visorOn = (): void =>
  play('visor', 0.3, 1, (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 3200, q: 5, dur: 0.07, gain: 0.1 });
    audio.tone(t, { type: 'sine', freq: 240, to: 720, dur: 0.5, gain: 0.05, at: 0.12 });
  });

/** Two fists on two chest plates. */
export const salute = (): void =>
  play('salute', 0.3, 0.6, (t) => {
    for (const at of [0, 0.07]) {
      audio.tone(t, { type: 'sine', freq: 150, to: 62, at, dur: 0.2, gain: 0.4 });
      audio.noise(t, { filter: 'bandpass', freq: 900, q: 1.5, at, dur: 0.06, gain: 0.25 });
    }
  });
/** A glove goes along a row of beads: four small clicks. */
export const beads = (): void =>
  play('beads', 0.5, 2.2, (t) => {
    for (let i = 0; i < 4; i++) {
      audio.tone(t, { type: 'sine', freq: 1650 + i * 45, at: i * 0.46, dur: 0.14, gain: 0.05 });
      audio.noise(t, { filter: 'bandpass', freq: 3400, q: 6, at: i * 0.46, dur: 0.03, gain: 0.06 });
    }
  });

/** Something enormous bends, slowly. */
export const groan = (k = 1): void => {
  if (samples.has('groan1') && Math.random() < 0.5) samples.play('groan1', { k, from: 1.2, dur: 3.6, fadeOut: 1 });
  else cue('groan2', undefined, { k });
};
/** Loose pieces go by the glass. */
export const debrisPast = (k = 1): void => cue('debrisWhoosh', undefined, { k, rate: 0.9 + Math.random() * 0.25 });
/** Down the runway and out: it builds until it is all there is. */
export const launchPass = (k = 1): void => cue('launchPass', () => liftOff(), { k, from: 2, dur: 8, fadeOut: 3 });
/** A door that has been welded on twice. */
export const doorSqueak = (): void => cue('doorSqueak');

/** Letters scratched into metal: the Wreckers' way of talking. A big one takes longer over it. */
export const scratchSigns = (big = false): void =>
  cue(big ? 'signsBig' : either<SampleName>('signs1', 'signs3'), () => drillSynth(0.6), { dur: big ? 2.6 : 1.8, fadeOut: 0.5, rate: 0.95 + Math.random() * 0.1 });

/** The cable takes the weight. */
export const cableTaut = (k = 1): void => cue('cableTow', () => tapSynth(k), { k, dur: 3, fadeOut: 1 });

/** The translator has something to say. */
export const boxBeep = (): void =>
  play('box', 0.2, 0.5, (t) => [1560, 1180, 1760].forEach((f, i) => audio.tone(t, { type: 'square', freq: f, at: i * 0.11, dur: 0.07, gain: 0.04, lowpass: 3600 })));

/** One small click of metal on metal, and nothing after it. */
export const buckle = (): void =>
  play('buckle', 0.5, 0.3, (t) => {
    audio.noise(t, { filter: 'highpass', freq: 3600, dur: 0.012, gain: 0.32 });
    audio.tone(t, { type: 'triangle', freq: 2350, dur: 0.05, gain: 0.12 });
    audio.noise(t, { filter: 'bandpass', freq: 1500, q: 3, at: 0.055, dur: 0.03, gain: 0.3 });
    audio.tone(t, { type: 'triangle', freq: 1280, at: 0.055, dur: 0.11, gain: 0.1 });
  });

/** The Hammer is asked to start: it turns over, bangs and gives up. */
export const engineFails = (): void => cue('engineFail', engineCough, { dur: 5, fadeOut: 0.8 });
/** ...and after the right kick it does. */
export const engineCatches = (): void => cue('engineStart', () => shipZoom(), { from: 8.4, dur: 5.4, fadeOut: 1.5 });

/** An old engine that would rather not. */
export const engineCough = (): void =>
  play('cough', 0.2, 0.6, (t) => {
    audio.noise(t, { filter: 'lowpass', freq: 700, to: 90, dur: 0.4, gain: 0.4 });
    audio.tone(t, { type: 'sawtooth', freq: 70, to: 32, dur: 0.35, gain: 0.16, lowpass: 400 });
  });

/** A medal landing on steel. */
export const medalSlam = (): void =>
  play('medal', 0.5, 1.4, (t) => {
    audio.tone(t, { type: 'sine', freq: 95, to: 38, dur: 0.6, gain: 0.5 });
    audio.noise(t, { filter: 'lowpass', freq: 1500, to: 150, dur: 0.35, gain: 0.35 });
    [523, 784, 1047].forEach((f, i) => audio.tone(t, { type: 'triangle', freq: f, dur: 1.1, gain: 0.05, at: 0.03 + i * 0.02 }));
  });

/** Seconds into each closing recording at which the doors meet. */
const DOOR_HIT = { doorClose1: 0.42, doorClose2: 1.12 } as const;

/** Doors closing over `ms`: starts the recording so that its slam lands as they meet. */
export function doorClose(ms: number): void {
  const name = either<keyof typeof DOOR_HIT>('doorClose1', 'doorClose2');
  if (!samples.has(name)) {
    window.setTimeout(slamSynth, ms);
    return;
  }
  const lead = ms / 1000;
  samples.play(name, { from: Math.max(0, DOOR_HIT[name] - lead), dur: lead + 0.75, fadeOut: 0.4 });
}

const slamSynth = (): void =>
  play('door', 0.3, 0.8, (t) => {
    audio.noise(t, { filter: 'lowpass', freq: 600, to: 80, dur: 0.7, gain: 0.6 });
    audio.tone(t, { type: 'sine', freq: 70, to: 30, dur: 0.5, gain: 0.6 });
    audio.noise(t, { filter: 'bandpass', freq: 2500, q: 6, dur: 0.25, gain: 0.08, at: 0.02 });
  });

export const doorOpen = (): void => cue(either<SampleName>('doorOpen1', 'doorOpen2'), openSynth, { dur: 1.3, fadeOut: 0.5 });

const openSynth = (): void =>
  play('door-open', 0.3, 1, (t) => {
    audio.noise(t, { filter: 'bandpass', freq: 150, to: 600, q: 2, dur: 0.9, gain: 0.25, attack: 0.1 });
    audio.noise(t, { filter: 'highpass', freq: 3000, dur: 0.3, gain: 0.05 });
  });

/** Level cleared. Takes over from whatever the battle was still playing. */
export function levelCleared(): void {
  samples.fadeStage(0.3);
  cue('levelEnd', fanfare);
}

export const titleReveal = (): void => cue('titleReveal');

/** Rank promotion. */
export const fanfare = (): void =>
  play('victory', 2, 2, (t) => {
    // Solemn brass swell: D minor resolving to F major.
    [147, 175, 220].forEach((f) => audio.tone(t, { type: 'sawtooth', freq: f, dur: 1, gain: 0.06, attack: 0.3, lowpass: 1200 }));
    [175, 220, 262, 349].forEach((f) => audio.tone(t, { type: 'sawtooth', freq: f, dur: 1.6, gain: 0.06, attack: 0.25, at: 0.8, lowpass: 1500 }));
    audio.tone(t, { type: 'sine', freq: 87, dur: 2.2, gain: 0.25, attack: 0.3 });
  });

export const defeatSting = (): void =>
  play('defeat', 2, 2.2, (t) => {
    [440, 415, 349, 294].forEach((f, i) => audio.tone(t, { type: 'sawtooth', freq: f, dur: 0.5 + (i === 3 ? 1 : 0), gain: 0.08, at: i * 0.28, lowpass: 1800 }));
    audio.tone(t, { type: 'sine', freq: 73, dur: 2, gain: 0.25, at: 0.8 });
  });

export const studioChime = (): void =>
  play('studio', 2, 3, (t) => {
    [392, 587, 784, 1175].forEach((f, i) => audio.tone(t, { type: 'triangle', freq: f, dur: 2.2 - i * 0.3, gain: 0.07, at: i * 0.18, attack: 0.02 }));
    audio.tone(t, { type: 'sine', freq: 98, dur: 2.4, gain: 0.18, attack: 0.3 });
  });
