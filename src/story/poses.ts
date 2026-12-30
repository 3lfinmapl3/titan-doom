/** The poses that somebody can stand in, and where they stand in a picture. Not every one is in use: the rest wait for later scenes. */
export const BARROW_POSES = ['relaxed', 'crossed', 'confused', 'laughing', 'pointing', 'shrug', 'sad', 'kick'] as const;
export const VOSS_POSES = ['at_ease', 'order', 'bowed', 'map'] as const;

export type BarrowPose = (typeof BARROW_POSES)[number];
export type VossPose = (typeof VOSS_POSES)[number];
export type Pose = `barrow_${BarrowPose}` | `voss_${VossPose}`;

export interface Standing {
  pose: Pose;
  /** Where the soles are, in shares of the picture. */
  x: number;
  y: number;
  /** From the soles up, in picture widths, with the empty rim above the head. */
  height: number;
}
