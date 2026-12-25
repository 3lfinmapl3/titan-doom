/**
 * What the top-view paintings can't say: how tall each ship is, and where. All
 * numbers are shares of the painting's edge, measured on it: `x` from the
 * middle, `y` from the top (the nose).
 */
import type { ShipId } from '../../config/ships';

/** A rounded body along the ship; mirrored when `x` is not 0. */
export interface Body {
  x: number;
  /** Height as a share of its half width. */
  tall: number;
  /** [y, half width], from nose to tail. */
  line: readonly (readonly [y: number, half: number])[];
}

export interface Engine {
  x: number;
  /** Where the painted nozzle ends. */
  y: number;
  r: number;
}

export interface HullSpec {
  /** Colour of the engines, as painted. */
  glow: number;
  /** Makes ships of different sizes on their paintings fill the same space. */
  scale: number;
  /** Half the thickness of wings. */
  wing: number;
  bodies: readonly Body[];
  engines: readonly Engine[];
  /** Tailplanes behind `y` and outside `x` are folded up by this slope. */
  fold: { x: number; y: number; slope: number } | null;
}

const both = (x: number, y: number, r: number): Engine[] => [{ x: -x, y, r }, { x, y, r }];

/** Colours by tier. */
const GLOW: Readonly<Record<ShipId, readonly number[]>> = {
  falcon: [0x58d0ff, 0x58d0ff, 0x58d0ff, 0x58d0ff],
  hammer: [0xff8a3a, 0xff8a3a, 0xff8a3a, 0xff8a3a],
  viper: [0x5dff8a, 0x5dff8a, 0x5dff8a, 0x5dff8a],
  lancer: [0xc06bff, 0xc06bff, 0xffd24a, 0x9cc8ff],
  hornet: [0xff4f45, 0xff4f45, 0x58e4ff, 0xffb23c],
  tempest: [0xb45cff, 0x4df0d8, 0xffe04a, 0xb45cff],
};

type Shape = Omit<HullSpec, 'glow'>;

function falcon(tier: number): Shape {
  const twin = tier > 0;
  return {
    scale: 1, wing: 0.011,
    bodies: [
      { x: 0, tall: 0.82, line: [[0.075, 0.002], [0.12, 0.026], [0.2, 0.046], [0.3, 0.058], [0.4, 0.07], [0.5, 0.088], [0.62, 0.094], [0.74, 0.088], [0.82, 0.07], [0.86, 0.05]] },
      { x: 0, tall: 0.34, line: [[0.36, 0.07], [0.47, 0.128], [0.58, 0.108], [0.7, 0.1], [0.82, 0.072]] },
      { x: 0, tall: 2.55, line: [[0.19, 0.004], [0.25, 0.03], [0.32, 0.037], [0.38, 0.033], [0.46, 0.026], [0.6, 0.026], [0.72, 0.022]] },
      ...(twin ? [{ x: 0.06, tall: 1.75, line: [[0.6, 0.02], [0.64, 0.035], [0.8, 0.037], [0.86, 0.034]] } as Body] : []),
    ],
    engines: twin ? both(0.06, 0.88, 0.032) : [{ x: 0, y: 0.88, r: 0.043 }],
    fold: { x: 0.1, y: 0.725, slope: 0.72 },
  };
}

function hammer(tier: number): Shape {
  return {
    scale: tier === 0 ? 0.96 : 0.86, wing: 0.016,
    bodies: [
      { x: 0, tall: 0.5, line: tier === 0
        ? [[0.19, 0.06], [0.3, 0.088], [0.43, 0.13], [0.6, 0.14], [0.68, 0.12], [0.84, 0.05]]
        : [[0.2, 0.09], [0.25, 0.15], [0.35, 0.14], [0.45, 0.165], [0.6, 0.165], [0.68, 0.13], [0.84, 0.05]] },
      { x: 0, tall: 1.9, line: [[0.29, 0.03], [0.34, 0.052], [0.45, 0.058], [0.66, 0.05], [0.84, 0.042]] },
      { x: 0.097, tall: 1.35, line: [[0.64, 0.03], [0.69, 0.042], [0.83, 0.042], [0.86, 0.037]] },
      { x: 0.033, tall: 1.6, line: [[0.1, 0.014], [0.3, 0.014]] },
      ...(tier > 1 ? [{ x: 0.262, tall: 1.2, line: [[0.415, 0.03], [0.44, 0.036], [0.64, 0.036], [0.665, 0.03]] } as Body] : []),
    ],
    engines: [...both(0.097, 0.88, 0.037), ...(tier > 1 ? both(0.178, 0.842, 0.021) : [])],
    fold: tier > 0 ? { x: 0.15, y: 0.69, slope: 0.35 } : null,
  };
}

