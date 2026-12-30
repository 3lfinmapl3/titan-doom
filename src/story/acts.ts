/** The acts of the story, in order. The chapters are in missions.ts: each one's name is shown before its first scene. */
export interface Act {
  number: string;
}

export const ACTS: readonly Act[] = [{ number: 'I' }];

/** A chapter's name is up this long before the scene behind it begins. The music is timed to it. */
export const ACT_TITLE_SECONDS = 3.5;
