/**
 * One good reason to fly again: the nearest thing worth having, and the best
 * moment of the run that just ended. Always true, always about what comes next;
 * never about what is missing or lost.
 */
import { BOSSES } from '../config/bosses';
import { TIER_NAMES, upgradeCost, MAX_TIER } from '../config/economy';
import { SHIPS } from '../config/ships';
import type { Profile } from '../platform/profile';
import { bossFor } from '../sim/director/ThreatDirector';
import type { BattleStats } from '../sim/types';
import { findShip, reserveShips, wingPrice } from './fleet';

const num = (n: number): string => Math.ceil(n).toLocaleString('en-US');

/** What waits in the next level. */
export function ahead(p: Profile): string {
  const boss = bossFor(p.skill, p.level);
  return boss ? `${BOSSES[boss.id].name.toUpperCase()} AHEAD` : `LEVEL ${p.level}`;
}

/** The closest ship or upgrade, or null once everything is owned. */
export function closestGoal(p: Profile): string | null {
  const goals: { gap: number; ready: string; name: string }[] = [];
  const owned = new Set(p.fleet.map((s) => s.type));
  const ship = Object.values(SHIPS).filter((d) => d.price > 0 && !owned.has(d.id)).sort((a, b) => a.price - b.price)[0];
  if (ship) goals.push({ gap: ship.price - p.exp, name: `THE ${ship.name.toUpperCase()}`, ready: `YOU CAN FLY THE ${ship.name.toUpperCase()} NOW` });
  const spot = wingPrice(p);
  if (spot !== null && reserveShips(p).length > 0) goals.push({ gap: spot - p.exp, name: p.wings === 0 ? 'YOUR FIRST WINGMAN' : 'ANOTHER WINGMAN', ready: 'A WING SPOT IS WITHIN REACH' });
  const lead = findShip(p, p.lineup.lead);
  if (lead && lead.tier < MAX_TIER) {
    const cost = upgradeCost(lead.type, lead.tier);
    const mark = TIER_NAMES[lead.tier + 1]!.toUpperCase();
    if (p.tech >= cost.tech) goals.push({ gap: cost.exp - p.exp, name: `${lead.name} ${mark}`, ready: `${lead.name} IS READY FOR ${mark}` });
  }
  const best = goals.sort((a, b) => a.gap - b.gap)[0];
  return best ? (best.gap <= 0 ? best.ready : `${num(best.gap)} EXP TO ${best.name}`) : null;
}

export function bestMoment(s: Pick<BattleStats, 'bestMultiKill' | 'trapKills' | 'dodges' | 'kills'>): string | null {
  if (s.bestMultiKill >= 4) return `${s.bestMultiKill} KILLS IN ONE CHAIN`;
  if (s.trapKills >= 2) return `${s.trapKills} KILLS WITHOUT A SHOT`;
  if (s.dodges >= 20) return `${s.dodges} SHOTS SLIPPED PAST`;
  return s.kills > 0 ? `${s.kills} SHOT DOWN` : null;
}
