/**
 * Everyone who speaks. Names, colours, voices and portraits live here only, so
 * a character can be renamed or given a new suit without touching the story.
 *
 * Nobody in this world is human and nobody takes a helmet off. A portrait is a
 * painting with a dark visor; what a character feels shows in the light behind
 * it (see visor.ts and ui/SuitPortrait.ts).
 */
export type CastId = 'pilot' | 'voss' | 'barrow';

/** What the light in a visor shows. */
export type Mood = 'calm' | 'stern' | 'alert' | 'panicky' | 'disappointed' | 'grief'
  | 'defensive' | 'shocked' | 'offended' | 'confused' | 'scoffing' | 'laughing' | 'thinking';

/** Thought, not said: slanted text without a voice. */
export const silent = (mood: Mood): boolean => mood === 'thinking';

export interface Speaker {
  who: CastId;
  mood: Mood;
}

/** The sound of a character's text as it types out. */
export interface Voice {
  type: OscillatorType;
  /** Middle pitch in Hz, and how far letters stray from it (share). */
  pitch: number;
  spread: number;
  /** Seconds per blip, and letters between blips. */
  dur: number;
  every: number;
  gain: number;
  lowpass: number;
  /** A second, detuned layer: 0 = none. Makes a voice rough. */
  growl: number;
}

export interface CastMember {
  /** Name over the line; the pilot's comes from the profile. */
  name: string;
  /** Full title, for the tutorial's name plate. */
  title: string;
  /** Name colour, and the light behind the visor. */
  color: number;
  light: number;
  voice: Voice;
}

export const CAST: Readonly<Record<CastId, CastMember>> = {
  pilot: {
    name: 'CADET', title: 'CADET', color: 0x7fe9ff, light: 0x7fe9ff,
    voice: { type: 'triangle', pitch: 470, spread: 0.2, dur: 0.05, every: 2, gain: 0.075, lowpass: 3200, growl: 0 },
  },
  voss: {
    name: 'CMDR. VOSS', title: 'COMMANDER VOSS', color: 0xffb27a, light: 0xff5a3a,
    voice: { type: 'sawtooth', pitch: 118, spread: 0.12, dur: 0.075, every: 3, gain: 0.085, lowpass: 900, growl: 0.55 },
  },
  // Big, warm and in no hurry.
  barrow: {
    name: 'BARROW', title: 'ONYX BARROW', color: 0xffc46b, light: 0xffa02e,
    voice: { type: 'square', pitch: 172, spread: 0.3, dur: 0.07, every: 2, gain: 0.05, lowpass: 720, growl: 0.2 },
  },
};

/** The ship's own computer, on the comms panel. */
export const COMPUTER_VOICE: Voice = { type: 'square', pitch: 1180, spread: 0, dur: 0.022, every: 2, gain: 0.022, lowpass: 2600, growl: 0 };

/** Longest line that fits every panel. */
export const LINE_MAX = 100;

/** Letters say something, spaces and dots don't. */
const SPOKEN = /[A-Za-z0-9]/;

/**
 * Pitch of the blip for the letter at `index`, or null for silence. The same
 * letter always sounds the same, so a character's lines have a tune of their
 * own instead of random beeping. Shouted lines sit higher.
 */
export function blip(voice: Voice, text: string, index: number): number | null {
  const ch = text[index];
  if (ch === undefined || !SPOKEN.test(ch) || index % voice.every !== 0) return null;
  const step = ((ch.toLowerCase().charCodeAt(0) * 7) % 9) / 4 - 1;
  return voice.pitch * (1 + step * voice.spread) * (text.endsWith('!') ? 1.12 : 1);
}
