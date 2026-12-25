/** What story missions pay out. */
import { addShip, type Profile } from '../platform/profile';

/** Act I: the Falcon the cadet brought home is theirs to keep, and enough EXP to choose what comes next. */
export const ACT_ONE_EXP = 300;

/** Records Act I as done. Returns what it paid, or null when it had been paid before. */
export function finishActOne(p: Profile): { exp: number } | null {
  if (p.story.completed > 0) return null;
  p.story.completed = 1;
  if (!p.fleet.some((s) => s.type === 'falcon')) {
    const falcon = addShip(p, 'falcon');
    p.lineup.lead ??= falcon.uid;
  }
  p.exp += ACT_ONE_EXP;
  return { exp: ACT_ONE_EXP };
}
