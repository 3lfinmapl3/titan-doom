/**
 * Everything the simulation announces. Renderers, audio and HUD subscribe to
 * these instead of reaching into the simulation.
 */
import type { AlienId } from '../config/aliens';
import type { DropKind, PowerUpKind } from '../config/powerups';
import type { HeavyKind, ShipId } from '../config/ships';
import type { Look } from '../config/specials';
import type { EntityId, ProjectileKind, Team } from './types';

export type KillCamReason = 'boss' | 'lastKill' | 'multiKill' | 'bigKill' | 'story';

export interface SimEvents {
  shotFired: { team: Team; kind: ProjectileKind; x: number; y: number; angle: number; shipId: EntityId | null; /** Hammer: which load it was. */ load?: string };
  heavyFired: { kind: HeavyKind; x: number; y: number; angle: number; shipId: EntityId };
  alienHit: { id: EntityId; x: number; y: number; damage: number; shielded: boolean };
  alienKilled: { id: EntityId; type: AlienId; x: number; y: number; radius: number; color: number; byPlayer: boolean; boss: boolean };
  explosion: { x: number; y: number; radius: number; color: number; /** true = only hurt aliens */ friendly: boolean };
  arc: { points: { x: number; y: number }[] };
  beam: { x1: number; y1: number; x2: number; y2: number; width: number; color: number };
  /** A shot stopped by a rock, and a rock breaking up. */
  rockHit: { x: number; y: number; look: string };
  rockBroken: { x: number; y: number; radius: number; look: string; comet: boolean };
  /** An alien killed by its surroundings. */
  trapKill: { x: number; y: number };
  /** The Wreckers at work: a hook catches a ship, its cable is cut, something is stolen, thrown or swallowed. */
  hooked: { x: number; y: number; player: boolean };
  cableCut: { x: number; y: number };
  looted: { x: number; y: number };
  rockThrown: { x: number; y: number };
  swallowed: { x: number; y: number };
  turretWoken: { x: number; y: number; side: Team };
  heal: { fromX: number; fromY: number; toX: number; toY: number };
  shipHit: { id: EntityId; x: number; y: number; damage: number };
  shipDestroyed: { id: EntityId; x: number; y: number; player: boolean };
  portalOpened: { id: EntityId; x: number; y: number };
  waveStarted: { wave: number; count: number };
  waveCleared: { wave: number };
  levelStarted: { level: number; waves: number; boss: string | null };
  levelComplete: { level: number };
  breakStarted: { reason: 'boss' | 'start' };
  bossArrived: { id: string; name: string; intro: string };
  signalWarning: { secondsLeft: number };
  signalRestored: Record<string, never>;
  shipLost: { id: EntityId; x: number; y: number };
  shipCalled: { id: EntityId; ship: ShipId; emergency: boolean };
  shipArrived: { id: EntityId };
  shipDocked: { id: EntityId };
  takeover: { id: EntityId; ship: ShipId };
  revived: { id: EntityId; paid: boolean };
  dropSpawned: { id: EntityId; kind: DropKind; x: number; y: number };
  pickedUp: { kind: DropKind; x: number; y: number };
  powerUpEnded: { kind: PowerUpKind };
  alienBerserk: { id: EntityId; x: number; y: number };
  specialUsed: { shipId: EntityId; id: string; x: number; y: number; color: number };
  /** A special's hit from above, just before its blast. */
  strike: { look: Look; x: number; y: number; radius: number; color: number };
  supplyUsed: { kind: PowerUpKind };
  /** Kill cam cue: the scene decides whether to play it (cooldown, settings). */
  killCam: { x: number; y: number; reason: KillCamReason; note?: string };
  /** The camera has taken a cue: its name on screen, and how long it lasts in real seconds. */
  moment: { title: string; note: string; seconds: number };
  /** A small burst on a dying hull, or where wreckage hits something. */
  hullBurst: { x: number; y: number; size: number };
  /** Tiny freeze for heavy impacts, in real milliseconds. */
  hitStop: { ms: number };
  /**
   * Message for the comm panel. Only squad calls and send-backs, and incoming
   * waves: anything more and the player stops reading it.
   */
  comm: { text: string; priority: 'info' | 'alert' };
}