function viper(tier: number): Shape {
  if (tier === 0) {
    return {
      scale: 1.14, wing: 0.013,
      bodies: [
        { x: 0, tall: 0.55, line: [[0.2, 0.028], [0.28, 0.056], [0.4, 0.084], [0.5, 0.105], [0.6, 0.13], [0.74, 0.125], [0.79, 0.09]] },
        { x: 0, tall: 2.6, line: [[0.24, 0.015], [0.32, 0.034], [0.5, 0.036], [0.65, 0.036], [0.78, 0.028]] },
      ],
      engines: both(0.038, 0.828, 0.026), fold: null,
    };
  }
  return {
    scale: 1.12, wing: 0.014,
    bodies: [
      { x: 0, tall: 0.62, line: [[0.42, 0.09], [0.52, 0.12], [0.64, 0.135], [0.74, 0.125], [0.8, 0.07]] },
      { x: 0, tall: 1.8, line: [[0.3, 0.022], [0.4, 0.03], [0.5, 0.05], [0.66, 0.046], [0.8, 0.044]] },
      { x: 0.08, tall: 0.9, line: [[0.11, 0.008], [0.24, 0.026], [0.36, 0.034], [0.5, 0.03]] },
      ...(tier > 1 ? [{ x: 0.112, tall: 1.9, line: [[0.545, 0.018], [0.57, 0.034], [0.75, 0.034], [0.775, 0.018]] } as Body] : []),
    ],
    engines: [{ x: 0, y: 0.88, r: 0.06 }], fold: null,
  };
}

function lancer(tier: number): Shape {
  return {
    scale: tier === 0 ? 1.45 : 1.25, wing: 0.009,
    bodies: [
      { x: 0, tall: 0.5, line: [[0.45, 0.05], [0.6, 0.068], [0.69, 0.09], [0.8, 0.084], [0.86, 0.05]] },
      { x: 0, tall: 1.75, line: [[0.43, 0.003], [0.5, 0.018], [0.6, 0.027], [0.7, 0.034], [0.8, 0.03], [0.87, 0.018]] },
      { x: 0.053, tall: 1.35, line: [[0.68, 0.022], [0.71, 0.03], [0.83, 0.03], [0.87, 0.024]] },
      { x: 0.045, tall: 1.2, line: [[tier === 0 ? 0.42 : 0.14, 0.008], [0.5, 0.017], [0.68, 0.022]] },
    ],
    engines: both(0.052, tier > 1 ? 0.892 : 0.882, 0.021),
    fold: null,
  };
}

function hornet(tier: number): Shape {
  const twin = tier > 0;
  return {
    scale: 0.8, wing: 0.013,
    bodies: [
      { x: 0, tall: 0.62, line: [[0.165, 0.02], [0.22, 0.045], [0.3, 0.075], [0.34, 0.12], [0.44, 0.135], [0.58, 0.13], [0.68, 0.1], [0.74, 0.08], [0.78, 0.05]] },
      { x: 0, tall: 2.5, line: [[0.2, 0.012], [0.26, 0.038], [0.36, 0.044], [0.5, 0.036], [0.7, 0.028]] },
      ...(twin ? [{ x: 0.056, tall: 1.9, line: [[0.55, 0.028], [0.6, 0.038], [0.72, 0.038], [0.77, 0.034]] } as Body] : []),
    ],
    engines: twin ? both(0.056, 0.812, 0.032) : [{ x: 0, y: 0.812, r: 0.036 }],
    fold: { x: 0.105, y: 0.63, slope: 0.75 },
  };
}

function tempest(tier: number): Shape {
  const twin = tier > 0;
  return {
    scale: 1.3, wing: 0.017,
    bodies: [
      { x: 0, tall: 0.6, line: twin
        ? [[0.24, 0.012], [0.32, 0.05], [0.42, 0.085], [0.52, 0.11], [0.62, 0.07], [0.78, 0.06]]
        : [[0.24, 0.008], [0.34, 0.045], [0.5, 0.1], [0.62, 0.072], [0.76, 0.045]] },
      { x: 0, tall: 1.8, line: [[0.3, 0.015], [0.38, 0.038], [0.48, 0.045], [0.6, 0.04], [0.76, 0.026]] },
      ...(twin ? [{ x: 0.062, tall: 1.2, line: [[0.62, 0.02], [0.65, 0.028], [0.75, 0.028]] } as Body] : []),
    ],
    engines: twin ? both(0.062, 0.778, 0.025) : [{ x: 0, y: 0.782, r: 0.028 }],
    fold: null,
  };
}

const HULLS: Readonly<Record<ShipId, (tier: number) => Shape>> = { falcon, hammer, viper, lancer, hornet, tempest };

export const hullOf = (id: ShipId, tier: number): HullSpec => ({ ...HULLS[id](tier), glow: GLOW[id][tier]! });
