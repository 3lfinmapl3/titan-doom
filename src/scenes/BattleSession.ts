/**
 * Shared handle between BattleScene (world + camera) and HudScene (controls +
 * overlays). Created by BattleScene and passed to HudScene on launch.
 */
import type Phaser from 'phaser';
import type { InputHub } from '../input/InputHub';
import type { OrderState } from '../meta/orders';
import type { Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import type { World } from '../sim/World';
import type { RunMode } from './FleetScene';

export interface BattleSession {
  world: World;
  input: InputHub;
  camera: Phaser.Cameras.Scene2D.Camera;
  profile: Profile;
  store: SaveStore<Profile>;
  mode: RunMode;
  paused: boolean;
  /** Came straight out of the hangar: opens from the launch light instead of the doors. Used once. */
  flyIn: boolean;
  /** How the picked order ended, once the level has been settled. */
  order: OrderState | null;
  setPaused(paused: boolean): void;
  /** Restart the level with the same lineup. */
  restart(): void;
  /** Leave the battle for another screen ('menu' or 'fleet'). */
  leave(to: 'menu' | 'fleet'): void;
  /** Pre-boss break: open the Fleet without ending the level. */
  openFleet(): void;
  /** Save the state of the fleet mid-battle, in case the app never comes back. */
  checkpoint(): void;
  /** Save battle results into the profile now. */
  commit(): void;
}
