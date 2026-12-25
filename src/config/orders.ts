/**
 * Orders: small goals a pilot may pick one of before a run. Pure data. They
 * only ever add: an order that isn't finished simply stays for the next run.
 */
export type OrderMetric = 'kills' | 'trapKills' | 'chain' | 'dodges' | 'hull' | 'accuracy' | 'seconds';

export interface OrderDef {
  id: string;
  text: string;
  metric: OrderMetric;
  target: number;
  exp: number;
  /** Judged when the level is cleared, not while flying. */
  atClear?: boolean;
  /** Lower is better (time). */
  under?: boolean;
}

export const ORDERS: readonly OrderDef[] = [
  { id: 'rocks', text: 'KILL 3 WITH DEBRIS OR TRAPS', metric: 'trapKills', target: 3, exp: 140 },
  { id: 'rocks6', text: 'KILL 6 WITH DEBRIS OR TRAPS', metric: 'trapKills', target: 6, exp: 260 },
  { id: 'chain', text: 'CHAIN 4 KILLS TOGETHER', metric: 'chain', target: 4, exp: 120 },
  { id: 'chain6', text: 'CHAIN 6 KILLS TOGETHER', metric: 'chain', target: 6, exp: 220 },
  { id: 'kills', text: 'SHOOT DOWN 25', metric: 'kills', target: 25, exp: 90 },
  { id: 'dodge', text: 'SLIP PAST 20 SHOTS', metric: 'dodges', target: 20, exp: 100 },
  { id: 'steady', text: 'CLEAR WITH 70% HULL', metric: 'hull', target: 0.7, exp: 130, atClear: true },
  { id: 'aim', text: 'CLEAR WITH 60% ON TARGET', metric: 'accuracy', target: 0.6, exp: 110, atClear: true },
  { id: 'swift', text: 'CLEAR IN UNDER 3 MINUTES', metric: 'seconds', target: 180, exp: 120, atClear: true, under: true },
];
export const ORDERS_OFFERED = 3;
export const orderById = (id: string): OrderDef | undefined => ORDERS.find((o) => o.id === id);
