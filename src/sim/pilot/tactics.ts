/** What a wingman goes for, where it fights from, and when it reaches for a special. */
import { BIG_SHARE, specialById, type SpecialDef } from '../../config/specials';
import { TACTICS, type PilotSkill } from '../../config/pilots';
import { hitsShield } from '../combat';
import { aliensWithin, isTargetable } from '../queries';
import type { Alien, Ship } from '../types';
import type { World } from '../World';

/** Short-range weapons have to go in; the rest keep their distance. */
const CLOSE_IN: ReadonlySet<string> = new Set(['flame', 'shotgun']);

/** The alien worth most right now: near the ship, hurting the player, healing others, nearly dead. */
export function chooseTarget(world: World, s: Ship, reach: number): Alien | null {
  const p = world.player;
  let best: Alien | null = null;
  let bestScore = -Infinity;
  for (const a of world.aliens) {
    if (!isTargetable(a)) continue;
    const toPlayer = Math.hypot(a.x - p.x, a.y - p.y);
    if (toPlayer > reach) continue;
    let score = -Math.hypot(a.x - s.x, a.y - s.y);
    if (toPlayer < TACTICS.guard) score += 260 * (1 - toPlayer / TACTICS.guard);
    if (a.targetId === p.id) score += 160;
    if (a.def.heal) score += 220;
    if (a.hull < a.maxHull * 0.35) score += 90;
    // Stay with it: changing its mind all the time wins nothing.
    if (a.id === s.targetId) score += 140;
    if (score > bestScore) [bestScore, best] = [score, a];
  }
  return best;
}

/** Where to fight `a` from: the weapon's distance, always circling, behind a shield if the pilot knows how. */
export function firingPoint(s: Ship, a: Alien, skill: PilotSkill, careful: boolean): { x: number; y: number } {
  const w = s.def.weapon;
  const want = careful ? w.range * 0.95 : Math.max(a.def.radius + s.def.radius + 60, w.range * (CLOSE_IN.has(w.kind) ? 0.6 : 0.72));
  let at = Math.atan2(s.y - a.y, s.x - a.x);
  let turn = s.id % 2 === 0 ? 0.5 : -0.5;
  if (skill.flanks && !w.pierceShields && hitsShield(a, s.x, s.y)) {
    // The short way round to its back.
    const off = Math.atan2(Math.sin(at - a.angle), Math.cos(at - a.angle));
    turn = off >= 0 ? 0.9 : -0.9;
  }
  at += turn;
  return { x: a.x + Math.cos(at) * want, y: a.y + Math.sin(at) * want };
}

const costsHull = (d: SpecialDef): boolean => d.steps.some((s) => s.do === 'self' && (s.hull ?? 0) < 0);
/** How far a special reaches from the ship, or null if it finds its own targets. */
function reachOf(d: SpecialDef): number {
  let reach = 0;
  for (const s of d.steps) {
    if (s.do === 'missiles') reach = Math.max(reach, 900);
    else if (s.do === 'strikes' || s.do === 'well') reach = Math.max(reach, s.reach);
    else if (s.do === 'beam') reach = Math.max(reach, s.length * 0.8);
    else if (s.do === 'nova') reach = Math.max(reach, s.range * 0.8);
    else if (s.do === 'fire' || s.do === 'mines') reach = Math.max(reach, s.ring + s.radius);
    else if (s.do === 'dash') reach = Math.max(reach, s.distance * 0.7);
    else if (s.do === 'blast') reach = Math.max(reach, s.where === 'crowd' ? s.reach ?? 1000 : s.radius);
    else if ('radius' in s) reach = Math.max(reach, s.radius);
  }
  return reach;
}

/** The special worth using this moment, or null. */
export function chooseSpecial(world: World, s: Ship, skill: PilotSkill): number | null {
  const near = aliensWithin(world.aliens, s.x, s.y, TACTICS.crowdRadius).length;
  for (let i = 0; i < Math.min(skill.specials, s.specials.length); i++) {
    const def = specialById(s.specials[i]!.id);
    if (!def || s.specials[i]!.left > 0) continue;
    if (costsHull(def) && s.hull < s.maxHull * 0.75) continue;
    const reach = reachOf(def);
    const caught = aliensWithin(world.aliens, s.x, s.y, reach);
    const worth = caught.length + caught.filter((a) => a.def.big).length * 2 * BIG_SHARE;
    if (worth >= TACTICS.crowd || (near >= 2 && s.hull < s.maxHull * TACTICS.careful && caught.length >= 2)) return i;
  }
  return null;
}
