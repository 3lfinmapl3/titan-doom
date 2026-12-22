/**
 * Shared handle between BattleScene (world + camera) and HudScene (controls +
 * overlays). Created by BattleScene and passed to HudScene on launch.
 */
import type Phaser from 'phaser';
import type { InputHub } from '../input/InputHub';
import type { Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import type { World } from '../sim/World';

export interface BattleSession {
  world: World;
  input: InputHub;
  camera: Phaser.Cameras.Scene2D.Camera;
  profile: Profile;
  store: SaveStore<Profile>;
  paused: boolean;
  setPaused(paused: boolean): void;
  restart(shipId?: Profile['lastShip']): void;
}
