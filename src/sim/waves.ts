/**
 * Who is out there: the Wreckers in an ordinary level, and the Titans' swarm in
 * a level that ends with one of their bosses.
 *
 * Builds the alien roster for a wave from a threat budget.
 * The budget comes from config/levels.ts scaled by the Threat Director.
 */
import { ALIENS, type AlienId } from '../config/aliens';
import type { Rng } from '../core/rng';

const MAX_ALIENS_PER_WAVE = 40;

export type Mob = 'wreckers' | 'swarm';

export function buildWave(level: number, budget: number, rng: Rng, mob: Mob): AlienId[] {
  const roster: AlienId[] = [];
  let left = budget;
  const pool = (Object.keys(ALIENS) as AlienId[]).filter(
    (id) => id !== 'spawn' && !!ALIENS[id].wrecker === (mob === 'wreckers') && !ALIENS[id].bossOnly && ALIENS[id].unlockLevel <= level,
  );
  // Tougher types show up less often than the basics.
  const weight = (id: AlienId) => 1 / (1 + ALIENS[id].cost * 0.35);

  while (left > 0.5 && roster.length < MAX_ALIENS_PER_WAVE) {
    const affordable = pool.filter((id) => ALIENS[id].cost <= left && roster.filter((r) => r === id).length < (ALIENS[id].most ?? Infinity));
    if (affordable.length === 0) break;
    const total = affordable.reduce((s, id) => s + weight(id), 0);
    let roll = rng.next() * total;
    let pick = affordable[0]!;
    for (const id of affordable) {
      roll -= weight(id);
      if (roll <= 0) {
        pick = id;
        break;
      }
    }
    roster.push(pick);
    left -= ALIENS[pick].cost;
  }
  return roster;
}
