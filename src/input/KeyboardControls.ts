/**
 * Desktop/browser controls: WASD or arrow keys to fly, Space or J to fire.
 */
import Phaser from 'phaser';
import type { ControlIntent } from '../sim/types';
import type { IntentSource } from './InputHub';

export class KeyboardControls implements IntentSource {
  private readonly keys: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd' | 'space' | 'j', Phaser.Input.Keyboard.Key>;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard plugin missing');
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      up: kb.addKey(K.UP), down: kb.addKey(K.DOWN), left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT),
      w: kb.addKey(K.W), a: kb.addKey(K.A), s: kb.addKey(K.S), d: kb.addKey(K.D),
      space: kb.addKey(K.SPACE), j: kb.addKey(K.J),
    };
  }

  read(): Partial<ControlIntent> | null {
    const k = this.keys;
    const x = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
    const y = (k.down.isDown || k.s.isDown ? 1 : 0) - (k.up.isDown || k.w.isDown ? 1 : 0);
    const fire = k.space.isDown || k.j.isDown;
    if (x === 0 && y === 0 && !fire) return null;
    return { moveX: x, moveY: y, fire };
  }
}
