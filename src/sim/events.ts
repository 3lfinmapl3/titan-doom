/**
 * Everything the simulation announces. Renderers, audio and HUD subscribe to
 * these instead of reaching into the simulation.
 */
import type { AlienId } from '../config/aliens';
import type { WeaponKind } from '../config/ships';
import type { EntityId, Team } from './types';

export interface SimEvents {
  shotFired: { team: Team; kind: WeaponKind | 'spore' | 'laser'; x: number; y: number; angle: number };
  alienHit: { id: EntityId; x: number; y: number; damage: number; shielded: boolean };
  alienKilled: { id: EntityId; type: AlienId; x: number; y: number; radius: number; color: number };
  explosion: { x: number; y: number; radius: number; color: number; /** true = only hurt aliens */ friendly: boolean };
  arc: { points: { x: number; y: number }[] };
  heal: { fromX: number; fromY: number; toX: number; toY: number };
  shipHit: { x: number; y: number; damage: number };
  shipDestroyed: { x: number; y: number };
  portalOpened: { id: EntityId; x: number; y: number };
  waveStarted: { wave: number; count: number };
  waveCleared: { wave: number };
  signalWarning: { secondsLeft: number };
  signalRestored: Record<string, never>;
  shipLost: { x: number; y: number };
  /** Short radio message for the comm panel. */
  comm: { text: string; priority: 'info' | 'alert' };
}
