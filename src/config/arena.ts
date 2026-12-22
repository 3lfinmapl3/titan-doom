/**
 * Arena rules: how big the play space is and the comms-range boundary.
 *
 * There are no walls. The home station sits at (0, 0). Flying further than
 * COMMS_RANGE from it starts the SIGNAL LOST countdown; staying out for
 * SIGNAL_LOST_SECONDS loses the ship (see sim/systems/commsRange.ts).
 */
export const COMMS_RANGE = 2600;
export const SIGNAL_LOST_SECONDS = 10;

/** Aliens never wander further than this from the station. */
export const ALIEN_LEASH = COMMS_RANGE + 500;

/** Warp portals open this far outside the visible view (world units). */
export const PORTAL_MIN_OFFSCREEN = 180;
export const PORTAL_MAX_OFFSCREEN = 520;
/** Seconds an alien spends warping in. It can't be hurt and doesn't act meanwhile. */
export const WARP_IN_SECONDS = 1.3;
/** Aliens per portal. */
export const PORTAL_GROUP_MAX = 4;

/** The next wave starts warping in when this share of the current wave is dead. */
export const NEXT_WAVE_AT_KILLED = 0.75;
/** Delay between hitting the 75% mark and the next wave's portals opening. */
export const WAVE_GAP_SECONDS = 1.2;
