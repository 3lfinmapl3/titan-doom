/**
 * The camera of the story films: a real one in a real space, so a shot can start
 * a few metres above a hull and end looking straight down on it without a cut.
 *
 * The space is the battlefield's (x right, y down the screen, one unit = one
 * unit in play) plus z, the height above the ground. Looking straight down is
 * therefore exactly the view the game is played in.
 */
export interface V3 {
  x: number;
  y: number;
  z: number;
}

export interface Lens extends V3 {
  /** 0 = straight down, PI/2 = level, facing up the screen (north). */
  pitch: number;
  /** Tilt of the picture, radians. */
  roll: number;
  /** Pixels per unit at a distance of one unit, for a picture 1080 high. */
  focal: number;
  /** Picture offset in pixels: shake, and handing over between scenes. */
  shiftX: number;
  shiftY: number;
}

/** Vertical field of view of about 54 degrees. */
export const FOCAL = 1056;

export interface Spot {
  x: number;
  y: number;
  /** Pixels per unit there. */
  scale: number;
  /** Distance from the lens along its line of sight; not in the picture below `NEAR`. */
  depth: number;
}

export const NEAR = 12;

/** Where a point is in a picture `width` x `height`. */
export function project(lens: Lens, p: V3, width: number, height: number): Spot {
  const sin = Math.sin(lens.pitch);
  const cos = Math.cos(lens.pitch);
  const north = lens.y - p.y;
  const up = p.z - lens.z;
  const depth = north * sin - up * cos;
  const scale = lens.focal / Math.max(NEAR, depth);
  const a = (p.x - lens.x) * scale;
  const b = -(north * cos + up * sin) * scale;
  const c = Math.cos(lens.roll);
  const s = Math.sin(lens.roll);
  return { x: width / 2 + lens.shiftX + a * c - b * s, y: height / 2 + lens.shiftY + a * s + b * c, scale, depth };
}

/** Height of the horizon in the picture; far off it when looking down. */
export const horizon = (lens: Lens, height: number): number => height / 2 + lens.shiftY - lens.focal / Math.max(1e-3, Math.tan(lens.pitch));

/** How a ship is turned: `heading` as in the simulation (0 = right, -PI/2 = up), nose up, right wing down. */
export interface Attitude {
  heading: number;
  climb: number;
  roll: number;
}

/** The ship's own directions in space. */
export function axes({ heading, climb, roll }: Attitude): { nose: V3; right: V3; top: V3 } {
  const ch = Math.cos(heading);
  const sh = Math.sin(heading);
  const cp = Math.cos(climb);
  const sp = Math.sin(climb);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const flat = { x: -sh, y: ch, z: 0 };
  const lid = { x: -sp * ch, y: -sp * sh, z: cp };
  return {
    nose: { x: ch * cp, y: sh * cp, z: sp },
    right: { x: flat.x * cr - lid.x * sr, y: flat.y * cr - lid.y * sr, z: -lid.z * sr },
    top: { x: lid.x * cr + flat.x * sr, y: lid.y * cr + flat.y * sr, z: lid.z * cr },
  };
}

export const along = (p: V3, dir: V3, d: number): V3 => ({ x: p.x + dir.x * d, y: p.y + dir.y * d, z: p.z + dir.z * d });
