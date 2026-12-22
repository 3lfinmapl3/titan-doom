/**
 * Builds the alien roster for a wave.
 *
 * Milestone 1 uses a simple threat budget that grows with the wave number.
 * The Threat Director (docs/THREAT_DIRECTOR.md) will replace the budget
 * formula in Milestone 2; the roster builder itself stays.
 */
import { ALIENS, type AlienId } from '../config/aliens';
import type { Rng } from '../core/rng';

const BOSS_EVERY = 10;
const MAX_ALIENS_PER_WAVE = 28;

export function waveBudget(wave: number): number {
  return 3 + wave * 2.2;
}

export function buildWave(wave: number, rng: Rng): AlienId[] {
  const roster: AlienId[] = [];
  let budget = waveBudget(wave);

  if (wave % BOSS_EVERY === 0) {
    roster.push('titan');
    budget *= 0.4; // escorts only
  }

  const pool = (Object.keys(ALIENS) as AlienId[]).filter(
    (id) => id !== 'titan' && id !== 'spawn' && ALIENS[id].unlockWave <= wave,
  );
  // Newer, tougher types show up less often than the basics.
  const weight = (id: AlienId) => 1 / (1 + ALIENS[id].cost * 0.35);

  while (budget > 0.5 && roster.length < MAX_ALIENS_PER_WAVE) {
    const affordable = pool.filter((id) => ALIENS[id].cost <= budget);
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
    budget -= ALIENS[pick].cost;
  }
  return roster;
}
