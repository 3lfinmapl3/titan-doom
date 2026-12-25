/** The acts of the story, in order. Each one's name is shown before its first scene. */
export interface Act {
  number: string;
  name: string;
}

export const ACTS: readonly Act[] = [{ number: 'I', name: 'The Escape' }];

/** An act's name is up this long before the scene behind it begins. The music is timed to it. */
export const ACT_TITLE_SECONDS = 3.5;

export const actTitle = (a: Act): string => `ACT - ${a.number} : ${a.name}`;
