/** What story missions pay out. */
import { addShip, type Profile } from '../platform/profile';
import { MISSIONS } from '../story/missions';

/** Records mission `index` (0-based) as flown. Returns what it paid, or null when it had been paid before. */
export function finishMission(p: Profile, index: number): { exp: number } | null {
  if (p.story.completed > index) return null;
  p.story.completed = index + 1;
  // The Falcon the cadet brought home is theirs to keep.
  if (!p.fleet.some((s) => s.type === 'falcon')) {
    const falcon = addShip(p, 'falcon');
    p.lineup.lead ??= falcon.uid;
  }
  const { exp } = MISSIONS[index]!;
  p.exp += exp;
  return { exp };
}
