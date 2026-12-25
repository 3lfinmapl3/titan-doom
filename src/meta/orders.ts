/** Rules for orders (config/orders.ts): dealing three, following one, paying it out. */
import { orderById, ORDERS, ORDERS_OFFERED, type OrderDef, type OrderMetric } from '../config/orders';
import type { Rng } from '../core/rng';
import type { Profile } from '../platform/profile';
import type { World } from '../sim/World';

export type RunFacts = Record<OrderMetric, number>;

export interface OrderState {
  order: OrderDef;
  value: number;
  done: boolean;
}

export function factsOf(world: World): RunFacts {
  const { stats: s, player: p } = world;
  return {
    kills: s.kills, trapKills: s.trapKills, chain: s.bestMultiKill, dodges: s.dodges, hull: Math.max(0, p.hull / p.maxHull),
    accuracy: s.shotsFired > 0 ? Math.min(1, s.shotsHit / s.shotsFired) : 0, seconds: world.time - s.startTime,
  };
}

/** Three orders with different metrics, none of them `except`. */
export function dealOrders(rng: Pick<Rng, 'int'>, except: string | null = null): string[] {
  const pool = ORDERS.filter((o) => o.id !== except);
  const out: OrderDef[] = [];
  while (out.length < ORDERS_OFFERED && pool.length > 0) {
    const [pick] = pool.splice(rng.int(0, pool.length - 1), 1);
    if (pick && !out.some((o) => o.metric === pick.metric)) out.push(pick);
  }
  return out.map((o) => o.id);
}

export function pickOrder(p: Profile, id: string): void {
  if (p.orders.offer.includes(id)) p.orders.pick = id;
}

/** How the picked order stands. Orders judged at the clear are open until `cleared`. */
export function orderState(p: Profile, facts: RunFacts, cleared: boolean): OrderState | null {
  const order = orderById(p.orders.pick);
  if (!order) return null;
  const value = facts[order.metric];
  const met = order.under ? value <= order.target : value >= order.target;
  return { order, value, done: met && (cleared || !order.atClear) };
}

/** After a level: pays a finished order and deals new ones. An unfinished one stays. */
export function settleOrder(p: Profile, facts: RunFacts, cleared: boolean, rng: Pick<Rng, 'int'>): OrderState | null {
  const state = orderState(p, facts, cleared);
  if (!state?.done) return state;
  p.exp += state.order.exp;
  const offer = dealOrders(rng, state.order.id);
  p.orders = { offer, pick: offer[0]! };
  return state;
}
