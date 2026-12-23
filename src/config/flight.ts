/**
 * Flight model numbers. Pure data.
 *
 * Ships carry momentum: the thrusters push the way the stick points, and the
 * same thrusters have to kill whatever speed is left over from before. Weak
 * thrusters take a while to do that, so a fast ship that turns or stops keeps
 * sliding. Thruster level follows the ship's upgrade tier (see meta/fleet.ts).
 */
export const MAX_THRUSTERS = 3;

/** Forward push per thruster level, in units/s² for a ship of average handling. */
export const THRUST = [760, 900, 1120, 1500] as const;
/** Push against leftover speed (sideways slide, stopping, turning back). Low = drifty. */
export const GRIP = [310, 520, 880, 1700] as const;
/** The handling value (config/ships.ts) that gets exactly the numbers above. */
export const AVERAGE_HANDLING = 6;

/** Companion pilots fly as if their thrusters were at least this good. */
export const PILOT_THRUSTERS = 2;
