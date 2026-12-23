/**
 * Teamwork score: did the pilot call for help at the right time, keep their
 * wingmen alive, and fight alongside them? Pure functions over the facts
 * TeamworkSystem and combat.ts collect. See docs/modules/RANKS.md.
 */
import { clamp } from '../../core/math';

export interface TeamStats {
  /** Wingmen brought to the level. */
  squadSize: number;
  /** Wingman-seconds in the fight, and how many of those near the player. */
  fieldedSeconds: number;
  formationSeconds: number;
  /** Calls made while still in control and facing a real threat. */
  goodCalls: number;
  /** Calls made too late: hull already low, or an automatic mayday. */
  lateCalls: number;
  /** Calls made with next to nothing to fight. */
  idleCalls: number;
  /** Badly hurt wingmen who survived (sent home, or still flying when the field was clear). */
  rescued: number;
  /** Wingmen shot down. */
  lost: number;
  /** Aliens killed by the player while they were attacking a wingman. */
  coverKills: number;
  /** Kills the player and a wingman both landed hits on. */
  jointKills: number;
}

export const emptyTeam = (squadSize = 0): TeamStats => ({
  squadSize, fieldedSeconds: 0, formationSeconds: 0, goodCalls: 0, lateCalls: 0, idleCalls: 0,
  rescued: 0, lost: 0, coverKills: 0, jointKills: 0,
});

/** Score for a pilot who brought a squad but never flew with it. */
const UNUSED_SQUAD = 0.4;
/** Nobody got into trouble: good, but rescues and covering fire score higher. */
const NO_DANGER = 0.7;

/** 0..1, or null when the pilot flew alone and there is nothing to judge. */
export function teamworkScore(t: TeamStats, kills: number): number | null {
  if (t.squadSize === 0) return null;
  const calls = t.goodCalls + t.lateCalls + t.idleCalls;
  if (calls === 0 && t.fieldedSeconds < 10) return UNUSED_SQUAD;

  const timing = calls > 0 ? (t.goodCalls + t.lateCalls * 0.25 + t.idleCalls * 0.4) / calls : 0.5;
  const trouble = t.rescued + t.lost;
  const protection = clamp((trouble > 0 ? t.rescued / trouble : NO_DANGER) + Math.min(0.3, t.coverKills * 0.01), 0, 1);
  const coordination = clamp(t.jointKills / Math.max(10, kills * 0.45), 0, 1);
  const cohesion = t.fieldedSeconds > 0 ? t.formationSeconds / t.fieldedSeconds : 0.5;
  return timing * 0.25 + protection * 0.35 + coordination * 0.25 + cohesion * 0.15;
}
