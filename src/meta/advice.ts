/**
 * The one thing that would help the pilot most right now, with a button that
 * does it. Shown where it can't be overlooked: over the console after a lost
 * level or when the ship has fallen behind the level (ui/AdviceCard.ts), and
 * as marks on the menu's buttons.
 */
import { MAX_TIER, POWERUP_PRICE, SUPPLY_SLOTS, TIER_DAMAGE_BONUS, TIER_HULL_BONUS, TIER_NAMES, upgradeCost } from '../config/economy';
import { POWERUPS, type PowerUpKind } from '../config/powerups';
import { SHIPS, type ShipId } from '../config/ships';
import { LOADOUT_SIZE, SHIP_SPECIALS, type SpecialIcon } from '../config/specials';
import type { Profile } from '../platform/profile';
import { bossFor } from '../sim/director/ThreatDirector';
import { buyPowerUp, buySpecial, buyWing, canUpgrade, findShip, packSupply, reserveShips, toggleSquad, upgrade, wingPrice, type Result } from './fleet';

export interface Advice {
  title: string;
  /** The same in a few words, for a button on the menu. */
  short: string;
  line: string;
  art: { kind: 'ship'; type: ShipId; tier: number } | { kind: 'special'; icon: SpecialIcon } | { kind: 'pack'; colors: number[] };
  button: string;
  /** Where on the menu it lives. */
  place: 'fleet' | 'store';
  /** Costs something: gets the bright button. */
  buys: boolean;
  apply(): Result;
}

/** The Mk a level is made for. */
export const tierFor = (level: number): number => (level >= 14 ? 3 : level >= 9 ? 2 : level >= 5 ? 1 : 0);

/** The swarm has outgrown the ship. */
export const behind = (p: Profile): boolean => (findShip(p, p.lineup.lead)?.tier ?? 0) < tierFor(p.level);

/** The most helpful things to pack, and what they cost beyond the stock. */
const PACK: readonly PowerUpKind[] = ['repair', 'overcharge', 'rapidFire'];

export function nextStep(p: Profile): Advice | null {
  const lead = findShip(p, p.lineup.lead);
  if (!lead) return null;

  if (lead.tier < MAX_TIER && canUpgrade(p, lead).ok) {
    const c = upgradeCost(lead.type, lead.tier);
    const pct = (b: number) => Math.round(b * 100);
    return {
      title: `${lead.name} IS READY FOR ${TIER_NAMES[lead.tier + 1]!.toUpperCase()}`,
      short: `UPGRADE ${lead.name} TO ${TIER_NAMES[lead.tier + 1]!.toUpperCase()}`, art: { kind: 'ship', type: lead.type, tier: lead.tier + 1 },
      line: `${behind(p) ? 'The swarm has grown stronger than your ship. ' : ''}+${pct(TIER_HULL_BONUS)}% hull, +${pct(TIER_DAMAGE_BONUS)}% damage and thrusters that hold the line in a turn.`,
      button: `UPGRADE   ${c.exp} EXP + ${c.tech} ◆`, place: 'fleet', buys: true, apply: () => upgrade(p, lead),
    };
  }

  const kit = p.specials[lead.type];
  const special = SHIP_SPECIALS[lead.type].filter((d) => !kit.owned.includes(d.id) && d.tech <= p.tech).sort((a, b) => a.tech - b.tech)[0];
  if (special && kit.loadout.length < Math.min(LOADOUT_SIZE, 1 + tierFor(p.level))) {
    return {
      title: `${special.name.toUpperCase()} IS YOURS TO TAKE`, short: `GET ${special.name.toUpperCase()}`, art: { kind: 'special', icon: special.icon }, line: `${special.blurb} It fires from its own button and comes back every ${special.cooldown} seconds.`,
      button: `GET IT   ${special.tech} ◆`, place: 'store', buys: true, apply: () => buySpecial(p, special),
    };
  }

  const reserve = reserveShips(p)[0];
  if (reserve && p.lineup.squad.length < p.wings) {
    return {
      title: `${reserve.name} IS WAITING FOR YOU`, short: `TAKE ${reserve.name} ALONG`, art: { kind: 'ship', type: reserve.type, tier: reserve.tier }, line: 'There is a free place at your side. Call it in when the fight gets hot.',
      button: 'BRING IT ALONG', place: 'fleet', buys: false, apply: () => toggleSquad(p, reserve),
    };
  }
  const spot = wingPrice(p);
  if (reserve && spot !== null && p.exp >= spot) {
    return {
      title: 'YOU CAN AFFORD A WINGMAN', short: 'UNLOCK A WINGMAN', art: { kind: 'ship', type: reserve.type, tier: reserve.tier }, line: `${reserve.name} dodges, fights and falls back on its own, and gets better with every Mk.`,
      button: `UNLOCK   ${spot.toLocaleString('en-US')} EXP`, place: 'fleet', buys: true, apply: () => buyWing(p),
    };
  }

  const pack = PACK.slice(0, SUPPLY_SLOTS - p.supply.length);
  const cost = pack.reduce((t, k) => t + (p.stock[k] > 0 ? 0 : POWERUP_PRICE[k]), 0);
  if (p.supply.length === 0 && p.exp >= cost) {
    const boss = bossFor(p.skill, p.level) !== null;
    return {
      title: boss ? 'A BOSS IS COMING. PACK FOR IT.' : 'TAKE HELP ALONG', short: 'PACK POWER-UPS', art: { kind: 'pack', colors: pack.map((k) => POWERUPS[k].color) }, line: 'A repair, more damage and faster guns, one tap each, above your FIRE button.',
      button: cost > 0 ? `PACK ALL THREE   ${cost} EXP` : 'PACK ALL THREE', place: 'fleet', buys: cost > 0,
      apply: () => {
        let last: Result = { ok: true };
        for (const k of pack) {
          if (p.stock[k] === 0) last = buyPowerUp(p, k);
          if (last.ok) last = packSupply(p, k);
          if (!last.ok) break;
        }
        return last;
      },
    };
  }
  return null;
}

/** Worth stopping the player for after a cleared level: only when the ship really is too weak, or a boss waits. */
export const urgent = (p: Profile): boolean => behind(p) || bossFor(p.skill, p.level) !== null;

/** Ships in the Store the pilot could buy right now. */
export const newShipAffordable = (p: Profile): boolean => Object.values(SHIPS).some((d) => d.price <= p.exp && !p.fleet.some((s) => s.type === d.id));
