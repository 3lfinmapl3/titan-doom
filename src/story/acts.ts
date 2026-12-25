/** The acts of the story, in order. Each one's name is shown before its first scene. */
export interface Act {
  number: string;
  name: string;
}

export const ACTS: readonly Act[] = [{ number: 'I', name: 'The Escape' }];

export const actTitle = (a: Act): string => `ACT - ${a.number} : ${a.name}`;
