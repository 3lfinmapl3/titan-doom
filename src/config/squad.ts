/**
 * Squad command, revives and emergency calls.
 */

/** Companions allowed in the arena at once (the player's ship not included). */
export const MAX_COMPANIONS = 4;

/** Seconds a called ship takes to fly in. */
export const ARRIVAL_SECONDS = 2.5;

/**
 * Sent-back ships light their afterburners and leave on their own power:
 * they accelerate well past any ship's top speed (so the player can't keep
 * up) and dock once they're off-screen. DEPART_MAX_SECONDS is a safety cap.
 */
export const DEPART_ACCEL = 1500;
export const DEPART_TOP_SPEED = 1900;
export const DEPART_TURN_RATE = 5;
export const DEPART_OFFSCREEN_MARGIN = 160;
export const DEPART_MAX_SECONDS = 4;

/** Command meter: 0..100. Kills fill it, calls spend it. Emergency calls are free. */
export const COMMAND_MAX = 100;
export const COMMAND_START = 40;
export const COMMAND_CALL_COST = 30;
/** Meter gained per kill = alien threat cost x this (at least 2). */
export const COMMAND_PER_COST = 4;

/** Docked ships repair this share of max hull per second while there is fighting. Wrecked ships don't. */
export const DOCK_REPAIR_PER_SECOND = 0.02;

/** Emergency auto-call thresholds (player hull fraction). */
export const EMERGENCY_ONE = 0.15;
export const EMERGENCY_ALL = 0.05;
/** After an emergency call, Send back is locked until the player is above this hull fraction. */
export const SEND_BACK_UNLOCK = 0.5;

/** Free revives per level; after that each one costs Alien Tech, doubling every time within the level. */
export const FREE_REVIVES = 3;
export const REVIVE_TECH_BASE = 10;
export const reviveCost = (paidThisLevel: number): number => REVIVE_TECH_BASE * 2 ** paidThisLevel;
export const REVIVE_HULL = 0.6;
/** Seconds between choosing a revive and the ship being back. */
export const REVIVE_SECONDS = 0.9;
/**
 * A returning ship is placed out of the fight: at least DEPLOY_MIN from where
 * the last one fell (just off-screen) and as far from enemies as possible.
 */
export const DEPLOY_MIN = 1150;
export const DEPLOY_MAX = 1900;
/** Seconds of protection after returning; firing ends it early (after a short grace). */
export const PROTECT_SECONDS = 3;
export const PROTECT_FIRE_GRACE = 0.5;

/** A level opens with the ship already at full speed, flying itself until the stick is touched or this is over. */
export const CRUISE_SECONDS = 2.2;

/** Formation: companions hold slots on a ring around the player. */
export const FORMATION_RADIUS = 190;
